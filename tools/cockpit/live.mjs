// The Live tab's conversation: what a session says and does, read from Claude's own transcript
// (~/.claude/projects/<folder>/<id>.jsonl) from a byte offset. The cockpit keeps no copy and no state per session: the
// page holds the offset and asks for what came after it. Main chain only; prompts the harness adds (meta records,
// reminders, other sessions' messages) and subagents stay out; credentials are redacted (the run log's redactText).
import fs from 'node:fs';
import { redactText } from '../run-log/log.mjs';

// A transcript run with -p holds big harness records (prompt snapshots, request shapes): the first read goes back far
// enough to reach the owner's first message of a usual session, in maxBytes steps (`more`).
export const LIVE = { startBytes: 4 * 1024 * 1024, maxBytes: 1024 * 1024, textChars: 20000, resultChars: 400, summaryChars: 160 };
const OWNER = new Set(['human', 'sdk']);
const INTERRUPTED = /^\[Request interrupted by user/;

// Redact a little more than is kept, then cut: redaction runs on the server's event loop (message.mjs), and a secret
// that straddles the cut must still be whole when it is redacted (review 1 #5).
const clip = (t, n) => { const s = redactText(String(t ?? '').trim().slice(0, n + 200)); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const firstLine = (t) => String(t ?? '').split('\n').find((l) => l.trim()) ?? '';
const textOf = (c) => (typeof c === 'string' ? c : Array.isArray(c) ? c.map((b) => (b?.type === 'text' ? b.text ?? '' : '')).join('\n') : '');

/** One line for a tool call: its command, file, pattern, address or description. */
function summaryOf(name, input = {}) {
  const v = input.command ?? input.file_path ?? input.notebook_path ?? input.pattern ?? input.url ?? input.query ?? input.description ?? input.prompt
    ?? Object.values(input).find((x) => typeof x === 'string') ?? '';
  return clip(firstLine(v), LIVE.summaryChars);
}

/** The items of transcript lines: you (the owner), text (Claude), tool (a call), result (its outcome), interrupted. */
export function liveItems(lines) {
  const out = [];
  for (const l of lines) {
    if (!l.includes('"type":"user"') && !l.includes('"type":"assistant"')) continue; // harness records: no parse
    let r;
    try { r = JSON.parse(l); } catch { continue; }
    if (r?.isSidechain || r?.isMeta) continue;
    const at = r.timestamp ?? null;
    const base = r.uuid ?? `${at}`;
    const c = r.message?.content;
    if (r.type === 'user') {
      const blocks = Array.isArray(c) ? c : [];
      const tools = blocks.filter((b) => b?.type === 'tool_result');
      if (tools.length) {
        tools.forEach((b, i) => out.push({ id: `${base}:${i}`, kind: 'result', at, tool: b.tool_use_id ?? null, ok: !b.is_error, text: clip(textOf(b.content), LIVE.resultChars) }));
        continue;
      }
      const text = textOf(c).trim();
      if (!text) continue;
      if (INTERRUPTED.test(text)) out.push({ id: base, kind: 'interrupted', at });
      else if (OWNER.has(r.origin?.kind ?? r.turnOrigin)) out.push({ id: base, kind: 'you', at, text: clip(text, LIVE.textChars) });
    } else if (r.type === 'assistant' && Array.isArray(c)) {
      c.forEach((b, i) => {
        if (b?.type === 'text' && b.text?.trim()) out.push({ id: `${base}:${i}`, kind: 'text', at, text: clip(b.text, LIVE.textChars) });
        else if (b?.type === 'tool_use') out.push({ id: `${base}:${i}`, kind: 'tool', at, tool: b.id ?? null, name: b.name ?? 'tool', summary: summaryOf(b.name, b.input) });
      });
    }
  }
  return out;
}

/** What the transcript says after byte `from` (null: start near its end): {items, next, truncated, reset, more}, or null
 *  when there is no transcript. Only complete lines are read; `next` is the offset to ask from next time. */
export async function readLive(file, from, { startBytes = LIVE.startBytes, maxBytes = LIVE.maxBytes } = {}) {
  let fh;
  try { fh = await fs.promises.open(file, 'r'); } catch { return null; }
  try {
    const { size } = await fh.stat();
    let at = Number.isInteger(from) && from >= 0 ? from : null;
    const reset = at !== null && at > size;
    if (at === null || reset) at = Math.max(0, size - startBytes);
    const truncated = (from === null || from === undefined || reset) && at > 0;
    const len = Math.min(size - at, maxBytes);
    const buf = Buffer.alloc(Math.max(0, len));
    if (len > 0) await fh.read(buf, 0, len, at);
    // A newline byte never sits inside a multi-byte character, so the cuts below keep the text whole.
    let begin = 0;
    if (truncated) { const nl = buf.indexOf(0x0a); begin = nl < 0 ? len : nl + 1; }
    const end = buf.lastIndexOf(0x0a) + 1;
    if (end <= begin && at + len < size) {
      // No whole line in a full window: a line longer than maxBytes (a harness record of a few MB). Step past it once it
      // ends; never read it again and again (review 1 #1).
      const nl = await newlineAfter(fh, at + len, size, maxBytes);
      return { items: [], next: nl < 0 ? at + begin : nl + 1, truncated, reset, more: nl >= 0 && nl + 1 < size };
    }
    const body = end > begin ? buf.subarray(begin, end).toString('utf8') : '';
    return { items: liveItems(body.split('\n').filter(Boolean)), next: at + Math.max(end, begin), truncated, reset, more: at + len < size };
  } finally { await fh.close(); }
}

/** The offset of the first newline at or after `from`, read in steps of `step` bytes; -1 when the file has none yet. */
async function newlineAfter(fh, from, size, step) {
  const buf = Buffer.alloc(step);
  for (let at = from; at < size; at += step) {
    const { bytesRead } = await fh.read(buf, 0, Math.min(step, size - at), at);
    const i = buf.subarray(0, bytesRead).indexOf(0x0a);
    if (i >= 0) return at + i;
  }
  return -1;
}
