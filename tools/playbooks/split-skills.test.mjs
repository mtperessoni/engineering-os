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

// The numbered steps of pr-review and ticket-tester became know-how (plan 086 S11a, S11b); their evidence IDs stay as record
// names (D3) in each skill's references/evidence-ids.md. ticket-tester-skill.test.mjs checks ticket-tester's table; this checks
// pr-review's: no phase files, each ID written once, and every evidence ID a sheet, brief or reference cites is a row.
test('pr-review: every evidence ID its sheets, briefs and references cite is a row of references/evidence-ids.md', T, () => {
  const dir = path.join(CORE, 'playbooks', 'pr-review');
  assert.ok(!fs.existsSync(path.join(dir, 'references', 'phases')), 'no phase files (plan 086 S11b)');
  const table = fs.readFileSync(path.join(dir, 'references', 'evidence-ids.md'), 'utf8');
  const ids = [...table.matchAll(/^\| `(E-[^`]+)` \|/gm)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'an ID is written once');
  // The table keeps the records the sheets, the example and the ledger name (not every old step): a deleted row fails here, and
  // each row's lane prefix is the lane the step had (tools/cockpit/sources/legacy-steps.json).
  const stepOf = (id) => id.replace(/^E-/, '').replace(/-.*$/, '');
  assert.deepEqual(ids.map(stepOf), ['S0.3', 'S0.6', 'P1.7', 'P1.8', 'P1.9', 'P1.9', 'P1.10', 'P1.11', 'P1.12', 'P2.13', 'P3.18'], 'the ID table keeps its rows');
  const legacy = JSON.parse(fs.readFileSync(path.join(CORE, 'tools', 'cockpit', 'sources', 'legacy-steps.json'), 'utf8'))['pr-review'];
  for (const id of ids) { const [lane, step] = stepOf(id).split('.'); assert.equal(legacy[step], lane, `${id} is in the lane its step had`); }
  const texts = ['assets', 'references'].flatMap((d) => fs.readdirSync(path.join(dir, d)).filter((f) => f.endsWith('.md')).map((f) => fs.readFileSync(path.join(dir, d, f), 'utf8'))).join('\n');
  const cited = [...texts.matchAll(/E-(?:S0|P\d)\.\d+(?:-[a-z]+|-\d+)?/g)].map((m) => m[0]);
  assert.ok(cited.length > 0);
  // A numbered suffix (E-P1.11-1) belongs to its family row (E-P1.11-<n>) when the table has no row of its own.
  for (const id of cited) assert.ok(ids.includes(id) || ids.includes(`${id.replace(/-\d+$/, '')}-<n>`), `${id}, cited as an evidence ID, is a row of references/evidence-ids.md`);
});

test('a run resumed in any phase finds the file that holds it', T, () => {
  const holds = {
    'ticket-tester': { 'P3 Prove the criteria': 'checks-and-proofs.md' },
    'pr-review': { 'P1 Scope the change': 'review-state-and-range.md', 'P2 Find': 'finding-and-refuting.md', 'P3 Refute and sheet': 'verdict-and-sheet.md', 'P4 Outward actions': 'posting-and-finish.md' },
  };
  for (const [skill, rows] of Object.entries(holds)) {
    const text = fs.readFileSync(path.join(CORE, 'playbooks', skill, 'SKILL.md'), 'utf8');
    // A skill in the target shape of plan 085 has no phase table: its Know-how lines name the file instead.
    const knowHow = text.split(/^## Know-how\r?$/m)[1]?.split(/^## /m)[0] ?? '';
    for (const [phase, file] of Object.entries(rows)) {
      const row = text.split(/\r?\n/).find((l) => l.startsWith(`| ${phase} |`));
      assert.ok((row ?? knowHow).includes(`references/${file}`), `${skill}, ${phase}: its row or its Know-how names ${file}`);
      assert.ok(fs.existsSync(path.join(CORE, 'playbooks', skill, 'references', file)), `${skill}: ${file} exists`);
    }
  }
});

test('the rule for several PRs is in the index of pr-review, since it spans the phases', T, () => {
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', 'pr-review', 'assets', 'reader-brief.md'), 'utf8'), /shared\/redaction\.md/);
});
