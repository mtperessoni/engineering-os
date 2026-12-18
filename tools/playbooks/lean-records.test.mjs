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

// Plan 076 slice 2 (audit F-67, P-DESIGN): design is proved by values read from the design source against rendered values;
// a screenshot shows structure and order only (plan 099: the item table of items.md is gone, the goal lives in design-parity.md).
test('a design item is proved by values against the rendered UI, never by a side-by-side screenshot', T, () => {
  const dp = read('_shared', 'design-parity.md');
  assert.match(dp, /compared with the bound design by value \(spacing, size, colour, radius, type, copy\)/);
  assert.match(dp, /A design given only as an image supports structure and order only/);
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

// Plan 103 S2: labels are words. The one rule (sheets.md, Labels) teaches `(confirmed)` / `(probable)` with an optional ID, and an
// absence claim that names its snapshot or check; the label tool (checks.mjs) accepts it. No other playbook text may teach that a
// bare label is refused (the plan 069 rule it replaces).
test('the one label rule teaches the word label, the optional ID and the absence exception', T, () => {
  const labels = read('_shared', 'sheets.md').split('\n').find((l) => l.startsWith('- **Labels**'));
  assert.ok(labels, 'sheets.md has its Labels bullet');
  assert.match(labels, /`\(confirmed\)` or `\(probable\)`/);
  assert.match(labels, /optional/);
  assert.match(labels, /absence claim[^.]*snapshot or the check/);
  const refused = ['bug-resolution', 'doc-audit', 'feature-development', 'pr-review', 'run-audit', 'ticket-tester', '_shared'].flatMap((d) => walk(path.join(PLAYBOOKS, d)))
    .filter((f) => /a bare `?\(confirmed\)`? is refused|label cites no ID/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  assert.deepEqual(refused, []);
});
