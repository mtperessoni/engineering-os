// Plan 100 parity A/B: compares the playbook arm with the plain model on the same bug, from the eval runner's
// results.jsonl. Usage: node evals/e2e-parity/compare.mjs <results.jsonl> [--base base] [--next new]
// Met when the playbook case on the new arm passes every trial, its median wall time and tool calls are within 15 %
// of the plain case on the same arm, and its median wall time is at least 25 % under the playbook case on the base arm.
// Medians read only valid trials: passed, with a measured time, not capped and not errored, so a slow failure or an errored
// trial never moves a reference; a reference cell with fewer than 2 valid trials makes the comparison inconclusive.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const PARITY = 1.15, GAIN = 0.75, MIN_VALID = 2;
const valid = (r) => r.pass === true && !r.error && !r.capped && (r.time_ms ?? 0) > 0;
const median = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function compare(rows, { base = 'base', next = 'new' } = {}) {
  const cell = (arm, kase) => {
    const rs = rows.filter((r) => r.arm === arm && String(r.case).endsWith(kase));
    const ok = rs.filter(valid);
    return { n: rs.length, pass: rs.filter((r) => r.pass === true).length, valid: ok.length, min: median(ok.map((r) => r.time_ms / 60000)), tokens: median(ok.map((r) => r.tokens?.total ?? 0)), calls: median(ok.map((r) => r.tool_calls?.total ?? 0)) };
  };
  const cells = { playbook: cell(next, 'playbook-bug'), plain: cell(next, 'plain-bug'), base: cell(base, 'playbook-bug') };
  if (!cells.playbook.n || !cells.plain.n || !cells.base.n) return { cells, verdict: 'inconclusive', note: 'a case or arm has no trial' };
  const outcome = cells.playbook.valid === cells.playbook.n;
  if (!outcome) return { cells, outcome, parity: false, gain: false, verdict: 'not met', note: 'a playbook trial failed, errored or was capped' };
  if (cells.plain.valid < MIN_VALID || cells.base.valid < MIN_VALID) return { cells, outcome, verdict: 'inconclusive', note: `a reference cell has fewer than ${MIN_VALID} valid trials` };
  const parity = cells.playbook.min <= cells.plain.min * PARITY && cells.playbook.calls <= cells.plain.calls * PARITY;
  const gain = cells.playbook.min <= cells.base.min * GAIN;
  return { cells, outcome, parity, gain, verdict: outcome && parity && gain ? 'met' : 'not met' };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [file, ...rest] = process.argv.slice(2);
  if (!file) { console.error('usage: node compare.mjs <results.jsonl> [--base base] [--next new]'); process.exit(2); }
  const opt = (k, d) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : d; };
  const rows = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const r = compare(rows, { base: opt('--base', 'base'), next: opt('--next', 'new') });
  for (const [k, c] of Object.entries(r.cells)) console.log(`${k}: n ${c.n}, pass ${c.pass}, valid ${c.valid}, median ${c.min?.toFixed(1)} min, ${c.calls} calls, ${c.tokens} tokens`);
  console.log(`outcome ${r.outcome}, parity ${r.parity}, gain ${r.gain}: ${r.verdict}${r.note ? ` (${r.note})` : ''}`);
  process.exit(r.verdict === 'met' ? 0 : r.verdict === 'inconclusive' ? 2 : 1);
}
