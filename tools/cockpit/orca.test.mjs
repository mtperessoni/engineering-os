// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findOrca, followCommand, createOrca } from './orca.mjs';
import { itemLine, follow } from './follow.mjs';

const T = { timeout: 5000 };
const ID = '0f6a2c1e-1111-4222-8333-944455556666';

test('plan 063 S2b: Orca is found from its own variable, else its Windows install, else not at all', T, () => {
  const exists = (p) => p.endsWith('orca.exe');
  assert.equal(findOrca({ env: { ORCA_CLI_COMMAND: 'C:\\o\\orca.exe' }, exists }), 'C:\\o\\orca.exe');
  assert.equal(findOrca({ env: { LOCALAPPDATA: 'C:\\L' }, exists, platform: 'win32' }), 'C:\\L\\Programs\\orca\\resources\\bin\\orca.exe');
  assert.equal(findOrca({ env: { LOCALAPPDATA: 'C:\\L' }, exists: () => false, platform: 'win32' }), null);
  assert.equal(findOrca({ env: {}, exists, platform: 'linux' }), null);
});

test('Linux and macOS: Orca\'s CLI on the PATH; on Linux never a bare orca, the GNOME screen reader', T, () => {
  const on = (...files) => (p) => files.includes(p);
  const env = { PATH: '/usr/local/bin:/usr/bin:/home/user/.local/bin' };
  assert.equal(findOrca({ env, exists: on('/usr/bin/orca', '/home/user/.local/bin/orca-ide'), platform: 'linux' }), '/home/user/.local/bin/orca-ide');
  assert.equal(findOrca({ env, exists: on('/usr/bin/orca'), platform: 'linux' }), null, 'the screen reader is never run');
  assert.equal(findOrca({ env, exists: on('/usr/local/bin/orca'), platform: 'darwin' }), '/usr/local/bin/orca');
  assert.equal(findOrca({ env: { ...env, ORCA_CLI_COMMAND: '/opt/orca/bin/orca' }, exists: on('/opt/orca/bin/orca', '/home/user/.local/bin/orca-ide'), platform: 'linux' }), '/opt/orca/bin/orca', 'the one Orca exports wins');
});

test('plan 063 S2b: the tab opens in the session\'s workspace, hidden, titled, running the follower', T, async () => {
  const calls = [];
  const execFile = (exe, args, opts, cb) => { calls.push({ exe, args, opts }); cb(null, JSON.stringify({ ok: true, result: { terminal: { handle: 'term_1' } } })); };
  const orca = createOrca({ env: { ORCA_CLI_COMMAND: 'orca.exe' }, exists: () => true, execFile });
  assert.equal(orca.available(), true);
  const r = await orca.follow({ cwd: 'C:\\w\\shop', id: ID, title: 'SHOP-7 · Feature Development', base: 'http://127.0.0.1:4317' });
  assert.deepEqual(r, { handle: 'term_1' });
  const { args, opts } = calls[0];
  assert.equal(opts.windowsHide, true);
  assert.deepEqual(args.slice(0, 6), ['terminal', 'create', '--worktree', 'path:C:/w/shop', '--title', 'SHOP-7 · Feature Development']);
  assert.ok(!args.includes('--focus'), 'the tab never takes the focus');
  assert.equal(args[args.indexOf('--command') + 1], followCommand({ base: 'http://127.0.0.1:4317', id: ID }));
  assert.match(followCommand({ base: 'http://127.0.0.1:4317', id: ID }), new RegExp(`^node ".+/follow\\.mjs" "http://127\\.0\\.0\\.1:4317" "${ID}"$`));
});

test('plan 063 S2b: without Orca, or when Orca refuses, the reason comes back', T, async () => {
  const none = createOrca({ env: {}, exists: () => false });
  assert.equal(none.available(), false);
  await assert.rejects(none.follow({ cwd: 'C:/w', id: ID, title: 't', base: 'http://127.0.0.1:1' }), /not found/);
  const refused = createOrca({ env: { ORCA_CLI_COMMAND: 'orca.exe' }, exists: () => true,
    execFile: (_e, _a, _o, cb) => cb(new Error('exit 1'), JSON.stringify({ ok: false, error: { code: 'selector_not_found', message: 'no workspace at that path' } })) });
  await assert.rejects(refused.follow({ cwd: 'C:/w', id: ID, title: 't', base: 'http://127.0.0.1:1' }), /no workspace at that path/);
});

test('plan 063 S6: show names the worktree for its ticket, marks it unread and links the ticket, hidden, never focused', T, async () => {
  const calls = [];
  const execFile = (exe, args, opts, cb) => { calls.push({ args, opts }); cb(null, JSON.stringify({ ok: true, result: {} })); };
  const orca = createOrca({ env: { ORCA_CLI_COMMAND: 'orca.exe' }, exists: () => true, execFile });
  await orca.show({ path: 'C:\\w\\shop-SHOP-7', title: '-SHOP-7 · Feature Development', url: 'https://acme.atlassian.net/browse/SHOP-7' });
  assert.deepEqual(calls.map((c) => c.args.slice(0, 2)), [['worktree', 'set'], ['reference', 'add']]);
  assert.deepEqual(calls[0].args, ['worktree', 'set', '--worktree', 'path:C:/w/shop-SHOP-7', '--display-name', 'SHOP-7 · Feature Development', '--unread', '--json']);
  assert.deepEqual(calls[1].args, ['reference', 'add', 'https://acme.atlassian.net/browse/SHOP-7', '--worktree', 'path:C:/w/shop-SHOP-7', '--json']);
  assert.ok(calls.every((c) => c.opts.windowsHide && !c.args.includes('--focus') && !c.args.includes('activate')));
  calls.length = 0;
  await orca.show({ path: 'C:/w/x', title: 'X', url: 'javascript:alert(1)' });
  assert.equal(calls.length, 1, 'a link that is not https is never sent');
  const refused = createOrca({ env: { ORCA_CLI_COMMAND: 'orca.exe' }, exists: () => true,
    execFile: (_e, _a, _o, cb) => cb(new Error('exit 1'), JSON.stringify({ ok: false, error: { message: 'no workspace at that path' } })) });
  await assert.rejects(refused.show({ path: 'C:/w', title: 't' }), /no workspace at that path/);
});

test('plan 063 S2b: the follower prints the panel\'s items as lines', T, () => {
  assert.equal(itemLine({ kind: 'you', at: '2026-11-24T10:05:00', text: '<command-name>/feature-development</command-name><command-args>SHOP-7</command-args>' }), '10:05  You: /feature-development SHOP-7');
  assert.equal(itemLine({ kind: 'tool', at: '2026-11-24T10:06:00', name: 'Read', summary: 'a.ts' }), '10:06  > Read a.ts');
  assert.equal(itemLine({ kind: 'result', ok: true, text: 'fine' }), null);
  assert.match(itemLine({ kind: 'result', ok: false, at: '2026-11-24T10:07:00', text: 'boom' }), /! boom/);
  assert.equal(itemLine({ kind: 'text', at: '2026-11-24T10:08:00', text: 'one\ntwo' }), '10:08  one\n        two');
});

test('plan 063 S2b: the follower reads on from the offset and stops when the run ends', T, async () => {
  const urls = [], out = [];
  const lives = [{ status: 200, body: { items: [{ kind: 'text', at: '2026-11-24T10:00:00', text: 'hi' }], next: 120 } }, { status: 200, body: { items: [{ kind: 'text', at: '2026-11-24T10:01:00', text: 'done' }], next: 180 } }];
  const jobs = [{ status: 200, body: { state: 'working' } }, { status: 200, body: { state: 'stopped' } }];
  const get = async (u) => { urls.push(u); return u.includes('/api/live') ? lives.shift() : jobs.shift(); };
  const end = await follow({ base: 'http://127.0.0.1:9', id: ID, get, print: (l) => out.push(l), sleep: async () => {} });
  assert.equal(end, 'stopped');
  assert.ok(urls[0].includes('/api/drive') && urls[1].includes('/api/live'), 'the job first, so the read after an end holds the last words');
  assert.ok(urls[3].endsWith('&from=120'), 'the second read starts where the first ended');
  assert.ok(out.includes('10:00  hi') && out.includes('10:01  done'));
  assert.match(out.at(-1), /stopped following/);
});

test('plan 063 S2b: an earlier run of the session, ended or handed to VS Code, does not end the follower', T, async () => {
  let t = 0;
  const end = await follow({ base: 'http://127.0.0.1:9', id: ID, now: () => t, sleep: async () => { t += 31 * 60 * 1000; }, print: () => {},
    get: async (u) => (u.includes('/api/live') ? { status: 200, body: { items: [], next: 5 } } : { status: 200, body: { state: 'vscode' } }) });
  assert.equal(end, 'quiet', 'it follows until the session goes quiet');
});

test('plan 063 S2b: a terminal never receives the control characters of a transcript', T, () => {
  const ESC = String.fromCharCode(27), BEL = String.fromCharCode(7);
  const line = itemLine({ kind: 'text', at: '2026-11-24T10:00:00', text: `a${ESC}]52;c;ZXZpbA==${BEL}b` });
  assert.ok(!line.includes(ESC) && !line.includes(BEL));
  assert.ok(!itemLine({ kind: 'tool', at: '2026-11-24T10:00:00', name: 'Bash', summary: `ls${ESC}[2J` }).includes(ESC));
});

test('plan 063 S2b: the follower ends when the cockpit is gone, and after a quiet half hour', T, async () => {
  const gone = await follow({ base: 'http://127.0.0.1:9', id: ID, get: async () => { throw new Error('ECONNREFUSED'); }, print: () => {}, sleep: async () => {} });
  assert.equal(gone, 'gone');
  let t = 0;
  const quiet = await follow({ base: 'http://127.0.0.1:9', id: ID, now: () => t, sleep: async () => { t += 31 * 60 * 1000; },
    get: async (u) => (u.includes('/api/live') ? { status: 200, body: { items: [], next: 5 } } : { status: 404, body: {} }), print: () => {} });
  assert.equal(quiet, 'quiet');
});
