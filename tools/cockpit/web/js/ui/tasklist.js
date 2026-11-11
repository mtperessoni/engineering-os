// What a task says to the operator (plan 028): its sentence, its PR, its last move, its resolve mark, the filters of the
// board (ui/taskboard.js), and one line from plain values. The rules are shared/stages.mjs workState, the words shared/vocab.mjs.
import { isResolved } from '../../../shared/orchestrate.mjs';
import { BOARD, settled } from '../../../shared/settle.mjs';
import { SECTION_OF, WORK_STATES, movedOf } from '../../../shared/stages.mjs';
import { ms } from '../../../shared/time.mjs';
import { limitsOf, topicKeyOfRow } from '../../../shared/topics.mjs';
import { NEXT_WORDS, PR_WORDS } from '../../../shared/vocab.mjs';
import { projName, rowRepos, rowSays, sesName, sessionAsks, sessionState, sessionsOnTask, subjectTitle, taskRuns, waitsForYou } from '../derive.js';
import { html } from '../html.js';
import { S } from '../state.js';
import { link } from './parts.js';
import { nextText } from './stage.js';
import { recentChip } from './work.js';
import { MINE } from '../../../shared/ownership.mjs';
import { tasksOf } from '../../../shared/tasks.mjs';
import { ownerAlert, ownerBar, ownerSelection } from './ownership.js';
import { linkAlert } from './linking.js';
import { filterBar, picksCount } from './taskfilters.js';

/** One line from plain values, with no snapshot lookup (plan 027 draws its tasks with it). word: [css class, icon,
 *  label, help]; key: the tracker's key beside the title; facts: strings or markup, empty ones dropped; side: its action. */
export function taskLine({ word, title, href: to = '', key = '', says = '', facts = [], side = '' }) {
  const [c, icon, label, help] = word;
  return html`<div class="oline tline ${c}">
    <span class="ostate ${c}" role="img" aria-label="${label}" title="${help}"><span aria-hidden="true">${icon}</span></span>
    <div class="oline-main"><div class="oline-title">${to ? link(to, title) : title}${key ? html` <span class="count mono">${key}</span>` : ''}</div>
      ${says ? html`<div class="oline-says">${says}</div>` : ''}
      <div class="oline-meta"><div class="oline-facts"><span class="ostate-word ${c}">${label}</span>${facts.filter(Boolean).map((x) => html`<span>${x}</span>`)}</div></div></div>
    ${side ? html`<div class="oline-act">${side}</div>` : ''}
  </div>`;
}

/** One sentence: what the operator has to do, or what is happening. */
export function saysOf(row) {
  const ss = sessionsOnTask(row);
  const pr = row.stage?.pr;
  const state = row.work_state;
  if (state === 'problem') { // its problems list under this sentence: a question of its session must not hide behind them
    const asking = ss.find((x) => x.live && sessionState(x) === 'idle' && waitsForYou(x));
    return asking ? `${sesName(asking)}: ${sessionAsks(asking, 160)}` : NEXT_WORDS.fix_problem;
  }
  if (state === 'process') {
    const on = ss.find((x) => x.live && x.background?.length);
    return on ? `${sesName(on)}: ${sessionAsks(on, 160)}` : nextText(row.stage);
  }
  if (state === 'unconcluded') {
    const idle = ss.find((x) => x.live && sessionState(x) !== 'busy' && !x.closed && sessionAsks(x, 160));
    return idle ? `${sesName(idle)}: ${sessionAsks(idle, 160)}` : `It never said whether it finished. ${rowSays(row)}`;
  }
  if (state === 'asks') {
    const gate = taskRuns(row).filter((r) => r.waiting).at(-1)?.waiting;
    const asking = ss.find((x) => x.live && sessionState(x) === 'idle' && waitsForYou(x));
    return gate ? `Its run waits at ${gate.gate ?? 'a gate'}: ${gate.ask?.question ?? gate.sheet_title ?? 'your answer'}` : asking ? `${sesName(asking)}: ${sessionAsks(asking, 160)}` : nextText(row.stage);
  }
  if (state === 'review') {
    const idle = ss.find((x) => x.live && sessionState(x) === 'idle' && sessionAsks(x, 160));
    return idle ? `${sesName(idle)}: ${sessionAsks(idle, 160)}` : nextText(row.stage);
  }
  if (state === 'pr_feedback' || state === 'pr_waiting') { // plan 041: what its PR asks, or what it waits on
    if (state === 'pr_waiting' && row.stage?.stage === 'closed' && pr) return `Marked closed, but PR #${pr.number} is still open.`;
    return nextText(row.stage) || rowSays(row);
  }
  if (state === 'working') {
    if (row.stage?.stage === 'closed' && pr) return `Marked closed, but PR #${pr.number} is still open.`;
    return row.stage?.holder === 'agent' ? rowSays(row) : nextText(row.stage) || rowSays(row);
  }
  const left = row.outcome?.left ?? ss.find((x) => x.conclusion?.left)?.conclusion.left;
  return left && state !== 'done' ? `Left: ${left}` : rowSays(row);
}

/** The PR that speaks for the task, with its CI and review while it is open; how many more it has. */
export function prFact(row) {
  const pr = row.stage?.pr;
  if (!pr) return '';
  const live = pr.state === 'open' || pr.state === 'draft';
  const words = [`PR #${pr.number} ${PR_WORDS[pr.state]?.[1] ?? pr.state}`];
  if (live && pr.ci && pr.ci !== 'none') words.push(PR_WORDS[pr.ci]?.[1]);
  if (live && pr.review && pr.review !== 'none') words.push(PR_WORDS[pr.review]?.[1]);
  const more = (row.remote?.prs?.length ?? 1) - 1;
  return `${words.filter(Boolean).join(', ')}${more > 0 ? ` (+${more})` : ''}`;
}

// When something really happened on the task: one rule, in shared/stages.mjs (plan 044: Now's moves read it too).
export { movedOf };

/** The operator's resolve mark holds: nothing moved on the task since. Ad hoc rows share one mark, each by its own moves. */
export const rowResolved = (r) => isResolved(S.resolved, topicKeyOfRow(r), ms(movedOf(r)) || 0);

/** Most urgent first, then the latest move. */
export const byUrgency = (a, b) => (WORK_STATES.indexOf(a.work_state) - WORK_STATES.indexOf(b.work_state)) || (ms(movedOf(b)) || 0) - (ms(movedOf(a)) || 0);

/** The filters left off their default (plan 047 D5): the Filters button's count. Recent only is on by default. */
export function filtersOn(project = null) {
  const scope = project ?? (S.project === 'all' ? null : S.project);
  const joined = tasksOf(S.snap).filter((p) => !scope || p.project === scope);
  const owners = ownerSelection();
  return (S.repo && S.repo !== 'all' ? 1 : 0) + (S.adhoc ? 1 : 0) + (S.older ? 1 : 0) + (S.recent ? 0 : 1) + (S.view === 'sessions' && S.group === 'feature' ? 1 : 0)
    + owners.who.length + owners.role.length + picksCount(joined);
}

/** Work's one row of controls (plan 047 D5): the view, the project, the name, Mine, and the Filters button. */
export function listControls(withProject = true, project = null) {
  const projects = [...new Set(S.snap.subjects.map((r) => r.project))].sort();
  const view = (v, l, tip) => html`<button class="${(S.view === 'sessions') === (v === 'sessions') ? 'on' : ''}" data-view="${v}" aria-pressed="${(S.view === 'sessions') === (v === 'sessions') ? 'true' : 'false'}" title="${tip}">${l}</button>`;
  const n = filtersOn(project);
  const mine = MINE.every((k) => ownerSelection().who.includes(k)) && ownerSelection().who.length === MINE.length;
  return html`<div class="filters wctl"><div class="seg wview" role="group" aria-label="View">${view('tickets', 'Tickets', 'Each task as its source lists it, with what the sessions say of it')}${view('sessions', 'Sessions', 'Every topic the sessions worked on, by its state')}</div>
    ${withProject ? html`<select id="f-project" aria-label="Project"><option value="all">All projects</option>${
      projects.map((p) => html`<option value="${p}"${S.project === p ? ' selected' : ''}>${projName(p)}</option>`)}</select>` : ''}
    <input id="f-q" placeholder="Filter by name" value="${S.q}" aria-label="Filter">
    <button class="chip${mine ? ' on' : ''}" data-owner-mine="1" aria-pressed="${mine ? 'true' : 'false'}" title="You and Local: what the source says is yours, and what no source can tell">Mine</button>
    <button class="chip${n ? ' on' : ''}" data-filters="1" aria-expanded="${S.filtersOpen ? 'true' : 'false'}" title="Repository, history, whose work and the tracker's own fields">⚲ Filters${n ? ` (${n})` : ''}</button>${
      n ? html`<button class="chip ghost" data-filters-clear="1">Clear filters</button>` : ''}</div>${ownerAlert()}${linkAlert()}`;
}

/** The Filters panel (D5), under the row when open: what to show, the Sessions view's grouping, whose work, and each
 *  project's tracker fields. owners: those of the cards on screen, for the counts. */
export function filterPanel(joined, owners, { withProject = false, project = null } = {}) {
  if (!S.filtersOpen) return '';
  const seg = (v, l) => html`<button class="${S.group === v || (v === 'status' && S.group !== 'feature') ? 'on' : ''}" data-group="${v}">${l}</button>`;
  // The repositories of what the page shows (plan 027 D8). A filter left on stays in the list, so it can be taken off.
  const scope = project ?? (S.project === 'all' ? null : S.project);
  const names = [...new Set(S.snap.projects.filter((p) => !scope || p.id === scope).flatMap((p) => (p.repos ?? []).map((r) => r.name)))];
  if (S.repo && S.repo !== 'all' && !names.includes(S.repo)) names.push(S.repo);
  return html`<div class="fpanel" role="region" aria-label="Filters"><div class="filters"><span class="tflabel">Show</span>${recentChip()}
    <button class="chip${S.adhoc ? ' on' : ''}" data-toggle="adhoc">${S.adhoc ? '✓ ' : ''}Ad hoc work</button>
    <button class="chip${S.older ? ' on' : ''}" data-history title="Tasks quiet for ${S.snap.limits?.horizonDays ?? BOARD.horizonDays} days or more, done ones for ${S.snap.limits?.doneDays ?? BOARD.doneDays}${
      S.recent && !S.older ? '; turns Recent only off to show them' : ''}">${S.older ? '✓ ' : ''}History</button>
    ${names.length > 1 ? html`<select id="f-repo" aria-label="Repository"><option value="all">All repositories</option>${
      names.map((x) => html`<option value="${x}"${S.repo === x ? ' selected' : ''}>${x}</option>`)}</select>` : ''}
    ${S.view === 'sessions' ? html`<span class="tflabel">Group by</span><div class="seg" role="group" aria-label="Group by">${seg('status', 'State')}${seg('feature', 'Feature')}</div>` : ''}</div>
    ${ownerBar(owners)}${filterBar(joined, { withProject, inline: true })}</div>`;
}

/** The rows the filters keep. "Recent only" (owner, 2026-11-08) keeps what really moved within recentHours, whatever its
 *  state, so its window and not the column decides what is history; ad hoc work shows on request, unless it is in
 *  progress. History shows what has left the board (shared/settle.mjs, owner 2026-11-11): quiet for horizonDays, done
 *  and quiet for doneDays; an agent at work and an open PR never leave. */
export function wantedRows(rows, { withOlder = false } = {}) {
  const q = S.q.toLowerCase();
  const now = Date.now();
  const inProgress = (r) => SECTION_OF[r.work_state] === 'active';
  const from = S.recent ? now - limitsOf(S.snap).recentHours * 3600000 : null;
  const cut = { now, horizonDays: S.snap.limits?.horizonDays, doneDays: S.snap.limits?.doneDays };
  return rows.filter((r) => !r.alias_of
    && (!S.repo || S.repo === 'all' || rowRepos(r).some((x) => x.name === S.repo))
    && (withOlder || from == null || (ms(movedOf(r)) || 0) >= from)
    && (!q || subjectTitle(r).toLowerCase().includes(q) || [r.subject, ...(r.aliases ?? [])].some((x) => x.toLowerCase().includes(q)))
    && (inProgress(r) || S.adhoc || S.details || r.kind !== 'adhoc')
    && (withOlder || S.older || !settled({ workState: r.work_state, pr: r.stage?.pr, moved: movedOf(r), since: r.stage?.since }, cut)));
}
