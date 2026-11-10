// Plan 041 slice 5: the cockpit takes a session open in VS Code. Offline, with fakes for the bridge, the snapshot and the drive.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODES, permissionModeOf, takeback } from './takeback.mjs';

const T = { timeout: 5000 };
const ID = '11111111-2222-3333-4444-555555555555';
const ses = (o = {}) => ({ id: ID, cwd: 'C:\\Projects\\x', live: true, status: 'idle', entrypoint: 'claude-vscode', ...o });

/** A fake world: the tab closes on release, and the session leaves the registry after `after` reads. */
function world({ s = ses(), after = 1, closes = true, release = null } = {}) {
  const did = [];
  let reads = 0, released = false;
  return {
    did,
    read: () => { if (released) reads += 1; return released && closes && reads > after ? { ...s, live: false, status: 'ended' } : s; },
    release: release ?? (async (x) => { did.push(['release', x.id]); released = true; return { closed: true }; }),
    handback: (x, text, o) => { did.push(['handback', x.id, x.live, text, o.mode]); return { id: x.id, state: 'working' }; },
    sleep: async () => {},
  };
}

test('takeback: closes its VS Code tab, waits until it is no longer open, then resumes it here with the text and its mode', T, async () => {
  const w = world({ after: 2 });
  const r = await takeback({ id: ID, text: 'go on', mode: 'auto', ...w });
  assert.deepEqual(r, { job: { id: ID, state: 'working' } });
  assert.deepEqual(w.did, [['release', ID], ['handback', ID, false, 'go on', 'auto']]);
});

test('takeback: refuses what it cannot take, before touching VS Code', T, async () => {
  const cases = [
    [null, 404, /no such session/],
    [ses({ status: 'busy' }), 409, /working/],
    [ses({ entrypoint: 'sdk-cli' }), 409, /not open in VS Code/],
    [ses({ live: false }), 409, /not open/],
  ];
  for (const [s, status, re] of cases) {
    const w = world({ s });
    const r = await takeback({ id: ID, text: 'x', ...w, read: () => s });
    assert.equal(r.status, status, JSON.stringify(s));
    assert.match(r.error, re);
    assert.deepEqual(w.did, [], 'VS Code untouched');
  }
  const w = world();
  assert.match((await takeback({ id: ID, text: '  ', ...w })).error, /message/);
  assert.deepEqual(w.did, []);
});

test('takeback: a tab that would not close, or a session still open after the wait, is never resumed: one writer', T, async () => {
  const failing = world({ release: async () => { throw new Error('no connected VS Code window holds C:\\Projects\\x'); } });
  const a = await takeback({ id: ID, text: 'x', ...failing });
  assert.equal(a.status, 409);
  assert.match(a.error, /no connected VS Code window/);
  const stays = world({ closes: false });
  const b = await takeback({ id: ID, text: 'x', ...stays, waitMs: 50, stepMs: 10 });
  assert.equal(b.status, 409);
  assert.match(b.error, /still open/);
  assert.equal(stays.did.some((d) => d[0] === 'handback'), false);
});

// Review 1 of slice 5.
test('review 1: a session stopped on a prompt in VS Code is mid-turn: never taken', T, async () => {
  const s = ses({ on_prompt: true });
  const w = world({ s });
  const r = await takeback({ id: ID, text: 'x', ...w, read: () => s });
  assert.equal(r.status, 409);
  assert.match(r.error, /prompt/);
  assert.deepEqual(w.did, []);
});

test('review 1: what the resume would refuse (account, folder, claude, message) is refused before the tab closes', T, async () => {
  const w = world();
  const r = await takeback({ id: ID, text: 'x', ...w, check: () => { throw new Error('this folder belongs to another Claude login'); } });
  assert.equal(r.status, 409);
  assert.match(r.error, /another Claude login/);
  assert.deepEqual(w.did, [], 'its VS Code tab untouched');
});

test('review 1: one takeback of a session at a time: a second click while the first waits is refused', T, async () => {
  let open;
  const gate = new Promise((r) => { open = r; });
  const w = world({ release: async () => { w.did.push(['release', ID]); await gate; return { closed: true }; } });
  const taking = new Set();
  const first = takeback({ id: ID, text: 'a', ...w, taking });
  const second = await takeback({ id: ID, text: 'b', ...w, taking });
  assert.equal(second.status, 409);
  assert.match(second.error, /already taking/);
  open();
  w.release = null;
  await first;
  assert.equal(taking.size, 0, 'the lock is released once it ends');
  assert.equal(w.did.filter((d) => d[0] === 'release').length, 1);
});

test('permissionModeOf: the last mode its transcript records, only from the allowed list', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-tb-'));
  const f = (name, lines) => { const p = path.join(dir, name); fs.writeFileSync(p, lines.map((l) => JSON.stringify(l)).join('\n')); return p; };
  assert.equal(permissionModeOf(f('a.jsonl', [{ type: 'user', permissionMode: 'plan' }, { type: 'assistant' }, { type: 'user', permissionMode: 'auto' }])), 'auto');
  assert.equal(permissionModeOf(f('b.jsonl', [{ type: 'user', permissionMode: 'bypassPermissions' }])), null, 'never skips permissions');
  assert.equal(permissionModeOf(f('c.jsonl', [{ type: 'user' }])), null);
  assert.equal(permissionModeOf(path.join(dir, 'missing.jsonl')), null);
  assert.equal(permissionModeOf(null), null);
  assert.ok(!MODES.has('bypassPermissions') && !MODES.has('dontAsk'));
  assert.ok(!MODES.has('manual') && !MODES.has('default'), 'review 1: only modes every installed claude accepts');
  fs.rmSync(dir, { recursive: true, force: true });
});
