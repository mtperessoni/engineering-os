// What a session transcript says: token split, title, run folders touched, tracker answers, what runs now and what it
// asks the owner; the live digest of an open transcript. Read-only; prompts stay out.
import fs from 'node:fs';
import path from 'node:path';
import { digestLines, redactText, subjectOf } from '../../run-log/log.mjs';
import { LIMITS } from '../limits.mjs';
import { messageCost } from '../prices.mjs';
import { dayOf, ms } from '../shared/time.mjs';
import { arr, cached, filesIn, isDir, str, subdirs } from './read.mjs';

/** Several streams' tokens by day and model as one list: a session and its subagents. */
function mergeUsage(lists) {
  const out = new Map();
  for (const u of lists.flat()) {
    const k = `${u.day}|${u.model}`;
    const row = out.get(k);
    if (row) { row.new += u.new; row.reread += u.reread; if (u.usd != null) row.usd = (row.usd ?? 0) + u.usd; } else out.set(k, { ...u });
  }
  return [...out.values()];
}

/** The folder name the harness gives a cwd under ~/.claude/projects. */
export const transcriptSlug = (cwd) => String(cwd).replace(/[^A-Za-z0-9]/g, '-');

export function findTranscript(projectsDir, cwd, sessionId, cache) {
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

export function readSubagents(transcript) {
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

/** The in-memory digest of a transcript still being written (CKP-COR-01): same functions as the run log, no file. */
export function liveDigest(transcript, { vault, cache, now, prefixes, projectOf }) {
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
  const refs = new Set(use.run_refs);
  const tracker = { ...use.tracker };
  const days = [use.usage_by_day];
  for (const sub of readSubagents(transcript)) { const s = usageOf(sub.lines); days.push(s.usage_by_day); s.run_refs.forEach((x) => refs.add(x)); Object.assign(tracker, s.tracker); }
  const d = {
    // tokens_by is the main session's, as in a digest: the agents' are in body.tokens_agents_by, and sessionRecord adds them.
    ...body, project, subject, subject_from: from, repo, source: 'live', tokens_by: { ...use.by, source: 'transcript' }, usage_by_day: mergeUsage(days),
    activity: { buckets: use.buckets, now: use.now }, title: use.title, last_text: use.last_text, asking: use.asking, ask: use.ask, run_refs: [...refs], tracker,
    owner_last: use.owner_last, handback_at: use.handback_at, peer_reply: use.peer_reply, background: use.background, interrupted: use.interrupted,
  };
  memo.set(transcript, { mtime: st.mtimeMs, at: now, d });
  return d;
}
export const RUN_REF = /tickets[\\/]+([A-Za-z0-9._-]+)[\\/]+runs[\\/]+([A-Za-z0-9._-]+)/g;

// A tool call that writes: a file edit, the ledger or state tools, or a shell command that redirects, copies, moves or
// creates. Reading a run's files (another session auditing it) is not working on it.
export const WRITE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
export const WRITE_CMD = /ledger\.mjs|checks\.mjs|>\s*["']?[^\s|&]|\b(?:Out-File|Set-Content|Add-Content|New-Item|Copy-Item|Move-Item|tee|cp|mv|mkdir|touch)\b/;
export const writesInto = (c) => WRITE_TOOLS.has(c.name) || ((c.name === 'Bash' || c.name === 'PowerShell') && WRITE_CMD.test(String(c.input?.command ?? '')));
export const TEXT_MAX = 700;

/** The owner speaking (plan 018 D2): a human turn that is neither a meta record nor a background task's notification
 *  (the run log's isHumanTurn, less the notifications it subtracts from owner_turns). */
function isOwnerTurn(r) {
  if (r?.type !== 'user' || r.isMeta || !(r.origin?.kind === 'human' || r.turnOrigin === 'human')) return false;
  const c = r.message?.content;
  const text = typeof c === 'string' ? c : arr(c).map((b) => (b?.type === 'text' ? b.text ?? '' : '')).join('\n');
  return Boolean(text.trim()) && !text.includes('<task-notification>');
}

/** What a transcript says, without its prompts: the token split, each message id counted once (the run log's rule);
 *  the session's /resume title (its latest `custom-title`, from /rename or the session-title hook, else its latest
 *  `ai-title`); the run folders its tool calls
 *  touched (`<subject>/<run folder>`, from any `tickets/<subject>/runs/<folder>` path in a tool input); the new-work and
 *  re-read tokens per local day and model (`usage_by_day`, from each message's own time and model); and, when
 *  `now` is given, new-work tokens (input + output + cache write) per 5-minute bucket over the last hour, the tool whose
 *  call has no result yet (its name only), the questions of an unanswered AskUserQuestion, and the model's last text
 *  message, redacted and cut (what it said to the owner last).
 *  Plan 029, with `now`: a turn another session started (`origin.kind` peer; a message that arrives mid-turn writes no
 *  such record) moves neither that last message nor `handback_at`, unless it asks the owner something; `peer_reply` says
 *  when one came after the hand-back. `background`: the jobs started and not yet notified or stopped. `interrupted`: when
 *  the owner stopped it, until it speaks again. */
export function usageOf(lines, now) {
  const by = { in: 0, out: 0, cache_read: 0, cache_write: 0 };
  const seen = new Set();
  const perDay = new Map();
  const buckets = now ? new Array(12).fill(0) : null;
  const open = new Map();
  const runRefs = new Set();
  const tracker = {}; // issue key -> {title, parent_key, parent_title}, from the tracker calls' results
  const trackerCalls = new Map();
  const asks = new Set(); // AskUserQuestion calls: their result is the owner's answer (review 1 of plan 018)
  let title = null, named = false, lastText = null, ownerLast = null;
  const owner = (ts) => { if (!(ms(ts) < ms(ownerLast))) ownerLast = ts; };
  let handbackAt = null, peerText = null, peerTextAt = null, peer = null, inPeerTurn = false, interrupted = null;
  const jobs = new Map(); // the tool call of each background job still running
  const jobByTask = new Map(); // its task id -> that tool call
  for (const l of lines) {
    const human = l.includes('"human"');
    const notice = l.includes('<task-notification>');
    if (!human && !notice && !l.includes('"usage"') && !l.includes('tool_') && !l.includes('-title"') && !l.includes('"peer"') && !l.includes('[Request interrupted')) continue;
    let r;
    try { r = JSON.parse(l); } catch { continue; }
    if (r.type === 'api-request-blob') continue; // a copy of a request's older messages, with no time: nothing happened
    if (human && isOwnerTurn(r)) { owner(r.timestamp); inPeerTurn = false; peer = null; peerText = null; interrupted = null; }
    if (r.type === 'user' && r.origin?.kind === 'peer') { inPeerTurn = true; peer = { from: str(r.origin.name), ts: r.timestamp }; peerText = null; }
    if (r.type !== 'assistant' && notice) { if (r.type === 'user') inPeerTurn = false; for (const x of l.matchAll(/<tool-use-id>([^<]+)<\/tool-use-id>/g)) jobs.delete(x[1]); }
    // A name given by /rename or the session-title hook (custom-title) is the session's name, as /resume shows it.
    if (r.type === 'custom-title' && typeof r.customTitle === 'string' && r.customTitle.trim()) { title = redactText(r.customTitle.trim()).slice(0, 140); named = true; continue; }
    if (r.type === 'ai-title' && typeof r.aiTitle === 'string' && r.aiTitle.trim()) { if (!named) title = redactText(r.aiTitle.trim()).slice(0, 140); continue; }
    const m = r.message;
    if (!m) continue;
    if (r.type === 'assistant') interrupted = null;
    if (Array.isArray(m.content)) {
      for (const c of m.content) {
        if (r.type === 'user' && c?.type === 'text' && String(c.text).startsWith('[Request interrupted')) interrupted = r.timestamp;
        if (c?.type === 'tool_use') {
          if (now && c.input?.run_in_background) jobs.set(c.id, { tool: c.name, desc: redactText(String(c.input.description ?? '')).slice(0, 120), since: r.timestamp });
          if (now && (c.name === 'TaskStop' || c.name === 'KillShell')) jobs.delete(jobByTask.get(c.input?.task_id ?? c.input?.shell_id));
          if (writesInto(c)) for (const x of JSON.stringify(c.input ?? {}).matchAll(RUN_REF)) runRefs.add(`${x[1]}/${x[2]}`);
          if (/jira|issue/i.test(String(c.name))) { const k = KEY_IN.exec(String(c.input?.issueIdOrKey ?? c.input?.issueKey ?? c.input?.key ?? JSON.stringify(c.input ?? {}))); if (k) trackerCalls.set(c.id, k[1]); }
          if (now) open.set(c.id, { tool: c.name, since: r.timestamp, input: c.name === 'AskUserQuestion' ? c.input : null });
          if (c.name === 'AskUserQuestion') asks.add(c.id);
        } else if (c?.type === 'tool_result') {
          const taskId = r.toolUseResult?.backgroundTaskId;
          if (now && taskId) {
            jobByTask.set(taskId, c.tool_use_id);
            const call = open.get(c.tool_use_id); // moved to the background while it ran
            if (!jobs.has(c.tool_use_id)) jobs.set(c.tool_use_id, { tool: call?.tool ?? null, desc: '', since: r.timestamp });
          }
          if (c.is_error) jobs.delete(c.tool_use_id);
          open.delete(c.tool_use_id);
          if (asks.has(c.tool_use_id)) { owner(r.timestamp); inPeerTurn = false; peer = null; peerText = null; }
          const key = trackerCalls.get(c.tool_use_id);
          if (key) {
            const text = typeof c.content === 'string' ? c.content : arr(c.content).map((b) => b?.text ?? '').join('\n');
            const t = trackerFromResult(text, key);
            if (t) tracker[key] = t;
          }
        }
        else if (now && c?.type === 'text' && r.type === 'assistant' && typeof c.text === 'string' && c.text.trim()) {
          const text = c.text.length > 6000 ? `${c.text.slice(0, 3000)}\n…\n${c.text.slice(-3000)}` : c.text; // its head and its closing question
          if (inPeerTurn) { peerText = text; peerTextAt = r.timestamp; } else { lastText = text; handbackAt = r.timestamp; peer = null; peerText = null; }
        }
      }
    }
    const u = m.usage;
    if (!u || (m.id && seen.has(m.id))) continue;
    if (m.id) seen.add(m.id);
    by.in += u.input_tokens || 0; by.out += u.output_tokens || 0;
    by.cache_read += u.cache_read_input_tokens || 0; by.cache_write += u.cache_creation_input_tokens || 0;
    const made = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0);
    const reread = u.cache_read_input_tokens || 0;
    if (made || reread) {
      const day = Number.isFinite(ms(r.timestamp)) ? dayOf(r.timestamp) : null;
      const model = str(m.model);
      const k = `${day}|${model}`;
      const row = perDay.get(k) ?? perDay.set(k, { day, model, new: 0, reread: 0, usd: null }).get(k);
      row.new += made; row.reread += reread;
      const cost = messageCost(model, u); // per message: a price can depend on its prompt, and on its cache's TTL
      if (cost != null) row.usd = (row.usd ?? 0) + cost;
    }
    if (buckets) {
      const age = (now - ms(r.timestamp)) / 60000;
      if (age >= 0 && age < 60) buckets[11 - Math.floor(age / 5)] += (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0);
    }
  }
  const last = [...open.values()].filter((o) => o.tool && Number.isFinite(ms(o.since))).sort((a, b) => ms(b.since) - ms(a.since))[0] ?? null;
  const asking = [...open.values()].filter((o) => o.input).flatMap((o) => arr(o.input.questions).map((q) => redactText(String(q?.question ?? '')).slice(0, 300)).filter(Boolean));
  // A peer's turn that asks the owner something is the hand-back; one with nothing before it is all there is to show.
  if (peerText && askOf(redactText(peerText))?.kind !== 'report') { lastText = peerText; handbackAt = peerTextAt; peer = null; }
  else if (peerText && !lastText) lastText = peerText;
  const said = lastText ? redactText(lastText.replace(/\s+/g, ' ').trim()) : null;
  return {
    by, usage_by_day: [...perDay.values()], buckets, title, run_refs: [...runRefs], asking, tracker, owner_last: ownerLast,
    handback_at: handbackAt, peer_reply: peer, interrupted, background: [...jobs.values()],
    ask: now ? askOf(lastText ? redactText(lastText) : null, asking) : null,
    last_text: said ? (said.length > TEXT_MAX ? `${said.slice(0, TEXT_MAX - 1)}…` : said) : null,
    now: last ? { tool: last.tool, since: new Date(ms(last.since)).toISOString() } : null,
  };
}

/** A tracker issue's title and parent from a tracker tool result (both shapes the Atlassian tools return:
 *  `{issues: {nodes: [{key, fields}]}}` and `{key, fields}`), with its status, status category and issue type when the
 *  answer has them (plan 013: a closed ticket is a confirmed outcome; a bug's red check is a reproduction). Null when
 *  the result has no summary. */
export function trackerFromResult(text, key) {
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
export const KEY_IN = /\b([A-Z][A-Z0-9]+-\d+)\b/;

/** What a session expects from the owner, from its last message (and any unanswered AskUserQuestion): `question`
 *  (it asks something), `decision` (a numbered list of choices to answer) or `report` (it finished and reports; it
 *  waits for the next instruction). Questions are the sentences ending in "?", options the top-level numbered lines,
 *  the summary its first sentence. Null when there is nothing to read. */
export function askOf(text, asking = []) {
  const raw = String(text ?? '').replace(/\*\*|__|`/g, '').trim();
  if (!raw && !asking.length) return null;
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const numbered = (l) => /^\d+[.)]\s+\S/.test(l);
  const options = lines.filter(numbered).slice(0, 8).map((l) => (l.length > 200 ? `${l.slice(0, 199)}…` : l));
  const prose = lines.filter((l) => !numbered(l) && !/^#+\s/.test(l) && !/^[-|]/.test(l)).join(' ');
  const sentences = prose.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean);
  const cut = (x) => (x.length > 220 ? `${x.slice(0, 219)}…` : x);
  const bullets = lines.filter((l) => /^-\s/.test(l) && l.endsWith('?')).map((l) => l.replace(/^-\s+/, ''));
  const questions = asking.length ? asking.map(cut) : [...sentences.filter((x) => x.endsWith('?')), ...bullets].slice(-3).map(cut);
  const summary = raw ? cut(sentences[0] ?? lines[0] ?? '') || null : null;
  // A numbered list is a decision when it asks, ends the message, or the prose after it requests an answer; a hand-back
  // that lists its "Done when" items and ends in prose asks nothing (review 1 of bbb5ab8).
  const lastOption = lines.findLastIndex(numbered);
  const after = lastOption < 0 ? '' : lines.slice(lastOption + 1).join(' ');
  const requests = /\b(reply|respond|answer|confirm|approve|choose|pick|tell me|responda|confirme|aprove|escolha|diga|decida)\b/i.test(after);
  const decides = options.length && (questions.length || lastOption === lines.length - 1 || requests);
  const kind = asking.length ? 'question' : decides ? 'decision' : questions.length ? 'question' : 'report';
  return { kind, questions, options, summary };
}

/** An ended session's facts from its transcript and its subagents' transcripts, cached by the main file's mtime:
 *  token split, tokens by day and model, title, run folders touched. */
export function transcriptFacts(file, cache) {
  const r = cached(cache, file, (text) => {
    const main = usageOf(text.split('\n'));
    const by = { ...main.by };
    const refs = new Set(main.run_refs);
    const tracker = { ...main.tracker };
    const days = [main.usage_by_day];
    for (const sub of readSubagents(file)) { const s = usageOf(sub.lines); for (const k of Object.keys(by)) by[k] += s.by[k]; days.push(s.usage_by_day); s.run_refs.forEach((x) => refs.add(x)); Object.assign(tracker, s.tracker); }
    return { by, usage_by_day: mergeUsage(days), title: main.title, run_refs: [...refs], tracker };
  });
  return r.err ? null : r.value;
}
