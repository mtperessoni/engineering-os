// Plan 038 slice 1: the cockpit drives a session over stream-json, one writer at a time. Offline: a fake spawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { createDrive } from './drive.mjs';

const T = { timeout: 5000 };
const ID = '409a0d95-6650-476b-8d16-0a54b1d9c749';
const CWD = 'C:\\Projects\\x';

function fakeSpawn() {
  const calls = [];
  const spawn = (bin, args, opts) => {
    const p = new EventEmitter();
    p.pid = 5000 + calls.length; p.stdout = new PassThrough(); p.stderr = new PassThrough(); p.stdin = new PassThrough();
    let input = ''; let ended = false;
    p.stdin.on('data', (c) => { input += c; });
    p.stdin.on('finish', () => { ended = true; });
    const call = { bin, args, opts, p, input: () => input, lines: () => input.split('\n').filter(Boolean).map((l) => JSON.parse(l)), ended: () => ended };
    calls.push(call);
    return p;
  };
  return { spawn, calls };
}
const tick = () => new Promise((r) => setImmediate(r));
const emit = async (call, ...events) => { for (const e of events) call.p.stdout.write(`${JSON.stringify(e)}\n`); await tick(); };
const say = (text) => ({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
const tool = (name) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input: {} }] } });
const result = (o = {}) => ({ type: 'result', subtype: 'success', is_error: false, num_turns: 1, total_cost_usd: 0.01, result: 'done', ...o });

function drive(o = {}) {
  const f = fakeSpawn();
  const killed = [];
  const d = createDrive({ spawn: f.spawn, bin: 'C:/bin/claude.exe', exists: () => true, kill: (pid) => { killed.push(pid); return true; }, uuid: () => ID, env: { PATH: '', CLAUDECODE: '1' }, waitMs: 50, ...o });
  return { d, f, killed };
}

test('start: a new session hidden in its folder, its own id, streaming input, the prompt as the first message', T, async () => {
  const { d, f } = drive();
  const job = d.start({ cwd: CWD, prompt: '/start-work ABC-1 "rm -rf"' });
  assert.equal(job.id, ID);
  assert.equal(job.state, 'working');
  const c = f.calls[0];
  assert.equal(c.bin, 'C:/bin/claude.exe');
  assert.deepEqual(c.args, ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--session-id', ID]);
  assert.equal(c.opts.cwd, CWD);
  assert.equal(c.opts.windowsHide, true);
  assert.equal(c.opts.shell, undefined);
  assert.equal(c.opts.env.CLAUDECODE, undefined, 'the markers of the session that started the server are dropped');
  await tick();
  assert.deepEqual(c.lines(), [{ type: 'user', message: { role: 'user', content: [{ type: 'text', text: '/start-work ABC-1 "rm -rf"' }] } }]);
  assert.equal(c.ended(), false, 'stdin stays open for the next message');
});

test('start: refuses an empty or long prompt, a missing folder and no claude; any Claude login drives any folder', T, () => {
  assert.throws(() => drive().d.start({ cwd: CWD, prompt: '  ' }), /empty/);
  assert.throws(() => drive().d.start({ cwd: CWD, prompt: 'x'.repeat(4001) }), /longer than 4000/);
  assert.throws(() => drive({ exists: () => false }).d.start({ cwd: CWD, prompt: 'x' }), /not on disk/);
  assert.throws(() => drive({ bin: null }).d.start({ cwd: CWD, prompt: 'x' }), /claude was not found/);
  // Owner, 2026-11-15 (R-ACCT-01): the login is not judged; account-guard, a hook of the driven session too, judges its tools.
  const { d, f } = drive({ account: () => 'R-ACCT-01: another login', env: { PATH: '', CLAUDE_CONFIG_DIR: 'C:/profiles/another-login' } });
  assert.equal(d.start({ cwd: CWD, prompt: 'x' }).state, 'working', 'no login check is left to refuse it');
  assert.equal(f.calls.length, 1);
});

test('events: text and tool calls become steps; a result makes it idle with the running cost', T, async () => {
  const { d, f } = drive();
  d.start({ cwd: CWD, prompt: 'go' });
  const c = f.calls[0];
  await emit(c, { type: 'system', subtype: 'init' }, say('Reading the plan'), tool('Bash'), tool('Edit'));
  let j = d.get(ID);
  assert.equal(j.state, 'working');
  assert.equal(j.tools, 2);
  assert.equal(j.last_tool, 'Edit');
  assert.deepEqual(j.steps.map((s) => [s.kind, s.text]), [['you', 'go'], ['text', 'Reading the plan'], ['tool', 'Bash'], ['tool', 'Edit']]);
  await emit(c, result({ total_cost_usd: 0.25, num_turns: 3, permission_denials: [{}, {}] }));
  j = d.get(ID);
  assert.equal(j.state, 'idle');
  assert.equal(j.cost_usd, 0.25);
  assert.equal(j.turns, 3);
  assert.equal(j.denials, 2);
  assert.equal(j.text, 'done');
});

test('steps keep the last 12, each cut to 300 characters', T, async () => {
  const { d, f } = drive();
  d.start({ cwd: CWD, prompt: 'go' });
  for (let i = 0; i < 20; i += 1) await emit(f.calls[0], say(`${i} ${'y'.repeat(400)}`));
  const s = d.get(ID).steps;
  assert.equal(s.length, 12);
  assert.match(s.at(-1).text, /^19 /);
  assert.ok(s.at(-1).text.length <= 300);
});

test('send: a message while idle starts a turn, one while working is queued; never on an ended session', T, async () => {
  const { d, f } = drive();
  d.start({ cwd: CWD, prompt: 'one' });
  const c = f.calls[0];
  d.send(ID, 'two');
  assert.equal(d.get(ID).queued, 1, 'sent while working: the CLI takes it after this turn');
  await emit(c, result(), { type: 'system', subtype: 'init' });
  assert.equal(d.get(ID).state, 'working', 'the queued message starts the next turn');
  await emit(c, result());
  assert.equal(d.get(ID).state, 'idle');
  d.send(ID, 'three');
  assert.equal(d.get(ID).state, 'working');
  await tick();
  assert.deepEqual(c.lines().map((l) => l.message.content[0].text), ['one', 'two', 'three']);
  assert.throws(() => d.send(ID, ' '), /empty/);
  assert.throws(() => d.send('nope', 'x'), /not driving/);
  c.p.emit('close', 0);
  assert.throws(() => d.send(ID, 'x'), /not running/);
});

test('interrupt: a control request; the error result it causes is an interrupt, not a failure', T, async () => {
  const { d, f } = drive();
  d.start({ cwd: CWD, prompt: 'go' });
  const c = f.calls[0];
  d.interrupt(ID);
  await tick();
  const req = c.lines()[1];
  assert.equal(req.type, 'control_request');
  assert.deepEqual(req.request, { subtype: 'interrupt' });
  assert.match(req.request_id, /^drive-\d+$/);
  await emit(c, { type: 'control_response', response: { subtype: 'success', request_id: req.request_id } }, result({ subtype: 'error_during_execution', is_error: true, result: '' }));
  const j = d.get(ID);
  assert.equal(j.state, 'idle');
  assert.equal(j.error, null);
  assert.equal(j.steps.at(-1).kind, 'interrupted');
  assert.throws(() => d.interrupt(ID), /not working/);
});

test('an error result that no interrupt caused is kept, and the session stays open', T, async () => {
  const { d, f } = drive();
  d.start({ cwd: CWD, prompt: 'go' });
  await emit(f.calls[0], result({ subtype: 'error_max_turns', is_error: true, result: '' }));
  assert.equal(d.get(ID).state, 'idle');
  assert.match(d.get(ID).error, /error_max_turns/);
});

test('stop: by PID tree; a failed kill keeps the job running with the reason', T, () => {
  let ok = false;
  const { d } = drive({ kill: () => ok });
  d.start({ cwd: CWD, prompt: 'go' });
  assert.equal(d.stop(ID), false);
  assert.equal(d.get(ID).state, 'working');
  assert.match(d.get(ID).error, /could not stop process 5000/);
  ok = true;
  assert.equal(d.stop(ID), true);
  assert.equal(d.get(ID).state, 'stopped');
  assert.equal(d.stop(ID), false, 'nothing left to stop');
});

test('the process ends on its own: code 0 is ended, any other code failed with the end of stderr', T, async () => {
  const a = drive();
  a.d.start({ cwd: CWD, prompt: 'go' });
  a.f.calls[0].p.emit('close', 0);
  assert.equal(a.d.get(ID).state, 'ended');
  const b = drive();
  b.d.start({ cwd: CWD, prompt: 'go' });
  b.f.calls[0].p.stderr.write('boom: no auth');
  await tick();
  b.f.calls[0].p.emit('close', 1);
  assert.equal(b.d.get(ID).state, 'failed');
  assert.match(b.d.get(ID).error, /boom: no auth/);
});

test('take over: only when idle; closes stdin, and the session is in VS Code once the process ends', T, async () => {
  const { d, f, killed } = drive();
  d.start({ cwd: CWD, prompt: 'go' });
  const c = f.calls[0];
  await assert.rejects(d.takeover(ID), /working/);
  await emit(c, result());
  const done = d.takeover(ID);
  await tick();
  assert.equal(c.ended(), true);
  assert.equal(d.get(ID).state, 'handing');
  c.p.emit('close', 0);
  const j = await done;
  assert.equal(j.state, 'vscode');
  assert.deepEqual(killed, []);
});

test('take over: a process that does not end in time is stopped by PID, then handed over', T, async () => {
  const { d, f, killed } = drive();
  d.start({ cwd: CWD, prompt: 'go' });
  await emit(f.calls[0], result());
  const j = await d.takeover(ID);
  assert.deepEqual(killed, [5000]);
  assert.equal(j.state, 'vscode');
});

test('hand back: resumes with -r, the text first, steps and cost carried; refused while live or still running', T, async () => {
  const { d, f } = drive();
  d.start({ cwd: CWD, prompt: 'go' });
  await emit(f.calls[0], say('first'), result({ total_cost_usd: 0.5 }));
  const s = { id: ID, cwd: CWD, live: false };
  assert.throws(() => d.handback(s, 'more'), /still running/);
  await emit(f.calls[0]);
  f.calls[0].p.emit('close', 0);
  assert.throws(() => d.handback({ ...s, live: true }, 'more'), /close its tab/);
  assert.throws(() => d.handback({ ...s, id: '../x' }, 'more'), /no such session/);
  const j = d.handback(s, 'more');
  const c = f.calls[1];
  assert.deepEqual(c.args, ['-r', ID, '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose']);
  assert.equal(c.opts.cwd, CWD);
  assert.equal(j.state, 'working');
  assert.ok(j.steps.some((x) => x.text === 'first'), 'the earlier steps stay');
  await emit(c, result({ total_cost_usd: 0.25 }));
  assert.equal(d.get(ID).cost_usd, 0.75, 'a resumed process counts from zero: the cost adds up');
});

test('hand back: a session the cockpit never drove can be taken in too, from its record', T, async () => {
  const { d, f } = drive();
  const j = d.handback({ id: ID, cwd: CWD, live: false }, 'continue');
  assert.equal(j.state, 'working');
  assert.deepEqual(f.calls[0].args.slice(0, 2), ['-r', ID]);
  assert.ok(!f.calls[0].args.includes('--permission-mode'), 'no mode known: the CLI default');
});

// Plan 041 slice 5, review 1 #4: what a resume would refuse is asked before the cockpit closes a VS Code tab.
test('check: the message, its folder and claude, with nothing started', T, () => {
  const { d, f } = drive({ exists: (p) => p !== 'C:\\Projects\\gone' });
  assert.doesNotThrow(() => d.check({ id: ID, cwd: CWD }, 'go'));
  assert.throws(() => d.check({ id: ID, cwd: CWD }, '  '), /empty/);
  assert.throws(() => d.check({ id: ID, cwd: 'C:\\Projects\\gone' }, 'go'), /not on disk/);
  assert.throws(() => d.check({ id: '../x', cwd: CWD }, 'go'), /no such session/);
  assert.equal(f.calls.length, 0, 'nothing ran');
});

// Plan 041 slice 5: a session taken from VS Code keeps the permission mode it had there, from an allowed list only.
test('hand back: the session keeps its permission mode; one that skips prompts is never passed on', T, async () => {
  const { d, f } = drive();
  d.handback({ id: ID, cwd: CWD, live: false }, 'continue', { mode: 'auto' });
  const a = f.calls[0].args;
  assert.equal(a[a.indexOf('--permission-mode') + 1], 'auto');
  d.stop(ID);
  d.handback({ id: ID, cwd: CWD, live: false }, 'again', { mode: 'bypassPermissions' });
  assert.ok(!f.calls[1].args.includes('--permission-mode'));
});

test('review 1 #1: after a take over, hand back waits until its VS Code tab was seen and closed, or a grace period', T, async () => {
  let t = Date.parse('2026-11-10T12:00:00Z');
  const { d, f } = drive({ now: () => t });
  d.start({ cwd: CWD, prompt: 'go' });
  await emit(f.calls[0], result());
  const done = d.takeover(ID);
  f.calls[0].p.emit('close', 0);
  await done;
  const s = { id: ID, cwd: CWD, live: false };
  assert.throws(() => d.handback(s, 'back'), /not been seen in VS Code yet/, 'the tab has not registered yet: it may still be opening');
  d.observe([{ id: ID, live: true, entrypoint: 'claude-vscode' }]);
  assert.throws(() => d.handback({ ...s, live: true }, 'back'), /close its tab/);
  d.observe([{ id: ID, live: false }]);
  assert.equal(d.handback(s, 'back').state, 'working', 'seen live, then closed');
  const b = drive({ now: () => t });
  b.d.start({ cwd: CWD, prompt: 'go' });
  await emit(b.f.calls[0], result());
  const bd = b.d.takeover(ID);
  b.f.calls[0].p.emit('close', 0);
  await bd;
  t += 3 * 60 * 1000;
  assert.equal(b.d.handback(s, 'back').state, 'working', 'never seen live: allowed after the grace period');
});

test('review 1 #2: a turn starts on the CLI\'s init and ends on its result, however the CLI treats queued messages', T, async () => {
  const { d, f } = drive();
  d.start({ cwd: CWD, prompt: 'one' });
  const c = f.calls[0];
  d.send(ID, 'two'); // folded into this turn by the CLI, or run as the next one: either way one state per event
  await emit(c, result());
  assert.equal(d.get(ID).state, 'idle');
  assert.equal(d.get(ID).queued, 0);
  await emit(c, { type: 'system', subtype: 'init' });
  assert.equal(d.get(ID).state, 'working', 'the queued message started the next turn');
  await emit(c, result());
  assert.equal(d.get(ID).state, 'idle');
});

test('review 1 #5, #6: a stop during a take over is no hand over; a failed kill at the timeout keeps the process known', T, async () => {
  const a = drive();
  a.d.start({ cwd: CWD, prompt: 'go' });
  await emit(a.f.calls[0], result());
  const pending = a.d.takeover(ID);
  a.d.stop(ID);
  assert.equal((await pending).state, 'stopped');
  const b = drive({ kill: () => false });
  b.d.start({ cwd: CWD, prompt: 'go' });
  await emit(b.f.calls[0], result());
  const j = await b.d.takeover(ID);
  assert.notEqual(j.state, 'vscode');
  assert.match(j.error, /could not stop process 5000/);
  assert.equal(b.d.running(ID), true, 'stopAll still sees it');
});

test('running: whether the cockpit has a process on a session (for /api/continue to refuse it)', T, () => {
  const { d } = drive();
  assert.equal(d.running(ID), false);
  d.start({ cwd: CWD, prompt: 'go' });
  assert.equal(d.running(ID), true);
  d.stop(ID);
  assert.equal(d.running(ID), false);
});

test('list and stopAll: every job, and every running process stopped when the server stops', T, () => {
  const ids = ['aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002'];
  const { d, killed } = drive({ uuid: () => ids.shift() });
  d.start({ cwd: CWD, prompt: 'a' });
  d.start({ cwd: CWD, prompt: 'b' });
  assert.equal(d.list().length, 2);
  d.stopAll();
  assert.deepEqual(killed, [5000, 5001]);
  assert.ok(d.list().every((j) => j.state === 'stopped'));
});


test('plan 063 S2: a job keeps what it was started for (project, ticket, scope, playbook), copied, and nothing when none is given', T, () => {
  const meta = { project: 'a', ticket: 'ABC-10', scope: ['ABC-11'], playbook: 'feature-development' };
  const { d } = drive();
  const job = d.start({ cwd: CWD, prompt: '/feature-development ABC-10', meta });
  assert.deepEqual(job.meta, meta);
  meta.scope.push('X-1');
  assert.deepEqual(d.get(ID).meta.scope, ['ABC-11'], 'a later change of the caller\'s object never reaches the job');
  assert.equal(drive().d.start({ cwd: CWD, prompt: 'x' }).meta, null);
});

test('plan 063 review: a job on a PR keeps the PR, so the board finds it with or without a ticket', T, () => {
  const pr = 'https://bitbucket.org/acme/shop-web/pull-requests/7';
  const job = drive().d.start({ cwd: CWD, prompt: '/pr-review', meta: { project: 'a', ticket: null, scope: [], playbook: 'pr-review', pr } });
  assert.equal(job.meta.pr, pr);
  assert.equal(job.meta.ticket, null);
  assert.ok(!('pr' in drive().d.start({ cwd: CWD, prompt: 'x', meta: { project: 'a', ticket: 'ABC-1' } }).meta), 'no PR, no key');
});
