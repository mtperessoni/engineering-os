// @ts-check
// The top bar's search (plan 044): where a query goes. Exact matches first (a ticket's key or title, a session's name,
// title or id prefix), then part of a ticket's title or key, then part of a session's name or title. Null when nothing matches, so the page says so instead of
// clearing the box in silence.
import { subjectTitle } from './derive.js';
import { href } from './ui/parts.js';

/** @param {any} snap the page snapshot @param {string} query @returns {string|null} the hash to open */
export function jumpTarget(snap, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q || !snap) return null;
  const subjects = snap.subjects ?? [];
  const sessions = snap.sessions ?? [];
  const has = (/** @type {unknown} */ v) => String(v ?? '').toLowerCase().includes(q);
  const subj = subjects.find((/** @type {any} */ x) => (x.title ?? '').toLowerCase() === q || x.subject.toLowerCase() === q || `${x.project}/${x.subject}`.toLowerCase() === q);
  if (subj) return href.ticket(subj.project, subj.subject);
  // A session by its tab name or by the title the cockpit shows for it.
  const ses = sessions.find((/** @type {any} */ x) => (x.name ?? '').toLowerCase() === q || (x.title ?? '').toLowerCase() === q || x.id.startsWith(q));
  if (ses) return href.session(ses.id);
  const part = subjects.find((/** @type {any} */ x) => has(subjectTitle(x)) || has(x.subject));
  if (part) return href.ticket(part.project, part.subject);
  const named = sessions.find((/** @type {any} */ x) => has(x.name) || has(x.title));
  return named ? href.session(named.id) : null;
}
