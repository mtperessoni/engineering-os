// pr-feedback is a light skill, not a run: what it must not load, and the rule clauses that allow it.
// Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { transformSkill } from '../install-skill.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(CORE, 'playbooks', 'pr-feedback');
const skill = () => fs.readFileSync(path.join(DIR, 'SKILL.md'), 'utf8');

// Plan 059: its size is reported, never failed on; nothing is cut to fit.
test('it is a skill that installs', T, (t) => {
  t.diagnostic(`${Buffer.byteLength(skill())} bytes`);
  assert.match(skill(), /eos-kind: "skill"/);
  assert.doesNotThrow(() => transformSkill(skill()));
});

test('it reads the PR host facts from their one place', T, () => {
  assert.match(skill(), /shared\/host-<pr_host>\.md/);
  assert.ok(fs.readdirSync(path.join(CORE, 'playbooks', '_shared')).filter((f) => /^host-.+\.md$/.test(f)).length >= 2, 'one host procedure per PR host');
});

// Plan 062: every thread ends replied to and resolved on the host; only an owner question not yet answered stays open.
const verdictRow = (verdict) => skill().split(/\r?\n/).find((l) => l.startsWith(`| \`${verdict}\``)) ?? '';

test('every verdict ends with a reply and a resolved thread', T, () => {
  assert.match(verdictRow('owner question'), /after the owner's answer/i);
});

test('the rules that would force the old process name the exception', T, () => {
  // Plan 076: the always-loaded rules point to their exceptions, written in rules/index.md and review-brief.md.
  assert.match(fs.readFileSync(path.join(CORE, 'rules', 'index.md'), 'utf8'), /A `\/pr-feedback` request is that yes for fixes on the PR's branch/);
});

// Plan 078, decision 1: pr-feedback holds R-PROOF-01 like every playbook that changes code (audit F-17 closed).
test('its contract names the three proof bars, and no rule exempts it from the full suite', T, () => {
  const done = skill().split(/^## /m).find((s) => s.startsWith('Done when')) ?? '';
  for (const bar of ['P-AC', 'P-DESIGN', 'P-REGRESSION']) assert.match(done, new RegExp(`\\*\\*${bar}`), `${bar} in Done when`);
  assert.match(done, /shared\/delivery-contract\.md. §2/); // plan 102: the proof is stated once, in the delivery contract
  assert.match(skill(), /at most 2 rounds/); // plan 102: the loop brake
  assert.doesNotMatch(skill(), /project's e2e kit|e2e kit is an optional/); // plan 102: goal and limits only, no kit duty
  for (const heading of ['Done when', 'Hard limits', 'Gotchas', 'Stops']) assert.match(skill(), new RegExp(`^## ${heading}\\r?$`, 'm'));
  // Plan 085: the full-suite clause lives in R-PROOF-01 (core.md), the process defaults in working-defaults.md.
  const rules = [...['index.md', 'core.md', 'delivery.md'].map((f) => path.join('rules', f)), path.join('docs', 'standards', 'working-defaults.md')]
    .map((f) => fs.readFileSync(path.join(CORE, f), 'utf8')).join('\n');
  assert.doesNotMatch(rules, /pr-feedback[^\n]*(full suite only|own scope)/);
});
