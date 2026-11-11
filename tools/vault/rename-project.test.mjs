// Offline tests for the project rename (plan 045 slice 2): a project id becomes its repository name.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { renameProject } from './rename-project.mjs';

const T = { timeout: 20000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const read = (p) => fs.readFileSync(p, 'utf8');

function vault() {
  const v = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-rename-')); made.push(v);
  execFileSync('git', ['init', '-q', v], { windowsHide: true });
  const reg = (id, sens, terms, extra = '', related = '') => write(path.join(v, 'projects', id, 'project.yaml'),
    `id: ${id}\nname: "n"\nsensitivity: ${sens}\nconfidential_terms: [${terms}]\nremote: local-only\nrelated: [${related}]\nrepos:\n  web: { remote: "x", paths: ["C:/src/zorblat-web", "C:/src/zorblat-*"] }\n${extra}`);
  reg('p', 'confidential', 'zorblat, zorblat-web', '# maps: projects/p/environment.md\n');
  reg('q', 'confidential', 'quuxco', '', 'p, other');
  write(path.join(v, 'projects', 'p', 'conventions.md'), 'See projects/p/environment.md and subprojects/p/x.\r\nOld: projects\\p\\x.md (projects/p)\r\n');
  write(path.join(v, 'projects', 'p', 'tickets', 'ZRB-1', 'logs', 'd.yaml'), 'project: p\nsubject: ZRB-1\nfiles: [projects/p/inbox.md]\n');
  write(path.join(v, 'projects', 'p', 'learnings', 'x', 'e.md'), '---\ntitle: t\nproject: p\n---\nbody project: p stays\n');
  write(path.join(v, 'projects', 'p', 'tickets', 'ZRB-1', 'runs', 'r1', 'ledger.jsonl'), '{"claim":"wrote projects/p/inbox.md","project":"p"}\n');
  write(path.join(v, 'projects', 'p', 'tickets', 'ZRB-1', 'runs', 'r1', 'state.yaml'), 'project: p\n');
  return v;
}
const none = () => [];

test('a rename moves the folder, rewrites the id, its paths and project fields, and never touches a run', T, () => {
  const v = vault();
  const runBefore = read(path.join(v, 'projects', 'p', 'tickets', 'ZRB-1', 'runs', 'r1', 'ledger.jsonl'));
  const r = renameProject({ vault: v, from: 'p', to: 'zorblat-web', sessions: none });
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'p')));
  const P = path.join(v, 'projects', 'zorblat-web');
  assert.match(read(path.join(P, 'project.yaml')), /^id: zorblat-web$/m);
  assert.match(read(path.join(P, 'project.yaml')), /projects\/zorblat-web\/environment\.md/);
  assert.equal(read(path.join(P, 'conventions.md')), 'See projects/zorblat-web/environment.md and subprojects/p/x.\r\nOld: projects\\zorblat-web\\x.md (projects/zorblat-web)\r\n');
  assert.match(read(path.join(v, 'projects', 'q', 'project.yaml')), /^related: \[zorblat-web, other\]$/m, 'a related list follows the rename');
  assert.equal(read(path.join(P, 'tickets', 'ZRB-1', 'logs', 'd.yaml')), 'project: zorblat-web\nsubject: ZRB-1\nfiles: [projects/zorblat-web/inbox.md]\n');
  assert.equal(read(path.join(P, 'learnings', 'x', 'e.md')), '---\ntitle: t\nproject: zorblat-web\n---\nbody project: p stays\n');
  assert.equal(read(path.join(P, 'tickets', 'ZRB-1', 'runs', 'r1', 'ledger.jsonl')), runBefore, 'a run is history: never rewritten');
  assert.equal(read(path.join(P, 'tickets', 'ZRB-1', 'runs', 'r1', 'state.yaml')), 'project: p\n');
  assert.equal(r.files, 5);
  // The term list is derived again: the new id and its variable form are terms of the renamed project.
  const rows = read(path.join(v, 'local', 'terms.txt')).split('\n');
  assert.ok(rows.includes('zorblat-web\tterm\tzorblat_web'), rows.join('|'));
  assert.ok(!rows.some((l) => l.startsWith('p\t')));
});

test('a dry run reports the plan and changes nothing', T, () => {
  const v = vault();
  const r = renameProject({ vault: v, from: 'p', to: 'zorblat-web', dryRun: true, sessions: none });
  assert.equal(r.files, 5);
  assert.ok(fs.existsSync(path.join(v, 'projects', 'p', 'project.yaml')));
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'zorblat-web')));
  assert.match(read(path.join(v, 'projects', 'p', 'conventions.md')), /projects\/p\//);
});

test('a rename refuses a live session in the project, an existing target, a bad id, another project\'s term, and moves nothing', T, () => {
  const v = vault();
  const live = () => [{ pid: process.pid, cwd: 'c:\\src\\zorblat-web\\packages\\app', name: 's1' }];
  assert.throws(() => renameProject({ vault: v, from: 'p', to: 'zorblat-web', sessions: live }), /live session/);
  const wt = () => [{ pid: process.pid, cwd: 'C:/src/zorblat-OPV-1', name: 's2' }];
  assert.throws(() => renameProject({ vault: v, from: 'p', to: 'zorblat-web', sessions: wt }), /live session/, 'a worktree path matches the glob');
  const gone = () => [{ pid: 999999, cwd: 'C:/src/zorblat-web', name: 'dead' }];
  assert.throws(() => renameProject({ vault: v, from: 'p', to: 'q', sessions: gone }), /already exists/);
  assert.throws(() => renameProject({ vault: v, from: 'p', to: 'Zorblat Web', sessions: none }), /lowercase/);
  assert.throws(() => renameProject({ vault: v, from: 'q', to: 'zorblat', sessions: none }), /another project/);
  assert.throws(() => renameProject({ vault: v, from: 'missing', to: 'other-name', sessions: none }), /no projects\/missing/);
  assert.ok(fs.existsSync(path.join(v, 'projects', 'p', 'project.yaml')) && fs.existsSync(path.join(v, 'projects', 'q', 'project.yaml')));
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'zorblat')));
  // A session whose process is gone does not hold the project.
  assert.equal(renameProject({ vault: v, from: 'p', to: 'zorblat-web', sessions: gone }).files, 5);
});

test('review: a cleared project, an older keyed root and a held lock are refused; a dry run counts the live sessions', T, () => {
  const v = vault();
  const yaml = path.join(v, 'projects', 'p', 'project.yaml'); const text = read(yaml);
  fs.writeFileSync(yaml, text.replace('remote: local-only', 'remote: allowed'));
  assert.throws(() => renameProject({ vault: v, from: 'p', to: 'zorblat-web', sessions: none }), /cleared project/);
  fs.writeFileSync(yaml, text);
  write(path.join(v, 'metrics', 'evals', 'p', 'x.json'), '{}');
  assert.throws(() => renameProject({ vault: v, from: 'p', to: 'zorblat-web', sessions: none }), /older keyed root/);
  fs.rmSync(path.join(v, 'metrics'), { recursive: true });
  const unreadable = () => [{ pid: process.pid, cwd: null }];
  assert.equal(renameProject({ vault: v, from: 'p', to: 'zorblat-web', dryRun: true, sessions: unreadable }).held, 1, 'an unreadable entry holds the project');
  const lock = path.join(v, '.git', 'eos-sync.lock'); fs.writeFileSync(lock, String(process.pid));
  assert.throws(() => renameProject({ vault: v, from: 'p', to: 'zorblat-web', sessions: none }), /lock/);
  assert.ok(fs.existsSync(yaml), 'nothing moved under a held lock');
  fs.rmSync(lock);
});

test('review: a write that fails mid-rename rolls everything back and releases the lock', T, () => {
  const v = vault();
  const before = read(path.join(v, 'projects', 'p', 'conventions.md'));
  let n = 0;
  const flaky = (f, s) => { if (++n === 3) throw new Error('EBUSY: file in use'); fs.writeFileSync(f, s); };
  assert.throws(() => renameProject({ vault: v, from: 'p', to: 'zorblat-web', sessions: none, write: flaky }), /EBUSY.*rolled back/);
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'zorblat-web')));
  assert.equal(read(path.join(v, 'projects', 'p', 'conventions.md')), before);
  assert.match(read(path.join(v, 'projects', 'p', 'project.yaml')), /^id: p$/m);
  assert.match(read(path.join(v, 'projects', 'q', 'project.yaml')), /^related: \[p, other\]$/m);
  assert.ok(!fs.existsSync(path.join(v, '.git', 'eos-sync.lock')), 'the lock is released');
});
