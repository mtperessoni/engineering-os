// phase.mjs prints the files a playbook phase reads on entry, in one call (plan 051 slice 3b). Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { install } from '../install-skill.mjs';

const T = { timeout: 20000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const PHASE = path.join(CORE, 'tools', 'playbooks', 'phase.mjs');
const MEASURE = path.join(CORE, 'changes', '036-lean-run-records', 'measure.mjs');

const run = (...args) => spawnSync(process.execPath, [PHASE, ...args], { encoding: 'utf8', windowsHide: true });
/** The header lines of a phase's output, without the `=== ` and ` ===` marks. */
const headers = (out) => [...out.matchAll(/^=== (.+) ===$/gm)].map((m) => m[1]);

// What the "Read on entry" column of bug-resolution lists for each phase, less what a step reads on one branch only
// (`only when`) and what the subagent reads (inside parentheses). A whole file covers a section of the same file.
const WANT = {
  P0: ['references/phases/p0-start.md', 'shared/run-contract.md §intro', 'shared/run-contract.md §1', 'shared/run-contract.md §2', 'shared/run-contract.md §4', 'shared/run-contract.md §6', 'shared/run-contract.md §Before the first sheet', 'shared/estimating.md'],
  P1: ['references/phases/p1-reproduce.md (first section only)', 'shared/knowledge.md', 'assets/investigate-brief.md', 'shared/subagents.md'],
  P2: ['references/phases/p2-diagnose.md', 'assets/diagnose-brief.md'],
  P3: ['references/phases/p3-go-ahead.md', 'shared/sheets.md', 'shared/run-contract.md §6a', 'references/messages.md', 'assets/go-ahead.md', 'shared/ac-verify.md §1', 'shared/design-parity.md §5'],
  P4: ['references/phases/p4-fix.md (first section only)', 'assets/fix-brief.md'],
  P5: ['references/phases/p5-review.md', 'shared/review-brief.md'],
  P6: ['references/phases/p6-verify.md'],
  P7: ['references/phases/p7-ship.md', 'assets/ship.md', 'assets/ticket-comment.md', 'shared/outward.md'],
  Finish: ['references/phases/finish.md', 'shared/dod.md §1', 'shared/dod.md §2', 'shared/dod.md §4', 'shared/dod.md §5', 'shared/closer-brief.md'],
};
const BUG = path.join(CORE, 'playbooks', 'bug-resolution');
const fileOf = (rel) => (rel.startsWith('shared/') ? path.join(CORE, 'playbooks', '_shared', rel.slice(7)) : path.join(BUG, rel));

test('bug-resolution: the files printed for each phase are the column\'s list, in its order', T, () => {
  for (const [id, want] of Object.entries(WANT)) {
    const r = run('bug-resolution', id);
    assert.equal(r.status, 0, `${id}: ${r.stderr}`);
    assert.deepEqual(headers(r.stdout), want, id);
  }
});

test('a phase is named by its id in any letter case, and by the playbook folder', T, () => {
  assert.deepEqual(headers(run(BUG, 'p5').stdout), WANT.P5);
  assert.deepEqual(headers(run('bug-resolution', 'finish').stdout), WANT.Finish);
});

test('each whole file is printed as it is on disk, under its header', T, () => {
  const out = run('bug-resolution', 'P5').stdout;
  for (const rel of WANT.P5) assert.ok(out.includes(`=== ${rel} ===\n${fs.readFileSync(fileOf(rel), 'utf8')}`), rel);
});

test('a section request prints only that section', T, () => {
  const out = run('bug-resolution', 'P3').stdout;
  const part = out.slice(out.indexOf('=== shared/ac-verify.md §1 ===\n'));
  assert.ok(part.includes('## 1. Proof methods'));
  assert.ok(!part.includes('## 2. Before the first item'), 'the next section stays out');
  const whole = fs.readFileSync(fileOf('shared/ac-verify.md'), 'utf8');
  assert.ok(part.length < whole.length);
});

test('P0 prints the contract parts it uses, each once, never the whole file (plan 075 slice 8)', T, () => {
  const out = run('bug-resolution', 'P0').stdout;
  const parts = headers(out).filter((h) => h.startsWith('shared/run-contract.md'));
  assert.deepEqual(parts, ['§intro', '§1', '§2', '§4', '§6', '§Before the first sheet'].map((s) => `shared/run-contract.md ${s}`));
  assert.ok(out.includes('=== shared/run-contract.md §Before the first sheet ===\n## Before the first sheet'), 'a heading by name');
  assert.ok(out.includes('=== shared/run-contract.md §intro ===\n# Run contract'), 'the intro is the text before the first section');
  assert.equal(out.split('## 1. Paths and project resolution').length - 1, 1);
});

test('a file read on one branch only, or by the subagent, is not printed', T, () => {
  assert.deepEqual(headers(run('bug-resolution', 'P4').stdout), WANT.P4);
  assert.deepEqual(headers(run('bug-resolution', 'P6').stdout), WANT.P6);
});

test('a file the cell marks "first section" prints up to its second section heading, and the header says so', T, () => {
  const out = run('bug-resolution', 'P4').stdout;
  const part = out.slice(0, out.indexOf('=== assets/fix-brief.md ==='));
  const whole = fs.readFileSync(fileOf('references/phases/p4-fix.md'), 'utf8');
  assert.ok(part.includes('## Fix subagent'));
  assert.ok(!part.includes('\n## Steps'), 'the second section stays out');
  assert.ok(whole.includes('\n## Steps') && part.length < whole.length);
});

test('a phase with nothing to read prints no file and exits 0', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-none-'));
  try {
    fs.writeFileSync(path.join(dir, 'SKILL.md'), ['---', 'name: tiny', '---', '# tiny', '', '| Phase | What it produces | Gate | Read on entry |', '|---|---|---|---|', '| P0 Start | x | none | none |', ''].join('\n'));
    const r = run(dir, 'P0');
    assert.equal(r.status, 0);
    assert.deepEqual(headers(r.stdout), []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('feature-development Finish prints the dod sections the main thread uses and the closer brief; the report section is the closer\'s (plan 077 slice 6)', T, () => {
  const r = run('feature-development', 'Finish');
  assert.equal(r.status, 0);
  assert.deepEqual(headers(r.stdout), ['shared/dod.md §1', 'shared/dod.md §2', 'shared/dod.md §4', 'shared/dod.md §5', 'shared/closer-brief.md']);
});

test('an unknown phase or playbook exits 2 with one line, naming the valid phases', T, () => {
  const r = run('bug-resolution', 'P9');
  assert.equal(r.status, 2);
  assert.equal(r.stdout, '');
  const lines = r.stderr.trim().split(/\r?\n/);
  assert.equal(lines.length, 1);
  for (const id of Object.keys(WANT)) assert.ok(lines[0].includes(id), id);
  const none = run('no-such-playbook', 'P0');
  assert.equal(none.status, 2);
  assert.equal(none.stderr.trim().split(/\r?\n/).length, 1);
  assert.equal(run('bug-resolution').status, 2);
});

test('an installed skill folder works: shared files are in shared/', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-skill-'));
  try {
    const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
    put('SKILL.md', [
      '---', 'name: tiny', '---', '# tiny', '',
      '| Phase | What it produces | Gate | Read on entry |', '|---|---|---|---|',
      '| P0 Start | x | none | read at entry: `references/a.md` (start), `shared/c.md §2`, `shared/d.md` only when a branch runs |',
      '| P1 Next | y | none | none |', '',
    ].join('\n'));
    put('references/a.md', 'alpha\n');
    put('shared/c.md', '# C\n\n## 1. One\nno\n\n### 1.1 Sub\nstill no\n\n## 2. Two\nyes two\n### 2.1 Inner\nyes inner\n\n## 3. Three\nno\n');
    put('shared/d.md', 'lazy\n');
    const r = run(dir, 'P0');
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(headers(r.stdout), ['references/a.md', 'shared/c.md §2']);
    assert.ok(r.stdout.includes('alpha'));
    assert.ok(r.stdout.includes('## 2. Two\nyes two\n### 2.1 Inner\nyes inner'));
    assert.ok(!r.stdout.includes('## 3. Three') && !r.stdout.includes('## 1. One') && !r.stdout.includes('lazy'));
    assert.equal(run(dir, 'P1').status, 0);
    const bad = run(dir, 'P7');
    assert.equal(bad.status, 2);
    assert.ok(bad.stderr.includes('P0') && bad.stderr.includes('P1'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('the installed layout of bug-resolution prints the same text as the Core checkout', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-install-'));
  try {
    install(BUG, path.join(dir, 'bug-resolution'));
    for (const id of Object.keys(WANT)) {
      const core = run('bug-resolution', id).stdout;
      const skill = run(path.join(dir, 'bug-resolution'), id).stdout;
      assert.equal(skill, core, id);
      assert.equal(core.length > 0, WANT[id].length > 0, id);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('the cost classifier counts a call to phase.mjs as playbook documents', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-measure-'));
  try {
    const rec = (id, command) => JSON.stringify({ type: 'assistant', timestamp: '2026-11-14T10:00:00Z', message: { id, model: 'claude-fable-5-1', usage: { input_tokens: 1000, output_tokens: 100 }, content: [{ type: 'tool_use', id: `t-${id}`, name: 'Bash', input: { command } }] } });
    fs.writeFileSync(path.join(dir, 'abc123.jsonl'), `${rec('m1', 'node tools/playbooks/phase.mjs bug-resolution P3 && node ledger.mjs append x')}\n${rec('m2', 'npm test')}\n`);
    const r = spawnSync(process.execPath, [MEASURE, dir, 'abc123'], { encoding: 'utf8', windowsHide: true });
    assert.equal(r.status, 0, r.stderr);
    const row = (k) => r.stdout.split('\n').find((l) => l.startsWith(k));
    assert.ok(row('playbook-docs'), r.stdout);
    assert.ok(!row('records'), 'a phase call that also names a ledger tool is still a document read');
    assert.ok(row('work'), 'any other command stays work');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
