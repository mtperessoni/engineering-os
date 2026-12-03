import fs from 'fs';
const R = JSON.parse(fs.readFileSync('results.json', 'utf8'));
const MIN = 60000;
const med = a => { a = a.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y); if (!a.length) return null; const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const pct = (a, p) => { a = a.filter(x => x != null && !isNaN(x)).sort((x, y) => x - y); if (!a.length) return null; return a[Math.min(a.length - 1, Math.ceil(p * a.length) - 1)]; };
const f0 = x => x == null ? '-' : Math.round(x).toString();
const f1 = x => x == null ? '-' : (Math.round(x * 10) / 10).toString();
const pc = (a, b) => b ? Math.round(100 * a / b) + '%' : '-';
const short = d => d.replace('C:/Projects/eos-vault/projects/', '');

const withE2e = R.filter(r => r.e2eMin > 0.5 || r.execs.length).sort((a, b) => b.start - a.start);
const recent = withE2e.slice(0, 25);
const noE2e = R.filter(r => !(r.e2eMin > 0.5 || r.execs.length));

function stats(set) {
  const ex = set.flatMap(r => r.execs.map(e => ({ ...e, run: r })));
  const real = ex.filter(e => e.result !== 'unknown');
  const red = ex.filter(e => e.result === 'red'), green = ex.filter(e => /green/.test(e.result));
  // loop iterations: an exec preceded by a red exec of the same agent with an edit in between
  let iters = 0, redThenRerunNoEdit = 0, redLast = 0;
  for (const r of set) { const byAgent = {}; for (const e of r.execs) (byAgent[e.agent] ||= []).push(e);
    for (const list of Object.values(byAgent)) { list.sort((a, b) => a.ts - b.ts); for (let k = 0; k < list.length; k++) { const e = list[k];
      if (e.result !== 'red') continue; if (k + 1 >= list.length) { redLast++; continue; } if (e.editsAfter > 0) iters++; else redThenRerunNoEdit++; } } }
  const split = set.reduce((a, r) => { for (const [k, v] of Object.entries(r.split || {})) a[k] = (a[k] || 0) + v; return a; }, {});
  const agentE2e = split.pre + split.inside + split.gapAfterRed + split.gapAfterGreen + split.gapOther + split.post;
  const redInside = red.reduce((a, e) => a + (e.durS || 0), 0) / 60, greenInside = green.reduce((a, e) => a + (e.durS || 0), 0) / 60;
  const causes = {}; for (const e of red) causes[e.causeText || 'n/a'] = (causes[e.causeText || 'n/a'] || 0) + 1;
  const causeEdit = {}; for (const e of red) if (e.causeEdit) causeEdit[e.causeEdit] = (causeEdit[e.causeEdit] || 0) + 1;
  const tokRunIn = set.reduce((a, r) => a + r.tok.run.in, 0), tokE2eIn = set.reduce((a, r) => a + r.tok.e2e.in, 0);
  const tokRunOut = set.reduce((a, r) => a + r.tok.run.out, 0), tokE2eOut = set.reduce((a, r) => a + r.tok.e2e.out, 0);
  return {
    n: set.length,
    e2eMed: med(set.map(r => r.e2eMin)), e2eP75: pct(set.map(r => r.e2eMin), 0.75), e2eSum: set.reduce((a, r) => a + r.e2eMin, 0),
    actMed: med(set.map(r => r.activeMin)), actSum: set.reduce((a, r) => a + r.busyMin, 0), busyMed: med(set.map(r => r.busyMin)), wallMed: med(set.map(r => r.wallMin)),
    shareMed: med(set.map(r => r.busyMin > 1 ? Math.min(1, r.e2eMin / r.busyMin) : null)),
    runsMed: med(set.map(r => r.execs.length)), runsP75: pct(set.map(r => r.execs.length), 0.75), redMed: med(set.map(r => r.execs.filter(e => e.result === 'red').length)),
    execs: ex.length, red: red.length, green: green.length, unknown: ex.length - red.length - green.length,
    iters, redThenRerunNoEdit, redLast,
    discovery: ex.filter(e => e.discovery).length,
    durMedRed: med(red.map(e => e.durS)), durMedGreen: med(green.map(e => e.durS)), durMedAll: med(ex.map(e => e.durS)),
    redInside, greenInside,
    gapRedMed: med(ex.filter((e, i) => e.gapBeforeS != null).map(e => e.gapBeforeS)),
    split, agentE2e, causes, causeEdit,
    setupSum: set.reduce((a, r) => a + r.e2eSetupMin, 0), execSum: set.reduce((a, r) => a + r.e2eExecMin, 0),
    tokRunIn, tokE2eIn, tokRunOut, tokE2eOut,
    mcpRuns: set.filter(r => Object.keys(r.mcp).length).length, mcpCalls: set.reduce((a, r) => a + Object.values(r.mcp).reduce((x, y) => x + y, 0), 0),
    kinds: ex.reduce((a, e) => (a[e.kind] = (a[e.kind] || 0) + 1, a), {}),
    fastestGreenMed: med(set.map(r => { const g = r.execs.filter(e => /green/.test(e.result) && e.durS > 3).map(e => e.durS); return g.length ? Math.min(...g) : null; })),
  };
}
const A = stats(withE2e), B = stats(recent);
const byPb = {}; for (const r of withE2e) (byPb[r.playbook] ||= []).push(r);
const PB = Object.fromEntries(Object.entries(byPb).map(([k, v]) => [k, stats(v)]));

let md = [];
const L = s => md.push(s);
L('# E2e phase time audit (run records + transcripts)');
L('');
L(`Generated 2026-12-03 from ${R.length} run folders (feature-development, ticket-tester, bug-resolution, e2e-test-verify) under \`C:/Projects/eos-vault/projects/*/tickets/*/runs/\` and their Claude transcripts (main session + subagents). ${withE2e.length} runs had a browser/e2e phase; ${noE2e.length} had none (${noE2e.map(r => short(r.dir).replace(/\/tickets\//, ':')).join(', ')}).`);
L('');
L('Labels: **[M]** measured from timestamps/tool calls by the parser; **[E]** estimated or heuristic (classification by regex over tool output, or a proxy). Parser: `scratchpad/e2e/analyze.mjs`, aggregation: `scratchpad/e2e/report.mjs`, raw per-exec data: `scratchpad/e2e/results.json` (same folder as this report).');
L('');
L('## Method (short)');
L('');
L('- **Run window [M]**: from the `/playbook` invocation (or the first attributed subagent, or the first ledger line) to the last ledger line. **Active** = wall minus owner waits (ledger `gate waiting` -> next `answer`/gate); it overstates long runs left idle without a gate, so shares use **Busy** = union of transcript activity with idle gaps > 10 min removed. Shared sessions running several runs at once (bb2e3b65, f65fb8da, 2d843565) were split by run path / ticket key in tool inputs and subagent briefs.');
L('- **E2e phase [M]**: union of (a) the busy span (idle gaps > 10 min removed) of subagents whose description names e2e/tests/prove/repro/QA/browser, clipped to the run window, and (b) clusters (gap <= 10 min) of e2e activity elsewhere (spec runs, browser MCP calls, spec edits, server/login setup) that contain at least one spec run or MCP call. Parallel subagents are counted once in wall minutes; the time split below is in **agent-minutes** (summed across parallel transcripts).');
L('- **Spec execution [M, detection E]**: a Bash/PowerShell segment that starts `playwright test` (npx, rtk proxy, node cli.js, .bin), the kit `scripts/run.ps1|run.mjs`, a `*e2e*/run/pw*.ps1` wrapper, or `node|bash <script>` where the script was written in the same transcript with `chromium.launch` (playwright-core scripts). Heredoc bodies and echo strings are stripped; hook-blocked commands are dropped. Duration = tool_use -> tool_result (or -> task-notification for background runs).');
L('- **Red/green [E]**: Playwright summary (`N failed`/`N passed`) in the result or the next reads of its output file, else exit code / error text. Red includes intended reds (bug reproduction, red-before-fix).');
L('- **Spec-fix iteration [M, detection E]**: a red run followed, before the next run by the same agent, by an Edit/Write on a spec/page/support/browser-script file or an inline `sed -i`/`python -`/`cat >` edit inside the next run command.');
L('- **Red cause [E]**: regex over the first error line of the failure output; refined by what the next edit changed (locator calls vs waits vs data vs auth).');
L('');
L('## Headline aggregates');
L('');
const hdr = '| Metric | All runs with e2e | Most recent 25 |'; L(hdr); L('|---|---|---|');
const row = (k, a, b) => L(`| ${k} | ${a} | ${b} |`);
row('Runs', A.n, B.n);
row('E2e phase minutes, median / p75 [M]', `${f0(A.e2eMed)} / ${f0(A.e2eP75)}`, `${f0(B.e2eMed)} / ${f0(B.e2eP75)}`);
row('Run minutes, median: wall / wall minus owner waits / busy (agent activity, idle gaps > 10 min removed) [M]', `${f0(A.wallMed)} / ${f0(A.actMed)} / ${f0(A.busyMed)}`, `${f0(B.wallMed)} / ${f0(B.actMed)} / ${f0(B.busyMed)}`);
row('E2e share of busy run time, median per run [M]', pc(A.shareMed, 1), pc(B.shareMed, 1));
row('E2e share of all busy minutes (sum/sum) [M]', pc(A.e2eSum, A.actSum), pc(B.e2eSum, B.actSum));
row('Spec runs per run, median / p75 [M]', `${f1(A.runsMed)} / ${f0(A.runsP75)}`, `${f1(B.runsMed)} / ${f0(B.runsP75)}`);
row('Red runs per run, median [E]', f1(A.redMed), f1(B.redMed));
row('All spec runs: total / red / green / unknown [E]', `${A.execs} / ${A.red} / ${A.green} / ${A.unknown}`, `${B.execs} / ${B.red} / ${B.green} / ${B.unknown}`);
row('Red share of spec runs [E]', pc(A.red, A.execs), pc(B.red, B.execs));
row('Red -> spec edit -> rerun (spec-fix iterations) [E]', `${A.iters} (${pc(A.iters, A.red)} of reds)`, `${B.iters} (${pc(B.iters, B.red)} of reds)`);
row('Red -> rerun with no spec edit (env/app change, repeat-each, retry) [E]', A.redThenRerunNoEdit, B.redThenRerunNoEdit);
row('Red as the agent\'s last run (intended red / gave up) [E]', A.redLast, B.redLast);
row('Runs of throwaway discovery/probe/debug specs [E]', `${A.discovery} (${pc(A.discovery, A.execs)})`, `${B.discovery} (${pc(B.discovery, B.execs)})`);
row('Spec run duration, median all / red / green, s [M]', `${f0(A.durMedAll)} / ${f0(A.durMedRed)} / ${f0(A.durMedGreen)}`, `${f0(B.durMedAll)} / ${f0(B.durMedRed)} / ${f0(B.durMedGreen)}`);
row('Minutes inside red runs vs green runs [M]', `${f0(A.redInside)} vs ${f0(A.greenInside)}`, `${f0(B.redInside)} vs ${f0(B.greenInside)}`);
row('Gap between consecutive runs, median s [M]', f0(A.gapRedMed), f0(B.gapRedMed));
row('Fastest green run per run, median s (fixed launch+login+nav overhead proxy) [E]', f0(A.fastestGreenMed), f0(B.fastestGreenMed));
row('Token input (incl. cache) in e2e phase / run [M]', `${(A.tokE2eIn / 1e6).toFixed(0)}M / ${(A.tokRunIn / 1e6).toFixed(0)}M (${pc(A.tokE2eIn, A.tokRunIn)})`, `${(B.tokE2eIn / 1e6).toFixed(0)}M / ${(B.tokRunIn / 1e6).toFixed(0)}M (${pc(B.tokE2eIn, B.tokRunIn)})`);
row('Output tokens in e2e phase / run [M]', `${(A.tokE2eOut / 1e6).toFixed(2)}M / ${(A.tokRunOut / 1e6).toFixed(2)}M (${pc(A.tokE2eOut, A.tokRunOut)})`, `${(B.tokE2eOut / 1e6).toFixed(2)}M / ${(B.tokRunOut / 1e6).toFixed(2)}M (${pc(B.tokE2eOut, B.tokRunOut)})`);
row('Runs using Playwright MCP inside the run / calls [M]', `${A.mcpRuns} / ${A.mcpCalls}`, `${B.mcpRuns} / ${B.mcpCalls}`);
row('Execution kinds [M]', JSON.stringify(A.kinds), JSON.stringify(B.kinds));
L('');
L('## Where e2e agent-time goes (agent-minutes, summed across parallel transcripts) [M]');
L('');
L('| Bucket | All | Recent 25 | Meaning |'); L('|---|---|---|---|');
const sp = (S, k) => `${f0(S.split[k] / MIN)} (${pc(S.split[k], S.agentE2e)})`;
L(`| Before the first spec run | ${sp(A, 'pre')} | ${sp(B, 'pre')} | reading brief/code, setup (server, build, login, env checks), writing the first spec; whole span of e2e agents that never ran a spec |`);
L(`| Inside spec runs | ${sp(A, 'inside')} | ${sp(B, 'inside')} | wall time of the Playwright/script process |`);
L(`| Gaps after a red run | ${sp(A, 'gapAfterRed')} | ${sp(B, 'gapAfterRed')} | reading failure output, editing, thinking, until the next run |`);
L(`| Gaps after a green run | ${sp(A, 'gapAfterGreen')} | ${sp(B, 'gapAfterGreen')} | next flow / next spec written, evidence copied |`);
L(`| Gaps after unknown-result runs | ${sp(A, 'gapOther')} | ${sp(B, 'gapOther')} | |`);
L(`| After the last spec run | ${sp(A, 'post')} | ${sp(B, 'post')} | evidence files, ledger lines, report/hand-back |`);
L(`| Total | ${f0(A.agentE2e / MIN)} | ${f0(B.agentE2e / MIN)} | |`);
L('');
L(`Setup commands (server start, build, npm install, env-check, login/auth scripts, port polling) took ${f0(A.setupSum)} wall-minutes inside e2e phases across all runs (${pc(A.setupSum, A.e2eSum)} of e2e wall) [M; detection E]. Wall-minutes inside spec runs: ${f0(A.execSum)} (${pc(A.execSum, A.e2eSum)} of e2e wall) [M].`);
L('');
for (const [title, set] of [['All runs with e2e', withE2e], ['Most recent 25', recent]]) {
  const tool = {}, prep = {};
  for (const r of set) { for (const [k, v] of Object.entries(r.cat || {})) if (!k.startsWith('model')) tool[k] = (tool[k] || 0) + v; for (const [k, v] of Object.entries(r.catPrep || {})) prep[k] = (prep[k] || 0) + v; }
  const keys = [...new Set([...Object.keys(tool), ...Object.keys(prep)])];
  const tot = keys.reduce((a, k) => a + (tool[k] || 0) + (prep[k] || 0), 0);
  L(`### By activity, ${title} (agent-minutes) [M; category by regex E]`);
  L('');
  L('Tool = time the tool call itself ran. Model = model time (thinking, generating the call\'s input such as a spec body or an evidence file) between the previous tool result and this call, charged to this call\'s category.');
  L('');
  L('| Activity | Tool | Model | Total | Share |'); L('|---|---|---|---|---|');
  for (const k of keys.sort((a, b) => ((tool[b] || 0) + (prep[b] || 0)) - ((tool[a] || 0) + (prep[a] || 0)))) { const t = (tool[k] || 0) + (prep[k] || 0); if (t / MIN < 1) continue; L(`| ${k === 'other shell' ? 'other shell (mostly parsing run output, git reads, node_modules junctions, API probes)' : k} | ${f0((tool[k] || 0) / MIN)} | ${f0((prep[k] || 0) / MIN)} | ${f0(t / MIN)} | ${pc(t, tot)} |`); }
  L(`| Total | | | ${f0(tot / MIN)} | |`);
  L('');
}
L('## Red causes [E]');
L('');
L('From the first error line of each red run:');
L('');
L('| Cause | All | Recent 25 |'); L('|---|---|---|');
for (const [k, v] of Object.entries(A.causes).sort((a, b) => b[1] - a[1])) L(`| ${k} | ${v} | ${B.causes[k] || 0} |`);
L('');
L('From the edit that followed the red run (only where an edit followed and its diff was readable):');
L('');
L('| Next edit changed mostly | All | Recent 25 |'); L('|---|---|---|');
for (const [k, v] of Object.entries(A.causeEdit).sort((a, b) => b[1] - a[1])) L(`| ${k} | ${v} | ${B.causeEdit[k] || 0} |`);
L('');
L('## By playbook');
L('');
L('| Playbook | Runs | E2e min median / p75 | E2e share median | Spec runs median | Red median | Red share | Spec-fix iterations | Discovery runs | Inside runs / gaps after red (agent-min) |'); L('|---|---|---|---|---|---|---|---|---|---|');
for (const [k, S] of Object.entries(PB)) L(`| ${k} | ${S.n} | ${f0(S.e2eMed)} / ${f0(S.e2eP75)} | ${pc(S.shareMed, 1)} | ${f1(S.runsMed)} | ${f1(S.redMed)} | ${pc(S.red, S.execs)} | ${S.iters} | ${S.discovery} | ${f0(S.split.inside / MIN)} / ${f0(S.split.gapAfterRed / MIN)} |`);
L('');
L('## Per run');
L('');
L('Times in minutes unless noted. Wall = invocation to last ledger line; Active = wall minus owner waits (ledger gates); Busy = minutes with agent activity in any transcript of the run (idle gaps > 10 min removed), the denominator for E2e %. Iter = red -> edit -> rerun. Disc = discovery/probe/debug spec runs. In/Red-gap = agent-minutes inside runs / in gaps after red runs. Tok = e2e share of input tokens. FD-ledger = feature-development `tests` step span from the ledger (where the ledger has one).');
L('');
L('| Started (UTC) | Run (evidence path) | Wall | Active | Busy | E2e | E2e % of busy | Runs | Red | Green | Iter | Disc | Med run s | In / Red-gap | Setup | MCP | Tok | FD-ledger | Shared session |');
L('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of withE2e) {
  const red = r.execs.filter(e => e.result === 'red').length, green = r.execs.filter(e => /green/.test(e.result)).length;
  let it = 0; const byA = {}; for (const e of r.execs) (byA[e.agent] ||= []).push(e); for (const l of Object.values(byA)) { l.sort((a, b) => a.ts - b.ts); for (let k = 0; k + 1 < l.length; k++) if (l[k].result === 'red' && l[k].editsAfter > 0) it++; }
  const mcp = Object.values(r.mcp).reduce((a, b) => a + b, 0);
  L(`| ${new Date(r.start).toISOString().slice(0, 16).replace('T', ' ')} | \`${short(r.dir)}\` | ${f0(r.wallMin)} | ${f0(r.activeMin)} | ${f0(r.busyMin)} | ${f0(r.e2eMin)} | ${r.busyMin > 1 ? pc(Math.min(r.e2eMin, r.busyMin), r.busyMin) : '-'} | ${r.execs.length} | ${red} | ${green} | ${it} | ${r.execs.filter(e => e.discovery).length} | ${f0(med(r.execs.map(e => e.durS)))} | ${f0((r.split?.inside || 0) / MIN)} / ${f0((r.split?.gapAfterRed || 0) / MIN)} | ${f1(r.e2eSetupMin)} | ${mcp || ''} | ${pc(r.tok.e2e.in, r.tok.run.in)} | ${r.ledgerTestsMin != null && r.playbook === 'feature-development' ? f0(r.ledgerTestsMin) : ''} | ${r.shared.length ? 'yes' : ''} |`);
}
L('');
fs.writeFileSync('report-body.md', md.join('\n'));
fs.writeFileSync('agg.json', JSON.stringify({ A, B, PB }, null, 1));
console.log(JSON.stringify({ A: { ...A, causes: undefined, causeEdit: undefined, split: Object.fromEntries(Object.entries(A.split).map(([k, v]) => [k, k.startsWith('n') ? v : Math.round(v / MIN)])) }, Bsplit: Object.fromEntries(Object.entries(B.split).map(([k, v]) => [k, k.startsWith('n') ? v : Math.round(v / MIN)])) }, null, 0));
console.log(A.causes, A.causeEdit);
