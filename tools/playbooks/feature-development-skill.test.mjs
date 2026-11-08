// feature-development is a light skill with a small run record: its flow, its load, what it must not load, and the rule
// clauses that allow it. Offline, read-only. Tokens are estimated as characters / 4, as in budget.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { transformSkill } from '../install-skill.mjs';
import { GATE_MILESTONES, runMilestones } from '../cockpit/progress.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(CORE, 'playbooks', 'feature-development');
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');
const skill = () => read('SKILL.md');
const tokens = (s) => Math.ceil(s.length / 4);
const rule = (file, id) => fs.readFileSync(path.join(CORE, 'rules', file), 'utf8').split(/\r?\n/).find((l) => l.startsWith(`${id}:`)) ?? '';
const bundle = () => ['SKILL.md', ...['references', 'assets'].flatMap((f) => (fs.existsSync(path.join(DIR, f)) ? fs.readdirSync(path.join(DIR, f)).map((x) => `${f}/${x}`) : []))];

test('it is a skill whose body is at most 4k tokens and that installs', T, () => {
  assert.match(skill(), /eos-kind: "skill"/);
  const body = skill().replace(/^---[\s\S]*?\n---\n/, '');
  assert.ok(tokens(body) <= 4000, `body ${tokens(body)} tokens`);
  assert.doesNotThrow(() => transformSkill(skill()));
});

test('the load up to the plan stays at most 8k tokens', T, () => {
  const rows = skill().split(/\r?\n/).filter((l) => l.startsWith('|'));
  const plan = rows.findIndex((l) => l.includes('G1.9'));
  assert.ok(plan > 0, 'the phase table names G1.9');
  const reads = new Set(rows.slice(0, plan + 1).flatMap((l) => [...l.split('|').at(-2).matchAll(/`((?:references|assets|shared)\/[^`]+?\.md)`/g)].map((m) => m[1])));
  const load = [...reads].reduce((n, rel) => n + tokens(rel.startsWith('shared/') ? fs.readFileSync(path.join(CORE, 'playbooks', '_shared', rel.slice(7)), 'utf8') : read(rel)), tokens(skill()));
  assert.ok(load <= 8000, `load up to the plan ${load} tokens`);
});

test('it loads no contract machinery', T, () => {
  for (const f of bundle()) assert.doesNotMatch(read(f), /run-contract|shared\/(sheets|outward|workspace|dod|exceptions|final-message|ac-verify|merged-subject)\.md/, f);
  assert.doesNotMatch(skill(), /checks\.mjs labels|go-ahead/i);
});

test('the phases keep the owner\'s order, with three stops', T, () => {
  const order = ['Read', 'Map', 'Plan', 'Build', 'Review', 'Validate', 'Tests', 'Ship', 'Finish'].map((p) => skill().indexOf(`## ${p}`));
  assert.ok(order.every((n) => n > 0), `a phase heading is missing: ${order}`);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  for (const gate of ['G1.9', 'G-VALIDATE', 'G4.4']) assert.ok(skill().includes(gate), gate);
});

test('it runs on its own and asks when in doubt, never assuming', T, () => {
  assert.match(skill(), /\*\*Autonomy\.\*\*/);
  assert.match(skill(), /never assume/i);
  assert.match(skill(), /ask now/i);
});

test('review stops at the first round with no Critical or High, at most 3', T, () => {
  assert.match(skill(), /at most 3 rounds/i);
  assert.match(skill(), /first round with no Critical or High/i);
  assert.match(rule('delivery.md', 'R-REV-01'), /feature-development/);
});

test('e2e is written only in the test phase, and unit and integration stay test-first', T, () => {
  const build = skill().slice(skill().indexOf('## Build'), skill().indexOf('## Review'));
  assert.match(build, /failing (unit or integration )?test first/i);
  assert.match(build, /no e2e/i);
  assert.match(read('references/tests.md'), /no red run/i);
  assert.match(rule('core.md', 'R-TEST-01'), /feature-development/);
});

test('the test phase covers the whole API, the UI and every other test, with the suite once', T, () => {
  const t = read('references/tests.md');
  assert.match(t, /real API/i);
  assert.match(t, /Playwright/);
  assert.match(t, /full suite once/i);
  assert.match(t, /150 changed lines/);
});

test('the run records what the cockpit needs through batched appends', T, () => {
  assert.match(skill(), /--batch/);
  assert.match(skill(), /rev-parse/);
  assert.match(skill(), /Monitor/);
  const stages = runMilestones({
    id: 'r', playbook: 'feature-development', status: 'active',
    events: [
      { kind: 'gate', id: 'G1.9', result: 'pass', ts: '2026-11-08T10:00:00Z' },
      { kind: 'side_effect', action: 'commit', ts: '2026-11-08T10:10:00Z' },
      { kind: 'review', round: 1, critical: 0, high: 0, ts: '2026-11-08T10:20:00Z' },
      { kind: 'gate', id: 'G3.4', result: 'pass', ts: '2026-11-08T10:40:00Z' },
      { kind: 'gate', id: 'G4.4', result: 'pass', ts: '2026-11-08T10:50:00Z' },
    ],
  }).map((m) => m.key);
  for (const k of ['approved', 'implemented', 'reviewed', 'verified', 'shipped']) assert.ok(stages.includes(k), `${k} in ${stages}`);
  assert.equal(GATE_MILESTONES['feature-development']['G1.9'], 'approved');
});

test('every path the bundle cites exists', T, () => {
  const missing = [];
  for (const f of bundle()) for (const m of read(f).matchAll(/`((?:references|assets)\/[\w./-]+\.md)`/g)) if (!fs.existsSync(path.join(DIR, m[1]))) missing.push(`${f}: ${m[1]}`);
  assert.deepEqual(missing, []);
});

test('the plan is one decision sheet: goal, out of scope, estimate, done when', T, () => {
  const p = read('assets/plan.md');
  for (const part of [/Goal/, /Out of scope/, /Estimate/, /Done when/, /Open questions/, /Risks/, /Regression/]) assert.match(p, part);
  assert.match(rule('core.md', 'R-SCOPE-01'), /feature-development/);
});
