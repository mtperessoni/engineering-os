// Runner tests (plan 021 slice 1): offline, with a fake Bitbucket, a fake claude and a fake git.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inWindow, decide, scanPrs, claudeArgs, takeLock, runJob, resultOf, credentials, validateJob, GUARD, UNATTENDED } from './runner.mjs';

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
