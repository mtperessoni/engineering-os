// The parsers of verify.mjs read real runner output (plan 073): the fixtures under fixtures/runner-output are one runner each, so this test
// pins the output format of those runners and is an adapter test (docs/architecture/project-isolation.md section 5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { testIds, totalOf } from './verify.mjs';

const T = { timeout: 10000 };

// Plan 073: the parsers read real runner output, captured once into fixtures/runner-output (its README says how):
// node --test 24 (spec and TAP reporters) and Playwright 1.64 (list, line and dot reporters, and a spec that fails to load).
const realOut = (...p) => fs.readFileSync(path.join(import.meta.dirname, 'fixtures', 'runner-output', ...p), 'utf8');
test('real node --test output: the spec and TAP reporters name each failing test by file, and the runner count matches', T, () => {
  const want = ['test/broken.test.mjs', 'test/math.test.mjs > adds two items', 'test/math.test.mjs > rounds the price'];
  for (const f of ['spec.txt', 'tap.txt']) {
    const out = realOut('node-test', f);
    assert.deepEqual([...new Set(testIds(out, 'C:\\w\\node'))].sort(), want, f);
    assert.equal(totalOf('test', out, 0), 3, `${f}: the runner's own fail count`);
  }
});

test('real Playwright output: list, line and dot name each failing test; a spec that fails to load names none, so the row fails', T, () => {
  const want = ['specs/cart.spec.js > cart > adds two items', 'specs/cart.spec.js > rounds the price'];
  for (const f of ['list.txt', 'line.txt', 'dot.txt']) {
    const out = realOut('playwright', f);
    assert.deepEqual([...new Set(testIds(out, 'C:\\w\\pw'))].sort(), want, f);
    assert.equal(totalOf('test', out, 0), 2, f);
  }
  // A load error aborts the run before any test: no ID, which judge turns into "no failure named", a failing row.
  assert.deepEqual(testIds(realOut('playwright', 'load-error.txt'), 'C:\\w\\pw'), []);
});
