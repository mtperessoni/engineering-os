#!/usr/bin/env node
// Plan 084: the scorecard of one cohort of runs against another, from the derived run lines (`collect.mjs derive`) and the
// collect output (`collect.mjs --out`). Read-only. Per metric: each cohort's median and IQR (per-run metrics) or pooled share
// (M4), the difference, its 90% bootstrap interval (seeded, so a rerun prints the same), and the verdict against the target:
// met (the target holds and the whole interval is on the better side), not met, or inside the interval. M4 is a diagnostic
// (it measures a step, not an outcome; outcome-contract §6): no target, no verdict.
//   node cohort.mjs --derived <dir> --collect <collect.json> --playbook bug-resolution \
//     --before 2026-12-02..2026-12-11 --after 2026-12-12..2027-01-31 [--exclude <run substring>,...]
import fs from 'node:fs';
import path from 'node:path';

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const derivedDir = arg('--derived'); const collectFile = arg('--collect'); const playbook = arg('--playbook', 'bug-resolution');
const range = (s) => { const [a, b] = String(s).split('..'); return { from: a, to: b }; };
const before = range(arg('--before')); const after = range(arg('--after'));
const exclude = (arg('--exclude', '') || '').split(',').filter(Boolean);
if (!derivedDir || !collectFile || !arg('--before') || !arg('--after')) { console.error('usage: cohort.mjs --derived <dir> --collect <json> --before A..B --after C..D [--playbook p] [--exclude s,...]'); process.exit(2); }

const lines = fs.readdirSync(derivedDir).filter((f) => /^\d{4}-\d{2}\.jsonl$/.test(f))
  .flatMap((f) => fs.readFileSync(path.join(derivedDir, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
const cost = new Map(JSON.parse(fs.readFileSync(collectFile, 'utf8')).runs.map((r) => [r.run, r]));
const inRange = (r, x) => { const d = String(x.started ?? '').slice(0, 10); return d >= r.from && d <= r.to; };
const pick = (r) => lines.filter((x) => x.playbook === playbook && inRange(r, x) && !exclude.some((e) => x.run.includes(e)));

// The metrics of plan 084 (M7, a continuation restarting a run in flight, is read by the audit's judges, not here).
// A run with no tests_signals (no e2e ran, or its transcripts expired before a derive) has no value for M2, M3 and M5: it is
// left out, never counted as 0.
const T = (x) => x.tests_signals;
const METRICS = [
  { id: 'M2', name: 'reruns with nothing changed, per run', get: (x) => T(x)?.spec_reruns ?? null, better: 'lower', target: 0.3 },
  { id: 'M3', name: 'green after a fail + kept running past the same failure, per run', get: (x) => (T(x) ? (T(x).green_after_fail ?? 0) + (T(x).past_same_failure ?? 0) : null), better: 'lower', target: 0 },
  { id: 'M4', name: 'tests agents whose first read is the kit brief (pooled share; diagnostic: a step, not an outcome)', diagnostic: true, pooled: (xs) => { const a = xs.reduce((n, x) => n + (T(x)?.tests_agents ?? 0), 0); const f = xs.reduce((n, x) => n + (T(x)?.first_reads_flagged_n ?? 0), 0); return { value: a ? (a - f) / a : null, n: a }; }, better: 'higher', target: null },
  { id: 'M5', name: 'agents other than the first redoing stack or login, per run', get: (x) => T(x)?.stack_login_others_n ?? null, better: 'lower', target: 1 },
  { id: 'M6', name: 'ceiling hand-overs, per run', get: (x) => x.handovers ?? 0, better: 'lower', target: 0.5 },
  { id: 'M8', name: 'reproduction minutes (median)', get: (x) => x.phases?.repro ?? null, better: 'lower', target: 20 },
  { id: 'M9', name: 'subagent test minutes, per run', get: (x) => x.minutes_agents?.tests ?? null, better: 'lower', target: 18 },
  { id: 'M10', name: 'USD per run (median)', get: (x) => cost.get(x.run)?.cost?.usd ?? null, better: 'lower', target: 22 },
];

const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };
// mulberry32: 32-bit integer steps, so the stream does not cycle within the 2,000 resamples (an LCG in doubles did)
let seed = 84;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const resample = (a) => a.map(() => a[Math.floor(rnd() * a.length)]);
function interval(a, b, stat) {
  if (!a.length || !b.length) return null;
  const d = []; for (let i = 0; i < 2000; i++) d.push(stat(resample(b)) - stat(resample(a)));
  return [q(d, 0.05), q(d, 0.95)];
}
const r2 = (v) => (v === null || v === undefined ? '-' : Math.round(v * 100) / 100);

const A = pick(before); const B = pick(after);
console.log(`playbook ${playbook}: before ${before.from}..${before.to} n=${A.length}, after ${after.from}..${after.to} n=${B.length}`);
console.log('| Metric | Before | After | Difference [90% interval] | Target | Verdict |');
console.log('|---|---|---|---|---|---|');
for (const m of METRICS) {
  let va; let vb; let iv; let ba; let bb;
  if (m.pooled) {
    const pa = m.pooled(A); const pb = m.pooled(B); va = pa.value; vb = pb.value; ba = `${r2(va)} (${pa.n} agents)`; bb = `${r2(vb)} (${pb.n} agents)`;
    const flat = (xs) => xs.flatMap((x) => { const t = T(x); if (!t?.tests_agents) return []; return [...Array(t.tests_agents)].map((_, i) => (i < t.tests_agents - t.first_reads_flagged_n ? 1 : 0)); });
    const fa = flat(A); const fb = flat(B); const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
    iv = interval(fa, fb, mean);
  } else {
    const xa = A.map(m.get).filter((v) => v !== null); const xb = B.map(m.get).filter((v) => v !== null);
    va = median(xa); vb = median(xb); iv = interval(xa, xb, median);
    ba = `${r2(va)} [IQR ${r2(q(xa, 0.25))}-${r2(q(xa, 0.75))}] n=${xa.length}`; bb = `${r2(vb)} [IQR ${r2(q(xb, 0.25))}-${r2(q(xb, 0.75))}] n=${xb.length}`;
  }
  const diff = va !== null && vb !== null ? vb - va : null;
  const better = iv ? (m.better === 'lower' ? iv[1] < 0 : iv[0] > 0) : false;
  const meets = m.target === null || vb === null ? null : m.better === 'lower' ? vb <= m.target : vb >= m.target;
  const worse = iv && (m.better === 'lower' ? iv[0] > 0 : iv[1] < 0);
  const metBefore = m.target !== null && va !== null && (m.better === 'lower' ? va <= m.target : va >= m.target);
  // a baseline already at the target cannot move to the better side: it holds when the target still holds and it got no worse
  const verdict = !B.length ? 'no runs yet' : m.diagnostic ? 'diagnostic (no verdict)' : worse ? 'worse' : better && meets !== false ? 'met' : metBefore && meets ? 'holds (at the target before)' : better ? 'better, target not met' : 'inside the interval';
  console.log(`| ${m.id} ${m.name} | ${ba} | ${bb} | ${r2(diff)} [${iv ? `${r2(iv[0])}, ${r2(iv[1])}` : '-'}] | ${m.target ?? '-'} | ${verdict} |`);
}
