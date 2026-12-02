// Tests for tools/plugin/build.mjs (plan 070 slice 6): the Claude Code plugin generated from Core. Offline; builds this
// checkout into a temp folder.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { build, isSemver, EXCLUDED_TOOLS } from './build.mjs';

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

test('a bad version stops the build and writes nothing', T, () => {
  const core = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-core-'));
  fs.mkdirSync(path.join(core, 'plugin'));
  fs.writeFileSync(path.join(core, 'plugin', 'version.json'), '{"version":"1.0"}');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-plugin-out-'));
  assert.throws(() => build({ core, dist: out }), /semver/);
  assert.deepEqual(fs.readdirSync(out), []);
});

test('every playbook is a skill with its shared folder, disable-model-invocation and no $EOS_CORE left', T, () => {
  const playbooks = fs.readdirSync(path.join(CORE, 'playbooks'), { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(CORE, 'playbooks', d.name, 'SKILL.md'))).map((d) => d.name);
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
  assert.match(read('skills/feature-development/SKILL.md') + read('skills/run-audit/SKILL.md'), /\$\{CLAUDE_PLUGIN_ROOT\}\/tools\//);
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

test('agents are copied from agents/*.md', T, () => {
  const names = fs.readdirSync(path.join(CORE, 'agents')).filter((f) => f.endsWith('.md')).sort();
  assert.ok(names.length >= 3);
  assert.deepEqual(fs.readdirSync(path.join(P, 'agents')).sort(), names);
  for (const n of names) assert.equal(read(`agents/${n}`), fs.readFileSync(path.join(CORE, 'agents', n), 'utf8'));
});

test('tools carry the runtime tools and none of the tests, fixtures, cockpit or owner-only tools', T, () => {
  const files = [...walk(path.join(P, 'tools'))];
  for (const must of ['run-state/ledger.mjs', 'run-state/checks.mjs', 'run-log/log.mjs', 'which-lite.mjs', 'plugin/print-rules.mjs']) assert.ok(files.includes(must), must);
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
  assert.ok(!files.includes('plugin/build.mjs') && !files.includes('plugin/rules.mjs'), 'the build tooling stays in Core');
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
  assert.equal(out, text);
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
