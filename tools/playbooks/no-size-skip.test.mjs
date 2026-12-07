// Plan 073 slice 3, principle 6: no rule skips a check because a change is small. A file count or a line count never
// decides whether a check, a suite, a review or QA runs; sizes are reported, never caps (plan 059). Output caps ("returns
// at most 15 lines") and document sizes are not checks and stay.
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
// A sentence: split on a full stop, a semicolon or a colon followed by a space, so a list of rules is read one by one.
const sentences = (text) => text.replace(/\r\n/g, '\n').split(/\n|(?<=[.;:])\s+/);

// A count of files, or a threshold of lines (an "at most" or "up to" of lines is an output cap, not a threshold).
const FILE_COUNT = /\b(?:at most|more than|fewer than|over|above|under|below|up to|beyond|exceeds?|exceeding)\s+(?:about\s+)?\d+\s+(?:[\w-]+\s+){0,3}files\b|\b\d+\s+or\s+(?:fewer|more)\s+(?:[\w-]+\s+){0,2}files\b/i;
const LINE_THRESHOLD = /\b(?:more than|over|above|beyond|exceeds?|exceeding)\s+(?:about\s+)?\d+\s+(?:[\w-]+\s+){0,3}lines\b|\b\d+\s+or\s+more\s+(?:[\w-]+\s+){0,2}lines\b/i;
const CHECK = /\b(?:check(?:s|ed)?|suite|review(?:ed|s)?|re-?review|QA|verif(?:y|ication)|tests?|skip(?:s|ped)?|not run|lint|type ?check)\b/i;

/** Every sentence of the rule text under `dirs` that gates a check on a file or line count, as `file:line: sentence`. */
function sizeGates(dirs) {
  const out = [];
  for (const dir of dirs) for (const f of mdFiles(path.join(ROOT, dir))) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((l, i) => {
      for (const s of sentences(l)) {
        if ((FILE_COUNT.test(s) || LINE_THRESHOLD.test(s)) && CHECK.test(s)) out.push(`${path.relative(ROOT, f).replace(/\\/g, '/')}:${i + 1}: ${s.trim().slice(0, 160)}`);
        if (/\bsmall fix\b/i.test(s) && /\b(?:skip(?:s|ped)?|not run|none for|time box)\b/i.test(s)) out.push(`${path.relative(ROOT, f).replace(/\\/g, '/')}:${i + 1}: ${s.trim().slice(0, 160)}`);
      }
    });
  }
  return out;
}

test('no rule in playbooks/ or rules/ skips a check by a file count, a line count or "a small fix"', T, () => {
  assert.deepEqual(sizeGates(['playbooks', 'rules']), []);
});

test('the detector catches the rules this slice removed, and lets output caps through', T, () => {
  const probe = (s) => (FILE_COUNT.test(s) || LINE_THRESHOLD.test(s)) && CHECK.test(s);
  assert.ok(probe('the full suite, skipped for a small fix: the go-ahead lists at most 5 product files (tests not counted)'));
  assert.ok(probe('It goes back to review only when it touches auth, or exceeds 150 changed lines outside tests'));
  assert.ok(probe('Over about 30 non-generated files: review in the layer order of the map and list what was not reached'));
  assert.ok(!probe('Return at most 15 lines, each fact with its label'));
  assert.ok(!probe('README alone up to about 150 lines'));
});
