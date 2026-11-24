// The board of Work and of a project's page (plan 028, owner 2026-11-08): one card per task, in columns that say what it
// asks of the operator. The rules are shared/stages.mjs workState and ui/tasklist.js; this file draws them.
import { cut, plural, quietFor, tok } from '../../../shared/format.mjs';
import { SECTION_OF, WORK_STATES } from '../../../shared/stages.mjs';
import { BADGE_WORDS, SOURCE_WORDS, STAGE_WORDS, WORK_STATE_WORDS } from '../../../shared/vocab.mjs';
import { ago } from '../clock.js';
import { newestRun, pbName, projName, sessionsOnTask, subjectTitle, taskRuns, taskTotals } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { ownerChip, ownerOfRow } from './ownership.js';
import { linkChip } from './linking.js';
import { criteriaBar } from './answers.js';
import { startButton } from './launch.js';
import { resolveButton } from './orchestrate.js';
import { empty, href, link, pageOf, reveal } from './parts.js';
import { miniSteps } from './runs.js';
import { sessionChip } from './sessions.js';
import { holderPill, nextLine, stageStepper } from './stage.js';
import { miniTrack, returnsWord, stationName } from './track.js';
import { byUrgency, movedOf, prFact, rowResolved, saysOf, wantedRows } from './tasklist.js';
import { topicKeyOfRow } from '../../../shared/topics.mjs';
import { lifted, rowRun, runBlock, runClass } from './runline.js';

/** The columns: [key, title, colour, states]. */
const COLUMNS = [
  ['problem', 'Problem', 'var(--critical)', ['problem']],
  ['needs', 'Needs you', 'var(--warning)', ['asks', 'pr_feedback', 'review']],
  ['working', 'Working', 'var(--accent)', ['working', 'process']],
  ['prwait', 'PR waiting', 'var(--s5)', ['pr_waiting']],
  ['open', 'Left open', 'var(--s4)', ['pending', 'unconcluded']],
  ['done', 'Done', 'var(--good)', ['done']],
];
const EDGE = { problem: 'problem', asks: 'needs', pr_feedback: 'needs', review: 'needs', working: 'working', process: 'working', pr_waiting: 'prwait', pending: 'open', unconcluded: 'open', done: 'finished' };

/** What is wrong with a task, in words: the most severe three, and how many more on its page (plan 029). */
function problemList(row) {
  const list = row.problems ?? [];
  if (!list.length) return '';
  const rest = list.length - 3;
  return html`<ul class="wcard-problems">${list.slice(0, 3).map((p) => html`<li class="${p.blocking ? 'bad' : ''}">${cut(p.text, 140)}</li>`)}${rest > 0 ? html`<li>${link(href.ticket(row.project, row.subject), `${rest} more`)}</li>` : ''}</ul>`;
}

/** The stage's dots and name, and, while the task is in progress, whose move it is; the move when it is the owner's. */
function stageRow(st, active) {
  if (!st) return '';
  return html`<div class="stg-row">${stageStepper(st, { mini: true })}<span class="stg-name">${STAGE_WORDS[st.stage]?.[0] ?? ''}</span>${
    !active || st.holder === 'nobody' ? '' : holderPill(st)}</div>${active && st.holder === 'you' ? nextLine(st) : ''}`;
}

/** Its delivery pipeline on a card (plan 037): the seven dots, the station, who holds it while active, its returns. */
function deliveryRow(row, active, { holder = true } = {}) {
  const d = row.delivery;
  if (!d) return holder ? stageRow(row.stage, active) : '';
  const st = { ...row.stage, holder: d.holder, next: d.next };
  return html`<div class="stg-row">${miniTrack(d)}<span class="stg-name">${stationName(d.at)}</span>${
    !holder || !active || !d.holder || d.holder === 'nobody' ? '' : holderPill(st)}${d.returned ? html`<span class="dtag rw sm${d.open ? ' open' : ''}" title="${returnsWord(d)}">↺ ${d.returned}</span>` : ''}</div>${
    holder && active && d.holder === 'you' ? nextLine(st) : ''}`;
}

/** What the flow board adds to a card (plan 032): the source's status beside the state, a status that disagrees with the
 *  evidence as a sentence, work its source does not list, and its subtasks; its repositories are tags in its head. */
const flowTag = (flow) => (flow?.status ? html`<span class="ftag" title="${SOURCE_WORDS[flow.source] ?? 'Its source'} says: ${flow.statusFull ?? flow.status}">${flow.source && flow.source !== 'plans' ? html`<span class="ftag-src">${SOURCE_WORDS[flow.source] ?? flow.source}</span> ` : ''}${flow.status}</span>` : '');
/** The card's key, in every mode (plan 047 D10): a ticket's or a plan's own, a PR's number; none for other work. */
export const cardKey = (row) => (row.kind === 'ticket' || row.kind === 'plan' ? row.subject : row.kind === 'pr' ? `PR #${/-(\d+)$/.exec(row.subject)?.[1] ?? row.subject}` : null);
/** A story's subtasks on its card (plan 048 D5): each the owner's open one with its status, and how many more its tracker
 *  names that the owner's list lacks (someone else's, or finished). */
export function subtasksLine(subs, others = null) {
  if (!subs?.length) return '';
  return html`<div class="wcard-subs"><span class="wcard-subs-h">${plural(subs.length, 'subtask')}</span>${subs.map((s) => html`<span class="wcard-sub ${s.category}" title="${s.title ?? s.id}"><b>${s.id}</b> ${s.status ?? ''}</span>`)}${
    others ? html`<span class="wcard-sub-more">${others} more not on your list</span>` : ''}</div>`;
}

function flowLines(flow) {
  if (!flow) return '';
  const m = flow.mismatch;
  const source = SOURCE_WORDS[flow.source] ?? 'its source';
  const badge = (b) => (b.kind === 'merged'
    ? html`<p class="wcard-says">${BADGE_WORDS.merged(b, SOURCE_WORDS[b.source] ?? 'its tracker')}.</p>`
    : html`<span class="fbadge ${b.kind}">${BADGE_WORDS[b.kind](b, source, quietFor(b.hours))}</span>`);
  const badges = flow.badges ?? [];
  return html`${m ? html`<p class="wcard-says">${SOURCE_WORDS[m.source] ?? m.source} says “${m.status}”, but PR #${m.pr} is open.</p>` : ''}${badges.filter((b) => b.kind === 'merged').map(badge)}${
    badges.some((b) => b.kind !== 'merged') ? html`<div class="fbadges">${badges.filter((b) => b.kind !== 'merged').map(badge)}</div>` : ''}${
    flow.probable ? html`<div class="wcard-outside">Probable: a session opened a pull request, with no record from the code host.</div>` : ''}${
    flow.outside ? html`<div class="wcard-outside">${flow.source && flow.source !== 'plans' ? `Not on your list in ${source}.` : `Not listed in ${source}.`}</div>` : ''}${subtasksLine(flow.subtasks, flow.others)}`;
}
/** The repositories a task touched, as small tags in its head (owner, 2026-11-11); none recorded, no tag. */
const repoTags = (flow) => (flow?.repos ?? []).map((r) => (r.how === 'probable'
  ? html`<span class="wrepo probable" title="Repository: ${r.name} (probable)">${r.name}</span>`
  : html`<span class="wrepo" title="Repository: ${r.name}">${r.name}</span>`));
/** A tooltip with the whole text, for a line the card cuts short. */
const fullTitle = (text) => (text ? html` title="${text}"` : '');

/** A task's card. withProject: the board spans projects. flow: on the flow board, where the column already says the stage. */
export function taskCard(row, { resolved = false, withProject = false, flow = null } = {}) {
  const state = WORK_STATES.includes(row.work_state) ? row.work_state : 'unconcluded';
  const [c, icon, word, help] = WORK_STATE_WORDS[state];
  const runs = taskRuns(row);
  const run = newestRun(runs);
  const activities = [...new Set(runs.map((r) => pbName(r.playbook)).filter(Boolean))].join(', ');
  const open = sessionsOnTask(row).filter((x) => x.live && !x.closed).length;
  const t = taskTotals(row);
  const pr = prFact(row);
  const title = row.title ?? flow?.title ?? subjectTitle(row);
  const says = saysOf(row) ?? '';
  const rs = rowRun(row); // plan 063 S6: worked on now: its ring, its status line, where it runs
  return html`<article class="wcard ${EDGE[state] ?? ''}${flow?.probable ? ' fprob' : ''}${runClass(rs)}">
    <div class="wcard-head">${cardKey(row) ? html`<span class="wkey">${cardKey(row)}</span>` : ''}<span class="ostate ${c}" role="img" aria-label="${word}" title="${help}"><span aria-hidden="true">${icon}</span></span><span class="ostate-word ${c}">${word}</span>${repoTags(flow)}${withProject && !flow?.repos?.some((r) => r.name === projName(row.project)) ? html`<span class="wcard-project">${projName(row.project)}</span>` : ''}${flowTag(flow)}${ownerChip(flow?.owner ?? ownerOfRow(S.snap, row), row)}</div>
    <div class="t"${fullTitle(title)}>${link(href.ticket(row.project, row.subject), title)}${!cardKey(row) && (row.title || flow?.title) ? html` <span class="count tech">${row.subject}</span>` : ''}</div>
    ${runBlock(rs, { project: row.project, subject: row.subject })}
    <div class="s"${fullTitle(says)}>${cut(says, 200)}</div>
    ${flowLines(flow)}
    ${problemList(row)}
    ${flow ? html`${deliveryRow(row, false, { holder: false })}${SECTION_OF[state] === 'active' && row.stage?.holder === 'you' ? nextLine(row.stage) : ''}` : deliveryRow(row, SECTION_OF[state] === 'active')}
    ${pr ? html`<div class="wcard-pr">${pr}</div>` : ''}
    ${flow ? criteriaBar(row) : ''}
    ${run && !run.legacy ? miniSteps(run) : ''}
    ${sessionChip(row, sessionsOnTask(row))}
    <div class="f">${open ? html`<span class="badge live">${open} open</span>` : ''}${movedOf(row) ? html`<span>${ago(movedOf(row))}</span>` : ''}<span>${tok(t.tokens)} ${
      t.split ? 'new tokens' : 'tokens'}</span><span>${plural(t.sessions, 'session')}</span>${t.commits ? html`<span>${plural(t.commits, 'commit')}</span>` : ''}${
        activities ? html`<span>${activities}</span>` : ''}${flow ? '' : linkChip(row)}<span class="push-right">${startButton(row, { open, cwd: sessionsOnTask(row).find((x) => x.cwd)?.cwd })}${resolveButton(topicKeyOfRow(row), resolved)}</span></div>
  </article>`;
}

const cardsOf = (key, rows, size, opts) => {
  // Plan 063 S6: a card worked on now leads its column; it moves when a run starts or ends, never while it is read.
  const p = pageOf(key, [...rows].sort((a, b) => lifted(rowRun(b)) - lifted(rowRun(a)) || byUrgency(a, b)), size);
  return html`${p.items.map((r) => taskCard(r, opts))}${p.pager}`;
};

/** What the operator resolved, folded, until a session works on it again. */
export function resolvedFold(rows, opts) {
  if (!rows.length) return '';
  const key = 'work-resolved';
  return html`<section class="tsection" id="${key}"><div class="section-title"><h2>Resolved <span class="count">${rows.length}</span></h2><span class="hint">until a session works on them again</span><div class="right">${
    reveal(key, `${rows.length} resolved`)}</div></div>${shown(key) ? html`<div class="cards">${cardsOf(key, rows, 12, { ...opts, resolved: true })}</div>` : ''}</section>`;
}

/** The tasks under the tracker's parent, as cards; a Core plan under its own heading, the rest last. A parent is its key
 *  in its project: two with one title stay apart. */
function byFeature(rows, opts) {
  const NONE = 'No feature';
  const groupOf = (r) => (r.parent?.title ? [`${r.project}/${r.parent.key ?? r.parent.title}`, r.parent.title] : r.kind === 'plan' ? ['plans', 'Core plans'] : [NONE, NONE]);
  const groups = new Map();
  for (const r of rows) { const [k, title] = groupOf(r); if (!groups.has(k)) groups.set(k, { title, list: [] }); groups.get(k).list.push(r); }
  const order = [...groups.keys()].sort((a, b) => (a === NONE) - (b === NONE));
  if (!order.length) return empty('No work matches.');
  return order.map((k) => html`<section class="tsection"><div class="section-title"><h2>${groups.get(k).title} <span class="count">${groups.get(k).list.length}</span></h2></div><div class="cards">${cardsOf(`board-f-${k}`, groups.get(k).list, 12, opts)}</div></section>`);
}

/** The board of the given subject rows. Under a resolve mark a task leaves it until it moves again. */
export function taskBoard(rows, { withProject = false } = {}) {
  const opts = { withProject };
  const wanted = wantedRows(rows);
  const live = wanted.filter((r) => !rowResolved(r));
  const after = resolvedFold(wanted.filter(rowResolved), opts);
  if (S.group === 'feature') return html`${byFeature(live, opts)}${after}`;
  return html`<div class="board">${COLUMNS.map(([key, title, colour, states]) => {
    const list = live.filter((r) => states.includes(WORK_STATES.includes(r.work_state) ? r.work_state : 'unconcluded'));
    return html`<div class="col"><div class="col-head"><span class="dot" style="background:${colour}"></span>${title}<span class="count">${list.length}</span></div>${
      list.length ? cardsOf(`board-${key}`, list, 8, opts) : html`<div class="empty">Nothing here</div>`}</div>`;
  })}</div>${after}`;
}
