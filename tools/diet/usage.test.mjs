// Offline tests for the usage scan (slice 0.7). Synthetic transcripts in a temp folder; no real transcript is read.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { extractUses, addUses, newAcc, finalizeUsage, groupOfFolder, serverKey, scanUsage } from './usage.mjs';

const T = { timeout: 15000 };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-diet-usage-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const asst = (id, ts, blocks) => JSON.stringify({ parentUuid: 'p', type: 'assistant', timestamp: ts, message: { role: 'assistant', content: blocks.map((b, i) => ({ type: 'tool_use', id: `${id}-${i}`, input: {}, ...b })) } });
const user = (uuid, ts, content) => JSON.stringify({ parentUuid: 'p', type: 'user', uuid, timestamp: ts, message: { role: 'user', content } });

test('extracts Skill, Agent, MCP and typed-command uses, each once', T, () => {
  const lines = [
    asst('a', '2026-10-01T10:00:00Z', [{ name: 'Skill', input: { skill: 'worklog', args: 'x' } }, { name: 'Agent', input: { subagent_type: 'my-ticket' } }, { name: 'Agent', input: {} }]),
    asst('b', '2026-10-02T10:00:00Z', [{ name: 'mcp__playwright__browser_click' }, { name: 'mcp__claude_ai_ClickUp__clickup_search' }, { name: 'Bash' }]),
    user('u1', '2026-10-03T10:00:00Z', '<command-name>/my-sdd</command-name>\n<command-args>T-1</command-args>'),
    user('u2', '2026-10-03T10:01:00Z', [{ type: 'text', text: '<command-name>skill-creator:skill-creator</command-name>' }]),
    asst('a', '2026-10-01T10:00:00Z', [{ name: 'Skill', input: { skill: 'worklog' } }]), // same tool_use id: counted once
    JSON.stringify({ parentUuid: 'p', type: 'attachment', timestamp: '2026-10-04T10:00:00Z', attachment: { type: 'invoked_skills', skills: [{ name: 'worklog', path: 'userSettings:worklog', content: 'x' }] } }),
    JSON.stringify({ parentUuid: 'p', type: 'attachment', timestamp: '2026-10-05T10:00:00Z', attachment: { type: 'invoked_skills', skills: [{ name: 'worklog', path: 'userSettings:worklog' }] } }), // re-attached: once
    '{"type":"api-request-blob","x":"\\"tool_use\\" <command-name>/never</command-name>"}', // not a message record
  ];
  const u = extractUses(lines);
  const key = (x) => `${x.kind}:${x.name}${x.tool ? ':' + x.tool : ''}`;
  assert.deepEqual(u.map(key).sort(), [
    'agent:general-purpose', 'agent:my-ticket', 'command:my-sdd', 'command:skill-creator:skill-creator',
    'mcp:claude_ai_ClickUp:clickup_search', 'mcp:playwright:browser_click', 'skill:worklog', 'invoked:worklog'].sort());
});

test('counts, sessions and the last-used date accumulate per name and per group', T, () => {
  const acc = newAcc();
  const mk = (day, name = 'worklog') => [{ kind: 'skill', name, ts: `2026-10-${day}T10:00:00Z` }];
  addUses(acc, mk('01'), { group: 'a', session: 's1' });
  addUses(acc, mk('09'), { group: 'a', session: 's1' });
  addUses(acc, mk('05'), { group: 'b', session: 's2' });
  const [r] = finalizeUsage(acc);
  assert.equal(r.count, 3); assert.equal(r.sessions, 2); assert.equal(r.last, '2026-10-09');
  assert.deepEqual(r.byGroup.a, { count: 2, sessions: 1, last: '2026-10-09' });
  assert.equal(r.byGroup.b.count, 1);
});

test('a transcript folder maps to its project letter, temp or other', T, () => {
  const groups = { a: ['c--Proj-a'], b: ['c--Proj-b'] };
  assert.equal(groupOfFolder('c--Proj-a', groups), 'a');
  assert.equal(groupOfFolder('C--Users-X-AppData-Local-Temp-ai-kit-eval-1', groups), 'temp');
  assert.equal(groupOfFolder('c--Projects-medzap', groups), 'other');
});

test('serverKey normalises a connector label the way tool names do', T, () => {
  assert.equal(serverKey('claude.ai Claude Docs'), 'claude_ai_Claude_Docs');
  assert.equal(serverKey('atlassian-rovo'), 'atlassian-rovo');
});

test('scanUsage reads sessions and their subagent transcripts, skips memory folders, never keeps text', T, async () => {
  const root = path.join(tmp, 'projects'); const f = path.join(root, 'c--Proj-a');
  fs.mkdirSync(path.join(f, 's1', 'subagents'), { recursive: true }); fs.mkdirSync(path.join(f, 'memory'), { recursive: true });
  fs.writeFileSync(path.join(f, 's1.jsonl'), asst('x', '2026-10-01T10:00:00Z', [{ name: 'Skill', input: { skill: 'worklog' } }]) + '\n');
  fs.writeFileSync(path.join(f, 's1', 'subagents', 'agent-1.jsonl'), asst('y', '2026-10-02T10:00:00Z', [{ name: 'Skill', input: { skill: 'worklog' } }]) + '\n');
  fs.writeFileSync(path.join(f, 'memory', 'note.jsonl'), asst('z', '2026-10-03T10:00:00Z', [{ name: 'Skill', input: { skill: 'ghost' } }]) + '\n');
  const res = await scanUsage(root, { a: ['c--Proj-a'] });
  assert.equal(res.files, 2); assert.equal(res.sessions.a, 1);
  const w = res.rows.find((r) => r.name === 'worklog');
  assert.equal(w.count, 2); assert.equal(w.sessions, 1); assert.equal(w.last, '2026-10-02');
  assert.ok(!res.rows.some((r) => r.name === 'ghost'));
  assert.ok(!JSON.stringify(res).includes('args'));
});
