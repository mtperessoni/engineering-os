#!/usr/bin/env node
// ledger: the run's append-only history. Node, no dependencies.
//   node ledger.mjs new <playbook> <subject> [--cwd <dir>] [--hint <h>] [--vault <dir>]   create the run folder <artifacts>/<subject>/runs/<playbook>-<yyyymmdd>-<4 hex>
//                                                                  with its state.yaml (plan 070); exit 1 + `open: <run>` when one is open (resume it)
// Plan 070 D8: `append` also writes `actor:` (the git user.email of the run's repository, else the cwd) into state.yaml when absent; never into a ledger line.
//   node ledger.mjs append <run> <kind> <json | @file | ->   validate the kind's fields, add ts, append one line
//   node ledger.mjs append <run> --batch <@file | ->         one "<kind> <json>" per line; all validated, then one write
//                                                                  a staging @file inside the run, outside evidence/, is deleted once appended (plan 056)
//                                                                  `--batch` repeats (a subagent's lines file, then the main thread's, `-` at most once): one batch, in order (plan 081 F5a)
//   node ledger.mjs --help                                         the complete usage, one example per command; no arguments print it too (exit 2)
// Plan 081 F5a: a line that names `repo` and leaves out `sha` gets the HEAD of state.yaml `repos.<repo>.worktree`.
//   node ledger.mjs append <run> ... --check <file>                every file passes `checks.mjs render` first, or nothing is appended, exit 1;
//                                                                  `checks.mjs labels` runs on what the owner reads and prints one `label: ...`
//                                                                  line per finding after the append, never refusing (plan 076; ids of the
//                                                                  lines being appended count; a body under ship/ or a record gets render only)
// Plan 069: an `answer` may list `items` (one line per owner turn) and a `step` may carry its `evidence` object; readLedger
// expands both into the entries every reader keys on. A waiting gate is stamped with `snap` (the gate snapshot). New
// `learning` lines and a `fail` gate with no summary are refused.
//   node ledger.mjs has <run> --kind <kind> [--<field> <value>]...   exit 0 when a matching line exists (prints it), 1 when none
// Plan 103 S5: the one pre-action call of an outward action (shared/outward.md §5): "already done" (as `has`) and the owner's answer (as checks.mjs outward).
//   node ledger.mjs outward <run> <action> <target> [--answer <sheet>/<item>]   exit 0 clear to act; 1 already done, or no owner answer covers it (the reason is printed); 2 a usage error or an unreadable ledger
// Plan 103 S5: `close` also writes the run's note (log.mjs appendNote) to <subject>/logs/notes.yaml beside the run; `new` prints `median estimate:`.
//   node ledger.mjs snapshot <run> [--checkout <key>=<dir>]...     main-checkout record of bug-resolution (plan 081): the first call writes evidence
//                                                                  E-S5 (HEAD and `git status --porcelain` line count of each main checkout, from the
//                                                                  resolver's checkout.<key> or --checkout), each later one E-S5-<n>, unchanged or what moved;
//                                                                  exit 1 when a checkout changed. `append` stamps `stop_at_min` the same way: by the tool
// Plan 081 F5b: a dispatch's step line carries `agent_id` beside `agent` (read back with `has <run> --kind step --agent <name>`, no -id.txt file);
// every `append` ends with a two-line status (`processes: ...`, `last: step ... · gate ... · next ...`), and `open <run>` prints it alone.
//   node ledger.mjs open <run>                                     the status alone
//   node ledger.mjs validate <run>                                 state.yaml in the subset with its keys; every ledger line valid;
//                                                                  no passing gate cites a run file that does not exist
//                                                                  or is empty, or an evidence id no evidence or gate line has;
//                                                                  every artifact file exists with its recorded sha256
//                                                                  (a `local: true` binary may be absent on this machine);
//                                                                  a `layout: 2` run: the layout of layout.mjs (plan 012)
// Plan 099: the ledger is a plain recorder. No gate pass is refused on a proof, coverage or verdict check; what refuses is the schema, a credential-shaped value, an outward side_effect without the owner's answer, an answer whose words are not the owner's, a hyper mode line without its trigger phrase and a failed render check.
// `append` prints one `warning: another session ...` line when a different session wrote to the run less than 30 minutes
// earlier (plan 052 D3, relaxed: the lines are written, the exit code is unchanged); a line with `takeover: true` silences it.
// A successful `append` also prints `validate: ...` and `budget: ...` on stdout and still exits 0 (plan 051): a re-append would duplicate written lines.
// `append <run> artifact` refuses a path outside the run, a missing file or a sha256 that does not match the bytes.
// Exit 2 on a usage error, a refused entry or a ledger it cannot read: `has` fails closed, so a corrupt ledger never
// reads as "not done" before an outward action.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { parseRunName, newRunName, previousRun, runsDir, locateVault } from '../lib/locate.mjs';
import { resolveFor, locateCheckouts } from '../which-lite.mjs';
import { CITABLE_DIRS, CITABLE_FILES, CLOSED, LAYOUT_VERSION, layoutErrors } from './layout.mjs';
import { refutedCitations, uncitedEvidence, budget, labelProblems, renderProblems, ledgerIds, ledgerKinds, outwardClass, outwardProblems, HYPER_WORDS } from './checks.mjs';
import { appendNote, short } from '../run-log/log.mjs'; // plan 103 S5: `close` writes the run note; log.mjs imports CREDENTIAL back, used only inside functions
import { runDefaults, resolveCmd } from './defaults.mjs';
import { findSessionFile, ownerWords, verbatimFound } from '../lib/owner-words.mjs';
import { EVIDENCE_KINDS, expandLine, isSnapshotGate } from './expand.mjs';
import { playbookFile } from '../lib/skills.mjs';

const LEDGER = 'ledger.jsonl';
const STATE = 'state.yaml';
const STR = 'string';
const NUM = 'number';
const ID = 'id'; // string or number
const LIST = 'list';

/** Each kind: required fields with their type, and enums where the contract fixes the values. Extra fields are kept. */
export const KINDS = {
  step: { required: ['step', 'result'], types: { step: STR, result: STR } },
  gate: { required: ['id', 'result', 'evidence'], types: { id: STR, result: STR, evidence: STR }, enums: { result: ['pass', 'fail', 'waiting'] } },
  // One line per owner turn (plan 069): `items` lists the sheet items that turn answers; readLedger expands it.
  answer: { required: ['sheet', 'verbatim'], anyOf: ['item', 'items'], types: { sheet: STR, item: ID, verbatim: STR } }, // items: checked in checkEntry (a list of ids)
  side_effect: { required: ['action', 'target', 'host_id'], types: { action: STR, target: STR, host_id: ID } },
  evidence: { required: ['id', 'claim', 'status', 'artifact'], types: { id: STR, claim: STR, status: STR, artifact: STR }, enums: { status: ['confirmed', 'probable', 'unverified', 'refuted'] } },
  // A background process is an OS process (pid) or a harness background task (task_id); at least one names it.
  process: { required: ['command', 'event'], anyOf: ['pid', 'task_id'], types: { pid: NUM, task_id: STR, command: STR, event: STR }, enums: { event: ['started', 'stopped', 'kept'] } },
  review: { required: ['round', 'critical', 'high', 'medium', 'low', 'result'], types: { round: NUM, critical: NUM, high: NUM, medium: NUM, low: NUM, result: STR } },
  baseline: { required: ['repo', 'sha', 'file', 'failing', 'status'], types: { repo: STR, sha: STR, file: STR, failing: LIST, status: STR }, enums: { status: ['running', 'done'] } },
  learning: { required: ['candidate', 'destination'], types: { candidate: STR, destination: STR } },
  // A run file's bytes, pinned (plan 005 D7): binaries stay machine-local and git-ignored, the hash proves which bytes.
  // `local: true` marks a machine-local file (a git-ignored binary): absent on another machine is not an error.
  // The newest line of a path replaces the older ones, so a file pinned too early is corrected by pinning it again.
  artifact: { required: ['path', 'sha256'], types: { path: STR, sha256: STR } },
};

const SHA256 = /^[0-9a-f]{64}$/;
const MUTABLE = ['ledger.jsonl', 'state.yaml']; // rewritten or appended during the run, so never pinned

// `local: true` is allowed only for the run binaries the Vault ignores; the list is read from the Vault's ignore
// template (its `**/tickets/**/*.<ext>` lines, plan 011), never copied. An unreadable template allows none (fail closed).
const IGNORE_TEMPLATE = path.resolve(import.meta.dirname, '..', 'vault', 'templates', 'gitignore');
const LOCAL_EXT = (() => {
  try { return [...fs.readFileSync(IGNORE_TEMPLATE, 'utf8').matchAll(/^\*\*\/tickets\/\*\*\/\*\.([A-Za-z0-9]+)\s*$/gm)].map((m) => m[1]); } catch { return []; }
})();
const BIG_TEXT = 100 * 1024; // plan 070 D7: a text record over this stays machine-local (tools/artifacts/sync.mjs)
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;

/** Field errors of an artifact path: one spelling per file, relative to the run, forward slashes, never leaving it. */
function artifactPathErrors(p) {
  if (typeof p !== 'string' || !p.trim()) return [];
  const segs = p.split('/');
  if (/[\\:<>\0]/.test(p) || path.posix.isAbsolute(p) || segs.some((s) => s === '' || s === '.' || s === '..' || DEVICE.test(s))) {
    return [`artifact: path must be relative to the run, with forward slashes and no empty, ., .. or device-name segment, got ${JSON.stringify(p)}`];
  }
  if (MUTABLE.includes(p.toLowerCase())) return [`artifact: path ${p} changes during the run and cannot be pinned`];
  return [];
}

/** sha256 of a file, read in 1 MiB chunks so a large binary never sits in memory whole. */
function sha256File(f) {
  const h = createHash('sha256');
  const buf = Buffer.alloc(1 << 20);
  const fd = fs.openSync(f, 'r');
  try { let n; while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(n === buf.length ? buf : buf.subarray(0, n)); } finally { fs.closeSync(fd); }
  return h.digest('hex');
}

/** The file of an artifact path, or an error: it exists, is a file, and its real path stays inside the run. */
function artifactFile(run, p) {
  const f = path.join(run, ...p.split('/'));
  if (!fs.existsSync(f)) return { missing: true, err: `artifact ${p}: does not exist under the run` };
  const root = fs.realpathSync(run);
  const real = fs.realpathSync(f);
  if (real !== root && !real.startsWith(root + path.sep)) return { err: `artifact ${p}: leaves the run through a link` };
  // Same file, any spelling or link: compared by identity (device and inode), not by path text.
  const id = (x) => { const s = fs.statSync(x, { bigint: true }); return `${s.dev}:${s.ino}`; };
  for (const m of MUTABLE) {
    const mf = path.join(root, m);
    if (fs.existsSync(mf) && id(mf) === id(real)) return { err: `artifact ${p}: is ${m}, which changes during the run and cannot be pinned` };
  }
  if (!fs.statSync(f).isFile()) return { err: `artifact ${p}: not a file` };
  return { file: f };
}

/** File errors of an artifact entry against the run; a local file absent on this machine is not one. */
function artifactFileErrors(run, entry) {
  try {
    const a = artifactFile(run, entry.path);
    if (a.missing && entry.local === true) return [];
    if (a.err) return [a.err];
    const got = sha256File(a.file);
    return got === entry.sha256 ? [] : [`artifact ${entry.path}: sha256 differs (file has ${got})`];
  } catch (e) { return [`artifact ${entry.path}: cannot be read (${e.code ?? e.message})`]; }
}

// A repository can see several commits, pushes and PRs in one run (fix rounds, plan-B slices), so their target carries
// a key that `has` can tell apart. Other actions keep `<repo key>#<pr>/<thread or comment id>`.
export const TARGET_KEYS = [
  { actions: ['commit'], form: '<repo>@<branch>#<change>', re: /^[^@#\s]+@[^@\s]+#[^#\s]+$/ }, // the last '#' ends the branch
  { actions: ['push'], form: '<repo>@<branch>@<sha>', re: /^[^@#\s]+@[^@#\s]+@[0-9a-f]{7,40}$/i },
  { actions: ['pr', 'pr-create'], form: '<repo>@<branch>', re: /^[^@#\s]+@[^@#\s]+$/ },
];

// The contract's evidence `kind` (how the record was obtained). The line's own `kind` is the record kind, so the
// value is stored as evidence_kind; append accepts either name.
export { EVIDENCE_KINDS, expandLine }; // defined in expand.mjs (plan 069), a leaf the readers share

export const STATE_KEYS =['playbook', 'subject', 'run', 'previous', 'status', 'next', 'started', 'elapsed_min', 'stop_at_min', 'route', 'repos', 'handoff'];
export const STATUS = ['active', 'waiting-human', 'waiting-review', 'blocked', 'done', 'partial', 'abandoned'];
export { CLOSED }; // the one list is in layout.mjs (R-SSOT-01)
const REPO_KEYS = ['base', 'anchor', 'worktree'];

// Credential shapes that must never reach the ledger; the caller redacts before appending.
export const CREDENTIAL = [/\b(?:Bearer|Basic)\s+[A-Za-z0-9+/_.=-]{12,}/, /\beyJ[\w-]{4,}\.[\w-]{4,}\.[\w-]*/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\/\/[^/\s:@]+:[^/\s@]+@/];

// A deviation is cited by its own id, so a sheet's Defaults taken and deviations line can list it.
export const DEVIATION_ID = /^E-[A-Za-z0-9][A-Za-z0-9.-]*-dev-[1-9]\d*$/;

function typeOk(type, v) {
  if (type === STR) return typeof v === 'string' && v.trim() !== '';
  if (type === NUM) return Number.isInteger(v) && v >= 0;
  if (type === ID) return (typeof v === 'string' && v.trim() !== '') || Number.isInteger(v);
  if (type === LIST) return Array.isArray(v) && v.every((x) => typeof x === 'string');
  return true;
}

function typeName(type) {
  return type === LIST ? 'a list of strings' : type === NUM ? 'a non-negative integer' : type === ID ? 'a string or an integer' : 'a non-empty string';
}

/** An evidence entry may name its kind as `kind` (the contract's word) or `evidence_kind` (the stored field). */
function evidenceKindErrors(entry) {
  const errs = [];
  const given = Object.hasOwn(entry, 'kind') && entry.kind !== 'evidence' ? entry.kind : undefined;
  if (given !== undefined && !EVIDENCE_KINDS.includes(given)) errs.push(`evidence: kind must be one of ${EVIDENCE_KINDS.join(', ')} (or evidence), got ${given}`);
  if (Object.hasOwn(entry, 'evidence_kind') && !EVIDENCE_KINDS.includes(entry.evidence_kind)) errs.push(`evidence: evidence_kind must be one of ${EVIDENCE_KINDS.join(', ')}`);
  if (given !== undefined && Object.hasOwn(entry, 'evidence_kind') && given !== entry.evidence_kind) errs.push(`evidence: kind ${given} and evidence_kind ${entry.evidence_kind} differ`);
  return errs;
}

// Gate honesty (plan 002-v0.3 §3): a passing gate never cites a run file that is not there. A token of the gate's
// evidence names a run file when it starts with <run>/, when its first segment is a run folder, or when it is the bare
// name of a known run artifact; never by extension alone. Tokens with a colon (URLs, absolute paths, <repo>:<path>),
// globs and paths leaving the run are not run files. Only the newest line of each gate id is judged. The names are the
// layout's (layout.mjs, plan 012), never a list of this file.
const RUN_DIRS = CITABLE_DIRS;
const RUN_FILES = CITABLE_FILES;

// A file named only to say it is absent ("no X", "without X", "X: none", "X absent", "X missing", "absent: X") is prose, not a
// citation (plan 004 §7 item 3). The negation must touch the token, inside its clause (split on , and ;).
const NEG_BEFORE = /(?:^|\s)(?:no|without|absent:?)\s*$/i;
const NEG_AFTER = /^\s*:?\s*(?:none|absent|missing|not (?:present|written|found)|does not exist)\b/i;

function citedRunFiles(text) {
  const out = [];
  for (const clause of String(text).split(/[,;]+/)) {
    const re = /\S+/g;
    let m;
    while ((m = re.exec(clause))) {
      const before = clause.slice(0, m.index);
      const afterText = clause.slice(m.index + m[0].length);
      const f = runFileOf(m[0]);
      if (!f) continue;
      if (NEG_BEFORE.test(before) || NEG_AFTER.test(afterText)) continue;
      out.push(f);
    }
  }
  return out;
}

function runFileOf(raw) {
  let tok = raw.replace(/^[`'"([]+|[`'")\].:]+$/g, '');
  const inRun = tok.startsWith('<run>/');
  tok = tok.replace(/^<run>\//, '').replace(/#.*$/, '').replace(/:\d+(?:-\d+)?$/, '');
  if (!tok || tok.includes(':') || /[*?<>$]/.test(tok) || path.isAbsolute(tok)) return null;
  const segs = tok.split('/').filter(Boolean);
  if (!segs.length || segs.includes('..')) return null;
  const named = inRun || (segs.length > 1 || tok.endsWith('/') ? RUN_DIRS.includes(segs[0]) : RUN_FILES.includes(tok));
  return named ? segs.join('/') + (tok.endsWith('/') ? '/' : '') : null;
}

// Evidence ids a gate cites (plan 004 §7, iteration 4): each needs an evidence line of that id, or of an id in its
// family (E-P1.9 is met by E-P1.9-1), or a gate line it names: E-<gate id> is that gate's own line and a valid citation
// anywhere (plan 004 §8). A range E-X..E-Y is met when both ends are. File names (E-S2.1.md) are not ids.
function citedEvidenceIds(text) {
  const out = [];
  for (const raw of String(text).split(/[\s,;()]+/)) {
    for (const part of raw.split(/\.\.(?=E-)/)) {
      const tok = part.replace(/^[`'"[]+|[`'"\].:]+$/g, '');
      if (!/^E-[A-Za-z0-9][A-Za-z0-9.-]*$/.test(tok) || /\.[a-z]{2,5}$/.test(tok)) continue;
      out.push(tok.replace(/[.-]+$/, ''));
    }
  }
  return out;
}

function gateHonestyErrors(run, entries, state) {
  const errs = [];
  const pruned = Boolean(state?.pruned); // a pruned run (plan 039) no longer holds the evidence its gates cite
  const newest = new Map();
  for (const e of entries) if (e.kind === 'gate') newest.set(e.id, e); // a later fail or corrected pass supersedes
  const ids = entries.filter((e) => (e.kind === 'evidence' || e.kind === 'step') && typeof e.id === 'string').map((e) => e.id);
  // A local artifact (machine-local binary, plan 005 D7) may be absent on this machine; its newest line vouches for it.
  const newestArtifact = new Map();
  for (const e of entries) if (e.kind === 'artifact' && typeof e.path === 'string') newestArtifact.set(e.path, e);
  const localAbsentOk = (f) => newestArtifact.get(f)?.local === true;
  const gates = new Set(entries.filter((e) => e.kind === 'gate' && typeof e.id === 'string').map((e) => `E-${e.id}`));
  for (const e of entries) if (isSnapshotGate(e)) gates.add(`E-${e.id}-snap`); // a waiting gate is its own snapshot (plan 069)
  for (const e of newest.values()) {
    if (e.result !== 'pass' || typeof e.evidence !== 'string') continue;
    if (!pruned) for (const f of citedRunFiles(e.evidence)) {
      const p = path.join(run, f);
      if (!fs.existsSync(p)) { if (!localAbsentOk(f)) errs.push(`${LEDGER}:${e.line}: gate ${e.id} passes citing ${f}, which does not exist under the run; write it or record the gate as fail`); }
      else if (fs.statSync(p).isFile() && fs.statSync(p).size === 0) errs.push(`${LEDGER}:${e.line}: gate ${e.id} passes citing ${f}, which is empty; write its content or record the gate as fail`);
    }
    for (const id of citedEvidenceIds(e.evidence)) {
      if (gates.has(id) || ids.some((x) => x === id || x.startsWith(id + '-'))) continue;
      errs.push(`${LEDGER}:${e.line}: gate ${e.id} passes citing evidence id ${id}, which no evidence line or gate line has; append it or record the gate as fail`);
    }
  }
  return errs;
}

function strings(v, out = []) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
}

const ASK_KINDS = ['decision', 'question', 'approval'];
const isText = (v) => typeof v === 'string' && v.trim() !== '';

/** Errors of a waiting gate's structured ask (plan 023 slice 6, the `gate` row): what the owner owes,
 *  so the cockpit shows buttons instead of parsing the sheet's prose. Optional: a sheet alone stays valid. */
export function askErrors(entry) {
  if (!Object.hasOwn(entry, 'ask')) return [];
  if (entry.result !== 'waiting') return ['gate: ask only on a waiting gate'];
  const a = entry.ask;
  if (!a || typeof a !== 'object' || Array.isArray(a)) return ['gate: ask must be an object'];
  const errs = [];
  if (!ASK_KINDS.includes(a.kind)) errs.push(`gate: ask.kind must be one of ${ASK_KINDS.join(', ')}`);
  if (!isText(a.question)) errs.push('gate: ask.question must be a non-empty string');
  if (!Object.hasOwn(a, 'items')) return errs;
  if (!Array.isArray(a.items)) return [...errs, 'gate: ask.items must be a list'];
  const ns = new Set();
  a.items.forEach((it, i) => {
    const at = `gate: ask.items[${i}]`;
    if (!it || typeof it !== 'object') { errs.push(`${at} must be an object`); return; }
    if (!Number.isInteger(it.n) || it.n < 1) errs.push(`${at}.n must be a positive integer`);
    else if (ns.has(it.n)) errs.push(`${at}.n ${it.n} repeats`); else ns.add(it.n);
    if (!isText(it.title)) errs.push(`${at}.title must be a non-empty string`);
    if (!Array.isArray(it.choices) || it.choices.length < 2) { errs.push(`${at}.choices needs at least 2 choices`); return; }
    const letters = new Set();
    it.choices.forEach((c, j) => {
      if (typeof c?.letter !== 'string' || !/^[A-Z]$/.test(c.letter)) errs.push(`${at}.choices[${j}].letter must be one capital letter`);
      else if (letters.has(c.letter)) errs.push(`${at}.choices letter ${c.letter} repeats`); else letters.add(c.letter);
      if (!isText(c?.text)) errs.push(`${at}.choices[${j}].text must be a non-empty string`);
    });
    if (Object.hasOwn(it, 'recommended') && !letters.has(it.recommended)) errs.push(`${at}.recommended ${it.recommended} is not one of its letters`);
  });
  return errs;
}

/** Plan 085 D13: the format-only findings of one entry, the checks that grade a line's form and neither its outcome nor a
 *  safety rule (a boolean flag, the form of a dispatch ID or a deviation ID, a late line that claims a departure). They are
 *  warnings: append prints and records them and still writes the line; validate does not fail on them. */
export function entryWarnings(kind, entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
  const w = [];
  if ((kind === 'step' || kind === 'gate') && Object.hasOwn(entry, 'back') && typeof entry.back !== 'boolean') w.push(`${kind}: back must be true or false`);
  // Plan 081 F5b: the dispatch's ID lives on its step line (beside agent, brief, report), no `subagents/<name>-id.txt` file; resume reads it with `has`.
  if (kind === 'step' && Object.hasOwn(entry, 'agent_id')) {
    if (typeof entry.agent_id !== 'string' || !/^\S+$/.test(entry.agent_id)) w.push('step: agent_id must be the non-empty ID the dispatch returned (a string, no whitespace)');
    if (!(typeof entry.agent === 'string' && entry.agent)) w.push('step: agent_id goes beside agent (the subagent\'s name) on the step line that records its return');
  }
  // Plan 073: a line written after the fact is `late: true`, no departure from the playbook (no deviation id, no sheet row).
  if ((kind === 'step' || kind === 'gate') && Object.hasOwn(entry, 'late') && typeof entry.late !== 'boolean') w.push(`${kind}: late must be true or false`);
  if (entry.late === true && entry.deviation === true) w.push(`${kind}: late: true and deviation: true on one line; a line written late is no departure: keep late, or write the departure on its own line`);
  if (kind === 'step' && entry.deviation === true && !(typeof entry.id === 'string' && DEVIATION_ID.test(entry.id))) w.push(`step: deviation: true needs id E-<step>-dev-<n>, got ${entry.id ?? 'none'}`);
  return w;
}

/** Errors of one entry (without ts and kind) for a kind; [] when valid. */
export function checkEntry(kind, entry) {
  const spec = KINDS[kind];
  if (!spec) return [`unknown kind ${kind} (one of ${Object.keys(KINDS).join(', ')})`];
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return ['the entry must be a JSON object'];
  const errs = [];
  if (Object.hasOwn(entry, 'ts')) errs.push('ts is added by the script, never by the caller');
  if (kind === 'evidence') errs.push(...evidenceKindErrors(entry));
  else if (Object.hasOwn(entry, 'kind') && entry.kind !== kind) errs.push(`kind ${entry.kind} differs from ${kind}`);
  if (spec.anyOf && !spec.anyOf.some((f) => Object.hasOwn(entry, f))) errs.push(`${kind}: missing field ${spec.anyOf.join(' or ')}`);
  for (const f of spec.anyOf ?? []) {
    if (Object.hasOwn(entry, f) && !typeOk(spec.types[f], entry[f])) errs.push(`${kind}: field ${f} must be ${typeName(spec.types[f])}`);
  }
  for (const f of spec.required) {
    if (!Object.hasOwn(entry, f)) { errs.push(`${kind}: missing field ${f}`); continue; }
    if (!typeOk(spec.types[f], entry[f])) errs.push(`${kind}: field ${f} must be ${typeName(spec.types[f])}`);
    else if (spec.enums?.[f] && !spec.enums[f].includes(entry[f])) errs.push(`${kind}: field ${f} must be one of ${spec.enums[f].join(', ')}`);
  }
  // Hyper mode (playbooks/_shared/hyper.md §2): what the mode answers is standing, so no reader takes it for the owner's reply.
  if (kind === 'answer') {
    if (entry.sheet === 'hyper' && (entry.item === 'mode' || (Array.isArray(entry.items) && entry.items.includes('mode'))) && entry.standing !== true) errs.push('answer: a hyper mode line must have standing: true');
    if (entry.assumed === true && entry.standing !== true) errs.push('answer: assumed: true needs standing: true (only the mode assumes)');
    if (entry.assumed === true && !(typeof entry.option === 'string' && entry.option.trim())) errs.push('answer: assumed: true needs the option taken, as option');
  }
  if (kind === 'side_effect' && Object.hasOwn(entry, 'answer') && !(typeof entry.answer === 'string' && /^[^/\s]+\/[^/\s]+$/.test(entry.answer))) errs.push(`side_effect: answer must be <sheet>/<item> (shared/outward.md §5), got ${JSON.stringify(entry.answer)}`);
  if (kind === 'side_effect' && typeof entry.action === 'string' && typeof entry.target === 'string') {
    const key = TARGET_KEYS.find((k) => k.actions.includes(entry.action.toLowerCase()));
    if (key && !key.re.test(entry.target)) errs.push(`side_effect: ${entry.action} target must be ${key.form}, got ${entry.target}`);
  }
  if (kind === 'artifact') {
    errs.push(...artifactPathErrors(entry.path));
    if (typeof entry.sha256 === 'string' && !SHA256.test(entry.sha256)) errs.push('artifact: sha256 must be 64 lower-case hex characters');
    if (Object.hasOwn(entry, 'local') && typeof entry.local !== 'boolean') errs.push('artifact: local must be true or false');
    if (Object.hasOwn(entry, 'bytes') && !(Number.isInteger(entry.bytes) && entry.bytes >= 0)) errs.push('artifact: bytes must be a non-negative integer');
    // A text record over 100 KB stays on the machine too (plan 070 D7): its line carries the size the artifacts sync saw.
    if (entry.local === true && typeof entry.path === 'string' && !LOCAL_EXT.includes(path.posix.extname(entry.path).slice(1)) && !(entry.bytes > BIG_TEXT)) { // case-sensitive, as git matches
      errs.push(`artifact: local: true is only for files the Vault ignores (${LOCAL_EXT.map((e) => `.${e}`).join(', ') || `none: ${IGNORE_TEMPLATE} unreadable`}) or a text file over ${BIG_TEXT} bytes (bytes), got ${entry.path}`);
    }
  }
  if (kind === 'answer' && Array.isArray(entry.items) && (!entry.items.length || !entry.items.every((x) => typeOk(ID, x)))) errs.push('answer: items must be a non-empty list of item ids');
  // A step may carry its own evidence record (plan 069): one line instead of an evidence line and a step line.
  if (kind === 'step' && Object.hasOwn(entry, 'evidence')) {
    const ev = entry.evidence;
    if (!ev || typeof ev !== 'object' || Array.isArray(ev)) errs.push('step: evidence must be an object with id, claim, status and artifact');
    else errs.push(...checkEntry('evidence', ev).map((x) => `step ${x}`));
  }
  if (kind === 'gate') errs.push(...askErrors(entry));
  // Plan 081 F5b: the dispatch's ID lives on its step line (beside agent, brief, report), no `subagents/<name>-id.txt` file; resume reads it with `has`.
  // Plan 073: a line written after the fact is `late: true`, no departure from the playbook (no deviation id, no sheet row).
  if (Object.hasOwn(entry, 'state')) errs.push(...stateFieldErrors(kind, entry.state));
  if (strings(entry).some((s) => CREDENTIAL.some((re) => re.test(s)))) errs.push(`${kind}: a value looks like a credential; redact it before appending`);
  return errs;
}

/** Plan 073: the state.yaml keys a run changes as it goes ride on the step or gate line that changes them,
 *  so `append` writes them and no hand rewrite or separate validate follows. The keys written once, `next`
 *  (its own field), `repos` and `handoff` (nested) stay out. */
export const LINE_STATE = { status: STR, route: STR, estimate_min: NUM, fix_estimate_min: NUM, stop_at_min: NUM, slice: ID };
function stateFieldErrors(kind, st) {
  // Plan 085 S5: step lines are optional, so any line kind may carry the state keys its moment changes.
  if (!st || typeof st !== 'object' || Array.isArray(st)) return [`${kind}: state must be an object of ${Object.keys(LINE_STATE).join(', ')}`];
  const errs = [];
  for (const [k, v] of Object.entries(st)) {
    if (!Object.hasOwn(LINE_STATE, k)) errs.push(`${kind}: state: ${k} is not a key a line may set (${Object.keys(LINE_STATE).join(', ')})`);
    else if (!typeOk(LINE_STATE[k], v)) errs.push(`${kind}: state: ${k} must be ${typeName(LINE_STATE[k])}`);
    else if (k === 'status' && !STATUS.includes(v)) errs.push(`${kind}: state: status must be one of ${STATUS.join(', ')}, got ${v}`);
  }
  return errs;
}

export function readLedger(run) {
  const file = path.join(run, LEDGER);
  if (!fs.existsSync(file)) return { file, text: '', entries: [], errors: [] };
  const text = fs.readFileSync(file, 'utf8');
  const entries = []; const errors = [];
  const rows = text.split('\n');
  if (rows.at(-1) === '') rows.pop();
  else if (rows.length) errors.push(`${LEDGER}:${rows.length}: partial last line (no newline)`);
  rows.forEach((raw, i) => {
    const n = i + 1;
    let o;
    try { o = JSON.parse(raw); } catch { errors.push(`${LEDGER}:${n}: not a JSON object`); return; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) { errors.push(`${LEDGER}:${n}: not a JSON object`); return; }
    const { ts, kind, ...rest } = o;
    if (typeof ts !== 'string' || Number.isNaN(Date.parse(ts))) errors.push(`${LEDGER}:${n}: missing or invalid ts`);
    for (const e of checkEntry(kind, rest)) errors.push(`${LEDGER}:${n}: ${e}`);
    entries.push(...expandLine({ line: n, ...o }));
  });
  return { file, text, entries, errors };
}

/** A waiting gate line is its own snapshot (plan 069): it gets `snap` with the run's clock, its stop
 *  and the side effects by action up to that line, so no `E-<gate>-snap` evidence line is written. A given snap is kept. */
function stampSnapshots(run, objs, session) {
  const gates = objs.filter(isSnapshotGate);
  if (!gates.length) return;
  let state = null;
  try { state = parse(fs.readFileSync(path.join(run, STATE), 'utf8')); } catch { /* no state: counts only */ }
  const prior = readLedger(run).entries;
  for (const g of gates) {
    const before = [...prior, ...objs.slice(0, objs.indexOf(g)).flatMap(expandLine)];
    const side = {};
    for (const e of before) if (e.kind === 'side_effect' && typeof e.action === 'string') side[e.action] = (side[e.action] ?? 0) + 1;
    // The departures since the go-ahead (the first `answer` line of sheet go-ahead or plan; the whole run before one): a tool fact the
    // sheet's "none" cites instead of its own check.
    const goAt = before.findIndex((e) => e.kind === 'answer' && ['go-ahead', 'plan'].includes(e.sheet));
    const snap = { side_effects: side, deviations: before.slice(goAt + 1).filter((e) => e.deviation === true).length };
    if (state && !Number.isNaN(Date.parse(String(state.started)))) snap.elapsed_min = activeMinutes([...before, g], state.started, g.ts, session);
    const stop = Number(state?.stop_at_min);
    if (state?.stop_at_min != null && Number.isInteger(stop)) snap.stop_at_min = stop;
    g.snap = snap;
  }
}

// Plan 081 F3: `stop_at_min` is stamped by `append`, never computed by the agent. Where the go-ahead passes
// (the first `pass` gate line after an answer on sheet go-ahead or plan) or, for the playbooks with no go-ahead gate, on the
// scope line (the step line that sets `estimate_min`), and again on ticket-tester's G-FIX pass line that carries its own `fix_estimate_min`: the run's clock at that line + 1.5 x the estimate (the fix's, on that line), rounded up. A line that
// gives its own `stop_at_min` keeps it; a run with no estimate gets none.
const GO_AHEAD_SHEETS = ['go-ahead', 'plan'];
const SCOPE_LINE_PLAYBOOKS = ['pr-review', 'ticket-tester'];
// ticket-tester's fix sheet (assets/fix-sheet.md, gate G-FIX): its pass line carries the fix's own `fix_estimate_min` (the run's `estimate_min` stays its
// scope estimate, beside its total elapsed time) and restamps the stop from it (fix-to-green.md §2); a pass line with no fix estimate leaves the stop where it is.
const isFixPass = (o) => o.kind === 'gate' && o.result === 'pass' && (o.sheet === 'fix' || o.id === 'G-FIX') && typeof o.state?.fix_estimate_min === 'number';
function stampStop(run, objs, session) {
  let st;
  try { st = parse(fs.readFileSync(path.join(run, STATE), 'utf8')); } catch { return; }
  if (!st || Number.isNaN(Date.parse(String(st.started)))) return;
  const scopeLine = SCOPE_LINE_PLAYBOOKS.includes(st.playbook);
  const prior = readLedger(run).entries;
  let estimate = typeof st.estimate_min === 'number' ? st.estimate_min : null;
  for (const [i, o] of objs.entries()) {
    if (typeof o.state?.estimate_min === 'number') estimate = o.state.estimate_min;
    const fixPass = st.playbook === 'ticket-tester' && isFixPass(o);
    const basis = fixPass ? o.state.fix_estimate_min : estimate; // the fix's own estimate on its pass line, else the run's scope estimate
    if ((o.kind !== 'step' && o.kind !== 'gate') || Object.hasOwn(o.state ?? {}, 'stop_at_min') || !(basis > 0)) continue;
    const before = [...prior, ...objs.slice(0, i).flatMap(expandLine)];
    let hit;
    if (scopeLine) hit = (o.kind === 'step' && typeof o.state?.estimate_min === 'number') || fixPass;
    else {
      // Under hyper (hyper.md §2) the pass line precedes its standing answers in the batch: a pass gate whose own `sheet` is the
      // go-ahead's, or any go-ahead answer elsewhere in this batch, counts as the go-ahead; the first such pass stamps, once.
      const isGoAnswer = (e) => e.kind === 'answer' && GO_AHEAD_SHEETS.includes(e.sheet);
      const goAt = before.findIndex(isGoAnswer);
      const passed = (e) => e.kind === 'gate' && e.result === 'pass';
      const stamped = before.some((e) => e.state && Object.hasOwn(e.state, 'stop_at_min'));
      const goAhead = goAt >= 0 ? !before.slice(goAt + 1).some(passed) : GO_AHEAD_SHEETS.includes(o.sheet) || (o.sheet == null && !before.some(passed) && objs.some((x) => expandLine(x).some(isGoAnswer)));
      hit = o.kind === 'gate' && o.result === 'pass' && !stamped && goAhead;
    }
    if (hit) o.state = { ...o.state, stop_at_min: Math.ceil(activeMinutes([...before, o], st.started, o.ts, session) + 1.5 * basis) };
  }
}

function requireRun(run) {
  if (!run || !fs.existsSync(run) || !fs.statSync(run).isDirectory()) throw new Error(`no run folder at ${run}`);
}

/** Append one entry; returns the written object. Throws on a refused entry or an unsafe ledger. Each line carries the
 *  harness session that wrote it (`session`, from CLAUDE_CODE_SESSION_ID unless the entry has one), so a reader can
 *  tie a run to the sessions that worked on it (plan 010 gap G3). */
export function append(run, kind, entry, opts = {}) {
  const [obj] = appendMany(run, [{ kind, entry }], opts);
  return obj;
}

// Plan 081 F5a: a line that names `repo` and leaves `sha` out gets the HEAD of that repository's checkout, the
// `worktree` of state.yaml `repos.<repo>`, from git. A repository the state lacks, or git cannot read, is left alone. Not a
// `baseline` line (its required `sha` is the run's base) and not an `evidence` line (one may record a base run).
const SHA_FILLED = ['step', 'gate', 'review'];
function repoHead(run, repo) {
  try {
    const wt = parse(fs.readFileSync(path.join(run, STATE), 'utf8'))?.repos?.[repo]?.worktree;
    return typeof wt === 'string' && wt && fs.existsSync(wt) ? gitIn(wt, 'rev-parse', 'HEAD').trim() : null;
  } catch { return null; }
}

// Plan 060 slice 2: an answer line is the owner's words. Checked at append only, never at validate: transcripts are
// deleted after 30 days. The projects directory is `transcripts`, else EOS_TRANSCRIPTS_DIR, else ~/.claude/projects;
// under the node test runner with neither given, no real transcript is read (unit tests run offline, [R-TEST-01]).
const defaultTranscripts = () => process.env.EOS_TRANSCRIPTS_DIR ?? (process.env.NODE_TEST_CONTEXT ? null : path.join(os.homedir(), '.claude', 'projects'));
function answerRefusal(run, objs, transcripts = defaultTranscripts(), session, soft = []) {
  const isMode = (o) => o.sheet === 'hyper' && (o.item === 'mode' || (Array.isArray(o.items) && o.items.includes('mode')));
  const lines = objs.filter((o) => o.kind === 'answer' && (o.standing !== true || isMode(o)));
  // Stays a refusal (plan 085 D13 keeps the safety refusals): checks.mjs hyperOn unlocks the push and the PR on this line alone (R-OUT-01).
  for (const o of lines) if (isMode(o) && !HYPER_WORDS.test(o.verbatim)) throw new Error(`hyper mode line refused: its verbatim holds no trigger phrase of shared/hyper.md (its Read when line lists them): ${JSON.stringify(o.verbatim.slice(0, 80))}; a passing mention asks for nothing`);
  if (!lines.length || !transcripts) return;
  const written = readLedger(run).entries;
  const words = new Map();
  for (const o of lines) {
    if (!words.has(o.session)) { const f = findSessionFile(transcripts, o.session); words.set(o.session, f ? ownerWords(fs.readFileSync(f, 'utf8').split('\n')) : null); }
    const all = words.get(o.session);
    if (!all) {
      // This session's own transcript not found (a host that keeps none): kept as unverified, and run-audit counts it.
      // A line naming another session must name one whose transcript exists: an answer given there is read there.
      if (o.session && o.session !== session) throw new Error(`answer ${o.sheet}/${o.item ?? (o.items ?? []).join(",")} refused: its session ${String(o.session).slice(0, 8)} has no transcript; name the session where the owner answered, or leave session out for this one`);
      o.unverified = true; continue;
    }
    // Only a sheet's gate already written counts: a gate line appended in the same batch as its answer is late, not a bar.
    const gate = written.filter((e) => e.kind === 'gate' && e.result === 'waiting' && e.sheet === o.sheet).at(-1);
    const since = gate ? Date.parse(gate.ts) : -Infinity;
    const turns = all.filter((w) => !(Date.parse(w.ts) < since));
    if (verbatimFound(o.verbatim, turns)) continue;
    const near = turns.at(-1)?.text ?? all.at(-1)?.text;
    throw new Error(`answer ${o.sheet}/${o.item ?? (o.items ?? []).join(",")} refused: its verbatim is in no owner turn of session ${String(o.session).slice(0, 8)}${gate ? ` after the ${o.sheet} sheet` : ''}; quote the owner's words, or name the session where they answered in the line's session field${near ? `; nearest: ${JSON.stringify(near.slice(0, 120))}` : ''}`);
  }
}

/** A file the owner reads: under `sheets/`, or the run's `final-message.md` or `report.md`; any other file in the run is not. A file outside the run is, unless its folder is a record folder (`ship/`, `evidence/`, `verification/`, `work/`, `subagents/`). */
function ownerFacing(run, f) {
  // Both sides through realpath: a run named by its 8.3 short name or a junction is the same folder (plan 069 r2 review).
  const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
  const rel = path.relative(real(run), real(f)).split(path.sep);
  if (rel[0] === '..' || path.isAbsolute(rel.join('/'))) return !['ship', 'evidence', 'verification', 'work', 'subagents'].includes(path.basename(path.dirname(path.resolve(f))));
  return rel[0] === 'sheets' || (rel.length === 1 && ['final-message.md', 'report.md'].includes(rel[0]));
}

/** The render check of `checks.mjs render` on each file: a placeholder, `undefined`, a literal `\n`, an empty label or a
 *  credential the owner or a host would read. One string per problem; any refuses the append. */
function renderFailures(files) {
  return files.flatMap((f) => renderProblems(fs.readFileSync(f, 'utf8')).map((x) => `${path.basename(f)} ${x}`));
}

/** The label check of `checks.mjs labels` on each file the owner reads, against the ledger plus the lines about to be
 *  written (a sheet may cite the snapshot of its own append). Plan 076 slice 6 (gates-and-evidence GE-01): it grades a
 *  line's form, not an outcome, so it is a report, never a refusal; gate honesty and completeness check that what a gate
 *  cites exists. Labels are for what the owner reads: a body that leaves the machine (`ship/`) and a record
 *  (`evidence/`, `verification/`, `work/`) get none (plan 069 eval: records were 18 of the label refusals). */
function labelFindings(run, objs, files) {
  const read = files.filter((f) => ownerFacing(run, f));
  if (!read.length) return [];
  const entries = [...readLedger(run).entries, ...objs];
  const known = ledgerIds(entries); const kinds = ledgerKinds(entries);
  return read.flatMap((f) => labelProblems(fs.readFileSync(f, 'utf8'), known, kinds).map((x) => `${path.basename(f)} line ${x.line}: ${x.why}: ${x.text}`));
}

const snapLines = (objs) => objs.filter((o) => o.snap).map((o) => `snap: E-${o.id}-snap elapsed_min ${o.snap.elapsed_min ?? '?'} · stop_at_min ${o.snap.stop_at_min ?? '?'} · deviations ${o.snap.deviations ?? '?'} · side_effects ${Object.entries(o.snap.side_effects ?? {}).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`);

/** Plan 073: at hand-back (the final message written), the evidence no reader cites; a warning, never a fail. */
function uncitedWarning(run) {
  if (!fs.existsSync(path.join(run, 'final-message.md'))) return null;
  try {
    const un = uncitedEvidence(run, readLedger(run).entries);
    return un.length ? `warning: uncited evidence: ${un.join(', ')} (cite each where a reader needs it, or write none next time)` : null;
  } catch { return null; }
}

/** Plan 083 S4 (R-ART-01): one warning per record that still cites a refuted evidence ID, unchanged since; never a fail. */
function refutedWarnings(run) {
  try {
    return refutedCitations(run, readLedger(run).entries).map((x) => `warning: ${x.file} cites ${x.id}, refuted at ${x.refutedAt}, and is unchanged since: add its correction line citing ${x.id}`);
  } catch { return []; }
}

/** The books an append keeps: the validate result, the uncited-evidence warning at hand-back and the
 *  budget line, as stdout lines, never an exit code. */
export function booksLines(run) {
  const out = [];
  let errs;
  try { errs = validateRun(run); } catch (e) { errs = [`validate could not run: ${e.message}`]; } // the lines are written: never turn that into a failing exit
  out.push(errs.length ? `validate: ${errs.length} problem(s)` : 'validate: valid', ...errs);
  const un = uncitedWarning(run);
  if (un) out.push(un);
  out.push(...refutedWarnings(run));
  try {
    const state = parse(fs.readFileSync(path.join(run, STATE), 'utf8'));
    const b = budget(state, new Date(), { entries: readLedger(run).entries, session: process.env.CLAUDE_CODE_SESSION_ID ?? process.env.CLAUDE_SESSION_ID });
    out.push(`budget: elapsed_min ${b.elapsed_min} · stop_at_min ${b.stop_at_min ?? '~'}${b.exceeded ? ' · over the stop (X-BUDGET)' : ''}`);
  } catch (e) { out.push(`budget: not available (${e.message})`); }
  return out;
}

/** Plan 081 F5b: the two lines an agent used to read the ledger and state.yaml back for: the processes still up (pid or task_id
 *  with the command), and the last step, the last gate and `next`. Printed at the end of every
 *  append and alone by `open <run>`. */
export function statusLines(run) {
  const { entries } = readLedger(run);
  const last = new Map();
  for (const e of entries) if (e.kind === 'process') last.set(e.pid ?? e.task_id, e);
  const up = [...last.values()].filter((e) => e.event === 'started').map((e) => `${e.pid !== undefined ? 'pid' : 'task'} ${e.pid ?? e.task_id} (${e.command})`);
  const lastOf = (k) => [...entries].reverse().find((e) => e.kind === k);
  const s = lastOf('step'); const g = lastOf('gate');
  let next = '?';
  try { next = String(parse(fs.readFileSync(path.join(run, STATE), 'utf8')).next ?? '?'); } catch { /* the validate line says so */ }
  return [
    `processes: ${up.join(', ') || 'none'}`,
    `last: step ${s ? `${s.step} ${s.result}` : 'none'} · gate ${g ? `${g.id} ${g.result}` : 'none'} · next ${next}`,
  ];
}

const COLLISION_MIN = 30;

/** The run lock as a warning (plan 052 D3, relaxed): the warning line when another session wrote to the run less than
 *  30 minutes before `now`, else null. `lines` are the prepared lines about to be written; any with `takeover: true`, or
 *  none carrying a session, means no warning. Never a refusal: the owner chose to warn only. */
export function collisionWarning(entries, lines, now = new Date()) {
  if (lines.some((o) => o.takeover === true)) return null;
  const mine = new Set(lines.map((o) => o.session).filter(Boolean));
  if (!mine.size) return null;
  let newest;
  for (const e of entries) {
    const t = Date.parse(e.ts);
    if (!e.session || mine.has(e.session) || Number.isNaN(t)) continue;
    const ago = (now.getTime() - t) / 60000;
    if (ago < 0 || ago >= COLLISION_MIN) continue;
    if (!newest || t > newest.t) newest = { t, ago, session: String(e.session) };
  }
  if (!newest) return null;
  return `warning: another session (${newest.session.slice(0, 8)}) wrote to this run ${Math.floor(newest.ago)} min ago; two sessions driving one run collide (plan 052). Continue only if that session stopped, and add takeover: true to your next line.`;
}

/** Validate every entry, then write them all in one append (plan 020): a milestone costs one call, and a refused entry
 *  writes nothing. Each item is { kind, entry }; errors name the 1-based item number as "line N". A collision warning
 *  (collisionWarning) is pushed onto `warnings` when the caller passes that array; it never stops the write. */
export function appendMany(run, items, opts = {}) {
  try { return appendLines(run, items, opts); } catch (e) {
    if (run && fs.existsSync(run)) recordRefusal(run, items, e);
    throw e;
  }
}

// Plan 077 (M2): a refused append leaves one line in <run>/refusals.jsonl, written here and never by the agent, so an audit
// reads which checks stopped the run and why after the transcript is gone. The refusal itself (exit code, message) is unchanged.
export const REFUSALS = 'refusals.jsonl';
const REFUSAL_CHECKS = [
  [/^hyper mode line refused/, 'hyper-mode'],
  [/^answer .* refused: its session/, 'answer-session'], [/^answer .* refused/, 'answer-verbatim'], [/render check failed/, 'render'],
  [/ends with a partial line/, 'partial-line'],
];
/** Plan 085 D13: a finding that used to refuse the append and now reports. One line per finding in refusals.jsonl, `level: 'warning'`,
 *  written by the tool after the line is written; the audit counts refusals without them (tools/eval/collect.mjs refusalCounts). */
function recordWarnings(run, items, soft) {
  try {
    let state = null; try { state = parse(fs.readFileSync(path.join(run, STATE), 'utf8')); } catch { /* no state */ }
    for (const s of soft) {
      const item = s.item ?? (s.index != null ? items[s.index]?.entry : null) ?? items[0]?.entry ?? {};
      const kind = s.item?.kind ?? (s.index != null ? items[s.index]?.kind : null) ?? items[0]?.kind ?? null;
      let problem = String(s.problem).split('\n')[0].trim();
      if (s.check === 'hyper-mode') problem = problem.split(/: ?"|; nearest:/)[0]; // the owner's words are never kept
      const row = { ts: new Date().toISOString(), kind, id: item.id ?? item.step ?? null, check: s.check, problem: scrubRefusalPaths(problem, run, state).slice(0, 300), level: 'warning' };
      fs.appendFileSync(path.join(run, REFUSALS), `${JSON.stringify(row)}\n`);
    }
  } catch { /* the record is a signal for the audit: it never changes the write */ }
}

/** The paths of this machine a refusal line never keeps (plan 077 review): the run's own path goes (what is under it stays
 *  relative), each repository's worktree becomes `<worktree:key>`, the home folder `~`. */
export function scrubRefusalPaths(text, run, state = null) {
  const variants = (p) => [...new Set([String(p), String(p).replace(/\\/g, '/'), String(p).replace(/\//g, '\\')])].filter((v) => v.length > 1).sort((a, b) => b.length - a.length);
  // the path, then a separator (taken with it) or any end that is no name character: `/wt/fe` is not the start of `/wt/fe-be`
  const re = (p) => new RegExp(`${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[\\\\/]|(?![\\w-]))`, 'gi');
  let out = String(text);
  for (const base of variants(run)) out = out.replace(re(base), (m) => (m.length > base.length ? '' : '.'));
  for (const [key, r] of Object.entries(state?.repos ?? {})) if (r?.worktree) for (const wt of variants(r.worktree)) out = out.replace(re(wt), (m) => `<worktree:${key}>${m.length > wt.length ? '/' : ''}`);
  for (const h of variants(os.homedir())) out = out.replace(re(h), (m) => `~${m.length > h.length ? '/' : ''}`);
  return out;
}
function recordRefusal(run, items, err) {
  try {
    const msg = String(err?.message ?? err);
    const body = msg.replace(/^line \d+: /, '');
    const check = REFUSAL_CHECKS.find(([re]) => re.test(body))?.[1] ?? 'fields';
    const n = /^line (\d+): /.exec(msg)?.[1];
    const gateLine = check === 'fields' || check === 'hyper-mode' || check.startsWith('answer') ? null : items.find((x) => x.kind === 'gate');
    const item = (n ? items[Number(n) - 1] : null) ?? gateLine ?? items[0] ?? {};
    const e = item.entry ?? {};
    const lines = body.split('\n');
    let problem = (lines.length > 1 ? lines[1] : lines[0]).trim();
    // The owner's words are never kept: a refused answer or mode line stops at the first quotation.
    if (check.startsWith('answer') || check === 'hyper-mode') problem = problem.split(/: ?"|; nearest:/)[0];
    let state = null; try { state = parse(fs.readFileSync(path.join(run, STATE), 'utf8')); } catch { /* no state: the run path and the home folder are still stripped */ }
    problem = scrubRefusalPaths(problem, run, state);
    const row = { ts: new Date().toISOString(), kind: item.kind ?? null, id: e.id ?? e.step ?? null, check, problem: problem.slice(0, 300) };
    fs.appendFileSync(path.join(run, REFUSALS), `${JSON.stringify(row)}\n`);
  } catch { /* the record is a signal for the audit: it never changes the refusal */ }
}

function appendLines(run, items, opts) {
  const { session = process.env.CLAUDE_CODE_SESSION_ID ?? process.env.CLAUDE_SESSION_ID, check = [], warnings } = opts;
  requireRun(run);
  const soft = []; // D13: findings that report and do not refuse
  const objs = items.map(({ kind, entry }, i) => {
    const mine = [];
    try { return prepare(run, kind, entry, session, mine); } catch (e) { throw new Error(items.length > 1 ? `line ${i + 1}: ${e.message}` : e.message); } finally { soft.push(...mine.map((m) => ({ ...m, index: i }))); }
  });
  stampSnapshots(run, objs, session);
  stampStop(run, objs, session);
  const view = objs.flatMap(expandLine); // what readers will see once written
  const bad = renderFailures(check);
  if (bad.length) throw Object.assign(new Error(`render check failed, nothing appended: ${bad.length} line(s)`), { renderLines: bad });
  const unlabelled = labelFindings(run, view, check);
  answerRefusal(run, objs, opts.transcripts, session, soft); // the source lines: `unverified` must land on what is written
  if (warnings) {
    try { const w = collisionWarning(readLedger(run).entries, objs); if (w) warnings.push(w); } catch { /* a warning never stops the write */ }
    warnings.push(...unlabelled.map((l) => `label: ${l}`), ...soft.map((s) => `warning: ${s.check}: ${s.problem}`));
  }
  const file = path.join(run, LEDGER);
  if (fs.existsSync(file)) {
    const size = fs.statSync(file).size;
    if (size > 0) {
      const fd = fs.openSync(file, 'r'); const b = Buffer.alloc(1);
      fs.readSync(fd, b, 0, 1, size - 1); fs.closeSync(fd);
      if (b[0] !== 0x0a) throw new Error(`${LEDGER} ends with a partial line; run validate and repair it before appending`);
    }
  }
  const buf = Buffer.from(objs.map((o) => JSON.stringify(o) + '\n').join(''), 'utf8');
  const fd = fs.openSync(file, 'a'); // one write in append mode: the lines land whole after every earlier line
  try { fs.writeSync(fd, buf, 0, buf.length); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  recordWarnings(run, items, soft);
  const synced = syncState(run, objs, { cwd: opts.cwd });
  if (synced.error) process.stderr.write(`ledger: appended, but state.yaml not updated: ${synced.error}\n`);
  // A warning, never a refusal: a retry at full context costs more than the line it would fix.
  // A later line of the same batch that carries one counts, because the newest line is what state.yaml shows.
  for (const [i, o] of objs.entries()) if (o.kind === 'gate' && !objs.slice(i).some((x) => x.progress)) process.stderr.write(`ledger: gate ${o.id} has no progress line; the cockpit shows the last one\n`);
  return objs;
}

const STATE_FROM_LINE = ['next', 'progress']; // taken from any line that carries them (plan 085 S5)

/** What a resumed session must not redo, from the ledger alone (state.yaml handoff.do_not_redo): every step and every
 *  gate whose newest line passes, in first-appearance order. Only a line with `back: true` (a playbook's "back to step
 *  N") on an id seen before starts a new pass: what ran after that id's earlier line is to be done again. A gate going
 *  from waiting to pass, a step logged in two lines, or a `loop` count (repro 9/9: attempts within one step) cuts nothing. */
function doneIds(entries) {
  let order = [];
  const gate = new Map();
  for (const e of entries) {
    const id = e.kind === 'step' ? e.step : e.kind === 'gate' ? e.id : null;
    if (typeof id !== 'string' || !id) continue;
    const at = order.indexOf(id);
    if (at >= 0 && e.back === true) order = order.slice(0, at);
    if (!order.includes(id)) order.push(id);
    if (e.kind === 'gate') gate.set(id, e.result);
  }
  return order.filter((id) => !gate.has(id) || gate.get(id) === 'pass');
}
const flowItem = (id) => (/^[A-Za-z][A-Za-z0-9._-]*$/.test(id) && !/^(true|false|null)$/.test(id) ? id : quoted(id));
const quoted = (v) => `"${String(v).replace(/[\x00-\x1f\x7f]+/g, ' ').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/** Silence longer than this is a break whoever writes next: a resumed session may keep its id. No gap between two ledger
 *  lines of the 63 eval runs passed 9 minutes (2026-11-08), so two hours leaves room for a long check. */
const LONG_SILENCE_MS = 2 * 60 * 60000;
export const ownerReplied = (e) => e.kind === 'answer' && e.standing !== true && e.item !== 'revoked';

/** The owner's waits in a run's ledger lines (plan 087): each `waiting` gate until the owner's real reply (`ownerReplied`) or
 *  the next gate line that is not `waiting`, whichever comes first; a `waiting` line while one is open does not restart it
 *  (the wait counts under the first gate's id). A line with no
 *  time and a late line (plan 073: its time is when it was written) are skipped. `to` is null for a wait still open at the last
 *  line. The cockpit's "waited for you" (its snapshot keeps `standing` and `late` on each event for this) and `collect.mjs`'s
 *  `gate_waits` both read it, so the two agree. */
export function gateWaitSpans(entries) {
  const out = [];
  let open = null;
  for (const e of entries ?? []) {
    const at = Date.parse(e.ts);
    if (e.late === true || !Number.isFinite(at)) continue;
    if (e.kind === 'gate' && e.result === 'waiting') { open ??= { id: e.id, from: at }; continue; }
    if (open && (ownerReplied(e) || e.kind === 'gate')) { out.push({ ...open, to: at }); open = null; }
  }
  if (open) out.push({ ...open, to: null });
  return out;
}

/** The run's clock: minutes from `started` to `end`, less the time nobody could work on the run: the gap
 *  after a `waiting` gate line, the gap before a session new to the run takes over, and any silence past two hours. Without
 *  this a run resumed the next day was over budget at its first check. `session` is the session asking, for the stretch
 *  from the last line to `end`. A shorter silence counts as work, so a long check spends budget; two sessions taking turns
 *  are no break, so the clock keeps running for them. The gap that ends at the owner's answer is a wait too, even when the
 *  stop to ask was not written as a waiting gate (a bug-resolution run, 2026-11-10: 47 min of the owner's reply counted as work);
 *  a standing answer and a revoke are written without a wait, so the time before them still counts. */
export function activeMinutes(entries, started, end, session) {
  const startedAt = Date.parse(String(started));
  const endAt = typeof end === 'number' ? end : Date.parse(String(end));
  const seen = new Set();
  let lastSession = null;
  // Before the first line there is no line to have waited on: only a long silence is a break (a run stopped in its
  // first phase and resumed the next day).
  const paused = (line, gap, nextSession) => (line ? (line.kind === 'gate' && line.result === 'waiting')
    || Boolean(lastSession && nextSession && !seen.has(nextSession)) : false)
    || gap > LONG_SILENCE_MS;
  let idle = 0;
  let prev = null;
  let prevAt = startedAt;
  for (const e of entries) {
    const at = Date.parse(e.ts);
    if (Number.isNaN(at)) continue;
    const gap = Math.max(0, at - prevAt);
    if (paused(prev, gap, e.session) || ownerReplied(e)) idle += gap;
    prev = e;
    prevAt = Math.max(prevAt, at);
    if (e.session) { seen.add(e.session); lastSession = e.session; }
  }
  const tail = Math.max(0, endAt - prevAt);
  if (paused(prev, tail, session)) idle += tail;
  return Math.max(0, Math.floor((endAt - startedAt - idle) / 60000));
}

/** The actor of a run (plan 070 D8): the git `user.email` of the run's repository (the first worktree its state.yaml
 *  names), else of `cwd`; '' when none is set. */
export function deriveActor(state, cwd = process.cwd()) {
  const dirs = [...Object.values(state?.repos && typeof state.repos === 'object' ? state.repos : {}).map((r) => r?.worktree), cwd];
  for (const d of dirs) {
    if (typeof d !== 'string' || !d || !fs.existsSync(d) || !fs.statSync(d).isDirectory()) continue;
    try {
      const email = execFileSync('git', ['config', 'user.email'], { cwd: d, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim();
      if (email) return email;
    } catch { /* no git or no email here: try the next folder */ }
  }
  return '';
}

/** Keep state.yaml current from the lines just appended, so it never lags the ledger (a 2026-11-07 run: hand rewrites stopped
 *  an hour before the run did, and the cockpit showed a gate already passed). Every append stamps `updated` and
 *  `elapsed_min`; the last step or gate line's `next` and `progress` replace the state's. Only top-level keys the file
 *  already has are rewritten, each on its own line; the rest stays byte for byte. No state.yaml: nothing to do. A file
 *  that does not parse, before or after, is left as it was and the error returned: the ledger line is already written. */
export function syncState(run, objs, opts = {}) {
  const file = path.join(run, STATE);
  if (!objs.length || !fs.existsSync(file)) return { changed: false };
  let tmp = null;
  try {
    const text = fs.readFileSync(file, 'utf8');
    const state = parse(text);
    const ts = objs.at(-1).ts;
    const set = { updated: quoted(ts) };
    let next = String(state.next ?? '');
    const { entries } = readLedger(run);
    const started = Date.parse(String(state.started));
    if (!Number.isNaN(started)) set.elapsed_min = String(activeMinutes(entries, state.started, ts));
    // Plan 085 S5: `step` lines are optional, so `next`, `progress` and `state` ride on whatever line the moment writes
    // (an answer, an evidence or side_effect line); the newest line that carries one wins.
    for (const o of objs) {
      for (const k of STATE_FROM_LINE) if (typeof o[k] === 'string' && o[k].trim()) set[k] = quoted(o[k].trim());
      if (typeof o.next === 'string' && o.next.trim()) next = o.next.trim();
      // plan 073: the keys the line changes (LINE_STATE), checked by checkEntry before the write
      if (o.state && typeof o.state === 'object') for (const [k, v] of Object.entries(o.state)) if (Object.hasOwn(LINE_STATE, k)) set[k] = typeof v === 'number' ? String(v) : quoted(v);
    }
    if (CLOSED.includes(state.status)) { delete set.next; next = String(state.next ?? ''); } // a closed run keeps next: END
    const done = doneIds(entries).filter((id) => id !== next);
    let out = text.replace(/^( {2}do_not_redo:)[ \t]*(\[(?:"(?:[^"\\\r\n]|\\.)*"|[^\]"\r\n])*\]|~)?([ \t]+#[^\r\n]*)?(?=\r?$)/m,
      (_m, key, _val, comment) => `${key} [${done.map(flowItem).join(', ')}]${comment ?? ''}`);
    // The key's value is replaced; a trailing comment after it (the template's) is kept.
    for (const [k, v] of Object.entries(set)) {
      const re = new RegExp(`^${k}:[ \\t]*("(?:[^"\\\\\\r\\n]|\\\\.)*"|'(?:[^'\\r\\n]|'')*'|[^#\\r\\n]*?)([ \\t]+#[^\\r\\n]*)?(?=\\r?$)`, 'm');
      if (re.test(out)) out = out.replace(re, (_m, _val, comment) => `${k}: ${v}${comment ?? ''}`);
      else if (Object.hasOwn(LINE_STATE, k)) { const nl = /\r\n/.test(out) ? '\r\n' : '\n'; out = `${out.replace(/\s*$/, '')}${nl}${k}: ${v}${nl}`; } // a line's key the file lacks is added, in the file's line ending
    }
    // Plan 070 D8: the actor is derived, never written by the model; it goes in state.yaml once, never into a ledger line.
    if (!Object.hasOwn(state, 'actor')) {
      const actor = deriveActor(state, opts.cwd);
      if (actor) out = /^started:.*$/m.test(out) ? out.replace(/^(started:.*?)(\r?)$/m, (_m, line, cr) => `${line}${cr}\nactor: ${quoted(actor)}${cr}`) : `${out.replace(/\s*$/, '')}\nactor: ${quoted(actor)}\n`;
    }
    if (out === text) return { changed: false };
    parse(out);
    tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, out);
    fs.renameSync(tmp, file);
    return { changed: true };
  } catch (e) {
    if (tmp) try { fs.rmSync(tmp, { force: true }); } catch { /* a stray tmp file is what validate would then report */ }
    return { changed: false, error: e.message };
  }
}

/** Plan 104 S1 (EFF-37): a field of form only is defaulted with a warning on a new line, never refused: a side_effect's missing
 *  host_id is written "none", a gate's missing evidence "none cited", an evidence kind outside the list is dropped (the line is
 *  plain evidence). The target keys of commit, push and PR stay refused (outwardCheck and has read them). */
export function defaultFormFields(kind, entry, soft = []) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return entry;
  if (kind === 'side_effect' && !Object.hasOwn(entry, 'host_id')) {
    soft.push({ check: 'fields', problem: 'side_effect: no host_id; written as "none" (give the id the host returned when there is one)' });
    entry = { ...entry, host_id: 'none' };
  }
  if (kind === 'gate' && !Object.hasOwn(entry, 'evidence')) {
    soft.push({ check: 'fields', problem: 'gate: no evidence; written as "none cited"' });
    entry = { ...entry, evidence: 'none cited' };
  }
  if (kind === 'evidence') {
    if (Object.hasOwn(entry, 'kind') && entry.kind !== 'evidence' && !EVIDENCE_KINDS.includes(entry.kind)) {
      soft.push({ check: 'fields', problem: `evidence: kind ${JSON.stringify(entry.kind)} is not one of ${EVIDENCE_KINDS.join(', ')}; written as plain evidence` });
      const { kind: _k, ...rest } = entry; entry = rest;
    }
    if (Object.hasOwn(entry, 'evidence_kind') && !EVIDENCE_KINDS.includes(entry.evidence_kind)) {
      soft.push({ check: 'fields', problem: `evidence: evidence_kind ${JSON.stringify(entry.evidence_kind)} is not one of ${EVIDENCE_KINDS.join(', ')}; dropped` });
      const { evidence_kind: _k, ...rest } = entry; entry = rest;
    }
  }
  return entry;
}

function prepare(run, kind, entry, session, soft = []) {
  // An artifact without sha256 gets the file's own hash; the file must be there and inside the run first.
  if (kind === 'artifact' && entry && typeof entry === 'object' && !Object.hasOwn(entry, 'sha256') && typeof entry.path === 'string' && !artifactPathErrors(entry.path).length) {
    let a;
    try { a = artifactFile(run, entry.path); if (!a.err) entry = { ...entry, sha256: sha256File(a.file) }; } catch (e) { a = { err: `artifact ${entry.path}: cannot be read (${e.code ?? e.message})` }; }
    if (a.err) throw new Error(a.err);
  }
  if (SHA_FILLED.includes(kind) && entry && typeof entry === 'object' && !Array.isArray(entry) && typeof entry.repo === 'string' && entry.repo && !Object.hasOwn(entry, 'sha')) {
    const sha = repoHead(run, entry.repo);
    if (sha) entry = { ...entry, sha };
  }
  // New lines only (plan 069): old ledgers keep reading, so these refusals live here, never in checkEntry.
  // Plan 085 D13: these grade a line's form, not an outcome or a safety rule, so each is a warning (printed, and recorded in refusals.jsonl).
  if (kind === 'gate' && entry && Object.hasOwn(entry, 'snap')) {
    soft.push({ check: 'snap', problem: 'gate: snap is stamped by append (plan 069), never given; the given one is dropped' });
    const { snap: _given, ...rest } = entry; entry = rest;
  }
  if (kind === 'learning') soft.push({ check: 'learning', problem: 'learning lines are legacy (plan 069): a lesson candidate goes to the run note, `log.mjs note --candidate`' });
  if (kind === 'gate' && entry?.result === 'fail' && !(typeof entry.summary === 'string' && entry.summary.trim())) soft.push({ check: 'summary', problem: 'gate: a failed gate needs a summary saying why (plan 069), so an audit sees where the run stopped' });
  for (const problem of entryWarnings(kind, entry)) soft.push({ check: 'fields', problem });
  entry = defaultFormFields(kind, entry, soft);
  const errs = checkEntry(kind, entry);
  if (!errs.length && kind === 'artifact') {
    let a;
    try { a = artifactFile(run, entry.path); } catch (e) { a = { err: `artifact ${entry.path}: cannot be read (${e.code ?? e.message})` }; }
    errs.push(...(a.err ? [a.err] : artifactFileErrors(run, { ...entry, local: false })));
    if (!a.err && Number.isInteger(entry.bytes) && fs.statSync(a.file).size !== entry.bytes) errs.push(`artifact ${entry.path}: bytes ${entry.bytes} differs from the file's ${fs.statSync(a.file).size}`);
  }
  if (errs.length) throw new Error(errs.join('; '));
  const { kind: given, ...fields } = entry;
  if (kind === 'evidence' && EVIDENCE_KINDS.includes(given)) fields.evidence_kind = given;
  if (kind === 'side_effect') fields.action = fields.action.toLowerCase(); // has compares actions case-insensitively
  if (session && fields.session === undefined) fields.session = String(session);
  return { ts: new Date().toISOString(), kind, ...fields };
}

/** Entries of a kind whose fields equal every filter (compared as strings; a side_effect action ignores case). Throws when the ledger cannot be read exactly. */
export function has(run, kind, filters = {}) {
  requireRun(run);
  if (!KINDS[kind]) throw new Error(`unknown kind ${kind}`);
  const { entries, errors } = readLedger(run);
  if (errors.length) throw new Error(errors.join('; '));
  const norm = (k, v) => (kind === 'side_effect' && k === 'action' ? String(v).toLowerCase() : String(v));
  return entries.filter((e) => e.kind === kind && Object.entries(filters).every(([k, v]) => Object.hasOwn(e, k) && norm(k, e[k]) === norm(k, v)));
}

/** Plan 103 S5: the pre-action check of an outward action in one call: `done` is the side_effect lines already written for this
 *  action and target (`has`), `problems` what stops it (checks.mjs outwardProblems: no owner answer). Clear to act when both are empty.
 *  Throws on a malformed target key or an unreadable ledger (fail closed, as `has`). */
export function outwardCheck(run, action, target, { answer, session } = {}) {
  const key = TARGET_KEYS.find((k) => k.actions.includes(String(action).toLowerCase()));
  if (key && !key.re.test(target)) throw new Error(`${action} target must be ${key.form}, got ${target}`);
  const done = has(run, 'side_effect', { action, target });
  const problems = outwardProblems(readLedger(run).entries, action, answer, { session, target });
  return { done, problems };
}

/** Plan 103 S5: the median of the active minutes of this playbook's runs of the project in the last 30 days, from the run lines
 *  the derive step saved (<project>/metrics/runs/<yyyy-mm>.jsonl, no transcript read): the same `minutes.active` collect.mjs medians.
 *  The project folder is read from the run's own path (<project>/tickets/<subject>/runs/<name>). null with no such line. */
export function medianEstimate(run, playbook, { now = new Date(), days = 30 } = {}) {
  const dir = path.join(path.dirname(path.dirname(path.dirname(path.dirname(path.resolve(run))))), 'metrics', 'runs');
  let files; try { files = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}\.jsonl$/.test(f)); } catch { return null; }
  const since = now.getTime() - days * 86400000;
  const byRun = new Map();
  for (const f of files) for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    try { const j = JSON.parse(l); if (j?.run) byRun.set(j.run, j); } catch { /* blank or partial line */ }
  }
  const mins = [...byRun.values()]
    .filter((j) => j.playbook === playbook && Date.parse(j.started) >= since && typeof j.minutes?.active === 'number')
    .map((j) => j.minutes.active).sort((a, b) => a - b);
  if (!mins.length) return null;
  const m = Math.floor(mins.length / 2);
  return { n: mins.length, median: mins.length % 2 ? mins[m] : Math.round((mins[m - 1] + mins[m]) / 2) };
}

/** Plan 103 S5: the run's note, written by `close` to <subject>/logs/notes.yaml beside the run (the note `log.mjs note` writes).
 *  Skipped with a printed line, never a failure, when the run is not <subject>/runs/<name> (no logs folder), when it is an evaluation
 *  run (`shared/resume.md` §5: a name outside the contract's pattern, or a run under the `fixture` project: it writes no Vault file
 *  outside its own folder), or when the write fails. `title` is the final message's first heading or line (the cockpit reads it);
 *  `candidate` and `left` are the closer's draft, passed through. Returns { line, wrote }. */
function writeRunNote(dir, status, text, session, { candidate, left } = {}) {
  const real = path.resolve(dir);
  if (path.basename(path.dirname(real)) !== 'runs') return { line: 'run note: skipped (the run is not under <subject>/runs/)', wrote: false };
  if (!parseRunName(path.basename(real)) || path.basename(path.dirname(path.dirname(path.dirname(path.dirname(real))))) === 'fixture' && path.basename(path.dirname(path.dirname(path.dirname(real)))) === 'tickets') {
    return { line: 'run note: skipped (an evaluation run writes no Vault file outside its folder)', wrote: false };
  }
  try {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const first = lines.find((l) => !l.startsWith('#'));
    const head = lines.find((l) => l.startsWith('#')) ?? lines[0];
    const file = appendNote(undefined, {
      dir: path.join(path.dirname(path.dirname(real)), 'logs'), result: { done: 'ok', partial: 'partial', abandoned: 'abandoned' }[status], run: path.basename(real),
      title: head ? head.replace(/^#+\s*/, '') : undefined, did: first ? short(first, 300) : undefined, left, candidate, session,
    });
    return { line: `run note: ${file}`, wrote: true };
  } catch (e) { return { line: `run note: skipped (${e.message})`, wrote: false }; }
}

/** Plan 104 S1: the records sync, named by `close` as the one command left (never run by it: an in-repo
 *  push needs the owner's word, a Vault push needs project.yaml's remote: allowed). A Vault run is <vault>/projects/<id>/tickets/...;
 *  an evaluation run (the `fixture` project, or no project folder) syncs nothing. */
export function recordsSyncLine(dir) {
  const real = path.resolve(dir);
  const tickets = path.dirname(path.dirname(path.dirname(real)));
  const core = path.resolve(import.meta.dirname, '..', '..').split(path.sep).join('/');
  const rel = real.split(path.sep).join('/');
  if (path.basename(tickets) === 'tickets') {
    const project = path.dirname(tickets);
    if (path.basename(project) === 'fixture') return 'records sync: none (an evaluation run)';
    if (path.basename(path.dirname(project)) === 'projects') {
      let yaml = ''; try { yaml = fs.readFileSync(path.join(project, 'project.yaml'), 'utf8'); } catch { /* none */ }
      if (/^\s*sensitivity:\s*"?restricted/m.test(yaml)) return 'records sync: none (a restricted project)';
      if (!/^\s*remote:\s*"?allowed"?\s*(#.*)?$/m.test(yaml)) return 'records sync: none (the project keeps its runs on this machine)';
      const vault = path.dirname(path.dirname(project)).split(path.sep).join('/');
      return `records sync: node "${core}/tools/vault-sync.mjs" --vault "${vault}" --paths "${rel}" --message-file "${rel}/work/sync-message.txt" --push`;
    }
  }
  if (rel.includes('/eos-artifacts/')) return `records sync: node "${core}/tools/artifacts/sync.mjs" sync "${rel}" (add --push only when the owner asked for it)`;
  return 'records sync: none (the run is not in a project folder)';
}

/** Plan 103 S5 (review): the run's metrics line, written as `log.mjs note` writes it (collect.mjs deriveRun, <project>/metrics/runs/<yyyy-mm>.jsonl),
 *  so a run closed with `close` is counted. The project folder is read from the run's path (<project>/tickets/<subject>/runs/<name>);
 *  a run with no such project folder is skipped with a printed line. Never fails the close. Loaded on demand: collect.mjs imports this file. */
function writeRunMetrics(dir) {
  const real = path.resolve(dir);
  const tickets = path.dirname(path.dirname(path.dirname(real)));
  if (path.basename(tickets) !== 'tickets') { console.log('metrics line: skipped (the run has no project metrics folder)'); return Promise.resolve(); }
  const project = path.dirname(tickets);
  return import('../eval/collect.mjs').then(({ deriveRun, writeRunLine }) => {
    const line = deriveRun({ projects: path.dirname(project), project: path.basename(project), dir: real });
    if (!line) { console.log('metrics line: skipped (no state.yaml to derive from)'); return; }
    console.log(`metrics line: ${writeRunLine(path.join(project, 'metrics', 'runs'), line)}`);
  }).catch((e) => console.log(`metrics line: skipped (${e.message})`));
}

/** All errors of a run: state.yaml (subset, keys, values) and every ledger line. [] when valid. */
// Records: what happened, as opposed to sheets, which ask or plan (a sheet may name a file not written yet).
const RECORD_DIRS = ['evidence', 'verification'];
const RECORD_FILES = ['report.md', 'final-message.md'];
// A clause (a table cell, or a part between , and ;) about a file not written: "Not run: x", "Left: write x", "x (skipped)".
const NOT_DONE = /\bnot run\b|\bnot yet\b|\bto write\b|\bwill (?:be )?writ\w*|\(skipped\)|^\s*(?:[-*]\s*)?left\s*:/i;

function mdFiles(dir, rel = '') {
  let out = [];
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${d.name}` : d.name;
    if (d.isDirectory()) out = out.concat(mdFiles(path.join(dir, d.name), r));
    else if (d.isFile() && d.name.endsWith('.md')) out.push(r);
  }
  return out;
}

/** Complete and current artifacts: every run file an evidence line or a record cites exists and is
 *  not empty, and an open run's state.yaml is not older than its newest ledger line. */
function completenessErrors(run, state, entries) {
  const errs = [];
  // A run reduced after its ticket merged (`pruned`, plan 039) keeps state, ledger, report and AC matrix only.
  if (state?.pruned) return errs;
  const pinned = new Map();
  for (const e of entries) if (e.kind === 'artifact' && typeof e.path === 'string') pinned.set(e.path, e); // the newest wins
  const local = new Set([...pinned.values()].filter((e) => e.local === true).map((e) => e.path));
  const problem = (f) => {
    if (/[^/.]\.\.[^/.]/.test(path.posix.basename(f))) return null; // a range (run-1..3.txt) names several files, not one
    if (/[{}'…]/.test(f)) return null; // a brace list, a possessive or an ellipsis is prose, not one file name
    const p = path.join(run, f);
    if (!fs.existsSync(p)) return local.has(f) ? null : 'does not exist under the run';
    return fs.statSync(p).isFile() && fs.statSync(p).size === 0 ? 'is empty' : null;
  };
  const newest = new Map();
  for (const e of entries) if (e.kind === 'evidence' && typeof e.id === 'string') newest.set(e.id, e);
  for (const e of newest.values()) {
    if (typeof e.artifact !== 'string') continue;
    for (const f of citedRunFiles(e.artifact)) {
      const why = problem(f);
      if (why) errs.push(`${LEDGER}:${e.line}: evidence ${e.id} cites ${f}, which ${why}; write it or correct the line`);
    }
  }
  const records = [
    ...RECORD_DIRS.filter((d) => fs.existsSync(path.join(run, d))).flatMap((d) => mdFiles(path.join(run, d), d)),
    ...RECORD_FILES.filter((f) => fs.existsSync(path.join(run, f))),
  ];
  for (const rel of records) {
    fs.readFileSync(path.join(run, rel), 'utf8').split(/\r?\n/).forEach((text, i) => {
      // Judged per clause, so "pending" in one table cell never hides the file another cell cites. A bare name
      // (report.md, plan.md) in a record is prose about it, often before Finish writes it; a path is a citation.
      // In a cell, the comma clauses after a not-done one continue its list ("Left: write a.md, b.md"); a ; ends it.
      const clauses = text.split(/[|;]/).flatMap((seg) => {
        const parts = seg.split(','); const at = parts.findIndex((c) => NOT_DONE.test(c));
        return at < 0 ? parts : parts.slice(0, at);
      });
      for (const f of new Set(clauses.flatMap((c) => citedRunFiles(c)).filter((x) => x.includes('/')))) {
        const why = problem(f);
        if (why) errs.push(`${rel}:${i + 1}: cites ${f}, which ${why}; write it or correct the record`);
      }
    });
  }
  const updated = Date.parse(String(state?.updated ?? ''));
  const last = entries.reduce((m, e) => Math.max(m, Date.parse(e.ts) || 0), 0);
  if (state && STATUS.includes(state.status) && !CLOSED.includes(state.status) && !Number.isNaN(updated) && last > updated) {
    errs.push(`${STATE}: updated ${state.updated} is older than the newest ledger line (${new Date(last).toISOString()}); append with next and progress, or rewrite it`);
  }
  return errs;
}

// Plan 060 slice 1: from this time on, an outward side_effect names the owner's answer it rests on. Older lines named
// none, so they are not judged by it.
export const OUTWARD_SINCE = '2026-11-18T18:00:00Z';
function outwardErrors(entries, since) {
  const errs = [];
  entries.forEach((e, i) => {
    if (e.kind !== 'side_effect' || !outwardClass(e.action, e.target) || !(Date.parse(e.ts) >= Date.parse(since))) return;
    for (const p of outwardProblems(entries.slice(0, i), e.action, e.answer, { session: e.session, target: e.target })) errs.push(`${LEDGER}:${e.line ?? i + 1}: side_effect ${p}`);
  });
  return errs;
}

export function validateRun(run, { outwardSince = OUTWARD_SINCE } = {}) {
  requireRun(run);
  const errs = [];
  let state;
  const sf = path.join(run, STATE);
  if (!fs.existsSync(sf)) errs.push(`${STATE}: missing`);
  else {
    let s;
    try { s = parse(fs.readFileSync(sf, 'utf8')); } catch (e) { errs.push(`${STATE}: ${e.message}`); }
    if (s) {
      for (const k of STATE_KEYS) if (!Object.hasOwn(s, k)) errs.push(`${STATE}: missing key ${k}`);
      if (Object.hasOwn(s, 'status') && !STATUS.includes(s.status)) errs.push(`${STATE}: status must be one of ${STATUS.join(', ')}`);
      if (Object.hasOwn(s, 'run')) {
        // Plan 070 D8: a new folder is <playbook>-<yyyymmdd>-<4 hex> and `run` is that name; the old <playbook>-r<N> keeps `run: r<N>`.
        const folder = path.basename(path.resolve(run));
        const named = parseRunName(folder);
        if (named && !named.legacy) {
          if (String(s.run) !== folder) errs.push(`${STATE}: run ${s.run} does not match the folder (${folder})`);
        } else {
          if (!/^r[1-9]\d*$/.test(String(s.run))) errs.push(`${STATE}: run must be r<N> (or the folder name, for a <playbook>-<yyyymmdd>-<4 hex> folder)`);
          const m = folder.match(/-(r[1-9]\d*)$/);
          if (m && String(s.run) !== m[1]) errs.push(`${STATE}: run ${s.run} does not match the folder (${m[1]})`);
        }
      }
      if (Object.hasOwn(s, 'actor') && !(typeof s.actor === 'string' && s.actor.trim())) errs.push(`${STATE}: actor must be a non-empty string (the git user.email, derived by append)`);
      for (const k of ['elapsed_min', 'stop_at_min']) if (Object.hasOwn(s, k) && s[k] !== null && !(Number.isFinite(s[k]) && s[k] >= 0)) errs.push(`${STATE}: ${k} must be a number or ~`);
      if (Object.hasOwn(s, 'repos')) {
        if (!s.repos || typeof s.repos !== 'object' || Array.isArray(s.repos)) errs.push(`${STATE}: repos must be a map by repository key`);
        else for (const [key, r] of Object.entries(s.repos)) {
          if (!r || typeof r !== 'object' || Array.isArray(r)) { errs.push(`${STATE}: repos.${key} must be a map`); continue; }
          for (const f of REPO_KEYS) if (!Object.hasOwn(r, f)) errs.push(`${STATE}: repos.${key}: missing ${f}`);
        }
      }
      if (Object.hasOwn(s, 'handoff') && (!s.handoff || typeof s.handoff !== 'object' || Array.isArray(s.handoff))) errs.push(`${STATE}: handoff must be a map`);
    }
    state = s;
  }
  const ledger = readLedger(run);
  errs.push(...ledger.errors);
  errs.push(...gateHonestyErrors(run, ledger.entries, state));
  errs.push(...outwardErrors(ledger.entries, outwardSince));
  errs.push(...completenessErrors(run, state, ledger.entries));
  errs.push(...layoutErrors(run, state, ledger.entries)); // a layout: 2 run only (plan 012)
  // A pinned file deleted or changed after its artifact line (plan 005 D7); only the newest line of each path counts.
  const pinned = new Map();
  for (const e of ledger.entries) if (e.kind === 'artifact' && typeof e.path === 'string') pinned.set(e.path, e);
  for (const e of pinned.values()) {
    const { line, ts, kind, ...fields } = e;
    if (checkEntry('artifact', fields).length) continue; // the field errors are already reported
    for (const err of artifactFileErrors(run, fields)) errs.push(`${LEDGER}:${line}: ${err}`);
  }
  // Finish closes the run: an open run after G-LEARN would be resumed instead of starting r<N+1>.
  if (state && STATUS.includes(state.status)) {
    const closed = CLOSED.includes(state.status);
    if (!closed && ledger.entries.some((e) => e.kind === 'gate' && e.id === 'G-LEARN' && e.result === 'pass')) errs.push(`${STATE}: G-LEARN passed but status is ${state.status}; Finish sets done, partial or abandoned with next: END`);
    if (closed && String(state.next) !== 'END') errs.push(`${STATE}: status ${state.status} needs next: END`);
    if (!closed && String(state.next) === 'END') errs.push(`${STATE}: next: END needs a closed status (${CLOSED.join(', ')}), got ${state.status}`);
    // A finished run has nothing to resume (plan 020); partial and abandoned keep their handoff for the next session.
    const resumeAt = state.handoff && typeof state.handoff === 'object' ? state.handoff.resume_at : null;
    if (state.status === 'done' && resumeAt !== null && resumeAt !== undefined) errs.push(`${STATE}: status done keeps handoff.resume_at ${resumeAt}; Finish sets it to ~`);
  }
  return errs;
}

/** The run-hygiene rows H-1 to H-5 that the ledger and the run's files decide (plan 075): the run writes its own
 *  DOD-n rows and pastes these. H-4 (checks ran at the commit the report names) is the run's judgement and is printed so. */
export function dodRows(run, { outwardSince = OUTWARD_SINCE } = {}) {
  const entries = readLedger(run).entries;
  let state = null;
  try { state = parse(fs.readFileSync(path.join(run, STATE), 'utf8')); } catch { /* no state: H-5 says so */ }
  const row = (id, what, met) => `| ${id} | ${what} | ${id === 'H-4' ? 'the run\'s judgement' : 'validate (ledger.jsonl)'} | ${met} |`;
  const last = new Map();
  for (const e of entries) if (e.kind === 'process') last.set(e.pid ?? e.task_id, e);
  const up = [...last.values()].filter((e) => e.event === 'started').map((e) => `pid ${e.pid ?? e.task_id}`);
  const outward = outwardErrors(entries, outwardSince);
  const files = ['report.md', 'final-message.md'].map((f) => path.join(run, f)).filter((f) => fs.existsSync(f));
  const labels = [...renderFailures(files), ...labelFindings(run, [], files)];
  const missing = ['intake.md', 'report.md'].filter((f) => !fs.existsSync(path.join(run, f)));
  const nextOk = ['G-LEARN', 'END'].includes(String(state?.next));
  const h5 = [...(nextOk ? [] : [`next is ${state?.next ?? 'unset'}`]), ...missing.map((f) => `${f} missing`)];
  const met = (bad) => (bad.length ? `no: ${bad[0]}${bad.length > 1 ? ` (+${bad.length - 1})` : ''}` : 'yes');
  return [
    row('H-1', 'No process of the ledger left running (processes only: containers, temporary files and worktrees are not checked here)', met(up.map((p) => `${p} still up`))),
    row('H-2', 'Every outward action had the owner\'s answer', met(outward)),
    row('H-3', 'Every fact line carries its label', met(labels)),
    row('H-4', 'Every check ran at the commit the report names', 'not derived'),
    row('H-5', 'next is END (or G-LEARN on an older run); intake.md and report.md exist', met(h5)),
  ];
}

const STATE_TEMPLATE = playbookFile('_shared/state.yaml') ?? path.resolve(import.meta.dirname, '..', '..', 'playbooks', '_shared', 'state.yaml');
const SUBJECT_OK = (s) => typeof s === 'string' && s.trim() === s && s !== '' && s !== '.' && s !== '..' && !/[\\/:*?"<>|\0]/.test(s);

/** Replace the value of a top-level key of a state.yaml text, keeping a trailing comment. */
function setKey(text, key, value) {
  const re = new RegExp(`^${key}:[ \\t]*("(?:[^"\\\\\\r\\n]|\\\\.)*"|'(?:[^'\\r\\n]|'')*'|[^#\\r\\n]*?)([ \\t]+#[^\\r\\n]*)?(?=\\r?$)`, 'm');
  if (!re.test(text)) throw new Error(`the state.yaml template has no ${key} line`);
  return text.replace(re, (_m, _v, comment) => `${key}: ${value}${comment ?? ''}`);
}

/** Create a run (plan 070 D6, D8): the folder <artifacts>/<subject>/runs/<playbook>-<yyyymmdd>-<4 hex>
 *  with its state.yaml from the template. The artifacts root comes from the resolver, so the same call serves a Vault
 *  project and an in-repo one. An open run of the playbook and subject is returned as { open }, never a second run.
 *  Returns { run, name, previous, id, mode, abandoned } or { open }. Plan 104 S1: an open run that is stale (staleReason) is
 *  closed abandoned and listed in `abandoned`, and a fresh run starts; only a live one is returned as { open }. */
export const STALE_DAYS = 7;

/** Plan 104 S1: why an open run is stale, or null when it is live: its newest activity (the last ledger line, else state.yaml's
 *  updated or started) is older than STALE_DAYS, or it was written under an older run layout (an older contract). */
export function staleReason(dir, st, now = new Date()) {
  if (st.layout !== LAYOUT_VERSION) return `it was written under an older run contract (layout ${st.layout ?? 'none'})`;
  let last = Date.parse(st.updated ?? st.started ?? '');
  try {
    const tail = fs.readFileSync(path.join(dir, LEDGER), 'utf8').trimEnd().split('\n').at(-1);
    const ts = Date.parse(JSON.parse(tail).ts);
    if (Number.isFinite(ts) && !(ts <= last)) last = ts;
  } catch { /* no ledger: state.yaml's times */ }
  if (!Number.isFinite(last)) return 'it records no time';
  const days = (now.getTime() - last) / 86400000;
  return days > STALE_DAYS ? `it has been idle ${Math.floor(days)} days (over ${STALE_DAYS})` : null;
}

/** Plan 104 S1: closes a stale open run as abandoned with a closing step line that says why. Written directly, without the
 *  append checks (an old run may not meet today's); state.yaml gets status, next and updated. */
function abandonStale(dir, reason, now = new Date()) {
  const file = path.join(dir, LEDGER);
  let pre = '';
  try { const t = fs.readFileSync(file, 'utf8'); if (t && !t.endsWith('\n')) pre = '\n'; } catch { /* no ledger yet */ }
  fs.appendFileSync(file, `${pre}${JSON.stringify({ ts: now.toISOString(), kind: 'step', step: 'F', result: `closed abandoned by ledger.mjs new: ${reason}`, next: 'END' })}\n`);
  let text = fs.readFileSync(path.join(dir, STATE), 'utf8');
  text = setKey(text, 'status', 'abandoned');
  for (const [k, v] of [['next', 'END'], ['updated', quoted(now.toISOString())]]) { try { text = setKey(text, k, v); } catch { /* an old state without the key */ } }
  fs.writeFileSync(path.join(dir, STATE), text);
}

export function newRun({ playbook, subject, cwd = process.cwd(), hint, vault, now = new Date() }) {
  if (!/^[a-z][a-z0-9-]*$/.test(String(playbook))) throw new Error('playbook must be lower-case letters, digits and dashes');
  if (!SUBJECT_OK(subject)) throw new Error('subject must be a ticket key, a slug or pr-<repo>-<n>: no path separator or reserved character');
  const res = resolveFor({ vault, cwd: path.resolve(cwd), hint });
  if (res.status === 1) throw new Error('no registered project for this folder (inbox/unregistered)');
  if (res.status === 2) throw new Error(`the project cannot be resolved (${res.reason}); run which-lite.mjs`);
  const runs = runsDir(res.artifacts, subject);
  const existing = fs.existsSync(runs) ? fs.readdirSync(runs, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];
  // In-repo, the artifacts branch carries other developers' runs: their open runs are data (D9), never a run to resume.
  const me = res.mode === 'in-repo' ? deriveActor({}, cwd) : '';
  const abandoned = [];
  for (const n of existing) { // re-entry: a live open run of this playbook is resumed, not duplicated
    if (parseRunName(n)?.playbook !== playbook) continue;
    let st;
    try { st = parse(fs.readFileSync(path.join(runs, n, STATE), 'utf8')); } catch { continue; /* no readable state: not a run to resume */ }
    if (me && typeof st.actor === 'string' && st.actor && st.actor !== me) continue;
    if (CLOSED.includes(st.status)) continue;
    const stale = staleReason(path.join(runs, n), st, now); // plan 104 S1: a stale open run is closed, never a reason to stop
    if (!stale) return { open: path.join(runs, n).replace(/\\/g, '/'), name: n, project: res };
    // In-repo with no derivable actor, a run someone signed is not ours to close: it stays as data.
    if (res.mode === 'in-repo' && !me && typeof st.actor === 'string' && st.actor) continue;
    abandonStale(path.join(runs, n), stale, now);
    abandoned.push(`${n}: ${stale}`);
  }
  const started = now.toISOString();
  const name = newRunName(playbook, { now, taken: new Set(existing) });
  const previous = previousRun(runs, playbook, started);
  const repoKey = res.repo !== '?' ? res.repo : (res.candidates[0] ?? 'repo_key');
  let text = fs.readFileSync(STATE_TEMPLATE, 'utf8');
  for (const [k, v] of Object.entries({ playbook: quoted(playbook), subject: quoted(subject), run: name, previous: previous ? quoted(previous) : '~', project: quoted(res.id), started: quoted(started), updated: quoted(started) })) text = setKey(text, k, v);
  text = text.replace(/^ {2}repo_key:/m, `  ${repoKey}:`);
  parse(text);
  const dir = path.join(runs, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, STATE), text, { flag: 'wx' });
  return { run: dir.replace(/\\/g, '/'), name, previous, id: res.id, mode: res.mode, abandoned, project: res };
}

/** What `new` prints of the project's test tools: the bound e2e kit, the default for e2e (`shared/browser-testing.md` §3), and each
 *  repository's test command. The owner, 2026-12-24: field runs that never opened project.yaml built their own harness beside a
 *  bound kit. A kit folder is Vault-relative, or a folder of the repository when the kit is its tracked suite (workspace.md §2b).
 *  Never a failure of `new`. */
export function testToolLines(res, vault = res.vault) {
  let p;
  try { p = parse(fs.readFileSync(res.project_file, 'utf8')); } catch { return ['e2e kit: unknown (the project file could not be read)']; }
  const at = (rel) => {
    if (!/^projects\//.test(rel)) return `${rel} in the repository`;
    const abs = vault ? path.join(vault, rel).replace(/\\/g, '/') : rel;
    return vault && fs.existsSync(abs) ? abs : `${abs} (missing on this machine)`;
  };
  const bound = p.bindings?.e2e_kit;
  const kit = typeof bound === 'string' && bound ? { dir: bound } : bound;
  const lines = [typeof kit?.dir === 'string'
    ? `e2e kit: ${at(kit.dir)} ${typeof kit.catalog === 'string' ? `(catalog ${at(kit.catalog)}) ` : ''}- the default for any e2e of this run; name it in the brief of a subagent that runs one (shared/browser-testing.md §3)`
    : 'e2e kit: none'];
  for (const repo of Object.keys(p.repos ?? {})) {
    const { cmd, notRun } = resolveCmd(p.bindings, 'test_cmd', repo);
    const other = /bound as (?:skill|recipe): [^;]+/.exec(notRun ?? '')?.[0];
    if (cmd ?? other) lines.push(`test command (${repo}): ${cmd ?? other}`);
  }
  return lines;
}

// Plan 081 F3: the main-checkout record of a bug-resolution run (p0-start step 5), written by the tool. The first call is
// evidence E-S5 (each main checkout's HEAD and the line count of `git status --porcelain`); each later call is E-S5-<n>,
// "unchanged" or what moved against E-S5, and the call exits 1 when a checkout changed.
const S5_ID = /^E-S5(?:-(\d+))?$/;
const gitIn = (dir, ...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
function takeSnapshot(dir) {
  return { dir, head: gitIn(dir, 'rev-parse', 'HEAD').trim(), changed: gitIn(dir, 'status', '--porcelain').split('\n').filter((l) => l.trim()).length };
}
/** The main checkouts of the run's project, as `[key, dir]`: the resolver's `checkout.<key>` lines (which-lite `--locate`). */
function locateMainCheckouts(run, { cwd, vault }) {
  let subject;
  try { subject = parse(fs.readFileSync(path.join(run, STATE), 'utf8')).subject; } catch { /* no state: no hint */ }
  try {
    const v = vault ?? locateVault({ env: process.env, core: path.resolve(import.meta.dirname, '..', '..') }).vault;
    const res = resolveFor({ vault: v ? path.resolve(v) : undefined, cwd, hint: typeof subject === 'string' ? subject : undefined });
    if (res.status !== 0) return [];
    return res.mode === 'in-repo' ? res.checkout : locateCheckouts(res.vault, res.project).found;
  } catch { return []; }
}
const snapText = (s) => `HEAD ${s.head.slice(0, 12)} · ${s.changed} changed lines`;

/** Returns { id, changed, lines, entry }: `lines` is what the call prints. Throws when there is no main checkout to read. */
export function snapshotMain(run, { checkouts = [], cwd = process.cwd(), vault } = {}) {
  requireRun(run);
  const written = readLedger(run).entries.filter((e) => e.kind === 'evidence' && S5_ID.test(String(e.id)));
  // The base is the first line with a `snapshot` field. An E-S5 written by hand has none: this call is then the first tool snapshot, under the next free ID so every evidence ID stays unique.
  const base = written.find((e) => e.snapshot && typeof e.snapshot === 'object' && !Array.isArray(e.snapshot)) ?? null;
  const handWritten = !base && written.some((e) => e.id === 'E-S5');
  const dirs = base ? Object.entries(base.snapshot).map(([k, v]) => [k, v.dir]) : (checkouts.length ? checkouts : locateMainCheckouts(run, { cwd, vault }));
  if (!dirs.length) throw new Error('no main checkout to read: the resolver found none for this project; pass --checkout <key>=<dir> for each (p0-start step 5)');
  const now = Object.fromEntries(dirs.map(([k, d]) => [k, takeSnapshot(d)]));
  const n = written.reduce((m, e) => Math.max(m, Number(S5_ID.exec(e.id)[1] ?? 0)), 0) + 1;
  const id = base || handWritten ? `E-S5-${n}` : 'E-S5';
  const moved = base ? Object.entries(now).flatMap(([k, s]) => {
    const was = base.snapshot[k];
    if (!was) return [];
    const parts = [was.head !== s.head && `HEAD ${was.head.slice(0, 12)} -> ${s.head.slice(0, 12)}`, was.changed !== s.changed && `changed lines ${was.changed} -> ${s.changed}`].filter(Boolean);
    return parts.length ? [`${k} ${parts.join(', ')}`] : [];
  }) : [];
  const text = Object.entries(now).map(([k, s]) => `${k} ${snapText(s)}`).join('; ');
  const claim = !base ? `main checkouts at the start: ${text}${handWritten ? ' (note: an earlier E-S5 was written by hand, with no snapshot to compare with; this is the first tool snapshot and the base of later rechecks)' : ''}` : moved.length ? `main checkout changed against ${base.id}: ${moved.join('; ')}` : `main checkouts unchanged against ${base.id}: ${text}`;
  const entry = { id, claim, status: 'confirmed', artifact: 'digest: git rev-parse HEAD; git status --porcelain', evidence_kind: 'read', snapshot: now };
  append(run, 'evidence', entry);
  const line = !base ? `${id} written: ${text}` : moved.length ? `${id} changed: ${moved.join('; ')}` : `${id} unchanged`;
  return { id, changed: moved.length > 0, line, entry };
}

function readText(arg) {
  if (arg === '-') return fs.readFileSync(0, 'utf8');
  if (arg?.startsWith('@')) return fs.readFileSync(arg.slice(1), 'utf8');
  return arg;
}

function readJson(arg) {
  const text = readText(arg);
  if (text === undefined) throw new Error('missing <json>');
  try { return JSON.parse(text.replace(/^﻿/, '')); } catch (e) { throw new Error(`the entry is not valid JSON: ${e.message}`); }
}

/** A batch: one entry per line as `<kind> <json>`; blank lines are skipped, numbering counts entries (`start` entries came before). */
function readBatch(arg, start = 0) {
  const text = readText(arg);
  if (text === undefined) throw new Error('missing <@file|->');
  const { text: body, files } = splitFileBlocks(text);
  const items = Object.assign([], { files });
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const n = start + items.length + 1;
    const m = /^(\S+)\s+(.+)$/.exec(line);
    if (!m) throw new Error(`line ${n}: expected <kind> <json>`);
    try { items.push({ kind: m[1], entry: JSON.parse(m[2]) }); } catch (e) { throw new Error(`line ${n}: the entry is not valid JSON: ${e.message}`); }
  }
  return items;
}

/** Plan 085 S5: a batch may carry the run files its lines cite, so a step's record is one call. A block opens with
 *  `file <path under the run> <<<TERM>` and ends at a line that is exactly TERM; its lines are the file's text, as written.
 *  Returns { text without the blocks, files: [{ rel, text }] }. */
export function splitFileBlocks(text) {
  const out = []; const files = [];
  const rows = String(text).replace(/^﻿/, '').split(/\r?\n/);
  for (let i = 0; i < rows.length; i++) {
    const m = /^file\s+(\S+)\s+<<<(\w+)\s*$/.exec(rows[i].trim());
    if (!m) { out.push(rows[i]); continue; }
    const end = rows.indexOf(m[2], i + 1);
    if (end < 0) throw new Error(`file ${m[1]}: no closing line ${m[2]}`);
    files.push({ rel: m[1], text: `${rows.slice(i + 1, end).join('\n')}\n` });
    i = end;
  }
  return { text: out.join('\n'), files };
}

/** The checked plan of a batch's file blocks, nothing written. A path is an artifact path (relative, forward slashes, no
 *  `:`, `\`, `.` or `..` segment, no device name; artifactPathErrors), has no segment ending in a dot or a space (Windows drops
 *  them), is none the tools own in any letter case, and stays inside the run through realpath (a junction or link inside the
 *  run that points out is refused, as ownerFacing reads it). A credential-shaped value refuses. Only prose a person reads is
 *  render-checked: Markdown, and every file under `ship/` or `sheets/` but JSON or code (CODE_FILE; their braces are no
 *  placeholder). A `~<digit>` segment (an 8.3 short name) is refused, and an existing target is judged by its real name. */
const CODE_FILE = /\.(jsonl?|[cm]?js|jsx|tsx?|py|sh|ps1|ya?ml|css|java|go|rb|rs|cs|sql|xml)$/i;
function batchFilePlan(run, files) {
  const owned = ['ledger.jsonl', 'state.yaml', REFUSALS];
  const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
  const root = real(run);
  return files.map(({ rel, text }) => {
    const refuse = (why) => { throw new Error(`file ${rel}: ${why}, nothing written`); };
    if (artifactPathErrors(rel).some((e) => !/cannot be pinned/.test(e)) || /[\\:<>\0]/.test(rel)) refuse('a path must be relative to the run, with forward slashes and no :, \\, empty, . or .. segment');
    if (rel.split('/').some((s) => /[. ]$/.test(s))) refuse('a path segment ends in a dot or a space');
    if (rel.split('/').some((s) => /^[^~.]{1,6}~\d+(\.[^.]{0,3})?$/.test(s))) refuse('a segment in the 8.3 short-name form (up to 6 characters, ~<digit>, an extension of up to 3) may alias another file');
    if (owned.includes(rel.toLowerCase())) refuse(`a file the tools own (${owned.join(', ')})`);
    const f = path.resolve(run, rel);
    let near = f; while (!fs.existsSync(near) && path.dirname(near) !== near) near = path.dirname(near);
    const r = path.relative(root, real(near));
    if (r.startsWith('..') || path.isAbsolute(r)) refuse('a path that leaves the run');
    // An existing target is judged by its real name: a short name, a link or a junction to a tool-owned file is that file.
    if (near === f && owned.includes(r.split(path.sep).join('/').toLowerCase())) refuse(`a file the tools own (${owned.join(', ')}), by its real name`);
    if (text.split('\n').some((l) => CREDENTIAL.some((re) => re.test(l)))) refuse('a value looks like a credential; redact it');
    return { f, text, prose: /\.md$/i.test(rel) || (/^(ship|sheets)\//i.test(rel) && !CODE_FILE.test(rel)) };
  });
}

/** Write a batch's file blocks, then run `append(prose files)`; a throw restores every file as it was (an old one rewritten,
 *  a new one and the folders made for it removed), so a refused call leaves nothing written. */
export function withBatchFiles(run, files, append) {
  const plan = batchFilePlan(run, files);
  const old = []; const made = [];
  try {
    for (const p of plan) {
      for (let d = path.dirname(p.f); !fs.existsSync(d); d = path.dirname(d)) made.push(d);
      fs.mkdirSync(path.dirname(p.f), { recursive: true });
      old.push([p.f, fs.existsSync(p.f) ? fs.readFileSync(p.f) : null]);
      fs.writeFileSync(p.f, p.text);
    }
    return append(plan.filter((p) => p.prose).map((p) => p.f));
  } catch (e) {
    const stuck = [];
    for (const [f, buf] of old.reverse()) { try { if (buf === null) fs.rmSync(f, { force: true }); else fs.writeFileSync(f, buf); } catch { stuck.push(path.relative(run, f).split(path.sep).join('/')); } }
    for (const d of [...new Set(made)].sort((a, b) => b.length - a.length)) { try { fs.rmdirSync(d); } catch { /* not empty: not ours alone */ } }
    // A file that could not be put back is named: the call is refused, but that file holds the batch's text, not its old one.
    if (stuck.length) e.message = `${e.message}; NOT restored, holds this batch's text, fix by hand: ${[...new Set(stuck)].join(', ')}`;
    throw e;
  }
}

/** Several `--batch` sources (plan 081 F5a): a subagent's lines file and the main thread's own lines go in one call, read in the
 *  order given and numbered across them. At most one `-`: stdin is one source. */
function readBatches(sources) {
  if (sources.filter((s) => s === '-').length > 1) throw new Error('--batch - twice: stdin is one source; put every line from stdin under one "--batch -"');
  const items = Object.assign([], { files: [] });
  for (const s of sources) { const got = readBatch(s, items.length); items.push(...got); items.files.push(...got.files); }
  if (!items.length) throw new Error('the batch has no entries');
  return items;
}

/** The batch file to delete after its append: an @file inside the run and outside evidence/ (a staging file, plan 056 2b). */
function stagingFile(run, arg) {
  if (!arg?.startsWith('@')) return null;
  const f = path.resolve(arg.slice(1));
  const rel = path.relative(run, f);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep)[0] === 'evidence') return null;
  return f;
}

/** The kinds and what an append checks, drawn from the code's own tables (KINDS, REFUSAL_CHECKS) so that no playbook
 *  has to describe them. */
function helpTables() {
  const field = (spec, f) => `${f}${spec.types[f] === STR ? '' : ` (${spec.types[f]})`}${spec.enums?.[f] ? `: ${spec.enums[f].join('|')}` : ''}`;
  const kinds = Object.entries(KINDS).map(([k, spec]) => `  kind ${k}: ${spec.required.map((f) => field(spec, f)).join(', ')}${spec.anyOf ? `, and ${spec.anyOf.join(' or ')}` : ''}`);
  return [
    'kinds of a line (append <run> <kind> <json>; other fields are kept; ts, session and sha are added by the tool; a field marked (number) or (list) is not a string):',
    ...kinds,
    '  optional, read by the cockpit: on a gate or step, summary (one plain sentence for the owner, at most 160 characters, no IDs); on a waiting gate, ask {kind: decision|question|approval, question, items: [{n, title, choices: [{letter, text}], recommended}]}; on a step, milestone (a key of MILESTONES in tools/cockpit/progress.mjs), agent, agent_id (the ID the dispatch returned, so a later session can continue it), report, back: true (a return to earlier work), late: true (written after the fact)',
    '  an evidence line with the id of an earlier one and status refuted overturns it; a process a run may not stop (a machine-wide service it started) gets event kept with a reason; a side_effect of a file sent carries body: ship/<file>',
    '  an append is refused (exit 2, nothing written) for: a field that is missing or of the wrong type, a value that looks like a credential, an answer line whose words are not the owner\'s, a path outside the run, a hyper mode line without its trigger phrase (it unlocks outward actions), a failed render check, a ledger ending in a partial line.',
    '  a finding of form only is a warning (printed as "warning: <check>: <problem>", recorded in refusals.jsonl with level warning, the line still written): a learning line, a failed gate with no summary, a given snap, a boolean flag that is not one, a dispatch or deviation ID of the wrong form, a label problem.',
  ];
}

const USAGE = [
  'usage: ledger.mjs <command> ... (exit 0 done; 1 a main checkout changed (snapshot), nothing found (has), a ledger that fails validate, a failed render check, an open run (new); 2 a refused append or a usage error)',
  '  new <playbook> <subject> [--cwd <dir>] [--hint <h>] [--vault <dir>]   (prints run, previous, project, mode and `median estimate:`, the median active minutes of this playbook\'s runs of the project in the last 30 days, or none; then `e2e kit:`, the bound kit or none, and each repository\'s `test command`)',
  '  close <run> <done|partial|abandoned> --final <file> [--candidate <text>] [--left <text>]   (plan 101: ends the run in one call: final-message.md from <file>, report.md from it when the run has none, the closing step with next END, then validate; plan 103: and the run note, <subject>/logs/notes.yaml, and the metrics line; --candidate and --left go to the note)',
  '    done: every Done when item of the playbook is met; partial: one is not, or an exit ended the run; abandoned: the owner stopped it. The cockpit reads `## Outcome`, `## Not done` and `## Next` in report.md. Stop your processes first; run the printed records sync as it is, and report a refused one, never force it',
  '    e.g. node "$EOS_CORE/tools/run-state/ledger.mjs" new bug-resolution ABC-123',
  '  append <run> <kind> <json|@file|->  |  append <run> --batch <@file|-> [--batch <@file|->]... [--check <file>]...   (one "<kind> <json>" per line; every source validated and written as one batch, in order; at most one "-")',
  '    e.g. node "$EOS_CORE/tools/run-state/ledger.mjs" append "$RUN" --batch @"$RUN/work/sub-lines.txt" --batch - --check "$RUN/sheets/plan.md" < lines.txt   (a lines file: one "<kind> <json>" per line)',
  '    a batch may also carry the run files its lines cite, so a record and its line are one call: a block "file <path under the run> <<<END", the file\'s lines, then a line "END"; each is written before the lines are checked, Markdown and every file under ship/ or sheets/ but JSON or code are render-checked as --check files, and a refused call restores every file as it was (one it cannot restore is named); a path outside the run (through a link included), with \\ or :, a ~<digit> short-name segment, ledger.jsonl, state.yaml or refusals.jsonl in any case or by their real name, or a credential-shaped value refuses the call',
  '    next, progress and state ride on any line kind (a step line is optional)',
  `    state is an object of the keys a line may set: ${Object.entries(LINE_STATE).map(([k, t]) => (k === 'status' ? `status: ${STATUS.join('|')}` : `${k}${t === STR ? '' : ` (${t})`}`)).join(', ')}; any other key is refused (repos and handoff are rewritten by hand, then validate)`,
  '  has <run> --kind <kind> [--<field> <value>]...',
  '    e.g. node "$EOS_CORE/tools/run-state/ledger.mjs" has "$RUN" --kind side_effect --action push --target fe@fix/x@abc123abc123',
  '  outward <run> <action> <target> [--answer <sheet>/<item>]   (plan 103: the one call before an outward action: exit 0 clear to act; 1 already done, or no owner answer covers it, the reason printed; 2 a usage error, a malformed target or an unreadable ledger). After an action whose result is unknown (a timeout, an error status), read the target before any retry',
  '    e.g. node "$EOS_CORE/tools/run-state/ledger.mjs" outward "$RUN" comment fe#5/c1 --answer ship/2',
  '  snapshot <run> [--checkout <key>=<dir>]... [--cwd <dir>] [--vault <dir>]',
  '    e.g. node "$EOS_CORE/tools/run-state/ledger.mjs" snapshot "$RUN" --checkout fe="$MAIN_CHECKOUT"',
  '  defaults <run> [--project <project.yaml>] [--checkout <key>=<dir>]... [--cwd <dir>] [--vault <dir>]',
  '    prints the defaults for the bindings the playbook of the run uses that the project leaves unbound, one line each (binding: default, resting on source), or none; the Defaults taken line of the go-ahead lists them. e.g. node "$EOS_CORE/tools/run-state/ledger.mjs" defaults "$RUN"',
  '  open <run>',
  '    prints the status alone, the two lines every append ends with: processes still up (pid or task and command), then the last step, the last gate and next. e.g. node "$EOS_CORE/tools/run-state/ledger.mjs" open "$RUN"',
  '  validate <run>',
  '    e.g. node "$EOS_CORE/tools/run-state/ledger.mjs" validate "$RUN"',
  ...helpTables(),
].join(String.fromCharCode(10));

/** `new <playbook> <subject> [--cwd <dir>] [--hint <h>] [--vault <dir>] [--now <ISO>]`: prints `run:`, `previous:`, `project:`, `mode:`, the median and testToolLines; exit 1 with `open: <run>` when one is open. */
function mainNew(playbook, subject, rest) {
  const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : undefined; };
  if (!playbook || !subject) { console.error(USAGE); return 2; }
  const cwd = path.resolve(opt('--cwd') ?? process.cwd());
  let vault = opt('--vault');
  if (!vault) vault = locateVault({ env: process.env, core: path.resolve(import.meta.dirname, '..', '..') }).vault;
  const r = newRun({ playbook, subject, cwd, hint: opt('--hint'), vault: vault ? path.resolve(vault) : undefined, now: opt('--now') ? new Date(opt('--now')) : new Date() });
  const tools = testToolLines(r.project, vault ? path.resolve(vault) : undefined).join('\n');
  if (r.open) { console.log(`open: ${r.open}\n${tools}`); console.log(`a live open run of this playbook and subject exists (active in the last ${STALE_DAYS} days, current contract): resume it as ${(playbookFile('_shared/resume.md') ?? 'the resume file of the shared playbook files').replace(/\\/g, '/')} says, never start a second`); return 1; }
  for (const a of r.abandoned ?? []) console.log(`abandoned: ${a}`);
  console.log(`run: ${r.run}\nprevious: ${r.previous ?? '~'}\nproject: ${r.id}\nmode: ${r.mode}`);
  // plan 103 S5: the field median the estimate starts from, so no separate scan; offline, never a failure
  let med = null; try { med = medianEstimate(r.run, playbook); } catch { /* no data: none */ }
  console.log(med ? `median estimate: ${med.median} min (${med.n} run${med.n === 1 ? '' : 's'} of ${playbook}, 30 days)` : 'median estimate: none');
  console.log(tools);
  return 0;
}

function main(argv) {
  const [cmd, run, ...all] = argv;
  if (cmd === '--help' || cmd === '-h' || cmd === 'help') { console.log(USAGE); return 0; }
  if (cmd === 'new') {
    try { return mainNew(run, all[0], all.slice(1)); } catch (e) { console.error(`ledger: ${e.message}`); return 2; }
  }
  const check = []; const rest = [];
  for (let i = 0; i < all.length; i++) {
    if (cmd === 'append' && all[i] === '--check' && all[i + 1] !== undefined) check.push(path.resolve(all[++i]));
    else rest.push(all[i]);
  }
  try {
    if (cmd === 'append') {
      const [kind, json] = rest;
      if (!run || !kind || json === undefined) { console.error(USAGE); return 2; }
      if (kind === '--batch') {
        const sources = [];
        for (let i = 0; i < rest.length; i += 2) {
          if (rest[i] !== '--batch' || rest[i + 1] === undefined) { console.error(`ledger: after --batch sources only --batch <@file|-> follows, got ${rest[i]}`); return 2; }
          sources.push(rest[i + 1]);
        }
        const warnings = [];
        const items = readBatches(sources);
        // the files of the blocks are written, their prose checked as --check files, and all restored if the lines are refused
        const objs = withBatchFiles(path.resolve(run), items.files, (prose) => appendMany(path.resolve(run), items, { check: [...check, ...prose], warnings }));
        console.log(`appended ${objs.length} entries (${objs.map((o) => o.kind).join(', ')}) at ${objs[0].ts}`);
        for (const src of sources) {
          const staged = stagingFile(path.resolve(run), src);
          if (staged) { fs.rmSync(staged, { force: true }); console.log(`deleted the staging file ${path.relative(path.resolve(run), staged).split(path.sep).join('/')}`); }
        }
        for (const w of warnings) console.log(w);
        for (const l of [...snapLines(objs), ...booksLines(path.resolve(run)), ...statusLines(path.resolve(run))]) console.log(l);
        return 0;
      }
      const warnings = [];
      const obj = append(path.resolve(run), kind, readJson(json), { check, warnings });
      console.log(`appended ${kind} at ${obj.ts}`);
      for (const w of warnings) console.log(w);
      for (const l of [...snapLines([obj]), ...booksLines(path.resolve(run)), ...statusLines(path.resolve(run))]) console.log(l);
      return 0;
    }
    if (cmd === 'snapshot') {
      if (!run) { console.error(USAGE); return 2; }
      const opt = (name) => { const i = all.indexOf(name); return i >= 0 ? all[i + 1] : undefined; };
      const checkouts = [];
      for (let i = 0; i < all.length; i++) if (all[i] === '--checkout') { const m = /^([^=]+)=(.+)$/.exec(all[i + 1] ?? ''); if (!m) { console.error('ledger: --checkout needs <key>=<dir>'); return 2; } checkouts.push([m[1], path.resolve(m[2])]); }
      const r = snapshotMain(path.resolve(run), { checkouts, cwd: path.resolve(opt('--cwd') ?? process.cwd()), vault: opt('--vault') });
      console.log(r.line);
      return r.changed ? 1 : 0;
    }
    if (cmd === 'defaults') {
      if (!run) { console.error(USAGE); return 2; }
      const opt = (name) => { const i = all.indexOf(name); return i >= 0 ? all[i + 1] : undefined; };
      const checkouts = [];
      for (let i = 0; i < all.length; i++) if (all[i] === '--checkout') { const m = /^([^=]+)=(.+)$/.exec(all[i + 1] ?? ''); if (!m) { console.error('ledger: --checkout needs <key>=<dir>'); return 2; } checkouts.push([m[1], path.resolve(m[2])]); }
      const lines = runDefaults(path.resolve(run), { project: opt('--project') ? path.resolve(opt('--project')) : undefined, checkouts, cwd: path.resolve(opt('--cwd') ?? process.cwd()), vault: opt('--vault') });
      console.log(lines.length ? lines.join('\n') : 'none');
      return 0;
    }
    if (cmd === 'has') {
      const filters = {}; let kind;
      for (let i = 0; i < rest.length; i += 2) {
        const k = rest[i]; const v = rest[i + 1];
        if (!k?.startsWith('--') || v === undefined) { console.error(USAGE); return 2; }
        if (k === '--kind') kind = v; else filters[k.slice(2)] = v;
      }
      if (!run || !kind) { console.error(USAGE); return 2; }
      const found = has(path.resolve(run), kind, filters);
      for (const e of found) console.log(JSON.stringify(e));
      if (!found.length) console.log('none');
      return found.length ? 0 : 1;
    }
    if (cmd === 'outward') { // plan 103 S5: one call before an outward action: already done? and does the owner's answer cover it?
      const [action, target, ...flags] = rest;
      const ai = flags.indexOf('--answer');
      if (!run || !action || !target || action.startsWith('--') || target.startsWith('--') || (flags.length && (ai !== 0 || flags.length !== 2))) { console.error(USAGE); return 2; }
      const { done, problems } = outwardCheck(path.resolve(run), action, target, { answer: flags[1], session: process.env.CLAUDE_CODE_SESSION_ID ?? process.env.CLAUDE_SESSION_ID });
      if (done.length) { console.log(`already done: ${action} ${target} (${JSON.stringify(done.at(-1))}); skip it`); return 1; }
      for (const p of problems) console.log(`outward: ${p}`);
      if (problems.length) return 1;
      console.log(`outward clear: ${action} ${target}`);
      return 0;
    }
    if (cmd === 'close') { // plan 101: the run ends in one call, its core files written by the tool, never found by refusals
      const [status, flag, final, ...more] = rest;
      if (!run || !CLOSED.includes(status) || flag !== '--final' || !final) { console.error(USAGE); return 2; }
      const extra = {}; // --candidate <text> / --left <text>: the closer's draft for the note
      for (let i = 0; i < more.length; i += 2) {
        if (!['--candidate', '--left'].includes(more[i]) || more[i + 1] == null) { console.error(USAGE); return 2; }
        extra[more[i].slice(2)] = more[i + 1];
      }
      const dir = path.resolve(run); requireRun(dir);
      if (!fs.existsSync(final)) { console.error(`ledger: close: no final message at ${final}`); return 2; }
      let current = null;
      try { current = parse(fs.readFileSync(path.join(dir, STATE), 'utf8')).status; } catch { /* validate names it */ }
      if (CLOSED.includes(current)) { console.error(`ledger: close: the run is already closed (${current})`); return 2; }
      if (!fs.existsSync(path.join(dir, 'intake.md'))) { console.error('ledger: close: intake.md is missing: write the request as received there (a file block of any batch), then close'); return 2; }
      const text = fs.readFileSync(final, 'utf8');
      const written = [];
      const restore = () => { for (const [p, old] of written) { if (old === null) fs.rmSync(p, { force: true }); else fs.writeFileSync(p, old); } };
      const write = (rel, body) => { const p = path.join(dir, rel); written.push([p, fs.existsSync(p) ? fs.readFileSync(p) : null]); fs.writeFileSync(p, body); };
      try {
        write('final-message.md', text);
        if (!fs.existsSync(path.join(dir, 'report.md'))) write('report.md', text);
        // the render and label check the final message gets before the status is set
        const obj = append(dir, 'step', { step: 'F', result: `closed ${status}`, next: 'END', state: { status } }, { check: written.map(([p]) => p), warnings: [] });
        console.log(`closed ${status} at ${obj.ts}: ${written.map(([p]) => path.basename(p)).join(', ')} written`);
      } catch (e) {
        restore();
        throw e;
      }
      // plan 103 S5: the run note and its metrics line, never a failure of the close
      const note = writeRunNote(dir, status, text, process.env.CLAUDE_CODE_SESSION_ID ?? process.env.CLAUDE_SESSION_ID, extra);
      console.log(note.line);
      if (note.wrote) writeRunMetrics(dir); // async import: the process ends when it settles
      // plan 104 S1: the run is closed; what validate still finds is reported, never a failure of the close
      for (const e of validateRun(dir)) console.log(`warning: ${e}`);
      console.log(recordsSyncLine(dir));
      return 0;
    }
    if (cmd === 'open') {
      if (!run) { console.error(USAGE); return 2; }
      requireRun(path.resolve(run));
      for (const l of statusLines(path.resolve(run))) console.log(l);
      return 0;
    }
    if (cmd === 'validate') {
      if (!run) { console.error(USAGE); return 2; }
      const errs = validateRun(path.resolve(run));
      if (errs.length) { for (const e of errs) console.error(e); return 1; }
      console.log('valid');
      const un = uncitedWarning(path.resolve(run));
      if (un) console.log(un);
      for (const w of refutedWarnings(path.resolve(run))) console.log(w);
      console.log('DoD H rows (from the ledger; read here, not copied into report.md):');
      for (const l of dodRows(path.resolve(run))) console.log(l);
      return 0;
    }
    console.error(USAGE);
    return 2;
  } catch (e) {
    if (e.renderLines) { for (const l of e.renderLines) console.log(l); console.error(`ledger: ${e.message}`); return 1; }
    console.error(`ledger: ${e.message}`); return 2;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
