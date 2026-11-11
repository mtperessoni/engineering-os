// The flow board of Work and of a project's page (plan 032): each project's source of truth says what its tasks are, its
// work says what happened, and the column says where each one is in the order of the work. The rules are shared/stages.mjs
// flowColumn and shared/tasks.mjs; the state chip of each card is still plan 028's.
import { plural } from '../../../shared/format.mjs';
import { FLOW_COLUMNS, SECTION_OF, flowColumn } from '../../../shared/stages.mjs';
import { flowItems, mismatchOf, statusWord, tasksOf } from '../../../shared/tasks.mjs';
import { ms } from '../../../shared/time.mjs';
import { FLOW_WORDS, SOURCE_WORDS, WORK_STATE_WORDS } from '../../../shared/vocab.mjs';
import { trackerState } from '../api.js';
import { ago } from '../clock.js';
import { projName, rowRepos } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { href, link, pageOf, reveal } from './parts.js';
import { postJson } from './reply.js';
import { safeUrl } from './stage.js';
import { resolvedFold, taskBoard, taskCard } from './taskboard.js';
import { filterBar, passItem, passRow } from './taskfilters.js';
import { ownerBar, ownerChip, ownerKeeps, ownerOfItem, ownerOfRow } from './ownership.js';
import { rowResolved, wantedRows } from './tasklist.js';

const NEEDS_YOU = new Set(['problem', 'asks', 'pr_feedback', 'review']);
const NO_SOURCE = 'No source of truth bound: this board shows only what sessions worked on.';
const READING_MS = 8000;

/** Where a project's tasks come from, how fresh, or what is missing. */
function sourceText(p) {
  // Which company's source, with which keys (owner, 2026-11-11): each project its own; a key's value never reaches the page.
  const word = [SOURCE_WORDS[p.source] ?? p.source, p.where, p.keys?.length ? `${p.keys.length > 1 ? 'keys' : 'key'} ${p.keys.join(', ')}` : ''].filter(Boolean).join(' · ');
  const fresh = p.synced ? ` · updated ${ago(p.synced)}` : '';
  if (p.state === 'ok') return `${word} · ${plural(p.tasks.length, 'task')}${fresh}`;
  // Plan 044: the configuration detail ("project.yaml egress …") is the tooltip's and the steps'; the line says it in words.
  if (p.state === 'not_connected') return `${word} · ${p.error === 'not read yet' ? 'not read yet' : 'not connected'}`;
  return `${word} · out of date${fresh}: ${String(p.error ?? 'the last read failed')}`;
}

function sourceLine(joined, { project, withProject }) {
  const bound = joined.filter((p) => p.source);
  if (!bound.length) return project ? html`<div class="fsource">${NO_SOURCE}</div>` : '';
  const trackers = bound.some((p) => p.source !== 'plans');
  const reading = trackers && (S.trackerReading || trackerState.held()?.running);
  return html`<div class="fsource">${bound.map((p) => html`<span class="fsource-i ${p.state}"${p.error ? html` title="${p.error}"` : ''}>${withProject ? html`<b>${projName(p.project)}</b> ` : ''}${sourceText(p)}</span>`)}${
    trackers ? html`<button class="chip" data-tracker-refresh${reading ? html` disabled` : ''} title="Reads the tasks from the tracker again">${reading ? 'Reading…' : 'Refresh'}</button>` : ''}</div>`;
}

/** The Refresh button: the list arrives with the next snapshot, so the button only says it is on its way. */
export async function trackerRefresh({ post = postJson, redraw = () => {} } = {}) {
  S.trackerReading = true;
  redraw();
  try { await post('/api/tracker/refresh', {}); } catch { /* the source line keeps saying what the file says */ }
  const done = setTimeout(() => { S.trackerReading = false; redraw(); }, READING_MS);
  done.unref?.(); // in a test's Node process; a browser's timer is a number
}

/** A task nobody started: what its source says of it, and nothing of work that does not exist. Its play, or a drag
 *  into In progress, opens the start dialog (owner, 2026-11-11). */
function pendingCard(i, { withProject }) {
  const t = i.task;
  const url = safeUrl(t.url);
  const key = `${i.project}|${t.id}`;
  const facts = [t.priority, t.type, t.due ? `due ${t.due}` : '', t.version].filter(Boolean);
  const drag = i.column === 'pending' ? html` draggable="true" data-drag-task="${key}" title="Drag into In progress to start it"` : '';
  return html`<article class="wcard fpending"${drag}>
    <div class="wcard-head"><button class="fplay" data-task-start="${key}" aria-label="Start work on ${t.id}" title="Start work: pick a playbook, its folder and a prompt">▶</button><span class="count mono">${t.id}</span>${t.status ? html`<span class="ftag" title="${t.status}">${statusWord(i.source, t.status)}</span>` : ''}${withProject ? html`<span class="wcard-project">${projName(i.project)}</span>` : ''}${i.owner ? ownerChip(i.owner, i.row) : ''}</div>
    <div class="t">${link(href.ticket(i.project, t.id), t.title ?? t.id)}</div>
    ${facts.length ? html`<div class="f">${facts.map((x) => html`<span>${x}</span>`)}</div>` : ''}
    ${i.link === 'probable' ? html`<div class="s">A session only mentioned it.</div>` : ''}
    <div class="f"><span class="frepos">no repository yet</span>${url ? html`<a class="push-right" href="${url}" target="_blank" rel="noopener noreferrer">Open in ${SOURCE_WORDS[i.source] ?? i.source}</a>` : ''}</div>
  </article>`;
}

function itemCard(i, opts) {
  if (!i.row || (i.column === 'pending' && i.task)) return pendingCard(i, opts); // its source's facts: no work to tell
  return taskCard(i.row, { withProject: opts.withProject, flow: {
    status: statusWord(i.source, i.task?.status ?? i.row.tracker_status), statusFull: i.task?.status ?? i.row.tracker_status, source: i.source, mismatch: mismatchOf(i), outside: i.outside, repos: rowRepos(i.row), probable: i.probable, title: i.task?.title, owner: i.owner,
  } });
}

/** What needs the owner first, then by when it entered this stage: a card moves when the work moves, not while it is read. */
const since = (i) => ms(i.row?.stage?.since) || ms(i.row?.last) || 0;
const inFlowOrder = (a, b) => (NEEDS_YOU.has(b.row?.work_state) - NEEDS_YOU.has(a.row?.work_state))
  || since(b) - since(a)
  || (a.source === 'plans' && b.source === 'plans' ? String(b.task?.id).localeCompare(String(a.task?.id), undefined, { numeric: true }) : 0);

/** The steps that connect a project's tracker, what is done ticked (shared/connect.mjs). */
function connectGuide(p) {
  if (!p.steps?.length) return '';
  return html`<ol class="fsteps" aria-label="To connect it">${p.steps.map((s) => html`<li class="${s.done ? 'done' : ''}"><span aria-hidden="true">${s.done ? '✓' : '○'}</span> ${s.text}${s.done ? html`<span class="sr-only"> (done)</span>` : ''}</li>`)}</ol>`;
}

/** What Pending says of a source it cannot list: never an empty column that reads as nothing to do. */
function unread(joined, { project, withProject }) {
  const lines = joined.filter((p) => p.state === 'not_connected' || p.state === 'failed').map((p) => html`<div class="fghost"${p.error ? html` title="${p.error}"` : ''}>${withProject ? html`<b>${projName(p.project)}</b> ` : ''}${sourceText(p)}.${p.tasks.length ? '' : ' Tasks nobody started cannot show until it is read.'}${connectGuide(p)}</div>`);
  if (project && !joined.some((p) => p.source)) lines.push(html`<div class="fghost">${NO_SOURCE}</div>`);
  return lines;
}

function column(key, n, items, sub, body = '', after = '', opts = {}) {
  const [title] = FLOW_WORDS[key];
  const p = pageOf(`flow-${key}`, items, 8);
  // In progress takes a pending card dropped on it: main.js opens the start dialog for it.
  return html`<div class="fcol"${key === 'doing' ? html` data-drop="doing"` : ''}><div class="fcol-head"><span class="fcol-n ${key}" aria-hidden="true">${n}</span><div><div class="fcol-t">${title} <span class="count">${items.length}</span></div><div class="fcol-s">${sub}</div></div></div>${
    body}${p.items.map((i) => itemCard(i, opts))}${p.pager}${after}</div>`;
}

/** The cards the flow board shows, before paging: one place, so a count beside the board counts the same cards. */
function flowItemsOf(rows, { project = null } = {}) {
  const scope = new Set(rows);
  const all = S.snap.subjects.filter((r) => !r.alias_of);
  const joined = tasksOf(S.snap).filter((p) => !project || p.project === project);
  // "Recent only" and History fold quiet work, never what its source still lists as open: that stays however old its work is.
  const open = new Set(joined.flatMap((p) => p.tasks.filter((t) => t.category !== 'done').flatMap((t) => t.rows)));
  const wanted = [...new Set([...wantedRows(all), ...wantedRows(all, { withOlder: true }).filter((r) => open.has(r))])];
  const q = S.q.toLowerCase();
  // "Recent only" speaks of work: a task nobody started is the queue, and stays.
  const keepTask = (t) => (!S.repo || S.repo === 'all') && (!q || `${t.id} ${t.title ?? ''}`.toLowerCase().includes(q));
  // Each project's filters narrow its own cards only (shared/filters.mjs itemPasses).
  const listed = flowItems(joined, wanted.filter((r) => !rowResolved(r)), { inScope: (r) => scope.has(r), keepTask }).filter((i) => passItem(i, joined));
  // Whose work each card is (plan 043): the Responsible and Role group counts every card the project filters keep.
  for (const i of listed) i.owner = ownerOfItem(S.snap, i);
  const items = listed.filter((i) => ownerKeeps(i.owner)).sort(inFlowOrder);
  return { scope, joined, wanted, listed, items };
}

/** How many cards the board shows in progress (plan 044): the In progress column grouped by flow, the active tasks grouped
 *  by state; Work's heading states this number, so it never disagrees with the column under it. */
export function inProgressCount(rows, opts = {}) {
  if (S.group === 'flow') return flowItemsOf(rows, opts).items.filter((i) => i.column === 'doing').length;
  const joined = tasksOf(S.snap).filter((p) => !opts.project || p.project === opts.project);
  const kept = rows.filter((r) => passRow(r, joined) && ownerKeeps(ownerOfRow(S.snap, r)));
  return wantedRows(kept).filter((r) => SECTION_OF[r.work_state] === 'active' && !rowResolved(r)).length;
}

export function flowBoard(rows, { withProject = false, project = null } = {}) {
  const { scope, joined, wanted, listed, items } = flowItemsOf(rows, { project });
  const opts = { withProject, project };
  const of = (key) => items.filter((i) => i.column === key);
  const silent = (i) => i.source === 'plans' && i.task && !i.task.status && !i.row;
  const nostatus = of('pending').filter(silent);
  const fold = nostatus.length ? html`<div class="ffold">${reveal('flow-nostatus', `${plural(nostatus.length, 'plan')} with no status line`)}${shown('flow-nostatus') ? nostatus.map((i) => pendingCard(i, opts)) : ''}</div>` : '';
  const older = rows.filter((r) => !wanted.includes(r) && flowColumn({ stage: r.stage, outcome: r.outcome }).column === 'done').length;
  const words = {
    pending: FLOW_WORDS.pending[1],
    doing: `${FLOW_WORDS.doing[1]}${of('doing').some((i) => i.row?.work_state === 'unconcluded') ? ` · ${of('doing').filter((i) => i.row?.work_state === 'unconcluded').length} with ${WORK_STATE_WORDS.unconcluded[2]}` : ''}`,
    review: FLOW_WORDS.review[1],
    done: `${FLOW_WORDS.done[1]}${older ? ` · ${older} older under History` : ''}`,
  };
  const cols = FLOW_COLUMNS.map((key, n) => (key === 'pending'
    ? column(key, n + 1, of(key).filter((i) => !silent(i)), words[key], unread(joined, opts), fold, opts)
    : column(key, n + 1, of(key), words[key], '', '', opts)));
  const resolved = wanted.filter((r) => scope.has(r) && rowResolved(r));
  return html`${sourceLine(joined, opts)}${filterBar(joined, { withProject })}${ownerBar(listed.map((i) => i.owner))}<div class="fboard">${cols}</div>${resolvedFold(resolved, { withProject })}`;
}

/** The board the "Group by" control chose. */
export function board(rows, opts = {}) {
  if (S.group === 'flow') return flowBoard(rows, opts);
  // Grouped by state, the same filters: a row stays by the task its project's source lists for it.
  const joined = tasksOf(S.snap).filter((p) => !opts.project || p.project === opts.project);
  const kept = rows.filter((r) => passRow(r, joined));
  return html`${filterBar(joined, { withProject: opts.withProject })}${ownerBar(kept.map((r) => ownerOfRow(S.snap, r)))}${taskBoard(kept.filter((r) => ownerKeeps(ownerOfRow(S.snap, r))), opts)}`;
}
