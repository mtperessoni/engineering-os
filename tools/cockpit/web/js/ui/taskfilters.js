// @ts-check
// The boards' filters per project (owner, 2026-11-11): each project's tracker file says what its tasks can be filtered
// by and which saved filters it has (shared/filters.mjs); this draws one group per project and keeps the owner's picks
// per project in this browser. A pick narrows its own project's cards only: the rule is shared/filters.mjs itemPasses.
import { NONE, activeCount, cleanSelection, facetOptions, itemPasses } from '../../../shared/filters.mjs';
import { SOURCE_WORDS } from '../../../shared/vocab.mjs';
import { projName } from '../derive.js';
import { html } from '../html.js';
import { store } from '../state.js';

const KEY = 'cockpit.tfilters';
const SHOWN = 10; // values shown per facet before "more"

/** @type {Record<string, {facets: Record<string, string[]>, saved: string[]}>} */
let picks = read();
const open = new Set(); // the projects whose filter panel is open
const more = new Set(); // '<project>|<facet>' showing all its values

function read() {
  try {
    const v = JSON.parse(store.get(KEY, '{}'));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
const save = () => store.set(KEY, JSON.stringify(picks));
const of = (project) => (picks[project] ??= { facets: {}, saved: [] });
const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/** The owner's picks, every project's. */
export const selections = () => picks;

/** A value of a facet picked or unpicked, on one project. */
export function tfPick(project, key, value) {
  const p = of(project);
  p.facets[key] = toggle(p.facets[key] ?? [], value);
  if (!p.facets[key].length) delete p.facets[key];
  save();
}
/** A saved filter of the project's tracker picked or unpicked. */
export function tfSaved(project, name) { const p = of(project); p.saved = toggle(p.saved ?? [], name); save(); }
export function tfClear(project) { delete picks[project]; save(); }
export function tfOpen(project) { if (open.has(project)) open.delete(project); else open.add(project); }
export function tfMore(project, key) { const k = `${project}|${key}`; if (more.has(k)) more.delete(k); else more.add(k); }
/** For the tests: forget every pick. */
export function tfReset() { picks = {}; open.clear(); more.clear(); }

/** Whether a board item stays, by its own project's picks only. */
export const passItem = (item, joined) => itemPasses(item, picks, joined);

/** Whether a row (the board grouped by state) stays: by its own project's picks, against the task its own project's
 *  source lists for it. Another project listing the same ticket key never decides it. */
export function passRow(row, joined) {
  const own = joined.find((p) => p.project === row.project);
  const task = own?.tasks.find((x) => x.rows?.includes(row)) ?? null;
  return itemPasses({ project: row.project, task }, picks, joined);
}

const word = (v) => (v === NONE ? 'none' : v);

function chip(project, key, value, count, on) {
  return html`<button class="chip${on ? ' on' : ''}" data-tf-pick="1" data-tf-project="${project}" data-tf-key="${key}" data-tf-value="${value}" aria-pressed="${on ? 'true' : 'false'}">${word(value)} <span class="muted">${count}</span></button>`;
}

/** One project's group: its button with the count of picks, the picks as removable chips, and its panel when open. */
function group(p, { withProject, inline = false }) {
  const options = facetOptions(p);
  const saved = p.filters ?? [];
  if (!options.length && !saved.length) return '';
  const sel = cleanSelection(p, picks[p.project]);
  const n = activeCount(sel);
  const src = SOURCE_WORDS[p.source] ?? p.source;
  const label = (key) => options.find((o) => o.key === key)?.label ?? p.facets?.find((f) => f.key === key)?.label ?? key;
  const active = [
    ...Object.entries(sel.facets).flatMap(([key, vs]) => vs.map((v) => html`<button class="chip on" data-tf-pick="1" data-tf-project="${p.project}" data-tf-key="${key}" data-tf-value="${v}" title="Remove this filter">${label(key)}: ${word(v)} ✕</button>`)),
    ...sel.saved.map((name) => html`<button class="chip on" data-tf-saved="1" data-tf-project="${p.project}" data-tf-name="${name}" title="Remove this filter">${name} ✕</button>`),
  ];
  // Plan 047 D5: inside Work's Filters panel the project's fields show at once, under its name.
  const isOpen = inline || open.has(p.project);
  const panel = !isOpen ? '' : html`<div class="tfpanel">${options.map((o) => {
    const all = more.has(`${p.project}|${o.key}`);
    const shown = all ? o.values : o.values.slice(0, SHOWN);
    return html`<div class="tfgroup"><span class="tflabel">${o.label}</span>${shown.map((x) => chip(p.project, o.key, x.value, x.count, (sel.facets[o.key] ?? []).includes(x.value)))}${
      o.values.length > SHOWN ? html`<button class="chip ghost" data-tf-more="1" data-tf-project="${p.project}" data-tf-key="${o.key}">${all ? 'Fewer' : `${o.values.length - SHOWN} more`}</button>` : ''}</div>`;
  })}${saved.length ? html`<div class="tfgroup"><span class="tflabel">Saved in ${src}</span>${saved.map((f) => html`<button class="chip${sel.saved.includes(f.name) ? ' on' : ''}" data-tf-saved="1" data-tf-project="${p.project}" data-tf-name="${f.name}" aria-pressed="${sel.saved.includes(f.name) ? 'true' : 'false'}">${f.name} <span class="muted">${f.ids.length}</span></button>`)}</div>` : ''}${
    p.filter_error ? html`<div class="tfnote">Not read from ${src}: ${p.filter_error}</div>` : ''}</div>`;
  if (inline) return html`<div class="tfproj"><div class="filters"><span class="tflabel">${src}${withProject ? html` · <b>${projName(p.project)}</b>` : ''}</span>${n ? html`<button class="chip ghost" data-tf-clear="1" data-tf-project="${p.project}">Clear</button>` : ''}</div>${panel}</div>`;
  return html`<div class="tfproj"><div class="filters"><button class="chip${n ? ' on' : ''}" data-tf-open="1" data-tf-project="${p.project}" aria-expanded="${isOpen ? 'true' : 'false'}" title="What ${src} says these tasks can be filtered by">⚲ Filters${withProject ? html` · <b>${projName(p.project)}</b>` : ''}${n ? ` (${n})` : ''}</button>${active}${
    n ? html`<button class="chip ghost" data-tf-clear="1" data-tf-project="${p.project}">Clear</button>` : ''}</div>${panel}</div>`;
}

/** The filter bar of a board: one group per project whose tracker gave facets or saved filters, in the board's scope. */
export function filterBar(joined, { withProject = false, inline = false } = {}) {
  const groups = joined.filter((p) => p.state === 'ok' || p.tasks?.length).map((p) => group(p, { withProject, inline })).filter((g) => String(g));
  return groups.length ? html`<div class="tfbar">${groups}</div>` : '';
}

/** How many tracker picks are on over these projects (plan 047 D5: the Filters button's count). */
export const picksCount = (joined) => joined.reduce((n, p) => n + activeCount(cleanSelection(p, picks[p.project])), 0);
