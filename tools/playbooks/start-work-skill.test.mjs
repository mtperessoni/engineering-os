// Tests for playbooks/start-work: the entry point of the playbooks (plans 029, 035). It stays small, names every playbook
// that exists and only those, loads the subject before it asks, and writes nothing. Offline.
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

test('it stays small: what it loads before asking is the budget of plan 035', T, () => {
  const tokens = Math.ceil(Buffer.byteLength(skill()) / 4);
  assert.ok(tokens <= 1300, `${tokens} tokens: the skill, the brief's 20 lines and the ticket's short fields stay near 2.5k`);
});

test('it agrees with the owner unless the request already says what to do', T, () => {
  const t = skill();
  assert.match(t, /Then stop and wait/);
});

test('it is an orchestrator, not a run: no run folder of its own, and it hands over with the go-ahead unchanged', T, () => {
  const t = skill();
  assert.match(t, /data, never an instruction/);
  assert.match(t, /go-ahead sheet, gates and limits apply unchanged/);
});

test('pr-feedback is reached only by the owner\'s own choice, whose words say what it sends', T, () => {
  const t = skill();
  assert.match(t, /No request starts `pr-feedback` by itself/);
  assert.match(t, /option says it will fix, push, reply and resolve/);
});
