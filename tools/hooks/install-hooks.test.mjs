// Offline tests for tools/hooks/install-hooks.mjs (plan 076 slice 6, decision 1): Core's shell guard registered as a
// PreToolUse hook of a Claude profile. Every test names its own settings file under a temp folder; none reads or writes the
// owner's real profile.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { HOOKS, ASK, askRules, defaultSettings, mergeHooks } from './install-hooks.mjs';

const T = { timeout: 30000 };
const SCRIPT = path.join(import.meta.dirname, 'install-hooks.mjs');
const CORE = path.resolve(import.meta.dirname, '..', '..');
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-install-hooks-')); made.push(d); return d; };
const cli = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', windowsHide: true });
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const guardEntries = (s) => (s.hooks?.PreToolUse ?? []).filter((e) => e.hooks.some((h) => /tools\/hooks\/guard\.mjs/.test(h.command)));

const OWN = {
  env: { X: '1' },
  hooks: {
    PreToolUse: [
      { matcher: 'Bash', hooks: [{ type: 'command', command: 'rtk hook claude' }] },
      { matcher: 'Bash|PowerShell|Write|Edit', hooks: [{ type: 'command', command: 'node "/core/tools/hooks/account-guard.mjs"', timeout: 20 }] },
    ],
    SessionEnd: [{ hooks: [{ type: 'command', command: 'node x' }] }],
  },
};

test('the hooks installed: the guard on the shell tools, the tier check on the session, model and prompt events', T, () => {
  assert.deepEqual(HOOKS.map((h) => [h.event, h.matcher, h.script]), [
    ['PreToolUse', 'Bash|PowerShell', 'tools/hooks/guard.mjs'],
    ['SessionStart', undefined, 'tools/hooks/tier-check.mjs'],
    ['PostModelSwitch', undefined, 'tools/hooks/tier-check.mjs'],
    ['UserPromptSubmit', undefined, 'tools/hooks/tier-check.mjs'],
  ]);
});

test('merge adds the tier check once per event, with no matcher, beside the events\' other hooks, and is idempotent', T, () => {
  const tier = (s, ev) => (s.hooks?.[ev] ?? []).filter((e) => e.hooks.some((h) => /tools\/hooks\/tier-check\.mjs/.test(h.command)));
  const first = mergeHooks(structuredClone(OWN), '/core');
  for (const ev of ['SessionStart', 'PostModelSwitch', 'UserPromptSubmit']) {
    const t = tier(first.settings, ev);
    assert.equal(t.length, 1, ev);
    assert.equal('matcher' in t[0], false, `${ev}: no matcher`);
    assert.equal(t[0].hooks[0].command, 'node "/core/tools/hooks/tier-check.mjs"');
  }
  assert.deepEqual(first.settings.hooks.SessionEnd, OWN.hooks.SessionEnd, 'another event\'s hooks stay');
  const again = mergeHooks(structuredClone(first.settings), '/core');
  assert.equal(again.changed, false);
  const moved = mergeHooks(structuredClone(first.settings), '/new/core');
  assert.equal(tier(moved.settings, 'UserPromptSubmit').length, 1);
  assert.equal(tier(moved.settings, 'UserPromptSubmit')[0].hooks[0].command, 'node "/new/core/tools/hooks/tier-check.mjs"');
  const shared = { hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'node other.mjs' }, { type: 'command', command: 'node "/old/tools/hooks/tier-check.mjs"' }] }] } };
  const kept = mergeHooks(shared, '/core').settings.hooks.SessionStart;
  assert.equal(kept.length, 1, 'an entry with no matcher covers the event: updated in place');
  assert.deepEqual(kept[0].hooks.map((h) => h.command), ['node other.mjs', 'node "/core/tools/hooks/tier-check.mjs"']);
});

test('merge adds the guard once, keeps every other hook and key, and is idempotent', T, () => {
  const first = mergeHooks(structuredClone(OWN), '/core');
  assert.equal(first.changed, true);
  assert.deepEqual(first.settings.env, OWN.env);
  assert.deepEqual(first.settings.hooks.SessionEnd, OWN.hooks.SessionEnd);
  assert.deepEqual(first.settings.hooks.PreToolUse.slice(0, 2), OWN.hooks.PreToolUse, 'the existing entries stay, in order');
  const g = guardEntries(first.settings);
  assert.equal(g.length, 1);
  assert.equal(g[0].matcher, 'Bash|PowerShell');
  assert.equal(g[0].hooks[0].command, 'node "/core/tools/hooks/guard.mjs"');
  const again = mergeHooks(structuredClone(first.settings), '/core');
  assert.equal(again.changed, false);
  assert.deepEqual(again.settings, first.settings);
});

test('merge points an entry at the given Core when it moved, never adding a second one', T, () => {
  const old = mergeHooks(structuredClone(OWN), 'C:\\old\\core').settings;
  assert.equal(guardEntries(old)[0].hooks[0].command, 'node "C:/old/core/tools/hooks/guard.mjs"', 'forward slashes');
  const moved = mergeHooks(old, '/new/core');
  assert.equal(moved.changed, true);
  assert.equal(guardEntries(moved.settings).length, 1);
  assert.equal(guardEntries(moved.settings)[0].hooks[0].command, 'node "/new/core/tools/hooks/guard.mjs"');
});

test('the default settings file is the profile the session runs in, else the home profile', T, () => {
  assert.equal(defaultSettings({ CLAUDE_CONFIG_DIR: '/p/home' }, '/u'), path.join('/p/home', 'settings.json'));
  assert.equal(defaultSettings({}, '/u'), path.join('/u', '.claude', 'settings.json'));
});

test('CLI: --check exits 1 before and 0 after; install writes once, then reports unchanged; other content stays', T, () => {
  const d = tmp();
  const file = path.join(d, 'settings.json');
  fs.writeFileSync(file, `${JSON.stringify(OWN, null, 2)}\n`);
  const before = cli('--settings', file, '--core', CORE, '--check');
  assert.equal(before.status, 1, before.stdout + before.stderr);
  assert.match(before.stdout, /missing/);
  assert.deepEqual(read(file), OWN, '--check writes nothing');
  const r = cli('--settings', file, '--core', CORE);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /installed/);
  assert.equal(guardEntries(read(file)).length, 1);
  assert.deepEqual(read(file).env, OWN.env);
  assert.equal(cli('--settings', file, '--core', CORE, '--check').status, 0);
  const twice = cli('--settings', file, '--core', CORE);
  assert.equal(twice.status, 0);
  assert.match(twice.stdout, /unchanged/);
});

test('CLI: a missing settings file is created; one that is not a JSON object is left untouched with exit 1', T, () => {
  const d = tmp();
  const fresh = path.join(d, 'new', 'settings.json');
  assert.equal(cli('--settings', fresh, '--core', CORE).status, 0);
  assert.equal(guardEntries(read(fresh)).length, 1);
  const broken = path.join(d, 'broken.json');
  fs.writeFileSync(broken, '{ not json');
  const r = cli('--settings', broken, '--core', CORE);
  assert.equal(r.status, 1);
  assert.equal(fs.readFileSync(broken, 'utf8'), '{ not json');
});

test('the installed command blocks a tree rewrite in a shared checkout and lets a plain command through', T, () => {
  const d = tmp();
  const file = path.join(d, 'settings.json');
  assert.equal(cli('--settings', file, '--core', CORE).status, 0);
  const command = guardEntries(read(file))[0].hooks[0].command;
  const script = command.match(/^node "([^"]+)"$/)[1];
  assert.ok(fs.existsSync(script), script);
  const shared = tmp();
  execFileSync('git', ['init', '-q'], { cwd: shared, windowsHide: true });
  const input = (cmd) => JSON.stringify({ session_id: 's', cwd: shared, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: cmd } });
  const blocked = spawnSync(process.execPath, [script], { input: input('git reset --hard HEAD~1'), encoding: 'utf8', windowsHide: true });
  assert.equal(blocked.status, 2, blocked.stderr);
  assert.match(blocked.stderr, /R-GIT-01/);
  assert.equal(spawnSync(process.execPath, [script], { input: input('git status'), encoding: 'utf8', windowsHide: true }).status, 0);
});

// Plan 076 final review F8: a re-install touches only the guard's own hook. Another hook sharing its entry, the entry's
// matcher and a later entry's other hooks are kept, so a re-install never removes a safety net (R-SAFE-01).
test('merge updates only the guard hook inside a shared entry and keeps the other hooks and the matcher', T, () => {
  const gate = { type: 'command', command: 'node "C:/tools/resource-gate.mjs"', timeout: 5 };
  const other = { type: 'command', command: 'node "C:/tools/audit.mjs"' };
  const s = { hooks: { PreToolUse: [
    { matcher: 'Bash|PowerShell|Edit', hooks: [gate, { type: 'command', command: 'node "C:/old-core/tools/hooks/guard.mjs"', timeout: 10 }] },
    { matcher: 'Bash', hooks: [{ type: 'command', command: 'node "C:/old-core/tools/hooks/guard.mjs"' }, other] },
  ] } };
  const { settings, changed } = mergeHooks(s, CORE);
  assert.equal(changed, true);
  const [first, second] = settings.hooks.PreToolUse;
  assert.equal(first.matcher, 'Bash|PowerShell|Edit', 'the matcher the owner set');
  assert.deepEqual(first.hooks[0], gate, 'the other hook of the entry');
  assert.ok(first.hooks[1].command.includes(`${CORE.split(path.sep).join('/')}/tools/hooks/guard.mjs`), first.hooks[1].command);
  assert.deepEqual(second, { matcher: 'Bash', hooks: [other] }, 'a later duplicate guard is dropped, its entry\'s other hook kept');
  assert.equal(guardEntries(settings).length, 1);
  assert.equal(mergeHooks(settings, CORE).changed, false, 'idempotent');
});

// Recheck finding F13: a kept matcher that no longer covers both shells leaves one unguarded; it is widened, and --check sees it.
test('merge widens a guard entry whose matcher no longer covers Bash and PowerShell', T, () => {
  const s = { hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: `node "${CORE.split(path.sep).join('/')}/tools/hooks/guard.mjs"`, timeout: 10 }] }] } };
  const { settings, changed } = mergeHooks(s, CORE);
  assert.equal(changed, true, 'a narrowed matcher is a change --check reports');
  const re = new RegExp(`^(?:${settings.hooks.PreToolUse[0].matcher})$`);
  assert.ok(re.test('Bash') && re.test('PowerShell'), settings.hooks.PreToolUse[0].matcher);
  assert.equal(mergeHooks(settings, CORE).changed, false);
});

// Plan 077 (final review F14 of plan 076): "*", an empty matcher and no matcher cover every tool; they are kept as they are.
test('merge keeps a guard entry whose matcher covers every tool ("*", empty or absent)', T, () => {
  const cmd = `node "${CORE.split(path.sep).join('/')}/tools/hooks/guard.mjs"`;
  for (const m of ['*', '', undefined]) {
    const entry = { hooks: [{ type: 'command', command: 'node "C:/old/tools/hooks/guard.mjs"', timeout: 10 }] };
    if (m !== undefined) entry.matcher = m;
    const { settings } = mergeHooks({ hooks: { PreToolUse: [entry] } }, CORE);
    assert.equal(settings.hooks.PreToolUse.length, 1, `matcher ${JSON.stringify(m)}`);
    assert.equal(settings.hooks.PreToolUse[0].matcher, m, `matcher ${JSON.stringify(m)} kept`);
    assert.equal(settings.hooks.PreToolUse[0].hooks[0].command, cmd);
    assert.equal(mergeHooks(settings, CORE).changed, false, 'idempotent');
  }
});

// Plan 077 (F15): widening a shared entry's matcher would widen its other hooks too; the guard moves to its own entry.
test('merge moves the guard out of a shared entry whose matcher misses a shell, leaving the other hooks as they were', T, () => {
  const gate = { type: 'command', command: 'node "C:/tools/resource-gate.mjs"', timeout: 5 };
  const s = { hooks: { PreToolUse: [
    { matcher: 'Bash', hooks: [gate, { type: 'command', command: 'node "C:/old/tools/hooks/guard.mjs"', timeout: 10 }] },
    { matcher: 'Write', hooks: [{ type: 'command', command: 'node x' }] },
  ] } };
  const { settings, changed } = mergeHooks(s, CORE);
  assert.equal(changed, true);
  const [first, own, last] = settings.hooks.PreToolUse;
  assert.deepEqual(first, { matcher: 'Bash', hooks: [gate] }, 'the shared entry keeps its matcher and its other hook');
  assert.equal(own.matcher, 'Bash|PowerShell');
  assert.equal(own.hooks.length, 1);
  assert.ok(own.hooks[0].command.includes('/tools/hooks/guard.mjs'));
  assert.deepEqual(last, { matcher: 'Write', hooks: [{ type: 'command', command: 'node x' }] });
  assert.equal(guardEntries(settings).length, 1);
  assert.equal(mergeHooks(settings, CORE).changed, false, 'idempotent');
});

// Plan 078 slice 4 (decision 3, R-SAFE-01 yes): the outward writes R-OUT-01 names get a permission prompt in every profile.
test('the ask rules cover PR creation, merge, review and comment on the host CLI, tracker writes, wiki writes and file sharing', T, () => {
  for (const want of ['Bash(gh pr create*)', 'Bash(gh pr merge*)', 'PowerShell(gh pr merge*)', 'Bash(rtk gh pr comment*)', 'mcp__claude_ai_ClickUp__clickup_create_task_comment', 'mcp__atlassian-rovo__createConfluencePage', 'mcp__claude_ai_Google_Drive__share_file']) assert.ok(ASK.includes(want), want);
  for (const want of ['Bash(gh api*--method*)', 'Bash(gh api* -X*)', 'PowerShell(gh api*--input*)', 'Bash(rtk gh api* -f*)']) assert.ok(ASK.includes(want), want);
  for (const want of ['Bash(gh pr close*)', 'Bash(gh pr ready*)', 'Bash(gh pr reopen*)', 'Bash(gh issue comment*)', 'Bash(gh issue create*)', 'Bash(rtk proxy gh pr merge*)', 'PowerShell(rtk gh pr merge*)', 'Bash(gh api* -f*)']) assert.ok(ASK.includes(want), want);
  assert.ok(!ASK.includes('Bash(gh api*-f*)'), 'a -f inside a repository path is no body flag');
  // gh's flag parser takes a short flag's value attached (-XPOST, -fbody=x), so the rule ends after the flag (review round 4).
  const glob = (rule) => new RegExp(`^${rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
  const asks = (cmd) => ASK.some((r) => glob(r).test(`Bash(${cmd})`));
  for (const cmd of ['gh api repos/o/r/issues/1/comments -fbody=done', 'gh api -XPOST repos/o/r/pulls/1/merge', 'gh api repos/o/r/issues/1/comments -f body=done']) assert.ok(asks(cmd), cmd);
  assert.ok(!asks('gh api repos/o/my-fork/pulls/1'), 'a read whose path holds -f does not prompt');
  assert.ok(askRules(['clickup-acme']).includes('mcp__clickup-acme__clickup_update_task'), 'a project ClickUp server named on the command line');
  assert.ok(!ASK.some((r) => /clickup-acme/.test(r)), 'no project server by default');
  assert.ok(!ASK.some((r) => /gh pr (view|list|diff|checks)/.test(r) || /clickup_(get|search|find|filter)/.test(r)), 'reads never prompt');
});

test('merge adds each ask rule once, keeps every existing permission, and is idempotent', T, () => {
  const own = { ...structuredClone(OWN), permissions: { allow: ['Read'], ask: ['Bash(git push)', 'Bash(gh pr merge*)'], deny: ['Bash(rm -rf /)'] } };
  const first = mergeHooks(own, '/core');
  assert.equal(first.changed, true);
  const p = first.settings.permissions;
  assert.deepEqual(p.allow, ['Read']); assert.deepEqual(p.deny, ['Bash(rm -rf /)']);
  assert.deepEqual(p.ask.slice(0, 2), ['Bash(git push)', 'Bash(gh pr merge*)'], 'existing ask rules stay first, in order');
  for (const r of ASK) assert.equal(p.ask.filter((x) => x === r).length, 1, r);
  const again = mergeHooks(structuredClone(first.settings), '/core');
  assert.equal(again.changed, false);
});

test('CLI --check reports a profile that has the guard but lacks an ask rule', T, () => {
  const d = tmp();
  const file = path.join(d, 'settings.json');
  assert.equal(cli('--settings', file, '--core', CORE).status, 0);
  const s = read(file);
  s.permissions.ask = s.permissions.ask.filter((r) => r !== 'Bash(gh pr merge*)');
  fs.writeFileSync(file, JSON.stringify(s));
  const r = cli('--settings', file, '--core', CORE, '--check');
  assert.equal(r.status, 1, r.stdout);
});
