// Offline tests for tools/hooks/account-guard.mjs (R-ACCT-01): each work context uses only its own accounts.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { contextOf, verdict } from './account-guard.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'account-guard.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-acct-')); made.push(d); return d; };

const FORBIDDEN = 'me@secret-corp.example';
const MAP = {
  contexts: {
    acme: { remotes: ['bitbucket.example/acme/'], paths: [], gitEmail: 'me@acme.example', claudeAccount: 'me@acme.example', mcpServers: ['tracker-acme'] },
    globex: { remotes: ['github.example/globex/'], paths: [], gitEmail: 'me@users.noreply.example', claudeAccount: 'me@secret-corp.example', mcpServers: ['metrics-globex'] },
    home: { remotes: ['github.example/me/'], paths: [], gitEmail: 'me@home.example', claudeAccount: 'me@home.example', mcpServers: [] },
  },
  forbiddenEverywhere: [FORBIDDEN],
  claudeAccountMode: 'warn',
};

function repo(remote, email) {
  const d = tmp();
  const g = (...a) => execFileSync('git', a, { cwd: d, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  g('init', '-q');
  g('config', 'user.name', 't');
  g('config', 'core.hooksPath', 'none');
  if (email) g('config', 'user.email', email);
  if (remote) g('remote', 'add', 'origin', remote);
  return { dir: d, g };
}
const bash = (command, cwd) => ({ tool_name: 'Bash', tool_input: { command }, cwd });
const ctx = (over = {}) => ({ map: MAP, account: 'me@acme.example', mapFile: '/none/map.json', ...over });

test('resolves the context from any remote, ignoring a username in the URL, then from paths', T, () => {
  assert.equal(contextOf(repo('https://user@bitbucket.example/acme/app.git').dir, MAP), 'acme');
  assert.equal(contextOf(repo('https://github.example/globex/app').dir, MAP), 'globex');
  assert.equal(contextOf(repo('https://github.example/other/app').dir, MAP), null);
  const d = tmp();
  const withPath = { ...MAP, contexts: { ...MAP.contexts, home: { ...MAP.contexts.home, paths: [d.split(path.sep).join('/').toUpperCase() + '/'] } } };
  assert.equal(contextOf(path.join(d, 'sub'), withPath), 'home', 'path prefix, case-insensitive, for a directory without a remote');
});

test('a commit under another context identity is blocked, naming the identity expected, not the address forbidden', T, () => {
  const { dir } = repo('https://bitbucket.example/acme/app.git', 'me@home.example');
  const v = verdict(bash('git commit -m x', dir), ctx());
  assert.equal(v.block, true);
  assert.match(v.reason, /R-ACCT-01/);
  assert.match(v.reason, /me@acme\.example/);
  assert.doesNotMatch(v.reason, /secret-corp/);
});

test('a commit under the context identity is allowed, through wrappers and -C too', T, () => {
  const { dir } = repo('https://bitbucket.example/acme/app.git', 'me@acme.example');
  const posix = dir.split(path.sep).join('/');
  fs.writeFileSync(path.join(dir, 'm.txt'), 'clean\n');
  for (const cmd of ['git commit -F m.txt', 'rtk git commit -m x', `git -C "${posix}" commit -m x`, `cd "${posix}" && git commit -m x`]) {
    assert.equal(verdict(bash(cmd, cmd.includes(posix) ? tmp() : dir), ctx()).block, false, cmd);
  }
});

test('an identity override on the command line cannot go around the check', T, () => {
  const { dir } = repo('https://bitbucket.example/acme/app.git', 'me@acme.example');
  for (const cmd of [
    'git -c user.email=me@home.example commit -m x',
    'git commit --author="Me <me@home.example>" -m x',
    'GIT_AUTHOR_EMAIL=me@home.example git commit -m x',
    'GIT_COMMITTER_EMAIL=me@home.example git commit -m x',
  ]) assert.equal(verdict(bash(cmd, dir), ctx()).block, true, cmd);
  assert.equal(verdict(bash('git -c user.email=me@acme.example commit -m x', dir), ctx()).block, false);
});

test('a forbidden address in a commit message, its message file or the staged diff is blocked', T, () => {
  const { dir, g } = repo('https://github.example/globex/app.git', 'me@users.noreply.example');
  const account = 'me@secret-corp.example';
  assert.equal(verdict(bash(`git commit -m "from ${FORBIDDEN}"`, dir), ctx({ account })).block, true, '-m');
  fs.writeFileSync(path.join(dir, 'msg.txt'), `signed ${FORBIDDEN.toUpperCase()}\n`);
  assert.equal(verdict(bash('git commit -F msg.txt', dir), ctx({ account })).block, true, '-F');
  fs.writeFileSync(path.join(dir, 'msg.txt'), 'clean\n');
  assert.equal(verdict(bash('git commit -F msg.txt', dir), ctx({ account })).block, false, 'clean message');
  fs.writeFileSync(path.join(dir, 'a.md'), `contact ${FORBIDDEN}\n`);
  g('add', 'a.md');
  const v = verdict(bash('git commit -m x', dir), ctx({ account }));
  assert.equal(v.block, true, 'staged');
  assert.doesNotMatch(v.reason, /secret-corp/, 'the reason never repeats the address');
});

test('commit -a also judges tracked changes that are not staged yet', T, () => {
  const { dir, g } = repo('https://github.example/globex/app.git', 'me@users.noreply.example');
  const account = 'me@secret-corp.example';
  fs.writeFileSync(path.join(dir, 'a.md'), 'clean\n');
  g('add', 'a.md'); g('commit', '-q', '-m', 'base');
  fs.writeFileSync(path.join(dir, 'a.md'), `contact ${FORBIDDEN}\n`);
  assert.equal(verdict(bash('git commit -am x', dir), ctx({ account })).block, true);
  assert.equal(verdict(bash('git commit -m x', dir), ctx({ account })).block, false, 'not staged and no -a: it would not go in');
});

test('a push is blocked when an unpushed commit carries another context identity or a forbidden address', T, () => {
  const origin = tmp();
  execFileSync('git', ['init', '-q', '--bare', origin], { windowsHide: true });
  const { dir, g } = repo('https://bitbucket.example/acme/app.git', 'me@acme.example');
  g('remote', 'add', 'local', origin);
  g('commit', '-q', '--allow-empty', '-m', 'base'); g('branch', '-M', 'main'); g('push', '-q', 'local', 'main');
  assert.equal(verdict(bash('git push origin main', dir), ctx()).block, false, 'nothing outgoing');
  g('commit', '-q', '--allow-empty', '-m', 'mine');
  assert.equal(verdict(bash('git push origin main', dir), ctx()).block, false, 'own identity outgoing');
  g('-c', 'user.email=colleague@acme.example', 'commit', '-q', '--allow-empty', '-m', 'theirs');
  assert.equal(verdict(bash('git push origin main', dir), ctx()).block, false, 'a colleague in the same context is fine');
  g('-c', 'user.email=me@home.example', 'commit', '-q', '--allow-empty', '-m', 'wrong');
  const v = verdict(bash('git push origin main', dir), ctx());
  assert.equal(v.block, true);
  assert.match(v.reason, /R-ACCT-01/);
  assert.match(v.reason, /reset-author/, 'names the way out');
});

test('a push is blocked when an unpushed diff adds a forbidden address', T, () => {
  const origin = tmp();
  execFileSync('git', ['init', '-q', '--bare', origin], { windowsHide: true });
  const { dir, g } = repo('https://bitbucket.example/acme/app.git', 'me@acme.example');
  g('remote', 'add', 'local', origin);
  g('commit', '-q', '--allow-empty', '-m', 'base'); g('branch', '-M', 'main'); g('push', '-q', 'local', 'main');
  fs.writeFileSync(path.join(dir, 'a.md'), `contact ${FORBIDDEN}\n`);
  g('add', 'a.md'); g('commit', '-q', '-m', 'adds it');
  assert.equal(verdict(bash('git push origin main', dir), ctx()).block, true);
});

test('an MCP server is usable only from its own context, reads included; unmapped servers are left alone', T, () => {
  const acme = repo('https://bitbucket.example/acme/app.git').dir;
  const home = repo('https://github.example/me/app.git').dir;
  const unknown = repo('https://github.example/other/app.git').dir;
  const call = (tool, cwd, tool_input = {}) => ({ tool_name: tool, tool_input, cwd });
  assert.equal(verdict(call('mcp__tracker-acme__getIssue', acme), ctx()).block, false);
  for (const cwd of [home, unknown]) {
    const v = verdict(call('mcp__tracker-acme__getIssue', cwd), ctx());
    assert.equal(v.block, true); assert.match(v.reason, /R-ACCT-01/);
  }
  assert.equal(verdict(call('mcp__metrics-globex__query', acme), ctx()).block, true);
  assert.equal(verdict(call('mcp__browser__click', unknown), ctx()).block, false);
});

test('a forbidden address sent to any MCP tool, Write, Edit or an outward shell command is blocked', T, () => {
  const cwd = repo('https://github.example/me/app.git').dir;
  for (const input of [
    { tool_name: 'mcp__browser__type', tool_input: { text: `hi ${FORBIDDEN}` }, cwd },
    { tool_name: 'Write', tool_input: { file_path: path.join(cwd, 'a.md'), content: `x ${FORBIDDEN}` }, cwd },
    { tool_name: 'Edit', tool_input: { file_path: path.join(cwd, 'a.md'), old_string: 'x', new_string: FORBIDDEN.toUpperCase() }, cwd },
    { tool_name: 'NotebookEdit', tool_input: { notebook_path: 'n.ipynb', new_source: FORBIDDEN }, cwd },
    bash(`gh pr comment 1 --body "${FORBIDDEN}"`, cwd),
    bash(`curl -d "${FORBIDDEN}" https://api.example`, cwd),
    { tool_name: 'PowerShell', tool_input: { command: `Invoke-RestMethod -Body "${FORBIDDEN}" -Uri https://api.example` }, cwd },
  ]) assert.equal(verdict(input, ctx()).block, true, input.tool_name);
});

test('reading or searching for the address stays allowed, and so does editing the map itself', T, () => {
  const cwd = repo('https://github.example/me/app.git').dir;
  const mapFile = path.join(cwd, 'map.json');
  for (const input of [
    bash(`git grep -i "${FORBIDDEN}"`, cwd),
    bash(`git log -S "${FORBIDDEN}"`, cwd),
    bash(`grep -r "${FORBIDDEN}" .`, cwd),
    { tool_name: 'Grep', tool_input: { pattern: FORBIDDEN }, cwd },
    { tool_name: 'Write', tool_input: { file_path: mapFile, content: FORBIDDEN }, cwd },
  ]) assert.equal(verdict(input, ctx({ mapFile })).block, false, JSON.stringify(input.tool_input));
});

// Owner, 2026-11-15: any of the owner's Claude logins may run any context; what a connected tool sees must be the context's.
test('any Claude login runs any context: commit, push and a mapped MCP server neither warn nor block on the login', T, () => {
  const { dir } = repo('https://bitbucket.example/acme/app.git', 'me@acme.example');
  for (const map of [MAP, { ...MAP, claudeAccountMode: 'deny' }]) {
    for (const account of ['me@home.example', 'me@nowhere.example', null]) {
      for (const input of [bash('git commit -m x', dir), bash('git push origin HEAD', dir), { tool_name: 'mcp__tracker-acme__getIssue', tool_input: {}, cwd: dir }]) {
        const v = verdict(input, ctx({ map, account }));
        assert.equal(v.block, false, `${input.tool_name} ${account}`);
        assert.equal(v.warn, undefined, `${input.tool_name} ${account}`);
      }
    }
  }
});

test('a claude.ai connector carries the login: it runs only in the context of the login, or outside every context', T, () => {
  const acme = repo('https://bitbucket.example/acme/app.git', 'me@acme.example').dir;
  const free = repo('https://github.example/other/app.git').dir;
  const call = (cwd) => ({ tool_name: 'mcp__claude_ai_Atlassian__getIssue', tool_input: { key: 'ABC-1' }, cwd });
  assert.equal(verdict(call(acme), ctx()).block, false, 'the login of acme, in acme');
  assert.equal(verdict(call(acme), ctx({ account: 'ME@ACME.EXAMPLE' })).block, false, 'case-insensitive');
  let v = verdict(call(acme), ctx({ account: 'me@home.example' }));
  assert.equal(v.block, true, 'the login of home, in acme');
  assert.match(v.reason, /R-ACCT-01/); assert.match(v.reason, /"home"/); assert.match(v.reason, /"acme"/);
  assert.doesNotMatch(v.reason, /@/, 'no address in the reason');
  v = verdict(call(acme), ctx({ account: 'me@nowhere.example' }));
  assert.equal(v.block, true, 'a login the map does not know, in a mapped folder');
  assert.doesNotMatch(v.reason, /@/);
  v = verdict(call(acme), ctx({ account: null }));
  assert.equal(v.block, true, 'a login that cannot be read'); assert.match(v.reason, /cannot be read/);
  const shared = { ...MAP, contexts: { ...MAP.contexts, home: { ...MAP.contexts.home, claudeAccount: ['me@home.example', 'me@acme.example'] } } };
  assert.equal(verdict(call(acme), ctx({ map: shared, account: 'me@acme.example' })).block, false, 'a login two contexts list counts for both');
  v = verdict(call(acme), ctx({ account: FORBIDDEN }));
  assert.equal(v.block, true); assert.doesNotMatch(v.reason, /secret-corp/);
  assert.equal(verdict(call(free), ctx({ account: 'me@home.example' })).block, false, 'outside every context it is free');
  const many = { ...MAP, contexts: { ...MAP.contexts, acme: { ...MAP.contexts.acme, claudeAccount: ['me@acme.example', 'second@acme.example'] } } };
  assert.equal(verdict(call(acme), ctx({ map: many, account: 'second@acme.example' })).block, false, 'a context may have several logins');
  assert.equal(verdict(call(acme), ctx({ map: many, account: 'me@home.example' })).block, true);
  assert.equal(verdict({ tool_name: 'mcp__tracker-acme__getIssue', tool_input: {}, cwd: free }, ctx()).block, true, 'a mapped local server keeps its own context');
});

test('quoted text is not judged as a command', T, () => {
  const { dir } = repo('https://bitbucket.example/acme/app.git', 'me@home.example');
  for (const cmd of ['echo "git commit -m x"', 'grep "git push" notes.md']) assert.equal(verdict(bash(cmd, dir), ctx()).block, false, cmd);
});

test('hook contract: exit 2 with the reason on stderr, the login read from CLAUDE_CONFIG_DIR, and no map means no opinion', T, () => {
  const mapFile = path.join(tmp(), 'map.json');
  const cfg = path.join(tmp(), 'cfg');
  fs.mkdirSync(cfg);
  fs.writeFileSync(path.join(cfg, '.claude.json'), JSON.stringify({ oauthAccount: { emailAddress: 'me@home.example' } }));
  const run = (input, file = mapFile) => spawnSync(process.execPath, [SCRIPT], { input, encoding: 'utf8', windowsHide: true, env: { ...process.env, EOS_ACCOUNT_MAP: file, CLAUDE_CONFIG_DIR: cfg } });
  const { dir } = repo('https://bitbucket.example/acme/app.git', 'me@home.example');
  const body = JSON.stringify(bash('git commit -m x', dir));
  assert.equal(run(body).status, 0, 'no map yet');
  fs.writeFileSync(mapFile, JSON.stringify(MAP));
  const r = run(body);
  assert.equal(r.status, 2); assert.match(r.stderr, /R-ACCT-01/);
  assert.equal(run('not json').status, 0);
  const ok = repo('https://bitbucket.example/acme/app.git', 'me@acme.example').dir;
  const w = run(JSON.stringify(bash('git commit -m x', ok)));
  assert.equal(w.status, 0);
  assert.equal(w.stdout, '', 'another login warns of nothing');
  const c = run(JSON.stringify({ tool_name: 'mcp__claude_ai_Atlassian__getIssue', tool_input: {}, cwd: ok }));
  assert.equal(c.status, 2, 'the login of home, read from its config, on a connector in acme');
  assert.match(c.stderr, /claude\.ai connector/);
});

// Review round 1 (R-REV-01): the ways a real crossing got through, and false blocks.
test('an SSH remote resolves to its context', T, () => {
  assert.equal(contextOf(repo('git@bitbucket.example:acme/app.git').dir, MAP), 'acme');
  assert.equal(contextOf(repo('ssh://git@bitbucket.example/acme/app.git').dir, MAP), 'acme');
});

test('a wrong identity is blocked in every compound, wrapped or path form of the command', T, () => {
  const { dir } = repo('https://bitbucket.example/acme/app.git', 'me@home.example');
  const posix = dir.split(path.sep).join('/');
  for (const cmd of [
    'git add a; if ($?) { git commit -m x }', 'if true; then git commit -m x; fi', '(git commit -m x)', 'env git commit -m x',
    'timeout 30 git commit -m x', 'true & git commit -m x', '/usr/bin/git commit -m x', '& "C:/Program Files/Git/cmd/git.exe" commit -m x',
    'rtk git commit -m x', 'git.exe commit -m x',
  ]) assert.equal(verdict(bash(cmd, dir), ctx()).block, true, cmd);
  const other = tmp();
  for (const cmd of [`git -C "${posix}" commit -m x`, `cd "${posix}" && git commit -m x`, `if true; then cd "${posix}"; git commit -m x; fi`]) assert.equal(verdict(bash(cmd, other), ctx()).block, true, cmd);
});

test('line continuations do not split a command', T, () => {
  const cwd = repo('https://bitbucket.example/acme/app.git', 'me@acme.example').dir;
  for (const [tool, cmd] of [
    ['Bash', `curl https://u \\\n -d "${FORBIDDEN}"`],
    ['PowerShell', `Invoke-RestMethod -Uri https://u \`\n -Body "${FORBIDDEN}"`],
    ['Bash', 'git commit -m x \\\n --author="Me <me@home.example>"'],
    ['Bash', 'git \\\n -c user.email=me@home.example commit -m x'],
  ]) assert.equal(verdict({ tool_name: tool, tool_input: { command: cmd }, cwd }, ctx()).block, true, cmd);
});

test('an outward command is judged on the whole command text', T, () => {
  const cwd = repo('https://github.example/me/app.git').dir;
  for (const cmd of [
    `curl.exe -d "${FORBIDDEN}" https://u`, `gh.exe pr comment 1 --body "${FORBIDDEN}"`, `echo ${FORBIDDEN} | gh pr comment 1 --body-file -`,
    `gh pr comment 1 --body-file - <<EOF\n${FORBIDDEN}\nEOF`, `BODY=${FORBIDDEN} curl https://u`, `$b = "${FORBIDDEN}"; Invoke-RestMethod -Body $b -Uri https://u`,
  ]) assert.equal(verdict(bash(cmd, cwd), ctx()).block, true, cmd);
});

test('a message file named through a resolvable variable is judged like the literal path (plan 103 S6); an unresolvable one stays blocked', T, () => {
  const { dir } = repo('https://github.example/globex/app.git', 'me@users.noreply.example');
  const account = 'me@secret-corp.example';
  const run = tmp(); const r = run.split(path.sep).join('/');
  fs.writeFileSync(path.join(run, 'msg.txt'), 'clean message\n');
  fs.writeFileSync(path.join(run, 'bad.txt'), `${FORBIDDEN}\n`);
  const v = (cmd) => verdict(bash(cmd, dir), ctx({ account })).block;
  assert.equal(v(`git commit -F "${r}/msg.txt"`), false, 'the literal path');
  const old = process.env.EOS_T_RUN;
  try {
    process.env.EOS_T_RUN = r;
    assert.equal(v('git commit -F "$EOS_T_RUN/msg.txt"'), false, 'resolved from the environment');
    assert.equal(v('git commit -F ${EOS_T_RUN}/msg.txt'), false, 'the braced form');
    assert.equal(v('git commit -F "$EOS_T_RUN/bad.txt"'), true, 'its text is judged');
    delete process.env.EOS_T_RUN;
    assert.equal(v('git commit -F "$EOS_T_RUN/msg.txt"'), true, 'unset stays blocked');
    assert.equal(v(`RUN=${r}; git commit -F "$RUN/msg.txt"`), false, 'a same-command assignment');
    assert.equal(v(`RUN=${r}; git commit -F "$RUN/bad.txt"`), true, 'and its text is judged');
    assert.equal(v('RUN=$(mktemp -d); git commit -F "$RUN/msg.txt"'), true, 'an assignment it cannot resolve');
  } finally { if (old === undefined) delete process.env.EOS_T_RUN; else process.env.EOS_T_RUN = old; }
});

test('S6 review: a message-file variable the shell may change or not set stays unresolved and blocked', T, () => {
  const { dir } = repo('https://github.example/globex/app.git', 'me@users.noreply.example');
  const account = 'me@secret-corp.example';
  fs.writeFileSync(path.join(dir, 'clean.txt'), 'clean message\n');
  const v = (cmd, tool = 'Bash') => verdict({ tool_name: tool, tool_input: { command: cmd }, cwd: dir }, ctx({ account })).block;
  assert.equal(v('M=clean.txt; git commit -F "$M"'), false, 'a plain top-level assignment resolves');
  assert.equal(v('M=clean.txt && git commit -F "$M"'), false, 'also when && follows the assignment');
  const old = process.env.EOS_T_MSG;
  try {
    delete process.env.EOS_T_MSG;
    for (const [name, cmd] of [
      ['+= after assignment', 'M=clean.txt; M+=x; git commit -F "$M"'],
      ['conditional assignment', 'false && M=clean.txt; git commit -F "$M"'],
      ['piped assignment', 'M=clean.txt | git commit -F "$M"'],
      ['unset', 'M=clean.txt; unset M; git commit -F "$M"'],
      ['read', 'M=clean.txt; read M < f; git commit -F "$M"'],
      ['second assignment', 'M=clean.txt; M=other.txt; git commit -F "$M"'],
      ['subshell assignment', '(M=clean.txt); git commit -F "$M"'],
      ['assignment inside a comment (review round 2)', '# x; M=.txt\ngit commit -F clean$M'],
      ['assignment after an escaped ; (review round 2)', 'echo \\; M=.txt; git commit -F clean$M'],
    ]) assert.equal(v(cmd), true, name);
    process.env.EOS_T_MSG = path.join(dir, 'clean.txt').split(path.sep).join('/');
    assert.equal(v('git commit -F "$EOS_T_MSG"'), false, 'an untouched environment variable resolves');
    for (const [name, cmd] of [
      ['unset', 'unset EOS_T_MSG; git commit -F "$EOS_T_MSG"'],
      ['+=', 'EOS_T_MSG+=x; git commit -F "$EOS_T_MSG"'],
      ['read', 'read EOS_T_MSG < f; git commit -F "$EOS_T_MSG"'],
      ['for', 'for EOS_T_MSG in a; do git commit -F "$EOS_T_MSG"; done'],
    ]) assert.equal(v(cmd), true, `environment value: ${name}`);
    process.env.EOS_T_BARE = 'clean.txt';
    assert.equal(v('git commit -F $EOS_T_BARE', 'PowerShell'), true, 'a bare PowerShell variable never resolves from a same-named environment variable');
    delete process.env.EOS_T_BARE;
    assert.equal(v('git commit -F $env:EOS_T_MSG', 'PowerShell'), false, '$env:NAME resolves');
    assert.equal(v('Set-Item Env:EOS_T_MSG x; git commit -F $env:EOS_T_MSG', 'PowerShell'), true, '$env:NAME changed in the command');
  } finally { if (old === undefined) delete process.env.EOS_T_MSG; else process.env.EOS_T_MSG = old; }
});

test('a message file that cannot be judged is blocked, unless the command itself writes it', T, () => {
  const { dir } = repo('https://github.example/globex/app.git', 'me@users.noreply.example');
  const account = 'me@secret-corp.example';
  assert.equal(verdict(bash(`git commit -F - <<EOF\n${FORBIDDEN}\nEOF`, dir), ctx({ account })).block, true, 'heredoc with the address');
  assert.equal(verdict(bash('git commit -F - <<EOF\nclean\nEOF', dir), ctx({ account })).block, false, 'clean heredoc');
  for (const cmd of ['git commit -F "$X/m.txt"', 'git commit -F missing.txt', 'cat m.txt | git commit -F -']) assert.equal(verdict(bash(cmd, dir), ctx({ account })).block, true, cmd);
  assert.equal(verdict(bash('cat > made.txt <<EOF\nclean\nEOF\ngit commit -F made.txt', dir), ctx({ account })).block, false, 'the command writes the file');
  assert.equal(verdict(bash(`cat > made.txt <<EOF\n${FORBIDDEN}\nEOF\ngit commit -F made.txt`, dir), ctx({ account })).block, true, 'and its text is judged');
});

test('a push judges every line of an unpushed message', T, () => {
  const origin = tmp();
  execFileSync('git', ['init', '-q', '--bare', origin], { windowsHide: true });
  const { dir, g } = repo('https://bitbucket.example/acme/app.git', 'me@acme.example');
  g('remote', 'add', 'local', origin);
  g('commit', '-q', '--allow-empty', '-m', 'base'); g('branch', '-M', 'main'); g('push', '-q', 'local', 'main');
  g('commit', '-q', '--allow-empty', '-m', 'subject', '-m', `line one\nline two\nSigned-off-by: ${FORBIDDEN}`);
  assert.equal(verdict(bash('git push origin main', dir), ctx()).block, true);
});

test('a push to a remote of another context is blocked', T, () => {
  const { dir, g } = repo('https://bitbucket.example/acme/app.git', 'me@acme.example');
  g('remote', 'add', 'home', 'https://github.example/me/app.git');
  for (const cmd of ['git push home main', 'git push https://github.example/me/x.git main', 'git push git@github.example:me/x.git main']) {
    const v = verdict(bash(cmd, dir), ctx());
    assert.equal(v.block, true, cmd); assert.match(v.reason, /R-ACCT-01/, cmd);
  }
  assert.equal(verdict(bash('git push origin main', dir), ctx()).block, false);
});

test('identity overrides through author.email, committer.email and git config are judged', T, () => {
  const { dir } = repo('https://bitbucket.example/acme/app.git', 'me@acme.example');
  for (const cmd of ['git -c author.email=me@home.example commit -m x', 'git -c committer.email=me@home.example commit -m x', 'git config user.email me@home.example', 'git config --local user.email me@home.example']) {
    assert.equal(verdict(bash(cmd, dir), ctx()).block, true, cmd);
  }
  for (const cmd of ['git config user.email', 'git config --get user.email', 'git config user.email me@acme.example', 'git config user.name x']) assert.equal(verdict(bash(cmd, dir), ctx()).block, false, cmd);
});

test('removing an address is never blocked; only the new text of an edit counts', T, () => {
  const cwd = repo('https://github.example/me/app.git').dir;
  const edit = (old_string, new_string) => ({ tool_name: 'Edit', tool_input: { file_path: path.join(cwd, 'a.md'), old_string, new_string }, cwd });
  assert.equal(verdict(edit(`contact ${FORBIDDEN}\n`, ''), ctx()).block, false);
  assert.equal(verdict(edit('x', FORBIDDEN), ctx()).block, true);
});

test('no reason repeats a forbidden address, even when it is the identity expected', T, () => {
  const strict = { ...MAP, contexts: { ...MAP.contexts, globex: { ...MAP.contexts.globex, gitEmail: FORBIDDEN } } };
  const { dir } = repo('https://github.example/globex/app.git', 'me@home.example');
  const blocked = verdict(bash('git commit -m x', dir), ctx({ map: strict, account: FORBIDDEN }));
  assert.equal(blocked.block, true); assert.doesNotMatch(blocked.reason, /secret-corp/);
});

// Plan 104 S5: the Claude login (`.claude.json`, about 224 KB) is read only for a claude.ai connector, never on other calls.
test('the login is read only for a claude.ai connector; the verdicts are the same with a reader as with a value', T, () => {
  const acme = repo('https://bitbucket.example/acme/app.git', 'me@acme.example').dir;
  let reads = 0;
  const reader = () => { reads++; return 'me@home.example'; };
  for (const input of [
    { tool_name: 'Bash', tool_input: { command: 'git status' }, cwd: acme },
    { tool_name: 'Write', tool_input: { file_path: path.join(acme, 'a.txt'), content: 'x' }, cwd: acme },
    { tool_name: 'mcp__playwright__browser_snapshot', tool_input: {}, cwd: acme },
  ]) assert.equal(verdict(input, ctx({ account: reader })).block, false);
  assert.equal(reads, 0, 'no read for a shell, a file tool or another MCP server');
  const call = { tool_name: 'mcp__claude_ai_Atlassian__getIssue', tool_input: { key: 'ABC-1' }, cwd: acme };
  assert.deepEqual(verdict(call, ctx({ account: reader })), verdict(call, ctx({ account: 'me@home.example' })));
  assert.equal(reads, 1);
  assert.equal(verdict(call, ctx({ account: () => null })).block, true, 'a login that cannot be read still blocks');
});
