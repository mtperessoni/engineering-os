// The ticket's Chat tab (plan 041 D3): the Live tab's layout over the task's own sessions. The side lists them, newest
// first, the key one in bold; the conversation is the picked one's (the key one by default), read from Claude's own
// transcript (ui/live.js, /api/live). One writer at a time: a session the cockpit drives answers through the drive
// panel; one open in VS Code is taken by the cockpit, its tab there closing first (plan 041 slice 5, takeback.mjs); a
// closed one is resumed from here by a hand back (plan 038); a terminal session is followed read only.
import { ms } from '../../../shared/time.mjs';
import { ago } from '../clock.js';
import { folderName, sesName } from '../derive.js';
import { html } from '../html.js';
import { driveDock, driveJob, driveNow, driveState, driveTakeDock } from './drive.js';
import { liveStream } from './live.js';
import { empty, href, openBtn, pill } from './parts.js';
import { chatHref, keySession, sessionWord } from './sessions.js';

/** The address after #/ch/<project>/: the subject (it may hold slashes), then ~<session> when one is named. */
export function chatArgs(rest) {
  const i = rest.findIndex((p) => p.startsWith('~'));
  return i < 0 ? { subject: rest.join('/'), session: '' } : { subject: rest.slice(0, i).join('/'), session: rest[i].slice(1) };
}

const where = (x) => (x.entrypoint === 'claude-vscode' ? 'in VS Code' : x.entrypoint === 'sdk-cli' ? 'from the cockpit' : 'in a terminal');
const PILL = { busy: 'busy', wait: 'waiting', open: 'idle', '': 'ended' }; // sessionWord's class → STATUS
const newest = (a, b) => (ms(b.last) || 0) - (ms(a.last) || 0);

function sideItem(row, x, { on, key }) {
  const j = driveJob(x.id);
  const [c, word] = j ? driveState(j) : sessionWord(x);
  const name = key ? html`<b class="ses-name">${sesName(x)}</b>` : html`<span class="ses-name">${sesName(x)}</span>`;
  return html`<a class="tile lv-card tk-chat-ses${on ? ' on' : ''}${key ? ' key' : ''}" href="${chatHref(row.project, row.subject, x.id)}" data-chat-ses="${x.id}"${on ? html` aria-current="page"` : ''}>
    <div class="tile-head">${name}</div>
    <div class="ses-facts"><span class="ses-word ${c}">${j ? driveNow(j) : word}</span><span>${ago(x.last)}</span><span>${where(x)}</span><span class="mono">${x.id.slice(0, 8)}</span></div></a>`;
}

/** What the owner can write under the conversation, by who writes to the session now. */
function dock(x) {
  const j = driveJob(x.id);
  if (j) return html`${driveDock(j, x)}<p class="muted fs-12 lv-hint">Ctrl+Enter to send</p>`;
  // Open in VS Code: the cockpit takes it (plan 041 slice 5, owner 2026-11-10), its tab there closing first: one writer.
  if (x.live && x.entrypoint === 'claude-vscode') return driveTakeDock(x);
  if (x.live) return html`<p class="muted lv-ro">Followed read only: it is open ${where(x)}${x.status === 'busy' ? ' and working' : ''}, with no tab the cockpit can close. Answer it there.</p>${openBtn(x) ? html`<div class="reply-go">${openBtn(x)}</div>` : ''}`;
  // Closed: nobody writes to it, so the cockpit may resume it (drive.mjs handback), keeping its whole history.
  return html`<p class="muted lv-ro">Closed ${ago(x.last)}. Write to resume it here, steered from the cockpit.</p>${driveDock({ id: x.id, cwd: x.cwd, state: 'ended' }, x)}`;
}

function conversation(x) {
  const j = driveJob(x.id);
  const [st, word] = j ? driveState(j) : sessionWord(x);
  return html`<section class="lv-convo" aria-label="Conversation">
    <header class="lv-head${x.status === 'busy' || j?.state === 'working' ? ' busy' : ''}"><div class="lv-head-row"><h2 class="lv-title">${sesName(x)}</h2>${pill(j ? st : PILL[st] ?? 'ended', j ? driveNow(j) : word)}<span class="grow"></span><a class="btn ghost" href="${href.session(x.id)}">Open session page</a></div>
      <div class="stats" title="${x.cwd ?? ''}">${[folderName(x.cwd), where(x), `last ${ago(x.last)}`].filter(Boolean).join(' · ')}</div></header>
    <div class="lv-stream" role="log" aria-live="off" data-lv-stream="${x.id}">${liveStream(x.id)}</div>
    <div class="lv-dock"><button class="lv-jump" data-lv-jump hidden>↓ New activity</button>${dock(x)}</div></section>`;
}

/** The tab. `sessions`: every session of the task; `onTask`: those on it now, which choose the key one; `id`: the one
 *  the address names, else the key one. */
export function chatTab(row, sessions, onTask, id = '') {
  if (!sessions.length) return empty('No session worked on this ticket yet.');
  const list = [...sessions].sort(newest);
  const key = keySession(onTask.length ? onTask : list);
  const pick = list.find((x) => x.id === id) ?? key ?? list[0];
  return html`<div class="lv-page has-convo tk-chat">
    <aside class="lv-list" aria-label="Sessions of this ticket"><div class="lv-group-list"><h4>Sessions <span class="count">${list.length}</span></h4>${
      list.map((x) => sideItem(row, x, { on: x.id === pick.id, key: x.id === key?.id }))}</div></aside>
    ${conversation(pick)}</div>`;
}
