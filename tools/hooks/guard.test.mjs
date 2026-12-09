// Offline tests for tools/hooks/guard.mjs (plan 003 W5.1): mechanical enforcement of R-GIT-01, R-OPS-01 and force push.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { verdict } from './guard.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'guard.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-guard-')); made.push(d); return d; };

function mainAndWorktree() {
  const main = tmp();
  const g = (...a) => execFileSync('git', a, { cwd: main, stdio: ['ignore', 'pipe', 'pipe'] });
  g('init', '-q'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'x');
  const wt = path.join(tmp(), 'wt');
  g('worktree', 'add', '-q', '-b', 'fix/x', wt);
  return { main, wt };
}

test('blocks history and tree rewrites in a main checkout, with the allowed way named', T, () => {
  const { main } = mainAndWorktree();
  for (const cmd of ['git stash', 'git stash push -m x', 'git reset --hard HEAD~1', 'git checkout dev', 'git checkout -- a.ts', 'git restore a.ts', 'git commit --amend -m x', 'rtk git reset --soft HEAD~1', 'cd x && git checkout main']) {
    const v = verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: main });
    assert.equal(v.block, true, cmd);
    assert.match(v.reason, /R-GIT-01/, cmd);
    assert.match(v.reason, /worktree/, `${cmd}: names the allowed way`);
  }
});

test('allows the same commands in a linked worktree, and read-only git everywhere', T, () => {
  const { main, wt } = mainAndWorktree();
  for (const cmd of ['git checkout -b fix/y', 'git reset --soft HEAD~1', 'git restore a.ts']) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: wt }).block, false, cmd);
  assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: `git -C ${wt.replace(/\\/g, '/')} checkout -b z` }, cwd: main }).block, false, 'git -C into a worktree');
  for (const cmd of ['git status', 'git stash list', 'git log --oneline', 'git diff', 'git worktree add ../x -b fix/z origin/dev', 'git show HEAD:a.ts']) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: main }).block, false, cmd);
});

test('blocks force push and killing processes by image name anywhere; allows a PID stop', T, () => {
  const cwd = tmp();
  for (const [tool, cmd, rule] of [
    ['Bash', 'git push --force origin x', /force/], ['Bash', 'git push -f', /force/], ['PowerShell', 'git push --force-with-lease', /force/],
    ['Bash', 'taskkill /IM node.exe /F', /R-OPS-01/], ['PowerShell', 'Stop-Process -Name node', /R-OPS-01/], ['Bash', 'pkill node', /R-OPS-01/], ['Bash', 'killall node', /R-OPS-01/],
  ]) {
    const v = verdict({ tool_name: tool, tool_input: { command: cmd }, cwd });
    assert.equal(v.block, true, cmd); assert.match(v.reason, rule, cmd);
  }
  for (const cmd of ['taskkill /PID 1234 /F', 'Stop-Process -Id 1234', 'kill 1234', 'git push origin fix/x']) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd }).block, false, cmd);
});

test('ignores other tools; hook contract: exit 2 with the reason on stderr, exit 0 otherwise, fail open on bad input', T, () => {
  assert.equal(verdict({ tool_name: 'Read', tool_input: { file_path: 'x' }, cwd: tmp() }).block, false);
  const run = (input) => spawnSync(process.execPath, [SCRIPT], { input, encoding: 'utf8' });
  let r = run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'taskkill /IM node.exe /F' }, cwd: tmp() }));
  assert.equal(r.status, 2); assert.match(r.stderr, /R-OPS-01/);
  r = run(JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'ls' }, cwd: tmp() }));
  assert.equal(r.status, 0);
  assert.equal(run('not json').status, 0);
});

// Review round 1 (plan 003 R-REV-01): chains, cd, global options, quoted text, more kill and push forms.
test('judges every command of a chain, follows cd, and sees through git global options', T, () => {
  const { main, wt } = mainAndWorktree();
  const m = main.split(path.sep).join('/'); const w = wt.split(path.sep).join('/');
  for (const cmd of [
    `git -C "${w}" reset --hard && git checkout main`,
    `cd ${m} && git reset --hard`,
    `Set-Location "${m}"; git checkout -- .`,
    `git -c core.x=1 reset --hard`, 'git --no-pager checkout main', 'git --work-tree=. reset --hard', 'git.exe reset --hard',
    'git switch main', 'git clean -fdx',
    'cd $SOMEWHERE && git reset --hard',
  ]) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: cmd.startsWith('cd') || cmd.startsWith('Set') ? wt : main }).block, true, cmd);
  for (const cmd of [`cd ${w} && git reset --soft HEAD~1`, 'git clean -n', `git -C "${w}" switch -c fix/q`]) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: main }).block, false, cmd);
});

test('quoted text and search commands are not judged as commands', T, () => {
  const { main } = mainAndWorktree();
  for (const cmd of ['grep -rn "git checkout" docs/', 'git log -S "git reset"', 'rg "taskkill /IM" rules', 'echo "git push --force"']) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: main }).block, false, cmd);
});

test('blocks the other kill-by-name and force-push forms', T, () => {
  const cwd = tmp();
  for (const cmd of ['Get-Process node | Stop-Process', 'kill -Name node', 'taskkill /FI "IMAGENAME eq node.exe"', 'Stop-Process -Na node', 'git push origin +main', 'git push --mirror', 'git -C "a b" push --force']) {
    assert.equal(verdict({ tool_name: 'PowerShell', tool_input: { command: cmd }, cwd }).block, true, cmd);
  }
  assert.equal(verdict({ tool_name: 'PowerShell', tool_input: { command: 'Get-Process -Id 12 | Stop-Process' }, cwd }).block, false, 'a piped PID stop is allowed');
});

// Plan 078 slice 4 (decision 3, R-SAFE-01 yes): rebase in a shared tree, a forced worktree removal and a forced branch delete.
test('blocks rebase in a shared tree but allows it in a linked worktree', T, () => {
  const { main, wt } = mainAndWorktree();
  for (const cmd of ['git rebase origin/main', 'git rebase -i HEAD~2', 'git pull --rebase']) {
    const v = verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: main });
    assert.equal(v.block, true, cmd); assert.match(v.reason, /R-GIT-01/, cmd);
  }
  for (const cmd of ['git rebase origin/main', 'git rebase --exec "git commit --amend --no-edit --reset-author" origin/main']) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: wt }).block, false, cmd);
  assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git pull --ff-only' }, cwd: main }).block, false, 'a fast-forward pull is allowed');
});

test('blocks a forced worktree removal and a forced branch delete anywhere; allows the safe forms', T, () => {
  const { main, wt } = mainAndWorktree();
  for (const [cmd, rule] of [
    ['git worktree remove --force ../x', /worktree/], ['git worktree remove -f ../x', /worktree/], ['git worktree remove ../x --force', /worktree/],
    ['git branch -D fix/x', /branch/], ['git branch --delete --force fix/x', /branch/], ['git branch -df fix/x', /branch/], ['git branch -d -f fix/x', /branch/],
  ]) for (const cwd of [main, wt]) {
    const v = verdict({ tool_name: 'PowerShell', tool_input: { command: cmd }, cwd });
    assert.equal(v.block, true, cmd); assert.match(v.reason, rule, cmd);
  }
  for (const cmd of ['git worktree remove ../x', 'git worktree list', 'git worktree prune', 'git branch -d fix/x', 'git branch -a', 'git branch -f fix/y HEAD']) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: main }).block, false, cmd);
});

// Plan 078 review round 1: a pull that rebases through config, -c or the branch setting; forced rename, copy and move.
test('a pull in a shared tree is a rebase when -c or the repository config says so; --no-rebase, --ff-only and --rebase=no are not', T, () => {
  const { main } = mainAndWorktree();
  const v = (cmd) => verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: main }).block;
  assert.equal(v('git -c pull.rebase=true pull'), true);
  const cur = execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], { cwd: main, encoding: 'utf8' }).trim();
  assert.equal(v(`git -c branch.${cur}.rebase=merges pull origin ${cur}`), true, 'the current branch setting');
  assert.equal(v('git -c branch.not-this-one.rebase=true pull'), false, 'another branch setting is ignored, as in git');
  assert.equal(v('git -c pull.rebase pull'), true, 'a -c key with no value is true');
  assert.equal(v('git -c pull.rebasex=true pull'), false, 'only the rebase keys');
  assert.equal(v('git pull --rebase=no'), false);
  assert.equal(v('git pull'), false, 'no rebase configured');
  assert.equal(v('git -c pull.rebase=false -c pull.rebase=true pull'), true, 'the last -c wins');
  assert.equal(v('git pull --no-rebase --rebase'), true, 'the last flag wins');
  assert.equal(v('git pull --rebase --no-rebase'), false, 'the last flag wins');
  execFileSync('git', ['config', 'pull.rebase', 'true'], { cwd: main });
  assert.equal(v('git pull'), true, 'pull.rebase=true in the repository');
  execFileSync('git', ['config', 'pull.rebase', 'false'], { cwd: main });
  const b = execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], { cwd: main, encoding: 'utf8' }).trim();
  execFileSync('git', ['config', `branch.${b}.rebase`, 'true'], { cwd: main });
  assert.equal(v('git -c pull.rebase=false pull'), true, 'the branch setting outranks pull.rebase, as in git');
  execFileSync('git', ['config', '--unset', `branch.${b}.rebase`], { cwd: main });
  execFileSync('git', ['config', 'pull.rebase', 'true'], { cwd: main });
  for (const ok of ['git pull --no-rebase', 'git pull --ff-only', 'git pull --rebase=false']) assert.equal(v(ok), false, ok);
});

test('blocks a forced branch rename or copy and a forced worktree move anywhere', T, () => {
  const { wt } = mainAndWorktree();
  for (const cmd of ['git branch -M x y', 'git branch -C x y', 'git worktree move --force ../a ../b', 'git worktree move -f ../a ../b']) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: wt }).block, true, cmd);
  for (const cmd of ['git branch -m x y', 'git branch -c x y', 'git worktree move ../a ../b']) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: wt }).block, false, cmd);
});
