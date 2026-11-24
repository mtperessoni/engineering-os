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
