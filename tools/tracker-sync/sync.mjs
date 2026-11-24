#!/usr/bin/env node
// tracker-sync: the owner's open tasks in each project's tracker, written where the cockpit reads them (plan 027).
// Node >= 24, no dependencies. Read-only against the tracker, and no model is involved.
//   node sync.mjs [--project <id>] [--dry-run]
// For each registered project whose bindings.tracker has an adapter, it reads the tasks of the account the project's
// token belongs to and writes <Vault>/projects/<project>/tickets/_tracker.yaml: one line per task, with no description,
// comment or person. It never creates a subject folder. The Vault's .gitignore denies projects/*/tickets/, so the file
// stays on this machine. A read that fails keeps the last list and records why; a list is never partial.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { loadProjects } from '../which-lite.mjs';
import { locateVault } from '../lib/locate.mjs';
import { SECRETS_FILE, withSecrets } from '../lib/secrets.mjs';
import { parse as parseSubset } from '../lib/yaml-subset.mjs';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { redactText, toYaml } from '../run-log/log.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const SELF = import.meta.filename;
export const TRACKER_FILE = '_tracker.yaml';
// Outside every repository and the Vault. Read at each run, so a changed token needs no restart.
const TITLE_MAX = 160;
const WORD_MAX = 60;
const REASON_MAX = 200;
const PAGE_SIZE = 100;
const PAGES = 10;
const TIMEOUT_MS = 20000;
const HEADER = [
  'Tasks assigned to the account of this project\'s tracker token; written by Core tools/tracker-sync/sync.mjs (plan 027). Generated: do not edit.',
  'category: todo | doing | done, from the tracker\'s status category. synced: when this list was read. error, failed_at: why and when the latest read failed; the list is then the last good one.',
  'facets: what these tasks can be filtered by, read from this tracker (each task\'s facets holds its values). filters: the tracker\'s saved filters or views, as the ids of these tasks in each. filter_error: a field list, filter or view that could not be read.',
  'cited: tickets of this tracker that the sessions worked on and this list lacks, read one by one (plan 043). assignee: me | other | none, or null when it could not be read; owner: the other assignee\'s display name, never an e-mail; read: the last try.',
  'columns: the columns of the Jira board bindings.tracker.columns_board names, in its order, each with the status names it holds, or the statuses of the ClickUp list columns_list names, one column each (plan 063); none without one. columns_error: why they could not be read.',
];

const cut = (v, max) => {
  if (v === null || v === undefined) return null;
  const t = redactText(String(v).replace(/\s+/g, ' ').trim());
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};
const isoOf = (t) => { const m = Date.parse(t ?? ''); return Number.isFinite(m) ? new Date(m).toISOString() : null; };

export { withSecrets }; // its tests and callers import it from here

function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

// --- Jira Cloud (bindings.tracker: site, base?, key?, user_env, token_env) ---------------------------------------------
const JIRA_EGRESS = 'tracker:jira-api';
const JIRA_FIELDS = ['summary', 'status', 'priority', 'issuetype', 'duedate', 'fixVersions', 'parent', 'subtasks', 'updated'];
const JIRA_CATEGORY = { new: 'todo', indeterminate: 'doing', done: 'done' };
const JIRA_SITE = /^[a-z0-9-]+\.atlassian\.net$/i;
const JIRA_GATEWAY = /^\/ex\/jira\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?$/i;

// --- Facets (owner, 2026-11-11): what a project's tasks can be filtered by, read from its own tracker, never hard-coded
// per company. A facet is a field whose values are names the tracker's admin made (a version, a sprint, an option, a
// label), never a person, a date or free text; only those are asked for and kept, value by value.
const FACET_VALUES = 20;
const FACET_MAX = 40;
const SAVED_MAX = 15;
/** ClickUp views that list no tasks: never asked for their tasks. */
const NOT_TASK_VIEWS = new Set(['doc', 'conversation', 'chat', 'form', 'embed', 'whiteboard', 'activity', 'dashboard', 'mind_map']);
const JIRA_SPRINT = 'com.pyxis.greenhopper.jira:gh-sprint';
const JIRA_LABELS = 'com.atlassian.jira.plugin.system.customfieldtypes:labels';
/** The system fields that are facets, in the board's order: the fix version first (the owner's main filter). */
const JIRA_SYSTEM = [['fixVersions', 'Fix versions'], ['status', 'Status'], ['issuetype', 'Type'], ['priority', 'Priority'], ['labels', 'Labels'], ['components', 'Components'], ['versions', 'Affects versions'], ['parent', 'Parent']];

/** The names a facet field holds: a version's or a sprint's name, an option's value (a cascade's child after it), a
 *  label, a parent's key. Anything else (a person, a number, a text) gives nothing. */
function facetValues(raw) {
  const one = (x) => {
    if (typeof x === 'string') return x;
    if (!x || typeof x !== 'object') return null;
    if (typeof x.value === 'string') return x.child?.value ? `${x.value} / ${x.child.value}` : x.value;
    if (typeof x.name === 'string' && !('emailAddress' in x) && !('accountId' in x)) return x.name;
    if (typeof x.key === 'string' && x.fields !== undefined) return x.key; // a parent issue
    return null;
  };
  const list = (Array.isArray(raw) ? raw : [raw]).map(one).map((v) => cut(v, WORD_MAX)).filter(Boolean);
  return [...new Set(list)].slice(0, FACET_VALUES);
}

/** The facet fields of a Jira site, from its field list (`/rest/api/3/field`): the system ones, the sprint, and every
 *  custom select, multi-select, cascade, version or labels field. [{key, label}]: the fix version first, then the sprint.
 *  A field the project picks (`facets:`, by key or label) is kept past the cap, so a large site cannot crowd it out. */
export function jiraFacetFields(catalog, picked = []) {
  const named = new Map((Array.isArray(catalog) ? catalog : []).map((f) => [f?.id, f]));
  const system = JIRA_SYSTEM.map(([key, label]) => ({ key, label: cut(named.get(key)?.name, WORD_MAX) ?? label }));
  const custom = (Array.isArray(catalog) ? catalog : []).filter((f) => {
    const s = f?.schema ?? {};
    if (!f?.custom || !/^customfield_\d+$/.test(String(f.id))) return false;
    if (s.custom === JIRA_SPRINT || s.custom === JIRA_LABELS) return true;
    if (['option', 'option-with-child', 'version'].includes(s.type)) return true;
    return s.type === 'array' && ['option', 'version', 'component'].includes(s.items);
  }).map((f) => ({ key: String(f.id), label: cut(f.name, WORD_MAX) ?? String(f.id), sprint: f.schema.custom === JIRA_SPRINT }));
  const sprints = custom.filter((f) => f.sprint);
  const wants = new Set((Array.isArray(picked) ? picked : []).map((p) => String(p).toLowerCase()));
  const isPicked = (f) => wants.has(f.key.toLowerCase()) || wants.has(f.label.toLowerCase());
  const rest = custom.filter((f) => !f.sprint).sort((a, b) => (isPicked(b) - isPicked(a)) || a.label.localeCompare(b.label));
  return [system[0], ...sprints, ...system.slice(1), ...rest].slice(0, FACET_MAX + 1).map(({ key, label }) => ({ key, label }));
}

/** The facets a project declares: those its tasks hold a value of, or the ones its binding picks (`facets:` by label or
 *  key, in that order). Each task keeps only the declared ones. */
export function declareFacets(tasks, fields, picked) {
  const used = fields.filter((f) => tasks.some((t) => t.facets?.[f.key]?.length));
  const chosen = Array.isArray(picked) && picked.length
    ? picked.map((p) => used.find((f) => f.key === String(p) || f.label.toLowerCase() === String(p).toLowerCase())).filter(Boolean)
    : used;
  const keys = new Set(chosen.map((f) => f.key));
  for (const t of tasks) if (t.facets) t.facets = Object.fromEntries(Object.entries(t.facets).filter(([k, v]) => keys.has(k) && v.length));
  return [...new Map(chosen.map((f) => [f.key, f])).values()];
}

/** One Jira issue as the facts the file keeps. Fields are named one by one, so nothing private passes by accident.
 *  With `facetFields`, its facets too: each field's values as names (facetValues). */
export function taskRecord(issue, { site, facetFields = null, sprintField = null }) {
  const f = issue?.fields ?? {};
  // Plan 063 S1b: its open sprint, the active one else the nearest future one (lowest id), by name and state only.
  const open = (Array.isArray(sprintField ? f[sprintField] : null) ? f[sprintField] : []).filter((s) => s && typeof s.name === 'string' && ['active', 'future'].includes(s.state));
  const sprint = open.find((s) => s.state === 'active') ?? open.sort((a, b) => Number(a.id) - Number(b.id))[0] ?? null;
  const versions = (Array.isArray(f.fixVersions) ? f.fixVersions : []).map((v) => v?.name).filter(Boolean);
  const record = {
    id: String(issue?.key ?? ''), title: cut(f.summary, TITLE_MAX) ?? '', status: cut(f.status?.name, WORD_MAX),
    category: JIRA_CATEGORY[f.status?.statusCategory?.key] ?? 'todo', priority: cut(f.priority?.name, WORD_MAX),
    type: cut(f.issuetype?.name, WORD_MAX), due: f.duedate ?? null, version: versions.length ? cut(versions.join(', '), WORD_MAX) : null,
    parent: f.parent?.key ?? null, updated: isoOf(f.updated), url: `${String(site).replace(/\/+$/, '')}/browse/${issue?.key}`,
    // Plan 048 D3: a subtask folds into its parent's card; the parent's facts come with the field, so a parent assigned
    // to someone else (not in the list) still has a title, a status and a column.
    subtask: f.issuetype?.subtask === true, parent_title: cut(f.parent?.fields?.summary, TITLE_MAX) ?? null,
    parent_status: cut(f.parent?.fields?.status?.name, WORD_MAX) ?? null,
    parent_category: f.parent?.fields?.status?.statusCategory ? JIRA_CATEGORY[f.parent.fields.status.statusCategory.key] ?? 'todo' : null,
    // Plan 048 D5: a story's subtasks by key only, so the board counts the ones not on the owner's list.
    subtasks: (Array.isArray(f.subtasks) ? f.subtasks : []).map((s) => s?.key).filter((k) => typeof k === 'string' && k).map(String),
    sprint: sprint ? { name: cut(sprint.name, WORD_MAX), state: sprint.state } : null,
  };
  if (facetFields) {
    const facets = {};
    for (const { key } of facetFields) { const v = facetValues(key === 'parent' ? f.parent?.key : f[key]); if (v.length) facets[key] = v; }
    record.facets = facets;
  }
  return record;
}

/** Why this address may not receive the credential, or null. Only https on an Atlassian site, or on Atlassian's gateway
 *  with a cloud id (where scoped tokens are read). */
export function jiraBaseRefusal(base) {
  let u;
  try { u = new URL(String(base)); } catch { return 'is not a URL'; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return 'must be plain https';
  if (JIRA_SITE.test(u.hostname) && u.pathname === '/') return null;
  if (u.hostname === 'api.atlassian.com' && JIRA_GATEWAY.test(u.pathname)) return null;
  return 'must be an Atlassian site or gateway address';
}

/**
 * Every open task of the token's account. The identity is proved first: Jira can answer a search it did not
 * authenticate with an empty 200, which must never read as "no tasks". isLast is reported unreliable and some tokens
 * return a page again, so the list ends only on a missing token, and a repeat fails instead of looping or going short.
 */
/** A Jira client on one base: `get` a path, and `search` every page of a query, failing rather than going short. */
function jiraClient({ base, user, token, fetchFn, pages }) {
  const root = String(base).replace(/\/+$/, '');
  const headers = { Authorization: `Basic ${Buffer.from(`${user}:${token}`).toString('base64')}`, Accept: 'application/json' };
  const get = async (p) => {
    const res = await fetchFn(`${root}${p}`, { headers, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`Jira answered ${res.status}`);
    return res.json();
  };
  const search = async (jql, fields) => {
    const seen = new Set();
    const tokens = new Set();
    const out = [];
    let next = null;
    for (let i = 0; i < pages; i++) {
      const q = new URLSearchParams({ jql, fields: fields.join(','), maxResults: String(PAGE_SIZE) });
      if (next) q.set('nextPageToken', next);
      const body = await get(`/rest/api/3/search/jql?${q}`);
      if (!Array.isArray(body?.issues)) throw new Error('Jira answered without a list of issues');
      const fresh = body.issues.filter((x) => !seen.has(x?.key));
      if (body.issues.length && !fresh.length) throw new Error('Jira repeated a page');
      for (const x of fresh) { seen.add(x.key); out.push(x); }
      next = body.nextPageToken;
      if (!next) return out;
      if (tokens.has(next)) throw new Error('Jira repeated a page token');
      tokens.add(next);
    }
    throw new Error(`more than ${pages * PAGE_SIZE} tasks: the list would be partial`);
  };
  return { get, search };
}

/** The owner's open tasks, as a JQL clause: the base of the list and of every saved filter run on it. */
const ownOpen = (key) => `${key ? `project = "${key}" AND ` : ''}assignee = currentUser() AND statusCategory != Done`;

export async function readJira({ base, site, key, user, token, fetchFn = fetch, pages = PAGES, facetFields = null, sprintField = null }) {
  if (key !== undefined && key !== null && !/^[A-Za-z][A-Za-z0-9_]*$/.test(String(key))) throw new Error('the tracker key is not a Jira project key');
  const jira = jiraClient({ base, user, token, fetchFn, pages });
  await jira.get('/rest/api/3/myself');
  const fields = [...new Set([...JIRA_FIELDS, ...(facetFields ?? []).map((f) => f.key), ...(sprintField ? [sprintField] : [])])];
  return (await jira.search(`${ownOpen(key)} ORDER BY updated DESC`, fields)).map((x) => taskRecord(x, { site, facetFields, sprintField }));
}

/**
 * The saved filters a company already works with, as the owner's open tasks each one holds: the quick filters of the
 * project's board (`board:`), else the token account's favourite filters. Each runs as "<the owner's open tasks> AND
 * (<its query>)", so it only narrows the list; its query is not kept, only its name and the ids. A filter that fails is
 * dropped and said in `error`; the list of tasks never depends on one.
 */
export async function readJiraFilters({ base, key, board, user, token, fetchFn = fetch, pages = PAGES, own }) {
  const jira = jiraClient({ base, user, token, fetchFn, pages });
  const errors = [];
  let saved = [];
  try {
    const body = board !== undefined && board !== null
      ? (await jira.get(`/rest/agile/1.0/board/${board}/quickfilter?maxResults=50`))?.values
      : await jira.get('/rest/api/3/filter/favourite');
    if (!Array.isArray(body)) throw new Error('Jira answered without a list of filters');
    saved = body.filter((f) => f?.name && f?.jql).slice(0, SAVED_MAX);
  } catch (e) { errors.push(`${board ? 'board quick filters' : 'favourite filters'}: ${e.message}`); }
  const mine = new Set(own);
  const filters = [];
  for (const f of saved) {
    const jql = String(f.jql).replace(/\border\s+by\b[\s\S]*$/i, '').trim();
    if (!jql) continue;
    try {
      const keys = (await jira.search(`${ownOpen(key)} AND (${jql})`, ['summary'])).map((x) => String(x.key)).filter((k) => mine.has(k));
      filters.push({ name: cut(f.name, WORD_MAX), ids: keys });
    } catch (e) { errors.push(`${cut(f.name, WORD_MAX)}: ${e.message}`); }
  }
  return { filters, error: errors.length ? cut(errors.join('; '), REASON_MAX) : null };
}

/** Why the project cannot be read as it stands, or null. Checked before any credential is touched or call made. */
function jiraNotConnected(t, egress, env) {
  if (!(Array.isArray(egress) && egress.includes(JIRA_EGRESS))) return `project.yaml egress does not allow ${JIRA_EGRESS}`;
  if (!t.site || !t.user_env || !t.token_env) return 'bindings.tracker needs site, user_env and token_env';
  // The site makes the links and the default base, so the gateway, which has no pages to link to, is no site.
  const siteRefused = jiraBaseRefusal(t.site);
  if (siteRefused) return `bindings.tracker site ${siteRefused}`;
  if (!JIRA_SITE.test(new URL(String(t.site)).hostname)) return 'bindings.tracker site must be an Atlassian site';
  const baseRefused = t.base ? jiraBaseRefusal(t.base) : null;
  if (baseRefused) return `bindings.tracker base ${baseRefused}`;
  if (t.board !== undefined && t.board !== null && !/^\d+$/.test(String(t.board))) return 'bindings.tracker board must be a Jira board number';
  if (t.columns_board !== undefined && t.columns_board !== null && !/^\d+$/.test(String(t.columns_board))) return 'bindings.tracker columns_board must be a Jira board number';
  const missing = [t.user_env, t.token_env].filter((n) => !env[n]);
  return missing.length ? `set ${missing.join(' and ')} in ${SECRETS_FILE}` : null;
}

// --- ClickUp (bindings.tracker: team, token_env) ----------------------------------------------------------------------
const CLICKUP_EGRESS = 'tracker:clickup-api';
// The address is fixed in the code, so no binding can send the credential elsewhere.
const CLICKUP_API = 'https://api.clickup.com/api/v2';
const CLICKUP_CATEGORY = { open: 'todo', custom: 'doing', closed: 'done', done: 'done' };
const CLICKUP_LINK = /^https:\/\/app\.clickup\.com\//;
const dayOf = (msText) => { const m = Number(msText); return msText && Number.isFinite(m) ? new Date(m).toISOString().slice(0, 10) : null; };

/** One ClickUp task as the facts the file keeps, named one by one. Its id is its custom id when it has one, else CU-<id>,
 *  the shape the project's branches carry (plan 027 D5). */
export function clickupRecord(task, { facets = false } = {}) {
  const url = String(task?.url ?? '');
  const updated = Number(task?.date_updated);
  const record = {
    id: String(task?.custom_id ?? `CU-${task?.id ?? ''}`), title: cut(task?.name, TITLE_MAX) ?? '', status: cut(task?.status?.status, WORD_MAX),
    category: CLICKUP_CATEGORY[task?.status?.type] ?? 'todo', priority: cut(task?.priority?.priority, WORD_MAX),
    type: null, due: dayOf(task?.due_date), version: null,
    parent: task?.parent ? `CU-${task.parent}` : null, updated: Number.isFinite(updated) && updated > 0 ? new Date(updated).toISOString() : null, url: CLICKUP_LINK.test(url) ? url : null,
  };
  if (facets) record.facets = clickupFacets(task);
  return record;
}

/** The ClickUp facets the code knows by name; a custom field's is its own name (`cf:<id>`). */
const CLICKUP_FIXED = [['list', 'List'], ['folder', 'Folder'], ['tags', 'Tags'], ['status', 'Status'], ['priority', 'Priority']];

/** A task's facets: its list, its folder (none when the list sits in no folder), its tags, its status and priority, and
 *  each drop-down or labels custom field, named by the field's own options. A person, a text or a number gives nothing. */
function clickupFacets(task) {
  const out = {};
  const put = (k, v) => { const list = facetValues(v); if (list.length) out[k] = list; };
  put('list', task?.list?.name);
  if (task?.folder && !task.folder.hidden) put('folder', task.folder.name);
  put('tags', (Array.isArray(task?.tags) ? task.tags : []).map((x) => x?.name));
  put('status', task?.status?.status);
  put('priority', task?.priority?.priority);
  for (const f of Array.isArray(task?.custom_fields) ? task.custom_fields : []) {
    const options = Array.isArray(f?.type_config?.options) ? f.type_config.options : [];
    const option = (v) => options.find((o) => o?.id === v || (o?.orderindex !== undefined && String(o.orderindex) === String(v)));
    if (f?.type === 'drop_down' && f.value !== undefined && f.value !== null) put(`cf:${f.id}`, option(f.value)?.name);
    if (f?.type === 'labels' && Array.isArray(f.value)) put(`cf:${f.id}`, f.value.map((v) => option(v)?.label ?? option(v)?.name));
  }
  return out;
}

/** The facet fields a list of raw ClickUp tasks holds: the fixed ones, then each option field by its name. */
function clickupFacetFields(raw) {
  const custom = new Map();
  for (const t of raw) for (const f of Array.isArray(t?.custom_fields) ? t.custom_fields : []) {
    if (['drop_down', 'labels'].includes(f?.type) && f.id && !custom.has(`cf:${f.id}`)) custom.set(`cf:${f.id}`, cut(f.name, WORD_MAX) ?? String(f.id));
  }
  return [...CLICKUP_FIXED.map(([key, label]) => ({ key, label })), ...[...custom].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label))].slice(0, FACET_MAX);
}

/**
 * Every open task assigned to the token's account in one workspace. The identity is proved first, and the query names
 * that identity, so an unauthenticated empty answer cannot read as "no tasks". A repeated page or a list longer than the
 * pages allowed fails instead of going short.
 */
export async function readClickup(opts) {
  return (await readClickupAll(opts)).tasks;
}

/**
 * The owner's open tasks, and with `facets` what they can be filtered by, and with `views` the workspace's views, each
 * kept as the ids of the owner's tasks in it (a view that fails is dropped and said in `error`).
 * @returns {Promise<{tasks: object[], fields: {key: string, label: string}[], filters: {name: string, ids: string[]}[], error: string|null}>}
 */
export async function readClickupAll({ team, token, fetchFn = fetch, pages = PAGES, facets = false, views = false }) {
  if (!/^\d+$/.test(String(team))) throw new Error('the tracker team is not a ClickUp workspace id');
  const get = async (url) => {
    const res = await fetchFn(url, { headers: { Authorization: token, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`ClickUp answered ${res.status}`);
    return res.json();
  };
  const me = (await get(`${CLICKUP_API}/user`))?.user?.id;
  if (me === undefined || me === null) throw new Error('ClickUp answered without the token\'s user');
  const seen = new Set();
  const out = [];
  const raw = [];
  const idOf = new Map(); // ClickUp's own id → the id the board shows
  let done = false;
  for (let page = 0; page < pages && !done; page++) {
    const q = new URLSearchParams({ page: String(page), subtasks: 'true', include_closed: 'false' });
    q.append('assignees[]', String(me));
    const body = await get(`${CLICKUP_API}/team/${team}/task?${q}`);
    if (!Array.isArray(body?.tasks)) throw new Error('ClickUp answered without a list of tasks');
    const fresh = body.tasks.filter((x) => !seen.has(x?.id));
    if (body.tasks.length && !fresh.length) throw new Error('ClickUp repeated a page');
    for (const x of fresh) {
      seen.add(x.id);
      const r = clickupRecord(x, { facets });
      if (r.category !== 'done') { out.push(r); raw.push(x); idOf.set(String(x.id), r.id); }
    }
    done = !body.tasks.length || body.last_page === true || body.tasks.length < PAGE_SIZE;
  }
  if (!done) throw new Error(`more than ${pages * PAGE_SIZE} tasks: the list would be partial`);
  const filters = [];
  const errors = [];
  if (views) {
    let list = [];
    try {
      const body = await get(`${CLICKUP_API}/team/${team}/view`);
      if (!Array.isArray(body?.views)) throw new Error('ClickUp answered without a list of views');
      list = body.views.filter((v) => v?.name && /^[\w-]+$/.test(String(v.id)) && !NOT_TASK_VIEWS.has(String(v.type))).slice(0, SAVED_MAX);
    } catch (e) { errors.push(`views: ${e.message}`); }
    for (const v of list) {
      try {
        const ids = new Set();
        let end = false;
        for (let page = 0; page < pages && !end; page++) {
          const body = await get(`${CLICKUP_API}/view/${v.id}/task?page=${page}`);
          if (!Array.isArray(body?.tasks)) throw new Error('ClickUp answered without a list of tasks');
          for (const x of body.tasks) if (idOf.has(String(x?.id))) ids.add(idOf.get(String(x.id)));
          end = !body.tasks.length || body.last_page !== false;
        }
        // A view holds everyone's tasks: one cut short would hide the owner's tasks on its later pages when picked.
        if (!end) throw new Error(`more than ${pages} pages`);
        filters.push({ name: cut(v.name, WORD_MAX), ids: [...ids] });
      } catch (e) { errors.push(`${cut(v.name, WORD_MAX)}: ${e.message}`); }
    }
  }
  return { tasks: out, fields: facets ? clickupFacetFields(raw) : [], filters, error: errors.length ? cut(errors.join('; '), REASON_MAX) : null };
}

function clickupNotConnected(t, egress, env) {
  if (!(Array.isArray(egress) && egress.includes(CLICKUP_EGRESS))) return `project.yaml egress does not allow ${CLICKUP_EGRESS}`;
  if (!t.team || !t.token_env) return 'bindings.tracker needs team and token_env';
  if (t.columns_list !== undefined && t.columns_list !== null && !/^\d+$/.test(String(t.columns_list))) return 'bindings.tracker columns_list must be a ClickUp list number';
  return env[t.token_env] ? null : `set ${t.token_env} in ${SECRETS_FILE}`;
}

/** A Jira project: its site's facet fields (a failure leaves the system ones), its tasks, and its saved filters. */
async function readJiraProject(t, env, fetchFn) {
  const base = t.base ?? t.site;
  const cred = { user: env[t.user_env], token: env[t.token_env] };
  const errors = [];
  let fields = jiraFacetFields([]);
  let sprintField = null; // plan 063 S1b: the site's sprint field, by its schema
  try {
    const catalog = await jiraClient({ base, ...cred, fetchFn, pages: PAGES }).get('/rest/api/3/field');
    if (!Array.isArray(catalog)) throw new Error('Jira answered without a list of fields');
    fields = jiraFacetFields(catalog, t.facets);
    sprintField = catalog.find((f) => f?.schema?.custom === JIRA_SPRINT && /^customfield_\d+$/.test(String(f.id)))?.id ?? null;
  } catch (e) { errors.push(`fields: ${e.message}`); }
  const tasks = await readJira({ base, site: t.site, key: t.key, ...cred, fetchFn, facetFields: fields, sprintField });
  const facets = declareFacets(tasks, fields, t.facets);
  const saved = await readJiraFilters({ base, key: t.key, board: t.board, ...cred, fetchFn, own: tasks.map((x) => x.id) });
  // Its own key, so naming the board whose columns v2 draws never changes the quick filters `board` picks (review 1, 6).
  const board = t.columns_board !== undefined && t.columns_board !== null ? await readJiraColumns({ base, key: t.key, board: t.columns_board, ...cred, fetchFn }) : { columns: [], error: null };
  return { tasks, facets, filters: saved.filters, columns: board.columns, columns_error: board.error, error: [...errors, saved.error].filter(Boolean).join('; ') || null };
}

/**
 * Plan 063 S1: the board's own columns, in its order, each with the names of the statuses it holds, so the cockpit draws
 * the board the team sees. The board answers status ids; the project's statuses (every status of the site without a
 * key) name them, and an id no answer names is dropped. A failure gives no columns and a reason; the list never waits.
 */
export async function readJiraColumns({ base, key, board, user, token, fetchFn = fetch }) {
  const jira = jiraClient({ base, user, token, fetchFn, pages: 1 });
  try {
    const cols = (await jira.get(`/rest/agile/1.0/board/${board}/configuration`))?.columnConfig?.columns;
    if (!Array.isArray(cols)) throw new Error('Jira answered without columns');
    const body = await jira.get(key ? `/rest/api/3/project/${encodeURIComponent(key)}/statuses` : '/rest/api/3/status');
    if (!Array.isArray(body)) throw new Error('Jira answered without statuses');
    // A project answers its statuses per issue type; the site answers one flat list.
    const names = new Map(body.flatMap((x) => (Array.isArray(x?.statuses) ? x.statuses : [x])).filter((s) => s?.id && s?.name).map((s) => [String(s.id), cut(s.name, WORD_MAX)]));
    const columns = cols.filter((c) => c?.name).map((c) => ({ name: cut(c.name, WORD_MAX), statuses: [...new Set((Array.isArray(c.statuses) ? c.statuses : []).map((s) => names.get(String(s?.id))).filter(Boolean))] }));
    return { columns, error: null };
  } catch (e) { return { columns: [], error: `board columns: ${e.message}` }; }
}

/**
 * Plan 063 S5: a ClickUp list's statuses in their order, one column each, so v2 draws the board the team sees. A failure
 * gives no columns and a reason; the list of tasks never waits on it.
 */
export async function readClickupColumns({ list, token, fetchFn = fetch }) {
  try {
    const res = await fetchFn(`${CLICKUP_API}/list/${list}`, { headers: { Authorization: token, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`ClickUp answered ${res.status}`);
    const statuses = (await res.json())?.statuses;
    if (!Array.isArray(statuses)) throw new Error('ClickUp answered without statuses');
    const names = statuses.filter((s) => s?.status).sort((a, b) => Number(a.orderindex ?? 0) - Number(b.orderindex ?? 0)).map((s) => cut(s.status, WORD_MAX));
    return { columns: [...new Set(names)].map((name) => ({ name, statuses: [name] })), error: null };
  } catch (e) { return { columns: [], error: `list columns: ${e.message}` }; }
}

async function readClickupProject(t, env, fetchFn) {
  const r = await readClickupAll({ team: t.team, token: env[t.token_env], fetchFn, facets: true, views: true });
  const cols = t.columns_list !== undefined && t.columns_list !== null ? await readClickupColumns({ list: t.columns_list, token: env[t.token_env], fetchFn }) : { columns: [], error: null };
  return { tasks: r.tasks, facets: declareFacets(r.tasks, r.fields, t.facets), filters: r.filters, columns: cols.columns, columns_error: cols.error, error: r.error };
}

// --- the tickets the sessions cite (plan 043) -------------------------------------------------------------------------
const CITED_READS = 40; // per project and sync: a settled ticket already held is not read again, the rest come next time
const JIRA_KEY = /^([A-Za-z][A-Za-z0-9_]*)-(\d+)$/;
const CLICKUP_OWN = /^CU-([0-9a-z]+)$/i;
const ownIdOf = (url) => { const m = /^https:\/\/app\.clickup\.com\/t\/([0-9a-z]+)$/i.exec(String(url ?? '')); return m ? `CU-${m[1]}` : null; };

/** The ticket folders, from every project, of this tracker's keys that its list (`own`) lacks: a Jira key of one of the
 *  prefixes; for ClickUp a custom id of one of the prefixes, or a task's own id (CU-<id>) from this project's folders
 *  only (`home`): an own id names no company, so another project's could be another company's task. Each once. */
export function citedIds(subjects, { kind, prefixes = [], own = new Set(), home = null }) {
  const pre = new Set(prefixes.map((x) => String(x).toLowerCase()));
  const out = new Map();
  for (const s of subjects) {
    const m = JIRA_KEY.exec(s);
    const cu = kind === 'clickup' && CLICKUP_OWN.test(s) && (!home || home.has(s));
    const id = cu ? `CU-${CLICKUP_OWN.exec(s)[1]}` : m && pre.has(m[1].toLowerCase()) ? s.toUpperCase() : null;
    if (id && !own.has(id.toUpperCase()) && !out.has(id.toUpperCase())) out.set(id.toUpperCase(), id);
  }
  return [...out.values()];
}

/** A cited ticket as the file keeps it: whose it is (me, other or none) and the other person's display name only. */
const citedRecord = ({ id, title, status, category, url }, assignee, owner) => ({ id, title, status, category, assignee, owner: assignee === 'other' ? cut(owner, WORD_MAX) : null, url });

/** Reads each Jira key on its own (a missing key fails a JQL list whole): null for one that cannot be read. */
async function readJiraCited(t, env, fetchFn, ids) {
  const jira = jiraClient({ base: t.base ?? t.site, user: env[t.user_env], token: env[t.token_env], fetchFn, pages: PAGES });
  const me = (await jira.get('/rest/api/3/myself'))?.accountId;
  if (!me) throw new Error('Jira answered without the token\'s account');
  const out = new Map();
  for (const id of ids) {
    try {
      const x = await jira.get(`/rest/api/3/issue/${encodeURIComponent(id)}?fields=summary,status,assignee`);
      const a = x?.fields?.assignee;
      out.set(id, citedRecord({ ...taskRecord(x, { site: t.site }), id }, !a ? 'none' : a.accountId === me ? 'me' : 'other', a?.displayName));
    } catch { out.set(id, null); }
  }
  return out;
}

async function readClickupCited(t, env, fetchFn, ids) {
  const get = async (url) => {
    const res = await fetchFn(url, { headers: { Authorization: env[t.token_env], Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`ClickUp answered ${res.status}`);
    return res.json();
  };
  const me = (await get(`${CLICKUP_API}/user`))?.user?.id;
  if (me === undefined || me === null) throw new Error('ClickUp answered without the token\'s user');
  const out = new Map();
  for (const id of ids) {
    const own = CLICKUP_OWN.exec(id);
    const url = own ? `${CLICKUP_API}/task/${own[1]}` : `${CLICKUP_API}/task/${encodeURIComponent(id)}?custom_task_ids=true&team_id=${encodeURIComponent(t.team)}`;
    try {
      const x = await get(url);
      // A task of another workspace is another company's: never kept under this one.
      if (x?.team_id !== undefined && x?.team_id !== null && String(x.team_id) !== String(t.team)) { out.set(id, null); continue; }
      const people = Array.isArray(x?.assignees) ? x.assignees : [];
      const assignee = !people.length ? 'none' : people.some((p) => String(p?.id) === String(me)) ? 'me' : 'other';
      out.set(id, citedRecord({ ...clickupRecord(x), id }, assignee, people[0]?.username));
    } catch { out.set(id, null); }
  }
  return out;
}

/** Each adapter's read gives { tasks, facets: [{key, label}], filters: [{name, ids}], error }: the same shape for every
 *  tracker, so the cockpit draws a project's filters from its file and knows no tracker. `cite` reads cited tickets by id. */
const ADAPTERS = {
  jira: { notConnected: jiraNotConnected, read: readJiraProject, cite: readJiraCited },
  clickup: { notConnected: clickupNotConnected, read: readClickupProject, cite: readClickupCited },
};

/** The cited tickets to keep. A settled one held from the last file stays as it was; the others are read within the
 *  budget, never read first, then the longest unread (`read`: the last try), so one that cannot be read never holds
 *  the budget. One that cannot be read keeps what the file had, or stays as an id with no assignee, so its turn moves
 *  on. When the identity cannot be proved, the held list stays as it was. Never fails the list. */
async function citedOf(adapter, t, env, fetchFn, ids, held, now) {
  const heldOf = (id) => held.get(id.toUpperCase());
  const open = ids.filter((id) => !(heldOf(id)?.category === 'done' && heldOf(id)?.assignee));
  const ask = [...open].sort((x, y) => String(heldOf(x)?.read ?? '').localeCompare(String(heldOf(y)?.read ?? ''))).slice(0, CITED_READS);
  let read = null;
  try { if (ask.length) read = await adapter.cite(t, env, fetchFn, ask); } catch { /* the identity could not be proved: keep what was held */ }
  const at = now.toISOString();
  return ids.map((id) => {
    if (!read?.has(id)) return heldOf(id) ?? null;
    const r = read.get(id);
    return r ? { ...r, read: at } : { ...(heldOf(id) ?? { id, title: null, status: null, category: null, assignee: null, owner: null, url: null }), read: at };
  }).filter(Boolean);
}

// --- the sync ---------------------------------------------------------------------------------------------------------

/** A failure in one line for the file and the console: the credential's values never pass, whatever the error says. */
function reasonOf(e, secrets) {
  const code = e?.cause?.code ? ` (${e.cause.code})` : '';
  let t = `${String(e?.message ?? e).split('\n')[0]}${code}`;
  for (const s of secrets) if (s) t = t.replaceAll(s, '<redacted:credential>');
  return redactText(t).slice(0, REASON_MAX);
}

function lastOf(file) {
  try {
    const y = parseFlowYaml(fs.readFileSync(file, 'utf8'));
    return { tasks: Array.isArray(y?.tasks) ? y.tasks : [], synced: y?.synced ?? null, facets: Array.isArray(y?.facets) ? y.facets : [], filters: Array.isArray(y?.filters) ? y.filters : [], cited: Array.isArray(y?.cited) ? y.cited : [], columns: Array.isArray(y?.columns) ? y.columns : [], columns_error: y?.columns_error ?? null };
  } catch { return { tasks: [], synced: null, facets: [], filters: [], cited: [], columns: [], columns_error: null }; }
}

// --- one company's key, one company's projects (owner, 2026-11-11; R-ACCT-01) ------------------------------------------

const ACCOUNT_MAP = process.env.EOS_ACCOUNT_MAP || path.join(os.homedir(), '.claude', 'account-map.json');

/** The user-level account map, or {} when there is none: then no two projects count as one company. */
export function readAccounts(file = ACCOUNT_MAP) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
}

const slashes = (s) => String(s ?? '').toLowerCase().replace(/\\/g, '/').replace(/:/g, '/');

/** The work context of a project in the account map: by its repositories' remotes, then by their paths; null if none. */
export function contextOfProject(p, accounts) {
  const remotes = (p.repos ?? []).map((r) => slashes(r.remote)).filter(Boolean);
  const paths = (p.repos ?? []).flatMap((r) => r.paths ?? []).map((x) => `${slashes(x)}/`);
  for (const [name, c] of Object.entries(accounts?.contexts ?? {})) {
    if ((c.remotes ?? []).some((r) => remotes.some((x) => x.includes(slashes(r))))) return name;
  }
  for (const [name, c] of Object.entries(accounts?.contexts ?? {})) {
    if ((c.paths ?? []).some((r) => paths.some((x) => x.startsWith(slashes(r))))) return name;
  }
  return null;
}

/** Why each project may not use its tracker credential: a key another project names too, unless both are of one known
 *  work context. A company's token then never reads, or is shown as, another company's tasks. Map of project id → reason. */
export function credentialClashes(entries, accounts) {
  const byKey = new Map();
  for (const e of entries) for (const k of e.keys) byKey.set(k, [...(byKey.get(k) ?? []), e]);
  const out = new Map();
  for (const e of entries) {
    const shared = e.keys.filter((k) => byKey.get(k).some((o) => o !== e && (!e.context || o.context !== e.context)));
    if (!shared.length) continue;
    const others = [...new Set(shared.flatMap((k) => byKey.get(k)).filter((o) => o !== e).map((o) => `"${o.name}"`))];
    out.set(e.id, `${shared.join(', ')} ${shared.length > 1 ? 'are' : 'is'} also bound by project ${others.join(', ')} of another work context, or of one the account map does not name: give each company its own key in the secrets file`);
  }
  return out;
}

/**
 * Sync every registered project (or one) through `fetchFn`, with the credential the project's binding names in `env`.
 * `accounts`: the account map whose work contexts may share a key; none by default, so any shared key is refused.
 * Returns { written: [{project, tasks}], failed: [{project, reason}], skipped: [{project, reason}] }.
 */
export async function syncVault({ vault, fetchFn = fetch, env = process.env, now = new Date(), project, dryRun = false, accounts = {} }) {
  const written = [];
  const failed = [];
  const skipped = [];
  const all = loadProjects(vault).map((p) => ({ p, yaml: parseSubset(fs.readFileSync(path.join(vault, 'projects', p.dir, 'project.yaml'), 'utf8')) }));
  // Every project counts here, also when one is asked for: the clash is between two bindings, whichever runs.
  const clashes = credentialClashes(all.filter(({ yaml }) => ADAPTERS[yaml?.bindings?.tracker?.kind]).map(({ p, yaml }) => ({
    id: p.id, name: yaml.name ?? p.id, context: contextOfProject(p, accounts),
    keys: [yaml.bindings.tracker.user_env, yaml.bindings.tracker.token_env].filter(Boolean).map(String),
  })), accounts);
  // Every project's ticket folders: a session filed under another project still cites this tracker's key (plan 043).
  const subjectsOf = (p) => { try { return fs.readdirSync(path.join(vault, 'projects', p.dir, 'tickets'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return []; } };
  const subjects = all.flatMap(({ p }) => subjectsOf(p));
  for (const { p, yaml } of all) {
    if (project && project !== p.id && project !== p.dir) continue;
    const t = yaml?.bindings?.tracker;
    if (!t?.kind || t.kind === 'none') continue;
    const adapter = ADAPTERS[t.kind];
    if (!adapter) { skipped.push({ project: p.id, reason: `${t.kind}: no adapter` }); continue; }
    const file = path.join(vault, 'projects', p.dir, 'tickets', TRACKER_FILE);
    const save = (body) => { if (!dryRun) writeAtomic(file, toYaml({ project: p.id, source: t.kind, ...body }, { header: HEADER })); };
    const fail = (reason) => {
      failed.push({ project: p.id, reason });
      const last = lastOf(file);
      save({ synced: last.synced, failed_at: now.toISOString(), error: reason, facets: last.facets, filters: last.filters, filter_error: null, columns: last.columns, columns_error: last.columns_error, tasks: last.tasks, cited: last.cited });
    };
    // A shared key's last list may be another company's tasks: it is dropped, never kept as "the last good one".
    const clash = clashes.get(p.id);
    if (clash) {
      failed.push({ project: p.id, reason: `not connected: ${clash}` });
      save({ synced: null, failed_at: now.toISOString(), error: `not connected: ${clash}`, facets: [], filters: [], filter_error: null, columns: [], columns_error: null, tasks: [], cited: [] });
      continue;
    }
    const blocked = adapter.notConnected(t, yaml.egress, env);
    if (blocked) { fail(`not connected: ${blocked}`); continue; }
    try {
      const r = await adapter.read(t, env, fetchFn);
      // A ClickUp task on the list goes by its custom id: its own id, in its link, is the same task.
      const own = new Set(r.tasks.flatMap((x) => [String(x.id), ownIdOf(x.url)].filter(Boolean).map((k) => k.toUpperCase())));
      const ids = citedIds(subjects, { kind: t.kind, prefixes: [...p.prefixes, ...(t.key ? [t.key] : [])], own, home: new Set(subjectsOf(p)) });
      const held = new Map(lastOf(file).cited.map((c) => [String(c.id).toUpperCase(), c]));
      const cited = await citedOf(adapter, t, env, fetchFn, ids, held, now);
      save({ synced: now.toISOString(), failed_at: null, error: null, facets: r.facets, filters: r.filters, filter_error: r.error ? reasonOf({ message: r.error }, [env[t.token_env], env[t.user_env]]) : null, columns: r.columns ?? [], columns_error: r.columns_error ? reasonOf({ message: r.columns_error }, [env[t.token_env], env[t.user_env]]) : null, tasks: r.tasks, cited });
      written.push({ project: p.id, tasks: r.tasks.length });
    } catch (e) { fail(reasonOf(e, [env[t.token_env], env[t.user_env]])); }
  }
  return { written, failed, skipped };
}

async function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  if (argv.includes('--help')) { console.log('usage: sync.mjs [--project <id>] [--dry-run] [--json]'); return 0; }
  const vault = locateVault({ core: CORE }).vault;
  // Plan 063 S5 review: under --json a failure is the one line too, so the cockpit shows why, redacted.
  const fault = (msg) => { if (argv.includes('--json')) console.log(JSON.stringify({ error: redactText(msg) })); console.error(`tracker-sync: ${msg}`); };
  if (!vault) { fault('no Vault (set EOS_VAULT or write local/vault.path)'); return 2; }
  const dryRun = argv.includes('--dry-run');
  try {
    const r = await syncVault({ vault, env: withSecrets(process.env), project: opt('--project'), dryRun, accounts: readAccounts() });
    // Plan 063 S5: the cockpit's connection test reads this one line; the reasons are already redacted.
    if (argv.includes('--json')) { console.log(JSON.stringify(r)); return r.failed.length ? 1 : 0; }
    console.log(`tracker-sync: ${r.written.reduce((s, w) => s + w.tasks, 0)} task(s) in ${r.written.length} project(s)${dryRun ? ' (dry run, nothing written)' : ''} · ${r.failed.length} failed · ${r.skipped.length} skipped`);
    for (const w of r.written) console.log(`  ${w.project}: ${w.tasks}`);
    for (const f of r.failed) console.log(`  failed ${f.project}: ${f.reason}`);
    for (const s of r.skipped) console.log(`  skipped ${s.project}: ${s.reason}`);
    return r.failed.length ? 1 : 0;
  } catch (e) { fault(e.message); return 1; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(SELF)) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
