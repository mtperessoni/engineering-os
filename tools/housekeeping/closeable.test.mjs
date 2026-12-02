// closeable (plan 069 slice 5): run folders still open whose subject's PRs are merged or closed. Read-only. Offline, on a temporary Vault.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { closeable } from './closeable.mjs';

const T = { timeout: 10000 };

function vault() {
  const v = fs.mkdtempSync(path.join(os.tmpdir(), 'closeable-'));
  process.on('exit', () => fs.rmSync(v, { recursive: true, force: true }));
  return v;
}
const put = (v, rel, text) => { const f = path.join(v, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
const run = (v, subject, folder, status) => put(v, `projects/p/tickets/${subject}/runs/${folder}/state.yaml`, `playbook: "bug-resolution"\nstatus: ${status}\n`);
const remote = (v, subject, states) => put(v, `projects/p/tickets/${subject}/remote.yaml`, `synced: "2026-12-01T00:00:00Z"\nsource: bitbucket\nprs:\n${states.map((s, i) => `  - {repo: o/fe, number: ${i + 1}, state: ${s}}\n`).join('')}`);
const tree = (v) => fs.readdirSync(v, { recursive: true }).sort().join('|');

test('an open run (active, waiting-*, blocked) whose PRs are all merged or closed is listed with the reason', T, () => {
  const v = vault();
  for (const [i, s] of ['active', 'waiting-human', 'waiting-review', 'blocked'].entries()) { run(v, `T-${i}`, 'bug-resolution-r1', s); remote(v, `T-${i}`, i % 2 ? ['closed'] : ['merged']); }
  const r = closeable({ vault: v });
  assert.equal(r.length, 4);
  const x = r.find((e) => e.path.includes('T-0'));
  assert.equal(x.status, 'active');
  assert.match(x.reason, /status active/); assert.match(x.reason, /o\/fe#1 merged/);
  assert.match(r.find((e) => e.path.includes('T-1')).reason, /closed/);
});

test('closed runs, an open PR, a PR set with one open, no remote.yaml and a run with no state are not listed', T, () => {
  const v = vault();
  run(v, 'D-1', 'bug-resolution-r1', 'done'); remote(v, 'D-1', ['merged']); // already closed
  run(v, 'O-1', 'bug-resolution-r1', 'active'); remote(v, 'O-1', ['open']); // PR still open
  run(v, 'M-1', 'bug-resolution-r1', 'active'); remote(v, 'M-1', ['merged', 'open']); // one PR still open
  run(v, 'N-1', 'bug-resolution-r1', 'active'); // no remote.yaml
  put(v, 'projects/p/tickets/L-1/runs/legacy/ledger.jsonl', ''); remote(v, 'L-1', ['merged']); // legacy run: no state.yaml
  put(v, 'projects/p/tickets/E-1/remote.yaml', 'prs: []\n'); run(v, 'E-1', 'bug-resolution-r1', 'active'); // no PR
  assert.deepEqual(closeable({ vault: v }), []);
});

test('closeable reads and never changes anything: the Vault is the same after the CLI lists', T, () => {
  const v = vault();
  run(v, 'T-1', 'bug-resolution-r1', 'waiting-review'); remote(v, 'T-1', ['merged']);
  const before = tree(v); const stateBefore = fs.readFileSync(path.join(v, 'projects/p/tickets/T-1/runs/bug-resolution-r1/state.yaml'), 'utf8');
  const out = execFileSync(process.execPath, [path.join(import.meta.dirname, 'closeable.mjs'), '--vault', v], { encoding: 'utf8' });
  assert.match(out, /bug-resolution-r1/); assert.match(out, /waiting-review/); assert.match(out, /1 closeable/);
  assert.equal(tree(v), before);
  assert.equal(fs.readFileSync(path.join(v, 'projects/p/tickets/T-1/runs/bug-resolution-r1/state.yaml'), 'utf8'), stateBefore);
});
