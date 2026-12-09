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

// Plan 059: the test checks what a cap means, not its wording. A review cap cites the rule that holds its stops
// (R-REV-01, which defines a worse round, or exceptions.md §3); the exact phrase is no longer required.
test('every review cap with a round count, in any playbook, cites the rule that holds its stops', T, () => {
  const misses = [];
  let caps = 0;
  for (const f of walk(path.join(ROOT, 'playbooks'))) {
    // Prose only: a phase table's cell names the cap, the step's paragraph states the stop.
    for (const p of fs.readFileSync(f, 'utf8').split(/\n\s*\n/)) {
      if (!/at most \d+ rounds/i.test(p) || p.trimStart().startsWith('|')) continue;
      caps += 1;
      if (!/\[R-REV-01\]|exceptions\.md/.test(p)) misses.push(`${path.relative(ROOT, f)}: "${p.trim().slice(0, 80)}"`);
    }
  }
  assert.ok(caps >= 4, `only ${caps} review caps found`);
  assert.deepEqual(misses, []);
});

test('R-REV-01 says what a worse round is, and the loop limits cite it', T, () => {
  // Plan 076: R-REV-01 points to review-brief.md, which holds the worse-round arithmetic and the caps.
  assert.match(fs.readFileSync(path.join(ROOT, 'rules', 'delivery.md'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('R-REV-01:')), /review-brief\.md/);
  const rev = read('_shared', 'review-brief.md').split(/\r?\n/).find((l) => /A round is worse when/.test(l)) ?? '';
  assert.match(rev, /A round is worse when it has more Critical and High findings than the round before, counted over the same scope/);
  assert.match(rev, /a round over a fix diff counts only the findings inside that diff, against the round before in full/);
  assert.match(read('_shared', 'exceptions.md'), /\| Review rounds \| 5, and a worse round as \[R-REV-01\] defines it \|/);
  // Plan 073: the count names the cap that applies, so feature-development's `{n}/3` agrees with the rule.
  assert.match(rev, /`review: N\/M`[^.]*M the round cap that applies/i);
  assert.match(read('feature-development', 'assets', 'validate.md'), /\*\*Review:\*\* \{n\}\/3/);
});

// Plan 073: EFF-10 states the re-review trigger the playbooks follow (slice 3): any fix that changes a non-test file
// returns to review for that diff once, and a second fix is X-REPEAT; never "only when risky or large".
test('EFF-10 and the playbooks agree on when a late fix returns to review', T, () => {
  const eff = fs.readFileSync(path.join(ROOT, 'docs', 'standards', 'playbook-authoring', 'efficiency.md'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('| EFF-10 |')) ?? '';
  assert.match(eff, /changes a non-test file returns to review for that diff/);
  assert.match(eff, /X-REPEAT/);
  assert.doesNotMatch(eff, /only when it touches auth/);
  assert.match(read('feature-development', 'references', 'tests.md'), /Any fix whose diff changes a non-test file goes back to review for that diff only/);
});

test('product design review: a cap below R-REV-01 says it is tighter and why, never that the rule says it', T, () => {
  const p = paragraph(read('product', 'references', 'phases', 'p2-design.md'), /Independent review, hand back/);
  assert.doesNotMatch(p, /at most 2 rounds \(\[R-REV-01\]\)/);
  assert.match(p, /tighter than \[R-REV-01\]/);
});

// Plan 059: R-REV-01 caps the self-review loop of one delivery, not the owner's requests; each /pr-feedback starts at 1.
test('pr-feedback counts its review rounds against R-REV-01 within one request', T, () => {
  const p = paragraph(read('pr-feedback', 'SKILL.md'), /\*\*Review\*\*/);
  assert.match(p, /at most 5 rounds/i);
  // Plan 073: the count uses R-REV-01's own label, `review: N/5`, never a second form.
  assert.match(p, /`review: <n>\/5`/);
  assert.doesNotMatch(p, /round <n>\/5/);
  assert.match(p, /within this request; a new request from the owner starts again at 1/);
  assert.doesNotMatch(p, /per PR from your replies/);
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
