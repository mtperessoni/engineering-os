// Offline tests for tools/run-state/check.mjs (plan 064 slice 2): a command that records itself.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseCounts, failureLines, treeOf, shellOf } from './check.mjs';
import { checkEntry } from './ledger.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'check.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-check-')); made.push(d); return d; };
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', windowsHide: true });
function repo() {
  const d = tmp();
  git(d, 'init', '-q');
  git(d, 'config', 'user.name', 'T'); git(d, 'config', 'user.email', 't@example.invalid');
  fs.writeFileSync(path.join(d, 'a.txt'), 'one\n');
  git(d, 'add', 'a.txt'); git(d, 'commit', '-q', '-m', 'init');
  return d;
}
function runDir() { const d = path.join(tmp(), 'bug-resolution-r1'); fs.mkdirSync(d); return d; }
const ledger = (run) => fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
function check(run, repoDir, args, extra = {}) {
  const t = extra.tmp ?? tmp();
  return spawnSync(process.execPath, [SCRIPT, run, '--cwd', repoDir, ...args], { encoding: 'utf8', env: { ...process.env, EOS_TMP: t }, windowsHide: true, timeout: 25000 });
}
const NODE = `"${process.execPath}"`;

test('parseCounts reads jest, vitest, playwright, node:test, tsc and eslint', T, () => {
  assert.deepEqual(parseCounts('Test Suites: 1 failed, 2 passed, 3 total\nTests:       2 failed, 10 passed, 12 total\n'), { tool: 'jest', failed: 2, passed: 10, total: 12 });
  assert.deepEqual(parseCounts(' Test Files  1 failed | 3 passed (4)\n      Tests  2 failed | 10 passed | 1 skipped (13)\n'), { tool: 'vitest', failed: 2, passed: 10, skipped: 1, total: 13 });
  assert.deepEqual(parseCounts('  1 failed\n  9 passed (5.2s)\n  2 skipped\n'), { tool: 'playwright', failed: 1, passed: 9, skipped: 2 });
  assert.deepEqual(parseCounts('# tests 7\n# pass 6\n# fail 1\n# skipped 0\n'), { tool: 'node:test', total: 7, passed: 6, failed: 1, skipped: 0 });
  assert.deepEqual(parseCounts('ℹ tests 4\nℹ pass 4\nℹ fail 0\n'), { tool: 'node:test', total: 4, passed: 4, failed: 0 });
  assert.deepEqual(parseCounts('src/a.ts(1,2): error TS2322: x\nsrc/b.ts(3,4): error TS2345: y\nFound 2 errors in 2 files.\n'), { tool: 'tsc', errors: 2 });
  assert.deepEqual(parseCounts('\u001b[31m✖ 5 problems (3 errors, 2 warnings)\u001b[0m\n'), { tool: 'eslint', errors: 3, warnings: 2 });
  assert.deepEqual(parseCounts('nothing a reporter prints\n'), {});
});

test('failureLines keeps at most 20 lines, and the tail when nothing matches a failure', T, () => {
  const many = Array.from({ length: 50 }, (_, i) => `FAIL test ${i}`).join('\n');
  assert.equal(failureLines(many, 1).length, 20);
  assert.deepEqual(failureLines('all good\n', 0), []);
  const tail = failureLines(Array.from({ length: 30 }, (_, i) => `line ${i}`).join('\n'), 1);
  assert.equal(tail.length, 10); assert.equal(tail.at(-1), 'line 29');
});

test('a passing command writes its evidence line, its raw output outside the run, and exits 0', T, () => {
  const run = runDir(); const r = repo(); const t = tmp();
  const res = check(run, r, ['--id', 'E-S1-1', '--', 'node', '-e', 'console.log("hello")'], { tmp: t });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /exit 0/);
  const [e] = ledger(run);
  assert.equal(e.kind, 'evidence'); assert.equal(e.id, 'E-S1-1'); assert.equal(e.status, 'confirmed');
  assert.equal(e.evidence_kind, 'check'); assert.equal(e.exit_code, 0);
  assert.match(e.artifact, /^digest: node -e/); assert.match(e.command, /^node -e/);
  assert.equal(e.tree.id, treeOf(r).id, 'the tree is the content id of the repository');
  assert.deepEqual(checkEntry('evidence', (({ ts, kind, ...f }) => f)(e)), []);
  const raw = path.join(t, 'eos', path.basename(run), 'E-S1-1.txt');
  assert.match(fs.readFileSync(raw, 'utf8'), /hello/);
  assert.deepEqual(fs.readdirSync(run).sort(), ['ledger.jsonl'], 'nothing else lands in the run');
});

test('a failing command keeps its exit code, records refuted, and prints its failures', T, () => {
  const run = runDir(); const r = repo();
  const res = check(run, r, ['--id', 'E-S2', '--', 'node', '-e', 'for(let i=0;i!=40;i++)console.log("FAIL case "+i);process.exit(3)']);
  assert.equal(res.status, 3);
  assert.ok(res.stdout.split('\n').filter((l) => /FAIL case/.test(l)).length <= 20);
  const [e] = ledger(run);
  assert.equal(e.status, 'refuted'); assert.equal(e.exit_code, 3); assert.match(e.claim, /exit 3/);
});

test('--expect-fail records a red run as confirmed, and --step rides on the same call', T, () => {
  const run = runDir(); const r = repo();
  const res = check(run, r, ['--id', 'E-R', '--expect-fail', '--step', 'S9', '--next', 'S10', '--', 'node', '-e', 'process.exit(1)']);
  assert.equal(res.status, 1);
  const [e, s] = ledger(run);
  assert.equal(e.status, 'confirmed');
  assert.deepEqual([s.kind, s.step, s.result, s.next], ['step', 'S9', 'done', 'S10']);
});

test('the tree is the content id: it moves with a tracked, untracked or binary change and never touches the real index', T, () => {
  const r = repo();
  const idx = path.join(r, '.git', 'index');
  const before = fs.readFileSync(idx);
  const a = treeOf(r);
  assert.match(a.id, /^[0-9a-f]{40}$/);
  assert.equal(treeOf(r).id, a.id, 'same content, same id');
  fs.writeFileSync(path.join(r, 'a.txt'), 'two\n');
  const b = treeOf(r);
  fs.writeFileSync(path.join(r, 'new.txt'), 'x\n');
  const c = treeOf(r);
  fs.writeFileSync(path.join(r, 'blob.bin'), Buffer.from([0, 1, 2, 255, 0]));
  const d = treeOf(r);
  fs.writeFileSync(path.join(r, 'blob.bin'), Buffer.from([0, 1, 2, 254, 0]));
  const e = treeOf(r);
  assert.equal(new Set([a.id, b.id, c.id, d.id, e.id]).size, 5, 'each change is a new tree, an untracked and a binary file included');
  assert.ok(before.equals(fs.readFileSync(idx)), 'the real index is byte for byte the same');
  assert.equal(git(r, 'diff', '--cached', '--name-only').stdout, '', 'no git add');
  assert.equal(git(r, 'stash', 'list').stdout, '');
  assert.equal(treeOf(tmp()), null, 'not a repository');
});

test('a commit that changes no file keeps the tree, so --same still matches; a staged change counts as content', T, () => {
  const r = repo();
  fs.writeFileSync(path.join(r, 'a.txt'), 'two\n');
  const before = treeOf(r);
  git(r, 'add', 'a.txt'); git(r, 'commit', '-q', '-m', 'second');
  assert.equal(treeOf(r).id, before.id, 'HEAD moved, the content did not');
  git(r, 'commit', '-q', '--allow-empty', '-m', 'empty');
  assert.equal(treeOf(r).id, before.id);
  const staged = treeOf(r);
  fs.writeFileSync(path.join(r, 'a.txt'), 'three\n'); git(r, 'add', 'a.txt');
  assert.notEqual(treeOf(r).id, staged.id);
});

test('--lines writes the line to the file instead of the ledger', T, () => {
  const run = runDir(); const r = repo(); const f = path.join(tmp(), 'sub-lines.txt');
  const res = check(run, r, ['--id', 'E-L', '--lines', f, '--', 'node', '-e', '0']);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false);
  const [kind, json] = [fs.readFileSync(f, 'utf8').split(/ (.*)/s)[0], fs.readFileSync(f, 'utf8').split(/ (.*)/s)[1]];
  assert.equal(kind, 'evidence'); assert.equal(JSON.parse(json).id, 'E-L');
});

test('--same says whether a passing line already holds this tree for this command', T, () => {
  const run = runDir(); const r = repo();
  const same = () => spawnSync(process.execPath, [SCRIPT, '--same', run, '--tree', '--cwd', r, '--', 'node', '-e', '0'], { encoding: 'utf8', windowsHide: true, timeout: 25000 });
  assert.equal(same().status, 1, 'nothing recorded yet');
  check(run, r, ['--id', 'E-A', '--', 'node', '-e', '0']);
  const hit = same();
  assert.equal(hit.status, 0); assert.match(hit.stdout, /E-A/);
  fs.writeFileSync(path.join(r, 'a.txt'), 'changed\n');
  assert.equal(same().status, 1, 'the tree changed');
});

test('--same ignores a failing line and another command', T, () => {
  const run = runDir(); const r = repo();
  check(run, r, ['--id', 'E-F', '--', 'node', '-e', 'process.exit(1)']);
  check(run, r, ['--id', 'E-G', '--', 'node', '-e', '1']);
  const same = (...cmd) => spawnSync(process.execPath, [SCRIPT, '--same', run, '--tree', '--cwd', r, '--', ...cmd], { encoding: 'utf8', windowsHide: true, timeout: 25000 }).status;
  assert.equal(same('node', '-e', 'process.exit(1)'), 1);
  assert.equal(same('node', '-e', '2'), 1);
  assert.equal(same('node', '-e', '1'), 0);
});

test('--same still matches after a commit that changes no file, and the newest line of the command on the tree decides', T, () => {
  const run = runDir(); const r = repo(); const t = tmp();
  const flag = path.join(t, 'flag.txt'); const script = path.join(t, 'probe.js');
  fs.writeFileSync(script, `process.exit(require('fs').existsSync(${JSON.stringify(flag)}) ? 1 : 0);`);
  const same = () => spawnSync(process.execPath, [SCRIPT, '--same', run, '--tree', '--cwd', r, '--', 'node', script], { encoding: 'utf8', windowsHide: true, timeout: 25000 });
  fs.writeFileSync(path.join(r, 'a.txt'), 'two\n');
  assert.equal(check(run, r, ['--id', 'E-1', '--', 'node', script]).status, 0);
  git(r, 'add', 'a.txt'); git(r, 'commit', '-q', '-m', 'commit what the check ran on');
  const hit = same();
  assert.equal(hit.status, 0, 'the commit moved HEAD, not the content'); assert.match(hit.stdout, /E-1/);
  fs.writeFileSync(flag, 'x');
  assert.equal(check(run, r, ['--id', 'E-2', '--', 'node', script]).status, 1, 'the same command fails on the same tree');
  const after = same();
  assert.equal(after.status, 1, 'an earlier pass does not outvote the newest line'); assert.match(after.stdout, /E-2/);
  fs.rmSync(flag);
  assert.equal(check(run, r, ['--id', 'E-3', '--', 'node', script]).status, 0);
  assert.match(same().stdout, /E-3/);
});

const waitFor = async (fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };

test('--background returns at once with the started line; the one run writes the evidence and the stopped line', T, async () => {
  const run = runDir(); const r = repo(); const t = tmp();
  const counter = path.join(t, 'count.txt'); const script = path.join(t, 'work.js');
  fs.writeFileSync(script, `require('fs').appendFileSync(${JSON.stringify(counter)}, 'run\\n'); console.log('# tests 3\\n# pass 3\\n# fail 0');`);
  const res = check(run, r, ['--id', 'E-suite', '--background', '--step', 'S5', '--', 'node', script]);
  assert.equal(res.status, 0, res.stderr); assert.match(res.stdout, /started in the background/);
  const pid = Number(/pid (\d+)/.exec(res.stdout)[1]);
  const rows = () => { try { return ledger(run); } catch { return []; } };
  assert.equal(rows()[0].event, 'started', 'the started line is written before the command ends'); assert.equal(rows()[0].pid, pid);
  assert.ok(await waitFor(() => rows().some((x) => x.kind === 'process' && x.event === 'stopped')), 'the stopped line lands');
  const [started, ev, step, stopped] = rows();
  assert.deepEqual([started.kind, ev.kind, ev.id, ev.status, ev.exit_code, ev.counts.passed, step.kind, stopped.kind, stopped.event, stopped.pid], ['process', 'evidence', 'E-suite', 'confirmed', 0, 3, 'step', 'process', 'stopped', pid]);
  assert.match(ev.tree.id, /^[0-9a-f]{40}$/);
  assert.equal(fs.readFileSync(counter, 'utf8'), 'run\n', 'the command ran once');
  const same = spawnSync(process.execPath, [SCRIPT, '--same', run, '--tree', '--cwd', r, '--', 'node', script], { encoding: 'utf8', windowsHide: true, timeout: 25000 });
  assert.equal(same.status, 0, 'a later check --same reads it; nothing reruns'); assert.equal(fs.readFileSync(counter, 'utf8'), 'run\n');
});

test('--background with a relative run folder and lines file, from another folder than --cwd, still lands its lines', T, async () => {
  const run = runDir(); const r = repo(); const t = tmp();
  // A flag that takes no value (--expect-fail) right before the relative run folder, and a red run it expects.
  const script = path.join(t, 'ok.js'); fs.writeFileSync(path.join(t, 'red.js'), "console.log('# tests 1\\n# pass 0\\n# fail 1'); process.exit(1);");
  const res = spawnSync(process.execPath, [SCRIPT, '--expect-fail', path.basename(run), '--cwd', r, '--lines', 'lines.txt', '--id', 'E-rel', '--background', '--', 'node', script.replace('ok.js', 'red.js')], { cwd: path.dirname(run), encoding: 'utf8', env: { ...process.env, EOS_TMP: t }, windowsHide: true, timeout: 25000 });
  assert.equal(res.status, 0, res.stderr + res.stdout);
  assert.match(res.stdout, /lines\.txt/, 'with --lines the wait hint names the lines file, not the ledger');
  const lines = path.join(path.dirname(run), 'lines.txt');
  const rows = () => { try { return fs.readFileSync(lines, 'utf8').split('\n').filter(Boolean); } catch { return []; } };
  assert.ok(await waitFor(() => rows().some((l) => l.startsWith('process ') && l.includes('"stopped"'))), 'the child resolved the relative paths from the caller, not from --cwd');
  assert.ok(rows().some((l) => l.startsWith('evidence ') && l.includes('"E-rel"')));
});

test('the command runs in bash when it is installed, so VAR=1 cmd works; the platform shell otherwise', T, () => {
  const r = repo(); const run = runDir();
  const probe = 'process.exit(process.env.EOS_PROBE === "1" ? 0 : 1)';
  if (shellOf()) {
    const res = check(run, r, ['--id', 'E-B', '--', `EOS_PROBE=1 ${NODE} -e '${probe}'`]);
    assert.equal(res.status, 0, res.stdout + res.stderr);
  }
  const plain = spawnSync(process.execPath, [SCRIPT, run, '--cwd', r, '--id', 'E-P', '--', 'node', '-e', '0'], { encoding: 'utf8', windowsHide: true, timeout: 25000, env: { ...process.env, EOS_TMP: tmp(), EOS_CHECK_SHELL: 'platform' } });
  assert.equal(plain.status, 0, plain.stdout + plain.stderr);
  assert.match(fs.readFileSync(SCRIPT, 'utf8'), /Git Bash or bash/, 'the usage text says which shell');
});

test('a usage error is not the command exit code', T, () => {
  const run = runDir(); const r = repo();
  const res = check(run, r, ['--id', 'E-U']);
  assert.equal(res.status, 125); assert.match(res.stderr, /usage/);
});
