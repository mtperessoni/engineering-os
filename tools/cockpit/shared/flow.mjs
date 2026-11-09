// @ts-check
// The flow's time axis (ui/flow.js): work on one scale, each long pause squeezed to a sliver, so hours of waiting do not
// hide minutes of work. Pure; times in epoch ms, positions in percent of the axis.

const MIN = 60000;

/**
 * @param {{from: number, to: number}[]} spans what happened and when
 * @param {{gapMin?: number, gapPct?: number, gapsMaxPct?: number, minSpanMin?: number}} [opts] a pause longer than `gapMin`
 *   takes `gapPct` of the axis, all of them together at most `gapsMaxPct`; an instant still spans `minSpanMin`
 * @returns {{x: (t: number) => number, blocks: {from: number, to: number, at: number}[], gaps: {at: number, width: number, minutes: number, from: number, to: number}[]}}
 */
export function flowAxis(spans, { gapMin = 10, gapPct = 2, gapsMaxPct = 30, minSpanMin = 1 } = {}) {
  const sorted = spans.filter((s) => Number.isFinite(s.from)).map((s) => ({ from: s.from, to: Math.max(Number.isFinite(s.to) ? s.to : s.from, s.from + minSpanMin * MIN) })).sort((a, b) => a.from - b.from);
  /** @type {{from: number, to: number, at: number}[]} */
  const blocks = [];
  for (const s of sorted) {
    const last = blocks.at(-1);
    if (last && s.from - last.to <= gapMin * MIN) last.to = Math.max(last.to, s.to);
    else blocks.push({ from: s.from, to: s.to, at: 0 });
  }
  if (!blocks.length) return { x: () => 0, blocks: [], gaps: [] };
  const count = blocks.length - 1;
  const width = count ? Math.min(gapPct, gapsMaxPct / count) : 0;
  const active = blocks.reduce((n, b) => n + (b.to - b.from), 0);
  const scale = (100 - count * width) / active;
  const gaps = [];
  let pos = 0;
  blocks.forEach((b, i) => {
    b.at = pos;
    pos += (b.to - b.from) * scale;
    const next = blocks[i + 1];
    if (next) { gaps.push({ at: pos, width, minutes: Math.round((next.from - b.to) / MIN), from: b.to, to: next.from }); pos += width; }
  });
  const x = (/** @type {number} */ t) => {
    for (const b of blocks) {
      if (t < b.from) return b.at; // before the axis, or inside the pause before this block
      if (t <= b.to) return b.at + (t - b.from) * scale;
    }
    return 100;
  };
  return { x, blocks, gaps };
}
