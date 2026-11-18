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

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));

test('every review cap with a round count, in any playbook, also stops at a round worse than the one before', T, () => {
  const misses = [];
  let caps = 0;
  for (const f of walk(path.join(ROOT, 'playbooks'))) {
    // Prose only: a phase table's cell names the cap, the step's paragraph states the stop.
    for (const p of fs.readFileSync(f, 'utf8').split(/\n\s*\n/)) {
      if (!/at most \d+ rounds/i.test(p) || p.trimStart().startsWith('|')) continue;
      caps += 1;
      if (!/worse than the one before/i.test(p)) misses.push(`${path.relative(ROOT, f)}: "${p.trim().slice(0, 80)}"`);
    }
  }
  assert.ok(caps >= 4, `only ${caps} review caps found`);
  assert.deepEqual(misses, []);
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
  assert.match(w, /6 reads/);
  assert.match(w, /at most 2 such rounds/);
  assert.match(w, /never a foreground sleep/);
  assert.match(w, /`--hyper` included[\s\S]{0,120}goes to the hand-back/);
  assert.match(w, /\[R-OUT-01\]/);
  // Every playbook whose steps push a branch cites the watch.
  const pushers = walk(path.join(ROOT, 'playbooks')).filter((f) => !f.includes(`${path.sep}_shared${path.sep}`) && /\bpush origin\b|^\d+\. \*\*Outward actions\*\*[^\n]*the push/m.test(fs.readFileSync(f, 'utf8')));
  assert.ok(pushers.length >= 2, `only ${pushers.length} pushing files found`);
  for (const f of [...pushers, path.join(ROOT, 'playbooks', 'feature-development', 'SKILL.md')]) {
    assert.match(fs.readFileSync(f, 'utf8'), /shared\/watch\.md/, path.relative(ROOT, f));
  }
});

test('doc-audit: a High judgment finding is confirmed by a reviewer that is not its author', T, () => {
  const p = paragraph(read('doc-audit', 'references', 'phases', 'p1-p2-passes.md'), /\*\*Read and judge\.\*\*/);
  assert.match(p, /`eos-reviewer`/);
  assert.match(p, /severity `error`/);
});
