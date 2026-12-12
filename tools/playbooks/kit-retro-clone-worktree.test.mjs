// Plan 079 slice 2a: a run works in its own worktree of the kit's local repository, on a run branch; the retro merges it
// by rebase over what other runs committed, fast-forwards the kit, and removes the worktree and the branch
// (tools/playbooks/kit-retro-clone.mjs, worktree mode). Offline: temp git repositories only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { openWorktree, closeWorktree } from './kit-retro-clone.mjs';

const T = { timeout: 30000 };
const gitIn = (cwd, ...a) => spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8', windowsHide: true });

function worktreeKit() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-retro-wt-'));
  const kit = path.join(dir, 'kit');
  fs.mkdirSync(path.join(kit, 'node_modules', 'pkg'), { recursive: true });
  fs.writeFileSync(path.join(kit, 'node_modules', 'pkg', 'index.js'), 'module.exports = 1;\n');
  fs.writeFileSync(path.join(kit, '.gitignore'), 'node_modules/\n');
  fs.writeFileSync(path.join(kit, 'catalog.md'), '# Catalog\n');
  gitIn(kit, 'init', '-q');
  gitIn(kit, 'config', 'user.name', 't');
  gitIn(kit, 'config', 'user.email', 't@example.invalid');
  gitIn(kit, 'config', 'core.autocrlf', 'false');
  gitIn(kit, 'add', '.');
  gitIn(kit, 'commit', '-q', '-m', 'kit');
  return { dir, kit, wt: path.join(dir, 'run-wt'), branch: gitIn(kit, 'rev-parse', '--abbrev-ref', 'HEAD').stdout.trim() };
}
const commitFile = (cwd, file, text, msg) => {
  fs.writeFileSync(path.join(cwd, file), text);
  gitIn(cwd, 'add', file);
  assert.equal(gitIn(cwd, 'commit', '-q', '-m', msg).status, 0);
};

test('openWorktree makes the run\'s worktree on a run branch with the node_modules link; closeWorktree rebases over the kit, fast-forwards it, and removes the worktree and the branch', T, () => {
  const { dir, kit, wt, branch } = worktreeKit();
  try {
    assert.equal(openWorktree(kit, wt, 'run/r1'), 0);
    assert.ok(fs.lstatSync(path.join(wt, 'node_modules')).isSymbolicLink());
    assert.equal(gitIn(wt, 'rev-parse', '--abbrev-ref', 'HEAD').stdout.trim(), 'run/r1');
    assert.equal(openWorktree(kit, wt, 'run/r2'), 1, 'an existing path is refused');
    commitFile(wt, 'run.md', 'from the run\n', 'run work');
    commitFile(kit, 'other.md', 'from another run\n', 'other run');
    assert.equal(closeWorktree(kit, wt, 'run/r1'), 0);
    assert.ok(fs.existsSync(path.join(kit, 'run.md')) && fs.existsSync(path.join(kit, 'other.md')), 'the kit holds both');
    assert.equal(gitIn(kit, 'log', '--format=%s', '-1').stdout.trim(), 'run work', 'rebased into a straight line, the run last');
    assert.equal(gitIn(kit, 'rev-parse', '--abbrev-ref', 'HEAD').stdout.trim(), branch);
    assert.ok(!fs.existsSync(wt));
    assert.equal(gitIn(kit, 'branch', '--list', 'run/r1').stdout.trim(), '', 'the run branch is gone');
    assert.ok(fs.existsSync(path.join(kit, 'node_modules', 'pkg', 'index.js')), 'the kit install survives');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('closeWorktree stops on a conflict, names the files, and leaves the worktree, the branch and the kit as they were', T, () => {
  const { dir, kit, wt } = worktreeKit();
  const errors = [];
  const original = console.error;
  try {
    openWorktree(kit, wt, 'run/r1');
    commitFile(wt, 'catalog.md', '# Catalog\nrun line\n', 'run edit');
    commitFile(kit, 'catalog.md', '# Catalog\nother line\n', 'other edit');
    const head = gitIn(kit, 'rev-parse', 'HEAD').stdout.trim();
    console.error = (m) => errors.push(String(m));
    assert.equal(closeWorktree(kit, wt, 'run/r1'), 1);
    console.error = original;
    assert.match(errors.join('\n'), /conflict[^\n]*catalog\.md/i);
    assert.ok(fs.existsSync(wt) && fs.lstatSync(path.join(wt, 'node_modules')).isSymbolicLink(), 'the worktree and its link stay');
    assert.notEqual(gitIn(kit, 'branch', '--list', 'run/r1').stdout.trim(), '', 'the branch stays');
    assert.equal(gitIn(kit, 'rev-parse', 'HEAD').stdout.trim(), head, 'the kit did not move');
    assert.ok(fs.existsSync(path.join(kit, 'node_modules', 'pkg', 'index.js')));
  } finally {
    console.error = original;
    gitIn(wt, 'rebase', '--abort');
    fs.rmSync(path.join(wt, 'node_modules'), { force: true, recursive: true });
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('closeWorktree refuses a worktree with uncommitted changes, and --keep merges but leaves the worktree', T, () => {
  const { dir, kit, wt } = worktreeKit();
  try {
    openWorktree(kit, wt, 'run/r1');
    fs.writeFileSync(path.join(wt, 'catalog.md'), '# changed\n');
    assert.equal(closeWorktree(kit, wt, 'run/r1'), 1, 'uncommitted work would be lost');
    assert.ok(fs.existsSync(wt));
    commitFile(wt, 'catalog.md', '# changed\n', 'run work');
    assert.equal(closeWorktree(kit, wt, 'run/r1', { keep: true }), 0);
    assert.equal(fs.readFileSync(path.join(kit, 'catalog.md'), 'utf8'), '# changed\n');
    assert.ok(fs.existsSync(wt) && !fs.existsSync(path.join(wt, 'node_modules')), 'kept, with the link removed');
    assert.ok(fs.existsSync(path.join(kit, 'node_modules', 'pkg', 'index.js')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the command line takes --worktree <branch> on open and close, and retro.md routes the worktree\'s open and close through it', T, () => {
  const { dir, kit, wt } = worktreeKit();
  const run = (...a) => spawnSync(process.execPath, [path.join(import.meta.dirname, 'kit-retro-clone.mjs'), ...a], { encoding: 'utf8', windowsHide: true });
  try {
    assert.equal(run('open', kit, wt, '--worktree', 'run/cli').status, 0);
    assert.equal(gitIn(wt, 'rev-parse', '--abbrev-ref', 'HEAD').stdout.trim(), 'run/cli');
    commitFile(wt, 'cli.md', 'x\n', 'cli work');
    assert.equal(run('close', kit, wt, '--worktree', 'run/cli').status, 0);
    assert.ok(fs.existsSync(path.join(kit, 'cli.md')) && !fs.existsSync(wt));
    const retro = fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'playbooks', 'e2e-kit', 'references', 'retro.md'), 'utf8');
    assert.match(retro, /kit-retro-clone\.mjs" open <kit> <worktree> --worktree run\/<run name>/);
    assert.match(retro, /kit-retro-clone\.mjs" close <kit> <worktree> --worktree run\/<run name>/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
