// Work's two views, on Work and a project's page (plan 047). Tickets: each project's source of truth says what its tasks
// are (plan 032), its work says what happened, and the column is the source's own category. Sessions: the board grouped by
// state, as before (taskboard.js). The rules are shared/stages.mjs flowColumn and shared/tasks.mjs; the state chip of each
// card is still plan 028's.
import { plural } from '../../../shared/format.mjs';
import { SECTION_OF, flowColumn } from '../../../shared/stages.mjs';
import { BOARD } from '../../../shared/settle.mjs';
import { TASK_KEY, badgesOf, flowItems, laneOf, lastActivityOf, mismatchOf, statusWord, tasksOf } from '../../../shared/tasks.mjs';
import { ms } from '../../../shared/time.mjs';
import { LANE_WORDS, SOURCE_WORDS } from '../../../shared/vocab.mjs';
import { trackerState } from '../api.js';
import { ago } from '../clock.js';
import { projName, rowRepos } from '../derive.js';
import { html } from '../html.js';
import { S, shown } from '../state.js';
import { href, link, pageOf, reveal } from './parts.js';
import { postJson } from './reply.js';
import { safeUrl } from './stage.js';
import { resolvedFold, subtasksLine, taskBoard, taskCard } from './taskboard.js';
import { passItem, passRow } from './taskfilters.js';
import { ownerChip, ownerKeeps, ownerOfItem, ownerOfRow } from './ownership.js';
import { filterPanel, rowResolved, wantedRows } from './tasklist.js';
import { lifted, rowRun, runBlock, runClass, runOf } from './runline.js';

const NEEDS_YOU = new Set(['problem', 'asks', 'pr_feedback', 'review']);
const NO_SOURCE = 'No source of truth bound: this board shows only what sessions worked on.';
const READING_MS = 8000;
const HOUR = 3600000;
/** The idle line of plan 053 (shared/settle.mjs BOARD, through snap.limits) and the clock the lanes read. */
const idleHours = () => S.snap.limits?.idleHours ?? BOARD.idleHours;
const laneOpts = () => ({ now: Date.now(), idleHours: idleHours() });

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
  const rs = runOf({ keys: [t.id] }); // plan 063 S6: a session started here before any run folder exists
  return html`<article class="wcard fpending${runClass(rs)}"${drag}>
    <div class="wcard-head"><button class="fplay" data-task-start="${key}" aria-label="Start work on ${t.id}" title="Start work: pick a playbook, its folder and a prompt">▶</button><span class="wkey">${t.id}</span>${t.status ? html`<span class="ftag" title="${t.status}">${statusWord(i.source, t.status)}</span>` : ''}${withProject ? html`<span class="wcard-project">${projName(i.project)}</span>` : ''}${i.owner ? ownerChip(i.owner, i.row) : ''}</div>
    <div class="t" title="${t.title ?? t.id}">${link(href.ticket(i.project, t.id), t.title ?? t.id)}</div>
    ${runBlock(rs, { project: i.project, subject: t.id })}
    ${facts.length ? html`<div class="f">${facts.map((x) => html`<span>${x}</span>`)}</div>` : ''}
    ${i.link === 'probable' ? html`<div class="s">A session only mentioned it.</div>` : ''}
    ${subtasksLine(t.subtasks, t.others)}
    <div class="f"><span class="frepos">no repository yet</span>${url ? html`<a class="push-right" href="${url}" target="_blank" rel="noopener noreferrer">Open in ${SOURCE_WORDS[i.source] ?? i.source}</a>` : ''}</div>
  </article>`;
}

function itemCard(i, opts) {
  if (!i.row || (i.column === 'pending' && i.task)) return pendingCard(i, opts); // its source's facts: no work to tell
  return taskCard(i.row, { withProject: opts.withProject, flow: {
    status: statusWord(i.source, i.task?.status ?? i.row.tracker_status), statusFull: i.task?.status ?? i.row.tracker_status, source: i.source, mismatch: mismatchOf(i), badges: badgesOf(i, laneOpts()), outside: i.outside, repos: rowRepos(i.row), probable: i.probable, title: i.task?.title, owner: i.owner,
    subtasks: i.task?.subtasks, others: i.task?.others,
  } });
}

/** What needs the owner first, then by when it entered this stage: a card moves when the work moves, not while it is read. */
const since = (i) => ms(i.row?.stage?.since) || ms(i.row?.last) || 0;
// Plan 063 S6: a card worked on now leads its column; it moves when a run starts or ends.
const itemRun = (i) => (i.row ? rowRun(i.row) : i.task ? runOf({ keys: [i.task.id] }) : null);
const inFlowOrder = (a, b) => (lifted(itemRun(b)) - lifted(itemRun(a)))
  || (NEEDS_YOU.has(b.row?.work_state) - NEEDS_YOU.has(a.row?.work_state))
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

/** A column of the Tickets view (plan 047 D2), by the source's own category. To do takes a pending card's drag into In
 *  progress: main.js opens the start dialog for it. opts.paused (plan 053): how many cards wait in the column's Paused fold,
 *  counted apart from the active ones in the head. */
function column(key, n, items, body = '', after = '', opts = {}) {
  const [title, sub] = LANE_WORDS[key];
  const p = pageOf(`lane-${key}`, items, 8);
  const card = opts.card ?? itemCard;
  return html`<div class="fcol"${key === 'doing' ? html` data-drop="doing"` : ''}><div class="fcol-head"><span class="fcol-n ${key}" aria-hidden="true">${n}</span><div><div class="fcol-t">${title} <span class="count">${items.length}</span>${opts.paused ? html` <span class="fcol-paused" title="Real work, then quiet: folded at the foot of this column">${opts.paused} paused</span>` : ''}</div><div class="fcol-s">${sub}</div></div></div>${
    body}${p.items.map((i) => card(i, opts))}${p.pager}${after}</div>`;
}

/** Plan 048 D8: the PRs by others that wait for the owner's review (tools/pr-sync `_reviews.yaml`), oldest first, the
 *  filter by name applied; `read` is false when no project in scope has had its list read. */
function reviewItems({ project = null } = {}) {
  const lists = (S.snap.reviews ?? []).filter((r) => !project || r.project === project);
  const q = S.q.toLowerCase();
  const items = lists.flatMap((r) => r.prs.map((pr) => ({ project: r.project, pr })))
    .filter((i) => !q || `${i.pr.title ?? ''} ${i.pr.author ?? ''} ${i.pr.ticket ?? ''} ${i.pr.repo ?? ''}`.toLowerCase().includes(q))
    .sort((a, b) => (ms(a.pr.created) || 0) - (ms(b.pr.created) || 0));
  return { read: lists.length > 0, items };
}

/** A PR that waits for the owner's review: its ticket, who asked, where, since when; it opens the PR, and its play starts
 *  pr-review on it (ui/startdialog.js). */
function reviewCard({ project, pr }, { withProject }) {
  const url = safeUrl(pr.url);
  const repo = String(pr.repo ?? '').split('/').at(-1);
  const title = pr.title ?? `PR #${pr.number}`;
  return html`<article class="wcard freview">
    <div class="wcard-head"><button class="fplay" data-task-start="${project}|${pr.subject}" aria-label="Review PR #${pr.number}" title="Start a review: pr-review on this pull request">▶</button>${pr.ticket ? html`<span class="wkey">${pr.ticket}</span>` : ''}<span class="ftag" title="Pull request #${pr.number}">PR #${pr.number}</span>${withProject ? html`<span class="wcard-project">${projName(project)}</span>` : ''}</div>
    <div class="t" title="${title}">${url ? html`<a href="${url}" target="_blank" rel="noopener noreferrer">${title}</a>` : title}</div>
    <div class="f"><span>${pr.author ?? 'someone'}</span><span>${repo}</span>${pr.created ? html`<span>opened ${ago(pr.created)}</span>` : ''}${pr.ci && pr.ci !== 'none' ? html`<span>CI ${pr.ci}</span>` : ''}</div>
  </article>`;
}

const LANES = ['todo', 'doing', 'review', 'waiting', 'done'];
/** Whether a card belongs to the Tickets view (D3): a task its source lists, a ticket (a plan) of a source that was
 *  read, or any work of a project whose source was not read, so nothing goes missing for want of a list. */
function inTickets(i, joined) {
  if (i.task) return true;
  const p = joined.find((x) => x.project === i.project);
  if (!p?.source || !(p.state === 'ok' || p.tasks.length)) return true;
  // A tracker's ticket is named by its key (<prefix>-<n>); a subject a session named in words is not one of them.
  return p.source === 'plans' ? i.row?.kind === 'plan' : i.row?.kind === 'ticket' && TASK_KEY.test(i.row.subject);
}

/** The cards the board shows, before paging: one place, so a count beside the board counts the same cards. */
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
  // Plan 047 D3: what the sessions did that the source does not list leaves the Tickets view, counted on one line.
  const kept = items.filter((i) => inTickets(i, joined));
  const outside = items.filter((i) => !inTickets(i, joined));
  return { scope, joined, wanted, listed, items, kept, outside };
}

/** The line that says, per project, how much work its source does not list, and opens Sessions (D3). */
function outsideLine(outside, joined, { withProject }) {
  const by = new Map();
  for (const i of outside) (by.get(i.project) ?? by.set(i.project, []).get(i.project)).push(i);
  if (!by.size) return '';
  const parts = [...by].map(([project, list]) => {
    const source = SOURCE_WORDS[joined.find((x) => x.project === project)?.source] ?? 'its source';
    const needs = list.filter((i) => NEEDS_YOU.has(i.row?.work_state)).length;
    return html`<span class="foutside-i">${withProject ? html`<b>${projName(project)}</b> ` : ''}${plural(list.length, 'topic')} from sessions that ${source} does not list${
      needs ? html` · <span class="foutside-needs">${needs} ${needs === 1 ? 'needs' : 'need'} you</span>` : ''}</span>`;
  });
  return html`<div class="foutside">${parts}<button class="chip" data-view="sessions" title="The sessions' own board, every topic by its state">Show in Sessions</button></div>`;
}

/** How many cards the board shows in progress (plan 044): the Tickets view's In progress column (its Paused fold is
 *  counted apart, plan 053), or the active topics of Sessions, where a session that waits for you and has been quiet for
 *  idleHours no longer counts (its card stays). Work's heading states this number, so it never disagrees with the column. */
export function inProgressCount(rows, opts = {}) {
  const lane = laneOpts();
  if (S.view !== 'sessions') return flowItemsOf(rows, opts).kept.filter((i) => laneOf(i, lane) === 'doing').length;
  const joined = tasksOf(S.snap).filter((p) => !opts.project || p.project === opts.project);
  const kept = rows.filter((r) => passRow(r, joined) && ownerKeeps(ownerOfRow(S.snap, r)));
  const quiet = (r) => { const t = lastActivityOf([r]); return t != null && lane.now - t >= lane.idleHours * HOUR; };
  return wantedRows(kept).filter((r) => SECTION_OF[r.work_state] === 'active' && !rowResolved(r) && !(r.work_state === 'asks' && quiet(r))).length;
}

/** Tickets (plan 047 D1 to D3): each project's tasks as its source lists them, with what the sessions say of each. */
export function ticketsBoard(rows, { withProject = false, project = null } = {}) {
  const { scope, joined, wanted, listed, kept, outside } = flowItemsOf(rows, { project });
  const opts = { withProject, project };
  const lane = laneOpts();
  const lanes = new Map(kept.map((i) => [i, laneOf(i, lane)]));
  const of = (key) => kept.filter((i) => lanes.get(i) === key);
  const silent = (i) => i.source === 'plans' && i.task && !i.task.status && !i.row;
  const nostatus = of('todo').filter(silent);
  const fold = nostatus.length ? html`<div class="ffold">${reveal('flow-nostatus', `${plural(nostatus.length, 'plan')} with no status line`)}${shown('flow-nostatus') ? nostatus.map((i) => pendingCard(i, opts)) : ''}</div>` : '';
  const older = rows.filter((r) => !wanted.includes(r) && flowColumn({ stage: r.stage, outcome: r.outcome }).column === 'done').length;
  // Plan 053: real work, then quiet for idleHours: folded at the foot of In progress, counted apart, never dropped.
  const paused = of('paused');
  const pausedPage = pageOf('lane-paused', paused, 8);
  const pausedFold = paused.length ? html`<div class="ffold paused">${reveal('flow-paused', `${paused.length} paused (quiet ${lane.idleHours} h or more)`)}${shown('flow-paused') ? html`${pausedPage.items.map((i) => itemCard(i, opts))}${pausedPage.pager}` : ''}</div>` : '';
  const reviews = reviewItems(opts);
  const notRead = html`<div class="fghost">Not read yet: the PR sync lists the pull requests that ask for your review.</div>`;
  const cols = LANES.map((key, n) => (key === 'todo'
    ? column(key, n + 1, of(key).filter((i) => !silent(i)), unread(joined, opts), fold, opts)
    : key === 'waiting' ? column(key, n + 1, reviews.items, reviews.read ? '' : notRead, '', { ...opts, card: reviewCard })
      : column(key, n + 1, of(key), '', key === 'done' && older ? html`<div class="fcol-more">${older} older under History</div>` : key === 'doing' ? pausedFold : '', { ...opts, paused: key === 'doing' ? paused.length : 0 })));
  const resolved = wanted.filter((r) => scope.has(r) && rowResolved(r));
  // The Responsible counts are those of the cards this view can show (D3).
  return html`${filterPanel(joined, listed.filter((i) => inTickets(i, joined)).map((i) => i.owner), opts)}${sourceLine(joined, opts)}${outsideLine(outside, joined, opts)}<div class="fboard tickets">${cols}</div>${resolvedFold(resolved, { withProject })}`;
}

/** The view Work's switch chose (D1): Tickets, or Sessions, the board grouped by state (or by feature) as before. */
export function board(rows, opts = {}) {
  if (S.view !== 'sessions') return ticketsBoard(rows, opts);
  // The same filters: a row stays by the task its project's source lists for it.
  const joined = tasksOf(S.snap).filter((p) => !opts.project || p.project === opts.project);
  const kept = rows.filter((r) => passRow(r, joined));
  return html`${filterPanel(joined, kept.map((r) => ownerOfRow(S.snap, r)), opts)}${taskBoard(kept.filter((r) => ownerKeeps(ownerOfRow(S.snap, r))), opts)}`;
}
