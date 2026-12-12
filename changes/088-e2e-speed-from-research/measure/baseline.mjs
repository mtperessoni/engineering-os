// Plan 088 S1: the baseline tables, recomputed from the committed baseline-runs.json (written by export-runs.mjs). Prints markdown.
// Usage: node baseline.mjs [baseline-runs.json]
import fs from 'fs';
const D = JSON.parse(fs.readFileSync(process.argv[2] || 'baseline-runs.json', 'utf8'));
const MODEL = 'model (thinking/generating)';
const sorted = a => a.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y);
const q = (a, p) => { a = sorted(a); if (!a.length) return null; const i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
const f = x => x == null ? '-' : (Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString();
const sum = a => a.reduce((s, x) => s + (x || 0), 0);
const pct = (a, b) => b ? 100 * a / b : null;
const med = (s, g) => q(s.map(g), .5);
const row = (name, s, g) => { const a = s.map(g); return `| ${name} | ${sorted(a).length} | ${f(q(a, .5))} | ${f(q(a, .25))}-${f(q(a, .75))} |`; };

const all = D.runs.filter(r => r.e2eMin > 0.5 || r.execs);
// cohorts: A every run read; B started after plan 071's last browser-tool commit (c54623c, 2026-12-07T15:09Z) and before plan 084's slices B and C (0a0021c, 2026-12-11T19:30Z); C is B without runs that shared a session
const inB = r => r.start >= '2026-12-07T15:10:00Z' && r.start <= '2026-12-11T19:30:00Z';
const A = all, B = all.filter(inB), C = B.filter(r => !r.sharedSession);
const out = [];
out.push(`Runs read: ${D.runs.length}; with an e2e phase (cohort A): ${A.length} (${['bug-resolution', 'feature-development', 'ticket-tester'].map(p => `${p} ${A.filter(r => r.playbook === p).length}`).join(', ')}). Cohort B (started after plan 071's last browser-tool commit and before plan 084's slices B and C): ${B.length}. Cohort C (B without runs that shared a session): ${C.length}. Runs that shared a session: ${A.filter(r => r.sharedSession).length} of ${A.length}.`);
out.push('');
out.push('| Measure, per run (cohort A) | n | median | IQR |');
out.push('|---|---|---|---|');
out.push(row('E2e phase, minutes', A, r => r.e2eMin));
out.push(row('E2e share of busy time, %', A, r => pct(r.e2eMin, r.busyMin)));
out.push(row('Spec executions', A, r => r.execs));
out.push(row('Red executions', A, r => r.reds));
out.push(row('Minutes before the first spec run', A, r => r.preFirstRunMin));
out.push(row('  as a share of the e2e window, %', A, r => pct(r.preFirstRunMin, r.e2eMin)));
out.push(row('Minutes inside spec processes', A, r => r.insideSpecMin));
out.push(row('Gaps after a red, minutes', A, r => r.gapAfterRedMin));
out.push(row('Turns (assistant messages) in the e2e window', A, r => r.turns));
out.push(row('Browser tool calls in the e2e window', A, r => r.browserCalls));
out.push(row('Snapshot calls', A, r => r.snapCalls));
out.push(row('Reads of snapshot files', A, r => r.snapReads));
out.push(row('Input tokens in the e2e window, thousands', A, r => r.e2eInK));
out.push(row('Output tokens in the e2e window, thousands', A, r => r.e2eOutK));
out.push(row('Model seconds per turn (model minutes of the run x 60 / turns)', A.filter(r => r.turns), r => (r.catMin[MODEL] || 0) * 60 / r.turns));
out.push('');
const red = A.flatMap(r => r.redDurS), green = A.flatMap(r => r.greenDurS);
const ex = sum(A.map(r => r.execs)), reds = sum(A.map(r => r.reds));
out.push(`Execution duration, median: red ${f(q(red, .5))} s (n ${red.length}), green ${f(q(green, .5))} s (n ${green.length}).`);
out.push(`Runs that made a browser tool call in the e2e window: ${A.filter(r => r.browserCalls > 0).length} of ${A.length}.`);
out.push(`Discovery or probe specs: ${sum(A.map(r => r.discovery))} of ${ex} executions (${f(pct(sum(A.map(r => r.discovery)), ex))}%).`);
out.push(`Red executions: ${reds} of ${ex} (${f(pct(reds, ex))}%); reds followed by an edit before the next run: ${sum(A.map(r => r.redsThenEdit))} of ${reds}.`);
const tot2e = sum(A.map(r => r.e2eMin));
out.push(`Pooled shares of the e2e window (the way plan 071 reported them): before the first spec run ${f(pct(sum(A.map(r => r.preFirstRunMin)), tot2e))}%, inside spec processes ${f(pct(sum(A.map(r => r.insideSpecMin)), tot2e))}%, gaps after a red ${f(pct(sum(A.map(r => r.gapAfterRedMin)), tot2e))}%.`);
{
  const tot = {}; for (const r of A) for (const [k, v] of Object.entries(r.redCauses || {})) tot[k] = (tot[k] || 0) + v;
  const lines = Object.entries(tot).sort((x, y) => y[1] - x[1]).map(([k, v]) => `| ${k} | ${v} | ${f(pct(v, reds))}% |`);
  out.push('');
  out.push('Reds by the first error line (heuristic classifier; plan 071 measured about 60% agreement with a hand check; intended reds are included):');
  out.push('');
  out.push(['| Cause | reds | share |', '|---|---|---|', ...lines].join('\n'));
  const lli = r => Object.entries(r.redCauses || {}).filter(([k]) => /^(locator|login|timing)/.test(k)).reduce((s, [, v]) => s + v, 0);
  out.push('');
  out.push(`Reds on a locator, login or timing cause per run (plan 071's measure, about 3 before, target 1 or less): median ${f(med(A, lli))}, IQR ${f(q(A.map(lli), .25))}-${f(q(A.map(lli), .75))}, mean ${f(sum(A.map(lli)) / A.length)} (plan 071's 'about 3' is a mean: 179 such reds over 64 runs).`);
}
out.push('');
out.push('By playbook (median, cohort A):');
out.push('');
out.push('| Playbook | n | e2e min | executions | turns | snapshot calls | min before first run |');
out.push('|---|---|---|---|---|---|---|');
for (const p of ['bug-resolution', 'feature-development', 'ticket-tester']) {
  const s = A.filter(r => r.playbook === p); if (!s.length) continue;
  out.push(`| ${p} | ${s.length} | ${f(med(s, r => r.e2eMin))} | ${f(med(s, r => r.execs))} | ${f(med(s, r => r.turns))} | ${f(med(s, r => r.snapCalls))} | ${f(med(s, r => r.preFirstRunMin))} |`);
}
out.push('');
out.push('Sensitivity: the same medians in each cohort.');
out.push('');
out.push(`| Median | A (n=${A.length}) | B (n=${B.length}) | C (n=${C.length}) |`);
out.push('|---|---|---|---|');
const sens = [['E2e minutes', r => r.e2eMin], ['Spec executions', r => r.execs], ['Red executions', r => r.reds], ['Turns', r => r.turns], ['Minutes before the first run', r => r.preFirstRunMin], ['Snapshot calls', r => r.snapCalls]];
for (const [n, g] of sens) out.push(`| ${n} | ${f(med(A, g))} | ${f(med(B, g))} | ${f(med(C, g))} |`);
{
  const share = s => pct(sum(s.map(r => r.catMin[MODEL] || 0)), sum(s.map(r => sum(Object.values(r.catMin)))));
  out.push(`| Model share of the e2e agent-time, % (pooled) | ${f(share(A))} | ${f(share(B))} | ${f(share(C))} |`);
}
{
  const tot = {}; let all2 = 0;
  for (const r of A) for (const [k, v] of Object.entries(r.catMin)) { tot[k] = (tot[k] || 0) + v; all2 += v; }
  const lines = Object.entries(tot).sort((a, b) => b[1] - a[1]).filter(([, v]) => v / all2 >= 0.005).map(([k, v]) => `| ${k} | ${f(v)} | ${f(100 * v / all2)}% |`);
  out.push('\nWhere the e2e agent-time goes (cohort A summed; categories under 0.5% left out):\n\n| Category | minutes | share |\n|---|---|---|\n' + lines.join('\n'));
  const setup = ['waiting/polling', 'setup: login/env/port checks', 'setup: server/build/install'].reduce((s, k) => s + (tot[k] || 0), 0);
  out.push(`\nWaiting, polling, login, env, port, server and build together: ${f(100 * setup / all2)}%.`);
}
console.log(out.join('\n'));
