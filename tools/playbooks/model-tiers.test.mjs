// Plan 065 slice 1: the playbook texts name an agent type whose tier fits the work, never a model on an eos-* dispatch,
// every dispatch prompt opens with its tier line, and each playbook says which tier its main thread runs on. Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const PB = path.join(CORE, 'playbooks');
const read = (...p) => fs.readFileSync(path.join(PB, ...p), 'utf8');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const skills = fs.readdirSync(PB, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(PB, e.name, 'SKILL.md'))).map((e) => e.name);

test('every dispatch brief template opens with its tier line', T, () => {
  const briefs = walk(PB).filter((f) => /[\\/]assets[\\/][^\\/]*brief[^\\/]*\.md$/.test(f));
  assert.ok(briefs.length >= 11, 'the templates are found');
  for (const f of briefs) assert.match(fs.readFileSync(f, 'utf8').split('\n')[0], /^tier: (deep|balanced|\{[a-z ]+\})$/, path.relative(CORE, f));
});

test('every playbook says which tier its main thread runs on, and the contract says what to do on a mismatch', T, () => {
  assert.ok(skills.length >= 14);
  for (const s of skills) assert.match(read(s, 'SKILL.md').split('\n---')[0], /^ {2}eos-main-tier: "(balanced|deep)"$/m, s);
  assert.match(read('_shared', 'run-contract.md'), /eos-main-tier/);
});

test('review triage: the main thread does not re-judge a finding; a disputed Critical or High goes back to an eos-reviewer', T, () => {
  const r = read('_shared', 'review-brief.md');
  assert.match(r, /does not re-judge/);
  assert.match(r, /eos-reviewer[^\n]*recheck|recheck[^\n]*eos-reviewer/);
});
