// Plan 086 S5a: every playbook states its measurable success in evals/<name>/README.md
// (docs/standards/playbook-authoring/outcome-contract.md §1, "Where the skill's success is measured").
// Structure only: the file exists and carries a success line; its wording is never checked (§6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const T = { timeout: 20000 };

// A heading "Success ..." or a bold label "**Success ...**" (bulleted or not) at the start of a line.
const SUCCESS_LINE = /^(?:#{1,6}\s+success\b|(?:[-*]\s+)?\*\*success\b)/im;

const playbooks = () => fs.readdirSync(path.join(ROOT, 'playbooks'), { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== '_shared' && fs.existsSync(path.join(ROOT, 'playbooks', d.name, 'SKILL.md')))
  .map((d) => d.name);

test('the playbook list is not empty', T, () => {
  assert.ok(playbooks().length > 0);
});

test('every playbook has evals/<name>/README.md with a success line', T, () => {
  const missing = [];
  const noSuccess = [];
  for (const name of playbooks()) {
    const file = path.join(ROOT, 'evals', name, 'README.md');
    if (!fs.existsSync(file)) { missing.push(name); continue; }
    if (!SUCCESS_LINE.test(fs.readFileSync(file, 'utf8'))) noSuccess.push(name);
  }
  assert.deepEqual(missing, [], `no evals/<name>/README.md for: ${missing.join(', ')}`);
  assert.deepEqual(noSuccess, [], `no "Success" heading or "**Success …**" line in the README of: ${noSuccess.join(', ')}`);
});

test('the success pattern matches the shapes the READMEs use and rejects a passing mention', T, () => {
  assert.match('- **Success measure**: x', SUCCESS_LINE);
  assert.match('- **Success metrics**: x', SUCCESS_LINE);
  assert.match('**Success measure**: x', SUCCESS_LINE);
  assert.match('## Success', SUCCESS_LINE);
  assert.doesNotMatch('No success target is set.', SUCCESS_LINE);
});
