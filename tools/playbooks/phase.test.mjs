// phase.mjs prints the files a playbook phase reads on entry, in one call (plan 051 slice 3b), or, for a skill in the
// target shape of plan 085, lists its Know-how reads and prints one of them on request. Offline, read-only.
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
/** The paths a Know-how listing names, in its order. */
const listed = (out) => [...out.matchAll(/^- (\S+?)(?: §\S+)?: /gm)].map((m) => m[1]);

// bug-resolution declares its reads as Know-how lines (plan 085 S4): each list item that names a references/, assets/
// or shared/ path with a condition, in the order of SKILL.md.
const KNOW_HOW = ['shared/run-contract.md', 'shared/resume.md', 'shared/run-records.md', 'shared/run-clock.md', 'shared/run-setup.md', 'references/intake.md', 'references/reproduction.md', 'references/diagnosis.md', 'references/evidence-records.md', 'references/evidence-ids.md', 'references/go-ahead-to-finish.md', 'shared/subagents.md', 'references/messages.md', 'shared/items.md', 'references/example-go-ahead.md', 'shared/ac-verify.md', 'shared/design-parity.md', 'shared/outward.md', 'shared/exceptions.md'];
const BUG = path.join(CORE, 'playbooks', 'bug-resolution');
const fileOf = (rel) => (rel.startsWith('shared/') ? path.join(CORE, 'playbooks', '_shared', rel.slice(7)) : path.join(BUG, rel));

test('bug-resolution: know-how lists its declared reads in order, each with its condition, and prints no contents', T, () => {
  const r = run('bug-resolution', 'know-how');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual([...new Set(listed(r.stdout))], KNOW_HOW, 'each path once, in order (a path may also be listed by section)');
  assert.deepEqual(headers(r.stdout), [], 'conditional loading: the listing prints no file');
  for (const line of r.stdout.split(/\r?\n/).filter((l) => l.startsWith('- '))) assert.match(line, /\b(when|before)\b/, line.slice(0, 60));
  for (const rel of KNOW_HOW) assert.ok(fs.existsSync(fileOf(rel)), rel);
});

test('a phase is named in any letter case, and the playbook by its folder', T, () => {
  const byName = run('bug-resolution', 'know-how').stdout;
  assert.equal(run(BUG, 'KNOW-HOW').stdout, byName);
});

test('each listed file is printed as it is on disk, under its header', T, () => {
  for (const rel of ['references/evidence-records.md', 'shared/exceptions.md']) {
    const r = run('bug-resolution', rel);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(r.stdout.includes(`=== ${rel} ===\n${fs.readFileSync(fileOf(rel), 'utf8')}`), rel);
  }
});

// The "Read on entry" table form, still used by other playbooks: sections, first sections, branch-only and subagent
// reads, on a fixture skill (the bug-resolution cases of these checks moved to the Know-how form in plan 085 S4).
function tableSkill(dir) {
  const put = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  put('SKILL.md', [
    '---', 'name: tiny', '---', '# tiny', '',
    '| Phase | What it produces | Gate | Read on entry |', '|---|---|---|---|',
    '| P0 Start | x | none | read at entry: `shared/run-contract.md §intro`, `shared/run-contract.md §1`, `shared/run-contract.md §Before the first sheet`, `shared/estimating.md` |',
    '| P1 Fix | y | none | read at entry: `references/fix.md` (its first section; the subagent reads the steps and `assets/fix-brief.md`, rendered by the tool); `shared/workspace.md` only when the main thread makes the tree |',
    '| P2 Ship | z | G5 human | read at entry: `references/ship.md`, `shared/ac-verify.md §1` |', '',
  ].join('\n'));
  put('references/fix.md', '# Fix\n\n## Fix subagent\nmain thread part\n\n## Steps\nsubagent part\n');
  put('references/ship.md', 'ship whole\n');
  put('assets/fix-brief.md', 'brief\n');
  put('shared/run-contract.md', '# Run contract\nintro text\n\n## 1. Paths and project resolution\none\n\n## 2. Bindings\ntwo\n\n## Before the first sheet\nsheet\n');
  put('shared/estimating.md', 'estimates\n');
  put('shared/workspace.md', 'lazy\n');
  put('shared/ac-verify.md', '# AC\n\n## 1. Proof methods\nmethods\n\n## 2. Before the first item\nlater\n');
}

test('table form: a whole file, a section, a first section, and what a branch or a subagent reads', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-table-'));
  try {
    tableSkill(dir);
    const p0 = run(dir, 'P0').stdout;
    assert.deepEqual(headers(p0), ['shared/run-contract.md §intro', 'shared/run-contract.md §1', 'shared/run-contract.md §Before the first sheet', 'shared/estimating.md']);
    assert.ok(p0.includes('=== shared/run-contract.md §Before the first sheet ===\n## Before the first sheet'), 'a heading by name');
    assert.ok(p0.includes('=== shared/run-contract.md §intro ===\n# Run contract'), 'the intro is the text before the first section');
    assert.equal(p0.split('## 1. Paths and project resolution').length - 1, 1);
    assert.ok(!p0.includes('## 2. Bindings'));
    const p1 = run(dir, 'p1').stdout;
    assert.deepEqual(headers(p1), ['references/fix.md (first section only)'], 'a branch-only file and the subagent\'s reads are not printed');
    assert.ok(p1.includes('## Fix subagent') && !p1.includes('\n## Steps'), 'the second section stays out');
    const p2 = run(dir, 'P2').stdout;
    assert.ok(p2.includes('=== references/ship.md ===\nship whole\n'), 'a whole file as on disk');
    const part = p2.slice(p2.indexOf('=== shared/ac-verify.md §1 ===\n'));
    assert.ok(part.includes('## 1. Proof methods') && !part.includes('## 2. Before the first item'), 'a section request prints only that section');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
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

test('feature-development declares its reads as Know-how lines: the dod file is the main thread\'s, the closer brief the closer\'s (plan 085 S3; plan 077 slice 6, plan 081 F2)', T, () => {
  const r = run('feature-development', 'know-how');
  assert.equal(r.status, 0, r.stderr);
  const listed = [...r.stdout.matchAll(/^- (\S+?)(?: §\S+)?: /gm)].map((m) => m[1]);
  assert.deepEqual(headers(r.stdout), [], 'the Know-how form lists its reads and prints no contents (conditional loading)');
  assert.ok(listed.includes('shared/dod.md'), 'the main thread reads dod.md when the run finishes');
  const dod = [...r.stdout.matchAll(/^- shared\/dod\.md §(\S+): /gm)].map((m) => m[1]);
  assert.deepEqual(dod, ['1', '2', '4', '5'], 'dod.md by section; its §3 is the closer\'s');
  const contract = [...r.stdout.matchAll(/^- shared\/run-contract\.md §(\S+): /gm)].map((m) => m[1]);
  for (const s of ['intro', '1', '2', '4', '6', '8']) assert.ok(contract.includes(s), `run-contract §${s}`);
  assert.ok(!listed.includes('shared/closer-brief.md'), 'the closer brief is rendered for the closer');
  const one = run('feature-development', 'shared/dod.md');
  assert.equal(one.status, 0, one.stderr);
  assert.ok(headers(one.stdout).length > 0 && headers(one.stdout).every((h) => h.startsWith('shared/dod.md §')), 'a listed path prints that file, by its listed sections');
});

test('an unknown phase or playbook exits 2 with one line, naming the valid phases', T, () => {
  const r = run('bug-resolution', 'P9');
  assert.equal(r.status, 2);
  assert.equal(r.stdout, '');
  const lines = r.stderr.trim().split(/\r?\n/);
  assert.equal(lines.length, 1);
  for (const id of ['know-how', ...KNOW_HOW]) assert.ok(lines[0].includes(id), id);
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
    for (const id of ['know-how', 'references/reproduction.md', 'shared/outward.md']) {
      const core = run('bug-resolution', id).stdout;
      const skill = run(path.join(dir, 'bug-resolution'), id).stdout;
      assert.equal(skill, core, id);
      assert.ok(core.length > 0, id);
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
