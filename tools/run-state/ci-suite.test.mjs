// Plan 085 D2: the project's CI on the PR as the full-suite proof, only when the project binds `full_suite: ci:<check>` and the
// PR already has the shipping SHA; otherwise the suite runs locally. A fake host answers; nothing reaches a network or the gh
// CLI. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ciSpec, ciBound, ciProof, readGithub, readBitbucket, hostReader } from './ci-suite.mjs';
import { verifySuiteCi, verifySuite, resolveCmd, blockProblems } from './verify.mjs';

const T = { timeout: 10000 };
const HEAD = `aaaaaaaaaaaa${'1'.repeat(28)}`;
const OTHER = `cccccccccccc${'3'.repeat(28)}`;
const H12 = HEAD.slice(0, 12);
const BB = 'https://api.bitbucket.org/2.0/repositories';
const ok = (name) => ({ name, result: 'SUCCESS' });
const read = (checks, head = HEAD, complete = true) => ({ head, checks, complete });

test('ciSpec: ci with the checks that run the suite, plain, as a kind or per repository; anything else is not ci', T, () => {
  assert.deepEqual(ciSpec({ full_suite: 'ci:unit-all' }, 'fe'), { checks: ['unit-all'] });
  assert.deepEqual(ciSpec({ full_suite: 'ci:a, b' }, 'fe'), { checks: ['a', 'b'] });
  assert.deepEqual(ciSpec({ full_suite: 'ci' }, 'fe'), { checks: [] }, 'bound as ci, no check named: refused at suite ci');
  assert.deepEqual(ciSpec({ full_suite: { kind: 'ci', checks: ['a'] } }, 'fe'), { checks: ['a'] });
  assert.deepEqual(ciSpec({ full_suite: { fe: 'ci:a', be: 'runner --all' } }, 'fe'), { checks: ['a'] });
  assert.equal(ciSpec({ full_suite: { fe: 'ci:a', be: 'runner --all' } }, 'be'), null);
  assert.equal(ciBound({ full_suite: 'runner --all' }, 'fe'), false);
  assert.equal(ciBound({ full_suite: 'circle-runner' }, 'fe'), false);
  assert.equal(ciBound({}, 'fe'), false, 'no binding: a local run');
});

test('ciProof: only each named check completed SUCCESS at the shipping SHA passes (review F1)', T, () => {
  const pass = ciProof({ sha: HEAD, read: read([ok('suite'), { name: 'lint', result: 'FAILURE' }]), checks: ['suite'] });
  assert.equal(pass.proof, true, 'a check the binding does not name does not decide');
  assert.match(pass.seen, /suite SUCCESS/);
  assert.equal(ciProof({ sha: HEAD, read: read([ok('suite')], H12), checks: ['suite'] }).proof, true, 'a short head SHA is the same commit');
  for (const result of ['SKIPPED', 'NEUTRAL', 'PENDING']) {
    const v = ciProof({ sha: HEAD, read: read([{ name: 'suite', result }]), checks: ['suite'] });
    assert.deepEqual([v.proof, v.status], [false, 'pending'], result);
  }
  assert.equal(ciProof({ sha: HEAD, read: read([ok('lint')]), checks: ['suite'] }).proof, false, 'a named check not registered yet is missing');
  assert.equal(ciProof({ sha: HEAD, read: read([ok('a')]), checks: ['a', 'b'] }).proof, false, 'every named check');
  assert.equal(ciProof({ sha: HEAD, read: read([ok('suite'), { name: 'suite', result: 'PENDING' }]), checks: ['suite'] }).proof, false, 'a rerun still going');
  assert.deepEqual(['proof', 'status'].map((k) => ciProof({ sha: HEAD, read: read([{ name: 'suite', result: 'FAILURE' }]), checks: ['suite'] })[k]), [false, 'fail']);
  assert.equal(ciProof({ sha: HEAD, read: read([ok('suite')], OTHER), checks: ['suite'] }).proof, false, 'another SHA');
  assert.equal(ciProof({ sha: HEAD, read: read([ok('suite')], HEAD, false), checks: ['suite'] }).proof, false, 'statuses left unread');
  assert.equal(ciProof({ sha: HEAD, read: read([ok('suite')]), checks: [] }).proof, false, 'no check named');
  assert.equal(ciProof({ sha: HEAD, read: null, checks: ['suite'] }).proof, false, 'no PR');
  assert.match(ciProof({ sha: HEAD, read: read([ok('suite')], OTHER), checks: ['suite'] }).why, /runs locally/, 'the why says what happens instead');
});

test('readGithub: the PR head and each check by name, a check run pending until completed', T, () => {
  const calls = [];
  const run = (args) => { calls.push(args); return JSON.stringify({ headRefOid: HEAD, statusCheckRollup: [
    { __typename: 'CheckRun', name: 'suite', status: 'COMPLETED', conclusion: 'SUCCESS' },
    { __typename: 'CheckRun', name: 'e2e', status: 'IN_PROGRESS', conclusion: null },
    { __typename: 'StatusContext', context: 'ext/build', state: 'FAILURE' }] }); };
  assert.deepEqual(readGithub({ repo: 'o/r', pr: 7, run }), { head: HEAD, complete: true, checks: [ok('suite'), { name: 'e2e', result: 'PENDING' }, { name: 'ext/build', result: 'FAILURE' }] });
  assert.deepEqual(calls[0].slice(0, 5), ['pr', 'view', '7', '--repo', 'o/r']);
});

const bbFetch = (pages) => {
  const calls = [];
  const fetchFn = async (url, init) => { calls.push({ url, init }); const body = url.includes('/pullrequests/') ? { source: { commit: { hash: H12 } } } : pages.shift() ?? { values: [] }; return { ok: true, json: async () => body }; };
  return { fetchFn, calls };
};

test('readBitbucket: only on api.bitbucket.org, each call with a 60 s timeout (review F4, F5)', T, async () => {
  const f = bbFetch([{ values: [{ key: 'suite', state: 'SUCCESSFUL' }] }]);
  await assert.rejects(readBitbucket({ repo: 'w/r', pr: 3, base: 'https://bb.evil.test/2.0/repositories', user: 'u', token: 't', fetchFn: f.fetchFn }), /api\.bitbucket\.org/);
  assert.equal(f.calls.length, 0, 'no credential leaves for another host');
  assert.deepEqual(await readBitbucket({ repo: 'w/r', pr: 3, base: BB, user: 'u', token: 't', fetchFn: f.fetchFn }), { head: H12, checks: [ok('suite')], complete: true });
  assert.match(f.calls[1].url, new RegExp(`/w/r/commit/${H12}/statuses`));
  assert.ok(f.calls.every((c) => c.init.signal instanceof AbortSignal), 'every call has a timeout signal');
});

test('readBitbucket: next pages are followed; one left unread, or off the API host, is incomplete (review F6)', T, async () => {
  const two = bbFetch([{ values: [{ key: 'a', state: 'SUCCESSFUL' }], next: `${BB}/w/r/commit/x/statuses?page=2` }, { values: [{ key: 'suite', state: 'INPROGRESS' }] }]);
  const r = await readBitbucket({ repo: 'w/r', pr: 3, base: BB, user: 'u', token: 't', fetchFn: two.fetchFn });
  assert.deepEqual(r, { head: H12, checks: [ok('a'), { name: 'suite', result: 'PENDING' }], complete: true });
  const off = bbFetch([{ values: [], next: 'https://elsewhere.test/page2' }]);
  assert.equal((await readBitbucket({ repo: 'w/r', pr: 3, base: BB, user: 'u', token: 't', fetchFn: off.fetchFn })).complete, false);
  assert.equal(off.calls.length, 2, 'the off-host page is never fetched');
  const many = bbFetch(Array.from({ length: 6 }, () => ({ values: [], next: `${BB}/next` })));
  assert.equal((await readBitbucket({ repo: 'w/r', pr: 3, base: BB, user: 'u', token: 't', fetchFn: many.fetchFn })).complete, false);
});

test('hostReader: GitHub by the remote, Bitbucket only with its credential, any other host refused', T, async () => {
  const run = () => JSON.stringify({ headRefOid: HEAD, statusCheckRollup: [{ __typename: 'CheckRun', name: 'suite', status: 'COMPLETED', conclusion: 'SUCCESS' }] });
  const r = hostReader({ bindings: { pr_host: 'github' }, repos: { fe: { remote: 'https://github.com/o/r.git' } } }, 'fe', { run });
  assert.deepEqual(await r({ pr: 1 }), { head: HEAD, checks: [ok('suite')], complete: true });
  const bb = { bindings: { pr_host: 'bitbucket', pr_api: { user_env: 'BB_U', token_env: 'BB_T' } }, repos: { fe: { remote: 'https://bitbucket.org/w/r.git' } } };
  assert.throws(() => hostReader(bb, 'fe', { env: {} }), /BB_U or BB_T is not set/);
  assert.throws(() => hostReader({ bindings: {}, repos: { fe: { remote: 'https://git.example.com/a/b.git' } } }, 'fe'), /no PR-host adapter/);
});

/** A run whose final.md holds a verify block at HEAD with the given suite row. */
function fixture({ fullSuite = 'ci:suite', testCmd = 'runner <path>', suiteRow = null } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-suite-'));
  const run = path.join(root, 'run'); const tree = path.join(root, 'tree');
  fs.mkdirSync(path.join(run, 'evidence'), { recursive: true }); fs.mkdirSync(tree, { recursive: true });
  fs.writeFileSync(path.join(run, 'state.yaml'), `playbook: bug-resolution\nrepos:\n  fe:\n    worktree: "${tree.replace(/\\/g, '/')}"\n`);
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), '');
  const project = path.join(root, 'project.yaml');
  fs.writeFileSync(project, `id: x\nbindings:\n${testCmd ? `  test_cmd: "${testCmd}"\n` : ''}${fullSuite ? `  full_suite: "${fullSuite}"\n` : ''}`);
  const row = suiteRow ?? `| Full suite | runner | pending | not run yet | n/a | ${H12} |`;
  fs.writeFileSync(path.join(run, 'evidence', 'final.md'), [`<!-- verify:begin repo=fe head=${H12} -->`, '| Check | Command | Status | Result | vs baseline | At |', '|---|---|---|---|---|---|', row, '<!-- verify:end -->', ''].join('\n'));
  const cmds = [];
  const exec = (cmd) => { cmds.push(cmd); if (cmd === 'git rev-parse HEAD') return { code: 0, out: `${HEAD}\n` }; if (cmd.startsWith('runner')) return { code: 0, out: 'ℹ tests 3\nℹ pass 3\nℹ fail 0\n' }; throw new Error(`fake exec: ${cmd}`); };
  return { run, cmds, opts: (r) => ({ run, repo: 'fe', project, pr: '42', exec, readCi: async () => r, outDir: path.join(root, 'out') }) };
}
const finalText = (run) => fs.readFileSync(path.join(run, 'evidence', 'final.md'), 'utf8');
const suiteProblems = (run) => blockProblems(finalText(run)).filter((p) => p.includes('Full suite'));

test('verify.mjs suite ci: each named check SUCCESS at the shipping HEAD is the proof G4 accepts, and the row names them', T, async () => {
  const f = fixture();
  const r = await verifySuiteCi(f.opts(read([ok('suite')])));
  assert.deepEqual(r.problems, []);
  assert.deepEqual(suiteProblems(f.run), []);
  assert.match(finalText(f.run), /\| Full suite \| ci: PR #42, checks suite \| pass \| at aaaaaaaaaaaa: suite SUCCESS \|/);
});

for (const [name, r] of [['another SHA', read([ok('suite')], OTHER)], ['red', read([{ name: 'suite', result: 'FAILURE' }])], ['pending', read([{ name: 'suite', result: 'PENDING' }])], ['skipped', read([{ name: 'suite', result: 'SKIPPED' }])], ['missing', read([ok('lint')])]]) {
  test(`verify.mjs suite ci: the named check ${name} is no proof, and G4 refuses the row`, T, async () => {
    const f = fixture();
    const out = await verifySuiteCi(f.opts(r));
    assert.equal(out.problems.length, 1);
    assert.equal(suiteProblems(f.run).length, 1);
  });
}

test('verify.mjs suite ci: refused unbound, and bound as ci with no check named', T, async () => {
  await assert.rejects(verifySuiteCi(fixture({ fullSuite: null }).opts(read([ok('suite')]))), /not bound as ci: a local run/);
  await assert.rejects(verifySuiteCi(fixture({ fullSuite: 'ci' }).opts(read([ok('suite')]))), /no check named/);
  assert.match(resolveCmd({ full_suite: 'ci:suite' }, 'full_suite', 'fe', '.').notRun, /bound as ci.*runs locally through test_cmd/, 'never a command named ci');
});

test('ci bound with no usable CI result: verify.mjs suite runs test_cmd locally, never "not run" (review F3)', T, () => {
  const f = fixture();
  const r = verifySuite(f.opts(null));
  assert.ok(f.cmds.some((c) => c.startsWith('runner')), `the local suite ran: ${f.cmds.join('; ')}`);
  assert.equal(r.notRun, false);
  assert.match(finalText(f.run), /\| Full suite \| runner \| pass \|/);
});

test('ci bound: a passing CI row at this HEAD is kept, and a suite that never ran is reported as not run (review F9)', T, () => {
  const ciRow = `| Full suite | ci: PR #42, checks suite | pass | at ${H12}: suite SUCCESS | n/a | ${H12} |`;
  const f = fixture({ suiteRow: ciRow });
  const r = verifySuite(f.opts(null));
  assert.equal(r.via, 'ci');
  assert.ok(!f.cmds.some((c) => c.startsWith('runner')), 'no local suite over the CI proof');
  assert.ok(finalText(f.run).includes(ciRow));
  const none = fixture({ testCmd: null });
  assert.equal(verifySuite(none.opts(null)).notRun, true, 'the final batch records not run, never pass');
});

test('ci bound: reusing the passing CI row completes a final batch left pending (review F11)', T, () => {
  const ciRow = `| Full suite | ci: PR #42, checks suite | pass | at ${H12}: suite SUCCESS | n/a | ${H12} |`;
  const f = fixture({ suiteRow: ciRow });
  const batches = path.join(f.run, 'evidence', 'proof-batches.jsonl');
  fs.writeFileSync(batches, `${JSON.stringify({ id: 'b1', repo: 'fe', kind: 'final', head: HEAD, specs: {}, suite: { status: 'pending' } })}\n`);
  assert.equal(verifySuite(f.opts(null)).via, 'ci');
  const last = fs.readFileSync(batches, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).at(-1);
  assert.deepEqual([last.id, last.suite.status, last.green], ['b1', 'pass', true]);
});
