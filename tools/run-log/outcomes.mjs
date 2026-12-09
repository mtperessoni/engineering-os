#!/usr/bin/env node
// outcomes: the team outcome metrics of plan 070 D12, per project, from the run folders and digests already recorded
// (state.yaml, ledger.jsonl, the run-log digests of the run's sessions). Read-only, no dependencies beyond Core's readers.
//   node outcomes.mjs --projects <Vault>/projects --project <id> [--since YYYY-MM-DD] [--until YYYY-MM-DD]
//                     (an in-repo project: --artifacts <the `artifacts:` line of which-lite> in place of --projects)
//                     [--actor <email>] [--repair bug-resolution,...] [--json]
// The default view is the project's. `--actor` narrows it to that developer's own runs (a developer looks at their own
// detail); no output ranks or lists developers, and no metric is a line count or a token count.
// Metrics, over the project's closed runs (done, partial, abandoned); a running run is counted apart:
//   first-pass acceptance  done, and no gate failed
//   rework                 a gate failed and the same gate came again later in the run
//   failure after merge    over done runs that shipped (a push, PR or merge side_effect line): a later run of a repair
//                          playbook names the same subject (a proxy: the ledger records no merge itself)
//   approval per gate      per gate id, runs whose first pass-or-fail line was `pass`, over runs that decided it
//   cost per run           median and mean list-price dollars over the runs whose digests price completely
//   escaped defects        over done runs (plan 077 M3): a later run of the same playbook whose `previous:` is the run (feature-development
//                          and bug-resolution only), a later ticket-tester run on its subject whose verdict is FAIL (counted on the
//                          newest feature-development or bug-resolution run done before it; a BLOCKED verdict is reported apart), and each acceptance item whose last manual-check answer is not A;
//                          per done run = defects / done runs
// Exit 0 done, 2 usage error.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '../lib/yaml-subset.mjs';
import { readLedger } from '../run-state/ledger.mjs';
import { CLOSED } from '../run-state/layout.mjs';
import { parseDigest, digestCost } from '../eval/collect.mjs';

/** Playbooks whose later run on a delivered subject stands for a failure after merge. */
export const REPAIR = ['bug-resolution'];
// A run shipped when it recorded a push, a pull request or a merge (a side_effect line, the actions of checks.mjs
// HYPER_OUTWARD plus merge); a PR comment or update is not shipping. Failure after merge counts only those runs.
const SHIP = /^(push|(create-|open-)?pr(-?(create|ready|draft))?|merge)$/;
const shipAction = (a) => SHIP.test(String(a ?? '').toLowerCase().replace(/_/g, '-'));

const ms = (t) => Date.parse(t);
const round4 = (x) => Math.round(x * 10000) / 10000;
const rate = (n, of) => ({ n, of, rate: of ? round4(n / of) : null });
const median = (xs) => { const v = [...xs].sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };

const REPAIR_OF = ['feature-development', 'bug-resolution']; // the runs a ticket-tester verdict grades
const FAILING = /^FAIL\b/; // a verdict that found a defect; BLOCKED means the tester could not run, which says nothing of the change
const TESTER_VERDICT = /^(FAIL|BLOCKED)\b/;
const nameOf = (r) => String(r.run ?? '').split('/').at(-1);

/** Plan 077 (M3): the escaped defects of the done runs of one project: { defects: [{ run, kind: rerun | tester | manual, ref }],
 *  blocked: the ticket-tester verdicts BLOCKED on a done run, reported apart }. A rerun counts only for the playbooks a tester
 *  grades (a pr-review or ticket-tester rerun is the same work again, not a defect). */
function escapes(all, done) {
  const out = []; let blocked = 0;
  for (const r of done) {
    for (const o of all) if (REPAIR_OF.includes(r.playbook) && o !== r && o.playbook === r.playbook && o.subject === r.subject && o.previous && o.previous === nameOf(r)) out.push({ run: r.run, kind: 'rerun', ref: nameOf(o) });
    for (const ac of r.manual_other ?? []) out.push({ run: r.run, kind: 'manual', ref: ac });
  }
  for (const t of all.filter((o) => o.playbook === 'ticket-tester' && TESTER_VERDICT.test(String(o.verdict ?? '').trim().toUpperCase()))) {
    const graded = done.filter((r) => REPAIR_OF.includes(r.playbook) && r.subject === t.subject && ms(r.started) < ms(t.started)).sort((a, b) => ms(a.started) - ms(b.started)).at(-1);
    if (!graded) continue;
    if (FAILING.test(String(t.verdict).trim().toUpperCase())) out.push({ run: graded.run, kind: 'tester', ref: nameOf(t) });
    else blocked++;
  }
  return { defects: out, blocked };
}

/** The outcome metrics of a set of runs, one entry per project (sorted by name). A run: { project, subject, run, playbook,
 *  status, started, ended, actor, gates: [{ id, result }] in ledger order, cost_usd: number | null }. A failure after merge is
 *  judged over the whole project's runs, then `actor` narrows what is counted. Pure. */
export function outcomes(runs, { actor = null, repair = REPAIR } = {}) {
  const byProject = new Map();
  for (const r of runs) { if (!byProject.has(r.project)) byProject.set(r.project, []); byProject.get(r.project).push(r); }
  const out = [];
  for (const [project, all] of [...byProject].sort((a, b) => a[0].localeCompare(b[0]))) {
    const mine = actor ? all.filter((r) => r.actor === actor) : all;
    if (!mine.length) continue;
    const closed = mine.filter((r) => CLOSED.includes(r.status));
    const failed = (r) => r.gates.some((x) => x.result === 'fail');
    const reworked = (r) => r.gates.some((x, i) => x.result === 'fail' && r.gates.slice(i + 1).some((y) => y.id === x.id));
    const lateRepair = (r) => all.some((o) => o !== r && o.subject === r.subject && repair.includes(o.playbook) && ms(o.started) > ms(r.ended ?? r.started));
    const done = closed.filter((r) => r.status === 'done');
    const shipped = done.filter((r) => r.shipped !== false); // a run without the field (older callers) counts as shipped
    const gateIds = [...new Set(closed.flatMap((r) => r.gates.map((x) => x.id)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const approval = {};
    for (const id of gateIds) {
      const decided = closed.map((r) => r.gates.find((x) => x.id === id && (x.result === 'pass' || x.result === 'fail'))).filter(Boolean);
      if (decided.length) approval[id] = rate(decided.filter((x) => x.result === 'pass').length, decided.length);
    }
    const { defects: esc, blocked } = escapes(all, done);
    const priced = closed.map((r) => r.cost_usd).filter((x) => typeof x === 'number');
    out.push({
      project, runs: mine.length, closed: closed.length, open: mine.length - closed.length,
      first_pass: rate(closed.filter((r) => r.status === 'done' && !failed(r)).length, closed.length),
      rework: rate(closed.filter(reworked).length, closed.length),
      after_merge: rate(shipped.filter(lateRepair).length, shipped.length),
      approval,
      escaped: {
        defects: esc.length, runs: new Set(esc.map((e) => e.run)).size, of: done.length, per_run: done.length ? round4(esc.length / done.length) : null,
        by: { rerun: esc.filter((e) => e.kind === 'rerun').length, tester: esc.filter((e) => e.kind === 'tester').length, manual: esc.filter((e) => e.kind === 'manual').length },
        blocked,
        detail: esc,
      },
      cost: { median: priced.length ? round4(median(priced)) : null, mean: priced.length ? round4(priced.reduce((n, x) => n + x, 0) / priced.length) : null, priced: priced.length, of: closed.length },
    });
  }
  return out;
}

const pct = (r) => `${r.rate === null ? 'n/a' : `${Math.round(r.rate * 100)}%`} (${r.n}/${r.of})`;
const usd = (x) => `$${x.toFixed(2)}`;

/** The metrics as text: one block per project. */
export function formatOutcomes(list) {
  return list.map((p) => {
    const gates = Object.entries(p.approval).map(([id, r]) => `${id} ${pct(r)}`).join(', ') || 'n/a';
    return [
      `${p.project}: ${p.runs} runs (${p.closed} closed, ${p.open} open)`,
      `  first-pass acceptance: ${pct(p.first_pass)}`,
      `  rework: ${pct(p.rework)}`,
      `  failure after merge: ${pct(p.after_merge)}`,
      `  approval per gate: ${gates}`,
      `  escaped defects per done run: ${p.escaped.per_run === null ? 'n/a' : p.escaped.per_run.toFixed(2)} (${p.escaped.defects} defects in ${p.escaped.runs} of ${p.escaped.of} done runs; rerun ${p.escaped.by.rerun}, tester ${p.escaped.by.tester}, manual ${p.escaped.by.manual}${p.escaped.blocked ? `; ${p.escaped.blocked} tester verdict${p.escaped.blocked === 1 ? '' : 's'} BLOCKED, not counted` : ''})`,
      `  cost per run: ${p.cost.median === null ? 'n/a' : `median ${usd(p.cost.median)}, mean ${usd(p.cost.mean)}`} (${p.cost.priced} of ${p.cost.of} priced)`,
    ].join('\n');
  }).join('\n');
}

// --- run folders -------------------------------------------------------------------------------------------------

const dirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(); } catch { return []; } };

/** session id -> digest, over every subject's logs/ of the one project. */
function digestsOf(tickets) {
  const idx = new Map();
  for (const s of dirs(tickets)) {
    const logs = path.join(tickets, s, 'logs');
    let files; try { files = fs.readdirSync(logs); } catch { continue; }
    for (const f of files) {
      if (!f.endsWith('.yaml') || f === 'notes.yaml') continue;
      try { const d = parseDigest(fs.readFileSync(path.join(logs, f), 'utf8')); if (d.session) idx.set(String(d.session), d); } catch { /* unreadable digest: the run stays unpriced */ }
    }
  }
  return idx;
}

/** The runs of one project that overlap [since, until] (YYYY-MM-DD; from the run's start to its last ledger line), as
 *  `outcomes` takes them. The actor is state.yaml's `actor`, else null; the cost is the sum over the run's sessions'
 *  digests, null when a session has no digest or a digest cannot be priced (never zero). */
export function readRuns({ projects, artifacts = null, project, since = null, until = null }) {
  // `artifacts`: an in-repo project's tickets root (the `artifacts:` line of which-lite); else the Vault's.
  const tickets = artifacts ?? path.join(projects, project, 'tickets');
  const digests = digestsOf(tickets);
  const lo = since ? ms(`${since}T00:00:00Z`) : -Infinity; const hi = until ? ms(`${until}T23:59:59Z`) : Infinity;
  const runs = [];
  for (const subject of dirs(tickets)) {
    for (const name of dirs(path.join(tickets, subject, 'runs'))) {
      const dir = path.join(tickets, subject, 'runs', name);
      let state; try { state = parse(fs.readFileSync(path.join(dir, 'state.yaml'), 'utf8')); } catch { continue; }
      const started = state.started ? String(state.started) : null;
      if (!started || Number.isNaN(ms(started))) continue;
      const entries = readLedger(dir).entries;
      const times = entries.map((e) => ms(e.ts)).filter((t) => !Number.isNaN(t));
      const last = times.length ? Math.max(ms(started), ...times) : ms(started);
      if (last < lo || ms(started) > hi) continue;
      // plan 077 (M3): a manual check is an answer line with `ac`; the last one of an item decides, an option other than A is an escape
      const manual = new Map();
      for (const e of entries) if (e.kind === 'answer') for (const ac of [e.ac].flat().filter((x) => typeof x === 'string' && x)) manual.set(ac, e);
      const verdict = entries.filter((e) => e.kind === 'gate' && typeof e.verdict === 'string' && e.verdict.trim()).at(-1)?.verdict ?? null;
      const sessions = [...new Set(entries.map((e) => e.session).filter(Boolean).map(String))];
      const found = sessions.map((s) => digests.get(s));
      const costs = found.map((d) => (d ? digestCost(d) : null));
      runs.push({
        project, subject: String(state.subject ?? subject), run: `${project}/tickets/${subject}/runs/${name}`, playbook: state.playbook ? String(state.playbook) : null,
        status: String(state.status ?? ''), previous: typeof state.previous === 'string' && state.previous !== '~' ? state.previous : null,
        verdict, manual_other: [...manual].filter(([, e]) => !/^a\b/i.test(String(e.option ?? 'A'))).map(([ac]) => ac),
        started, ended: new Date(last).toISOString(),
        actor: typeof state.actor === 'string' ? state.actor : null,
        gates: entries.filter((e) => e.kind === 'gate').map((e) => ({ id: String(e.id), result: String(e.result) })),
        shipped: entries.some((e) => e.kind === 'side_effect' && shipAction(e.action)),
        cost_usd: sessions.length && costs.every((c) => typeof c === 'number') ? round4(costs.reduce((n, c) => n + c, 0)) : null,
      });
    }
  }
  return runs;
}

function main(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) { if (!argv[i].startsWith('--')) continue; const k = argv[i].slice(2); if (k === 'json') a.json = true; else a[k] = argv[++i]; }
  if (!(a.projects || a.artifacts) || !a.project) {
    console.error('usage: outcomes.mjs (--projects <Vault>/projects | --artifacts <artifacts root>) --project <id> [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--actor <email>] [--repair <playbook,...>] [--json]');
    return 2;
  }
  const runs = readRuns({ projects: a.projects, artifacts: a.artifacts ?? null, project: a.project, since: a.since, until: a.until });
  const list = outcomes(runs, { actor: a.actor ?? null, repair: a.repair ? a.repair.split(',').filter(Boolean) : REPAIR });
  console.log(a.json ? JSON.stringify(list) : formatOutcomes(list) || `${a.project}: no run in the period`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) process.exitCode = main(process.argv.slice(2));
