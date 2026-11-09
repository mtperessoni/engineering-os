// The flow's time axis: long pauses are squeezed, so hours of waiting do not hide minutes of work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowAxis } from './flow.mjs';

const T = { timeout: 5000 };
const MIN = 60000;
const span = (a, b) => ({ from: a * MIN, to: b * MIN });
const near = (v, want) => assert.ok(Math.abs(v - want) < 0.01, `${v} is not ${want}`);

test('one stretch of work fills the axis', T, () => {
  const a = flowAxis([span(0, 100)]);
  near(a.x(0), 0);
  near(a.x(50 * MIN), 50);
  near(a.x(100 * MIN), 100);
  assert.deepEqual(a.gaps, []);
});

test('short pauses stay on the scale; a long one takes a fixed sliver and says how long it was', T, () => {
  const a = flowAxis([span(0, 50), span(55, 100), span(1000, 1050)], { gapMin: 10, gapPct: 2 });
  assert.equal(a.gaps.length, 1);
  assert.equal(a.gaps[0].minutes, 900);
  near(a.gaps[0].width, 2);
  // 150 active minutes in 98 %.
  near(a.x(100 * MIN), (100 * 98) / 150);
  near(a.x(1000 * MIN), (100 * 98) / 150 + 2);
  near(a.x(1050 * MIN), 100);
});

test('a time inside a pause sits at its end, and a time outside the axis at its edge', T, () => {
  const a = flowAxis([span(0, 50), span(1000, 1050)], { gapMin: 10, gapPct: 2 });
  near(a.x(500 * MIN), a.x(1000 * MIN));
  near(a.x(-5 * MIN), 0);
  near(a.x(5000 * MIN), 100);
});

test('overlapping and instant spans merge; an instant still has a width', T, () => {
  const a = flowAxis([span(0, 10), span(5, 20), span(60, 60)], { gapMin: 10, minSpanMin: 1 });
  assert.equal(a.blocks.length, 2);
  assert.ok(a.x(61 * MIN) > a.x(60 * MIN));
  near(a.x(61 * MIN), 100);
});

test('many pauses never eat the axis', T, () => {
  const spans = Array.from({ length: 60 }, (_, i) => span(i * 100, i * 100 + 1));
  const a = flowAxis(spans, { gapMin: 10, gapPct: 2 });
  assert.equal(a.gaps.length, 59);
  assert.ok(a.gaps.reduce((n, g) => n + g.width, 0) <= 30.001);
  near(a.x(5901 * MIN), 100);
});

test('no span gives an axis that still answers', T, () => {
  const a = flowAxis([]);
  assert.equal(a.x(123), 0);
  assert.deepEqual(a.blocks, []);
});
