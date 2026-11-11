// Inline SVG and CSS charts: context ring, sparkline, token split, stacked bars, horizontal bars.
import { pct, tok } from '../../../shared/format.mjs';
import { table } from '../../../shared/vocab.mjs';
import { html } from '../html.js';
import { empty, link, tipAttr } from '../ui/parts.js';

export function ring(value, max, size = 64) {
  const p = Math.max(0, Math.min(1, max ? value / max : 0));
  const r = size / 2 - 6, c = 2 * Math.PI * r;
  const col = p >= 0.95 ? 'var(--critical)' : p >= 0.8 ? 'var(--warning)' : 'var(--s1)';
  return html`<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" ${tipAttr([`${tok(value)} of ${tok(max)} tokens of context`,
    'the largest single turn so far'], { named: true })}><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="6"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="48%" text-anchor="middle" font-size="13" font-weight="650" fill="var(--ink)">${Math.round(p * 100)}%</text><text x="50%" y="66%" text-anchor="middle" font-size="9" fill="var(--muted)">context</text></svg>`;
}

export function spark(buckets) {
  if (!buckets) return '';
  const max = Math.max(...buckets, 1), W = 132, H = 30, bw = W / buckets.length;
  const now = Date.now();
  const bars = buckets.map((v, i) => { const h = v ? Math.max(2, (H - 2) * (v / max))
    : 0; const end = new Date(now - (11 - i) * 300000); return html`<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${
      (bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="var(--s1)" ${tipAttr([`${tok(v)} new tokens`, `5 minutes to ${
        end.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`])}/>`; });
  return html`<div class="spark"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="New tokens per 5 minutes, last hour"><line x1="0" x2="${W}" y1="${H - 0.5}" y2="${H - 0.5}" stroke="var(--axis)"/>${bars}</svg><span>new work · last hour</span></div>`;
}

/** The four kinds of tokens the API reports, with what each means for the owner. */
export const TOKEN_KINDS = [
  ['out', 'output', 'var(--s2)', 'What the model wrote: answers, code, tool calls. The work produced.'],
  ['cache_write', 'context written to cache', 'var(--s3)',
    'New content that entered the conversation (files read, command output, your messages), stored in the cache once. Billed once, at a premium.'],
  ['in', 'new input', 'var(--s1)', 'Input sent without the cache, usually only the newest part of a turn. Near zero is normal.'],
  ['cache_read', 'context re-read from cache', 'var(--axis)',
    'The whole conversation, re-sent on every turn and served from the cache. Real and cheap, but not new work: why totals look huge.'],
];

export function splitBar(by) {
  if (!by) return html`<div class="say muted">The split of these tokens is not recorded for this session: its digest predates the split and its transcript is gone.</div>`;
  const total = TOKEN_KINDS.reduce((n, [k]) => n + (by[k] || 0), 0) || 1;
  return html`<div class="split" role="group" aria-label="Token split">${TOKEN_KINDS.map(([k, l, c]) => (by[k] ? html`<span style="width:${
    (100 * by[k]) / total}%;background:${c}" ${tipAttr([`${tok(by[k])} ${l}`, `${pct(by[k], total)} % of all`], { named: true })}></span>` : ''))}</div>
    <div class="tokgrid">${TOKEN_KINDS.map(([k, l,
      c, help]) => html`<div><div class="tk-h"><i style="background:${c}"></i>${l} <b>${tok(by[k])}</b> <span class="muted">${
        pct(by[k], total)} %</span></div><div class="tk-d">${help}</div></div>`)}</div>`;
}
export function niceMax(v) { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5
  ? 2.5 : f <= 5 ? 5 : 10) * p; }
export const topRounded = (x, y, w, h, r) => { r = Math.min(r,
  w / 2, h); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };

/** Vertical stacked bars, one y axis, legend for 2+ series, table view. */
export function stackedBars(rows, series, { height = 220, fmt = tok, rowName = 'Day', label = 'Bar chart by day' } = {}) {
  if (!rows.length || rows.every((r) => series.every((s) => !r.values[s.key]))) return empty('No data in this range.');
  const W = 960, H = height, L = 52, B = 26, T = 10, R = 8;
  const totals = rows.map((r) => series.reduce((n, s) => n + (r.values[s.key] || 0), 0));
  const max = niceMax(Math.max(...totals));
  const bw = (W - L - R) / rows.length;
  const barW = Math.max(4, Math.min(42, bw * 0.62));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const svg = [];
  for (let i = 0; i <= 4; i++) { const v = (max / 4) * i; svg.push(html`<line class="${i ? 'grid-line'
    : 'base'}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`); }
  rows.forEach((r, i) => {
    const x = L + bw * i + (bw - barW) / 2;
    let acc = 0;
    const segs = series.filter((s) => r.values[s.key] > 0);
    segs.forEach((s, j) => {
      const v = r.values[s.key];
      const y0 = y(acc), y1 = y(acc + v);
      const h = Math.max(1, y0 - y1 - (j ? 2 : 0));
      const tip = tipAttr([`${fmt(v)}  ${s.name}`, `${r.label} · total ${fmt(totals[i])}`]); // inside an svg role=img: its children are presentational (review 1)
      svg.push(j === segs.length - 1 ? html`<path d="${topRounded(x, y1, barW, h, 4)}" fill="${s.color}" ${tip}/>`
        : html`<rect x="${x}" y="${y1}" width="${barW}" height="${h}" fill="${s.color}" ${tip}/>`);
      acc += v;
    });
    if (rows.length <= 16 || i % Math.ceil(rows.length / 16) === 0) svg.push(html`<text x="${x + barW / 2}" y="${H - 8}" text-anchor="middle">${r.label}</text>`);
  });
  const legend = series.length > 1 ? html`<div class="legend">${
    series.map((s) => html`<span><i style="background:${s.color}"></i>${s.name}</span>`)}</div>` : '';
  const table = html`<details class="table-view"><summary>Table view</summary><div class="table-wrap"><table><thead><tr><th>${rowName}</th>${
    series.map((s) => html`<th class="num">${s.name}</th>`)}<th class="num">Total</th></tr></thead><tbody>${rows.map((r, i) => html`<tr><td>${r.label}</td>${
      series.map((s) => html`<td class="num">${
        fmt(r.values[s.key] || 0)}</td>`)}<td class="num">${fmt(totals[i])}</td></tr>`)}</tbody></table></div></details>`;
  return html`${legend}<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${svg}</svg>${table}`;
}

export function hbars(items, { fmt = tok } = {}) {
  if (!items.length) return empty('Nothing yet.');
  const m = Math.max(...items.map((i) => i.value), 1);
  return items.map((i) => html`<div class="hbar" ${tipAttr([fmt(i.value), i.tip ?? i.label])}><div class="lbl">${i.href ? link(i.href, i.label)
    : i.label}</div><div><div class="bar" style="width:${Math.max(0.5, (100 * i.value) / m)}%"></div></div><div class="val">${fmt(i.value)}</div></div>`);
}
