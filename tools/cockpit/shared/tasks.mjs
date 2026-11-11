// The join (plan 032): each project's source of truth says what its tasks are, and the work the cockpit knows says what
// happened on them. Pure, for the board and the tests. A task with no work is on the list with no row.
import { flowColumn, SECTION_OF } from './stages.mjs';

/** A task's key in a tracker: ABC-12, or a ClickUp id with no custom id (CU-86c1abcde). Words (cockpit-redesign) and
 *  a PR's subject (pr-fe-93) are not one (plan 047). */
export const TASK_KEY = /^[A-Za-z][A-Za-z0-9]*-[A-Za-z0-9]*\d[A-Za-z0-9]*$/;

const keysOf = (r) => [r.subject, ...(r.aliases ?? [])].map((k) => String(k).toUpperCase());

/** Per project: its source's state and tasks, each with the rows that work on it (`row` is the one that speaks for it,
 *  its own project's first), and `outside`: active work of the project its source does not list. A tracker's list holds
 *  open tasks only, so finished work is not "outside", and an unread list has no outside at all. */
export function tasksOf(snap) {
  const rows = (snap.subjects ?? []).filter((r) => !r.alias_of);
  return (snap.sources ?? []).map((src) => {
    const own = rows.filter((r) => r.project === src.project);
    const tasks = src.tasks.map((t) => {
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

/** A tracker's status against the card's column, or null: to do while a PR is open or merged, done while a PR is open.
 *  It is a sentence on the card and never moves it. A doing status after a merge is the normal way (Testing), and a
 *  plan's status line is not judged: nobody keeps it current. */
export function mismatchOf({ source, task, row, column }) {
  if (!task?.status || source === 'plans') return null;
  const pr = row?.stage?.pr;
  if (column === 'review' && pr && task.category !== 'doing') return { status: task.status, source, why: 'pr_open', pr: pr.number };
  if (column === 'done' && pr?.state === 'merged' && task.category === 'todo') return { status: task.status, source, why: 'merged', pr: pr.number };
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
