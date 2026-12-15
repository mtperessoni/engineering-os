// Plan 091: the repository layout of the real Core, and a run started from an installed copy (slices 1 and 4). Offline.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { packCore, repoPath } from './pack.mjs';
import { applyPack, MANIFEST } from './install.mjs';
import { runInit } from '../init/init.mjs';

const T = { timeout: 180000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
let pack;
before(() => { pack = packCore(); });
const text = (p) => pack.files.get(p).toString('utf8');
const paths = () => [...pack.files.keys()];
function scratch() {
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-pack-')));
  made.push(base);
  const dir = path.join(base, 'acme-web'); fs.mkdirSync(dir);
  git(dir, 'init', '-q', '-b', 'main'); git(dir, 'config', 'user.email', 'd@e.org'); git(dir, 'config', 'user.name', 'd');
  fs.writeFileSync(path.join(dir, 'README.md'), '# app\n'); git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'init');
  return dir;
}

test('the layout maps the plugin tree to .claude/ and .eos/core/, and drops the plugin-only files', T, () => {
  assert.equal(repoPath('skills/bug-resolution/SKILL.md'), '.claude/skills/bug-resolution/SKILL.md');
  assert.equal(repoPath('agents/eos-reviewer.md'), '.claude/agents/eos-reviewer.md');
  assert.equal(repoPath('tools/run-state/ledger.mjs'), '.eos/core/tools/run-state/ledger.mjs');
  for (const gone of ['.claude-plugin/plugin.json', 'hooks/hooks.json', 'tools/plugin/print-rules.mjs', 'INVENTORY.md']) assert.equal(repoPath(gone), null, gone);
  assert.ok(paths().includes('.claude/skills/bug-resolution/SKILL.md'));
  assert.ok(paths().includes('.claude/agents/eos-executor.md'));
  assert.ok(paths().includes('.eos/core/rules/team.md'));
  assert.ok(paths().includes('.eos/core/tools/install/install.mjs') && paths().includes('.eos/core/tools/install/session-start.mjs'));
  assert.ok(!paths().some((p) => /install\/pack\.mjs$|print-rules|INVENTORY|\.claude-plugin/.test(p)), 'no Core-only or plugin-only file');
  assert.ok(paths().some((p) => p.startsWith('.claude/skills/') && p.endsWith('/SKILL.md')));
  assert.deepEqual(pack.hooks.SessionStart.length + pack.hooks.SessionEnd.length, 2);
  for (const c of [...pack.hooks.SessionStart, ...pack.hooks.SessionEnd]) assert.ok(c.includes('$CLAUDE_PROJECT_DIR/.eos/core/tools/'), c);
});

test('the text speaks the repository: $EOS_CORE for the tools, agent types without the plugin namespace, no plugin variable', T, () => {
  for (const p of paths()) {
    if (!/\.(md|ya?ml|txt)$/.test(p)) continue;
    const t = text(p);
    assert.ok(!t.includes('${CLAUDE_PLUGIN_ROOT}'), `${p} still names the plugin root`);
    assert.ok(!/eos:eos-/.test(t), `${p} still namespaces an agent type`);
  }
  const skillText = paths().filter((p) => p.startsWith('.claude/skills/') && p.endsWith('.md')).map(text).join('\n');
  assert.match(skillText, /node "\$EOS_CORE\/tools\//);
  assert.match(text('.eos/core/rules/team.md'), /\$EOS_CORE\/docs\/standards\/working-defaults\.md/);
  assert.match(skillText, /(?<![\w:-])eos-(executor|investigator|reviewer)\b/);
});

test('every relative Markdown link of an installed skill or doc resolves inside the install', T, () => {
  const have = new Set(paths());
  const dead = [];
  for (const p of paths()) {
    if (!p.endsWith('.md') || !(p.startsWith('.claude/skills/') || p.startsWith('.eos/core/docs/'))) continue;
    const stripped = text(p).replace(/```[\s\S]*?```|`[^`\n]*`/g, '');
    for (const m of stripped.matchAll(/!?\[[^\]\n]*\]\(((?!https?:|mailto:|#)[^)\s#]+)(?:#[^)\s]*)?\)/g)) {
      const q = path.posix.normalize(path.posix.join(path.posix.dirname(p), m[1])).replace(/\/$/, '');
      if (!have.has(q) && ![...have].some((h) => h.startsWith(`${q}/`))) dead.push(`${p} -> ${m[1]}`);
    }
  }
  assert.deepEqual(dead.slice(0, 5), [], `${dead.length} dead link(s)`);
});

test('the pack is deterministic: building twice gives the same bytes', T, () => {
  const again = packCore();
  assert.deepEqual([...again.files.keys()], paths());
  for (const [p, buf] of again.files) assert.ok(buf.equals(pack.files.get(p)), p);
});

test('an install runs a skill\'s tools from a subfolder and from a second worktree, and the records land on the repository\'s branch', T, () => {
  const d = scratch();
  const r = runInit({ cwd: d, vault: 'in-repo', skills: 'repo', prefixes: ['ACM'], owners: ['@acme/leads'], platform: 'linux' });
  assert.equal(r.skills, 'repo');
  assert.ok(r.install.changed > 600);
  git(d, 'add', '-A'); git(d, 'commit', '-q', '-m', 'install eos');
  const env = { ...process.env, EOS_CORE: path.join(d, '.eos', 'core').replace(/\\/g, '/') };
  const sh = (cwd, ...args) => spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8', windowsHide: true });
  fs.mkdirSync(path.join(d, 'src', 'deep'), { recursive: true });
  const a = sh(path.join(d, 'src', 'deep'), path.join(env.EOS_CORE, 'tools/run-state/ledger.mjs'), 'new', 'bug-resolution', 'ACM-12', '--cwd', d);
  assert.equal(a.status, 0, a.stderr);
  const run = /^run: (.+)$/m.exec(a.stdout)[1];
  assert.ok(run.includes('/.git/eos-artifacts/tickets/ACM-12/runs/bug-resolution-'), run);
  assert.equal(sh(d, path.join(env.EOS_CORE, 'tools/run-state/ledger.mjs'), 'validate', run).status, 0);
  const wt = path.join(path.dirname(d), 'wt2');
  git(d, 'worktree', 'add', '-q', wt, '-b', 'second');
  const b = sh(wt, path.join(env.EOS_CORE, 'tools/run-state/ledger.mjs'), 'new', 'feature-development', 'ACM-13', '--cwd', wt);
  assert.equal(b.status, 0, b.stderr);
  const brief = sh(d, path.join(env.EOS_CORE, 'tools/run-log/log.mjs'), 'brief', 'ACM-12');
  assert.equal(brief.status, 0, brief.stderr);
  assert.match(brief.stdout, /ACM-12 · bug-resolution-\d{8}-[0-9a-f]{4}/);
  assert.ok(fs.existsSync(path.join(d, '.git', 'eos-artifacts', 'tickets', 'ACM-13', 'runs')), 'the second worktree writes to the same branch checkout');
});

test('the round trip: change one skill file in the source, update, and only that file (and the manifest) change', T, () => {
  const d = scratch();
  applyPack({ pack, root: d });
  const skill = '.claude/skills/bug-resolution/SKILL.md';
  const next = { ...pack, version: '0.1.1', files: new Map(pack.files) };
  next.files.set(skill, Buffer.from(`${text(skill)}\nA new line in the next release.\n`));
  const r = applyPack({ pack: next, root: d });
  assert.deepEqual(r.actions.filter((a) => !['unchanged'].includes(a.status)).map((a) => `${a.status} ${a.path}`).sort(), [`update ${MANIFEST}`, `update ${skill}`].sort());
  assert.match(fs.readFileSync(path.join(d, skill), 'utf8'), /A new line in the next release/);
});

test('--skills repo beside --vault external keeps the records out of the repository but the skills in it', T, () => {
  const d = scratch();
  runInit({ cwd: d, vault: 'external', skills: 'repo', platform: 'linux' });
  assert.ok(fs.existsSync(path.join(d, '.claude/skills/bug-resolution/SKILL.md')));
  assert.ok(fs.existsSync(path.join(d, '.eos/project.yaml')));
  assert.ok(!fs.existsSync(path.join(d, '.eos/README.md')), 'no in-repo knowledge tree');
  assert.equal(spawnSync('git', ['rev-parse', '--verify', '-q', 'refs/heads/eos-artifacts'], { cwd: d, windowsHide: true }).status, 1, 'no artifacts branch');
  assert.match(fs.readFileSync(path.join(d, '.claude/settings.json'), 'utf8'), /session-start\.mjs/);
});
