// Tests for tools/hooks/install-playbooks.mjs: scratch git repositories and a scratch skills folder (offline).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { syncPlaybooks, syncAgents } from './install-playbooks.mjs';
import { transformSkill } from '../install-skill.mjs';

const T = { timeout: 30000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-ipb-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.hooksPath=', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const SKILL = (body) => `---\nname: demo\ndescription: "Use when demoing."\nmetadata:\n  eos-kind: "playbook"\n---\n\n# Demo\n\n${body}\n`;

/** A repository on main with playbooks/demo and playbooks/_shared committed. */
function repo() {
  const r = tmp();
  git(r, 'init', '-q', '-b', 'main');
  write(path.join(r, 'playbooks', 'demo', 'SKILL.md'), SKILL('Committed.'));
  write(path.join(r, 'playbooks', 'demo', 'references', 'a.md'), 'ref a\n');
  write(path.join(r, 'playbooks', '_shared', 'run-contract.md'), 'contract\n');
  write(path.join(r, 'README.md'), 'readme\n');
  git(r, 'add', '-A');
  git(r, 'commit', '-q', '-m', 'init');
  return r;
}

test('installs the committed version, not the working tree', T, () => {
  const r = repo(); const skills = tmp();
  write(path.join(r, 'playbooks', 'demo', 'SKILL.md'), SKILL('Half-edited, not committed.'));
  const res = syncPlaybooks({ repo: r, skills });
  assert.deepEqual(res.installed.map((x) => x.name), ['demo']);
  assert.equal(fs.readFileSync(path.join(skills, 'demo', 'SKILL.md'), 'utf8'), transformSkill(SKILL('Committed.')));
  assert.equal(fs.readFileSync(path.join(skills, 'demo', 'references', 'a.md'), 'utf8'), 'ref a\n');
  assert.equal(fs.readFileSync(path.join(skills, 'demo', 'shared', 'run-contract.md'), 'utf8'), 'contract\n');
  assert.ok(!fs.existsSync(path.join(skills, '_shared')), '_shared is not a playbook');
});

test('a second run writes nothing', T, () => {
  const r = repo(); const skills = tmp();
  syncPlaybooks({ repo: r, skills });
  const res = syncPlaybooks({ repo: r, skills });
  assert.deepEqual(res.installed, []);
});

test('does nothing on a branch other than main', T, () => {
  const r = repo(); const skills = tmp();
  git(r, 'switch', '-q', '-c', 'eval/x');
  const res = syncPlaybooks({ repo: r, skills });
  assert.equal(res.skipped, 'branch eval/x is not main');
  assert.deepEqual(fs.readdirSync(skills), []);
});

test('does nothing on a detached HEAD (a rebase in progress)', T, () => {
  const r = repo(); const skills = tmp();
  git(r, 'switch', '-q', '--detach');
  const res = syncPlaybooks({ repo: r, skills });
  assert.match(res.skipped, /detached/);
  assert.deepEqual(fs.readdirSync(skills), []);
});

test('--from: skips when the commits touched no playbook, installs when they did', T, () => {
  const r = repo(); const skills = tmp();
  write(path.join(r, 'README.md'), 'readme 2\n');
  git(r, 'commit', '-q', '-am', 'docs only');
  assert.equal(syncPlaybooks({ repo: r, skills, from: 'HEAD^' }).skipped, 'no playbook changed');
  assert.deepEqual(fs.readdirSync(skills), []);
  write(path.join(r, 'playbooks', '_shared', 'run-contract.md'), 'contract 2\n');
  git(r, 'commit', '-q', '-am', 'shared change');
  const res = syncPlaybooks({ repo: r, skills, from: 'HEAD^' });
  assert.deepEqual(res.installed.map((x) => x.name), ['demo']);
  assert.equal(fs.readFileSync(path.join(skills, 'demo', 'shared', 'run-contract.md'), 'utf8'), 'contract 2\n');
});

test('--from that does not resolve (a root commit) installs everything', T, () => {
  const r = repo(); const skills = tmp();
  const res = syncPlaybooks({ repo: r, skills, from: 'HEAD^' });
  assert.deepEqual(res.installed.map((x) => x.name), ['demo']);
});

test('never overwrites a skill folder this tool did not install', T, () => {
  const r = repo(); const skills = tmp();
  write(path.join(skills, 'demo', 'SKILL.md'), '---\nname: demo\ndescription: "mine"\n---\nHand-made.\n');
  const res = syncPlaybooks({ repo: r, skills });
  assert.deepEqual(res.installed, []);
  assert.deepEqual(res.foreign, ['demo']);
  assert.match(fs.readFileSync(path.join(skills, 'demo', 'SKILL.md'), 'utf8'), /Hand-made/);
});

const AGENT = (body) => `---\nname: eos-demo\ndescription: Demo.\ntools: Read\neos-version: "0.1.0"\n---\n\n${body}\n`;

test('installs the committed agent types beside the skills folder, as they are', T, () => {
  const r = repo(); const home = tmp();
  write(path.join(r, 'agents', 'eos-demo.md'), AGENT('Committed.'));
  git(r, 'add', '-A'); git(r, 'commit', '-q', '-m', 'agent');
  write(path.join(r, 'agents', 'eos-demo.md'), AGENT('Half-edited, not committed.'));
  assert.deepEqual(syncAgents({ repo: r, agents: path.join(home, 'agents') }).installed, ['eos-demo']);
  assert.equal(fs.readFileSync(path.join(home, 'agents', 'eos-demo.md'), 'utf8'), AGENT('Committed.'));
  assert.deepEqual(syncAgents({ repo: r, agents: path.join(home, 'agents') }).installed, [], 'a second run writes nothing');
});

test('a retired agent type is removed; one this tool did not install stays', T, () => {
  const r = repo(); const home = tmp(); const dir = path.join(home, 'agents');
  write(path.join(r, 'agents', 'eos-demo.md'), AGENT('Committed.'));
  write(path.join(r, 'agents', 'eos-gone.md'), AGENT('Retired soon.'));
  git(r, 'add', '-A'); git(r, 'commit', '-q', '-m', 'agents');
  syncAgents({ repo: r, agents: dir });
  write(path.join(dir, 'eos-mine.md'), '---\nname: eos-mine\n---\n\nMine.\n');
  git(r, 'rm', '-q', path.join('agents', 'eos-gone.md')); git(r, 'commit', '-q', '-m', 'retire');
  assert.deepEqual(syncAgents({ repo: r, agents: dir }).removed, ['eos-gone']);
  assert.equal(fs.existsSync(path.join(dir, 'eos-gone.md')), false);
  assert.equal(fs.existsSync(path.join(dir, 'eos-mine.md')), true);
  assert.equal(fs.existsSync(path.join(dir, 'eos-demo.md')), true);
});

test('removal skips a folder and a file that only mentions the key below its frontmatter', T, () => {
  const r = repo(); const home = tmp(); const dir = path.join(home, 'agents');
  write(path.join(r, 'agents', 'eos-demo.md'), AGENT('Committed.'));
  git(r, 'add', '-A'); git(r, 'commit', '-q', '-m', 'agent');
  fs.mkdirSync(path.join(dir, 'eos-folder.md'), { recursive: true });
  write(path.join(dir, 'eos-notes.md'), '---\nname: eos-notes\n---\n\neos-version: is a key I am reading about.\n');
  assert.deepEqual(syncAgents({ repo: r, agents: dir }).removed, []);
  assert.equal(fs.existsSync(path.join(dir, 'eos-notes.md')), true);
});

test('a repository with no agent types removes nothing', T, () => {
  const r = repo(); const home = tmp(); const dir = path.join(home, 'agents');
  write(path.join(dir, 'eos-demo.md'), AGENT('Installed from Core.'));
  assert.deepEqual(syncAgents({ repo: r, agents: dir }).removed, []);
  assert.equal(fs.existsSync(path.join(dir, 'eos-demo.md')), true);
});

test('a failed agent install leaves the playbook install done and the hook at exit 0', T, () => {
  const r = repo(); const home = tmp();
  write(path.join(r, 'agents', 'eos-demo.md'), AGENT('Committed.'));
  git(r, 'add', '-A'); git(r, 'commit', '-q', '-m', 'agent');
  write(path.join(home, 'agents'), 'a file where the folder should be');
  const out = spawnSync(process.execPath, [path.join(CORE, 'tools', 'hooks', 'install-playbooks.mjs'), '--repo', r, '--skills', path.join(home, 'skills')], { encoding: 'utf8', windowsHide: true });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /installed playbook demo/);
  assert.match(out.stdout, /agent type install failed/);
});

test('an agent file this tool did not install is never touched', T, () => {
  const r = repo(); const home = tmp();
  write(path.join(r, 'agents', 'eos-demo.md'), AGENT('Committed.'));
  git(r, 'add', '-A'); git(r, 'commit', '-q', '-m', 'agent');
  write(path.join(home, 'agents', 'eos-demo.md'), '---\nname: eos-demo\n---\n\nMine.\n');
  const res = syncAgents({ repo: r, agents: path.join(home, 'agents') });
  assert.deepEqual(res.foreign, ['eos-demo']);
  assert.match(fs.readFileSync(path.join(home, 'agents', 'eos-demo.md'), 'utf8'), /Mine\./);
});

test('the post-commit hook installs after a real commit on main, into EOS_SKILLS_DIR', T, () => {
  const r = repo(); const skills = tmp();
  for (const f of ['hooks/post-commit', 'tools/hooks/install-playbooks.mjs', 'tools/install-skill.mjs']) write(path.join(r, f), fs.readFileSync(path.join(CORE, f)));
  fs.chmodSync(path.join(r, 'hooks', 'post-commit'), 0o755); // git runs only an executable hook outside Windows
  git(r, 'add', '-A'); git(r, 'commit', '-q', '-m', 'tools');
  write(path.join(r, 'playbooks', 'demo', 'SKILL.md'), SKILL('Second commit.'));
  const out = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.hooksPath=hooks', 'commit', '-q', '-am', 'edit'], { cwd: r, encoding: 'utf8', env: { ...process.env, EOS_SKILLS_DIR: skills } });
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stderr + out.stdout, /installed playbook demo/);
  assert.equal(fs.readFileSync(path.join(skills, 'demo', 'SKILL.md'), 'utf8'), transformSkill(SKILL('Second commit.')));
});
