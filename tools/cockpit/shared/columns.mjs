// @ts-check
// Plan 063 S1: the v2 board's columns. The tracker board's own columns in its order (tools/tracker-sync `columns`), each
// holding the tasks whose status it lists; without a board, the status categories. The columns after the last review
// column are "Later": the work has left the owner's hands (testing, release, done), so they fold behind one click. Pure.
import { isReviewStatus } from './tasks.mjs';

/** The column of the tasks whose status no board column holds. */
export const OTHER = 'Other';
const CATEGORY_COLUMNS = [{ name: 'To do', category: 'todo' }, { name: 'In progress', category: 'doing' }, { name: 'Done', category: 'done' }];
const lower = (s) => String(s ?? '').trim().toLowerCase();

/**
 * @template {{status?: string|null, category?: string|null}} Task
 * @param {{columns?: {name: string, statuses: string[]}[], tasks?: Task[]}} source
 * @returns {{source: 'board'|'categories', columns: {name: string, cards: Task[]}[], later: {name: string, cards: Task[]}[], laterCount: number}}
 */
export function boardColumns({ columns = [], tasks = [] } = {}) {
  if (!columns.length) {
    const cols = CATEGORY_COLUMNS.map((c) => ({ name: c.name, cards: tasks.filter((t) => (t.category ?? 'todo') === c.category) }));
    const later = cols.slice(2);
    return { source: 'categories', columns: cols.slice(0, 2), later, laterCount: count(later) };
  }
  const cols = columns.map((c) => ({ name: c.name, cards: /** @type {Task[]} */ ([]), holds: new Set(c.statuses.map(lower)) }));
  const other = { name: OTHER, cards: /** @type {Task[]} */ ([]) };
  for (const t of tasks) (cols.find((c) => c.holds.has(lower(t.status))) ?? other).cards.push(t);
  const plain = cols.map(({ name, cards }) => ({ name, cards }));
  // The last review column, by its name only: a status named "Dev Review" can sit in To Do.
  let cut = -1;
  plain.forEach((c, i) => { if (isReviewStatus(c.name)) cut = i; });
  const mine = cut < 0 ? plain : plain.slice(0, cut + 1);
  const later = cut < 0 ? [] : plain.slice(cut + 1);
  return { source: 'board', columns: other.cards.length ? [...mine, other] : mine, later, laterCount: count(later) };
}

const count = (cols) => cols.reduce((n, c) => n + c.cards.length, 0);

/** Plan 063 S1b: the board's sprint views, as Jira has them: the active sprint, the backlog (not in an active sprint),
 *  and all. The first is the default. */
export const SPRINT_VIEWS = /** @type {const} */ (['active', 'backlog', 'all']);
const inActive = (t) => t.sprint?.state === 'active';

/**
 * The tasks of one sprint view, the count of each view and the active sprints' names. A source whose tasks carry no
 * sprint (a ClickUp list, a project without sprints) shows all: a sprint view of it would be an empty board.
 * @template {{sprint?: {name: string, state: string}|null}} Task
 * @param {Task[]} tasks
 * @param {string} asked
 */
export function sprintFilter(tasks, asked) {
  const hasSprints = tasks.some((t) => t.sprint);
  const view = !hasSprints ? 'all' : SPRINT_VIEWS.includes(/** @type {any} */ (asked)) ? asked : SPRINT_VIEWS[0];
  const active = tasks.filter(inActive);
  const counts = { active: active.length, backlog: tasks.length - active.length, all: tasks.length };
  const sprints = [...new Set(active.map((t) => t.sprint?.name).filter(Boolean))];
  const shown = view === 'active' ? active : view === 'backlog' ? tasks.filter((t) => !inActive(t)) : tasks;
  return { view, hasSprints, counts, sprints, tasks: shown };
}

const BUG = /\bbug\b|defeito/iu;
const STORY = /\bstor(y|ies)\b|hist[oó]ria/iu;
/** A card's kind, for its colour mark: subtask first (whatever its type), then bug, story (or any task that has
 *  subtasks: the unit of work), else task. From the tracker's own words, in English or Portuguese. */
export function kindOf(t) {
  if (t.subtask) return 'subtask';
  const type = String(t.type ?? '');
  if (BUG.test(type)) return 'bug';
  if (STORY.test(type) || t.subtask_keys?.length) return 'story';
  return 'task';
}
