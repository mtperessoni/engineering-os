// Blocks about work items: the work card, the board and its controls, alert lists.
import { plural, tok } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { KIND } from '../../../shared/vocab.mjs';
import { miniSteps } from '../charts/run.js';
import { ago } from '../clock.js';
import { laneOfRow, pbName, projName, rowSays, runsOf, sesName, subjectTitle, taskRuns, taskTotals } from '../derive.js';
import { esc } from '../html.js';
import { S } from '../state.js';
import { empty, href, kindChip, link, pageOf, sevBadge, tech } from './parts.js';
import { outcomeBadge, progressBar } from './task.js';

export function workCard(row) {
  const lane = laneOfRow(row);
  const run = taskRuns(row).at(-1);
  return `<article class="wcard ${lane === 'needs' ? 'needs' : lane === 'working' ? 'working' : lane === 'finished' ? 'finished' : ''}">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${kindChip(row.kind)}${run?.playbook ? `<span class="kind">· ${esc(pbName(run.playbook))}</span>` : ''}${row.outcome && row.outcome.value !== 'open' ? outcomeBadge(row.outcome) : ''}<span style="margin-left:auto" class="count">${esc(projName(row.project))}</span></div>
    <div class="t">${link(href.ticket(row.project, row.subject), subjectTitle(row))}${row.title ? ` <span class="count tech">${esc(row.subject)}</span>` : ''}</div>
    <div class="s">${esc(rowSays(row))}</div>
    ${progressBar(row, { mini: true })}
    ${run && !run.legacy ? miniSteps(run) : ''}
    ${(() => { const t = taskTotals(row); return `<div class="f">${t.live ? `<span class="badge live">${t.live} open</span>` : ''}<span>${esc(ago(row.last))}</span><span>${esc(tok(t.tokens))} ${t.split ? 'new tokens' : 'tokens'}</span><span>${plural(t.sessions, 'session')}</span>${t.commits ? `<span>${plural(t.commits, 'commit')}</span>` : ''}${t.alerts ? `<span class="badge">${plural(t.alerts, 'alert')}</span>` : ''}</div>`; })()}
  </article>`;
}

export function alertList(all, key = 'alerts') {
  const { items: list, pager } = pageOf(key, all);
  return alertRows(list) + pager;
}

export function alertRows(list) {
  if (!list.length) return empty('Nothing needs a look.');
  const ses = new Map(S.snap.sessions.map((x) => [x.id, x]));
  return `<div class="list">${list.map((a) => {
    const target = a.run ? href.run(a.run) : a.session ? href.session(a.session) : a.subject ? href.ticket(a.project, a.subject) : href.project(a.project);
    return `<a class="row" href="${esc(target)}">${sevBadge(a.severity)}<div class="main"><div class="title">${esc(a.title)}</div><div class="meta"><span>${esc(projName(a.project))}</span>${a.subject ? `<span class="sep">${esc(a.subject)}</span>` : ''}${a.session ? `<span class="sep">${esc(sesName(ses.get(a.session) ?? { id: a.session }))}</span>` : ''}${tech(`<span class="sep mono">${esc(a.id)}</span>`)}</div></div><div class="side">${esc(ago(a.since))}</div></a>`;
  }).join('')}</div>`;
}

export function boardControls(withProject = true) {
  const s = S.snap;
  const groups = [['status', 'Status'], ['project', 'Project'], ['kind', 'Kind'], ['playbook', 'Playbook'], ['plan', 'Plan / feature']];
  const projects = [...new Set(s.subjects.map((r) => r.project))].sort();
  return `<div class="filters"><span class="count">Group by</span><div class="seg" role="group" aria-label="Group by">${groups.map(([v, l]) => `<button class="${S.group === v ? 'on' : ''}" data-group="${v}">${l}</button>`).join('')}</div>
    ${withProject ? `<select id="f-project" aria-label="Project"><option value="all">All projects</option>${projects.map((p) => `<option value="${esc(p)}"${S.project === p ? ' selected' : ''}>${esc(projName(p))}</option>`).join('')}</select>` : ''}
    <input id="f-q" placeholder="Filter by name" value="${esc(S.q)}" aria-label="Filter">
    <button class="chip${S.adhoc ? ' on' : ''}" data-toggle="adhoc">${S.adhoc ? '✓ ' : ''}Ad hoc work</button>
    <button class="chip${S.older ? ' on' : ''}" data-toggle="older" title="Tasks quiet for ${esc(S.snap.limits?.horizonDays ?? 14)} days or more">${S.older ? '✓ ' : ''}History</button></div>`;
}

export function board(rows) {
  const q = S.q.toLowerCase();
  rows = rows.filter((r) => !q || subjectTitle(r).toLowerCase().includes(q) || r.subject.toLowerCase().includes(q));
  const COLS = [['working', 'Working', 'var(--accent)'], ['needs', 'Needs you', 'var(--warning)'], ['stalled', 'Stalled · no result yet', 'var(--s4)'], ['finished', 'Finished', 'var(--good)'], ['older', 'History', 'var(--surface-3)']];
  const sortRows = (list) => list.sort((a, b) => ms(b.last) - ms(a.last));
  if (S.group === 'status') {
    const cols = COLS.filter(([k]) => k !== 'older' || S.older);
    return `<div class="board" style="grid-template-columns:repeat(${cols.length}, minmax(250px, 1fr))">${cols.map(([k, l, c]) => { const list = sortRows(rows.filter((r) => laneOfRow(r) === k)); return `<div class="col"><div class="col-head"><span class="dot" style="background:${c}"></span>${esc(l)}<span class="count">${list.length}</span></div>${list.length ? (() => { const p = pageOf(`col-${k}`, list, 8); return `${p.items.map(workCard).join('')}${p.pager}`; })() : '<div class="empty">Nothing here</div>'}</div>`; }).join('')}</div>`;
  }
  const keyOf = { project: (r) => projName(r.project), kind: (r) => (KIND[r.kind] ?? KIND.ticket)[0], playbook: (r) => pbName(runsOf(r).at(-1)?.playbook) || 'No playbook run', plan: (r) => (r.kind === 'plan' ? `Core plan · ${subjectTitle(r)}` : r.kind === 'ticket' ? (r.parent?.title ? `Feature · ${r.parent.title}` : `Tickets without a feature · ${projName(r.project)}`) : (KIND[r.kind] ?? KIND.ticket)[0]) }[S.group];
  rows = rows.filter((r) => S.older || laneOfRow(r) !== 'older');
  const groups = new Map();
  for (const r of sortRows(rows)) { const k = keyOf(r); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  if (!groups.size) return `<div class="card">${empty('No work matches.')}</div>`;
  return [...groups.entries()].sort((a, b) => ms(b[1][0].last) - ms(a[1][0].last)).map(([k, list]) => `<details class="group" open><summary>${esc(k)} <span class="count">${list.length}</span>${list.some((r) => laneOfRow(r) === 'needs') ? ' <span class="pill wait">needs you</span>' : ''}${list.some((r) => laneOfRow(r) === 'working') ? ' <span class="pill busy">working</span>' : ''}</summary>${(() => { const p = pageOf(`grp-${k}`, list, 12); return `<div class="cards">${p.items.map(workCard).join('')}</div>${p.pager}`; })()}</details>`).join('');
}
