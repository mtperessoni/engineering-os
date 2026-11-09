// A skill split into phase files still numbers its steps in SKILL.md, because the cockpit draws a run's lanes from its
// headings and numbered lines (tools/cockpit/sources/core.mjs). Each map below is what the skill had before its split
// (plan 034): a split moves text, never a step to another lane. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { phasesOf } from '../cockpit/sources/core.mjs';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));

const SPLIT = {
  'ticket-tester': {
    lanes: { S0: range(0, 7), P1: range(8, 13), P2: range(14, 15), P3: range(16, 19), P4: ['20'], P5: range(21, 24), P6: range(25, 30), F: ['31'] },
    gates: { 'G-PLAN': 'P1', 'G-ASK': 'P1', 'G-BUILD': 'P2', 'G-AC': 'P3', 'G-REPORT': 'P5', 'G-FIX': 'P6', 'G-GREEN': 'P6' },
  },
  'pr-review': {
    lanes: { S0: range(0, 6), P1: range(7, 12), P2: range(13, 15), P3: range(16, 18), P4: range(19, 20), F: ['21'] },
    gates: { 'G3.1': 'P3', 'G4.1': 'P4' },
  },
  'doc-audit': {
    lanes: { S0: range(0, 4), P1: range(5, 6), P2: range(7, 8), P3: range(9, 10), P4: ['11'], P5: ['12'], F: ['13'] },
    gates: { 'G1.1': 'P1', 'G2.1': 'P2', 'G3.1': 'P3', 'G5.1': 'P5' },
  },
};

const phases = phasesOf(CORE);

for (const [skill, want] of Object.entries(SPLIT)) {
  test(`${skill}: the cockpit keeps its lanes, each step in the lane it had`, T, () => {
    const got = phases[skill];
    assert.ok(got, 'no lanes at all');
    assert.deepEqual(got.lanes.map((l) => l.key), Object.keys(want.lanes));
    const byLane = {};
    for (const [n, key] of Object.entries(got.steps)) (byLane[key] ??= []).push(n);
    for (const key of Object.keys(byLane)) byLane[key].sort((a, b) => Number(a) - Number(b));
    assert.deepEqual(byLane, want.lanes);
    assert.deepEqual(got.gates, want.gates);
  });

  test(`${skill}: every step of its index is written once, in a phase file`, T, () => {
    const dir = path.join(CORE, 'playbooks', skill, 'references', 'phases');
    const written = fs.readdirSync(dir).flatMap((f) => [...fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^(\d+)\.\s/gm)].map((m) => m[1]));
    assert.deepEqual([...written].sort((a, b) => Number(a) - Number(b)), Object.values(want.lanes).flat());
  });

  test(`${skill}: SKILL.md only names the steps, and opens the run on a phase file that reads the contract by section`, T, () => {
    const text = fs.readFileSync(path.join(CORE, 'playbooks', skill, 'SKILL.md'), 'utf8');
    assert.equal([...text.matchAll(/^\d+\. \*\*/gm)].length, 0, 'a step with its text');
    assert.ok(Buffer.byteLength(text) < 14000, `${Buffer.byteLength(text)} bytes`);
    const s0 = text.split(/^## /m).find((s) => s.startsWith('S0'));
    assert.match(s0, /Read `references\/phases\/s0-start\.md`/);
    assert.match(fs.readFileSync(path.join(CORE, 'playbooks', skill, 'references', 'phases', 's0-start.md'), 'utf8'), /Read `shared\/run-contract\.md` by section/);
  });
}

test('a run resumed at any step finds the file that holds it', T, () => {
  const holds = {
    'ticket-tester': { 'P2 to P4 Prove': 'p2-p4-prove.md' },
    'pr-review': { 'P1 Scope the change': 'p1-p3-find-refute.md', 'P2 Find': 'p1-p3-find-refute.md', 'P3 Refute and sheet': 'p1-p3-find-refute.md' },
    'doc-audit': { 'P1 Mechanical pass': 'p1-p2-passes.md', 'P2 Judgment pass': 'p1-p2-passes.md' },
  };
  for (const [skill, rows] of Object.entries(holds)) {
    const text = fs.readFileSync(path.join(CORE, 'playbooks', skill, 'SKILL.md'), 'utf8');
    for (const [phase, file] of Object.entries(rows)) {
      const row = text.split(/\r?\n/).find((l) => l.startsWith(`| ${phase} |`));
      assert.ok(row?.includes(`references/phases/${file}`), `${skill}, ${phase}: its row names ${file}`);
    }
  }
});

test('after a compaction a run reads the index again, so its Never list and its next file are not lost', T, () => {
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'run-contract.md'), 'utf8'), /After a compaction, read again `SKILL\.md` and the current phase's file/);
});

test('the rule for several PRs is in the index of pr-review, since it spans the phases', T, () => {
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', 'pr-review', 'SKILL.md'), 'utf8'), /\*\*Several PRs\.\*\*[^\n]*boundary pass at step 14/);
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', 'pr-review', 'assets', 'reader-brief.md'), 'utf8'), /shared\/run-contract\.md §4a/);
});

test('a skill that keeps no run folder reads only the contract section it uses', T, () => {
  for (const skill of ['housekeeping', 'cron']) assert.match(fs.readFileSync(path.join(CORE, 'playbooks', skill, 'SKILL.md'), 'utf8'), /\| `shared\/run-contract\.md §5` \(start\) \|/, skill);
});
