// Offline tests for tools/hooks/session-context.mjs (plan 003 W3.2).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { contextLines } from './session-context.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'session-context.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-ctx-')); made.push(d); return d; };
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };

function repoWithRemote(remote) {
  const d = tmp();
  execFileSync('git', ['init', '-q'], { cwd: d });
  execFileSync('git', ['remote', 'add', 'origin', `https://${remote}.git`], { cwd: d });
  return d;
}

test('names the project, its maps and its knowledge index; silent for an unregistered directory', T, () => {
  const vault = tmp();
  write(path.join(vault, 'projects', 'p', 'project.yaml'), 'id: p\nrepos:\n  web: { remote: "github.com/acme/web" }\n');
  write(path.join(vault, 'projects', 'p', 'environment.md'), '# env\n');
  write(path.join(vault, 'projects', 'p', 'INDEX.md'), '# index\n');
  const cwd = repoWithRemote('github.com/acme/web');
  const lines = contextLines({ vault, cwd });
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^engineering-os: project p, repo web\. Maps: .*projects\/p\/environment\.md\. Knowledge: .*projects\/p\/INDEX\.md/);
  assert.ok(lines[0].length < 400, 'stays short');
  assert.deepEqual(contextLines({ vault, cwd: repoWithRemote('github.com/other/x') }), []);
});

test('reports drift of the installed playbooks against Core', T, () => {
  const core = tmp(); const skills = tmp();
  write(path.join(core, 'playbooks', 'demo', 'SKILL.md'), '---\nname: demo\ndescription: "Use when x."\n---\nBody\n');
  write(path.join(core, 'playbooks', '_shared', 'run-contract.md'), 'c\n');
  assert.match(contextLines({ vault: null, cwd: tmp(), core, skills }).join(), /installed playbooks differ from Core: demo/);
});

test('hook contract: bad stdin and a missing vault print nothing and exit 0', T, () => {
  const r = spawnSync(process.execPath, [SCRIPT, '--vault', path.join(tmp(), 'none'), '--skills', tmp()], { input: 'not json', encoding: 'utf8' });
  assert.equal(r.status, 0);
});

test('one broken playbook does not hide the project line (review round 1)', T, () => {
  const vault = tmp(); const core = tmp(); const skills = tmp();
  write(path.join(vault, 'projects', 'p', 'project.yaml'), 'id: p\nrepos:\n  web: { remote: "github.com/acme/web" }\n');
  write(path.join(core, 'playbooks', 'bad', 'SKILL.md'), '---\nname: bad\nallowed-tools: Bash\n---\n');
  const lines = contextLines({ vault, cwd: repoWithRemote('github.com/acme/web'), core, skills });
  assert.match(lines[0], /project p/);
  assert.match(lines.join(), /differ from Core: bad/);
  const r = spawnSync(process.execPath, [SCRIPT, '--vault', path.join(tmp(), 'none'), '--skills', tmp()], { input: 'not json', encoding: 'utf8' });
  assert.equal(r.status, 0);
});
