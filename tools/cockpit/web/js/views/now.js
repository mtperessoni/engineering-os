// Now: working sessions, what waits for the owner, what finished since the last look, serious alerts.
import { cut, dur, plural, tok } from '../../../shared/format.mjs';
import { dayOf, ms } from '../../../shared/time.mjs';
import { ago, clock, minsSince } from '../clock.js';
import { pbName, projName, runSays, sesName, sessionAsks, sessionRun, sessionState, subjectTitle, termName } from '../derive.js';
import { esc } from '../html.js';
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
  const needs = [...waitingRuns.map((r) => ({ since: r.waiting.since ?? r.updated, r })), ...idle.map((x) => ({ since: x.status_since, x }))].sort((a, b) => ms(a.since) - ms(b.since));
  const lastSeen = Number(store.get('cockpit.lastSeen', Date.now() - 12 * 3600000));
  // On Now: serious alerts about open work, or raised since the last look; the Alerts page keeps every one.
  const openWork = (a) => (a.run && s.runs.some((r) => r.id === a.run && !['done', 'partial', 'abandoned'].includes(r.status))) || (a.session && s.sessions.some((x) => x.id === a.session && x.live));
  const top = s.alerts.filter((a) => (a.severity === 'critical' || a.severity === 'high') && (openWork(a) || ms(a.since) > lastSeen));
  const minor = s.alerts.length - top.length;
  const finished = s.sessions.filter((x) => !x.live && ms(x.ended ?? x.last) > lastSeen && (S.details || (x.subject && !/^adhoc-/.test(x.subject))));
  const today = s.sessions.filter((x) => dayOf(x.started) === dayOf(Date.now()));
  const newToday = today.reduce((n, x) => n + (x.tokens_new ?? 0), 0);
  const known = today.filter((x) => x.tokens_new != null).length;
  const needRow = (n) => {
    if (n.r) {
      const r = n.r; const row = s.subjects.find((x) => x.project === r.project && x.subject === r.subject); const w = r.waiting;
      return `<a class="row" href="${esc(href.run(r.id))}" style="align-items:flex-start"><span class="sev medium" aria-hidden="true">?</span><div class="main"><div class="title">${esc(subjectTitle(row ?? r))}</div>
        <div class="meta"><span>${esc(pbName(r.playbook))}</span><span class="sep">${esc(runSays(r))}</span></div>
        ${w.items?.length ? `<div class="say" style="margin-top:4px">${esc(w.sheet_title ?? w.sheet_file ?? 'Sheet')}: ${plural(w.items.length, 'decision')}: ${esc(w.items.slice(0, 2).map((i) => cut(i, 90)).join('  '))}${w.items.length > 2 ? ' …' : ''}</div>` : w.open?.[0] ? `<div class="say" style="margin-top:4px">${esc(w.open[0])}</div>` : ''}
        ${w.answer_hint ? `<div class="meta" style="margin-top:2px"><span>${esc(cut(w.answer_hint, 140))}</span></div>` : ''}</div>
        <div class="side">${pill('waiting-human', 'answer needed')}<div class="count">${esc(projName(r.project))}</div></div></a>`;
    }
    const x = n.x; const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const onRun = sessionRun(x);
    const open = openBtn(x);
    return `${open ? '<div class="open-row">' : ''}<a class="row" href="${esc(href.session(x.id))}" style="align-items:flex-start"><span class="sev low" aria-hidden="true">⏸</span><div class="main"><div class="title">${esc(sesName(x))}</div>
      <div class="meta"><span>${esc(termName(x))}</span><span class="sep">${esc(subjectTitle(row ?? x))}</span>${onRun ? `<span class="sep">${esc(onRun.text)}</span>` : ''}<span class="sep">idle ${esc(dur(minsSince(x.status_since)))}</span></div>
      ${sessionAsks(x) ? `<div class="say" style="margin-top:4px">${esc(sessionAsks(x, 240))}</div>` : ''}</div>
      <div class="side">${pill('idle', x.asking?.length ? 'question for you' : 'reply needed')}<div class="count">${esc(projName(x.project))}</div></div></a>${open ? `<div class="open-act">${open}</div></div>` : ''}`;
  };
  const NEED_MAX = 6;
  return `
    <div class="page-head"><div><h1>Now</h1><div class="summary-line" style="margin-top:6px">
      <span><a href="#working">${plural(busy.length, 'session')}</a> working</span>
      <span><a href="#needs">${needs.length}</a> waiting for you</span>
      <span><a href="#look">${plural(top.length, 'serious alert')}</a> on open or new work</span>
      <span><b>${esc(tok(newToday))}</b> new tokens in sessions started today${known < today.length ? tech(` <span class="muted">(${today.length - known} sessions without a split)</span>`) : ''}</span>
    </div></div></div>
    <div class="section-title" id="working"><h2>Working now</h2><span class="hint">live, refreshed every few seconds</span></div>
    ${busy.length ? `<div class="tiles">${busy.map(sessionTile).join('')}</div>` : `<div class="card">${empty('No session is working right now.')}</div>`}
    <div class="grid g-2">
      <div class="grid">
        <div class="section-title" id="needs"><h2>Waiting for you</h2><span class="hint">longest wait first</span></div>
        ${card('', needs.length ? (() => { const p = pageOf('needs', needs, NEED_MAX); return `<div class="list">${p.items.map(needRow).join('')}</div>${p.pager}`; })() : empty('Nothing waits for you.'), { flush: true, cls: 'no-head' })}
        ${dormant.length ? `<div>${reveal('dormant', plural(dormant.length, 'asleep session'))}</div>${shown('dormant') ? `<div class="tiles">${dormant.map(sessionTile).join('')}</div>` : ''}` : ''}
        <div class="section-title"><h2>Finished since you last looked</h2><span class="hint">since ${esc(clock(lastSeen))}</span><div class="right"><button class="btn" data-seen>Mark as seen</button></div></div>
        ${card('', finished.length ? `<div class="list">${pageOf('finished', finished).items.map((x) => { const row = s.subjects.find((r) => r.project === x.project && r.subject === x.subject); const n = row?.notes?.at(-1); return `<a class="row" href="${esc(href.session(x.id))}"><div class="main"><div class="title">${esc(subjectTitle(row ?? x))} <span class="count">· ${esc(sesName(x))}</span></div><div class="meta"><span>${esc(dur(x.active_min))} of work</span><span class="sep">${esc(tok(x.tokens_new ?? x.tokens_total))} ${x.tokens_new != null ? 'new' : ''} tokens</span>${x.commits.length ? `<span class="sep">${plural(x.commits.length, 'commit')}</span>` : ''}${tech(x.flags.map((f) => `<span class="sep">${esc(f.replaceAll('_', ' '))}</span>`).join(''))}</div></div><div class="side">${n ? pill(n.result) : ''}<div class="count">${esc(ago(x.ended ?? x.last))}</div></div></a>`; }).join('')}</div>${pageOf('finished', finished).pager}` : empty('Nothing new since your last look.'), { flush: true, cls: 'no-head' })}
      </div>
      <div class="grid">
        <div class="section-title" id="look"><h2>Needs a look</h2><span class="hint">serious, on open work or new since your last look</span>${minor ? `<div class="right"><a class="chip" href="#/alerts">${minor} more in Alerts</a></div>` : ''}</div>
        ${card('', alertList(top, 'now-alerts'), { flush: true, cls: 'no-head' })}
        <div class="grid g-kpi" style="grid-template-columns:repeat(2,minmax(0,1fr))">${kpi('Active time today', dur(k.active_min_today), plural(k.sessions_today, 'session'))}${kpi('Commits today', String(k.commits_today))}</div>
      </div>
    </div>`;
}
