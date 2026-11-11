// @ts-check
// Whose work each card is (plan 043): a chip on the card, a menu to mark it by hand, and one board-wide group of filters,
// Responsible and Role, next to each project's own Filters (taskfilters.js). The rule is shared/ownership.mjs; this keeps
// the owner's picks in this browser and sends a mark to the server, which writes it into the task's Vault folder.
import { MINE, citedIndex, ownerKey, ownerOptions, ownerPasses, ownershipOf } from '../../../shared/ownership.mjs';
import { tasksOf } from '../../../shared/tasks.mjs';
import { SOURCE_WORDS } from '../../../shared/vocab.mjs';
import { html } from '../html.js';
import { store } from '../state.js';
import { postJson } from './reply.js';

const KEY = 'cockpit.owners';
const ROLE_WORDS = { owner: 'Owner', reviewer: 'Reviewer', support: 'Support' };
const FROM_WORDS = { mark: 'You marked it', host: 'From the code host', session: 'A review skill ran in its sessions; no source names the author', none: 'No source to ask: yours by default' };

/** @type {{who: string[], role: string[]}} */
let sel = read();
function read() {
  try {
    const v = JSON.parse(store.get(KEY, '{}'));
    return { who: Array.isArray(v?.who) ? v.who.map(String) : [], role: Array.isArray(v?.role) ? v.role.map(String) : [] };
  } catch { return { who: [], role: [] }; }
}
const save = () => store.set(KEY, JSON.stringify(sel));
const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export const ownerSelection = () => sel;
export function ownerPick(key) { sel.who = toggle(sel.who, key); save(); }
export function ownerRole(role) { sel.role = toggle(sel.role, role); save(); }
/** "Mine": You and Local; pressed again, it lets them go. */
export function ownerMine() { sel.who = MINE.every((k) => sel.who.includes(k)) && sel.who.length === MINE.length ? [] : [...MINE]; save(); }
export function ownerClear() { sel = { who: [], role: [] }; save(); }
/** For the tests: forget every pick. */
export function ownerReset() { sel = { who: [], role: [] }; }
/** For the tests: the picks as a fresh page load reads them from this browser. */
export function ownerReload() { sel = read(); return sel; }

let markError = null;
/** The owner's mark, sent to the server; `value` is "<who>" or "<who>|<role>", or "clear". A refusal is said on the
 *  board's Responsible group, and rethrown. */
export async function ownerMark(project, subject, value, { post = postJson } = {}) {
  const [who, role] = String(value).split('|');
  markError = null;
  try { return await post('/api/owner', value === 'clear' ? { project, subject, clear: true } : { project, subject, who, ...(role ? { role } : {}) }); }
  catch (e) { markError = `${subject}: not marked: ${e.message}`; throw e; }
}

let memo = { snap: null, cited: new Map(), byRow: new Map() };
/** Whose work, from one snapshot: each row's own task in its project's source, and every source's cited tickets. */
function index(snap) {
  if (memo.snap === snap) return memo;
  const byRow = new Map();
  const lists = tasksOf(snap);
  // A row's own project first; then any project's list, as a session filed under another project still works on it.
  for (const same of [true, false]) {
    for (const p of lists) for (const t of p.tasks) for (const r of t.rows) if ((r.project === p.project) === same && !byRow.has(r)) byRow.set(r, { task: t, source: p.source });
  }
  memo = { snap, cited: citedIndex(snap?.sources ?? []), byRow };
  return memo;
}

/** A flow board item's owner. */
export const ownerOfItem = (snap, i) => ownershipOf({ row: i.row, task: i.task, source: i.source, cited: index(snap).cited });
/** A row's owner, against the task its own project's source lists for it. */
export function ownerOfRow(snap, row) {
  const m = index(snap);
  const own = m.byRow.get(row);
  return ownershipOf({ row, task: own?.task ?? null, source: own?.source ?? null, cited: m.cited });
}

/** The words of an owner: who, then the owner's part when it is not theirs. */
export function ownerWords(o) {
  const who = o.who === 'you' ? 'You' : o.who === 'local' ? 'Local' : o.who === 'unassigned' ? `Unassigned in ${SOURCE_WORDS[o.source] ?? 'source'}` : o.name ?? 'Someone else';
  return o.role && o.role !== 'owner' ? `${who} · ${o.role}` : who;
}
const whyOf = (o) => (o.from === 'tracker' ? `From ${SOURCE_WORDS[o.source] ?? 'the tracker'}` : FROM_WORDS[o.from] ?? '');

/** The chip on a card, with the menu that marks it by hand when the card has work (a row). */
export function ownerChip(o, row = null) {
  // The chip can be cut short on a narrow card: its tooltip carries the whole words, then where they came from.
  const why = whyOf(o);
  const chip = html`<span class="fowner ${o.who}${o.from === 'mark' ? ' marked' : ''}" title="${ownerWords(o)}${why ? `. ${why}` : ''}">${ownerWords(o)}</span>`;
  if (!row?.markable) return chip;
  const opt = (value, words) => html`<button class="chip" data-owner-mark="${value}" data-owner-project="${row.project}" data-owner-subject="${row.subject}">${words}</button>`;
  return html`<details class="fowner-menu"><summary aria-label="Whose work: ${ownerWords(o)}. Change it">${chip}</summary><div class="fowner-opts">${
    opt('you', 'Mine')}${opt('other|reviewer', 'Someone else\'s · I review')}${opt('other|support', 'Someone else\'s · I help')}${opt('unassigned', 'Unassigned')}${
    o.from === 'mark' ? opt('clear', 'Back to the source') : ''}</div></details>`;
}

/** The board-wide group: Mine, each Responsible with its count, each Role, and Clear. Built from the cards on screen. */
export function ownerBar(owners, { mine: withMine = false } = {}) {
  if (!owners.length) return '';
  const opts = ownerOptions(owners).map((o) => (o.key === 'unassigned' && owners.find((x) => x.who === 'unassigned')?.source
    ? { ...o, label: ownerWords({ who: 'unassigned', source: owners.find((x) => x.who === 'unassigned').source }) } : o));
  // A pick with no card left still shows, at 0, so it can be let go.
  for (const k of sel.who) if (!opts.some((o) => o.key === k)) opts.push({ key: k, label: k.startsWith('other:') ? k.slice(6) || 'Someone else' : k === 'you' ? 'You' : k === 'local' ? 'Local' : 'Unassigned in source', count: 0 });
  const roles = ['owner', 'reviewer', 'support'].map((r) => ({ r, n: owners.filter((o) => o.role === r).length })).filter((x) => x.n || sel.role.includes(x.r));
  const mine = MINE.every((k) => sel.who.includes(k)) && sel.who.length === MINE.length;
  const on = sel.who.length + sel.role.length;
  const press = (v) => (v ? 'true' : 'false');
  return html`<div class="tfbar owners" role="group" aria-label="Whose work"><div class="filters"><span class="tflabel">Responsible</span>${withMine ? html`<button class="chip${mine ? ' on' : ''}" data-owner-mine="1" aria-pressed="${press(mine)}" title="You and Local: what the source says is yours, and what no source can tell">Mine <span class="muted">${owners.filter((o) => MINE.includes(o.who)).length}</span></button>` : ''}${
    opts.map((o) => html`<button class="chip${sel.who.includes(o.key) ? ' on' : ''}" data-owner-pick="${o.key}" aria-pressed="${press(sel.who.includes(o.key))}">${o.label} <span class="muted">${o.count}</span></button>`)}<span class="tflabel">Role</span>${
    roles.map(({ r, n }) => html`<button class="chip${sel.role.includes(r) ? ' on' : ''}" data-owner-role="${r}" aria-pressed="${press(sel.role.includes(r))}">${ROLE_WORDS[r]} <span class="muted">${n}</span></button>`)}${
    on ? html`<button class="chip ghost" data-owner-clear="1">Clear</button>` : ''}</div></div>`;
}

/** A mark the server refused, said where it shows with the panel closed: under Work's row of controls (plan 047 D5). */
export const ownerAlert = () => (markError ? html`<div class="tfnote" role="alert">${markError}</div>` : '');

/** Whether an owner stays under the owner's picks. */
export const ownerKeeps = (o) => ownerPasses(o, sel);
export { ownerKey };
