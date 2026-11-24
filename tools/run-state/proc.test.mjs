// Offline tests for tools/run-state/proc.mjs (plan 064 slice 2): background processes that record themselves.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { backgroundOptions, commandOptions } from './records.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'proc.mjs');
const made = []; const pids = [];
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const killTree = (pid) => { if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true }); else try { process.kill(-pid, 'SIGKILL'); } catch { /* gone */ } };
after(() => { pids.filter(alive).forEach(killTree); made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })); });
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-proc-')); made.push(d); return d; };
const runDir = () => { const d = path.join(tmp(), 'bug-resolution-r1'); fs.mkdirSync(d); return d; };
const proc = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', windowsHide: true, timeout: 25000, env: { ...process.env, EOS_TMP: tmp() } });
const ledger = (run) => fs.readFileSync(path.join(run, 'ledger.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const gone = async (pid) => { for (let i = 0; i < 40 && alive(pid); i++) await new Promise((r) => setTimeout(r, 100)); return !alive(pid); };
const SLEEPER = ['node', '-e', 'setInterval(()=>{},1000)'];

test('start runs the command detached, prints its pid and writes the started line; stop ends it by pid and writes stopped', T, async () => {
  const run = runDir();
  const s = proc('start', run, '--', ...SLEEPER);
  assert.equal(s.status, 0, s.stderr);
  const pid = Number(s.stdout.trim().split(/\s+/).at(-1));
  assert.ok(Number.isInteger(pid) && pid > 0, s.stdout); pids.push(pid);
  assert.ok(alive(pid));
  const [a] = ledger(run);
  assert.deepEqual([a.kind, a.event, a.pid], ['process', 'started', pid]);
  assert.match(a.command, /^node -e/);
  const x = proc('stop', run, '--pid', String(pid));
  assert.equal(x.status, 0, x.stderr);
  assert.ok(await gone(pid), 'the process is gone');
  const b = ledger(run)[1];
  assert.deepEqual([b.event, b.pid, b.command], ['stopped', pid, a.command], 'stopped repeats the started command');
});

test('keep writes a kept line with its reason', T, () => {
  const run = runDir();
  const k = proc('keep', run, '--pid', '4242', '--command', 'docker desktop', '--reason', 'machine-wide service');
  assert.equal(k.status, 0, k.stderr);
  const [e] = ledger(run);
  assert.deepEqual([e.event, e.pid, e.command, e.reason], ['kept', 4242, 'docker desktop', 'machine-wide service']);
});

test('--lines writes to the file, and stop of a pid with no line still records it', T, async () => {
  const run = runDir(); const f = path.join(tmp(), 'sub-lines.txt');
  const s = proc('start', run, '--lines', f, '--', ...SLEEPER);
  const pid = Number(s.stdout.trim().split(/\s+/).at(-1)); pids.push(pid);
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false);
  assert.match(fs.readFileSync(f, 'utf8'), /^process \{"command":"node -e.*"event":"started","pid":\d+\}/);
  const x = proc('stop', run, '--lines', f, '--pid', String(pid));
  assert.equal(x.status, 0, x.stderr);
  assert.ok(await gone(pid));
  const rows = fs.readFileSync(f, 'utf8').trim().split('\n');
  assert.equal(rows.length, 2); assert.match(rows[1], /"event":"stopped"/); assert.match(rows[1], /"command":"node -e/, 'the command comes from the started line of the lines file');
});

test('stop of a pid that is gone writes stopped and exits 0, once a started line names it; a usage error exits 2', T, () => {
  const run = runDir(); const f = path.join(tmp(), 'sub-lines.txt');
  fs.writeFileSync(f, 'process {"command":"npm run dev","event":"started","pid":2147483000}\n');
  const x = proc('stop', run, '--lines', f, '--pid', '2147483000');
  assert.equal(x.status, 0, x.stderr);
  assert.match(fs.readFileSync(f, 'utf8'), /"event":"stopped"/);
  assert.equal(proc('start', run).status, 2);
  assert.equal(proc('stop', run).status, 2);
});

/** A live process this test started on its own, with no `started` line anywhere. */
const stranger = () => { const c = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore', windowsHide: true }); c.on('error', () => {}); pids.push(c.pid); return c.pid; };

test('stop refuses a pid with no started line in this run, and the process keeps running', T, () => {
  const run = runDir(); const pid = stranger();
  const x = proc('stop', run, '--pid', String(pid));
  assert.equal(x.status, 1); assert.match(x.stderr, /no `started` line/);
  assert.ok(alive(pid), 'never killed');
  assert.equal(fs.existsSync(path.join(run, 'ledger.jsonl')), false, 'no stopped line');
});

test('stop refuses a pid whose live command line is not the recorded command (a reused or foreign pid)', T, () => {
  const run = runDir(); const pid = stranger(); const f = path.join(tmp(), 'sub-lines.txt');
  fs.writeFileSync(f, `process {"command":"npm run dev","event":"started","pid":${pid}}\n`);
  const x = proc('stop', run, '--lines', f, '--pid', String(pid));
  assert.equal(x.status, 1); assert.match(x.stderr, /not running the recorded command/);
  assert.ok(alive(pid), 'never killed');
  assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /stopped/, 'no stopped line');
});

test('a process another run folder started is not this run\'s to stop', T, () => {
  const other = runDir(); const run = runDir();
  const s = proc('start', other, '--', ...SLEEPER); const pid = Number(s.stdout.trim().split(/\s+/).at(-1)); pids.push(pid);
  const x = proc('stop', run, '--pid', String(pid));
  assert.equal(x.status, 1); assert.ok(alive(pid));
  proc('stop', other, '--pid', String(pid));
});

test('a background process is hidden: a detached hidden launcher starts the command, which is never detached itself (R-OPS-03)', T, () => {
  assert.deepEqual(backgroundOptions({ stdio: 'ignore' }), { stdio: 'ignore', windowsHide: true, detached: true });
  assert.deepEqual(commandOptions({ cwd: 'x' }), { cwd: 'x', shell: true, windowsHide: true });
  const src = fs.readFileSync(SCRIPT, 'utf8');
  assert.doesNotMatch(src, /detached:\s*true/, 'proc.mjs never sets detached on a command itself');
  assert.match(src, /spawn\(process\.execPath, \[import\.meta\.filename, 'launch'.*backgroundOptions\(/, 'start spawns the launcher hidden');
  assert.match(src, /spawn\(command, commandOptions\(/, 'the launcher starts the command hidden through the shell');
});

test('the command outlives the starter and its output lands in the proc file; the command line holds the recorded command', T, async () => {
  const run = runDir(); const t = tmp();
  const s = spawnSync(process.execPath, [SCRIPT, 'start', run, '--', 'node', '-e', 'console.log("from-proc");setInterval(()=>{},1000)'], { encoding: 'utf8', windowsHide: true, timeout: 25000, env: { ...process.env, EOS_TMP: t } });
  const pid = Number(s.stdout.trim().split(/\s+/).at(-1)); pids.push(pid);
  await new Promise((r) => setTimeout(r, 1500));
  assert.ok(alive(pid), 'the launcher and its command outlive proc.mjs');
  const out = fs.readdirSync(path.join(t, 'eos', path.basename(run))).find((f) => f.startsWith('proc-'));
  assert.match(fs.readFileSync(path.join(t, 'eos', path.basename(run), out), 'utf8'), /from-proc/);
  const x = spawnSync(process.execPath, [SCRIPT, 'stop', run, '--pid', String(pid)], { encoding: 'utf8', windowsHide: true, timeout: 25000 });
  assert.equal(x.status, 0, x.stderr);
  assert.ok(await gone(pid));
});
