// cockpit transcript reader (plan 010 slices 7 and 8): a session's transcript read message by message, for the audit of
// where its tokens went. The read model (model.mjs usageOf) keeps only totals; this keeps the timeline: each API call's
// usage once per message id, each tool call with its target and the size of its result, compactions, skills, the
// instruction files loaded and the hooks that ran. Reads files, writes nothing; credentials in commands are redacted.
import fs from 'node:fs';
import path from 'node:path';
import { redactText } from '../run-log/log.mjs';

const TARGET_MAX = 200;
const clip = (s) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > TARGET_MAX ? `${t.slice(0, TARGET_MAX - 1)}…` : t; };
// Commands, search patterns, URLs, queries and prompts can carry credentials: redacted. A file path is kept as is (the
// run log's redaction takes a Windows short name like PERESS~1/AppData/… for a secret). Beyond the run log's patterns:
// a password or token option's value, `-u user:pass`, `scheme://user:pass@`, and a long token that mixes upper and lower
// case with digits (an API key; a branch name or a hex hash is single-case and stays).
const OPTION_SECRET = /(--?(?:password|passwd|pwd|pass|token|secret|api[-_]?key|auth|bearer)(?:\s+|=))("[^"]*"|'[^']*'|\S+)/gi;
const USER_PASS = /((?:^|\s)-u\s+)([^\s:]+):(\S+)/g;
const URL_PASS = /(\/\/[^\s/:@]+):([^\s@/]+)@/g;
const KEYLIKE = /[A-Za-z0-9_\-+/]{32,}={0,2}/g;
const keyLike = (t) => /[a-z]/.test(t) && /[A-Z]/.test(t) && (t.match(/\d/g) ?? []).length >= 2;
export function redactCommand(s) {
  return redactText(String(s ?? ''))
    .replace(OPTION_SECRET, '$1<redacted>').replace(USER_PASS, '$1$2:<redacted>').replace(URL_PASS, '$1:<redacted>@')
    .replace(KEYLIKE, (t) => (keyLike(t) ? '<redacted:key>' : t));
}
const cut = (s) => clip(redactCommand(s));

/** What a tool call works on, in a few words: the file, the command, the pattern, the page, the subagent or the skill. */
function targetOf(name, input = {}) {
  if (name === 'Agent' || name === 'Task') return cut(`${input.subagent_type ?? 'agent'}: ${input.description ?? ''}`);
  if (name === 'Skill') return clip(input.skill);
  const file = input.file_path ?? input.notebook_path;
  if (file != null) return clip(file);
  if (input.command != null) return cut(input.command);
  if (input.pattern != null) return cut(input.pattern);
  const v = input.url ?? input.query ?? input.path ?? input.prompt;
  return v == null ? '' : cut(v);
}

/** Characters of a tool result's text (an image counts its base64 length, the way it fills the context). */
function resultChars(content) {
  if (typeof content === 'string') return content.length;
  if (!Array.isArray(content)) return JSON.stringify(content ?? '').length;
  return content.reduce((n, b) => n + (typeof b?.text === 'string' ? b.text.length : typeof b?.source?.data === 'string' ? b.source.data.length : 0), 0);
}

/**
 * One transcript's lines → { messages, calls, compactions, skills, instructions, hooks }, in file order.
 * messages: one per API message id: ts, model, in, out, cr (cache read), cw (cache write), ctx (in + cr + cw: the
 * context sent), and `after`: the tool calls whose results arrived since the previous message (what this one read).
 */
export function scanLines(lines) {
  const messages = [], calls = [], compactions = [], skills = [], instructions = [], hooks = [];
  const seen = new Set();
  const byId = new Map();
  let pending = [];
  let compactedSince = false;
  for (const l of lines) {
    if (!l || l[0] !== '{') continue;
    let r;
    try { r = JSON.parse(l); } catch { continue; }
    const ts = r.timestamp ?? null;
    if (r.type === 'system' && r.subtype === 'compact_boundary') {
      const m = r.compactMetadata ?? {};
      compactions.push({ ts, pre: Number(m.preTokens) || null, post: Number(m.postTokens) || null, trigger: m.trigger ?? null });
      compactedSince = true;
      continue;
    }
    const a = r.attachment;
    if (a?.type === 'instructions') { for (const f of Array.isArray(a.files) ? a.files : []) instructions.push({ path: String(f.path ?? '').replace(/\\/g, '/'), chars: String(f.content ?? '').length }); continue; }
    if (a?.type === 'hook_success' || a?.type === 'hook_error') { hooks.push({ name: a.hookName ?? null, command: clip(a.command ?? ''), ok: a.type === 'hook_success', ts }); continue; }
    const m = r.message;
    if (!m) continue;
    if (r.type === 'user' && typeof m.content === 'string') {
      const cmd = /<command-name>\/?([^<\s]+)<\/command-name>/.exec(m.content);
      if (cmd) skills.push({ name: cmd[1], via: 'command', ts });
      continue;
    }
    if (Array.isArray(m.content)) {
      for (const c of m.content) {
        if (c?.type === 'tool_use') {
          const call = { id: c.id, name: String(c.name ?? ''), ts, target: targetOf(c.name, c.input ?? {}), chars: 0, result_ts: null };
          if ((c.name === 'Grep' || c.name === 'Glob') && c.input?.path) call.path = clip(c.input.path); // the folder searched
          // The paths a command names, taken before redaction (which can eat a Windows short name); a token with `=`
          // (an option's value, where a credential would sit) is left out.
          if (c.input?.command != null) call.paths = String(c.input.command).split(/[\s"'`;|&()<>,]+/).filter((x) => /[\\/]/.test(x) && !x.includes('=')).slice(0, 20).map((x) => clip(x.replace(URL_PASS, '$1:<redacted>@')));
          calls.push(call);
          byId.set(c.id, call);
          if (c.name === 'Skill' && c.input?.skill) skills.push({ name: String(c.input.skill), via: 'tool', ts });
        } else if (c?.type === 'tool_result') {
          const call = byId.get(c.tool_use_id);
          if (call) { call.chars += resultChars(c.content); call.result_ts = ts; pending.push(call); }
        }
      }
    }
    const u = m.usage;
    if (r.type !== 'assistant' || !u || (m.id && seen.has(m.id))) continue;
    if (m.id) seen.add(m.id);
    const msg = {
      ts, model: m.model ?? null,
      in: u.input_tokens || 0, out: u.output_tokens || 0, cr: u.cache_read_input_tokens || 0, cw: u.cache_creation_input_tokens || 0,
      after: pending.map((x) => x.id), compacted: compactedSince,
    };
    msg.ctx = msg.in + msg.cr + msg.cw;
    messages.push(msg);
    pending = [];
    compactedSince = false;
  }
  return { messages, calls, compactions, skills, instructions, hooks };
}

const statKey = (files) => files.map((f) => { try { const s = fs.statSync(f); return `${s.mtimeMs}:${s.size}`; } catch { return 'x'; } }).join('|');
const jsonl = (d) => { try { return fs.readdirSync(d).filter((f) => /^agent-.*\.jsonl$/.test(f)).map((f) => path.join(d, f)); } catch { return []; } };
/** The subagent transcripts next to a session's (`<id>/subagents/agent-*.jsonl`, and workflow ones beneath). */
function subagentFiles(file) {
  const dir = path.join(path.dirname(file), path.basename(file, '.jsonl'), 'subagents');
  let wf = [];
  try { wf = fs.readdirSync(path.join(dir, 'workflows'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(dir, 'workflows', d.name)); } catch { /* none */ }
  return [...jsonl(dir), ...wf.flatMap(jsonl)];
}

/** The files to read and the cache entry, or { hit } when the cache still holds them. Null when not a readable file. */
function plan(file, cache) {
  let st;
  try { st = fs.statSync(file); } catch { return null; }
  if (!st.isFile()) return null;
  const subs = subagentFiles(file);
  const key = statKey([file, ...subs]);
  const hit = cache.get(file);
  return hit && hit.key === key ? { hit: hit.value } : { subs, key };
}
function assemble(file, subs, texts) {
  const agents = subs.map((f, i) => {
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(f.replace(/\.jsonl$/, '.meta.json'), 'utf8')); } catch { /* no meta */ }
    return { type: meta.agentType ?? 'agent', desc: meta.description ? cut(meta.description) : null, model: meta.model ?? null, scan: scanLines(texts[i + 1].split('\n')) };
  });
  return { file, main: scanLines(texts[0].split('\n')), agents };
}

/** A session's transcript and its subagents', scanned; cached in `cache` (a Map) until any of the files changes.
 *  Null when the transcript is gone or cannot be read (a folder by that name, removed while read, locked, too large):
 *  a read never throws out of here. */
export function scanTranscript(file, cache = new Map()) {
  if (!file) return null;
  try {
    const p = plan(file, cache);
    if (!p || p.hit) return p?.hit ?? null;
    const value = assemble(file, p.subs, [file, ...p.subs].map((f) => fs.readFileSync(f, 'utf8')));
    cache.set(file, { key: p.key, value });
    return value;
  } catch { return null; }
}

/** The same, reading one file per tick, so a session with hundreds of subagent files does not stall the server. */
export async function scanTranscriptAsync(file, cache = new Map()) {
  if (!file) return null;
  try {
    const p = plan(file, cache);
    if (!p || p.hit) return p?.hit ?? null;
    const texts = [];
    for (const f of [file, ...p.subs]) { texts.push(await fs.promises.readFile(f, 'utf8')); await new Promise((r) => setImmediate(r)); }
    const value = assemble(file, p.subs, texts);
    cache.set(file, { key: p.key, value });
    return value;
  } catch { return null; }
}

/** Session id → transcript path, over every project folder under `root` (~/.claude/projects); rebuilt each minute,
 *  or sooner (at most every 2 s) when asked for an id it does not hold yet: a session started since. */
export function transcriptIndex(root, cache = new Map(), want = null) {
  const hit = cache.get(':index');
  const age = hit ? Date.now() - hit.at : Infinity;
  if (hit && hit.root === root && age < 60000 && (!want || hit.map.has(want) || age < 2000)) return hit.map;
  const map = new Map();
  let dirs = [];
  try { dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { /* no root */ }
  for (const d of dirs) {
    let files = [];
    try { files = fs.readdirSync(path.join(root, d.name)).filter((f) => f.endsWith('.jsonl')); } catch { continue; }
    for (const f of files) map.set(f.slice(0, -6), path.join(root, d.name, f));
  }
  cache.set(':index', { at: Date.now(), root, map });
  return map;
}
