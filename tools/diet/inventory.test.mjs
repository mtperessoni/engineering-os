// Offline tests for the inventory and first-turn parts (slice 0.7). Synthetic data in a temp folder.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { firstTurnParts, diskInventory, entityTokens, sampleFirstTurns, median } from './inventory.mjs';

const T = { timeout: 15000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-diet-inv-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const att = (a) => JSON.stringify({ type: 'attachment', timestamp: '2026-10-10T09:00:00Z', attachment: a });
const asst = (total) => JSON.stringify({ parentUuid: 'p', type: 'assistant', timestamp: '2026-10-10T09:01:00Z', message: { id: 'm', model: 'm', content: [], usage: { input_tokens: 2, cache_creation_input_tokens: total - 2, cache_read_input_tokens: 0 } } });

const lines = (total = 4000) => [
  att({ type: 'environment', snapshot: { workingDirectory: 'C:\\r', additionalWorkingDirectories: ['C:\\r\\wt-x'] } }),
  att({ type: 'skill_listing', content: '- worklog: does things\n  more text\n- create-pr\n- wt-x:create-pr\n- pl:thing\n- builtin' }),
  att({ type: 'agent_listing_delta', addedTypes: ['my-ticket', 'Explore'], builtInTypes: ['Explore'], addedLines: ['- my-ticket: a long description', '- Explore: fast'] }),
  att({ type: 'mcp_instructions_delta', addedNames: ['claude.ai ClickUp', 'datadog'], addedBlocks: ['x'.repeat(39), 'y'.repeat(79)] }),
  att({ type: 'deferred_tools_delta', addedLines: ['mcp__claude_ai_ClickUp__clickup_search', 'Monitor', 'mcp__datadog__get_datadog_trace'] }),
  att({ type: 'instructions', files: [{ path: 'C:\\u\\.claude\\CLAUDE.md', type: 'User', content: 'g'.repeat(400) }] }),
  asst(total),
];

test('first-turn parts: skill entries with continuation lines, agents, MCP blocks, deferred names per server', T, () => {
  const p = firstTurnParts(lines());
  assert.deepEqual(p.skills.map((s) => s.name), ['worklog', 'create-pr', 'wt-x:create-pr', 'pl:thing', 'builtin']);
  assert.equal(p.skills[0].chars, '- worklog: does things\n'.length + '  more text\n'.length);
  assert.deepEqual(p.agents.map((a) => a.type), ['my-ticket', 'Explore']);
  assert.ok(p.builtIn.has('Explore'));
  assert.deepEqual(p.servers.map((s) => [s.key, s.instrChars]), [['claude_ai_ClickUp', 40], ['datadog', 80]]);
  assert.equal(p.deferredByKey.claude_ai_ClickUp, 'mcp__claude_ai_ClickUp__clickup_search'.length + 1);
  assert.ok(p.worktreeNames.has('wt-x'));
});

test('entity tokens: each disabled entity is counted once, by kind, as chars/4', T, () => {
  const p = firstTurnParts(lines());
  const plan = { skills: new Set(['worklog']), agents: new Set(['my-ticket']), plugins: new Set(['pl']), mcp: new Set(['datadog', 'claude_ai_ClickUp']), worktrees: new Set(['wt-x']) };
  const t = entityTokens(p, plan);
  assert.equal(t.skills, Math.round(('- worklog: does things\n'.length + '  more text\n'.length) / 4));
  assert.equal(t.agents, Math.round('- my-ticket: a long description\n'.length / 4));
  assert.equal(t.plugins, Math.round('- pl:thing\n'.length / 4));
  assert.equal(t.workspace, Math.round('- wt-x:create-pr\n'.length / 4));
  assert.equal(t.mcp, Math.round((40 + 80 + 'mcp__claude_ai_ClickUp__clickup_search'.length + 1 + 'mcp__datadog__get_datadog_trace'.length + 1) / 4));
  assert.deepEqual(entityTokens(p, {}), { skills: 0, agents: 0, mcp: 0, plugins: 0, workspace: 0 });
});

test('sampleFirstTurns keeps the last n sessions that have a first turn, oldest first', T, async () => {
  const root = path.join(tmp, 'projects'); const d = path.join(root, 'c--P-a'); fs.mkdirSync(d, { recursive: true });
  const stamp = (l, day) => l.replace(/2026-10-10/g, `2026-10-${day}`);
  fs.writeFileSync(path.join(d, 's1.jsonl'), lines().map((l) => stamp(l, '11')).join('\n') + '\n');
  fs.writeFileSync(path.join(d, 's2.jsonl'), lines().map((l) => stamp(l, '12')).join('\n') + '\n');
  fs.writeFileSync(path.join(d, 's3.jsonl'), lines().slice(0, 4).map((l) => stamp(l, '13')).join('\n') + '\n'); // no usage: dropped
  const got = await sampleFirstTurns(root, ['c--P-a'], 1, () => ({ os: new Set(), team: new Set(), personal: new Set(['worklog']) }));
  assert.deepEqual(got.map((g) => g.id), ['s2']);
  assert.equal(got[0].ft.measured, 4000);
  assert.equal(got[0].parts.skills.length, 5);
});

test('disk inventory reads names only: personal skills, agents, plugins, user MCP server names', T, () => {
  const home = path.join(tmp, 'home'); fs.mkdirSync(path.join(home, 'skills', 'worklog'), { recursive: true }); fs.mkdirSync(path.join(home, 'skills', 'bug-resolution'), { recursive: true });
  fs.mkdirSync(path.join(home, 'skills', '.trash'), { recursive: true }); fs.mkdirSync(path.join(home, 'skills', 'synced'), { recursive: true }); fs.mkdirSync(path.join(home, 'agents'), { recursive: true }); fs.mkdirSync(path.join(home, 'plugins'), { recursive: true });
  fs.writeFileSync(path.join(home, 'skills', 'worklog', 'SKILL.md'), '---\nname: worklog\n---\n');
  fs.writeFileSync(path.join(home, 'skills', 'bug-resolution', 'SKILL.md'), '---\nname: x\nmetadata:\n  eos-source-sha256: abc\n---\n');
  fs.writeFileSync(path.join(home, 'agents', 'my-ticket.md'), '---\nname: my-ticket\ndescription: d\n---\nbody');
  fs.writeFileSync(path.join(home, 'settings.json'), JSON.stringify({ enabledPlugins: { 'a@m': true, 'b@m': false } }));
  fs.writeFileSync(path.join(home, 'plugins', 'installed_plugins.json'), JSON.stringify({ plugins: { 'a@m': [{}], 'c@m': [{}] } }));
  const cj = path.join(tmp, 'claude.json'); fs.writeFileSync(cj, JSON.stringify({ oauthAccount: { token: 'SECRET-VALUE' }, mcpServers: { datadog: { env: { KEY: 'SECRET-VALUE' } } } }));
  const inv = diskInventory(home, cj);
  assert.deepEqual(inv.personalSkills, ['worklog']); assert.deepEqual(inv.osSkills, ['bug-resolution']);
  assert.deepEqual(inv.agents.map((a) => a.name), ['my-ticket']);
  assert.deepEqual(inv.enabledPlugins, { 'a@m': true, 'b@m': false }); assert.deepEqual(inv.installedPlugins, ['a@m', 'c@m']);
  assert.deepEqual(inv.userMcp, ['datadog']);
  assert.ok(!JSON.stringify(inv).includes('SECRET-VALUE'));
});

test('median of an even count rounds the middle pair', T, () => { assert.equal(median([1, 4]), 3); assert.equal(median([]), 0); });
