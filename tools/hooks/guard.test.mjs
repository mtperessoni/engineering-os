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

// Plan 103 S6 (owner's R-SAFE-01 yes, 2026-12-17): a $VAR directory is resolved from the hook environment or a same-command
// assignment and judged like a literal path; one that cannot be resolved stays blocked.
function withEnv(vars, fn) {
  const old = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  for (const [k, v] of Object.entries(vars)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  try { fn(); } finally { for (const [k, v] of Object.entries(old)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
}

test('a $VAR directory is resolved from the environment and judged like a literal path; unresolved stays blocked', T, () => {
  const { main, wt } = mainAndWorktree();
  const m = main.split(path.sep).join('/'); const w = wt.split(path.sep).join('/');
  const v = (cmd, cwd = main) => verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd }).block;
  withEnv({ EOS_T_TREE: w }, () => {
    for (const cmd of ['git -C "$EOS_T_TREE" reset --hard', 'git -C ${EOS_T_TREE} checkout -b z', 'git -C $EOS_T_TREE restore a.ts', 'cd "$EOS_T_TREE" && git stash']) assert.equal(v(cmd), false, cmd);
    fs.mkdirSync(path.join(wt, 'sub'));
    assert.equal(v('git -C "$EOS_T_TREE/sub" reset --hard'), false, 'a path below the variable');
  });
  withEnv({ EOS_T_TREE: undefined }, () => {
    for (const cmd of ['git -C "$EOS_T_TREE" reset --hard', 'git -C ${EOS_T_TREE} reset --hard', 'cd "$EOS_T_TREE" && git reset --hard']) assert.equal(v(cmd), true, `${cmd}: unset stays blocked`);
  });
  withEnv({ EOS_T_TREE: m }, () => assert.equal(v('git -C "$EOS_T_TREE" reset --hard', wt), true, 'a variable that points at the shared tree'));
  assert.equal(v(`git -C ${m} reset --hard`, wt), true, 'a literal shared-tree path');
  withEnv({ EOS_T_TREE: undefined }, () => {
    assert.equal(v(`TREE=${w}; git -C "$TREE" reset --hard`), false, 'a same-command assignment');
    assert.equal(v(`export TREE="${w}" && cd $TREE && git reset --hard`), false, 'export and cd');
    assert.equal(v(`TREE=${m}; git -C "$TREE" reset --hard`, wt), true, 'an assignment to the shared tree');
    assert.equal(v('TREE=$(pwd); git -C "$TREE" reset --hard', wt), true, 'an assignment from a command substitution');
    assert.equal(v('git -C "${TREE:-x}" reset --hard', wt), true, 'a parameter expansion with a default');
  });
  withEnv({ EOS_T_TREE: w }, () => assert.equal(v('EOS_T_TREE=$(pwd); git -C "$EOS_T_TREE" reset --hard'), true, 'an unresolved assignment hides the environment value'));
});

// Plan 103 S6 review (High): a variable resolves only when its one assignment surely runs at the top level with a literal value,
// or it is untouched in the command and comes from the hook environment. Everything else stays blocked as before S6.
test('S6 review: a variable the shell may not set, or may change, stays unresolved (each bypass is blocked)', T, () => {
  const { main, wt } = mainAndWorktree();
  const m = main.split(path.sep).join('/'); const w = wt.split(path.sep).join('/');
  const v = (cmd, tool = 'Bash', cwd = main) => verdict({ tool_name: tool, tool_input: { command: cmd }, cwd }).block;
  withEnv({ W: undefined, X: undefined, EOS_T_TREE: undefined }, () => {
    for (const [name, cmd] of [
      ['conditional assignment after &&', `false && W=${w}; git -C "$W" reset --hard`],
      ['assignment piped away', `W=${w} | git -C "$W" reset --hard`],
      ['unset after assignment', `W=${w}; unset W; git -C "$W" reset --hard`],
      ['read after assignment', `W=${w}; read W < f; git -C "$W" reset --hard`],
      ['+= after assignment', `W=${w}; W+=/../engineering-os; git -C "$W" reset --hard`],
      ['for loop variable', 'for W in a b; do git -C "$W" reset; done'],
      ['conditional assignment then cd', `false && W=${w}; cd "$W"; git reset --hard`],
      ['assignment after ||', `false || W=${w}; git -C "$W" reset --hard`],
      ['second assignment', `W=${w}; W=${m}; git -C "$W" reset --hard`],
      ['declare', `declare W=${w}; git -C "$W" reset --hard`],
      ['assignment in a subshell', `(W=${w}; true); git -C "$W" reset --hard`],
      ['assignment in an if block', `if false; then\n W=${w}\nfi\ngit -C "$W" reset --hard`],
      ['assignment in a function', `f() { W=${w}; }; git -C "$W" reset --hard`],
      ['empty value', `W=; git -C "$W" reset --hard`],
      ['parameter expansion assigning', `git -C "\${W:=${w}}" reset --hard`],
    ]) assert.equal(v(cmd), true, name);
    // review round 2: text the shell never runs (a comment, an escaped ;, a heredoc body) is no assignment
    const r = path.relative(main, wt).split(path.sep).join('/');
    for (const [name, cmd] of [
      ['assignment inside a comment', `# note; W=${r}\ncd ./$W && git reset --hard`],
      ['assignment after an escaped ;', `echo a \\; W=${r}; git -C ./$W reset --hard`],
      ['assignment in a heredoc body', `cat >/dev/null <<EOF\nW=${r}\nEOF\ncd ./$W; git reset --hard`],
      ['assignment after a trailing comment', `echo x # ; W=${r}\ngit -C ./$W reset --hard`],
    ]) assert.equal(v(cmd), true, name);
  });
  withEnv({ W: w, X: w }, () => {
    for (const [name, cmd] of [
      ['environment value unset in the command', 'unset W; git -C "$W" reset --hard'],
      ['environment value read over', 'read W < f; git -C "$W" reset --hard'],
      ['environment value changed by +=', `W+=/../x; git -C "$W" reset --hard`],
      ['environment value looped over', 'for W in a; do git -C "$W" reset; done'],
      ['environment value re-assigned later', `git -C "$W" reset --hard; W=${w}`],
      ['environment value reassigned in a subshell', `(W=${m}; git -C "$W" reset --hard)`],
      ['environment value hidden behind a conditional assignment', `false && W=${m}; git -C "$W" reset --hard`],
    ]) assert.equal(v(cmd), true, name);
    assert.equal(v('git -C "$W" reset --hard'), false, 'an untouched environment variable still resolves');
  });
  // PowerShell: only $env:NAME resolves, from the hook environment; a bare $X never does, even with a same-named env var.
  withEnv({ X: w, EOS_T_TREE: w }, () => {
    const ps = (cmd) => v(cmd, 'PowerShell');
    assert.equal(ps(`$X = '${m}'; git -C $X reset --hard`), true, 'a bare variable is not resolved from the environment');
    assert.equal(ps('git -C $X reset --hard'), true, 'a bare variable stays unresolved');
    assert.equal(ps('git -C $env:EOS_T_TREE reset --hard'), false, '$env:NAME resolves from the environment');
    assert.equal(ps('Set-Location ${env:EOS_T_TREE}; git reset --hard'), false, 'braced $env form');
    assert.equal(ps(`$env:EOS_T_TREE = '${m}'; git -C $env:EOS_T_TREE reset --hard`), true, '$env:NAME assigned in the command');
    assert.equal(ps(`$env:EOS_T_TREE += '/../x'; git -C $env:EOS_T_TREE reset --hard`), true, '$env:NAME appended in the command');
    assert.equal(ps(`Remove-Item Env:EOS_T_TREE; git -C $env:EOS_T_TREE reset --hard`), true, '$env:NAME removed in the command');
  });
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

// Owner's R-SAFE-01 yes (2026-12-16): a force push to a repository listed in the forcePushAllow file passes; every
// other force push, a look-alike name, --mirror and an unresolvable destination keep the block.
function allowRepo(list) {
  const cwd = tmp();
  const g = (...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  g('init', '-q', '-b', 'main'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'x');
  g('remote', 'add', 'origin', 'https://github.com/example-owner/profile.git');
  g('remote', 'add', 'ssh', 'git@github.com:Example-Owner/profile.git');
  g('remote', 'add', 'fork', 'https://github.com/example-owner/profile-fork.git');
  g('remote', 'add', 'other', 'https://github.com/example-owner/other.git');
  g('remote', 'add', 'both', 'https://github.com/example-owner/profile.git');
  g('remote', 'set-url', '--add', '--push', 'both', 'https://github.com/example-owner/profile.git');
  g('remote', 'set-url', '--add', '--push', 'both', 'https://github.com/example-owner/other.git');
  const file = path.join(tmp(), 'guard-force-push.json');
  if (list) fs.writeFileSync(file, JSON.stringify({ forcePushAllow: list }));
  return { cwd, file, g };
}
function withConfig(file, fn) {
  const before = process.env.EOS_GUARD_CONFIG;
  process.env.EOS_GUARD_CONFIG = file;
  try { fn(); } finally { if (before === undefined) delete process.env.EOS_GUARD_CONFIG; else process.env.EOS_GUARD_CONFIG = before; }
}

test('allows a force push to a repository in forcePushAllow, by remote name or URL', T, () => {
  const { cwd, file } = allowRepo(['github.com/example-owner/profile']);
  withConfig(file, () => {
    for (const [tool, cmd] of [
      ['Bash', 'git push --force origin main'], ['Bash', 'git push -f origin main'], ['PowerShell', 'git push --force-with-lease origin main'],
      ['Bash', 'git push --force-with-lease=main:abc origin main'], ['Bash', 'git push origin +main'], ['Bash', 'git push --force'],
      ['Bash', 'git push --force ssh main'], ['Bash', 'git push --force https://github.com/example-owner/profile.git main'],
      ['Bash', 'git push --force git@github.com:example-owner/profile main'], ['Bash', 'git push -u --force origin HEAD:main'],
    ]) assert.equal(verdict({ tool_name: tool, tool_input: { command: cmd }, cwd }).block, false, cmd);
  });
});

test('keeps the block for any other repository, a look-alike name, --mirror and an unresolvable destination', T, () => {
  const { cwd, file, g } = allowRepo(['github.com/example-owner/profile']);
  withConfig(file, () => {
    for (const cmd of [
      'git push --force other main', 'git push --force fork main', 'git push origin +main --repo=fork',
      'git push --force https://github.com/example-owner/profile-fork.git main', 'git push --force https://github.com/example-owner/profile/extra main',
      'git push --force https://gitlab.com/example-owner/profile.git main', 'git push --force both main', 'git push --mirror origin',
      'git push --force nosuchremote main', 'git push --force $REMOTE main', 'git -c remote.origin.pushurl=https://github.com/x/y push --force origin main',
      'git --git-dir=../elsewhere/.git push --force origin main', 'cd $HOME && git push --force origin main',
    ]) {
      const v = verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd });
      assert.equal(v.block, true, cmd);
      assert.match(v.reason, /force push/, cmd);
    }
    g('config', 'branch.main.remote', 'fork');
    assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git push --force' }, cwd }).block, true, 'default remote is the fork');
    g('config', 'url.https://github.com/example-owner/other.git.pushInsteadOf', 'https://github.com/example-owner/profile.git');
    assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git push --force origin main' }, cwd }).block, true, 'pushInsteadOf redirects origin');
    assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git push --force https://github.com/example-owner/profile.git main' }, cwd }).block, true, 'pushInsteadOf on a URL');
  });
});

test('blocks every force push when the forcePushAllow file is missing or holds nothing usable', T, () => {
  const { cwd, file } = allowRepo(null);
  withConfig(file, () => assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git push --force origin main' }, cwd }).block, true));
  fs.writeFileSync(file, '{ not json');
  withConfig(file, () => assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git push --force origin main' }, cwd }).block, true));
  fs.writeFileSync(file, JSON.stringify({ forcePushAllow: 'github.com/example-owner/profile' }));
  withConfig(file, () => assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git push --force origin main' }, cwd }).block, true));
});

// Review round 1: a token the guard would misread as the destination, or an earlier segment that changes it, keeps the block.
test('keeps the block when an option, a comment, an earlier segment or a transport could send the push elsewhere', T, () => {
  const { cwd, file, g } = allowRepo(['github.com/example-owner/profile']);
  const url = 'https://github.com/example-owner/profile';
  withConfig(file, () => {
    for (const cmd of [
      `git push --force --rep ${url} other main`, `git push --force --push-opt ${url} other main`, `git push --force --exe ${url} other main`,
      `git push -fo ${url} other main`, `git push --force --repo=${url}`, 'git push --force --mirr origin', 'git push --force --all origin',
      'git remote set-url --push origin https://github.com/other/victim.git && git push --force origin main',
      'export GIT_CONFIG_COUNT=1; git push --force origin main', `cd ${cwd.replace(/\\/g, '/')} && git push --force origin main`,
      'git push --force origin main # x', 'git push --force $(echo origin) main', `git push --force ftp://github.com/example-owner/profile main`,
      `git push --force file://github.com/example-owner/profile main`,
      'git --config-env=remote.origin.pushurl=PWD push -f origin main', 'git --config-env=remote.origin.mirror=SHLVL push -f origin',
      'git push --force origin @a', 'git -C ~/x push --force origin main', 'git --exec-path=. push -f origin main', 'git --bare push -f origin main', 'git --git-dir=.git push -f origin main',
    ]) assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd }).block, true, cmd);
    g('config', 'remote.origin.mirror', 'true');
    assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git push --force origin' }, cwd }).block, true, 'origin set as a mirror');
    g('config', '--unset', 'remote.origin.mirror');
    assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git --no-pager push --force origin main' }, cwd }).block, false, '--no-pager changes nothing');
    const elsewhere = tmp(); // a cd the shell may skip (&&, ||, a pipe) must not move the guard into the listed repository
    assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: `false && cd ${cwd.replace(/\\/g, '/')}; git push --force origin main` }, cwd: elsewhere }).block, true, 'skipped cd');
    assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: 'git push --force #git@github.com:example-owner/profile' }, cwd: tmp() }).block, true, 'comment as destination');
    assert.equal(verdict({ tool_name: 'Bash', tool_input: { command: `git -C ${cwd.replace(/\\/g, '/')} push --force origin main` }, cwd: tmp() }).block, false, 'git -C into the listed repository');
  });
});

test('cd ~/<dir> resolves from the home folder and is judged like a literal path; ~user and a ~ inside a path stay blocked', T, () => {
  const { main, wt } = mainAndWorktree();
  const v = (cmd) => verdict({ tool_name: 'Bash', tool_input: { command: cmd }, cwd: main }).block;
  const key = process.platform === 'win32' ? 'USERPROFILE' : 'HOME';
  withEnv({ [key]: path.dirname(wt) }, () => {
    assert.equal(v('cd ~/wt && git reset --hard'), false, 'a linked worktree reached through ~/ is free');
    assert.equal(v(`cd ~/${path.relative(path.dirname(wt), main).split(path.sep).join('/')} && git reset --hard`), true, 'the main checkout through ~/ stays blocked');
    assert.equal(v('cd ~ && git reset --hard'), true, 'the home folder is no worktree');
    assert.equal(v('cd ~other/wt && git reset --hard'), true, '~user stays unresolved');
  });
});
