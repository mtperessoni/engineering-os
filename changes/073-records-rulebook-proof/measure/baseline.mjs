// Plan 073 slice 0: the baseline of the time map and the record waste, per playbook, from collect.mjs (read-only).
// Usage: node baseline.mjs --projects <Vault>/projects --project <id> --since <yyyy-mm-dd> --until <yyyy-mm-dd> [--json <file>]
// Prints one Markdown table per playbook: medians over all its runs. Runs whose main thread or any eos-* dispatch ran off
// their tier (R-AGT-03 fail) are included and their count is printed, because the model changes both speed and cost.
import fs from 'node:fs';
import { collect } from '../../../tools/eval/collect.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const out = collect({ projects: arg('projects'), project: arg('project'), since: arg('since'), until: arg('until') });
if (arg('json')) fs.writeFileSync(arg('json'), JSON.stringify(out.runs.map((r) => ({ run: r.run, playbook: r.playbook, status: r.status, kpi: r.kpi, cost: r.cost, time_map: r.time_map, record_waste: r.record_waste, tier: r.contract?.['R-AGT-03']?.v ?? null })), null, 1));

const med = (xs) => { const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const r1 = (x) => (x === null ? '—' : Math.round(x * 10) / 10);
const by = {};
for (const r of out.runs) (by[r.playbook ?? '?'] ??= []).push(r);
const CATS = ['tests', 'browser', 'product-read', 'product-edit', 'kit', 'knowledge', 'records', 'playbook-read', 'git', 'env', 'dispatch', 'text', 'shell-other', 'tracker', 'other'];
for (const [pb, runs] of Object.entries(by).sort()) {
  const tm = runs.filter((r) => r.time_map);
  const off = runs.filter((r) => r.contract?.['R-AGT-03']?.v === 'fail').length;
  console.log(`\n### ${pb}: ${runs.length} runs (${tm.length} with transcripts; ${off} off tier)\n`);
  console.log(`- wall minutes ${r1(med(runs.map((r) => r.kpi?.wall_min)))}; owner wait ${r1(med(runs.map((r) => r.kpi?.phase_min?.owner_wait)))}; usd ${r1(med(runs.map((r) => r.cost?.usd)))}; tokens ${r1(med(runs.map((r) => r.cost?.tokens)) / 1e6)}M`);
  console.log(`- active minutes: main ${r1(med(tm.map((r) => r.time_map.main.active)))}, subagents ${r1(med(tm.map((r) => r.time_map.agents?.active)))}; subagents per run ${r1(med(tm.map((r) => r.time_map.subagents?.n)))}`);
  const calls = (r) => ({ ...Object.fromEntries(Object.entries(r.time_map.calls.main)), ...Object.fromEntries(Object.entries(r.time_map.calls.agents).map(([k, v]) => [k, v + (r.time_map.calls.main[k] ?? 0)])) });
  const total = (r) => Object.values(calls(r)).reduce((n, v) => n + v, 0);
  console.log(`- tool calls per run ${r1(med(tm.map(total)))}; main thread ${r1(med(tm.map((r) => Object.values(r.time_map.calls.main).reduce((n, v) => n + v, 0))))}`);
  console.log(`- evidence IDs ${r1(med(runs.map((r) => r.record_waste.evidence_ids)))}, uncited share ${r1(med(runs.map((r) => r.record_waste.uncited_share)))}; process lines ${r1(med(runs.map((r) => r.record_waste.process_lines)))}, pairs written at once ${r1(med(runs.map((r) => r.record_waste.paired_at_once)))}\n`);
  console.log('| Category | main min | subagents min | calls (all) | share of calls |');
  console.log('|---|---|---|---|---|');
  for (const c of CATS) {
    const share = med(tm.map((r) => (total(r) ? (calls(r)[c] ?? 0) / total(r) : null)));
    console.log(`| ${c} | ${r1(med(tm.map((r) => r.time_map.main[c] ?? 0)))} | ${r1(med(tm.map((r) => r.time_map.agents?.[c] ?? 0)))} | ${r1(med(tm.map((r) => calls(r)[c] ?? 0)))} | ${share === null ? '—' : `${Math.round(share * 100)}%`} |`);
  }
}
