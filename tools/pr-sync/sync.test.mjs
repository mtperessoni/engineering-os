// Tests for tools/pr-sync/sync.mjs (plan 015 slice 1). Offline: a fake `gh` and a temporary Vault, no network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseFlowYaml } from '../run-log/flow-yaml.mjs';
import { hostOf, ciOf, prRecord, subjectFor, placeFor, syncVault, due, markRun, bbRecord, bbEvents, ghEvents, listBitbucket, bbCi, ownAccount, roleOf, REMOTE_FILE, REVIEWS_FILE, bbAwaitsMe, ticketOf, bbPending, ghPending, OPEN_PRS_FILE } from './sync.mjs';

const T = { timeout: 10000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-sync-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

let vaults = 0;
function vault({ projects, subjects }) {
  const v = path.join(tmp, `v${++vaults}`);
  for (const [id, yaml] of Object.entries(projects)) {
    fs.mkdirSync(path.join(v, 'projects', id), { recursive: true });
    fs.writeFileSync(path.join(v, 'projects', id, 'project.yaml'), yaml);
  }
  for (const [id, list] of Object.entries(subjects)) for (const s of list) fs.mkdirSync(path.join(v, 'projects', id, 'tickets', s, 'logs'), { recursive: true });
  return v;
}
const projGh = 'id: gh\nname: "Gh"\nrepos:\n  app: { remote: "github.com/acme/shop-app" }\n  web: { remote: "https://github.com/acme/shop-web.git" }\nbindings:\n  tracker: { kind: jira, key_prefix: SHOP }\n';
const projBb = 'id: bb\nname: "Bb"\nrepos:\n  fe: { remote: "bitbucket.org/acme/legacy-fe" }\nbindings:\n  tracker: { kind: jira, key_prefix: LEG }\n';

const raw = (o) => ({
  number: 7, title: 'SHOP-12 fix login', url: 'https://github.com/acme/shop-app/pull/7', state: 'OPEN', isDraft: false,
  headRefName: 'fix/SHOP-12-login', createdAt: '2026-11-01T10:00:00Z', updatedAt: '2026-11-02T10:00:00Z',
  mergedAt: null, closedAt: null, reviewDecision: 'REVIEW_REQUIRED',
  statusCheckRollup: [{ __typename: 'CheckRun', status: 'COMPLETED', conclusion: 'SUCCESS' }], ...o,
});

/** A fake `gh`: answers `pr list -R <repo>` from a table, records every call. */
function fakeGh(table) {
  const calls = [];
  const run = (args) => {
    calls.push(args);
    const repo = args[args.indexOf('-R') + 1];
    if (args.includes('--search')) return JSON.stringify(table.__reviews?.[repo] ?? []); // plan 048: PRs that ask your review
    if (!(repo in table)) throw new Error(`no such repo ${repo}`);
    return JSON.stringify(table[repo]);
  };
  return { run, calls };
}

test('hostOf: a GitHub remote gives owner/repo; another host is named, not guessed', T, async () => {
  assert.deepEqual(hostOf('github.com/acme/shop-app'), { host: 'github', repo: 'acme/shop-app', name: 'shop-app' });
  assert.deepEqual(hostOf('https://github.com/acme/shop-web.git'), { host: 'github', repo: 'acme/shop-web', name: 'shop-web' });
  assert.deepEqual(hostOf('bitbucket.org/acme/legacy-fe'), { host: 'bitbucket.org', repo: 'acme/legacy-fe', name: 'legacy-fe' });
  assert.equal(hostOf(''), null);
});

test('ciOf: a failure is red, anything unfinished is pending, all passed is green, none is none', T, async () => {
  const run = (status, conclusion) => ({ __typename: 'CheckRun', status, conclusion });
  assert.equal(ciOf([]), 'none');
  assert.equal(ciOf(null), 'none');
  assert.equal(ciOf([run('COMPLETED', 'SUCCESS'), run('COMPLETED', 'SKIPPED'), run('COMPLETED', 'NEUTRAL')]), 'green');
  assert.equal(ciOf([run('COMPLETED', 'SUCCESS'), run('IN_PROGRESS', null)]), 'pending');
  assert.equal(ciOf([run('IN_PROGRESS', null), run('COMPLETED', 'FAILURE')]), 'red');
  assert.equal(ciOf([run('COMPLETED', 'TIMED_OUT')]), 'red');
  // Commit statuses (the older API) carry `state` instead of status and conclusion.
  assert.equal(ciOf([{ __typename: 'StatusContext', state: 'SUCCESS' }]), 'green');
  assert.equal(ciOf([{ __typename: 'StatusContext', state: 'PENDING' }]), 'pending');
  assert.equal(ciOf([{ __typename: 'StatusContext', state: 'ERROR' }]), 'red');
});

test('prRecord: state, review and CI in plain words; the title redacted and cut', T, async () => {
  const r = prRecord(raw(), 'acme/shop-app');
  assert.deepEqual(r, {
    repo: 'acme/shop-app', number: 7, title: 'SHOP-12 fix login', url: 'https://github.com/acme/shop-app/pull/7',
    state: 'open', ci: 'green', review: 'review_required', branch: 'fix/SHOP-12-login',
    created: '2026-11-01T10:00:00Z', updated: '2026-11-02T10:00:00Z', merged: null, closed: null, author: null, mine: null,
  });
  assert.equal(prRecord(raw({ isDraft: true }), 'a/b').state, 'draft');
  assert.equal(prRecord(raw({ state: 'MERGED', mergedAt: '2026-11-03T00:00:00Z' }), 'a/b').state, 'merged');
  assert.equal(prRecord(raw({ state: 'CLOSED' }), 'a/b').state, 'closed');
  assert.equal(prRecord(raw({ reviewDecision: 'CHANGES_REQUESTED' }), 'a/b').review, 'changes_requested');
  assert.equal(prRecord(raw({ reviewDecision: 'APPROVED' }), 'a/b').review, 'approved');
  assert.equal(prRecord(raw({ reviewDecision: '' }), 'a/b').review, 'none');
  const secret = prRecord(raw({ title: `rotate token=${'Ab1'.repeat(12)} ${'x'.repeat(200)}` }), 'a/b').title;
  assert.ok(!secret.includes('Ab1Ab1'), 'secret redacted');
  assert.ok(secret.length <= 80, 'title cut');
});

test("placeFor: a teammate's PR on a ticket folder goes to its own review folder, else nowhere; yours stays on the ticket", T, () => {
  const ctx = { prefixes: ['shop'], subjects: ['SHOP-12', 'pr-shop-app-5'] };
  const pr = (number) => prRecord(raw({ number, headRefName: 'fix/SHOP-12-x', title: 'x' }), 'acme/shop-app');
  assert.equal(placeFor(pr(5), ctx, { mine: false }), 'pr-shop-app-5', 'reviewed under its own folder');
  assert.equal(placeFor(pr(6), ctx, { mine: false }), null, "a teammate's PR on the same ticket is not your move");
  assert.equal(placeFor(pr(5), ctx, { mine: true }), 'SHOP-12');
  assert.equal(placeFor(pr(5), ctx, { mine: null }), 'SHOP-12', 'your account unknown: every author kept, as before');
});

test('subjectFor: a ticket key in the branch or title, else pr-<repo>-<n>, else WIP-<branch>; only existing folders', T, async () => {
  const subjects = ['SHOP-12', 'SHOP-30', 'pr-shop-app-9', 'WIP-feat-search-box'];
  const ctx = { prefixes: ['shop'], subjects };
  assert.equal(subjectFor(prRecord(raw(), 'acme/shop-app'), ctx), 'SHOP-12');
  assert.equal(subjectFor(prRecord(raw({ headRefName: 'misc', title: 'Shop-30: copy' }), 'acme/shop-app'), ctx), 'SHOP-30');
  // A key whose folder does not exist does not create one, and falls through to the other names.
  assert.equal(subjectFor(prRecord(raw({ number: 9, headRefName: 'fix/SHOP-99', title: 'x' }), 'acme/shop-app'), ctx), 'pr-shop-app-9');
  assert.equal(subjectFor(prRecord(raw({ number: 3, headRefName: 'feat/Search_Box', title: 'x' }), 'acme/shop-app'), ctx), 'WIP-feat-search-box');
  assert.equal(subjectFor(prRecord(raw({ number: 4, headRefName: 'chore/other', title: 'x' }), 'acme/shop-app'), ctx), null);
  // Plan 028: a playbook names the subject by the repository's key, the run log by its name; both are this PR.
  const keyed = { prefixes: [], subjects: ['pr-fe-7', 'pr-shop-app-8', 'pr-fe-8'], repoKey: 'fe' };
  assert.equal(subjectFor(prRecord(raw({ number: 7, headRefName: 'misc', title: 'x' }), 'acme/shop-app'), keyed), 'pr-fe-7');
  assert.equal(subjectFor(prRecord(raw({ number: 8, headRefName: 'misc', title: 'x' }), 'acme/shop-app'), keyed), 'pr-shop-app-8', 'the run log\'s name first');
  assert.equal(subjectFor(prRecord(raw({ number: 7, headRefName: 'misc', title: 'x' }), 'acme/shop-app'), { prefixes: [], subjects: ['pr-fe-7'] }), null, 'no key known: as before');
  // A key of another project's prefix is not this project's ticket; SHOP-120 is not SHOP-12.
  assert.equal(subjectFor(prRecord(raw({ number: 5, headRefName: 'fix/SHOP-120', title: 'x' }), 'acme/shop-app'), ctx), null);
});

test('syncVault: writes remote.yaml into matched subject folders only, one gh call per GitHub repo', T, async () => {
  const v = vault({ projects: { gh: projGh, bb: projBb }, subjects: { gh: ['SHOP-12', 'pr-shop-web-2'], bb: ['LEG-1'] } });
  const gh = fakeGh({
    'acme/shop-app': [raw(), raw({ number: 8, state: 'MERGED', mergedAt: '2026-11-04T00:00:00Z', createdAt: '2026-10-20T00:00:00Z', headRefName: 'SHOP-12-part-1' }), raw({ number: 11, headRefName: 'nothing', title: 'x' })],
    'acme/shop-web': [raw({ number: 2, headRefName: 'w', title: 'web', url: 'https://github.com/acme/shop-web/pull/2' })],
  });
  const now = new Date('2026-11-07T12:00:00Z');
  const r = await syncVault({ vault: v, run: gh.run, now });

  const lists = gh.calls.filter((a) => a[1] === 'list' && a.includes('--author'));
  assert.equal(lists.length, 2, 'one list of yours per GitHub repo; Bitbucket is not called');
  for (const args of lists) {
    assert.deepEqual(args.slice(0, 2), ['pr', 'list']);
    for (const flag of ['--author', '@me', '--state', 'all', '--json']) assert.ok(args.includes(flag), flag);
  }
  assert.ok(gh.calls.filter((a) => a[1] === 'view').every((a) => a.includes('reviews,comments,commits')), 'a PR\'s history is read on its own: the list stays light');
  assert.deepEqual(r.written.map((w) => `${w.project}/${w.subject}:${w.prs}`).sort(), ['gh/SHOP-12:2', 'gh/pr-shop-web-2:1']);
  assert.equal(r.unmatched, 1);
  assert.deepEqual(r.skipped, [{ project: 'bb', repo: 'acme/legacy-fe', reason: 'bitbucket.org: no pr_api credential in project.yaml' }]);

  const text = fs.readFileSync(path.join(v, 'projects', 'gh', 'tickets', 'SHOP-12', REMOTE_FILE), 'utf8');
  assert.match(text, /^# /m, 'a header says what wrote it');
  assert.match(text, /^synced: "2026-11-07T12:00:00.000Z"$/m);
  const lines = text.split('\n').filter((l) => l.startsWith('  - '));
  assert.equal(lines.length, 2);
  assert.ok(lines[0].includes('number: 8') && lines[1].includes('number: 7'), 'oldest PR first');
  assert.ok(lines[0].includes('state: merged'));
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'gh', 'tickets', 'nothing')), 'no folder created');
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'bb', 'tickets', 'LEG-1', REMOTE_FILE)));
});

test('plan 063 review: an open GitHub PR\'s threads are asked with owner and name as text, its number as a number', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: ['SHOP-12'] } });
  const gh = fakeGh({ 'acme/shop-app': [raw()], 'acme/shop-web': [] });
  const asked = [];
  const run = (args) => {
    if (args[1] === 'graphql') { asked.push(args); return JSON.stringify({ data: { repository: { pullRequest: { reviewThreads: { nodes: [{ isResolved: false }] } } } } }); }
    return gh.run(args);
  };
  await syncVault({ vault: v, run, now: new Date('2026-11-07T12:00:00Z') });
  assert.ok(asked.length >= 1);
  const flag = (a, k) => a[a.findIndex((x) => x.startsWith(`${k}=`)) - 1];
  for (const a of asked) { assert.equal(flag(a, 'owner'), '-f'); assert.equal(flag(a, 'name'), '-f'); assert.equal(flag(a, 'number'), '-F'); }
  assert.match(fs.readFileSync(path.join(v, 'projects', 'gh', 'tickets', 'SHOP-12', REMOTE_FILE), 'utf8'), /pending: 1/);
});

test('syncVault: a repo failing keeps the whole project as it was (no partial facts); it is reported', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: ['SHOP-12'] } });
  const file = path.join(v, 'projects', 'gh', 'tickets', 'SHOP-12', REMOTE_FILE);
  fs.writeFileSync(file, 'synced: "2026-11-01T00:00:00.000Z"\nprs:\n  - {repo: acme/shop-web, number: 3, state: open}\n');
  const before = fs.readFileSync(file, 'utf8');
  const gh = fakeGh({ 'acme/shop-app': [raw({ state: 'MERGED', mergedAt: '2026-11-03T00:00:00Z' })] }); // shop-web is missing: the fake throws
  const r = await syncVault({ vault: v, run: gh.run, now: new Date() });
  assert.deepEqual(r.written, []);
  assert.deepEqual(r.skipped.map((s) => s.repo ?? s.project), ['acme/shop-web', 'gh']);
  assert.match(r.skipped[0].reason, /no such repo/);
  assert.match(r.skipped[1].reason, /kept as it was/);
  assert.equal(fs.readFileSync(file, 'utf8'), before, 'the open PR of the failing repo is not dropped');
});

test('syncVault: a remote.yaml no PR matches any more is removed, so a PR never sits in two tasks; dry run writes nothing', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: ['SHOP-12', 'WIP-fix-shop-12-login'] } });
  const stale = path.join(v, 'projects', 'gh', 'tickets', 'WIP-fix-shop-12-login', REMOTE_FILE);
  fs.writeFileSync(stale, 'synced: "2026-11-01T00:00:00.000Z"\nprs:\n  - {repo: acme/shop-app, number: 7, state: open}\n');
  const gh = fakeGh({ 'acme/shop-app': [raw()], 'acme/shop-web': [] });
  const dry = await syncVault({ vault: v, run: gh.run, now: new Date(), dryRun: true });
  assert.deepEqual(dry.removed, ['gh/WIP-fix-shop-12-login']);
  assert.ok(fs.existsSync(stale), 'dry run removes nothing');
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'gh', 'tickets', 'SHOP-12', REMOTE_FILE)), 'dry run writes nothing');
  const r = await syncVault({ vault: v, run: gh.run, now: new Date() });
  assert.deepEqual(r.written.map((w) => w.subject), ['SHOP-12']);
  assert.deepEqual(r.removed, ['gh/WIP-fix-shop-12-login']);
  assert.ok(!fs.existsSync(stale));
  assert.ok(gh.calls.filter((a) => a[1] === 'list').every((a) => a[a.indexOf('--limit') + 1] === '500'), 'a long list of PRs is read');
});

test('syncVault: --project limits the sync to one project', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: ['SHOP-12'] } });
  const only = fakeGh({});
  const r2 = await syncVault({ vault: v, run: only.run, now: new Date(), project: 'nope' });
  assert.equal(only.calls.length, 0);
  assert.deepEqual(r2.written, []);
});

test('every: due without a mark or with a bad one, not due inside the interval, due after it; the mark is per Vault', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: [] } });
  const t0 = new Date('2026-11-07T12:00:00Z');
  const at = (min) => new Date(t0.getTime() + min * 60000);
  assert.equal(due({ vault: v, now: t0, everyMin: 15 }), true, 'never ran');
  markRun(v, t0);
  assert.equal(due({ vault: v, now: at(10), everyMin: 15 }), false);
  assert.equal(due({ vault: v, now: at(16), everyMin: 15 }), true);
  fs.writeFileSync(path.join(v, 'local', 'pr-sync-last.json'), 'not json');
  assert.equal(due({ vault: v, now: at(1), everyMin: 15 }), true, 'a bad mark never blocks the sync');
});

// --- Bitbucket Cloud (project.yaml bindings.pr_api) -----------------------------------------------------------------
const BASE = 'https://api.bitbucket.org/2.0/repositories';
const projBbApi = `id: bb\nname: "Bb"\nrepos:\n  fe: { remote: "bitbucket.org/acme/legacy-fe" }\nbindings:\n  tracker: { kind: jira, key_prefix: LEG }\n  pr_host: bitbucket\n  pr_api: { base: "${BASE}", user_env: BB_U, token_env: BB_T }\n`;
const bb = (o = {}) => ({
  id: 5, title: 'LEG-1 fix', state: 'OPEN', draft: false, source: { branch: { name: 'fix/LEG-1-x' } },
  created_on: '2026-11-01T10:00:00.000000+00:00', updated_on: '2026-11-02T10:00:00.000000+00:00',
  links: { html: { href: 'https://bitbucket.org/acme/legacy-fe/pull-requests/5' } }, participants: [], ...o,
});
/** A fake fetch: pages of PRs per repository, build statuses per PR id, every request recorded. */
function fakeFetch(pages, { status = 200, statuses = {} } = {}) {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url: String(url), headers: init?.headers ?? {} });
    if (status !== 200) return { ok: false, status, json: async () => ({}) };
    const u = new URL(url);
    const st = /\/pullrequests\/(\d+)\/statuses$/.exec(u.pathname);
    if (st) return { ok: true, status: 200, json: async () => ({ values: (statuses[st[1]] ?? []).map((state) => ({ state })) }) };
    const page = Number(u.searchParams.get('page') ?? '1');
    const values = pages[page - 1] ?? [];
    return { ok: true, status: 200, json: async () => ({ values, ...(page < pages.length ? { next: `${BASE}/acme/legacy-fe/pullrequests?page=${page + 1}` } : {}) }) };
  };
  return { fetchFn, calls };
}

test('bbRecord: states, draft, review from the participants, merge and close times; CI is none (the token reads no pipeline)', T, () => {
  const r = bbRecord(bb(), 'acme/legacy-fe');
  assert.deepEqual(r, {
    repo: 'acme/legacy-fe', number: 5, title: 'LEG-1 fix', url: 'https://bitbucket.org/acme/legacy-fe/pull-requests/5', state: 'open', ci: 'none',
    review: 'review_required', branch: 'fix/LEG-1-x', created: '2026-11-01T10:00:00.000Z', updated: '2026-11-02T10:00:00.000Z', merged: null, closed: null,
    author: null, mine: null,
  });
  assert.equal(bbRecord(bb({ draft: true }), 'a/b').state, 'draft');
  const merged = bbRecord(bb({ state: 'MERGED' }), 'a/b');
  assert.deepEqual([merged.state, merged.merged, merged.closed], ['merged', '2026-11-02T10:00:00.000Z', null]);
  for (const s of ['DECLINED', 'SUPERSEDED']) assert.deepEqual([bbRecord(bb({ state: s }), 'a/b').state, bbRecord(bb({ state: s }), 'a/b').closed], ['closed', '2026-11-02T10:00:00.000Z']);
  const p = (role, state) => ({ role, state, approved: state === 'approved' });
  assert.equal(bbRecord(bb({ participants: [p('REVIEWER', 'approved')] }), 'a/b').review, 'approved');
  assert.equal(bbRecord(bb({ participants: [p('REVIEWER', 'approved'), p('REVIEWER', 'changes_requested')] }), 'a/b').review, 'changes_requested');
  assert.equal(bbRecord(bb({ participants: [p('PARTICIPANT', null)] }), 'a/b').review, 'review_required');
  assert.equal(bbRecord(bb({ state: 'MERGED', participants: [] }), 'a/b').review, 'none', 'a closed PR asks no review');
  assert.ok(!bbRecord(bb({ title: `token=${'Ab1'.repeat(12)}` }), 'a/b').title.includes('Ab1Ab1'), 'title redacted');
});

test('listBitbucket: every state, the fields asked for, Basic auth, pages followed up to the limit; a refusal names the status, never the token', T, async () => {
  const f = fakeFetch([[bb({ id: 1 })], [bb({ id: 2 })], [bb({ id: 3 })]]);
  const out = await listBitbucket('acme/legacy-fe', { base: BASE, user: 'me@x', token: 'SECRET-TOKEN', fetchFn: f.fetchFn, pages: 2 });
  assert.deepEqual(out.map((v) => v.id), [1, 2], 'stops at the page limit');
  const u = new URL(f.calls[0].url);
  assert.equal(u.origin + u.pathname, `${BASE}/acme/legacy-fe/pullrequests`);
  assert.deepEqual(u.searchParams.getAll('state'), ['OPEN', 'MERGED', 'DECLINED', 'SUPERSEDED']);
  assert.ok(u.searchParams.get('fields').includes('values.participants.state'));
  assert.equal(f.calls[0].headers.Authorization, `Basic ${Buffer.from('me@x:SECRET-TOKEN').toString('base64')}`);
  const refused = fakeFetch([], { status: 403 });
  await assert.rejects(listBitbucket('acme/legacy-fe', { base: BASE, user: 'u', token: 'SECRET-TOKEN', fetchFn: refused.fetchFn }), (e) => /403/.test(e.message) && !e.message.includes('SECRET-TOKEN'));
  await assert.rejects(listBitbucket('acme/legacy-fe', { base: 'http://evil.example/2.0', user: 'u', token: 't', fetchFn: f.fetchFn }), /api\.bitbucket\.org/);
});

test('syncVault: a Bitbucket project reads its PRs with the credential its project.yaml names; without it, it is skipped', T, async () => {
  const v = vault({ projects: { bb: projBbApi }, subjects: { bb: ['LEG-1'] } });
  const f = fakeFetch([[bb(), bb({ id: 6, source: { branch: { name: 'other' } }, title: 'x' })]]);
  const r = await syncVault({ vault: v, run: () => { throw new Error('gh not used'); }, fetchFn: f.fetchFn, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date('2026-11-07T12:00:00Z') });
  assert.deepEqual(r.written, [{ project: 'bb', subject: 'LEG-1', prs: 1 }]);
  assert.equal(r.unmatched, 1);
  assert.match(fs.readFileSync(path.join(v, 'projects', 'bb', 'tickets', 'LEG-1', REMOTE_FILE), 'utf8'), /source: bitbucket/);
  const none = await syncVault({ vault: v, fetchFn: f.fetchFn, env: {}, now: new Date() });
  assert.deepEqual(none.skipped, [{ project: 'bb', repo: 'acme/legacy-fe', reason: 'bitbucket.org: BB_U or BB_T is not set' }]);
});

test('ghEvents: reviews, comments and commits in time order; who did it, never what they wrote', T, () => {
  const out = ghEvents({
    reviews: [{ author: { login: 'ana' }, state: 'CHANGES_REQUESTED', submittedAt: '2026-11-03T00:00:00Z', body: 'SECRET TEXT' }, { author: { login: 'bo' }, state: 'APPROVED', submittedAt: '2026-11-05T00:00:00Z' }, { author: { login: 'cy' }, state: 'COMMENTED', submittedAt: '2026-11-04T00:00:00Z' }, { state: 'PENDING', submittedAt: null }],
    comments: [{ author: { login: 'cy' }, createdAt: '2026-11-02T00:00:00Z', body: 'SECRET TEXT' }],
    commits: [{ oid: 'abcdef1234567', committedDate: '2026-11-01T00:00:00Z', authors: [{ name: 'Me' }] }],
  });
  assert.deepEqual(out, [
    { kind: 'commit', at: '2026-11-01T00:00:00.000Z', by: 'Me', sha: 'abcdef123' },
    { kind: 'comment', at: '2026-11-02T00:00:00.000Z', by: 'cy' },
    { kind: 'changes_requested', at: '2026-11-03T00:00:00.000Z', by: 'ana' },
    { kind: 'reviewed', at: '2026-11-04T00:00:00.000Z', by: 'cy' },
    { kind: 'approved', at: '2026-11-05T00:00:00.000Z', by: 'bo' },
  ]);
  assert.ok(!JSON.stringify(out).includes('SECRET'));
  // Plan 041 review 1: a commit's author by the login its comments carry, so the author's own replies are not feedback.
  assert.equal(ghEvents({ commits: [{ oid: 'abc', committedDate: '2026-11-01T00:00:00Z', authors: [{ name: 'Ana Dev', login: 'ana' }] }] })[0].by, 'ana');
  assert.deepEqual(ghEvents([]), []);
  assert.deepEqual(ghEvents(null), []);
});

test('bbEvents: approvals, requested changes, comments; a push only when the commit changes, in time order', T, () => {
  const out = bbEvents([
    { update: { date: '2026-11-04T00:00:00+00:00', author: { display_name: 'Me' }, source: { commit: { hash: 'bbbbbbbbbbbb' } } } },
    { approval: { date: '2026-11-05T00:00:00+00:00', user: { display_name: 'Bo' } } },
    { changes_requested: { date: '2026-11-03T00:00:00+00:00', user: { display_name: 'Ana' } } },
    { comment: { created_on: '2026-11-02T12:00:00+00:00', user: { display_name: 'Cy' }, content: { raw: 'SECRET TEXT' } } },
    { update: { date: '2026-11-02T00:00:00+00:00', author: { display_name: 'Me' }, source: { commit: { hash: 'aaaaaaaaaaaa' } }, title: 'renamed' } },
    { update: { date: '2026-11-01T00:00:00+00:00', author: { display_name: 'Me' }, source: { commit: { hash: 'aaaaaaaaaaaa' } } } },
    { something_new: { date: '2026-11-01T00:00:00+00:00' } },
  ]);
  assert.deepEqual(out, [
    { kind: 'comment', at: '2026-11-02T12:00:00.000Z', by: 'Cy' },
    { kind: 'changes_requested', at: '2026-11-03T00:00:00.000Z', by: 'Ana' },
    { kind: 'push', at: '2026-11-04T00:00:00.000Z', by: 'Me', sha: 'bbbbbbbbb' },
    { kind: 'approved', at: '2026-11-05T00:00:00.000Z', by: 'Bo' },
  ]);
  assert.ok(!JSON.stringify(out).includes('SECRET'));
  assert.deepEqual(bbEvents(undefined), []);
});

test('a PR\'s events keep the newest when there are too many, and survive the file', T, () => {
  const many = ghEvents({ comments: Array.from({ length: 90 }, (_, i) => ({ author: { login: `u${i}` }, createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString() })) });
  assert.equal(many.length, 60);
  assert.equal(many.at(-1).by, 'u89');
});

test('syncVault: an open PR reads its history each time, a settled one once; a failed read keeps what the file had', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: ['SHOP-12'] } });
  const merged = raw({ number: 8, state: 'MERGED', mergedAt: '2026-11-04T00:00:00Z', createdAt: '2026-10-20T00:00:00Z', headRefName: 'SHOP-12-part-1' });
  const views = [];
  let fail = false;
  const run = (args) => {
    if (args[1] === 'list') return JSON.stringify(args.includes('acme/shop-app') ? [raw(), merged] : []);
    if (args[0] === 'api') throw new Error('gh: not signed in'); // your account (plan 043): not a PR read
    views.push(args[2]);
    if (fail) throw new Error('gh failed');
    return JSON.stringify({ reviews: [{ author: { login: 'ana' }, state: 'APPROVED', submittedAt: '2026-11-03T00:00:00Z' }] });
  };
  const read = () => parseFlowYaml(fs.readFileSync(path.join(v, 'projects', 'gh', 'tickets', 'SHOP-12', REMOTE_FILE), 'utf8')).prs;
  await syncVault({ vault: v, run, now: new Date() });
  assert.deepEqual(views.sort(), ['7', '8']);
  assert.deepEqual(read().map((p) => p.events), [[{ kind: 'approved', at: '2026-11-03T00:00:00.000Z', by: 'ana' }], [{ kind: 'approved', at: '2026-11-03T00:00:00.000Z', by: 'ana' }]], 'the events come back from the file');

  views.length = 0;
  await syncVault({ vault: v, run, now: new Date() });
  assert.deepEqual(views, ['7'], 'nothing changed on the merged PR: no second read');

  // A file from when GitHub's commits were written as pushes: its settled PRs are read once more, to say it right.
  const file = path.join(v, 'projects', 'gh', 'tickets', 'SHOP-12', REMOTE_FILE);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll('approved', 'push'));
  views.length = 0;
  await syncVault({ vault: v, run, now: new Date() });
  assert.deepEqual(views.sort(), ['7', '8'], 'a GitHub history that says push is read again');
  assert.deepEqual(read().find((p) => p.number === 8).events.map((e) => e.kind), ['approved']);

  fail = true;
  const r = await syncVault({ vault: v, run, now: new Date() });
  assert.deepEqual(r.skipped, [], 'a failed history read does not fail the sync');
  assert.equal(read().find((p) => p.number === 7).events.length, 1, 'it keeps what it had');
});

test('syncVault: a settled PR\'s history is read a few per sync, so the first sync of a long list stays short', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: ['SHOP-12'] } });
  const old = Array.from({ length: 35 }, (_, i) => raw({ number: 100 + i, state: 'MERGED', mergedAt: '2026-11-04T00:00:00Z', headRefName: 'SHOP-12-x' }));
  const views = [];
  const run = (args) => { if (args[1] === 'list') return JSON.stringify(args.includes('acme/shop-app') ? old : []); if (args[0] === 'api') return '{}'; views.push(args[2]); return '{}'; };
  await syncVault({ vault: v, run, now: new Date() });
  assert.equal(views.length, 30);
  views.length = 0;
  await syncVault({ vault: v, run, now: new Date() });
  assert.equal(views.length, 5, 'the rest come next time');
});

test('syncVault (Bitbucket): an open PR\'s activity comes with the credential, and a refusal costs only its history', T, async () => {
  const v = vault({ projects: { bb: projBbApi }, subjects: { bb: ['LEG-1'] } });
  const pages = [[bb({ id: 5 })]];
  const f = fakeFetch(pages);
  const inner = f.fetchFn;
  const activity = async (url, init) => {
    if (!/\/pullrequests\/5\/activity/.test(String(url))) return inner(url, init);
    assert.match(String(init?.headers?.Authorization ?? ''), /^Basic /);
    return { ok: true, status: 200, json: async () => ({ values: [{ approval: { date: '2026-11-05T00:00:00+00:00', user: { display_name: 'Bo' } } }] }) };
  };
  await syncVault({ vault: v, fetchFn: activity, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date() });
  const read = () => parseFlowYaml(fs.readFileSync(path.join(v, 'projects', 'bb', 'tickets', 'LEG-1', REMOTE_FILE), 'utf8')).prs[0];
  assert.deepEqual(read().events, [{ kind: 'approved', at: '2026-11-05T00:00:00.000Z', by: 'Bo' }]);
  const refused = async (url, init) => (/\/activity/.test(String(url)) ? { ok: false, status: 403, json: async () => ({}) } : inner(url, init));
  const r = await syncVault({ vault: v, fetchFn: refused, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date() });
  assert.deepEqual(r.skipped, []);
  assert.equal(read().events.length, 1);
});

test('bbCi: a PR\'s build statuses in one word: any failure or stop is red, anything running is pending, all passed is green', T, () => {
  const s = (...states) => states.map((state) => ({ state }));
  assert.equal(bbCi([]), 'none');
  assert.equal(bbCi(null), 'none');
  assert.equal(bbCi(s('SUCCESSFUL', 'SUCCESSFUL')), 'green');
  assert.equal(bbCi(s('SUCCESSFUL', 'INPROGRESS')), 'pending');
  assert.equal(bbCi(s('INPROGRESS', 'FAILED')), 'red');
  assert.equal(bbCi(s('STOPPED')), 'red');
});

test('ownAccount: the author of most PRs on branches your sessions worked on; unknown when the evidence is thin or split', T, () => {
  const pr = (account, branch) => ({ author: { account_id: account }, source: { branch: { name: branch } } });
  const mine = new Set(['fix/LEG-1-x', 'feat/LEG-2-y', 'feat/LEG-3-z', 'main']);
  assert.equal(ownAccount([pr('A', 'fix/LEG-1-x'), pr('A', 'feat/LEG-2-y'), pr('A', 'feat/LEG-3-z'), pr('B', 'fix/LEG-1-x'), pr('B', 'other')], mine), 'A');
  assert.equal(ownAccount([pr('A', 'fix/LEG-1-x')], mine), null, 'one PR is not enough');
  assert.equal(ownAccount([pr('A', 'fix/LEG-1-x'), pr('B', 'feat/LEG-2-y')], mine), null, 'a split says nothing');
  assert.equal(ownAccount([pr('B', 'main'), pr('B', 'main'), pr('A', 'fix/LEG-1-x')], mine), null, 'a default branch is everyone\'s');
  assert.equal(ownAccount([], new Set()), null);
});

test('syncVault (Bitbucket): only your PRs reach a ticket, a PR folder keeps its author, an open PR gets its CI; unknown account keeps all, said', T, async () => {
  const v = vault({ projects: { bb: projBbApi }, subjects: { bb: ['LEG-1', 'LEG-2', 'pr-legacy-fe-9'] } });
  fs.writeFileSync(path.join(v, 'projects', 'bb', 'tickets', 'LEG-1', 'logs', '2026-11-01-aaaaaaaa.yaml'), 'v: 2\nbranches: [fix/LEG-1-x, feat/LEG-2-y]\n');
  const me = { account_id: 'A' };
  const them = { account_id: 'B' };
  const pages = [[
    bb({ id: 5, author: me }),
    bb({ id: 6, author: me, state: 'MERGED', title: 'LEG-2 x', source: { branch: { name: 'feat/LEG-2-y' } } }),
    bb({ id: 7, author: them, title: 'LEG-1 their part', source: { branch: { name: 'fix/LEG-1-other' } } }),
    bb({ id: 9, author: them, title: 'their change', source: { branch: { name: 'feat/theirs' } } }),
  ]];
  const f = fakeFetch(pages, { statuses: { 5: ['FAILED'], 9: ['SUCCESSFUL'] } });
  const r = await syncVault({ vault: v, fetchFn: f.fetchFn, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date('2026-11-07T12:00:00Z') });
  assert.deepEqual(r.written.map((w) => `${w.subject}:${w.prs}`).sort(), ['LEG-1:1', 'LEG-2:1', 'pr-legacy-fe-9:1']);
  assert.deepEqual(r.notes, [], 'the account was told from the sessions\' branches');
  const leg1 = fs.readFileSync(path.join(v, 'projects', 'bb', 'tickets', 'LEG-1', REMOTE_FILE), 'utf8');
  assert.ok(leg1.includes('number: 5') && !leg1.includes('number: 7'), 'a teammate\'s PR on your ticket is not yours');
  assert.match(leg1, /ci: red/);
  assert.match(fs.readFileSync(path.join(v, 'projects', 'bb', 'tickets', 'pr-legacy-fe-9', REMOTE_FILE), 'utf8'), /ci: green/);
  assert.ok(!f.calls.some((c) => c.url.includes('/pullrequests/6/statuses')), 'no CI read for a merged PR');

  // Without branches from your sessions, the account cannot be told: every author is kept, and the sync says so.
  const w = vault({ projects: { bb: projBbApi }, subjects: { bb: ['LEG-1'] } });
  const r2 = await syncVault({ vault: w, fetchFn: fakeFetch(pages).fetchFn, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date() });
  assert.deepEqual(r2.written, [{ project: 'bb', subject: 'LEG-1', prs: 2 }]);
  assert.equal(r2.notes.length, 1);
  assert.match(r2.notes[0].reason, /every author kept/);
});

// --- Plan 043: whose PR it is ------------------------------------------------------------------------------------------
const remoteOf = (v, project, subject) => parseFlowYaml(fs.readFileSync(path.join(v, 'projects', project, 'tickets', subject, REMOTE_FILE), 'utf8')).prs;

test('plan 043 prRecord: the author by display name, else login; mine only when your account is known', T, () => {
  const ana = { login: 'ana-dev', name: 'Ana Souza' };
  assert.deepEqual([prRecord(raw({ author: ana }), 'a/b', { login: 'me-dev' })].map((r) => [r.author, r.mine]), [['Ana Souza', false]]);
  assert.deepEqual([prRecord(raw({ author: { login: 'Me-Dev', name: '' } }), 'a/b', { login: 'me-dev' })].map((r) => [r.author, r.mine]), [['Me-Dev', true]]);
  assert.equal(prRecord(raw({ author: ana }), 'a/b').mine, null, 'no account known: not told');
  assert.equal(prRecord(raw({ author: { login: 'x', name: `token=${'Ab1'.repeat(12)}` } }), 'a/b').author.includes('Ab1Ab1'), false, 'redacted like a title');
});

test('plan 043 roleOf: author when yours, else committer, else reviewer (a review or a comment), else null', T, () => {
  const me = new Set(['me-dev', 'me person']);
  const ev = (kind, by) => ({ kind, at: '2026-11-01T00:00:00.000Z', by });
  assert.equal(roleOf({ mine: true, events: [] }, me), 'author');
  assert.equal(roleOf({ mine: false, events: [ev('reviewed', 'Me-Dev'), ev('commit', 'Me Person')] }, me), 'committer');
  assert.equal(roleOf({ mine: false, events: [ev('push', 'me person')] }, me), 'committer');
  assert.equal(roleOf({ mine: false, events: [ev('commit', 'ana-dev'), ev('approved', 'me-dev')] }, me), 'reviewer');
  assert.equal(roleOf({ mine: false, events: [ev('comment', 'me-dev')] }, me), 'reviewer');
  assert.equal(roleOf({ mine: false, events: [ev('comment', 'ana-dev')] }, me), null, 'a review run only in a session leaves no trace on the host');
  assert.equal(roleOf({ mine: null, events: [ev('comment', 'me-dev')] }, new Set()), null, 'no account known');
});

/** A fake `gh` for plan 043: your account, each repo's list, each PR's facts and history; a missing answer throws. */
function fakeGh43({ user, lists = {}, prs = {}, history = {}, reviews = {} }) {
  const calls = [];
  const run = (args) => {
    calls.push(args);
    if (args[0] === 'api' && args[1] === 'user') { if (!user) throw new Error('gh: not signed in'); return JSON.stringify(user); }
    const repo = args[args.indexOf('-R') + 1];
    if (args.includes('--search')) { if (reviews[repo] instanceof Error) throw reviews[repo]; return JSON.stringify(reviews[repo] ?? []); }
    if (args[1] === 'list') return JSON.stringify(lists[repo] ?? []);
    const key = `${repo}#${args[2]}`;
    const json = args[args.indexOf('--json') + 1];
    const table = json.includes('reviews') ? history : prs;
    if (!(key in table)) throw new Error(`no PR ${key}`);
    return JSON.stringify(table[key]);
  };
  return { run, calls };
}

test('plan 043 syncVault (GitHub): a pr-<repo>-<n> folder of someone else\'s PR is read, with its author and your part', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: ['SHOP-12', 'pr-shop-app-40', 'pr-shop-app-41'] } });
  const gh = fakeGh43({
    user: { login: 'me-dev', name: 'Me Person' },
    lists: { 'acme/shop-app': [raw({ author: { login: 'me-dev', name: 'Me Person' } })] },
    prs: { 'acme/shop-app#40': raw({ number: 40, author: { login: 'ana-dev', name: 'Ana Souza' }, headRefName: 'feat/x', title: 'x', url: 'https://github.com/acme/shop-app/pull/40' }) },
    history: { 'acme/shop-app#40': { reviews: [{ state: 'COMMENTED', submittedAt: '2026-11-03T00:00:00Z', author: { login: 'me-dev' } }] }, 'acme/shop-app#7': {} },
  });
  const r = await syncVault({ vault: v, run: gh.run, now: new Date('2026-11-07T12:00:00Z') });
  assert.ok(!r.skipped.some((s) => s.project === 'gh' && !s.repo), 'a PR that cannot be read does not hold the project');
  assert.deepEqual(r.notes.map((n) => n.reason), ['PR #41 could not be read: no PR acme/shop-app#41']);
  const [own] = remoteOf(v, 'gh', 'SHOP-12');
  assert.deepEqual([own.author, own.mine, own.role], ['Me Person', true, 'author']);
  const [theirs] = remoteOf(v, 'gh', 'pr-shop-app-40');
  assert.deepEqual([theirs.number, theirs.author, theirs.mine, theirs.role], [40, 'Ana Souza', false, 'reviewer']);
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'gh', 'tickets', 'pr-shop-app-41', REMOTE_FILE)), 'nothing invented for a PR not read');
  assert.ok(gh.calls.some((a) => a[1] === 'view' && a[2] === '40' && a.at(-1).includes('author')), 'the PR\'s own facts, author included');

  // Settled and already held with its author: not read again. Your account unknown: your own list is still yours.
  const merged = fakeGh43({
    lists: { 'acme/shop-app': [raw({ author: { login: 'me-dev' } })] },
    history: { 'acme/shop-app#7': {} },
  });
  const file = path.join(v, 'projects', 'gh', 'tickets', 'pr-shop-app-40', REMOTE_FILE);
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('state: open', 'state: merged'));
  const r2 = await syncVault({ vault: v, run: merged.run, now: new Date('2026-11-08T12:00:00Z') });
  assert.ok(!merged.calls.some((a) => a[1] === 'view' && a[2] === '40'), 'a settled review PR is kept as held');
  assert.deepEqual(r2.written.map((w) => w.subject).sort(), ['SHOP-12', 'pr-shop-app-40']);
  const [kept] = remoteOf(v, 'gh', 'pr-shop-app-40');
  assert.deepEqual([kept.author, kept.mine, kept.state, kept.role], ['Ana Souza', false, 'merged', 'reviewer'], 'your part as held when your account is not known');
  assert.equal(remoteOf(v, 'gh', 'SHOP-12')[0].mine, true, 'gh --author @me: yours even when gh api user fails');

  // An open one that cannot be read keeps what the file had, and says so.
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('state: merged', 'state: open'));
  const r3 = await syncVault({ vault: v, run: merged.run, now: new Date('2026-11-09T12:00:00Z') });
  assert.equal(remoteOf(v, 'gh', 'pr-shop-app-40')[0].author, 'Ana Souza');
  assert.ok(r3.notes.some((n) => /^PR #40 could not be read/.test(n.reason)));
});

test('plan 043 syncVault (GitHub): review reads share the history budget; a PR with two folders goes to one', T, async () => {
  const many = Array.from({ length: 34 }, (_, i) => `pr-shop-app-${200 + i}`);
  const v = vault({ projects: { gh: projGh }, subjects: { gh: [...many, 'pr-app-200'] } });
  const facts = [];
  const run = (args) => {
    if (args[0] === 'api') return JSON.stringify({ login: 'me-dev' });
    if (args[1] === 'list') return '[]';
    if (!args.at(-1).includes('reviews')) facts.push(args[2]);
    return JSON.stringify(args.at(-1).includes('reviews') ? {} : raw({ number: Number(args[2]), author: { login: 'ana-dev' }, headRefName: 'x', title: 'x' }));
  };
  const r = await syncVault({ vault: v, run, now: new Date() });
  assert.ok(facts.length <= 30, `at most the budget: ${facts.length}`);
  assert.equal(new Set(facts).size, facts.length, 'each PR read once');
  assert.ok(r.written.some((w) => w.subject === 'pr-shop-app-200') && !r.written.some((w) => w.subject === 'pr-app-200'), 'the name\'s folder, not the key\'s');
});

test('plan 043 syncVault (Bitbucket): each PR keeps its author\'s display name, mine when your account is known', T, async () => {
  const v = vault({ projects: { bb: projBbApi }, subjects: { bb: ['LEG-1', 'LEG-2', 'pr-legacy-fe-9'] } });
  fs.writeFileSync(path.join(v, 'projects', 'bb', 'tickets', 'LEG-1', 'logs', '2026-11-01-aaaaaaaa.yaml'), 'v: 2\nbranches: [fix/LEG-1-x, feat/LEG-2-y]\n');
  const me = { account_id: 'A', display_name: 'Me Person' };
  const them = { account_id: 'B', display_name: 'Bea Lima' };
  const pages = [[
    bb({ id: 5, author: me }),
    bb({ id: 6, author: me, state: 'MERGED', title: 'LEG-2 x', source: { branch: { name: 'feat/LEG-2-y' } } }),
    bb({ id: 9, author: them, title: 'their change', source: { branch: { name: 'feat/theirs' } } }),
  ]];
  const f = fakeFetch(pages);
  await syncVault({ vault: v, fetchFn: f.fetchFn, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date('2026-11-07T12:00:00Z') });
  assert.match(new URL(f.calls[0].url).searchParams.get('fields'), /values\.author\.display_name/, 'the author\'s name is asked for');
  const [own] = remoteOf(v, 'bb', 'LEG-1');
  assert.deepEqual([own.author, own.mine, own.role], ['Me Person', true, 'author']);
  const [theirs] = remoteOf(v, 'bb', 'pr-legacy-fe-9');
  assert.deepEqual([theirs.author, theirs.mine, theirs.role], ['Bea Lima', false, null]);

  const w = vault({ projects: { bb: projBbApi }, subjects: { bb: ['pr-legacy-fe-9'] } });
  await syncVault({ vault: w, fetchFn: fakeFetch(pages).fetchFn, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date() });
  assert.deepEqual(remoteOf(w, 'bb', 'pr-legacy-fe-9').map((p) => [p.author, p.mine, p.role]), [['Bea Lima', null, null]], 'account unknown: not told');
});

// Plan 039: a rename that fails must not leave its .tmp behind.
test('markRun whose rename fails leaves no .tmp file behind', () => {
  const v = fs.mkdtempSync(path.join(tmp, 'held-'));
  fs.mkdirSync(path.join(v, 'local', 'pr-sync-last.json', 'held'), { recursive: true });
  assert.throws(() => markRun(v));
  assert.deepEqual(fs.readdirSync(path.join(v, 'local')).filter((f) => f.endsWith('.tmp')), []);
});

// --- Plan 048 D8: the PRs that wait for your review ---------------------------------------------------------------------
const reviewsOf = (v, project) => parseFlowYaml(fs.readFileSync(path.join(v, 'projects', project, 'tickets', REVIEWS_FILE), 'utf8'));

test('plan 048 bbAwaitsMe: open, not a draft, someone else\'s, and you a reviewer who has not answered', T, () => {
  const you = (o = {}) => ({ role: 'REVIEWER', user: { account_id: 'A' }, approved: false, state: null, ...o });
  const pr = (o = {}) => bb({ author: { account_id: 'B' }, participants: [you()], ...o });
  assert.equal(bbAwaitsMe(pr(), 'A'), true);
  assert.equal(bbAwaitsMe(pr({ participants: [you({ approved: true, state: 'approved' })] }), 'A'), false, 'approved');
  assert.equal(bbAwaitsMe(pr({ participants: [you({ state: 'changes_requested' })] }), 'A'), false, 'answered');
  assert.equal(bbAwaitsMe(pr({ participants: [you({ role: 'PARTICIPANT' })] }), 'A'), false, 'a comment, not a review asked');
  assert.equal(bbAwaitsMe(pr({ state: 'MERGED' }), 'A'), false);
  assert.equal(bbAwaitsMe(pr({ draft: true }), 'A'), false);
  assert.equal(bbAwaitsMe(pr({ author: { account_id: 'A' } }), 'A'), false, 'your own PR');
  assert.equal(bbAwaitsMe(pr(), null), false, 'your account unknown: nothing is told');
});

test('plan 048 syncVault (GitHub): the open PRs that ask your review go to the project\'s reviews file, yours left out', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: ['SHOP-12'] } });
  const ana = { login: 'ana-dev', name: 'Ana Souza' };
  const gh = fakeGh43({
    user: { login: 'me-dev', name: 'Me Person' },
    lists: { 'acme/shop-app': [raw({ author: { login: 'me-dev' } })] },
    history: { 'acme/shop-app#7': {} },
    reviews: { 'acme/shop-app': [raw({ number: 50, author: ana, headRefName: 'feat/SHOP-30-x', title: 'Their change', url: 'https://github.com/acme/shop-app/pull/50' }), raw({ number: 51, author: { login: 'me-dev' } })] },
  });
  const r = await syncVault({ vault: v, run: gh.run, now: new Date('2026-11-07T12:00:00Z') });
  const search = gh.calls.find((a) => a.includes('--search'));
  for (const flag of ['pr', 'list', '--search', 'review-requested:@me', '--state', 'open', '--json']) assert.ok(search.includes(flag), flag);
  const y = reviewsOf(v, 'gh');
  assert.equal(y.synced, '2026-11-07T12:00:00.000Z');
  assert.deepEqual(y.prs.map((p) => [p.repo, p.number, p.author, p.mine, p.branch]), [['acme/shop-app', 50, 'Ana Souza', false, 'feat/SHOP-30-x']]);
  assert.deepEqual(r.reviews, [{ project: 'gh', prs: 1 }]);
  assert.ok(!r.written.some((w) => w.subject === REVIEWS_FILE), 'the reviews file is no subject');
});

test('plan 048 syncVault: a review search that fails keeps the file as it was and says so; a dry run writes none', T, async () => {
  const v = vault({ projects: { gh: projGh }, subjects: { gh: ['SHOP-12'] } });
  const file = path.join(v, 'projects', 'gh', 'tickets', REVIEWS_FILE);
  fs.writeFileSync(file, 'synced: "2026-11-01T00:00:00.000Z"\nsource: github\nprs: []\n');
  const gh = fakeGh43({ user: { login: 'me-dev' }, lists: {}, reviews: { 'acme/shop-app': new Error('gh: search failed') } });
  const r = await syncVault({ vault: v, run: gh.run, now: new Date('2026-11-07T12:00:00Z') });
  assert.equal(reviewsOf(v, 'gh').synced, '2026-11-01T00:00:00.000Z', 'kept');
  assert.ok(r.notes.some((n) => /review/i.test(n.reason)));
  const w = vault({ projects: { gh: projGh }, subjects: { gh: [] } });
  await syncVault({ vault: w, run: fakeGh43({ user: { login: 'me-dev' } }).run, now: new Date(), dryRun: true });
  assert.ok(!fs.existsSync(path.join(w, 'projects', 'gh', 'tickets', REVIEWS_FILE)));
});

test('plan 048 syncVault (Bitbucket): a teammate\'s open PR that waits for your review is written; your account unknown writes none', T, async () => {
  const v = vault({ projects: { bb: projBbApi }, subjects: { bb: ['LEG-1', 'LEG-2'] } });
  fs.writeFileSync(path.join(v, 'projects', 'bb', 'tickets', 'LEG-1', 'logs', '2026-11-01-aaaaaaaa.yaml'), 'v: 2\nbranches: [fix/LEG-1-x, feat/LEG-2-y]\n');
  const me = { account_id: 'A', display_name: 'Me' };
  const them = { account_id: 'B', display_name: 'Ana Souza' };
  const asked = [{ role: 'REVIEWER', user: { account_id: 'A' }, approved: false, state: null }];
  const pages = [[
    bb({ id: 5, author: me }),
    bb({ id: 6, author: me, title: 'LEG-2 x', source: { branch: { name: 'feat/LEG-2-y' } } }),
    bb({ id: 7, author: them, title: 'LEG-9 their part', source: { branch: { name: 'feat/LEG-9-theirs' } }, participants: asked }),
    bb({ id: 8, author: them, participants: [{ ...asked[0], approved: true, state: 'approved' }] }),
  ]];
  const r = await syncVault({ vault: v, fetchFn: fakeFetch(pages).fetchFn, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date('2026-11-07T12:00:00Z') });
  assert.deepEqual(reviewsOf(v, 'bb').prs.map((p) => [p.number, p.author, p.mine]), [[7, 'Ana Souza', false]]);
  assert.deepEqual(r.reviews, [{ project: 'bb', prs: 1 }]);
  const u = vault({ projects: { bb: projBbApi }, subjects: { bb: ['LEG-1'] } });
  await syncVault({ vault: u, fetchFn: fakeFetch(pages).fetchFn, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date() });
  assert.ok(!fs.existsSync(path.join(u, 'projects', 'bb', 'tickets', REVIEWS_FILE)), 'nobody known to review for');
});

test('plan 048 listBitbucket: the fields name each participant\'s account, so a review asked of you can be told', T, async () => {
  const f = fakeFetch([[bb()]]);
  await listBitbucket('acme/legacy-fe', { base: BASE, user: 'u', token: 't', fetchFn: f.fetchFn });
  assert.ok(new URL(f.calls[0].url).searchParams.get('fields').includes('values.participants.user.account_id'));
});

test('plan 048 review: a project with a repository skipped (no credential) keeps its reviews file as it was', T, async () => {
  const mixed = 'id: mx\nname: "Mx"\nrepos:\n  app: { remote: "github.com/acme/shop-app" }\n  fe: { remote: "bitbucket.org/acme/legacy-fe" }\nbindings:\n  tracker: { kind: jira, key_prefix: SHOP }\n';
  const v = vault({ projects: { mx: mixed }, subjects: { mx: ['SHOP-12'] } });
  const gh = fakeGh43({ user: { login: 'me-dev' }, lists: { 'acme/shop-app': [] }, reviews: { 'acme/shop-app': [] } });
  const r = await syncVault({ vault: v, run: gh.run, env: {}, now: new Date('2026-11-07T12:00:00Z') });
  assert.ok(r.skipped.some((s) => s.project === 'mx' && s.repo === 'acme/legacy-fe'), 'the Bitbucket repository is skipped');
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'mx', 'tickets', REVIEWS_FILE)), 'not a true empty list: a repository was not read');
  assert.deepEqual(r.reviews, []);
});

// --- Plan 063 S3: review signals --------------------------------------------------------------------------------------
test('plan 063 S3 ticketOf: the first key of the prefixes in the branch, else the title, upper case', T, () => {
  assert.equal(ticketOf({ branch: 'fix/leg-12-x', title: 'LEG-9 y' }, ['LEG']), 'LEG-12');
  assert.equal(ticketOf({ branch: 'feature/x', title: 'LEG-9: y' }, ['LEG']), 'LEG-9');
  assert.equal(ticketOf({ branch: 'feature/xLEG-9', title: 'none' }, ['LEG']), null, 'a key glued to a word is not one');
  assert.equal(ticketOf({ branch: 'feature/LEG-9', title: '' }, []), null);
});

test('plan 063 S3 bbPending and ghPending: open threads by others, never a reply, a deleted or a resolved one', T, () => {
  const c = (o = {}) => ({ user: { account_id: 'B' }, ...o });
  assert.equal(bbPending([c(), c({ parent: { id: 1 } }), c({ deleted: true }), c({ resolution: { type: 'resolved' } }), c({ user: { account_id: 'A' } })], 'A'), 1);
  assert.equal(bbPending([c(), c({ user: { account_id: 'A' } })], null), 2, 'your account unknown: every open thread counts');
  assert.equal(ghPending({ data: { repository: { pullRequest: { reviewThreads: { nodes: [{ isResolved: false }, { isResolved: true }, { isResolved: false }] } } } } }), 2);
  assert.equal(ghPending({ errors: [{ message: 'x' }] }), null);
});

test('plan 063 S3 syncVault (Bitbucket): an open PR carries its open threads, a PR with no folder goes to the open list, no comment text is written', T, async () => {
  const v = vault({ projects: { bb: projBbApi }, subjects: { bb: ['LEG-1'] } });
  fs.writeFileSync(path.join(v, 'projects', 'bb', 'tickets', 'LEG-1', 'logs', '2026-11-01-aaaaaaaa.yaml'), 'v: 2\nbranches: [fix/LEG-1-x, feat/LEG-3-z]\n');
  const me = { account_id: 'A' }, them = { account_id: 'B' };
  const prs = [bb({ id: 5, author: me }), bb({ id: 8, author: me, title: 'LEG-3 new', source: { branch: { name: 'feat/LEG-3-z' } } }), bb({ id: 11, author: them, title: 'LEG-4 theirs', source: { branch: { name: 'feat/LEG-4' } } })];
  const SECRET = 'please rename this variable';
  const comments = { 5: [{ user: them, content: { raw: SECRET } }, { user: them, resolution: { type: 'resolved' }, content: { raw: SECRET } }], 8: [] };
  const asked = [];
  const fetchFn = async (url) => {
    const u = new URL(url);
    asked.push(u.pathname + u.search);
    const cm = /\/pullrequests\/(\d+)\/comments$/.exec(u.pathname);
    if (cm) return { ok: true, status: 200, json: async () => ({ values: comments[cm[1]] ?? [] }) };
    if (/\/statuses$/.test(u.pathname)) return { ok: true, status: 200, json: async () => ({ values: [] }) };
    if (/\/activity$/.test(u.pathname)) return { ok: true, status: 200, json: async () => ({ values: [] }) };
    return { ok: true, status: 200, json: async () => ({ values: prs }) };
  };
  await syncVault({ vault: v, fetchFn, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date('2026-11-24T12:00:00Z') });
  assert.equal(remoteOf(v, 'bb', 'LEG-1')[0].pending, 1, 'one open thread; the resolved one does not count');
  const open = parseFlowYaml(fs.readFileSync(path.join(v, 'projects', 'bb', 'tickets', OPEN_PRS_FILE), 'utf8')).prs;
  assert.deepEqual(open.map((p) => [p.number, p.ticket, p.pending]), [[8, 'LEG-3', 0]], 'yours, on a ticket with no folder; a teammate\'s is not');
  const comment = asked.find((a) => a.includes('/comments'));
  assert.ok(comment.includes('fields=') && !/content/.test(comment), 'the read asks for no text');
  const written = [REMOTE_FILE, OPEN_PRS_FILE].map((f) => fs.readFileSync(path.join(v, 'projects', 'bb', 'tickets', f === REMOTE_FILE ? path.join('LEG-1', f) : f), 'utf8')).join('\n');
  assert.ok(!written.includes(SECRET), 'no comment text reaches a file');
});

test('plan 063 S3 syncVault: a count that cannot be read keeps the last one', T, async () => {
  const v = vault({ projects: { bb: projBbApi }, subjects: { bb: ['LEG-1'] } });
  fs.writeFileSync(path.join(v, 'projects', 'bb', 'tickets', 'LEG-1', REMOTE_FILE), 'synced: 2026-11-23T00:00:00.000Z\nsource: bitbucket\nprs:\n  - { repo: acme/legacy-fe, number: 5, state: open, pending: 3 }\n');
  const fetchFn = async (url) => (/\/comments/.test(url) ? { ok: false, status: 500, json: async () => ({}) } : { ok: true, status: 200, json: async () => ({ values: /\/pullrequests\?/.test(url) ? [bb({ id: 5 })] : [] }) });
  await syncVault({ vault: v, fetchFn, env: { BB_U: 'me', BB_T: 'tok' }, now: new Date('2026-11-24T12:00:00Z') });
  assert.equal(remoteOf(v, 'bb', 'LEG-1')[0].pending, 3);
});
