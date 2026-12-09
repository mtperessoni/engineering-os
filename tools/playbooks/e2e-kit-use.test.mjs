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

test('ac-verify §2: one harness rule for every playbook, ticket-tester included, per tree and target', T, () => {
  const s2 = acv().split('## 2.')[1].split('## 3.')[0];
  assert.doesNotMatch(s2, /ticket-tester needs a base stack and N runs per row\)/, 'the exemption is gone');
  assert.match(s2, /\*\*One server per tree and target\*\*/);
  assert.match(s2, /\*\*One login per identity and target\*\*/);
  assert.match(s2, /ticket-tester steps 16 to 20/);
});

test('a bound kit: specs in its ticket folder, its catalog at hand, its commit recorded, gaps left for the harvest', T, () => {
  const s2 = acv().split('## 2.')[1].split('## 3.')[0];
  assert.match(s2, /\*\*Bound kit\*\*/);
  assert.match(s2, /specs\/tickets\/<KEY>\//);
  assert.match(s2, /catalog\.md/);
  assert.match(s2, /rev-parse --short HEAD/);
  assert.match(s2, /never in the kit's shared support/);
  assert.match(s2, /no harness, config or dependency folder is made in a tree/);
});

test('readiness probe: port, installed dependencies, services, the deployed build and the login to the right tenant', T, () => {
  const s2 = acv().split('## 2.')[1].split('## 3.')[0];
  assert.match(s2, /\*\*Readiness probe\*\*/);
  for (const p of [/port/, /package manager's own listing of the installed dependencies/, /serves the subject/, /tenant, role/]) assert.match(s2, p, String(p));
  assert.match(read('bug-resolution', 'references', 'phases', 'p1-reproduce.md'), /Nothing to ask: only after the readiness probe/);
  assert.match(read('ticket-tester', 'references', 'test-plan.md').split('## 5a.')[1].split('## 6.')[0], /readiness probe/);
});

test('every network wait has its own timeout, and a harness red is looked up in the catalog before the next fix', T, () => {
  const s2 = acv().split('## 2.')[1].split('## 3.')[0];
  assert.match(s2, /a wait for a response[^\n]*timeout/);
  assert.match(s2, /Locator traps/);
  // Review 1/5: the QA layer writes specs too, so it points to these two bullets as well.
  assert.match(read('_shared', 'qa.md'), /\*\*Every wait for the network is bounded\*\*, \*\*A red that is not the assertion\*\*/);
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

test('a kit spec runs at the base from the kit, never copied into a base tree', T, () => {
  const c = read('ticket-tester', 'references', 'checks-and-proofs.md').split('## 2.')[1].split('## 3.')[0];
  assert.match(c, /\*\*Writing a spec\*\*: with a bound kit, a file in the kit's `specs\/tickets\/<KEY>\/`/);
  assert.match(c, /a kit spec from the kit with the base stack as its target/);
});

// Review 2/5: a spec in a local Vault kit is no regression test CI runs, so the fix still ships one in the repository.
test('with a Vault kit the tracked regression test is a unit or integration test, or the gap is the owner\'s item', T, () => {
  const w = read('_shared', 'workspace.md').split('### 2b.')[1];
  assert.match(w, /a unit or integration test that fails for the same reason, at its approved path/);
  assert.match(w, /the regression lives only in the local kit, where CI never runs it, as an item for the owner/);
});

test('the briefs hand the kit to the subagent', T, () => {
  for (const f of [['ticket-tester', 'assets', 'prove-brief.md'], ['_shared', 'qa-brief.md'], ['bug-resolution', 'assets', 'investigate-brief.md']]) {
    assert.match(read(...f), /e2e kit \{kit\b/, f.join('/'));
  }
});
