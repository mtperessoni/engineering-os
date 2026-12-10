// Plan 079 slice 2a: the kit template remembers what a run learns, when it learns it. `stack` is the contract that starts
// and stops the stack (hidden, readiness by URL, PIDs in a state file, teardown by PID); `learn` appends one fact with its
// proof line to its area file in the run's kit worktree and commits it; the retro merges that worktree by rebase.
// Offline: temp dirs, a fake local server and fake git repositories created here; no network beyond 127.0.0.1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const T = { timeout: 60000 };
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(ROOT, 'playbooks', 'e2e-kit');
const TEMPLATE = path.join(DIR, 'assets', 'kit-template');
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');
const node = (args, opts = {}) => spawnSync(process.execPath, args, { encoding: 'utf8', windowsHide: true, ...opts });
const tmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
// A killed child can hold its folder for a moment on Windows: retry the removal.
const rm = (d) => {
  try {
    fs.rmSync(d, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  } catch (e) {
    // Only a folder the OS still holds after the retries is let go; any other error is a real failure.
    if (e.code !== 'EPERM' && e.code !== 'EBUSY') throw e;
  }
};
const freePort = () =>
  new Promise((resolve) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

// ---- stack ----------------------------------------------------------------------------------------------------------

const FAKE_SERVER = `
const http = require('node:http');
http.createServer((req, res) => res.end(JSON.stringify({ port: process.env.PORT ?? 'unset', fromFile: process.env.FROM_FILE ?? 'unset', fixed: process.env.FIXED ?? 'unset' })))
  .listen(Number(process.env.FAKE_PORT), '127.0.0.1');
`;

function stackKit(processes) {
  const kit = tmp('e2e-kit-stack-');
  fs.mkdirSync(path.join(kit, 'scripts'));
  fs.copyFileSync(path.join(TEMPLATE, 'scripts', 'stack.mjs'), path.join(kit, 'scripts', 'stack.mjs'));
  fs.writeFileSync(path.join(kit, 'server.cjs'), FAKE_SERVER);
  fs.writeFileSync(path.join(kit, 'app.env'), '# a comment\nFROM_FILE=file-value\n');
  fs.writeFileSync(path.join(kit, 'stack.config.json'), JSON.stringify({ processes }));
  const state = path.join(kit, 'state');
  const run = (cmd) => node([path.join(kit, 'scripts', 'stack.mjs'), cmd], { env: { ...process.env, E2E_STATE_DIR: state, PORT: '1' }, timeout: 40000 });
  return { kit, state, run };
}

test('stack up starts hidden processes, waits on the readiness URL, keeps PIDs in the state file, and down stops those PIDs', T, async () => {
  const port = await freePort();
  const { kit, state, run } = stackKit([
    { name: 'fake', command: process.execPath, args: ['server.cjs'], cwd: '.', port, ready: `http://127.0.0.1:${port}/`, readyTimeoutMs: 20000, envFiles: ['app.env'], env: { FAKE_PORT: String(port), FIXED: 'set-by-config' } },
  ]);
  let pid;
  try {
    const up = run('up');
    assert.equal(up.status, 0, up.stderr + up.stdout);
    assert.match(up.stdout, /fake: ready/);
    const rec = JSON.parse(fs.readFileSync(path.join(state, 'stack.json'), 'utf8'));
    pid = rec.processes[0].pid;
    assert.ok(Number.isInteger(pid) && alive(pid), 'the PID in the state file is the running process');
    // The child sees the env file and the config's env, and not the leaked PORT of the caller.
    const body = await (await fetch(`http://127.0.0.1:${port}/`)).json();
    assert.deepEqual(body, { port: 'unset', fromFile: 'file-value', fixed: 'set-by-config' });
    const status = run('status');
    assert.equal(status.status, 0);
    assert.match(status.stdout, new RegExp(`fake: running \\(pid ${pid}\\), ready`));
    const again = run('up');
    assert.match(again.stdout, /fake: already running/, 'up is idempotent');
    assert.equal(JSON.parse(fs.readFileSync(path.join(state, 'stack.json'), 'utf8')).processes[0].pid, pid);
    const down = run('down');
    assert.equal(down.status, 0, down.stderr + down.stdout);
    assert.ok(!alive(pid), 'the process is gone');
    assert.ok(!fs.existsSync(path.join(state, 'stack.json')), 'nothing is recorded as running');
    const after = run('status');
    assert.equal(after.status, 1);
    assert.match(after.stdout, /fake: stopped/);
  } finally {
    if (pid && alive(pid)) process.kill(pid);
    rm(kit);
  }
});

test('stack up that never gets ready fails within its bound and leaves nothing it started running', T, async () => {
  const port = await freePort();
  const { kit, state, run } = stackKit([
    { name: 'slow', command: process.execPath, args: ['-e', "require('fs').writeFileSync(process.env.PIDFILE, String(process.pid)); setInterval(() => {}, 1000)"], ready: `http://127.0.0.1:${port}/`, readyTimeoutMs: 1500, readyIntervalMs: 200 },
  ]);
  const pidFile = path.join(kit, 'slow.pid');
  fs.writeFileSync(path.join(kit, 'stack.config.json'), JSON.stringify({ processes: [{ name: 'slow', command: process.execPath, args: ['-e', "require('fs').writeFileSync(process.env.PIDFILE, String(process.pid)); setInterval(() => {}, 1000)"], env: { PIDFILE: pidFile }, ready: `http://127.0.0.1:${port}/`, readyTimeoutMs: 1500, readyIntervalMs: 200 }] }));
  try {
    const t0 = Date.now();
    const up = run('up');
    const started = Number(fs.readFileSync(pidFile, 'utf8'));
    assert.ok(Number.isInteger(started) && !alive(started), 'the process the failed up started is dead after the abort');
    assert.equal(up.status, 1);
    assert.match(up.stderr, /slow: not ready at http:\/\/127\.0\.0\.1:\d+\/ within 1500 ms; log /);
    assert.ok(Date.now() - t0 < 30000, 'bounded');
    assert.ok(!fs.existsSync(path.join(state, 'stack.json')), 'the failed process is not left recorded');
    assert.ok(fs.existsSync(path.join(state, 'stack', 'slow.log')), 'its log is kept');
  } finally {
    rm(kit);
  }
});

test('stack refuses a command that does not exist, and a config with no process says so', T, () => {
  const { kit, run } = stackKit([{ name: 'ghost', command: 'definitely-not-a-command-79' }]);
  try {
    const up = run('up');
    assert.equal(up.status, 1);
    assert.match(up.stderr, /ghost: could not start/);
    fs.writeFileSync(path.join(kit, 'stack.config.json'), JSON.stringify({ processes: [] }));
    assert.match(run('status').stdout, /no process in the config/);
  } finally {
    rm(kit);
  }
});

test('stack starts every process hidden and stops by PID, never by image name', T, () => {
  const s = fs.readFileSync(path.join(TEMPLATE, 'scripts', 'stack.mjs'), 'utf8');
  assert.match(s, /windowsHide: true/);
  assert.match(s, /detached: true/);
  assert.match(s, /\['\/PID', String\(pid\), '\/T', '\/F'\]/, 'taskkill by PID with its children');
  assert.doesNotMatch(s, /\/IM|pkill|killall/, 'no kill by image name (R-OPS-01)');
  const pkg = JSON.parse(fs.readFileSync(path.join(TEMPLATE, 'package.json'), 'utf8'));
  assert.match(pkg.scripts.stack, /node scripts\/stack\.mjs/);
  assert.match(pkg.scripts.learn, /node scripts\/learn\.mjs/);
  assert.ok(Array.isArray(JSON.parse(fs.readFileSync(path.join(TEMPLATE, 'stack.config.json'), 'utf8')).processes), 'the template ships the config to fill');
});

// ---- learn ----------------------------------------------------------------------------------------------------------

const git = (cwd, ...args) => {
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout.trim();
};
const AREA = ['# Area: tickets', '', 'Prose the parser ignores.', '', '## Routes', '- `/tickets`: the queue', '  observed: 2026-11-01 run r1', '', '## Traps', '- the status select opens in a portal', '  proved: 2026-11-02 harvest by specs/regression/tickets/a.spec.ts', '', '## Retired', ''].join('\n');

function learnKit() {
  const kit = tmp('e2e-kit-learn-');
  git(kit, 'init', '-q', '-b', 'main');
  git(kit, 'config', 'user.name', 'tester');
  git(kit, 'config', 'user.email', 'tester@example.com');
  git(kit, 'config', 'core.autocrlf', 'false');
  fs.mkdirSync(path.join(kit, 'scripts'));
  fs.mkdirSync(path.join(kit, 'areas'));
  for (const f of ['learn.mjs', 'areas-lib.mjs']) fs.copyFileSync(path.join(TEMPLATE, 'scripts', f), path.join(kit, 'scripts', f));
  fs.copyFileSync(path.join(TEMPLATE, '.gitattributes'), path.join(kit, '.gitattributes'));
  fs.writeFileSync(path.join(kit, 'areas', 'tickets.md'), AREA);
  fs.writeFileSync(path.join(kit, 'areas', 'admin.md'), '# Area: admin\n\n## Traps\n');
  git(kit, 'add', '.');
  git(kit, 'commit', '-q', '-m', 'seed');
  return kit;
}
const learn = (kit, ...args) => node([path.join(kit, 'scripts', 'learn.mjs'), ...args]);
const PROOF = 'proved: 2026-12-10 run by specs/tickets/K-1/a.spec.ts';

test('learn appends one fact line and its proof line to the area file and commits only that file', T, () => {
  const kit = learnKit();
  try {
    fs.writeFileSync(path.join(kit, 'unrelated.txt'), 'another session\'s work');
    git(kit, 'add', 'unrelated.txt');
    const before = fs.readFileSync(path.join(kit, 'areas', 'tickets.md'), 'utf8').split('\n');
    const r = learn(kit, '--area', 'tickets', '--kind', 'trap', '--fact', 'the confirm dialog has two OK buttons: scope to the dialog', '--proof', PROOF);
    assert.equal(r.status, 0, r.stderr + r.stdout);
    const after = fs.readFileSync(path.join(kit, 'areas', 'tickets.md'), 'utf8').split('\n');
    // Existing lines are untouched and in order; the two new lines sit at the end of the Traps section.
    assert.equal(after.length, before.length + 2);
    const at = after.indexOf('- the confirm dialog has two OK buttons: scope to the dialog');
    assert.equal(after[at + 1], `  ${PROOF}`);
    assert.deepEqual(after.filter((l) => !l.includes('confirm dialog') && l !== `  ${PROOF}`), before);
    assert.ok(at > after.indexOf('## Traps') && at < after.indexOf('## Retired'), 'inside the Traps section');
    assert.equal(git(kit, 'log', '-1', '--format=%s'), 'learn(tickets): the confirm dialog has two OK buttons: scope to the dialog');
    assert.equal(git(kit, 'show', '--name-only', '--format=', 'HEAD'), 'areas/tickets.md', 'only the area file is committed');
    assert.match(git(kit, 'status', '--porcelain'), /^A  unrelated\.txt/m, 'the other staged work stays staged');
    // The same fact again is a no-op, not a second line.
    const dup = learn(kit, '--area', 'tickets', '--kind', 'trap', '--fact', 'the confirm dialog has two OK buttons: scope to the dialog', '--proof', PROOF);
    assert.equal(dup.status, 0);
    assert.match(dup.stdout, /already known/);
    assert.equal(git(kit, 'rev-list', '--count', 'HEAD'), '2');
  } finally {
    rm(kit);
  }
});

test('learn writes a fact of another kind into its own section, creating it before Retired when the file lacks it', T, () => {
  const kit = learnKit();
  try {
    const r = learn(kit, '--area', '@tickets', '--kind', 'spec', '--fact', '`specs/regression/tickets/queue.spec.ts`', '--proof', 'observed: 2026-12-10 run-7');
    assert.equal(r.status, 0, r.stderr);
    const text = fs.readFileSync(path.join(kit, 'areas', 'tickets.md'), 'utf8');
    assert.ok(text.indexOf('## Regression specs') > text.indexOf('## Traps') && text.indexOf('## Regression specs') < text.indexOf('## Retired'));
    assert.match(text, /## Regression specs\n- `specs\/regression\/tickets\/queue\.spec\.ts`\n {2}observed: 2026-12-10 run-7\n/);
  } finally {
    rm(kit);
  }
});

test('learn refuses a line with no proof line, a malformed one, an unknown area or kind, and a multi-line fact; nothing is written', T, () => {
  const kit = learnKit();
  try {
    const head = git(kit, 'rev-parse', 'HEAD');
    const file = path.join(kit, 'areas', 'tickets.md');
    const original = fs.readFileSync(file, 'utf8');
    const cases = [
      [['--area', 'tickets', '--kind', 'trap', '--fact', 'x'], /proof/],
      [['--area', 'tickets', '--kind', 'trap', '--fact', 'x', '--proof', 'because I said so'], /proof/],
      [['--area', 'tickets', '--kind', 'trap', '--fact', 'x', '--proof', 'proved: 2026-12-10 run'], /proof/],
      [['--area', 'tickets', '--kind', 'trap', '--fact', 'x', '--proof', 'proved: 2026-13-45 run by a.spec.ts'], /proof/],
      [['--area', 'nope', '--kind', 'trap', '--fact', 'x', '--proof', PROOF], /unknown area "nope".*admin, tickets/],
      [['--area', '../tickets', '--kind', 'trap', '--fact', 'x', '--proof', PROOF], /unknown area/],
      [['--area', 'tickets', '--kind', 'secret', '--fact', 'x', '--proof', PROOF], /unknown kind/],
      [['--area', 'tickets', '--kind', 'trap', '--fact', 'two\nlines', '--proof', PROOF], /one line/],
      [['--area', 'tickets', '--kind', 'trap', '--fact', '', '--proof', PROOF], /fact/],
    ];
    for (const [args, re] of cases) {
      const r = learn(kit, ...args);
      assert.equal(r.status, 1, args.join(' '));
      assert.match(r.stderr, re, args.join(' '));
    }
    assert.equal(fs.readFileSync(file, 'utf8'), original);
    assert.equal(git(kit, 'rev-parse', 'HEAD'), head);
  } finally {
    rm(kit);
  }
});

test('learn commits in the tree it runs in: a run\'s kit worktree, merged at the retro by rebase over other runs\' commits', T, () => {
  const kit = learnKit();
  const base = tmp('e2e-kit-runs-');
  try {
    // Two runs, each in its own worktree of the kit, learn a trap into the same section; a third commit lands on main meanwhile.
    for (const run of ['run-a', 'run-b']) git(kit, 'worktree', 'add', '-q', path.join(base, run), '-b', `run/${run}`);
    const a = learn(path.join(base, 'run-a'), '--area', 'tickets', '--kind', 'trap', '--fact', 'trap from run a', '--proof', PROOF);
    const b = learn(path.join(base, 'run-b'), '--area', 'tickets', '--kind', 'trap', '--fact', 'trap from run b', '--proof', 'observed: 2026-12-10 run-b');
    assert.equal(a.status, 0, a.stderr);
    assert.equal(b.status, 0, b.stderr);
    assert.ok(!fs.readFileSync(path.join(kit, 'areas', 'tickets.md'), 'utf8').includes('run a'), 'the kit itself is untouched until the retro');
    // The retro of each run, as references/retro.md §4 states it: rebase on the kit's branch, then fast-forward the kit.
    for (const run of ['run-a', 'run-b']) {
      git(path.join(base, run), 'rebase', 'main');
      git(kit, 'merge', '--ff-only', `run/${run}`);
    }
    const merged = fs.readFileSync(path.join(kit, 'areas', 'tickets.md'), 'utf8');
    assert.match(merged, /trap from run a\n {2}proved: 2026-12-10 run by specs\/tickets\/K-1\/a\.spec\.ts/);
    assert.match(merged, /trap from run b\n {2}observed: 2026-12-10 run-b/);
    assert.match(merged, /the status select opens in a portal/, 'no earlier line is lost');
    assert.doesNotMatch(merged, /<<<<<<<|>>>>>>>/);
    const r = read('references/retro.md');
    for (const phrase of [/git -C <kit> worktree add/, /git -C <worktree> rebase/, /merge --ff-only run\/<run name>/]) assert.match(r, phrase);
  } finally {
    spawnSync('git', ['-C', kit, 'worktree', 'prune'], { windowsHide: true });
    rm(base);
    rm(kit);
  }
});

test('the retro and the harvest state B5 and its write filter once, with the reason', T, () => {
  const r = read('references/retro.md');
  assert.match(r, /\*\*Never discover the same thing twice \(B5\)\.\*\*/);
  // Plan 079 slice 1: the write filter's one home is shared/knowledge.md §11 (the test memory); the retro points to it.
  assert.match(r, /the write filter of `shared\/knowledge\.md` §11/);
  assert.doesNotMatch(r, /a record id or a count/, 'stated once (R-SSOT-01)');
  const k = fs.readFileSync(path.join(ROOT, 'playbooks', '_shared', 'knowledge.md'), 'utf8');
  assert.match(k, /the way to reach a thing, never its current value/);
  assert.match(k, /a record id, a count/);
  assert.match(k, /because a pinned value goes stale/i);
  assert.match(r, /npm run learn -- --area <tag> --kind <kind> --fact "<text>" --proof "proved: <date> run by <spec or command>"/);
  assert.match(r, /\bobserved: <date> <run>/);
  assert.match(r, /refuses a fact with no proof line/);
  const h = read('references/harvest.md');
  assert.match(h, /`retro\.md` §2a/, 'the harvest points to the one statement of B5');
  assert.match(h, /`harvest` as the proof kind/);
  assert.doesNotMatch(h, /never its current value/, 'stated once (R-SSOT-01)');
});
