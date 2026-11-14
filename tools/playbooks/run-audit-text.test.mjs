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

// The owner's first read had no answer in three audits while a gate waited for it: it is an offer now.
test("the owner's first read is an offer, never a gate", T, () => {
  const files = [...walk(path.join(CORE, 'playbooks', 'run-audit')), path.join(CORE, 'playbooks', '_shared', 'hyper.md'), path.join(CORE, 'docs', 'prd', 'run-audit', 'README.md')];
  const hits = files.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => /G3\.0/.test(l))).map(([f, n]) => `${path.relative(CORE, f)}:${n}`);
  assert.deepEqual(hits, []);
  const p3 = audit('references', 'phases', 'p3-sheet.md');
  assert.match(p3, /It is an offer, not a gate/);
  assert.match(p3, /`sheet: first-read`/);
});

// 14 audited bug runs: elapsed minutes passed the estimate in 12; the phases a small fix always has took a median 25.
test('a small bug starts from 25 minutes', T, () => {
  const e = read('playbooks', '_shared', 'estimating.md');
  assert.match(e, /bug 25, feature 20, documentation fixes 10/);
  assert.doesNotMatch(e, /bug 15, feature 20/);
});

// Plan 051 (owner's D3): 38 lessons were written in a week and none triaged; the audit's end is where that loop closes.
// Review 3 of plan 051: the run only writes the sheet; it changes no entry and waits for nothing, so no gate is added.
test('Finish offers the inbox for triage in one sheet, changes no entry and does not wait', T, () => {
  const fin = audit('references', 'phases', 'finish.md');
  assert.match(fin, /\*\*Lessons\.\*\*[^\n]*`inbox\.md`[^\n]*`sheets\/lessons\.md`[^\n]*`promote`[^\n]*`drop`/);
  assert.match(fin, /\*\*Lessons\.\*\*[^\n]*The run changes no entry and does not wait[^\n]*R-LEARN-01/);
  assert.doesNotMatch(fin, /DOD-3:[^\n]*triage/);
  assert.match(fin, /numbered choices:[^\n]*the lessons triage/);
  assert.match(audit('SKILL.md'), /`sheets\/lessons\.md`/);
});
