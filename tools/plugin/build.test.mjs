// Tests for tools/plugin/build.mjs (plan 070 slice 6): the Claude Code plugin generated from Core. Offline; builds this
// checkout into a temp folder.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { build, isSemver, EXCLUDED_TOOLS, relinkMarkdown } from './build.mjs';

const T = { timeout: 60000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-'));
const P = path.join(dist, 'plugin');
const read = (rel) => fs.readFileSync(path.join(P, rel), 'utf8');
const json = (rel) => JSON.parse(read(rel));
function* walk(dir, rel = '') {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = path.join(rel, e.name).replace(/\\/g, '/');
    if (e.isDirectory()) yield* walk(dir, r); else yield r;
  }
}
const treeHash = (dir) => crypto.createHash('sha256').update([...walk(dir)].map((f) => f + fs.readFileSync(path.join(dir, f)).toString('base64')).join('\n')).digest('hex');
let result;
before(() => { result = build({ core: CORE, dist }); });

test('isSemver accepts MAJOR.MINOR.PATCH and nothing else', T, () => {
  for (const v of ['0.1.0', '1.20.3']) assert.ok(isSemver(v), v);
  for (const v of ['1.0', 'v1.0.0', '1.0.0-beta', '', undefined]) assert.ok(!isSemver(v), String(v));
});

test('plugin.json is named eos and carries the version of plugin/version.json', T, () => {
  const manifest = json('.claude-plugin/plugin.json');
  const { version } = JSON.parse(fs.readFileSync(path.join(CORE, 'plugin', 'version.json'), 'utf8'));
  assert.equal(manifest.name, 'eos');
  assert.equal(manifest.version, version);
  assert.ok(isSemver(manifest.version));
  assert.ok(manifest.description);
});

test('the plugin declares the MIT license and ships the LICENSE text of Core', T, () => {
  assert.equal(json('.claude-plugin/plugin.json').license, 'MIT');
  assert.equal(read('LICENSE'), fs.readFileSync(path.join(CORE, 'LICENSE'), 'utf8'));
  assert.match(read('LICENSE'), /^MIT License/);
});

test('a bad version stops the build and writes nothing', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-core-'));
  fs.mkdirSync(path.join(core, 'plugin'));
  fs.writeFileSync(path.join(core, 'plugin', 'version.json'), '{"version":"1.0"}');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-out-'));
  assert.throws(() => build({ core, dist: out }), /semver/);
  assert.deepEqual(fs.readdirSync(out), []);
});

const OWNER_ONLY = ['alert-resolution', 'housekeeping', 'cron', 'run-audit'];

test('the owner-only playbooks of the profile are not skills, and no remaining skill points at a tool the plugin lacks', T, () => {
  const skills = fs.readdirSync(path.join(P, 'skills'));
  for (const n of OWNER_ONLY) assert.ok(!skills.includes(n), `${n} must not ship`);
  // The Vault sync and the term-list derive are the owner's tools: the plugin's copy of the text no longer names them (see the
  // mode-aware test below), so every tool a skill names must ship.
  // Plan 085 review: any shipped text's `${CLAUDE_PLUGIN_ROOT}/tools/…` or `…/docs/…` path, of any extension, must ship
  // (the working defaults the rules moved to are read there).
  const lacking = [];
  for (const f of walk(P)) {
    if (!/\.md$/.test(f)) continue;
    for (const m of read(f).matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/((?:tools|docs)\/[A-Za-z0-9_./-]*[A-Za-z0-9_])/g)) if (!fs.existsSync(path.join(P, m[1]))) lacking.push(`${f}: ${m[1]}`);
  }
  assert.deepEqual([...new Set(lacking.map((l) => l.replace(/^[^:]+: /, '')))], []);
  assert.deepEqual(lacking, []);
  // Plan 093: a bare `tools/...` script named in shipped text (a limit's holder, a command) must ship too. A Core test that
  // pins a template, and the generator a generated file names, are Core's provenance and stay allowed.
  const named = new Set();
  for (const f of walk(P)) {
    if (!/\.md$/.test(f) || f === 'INVENTORY.md') continue;
    for (const m of read(f).matchAll(/(?<![\w./}-])tools\/([\w./-]*\w\.(?:mjs|js|json|tsv))/g)) {
      if (/\.test\.mjs$/.test(m[1]) || m[1] === 'plugin/build.mjs') continue;
      if (!fs.existsSync(path.join(P, 'tools', m[1]))) named.add(`tools/${m[1]} (${f})`);
    }
  }
  assert.deepEqual([...named], [], 'shipped text names a Core-only tool');
  // The ask and deny rules a team session has are the install's .claude/settings.json, not the owner's rules index; the
  // owner's git guard hook is named only as missing (review of plan 093: it was also named without its folder).
  for (const f of walk(P)) {
    if (!/\.md$/.test(f)) continue;
    assert.doesNotMatch(read(f), /guard\.mjs/, f);
    if (/^skills\/[^/]+\/SKILL\.md$/.test(f)) assert.doesNotMatch(read(f).split(/\r?\n---/)[0], /run-audit/, `${f}: routes to a playbook the plugin leaves out`);
    assert.doesNotMatch(read(f), /ask rules? [^.;]{0,60}`rules\/index\.md`|do(?:es)? not see \(`rules\/index\.md`\)|prompt for each \(`rules\/index\.md`\)/, f);
    assert.doesNotMatch(read(f), /rules\/index\.md`, "Rules loaded on their trigger"/, f);
  }
  for (const dir of ['alerts', 'housekeeping', 'cron', 'vault']) assert.ok(!fs.existsSync(path.join(P, 'tools', dir)), `tools/${dir}`);
});

test('a playbook the profile excludes is left out of a fixture build', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-core-'));
  for (const d of ['plugin', 'rules', 'profiles', 'tools/plugin', 'playbooks/keep', 'playbooks/owner-only']) fs.mkdirSync(path.join(core, d), { recursive: true });
  fs.writeFileSync(path.join(core, 'plugin', 'version.json'), '{"version":"0.0.1"}');
  fs.writeFileSync(path.join(core, 'rules', 'core.md'), 'R-AAA-01: one.\n');
  fs.writeFileSync(path.join(core, 'profiles', 'team.yaml'), 'profile: team\npreamble: "p"\nexclude_playbooks:\n  owner-only: "the owner\'s alone"\nrules:\n  R-AAA-01: keep\n');
  fs.copyFileSync(path.join(CORE, 'tools', 'plugin', 'print-rules.mjs'), path.join(core, 'tools', 'plugin', 'print-rules.mjs'));
  for (const n of ['keep', 'owner-only']) fs.writeFileSync(path.join(core, 'playbooks', n, 'SKILL.md'), `---\nname: ${n}\ndescription: d\n---\nbody\n`);
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-out-'));
  assert.equal(build({ core, dist: out }).skills, 1);
  assert.deepEqual(fs.readdirSync(path.join(out, 'plugin', 'skills')), ['keep']);
  fs.writeFileSync(path.join(core, 'profiles', 'team.yaml'), 'profile: team\npreamble: "p"\nexclude_playbooks:\n  nope: "why not"\nrules:\n  R-AAA-01: keep\n');
  assert.throws(() => build({ core, dist: out }), /nope/);
});

test('start-work routes no task to a playbook the plugin leaves out, and keeps every other route', T, () => {
  const skill = read('skills/start-work/SKILL.md');
  for (const n of OWNER_ONLY) assert.doesNotMatch(skill, new RegExp(`\`${n}\``), n);
  const source = fs.readFileSync(path.join(CORE, 'playbooks', 'start-work', 'SKILL.md'), 'utf8');
  const rows = (t) => t.split(/\r?\n/).filter((l) => /^\|.*\|\s*`[a-z-]+`\s*\|\s*$/.test(l)).length;
  assert.equal(rows(skill), rows(source) - OWNER_ONLY.length);
  assert.match(skill, /`feature-development`/);
});

test('a fixture start-work loses the rows of the excluded playbooks only', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-core-'));
  for (const d of ['plugin', 'rules', 'profiles', 'tools/plugin', 'playbooks/start-work', 'playbooks/owner-only']) fs.mkdirSync(path.join(core, d), { recursive: true });
  fs.writeFileSync(path.join(core, 'plugin', 'version.json'), '{"version":"0.0.1"}');
  fs.writeFileSync(path.join(core, 'rules', 'core.md'), 'R-AAA-01: one.\n');
  fs.writeFileSync(path.join(core, 'profiles', 'team.yaml'), 'profile: team\npreamble: "p"\nexclude_playbooks:\n  owner-only: "the owner\'s alone"\nrules:\n  R-AAA-01: keep\n');
  fs.copyFileSync(path.join(CORE, 'tools', 'plugin', 'print-rules.mjs'), path.join(core, 'tools', 'plugin', 'print-rules.mjs'));
  fs.writeFileSync(path.join(core, 'playbooks', 'owner-only', 'SKILL.md'), '---\nname: owner-only\ndescription: d\n---\nbody\n');
  fs.writeFileSync(path.join(core, 'playbooks', 'start-work', 'SKILL.md'), '---\nname: start-work\ndescription: d\n---\n| Task | Playbook |\n|---|---|\n| A bug | `bug-resolution` |\n| Owner chores, see `owner-only` for details | `owner-only` |\n\nA row with `owner-only` in prose stays.\n\nA draft playbook (every draft one, `tools/install-skill.mjs`) runs by its command. A push is held by the ask rules `rules/index.md` lists under R-OUT-01.\n');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-out-'));
  build({ core, dist: out });
  const text = fs.readFileSync(path.join(out, 'plugin', 'skills', 'start-work', 'SKILL.md'), 'utf8');
  assert.match(text, /\| A bug \| `bug-resolution` \|/);
  assert.doesNotMatch(text, /Owner chores/);
  assert.match(text, /A row with `owner-only` in prose stays\./);
});

test('the plugin copy of the sync step and of the project registration names no owner-only Vault tool and says which mode it is for', T, () => {
  for (const f of walk(P)) {
    if (!f.startsWith('skills/') || !/\.md$/.test(f)) continue;
    assert.doesNotMatch(read(f), /vault-sync\.mjs|terms-derive\.mjs/, f);
  }
  const dod = read('skills/feature-development/shared/dod.md');
  assert.match(dod, /`external` mode[^.]*owner's Vault/);
  assert.match(dod, /artifacts\/sync\.mjs/);
  const start = read('skills/product/references/start.md');
  assert.match(start, /tools\/init\/init\.mjs/);
  // The source text keeps the owner's version: the edit is the plugin copy's alone.
  assert.match(fs.readFileSync(path.join(CORE, 'playbooks', '_shared', 'dod.md'), 'utf8'), /vault-sync\.mjs/);
});

test('a plugin text edit whose anchor is gone from the source stops the build', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-core-'));
  for (const d of ['plugin', 'rules', 'profiles', 'tools/plugin', 'playbooks/keep', 'playbooks/_shared']) fs.mkdirSync(path.join(core, d), { recursive: true });
  fs.writeFileSync(path.join(core, 'plugin', 'version.json'), '{"version":"0.0.1"}');
  fs.writeFileSync(path.join(core, 'rules', 'core.md'), 'R-AAA-01: one.\n');
  fs.writeFileSync(path.join(core, 'profiles', 'team.yaml'), 'profile: team\npreamble: "p"\nrules:\n  R-AAA-01: keep\n');
  fs.copyFileSync(path.join(CORE, 'tools', 'plugin', 'print-rules.mjs'), path.join(core, 'tools', 'plugin', 'print-rules.mjs'));
  fs.writeFileSync(path.join(core, 'playbooks', 'keep', 'SKILL.md'), '---\nname: keep\ndescription: d\n---\nbody\n');
  fs.writeFileSync(path.join(core, 'playbooks', '_shared', 'dod.md'), '# dod\n\n6. Sync the records, reworded.\n');
  assert.throws(() => build({ core, dist: fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-out-')) }), /dod\.md/);
});

test('a holder edit applied wherever it ships stops the build when its Core file no longer holds the sentence (plan 093)', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-core-'));
  for (const d of ['plugin', 'rules', 'profiles', 'tools/plugin', 'playbooks/keep', 'playbooks/_shared']) fs.mkdirSync(path.join(core, d), { recursive: true });
  fs.writeFileSync(path.join(core, 'plugin', 'version.json'), '{"version":"0.0.1"}');
  fs.writeFileSync(path.join(core, 'rules', 'core.md'), 'R-AAA-01: one.\n');
  fs.writeFileSync(path.join(core, 'profiles', 'team.yaml'), 'profile: team\npreamble: "p"\nrules:\n  R-AAA-01: keep\n');
  fs.copyFileSync(path.join(CORE, 'tools', 'plugin', 'print-rules.mjs'), path.join(core, 'tools', 'plugin', 'print-rules.mjs'));
  fs.writeFileSync(path.join(core, 'playbooks', 'keep', 'SKILL.md'), '---\nname: keep\ndescription: d\n---\nbody\n');
  fs.writeFileSync(path.join(core, 'playbooks', '_shared', 'host-bitbucket.md'), '# host\n\nThe API calls run from a script, reworded.\n');
  assert.throws(() => build({ core, dist: fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-out-')) }), /host-bitbucket\.md no longer holds/);
});

test('every playbook the profile keeps is a skill with its shared folder, disable-model-invocation and no $EOS_CORE left', T, () => {
  const playbooks = fs.readdirSync(path.join(CORE, 'playbooks'), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(CORE, 'playbooks', d.name, 'SKILL.md')) && !OWNER_ONLY.includes(d.name)).map((d) => d.name);
  assert.ok(playbooks.length >= 10);
  assert.deepEqual(fs.readdirSync(path.join(P, 'skills')).sort(), playbooks.sort());
  for (const name of playbooks) {
    const skill = read(`skills/${name}/SKILL.md`);
    assert.match(skill.split(/\r?\n---/)[0], /^disable-model-invocation: true$/m, name);
    assert.match(skill, /eos-source-sha256/, name);
    assert.ok(fs.existsSync(path.join(P, 'skills', name, 'shared', 'run-contract.md')) || fs.existsSync(path.join(P, 'skills', name, 'shared')), `${name} shared`);
  }
  for (const f of walk(P)) {
    if (!f.startsWith('skills/') || !/\.(md|ya?ml)$/.test(f)) continue;
    assert.doesNotMatch(read(f), /\$EOS_CORE|\$\{EOS_CORE\}/, `${f} still names $EOS_CORE`);
  }
  assert.match(read('skills/pr-feedback/SKILL.md') + read('skills/start-work/SKILL.md'), /\$\{CLAUDE_PLUGIN_ROOT\}\/tools\//);
});

test('a playbook of an invocable maturity still gets disable-model-invocation', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-core-'));
  fs.mkdirSync(path.join(core, 'plugin'));
  fs.writeFileSync(path.join(core, 'plugin', 'version.json'), '{"version":"0.0.1"}');
  fs.mkdirSync(path.join(core, 'playbooks', 'demo'), { recursive: true });
  fs.writeFileSync(path.join(core, 'playbooks', 'demo', 'SKILL.md'), '---\nname: demo\ndescription: d\nmetadata:\n  eos-maturity: stable\n---\nRun $EOS_CORE/tools/x.mjs\n');
  fs.mkdirSync(path.join(core, 'rules'));
  fs.mkdirSync(path.join(core, 'profiles'));
  fs.writeFileSync(path.join(core, 'rules', 'core.md'), 'R-AAA-01: one.\n');
  fs.writeFileSync(path.join(core, 'profiles', 'team.yaml'), 'profile: team\npreamble: "p"\nrules:\n  R-AAA-01: keep\n');
  fs.mkdirSync(path.join(core, 'tools', 'plugin'), { recursive: true });
  fs.copyFileSync(path.join(CORE, 'tools', 'plugin', 'print-rules.mjs'), path.join(core, 'tools', 'plugin', 'print-rules.mjs'));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-out-'));
  build({ core, dist: out });
  const text = fs.readFileSync(path.join(out, 'plugin', 'skills', 'demo', 'SKILL.md'), 'utf8');
  assert.match(text, /^---\ndisable-model-invocation: true\n/);
  assert.match(text, /\$\{CLAUDE_PLUGIN_ROOT\}\/tools\/x\.mjs/);
});

test('agents are copied from agents/*.md, their name key unchanged', T, () => {
  const names = fs.readdirSync(path.join(CORE, 'agents')).filter((f) => f.endsWith('.md')).sort();
  assert.ok(names.length >= 3);
  assert.deepEqual(fs.readdirSync(path.join(P, 'agents')).sort(), names);
  for (const n of names) {
    const src = fs.readFileSync(path.join(CORE, 'agents', n), 'utf8');
    const built = read(`agents/${n}`);
    assert.equal(built.split(/\r?\n---/)[0], src.split(/\r?\n---/)[0], `${n} frontmatter`);
    assert.match(built, new RegExp(`^name: ${n.replace(/\.md$/, '')}$`, 'm'));
  }
});

test('no dispatch line of the plugin names a shipped agent type without the eos: namespace', T, () => {
  const types = fs.readdirSync(path.join(CORE, 'agents')).filter((f) => f.endsWith('.md')).map((f) => f.replace(/\.md$/, ''));
  assert.ok(types.length >= 3);
  const bare = []; let namespaced = 0;
  for (const f of walk(P)) {
    if (!/^(skills|agents)\//.test(f) || !/\.(md|ya?ml|txt)$/.test(f)) continue;
    read(f).split(/\r?\n/).forEach((line, i) => {
      if (/^name: /.test(line)) return; // the agent's own frontmatter name
      for (const t of types) for (const m of line.matchAll(new RegExp(`${t}(?![\\w-])`, 'g'))) {
        const before = line.slice(0, m.index);
        if (before.endsWith('eos:')) { namespaced++; continue; }
        if (/[/\w.-]$/.test(before)) continue; // a file name such as agents/<type>.md
        bare.push(`${f}:${i + 1}: ${line.slice(Math.max(0, m.index - 30), m.index + t.length)}`);
      }
    });
  }
  assert.deepEqual(bare, []);
  assert.ok(namespaced > 20, `rewrote ${namespaced} dispatches`);
  assert.match(read('skills/feature-development/shared/review-brief.md'), /of type `eos:eos-reviewer`/);
});

test('the agent rewrite takes every agents/*.md name, in a fixture too', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-core-'));
  for (const d of ['plugin', 'rules', 'profiles', 'tools/plugin', 'playbooks/pb', 'agents']) fs.mkdirSync(path.join(core, d), { recursive: true });
  fs.writeFileSync(path.join(core, 'plugin', 'version.json'), '{"version":"0.0.1"}');
  fs.writeFileSync(path.join(core, 'rules', 'core.md'), 'R-AAA-01: one.\n');
  fs.writeFileSync(path.join(core, 'profiles', 'team.yaml'), 'profile: team\npreamble: "p"\nrules:\n  R-AAA-01: keep\n');
  fs.copyFileSync(path.join(CORE, 'tools', 'plugin', 'print-rules.mjs'), path.join(core, 'tools', 'plugin', 'print-rules.mjs'));
  fs.writeFileSync(path.join(core, 'agents', 'eos-scout.md'), '---\nname: eos-scout\ndescription: d\n---\nYou are eos-scout; hand the rest to eos-scout-two or an eos-reviewer.\n');
  fs.writeFileSync(path.join(core, 'playbooks', 'pb', 'SKILL.md'), '---\nname: pb\ndescription: d\n---\nDispatch one `eos-scout`, see agents/eos-scout.md.\n');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-out-'));
  build({ core, dist: out });
  const skill = fs.readFileSync(path.join(out, 'plugin', 'skills', 'pb', 'SKILL.md'), 'utf8');
  assert.match(skill, /Dispatch one `eos:eos-scout`, see agents\/eos-scout\.md\./);
  const agent = fs.readFileSync(path.join(out, 'plugin', 'agents', 'eos-scout.md'), 'utf8');
  assert.match(agent, /^name: eos-scout$/m);
  assert.match(agent, /You are eos:eos-scout; hand the rest to eos-scout-two or an eos-reviewer\./);
});

test('tools carry the runtime tools and none of the tests, fixtures, cockpit or owner-only tools', T, () => {
  const files = [...walk(path.join(P, 'tools'))];
  // product-ticket's quality gate runs its checker at run time (plan 086 S4: it moved out of evals/, which never ships).
  for (const must of ['run-state/ledger.mjs', 'run-state/checks.mjs', 'run-log/log.mjs', 'which-lite.mjs', 'plugin/print-rules.mjs', 'product-ticket/check.mjs']) assert.ok(files.includes(must), must);
  for (const f of files) {
    assert.doesNotMatch(f, /\.test\.mjs$/, f);
    assert.doesNotMatch(f, /(^|\/)(fixtures?|test)\//, f);
  }
  // The cockpit ships only the few files run-log and eval import (its price table, progress model and sources), never its server or web app.
  for (const ex of EXCLUDED_TOOLS.filter((x) => x !== 'cockpit')) assert.ok(!files.some((f) => f === ex || f.startsWith(`${ex}/`)), `${ex} must not ship`);
  const cockpit = files.filter((f) => f.startsWith('cockpit/'));
  assert.ok(cockpit.length > 0 && cockpit.length < 20, `cockpit files: ${cockpit.length}`);
  assert.ok(!files.some((f) => /^cockpit\/(serve|model|web|vscode-bridge)/.test(f)));
  assert.ok(cockpit.includes('cockpit/prices.mjs'));
  for (const ex of ['cockpit', 'alerts', 'hooks', 'vault', 'cron', 'housekeeping']) assert.ok(EXCLUDED_TOOLS.includes(ex), ex);
  // Plan 093: tools no shipped skill, hook or tool runs.
  for (const ex of ['eval/runner.mjs', 'eval/calibrate.mjs', 'run-log/outcomes.mjs', 'lib/terms.mjs', 'run-state/derive.mjs', 'playbooks/tool-terms.mjs', 'playbooks/phase.mjs', 'playbooks/start-load.mjs']) assert.ok(!files.includes(ex), `${ex} must not ship`);
  assert.ok(!files.includes('plugin/build.mjs') && !files.includes('plugin/rules.mjs'), 'the build tooling stays in Core');
});

test('relinkMarkdown keeps a link that resolves, points one at the shipped copy, unlinks the rest, and skips code', T, () => {
  const byCore = new Map([['docs/standards/wd.md', ['docs/standards/wd.md']], ['playbooks/_shared/b.md', ['skills/a/shared/b.md', 'skills/z/shared/b.md']]]);
  const shipped = new Set(['docs/standards/wd.md', 'skills/a/shared/b.md', 'skills/z/shared/b.md', 'skills/z/shared/c.md']);
  const text = '[c](c.md) [wd](../../docs/standards/wd.md#6-x) [gone](../../docs/decisions/A.md) `[k](../../x.md)`';
  assert.equal(relinkMarkdown(text, { rel: 'skills/z/shared/b.md', from: 'playbooks/_shared/b.md', byCore, shipped }),
    '[c](c.md) [wd](../../../docs/standards/wd.md#6-x) gone `[k](../../x.md)`');
  assert.equal(relinkMarkdown('[b](../../playbooks/_shared/b.md)', { rel: 'docs/standards/wd.md', from: 'docs/standards/wd.md', byCore, shipped }),
    '[b](../../skills/a/shared/b.md)');
});

// Plan 085 review: a relative Markdown link in a shipped text resolves inside the plugin; one whose Core target does not
// ship is unlinked (its text stays), and one to a shipped Core doc points at the plugin's copy.
test('every relative link of a shipped Markdown file resolves inside the plugin, the working defaults included', T, () => {
  const dead = [];
  for (const f of walk(P)) {
    if (!/\.md$/.test(f)) continue;
    const text = read(f).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
    for (const m of text.matchAll(/\]\(((?!https?:|mailto:|#)[^)\s#]+)(?:#[^)\s]*)?\)/g)) {
      if (!fs.existsSync(path.resolve(P, path.dirname(f), m[1]))) dead.push(`${f} -> ${m[1]}`);
    }
  }
  assert.deepEqual(dead, []);
  assert.ok(fs.existsSync(path.join(P, 'docs', 'standards', 'working-defaults.md')), 'the working defaults ship');
  assert.match(read('skills/bug-resolution/shared/browser-testing.md'), /\(working-defaults §8\)/); // plan 099: the browser file is one page that names the defaults, with no link
  assert.match(read('rules/team.md'), /^R-AGT-02: moved to `\$\{CLAUDE_PLUGIN_ROOT\}\/docs\/standards\/working-defaults\.md` §3 /m);
});

test('every relative import of a shipped script resolves inside the plugin', T, () => {
  const missing = [];
  for (const f of walk(path.join(P, 'tools'))) {
    if (!f.endsWith('.mjs')) continue;
    const text = read(`tools/${f}`);
    for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
      if (!fs.existsSync(path.resolve(P, 'tools', path.dirname(f), m[1]))) missing.push(`${f} -> ${m[1]}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('hooks.json holds the SessionStart rules hook and the SessionEnd run-log hook, nothing else', T, () => {
  const { hooks } = json('hooks/hooks.json');
  assert.deepEqual(Object.keys(hooks).sort(), ['SessionEnd', 'SessionStart']);
  const commands = Object.values(hooks).flatMap((e) => e.flatMap((x) => x.hooks.map((h) => h.command)));
  assert.equal(commands.length, 2);
  assert.match(hooks.SessionStart[0].hooks[0].command, /\$\{CLAUDE_PLUGIN_ROOT\}\/tools\/plugin\/print-rules\.mjs/);
  assert.match(hooks.SessionEnd[0].hooks[0].command, /\$\{CLAUDE_PLUGIN_ROOT\}\/tools\/run-log\/log\.mjs" hook$/);
  for (const e of Object.values(hooks).flat()) for (const h of e.hooks) assert.equal(h.type, 'command');
});

test('rules/team.md is generated from the profile and the SessionStart script prints it', T, async () => {
  const text = read('rules/team.md');
  assert.match(text, /^R-SCOPE-01:/m);
  assert.doesNotMatch(text, /^R-TOOL-01:/m);
  const { execFileSync } = await import('node:child_process');
  const out = execFileSync(process.execPath, [path.join(P, 'tools', 'plugin', 'print-rules.mjs')], { encoding: 'utf8', timeout: 10000, windowsHide: true });
  // Plan 085 review 2: a rule line names a shipped doc through the plugin root, which the hook prints as the plugin's own
  // folder, so a team session never reads the developer's repository for it.
  assert.doesNotMatch(text, /(?<!\/)docs\/standards\/working-defaults\.md/, 'no bare path in team.md');
  assert.match(text, /^R-SCOPE-01:[^\n]*`\$\{CLAUDE_PLUGIN_ROOT\}\/docs\/standards\/working-defaults\.md` §1/m);
  assert.match(text, /^R-AGT-02: moved to `\$\{CLAUDE_PLUGIN_ROOT\}\/docs\/standards\/working-defaults\.md` §3 /m);
  const abs = P.replace(/\\/g, '/');
  assert.equal(out, text.split('${CLAUDE_PLUGIN_ROOT}').join(abs));
  assert.ok(fs.existsSync(path.join(P, 'docs', 'standards', 'working-defaults.md')));
});

test('INVENTORY.md lists each hook command and each script the plugin can execute, with its hash', T, () => {
  const inv = read('INVENTORY.md');
  for (const e of Object.values(json('hooks/hooks.json').hooks).flat()) for (const h of e.hooks) assert.ok(inv.includes(h.command), h.command);
  const scripts = [...walk(P)].filter((f) => /\.(mjs|js|cjs|sh|ps1|ts)$/.test(f));
  assert.ok(scripts.length > 20);
  for (const f of scripts) {
    assert.ok(inv.includes(`\`${f}\``), `${f} missing from the inventory`);
    assert.ok(inv.includes(crypto.createHash('sha256').update(fs.readFileSync(path.join(P, f))).digest('hex')), `${f} hash`);
  }
  assert.match(inv, /allowed-tools|Agents/);
});

test('the marketplace file names the plugin and its source', T, () => {
  const m = JSON.parse(fs.readFileSync(path.join(dist, 'marketplace', '.claude-plugin', 'marketplace.json'), 'utf8'));
  assert.ok(m.name);
  assert.equal(m.plugins.length, 1);
  assert.equal(m.plugins[0].name, 'eos');
  assert.equal(m.plugins[0].source, './');
});

test('the build is deterministic and reports its counts', T, () => {
  const first = treeHash(dist);
  const again = build({ core: CORE, dist });
  assert.equal(treeHash(dist), first);
  assert.equal(again.skills, result.skills);
  assert.ok(result.skills >= 10 && result.tools > 20);
});
