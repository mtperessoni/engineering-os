// Tests of tiers.mjs (plan 065 slice A): offline, fixtures in a temp folder, a timeout per test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { tierOf, agentTiers, mainTiers, promptTier, scanTiers, tierVerdict } from './tiers.mjs';

const T = { timeout: 10000 };
const TYPES = { 'eos-executor': 'balanced', 'eos-reviewer': 'deep', 'eos-investigator': 'deep' };

const asst = (ts, id, model, content, extra = {}) => JSON.stringify({ type: 'assistant', timestamp: ts, ...extra, message: { id, model, usage: { input_tokens: 10, output_tokens: 10 }, content } });
const dispatch = (input) => [{ type: 'tool_use', id: `tu-${Math.random()}`, name: 'Agent', input }];

function fixture({ main = [], agents = [] } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiers-'));
  const file = path.join(dir, 's1.jsonl');
  fs.writeFileSync(file, main.join('\n') + '\n');
  if (agents.length) {
    const sub = path.join(dir, 's1', 'subagents');
    fs.mkdirSync(sub, { recursive: true });
    for (const a of agents) {
      fs.writeFileSync(path.join(sub, `agent-${a.id}.jsonl`), a.lines.join('\n') + '\n');
      fs.writeFileSync(path.join(sub, `agent-${a.id}.meta.json`), JSON.stringify(a.meta));
    }
  }
  return file;
}

test('tierOf maps model names to tiers', T, () => {
  assert.equal(tierOf('claude-opus-5-5'), 'deep');
  assert.equal(tierOf('opus'), 'deep');
  assert.equal(tierOf('claude-fable-5-2'), 'deep');
  assert.equal(tierOf('claude-sonnet-5-5'), 'balanced');
  assert.equal(tierOf('sonnet'), 'balanced');
  assert.equal(tierOf('haiku'), 'light');
  assert.equal(tierOf(undefined), null);
});

test('agentTiers reads the tier of each eos type from its frontmatter', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agents-'));
  fs.writeFileSync(path.join(dir, 'eos-executor.md'), '---\nname: eos-executor\nmodel: claude-sonnet-5-5\n---\nbody\n');
  fs.writeFileSync(path.join(dir, 'eos-reviewer.md'), '---\nname: eos-reviewer\nmodel: claude-opus-5-5\n---\nbody\n');
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'model: opus');
  assert.deepEqual(agentTiers(dir), { 'eos-executor': 'balanced', 'eos-reviewer': 'deep' });
});

test('promptTier reads the tier only from the first non-empty line, as a brief opens', T, () => {
  assert.equal(promptTier('tier: deep\nGoal: x'), 'deep');
  assert.equal(promptTier('\n  Tier: balanced (settled by the sheet)\nGoal'), 'balanced');
  assert.equal(promptTier('Goal: x\ntier: balanced'), null, 'a quoted brief part-way through is not the dispatch tier');
  assert.equal(promptTier('the tier: deep is mentioned inline'), null);
  assert.equal(promptTier(undefined), null);
});

test('tierVerdict: an eos dispatch with a model override fails', T, () => {
  const v = tierVerdict([{ type: 'eos-executor', model: 'opus', description: 'fix' }], TYPES);
  assert.equal(v.v, 'fail');
  assert.match(v.why, /eos-executor.*override/);
});

test('tierVerdict: an eos dispatch with an effort override fails', T, () => {
  assert.equal(tierVerdict([{ type: 'eos-reviewer', effort: 'max', description: 'review' }], TYPES).v, 'fail');
});

test('tierVerdict: eos dispatches on their own tier pass', T, () => {
  const v = tierVerdict([{ type: 'eos-executor', description: 'fix' }, { type: 'eos-investigator', description: 'diagnose' }], TYPES);
  assert.equal(v.v, 'pass');
});

test('tierVerdict: general-purpose must match its tier line', T, () => {
  assert.equal(tierVerdict([{ type: 'general-purpose', model: 'sonnet', tier: 'balanced', description: 'fix' }], TYPES).v, 'pass');
  assert.equal(tierVerdict([{ type: 'general-purpose', model: 'opus', tier: 'balanced', description: 'fix' }], TYPES).v, 'fail');
  assert.equal(tierVerdict([{ type: 'general-purpose', tier: 'deep', description: 'diagnose' }], TYPES).v, 'fail');
});

test('tierVerdict: general-purpose with no tier line fails inside a playbook run', T, () => {
  const v = tierVerdict([{ type: 'general-purpose', model: 'opus', description: 'fix' }], TYPES);
  assert.equal(v.v, 'fail');
  assert.match(v.why, /no tier line/);
});

test('tierVerdict: other built-in types are not judged; no dispatch is n/a', T, () => {
  assert.equal(tierVerdict([{ type: 'Explore', model: 'haiku', description: 'search' }], TYPES).v, 'pass');
  assert.equal(tierVerdict([], TYPES).v, 'n/a');
});

test('scanTiers reads dispatches, main models per turn and cost per agent inside the window', T, () => {
  const file = fixture({
    main: [
      asst('2026-11-24T10:00:00Z', 'm1', 'claude-opus-5-5', dispatch({ subagent_type: 'eos-executor', model: 'opus', description: 'fix', prompt: 'tier: balanced\nGoal' })),
      asst('2026-11-24T10:01:00Z', 'm2', 'claude-sonnet-5-5', [{ type: 'text', text: 'ok' }]),
      asst('2026-11-24T10:01:00Z', 'm2', 'claude-sonnet-5-5', [{ type: 'text', text: 'same message, second line' }]),
      asst('2026-11-24T12:00:00Z', 'm3', 'claude-opus-5-5', dispatch({ subagent_type: 'eos-reviewer', description: 'late, outside' })),
    ],
    agents: [{ id: 'a1', meta: { agentType: 'eos-executor', description: 'fix' }, lines: [asst('2026-11-24T10:00:30Z', 'x1', 'claude-opus-5-5', [{ type: 'text', text: 'done' }])] }],
  });
  const s = scanTiers(file, Date.parse('2026-11-24T09:59:00Z'), Date.parse('2026-11-24T11:00:00Z'));
  assert.equal(s.dispatches.length, 1);
  assert.deepEqual(s.dispatches[0], { ts: '2026-11-24T10:00:00Z', type: 'eos-executor', model: 'opus', effort: null, tier: 'balanced', description: 'fix' });
  assert.deepEqual(s.main_models, { 'claude-opus-5-5': 1, 'claude-sonnet-5-5': 1 });
  assert.equal(s.agents.length, 1);
  assert.equal(s.agents[0].type, 'eos-executor');
  assert.deepEqual(s.agents[0].models, ['claude-opus-5-5']);
  assert.ok(s.agents[0].usd > 0);
});

test('mainTiers reads the eos-main-tier of each playbook, skipping a folder with none', T, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tiers-main-'));
  const pb = (name, body) => { fs.mkdirSync(path.join(dir, name)); fs.writeFileSync(path.join(dir, name, 'SKILL.md'), body); };
  pb('bug-resolution', '---\nname: bug-resolution\nmetadata:\n  eos-main-tier: "balanced"\n---\n');
  pb('pr-review', '---\nname: pr-review\nmetadata:\n  eos-main-tier: deep\n---\n');
  pb('_shared', 'no frontmatter');
  assert.deepEqual(mainTiers(dir), { 'bug-resolution': 'balanced', 'pr-review': 'deep' });
  assert.deepEqual(mainTiers(path.join(dir, 'missing')), {});
});
