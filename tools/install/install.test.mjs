// Plan 091: the repository install and its update, on scratch git repositories with small synthetic packs (offline).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { applyPack, readPackDir, loadPack, run, hashOf, InstallStop, MANIFEST, classifySource } from './install.mjs';
import { writePack } from './pack.mjs';

const T = { timeout: 60000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-inst-'))); made.push(d); return d; };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
function repo() {
  const dir = path.join(tmp(), 'app'); fs.mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main'); git(dir, 'config', 'user.email', 'd@e.org'); git(dir, 'config', 'user.name', 'd');
  fs.writeFileSync(path.join(dir, 'README.md'), '# app\n'); git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'init');
  return dir;
}
const HOOKS = { SessionStart: ['node "$CLAUDE_PROJECT_DIR/.eos/core/tools/install/session-start.mjs"'], SessionEnd: ['node "$CLAUDE_PROJECT_DIR/.eos/core/tools/run-log/log.mjs" hook'] };
const pack = (files, version = '0.1.0', rev = 'abc') => ({ format: 1, version, rev, files: new Map(Object.entries(files).map(([k, v]) => [k, Buffer.from(v)])), hooks: HOOKS });
const BASE = { '.claude/skills/alpha/SKILL.md': '---\nname: alpha\n---\nalpha v1\n', '.claude/skills/alpha/shared/x.md': 'x v1\n', '.eos/core/tools/a.mjs': '// a v1\n' };
const read = (d, rel) => fs.readFileSync(path.join(d, rel), 'utf8');
const has = (d, rel) => fs.existsSync(path.join(d, rel));
const apply = (d, p, o = {}) => applyPack({ pack: p, root: d, ...o });
const status = (r, p) => r.actions.find((a) => a.path === p)?.status;
function snapshot(dir) {
  const out = {};
  const walk = (d, rel = '') => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === '.git') continue; const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else out[r] = fs.readFileSync(path.join(d, e.name), 'utf8'); } };
  walk(dir); return out;
}
const stop = (fn) => { try { fn(); } catch (e) { if (e instanceof InstallStop) return e; throw e; } assert.fail('expected the installer to stop'); };

test('a fresh install writes the files, the manifest and the hooks; a second run writes no byte', T, () => {
  const d = repo();
  const r = apply(d, pack(BASE));
  assert.equal(r.changed, 4); // three files and the settings
  for (const f of Object.keys(BASE)) assert.equal(read(d, f), BASE[f]);
  const m = JSON.parse(read(d, MANIFEST));
  assert.equal(m.version, '0.1.0');
  assert.deepEqual(Object.keys(m.files), Object.keys(BASE).sort());
  assert.equal(m.files['.eos/core/tools/a.mjs'], hashOf(Buffer.from(BASE['.eos/core/tools/a.mjs'])));
  const s = JSON.parse(read(d, '.claude/settings.json'));
  assert.equal(s.hooks.SessionStart[0].hooks[0].command, HOOKS.SessionStart[0]);
  assert.ok(s.permissions.deny.includes('Bash(git push --force)'));
  const before = snapshot(d);
  const again = apply(d, pack(BASE));
  assert.equal(again.changed, 0);
  assert.deepEqual(snapshot(d), before);
});

test('an update changes the new and the changed files, removes the dropped ones, and leaves a team file alone', T, () => {
  const d = repo();
  apply(d, pack(BASE));
  fs.writeFileSync(path.join(d, 'team-notes.md'), 'ours\n');
  const v2 = { ...BASE, '.claude/skills/alpha/shared/x.md': 'x v2\n', '.claude/skills/beta/SKILL.md': 'beta\n' };
  delete v2['.eos/core/tools/a.mjs'];
  const r = apply(d, pack(v2, '0.2.0'));
  assert.equal(status(r, '.claude/skills/alpha/shared/x.md'), 'update');
  assert.equal(status(r, '.claude/skills/beta/SKILL.md'), 'create');
  assert.equal(status(r, '.eos/core/tools/a.mjs'), 'remove');
  assert.equal(r.from, '0.1.0'); assert.equal(r.to, '0.2.0');
  assert.equal(read(d, '.claude/skills/alpha/shared/x.md'), 'x v2\n');
  assert.ok(!has(d, '.eos/core/tools/a.mjs'));
  assert.ok(!has(d, '.eos/core/tools'), 'an emptied folder is removed');
  assert.equal(read(d, 'team-notes.md'), 'ours\n');
  assert.equal(JSON.parse(read(d, MANIFEST)).version, '0.2.0');
});

test('a file edited locally is kept and reported; --force replaces it', T, () => {
  const d = repo();
  apply(d, pack(BASE));
  fs.writeFileSync(path.join(d, '.claude/skills/alpha/shared/x.md'), 'x team edit\n');
  const v2 = { ...BASE, '.claude/skills/alpha/shared/x.md': 'x v2\n' };
  const r = apply(d, pack(v2, '0.2.0'));
  assert.equal(status(r, '.claude/skills/alpha/shared/x.md'), 'kept');
  assert.equal(r.conflicts.length, 1);
  assert.equal(read(d, '.claude/skills/alpha/shared/x.md'), 'x team edit\n');
  const m = JSON.parse(read(d, MANIFEST));
  assert.equal(m.files['.claude/skills/alpha/shared/x.md'], hashOf(Buffer.from(BASE['.claude/skills/alpha/shared/x.md'])), 'the manifest still holds the installed hash, so the next run flags it again');
  assert.equal(apply(d, pack(v2, '0.2.0')).conflicts.length, 1);
  const f = apply(d, pack(v2, '0.2.0'), { force: true });
  assert.equal(f.conflicts.length, 0);
  assert.equal(read(d, '.claude/skills/alpha/shared/x.md'), 'x v2\n');
});

test('a dropped file that was edited stays, and is the team\'s from then on', T, () => {
  const d = repo();
  apply(d, pack(BASE));
  fs.writeFileSync(path.join(d, '.eos/core/tools/a.mjs'), '// ours\n');
  const v2 = { ...BASE }; delete v2['.eos/core/tools/a.mjs'];
  const r = apply(d, pack(v2, '0.2.0'));
  assert.equal(status(r, '.eos/core/tools/a.mjs'), 'kept');
  assert.equal(read(d, '.eos/core/tools/a.mjs'), '// ours\n');
  assert.ok(!('.eos/core/tools/a.mjs' in JSON.parse(read(d, MANIFEST)).files));
});

test('a file deleted locally is written again', T, () => {
  const d = repo();
  apply(d, pack(BASE));
  fs.rmSync(path.join(d, '.claude/skills/alpha/shared/x.md'));
  const r = apply(d, pack(BASE));
  assert.equal(status(r, '.claude/skills/alpha/shared/x.md'), 'restore');
  assert.equal(read(d, '.claude/skills/alpha/shared/x.md'), 'x v1\n');
});

test('a team skill of the same name is never touched: the whole skill is blocked', T, () => {
  const d = repo();
  fs.mkdirSync(path.join(d, '.claude/skills/alpha'), { recursive: true });
  fs.writeFileSync(path.join(d, '.claude/skills/alpha/SKILL.md'), '---\nname: alpha\n---\nthe team\'s own\n');
  const r = apply(d, pack(BASE));
  assert.deepEqual(r.blocked, ['.claude/skills/alpha/']);
  assert.equal(read(d, '.claude/skills/alpha/SKILL.md'), '---\nname: alpha\n---\nthe team\'s own\n');
  assert.ok(!has(d, '.claude/skills/alpha/shared/x.md'), 'no file of ours lands inside the team skill');
  assert.ok(has(d, '.eos/core/tools/a.mjs'), 'the rest installs');
  assert.ok(!('.claude/skills/alpha/SKILL.md' in JSON.parse(read(d, MANIFEST)).files));
});

test('an untracked file at an installed path is kept, not overwritten', T, () => {
  const d = repo();
  fs.mkdirSync(path.join(d, '.eos/core/tools'), { recursive: true });
  fs.writeFileSync(path.join(d, '.eos/core/tools/a.mjs'), '// someone\'s\n');
  const r = apply(d, pack(BASE));
  assert.equal(status(r, '.eos/core/tools/a.mjs'), 'kept');
  assert.equal(read(d, '.eos/core/tools/a.mjs'), '// someone\'s\n');
});

test('the settings keep the team\'s keys and hooks; the install\'s own hooks are replaced, never duplicated', T, () => {
  const d = repo();
  fs.mkdirSync(path.join(d, '.claude'), { recursive: true });
  const team = { model: 'sonnet', permissions: { deny: ['Bash(rm -rf *)'] }, hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'echo team' }] }], PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'echo pre' }] }] } };
  fs.writeFileSync(path.join(d, '.claude/settings.json'), `${JSON.stringify(team, null, 2)}\n`);
  apply(d, pack(BASE));
  apply(d, pack({ ...BASE, '.eos/core/tools/a.mjs': '// a v2\n' }, '0.2.0'));
  const s = JSON.parse(read(d, '.claude/settings.json'));
  assert.equal(s.model, 'sonnet');
  assert.ok(s.permissions.deny.includes('Bash(rm -rf *)') && s.permissions.deny.includes('Bash(git push --force)'));
  assert.equal(s.hooks.SessionStart.length, 2);
  assert.equal(s.hooks.SessionStart[0].hooks[0].command, 'echo team');
  assert.equal(s.hooks.SessionStart.filter((e) => e.hooks[0].command.includes('/.eos/core/tools/')).length, 1);
  assert.equal(s.hooks.PreToolUse.length, 1);
  assert.equal(s.hooks.SessionEnd.length, 1);
});

test('an update removes the Write(path) deny rules an earlier version wrote and keeps the team\'s own rules (plan 093)', T, () => {
  const d = repo();
  apply(d, pack(BASE));
  const s0 = JSON.parse(read(d, '.claude/settings.json'));
  s0.permissions.deny.push('Write(./CODEOWNERS)', 'Write(./.claude/settings.json)', 'Write(./team/**)');
  fs.writeFileSync(path.join(d, '.claude/settings.json'), `${JSON.stringify(s0, null, 2)}\n`);
  const r = apply(d, pack(BASE, '0.1.1'));
  assert.equal(status(r, '.claude/settings.json'), 'update');
  const deny = JSON.parse(read(d, '.claude/settings.json')).permissions.deny;
  assert.deepEqual(deny.filter((x) => /^Write\(\.\/(CODEOWNERS|\.claude)/.test(x)), []);
  assert.ok(deny.includes('Write(./team/**)') && deny.includes('Edit(./CODEOWNERS)'));
  assert.equal(status(apply(d, pack(BASE, '0.1.1')), '.claude/settings.json'), 'unchanged');
});

test('an unreadable settings file stops the install before any write', T, () => {
  const d = repo();
  fs.mkdirSync(path.join(d, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(d, '.claude/settings.json'), '{ not json');
  const before = snapshot(d);
  stop(() => apply(d, pack(BASE)));
  assert.deepEqual(snapshot(d), before);
});

test('an older source is refused unless --force; the same version is fine', T, () => {
  const d = repo();
  apply(d, pack(BASE, '0.2.0'));
  const e = stop(() => apply(d, pack(BASE, '0.1.0')));
  assert.match(e.message, /older than the installed 0\.2\.0/);
  assert.equal(JSON.parse(read(d, MANIFEST)).version, '0.2.0');
  apply(d, pack(BASE, '0.1.0'), { force: true });
  assert.equal(JSON.parse(read(d, MANIFEST)).version, '0.1.0');
});

test('a checkout with CRLF line endings does not look edited', T, () => {
  const d = repo();
  apply(d, pack(BASE));
  const f = path.join(d, '.claude/skills/alpha/shared/x.md');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\n/g, '\r\n'));
  const r = apply(d, pack({ ...BASE, '.claude/skills/alpha/shared/x.md': 'x v2\n' }, '0.2.0'));
  assert.equal(status(r, '.claude/skills/alpha/shared/x.md'), 'update');
  assert.equal(r.conflicts.length, 0);
});

test('--dry-run writes nothing', T, () => {
  const d = repo();
  const before = snapshot(d);
  const r = apply(d, pack(BASE), { dryRun: true });
  assert.equal(r.changed, 4);
  assert.deepEqual(snapshot(d), before);
});

// --- sources and the command line ------------------------------------------------------------------------------------------
function packFolder(files, version = '0.1.0') { const out = path.join(tmp(), 'pack'); writePack(pack(files, version), out); return out; }

test('a pack folder is read back; a changed file or an unknown format stops it', T, () => {
  const dir = packFolder(BASE);
  assert.equal(readPackDir(dir).files.size, 3);
  fs.appendFileSync(path.join(dir, 'files/.eos/core/tools/a.mjs'), '// tampered\n');
  assert.match(stop(() => readPackDir(dir)).message, /does not match its hash/);
  const dir2 = packFolder(BASE);
  const meta = JSON.parse(fs.readFileSync(path.join(dir2, 'pack.json'), 'utf8')); meta.format = 99;
  fs.writeFileSync(path.join(dir2, 'pack.json'), JSON.stringify(meta));
  assert.match(stop(() => readPackDir(dir2)).message, /format 99/);
});

test('an update run by the installed copy says so when it replaced the installer itself, so its new version runs once more (plan 093)', T, () => {
  const d = repo(); const lines = [];
  const out = (s) => lines.push(s);
  const WITH = { ...BASE, '.eos/core/tools/init/init.mjs': '// init v1\n' };
  assert.equal(run(['install', '--from', packFolder(WITH)], { cwd: d, out }), 0);
  const installed = path.join(d, '.eos', 'core');
  lines.length = 0;
  assert.equal(run(['update', '--from', packFolder({ ...WITH, '.eos/core/tools/init/init.mjs': '// init v2\n' }, '0.1.1')], { cwd: d, out, core: installed }), 0);
  assert.ok(lines.some((l) => /installer itself changed/.test(l)), lines.join('\n'));
  lines.length = 0;
  assert.equal(run(['update', '--from', packFolder({ ...WITH, '.eos/core/tools/init/init.mjs': '// init v2\n', '.eos/core/tools/a.mjs': '// a v3\n' }, '0.1.2')], { cwd: d, out, core: installed }), 0);
  assert.ok(!lines.some((l) => /installer itself changed/.test(l)), 'no notice when the installer did not change');
});

test('install and update from a pack folder: update needs no --from once a git source is recorded; status reads the manifest', T, () => {
  const d = repo(); const lines = [];
  const out = (s) => lines.push(s);
  const NOCORE = path.join(tmp(), 'not-a-core'); // as if run from the repository's own .eos/core
  assert.equal(stop(() => run(['update', '--from', packFolder(BASE)], { cwd: d, out })).code, 1, 'no install yet');
  assert.equal(run(['install', '--from', packFolder(BASE)], { cwd: d, out }), 0);
  assert.equal(JSON.parse(read(d, MANIFEST)).source, 'local');
  assert.match(stop(() => run(['update'], { cwd: d, out, core: NOCORE })).message, /--from is needed|--from/, 'a local source is not recorded, so --from is asked for');
  assert.equal(run(['update', '--from', packFolder({ ...BASE, '.claude/skills/alpha/shared/x.md': 'x v2\n' }, '0.1.1')], { cwd: d, out }), 0);
  assert.equal(read(d, '.claude/skills/alpha/shared/x.md'), 'x v2\n');
  lines.length = 0;
  assert.equal(run(['status'], { cwd: d, out }), 0);
  assert.match(lines[0], /engineering-os 0\.1\.1 .*channel stable, source local, 3 files/);
});

test('--check exits 1 on drift and 0 when current; it writes nothing', T, () => {
  const d = repo(); const out = () => {};
  const src = packFolder(BASE);
  run(['install', '--from', src], { cwd: d, out });
  const before = snapshot(d);
  assert.equal(run(['update', '--check', '--from', src], { cwd: d, out }), 0);
  assert.equal(run(['update', '--check', '--from', packFolder({ ...BASE, '.eos/core/tools/a.mjs': '// a v2\n' }, '0.1.1')], { cwd: d, out }), 1);
  assert.deepEqual(snapshot(d), before);
});

test('an update with a kept file exits 1, so a script does not read it as done', T, () => {
  const d = repo(); const out = () => {};
  run(['install', '--from', packFolder(BASE)], { cwd: d, out });
  fs.writeFileSync(path.join(d, '.claude/skills/alpha/shared/x.md'), 'edited\n');
  assert.equal(run(['update', '--from', packFolder({ ...BASE, '.claude/skills/alpha/shared/x.md': 'x v2\n' }, '0.1.1')], { cwd: d, out }), 1);
});

test('a git source is cloned at the channel\'s ref: the tag stable, or the branch main for beta', T, () => {
  const src = repo();
  const pf = packFolder(BASE, '0.3.0');
  fs.cpSync(pf, path.join(src, 'pack-root'), { recursive: true });
  // The repository root holds pack.json and files/ (a published pack).
  for (const e of fs.readdirSync(path.join(src, 'pack-root'))) fs.renameSync(path.join(src, 'pack-root', e), path.join(src, e));
  fs.rmdirSync(path.join(src, 'pack-root'));
  git(src, 'add', '-A'); git(src, 'commit', '-q', '-m', 'release 0.3.0'); git(src, 'tag', 'stable');
  fs.writeFileSync(path.join(src, 'pack.json'), fs.readFileSync(path.join(src, 'pack.json'), 'utf8').replace('0.3.0', '0.4.0'));
  git(src, 'add', '-A'); git(src, 'commit', '-q', '-m', 'main moves on');
  const url = `file://${src.replace(/\\/g, '/')}`;
  assert.equal(classifySource(url).kind, 'git');
  assert.equal(loadPack({ from: url, channel: 'stable' }).version, '0.3.0');
  assert.equal(loadPack({ from: url, channel: 'beta' }).version, '0.4.0');
  git(src, 'tag', '-d', 'stable');
  assert.match(stop(() => loadPack({ from: url, channel: 'stable' })).message, /cannot fetch/);
});

test('a git source is recorded in the manifest, so a later update needs no --from', T, () => {
  const src = repo();
  const pf = packFolder(BASE, '0.3.0');
  for (const e of fs.readdirSync(pf)) fs.renameSync(path.join(pf, e), path.join(src, e));
  git(src, 'add', '-A'); git(src, 'commit', '-q', '-m', 'release'); git(src, 'tag', 'stable');
  const url = `file://${src.replace(/\\/g, '/')}`;
  const d = repo(); const out = () => {};
  assert.equal(run(['install', '--from', url], { cwd: d, out }), 0);
  assert.equal(JSON.parse(read(d, MANIFEST)).source, url);
  assert.equal(run(['update', '--check'], { cwd: d, out, core: path.join(tmp(), 'not-a-core') }), 0);
});

test('session-start prints the version and the rules, and appends EOS_CORE once to the env file', T, () => {
  const d = repo(); const out = () => {};
  const core = '.eos/core';
  const files = { ...BASE, [`${core}/rules/team.md`]: '# rules\nread $EOS_CORE/docs/x.md\n', [`${core}/tools/install/session-start.mjs`]: fs.readFileSync(path.join(import.meta.dirname, 'session-start.mjs'), 'utf8') };
  run(['install', '--from', packFolder(files)], { cwd: d, out });
  const envFile = path.join(tmp(), 'env.sh');
  const go = () => spawnSync(process.execPath, [path.join(d, core, 'tools/install/session-start.mjs')], { env: { ...process.env, CLAUDE_ENV_FILE: envFile }, encoding: 'utf8', windowsHide: true });
  const r = go(); go();
  assert.equal(r.status, 0);
  assert.match(r.stdout, /engineering-os 0\.1\.0 is installed in this repository/);
  assert.ok(r.stdout.includes(`read ${path.join(d, core).replace(/\\/g, '/')}/docs/x.md`), 'the rules name this install\'s own folder');
  assert.equal(fs.readFileSync(envFile, 'utf8'), `export EOS_CORE="${path.join(d, core).replace(/\\/g, '/')}"\n`);
});

// --- the findings of the independent review ---------------------------------------------------------------------------------
test('a file that is not the install\'s stays the team\'s on every run: it is never adopted, overwritten or removed', T, () => {
  const d = repo();
  fs.mkdirSync(path.join(d, '.eos/core/tools'), { recursive: true });
  fs.writeFileSync(path.join(d, '.eos/core/tools/a.mjs'), '// team\'s own\n');
  apply(d, pack(BASE));
  assert.ok(!('.eos/core/tools/a.mjs' in JSON.parse(read(d, MANIFEST)).files));
  const second = apply(d, pack(BASE));
  assert.equal(status(second, '.eos/core/tools/a.mjs'), 'kept');
  assert.equal(read(d, '.eos/core/tools/a.mjs'), '// team\'s own\n');
  const dropped = { ...BASE }; delete dropped['.eos/core/tools/a.mjs'];
  apply(d, pack(dropped, '0.2.0'));
  assert.equal(read(d, '.eos/core/tools/a.mjs'), '// team\'s own\n');
});

test('a path outside the three install folders, with .., absolute, with a backslash or through a link, is refused before any write', T, () => {
  for (const bad of ['../escaped.txt', '.claude/skills/../../escaped.txt', '.git/hooks/post-checkout', '/abs/x.md', 'C:/x.md', '.eos/core\\..\\x', '.claude/skills//x']) {
    const d = repo(); const before = snapshot(d);
    stop(() => apply(d, pack({ ...BASE, [bad]: 'x\n' })));
    assert.deepEqual(snapshot(d), before, bad);
  }
  const d = repo();
  fs.mkdirSync(path.join(d, '.eos')); fs.writeFileSync(path.join(d, MANIFEST), JSON.stringify({ format: 1, version: '0.1.0', rev: '', channel: 'stable', source: 'local', files: { '../victim.txt': hashOf(Buffer.from('v\n')) } }));
  fs.writeFileSync(path.join(path.dirname(d), 'victim.txt'), 'v\n');
  stop(() => apply(d, pack(BASE)));
  assert.equal(fs.readFileSync(path.join(path.dirname(d), 'victim.txt'), 'utf8'), 'v\n', 'a doctored manifest key deletes nothing');
  const elsewhere = tmp(); const e2 = repo();
  fs.mkdirSync(path.join(e2, '.claude'), { recursive: true });
  try { fs.symlinkSync(elsewhere, path.join(e2, '.claude/skills'), 'junction'); } catch { return; } // no link rights on this machine
  stop(() => apply(e2, pack(BASE)));
  assert.deepEqual(fs.readdirSync(elsewhere), [], 'nothing was written through the link');
});

test('a team hook in the same entry as the install\'s hook stays; a team hook of another shape stays', T, () => {
  const d = repo();
  fs.mkdirSync(path.join(d, '.claude'), { recursive: true });
  const shared = { hooks: [{ type: 'command', command: 'echo team' }, { type: 'command', command: HOOKS.SessionStart[0] }] };
  fs.writeFileSync(path.join(d, '.claude/settings.json'), JSON.stringify({ hooks: { SessionStart: [shared, { hooks: [{ type: 'command', command: 'node ./tools/mine.mjs' }] }] } }));
  apply(d, pack(BASE));
  const cmds = JSON.parse(read(d, '.claude/settings.json')).hooks.SessionStart.flatMap((e) => e.hooks.map((h) => h.command));
  assert.ok(cmds.includes('echo team') && cmds.includes('node ./tools/mine.mjs'));
  assert.equal(cmds.filter((c) => c === HOOKS.SessionStart[0]).length, 1);
});

test('--force never deletes a file the team edited that a new version stopped shipping', T, () => {
  const d = repo();
  apply(d, pack(BASE));
  fs.writeFileSync(path.join(d, '.eos/core/tools/a.mjs'), '// ours\n');
  const v2 = { ...BASE }; delete v2['.eos/core/tools/a.mjs'];
  apply(d, pack(v2, '0.2.0'), { force: true });
  assert.equal(read(d, '.eos/core/tools/a.mjs'), '// ours\n');
});

test('settings and manifest with CRLF line endings are not a change', T, () => {
  const d = repo();
  apply(d, pack(BASE));
  for (const f of ['.claude/settings.json', MANIFEST]) fs.writeFileSync(path.join(d, f), read(d, f).replace(/\n/g, '\r\n'));
  const r = apply(d, pack(BASE));
  assert.equal(r.changed, 0);
  assert.equal(status(r, MANIFEST), 'unchanged');
});

test('a team skill byte-identical to the pack\'s SKILL.md but holding other files is still blocked', T, () => {
  const d = repo();
  fs.mkdirSync(path.join(d, '.claude/skills/alpha'), { recursive: true });
  fs.writeFileSync(path.join(d, '.claude/skills/alpha/SKILL.md'), BASE['.claude/skills/alpha/SKILL.md']);
  fs.writeFileSync(path.join(d, '.claude/skills/alpha/mine.md'), 'team\n');
  assert.deepEqual(apply(d, pack(BASE)).blocked, ['.claude/skills/alpha/']);
  const e = repo(); // every file identical: a reinstall after the manifest was lost
  apply(e, pack(BASE)); fs.rmSync(path.join(e, MANIFEST));
  assert.deepEqual(apply(e, pack(BASE)).blocked, []);
});

test('settings that differ from the install\'s only in key order are not a change', T, () => {
  const d = repo();
  apply(d, pack(BASE));
  const s = JSON.parse(read(d, '.claude/settings.json'));
  const reordered = Object.fromEntries(Object.entries(s).reverse().map(([k, v]) => [k, isPlain(v) ? Object.fromEntries(Object.entries(v).reverse()) : v]));
  fs.writeFileSync(path.join(d, '.claude/settings.json'), `${JSON.stringify(reordered, null, 2)}\n`);
  const before = read(d, '.claude/settings.json');
  const r = apply(d, pack(BASE));
  assert.equal(status(r, '.claude/settings.json'), 'unchanged');
  assert.equal(read(d, '.claude/settings.json'), before, 'the team\'s file is not rewritten');
});
const isPlain = (v) => v && typeof v === 'object' && !Array.isArray(v);
