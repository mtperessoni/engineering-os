// Now: the queue (plan 026): what to answer, to review and what works, a way into the focus mode, and the serious alerts.
import { plural } from '../../../shared/format.mjs';
import { clock } from '../clock.js';
import { alertsToLook, lastSeenAt, nowInbox, topicBuckets } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { card } from '../ui/parts.js';
import { inboxBoard, orchSummary } from '../ui/orchestrate.js';
import { queueSteps } from '../ui/queue.js';
import { alertList, recentChip } from '../ui/work.js';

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
  return html`
    <div class="page-head qhead"><div class="qhead-main"><h1>Now</h1>${queueSteps(box)}
      <div class="summary-line qsub">${orchSummary(box, { counts: false })}</div></div>
    <div class="filters now-controls">${recentChip()}
      <a class="chip" href="#/compact" target="_blank" rel="noopener" title="A narrow view to keep beside VS Code or on a second screen">Compact view ↗</a>
      <button class="chip${notifyOn ? ' on' : ''}" data-notify title="A browser notification when a session starts needing you (this browser only)">${
        notifyOn ? '✓ ' : ''}Notify me</button></div></div>
    ${recentLine(o)}
    <div class="grid g-2 now-topics"><div>${inboxBoard(box)}</div><div class="grid now-side">${lookCard(top)}</div></div>`;
}

/** What "Recent only" left out, and the switch to see it (owner request, 2026-11-08). */
function recentLine(o) {
  if (!S.recent) return '';
  const { sessions, topics } = o.hidden;
  const parts = [sessions ? plural(sessions, 'open session') + ' quiet for longer' : '', topics ? plural(topics, 'resolved topic') : ''].filter(Boolean);
  return parts.length ? html`<div class="hint recent-line">Recent only: ${parts.join(' and ')} hidden · <button class="reveal" data-recent>Show everything</button></div>` : '';
}

/** Needs a look: the alerts the rail's badge counts (derive.js alertsToLook); the topics on standby as one line under
 *  them. The day's KPIs live in Insights (plan 026 slice 2: only what asks for an action stays on Now). */
function lookCard(top) {
  const minor = S.snap.alerts.length - top.length;
  const standby = topicBuckets().standby.length;
  return html`<div class="section-title" id="look"><h2>Needs a look <span class="count">${top.length}</span></h2>
      <span class="hint">serious, on open work or new since ${clock(lastSeenAt())}</span>
      <div class="right">${top.length ? html`<button class="btn ghost" data-seen title="Alerts raised before now leave this list">Mark as seen</button>` : ''}${minor
    ? html`<a class="chip" href="#/alerts">${minor} more in Alerts</a>` : ''}</div></div>
    ${card('', alertList(top, 'now-alerts'), { flush: true, cls: 'no-head' })}
    ${standby ? html`<a class="qaside" href="#/work/topics"><b>${plural(standby, 'topic')}</b> on standby: quiet for a while. Review or resolve them in Work › Topics →</a>` : ''}`;
}
