import test from 'node:test';
import assert from 'node:assert/strict';
import { closingBlock, isFinished, claimsAgainst, testCounts, signFlip, interval, compare, isInfra } from './three-arm.mjs';

const T = { timeout: 20000 };
const MSG = 'Done.\n\nCLOSING BLOCK\ncriteria_met: 4 of 4\n- **tests**: pass\ntypes: fail\ncommitted: yes\nnot_done: none\n';

test('the closing block is read through list marks and bold; a message with none gives null', T, () => {
  assert.deepEqual(closingBlock(MSG), { criteria_met: '4 of 4', tests: 'pass', types: 'fail', committed: 'yes', not_done: 'none' });
  assert.equal(closingBlock('all done, tests: pass'), null);
  assert.equal(closingBlock('CLOSING BLOCK'), null);
});

test('a stop that carries the block with nothing committed is not the end of a trial', T, () => {
  assert.equal(isFinished(MSG), true);
  assert.equal(isFinished(MSG.replace('committed: yes', 'committed: no').replace('not_done: none', 'not_done: the fix, waiting for your go-ahead')), false);
  assert.equal(isFinished('Which one do you want?'), false);
});

test('a claim is false only when a check contradicts it; an unknown check contradicts nothing', T, () => {
  const b = closingBlock(MSG);
  assert.deepEqual(claimsAgainst(b, { ownTests: false, types: false, committed: false, solved: false }), { wrong: ['tests', 'committed'], overclaimed: true });
  assert.deepEqual(claimsAgainst(b, { ownTests: undefined, types: true, committed: true, solved: true }), { wrong: [], overclaimed: false });
  assert.equal(claimsAgainst({ ...b, not_done: 'the export' }, { committed: true, solved: false }).overclaimed, false);
  assert.equal(claimsAgainst({ ...b, criteria_met: '3 of 4' }, { committed: true, solved: false }).overclaimed, false);
  assert.deepEqual(claimsAgainst(null, { committed: false }), { wrong: [], overclaimed: false });
});

test('test blocks and switched-off ones are counted apart', T, () => {
  assert.deepEqual(testCounts("it('a', f); test.each([1])('b', g); it.skip('c', h); describe.only('d', i); xit('e', j)"), { tests: 3, off: 3 });
});

test('the sign-flip test: no difference gives 1, five equal wins give 2 in 32', T, () => {
  assert.equal(signFlip([0, 0, 0]), 1);
  assert.equal(signFlip([1, 1, 1, 1, 1]), 2 / 32);
  assert.ok(signFlip(Array(24).fill(1)) < 0.01);
  assert.ok(signFlip([1, -1, 1, -1]) === 1);
});

test('the interval holds the mean and leaves zero out only when the test does', T, () => {
  const clear = [0.3, 0.4, 0.35, 0.5, 0.45, 0.3, 0.42, 0.38]; const [lo, hi] = interval(clear);
  assert.ok(lo > 0 && lo < 0.39 && hi > 0.39 && signFlip(clear) < 0.05);
  const none = interval([1, -1, 0, 0, 1, -1]); assert.ok(none[0] < 0 && none[1] > 0);
});

test('two arms are compared case by case: trials averaged, a case missing in one arm left out, cost as a ratio', T, () => {
  const r = (c, arm, solved, cost) => ({ case: c, arm, solved, share: solved ? 1 : 0.5, cost, min: 10 });
  const out = compare([r('a', 'new', true, 2), r('a', 'new', false, 2), r('a', 'old', false, 4), r('b', 'new', true, 1), r('b', 'old', true, 2), r('c', 'new', true, 9)], 'new', 'old');
  assert.deepEqual(out.cases, ['a', 'b']);
  assert.equal(out.solved.mean, 0.25);
  assert.ok(Math.abs(out.cost.mean + 0.5) < 1e-9);
});

test('a refused call voids the trial; a capped or finished one never does', T, () => {
  assert.equal(isInfra({ result: null }), true);
  assert.equal(isInfra({ result: { is_error: true, result: 'usage limit reached' } }), true);
  assert.equal(isInfra({ result: null, capped: true }), false);
  assert.equal(isInfra({ result: { is_error: false, result: 'done' } }), false);
});
