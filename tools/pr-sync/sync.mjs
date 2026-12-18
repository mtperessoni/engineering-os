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
import { withSecrets } from '../lib/secrets.mjs';
import { parse as parseSubset } from '../lib/yaml-subset.mjs';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { toYaml, redactText, slug } from '../run-log/log.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const SELF = import.meta.filename;
export const REMOTE_FILE = 'remote.yaml';
/** Plan 048 D8: the open PRs of others that wait for your review, per project, beside its subject folders. */
export const REVIEWS_FILE = '_reviews.yaml';
const REVIEWS_HEADER = [
  'Open pull requests by others that ask for your review and that you have not answered; written by Core tools/pr-sync/sync.mjs (plan 048). Generated: do not edit.',
  'Each PR as in remote.yaml, without its history. An empty list is a true empty list; no file means not read.',
];
const TITLE_MAX = 80;
const LIMIT = 500;
const FIELDS = 'number,title,url,state,isDraft,headRefName,createdAt,updatedAt,mergedAt,closedAt,reviewDecision,statusCheckRollup,author';
const HISTORY_FIELDS = 'reviews,comments,commits';
const HISTORY_MAX = 60; // a PR's newest events kept
const HISTORY_READS = 30; // settled PRs whose history one sync reads; the rest come next time
const PENDING_READS = 30; // plan 063 S3: open PRs whose unresolved comments one sync counts; the rest keep their last count
/** Plan 063 S3: your open PRs that name a ticket of the project but have no subject folder yet, beside the folders. */
export const OPEN_PRS_FILE = '_open-prs.yaml';
const OPEN_PRS_HEADER = [
  'Your open pull requests that name a ticket of this project but have no subject folder yet; written by Core tools/pr-sync/sync.mjs (plan 063). Generated: do not edit.',
  'Each PR as in remote.yaml, without its history, with the ticket its branch, else its title, names. An empty list is a true empty list; no file means not read.',
];
const HEADER = [
  'Pull requests of this task, as the code host reports them; written by Core tools/pr-sync/sync.mjs (plan 015). Generated: do not edit.',
  'state: draft | open | merged | closed. ci: green | red | pending | none. review: approved | changes_requested | review_required | none.',
  'events: what happened on it, oldest first: kind (commit | push | comment | reviewed | approved | changes_requested), at, by; never what anyone wrote.',
  'author: who opened it, by display name. mine: true | false | null (your account not known). role: author | committer | reviewer | null (plan 043).',
  'pending: an open PR\'s unresolved comment threads (Bitbucket: other people only; GitHub: every unresolved review thread), a count, never their text (plan 063); absent when not counted.',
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

const lower = (s) => String(s ?? '').trim().toLowerCase();

/** One PR of `gh pr list --json` as the facts remote.yaml keeps. `me`: your GitHub account ({login}), or null when it
 *  could not be read, and then whether it is yours is not told (plan 043). */
export function prRecord(p, repo, me = null) {
  const state = p.state === 'MERGED' ? 'merged' : p.state === 'CLOSED' ? 'closed' : p.isDraft ? 'draft' : 'open';
  return {
    repo, number: Number(p.number), title: cut(p.title), url: String(p.url ?? ''), state, ci: ciOf(p.statusCheckRollup),
    review: p.reviewDecision ? String(p.reviewDecision).toLowerCase() : 'none', branch: String(p.headRefName ?? ''),
    created: p.createdAt ?? null, updated: p.updatedAt ?? null, merged: p.mergedAt ?? null, closed: p.closedAt ?? null,
    author: cut(p.author?.name || p.author?.login) || null,
    mine: me?.login && p.author?.login ? lower(p.author.login) === lower(me.login) : null,
  };
}

const COMMITTED = new Set(['commit', 'push']);
const REVIEWED = new Set(['reviewed', 'approved', 'changes_requested', 'comment']);

/** Your part in a PR (plan 043): its author when it is yours; else a committer when a commit or push is yours, else a
 *  reviewer when a review or comment is; else null. `names`: your names on that host, lower case. A review run only in
 *  a session leaves no trace on the host, so it is null here and the cockpit tells it from the session. */
export function roleOf(pr, names) {
  if (pr?.mine === true) return 'author';
  if (!names?.size) return null;
  const by = (set) => (pr?.events ?? []).some((e) => set.has(e?.kind) && names.has(lower(e?.by)));
  return by(COMMITTED) ? 'committer' : by(REVIEWED) ? 'reviewer' : null;
}

const isoOf = (t) => { const m = Date.parse(t ?? ''); return Number.isFinite(m) ? new Date(m).toISOString() : null; };

/** Events with a time, oldest first, the newest HISTORY_MAX: who did what and when, never what they wrote. */
const eventList = (list) => list.filter((e) => e.at).sort((a, b) => a.at.localeCompare(b.at)).slice(-HISTORY_MAX);
const eventOf = (kind, at, by, sha) => ({ kind, at: isoOf(at), by: cut(by), ...(sha ? { sha: String(sha).slice(0, 9) } : {}) });

const GH_REVIEW = { APPROVED: 'approved', CHANGES_REQUESTED: 'changes_requested', COMMENTED: 'reviewed' };

/** A PR's history from `gh pr view --json reviews,comments,commits`. */
export function ghEvents(d) {
  const arr = (x) => (Array.isArray(x) ? x : []);
  return eventList([
    ...arr(d?.reviews).filter((r) => GH_REVIEW[r?.state]).map((r) => eventOf(GH_REVIEW[r.state], r.submittedAt, r.author?.login)),
    ...arr(d?.comments).map((c) => eventOf('comment', c?.createdAt, c?.author?.login)),
    // A commit's own date, not when it reached the host: GitHub's list says nothing of pushes.
    // By login first, as its comments and reviews are: the author's own replies are then known as theirs (plan 041).
    ...arr(d?.commits).map((c) => eventOf('commit', c?.committedDate, c?.authors?.[0]?.login || c?.authors?.[0]?.name, c?.oid)),
  ]);
}

/** A PR's history from Bitbucket's activity: an update counts as a push only when it changes the head commit. */
export function bbEvents(values) {
  const list = Array.isArray(values) ? values : [];
  const out = [];
  let head = null;
  const updates = list.filter((v) => v?.update).sort((a, b) => String(a.update.date).localeCompare(String(b.update.date)));
  for (const { update: u } of updates) {
    const hash = u.source?.commit?.hash ?? null;
    if (head && hash && hash !== head) out.push(eventOf('push', u.date, u.author?.display_name, hash));
    head = hash ?? head;
  }
  for (const v of list) {
    if (v?.approval) out.push(eventOf('approved', v.approval.date, v.approval.user?.display_name));
    else if (v?.changes_requested) out.push(eventOf('changes_requested', v.changes_requested.date, v.changes_requested.user?.display_name));
    else if (v?.comment) out.push(eventOf('comment', v.comment.created_on, v.comment.user?.display_name));
  }
  return eventList(out);
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');

/** The existing subject folder a PR belongs to, by the run log's own names (log.mjs subjectOf), or null. */
export function subjectFor(pr, { prefixes = [], subjects = [], repoKey = null }) {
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
    // A playbook names the subject by the repository's key (plan 028), the run log by its name.
    ?? (repoKey ? byLower.get(`pr-${slug(repoKey)}-${pr.number}`.toLowerCase()) : undefined)
    ?? (pr.branch ? byLower.get(`wip-${slug(pr.branch)}`) : undefined)
    ?? null;
}

/** Plan 063 S3: the first ticket key of the project's prefixes in the PR's branch, else its title, upper case; or null. */
export function ticketOf(pr, prefixes = []) {
  for (const text of [pr.branch, pr.title]) {
    for (const p of prefixes) {
      const m = new RegExp(`(?:^|[^A-Za-z0-9])(${esc(p)}-\\d+)(?![0-9])`, 'i').exec(String(text ?? ''));
      if (m) return m[1].toUpperCase();
    }
  }
  return null;
}

/** Plan 063 S3: a Bitbucket PR's open threads: top-level comments not deleted, not resolved and not yours (`me`, when
 *  known), from fields that never include what anyone wrote. */
export function bbPending(values, me = null) {
  return (Array.isArray(values) ? values : []).filter((c) => c && typeof c === 'object' && !c.parent && !c.deleted && !c.resolution && (!me || c.user?.account_id !== me)).length;
}

/** Plan 063 S3: a GitHub PR's review threads not resolved (`gh api graphql`), or null when the answer has none. */
export function ghPending(body) {
  const nodes = body?.data?.repository?.pullRequest?.reviewThreads?.nodes;
  return Array.isArray(nodes) ? nodes.filter((t) => t?.isResolved === false).length : null;
}
const GH_THREADS = 'query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){reviewThreads(first:100){nodes{isResolved}}}}}';

/** Puts `pending` on each open or draft PR, PENDING_READS per sync; a PR not read this time keeps the file's count. */
async function withPending(prs, held, pendings, budget) {
  for (const pr of prs) {
    if (pr.state !== 'open' && pr.state !== 'draft') continue;
    const old = held.get(`${pr.repo}#${pr.number}`);
    if (Number.isFinite(old?.pending)) pr.pending = old.pending;
    const read = pendings.get(pr.repo);
    if (!read || budget.pending <= 0) continue;
    budget.pending--;
    try { const n = await read(pr.number); if (Number.isFinite(n)) pr.pending = n; } catch { /* it keeps the last count */ }
  }
}

/** Where a PR read from a host with no author filter goes. Yours (or an unknown author: `mine` null) takes its
 *  subject. A teammate's PR on one of your ticket or branch folders is not your move, so it goes only to its own
 *  review folder, pr-<repo>-<n>, when a review created one; else nowhere. */
export function placeFor(pr, ctx, { mine }) {
  const subject = subjectFor(pr, ctx);
  if (!subject || mine !== false || /^pr-/i.test(subject)) return subject;
  const review = subjectFor(pr, { ...ctx, prefixes: [] });
  return review && /^pr-/i.test(review) ? review : null;
}

function ghRun(args) {
  return execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, maxBuffer: 32 * 1024 * 1024 });
}

const listDirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return []; } };

function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmp, text);
  // A failed rename (EPERM on Windows while another process holds the file) leaves no .tmp behind (plan 039).
  try { fs.renameSync(tmp, file); } catch (e) { try { fs.rmSync(tmp, { force: true }); } catch { /* nothing more to do */ } throw e; }
}

// --- Bitbucket Cloud (a project's bindings.pr_api: base, user_env, token_env) ----------------------------------------
const BB_STATES = ['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED'];
const BB_FIELDS = ['next', 'values.id', 'values.title', 'values.state', 'values.draft', 'values.source.branch.name', 'values.created_on',
  'values.updated_on', 'values.links.html.href', 'values.participants.role', 'values.participants.state', 'values.participants.approved',
  'values.author.account_id', 'values.author.display_name', 'values.participants.user.account_id'].join(',');
const basicAuth = (user, token) => ({ Authorization: `Basic ${Buffer.from(`${user}:${token}`).toString('base64')}`, Accept: 'application/json' });
// Branches everyone pushes to say nothing about who you are.
const SHARED_BRANCHES = new Set(['main', 'master', 'develop', 'dev', 'trunk', 'staging', 'HEAD']);

/** A PR's build statuses in one word: any FAILED or STOPPED is red, any INPROGRESS pending, all SUCCESSFUL green. */
export function bbCi(values) {
  const states = (Array.isArray(values) ? values : []).map((v) => v?.state);
  if (!states.length) return 'none';
  if (states.some((s) => s === 'FAILED' || s === 'STOPPED')) return 'red';
  if (states.some((s) => s !== 'SUCCESSFUL')) return 'pending';
  return 'green';
}

/** Your Bitbucket account, told from the PRs on branches your sessions worked on (the run log's `branches`): the
 *  author of at least two of them and of 60 % or more; else null (the account API needs a scope the token lacks). */
export function ownAccount(raws, branches) {
  const count = new Map();
  for (const v of Array.isArray(raws) ? raws : []) {
    const b = v?.source?.branch?.name;
    const a = v?.author?.account_id;
    if (!a || !b || SHARED_BRANCHES.has(b) || !branches.has(b)) continue;
    count.set(a, (count.get(a) ?? 0) + 1);
  }
  const total = [...count.values()].reduce((s, n) => s + n, 0);
  const [top, n] = [...count.entries()].sort((x, y) => y[1] - x[1])[0] ?? [null, 0];
  return n >= 2 && n / total >= 0.6 ? top : null;
}

/** Every branch the project's sessions worked on, from its run-log digests (<subject>/logs/*.yaml `branches:`). */
function ownBranches(vault, dir) {
  const out = new Set();
  const tickets = path.join(vault, 'projects', dir, 'tickets');
  for (const s of listDirs(tickets)) {
    const logs = path.join(tickets, s, 'logs');
    let files = [];
    try { files = fs.readdirSync(logs).filter((f) => f.endsWith('.yaml') && f !== 'notes.yaml'); } catch { continue; }
    for (const f of files) {
      try {
        const m = /^branches: (.*)$/m.exec(fs.readFileSync(path.join(logs, f), 'utf8'));
        if (m) for (const b of parseFlowYaml(`branches: ${m[1]}`)?.branches ?? []) if (typeof b === 'string') out.add(b);
      } catch { /* an unreadable digest says nothing */ }
    }
  }
  return out;
}

/** Whether a Bitbucket PR waits for your review (plan 048 D8): open and not a draft, someone else's, and you one of its
 *  reviewers who has neither approved nor answered. `me`: your account id (ownAccount); unknown tells nothing. */
export function bbAwaitsMe(v, me) {
  if (!me || v?.state !== 'OPEN' || v.draft || v.author?.account_id === me) return false;
  return (Array.isArray(v.participants) ? v.participants : []).some((p) => p?.role === 'REVIEWER' && p.user?.account_id === me && !p.approved && !p.state);
}

/** One Bitbucket PR as the facts remote.yaml keeps; its CI is `none` here and filled from its build statuses by the
 *  sync for an open PR. The review: changes requested by anyone, else approved by anyone, else needed while open.
 *  `me`: your account id (ownAccount), or null, and then whether it is yours is not told (plan 043). */
export function bbRecord(v, repo, me = null) {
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
    author: cut(v.author?.display_name) || null, mine: me ? v.author?.account_id === me : null,
  };
}

/** Every PR of a repository, newest update first, up to `pages` of 50. Basic auth from the given user and token; the
 *  token is never put in a message. Only an https://api.bitbucket.org/ base is accepted. */
export async function listBitbucket(repo, { base, user, token, fetchFn = fetch, pages = 10 }) {
  if (!/^https:\/\/api\.bitbucket\.org\//.test(String(base))) throw new Error('pr_api.base must be on https://api.bitbucket.org/');
  const q = new URLSearchParams([...BB_STATES.map((s) => ['state', s]), ['pagelen', '50'], ['sort', '-updated_on'], ['fields', BB_FIELDS]]);
  let url = `${String(base).replace(/\/+$/, '')}/${repo}/pullrequests?${q}`;
  const headers = basicAuth(user, token);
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

/** One Bitbucket PR's activity, newest first, up to `pages` of 50. A refusal throws: the caller keeps what it had. */
export async function bbActivity(repo, number, { base, user, token, fetchFn, pages = 3 }) {
  let url = `${String(base).replace(/\/+$/, '')}/${repo}/pullrequests/${number}/activity?pagelen=50`;
  const out = [];
  for (let i = 0; url && i < pages; i++) {
    const res = await fetchFn(url, { headers: basicAuth(user, token) });
    if (!res.ok) throw new Error(`Bitbucket answered ${res.status} for ${repo} #${number}`);
    const body = await res.json();
    out.push(...(Array.isArray(body?.values) ? body.values : []));
    url = typeof body?.next === 'string' && body.next.startsWith('https://api.bitbucket.org/') ? body.next : null;
  }
  return out;
}

/** Plan 063 S3: one Bitbucket PR's comments, only the fields that tell an open thread, up to `pages` of 100. */
async function bbComments(repo, number, { base, user, token, fetchFn, pages = 3 }) {
  let url = `${String(base).replace(/\/+$/, '')}/${repo}/pullrequests/${number}/comments?pagelen=100&fields=next,values.parent.id,values.deleted,values.resolution.type,values.user.account_id`;
  const out = [];
  for (let i = 0; url && i < pages; i++) {
    const res = await fetchFn(url, { headers: basicAuth(user, token) });
    if (!res.ok) throw new Error(`Bitbucket answered ${res.status} for ${repo} #${number} comments`);
    const body = await res.json();
    out.push(...(Array.isArray(body?.values) ? body.values : []));
    url = typeof body?.next === 'string' && body.next.startsWith('https://api.bitbucket.org/') ? body.next : null;
  }
  return out;
}

/** The pr-<repo>-<n> folders of one repository, by its name or its key (plan 028): [[subject, n]], the name's folder
 *  first, as subjectFor picks it (plan 043). */
export function reviewFolders(subjects, repoNames) {
  const order = repoNames.filter(Boolean).map((x) => slug(x).toLowerCase());
  const out = [];
  for (const s of subjects) {
    const m = /^pr-(.+)-(\d+)$/i.exec(s);
    const rank = m ? order.indexOf(m[1].toLowerCase()) : -1;
    if (rank >= 0) out.push([s, Number(m[2]), rank]);
  }
  return out.sort((a, b) => a[2] - b[2]).map(([s, n]) => [s, n]);
}

/** The PRs a subject's file already holds, by repo and number; nothing when it has none or cannot be read. */
function heldPrs(file) {
  try {
    const prs = parseFlowYaml(fs.readFileSync(file, 'utf8'))?.prs;
    return new Map((Array.isArray(prs) ? prs : []).map((p) => [`${p.repo}#${p.number}`, p]));
  } catch { return new Map(); }
}

/** Puts each PR's `events`. An open PR is read every time: approvals need not touch its update time. A settled one once:
 *  after that only if the host says it changed, and HISTORY_READS per sync, so the first sync of a long list stays short.
 *  A read that fails costs only that history: the PR keeps what the file had, and the sync goes on. */
async function withHistory(prs, file, readers, budget) {
  const held = heldPrs(file);
  for (const pr of prs) {
    const read = readers.get(pr.repo);
    const old = held.get(`${pr.repo}#${pr.number}`);
    const had = Array.isArray(old?.events) ? old.events : null;
    if (had) pr.events = had;
    if (!read) continue;
    const settled = pr.state === 'merged' || pr.state === 'closed';
    // Written when GitHub's commits were called pushes: read once more, to say it right.
    const misnamed = read.noPushes && had?.some((e) => e?.kind === 'push');
    if (settled && had && !misnamed && old.updated === pr.updated) continue;
    if (settled && budget.left <= 0) continue;
    if (settled) budget.left--;
    try { pr.events = await read(pr.number); } catch { /* it keeps what it had */ }
  }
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
  const notes = [];
  const reviewed = []; // plan 048: [{project, prs}] per reviews file written
  let unmatched = 0;
  const budget = { left: HISTORY_READS, pending: PENDING_READS };
  let ghMe; // your GitHub account, read once per sync; null when gh cannot say (plan 043)
  const ghAccount = () => {
    if (ghMe === undefined) { try { ghMe = JSON.parse(run(['api', 'user'])); if (!ghMe?.login) ghMe = null; } catch { ghMe = null; } }
    return ghMe;
  };
  for (const p of loadProjects(vault)) {
    if (project && project !== p.id && project !== p.dir) continue;
    const ticketsDir = path.join(vault, 'projects', p.dir, 'tickets');
    const ctx = { prefixes: p.prefixes, subjects: listDirs(ticketsDir) };
    const bySubject = new Map();
    const sources = new Set();
    const readers = new Map(); // repo → how to read one PR's history
    const names = new Map(); // repo → your names on its host, lower case (plan 043)
    const placed = []; // [subject, pr]: a PR read for its own pr-<repo>-<n> folder
    const reviews = []; // plan 048 D8: others' open PRs that wait for your review
    const pendings = new Map(); // plan 063 S3: repo → how to count one PR's open threads
    const openPrs = []; // plan 063 S3: your open PRs on a ticket with no subject folder yet
    let reviewsKnown = true; // false when a repository's review list could not be read or your account is unknown
    let read = 0;
    let failed = false;
    for (const r of p.repos) {
      const h = hostOf(r.remote);
      if (!h) continue;
      let prs;
      const chosen = new Map(); // a PR's folder when the reading loop decided it (placeFor)
      if (h.host === 'github') {
        try { prs = JSON.parse(run(['pr', 'list', '-R', h.repo, '--author', '@me', '--state', 'all', '--limit', String(LIMIT), '--json', FIELDS])).map((x) => prRecord(x, h.repo)); }
        catch (e) { skipped.push({ project: p.id, repo: h.repo, reason: String(e.message ?? e).split('\n')[0].slice(0, 160) }); failed = true; continue; }
        readers.set(h.repo, Object.assign((n) => ghEvents(JSON.parse(run(['pr', 'view', String(n), '-R', h.repo, '--json', HISTORY_FIELDS]))), { noPushes: true }));
        const [owner, name] = h.repo.split('/');
        pendings.set(h.repo, (n) => ghPending(JSON.parse(run(['api', 'graphql', '-f', `query=${GH_THREADS}`, '-f', `owner=${owner}`, '-f', `name=${name}`, '-F', `number=${n}`]))));
        // Plan 043: the list is yours (--author @me) whoever gh says you are. A pr-<repo>-<n> folder the list lacks is
        // someone else's PR you worked on (a review): it is read on its own, unless it is settled and already held.
        const me = ghAccount();
        names.set(h.repo, new Set([me?.login, me?.name].filter(Boolean).map(lower)));
        for (const pr of prs) pr.mine = true;
        // Plan 048 D8: GitHub says which open PRs ask your review; one of yours is never among them.
        try {
          const asked = JSON.parse(run(['pr', 'list', '-R', h.repo, '--search', 'review-requested:@me', '--state', 'open', '--limit', String(LIMIT), '--json', FIELDS]));
          for (const x of asked) { const pr = prRecord(x, h.repo, me); if (pr.mine !== true && pr.state === 'open') reviews.push({ ...pr, mine: false }); }
        } catch (e) { reviewsKnown = false; notes.push({ project: p.id, repo: h.repo, reason: `the PRs that ask your review could not be read: ${String(e.message ?? e).split('\n')[0].slice(0, 120)}` }); }
        const listed = new Set(prs.map((x) => x.number));
        for (const [subject, n] of reviewFolders(ctx.subjects, [h.name, r.key])) {
          // One folder per PR, and one repository per folder: a PR is never held by two tasks.
          if (listed.has(n) || placed.some(([s, x]) => s === subject || (x.repo === h.repo && x.number === n))) continue;
          const old = heldPrs(path.join(ticketsDir, subject, REMOTE_FILE)).get(`${h.repo}#${n}`);
          if (old && (old.state === 'merged' || old.state === 'closed') && typeof old.mine === 'boolean') { placed.push([subject, { ...old }]); continue; }
          // The history's budget holds these reads too, so the first sync of many review folders stays short.
          if (budget.left <= 0) { if (old) placed.push([subject, { ...old }]); continue; }
          budget.left--;
          try { placed.push([subject, prRecord(JSON.parse(run(['pr', 'view', String(n), '-R', h.repo, '--json', FIELDS])), h.repo, me)]); }
          catch (e) {
            if (old) placed.push([subject, { ...old }]);
            notes.push({ project: p.id, repo: h.repo, reason: `PR #${n} could not be read: ${String(e.message ?? e).split('\n')[0].slice(0, 120)}` });
          }
        }
      } else if (h.host === 'bitbucket.org') {
        const api = prApiOf(vault, p.dir);
        if (!api?.user_env || !api?.token_env) { skipped.push({ project: p.id, repo: h.repo, reason: 'bitbucket.org: no pr_api credential in project.yaml' }); continue; }
        const user = env[api.user_env];
        const token = env[api.token_env];
        if (!user || !token) { skipped.push({ project: p.id, repo: h.repo, reason: `bitbucket.org: ${api.user_env} or ${api.token_env} is not set` }); continue; }
        const base = api.base ?? 'https://api.bitbucket.org/2.0/repositories';
        let raws;
        try { raws = await listBitbucket(h.repo, { base, user, token, fetchFn }); }
        catch (e) { skipped.push({ project: p.id, repo: h.repo, reason: String(e.message ?? e).split('\n')[0].slice(0, 160) }); failed = true; continue; }
        // No author filter in the API: keep your PRs on a ticket or branch task (a teammate's PR on the same ticket is
        // not your move); a pr-<repo>-<n> folder is that PR whoever wrote it (a review).
        readers.set(h.repo, async (n) => bbEvents(await bbActivity(h.repo, n, { base, user, token, fetchFn })));
        const me = ownAccount(raws, ownBranches(vault, p.dir));
        if (!me) notes.push({ project: p.id, repo: h.repo, reason: 'bitbucket.org: your account could not be told from your sessions\' branches; every author kept' });
        names.set(h.repo, new Set(me ? raws.filter((x) => x?.author?.account_id === me).map((x) => lower(x.author.display_name)).filter(Boolean) : []));
        pendings.set(h.repo, async (n) => bbPending(await bbComments(h.repo, n, { base, user, token, fetchFn }), me));
        // Plan 048 D8: with no account to review for, nothing can be said to wait for you.
        if (!me) reviewsKnown = false;
        for (const x of raws) if (bbAwaitsMe(x, me)) reviews.push(bbRecord(x, h.repo, me));
        prs = [];
        for (const x of raws) {
          const pr = bbRecord(x, h.repo, me);
          const ctxR = { ...ctx, repoKey: r.key };
          const subject = placeFor(pr, ctxR, { mine: me ? x.author?.account_id === me : null });
          if (subjectFor(pr, ctxR) && !subject) continue;
          chosen.set(pr, subject);
          if ((subject || ticketOf(pr, p.prefixes)) && (pr.state === 'open' || pr.state === 'draft')) {
            try {
              const res = await fetchFn(`${String(base).replace(/\/+$/, '')}/${h.repo}/pullrequests/${pr.number}/statuses?pagelen=50&fields=values.state`, { headers: basicAuth(user, token) });
              if (res.ok) pr.ci = bbCi((await res.json())?.values);
            } catch { /* no CI fact: it stays none */ }
          }
          prs.push(pr);
        }
      } else { skipped.push({ project: p.id, repo: h.repo, reason: `${h.host}: no adapter` }); continue; }
      read++;
      sources.add(h.host === 'github' ? 'github' : 'bitbucket');
      for (const pr of prs) {
        const subject = chosen.has(pr) ? chosen.get(pr) : subjectFor(pr, { ...ctx, repoKey: r.key });
        if (!subject) {
          unmatched++;
          const ticket = ticketOf(pr, p.prefixes);
          if (ticket && pr.mine !== false && (pr.state === 'open' || pr.state === 'draft')) openPrs.push({ ...pr, ticket });
          continue;
        }
        if (!bySubject.has(subject)) bySubject.set(subject, []);
        bySubject.get(subject).push(pr);
      }
    }
    if (failed) { skipped.push({ project: p.id, reason: 'kept as it was: a repository could not be read' }); continue; }
    // A repository skipped (no credential, no adapter) leaves the list incomplete: the file stays as it was.
    if (skipped.some((s) => s.project === p.id)) reviewsKnown = false;
    if (read && reviewsKnown) {
      reviews.sort((a, b) => String(a.created).localeCompare(String(b.created)) || a.number - b.number);
      if (!dryRun) { fs.mkdirSync(ticketsDir, { recursive: true }); writeAtomic(path.join(ticketsDir, REVIEWS_FILE), toYaml({ synced: now.toISOString(), source: [...sources].join(','), prs: reviews }, { header: REVIEWS_HEADER })); }
      reviewed.push({ project: p.id, prs: reviews.length });
    }
    // Plan 063 S3: the cockpit matches these to the tracker's tasks by their ticket; written when every repository read.
    if (read && !skipped.some((s) => s.project === p.id)) {
      const file = path.join(ticketsDir, OPEN_PRS_FILE);
      openPrs.sort((a, b) => String(a.created).localeCompare(String(b.created)) || a.number - b.number);
      if (!dryRun) {
        await withPending(openPrs, heldPrs(file), pendings, budget);
        fs.mkdirSync(ticketsDir, { recursive: true });
        writeAtomic(file, toYaml({ synced: now.toISOString(), source: [...sources].join(','), prs: openPrs }, { header: OPEN_PRS_HEADER }));
      }
    }
    for (const [subject, pr] of placed) {
      if (!bySubject.has(subject)) bySubject.set(subject, []);
      bySubject.get(subject).push(pr);
    }
    for (const [subject, prs] of bySubject) {
      prs.sort((a, b) => String(a.created).localeCompare(String(b.created)) || a.number - b.number);
      const file = path.join(ticketsDir, subject, REMOTE_FILE);
      if (!dryRun) {
        await withHistory(prs, file, readers, budget);
        // Your part, from the history just read; when your names are not known this time, the part already held stays.
        const held = heldPrs(file);
        await withPending(prs, held, pendings, budget);
        for (const pr of prs) {
          const mine = names.get(pr.repo);
          pr.role = roleOf(pr, mine) ?? (mine?.size ? null : held.get(`${pr.repo}#${pr.number}`)?.role ?? null);
        }
        writeAtomic(file, toYaml({ synced: now.toISOString(), source: [...sources].join(','), prs }, { header: HEADER }));
      }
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
  return { written, removed, skipped, notes, unmatched, reviews: reviewed };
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
  if (argv.includes('--help')) { console.log('usage: sync.mjs [--project <id>] [--dry-run] [--every <min>] [--json]'); return 0; }
  const vault = locateVault({ core: CORE }).vault;
  // Plan 063 S5 review: under --json a failure is the one line too, so the cockpit shows why, redacted.
  const fault = (msg) => { if (argv.includes('--json')) console.log(JSON.stringify({ error: redactText(msg) })); console.error(`pr-sync: ${msg}`); };
  if (!vault) { fault('no Vault (set EOS_VAULT or write local/vault.path)'); return 2; }
  const every = Number(opt('--every'));
  if (every > 0) {
    // Run by the SessionStart hook, detached and silent: skip when not due; a repository that could not be read, or any
    // failure, goes to the Vault's error log.
    if (!due({ vault, everyMin: every })) return 0;
    const log = (line) => { try { fs.appendFileSync(path.join(vault, 'local', 'pr-sync-errors.log'), `${new Date().toISOString()} ${line}\n`); } catch { /* nowhere to say it */ } };
    try {
      markRun(vault);
      const r = await syncVault({ vault, env: withSecrets(process.env) });
      const held = new Set(r.skipped.filter((s) => !s.repo).map((s) => s.project));
      for (const s of r.skipped) if (held.has(s.project)) log(`${s.project}${s.repo ? ` ${s.repo}` : ''}: ${s.reason}`);
      return 0;
    } catch (e) { log(e.message); return 1; }
  }
  try {
    const r = await syncVault({ vault, env: withSecrets(process.env), project: opt('--project'), dryRun: argv.includes('--dry-run') });
    const n = r.written.reduce((s, w) => s + w.prs, 0);
    // Plan 063 S5: the cockpit's connection test reads this one line: counts and reasons, never a PR's title.
    if (argv.includes('--json')) { console.log(JSON.stringify({ prs: n, skipped: r.skipped, notes: r.notes })); return 0; }
    console.log(`pr-sync: ${n} PR(s) in ${r.written.length} subject(s)${argv.includes('--dry-run') ? ' (dry run, nothing written)' : ''} · ${r.removed.length} stale file(s) removed · ${r.unmatched} unmatched · ${r.skipped.length} skipped`);
    for (const w of r.written) console.log(`  ${w.project}/${w.subject}: ${w.prs}`);
    for (const x of r.reviews) console.log(`  ${x.project}: ${x.prs} PR(s) wait for your review`);
    for (const x of r.removed) console.log(`  removed ${x}: no PR matches it any more`);
    for (const s of r.skipped) console.log(`  skipped ${s.project}${s.repo ? ` ${s.repo}` : ''}: ${s.reason}`);
    for (const x of r.notes) console.log(`  note ${x.project} ${x.repo}: ${x.reason}`);
    return 0;
  } catch (e) { fault(e.message); return 1; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(SELF)) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
