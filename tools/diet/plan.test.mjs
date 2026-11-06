// Offline tests for the diet decisions and the projection (slice 0.7). Synthetic usage and first-turn parts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, project, planSets } from './plan.mjs';

const T = { timeout: 15000 };
const row = (kind, name, byGroup) => ({ kind, name, count: 1, sessions: 1, last: '2026-10-01', byGroup: Object.fromEntries(Object.entries(byGroup).map(([g, c]) => [g, { count: c, sessions: 1, last: '2026-10-01' }])) });
const parts = (skills, agents, servers, deferred = {}, wt = []) => ({ skills, agents, servers, deferredByKey: deferred, worktreeNames: new Set(wt), builtIn: new Set() });
const sample = (measured, p) => ({ id: 's', ft: { measured }, parts: p });

const inv = { personalSkills: ['used-a', 'never', 'recent', 'a-only'], agents: [{ name: 'idle-agent', file: 'idle-agent.md' }], enabledPlugins: { 'pl@m': true, 'off@m': false }, installedPlugins: ['pl@m', 'off@m'], userMcp: ['datadog'] };
const usage = { rows: [
  row('skill', 'used-a', { a: 3 }), row('command', 'a-only', { a: 1 }), row('skill', 'a-only', { temp: 9 }),
  row('mcp', 'datadog', { b: 2 }),
] };
const mk = (id) => [sample(1000, parts(
  [{ name: 'never', chars: 400 }, { name: 'used-a', chars: 400 }, { name: 'a-only', chars: 400 }, { name: 'recent', chars: 400 }, { name: 'pl:x', chars: 200 }],
  [{ type: 'idle-agent', chars: 800 }],
  [{ label: 'datadog', key: 'datadog', instrChars: 400 }, { label: 'claude.ai ClickUp', key: 'claude_ai_ClickUp', instrChars: 200 }, { label: 'team-srv', key: 'team-srv', instrChars: 200 }],
  { datadog: 400, claude_ai_ClickUp: 200, 'team-srv': 200 }))];
const samples = { a: mk('a'), b: mk('b'), c: mk('c') };
const d = decide({ inv, usage, samples, ages: { 'skill:recent': 3, 'skill:never': 90 } });

test('unused everywhere goes to the user level; a recent file is held for the owner', T, () => {
  assert.deepEqual(d.user.skills, ['never']);
  assert.deepEqual(d.user.skillsHeld, ['recent']);
  assert.deepEqual(d.user.agents, ['idle-agent']);
  assert.deepEqual(d.user.plugins, ['pl@m']); // enabled and never used; the already-off one is not touched
});

test('temp evaluation sessions are not use; a skill used only in one project is disabled locally elsewhere', T, () => {
  assert.equal(d.skills.find((s) => s.name === 'a-only').total, 1);
  assert.deepEqual(d.local.a.skills, []);
  assert.deepEqual(d.local.b.skills.sort(), ['a-only', 'used-a']);
});

test('MCP: user and connector servers unused in a project are disabled locally; team servers are only reported', T, () => {
  assert.deepEqual(d.mcp.map((m) => [m.key, m.cls]), [['claude_ai_ClickUp', 'claude.ai'], ['datadog', 'user'], ['team-srv', 'project']]);
  assert.deepEqual(d.local.a.mcp.sort(), ['claude_ai_ClickUp', 'datadog']);
  assert.deepEqual(d.local.b.mcp, ['claude_ai_ClickUp']); // datadog was used in b
});

test('projection removes exactly the planned entries, chars/4, and keeps team entries', T, () => {
  const p = project(samples, d, 'a');
  // a: skills never(400)+a-only? a-only is used in a -> kept; never off (user) = 100 tokens; agent 800 = 200; plugin pl:x 200 = 50;
  // mcp datadog (400+400) + connector (200+200) = 300 tokens; team-srv kept.
  assert.deepEqual(p.removed, { skills: 100, agents: 200, plugins: 50, mcp: 300, workspace: 0 });
  assert.equal(p.before, 1000); assert.equal(p.after, 1000 - 650); assert.equal(p.difference, 650);
  assert.ok(planSets(d, 'a').skills.has('never') && !planSets(d, 'a').skills.has('used-a'));
});

test('worktree duplicates leave the listing only for worktrees on the removal list', T, () => {
  const s = { a: [sample(1000, parts([{ name: 'wt-1:x', chars: 400 }, { name: 'wt-2:x', chars: 400 }], [], [], {}, ['wt-1', 'wt-2']))], b: [], c: [] };
  const p = project(s, d, 'a', ['WT-1']);
  assert.equal(p.removed.workspace, 100); assert.equal(p.after, 900);
});
