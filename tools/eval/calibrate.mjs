#!/usr/bin/env node
// calibrate: how far each AI judge of the run-audit can be trusted (plan 040 slice 6; standard
// docs/standards/evaluation/eval-driven-development.md §7). Node, no dependencies; read-only.
// It joins the owner's blind labels (evidence/labels.jsonl, source "blind") with the judges' verdicts
// (subagents/judge-*-verdicts.jsonl) over every run-audit run of a project. Each (run, criterion) pair falls in a stable
// split that never moves: about 20 % examples, 40 % development, 40 % test. Each label carries the rubric version it was
// made under; the test set holds the current version's labels only, and an older version's test labels join the
// development set (a revised rubric is tested on new labels). By default it reports per criterion the TPR (failures caught) and TNR (passes kept) on the development
// set, the one the rubric is tuned on; the test set is read only with --final, once, when the rubric is frozen
// (standard §7 step 2). A judge's `unknown` is a miss, neither caught nor kept. With --final a judge is `blocking` only
// with at least 10 failures and 10 passes in its test set, TPR >= 0.85 and TNR >= 0.90; otherwise, and always without
// --final, `advisory`.
//   node calibrate.mjs --projects <Vault>/projects --project <id> [--final] [--json]
// Exit 0 done · 2 usage error.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const TARGETS = { tpr: 0.85, tnr: 0.9, minEach: 10 };

/** The judge rubric's version (playbooks/run-audit/references/judge-rubric.md, the `rubric` field of each verdict). A verdict
 *  of another version graded other criteria and is not counted. */
export const RUBRIC = 2;

/** The stable split of one (run, criterion) pair. It never moves, so no label used for tuning ever enters a test set. */
export function splitOf(run, criterion) {
  const b = createHash('sha256').update(`${run}\u0000${criterion}`).digest()[0] % 5;
  return b === 0 ? 'examples' : b <= 2 ? 'dev' : 'test';
}

const rate = (n, d) => (d ? Math.round((n / d) * 100) / 100 : null);

/** Per criterion: counts, the development set's TPR and TNR and, with final, the test set's and blocking or advisory. */
export function calibrate(labels, verdicts, { targets = TARGETS, final = false, rubric = RUBRIC } = {}) {
  const v = new Map(verdicts.map((x) => [`${x.run}\u0000${x.criterion}`, x.v]));
  const out = {};
  // Counts are raw (the minimum test-set size); the rates are weighted by each label's stratum weight, so a sample
  // that over-draws runs with an unknown or a first failure still estimates the rates over all runs (P3 step 8).
  const set = () => ({ fail: 0, pass: 0, caught: 0, kept: 0, wfail: 0, wpass: 0, wcaught: 0, wkept: 0 });
  for (const l of labels) {
    if (l.source !== 'blind' || !['pass', 'fail'].includes(l.label)) continue;
    const c = (out[l.criterion] ??= { labels: 0, unknown: 0, dev: set(), ...(final ? { test: set() } : {}) });
    c.labels++;
    const judged = v.get(`${l.run}\u0000${l.criterion}`);
    if (judged === undefined) continue; // never judged: no evidence about the judge
    if (judged !== 'pass' && judged !== 'fail') c.unknown++; // an unknown is a miss: it neither catches nor keeps
    // A test label made under an earlier rubric was read by that version's --final: tuning data now. The current
    // version's test set holds only labels made under it (standard §7 step 3, a fresh test set from new labels).
    const made = typeof l.rubric === 'number' ? l.rubric : 0; // no field: made before labels carried their version
    let where = splitOf(l.run, l.criterion);
    if (where === 'test' && made !== rubric) where = made < rubric ? 'dev' : 'none';
    const s = c[where];
    if (!s) continue; // examples, or the test set before --final
    const w = typeof l.weight === 'number' && l.weight > 0 ? l.weight : 1;
    if (l.label === 'fail') { s.fail++; s.wfail += w; if (judged === 'fail') { s.caught++; s.wcaught += w; } } else { s.pass++; s.wpass += w; if (judged === 'pass') { s.kept++; s.wkept += w; } }
  }
  for (const c of Object.values(out)) {
    const t = final ? c.test : c.dev;
    c.tpr = rate(t.wcaught, t.wfail); c.tnr = rate(t.wkept, t.wpass);
    if (!final) { c.status = 'advisory'; c.why = `development set: TPR ${c.tpr} / TNR ${c.tnr} on ${t.fail} fail and ${t.pass} pass labels; the test set is read once with --final, when the rubric is frozen`; }
    else if (t.fail < targets.minEach || t.pass < targets.minEach) { c.status = 'advisory'; c.why = `test set has ${t.fail} fail and ${t.pass} pass labels; needs ${targets.minEach} of each`; }
    else if (c.tpr < targets.tpr || c.tnr < targets.tnr) { c.status = 'advisory'; c.why = `TPR ${c.tpr} / TNR ${c.tnr} below ${targets.tpr} / ${targets.tnr}`; }
    else { c.status = 'blocking'; c.why = `TPR ${c.tpr} / TNR ${c.tnr} on ${t.fail} fail and ${t.pass} pass labels`; }
  }
  return out;
}

const jsonl = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').flatMap((l) => { try { const o = JSON.parse(l); return o && typeof o === 'object' ? [o] : []; } catch { return []; } }) : []);

const auditN = (name) => Number(/-r(\d+)$/.exec(name)?.[1] ?? 0);

/** The labels and verdicts of the run-audit runs of one project, one per (run, criterion): read oldest audit first,
 *  so the newest audit's label and verdict win; verdicts of another rubric version are dropped. */
export function readAudits(projects, project, { rubric = RUBRIC } = {}) {
  const runs = path.join(projects, project, 'tickets', 'run-audit', 'runs');
  const labels = new Map(); const verdicts = new Map();
  if (!fs.existsSync(runs)) return { labels: [], verdicts: [] };
  const key = (x) => `${x.run}|${x.criterion}`;
  for (const r of fs.readdirSync(runs).sort((a, b) => auditN(a) - auditN(b))) {
    const dir = path.join(runs, r);
    for (const l of jsonl(path.join(dir, 'evidence', 'labels.jsonl'))) if (l.run && l.criterion) { labels.delete(key(l)); labels.set(key(l), l); }
    const sub = path.join(dir, 'subagents');
    if (!fs.existsSync(sub)) continue;
    for (const f of fs.readdirSync(sub).filter((n) => /^judge-.*-verdicts\.jsonl$/.test(n)).sort())
      for (const x of jsonl(path.join(sub, f))) if (x.criterion && x.v && x.rubric === rubric) { verdicts.delete(key(x)); verdicts.set(key(x), x); }
  }
  return { labels: [...labels.values()], verdicts: [...verdicts.values()] };
}

function main(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i];
  if (!a.projects || !a.project) { console.error('usage: calibrate.mjs --projects <Vault>/projects --project <id> [--final] [--json]'); return 2; }
  const { labels, verdicts } = readAudits(a.projects, a.project);
  const out = calibrate(labels, verdicts, { final: !!a.final });
  if (a.json) { console.log(JSON.stringify(out, null, 1)); return 0; }
  const rows = Object.entries(out);
  if (!rows.length) { console.log(`calibrate: no blind label yet (${verdicts.length} verdicts); every judge is advisory`); return 0; }
  for (const [k, c] of rows) console.log(`${k}: ${c.status}: ${c.why} (${c.labels} blind labels, ${c.unknown} judged unknown)`);
  return 0;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/').replace(/^(?=[A-Za-z]:)/, '/')}`) process.exitCode = main(process.argv.slice(2));
