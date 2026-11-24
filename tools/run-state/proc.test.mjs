// Offline tests for tools/run-state/proc.mjs (plan 064 slice 2): background processes that record themselves.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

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

test('stop of a pid that is already gone writes stopped and exits 0; a usage error exits 2', T, () => {
  const run = runDir();
  const x = proc('stop', run, '--pid', '2147483000');
  assert.equal(x.status, 0, x.stderr);
  assert.equal(ledger(run)[0].event, 'stopped');
  assert.equal(proc('start', run).status, 2);
  assert.equal(proc('stop', run).status, 2);
});
