// Plan 085 S2b (D11): the cockpit draws lanes from a skill's phase headings and gate IDs; numbered steps are optional.
// A skill in the target shape (no numbered steps) keeps every lane, and a ledger ID resolves by gate, by phase prefix or to
// the lane before it. Offline: a temporary Core with fixture skills, and the real playbooks.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { phasesOf, laneOf } from './core.mjs';

const T = { timeout: 10000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const CORE = path.resolve(import.meta.dirname, '..', '..', '..');

function core(skills) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cockpit-core-')); made.push(root);
  for (const [name, text] of Object.entries(skills)) { fs.mkdirSync(path.join(root, 'playbooks', name), { recursive: true }); fs.writeFileSync(path.join(root, 'playbooks', name, 'SKILL.md'), text); }
  return root;
}

const STEPLESS = [
  '---', 'name: demo', 'description: x', '---', '# demo', '',
  '**Goal.** x', '', '## Done when', '1. a reproduction', '2. a fix', '',
  '## S0 Scope', 'Read the ticket.', '',
  '## P1: Reproduce (G1, or G-REPRO)', 'Write the test.', '',
  '## P2 — Fix and prove', '- **G3.4 Proof:** the bars hold.', 'Fix it.', '',
  '## S9', 'A phase with no title.', '',
  '## Gotchas', '- a note', '',
  '## Finish', 'Close.', '',
].join('\n');

test('a skill with no numbered steps keeps a lane per phase heading, whatever separates its key from its title', T, () => {
  const ph = phasesOf(core({ demo: STEPLESS })).demo;
  assert.deepEqual(ph.lanes.map((l) => l.key), ['S0', 'P1', 'P2', 'S9', 'F']);
  assert.deepEqual(ph.lanes.map((l) => l.title), ['Scope', 'Reproduce', 'Fix and prove', 'S9', 'Finish']);
  assert.deepEqual(ph.steps, {}, 'the Done when list sits outside a phase: no step is invented');
});

test('gate IDs of a step-less skill come from the heading and from a bold gate item inside the phase', T, () => {
  const ph = phasesOf(core({ demo: STEPLESS })).demo;
  assert.equal(ph.gates.G1, 'P1');
  assert.equal(ph.gates['G-REPRO'], 'P1');
  assert.equal(ph.gates['G3.4'], 'P2');
});

test('a ledger ID resolves by its gate, its phase prefix, or the lane before it when the skill has no numbered steps', T, () => {
  const ph = phasesOf(core({ demo: STEPLESS })).demo;
  assert.equal(laneOf('P1', 'S0', ph), 'P1');
  assert.equal(laneOf('P1.4', 'S0', ph), 'P1');
  assert.equal(laneOf('G3.4', 'S0', ph), 'P2');
  assert.equal(laneOf('S3', 'P1', ph), 'P1', 'a flat step number with no numbered list: the lane before');
  assert.equal(laneOf('G-UNNAMED', 'P2', ph), 'P2');
  assert.equal(laneOf('E-x', 'S0', ph), 'S0');
  assert.equal(laneOf('END', 'P2', ph), 'F');
});

test('numbered steps still map a flat step ID, and a numbered list outside a phase is no step', T, () => {
  const text = '---\nname: n\ndescription: x\n---\n# n\n\n1. outside\n\n## S0 Scope\n0. one\n1. two\n\n## P1 Do\n2. three\n';
  const ph = phasesOf(core({ n: text })).n;
  assert.deepEqual(ph.steps, { 0: 'S0', 1: 'S0', 2: 'P1' });
  assert.equal(laneOf('S2', 'S0', ph), 'P1');
});

test('no heading of a real playbook is dropped as a lane', T, () => {
  const real = phasesOf(CORE);
  assert.ok(Object.keys(real).length >= 5, 'the playbooks of this Core have lanes');
  for (const pb of fs.readdirSync(path.join(CORE, 'playbooks'), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_'))) {
    let text; try { text = fs.readFileSync(path.join(CORE, 'playbooks', pb.name, 'SKILL.md'), 'utf8'); } catch { continue; }
    let keys = [...new Set(text.split(/\r?\n/).map((l) => /^##\s+(?:([SP]\d+)\b|(Finish)\b)/.exec(l)).filter(Boolean).map((m) => m[1] ?? 'F'))];
    // Plan 099: a SKILL.md with no phase headings has one lane per item of its "## Default flow" list.
    const flow = /^## Default flow\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(text);
    if (!keys.length && flow) keys = [...flow[1].matchAll(/^(\d+)\.\s+\*\*/gm)].map((m) => `P${m[1]}`);
    assert.deepEqual(real[pb.name]?.lanes.map((l) => l.key) ?? [], keys, pb.name);
  }
});

// Plan 085 S4 review F2: the rewrites dropped the numbered steps, so a ledger written before them (step S16 of
// bug-resolution) fell into the lane before it. The frozen index keeps every past run's steps in their lane.
test('a pre-085 step S<n> keeps its lane after the skill drops its numbered steps', T, () => {
  const p = phasesOf(CORE);
  assert.equal(laneOf('S13', 'P1', p['bug-resolution']), 'P2');
  assert.equal(laneOf('S16', 'P3', p['bug-resolution']), 'P4');
  assert.equal(laneOf('S19', 'P4', p['bug-resolution']), 'P5');
  assert.equal(laneOf('P4.fix', 'P3', p['bug-resolution']), 'P4');
  for (const pb of ['feature-development', 'pr-review', 'ticket-tester', 'doc-audit']) assert.ok(Object.keys(p[pb].steps).length, pb);
});
