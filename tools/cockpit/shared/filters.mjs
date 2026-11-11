// @ts-check
// Filters per project (owner, 2026-11-11). Each project's tracker file declares what its tasks can be filtered by
// (`facets`, read by tools/tracker-sync from that tracker's own fields) and its saved filters or views (`filters`, as ids).
// Nothing here knows a tracker or a company: a facet is a key, a label and the values the tasks hold. A selection is kept
// per project and narrows that project's cards only. Pure: the board and its tests share it.

/** The value that stands for "no value": tasks with nothing in that facet. */
export const NONE = '';

/** @typedef {{facets?: Record<string, string[]>, saved?: string[]}} Selection */
/** @typedef {{project: string, facets?: {key: string, label: string}[], filters?: {name: string, ids: string[]}[], tasks: {id: string, facets?: Record<string, string[]>}[]}} Source */

/**
 * What a project's tasks can be filtered by: each declared facet with its values by count (and NONE for tasks without
 * one), kept only when it splits the tasks in two or more groups.
 * @param {Source} src
 */
export function facetOptions(src) {
  const out = [];
  for (const f of src?.facets ?? []) {
    const counts = new Map();
    let none = 0;
    for (const t of src.tasks ?? []) {
      const vs = t.facets?.[f.key] ?? [];
      if (!vs.length) none++;
      for (const v of vs) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    const values = [...counts].map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, undefined, { numeric: true }));
    if (none) values.push({ value: NONE, count: none });
    if (values.length >= 2) out.push({ key: f.key, label: f.label, values });
  }
  return out;
}

/**
 * A selection kept to what the project's source still has: a facet it declares, a value one of its tasks holds (or
 * NONE), a saved filter it lists. A pick that is gone is dropped, so a stale one never hides every card.
 * @param {Source} src
 * @param {Selection|undefined} sel
 * @returns {{facets: Record<string, string[]>, saved: string[]}}
 */
export function cleanSelection(src, sel) {
  const facets = {};
  for (const f of src?.facets ?? []) {
    const held = new Set((src.tasks ?? []).flatMap((t) => t.facets?.[f.key] ?? []));
    const someNone = (src.tasks ?? []).some((t) => !t.facets?.[f.key]?.length);
    const picked = (sel?.facets?.[f.key] ?? []).filter((v) => (v === NONE ? someNone : held.has(v)));
    if (picked.length) facets[f.key] = picked;
  }
  const names = new Set((src?.filters ?? []).map((x) => x.name));
  return { facets, saved: (sel?.saved ?? []).filter((n) => names.has(n)) };
}

/** How many picks a selection holds: the count on the project's filter button. */
export const activeCount = (/** @type {Selection} */ sel) => Object.values(sel?.facets ?? {}).reduce((n, v) => n + v.length, 0) + (sel?.saved?.length ?? 0);

/**
 * Whether a task matches: one of the picked values of every facet picked (NONE: it has none), and one of the saved
 * filters picked.
 * @param {{id: string, facets?: Record<string, string[]>}} task
 * @param {Selection} sel
 * @param {{name: string, ids: string[]}[]} filters
 */
export function taskMatches(task, sel, filters = []) {
  for (const [key, picked] of Object.entries(sel?.facets ?? {})) {
    if (!picked.length) continue;
    const vs = task.facets?.[key] ?? [];
    if (!picked.some((p) => (p === NONE ? !vs.length : vs.includes(p)))) return false;
  }
  const saved = sel?.saved ?? [];
  // Plan 048: a story holds its folded subtasks, so a saved filter that names one of them keeps the story.
  const ids = [task.id, ...(task.subtasks ?? []).map((s) => s.id)];
  if (saved.length && !filters.some((f) => saved.includes(f.name) && ids.some((id) => f.ids.includes(id)))) return false;
  return true;
}

/**
 * Whether a card stays: only its own project's selection counts. A card of a project with picks needs a task its source
 * lists that matches them; any other project's card always stays.
 * @param {{project: string, task?: {id: string, facets?: Record<string, string[]>}|null}} item
 * @param {Record<string, Selection>} selections
 * @param {Source[]} sources
 */
export function itemPasses(item, selections, sources) {
  const src = sources.find((s) => s.project === item.project);
  if (!src) return true;
  const sel = cleanSelection(src, selections?.[item.project]);
  if (!activeCount(sel)) return true;
  return Boolean(item.task) && taskMatches(/** @type {any} */ (item.task), sel, src.filters ?? []);
}
