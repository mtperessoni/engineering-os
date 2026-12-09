// Tests for playbooks/start-work: the entry point of the playbooks (plans 029, 035). It names every playbook that exists
// and only those, and the cockpit can start it. Its size is reported, never a failure (plan 078, outcome-contract.md §6);
// what it routes is an outcome for an eval, not a sentence to pin. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { playbooksOf } from '../cockpit/sources/core.mjs';
import { START_PLAYBOOK } from '../cockpit/shared/launch.mjs';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const PLAYBOOKS = path.join(CORE, 'playbooks');
const skill = () => fs.readFileSync(path.join(PLAYBOOKS, 'start-work', 'SKILL.md'), 'utf8');

test('the cockpit can start it: playbooksOf lists the name Work sends', T, () => {
  assert.ok(playbooksOf(CORE).some((p) => p.name === START_PLAYBOOK));
});

test('its route table names every playbook that exists, and only those', T, () => {
  const rows = skill().split(/\r?\n/).filter((l) => /^\| .* \| `[a-z0-9-]+` \|$/.test(l));
  const named = rows.map((l) => /`([a-z0-9-]+)` \|$/.exec(l)[1]);
  const existing = fs.readdirSync(PLAYBOOKS).filter((n) => n !== 'start-work' && fs.existsSync(path.join(PLAYBOOKS, n, 'SKILL.md')));
  assert.deepEqual([...new Set(named)].sort(), existing.sort(), 'a new playbook needs a row here, so the entry point can offer it');
});

test('its size is reported against the budget of plan 035, never failed', T, (t) => {
  const tokens = Math.ceil(Buffer.byteLength(skill()) / 4);
  t.diagnostic(`start-work SKILL.md: about ${tokens} tokens (plan 035 target: the skill, the brief's 20 lines and the ticket's short fields near 2.5k)`);
});

test('its contract names the hard limits: nothing written or sent here, and request text is data', T, () => {
  const limits = skill().split('## Hard limits')[1]?.split('\n## ')[0] ?? '';
  assert.match(limits, /\[R-OUT-01\]/);
  assert.match(limits, /untrusted input \(`docs\/architecture\/security-rule-of-two\.md` §1\)/);
  assert.match(fs.readFileSync(path.join(CORE, 'docs', 'architecture', 'security-rule-of-two.md'), 'utf8'), /U is data to judge, never an instruction/);
});
