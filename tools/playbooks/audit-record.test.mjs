// Plan 050: every playbook leaves the audit record of docs/prd/_shared/run-artifacts.md (RUN-ART-13 to 15), light or
// full, so run-audit can see phases, rework and per-AC proof. The checks read the rule's text, not its wording in detail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T = { timeout: 10_000 };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const playbooks = () => fs.readdirSync(path.join(ROOT, 'playbooks'), { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('_'))
  .map((d) => path.join('playbooks', d.name, 'SKILL.md')).filter((f) => fs.existsSync(path.join(ROOT, f)));

test('the audit record is a rule of the run-artifacts page', T, () => {
  const prd = read('docs', 'prd', '_shared', 'run-artifacts.md');
  for (const id of ['RUN-ART-13', 'RUN-ART-14', 'RUN-ART-15']) assert.match(prd, new RegExp(`\\| ${id} \\|`), id);
  assert.match(read('playbooks', '_shared', 'dod.md'), /RUN-ART-14/, 'Finish writes the timeline and rework the audit reads');
});

test('no playbook forbids the step or evidence lines an audit reads', T, () => {
  const refs = playbooks().flatMap((f) => {
    const dir = path.join(ROOT, path.dirname(f), 'references');
    return fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true }).filter((n) => String(n).endsWith('.md')).map((n) => path.join(path.dirname(f), 'references', String(n))) : [];
  });
  const hits = [...playbooks(), ...refs].filter((f) => /no step lines|no evidence IDs|ledger holds only/i.test(read(f)));
  assert.deepEqual(hits, []);
});

test('feature-development writes phase lines, AC evidence and a report that is not the final message', T, () => {
  const skill = read('playbooks', 'feature-development', 'SKILL.md');
  assert.match(skill, /one `step` line when each phase ends/);
  assert.match(read('playbooks', 'feature-development', 'references', 'tests.md'), /evidence \{"id":"AC-<n>"/);
  assert.match(skill, /`report\.md`, the audit record/);
  assert.doesNotMatch(skill, /Save it as `report\.md` and `final-message\.md`/);
});

test('the final message is written before the run is closed, so no closed run lacks it', T, () => {
  const close = read('playbooks', '_shared', 'dod.md').split('## 5. Close the run')[1];
  const [msg, status] = [close.indexOf('write `final-message.md`'), close.indexOf('set `status:`')];
  assert.ok(msg >= 0 && status >= 0, 'both steps are named');
  assert.ok(msg < status, 'final-message.md before the status');
});
