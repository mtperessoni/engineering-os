// Now: the open sessions by topic or by state, what waits for the owner, what finished since the last look, serious alerts.
import { cut, dur, plural, tok } from '../../../shared/format.mjs';
import { dayOf, ms } from '../../../shared/time.mjs';
import { ago, clock, minsSince } from '../clock.js';
import { alertsToLook, lastSeenAt, nowInbox, nowOrchestration, pbName, projName, runSays, sesName, sessionAsks, sessionRun, sessionState, subjectTitle, termName, topicBuckets, waitsForYou } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { card, empty, href, kpi, openBtn, pageOf, pill, reveal, tech } from '../ui/parts.js';
import { orchSummary, topicBoard } from '../ui/orchestrate.js';
import { sessionTile } from '../ui/session.js';
import { alertList, recentChip } from '../ui/work.js';

/** Now (plan 016): open sessions by topic (default) or by state; `compact` is the narrow side panel (#/compact).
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
      ${topicBoard(o, { compact: true })}</div>`;
  }
  const today = s.sessions.filter((x) => dayOf(x.started) === dayOf(Date.now()));
  const newToday = today.reduce((n, x) => n + (x.tokens_new ?? 0), 0);
  const known = today.filter((x) => x.tokens_new != null).length;
  const byTopic = S.nowBy !== 'state';
  const notifyOn = S.notify && globalThis.Notification?.permission === 'granted';
  return html`
    <div class="page-head"><div><h1>Now</h1><div class="summary-line mt-6">${orchSummary(box)}
      <span><a href="#look">${plural(top.length, 'serious alert')}</a> on open or new work</span>
      <span><b>${tok(newToday)}</b> new tokens in sessions started today${known < today.length ? tech(html` <span class="muted">(${
        today.length - known} sessions without a split)</span>`) : ''}</span>
    </div></div>
    <div class="filters now-controls"><div class="seg" role="group" aria-label="Show sessions">
      <button class="${byTopic ? 'on' : ''}" data-nowby="topic">By topic</button>
      <button class="${byTopic ? '' : 'on'}" data-nowby="state">By state</button></div>
      ${recentChip()}
      <a class="chip" href="#/compact" target="_blank" rel="noopener" title="A narrow view to keep beside VS Code or on a second screen">Compact view ↗</a>
      <button class="chip${notifyOn ? ' on' : ''}" data-notify title="A browser notification when a session starts needing you (this browser only)">${
        notifyOn ? '✓ ' : ''}Notify me</button></div></div>
    ${recentLine(o)}
    ${byTopic ? html`<div class="grid g-2 now-topics"><div>${topicBoard(o)}</div><div class="grid">${lookCard(s, top)}</div></div>` : nowByState(top)}`;
}

/** What "Recent only" left out, and the switch to see it (owner request, 2026-11-08). */
function recentLine(o) {
  if (!S.recent) return '';
  const { sessions, topics } = o.hidden;
  const parts = [sessions ? plural(sessions, 'open session') + ' quiet for longer' : '', topics ? plural(topics, 'resolved topic') : ''].filter(Boolean);
  return parts.length ? html`<div class="hint recent-line">Recent only: ${parts.join(' and ')} hidden · <button class="reveal" data-recent>Show everything</button></div>` : '';
}

/** The sessions Now shows by state: every one, or under "Recent only" those its orchestration keeps. */
function recentSessions() {
  if (!S.recent) return S.snap.sessions;
  const keep = new Set(nowOrchestration().groups.flatMap((g) => [...g.rows, ...g.ended]).map((r) => r.id));
  return S.snap.sessions.filter((x) => keep.has(x.id));
}

/** Needs a look: the alerts the rail's badge counts (derive.js alertsToLook), and today's KPIs. */
function lookCard(s, top) {
  const k = s.kpis;
  const minor = s.alerts.length - top.length;
  const standby = topicBuckets().standby.length;
  return html`${standby ? html`<a class="card topics-hint" href="#/topics"><b>${plural(standby, 'topic')}</b> on standby: quiet for a while, worth a look or a resolve →</a>` : ''}
    <div class="section-title" id="look"><h2>Needs a look</h2><span class="hint">serious, on open work or new since your last look</span>${minor
    ? html`<div class="right"><a class="chip" href="#/alerts">${minor} more in Alerts</a></div>` : ''}</div>
    ${card('', alertList(top, 'now-alerts'), { flush: true, cls: 'no-head' })}
    <div class="grid g-kpi two">${kpi('Active time today', dur(k.active_min_today), plural(k.sessions_today, 'session'))}${kpi('Commits today',
      String(k.commits_today))}</div>`;
}

/** The layout by state: working sessions, what waits for you, what finished since your last look. */
function nowByState(top) {
  const s = { ...S.snap, sessions: recentSessions() };
  const busy = s.sessions.filter((x) => x.status === 'busy');
  const idleAll = s.sessions.filter((x) => sessionState(x) === 'idle');
  // Owner, 2026-11-07, "if it is defined as done, it is done": only a session that asks, or whose run or slice waits,
  // waits for you; one that finished its turn with a report is apart, its tab merely still open.
  const idle = idleAll.filter(waitsForYou);
  const reported = idleAll.filter((x) => !waitsForYou(x));
  const dormant = s.sessions.filter((x) => sessionState(x) === 'dormant');
  const waitingRuns = s.runs.filter((r) => r.waiting);
  const needs = [...waitingRuns.map((r) => ({ since: r.waiting.since ?? r.updated, r })), ...idle.map((x) => ({ since: x.status_since,
    x }))].sort((a, b) => ms(a.since) - ms(b.since));
  const lastSeen = lastSeenAt();
  const finished = s.sessions.filter((x) => !x.live && ms(x.ended ?? x.last) > lastSeen && (S.details || (x.subject && !/^adhoc-/.test(x.subject))));
  const needRow = (n) => {
    if (n.r) {
      const r = n.r; const row = s.subjects.find((x) => x.project === r.project && x.subject === r.subject); const w = r.waiting;
      return html`<a class="row top" href="${href.run(r.id)}"><span class="sev medium" aria-hidden="true">?</span><div class="main"><div class="title">${
        subjectTitle(row ?? r)}</div>
        <div class="meta"><span>${pbName(r.playbook)}</span><span class="sep">${runSays(r)}</span></div>
        ${w.items?.length ? html`<div class="say mt-4">${w.sheet_title ?? w.sheet_file ?? 'Sheet'}: ${plural(w.items.length, 'decision')}: ${
          w.items.slice(0, 2).map((i) => cut(i, 90)).join('  ')}${w.items.length > 2 ? ' …' : ''}</div>` : w.open?.[0]
            ? html`<div class="say mt-4">${w.open[0]}</div>` : ''}
        ${w.answer_hint ? html`<div class="meta mt-2"><span>${cut(w.answer_hint, 140)}</span></div>` : ''}</div>
        <div class="side">${pill('waiting-human', 'answer needed')}<div class="count">${projName(r.project)}</div></div></a>`;
    }
    const x = n.x; const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const onRun = sessionRun(x);
    const open = openBtn(x);
    return html`${open ? html`<div class="open-row">` : ''}<a class="row top" href="${
      href.session(x.id)}"><span class="sev low" aria-hidden="true">⏸</span><div class="main"><div class="title">${sesName(x)}</div>
      <div class="meta"><span>${termName(x)}</span><span class="sep">${subjectTitle(row ?? x)}</span>${onRun ? html`<span class="sep">${onRun.text}</span>`
        : ''}<span class="sep">idle ${dur(minsSince(x.status_since))}</span></div>
      ${sessionAsks(x) ? html`<div class="say mt-4">${sessionAsks(x, 240)}</div>` : ''}</div>
      <div class="side">${pill('idle', x.asking?.length ? 'question for you' : 'reply needed')}<div class="count">${projName(x.project)}</div></div></a>${open
        ? html`<div class="open-act">${open}</div></div>` : ''}`;
  };
  const NEED_MAX = 6;
  return html`
    <div class="section-title" id="working"><h2>Working now</h2><span class="hint">live, refreshed every few seconds</span></div>
    ${busy.length ? html`<div class="tiles">${busy.map(sessionTile)}</div>` : html`<div class="card">${empty('No session is working right now.')}</div>`}
    <div class="grid g-2">
      <div class="grid">
        <div class="section-title" id="needs"><h2>Waiting for you</h2><span class="hint">longest wait first</span></div>
        ${card('', needs.length ? (() => { const p = pageOf('needs', needs, NEED_MAX); return html`<div class="list">${
          p.items.map(needRow)}</div>${p.pager}`; })() : empty('Nothing waits for you.'), { flush: true, cls: 'no-head' })}
        ${reported.length ? html`<div>${reveal('reported', `${plural(reported.length, 'session')} finished ${reported.length === 1 ? 'its turn' : 'their turns'}, nothing asked`)}</div>${
          shown('reported') ? html`<div class="tiles">${reported.map(sessionTile)}</div>` : ''}` : ''}
        ${dormant.length ? html`<div>${reveal('dormant', plural(dormant.length, 'asleep session'))}</div>${shown('dormant') ? html`<div class="tiles">${
          dormant.map(sessionTile)}</div>` : ''}` : ''}
        <div class="section-title"><h2>Finished since you last looked</h2><span class="hint">since ${
          clock(lastSeen)}</span><div class="right"><button class="btn" data-seen>Mark as seen</button></div></div>
        ${card('', finished.length ? html`<div class="list">${
          pageOf('finished', finished).items.map((x) => { const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const n = row?.notes?.at(-1); return html`<a class="row" href="${href.session(x.id)}"><div class="main"><div class="title">${subjectTitle(row ?? x)} <span class="count">· ${sesName(x)}</span></div><div class="meta"><span>${dur(x.active_min)} of work</span><span class="sep">${tok(x.tokens_new ?? x.tokens_total)} ${x.tokens_new != null ? 'new' : ''} tokens</span>${x.commits.length ? html`<span class="sep">${plural(x.commits.length, 'commit')}</span>` : ''}${tech(x.flags.map((f) => html`<span class="sep">${f.replaceAll('_', ' ')}</span>`))}</div></div><div class="side">${n ? pill(n.result) : ''}<div class="count">${ago(x.ended ?? x.last)}</div></div></a>`; })}</div>${pageOf('finished', finished).pager}` : empty('Nothing new since your last look.'), { flush: true, cls: 'no-head' })}
      </div>
      <div class="grid">${lookCard(s, top)}</div>
    </div>`;
}
