#!/usr/bin/env node
// audit: one read-only pass over every run folder (plan 005 slice 3). Node, no dependencies.
//   node audit.mjs --projects <Vault>/projects [--json]
// Each run folder <projects>/<project id>/tickets/<subject>/runs/<folder> is checked against the run contract §4
// (plans 009, 011): the subject folder is the subject of its state.yaml, the folder name is exactly <playbook>-<run>
// from it (under projects/fixture/tickets/ any name and place: the evaluation override). Only a project's tickets/ is
// walked, never its knowledge, metrics or archive folders. The checks: state.yaml and ledger.jsonl are present, and `ledger.mjs validate` is clean (which includes every
// `artifact` line: its file exists with the recorded sha256, so a missing or changed artifact is a validate problem;
// a `local: true` binary absent on this machine is a note instead).
// Problems (exit 1): a folder outside the contract, validate errors, an unreadable run, and in a closed run a process
// with no `stopped` line ([R-OPS-01]) or, for a `layout: 2` run, a missing core file (plan 012, RUN-ART-02). Notes (listed, not counted): gates whose last result is fail, the running
// processes of an open run, and local artifacts absent on this machine. Also listed: open runs and side effects.
// A run found outside its subject's runs/ folder (directly under the project, or directly in the subject folder) is
// audited as one run with that problem and never walked into; a subject's logs/ folder is not a run.
// Exit 0 no problem · 1 at least one problem · 2 usage error or unreadable projects folder.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '../lib/yaml-subset.mjs';
import { validateRun, CLOSED, STATUS } from './ledger.mjs';
import { CORE_FILES, isLayout, missingCore } from './layout.mjs';
import { expandLine } from './expand.mjs';
import { parseRunName } from '../lib/locate.mjs';

const LARGE_TEXT_KB = 64; // RUN-ART-15
const EVAL_PROJECT = 'fixture'; // graders name <Vault>/projects/fixture/tickets/ for evaluation runs
const FLAGS = ['--projects', '--json'];
const RUN_FILES = ['state.yaml', 'ledger.jsonl', 'state.md'];

const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const subdirs = (d) => fs.readdirSync(d).sort().filter((f) => isDir(path.join(d, f)));
const looksLikeRun = (dir) => RUN_FILES.some((f) => fs.existsSync(path.join(dir, f)));
const field = (s, k) => (s[k] === null || s[k] === undefined ? '' : String(s[k]));

function entries(run) {
  const f = path.join(run, 'ledger.jsonl');
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean).flatMap(expandLine);
}

function readState(run) {
  const f = path.join(run, 'state.yaml');
  if (!fs.existsSync(f)) return null;
  try { return parse(fs.readFileSync(f, 'utf8')); } catch { return null; }
}

/** Why a run folder's name breaks the contract's pattern, or [] when it follows it. */
function nameErrors(name, s, hasState) {
  const named = parseRunName(name);
  if (!named) return ['name is not <playbook>-<yyyymmdd>-<4 hex> or <playbook>-r<N>'];
  if (!hasState) return []; // "no state.yaml" is reported by the caller
  const why = [];
  if (!named.legacy) { // plan 070 D8: the new name is state.yaml run, and starts with the state's playbook
    if (field(s, 'run') !== name) why.push(`name is not ${field(s, 'run') || '(none)'} (state.yaml run)`);
    if (field(s, 'playbook') !== named.playbook) why.push(`name does not start with the playbook ${field(s, 'playbook') || '(none)'} (state.yaml playbook)`);
    return why;
  }
  const parts = ['playbook', 'run'].map((k) => field(s, k));
  // A null part cannot vouch for the name, so it is reported, never skipped.
  ['playbook', 'run'].forEach((k, i) => { if (!parts[i]) why.push(`state.yaml has no ${k} to match the name`); });
  if (parts.every(Boolean) && name !== parts.join('-')) why.push(`name is not ${parts.join('-')} (state.yaml playbook, run)`);
  return why;
}

/** Why a run's place breaks the contract: it is not in <subject>/runs/, or it is in another subject's folder.
 * parts: <project id>, tickets, <subject>, runs, <folder>. */
function placeErrors(parts, s, hasState) {
  const subject = field(s, 'subject');
  const why = [];
  if (parts.length !== 5 || parts[3] !== 'runs') why.push(`not in its subject's runs folder (${subject || '<subject>'}/runs/)`);
  else if (subject && parts[2] !== subject) why.push(`subject folder ${parts[2]} is not ${subject} (state.yaml subject)`);
  if (hasState && !subject) why.push('state.yaml has no subject to match the folder');
  return why;
}

function audit(dir, rel) {
  const problems = [];
  const notes = [];
  // A contract file that exists but is not a file (a folder in its place) is unreadable; it is read as absent.
  for (const f of ['state.yaml', 'ledger.jsonl']) if (fs.existsSync(path.join(dir, f)) && !isFile(path.join(dir, f))) problems.push(`unreadable: ${f} is not a file`);
  const hasState = isFile(path.join(dir, 'state.yaml'));
  const hasLedger = isFile(path.join(dir, 'ledger.jsonl'));
  const s = (hasState && readState(dir)) || {};
  const parts = rel.split('/');
  const why = parts[0] === EVAL_PROJECT ? [] : [...placeErrors(parts, s, hasState), ...nameErrors(path.basename(dir), s, hasState)];
  if (!hasState) why.push('no state.yaml');
  if (!hasLedger) why.push('no ledger.jsonl');
  if (fs.existsSync(path.join(dir, 'ledger.jsonl')) && !hasLedger) return { run: rel, contract: false, status: s.status ?? null, open: false, problems: [...problems, `outside the contract: ${why.join('; ')}`], notes, side_effects: [] };
  const contract = why.length === 0;
  if (!contract) problems.push(`outside the contract: ${why.join('; ')}`);
  // validate reads state.yaml and the ledger; with no state.yaml its errors would only repeat the line above.
  // A missing core file of a closed run is reported once, as "missing core files" below (plan 050 review).
  if (hasState) for (const e of validateRun(dir)) if (!(e.startsWith('ledger.jsonl') && !hasLedger) && !e.includes('a closed run holds every core file')) problems.push(`validate: ${e}`);

  const status = s.status ?? null;
  const open = STATUS.includes(status) && !CLOSED.includes(status);
  const es = entries(dir);
  // A closed layout: 2 run holds every core file (plan 012, RUN-ART-02); a pre-contract run is not held to it.
  if (CLOSED.includes(status) && isLayout(s)) {
    const missing = missingCore(dir);
    if (missing.length) problems.push(`missing core files: ${missing.join(', ')} (RUN-ART-02)`);
  }

  const lastGate = new Map();
  for (const e of es) if (e.kind === 'gate' && typeof e.id === 'string') lastGate.set(e.id, e.result);
  for (const [id, result] of lastGate) if (result === 'fail') notes.push(`gate ${id} failed last`);

  // A local artifact (machine-local binary) may be absent here; validate accepts that, the audit says so.
  const pinned = new Map();
  for (const e of es) if (e.kind === 'artifact' && typeof e.path === 'string') pinned.set(e.path, e);
  for (const a of pinned.values()) {
    if (a.local === true && !fs.existsSync(path.join(dir, ...a.path.split('/')))) notes.push(`artifact ${a.path} is local and not on this machine`);
  }

  // A stop closes every start it shares a pid or a task id with.
  let running = [];
  for (const e of es) {
    if (e.kind !== 'process' || (e.pid === undefined && e.task_id === undefined)) continue;
    const same = (p) => (e.pid !== undefined && p.pid === e.pid) || (e.task_id !== undefined && p.task_id === e.task_id);
    if (e.event === 'started') running.push(e);
    else if (e.event === 'stopped' || e.event === 'kept') running = running.filter((p) => !same(p));
  }
  // RUN-ART-15: raw output belongs in <tmp>; a large text file is named for the author, never counted as a problem.
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]));
  for (const f of walk(dir)) {
    // Raw output of any text kind (a browser runner's JSON or HTML report included); the core files are the record itself.
    if (!/\.(txt|log|out|json|html|md)$/i.test(f) || CORE_FILES.includes(path.relative(dir, f))) continue;
    const kb = Math.round(fs.statSync(f).size / 1024);
    if (kb > LARGE_TEXT_KB) notes.push(`${path.relative(dir, f).split(path.sep).join('/')} is ${kb} KB of text: keep the summary, raw output stays in <tmp> (RUN-ART-15)`);
  }
  for (const p of running) {
    const line = `process ${p.pid !== undefined ? `pid ${p.pid}` : `task ${p.task_id}`} (${p.command}) has no stopped line`;
    (open ? notes : problems).push(line);
  }

  return {
    run: rel,
    contract,
    status,
    open,
    problems,
    notes,
    side_effects: es.filter((e) => e.kind === 'side_effect').map(({ action, target, host_id }) => ({ action, target, host_id })),
  };
}

/** Audit of one run folder; rel is its path below the projects folder (<project id>/tickets/...), with forward slashes,
 * the same id kpi.mjs prints. */
export function auditRun(dir, rel) {
  try { return audit(dir, rel); } catch (e) {
    return { run: rel, contract: false, status: null, open: false, problems: [`unreadable: ${rel}: ${e.message}`], notes: [], side_effects: [] };
  }
}

/** Every run folder <project id>/tickets/<subject>/runs/<folder> below root (<Vault>/projects), plus any folder holding
 * run files directly in a project's tickets/ or in a subject folder (audited as one run, never walked into). Under
 * fixture/tickets/, a folder that has neither runs/ nor logs/ is an evaluation's own run folder. Symbolic links are
 * followed. */
export function auditRuns(root) {
  const runs = [];
  for (const p of subdirs(root)) {
    const tickets = path.join(root, p, 'tickets');
    if (!isDir(tickets)) continue;
    for (const f of subdirs(tickets)) {
      const dir = path.join(tickets, f);
      const subjectShaped = isDir(path.join(dir, 'runs')) || isDir(path.join(dir, 'logs'));
      if (looksLikeRun(dir) || (p === EVAL_PROJECT && !subjectShaped)) { runs.push(auditRun(dir, `${p}/tickets/${f}`)); continue; }
      for (const g of subdirs(dir)) {
        if (g === 'runs') for (const h of subdirs(path.join(dir, g))) runs.push(auditRun(path.join(dir, g, h), `${p}/tickets/${f}/${g}/${h}`));
        else if (g !== 'logs' && looksLikeRun(path.join(dir, g))) runs.push(auditRun(path.join(dir, g), `${p}/tickets/${f}/${g}`));
      }
    }
  }
  return { runs, problems: runs.reduce((n, r) => n + r.problems.length, 0) };
}

function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const dir = opt('--projects');
  const unknown = argv.filter((a, i) => !FLAGS.includes(a) && argv[i - 1] !== '--projects');
  if (!dir || unknown.length) { console.error(`usage: audit.mjs --projects <Vault>/projects [--json]${unknown.length ? ` (unknown: ${unknown.join(' ')})` : ''}`); return 2; }
  const root = path.resolve(dir);
  if (!isDir(root)) { console.error(`audit: ${root} is not a folder`); return 2; }
  let res;
  try { res = auditRuns(root); } catch (e) { console.error(`audit: ${root}: ${e.message}`); return 2; }
  if (argv.includes('--json')) console.log(JSON.stringify(res, null, 2));
  else {
    const open = res.runs.filter((r) => r.open).length;
    console.log(`${res.runs.length} run(s) · ${res.problems} problem(s) · ${open} open`);
    for (const r of res.runs) {
      const se = r.side_effects.length ? ` · ${r.side_effects.length} side effect(s): ${r.side_effects.map((x) => `${x.action} ${x.target}`).join(', ')}` : '';
      console.log(`- ${r.run}: ${r.status ?? 'no status'}${r.open ? ' (open)' : ''}${se}`);
      for (const p of r.problems) console.log(`  problem: ${p}`);
      for (const n of r.notes) console.log(`  note: ${n}`);
    }
  }
  return res.problems ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
