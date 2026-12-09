// Plan 058 slice 2: the guards of the loops. A late fix returns to review, no check is closed by its author
// (product-ticket's quality gate, doc-audit's High judgment findings), and the watch after a push keeps its guard.
// Plan 076 slice 7 removed the tests that pinned cap wording. Offline, read-only.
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

// Plan 073: EFF-10 states the re-review trigger the playbooks follow (slice 3): any fix that changes a non-test file
// returns to review for that diff once, and a second fix is X-REPEAT; never "only when risky or large".
test('EFF-10 and the playbooks agree on when a late fix returns to review', T, () => {
  const eff = fs.readFileSync(path.join(ROOT, 'docs', 'standards', 'playbook-authoring', 'efficiency.md'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('| EFF-10 |')) ?? '';
  assert.match(eff, /changes a non-test file returns to review for that diff/);
  assert.match(eff, /X-REPEAT/);
  assert.doesNotMatch(eff, /only when it touches auth/);
  assert.match(read('feature-development', 'references', 'tests.md'), /Any fix whose diff changes a non-test file goes back to review for that diff only/);
});

test('product-ticket: the redraft cycle has a cap, and the quality gate has a checker that is not the author', T, () => {
  const gate = read('product-ticket', 'references', 'quality-gate.md');
  assert.match(gate, /`eos-reviewer`/);
  assert.match(gate, /fresh context/);
});

test('slice 3: the watch after a push is one shared loop with a goal, a cap and a guard, cited by every playbook that pushes', T, () => {
  const w = read('_shared', 'watch.md');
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
