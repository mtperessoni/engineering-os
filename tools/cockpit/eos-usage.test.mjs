// Tests for tools/cockpit/eos-usage.mjs (plan 010 slice 9). Offline: a temporary Core and Vault, synthetic transcripts.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanLines } from './transcript.mjs';
import { catalogOf, usageOfScan, eosUsageOf, normPath } from './eos-usage.mjs';

process.env.TZ = 'America/Sao_Paulo';
const T = { timeout: 10000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-usage-'));
made.push(root);
const write = (files) => { for (const [rel, text] of Object.entries(files)) { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); } };
write({
  'core/playbooks/bug-resolution/SKILL.md': '# bug',
  'core/playbooks/pr-review/SKILL.md': '# review',
  'core/playbooks/_shared/run-contract.md': '# shared',
  'core/rules/core.md': 'R'.repeat(3000),
  'core/rules/delivery.md': 'D'.repeat(2000),
  'core/docs/standards/knowledge-entry.md': '# std',
  'core/docs/roadmap/phase-0.md': '# not knowledge',
  'core/tools/run-log/log.mjs': '#!/usr/bin/env node\n',
  'core/tools/run-state/ledger.mjs': '#!/usr/bin/env node\n',
  'core/tools/run-log/log.test.mjs': '// test',
  'core/tools/lib/yaml.mjs': '// a library, not a command',
  'vault/projects/a/INDEX.md': '# index',
  'vault/projects/a/learnings/l1.md': '# lesson 1',
  'vault/projects/a/learnings/l2.md': '# lesson 2',
  'vault/projects/a/tickets/ABC-1/runs/r1/state.yaml': 'status: done',
});
const core = path.join(root, 'core'), vault = path.join(root, 'vault');
const NOW = Date.parse('2026-11-07T15:00:00Z');
const iso = (min) => new Date(NOW - min * 60000).toISOString();
const asst = (id, min, content) => JSON.stringify({ type: 'assistant', timestamp: iso(min), message: { id, usage: { input_tokens: 1, output_tokens: 1 }, content } });
const res = (min, id, text) => JSON.stringify({ type: 'user', timestamp: iso(min), message: { content: [{ type: 'tool_result', tool_use_id: id, content: text }] } });
const fwd = (p) => p.split(path.sep).join('/');

function clientScan() {
  return scanLines([
    JSON.stringify({ type: 'attachment', timestamp: iso(60), attachment: { type: 'instructions', files: [{ path: path.join(core, 'rules', 'core.md'), content: 'R'.repeat(3000) }, { path: 'C:\\Users\\me\\.claude\\CLAUDE.md', content: 'x' }] } }),
    JSON.stringify({ type: 'user', timestamp: iso(59), message: { content: '<command-name>/bug-resolution</command-name>' } }),
    asst('m1', 58, [{ type: 'tool_use', id: 't1', name: 'Read', input: { file_path: path.join(vault, 'projects', 'a', 'INDEX.md') } }]),
    res(58, 't1', 'i'.repeat(800)),
    asst('m2', 57, [{ type: 'tool_use', id: 't2', name: 'Read', input: { file_path: `${fwd(vault)}/projects/a/learnings/l1.md` } }]),
    res(57, 't2', 'l'.repeat(400)),
    asst('m3', 56, [{ type: 'tool_use', id: 't3', name: 'Bash', input: { command: 'node "$EOS_CORE/tools/run-log/log.mjs" note --subject ABC-1' } }]),
    res(56, 't3', 'ok'),
    asst('m4', 55, [{ type: 'tool_use', id: 't4', name: 'Grep', input: { pattern: 'drawer', path: fwd(path.join(vault, 'projects', 'a')) } }]),
    res(55, 't4', 'found'),
    // Reading a run folder is a record, not knowledge.
    asst('m5', 54, [{ type: 'tool_use', id: 't5', name: 'Read', input: { file_path: path.join(vault, 'projects', 'a', 'tickets', 'ABC-1', 'runs', 'r1', 'state.yaml') } }]),
    res(54, 't5', 'status'),
    JSON.stringify({ type: 'attachment', timestamp: iso(53), attachment: { type: 'hook_success', hookName: 'Stop', command: `node "${fwd(core)}/tools/run-log/log.mjs" hook` } }),
  ]);
}

test('paths compare the same whatever the shell wrote', T, () => {
  assert.equal(normPath('C:\\Projects\\Engineering-OS\\rules\\core.md'), 'c:/projects/engineering-os/rules/core.md');
  assert.equal(normPath('/c/Projects/engineering-os/rules/core.md'), 'c:/projects/engineering-os/rules/core.md');
});

test('catalog: playbooks, rules, knowledge (Vault index, learnings; Core standards) and Core commands; not records, tests or libraries', T, () => {
  const c = catalogOf({ core, vault });
  const ids = (k) => c.filter((x) => x.kind === k).map((x) => x.id).sort();
  assert.deepEqual(ids('playbook'), ['playbook:bug-resolution', 'playbook:pr-review']);
  assert.deepEqual(ids('rule'), ['rule:rules/core.md', 'rule:rules/delivery.md']);
  assert.deepEqual(ids('knowledge'), ['core:docs/standards/knowledge-entry.md', 'vault:projects/a/INDEX.md', 'vault:projects/a/learnings/l1.md', 'vault:projects/a/learnings/l2.md']);
  assert.deepEqual(ids('tool'), ['tool:tools/run-log/log.mjs', 'tool:tools/run-state/ledger.mjs']);
  assert.equal(c.find((x) => x.id === 'rule:rules/core.md').chars, 3000);
});

test('usage of one session: playbook, rules loaded, knowledge read and searched, Core commands and hooks; records are not knowledge', T, () => {
  const u = usageOfScan({ main: clientScan(), agents: [] }, { core, vault, catalog: catalogOf({ core, vault }) });
  const by = Object.fromEntries(u.map((x) => [x.id, x]));
  assert.equal(by['playbook:bug-resolution'].uses, 1);
  assert.equal(by['rule:rules/core.md'].chars, 3000);
  assert.equal(by['vault:projects/a/INDEX.md'].chars, 800);
  assert.equal(by['vault:projects/a/learnings/l1.md'].uses, 1);
  assert.equal(by['search:vault'].uses, 1);
  assert.equal(by['tool:tools/run-log/log.mjs'].uses, 2, 'a command and a hook');
  assert.ok(!u.some((x) => x.id.includes('tickets')), 'a run folder is a record');
  assert.ok(!u.some((x) => x.id.includes('CLAUDE.md')));
});

test('knowledge read or searched through the shell counts too; a Core command outside a hook is a command', T, () => {
  const scan = scanLines([
    asst('b1', 50, [{ type: 'tool_use', id: 'b1', name: 'Bash', input: { command: `cat "${fwd(vault)}/projects/a/learnings/l2.md" | head` } }]), res(50, 'b1', 'lesson'),
    asst('b2', 49, [{ type: 'tool_use', id: 'b2', name: 'Bash', input: { command: `cd ${fwd(vault)}/projects; grep -ril "drawer" --include=INDEX.md .` } }]), res(49, 'b2', 'a/INDEX.md'),
    asst('b3', 48, [{ type: 'tool_use', id: 'b3', name: 'Bash', input: { command: 'rg drawer "$EOS_VAULT/projects/a/learnings"' } }]), res(48, 'b3', 'x'),
  ]);
  const u = usageOfScan({ main: scan, agents: [] }, { core, vault, catalog: catalogOf({ core, vault }) });
  const by = Object.fromEntries(u.map((x) => [x.id, x.uses]));
  assert.equal(by['vault:projects/a/learnings/l2.md'], 1);
  assert.equal(by['search:vault'], 2);
});

test('a Core command registered as a Claude hook is marked so and never listed as unused (hooks at session end leave no trace)', T, () => {
  write({ 'home/settings.json': JSON.stringify({ hooks: { SessionEnd: [{ hooks: [{ type: 'command', command: `node "${fwd(core)}/tools/run-log/log.mjs" hook` }] }] } }) });
  const c = catalogOf({ core, vault, settings: [path.join(root, 'home', 'settings.json'), path.join(root, 'home', 'missing.json')] });
  assert.deepEqual(c.find((x) => x.id === 'tool:tools/run-log/log.mjs').hook, ['SessionEnd']);
  const e = eosUsageOf({ sessions: [], subjects: [], runs: [] }, { days: 7, now: NOW, core, vault, scanOf: () => null, catalog: c });
  assert.ok(!e.unused.some((x) => x.id === 'tool:tools/run-log/log.mjs'));
  assert.ok(e.unused.some((x) => x.id === 'tool:tools/run-state/ledger.mjs'));
  assert.deepEqual(e.hooks, [{ id: 'tool:tools/run-log/log.mjs', name: 'tools/run-log/log.mjs', events: ['SessionEnd'] }]);
  assert.equal(e.rules.chars, 5000, 'the rules every session loads through CLAUDE.md');
});

test('review 1: the rules counted as loaded in every session are the ones CLAUDE.md imports, when it imports any of them', T, () => {
  write({ 'home/CLAUDE.md': `@${fwd(core)}/rules/core.md\n` });
  const c = catalogOf({ core, vault, settings: [], claudeMd: path.join(root, 'home', 'CLAUDE.md') });
  const e = eosUsageOf({ sessions: [], subjects: [], runs: [] }, { days: 7, now: NOW, core, vault, scanOf: () => null, catalog: c });
  assert.equal(e.rules.chars, 3000);
  assert.deepEqual(c.filter((x) => x.kind === 'rule').map((x) => [x.name, x.loaded]), [['rules/core.md', true], ['rules/delivery.md', false]]);
});

test('a subagent reading knowledge counts for its session', T, () => {
  const sub = scanLines([asst('a1', 50, [{ type: 'tool_use', id: 's1', name: 'Read', input: { file_path: path.join(vault, 'projects', 'a', 'learnings', 'l2.md') } }]), res(50, 's1', 'x')]);
  const u = usageOfScan({ main: scanLines([]), agents: [{ type: 'Explore', scan: sub }] }, { core, vault, catalog: catalogOf({ core, vault }) });
  assert.deepEqual(u.map((x) => x.id), ['vault:projects/a/learnings/l2.md']);
});

const ses = (o) => ({ id: o.id, project: o.project ?? 'a', subject: o.subject ?? 'ABC-1', cwd: o.cwd ?? 'C:\\work\\fe', started: o.started ?? iso(60), live: false, eval: false, models: ['m'], tokens_by: { in: 1, out: 1, cache_read: 0, cache_write: o.cw ?? 1000 }, tokens_new: 2 + (o.cw ?? 1000), tokens_total: 3000, tokens_agents: 0, active_min: 10, turns: 5, tool_calls: 5, owner_turns: 1, edits: 1, compactions: 0, interrupts: 0, denials: 0, prs: 0, peak_context: 1, context_window: 100, agents: [], checks: [], commits: [], tool_errors: {}, runs: [], last: iso(50) });

test('period view: adoption over sessions on other projects, Core development apart, per-asset rows, never used, per session and task', T, () => {
  const sessions = [ses({ id: 's1' }), ses({ id: 's2', cw: 5000 }), ses({ id: 'dev', cwd: path.join(core, 'tools'), project: '_unregistered', subject: 'plan-010' }), ses({ id: 'gone' }), ses({ id: 'old', started: iso(30 * 24 * 60) })];
  const scans = { s1: { main: clientScan(), agents: [] }, s2: { main: scanLines([]), agents: [] }, dev: { main: clientScan(), agents: [] } };
  const snap = { sessions, subjects: [{ project: 'a', subject: 'ABC-1', kind: 'ticket', title: 'T', runs: [], sessions: ['s1', 's2'], playbook: null }], runs: [] };
  const e = eosUsageOf(snap, { days: 7, now: NOW, core, vault, scanOf: (id) => scans[id] ?? null });
  assert.deepEqual(e.coverage, { sessions: 4, scanned: 3, no_transcript: 1, core_dev: 1 });
  assert.deepEqual(e.adoption, { sessions: 2, playbook: 1, knowledge: 1, tool: 1, any: 1 });
  const row = e.assets.find((x) => x.id === 'playbook:bug-resolution');
  assert.equal(row.sessions, 1);
  assert.equal(row.dev_sessions, 1, 'Core development is counted apart');
  assert.ok(e.unused.some((x) => x.id === 'playbook:pr-review'));
  assert.ok(e.unused.some((x) => x.id === 'vault:projects/a/learnings/l2.md'));
  assert.ok(!e.unused.some((x) => x.id === 'playbook:bug-resolution'));
  assert.ok(e.by_session.s1.includes('playbook:bug-resolution'));
  assert.ok(e.by_task['a/ABC-1'].includes('vault:projects/a/INDEX.md'));
  // With and without a playbook in the same kind of work: shown with its counts, never a claim below the minimum.
  const cmp = e.compare.find((x) => x.what === 'playbook' && x.group === 'ticket');
  assert.deepEqual([cmp.with.n, cmp.without.n], [1, 1]);
  assert.equal(cmp.enough, false);
});
