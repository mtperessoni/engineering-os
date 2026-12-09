// The owner's words in a session transcript (plan 060 slice 2): what the owner typed and what they picked through
// AskUserQuestion, with the time of each. A leaf module (node built-ins only), so the ledger and the cockpit share it
// without an import cycle. Read-only.
import fs from 'node:fs';
import path from 'node:path';

const textOf = (c) => (typeof c === 'string' ? c : (Array.isArray(c) ? c : []).map((b) => (b?.type === 'text' ? b.text ?? '' : '')).join('\n'));

/** The owner speaking (plan 018 D2): a human turn that is neither a meta record nor a background task's notification
 *  (the run log's isHumanTurn, less the notifications it subtracts from owner_turns). */
export function isOwnerTurn(r) {
  if (r?.type !== 'user' || r.isMeta || !(r.origin?.kind === 'human' || r.turnOrigin === 'human')) return false;
  const text = textOf(r.message?.content);
  return Boolean(text.trim()) && !text.includes('<task-notification>');
}

/** The answers of an AskUserQuestion result: its structured `answers`, else the `"question"="answer"` pairs of its text. */
function askAnswers(rec, block) {
  const a = rec.toolUseResult?.answers;
  if (a && typeof a === 'object' && !Array.isArray(a)) return Object.values(a).map(String);
  const text = typeof block.content === 'string' ? block.content : textOf(block.content);
  return [...text.matchAll(/"[^"]*"="([^"]*)"/g)].map((m) => m[1]);
}

// A typed turn, for the answer check: the harness marks the owner's typing `human` in the terminal, `sdk` in a host
// that runs the SDK, or not at all; peers, notifications, system notices and scheduled prompts are not the owner. Broader than
// isOwnerTurn, which the cockpit keeps as it is.
const NOT_OWNER = new Set(['peer', 'task-notification', 'task_notification', 'system', 'scheduled', 'cron']);
const isTypedTurn = (r) => r?.type === 'user' && !r.isMeta && !r.isSidechain
  && !NOT_OWNER.has(r.origin?.kind) && !NOT_OWNER.has(r.turnOrigin) && [undefined, 'human', 'sdk'].includes(r.turnOrigin);
// A slash command's record (`<command-name>/x</command-name><command-args>--hyper fix it</command-args>`) read as its text.
const plain = (t) => t.replace(/<\/?command-(?:name|message|args)>/g, ' ').replace(/\s+/g, ' ').trim();
// Records the harness writes in the owner's place: a local command's or a shell's output, and a host's restart notice.
const NOT_TYPED = /^(<(local-command|bash)-std(out|err)>|<task-notification>|[\w .-]{1,40} restarted, so your previous reply was cut off)/;

/** [{ ts, text }] in transcript order: each typed owner turn, and each answer of an AskUserQuestion call. */
export function ownerWords(lines) {
  const asks = new Set(); const out = [];
  for (const l of lines) {
    let r;
    try { r = typeof l === 'string' ? JSON.parse(l) : l; } catch { continue; }
    if (isTypedTurn(r)) { // a tool result is a user record too: it has no text block and falls through to the loop below
      const text = plain(textOf(r.message?.content));
      if (text && !text.includes('<task-notification>') && !NOT_TYPED.test(text)) { out.push({ ts: r.timestamp, text }); continue; }
    }
    const content = r?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const b of content) {
      if (r.type === 'assistant' && b?.type === 'tool_use' && b.name === 'AskUserQuestion') asks.add(b.id);
      else if (r.type === 'user' && b?.type === 'tool_result' && asks.has(b.tool_use_id)) for (const t of askAnswers(r, b)) out.push({ ts: r.timestamp, text: t.trim() });
    }
  }
  return out;
}

/** A session's transcript: `<projectsDir>/<any folder>/<session>.jsonl`, or null. */
export function findSessionFile(projectsDir, session) {
  if (!projectsDir || !session) return null;
  let dirs;
  try { dirs = fs.readdirSync(projectsDir, { withFileTypes: true }).filter((d) => d.isDirectory()); } catch { return null; }
  for (const d of dirs) {
    const f = path.join(projectsDir, d.name, `${session}.jsonl`);
    if (fs.existsSync(f)) return f;
  }
  return null;
}

const fold = (s) => String(s).normalize('NFKC').toLowerCase().replace(/[“”«»"]/g, '').replace(/\s+/g, ' ').trim();
/** Short answers ("1A", "sim") must be a whole turn: inside a longer one they match almost anything. */
export const SHORT = 12;

/** Whether `verbatim` is the owner's: a short one equals a whole turn or answer; a longer one occurs in one, and an
 *  ellipsis ("…" or "...") splits it into parts that occur in that turn in order. Case, quotes and spacing are folded. */
export function verbatimFound(verbatim, words) {
  const v = fold(verbatim);
  if (!v) return false;
  if (v.length <= SHORT) return words.some((w) => fold(w.text) === v);
  const parts = v.split(/\s*(?:…|\.\.\.)\s*/).filter(Boolean);
  return words.some((w) => {
    const t = fold(w.text); let at = 0;
    for (const p of parts) { const i = t.indexOf(p, at); if (i < 0) return false; at = i + p.length; }
    return true;
  });
}
