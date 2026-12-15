// Plan 091: the tools find the playbook files in a Core checkout, a plugin and a repository install.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { playbookFile, skillsDir } from './skills.mjs';

const base = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-skills-'));
after(() => fs.rmSync(base, { recursive: true, force: true }));
const put = (rel, text = 'x') => { const f = path.join(base, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };

test('a Core checkout: playbooks/<name>/... and playbooks/_shared/...', () => {
  const core = path.join(base, 'core');
  const a = put('core/playbooks/_shared/state.yaml'); const b = put('core/playbooks/bug-resolution/assets/b.md');
  assert.equal(playbookFile('_shared/state.yaml', core), a);
  assert.equal(playbookFile('bug-resolution/assets/b.md', core), b);
  assert.equal(skillsDir(core), null);
  assert.equal(playbookFile('_shared/none.yaml', core), null);
});

test('a plugin: skills/<name>/..., shared files under the first skill that holds them', () => {
  const core = path.join(base, 'plugin');
  put('plugin/skills/alpha/SKILL.md'); const s = put('plugin/skills/beta/shared/state.yaml'); const b = put('plugin/skills/alpha/assets/b.md');
  assert.equal(skillsDir(core), path.join(core, 'skills'));
  assert.equal(playbookFile('_shared/state.yaml', core), s);
  assert.equal(playbookFile('alpha/assets/b.md', core), b);
});

test('a repository install: .eos/core beside .claude/skills', () => {
  const core = path.join(base, 'repo', '.eos', 'core');
  fs.mkdirSync(core, { recursive: true });
  const s = put('repo/.claude/skills/alpha/shared/state.yaml');
  assert.equal(skillsDir(core), path.join(base, 'repo', '.claude', 'skills'));
  assert.equal(playbookFile('_shared/state.yaml', core), s);
});

test('a repository install with one shared copy: .claude/skills/_shared/ (plan 093)', () => {
  const core = path.join(base, 'repo1', '.eos', 'core');
  fs.mkdirSync(core, { recursive: true });
  put('repo1/.claude/skills/alpha/SKILL.md');
  const s = put('repo1/.claude/skills/_shared/state.yaml');
  assert.equal(playbookFile('_shared/state.yaml', core), s);
  assert.equal(playbookFile('_shared/none.yaml', core), null);
});
