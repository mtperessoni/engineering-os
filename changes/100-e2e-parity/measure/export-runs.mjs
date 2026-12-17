// Plan 100 S1 (adapted from plan 088 S1): results.json (playbook runs) and sessions-results.json (plain sessions) to baseline-runs.json,
// Plan 100 review: raw intermediates hold client text, so every relative path resolves in this folder, whose .gitignore covers them.
process.chdir(decodeURIComponent(new URL('.', import.meta.url).pathname).slice(process.platform === 'win32' ? 1 : 0));
// the committed numbers: aggregates per run or session, no ticket key, project name, command text, URL or path.
// Everything baseline.md prints can be recomputed from this file with baseline.mjs.
// Usage: node export-runs.mjs [label] [out.json]
import fs from 'fs';
import { PRICES_AS_OF } from './prices.mjs';
const label = process.argv[2] || '', OUT = process.argv[3] || 'baseline-runs.json';
const MIN = 60000, r1 = x => Math.round(x * 10) / 10, r3 = x => Math.round(x * 1000) / 1000;
const hasE2e = r => r.execs.length > 0 || Object.keys(r.mcp || {}).length > 0;
const row = (r, group) => ({
  group, strictRunner: r.execs.some(x => /^(pw-test|kit-run)$/.test(x.kind)) || Object.keys(r.mcp || {}).length > 0, playbook: r.playbook, day: new Date(r.start).toISOString().slice(0, 10), sharedSession: (r.shared || []).length > 0,
  e2eWallMin: r1(r.e2eWallMin), e2eActiveMin: r1(r.e2eMin), runWallMin: group === 'playbook' ? r1(r.wallMin) : null, runActiveMin: group === 'playbook' ? r1(r.activeMin) : null,
  runTurns: r.runTurns, runCostUsd: r3(r.runCost || 0),
  turns: r.turns, modelOnlyTurns: r.modelOnlyTurns, execs: r.execs.length, reds: r.execs.filter(e => e.result === 'red').length,
  costUsd: r3(r.cost), unpricedTurns: r.unpricedTurns, tokens: r.tokCls,
  calls: r.calls || {}, classCostUsd: Object.fromEntries(Object.entries(r.clsCost || {}).map(([k, v]) => [k, r3(v)])),
  classTurns: Object.fromEntries(Object.entries(r.clsTurns || {}).map(([k, v]) => [k, r1(v)])),
});
const A = JSON.parse(fs.readFileSync('results.json', 'utf8')).filter(hasE2e).map(r => row(r, 'playbook'));
const sessions = JSON.parse(fs.readFileSync('sessions-results.json', 'utf8'));
const B = sessions.filter(hasE2e).map(r => row(r, 'plain'));
fs.writeFileSync(OUT, JSON.stringify({ label, pricesAsOf: PRICES_AS_OF, parser: 'analyze.mjs (plan 071, patched in plan 088 and plan 100)', sessionsRead: sessions.length, playbookRuns: A, plainSessions: B }, null, 1));
console.log('playbook runs', A.length, 'plain sessions with an e2e call', B.length, 'of', sessions.length, 'candidates');
