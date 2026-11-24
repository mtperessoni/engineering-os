// Plan 036: a run records the facts the ledger and state lack, once. Stamps that restate them are gone from every playbook.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const T = { timeout: 10_000 };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLAYBOOKS = path.join(ROOT, 'playbooks');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));

// A stamp: an evidence ID ending in -time, -outward, -labels or -render, in any spelling a template uses.
const STAMP = /E-[A-Za-z0-9.{}<>_ -]*?-(time|outward|labels|render)\b/;

test('no playbook asks for a time, outward, labels or render record', T, () => {
  const hits = walk(PLAYBOOKS).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => STAMP.test(l)))
    .map(([f, n, l]) => `${path.relative(ROOT, f)}:${n}: ${l.trim().slice(0, 120)}`);
  assert.deepEqual(hits, []);
});

// The same records, said in prose: a budget check or a render or label check written to its own record.
const PROSE = /budget (record|evidence)|budget check's evidence|Record the result as one `evidence` line|E-\{id of this sheet's budget/i;

test('no playbook asks in prose for a budget, render or label record', T, () => {
  const hits = walk(PLAYBOOKS).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => PROSE.test(l)))
    .map(([f, n, l]) => `${path.relative(ROOT, f)}:${n}: ${l.trim().slice(0, 120)}`);
  assert.deepEqual(hits, []);
});

test('the run contract defines the gate snapshot, and Finish writes it before the report', T, () => {
  const contract = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'run-contract.md'), 'utf8');
  assert.match(contract, /\*\*Gate snapshot\*\*[^\n]*E-<gate id>-snap/);
  const dod = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'dod.md'), 'utf8');
  assert.ok(dod.indexOf('E-Finish-snap') >= 0 && dod.indexOf('E-Finish-snap') < dod.indexOf('write `report.md`'), 'dod.md appends E-Finish-snap before it writes report.md');
});

test('the final message points to the sheet or report instead of restating it', T, () => {
  const msg = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'final-message.md'), 'utf8');
  assert.doesNotMatch(msg, /Defaults taken and deviations/);
  assert.doesNotMatch(msg, /^- Not done:/m);
  assert.match(msg, /the message points to it/);
});

// Plan 051 slice 3: append validates and prints the budget, so the contract orders neither as a call of its own.
test('the run contract orders no validate or budget check as a call of its own at every gate or progress line', T, () => {
  const contract = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'run-contract.md'), 'utf8');
  assert.doesNotMatch(contract, /\*\*Validate\*\* after creating, after every rewrite, at every gate/);
  assert.doesNotMatch(contract, /run it before each progress line/);
  assert.match(contract, /\*\*Validate\*\*[^\n]*every append[^\n]*prints/);
  assert.match(contract, /every append prints `budget: elapsed_min/);
  assert.match(contract, /--check <file>/);
  assert.doesNotMatch(contract, /`cat` hides what a run loaded/);
});

test('evidence-records.md section 2 asks for a heredoc batch line, not a JSON file per line', T, () => {
  const rec = fs.readFileSync(path.join(PLAYBOOKS, 'bug-resolution', 'references', 'evidence-records.md'), 'utf8');
  assert.doesNotMatch(rec, /Pass the JSON as a file/);
  assert.doesNotMatch(rec, /E-G1\.json/);
  assert.match(rec, /--batch -/);
});

// Plan 051, closing: the append of the G4 line runs the g4 check itself, so P6 orders no call of its own for it.
test('bug-resolution P6 orders no g4 call of its own: the append of the gate line runs it', T, () => {
  const p6 = fs.readFileSync(path.join(PLAYBOOKS, 'bug-resolution', 'references', 'phases', 'p6-verify.md'), 'utf8');
  assert.doesNotMatch(p6, /checks\.mjs" g4 <run>/);
  assert.match(p6, /`ledger\.mjs append` refuses a G4 `pass` line when[^\n]*unless the line carries `repro_open`/);
  assert.match(p6, /G4 · evidence · pass:[^\n]*changed oracle: `repro_open`/);
});

// Review 1 of plan 051 (Low): the budget prints after an append, so the snapshot says which print its minutes are.
test('the gate snapshot says where its minutes come from', T, () => {
  const contract = fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'run-contract.md'), 'utf8');
  assert.match(contract, /\*\*Gate snapshot\*\*[^\n]*`elapsed_min` and `stop_at_min` \(last `budget:` line\)/);
});

// Plan 056 slice 2b: a record kind with no reader is not written; each kind keeps the reader its table names.
const read = (...p) => fs.readFileSync(path.join(PLAYBOOKS, ...p), 'utf8');
// feature-development is slice 5's and run-audit slice 3's (another worktree): their staging lines are reported as gaps.
const OWNED_ELSEWHERE = /^playbooks[\\/](feature-development|run-audit)[\\/]/;
const hitsOf = (re) => walk(PLAYBOOKS).filter((f) => !OWNED_ELSEWHERE.test(path.relative(ROOT, f))).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => re.test(l)))
  .map(([f, n, l]) => `${path.relative(ROOT, f)}:${n}: ${l.trim().slice(0, 120)}`);

test('2b: no playbook keeps an appended staging file; the append deletes it', T, () => {
  assert.deepEqual(hitsOf(/appended-<k>|\.appended-|then the rename contract/), []);
  assert.match(read('_shared', 'run-contract.md'), /`--batch @<file>` deletes that file once its lines are in/);
});

test('2b: a step line asks for no model or minutes: the session digest holds them', T, () => {
  const row = read('_shared', 'run-contract.md').split('\n').find((l) => l.startsWith('  | `step` |'));
  assert.doesNotMatch(row, /`model`|`minutes`/);
  assert.deepEqual(hitsOf(/`agent`, `model`|`report`(,| and) `minutes`/), []);
  // Review of plan 056: two dispatch paragraphs still said the step line records the model.
  const recordsModel = /`step` lines? records? (?:`?model|the model)/;
  assert.deepEqual(walk(PLAYBOOKS).filter((f) => recordsModel.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(PLAYBOOKS, f)), []);
});

test('2b: a per-check note only when it holds more than its claim; saved outputs only for the reproduction and the final regression run', T, () => {
  const c = read('_shared', 'run-contract.md');
  assert.match(c, /\*\*Per-check notes\.\*\*[^\n]*only when[^\n]*`confirmed` claim/);
  assert.match(c, /`artifact: "digest: <command>"`/);
  assert.match(c, /only the reproduction's and the final regression run's/);
  assert.deepEqual(hitsOf(/evidence\/E-S[356]\.md/), []);
  const fin = read('bug-resolution', 'references', 'evidence-records.md').split('## 4.')[1];
  for (const row of fin.split('\n').filter((l) => /^\| (Related|Lint|e2e|Full suite)/.test(l))) assert.doesNotMatch(row, /\{file\}/, row);
});

test('2b: the story is written once, in final-message.md; report.md holds the diagnosis and the proof table', T, () => {
  const msg = read('_shared', 'final-message.md');
  assert.match(msg, /At Finish it is the story/);
  assert.match(msg, /\*\*Not done:\*\*/);
  const closing = read('bug-resolution', 'assets', 'closing.md');
  for (const h of ['Claims', 'Defaults taken and deviations', 'Side effects', 'Not done', 'Time', 'Next']) assert.doesNotMatch(closing, new RegExp(`^## ${h}$`, 'm'), h);
  assert.match(closing, /final-message\.md/);
  assert.match(read('ticket-tester', 'assets', 'report.md'), /final-message\.md/);
  assert.match(read('_shared', 'resume.md'), /Not done of its `final-message\.md`/);
  const ship = read('bug-resolution', 'assets', 'ship.md');
  assert.match(ship, /Diagnosis: as approved at the go-ahead/);
  assert.doesNotMatch(ship, /regression test \{N\}\/\{N\}; related checks/, 'the ship sheet points to evidence/final.md instead of restating its rows');
});

// Slice 4: the base rule. Every playbook names its items and the proof each needs, in one table.
test('4: R-ART-02 points to run contract §4c, whose table names every playbook and only those', T, () => {
  const core = fs.readFileSync(path.join(ROOT, 'rules', 'core.md'), 'utf8');
  assert.match(core, /^R-ART-02: A run authors judgments[^\n]*tools derive facts[^\n]*run contract §4c/m);
  // §4c lives in shared/items.md, read on demand like §5a and §10, so the contract stays under its byte ceiling (EFF-29).
  assert.match(read('_shared', 'run-contract.md'), /§4c in `shared\/items\.md`/);
  const sec = read('_shared', 'items.md').split('## 4c.')[1] ?? '';
  const named = sec.split('\n').filter((l) => l.startsWith('| `')).flatMap((l) => l.split('|')[1].split(',').map((s) => s.replace(/[` ]/g, '')));
  const dirs = fs.readdirSync(PLAYBOOKS, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== '_shared').map((e) => e.name).sort();
  assert.deepEqual([...new Set(named)].sort(), dirs);
  assert.match(sec, /ac-verify\.md` §1/);
});

// The grader of 2b: a small fix that writes what its readers need validates with at most 15 authored record files.
// An authored record file: one under the record roles (intake.md, report.md, final-message.md, sheets/, evidence/,
// verification/, approved-files.txt) that no tool wrote. ship/ (bodies as sent), subagents/ (dispatch input and output,
// read by resume.md) and work/ (reasoning) are written too, but are not counted as records.
test('2b: a small-fix fixture run validates with at most 15 authored record files', T, () => {
  const run = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-small-fix-')), 'bug-resolution-r1');
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(run, rel)), { recursive: true }); fs.writeFileSync(path.join(run, rel), text); };
  const files = {
    'intake.md': 'Saving a draft drops the last row.\n## Bindings\n- tests: binding\n',
    'evidence/E-S8.md': '# E-S8\n- local stack at the base; probe pass at 10:02\n',
    'evidence/E-S8-preflight.md': '# Pre-flight\n- identity E2E_USER: known\n',
    'evidence/repro/cart.repro.spec.ts': "test('draft keeps its rows', () => {});\n",
    'evidence/repro/run-1.txt': 'command: npx playwright test cart.repro; exit 1; 1 failed\n',
    'evidence/G1.md': '# G1 X-1\n- Result: 3/3 runs red\n',
    'sheets/go-ahead.md': '# Go-ahead\n1. Fix. A) yes\n',
    'approved-files.txt': 'src/cart.ts\n',
    'evidence/E-S17.md': '# E-S17 fe\n- Green at HEAD: 3/3\n',
    'evidence/final.md': '# Final verification\n| Regression test | npx playwright test | 3/3 green | evidence/repro/run-1.txt | n/a |\n',
    'verification/ac-matrix.md': '| AC-1 | confirmed | E-S20 |\n',
    'sheets/ship.md': '# Ship\n1. Push. A)\n',
    'report.md': '# Closing report\nOutcome: done.\nStory, not done and next: final-message.md.\n',
    'final-message.md': 'X-1 done: fix pushed (confirmed, E-G4)\n',
    'ship/pr-fe.md': 'Fix the draft row.\n',
    'subagents/investigate-brief.md': '# brief\n',
    'subagents/investigate-report.md': 'report: done\n',
    'work/context-map.md': '# map\n',
  };
  for (const [rel, text] of Object.entries(files)) put(rel, text);
  const ts = '2026-11-18T10:00:00Z';
  put('ledger.jsonl', [
    { kind: 'evidence', id: 'E-S5', claim: 'fe main checkout at abc123def456, 0 changed lines', status: 'confirmed', artifact: 'digest: git status --porcelain' },
    { kind: 'evidence', id: 'E-G1', claim: 'repro red 3/3', status: 'confirmed', artifact: 'evidence/G1.md', evidence_kind: 'reproduction' },
    { kind: 'step', step: 'S9', result: 'investigation returned', agent: 'eos-executor', brief: 'subagents/investigate-brief.md', report: 'subagents/investigate-report.md' },
    { kind: 'step', step: 'S12', result: 'an old line keeps its dispatch fields', model: 'claude-opus-5-5', minutes: 12 },
    { kind: 'gate', id: 'G1', result: 'pass', evidence: 'E-G1 evidence/G1.md' },
    { kind: 'evidence', id: 'E-S20', claim: 'final verification green', status: 'confirmed', artifact: 'evidence/final.md' },
    { kind: 'gate', id: 'G4', result: 'pass', evidence: 'E-S20' },
  ].map((l) => JSON.stringify({ ts, ...l })).join('\n') + '\n');
  put('state.yaml', fs.readFileSync(path.join(PLAYBOOKS, '_shared', 'state.yaml'), 'utf8')
    .replace(/^playbook:.*$/m, 'playbook: bug-resolution').replace(/^subject:.*$/m, 'subject: X-1').replace(/^project:.*$/m, 'project: a')
    .replace(/^status:.*$/m, 'status: done').replace(/^next:.*$/m, 'next: END').replace(/^started:.*$/m, `started: "${ts}"`));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'run-state', 'ledger.mjs'), 'validate', run], { encoding: 'utf8', windowsHide: true });
  fs.rmSync(path.dirname(run), { recursive: true, force: true });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const authored = Object.keys(files).filter((f) => !/^(ship|subagents|work)\//.test(f));
  assert.ok(authored.length <= 15, `${authored.length} authored record files`);
});

// Plan 064 slice 2: the tools write the facts, the model the judgments; each document is written once.
test('064: the contract routes checks, processes, commits, answers and state keys through their tools', T, () => {
  const c = read('_shared', 'run-contract.md');
  for (const re of [/`check <run> --id/, /`proc start <run>/, /`commit <run> --message/, /`ledger\.mjs answers <run> --sheet/, /`ledger\.mjs set <run> <key> <value>`/, /\*\*One batch per step boundary\.\*\*/, /\*\*Documents written once\*\*/, /`validate` is read from the append of a gate line/]) assert.match(c, re, String(re));
  for (const f of ['check', 'proc', 'commit', 'answers', 'state-set']) assert.ok(fs.existsSync(path.join(ROOT, 'tools', 'run-state', `${f}.mjs`)), f);
  assert.match(read('_shared', 'operational-efficiency.md'), /## 7\. Records: the tool writes the fact/);
});

test('064: a subagent brief names the tools for checks, processes and commits, never a hand-written line for them', T, () => {
  for (const f of [['bug-resolution', 'assets', 'fix-brief.md'], ['bug-resolution', 'assets', 'investigate-brief.md'], ['ticket-tester', 'assets', 'fix-brief.md'], ['ticket-tester', 'assets', 'prove-brief.md']]) {
    const t = read(...f);
    assert.match(t, /through `check`/, f.join('/'));
    assert.match(t, /through `proc/, f.join('/'));
    assert.doesNotMatch(t, /\(`step`, `evidence`, `process`/, `${f.join('/')}: asks for a hand-written process line`);
  }
  assert.match(read('feature-development', 'references', 'tests.md'), /proc\.mjs" start/);
});

test('064: no playbook keeps a subagent id file; the id is a line of the progress file (a document nothing later reads)', T, () => {
  assert.deepEqual(hitsOf(/-id(?:-<repo>)?\.txt/), []);
  assert.match(read('_shared', 'run-contract.md'), /as the line `id <ID>`/);
});

test('no playbook keeps an appended staging copy or asks a step line for its model', T, () => {
  const hits = walk(PLAYBOOKS).flatMap((f) => {
    const t = fs.readFileSync(f, 'utf8');
    return [/\.appended-</.test(t) && `${path.relative(PLAYBOOKS, f)}: appended copy`, /`step` line with `agent` \(its ID\), `model`/.test(t) && `${path.relative(PLAYBOOKS, f)}: step model`].filter(Boolean);
  });
  assert.deepEqual(hits, []);
});

// Plan 064 slice 3: checks run static first and once per tree; the e2e harness is known before the spec is written.
test('064: the shared guidance holds the checks order, prove-once by tree hash and the e2e harness rule', T, () => {
  const g = read('_shared', 'operational-efficiency.md');
  for (const re of [/## 4\. Static checks before tests, once per tree/, /type check and lint on the touched files/i, /red run comes first/, /`check --same/, /tree hash/, /never reruns a subagent's recorded check/, /## 8\. e2e: the harness is known before the spec/, /login, data and server recipes/, /candidate/, /only the affected spec/i, /one e2e subagent per run/i]) assert.match(g, re, String(re));
});

test('064: every step that runs checks reads the order and the check line by reference', T, () => {
  const files = [['bug-resolution', 'references', 'phases', 'p4-fix.md'], ['bug-resolution', 'references', 'phases', 'p6-verify.md'], ['bug-resolution', 'assets', 'fix-brief.md'], ['feature-development', 'assets', 'build-brief.md'], ['feature-development', 'references', 'tests.md'], ['ticket-tester', 'references', 'fix-to-green.md'], ['pr-feedback', 'SKILL.md']];
  for (const f of files) assert.match(read(...f), /operational-efficiency\.md` §4/, f.join('/'));
  for (const f of [['bug-resolution', 'references', 'phases', 'p6-verify.md'], ['feature-development', 'references', 'tests.md'], ['ticket-tester', 'references', 'fix-to-green.md']]) assert.match(read(...f), /check --same/, `${f.join('/')}: reads the line, no rerun`);
  assert.match(read('feature-development', 'assets', 'build-brief.md'), /red run[^.]*before/i);
});

test('064: the map step reads the login, data and server recipes; the e2e work starts from them and runs the affected spec only', T, () => {
  for (const f of [['bug-resolution', 'assets', 'investigate-brief.md'], ['feature-development', 'assets', 'map-brief.md']]) assert.match(read(...f), /login, data and server recipes/, f.join('/'));
  const t = read('feature-development', 'references', 'tests.md');
  assert.match(t, /only the affected spec/);
  assert.match(t, /one e2e subagent per run/i);
  assert.match(read('bug-resolution', 'assets', 'investigate-brief.md'), /reproduction\.md` §2a/);
});
