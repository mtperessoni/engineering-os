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
import { parse as parseSubset } from '../lib/yaml-subset.mjs';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { redactText, toYaml } from '../run-log/log.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const SELF = import.meta.filename;
export const TRACKER_FILE = '_tracker.yaml';
// Outside every repository and the Vault. Read at each run, so a changed token needs no restart.
const SECRETS_FILE = path.join(os.homedir(), '.config', 'engineering-os', 'secrets.env');
const TITLE_MAX = 160;
const WORD_MAX = 60;
const REASON_MAX = 200;
const PAGE_SIZE = 100;
const PAGES = 10;
const TIMEOUT_MS = 20000;
const HEADER = [
  'Tasks assigned to the account of this project\'s tracker token; written by Core tools/tracker-sync/sync.mjs (plan 027). Generated: do not edit.',
  'category: todo | doing | done, from the tracker\'s status category. synced: when this list was read. error, failed_at: why and when the latest read failed; the list is then the last good one.',
];

const cut = (v, max) => {
  if (v === null || v === undefined) return null;
  const t = redactText(String(v).replace(/\s+/g, ' ').trim());
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};
const isoOf = (t) => { const m = Date.parse(t ?? ''); return Number.isFinite(m) ? new Date(m).toISOString() : null; };

/** `env` with the KEY=value lines of the secrets file under it: a variable that is set wins, and no file changes nothing. */
export function withSecrets(env, file = SECRETS_FILE) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return { ...env }; throw e; }
  const out = {};
  for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    const value = m?.[2].replace(/^(["'])(.*)\1$/, '$2');
    if (value) out[m[1]] = value;
  }
  for (const [k, v] of Object.entries(env)) if (v || !(k in out)) out[k] = v;
  return out;
}

function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

// --- Jira Cloud (bindings.tracker: site, base?, key?, user_env, token_env) ---------------------------------------------
const JIRA_EGRESS = 'tracker:jira-api';
const JIRA_FIELDS = ['summary', 'status', 'priority', 'issuetype', 'duedate', 'fixVersions', 'parent', 'updated'];
const JIRA_CATEGORY = { new: 'todo', indeterminate: 'doing', done: 'done' };
const JIRA_SITE = /^[a-z0-9-]+\.atlassian\.net$/i;
const JIRA_GATEWAY = /^\/ex\/jira\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?$/i;

/** One Jira issue as the facts the file keeps. Fields are named one by one, so nothing private passes by accident. */
export function taskRecord(issue, { site }) {
  const f = issue?.fields ?? {};
  const versions = (Array.isArray(f.fixVersions) ? f.fixVersions : []).map((v) => v?.name).filter(Boolean);
  return {
    id: String(issue?.key ?? ''), title: cut(f.summary, TITLE_MAX) ?? '', status: cut(f.status?.name, WORD_MAX),
    category: JIRA_CATEGORY[f.status?.statusCategory?.key] ?? 'todo', priority: cut(f.priority?.name, WORD_MAX),
    type: cut(f.issuetype?.name, WORD_MAX), due: f.duedate ?? null, version: versions.length ? cut(versions.join(', '), WORD_MAX) : null,
    parent: f.parent?.key ?? null, updated: isoOf(f.updated), url: `${String(site).replace(/\/+$/, '')}/browse/${issue?.key}`,
  };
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
export async function readJira({ base, site, key, user, token, fetchFn = fetch, pages = PAGES }) {
  if (key !== undefined && key !== null && !/^[A-Za-z][A-Za-z0-9_]*$/.test(String(key))) throw new Error('the tracker key is not a Jira project key');
  const root = String(base).replace(/\/+$/, '');
  const headers = { Authorization: `Basic ${Buffer.from(`${user}:${token}`).toString('base64')}`, Accept: 'application/json' };
  const get = async (url) => {
    const res = await fetchFn(url, { headers, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`Jira answered ${res.status}`);
    return res.json();
  };
  await get(`${root}/rest/api/3/myself`);
  const jql = `${key ? `project = "${key}" AND ` : ''}assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC`;
  const seen = new Set();
  const tokens = new Set();
  const out = [];
  let next = null;
  for (let i = 0; i < pages; i++) {
    const q = new URLSearchParams({ jql, fields: JIRA_FIELDS.join(','), maxResults: String(PAGE_SIZE) });
    if (next) q.set('nextPageToken', next);
    const body = await get(`${root}/rest/api/3/search/jql?${q}`);
    if (!Array.isArray(body?.issues)) throw new Error('Jira answered without a list of issues');
    const fresh = body.issues.filter((x) => !seen.has(x?.key));
    if (body.issues.length && !fresh.length) throw new Error('Jira repeated a page');
    for (const x of fresh) { seen.add(x.key); out.push(taskRecord(x, { site })); }
    next = body.nextPageToken;
    if (!next) return out;
    if (tokens.has(next)) throw new Error('Jira repeated a page token');
    tokens.add(next);
  }
  throw new Error(`more than ${pages * PAGE_SIZE} tasks: the list would be partial`);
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
export function clickupRecord(task) {
  const url = String(task?.url ?? '');
  const updated = Number(task?.date_updated);
  return {
    id: String(task?.custom_id ?? `CU-${task?.id ?? ''}`), title: cut(task?.name, TITLE_MAX) ?? '', status: cut(task?.status?.status, WORD_MAX),
    category: CLICKUP_CATEGORY[task?.status?.type] ?? 'todo', priority: cut(task?.priority?.priority, WORD_MAX),
    type: null, due: dayOf(task?.due_date), version: null,
    parent: task?.parent ? `CU-${task.parent}` : null, updated: Number.isFinite(updated) && updated > 0 ? new Date(updated).toISOString() : null, url: CLICKUP_LINK.test(url) ? url : null,
  };
}

/**
 * Every open task assigned to the token's account in one workspace. The identity is proved first, and the query names
 * that identity, so an unauthenticated empty answer cannot read as "no tasks". A repeated page or a list longer than the
 * pages allowed fails instead of going short.
 */
export async function readClickup({ team, token, fetchFn = fetch, pages = PAGES }) {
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
  for (let page = 0; page < pages; page++) {
    const q = new URLSearchParams({ page: String(page), subtasks: 'true', include_closed: 'false' });
    q.append('assignees[]', String(me));
    const body = await get(`${CLICKUP_API}/team/${team}/task?${q}`);
    if (!Array.isArray(body?.tasks)) throw new Error('ClickUp answered without a list of tasks');
    const fresh = body.tasks.filter((x) => !seen.has(x?.id));
    if (body.tasks.length && !fresh.length) throw new Error('ClickUp repeated a page');
    for (const x of fresh) { seen.add(x.id); const r = clickupRecord(x); if (r.category !== 'done') out.push(r); }
    if (!body.tasks.length || body.last_page === true || body.tasks.length < PAGE_SIZE) return out;
  }
  throw new Error(`more than ${pages * PAGE_SIZE} tasks: the list would be partial`);
}

function clickupNotConnected(t, egress, env) {
  if (!(Array.isArray(egress) && egress.includes(CLICKUP_EGRESS))) return `project.yaml egress does not allow ${CLICKUP_EGRESS}`;
  if (!t.team || !t.token_env) return 'bindings.tracker needs team and token_env';
  return env[t.token_env] ? null : `set ${t.token_env} in ${SECRETS_FILE}`;
}

const ADAPTERS = {
  jira: {
    notConnected: jiraNotConnected,
    read: (t, env, fetchFn) => readJira({ base: t.base ?? t.site, site: t.site, key: t.key, user: env[t.user_env], token: env[t.token_env], fetchFn }),
  },
  clickup: {
    notConnected: clickupNotConnected,
    read: (t, env, fetchFn) => readClickup({ team: t.team, token: env[t.token_env], fetchFn }),
  },
};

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
    return { tasks: Array.isArray(y?.tasks) ? y.tasks : [], synced: y?.synced ?? null };
  } catch { return { tasks: [], synced: null }; }
}

/**
 * Sync every registered project (or one) through `fetchFn`, with the credential the project's binding names in `env`.
 * Returns { written: [{project, tasks}], failed: [{project, reason}], skipped: [{project, reason}] }.
 */
export async function syncVault({ vault, fetchFn = fetch, env = process.env, now = new Date(), project, dryRun = false }) {
  const written = [];
  const failed = [];
  const skipped = [];
  for (const p of loadProjects(vault)) {
    if (project && project !== p.id && project !== p.dir) continue;
    const yaml = parseSubset(fs.readFileSync(path.join(vault, 'projects', p.dir, 'project.yaml'), 'utf8'));
    const t = yaml?.bindings?.tracker;
    if (!t?.kind || t.kind === 'none') continue;
    const adapter = ADAPTERS[t.kind];
    if (!adapter) { skipped.push({ project: p.id, reason: `${t.kind}: no adapter` }); continue; }
    const file = path.join(vault, 'projects', p.dir, 'tickets', TRACKER_FILE);
    const save = (body) => { if (!dryRun) writeAtomic(file, toYaml({ project: p.id, source: t.kind, ...body }, { header: HEADER })); };
    const fail = (reason) => {
      failed.push({ project: p.id, reason });
      const last = lastOf(file);
      save({ synced: last.synced, failed_at: now.toISOString(), error: reason, tasks: last.tasks });
    };
    const blocked = adapter.notConnected(t, yaml.egress, env);
    if (blocked) { fail(`not connected: ${blocked}`); continue; }
    try {
      const tasks = await adapter.read(t, env, fetchFn);
      save({ synced: now.toISOString(), failed_at: null, error: null, tasks });
      written.push({ project: p.id, tasks: tasks.length });
    } catch (e) { fail(reasonOf(e, [env[t.token_env], env[t.user_env]])); }
  }
  return { written, failed, skipped };
}

async function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  if (argv.includes('--help')) { console.log('usage: sync.mjs [--project <id>] [--dry-run]'); return 0; }
  const vault = locateVault({ core: CORE }).vault;
  if (!vault) { console.error('tracker-sync: no Vault (set EOS_VAULT or write local/vault.path)'); return 2; }
  const dryRun = argv.includes('--dry-run');
  try {
    const r = await syncVault({ vault, env: withSecrets(process.env), project: opt('--project'), dryRun });
    console.log(`tracker-sync: ${r.written.reduce((s, w) => s + w.tasks, 0)} task(s) in ${r.written.length} project(s)${dryRun ? ' (dry run, nothing written)' : ''} · ${r.failed.length} failed · ${r.skipped.length} skipped`);
    for (const w of r.written) console.log(`  ${w.project}: ${w.tasks}`);
    for (const f of r.failed) console.log(`  failed ${f.project}: ${f.reason}`);
    for (const s of r.skipped) console.log(`  skipped ${s.project}: ${s.reason}`);
    return r.failed.length ? 1 : 0;
  } catch (e) { console.error(`tracker-sync: ${e.message}`); return 1; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(SELF)) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
