// Plan 100 S1 (adapted from plan 088 S1): the baseline tables, recomputed from the committed baseline-runs.json (written by export-runs.mjs). Prints markdown.
// Usage: node baseline.mjs [baseline-runs.json]
import fs from 'fs';
const D = JSON.parse(fs.readFileSync(process.argv[2] || 'baseline-runs.json', 'utf8'));
const CLASSES = ['spec run red', 'spec run green', 'browser tool', 'method docs read', 'kit ceremony', 'run records', 'setup', 'subagent dispatch and hand-over',
  'write/edit spec and helpers', 'read and search code', 'edit other files', 'waiting and polling', 'other shell', 'other tool'];
const MODEL_ONLY = 'model-only turn';
const sorted = a => a.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y);
const q = (a, p) => { a = sorted(a); if (!a.length) return null; const i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
const f = x => x == null ? '-' : (Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString();
const f2 = x => x == null ? '-' : (Math.round(x * 100) / 100).toString();
const sum = a => a.reduce((s, x) => s + (x || 0), 0);
const pct = (a, b) => b ? 100 * a / b : null;
const tot = r => sum(Object.values(r.calls));
// window (b) counts a session when it ran playwright test, the kit's run script or a browser MCP tool; sessions whose only e2e evidence is a node browser script or a .ps1 runner are kept apart (bAll adds them back)
const PLAIN_ALL = D.plainSessions, PLAIN = PLAIN_ALL.filter(r => r.strictRunner);
const GROUPS = [['playbook', 'Window (a): playbook runs', D.playbookRuns], ['plain', 'Window (b): plain sessions that ran an e2e runner', PLAIN]];
const substantive = r => tot(r) - (r.calls['subagent dispatch and hand-over'] || 0) >= 3 && (r.calls['spec run red'] || 0) + (r.calls['spec run green'] || 0) + (r.calls['browser tool'] || 0) >= 3;

const MEASURES = [
  ['E2e window, wall minutes (first to last e2e call)', r => r.e2eWallMin],
  ['E2e window, active minutes (activity clusters, idle gaps over 10 min cut)', r => r.e2eActiveMin],
  ['Turns (assistant messages) in the window', r => r.turns],
  ['  of which model-only turns (no tool call)', r => r.modelOnlyTurns],
  ['Tool calls in the window', tot],
  ['Spec runs (red + green)', r => (r.calls['spec run red'] || 0) + (r.calls['spec run green'] || 0)],
  ['  of which red', r => r.calls['spec run red'] || 0],
  ['Browser tool calls', r => r.calls['browser tool'] || 0],
  ['Cost in the window, USD at list price (estimate)', r => r.costUsd],
  ['Cost per turn, US cents', r => r.turns ? 100 * r.costUsd / r.turns : null],
  ['Tool calls per turn', r => r.turns ? tot(r) / r.turns : null],
  ['Tokens, fresh input, thousands', r => r.tokens.fresh / 1000],
  ['Tokens, cache write, thousands', r => r.tokens.cacheWrite / 1000],
  ['Tokens, cache read, thousands', r => r.tokens.cacheRead / 1000],
  ['Tokens, output, thousands', r => r.tokens.out / 1000],
  ['Whole run or session, turns (context: the window is part of it)', r => r.runTurns],
  ['Whole run or session, cost USD (context)', r => r.runCostUsd],
];
const row = (name, s, g) => { const a = s.map(g); return `| ${name} | ${sorted(a).length} | ${f(q(a, .5))} | ${f(q(a, .25))}-${f(q(a, .75))} |`; };

// Mann-Whitney U, normal approximation with midranks (no tie correction); two-sided p
function mw(a, b) {
  a = sorted(a); b = sorted(b); if (a.length < 3 || b.length < 3) return null;
  const all = [...a.map(v => [v, 0]), ...b.map(v => [v, 1])].sort((x, y) => x[0] - y[0]); const rank = new Array(all.length);
  for (let i = 0; i < all.length;) { let j = i; while (j + 1 < all.length && all[j + 1][0] === all[i][0]) j++; for (let k = i; k <= j; k++) rank[k] = (i + j) / 2 + 1; i = j + 1; }
  const n1 = a.length, n2 = b.length; const R1 = sum(all.map((x, i) => x[1] === 0 ? rank[i] : 0)); const U = R1 - n1 * (n1 + 1) / 2;
  const mu = n1 * n2 / 2, sd = Math.sqrt(n1 * n2 * (n1 + n2 + 1) / 12); const z = (U - mu) / sd;
  const erf = x => { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; };
  const p = 2 * (1 - 0.5 * (1 + erf(Math.abs(z) / Math.SQRT2)));
  return { z, p };
}

const out = [];
out.push(`Label: ${D.label || '(none)'}. Prices as of ${D.pricesAsOf} (list price, an estimate: not a bill). Plain-session candidates read: ${D.sessionsRead}; with an e2e runner call: ${PLAIN.length} (${PLAIN_ALL.length} counting node browser scripts and .ps1 runners); playbook runs with an e2e window: ${D.playbookRuns.length}.`);
for (const [key, title, S] of GROUPS) {
  out.push('', `### ${title}`, '');
  if (!S.length) { out.push('No rows.'); continue; }
  if (S.length < 3) out.push(`**n is ${S.length}, fewer than 3: the medians and IQRs below are not meaningful; read the rows.**`, '');
  const pbs = key === 'playbook' ? ' (' + [...new Set(S.map(r => r.playbook))].map(p => `${p} ${S.filter(r => r.playbook === p).length}`).join(', ') + ')' : '';
  out.push(`n = ${S.length}${pbs}; started ${S.map(r => r.day).sort()[0]} to ${S.map(r => r.day).sort().slice(-1)[0]}; runs that share a session: ${S.filter(r => r.sharedSession).length}; unpriced turns: ${sum(S.map(r => r.unpricedTurns))}.`, '');
  out.push('| Measure, per run or session | n | median | IQR |', '|---|---|---|---|');
  for (const [n, g] of MEASURES) out.push(row(n, S, g));
  if (key === 'playbook') { out.push(row('Whole run, wall minutes (ledger first to last entry)', S, r => r.runWallMin)); out.push(row('Whole run, active minutes (wall minus owner waits)', S, r => r.runActiveMin)); }
  out.push(row('E2e window share of the whole run or session cost, %', S, r => pct(r.costUsd, r.runCostUsd)));
  out.push('');
  const totCalls = sum(S.map(tot)), totCost = sum(S.map(r => r.costUsd)), totTurns = sum(S.map(r => r.turns));
  out.push(`Calls by class (pooled over the ${S.length}; the cost share attributes each turn's cost to the class of the call it issued, split evenly when it issued several; a turn with no call is a model-only turn):`, '');
  out.push('| Class | median calls per run | IQR | pooled calls | share of calls | share of cost | share of turns |', '|---|---|---|---|---|---|---|');
  for (const c of CLASSES) {
    const a = S.map(r => r.calls[c] || 0); const cc = sum(S.map(r => r.classCostUsd[c])), ct = sum(S.map(r => r.classTurns[c]));
    out.push(`| ${c} | ${f(q(a, .5))} | ${f(q(a, .25))}-${f(q(a, .75))} | ${sum(a)} | ${f(pct(sum(a), totCalls))}% | ${f(pct(cc, totCost))}% | ${f(pct(ct, totTurns))}% |`);
  }
  { const a = S.map(r => r.modelOnlyTurns); out.push(`| ${MODEL_ONLY}s (no call) | ${f(q(a, .5))} | ${f(q(a, .25))}-${f(q(a, .75))} | ${sum(a)} turns | - | ${f(pct(sum(S.map(r => r.classCostUsd[MODEL_ONLY])), totCost))}% | ${f(pct(sum(a), totTurns))}% |`); }
  out.push('', `Pooled: ${totCalls} calls, ${totTurns} turns, ${f2(totCost)} USD in the windows; tokens pooled (thousands): fresh ${f(sum(S.map(r => r.tokens.fresh)) / 1000)}, cache write ${f(sum(S.map(r => r.tokens.cacheWrite)) / 1000)}, cache read ${f(sum(S.map(r => r.tokens.cacheRead)) / 1000)}, output ${f(sum(S.map(r => r.tokens.out)) / 1000)}.`);
  if (key === 'playbook') {
    out.push('', 'Per playbook (median):', '', '| Playbook | n | e2e active min | turns | cost USD | spec runs |', '|---|---|---|---|---|---|');
    for (const p of [...new Set(S.map(r => r.playbook))]) { const s = S.filter(r => r.playbook === p); out.push(`| ${p} | ${s.length} | ${f(q(s.map(r => r.e2eActiveMin), .5))} | ${f(q(s.map(r => r.turns), .5))} | ${f2(q(s.map(r => r.costUsd), .5))} | ${f(q(s.map(r => r.execs), .5))} |`); }
  }
}

// with vs without
const A = D.playbookRuns, B = PLAIN, B3 = B.filter(substantive);
out.push('', '### With a playbook (a) against without one (b)', '');
out.push(`Sensitivity sets: (b3) is (b) with at least 3 spec runs and browser calls together and 3 calls outside dispatch: n = ${B3.length} of ${B.length}; (bAll) adds the sessions whose only e2e evidence is a node browser script or a .ps1 runner.`, '');
out.push('| Measure (median, per run or session) | (a) n=' + A.length + ' | (b) n=' + B.length + ' | (b3) n=' + B3.length + ' | (bAll) n=' + PLAIN_ALL.length + ' | (a) / (b) | rank-sum z, p (a vs b) |', '|---|---|---|---|---|---|---|');
for (const [n, g] of MEASURES) {
  const ma = q(A.map(g), .5), mb = q(B.map(g), .5), m3 = q(B3.map(g), .5); const t = mw(A.map(g), B.map(g));
  out.push(`| ${n.trim()} | ${f(ma)} | ${f(mb)} | ${f(m3)} | ${f(q(PLAIN_ALL.map(g), .5))} | ${mb ? f2(ma / mb) : '-'} | ${t ? f2(t.z) + ', ' + f2(t.p) : '-'} |`);
}
out.push('', 'Share of calls and of cost by class, pooled (points: (a) minus (b)):', '', '| Class | calls (a) | calls (b) | points | cost (a) | cost (b) | points |', '|---|---|---|---|---|---|---|');
{ const ca = sum(A.map(tot)), cb = sum(B.map(tot)), ka = sum(A.map(r => r.costUsd)), kb = sum(B.map(r => r.costUsd));
  for (const c of [...CLASSES, MODEL_ONLY]) {
    const xa = pct(sum(A.map(r => r.calls[c] || 0)), ca), xb = pct(sum(B.map(r => r.calls[c] || 0)), cb), ya = pct(sum(A.map(r => r.classCostUsd[c])), ka), yb = pct(sum(B.map(r => r.classCostUsd[c])), kb);
    out.push(`| ${c} | ${c === MODEL_ONLY ? '-' : f(xa) + '%'} | ${c === MODEL_ONLY ? '-' : f(xb) + '%'} | ${c === MODEL_ONLY ? '-' : f(xa - xb)} | ${f(ya)}% | ${f(yb)}% | ${f(ya - yb)} |`);
  } }
console.log(out.join('\n'));
