// cockpit read model (plan 010, PRD changes/010-orchestrator-cockpit/prd.md). Node >= 24, no dependencies.
// Pure projection: reads the live session registry, the live transcripts, the run-log digests and notes, the run
// state and ledger, the project registry, the lesson inbox and the PRD phase names, and returns one JSON snapshot.
// It writes nothing anywhere (CKP-PRIN-01). Every file is parsed once per mtime and size (CKP-NFR-03); an unreadable
// file is listed under `skipped` and never fails the snapshot (CKP-NFR-04).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { digestLines, subjectOf, redactText, CITED_MIN } from '../run-log/log.mjs';
import { PROGRESS, taskState, taskMilestones, sessionMilestones, sessionStory, noteOf, aliasOf, alertLifecycle } from './progress.mjs';
import { parse as parseSubset } from '../lib/yaml-subset.mjs';
import { loadProjects, resolveProject } from '../which-lite.mjs';

// Thresholds (PRD §7): changed by an edit here, never by a settings screen.
export const LIMITS = {
  waitMin: 30, // ALR-WAITING: a run or an idle session has waited this long for the owner
  staleMin: 30, // ALR-STALE: an active run with no live session, not updated for this long
  budgetWarn: 0.8, // ALR-BUDGET warning share of stop_at_min
  contextShare: 0.8, // ALR-CONTEXT: peak context over this share of the model's window
  busyQuietMin: 60, // a "busy" registry entry whose transcript has not changed for this long is shown idle
  dormantHours: 12, // an idle session older than this is dormant, not "needs you"
  alertLookbackHours: 24, // session alerts (red, agent, friction, no-check, unfiled) only for sessions ended this recently
  liveEveryMs: 5000, // a live transcript is re-digested at most this often
  tokenDays: 14,
};
// Context window per model id; the first match wins. PRD open question 1: a constant until the harness records it.
// The Claude 5 family runs with 1M: the digests of 2026-11-07 hold peaks up to 967k on claude-opus-5-5.
export const CONTEXT_WINDOW = [[/\[1m\]|claude-(?:opus|sonnet|haiku|fable)-5/, 1_000_000], [/.*/, 200_000]];
const SEVERITY = ['critical', 'high', 'medium', 'low'];
const CLOSED = new Set(['done', 'partial', 'abandoned']);
const WAITING = new Set(['waiting-human', 'blocked', 'waiting-review']);
const TEXT_EXT = /\.(?:md|txt|yaml|yml|json|jsonl|log|csv|cjs|mjs|js|ts|tsx|patch|diff)$/i;
const FILES_MAX = 400;

// --- cache --------------------------------------------------------------------------------------------------------

/** A parse cache keyed by path, valid while mtime and size are unchanged. `parses` counts real parses (tests). */
export function createCache() { return { map: new Map(), parses: 0 }; }

/** A value derived from Core (phases, plan titles), rebuilt at most once a minute so an edit shows without a restart. */
function fresh(cache, key, fn) {
  const hit = cache[key];
  if (hit && Date.now() - hit.at < 60000) return hit.value;
  const value = fn();
  cache[key] = { at: Date.now(), value };
  return value;
}

function cached(cache, file, fn) {
  let st;
  try { st = fs.statSync(file); } catch { return { err: 'missing' }; }
  const key = `${st.mtimeMs}:${st.size}`;
  const hit = cache.map.get(file);
  if (hit && hit.key === key) return hit.res;
  cache.parses++;
  let res;
  try { res = { value: fn(fs.readFileSync(file, 'utf8'), st) }; } catch (e) { res = { err: e.message }; }
  cache.map.set(file, { key, res });
  return res;
}

const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const subdirs = (p) => { try { return fs.readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(); } catch { return []; } };
const filesIn = (p, re) => { try { return fs.readdirSync(p).filter((f) => re.test(f)).sort(); } catch { return []; } };
const ms = (t) => (typeof t === 'number' ? t : Date.parse(t ?? '') || NaN);
const minutesBetween = (a, b) => Math.round((ms(b) - ms(a)) / 60000);
/** Minutes as a person reads them: "25 min", "13 h 05", "3 days". */
const spell = (m) => (m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${Math.floor(m / 1440)} days`);
const dayOf = (t) => { const d = new Date(ms(t)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// --- the run log's YAML (write-only format of tools/run-log/log.mjs toYaml) ---------------------------------------------

function splitTop(s) {
  const out = [];
  let depth = 0, q = false, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === '\\') { cur += s[++i] ?? ''; } else if (c === '"') q = false; continue; }
    if (c === '"') { q = true; cur += c; continue; }
    if (c === '{' || c === '[') depth++;
    if (c === '}' || c === ']') depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (q || depth !== 0) throw new Error(`unbalanced flow value: ${s.slice(0, 60)}`);
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function flowValue(raw) {
  const s = raw.trim();
  if (s === '' || s === '~' || s === 'null') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s.startsWith('"')) return JSON.parse(s);
  if (s.startsWith('[')) { if (!s.endsWith(']')) throw new Error(`bad list: ${s.slice(0, 60)}`); return splitTop(s.slice(1, -1)).map(flowValue); }
  if (s.startsWith('{')) {
    if (!s.endsWith('}')) throw new Error(`bad map: ${s.slice(0, 60)}`);
    const o = {};
    for (const part of splitTop(s.slice(1, -1))) {
      const i = part.indexOf(':');
      if (i < 1) throw new Error(`bad map entry: ${part.slice(0, 60)}`);
      o[part.slice(0, i).trim()] = flowValue(part.slice(i + 1));
    }
    return o;
  }
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
  return s;
}

/** Parse the YAML the run log writes: top-level `key: flow`, `key:` with `  k2: flow` or `  - flow` lines, or a
 *  document that is only `- flow` lines (notes.yaml, returned as a list). Throws on anything else. */
export function parseFlowYaml(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trimStart().startsWith('#'));
  if (lines.length && lines.every((l) => l.startsWith('- '))) return lines.map((l) => flowValue(l.slice(2)));
  const out = {};
  let open = null;
  for (const l of lines) {
    let m;
    if ((m = /^([A-Za-z0-9_][\w.-]*):(?: (.*))?$/.exec(l))) {
      if (m[2] === undefined || m[2] === '') { open = m[1]; out[open] = undefined; } else { open = null; out[m[1]] = flowValue(m[2]); }
    } else if (open && (m = /^ {2}- (.*)$/.exec(l))) {
      if (out[open] === undefined) out[open] = [];
      if (!Array.isArray(out[open])) throw new Error(`mixed block under ${open}`);
      out[open].push(flowValue(m[1]));
    } else if (open && (m = /^ {2}([A-Za-z0-9_][\w.-]*): (.*)$/.exec(l))) {
      if (out[open] === undefined) out[open] = {};
      if (Array.isArray(out[open])) throw new Error(`mixed block under ${open}`);
      out[open][m[1]] = flowValue(m[2]);
    } else throw new Error(`unexpected line: ${l.slice(0, 60)}`);
  }
  for (const [k, v] of Object.entries(out)) if (v === undefined) out[k] = null;
  return out;
}

// --- phases --------------------------------------------------------------------------------------------------------

/** Phases per playbook from playbooks/<playbook>/SKILL.md, the file that numbers the steps: each `## S0 …`,
 *  `## P1 …` or `## Finish` heading is a lane (key F for Finish); the numbered steps under it and the gate IDs its
 *  heading names, `(G1, or G-REPRO)`, belong to it. Other `##` sections (bindings, exits) are no lane.
 *  Returns { [playbook]: { lanes: [{key, title}], steps: {n: key}, gates: {id: key} } }. */
export function phasesOf(core) {
  const root = path.join(core, 'playbooks');
  const out = {};
  for (const pb of subdirs(root)) {
    let text;
    try { text = fs.readFileSync(path.join(root, pb, 'SKILL.md'), 'utf8'); } catch { continue; }
    const lanes = [];
    const steps = {};
    const gates = {};
    let cur = null;
    for (const line of text.split(/\r?\n/)) {
      const h = /^##\s+(.*)$/.exec(line);
      if (h) {
        const m = /^([SP]\d+)\s+(.*)$/.exec(h[1].trim());
        const fin = /^Finish\b/.test(h[1].trim());
        if (!m && !fin) { cur = null; continue; }
        const key = m ? m[1] : 'F';
        const rawTitle = m ? m[2] : 'Finish';
        for (const g of rawTitle.matchAll(/\b(G[\w.-]+)/g)) gates[g[1].replace(/[.,]$/, '')] = key;
        const title = rawTitle.replace(/\s*\([^)]*\)\s*$/, '').trim();
        cur = lanes.find((l) => l.key === key) ?? (lanes.push({ key, title }), lanes.at(-1));
        continue;
      }
      const n = cur && /^(\d+)\.\s/.exec(line);
      if (n) steps[n[1]] = cur.key;
    }
    if (lanes.length) out[pb] = { lanes, steps, gates };
  }
  return out;
}

/** The lane of a ledger step or gate ID within a playbook's phases (phasesOf); previous is the lane of the event
 *  before it. Exact lane key, then a gate its heading names, then `S<n>` through the numbered steps, then the
 *  `S0.`/`P1.` prefix of a phase-qualified step; Finish for F or END; else the previous lane. Without phases: the ID's
 *  own S/P prefix. */
export function laneOf(id, previous, phases) {
  const s = String(id ?? '');
  if (/^(?:F\b|END|Finish)/i.test(s)) return 'F';
  if (phases) {
    if (phases.lanes.some((l) => l.key === s)) return s;
    if (phases.gates[s]) return phases.gates[s];
    const flat = /^S(\d+)$/.exec(s);
    if (flat && phases.steps[flat[1]]) return phases.steps[flat[1]];
    const pre = /^([SP]\d+)\./.exec(s);
    if (pre && phases.lanes.some((l) => l.key === pre[1])) return pre[1];
    if (/^G/.test(s)) return previous ?? phases.lanes[0]?.key ?? 'S0';
    if (pre) return pre[1];
    return previous ?? phases.lanes[0]?.key ?? 'S0';
  }
  const m = /^([SP]\d+)/.exec(s);
  return m ? m[1] : previous ?? 'S0';
}

// --- sessions -------------------------------------------------------------------------------------------------------

/** The folder name the harness gives a cwd under ~/.claude/projects. */
export const transcriptSlug = (cwd) => String(cwd).replace(/[^A-Za-z0-9]/g, '-');

function findTranscript(projectsDir, cwd, sessionId, cache) {
  const name = `${sessionId}.jsonl`;
  const slug = transcriptSlug(cwd ?? '');
  for (const d of [slug, slug.charAt(0).toLowerCase() + slug.slice(1), slug.charAt(0).toUpperCase() + slug.slice(1)]) {
    const f = path.join(projectsDir, d, name);
    if (fs.existsSync(f)) return f;
  }
  // Elsewhere (the session moved folders): one index of every transcript, rebuilt at most once a minute.
  const idx = cache.transcriptIndex;
  if (!idx || (!idx.map.has(sessionId) && Date.now() - idx.at > 60000)) {
    const map = new Map();
    for (const d of subdirs(projectsDir)) for (const f of filesIn(path.join(projectsDir, d), /\.jsonl$/)) map.set(f.slice(0, -6), path.join(projectsDir, d, f));
    cache.transcriptIndex = { map, at: Date.now() };
  }
  return cache.transcriptIndex.map.get(sessionId) ?? null;
}

function readSubagents(transcript) {
  const dir = path.join(path.dirname(transcript), path.basename(transcript, '.jsonl'), 'subagents');
  const read = (d, workflow) => filesIn(d, /^agent-.*\.jsonl$/).map((f) => {
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(path.join(d, f.replace(/\.jsonl$/, '.meta.json')), 'utf8')); } catch { /* no meta */ }
    return { meta, workflow, lines: fs.readFileSync(path.join(d, f), 'utf8').split('\n').filter(Boolean) };
  });
  if (!isDir(dir)) return [];
  const wf = path.join(dir, 'workflows');
  return [...read(dir, undefined), ...subdirs(wf).flatMap((w) => read(path.join(wf, w), w))];
}

function defaultProjectOf(vault, cwd, hint, cache) {
  const memo = cache.projects ??= new Map();
  const key = `${cwd}|${hint ?? ''}`;
  if (memo.has(key)) return memo.get(key);
  let id = '_unregistered';
  try {
    let r = resolveProject({ vault, cwd: cwd || os.tmpdir(), hint });
    if (r.status !== 0 && hint) r = resolveProject({ vault, cwd: cwd || os.tmpdir() });
    id = r.status === 0 ? r.project.id : r.status === 2 ? '_ambiguous' : '_unregistered';
  } catch { /* unregistered */ }
  memo.set(key, id);
  return id;
}

/** The in-memory digest of a transcript still being written (CKP-COR-01): same functions as the run log, no file. */
function liveDigest(transcript, { vault, cache, now, prefixes, projectOf }) {
  const memo = cache.live ??= new Map();
  let st;
  try { st = fs.statSync(transcript); } catch { return null; }
  const hit = memo.get(transcript);
  // Unchanged file: reuse for a minute (the activity buckets move with the clock); changed: at most every liveEveryMs.
  if (hit && (now - hit.at < LIMITS.liveEveryMs || (hit.mtime === st.mtimeMs && now - hit.at < 60000))) return hit.d;
  cache.parses++;
  const lines = fs.readFileSync(transcript, 'utf8').split('\n').filter(Boolean);
  const body = digestLines(lines, { subagents: readSubagents(transcript) });
  const repo = path.basename(String(body.cwd ?? '').replace(/[\\/]+$/, '')) || 'repo';
  const { subject, from } = subjectOf(body, { repo, prefixes });
  const project = projectOf(vault, body.cwd, from === 'ticket' ? subject : undefined, cache);
  const use = usageOf(lines, now);
  const by = { ...use.by };
  const refs = new Set(use.run_refs);
  const tracker = { ...use.tracker };
  for (const sub of readSubagents(transcript)) { const s = usageOf(sub.lines); for (const k of Object.keys(by)) by[k] += s.by[k]; s.run_refs.forEach((x) => refs.add(x)); Object.assign(tracker, s.tracker); }
  const d = {
    ...body, project, subject, subject_from: from, repo, source: 'live', tokens_by: { ...by, source: 'transcript' },
    activity: { buckets: use.buckets, now: use.now }, title: use.title, last_text: use.last_text, asking: use.asking, ask: use.ask, run_refs: [...refs], tracker,
  };
  memo.set(transcript, { mtime: st.mtimeMs, at: now, d });
  return d;
}

const RUN_REF = /tickets[\\/]+([A-Za-z0-9._-]+)[\\/]+runs[\\/]+([A-Za-z0-9._-]+)/g;
// A tool call that writes: a file edit, the ledger or state tools, or a shell command that redirects, copies, moves or
// creates. Reading a run's files (another session auditing it) is not working on it.
const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const WRITE_CMD = /ledger\.mjs|checks\.mjs|>\s*["']?[^\s|&]|\b(?:Out-File|Set-Content|Add-Content|New-Item|Copy-Item|Move-Item|tee|cp|mv|mkdir|touch)\b/;
const writesInto = (c) => WRITE_TOOLS.has(c.name) || ((c.name === 'Bash' || c.name === 'PowerShell') && WRITE_CMD.test(String(c.input?.command ?? '')));
const TEXT_MAX = 700;

/** What a transcript says, without its prompts: the token split, each message id counted once (the run log's rule);
 *  the harness's own session title (its latest `ai-title` record, the /resume title); the run folders its tool calls
 *  touched (`<subject>/<run folder>`, from any `tickets/<subject>/runs/<folder>` path in a tool input); and, when
 *  `now` is given, new-work tokens (input + output + cache write) per 5-minute bucket over the last hour, the tool whose
 *  call has no result yet (its name only), the questions of an unanswered AskUserQuestion, and the model's last text
 *  message, redacted and cut (what it said to the owner last). */
export function usageOf(lines, now) {
  const by = { in: 0, out: 0, cache_read: 0, cache_write: 0 };
  const seen = new Set();
  const buckets = now ? new Array(12).fill(0) : null;
  const open = new Map();
  const runRefs = new Set();
  const tracker = {}; // issue key -> {title, parent_key, parent_title}, from the tracker calls' results
  const trackerCalls = new Map();
  let title = null, lastText = null;
  for (const l of lines) {
    if (!l.includes('"usage"') && !l.includes('tool_') && !l.includes('"ai-title"')) continue;
    let r;
    try { r = JSON.parse(l); } catch { continue; }
    if (r.type === 'ai-title' && typeof r.aiTitle === 'string' && r.aiTitle.trim()) { title = redactText(r.aiTitle.trim()).slice(0, 140); continue; }
    const m = r.message;
    if (!m) continue;
    if (Array.isArray(m.content)) {
      for (const c of m.content) {
        if (c?.type === 'tool_use') {
          if (writesInto(c)) for (const x of JSON.stringify(c.input ?? {}).matchAll(RUN_REF)) runRefs.add(`${x[1]}/${x[2]}`);
          if (/jira|issue/i.test(String(c.name))) { const k = KEY_IN.exec(String(c.input?.issueIdOrKey ?? c.input?.issueKey ?? c.input?.key ?? JSON.stringify(c.input ?? {}))); if (k) trackerCalls.set(c.id, k[1]); }
          if (now) open.set(c.id, { tool: c.name, since: r.timestamp, input: c.name === 'AskUserQuestion' ? c.input : null });
        } else if (c?.type === 'tool_result') {
          open.delete(c.tool_use_id);
          const key = trackerCalls.get(c.tool_use_id);
          if (key) {
            const text = typeof c.content === 'string' ? c.content : arr(c.content).map((b) => b?.text ?? '').join('\n');
            const t = trackerFromResult(text, key);
            if (t) tracker[key] = t;
          }
        }
        else if (now && c?.type === 'text' && r.type === 'assistant' && typeof c.text === 'string' && c.text.trim()) lastText = c.text.slice(0, 6000);
      }
    }
    const u = m.usage;
    if (!u || (m.id && seen.has(m.id))) continue;
    if (m.id) seen.add(m.id);
    by.in += u.input_tokens || 0; by.out += u.output_tokens || 0;
    by.cache_read += u.cache_read_input_tokens || 0; by.cache_write += u.cache_creation_input_tokens || 0;
    if (buckets) {
      const age = (now - ms(r.timestamp)) / 60000;
      if (age >= 0 && age < 60) buckets[11 - Math.floor(age / 5)] += (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0);
    }
  }
  const last = [...open.values()].filter((o) => o.tool && Number.isFinite(ms(o.since))).sort((a, b) => ms(b.since) - ms(a.since))[0] ?? null;
  const asking = [...open.values()].filter((o) => o.input).flatMap((o) => arr(o.input.questions).map((q) => redactText(String(q?.question ?? '')).slice(0, 300)).filter(Boolean));
  const said = lastText ? redactText(lastText.replace(/\s+/g, ' ').trim()) : null;
  return {
    by, buckets, title, run_refs: [...runRefs], asking, tracker,
    ask: now ? askOf(lastText ? redactText(lastText) : null, asking) : null,
    last_text: said ? (said.length > TEXT_MAX ? `${said.slice(0, TEXT_MAX - 1)}…` : said) : null,
    now: last ? { tool: last.tool, since: new Date(ms(last.since)).toISOString() } : null,
  };
}

/** Whether a session worked on its subject or only mentioned it (the run log files each session under the key it cited
 *  most, even in passing). Worked: the key was confirmed (tracker call, checkout, branch), or the session's branch or
 *  title names it, or nothing says otherwise. Mentioned: it cited the key without fetching it, checking it out or
 *  naming it (however often: a conversation can quote a key all day). Only ticket subjects are judged. */
export function relationOf({ subject, keys = [], branches = [], title = null }) {
  if (subjectKind(subject) !== 'ticket') return { relation: 'worked', why: 'not a ticket' };
  const s = String(subject).toUpperCase();
  const mine = keys.find((k) => String(k?.key ?? '').toUpperCase() === s);
  if (!mine) return { relation: 'worked', why: 'no evidence either way' };
  if (mine.confirmed) return { relation: 'worked', why: `its tracker call or checkout confirmed ${subject}` };
  if (branches.some((b) => String(b).toUpperCase().includes(s))) return { relation: 'worked', why: `its branch names ${subject}` };
  if (title && String(title).toUpperCase().includes(s)) return { relation: 'worked', why: `its title names ${subject}` };
  const other = keys.find((k) => k?.confirmed && String(k.key).toUpperCase() !== s);
  if (other) return { relation: 'mentioned', why: `it confirmed ${other.key} and only mentioned ${subject}` };
  if ((Number(mine.weight) || 0) < CITED_MIN) return { relation: 'mentioned', why: `it mentioned ${subject} in passing` };
  return { relation: 'mentioned', why: `it cited ${subject} but never fetched it, checked it out or named it` };
}

/** A tracker issue's title and parent from a tracker tool result (both shapes the Atlassian tools return:
 *  `{issues: {nodes: [{key, fields}]}}` and `{key, fields}`), with its status, status category and issue type when the
 *  answer has them (plan 013: a closed ticket is a confirmed outcome; a bug's red check is a reproduction). Null when
 *  the result has no summary. */
function trackerFromResult(text, key) {
  let j;
  try { j = JSON.parse(text); } catch { return null; }
  const nodes = arr(j?.issues?.nodes).length ? j.issues.nodes : j?.fields ? [j] : [];
  const n = nodes.find((x) => String(x?.key ?? key).toUpperCase() === key) ?? (nodes.length === 1 ? nodes[0] : null);
  const title = n?.fields?.summary;
  if (typeof title !== 'string' || !title.trim()) return null;
  const parent = n.fields.parent;
  const clip = (t) => redactText(String(t).trim()).slice(0, 200);
  const f = n.fields;
  const extra = {};
  if (typeof f.status?.name === 'string') extra.status = clip(f.status.name).slice(0, 40);
  if (typeof f.status?.statusCategory?.key === 'string') extra.category = clip(f.status.statusCategory.key).slice(0, 20);
  if (typeof f.issuetype?.name === 'string') extra.type = clip(f.issuetype.name).slice(0, 40);
  return { title: clip(title), parent_key: str(parent?.key), parent_title: typeof parent?.fields?.summary === 'string' ? clip(parent.fields.summary) : null, ...extra };
}
const KEY_IN = /\b([A-Z][A-Z0-9]+-\d+)\b/;

/** What ran in a session, as counts a person reads: skills (ok and failed per name, first use first), subagents,
 *  checks green and red with the last result, commits, pushes, PRs, interruptions, denied permissions, compactions. */
export function ranOf(s) {
  const skills = new Map();
  for (const k of arr(s.skills)) {
    const name = str(k?.name ?? k);
    if (!name) continue;
    const row = skills.get(name) ?? { name, ok: 0, error: 0 };
    if (k?.result === 'error') row.error++; else row.ok++;
    skills.set(name, row);
  }
  const agents = { ok: 0, error: 0, other: 0 };
  for (const a of arr(s.agents)) { if (a?.result === 'ok' || a?.result === 'recovered') agents.ok++; else if (a?.result === 'error') agents.error++; else agents.other++; }
  const checks = arr(s.checks).filter((c) => c && c.exit != null);
  const lastCheck = checks.at(-1);
  return {
    skills: [...skills.values()],
    agents,
    checks: { green: checks.filter((c) => Number(c.exit) === 0).length, red: checks.filter((c) => Number(c.exit) !== 0).length, last: lastCheck ? (Number(lastCheck.exit) === 0 ? 'green' : 'red') : null },
    commits: arr(s.commits).length, pushes: num(s.pushes), prs: num(s.prs), interrupts: num(s.interrupts), denials: num(s.denials), compactions: num(s.compactions),
  };
}

/** What a session expects from the owner, from its last message (and any unanswered AskUserQuestion): `question`
 *  (it asks something), `decision` (a numbered list of choices to answer) or `report` (it finished and reports; it
 *  waits for the next instruction). Questions are the sentences ending in "?", options the top-level numbered lines,
 *  the summary its first sentence. Null when there is nothing to read. */
export function askOf(text, asking = []) {
  const raw = String(text ?? '').replace(/\*\*|__|`/g, '').trim();
  if (!raw && !asking.length) return null;
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const options = lines.filter((l) => /^\d+[.)]\s+\S/.test(l)).slice(0, 8).map((l) => (l.length > 200 ? `${l.slice(0, 199)}…` : l));
  const prose = lines.filter((l) => !/^\d+[.)]\s+\S/.test(l) && !/^#+\s/.test(l) && !/^[-|]/.test(l)).join(' ');
  const sentences = prose.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  const cut = (x) => (x.length > 220 ? `${x.slice(0, 219)}…` : x);
  const questions = asking.length ? asking.map(cut) : sentences.filter((x) => x.endsWith('?')).slice(-3).map(cut);
  const summary = raw ? cut(sentences[0] ?? lines[0] ?? '') || null : null;
  const kind = asking.length ? 'question' : options.length ? 'decision' : questions.length ? 'question' : 'report';
  return { kind, questions, options, summary };
}

/** An ended session's facts from its transcript and its subagents' transcripts, cached by the main file's mtime:
 *  token split, title, run folders touched. */
function transcriptFacts(file, cache) {
  const r = cached(cache, file, (text) => {
    const main = usageOf(text.split('\n'));
    const by = { ...main.by };
    const refs = new Set(main.run_refs);
    const tracker = { ...main.tracker };
    for (const sub of readSubagents(file)) { const s = usageOf(sub.lines); for (const k of Object.keys(by)) by[k] += s.by[k]; s.run_refs.forEach((x) => refs.add(x)); Object.assign(tracker, s.tracker); }
    return { by, title: main.title, run_refs: [...refs], tracker };
  });
  return r.err ? null : r.value;
}

const newWork = (by) => (by ? by.in + by.out + by.cache_write : null);

const windowOf = (models = []) => Math.max(...(models.length ? models : ['']).map((m) => CONTEXT_WINDOW.find(([re]) => re.test(String(m)))[1]));
// Store values are data of any shape: counters become numbers, lists become arrays, texts become strings or null.
const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' && typeof v !== 'boolean' ? Number(v) : 0);
const numOrNull = (v) => (v == null ? null : num(v));
const arr = (v) => (Array.isArray(v) ? v : []);
const str = (v) => (v == null ? null : typeof v === 'object' ? null : String(v));
const objOf = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
/** An ISO time, or null for anything that is not a date. */
const isoOf = (t) => { const m = ms(t); return Number.isFinite(m) ? new Date(m).toISOString() : null; };

/** One session record for the page: digest fields, live state, totals. */
const sessionRecord = (d, extra) => sessionRecordWithRan(d, extra);

function sessionRecordBase(d, extra) {
  const tokens = num(d.tokens);
  const agentsT = num(d.tokens_agents);
  // The digest splits the main session (tokens_by) and its agents (tokens_agents_by) apart; the page shows their sum,
  // like the transcript reading that stands in for older digests.
  const part = (o, k) => (o && typeof o === 'object' ? num(o[k]) : 0);
  const tb = d.tokens_by && typeof d.tokens_by === 'object'
    ? { ...Object.fromEntries(['in', 'out', 'cache_read', 'cache_write'].map((k) => [k, part(d.tokens_by, k) + part(d.tokens_agents_by, k)])), source: str(d.tokens_by.source) ?? 'digest' }
    : null;
  return {
    id: String(d.session ?? extra.id),
    name: extra.name ?? null,
    live: Boolean(extra.live),
    status: extra.status ?? 'ended',
    status_since: extra.status_since ?? null,
    source: extra.source ?? d.source ?? null,
    file: extra.file ?? null,
    project: str(d.project) ?? str(extra.project) ?? '_unregistered',
    subject: str(d.subject) ?? str(extra.subject),
    subject_from: str(d.subject_from),
    repo: str(d.repo),
    cwd: str(d.cwd) ?? str(extra.cwd),
    branches: arr(d.branches).map(String),
    models: arr(d.models).map(String),
    started: isoOf(d.started) ?? extra.started ?? null,
    ended: extra.live ? null : isoOf(d.ended),
    last: isoOf(d.ended) ?? isoOf(d.started),
    active_min: num(d.active_min),
    tokens, tokens_agents: agentsT, tokens_total: tokens + agentsT,
    tokens_by: tb, tokens_new: newWork(tb),
    activity: extra.live && d.activity ? d.activity : null,
    // The harness's title, the run folders it touched; for an open session also what it asked and said last.
    title: str(d.title),
    run_refs: arr(d.run_refs).map(String),
    // The ticket keys the run log weighed for this session (refs.keys), and the tracker titles its transcript holds.
    keys: arr(d.refs?.keys).slice(0, 8).map((k) => ({ key: str(k?.key), confirmed: Boolean(k?.confirmed), weight: num(k?.weight) })),
    tracker: Object.fromEntries(Object.entries(objOf(d.tracker)).map(([k, v]) => [k, { title: str(v?.title), parent_key: str(v?.parent_key), parent_title: str(v?.parent_title), status: str(v?.status), category: str(v?.category), type: str(v?.type) }])),
    relation: 'worked', relation_why: null,
    asking: extra.live ? arr(d.asking).map(String) : [],
    // Its last message: live from the transcript, ended from the digest (plan 013 D8); redacted and cut by both.
    last_text: str(d.last_text),
    ask: extra.live && d.ask && typeof d.ask === 'object' ? { kind: str(d.ask.kind), questions: arr(d.ask.questions).map(String), options: arr(d.ask.options).map(String), summary: str(d.ask.summary) } : null,
    peak_context: num(d.peak_context),
    context_window: windowOf(arr(d.models)),
    turns: num(d.turns), tool_calls: num(d.tool_calls), owner_turns: num(d.owner_turns),
    edits: num(d.edits), compactions: num(d.compactions), interrupts: num(d.interrupts), denials: num(d.denials),
    pushes: num(d.pushes), prs: num(d.prs),
    agents: arr(d.agents).map(objOf).map((a) => ({ type: str(a.type), desc: str(a.desc), result: str(a.result), model: str(a.model), by: str(a.by), started: isoOf(a.started ?? a.ts), ended: isoOf(a.ended), active_min: numOrNull(a.active_min), tokens: numOrNull(a.tokens), peak_context: numOrNull(a.peak_context) })),
    checks: arr(d.checks).map(objOf).map((c) => ({ kind: str(c.kind), cmd: str(c.cmd), ts: isoOf(c.ts), exit: numOrNull(c.exit), by: str(c.by) })),
    commits: arr(d.commits).map(objOf).map((c) => ({ sha: str(c.sha), branch: str(c.branch), ts: isoOf(c.ts), subject: str(c.subject) })),
    pr_titles: arr(d.pr_titles).map(String),
    areas: arr(d.areas).map(objOf).map((a) => ({ path: str(a.path), edits: num(a.edits) })).filter((a) => a.path),
    tool_errors: Object.fromEntries(Object.entries(objOf(d.tool_errors)).map(([k, v]) => [k, num(v)])),
    flags: arr(d.flags).map(String),
    skills: arr(d.skills).map((k) => ({ name: str(k?.name ?? k), result: str(k?.result), by: str(k?.by) })),
    eval: Boolean(d.eval),
    runs: [],
    entrypoint: str(extra.entrypoint),
    open: null,
  };
}

/** A session record with its "what ran" summary (slice 5): the page's journal reads `ran`, the checks stay out of it. */
function sessionRecordWithRan(d, extra) {
  const rec = sessionRecordBase(d, extra);
  rec.ran = ranOf(rec);
  return rec;
}

/**
 * Links that bring a live VS Code session forward (CKP-SES-01): the window that holds its folder, then the session tab,
 * through the Claude Code extension's URI handler (`/open?session=`, which reveals an open tab and resumes otherwise).
 * None for an ended session (the cockpit never resumes one, PRD §10), a terminal session, or an id the extension rejects.
 */
export function openLinks(s) {
  const id = String(s?.id ?? '');
  if (!s?.live || s.entrypoint !== 'claude-vscode' || !id || /[\\/\0]|\.\./.test(id)) return null;
  const p = s.cwd ? String(s.cwd).replace(/\\/g, '/').split('/').map((seg, i) => (i === 0 && /^[A-Za-z]:$/.test(seg) ? seg : encodeURIComponent(seg))).join('/') : null;
  return {
    window: p ? `vscode://file${p.startsWith('/') ? '' : '/'}${p}` : null,
    session: `vscode://anthropic.claude-code/open?session=${encodeURIComponent(id)}`,
  };
}

function readRegistry(dir, cache, skipped) {
  const out = [];
  for (const f of filesIn(dir, /^\d+\.json$/)) {
    const file = path.join(dir, f);
    const r = cached(cache, file, (t) => { const o = JSON.parse(t); if (!o || !o.sessionId) throw new Error('no sessionId'); return o; });
    if (r.err) { if (r.err !== 'missing') skipped.push({ file, error: r.err }); continue; }
    out.push(r.value);
  }
  return out;
}

/** Subject folders: <Vault>/projects/<p>/tickets/<s>/ (plan 011), and <Vault>/tickets/<p>/<s>/ (plan 009) while a
 *  Vault still has it. The first layout wins when both hold the same subject. */
export function subjectDirs(vault) {
  const out = new Map();
  const pr = path.join(vault, 'projects');
  for (const p of subdirs(pr)) for (const s of subdirs(path.join(pr, p, 'tickets'))) out.set(`${p}/${s}`, { project: p, subject: s, dir: path.join(pr, p, 'tickets', s) });
  const t = path.join(vault, 'tickets');
  for (const p of subdirs(t)) for (const s of subdirs(path.join(t, p))) if (!out.has(`${p}/${s}`)) out.set(`${p}/${s}`, { project: p, subject: s, dir: path.join(t, p, s) });
  return [...out.values()];
}

/** Digest files and notes: <subject folder>/logs/*.yaml. */
function digestFiles(vault) {
  const out = [];
  for (const { project, subject, dir } of subjectDirs(vault)) {
    const logs = path.join(dir, 'logs');
    for (const f of filesIn(logs, /\.yaml$/)) out.push({ file: path.join(logs, f), project, subject, notes: f === 'notes.yaml' });
  }
  return out;
}

/** The kind of a subject from the run log's naming (log.mjs subjectOf): plan-NNN, pr-<repo>-<n>, WIP-<branch>,
 *  adhoc-<repo>-<day>, else a ticket key or a title slug. */
export function subjectKind(subject) {
  const s = String(subject ?? '');
  return /^plan-/.test(s) ? 'plan' : /^pr-/.test(s) ? 'pr' : /^WIP-/.test(s) ? 'branch' : /^adhoc-/.test(s) ? 'adhoc' : 'ticket';
}

/** Core plans: changes/<NNN-slug>/plan.md, titled by its first heading up to the colon. */
export function planTitles(core) {
  return subdirs(path.join(core, 'changes')).flatMap((id) => {
    let head = '';
    try { head = fs.readFileSync(path.join(core, 'changes', id, 'plan.md'), 'utf8').split(/\r?\n/, 1)[0]; } catch { return []; }
    const text = head.replace(/^#+\s*/, '').replace(/^Plan\s+/i, '').trim();
    const numbered = /^(\d+)\s*[:—-]\s*(.*)$/.exec(text); // "012: one artifact contract …" → "012 one artifact contract …"
    const title = (numbered ? `${numbered[1]} ${numbered[2].split(':')[0]}` : text.split(':')[0]).trim();
    return title ? [{ id, num: id.split('-')[0], title }] : [];
  });
}

// --- runs ------------------------------------------------------------------------------------------------------------

function listFiles(dir) {
  const out = [];
  const walk = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (out.length >= FILES_MAX) return;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isSymbolicLink()) continue; // a link may point outside the run; never listed, never served
      if (e.isDirectory()) walk(path.join(d, e.name), r); else if (e.isFile()) out.push(r);
    }
  };
  try { walk(dir, ''); } catch { /* unreadable */ }
  return out.sort();
}

/** Run folders: <subject folder>/runs/<run>/. */
function runDirs(vault) {
  return subjectDirs(vault).flatMap(({ project, subject, dir }) => subdirs(path.join(dir, 'runs')).map((r) => ({ dir: path.join(dir, 'runs', r), project, subject, folder: r })));
}

// The sheets a playbook writes, in the order a waiting run most likely waits on them (plan 012 will fix one name each).
const SHEETS = ['sheets/go-ahead.md', 'plan.md', 'repro-sheet.md', 'handoff-sheet.md', 'findings-sheet.md', 'review-sheet.md', 'plan-sheet.md', 'feedback-sheet.md', 'ship/sheet.md', 'final/sheet.md'];
const inRun = (dir, rel) => { const f = path.join(dir, ...String(rel).split('/')); return !rel.includes('..') && fs.existsSync(f) && fs.statSync(f).isFile() ? f : null; };

/** The sheet a waiting run waits on: its title, numbered choices (top-level `1.` lines, after a "Choices" line when
 *  there is one) and its "Answer …" line. Candidates first, then the usual sheet names. */
function sheetOf(dir, candidates, cache) {
  const rel = [...candidates.filter(Boolean), ...SHEETS].find((c) => inRun(dir, c));
  if (!rel) return { sheet_file: null, sheet_title: null, items: [], answer_hint: null };
  const r = cached(cache, inRun(dir, rel), (text) => {
    const lines = text.split(/\r?\n/);
    const start = lines.findIndex((l) => /^(Choices|Decisions|Items|Questions)\b/i.test(l.trim()));
    const items = lines.slice(start >= 0 ? start : 0).filter((l) => /^\d+[.)]\s+\S/.test(l)).slice(0, 12).map((l) => (l.length > 320 ? `${l.slice(0, 319)}…` : l));
    const hint = lines.find((l) => /^Answer\b/.test(l.trim()));
    return { title: (lines.find((l) => /^#\s/.test(l)) ?? '').replace(/^#+\s*/, '').trim() || null, items, hint: hint ? hint.trim().slice(0, 320) : null };
  });
  const v = r.value ?? { title: null, items: [], hint: null };
  return { sheet_file: rel, sheet_title: v.title, items: v.items, answer_hint: v.hint };
}

/** A run's ticket title: the `Summary:` line of its intake.md (the tracker's own title), else none. */
function intakeTitle(dir, cache) {
  const f = inRun(dir, 'intake.md');
  if (!f) return null;
  const r = cached(cache, f, (text) => { const m = /^Summary:\s*(.+)$/m.exec(text); return m ? m[1].trim().slice(0, 200) : null; });
  return r.value ?? null;
}

/** A project's display name (`name` in its project.yaml) and its repositories named by their remote's last segment,
 *  read at run time from the Vault: Core never holds these names. */
function projectMeta(vault, p, cache) {
  if (!p) return { name: null, repos: [] };
  const r = cached(cache, path.join(vault, 'projects', p.dir, 'project.yaml'), (t) => parseSubset(t));
  const name = str(r.value?.name);
  const repos = p.repos.map((x) => ({ key: x.key, name: (String(x.remote || '').replace(/\.git$/, '').split(/[\\/]/).filter(Boolean).at(-1)) || x.key }));
  return { name, repos };
}

/** The stage timeline of a run (slice 5): per phase, its first and last event, the steps and gates in it, and a status:
 *  done, current, waiting (for the owner), failed (its last gate failed), blocked, skipped (passed without a step) or
 *  upcoming. A closed run has every reached phase done. */
function phaseSpans(lanes, marks, status, waiting) {
  const cur = lanes.findIndex((l) => l.key === marks.at(-1)?.lane);
  const closed = CLOSED.has(status);
  return lanes.map((l, i) => {
    const ms_ = marks.filter((m) => m.lane === l.key && m.ts);
    const gates = ms_.filter((m) => m.kind === 'gate').map((m) => ({ id: m.label, result: m.result ?? null, ts: m.ts }));
    const times = ms_.map((m) => m.ts).sort();
    let st;
    if (closed) st = ms_.length ? 'done' : 'skipped';
    else if (i < cur) st = ms_.length ? 'done' : 'skipped';
    else if (i > cur || cur < 0) st = 'upcoming';
    else st = waiting ? 'waiting' : status === 'blocked' ? 'blocked' : gates.at(-1)?.result === 'fail' ? 'failed' : 'current';
    return { key: l.key, title: l.title, status: st, start: times[0] ?? null, end: times.at(-1) ?? null, steps: ms_.filter((m) => m.kind === 'step').length, gates, events: ms_.length };
  });
}

function readRun(loc, { cache, phases, skipped }) {
  const stateFile = path.join(loc.dir, 'state.yaml');
  const base = { id: `${loc.project}/${loc.subject}/${loc.folder}`, project: loc.project, subject: loc.subject, folder: loc.folder, dir: loc.dir, files: listFiles(loc.dir), sessions: [], problems: [] };
  if (!fs.existsSync(stateFile)) {
    const playbook = /(bug-resolution|feature-development|pr-review|pr-feedback|doc-audit|ticket-tester)/.exec(loc.folder)?.[1] ?? null;
    return { ...base, legacy: true, playbook, status: 'legacy', title: intakeTitle(loc.dir, cache), events: [], evidence: [], timeline: { lanes: [], marks: [] }, waiting: null };
  }
  const st = cached(cache, stateFile, (t) => parseSubset(t));
  if (st.err) { skipped.push({ file: stateFile, error: st.err }); return null; }
  const s = st.value;
  const ledgerFile = path.join(loc.dir, 'ledger.jsonl');
  const lg = fs.existsSync(ledgerFile) ? cached(cache, ledgerFile, (t) => {
    const ev = []; const bad = [];
    t.split('\n').forEach((l, i) => { if (!l.trim()) return; try { ev.push(JSON.parse(l)); } catch { bad.push(`ledger line ${i + 1} is not JSON`); } });
    return { ev, bad };
  }) : { value: { ev: [], bad: [] } };
  if (lg.err) skipped.push({ file: ledgerFile, error: lg.err });
  const events = (lg.value?.ev ?? []).filter((e) => e && typeof e === 'object');
  const problems = [...(lg.value?.bad ?? [])];
  for (const e of events) if (e.kind === 'evidence' && e.artifact && !/^[a-z]+:/i.test(e.artifact) && !fs.existsSync(path.join(loc.dir, ...String(e.artifact).split('/')))) problems.push(`evidence ${e.id} cites ${e.artifact}, which does not exist`);

  const ph = phases[s.playbook] ?? null;
  const lanes = ph ? ph.lanes.map((l) => ({ ...l })) : [];
  const marks = [];
  let lane = lanes[0]?.key;
  for (const e of events) {
    if (e.kind === 'step') { lane = laneOf(e.step, lane, ph); marks.push({ ts: e.ts, kind: 'step', lane, label: e.step, detail: e.result }); }
    else if (e.kind === 'gate') { lane = laneOf(e.id, lane, ph); marks.push({ ts: e.ts, kind: 'gate', lane, label: e.id, result: e.result, detail: e.evidence }); }
    // The owner's own words and process commands stay in the ledger (CKP-NFR-05); the page gets what and when.
    else if (e.kind === 'answer') marks.push({ ts: e.ts, kind: 'answer', lane, label: `your answer: ${e.sheet} item ${e.item}` });
    else if (e.kind === 'side_effect') marks.push({ ts: e.ts, kind: 'side_effect', lane, label: e.action, detail: e.target });
    else if (e.kind === 'review') marks.push({ ts: e.ts, kind: 'review', lane, label: `review r${e.round}`, result: e.result, detail: `C${e.critical} H${e.high} M${e.medium} L${e.low}` });
    else if (e.kind === 'process') marks.push({ ts: e.ts, kind: 'process', lane, label: `process ${e.event} (${e.pid ?? e.task_id})` });
  }
  // Lanes the PRD does not name (a playbook without a PRD, or an unexpected prefix) are added in order of use.
  for (const m of marks) if (m.lane && !lanes.some((l) => l.key === m.lane)) lanes.push({ key: m.lane, title: m.lane });

  // Processes started and not stopped (R-OPS-01).
  let running = [];
  for (const e of events.filter((x) => x.kind === 'process')) {
    const same = (p) => (e.pid !== undefined && p.pid === e.pid) || (e.task_id !== undefined && p.task_id === e.task_id);
    if (e.event === 'started') running.push(e); else if (e.event === 'stopped') running = running.filter((p) => !same(p));
  }
  const lastGate = [...events].reverse().find((e) => e.kind === 'gate');
  const status = String(s.status ?? 'unknown');
  // `sheet` on a human gate line comes with plan 012 (RUN-ART); absent, the sheet is the file handoff.open names, or
  // the first sheet the run folder holds. Its numbered choices and its "Answer like …" line say what the owner owes.
  const open = arr(s.handoff?.open).map(String);
  const waiting = WAITING.has(status) ? { gate: lastGate?.result === 'waiting' ? lastGate.id : (s.next ?? null), sheet: lastGate?.result === 'waiting' ? str(lastGate.sheet) : null, since: lastGate?.result === 'waiting' ? lastGate.ts : s.updated ?? null, open } : null;
  // Plan 012 (RUN-ART): `sheet` is a kind whose file is sheets/<kind>.md; an exception stop (X-INFO, X-SCOPE, …) has no
  // file and asks in handoff.open.
  const kindFile = (k) => (!k ? null : /\.md$/.test(k) ? k : `sheets/${k}.md`);
  if (waiting && /^X-/.test(waiting.sheet ?? '')) Object.assign(waiting, { sheet_file: null, sheet_title: null, items: [], answer_hint: null });
  else if (waiting) Object.assign(waiting, sheetOf(loc.dir, [kindFile(waiting.sheet), ...open.flatMap((o) => [...o.matchAll(/([\w./-]+\.md)\b/g)].map((m) => m[1]))], cache));
  return {
    ...base, legacy: false,
    playbook: s.playbook ?? null, run: s.run ?? null, status, next: s.next ?? null, route: s.route ?? null,
    title: intakeTitle(loc.dir, cache),
    started: s.started ?? events[0]?.ts ?? null, updated: s.updated ?? events.at(-1)?.ts ?? null,
    estimate_min: s.estimate_min ?? null, elapsed_min: s.elapsed_min ?? null, stop_at_min: s.stop_at_min ?? null,
    slice: s.slice ?? null, progress: s.progress ?? null,
    repos: Object.entries(s.repos ?? {}).map(([key, r]) => ({ key, branch: r?.branch ?? null, base: r?.base ?? null, worktree: r?.worktree ?? null })),
    handoff: s.handoff ?? null,
    events, problems, running: running.map((p) => ({ pid: p.pid ?? null, task_id: p.task_id ?? null, ts: p.ts ?? null })),
    evidence: events.filter((e) => e.kind === 'evidence').map((e) => ({ id: e.id, claim: e.claim, status: e.status, artifact: e.artifact, ts: e.ts })),
    side_effects: events.filter((e) => e.kind === 'side_effect').map((e) => ({ action: e.action, target: e.target, ts: e.ts })),
    reviews: events.filter((e) => e.kind === 'review').map((e) => ({ round: e.round, critical: e.critical, high: e.high, result: e.result, ts: e.ts })),
    timeline: { lanes, marks, phases: phaseSpans(lanes, marks, status, waiting) },
    waiting,
    session_ids: [...new Set(events.map((e) => e.session).filter(Boolean).map(String))],
  };
}

// --- snapshot ----------------------------------------------------------------------------------------------------------

/**
 * Build the snapshot. Options: vault, core, sessionsDir (~/.claude/sessions), projectsDir (~/.claude/projects), now (ms),
 * isAlive(pid), projectOf(vault, cwd, hint, cache), cache (createCache()), pathExists(p).
 */
export function buildSnapshot(opts) {
  const {
    vault, core = path.resolve(import.meta.dirname, '..', '..'),
    sessionsDir = path.join(os.homedir(), '.claude', 'sessions'), projectsDir = path.join(os.homedir(), '.claude', 'projects'),
    now = Date.now(), isAlive = pidAlive, projectOf = defaultProjectOf, cache = createCache(), pathExists = fs.existsSync,
  } = opts;
  const skipped = [];
  let projects = [];
  try { projects = loadProjects(vault); } catch (e) { skipped.push({ file: path.join(vault, 'projects'), error: e.message }); }
  const prefixes = projects.flatMap((p) => p.prefixes);
  const phases = fresh(cache, 'phases', () => phasesOf(core));
  if (!cache.projectsAt || now - cache.projectsAt > 60000) { cache.projects = new Map(); cache.projectsAt = now; } // resolver memo

  // Finished sessions from their digests; notes per subject.
  const byId = new Map();
  const notes = new Map();
  for (const f of digestFiles(vault)) {
    const r = cached(cache, f.file, (t) => parseFlowYaml(t));
    if (r.err) { skipped.push({ file: f.file, error: r.err }); continue; }
    // A `- ~` line parses to null: only map items are notes.
    if (f.notes) { if (Array.isArray(r.value)) notes.set(`${f.project}/${f.subject}`, r.value.filter((n) => n && typeof n === 'object' && !Array.isArray(n))); continue; }
    const d = r.value;
    if (!d || typeof d !== 'object' || Array.isArray(d) || !d.session) { skipped.push({ file: f.file, error: 'no session field' }); continue; }
    try {
      const rec = sessionRecord({ ...d, project: d.project ?? f.project, subject: d.subject ?? f.subject }, { file: f.file });
      const prev = byId.get(rec.id);
      if (!prev || ms(rec.last) >= ms(prev.last)) byId.set(rec.id, rec);
    } catch (e) { skipped.push({ file: f.file, error: e.message }); }
  }
  // From the transcript while it is on disk, for the token days: the title and run folders the digest does not keep,
  // and, for a digest without tokens_by (gap G1), the token split.
  const splitSince = now - LIMITS.tokenDays * 86400000;
  for (const rec of byId.values()) {
    if (!(ms(rec.started) >= splitSince)) continue;
    const t = findTranscript(projectsDir, rec.cwd, rec.id, cache);
    const f = t && transcriptFacts(t, cache);
    if (!f) continue;
    rec.title = f.title ?? rec.title; rec.run_refs = f.run_refs; rec.tracker = { ...f.tracker, ...rec.tracker };
    if (!rec.tokens_by) { rec.tokens_by = { ...f.by, source: 'transcript' }; rec.tokens_new = newWork(f.by); }
  }

  // Live sessions from the registry (CKP-COR-01, 02, 05).
  for (const e of readRegistry(sessionsDir, cache, skipped)) {
    try {
      const id = String(e.sessionId);
      const transcript = findTranscript(projectsDir, str(e.cwd), id, cache);
      const prev = byId.get(id);
      const base = { id, name: str(e.name), cwd: str(e.cwd), started: isoOf(e.startedAt), file: transcript ?? prev?.file ?? null, entrypoint: str(e.entrypoint) };
      if (!isAlive(e.pid)) {
        // CKP-COR-05: the process is gone, so the session ended. Its digest stands; without one, its transcript does
        // until the next catch-up digests it.
        if (prev || !transcript) continue;
        const d = liveDigest(transcript, { vault, cache, now, prefixes, projectOf });
        if (d) byId.set(id, sessionRecord({ ...d, session: id }, { ...base, live: false, status: 'ended', source: 'transcript' }));
        continue;
      }
      const live = transcript ? liveDigest(transcript, { vault, cache, now, prefixes, projectOf }) : null;
      // A "busy" entry whose transcript has not moved for an hour is not working (a crash, or a PID reused by Windows).
      let tm = null;
      try { tm = transcript ? fs.statSync(transcript).mtimeMs : null; } catch { /* gone */ }
      const quiet = e.status === 'busy' && tm != null && now - tm > LIMITS.busyQuietMin * 60000;
      const status = e.status === 'busy' && !quiet ? 'busy' : 'idle';
      const since = quiet ? tm : num(e.statusUpdatedAt ?? e.updatedAt) || null;
      const extra = { ...base, live: true, status, status_since: since, source: live ? 'live' : 'digest' };
      const rec = live ? sessionRecord({ ...live, session: id }, extra) : prev ? { ...prev, name: extra.name, live: true, status, status_since: since, ended: null, entrypoint: base.entrypoint } : sessionRecord({ session: id, cwd: base.cwd, project: projectOf(vault, base.cwd, undefined, cache) }, extra);
      rec.open = openLinks({ ...rec, cwd: base.cwd ?? rec.cwd });
      byId.set(rec.id, rec);
    } catch (err) { skipped.push({ file: path.join(sessionsDir, `${e.pid}.json`), error: err.message }); }
  }
  const sessions = [...byId.values()].sort((a, b) => ms(b.last ?? b.started) - ms(a.last ?? a.started));
  for (const s of sessions) { const r = relationOf(s); s.relation = r.relation; s.relation_why = r.why; }
  // What the tracker says about each issue key, from any transcript that fetched it (newest session wins), dated by
  // that session (its end, or its start while it runs, so a live session's own alerts never look resolved by it): a
  // closed status is a dated outcome a later session can reopen.
  const trackerByKey = new Map();
  for (const s of [...sessions].reverse()) for (const [k, v] of Object.entries(s.tracker ?? {})) if (v.title) trackerByKey.set(k.toUpperCase(), { ...v, ts: s.live ? s.started : s.last ?? s.started });

  // Runs, and the links between runs and sessions (CKP-COR-03).
  const runs = runDirs(vault).map((loc) => readRun(loc, { cache, phases, skipped })).filter(Boolean);
  for (const run of runs) {
    const from = ms(run.started);
    const to = CLOSED.has(run.status) ? ms(run.updated) : now;
    for (const s of sessions) {
      // The full id, or an 8-character prefix either way (digest file names use 8); a shorter value confirms nothing.
      // Or the session's own tool calls touched this run's folder (its transcript says so).
      const confirmed = (run.session_ids ?? []).some((id) => id === s.id || (id.length >= 8 && s.id.startsWith(id)) || (s.id.length >= 8 && id.startsWith(s.id)))
        || s.run_refs.includes(`${run.subject}/${run.folder}`);
      const sameSubject = s.project === run.project && s.subject === run.subject;
      const sFrom = ms(s.started);
      const sTo = s.live ? now : ms(s.ended ?? s.last);
      const overlap = sameSubject && Number.isFinite(sFrom) && Number.isFinite(from) && sFrom <= (Number.isFinite(to) ? to : now) && (Number.isFinite(sTo) ? sTo : now) >= from;
      const link = confirmed ? 'confirmed' : overlap && !run.legacy ? 'probable' : null;
      if (!link) continue;
      run.sessions.push({ id: s.id, link });
      s.runs.push({ run: run.id, link });
    }
  }

  // Subjects.
  const subjects = new Map();
  const plans = fresh(cache, 'plans', () => planTitles(core));
  const subjectOfKey = (project, subject) => {
    const k = `${project}/${subject}`;
    const kind = subjectKind(subject);
    const title = kind === 'plan' ? plans.find((p) => p.id === subject.slice(5) || p.id.startsWith(`${subject.slice(5)}-`) || p.num === subject.slice(5))?.title ?? null : null;
    if (!subjects.has(k)) subjects.set(k, { project, subject, kind, title, parent: null, runs: [], sessions: [], mentioned: [], notes: notes.get(k) ?? [], tokens: 0, tokens_agents: 0, tokens_new: 0, tokens_split: true, commits: 0, active_min: 0, last: null, status: null, playbook: null, phase: null, next: null, live: 0, alerts: 0 });
    return subjects.get(k);
  };
  for (const k of notes.keys()) { const [p, ...rest] = k.split('/'); subjectOfKey(p, rest.join('/')); }
  for (const s of sessions) {
    if (!s.subject) continue;
    const row = subjectOfKey(s.project, s.subject);
    // A session that only mentioned the subject is listed apart and counts toward nothing of it.
    if (s.relation === 'mentioned') { row.mentioned.push(s.id); continue; }
    row.sessions.push(s.id);
    row.tokens += s.tokens_total; row.tokens_agents += s.tokens_agents; row.commits += s.commits.length; row.active_min += s.active_min;
    if (s.tokens_new == null) row.tokens_split = false; else row.tokens_new += s.tokens_new;
    if (s.live) row.live++;
    const t = s.live ? new Date(now).toISOString() : s.last;
    if (!row.last || ms(t) > ms(row.last)) row.last = t;
  }
  for (const r of [...runs].sort((a, b) => ms(a.started) - ms(b.started))) {
    const row = subjectOfKey(r.project, r.subject);
    row.runs.push(r.id);
    row.status = r.status; row.playbook = r.playbook; row.next = r.next ?? null;
    row.phase = r.timeline.marks.at(-1)?.lane ?? null;
    if (!row.last || ms(r.updated) > ms(row.last)) row.last = r.updated;
    if (r.title && row.kind !== 'plan') row.title = r.title; // the tracker's title, from the latest run's intake
  }
  // A ticket's title: its intake (above), else what the tracker said when a session fetched it, else none (the page
  // shows the key). A session's own title says what that session did, never what the ticket is. The tracker's parent
  // (the epic or feature) groups tickets on the board.
  for (const row of subjects.values()) {
    if (row.kind !== 'ticket') continue;
    const t = trackerByKey.get(row.subject.toUpperCase());
    if (t && !row.title) { row.title = t.title; row.title_from = 'tracker'; }
    if (t?.parent_title) row.parent = { key: t.parent_key, title: t.parent_title };
  }

  // Task progress (plan 013, progress.mjs): a branch or PR subject that names a ticket of its project joins it; each
  // task gets its state (activity, outcome, board column), its stages and each of its sessions a story.
  const sessionById = new Map(sessions.map((s) => [s.id, s]));
  const runById = new Map(runs.map((r) => [r.id, r]));
  const ticketKeys = new Map();
  for (const row of subjects.values()) if (row.kind === 'ticket') (ticketKeys.get(row.project) ?? ticketKeys.set(row.project, new Set()).get(row.project)).add(row.subject.toUpperCase());
  for (const row of subjects.values()) {
    row.aliases = []; row.alias_of = null;
    const key = aliasOf(row.subject, ticketKeys.get(row.project) ?? new Set());
    if (key) row.alias_of = [...subjects.values()].find((x) => x.project === row.project && x.kind === 'ticket' && x.subject.toUpperCase() === key)?.subject ?? null;
  }
  for (const row of subjects.values()) if (row.alias_of) subjects.get(`${row.project}/${row.alias_of}`)?.aliases.push(row.subject);
  const tasks = new Map();
  for (const row of subjects.values()) {
    const members = [row, ...row.aliases.map((a) => subjects.get(`${row.project}/${a}`)).filter(Boolean)];
    const ss = members.flatMap((m) => m.sessions.map((id) => sessionById.get(id))).filter(Boolean);
    const rs = members.flatMap((m) => m.runs.map((id) => runById.get(id))).filter(Boolean);
    const ns = members.flatMap((m) => m.notes ?? []);
    const tracker = row.kind === 'ticket' ? trackerByKey.get(row.subject.toUpperCase()) ?? null : null;
    const bug = rs.some((r) => r.playbook === 'bug-resolution') || /bug|defect/i.test(tracker?.type ?? '');
    const st = taskState({ runs: rs, notes: ns, tracker, sessions: ss, now });
    row.state = { activity: st.activity, column: st.column, last: st.last };
    row.outcome = st.outcome;
    row.bug = bug;
    row.tracker_status = tracker?.status ?? null;
    row.milestones = taskMilestones({ runs: rs, sessions: ss, outcome: st.outcome, subject: row.subject, bug });
    tasks.set(`${row.project}/${row.subject}`, { sessions: ss, outcome: st.outcome });
    if (row.alias_of) continue;
    for (const s of ss) s.story = sessionStory(s, { note: noteOf(s, ns), milestones: sessionMilestones(s, row.subject, { bug }) });
  }
  for (const s of sessions) if (!s.story) s.story = sessionStory(s, { note: null, milestones: sessionMilestones(s, s.subject) });

  // Alerts by what they still mean (plan 013 D7): quality signals and alerts a later event resolved are kept apart.
  const raised = alertsOf({ runs, sessions, now, pathExists });
  const life = alertLifecycle(raised, tasks);
  const alerts = life.alerts;
  const mentionedIds = new Set(sessions.filter((s) => s.relation === 'mentioned').map((s) => s.id));
  for (const a of alerts) { if (a.session && mentionedIds.has(a.session)) continue; const row = subjects.get(`${a.project}/${a.subject}`); if (row) row.alerts++; }

  // Projects: registered ones plus any project id seen in the stores.
  const lessons = (id) => filesIn(path.join(vault, 'inbox', id), /\.md$/).length;
  const ids = new Set([...projects.map((p) => p.id), ...[...subjects.values()].map((s) => s.project), ...sessions.map((s) => s.project)]);
  const projectRows = [...ids].sort().map((id) => {
    const subs = [...subjects.values()].filter((s) => s.project === id);
    const ss = sessions.filter((s) => s.project === id);
    const meta = projectMeta(vault, projects.find((p) => p.id === id), cache);
    return {
      id, name: meta.name, repos: meta.repos, registered: projects.some((p) => p.id === id), subjects: subs.length,
      live: ss.filter((s) => s.live).length, busy: ss.filter((s) => s.status === 'busy').length,
      waiting: runs.filter((r) => r.project === id && WAITING.has(r.status)).length,
      tokens: ss.reduce((n, s) => n + s.tokens_total, 0), alerts: alerts.filter((a) => a.project === id).length, lessons: lessons(id),
      last: subs.map((s) => s.last).filter(Boolean).sort().at(-1) ?? null,
    };
  });

  // Tokens per day and project, main session against agents.
  const since = now - LIMITS.tokenDays * 86400000;
  const days = new Map();
  for (const s of sessions) {
    const t = ms(s.started);
    if (!Number.isFinite(t) || t < since) continue;
    const k = `${dayOf(t)}|${s.project}`;
    const row = days.get(k) ?? { day: dayOf(t), project: s.project, main: 0, agents: 0, sessions: 0, active_min: 0 };
    row.main += s.tokens; row.agents += s.tokens_agents; row.sessions++; row.active_min += s.active_min;
    days.set(k, row);
  }
  const today = dayOf(now);
  // Sessions started today: a session that spans days would bring all its tokens and minutes into today.
  const todays = sessions.filter((s) => dayOf(s.started) === today);
  const kpis = {
    sessions_today: todays.length,
    active_min_today: todays.reduce((n, s) => n + s.active_min, 0),
    tokens_today: todays.reduce((n, s) => n + s.tokens_total, 0),
    tokens_agents_today: todays.reduce((n, s) => n + s.tokens_agents, 0),
    commits_today: todays.reduce((n, s) => n + s.commits.filter((c) => dayOf(c.ts) === today).length, 0),
    live_busy: sessions.filter((s) => s.status === 'busy').length,
    live_idle: sessions.filter((s) => s.live && s.status === 'idle').length,
    runs_waiting: runs.filter((r) => WAITING.has(r.status)).length,
    runs_active: runs.filter((r) => r.status === 'active').length,
    alerts_open: alerts.length,
    alerts_critical: alerts.filter((a) => a.severity === 'critical').length,
  };

  return {
    generated: new Date(now).toISOString(),
    limits: { ...LIMITS, horizonDays: PROGRESS.horizonDays },
    projects: projectRows,
    subjects: [...subjects.values()].sort((a, b) => ms(b.last) - ms(a.last)),
    sessions,
    // `dir` stays for the server's file reader; the page never receives it (serve.mjs lite and /api/run drop it).
    runs: runs.map(({ events, ...r }) => ({ ...r, events: events.map(({ ts, kind, step, id, result, sheet, item, action, target, status, claim, session, milestone, summary }) => ({ ts, kind, step, id, result, sheet, item, action, target, status, claim, session, milestone, summary })) })),
    alerts,
    alerts_quality: life.quality,
    alerts_resolved: life.resolved,
    kpis,
    tokensByDay: [...days.values()].sort((a, b) => a.day.localeCompare(b.day) || a.project.localeCompare(b.project)),
    skipped,
  };
}

// --- alerts (PRD §7) -----------------------------------------------------------------------------------------------------

export function alertsOf({ runs, sessions, now, pathExists = fs.existsSync }) {
  const out = [];
  const add = (id, severity, title, o) => out.push({ id, severity, title, ...o });
  const liveOn = (r) => sessions.some((s) => s.live && s.project === r.project && s.subject === r.subject);
  for (const r of runs) {
    if (r.legacy) continue;
    const where = { project: r.project, subject: r.subject, run: r.id };
    const closed = CLOSED.has(r.status);
    if (!closed && typeof r.stop_at_min === 'number' && typeof r.elapsed_min === 'number') {
      if (r.elapsed_min >= r.stop_at_min) add('ALR-BUDGET', 'critical', `Over budget: ${r.elapsed_min} of ${r.stop_at_min} min`, { ...where, since: r.updated });
      else if (r.elapsed_min >= LIMITS.budgetWarn * r.stop_at_min) add('ALR-BUDGET', 'medium', `Near the stop point: ${r.elapsed_min} of ${r.stop_at_min} min`, { ...where, since: r.updated });
    }
    if (r.running.length && (closed || !liveOn(r))) add('ALR-PROCESS', 'critical', `${r.running.length} process(es) started and never stopped: ${r.running.map((p) => p.pid ?? p.task_id).join(', ')}`, { ...where, since: r.running[0].ts });
    if (r.problems.length) add('ALR-LEDGER', 'critical', `Run record problem: ${r.problems[0]}${r.problems.length > 1 ? ` (+${r.problems.length - 1})` : ''}`, { ...where, since: r.updated });
    if (r.status === 'active' && !liveOn(r) && minutesBetween(r.updated, now) > LIMITS.staleMin) add('ALR-STALE', 'high', `In progress, but no session has worked on it for ${spell(minutesBetween(r.updated, now))}`, { ...where, since: r.updated });
    if (r.waiting && minutesBetween(r.waiting.since ?? r.updated, now) > LIMITS.waitMin) add('ALR-WAITING', 'medium', `Waiting for your answer at ${r.waiting.gate ?? r.next} for ${spell(minutesBetween(r.waiting.since ?? r.updated, now))}`, { ...where, since: r.waiting.since ?? r.updated });
    if (closed) for (const repo of r.repos) if (repo.worktree && pathExists(repo.worktree)) add('ALR-WORKTREE', 'medium', `Worktree left on disk: ${repo.worktree}`, { ...where, since: r.updated });
  }
  for (const s of sessions) {
    const where = { project: s.project, subject: s.subject, session: s.id };
    if (s.live && s.status === 'idle') {
      const idle = minutesBetween(s.status_since, now);
      if (idle > LIMITS.waitMin && idle <= LIMITS.dormantHours * 60) add('ALR-WAITING', 'medium', `${s.name ?? s.id.slice(0, 8)} has waited for your reply for ${spell(idle)}`,{ ...where, since: new Date(ms(s.status_since)).toISOString() });
    }
    if (s.live && s.peak_context >= LIMITS.contextShare * s.context_window) add('ALR-CONTEXT', 'medium', `Context at ${Math.round((100 * s.peak_context) / s.context_window)} % of ${s.context_window.toLocaleString('en-US')}`, { ...where, since: s.last });
    const recent = s.live || (now - ms(s.ended ?? s.last)) / 3600000 <= LIMITS.alertLookbackHours;
    if (!recent) continue;
    const f = new Set(s.flags);
    if (f.has('last_check_red')) add('ALR-RED', 'high', 'Last check was red', { ...where, since: s.last });
    const badAgents = s.agents.filter((a) => a.result === 'error' || (!s.live && a.result === 'unfinished'));
    if (badAgents.length || (!s.live && f.has('agent_unfinished'))) add('ALR-AGENT', 'high', `Agent failed or unfinished: ${badAgents.map((a) => a.desc).join('; ') || 'see session'}`, { ...where, since: s.last });
    // Edits after the last check or commit are normal in a session still working.
    if (!s.live && (f.has('no_check_after_edit') || f.has('edits_after_last_commit'))) add('ALR-NOCHECK', 'low', f.has('no_check_after_edit') ? 'Edits after the last check' : 'Edits after the last commit', { ...where, since: s.last });
    const fr = ['denied', 'interrupted', 'compacted'].filter((x) => f.has(x));
    if (fr.length) add('ALR-FRICTION', 'low', `Friction: ${fr.join(', ')}`, { ...where, since: s.last });
    if ((String(s.project).startsWith('_') || !s.subject) && s.edits > 0) add('ALR-UNFILED', 'low', s.subject ? 'Edited files with no project' : 'Edited files with no subject', { ...where, since: s.last });
  }
  return out.sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity) || ms(a.since) - ms(b.since));
}

/** Whether a process is alive (signal 0 checks without touching it). */
export function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}
