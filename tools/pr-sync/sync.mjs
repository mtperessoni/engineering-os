#!/usr/bin/env node
// pr-sync: the code host's view of each task's pull requests, written beside the task's run log (plan 015).
// Node >= 24, no dependencies; GitHub through the `gh` CLI (already signed in). Other hosts are reported, never guessed.
//   node sync.mjs [--project <id>] [--dry-run]
//   node sync.mjs --every 15     run by the run log's SessionStart hook: silent, at most once per 15 minutes
// For each registered project and each `repos.*.remote` on GitHub, it lists the owner's PRs (`gh pr list --author @me
// --state all`), matches each to an existing subject folder (the run log's names: a ticket key of the project's
// prefixes in the branch or the title, else pr-<repo>-<n>, else WIP-<branch>), and writes
// <Vault>/projects/<project>/tickets/<subject>/remote.yaml: one line per PR, oldest first. It never creates a subject
// folder. The Vault's .gitignore denies projects/*/tickets/, so the file stays machine-local, like the run log.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { loadProjects } from '../which-lite.mjs';
import { locateVault, normRemote } from '../lib/locate.mjs';
import { parse as parseSubset } from '../lib/yaml-subset.mjs';
import { toYaml, redactText, slug } from '../run-log/log.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const SELF = import.meta.filename;
export const REMOTE_FILE = 'remote.yaml';
const TITLE_MAX = 80;
const LIMIT = 500;
const FIELDS = 'number,title,url,state,isDraft,headRefName,createdAt,updatedAt,mergedAt,closedAt,reviewDecision,statusCheckRollup';
const HEADER = [
  'Pull requests of this task, as the code host reports them; written by Core tools/pr-sync/sync.mjs (plan 015). Generated: do not edit.',
  'state: draft | open | merged | closed. ci: green | red | pending | none. review: approved | changes_requested | review_required | none.',
];

/** The host of a repository remote: { host: 'github', repo: 'owner/name', name } for GitHub, else the host's own name. */
export function hostOf(remote) {
  const m = /^([^/]+)\/([^/]+)\/([^/]+)$/.exec(normRemote(remote ?? ''));
  if (!m) return null;
  return { host: m[1] === 'github.com' ? 'github' : m[1], repo: `${m[2]}/${m[3]}`, name: m[3] };
}

const RED = new Set(['FAILURE', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE', 'ERROR']);
const GREEN = new Set(['SUCCESS', 'SKIPPED', 'NEUTRAL']);

/** The PR's checks in one word: any failure is red, anything unfinished is pending, all passed is green. */
export function ciOf(rollup) {
  if (!Array.isArray(rollup) || rollup.length === 0) return 'none';
  const results = rollup.map((c) => (c.__typename === 'StatusContext' || (c.state && !c.status)
    ? (c.state === 'PENDING' || c.state === 'EXPECTED' ? null : c.state)
    : (c.status === 'COMPLETED' ? c.conclusion : null)));
  if (results.some((r) => r && RED.has(r))) return 'red';
  if (results.some((r) => !r || !GREEN.has(r))) return 'pending';
  return 'green';
}

const cut = (s) => { const t = redactText(String(s ?? '').replace(/\s+/g, ' ').trim()); return t.length > TITLE_MAX ? `${t.slice(0, TITLE_MAX - 1)}…` : t; };

/** One PR of `gh pr list --json` as the facts remote.yaml keeps. */
export function prRecord(p, repo) {
  const state = p.state === 'MERGED' ? 'merged' : p.state === 'CLOSED' ? 'closed' : p.isDraft ? 'draft' : 'open';
  return {
    repo, number: Number(p.number), title: cut(p.title), url: String(p.url ?? ''), state, ci: ciOf(p.statusCheckRollup),
    review: p.reviewDecision ? String(p.reviewDecision).toLowerCase() : 'none', branch: String(p.headRefName ?? ''),
    created: p.createdAt ?? null, updated: p.updatedAt ?? null, merged: p.mergedAt ?? null, closed: p.closedAt ?? null,
  };
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');

/** The existing subject folder a PR belongs to, by the run log's own names (log.mjs subjectOf), or null. */
export function subjectFor(pr, { prefixes = [], subjects = [] }) {
  const byLower = new Map(subjects.map((s) => [s.toLowerCase(), s]));
  for (const text of [pr.branch, pr.title]) {
    for (const p of prefixes) {
      for (const m of String(text).matchAll(new RegExp(`(?:^|[^A-Za-z0-9])(${esc(p)}-\\d+)(?![0-9])`, 'gi'))) {
        const hit = byLower.get(m[1].toLowerCase());
        if (hit) return hit;
      }
    }
  }
  const name = pr.repo.split('/').at(-1);
  return byLower.get(`pr-${slug(name)}-${pr.number}`.toLowerCase())
    ?? (pr.branch ? byLower.get(`wip-${slug(pr.branch)}`) : undefined)
    ?? null;
}

function ghRun(args) {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
}

const listDirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return []; } };

function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

// --- Bitbucket Cloud (a project's bindings.pr_api: base, user_env, token_env) ----------------------------------------
const BB_STATES = ['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED'];
const BB_FIELDS = ['next', 'values.id', 'values.title', 'values.state', 'values.draft', 'values.source.branch.name', 'values.created_on',
  'values.updated_on', 'values.links.html.href', 'values.participants.role', 'values.participants.state', 'values.participants.approved'].join(',');
const isoOf = (t) => { const m = Date.parse(t ?? ''); return Number.isFinite(m) ? new Date(m).toISOString() : null; };

/** One Bitbucket PR as the facts remote.yaml keeps. CI is `none`: a pull-request token reads no pipeline (project a's
 *  EP-pr.md). The review: changes requested by anyone, else approved by anyone, else needed while the PR is open. */
export function bbRecord(v, repo) {
  const open = v.state === 'OPEN';
  const state = open ? (v.draft ? 'draft' : 'open') : v.state === 'MERGED' ? 'merged' : 'closed';
  const ps = Array.isArray(v.participants) ? v.participants : [];
  const review = ps.some((p) => p?.state === 'changes_requested') ? 'changes_requested' : ps.some((p) => p?.state === 'approved' || p?.approved === true)
    ? 'approved' : open ? 'review_required' : 'none';
  const updated = isoOf(v.updated_on);
  return {
    repo, number: Number(v.id), title: cut(v.title), url: String(v.links?.html?.href ?? ''), state, ci: 'none', review,
    branch: String(v.source?.branch?.name ?? ''), created: isoOf(v.created_on), updated,
    merged: state === 'merged' ? updated : null, closed: state === 'closed' ? updated : null,
  };
}

/** Every PR of a repository, newest update first, up to `pages` of 50. Basic auth from the given user and token; the
 *  token is never put in a message. Only an https://api.bitbucket.org/ base is accepted. */
export async function listBitbucket(repo, { base, user, token, fetchFn = fetch, pages = 10 }) {
  if (!/^https:\/\/api\.bitbucket\.org\//.test(String(base))) throw new Error('pr_api.base must be on https://api.bitbucket.org/');
  const q = new URLSearchParams([...BB_STATES.map((s) => ['state', s]), ['pagelen', '50'], ['sort', '-updated_on'], ['fields', BB_FIELDS]]);
  let url = `${String(base).replace(/\/+$/, '')}/${repo}/pullrequests?${q}`;
  const headers = { Authorization: `Basic ${Buffer.from(`${user}:${token}`).toString('base64')}`, Accept: 'application/json' };
  const out = [];
  for (let i = 0; url && i < pages; i++) {
    const res = await fetchFn(url, { headers });
    if (!res.ok) throw new Error(`Bitbucket answered ${res.status} for ${repo}`);
    const body = await res.json();
    out.push(...(Array.isArray(body?.values) ? body.values : []));
    url = typeof body?.next === 'string' && body.next.startsWith('https://api.bitbucket.org/') ? body.next : null;
  }
  return out;
}

/** A project's pr_api binding (project.yaml), or null. */
function prApiOf(vault, dir) {
  try { const api = parseSubset(fs.readFileSync(path.join(vault, 'projects', dir, 'project.yaml'), 'utf8'))?.bindings?.pr_api; return api && typeof api === 'object' ? api : null; }
  catch { return null; }
}

/**
 * Sync every registered project (or one). GitHub through `run(args)`, which runs `gh` and returns its stdout;
 * Bitbucket through `fetchFn` with the credential the project's pr_api names in `env` (fakes in tests).
 * A project whose repository could not be read is kept as it was: its files would otherwise lose that repository's
 * PRs; a host without an adapter or a credential is skipped. After a full read, a remote.yaml that no PR matches any
 * more is removed, so a PR that moved to another subject folder (its ticket folder appeared) is never held by two tasks.
 * Returns { written: [{project, subject, prs}], removed: ['project/subject'], skipped: [{project, repo?, reason}], unmatched }.
 */
export async function syncVault({ vault, run = ghRun, fetchFn = fetch, env = process.env, now = new Date(), project, dryRun = false }) {
  const written = [];
  const removed = [];
  const skipped = [];
  let unmatched = 0;
  for (const p of loadProjects(vault)) {
    if (project && project !== p.id && project !== p.dir) continue;
    const ticketsDir = path.join(vault, 'projects', p.dir, 'tickets');
    const ctx = { prefixes: p.prefixes, subjects: listDirs(ticketsDir) };
    const bySubject = new Map();
    const sources = new Set();
    let read = 0;
    let failed = false;
    for (const r of p.repos) {
      const h = hostOf(r.remote);
      if (!h) continue;
      let prs;
      if (h.host === 'github') {
        try { prs = JSON.parse(run(['pr', 'list', '-R', h.repo, '--author', '@me', '--state', 'all', '--limit', String(LIMIT), '--json', FIELDS])).map((x) => prRecord(x, h.repo)); }
        catch (e) { skipped.push({ project: p.id, repo: h.repo, reason: String(e.message ?? e).split('\n')[0].slice(0, 160) }); failed = true; continue; }
      } else if (h.host === 'bitbucket.org') {
        const api = prApiOf(vault, p.dir);
        if (!api?.user_env || !api?.token_env) { skipped.push({ project: p.id, repo: h.repo, reason: 'bitbucket.org: no pr_api credential in project.yaml' }); continue; }
        const user = env[api.user_env];
        const token = env[api.token_env];
        if (!user || !token) { skipped.push({ project: p.id, repo: h.repo, reason: `bitbucket.org: ${api.user_env} or ${api.token_env} is not set` }); continue; }
        try { prs = (await listBitbucket(h.repo, { base: api.base ?? 'https://api.bitbucket.org/2.0/repositories', user, token, fetchFn })).map((x) => bbRecord(x, h.repo)); }
        catch (e) { skipped.push({ project: p.id, repo: h.repo, reason: String(e.message ?? e).split('\n')[0].slice(0, 160) }); failed = true; continue; }
      } else { skipped.push({ project: p.id, repo: h.repo, reason: `${h.host}: no adapter` }); continue; }
      read++;
      sources.add(h.host === 'github' ? 'github' : 'bitbucket');
      for (const pr of prs) {
        const subject = subjectFor(pr, ctx);
        if (!subject) { unmatched++; continue; }
        if (!bySubject.has(subject)) bySubject.set(subject, []);
        bySubject.get(subject).push(pr);
      }
    }
    if (failed) { skipped.push({ project: p.id, reason: 'kept as it was: a repository could not be read' }); continue; }
    for (const [subject, prs] of bySubject) {
      prs.sort((a, b) => String(a.created).localeCompare(String(b.created)) || a.number - b.number);
      if (!dryRun) writeAtomic(path.join(ticketsDir, subject, REMOTE_FILE), toYaml({ synced: now.toISOString(), source: [...sources].join(','), prs }, { header: HEADER }));
      written.push({ project: p.id, subject, prs: prs.length });
    }
    if (!read) continue;
    for (const subject of ctx.subjects) {
      const file = path.join(ticketsDir, subject, REMOTE_FILE);
      if (bySubject.has(subject) || !fs.existsSync(file)) continue;
      if (!dryRun) fs.rmSync(file);
      removed.push(`${p.id}/${subject}`);
    }
  }
  return { written, removed, skipped, unmatched };
}

// --- every N minutes (the SessionStart hook) -----------------------------------------------------------------------
const lastFile = (vault) => path.join(vault, 'local', 'pr-sync-last.json');

/** Whether a sync is due: never ran, a mark that cannot be read, or the last start is everyMin or more ago. */
export function due({ vault, now = new Date(), everyMin }) {
  try {
    const at = Date.parse(JSON.parse(fs.readFileSync(lastFile(vault), 'utf8')).at);
    return !Number.isFinite(at) || now.getTime() - at >= everyMin * 60000;
  } catch { return true; }
}

/** Mark a sync as started now. Written before the sync, so sessions opening together start one sync, not several. */
export function markRun(vault, now = new Date()) {
  fs.mkdirSync(path.dirname(lastFile(vault)), { recursive: true });
  writeAtomic(lastFile(vault), JSON.stringify({ at: now.toISOString() }));
}

async function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  if (argv.includes('--help')) { console.log('usage: sync.mjs [--project <id>] [--dry-run] [--every <min>]'); return 0; }
  const vault = locateVault({ core: CORE }).vault;
  if (!vault) { console.error('pr-sync: no Vault (set EOS_VAULT or write local/vault.path)'); return 2; }
  const every = Number(opt('--every'));
  if (every > 0) {
    // Run by the SessionStart hook, detached and silent: skip when not due; a repository that could not be read, or any
    // failure, goes to the Vault's error log.
    if (!due({ vault, everyMin: every })) return 0;
    const log = (line) => { try { fs.appendFileSync(path.join(vault, 'local', 'pr-sync-errors.log'), `${new Date().toISOString()} ${line}\n`); } catch { /* nowhere to say it */ } };
    try {
      markRun(vault);
      const r = await syncVault({ vault });
      const held = new Set(r.skipped.filter((s) => !s.repo).map((s) => s.project));
      for (const s of r.skipped) if (held.has(s.project)) log(`${s.project}${s.repo ? ` ${s.repo}` : ''}: ${s.reason}`);
      return 0;
    } catch (e) { log(e.message); return 1; }
  }
  try {
    const r = await syncVault({ vault, project: opt('--project'), dryRun: argv.includes('--dry-run') });
    const n = r.written.reduce((s, w) => s + w.prs, 0);
    console.log(`pr-sync: ${n} PR(s) in ${r.written.length} subject(s)${argv.includes('--dry-run') ? ' (dry run, nothing written)' : ''} · ${r.removed.length} stale file(s) removed · ${r.unmatched} unmatched · ${r.skipped.length} skipped`);
    for (const w of r.written) console.log(`  ${w.project}/${w.subject}: ${w.prs}`);
    for (const x of r.removed) console.log(`  removed ${x}: no PR matches it any more`);
    for (const s of r.skipped) console.log(`  skipped ${s.project}${s.repo ? ` ${s.repo}` : ''}: ${s.reason}`);
    return 0;
  } catch (e) { console.error(`pr-sync: ${e.message}`); return 1; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(SELF)) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
