// verify: the final verification as one tool (plan 073 slice 3). Offline: every command goes through a fake exec, and
// no real project, runner or git is started.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveCmd, verifyChecks, verifySuite, blockProblems } from './verify.mjs';
import { g4Problems } from './checks.mjs';

const T = { timeout: 10000 };
const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-verify-')); dirs.push(d); return d; };
const put = (root, rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };

const HEAD = 'aaaaaaaaaaaa1111';
const BASE = 'bbbbbbbbbbbb2222';
const TEST = 'src/cart/cart.test.ts';
const PROJECT = [
  'id: x',
  'bindings:',
  '  test_cmd: { fe: "runner <path>" }',
  '  lint_cmd: "linter <files>"',
  '  typecheck_cmd:',
  '    fe: { cmd: "tsc --noEmit" }',
  '  full_suite: "runner --all"',
  '',
].join('\n');

/** A run folder, a worktree and a base tree; the fake exec answers by command and tree. */
function fixture({ project = PROJECT, ledger = [], pkg = null } = {}) {
  const root = tmp();
  const run = path.join(root, 'run');
  const tree = path.join(root, 'tree');
  const base = path.join(root, 'base');
  put(run, 'state.yaml', `playbook: bug-resolution\nrepos:\n  fe:\n    base: ${BASE}\n    worktree: "${tree.replace(/\\/g, '/')}"\n`);
  put(run, 'evidence/G1.md', '# G1 K-1\n- Test: evidence/repro/cart.repro.test.ts; command as bound: runner\n- Result: 3/3 runs red\n- Status: red\n');
  put(run, 'evidence/E-S17.md', `# E-S17 fe\n- Promoted: evidence/repro/cart.repro.test.ts -> ${TEST} (unchanged)\n`);
  put(run, 'approved-files.txt', `src/cart/cart.ts\n${TEST}\n`);
  put(run, 'ledger.jsonl', ledger.map((l) => JSON.stringify({ ts: '2026-12-07T10:00:00Z', ...l })).join('\n') + (ledger.length ? '\n' : ''));
  put(tree, TEST, "test('keeps rows', () => {});\n");
  put(tree, 'src/cart/cart.ts', 'export const x = 1;\n');
  fs.mkdirSync(base, { recursive: true });
  put(base, 'src/cart/cart.ts', 'export const x = 0;\n');
  if (pkg) put(tree, 'package.json', JSON.stringify(pkg));
  const projectFile = put(root, 'project.yaml', project);
  return { root, run, tree, base, projectFile };
}

/** exec(cmd, { cwd }) -> { code, out }: `answers` maps a predicate to a result; calls are kept. */
function fakeExec(answers = {}) {
  const calls = [];
  const exec = (cmd, { cwd }) => {
    calls.push({ cmd, cwd });
    if (cmd === 'git rev-parse HEAD') return { code: 0, out: `${answers.head ?? HEAD}\n` };
    if (cmd.startsWith('git diff --name-only')) return { code: 0, out: 'src/cart/cart.ts\nsrc/cart/cart.test.ts\n' };
    for (const [k, v] of Object.entries(answers)) if (k !== 'head' && cmd.includes(k.split('@')[0]) && (!k.includes('@') || cwd.endsWith(k.split('@')[1]))) return typeof v === 'function' ? v(cmd, cwd) : v;
    return { code: 0, out: 'ok\n' };
  };
  return { exec, calls };
}

const RED_AT_BASE = { [`runner ${TEST}@base`]: { code: 1, out: `FAIL ${TEST}\n` } };

test('resolveCmd reads a binding as a string, a map by repository or a cmd object; a skill is not runnable', T, () => {
  const b = { test_cmd: { fe: 'runner <path>' }, lint_cmd: 'linter <files>', typecheck_cmd: { fe: { cmd: 'tsc' } }, e2e: { skill: 'team-e2e' }, full_suite: { kind: 'none' } };
  assert.deepEqual(resolveCmd(b, 'test_cmd', 'fe', tmp()), { cmd: 'runner <path>', source: 'binding' });
  assert.deepEqual(resolveCmd(b, 'lint_cmd', 'fe', tmp()), { cmd: 'linter <files>', source: 'binding' });
  assert.deepEqual(resolveCmd(b, 'typecheck_cmd', 'fe', tmp()), { cmd: 'tsc', source: 'binding' });
  assert.match(resolveCmd(b, 'e2e', 'fe', tmp()).notRun, /skill: team-e2e/);
  assert.match(resolveCmd(b, 'full_suite', 'fe', tmp()).notRun, /kind: none/);
  assert.match(resolveCmd({ test_cmd: { be: 'x' } }, 'test_cmd', 'fe', tmp()).notRun, /no test_cmd/, 'a key the map lacks is missing');
});

test('resolveCmd takes the run contract §2 default when the binding is missing: package.json scripts through the lockfile, then gates.sh', T, () => {
  const tree = tmp();
  put(tree, 'package.json', JSON.stringify({ scripts: { test: 'vitest', lint: 'eslint .', 'type-check': 'tsc' } }));
  put(tree, 'pnpm-lock.yaml', '');
  assert.deepEqual(resolveCmd({}, 'test_cmd', 'fe', tree), { cmd: 'pnpm test <path>', source: 'default' });
  assert.deepEqual(resolveCmd({}, 'lint_cmd', 'fe', tree), { cmd: 'pnpm run lint', source: 'default' });
  assert.deepEqual(resolveCmd({}, 'typecheck_cmd', 'fe', tree), { cmd: 'pnpm run type-check', source: 'default' });
  assert.deepEqual(resolveCmd({}, 'full_suite', 'fe', tree), { cmd: 'pnpm test', source: 'default' });
  const gates = tmp();
  put(gates, 'scripts/gates.sh', '#!/bin/sh\n');
  assert.deepEqual(resolveCmd({}, 'test_cmd', 'fe', gates), { cmd: 'bash scripts/gates.sh one <path>', source: 'default' });
  assert.match(resolveCmd({}, 'typecheck_cmd', 'fe', tmp()).notRun, /no typecheck_cmd bound/);
});

test('checks: all green writes the verify block of evidence/final.md, red at the base and N of N green at HEAD; G4 reads it clean', T, () => {
  const f = fixture({ ledger: [{ kind: 'baseline', repo: 'fe', sha: BASE, file: 'evidence/baseline-fe.txt', failing: [], status: 'done' }] });
  const { exec, calls } = fakeExec(RED_AT_BASE);
  const r = verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec, outDir: tmp() });
  assert.deepEqual(r.problems, []);
  const fin = fs.readFileSync(path.join(f.run, 'evidence', 'final.md'), 'utf8');
  assert.match(fin, /<!-- verify:begin repo=fe head=aaaaaaaaaaaa -->/);
  assert.match(fin, /\| Regression test \| runner src\/cart\/cart\.test\.ts \| pass \| red at the base bbbbbbbbbbbb \(1\/1\); 3\/3 green at HEAD \|/);
  assert.match(fin, /\| Related tests \| runner src\/cart\/cart\.test\.ts \| pass \|/);
  assert.match(fin, /\| Type check \| tsc --noEmit \| pass \|/);
  assert.match(fin, /\| Lint \| linter src\/cart\/cart\.ts src\/cart\/cart\.test\.ts \| pass \|/);
  assert.match(fin, /\| Full suite \| runner --all \| pending \|/, 'the suite runs later, at the shipping HEAD');
  assert.equal(calls.filter((c) => c.cmd === `runner ${TEST}` && path.resolve(c.cwd) === path.resolve(f.tree)).length, 4, 'N = 3 for the regression, once for the related tests');
  assert.ok(!fs.existsSync(path.join(f.base, TEST)), 'the copy placed in the base tree is gone');
  assert.deepEqual(blockProblems(fin), ['final.md: Full suite (fe) is pending: run `verify.mjs suite` at the shipping HEAD']);
  put(f.run, 'evidence/final.md', fin.replace('| Full suite | runner --all | pending | not run yet |', `| Full suite | runner --all | pass | at ${HEAD.slice(0, 12)}: exit 0 |`));
  assert.deepEqual(g4Problems(f.run), []);
});

test('checks: a regression green at the base, or short of N of N at HEAD, fails its row; a tracked test in the base tree is restored', T, () => {
  const f = fixture({ ledger: [{ kind: 'baseline', repo: 'fe', sha: BASE, file: 'b.txt', failing: [], status: 'done' }] });
  put(f.base, TEST, 'the base version\n');
  const green = verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fakeExec().exec, outDir: tmp() });
  assert.match(green.problems.join('\n'), /Regression test: green at the base/);
  assert.equal(fs.readFileSync(path.join(f.base, TEST), 'utf8'), 'the base version\n', 'the base file is put back');
  let n = 0;
  const flaky = fakeExec({ ...RED_AT_BASE, [`runner ${TEST}@tree`]: () => ({ code: ++n === 2 ? 1 : 0, out: '' }) });
  const short = verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: flaky.exec, outDir: tmp() });
  assert.match(short.problems.join('\n'), /Regression test: 2\/3 green at HEAD/);
  assert.match(fs.readFileSync(path.join(f.run, 'evidence', 'final.md'), 'utf8'), /\| Regression test \| [^|]+ \| fail \|/);
});

test('checks: type check and related failures count only when outside the recorded baseline; no baseline line makes every failure new', T, () => {
  const tsc = { 'tsc --noEmit': { code: 2, out: 'src/a.ts(3,4): error TS2322: x\nsrc/b.ts:9:1 - error TS2345: y\n' } };
  const covered = fixture({ ledger: [{ kind: 'baseline', repo: 'fe', sha: BASE, file: 'b.txt', failing: ['src/a.ts', 'src/b.ts: TS2345'], status: 'done' }] });
  const ok = verifyChecks({ run: covered.run, repo: 'fe', project: covered.projectFile, baseTree: covered.base, exec: fakeExec({ ...RED_AT_BASE, ...tsc }).exec, outDir: tmp() });
  assert.deepEqual(ok.problems, []);
  assert.match(fs.readFileSync(path.join(covered.run, 'evidence', 'final.md'), 'utf8'), /\| Type check \| tsc --noEmit \| pass \| exit 2, 2 failing \| all failures in baseline \|/);
  const fresh = fixture({ ledger: [{ kind: 'baseline', repo: 'fe', sha: BASE, file: 'b.txt', failing: ['src/a.ts'], status: 'done' }] });
  const bad = verifyChecks({ run: fresh.run, repo: 'fe', project: fresh.projectFile, baseTree: fresh.base, exec: fakeExec({ ...RED_AT_BASE, ...tsc }).exec, outDir: tmp() });
  assert.match(bad.problems.join('\n'), /Type check: new: src\/b\.ts: TS2345/);
  const none = fixture();
  const relFail = { [`runner ${TEST}@tree`]: (cmd, cwd) => ({ code: 1, out: `FAIL ${TEST}\n` }) };
  const nb = verifyChecks({ run: none.run, repo: 'fe', project: none.projectFile, baseTree: none.base, exec: fakeExec({ ...RED_AT_BASE, ...relFail }).exec, outDir: tmp() });
  assert.match(nb.problems.join('\n'), /Related tests: no baseline line for fe/);
});

test('checks: an unbound check is not run with its reason, which G4 lets through as a default the ship sheet shows', T, () => {
  const f = fixture({ project: 'id: x\nbindings:\n  test_cmd: "runner <path>"\n  full_suite: "runner --all"\n', ledger: [{ kind: 'baseline', repo: 'fe', sha: BASE, file: 'b.txt', failing: [], status: 'done' }] });
  const r = verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fakeExec(RED_AT_BASE).exec, outDir: tmp() });
  assert.deepEqual(r.problems, []);
  const fin = fs.readFileSync(path.join(f.run, 'evidence', 'final.md'), 'utf8');
  assert.match(fin, /\| Lint \| none \| not run: no lint_cmd bound and no default found \|/);
  assert.deepEqual(blockProblems(fin.replace(/\| Full suite \| runner --all \| pending \|[^\n]*/, `| Full suite | runner --all | pass | at ${HEAD.slice(0, 12)}: exit 0 | none |`)), []);
});

test('suite: refuses while a process of the run is up; runs at HEAD, compares with the baseline and stamps its SHA', T, () => {
  const up = fixture({ ledger: [{ kind: 'process', command: 'npm run dev', event: 'started', pid: 41 }] });
  assert.throws(() => verifySuite({ run: up.run, repo: 'fe', project: up.projectFile, exec: fakeExec().exec, outDir: tmp() }), /pid 41 .*still up.*EFF-09/);
  const kept = fixture({ ledger: [
    { kind: 'process', command: 'npm run dev', event: 'started', pid: 41 }, { kind: 'process', command: 'npm run dev', event: 'stopped', pid: 41 },
    { kind: 'process', command: 'docker start redis', event: 'kept', pid: 7 },
    { kind: 'baseline', repo: 'fe', sha: BASE, file: 'b.txt', failing: ['src/old.test.ts'], status: 'done' },
  ] });
  verifyChecks({ run: kept.run, repo: 'fe', project: kept.projectFile, baseTree: kept.base, exec: fakeExec(RED_AT_BASE).exec, outDir: tmp() });
  const s = verifySuite({ run: kept.run, repo: 'fe', project: kept.projectFile, exec: fakeExec({ 'runner --all': { code: 1, out: 'FAIL src/old.test.ts\n' } }).exec, outDir: tmp() });
  assert.deepEqual(s.problems, []);
  const fin = fs.readFileSync(path.join(kept.run, 'evidence', 'final.md'), 'utf8');
  assert.match(fin, /\| Full suite \| runner --all \| pass \| at aaaaaaaaaaaa: exit 1, 1 failing \| all failures in baseline \|/);
  assert.deepEqual(blockProblems(fin), []);
  const newFail = verifySuite({ run: kept.run, repo: 'fe', project: kept.projectFile, exec: fakeExec({ 'runner --all': { code: 1, out: 'FAIL src/new.test.ts\n' } }).exec, outDir: tmp() });
  assert.match(newFail.problems.join('\n'), /Full suite: new: src\/new\.test\.ts/);
});

test('a commit after the suite makes it stale: checks at a new HEAD keep the old suite row, and G4 asks for a rerun', T, () => {
  const f = fixture({ ledger: [{ kind: 'baseline', repo: 'fe', sha: BASE, file: 'b.txt', failing: [], status: 'done' }] });
  verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fakeExec(RED_AT_BASE).exec, outDir: tmp() });
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fakeExec({ ...RED_AT_BASE, head: 'cccccccccccc3333' }).exec, outDir: tmp() });
  const fin = fs.readFileSync(path.join(f.run, 'evidence', 'final.md'), 'utf8');
  assert.match(blockProblems(fin).join('\n'), /Full suite \(fe\) ran at aaaaaaaaaaaa, HEAD is cccccccccccc: rerun `verify\.mjs suite`/);
  assert.ok(g4Problems(f.run).some((p) => /rerun `verify\.mjs suite`/.test(p)), 'G4 reads the block');
});

test('blockProblems: a final.md the tool did not write fails; text outside the block (QA, AC matrix) is kept by a rewrite', T, () => {
  assert.deepEqual(blockProblems('| Regression test | x | 3/3 green |\n'), ['final.md has no block written by verify.mjs: run `verify.mjs checks`']);
  const f = fixture({ ledger: [{ kind: 'baseline', repo: 'fe', sha: BASE, file: 'b.txt', failing: [], status: 'done' }] });
  verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fakeExec(RED_AT_BASE).exec, outDir: tmp() });
  const file = path.join(f.run, 'evidence', 'final.md');
  fs.appendFileSync(file, '\n| QA layer | subagents/qa.txt | ship: affected flows pass | none | none |\n');
  verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fakeExec(RED_AT_BASE).exec, outDir: tmp() });
  const fin = fs.readFileSync(file, 'utf8');
  assert.equal(fin.match(/verify:begin/g).length, 1);
  assert.match(fin, /\| QA layer \| subagents\/qa\.txt/);
});
