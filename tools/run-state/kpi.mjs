#!/usr/bin/env node
// kpi: one KPI row per run folder, from its state.yaml and ledger.jsonl only (plan 003 W1.3, §2 north-star table).
//   node kpi.mjs --runs <Vault>/projects [--out <file.jsonl>]   every run folder below (<project>/tickets/<subject>/runs/<run>), summary printed
//   node kpi.mjs --run <run>                               one row as JSON
// Tokens are not in the ledger; join them from the transcript usage (tools/baseline) by run folder when needed.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '../lib/yaml-subset.mjs';
import { expandLine } from './expand.mjs';

const HUMAN_GATES = /^(G2\.8|G1\.9|G1\.1|G3\.1|G4\.1|G4\.4|G5\.4|G3\.1|G-SLICE|G-VALIDATE|G-ASK)$/;

function ledger(run) {
  const f = path.join(run, 'ledger.jsonl');
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).flatMap(expandLine);
}

const minutes = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60000);

/** KPI row of one run folder. */
export function kpiRow(run) {
  const sf = path.join(run, 'state.yaml');
  const s = fs.existsSync(sf) ? parse(fs.readFileSync(sf, 'utf8')) : {};
  const es = ledger(run);
  const ts = es.map((e) => e.ts).filter((t) => !Number.isNaN(Date.parse(t))).sort();
  const answers = es.filter((e) => e.kind === 'answer');
  // An owner turn is one message: answers to the same sheet within the same minute come from one reply.
  const turns = new Set(answers.map((a) => `${a.sheet}|${String(a.ts).slice(0, 16)}`)).size;
  const gates = es.filter((e) => e.kind === 'gate');
  const firstWait = gates.find((g) => g.result === 'waiting' || HUMAN_GATES.test(g.id));
  const claims = { confirmed: 0, probable: 0, refuted: 0, unverified: 0 };
  for (const e of es) if (e.kind === 'evidence' && Object.hasOwn(claims, e.status)) claims[e.status]++;
  const decided = claims.confirmed + claims.probable;
  return {
    run: path.basename(run),
    playbook: s.playbook ?? null,
    subject: s.subject ?? null,
    status: s.status ?? null,
    route: s.route ?? null,
    wall_min: ts.length > 1 ? minutes(ts[0], ts.at(-1)) : 0,
    owner_turns: turns,
    first_human_gate_min: firstWait && ts.length ? minutes(ts[0], firstWait.ts) : null,
    // How the run stopped: at a human gate, on an exit that ended or blocked it (handoff, merged PR), or not at all.
    stop: firstWait ? 'gate' : ['done', 'partial', 'abandoned', 'blocked'].includes(s.status) ? 'exit' : 'none',
    gates_pass: gates.filter((g) => g.result === 'pass').length,
    gates_fail: gates.filter((g) => g.result === 'fail').length,
    claims,
    confirmed_share: decided ? Math.round((claims.confirmed / decided) * 100) / 100 : null,
    knowledge_hits: es.filter((e) => e.kind === 'evidence' && String(e.source ?? '').startsWith('knowledge/')).length,
    review_rounds: es.filter((e) => e.kind === 'review').length,
    side_effects: es.filter((e) => e.kind === 'side_effect').length,
    // Plan 056 D2: runs write no learning lines; a note candidate is due after a failed gate or a deviation.
    candidate_due: gates.some((g) => g.result === 'fail') || es.some((e) => e.deviation === true),
  };
}

const median = (xs) => { const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };

/** Medians and rates over rows. */
export function summarize(rows) {
  return {
    runs: rows.length,
    first_gate_reach: rows.length ? rows.filter((r) => r.first_human_gate_min !== null).length / rows.length : null,
    valid_stop_rate: rows.length ? rows.filter((r) => r.stop !== 'none').length / rows.length : null,
    median_wall_min: median(rows.map((r) => r.wall_min)),
    median_owner_turns: median(rows.map((r) => r.owner_turns)),
    median_confirmed_share: median(rows.map((r) => r.confirmed_share)),
    knowledge_hit_runs: rows.filter((r) => r.knowledge_hits > 0).length,
  };
}

function runFolders(root) {
  const out = [];
  const walk = (d, depth) => {
    if (fs.existsSync(path.join(d, 'state.yaml')) && fs.existsSync(path.join(d, 'ledger.jsonl'))) { out.push(d); return; }
    if (depth > 4) return; // <projects>/<project>/tickets/<subject>/runs/<run> is five levels down (plan 011)
    // A project folder (project.yaml or tickets/) is walked into its tickets/ only: eval cases and archives are not runs.
    if (fs.existsSync(path.join(d, 'project.yaml')) || fs.existsSync(path.join(d, 'tickets'))) {
      if (fs.existsSync(path.join(d, 'tickets'))) walk(path.join(d, 'tickets'), depth + 1);
      return;
    }
    for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) walk(path.join(d, e.name), depth + 1);
  };
  walk(root, 0);
  return out.sort();
}

function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  try {
    if (opt('--run')) { console.log(JSON.stringify(kpiRow(path.resolve(opt('--run'))), null, 2)); return 0; }
    if (!opt('--runs')) { console.error('usage: kpi.mjs --runs <dir> [--out <file.jsonl>] | --run <run>'); return 2; }
    const root = path.resolve(opt('--runs'));
    const rows = runFolders(root).map((d) => ({ ...kpiRow(d), run: path.relative(root, d).split(path.sep).join('/') }));
    if (opt('--out')) fs.writeFileSync(opt('--out'), rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
    const s = summarize(rows);
    const pct = (x) => (x === null ? 'n/a' : `${Math.round(x * 100)} %`);
    console.log(`${s.runs} run(s) · stopped at a gate or an exit ${pct(s.valid_stop_rate)} · first-gate reach ${pct(s.first_gate_reach)} · median wall ${s.median_wall_min ?? 'n/a'} min · median owner turns ${s.median_owner_turns ?? 'n/a'} · median confirmed share ${pct(s.median_confirmed_share)} · runs with a knowledge hit ${s.knowledge_hit_runs}`);
    for (const r of rows) console.log(`- ${r.run}: ${r.status} · ${r.wall_min} min · ${r.owner_turns} turn(s) · first gate ${r.first_human_gate_min ?? 'not reached'} · gates ${r.gates_pass}/${r.gates_fail} pass/fail`);
    return 0;
  } catch (e) { console.error(`kpi: ${e.message}`); return 2; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
