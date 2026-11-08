// A finished run's verdict in words: as its progress line or its report states it. The server (sources/runs.mjs) reads
// why from it, the page (ui/runs.js) its pill. No store holds the verdict as a field yet.

export const PARTS = /\s+[·•�]\s+/; // the pieces of a progress line
const PIECE = /^(?:verdict:?\s+)?(PASS WITH NOTES|PASS|FAILED|FAIL|BLOCKED)\b/;
const IN_REPORT = /\b[Vv]erdict:?\s+(PASS WITH NOTES|PASS|FAILED|FAIL|BLOCKED)\b/;
const BAD = new Set(['FAIL', 'FAILED', 'BLOCKED']);

/** The verdict in a progress line: a piece of it that opens with the word in capitals. "G3 PASS" (a gate on the way),
 *  "CI FAIL" (a check) and a word in prose are not one. */
export const progressVerdict = (progress) => String(progress ?? '').split(PARTS).map((p) => PIECE.exec(p.trim())?.[1]).filter(Boolean).at(-1) ?? null;

/** The verdict a report's outcome sentence states, or null. */
export const reportVerdict = (text) => IN_REPORT.exec(String(text ?? ''))?.[1] ?? null;

export const badVerdict = (v) => BAD.has(v);
