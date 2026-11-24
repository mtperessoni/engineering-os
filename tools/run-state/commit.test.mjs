// Offline tests for tools/run-state/commit.mjs (plan 064 slice 2): a commit that writes its own side_effect line.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'commit.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-commit-')); made.push(d); return d; };
const git = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8', windowsHide: true });
function repo() {
  const d = tmp();
  git(d, 'init', '-q', '-b', 'feat-x');
  git(d, 'config', 'user.name', 'T'); git(d, 'config', 'user.email', 't@example.invalid');
  for (const f of ['a.txt', 'b.txt', 'c.txt']) fs.writeFileSync(path.join(d, f), `${f}\n`);
  git(d, 'add', '.'); git(d, 'commit', '-q', '-m', 'init');
  return d;
}
const runDir = () => { const d = path.join(tmp(), 'bug-resolution-r1'); fs.mkdirSync(d); return d; };
const ledger = (run) => fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const commit = (cwd, run, ...args) => spawnSync(process.execPath, [SCRIPT, run, '--cwd', cwd, ...args], { encoding: 'utf8', windowsHide: true, timeout: 25000 });

test('a commit made while the shared index is locked records the commit and fails loudly, naming the paths to stage', T, () => {
  const r = repo(); const run = runDir(); const msg = path.join(tmp(), 'msg.txt');
  fs.writeFileSync(msg, 'Fix\n');
  fs.writeFileSync(path.join(r, 'a.txt'), 'changed a\n');
  const lock = path.join(r, '.git', 'index.lock');
  fs.writeFileSync(lock, '');
  try {
    const res = commit(r, run, '--message', msg, '--repo', 'fe', '--change', 'fix-1', '--', 'a.txt');
    assert.notEqual(res.status, 0, 'a stale shared index is never reported as success');
    assert.match(res.stderr, /shared index/); assert.match(res.stderr, /git add -- a\.txt/);
    const sha = git(r, 'rev-parse', 'HEAD').stdout.trim();
    const [e] = ledger(run);
    assert.equal(e.host_id, sha, 'the commit happened, so its side_effect line is written');
  } finally { fs.rmSync(lock, { force: true }); }
});

test('commits only the given paths, even with another change staged, message from the file', T, () => {
  const r = repo(); const run = runDir(); const msg = path.join(tmp(), 'msg.txt');
  fs.writeFileSync(msg, 'Fix the thing\n\nBody line.\n\nCo-Authored-By: X <x@example.invalid>\n');
  fs.writeFileSync(path.join(r, 'a.txt'), 'changed a\n');
  fs.writeFileSync(path.join(r, 'new.txt'), 'new\n');
  fs.writeFileSync(path.join(r, 'c.txt'), 'changed c (another executor)\n');
  git(r, 'add', 'c.txt');
  const res = commit(r, run, '--message', msg, '--repo', 'fe', '--change', 'fix-1', '--', 'a.txt', 'new.txt');
  assert.equal(res.status, 0, res.stderr + res.stdout);
  assert.deepEqual(git(r, 'show', '--name-only', '--format=', 'HEAD').stdout.trim().split('\n').sort(), ['a.txt', 'new.txt']);
  assert.equal(git(r, 'log', '-1', '--format=%B').stdout.trim(), fs.readFileSync(msg, 'utf8').trim());
  assert.equal(git(r, 'diff', '--cached', '--name-only').stdout.trim(), 'c.txt', 'the other staged change stays staged');
  const [e] = ledger(run);
  assert.equal(e.kind, 'side_effect'); assert.equal(e.action, 'commit');
  assert.equal(e.target, 'fe@feat-x#fix-1');
  assert.equal(e.host_id, git(r, 'rev-parse', 'HEAD').stdout.trim());
});

test('--lines writes the line to the file; --step rides on the commit', T, () => {
  const r = repo(); const run = runDir(); const msg = path.join(tmp(), 'm.txt'); const f = path.join(tmp(), 'sub-lines.txt');
  fs.writeFileSync(msg, 'Change b\n'); fs.writeFileSync(path.join(r, 'b.txt'), 'x\n');
  const res = commit(r, run, '--message', msg, '--repo', 'fe', '--change', 'AC-1', '--lines', f, '--step', 'B4', '--next', 'B5', '--', 'b.txt');
  assert.equal(res.status, 0, res.stderr);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false);
  const rows = fs.readFileSync(f, 'utf8').trim().split('\n');
  assert.equal(rows.length, 2);
  assert.match(rows[0], /^side_effect \{"action":"commit","target":"fe@feat-x#AC-1","host_id":"[0-9a-f]{40}"\}$/);
  assert.match(rows[1], /^step \{"step":"B4","result":"done","next":"B5"\}$/);
});

test('a refused commit writes no line and exits non-zero; a missing path or message is a usage error', T, () => {
  const r = repo(); const run = runDir(); const msg = path.join(tmp(), 'm.txt');
  fs.writeFileSync(msg, 'Nothing changed\n');
  const none = commit(r, run, '--message', msg, '--repo', 'fe', '--change', 'x', '--', 'a.txt');
  assert.notEqual(none.status, 0);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false);
  assert.equal(commit(r, run, '--message', msg, '--repo', 'fe', '--change', 'x').status, 2, 'no paths');
  assert.equal(commit(r, run, '--repo', 'fe', '--change', 'x', '--', 'a.txt').status, 2, 'no message file');
  assert.equal(commit(r, run, '--message', path.join(tmp(), 'absent.txt'), '--repo', 'fe', '--change', 'x', '--', 'a.txt').status, 2, 'message file absent');
});

test('a commit git refuses (a failing pre-commit hook) leaves the shared index byte for byte as it was, other sessions\' staged work included', T, () => {
  const r = repo(); const run = runDir(); const msg = path.join(tmp(), 'm.txt');
  fs.writeFileSync(msg, 'Refused\n');
  fs.writeFileSync(path.join(r, 'c.txt'), 'another session staged this\n'); git(r, 'add', 'c.txt');
  fs.writeFileSync(path.join(r, 'a.txt'), 'changed a\n');
  fs.writeFileSync(path.join(r, 'new.txt'), 'new\n');
  const hook = path.join(r, '.git', 'hooks', 'pre-commit');
  fs.writeFileSync(hook, '#!/bin/sh\necho refused by the hook >&2\nexit 1\n', { mode: 0o755 });
  const idx = path.join(r, '.git', 'index'); const before = fs.readFileSync(idx);
  const head = git(r, 'rev-parse', 'HEAD').stdout;
  const res = commit(r, run, '--message', msg, '--repo', 'fe', '--change', 'x', '--', 'a.txt', 'new.txt');
  assert.notEqual(res.status, 0); assert.match(res.stderr, /shared index is untouched/);
  assert.ok(before.equals(fs.readFileSync(idx)), 'the index file is byte for byte the same: nothing staged, nothing unstaged');
  assert.equal(git(r, 'diff', '--cached', '--name-only').stdout.trim(), 'c.txt');
  assert.equal(git(r, 'rev-parse', 'HEAD').stdout, head);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false, 'no line written');
});

test('after a commit the shared index holds the committed paths, so git status shows no leftover of them', T, () => {
  const r = repo(); const run = runDir(); const msg = path.join(tmp(), 'm.txt');
  fs.writeFileSync(msg, 'Change\n');
  fs.writeFileSync(path.join(r, 'a.txt'), 'changed a\n'); fs.writeFileSync(path.join(r, 'new.txt'), 'new\n'); fs.rmSync(path.join(r, 'b.txt'));
  fs.writeFileSync(path.join(r, 'c.txt'), 'c changed, not committed\n');
  const res = commit(r, run, '--message', msg, '--repo', 'fe', '--change', 'x', '--', 'a.txt', 'new.txt', 'b.txt');
  assert.equal(res.status, 0, res.stderr);
  assert.deepEqual(git(r, 'show', '--name-status', '--format=', 'HEAD').stdout.trim().split('\n').map((l) => l.replace('\t', ' ')).sort(), ['A new.txt', 'D b.txt', 'M a.txt']);
  assert.equal(git(r, 'status', '--porcelain').stdout.trim(), 'M c.txt', 'only the path that was not committed is left');
});
