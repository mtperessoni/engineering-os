// The Vault's layout: subject folders, digest files, a subject's kind, a project's name and repositories, and the
// project a folder resolves to.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parse as parseSubset } from '../../lib/yaml-subset.mjs';
import { resolveProject } from '../../which-lite.mjs';
import { parseFlowYaml } from '../../run-log/flow-yaml.mjs';
import { connectSteps, sourceWhere } from '../shared/connect.mjs';
import { planTasks } from './core.mjs';
import { TASK_KEY } from '../shared/tasks.mjs';
import { cached, filesIn, isoOf, num, str, subdirs } from './read.mjs';

export function defaultProjectOf(vault, cwd, hint, cache) {
  const memo = cache.projects ??= new Map();
  const key = `${cwd}|${hint ?? ''}`;
  if (memo.has(key)) return memo.get(key);
  let id = '_unregistered';
  try {
    let r = resolveProject({ vault, cwd: cwd || os.tmpdir(), hint });
    if (r.status !== 0 && hint) r = resolveProject({ vault, cwd: cwd || os.tmpdir() });
    id = r.status === 0 ? r.project.id : r.status === 2 ? '_ambiguous' : '_unregistered';
  } catch { /* unregistered */ }
  memo.set(key, id);
  return id;
}

/** Subject folders: <Vault>/projects/<p>/tickets/<s>/ (plan 011), and <Vault>/tickets/<p>/<s>/ (plan 009) while a
 *  Vault still has it. The first layout wins when both hold the same subject. */
export function subjectDirs(vault) {
  const out = new Map();
  const pr = path.join(vault, 'projects');
  for (const p of subdirs(pr)) for (const s of subdirs(path.join(pr, p, 'tickets'))) out.set(`${p}/${s}`, { project: p, subject: s, dir: path.join(pr, p, 'tickets', s) });
  const t = path.join(vault, 'tickets');
  for (const p of subdirs(t)) for (const s of subdirs(path.join(t, p))) if (!out.has(`${p}/${s}`)) out.set(`${p}/${s}`, { project: p, subject: s, dir: path.join(t, p, s) });
  return [...out.values()];
}

/** Digest files and notes: <subject folder>/logs/*.yaml. */
export function digestFiles(vault) {
  const out = [];
  for (const { project, subject, dir } of subjectDirs(vault)) {
    const logs = path.join(dir, 'logs');
    for (const f of filesIn(logs, /\.yaml$/)) out.push({ file: path.join(logs, f), project, subject, notes: f === 'notes.yaml' });
  }
  return out;
}

/** The kind of a subject from the run log's naming (log.mjs subjectOf): plan-NNN, pr-<repo>-<n>, WIP-<branch>,
 *  adhoc-<repo>-<day>, else a ticket key or a title slug. */
export function subjectKind(subject) {
  const s = String(subject ?? '');
  return /^plan-/.test(s) ? 'plan' : /^pr-/.test(s) ? 'pr' : /^WIP-/.test(s) ? 'branch' : /^adhoc-/.test(s) ? 'adhoc' : 'ticket';
}

const PR_STATES = new Set(['draft', 'open', 'merged', 'closed']);
const ONE_OF = (v, set, d) => (set.has(v) ? v : d);
const CI = new Set(['green', 'red', 'pending', 'none']);
const REVIEW = new Set(['approved', 'changes_requested', 'review_required', 'none']);
const PR_ROLES = new Set(['author', 'committer', 'reviewer']);
export const OWNER_FILE = 'owner.yaml';
const MARK_WHO = new Set(['you', 'local', 'other', 'unassigned']);
const MARK_ROLE = new Set(['owner', 'reviewer', 'support']);

/** The owner's own mark of whose work a task is (<subject folder>/owner.yaml, written by the cockpit, plan 043 D6):
 *  { who, role, name, at }, or null without a readable one. */
export function readOwnerMark(dir, cache) {
  const r = cached(cache, path.join(dir, OWNER_FILE), (t) => parseFlowYaml(t)).value;
  if (!r || typeof r !== 'object' || !MARK_WHO.has(r.who)) return null;
  return { who: r.who, role: ONE_OF(r.role, MARK_ROLE, null), name: str(r.name), at: isoOf(r.at) };
}

export const LINK_FILE = 'link.yaml';
/** A ticket's key, or a plan's number: what a link may name (plan 047 D6). */
export const LINK_KEY = { test: (key) => TASK_KEY.test(key) || /^plan-\d+$/.test(key) };
/** The owner's link of a subject to a ticket (<subject folder>/link.yaml, written by the cockpit, plan 047 D6): { ticket,
 *  at }, a ticket key in capitals or a plan's number, or null without a readable one. It wins over every automatic join. */
export function readLinkMark(dir, cache) {
  const r = cached(cache, path.join(dir, LINK_FILE), (t) => parseFlowYaml(t)).value;
  const key = typeof r?.ticket === 'string' ? r.ticket.trim() : '';
  if (!LINK_KEY.test(key)) return null;
  return { ticket: /^plan-/i.test(key) ? key.toLowerCase() : key.toUpperCase(), at: isoOf(r.at) };
}

/** A task's pull requests as the code host reported them (<subject folder>/remote.yaml, tools/pr-sync, plan 015):
 *  { synced, prs }, each PR coerced; an entry with an unknown state is dropped. null without a readable file. */
export function readRemote(dir, cache, file = 'remote.yaml') {
  const r = cached(cache, path.join(dir, file), (t) => parseFlowYaml(t));
  if (!r.value || typeof r.value !== 'object' || !Array.isArray(r.value.prs)) return null;
  const prs = r.value.prs.filter((p) => p && typeof p === 'object' && PR_STATES.has(p.state) && Number.isFinite(Number(p.number))).map((p) => ({
    repo: str(p.repo), number: num(p.number), title: str(p.title), url: str(p.url), state: p.state,
    ci: ONE_OF(p.ci, CI, 'none'), review: ONE_OF(p.review, REVIEW, 'none'), branch: str(p.branch),
    created: isoOf(p.created), updated: isoOf(p.updated), merged: isoOf(p.merged), closed: isoOf(p.closed),
    // Whose PR it is and your part in it (plan 043): null when the sync could not tell.
    author: str(p.author), mine: typeof p.mine === 'boolean' ? p.mine : null, role: ONE_OF(p.role, PR_ROLES, null),
    // Plan 063 S3: an open PR's unresolved threads by others, a count; null when the sync has not counted them.
    pending: Number.isInteger(p.pending) && p.pending >= 0 ? p.pending : null,
    // Absent means the sync has not read its history yet; an empty list, that it read and found nothing.
    ...(Array.isArray(p.events) ? { events: p.events.filter((e) => e && typeof e === 'object').map((e) => ({ kind: str(e.kind), at: isoOf(e.at), by: str(e.by), sha: str(e.sha) })) } : {}),
  }));
  return { synced: isoOf(r.value.synced), prs };
}

/** Plan 048 D8: the open PRs by others that wait for your review (tools/pr-sync `_reviews.yaml`, beside the subject
 *  folders): { synced, prs }, open ones only, each as readRemote coerces a PR; null when the file is missing or unreadable. */
export function readReviews(vault, dir, cache) {
  const r = readRemote(path.join(vault, 'projects', dir, 'tickets'), cache, '_reviews.yaml');
  return r ? { synced: r.synced, prs: r.prs.filter((p) => p.state === 'open') } : null;
}

/** Plan 063 S3: your open PRs on a ticket with no subject folder yet (tools/pr-sync `_open-prs.yaml`): { synced, prs },
 *  open and draft ones; null when the file is missing or unreadable. */
export function readOpenPrs(vault, dir, cache) {
  const r = readRemote(path.join(vault, 'projects', dir, 'tickets'), cache, '_open-prs.yaml');
  return r ? { synced: r.synced, prs: r.prs.filter((p) => p.state === 'open' || p.state === 'draft') } : null;
}

const CATEGORY = new Set(['todo', 'doing', 'done']);
const TRACKER_FILE = '_tracker.yaml';
const strings = (v) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
/** A task's facets as the file wrote them: each key a list of names (shared/filters.mjs). */
const facetsOf = (f) => (f && typeof f === 'object' && !Array.isArray(f) ? Object.fromEntries(Object.entries(f).map(([k, v]) => [k, strings(v)]).filter(([, v]) => v.length)) : {});
const trackerTask = (t) => ({ id: str(t.id), title: str(t.title), status: str(t.status), category: ONE_OF(t.category, CATEGORY, 'todo'), priority: str(t.priority), type: str(t.type),
  due: str(t.due), version: str(t.version), parent: str(t.parent), updated: isoOf(t.updated), url: str(t.url), facets: facetsOf(t.facets),
  // Plan 048 D3: a subtask folds into its parent, whose facts come with it; a story names its subtasks by key.
  subtask: t.subtask === true, parent_title: str(t.parent_title), parent_status: str(t.parent_status), parent_category: ONE_OF(t.parent_category, CATEGORY, null), subtask_keys: strings(t.subtasks),
  // Plan 063 S1b: its open sprint, active or future.
  sprint: str(t.sprint?.name) ? { name: str(t.sprint.name), state: ONE_OF(t.sprint.state, SPRINT_STATE, 'future') } : null });
const SPRINT_STATE = new Set(['active', 'future']);

const ASSIGNEE = new Set(['me', 'other', 'none']);
/** The tickets the sessions cite that the owner's list lacks, with whose they are (tools/tracker-sync, plan 043). */
const citedOf = (list) => (Array.isArray(list) ? list : []).filter((c) => str(c?.id)).map((c) => ({
  id: str(c.id), title: str(c.title), status: str(c.status), category: ONE_OF(c.category, CATEGORY, null),
  assignee: ONE_OF(c.assignee, ASSIGNEE, null), owner: str(c.owner), url: str(c.url), read: isoOf(c.read),
}));

/** A project's source of truth for what its tasks are (plan 032): `bindings.tasks` for plans in its repository, read
 *  live, or the file tools/tracker-sync wrote for its `bindings.tracker`. state: ok | not_connected | failed (the list
 *  is then the last good one) | none. A source that cannot be read says why: it never reads as "nothing to do". */
export function taskSource(vault, p, cache, { secrets = secretNames(cache) } = {}) {
  const base = { project: p.id, source: null, state: 'none', synced: null, error: null, tasks: [], where: null, keys: [], steps: [], facets: [], filters: [], filter_error: null, cited: [], columns: [], columns_error: null };
  const yaml = cached(cache, path.join(vault, 'projects', p.dir, 'project.yaml'), (t) => parseSubset(t)).value;
  const bound = yaml?.bindings;
  if (bound?.tasks?.source === 'plans') {
    const dirs = Array.isArray(bound.tasks.dirs) ? bound.tasks.dirs : ['changes'];
    const root = (yaml.repos?.[bound.tasks.repo]?.paths ?? []).find((x) => !x.includes('*'));
    const found = root ? dirs.filter((d) => fs.existsSync(path.join(root, d))) : [];
    if (!found.length) return { ...base, source: 'plans', state: 'failed', error: `no ${dirs.join(', ')} folder in repository ${bound.tasks.repo}` };
    return { ...base, source: 'plans', state: 'ok', tasks: planTasks(root, found) };
  }
  const kind = bound?.tracker?.kind;
  if (!kind || kind === 'none') return base;
  // Which source and which keys, always; the steps to connect it while it is not (shared/connect.mjs).
  const guide = (error) => connectSteps({ tracker: bound.tracker, egress: yaml.egress, secrets, dir: p.dir, error });
  const bind = { ...base, source: kind, ...sourceWhere(bound.tracker) };
  const r = cached(cache, path.join(vault, 'projects', p.dir, 'tickets', TRACKER_FILE), (t) => parseFlowYaml(t)).value;
  if (!r || typeof r !== 'object') return { ...bind, state: 'not_connected', error: 'not read yet', steps: guide(null) };
  const error = str(r.error);
  const state = !error ? 'ok' : /^not connected/.test(error) ? 'not_connected' : 'failed';
  // What its tasks can be filtered by and its saved filters, as its own tracker said (tools/tracker-sync).
  const facets = (Array.isArray(r.facets) ? r.facets : []).filter((f) => str(f?.key)).map((f) => ({ key: str(f.key), label: str(f.label) ?? str(f.key) }));
  const filters = (Array.isArray(r.filters) ? r.filters : []).filter((f) => str(f?.name)).map((f) => ({ name: str(f.name), ids: strings(f.ids) }));
  // Plan 063 S1: the board's own columns, in its order, with the status names each holds.
  const columns = (Array.isArray(r.columns) ? r.columns : []).filter((c) => str(c?.name)).map((c) => ({ name: str(c.name), statuses: strings(c.statuses) }));
  return { ...bind, state, synced: isoOf(r.synced), error, steps: state === 'not_connected' ? guide(error) : [], facets, filters, filter_error: str(r.filter_error), columns, columns_error: str(r.columns_error),
    tasks: (Array.isArray(r.tasks) ? r.tasks : []).filter((t) => t?.id).map(trackerTask), cited: citedOf(r.cited) };
}

const SECRETS_FILE = path.join(os.homedir(), '.config', 'engineering-os', 'secrets.env');
/** The key names the secrets file gives a value, so a guide can say which step is done. Values are never kept. */
function secretNames(cache) {
  const names = cached(cache, SECRETS_FILE, (text) => new Set(text.split(/\r?\n/).map((l) => /^\s*([A-Za-z_]\w*)\s*=\s*\S/.exec(l)?.[1]).filter(Boolean))).value;
  return new Set([...(names ?? []), ...Object.keys(process.env)]);
}

/** A project's display name (`name` in its project.yaml) and its repositories named by their remote's last segment,
 *  read at run time from the Vault: Core never holds these names. */
export function projectMeta(vault, p, cache) {
  if (!p) return { name: null, repos: [], folder: null, launch: { repos: [], default_repo: null, types: {} } };
  const r = cached(cache, path.join(vault, 'projects', p.dir, 'project.yaml'), (t) => parseSubset(t));
  const name = str(r.value?.name);
  // Plan 063 S5: the review host is the remote's host, the one pr-sync reads (the remote comes normalised: host/owner/repo).
  const hostOf = (remote) => /^([a-z0-9.-]+\.[a-z]{2,})\//i.exec(String(remote || ''))?.[1].toLowerCase() ?? null;
  const repos = p.repos.map((x) => ({ key: x.key, name: (String(x.remote || '').replace(/\.git$/, '').split(/[\\/]/).filter(Boolean).at(-1)) || x.key, host: hostOf(x.remote) }));
  return { name, repos, folder: folderOf(p), launch: launchOf(p, r.value?.bindings?.launch, repos) };
}

/** Plan 063 S2: where a play may start: each repository's first folder that is not a pattern, and the type map
 *  (`bindings.launch`: `default_repo`, `types: {<repo key>: [<task type>, …]}`). */
function launchOf(p, bound, repos) {
  const folders = p.repos.map((x) => {
    const at = (x.paths ?? []).find((f) => typeof f === 'string' && !f.includes('*'));
    return at ? { key: x.key, name: repos.find((y) => y.key === x.key)?.name ?? x.key, path: at } : null;
  }).filter(Boolean);
  const types = bound?.types && typeof bound.types === 'object' && !Array.isArray(bound.types)
    ? Object.fromEntries(Object.entries(bound.types).filter(([k]) => folders.some((f) => f.key === k)).map(([k, v]) => [k, strings(v)])) : {};
  const def = str(bound?.default_repo);
  return { repos: folders, default_repo: def && folders.some((f) => f.key === def) ? def : null, types };
}

/** The folder name of a project's main repository: the last segment of its first path that is not a pattern. The
 *  cockpit addresses a project by it (owner, 2026-11-09); the id stays in the Vault's paths and the run ids. */
function folderOf(p) {
  for (const r of p.repos ?? []) {
    const at = (r.paths ?? []).find((x) => typeof x === 'string' && !x.includes('*'));
    const seg = at?.split(/[\\/]/).filter(Boolean).at(-1);
    if (seg) return seg;
  }
  return null;
}
