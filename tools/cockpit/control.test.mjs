// Tests for tools/cockpit/control.mjs (plan 017 slice 3): continuing an ended session from the cockpit. Offline: the
// claude process is a fake EventEmitter; nothing is spawned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { createControl, findClaude } from './control.mjs';

const T = { timeout: 5000 };
const ID = '409a0d95-6650-476b-8d16-0a54b1d9c749';
const ses = (o = {}) => ({ id: ID, live: false, entrypoint: 'claude-vscode', cwd: 'C:\\Projects\\x', ...o });

function fakeSpawn() {
  const calls = [];
  const spawn = (bin, args, opts) => {
    const p = new EventEmitter();
    p.pid = 4242 + calls.length; p.stdout = new PassThrough(); p.stderr = new PassThrough(); p.stdin = new PassThrough();
    let input = ''; p.stdin.on('data', (c) => { input += c; });
    calls.push({ bin, args, opts, p, input: () => input });
    return p;
  };
  return { spawn, calls };
}
const line = (o) => `${JSON.stringify(o)}\n`;
const tick = () => new Promise((r) => setImmediate(r));

test('start: resumes the session hidden, in its folder, the text on stdin, never as an argument', T, async () => {
  const f = fakeSpawn();
  const c = createControl({ spawn: f.spawn, bin: 'C:/bin/claude.exe', exists: () => true });
  const job = c.start(ses(), 'Siga em frente; "rm -rf"');
  assert.equal(job.state, 'running');
  const call = f.calls[0];
  assert.equal(call.bin, 'C:/bin/claude.exe');
  assert.deepEqual(call.args, ['-r', ID, '-p', '--output-format', 'stream-json', '--verbose']);
  assert.equal(call.opts.cwd, 'C:\\Projects\\x');
  assert.equal(call.opts.windowsHide, true);
  assert.equal(call.opts.shell, undefined);
  await tick();
  assert.equal(call.input(), 'Siga em frente; "rm -rf"');
});

test('start: refuses a live session, a running job on it, an empty text and a missing folder', T, () => {
  const f = fakeSpawn();
  const c = createControl({ spawn: f.spawn, bin: 'claude', exists: (p) => p !== 'C:\\gone' });
  assert.throws(() => c.start(ses({ live: true }), 'x'), /open in VS Code/);
  assert.throws(() => c.start(ses(), '  '), /empty/);
  assert.throws(() => c.start(ses({ cwd: 'C:\\gone' }), 'x'), /folder/);
  c.start(ses(), 'x');
  assert.throws(() => c.start(ses(), 'y'), /already/);
  assert.equal(f.calls.length, 1);
});

test('progress: assistant text, tool uses and the final result are read from the stream', T, async () => {
  const f = fakeSpawn();
  const c = createControl({ spawn: f.spawn, bin: 'claude', exists: () => true });
  const job = c.start(ses(), 'x');
  const { p } = f.calls[0];
  p.stdout.write(line({ type: 'system', subtype: 'init', session_id: ID }));
  p.stdout.write(line({ type: 'assistant', message: { content: [{ type: 'text', text: 'Reading the plan.' }, { type: 'tool_use', name: 'Read', input: {} }] } }));
  p.stdout.write('not json\n');
  p.stdout.write(line({ type: 'result', subtype: 'success', is_error: false, result: 'Done: slice 2 committed.', total_cost_usd: 0.12, num_turns: 3, permission_denials: [{ tool_name: 'Bash' }] }));
  p.stdout.end();
  await tick();
  p.emit('close', 0);
  const j = c.get(job.id);
  assert.equal(j.state, 'done');
  assert.equal(j.text, 'Done: slice 2 committed.');
  assert.equal(j.tools, 1);
  assert.equal(j.last_tool, 'Read');
  assert.deepEqual([j.cost_usd, j.turns, j.denials], [0.12, 3, 1]);
});

test('end: a non-zero exit without a result fails with the tail of stderr', T, async () => {
  const f = fakeSpawn();
  const c = createControl({ spawn: f.spawn, bin: 'claude', exists: () => true });
  const job = c.start(ses(), 'x');
  f.calls[0].p.stderr.write('No conversation found with session ID\n');
  await tick();
  f.calls[0].p.emit('close', 1);
  assert.equal(c.get(job.id).state, 'failed');
  assert.match(c.get(job.id).error, /No conversation found/);
});

test('stop: kills the job by its own PID tree, and stopAll leaves nothing running', T, () => {
  const f = fakeSpawn();
  const killed = [];
  const c = createControl({ spawn: f.spawn, bin: 'claude', exists: () => true, kill: (pid) => killed.push(pid) });
  const a = c.start(ses(), 'x');
  c.start(ses({ id: ID.replace('4', '5') }), 'y');
  assert.equal(c.stop(a.id), true);
  assert.equal(c.get(a.id).state, 'stopped');
  assert.equal(c.stop('nope'), false);
  c.stopAll();
  assert.deepEqual(killed, [4242, 4243]);
  assert.equal(c.list().filter((j) => j.state === 'running').length, 0);
});

test('findClaude: the native exe behind the npm shim, never the .cmd (no shell needed)', T, () => {
  const has = new Set(['C:\\npm\\claude.cmd', 'C:\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe']);
  const exists = (p) => has.has(p);
  assert.equal(findClaude({ env: { PATH: 'C:\\other;C:\\npm' }, exists, platform: 'win32' }), 'C:\\npm\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe');
  assert.equal(findClaude({ env: { CLAUDE_BIN: 'D:\\c.exe', PATH: '' }, exists: () => true, platform: 'win32' }), 'D:\\c.exe');
  assert.equal(findClaude({ env: { PATH: 'C:\\none' }, exists, platform: 'win32' }), null);
});

test('plan 038: the newest claude.exe the VS Code extension bundles comes before PATH; CLAUDE_BIN before both', T, () => {
  const ext = 'C:\\Users\\u\\.vscode\\extensions';
  const native = (v) => `${ext}\\anthropic.claude-code-${v}-win32-x64\\resources\\native-binary\\claude.exe`;
  const has = new Set([native('2.1.99'), native('2.1.322'), 'C:\\npm\\claude.exe']);
  const readdir = (d) => (d === ext ? ['anthropic.claude-code-2.1.99-win32-x64', 'anthropic.claude-code-2.1.322-win32-x64', 'anthropic.claude-code-2.1.400-win32-x64', 'other.ext-9.9.9'] : []);
  const env = { USERPROFILE: 'C:\\Users\\u', PATH: 'C:\\npm' };
  assert.equal(findClaude({ env, exists: (p) => has.has(p), platform: 'win32', readdir }), native('2.1.322'), '2.1.400 has no binary: the newest that has one');
  assert.equal(findClaude({ env: { ...env, CLAUDE_BIN: 'D:\\c.exe' }, exists: () => true, platform: 'win32', readdir }), 'D:\\c.exe');
  assert.equal(findClaude({ env, exists: (p) => p === 'C:\\npm\\claude.exe', platform: 'win32', readdir: () => { throw new Error('ENOENT'); } }), 'C:\\npm\\claude.exe', 'no extensions folder: PATH');
});

test('review 1: a flag-shaped id is refused (#5); a running job is named before "live" (#6); a failed kill keeps the job (#7)', T, () => {
  const f = fakeSpawn();
  let ok = false;
  const c = createControl({ spawn: f.spawn, bin: 'claude', exists: () => true, kill: () => ok });
  assert.throws(() => c.start(ses({ id: '--dangerously-skip-permissions' }), 'x'), /no such session/);
  const j = c.start(ses(), 'x');
  assert.throws(() => c.start(ses({ live: true }), 'y'), /already/);
  assert.equal(c.stop(j.id), false);
  assert.equal(c.get(j.id).state, 'running');
  assert.match(c.get(j.id).error, /could not stop/);
  ok = true;
  assert.equal(c.stop(j.id), true);
  assert.equal(c.get(j.id).state, 'stopped');
});
