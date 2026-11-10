// #/pipeline (plan 037 slice 3): every ticket on the delivery pipeline. Board: a column per station, its count split by who
// holds the work; a card per ticket, what waits for the owner first and glowing, the rest by how long they have been at that
// station (a column never reorders by itself), with an age bar that turns red when the stay is long. Lines: one ticket a line
// with its seven dots. Active work by default; Done keeps the last 7 days. Over row.delivery (shared/delivery.mjs).
import { STATIONS } from '../../../shared/delivery.mjs';
import { healthOf } from '../../../shared/delivery-health.mjs';
import { dur, plural } from '../../../shared/format.mjs';
import { SECTION_OF } from '../../../shared/stages.mjs';
import { ms } from '../../../shared/time.mjs';
import { projName, subjectTitle } from '../derive.js';
import { hbars, stackedBars } from '../charts/bars.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { span } from '../ui/answers.js';
import { card, empty, href } from '../ui/parts.js';
import { holderOf, miniTrack, stationName } from '../ui/track.js';

const WEEK = 7 * 24 * 3600000;
/** Done shows its newest few; Lines has them all. */
const DONE_SHOWN = 12;
/** Most urgent first: a problem, the owner's move, an agent at work, others, nobody, done. */
const HOLD_ORDER = { bad: 0, wait: 1, now: 2, others: 3, idle: 4, done: 5 };
/** Hours at a station after which a stay is long. */
const LONG_H = { understand: 24, plan: 24, build: 24, review: 8, test: 8, pr: 24 };
const SCOPES = [['active', 'Active'], ['open', 'Open'], ['all', 'All']];
const TYPES = [['all', 'All types'], ['bug', 'Bug'], ['feature', 'Feature']];
const TABS = [['', 'Board'], ['lines', 'Lines'], ['health', 'Health']];

/** The tickets the filters keep, and the counts the chips show. */
function rowsOf(now) {
  const all = (S.snap.subjects ?? []).filter((r) => r.delivery && !r.alias_of);
  const scoped = all.filter((r) => {
    if (r.delivery.at === 'done') return S.dlScope === 'all' || ms(r.delivery.since) > now - WEEK;
    const section = SECTION_OF[r.work_state];
    return S.dlScope === 'all' || section === 'active' || (S.dlScope === 'open' && section === 'open');
  });
  const byProject = S.dlProject === 'all' ? scoped : scoped.filter((r) => r.project === S.dlProject);
  const typed = S.dlType === 'all' ? byProject : byProject.filter((r) => r.delivery.type === S.dlType);
  const yours = typed.filter((r) => r.delivery.holder === 'you');
  return { all, scoped, rows: S.dlHolder === 'you' ? yours : typed, yours: yours.length };
}

const order = (now) => (a, b) => (HOLD_ORDER[holderOf(a)[0]] ?? 9) - (HOLD_ORDER[holderOf(b)[0]] ?? 9) || (ms(a.delivery.since) || now) - (ms(b.delivery.since) || now);

/** Its time at its station as a bar, red past a long stay. */
function ageBar(d, now) {
  const t = ms(d.since);
  if (!t || d.at === 'done') return '';
  const hours = (now - t) / 3600000;
  const long = LONG_H[d.at] ?? 24;
  return html`<span class="bage${hours > long ? ' old' : ''}" title="At ${stationName(d.at)} for ${span(t, now)}"><i><b style="width:${Math.round(Math.min(1, hours / (2 * long)) * 100)}%"></b></i><span>${span(t, now)}</span></span>`;
}

function cardOf(r, now, multi) {
  const d = r.delivery;
  const [cls, icon, word] = holderOf(r);
  const done = d.at === 'done';
  const said = done ? `${d.stations.at(-1)?.signal ?? 'Done'}${ms(d.since) ? ` · ${span(ms(d.since), now)} ago` : ''}` : word;
  return html`<a class="bcard ${d.type} ${cls === 'wait' ? 'you' : cls}" href="${href.ticket(r.project, r.subject)}">
    <span class="bcard-k" title="${r.subject}">${r.subject}</span>${multi ? html`<span class="bcard-p">${projName(r.project)}</span>` : ''}
    <span class="bcard-t">${subjectTitle(r)}</span>
    <span class="bcard-m"><span class="hold ${cls}">${done ? '✓' : icon} ${said}</span>${d.returned ? html`<span class="dtag rw sm${d.open ? ' open' : ''}" title="${plural(d.returned, 'return')} to Build">↺ ${d.returned}</span>` : ''}</span>
    ${ageBar(d, now)}</a>`;
}

function board(rows, now, multi) {
  const cols = STATIONS.map((k) => {
    const list = rows.filter((r) => r.delivery.at === k).sort(k === 'done' ? (a, b) => (ms(b.delivery.since) || 0) - (ms(a.delivery.since) || 0) : order(now));
    const by = {};
    for (const r of list) { const c = holderOf(r)[0]; by[c] = (by[c] ?? 0) + 1; }
    const stack = Object.keys(HOLD_ORDER).filter((c) => by[c]).map((c) => html`<i class="${c}" style="width:${((100 * by[c]) / list.length).toFixed(1)}%"></i>`);
    const back = list.filter((r) => r.delivery.open).length;
    const sub = [by.wait ? `${by.wait} for you` : '', by.bad ? `${by.bad} with a problem` : '', back ? `${back} back from a gate` : ''].filter(Boolean).join(' · ');
    return html`<section class="bcol" aria-label="${stationName(k)}"><div class="bcol-h"><div class="bcol-top"><span class="bcol-name">${stationName(k)}</span><span class="bcol-count">${list.length}</span></div>
      <div class="bstack" aria-hidden="true">${stack}</div><div class="bcol-sub">${sub}</div></div>
      ${list.length ? list.slice(0, k === 'done' ? DONE_SHOWN : undefined).map((r) => cardOf(r, now, multi)) : html`<p class="bcol-none">${k === 'done' ? 'Nothing done in 7 days' : 'None'}</p>`}
      ${k === 'done' && list.length > DONE_SHOWN ? html`<a class="bcol-more" href="#/pipeline/lines">+${list.length - DONE_SHOWN} more in Lines</a>` : ''}</section>`;
  });
  return html`<div class="board-scroll"><div class="dboard">${cols}</div></div>`;
}

function lines(rows, now, multi) {
  const ix = (r) => STATIONS.indexOf(r.delivery.at);
  const sorted = [...rows].sort((a, b) => (HOLD_ORDER[holderOf(a)[0]] ?? 9) - (HOLD_ORDER[holderOf(b)[0]] ?? 9) || ix(b) - ix(a) || (ms(a.delivery.since) || now) - (ms(b.delivery.since) || now));
  return html`<div class="dlines">${sorted.map((r) => {
    const d = r.delivery;
    const [cls, icon, word] = holderOf(r);
    return html`<a class="dline ${cls}" href="${href.ticket(r.project, r.subject)}"><span class="dline-k">${r.subject}</span><span class="dline-t">${subjectTitle(r)}${multi ? html` <small>${projName(r.project)}</small>` : ''}</span>${miniTrack(d)}<span class="dline-st">${stationName(d.at)}</span><span class="hold ${cls}">${icon} ${word}</span>${d.returned ? html`<span class="dtag rw sm${d.open ? ' open' : ''}">↺ ${d.returned}</span>` : html`<span></span>`}${ageBar(d, now)}</a>`;
  })}</div>`;
}

const TYPE_SERIES = [{ key: 'bug', name: 'Bug', color: 'var(--s1)' }, { key: 'feature', name: 'Feature', color: 'var(--s2)' }, { key: 'other', name: 'Other', color: 'var(--s3)' }];
/** Age bands: one hue, lighter to darker as the work gets older. */
const AGE_SERIES = [['day', 'under a day', 35], ['days3', '1 to 3 days', 60], ['week', '3 to 7 days', 82], ['older', 'over a week', 100]]
  .map(([key, name, p]) => ({ key, name, color: p === 100 ? 'var(--s4)' : `color-mix(in srgb, var(--s4) ${p}%, var(--surface))` }));
const whole = (v) => (Number.isInteger(v) ? String(v) : '');
const dateOf = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** Time at each station: two thin bars a row, bug and feature, the median and how many stays it rests on. */
function stationTimes(stations) {
  const rows = stations.filter((s) => s.bug || s.feature);
  if (!rows.length) return empty('No ticket has passed two stations yet.');
  const max = Math.max(...rows.flatMap((s) => [s.bug?.median ?? 0, s.feature?.median ?? 0]), 1);
  const bar = (v, t) => (v ? html`<div class="hst-b"><i class="${t.key}" style="width:${Math.max(1, (78 * v.median) / max).toFixed(1)}%" data-tip="${t.name}: median ${dur(v.median * 60)} over ${plural(v.n, 'ticket')}"></i><span>${dur(v.median * 60)} <small>· ${v.n}</small></span></div>` : html`<div class="hst-b none">—</div>`);
  return html`<div class="legend"><span><i style="background:var(--s1)"></i>Bug</span><span><i style="background:var(--s2)"></i>Feature</span></div>
    <div class="hst">${rows.map((s) => html`<div class="hst-r"><span class="hst-n">${stationName(s.key)}</span><div>${bar(s.bug, TYPE_SERIES[0])}${bar(s.feature, TYPE_SERIES[1])}</div></div>`)}</div>
    <p class="say muted mt-10">From the station passed before it to its own pass; a stay not finished yet counts nowhere. The small number: how many tickets it rests on.</p>`;
}

function health(list, now) {
  const h = healthOf(list, now);
  const gates = h.returns.map((g) => ({ label: stationName(g.from), value: g.count, tip: `${plural(g.tickets, 'ticket')} sent back${g.open ? `, ${g.open} still open` : ''}` }));
  const wipRows = h.wip.map((w) => ({ label: stationName(w.key), values: w.bands }));
  const weekRows = h.weeks.map((w) => ({ label: dateOf(w.end), values: w.values }));
  return html`<div class="grid g-2">
    ${card('Time at each station', stationTimes(h.stations))}
    ${card('Returns by gate', h.returns.some((g) => g.count) ? html`${hbars(gates, { fmt: String })}<p class="say muted mt-10">Each time a failed gate sent the work back to Build: a review round with Critical or High open, a failed test, changes requested or red CI.</p>` : empty('No gate has sent work back.'))}
  </div>
    ${card('Work in progress by age', stackedBars(wipRows, AGE_SERIES, { height: 180, fmt: whole, rowName: 'Station', label: 'Tickets not done, by station and by how long they have been there' }))}
    ${card('Done per week', stackedBars(weekRows, TYPE_SERIES, { height: 180, fmt: whole, rowName: 'Week to', label: 'Tickets done per week, the last eight weeks, by type' }))}`;
}

export function viewPipeline(tab = '') {
  const now = Date.now();
  const { all, scoped, rows, yours } = rowsOf(now);
  const projects = [...new Set(all.map((r) => r.project))];
  const many = projects.length > 1;
  const multi = many && S.dlProject === 'all'; // the cards name their project only when several show
  const chip = (key, value, text, n = null) => html`<button class="chip${S[key] === value ? ' on' : ''}" data-dl="${key}:${value}" aria-pressed="${String(S[key] === value)}">${text}${n != null ? html` <span class="count">${n}</span>` : ''}</button>`;
  const filters = html`<div class="dl-filters">
    <div class="rfilters" role="group" aria-label="Which work">${SCOPES.map(([v, w]) => chip('dlScope', v, w))}</div>
    <div class="rfilters" role="group" aria-label="Type">${TYPES.map(([v, w]) => chip('dlType', v, w))}</div>
    <div class="rfilters" role="group" aria-label="Who holds it">${chip('dlHolder', 'all', 'Anyone')}${chip('dlHolder', 'you', '⏸ Waits for you', yours)}</div>
    ${many ? html`<div class="rfilters" role="group" aria-label="Project">${chip('dlProject', 'all', 'All projects')}${projects.map((p) => chip('dlProject', p, projName(p)))}</div>` : ''}</div>`;
  const tabs = html`<nav class="ana-tabs" aria-label="Pipeline views">${TABS.map(([t, w]) => html`<a href="${t ? `#/pipeline/${t}` : '#/pipeline'}" class="${tab === t ? 'on' : ''}"${tab === t ? html` aria-current="page"` : ''}>${w}</a>`)}</nav>`;
  const back = rows.filter((r) => r.delivery.open).length;
  const going = rows.filter((r) => r.delivery.at !== 'done').length;
  const head = html`<div class="hero"><div class="flex-1"><h1>Pipeline</h1><div class="meta">${plural(going, 'ticket')} on the way · ${yours} waiting for you${back ? ` · ${back} back from a gate` : ''} · ${rows.length - going} done in 7 days · the same seven stations for every ticket, whatever playbook ran</div></div></div>`;
  if (tab === 'health') {
    const list = all.filter((r) => (S.dlProject === 'all' || r.project === S.dlProject) && (S.dlType === 'all' || r.delivery.type === S.dlType));
    const hf = html`<div class="dl-filters"><div class="rfilters" role="group" aria-label="Type">${TYPES.map(([v, w]) => chip('dlType', v, w))}</div>${many ? html`<div class="rfilters" role="group" aria-label="Project">${chip('dlProject', 'all', 'All projects')}${projects.map((p) => chip('dlProject', p, projName(p)))}</div>` : ''}</div>`;
    return html`${head}${tabs}${hf}${list.length ? health(list, now) : empty('No ticket matches these filters.')}`;
  }
  const body = !scoped.length && !all.length ? empty('No ticket yet.') : !rows.length ? empty('No ticket matches these filters.') : tab === 'lines' ? lines(rows, now, multi) : board(rows, now, multi);
  return html`${head}${tabs}${filters}${body}`;
}
