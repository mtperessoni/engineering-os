// Plan 051 slice 2: a review round rechecks what is serious, never every fix ([R-REV-01], EFF-11).
// The run audit of 2026-11-14 counted 22 later rounds in 37, none after a first round with a Critical or High: one
// bullet of bug-resolution's review phase ordered a round after a fix of any severity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T = { timeout: 10_000 };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PLAYBOOKS = path.join(ROOT, 'playbooks');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));

// An order to review again whatever the fix was: "a fix of any severity", "recheck after any fix", "every fix gets a round".
const EVERY_FIX = /fix of any severity|recheck after any fix|every fix gets (one more|a|another) round|any fix gets (one more|a|another) round/i;

test('no playbook orders a review round after a fix of every severity', T, () => {
  const hits = walk(PLAYBOOKS).flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => EVERY_FIX.test(l)))
    .map(([f, n, l]) => `${path.relative(ROOT, f)}:${n}: ${l.trim().slice(0, 120)}`);
  assert.deepEqual(hits, []);
});

test('bug-resolution P5: a Critical or High is rechecked, new behaviour gets a first read, the rest is proven by the checks', T, () => {
  const p5 = fs.readFileSync(path.join(PLAYBOOKS, 'bug-resolution', 'references', 'phases', 'p5-review.md'), 'utf8');
  // The rule's terms on one line, not its wording: a rewording that keeps the rule keeps the test green.
  assert.match(p5, /Critical or High[^\n]*one more round[^\n]*R-REV-01/);
  assert.match(p5, /`X-SCOPE`/);
  assert.match(p5, /Medium or Low fix[^\n]*steps 17 and 18[^\n]*no round/);
});
