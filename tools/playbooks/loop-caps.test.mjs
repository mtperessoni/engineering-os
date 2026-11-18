// Plan 058 slice 2: every loop states its cap and its stop (docs/standards/playbook-authoring/loops.md LP-02 to LP-04).
// The research of 2026-11-18 found a review cap that misquoted R-REV-01, review loops with no "worse round" stop,
// three loops with no cap (ticket-tester's re-ask, product-ticket's redraft, pr-feedback's rounds) and two checks closed
// by their author (product-ticket's quality gate, doc-audit's High judgment findings). Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T = { timeout: 10_000 };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, 'playbooks', ...p), 'utf8');
const paragraph = (text, re) => text.split(/\n\s*\n/).find((p) => re.test(p)) ?? '';

test('every review cap with a round count also stops at a round worse than the one before', T, () => {
  const sites = [
    ['product', 'references', 'phases', 'p2-design.md'],
    ['product', 'references', 'phases', 'p3-build.md'],
    ['feature-development', 'SKILL.md'],
    ['pr-feedback', 'SKILL.md'],
  ];
  for (const s of sites) {
    // Prose only: a phase table's cell names the cap, the step's paragraph states the stop.
    const prose = read(...s).split(/\n\s*\n/).filter((p) => /at most \d+ rounds/i.test(p) && !p.trimStart().startsWith('|'));
    assert.ok(prose.length, `${s.join('/')}: no review cap`);
    for (const p of prose) assert.match(p, /worse than the one before/i, `${s.join('/')}: no worse-round stop in "${p.slice(0, 80)}"`);
  }
});

test('product design review: a cap below R-REV-01 says it is tighter and why, never that the rule says it', T, () => {
  const p = paragraph(read('product', 'references', 'phases', 'p2-design.md'), /Independent review, hand back/);
  assert.doesNotMatch(p, /at most 2 rounds \(\[R-REV-01\]\)/);
  assert.match(p, /tighter than \[R-REV-01\]/);
});

test('pr-feedback counts its review rounds against R-REV-01 across invocations', T, () => {
  const p = paragraph(read('pr-feedback', 'SKILL.md'), /\*\*Review\*\*/);
  assert.match(p, /at most 5 rounds/i);
  assert.match(p, /round <n>\/5/);
});

test('ticket-tester: the same question is asked again at most once', T, () => {
  const p = paragraph(read('ticket-tester', 'SKILL.md'), /^\*\*Asking\.\*\*/m);
  assert.match(p, /at most once/);
});

test('product-ticket: the redraft cycle has a cap, and the quality gate has a checker that is not the author', T, () => {
  const s = read('product-ticket', 'SKILL.md');
  assert.match(paragraph(s, /a change request goes back to Draft/), /at most 3 drafts/);
  const gate = read('product-ticket', 'references', 'quality-gate.md');
  assert.match(gate, /`eos-reviewer`/);
  assert.match(gate, /fresh context/);
});

test('slice 3: the watch after a push is one shared loop with a goal, a cap and a guard, cited by every playbook that pushes', T, () => {
  const w = read('_shared', 'watch.md');
  assert.match(w, /ci: green/);
  assert.match(w, /6 reads, or 60 minutes/);
  assert.match(w, /At most 2 such rounds/);
  assert.match(w, /\[R-OUT-01\]/);
  assert.doesNotMatch(w, /sleep \d/);
  for (const s of [['pr-feedback', 'SKILL.md'], ['feature-development', 'SKILL.md'], ['bug-resolution', 'references', 'phases', 'p7-ship.md']]) {
    assert.match(read(...s), /shared\/watch\.md/, s.join('/'));
  }
});

test('doc-audit: a High judgment finding is confirmed by a reviewer that is not its author', T, () => {
  const p = paragraph(read('doc-audit', 'references', 'phases', 'p1-p2-passes.md'), /\*\*Read and judge\.\*\*/);
  assert.match(p, /`eos-reviewer`/);
  assert.match(p, /severity `error`/);
});
