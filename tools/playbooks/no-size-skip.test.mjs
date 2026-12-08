// Plan 073 slice 3, principle 6: no rule skips a check because a change is small, and no QA hunt is time-boxed. A file
// count or a line count never decides whether a check, a suite, a review or QA runs, nor how much of it; sizes are
// reported, never caps (plan 059). Output caps ("returns at most 15 lines") and document sizes are not checks and stay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 20000 };
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const mdFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
  const p = path.join(dir, d.name);
  return d.isDirectory() ? mdFiles(p) : d.name.endsWith('.md') ? [p] : [];
});
// A sentence: split on a full stop or a semicolon followed by a space. A colon does not split, so a condition and the
// rule it gates ("Over about 30 files: review in layer order") are read together.
const sentences = (text) => text.replace(/\r\n/g, '\n').split(/\n|(?<=[.;])\s+/);

// A count of files, or a threshold of lines (an "at most" or "up to" of lines is an output cap, not a threshold).
const FILE_COUNT = /\b(?:at most|more than|fewer than|over|above|under|below|up to|beyond|exceeds?|exceeding)\s+(?:about\s+)?\d+\s+(?:[\w-]+\s+){0,3}files\b|\b\d+\s+or\s+(?:fewer|more)\s+(?:[\w-]+\s+){0,2}files\b/i;
const LINE_THRESHOLD = /\b(?:more than|over|above|beyond|exceeds?|exceeding)\s+(?:about\s+)?\d+\s+(?:[\w-]+\s+){0,3}lines\b|\b\d+\s+or\s+more\s+(?:[\w-]+\s+){0,2}lines\b/i;
const CHECK = /\b(?:check(?:s|ed)?|suite|review(?:ed|s|ing)?|re-?review|QA|verif(?:y|ication)|tests?|skip(?:s|ped)?|not run|lint|type ?check|hunt)\b/i;
// A time box on QA: the words, or a QA sentence that limits it in minutes ("a QA run took about 10 minutes" is a fact).
const TIME_BOX = /\btime[ -]?box(?:es|ed)?\b/i;
const QA_MINUTES = /\bQA\b(?=[^.;]*\b\d+\s*(?:min(?:ute)?s?)\b)(?=[^.;]*\b(?:default|gets?|within|at most|up to|budget|limit(?:ed|s)?)\b)/i;

/** Does one sentence gate a check on a size, skip it for a small fix, or time-box QA? */
export const sizeGate = (s) => ((FILE_COUNT.test(s) || LINE_THRESHOLD.test(s)) && CHECK.test(s))
  || (/\bsmall fix\b/i.test(s) && /\b(?:skip(?:s|ped)?|not run|none for|time box)\b/i.test(s))
  || TIME_BOX.test(s) || QA_MINUTES.test(s);

/** Every sentence of the rule text under `dirs` that gates a check on a size or time-boxes QA, as `file:line: sentence`. */
function sizeGates(dirs) {
  const out = [];
  for (const dir of dirs) for (const f of mdFiles(path.join(ROOT, dir))) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((l, i) => {
      for (const s of sentences(l)) if (sizeGate(s)) out.push(`${path.relative(ROOT, f).replace(/\\/g, '/')}:${i + 1}: ${s.trim().slice(0, 160)}`);
    });
  }
  return out;
}

test('no rule in playbooks/ or rules/ skips a check by a file count, a line count or "a small fix", or time-boxes QA', T, () => {
  assert.deepEqual(sizeGates(['playbooks', 'rules']), []);
});

// The requirements and the standards say what the playbooks must do; a size gate left there contradicts them (plan 073:
// the bug-resolution PRD kept the small-fix suite skip after slice 3 removed it from the playbook).
test('no requirement in docs/prd/ or standard in docs/standards/ skips a check by size, or time-boxes QA', T, () => {
  assert.deepEqual(sizeGates(['docs/prd', 'docs/standards']), []);
});

test('the detector catches the rules this slice removed, and lets output caps through', T, () => {
  const lines = (l) => sentences(l).some(sizeGate);
  assert.ok(lines('the full suite, skipped for a small fix: the go-ahead lists at most 5 product files (tests not counted)'));
  assert.ok(lines('It goes back to review only when it touches auth, or exceeds 150 changed lines outside tests'));
  assert.ok(lines('Over about 30 non-generated files: review in the layer order of the map and list what was not reached under Not reviewed.'), 'a colon no longer hides the condition');
  assert.ok(lines('the e2e kit (item 7, or none), the time box from the estimate (default 45 minutes); its answer goes to the file'));
  assert.ok(lines('| QA hunt | free, inside the time box; no spec per probe | a Critical or High finding gets one | its base rerun |'));
  assert.ok(lines('9. **QA inputs** (subagent): the risk areas the hunt starts from, its time box and the writes it may make.'));
  assert.ok(lines('In Verify first, before any plan, there is no fix and no estimate: the time box is 45 minutes, the base is the merge base.'));
  assert.ok(lines('the QA hunt gets 45 minutes of the estimate'));
  assert.ok(lines('Then the QA hunt works beyond the rows, within step 9\'s time box and writes;'));
  assert.ok(!lines('(a QA subagent wrote its hunt spec from guessed selectors, two red runs and about 20 minutes lost)'));
  assert.ok(!lines('Return at most 15 lines, each fact with its label'));
  assert.ok(!lines('README alone up to about 150 lines'));
  assert.ok(!lines('A port it names as held: wait in the same turn (Monitor on the port, at most 20 minutes), then continue that subagent.'));
});
