// The join (plan 032): each project's source of truth says what its tasks are, and the work the cockpit knows says what
// happened on them. Pure, for the board and the tests. A task with no work is on the list with no row.
import { NOT_STARTED, SECTION_OF, flowColumn, movedOf } from './stages.mjs';
import { BOARD } from './settle.mjs';
import { ms } from './time.mjs';

/** A task's key in a tracker: ABC-12, or a ClickUp id with no custom id (CU-86c1abcde). Words (cockpit-redesign) and
 *  a PR's subject (pr-fe-93) are not one (plan 047). */
export const TASK_KEY = /^[A-Za-z][A-Za-z0-9]*-[A-Za-z0-9]*\d[A-Za-z0-9]*$/;

const keysOf = (r) => [r.subject, ...(r.aliases ?? [])].map((k) => String(k).toUpperCase());

/** A subtask's facts as its story's card lists them. */
const subtaskOf = (t) => ({ id: t.id, title: t.title ?? null, status: t.status ?? null, category: t.category ?? 'todo', url: t.url ?? null });
/** The facets of a story made from its subtasks: theirs, merged, so a filter that keeps them keeps it. */
function mergedFacets(list) {
  const out = {};
  for (const t of list) for (const [k, v] of Object.entries(t.facets ?? {})) out[k] = [...new Set([...(out[k] ?? []), ...v])];
  return out;
}

/** Plan 048 D1, D4, D5: a tracker's subtask folds into its parent, the story the owner delivers. The story lists its
 *  subtasks and counts the ones its own read names that the owner's list lacks (`others`; null when not known). A story
 *  the list lacks (assigned to someone else) is made from its subtasks' parent facts, where its first subtask stood. */
export function foldSubtasks(list) {
  const byId = new Map(list.map((t) => [String(t.id).toUpperCase(), t]));
  const folds = new Map();
  for (const t of list) {
    const parent = t.subtask && t.parent ? String(t.parent).toUpperCase() : null;
    if (parent && parent !== String(t.id).toUpperCase()) (folds.get(parent) ?? folds.set(parent, []).get(parent)).push(t);
  }
  if (!folds.size) return list;
  const out = [];
  const made = new Set();
  for (const t of list) {
    const parent = t.subtask && t.parent ? String(t.parent).toUpperCase() : null;
    if (parent && folds.has(parent)) {
      if (byId.has(parent) || made.has(parent)) continue;
      made.add(parent);
      const subs = folds.get(parent);
      const facts = subs.find((s) => s.parent_title || s.parent_status) ?? t;
      out.push({ id: t.parent, title: facts.parent_title ?? null, status: facts.parent_status ?? null, category: facts.parent_category ?? 'todo', priority: null, type: null,
        due: null, version: null, parent: null, url: t.url ? String(t.url).replace(/[^/]+$/, encodeURIComponent(t.parent)) : null, facets: mergedFacets(subs),
        subtask: false, from_subtasks: true, subtasks: subs.map(subtaskOf), others: null });
      continue;
    }
    const subs = folds.get(String(t.id).toUpperCase());
    if (!subs) { out.push(t); continue; }
    const mine = new Set(subs.map((s) => String(s.id).toUpperCase()));
    const known = Array.isArray(t.subtask_keys) ? t.subtask_keys : null;
    out.push({ ...t, subtasks: subs.map(subtaskOf), others: known ? known.filter((k) => !mine.has(String(k).toUpperCase())).length : null });
  }
  return out;
}

/** Per project: its source's state and tasks, each with the rows that work on it (`row` is the one that speaks for it,
 *  its own project's first), and `outside`: active work of the project its source does not list. A tracker's list holds
 *  open tasks only, so finished work is not "outside", and an unread list has no outside at all. */
export function tasksOf(snap) {
  const rows = (snap.subjects ?? []).filter((r) => !r.alias_of);
  return (snap.sources ?? []).map((src) => {
    const own = rows.filter((r) => r.project === src.project);
    const tasks = foldSubtasks(src.tasks).map((t) => {
      const key = String(t.id).toUpperCase();
      // A ticket key names one ticket everywhere; a plan's number means something only inside its project.
      const pool = /^plan-/i.test(t.id) ? own : rows;
      const found = pool.filter((r) => keysOf(r).includes(key)).sort((a, b) => (b.project === src.project) - (a.project === src.project));
      const row = found[0] ?? null;
      return { ...t, row, rows: found, link: !row ? null : found.some((r) => r.sessions?.length || r.runs?.length) ? 'confirmed' : 'probable' };
    });
    const listed = new Set(tasks.flatMap((t) => t.rows));
    const outside = src.state === 'ok' ? own.filter((r) => !listed.has(r) && SECTION_OF[r.work_state] === 'active') : [];
    return { project: src.project, source: src.source, state: src.state, synced: src.synced, error: src.error, where: src.where ?? null, keys: src.keys ?? [], steps: src.steps ?? [],
      facets: src.facets ?? [], filters: src.filters ?? [], filter_error: src.filter_error ?? null, tasks, outside };
  });
}

export const workedOn = (r) => Boolean(r && (r.sessions?.length || r.runs?.length || r.notes?.length || r.commits || r.stage?.pr));

/**
 * The cards of the flow board: one per task, and one per row no task claims. `wanted` is the rows the filters keep: a row
 * filtered out takes its task with it, and a task with no row asks `keepTask`. `inScope` limits the unclaimed rows to the
 * page's projects, while a task keeps its work wherever that ran.
 */
export function flowItems(joined, wanted, { inScope = () => true, keepTask = () => true } = {}) {
  const items = [];
  const claimed = new Set();
  const place = (row, task) => flowColumn({ stage: row?.stage ?? null, outcome: row?.outcome ?? null, category: task?.category ?? null, status: task?.status ?? null, worked: workedOn(row) });
  for (const p of joined) {
    for (const t of p.tasks) {
      for (const r of t.rows) claimed.add(r);
      const row = t.rows.find((r) => wanted.includes(r)) ?? null;
      if (t.rows.length ? !row : !keepTask(t)) continue;
      items.push({ key: `${p.project}/${t.id}`, project: p.project, source: p.source, task: t, row, link: t.link, outside: false, ...place(row, t) });
    }
  }
  for (const r of wanted) {
    if (claimed.has(r) || !inScope(r)) continue;
    const p = joined.find((x) => x.project === r.project);
    items.push({ key: `${r.project}/${r.subject}`, project: r.project, source: p?.source ?? null, task: null, row: r, link: 'confirmed', outside: Boolean(p?.outside.includes(r)), ...place(r, null) });
  }
  return items;
}

/** The status as a tag: a plan's status line is a sentence, so its first word; a tracker's status is already a word. */
export const statusWord = (source, status) => (source === 'plans' && status ? /^[\p{L}-]+/u.exec(status)?.[0] ?? status : status ?? null);

/** A tracker's status against the card's column, or null: to do while a PR is open, done while a PR is open. It is a
 *  sentence on the card and never moves it. A plan's status line is not judged: nobody keeps it current. A merged PR
 *  the tracker does not know yet is badgesOf's sentence (plan 053). */
export function mismatchOf({ source, task, row, column }) {
  if (!task?.status || source === 'plans') return null;
  const pr = row?.stage?.pr;
  if (column === 'review' && pr && task.category !== 'doing') return { status: task.status, source, why: 'pr_open', pr: pr.number };
  return null;
}

/** The repositories a task touches, each with its certainty, first match wins (plan 027 D8): a run's, a PR's, a session
 *  whose branch names the task (confirmed), a session filed under it (probable). Only the project's own count, so a
 *  session run from another repository about this task adds none, and no work is no repository, never a guess. */
export function repositoriesOf({ repos = [], id = '', runs = [], prs = [], sessions = [] }) {
  const byKey = new Map(repos.map((r) => [r.key, r.name]));
  const names = new Set(repos.map((r) => r.name));
  const out = new Map();
  const add = (name, how) => { if (names.has(name) && !out.has(name)) out.set(name, how); };
  for (const run of runs) for (const r of run.repos ?? []) add(byKey.get(r.key), 'confirmed');
  for (const pr of prs) add(String(pr.repo ?? '').split('/').at(-1), 'confirmed');
  const named = (s) => (s.branches ?? []).some((b) => String(b).toUpperCase().includes(String(id).toUpperCase()));
  for (const s of sessions) if (named(s)) add(s.repo, 'confirmed');
  for (const s of sessions) add(s.repo, 'probable');
  return [...out].map(([name, how]) => ({ name, how }));
}

// --- the lane of a card in the Tickets view (plan 053; moved from web/js/ui/flowboard.js) ----------------------------------
const HOUR = 3600000;
const CATEGORIES = new Set(['todo', 'doing', 'done']);
const tracked = (source) => Boolean(source) && source !== 'plans';
/** A tracker status that says the ticket waits for its code review ("Waiting PR Review", "Code Review", "Em revisão"). */
const REVIEW_STATUS = /(?<![\p{L}])(review|revis[aã]o)(?![\p{L}])/iu;
/** A status that says the review is over ("Review done", "Revisão concluída"). */
const REVIEW_OVER = /\b(done|finished|complete[d]?|conclu[ií]d[ao]|feit[ao]|aprovad[ao]|approved)\b/iu;
/** A status or a board column that says the work waits for its code review, not that the review is over. */
export const isReviewStatus = (s) => REVIEW_STATUS.test(String(s ?? '')) && !REVIEW_OVER.test(String(s ?? ''));

/** The rows that speak for a card: its task's, else its own. */
const rowsOf = (i) => i.task?.rows ?? (i.row ? [i.row] : []);
const trackerOf = (i) => {
  if (!tracked(i.source)) return { category: null, status: '' };
  const category = i.task?.category ?? i.row?.tracker_category ?? null;
  return { category: CATEGORIES.has(category) ? category : null, status: String(i.task?.status ?? i.row?.tracker_status ?? '') };
};
const atWork = (r) => r.stage?.holder === 'agent' || r.work_state === 'working';

/** When something happened on a task, over all its rows: the newest of each row's `moved` (movedOf: sessions, runs, notes,
 *  PR updates; a session that only read counts, as it does for Recent only) and when its stage began. Epoch ms, or null. */
export function lastActivityOf(rows) {
  const times = rows.flatMap((r) => [ms(movedOf(r)), ms(r.stage?.since)]).filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
}

/** When real work last happened on a task: the newest `work_at` of its rows (model.mjs: a commit, a pipeline stage passed,
 *  a PR event, a run or a note; never a session that only opened or read it). Epoch ms, or null. */
function lastWorkOf(rows) {
  const times = rows.map((r) => ms(r.work_at)).filter(Number.isFinite);
  return times.length ? Math.max(...times) : null;
}

/**
 * The lane of a card in the Tickets view (owner, 2026-11-16): to do, doing, paused, review or done. Pure.
 *   Rule 1, a task of a tracker (Jira, ClickUp) that has a category: the lane is the tracker's, and sessions, PR state and
 *   idle time never move it. To do, doing, done as it says; a status that says nobody started (NOT_STARTED, "Triage") is
 *   To do whatever its category; Code review when the status names a review or a PR is open or draft, unless the tracker
 *   says done. A merged PR does not make it Done: the card says "move it in <tracker>" (badgesOf).
 *   Rule 2, anything else (a plan, a ticket of no tracker, a tracker task not read): done by a status line or a merge
 *   with no live PR or a clean close; Code review by a live PR; doing while an agent is at work or real work is newer than
 *   idleHours; paused when real work is older; else to do. Only `work_at` is work: opening or reading in a session is not.
 * `paused` is not a column: the board folds it at the foot of In progress.
 */
export function laneOf(i, { now = Date.now(), idleHours = BOARD.idleHours } = {}) {
  const { category, status } = trackerOf(i);
  if (category) {
    if (category === 'done') return 'done';
    if (i.column === 'review' || (REVIEW_STATUS.test(status) && !REVIEW_OVER.test(status))) return 'review';
    return NOT_STARTED.test(status) ? 'todo' : category;
  }
  if (i.column === 'review') return 'review';
  if (i.column === 'done') return 'done';
  const rows = rowsOf(i);
  if (rows.some(atWork)) return 'doing';
  const work = lastWorkOf(rows);
  if (work == null) return 'todo';
  return now - work < idleHours * HOUR ? 'doing' : 'paused';
}

/**
 * What we know of a card that its lane does not show, as badges (never a move): the tracker still lists the task after
 * its PR merged ("move it in <tracker>"), the tracker says doing but our last activity is idleHours old (`idle`), an agent
 * is at work now, and a plan that lies in the paused fold (`paused`). `hours` is how long it has been quiet.
 */
export function badgesOf(i, { now = Date.now(), idleHours = BOARD.idleHours } = {}) {
  const { category, status } = trackerOf(i);
  const rows = rowsOf(i);
  const out = [];
  const pr = i.row?.stage?.pr;
  if (category && category !== 'done' && pr?.state === 'merged' && i.column !== 'review') out.push({ kind: 'merged', pr: pr.number, status, source: i.source });
  if (rows.some(atWork)) { out.push({ kind: 'agent' }); return out; }
  const last = lastActivityOf(rows);
  const hours = last == null ? null : Math.floor((now - last) / HOUR);
  if (category === 'doing' && hours != null && hours >= idleHours) out.push({ kind: 'idle', hours });
  if (!category && laneOf(i, { now, idleHours }) === 'paused') out.push({ kind: 'paused', hours: Math.floor((now - lastWorkOf(rows)) / HOUR) });
  return out;
}
