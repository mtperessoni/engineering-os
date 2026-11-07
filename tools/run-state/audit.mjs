#!/usr/bin/env node
// audit: one read-only pass over every run folder (plan 005 slice 3). Node, no dependencies.
//   node audit.mjs --runs <Vault>/runs [--json]
// Each folder <runs>/<project id>/<subject>/<folder> is checked against the run contract §4: the subject folder is
// the subject of its state.yaml, the folder name is exactly <YYYY-MM-DD>-<playbook>-<subject>-<run> from it (runs/fixture/
// keeps one folder per run directly under it, any name: the evaluation override), state.yaml and ledger.jsonl are present, and `ledger.mjs validate` is clean (which includes every
// `artifact` line: its file exists with the recorded sha256, so a missing or changed artifact is a validate problem;
// a `local: true` binary absent on this machine is a note instead).
// Problems (exit 1): a folder outside the contract, validate errors, an unreadable run, and in a closed run a process
// with no `stopped` line ([R-OPS-01]). Notes (listed, not counted): gates whose last result is fail, the running
// processes of an open run, and local artifacts absent on this machine. Also listed: open runs and side effects.
// Exit 0 no problem · 1 at least one problem · 2 usage error or unreadable runs folder.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '../lib/yaml-subset.mjs';
import { validateRun, CLOSED, STATUS } from './ledger.mjs';

const NAME = /^(\d{4}-\d{2}-\d{2})-(.+)-(r[1-9]\d*)$/;
const EVAL_PROJECT = 'fixture'; // graders name <Vault>/runs/fixture/ for evaluation runs
const FLAGS = ['--runs', '--json'];

const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };
const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
const realDate = (d) => { const t = Date.parse(`${d}T00:00:00Z`); return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d; };

function entries(run) {
  const f = path.join(run, 'ledger.jsonl');
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

function readState(run) {
  const f = path.join(run, 'state.yaml');
  if (!fs.existsSync(f)) return null;
  try { return parse(fs.readFileSync(f, 'utf8')); } catch { return null; }
}

/** Why a folder name breaks the contract's pattern, or [] when it follows it. */
function nameErrors(name, s, hasState) {
  const m = NAME.exec(name);
  if (!m) return ['name is not <YYYY-MM-DD>-<playbook>-<subject>-r<N>'];
  const why = [];
  if (!realDate(m[1])) why.push(`${m[1]} is not a date`);
  if (!hasState) return why; // "no state.yaml" is reported by the caller
  const keys = ['playbook', 'subject', 'run'];
  const parts = keys.map((k) => (s[k] === null || s[k] === undefined ? '' : String(s[k])));
  // A null part cannot vouch for the name, so it is reported, never skipped.
  keys.forEach((k, i) => { if (!parts[i]) why.push(`state.yaml has no ${k} to match the name`); });
  if (parts.every(Boolean) && name !== `${m[1]}-${parts.join('-')}`) why.push(`name is not ${m[1]}-${parts.join('-')} (state.yaml playbook, subject, run)`);
  return why;
}

/** Why a run's place breaks the contract: it sits directly under the project, or in another subject's folder. */
function placeErrors(parts, s) {
  const subject = s.subject === null || s.subject === undefined ? '' : String(s.subject);
  if (parts.length === 2) return [`directly under the project, not in its subject folder ${subject || '<subject>'}/`];
  if (subject && parts[1] !== subject) return [`subject folder ${parts[1]} is not ${subject} (state.yaml subject)`];
  return [];
}

/** A direct child of a project folder that is a run in the old layout, not a subject folder: it holds run files, or its
 * name starts with a date like a run's and no folder inside it holds a state.yaml (a slug may start with a date too). */
const looksLikeRun = (dir, name) => ['state.yaml', 'ledger.jsonl', 'state.md'].some((f) => fs.existsSync(path.join(dir, f)))
  || (/^\d{4}-\d{2}-\d{2}-/.test(name) && !subdirs(dir).some((g) => isFile(path.join(dir, g, 'state.yaml'))));

function audit(dir, rel) {
  const problems = [];
  const notes = [];
  // A contract file that exists but is not a file (a folder in its place) is unreadable; it is read as absent.
  for (const f of ['state.yaml', 'ledger.jsonl']) if (fs.existsSync(path.join(dir, f)) && !isFile(path.join(dir, f))) problems.push(`unreadable: ${f} is not a file`);
  const hasState = isFile(path.join(dir, 'state.yaml'));
  const hasLedger = isFile(path.join(dir, 'ledger.jsonl'));
  const s = (hasState && readState(dir)) || {};
  const parts = rel.split('/');
  const why = parts[0] === EVAL_PROJECT ? [] : [...placeErrors(parts, s), ...nameErrors(path.basename(dir), s, hasState)];
  if (!hasState) why.push('no state.yaml');
  if (!hasLedger) why.push('no ledger.jsonl');
  if (fs.existsSync(path.join(dir, 'ledger.jsonl')) && !hasLedger) return { run: rel, contract: false, status: s.status ?? null, open: false, problems: [...problems, `outside the contract: ${why.join('; ')}`], notes, side_effects: [] };
  const contract = why.length === 0;
  if (!contract) problems.push(`outside the contract: ${why.join('; ')}`);
  // validate reads state.yaml and the ledger; with no state.yaml its errors would only repeat the line above.
  if (hasState) for (const e of validateRun(dir)) if (!(e.startsWith('ledger.jsonl') && !hasLedger)) problems.push(`validate: ${e}`);

  const status = s.status ?? null;
  const open = STATUS.includes(status) && !CLOSED.includes(status);
  const es = entries(dir);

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
    else if (e.event === 'stopped') running = running.filter((p) => !same(p));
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

/** Audit of one run folder; rel is its path below the runs folder, with forward slashes. */
export function auditRun(dir, rel) {
  try { return audit(dir, rel); } catch (e) {
    return { run: rel, contract: false, status: null, open: false, problems: [`unreadable: ${rel}: ${e.message}`], notes: [], side_effects: [] };
  }
}

const subdirs = (d) => fs.readdirSync(d).sort().filter((f) => isDir(path.join(d, f)));

/** Every run folder three levels below root (<project id>/<subject>/<folder>), two under fixture/; a run left directly
 * under a project (the old layout) is audited as one run, never walked into. Symbolic links are followed. */
export function auditRuns(root) {
  const runs = [];
  for (const p of subdirs(root)) {
    for (const f of subdirs(path.join(root, p))) {
      const dir = path.join(root, p, f);
      if (p === EVAL_PROJECT || looksLikeRun(dir, f)) { runs.push(auditRun(dir, `${p}/${f}`)); continue; }
      for (const g of subdirs(dir)) runs.push(auditRun(path.join(dir, g), `${p}/${f}/${g}`));
    }
  }
  return { runs, problems: runs.reduce((n, r) => n + r.problems.length, 0) };
}

function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const dir = opt('--runs');
  const unknown = argv.filter((a, i) => !FLAGS.includes(a) && argv[i - 1] !== '--runs');
  if (!dir || unknown.length) { console.error(`usage: audit.mjs --runs <Vault>/runs [--json]${unknown.length ? ` (unknown: ${unknown.join(' ')})` : ''}`); return 2; }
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
