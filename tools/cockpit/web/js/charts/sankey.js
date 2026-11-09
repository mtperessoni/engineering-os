// A flow of two columns as inline SVG, with a table view: each ribbon's thickness is its value. No dependency.
import { tok } from '../../../shared/format.mjs';
import { html } from '../html.js';

const W = 760, GAP = 16, MARGIN = 190, NODE = 10, MIN_NODE = 3;
const COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--axis)'];

/** The nodes of one column, with their totals, largest first. */
function column(links, side) {
  const totals = new Map();
  for (const l of links) totals.set(l[side], (totals.get(l[side]) ?? 0) + l.value);
  return [...totals].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
}

/** A label that fits its margin. */
const short = (s) => (s.length > 22 ? `${s.slice(0, 21)}…` : s);

/**
 * @param {{from: string, to: string, value: number}[]} links
 * @param {{label: string, fromName?: string, toName?: string}} opts
 */
export function sankey(links, { label, fromName = 'From', toName = 'To' }) {
  const shown = links.filter((l) => l.value > 0);
  if (!shown.length) return '';
  const left = column(shown, 'from'), right = column(shown, 'to');
  const total = shown.reduce((n, l) => n + l.value, 0);
  const rows = Math.max(left.length, right.length);
  const inner = Math.max(180, rows * 30);
  // The smallest nodes keep a height, so the chart is as tall as what was placed, not as the values alone.
  const place = (nodes) => {
    let y = 4;
    for (const n of nodes) { n.h = Math.max(MIN_NODE, (inner * n.value) / total); n.y = y; n.used = 0; y += n.h + GAP; }
    return y - GAP;
  };
  const H = Math.max(place(left), place(right)) + 8;
  const colorOf = new Map(left.map((n, i) => [n.name, COLORS[i % COLORS.length]]));
  const find = (nodes, name) => nodes.find((n) => n.name === name);
  const x0 = MARGIN + NODE, x1 = W - MARGIN - NODE, mid = (x0 + x1) / 2;
  const ordered = [...shown].sort((a, b) => b.value - a.value);
  const ribbons = ordered.map((l) => {
    const a = find(left, l.from), b = find(right, l.to);
    const ha = (a.h * l.value) / a.value, hb = (b.h * l.value) / b.value;
    const ya = a.y + a.used, yb = b.y + b.used;
    a.used += ha; b.used += hb;
    const d = `M${x0},${ya.toFixed(1)}C${mid},${ya.toFixed(1)} ${mid},${yb.toFixed(1)} ${x1},${yb.toFixed(1)}L${x1},${(yb + hb).toFixed(1)}C${mid},${(yb + hb).toFixed(1)} ${mid},${(ya + ha).toFixed(1)} ${x0},${(ya + ha).toFixed(1)}Z`;
    return html`<path class="sankey-link" d="${d}" fill="${colorOf.get(l.from)}" data-tip="${`${l.from} → ${l.to}\n${tok(l.value)} new tokens`}"/>`;
  });
  const node = (n, x, anchor, tx, color) => html`<rect x="${x}" y="${n.y.toFixed(1)}" width="${NODE}" height="${n.h.toFixed(1)}" rx="2" fill="${color}" data-tip="${`${n.name}\n${tok(n.value)} new tokens`}"/><text x="${tx}" y="${(n.y + n.h / 2 + 4).toFixed(1)}" text-anchor="${anchor}">${short(n.name)} · ${tok(n.value)}</text>`;
  const table = html`<details class="table-view"><summary>Table view</summary><div class="table-wrap"><table><thead><tr><th>${fromName}</th><th>${toName}</th><th class="num">New tokens</th></tr></thead><tbody>${ordered.map((l) => html`<tr><td>${l.from}</td><td>${l.to}</td><td class="num">${tok(l.value)}</td></tr>`)}</tbody></table></div></details>`;
  return html`<div class="sankey-wrap"><svg class="chart sankey" viewBox="0 0 ${W} ${H.toFixed(0)}" role="img" aria-label="${label}">${ribbons}${left.map((n) => node(n, MARGIN, 'end', MARGIN - 8, colorOf.get(n.name)))}${right.map((n) => node(n, W - MARGIN - NODE, 'start', W - MARGIN + 8, 'var(--ink-2)'))}</svg></div>${table}`;
}
