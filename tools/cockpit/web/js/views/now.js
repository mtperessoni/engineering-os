// Now: the inbox (what to answer, to review, what works) or the open sessions by topic, and the serious alerts.
import { dur, plural, tok } from '../../../shared/format.mjs';
import { dayOf } from '../../../shared/time.mjs';
import { clock } from '../clock.js';
import { alertsToLook, lastSeenAt, nowInbox, topicBuckets } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { card, kpi, tech } from '../ui/parts.js';
import { inboxBoard, orchSummary, topicBoard } from '../ui/orchestrate.js';
import { alertList, recentChip } from '../ui/work.js';

/** Now (plan 016, plan 023 slice 3): the inbox (default) or the open sessions by topic; `compact` is the narrow side panel (#/compact).
 *  Pins and seen marks are the browser's own (state.js). */
export function viewNow({ compact = false } = {}) {
  const s = S.snap;
  const box = nowInbox();
  const o = box.orch;
  const top = alertsToLook(s, lastSeenAt());
  if (compact) {
    return html`<div class="ocompact"><div class="ocompact-head"><h1>Now</h1><div class="summary-line">${orchSummary(box)}</div>
      <div class="filters mt-6">${recentChip()}</div>
      <div class="hint">j/k move · Enter opens · x seen · p pin${top.length
        ? html` · <a href="#/alerts">${plural(top.length, 'alert')}</a>` : ''}</div>${recentLine(o)}</div>
      ${S.nowBy === 'topic' ? topicBoard(o, { compact: true }) : inboxBoard(box, { compact: true })}</div>`;
  }
  const today = s.sessions.filter((x) => dayOf(x.started) === dayOf(Date.now()));
  const newToday = today.reduce((n, x) => n + (x.tokens_new ?? 0), 0);
  const known = today.filter((x) => x.tokens_new != null).length;
  const byTopic = S.nowBy === 'topic'; // plan 023 slice 3: the inbox is the default; an old stored 'state' reads as it
  const notifyOn = S.notify && globalThis.Notification?.permission === 'granted';
  return html`
    <div class="page-head"><div><h1>Now</h1><div class="summary-line mt-6">${orchSummary(box)}
      <span><a href="#look">${plural(top.length, 'serious alert')}</a> on open or new work</span>
      <span><b>${tok(newToday)}</b> new tokens in sessions started today${known < today.length ? tech(html` <span class="muted">(${
        today.length - known} sessions without a split)</span>`) : ''}</span>
    </div></div>
    <div class="filters now-controls"><div class="seg" role="group" aria-label="Show sessions">
      <button class="${byTopic ? '' : 'on'}" data-nowby="inbox" title="To answer, to review, working">Inbox</button>
      <button class="${byTopic ? 'on' : ''}" data-nowby="topic" title="The open sessions grouped by their topic">By topic</button></div>
      ${recentChip()}
      <a class="chip" href="#/compact" target="_blank" rel="noopener" title="A narrow view to keep beside VS Code or on a second screen">Compact view ↗</a>
      <button class="chip${notifyOn ? ' on' : ''}" data-notify title="A browser notification when a session starts needing you (this browser only)">${
        notifyOn ? '✓ ' : ''}Notify me</button></div></div>
    ${recentLine(o)}
    <div class="grid g-2 now-topics"><div>${byTopic ? topicBoard(o) : inboxBoard(box)}</div><div class="grid">${lookCard(s, top)}</div></div>`;
}

/** What "Recent only" left out, and the switch to see it (owner request, 2026-11-08). */
function recentLine(o) {
  if (!S.recent) return '';
  const { sessions, topics } = o.hidden;
  const parts = [sessions ? plural(sessions, 'open session') + ' quiet for longer' : '', topics ? plural(topics, 'resolved topic') : ''].filter(Boolean);
  return parts.length ? html`<div class="hint recent-line">Recent only: ${parts.join(' and ')} hidden · <button class="reveal" data-recent>Show everything</button></div>` : '';
}

/** Needs a look: the alerts the rail's badge counts (derive.js alertsToLook), and today's KPIs. */
function lookCard(s, top) {
  const k = s.kpis;
  const minor = s.alerts.length - top.length;
  const standby = topicBuckets().standby.length;
  return html`${standby ? html`<a class="card topics-hint" href="#/work/topics"><b>${plural(standby, 'topic')}</b> on standby: quiet for a while, worth a look or a resolve →</a>` : ''}
    <div class="section-title" id="look"><h2>Needs a look</h2><span class="hint">serious, on open work or new since ${clock(lastSeenAt())}</span>
      <div class="right">${top.length ? html`<button class="btn ghost" data-seen title="Alerts raised before now leave this list">Mark as seen</button>` : ''}${minor
    ? html`<a class="chip" href="#/alerts">${minor} more in Alerts</a>` : ''}</div></div>
    ${card('', alertList(top, 'now-alerts'), { flush: true, cls: 'no-head' })}
    <div class="grid g-kpi two">${kpi('Active time today', dur(k.active_min_today), plural(k.sessions_today, 'session'))}${kpi('Commits today',
      String(k.commits_today))}</div>`;
}
