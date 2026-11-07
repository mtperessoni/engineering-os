// Now: working sessions, what waits for the owner, what finished since the last look, serious alerts.
import { cut, dur, plural, tok } from '../../../shared/format.mjs';
import { dayOf, ms } from '../../../shared/time.mjs';
import { ago, clock, minsSince } from '../clock.js';
import { pbName, projName, runSays, sesName, sessionAsks, sessionRun, sessionState, subjectTitle, termName } from '../derive.js';
import { html } from '../html.js';
import { S, shown, store } from '../state.js';
import { card, empty, href, kpi, openBtn, pageOf, pill, reveal, tech } from '../ui/parts.js';
import { sessionTile } from '../ui/session.js';
import { alertList } from '../ui/work.js';

export function viewNow() {
  const s = S.snap;
  const k = s.kpis;
  const busy = s.sessions.filter((x) => x.status === 'busy');
  const idle = s.sessions.filter((x) => sessionState(x) === 'idle');
  const dormant = s.sessions.filter((x) => sessionState(x) === 'dormant');
  const waitingRuns = s.runs.filter((r) => r.waiting);
  const needs = [...waitingRuns.map((r) => ({ since: r.waiting.since ?? r.updated, r })), ...idle.map((x) => ({ since: x.status_since,
    x }))].sort((a, b) => ms(a.since) - ms(b.since));
  const lastSeen = Number(store.get('cockpit.lastSeen', Date.now() - 12 * 3600000));
  // On Now: serious alerts about open work, or raised since the last look; the Alerts page keeps every one.
  const openWork = (a) => (a.run && s.runs.some((r) => r.id === a.run && !['done', 'partial',
    'abandoned'].includes(r.status))) || (a.session && s.sessions.some((x) => x.id === a.session && x.live));
  const top = s.alerts.filter((a) => (a.severity === 'critical' || a.severity === 'high') && (openWork(a) || ms(a.since) > lastSeen));
  const minor = s.alerts.length - top.length;
  const finished = s.sessions.filter((x) => !x.live && ms(x.ended ?? x.last) > lastSeen && (S.details || (x.subject && !/^adhoc-/.test(x.subject))));
  const today = s.sessions.filter((x) => dayOf(x.started) === dayOf(Date.now()));
  const newToday = today.reduce((n, x) => n + (x.tokens_new ?? 0), 0);
  const known = today.filter((x) => x.tokens_new != null).length;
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
    <div class="page-head"><div><h1>Now</h1><div class="summary-line mt-6">
      <span><a href="#working">${plural(busy.length, 'session')}</a> working</span>
      <span><a href="#needs">${needs.length}</a> waiting for you</span>
      <span><a href="#look">${plural(top.length, 'serious alert')}</a> on open or new work</span>
      <span><b>${tok(newToday)}</b> new tokens in sessions started today${known < today.length ? tech(html` <span class="muted">(${
        today.length - known} sessions without a split)</span>`) : ''}</span>
    </div></div></div>
    <div class="section-title" id="working"><h2>Working now</h2><span class="hint">live, refreshed every few seconds</span></div>
    ${busy.length ? html`<div class="tiles">${busy.map(sessionTile)}</div>` : html`<div class="card">${empty('No session is working right now.')}</div>`}
    <div class="grid g-2">
      <div class="grid">
        <div class="section-title" id="needs"><h2>Waiting for you</h2><span class="hint">longest wait first</span></div>
        ${card('', needs.length ? (() => { const p = pageOf('needs', needs, NEED_MAX); return html`<div class="list">${
          p.items.map(needRow)}</div>${p.pager}`; })() : empty('Nothing waits for you.'), { flush: true, cls: 'no-head' })}
        ${dormant.length ? html`<div>${reveal('dormant', plural(dormant.length, 'asleep session'))}</div>${shown('dormant') ? html`<div class="tiles">${
          dormant.map(sessionTile)}</div>` : ''}` : ''}
        <div class="section-title"><h2>Finished since you last looked</h2><span class="hint">since ${
          clock(lastSeen)}</span><div class="right"><button class="btn" data-seen>Mark as seen</button></div></div>
        ${card('', finished.length ? html`<div class="list">${
          pageOf('finished', finished).items.map((x) => { const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const n = row?.notes?.at(-1); return html`<a class="row" href="${href.session(x.id)}"><div class="main"><div class="title">${subjectTitle(row ?? x)} <span class="count">· ${sesName(x)}</span></div><div class="meta"><span>${dur(x.active_min)} of work</span><span class="sep">${tok(x.tokens_new ?? x.tokens_total)} ${x.tokens_new != null ? 'new' : ''} tokens</span>${x.commits.length ? html`<span class="sep">${plural(x.commits.length, 'commit')}</span>` : ''}${tech(x.flags.map((f) => html`<span class="sep">${f.replaceAll('_', ' ')}</span>`))}</div></div><div class="side">${n ? pill(n.result) : ''}<div class="count">${ago(x.ended ?? x.last)}</div></div></a>`; })}</div>${pageOf('finished', finished).pager}` : empty('Nothing new since your last look.'), { flush: true, cls: 'no-head' })}
      </div>
      <div class="grid">
        <div class="section-title" id="look"><h2>Needs a look</h2><span class="hint">serious, on open work or new since your last look</span>${minor
          ? html`<div class="right"><a class="chip" href="#/alerts">${minor} more in Alerts</a></div>` : ''}</div>
        ${card('', alertList(top, 'now-alerts'), { flush: true, cls: 'no-head' })}
        <div class="grid g-kpi two">${kpi('Active time today', dur(k.active_min_today), plural(k.sessions_today, 'session'))}${kpi('Commits today',
          String(k.commits_today))}</div>
      </div>
    </div>`;
}
