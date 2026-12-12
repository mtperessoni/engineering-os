// A skill split into phase files keeps its phases and its gates in SKILL.md, because the cockpit draws a run's lanes from its
// headings and the gate IDs they name (tools/cockpit/sources/core.mjs; plan 085 D11: numbered steps are optional, so no step
// number is pinned here). Each map below is what the skill had before its split (plan 034): a split moves text, never a gate
// to another lane. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { phasesOf } from '../cockpit/sources/core.mjs';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');

const SPLIT = {
  'ticket-tester': {
    lanes: ['S0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'F'],
    gates: { 'G-PLAN': 'P1', 'G-ASK': 'P1', 'G-BUILD': 'P2', 'G-AC': 'P3', 'G-REPORT': 'P5', 'G-FIX': 'P6', 'G-GREEN': 'P6' },
  },
  'pr-review': {
    lanes: ['S0', 'P1', 'P2', 'P3', 'P4', 'F'],
    gates: { 'G3.1': 'P3', 'G4.1': 'P4' },
  },
  'doc-audit': {
    lanes: ['S0', 'P1', 'P2', 'P3', 'P4', 'P5', 'F'],
    gates: { 'G1.1': 'P1', 'G2.1': 'P2', 'G3.1': 'P3', 'G5.1': 'P5' },
  },
};

const phases = phasesOf(CORE);

for (const [skill, want] of Object.entries(SPLIT)) {
  test(skill + ': the cockpit keeps its lanes and each gate in the lane it had', T, () => {
    const got = phases[skill];
    assert.ok(got, 'no lanes at all');
    assert.deepEqual(got.lanes.map((l) => l.key), want.lanes);
    assert.deepEqual(got.gates, want.gates);
  });
}

// pr-review still numbers its steps in its phase files (the ledger and the sheets cite them): none is dropped or written
// twice. The count is what it had before its split. ticket-tester's steps became know-how (plan 086 S11a): its IDs are rows
// of references/evidence-ids.md, which ticket-tester-skill.test.mjs checks.
for (const [skill, count] of Object.entries({ 'pr-review': 22 })) {
  test(`${skill}: every step of its index is written once, in a phase file`, T, () => {
    const dir = path.join(CORE, 'playbooks', skill, 'references', 'phases');
    const written = fs.readdirSync(dir).flatMap((f) => [...fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/^(\d+)\.\s/gm)].map((m) => Number(m[1])));
    assert.deepEqual([...written].sort((a, b) => a - b), Array.from({ length: count }, (_, i) => i));
  });
}

test('a run resumed at any step finds the file that holds it', T, () => {
  const holds = {
    'pr-review': { 'P1 Scope the change': 'p1-p3-find-refute.md', 'P2 Find': 'p1-p3-find-refute.md', 'P3 Refute and sheet': 'p1-p3-find-refute.md' },
  };
  for (const [skill, rows] of Object.entries(holds)) {
    const text = fs.readFileSync(path.join(CORE, 'playbooks', skill, 'SKILL.md'), 'utf8');
    // A skill in the target shape of plan 085 has no phase table: its Know-how lines name the file instead.
    const knowHow = text.split(/^## Know-how\r?$/m)[1]?.split(/^## /m)[0] ?? '';
    for (const [phase, file] of Object.entries(rows)) {
      const row = text.split(/\r?\n/).find((l) => l.startsWith(`| ${phase} |`));
      assert.ok((row ?? knowHow).includes(`references/phases/${file}`), `${skill}, ${phase}: its row or its Know-how names ${file}`);
      assert.ok(fs.existsSync(path.join(CORE, 'playbooks', skill, 'references', 'phases', file)), `${skill}: ${file} exists`);
    }
  }
});

test('the rule for several PRs is in the index of pr-review, since it spans the phases', T, () => {
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', 'pr-review', 'assets', 'reader-brief.md'), 'utf8'), /shared\/redaction\.md/);
});
