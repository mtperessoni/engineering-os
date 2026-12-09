// Tests for plan 067 slice 3: the playbooks use a bound e2e kit, probe readiness before saying there is nothing to
// ask, cite the CI or the dev run instead of rerunning checks on a deployed verification, and bound every network
// wait. Offline: reads the playbook files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const PB = path.resolve(import.meta.dirname, '..', '..', 'playbooks');
const read = (...p) => fs.readFileSync(path.join(PB, ...p), 'utf8');
const acv = () => read('_shared', 'ac-verify.md');

test('a bound kit: specs in its ticket folder, its catalog at hand, its commit recorded, gaps left for the harvest', T, () => {
  const s2 = acv().split('## 2.')[1].split('## 3.')[0];
  assert.match(s2, /no harness, config or dependency folder is made in a tree/);
});

test('a deployed verification cites the CI or the dev run instead of rerunning lint, typecheck, build and suite', T, () => {
  const c = read('ticket-tester', 'references', 'checks-and-proofs.md').split('## 1.')[1].split('## 2.')[0];
  assert.match(c, /\*\*Deployed verification\*\*/);
  assert.match(c, /closed dev run/);
  // Review 1/5: a check is skipped only when a source covers that very check at that commit; otherwise it runs here.
  assert.match(c, /always run here \(the build serves the stack\), except under \*\*Deployed verification\*\*/);
  assert.match(c, /whose scope, named on the scope line, includes that check/);
  assert.match(c, /A check no source covers[^\n]*runs here/);
  const p = read('ticket-tester', 'references', 'phases', 'p2-p4-prove.md');
  assert.match(p, /Under \*\*Deployed verification\*\* \(reference §1\) a check its source covers is cited, not rerun/, 'step 14 points to it');
  assert.match(p, /under \*\*Deployed verification\*\* \(reference §1\) no subject stack starts/, 'step 16 points to it');
});

// Review 2/5: a spec in a local Vault kit is no regression test CI runs, so the fix still ships one in the repository.
test('with a Vault kit the tracked regression test is a unit or integration test, or the gap is the owner\'s item', T, () => {
  const w = read('_shared', 'workspace.md').split('### 2b.')[1];
  assert.match(w, /a unit or integration test that fails for the same reason, at its approved path/);
  assert.match(w, /the regression lives only in the local kit, where CI never runs it, as an item for the owner/);
});
