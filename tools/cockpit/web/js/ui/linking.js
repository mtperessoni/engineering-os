// @ts-check
// The owner's link of work to a ticket (plan 047 D6): a PR, a branch or ad hoc work the code host could not place gets a
// pick of its project's tickets on its card in the Sessions view; the server writes link.yaml into its Vault folder
// (link-mark.mjs) and the read model folds it into that ticket (alias_how 'mark'). The ticket's page lists what the owner
// linked, each with Unlink.
import { cut } from '../../../shared/format.mjs';
import { subjectTitle } from '../derive.js';
import { html } from '../html.js';
import { TASK_KEY } from '../../../shared/tasks.mjs';
import { S, shown } from '../state.js';
import { card, href, link } from './parts.js';
import { postJson } from './reply.js';

let linkError = null;
/** For the tests: forget a refusal. */
export function linkReset() { linkError = null; }

/** The owner's link, sent to the server; `ticket` is a key of the project's list, or "clear". A refusal is said on the
 *  board, and rethrown. */
export async function linkMark(project, subject, ticket, { post = postJson } = {}) {
  linkError = null;
  try { return await post('/api/link', ticket === 'clear' ? { project, subject, clear: true } : { project, subject, ticket }); }
  catch (e) { linkError = `${subject}: not linked: ${e.message}`; throw e; }
}

/** A refusal of the last link, for the board's controls row. */
export const linkAlert = () => (linkError ? html`<div class="tfnote" role="alert">${linkError}</div>` : '');

/** The pick on a card of work that is no ticket of its own: its project's list, when there is one. */
export function linkPick(row) {
  if (row.kind === 'plan' || TASK_KEY.test(row.subject)) return '';
  const tasks = S.snap?.sources?.find((s) => s.project === row.project && s.state === 'ok')?.tasks ?? [];
  if (!tasks.length) return '';
  return html`<select class="link-pick" data-link-project="${row.project}" data-link-subject="${row.subject}" aria-label="Link to a ticket"><option value="">Link to a ticket…</option>${
    tasks.map((t) => html`<option value="${t.id}">${t.id}${t.title ? ` · ${cut(t.title, 60)}` : ''}</option>`)}</select>`;
}

/** On a board card: one small chip, and the pick only for the card it opened, so a board of many cards stays calm. */
export function linkChip(row) {
  const pick = linkPick(row);
  if (!pick) return '';
  const key = `link-${row.project}/${row.subject}`;
  return shown(key) ? pick : html`<button class="chip ghost link-open" data-show="${key}" title="Say which ticket of its project this work belongs to">Link to a ticket</button>`;
}

/** On a subject's page: for work that is no ticket of its own, the pick of its project's tickets; for a ticket, the
 *  work the owner linked to it, each with Unlink. */
export function linkedCard(row) {
  const pick = row.alias_of ? '' : linkPick(row);
  if (pick) return card('Its ticket', html`${linkAlert()}<p class="hint">No ticket names this work. Link it, and its sessions count on that ticket.</p>${pick}`, { cls: 'tk-side-card link-card' });
  const clear = (x) => html`<button class="chip" data-link-clear="${x.subject}" data-link-project="${x.project}" title="Its sessions go back to their own card">Unlink</button>`;
  if (row.alias_how === 'mark') return card('Its ticket', html`${linkAlert()}<p class="hint">Linked by you to ${link(href.ticket(row.project, row.alias_of), row.alias_of)}.</p>${clear(row)}`, { cls: 'tk-side-card link-card' });
  const linked = (S.snap?.subjects ?? []).filter((x) => x.project === row.project && x.alias_of === row.subject && x.alias_how === 'mark');
  if (!linked.length) return '';
  return card('Linked by you', html`${linkAlert()}<div class="list">${linked.map((x) => html`<div class="row"><div class="main"><div class="title">${link(href.ticket(x.project, x.subject), subjectTitle(x))}</div></div><div class="side">${clear(x)}</div></div>`)}</div>`, { cls: 'tk-side-card' });
}
