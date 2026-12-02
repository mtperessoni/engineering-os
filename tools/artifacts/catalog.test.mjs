// Plan 070 slice 5 (D8): the machine-local run catalogue, one line per run, with no actor (offline).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildCatalog } from './catalog.mjs';

const T = { timeout: 20000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const state = (playbook, subject, run, extra) => `playbook: ${playbook}\nsubject: ${subject}\nrun: ${run}\nstatus: ${extra.status}\nnext: END\nstarted: "${extra.started}"\nactor: "dev1@example.org"\nelapsed_min: ${extra.elapsed}\n`;

function fixture() {
  const root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cat-')), 'tickets'); made.push(path.dirname(root));
  write(path.join(root, 'PROJ-1', 'runs', 'bug-resolution-20261202-ab12', 'state.yaml'), state('bug-resolution', 'PROJ-1', 'bug-resolution-20261202-ab12', { status: 'done', started: '2026-12-02T10:00:00Z', elapsed: 42 }));
  write(path.join(root, 'PROJ-1', 'runs', 'bug-resolution-r1', 'state.yaml'), state('bug-resolution', 'PROJ-1', 'r1', { status: 'abandoned', started: '2026-11-20T09:00:00Z', elapsed: 7 }));
  write(path.join(root, 'PROJ-1', 'logs', 'notes.yaml'), '# header\n- {ts: "2026-12-02T11:00:00Z", result: ok, run: bug-resolution-20261202-ab12, title: "Fix it"}\n');
  write(path.join(root, 'PROJ-2', 'runs', 'pr-review-20261201-0001', 'state.yaml'), 'playbook: pr-review\nsubject: pr-app-3\nstatus: partial\nstarted: "2026-12-01T08:00:00Z"\nelapsed_min: 5\n');
  write(path.join(root, 'PROJ-2', 'runs', 'broken-20261201-0002', 'state.yaml'), 'this is: not: valid\n  yaml');
  write(path.join(root, 'PROJ-2', 'runs', 'no-state-20261201-0003', 'report.md'), 'x\n');
  return root;
}

test('one line per run: subject, playbook, run, status, started, elapsed, result; never the actor; oldest first', T, () => {
  const root = fixture();
  const r = buildCatalog(root);
  assert.equal(r.runs, 5);
  const text = fs.readFileSync(path.join(root, 'INDEX.jsonl'), 'utf8');
  assert.ok(!/actor|dev1|@/.test(text), 'the catalogue names a person');
  const rows = text.trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.map((x) => x.run), ['broken-20261201-0002', 'no-state-20261201-0003', 'bug-resolution-r1', 'pr-review-20261201-0001', 'bug-resolution-20261202-ab12']);
  const done = rows.at(-1);
  assert.deepEqual(done, { subject: 'PROJ-1', playbook: 'bug-resolution', run: 'bug-resolution-20261202-ab12', status: 'done', started: '2026-12-02T10:00:00Z', elapsed: 42, result: 'ok' });
  const old = rows.find((x) => x.run === 'bug-resolution-r1');
  assert.equal(old.status, 'abandoned'); assert.equal(old.result, null);
  assert.equal(rows.find((x) => x.playbook === 'pr-review').subject, 'pr-app-3');
});

test('a run folder that is not readable is listed with what is known, never failing the build; a rebuild is stable', T, () => {
  const root = fixture();
  buildCatalog(root);
  const first = fs.readFileSync(path.join(root, 'INDEX.jsonl'), 'utf8');
  const rows = first.trim().split('\n').map((l) => JSON.parse(l));
  assert.ok(rows.some((x) => x.run === 'broken-20261201-0002' && x.status === 'unreadable'));
  assert.ok(rows.some((x) => x.run === 'no-state-20261201-0003' && x.status === 'unreadable'));
  buildCatalog(root);
  assert.equal(fs.readFileSync(path.join(root, 'INDEX.jsonl'), 'utf8'), first);
});

test('an empty or missing root writes an empty catalogue; the command line prints the count', T, () => {
  const root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cat-')), 'tickets'); made.push(path.dirname(root));
  assert.equal(buildCatalog(root).runs, 0);
  assert.equal(fs.readFileSync(path.join(root, 'INDEX.jsonl'), 'utf8'), '');
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'catalog.mjs'), root], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /0 run/);
});
