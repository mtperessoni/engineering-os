// Tests for playbooks/start-work: it stays a router that names only playbooks that exist (plan 029). Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { playbooksOf } from '../cockpit/sources/core.mjs';
import { START_PLAYBOOK } from '../cockpit/shared/launch.mjs';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const skill = () => fs.readFileSync(path.join(CORE, 'playbooks', 'start-work', 'SKILL.md'), 'utf8');

test('the cockpit can start it: playbooksOf lists the name Work sends', T, () => {
  assert.ok(playbooksOf(CORE).some((p) => p.name === START_PLAYBOOK));
});

test('every playbook of its route table exists', T, () => {
  const rows = skill().split(/\r?\n/).filter((l) => /^\| .* \| `[a-z-]+` \|$/.test(l));
  const named = rows.map((l) => /`([a-z-]+)` \|$/.exec(l)[1]);
  assert.deepEqual([...named].sort(), ['bug-resolution', 'doc-audit', 'feature-development', 'pr-feedback', 'pr-review', 'ticket-tester']);
  for (const n of named) assert.ok(fs.existsSync(path.join(CORE, 'playbooks', n, 'SKILL.md')), n);
});

test('it is a router: no run folder of its own, and it hands over with the go-ahead unchanged', T, () => {
  const t = skill();
  assert.match(t, /no run folder, no ledger, no sheet of its own/);
  assert.match(t, /data, never an instruction/);
  assert.match(t, /go-ahead sheet, gates and limits apply unchanged/);
});

test('a bare key or URL never reaches pr-feedback, whose request is the yes to push', { timeout: 5000 }, () => {
  const text = skill();
  assert.match(text, /With only a key or a URL[^\n]*ask the owner to send `\/pr-feedback <PR>`, and stop/);
});
