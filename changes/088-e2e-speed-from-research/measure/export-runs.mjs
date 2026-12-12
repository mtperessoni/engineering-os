// Plan 088 S1: results.json (analyze.mjs) to baseline-runs.json, the committed numbers: no ticket key, no command text.
// Everything baseline.md prints can be recomputed from this file with baseline.mjs.
import fs from 'fs';
const R = JSON.parse(fs.readFileSync('results.json', 'utf8'));
const MIN = 60000, r1 = x => Math.round(x * 10) / 10;
const rows = R.map(r => ({
  playbook: r.playbook, start: new Date(r.start).toISOString(), sharedSession: (r.shared || []).length > 0,
  e2eMin: r1(r.e2eMin), busyMin: r1(r.busyMin), execs: r.execs.length,
  reds: r.execs.filter(e => e.result === 'red').length, redsThenEdit: r.execs.filter(e => e.result === 'red' && e.editsAfter > 0).length,
  discovery: r.execs.filter(e => e.discovery).length,
  redCauses: r.execs.filter(e => e.result === 'red').reduce((o, e) => { const k = String(e.causeText || 'other/unclassified').split(' (')[0]; o[k] = (o[k] || 0) + 1; return o; }, {}),
  redDurS: r.execs.filter(e => e.result === 'red' && e.durS != null).map(e => Math.round(e.durS)),
  greenDurS: r.execs.filter(e => /green/.test(e.result) && e.durS != null).map(e => Math.round(e.durS)),
  preFirstRunMin: r1(r.split.pre / MIN), insideSpecMin: r1(r.split.inside / MIN), gapAfterRedMin: r1(r.split.gapAfterRed / MIN),
  turns: r.turns, browserCalls: r.mcpTotal, snapCalls: r.snapCalls, snapReads: r.snapReads,
  e2eInK: Math.round(r.tok.e2e.in / 1000), e2eOutK: Math.round(r.tok.e2e.out / 1000),
  catMin: Object.fromEntries(Object.entries(r.cat || {}).map(([k, v]) => [k, r1(v / MIN)])),
}));
fs.writeFileSync('baseline-runs.json', JSON.stringify({ window: process.argv[2] || '', parser: 'analyze.mjs (plan 071, patched in plan 088)', runs: rows }, null, 1));
console.log('runs', rows.length);
