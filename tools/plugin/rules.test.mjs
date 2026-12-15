// Tests for tools/plugin/rules.mjs (plan 070 slice 6): the `team` rule profile filters rule lines by ID, never rewrites them.
// Offline; the real profile and rules are read from this checkout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseRules, readRules, loadProfile, checkProfile, filterRules, generateTeamRules, pluginDocPaths } from './rules.mjs';

const T = { timeout: 5000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');

const SOURCE = [
  '<!-- canary -->',
  'R-AAA-01: First rule, with `code` and a : colon.',
  'R-BBB-02: Second rule.',
  '',
  '| R-AAA-01 | table row, not a rule line |',
  'R-OLD-09: merged into R-BBB-02.',
  'R-MOV-08: moved to working-defaults §1 (a process default read on demand).',
  'R-CCC-03: Third rule.',
].join('\n');

test('parseRules takes the ID and the line of each rule line and skips table rows and merged IDs', T, () => {
  const rules = parseRules(SOURCE).filter((r) => !r.moved);
  assert.deepEqual(rules.map((r) => r.id), ['R-AAA-01', 'R-BBB-02', 'R-CCC-03']);
  assert.equal(rules[0].line, 'R-AAA-01: First rule, with `code` and a : colon.');
});

// Plan 085 review: an ID moved to docs/standards/working-defaults.md is an alias line the profile must still classify.
test('parseRules marks a moved ID, and checkProfile requires the profile to classify it', T, () => {
  const moved = parseRules(SOURCE).filter((r) => r.moved);
  assert.deepEqual(moved.map((r) => r.id), ['R-MOV-08']);
  const p = loadProfile('profile: t\nrules:\n  R-AAA-01: keep\n  R-BBB-02: keep\n  R-CCC-03: keep\n');
  assert.match(checkProfile(p, parseRules(SOURCE)).join('\n'), /R-MOV-08.*not classified/);
});

test('loadProfile reads keep and drop with its reason; a value that is neither fails', T, () => {
  const p = loadProfile('profile: t\npreamble: "hello"\nrules:\n  R-AAA-01: keep\n  R-BBB-02: "drop: owner only"\n');
  assert.equal(p.name, 't');
  assert.equal(p.rules.get('R-AAA-01').keep, true);
  assert.deepEqual(p.rules.get('R-BBB-02'), { keep: false, reason: 'owner only' });
  assert.throws(() => loadProfile('profile: t\nrules:\n  R-AAA-01: maybe\n'), /R-AAA-01/);
  assert.throws(() => loadProfile('profile: t\nrules:\n  R-AAA-01: "drop: "\n'), /reason/);
  assert.throws(() => loadProfile('rules:\n  R-AAA-01: keep\n'), /profile/);
});

test('loadProfile reads the playbooks left out of the plugin, each with a reason', T, () => {
  const p = loadProfile('profile: t\nexclude_playbooks:\n  owner-only: "the owner\'s cockpit"\nrules:\n  R-AAA-01: keep\n');
  assert.deepEqual([...p.excludePlaybooks], [['owner-only', "the owner's cockpit"]]);
  assert.deepEqual([...loadProfile('profile: t\nrules:\n  R-AAA-01: keep\n').excludePlaybooks], []);
  assert.throws(() => loadProfile('profile: t\nexclude_playbooks:\n  owner-only: ""\nrules:\n  R-AAA-01: keep\n'), /owner-only.*reason/);
});

test('the real team profile leaves out alert-resolution, housekeeping, cron and run-audit', T, () => {
  const profile = loadProfile(fs.readFileSync(path.join(CORE, 'profiles', 'team.yaml'), 'utf8'));
  for (const name of ['alert-resolution', 'housekeeping', 'cron', 'run-audit']) {
    assert.ok(profile.excludePlaybooks.get(name)?.length > 10, `${name} needs a reason`);
    assert.ok(fs.existsSync(path.join(CORE, 'playbooks', name, 'SKILL.md')), `${name} is a playbook of Core`);
  }
});

test('checkProfile reports a rule the profile does not list and a profile ID no rule has', T, () => {
  const rules = parseRules(SOURCE).filter((r) => !r.moved);
  const p = loadProfile('profile: t\npreamble: "x"\nrules:\n  R-AAA-01: keep\n  R-BBB-02: "drop: why"\n  R-ZZZ-99: keep\n');
  const problems = checkProfile(p, rules);
  assert.equal(problems.length, 2);
  assert.match(problems.join('\n'), /R-CCC-03.*not classified/);
  assert.match(problems.join('\n'), /R-ZZZ-99.*no rule/);
});

test('pluginDocPaths names a shipped doc from the plugin root, once, and leaves other and rooted paths alone', T, () => {
  const d = ['docs/standards/wd.md'];
  assert.equal(pluginDocPaths('R-X-01: see `docs/standards/wd.md` §1.', d), 'R-X-01: see `${CLAUDE_PLUGIN_ROOT}/docs/standards/wd.md` §1.');
  assert.equal(pluginDocPaths('a `$EOS_CORE/docs/standards/wd.md` b `docs/other.md` c `x/docs/standards/wd.md`', d), 'a `$EOS_CORE/docs/standards/wd.md` b `docs/other.md` c `x/docs/standards/wd.md`');
  const p = loadProfile('profile: t\nrules:\n  R-AAA-01: keep\n');
  assert.match(generateTeamRules(p, [{ id: 'R-AAA-01', line: 'R-AAA-01: `docs/standards/wd.md`' }], { docs: d }), /^R-AAA-01: `\$\{CLAUDE_PLUGIN_ROOT\}\/docs\/standards\/wd\.md`$/m);
});

test('filterRules keeps the listed rule lines byte for byte and in source order', T, () => {
  const rules = parseRules(SOURCE);
  const p = loadProfile('profile: t\npreamble: "x"\nrules:\n  R-CCC-03: keep\n  R-BBB-02: "drop: why"\n  R-AAA-01: keep\n');
  assert.deepEqual(filterRules(rules, p), ['R-AAA-01: First rule, with `code` and a : colon.', 'R-CCC-03: Third rule.']);
});

test('generateTeamRules marks itself generated, prints the preamble, then only kept lines', T, () => {
  const rules = parseRules(SOURCE);
  const p = loadProfile('profile: t\npreamble: "The owner is the developer."\nrules:\n  R-AAA-01: keep\n  R-BBB-02: "drop: why"\n  R-CCC-03: keep\n');
  const text = generateTeamRules(p, rules);
  assert.match(text, /^<!-- generated/);
  assert.match(text, /The owner is the developer\./);
  assert.match(text, /^R-AAA-01: /m);
  assert.doesNotMatch(text, /R-BBB-02/);
  assert.equal(text, generateTeamRules(p, rules), 'deterministic');
});

test('the real team profile classifies every rule of rules/*.md, every drop has a reason, and the output is a subset of the source', T, () => {
  const rules = readRules(path.join(CORE, 'rules'));
  // Plan 085: 16 always-loaded rules, 7 loaded on their trigger and 13 moved to the working defaults; merged IDs are no rules.
  assert.ok(rules.length >= 30, `found ${rules.length} rules`);
  assert.ok(rules.find((r) => r.id === 'R-AGT-02')?.moved, 'a moved ID is classified as a moved rule');
  const profile = loadProfile(fs.readFileSync(path.join(CORE, 'profiles', 'team.yaml'), 'utf8'));
  assert.deepEqual(checkProfile(profile, rules), []);
  const dropped = [...profile.rules].filter(([, v]) => !v.keep);
  assert.ok(dropped.length >= 2);
  for (const [id, v] of dropped) assert.ok(v.reason.length > 10, `${id} needs a reason`);
  const text = generateTeamRules(profile, rules);
  const sourceLines = new Set(rules.map((r) => r.line));
  const ruleLines = text.split('\n').filter((l) => /^R-[A-Z0-9]+-\d+: /.test(l));
  assert.equal(ruleLines.length, rules.length - dropped.length);
  for (const l of ruleLines) assert.ok(sourceLines.has(l), `not a source line: ${l.slice(0, 40)}`);
  assert.doesNotMatch(text, /^R-TOOL-01:/m);
  assert.match(text, /^R-SCOPE-01:/m);
  assert.match(text, /CODEOWNERS/);
});
