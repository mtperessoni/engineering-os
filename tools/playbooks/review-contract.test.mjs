// Plan 103 S4: pr-review, doc-audit and run-audit run on one short review contract (boundaries, records, loop brake, the agent's
// freedoms) by pointer to the delivery contract. Pins sections, gate IDs and the kept boundaries, never a sentence of method.
// Offline, read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { GATE_MILESTONES } from '../cockpit/progress.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PB = path.join(ROOT, 'playbooks');
const read = (...p) => fs.readFileSync(path.join(PB, ...p), 'utf8');
const section = (text, name) => text.split(new RegExp(`^## ${name}\\r?$`, 'm'))[1]?.split(/^## /m)[0] ?? '';
const NAMES = ['pr-review', 'doc-audit', 'run-audit'];

test('the review contract has its five sections and points at the delivery contract instead of copying it', () => {
  const c = read('_shared', 'review-contract.md');
  for (const h of ['## 1. Boundaries', '## 2. Records', '## 3. Loop brake', '## 4. What you decide', '## 5. Stops']) assert.ok(c.includes(h), h);
  assert.match(section(c.replace(/^## (\d)\. /gm, '## '), 'Loop brake'), /`shared\/delivery-contract\.md` §3/);
  assert.match(c, /`shared\/delivery-contract\.md` §1 items 1, 6, 7, 8, 9 and 10/);
  assert.match(c, /ledger\.mjs" close <run> <status> --final <file>`/);
  assert.match(c, /one `node "\$EOS_CORE\/tools\/run-state\/ledger\.mjs" append <run> --batch` call/);
});

test('the gate IDs the cockpit keys on are named in the contract, and each exists in GATE_MILESTONES', () => {
  const c = read('_shared', 'review-contract.md');
  for (const [name, ids] of [['pr-review', ['G3.1', 'G4.1']], ['doc-audit', ['G3.1', 'G5.1']]]) {
    for (const id of ids) {
      assert.ok(c.includes(`\`${id}\``), `${name}: ${id} named in the contract`);
      assert.ok(id in GATE_MILESTONES[name], `${name}: progress.mjs keys on ${id}`);
    }
  }
});

test('each review playbook stands on the contract, has Specific boundaries and keeps no estimate or run clock', () => {
  for (const name of NAMES) {
    const s = read(name, 'SKILL.md');
    assert.ok(s.includes('shared/review-contract.md'), `${name}: names the contract`);
    assert.match(s, /^## Done when$/m, `${name}: Done when`);
    assert.match(s, /^## Specific boundaries$/m, `${name}: Specific boundaries`);
    assert.match(s, /^## Default flow$/m, `${name}: Default flow`);
    assert.doesNotMatch(s, /shared\/estimating\.md|shared\/run-clock\.md|\bstop_at_min\b/, `${name}: no estimate or run clock`);
    assert.doesNotMatch(s, /^## (?:S0|P\d)\b/m, `${name}: no S/P step headings`);
  }
});

test('pr-review keeps its refuter, its per-item answer and read-back, and its read-only limits', () => {
  const s = read('pr-review', 'SKILL.md');
  const b = section(s, 'Specific boundaries');
  assert.match(b, /own answer at G4\.1/);
  assert.match(b, /No repository edit and no checkout in a shared tree/);
  assert.match(b, /fresh `eos-reviewer`/);
  assert.match(section(s, 'Done when'), /read-back from the host matches what was approved/);
  assert.match(section(s, 'Done when'), /fresh refuter that saw only the claim and the hunk/);
  assert.match(read('pr-review', 'references', 'finding-and-refuting.md'), /refuter[^\n]*`eos-reviewer`/);
  // Plan 104 S3 (owner's decision 3): the refuter takes every Critical and High still probable; a confirmed one needs none.
  assert.match(section(s, 'Done when'), /when still `probable`, once by a fresh refuter/);
  assert.match(read('pr-review', 'references', 'finding-and-refuting.md'), /for every Critical and High still standing as `probable`/);
  assert.match(read('pr-review', 'references', 'verdict-and-posting.md'), /Read that item back from the host/);
});

test('doc-audit keeps its scope check, its term rule and its second reader', () => {
  const s = read('doc-audit', 'SKILL.md');
  const b = section(s, 'Specific boundaries');
  assert.ok(b.includes('checks.mjs files'));
  assert.ok(b.includes('tools/doc-audit/check.mjs'));
  assert.match(b, /never printed, copied or quoted/);
  assert.match(b, /second reader in a fresh context/);
  assert.match(section(s, 'Done when'), /error-severity judgment finding was confirmed by a reader that is not its author/);
});

test('run-audit keeps independent judges, the rubric and blind labels, and judges about 5 runs in total (plan 104 S3)', () => {
  const s = read('run-audit', 'SKILL.md');
  const b = section(s, 'Specific boundaries');
  assert.ok(b.includes('checks.mjs labels') && b.includes('calibrate.mjs --final'));
  assert.match(b, /judges are independent/);
  assert.match(b, /main thread never judges a run itself/);
  assert.match(section(s, 'Done when'), /About 5 runs in total, the runs with a contract fail among them/);
  assert.match(read('run-audit', 'references', 'method.md'), /\*\*Which runs: about 5 in total by default, the contract fails folded in\.\*\*/);
  assert.match(read('run-audit', 'references', 'method.md'), /One `eos-reviewer` per playbook version[^\n]*reads the rubric once/);
  assert.match(s, /the judges read `references\/judge-rubric\.md`/);
  assert.doesNotMatch(read('run-audit', 'references', 'method.md'), /about 20 in all/);
});

test('the retired step and evidence-ID rituals are gone from the three playbooks', () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));
  const hits = NAMES.flatMap((n) => walk(path.join(PB, n))).filter((f) => /E-(?:S0|P\d)[.\w-]*|evidence ID|\bG[12]\.1 \(/.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(ROOT, f));
  assert.deepEqual(hits, []);
});

// Plan 104 S3: the boundaries kept while orchestration became the agent's call.
test('the delivery review stays a fresh eos-reviewer, and product keeps its foundation review and its parallel-writer limits', () => {
  const dc = read('_shared', 'delivery-contract.md');
  assert.match(dc, /one independent review of the diff that ships, by a fresh `eos-reviewer`/);
  assert.match(dc, /The review must be a fresh agent; nothing else must be\./);
  const build = read('product', 'references', 'build.md');
  assert.match(build, /the foundation's contracts are reviewed and frozen before any wave/);
  assert.match(build, /writers that run in parallel own disjoint paths, each in its own worktree/);
  assert.match(build, /a reviewer checks that diff against the TRDs/);
  assert.doesNotMatch(read('product', 'references', 'orchestration.md'), /[Rr]eview of a wave/);
});
