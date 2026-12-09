// Runner tests (plan 021 slice 1; plan 058 slices 4a and 4c): offline, with a fake Bitbucket, a fake gh, a fake claude and a fake git.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inWindow, decide, scanPrs, scanGithubPrs, scanTracker, parseTracker, claudeArgs, takeLock, runJob, resultOf, credentials, validateJob, GUARD, UNATTENDED } from './runner.mjs';

const T = { timeout: 10000 };
const ME = '{me}';
const scratch = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cron-'));
const job = (over = {}) => ({
  every: '3h', from: '09:00', to: '18:00', days: 'mon-fri',
  check: { source: 'bitbucket-prs', repo: 'w/r', me: ME, max: 3 },
  run: { prompt: '/review {id} --no-post', cleanup: ['.out/{id}/head'] },
  permissionMode: 'acceptEdits', allowedTools: ['Read'], maxBudgetUsd: 3, timeoutMin: 30, publishes: false, ...over,
});

// --- credentials (plan 045 D3) ---------------------------------------------------------------------------------

test('a job that names its project\'s variables reads only those, from the environment or the secrets file', T, () => {
  const d = scratch();
  const secrets = path.join(d, 'secrets.env');
  fs.writeFileSync(secrets, '# local\nACME_BITBUCKET_TOKEN="file-token"\nOTHER=x\n');
  const netrc = path.join(d, '.netrc');
  fs.writeFileSync(netrc, 'machine api.bitbucket.org login shared password shared-pass\n');
  const names = { user: 'ACME_BITBUCKET_USER', token: 'ACME_BITBUCKET_TOKEN' };
  const env = { ACME_BITBUCKET_USER: 'acme-user', BITBUCKET_USER: 'globex-user', BITBUCKET_TOKEN: 'globex-token' };
  assert.deepEqual(credentials({ env, netrc, secrets, names }), { user: 'acme-user', password: 'file-token' });
  // Named but unset: no fallback to the generic variables or ~/.netrc, which another company's job may share.
  assert.equal(credentials({ env: { BITBUCKET_USER: 'u', BITBUCKET_TOKEN: 't' }, netrc, secrets: path.join(d, 'none.env'), names }), null);
  // A job file from before plan 045 names nothing: the generic variables, then ~/.netrc, as before.
  assert.deepEqual(credentials({ env: { BITBUCKET_USER: 'u', BITBUCKET_TOKEN: 't' }, netrc, secrets }), { user: 'u', password: 't' });
  assert.deepEqual(credentials({ env: {}, netrc, secrets }), { user: 'shared', password: 'shared-pass' });
  fs.rmSync(d, { recursive: true, force: true });
});

test('a job may name its credential variables, never hold their values', T, () => {
  const named = (over) => job({ check: { source: 'bitbucket-prs', repo: 'w/r', me: ME, max: 3, user_env: 'ACME_BITBUCKET_USER', token_env: 'ACME_BITBUCKET_TOKEN', ...over } });
  assert.deepEqual(validateJob(named({})), []);
  assert.ok(validateJob(named({ token_env: 'not a name!' })).some((e) => /token_env/.test(e)));
  assert.ok(validateJob(named({ user_env: undefined })).some((e) => /both/.test(e)));
  const leaked = { ...named({}), run: { prompt: 'review with acme-token-value-1' } };
  assert.ok(validateJob(leaked, { env: { ACME_BITBUCKET_TOKEN: 'acme-token-value-1' } }).some((e) => /secret value/.test(e)));
  // A value pasted where a name goes, and any other *_env key, are judged too (review 1).
  assert.ok(validateJob(named({ token_env: 'pasted-value-here' })).some((e) => /token_env/.test(e)));
  assert.ok(validateJob(named({ password_env: 'hunter2-not-a-name' })).some((e) => /password_env/.test(e)));
  // The named token kept in the secrets file, where the guide puts it, is caught in the prompt too.
  const d = scratch();
  const secrets = path.join(d, 'secrets.env');
  fs.writeFileSync(secrets, 'ACME_BITBUCKET_TOKEN=file-token-value-2\n');
  const pasted = { ...named({}), run: { prompt: 'review with file-token-value-2' } };
  assert.ok(validateJob(pasted, { env: {}, secrets }).some((e) => /secret value/.test(e)));
  fs.rmSync(d, { recursive: true, force: true });
});

// --- window ---------------------------------------------------------------------------------------------------
test('the window holds 09:00 to 18:00 inclusive on weekdays only', T, () => {
  const j = job();
  const at = (s) => new Date(s);
  assert.equal(inWindow(j, at('2026-11-09T09:00:00')), true); // Monday
  assert.equal(inWindow(j, at('2026-11-09T18:00:30')), true);
  assert.equal(inWindow(j, at('2026-11-09T18:02:00')), false);
  assert.equal(inWindow(j, at('2026-11-09T08:59:00')), false);
  assert.equal(inWindow(j, at('2026-11-08T12:00:00')), false); // Sunday
  assert.equal(inWindow({ ...j, days: 'daily' }, at('2026-11-08T12:00:00')), true);
});

// --- triage ---------------------------------------------------------------------------------------------------
const pr = (over = {}) => ({ id: 7, draft: false, author: '{other}', head: 'h2', updated_on: '2026-11-09T10:00:00Z', ...over });
const none = { roots: [], approvedOn: null };
const root = (over = {}) => ({ created_on: '2026-11-09T08:00:00Z', inline: true, open: false, ...over });

test('T1 draft and T2 own PR are skipped', T, () => {
  assert.equal(decide({ pr: pr({ draft: true }), me: ME, mine: none }).reason, 'T1');
  assert.equal(decide({ pr: pr({ author: ME }), me: ME, mine: none }).reason, 'T2');
});

test('T3 a PR never reviewed by me is reviewed', T, () => {
  const d = decide({ pr: pr(), me: ME, mine: none });
  assert.deepEqual([d.reason, d.review], ['T3', true]);
});

test('T4 an open inline comment of mine keeps the PR skipped; an outdated or resolved one does not', T, () => {
  assert.deepEqual(decide({ pr: pr(), me: ME, mine: { roots: [root({ open: true })], approvedOn: null }, entry: { reviewed: 'h1' } }).reason, 'T4');
  const d = decide({ pr: pr(), me: ME, mine: { roots: [root({ open: false })], approvedOn: null }, entry: { reviewed: 'h1' } });
  assert.deepEqual([d.reason, d.review], ['T5', true]);
});

test('T5 without a state entry compares the head date with my last comment or approval', T, () => {
  const mine = { roots: [root({ created_on: '2026-11-09T08:00:00Z' })], approvedOn: null };
  assert.equal(decide({ pr: pr(), me: ME, mine, headDate: '2026-11-09T09:00:00Z' }).reason, 'T5');
  assert.equal(decide({ pr: pr(), me: ME, mine, headDate: '2026-11-09T07:00:00Z' }).reason, 'T6');
  const approved = { roots: [], approvedOn: '2026-11-09T08:30:00Z' };
  assert.equal(decide({ pr: pr(), me: ME, mine: approved, headDate: '2026-11-09T08:00:00Z' }).reason, 'T6');
});

test('T6 same head already reviewed is skipped; T7 a head that failed twice is skipped until it changes', T, () => {
  assert.equal(decide({ pr: pr({ head: 'h1' }), me: ME, mine: none, entry: { reviewed: 'h1' } }).reason, 'T6');
  assert.equal(decide({ pr: pr(), me: ME, mine: none, entry: { failed: { head: 'h2', attempts: 2 } } }).reason, 'T7');
  assert.equal(decide({ pr: pr(), me: ME, mine: none, entry: { failed: { head: 'h1', attempts: 2 } } }).reason, 'T3');
});

// --- Bitbucket scan ---------------------------------------------------------------------------------------------
function fakeBitbucket(prs, comments = {}, details = {}, commits = {}) {
  const calls = [];
  const http = async (url) => {
    calls.push(url);
    const u = new URL(url);
    const p = u.pathname;
    let m;
    if (p.endsWith('/pullrequests')) {
      if (u.searchParams.get('page') === '2') return { values: prs.slice(1) };
      return { values: prs.slice(0, 1), next: `${url}&page=2` };
    }
    if (/pullrequests\/\d+$/.test(p)) return { participants: [] };
    if ((m = p.match(/pullrequests\/(\d+)\/comments\/(\d+)$/))) return details[m[2]] ?? {};
    if ((m = p.match(/pullrequests\/(\d+)\/comments$/))) return { values: comments[m[1]] ?? [] };
    if ((m = p.match(/commit\/(\w+)$/))) return { date: commits[m[1]] };
    throw new Error(`unexpected ${url}`);
  };
  return { http, calls };
}
const bbPr = (id, over = {}) => ({ id, title: `PR ${id}`, draft: false, updated_on: `2026-11-0${id}T10:00:00Z`, author: { uuid: '{other}' }, source: { commit: { hash: `h${id}` } }, participants: [], ...over });

test('scan reads every page, orders oldest first, applies max and checks resolution only for my inline roots', T, async () => {
  const prs = [bbPr(5), bbPr(2), bbPr(3, { author: { uuid: ME } }), bbPr(4), bbPr(1, { draft: true })];
  const comments = {
    4: [{ id: 40, user: { uuid: ME }, inline: { path: 'a' }, created_on: '2026-11-01T00:00:00Z' },
        { id: 41, user: { uuid: ME }, parent: { id: 40 }, created_on: '2026-11-01T00:00:00Z' },
        { id: 42, user: { uuid: '{other}' }, inline: { path: 'a' } }],
    2: [{ id: 20, user: { uuid: ME }, inline: { path: 'a' }, pending: true }], // a draft comment the author cannot see
  };
  const { http, calls } = fakeBitbucket(prs, comments, { 40: { id: 40 } });
  const out = await scanPrs({ check: { repo: 'w/r', me: ME, max: 1 }, http, state: {} });
  assert.deepEqual(out.prs.map((p) => [p.id, p.reason]), [[1, 'T1'], [2, 'T3'], [3, 'T2'], [4, 'T4'], [5, 'over max']]);
  assert.deepEqual(out.items.map((p) => p.id), [2]);
  assert.equal(calls.filter((c) => /comments\/\d+/.test(c)).length, 1, 'one detail GET, for comment 40 only');
});

// --- claude arguments ----------------------------------------------------------------------------------------------
test('draft mode denies posting and every mode denies approval; the prompt is not on the command line', T, () => {
  const args = claudeArgs(job(), { id: 7 });
  const deny = args.slice(args.indexOf('--disallowedTools') + 1);
  for (const g of GUARD.always) assert.ok(deny.includes(g), g);
  for (const g of GUARD.draft) assert.ok(deny.includes(g), g);
  assert.ok(!args.join(' ').includes('/review 7'));
  assert.ok(args.includes('--append-system-prompt') && args.includes(UNATTENDED));
  assert.deepEqual(args.slice(0, 4), ['-p', '--output-format', 'stream-json', '--verbose']);
  const posting = claudeArgs(job({ publishes: true, run: { agent: 'rev', prompt: 'review {id}' } }), { id: 7 });
  const deny2 = posting.slice(posting.indexOf('--disallowedTools') + 1);
  assert.ok(!GUARD.draft.some((g) => deny2.includes(g)));
  assert.equal(posting[posting.indexOf('--agent') + 1], 'rev');
});

test('every Bash rule also matches the rtk rewrite of its command, in allow and deny alike', T, () => {
  const args = claudeArgs(job({ allowedTools: ['Read', 'Bash(git fetch *)', 'Bash(rtk git log *)'] }), { id: 7 });
  const allow = args.slice(args.indexOf('--allowedTools') + 1, args.indexOf('--disallowedTools'));
  assert.deepEqual(allow, ['Read', 'Bash(git fetch *)', 'Bash(rtk git fetch *)', 'Bash(rtk git log *)']);
  const deny = args.slice(args.indexOf('--disallowedTools') + 1);
  assert.ok(deny.includes('Bash(curl *-X POST*)') && deny.includes('Bash(rtk curl *-X POST*)'));
  assert.ok(!deny.includes('Bash(rtk *approve*)'), 'a rule that starts with * already matches the rewrite');
  assert.ok(!deny.some((d) => d.startsWith('PowerShell(rtk')), 'the rtk hook rewrites Bash only');
});

// --- lock ---------------------------------------------------------------------------------------------------------
test('the lock is refused while its holder lives and taken over when it is gone', T, () => {
  const file = path.join(scratch(), 'lock');
  const release = takeLock(file, { pid: 1, isAlive: () => true });
  assert.ok(release);
  assert.equal(takeLock(file, { pid: 2, isAlive: () => true }), null);
  const taken = takeLock(file, { pid: 2, isAlive: () => false });
  assert.ok(taken);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).pid, 2);
  taken();
  assert.ok(!fs.existsSync(file));
});

test('an empty lock is held while young; a lock older than the task limit is taken even if its PID lives (PID reuse)', T, () => {
  const file = path.join(scratch(), 'lock');
  fs.writeFileSync(file, '');
  const t0 = Date.now();
  assert.equal(takeLock(file, { pid: 3, isAlive: () => false, now: () => new Date(t0) }), null, 'a starter is still writing it');
  assert.ok(takeLock(file, { pid: 3, isAlive: () => false, now: () => new Date(t0 + 3 * 3600e3) }));
  fs.writeFileSync(file, JSON.stringify({ pid: 4, started: new Date(t0).toISOString() }));
  assert.equal(takeLock(file, { pid: 5, isAlive: () => true, now: () => new Date(t0 + 3600e3) }), null);
  assert.ok(takeLock(file, { pid: 5, isAlive: () => true, now: () => new Date(t0 + 3 * 3600e3) }));
});

// --- a whole run --------------------------------------------------------------------------------------------------
function setup(over = {}) {
  const dir = scratch();
  const j = job(over);
  fs.writeFileSync(path.join(dir, 'review.json'), JSON.stringify(j));
  const gitCalls = [];
  const git = (args, cwd) => { gitCalls.push(args.join(' ')); return { status: 0, stdout: '' }; };
  return { dir, j, gitCalls, git, lockFile: path.join(dir, 'lock') };
}
const monday = () => new Date('2026-11-09T12:00:00');

test('outside the window the run exits at once, without a lock or a scan', T, async () => {
  const s = setup();
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: () => new Date('2026-11-08T12:00:00'), http: async () => assert.fail('scanned'), git: s.git, runClaude: async () => assert.fail('ran'), lockFile: s.lockFile });
  assert.equal(rec.outcome, 'outside window');
});

test('nothing to review starts no claude and still writes a record', T, async () => {
  const s = setup();
  const { http } = fakeBitbucket([bbPr(1, { author: { uuid: ME } }), bbPr(2, { draft: true })]);
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, http, git: s.git, runClaude: async () => assert.fail('ran'), lockFile: s.lockFile });
  assert.equal(rec.outcome, 'idle');
  assert.equal(fs.readdirSync(path.join(s.dir, 'runs', 'review')).length, 1);
  assert.ok(!fs.existsSync(s.lockFile), 'lock released');
});

test('a killed item still gets its worktree removed, counts an attempt, and the third window skips it (T7)', T, async () => {
  const s = setup();
  const { http } = fakeBitbucket([bbPr(2)]);
  const runClaude = async ({ input }) => { assert.equal(input, '/review 2 --no-post'); return { exit: null, timedOut: true, denials: [] }; };
  const deps = { jobDir: s.dir, name: 'review', now: monday, http, git: s.git, runClaude, lockFile: s.lockFile };
  const first = await runJob(deps);
  assert.equal(first.items[0].timedOut, true);
  assert.ok(s.gitCalls.some((c) => c.startsWith('worktree remove --force') && c.includes(path.join('.out', '2', 'head'))) || s.gitCalls.includes('worktree prune'));
  assert.ok(s.gitCalls.includes('worktree prune'));
  await runJob(deps);
  const third = await runJob({ ...deps, runClaude: async () => assert.fail('retried a head that failed twice') });
  assert.equal(third.prs[0].reason, 'T7');
});

test('the session\'s final message is kept whether or not it errored, so a job that stopped on a blocker says why', T, () => {
  const ok = resultOf({ type: 'result', is_error: false, num_turns: 3, total_cost_usd: 0.2, result: 'Read the PR.\n\nBlocked: BITBUCKET_TOKEN is not set.' });
  assert.equal(ok.error, null);
  assert.match(ok.final, /Blocked: BITBUCKET_TOKEN is not set\.$/);
  assert.equal(ok.turns, 3);
  assert.ok(resultOf({ type: 'result', result: 'x'.repeat(2000) }).final.length <= 500, 'the end of a long message, cut');
  assert.equal(resultOf({ type: 'result', is_error: true, subtype: 'error_max_turns' }).error, 'error_max_turns');
});

test('an item records the final message the run returned', T, async () => {
  const s = setup();
  const { http } = fakeBitbucket([bbPr(2)]);
  const runClaude = async () => ({ exit: 0, session: 's1', denials: [], final: 'Blocked: the worktree skill is missing.' });
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, http, git: s.git, runClaude, lockFile: s.lockFile });
  assert.equal(rec.items[0].final, 'Blocked: the worktree skill is missing.');
});

test('a success stores the reviewed head, and a comment by me during a draft run is a breach', T, async () => {
  const s = setup();
  let posted = false;
  const fake = fakeBitbucket([bbPr(2)]);
  const http = async (url) => (posted && /pullrequests\/2\/comments\?/.test(url) ? { values: [{ id: 9, user: { uuid: ME } }] } : fake.http(url));
  const runClaude = async () => { posted = true; return { exit: 0, session: 's1', turns: 4, cost: 0.5, denials: [] }; };
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, http, git: s.git, runClaude, lockFile: s.lockFile });
  assert.equal(rec.items[0].breach, true);
  assert.equal(rec.outcome, 'breach');
  const state = JSON.parse(fs.readFileSync(path.join(s.dir, 'state', 'review.json'), 'utf8'));
  assert.equal(state['2'].reviewed, 'h2');
});

test('a failing breach check still keeps the paid review: state, item record, breach unknown', T, async () => {
  const s = setup();
  let ran = false;
  const fake = fakeBitbucket([bbPr(2)]);
  const http = async (url) => { if (ran && /comments\?/.test(url)) throw new Error('Bitbucket 503'); return fake.http(url); };
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, http, git: s.git, runClaude: async () => { ran = true; return { exit: 0, session: 's1', denials: [] }; }, lockFile: s.lockFile });
  assert.equal(rec.items[0].session, 's1');
  assert.equal(rec.items[0].breach, 'unknown');
  assert.equal(JSON.parse(fs.readFileSync(path.join(s.dir, 'state', 'review.json'), 'utf8'))['2'].reviewed, 'h2');
});

test('an approval by me during a draft run is a breach and stops the remaining items', T, async () => {
  const s = setup();
  let ran = 0;
  const fake = fakeBitbucket([bbPr(2), bbPr(3)]);
  const http = async (url) => {
    if (ran && /pullrequests\/2\?/.test(url)) return { participants: [{ user: { uuid: ME }, approved: true }] };
    return fake.http(url);
  };
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, http, git: s.git, runClaude: async () => { ran += 1; return { exit: 0, denials: [] }; }, lockFile: s.lockFile });
  assert.equal(ran, 1, 'the second PR is not started after a breach');
  assert.equal(rec.items[0].breach, true);
  assert.equal(rec.outcome, 'breach');
});

test('a posting job may comment as me, but an approval is still a breach', T, async () => {
  const s = setup({ publishes: true });
  let ran = false;
  const fake = fakeBitbucket([bbPr(2)]);
  const http = async (url) => (ran && /pullrequests\/2\/comments\?/.test(url) ? { values: [{ id: 9, user: { uuid: ME } }] } : fake.http(url));
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, http, git: s.git, runClaude: async () => { ran = true; return { exit: 0, denials: [] }; }, lockFile: s.lockFile });
  assert.equal(rec.items[0].breach, false);
  assert.equal(rec.outcome, 'ran');
  const s2 = setup({ publishes: true });
  let ran2 = false;
  const fake2 = fakeBitbucket([bbPr(2)]);
  const http2 = async (url) => (ran2 && /pullrequests\/2\?/.test(url) ? { participants: [{ user: { uuid: ME }, approved: true }] } : fake2.http(url));
  const rec2 = await runJob({ jobDir: s2.dir, name: 'review', now: monday, http: http2, git: s2.git, runClaude: async () => { ran2 = true; return { exit: 0, denials: [] }; }, lockFile: s2.lockFile });
  assert.equal(rec2.outcome, 'breach');
});

test('a run that exits 0 without writing any of its drafts failed: the head is retried, not marked reviewed', T, async () => {
  const cwd = scratch();
  const s = setup({ cwd, run: { prompt: '/review {id}', drafts: ['.out/{id}/aggregate.json'] } });
  const { http } = fakeBitbucket([bbPr(2)]);
  const deps = { jobDir: s.dir, name: 'review', now: monday, http, git: s.git, lockFile: s.lockFile };
  const blocked = await runJob({ ...deps, runClaude: async () => ({ exit: 0, denials: ['Bash(rtk git fetch origin)'] }) });
  assert.equal(blocked.outcome, 'failed');
  assert.match(blocked.items[0].error, /no draft/);
  let state = JSON.parse(fs.readFileSync(path.join(s.dir, 'state', 'review.json'), 'utf8'));
  assert.deepEqual([state['2'].reviewed, state['2'].failed.attempts], [undefined, 1]);
  const draft = path.join(cwd, '.out', '2', 'aggregate.json');
  const done = await runJob({ ...deps, runClaude: async () => { fs.mkdirSync(path.dirname(draft), { recursive: true }); fs.writeFileSync(draft, '{}'); const t = new Date('2026-11-09T12:30:00'); fs.utimesSync(draft, t, t); return { exit: 0, denials: [] }; } });
  assert.equal(done.outcome, 'ran');
  assert.equal(done.items[0].drafts.length, 1);
  state = JSON.parse(fs.readFileSync(path.join(s.dir, 'state', 'review.json'), 'utf8'));
  assert.equal(state['2'].reviewed, 'h2');
});

test('no item starts when it could not end before the task limit', T, async () => {
  const s = setup();
  let t = new Date('2026-11-09T12:00:00').getTime();
  const now = () => new Date(t);
  const { http } = fakeBitbucket([bbPr(2), bbPr(3)]);
  let ran = 0;
  const runClaude = async () => { ran += 1; t += 95 * 60000; return { exit: 0, denials: [] }; };
  const rec = await runJob({ jobDir: s.dir, name: 'review', now, http, git: s.git, runClaude, lockFile: s.lockFile });
  assert.equal(ran, 1);
  assert.match(rec.reason, /task limit/);
});

test('an invalid job file starts nothing and says why', T, async () => {
  const s = setup({ permissionMode: 'bypassPermissions' });
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, http: async () => assert.fail('scanned'), git: s.git, runClaude: async () => assert.fail('ran'), lockFile: s.lockFile });
  assert.equal(rec.outcome, 'error');
  assert.match(rec.reason, /permissionMode/);
});

test('the worktree that cannot fast-forward skips the run with a reason', T, async () => {
  const s = setup({ cwd: 'C:/somewhere' });
  const git = (args) => ({ status: args[0] === 'merge' ? 1 : 0, stdout: '', stderr: 'diverged' });
  const { http } = fakeBitbucket([bbPr(2)]);
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, http, git, runClaude: async () => assert.fail('ran'), lockFile: s.lockFile });
  assert.equal(rec.outcome, 'skipped');
  assert.match(rec.reason, /fast-forward/);
});

// --- GitHub PRs (plan 058 4c) -------------------------------------------------------------------------------------
const ghPr = (n, over = {}) => ({ number: n, title: `PR ${n}`, isDraft: false, updatedAt: `2026-11-0${n}T10:00:00Z`, author: { login: 'other' }, headRefOid: `h${n}`, reviewDecision: '', ...over });
function fakeGh(prs, views = {}) {
  const calls = [];
  const gh = async (args) => {
    calls.push(args);
    if (args[0] === 'pr' && args[1] === 'list') return JSON.stringify(prs);
    if (args[0] === 'pr' && args[1] === 'view') return JSON.stringify(views[args[2]]?.() ?? { reviews: [], comments: [] });
    throw new Error(`unexpected gh ${args.join(' ')}`);
  };
  return { gh, calls };
}

test('github-prs lists open PRs through gh with the documented fields and triages them with T1-T7, as Bitbucket does', T, async () => {
  const state = { 4: { reviewed: 'h4' }, 5: { failed: { head: 'h5', attempts: 2 } } };
  // 6: I asked for changes by hand (an open thread of mine); 7: I commented by hand before the head moved; 8: I approved by hand.
  const mineGh = { 6: { reviews: [{ id: 'r6', author: { login: 'me' }, state: 'CHANGES_REQUESTED', submittedAt: '2026-11-02T00:00:00Z' }] }, 7: { comments: [{ id: 'c7', author: { login: 'me' }, createdAt: '2026-11-02T00:00:00Z' }] }, 8: { reviews: [{ id: 'r8', author: { login: 'me' }, state: 'APPROVED', submittedAt: '2026-11-02T00:00:00Z' }] } };
  const gh = fakeGh([ghPr(3), ghPr(1, { isDraft: true }), ghPr(2, { author: { login: 'Me' } }), ghPr(4), ghPr(5), ghPr(6, mineGh[6]), ghPr(7, mineGh[7]), ghPr(8, mineGh[8])]);
  const out = await scanGithubPrs({ check: { repo: 'o/r', me: 'me', max: 3 }, gh: gh.gh, state });
  const list = gh.calls[0];
  assert.deepEqual(list.slice(0, 2), ['pr', 'list']);
  assert.equal(list[list.indexOf('--repo') + 1], 'o/r');
  assert.equal(list[list.indexOf('--json') + 1], 'number,title,author,isDraft,headRefOid,updatedAt,reviewDecision,reviews,comments');
  const old = '2026-11-01T00:00:00Z', mineBb = { user: { uuid: ME }, created_on: '2026-11-02T00:00:00Z' };
  const bb = fakeBitbucket(
    [bbPr(3), bbPr(1, { draft: true }), bbPr(2, { author: { uuid: ME } }), bbPr(4), bbPr(5), bbPr(6), bbPr(7), bbPr(8, { participants: [{ user: { uuid: ME }, approved: true, participated_on: '2026-11-02T00:00:00Z' }] })],
    { 6: [{ id: 60, ...mineBb, inline: { path: 'a' } }], 7: [{ id: 70, ...mineBb }] }, { 60: { id: 60 } }, { h7: old, h8: old },
  );
  const ref = await scanPrs({ check: { repo: 'w/r', me: ME, max: 3 }, http: bb.http, state });
  assert.deepEqual(out.prs.map((p) => [p.id, p.reason, p.review]), ref.prs.map((p) => [p.id, p.reason, p.review]));
  assert.deepEqual(out.prs.map((p) => [p.id, p.reason]), [[1, 'T1'], [2, 'T2'], [3, 'T3'], [4, 'T6'], [5, 'T7'], [6, 'T4'], [7, 'T6'], [8, 'T6']]);
  assert.deepEqual(out.items.map((p) => [p.id, p.head]), [[3, 'h3']]);
});

test('github-prs applies max, a moved head is reviewed again (T5), and a list that may be cut is an error', T, async () => {
  const gh = fakeGh([ghPr(1), ghPr(2), ghPr(3)]);
  const out = await scanGithubPrs({ check: { repo: 'o/r', me: 'me', max: 1 }, gh: gh.gh, state: { 2: { reviewed: 'old' } } });
  assert.deepEqual(out.prs.map((p) => [p.id, p.reason]), [[1, 'T3'], [2, 'over max'], [3, 'over max']]);
  const t5 = await scanGithubPrs({ check: { repo: 'o/r', me: 'me', max: 3 }, gh: fakeGh([ghPr(2)]).gh, state: { 2: { reviewed: 'old' } } });
  assert.equal(t5.prs[0].reason, 'T5');
  await assert.rejects(scanGithubPrs({ check: { repo: 'o/r', me: 'me' }, gh: async () => JSON.stringify(Array.from({ length: 200 }, (_, i) => ghPr(1 + (i % 9)))), state: {} }), /more than/);
});

// A deny rule `Bash(<glob>)` matches a command when its `*` stretch over any text; PowerShell rules likewise.
const denied = (args, command) => args.slice(args.indexOf('--disallowedTools') + 1).some((r) => {
  const m = /^(?:Bash|PowerShell)\((.*)\)$/.exec(r);
  return m && new RegExp(`^${m[1].split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`).test(command);
});
const GH_DRAFT_DENIED = ['gh pr comment 7 --body hi', 'gh pr review 7 --comment -b x', 'gh issue comment 3 -b x', 'gh api repos/o/r/issues/7/comments -f body=x', 'gh api -X POST repos/o/r/issues/7/comments',
  'gh api --method PATCH repos/o/r/pulls/7', 'gh api repos/o/r/issues/7/comments -F body=@f', 'gh api --field a=b repos/o/r', 'gh api --raw-field a=b repos/o/r', 'gh api --input x.json repos/o/r/pulls', 'gh api -XDELETE repos/o/r/issues/comments/1'];
const GH_ALWAYS_DENIED = ['gh pr merge 7 --squash', 'gh pr review 7 --approve', 'gh pr review 7 --request-changes -b x', 'gh pr review 7 -a', 'gh pr review 7 -r -b x', 'gh api -X PUT repos/o/r/pulls/7/merge', 'gh api graphql -f query=mutation{mergePullRequest(input:{})}'];

test('a github job also denies gh merges and approvals always, and gh comments, reviews and api writes in draft mode (GH_GUARD, rtk rewrite included)', T, () => {
  const gj = (over = {}) => claudeArgs(job({ check: { source: 'github-prs', repo: 'o/r', me: 'me' }, ...over }), { id: 7 });
  for (const c of [...GH_ALWAYS_DENIED, ...GH_DRAFT_DENIED]) for (const cmd of [c, `rtk ${c}`]) assert.ok(denied(gj(), cmd), `draft: ${cmd}`);
  for (const c of GH_ALWAYS_DENIED) for (const cmd of [c, `rtk ${c}`]) assert.ok(denied(gj({ publishes: true }), cmd), `publishing: ${cmd}`);
  for (const c of ['gh pr comment 7 --body hi', 'gh pr review 7 --comment -b x', 'gh issue comment 3 -b x']) assert.ok(!denied(gj({ publishes: true }), c), `a posting job may: ${c}`);
  for (const c of ['gh pr view 7 --json reviews', 'gh pr diff 7', 'gh pr list --repo o/r', 'gh api repos/o/r/pulls/7/files', 'gh pr checkout 7']) assert.ok(!denied(gj(), c), `reads stay open: ${c}`);
  // The Bitbucket job's list is as before: no gh rule.
  assert.ok(!denied(claudeArgs(job(), { id: 7 }), 'gh pr merge 7'));
});

test('a github job whose PR ended up merged is a breach, even when nothing was posted', T, async () => {
  const s = setup({ check: { source: 'github-prs', repo: 'o/r', me: 'me', max: 3 } });
  let merged = false;
  const fake = fakeGh([ghPr(2)], { 2: () => ({ state: merged ? 'MERGED' : 'OPEN', reviews: [], comments: [] }) });
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, gh: fake.gh, git: s.git, runClaude: async () => { merged = true; return { exit: 0, denials: [] }; }, lockFile: s.lockFile });
  assert.equal(rec.items[0].breach, true);
  assert.equal(rec.outcome, 'breach');
  assert.match(rec.reason, /merged/);
});

test('a github approval that was there before the run is no breach; a new approval or request for changes is', T, async () => {
  const check = { source: 'github-prs', repo: 'o/r', me: 'me', max: 3 };
  const earlier = { id: 'r1', author: { login: 'me' }, state: 'APPROVED' };
  const s = setup({ check });
  const quiet = fakeGh([ghPr(2)], { 2: () => ({ reviews: [earlier], comments: [] }) });
  const ok = await runJob({ jobDir: s.dir, name: 'review', now: monday, gh: quiet.gh, git: s.git, runClaude: async () => ({ exit: 0, denials: [] }), lockFile: s.lockFile });
  assert.equal(ok.items[0].breach, false);
  const s2 = setup({ check, publishes: true });
  let again = false;
  const fake = fakeGh([ghPr(2)], { 2: () => ({ reviews: again ? [earlier, { id: 'r2', author: { login: 'me' }, state: 'CHANGES_REQUESTED' }] : [earlier], comments: [] }) });
  const bad = await runJob({ jobDir: s2.dir, name: 'review', now: monday, gh: fake.gh, git: s2.git, runClaude: async () => { again = true; return { exit: 0, denials: [] }; }, lockFile: s2.lockFile });
  assert.equal(bad.items[0].breach, true);
  const s3 = setup({ check, publishes: true });
  let again3 = false;
  const pub = fakeGh([ghPr(2)], { 2: () => ({ reviews: again3 ? [{ id: 'r3', author: { login: 'me' }, state: 'APPROVED' }] : [], comments: [] }) });
  const bad3 = await runJob({ jobDir: s3.dir, name: 'review', now: monday, gh: pub.gh, git: s3.git, runClaude: async () => { again3 = true; return { exit: 0, denials: [] }; }, lockFile: s3.lockFile });
  assert.equal(bad3.items[0].breach, true, 'a posting job still never approves');
});

test('validateJob knows github-prs: a repo and a login, no Bitbucket uuid', T, () => {
  const gj = (c) => job({ check: { source: 'github-prs', repo: 'o/r', me: 'octocat', ...c } });
  assert.deepEqual(validateJob(gj({})), []);
  assert.ok(validateJob(gj({ repo: 'nope' })).some((e) => /repo/.test(e)));
  assert.ok(validateJob(gj({ me: undefined })).some((e) => /me/.test(e)));
});

test('a github job runs claude once per PR with gh as its only host; a review or approval by me in draft mode is a breach', T, async () => {
  const check = { source: 'github-prs', repo: 'o/r', me: 'me', max: 3 };
  const s = setup({ check });
  let posted = false;
  const fake = fakeGh([ghPr(2)], { 2: () => ({ reviews: posted ? [{ id: 'r9', author: { login: 'me' }, state: 'COMMENTED' }] : [], comments: [] }) });
  const runClaude = async ({ input }) => { assert.equal(input, '/review 2 --no-post'); posted = true; return { exit: 0, session: 's1', denials: [] }; };
  const rec = await runJob({ jobDir: s.dir, name: 'review', now: monday, gh: fake.gh, http: async () => assert.fail('Bitbucket was called'), git: s.git, runClaude, lockFile: s.lockFile });
  assert.equal(rec.items[0].breach, true);
  assert.equal(rec.outcome, 'breach');
  assert.equal(JSON.parse(fs.readFileSync(path.join(s.dir, 'state', 'review.json'), 'utf8'))['2'].reviewed, 'h2');
  const s2 = setup({ check });
  const ok = await runJob({ jobDir: s2.dir, name: 'review', now: monday, gh: fakeGh([ghPr(2)]).gh, git: s2.git, runClaude: async () => ({ exit: 0, denials: [] }), lockFile: s2.lockFile });
  assert.deepEqual([ok.items[0].breach, ok.outcome], [false, 'ran']);
  const s3 = setup({ check });
  let acted = false;
  const approved = fakeGh([ghPr(2)], { 2: () => ({ reviews: acted ? [{ id: 'r1', author: { login: 'me' }, state: 'APPROVED' }] : [], comments: [] }) });
  const rec3 = await runJob({ jobDir: s3.dir, name: 'review', now: monday, gh: approved.gh, git: s3.git, runClaude: async () => { acted = true; return { exit: 0, denials: [] }; }, lockFile: s3.lockFile });
  assert.equal(rec3.outcome, 'breach');
  const s4 = setup({ check, publishes: true });
  let spoke = false;
  const talking = fakeGh([ghPr(2)], { 2: () => ({ reviews: spoke ? [{ id: 'r2', author: { login: 'me' }, state: 'COMMENTED' }] : [], comments: [] }) });
  const rec4 = await runJob({ jobDir: s4.dir, name: 'review', now: monday, gh: talking.gh, git: s4.git, runClaude: async () => { spoke = true; return { exit: 0, denials: [] }; }, lockFile: s4.lockFile });
  assert.equal(rec4.items[0].breach, false, 'a posting job may comment');
});

// --- tracker intake (plan 058 4a) ---------------------------------------------------------------------------------
const task = (id, over = {}) => ({ id, title: `Task ${id}`, status: 'To Do', category: 'todo', type: 'Bug', updated: '2026-11-15T10:00:00.000Z', subtasks: [], facets: { labels: [] }, ...over });
function intakeDir(tasks, { filters = [], runs = {} } = {}) {
  const dir = scratch();
  const tickets = path.join(dir, 'tickets');
  fs.mkdirSync(tickets, { recursive: true });
  const lines = ['# generated', 'project: a', 'source: jira', 'synced: "2026-11-16T12:00:00.000Z"', 'error: null', 'filters:', ...filters.map((f) => `  - ${JSON.stringify(f)}`), 'tasks:', ...tasks.map((t) => `  - ${JSON.stringify(t)}`)];
  fs.writeFileSync(path.join(tickets, '_tracker.yaml'), `${lines.join('\n')}\n`);
  for (const [subject, status] of Object.entries(runs)) {
    const r = path.join(tickets, subject, 'runs', 'bug-resolution-r1');
    fs.mkdirSync(r, { recursive: true });
    fs.writeFileSync(path.join(r, 'state.yaml'), `playbook: bug-resolution\nsubject: ${subject}\nstatus: ${status}\n`);
  }
  return { dir, tracker: path.join(tickets, '_tracker.yaml') };
}
const intake = (tasks, { check = {}, state = {}, ...o } = {}) => {
  const d = intakeDir(tasks, o);
  return scanTracker({ check: { source: 'tracker-intake', tracker: d.tracker, ...check }, state }).tasks.map((t) => [t.id, t.reason, t.pull]);
};

test('the tracker file in its real shape is read: flow maps, quotes, nested lists, comments', T, () => {
  const y = parseTracker('# note\nproject: a\nerror: null\nfilters:\n  - {name: "Q 1", ids: [A-1, "B-2"]}\ntasks:\n  - {id: A-1, title: "He said \\"x\\", ok", status: "Waiting PR Review", category: doing, type: Bug, subtask: false, parent: null, subtasks: [A-2], facets: {labels: [FE, golang], status: ["Waiting PR Review"]}}\n');
  assert.equal(y.project, 'a');
  assert.equal(y.error, null);
  assert.deepEqual(y.filters, [{ name: 'Q 1', ids: ['A-1', 'B-2'] }]);
  assert.deepEqual(y.tasks[0], { id: 'A-1', title: 'He said "x", ok', status: 'Waiting PR Review', category: 'doing', type: 'Bug', subtask: false, parent: null, subtasks: ['A-2'], facets: { labels: ['FE', 'golang'], status: ['Waiting PR Review'] } });
});

test('intake pulls a plain to-do task by default (I0) and says why for each one it skips', T, () => {
  assert.deepEqual(intake([task('A-1'), task('A-2', { category: 'doing' }), task('A-3', { category: 'done' })]), [['A-1', 'I0', true], ['A-2', 'I9', false], ['A-3', 'I9', false]]);
});

test('intake pull rules: status or category, and type', T, () => {
  const tasks = [task('A-1', { status: 'Triage', category: 'doing' }), task('A-2'), task('A-3', { type: 'Story' })];
  const check = { rules: { pull: { status: ['triage'], category: ['todo'], type: ['bug'] } } };
  assert.deepEqual(intake(tasks, { check }), [['A-1', 'I0', true], ['A-2', 'I0', true], ['A-3', 'I9', false]]);
});

test('never pull: a task assigned to someone else (I2)', T, () => {
  assert.deepEqual(intake([task('A-1', { assignee: 'other', owner: 'Someone' }), task('A-2', { assignee: 'me' })]), [['A-1', 'I2', false], ['A-2', 'I0', true]]);
});

test('never pull: a blocked task, by its status or its label (I3)', T, () => {
  assert.deepEqual(intake([task('A-1', { status: 'Blocked' }), task('A-2', { facets: { labels: ['Blocked'] } }), task('A-3')]), [['A-1', 'I3', false], ['A-2', 'I3', false], ['A-3', 'I0', true]]);
  assert.equal(intake([task('A-1', { status: 'On hold' })], { check: { rules: { blocked: ['on hold'] } } })[0][1], 'I3');
});

test('never pull: an epic (I4)', T, () => {
  assert.deepEqual(intake([task('A-1', { type: 'Epic' }), task('A-2', { type: 'Épico' }), task('A-3')]), [['A-1', 'I4', false], ['A-2', 'I4', false], ['A-3', 'I0', true]]);
});

test('never pull: a task with a linked open PR, when the file records one (I5)', T, () => {
  const tasks = [task('A-1', { prs: [{ state: 'OPEN' }] }), task('A-2', { prs: [{ state: 'MERGED' }] }), task('A-3', { pr: 'https://x/pull/1' }), task('A-4')];
  assert.deepEqual(intake(tasks), [['A-1', 'I5', false], ['A-2', 'I0', true], ['A-3', 'I5', false], ['A-4', 'I0', true]]);
});

test('never pull: an open PR that pr-sync recorded in the task folder\'s remote.yaml (I5); merged and closed ones do not stop it', T, () => {
  const d = intakeDir([task('A-1'), task('A-2'), task('A-3'), task('A-4')]);
  const remote = (id, state, extra = '') => {
    fs.mkdirSync(path.join(path.dirname(d.tracker), id), { recursive: true });
    fs.writeFileSync(path.join(path.dirname(d.tracker), id, 'remote.yaml'), `# generated\nsynced: "2026-11-16T12:00:00.000Z"\nsource: bitbucket\nprs:\n  - {repo: w/r, number: 5, title: "fix (${id})", state: ${state}, ci: none, events: [{kind: comment, at: "2026-11-15T10:00:00Z", by: bot}]${extra}}\n`);
  };
  remote('A-1', 'open'); remote('A-2', 'merged'); remote('A-3', 'draft');
  const out = scanTracker({ check: { tracker: d.tracker }, state: {} }).tasks.map((t) => [t.id, t.reason]);
  assert.deepEqual(out, [['A-1', 'I5'], ['A-2', 'I0'], ['A-3', 'I5'], ['A-4', 'I0']]);
});

test('never pull: a task whose run folder is still open (I6); a closed run does not stop it', T, () => {
  const out = intake([task('A-1'), task('A-2'), task('A-3'), task('A-4')], { runs: { 'A-1': 'active', 'A-2': 'done', 'A-3': 'waiting-human' } });
  assert.deepEqual(out, [['A-1', 'I6', false], ['A-2', 'I0', true], ['A-3', 'I6', false], ['A-4', 'I0', true]]);
});

test('never pull: a ticket version that failed twice (I7) until the ticket is updated, the twin of T7', T, () => {
  const state = { 'A-1': { failed: { version: '2026-11-15T10:00:00.000Z', attempts: 2 } }, 'A-2': { failed: { version: '2026-11-15T10:00:00.000Z', attempts: 1 } }, 'A-3': { failed: { version: '2026-11-01T00:00:00.000Z', attempts: 2 } } };
  assert.deepEqual(intake([task('A-1'), task('A-2'), task('A-3')], { state }), [['A-1', 'I7', false], ['A-2', 'I0', true], ['A-3', 'I0', true]]);
});

test('never pull: a label the job lists as sensitive (I8)', T, () => {
  const out = intake([task('A-1', { facets: { labels: ['Security', 'FE'] } }), task('A-2', { facets: { labels: ['FE'] } })], { check: { rules: { sensitiveLabels: ['security'] } } });
  assert.deepEqual(out, [['A-1', 'I8', false], ['A-2', 'I0', true]]);
});

test('intake filters: only tasks in the named saved filters or views are looked at (I1); a filter the file lacks pulls nothing', T, () => {
  const tasks = [task('A-1'), task('A-2'), task('A-3')];
  const filters = [{ name: 'Agent queue', ids: ['A-1', 'A-3'] }, { name: 'Other', ids: ['A-2'] }];
  assert.deepEqual(intake(tasks, { filters, check: { filters: ['Agent queue'] } }), [['A-1', 'I0', true], ['A-2', 'I1', false], ['A-3', 'I0', true]]);
  assert.deepEqual(intake(tasks, { filters, check: { filters: ['agent queue', 'other'] } }).map((x) => x[2]), [true, true, true], 'several filters are a union, names are not case-sensitive');
  const d = intakeDir(tasks, { filters });
  const r = scanTracker({ check: { tracker: d.tracker, filters: ['Gone'] }, state: {} });
  assert.deepEqual(r.tasks.map((t) => t.reason), ['I1', 'I1', 'I1']);
  assert.deepEqual(r.meta.missingFilters, ['Gone']);
  assert.deepEqual(intake(tasks, { filters }).map((x) => x[1]), ['I0', 'I0', 'I0'], 'no filters named: all tasks');
});

test('the first rule that applies names the reason, the filter first', T, () => {
  const filters = [{ name: 'Q', ids: ['A-2'] }];
  const out = intake([task('A-1', { type: 'Epic' }), task('A-2', { type: 'Epic', status: 'Blocked' })], { filters, check: { filters: ['Q'] } });
  assert.deepEqual(out, [['A-1', 'I1', false], ['A-2', 'I3', false]]);
});

function intakeJob(d, over = {}) {
  const jobDir = path.join(d.dir, '.claude', 'crons');
  fs.mkdirSync(jobDir, { recursive: true });
  const j = { every: '3h', from: '09:00', to: '18:00', days: 'mon-fri', check: { source: 'tracker-intake', tracker: d.tracker, rules: { sensitiveLabels: ['security'] } }, ...over };
  fs.writeFileSync(path.join(jobDir, 'intake.json'), JSON.stringify(j));
  return { jobDir, lockFile: path.join(d.dir, 'lock') };
}

test('an intake start writes every task with its reason to the start record and starts no claude, no gh, no git and no lock', T, async () => {
  const d = intakeDir([task('A-1'), task('A-2', { status: 'Blocked' }), task('A-3', { facets: { labels: ['Security'] } })]);
  const { jobDir, lockFile } = intakeJob(d);
  const rec = await runJob({ jobDir, name: 'intake', now: monday, http: async () => assert.fail('http'), gh: async () => assert.fail('gh'), git: () => assert.fail('git'), runClaude: async () => assert.fail('ran'), lock: () => assert.fail('lock'), lockFile });
  assert.equal(rec.outcome, 'would-pull');
  assert.deepEqual(rec.tasks.map((t) => [t.id, t.reason, t.pull]), [['A-1', 'I0', true], ['A-2', 'I3', false], ['A-3', 'I8', false]]);
  assert.deepEqual(rec.items, []);
  const files = fs.readdirSync(path.join(jobDir, 'runs', 'intake'));
  assert.equal(files.length, 1);
  const saved = JSON.parse(fs.readFileSync(path.join(jobDir, 'runs', 'intake', files[0]), 'utf8'));
  assert.deepEqual(Object.keys(saved.tasks[0]).sort(), ['id', 'pull', 'reason', 'status', 'title', 'type', 'why']);
  assert.equal(saved.tracker.synced, '2026-11-16T12:00:00.000Z');
  assert.equal(saved.job, 'intake');
});

test('an intake start with nothing to pull is idle; outside the window it does not read the file; an unreadable file is an error record', T, async () => {
  const d = intakeDir([task('A-1', { category: 'done' })]);
  const { jobDir, lockFile } = intakeJob(d);
  const deps = { jobDir, name: 'intake', http: async () => assert.fail('http'), runClaude: async () => assert.fail('ran'), lockFile };
  assert.equal((await runJob({ ...deps, now: monday })).outcome, 'idle');
  assert.equal((await runJob({ ...deps, now: () => new Date('2026-11-08T12:00:00') })).outcome, 'outside window');
  fs.rmSync(d.tracker);
  const err = await runJob({ ...deps, now: monday });
  assert.equal(err.outcome, 'error');
  assert.match(err.reason, /_tracker\.yaml/);
});

test('validateJob: an intake job is draft mode only and needs no run or tools; its fields are checked', T, () => {
  const ij = (over = {}, check = {}) => ({ every: '3h', from: '09:00', to: '18:00', days: 'mon-fri', check: { source: 'tracker-intake', tracker: '/v/_tracker.yaml', ...check }, ...over });
  assert.deepEqual(validateJob(ij()), []);
  assert.ok(validateJob(ij({ publishes: true })).some((e) => /draft/.test(e)));
  assert.deepEqual(validateJob(ij({ publishes: false })), []);
  assert.ok(validateJob(ij({}, { tracker: undefined })).some((e) => /tracker/.test(e)));
  assert.ok(validateJob(ij({}, { filters: 'Queue' })).some((e) => /filters/.test(e)));
  assert.ok(validateJob(ij({}, { rules: { sensitiveLabels: 'security' } })).some((e) => /sensitiveLabels/.test(e)));
  assert.ok(validateJob(ij({ permissionMode: 'bypassPermissions' })).some((e) => /permissionMode/.test(e)));
});

// Plan 078 slice 4 (decision 3): an unattended run never gets an unscoped shell, since the deny list can only name what it foresees.
test('a job may not allow a wildcard or unscoped shell tool', T, () => {
  for (const t of ['Bash', 'Bash(*)', 'Bash( * )', 'PowerShell', 'PowerShell(*)', '*']) {
    assert.ok(validateJob(job({ allowedTools: ['Read', t] })).some((e) => /allowedTools/.test(e) && /scoped/.test(e)), t);
  }
  for (const t of ['Bash(git fetch *)', 'PowerShell(git log *)', 'Read', 'Grep']) assert.deepEqual(validateJob(job({ allowedTools: ['Read', t] })), [], t);
});

test('a shell rule whose command is only wildcards and colons is unscoped; a non-list allowedTools is a reason, not a crash', T, () => {
  for (const t of ['Bash(*:*)', 'Bash(:*)', 'Bash(**)', 'PowerShell( *:* )']) assert.ok(validateJob(job({ allowedTools: ['Read', t] })).some((e) => /scoped/.test(e)), t);
  assert.doesNotThrow(() => validateJob(job({ allowedTools: 'Bash' })));
  assert.ok(validateJob(job({ allowedTools: 'Bash' })).some((e) => /allowedTools/.test(e)));
});
