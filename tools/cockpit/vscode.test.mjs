// Tests for tools/cockpit/vscode.mjs and POST /api/open (plan 018 slice 2). Offline: fake files, a fake spawn.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { findCode, parseJsonc, fileUriPath, vscodeWindows, windowFor, openSteps, resumeSteps, createOpener, storagePathFor } from './vscode.mjs';
import { createServer } from './serve.mjs';

const T = { timeout: 15000 };

const live = (o = {}) => ({ id: 'aaaaaaaa-1111', live: true, entrypoint: 'claude-vscode', cwd: 'C:\\Projects\\eos', ...o });
const storage = (o = {}) => JSON.stringify({
  windowsState: {
    lastActiveWindow: { folder: 'file:///c%3A/Projects/eos', backupPath: 'x' },
    openedWindows: [{ workspaceIdentifier: { id: 'w1', configURIPath: 'file:///c%3A/Client/client.code-workspace' } }, { folder: 'vscode-remote://ssh/home/x' }],
    ...o,
  },
});
const workspace = `{
  // the client's repos
  "folders": [
    { "path": "app" },
    { "path": "C:/Elsewhere/lib", "name": "lib // not a comment" },
  ],
  /* settings */ "settings": { "x": "http://example" },
}`;
const files = { 'C:/Client/client.code-workspace': workspace };
// Windows paths are case-insensitive (storage.json writes the drive in lowercase).
const readFile = (p) => { const k = Object.keys(files).find((f) => f.toLowerCase() === String(p).replace(/\\/g, '/').toLowerCase()); if (k) return files[k]; throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' }); };

test('the code CLI: Code.exe and cli.js beside the code.cmd on PATH (no shell); VSCODE_BIN wins', T, () => {
  const have = new Set(['C:\\VS\\bin\\code.cmd', 'C:\\VS\\Code.exe', 'C:\\VS\\resources\\app\\out\\cli.js']);
  const exists = (p) => have.has(p);
  assert.deepEqual(findCode({ env: { PATH: 'C:\\x;C:\\VS\\bin' }, exists, platform: 'win32' }), { exe: 'C:\\VS\\Code.exe', args: ['C:\\VS\\resources\\app\\out\\cli.js'], env: { ELECTRON_RUN_AS_NODE: '1' } });
  assert.equal(findCode({ env: { PATH: 'C:\\x' }, exists, platform: 'win32' }), null);
  assert.deepEqual(findCode({ env: { PATH: '/usr/bin' }, exists: (p) => p === '/usr/bin/code', platform: 'linux' }), { exe: '/usr/bin/code', args: [], env: {} });
  assert.deepEqual(findCode({ env: { VSCODE_BIN: 'D:\\code.exe' }, exists, platform: 'win32' }).exe, 'D:\\code.exe');
});

test('JSONC: comments and trailing commas go, strings stay whole', T, () => {
  const v = parseJsonc(workspace);
  assert.deepEqual(v.folders, [{ path: 'app' }, { path: 'C:/Elsewhere/lib', name: 'lib // not a comment' }]);
  assert.equal(v.settings.x, 'http://example');
  assert.equal(parseJsonc('not json'), null);
  assert.deepEqual(parseJsonc('{"a": "x,]", "b": [1, 2, // c\n],}'), { a: 'x,]', b: [1, 2] }, 'review 1: a comma inside a string stays');
});

test('file URIs: a Windows drive, encoded; a remote URI is no local path', T, () => {
  assert.equal(fileUriPath('file:///c%3A/Projects/eos'), 'c:/Projects/eos');
  assert.equal(fileUriPath('file:///home/me/x%20y'), '/home/me/x y');
  assert.equal(fileUriPath('vscode-remote://ssh/home/x'), null);
  assert.equal(fileUriPath('file://server/share/repo'), '//server/share/repo', 'review 1: a UNC share keeps its host');
});

test('review 1: VSCODE_BIN may name the code.cmd shim; the window list lives where VS Code keeps it on each system', T, () => {
  const have = new Set(['D:\\VS\\bin\\code.cmd', 'D:\\VS\\Code.exe', 'D:\\VS\\resources\\app\\out\\cli.js']);
  assert.deepEqual(findCode({ env: { VSCODE_BIN: 'D:\\VS\\bin\\code.cmd' }, exists: (p) => have.has(p), platform: 'win32' }),
    { exe: 'D:\\VS\\Code.exe', args: ['D:\\VS\\resources\\app\\out\\cli.js'], env: { ELECTRON_RUN_AS_NODE: '1' } });
  assert.equal(findCode({ env: { VSCODE_BIN: 'D:\\X\\code.cmd' }, exists: () => false, platform: 'win32' }), null, 'a .cmd with no Code.exe beside it cannot run without a shell');
  assert.equal(storagePathFor({ platform: 'win32', env: { APPDATA: 'C:\\Users\\me\\AppData\\Roaming' }, home: 'C:\\Users\\me' }), path.join('C:\\Users\\me\\AppData\\Roaming', 'Code', 'User', 'globalStorage', 'storage.json'));
  assert.equal(storagePathFor({ platform: 'darwin', env: {}, home: '/Users/me' }), path.join('/Users/me', 'Library', 'Application Support', 'Code', 'User', 'globalStorage', 'storage.json'));
  assert.equal(storagePathFor({ platform: 'linux', env: { XDG_CONFIG_HOME: '/cfg' }, home: '/home/me' }), path.join('/cfg', 'Code', 'User', 'globalStorage', 'storage.json'));
  assert.equal(storagePathFor({ platform: 'linux', env: {}, home: '/home/me' }), path.join('/home/me', '.config', 'Code', 'User', 'globalStorage', 'storage.json'));
});

test('review 1: a window on a UNC share holds the sessions under it', T, () => {
  const ws = vscodeWindows({ storage: JSON.stringify({ windowsState: { lastActiveWindow: { folder: 'file://server/share/repo' } } }), readFile });
  assert.equal(windowFor('\\\\server\\share\\repo\\src', ws)?.target, '//server/share/repo');
});

test('windows: the open VS Code windows, a folder or a workspace and its folders, the last active first', T, () => {
  const ws = vscodeWindows({ storage: storage(), readFile });
  assert.deepEqual(ws, [
    { target: 'c:/Projects/eos', folders: ['c:/Projects/eos'] },
    { target: 'c:/Client/client.code-workspace', folders: ['c:/Client/app', 'C:/Elsewhere/lib'] },
  ]);
  assert.deepEqual(vscodeWindows({ storage: 'garbage', readFile }), []);
  assert.deepEqual(vscodeWindows({ storage: storage({ openedWindows: [{ workspaceIdentifier: { configURIPath: 'file:///c%3A/Gone/x.code-workspace' } }] }), readFile }).length, 1, 'an unreadable workspace file is skipped');
  // Review 1: an untitled workspace (Workspaces/<id>/workspace.json) cannot be brought forward by `code <file>`: it
  // would open as a JSON file in the active window, and the URL would follow it there.
  files['C:/AppData/Code/Workspaces/123/workspace.json'] = '{"folders": [{"path": "C:/Projects/eos"}]}';
  const untitled = vscodeWindows({ storage: storage({ lastActiveWindow: { workspaceIdentifier: { configURIPath: 'file:///c%3A/AppData/Code/Workspaces/123/workspace.json' } }, openedWindows: [] }), readFile });
  assert.deepEqual(untitled, []);
});

test('the window of a session: the deepest folder that holds its folder, whatever the case and slashes', T, () => {
  const ws = vscodeWindows({ storage: storage(), readFile });
  assert.equal(windowFor('C:\\Projects\\eos', ws).target, 'c:/Projects/eos');
  assert.equal(windowFor('C:\\Projects\\eos\\tools', ws).target, 'c:/Projects/eos');
  assert.equal(windowFor('c:/client/APP/src', ws).target, 'c:/Client/client.code-workspace');
  assert.equal(windowFor('C:\\Projects\\eos-other', ws), null, 'a sibling with a common prefix is not inside');
  assert.equal(windowFor(null, ws), null);
  const nested = [{ target: 'outer', folders: ['C:/A'] }, { target: 'inner', folders: ['C:/A/B'] }];
  assert.equal(windowFor('C:/A/B/c', nested).target, 'inner');
});

test('the steps: bring its window forward, then open the session tab; refused for an ended, terminal or unplaced session', T, () => {
  const ws = vscodeWindows({ storage: storage(), readFile });
  assert.deepEqual(openSteps(live(), ws), { window: 'c:/Projects/eos', steps: [['c:/Projects/eos'], ['--open-url', 'vscode://anthropic.claude-code/open?session=aaaaaaaa-1111']] });
  assert.match(openSteps(live({ live: false }), ws).error, /not open in VS Code/);
  assert.match(openSteps(live({ entrypoint: 'cli' }), ws).error, /not open in VS Code/);
  assert.match(openSteps(live({ cwd: 'D:\\nowhere' }), ws).error, /no open VS Code window holds D:\\nowhere/);
});

test('plan 038: a take over opens an ended session in the window of its folder, which resumes it; never a live one', T, async () => {
  const ws = vscodeWindows({ storage: storage(), readFile });
  const ended = { id: 'aaaaaaaa-1111', cwd: 'C:\\Projects\\eos', live: false, entrypoint: 'sdk-cli' };
  assert.deepEqual(resumeSteps(ended, ws), { window: 'c:/Projects/eos', steps: [['c:/Projects/eos'], ['--open-url', 'vscode://anthropic.claude-code/open?session=aaaaaaaa-1111']] });
  assert.match(resumeSteps({ ...ended, live: true }, ws).error, /still open/);
  assert.match(resumeSteps({ ...ended, id: '../x' }, ws).error, /no such session/);
  assert.match(resumeSteps({ ...ended, cwd: 'D:\\nowhere' }, ws).error, /no open VS Code window holds D:\\nowhere/);
  const calls = [];
  const spawn = (exe, args) => { calls.push(args); const h = {}; setTimeout(() => h.exit?.(0), 1); return { on: (ev, fn) => { h[ev] = fn; } }; };
  const opener = createOpener({ spawn, code: { exe: 'C', args: [], env: {} }, storagePath: 'S', readFile: () => storage(), delayMs: 0 });
  assert.deepEqual(await opener.resume(ended), { window: 'c:/Projects/eos' });
  assert.deepEqual(calls, [['c:/Projects/eos'], ['--open-url', 'vscode://anthropic.claude-code/open?session=aaaaaaaa-1111']]);
});

test('the opener: runs each step hidden through the CLI, one after the other, and reports the window', T, async () => {
  const calls = [];
  const spawn = (exe, args, opts) => {
    calls.push({ exe, args, hide: opts.windowsHide, env: opts.env.ELECTRON_RUN_AS_NODE, shell: opts.shell });
    const handlers = {};
    setTimeout(() => handlers.exit?.(0), 1);
    return { on: (ev, fn) => { handlers[ev] = fn; }, unref: () => {} };
  };
  const opener = createOpener({ spawn, code: { exe: 'C:\\VS\\Code.exe', args: ['cli.js'], env: { ELECTRON_RUN_AS_NODE: '1' } }, storagePath: 'S', readFile: (p) => (p === 'S' ? storage() : readFile(p)), delayMs: 0 });
  assert.deepEqual(await opener.open(live()), { window: 'c:/Projects/eos' });
  assert.deepEqual(calls, [
    { exe: 'C:\\VS\\Code.exe', args: ['cli.js', 'c:/Projects/eos'], hide: true, env: '1', shell: false },
    { exe: 'C:\\VS\\Code.exe', args: ['cli.js', '--open-url', 'vscode://anthropic.claude-code/open?session=aaaaaaaa-1111'], hide: true, env: '1', shell: false },
  ]);
  await assert.rejects(opener.open(live({ live: false })), /not open in VS Code/);
  const none = createOpener({ spawn, code: null, storagePath: 'S', readFile: () => storage() });
  await assert.rejects(none.open(live()), /VS Code's code command was not found/);
});

test('review 1: two opens run one after the other, never interleaved; a step that hangs times out', T, async () => {
  const order = [];
  const ws2 = JSON.stringify({ windowsState: { lastActiveWindow: { folder: 'file:///c%3A/A' }, openedWindows: [{ folder: 'file:///c%3A/B' }] } });
  const slowFirst = (exe, args) => {
    order.push(args.at(-1));
    const handlers = {};
    setTimeout(() => handlers.exit?.(0), args.at(-1) === 'c:/A' ? 30 : 1);
    return { on: (ev, fn) => { handlers[ev] = fn; }, kill: () => {} };
  };
  const code = { exe: 'C', args: [], env: {} };
  const o = createOpener({ spawn: slowFirst, code, storagePath: 'S', readFile: () => ws2, delayMs: 0 });
  await Promise.all([o.open(live({ id: 'aaaaaaaa-0001', cwd: 'C:\\A' })), o.open(live({ id: 'aaaaaaaa-0002', cwd: 'C:\\B' }))]);
  assert.deepEqual(order.map((x) => x.replace(/^vscode.*session=/, 'url:')), ['c:/A', 'url:aaaaaaaa-0001', 'c:/B', 'url:aaaaaaaa-0002']);
  let killed = false;
  const hang = () => ({ on: () => {}, kill: () => { killed = true; } });
  const h = createOpener({ spawn: hang, code, storagePath: 'S', readFile: () => ws2, delayMs: 0, stepTimeoutMs: 20 });
  await assert.rejects(h.open(live({ cwd: 'C:\\A' })), /did not finish/);
  assert.equal(killed, true);
  await assert.rejects(h.open(live({ cwd: 'C:\\A' })), /did not finish/, 'a failed open does not block the next');
});

// POST /api/open: the write guard of /api/continue, the session from the snapshot, never a path from the request.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cockpit-open-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));
for (const [rel, text] of Object.entries({
  'vault/projects/a/project.yaml': 'id: a\n',
  'vault/projects/a/tickets/ABC-1/logs/2026-11-07-aaaaaaaa.yaml': 'v: 2\nsession: "aaaaaaaa-1"\nproject: a\nsubject: ABC-1\nstarted: "2026-11-07T12:00:00.000Z"\nended: "2026-11-07T12:30:00.000Z"\ntokens: 10\ntokens_agents: 5\nflags: []\n',
  'sessions/.keep': '', 'projects/.keep': '',
})) { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); }

test('POST /api/open: the page origin, the token and a known session; the opener gets the snapshot record', T, async () => {
  const got = [];
  const opener = { open: async (s) => { got.push(s.id); if (s.id !== 'aaaaaaaa-1') throw new Error('nope'); return { window: 'W' }; } };
  const app = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, opener, model: { sessionsDir: path.join(root, 'sessions'), projectsDir: path.join(root, 'projects') } });
  const port = await app.start();
  const req = (p, { method = 'POST', body = null, headers = {} } = {}) => new Promise((resolve, reject) => {
    const hs = Object.fromEntries(Object.entries({ Host: `127.0.0.1:${port}`, ...headers }).filter(([, v]) => v !== undefined));
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: hs }, (res) => {
      let b = ''; res.setEncoding('utf8'); res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    r.on('error', reject); if (body != null) r.write(body); r.end();
  });
  try {
    const { token } = JSON.parse((await req('/api/control', { method: 'GET' })).body);
    const good = { Origin: `http://127.0.0.1:${port}`, 'X-Cockpit-Token': token, 'Content-Type': 'application/json' };
    const body = JSON.stringify({ session: 'aaaaaaaa-1' });
    assert.equal((await req('/api/open', { body, headers: { ...good, Origin: 'https://evil.example' } })).status, 403);
    assert.equal((await req('/api/open', { body, headers: { ...good, 'X-Cockpit-Token': 'f'.repeat(32) } })).status, 403);
    assert.equal((await req('/api/open', { body, headers: { ...good, 'Content-Type': 'text/plain' } })).status, 415);
    assert.deepEqual(got, [], 'nothing opened before the guard passes');
    assert.equal((await req('/api/open', { body: JSON.stringify({ session: 'nope' }), headers: good })).status, 404);
    const ok = await req('/api/open', { body, headers: good });
    assert.equal(ok.status, 200);
    assert.deepEqual(JSON.parse(ok.body), { window: 'W' });
    assert.deepEqual(got, ['aaaaaaaa-1']);
    assert.equal((await req('/api/open', { method: 'GET' })).status, 404, 'no GET');
  } finally { await app.stop(); }
});

test('review 1: /api/open rebuilds the snapshot before it trusts "live", and refuses when it cannot', T, async () => {
  const { buildSnapshot } = await import('./model.mjs');
  let builds = 0, fail = false;
  const opener = { open: async () => ({ window: 'W' }) };
  const app = createServer({ vault: path.join(root, 'vault'), port: 0, everyMs: 60000, opener, model: { sessionsDir: path.join(root, 'sessions'), projectsDir: path.join(root, 'projects') },
    build: (o) => { builds += 1; if (fail) throw new Error('BOOM'); return buildSnapshot(o); } });
  const port = await app.start();
  const post = async (body, token) => fetch(`http://127.0.0.1:${port}/api/open`, { method: 'POST', headers: { Origin: `http://127.0.0.1:${port}`, 'X-Cockpit-Token': token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const { token } = await (await fetch(`http://127.0.0.1:${port}/api/control`)).json();
    const before = builds;
    assert.equal((await post({ session: 'aaaaaaaa-1' }, token)).status, 200);
    assert.ok(builds > before, 'a POST rebuilds');
    fail = true;
    const r = await post({ session: 'aaaaaaaa-1' }, token);
    assert.equal(r.status, 503);
    assert.match((await r.json()).error, /cannot be rebuilt/);
  } finally { await app.stop(); }
});

test('plan 025: forward brings the window of a folder to the front, and only that', T, async () => {
  const calls = [];
  const spawn = (exe, args) => { calls.push(args); const h = {}; setTimeout(() => h.exit?.(0), 1); return { on: (ev, fn) => { h[ev] = fn; } }; };
  const opener = createOpener({ spawn, code: { exe: 'C', args: [], env: {} }, storagePath: 'S', readFile: () => storage(), delayMs: 0 });
  assert.deepEqual(await opener.forward('c:/Projects/eos/sub'), { window: 'c:/Projects/eos' });
  assert.deepEqual(calls, [['c:/Projects/eos']]);
  await assert.rejects(opener.forward('c:/Elsewhere'), /no open VS Code window holds/);
});

test('plan 025: POST /api/compose and /api/launch pass the guard, read the session and the playbooks on the server', T, async () => {
  const composed = [], started = [];
  const bridges = {
    windows: () => [{ id: 7, folders: ['c:/w'] }],
    compose: async (s, text) => { composed.push([s.id, text]); if (text === 'bad') throw new Error('no connected VS Code window holds x'); return { pasted: true }; },
    start: async (w, prompt) => { started.push([w, prompt]); return { opened: true }; },
  };
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-core-'));
  fs.mkdirSync(path.join(core, 'playbooks', 'bug-resolution'), { recursive: true });
  fs.writeFileSync(path.join(core, 'playbooks', 'bug-resolution', 'SKILL.md'), '---\nname: bug-resolution\ndescription: Fix a bug. More.\n---\n');
  // Plan 063 S2b: whether Orca is on the machine is part of /api/launch; this test runs as if it were not.
  const orca = { available: () => false, follow: async () => { throw new Error('Orca was not found on this machine'); } };
  const app = createServer({ vault: path.join(root, 'vault'), core, port: 0, everyMs: 60000, bridges, orca, model: { sessionsDir: path.join(root, 'sessions'), projectsDir: path.join(root, 'projects') } });
  const port = await app.start();
  const req = (p, { method = 'POST', body = null, headers = {} } = {}) => new Promise((resolve, reject) => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: { Host: `127.0.0.1:${port}`, ...headers } }, (res) => {
      let b = ''; res.setEncoding('utf8'); res.on('data', (c) => { b += c; }); res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    r.on('error', reject); if (body != null) r.write(body); r.end();
  });
  try {
    const { token } = JSON.parse((await req('/api/control', { method: 'GET' })).body);
    const good = { Origin: `http://127.0.0.1:${port}`, 'X-Cockpit-Token': token, 'Content-Type': 'application/json' };
    const send = (session, text) => JSON.stringify({ session, text });
    assert.equal((await req('/api/compose', { body: send('aaaaaaaa-1', 'x'), headers: { ...good, 'X-Cockpit-Token': 'f'.repeat(32) } })).status, 403);
    assert.equal((await req('/api/launch', { body: JSON.stringify({ window: 7, prompt: 'x' }), headers: { ...good, Origin: 'https://evil.example' } })).status, 403);
    assert.deepEqual([composed, started], [[], []], 'nothing moves before the guard passes');
    assert.equal((await req('/api/compose', { body: send('nope', 'x'), headers: good })).status, 404);
    const ok = await req('/api/compose', { body: send('aaaaaaaa-1', 'Siga'), headers: good });
    assert.equal(ok.status, 200);
    assert.deepEqual(JSON.parse(ok.body), { pasted: true });
    assert.deepEqual(composed, [['aaaaaaaa-1', 'Siga']]);
    assert.equal((await req('/api/compose', { body: send('aaaaaaaa-1', 'bad'), headers: good })).status, 409);
    assert.deepEqual(JSON.parse((await req('/api/launch', { method: 'GET' })).body), { playbooks: [{ name: 'bug-resolution', summary: 'Fix a bug.' }], windows: [{ id: 7, folders: ['c:/w'] }], orca: false });
    assert.equal((await req('/api/launch', { body: JSON.stringify({ window: 7, playbook: 'evil' }), headers: good })).status, 400);
    assert.equal((await req('/api/launch', { body: JSON.stringify({ window: 7, playbook: 'bug-resolution', target: 'ABC-1', prompt: 'go' }), headers: good })).status, 200);
    assert.deepEqual(started, [[7, '/bug-resolution ABC-1 - go']]);
  } finally { await app.stop(); }
});
