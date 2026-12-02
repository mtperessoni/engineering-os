// Plan 069 slice 5: the shape of evals/regression/ (offline). Every case is a check case that cites the run-audit draft it
// came from and has a code grader that names a node test file that exists; INDEX.md says what the suite is for.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseGrader } from './runner.mjs';

const T = { timeout: 20000 };
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(ROOT, 'evals', 'regression');
const cases = fs.existsSync(DIR) ? fs.readdirSync(DIR, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];

test('the regression suite holds at least 8 cases and an INDEX.md with its purpose', T, () => {
  assert.ok(cases.length >= 8, `${cases.length} cases`);
  const index = fs.readFileSync(path.join(DIR, 'INDEX.md'), 'utf8');
  for (const w of [/near 100/i, /every (rule|change)/i, /by hand/i, /--suite regression/, /pass\^/]) assert.match(index, w);
  for (const c of cases) assert.ok(index.includes(c), `INDEX.md lists ${c}`);
});

test('each regression case is a check case that cites its run-audit draft and has code graders that run a test file that exists', T, () => {
  for (const c of cases) {
    const yaml = fs.readFileSync(path.join(DIR, c, 'case.yaml'), 'utf8');
    assert.match(yaml, new RegExp(`^name: ${c}$`, 'm'), `${c} name`);
    assert.match(yaml, /^suite: regression$/m, `${c} suite`);
    assert.match(yaml, /^mode: check$/m, `${c} mode`);
    assert.match(yaml, /^source: ".*run-audit case draft \d+-[a-z0-9-]+\.md/m, `${c} cites its draft`);
    const gdir = path.join(DIR, c, 'graders');
    const graders = fs.readdirSync(gdir).filter((f) => f.endsWith('.md'));
    assert.ok(graders.length >= 1, `${c} has a grader`);
    for (const f of graders) {
      const g = parseGrader(fs.readFileSync(path.join(gdir, f), 'utf8'), f);
      assert.equal(g.type, 'code', `${c}/${f}`);
      assert.equal(g.blocking, true);
      const files = g.command.match(/tools\/[\w./-]+\.test\.mjs/g) ?? [];
      assert.ok(files.length >= 1, `${c}/${f} runs a tools/ test file`);
      for (const t of files) assert.ok(fs.existsSync(path.join(ROOT, t)), `${c}: ${t} exists`);
    }
  }
});
