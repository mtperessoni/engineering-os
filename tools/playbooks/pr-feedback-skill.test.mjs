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
const rule = (file, id) => fs.readFileSync(path.join(CORE, 'rules', file), 'utf8').split(/\r?\n/).find((l) => l.startsWith(`${id}:`)) ?? '';

// Plan 059: its size is reported, never failed on; nothing is cut to fit.
test('it is a skill that installs', T, (t) => {
  t.diagnostic(`${Buffer.byteLength(skill())} bytes`);
  assert.match(skill(), /eos-kind: "skill"/);
  assert.doesNotThrow(() => transformSkill(skill()));
});

test('it brings no bundle of its own', T, () => {
  for (const folder of ['references', 'assets']) assert.equal(fs.existsSync(path.join(DIR, folder)), false, folder);
});

test('it loads no run machinery', T, () => {
  assert.doesNotMatch(skill(), /run-contract|shared\/(sheets|outward|workspace|dod|estimating|exceptions|final-message|review-brief)\.md|ledger\.mjs|checks\.mjs/);
});

test('it reads the PR host facts from their one place', T, () => {
  assert.match(skill(), /shared\/host-<pr_host>\.md/);
  for (const host of ['bitbucket', 'github']) assert.ok(fs.existsSync(path.join(CORE, 'playbooks', '_shared', `host-${host}.md`)), host);
});

test('e2e is the exception and the suite follows a broken test', T, () => {
  assert.match(skill(), /e2e is the exception/i);
  assert.match(skill(), /suite only when a change breaks a test/i);
});

test('the rules that would force the old process name the exception', T, () => {
  assert.match(rule('core.md', 'R-SCOPE-01'), /\/pr-feedback/);
  assert.match(rule('delivery.md', 'R-TEST-02'), /pr-feedback/);
  assert.match(rule('delivery.md', 'R-REV-01'), /pr-feedback/);
});
