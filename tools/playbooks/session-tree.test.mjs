// Offline tests for tools/playbooks/session-tree.mjs (plan 065 W): reuse the session's worktree when it is the ticket's.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { sessionTree } from './session-tree.mjs';

const T = { timeout: 30000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-stree-')); made.push(d); return d; };
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }).toString().trim();

function repo() {
  const main = path.join(tmp(), 'main');
  fs.mkdirSync(main);
  git(main, 'init', '-q', '-b', 'dev');
  fs.writeFileSync(path.join(main, 'a.txt'), '1');
  git(main, 'add', '.'); git(main, 'commit', '-q', '-m', 'one');
  const wt = (name, branch) => { const p = path.join(path.dirname(main), name); git(main, 'worktree', 'add', '-q', '-b', branch, p, 'dev'); return p; };
  return { main, wt };
}

test('reuses a clean ticket tree with no commit of its own, by branch or folder name', T, () => {
  const { main, wt } = repo();
  for (const [name, branch] of [['feature-ABC-6365', 'feature-ABC-6365'], ['work-a', 'abc-6365'], ['ABC-6365', 'x']]) {
    const v = sessionTree({ main, key: 'ABC-6365', base: 'dev', cwd: wt(name, branch) });
    assert.equal(v.verdict, 'reuse', `${name} ${branch}: ${v.reason}`);
    assert.equal(v.own_commits, 0);
  }
});

test('reuses after the base moved on, as long as the tree has no commit of its own', T, () => {
  const { main, wt } = repo();
  const t = wt('feature-ABC-1', 'feature-ABC-1');
  fs.writeFileSync(path.join(main, 'a.txt'), '2'); git(main, 'commit', '-q', '-am', 'two');
  const v = sessionTree({ main, key: 'ABC-1', base: 'dev', cwd: t });
  assert.equal(v.verdict, 'reuse', v.reason);
  assert.equal(v.behind, 1);
});

test('reuses a tree cut from another remote branch: those commits are not its own, and off_base counts them', T, () => {
  const { main } = repo();
  git(main, 'switch', '-q', '-c', 'mainline');
  fs.writeFileSync(path.join(main, 'm.txt'), 'm'); git(main, 'add', '.'); git(main, 'commit', '-q', '-m', 'on main only');
  git(main, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  git(main, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
  git(main, 'switch', '-q', 'dev');
  const t = path.join(path.dirname(main), 'feature-ABC-10');
  git(main, 'worktree', 'add', '-q', '-b', 'feature-ABC-10', t, 'origin/main');
  const v = sessionTree({ main, key: 'ABC-10', base: 'dev', cwd: t });
  assert.equal(v.verdict, 'reuse', v.reason);
  assert.equal(v.own_commits, 0);
  assert.equal(v.off_base, 1);
});

test('commit form: a tree cut from the PR base after the PR branched is reused when --also names that base', T, () => {
  const { main, wt } = repo();
  const pr = path.join(path.dirname(main), 'pr13');
  git(main, 'worktree', 'add', '-q', '-b', 'fix/ABC-13-x', pr, 'dev');
  fs.writeFileSync(path.join(pr, 'a.txt'), 'pr'); git(pr, 'commit', '-q', '-am', 'pr work');
  const head = git(pr, 'rev-parse', 'HEAD');
  fs.writeFileSync(path.join(main, 'c.txt'), 'later'); git(main, 'add', '.'); git(main, 'commit', '-q', '-m', 'dev moved on');
  const t = wt('feature-ABC-13', 'feature-ABC-13');
  assert.equal(sessionTree({ main, key: 'ABC-13', base: head, cwd: t }).verdict, 'create', 'without --also the base\'s new commit looks like its own');
  const v = sessionTree({ main, key: 'ABC-13', base: head, also: 'dev', cwd: t });
  assert.equal(v.verdict, 'reuse', v.reason);
  assert.equal(v.own_commits, 0);
});

test('commit form: --base is the PR head; a tree behind it is reused, one with a commit past it is not', T, () => {
  const { main, wt } = repo();
  const t = wt('feature-ABC-12', 'feature-ABC-12');
  const pr = path.join(path.dirname(main), 'pr');
  git(main, 'worktree', 'add', '-q', '-b', 'fix/ABC-12-x', pr, 'dev');
  fs.writeFileSync(path.join(pr, 'a.txt'), 'pr'); git(pr, 'commit', '-q', '-am', 'pr work');
  const head = git(pr, 'rev-parse', 'HEAD');
  const v = sessionTree({ main, key: 'ABC-12', base: head, cwd: t });
  assert.equal(v.verdict, 'reuse', v.reason);
  assert.match(v.reason, new RegExp(`moves it to ${head.slice(0, 12)}`));
  fs.writeFileSync(path.join(t, 'b.txt'), 'local'); git(t, 'add', '.'); git(t, 'commit', '-q', '-m', 'unpushed');
  assert.equal(sessionTree({ main, key: 'ABC-12', base: head, cwd: t }).verdict, 'create', 'a commit of its own is the owner\'s work');
});

test('creates when the ticket branch holds pushed work of its own (an earlier attempt or an open PR)', T, () => {
  const { main, wt } = repo();
  const t = wt('feature-ABC-11', 'feature-ABC-11');
  fs.writeFileSync(path.join(t, 'a.txt'), 'work'); git(t, 'commit', '-q', '-am', 'work');
  git(main, 'update-ref', 'refs/remotes/origin/feature-ABC-11', git(t, 'rev-parse', 'HEAD'));
  const v = sessionTree({ main, key: 'ABC-11', base: 'dev', cwd: t });
  assert.equal(v.verdict, 'create', v.reason);
  assert.equal(v.own_commits, 1);
});

test('creates when the key does not match, naming a mismatched key', T, () => {
  const { main, wt } = repo();
  const v = sessionTree({ main, key: 'ABC-6187', base: 'dev', cwd: wt('feature-ABC-6178', 'feature-ABC-6178') });
  assert.equal(v.verdict, 'create');
  assert.match(v.reason, /ABC-6178/);
  assert.equal(sessionTree({ main, key: 'ABC-61', base: 'dev', cwd: wt('feature-ABC-612', 'feature-ABC-612') }).verdict, 'create', 'a key is a whole token, not a prefix');
  assert.match(sessionTree({ main, key: 'ABC-9', base: 'dev', cwd: wt('scratch', 'scratch') }).reason, /no ticket key/);
});

test('creates for a dirty tree, a tree with its own commit, the main checkout, another repository or no tree', T, () => {
  const { main, wt } = repo();
  const dirty = wt('ABC-2', 'ABC-2');
  fs.writeFileSync(path.join(dirty, 'b.txt'), 'x');
  assert.match(sessionTree({ main, key: 'ABC-2', base: 'dev', cwd: dirty }).reason, /uncommitted/);
  const ahead = wt('ABC-3', 'ABC-3');
  fs.writeFileSync(path.join(ahead, 'a.txt'), 'mine'); git(ahead, 'commit', '-q', '-am', 'mine');
  assert.match(sessionTree({ main, key: 'ABC-3', base: 'dev', cwd: ahead }).reason, /1 commit/);
  assert.match(sessionTree({ main, key: 'ABC-4', base: 'dev', cwd: main }).reason, /main checkout/);
  const other = repo();
  assert.match(sessionTree({ main, key: 'ABC-5', base: 'dev', cwd: other.wt('ABC-5', 'ABC-5') }).reason, /another repository/);
  assert.match(sessionTree({ main, key: 'ABC-6', base: 'dev', cwd: tmp() }).reason, /not a git/);
  assert.match(sessionTree({ main, key: 'ABC-7', base: 'nope', cwd: wt('ABC-7', 'ABC-7') }).reason, /base/);
});

test('the CLI prints the verdict as JSON and exits 0', T, () => {
  const { main, wt } = repo();
  const t = wt('ABC-8', 'ABC-8');
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'session-tree.mjs'), '--main', main, '--key', 'ABC-8', '--base', 'dev', '--cwd', t], { encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).verdict, 'reuse');
});
