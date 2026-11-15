// Now: the queue (plan 026): what to answer, to review and what works, a way into the focus mode, and the serious alerts.
import { plural } from '../../../shared/format.mjs';
import { playbookUsage } from '../api.js';
import { clock } from '../clock.js';
import { alertsToLook, lastSeenAt, nowInbox } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { driveBody, driveJobs, driveShown } from '../ui/drive.js';
import { empty } from '../ui/parts.js';
import { inboxBoard, noWork, orchSummary } from '../ui/orchestrate.js';
import { problemsCard, problemsOf } from '../ui/problems.js';
import { queueSteps } from '../ui/queue.js';
import { quotaCard } from '../ui/quota.js';
import { sessionTile } from '../ui/session.js';
import { recentChip } from '../ui/work.js';

/** Now (plan 016, plan 023 slice 3, plan 026 slice 2): the queue, then the alerts; `compact` is the narrow side panel
 *  (#/compact). By topic left Now for Work › Topics (plan 026 D3). Pins and seen marks are the browser's own (state.js). */
export function viewNow({ compact = false } = {}) {
  const s = S.snap;
  const box = nowInbox();
  const o = box.orch;
  const top = alertsToLook(s, lastSeenAt());
  if (compact) {
    return html`<div class="ocompact"><div class="ocompact-head"><h1>Now</h1>${queueSteps(box, { compact: true })}
      <div class="filters mt-6">${recentChip()}</div>
      <div class="hint">j/k move · Enter opens · x seen${top.length
        ? html` · <a href="#/alerts">${plural(top.length, 'alert')}</a>` : ''}</div>${recentLine(o)}</div>
      ${inboxBoard(box, { compact: true })}</div>`;
  }
  const notifyOn = S.notify && globalThis.Notification?.permission === 'granted';
  const usage = playbookUsage.held(); // what is held, never waited for: the queue must not hang on the transcripts
  return html`
    <div class="page-head qhead"><div class="qhead-main"><h1>Now</h1>${queueSteps(box)}
      <div class="summary-line qsub">${orchSummary(box, { counts: false })}</div></div>
    <div class="filters now-controls">${recentChip()}
      <a class="chip" href="#/compact" target="_blank" rel="noopener" title="A narrow view to keep beside VS Code or on a second screen">Compact view ↗</a>
      <button class="chip${notifyOn ? ' on' : ''}" data-notify title="A browser notification when a session starts needing you (this browser only)">${
        notifyOn ? '✓ ' : ''}Notify me</button></div></div>
    ${recentLine(o)}
    ${drivenCards(s)}
    ${workingCards(box)}
    <div class="grid g-2 now-topics"><div>${inboxBoard(box, { working: false })}</div><div class="grid now-side">${problemsCard(problemsOf(s, usage), { reading: !usage })}${lookCard(top)}${quotaCard(s)}</div></div>`;
}

/** Who is at work right now, as live cards (plan 033, owner 2026-11-08): the same list and count as the inbox's Working.
 *  Each card is an `.oline` so the keys j, k and Enter reach it (main.js), and stays where it is while the session moves. */
function workingCards(box) {
  const cards = box.working.map((i) => html`<div class="otile oline" tabindex="0" data-row="${i.id}">${sessionTile(i.session)}</div>`);
  return html`<section class="ibox iworking" id="working"><div class="section-title"><h2>Working <span class="count">${box.working.length}</span></h2><span class="hint">in the order they started</span></div>
    ${cards.length ? html`<div class="tiles">${cards}</div>` : html`<div class="card">${empty(noWork())}</div>`}</section>`;
}

/** The sessions the cockpit drives (plan 038): each with its live steps and its controls, in the order they started.
 *  Nothing when there is none, so Now looks as before. */
function drivenCards(s) {
  const list = driveJobs().filter((j) => driveShown(j));
  if (!list.length) return '';
  const name = (j) => s?.sessions?.find((x) => x.id === j.id);
  return html`<section class="ibox idriven" id="driven"><div class="section-title"><h2>Driven from here <span class="count">${list.length}</span></h2><span class="hint">sessions the cockpit runs; take one over in VS Code when you need to</span></div>
    <div class="tiles">${list.map((j) => html`<div class="card drive-card"><div class="drive-title" title="${j.title}">${j.title || 'A session taken back'}</div>${driveBody(j, name(j) ?? null)}</div>`)}</div></section>`;
}

/** What "Recent only" left out, and the switch to see it (owner request, 2026-11-08). */
function recentLine(o) {
  if (!S.recent) return '';
  const { sessions, topics } = o.hidden;
  const parts = [sessions ? plural(sessions, 'open session') + ' quiet for longer' : '', topics ? plural(topics, 'resolved topic') : ''].filter(Boolean);
  return parts.length ? html`<div class="hint recent-line">Recent only: ${parts.join(' and ')} hidden · <button class="reveal" data-recent>Show everything</button></div>` : '';
}

/** Needs a look: how many alerts the rail's badge counts (derive.js alertsToLook), and the mark that clears it. The day's
 *  KPIs live in Insights (plan 026 slice 2: only what asks for an action stays on Now). Each of these alerts is critical
 *  or high, so Problems and improvements already shows it by what to do: no second list of the same alerts (plan 044). */
function lookCard(top) {
  const minor = S.snap.alerts.length - top.length;
  return html`<div class="section-title" id="look"><h2>Needs a look <span class="count">${top.length}</span></h2>
      <span class="hint">serious, on open work or new since ${clock(lastSeenAt())}</span>
      <div class="right">${top.length ? html`<button class="btn ghost" data-seen title="Alerts raised before now leave this count and the rail's badge">Mark as seen</button>` : ''}${minor
    ? html`<a class="chip" href="#/alerts">${minor} more in Alerts</a>` : ''}</div></div>
    ${top.length ? html`<p class="hint look-note">Each is in Problems and improvements, by what to do; <a href="#/alerts">Alerts</a> lists them one by one.</p>` : ''}`;
}
