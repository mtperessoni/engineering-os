// Plan 075 review H5: phase.mjs names a section by number, by heading text, or as the intro (the text before the first section).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sectionOf, phaseTable } from './phase.mjs';

const T = { timeout: 20000 };
const DOC = '# Title\n\nIntro words.\n\n## 1. One\nfirst\n\n### 1b. Sub\nsub\n\n## Before the first sheet\nbefore\n\n## 2. Two\nsecond\n';

test('sectionOf: the intro, a heading by its text, a numbered section with its subsections, a subsection by its text', T, () => {
  assert.equal(sectionOf(DOC, 'intro'), '# Title\n\nIntro words.\n');
  assert.equal(sectionOf(DOC, 'Before the first sheet'), '## Before the first sheet\nbefore\n');
  assert.equal(sectionOf(DOC, '1'), '## 1. One\nfirst\n\n### 1b. Sub\nsub\n');
  assert.equal(sectionOf(DOC, '1b. Sub'), '### 1b. Sub\nsub\n');
  assert.throws(() => sectionOf(DOC, 'No such heading', 'x.md'), /no section/);
});

test('phaseTable: §intro and §<heading name> are read-on-entry parts, outside any parenthesis', T, () => {
  const rows = phaseTable('| Phase | What | Gate | Read on entry |\n|---|---|---|---|\n| P0 Start | x | none | read at entry: `a.md` (start), `shared/c.md §intro`, `shared/c.md §Before the first sheet`, `shared/c.md §2` |\n');
  assert.deepEqual(rows[0].reads.map((r) => [r.rel, r.section]), [['a.md', null], ['shared/c.md', 'intro'], ['shared/c.md', 'Before the first sheet'], ['shared/c.md', '2']]);
});
