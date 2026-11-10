import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBridges } from './bridges.mjs';
import { playbooksOf } from './sources/core.mjs';

const T = { timeout: 5000 };
const ID = '11111111-2222-3333-4444-555555555555';
const live = { id: ID, live: true, entrypoint: 'claude-vscode', cwd: 'c:\\Projects\\a\\sub' };

function setup(entries = [{ pid: 1, port: 11, token: 'ta', folders: ['c:\\Projects\\a'] }, { pid: 2, port: 22, token: 'tb', folders: ['c:\\Projects\\b'] }], { alive = () => true, answer, health } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-bridges-'));
  for (const e of entries) fs.writeFileSync(path.join(dir, `${e.pid}.json`), JSON.stringify(e));
  const calls = [];
  const forwards = [];
  const fetchFn = async (url, init) => {
    if (init.method === 'GET') {
      if (health) return health(url, init);
      const e = entries.find((x) => url.includes(`:${x.port}/`));
      return { ok: true, status: 200, json: async () => ({ ok: true, pid: e.pid }) };
    }
    calls.push({ url, token: init.headers['x-bridge-token'], body: JSON.parse(init.body) });
    const [status, body] = answer ?? [200, { ok: true }];
    return { ok: status === 200, status, json: async () => body };
  };
  const bridges = createBridges({ dir, alive, fetchFn, forward: async (cwd) => { forwards.push(cwd); }, gapMs: 0 });
  return { dir, bridges, calls, forwards };
}

test('windows lists each live window by id and folders, never its token', T, () => {
  const { bridges } = setup();
  assert.deepEqual(bridges.windows(), [{ id: 1, folders: ['c:\\Projects\\a'] }, { id: 2, folders: ['c:\\Projects\\b'] }]);
});

test('a registration whose window is gone, or a file that does not parse, is left out', T, () => {
  const { bridges, dir } = setup(undefined, { alive: (pid) => pid === 2 });
  fs.writeFileSync(path.join(dir, '9.json'), '{nope');
  assert.deepEqual(bridges.windows().map((w) => w.id), [2]);
});

test('compose goes to the window that holds the session folder, after bringing it forward', T, async () => {
  const { bridges, calls, forwards } = setup();
  await bridges.compose(live, 'Siga');
  assert.deepEqual(forwards, ['c:\\Projects\\a\\sub']);
  assert.deepEqual(calls, [{ url: 'http://127.0.0.1:11/compose', token: 'ta', body: { session: ID, text: 'Siga' } }]);
});

test('compose refuses a session that is not live in VS Code', T, async () => {
  const { bridges, calls } = setup();
  await assert.rejects(bridges.compose({ ...live, live: false }, 'x'), /not open in VS Code/);
  await assert.rejects(bridges.compose({ ...live, entrypoint: 'cli' }, 'x'), /not open in VS Code/);
  assert.equal(calls.length, 0);
});

test('compose says when no connected window holds the folder', T, async () => {
  const { bridges } = setup();
  await assert.rejects(bridges.compose({ ...live, cwd: 'c:\\Other' }, 'x'), /no connected VS Code window holds c:\\Other/);
});

test('a window that refuses passes its reason on; a failed bring-forward does not stop the text', T, async () => {
  const { bridges } = setup(undefined, { answer: [400, { error: 'the text is empty' }] });
  await assert.rejects(bridges.compose(live, ' '), /the text is empty/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-bridges-'));
  fs.writeFileSync(path.join(dir, '1.json'), JSON.stringify({ pid: 1, port: 11, token: 't', folders: ['c:\\Projects\\a'] }));
  const ok = createBridges({ dir, alive: () => true, gapMs: 0, forward: async () => { throw new Error('no code command'); }, fetchFn: async () => ({ ok: true, status: 200, json: async () => ({ pid: 1, pasted: true }) }) });
  assert.deepEqual(await ok.compose(live, 'x'), { pid: 1, pasted: true });
});

test('start opens a new tab in the chosen window with the prompt', T, async () => {
  const { bridges, calls, forwards } = setup();
  await bridges.start(2, '/bug-resolution ABC-1');
  assert.deepEqual(forwards, ['c:\\Projects\\b']);
  assert.deepEqual(calls, [{ url: 'http://127.0.0.1:22/new', token: 'tb', body: { prompt: '/bug-resolution ABC-1' } }]);
  await assert.rejects(bridges.start(99, 'x'), /that VS Code window is no longer connected/);
});

test('playbooksOf lists Core playbooks with their name and the first sentence of their description, without _shared', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-core-'));
  const write = (pb, text) => { fs.mkdirSync(path.join(core, 'playbooks', pb), { recursive: true }); fs.writeFileSync(path.join(core, 'playbooks', pb, 'SKILL.md'), text); };
  write('bug-resolution', '---\nname: bug-resolution\ndescription: >-\n  Use when the owner hands over a defect: a ticket. Typical asks: fix it.\nmetadata:\n  x: y\n---\n# B\n');
  write('zeta', '---\nname: zeta\ndescription: "One line. Second."\n---\n');
  fs.mkdirSync(path.join(core, 'playbooks', '_shared'));
  assert.deepEqual(playbooksOf(core), [
    { name: 'bug-resolution', summary: 'Use when the owner hands over a defect: a ticket.' },
    { name: 'zeta', summary: 'One line.' },
  ]);
});

const oneBridge = [{ pid: 1, port: 11, token: 'ta', folders: ['c:/Projects/a'] }];
test('review 1: a window that does not answer is found before it is brought forward, so the page can still copy', T, async () => {
  const dead = setup(oneBridge, { health: async () => { throw new Error('ECONNREFUSED'); } });
  await assert.rejects(dead.bridges.compose({ ...live, cwd: 'c:/Projects/a' }, 'x'), /does not answer/);
  assert.deepEqual(dead.forwards, [], 'the browser keeps the focus');
  assert.deepEqual(dead.calls, []);
});

test('review 1: another process on the port of a dead window gets no text', T, async () => {
  const reused = setup(oneBridge, { health: async () => ({ ok: true, status: 200, json: async () => ({ ok: true, pid: 999 }) }) });
  await assert.rejects(reused.bridges.compose({ ...live, cwd: 'c:/Projects/a' }, 'x'), /does not answer/);
  assert.deepEqual(reused.calls, []);
});

test('review 1: two windows holding the same folder are refused: the wrong one would open a second tab on a live session', T, async () => {
  const both = setup([{ pid: 1, port: 11, token: 'ta', folders: ['c:/Projects/a'] }, { pid: 2, port: 22, token: 'tb', folders: ['c:/Projects/a', 'c:/Projects/z'] }]);
  await assert.rejects(both.bridges.compose({ ...live, cwd: 'c:/Projects/a/sub' }, 'x'), /2 VS Code windows hold/);
  assert.deepEqual(both.calls, []);
  const deeper = setup([{ pid: 1, port: 11, token: 'ta', folders: ['c:/Projects/a'] }, { pid: 2, port: 22, token: 'tb', folders: ['c:/Projects/a/sub'] }]);
  await deeper.bridges.compose({ ...live, cwd: 'c:/Projects/a/sub/x' }, 'y');
  assert.match(deeper.calls[0].url, /:22\//, 'the deepest folder still decides');
});

// Plan 041 slice 5: the cockpit takes a session, so the window that holds it closes its chat tab, never coming forward.
test('release asks the window of the session folder to close its tab, without bringing the window forward', T, async () => {
  const { bridges, calls, forwards } = setup();
  await bridges.release(live);
  assert.deepEqual(calls, [{ url: 'http://127.0.0.1:11/release', token: 'ta', body: { session: ID } }]);
  assert.deepEqual(forwards, [], 'no window steals the focus');
  await assert.rejects(bridges.release({ ...live, live: false }), /not open in VS Code/);
  await assert.rejects(bridges.release({ ...live, cwd: 'c:/Other' }), /no connected VS Code window holds/);
  const two = setup([{ pid: 1, port: 11, token: 'ta', folders: ['c:/Projects/a'] }, { pid: 3, port: 33, token: 'tc', folders: ['c:/Projects/a'] }]);
  await assert.rejects(two.bridges.release(live), /2 VS Code windows hold/);
  assert.deepEqual(two.calls, []);
});
