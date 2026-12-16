// verify: the final verification as one tool (plan 073 slice 3). Offline: every command goes through a fake exec, which
// fails on a command it does not know, and no real project, runner or git is started (the CLI tests stop before any).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { resolveCmd, finalBatch, readBatches, readAreas, areasReached, verifyChecks, verifySuite, blockProblems, headProblems, shellExec, defaultShell, fill, testIds, tscIds, lintIds, totalOf, isMain, verifySuiteRecord, killTree } from './verify.mjs';
import * as V from './verify.mjs';
import { g4Problems } from './checks.mjs';
import { proofCheck } from './proof.mjs';
import { readLedger } from './ledger.mjs';

const T = { timeout: 10000 };
const SCRIPT = path.join(import.meta.dirname, 'verify.mjs');
const dirs = [];
after(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-verify-')); dirs.push(d); return d; };
const put = (root, rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
const finalOf = (run) => fs.readFileSync(path.join(run, 'evidence', 'final.md'), 'utf8');

const HEAD = `aaaaaaaaaaaa${'1'.repeat(28)}`;
const BASE = `bbbbbbbbbbbb${'2'.repeat(28)}`;
const H12 = HEAD.slice(0, 12);
const TEST = 'src/cart/cart.test.ts';
const PROJECT = [
  'id: x',
  'bindings:',
  '  test_cmd: { fe: "runner <path>" }',
  '  lint_cmd: "linter <files>"',
  '  typecheck_cmd:',
  '    fe: { cmd: "tsc --noEmit" }',
  '  build_cmd: "builder"',
  '  full_suite: "runner --all"',
  '  lib_manifests: ["lib.marker"]',
  '',
].join('\n');
const BASELINE = (failing = []) => ({ kind: 'baseline', repo: 'fe', sha: BASE, file: 'b.txt', failing, status: 'done' });

/** A run folder, a worktree and a base tree; the fake exec answers by command and tree. */
function fixture({ project = PROJECT, ledger = [], state = null, g1 = null } = {}) {
  const root = tmp();
  const run = path.join(root, 'run');
  const tree = path.join(root, 'tree');
  const base = path.join(root, 'base');
  put(run, 'state.yaml', state ?? `playbook: bug-resolution\nrepos:\n  fe:\n    base: ${BASE}\n    worktree: "${tree.replace(/\\/g, '/')}"\n`);
  put(run, 'evidence/G1.md', g1 ?? '# G1 K-1\n- Test: evidence/repro/cart.repro.test.ts; command as bound: runner\n- Result: 3/3 runs red\n- Failing assertion: expected 4, actual 1; matches the ticket\'s actual: yes\n- Status: red\n');
  put(run, 'evidence/E-S17.md', `# E-S17 fe\n- Promoted: evidence/repro/cart.repro.test.ts -> ${TEST} (unchanged)\n`);
  put(run, 'approved-files.txt', `src/cart/cart.ts\n${TEST}\n`);
  put(run, 'ledger.jsonl', ledger.map((l) => JSON.stringify({ ts: '2026-12-07T10:00:00Z', ...l })).join('\n') + (ledger.length ? '\n' : ''));
  put(tree, TEST, "import { x } from './cart';\ntest('keeps rows', () => {});\n");
  put(tree, 'src/cart/cart.ts', 'export const x = 1;\n');
  put(tree, 'src/cart/totals.test.ts', "import { x } from '@/cart/cart';\ntest('sums', () => {});\n");
  put(tree, 'src/menu/menu.test.ts', "import { y } from './menu';\ntest('lists', () => {});\n");
  put(tree, 'src/menu/menu.ts', 'export const y = 1;\n');
  fs.mkdirSync(base, { recursive: true });
  put(base, 'src/cart/cart.ts', 'export const x = 0;\n');
  const projectFile = put(root, 'project.yaml', project);
  return { root, run, tree, base, projectFile };
}

const walk = (dir, rel = '') => fs.readdirSync(path.join(dir, rel), { withFileTypes: true })
  .flatMap((d) => (d.isDirectory() ? walk(dir, path.posix.join(rel, d.name)) : [path.posix.join(rel, d.name)]));
const KNOWN = ['runner', 'linter', 'tsc --noEmit', 'builder'];

/** exec(cmd, { cwd }) -> { code, out }: `answers` maps a command part (`@tree` or `@base` for the tree) to a result; a
 *  known runner with no answer exits 0; any other command throws, so nothing passes by accident. */
function fakeExec(answers = {}) {
  const calls = [];
  const exec = (cmd, { cwd, timeoutMs } = {}) => {
    calls.push({ cmd, cwd, timeoutMs });
    if (cmd === 'git rev-parse HEAD') return { code: 0, out: `${typeof answers.head === 'function' ? answers.head(cwd) : answers.head ?? HEAD}\n` };
    if (cmd.startsWith('git diff --name-only --diff-filter=M')) return { code: 0, out: `${(answers.modified ?? []).join('\n')}\n` };
    if (cmd.startsWith('git diff --name-only')) return { code: 0, out: `${((typeof answers.diff === 'function' ? answers.diff(cmd) : answers.diff) ?? ['src/cart/cart.ts', TEST]).join('\n')}\n` };
    if (cmd === 'git ls-files') {
      // A file `git status` reports untracked (`?? <path>`) is not tracked (plan 098 review N3).
      const st = typeof answers.status === 'function' ? answers.status() : answers.status ?? '';
      const untracked = new Set(st.split('\n').filter((l) => l.startsWith('?? ')).map((l) => l.slice(3).trim()));
      return { code: 0, out: `${walk(cwd).filter((f) => !untracked.has(f)).join('\n')}\n` };
    }
    if (cmd.startsWith('git ls-tree -r --name-only HEAD --')) {
      // HEAD's tree holds every file in the tree except those `git status` reports untracked and those `notAtHead` names (an
      // ignored file, which status never shows; review round 4). `lsTree` overrides the answer (a git failure).
      if (answers.lsTree) return typeof answers.lsTree === 'function' ? answers.lsTree(cmd) : answers.lsTree;
      const st = typeof answers.status === 'function' ? answers.status() : answers.status ?? '';
      const gone = new Set([...st.split('\n').filter((l) => l.startsWith('?? ')).map((l) => l.slice(3).trim()), ...(answers.notAtHead ?? [])]);
      const asked = [...cmd.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
      return { code: 0, out: `${asked.filter((p) => fs.existsSync(path.join(cwd, p)) && !gone.has(p)).join('\n')}\n` };
    }
    if (cmd.startsWith('git rev-list --count')) return { code: 0, out: `${typeof answers.ahead === 'function' ? answers.ahead(cmd, cwd) : answers.ahead ?? '1'}\n` };
    if (cmd.startsWith('git log -1 --format=%ct')) return { code: 0, out: `${answers.ct ?? '1000'}\n` };
    if (cmd === 'git diff HEAD') return { code: 0, out: answers.wdiff ?? '' };
    if (cmd === 'git rev-parse HEAD^{tree}') return { code: 0, out: `${answers.tree ?? 'TREE1'}\n` };
    if (cmd.startsWith('git status --porcelain')) return { code: 0, out: typeof answers.status === 'function' ? answers.status() : answers.status ?? '' };
    for (const [k, v] of Object.entries(answers)) {
      if (['head', 'diff', 'modified', 'ahead', 'ct', 'status', 'wdiff', 'tree', 'lsTree', 'notAtHead'].includes(k)) continue;
      const [part, where] = k.split('@');
      if (cmd.includes(part) && (!where || cwd.endsWith(where))) return typeof v === 'function' ? v(cmd, cwd) : v;
    }
    if (KNOWN.some((k) => cmd.startsWith(k))) return { code: 0, out: 'ok\n' };
    throw new Error(`fake exec: unknown command: ${cmd}`);
  };
  return { exec, calls };
}

/** Plan 098 D5 (review H3): a runner start that shows, for each spec in its command, a test that ran and passed. */
const KITPASS = (cmd) => ({ code: 0, out: `${cmd.split(' ').filter((x) => /\.spec\.ts$/.test(x)).map((x) => `  ✓  [regression] › ${x}:1:1 › case`).join('\n')}\n` });
/** A Playwright list output for the specs of a command: the named ones fail, the others pass, each on its own line. */
const pwOut = (...bad) => (cmd) => {
  const specs = cmd.split(' ').filter((x) => /\.spec\.ts$/.test(x));
  const n = specs.filter((sp) => bad.includes(sp)).length;
  return { code: n ? 1 : 0, out: `${specs.map((sp) => (bad.includes(sp) ? `  1) [chromium] › ${sp}:3:1 › case` : `  ✓  1 [chromium] › ${sp}:3:1 › case`)).join('\n')}\n${n ? `  ${n} failed\n` : ''}` };
};
const RED_AT_BASE = { [`runner ${TEST}@base`]: { code: 1, out: `FAIL ${TEST} > keeps rows\nExpected: 4\nReceived: 1\n` } };
const checks = (f, exec, extra = {}) => verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec, outDir: tmp(), ...extra });
const atHead = () => HEAD;
// A changed tree is never reused: a test that reruns one fixture at one HEAD with other answers keeps its checks running.
const DIRTY = { status: ' M src/cart/cart.ts\n' };

test('the fake exec fails on a command it does not know, never returns 0', T, () => {
  assert.throws(() => fakeExec().exec('rm -rf /', { cwd: '.' }), /unknown command/);
});

test('resolveCmd reads a binding as a string, a map by repository or a cmd object; a skill is not runnable', T, () => {
  const b = { test_cmd: { fe: 'runner <path>' }, lint_cmd: 'linter <files>', typecheck_cmd: { fe: { cmd: 'tsc' } }, e2e: { skill: 'team-e2e' }, full_suite: { kind: 'none' } };
  assert.deepEqual(resolveCmd(b, 'test_cmd', 'fe', tmp()), { cmd: 'runner <path>', source: 'binding' });
  assert.deepEqual(resolveCmd(b, 'lint_cmd', 'fe', tmp()), { cmd: 'linter <files>', source: 'binding' });
  assert.deepEqual(resolveCmd(b, 'typecheck_cmd', 'fe', tmp()), { cmd: 'tsc', source: 'binding' });
  assert.match(resolveCmd(b, 'e2e', 'fe', tmp()).notRun, /skill: team-e2e/);
  assert.match(resolveCmd(b, 'full_suite', 'fe', tmp()).notRun, /kind: none/);
  assert.match(resolveCmd({ test_cmd: { be: 'x' } }, 'test_cmd', 'fe', tmp()).notRun, /no test_cmd/, 'a key the map lacks is missing');
});

test('resolveCmd guesses nothing from the tree: a missing binding is "no command, not run", whatever files the tree holds', T, () => {
  const tree = tmp();
  // bait: the files of several ecosystems, each holding commands a guess could have taken (fixtures, not wording of Core)
  put(tree, 'package.json', JSON.stringify({ scripts: { test: 'runner', lint: 'linter .', 'type-check': 'checker', build: 'builder' } }));
  put(tree, 'pnpm-lock.yaml', '');
  put(tree, 'scripts/gates.sh', '#!/bin/sh\n');
  // the runner config of the e2e kit template: the file a guess keyed on the real runner would look for
  const kitDir = path.join(import.meta.dirname, '..', '..', 'playbooks', 'e2e-kit', 'assets', 'kit-template');
  const runnerConfig = fs.readdirSync(kitDir).find((f) => /\.config\.[cm]?[jt]s$/.test(f));
  assert.ok(runnerConfig, 'the kit template holds a runner config');
  put(tree, runnerConfig, '');
  for (const name of ['test_cmd', 'lint_cmd', 'typecheck_cmd', 'full_suite', 'build_cmd', 'e2e']) {
    const r = resolveCmd({}, name, 'fe', tree);
    assert.equal(r.cmd, undefined, `${name}: no command is taken from the tree`);
    assert.match(r.notRun, new RegExp(`no ${name} bound`), `${name}: not run, never counted green`);
  }
});

test('resolveCmd reads a project\'s own per-check defaults from bindings.check_defaults, below a binding and by repository', T, () => {
  const b = { lint_cmd: 'linter <files>', check_defaults: { test_cmd: 'runner <path>', lint_cmd: 'other', typecheck_cmd: { fe: 'checker' }, full_suite: { be: 'all' } } };
  assert.deepEqual(resolveCmd(b, 'test_cmd', 'fe', tmp()), { cmd: 'runner <path>', source: 'default' });
  assert.deepEqual(resolveCmd(b, 'lint_cmd', 'fe', tmp()), { cmd: 'linter <files>', source: 'binding' }, 'a binding wins over its default');
  assert.deepEqual(resolveCmd(b, 'typecheck_cmd', 'fe', tmp()), { cmd: 'checker', source: 'default' }, 'a map by repository');
  assert.match(resolveCmd(b, 'full_suite', 'fe', tmp()).notRun, /no full_suite bound/, 'a repository the map lacks has no default');
  assert.match(resolveCmd(b, 'build_cmd', 'fe', tmp()).notRun, /no build_cmd bound/, 'the build runs only when bound');
});

test('shellExec: hidden, with a timeout, through the shell it is given; a null status is a failure with its reason', T, () => {
  const seen = [];
  const spawn = (cmd, o) => { seen.push({ cmd, o }); return { status: null, signal: 'SIGTERM', stdout: 'partial', stderr: '', error: Object.assign(new Error('spawnSync bash ETIMEDOUT'), { code: 'ETIMEDOUT' }) }; };
  const r = shellExec('runner x', { cwd: '.', spawn, shell: 'C:/Program Files/Git/bin/bash.exe', timeoutMs: 120000 });
  assert.equal(seen[0].o.windowsHide, true);
  assert.equal(seen[0].o.timeout, 120000);
  assert.equal(seen[0].o.shell, 'C:/Program Files/Git/bin/bash.exe');
  assert.equal(r.code, 1);
  assert.match(r.out, /partial[\s\S]*timed out after 2 min/);
  const ok = shellExec('runner x', { cwd: '.', spawn: () => ({ status: 0, stdout: 'fine', stderr: '' }), shell: '/bin/sh' });
  assert.deepEqual(ok, { code: 0, out: 'fine' });
});

test('defaultShell: Git bash on Windows found from git --exec-path, never the bash on PATH (WSL); none found throws', T, () => {
  const git = 'C:/Program Files/Git';
  const run = () => ({ status: 0, stdout: `${git}/mingw64/libexec/git-core\n` });
  const exists = (p) => path.resolve(p) === path.resolve(git, 'bin', 'bash.exe');
  assert.equal(path.resolve(defaultShell({ platform: 'win32', run, exists, env: {} })), path.resolve(git, 'bin', 'bash.exe'));
  assert.throws(() => defaultShell({ platform: 'win32', run: () => ({ status: 1, stdout: '' }), exists: () => false, env: {} }), /Git bash not found/);
  assert.equal(defaultShell({ platform: 'linux', exists: (p) => p === '/bin/bash' }), '/bin/bash');
});

test('fill quotes a path with spaces or quotes for the shell and leaves a plain one as it is', T, () => {
  assert.equal(fill('runner <path>', ['src/a b/x.test.ts', 'src/c.test.ts']), "runner 'src/a b/x.test.ts' src/c.test.ts");
  assert.equal(fill('runner <path>', ["src/it's.test.ts"]), "runner 'src/it'\\''s.test.ts'");
  assert.equal(fill('open <url>', [], 'http://localhost:3000/a?b=1'), "open 'http://localhost:3000/a?b=1'");
});

test('checks: all green writes the block of evidence/final.md with every row, Build included; G4 reads it clean', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const { exec, calls } = fakeExec(RED_AT_BASE);
  const r = checks(f, exec);
  assert.deepEqual(r.problems, []);
  const fin = finalOf(f.run);
  assert.match(fin, new RegExp(`<!-- verify:begin repo=fe head=${H12} clean -->`));
  assert.match(fin, /\| Regression test \| runner src\/cart\/cart\.test\.ts \| pass \| red at the base bbbbbbbbbbbb \(1\/1, G1's assertion\); 1\/1 green at HEAD; 1 run at HEAD: G1's red is deterministic \(T-B2\); a timing fix takes --runs \|/);
  assert.match(fin, /\| Type check \| tsc --noEmit \| pass \|/);
  assert.match(fin, /\| Lint \| linter src\/cart\/cart\.ts src\/cart\/cart\.test\.ts \| pass \|/);
  assert.match(fin, /\| Build \| builder \| pass \| exit 0 \|/);
  assert.match(fin, /\| Full suite \| none \| not run: on request/, 'the suite runs on request only (plan 096 T-B1)');
  assert.equal(calls.filter((c) => c.cmd === `runner ${TEST}` && path.resolve(c.cwd) === path.resolve(f.tree)).length, 1, 'N = 1: G1 was red on every run (plan 096 T-B2)');
  assert.ok(!fs.existsSync(path.join(f.base, TEST)), 'the copy placed in the base tree is gone');
  assert.deepEqual(blockProblems(fin), []);
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.deepEqual(g4Problems(f.run, { headOf: atHead }), []);
});

test('checks: a lint or type check the project did not bind is a row "not run: no <check> bound", noted for the ship sheet as a default, never green', T, () => {
  const f = fixture({ ledger: [BASELINE()], project: PROJECT.replace('  lint_cmd: "linter <files>"\n', '').replace('  typecheck_cmd:\n    fe: { cmd: "tsc --noEmit" }\n', '') });
  const r = checks(f, fakeExec(RED_AT_BASE).exec);
  assert.ok(r.rows.some((l) => /\| Lint \|/.test(l) && /not run: no lint_cmd bound/.test(l)), 'the lint row says it was not run');
  assert.ok(r.rows.some((l) => /\| Type check \|/.test(l) && /not run: no typecheck_cmd bound/.test(l)));
  assert.ok(r.notes.some((n) => /^Lint: not run: no lint_cmd bound: list it on the ship sheet as a default/.test(n)));
  assert.ok(r.notes.some((n) => /^Type check: not run: no typecheck_cmd bound/.test(n)));
});

test('checks: lint_files keeps the files a linter cannot read out of its list (the 2026-12-08 feature run: 29 scss, svg, json and graphql files failed every batch)', T, () => {
  const withFiles = (extra) => PROJECT.replace('  lint_cmd: "linter <files>"\n', `  lint_cmd: "linter <files>"\n${extra}`);
  const run = (project, diff) => {
    const f = fixture({ ledger: [BASELINE()], project });
    for (const d of diff) if (!fs.existsSync(path.join(f.tree, d))) put(f.tree, d, 'x\n');
    const fx = fakeExec({ ...RED_AT_BASE, diff });
    const r = checks(f, fx.exec);
    return { r, linted: fx.calls.find((x) => x.cmd.startsWith('linter'))?.cmd ?? null };
  };
  const diff = ['src/cart/cart.ts', 'src/cart/cart.scss', 'src/icons/a.svg', 'src/cart/cart.test.ts'];
  // No lint_files: every changed file is given to the linter, as before.
  assert.match(run(PROJECT, diff).linted, /cart\.scss.*a\.svg/);
  // lint_files as a pattern, global or by repository: only the files it matches reach the linter.
  for (const extra of ['  lint_files: "\\\\.(ts|tsx)$"\n', '  lint_files: { fe: "\\\\.(ts|tsx)$" }\n']) {
    const { linted } = run(withFiles(extra), diff);
    assert.match(linted, /cart\.ts/); assert.match(linted, /cart\.test\.ts/);
    assert.doesNotMatch(linted, /scss|svg/);
  }
  // Nothing left to lint: not run, with the reason, never green.
  const none = run(withFiles('  lint_files: "\\\\.(ts|tsx)$"\n'), ['src/cart/cart.scss']);
  assert.equal(none.linted, null);
  assert.ok(none.r.rows.some((l) => /\| Lint \|/.test(l) && /not run: no changed file matches lint_files/.test(l)));
});

test('checks: an unbound regression test is a problem and its note says to bind it, not to list it as a default', T, () => {
  const f = fixture({ ledger: [BASELINE()], project: PROJECT.replace('  test_cmd: { fe: "runner <path>" }\n', '') });
  const r = checks(f, fakeExec(RED_AT_BASE).exec);
  assert.ok(r.notes.some((n) => n === 'Regression test: not run: no test_cmd bound: bind it, G4 fails without it'), r.notes.join(' | '));
  assert.ok(r.problems.some((p) => /^Regression test: no test_cmd bound/.test(p)), 'G4 fails on it');
  assert.ok(!r.notes.some((n) => /^Regression test:.*as a default/.test(n)));
});

test('checks: the related tests are every test that imports a touched file (step 18), not only the approved list', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  put(f.run, 'approved-files.txt', 'src/cart/cart.ts\n');
  const { exec, calls } = fakeExec(RED_AT_BASE);
  assert.deepEqual(checks(f, exec).problems, []);
  const related = calls.find((c) => c.cmd.startsWith('runner ') && c.cmd.includes('totals'));
  assert.ok(related, 'the importer by alias ran');
  // Plan 098 E6: the changed test (an importer by a relative path) ran green at HEAD as the regression test in this call, so
  // the Related row names it as covered instead of running it a second time.
  assert.ok(calls.some((c) => c.cmd === `runner ${TEST}` && path.resolve(c.cwd) === path.resolve(f.tree)), 'the importer by a relative path and the changed test ran');
  assert.doesNotMatch(related.cmd, /menu\.test/, 'a test that imports no touched file did not');
  assert.doesNotMatch(related.cmd, /cart\.test\.ts/, 'not twice in one call');
  assert.match(finalOf(f.run), /\| Related tests \| runner src\/cart\/totals\.test\.ts \| pass \| exit 0; 1 test files; 1 covered in this call: src\/cart\/cart\.test\.ts \(Regression test\) \|/);
});

test('checks: a failing build fails its row; an unbound build is not run, which G4 lets through', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const bad = checks(f, fakeExec({ ...RED_AT_BASE, builder: { code: 2, out: 'error: cannot resolve ./cart\n' } }).exec);
  assert.match(bad.problems.join('\n'), /Build: exit 2/);
  const g = fixture({ project: PROJECT.replace('  build_cmd: "builder"\n', ''), ledger: [BASELINE()] });
  assert.deepEqual(checks(g, fakeExec(RED_AT_BASE).exec).problems, []);
  assert.match(finalOf(g.run), /\| Build \| none \| not run: no build_cmd bound \|/);
});

test('checks: a regression green at the base, red at the base without G1\'s failure, or short of N of N at HEAD fails its row', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  put(f.base, TEST, 'the base version\n');
  const green = checks(f, fakeExec({ [`runner ${TEST}@base`]: { code: 0, out: 'ok' } }).exec);
  assert.match(green.problems.join('\n'), /Regression test: green at the base/);
  assert.equal(fs.readFileSync(path.join(f.base, TEST), 'utf8'), 'the base version\n', 'the base file is put back');
  const other = checks(f, fakeExec({ [`runner ${TEST}@base`]: { code: 1, out: 'Cannot find module ./cart\n' } }).exec);
  assert.match(other.problems.join('\n'), /Regression test: red at the base, but not with G1's failure \(4; 1\)/);
  const told = checks(f, fakeExec({ [`runner ${TEST}@base`]: { code: 1, out: 'got 1 serving\n' } }).exec, { failure: 'got 1 serving' });
  assert.deepEqual(told.problems, [], '--failure names the text the runner prints');
  let n = 0;
  const flaky = fakeExec({ ...RED_AT_BASE, ...DIRTY, [`runner ${TEST}@tree`]: () => ({ code: ++n === 2 ? 1 : 0, out: '' }) });
  assert.match(checks(f, flaky.exec, { runs: '3' }).problems.join('\n'), /Regression test: 2\/3 green at HEAD/);
  assert.match(finalOf(f.run), /\| Regression test \| [^|]+ \| fail \|/);
});

test('checks: a command that still holds a placeholder is refused, never run', T, () => {
  const f = fixture({ project: PROJECT.replace('"runner <path>"', '"runner <path> --base-url <url>"'), ledger: [BASELINE()] });
  const { exec, calls } = fakeExec(RED_AT_BASE);
  const r = checks(f, exec);
  assert.match(r.problems.join('\n'), /Regression test: the command still holds <url>: pass --url/);
  assert.match(r.problems.join('\n'), /Related tests: the command still holds <url>/);
  assert.ok(!calls.some((c) => c.cmd.includes('<url>')), 'nothing ran with a placeholder');
});

test('checks: failures compare by test ID, full tsc error and lint ID, each against its own kind in the baseline', T, () => {
  const relFail = (out) => ({ ...RED_AT_BASE, ...DIRTY, ['runner src/cart/totals.test.ts@tree' /* plan 098 E6: the regression test is not rerun in Related */]: { code: 1, out } });
  // A new failing test in a file that already failed at the base is new.
  const known = fixture({ ledger: [BASELINE(['src/cart/totals.test.ts > sums'])] });
  assert.deepEqual(checks(known, fakeExec(relFail('FAIL src/cart/totals.test.ts > sums\n')).exec).problems, []);
  assert.match(checks(known, fakeExec(relFail('FAIL src/cart/totals.test.ts > sums\nFAIL src/cart/totals.test.ts > rounds\n')).exec).problems.join('\n'),
    /Related tests: new: src\/cart\/totals\.test\.ts > rounds/);
  // A bare file in the baseline hides no named test, and no type error.
  const bare = fixture({ ledger: [BASELINE(['src/cart/totals.test.ts', 'src/a.ts'])] });
  assert.match(checks(bare, fakeExec(relFail('FAIL src/cart/totals.test.ts > sums\n')).exec).problems.join('\n'), /new: src\/cart\/totals\.test\.ts > sums/);
  const tsc = { 'tsc --noEmit': { code: 2, out: "src/a.ts(3,4): error TS2322: Type 'string' is not assignable to type 'number'.\n" } };
  assert.match(checks(bare, fakeExec({ ...RED_AT_BASE, ...DIRTY, ...tsc }).exec).problems.join('\n'), /Type check: new: src\/a\.ts: TS2322: Type 'string'/);
  const tscKnown = fixture({ ledger: [BASELINE(["src/a.ts: TS2322: Type 'string' is not assignable to type 'number'."])] });
  assert.deepEqual(checks(tscKnown, fakeExec({ ...RED_AT_BASE, ...DIRTY, ...tsc }).exec).problems, []);
  const twice = { 'tsc --noEmit': { code: 2, out: tsc['tsc --noEmit'].out.repeat(2) } };
  assert.match(checks(tscKnown, fakeExec({ ...RED_AT_BASE, ...DIRTY, ...twice }).exec).problems.join('\n'), /Type check: new: src\/a\.ts: TS2322/, 'a second same error is new');
  // Lint has its own baseline: a test or file entry never covers a lint failure.
  const lint = { linter: { code: 1, out: 'src/cart/cart.ts:3:1: Unexpected var [no-var]\n' } };
  const lintBare = fixture({ ledger: [BASELINE(['src/cart/cart.ts', 'src/cart/cart.test.ts'])] });
  assert.match(checks(lintBare, fakeExec({ ...RED_AT_BASE, ...DIRTY, ...lint }).exec).problems.join('\n'), /Lint: new: lint: src\/cart\/cart\.ts: no-var/);
  const lintKnown = fixture({ ledger: [BASELINE(['lint: src/cart/cart.ts: no-var'])] });
  assert.deepEqual(checks(lintKnown, fakeExec({ ...RED_AT_BASE, ...DIRTY, ...lint }).exec).problems, []);
  const none = fixture();
  assert.match(checks(none, fakeExec(relFail('FAIL src/cart/totals.test.ts > sums\n')).exec).problems.join('\n'), /Related tests: no baseline line for fe/);
});

test('the parsers name tests by file and name, tsc errors in full and lint failures by file and rule', T, () => {
  assert.deepEqual(testIds(' FAIL  src/a.test.ts > cart > keeps rows\n FAIL  src/b.test.ts\n'), ['src/a.test.ts > cart > keeps rows', 'src/b.test.ts']);
  assert.deepEqual(testIds('FAIL src/a.test.ts (5.2 s)\n  ● cart › keeps rows\n  ● cart › sums\n'), ['src/a.test.ts > cart > keeps rows', 'src/a.test.ts > cart > sums']);
  assert.deepEqual(testIds('FAILED tests/test_cart.py::test_rows - AssertionError: 1 != 4\n'), ['tests/test_cart.py > test_rows']);
  assert.deepEqual(testIds('  1) [chromium] › e2e/cart.spec.ts:12:5 › cart › keeps rows ─────\n'), ['e2e/cart.spec.ts > cart > keeps rows']);
  assert.deepEqual(tscIds('src/b.ts:9:1 - error TS2345: Argument of type x.\n'), ['src/b.ts: TS2345: Argument of type x.']);
  assert.deepEqual(lintIds('/w/src/a.ts\n  3:1  error  Unexpected var  no-var\n  4:1  error  Missing semicolon  semi\n\n✖ 2 problems\n', '/w'), ['lint: src/a.ts: no-var', 'lint: src/a.ts: semi']);
  assert.deepEqual(lintIds('src/a.py:3:1: F401 os imported but unused\n'), ['lint: src/a.py: F401']);
});

test('testIds: one test printed in two path forms (the run header from the checkout, the summary from the project root) is one failure', T, () => {
  // A full suite run per project config prints `FAIL <project> libs/x/src/a.test.ts` while it runs and `FAIL src/a.test.ts` in
  // "Summary of all failing tests" (the 2026-12-10 bug run: 42 failing tests counted as 83). The longer form, which names the project, stays.
  const out = 'FAIL reports libs/reports/src/lib/List.spec.tsx (8 s)\n  ● List › error › shows the alert\n'
    + 'Summary of all failing tests\nFAIL src/lib/List.spec.tsx (8 s)\n  ● List › error › shows the alert\n';
  assert.deepEqual(testIds(out), ['libs/reports/src/lib/List.spec.tsx > List > error > shows the alert']);
  // Two projects that fail a test of the same name and the same project-relative path stay two failures: their long forms differ.
  const two = 'FAIL a libs/a/src/x.test.ts\n  ● x › works\nFAIL b libs/b/src/x.test.ts\n  ● x › works\n';
  assert.deepEqual(testIds(two), ['libs/a/src/x.test.ts > x > works', 'libs/b/src/x.test.ts > x > works']);
  // A short form with no longer twin is kept as it is.
  assert.deepEqual(testIds('FAIL src/a.test.ts\n  ● a › b\n'), ['src/a.test.ts > a > b']);
});

test('checks: refused without a base in state.yaml, at a HEAD that is not a commit, or with fewer than 1 run', T, () => {
  const noBase = fixture({ state: `playbook: bug-resolution\nrepos:\n  fe:\n    worktree: "/w"\n` });
  assert.throws(() => checks(noBase, fakeExec().exec), /repos\.fe\.base is not set in state\.yaml/);
  const f = fixture({ ledger: [BASELINE()] });
  assert.throws(() => checks(f, fakeExec({ head: 'fatal: not a git repository' }).exec), /not a commit/);
  assert.throws(() => checks(f, fakeExec(RED_AT_BASE).exec, { runs: '0' }), /--runs 0: a whole number of runs at HEAD, at least 1/);
  assert.throws(() => verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec({ head: 'abc' }).exec, outDir: tmp() }), /not a commit/);
});

test('blockProblems: a Regression row not run fails G4 unless its binding is kind: none; a Full suite not run never does (plan 096 T-B1)', T, () => {
  const f = fixture({ project: PROJECT.replace('  full_suite: "runner --all"\n', '  full_suite: { skill: team-suite }\n'), ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.deepEqual(blockProblems(finalOf(f.run)), [], 'a suite bound as a skill and not run is no problem: it runs on request');
  const none = fixture({ project: PROJECT.replace('  full_suite: "runner --all"\n', '  full_suite: { kind: none }\n'), ledger: [BASELINE()] });
  checks(none, fakeExec(RED_AT_BASE).exec);
  verifySuite({ run: none.run, repo: 'fe', project: none.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.deepEqual(blockProblems(finalOf(none.run)), []);
  const text = finalOf(none.run).replace(/\| Regression test \|[^\n]*/, '| Regression test | none | not run: no test_cmd bound and no default found |  |  |');
  assert.match(blockProblems(text).join('\n'), /Regression test \(fe\) was not run/);
});

test('suite: refuses while a process of the run is up; runs at HEAD, compares with the baseline and stamps its SHA', T, () => {
  const up = fixture({ ledger: [{ kind: 'process', command: 'npm run dev', event: 'started', pid: 41 }] });
  assert.throws(() => verifySuite({ run: up.run, repo: 'fe', project: up.projectFile, exec: fakeExec().exec, outDir: tmp() }), /pid 41 .*still up.*EFF-09/);
  const kept = fixture({ ledger: [
    { kind: 'process', command: 'npm run dev', event: 'started', pid: 41 }, { kind: 'process', command: 'npm run dev', event: 'stopped', pid: 41 },
    { kind: 'process', command: 'docker start redis', event: 'kept', pid: 7 }, BASELINE(['src/old.test.ts']),
  ] });
  checks(kept, fakeExec(RED_AT_BASE).exec);
  const s = verifySuite({ run: kept.run, repo: 'fe', project: kept.projectFile, exec: fakeExec({ 'runner --all': { code: 1, out: 'FAIL src/old.test.ts\n' } }).exec, outDir: tmp() });
  assert.deepEqual(s.problems, []);
  assert.match(finalOf(kept.run), new RegExp(`\\| Full suite \\| runner --all \\| pass \\| at ${H12}: exit 1, 1 failing \\| all failures in baseline \\|`));
  assert.deepEqual(blockProblems(finalOf(kept.run)), []);
  const newFail = verifySuite({ run: kept.run, repo: 'fe', project: kept.projectFile, exec: fakeExec({ 'runner --all': { code: 1, out: 'FAIL src/new.test.ts\n' } }).exec, outDir: tmp() });
  assert.match(newFail.problems.join('\n'), /Full suite: new: src\/new\.test\.ts/);
});

test('suite: its raw output starts with the HEAD it ran at, so a verdict that looks wrong is judged again by `suite record` with no second run', T, () => {
  const f = fixture({ ledger: [BASELINE(['src/old.test.ts'])] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const outDir = tmp();
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec({ 'runner --all': { code: 1, out: 'FAIL src/old.test.ts\n' } }).exec, outDir });
  const raw = path.join(outDir, 'full-suite-fe.txt');
  const text = fs.readFileSync(raw, 'utf8');
  assert.equal(text.split('\n')[0], `HEAD ${HEAD}`);
  assert.match(text.split('\n')[2], /^exit 1$/);
  // Nothing runs: the judged-again row comes from the file alone.
  const again = verifySuiteRecord({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, output: raw, exit: 1 });
  assert.deepEqual(again.problems, []);
  assert.match(finalOf(f.run), /\| Full suite \| recorded: /);
});

// Plan 073: the base rerun of the HEAD failures the baseline does not cover is the tool's (workspace.md §3 items 3 to 5),
// never by hand: the same runner limited to those files, in the base tree at the base SHA, its IDs into a new baseline line.
const headOrBase = (cwd) => (cwd.endsWith('base') ? BASE : HEAD);
const baselines = (run) => readLedger(run).entries.filter((e) => e.kind === 'baseline');
test('suite --base-tree: a HEAD failure the baseline lacks reruns at the base; failing there too, it joins the baseline and passes', T, () => {
  const f = fixture({ ledger: [BASELINE(['src/old.test.ts'])] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const fx = fakeExec({ head: headOrBase, 'runner --all': { code: 1, out: 'FAIL src/old.test.ts\nFAIL src/new.test.ts > adds\n' },
    'runner src/new.test.ts@base': { code: 1, out: 'FAIL src/new.test.ts > adds\n  AssertionError: Expected: 4, Received: 1\nTests: 1 failed, 3 passed\n' } });
  const s = verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fx.exec, outDir: tmp() });
  assert.deepEqual(s.problems, []);
  assert.ok(fx.calls.some((c) => c.cmd === 'runner src/new.test.ts' && c.cwd === f.base), 'only the uncovered file reruns, in the base tree');
  // The summary the line cites (run contract §4b): command, commit, exit, counts, each failure with its message; no local path.
  const summary = fs.readFileSync(path.join(f.run, baselines(f.run).at(-1).file), 'utf8');
  for (const want of ['- Command: runner src/new.test.ts', `- Commit: ${BASE.slice(0, 12)}`, '- Exit: 1', '- Counts: 1 failed, 3 passed', '- src/new.test.ts > adds: AssertionError: Expected: 4, Received: 1']) assert.ok(summary.includes(want), want);
  assert.doesNotMatch(summary, /[A-Za-z]:[\\/]|\/tmp\/|eos-verify-/, 'no local path in the run record');
  const b = baselines(f.run).at(-1);
  assert.equal(b.sha, BASE); assert.equal(b.status, 'done');
  assert.deepEqual(b.failing, ['src/old.test.ts', 'src/new.test.ts > adds']);
  assert.ok(fs.existsSync(path.join(f.run, b.file)), 'the base rerun output is kept where the line says');
  assert.match(finalOf(f.run), /\| Full suite \| runner --all \| pass \| at \w+: exit 1, 2 failing \| all failures in baseline \(base rerun: 1 of 1 failing at the base\) \|/);
});

test('suite --base-tree: green at the base, the failure is new and fails the row; the rerun is still recorded', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const fx = fakeExec({ head: headOrBase, 'runner --all': { code: 1, out: 'FAIL src/new.test.ts > adds\n' }, 'runner src/new.test.ts@base': { code: 0, out: 'ℹ pass 1\n' } });
  const s = verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fx.exec, outDir: tmp() });
  assert.match(s.problems.join('\n'), /Full suite: new: src\/new\.test\.ts > adds/);
  assert.deepEqual(baselines(f.run).at(-1).failing, []);
  assert.match(finalOf(f.run), /base rerun: 0 of 1 failing at the base/);
});

test('suite --base-tree: refused when the base tree is not at the base SHA; a runner with no file list reruns whole', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const wrong = fakeExec({ 'runner --all': { code: 1, out: 'FAIL src/new.test.ts > adds\n' } });
  assert.throws(() => verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: wrong.exec, outDir: tmp() }), /base tree .* is at aaaaaaaaaaaa, the base is bbbbbbbbbbbb/);
  const whole = fixture({ ledger: [BASELINE()], project: PROJECT.replace('test_cmd: { fe: "runner <path>" }', 'test_cmd: { fe: "runner" }') });
  checks(whole, fakeExec(RED_AT_BASE).exec);
  const fx = fakeExec({ head: headOrBase, 'runner --all': { code: 1, out: 'FAIL src/new.test.ts > adds\n' } });
  const s = verifySuite({ run: whole.run, repo: 'fe', project: whole.projectFile, baseTree: whole.base, exec: fx.exec, outDir: tmp() });
  assert.deepEqual(s.problems, []);
  assert.ok(fx.calls.some((c) => c.cmd === 'runner --all' && c.cwd === whole.base), 'no file list: the whole suite reruns at the base');
});

// Review of the close-out (round 1): what the base rerun must never let through, and where it reruns.
test('suite --base-tree: a full_suite with <files> reruns itself limited at the base, and runs whole at HEAD', T, () => {
  const f = fixture({ ledger: [BASELINE()], project: PROJECT.replace('full_suite: "runner --all"', 'full_suite: "suite-runner <files>"') });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const fx = fakeExec({ head: headOrBase, 'suite-runner src/new.test.ts@base': { code: 1, out: 'FAIL src/new.test.ts > adds\n' }, 'suite-runner': { code: 1, out: 'FAIL src/new.test.ts > adds\n' } });
  const s = verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fx.exec, outDir: tmp() });
  assert.deepEqual(s.problems, []);
  assert.ok(fx.calls.some((c) => c.cmd === 'suite-runner' && path.resolve(c.cwd) === path.resolve(f.tree)), 'HEAD runs the suite whole');
  assert.ok(fx.calls.some((c) => c.cmd === 'suite-runner src/new.test.ts' && c.cwd === f.base), 'the base reruns the same command on the files');
  assert.ok(!fx.calls.some((c) => c.cmd.startsWith('runner ') && c.cwd === f.base), 'test_cmd is not used when the suite takes a file list');
});

test('suite --base-tree: a file that fails to load is never covered by the base, and a guessed test_cmd is never used', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const fx = fakeExec({ head: headOrBase, 'runner --all': { code: 1, out: 'FAIL src/x.test.ts\n' } });
  const s = verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fx.exec, outDir: tmp() });
  assert.match(s.problems.join('\n'), /Full suite: new: src\/x\.test\.ts/);
  assert.ok(!fx.calls.some((c) => c.cwd === f.base && !c.cmd.startsWith('git ')), 'no rerun for a file that failed to load: workspace.md §3 item 5 decides it');
  const guessed = fixture({ ledger: [BASELINE()], project: PROJECT.replace('  test_cmd: { fe: "runner <path>" }\n', '') });
  put(guessed.tree, 'package.json', '{"scripts":{"test":"jest"}}'); put(guessed.base, 'package.json', '{"scripts":{"test":"jest"}}');
  const gx = fakeExec({ head: headOrBase, 'runner --all': { code: 1, out: 'FAIL src/new.test.ts > adds\n' }, 'npm': { code: 0, out: 'ok\n' }, 'pnpm': { code: 0, out: 'ok\n' }, 'yarn': { code: 0, out: 'ok\n' } });
  verifySuite({ run: guessed.run, repo: 'fe', project: guessed.projectFile, baseTree: guessed.base, exec: gx.exec, outDir: tmp() });
  assert.ok(gx.calls.some((c) => c.cmd === 'runner --all' && c.cwd === guessed.base), 'no bound test_cmd: the suite reruns whole, never a guessed default');
});

test('suite --base-tree: the record is kept in the run under its own name; IDs of another base SHA are not carried', T, () => {
  const old = { ...BASELINE(['src/stale.test.ts > gone']), sha: `cccccccccccc${'3'.repeat(28)}` };
  const f = fixture({ ledger: [old] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const answer = { head: headOrBase, 'runner --all': { code: 1, out: 'FAIL src/new.test.ts > adds\n' }, 'runner src/new.test.ts@base': { code: 1, out: 'FAIL src/new.test.ts > adds\n' } };
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fakeExec(answer).exec, outDir: tmp() });
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fakeExec({ ...answer, 'runner --all': { code: 1, out: 'FAIL src/new.test.ts > adds\nFAIL src/two.test.ts > b\n' }, 'runner src/two.test.ts@base': { code: 1, out: 'FAIL src/two.test.ts > b\n' } }).exec, outDir: tmp() });
  const [first, second] = baselines(f.run).slice(-2);
  assert.deepEqual(first.failing, ['src/new.test.ts > adds'], 'the stale IDs of another base are dropped');
  assert.notEqual(first.file, second.file, 'a second rerun never overwrites the first record');
  for (const b of [first, second]) { assert.match(b.file, /^evidence\/baseline-fe-bbbbbbbbbbbb-\d+\.txt$/); assert.ok(fs.existsSync(path.join(f.run, b.file))); }
});

test('a baseline line at another base SHA is not the baseline: the suite reruns every failure at the base it has', T, () => {
  const f = fixture({ ledger: [{ ...BASELINE(['src/old.test.ts > x']), sha: `cccccccccccc${'3'.repeat(28)}` }] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const out = 'FAIL src/old.test.ts > x\n';
  const alone = verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec({ 'runner --all': { code: 1, out } }).exec, outDir: tmp() });
  assert.match(alone.problems.join('\n'), /no baseline line for fe/);
  const fx = fakeExec({ head: headOrBase, 'runner --all': { code: 1, out }, 'runner src/old.test.ts@base': { code: 1, out } });
  const s = verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fx.exec, outDir: tmp() });
  assert.deepEqual(s.problems, []);
  assert.deepEqual(baselines(f.run).at(-1).failing, ['src/old.test.ts > x']);
});

test('node --test IDs: a repeated name in one file stays two failures; a cancelled test with no duration is named; another runner in the same output is kept', T, () => {
  const spec = '✖ failing tests:\n\ntest at test/a.test.mjs:3:5\n✖ works (1.1ms)\n\ntest at test/a.test.mjs:7:5\n✖ works (0.9ms)\n\ntest at test/a.test.mjs:9:3\n✖ inner\n';
  assert.deepEqual(testIds(spec), ['test/a.test.mjs > works', 'test/a.test.mjs > works (2)', 'test/a.test.mjs > inner']);
  assert.deepEqual(testIds(`${spec} FAIL  src/b.test.ts > sums\n`), ['test/a.test.mjs > works', 'test/a.test.mjs > works (2)', 'test/a.test.mjs > inner', 'src/b.test.ts > sums']);
  // Round 2: node's own error lines are not another runner's failures, and a TODO failure is no failure.
  const noisy = `${spec}  AssertionError: the check failed in test\\a.test.mjs:4\n\ntest at test/a.test.mjs:12:3\n✖ later (0.2ms) # TODO\n`;
  assert.deepEqual(testIds(noisy), ['test/a.test.mjs > works', 'test/a.test.mjs > works (2)', 'test/a.test.mjs > inner']);
});

test('a commit after a requested suite: checks at a new HEAD write the suite row not run, naming where it last ran, and G4 asks for no suite', T, () => {
  // Plan 096 T-B1, S5 review M6: the suite runs on request, so a row from an older HEAD no longer forces a rerun.
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  const next = `cccccccccccc${'3'.repeat(28)}`;
  checks(f, fakeExec({ ...RED_AT_BASE, head: next }).exec);
  assert.match(finalOf(f.run), /\| Full suite \| none \| not run: on request \([^|]*; last ran at aaaaaaaaaaaa\) \|/);
  assert.deepEqual(blockProblems(finalOf(f.run)).filter((p) => /Full suite/.test(p)), []);
  // Round 2: a second call keeps saying where the suite last ran.
  checks(f, fakeExec({ ...RED_AT_BASE, ...DIRTY, head: next }).exec);
  assert.match(finalOf(f.run), /\| Full suite \| none \| not run: on request \([^|]*; last ran at aaaaaaaaaaaa\) \|/);
  assert.ok(!g4Problems(f.run, { headOf: () => next }).some((p) => /rerun `verify\.mjs suite`/.test(p)), 'G4 reads the block');
});

test('a commit after both checks and suite: G4 compares the block with the tree\'s real HEAD and fails', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.deepEqual(blockProblems(finalOf(f.run)), [], 'the block alone looks clean');
  const later = `dddddddddddd${'4'.repeat(28)}`;
  assert.deepEqual(headProblems(f.run, finalOf(f.run), { headOf: () => later }),
    ['final.md: the block of fe is at aaaaaaaaaaaa, the tree\'s HEAD is dddddddddddd: rerun `verify.mjs checks`, and `verify.mjs suite` only when the owner asked for the suite (working-defaults §8 T-B1)']);
  assert.ok(g4Problems(f.run, { headOf: () => later }).some((p) => /tree's HEAD is dddddddddddd/.test(p)));
});

test('several repositories: each gets its own block, and G4 asks for one block per repository of state.yaml', T, () => {
  const f = fixture({ ledger: [BASELINE(), { ...BASELINE(), repo: 'be' }] });
  const be = path.join(f.root, 'be');
  put(be, 'api/cart.test.ts', 'test("a", () => {});\n');
  put(be, 'api/cart.ts', 'export const a = 1;\n');
  put(f.run, 'state.yaml', `playbook: bug-resolution\nrepos:\n  fe:\n    base: ${BASE}\n    worktree: "${f.tree.replace(/\\/g, '/')}"\n  be:\n    base: ${BASE}\n    worktree: "${be.replace(/\\/g, '/')}"\n`);
  const project = put(f.root, 'project.yaml', PROJECT.replace('{ fe: "runner <path>" }', '{ fe: "runner <path>", be: "runner <path>" }').replace('    fe: { cmd: "tsc --noEmit" }', '    fe: { cmd: "tsc --noEmit" }\n    be: { cmd: "tsc --noEmit" }'));
  const run = (repo, extra = {}) => verifyChecks({ run: f.run, repo, project, baseTree: f.base, exec: fakeExec({ ...RED_AT_BASE, 'runner api/cart.test.ts@base': { code: 1, out: 'FAIL api/cart.test.ts\nExpected: 4\nReceived: 1\n' }, diff: repo === 'be' ? ['api/cart.ts', 'api/cart.test.ts'] : undefined }).exec, outDir: tmp(), ...extra });
  run('fe');
  assert.match(headProblems(f.run, finalOf(f.run), { headOf: atHead }).join('\n'), /final\.md has no verify block for be/);
  put(f.base, 'api/.keep', '');
  run('be', { test: 'api/cart.test.ts' });
  for (const repo of ['fe', 'be']) verifySuite({ run: f.run, repo, project, exec: fakeExec().exec, outDir: tmp() });
  const fin = finalOf(f.run);
  assert.equal(fin.match(/verify:begin/g).length, 2);
  assert.deepEqual(blockProblems(fin), []);
  assert.deepEqual(headProblems(f.run, fin, { headOf: atHead }), []);
  assert.match(headProblems(f.run, fin, { headOf: (wt) => (wt.endsWith('be') ? BASE : HEAD) }).join('\n'), /block of be is at aaaaaaaaaaaa, the tree's HEAD is bbbbbbbbbbbb/);
});

test('blockProblems: a final.md the tool did not write fails; text outside the block (QA, AC matrix) is kept by a rewrite', T, () => {
  assert.deepEqual(blockProblems('| Regression test | x | 3/3 green |\n'), ['final.md has no block written by verify.mjs: run `verify.mjs checks`']);
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const file = path.join(f.run, 'evidence', 'final.md');
  fs.appendFileSync(file, '\n| QA layer | subagents/qa.txt | ship: affected flows pass | none | none |\n');
  checks(f, fakeExec(RED_AT_BASE).exec);
  const fin = fs.readFileSync(file, 'utf8');
  assert.equal(fin.match(/verify:begin/g).length, 1);
  assert.match(fin, /\| QA layer \| subagents\/qa\.txt/);
});

test('isMain matches the script path with spaces and escapes in its URL', T, () => {
  const win = process.platform === 'win32';
  assert.ok(win ? isMain('C:\\a b\\verify.mjs', 'file:///C:/a%20b/verify.mjs') : isMain('/a b/verify.mjs', 'file:///a%20b/verify.mjs'));
  assert.ok(!(win ? isMain('C:\\x\\other.mjs', 'file:///C:/x/verify.mjs') : isMain('/x/other.mjs', 'file:///x/verify.mjs')));
  assert.ok(!isMain(undefined, 'file:///C:/x/verify.mjs'));
});

// Review round 2 (plan 073 slice 3).
test('a non-zero exit fails when the runner counts more failures than it names, even with every named one in the baseline', T, () => {
  const f = fixture({ ledger: [BASELINE(['src/cart/totals.test.ts > sums', "src/a.ts: TS2322: X"])] });
  const rel = (out) => checks(f, fakeExec({ ...RED_AT_BASE, ...DIRTY, ['runner src/cart/totals.test.ts@tree' /* plan 098 E6: the regression test is not rerun in Related */]: { code: 1, out } }).exec).problems.join('\n');
  assert.equal(rel('FAIL src/cart/totals.test.ts > sums\n Tests  1 failed | 3 passed\n'), '', 'the total matches the named failures');
  assert.match(rel('FAIL src/cart/totals.test.ts > sums\n Tests  2 failed | 3 passed\n'), /Related tests: the runner counts 2 failures, 1 named/);
  assert.match(rel('FAIL src/cart/totals.test.ts > sums\n Tests  1 failed | 3 passed\n Errors  1 error\n'), /Related tests: the runner counts 2 failures, 1 named/, 'a vitest unhandled error');
  assert.match(rel('FAIL src/cart/totals.test.ts > sums\nTests: 1 failed, 3 passed\nERROR: Coverage for lines (50%) does not meet global threshold (80%)\n'), /counts 2 failures, 1 named/, 'a coverage threshold');
  const tsc = (out) => checks(f, fakeExec({ ...RED_AT_BASE, ...DIRTY, 'tsc --noEmit': { code: 2, out } }).exec).problems.join('\n');
  assert.equal(tsc('src/a.ts(3,4): error TS2322: X\nFound 1 error.\n'), '');
  assert.match(tsc('src/a.ts(3,4): error TS2322: X\nerror TS18003: No inputs were found in config file.\nFound 2 errors.\n'), /Type check: the runner counts 2 failures, 1 named/);
  assert.match(tsc('src/a.ts(3,4): error TS2322: X\nerror TS18003: No inputs were found in config file.\n'), /Type check: the runner counts 2 failures, 1 named/, 'a positionless error with no total');
});

test('G4 asks for a block only from a repository with commits since its base or a worktree this run made; checks names the skipped ones', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const be = path.join(f.root, 'be').replace(/\\/g, '/');
  put(f.run, 'state.yaml', `playbook: bug-resolution\nrepos:\n  fe:\n    base: ${BASE}\n    worktree: "${f.tree.replace(/\\/g, '/')}"\n  be:\n    base: ${BASE}\n    worktree: "${be}"\n  docs:\n    base: ${BASE}\n`);
  checks(f, fakeExec({ ...RED_AT_BASE, ahead: (cmd, cwd) => (cwd.endsWith('be') ? '0' : '2') }).exec);
  const fin = finalOf(f.run);
  assert.match(fin, /^Skipped repositories: be \(no commit since its base, no worktree made by this run\); docs \(no worktree\)$/m);
  const read = { headOf: atHead, countSince: (wt) => (wt.endsWith('be') ? 0 : 2) };
  assert.deepEqual(headProblems(f.run, fin, read), []);
  assert.match(headProblems(f.run, fin, { ...read, countSince: () => 1 }).join('\n'), /final\.md has no verify block for be/);
  fs.appendFileSync(path.join(f.run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-12-07T10:00:00Z', kind: 'step', step: 'S5', result: 'ok', made: 'this run', worktree: be })}\n`);
  assert.match(headProblems(f.run, fin, read).join('\n'), /final\.md has no verify block for be/, 'a worktree this run made');
});

test('suite --cmd runs the given command for a suite bound as a skill, and records it in the row', T, () => {
  const f = fixture({ project: PROJECT.replace('  full_suite: "runner --all"\n', '  full_suite: { skill: team-suite }\n'), ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const { exec, calls } = fakeExec({ 'team-suite --ci': { code: 0, out: 'ok' } });
  assert.deepEqual(verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec, outDir: tmp(), cmd: 'team-suite --ci' }).problems, []);
  assert.ok(calls.some((c) => c.cmd === 'team-suite --ci'));
  assert.match(finalOf(f.run), new RegExp(`\\| Full suite \\| team-suite --ci \\| pass \\| at ${H12}: exit 0 \\|`));
  assert.deepEqual(blockProblems(finalOf(f.run)), []);
});

test('suite record: a skill\'s output read by the tool at HEAD, refused while a process is up, at another HEAD or before the commit', T, () => {
  const f = fixture({ project: PROJECT.replace('  full_suite: "runner --all"\n', '  full_suite: { skill: team-suite }\n'), ledger: [BASELINE(['src/old.test.ts > a'])] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const out = put(f.root, 'suite-out.txt', `${HEAD}\nFAIL src/old.test.ts > a\nTests: 1 failed, 9 passed\n`);
  const rec = (extra = {}, answers = {}) => verifySuiteRecord({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec(answers).exec, outDir: tmp(), output: out, exit: '1', ...extra });
  assert.deepEqual(rec().problems, []);
  assert.match(finalOf(f.run), new RegExp(`\\| Full suite \\| recorded: skill team-suite, .*suite-out\\.txt \\| recorded \\| at ${H12}: exit 1, 1 failing \\| all failures in baseline \\|`));
  assert.deepEqual(blockProblems(finalOf(f.run)), []);
  fs.writeFileSync(out, `${HEAD}\nFAIL src/new.test.ts > b\nTests: 1 failed\n`);
  assert.match(rec().problems.join('\n'), /Full suite: new: src\/new\.test\.ts > b/);
  assert.match(blockProblems(finalOf(f.run)).join('\n'), /Full suite \(fe\) failed/);
  // Round 3: the output carries the full HEAD SHA (the run wrapper echoes `git rev-parse HEAD` first).
  fs.writeFileSync(out, `${BASE}\nFAIL src/old.test.ts > a\nTests: 1 failed, 9 passed\n`);
  assert.throws(() => rec(), /does not carry the HEAD SHA aaaaaaaaaaaa1111/, 'a suite started at another HEAD');
  fs.writeFileSync(out, 'FAIL src/old.test.ts > a\nTests: 1 failed, 9 passed\n');
  assert.throws(() => rec(), /does not carry the HEAD SHA/, 'no SHA at all');
  // Round 3: --exit 0 never decides alone; the output is always parsed.
  fs.writeFileSync(out, `${HEAD}\nFAIL src/old.test.ts > a\nTests: 1 failed, 9 passed\n`);
  assert.match(rec({ exit: '0' }).problems.join('\n'), /Full suite: exit 0, but the output names 1 failure/);
  fs.writeFileSync(out, `${HEAD}\nTests: 2 failed, 9 passed\n`);
  assert.match(rec({ exit: '0' }).problems.join('\n'), /Full suite: exit 0, but the output names 0 failures and counts 2/);
  fs.writeFileSync(out, `${HEAD}\nall done\n`);
  assert.match(rec({ exit: '0' }).problems.join('\n'), /Full suite: exit 0, but the output shows no passing test/);
  // node's spec reporter prints `ℹ pass 10`; a zero count is still no passing test
  fs.writeFileSync(out, `${HEAD}\nℹ tests 10\nℹ pass 10\nℹ fail 0\n`);
  assert.deepEqual(rec({ exit: '0' }).problems, []);
  fs.writeFileSync(out, `${HEAD}\nℹ tests 0\nℹ pass 0\n`);
  assert.match(rec({ exit: '0' }).problems.join('\n'), /shows no passing test/);
  fs.writeFileSync(out, `${HEAD}\nTests: 10 passed\n`);
  assert.deepEqual(rec({ exit: '0' }).problems, []);
  assert.match(finalOf(f.run), new RegExp(`\\| Full suite \\| recorded: [^|]+ \\| recorded \\| at ${H12}: exit 0 \\|`));
  assert.throws(() => rec({ exit: 'x' }), /--exit/);
  fs.appendFileSync(path.join(f.run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-12-07T10:00:00Z', kind: 'process', command: 'npm run dev', event: 'started', pid: 41 })}\n`);
  assert.throws(() => rec(), /pid 41 .*still up/);
});

// Review round 3 (plan 073 slice 3).
test('a repository with no worktree is skipped only with no fix_branch, no commit side_effect and no made step', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const state = (extra = '') => put(f.run, 'state.yaml', `playbook: bug-resolution\nrepos:\n  fe:\n    base: ${BASE}\n    worktree: "${f.tree.replace(/\\/g, '/')}"\n  be:\n    base: ${BASE}\n${extra}`);
  checks(f, fakeExec(RED_AT_BASE).exec);
  const g4 = () => headProblems(f.run, finalOf(f.run), { headOf: atHead, countSince: () => 0 }).join('\n');
  state();
  assert.equal(g4(), '', 'read only');
  state('    fix_branch: fix/x-1\n');
  assert.match(g4(), /final\.md has no verify block for be/, 'a fix branch');
  state();
  const line = (o) => fs.appendFileSync(path.join(f.run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-12-07T10:00:00Z', ...o })}\n`);
  line({ kind: 'side_effect', action: 'commit', target: 'be@fix/x-1#abc123', host_id: 'abc123' });
  assert.match(g4(), /final\.md has no verify block for be/, 'a commit side_effect');
  const g = fixture({ ledger: [BASELINE(), { kind: 'step', step: 'S5', result: 'ok', repo: 'be', made: 'this run' }] });
  put(g.run, 'state.yaml', `playbook: bug-resolution\nrepos:\n  fe:\n    base: ${BASE}\n    worktree: "${g.tree.replace(/\\/g, '/')}"\n  be:\n    base: ${BASE}\n`);
  checks(g, fakeExec(RED_AT_BASE).exec);
  assert.match(headProblems(g.run, finalOf(g.run), { headOf: atHead, countSince: () => 0 }).join('\n'), /no verify block for be/, 'a made step');
});

test('with no runner total, every strict FAIL line must name a test; IDs keep their repeats (test.each)', T, () => {
  assert.deepEqual(testIds('FAIL src/a.test.ts > adds 1\nFAIL src/a.test.ts > adds 1\n'), ['src/a.test.ts > adds 1', 'src/a.test.ts > adds 1']);
  const f = fixture({ ledger: [BASELINE(['src/cart/totals.test.ts > sums'])] });
  const rel = (out) => checks(f, fakeExec({ ...RED_AT_BASE, ['runner src/cart/totals.test.ts@tree' /* plan 098 E6: the regression test is not rerun in Related */]: { code: 1, out } }).exec).problems.join('\n');
  assert.match(rel('FAIL src/cart/totals.test.ts > sums\nFAIL  Unhandled error in setup\n'), /Related tests: 1 FAIL line names no test/);
  assert.equal(rel('FAIL src/cart/totals.test.ts > sums\n'), '');
  assert.equal(rel('FAIL src/cart/totals.test.ts > sums\nFAIL src/cart/totals.test.ts > sums\nTests: 2 failed, 1 passed\n'), '', 'two cases of one test.each, both in the baseline');
});

test('on POSIX the shell leads its own process group (detached), so a timeout kills the group; Windows stays hidden', T, () => {
  const seen = [];
  const spawn = (cmd, o) => { seen.push(o); return { status: 0, stdout: '', stderr: '' }; };
  shellExec('runner x', { cwd: '.', spawn, shell: '/bin/sh', platform: 'linux' });
  shellExec('runner x', { cwd: '.', spawn, shell: 'C:/Git/bin/bash.exe', platform: 'win32' });
  assert.equal(seen[0].detached, true);
  assert.equal(seen[1].detached, false);
  assert.ok(seen.every((o) => o.windowsHide === true));
});

test('--failure writes its own text into the regression row', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec({ [`runner ${TEST}@base`]: { code: 1, out: 'got 1 serving\n' } }).exec, { failure: 'got 1 serving' });
  assert.match(finalOf(f.run), /red at the base bbbbbbbbbbbb \(1\/1, "got 1 serving"\); 1\/1 green at HEAD/);
});

test('killTree stops a timed-out command\'s process tree by PID, hidden, never by name', T, () => {
  const seen = [];
  const run = (file, args, o) => { seen.push({ file, args, o }); return { status: 0, stdout: file === 'powershell.exe' ? '5555\r\n' : '' }; };
  killTree(4242, { platform: 'win32', run });
  assert.deepEqual(seen.filter((s) => s.file === 'taskkill').map((s) => s.args), [['/PID', '4242', '/T', '/F'], ['/PID', '5555', '/T', '/F']]);
  assert.ok(seen.every((s) => s.o.windowsHide === true && !s.args.includes('/IM')));
  const signals = [];
  killTree(4242, { platform: 'linux', run, signal: (pid, sig) => signals.push([pid, sig]) });
  assert.deepEqual(signals, [[-4242, 'SIGKILL']], 'the process group');
  const killed = [];
  shellExec('runner x', { cwd: '.', shell: '/bin/sh', timeoutMs: 60000, killTree: (pid) => killed.push(pid),
    spawn: () => ({ pid: 77, status: null, signal: 'SIGTERM', stdout: '', stderr: '', error: Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT' }) }) });
  assert.deepEqual(killed, [77]);
});

test('CLI: a usage error exits 2 (missing flags, fewer than 1 run); a refused check exits 1', T, () => {
  const cli = (...a) => spawnSync(process.execPath, [SCRIPT, ...a], { encoding: 'utf8', windowsHide: true, timeout: 8000 });
  assert.equal(cli('checks').status, 2);
  const f = fixture({ state: `playbook: bug-resolution\nrepos:\n  fe:\n    worktree: "/w"\n` });
  const two = cli('checks', f.run, '--repo', 'fe', '--project', f.projectFile, '--base-tree', f.base, '--runs', '0');
  assert.equal(two.status, 2, two.stderr);
  assert.match(two.stderr, /--runs: at least 1/);
  // A Windows path whose backslashes a shell ate (C:Users…Temp/eos/<run>) is drive-relative: it wrote raw outputs into the
  // session's repository on 2026-12-15. Refused before anything is written.
  const eaten = cli('checks', f.run, '--repo', 'fe', '--project', f.projectFile, '--out', 'C:UsersXAppDataLocalTemp/eos/run/rel');
  assert.equal(eaten.status, 2, eaten.stderr);
  assert.match(eaten.stderr, /--out C:UsersXAppDataLocalTemp\/eos\/run\/rel is relative to the drive's current folder/);
  const r = cli('checks', f.run, '--repo', 'fe', '--project', f.projectFile, '--base-tree', f.base);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /verify: repos\.fe\.base is not set/);
});

// Plan 075 slice 2: the base rerun accepts a short base SHA, console blocks are no failures, the base tree is left byte for
// byte, a missing base comes from git, a proof at the same HEAD is reused, and the placeholders of the run's context are filled.
const SHORT = BASE.slice(0, 12);
const stateOf = (f, base) => `playbook: bug-resolution\nrepos:\n  fe:\n${base ? `    base: ${base}\n` : ''}    worktree: "${f.tree.replace(/\\/g, '/')}"\n`;
test('suite --base-tree: a base SHA recorded short matches the base tree\'s full HEAD by prefix', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  put(f.run, 'state.yaml', stateOf(f, SHORT));
  checks(f, fakeExec(RED_AT_BASE).exec);
  const fx = fakeExec({ head: headOrBase, 'runner --all': { code: 1, out: 'FAIL src/new.test.ts > adds\n' }, 'runner src/new.test.ts@base': { code: 1, out: 'FAIL src/new.test.ts > adds\n' } });
  const s = verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fx.exec, outDir: tmp() });
  assert.deepEqual(s.problems, []);
  assert.ok(fx.calls.some((c) => c.cmd === 'runner src/new.test.ts' && c.cwd === f.base), 'the rerun ran at the base');
  assert.throws(() => verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, baseTree: f.base, exec: fakeExec({ 'runner --all': { code: 1, out: 'FAIL src/other.test.ts > adds\n' } }).exec, outDir: tmp() }), /base tree .* is at aaaaaaaaaaaa, the base is bbbbbbbbbbbb/);
});

test('console blocks are no failures: the current file resets at every file line, and a console bullet names no test', T, () => {
  const jest = [' PASS src/a.test.ts', ' FAIL src/b.test.ts', '  ● adds › keeps rows', '', '    expect(received).toBe(expected)', ' PASS src/c.test.ts',
    '  ● Console', '', '    console.log', '      hello', '', '  ● Console', '', '    console.warn', '      careful', 'Tests: 1 failed, 4 passed'].join('\n');
  assert.deepEqual(testIds(jest), ['src/b.test.ts > adds > keeps rows']);
  assert.deepEqual(testIds([' FAIL src/b.test.ts', '  ● Console', '', '    console.log x'].join('\n')), ['src/b.test.ts'], 'a failing file with only a console bullet stays the bare file');
});

test('checks: the test file put into the base tree is restored byte for byte, line endings included', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const original = Buffer.from("import { x } from './cart';\r\ntest('old', () => {});\r\n");
  put(f.base, TEST, original);
  checks(f, fakeExec(RED_AT_BASE).exec);
  assert.ok(fs.readFileSync(path.join(f.base, TEST)).equals(original), 'the base tree\'s own file, byte for byte');
});

test('checks: a base SHA missing from state.yaml is the merge base of the fix branch with the PR base, printed, and the base tree must match it', T, () => {
  const MAIN = { 'git symbolic-ref': { code: 0, out: 'refs/remotes/origin/main\n' }, 'git merge-base': { code: 0, out: `${BASE}\n` } };
  const f = fixture({ ledger: [BASELINE()] });
  put(f.run, 'state.yaml', stateOf(f));
  const fx = fakeExec({ ...RED_AT_BASE, ...MAIN, head: headOrBase });
  const r = checks(f, fx.exec);
  assert.deepEqual(r.problems, []);
  assert.ok(r.notes.some((n) => /base SHA bbbbbbbbbbbb taken from git: merge base of HEAD with origin\/main/.test(n)), r.notes.join('|'));
  assert.ok(fx.calls.some((c) => c.cmd.startsWith('git merge-base') && c.cmd.includes('origin/main')));
  assert.match(finalOf(f.run), /red at the base bbbbbbbbbbbb/);
  // The binding names the PR base.
  const g = fixture({ ledger: [BASELINE()], project: PROJECT.replace('bindings:\n', 'bindings:\n  pr_base: origin/develop\n') });
  put(g.run, 'state.yaml', stateOf(g));
  const gx = fakeExec({ ...RED_AT_BASE, 'git merge-base': MAIN['git merge-base'], head: headOrBase });
  checks(g, gx.exec);
  assert.ok(gx.calls.some((c) => c.cmd.startsWith('git merge-base') && c.cmd.includes('origin/develop')));
  // A base tree at another commit is refused; git with no answer keeps the old refusal.
  assert.throws(() => checks(f, fakeExec({ ...RED_AT_BASE, ...MAIN }).exec), /base tree .* is at aaaaaaaaaaaa, the base is bbbbbbbbbbbb/);
  assert.throws(() => checks(f, fakeExec({ 'git symbolic-ref': { code: 1, out: 'fatal\n' } }).exec), /repos\.fe\.base is not set in state\.yaml/);
});

const GREEN_ROWS = ['Regression test', 'Related tests', 'Type check', 'Lint', 'Build'];
const ranTools = (calls) => calls.filter((c) => !c.cmd.startsWith('git '));
test('checks: a row recorded passing at the same HEAD with a clean tree and the same command is reused, and the tool says so', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  assert.deepEqual(checks(f, fakeExec(RED_AT_BASE).exec).reused, []);
  const second = fakeExec(RED_AT_BASE);
  const r = checks(f, second.exec);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.reused.map((x) => x.check), GREEN_ROWS);
  assert.equal(ranTools(second.calls).length, 0, 'nothing reran');
  assert.ok(r.notes.some((n) => new RegExp(`^reused Regression test \\(fe@${H12}`).test(n)), r.notes.join('|'));
  assert.deepEqual(blockProblems(finalOf(f.run)), []);
  // A commit after it, an unclean tree or another command: the check reruns.
  const next = `cccccccccccc${'3'.repeat(28)}`;
  const moved = fakeExec({ ...RED_AT_BASE, head: next });
  assert.deepEqual(checks(f, moved.exec).reused, []);
  assert.ok(ranTools(moved.calls).length > 0);
  put(f.root, 'project.yaml', PROJECT.replace('build_cmd: "builder"', 'build_cmd: "builder --prod"'));
  const other = fakeExec({ ...RED_AT_BASE, head: next });
  assert.deepEqual(checks(f, other.exec).reused.map((x) => x.check), ['Regression test', 'Related tests', 'Type check', 'Lint'], 'a new command reruns that row only');
  const dirty = fakeExec({ ...RED_AT_BASE, head: next, status: ' M src/cart/cart.ts\n' });
  assert.deepEqual(checks(f, dirty.exec).reused, [], 'a changed tree is never reused');
});

test('checks: a failing row is never reused', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const bad = { ...RED_AT_BASE, builder: { code: 2, out: 'error: x\n' } };
  assert.match(checks(f, fakeExec(bad).exec).problems.join('\n'), /Build: exit 2/);
  const r = checks(f, fakeExec(bad).exec);
  assert.deepEqual(r.reused.map((x) => x.check), ['Regression test', 'Related tests', 'Type check', 'Lint']);
  assert.match(r.problems.join('\n'), /Build: exit 2/);
});

test('checks: the regression\'s red at the base is G1\'s when the test file is unchanged and the base SHA is G1\'s', T, () => {
  const g1 = (build) => `# G1 K-1\n- Test: evidence/repro/cart.repro.test.ts; command as bound: runner\n- Build: ${build}\n- Result: 3/3 runs red\n- Failing assertion: expected 4, actual 1; matches the ticket's actual: yes\n- Status: red\n`;
  const withRepro = (build, text) => { const g = fixture({ ledger: [BASELINE()], g1: g1(build) }); put(g.run, 'evidence/repro/cart.repro.test.ts', text ?? fs.readFileSync(path.join(g.tree, TEST))); return g; };
  const baseRuns = (fx, g) => fx.calls.some((c) => c.cmd === `runner ${TEST}` && c.cwd === g.base);
  const f = withRepro(SHORT);
  const fx = fakeExec(RED_AT_BASE);
  const r = checks(f, fx.exec);
  assert.deepEqual(r.problems, []);
  assert.ok(!baseRuns(fx, f), 'no run at the base');
  assert.match(finalOf(f.run), /\| Regression test \| runner [^|]* \| pass \| red at the base bbbbbbbbbbbb \(reused G1: 3\/3 red, G1's assertion\); 1\/1 green at HEAD; 1 run at HEAD: G1's red is deterministic \(T-B2\); a timing fix takes --runs \|/);
  assert.ok(r.notes.some((n) => /^reused G1's red at the base/.test(n)), r.notes.join('|'));
  // A changed test file, another base SHA, or a --failure G1 does not hold: the base runs.
  const changed = withRepro(SHORT, 'other\n'); const cx = fakeExec(RED_AT_BASE); checks(changed, cx.exec);
  assert.ok(baseRuns(cx, changed), 'a changed test file: run at the base');
  const moved = withRepro(`cccccccccccc${'3'.repeat(28)}`); const mx = fakeExec(RED_AT_BASE); checks(moved, mx.exec);
  assert.ok(baseRuns(mx, moved), 'another base SHA: run at the base');
  const asked = withRepro(SHORT); const ax = fakeExec({ [`runner ${TEST}@base`]: { code: 1, out: 'got 1 serving\n' } }); checks(asked, ax.exec, { failure: 'got 1 serving' });
  assert.ok(baseRuns(ax, asked), 'a --failure G1 does not hold: run at the base');
});

test('fill: the placeholders the run\'s context holds (checkout, library) are filled; one with no value stays', T, () => {
  assert.equal(fill('runner <checkout> <lib> <path>', ['a/b.test.ts'], undefined, { checkout: '.', lib: 'pkg/a' }), 'runner . pkg/a a/b.test.ts');
  assert.equal(fill('runner <lib> <path>', ['a/b.test.ts'], undefined, {}), 'runner <lib> a/b.test.ts');
  const f = fixture({ ledger: [BASELINE()], project: PROJECT.replace('"runner <path>"', '"runner --root <checkout> --lib <lib> <path>"') });
  put(f.tree, 'src/cart/lib.marker', '');
  const fx = fakeExec({ [`--lib src/cart ${TEST}@base`]: RED_AT_BASE[`runner ${TEST}@base`] });
  const r = checks(f, fx.exec);
  assert.deepEqual(r.problems, []);
  assert.ok(fx.calls.some((c) => c.cmd === `runner --root . --lib src/cart ${TEST}`), fx.calls.map((c) => c.cmd).join('|'));
});

// Plan 075 review H1: a row proven on uncommitted edits is never reused once the tree is clean at that HEAD.
test('checks: a row recorded on a dirty tree reruns when the tree is clean at the same HEAD; the block marks only a clean recording', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  assert.deepEqual(checks(f, fakeExec({ ...RED_AT_BASE, ...DIRTY }).exec).reused, []);
  assert.doesNotMatch(finalOf(f.run), / clean -->/, 'a dirty recording carries no clean mark');
  const clean = fakeExec(RED_AT_BASE);
  const r = checks(f, clean.exec);
  assert.deepEqual(r.reused, [], 'proven on edits that are not in HEAD: run again');
  assert.ok(ranTools(clean.calls).length > 0);
  assert.match(finalOf(f.run), new RegExp(`head=${H12} clean -->`), 'a clean recording is marked');
  assert.deepEqual(checks(f, fakeExec(RED_AT_BASE).exec).reused.map((x) => x.check), GREEN_ROWS);
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.match(finalOf(f.run), new RegExp(`head=${H12} clean -->`), 'the suite rewrite keeps the mark');
  assert.deepEqual(blockProblems(finalOf(f.run)), []);
});

// Plan 075 review H2: `<lib>` is filled only when the files belong to one library; across two it stays and the check is refused.
test('checks: <lib> stays unfilled when the files map to more than one library, so the check is refused, never run on one of them', T, () => {
  const f = fixture({ ledger: [BASELINE()], project: PROJECT.replace('"linter <files>"', '"linter --lib <lib> <files>"') });
  put(f.tree, 'src/cart/lib.marker', ''); put(f.tree, 'src/menu/lib.marker', '');
  const two = fakeExec({ ...RED_AT_BASE, diff: ['src/cart/cart.ts', 'src/menu/menu.ts', TEST] });
  const r = checks(f, two.exec);
  assert.match(r.problems.join('\n'), /Lint: the command still holds <lib>/);
  assert.ok(!two.calls.some((c) => c.cmd.startsWith('linter')), 'the lint never ran');
  const one = fakeExec({ ...RED_AT_BASE, diff: ['src/cart/cart.ts', TEST] });
  const g = fixture({ ledger: [BASELINE()], project: PROJECT.replace('"linter <files>"', '"linter --lib <lib> <files>"') });
  put(g.tree, 'src/cart/lib.marker', '');
  assert.deepEqual(checks(g, one.exec).problems, []);
  assert.ok(one.calls.some((c) => c.cmd.startsWith('linter --lib src/cart ')), 'one library: filled');
});

// Plan 076 slice 5: verify serves feature-development and ticket-tester runs (change mode): related tests, type check, lint,
// build, the touched-flow e2e and the criterion specs at the shipping SHA, the full suite once against the base; every row
// stamped with the SHA it ran at (the `At` column). The bug-resolution block keeps its rows.
const CHANGE_STATE = (tree) => `playbook: feature-development\nrepos:\n  fe:\n    base: ${BASE}\n    worktree: "${tree.replace(/\\/g, '/')}"\n`;
const E2E_PROJECT = PROJECT.replace('  full_suite: "runner --all"\n', '  full_suite: "runner --all"\n  e2e: { dir: e2e, cmd: "browser-run <path>" }\n');
const changeFixture = ({ project = E2E_PROJECT, specs = null, e2e = null } = {}) => {
  const f = fixture({ project, ledger: [BASELINE()] });
  put(f.run, 'state.yaml', CHANGE_STATE(f.tree));
  fs.rmSync(path.join(f.run, 'evidence', 'G1.md')); fs.rmSync(path.join(f.run, 'evidence', 'E-S17.md'));
  if (specs) put(f.run, 'specs.txt', `${specs.join('\n')}\n`);
  if (e2e) put(f.run, 'e2e.txt', `${e2e.join('\n')}\n`);
  // The listed specs exist in the tree (a path outside it, a kit's, is the runner's to find).
  for (const s of [...(specs ?? []), ...(e2e ?? [])]) if (!path.isAbsolute(s) && !fs.existsSync(path.join(f.tree, s))) put(f.tree, s, '// spec\n');
  return { ...f, specs: specs ? path.join(f.run, 'specs.txt') : undefined, e2e: e2e ? path.join(f.run, 'e2e.txt') : undefined };
};
const changeChecks = (f, exec, extra = {}) => verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, exec, outDir: tmp(), specs: f.specs, e2e: f.e2e, ...extra });

test('checks (change mode): no regression row; each criterion spec and touched-flow e2e spec runs at HEAD as its own row, every row stamped with its SHA', T, () => {
  const f = changeFixture({ specs: [TEST], e2e: ['e2e/orders.spec.ts', 'e2e/orders.parity.spec.ts'] });
  const { exec, calls } = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  const r = changeChecks(f, exec);
  assert.deepEqual(r.problems, []);
  const fin = finalOf(f.run);
  assert.doesNotMatch(fin, /\| Regression test \|/, 'a change run has no reproduction to rerun');
  assert.match(fin, /\| Check \| Command \| Status \| Result \| vs baseline \| At \|/);
  assert.match(fin, new RegExp(`\\| Spec src/cart/cart\\.test\\.ts \\| runner src/cart/cart\\.test\\.ts \\| pass \\| 1/1 green at HEAD \\| n/a \\| ${H12} \\|`));
  assert.match(fin, new RegExp(`\\| Spec e2e/orders\\.spec\\.ts \\| browser-run e2e/orders\\.spec\\.ts \\| pass \\| 1/1 green at HEAD \\| n/a \\| ${H12} \\|`));
  assert.match(fin, new RegExp(`\\| Touched-flow e2e \\| browser-run \\| pass \\| 2 of 2 specs green at HEAD \\| n/a \\| ${H12} \\|`));
  assert.match(fin, new RegExp(`\\| Lint \\| [^|]+ \\| pass \\| exit 0 \\| none \\| ${H12} \\|`));
  assert.equal(calls.filter((c) => c.cmd.startsWith('browser-run')).length, 2, 'one run per spec by default');
  assert.deepEqual(blockProblems(fin, { mode: 'change' }), [], 'no suite needed (plan 096 T-B1); it still runs on request');
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.match(finalOf(f.run), new RegExp(`\\| Full suite \\| runner --all \\| pass \\| at ${H12}: exit 0 \\| none \\| ${H12} \\|`));
  assert.deepEqual(blockProblems(finalOf(f.run), { mode: 'change' }), []);
  // Plan 079 slice 3 (B3): this run listed specs, so it recorded a batch, and only a final batch is the proof.
  assert.match(headProblems(f.run, finalOf(f.run), { headOf: atHead }).join('\n'), /no final batch is recorded for fe: run `verify.mjs checks --final`/);
});

test('checks (change mode): no touched-flow spec listed, or an unbound e2e runner, fails the touched-flow row unless the binding is kind: none', T, () => {
  const none = changeFixture({ specs: [TEST] });
  changeChecks(none, fakeExec().exec);
  verifySuite({ run: none.run, repo: 'fe', project: none.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.match(blockProblems(finalOf(none.run), { mode: 'change' }).join('\n'), /Touched-flow e2e \(fe\) was not run: no touched-flow spec listed: pass --e2e <list>/);
  // Plan 098 W7: a spec listed for a runner that is not bound is a malformed call, refused before any check runs.
  const unbound = changeFixture({ project: PROJECT, e2e: ['e2e/orders.spec.ts'] });
  const ux = fakeExec();
  const ur = changeChecks(unbound, ux.exec);
  assert.match(ur.problems.join('\n'), /Spec e2e\/orders\.spec\.ts: its runner is not bound \(no e2e bound\)/);
  assert.equal(ranTools(ux.calls).length, 0, 'nothing ran');
  assert.equal(fs.existsSync(path.join(unbound.run, 'evidence', 'final.md')), false, 'no record written');
  // No spec listed: the unbound runner is the touched-flow row's not run, as before.
  const bare = changeFixture({ project: PROJECT });
  const r = changeChecks(bare, fakeExec().exec);
  assert.match(r.notes.join('\n'), /Touched-flow e2e: not run: no e2e bound/);
  assert.match(blockProblems(finalOf(bare.run), { mode: 'change' }).join('\n'), /Touched-flow e2e \(fe\) was not run: no e2e bound/);
  const off = changeFixture({ project: PROJECT.replace('  full_suite: "runner --all"\n', '  full_suite: "runner --all"\n  e2e: { kind: none }\n') });
  changeChecks(off, fakeExec().exec);
  verifySuite({ run: off.run, repo: 'fe', project: off.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.deepEqual(blockProblems(finalOf(off.run), { mode: 'change' }), [], 'the project chose no e2e');
});

test('checks (change mode): a spec short of N of N fails its row and the touched-flow row; --e2e-cmd runs a kit spec outside the tree', T, () => {
  const f = changeFixture({ e2e: ['e2e/orders.spec.ts'] });
  let n = 0;
  const r = changeChecks(f, fakeExec({ 'browser-run': () => ({ code: ++n === 2 ? 1 : 0, out: '' }) }).exec, { specRuns: 3 });
  assert.match(r.problems.join('\n'), /Spec e2e\/orders\.spec\.ts: 2\/3 green at HEAD/);
  assert.match(finalOf(f.run), /\| Touched-flow e2e \| browser-run \| fail \| 0 of 1 specs green at HEAD/);
  const kit = changeFixture({ e2e: ['/kits/web/specs/tickets/K-1/orders.spec.ts'] });
  const { exec, calls } = fakeExec({ 'kit-run': { code: 0, out: '' } });
  assert.deepEqual(changeChecks(kit, exec, { e2eCmd: 'kit-run <path>' }).problems, []);
  assert.ok(calls.some((c) => c.cmd === 'kit-run /kits/web/specs/tickets/K-1/orders.spec.ts'), calls.map((c) => c.cmd).join(' | '));
});

// Plan 076 final review F5: a fixed command (a smoke suite) exits 0 without running the listed spec; it stamps nothing.
test('checks (change mode): a spec command that does not take the spec\'s path fails the spec row instead of stamping it green', T, () => {
  const f = changeFixture({ e2e: ['e2e/orders.parity.spec.ts'] });
  const { exec, calls } = fakeExec({ 'npm run e2e:smoke': { code: 0, out: '' } });
  const r = changeChecks(f, exec, { e2eCmd: 'npm run e2e:smoke' });
  assert.match(r.problems.join('\n'), /Spec e2e\/orders\.parity\.spec\.ts: the command does not take the spec's path \(<path>\)/);
  // Plan 098 W7: the call is refused before any check runs, so no record is written at all.
  const fin = path.join(f.run, 'evidence', 'final.md');
  assert.equal(fs.existsSync(fin), false, 'no record written');
  assert.equal(calls.filter((c) => c.cmd.startsWith('npm run e2e:smoke')).length, 0, 'nothing runs');
});

// Recheck of F5: a runner told to pass when it finds no test exits 0 on a path that does not exist.
test('checks (change mode): a listed spec missing from the tree fails its row without running', T, () => {
  const f = changeFixture({ e2e: ['e2e/orders.spec.ts'] });
  fs.rmSync(path.join(f.tree, 'e2e', 'orders.spec.ts'));
  const { exec, calls } = fakeExec({ 'browser-run': { code: 0, out: '' } });
  assert.match(changeChecks(f, exec).problems.join('\n'), /Spec e2e\/orders\.spec\.ts: not found in the tree at HEAD/);
  assert.equal(calls.filter((c) => c.cmd.startsWith('browser-run e2e/orders')).length, 0);
});

test('checks (bug mode): the block keeps its rows, now with the At column; blockProblems defaults to the bug rows', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const fin = finalOf(f.run);
  assert.match(fin, new RegExp(`\\| Regression test \\| [^|]+ \\| pass \\| [^|]+ \\| n/a \\| ${H12} \\|`));
  assert.doesNotMatch(fin, /Touched-flow e2e/);
  assert.match(blockProblems(fin.replace(/\| Regression test \|[^\n]*\n/, ''), {}).join('\n'), /Regression test \(fe\) has no row/);
  assert.match(blockProblems(fin, { mode: 'change' }).join('\n'), /Touched-flow e2e \(fe\) has no row/);
});

test('blockProblems: a passing row stamped at another SHA than its block is stale', T, () => {
  const text = [`<!-- verify:begin repo=fe head=${H12} -->`, '| Check | Command | Status | Result | vs baseline | At |', '|---|---|---|---|---|---|',
    `| Related tests | runner | pass | exit 0 | none | ${H12} |`, `| Module tests | runner src | pass | exit 0 | none | ${H12} |`, '| Type check | tsc | pass | exit 0 | none | cccccccccccc |', `| Lint | l | pass | exit 0 | none | ${H12} |`,
    `| Build | none | not run: no build_cmd bound |  |  | ${H12} |`, `| Touched-flow e2e | e | pass | 1 of 1 specs green at HEAD | n/a | ${H12} |`,
    `| Full suite | runner --all | pass | at ${H12}: exit 0 | none | ${H12} |`, '<!-- verify:end -->'].join('\n');
  assert.deepEqual(blockProblems(text, { mode: 'change' }), [`final.md: Type check (fe) ran at cccccccccccc, the block is at ${H12}: rerun \`verify.mjs checks\``]);
});

// Plan 079 slice 3: the listed specs run as batches (B1 to B3 of shared/qa.md), never along the way. Decision 3: a spec counts
// green once, in the final batch; one that failed and then passed with no change is recorded as flaky.
const BSPECS = ['e2e/a.spec.ts', 'e2e/b.spec.ts', 'e2e/c.spec.ts'];
/** The e2e runner's answer by spec: the named specs fail, every other passes. */
const e2eFails = (...bad) => (cmd) => {
  const s = bad.find((b) => cmd.includes(b));
  return s ? { code: 1, out: `  1) [chromium] › ${s}:3:1 › case\n  1 failed\n` } : { code: 0, out: '1 passed\n' };
};
const batchFx = (extra = {}) => changeFixture({ e2e: BSPECS, ...extra });
const rerun = (f, exec, extra = {}) => verifyChecks({ run: f.run, repo: 'fe', project: f.projectFile, exec, outDir: tmp(), onlyFailed: true, ...extra });
const runsOf = (fx, spec) => fx.calls.filter((c) => c.cmd.startsWith('browser-run') && c.cmd.includes(spec));

test('batch: each listed spec runs once and every failure is reported, not the first; the batch is recorded per spec', T, () => {
  const f = batchFx();
  const fx = fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts', 'e2e/c.spec.ts') });
  const r = changeChecks(f, fx.exec);
  for (const s of BSPECS) assert.equal(runsOf(fx, s).length, 1, `${s} runs once`);
  const said = r.problems.join('\n');
  assert.match(said, /Spec e2e\/b\.spec\.ts: 0\/1 green at HEAD/);
  assert.match(said, /Spec e2e\/c\.spec\.ts: 0\/1 green at HEAD/);
  const [rec] = readBatches(f.run, 'fe');
  assert.deepEqual(Object.fromEntries(Object.entries(rec.specs).map(([p, s]) => [p, s.status])), { 'e2e/a.spec.ts': 'pass', 'e2e/b.spec.ts': 'fail', 'e2e/c.spec.ts': 'fail' });
  assert.equal(rec.kind, 'batch');
  assert.equal(rec.green, false);
  assert.doesNotMatch(finalOf(f.run), /Proof batch/, 'a plain batch has no row: only the final batch does');
});

test('--only-failed: reruns the specs that failed in the last batch, through the runner they failed in, and rewrites no row', T, () => {
  const f = changeFixture({ specs: [TEST], e2e: BSPECS });
  changeChecks(f, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts'), [`runner ${TEST}`]: { code: 1, out: 'FAIL\n' } }).exec);
  const before = finalOf(f.run);
  const fx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  const r = rerun(f, fx.exec);
  assert.equal(runsOf(fx, 'e2e/b.spec.ts').length, 1, 'the failed e2e spec reruns');
  assert.equal(runsOf(fx, 'e2e/a.spec.ts').length + runsOf(fx, 'e2e/c.spec.ts').length, 0, 'the green ones do not');
  assert.ok(fx.calls.some((c) => c.cmd === `runner ${TEST}`), 'the failed criterion spec reruns through test_cmd');
  assert.match(r.notes.join('\n'), /no kit area with code paths .*only the failed or listed specs run/);
  assert.deepEqual(r.problems, []);
  assert.equal(finalOf(f.run), before, 'a rerun changes no row of final.md');
  const recs = readBatches(f.run, 'fe');
  assert.equal(recs.length, 2);
  assert.equal(recs[1].kind, 'only-failed');
  assert.deepEqual(Object.keys(recs[1].specs).sort(), ['e2e/b.spec.ts', TEST]);
  // Nothing failed any more: nothing to rerun.
  const none = fakeExec();
  const again = rerun(f, none.exec);
  assert.equal(none.calls.filter((c) => c.cmd.startsWith('browser-run')).length, 0);
  assert.match(again.notes.join('\n'), /nothing to rerun/);
});

test('--only-failed: with nothing recorded it asks for a batch first', T, () => {
  const f = batchFx();
  assert.match(rerun(f, fakeExec().exec).problems.join('\n'), /no batch is recorded yet/);
});

/** A kit with areas: one with code paths and regression specs, one with other code paths, one with no code path. */
function kitFixture() {
  const kit = tmp();
  put(kit, 'areas/jobs.md', '# Jobs\n\n## Routes\n- /jobs\n\n## Code paths\n- `src/jobs/**`\n- src/shared/job-*.ts\n\n## Regression specs\n- `specs/regression/jobs/job-drawer.spec.ts` the drawer opens\n- specs/regression/jobs/list.spec.ts\n\n## Traps\n- specs/not-a-spec.ts\n');
  put(kit, 'areas/menu.md', '# Menu\n\n## Code paths\n- src/menu/*.ts\n\n## Regression specs\n- specs/regression/menu/menu.spec.ts\n');
  put(kit, 'areas/notes.md', '# Notes\n\n## Regression specs\n- specs/regression/notes.spec.ts\n');
  put(kit, 'areas/deep.md', '# Deep\n\n### Code paths\n- src/deep/**\n\n## Regression specs\n- specs/deep.spec.ts\n');
  return kit;
}

test('areas: the kit area files give level-2 Code paths and Regression specs; a diff reaches an area by its globs, and unclaimed paths are named', T, () => {
  const kit = kitFixture();
  const areas = readAreas(kit);
  assert.deepEqual(areas.map((a) => a.tag), ['jobs', 'menu'], 'no code path under a level-2 heading: the area cannot be reached');
  assert.deepEqual(areas[0].code, ['src/jobs/**', 'src/shared/job-*.ts']);
  assert.deepEqual(areas[0].specs, ['specs/regression/jobs/job-drawer.spec.ts', 'specs/regression/jobs/list.spec.ts'], 'the Traps section is not a spec list');
  const { reached, unmapped } = areasReached(areas, ['src/jobs/deep/row.ts', 'src/shared/job-card.ts', 'src/menu/sub/x.ts', 'README.md']);
  assert.deepEqual(reached.map((a) => a.tag), ['jobs'], '`src/menu/*.ts` stays in its folder; `**` crosses folders');
  assert.deepEqual(unmapped, ['src/menu/sub/x.ts', 'README.md']);
  assert.deepEqual(readAreas(path.join(kit, 'none')), []);
  assert.deepEqual(readAreas(undefined), []);
});

test('--only-failed: also reruns the regression specs of the areas a given diff reaches (a kit spec, through the kit\'s command)', T, () => {
  const f = batchFx();
  const kit = kitWithSpecs();
  changeChecks(f, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
  const changes = put(f.root, 'changed.txt', 'src/jobs/row.ts\nsrc/other/x.ts\n');
  const fx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, 'scripts/run.mjs': KITPASS });
  const r = rerun(f, fx.exec, { kit, changed: changes });
  const ran = fx.calls.filter((c) => c.cmd.startsWith('browser-run') || c.cmd.startsWith('node scripts/run.mjs')).map((c) => c.cmd);
  // Plan 098 D5 (W1): the kit's runner takes both area specs in one start.
  assert.deepEqual(ran, ['browser-run e2e/b.spec.ts', 'node scripts/run.mjs specs/regression/jobs/job-drawer.spec.ts specs/regression/jobs/list.spec.ts']);
  assert.match(r.notes.join('\n'), /areas reached by the diff: jobs; unmapped: src\/other\/x\.ts/);
  // The same through a diff base: git names the changed files.
  const g = batchFx();
  changeChecks(g, fakeExec({ 'browser-run': e2eFails('e2e/a.spec.ts') }).exec);
  const gx = fakeExec({ diff: ['src/menu/menu.ts'], 'browser-run': { code: 0, out: '' }, 'scripts/run.mjs': KITPASS });
  rerun(g, gx.exec, { kit, diffBase: 'origin/main' });
  assert.ok(gx.calls.some((c) => c.cmd === 'git diff --name-only origin/main HEAD'));
  assert.ok(gx.calls.some((c) => c.cmd === 'node scripts/run.mjs specs/regression/menu/menu.spec.ts'));
  // A kit without a diff adds no area, and says so.
  const h = batchFx();
  changeChecks(h, fakeExec({ 'browser-run': e2eFails('e2e/a.spec.ts') }).exec);
  const hx = fakeExec({ 'browser-run': { code: 0, out: '' } });
  const hr = rerun(h, hx.exec, { kit });
  assert.equal(hx.calls.filter((c) => c.cmd.startsWith('browser-run')).length, 1);
  assert.match(hr.notes.join('\n'), /no diff given/);
});

test('--final: every listed spec, the touched areas\' regression specs and the suite run once, and the final batch is recorded', T, () => {
  const f = batchFx();
  const kit = kitWithSpecs();
  put(f.tree, 'src/jobs/row.ts', 'export const r = 1;\n');
  const fx = fakeExec({ diff: ['src/jobs/row.ts'], 'browser-run': { code: 0, out: '1 passed\n' }, 'scripts/run.mjs': KITPASS });
  const r = changeChecks(f, fx.exec, { final: true, full: true, kit });
  assert.deepEqual(r.problems, []);
  const ran = fx.calls.filter((c) => c.cmd.startsWith('browser-run')).map((c) => c.cmd.replace(/^browser-run /, ''));
  assert.equal(ran.length, 3, 'the 3 listed specs, each once, in the tree');
  assert.equal(fx.calls.filter((c) => c.cmd.startsWith('node scripts/run.mjs')).length, 1, 'the 2 regression specs of the touched area, once each, in the kit, in one runner start (plan 098 D5)');
  assert.match(fx.calls.find((c) => c.cmd.startsWith('node scripts/run.mjs')).cmd, /job-drawer\.spec\.ts specs\/regression\/jobs\/list\.spec\.ts$/);
  assert.equal(fx.calls.filter((c) => c.cmd === 'runner --all').length, 1, 'the suite runs once');
  const fin = finalBatch(f.run, 'fe', HEAD);
  assert.equal(fin.ok, true);
  assert.equal(fin.record.kind, 'final');
  assert.deepEqual(fin.record.suite, { status: 'pass' });
  assert.match(finalOf(f.run), new RegExp(`\\| Proof batch \\| [^|]* \\| pass \\| final batch fe-batch-1 at ${H12}: 5 specs, 0 failing; suite pass \\| n/a \\| ${H12} \\|`));
  assert.deepEqual(blockProblems(finalOf(f.run), { mode: 'change' }), []);
  assert.deepEqual(headProblems(f.run, finalOf(f.run), { headOf: atHead }), []);
});

test('--final: a red spec or a red suite makes the final batch uncitable, and both are reported', T, () => {
  const f = batchFx();
  const r = changeChecks(f, fakeExec({ 'browser-run': e2eFails('e2e/a.spec.ts', 'e2e/b.spec.ts'), 'runner --all': { code: 1, out: 'FAIL src/new.test.ts > boom\n' } }).exec, { final: true, full: true });
  const said = r.problems.join('\n');
  assert.match(said, /Spec e2e\/a\.spec\.ts: 0\/1/);
  assert.match(said, /Spec e2e\/b\.spec\.ts: 0\/1/);
  assert.match(said, /Full suite: new: src\/new\.test\.ts/);
  const fin = finalBatch(f.run, 'fe', HEAD);
  assert.equal(fin.ok, false);
  assert.match(fin.reason, /is red: e2e\/a\.spec\.ts; e2e\/b\.spec\.ts; the full suite/);
  assert.match(blockProblems(finalOf(f.run), { mode: 'change' }).join('\n'), /Proof batch \(fe\) failed/);
});

test('the AC matrix cites only a final batch at the shipping HEAD: not a plain batch, not a rerun, not another HEAD', T, () => {
  const f = batchFx();
  assert.match(finalBatch(f.run, 'fe', HEAD).reason, /no final batch is recorded/);
  changeChecks(f, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
  assert.equal(readBatches(f.run, 'fe')[0].kind, 'batch');
  assert.match(finalBatch(f.run, 'fe', HEAD).reason, /no final batch is recorded/, 'a green plain batch is no proof');
  rerun(f, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
  assert.equal(finalBatch(f.run, 'fe', HEAD).ok, false, 'a rerun is no proof either');
  assert.match(headProblems(f.run, finalOf(f.run), { headOf: atHead }).join('\n'), /no final batch is recorded/, 'G4 asks for the final batch once batches are recorded');
  changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, ...DIRTY }).exec, { final: true });
  assert.equal(finalBatch(f.run, 'fe', HEAD).ok, false, 'a final batch on a tree with uncommitted changes is refused (R-TEST-03: no loosening)');
  const fixed = `cccccccccccc${'3'.repeat(28)}`;
  changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, head: fixed, tree: 'TREE2' }).exec, { final: true });
  assert.equal(finalBatch(f.run, 'fe', fixed).ok, true, 'a clean final batch at the committed fix passes');
  const later = `dddddddddddd${'4'.repeat(28)}`;
  assert.match(finalBatch(f.run, 'fe', later).reason, /ran at cccccccccccc, HEAD is dddddddddddd/);
  // G4's head check also reads the record at the tree's real HEAD: a record with no final batch at it fails the Proof batch row.
  const rows = readBatches(f.run, 'fe').filter((r) => r.kind !== 'final');
  fs.writeFileSync(path.join(f.run, 'evidence', 'proof-batches.jsonl'), `${rows.map((r) => JSON.stringify(r)).join('\n')}\n`);
  assert.match(headProblems(f.run, finalOf(f.run), { headOf: () => fixed }).join('\n'), /no final batch is recorded/);
});

test('flaky: a spec that failed, then passed with no change between (same commit, tree and content), is recorded as flaky and never retried by the tool', T, () => {
  const f = batchFx();
  const first = fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') });
  changeChecks(f, first.exec);
  assert.equal(runsOf(first, 'e2e/b.spec.ts').length, 1, 'a failing spec is not retried');
  const r = rerun(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec);
  assert.deepEqual(readBatches(f.run, 'fe')[1].flaky, ['e2e/b.spec.ts']);
  assert.match(r.notes.join('\n'), /flaky: e2e\/b\.spec\.ts failed in fe-batch-1 and passed in fe-batch-2 with no change/);
});

test('infra: a failed run that names no test and counts none ran no spec (a launch, quoting or path error): it is no flake when the same tree then passes', T, () => {
  // the 2026-12-10 bug run and the 2026-12-08 feature run: the e2e command lost its <path>, the batch "failed", the rerun passed, and the batch was flagged flaky.
  const f = batchFx();
  const first = fakeExec({ 'browser-run': (cmd) => (cmd.includes('e2e/b.spec.ts') ? { code: 1, out: "error: unknown option '--grep'\n" } : { code: 0, out: '1 passed\n' }) });
  const r1 = changeChecks(f, first.exec);
  const [b1] = readBatches(f.run, 'fe');
  assert.equal(b1.specs['e2e/b.spec.ts'].status, 'fail', 'the batch still did not prove the spec');
  assert.equal(b1.specs['e2e/b.spec.ts'].infra, true);
  assert.match(r1.notes.join('\n'), /infra: e2e\/b\.spec\.ts: the command ran no test/);
  rerun(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec);
  assert.deepEqual(readBatches(f.run, 'fe')[1].flaky, [], 'a launch error is not a flake');
  // A spec that really failed (its output names a test) and then passes stays a flake.
  const g = batchFx();
  changeChecks(g, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
  assert.notEqual(readBatches(g.run, 'fe')[0].specs['e2e/b.spec.ts'].infra, true);
});

test('flaky is never claimed when anything changed: another commit, another tree state or another spec content', T, () => {
  const attempt = (change) => {
    const f = batchFx();
    changeChecks(f, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
    const x = change(f);
    rerun(f, fakeExec({ 'browser-run': { code: 0, out: '' }, ...x }).exec);
    return readBatches(f.run, 'fe')[1].flaky;
  };
  assert.deepEqual(attempt(() => ({ head: `cccccccccccc${'3'.repeat(28)}`, tree: 'TREE2' })), [], 'another tree (a fix): not a flake');
  assert.deepEqual(attempt(() => ({ status: ' M src/cart/cart.ts\n' })), [], 'another tree state');
  assert.deepEqual(attempt(() => ({ wdiff: '+changed line\n' })), [], 'another diff under the same status');
  assert.deepEqual(attempt((f) => { put(f.tree, 'e2e/b.spec.ts', '// edited\n'); return {}; }), [], 'another spec content');
  assert.deepEqual(attempt(() => ({})), ['e2e/b.spec.ts'], 'nothing changed: flaky');
});

test('--final waits for the suite while a process of the run is up, and `suite` completes the batch', T, () => {
  const f = batchFx();
  fs.appendFileSync(path.join(f.run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-12-07T10:30:00Z', kind: 'process', command: 'npm run dev', event: 'started', pid: 41 })}\n`);
  const r = changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec, { final: true, full: true });
  assert.deepEqual(r.problems, [], 'the specs ran and passed');
  assert.match(r.notes.join('\n'), /final batch waits for the full suite: pid 41/);
  assert.match(finalBatch(f.run, 'fe', HEAD).reason, /waits for the full suite/);
  assert.match(blockProblems(finalOf(f.run), { mode: 'change' }).join('\n'), /Proof batch \(fe\) is pending/);
  fs.appendFileSync(path.join(f.run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-12-07T11:00:00Z', kind: 'process', command: 'npm run dev', event: 'stopped', pid: 41 })}\n`);
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.equal(finalBatch(f.run, 'fe', HEAD).ok, true);
  assert.equal(readBatches(f.run, 'fe').length, 1, 'one batch, completed');
  assert.match(finalOf(f.run), /\| Proof batch \| [^|]* \| pass \| final batch fe-batch-1 at \w+: 3 specs, 0 failing; suite pass \|/);
});

test('--final again at the exact state of a final batch that is green and only waits for the suite runs no spec again; any change runs them', T, () => {
  // the 2026-12-08 feature run: fe-batch-4 and fe-batch-5 were the same 15 green specs at one HEAD, the second one only because the suite was pending.
  const f = batchFx();
  fs.appendFileSync(path.join(f.run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-12-07T10:30:00Z', kind: 'process', command: 'npm run dev', event: 'started', pid: 41 })}\n`);
  const first = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  changeChecks(f, first.exec, { final: true, full: true });
  assert.equal(readBatches(f.run, 'fe').length, 1);
  const again = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  const r = changeChecks(f, again.exec, { final: true, full: true });
  assert.equal(again.calls.filter((x) => x.cmd.startsWith('browser-run')).length, 0, 'no spec ran again');
  assert.equal(readBatches(f.run, 'fe').length, 1, 'no second batch');
  assert.match(r.notes.join('\n'), /fe-batch-1 already holds every spec green at this exact state: not run again; stop the stack, then run `verify\.mjs suite`/);
  // The tree moved: the specs run again, as before.
  const moved = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, tree: 'TREE2' });
  changeChecks(f, moved.exec, { final: true, full: true });
  assert.equal(moved.calls.filter((x) => x.cmd.startsWith('browser-run')).length, 3);
  // A spec edited since: it runs again.
  const g = batchFx();
  fs.appendFileSync(path.join(g.run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-12-07T10:30:00Z', kind: 'process', command: 'npm run dev', event: 'started', pid: 41 })}\n`);
  changeChecks(g, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec, { final: true, full: true });
  put(g.tree, 'e2e/b.spec.ts', '// edited\n');
  const edited = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  changeChecks(g, edited.exec, { final: true, full: true });
  // Plan 098 D1 supersedes plan 079 B3 (owner, 2026-12-16): the edited spec runs; the two unchanged ones stand at this state.
  assert.deepEqual(edited.calls.filter((x) => x.cmd.startsWith('browser-run')).map((x) => x.cmd), ['browser-run e2e/b.spec.ts']);
  assert.deepEqual(readBatches(g.run, 'fe').at(-1).reused.map((x) => x.spec), ['e2e/a.spec.ts', 'e2e/c.spec.ts']);
});

// Review of plan 082 (round 1): the hold stands only on equality, and "infra" only on positive evidence of a launch error.
const holdFx = () => {
  const f = batchFx();
  fs.appendFileSync(path.join(f.run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-12-07T10:30:00Z', kind: 'process', command: 'npm run dev', event: 'started', pid: 41 })}\n`);
  changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec, { final: true, full: true });
  return f;
};
const specRunsOf = (fx) => fx.calls.filter((x) => x.cmd.startsWith('browser-run')).length;
const finalAgain = (f, extra = {}, answers = {}) => { const fx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, ...answers }); changeChecks(f, fx.exec, { final: true, full: true, ...extra }); return fx; };

test('review C1: a batch recorded after the held final batch (a flake seen since) stops the hold: the final batch runs and carries the flaky flag', T, () => {
  const f = holdFx();
  // A later batch at the same state that saw `a` fail and then pass (written as the tool writes it).
  const [held] = readBatches(f.run, 'fe');
  fs.appendFileSync(path.join(f.run, 'evidence', 'proof-batches.jsonl'), `${JSON.stringify({ ...held, id: 'fe-batch-2', kind: 'only-failed', suite: undefined, green: false, flaky: ['e2e/a.spec.ts'] })}\n`);
  assert.deepEqual(readBatches(f.run, 'fe').at(-1).flaky, ['e2e/a.spec.ts'], 'the later batch saw a flake at this tree');
  // Plan 098 D1 supersedes plan 079 B3 (owner, 2026-12-16): not held, so a new final batch is recorded; the flaky spec runs, the
  // two specs green at this state stand.
  assert.equal(specRunsOf(finalAgain(f)), 1, 'not held: the final batch runs again, the flaky spec in it');
  assert.equal(readBatches(f.run, 'fe').at(-1).kind, 'final');
  assert.deepEqual(readBatches(f.run, 'fe').at(-1).flaky, ['e2e/a.spec.ts'], 'and carries the flake');
});

test('review H2 and M1: the hold needs the same commit (a squash or amend keeps the tree) and the same inputs (more runs per spec, another command or url)', T, () => {
  const f = holdFx();
  assert.equal(specRunsOf(finalAgain(f, {}, { head: `dddddddddddd${'4'.repeat(28)}` })), 3, 'another commit, same tree: runs');
  const g = holdFx();
  assert.equal(specRunsOf(finalAgain(g, { specRuns: 3 })), 9, '--spec-runs 3 asks for more than the held batch did');
  const h = holdFx();
  assert.equal(specRunsOf(finalAgain(h, { e2eCmd: 'browser-run2 <path>' })) >= 0, true);
  const k = holdFx();
  assert.equal(specRunsOf(finalAgain(k)), 0, 'nothing differs: held');
});

test('review H2/M1: a failed row of the block (lint, type check, build) at this commit stops the hold', T, () => {
  const f = holdFx();
  const text = finalOf(f.run).replace(/(\| Lint \| [^|]* \| )pass( \|)/, '$1fail$2');
  assert.notEqual(text, finalOf(f.run), 'the fixture has a Lint row to fail');
  fs.writeFileSync(path.join(f.run, 'evidence', 'final.md'), text);
  // Plan 098 D1 supersedes plan 079 B3 (owner, 2026-12-16): the hold stops (a second final batch is recorded and the Lint row
  // runs again), while the specs green at this exact state stand, each named.
  const fx = finalAgain(f);
  assert.equal(readBatches(f.run, 'fe').length, 2, 'the hold stopped: a new final batch');
  assert.ok(fx.calls.some((x) => x.cmd.startsWith('linter')), 'the failed row runs again');
  assert.equal(specRunsOf(fx), 0);
  assert.equal(readBatches(f.run, 'fe').at(-1).reused.length, 3);
});

test('review C2: a run that timed out or was interrupted is a failure of the spec, never infra; infra needs a launch-error message or a zero total', T, () => {
  const ranOut = (out) => {
    const f = batchFx();
    changeChecks(f, fakeExec({ 'browser-run': (cmd) => (cmd.includes('e2e/b.spec.ts') ? { code: 1, out } : { code: 0, out: '1 passed\n' }) }).exec);
    return readBatches(f.run, 'fe')[0].specs['e2e/b.spec.ts'].infra === true;
  };
  assert.equal(ranOut('timedOut specs/regression/cart.spec.ts adds an item: Test timeout of 30000ms exceeded.\n1 timedOut\n'), false);
  assert.equal(ranOut('interrupted specs/cart.spec.ts\n1 interrupted\n'), false);
  // A launch word inside the error text of a test that did run (the kit's status lines) is still a failure of the spec.
  assert.equal(ranOut("timedOut specs/regression/cart.spec.ts adds an item: Error: ENOENT: no such file or directory, open 'C:/k/fixtures/cart.json'\n1 timedOut\n"), false);
  assert.equal(ranOut("failed  3.2s  [specs] adds an item  Error: Cannot find module 'x'\ntotal 1: passed 0, failed 1, skipped 0, flaky 0\n"), false);
  assert.equal(ranOut(''), false, 'no output says nothing: not infra');
  assert.equal(ranOut('Error: No tests found\n'), true);
  assert.equal(ranOut("error: unknown option '--grep'\n"), true);
  assert.equal(ranOut("'run-kit' is not recognized as an internal or external command\n"), true);
  assert.equal(ranOut('total 0: passed 0, failed 0, skipped 0, flaky 0\n'), true);
});

test('review H1: a short path that is a real file of the checkout is its own test, not the project-relative form of a long one', T, () => {
  const f = fixture();
  put(f.tree, 'src/app/app.component.spec.ts', 'x\n');
  const out = 'FAIL src/app/app.component.spec.ts\n  ● AppComponent › should create\nFAIL projects/lib/src/app/app.component.spec.ts\n  ● AppComponent › should create\n';
  assert.equal(testIds(out, f.tree).length, 2, 'both files exist (the first at the checkout root): two failures');
  assert.equal(testIds(out, path.join(f.root, 'nowhere')).length, 1, 'no such file at the checkout: the project-relative form of the long one');
});

test('review M2: `suite record` reads the exit from the stamped output and refuses a different --exit', T, () => {
  const f = fixture({ ledger: [BASELINE(['src/old.test.ts'])] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const outDir = tmp();
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec({ 'runner --all': { code: 1, out: 'FAIL src/old.test.ts\n' } }).exec, outDir });
  const raw = path.join(outDir, 'full-suite-fe.txt');
  assert.throws(() => verifySuiteRecord({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, output: raw, exit: 0 }), /says exit 1.*--exit 0/);
  assert.deepEqual(verifySuiteRecord({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, output: raw, exit: 1 }).problems, []);
});

test('review M4: lint_files names what it left out and an invalid pattern is a not-run row, not a crash', T, () => {
  const project = PROJECT.replace('  lint_cmd: "linter <files>"\n', '  lint_cmd: "linter <files>"\n  lint_files: "\\\\.(ts)$"\n');
  const f = fixture({ ledger: [BASELINE()], project });
  put(f.tree, 'src/cart/cart.scss', 'x\n');
  const r = checks(f, fakeExec({ ...RED_AT_BASE, diff: ['src/cart/cart.ts', 'src/cart/cart.scss'] }).exec);
  assert.ok(r.notes.some((n) => /Lint: lint_files left out 1 changed file\(s\): src\/cart\/cart\.scss/.test(n)), r.notes.join('|'));
  assert.ok(r.rows.some((l) => /\| Lint \|/.test(l) && /lint_files left out 1/.test(l)), 'the row in final.md says it too');
  const bad = fixture({ ledger: [BASELINE()], project: PROJECT.replace('  lint_cmd: "linter <files>"\n', '  lint_cmd: "linter <files>"\n  lint_files: "(["\n') });
  const rb = checks(bad, fakeExec(RED_AT_BASE).exec);
  assert.ok(rb.rows.some((l) => /\| Lint \|/.test(l) && /not run: lint_files is not a valid pattern/.test(l)));
});

test('records of old runs still read: no batch flag means no batch file and no Proof batch row, and a rewrite keeps the row of a run that has one', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.equal(fs.existsSync(path.join(f.run, 'evidence', 'proof-batches.jsonl')), false);
  assert.doesNotMatch(finalOf(f.run), /Proof batch/);
  assert.deepEqual(blockProblems(finalOf(f.run)), []);
  assert.deepEqual(headProblems(f.run, finalOf(f.run), { headOf: atHead }), [], 'no batch row: no final batch is asked for');
  assert.deepEqual(readBatches(f.run, 'fe'), []);
  const g = batchFx();
  changeChecks(g, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec, { final: true });
  changeChecks(g, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, ...DIRTY }).exec);
  assert.match(finalOf(g.run), /\| Proof batch \|/, 'the row stays through a rewrite');
});

test('CLI: the usage names the batch flags and cite', T, () => {
  const bare = spawnSync(process.execPath, [SCRIPT, 'cite'], { encoding: 'utf8', timeout: 10000 });
  assert.equal(bare.status, 2);
  assert.match(bare.stderr, /usage: verify\.mjs/);
  assert.match(bare.stderr, /--only-failed/);
  assert.match(bare.stderr, /--final/);
  assert.match(bare.stderr, /cite <run>/);
});

test('G4: a run that recorded one plain batch and then the suite fails until its final batch runs; a run with no batch record reads as before', T, () => {
  const f = batchFx();
  changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec);
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.deepEqual(blockProblems(finalOf(f.run), { mode: 'change' }), [], 'every row is green at the block HEAD');
  const said = headProblems(f.run, finalOf(f.run), { headOf: atHead }).join('\n');
  assert.match(said, /no final batch is recorded for fe: run `verify.mjs checks --final`/, 'one plain batch plus the suite is not the proof');
  assert.ok(proofCheck(f.run, { headOf: atHead }).parts.block.some((p) => /checks --final/.test(p)), 'the proof check reads it');
  changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec, { final: true });
  assert.deepEqual(headProblems(f.run, finalOf(f.run), { headOf: atHead }), [], 'the final batch at HEAD closes it');
  // No batch record (a run of before this change, or one that listed no spec): read as always.
  const old = fixture({ ledger: [BASELINE()] });
  checks(old, fakeExec(RED_AT_BASE).exec);
  verifySuite({ run: old.run, repo: 'fe', project: old.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.equal(fs.existsSync(path.join(old.run, 'evidence', 'proof-batches.jsonl')), false);
  assert.deepEqual(headProblems(old.run, finalOf(old.run), { headOf: atHead }), []);
});

// Plan 079 slice 3, review round 1.
/** A kit whose areas list real spec files, so a kit spec exists where the kit's own runner looks for it. */
function kitWithSpecs() {
  const kit = kitFixture();
  for (const s of ['specs/regression/jobs/job-drawer.spec.ts', 'specs/regression/jobs/list.spec.ts', 'specs/regression/menu/menu.spec.ts']) put(kit, s, '// kit spec\n');
  return kit;
}
const KITRUN = 'node scripts/run.mjs';

test('review 1 (1): a flaky spec makes the final batch uncitable, whether it turned green in the final or in a rerun at the same HEAD; a new HEAD clears it', T, () => {
  const f = batchFx();
  changeChecks(f, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
  changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec, { final: true });
  const fin = finalBatch(f.run, 'fe', HEAD);
  assert.deepEqual(fin.record.flaky, ['e2e/b.spec.ts']);
  assert.equal(fin.ok, false, 'a flaky item is not confirmed');
  assert.match(fin.reason, /flaky: e2e\/b\.spec\.ts.*triage.*two fix cycles, ask the owner/);
  const said = headProblems(f.run, finalOf(f.run), { headOf: atHead }).join('\n');
  assert.match(said, /flaky: e2e\/b\.spec\.ts/);
  assert.match(blockProblems(finalOf(f.run), { mode: 'change' }).join('\n'), /Proof batch \(fe\) failed: .*flaky: e2e\/b\.spec\.ts/);
  // It turned green in a rerun at the same HEAD, and the final batch then passes: the final still carries the flaky name.
  const g = batchFx();
  changeChecks(g, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
  rerun(g, fakeExec({ 'browser-run': { code: 0, out: '' } }).exec);
  changeChecks(g, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec, { final: true });
  assert.equal(finalBatch(g.run, 'fe', HEAD).ok, false);
  assert.deepEqual(finalBatch(g.run, 'fe', HEAD).record.flaky, ['e2e/b.spec.ts']);
  // A fix (another commit) makes the old flake history moot.
  const later = `cccccccccccc${'3'.repeat(28)}`;
  changeChecks(g, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, head: later, tree: 'TREE2' }).exec, { final: true });
  assert.equal(finalBatch(g.run, 'fe', later).ok, true);
});

test('review 1 (3): --final without lists takes the specs of the earlier batches, never a green final of no spec', T, () => {
  const f = batchFx();
  changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec);
  const fx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  const r = changeChecks(f, fx.exec, { final: true, e2e: undefined, specs: undefined });
  assert.deepEqual(r.problems, []);
  // Plan 098 D1 supersedes plan 079 B3 (owner, 2026-12-16): each is in the final batch, standing from the green batch at this state.
  for (const s of BSPECS) assert.equal(runsOf(fx, s).length, 0, `${s} stands from fe-batch-1`);
  for (const s of BSPECS) assert.ok(r.notes.some((n) => n.startsWith(`reused Spec ${s}: green in fe-batch-1`)), s);
  const fin = finalBatch(f.run, 'fe', HEAD);
  assert.deepEqual(Object.keys(fin.record.specs).sort(), BSPECS);
  assert.equal(fin.ok, true);
});

test('review 1 (4, 6): kit area specs run through the kit\'s own command in the kit folder, and a relative --kit is resolved', T, () => {
  const f = batchFx();
  const kit = kitWithSpecs();
  put(f.tree, 'src/jobs/row.ts', 'export const r = 1;\n');
  const fx = fakeExec({ diff: ['src/jobs/row.ts'], 'browser-run': { code: 0, out: '1 passed\n' }, 'scripts/run.mjs': KITPASS });
  const r = changeChecks(f, fx.exec, { final: true, kit });
  assert.deepEqual(r.problems, []);
  const kitCalls = fx.calls.filter((c) => c.cmd.startsWith(KITRUN));
  // Plan 098 D5 (W1): both area specs in one runner start of the kit.
  assert.deepEqual(kitCalls.map((c) => c.cmd), [`${KITRUN} specs/regression/jobs/job-drawer.spec.ts specs/regression/jobs/list.spec.ts`]);
  assert.ok(kitCalls.every((c) => path.resolve(c.cwd) === path.resolve(kit)), 'in the kit folder');
  assert.equal(fx.calls.filter((c) => c.cmd.startsWith('browser-run')).length, 3, 'the tree\'s runner runs only the tree\'s specs');
  // --kit-cmd names another kit command.
  const g = batchFx();
  const gx = fakeExec({ diff: ['src/jobs/row.ts'], 'browser-run': { code: 0, out: '' }, 'kit-run': { code: 0, out: '' } });
  put(g.tree, 'src/jobs/row.ts', 'x\n');
  changeChecks(g, gx.exec, { final: true, kit, kitCmd: 'kit-run <path>' });
  assert.ok(gx.calls.some((c) => c.cmd === 'kit-run specs/regression/jobs/list.spec.ts' && path.resolve(c.cwd) === path.resolve(kit)));
  // A relative --kit.
  const h = batchFx();
  put(h.tree, 'src/jobs/row.ts', 'x\n');
  const hx = fakeExec({ diff: ['src/jobs/row.ts'], 'browser-run': { code: 0, out: '' }, 'scripts/run.mjs': KITPASS });
  const here = process.cwd();
  process.chdir(path.dirname(kit));
  try { changeChecks(h, hx.exec, { final: true, kit: path.basename(kit) }); } finally { process.chdir(here); }
  assert.ok(hx.calls.some((c) => c.cmd.startsWith(KITRUN) && path.resolve(c.cwd) === path.resolve(kit)), 'the relative kit became absolute');
  // --only-failed reruns a failed kit spec in the kit too.
  const k = batchFx();
  put(k.tree, 'src/jobs/row.ts', 'x\n');
  changeChecks(k, fakeExec({ diff: ['src/jobs/row.ts'], 'browser-run': { code: 0, out: '' }, 'scripts/run.mjs': { code: 1, out: 'FAIL\n' } }).exec, { final: true, kit });
  const kx = fakeExec({ 'scripts/run.mjs': KITPASS });
  rerun(k, kx.exec, { kit });
  assert.ok(kx.calls.filter((c) => c.cmd.startsWith(KITRUN)).length >= 1 && kx.calls.filter((c) => c.cmd.startsWith(KITRUN)).every((c) => path.resolve(c.cwd) === path.resolve(kit)));
});

test('review 1 (5): a deleted file still reaches its area', T, () => {
  const f = batchFx();
  const kit = kitWithSpecs();
  const fx = fakeExec({ diff: ['src/jobs/gone.ts'], 'browser-run': { code: 0, out: '' }, 'scripts/run.mjs': KITPASS }); // gone.ts is not in the tree
  const r = changeChecks(f, fx.exec, { final: true, kit });
  assert.match(r.notes.join('\n'), /areas reached by the diff: jobs/);
  assert.equal(fx.calls.filter((c) => c.cmd.startsWith(KITRUN)).length, 1, 'both area specs in one runner start (plan 098 D5)');
});

// Plan 098 D1 supersedes plan 079 B3 (owner, 2026-12-16): the final batch no longer reruns a spec green at the same HEAD and
// tracked state; it names each one it lets stand.
test('review 1 (7): --final lets a spec green at the same HEAD and tracked state stand, named (plan 098 D1), and runs the suite once; only a process still up holds the suite back', T, () => {
  const f = batchFx();
  const green = { 'browser-run': { code: 0, out: '1 passed\n' } };
  changeChecks(f, fakeExec(green).exec);
  const fx = fakeExec(green);
  const r = changeChecks(f, fx.exec, { final: true, full: true });
  assert.deepEqual(r.problems, []);
  for (const s of BSPECS) assert.equal(runsOf(fx, s).length, 0, `${s} stands in the final batch`);
  assert.deepEqual(finalBatch(f.run, 'fe', HEAD).record.reused, BSPECS.map((spec) => ({ spec, from: 'fe-batch-1' })));
  assert.equal(fx.calls.filter((c) => c.cmd === 'runner --all').length, 1, 'the suite runs once, inside --final');
  // Any other failure of the suite command is an error, never a pending batch.
  const g = batchFx();
  assert.throws(() => changeChecks(g, fakeExec({ ...green, 'runner --all': () => { throw new Error('disk full'); } }).exec, { final: true, full: true }), /disk full/);
  assert.equal(finalBatch(g.run, 'fe', HEAD).ok, false);
});

// Plan 079 slice 3, review round 2.
test('review 2 (H1): a spec that failed at this HEAD and tree state is flaky when it passes again, whatever batch ran in between', T, () => {
  const green = { 'browser-run': { code: 0, out: '1 passed\n' } };
  const f = batchFx();
  changeChecks(f, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec); // b fails at clean X
  rerun(f, fakeExec({ ...green, ...DIRTY }).exec); // a dirty tree passes it: another state, no flake claimed
  assert.deepEqual(readBatches(f.run, 'fe')[1].flaky, []);
  changeChecks(f, fakeExec(green).exec, { final: true }); // the edit is dropped: clean X again, and it passes
  const fin = finalBatch(f.run, 'fe', HEAD);
  assert.deepEqual(fin.record.flaky, ['e2e/b.spec.ts'], 'compared with every earlier failure at the same state, not only the latest result');
  assert.equal(fin.ok, false);
});

test('review 2 (H2): a batch run on a tree with uncommitted changes is no proof of the commit; a clean final batch after a commit passes', T, () => {
  const green = { 'browser-run': { code: 0, out: '1 passed\n' } };
  const f = batchFx();
  changeChecks(f, fakeExec({ ...green, ...DIRTY }).exec, { final: true });
  const dirty = finalBatch(f.run, 'fe', HEAD);
  assert.equal(dirty.record.clean, false);
  assert.equal(dirty.ok, false, 'a dirty final batch is refused');
  assert.match(dirty.reason, /uncommitted changes.*commit.*rerun `verify\.mjs checks --final`/);
  assert.match(headProblems(f.run, finalOf(f.run), { headOf: atHead }).join('\n'), /uncommitted changes/);
  const after = `cccccccccccc${'3'.repeat(28)}`;
  changeChecks(f, fakeExec({ ...green, head: after }).exec, { final: true });
  const fin = finalBatch(f.run, 'fe', after);
  assert.equal(fin.record.clean, true);
  assert.equal(fin.ok, true, 'a clean final batch at the committed HEAD passes');
  const clean = batchFx();
  changeChecks(clean, fakeExec(green).exec, { final: true });
  assert.equal(finalBatch(clean.run, 'fe', HEAD).ok, true);
});

test('review 2 (M1): lists given to --final replace the earlier specs, and a spec that no longer exists at HEAD is dropped with a line saying so', T, () => {
  const green = { 'browser-run': { code: 0, out: '1 passed\n' } };
  const f = batchFx();
  changeChecks(f, fakeExec(green).exec);
  const small = put(f.run, 'small.txt', 'e2e/a.spec.ts\n');
  const fx = fakeExec(green);
  changeChecks(f, fx.exec, { final: true, e2e: small });
  assert.deepEqual(Object.keys(finalBatch(f.run, 'fe', HEAD).record.specs), ['e2e/a.spec.ts'], 'the given list is the list');
  // No list given: the earlier specs, minus one renamed away.
  const g = batchFx();
  changeChecks(g, fakeExec(green).exec);
  fs.rmSync(path.join(g.tree, 'e2e/b.spec.ts'));
  const r = changeChecks(g, fakeExec(green).exec, { final: true, e2e: undefined, specs: undefined });
  assert.deepEqual(r.problems, []);
  assert.deepEqual(Object.keys(finalBatch(g.run, 'fe', HEAD).record.specs).sort(), ['e2e/a.spec.ts', 'e2e/c.spec.ts']);
  assert.match(r.notes.join('\n'), /dropped e2e\/b\.spec\.ts: no longer in the tree at HEAD/);
});

test('review 2 (M2): --only-failed after a kit spec failed uses the kit folder the batch recorded, or says what is missing', T, () => {
  const f = batchFx();
  const kit = kitWithSpecs();
  put(f.tree, 'src/jobs/row.ts', 'x\n');
  changeChecks(f, fakeExec({ diff: ['src/jobs/row.ts'], 'browser-run': { code: 0, out: '' }, 'scripts/run.mjs': { code: 1, out: 'FAIL\n' } }).exec, { final: true, kit });
  assert.equal(readBatches(f.run, 'fe').at(-1).kit, path.resolve(kit));
  const fx = fakeExec({ 'scripts/run.mjs': KITPASS });
  const r = rerun(f, fx.exec); // no --kit
  assert.deepEqual(r.problems, []);
  const ran = fx.calls.filter((c) => c.cmd.startsWith(KITRUN));
  assert.equal(ran.length, 1, 'the two failed kit specs in one runner start (plan 098 D5)');
  assert.match(ran[0].cmd, /job-drawer\.spec\.ts specs\/regression\/jobs\/list\.spec\.ts$/);
  assert.ok(ran.every((c) => path.resolve(c.cwd) === path.resolve(kit)), 'in the recorded kit folder');
  // A record with no kit folder (made before) asks for --kit, never crashes.
  const g = batchFx();
  put(g.tree, 'src/jobs/row.ts', 'x\n');
  changeChecks(g, fakeExec({ diff: ['src/jobs/row.ts'], 'browser-run': { code: 0, out: '' }, 'scripts/run.mjs': { code: 1, out: 'FAIL\n' } }).exec, { final: true, kit });
  const file = path.join(g.run, 'evidence', 'proof-batches.jsonl');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { const o = JSON.parse(l); delete o.kit; return JSON.stringify(o); }).join('\n') + '\n');
  const gr = rerun(g, fakeExec().exec);
  assert.match(gr.problems.join('\n'), /kit spec.*--kit <dir>/);
});

// Plan 079 slice 3, review round 3.
test('review 3 (M1): a flaky flag outlives a commit that changes nothing; only another tree (a fix to the spec or the code) clears it', T, () => {
  const green = { 'browser-run': { code: 0, out: '1 passed\n' } };
  const f = batchFx();
  changeChecks(f, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
  const empty = `eeeeeeeeeeee${'5'.repeat(28)}`; // an empty commit: a new HEAD over the same tree
  changeChecks(f, fakeExec({ ...green, head: empty }).exec, { final: true });
  const fin = finalBatch(f.run, 'fe', empty);
  assert.deepEqual(fin.record.flaky, ['e2e/b.spec.ts'], 'the same tree: still flaky');
  assert.equal(fin.ok, false);
  assert.match(fin.reason, /fix the spec or the code it covers.*a commit that changes no file keeps the flag; any change to the tree clears it/);
  // A fix: another tree.
  const fixed = `cccccccccccc${'3'.repeat(28)}`;
  changeChecks(f, fakeExec({ ...green, head: fixed, tree: 'TREE2' }).exec, { final: true });
  assert.equal(finalBatch(f.run, 'fe', fixed).ok, true);
});

test('review 3 (M2): a list given to --final may not leave out a spec that is red and still in the tree', T, () => {
  const green = { 'browser-run': { code: 0, out: '1 passed\n' } };
  const f = batchFx();
  changeChecks(f, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
  const small = put(f.run, 'small.txt', 'e2e/a.spec.ts\ne2e/c.spec.ts\n');
  const fx = fakeExec(green);
  const r = changeChecks(f, fx.exec, { final: true, e2e: small });
  assert.match(r.problems.join('\n'), /leaves out .*failed in an earlier batch.*still in the tree: e2e\/b\.spec\.ts/);
  assert.equal(finalBatch(f.run, 'fe', HEAD).ok, false);
  assert.equal(fx.calls.filter((c) => c.cmd.startsWith('browser-run')).length, 0, 'nothing ran');
  // Naming it passes the check; so does deleting it.
  const all = put(f.run, 'all.txt', `${BSPECS.join('\n')}\n`);
  assert.deepEqual(changeChecks(f, fakeExec(green).exec, { final: true, e2e: all }).problems, []);
  const g = batchFx();
  changeChecks(g, fakeExec({ 'browser-run': e2eFails('e2e/b.spec.ts') }).exec);
  fs.rmSync(path.join(g.tree, 'e2e/b.spec.ts'));
  const gsmall = put(g.run, 'small.txt', 'e2e/a.spec.ts\ne2e/c.spec.ts\n');
  assert.deepEqual(changeChecks(g, fakeExec(green).exec, { final: true, e2e: gsmall }).problems, []);
});

test('review 3 (L): the tree is judged clean as it was before anything ran, not after the runner wrote its output', T, () => {
  const f = batchFx();
  let ran = false;
  const answers = { 'browser-run': () => { ran = true; return { code: 0, out: '1 passed\n' }; }, status: () => (ran ? '?? test-results/\n' : '') };
  changeChecks(f, fakeExec(answers).exec, { final: true });
  const fin = finalBatch(f.run, 'fe', HEAD);
  assert.equal(fin.record.clean, true, 'clean before the specs ran');
  assert.equal(fin.ok, true);
});

// Plan 096: tests by goal and boundaries. T-B1: no full suite for a change inside one module; the touched modules' tests
// and the related tests are the proof. T-B2: no repeat of a deterministic result.
test('plan 096 T-B1: the tests of each module the diff touches run through test_cmd; the full suite is not run by default', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  put(f.tree, 'src/cart/jest.config.ts', 'export default {};\n');
  const fx = fakeExec(RED_AT_BASE);
  const r = checks(f, fx.exec);
  assert.deepEqual(r.problems, []);
  const fin = finalOf(f.run);
  assert.match(fin, /\| Module tests \| runner src\/cart \| pass \| [^|]*1 module\(s\): src\/cart \|/);
  assert.match(fin, /\| Full suite \| none \| not run: on request/);
  assert.equal(fx.calls.filter((c) => c.cmd === 'runner --all').length, 0, 'the full suite never runs by default');
  assert.deepEqual(blockProblems(fin), [], 'G4 needs no full suite');
});

test('plan 096 T-B1: when the repository is the module its tests are the full suite, which is not run: the related tests stand', T, () => {
  // S5 review H1: a root module ran the suite in every checks call.
  const f = fixture({ ledger: [BASELINE()] });
  put(f.tree, 'package.json', '{}\n');
  const fx = fakeExec(RED_AT_BASE);
  assert.deepEqual(checks(f, fx.exec).problems, []);
  assert.match(finalOf(f.run), /\| Module tests \| none \| not run: the repository is the module of src\/cart\/cart\.ts, src\/cart\/cart\.test\.ts: its tests are the full suite, which runs on request \(§8 T-B1\) \|/);
  assert.equal(fx.calls.filter((c) => c.cmd === 'runner --all').length, 0);
  // Round 2: a root file beside a package's own files takes no module tests away; the root is named on the row.
  const g = fixture({ ledger: [BASELINE()] });
  put(g.tree, 'package.json', '{}\n'); put(g.tree, 'src/cart/jest.config.ts', 'export default {};\n'); put(g.tree, 'tsconfig.base.json', '{}\n');
  checks(g, fakeExec({ ...RED_AT_BASE, diff: ['src/cart/cart.ts', TEST, 'tsconfig.base.json'] }).exec);
  assert.match(finalOf(g.run), /\| Module tests \| runner src\/cart \| pass \| [^|]*1 module\(s\): src\/cart; the repository is the module of tsconfig\.base\.json[^|]*\|/);
  // Round 3: a module row not run for another reason still names the root files, so the ship sheet shows them.
  const none = { runner: (cmd) => (cmd === 'runner src/cart' ? { code: 1, out: 'No tests found, exiting with code 1\n' } : { code: 0, out: 'ok\n' }) };
  checks(g, fakeExec({ ...RED_AT_BASE, ...DIRTY, ...none, diff: ['src/cart/cart.ts', TEST, 'tsconfig.base.json'] }).exec);
  assert.match(finalOf(g.run), /\| Module tests \| runner src\/cart \| not run: no tests in src\/cart; the repository is the module of tsconfig\.base\.json/);
});

test('plan 096 round 2: G4 needs the Module tests row, as it needs every other check row (§8 Done when 3)', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const fin = finalOf(f.run);
  assert.deepEqual(blockProblems(fin), []);
  const without = fin.split('\n').filter((l) => !l.startsWith('| Module tests |')).join('\n');
  assert.match(blockProblems(without).join('\n'), /Module tests \(fe\) has no row: run `verify\.mjs checks`/);
  assert.match(blockProblems(without, { mode: 'change' }).join('\n'), /Module tests \(fe\) has no row/);
});

test('plan 097 T-B2: an intermittent regression row states what its green runs rule out; a deterministic one does not', T, () => {
  const g1 = (r) => `# G1 K-1\n- Test: evidence/repro/cart.repro.test.ts; command as bound: runner\n- Result: ${r} runs red\n- Failing assertion: expected 4, actual 1; matches the ticket's actual: yes\n- Status: red\n`;
  const flaky = fixture({ ledger: [BASELINE()], g1: g1('2/5') });
  checks(flaky, fakeExec(RED_AT_BASE).exec);
  assert.match(finalOf(flaky.run), /3\/3 green at HEAD, which rules out a failure rate above about 63% \(T-B2\)/);
  const more = fixture({ ledger: [BASELINE()], g1: g1('2/5') });
  checks(more, fakeExec(RED_AT_BASE).exec, { runs: '10' });
  assert.match(finalOf(more.run), /10\/10 green at HEAD, which rules out a failure rate above about 26%/);
  // S5 review 1: a red run rules nothing out.
  let n = 0;
  const red = fixture({ ledger: [BASELINE()], g1: g1('2/5') });
  checks(red, fakeExec({ ...RED_AT_BASE, [`runner ${TEST}@tree`]: () => ({ code: ++n === 2 ? 1 : 0, out: '' }) }).exec);
  assert.match(finalOf(red.run), /2\/3 green at HEAD \|/);
  assert.doesNotMatch(finalOf(red.run), /rules out/);
  const det = fixture({ ledger: [BASELINE()] });
  checks(det, fakeExec(RED_AT_BASE).exec);
  assert.doesNotMatch(finalOf(det.run), /rules out/);
  // Final review: the rules-out clause does not stop a green row of N > 1 from standing at the same clean HEAD.
  const again = fakeExec(RED_AT_BASE);
  assert.ok(checks(flaky, again.exec).reused.some((x) => x.check === 'Regression test'));
  assert.ok(!again.calls.some((c) => c.cmd.startsWith(`runner ${TEST}`)), 'the regression did not rerun');
});

test('plan 097 T-B1: a lockfile or root configuration in the diff names the suite as recommended, and runs nothing more', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  put(f.tree, 'package-lock.json', '{}\n');
  const fx = fakeExec({ ...RED_AT_BASE, diff: ['src/cart/cart.ts', TEST, 'package-lock.json'] });
  const r = checks(f, fx.exec);
  assert.match(finalOf(f.run), /\| Full suite \| none \| not run: on request \([^|]*; suite recommended: package-lock\.json reach every module that depends on them\) \|/);
  assert.ok(r.notes.some((n) => /^Full suite: recommended, package-lock\.json reach every module/.test(n)), r.notes.join(' | '));
  assert.equal(fx.calls.filter((c) => c.cmd === 'runner --all').length, 0);
  assert.deepEqual(blockProblems(finalOf(f.run)), []);
  const g = fixture({ ledger: [BASELINE()] });
  checks(g, fakeExec(RED_AT_BASE).exec);
  assert.doesNotMatch(finalOf(g.run), /suite recommended/);
  // S5 review 9: a nested or non-JavaScript lockfile is named too; an e2e runner's configuration is not.
  const h = fixture({ ledger: [BASELINE()] });
  checks(h, fakeExec({ ...RED_AT_BASE, diff: ['src/cart/cart.ts', TEST, 'apps/x/package-lock.json', 'poetry.lock', 'go.mod', 'playwright.config.ts'] }).exec);
  assert.match(finalOf(h.run), /suite recommended: apps\/x\/package-lock\.json, poetry\.lock, go\.mod reach every module that depends on them/);
});

test('plan 097 T-B6: an existing test the diff edits is named for the review; a new test is not', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  // S5 review 8: git says which tests were modified, so no base tree is needed.
  const fx = fakeExec({ ...RED_AT_BASE, diff: ['src/cart/cart.ts', TEST, 'src/cart/totals.test.ts'], modified: ['src/cart/cart.ts', 'src/cart/totals.test.ts'] });
  const r = checks(f, fx.exec);
  assert.ok(r.notes.some((n) => /^Edited existing tests: src\/cart\/totals\.test\.ts: the review reads each/.test(n)), r.notes.join(' | '));
  assert.match(finalOf(f.run), /\| Related tests \| [^|]+ \| pass \| exit 0; \d+ test files; edited existing tests: src\/cart\/totals\.test\.ts/);
  assert.ok(!r.notes.some((n) => n.includes(TEST)), 'the new regression test is not an edited one');
});

test('plan 096 T-B1: a document, a lockfile, an e2e spec or a deleted file names no module', T, () => {
  // S5 review H1 and H3: a root README or a deleted folder made the repository the module; an e2e spec made its folder one.
  const f = fixture({ ledger: [BASELINE()] });
  put(f.tree, 'package.json', '{}\n');
  put(f.tree, 'src/cart/jest.config.ts', 'export default {};\n');
  put(f.tree, 'README.md', '# x\n'); put(f.tree, 'package-lock.json', '{}\n');
  put(f.tree, 'apps/web/package.json', '{}\n'); put(f.tree, 'apps/web/e2e/cart.spec.ts', '// spec\n');
  const fx = fakeExec({ ...RED_AT_BASE, diff: ['src/cart/cart.ts', TEST, 'README.md', 'package-lock.json', 'apps/web/e2e/cart.spec.ts', 'libs/gone/src/a.ts'] });
  checks(f, fx.exec);
  assert.match(finalOf(f.run), /\| Module tests \| runner src\/cart \| pass \| [^|]*1 module\(s\): src\/cart \|/);
});

test('plan 096 T-B1: <lib> in test_cmd is the module\'s own library', T, () => {
  // S5 review H2: the module folders were read as files, so <lib> was their parent folder.
  const f = fixture({ ledger: [BASELINE()], project: PROJECT.replace('"runner <path>"', '"runner <path> --lib <lib>"') });
  put(f.tree, 'src/cart/jest.config.ts', 'export default {};\n');
  put(f.tree, 'src/cart/lib.marker', '\n');
  checks(f, fakeExec(RED_AT_BASE).exec);
  assert.match(finalOf(f.run), /\| Module tests \| runner src\/cart --lib src\/cart \| pass \|/);
});

test('plan 096 T-B1: a module with no unit test, or a test_cmd that takes no paths, leaves the row not run, with no problem', T, () => {
  // S5 review H3 and M7: jest's "No tests found" exit failed the row; a test_cmd without <path> ran the whole suite.
  const f = fixture({ ledger: [BASELINE()] });
  put(f.tree, 'src/cart/jest.config.ts', 'export default {};\n');
  const none = { runner: (cmd) => (cmd === 'runner src/cart' ? { code: 1, out: 'No tests found, exiting with code 1\n' } : { code: 0, out: 'ok\n' }) };
  assert.deepEqual(checks(f, fakeExec({ ...RED_AT_BASE, ...none }).exec).problems, []);
  assert.match(finalOf(f.run), /\| Module tests \| runner src\/cart \| not run: no tests in src\/cart \|/);
  const g = fixture({ ledger: [BASELINE()], project: PROJECT.replace('"runner <path>"', '"runner"') });
  put(g.tree, 'src/cart/jest.config.ts', 'export default {};\n');
  const gx = fakeExec({ ...RED_AT_BASE, runner: { code: 0, out: 'ok\n' } });
  checks(g, gx.exec);
  assert.match(finalOf(g.run), /\| Module tests \| none \| not run: test_cmd takes no <path> or <files>/);
});

test('plan 096 T-B1: a final batch waiting for the suite holds only when the suite is asked for; without --full its specs run again', T, () => {
  // S5 review M5: a run in flight with a pending final batch had the suite as its only way out.
  const f = batchFx();
  fs.appendFileSync(path.join(f.run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-12-07T10:30:00Z', kind: 'process', command: 'npm run dev', event: 'started', pid: 41 })}\n`);
  changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec, { final: true, full: true });
  assert.match(finalBatch(f.run, 'fe', HEAD).reason, /runs on request only \(plan 096 T-B1\): rerun `verify\.mjs checks --final`/);
  const again = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  changeChecks(f, again.exec, { final: true });
  // Plan 098 D1 supersedes plan 079 B3 (owner, 2026-12-16): not held, a new final batch is recorded; its specs stand at this state.
  assert.equal(again.calls.filter((x) => x.cmd.startsWith('browser-run')).length, 0, 'the specs stand, named');
  assert.equal(readBatches(f.run, 'fe').length, 2, 'a new final batch is recorded');
  assert.equal(finalBatch(f.run, 'fe', HEAD).ok, true, 'a final batch with no suite is the proof');
});

test('plan 096 T-B1: no runner configuration above the changed files leaves the module row not run, named, and no problem', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const r = checks(f, fakeExec(RED_AT_BASE).exec);
  assert.deepEqual(r.problems, []);
  assert.match(finalOf(f.run), /\| Module tests \| none \| not run: no test-runner configuration above the changed files \|/);
});

test('plan 096 T-B1: a module test failing at HEAD and not in the baseline fails the row; one in the baseline passes', T, () => {
  const f = fixture({ ledger: [BASELINE(['src/cart/old.test.ts > keeps'])] });
  put(f.tree, 'src/cart/jest.config.ts', 'export default {};\n');
  const only = (out) => ({ runner: (cmd) => (cmd === 'runner src/cart' ? { code: 1, out } : { code: 0, out: 'ok\n' }) });
  const old = checks(f, fakeExec({ ...RED_AT_BASE, ...DIRTY, ...only('FAIL src/cart/old.test.ts > keeps\n') }).exec);
  assert.deepEqual(old.problems, []);
  const neu = checks(f, fakeExec({ ...RED_AT_BASE, ...DIRTY, ...only('FAIL src/cart/new.test.ts > breaks\n') }).exec);
  assert.match(neu.problems.join('\n'), /Module tests: new: src\/cart\/new\.test\.ts > breaks/);
});

test('plan 096 T-B2: a G1 red on every run is rerun once at HEAD; an intermittent one keeps max(3, k); --runs 1 is accepted', T, () => {
  const det = fixture({ ledger: [BASELINE()] });
  const fx = fakeExec(RED_AT_BASE);
  checks(det, fx.exec);
  assert.equal(fx.calls.filter((c) => c.cmd === `runner ${TEST}` && path.resolve(c.cwd) === path.resolve(det.tree)).length, 1);
  assert.match(finalOf(det.run), /\| Regression test \| [^|]* \| pass \| [^|]*; 1\/1 green at HEAD; 1 run at HEAD: G1's red is deterministic \(T-B2\); a timing fix takes --runs \|/);
  const flaky = fixture({ ledger: [BASELINE()], g1: '# G1 K-1\n- Test: evidence/repro/cart.repro.test.ts; command as bound: runner\n- Result: 2/5 runs red\n- Failing assertion: expected 4, actual 1; matches the ticket\'s actual: yes\n- Status: red\n' });
  const fy = fakeExec(RED_AT_BASE);
  checks(flaky, fy.exec);
  assert.equal(fy.calls.filter((c) => c.cmd === `runner ${TEST}` && path.resolve(c.cwd) === path.resolve(flaky.tree)).length, 3);
  // Plan 098 T-B2 (E2): a 1/1 red for the reported reason is the defect found, deterministic unless G1, the ticket or the
  // diagnosis says otherwise, so one green run at HEAD proves the fix (it was max(3, k) under plan 096).
  const single = fixture({ ledger: [BASELINE()], g1: '# G1 K-1\n- Test: evidence/repro/cart.repro.test.ts; command as bound: runner\n- Result: 1/1 runs red\n- Failing assertion: expected 4, actual 1; matches the ticket\'s actual: yes\n- Status: red\n' });
  const fs1 = fakeExec(RED_AT_BASE);
  checks(single, fs1.exec);
  assert.equal(fs1.calls.filter((c) => c.cmd === `runner ${TEST}` && path.resolve(c.cwd) === path.resolve(single.tree)).length, 1);
  assert.doesNotThrow(() => checks(fixture({ ledger: [BASELINE()] }), fakeExec(RED_AT_BASE).exec, { runs: '1' }));
  // Plan 098 T-B2 (review L1): an N of 1 the tool derived is said in the row, with how a timing fix gets more runs; an N the
  // go-ahead gives (--runs), or one an intermittent red sets, says nothing of it. G4 reads the row green.
  assert.ok(finalOf(single.run).includes(`1/1 green at HEAD${V.ONE_RUN} |`), finalOf(single.run));
  assert.equal(V.ONE_RUN, "; 1 run at HEAD: G1's red is deterministic (T-B2); a timing fix takes --runs");
  assert.deepEqual(g4Problems(single.run, { headOf: atHead }), []);
  const given = fixture({ ledger: [BASELINE()] });
  checks(given, fakeExec(RED_AT_BASE).exec, { runs: '1' });
  assert.match(finalOf(given.run), /; 1\/1 green at HEAD \|/);
  assert.doesNotMatch(finalOf(flaky.run), /1 run at HEAD/);
  // The row stands on a second call with the note in it.
  assert.ok(checks(single, fakeExec(RED_AT_BASE).exec).reused.some((x) => x.check === 'Regression test'));
});

test('plan 096 T-B1: --final records the batch with no suite by default; --full runs the suite once in it', T, () => {
  const f = batchFx();
  const fx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  changeChecks(f, fx.exec, { final: true });
  assert.equal(fx.calls.filter((c) => c.cmd === 'runner --all').length, 0);
  const fin = finalBatch(f.run, 'fe', HEAD);
  assert.equal(fin.ok, true);
  assert.deepEqual(fin.record.suite, { status: 'not run' });
  const g = batchFx();
  const gx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  changeChecks(g, gx.exec, { final: true, full: true });
  assert.equal(gx.calls.filter((c) => c.cmd === 'runner --all').length, 1);
  assert.deepEqual(finalBatch(g.run, 'fe', HEAD).record.suite, { status: 'pass' });
});

// Plan 098: every test result once, for the purpose it serves. Each test below fails at 4e72f0e (the tool before plan 098).
const G1_AT = (matches, extra = '') => `# G1 K-1\n- Test: evidence/repro/cart.repro.test.ts; command as bound: runner\n- Build: ${SHORT}\n- Result: 1/1 runs red\n- Failing assertion: expected 4, actual 1; matches the ticket's actual: ${matches}\n- Status: red${extra}\n`;
const atBase = (fx, g) => fx.calls.some((c) => c.cmd === `runner ${TEST}` && c.cwd === g.base);
const atTree = (fx, g) => fx.calls.filter((c) => c.cmd === `runner ${TEST}` && path.resolve(c.cwd) === path.resolve(g.tree)).length;

test('plan 098 T-B2: only a red for the reported reason stands; a 1/1 red for it is proved by one green run, an intermittent one keeps max(3, k)', T, () => {
  const make = (g1) => { const g = fixture({ ledger: [BASELINE()], g1 }); put(g.run, 'evidence/repro/cart.repro.test.ts', fs.readFileSync(path.join(g.tree, TEST))); return g; };
  // A red from the spec itself (G1 says it does not match the ticket's actual) is no red: G1 does not stand, the base runs.
  const no = make(G1_AT('no: the spec timed out on its locator'));
  const nx = fakeExec(RED_AT_BASE);
  const r = checks(no, nx.exec);
  assert.ok(atBase(nx, no), 'one run at the base');
  assert.ok(r.notes.some((n) => /G1's red does not stand for the base: its failing assertion does not say `matches the ticket's actual: yes`/.test(n)), r.notes.join(' | '));
  // A red for the reported reason stands, and 1/1 is proved by one green run at HEAD.
  const yes = make(G1_AT('yes'));
  const yx = fakeExec(RED_AT_BASE);
  assert.deepEqual(checks(yes, yx.exec).problems, []);
  assert.ok(!atBase(yx, yes), 'G1 stands for the base');
  assert.equal(atTree(yx, yes), 1);
  // D4: a G1 that records the defect as intermittent keeps max(3, k).
  const d4 = make(`${G1_AT('yes')}- Reported intermittent: yes\n`);
  const dx = fakeExec(RED_AT_BASE);
  const dr = checks(d4, dx.exec);
  assert.equal(atTree(dx, d4), 3);
  assert.ok(dr.notes.some((n) => /intermittent \(G1: Reported intermittent: yes \(D4\)\): 3 runs at HEAD/.test(n)), dr.notes.join(' | '));
  // Review M5: the word alone ("not intermittent") is no report; only the field counts.
  const not = make(`${G1_AT('yes', ' (not intermittent)')}- Reported intermittent: no\n`);
  const ox = fakeExec(RED_AT_BASE);
  checks(not, ox.exec);
  assert.equal(atTree(ox, not), 1);
});

test('plan 098 E1 (review H1): G1\'s red stands only for the same test code (bytes, or whitespace and comments); any other edit runs the base, named', T, () => {
  const copy = "import { x } from './cart';\ntest('keeps rows', async ({ page }) => {\n  await page.goto('/cart');\n  await expect(\n    page.getByTestId('rows')\n  ).toHaveText('4');\n});\n";
  const make = (now) => { const g = fixture({ ledger: [BASELINE()], g1: G1_AT('yes') }); put(g.run, 'evidence/repro/cart.repro.test.ts', copy); put(g.tree, TEST, now); return g; };
  // Whitespace and comments only: the same code, G1 stands.
  const same = make("import { x } from './cart';\n// promoted from the reproduction\ntest('keeps rows', async ({ page }) => {\n  await page.goto('/cart'); /* the cart */\n  await expect(page.getByTestId('rows')).toHaveText('4');\n});\n");
  const sx = fakeExec(RED_AT_BASE);
  const r = checks(same, sx.exec);
  assert.deepEqual(r.problems, []);
  assert.ok(!atBase(sx, same), 'no base run');
  assert.ok(r.notes.some((n) => /^reused G1's red at the base bbbbbbbbbbbb: the test file differs from G1's copy only in whitespace and comments/.test(n)), r.notes.join(' | '));
  assert.match(finalOf(same.run), /\| Regression test \| [^|]+ \| pass \| red at the base bbbbbbbbbbbb \(reused G1: 1\/1 red, G1's assertion\); 1\/1 green at HEAD; 1 run at HEAD: G1's red is deterministic \(T-B2\); a timing fix takes --runs \|/);
  // A changed route, test id or expected value, inside a multi-line assertion included: one base run, and the edit is named.
  for (const [now, removed, added] of [
    [copy.split("'/cart'").join("'/basket'"), "await page.goto('/cart');", "await page.goto('/basket');"],
    [copy.split("getByTestId('rows')").join("getByTestId('lines')"), "page.getByTestId('rows')", "page.getByTestId('lines')"],
    [copy.split("toHaveText('4')").join("toHaveText('5')"), ").toHaveText('4');", ").toHaveText('5');"],
  ]) {
    const g = make(now);
    const gx = fakeExec(RED_AT_BASE);
    const gr = checks(g, gx.exec);
    assert.ok(atBase(gx, g), `a new base run for ${added}`);
    assert.ok(gr.notes.some((n) => n.includes(`differs from G1's copy (evidence/repro/cart.repro.test.ts) beyond whitespace and comments: removed \`${removed}\`; added \`${added}\`; one run at the base`)), gr.notes.join(' | '));
  }
  assert.equal(V.codeOf("const u = 'http://a//b'; // c"), "const u='http://a//b';", 'a string keeps its slashes');
  assert.equal(V.codeOf('x = 1  # set\n', { hash: true }), 'x=1');
});

test('plan 098 E1 (review N2): in Python indentation is code, so G1\'s red stands only for the same bytes; an assert moved out of a loop runs the base', T, () => {
  const py = 'tests/test_cart.py';
  const copy = 'def test_rows():\n    for n in [1, 2]:\n        r = total(n)\n        assert r == n\n';
  const make = (now) => {
    const g = fixture({ ledger: [BASELINE()], g1: G1_AT('yes').split('cart.repro.test.ts').join('test_cart.py') });
    put(g.run, 'evidence/repro/test_cart.py', copy); put(g.tree, py, now);
    put(g.run, 'evidence/E-S17.md', `# E-S17 fe\n- Promoted: evidence/repro/test_cart.py -> ${py} (unchanged)\n`);
    return g;
  };
  const answers = { [`runner ${py}@base`]: { code: 1, out: `FAILED ${py}::test_rows\nExpected: 4\nReceived: 1\n` } };
  const pyBase = (fx, g) => fx.calls.some((c) => c.cmd === `runner ${py}` && c.cwd === g.base);
  // The assert moved out of the loop: the same code once indentation is dropped, another test in Python.
  const moved = make('def test_rows():\n    for n in [1, 2]:\n        r = total(n)\n    assert r == n\n');
  assert.equal(V.codeOf(copy), V.codeOf(fs.readFileSync(path.join(moved.tree, py), 'utf8')), 'codeOf alone cannot tell them apart');
  const mx = fakeExec(answers);
  const mr = checks(moved, mx.exec, { test: py });
  assert.ok(pyBase(mx, moved), 'one run at the base');
  assert.ok(mr.notes.some((n) => n.includes("differs from G1's copy (evidence/repro/test_cart.py), and in .py indentation is code, so only the same bytes stand; one run at the base")), mr.notes.join(' | '));
  // The same bytes: G1 stands.
  const same = make(copy);
  const sx = fakeExec(answers);
  checks(same, sx.exec, { test: py });
  assert.ok(!pyBase(sx, same), 'no base run');
  assert.equal(V.INDENT_SIGNIFICANT.test('a/test_b.py'), true);
  assert.equal(V.INDENT_SIGNIFICANT.test('a/b.test.ts'), false);
});

test('plan 098 E4: at a new HEAD a row stands while no file it reaches changed since its record, and the tool names the record', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  checks(f, fakeExec(RED_AT_BASE).exec);
  const since = (files) => (cmd) => (cmd.includes(BASE) ? ['src/cart/cart.ts', TEST] : files);
  const next = `cccccccccccc${'3'.repeat(28)}`;
  const docs = fakeExec({ ...RED_AT_BASE, head: next, diff: since(['docs/notes.md']) });
  const r = checks(f, docs.exec);
  assert.deepEqual(r.problems, []);
  // Review H2: prose may be bundled, so it reaches the build; no test row and no check reads it.
  assert.deepEqual(r.reused.map((x) => x.check), ['Regression test', 'Related tests', 'Type check', 'Lint'], 'a documentation commit reaches only the build');
  assert.deepEqual(ranTools(docs.calls).map((c) => c.cmd), ['builder']);
  assert.ok(r.notes.some((n) => new RegExp(`^reused Type check \\(fe@${H12}, evidence/final\\.md\\): recorded passing at ${H12}; none of the 1 file\\(s\\) changed since reaches it \\(docs/notes\\.md\\)`).test(n)), r.notes.join(' | '));
  assert.match(finalOf(f.run), new RegExp(`\\| Type check \\| tsc --noEmit \\| pass \\| exit 0 \\| none; stands from ${H12}: no file it reaches changed \\| cccccccccccc \\|`));
  assert.deepEqual(blockProblems(finalOf(f.run)), []);
  // A commit that only edits a related test: the build and the regression stand; the related tests and the type check run.
  const third = `dddddddddddd${'4'.repeat(28)}`;
  const tx = fakeExec({ ...RED_AT_BASE, head: third, diff: since(['src/cart/totals.test.ts']) });
  assert.deepEqual(checks(f, tx.exec).reused.map((x) => x.check), ['Regression test', 'Build']);
  assert.ok(tx.calls.some((c) => c.cmd === 'runner src/cart/totals.test.ts') && tx.calls.some((c) => c.cmd.startsWith('tsc')));
  assert.ok(!tx.calls.some((c) => c.cmd.startsWith('builder')), 'a test file reaches no build');
  // A source file reaches every row.
  const fourth = `eeeeeeeeeeee${'5'.repeat(28)}`;
  assert.deepEqual(checks(f, fakeExec({ ...RED_AT_BASE, head: fourth, diff: since(['src/cart/cart.ts']) }).exec).reused, []);
  // Review H2: only a test file itself is narrow; a helper, page object, fixture or snapshot under a test folder reaches every row
  // that runs tests, and the build is skipped only for a test file.
  assert.equal(V.reaches('Regression test', 'e2e/pages/cart.page.ts', { testPath: TEST }), true, 'a page object under a test folder');
  assert.equal(V.reaches('Related tests', 'src/cart/__tests__/helpers.ts', { related: [] }), true, 'a helper under __tests__');
  assert.equal(V.reaches('Related tests', 'tests/fixtures/notes.txt', { related: [] }), true, 'a fixture under a test folder');
  assert.equal(V.reaches('Regression test', 'src/cart/__snapshots__/cart.test.ts.snap', { testPath: TEST }), true, 'a snapshot');
  assert.equal(V.reaches('Build', 'specs/app/main.ts'), true, 'product code under specs/');
  assert.equal(V.reaches('Build', 'src/logo.svg'), true);
  assert.equal(V.reaches('Build', 'README.md'), true, 'the build may bundle prose');
  assert.equal(V.reaches('Type check', 'README.md'), false);
  assert.equal(V.reaches('Build', TEST), false, 'a test file itself');
  assert.equal(V.reaches('Regression test', 'src/cart/totals.test.ts', { testPath: TEST }), false, 'another test file');
});

test('plan 098 W6 (review H4): the run\'s own untracked specs and runner outputs leave the tree clean; any other untracked file keeps it unclean', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const outputs = { status: '?? test-results/run-1/trace.zip\n?? playwright-report/index.html\n' };
  checks(f, fakeExec({ ...RED_AT_BASE, ...outputs }).exec);
  assert.match(finalOf(f.run), new RegExp(`head=${H12} clean -->`));
  const again = fakeExec({ ...RED_AT_BASE, ...outputs });
  assert.deepEqual(checks(f, again.exec).reused.map((x) => x.check), GREEN_ROWS);
  assert.equal(ranTools(again.calls).length, 0);
  const own = fakeExec({ ...RED_AT_BASE, status: '?? src/cart/totals.test.ts\n' });
  assert.ok(!checks(f, own.exec).reused.some((x) => x.check === 'Related tests'), 'its test file is untracked: it runs');
  // A source file someone forgot to add is no output of the run: the tree is unclean, nothing is stamped clean or reused.
  const h = fixture({ ledger: [BASELINE()] });
  const forgot = { status: '?? src/cart/new-helper.ts\n' };
  checks(h, fakeExec({ ...RED_AT_BASE, ...forgot }).exec);
  assert.doesNotMatch(finalOf(h.run), / clean -->/);
  assert.deepEqual(checks(h, fakeExec({ ...RED_AT_BASE, ...forgot }).exec).reused, []);
  // Review N3 (round 3): the run's playbook decides, not the spec's folder. Outside ticket-tester, every own spec (a test file
  // outside the kit folder) ships in the commit: untracked, the tree is unclean and the tool names it, wherever the spec lives
  // (A: a new module's test beside another module's tracked tests). In a ticket-tester run its specs, written untracked into the
  // e2e folder when there is no kit, stay its own (B).
  const k = batchFx();
  const kr = changeChecks(k, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, status: '?? e2e/a.spec.ts\n' }).exec, { final: true });
  assert.equal(finalBatch(k.run, 'fe', HEAD).ok, false, 'a forgotten `git add` of a criterion spec: no proof of the commit');
  assert.ok(kr.notes.some((n) => /^untracked e2e\/a\.spec\.ts: a spec of this run is not in HEAD's tree/.test(n)), kr.notes.join(' | '));
  const a = changeFixture({ specs: ['src/orders/orders.test.ts'] });
  const ar = changeChecks(a, fakeExec({ status: '?? src/orders/orders.test.ts\n' }).exec);
  assert.doesNotMatch(finalOf(a.run), / clean -->/, 'A: a new module\'s untracked test, beside tracked src/cart tests');
  assert.ok(ar.notes.some((n) => n.startsWith("untracked src/orders/orders.test.ts: a spec of this run is not in HEAD's tree")), ar.notes.join(' | '));
  const t = batchFx();
  put(t.run, 'state.yaml', CHANGE_STATE(t.tree).split('feature-development').join('ticket-tester'));
  const tr = changeChecks(t, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, status: '?? e2e/a.spec.ts\n' }).exec, { final: true });
  assert.equal(finalBatch(t.run, 'fe', HEAD).ok, true, 'B: a ticket-tester spec in the e2e folder stays the run\'s own');
  assert.ok(!tr.notes.some((n) => n.startsWith('untracked ')), tr.notes.join(' | '));
  // The regression test untracked: unclean, named.
  const u = fixture({ ledger: [BASELINE()] });
  const ur = checks(u, fakeExec({ ...RED_AT_BASE, status: `?? ${TEST}\n` }).exec);
  assert.doesNotMatch(finalOf(u.run), / clean -->/);
  assert.ok(ur.notes.some((n) => n.startsWith(`untracked ${TEST}: the regression test is not in HEAD's tree`)), ur.notes.join(' | '));
  // Review round 4: git is asked directly whether each own spec is in HEAD's tree. A spec of any shape (`.feature`,
  // `*Test.java`, `*.e2e.ts`) counts; an ignored one, which `git status` never shows, is caught; a git failure fails closed.
  const shapes = ['e2e/checkout.feature', 'e2e/OrderTest.java', 'e2e/checkout.e2e.ts'];
  const sh = changeFixture({ e2e: shapes });
  const sr = changeChecks(sh, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, status: shapes.map((p) => `?? ${p}`).join('\n') }).exec, { final: true });
  assert.equal(finalBatch(sh.run, 'fe', HEAD).ok, false);
  for (const p of shapes) assert.ok(sr.notes.some((n) => n.startsWith(`untracked ${p}: a spec of this run is not in HEAD's tree`)), `${p}: ${sr.notes.join(' | ')}`);
  const ig = fixture({ ledger: [BASELINE()] });
  const ir = checks(ig, fakeExec({ ...RED_AT_BASE, notAtHead: [TEST] }).exec);
  assert.doesNotMatch(finalOf(ig.run), / clean -->/, 'an ignored regression test: git status is silent, HEAD lacks it');
  assert.ok(ir.notes.some((n) => n.startsWith(`untracked ${TEST}: the regression test is not in HEAD's tree`)), ir.notes.join(' | '));
  const gf = fixture({ ledger: [BASELINE()] });
  const gr = checks(gf, fakeExec({ ...RED_AT_BASE, lsTree: { code: 128, out: 'fatal: not a git repository\n' } }).exec);
  assert.doesNotMatch(finalOf(gf.run), / clean -->/, 'git failed: unclean');
  assert.ok(gr.notes.some((n) => /^the tree counts unclean: git could not say whether the run's specs are in HEAD's tree \(git ls-tree exited 128\)/.test(n)), gr.notes.join(' | '));
  const m = batchFx();
  changeChecks(m, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, status: '?? src/cart/new-helper.ts\n' }).exec, { final: true });
  assert.equal(finalBatch(m.run, 'fe', HEAD).ok, false, 'an untracked source file: no proof of the commit');
  // A final batch on a tree whose only changes are the run's untracked outputs is clean, and citable.
  const g = batchFx();
  changeChecks(g, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' }, status: '?? test-results/\n' }).exec, { final: true });
  assert.equal(finalBatch(g.run, 'fe', HEAD).ok, true);
});

test('plan 098 D1: the final batch lets a spec green at this HEAD and tracked state stand, names and records it; a changed spec runs', T, () => {
  // Review N3: a ticket-tester run keeps its edited spec untracked, so the tree stays clean.
  const f = batchFx();
  put(f.run, 'state.yaml', CHANGE_STATE(f.tree).split('feature-development').join('ticket-tester'));
  const green = { 'browser-run': { code: 0, out: '1 passed\n' } };
  changeChecks(f, fakeExec(green).exec);
  put(f.tree, 'e2e/c.spec.ts', '// edited, untracked\n');
  const fx = fakeExec({ ...green, status: '?? e2e/c.spec.ts\n' });
  const r = changeChecks(f, fx.exec, { final: true });
  assert.deepEqual(r.problems, []);
  assert.equal(runsOf(fx, 'e2e/a.spec.ts').length + runsOf(fx, 'e2e/b.spec.ts').length, 0, 'green at this state: they stand');
  assert.equal(runsOf(fx, 'e2e/c.spec.ts').length, 1, 'its content changed: it runs');
  assert.ok(r.notes.some((n) => /^reused Spec e2e\/a\.spec\.ts: green in fe-batch-1 at this HEAD and tracked state, same spec content and command/.test(n)), r.notes.join(' | '));
  const fin = finalBatch(f.run, 'fe', HEAD);
  assert.equal(fin.ok, true);
  assert.deepEqual(fin.record.reused, [{ spec: 'e2e/a.spec.ts', from: 'fe-batch-1' }, { spec: 'e2e/b.spec.ts', from: 'fe-batch-1' }]);
  assert.match(finalOf(f.run), /\| Spec e2e\/a\.spec\.ts \| browser-run e2e\/a\.spec\.ts \| pass \| 1\/1 green at HEAD \| n\/a; stands from fe-batch-1 \|/);
});

test('plan 098 E11: a CI status at the subject SHA is the Module tests row, and checks keeps it instead of running the modules', T, async () => {
  const project = PROJECT.split('  full_suite: "runner --all"\n').join('  full_suite: "runner --all"\n  module_ci: "ci:unit"\n');
  const make = () => { const g = fixture({ ledger: [BASELINE()], project }); put(g.tree, 'src/cart/jest.config.ts', 'export default {};\n'); return g; };
  const ci = (head, result = 'SUCCESS') => async () => ({ head, checks: [{ name: 'unit', result }], complete: true });
  const f = make();
  const m = await V.verifyModulesCi({ run: f.run, repo: 'fe', project: f.projectFile, pr: '7', exec: fakeExec().exec, readCi: ci(HEAD), outDir: tmp() });
  assert.deepEqual(m.problems, []);
  assert.match(finalOf(f.run), new RegExp(`\\| Module tests \\| ci: PR #7, checks unit \\| pass \\| at ${H12}: unit SUCCESS \\| n/a \\| ${H12} \\|`));
  const fx = fakeExec(RED_AT_BASE);
  const r = checks(f, fx.exec);
  assert.deepEqual(r.problems, []);
  assert.ok(!fx.calls.some((c) => c.cmd === 'runner src/cart'), 'the modules did not run locally');
  assert.ok(r.notes.some((n) => new RegExp(`^reused Module tests \\(fe@${H12}, evidence/final\\.md\\): ci: PR #7`).test(n)), r.notes.join(' | '));
  assert.deepEqual(blockProblems(finalOf(f.run)), []);
  // CI at another SHA, or red, writes nothing, and the modules run locally.
  const g = make();
  const gm = await V.verifyModulesCi({ run: g.run, repo: 'fe', project: g.projectFile, pr: '7', exec: fakeExec().exec, readCi: ci(`cccccccccccc${'3'.repeat(28)}`), outDir: tmp() });
  assert.match(gm.problems.join('\n'), /Module tests: the CI of PR #7 is not accepted/);
  assert.equal(fs.existsSync(path.join(g.run, 'evidence', 'final.md')), false);
  const gx = fakeExec(RED_AT_BASE);
  checks(g, gx.exec);
  assert.ok(gx.calls.some((c) => c.cmd === 'runner src/cart'));
});

const FILES_PROJECT = E2E_PROJECT.split('browser-run <path>').join('browser-run <files>');
test('plan 098 D5 (W1): a runner bound with <files> takes the batch in one start, each spec keeping its own row; an unreadable start runs each alone; the record counts the starts', T, () => {
  const f = changeFixture({ project: FILES_PROJECT, e2e: BSPECS });
  const fx = fakeExec({ 'browser-run': pwOut('e2e/b.spec.ts') });
  const r = changeChecks(f, fx.exec);
  assert.deepEqual(fx.calls.filter((c) => c.cmd.startsWith('browser-run')).map((c) => c.cmd), ['browser-run e2e/a.spec.ts e2e/b.spec.ts e2e/c.spec.ts']);
  const [rec] = readBatches(f.run, 'fe');
  assert.deepEqual(Object.fromEntries(Object.entries(rec.specs).map(([p, s]) => [p, s.status])), { 'e2e/a.spec.ts': 'pass', 'e2e/b.spec.ts': 'fail', 'e2e/c.spec.ts': 'pass' });
  assert.deepEqual(rec.runner_starts, { e2e: 1, test: 0 });
  assert.match(finalOf(f.run), new RegExp(`\\| Spec e2e/a\\.spec\\.ts \\| browser-run e2e/a\\.spec\\.ts \\| pass \\| 1/1 green at HEAD \\| n/a \\| ${H12} \\|`));
  assert.match(r.problems.join('\n'), /Spec e2e\/b\.spec\.ts: 0\/1 green at HEAD/);
  // A start whose output does not say which spec failed (a crash): each spec runs alone.
  const g = changeFixture({ project: FILES_PROJECT, e2e: BSPECS });
  const gx = fakeExec({ 'browser-run': (cmd) => (cmd.split(' ').length > 2 ? { code: 1, out: 'Error: browser closed unexpectedly\n' } : e2eFails('e2e/b.spec.ts')(cmd)) });
  const gr = changeChecks(g, gx.exec);
  assert.equal(gx.calls.filter((c) => c.cmd.startsWith('browser-run')).length, 4, 'one start, then each spec alone');
  assert.deepEqual(Object.fromEntries(Object.entries(readBatches(g.run, 'fe')[0].specs).map(([p, s]) => [p, s.status])), { 'e2e/a.spec.ts': 'pass', 'e2e/b.spec.ts': 'fail', 'e2e/c.spec.ts': 'pass' });
  assert.deepEqual(readBatches(g.run, 'fe')[0].runner_starts, { e2e: 4, test: 0 });
  assert.match(gr.notes.join('\n'), /one runner start of 3 specs \(e2e\) exited 1 and its output cannot name every failure to one spec .*: no spec of it counts green, and 3 \(e2e\/a\.spec\.ts, e2e\/b\.spec\.ts, e2e\/c\.spec\.ts\) run alone/);
  // Review N1: a start that exits non-zero with failures it cannot all name (here a spec with one test passed and one failed,
  // and 2 tests that did not run after maxFailures) credits no pass line: no spec of it counts green, each runs alone.
  const n = changeFixture({ project: FILES_PROJECT, e2e: BSPECS });
  const probe = { code: 1, out: '  ✓  1 [chromium] › e2e/a.spec.ts:3:1 › case\n  1) [chromium] › e2e/a.spec.ts:9:1 › other\n  ✓  2 [chromium] › e2e/b.spec.ts:3:1 › case\n  1 failed\n  2 did not run\n  1 passed\n' };
  const nx = fakeExec({ 'browser-run': (cmd) => (cmd.split(' ').length > 2 ? probe : e2eFails('e2e/a.spec.ts')(cmd)) });
  const nr = changeChecks(n, nx.exec);
  assert.equal(nx.calls.filter((c) => c.cmd.startsWith('browser-run')).length, 4, 'one start, then each spec alone');
  assert.deepEqual(Object.fromEntries(Object.entries(readBatches(n.run, 'fe')[0].specs).map(([p, s]) => [p, s.status])), { 'e2e/a.spec.ts': 'fail', 'e2e/b.spec.ts': 'pass', 'e2e/c.spec.ts': 'pass' });
  assert.ok(nr.notes.some((x) => /exited 1 and its output cannot name every failure to one spec/.test(x)), nr.notes.join(' | '));
  // The same from the kit's evidence file: a test interrupted, or no failure named at all, credits no pass.
  const ev = (tests) => { const p = path.join(tmp(), 'evidence.json'); fs.writeFileSync(p, JSON.stringify({ tests })); return `evidence: ${p}\n`; };
  const two = ['e2e/a.spec.ts', 'e2e/b.spec.ts'];
  const cut = V.specOutcomes(ev([{ file: 'e2e/a.spec.ts', status: 'passed' }, { file: 'e2e/b.spec.ts', status: 'interrupted' }]), two, '.', 1);
  assert.deepEqual([[...cut.passed], cut.unattributed], [[], true]);
  const none = V.specOutcomes(ev([{ file: 'e2e/a.spec.ts', status: 'passed' }]), two, '.', 1);
  assert.deepEqual([[...none.passed], none.unattributed], [[], true]);
  const named = V.specOutcomes(ev([{ file: 'e2e/a.spec.ts', status: 'passed' }, { file: 'e2e/b.spec.ts', status: 'failed' }]), two, '.', 1);
  assert.deepEqual([[...named.passed], [...named.failed], named.unattributed], [['e2e/a.spec.ts'], ['e2e/b.spec.ts'], false]);
  // Review round 4: a pass line credits only the spec at its location (`file:line`, or Jest's `PASS <file>`), never a file
  // name in its title.
  const titled = V.specOutcomes('  ✓  1 [chromium] › e2e/a.spec.ts:3:1 › opens the link from b.spec.ts\n  1 passed\n', two, '.', 0);
  assert.deepEqual([...titled.passed], ['e2e/a.spec.ts']);
  assert.equal(V.passLocation('PASS src/cart/cart.test.ts (1.2 s)'), 'src/cart/cart.test.ts');
  assert.equal(V.passLocation('  ✓ keeps b.spec.ts rows'), null, 'a title with no location credits nothing');
  // A <path> runner names one spec: one start per spec, counted.
  const h = changeFixture({ specs: [TEST], e2e: BSPECS });
  changeChecks(h, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec);
  assert.deepEqual(readBatches(h.run, 'fe')[0].runner_starts, { e2e: 3, test: 1 });
});

test('plan 098 W10: the stack\'s build at this HEAD serves the Build row when it is the same build; the row\'s own build output is stamped', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const out = put(f.root, 'stack-build.txt', `HEAD ${HEAD}\n$ builder\nexit 0\nbuilt\n`);
  const fx = fakeExec(RED_AT_BASE);
  const r = checks(f, fx.exec, { buildOutput: out });
  assert.deepEqual(r.problems, []);
  assert.ok(!fx.calls.some((c) => c.cmd.startsWith('builder')), 'no second build');
  assert.match(finalOf(f.run), new RegExp(`\\| Build \\| builder \\| pass \\| exit 0 \\(the stack's build at ${H12}: `));
  assert.ok(r.notes.some((n) => /^reused the stack's build for the Build row/.test(n)));
  const g = fixture({ ledger: [BASELINE()] });
  const other = put(g.root, 'dev-build.txt', `HEAD ${HEAD}\n$ builder --dev\nexit 0\n`);
  const gx = fakeExec(RED_AT_BASE);
  const outDir = tmp();
  const gr = checks(g, gx.exec, { buildOutput: other, outDir });
  assert.ok(gx.calls.some((c) => c.cmd === 'builder'), 'another build: the row builds');
  assert.ok(gr.notes.some((n) => /does not serve the Build row: it ran `builder --dev`, the bound build is `builder`: not the same build/.test(n)), gr.notes.join(' | '));
  assert.ok(fs.readFileSync(path.join(outDir, 'build-fe.txt'), 'utf8').startsWith(`HEAD ${HEAD}\n$ builder\nexit 0\n`));
});

test('plan 098 W5: an environment trap stops the batch at its first occurrence and is reported as environment, not as a result', T, () => {
  const f = batchFx();
  const refused = { code: 1, out: 'page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:4200/\n' };
  const fx = fakeExec({ 'browser-run': (cmd) => (cmd.includes('e2e/a.spec.ts') ? { code: 0, out: '1 passed\n' } : refused) });
  const r = changeChecks(f, fx.exec);
  assert.equal(runsOf(fx, 'e2e/c.spec.ts').length, 0, 'the batch stopped at b');
  const said = r.problems.join('\n');
  assert.match(said, /^environment: net::ERR_CONNECTION_REFUSED in e2e\/b\.spec\.ts: the batch stopped at its first occurrence; 2 spec\(s\) have no result/m);
  assert.doesNotMatch(said, /Spec e2e\/b\.spec\.ts: 0\/1 green/, 'not a result of the spec');
  const [rec] = readBatches(f.run, 'fe');
  assert.equal(rec.specs['e2e/b.spec.ts'].env, true);
  assert.equal(rec.specs['e2e/c.spec.ts'].env, true);
  assert.equal(rec.green, false);
  rerun(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec);
  assert.deepEqual(readBatches(f.run, 'fe')[1].flaky, [], 'an environment failure then a pass is no flake');
  // A trap the project records (bindings.env_traps).
  const g = changeFixture({ project: `${E2E_PROJECT}  env_traps: ["property switch did not settle"]\n`, e2e: BSPECS });
  const gx = fakeExec({ 'browser-run': (cmd) => (cmd.includes('e2e/a.spec.ts') ? { code: 1, out: 'Error: property switch did not settle in 30s\n' } : { code: 0, out: '1 passed\n' }) });
  const gr = changeChecks(g, gx.exec);
  assert.equal(runsOf(gx, 'e2e/b.spec.ts').length, 0);
  assert.match(gr.problems.join('\n'), /environment: property switch did not settle in e2e\/a\.spec\.ts/);
});

test('plan 098 W7: a malformed call is refused before any check runs, and no record changes', T, () => {
  const f = changeFixture({ e2e: ['e2e/orders.spec.ts', 'e2e/gone.spec.ts'] });
  fs.rmSync(path.join(f.tree, 'e2e', 'gone.spec.ts'));
  const fx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  const r = changeChecks(f, fx.exec, { final: true });
  assert.equal(r.refused, true);
  assert.match(r.problems.join('\n'), /Spec e2e\/gone\.spec\.ts: not found in the tree at HEAD/);
  assert.equal(ranTools(fx.calls).length, 0, 'no spec, test, type check, lint or build ran');
  assert.equal(fs.existsSync(path.join(f.run, 'evidence', 'final.md')), false);
  assert.equal(readBatches(f.run, 'fe').length, 0);
  assert.match(r.notes.join('\n'), /refused before any check ran: 1 malformed input/);
});

test('plan 098 W9: each command\'s ceiling follows its kind; --timeout-min sets them all', T, () => {
  const f = changeFixture({ specs: [TEST], e2e: ['e2e/orders.spec.ts'] });
  put(f.tree, 'src/cart/jest.config.ts', 'export default {};\n');
  const fx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  changeChecks(f, fx.exec);
  const min = (pred) => fx.calls.find(pred).timeoutMs / 60000;
  assert.equal(min((c) => c.cmd.startsWith('browser-run')), 15, 'one e2e spec');
  assert.equal(min((c) => c.cmd === `runner ${TEST}`), 15, 'one spec through test_cmd');
  assert.equal(min((c) => c.cmd === 'runner src/cart'), 30, 'a module run');
  assert.equal(min((c) => c.cmd.startsWith('tsc')), 30, 'a check');
  const sx = fakeExec();
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: sx.exec, outDir: tmp() });
  assert.equal(sx.calls.find((c) => c.cmd === 'runner --all').timeoutMs / 60000, 60, 'the suite');
  const g = changeFixture({ e2e: ['e2e/orders.spec.ts'] });
  const gx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  changeChecks(g, gx.exec, { timeoutMin: 5 });
  assert.deepEqual([...new Set(ranTools(gx.calls).map((c) => c.timeoutMs / 60000))], [5]);
});

test('plan 098 W8: the rows that need the stack run first, and the tool says the stack is no longer needed before the rest', T, () => {
  const f = changeFixture({ specs: [TEST], e2e: ['e2e/orders.spec.ts'] });
  const order = [];
  const fx = fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } });
  const exec = (cmd, o) => { order.push(cmd); return fx.exec(cmd, o); };
  const r = changeChecks(f, exec, { onStackFree: (m) => order.push(`STACK FREE: ${m}`) });
  const free = order.findIndex((x) => x.startsWith('STACK FREE'));
  assert.ok(free > order.findIndex((x) => x.startsWith('browser-run')), order.join(' | '));
  assert.ok(free < order.indexOf(`runner ${TEST}`) && free < order.findIndex((x) => x.startsWith('tsc')), order.join(' | '));
  assert.ok(r.notes.some((n) => /^stack no longer needed: the rows that need it \(1 e2e spec\(s\)\) are done/.test(n)));
});

test('plan 098 G2: --final with a list names every earlier green spec it leaves out, in the notes and the record', T, () => {
  const f = batchFx();
  changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec);
  const small = put(f.run, 'small.txt', 'e2e/a.spec.ts\n');
  const r = changeChecks(f, fakeExec({ 'browser-run': { code: 0, out: '1 passed\n' } }).exec, { final: true, e2e: small });
  assert.match(r.notes.join('\n'), /--final: the list leaves out 2 spec\(s\) green in earlier batches, which this final batch does not prove: e2e\/b\.spec\.ts, e2e\/c\.spec\.ts/);
  assert.deepEqual(finalBatch(f.run, 'fe', HEAD).record.dropped, ['e2e/b.spec.ts', 'e2e/c.spec.ts']);
});

test('plan 098 G3: when the repository is the module, the Related row names the indirect dependents it did not run', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  put(f.tree, 'package.json', '{}\n');
  const r = checks(f, fakeExec(RED_AT_BASE).exec);
  assert.match(finalOf(f.run), /\| Related tests \| [^|]+ \| pass \| [^|]*; indirect dependents not run: the repository is the module of src\/cart\/cart\.ts, src\/cart\/cart\.test\.ts, so only the tests that import a changed file directly ran \(§8 T-B1\) \|/);
  assert.ok(r.notes.some((n) => /^Related tests: indirect dependents not run/.test(n)), r.notes.join(' | '));
  const g = fixture({ ledger: [BASELINE()] });
  checks(g, fakeExec(RED_AT_BASE).exec);
  assert.doesNotMatch(finalOf(g.run), /indirect dependents/);
});

test('plan 098 G1: the edited existing tests are a line of the verify block the review reads, whether the Related row ran or stood', T, () => {
  const f = fixture({ ledger: [BASELINE()] });
  const answers = { ...RED_AT_BASE, diff: ['src/cart/cart.ts', TEST, 'src/cart/totals.test.ts'], modified: ['src/cart/cart.ts', 'src/cart/totals.test.ts'] };
  checks(f, fakeExec(answers).exec);
  const line = /^Edited existing tests: src\/cart\/totals\.test\.ts \(T-B6, R-TEST-03: the review reads each\)$/m;
  assert.match(finalOf(f.run), line);
  assert.ok(checks(f, fakeExec(answers).exec).reused.some((x) => x.check === 'Related tests'), 'the Related row stood');
  assert.match(finalOf(f.run), line);
  verifySuite({ run: f.run, repo: 'fe', project: f.projectFile, exec: fakeExec().exec, outDir: tmp() });
  assert.match(finalOf(f.run), line, 'the suite rewrite keeps it');
});

test('plan 098 D5 (review H3, L12): a spec counts green from a shared start only when the output shows its own test ran and passed; else it runs alone', T, () => {
  // Exit 0, but c ran no test (an \`.only\` elsewhere, a bail, no match): c runs alone.
  const f = changeFixture({ project: FILES_PROJECT, e2e: BSPECS });
  const fx = fakeExec({ 'browser-run': (cmd) => (cmd.split(' ').length > 2 ? { code: 0, out: '  ✓  1 [chromium] › e2e/a.spec.ts:3:1 › case\n  ✓  2 [chromium] › e2e/b.spec.ts:3:1 › case\n  2 passed\n' } : { code: 1, out: 'Error: No tests found\n' }) });
  const r = changeChecks(f, fx.exec);
  assert.deepEqual(fx.calls.filter((c) => c.cmd.startsWith('browser-run')).map((c) => c.cmd), ['browser-run e2e/a.spec.ts e2e/b.spec.ts e2e/c.spec.ts', 'browser-run e2e/c.spec.ts']);
  const [rec] = readBatches(f.run, 'fe');
  assert.deepEqual(Object.fromEntries(Object.entries(rec.specs).map(([p, x]) => [p, x.status])), { 'e2e/a.spec.ts': 'pass', 'e2e/b.spec.ts': 'pass', 'e2e/c.spec.ts': 'fail' });
  assert.match(r.notes.join('\n'), /shows no test that ran for 1 of them \(e2e\/c\.spec\.ts\): each runs alone/);
  // The kit's evidence file names each test's file and status.
  const ev = put(tmp(), 'evidence.json', JSON.stringify({ tests: [{ file: 'e2e\\a.spec.ts:3', status: 'passed' }, { file: 'e2e/b.spec.ts:4', status: 'failed' }, { file: 'e2e/c.spec.ts:5', status: 'interrupted' }] }));
  const o = V.specOutcomes(`failed e2e/b.spec.ts case: boom\n1 passed, 1 failed\nevidence: ${ev}\n`, BSPECS, '.');
  assert.deepEqual([[...o.passed], [...o.failed]], [['e2e/a.spec.ts'], ['e2e/b.spec.ts']], 'an interrupted test proves nothing: c runs alone');
  // Two specs where one path ends in the other: a line naming the shorter one is ambiguous, and proves neither.
  const two = ['e2e/a.spec.ts', 'web/e2e/a.spec.ts'];
  assert.deepEqual([...V.specOutcomes('  ✓  1 [chromium] › e2e/a.spec.ts:3:1 › case\n', two, '.').passed], []);
  assert.equal(V.failedSpecsOf('  1) [chromium] › e2e/a.spec.ts:3:1 › case\n  1 failed\n', two, '.'), null);
});
