// The contract test: the snapshot the model builds over the fixture has exactly the fields contract.mjs documents, so a
// field added to the model without its line in the contract (or a documented field that went away) fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fixture } from './test/fixture.mjs';
import { buildSnapshot } from './model.mjs';
import { lite } from './serve.mjs';

const T = { timeout: 15000 };

/** Each `@typedef {object} Name` block of contract.mjs: its properties, required or optional (`[name]`). */
function typedefs() {
  const text = fs.readFileSync(new URL('./contract.mjs', import.meta.url), 'utf8');
  const out = {};
  for (const block of text.split('/**').slice(1)) {
    const name = /@typedef \{object\} (\w+)/.exec(block)?.[1];
    if (!name) continue;
    const props = [...block.matchAll(/@property \{[^}]*(?:\}[^}]*)*?\} (\[?)([\w$]+)\]?/g)].map((m) => ({ name: m[2], optional: m[1] === '[' }));
    out[name] = props;
  }
  return out;
}

function same(what, obj, props) {
  const keys = Object.keys(obj).sort();
  const documented = props.map((p) => p.name);
  const undocumented = keys.filter((k) => !documented.includes(k));
  const missing = props.filter((p) => !p.optional && !keys.includes(p.name)).map((p) => p.name);
  assert.deepEqual(undocumented, [], `${what}: fields missing from contract.mjs`);
  assert.deepEqual(missing, [], `${what}: documented in contract.mjs but not built`);
}

test('the snapshot, its records and the page snapshot match contract.mjs', T, () => {
  const types = typedefs();
  const f = fixture();
  const snap = buildSnapshot(f.opts);
  same('Snapshot', snap, types.Snapshot);
  same('Kpis', snap.kpis, types.Kpis);
  for (const p of snap.projects) same(`Project ${p.id}`, p, types.Project);
  for (const s of snap.subjects) same(`Subject ${s.subject}`, s, types.Subject);
  for (const s of snap.sessions) same(`Session ${s.id}`, s, types.Session);
  for (const s of snap.sessions) same(`Ran ${s.id}`, s.ran, types.Ran);
  for (const a of snap.alerts) same(`Alert ${a.id}`, a, types.Alert);
  for (const r of snap.runs.filter((x) => !x.legacy)) {
    same(`Run ${r.id}`, r, types.Run);
    for (const p of r.timeline.phases) same(`Phase ${p.key}`, p, types.Phase);
    if (r.waiting) same(`Waiting ${r.id}`, r.waiting, types.Waiting);
  }
  const page = { version: 'v', ...lite(snap), error: null };
  same('PageSnapshot', page, types.PageSnapshot);
  assert.ok(page.sessions.every((s) => !('checks' in s) && 'checks_total' in s), 'light sessions');
  assert.ok(page.runs.every((r) => !('events' in r) && !('dir' in r) && 'files_count' in r), 'light runs');
});
