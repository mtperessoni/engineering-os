// The sessions of a task (plan 041): the one that speaks for it (its key session) on every card, and all of them on the
// ticket page, newest first, the key one in bold, so the operator finds it in Claude Code. Each opens in the ticket's Chat tab.
import { ms } from '../../../shared/time.mjs';
import { ago } from '../clock.js';
import { projSlug, sesLabel, sesName, sessionState, waitsForYou } from '../derive.js';
import { html } from '../html.js';
import { driveJob } from './drive.js';
import { card } from './parts.js';

/** The ticket's Chat tab, on a session when one is named. */
export const chatHref = (project, subject, id = '') => `#/ch/${encodeURIComponent(projSlug(project))}/${encodeURIComponent(subject)}${id ? `/~${encodeURIComponent(id)}` : ''}`;

const newest = (a, b) => (ms(b.last) || 0) - (ms(a.last) || 0);
const RANKS = [
  (x) => driveJob(x.id)?.state === 'working' || sessionState(x) === 'busy', // driven at work, before the snapshot says so
  (x) => x.live && waitsForYou(x),
  (x) => x.live && !x.closed,
];

/** The session that speaks for a task (plan 041 D2), first match wins: one at work, one that waits for the owner, one
 *  open, else the newest by its last activity; null for none. */
export function keySession(list) {
  const all = [...(list ?? [])].sort(newest);
  for (const rank of RANKS) { const hit = all.find(rank); if (hit) return hit; }
  return all[0] ?? null;
}

/** A session's state, as [css class, word]. */
export function sessionWord(x) {
  const st = sessionState(x);
  if (st === 'busy') return ['busy', 'working'];
  if (x.live && waitsForYou(x)) return ['wait', 'waits for you'];
  if (st === 'dormant') return ['', 'quiet'];
  if (x.live) return ['open', 'open'];
  return ['', 'closed'];
}

const where = (x) => (x.entrypoint === 'claude-vscode' ? 'VS Code' : x.entrypoint === 'sdk-cli' ? 'cockpit' : x.entrypoint ? 'terminal' : '');
const vscBtn = (x, cls = 'chip') => (x.open?.session ? html`<button class="${cls} open-vsc" data-open-session="${x.id}" title="Brings its VS Code window forward and opens ${sesName(x)} in it">↗ VS Code</button>` : '');

/** The card's line for its key session: a state dot, its name to its chat, its state, when, and VS Code while it is open. */
export function sessionChip(row, sessions) {
  const x = keySession(sessions);
  if (!x) return '';
  const [c, word] = sessionWord(x);
  return html`<div class="wcard-ses ${c}"><span class="ses-dot ${c}" aria-hidden="true"></span><a class="ses-link" href="${chatHref(row.project, row.subject, x.id)}" title="${sesName(x)}. Open its conversation in the ticket's Chat tab">${
    sesName(x)}</a><span class="ses-word">${word}</span><span class="ses-ago">${ago(x.last)}</span>${vscBtn(x)}</div>`;
}

/** The ticket's Sessions card: every session of the task, newest first; `onTask` (the sessions on it now) chooses the key one. */
export function sessionsCard(row, sessions, onTask = sessions) {
  if (!sessions?.length) return '';
  const key = keySession(onTask.length ? onTask : sessions); // as the Chat tab: none on it now, the newest speaks
  const list = [...sessions].sort(newest);
  return card('Sessions', html`<ol class="ses-list">${list.map((x) => {
    const [c, word] = sessionWord(x);
    const on = x.id === key?.id;
    const name = on ? html`<b class="ses-name">${sesLabel(x)}</b>` : html`<span class="ses-name">${sesLabel(x)}</span>`;
    return html`<li class="ses-row${on ? ' key' : ''} ${c}" data-ses-row="${x.id}"><span class="ses-dot ${c}" aria-hidden="true"></span>
      <a class="ses-main" href="${chatHref(row.project, row.subject, x.id)}" title="Open its conversation in the Chat tab">${name}<span class="ses-facts"><span class="ses-word">${word}</span><span>${ago(x.last)}</span>${
        where(x) ? html`<span>${where(x)}</span>` : ''}<span class="mono">${x.id.slice(0, 8)}</span></span></a>${vscBtn(x)}</li>`;
  })}</ol>`, { flush: true, hint: key ? 'the one in bold speaks for the task' : '' });
}
