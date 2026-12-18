// pr-review and doc-audit (plan 103, lean model): the cockpit draws one lane per item of the SKILL.md Default flow
// (tools/cockpit/sources/core.mjs), and the gate IDs progress.mjs keys on (tools/cockpit/progress.mjs, GATE_MILESTONES)
// stay named in the flow item that waits or passes them. No evidence-ID table: a finding or fact needs no ID of its own. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { phasesOf } from '../cockpit/sources/core.mjs';
import { GATE_MILESTONES } from '../cockpit/progress.mjs';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const skill = (name) => fs.readFileSync(path.join(CORE, 'playbooks', name, 'SKILL.md'), 'utf8');
const flow = (name) => skill(name).split(/^## Default flow\r?$/m)[1]?.split(/^## /m)[0] ?? '';

const SPLIT = {
  'pr-review': { lanes: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'], gates: ['G3.1', 'G4.1'] },
  'doc-audit': { lanes: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'], gates: ['G3.1', 'G5.1'] },
};

const phases = phasesOf(CORE);

for (const [name, want] of Object.entries(SPLIT)) {
  test(`${name}: the cockpit draws one lane per Default flow item, and each gate it keys on is named in the flow`, T, () => {
    const got = phases[name];
    assert.ok(got, 'no lanes at all');
    assert.deepEqual(got.lanes.map((l) => l.key), want.lanes);
    for (const g of want.gates) {
      assert.ok(flow(name).includes(g), `${name}: the flow names ${g}`);
      assert.ok(g in GATE_MILESTONES[name], `${name}: progress.mjs keys on ${g}`);
    }
    assert.ok(!fs.existsSync(path.join(CORE, 'playbooks', name, 'references', 'phases')), 'no phase files');
  });
}

test('pr-review: the references its Know-how names exist, and the retired evidence-ID and per-step files are gone', T, () => {
  const dir = path.join(CORE, 'playbooks', 'pr-review');
  for (const f of ['finding-and-refuting.md', 'lenses.md', 'verdict-and-posting.md']) assert.ok(fs.existsSync(path.join(dir, 'references', f)), f);
  for (const f of ['assets/review-sheet.md', 'assets/refuter-brief.md', 'assets/reader-brief.md']) assert.ok(fs.existsSync(path.join(dir, f)), f);
  for (const gone of ['evidence-ids', 'finding-record', 'request-and-scope', 'review-state-and-range', 'verdict-and-sheet', 'posting-and-finish', 'example-review-sheet']) {
    assert.ok(!fs.existsSync(path.join(dir, 'references', `${gone}.md`)), `${gone}.md is retired`);
  }
  const texts = ['assets', 'references'].flatMap((d) => fs.readdirSync(path.join(dir, d)).map((f) => fs.readFileSync(path.join(dir, d, f), 'utf8'))).join('\n') + skill('pr-review');
  assert.doesNotMatch(texts, /E-(?:S0|P\d)\.\d+/, 'no old step evidence ID');
});

test('the rule for several PRs is in pr-review: the reader brief points at the redaction rule', T, () => {
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', 'pr-review', 'assets', 'reader-brief.md'), 'utf8'), /shared\/redaction\.md/);
});
