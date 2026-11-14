// Plan 036: a run records the facts the ledger and state lack, once. Stamps that restate them are gone from every playbook.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T = { timeout: 10_000 };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLAYBOOKS = path.join(ROOT, 'playbooks');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));

// A stamp: an evidence ID ending in -time, -outward, -labels or -render, in any spelling a template uses.
const STAMP = /E-[A-Za-z0-9.{}<>_ -]*?-(time|outward|labels|render)\b/;

test('no playbook asks for a time, outward, labels or render record', T, () => {
  const hits = walk(PLAYBOOKS).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => STAMP.test(l)))
    .map(([f, n, l]) => `${path.relative(ROOT, f)}:${n}: ${l.trim().slice(0, 120)}`);
  assert.deepEqual(hits, []);
});

// The same records, said in prose: a budget check or a render or label check written to its own record.
const PROSE = /budget (record|evidence)|budget check's evidence|Record the result as one `evidence` line|E-\{id of this sheet's budget/i;

test('no playbook asks in prose for a budget, render or label record', T, () => {
  const hits = walk(PLAYBOOKS).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => PROSE.test(l)))
    .map(([f, n, l]) => `${path.relative(ROOT, f)}:${n}: ${l.trim().slice(0, 120)}`);
  assert.deepEqual(hits, []);
});

test('the run contract defines the gate snapshot, and Finish writes it before the report', T, () => {
  const contract = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'run-contract.md'), 'utf8');
  assert.match(contract, /\*\*Gate snapshot\*\*[^\n]*E-<gate id>-snap/);
  const dod = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'dod.md'), 'utf8');
  assert.ok(dod.indexOf('E-Finish-snap') >= 0 && dod.indexOf('E-Finish-snap') < dod.indexOf('write `report.md`'), 'dod.md appends E-Finish-snap before it writes report.md');
});

test('the final message points to the sheet or report instead of restating it', T, () => {
  const msg = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'final-message.md'), 'utf8');
  assert.doesNotMatch(msg, /Defaults taken and deviations/);
  assert.doesNotMatch(msg, /^- Not done:/m);
  assert.match(msg, /the message points to it/);
});

// Plan 051 slice 3: append validates and prints the budget, so the contract orders neither as a call of its own.
test('the run contract orders no validate or budget check as a call of its own at every gate or progress line', T, () => {
  const contract = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'run-contract.md'), 'utf8');
  assert.doesNotMatch(contract, /\*\*Validate\*\* after creating, after every rewrite, at every gate/);
  assert.doesNotMatch(contract, /run it before each progress line/);
  assert.match(contract, /\*\*Validate\*\*[^\n]*every append[^\n]*prints/);
  assert.match(contract, /every append prints `budget: elapsed_min/);
  assert.match(contract, /--check <file>/);
  assert.doesNotMatch(contract, /`cat` hides what a run loaded/);
});

test('evidence-records.md section 2 asks for a heredoc batch line, not a JSON file per line', T, () => {
  const rec = fs.readFileSync(path.join(PLAYBOOKS, 'bug-resolution', 'references', 'evidence-records.md'), 'utf8');
  assert.doesNotMatch(rec, /Pass the JSON as a file/);
  assert.doesNotMatch(rec, /E-G1\.json/);
  assert.match(rec, /--batch -/);
});

// Plan 051, closing: the append of the G4 line runs the g4 check itself, so P6 orders no call of its own for it.
test('bug-resolution P6 orders no g4 call of its own: the append of the gate line runs it', T, () => {
  const p6 = fs.readFileSync(path.join(PLAYBOOKS, 'bug-resolution', 'references', 'phases', 'p6-verify.md'), 'utf8');
  assert.doesNotMatch(p6, /checks\.mjs" g4 <run>/);
  assert.match(p6, /`ledger\.mjs append` refuses a G4 `pass` line when[^\n]*unless the line carries `repro_open`/);
  assert.match(p6, /G4 · evidence · pass:[^\n]*changed oracle: `repro_open`/);
});

// Review 1 of plan 051 (Low): the budget prints after an append, so the snapshot says which print its minutes are.
test('the gate snapshot says where its minutes come from', T, () => {
  const contract = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'run-contract.md'), 'utf8');
  assert.match(contract, /\*\*Gate snapshot\*\*[^\n]*`elapsed_min` and `stop_at_min` \(last `budget:` line\)/);
});
