// #/live, #/live/<session>: follow a session as a chat while it works (the Live tab). The list holds the sessions the
// cockpit drives, then the other live ones, read only; the conversation comes from Claude's own transcript (ui/live.js).
// One writer at a time: the composer is the drive panel's (send, interrupt, stop, take over, hand back), and a session
// the cockpit does not drive is followed read only.
import { plural, usd } from '../../../shared/format.mjs';
import { folderName, projName, sesName } from '../derive.js';
import { html } from '../html.js';
import { S, store } from '../state.js';
import { driveDock, driveJob, driveJobs, driveNow, driveState, driveViews } from '../ui/drive.js';
import { LAST_KEY, liveSessions, liveStream, pickLive } from '../ui/live.js';
import { href, openBtn, pill } from '../ui/parts.js';

const enc = encodeURIComponent;
const firstLine = (t) => String(t ?? '').split('\n').find((l) => l.trim())?.trim() ?? '';
const record = (id) => S.snap?.sessions?.find((s) => s.id === id) ?? null;
const otherState = (s) => (s.status === 'busy' ? ['busy', 'working in VS Code'] : ['waiting', s.waits ? 'waits for you in VS Code' : 'idle in VS Code']);

/** What a waiting session expects, from its last message (CKP-SES-02's three cases). */
function expects(x) {
  if (!x?.ask) return 'It finished and waits for your next instruction';
  if (x.ask.kind === 'question') return 'It asks you';
  if (x.ask.kind === 'decision') return 'It wants your decision: answer in the box (buttons come with slice 2)';
  return 'It finished and waits for your next instruction';
}

function card(item, { on, driven }) {
  const x = driven ? record(item.id) : item;
  const [st, word] = driven ? driveState(item) : otherState(item);
  const busy = driven ? item.state === 'working' : item.status === 'busy';
  const over = driven && ['stopped', 'ended', 'failed'].includes(item.state);
  const needs = driven ? item.state === 'idle' : Boolean(item.waits);
  const doing = driven
    ? (item.state === 'working' ? html`<span class="spin" aria-hidden="true"></span> ${item.last_tool ?? 'working'}` : item.state === 'idle' ? firstLine(x?.ask?.summary ?? item.text) : firstLine(item.text))
    : (busy ? html`<span class="spin" aria-hidden="true"></span> working` : firstLine(item.ask?.summary ?? item.last_text));
  const facts = driven ? [item.cost_usd != null ? usd(item.cost_usd) : '', item.tools ? plural(item.tools, 'tool') : '', item.queued ? `${item.queued} queued` : ''].filter(Boolean) : [];
  return html`<a class="tile lv-card${busy ? ' busy' : ''}${on ? ' on' : ''}${over ? ' over' : ''}" href="#/live/${enc(item.id)}"${on ? html` aria-current="page"` : ''}>
    <div class="tile-head"><span class="name">${driven ? item.title || sesName(x) || 'A session taken back' : sesName(item)}</span>${needs ? html`<span class="badge" title="needs you">!</span>` : ''}</div>
    <div class="what">${projName((x ?? item).project ?? '') || ''}${(x ?? item).project ? ' · ' : ''}${folderName(item.cwd)}</div>
    <div>${pill(st, word)}${driven ? '' : html` <span class="tag">read only</span>`}</div>
    ${doing ? html`<div class="doing${needs ? ' wait' : ''}">${doing}</div>` : ''}
    ${facts.length ? html`<div class="stats">${facts.join(' · ')}</div>` : ''}</a>`;
}

/** The conversation's header: name, state, cost and counts; a driven one redraws with its job (drive.js views). */
function liveHead(j, x = null) {
  const s = x ?? record(j?.id);
  const id = j?.id ?? s?.id;
  const [st, word] = j ? driveState(j) : otherState(s);
  const busy = j ? j.state === 'working' : s?.status === 'busy';
  const waiting = j ? j.state === 'idle' : Boolean(s?.waits) && s?.status !== 'busy';
  const facts = [
    s?.project ? projName(s.project) : '', folderName(j?.cwd ?? s?.cwd),
    j?.cost_usd != null ? usd(j.cost_usd) : '', j?.tools ? plural(j.tools, 'tool call') : '',
    j?.queued ? `${j.queued} queued` : '', j?.denials ? `✕ ${j.denials} denied` : '',
  ].filter(Boolean);
  return html`<header class="lv-head${busy ? ' busy' : ''}"${j ? html` data-drive-card="${j.id}" data-drive-view="head"` : ''}>
    <div class="lv-head-row"><a class="lv-back" href="#/live" aria-label="Back to the list">‹ Live</a><h1 class="lv-title" tabindex="-1">${j?.title || sesName(s)}</h1>${
      pill(st, j ? driveNow(j) : word)}<span class="grow"></span>${j ? '' : openBtn(s)}<a class="btn ghost" href="${href.session(id)}">Open session page</a></div>
    <div class="stats" title="${j?.cwd ?? s?.cwd ?? ''}">${facts.join(' · ')}</div>
    ${waiting ? html`<p class="lv-asks">${expects(s)}</p>` : ''}</header>`;
}
driveViews.set('head', (j, x) => liveHead(j, x));

function conversation(id) {
  const j = driveJob(id);
  const s = record(id);
  if (!j && !s) return html`<div class="lv-convo"><div class="empty">This session is not running or driven any more. <a href="#/live">Back to Live</a></div></div>`;
  const dock = j ? html`${driveDock(j, s)}<p class="muted fs-12 lv-hint">Ctrl+Enter to send</p>`
    : html`<p class="muted lv-ro">Followed read only: it runs ${s?.entrypoint === 'claude-vscode' ? 'in VS Code' : 'elsewhere'}. Answer it there.${s?.live ? '' : ' It is not open any more.'}</p>`;
  return html`<section class="lv-convo" aria-label="Conversation">${liveHead(j, s)}
    <div class="lv-stream" role="log" aria-live="off" data-lv-stream="${id}">${liveStream(id)}</div>
    <div class="lv-dock"><button class="lv-jump" data-lv-jump hidden>↓ New activity</button>${dock}</div></section>`;
}

/** The Live tab. id: the session in the address, if any. */
export function viewLive(id = '') {
  const list = liveSessions({ jobs: driveJobs(), sessions: S.snap?.sessions ?? [], keep: id || null });
  const pick = id || pickLive(list, store.get(LAST_KEY, null));
  const group = (title, items, driven, hint) => html`<div class="lv-group-list"><h4>${title} <span class="count">${items.length}</span></h4>${
    items.length ? items.map((it) => card(it, { on: it.id === pick, driven })) : html`<p class="muted fs-12">${hint}</p>`}</div>`;
  const none = !list.driven.length && !list.others.length;
  return html`<div class="lv-page${id ? ' has-convo' : ''}">
    <aside class="lv-list" aria-label="Sessions">
      ${group('Driven from here', list.driven, true, 'Nothing runs from here.')}
      ${group('Live in VS Code · read only', list.others, false, 'No other session is open.')}
      ${none ? html`<p class="muted fs-12"><a class="btn primary" href="#/new">New session</a> Start one with Run here.</p>` : ''}
    </aside>
    ${pick ? conversation(pick) : html`<div class="lv-convo"><div class="empty">${none ? 'Nothing is running. Start one from New session (Run here).' : 'Pick a session to follow it live.'}</div></div>`}
  </div>`;
}
