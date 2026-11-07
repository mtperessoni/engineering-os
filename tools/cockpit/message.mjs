// A session's last message to the owner, whole (plan 017): the snapshot keeps only 700 characters, flattened onto one
// line, which loses the lists and tables an agent answers with. Read on request from the transcript's tail, line breaks
// kept, credentials redacted (the run log's redactText), cut at MAX characters.
import fs from 'node:fs';
import { redactText } from '../run-log/log.mjs';

const MAX = 20000;
const TAIL = 2 * 1024 * 1024; // the last message sits at the end: read at most this much of a transcript

/** The text of the last main-chain assistant record that said something, its text blocks joined; null when none. */
export function lastMessage(jsonl) {
  const lines = String(jsonl ?? '').split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i];
    if (!l.includes('"assistant"') || !l.includes('"text"')) continue;
    let r;
    try { r = JSON.parse(l); } catch { continue; }
    if (r?.type !== 'assistant' || r.isSidechain) continue;
    const blocks = Array.isArray(r.message?.content) ? r.message.content : [];
    const text = blocks.filter((b) => b?.type === 'text' && typeof b.text === 'string' && b.text.trim()).map((b) => b.text.trim()).join('\n\n');
    if (!text) continue;
    // Cut, then redact: redaction grows faster than the text and runs on the server's event loop (review).
    const safe = redactText(text.length > MAX ? text.slice(0, MAX - 1) : text);
    return { text: text.length > MAX ? `${safe}…\n\n(cut at ${MAX} characters)` : safe, ts: r.timestamp ?? null };
  }
  return null;
}

/** The same from a transcript file, reading only its tail; null when the file is missing or says nothing. */
export async function lastMessageOf(file) {
  let fh;
  try {
    fh = await fs.promises.open(file, 'r');
    const { size } = await fh.stat();
    const len = Math.min(size, TAIL);
    const buf = Buffer.alloc(len);
    await fh.read(buf, 0, len, size - len);
    return lastMessage(buf.toString('utf8'));
  } catch { return null; } finally { await fh?.close(); }
}
