// Tests for plan 067 slice 3: the playbooks use a bound e2e kit and keep a Vault kit's specs out of the tree. Offline: reads the playbook files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const PB = path.resolve(import.meta.dirname, '..', '..', 'playbooks');
const read = (...p) => fs.readFileSync(path.join(PB, ...p), 'utf8');

// Review 2/5: a spec in a local Vault kit is no regression test CI runs, so the fix still ships one in the repository.
test('with a Vault kit the tracked regression test is a unit or integration test, or the gap is the owner\'s item', T, () => {
  const w = read('_shared', 'workspace.md').split('### 2b.')[1];
  assert.match(w, /a unit or integration test that fails for the same reason, at its approved path/);
  assert.match(w, /the regression lives only in the local kit, where CI never runs it, as an item for the owner/);
});
