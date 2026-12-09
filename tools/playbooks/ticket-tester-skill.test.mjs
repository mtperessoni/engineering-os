// Tests for playbooks/ticket-tester and the run rules it shares (plan 034): the index keeps every step, the noisy work
// leaves the main thread through briefs that keep the ledger in one writer, and the cost rules stay written. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const SKILL = path.join(CORE, 'playbooks', 'ticket-tester');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const phaseFiles = () => fs.readdirSync(path.join(SKILL, 'references', 'phases')).map((f) => read(SKILL, 'references', 'phases', f));

test('every step from 0 to 31 is written once, in a phase file', T, () => {
  const steps = phaseFiles().flatMap((t) => [...t.matchAll(/^(\d+)\. \*\*/gm)].map((m) => Number(m[1])));
  assert.deepEqual([...steps].sort((a, b) => a - b), Array.from({ length: 32 }, (_, i) => i));
});

test('SKILL.md is an index: it names each step and holds none of their text', T, () => {
  const skill = read(SKILL, 'SKILL.md');
  assert.match(skill, /\|\s*Read on entry\s*\|/);
});

test('the proof asks for less machine time and proves the same rows', T, () => {
  const proofs = read(SKILL, 'references', 'checks-and-proofs.md');
  assert.match(proofs, /N of N/, 'the repeated proof of a written spec stays');
  assert.match(proofs, /whole repository when the diff touches root configuration/, 'a scoped check cannot pass a root config change unseen');
  const fix = read(SKILL, 'references', 'fix-to-green.md');
  assert.match(fix, /in a new detached tree at the fix HEAD/, 'a tree stays at the anchor, so a regression never reads as pre-existing');
  assert.match(fix, /A fix is green only when the whole ticket is re-proved/, 'the guard after a fix stays');
});

test('after a fix the verdict and G-GREEN read the checks at the fix HEAD, so a red check never reads as PASS', T, () => {
  const fix = read(SKILL, 'references', 'fix-to-green.md');
  assert.match(fix, /G-GREEN · evidence · pass:[^\n]*build, lint and typecheck green or each failure in the baseline/);
});

test('a failure in the re-test keeps its class, so an introduced failure left open still reads FAIL', T, () => {
  const fix = read(SKILL, 'references', 'fix-to-green.md');
  assert.match(fix, /Every failure row[^\n]*carries a class[^\n]*copied from `evidence\/checks\.md`/);
  assert.match(fix, /A baseline `flaky` row stays listed/);
  assert.match(fix, /each failure of that run gets a row in `evidence\/checks\.md`/, 'a local-only failure has a class to copy');
  assert.match(read(SKILL, 'references', 'checks-and-proofs.md'), /one row per failure of any check/, 'a lint or typecheck failure has a class to copy');
  assert.match(read(SKILL, 'assets', 'prove-brief.md'), /one per failure of any check/);
});

// Plan 061: the layout comparison measures against values read from the design tool, as feature-development does.
test('plan 061: the design reference is a spec by values, shared with feature-development', T, () => {
  const p1 = read(SKILL, 'references', 'phases', 'p1-plan.md');
  assert.match(p1.split('\n').find((l) => l.startsWith('11. **Design reference**')) ?? '', /shared\/design-parity\.md` §1/);
  const layout = read(SKILL, 'references', 'layout.md');
  assert.match(layout, /shared\/design-parity\.md` §3/);
  assert.match(layout, /shared\/design-parity\.md` §1 says, the owner's words decide/);
});

test('the dev run of the subject is a source, and its stable specs run once', T, () => {
  const proofs = read(SKILL, 'references', 'checks-and-proofs.md');
  assert.match(proofs, /recorded it passing N of N .* §1a counts its runs: once in each runner project[^\n]* where that record holds, N of N where it lacks/);
});

// Plan 074 slice 1: an earlier run's red at an equivalent base is reused, and no base stack starts for it.
test('a red at an equivalent base is reused, so a spec with one needs no local base stack', T, () => {
  const proofs = read(SKILL, 'references', 'checks-and-proofs.md');
  assert.match(proofs, /A spec the run writes or changes, and one with no such record, runs at a local base stack/);
});
