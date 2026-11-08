// Blocks about work items: the work card, the board and its controls, alert lists.
import { plural, tok } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { STAGES } from '../../../shared/stages.mjs';
import { limitsOf } from '../../../shared/topics.mjs';
import { KIND, STAGE_WORDS } from '../../../shared/vocab.mjs';
import { miniSteps } from '../charts/run.js';
import { ago } from '../clock.js';
import { laneOfRow, pbName, projName, rowSays, runsOf, sesName, subjectTitle, taskRuns, taskTotals } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { empty, href, kindChip, link, pageOf, sevBadge, tech } from './parts.js';
import { holderPill, nextLine, stageStepper } from './stage.js';
import { outcomeBadge, progressBar } from './task.js';

/** The task's stage on a card (plan 015): the four dots and whose move it is; the next move when it is yours. */
const stageRow = (row) => (row.stage ? html`<div class="stg-row">${stageStepper(row.stage, { mini: true })}<span class="stg-name">${
  STAGE_WORDS[row.stage.stage]?.[0] ?? ''}</span>${holderPill(row.stage)}</div>${row.stage.holder === 'you' ? nextLine(row.stage) : ''}` : '');

export function workCard(row) {
  const lane = laneOfRow(row);
  const run = taskRuns(row).at(-1);
  return html`<article class="wcard ${lane === 'needs' ? 'needs' : lane === 'working' ? 'working' : lane === 'finished' ? 'finished' : ''}">
    <div class="wcard-head">${kindChip(row.kind)}${run?.playbook ? html`<span class="kind">· ${pbName(run.playbook)}</span>` : ''}${
      row.outcome && row.outcome.value !== 'open' ? outcomeBadge(row.outcome) : ''}<span class="count push-right">${projName(row.project)}</span></div>
    <div class="t">${link(href.ticket(row.project, row.subject), subjectTitle(row))}${row.title
      ? html` <span class="count tech">${row.subject}</span>` : ''}</div>
    <div class="s">${rowSays(row)}</div>
    ${row.stage ? stageRow(row) : progressBar(row, { mini: true })}
    ${run && !run.legacy ? miniSteps(run) : ''}
    ${(() => { const t = taskTotals(row); return html`<div class="f">${t.live ? html`<span class="badge live">${t.live} open</span>`
      : ''}<span>${ago(row.last)}</span><span>${tok(t.tokens)} ${t.split ? 'new tokens' : 'tokens'}</span><span>${plural(t.sessions, 'session')}</span>${
        t.commits ? html`<span>${plural(t.commits, 'commit')}</span>` : ''}${t.alerts ? html`<span class="badge">${plural(t.alerts, 'alert')}</span>`
          : ''}</div>`; })()}
  </article>`;
}

export function alertList(all, key = 'alerts') {
  const { items: list, pager } = pageOf(key, all);
  return html`${alertRows(list)}${pager}`;
}

export function alertRows(list) {
  if (!list.length) return empty('Nothing needs a look.');
  const ses = new Map(S.snap.sessions.map((x) => [x.id, x]));
  return html`<div class="list">${list.map((a) => {
    const target = a.run ? href.run(a.run) : a.session ? href.session(a.session) : a.subject ? href.ticket(a.project, a.subject) : href.project(a.project);
    return html`<a class="row" href="${target}">${sevBadge(a.severity)}<div class="main"><div class="title">${a.title}</div><div class="meta"><span>${
      projName(a.project)}</span>${a.subject ? html`<span class="sep">${a.subject}</span>` : ''}${a.session ? html`<span class="sep">${
        sesName(ses.get(a.session) ?? { id: a.session })}</span>` : ''}${
          tech(html`<span class="sep mono">${a.id}</span>`)}</div></div><div class="side">${ago(a.since)}</div></a>`;
  })}</div>`;
}

/** The "Recent only" switch (owner request, 2026-11-08), on Now and the boards: on by default, kept per browser. */
/** The two views of Work (plan 023 slice 7, D6): the board, and its tasks grouped as Topics. */
export function workTabs(current) {
  const tab = (k, h, l) => html`<a href="${h}" class="${current === k ? 'on' : ''}" ${current === k ? html`aria-current="page"` : ''}>${l}</a>`;
  return html`<nav class="ana-tabs" aria-label="Work views">${tab('board', '#/work', 'Board')}${tab('topics', '#/work/topics', 'Topics')}</nav>`;
}

export function recentChip() {
  const h = limitsOf(S.snap).recentHours;
  const tip = S.recent ? `Showing work active in the last ${h} h; topics you resolved are hidden. Click for everything.`
    : `Showing everything. Click to keep only work active in the last ${h} h, without the topics you resolved.`;
  return html`<button class="chip${S.recent ? ' on' : ''}" data-recent aria-pressed="${String(S.recent)}" title="${tip}">${S.recent ? '✓ ' : ''}Recent only</button>`;
}

export function boardControls(withProject = true) {
  const s = S.snap;
  const groups = [['status', 'Status'], ['stage', 'Stage'], ['project', 'Project'], ['kind', 'Kind'], ['playbook', 'Playbook'], ['plan', 'Plan / feature']];
  const projects = [...new Set(s.subjects.map((r) => r.project))].sort();
  return html`<div class="filters"><span class="count">Group by</span><div class="seg" role="group" aria-label="Group by">${
    groups.map(([v, l]) => html`<button class="${S.group === v ? 'on' : ''}" data-group="${v}">${l}</button>`)}</div>
    ${withProject ? html`<select id="f-project" aria-label="Project"><option value="all">All projects</option>${
      projects.map((p) => html`<option value="${p}"${S.project === p ? ' selected' : ''}>${projName(p)}</option>`)}</select>` : ''}
    <input id="f-q" placeholder="Filter by name" value="${S.q}" aria-label="Filter">
    ${recentChip()}
    <button class="chip${S.adhoc ? ' on' : ''}" data-toggle="adhoc">${S.adhoc ? '✓ ' : ''}Ad hoc work</button>
    <button class="chip${S.older ? ' on' : ''}" data-history title="Tasks quiet for ${S.snap.limits?.horizonDays ?? 14} days or more${
      S.recent && !S.older ? '; turns Recent only off to show them' : ''}">${S.older ? '✓ ' : ''}History</button></div>`;
}

export function board(rows) {
  const q = S.q.toLowerCase();
  rows = rows.filter((r) => !q || subjectTitle(r).toLowerCase().includes(q) || r.subject.toLowerCase().includes(q));
  const COLS = [['working', 'Working', 'var(--accent)'], ['needs', 'Needs you', 'var(--warning)'], ['stalled', 'Stalled · no result yet', 'var(--s4)'],
    ['finished', 'Finished', 'var(--good)'], ['older', 'History', 'var(--surface-3)']];
  const sortRows = (list) => list.sort((a, b) => ms(b.last) - ms(a.last));
  if (S.group === 'status') {
    const cols = COLS.filter(([k]) => k !== 'older' || S.older);
    return html`<div class="board" style="grid-template-columns:repeat(${cols.length}, minmax(250px, 1fr))">${cols.map(([k,
      l, c]) => { const list = sortRows(rows.filter((r) => laneOfRow(r) === k)); return html`<div class="col"><div class="col-head"><span class="dot" style="background:${c}"></span>${l}<span class="count">${list.length}</span></div>${list.length ? (() => { const p = pageOf(`col-${k}`, list, 8); return html`${p.items.map(workCard)}${p.pager}`; })() : html`<div class="empty">Nothing here</div>`}</div>`; })}</div>`;
  }
  if (S.group === 'stage') {
    // One column per stage (plan 015); inside a column, the tasks whose move is yours first, then the most recent.
    const HOLD = { you: 0, nobody: 1, agent: 2, others: 3 };
    const visible = rows.filter((r) => r.stage && (S.older || laneOfRow(r) !== 'older'));
    return html`<div class="board" style="grid-template-columns:repeat(${STAGES.length}, minmax(250px, 1fr))">${STAGES.map((k) => {
      const list = visible.filter((r) => r.stage.stage === k).sort((a, b) => (HOLD[a.stage.holder] ?? 4) - (HOLD[b.stage.holder] ?? 4) || ms(b.last) - ms(a.last));
      const [label, help] = STAGE_WORDS[k] ?? [k, ''];
      const mine = list.filter((r) => r.stage.holder === 'you').length;
      return html`<div class="col"><div class="col-head" title="${help}"><span class="dot stg-${k}"></span>${label}<span class="count">${list.length}</span>${mine
        ? html`<span class="pill wait">${mine} your move</span>` : ''}</div>${list.length ? (() => { const p = pageOf(`stg-${k}`, list, 8); return html`${p.items.map(workCard)}${p.pager}`; })() : html`<div class="empty">Nothing here</div>`}</div>`;
    })}</div>`;
  }
  const keyOf = { project: (r) => projName(r.project), kind: (r) => (KIND[r.kind] ?? KIND.ticket)[0],
    playbook: (r) => pbName(runsOf(r).at(-1)?.playbook) || 'No playbook run', plan: (r) => (r.kind === 'plan' ? `Core plan · ${subjectTitle(r)}`
      : r.kind === 'ticket' ? (r.parent?.title ? `Feature · ${r.parent.title}` : `Tickets without a feature · ${projName(r.project)}`)
        : (KIND[r.kind] ?? KIND.ticket)[0]) }[S.group];
  rows = rows.filter((r) => S.older || laneOfRow(r) !== 'older');
  const groups = new Map();
  for (const r of sortRows(rows)) { const k = keyOf(r); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  if (!groups.size) return html`<div class="card">${empty('No work matches.')}</div>`;
  return [...groups.entries()].sort((a, b) => ms(b[1][0].last) - ms(a[1][0].last)).map(([k, list]) => html`<details class="group" open><summary>${k} <span class="count">${list.length}</span>${list.some((r) => laneOfRow(r) === 'needs') ? html` <span class="pill wait">needs you</span>` : ''}${list.some((r) => laneOfRow(r) === 'working') ? html` <span class="pill busy">working</span>` : ''}</summary>${(() => { const p = pageOf(`grp-${k}`, list, 12); return html`<div class="cards">${p.items.map(workCard)}</div>${p.pager}`; })()}</details>`);
}
