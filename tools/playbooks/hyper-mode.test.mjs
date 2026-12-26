// Tests for `--hyper` (plan 042, ADR-0015): one definition in playbooks/_shared/hyper.md, named by every playbook it
// covers, ignored by the others; "modo autônomo" is its alias, so bug-resolution's pilot file is gone. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const PLAYBOOKS = path.join(CORE, 'playbooks');
const read = (...p) => fs.readFileSync(path.join(CORE, ...p), 'utf8');
const hyper = () => read('playbooks', '_shared', 'hyper.md');
const skill = (pb) => read('playbooks', pb, 'SKILL.md');
const all = () => fs.readdirSync(PLAYBOOKS).filter((n) => fs.existsSync(path.join(PLAYBOOKS, n, 'SKILL.md')));

/** The playbooks the mode covers, read from hyper.md §1, its one list (R-SSOT-01). */
function covered() {
  const sec = hyper().split('## 1. Where it applies')[1].split('\n## ')[0];
  const line = sec.split(/\r?\n/).find((l) => l.trim());
  return line.split('.')[0].split(',').map((s) => s.trim().replace(/^and /, ''));
}

test('hyper.md §1 lists the seven delivery playbooks the owner chose, and each exists', T, () => {
  assert.deepEqual(covered().sort(), ['bug-resolution', 'doc-audit', 'feature-development', 'pr-feedback', 'run-audit', 'start-work', 'ticket-tester']);
  for (const pb of covered()) assert.ok(all().includes(pb), `${pb} has no SKILL.md`);
});

test('hyper.md §5 says what the mode does in each covered playbook, once', T, () => {
  const sec = hyper().split('## 5. Per playbook')[1] ?? '';
  for (const pb of covered()) assert.equal(sec.split(`**${pb}**`).length - 1, 1, `${pb} is named once in §5`);
});

test('every other playbook says it ignores --hyper', T, () => {
  for (const pb of all().filter((n) => !covered().includes(n))) assert.match(skill(pb), /ignores `--hyper`/, `${pb} needs the ignore line`);
});
