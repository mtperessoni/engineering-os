// @ts-check
// A ticket's story in chapters (plan 030). Each outcome note closes a chapter, and the work goes under the note it led
// to, so the page says the history once: the notes tell it, the sessions and runs behind each stay folded.
import { ms } from './time.mjs';

/**
 * @param {Array<{ts: string, session?: string|null, title?: string|null}>} [notes]
 * @param {Array<{ts: string, end?: string|null, session?: string|null}>} [entries] sessions, runs and closing events
 * @param {number} [graceMin] how long after its own note a session may stop and still belong to it (limits.mjs noteGraceMin)
 * @returns {{chapters: Array<{note: any, entries: any[]}>, since: any[]}} newest first; `since` is the work after the last note
 */
export function storyChapters(notes = [], entries = [], graceMin = 15) {
  const seen = new Set();
  const asc = [...notes].sort((a, b) => ms(a.ts) - ms(b.ts)).filter((n) => {
    const k = `${n.ts}|${n.session ?? ''}|${n.title ?? ''}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  /** @type {Array<{note: any, entries: any[]}>} */
  const chapters = asc.map((note) => ({ note, entries: [] }));
  /** @type {any[]} */
  const since = [];
  for (const e of entries) {
    // A session stays with the last note it wrote if it stopped there; anything else goes with the first note at or
    // after it stopped, so work done after a note (a reopened task) shows after it.
    const at = ms(e.end ?? e.ts);
    const own = e.session ? chapters.findLast((c) => c.note.session === e.session) : null;
    const held = own && at - ms(own.note.ts) <= graceMin * 60000 ? own : null;
    const home = held ?? chapters.find((c) => ms(c.note.ts) >= at);
    (home?.entries ?? since).push(e);
  }
  const newest = (/** @type {any} */ a, /** @type {any} */ b) => ms(b.ts) - ms(a.ts);
  for (const c of chapters) c.entries.sort(newest);
  return { chapters: chapters.reverse(), since: since.sort(newest) };
}
