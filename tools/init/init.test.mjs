// Plan 070 slice 7: `eos init --vault in-repo|external` on scratch git repositories (offline, no network).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { runInit, mergeSettings, InitStop, settingsFor } from './init.mjs';
import { findInRepo } from '../lib/locate.mjs';

const T = { timeout: 60000 };
const SELF = path.join(import.meta.dirname, 'init.mjs');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
function repo(name = 'acme-web') {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-init-')));
  made.push(base);
  const dir = path.join(base, name);
  fs.mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'dev@example.org'); git(dir, 'config', 'user.name', 'dev');
  fs.writeFileSync(path.join(dir, 'README.md'), '# app\n');
  git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'init');
  return dir;
}
const read = (d, rel) => fs.readFileSync(path.join(d, rel), 'utf8');
const has = (d, rel) => fs.existsSync(path.join(d, rel));
/** Every file under `dir` outside .git, with its bytes: what a no-op must leave alone. */
function snapshot(dir) {
  const out = {};
  const walk = (d, rel = '') => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === '.git') continue; const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else out[r] = fs.readFileSync(path.join(d, e.name), 'utf8'); } };
  walk(dir); return out;
}
const refExists = (d, ref) => spawnSync('git', ['rev-parse', '--verify', '-q', ref], { cwd: d, windowsHide: true }).status === 0;
const stop = (fn) => { try { fn(); } catch (e) { if (e instanceof InitStop) return e; throw e; } assert.fail('expected init to stop'); };
const OWN = { owners: ['@acme/leads'], pluginRepo: 'acme/eos-plugin' };

test('in-repo creates .eos from the template, the settings, the AGENTS pointer, CODEOWNERS and the artifacts branch', T, () => {
  const d = repo();
  const r = runInit({ cwd: d, vault: 'in-repo', prefixes: ['ACM'], ...OWN, platform: 'linux' });
  for (const f of ['.eos/README.md', '.eos/project.yaml', '.eos/INDEX.md', '.eos/knowledge/INDEX.md', '.eos/method/INDEX.md', '.eos/evals/INDEX.md', '.claude/settings.json', 'AGENTS.md', '.github/CODEOWNERS']) assert.ok(has(d, f), f);
  const found = findInRepo(d);
  assert.equal(found.project.mode, 'in-repo');
  assert.equal(found.project.id, 'acme-web');
  assert.equal(found.project.sensitivity, 'internal');
  assert.equal(found.project.remote, 'local-only');
  assert.deepEqual(found.project.confidential_terms, []);
  assert.deepEqual(found.project.bindings.tracker.key_prefix, ['ACM']);
  assert.match(read(d, 'AGENTS.md'), /\.eos\/README\.md/);
  assert.match(read(d, '.github/CODEOWNERS'), /^\/\.eos\/ @acme\/leads$/m);
  assert.match(read(d, '.github/CODEOWNERS'), /^\/\.claude\/ @acme\/leads$/m);
  assert.ok(refExists(d, 'refs/heads/eos-artifacts'));
  assert.ok(has(git(d, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim(), 'eos-artifacts/README.md'));
  assert.equal(r.branch, 'created');
  assert.ok(r.changed >= 9);
  assert.deepEqual(r.warnings, []);
});

test('a second run changes nothing', T, () => {
  const d = repo();
  runInit({ cwd: d, vault: 'in-repo', ...OWN });
  const before = snapshot(d);
  const r = runInit({ cwd: d, vault: 'in-repo', ...OWN });
  assert.equal(r.changed, 0);
  assert.equal(r.branch, 'present');
  assert.deepEqual(snapshot(d), before);
  const e = repo('other-app');
  runInit({ cwd: e, vault: 'external', ...OWN });
  const b2 = snapshot(e);
  assert.equal(runInit({ cwd: e, vault: 'external', ...OWN }).changed, 0);
  assert.deepEqual(snapshot(e), b2);
});

test('external writes only the pointer, the settings and CODEOWNERS: no .eos folders, no branch, no AGENTS line', T, () => {
  const d = repo();
  const r = runInit({ cwd: d, vault: 'external', ...OWN });
  assert.match(read(d, '.eos/project.yaml'), /^mode: external$/m);
  assert.match(read(d, '.eos/project.yaml'), /^id: acme-web$/m);
  assert.doesNotMatch(read(d, '.eos/project.yaml'), /sensitivity|confidential_terms|remote:/, 'the safety fields stay in the Vault');
  for (const f of ['.eos/README.md', '.eos/INDEX.md', '.eos/knowledge', '.eos/method', '.eos/evals', 'AGENTS.md']) assert.ok(!has(d, f), f);
  assert.ok(has(d, '.claude/settings.json') && has(d, '.github/CODEOWNERS'));
  assert.ok(!refExists(d, 'refs/heads/eos-artifacts'));
  assert.equal(r.branch, 'none');
  assert.equal(findInRepo(d), null, 'the in-repo resolver ignores an external pointer');
});

test('a restricted project is refused for in-repo, by argument and by an existing project.yaml, and nothing is written', T, () => {
  const d = repo();
  const before = snapshot(d);
  const e = stop(() => runInit({ cwd: d, vault: 'in-repo', sensitivity: 'restricted', ...OWN }));
  assert.match(e.message, /restricted/);
  assert.deepEqual(snapshot(d), before);
  assert.ok(!refExists(d, 'refs/heads/eos-artifacts'));
  fs.mkdirSync(path.join(d, '.eos'));
  fs.writeFileSync(path.join(d, '.eos', 'project.yaml'), 'id: acme-web\nmode: external\nsensitivity: restricted\n');
  const b2 = snapshot(d);
  assert.match(stop(() => runInit({ cwd: d, vault: 'in-repo', ...OWN })).message, /restricted/);
  assert.deepEqual(snapshot(d), b2);
  // external stays allowed for a restricted project (D13)
  assert.doesNotThrow(() => runInit({ cwd: repo('r2'), vault: 'external', sensitivity: 'restricted', ...OWN }));
});

test('an existing project.yaml is never overwritten, and a different mode is refused', T, () => {
  const d = repo();
  runInit({ cwd: d, vault: 'in-repo', sensitivity: 'confidential', terms: ['acme'], ...OWN });
  const yaml = read(d, '.eos/project.yaml');
  assert.match(yaml, /^sensitivity: confidential$/m);
  runInit({ cwd: d, vault: 'in-repo', sensitivity: 'public', ...OWN });
  assert.equal(read(d, '.eos/project.yaml'), yaml);
  assert.match(stop(() => runInit({ cwd: d, vault: 'external', ...OWN })).message, /in-repo/);
});

test('dry-run writes nothing and returns the plan', T, () => {
  const d = repo();
  const before = snapshot(d);
  const r = runInit({ cwd: d, vault: 'in-repo', dryRun: true, ...OWN });
  assert.deepEqual(snapshot(d), before);
  assert.ok(!refExists(d, 'refs/heads/eos-artifacts'));
  assert.ok(r.actions.length >= 9 && r.actions.every((a) => a.status === 'create'));
  assert.equal(r.branch, 'would-create');
  assert.ok(r.changed >= 9);
});

test('the plugin source: <org>/<repo> on GitHub, a git URL, or a local folder for a pilot before publication', T, () => {
  const src = (pluginRepo, channel) => settingsFor({ pluginRepo, channel }).extraKnownMarketplaces['engineering-os'].source;
  assert.deepEqual(src('acme/p', 'beta'), { source: 'github', repo: 'acme/p', ref: 'main' });
  assert.deepEqual(src('https://git.example.org/acme/p.git'), { source: 'git', url: 'https://git.example.org/acme/p.git', ref: 'stable' });
  assert.deepEqual(src('git@git.example.org:acme/p.git'), { source: 'git', url: 'git@git.example.org:acme/p.git', ref: 'stable' });
  const dir = repo('plugin-folder');
  assert.deepEqual(src(dir), { source: 'directory', path: dir.split(path.sep).join('/') });
  assert.throws(() => runInit({ cwd: repo(), vault: 'external', pluginRepo: 'not a repo' }), InitStop);
});

test('--mcp-ask puts each named connector behind a prompt; a bad name is refused', T, () => {
  const ask = settingsFor({ mcpAsk: ['clickup', 'jira-cloud'] }).permissions.ask;
  assert.ok(ask.includes('mcp__clickup') && ask.includes('mcp__jira-cloud'));
  assert.throws(() => runInit({ cwd: repo(), vault: 'external', mcpAsk: ['bad name'] }), InitStop);
});

test('on native Windows init warns that the sandbox does not run there', T, () => {
  const r = runInit({ cwd: repo(), vault: 'external', dryRun: true, platform: 'win32' });
  assert.ok(r.warnings.some((w) => /sandbox/i.test(w) && /Windows/.test(w)), r.warnings.join(' | '));
  assert.ok(!runInit({ cwd: repo(), vault: 'external', dryRun: true, platform: 'linux' }).warnings.some((w) => /sandbox/i.test(w)));
});

test('the template covers each deny and ask row of security-rule-of-two §3 (D1 to D9)', T, () => {
  const { deny, ask } = settingsFor({}).permissions;
  const has = (list, re) => list.some((x) => re.test(x));
  const rows = {
    D1: [deny, /^Read\(.*\.env/], D1b: [deny, /^Read\(~\/\.ssh\//], D1c: [deny, /^Read\(~\/\.claude\/\.credentials\.json\)/],
    D2: [deny, /^Bash\(cat .*\.env/], D2b: [deny, /^PowerShell\(Get-Content .*\.env/],
    D3: [deny, /^Bash\(git push --force/], D3b: [deny, /^Bash\(git push --mirror/],
    D4: [deny, /^Bash\(git commit .*--no-verify/], D4b: [deny, /core\.hooksPath/],
    D5: [deny, /^Bash\(\* \| sh/], D5b: [deny, /^Bash\(bash -c /], D5c: [ask, /^Bash\(curl /],
    D6: [deny, /^Bash\(gh pr merge/], D6b: [deny, /^Bash\(gh pr review .*--approve/],
    D7: [ask, /^Bash\(git push\*?\)/], D7b: [ask, /^Bash\(gh pr create/],
    D8: [ask, /^Bash\(npm publish/], D8b: [ask, /^Bash\(gh release /],
    D9: [deny, /^Edit\(.*\.claude\/settings\.json\)/], D9b: [deny, /^Edit\(.*CODEOWNERS\)/], D9c: [deny, /^Edit\(.*\.gitleaks\.toml\)/],
  };
  for (const [id, [list, re]] of Object.entries(rows)) assert.ok(list && has(list, re), `${id} has no pattern matching ${re}`);
  // Plan 093: Claude Code matches no `Write(path)` rule; an `Edit(path)` rule covers every built-in tool that writes a file.
  assert.deepEqual([...deny, ...ask].filter((x) => /^Write\(/.test(x)), []);
});

test('a merge drops the Write(path) deny rules an earlier install wrote, and keeps every other rule of the team (plan 093)', T, () => {
  const old = { permissions: { deny: ['Read(./mine)', 'Edit(./CODEOWNERS)', 'Write(./CODEOWNERS)', 'Write(./.claude/settings.json)', 'Write(./team-own/**)'] } };
  const merged = mergeSettings(old, settingsFor({}));
  assert.ok(!merged.permissions.deny.includes('Write(./CODEOWNERS)') && !merged.permissions.deny.includes('Write(./.claude/settings.json)'));
  assert.ok(merged.permissions.deny.includes('Read(./mine)') && merged.permissions.deny.includes('Edit(./CODEOWNERS)'));
  assert.ok(merged.permissions.deny.includes('Write(./team-own/**)'), 'a rule the install never wrote stays');
});

test('settings merge keeps every key of the user and adds the plugin, deny rules and sandbox once', T, () => {
  const mine = { model: 'x', permissions: { allow: ['Bash(ls)'], deny: ['Read(./mine)'] }, env: { A: '1' }, enabledPlugins: { 'other@m': true } };
  const merged = mergeSettings(mine, settingsFor({ pluginRepo: 'acme/p', channel: 'stable' }));
  assert.equal(merged.model, 'x');
  assert.deepEqual(merged.env, { A: '1' });
  assert.deepEqual(merged.permissions.allow, ['Bash(ls)']);
  assert.equal(merged.permissions.deny[0], 'Read(./mine)');
  assert.ok(merged.permissions.deny.includes('Read(./.env)') && merged.permissions.deny.includes('Read(./.env.*)'));
  assert.ok(merged.permissions.deny.some((x) => /git push --force/.test(x)));
  assert.ok(merged.permissions.deny.some((x) => /^Bash\(curl .*\| ?(sh|bash)/.test(x)) && merged.permissions.deny.some((x) => /^Bash\(wget .*\| ?(sh|bash)/.test(x)));
  assert.equal(merged.sandbox.enabled, true);
  assert.deepEqual(merged.enabledPlugins, { 'other@m': true, 'eos@engineering-os': true });
  assert.deepEqual(merged.extraKnownMarketplaces['engineering-os'].source, { source: 'github', repo: 'acme/p', ref: 'stable' });
  assert.deepEqual(mergeSettings(merged, settingsFor({ pluginRepo: 'acme/p', channel: 'stable' })), merged);
  // a user's own choice wins over a default
  assert.equal(mergeSettings({ sandbox: { enabled: false } }, settingsFor({})).sandbox.enabled, false);
  assert.equal(mergeSettings({ enabledPlugins: { 'eos@engineering-os': false } }, settingsFor({ pluginRepo: 'a/b' })).enabledPlugins['eos@engineering-os'], false);
});

test('the settings file of a repository keeps its keys; a file that is not JSON stops the run untouched', T, () => {
  const d = repo();
  fs.mkdirSync(path.join(d, '.claude'));
  fs.writeFileSync(path.join(d, '.claude', 'settings.json'), JSON.stringify({ model: 'opus', permissions: { deny: ['Read(./x)'] } }));
  runInit({ cwd: d, vault: 'external', ...OWN });
  const s = JSON.parse(read(d, '.claude/settings.json'));
  assert.equal(s.model, 'opus');
  assert.deepEqual(s.permissions.deny.slice(0, 1), ['Read(./x)']);
  assert.equal(s.enabledPlugins['eos@engineering-os'], true);
  const bad = repo('bad-json');
  fs.mkdirSync(path.join(bad, '.claude'));
  fs.writeFileSync(path.join(bad, '.claude', 'settings.json'), '{ "model": ');
  const before = snapshot(bad);
  assert.match(stop(() => runInit({ cwd: bad, vault: 'in-repo', ...OWN })).message, /settings\.json/);
  assert.deepEqual(snapshot(bad), before);
});

test('with no plugin repository the marketplace and plugin keys are left out and a warning says so; the channel sets the ref', T, () => {
  const d = repo();
  const r = runInit({ cwd: d, vault: 'external', owners: ['@a'] });
  const s = JSON.parse(read(d, '.claude/settings.json'));
  assert.equal(s.enabledPlugins, undefined);
  assert.equal(s.extraKnownMarketplaces, undefined);
  assert.ok(s.permissions.deny.length >= 5 && s.sandbox.enabled === true);
  assert.ok(r.warnings.some((w) => /plugin-repo/.test(w)));
  runInit({ cwd: d, vault: 'external', owners: ['@a'], pluginRepo: 'acme/p', channel: 'beta' });
  assert.equal(JSON.parse(read(d, '.claude/settings.json')).extraKnownMarketplaces['engineering-os'].source.ref, 'main');
});

test('AGENTS.md and CLAUDE.md get one pointer line each, never rewritten, once', T, () => {
  const d = repo();
  fs.writeFileSync(path.join(d, 'AGENTS.md'), '# Team rules\r\n\r\nKeep it short.');
  fs.writeFileSync(path.join(d, 'CLAUDE.md'), '@AGENTS.md\n');
  runInit({ cwd: d, vault: 'in-repo', ...OWN });
  const a = read(d, 'AGENTS.md');
  assert.ok(a.startsWith('# Team rules\r\n\r\nKeep it short.'));
  const pointers = (t) => t.split(/\r?\n/).filter((l) => l.includes('.eos/README.md')).length;
  assert.equal(pointers(a), 1);
  assert.ok(a.includes('\r\n') && !/[^\r]\n/.test(a), 'the file keeps its line endings');
  assert.equal(pointers(read(d, 'CLAUDE.md')), 1);
  runInit({ cwd: d, vault: 'in-repo', ...OWN });
  assert.equal(read(d, 'AGENTS.md'), a);
  const only = repo('claude-only');
  fs.writeFileSync(path.join(only, 'CLAUDE.md'), '# mine\n');
  runInit({ cwd: only, vault: 'in-repo', ...OWN });
  assert.ok(!has(only, 'AGENTS.md'));
  assert.match(read(only, 'CLAUDE.md'), /^# mine\n[\s\S]*\.eos\/README\.md/);
});

test('CODEOWNERS: a commented placeholder and a warning without --owners; real lines replace it; an existing file keeps its rules', T, () => {
  const d = repo();
  const r = runInit({ cwd: d, vault: 'in-repo' });
  const text = read(d, '.github/CODEOWNERS');
  assert.match(text, /^# \/\.eos\/ @OWNER$/m);
  assert.match(text, /^# \/\.claude\/ @OWNER$/m);
  assert.ok(r.warnings.some((w) => /owners/.test(w)));
  const r2 = runInit({ cwd: d, vault: 'in-repo', owners: ['@lead', 'qa@example.org'] });
  const t2 = read(d, '.github/CODEOWNERS');
  assert.match(t2, /^\/\.eos\/ @lead qa@example\.org$/m);
  assert.doesNotMatch(t2, /@OWNER/);
  assert.ok(!r2.warnings.some((w) => /owners/.test(w)));
  const e = repo('has-codeowners');
  fs.writeFileSync(path.join(e, 'CODEOWNERS'), '* @everyone\n/.claude/ @security\n');
  runInit({ cwd: e, vault: 'in-repo', owners: ['@lead'] });
  const t3 = read(e, 'CODEOWNERS');
  assert.ok(t3.startsWith('* @everyone\n/.claude/ @security\n'));
  assert.ok(!has(e, '.github/CODEOWNERS'));
  assert.equal((t3.match(/^\/\.claude\//gm) || []).length, 1, 'a rule the file already has is not doubled');
  assert.match(t3, /^\/\.eos\/ @lead$/m);
});

test('bad arguments stop before any write', T, () => {
  const d = repo();
  for (const o of [{ vault: 'both' }, { vault: 'in-repo', owners: ['not a handle'] }, { vault: 'in-repo', sensitivity: 'secret' }, { vault: 'in-repo', id: 'Bad Id' }, { vault: 'in-repo', channel: 'nightly' }, { vault: 'in-repo', pluginRepo: 'no-slash' }]) assert.ok(stop(() => runInit({ cwd: d, ...o })) instanceof InitStop, JSON.stringify(o));
  assert.deepEqual(snapshot(d), { 'README.md': '# app\n' });
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-init-nogit-')); made.push(outside);
  assert.match(stop(() => runInit({ cwd: outside, vault: 'in-repo', ...OWN })).message, /git repository/);
});

test('the command line: exit 0 with a summary, 1 on a refusal, 2 on usage; --dry-run prints the plan', T, () => {
  const d = repo();
  const run = (...a) => spawnSync(process.execPath, [SELF, ...a], { cwd: d, encoding: 'utf8', windowsHide: true });
  const dry = run('--vault', 'in-repo', '--owners', '@lead', '--dry-run');
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /dry run/i);
  assert.match(dry.stdout, /\.eos\/project\.yaml/);
  assert.ok(!has(d, '.eos'));
  const ok = run('--vault', 'in-repo', '--owners', '@lead', '--plugin-repo', 'acme/p');
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /changed/);
  const again = run('--vault', 'in-repo', '--owners', '@lead', '--plugin-repo', 'acme/p');
  assert.match(again.stdout, /nothing to change|0 changed/);
  const refuse = run('--vault', 'in-repo', '--sensitivity', 'restricted');
  assert.equal(refuse.status, 1);
  assert.match(refuse.stderr, /restricted/);
  assert.equal(run().status, 2);
  assert.equal(run('--vault', 'sideways').status, 2);
});

// --- plan 091: --skills repo ---------------------------------------------------------------------------------------------
test('--skills repo is checked before any write: a wrong value, the plugin repository, a --from without it, a restricted project', T, () => {
  const d = repo();
  const before = snapshot(d);
  assert.match(stop(() => runInit({ cwd: d, vault: 'external', skills: 'user' })).message, /--skills must be repo or plugin/);
  assert.match(stop(() => runInit({ cwd: d, vault: 'external', skills: 'repo', pluginRepo: 'acme/eos-plugin' })).message, /--plugin-repo belongs to --skills plugin/);
  assert.match(stop(() => runInit({ cwd: d, vault: 'external', from: d })).message, /--from is the source of --skills repo/);
  assert.match(stop(() => runInit({ cwd: d, vault: 'in-repo', skills: 'repo', sensitivity: 'restricted' })).message, /restricted/);
  assert.deepEqual(snapshot(d), before);
});

test('--skills repo installs the skills with the Vault in the repository, and a second run changes nothing', { timeout: 180000 }, () => {
  const d = repo();
  const r = runInit({ cwd: d, vault: 'in-repo', skills: 'repo', ...OWN, pluginRepo: undefined, platform: 'linux' });
  assert.equal(r.skills, 'repo');
  assert.ok(has(d, '.claude/skills/bug-resolution/SKILL.md') && has(d, '.eos/core/tools/install/install.mjs') && has(d, '.eos/install.json') && has(d, '.eos/knowledge/INDEX.md'));
  assert.ok(!/enabledPlugins/.test(read(d, '.claude/settings.json')), 'the plugin is not enabled when the skills are in the repository');
  assert.ok(r.warnings.some((w) => /about 2 MB/.test(w)));
  const again = snapshot(d);
  const r2 = runInit({ cwd: d, vault: 'in-repo', skills: 'repo', ...OWN, pluginRepo: undefined, platform: 'linux' });
  assert.equal(r2.changed, 0);
  assert.deepEqual(snapshot(d), again);
});

test('--confirm-restricted-in-repo lets a restricted project go in-repo and keeps it restricted; an existing restricted file is accepted with it', T, () => {
  const d = repo();
  const r = runInit({ cwd: d, vault: 'in-repo', sensitivity: 'restricted', confirmRestricted: true, ...OWN, platform: 'linux' });
  assert.equal(r.mode, 'in-repo');
  assert.equal(findInRepo(d).project.sensitivity, 'restricted');
  const e = repo();
  fs.mkdirSync(path.join(e, '.eos'));
  fs.writeFileSync(path.join(e, '.eos', 'project.yaml'), 'id: acme-web\nmode: in-repo\nsensitivity: restricted\nremote: local-only\nconfidential_terms: []\n');
  assert.equal(runInit({ cwd: e, vault: 'in-repo', confirmRestricted: true, ...OWN, platform: 'linux' }).mode, 'in-repo');
  assert.match(stop(() => runInit({ cwd: e, vault: 'in-repo', ...OWN })).message, /confirm-restricted-in-repo/);
});
