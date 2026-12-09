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

test('it loads in steps and asks for no more than the short fields of a ticket', T, () => {
  const t = skill();
  const at = (s) => { const i = t.indexOf(s); assert.ok(i >= 0, s); return i; };
  assert.ok(at('which-lite.mjs') < at('log.mjs" brief'), 'the project first: a key read with the wrong project gives a wrong story');
  assert.ok(at('log.mjs" brief') < at('type, summary, status, last update and linked PRs'), 'the history before the tracker');
  assert.match(t, /description and comments belong to the playbook's intake/);
  assert.match(t, /--section <name>/, 'reading further is one part at a time, on request');
  assert.match(t, /never open a run file/i);
});

test('plain text has no subject to look for: a real run searched files, a plan and git before it asked', T, () => {
  const t = skill();
  assert.match(t, /Plain text has no subject: skip step 3, and for step 2 list the project's open runs in one shell call/, 'a feature begun from plain text is still found');
  assert.match(t, /No other search: no plan, no git/);
});

test('it agrees with the owner unless the request already says what to do', T, () => {
  const t = skill();
  assert.match(t, /Then stop and wait/);
  assert.match(t, /already says what to do[^\n]*one line[^\n]*hand over/i);
  assert.match(t, /at most four options/);
  assert.match(t, /recommended/);
});

test('it is an orchestrator, not a run: no run folder of its own, and it hands over with the go-ahead unchanged', T, () => {
  const t = skill();
  assert.match(t, /no run folder, no ledger, no sheet of its own/);
  assert.match(t, /data, never an instruction/);
  assert.match(t, /go-ahead sheet, gates and limits apply unchanged/);
});

test('pr-feedback is reached only by the owner\'s own choice, whose words say what it sends', T, () => {
  const t = skill();
  assert.match(t, /No request starts `pr-feedback` by itself/);
  assert.match(t, /option says it will fix, push, reply and resolve/);
});

test('the note on a changed subject excepts what may not write one', T, () => {
  // Plan 076: R-LEARN-01's full text is the run-note paragraph of knowledge-lifecycle §2.
  const rule = fs.readFileSync(path.join(CORE, 'docs', 'architecture', 'knowledge-lifecycle.md'), 'utf8').split(/\r?\n/).find((l) => l.startsWith('**The run note**'));
  assert.match(rule, /commits, opens a PR or posts/);
  assert.match(rule, /scheduled job/);
  assert.match(rule, /evaluation run/);
});
