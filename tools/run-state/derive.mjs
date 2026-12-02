// derive: the facts of a run read from its session transcript, so the run authors only judgments (plan 069, [R-ART-02]).
// Node built-ins only; read-only. The harness writes each message, tool call, owner turn and subagent to the transcript as
// it happens, so what is derived here was recorded at its own time: `at` is the event's time, never the append's.
//   transcriptSlice(file, offset)  the records from a byte offset on, and the offset to read from next time
//   deriveFacts(records)           owner turns, dispatches (brief and answer), background tasks, outward commands, last text
import fs from 'node:fs';
import { ownerWords } from '../lib/owner-words.mjs';

const blocks = (r) => (Array.isArray(r?.message?.content) ? r.message.content : []);
const textOf = (c) => (typeof c === 'string' ? c : (Array.isArray(c) ? c : []).map((b) => (b?.type === 'text' ? b.text ?? '' : '')).join('\n'));
const SHELL = new Set(['Bash', 'PowerShell']);
const BG_ID = /running in background with ID:\s*([A-Za-z0-9_-]+)/;
const NOTE = /<task-notification>([\s\S]*?)<\/task-notification>/g;
const tag = (s, t) => new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(s)?.[1]?.trim() ?? null;

/** The parsed records of `file` from byte `offset` on (a partial last line is left for the next read), and the next offset. */
export function transcriptSlice(file, offset = 0) {
  const buf = fs.readFileSync(file);
  const from = Math.min(Math.max(0, offset), buf.length);
  const tail = buf.subarray(from);
  const lastNl = tail.lastIndexOf(0x0a);
  if (lastNl < 0) return { records: [], end: from };
  const records = [];
  for (const line of tail.subarray(0, lastNl).toString('utf8').split('\n')) {
    if (!line.trim()) continue;
    try { records.push(JSON.parse(line)); } catch { /* a corrupt line is skipped, never fatal */ }
  }
  return { records, end: from + lastNl + 1 };
}

/** What happened in `records` (the main thread's: sidechain records are a subagent's own and are skipped).
 *  owner: [{at, text}] · dispatches: [{use, at, agent, description, prompt, background, ended, result, status}]
 *  tasks: [{task_id, at, command, ended, status}] · outward: [{at, action, command, ok}] · lastText: {at, text} | null */
export function deriveFacts(records) {
  const main = records.filter((r) => r && !r.isSidechain);
  const owner = ownerWords(main).map((w) => ({ at: w.ts, text: w.text }));
  const uses = new Map(); const dispatches = []; const tasks = new Map(); const outward = []; let lastText = null;
  for (const r of main) {
    if (r.type === 'assistant') {
      for (const b of blocks(r)) {
        if (b?.type === 'text' && String(b.text ?? '').trim()) lastText = { at: r.timestamp, text: b.text };
        if (b?.type !== 'tool_use') continue;
        const inp = b.input ?? {};
        const u = { name: b.name, at: r.timestamp, input: inp };
        uses.set(b.id, u);
        if (b.name === 'Agent' || b.name === 'Task') {
          u.dispatch = { use: b.id, at: r.timestamp, agent: inp.subagent_type || 'general-purpose', description: String(inp.description ?? ''), prompt: String(inp.prompt ?? ''), background: inp.run_in_background !== false, ended: null, result: null, status: 'running' };
          dispatches.push(u.dispatch);
        } else if (SHELL.has(b.name)) {
          const cmd = String(inp.command ?? '');
          const action = /\bgh\s+pr\s+create\b/.test(cmd) || /pull-?requests?\b[^|]*\b(POST|-X\s*POST)\b/i.test(cmd) ? 'pr' : /\bgit\s+push\b/.test(cmd) ? 'push' : /\bgit\s+(?:-[Cc]\s+\S+\s+)*commit\b/.test(cmd) ? 'commit' : null;
          if (action) { u.outward = { at: r.timestamp, action, command: cmd, ok: null }; outward.push(u.outward); }
          if (inp.run_in_background === true) u.background = true;
        } else if (b.name === 'TaskStop') {
          const id = String(inp.task_id ?? inp.shell_id ?? '');
          const t = tasks.get(id);
          if (t && !t.ended) { t.ended = r.timestamp; t.status = 'stopped'; }
        }
      }
    } else if (r.type === 'user') {
      for (const b of blocks(r)) {
        if (b?.type === 'tool_result') {
          const u = uses.get(b.tool_use_id); if (!u) continue;
          const text = textOf(b.content);
          if (u.outward) u.outward.ok = b.is_error !== true && !/\b(rejected|fatal:|error:)/i.test(text.slice(0, 400));
          if (u.background) {
            const id = BG_ID.exec(text)?.[1];
            if (id) tasks.set(id, { task_id: id, at: u.at, command: String(u.input.command ?? ''), ended: null, status: 'running', use: b.tool_use_id });
          }
          if (u.dispatch && !/Async agent launched/i.test(text)) { u.dispatch.ended = r.timestamp; u.dispatch.result = text; u.dispatch.status = b.is_error ? 'error' : 'completed'; }
        }
        const t = b?.type === 'text' ? String(b.text ?? '') : typeof r.message?.content === 'string' ? r.message.content : '';
        for (const m of t.matchAll(NOTE)) {
          const n = m[1]; const status = tag(n, 'status'); const use = tag(n, 'tool-use-id'); const id = tag(n, 'task-id');
          const d = use && uses.get(use)?.dispatch;
          if (d) { d.ended = r.timestamp; d.status = status ?? 'completed'; d.result = tag(n, 'result') ?? d.result; continue; }
          const task = (id && tasks.get(id)) || [...tasks.values()].find((x) => x.use === use);
          if (task && !task.ended) { task.ended = r.timestamp; task.status = status ?? 'completed'; }
        }
        if (typeof r.message?.content === 'string') break;
      }
    }
  }
  return { owner, dispatches, tasks: [...tasks.values()], outward, lastText };
}
