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

const read = (...p) => fs.readFileSync(path.join(PLAYBOOKS, ...p), 'utf8');

test('2b: the story is written once, in final-message.md; report.md holds the diagnosis and the proof table', T, () => {
  const closing = read('bug-resolution', 'assets', 'closing.md');
  // Plan 075 (owner's O14): Not done and Next are the report's own sections, the ones the cockpit reads.
  for (const h of ['Not done', 'Next']) assert.match(closing, new RegExp(`^## ${h}$`, 'm'), h);
});

// Slice 4: the base rule. Every playbook names its items and the proof each needs, in one table.
test('4: R-ART-02 points to run contract §4c, whose table names every playbook and only those', T, () => {
  const sec = read('_shared', 'items.md').split('## 4c.')[1] ?? '';
  const named = sec.split('\n').filter((l) => l.startsWith('| `')).flatMap((l) => l.split('|')[1].split(',').map((s) => s.replace(/[` ]/g, '')));
  const dirs = fs.readdirSync(PLAYBOOKS, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== '_shared').map((e) => e.name).sort();
  assert.deepEqual([...new Set(named)].sort(), dirs);
});

// Plan 076 slice 2 (audit F-67, P-DESIGN): design is proved by values read from the design source against rendered
// values, in a check the project's e2e runner executes; a screenshot shows structure and order only. Every playbook
// that changes UI has the design item, bug-resolution included, and no design vendor or tool is named.
test('4c: a design item is proved by values against the rendered UI, never by a side-by-side screenshot', T, () => {
  const sec = read('_shared', 'items.md').split('## 4c.')[1] ?? '';
  const row = (pb) => sec.split('\n').find((l) => l.startsWith(`| \`${pb}\``)) ?? '';
  for (const pb of ['bug-resolution', 'feature-development']) assert.match(row(pb), /design/, pb);
  assert.doesNotMatch(sec, /a linked frame: `capture`/);
  // Plan 078 slice 7b-2: the design item cites P-DESIGN (values, a screenshot shows structure only) and design-parity.md, which measures through the adapter.
  assert.match(sec, /proved as \[R-PROOF-01\] P-DESIGN and `shared\/design-parity\.md` say/);
  assert.match(read('_shared', 'design-parity.md'), /rendered values through the adapter/);
  assert.doesNotMatch(sec, /\bframe\b|getComputedStyle/i, 'no frame-based tool or platform API; doc-audit tool-term holds the vendor names');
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
    'evidence/repro/run-1.txt': 'command: npx zorkrun test cart.repro; exit 1; 1 failed\n',
    'evidence/G1.md': '# G1 X-1\n- Result: 3/3 runs red\n',
    'sheets/go-ahead.md': '# Go-ahead\n1. Fix. A) yes\n',
    'approved-files.txt': 'src/cart.ts\n',
    'evidence/E-S17.md': '# E-S17 fe\n- Green at HEAD: 3/3\n',
    'evidence/final.md': '# Final verification\n| Regression test | npx zorkrun test | 3/3 green | evidence/repro/run-1.txt | n/a |\n',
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
});

// Plan 069 eval r2: a playbook that keeps a run ledger teaches the label `append --check` holds a sheet to (contract §7):
// feature-development taught `(confirmed)` alone, and 3 trials had their sheets refused for it.
const LEDGER_PLAYBOOKS = ['bug-resolution', 'doc-audit', 'feature-development', 'pr-review', 'run-audit', 'ticket-tester', '_shared'];
const BARE_LABEL = /`\(confirmed\)`|\(probable: what would confirm it\)/;

test('every playbook with a run ledger teaches the label with its evidence ID', T, () => {
  const hits = LEDGER_PLAYBOOKS.flatMap((p) => walk(path.join(PLAYBOOKS, p))).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => BARE_LABEL.test(l)))
    .map(([f, n, l]) => `${path.relative(ROOT, f)}:${n}: ${l.trim().slice(0, 120)}`);
  assert.deepEqual(hits, []);
});

// Plan 075 (owner's O14): dod.md said Not done and Next appear only in the final message, while the cockpit reads them
// from report.md. The report writes them once, as sections; the final message takes them from there.
test('O14: Not done and Next are report.md sections the cockpit reads, and the final message takes them from the report', T, async () => {
  const { reportSaid } = await import('../cockpit/sources/runs.mjs');
  for (const asset of [['bug-resolution', 'assets', 'closing.md'], ['ticket-tester', 'assets', 'report.md']]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'o14-'));
    try {
      fs.writeFileSync(path.join(dir, 'report.md'), read(...asset));
      const why = reportSaid(dir, 'done', { map: new Map(), parses: 0 });
      assert.ok(why.not_done.length >= 1, `${asset.join('/')}: the cockpit finds the Not done section`);
      assert.ok(why.next.length >= 1, `${asset.join('/')}: the cockpit finds the Next list`);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
});
