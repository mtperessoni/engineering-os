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
  assert.ok(fs.readdirSync(path.join(CORE, 'playbooks', '_shared')).filter((f) => /^host-.+\.md$/.test(f)).length >= 2, 'one host procedure per PR host');
});

test('e2e is the exception and the suite follows a broken test', T, () => {
  assert.match(skill(), /e2e is the exception/i);
  assert.match(skill(), /suite only when a change breaks a test/i);
});

// Plan 062: every thread ends replied to and resolved on the host; only an owner question not yet answered stays open.
const verdictRow = (verdict) => skill().split(/\r?\n/).find((l) => l.startsWith(`| \`${verdict}\``)) ?? '';

test('every verdict ends with a reply and a resolved thread', T, () => {
  for (const v of ['fix', 'already fixed', 'answer', 'out of scope', 'owner question']) {
    assert.match(verdictRow(v), /resolve/i, v);
  }
  assert.doesNotMatch(skill(), /leave the thread open/i);
  assert.match(verdictRow('owner question'), /after the owner's answer/i);
  assert.match(skill(), /status post[^\n]*reply[^\n]*resolved/i);
  assert.match(skill(), /resolved thread whose last comment is someone else's[^\n]*read as open/i);
});

test('comments and fixes are judged by the review bar in the project\'s terms', T, () => {
  assert.match(skill(), /shared\/review-standards\.md/);
  assert.match(skill(), /conventions map/);
  assert.match(verdictRow('answer'), /review-standards|project rule/i);
  assert.doesNotMatch(skill(), /without `shared\/review-standards\.md`/);
});

test('the rules that would force the old process name the exception', T, () => {
  // Plan 076: the always-loaded rules point to their exceptions, written in rules/index.md and review-brief.md.
  assert.match(fs.readFileSync(path.join(CORE, 'rules', 'index.md'), 'utf8'), /A `\/pr-feedback` request is that yes for fixes on the PR's branch/);
  assert.match(rule('delivery.md', 'R-TEST-02'), /pr-feedback/);
  assert.match(fs.readFileSync(path.join(CORE, 'rules', 'index.md'), 'utf8'), /The `pr-feedback` skill runs the full suite only when a change breaks a test/);
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'review-brief.md'), 'utf8'), /The `pr-feedback` skill says when it needs this review/);
});
