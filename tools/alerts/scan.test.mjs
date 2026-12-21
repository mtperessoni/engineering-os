// Tests for tools/alerts/scan.mjs: the proofs behind every kill and removal of /alert-resolution. The cases are the ones
// the audit of 2026-11-09 found on this machine. Offline: fake process tables, and a throwaway git repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { routeOf, isParked, sessionProcess, proveRegistered, findOrphans, proveWorktree, usersOf, removeWorktree, stopProcess, idleMinutes, summary, act, worktreeFacts, parsePs, processTable, scheduledTasks } from './scan.mjs';

import { useScanSignatures } from './scan.mjs';
// A machine's own images, folders and files are rows of its list, here a fixture file read the way the tool reads the Vault's.
const MACHINE_SCAN = fs.readFileSync(path.join(import.meta.dirname, 'fixtures', 'scan-signatures.txt'), 'utf8');
useScanSignatures(MACHINE_SCAN);

const T = { timeout: 30000 };
const NOW = Date.parse('2026-11-09T12:00:00Z');
const min = (n) => NOW - n * 60000;
const proc = (pid, ppid, name, cmd, age, mb = 50) => ({ pid, ppid, name, cmd, startedMs: min(age), mb });
const table = (...ps) => new Map(ps.map((p) => [p.pid, p]));

test('route: each alert goes to its process, and an unknown one to investigation', T, () => {
  assert.equal(routeOf({ id: 'ALR-WORKTREE' }), 'worktrees');
  assert.equal(routeOf({ id: 'ALR-PROCESS' }), 'processes');
  for (const id of ['ALR-STALE', 'ALR-STUCK', 'ALR-LEDGER']) assert.equal(routeOf({ id }), 'stale-runs', id);
  for (const id of ['ALR-BUDGET', 'ALR-WAITING']) assert.equal(routeOf({ id }), 'report', id);
  assert.equal(routeOf({ id: 'ALR-SOMETHING-NEW' }), 'investigate');
});

test('route: a red check or failed agent is investigated only when no live session owns it', T, () => {
  for (const id of ['ALR-RED', 'ALR-AGENT']) {
    assert.equal(routeOf({ id }, { live: false }), 'investigate', id);
    assert.equal(routeOf({ id }, { live: true }), 'report', id);
  }
});

test('route: context goes to idle-sessions only for a tab that finished and waits for nobody', T, () => {
  assert.equal(routeOf({ id: 'ALR-CONTEXT' }, { status: 'idle', waits: false }), 'idle-sessions');
  assert.equal(routeOf({ id: 'ALR-CONTEXT' }, { status: 'busy', waits: false }), 'report');
  assert.equal(routeOf({ id: 'ALR-CONTEXT' }, { status: 'idle', waits: true }), 'report');
});

test('registered process: a dead PID is only recorded as stopped', T, () => {
  assert.equal(proveRegistered({ pid: 10, command: 'npm start', ts: min(90) }, null, { now: NOW }).verdict, 'mark-stopped');
});

test('registered process: alive, same start and same command, stopped alone', T, () => {
  const p = proc(10, 1, 'node.exe', 'node zorkmods/zorkserve/bin/zorkserve.js --port 3000', 90);
  assert.equal(proveRegistered({ pid: 10, command: 'zorkserve dev server on port 3000', ts: min(89) }, p, { sessionLive: false }).verdict, 'stop');
});

test('review 1: a process a live session may still hold is never stopped, however good the rest of the proof', T, () => {
  const p = proc(10, 1, 'node.exe', 'node zorkserve.js', 90);
  const e = { pid: 10, command: 'zorkserve', ts: min(89) };
  assert.equal(proveRegistered(e, p, { sessionLive: true }).verdict, 'keep');
  assert.equal(proveRegistered(e, p, { sessionLive: null }).verdict, 'ask', 'nobody can say whose it is');
  assert.equal(proveRegistered({ task_id: 'b1', command: 'jest', ts: min(90) }, null, { sessionLive: null }).verdict, 'ask', 'an unstamped job is not proved dead');
});

test('review 2: a dead PID is recorded as stopped even with an open tab on the run; only the running are held', T, () => {
  assert.equal(proveRegistered({ pid: 10, command: 'zorkserve', ts: min(89) }, null, { sessionLive: true }).verdict, 'mark-stopped');
});

test('review 2: a command with only common words is compared on them, not called a stranger', T, () => {
  const p = proc(10, 1, 'node.exe', 'node C:\\x\\npm-cli.js run dev', 90);
  assert.equal(proveRegistered({ pid: 10, command: 'npm run dev', ts: min(89) }, p, { sessionLive: false }).verdict, 'stop');
  const other = proc(10, 1, 'Spotify.exe', 'Spotify.exe', 90);
  assert.equal(proveRegistered({ pid: 10, command: 'npm run dev', ts: min(89) }, other, { sessionLive: false }).verdict, 'ask');
});

test('review 2: a PID a run\'s proof keeps is never offered as an orphan', T, () => {
  const t = table(proc(40, 999, 'node.exe', 'node zorkserve.js', 200));
  assert.deepEqual(findOrphans(t, { now: NOW, sessionPids: new Set(), busyRepos: [], held: new Set([40]) }), []);
});

test('review 2: answers do not outlive their map: the refusal says to ask again', T, async () => {
  const old = { generated: new Date(Date.now() - 2 * 3600000).toISOString(), items: [] };
  const [line] = await act(old, ['s1'], { yes: true, procs: new Map(), reg: [] });
  assert.match(line, /ask the owner again/);
  assert.match(line, /ids change/);
});

test('review 1: words of a path prove nothing about a command', T, () => {
  const p = proc(10, 1, 'node.exe', 'C:\\Users\\me\\Projects\\other\\node.exe app.js', 90);
  assert.equal(proveRegistered({ pid: 10, command: 'zorkserve at C:\\Users\\me\\Projects\\x', ts: min(89) }, p, { sessionLive: false }).verdict, 'ask');
});

test('commit: a folder at the drive root is said by every path under it, so it proves nothing about a command', T, () => {
  const p = proc(10, 1, 'node.exe', 'C:\\Acme\\other\\node.exe app.js', 90);
  assert.equal(proveRegistered({ pid: 10, command: 'cd C:\\Acme\\repo && zorkserve', ts: min(89) }, p, { sessionLive: false }).verdict, 'ask');
  const same = proc(10, 1, 'node.exe', 'C:\\Acme\\repo\\zorkmods\\zorkserve.js', 90);
  assert.equal(proveRegistered({ pid: 10, command: 'cd C:\\Acme\\repo && zorkserve', ts: min(89) }, same, { sessionLive: false }).verdict, 'stop');
});

test('registered process: a reused PID is never stopped', T, () => {
  const later = proc(10, 1, 'node.exe', 'node zorkserve.js', 5);
  assert.equal(proveRegistered({ pid: 10, command: 'zorkserve dev server', ts: min(600) }, later, { sessionLive: false }).verdict, 'ask');
  const other = proc(10, 1, 'Spotify.exe', 'Spotify.exe --autostart', 90);
  assert.equal(proveRegistered({ pid: 10, command: 'zorkserve dev server', ts: min(89) }, other, { sessionLive: false }).verdict, 'ask');
});

test('registered process: a ledger time that cannot be read is an answer, never a kill', T, () => {
  const p = proc(10, 1, 'node.exe', 'node zorkserve.js', 90);
  assert.equal(proveRegistered({ pid: 10, command: 'zorkserve', ts: 'not a date' }, p, { sessionLive: false }).verdict, 'ask');
  assert.equal(proveRegistered({ pid: 10, command: 'zorkserve', ts: new Date(min(89)).toISOString() }, p, { sessionLive: false }).verdict, 'stop');
});

test('registered process: a harness job has no PID; it ends with its session', T, () => {
  assert.equal(proveRegistered({ task_id: 'b1', command: 'jest', ts: min(90) }, null, { now: NOW, sessionLive: false }).verdict, 'mark-stopped');
  assert.equal(proveRegistered({ task_id: 'b1', command: 'jest', ts: min(90) }, null, { now: NOW, sessionLive: true }).verdict, 'keep');
});

test('orphan: the pytest burst of the audit (broken parent chain, minutes old) is left alone', T, () => {
  const t = table(proc(40, 999, 'zorkpy.exe', 'zorkpy.exe -m pytest tests', 2, 300), proc(41, 40, 'zorkpy.exe', 'zorkpy.exe -u -c "import sys"', 2, 300));
  assert.deepEqual(findOrphans(t, { now: NOW, sessionPids: new Set(), busyRepos: [] }), []);
});

test('orphan: an old process a busy session\'s repository names is left alone', T, () => {
  const t = table(proc(40, 999, 'zorkpy.exe', 'C:\\Projects\\other-app\\.zorkenv\\Scripts\\zorkpy.exe -m pytest', 200));
  assert.deepEqual(findOrphans(t, { now: NOW, sessionPids: new Set(), busyRepos: ['C:/Projects/other-app'] }), []);
});

test('orphan: a child of a live session or of the owner\'s editor is left alone', T, () => {
  const t = table(proc(1, 0, 'claude.exe', 'claude', 900), proc(40, 1, 'node.exe', 'node zorkserve.js', 200),
    proc(2, 0, 'Zorkide.exe', 'Zorkide.exe', 900), proc(41, 2, 'node.exe', 'node zorkdev', 200));
  assert.deepEqual(findOrphans(t, { now: NOW, sessionPids: new Set([1]), busyRepos: [] }), []);
});

test('orphan: a parent PID reused by a younger process does not count as a parent', T, () => {
  const t = table(proc(1, 0, 'claude.exe', 'claude', 10), proc(40, 1, 'node.exe', 'node zorkserve.js', 200));
  const [o] = findOrphans(t, { now: NOW, sessionPids: new Set([1]), busyRepos: [] });
  assert.equal(o?.pid, 40);
});

test('orphan: an old dev tool with no owner is found, as one item for its whole tree, and needs an answer', T, () => {
  const t = table(proc(40, 999, 'node.exe', 'node zorkserve.js', 200, 100), proc(41, 40, 'node.exe', 'node esbuild', 200, 30));
  const found = findOrphans(t, { now: NOW, sessionPids: new Set(), busyRepos: [] });
  assert.deepEqual(found.map((o) => [o.pid, o.verdict, o.mb]), [[40, 'ask', 130]]);
});

test('review 1: a detached launcher with a live session below it is no orphan: stopping the tree would kill the session', T, () => {
  const t = table(proc(40, 999, 'node.exe', 'node launcher.js', 300), proc(1, 40, 'claude.exe', 'claude', 200));
  assert.deepEqual(findOrphans(t, { now: NOW, sessionPids: new Set([1]), busyRepos: [] }), []);
});

test('review 1: a tab with a background job still running is not parked, whatever its status says', T, () => {
  assert.equal(isParked({ status: 'idle', waits: false }), true);
  assert.equal(isParked({ status: 'idle', waits: false, background: [{ desc: 'suite' }] }), false);
  assert.equal(routeOf({ id: 'ALR-CONTEXT' }, { status: 'idle', waits: false, background: [{ desc: 'suite' }] }), 'report');
});

test('review 1: the registry\'s PID counts only if it still is that session\'s process', T, () => {
  const c = proc(9, 1, 'claude.exe', 'claude', 100);
  assert.equal(sessionProcess({ pid: 9, startedAt: c.startedMs + 3000 }, table(c)), c);
  assert.equal(sessionProcess({ pid: 9, startedAt: min(5000) }, table(c)), null, 'a stale file with a reused PID');
  assert.equal(sessionProcess({ pid: 9, startedAt: c.startedMs }, table(proc(9, 1, 'node.exe', 'node', 100))), null);
  assert.equal(sessionProcess(undefined, table(c)), null);
});

test('orphan: an old application that is no dev tool is never a candidate', T, () => {
  const t = table(proc(40, 999, 'Discord.exe', 'Discord.exe --type=renderer', 2000), proc(41, 999, 'wsl.exe', 'wsl.exe -d docker-desktop', 2000));
  assert.deepEqual(findOrphans(t, { now: NOW, sessionPids: new Set(), busyRepos: [] }), []);
});

const wt = (o) => ({ dirty: 0, ignored: [], onRemote: true, locked: false, inUseBy: [], openRuns: [], ageDays: 5, ...o });

test('worktree: clean, on the remote, unused and old is removable', T, () => {
  assert.equal(proveWorktree(wt()).verdict, 'removable');
});

test('worktree: in use by a process, an open run, a lock or today\'s work is kept', T, () => {
  for (const o of [{ inUseBy: ['pid 12 nx'] }, { openRuns: ['a/X/r1'] }, { locked: true }, { ageDays: 0.2 }]) assert.equal(proveWorktree(wt(o)).verdict, 'keep', JSON.stringify(o));
});

test('worktree: anything that would be lost needs an answer, and says what', T, () => {
  for (const [o, why] of [[{ dirty: 3 }, /3 changed/], [{ onRemote: false }, /not on the remote/], [{ ignored: ['.env'] }, /\.env/]]) {
    const r = proveWorktree(wt(o));
    assert.equal(r.verdict, 'ask');
    assert.match(r.why.join(' '), why);
  }
});

test('worktree: what is at risk is told apart, so the owner can answer leftovers in one batch', T, () => {
  assert.equal(proveWorktree(wt({ ignored: ['.ai-kit/runs/'] })).risk, 'leftovers');
  assert.equal(proveWorktree(wt({ dirty: 1, ignored: ['.env'] })).risk, 'code');
  assert.equal(proveWorktree(wt({ onRemote: false })).risk, 'code');
});

test('worktree in use: a process or session inside it counts; a session or editor listing the folder does not', T, () => {
  const procs = table(proc(1, 0, 'claude.exe', 'claude.exe --add-dir C:\\Work\\webapp-5839', 900), proc(2, 0, 'Code.exe', 'Code.exe C:\\Work\\webapp-5839', 900), proc(3, 0, 'cmd.exe', 'cmd /c set NX_ROOT=C:\\Work\\webapp-base-17&& nx', 5));
  assert.deepEqual(usersOf('C:/Work/webapp-5839', procs, []), []);
  assert.deepEqual(usersOf('C:/Work/webapp-base-17', procs, []), ['pid 3 cmd.exe']);
  assert.deepEqual(usersOf('C:/Work/webapp-base', procs, []), [], 'a longer name is another folder');
  assert.deepEqual(usersOf('C:/Work/webapp-5839', new Map(), [{ live: true, cwd: 'C:\\Work\\webapp-5839\\apps', name: 's1', id: 'x' }]), ['session s1']);
  assert.deepEqual(usersOf('C:/Work/webapp-5839', new Map(), [{ live: false, cwd: 'C:\\Work\\webapp-5839', name: 's1', id: 'x' }]), []);
});

test('simulation: a scheduled task that runs in the folder is use, though no process names it between runs', T, () => {
  const tasks = [{ task: 'pr-review', text: 'conhost.exe node.exe C:\\Work\\webapp-client\\run.mjs pr-review C:\\Work\\webapp-cron' }];
  assert.deepEqual(usersOf('C:/Work/webapp-cron', new Map(), [], tasks), ['scheduled task pr-review']);
  assert.deepEqual(usersOf('C:/Work/webapp-5839', new Map(), [], tasks), []);
  assert.deepEqual(usersOf('C:/Work/webapp-5839', new Map(), [], null), ['scheduled tasks could not be read'], 'unreadable keeps it');
});

test('review 1: every way a command can name the folder counts as use', T, () => {
  const named = (cmd) => usersOf('C:/Work/wt', table(proc(3, 0, 'node.exe', cmd, 5)), []).length;
  assert.equal(named('node C:\\Work\\wt-17\\a.js C:\\Work\\wt\\b.js'), 1, 'not only the first mention');
  assert.equal(named('bash -c "cd /c/Work/wt && npm test"'), 1, 'Git Bash form');
  assert.equal(named('node "C:\\\\Work\\\\wt\\\\a.js"'), 1, 'doubled backslashes');
  assert.equal(named('node C:\\Work\\wt-17\\a.js'), 0);
});

test('idle minutes: the registry stores a number, a digest a date', T, () => {
  assert.equal(idleMinutes(min(90), NOW), 90);
  assert.equal(idleMinutes(new Date(min(90)).toISOString(), NOW), 90);
  assert.equal(idleMinutes(undefined, NOW), 0);
});

test('worktree: removal drops the junctions first, so the shared folder survives', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alert-wt-'));
  const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    const main = path.join(root, 'main'); const w = path.join(root, 'wt');
    fs.mkdirSync(path.join(main, 'zorkmods', 'pkg'), { recursive: true });
    fs.writeFileSync(path.join(main, 'zorkmods', 'pkg', 'index.js'), 'keep');
    execFileSync('git', ['init', '-q', main], { windowsHide: true });
    fs.writeFileSync(path.join(main, '.gitignore'), 'zorkmods\n');
    fs.writeFileSync(path.join(main, 'a.txt'), 'a');
    git(main, 'add', '.'); git(main, 'commit', '-qm', 'init');
    git(main, 'worktree', 'add', '-q', w, '-b', 'wt');
    fs.symlinkSync(path.join(main, 'zorkmods'), path.join(w, 'zorkmods'), 'junction');
    removeWorktree({ main, path: w });
    assert.equal(fs.existsSync(w), false, 'worktree gone');
    assert.equal(fs.readFileSync(path.join(main, 'zorkmods', 'pkg', 'index.js'), 'utf8'), 'keep', 'shared folder intact');
    assert.doesNotMatch(git(main, 'worktree', 'list'), /[\\/]wt\b/);
  } finally { fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
});

test('review 1: when git refuses, every link comes back and the shared folder is untouched', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alert-wt-'));
  const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    const main = path.join(root, 'main'); const w = path.join(root, 'wt');
    fs.mkdirSync(path.join(main, 'zorkmods'), { recursive: true });
    fs.writeFileSync(path.join(main, 'zorkmods', 'x.js'), 'keep');
    execFileSync('git', ['init', '-q', main], { windowsHide: true });
    fs.writeFileSync(path.join(main, '.gitignore'), 'zorkmods\n');
    git(main, 'add', '.'); git(main, 'commit', '-qm', 'init');
    git(main, 'worktree', 'add', '-q', w, '-b', 'wt');
    const link = path.join(w, 'zorkmods');
    fs.symlinkSync(path.join(main, 'zorkmods'), link, 'junction');
    git(main, 'worktree', 'lock', w);
    assert.throws(() => removeWorktree({ main, path: w }));
    assert.ok(fs.lstatSync(link).isSymbolicLink(), 'the link is back');
    assert.equal(fs.readFileSync(path.join(link, 'x.js'), 'utf8'), 'keep');
    git(main, 'worktree', 'unlock', w);
    fs.unlinkSync(link);
    git(main, 'worktree', 'remove', w);
  } finally { fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
});

test('worktree: removal refuses a tree that became dirty, and keeps it', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alert-wt-'));
  const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    const main = path.join(root, 'main'); const w = path.join(root, 'wt');
    fs.mkdirSync(main);
    execFileSync('git', ['init', '-q', main], { windowsHide: true });
    fs.writeFileSync(path.join(main, 'a.txt'), 'a');
    git(main, 'add', '.'); git(main, 'commit', '-qm', 'init');
    git(main, 'worktree', 'add', '-q', w, '-b', 'wt');
    fs.writeFileSync(path.join(w, 'a.txt'), 'changed');
    assert.throws(() => removeWorktree({ main, path: w }));
    assert.equal(fs.readFileSync(path.join(w, 'a.txt'), 'utf8'), 'changed');
    git(main, 'worktree', 'remove', '--force', w);
  } finally { fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
});

test('worktree facts: a branch with no upstream and no remote copy is not on the remote', T, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alert-wt-'));
  const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    const main = path.join(root, 'main'); const w = path.join(root, 'wt');
    fs.mkdirSync(main);
    execFileSync('git', ['init', '-q', main], { windowsHide: true });
    fs.writeFileSync(path.join(main, '.gitignore'), '.env\nzorkmods\n');
    git(main, 'add', '.'); git(main, 'commit', '-qm', 'init');
    git(main, 'worktree', 'add', '-q', w, '-b', 'wt');
    fs.writeFileSync(path.join(w, '.env'), 'SECRET=1');
    fs.mkdirSync(path.join(w, 'zorkmods'));
    fs.writeFileSync(path.join(w, 'zorkmods', 'x.js'), 'x');
    const facts = await worktreeFacts(w, new Map(), []);
    assert.equal(facts.onRemote, false);
    assert.equal(facts.dirty, 0);
    assert.deepEqual(facts.ignored, ['.env'], 'zorkmods is rebuilt; .env is not');
    assert.deepEqual(facts.inUseBy, []);
    git(main, 'worktree', 'remove', '--force', w);
  } finally { fs.rmSync(root, { recursive: true, force: true, maxRetries: 3 }); }
});

test('summary: with nothing to do it says so, and a run can end there', T, () => {
  const text = summary({ alerts: 0, memory: 'RAM 8 of 16 GB free; most: x', items: [] });
  assert.match(text, /Nothing to do/);
  assert.equal(text.split('\n').length, 2);
});

test('summary: only what is worth a line reaches the context; a kept worktree is a count', T, () => {
  const items = [
    { id: 'w1', route: 'worktrees', verdict: 'keep', why: ['in use'], main: 'C:/r/a', path: 'C:/r/a-1' },
    { id: 'w2', route: 'worktrees', verdict: 'removable', why: ['clean'], main: 'C:/r/a', path: 'C:/r/a-2' },
    { id: 'w3', route: 'worktrees', verdict: 'ask', risk: 'leftovers', ignored: ['reports/'], why: ['x'], main: 'C:/r/a', path: 'C:/r/a-3' },
  ];
  const text = summary({ alerts: 0, memory: 'm', items });
  assert.match(text, /worktrees \(3\): 1 removable, 1 to answer, 1 kept/);
  assert.match(text, /a removable \(1\): w2/);
  assert.match(text, /a leftovers \(1\): w3/);
  assert.match(text, /leftovers lost on removal: reports \(1\)/);
  assert.doesNotMatch(text, /a-1/);
});

test('simulation: no leftover is hidden from the list, the rarest are the ones that matter', T, () => {
  const ignored = ['a1/', 'a2/', 'a3/', 'a4/', 'a5/', 'a6/', 'a7/', 'e2e/'];
  const text = summary({ alerts: 0, memory: 'm', items: [{ id: 'w1', route: 'worktrees', verdict: 'ask', risk: 'leftovers', ignored, why: ['x'], main: 'C:/r/a', path: 'C:/r/a-1' }] });
  assert.match(text, /e2e \(1\)/);
});

test('simulation: the owner reads repository names, never project ids', T, () => {
  const text = summary({ alerts: 1, memory: 'm', items: [{ id: 'r1', route: 'stale-runs', verdict: 'ask', alert: 'ALR-STALE', project: 'a', subject: 'X-1', where: 'webapp-client/X-1', title: 't' }] });
  assert.match(text, /webapp-client\/X-1/);
  assert.doesNotMatch(text, / a\/X-1/);
});

test('act: an answer is needed where the proof says so, a kept item is never touched, and a dry run changes nothing', T, async () => {
  const kills = [];
  const p = proc(40, 1, 'node.exe', 'node zorkserve.js', 200);
  const map = { generated: new Date().toISOString(), items: [
    { id: 'o1', route: 'processes', verdict: 'ask', pid: 40, startedMs: p.startedMs },
    { id: 'p1', route: 'processes', verdict: 'stop', pid: 40, startedMs: p.startedMs, command: 'zorkserve' },
    { id: 'p2', route: 'processes', verdict: 'keep', why: 'live', pid: 40 },
    { id: 'r1', route: 'stale-runs', verdict: 'ask' },
  ] };
  const opts = { procs: table(p), reg: [], platform: 'win32', kill: (c, a) => kills.push(a[1]) };
  assert.match((await act(map, ['o1'], opts))[0], /needs the owner's yes/);
  assert.equal(kills.length, 0);
  assert.match((await act(map, ['p2'], { ...opts, yes: true }))[0], /kept/);
  assert.match((await act(map, ['r1'], { ...opts, yes: true }))[0], /no act for stale-runs/);
  assert.match((await act(map, ['p1'], { ...opts, dryRun: true }))[0], /would stop 40/);
  assert.equal(kills.length, 0);
  assert.match((await act(map, ['o1'], { ...opts, yes: true }))[0], /stopped/);
  assert.deepEqual(kills, ['40']);
});

test('review 1: --yes never kills a process the proof called a stranger, and writes no record for it', T, async () => {
  const kills = [];
  const p = proc(40, 1, 'Spotify.exe', 'Spotify.exe', 90);
  const map = { generated: new Date().toISOString(), items: [{ id: 'p1', route: 'processes', run: 'a/X/r1', dir: 'nowhere', verdict: 'ask', why: 'PID reused', pid: 40, startedMs: p.startedMs, command: 'zorkserve' }] };
  const [line] = await act(map, ['p1'], { yes: true, procs: table(p), reg: [], platform: 'win32', kill: (c, a) => kills.push(a[1]) });
  assert.match(line, /not stopped/);
  assert.equal(kills.length, 0);
});

test('review 1: a run\'s process whose session came back, or a registry that cannot be read, is left alone', T, async () => {
  const kills = [];
  const p = proc(40, 1, 'node.exe', 'node zorkserve.js', 90);
  const item = { id: 'p1', route: 'processes', run: 'a/X/r1', dir: 'nowhere', verdict: 'stop', pid: 40, startedMs: p.startedMs, command: 'zorkserve', session: 's1' };
  const map = { generated: new Date().toISOString(), items: [item] };
  const live = [{ sessionId: 's1', pid: 40 }];
  assert.match((await act(map, ['p1'], { procs: table(p), reg: live, platform: 'win32', kill: (c, a) => kills.push(a[1]) }))[0], /kept/);
  const unreadable = []; unreadable.partial = true;
  assert.match((await act(map, ['p1'], { procs: table(p), reg: unreadable, platform: 'win32', kill: (c, a) => kills.push(a[1]) }))[0], /kept/);
  assert.equal(kills.length, 0);
});

test('review 1: an idle tab is stopped only if it is the same idle session the owner said yes to', T, async () => {
  const kills = [];
  const c = proc(9, 1, 'claude.exe', 'claude', 100);
  const item = { id: 's1', route: 'idle-sessions', verdict: 'ask', session: 'S', pid: 9, startedMs: c.startedMs, statusAt: 111 };
  const map = { generated: new Date().toISOString(), items: [item] };
  const run = (reg) => act(map, ['s1'], { yes: true, procs: table(c), reg, platform: 'win32', kill: (x, a) => kills.push(a[1]) });
  const reg = (o) => [{ sessionId: 'S', pid: 9, startedAt: c.startedMs, status: 'idle', statusUpdatedAt: 111, ...o }];
  assert.match((await run([]))[0], /kept/, 'the file cannot be read');
  assert.match((await run(reg({ status: 'busy' })))[0], /kept/);
  assert.match((await run(reg({ statusUpdatedAt: 222 })))[0], /kept/, 'used since the scan, idle again');
  assert.match((await run(reg({ pid: 8 })))[0], /kept/);
  assert.equal(kills.length, 0);
  assert.match((await run(reg()))[0], /stopped/);
  assert.deepEqual(kills, ['9']);
});

test('review 1: a worktree with code at risk is never removed by a yes here, and an old map acts on nothing', T, async () => {
  const map = { generated: new Date().toISOString(), items: [{ id: 'w1', route: 'worktrees', verdict: 'ask', risk: 'code', why: ['1 changed file(s)'], path: 'C:/nowhere', main: 'C:/nowhere' }] };
  assert.match((await act(map, ['w1'], { yes: true, procs: new Map(), reg: [] }))[0], /not removed/);
  const old = { ...map, generated: new Date(Date.now() - 2 * 3600000).toISOString() };
  assert.match((await act(old, ['w1'], { yes: true, procs: new Map(), reg: [] }))[0], /scan again/);
  assert.match((await act({ items: map.items }, ['w1'], { yes: true, procs: new Map(), reg: [] }))[0], /scan again/);
});

test('act: a dead process is recorded as stopped in the run\'s ledger, and the record stays valid', T, async () => {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), 'alert-run-'));
  try {
    fs.writeFileSync(path.join(run, 'state.yaml'), 'status: done\n');
    fs.writeFileSync(path.join(run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-11-09T10:00:00.000Z', kind: 'process', command: 'npm start', event: 'started', pid: 77 })}\n`);
    const map = { generated: new Date().toISOString(), items: [{ id: 'p1', route: 'processes', verdict: 'mark-stopped', pid: 77, command: 'npm start', dir: run, run: 'a/X/r1' }] };
    const [line] = await act(map, ['p1'], { procs: new Map(), reg: [] });
    assert.match(line, /recorded stopped/);
    const last = JSON.parse(fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').trim().split('\n').at(-1));
    assert.deepEqual([last.kind, last.event, last.pid], ['process', 'stopped', 77]);
  } finally { fs.rmSync(run, { recursive: true, force: true }); }
});

test('stop: kills the tree by PID, and refuses when the PID now belongs to another process', T, () => {
  const calls = [];
  const kill = (c, a) => { calls.push([c, ...a].join(' ')); return ''; };
  const same = proc(40, 1, 'node.exe', 'node zorkserve.js', 200);
  stopProcess({ pid: 40, startedMs: same.startedMs }, table(same), { kill, platform: 'win32' });
  assert.deepEqual(calls, ['taskkill /PID 40 /T /F']);
  const other = proc(40, 1, 'node.exe', 'node other.js', 1);
  assert.throws(() => stopProcess({ pid: 40, startedMs: same.startedMs }, table(other), { kill, platform: 'win32' }), /no longer/);
  assert.equal(calls.length, 1);
});

// Linux and macOS (portability): the same proofs over `ps`, systemd units, launchd agents and crontab; a stop by signal.
test('posix stop: SIGTERM to every PID of the tree, top first, never by name; a PID gone meanwhile is fine', T, () => {
  const sent = [];
  const top = proc(40, 1, 'node', 'node zorkserve.js', 200);
  const t = table(top, proc(41, 40, 'node', 'node worker.js', 199), proc(42, 41, 'esbuild', 'esbuild --serve', 198), proc(43, 1, 'node', 'node other.js', 300), proc(44, 40, 'node', 'reused pid', 500));
  const signal = (pid, sig) => { sent.push(`${sig} ${pid}`); if (pid === 42) { const e = new Error('gone'); e.code = 'ESRCH'; throw e; } };
  assert.equal(stopProcess({ pid: 40, startedMs: top.startedMs }, t, { signal, platform: 'linux', kill: () => assert.fail('taskkill on linux') }), 'stopped');
  assert.deepEqual(sent, ['SIGTERM 40', 'SIGTERM 41', 'SIGTERM 42'], 'a "child" older than its parent is a reused PID, never signalled');
  const denied = () => { const e = new Error('not permitted'); e.code = 'EPERM'; throw e; };
  assert.throws(() => stopProcess({ pid: 40, startedMs: top.startedMs }, t, { signal: denied, platform: 'darwin' }), /not permitted/);
  assert.throws(() => stopProcess({ pid: 40, startedMs: 1 }, t, { signal: () => assert.fail('signalled'), platform: 'linux' }), /no longer/);
});

test('posix act: an answered stop goes through the signal seam', T, async () => {
  const sent = [];
  const p = proc(40, 1, 'node', 'node zorkserve.js', 200);
  const map = { generated: new Date().toISOString(), items: [{ id: 'o1', route: 'processes', verdict: 'ask', pid: 40, startedMs: p.startedMs }] };
  assert.match((await act(map, ['o1'], { yes: true, procs: table(p), reg: [], platform: 'linux', signal: (pid, sig) => sent.push(`${sig} ${pid}`) }))[0], /stopped/);
  assert.deepEqual(sent, ['SIGTERM 40']);
});

const GNU_ROWS = `      1       0  9280 Fri Dec 18 17:09:30 2026 /sbin/init splash
      2       0     0 Fri Dec 18 17:09:30 2026 [kthreadd]
   4242       1 51200 Wed Dec  9 09:05:01 2026 /opt/node/26/bin/node /home/user/wt/node_modules/.bin/vite --port 5173
   4243    4242     0 Sat Dec 19 09:05:02 2026 claude
`;

test('ps: GNU rows read into the table, named by argv[0] (Node 26 calls its main thread node-MainThread), lstart in local time', T, () => {
  const t = parsePs(GNU_ROWS, '', { platform: 'linux' });
  assert.deepEqual(t.get(4242), { pid: 4242, ppid: 1, name: 'node', cmd: '/opt/node/26/bin/node /home/user/wt/node_modules/.bin/vite --port 5173', startedMs: new Date(2026, 11, 9, 9, 5, 1).getTime(), mb: 50 }, 'ctime pads the day with a space');
  assert.deepEqual([1, 2, 4243].map((pid) => t.get(pid).name), ['init', '[kthreadd]', 'claude']);
  assert.equal(t.get(1).ppid, 0);
});

test('ps: macOS prints comm as a path, so the name is its last part, spaces kept', T, () => {
  const t = parsePs('  501     1 20480 Mon Dec 21 08:00:00 2026 /Applications/Zork Editor.app/Contents/MacOS/Zork Editor --type=renderer\n',
    '  501 /Applications/Zork Editor.app/Contents/MacOS/Zork Editor\n', { platform: 'darwin' });
  assert.equal(t.get(501).name, 'Zork Editor');
  assert.equal(t.get(501).mb, 20);
});

test('processTable asks ps with flags GNU and BSD both read, in the C locale; Windows still asks PowerShell', T, () => {
  const calls = [];
  const exec = (cmd, args, opts) => { calls.push([cmd, args.join(' '), opts.env?.LC_ALL]); return args.at(-1).includes('lstart') ? GNU_ROWS : '   4242 /opt/node/26/bin/node\n'; };
  assert.equal(processTable({ platform: 'linux', exec }).size, 4);
  assert.deepEqual(calls, [['ps', '-A -o pid=,ppid=,rss=,lstart=,command=', 'C']], 'Linux names come from argv[0]: one call');
  calls.length = 0;
  assert.equal(processTable({ platform: 'darwin', exec }).get(4242).name, 'node');
  assert.deepEqual(calls, [['ps', '-A -o pid=,ppid=,rss=,lstart=,command=', 'C'], ['ps', '-A -o pid=,comm=', 'C']]);
  const win = processTable({ platform: 'win32', exec: (cmd) => (cmd === 'powershell' ? JSON.stringify([{ pid: 9, ppid: 1, name: 'node.exe', cmd: 'node x', ws: 1048576, s: 5 }]) : assert.fail(cmd)) });
  assert.deepEqual(win.get(9), { pid: 9, ppid: 1, name: 'node.exe', cmd: 'node x', startedMs: 5, mb: 1 });
});

test('scheduled tasks on Linux: every user unit and crontab line, so a timer that runs in a worktree keeps it', T, () => {
  const files = { 'eos-cron-r.review.service': 'ExecStart="/n" "/p/r/.claude/crons/run.mjs" review\nWorkingDirectory=/p/wt-review\n', 'eos-cron-r.review.timer': 'OnCalendar=*-*-* 09:00:00\n', 'notes.txt': 'x' };
  const exec = (cmd) => { assert.equal(cmd, 'crontab'); return '# m h dom mon dow command\n*/30 * * * * cd /p/wt-cron && make sync\n'; };
  const tasks = scheduledTasks({ platform: 'linux', exec, dir: '/u', list: () => Object.keys(files), read: (f) => files[path.basename(f)] });
  assert.deepEqual(tasks.map((x) => x.task), ['eos-cron-r.review.service', 'eos-cron-r.review.timer', 'crontab: */30 * * * * cd /p/wt-cron && make sync']);
  assert.deepEqual(usersOf('/p/wt-review', new Map(), [], tasks), ['scheduled task eos-cron-r.review.service']);
  assert.deepEqual(usersOf('/p/wt-cron', new Map(), [], tasks), ['scheduled task crontab: */30 * * * * cd /p/wt-cron && make sync']);
  assert.deepEqual(usersOf('/p/wt', new Map(), [], tasks), [], 'a longer name is another folder');
});

test('scheduled tasks: no unit folder and no crontab is no task; anything else unreadable keeps every worktree (null)', T, () => {
  const err = (code, status) => () => { const e = new Error(code ?? 'exit'); e.code = code; e.status = status; throw e; };
  assert.deepEqual(scheduledTasks({ platform: 'darwin', exec: err(undefined, 1), dir: '/none', list: err('ENOENT') }), []);
  assert.deepEqual(scheduledTasks({ platform: 'linux', exec: err('ENOENT'), dir: '/u', list: () => [] }), [], 'no crontab command');
  assert.equal(scheduledTasks({ platform: 'linux', exec: () => '', dir: '/u', list: err('EACCES') }), null);
  assert.equal(scheduledTasks({ platform: 'linux', exec: err(undefined, 2), dir: '/u', list: () => [] }), null);
  const agents = scheduledTasks({ platform: 'darwin', exec: () => '', dir: '/a', list: () => ['com.engineering-os.cron.r.review.plist'], read: () => '<string>/p/wt</string>' });
  assert.deepEqual(agents, [{ task: 'com.engineering-os.cron.r.review.plist', text: '<string>/p/wt</string>' }]);
});

test('SAFETY: without the ownerapp guard (list absent or without that row) no stray process is listed and a line says why; with it the owner tree is kept out', T, () => {
  const t = table(proc(5, 1, 'zorkide.exe', 'zorkide', 600), proc(10, 5, 'node.exe', 'node tools/x.js', 90), proc(12, 1, 'node.exe', 'node tools/y.js', 90));
  const opts = { now: NOW, sessionPids: new Set(), busyRepos: [] };
  const seen = [];
  try {
    useScanSignatures(null, { warn: (m) => seen.push(m) });
    assert.deepEqual(findOrphans(t, opts), [], 'absent list: nothing is offered for a stop');
    findOrphans(t, opts);
    assert.deepEqual(seen, ['no scan-signatures: no process listed'], 'one line');
    const seen2 = [];
    useScanSignatures('devimage\tzorkpy\n', { warn: (m) => seen2.push(m) });
    assert.deepEqual(findOrphans(t, opts), [], 'a list with no ownerapp row is no guard either');
    assert.deepEqual(seen2, ['no scan-signatures: no process listed']);
    useScanSignatures('ownerapp\tzorkide\n');
    assert.deepEqual(findOrphans(t, opts).map((x) => x.pid), [12], 'with the guard, what the owner editor started stays out and a stray node is listed');
  } finally { useScanSignatures(MACHINE_SCAN); }
});
