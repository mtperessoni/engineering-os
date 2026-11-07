// Tests for tools/pr-sync/sync.mjs (plan 015 slice 1). Offline: a fake `gh` and a temporary Vault, no network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { hostOf, ciOf, prRecord, subjectFor, syncVault, due, markRun, bbRecord, listBitbucket, REMOTE_FILE } from './sync.mjs';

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
    created: '2026-11-01T10:00:00Z', updated: '2026-11-02T10:00:00Z', merged: null, closed: null,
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

test('subjectFor: a ticket key in the branch or title, else pr-<repo>-<n>, else WIP-<branch>; only existing folders', T, async () => {
  const subjects = ['SHOP-12', 'SHOP-30', 'pr-shop-app-9', 'WIP-feat-search-box'];
  const ctx = { prefixes: ['shop'], subjects };
  assert.equal(subjectFor(prRecord(raw(), 'acme/shop-app'), ctx), 'SHOP-12');
  assert.equal(subjectFor(prRecord(raw({ headRefName: 'misc', title: 'Shop-30: copy' }), 'acme/shop-app'), ctx), 'SHOP-30');
  // A key whose folder does not exist does not create one, and falls through to the other names.
  assert.equal(subjectFor(prRecord(raw({ number: 9, headRefName: 'fix/SHOP-99', title: 'x' }), 'acme/shop-app'), ctx), 'pr-shop-app-9');
  assert.equal(subjectFor(prRecord(raw({ number: 3, headRefName: 'feat/Search_Box', title: 'x' }), 'acme/shop-app'), ctx), 'WIP-feat-search-box');
  assert.equal(subjectFor(prRecord(raw({ number: 4, headRefName: 'chore/other', title: 'x' }), 'acme/shop-app'), ctx), null);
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

  assert.equal(gh.calls.length, 2, 'Bitbucket is not called');
  for (const args of gh.calls) {
    assert.deepEqual(args.slice(0, 2), ['pr', 'list']);
    for (const flag of ['--author', '@me', '--state', 'all', '--json']) assert.ok(args.includes(flag), flag);
  }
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
  assert.ok(gh.calls.every((a) => a[a.indexOf('--limit') + 1] === '500'), 'a long PR history is read');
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
/** A fake fetch: pages of PRs per repository, every request recorded. */
function fakeFetch(pages, { status = 200 } = {}) {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url: String(url), headers: init?.headers ?? {} });
    if (status !== 200) return { ok: false, status, json: async () => ({}) };
    const u = new URL(url);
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
