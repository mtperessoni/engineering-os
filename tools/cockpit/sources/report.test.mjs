// A run's report as the cockpit reads it (sources/runs.mjs reportOf): every shape the playbooks write. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readRun, reportOf } from './runs.mjs';

const T = { timeout: 10000 };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'report-'));
let n = 0;
/** A run folder holding these files. */
function run(files) {
  const dir = path.join(root, `r${n++}`);
  for (const [rel, text] of Object.entries(files)) {
    const f = path.join(dir, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
  }
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
const cache = () => ({ map: new Map(), parses: 0 });
const read = (dir, status, progress = null) => reportOf(dir, status, progress, cache());
process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));

test('a closing report states its outcome on a line above the first heading (bug-resolution)', T, () => {
  const text = '# Closing report: ABC-1 title\n\nOutcome: partial. The cause is known and no fix ran. (confirmed, E-1)\n\n## Problem\nx\n\n## Not done\n- The fix. (confirmed, E-2)\n\n## Next\n1. Start the fix.\n';
  for (const name of ['report.md', 'closing.md']) {
    const { why } = read(run({ [name]: text }), 'partial');
    assert.equal(why.outcome, 'The cause is known and no fix ran.', name);
    assert.equal(why.line, why.outcome);
    assert.deepEqual(why.not_done, ['The fix.']);
    assert.deepEqual(why.next, ['Start the fix.']);
  }
});

test('a failed verdict in the progress line alone still explains itself from the findings', T, () => {
  const dir = run({ 'report.md': '## Outcome\ndone. Nothing about the result here.\n', 'evidence/F1.md': '# F1 (High): it breaks\n' });
  const { verdict, why } = read(dir, 'done', 'ABC-1 r1 · done · verdict FAIL · spend 5 min');
  assert.equal(verdict, null, 'the report states none');
  assert.equal(why.line, 'F1 (High): it breaks');
  assert.equal(read(dir, 'done', 'ABC-1 r1 · done · PASS').why, null, 'a passing run has nothing to explain');
  assert.equal(read(dir, 'done', 'ABC-1 · G5 PASS · CI FAIL').why, null, 'a check on the way is no verdict');
});

test('findings explain a failed run that has no report, and an open run has no why yet', T, () => {
  const dir = run({ 'evidence/F1.md': '# F1 (Medium): it is slow\n' });
  assert.equal(read(dir, 'done', 'x · verdict FAIL').why.line, 'F1 (Medium): it is slow');
  assert.deepEqual(read(dir, 'active', 'x · verdict FAIL'), { verdict: null, why: null });
});

test('the word verdict may start lower case; the verdict itself stays in capitals', T, () => {
  assert.equal(read(run({ 'report.md': '## Outcome\ndone. verdict FAIL at abc.\n' }), 'done').verdict, 'FAIL');
  assert.equal(read(run({ 'report.md': '## Outcome\ndone. Our verdict is that it failed.\n' }), 'done').verdict, null);
});

test('a finding closed or fixed in its record is no reason any more', T, () => {
  const dir = run({
    'report.md': '## Outcome\ndone. Verdict FAIL at abc.\n',
    'evidence/F1.md': '# F1 (High): fixed since\n\n- Status: fixed at def. (confirmed, E-1)\n',
    'evidence/F2.md': '# F2 (High): closed since\n\n- Status: closed as a spec defect.\n',
    'evidence/F3.md': '# F3 (Low): still open\n\n- Status: open.\n',
  });
  const { why } = read(dir, 'done');
  assert.deepEqual(why.findings.map((x) => x.id), ['F3']);
  assert.equal(why.line, 'F3 (Low): still open');
});

test('a run with many files keeps its findings, and they stay openable', T, () => {
  const files = { 'state.yaml': 'playbook: "ticket-tester"\nstatus: done\n', 'report.md': '## Outcome\ndone. Verdict FAIL.\n', 'evidence/F1.md': '# F1 (High): it breaks\n' };
  for (let i = 0; i < 450; i += 1) files[`evidence/a/${i}.txt`] = 'x';
  const dir = run(files);
  assert.deepEqual(read(dir, 'done').why.findings.map((x) => x.id), ['F1']);
  const r = readRun({ dir, project: 'a', subject: 'ABC-1', folder: path.basename(dir) }, { cache: cache(), phases: {}, skipped: [] });
  assert.ok(r.files.includes('evidence/F1.md'), 'the file route serves only what is listed');
});

test('other wording of the same sections', T, () => {
  const { why } = read(run({ 'report.md': '## Outcome\npartial.\n\n## Facts\n- Matrix at the fix HEAD: 39/51 confirmed. (confirmed, E-1)\n\n## Not done\n- none (all ran). (confirmed, E-2)\n\n## Next\n1. Re-test.\n2. Bug run: none.\n3. Close. (chosen)\n' }), 'partial');
  assert.equal(why, null, 'nothing says why: the progress line stays');
  const second = read(run({ 'report.md': '## Outcome\npartial.\n\n## Facts\n- Matrix at the fix HEAD: 39/51 confirmed. (confirmed, E-1)\n\n## Not done\n- The layout check.\n\n## Next\n1. Re-test.\n2. Bug run: none.\n3. Close. (chosen)\n' }), 'partial').why;
  assert.equal(second.matrix, '39/51 confirmed.');
  assert.deepEqual(second.next, ['Re-test.']);
  assert.equal(second.line, 'The layout check.', 'an outcome that says only the status: what is left speaks');
});

// Plan 039: a run reduced after its ticket merged keeps state, ledger, report and the AC matrix; its other evidence is
// gone on purpose, so the cockpit raises no missing-evidence problem for it. An unreduced run still does.
test('a pruned run raises no problem for the evidence it no longer keeps', T, () => {
  const ledger = `${JSON.stringify({ ts: '2026-11-09T10:00:00Z', kind: 'evidence', id: 'E-S1', claim: 'c', status: 'confirmed', artifact: 'evidence/E-S1.md' })}\n`;
  const pruned = run({ 'state.yaml': 'playbook: "bug-resolution"\nstatus: done\npruned: "2026-11-10"\n', 'ledger.jsonl': ledger, 'report.md': '## Outcome\ndone.\n' });
  const kept = run({ 'state.yaml': 'playbook: "bug-resolution"\nstatus: done\n', 'ledger.jsonl': ledger, 'report.md': '## Outcome\ndone.\n' });
  const of = (dir) => readRun({ dir, project: 'a', subject: 'ABC-1', folder: path.basename(dir) }, { cache: cache(), phases: {}, skipped: [] });
  assert.deepEqual(of(pruned).problems, []);
  assert.deepEqual(of(kept).problems, ['evidence E-S1 cites evidence/E-S1.md, which does not exist']);
});
