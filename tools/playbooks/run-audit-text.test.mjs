// Plan 051 slice 5: what three audits taught the audit playbook itself, and one estimating row.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10_000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const audit = (...p) => read('playbooks', 'run-audit', ...p);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));

// The third audit judged 9 runs and carried 18 as a deviation: a run with no ledger line since its audit holds nothing new.
test('a run an earlier audit judged, unchanged since, carries its verdicts and gets no judge', T, () => {
  const p2 = audit('references', 'phases', 'p2-judge.md');
  assert.match(p2, /A run an earlier audit judged, with no ledger line since that audit started, carries those verdict lines and gets no judge/);
  assert.match(p2, /`work\/carried\.txt`/);
  assert.match(p2, /same rubric version/);
});

// The owner's first read had no answer in three audits while a gate waited for it: it is built only on request now (O15).
test("the owner's first read is built only on request, never a gate", T, () => {
  const files = [...walk(path.join(CORE, 'playbooks', 'run-audit')), path.join(CORE, 'playbooks', '_shared', 'hyper.md'), path.join(CORE, 'docs', 'prd', 'run-audit', 'README.md')];
  const hits = files.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => /G3\.0/.test(l))).map(([f, n]) => `${path.relative(CORE, f)}:${n}`);
  assert.deepEqual(hits, []);
  const p3 = audit('references', 'phases', 'p3-sheet.md');
  assert.match(p3, /built only when the owner asks for them, never as a gate/);
  assert.match(p3, /`sheet: first-read`/);
});

// Plan 075 slice 8: the field median is the base; no one-project table, no fixture numbers.
test('an estimate starts from the field median, and from named phases marked probable when runs are too few', T, () => {
  const e = read('playbooks', '_shared', 'estimating.md');
  assert.match(e, /that median of active minutes is the whole run's base/);
  assert.match(e, /With fewer, name the phases this run will run, give each its own starting value, and mark the estimate `probable`/);
  assert.match(e, /a refuter or reviewer round, only when a candidate needs one/);
  assert.doesNotMatch(e, /bug 25, feature 20|project A|\| Activity \||has no median yet|\+10 each|fixture runs/);
});

// Plan 051 (owner's D3): 38 lessons were written in a week and none triaged. Plan 056 (D3): 502 were, and none reached a
// rule or a case; runs stop writing them, and the audit reads the inboxes as archived input, changing no entry.
test('the inbox is archived input of the error analysis; Finish changes no entry and does not wait', T, () => {
  const p3 = audit('references', 'phases', 'p3-sheet.md');
  assert.match(p3, /`inbox\.md`[^\n]*archived[^\n]*never a finding alone/);
  const fin = audit('references', 'phases', 'finish.md');
  assert.doesNotMatch(fin, /DOD-3:[^\n]*triage/);
  assert.match(fin, /DOD-3:[^\n]*`taxonomy\.md`/);
});
