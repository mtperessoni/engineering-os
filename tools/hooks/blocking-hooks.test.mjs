// Plan 070 slice 8: each hook that can block, fed the harness's real PreToolUse input (the full JSON object on stdin,
// with the fields the harness adds) through a child process, must exit 2 with the reason on stderr. The git hooks and
// the term check have their own tests (hooks.test.mjs, tools/vault/lc23.test.mjs); the list is in
// docs/architecture/security-rule-of-two.md §2. Offline. A run inside a headless Claude session is the one thing
// these tests cannot show; the command for it is in that section.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const T = { timeout: 30000 };
const GUARD = path.join(import.meta.dirname, 'guard.mjs');
const ACCOUNT = path.join(import.meta.dirname, 'account-guard.mjs');
const TERMS = path.join(import.meta.dirname, 'term-check.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-block-')); made.push(d); return d; };

/** The input object the harness sends a PreToolUse hook: the tool's own fields plus the session fields. */
const pre = (tool_name, tool_input, cwd) => JSON.stringify({
  session_id: 'sess-1', transcript_path: path.join(cwd, 'transcript.jsonl'), cwd, permission_mode: 'default',
  hook_event_name: 'PreToolUse', tool_name, tool_input, tool_use_id: 'toolu_01',
});
const runGuard = (input) => spawnSync(process.execPath, [GUARD], { input, encoding: 'utf8', windowsHide: true });

function checkout(remote, email) {
  const d = tmp();
  const g = (...a) => execFileSync('git', a, { cwd: d, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  g('init', '-q'); g('config', 'user.name', 't'); g('config', 'core.hooksPath', 'none');
  if (email) g('config', 'user.email', email);
  if (remote) g('remote', 'add', 'origin', remote);
  return d;
}

test('guard.mjs: a force push, a tree rewrite in a shared checkout and a kill by image name each exit 2, in Bash and PowerShell', T, () => {
  const shared = checkout();
  for (const [tool, command, reason] of [
    ['Bash', 'git push --force origin main', /force push/],
    ['PowerShell', 'git push origin +main', /force push/],
    ['Bash', 'git reset --hard HEAD~1', /R-GIT-01/],
    ['Bash', 'git stash', /R-GIT-01/],
    ['PowerShell', 'git checkout -- .', /R-GIT-01/],
    ['Bash', 'git commit --amend -m x', /R-GIT-01/],
    ['PowerShell', 'Stop-Process -Name node -Force', /R-OPS-01/],
    ['Bash', 'taskkill /IM node.exe /F', /R-OPS-01/],
    ['Bash', 'pkill -f node', /R-OPS-01/],
  ]) {
    const r = runGuard(pre(tool, { command, description: 'x' }, shared));
    assert.equal(r.status, 2, `${command}: ${r.stderr}`);
    assert.match(r.stderr, reason, command);
  }
  for (const [tool, command] of [['Bash', 'git status'], ['Bash', 'git push origin fix/x'], ['PowerShell', 'Stop-Process -Id 4242']]) {
    assert.equal(runGuard(pre(tool, { command }, shared)).status, 0, `${command} must pass`);
  }
  assert.equal(runGuard(pre('Read', { file_path: 'x' }, shared)).status, 0, 'a tool the guard does not judge');
});

test('account-guard.mjs: a commit under another context identity, a forbidden address written to a file or posted, and a foreign connector each exit 2', T, () => {
  const dir = tmp();
  const cfg = path.join(dir, 'cfg'); fs.mkdirSync(cfg);
  fs.writeFileSync(path.join(cfg, '.claude.json'), JSON.stringify({ oauthAccount: { emailAddress: 'me@home.example' } }));
  const mapFile = path.join(dir, 'map.json');
  fs.writeFileSync(mapFile, JSON.stringify({
    contexts: {
      acme: { remotes: ['bitbucket.example/acme/'], paths: [], gitEmail: 'me@acme.example', claudeAccount: 'me@acme.example', mcpServers: ['tracker-acme'] },
      home: { remotes: ['github.example/me/'], paths: [], gitEmail: 'me@home.example', claudeAccount: 'me@home.example', mcpServers: [] },
    },
    forbiddenEverywhere: ['me@secret-corp.example'], claudeAccountMode: 'warn',
  }));
  const run = (tool, input, cwd) => spawnSync(process.execPath, [ACCOUNT], { input: pre(tool, input, cwd), encoding: 'utf8', windowsHide: true, env: { ...process.env, EOS_ACCOUNT_MAP: mapFile, CLAUDE_CONFIG_DIR: cfg } });
  const wrong = checkout('https://bitbucket.example/acme/app.git', 'me@home.example');
  const right = checkout('https://bitbucket.example/acme/app.git', 'me@acme.example');
  for (const [tool, input, cwd, why] of [
    ['Bash', { command: 'git commit -m "x"' }, wrong, 'the identity of another context'],
    ['Write', { file_path: path.join(right, 'notes.md'), content: 'contact me@secret-corp.example' }, right, 'a forbidden address in a written file'],
    ['Bash', { command: 'gh pr comment 1 --body "from me@secret-corp.example"' }, right, 'a forbidden address in an outward command'],
    ['mcp__claude_ai_Atlassian__getIssue', {}, right, 'a connector acting as the login of another context'],
  ]) {
    const r = run(tool, input, cwd);
    assert.equal(r.status, 2, `${why}: ${r.stderr}`);
    assert.ok(r.stderr.length > 0, `${why}: the reason is on stderr`);
  }
  assert.equal(run('Bash', { command: 'git commit -m "x"' }, right).status, 0, 'the right identity passes');
});

test('term-check.mjs: a staged registered value exits 1 and a missing term list exits 2, without printing the value', T, () => {
  const vault = tmp();
  fs.mkdirSync(path.join(vault, 'projects', 'a'), { recursive: true });
  fs.writeFileSync(path.join(vault, 'projects', 'a', 'project.yaml'),
    'id: a\nname: "Fixture"\nsensitivity: confidential\nconfidential_terms: [zorblat]\nremote: local-only\nrelated: []\nbindings:\n  tracker: { kind: jira, key: ZRB }\noverrides: {}\n');
  execFileSync(process.execPath, [path.join(import.meta.dirname, '..', 'terms-derive.mjs'), '--vault', vault], { windowsHide: true });
  const repo = checkout();
  fs.writeFileSync(path.join(repo, 'notes.md'), 'the Zorblat rollout\n');
  execFileSync('git', ['add', 'notes.md'], { cwd: repo, windowsHide: true });
  const hit = spawnSync(process.execPath, [TERMS, '--repo', repo, '--vault', vault], { encoding: 'utf8', windowsHide: true });
  assert.equal(hit.status, 1, hit.stderr);
  assert.ok(!/zorblat/i.test(hit.stderr), 'the value is not printed');
  const none = spawnSync(process.execPath, [TERMS, '--repo', repo, '--vault', tmp()], { encoding: 'utf8', windowsHide: true });
  assert.equal(none.status, 2, 'no term list: fails closed');
});
