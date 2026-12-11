#!/usr/bin/env node
// outcomes: the team outcome metrics of plan 070 D12, per project, from the run folders and digests already recorded
// (state.yaml, ledger.jsonl, the run-log digests of the run's sessions). Read-only, no dependencies beyond Core's readers.
//   node outcomes.mjs --projects <Vault>/projects --project <id> [--since YYYY-MM-DD] [--until YYYY-MM-DD]
//                     (an in-repo project: --artifacts <the `artifacts:` line of which-lite> in place of --projects)
//                     [--actor <email>] [--repair bug-resolution,...] [--json]
// The default view is the project's. `--actor` narrows it to that developer's own runs (a developer looks at their own
// detail); no output ranks or lists developers, and no metric is a line count or a token count.
// One block per playbook, then the project total (plan 083 S1); `--json` carries the same: each project entry holds the total
// fields and `playbooks`, the same fields per playbook.
// Metrics, over the closed runs (done, partial, abandoned); a running run is counted apart. Three outcomes per closed run:
//   first-pass acceptance  done, and no gate failed except stops
//   stopped to ask         a gate `fail` whose next gate line in the ledger is a `waiting` line carrying a `sheet` (read from the line
//                          order only; no playbook's gate routes are copied here). A stop is no failure and no rework; it is its own count
//   rework                 a gate failed (not a stop) and the same gate came again later in the run
// and, apart from them:
//   owner turns outside an answer  runs whose derived run line (<Vault>/projects/<id>/metrics/runs/*.jsonl, `owner.unprompted`, an array)
//                          holds at least one, over the closed runs whose line was read: an upper bound, never folded into first-pass;
//                          a run without a derived line is absent, not zero
//   failure after merge    over done runs that shipped (a push, PR or merge side_effect line): a later run of a repair
//                          playbook names the same subject (a proxy: the ledger records no merge itself)
//   approval per gate      per gate id, runs whose first pass-or-fail line was `pass`, over runs that decided it
//   follow-ups             later runs of the same playbook and subject whose `previous:` is a closed run; whether one was a defect is the
//                          audit judges' call, not code's
//   cost per run           median and mean list-price dollars over the runs whose digests price completely
//   escaped defects        over done runs (plan 077 M3, narrowed by plan 083): a later ticket-tester run on its subject whose verdict is
//                          FAIL (counted on the newest feature-development or bug-resolution run done before it; a BLOCKED verdict is
//                          reported apart), and each acceptance item whose last manual-check answer is not A;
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

/** A gate `fail` that stopped the run to ask the owner: the next gate line of the ledger is a `waiting` line carrying a
 *  `sheet`. Read from the line order only; no playbook's gate routes are copied here (R-SSOT-01). */
const isStop = (gates, i) => gates[i].result === 'fail' && gates[i + 1]?.result === 'waiting' && Boolean(gates[i + 1].sheet);

/** Plan 083 (S1): the follow-ups of the runs `rs`: the later runs of the same playbook and subject whose `previous:` names one of
 *  them. Whether a follow-up was a defect is the audit judges' call, never code's. */
function followUps(all, rs) {
  const out = new Set();
  for (const r of rs) for (const o of all) if (o !== r && o.playbook === r.playbook && o.subject === r.subject && o.previous && o.previous === nameOf(r)) out.add(o);
  return out.size;
}

/** Plan 077 (M3), as read by plan 083: the escaped defects of the done runs of one project: { defects: [{ run, playbook, kind: tester | manual, ref }],
 *  blocked: the graded run of each ticket-tester verdict BLOCKED, reported apart }. A rerun is no defect here: it is a follow-up. */
function escapes(all, done) {
  const out = []; const blocked = [];
  for (const r of done) for (const ac of r.manual_other ?? []) out.push({ run: r.run, playbook: r.playbook, kind: 'manual', ref: ac });
  for (const t of all.filter((o) => o.playbook === 'ticket-tester' && TESTER_VERDICT.test(String(o.verdict ?? '').trim().toUpperCase()))) {
    const graded = done.filter((r) => REPAIR_OF.includes(r.playbook) && r.subject === t.subject && ms(r.started) < ms(t.started)).sort((a, b) => ms(a.started) - ms(b.started)).at(-1);
    if (!graded) continue;
    if (FAILING.test(String(t.verdict).trim().toUpperCase())) out.push({ run: graded.run, playbook: graded.playbook, kind: 'tester', ref: nameOf(t) });
    else blocked.push(graded.run);
  }
  return { defects: out, blocked };
}

/** The outcome metrics of a set of runs, one entry per project (sorted by name): the project's total fields, and `playbooks`, the
 *  same fields per playbook (sorted by name). A run: { project, subject, run, playbook, status, started, ended, actor,
 *  gates: [{ id, result, sheet? }] in ledger order, cost_usd: number | null, unprompted?: number | null (the owner turns outside
 *  an answer, from the derived run lines; null or absent: no line read) }. A failure after merge is judged over the whole
 *  project's runs, then `actor` narrows what is counted. Pure. */
export function outcomes(runs, { actor = null, repair = REPAIR } = {}) {
  const byProject = new Map();
  for (const r of runs) { if (!byProject.has(r.project)) byProject.set(r.project, []); byProject.get(r.project).push(r); }
  const out = [];
  for (const [project, all] of [...byProject].sort((a, b) => a[0].localeCompare(b[0]))) {
    const mine = actor ? all.filter((r) => r.actor === actor) : all;
    if (!mine.length) continue;
    const esc = escapes(all, mine.filter((r) => CLOSED.includes(r.status) && r.status === 'done'));
    const measure = (rs) => {
      const closed = rs.filter((r) => CLOSED.includes(r.status));
      const failed = (r) => r.gates.some((x, i) => x.result === 'fail' && !isStop(r.gates, i)); // a stop is no failure
      const stopped = (r) => r.gates.some((x, i) => isStop(r.gates, i));
      const reworked = (r) => r.gates.some((x, i) => x.result === 'fail' && !isStop(r.gates, i) && r.gates.slice(i + 1).some((y) => y.id === x.id));
      const lateRepair = (r) => all.some((o) => o !== r && o.subject === r.subject && repair.includes(o.playbook) && ms(o.started) > ms(r.ended ?? r.started));
      const done = closed.filter((r) => r.status === 'done');
      const shipped = done.filter((r) => r.shipped !== false); // a run without the field (older callers) counts as shipped
      const gateIds = [...new Set(closed.flatMap((r) => r.gates.map((x) => x.id)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      const approval = {};
      for (const id of gateIds) {
        const decided = closed.map((r) => r.gates.find((x) => x.id === id && (x.result === 'pass' || x.result === 'fail'))).filter(Boolean);
        if (decided.length) approval[id] = rate(decided.filter((x) => x.result === 'pass').length, decided.length);
      }
      const doneRuns = new Set(done.map((r) => r.run));
      const defects = esc.defects.filter((e) => doneRuns.has(e.run));
      const read = closed.filter((r) => typeof r.unprompted === 'number');
      const priced = closed.map((r) => r.cost_usd).filter((x) => typeof x === 'number');
      return {
        runs: rs.length, closed: closed.length, open: rs.length - closed.length,
        first_pass: rate(closed.filter((r) => r.status === 'done' && !failed(r)).length, closed.length),
        owner_outside: rate(read.filter((r) => r.unprompted > 0).length, read.length), // an upper bound, apart from first-pass; no line read is absent, not zero
        stopped: rate(closed.filter(stopped).length, closed.length),
        rework: rate(closed.filter(reworked).length, closed.length),
        follow_ups: followUps(all, closed),
        after_merge: rate(shipped.filter(lateRepair).length, shipped.length),
        approval,
        escaped: {
          defects: defects.length, runs: new Set(defects.map((e) => e.run)).size, of: done.length, per_run: done.length ? round4(defects.length / done.length) : null,
          by: { tester: defects.filter((e) => e.kind === 'tester').length, manual: defects.filter((e) => e.kind === 'manual').length },
          blocked: esc.blocked.filter((run) => doneRuns.has(run)).length,
          detail: defects,
        },
        cost: { median: priced.length ? round4(median(priced)) : null, mean: priced.length ? round4(priced.reduce((n, x) => n + x, 0) / priced.length) : null, priced: priced.length, of: closed.length },
      };
    };
    const names = [...new Set(mine.map((r) => r.playbook ?? 'unknown'))].sort((a, b) => a.localeCompare(b));
    out.push({ project, ...measure(mine), playbooks: names.map((playbook) => ({ playbook, ...measure(mine.filter((r) => (r.playbook ?? 'unknown') === playbook)) })) });
  }
  return out;
}

const pct = (r) => `${r.rate === null ? 'n/a' : `${Math.round(r.rate * 100)}%`} (${r.n}/${r.of})`;
const usd = (x) => `$${x.toFixed(2)}`;

/** One block of metrics under its header. */
function formatBlock(head, p) {
  const gates = Object.entries(p.approval).map(([id, r]) => `${id} ${pct(r)}`).join(', ') || 'n/a';
  const e = p.escaped;
  return [
    `${head}: ${p.runs} runs (${p.closed} closed, ${p.open} open)`,
    `  first-pass acceptance: ${pct(p.first_pass)}`,
    `  runs with owner turns outside an answer: ${p.owner_outside.of ? `${p.owner_outside.n}/${p.owner_outside.of} (upper bound)` : 'n/a (no derived lines)'}`,
    `  stopped to ask: ${pct(p.stopped)}`,
    `  rework: ${pct(p.rework)}`,
    `  failure after merge: ${pct(p.after_merge)}`,
    `  approval per gate: ${gates}`,
    `  follow-ups: ${p.follow_ups}`,
    `  escaped defects per done run: ${e.per_run === null ? 'n/a' : e.per_run.toFixed(2)} (${e.defects} defects in ${e.runs} of ${e.of} done runs; tester ${e.by.tester}, manual ${e.by.manual}${e.blocked ? `; ${e.blocked} tester verdict${e.blocked === 1 ? '' : 's'} BLOCKED, not counted` : ''})`,
    `  cost per run: ${p.cost.median === null ? 'n/a' : `median ${usd(p.cost.median)}, mean ${usd(p.cost.mean)}`} (${p.cost.priced} of ${p.cost.of} priced)`,
  ].join('\n');
}

/** The metrics as text: per project, one block per playbook, then the project total. */
export function formatOutcomes(list) {
  return list.flatMap((p) => [...p.playbooks.map((b) => formatBlock(`${p.project} / ${b.playbook}`, b)), formatBlock(`${p.project} total`, p)]).join('\n');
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

/** run id -> the number of owner turns outside an answer (`owner.unprompted`, an array) over the project's derived run lines
 *  (metrics/runs/*.jsonl; a later line of a run wins when it holds the array). A run with no readable array is not in the map. */
function unpromptedOf(dir) {
  const idx = new Map();
  let files; try { files = dir ? fs.readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort() : []; } catch { files = []; }
  for (const f of files) {
    let text; try { text = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { continue; }
    for (const l of text.split('\n')) {
      if (!l.trim()) continue;
      try { const o = JSON.parse(l); if (o && typeof o.run === 'string' && Array.isArray(o.owner?.unprompted)) idx.set(o.run, o.owner.unprompted.length); } catch { /* a torn line: that run stays absent */ }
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
  const unprompted = unpromptedOf(artifacts ? null : path.join(projects, project, 'metrics', 'runs'));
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
        gates: entries.filter((e) => e.kind === 'gate').map((e) => ({ id: String(e.id), result: String(e.result), ...(e.sheet ? { sheet: String(e.sheet) } : {}) })),
        unprompted: unprompted.get(`${project}/tickets/${subject}/runs/${name}`) ?? null,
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
