// Plan 086 S1: the baseline table from results.json (analyze.mjs). Prints markdown. Usage: node baseline.mjs [results.json] (results.json comes from analyze.mjs and is not kept: it holds client command text)
import fs from 'fs';
const R = JSON.parse(fs.readFileSync(process.argv[2] || 'results.json', 'utf8'));
const MIN = 60000;
const sorted = a => a.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y);
const q = (a, p) => { a = sorted(a); if (!a.length) return null; const i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
const f = x => x == null ? '-' : (Math.abs(x) >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString();
const row = (name, a) => `| ${name} | ${sorted(a).length} | ${f(q(a, .5))} | ${f(q(a, .25))}-${f(q(a, .75))} |`;

const withE2e = R.filter(r => r.e2eMin > 0.5 || r.execs.length);
const share = (a, b) => b ? a / b : null;
const pb = r => r.playbook;
const execDur = (r, res) => r.execs.filter(e => e.durS != null && (res === 'red' ? e.result === 'red' : /green/.test(e.result))).map(e => e.durS);

const out = [];
out.push(`Runs read: ${R.length}; with an e2e phase: ${withE2e.length} (${['bug-resolution', 'feature-development', 'ticket-tester'].map(p => `${p} ${withE2e.filter(r => pb(r) === p).length}`).join(', ')}).`);
out.push('');
out.push('| Measure (per run with an e2e phase) | n | median | IQR |');
out.push('|---|---|---|---|');
out.push(row('E2e phase, minutes', withE2e.map(r => r.e2eMin)));
out.push(row('E2e share of busy time, %', withE2e.map(r => share(r.e2eMin, r.busyMin) * 100)));
out.push(row('Spec executions', withE2e.map(r => r.execs.length)));
out.push(row('Red executions', withE2e.map(r => r.execs.filter(e => e.result === 'red').length)));
out.push(row('Minutes before the first spec run (inside the e2e window)', withE2e.map(r => r.split.pre / MIN)));
out.push(row('  as a share of the e2e window, %', withE2e.map(r => share(r.split.pre, r.e2eMin * MIN) * 100)));
out.push(row('Minutes inside spec processes', withE2e.map(r => r.split.inside / MIN)));
out.push(row('Gaps after a red, minutes', withE2e.map(r => r.split.gapAfterRed / MIN)));
out.push(row('Turns (assistant messages) in the e2e window', withE2e.map(r => r.turns)));
out.push(row('Browser tool calls', withE2e.map(r => r.mcpTotal)));
out.push(row('Snapshot calls', withE2e.map(r => r.snapCalls)));
out.push(row('Reads of snapshot files', withE2e.map(r => r.snapReads)));
out.push(row('Input tokens in the e2e window, thousands', withE2e.map(r => r.tok.e2e.in / 1000)));
out.push(row('Output tokens in the e2e window, thousands', withE2e.map(r => r.tok.e2e.out / 1000)));
out.push('');
const allRed = withE2e.flatMap(r => execDur(r, 'red')), allGreen = withE2e.flatMap(r => execDur(r, 'green'));
out.push(`Execution duration, median: red ${f(q(allRed, .5))} s (n ${allRed.length}), green ${f(q(allGreen, .5))} s (n ${allGreen.length}).`);
const used = withE2e.filter(r => (r.mcpTotal || 0) > 0);
out.push(`Runs that reached a screen through the browser tool: ${used.length} of ${withE2e.length}.`);
const ex = withE2e.flatMap(r => r.execs);
out.push(`Discovery or probe specs: ${ex.filter(e => e.discovery).length} of ${ex.length} executions (${f(100 * ex.filter(e => e.discovery).length / Math.max(1, ex.length))}%).`);
const reds = ex.filter(e => e.result === 'red').length;
out.push(`Reds followed by an edit before the next run: see results.json (editsAfter); counted here: ${ex.filter(e => e.result === 'red' && e.editsAfter > 0).length} of ${reds}.`);
out.push('');
out.push('By playbook (median):');
out.push('');
out.push('| Playbook | n | e2e min | executions | turns | snapshot calls | min before first run |');
out.push('|---|---|---|---|---|---|---|');
for (const p of ['bug-resolution', 'feature-development', 'ticket-tester']) {
  const s = withE2e.filter(r => pb(r) === p); if (!s.length) continue;
  out.push(`| ${p} | ${s.length} | ${f(q(s.map(r => r.e2eMin), .5))} | ${f(q(s.map(r => r.execs.length), .5))} | ${f(q(s.map(r => r.turns), .5))} | ${f(q(s.map(r => r.snapCalls), .5))} | ${f(q(s.map(r => r.split.pre / MIN), .5))} |`);
}
console.log(out.join('\n'));

// where the e2e agent-time goes: sum of each category over the runs, as a share of the categorised time
{
  const tot = {}; let all = 0;
  for (const r of withE2e) for (const [k, v] of Object.entries(r.cat || {})) { tot[k] = (tot[k] || 0) + v; all += v; }
  const lines = Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${f(v / MIN)} | ${f(100 * v / all)}% |`);
  console.log('\nWhere the e2e agent-time goes (all runs summed):\n\n| Category | minutes | share |\n|---|---|---|\n' + lines.join('\n'));
  const mt = withE2e.map(r => r.turns ? (r.e2eMin * MIN) / r.turns / 1000 : null);
  console.log(`\nSeconds per turn inside the e2e window, median: ${f(q(mt, .5))} (IQR ${f(q(mt, .25))}-${f(q(mt, .75))}).`);
}
