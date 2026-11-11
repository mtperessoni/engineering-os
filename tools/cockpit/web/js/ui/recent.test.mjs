// "Recent only" on Work and the project's board (owner, 2026-11-08: "isso era útil e sumiu"). Offline, over the fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NOW, fixture, iso } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { S } from '../state.js';
import { route } from '../routes.js';
import { wantedRows } from './tasklist.js';

const T = { timeout: 20000 };
const f = fixture();
const note = (ts) => `- {ts: "${ts}", result: ok, title: "done"}\n`;
for (const [rel, text] of Object.entries({
  'projects/a/tickets/NEW-1/logs/notes.yaml': note(iso(60)), // moved an hour ago
  'projects/a/tickets/OLD-1/logs/notes.yaml': note(iso(2000)), // quiet for a day and a half
})) {
  const file = path.join(f.vault, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}
const { generated, ...rest } = lite(buildSnapshot(f.opts));
const P = { version: 'v1', generated, ...rest, error: null };
const realNow = Date.now;
const on = async (fn) => { Date.now = () => NOW; try { return await fn(); } finally { Date.now = realNow; } };
const set = (o = {}) => Object.assign(S, { snap: P, version: 'v1', details: false, page: {}, show: new Set(), q: '', adhoc: false, older: false, view: 'sessions', filtersOpen: true, group: 'status', project: 'all', resolved: new Map(), recent: true, ...o });
const at = async (hash, o) => { set(o); return String(await route(hash)); };
const names = (o) => { set(o); return wantedRows(P.subjects).map((r) => r.subject); };

test('Recent only keeps what moved in the window; off, the rest comes back', T, () => on(async () => {
  assert.ok(names().includes('NEW-1'));
  assert.ok(!names().includes('OLD-1'));
  assert.ok(names({ recent: false }).includes('OLD-1'));
}));

test('an open tab is not a move: the task\'s last real move decides, not the snapshot\'s now', T, () => on(async () => {
  const quiet = { ...P.subjects.find((r) => r.subject === 'OLD-1'), live: 1, last: iso(0), state: { moved: iso(2000) } };
  const moved = { ...quiet, subject: 'OLD-2', state: { moved: iso(10) } };
  set();
  assert.deepEqual(wantedRows([quiet, moved]).map((r) => r.subject), ['OLD-2']);
}));

test('Work and the project\'s board both carry the switch, and their board follows it', T, () => on(async () => {
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({ error: 'none' }) });
  for (const hash of ['#/work', '#/p/a']) {
    const page = await at(hash);
    assert.match(page, /data-recent aria-pressed="true"/, `${hash}: the switch, on`);
    assert.match(page, /NEW-1/);
    assert.doesNotMatch(page, /OLD-1/);
    const all = await at(hash, { recent: false });
    assert.match(all, /data-recent aria-pressed="false"/);
    assert.match(all, /OLD-1/);
  }
}));

test('History asks for the switch that turns Recent only off, and says so', T, () => on(async () => {
  const page = await at('#/work');
  assert.match(page, /data-history[^>]*title="[^"]*turns Recent only off/);
  assert.doesNotMatch(page, /data-toggle="older"/);
  assert.doesNotMatch(await at('#/work', { recent: false }), /turns Recent only off/);
}));
