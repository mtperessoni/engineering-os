// Tests for tools/cockpit/model.mjs (plan 010). Offline: a temporary Vault, registry and transcripts, no network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toYaml } from '../run-log/log.mjs';
import { parseFlowYaml, phasesOf, laneOf, buildSnapshot, createCache, transcriptSlug, usageOf, planTitles, openLinks, ranOf, askOf, relationOf } from './model.mjs';

const planTitlesOf = (core) => planTitles(core).map((p) => [p.num, p.title]);

const T = { timeout: 15000 };
const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cockpit-')); made.push(d); return d; };
const write = (root, files) => {
  for (const [rel, text] of Object.entries(files)) {
    const f = path.join(root, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
  }
};

const NOW = Date.parse('2026-11-07T15:00:00Z');
const iso = (minAgo) => new Date(NOW - minAgo * 60000).toISOString();

function digest(o) {
  return toYaml({
    v: 2, session: o.session, source: 'hook', digested: iso(1), project: o.project ?? 'a', subject: o.subject, subject_from: o.subject_from ?? 'ticket', repo: 'fe',
    summary: { subject: o.subject },
    started: o.started ?? iso(120), ended: o.ended ?? iso(90), active_min: 25, tokens: o.tokens ?? 1000, tokens_agents: o.tokens_agents ?? 500,
    turns: 10, tool_calls: 20, peak_context: 50000, models: ['claude-opus-5-5'], cwd: 'C:\\work\\fe', branches: ['fix/x'], eval: false, owner_turns: 3,
    skills: [],
    agents: o.agents ?? [{ type: 'general-purpose', desc: 'Review the diff', result: 'ok', tokens: 500, active_min: 2 }],
    check_counts: { test: { green: 1, red: 0 } },
    checks: [{ kind: 'test', cmd: 'node --test', ts: iso(95), exit: 0 }],
    commits: o.commits ?? [{ sha: 'abc1234', branch: 'fix/x', ts: iso(91) }],
    pushes: 0, prs: 0, edits: 4, interrupts: 0, denials: 0, compactions: 0,
    tool_errors: { Bash: 1 }, flags: o.flags ?? [], refs: { keys: [], prs: [], plans: [] }, tokens_by: o.tokens_by,
  }, { header: ['Run log: fixture'], inline: ['summary'] });
}

const state = (o) => [
  `playbook: "${o.playbook ?? 'bug-resolution'}"`, `subject: "${o.subject}"`, 'run: r1', 'previous: ~', `project: "a"`,
  `status: ${o.status}`, `next: ${o.next ?? 'G2.1'}`, 'route: M', `started: "${o.started ?? iso(100)}"`, `updated: "${o.updated ?? iso(40)}"`,
  `estimate_min: ${o.estimate ?? 60}`, `elapsed_min: ${o.elapsed ?? 30}`, `stop_at_min: ${o.stopAt ?? '~'}`, 'slice: ~', 'session: 1',
  `progress: "${o.subject} · progress line"`, 'plan: ~', '', 'repos:', '  fe:', '    branch: ~', '    base: ~', '    anchor: ~',
  `    worktree: ${o.worktree ? JSON.stringify(o.worktree) : '~'}`, '', 'handoff:', '  resume_at: ~', '  do_not_redo: []', '  decisions: []',
  `  open: [${o.open ? JSON.stringify(o.open) : ''}]`, '  read_first: []', '  reviewers: []', '',
].join('\n');

const ledger = (events) => events.map((e) => JSON.stringify(e)).join('\n') + '\n';

/** A Vault with project a (two tickets, a legacy subject and a legacy run), a Core with one PRD, a registry and transcripts. */
function fixture() {
  const root = tmp();
  const vault = path.join(root, 'vault');
  const core = path.join(root, 'core');
  const sessionsDir = path.join(root, 'sessions');
  const projectsDir = path.join(root, 'projects');
  write(vault, {
    'projects/a/project.yaml': 'id: a\nrepos:\n  fe:\n    remote: "https://example.invalid/a/fe.git"\nbindings:\n  tracker:\n    key_prefix: ABC\n',
    'projects/a/tickets/ABC-1/logs/2026-11-07-aaaaaaaa.yaml': digest({ session: 'aaaaaaaa-0000-0000-0000-000000000001', subject: 'ABC-1', flags: ['last_check_red', 'denied'] }),
    'projects/a/tickets/ABC-1/logs/notes.yaml': '# notes\n- {ts: "2026-11-07T14:00:00.000Z", result: partial, left: "ship sheet"}\n',
    'projects/a/tickets/ABC-1/runs/bug-resolution-r1/state.yaml': state({ subject: 'ABC-1', status: 'waiting-human', updated: iso(45), open: 'G2.1 items 1 to 3' }),
    'projects/a/tickets/ABC-1/runs/bug-resolution-r1/ledger.jsonl': ledger([
      { ts: iso(100), kind: 'step', step: 'S0.2', result: 'project resolved' },
      { ts: iso(99), kind: 'process', pid: 4242, command: 'npm run dev', event: 'started' },
      { ts: iso(80), kind: 'step', step: 'P1.3', result: 'reproduced', session: 'aaaaaaaa-0000-0000-0000-000000000001' },
      { ts: iso(79), kind: 'gate', id: 'G1.7', result: 'pass', evidence: 'E-P1.3' },
      { ts: iso(78), kind: 'evidence', id: 'E-P1.3', claim: 'red test', status: 'confirmed', artifact: 'evidence/G1.md' },
      { ts: iso(50), kind: 'step', step: 'P2.4', result: 'diagnosed' },
      { ts: iso(45), kind: 'gate', id: 'G2.1', result: 'waiting', evidence: 'plan.md' },
    ]),
    'projects/a/tickets/ABC-1/runs/bug-resolution-r1/evidence/G1.md': '# G1\nred\n',
    'projects/a/tickets/ABC-1/runs/bug-resolution-r1/plan.md': '# Go-ahead: ABC-1 Draft row disappears\n\nFacts (no answer needed)\n- 1. not an item: a fact\n\nChoices (answer by number; the recommended answer is marked)\n1. Goal: the unsaved row stays. A) go (recommended)\n2. Fix option: A) drop the extra dependency B) add a guard\n   detail line, not an item\n\nAnswer like "1A 2A". Item 2 left unanswered is taken as A.\n',
    'projects/a/tickets/ABC-1/runs/bug-resolution-r1/intake.md': '# Intake ABC-1 (fetched 2026-11-07)\nSummary: Unsaved draft row disappears\nEnv: TEST\n',
    'tickets/a/ABC-2/runs/feature-development-r1/state.yaml': state({ playbook: 'feature-development', subject: 'ABC-2', status: 'active', next: 'P2.1', updated: iso(200), elapsed: 95, stopAt: 90, worktree: root }),
    'tickets/a/ABC-2/runs/feature-development-r1/ledger.jsonl': ledger([{ ts: iso(200), kind: 'step', step: 'S0.2', result: 'started' }]),
    'tickets/a/ABC-3/logs/2026-11-06-bbbbbbbb.yaml': digest({ session: 'bbbbbbbb-0000-0000-0000-000000000002', subject: 'ABC-3', started: iso(1500), ended: iso(1450) }),
    'tickets/a/ABC-5856/runs/2026-11-06-abc-5856/state.md': '# Run state: ABC-5856\n',
    'tickets/a/ABC-4/logs/2026-11-07-dddddddd.yaml': 'v: 2\nsession: "dddd\nthis is not yaml: [\n',
    'projects/_unregistered/tickets/plan-010/logs/2026-11-07-ffffffff.yaml': digest({ session: 'ffffffff-0000-0000-0000-000000000006', project: '_unregistered', subject: 'plan-010', subject_from: 'plan', started: iso(300), ended: iso(280), tokens_by: { in: 1, out: 2, cache_read: 3, cache_write: 4 } }),
    'inbox/a/2026-11-07-lesson.md': '# lesson\n',
    'inbox/a/2026-11-07-other.md': '# other\n',
  });
  write(core, {
    'playbooks/bug-resolution/SKILL.md': '# bug-resolution\n\n## Bindings\n\n1. not a step\n\n## S0 Start\n\n1. **Project**\n2. **Run state**\n3. Bindings\n\n## P1 Reproduce first (G1, or G-REPRO)\n\n4. **Context map**\n5. Test\n\n## P2 Diagnose (G2.1)\n\n6. Candidates\n\n## Finish\n\n7. Close\n\n## Exits\n',
    'playbooks/pr-feedback/SKILL.md': '# pr-feedback\n\n## S0 Scope\n\n1. a\n\n## G0.4 A PR that is no longer open\n\n## S1 Triage (G1.1)\n\n## Finish\n',
    'changes/010-orchestrator-cockpit/plan.md': '# 010 Orchestrator cockpit: a local live view\n\nbody\n',
    'changes/012-run-artifacts/plan.md': '# Plan 012: one artifact contract for every run folder\n',
  });
  // Live session on ABC-1: busy, with a transcript and one running subagent.
  const liveId = 'cccccccc-0000-0000-0000-000000000003';
  const cwd = 'C:\\work\\fe';
  const base = (o) => ({ sessionId: liveId, cwd, gitBranch: 'fix/ABC-1-draft', ...o });
  const tr = [
    { type: 'ai-title', aiTitle: 'Draft row investigation', sessionId: liveId },
    base({ type: 'user', origin: { kind: 'human' }, timestamp: iso(20), message: { role: 'user', content: 'go on with ABC-1' } }),
    base({ type: 'assistant', timestamp: iso(19), message: { id: 'm1', model: 'claude-legacy-200k', content: [{ type: 'tool_use', id: 'ag1', name: 'Agent', input: { subagent_type: 'Explore', description: 'map the draft form', prompt: 'x' } }], usage: { input_tokens: 170000, output_tokens: 50 } } }),
    base({ type: 'assistant', timestamp: iso(3), message: { id: 'm2', model: 'claude-legacy-200k', content: [{ type: 'tool_use', id: 'b1', name: 'Bash', input: { command: 'npm test SECRET-LIVE-CMD' } }], usage: { input_tokens: 0, output_tokens: 100, cache_read_input_tokens: 2000 } } }),
  ].map((r) => JSON.stringify(r)).join('\n') + '\n';
  // An ended session's transcript, still on disk: its split comes from here while the digest has none (gap G1).
  const ended = (id, ts, usage) => JSON.stringify({ sessionId: 'bbbbbbbb-0000-0000-0000-000000000002', cwd, type: 'assistant', timestamp: ts, message: { id, content: [{ type: 'text', text: 'x' }], usage } });
  const trB = [ended('b-m1', iso(1490), { input_tokens: 5, output_tokens: 10, cache_read_input_tokens: 900, cache_creation_input_tokens: 40 }), ended('b-m1', iso(1490), { input_tokens: 5, output_tokens: 10, cache_read_input_tokens: 900, cache_creation_input_tokens: 40 })].join('\n') + '\n';
  // An idle session on ABC-1 that wrote into the run's folder, then asked the owner a question.
  const gId = 'gggggggg-0000-0000-0000-000000000007';
  const g = (o) => ({ sessionId: gId, cwd, gitBranch: 'fix/ABC-1-draft', ...o });
  const trG = [
    { type: 'ai-title', aiTitle: 'Old title', sessionId: gId },
    g({ type: 'user', origin: { kind: 'human' }, timestamp: iso(40), message: { role: 'user', content: 'run the bug playbook on ABC-1' } }),
    g({ type: 'assistant', timestamp: iso(39), message: { id: 'g1', content: [{ type: 'tool_use', id: 'gb1', name: 'Bash', input: { command: 'node ledger.mjs append "C:\\vault\\projects\\a\\tickets\\ABC-1\\runs\\bug-resolution-r1" step -' } }], usage: { output_tokens: 1 } } }),
    g({ type: 'user', timestamp: iso(39), message: { content: [{ type: 'tool_result', tool_use_id: 'gb1', content: 'ok' }] } }),
    { type: 'ai-title', aiTitle: 'Fix the draft row', sessionId: gId },
    g({ type: 'assistant', timestamp: iso(36), message: { id: 'g2', content: [{ type: 'text', text: 'I need your call on the fix. password=hunter2secretvalue Options: A or B?' }], usage: { output_tokens: 1 } } }),
    g({ type: 'assistant', timestamp: iso(35), message: { id: 'g3', content: [{ type: 'tool_use', id: 'q1', name: 'AskUserQuestion', input: { questions: [{ question: 'Which fix option, A or B?', header: 'Fix', options: [{ label: 'A' }, { label: 'B' }] }] } }], usage: { output_tokens: 1 } } }),
  ].map((r) => JSON.stringify(r)).join('\n') + '\n';
  write(projectsDir, { [`${transcriptSlug(cwd)}/${liveId}.jsonl`]: tr, [`${transcriptSlug(cwd)}/bbbbbbbb-0000-0000-0000-000000000002.jsonl`]: trB, [`${transcriptSlug(cwd)}/${gId}.jsonl`]: trG });
  write(sessionsDir, {
    '100.json': JSON.stringify({ pid: 100, sessionId: liveId, cwd, startedAt: NOW - 25 * 60000, status: 'busy', updatedAt: NOW - 10000, statusUpdatedAt: NOW - 60000, name: 'fe-busy', kind: 'interactive', entrypoint: 'claude-vscode' }),
    '200.json': JSON.stringify({ pid: 200, sessionId: 'aaaaaaaa-0000-0000-0000-000000000001', cwd, startedAt: NOW - 130 * 60000, status: 'idle', updatedAt: NOW - 50 * 60000, statusUpdatedAt: NOW - 50 * 60000, name: 'fe-idle', kind: 'interactive', entrypoint: 'cli' }),
    '300.json': JSON.stringify({ pid: 300, sessionId: 'eeeeeeee-0000-0000-0000-000000000005', cwd, startedAt: NOW - 600 * 60000, status: 'idle', updatedAt: NOW - 500 * 60000, name: 'gone', kind: 'interactive' }),
    '400.json': 'not json',
    '600.json': JSON.stringify({ pid: 600, sessionId: gId, cwd, startedAt: NOW - 41 * 60000, status: 'idle', updatedAt: NOW - 35 * 60000, statusUpdatedAt: NOW - 35 * 60000, name: 'fe-asks', kind: 'interactive' }),
  });
  const alive = new Set([100, 200, 600]);
  const projectOf = () => 'a';
  const opts = { vault, core, sessionsDir, projectsDir, now: NOW, isAlive: (pid) => alive.has(pid), projectOf, cache: createCache() };
  return { root, vault, core, opts, liveId, gId };
}

test('parseFlowYaml reads what the run log writes: block keys, flow maps, block lists of flow maps', T, () => {
  const text = toYaml({ v: 2, session: 'x: y', summary: { a: 1, b: [1, 'two'] }, agents: [{ type: 'Explore', desc: 'say "hi", ok', result: 'ok' }], tool_errors: { Bash: 3 }, flags: [], none: null, yes: true },
    { header: ['comment line'], inline: ['summary'] });
  assert.deepEqual(parseFlowYaml(text), { v: 2, session: 'x: y', summary: { a: 1, b: [1, 'two'] }, agents: [{ type: 'Explore', desc: 'say "hi", ok', result: 'ok' }], tool_errors: { Bash: 3 }, flags: [], none: null, yes: true });
  assert.deepEqual(parseFlowYaml('# notes\n- {ts: "t1", result: ok}\n- {ts: "t2", result: fail, left: "x, y"}\n'), [{ ts: 't1', result: 'ok' }, { ts: 't2', result: 'fail', left: 'x, y' }]);
});

test('phases: lanes from the SKILL phase headings, with the step numbers and gates under each', T, () => {
  const { core } = fixture();
  const ph = phasesOf(core);
  assert.deepEqual(ph['bug-resolution'].lanes.map((l) => [l.key, l.title]), [['S0', 'Start'], ['P1', 'Reproduce first'], ['P2', 'Diagnose'], ['F', 'Finish']]);
  assert.deepEqual(ph['pr-feedback'].lanes.map((l) => l.key), ['S0', 'S1', 'F'], 'a heading that is not a phase (G0.4 exit) is no lane');
  const bug = ph['bug-resolution'];
  assert.equal(laneOf('S2', 'S0', bug), 'S0', 'a flat step number maps through the numbered list');
  assert.equal(laneOf('S4', 'S0', bug), 'P1');
  assert.equal(laneOf('P1.3', 'S0', bug), 'P1', 'a phase-qualified step maps by its prefix');
  assert.equal(laneOf('G1', 'S0', bug), 'P1', 'a gate maps to the heading that names it');
  assert.equal(laneOf('G-DOD', 'P2', bug), 'P2', 'an unnamed gate takes the lane of the event before it');
  assert.equal(laneOf('END', 'P2', bug), 'F');
  assert.equal(laneOf('S1', 'S0', ph['pr-feedback']), 'S1', 'an exact lane key wins over a step number');
  assert.equal(laneOf('S7', 'S0', null), 'S7', 'no SKILL: the ID itself');
});

test('snapshot: sessions from digests (both layouts) and the live registry, each once', T, () => {
  const { opts, liveId } = fixture();
  const s = buildSnapshot(opts);
  const ids = s.sessions.map((x) => x.id).sort();
  assert.deepEqual(ids, ['aaaaaaaa-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'ffffffff-0000-0000-0000-000000000006', 'gggggggg-0000-0000-0000-000000000007', liveId].sort(), 'the dead registry entry without transcript is not a session');
  const live = s.sessions.find((x) => x.id === liveId);
  assert.equal(live.live, true);
  assert.equal(live.status, 'busy');
  assert.equal(live.name, 'fe-busy');
  assert.equal(live.subject, 'ABC-1');
  assert.equal(live.project, 'a');
  assert.ok(live.peak_context >= 170000);
  assert.deepEqual(live.agents.map((a) => a.desc), ['map the draft form']);
  const idle = s.sessions.find((x) => x.id.startsWith('aaaaaaaa'));
  assert.equal(idle.live, true, 'a digested session whose registry entry is alive is live');
  assert.equal(idle.status, 'idle');
  assert.equal(idle.tokens_total, 1500);
  assert.equal(idle.context_window, 1_000_000, 'the Claude 5 family runs with a 1M window');
  assert.equal(live.context_window, 200_000, 'any other model: 200k');
  const old = s.sessions.find((x) => x.id.startsWith('bbbbbbbb'));
  assert.equal(old.live, false);
  assert.equal(old.status, 'ended');
  assert.equal(old.subject, 'ABC-3');
});

test('tokens: the split comes from the digest when it has one, else from the transcript; new work = input + output + cache write', T, () => {
  const { opts, liveId } = fixture();
  const s = buildSnapshot(opts);
  const by = (id) => s.sessions.find((x) => x.id.startsWith(id));
  assert.deepEqual(by('ffffffff').tokens_by, { in: 1, out: 2, cache_read: 3, cache_write: 4, source: 'digest' });
  assert.equal(by('ffffffff').tokens_new, 7);
  assert.deepEqual(by('bbbbbbbb').tokens_by, { in: 5, out: 10, cache_read: 900, cache_write: 40, source: 'transcript' }, 'a repeated message id counts once');
  assert.equal(by('bbbbbbbb').tokens_new, 55);
  assert.equal(by('aaaaaaaa').tokens_by, null, 'no digest split and no transcript: unknown, never guessed');
  assert.equal(by('aaaaaaaa').tokens_new, null);
  assert.deepEqual(by(liveId).tokens_by, { in: 170000, out: 150, cache_read: 2000, cache_write: 0, source: 'transcript' });
});

test('live activity: new-work tokens per 5 minutes over the last hour, and the tool running now (name only)', T, () => {
  const { opts, liveId } = fixture();
  const s = buildSnapshot(opts);
  const live = s.sessions.find((x) => x.id === liveId);
  assert.equal(live.activity.buckets.length, 12);
  assert.equal(live.activity.buckets[11], 100, 'm2, 3 minutes ago');
  assert.equal(live.activity.buckets[8], 170050, 'm1, 19 minutes ago');
  assert.deepEqual(live.activity.now, { tool: 'Bash', since: new Date(NOW - 3 * 60000).toISOString() });
  assert.ok(!JSON.stringify(s).includes('SECRET-LIVE-CMD'), 'never the command');
  assert.equal(s.sessions.find((x) => x.id.startsWith('bbbbbbbb')).activity, null, 'ended sessions carry no live activity');
});

test('usageOf: a tool call without a timestamp is never "running now" and never breaks the snapshot', T, () => {
  const lines = [JSON.stringify({ type: 'assistant', message: { id: 'x', content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: {} }], usage: { output_tokens: 1 } } })];
  assert.equal(usageOf(lines, NOW).now, null);
  assert.equal(usageOf(lines, NOW).by.out, 1);
});

test('subjects: a kind for each, and a plan takes its title from changes/', T, () => {
  const { opts } = fixture();
  const s = buildSnapshot(opts);
  const row = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.equal(row('ABC-1').kind, 'ticket');
  assert.equal(row('plan-010').kind, 'plan');
  assert.equal(row('plan-010').title, '010 Orchestrator cockpit');
  assert.equal(row('ABC-3').title, null, 'no run, no session title: the key only');
  assert.equal(row('plan-010').title, '010 Orchestrator cockpit', 'a plan keeps its changes/ title over any session title');
  assert.deepEqual(planTitlesOf(opts.core), [['010', '010 Orchestrator cockpit'], ['012', '012 one artifact contract for every run folder']]);
  assert.equal(row('plan-010').tokens_new, 7);
});

test('context: a session is titled by the harness (its latest ai-title), never by its prompt', T, () => {
  const { opts, liveId, gId } = fixture();
  const s = buildSnapshot(opts);
  assert.equal(s.sessions.find((x) => x.id === liveId).title, 'Draft row investigation');
  assert.equal(s.sessions.find((x) => x.id === gId).title, 'Fix the draft row', 'the latest title wins');
  assert.equal(s.sessions.find((x) => x.id.startsWith('aaaaaaaa')).title, null, 'no transcript: no title');
});

test('context: an idle session says what it asks: the open question, and its last message, redacted and cut', T, () => {
  const { opts, gId, liveId } = fixture();
  const s = buildSnapshot(opts);
  const g = s.sessions.find((x) => x.id === gId);
  assert.deepEqual(g.asking, ['Which fix option, A or B?']);
  assert.match(g.last_text, /I need your call on the fix/);
  assert.ok(!JSON.stringify(s).includes('hunter2secretvalue'), 'a credential in the message is redacted');
  assert.ok(!JSON.stringify(s).includes('run the bug playbook'), 'never the prompt');
  assert.deepEqual(s.sessions.find((x) => x.id === liveId).asking, []);
});

test('tokens: a digest with the G1 split (tokens_by + tokens_agents_by) is read as their sum, through the run log YAML', T, () => {
  const { vault, opts } = fixture();
  write(vault, {
    'projects/a/tickets/ABC-11/logs/2026-11-07-11111111.yaml': toYaml({ v: 2, session: '11111111-x', project: 'a', subject: 'ABC-11', started: iso(30), ended: iso(20), tokens: 110, tokens_agents: 22,
      tokens_by: { in: 10, out: 20, cache_read: 70, cache_write: 10 }, tokens_agents_by: { in: 1, out: 2, cache_read: 18, cache_write: 1 },
      agents: [{ type: 'Explore', desc: 'x', result: 'ok', tokens: 22, tokens_by: { in: 1, out: 2, cache_read: 18, cache_write: 1 } }] }, { header: ['fixture'] }),
  });
  const s = buildSnapshot(opts).sessions.find((x) => x.id === '11111111-x');
  assert.deepEqual(s.tokens_by, { in: 11, out: 22, cache_read: 88, cache_write: 11, source: 'digest' });
  assert.equal(s.tokens_new, 44);
});

test('waiting run under plan 012: `sheet` is a kind whose file is sheets/<kind>.md; an exception stop has no file', T, () => {
  const { vault, opts } = fixture();
  const run = (sub, sheet) => ({
    [`projects/a/tickets/${sub}/runs/bug-resolution-r1/state.yaml`]: state({ subject: sub, status: 'waiting-human', open: 'item 1 needs the tenant' }),
    [`projects/a/tickets/${sub}/runs/bug-resolution-r1/ledger.jsonl`]: ledger([{ ts: iso(40), kind: 'gate', id: 'G2', result: 'waiting', evidence: 'x', sheet }]),
  });
  write(vault, { ...run('ABC-21', 'go-ahead'), ...run('ABC-22', 'X-INFO'), 'projects/a/tickets/ABC-21/runs/bug-resolution-r1/sheets/go-ahead.md': '# Go-ahead: ABC-21 thing\n\nChoices\n1. Goal. A) go\n' });
  const s = buildSnapshot(opts);
  const w = (sub) => s.runs.find((r) => r.subject === sub).waiting;
  assert.equal(w('ABC-21').sheet_file, 'sheets/go-ahead.md');
  assert.deepEqual(w('ABC-21').items, ['1. Goal. A) go']);
  assert.equal(w('ABC-22').sheet, 'X-INFO');
  assert.equal(w('ABC-22').sheet_file, null, 'an exception stop asks in handoff.open, not in a file');
  assert.deepEqual(w('ABC-22').open, ['item 1 needs the tenant']);
});

test('slice 5: what ran in a session, in counts a person reads', T, () => {
  const r = ranOf({
    skills: [{ name: 'write-tests', result: 'ok' }, { name: 'write-tests', result: 'ok' }, { name: 'create-pr', result: 'error' }, { name: 'review', result: 'ok', by: 'agent:x' }],
    agents: [{ result: 'ok' }, { result: 'ok' }, { result: 'error' }, { result: 'launched' }],
    checks: [{ exit: 0, ts: 't1' }, { exit: 1, ts: 't2' }, { exit: 0, ts: 't3' }],
    commits: [{ sha: 'a1' }, { sha: 'b2' }], pushes: 1, prs: 0, interrupts: 2, denials: 1, compactions: 0,
  });
  assert.deepEqual(r.skills, [{ name: 'write-tests', ok: 2, error: 0 }, { name: 'create-pr', ok: 0, error: 1 }, { name: 'review', ok: 1, error: 0 }]);
  assert.deepEqual(r.agents, { ok: 2, error: 1, other: 1 });
  assert.deepEqual(r.checks, { green: 2, red: 1, last: 'green' });
  assert.deepEqual([r.commits, r.pushes, r.prs, r.interrupts, r.denials, r.compactions], [2, 1, 0, 2, 1, 0]);
});

test('slice 5: what a session expects from you: a question, a decision with options, or a report', T, () => {
  assert.deepEqual(askOf('', ['Which option, A or B?']), { kind: 'question', questions: ['Which option, A or B?'], options: [], summary: null });
  const d = askOf('A fatia 1 está pronta. Segue a folha de decisão:\n1. Escopo: A) seguir B) parar\n2. Estimativa: 40 min\nResponda como "1A 2A". Posso seguir?', []);
  assert.equal(d.kind, 'decision');
  assert.deepEqual(d.options, ['1. Escopo: A) seguir B) parar', '2. Estimativa: 40 min']);
  assert.deepEqual(d.questions, ['Posso seguir?']);
  assert.equal(d.summary, 'A fatia 1 está pronta.');
  const q = askOf('I ran the tests. Should I open the PR now?', []);
  assert.equal(q.kind, 'question');
  assert.deepEqual(q.questions, ['Should I open the PR now?']);
  const done = askOf('All four items are fixed (commit 85ba6de). Tests are green.', []);
  assert.deepEqual([done.kind, done.summary, done.questions], ['report', 'All four items are fixed (commit 85ba6de).', []]);
  assert.equal(askOf(null, []), null);
});

test('slice 5: stage spans of a run: each phase from its first to its last event, with status and gates', T, () => {
  const { opts } = fixture();
  const r = buildSnapshot(opts).runs.find((x) => x.id === 'a/ABC-1/bug-resolution-r1');
  assert.deepEqual(r.timeline.phases.map((p) => [p.key, p.status, p.steps, p.gates.map((g) => `${g.id}:${g.result}`).join()]), [
    ['S0', 'done', 1, ''], ['P1', 'done', 1, 'G1.7:pass'], ['P2', 'waiting', 1, 'G2.1:waiting'], ['F', 'upcoming', 0, ''],
  ]);
  const p1 = r.timeline.phases[1];
  assert.equal(p1.start, iso(80));
  assert.equal(p1.end, iso(79));
  assert.equal(r.timeline.phases[3].start, null, 'a phase not reached has no span');
});

test('slice 5: projects carry their real name and repos the name of their remote', T, () => {
  const { vault, opts } = fixture();
  write(vault, { 'projects/a/project.yaml': 'id: a\nname: "shop (front end)"\nrepos:\n  fe:\n    remote: "https://example.invalid/acme/shop-client.git"\nbindings:\n  tracker:\n    key_prefix: ABC\n' });
  const p = buildSnapshot({ ...opts, cache: createCache() }).projects.find((x) => x.id === 'a');
  assert.equal(p.name, 'shop (front end)');
  assert.deepEqual(p.repos, [{ key: 'fe', name: 'shop-client' }]);
});

test.skip('slice 5 (replaced by the redesign: no session-title fallback): a ticket without intake takes the title of a session naming its key, else its oldest session', T, () => {
  const { vault, opts } = fixture();
  const dg = (id, subject, started, title) => digest({ session: id, subject, started, ended: started }).replace('v: 2\n', `v: 2\ntitle: "${title}"\n`);
  write(vault, {
    'projects/a/tickets/ABC-31/logs/2026-11-07-31000001.yaml': dg('31000001-x', 'ABC-31', iso(500), 'First look'),
    'projects/a/tickets/ABC-31/logs/2026-11-07-31000002.yaml': dg('31000002-x', 'ABC-31', iso(300), 'ABC-31 e2e tests'),
    'projects/a/tickets/ABC-31/logs/2026-11-07-31000003.yaml': dg('31000003-x', 'ABC-31', iso(100), 'Unrelated cockpit work'),
    'projects/a/tickets/ABC-32/logs/2026-11-07-32000001.yaml': dg('32000001-x', 'ABC-32', iso(500), 'Oldest title'),
    'projects/a/tickets/ABC-32/logs/2026-11-07-32000002.yaml': dg('32000002-x', 'ABC-32', iso(100), 'Newest title'),
  });
  const s = buildSnapshot(opts);
  assert.equal(s.subjects.find((x) => x.subject === 'ABC-31').title, 'ABC-31 e2e tests');
  assert.equal(s.subjects.find((x) => x.subject === 'ABC-32').title, 'Oldest title');
});

test('redesign: a session worked on its subject, or only mentioned it', T, () => {
  const k = (key, confirmed, weight = 10) => ({ key, confirmed, weight });
  assert.deepEqual(relationOf({ subject: 'ABC-1', keys: [k('ABC-1', true)], branches: [], title: null }), { relation: 'worked', why: 'its tracker call or checkout confirmed ABC-1' });
  assert.equal(relationOf({ subject: 'ABC-1', keys: [k('ABC-1', false)], branches: ['fix/ABC-1-x'], title: null }).relation, 'worked', 'its branch names the key');
  assert.equal(relationOf({ subject: 'ABC-1', keys: [k('ABC-1', false, 1)], branches: [], title: 'ABC-1 missing fixes' }).relation, 'worked', 'its title names the key');
  assert.deepEqual(relationOf({ subject: 'ABC-1', keys: [k('ABC-1', false, 18), k('ABC-9', true)], branches: [], title: 'PR reviews' }), { relation: 'mentioned', why: 'it confirmed ABC-9 and only mentioned ABC-1' });
  assert.equal(relationOf({ subject: 'ABC-1', keys: [k('ABC-1', false, 1)], branches: ['main'], title: 'Cockpit work' }).relation, 'mentioned', 'one passing mention');
  assert.deepEqual(relationOf({ subject: 'ABC-1', keys: [k('ABC-1', false, 60)], branches: ['main'], title: 'Cockpit work' }), { relation: 'mentioned', why: 'it cited ABC-1 but never fetched it, checked it out or named it' }, 'citing a key often is still only citing it');
  assert.equal(relationOf({ subject: 'ABC-1', keys: [], branches: [], title: null }).relation, 'worked', 'no evidence either way: never hidden');
  assert.equal(relationOf({ subject: 'plan-010', keys: [], branches: [], title: null }).relation, 'worked', 'only ticket subjects are judged');
});

test('redesign: the tracker title and its parent come from the tracker calls of a transcript', T, () => {
  const call = (id, input) => JSON.stringify({ type: 'assistant', timestamp: iso(5), message: { id: `m-${id}`, content: [{ type: 'tool_use', id, name: 'mcp__tracker__getJiraIssue', input }], usage: { output_tokens: 1 } } });
  const res = (id, obj) => JSON.stringify({ type: 'user', timestamp: iso(5), message: { content: [{ type: 'tool_result', tool_use_id: id, content: [{ type: 'text', text: JSON.stringify(obj) }] }] } });
  const lines = [
    call('t1', { issueIdOrKey: 'ABC-41' }), res('t1', { issues: { nodes: [{ key: 'ABC-41', fields: { summary: 'Draft row vanishes', parent: { key: 'ABC-40', fields: { summary: 'Drafts epic' } } } }] } }),
    call('t2', { issueIdOrKey: 'ABC-42' }), res('t2', { key: 'ABC-42', fields: { summary: 'Second ticket password=hunter2secretvalue' } }),
    JSON.stringify({ type: 'assistant', message: { id: 'm-t3', content: [{ type: 'tool_use', id: 't3', name: 'mcp__tracker__addCommentToJiraIssue', input: { issueIdOrKey: 'ABC-43' } }] } }), res('t3', { id: '1', body: 'x' }),
  ];
  const t = usageOf(lines).tracker;
  assert.deepEqual(t['ABC-41'], { title: 'Draft row vanishes', parent_key: 'ABC-40', parent_title: 'Drafts epic' });
  assert.equal(t['ABC-42'].title.includes('hunter2secretvalue'), false, 'redacted');
  assert.equal(t['ABC-43'], undefined, 'a comment call carries no title');
  // Plan 013: its status, status category and issue type when the answer has them.
  const st = usageOf([call('t4', { issueIdOrKey: 'ABC-44' }), res('t4', { key: 'ABC-44', fields: { summary: 'Crash on save', status: { name: 'Closed', statusCategory: { key: 'done' } }, issuetype: { name: 'Bug' } } })]).tracker;
  assert.deepEqual(st['ABC-44'], { title: 'Crash on save', parent_key: null, parent_title: null, status: 'Closed', category: 'done', type: 'Bug' });
});

test('task progress (plan 013): a subject row carries its state, outcome and stages; a session its story and last message', T, () => {
  const { vault, opts } = fixture();
  const dg = (id, subject, o = {}) => toYaml({
    v: 2, session: id, project: 'a', subject, subject_from: o.from ?? 'ticket', started: o.started ?? iso(300), ended: o.ended ?? iso(240), tokens: 100, tokens_agents: 0,
    branches: o.branches ?? ['fix/ABC-50-save'], checks: o.checks ?? [], commits: o.commits ?? [], pushes: o.pushes ?? 0, prs: 0, edits: 3,
    last_text: o.last_text, pr_titles: [], areas: [{ path: 'src', edits: 3 }], refs: { keys: [{ key: 'ABC-50', weight: 9, confirmed: true }], prs: [], plans: [] },
  }, { header: ['fixture'] });
  write(vault, {
    'projects/a/tickets/ABC-50/logs/2026-11-07-50000001.yaml': dg('50000001-aaaa', 'ABC-50', {
      checks: [{ kind: 'test', cmd: 'npm test', ts: iso(290), exit: 1 }, { kind: 'test', cmd: 'npm test', ts: iso(250), exit: 0 }],
      commits: [{ sha: 'c50', branch: 'fix/ABC-50-save', ts: iso(260), subject: 'Keep the draft on save' }], pushes: 1,
      last_text: 'Fixed and pushed; the regression test is green.',
    }),
    'projects/a/tickets/ABC-50/logs/notes.yaml': `# notes\n- {ts: "${iso(239)}", result: ok, session: "50000001-aaaa", title: "Draft kept on save", did: "Reproduced, fixed, retested"}\n`,
    'projects/a/tickets/WIP-fix-abc-50-save/logs/2026-11-07-50000002.yaml': dg('50000002-bbbb', 'WIP-fix-abc-50-save', { from: 'branch', started: iso(500), ended: iso(480) }),
  });
  const s = buildSnapshot(opts);
  const row = s.subjects.find((x) => x.subject === 'ABC-50');
  assert.equal(row.state.column, 'finished');
  assert.deepEqual([row.outcome.value, row.outcome.from, row.outcome.confidence], ['done', 'note', 'confirmed']);
  const reached = row.milestones.stepper.filter((x) => x.reached).map((x) => x.key);
  for (const k of ['started', 'implemented', 'verified', 'shipped', 'closed']) assert.ok(reached.includes(k), k);
  assert.equal(row.milestones.current, 'closed');
  assert.deepEqual(row.aliases, ['WIP-fix-abc-50-save'], 'the branch subject naming the ticket joins it');
  assert.equal(s.subjects.find((x) => x.subject === 'WIP-fix-abc-50-save').alias_of, 'ABC-50');
  const ses = s.sessions.find((x) => x.id === '50000001-aaaa');
  assert.deepEqual([ses.story.headline, ses.story.body, ses.story.from], ['Draft kept on save', 'Reproduced, fixed, retested', 'note']);
  assert.equal(ses.last_text, 'Fixed and pushed; the regression test is green.', 'an ended session keeps its last message from the digest');
  assert.deepEqual(ses.commits[0].subject, 'Keep the draft on save');
  assert.deepEqual(ses.areas, [{ path: 'src', edits: 3 }]);
  const waiting = s.subjects.find((x) => x.subject === 'ABC-1');
  assert.equal(waiting.state.column, 'running', 'a busy session on it');
  assert.equal(waiting.outcome.from, 'run');
});

test('review r1: a tracker close is dated by the session that read it, so later work reopens it; a null note line is dropped', T, () => {
  const { vault, opts } = fixture();
  const dg = (id, subject, started, ended, tracker) => toYaml({ v: 2, session: id, project: 'a', subject, subject_from: 'ticket', started, ended, tokens: 1, tokens_agents: 0, branches: [`fix/${subject}`], refs: { keys: [{ key: subject, weight: 9, confirmed: true }], prs: [], plans: [] }, ...(tracker ? { tracker } : {}) }, { header: ['fixture'] });
  const done = (key) => ({ [key]: { title: 'Crash on save', status: 'Done', category: 'done', type: 'Bug' } });
  write(vault, {
    'projects/a/tickets/ABC-60/logs/2026-11-07-60000001.yaml': dg('60000001-a', 'ABC-60', iso(500), iso(450), done('ABC-60')),
    'projects/a/tickets/ABC-60/logs/notes.yaml': '# notes\n- ~\n',
    'projects/a/tickets/ABC-61/logs/2026-11-07-61000001.yaml': dg('61000001-a', 'ABC-61', iso(500), iso(450), done('ABC-61')),
    'projects/a/tickets/ABC-61/logs/2026-11-07-61000002.yaml': dg('61000002-a', 'ABC-61', iso(100), iso(60)),
  });
  const s = buildSnapshot(opts);
  const closed = s.subjects.find((x) => x.subject === 'ABC-60');
  assert.deepEqual([closed.outcome.value, closed.outcome.from, closed.outcome.since], ['done', 'tracker', iso(450)]);
  assert.equal(closed.bug, true, 'the tracker says Bug');
  assert.deepEqual(closed.notes, [], 'a null note line is dropped');
  assert.equal(s.subjects.find((x) => x.subject === 'ABC-61').outcome.reopened, true);
});

test('review r2: a live session that reads a closed ticket does not resolve its own alerts', T, () => {
  const { opts } = fixture();
  const id = 'hhhhhhhh-0000-0000-0000-000000000070';
  const cwd = 'C:\\work\\fe';
  const h = (o) => JSON.stringify({ sessionId: id, cwd, gitBranch: 'fix/ABC-70-follow-up', ...o });
  write(opts.projectsDir, { [`${transcriptSlug(cwd)}/${id}.jsonl`]: [
    h({ type: 'user', origin: { kind: 'human' }, timestamp: iso(60), message: { role: 'user', content: 'follow up on ABC-70' } }),
    h({ type: 'assistant', timestamp: iso(58), message: { id: 'h1', content: [{ type: 'tool_use', id: 'tj', name: 'mcp__tracker__getJiraIssue', input: { issueIdOrKey: 'ABC-70' } }], usage: { output_tokens: 1 } } }),
    h({ type: 'user', timestamp: iso(58), message: { content: [{ type: 'tool_result', tool_use_id: 'tj', content: [{ type: 'text', text: JSON.stringify({ key: 'ABC-70', fields: { summary: 'Old fix', status: { name: 'Done', statusCategory: { key: 'done' } } } }) }] }] } }),
    h({ type: 'assistant', timestamp: iso(50), message: { id: 'h2', content: [{ type: 'text', text: 'Shall I reopen it?' }], usage: { output_tokens: 1 } } }),
  ].join('\n') + '\n' });
  write(opts.sessionsDir, { '700.json': JSON.stringify({ pid: 700, sessionId: id, cwd, startedAt: NOW - 61 * 60000, status: 'idle', updatedAt: NOW - 50 * 60000, statusUpdatedAt: NOW - 50 * 60000, name: 'fe-follow', kind: 'interactive' }) });
  const s = buildSnapshot({ ...opts, isAlive: (pid) => pid === 700 || opts.isAlive(pid) });
  assert.ok(s.alerts.some((a) => a.id === 'ALR-WAITING' && a.session === id), 'its waiting alert stays');
  assert.ok(!s.alerts_resolved.some((a) => a.session === id));
});

test('redesign: a ticket is titled by its intake, else the tracker, else its key; sessions that only mentioned it stay apart', T, () => {
  const { vault, opts } = fixture();
  const k = (key, confirmed, weight) => ({ key, confirmed, weight });
  const dg = (id, subject, started, title, keys) => toYaml({ v: 2, session: id, project: 'a', subject, subject_from: 'ticket', title, started, ended: started, tokens: 100, tokens_agents: 0, branches: ['main'], commits: [{ sha: 'c1', ts: started }], refs: { keys, prs: [], plans: [] } }, { header: ['fixture'] });
  write(vault, {
    'projects/a/tickets/ABC-31/logs/2026-11-07-31000001.yaml': dg('31000001-x', 'ABC-31', iso(500), 'First look', [k('ABC-31', true, 40)]),
    'projects/a/tickets/ABC-31/logs/2026-11-07-31000002.yaml': dg('31000002-x', 'ABC-31', iso(100), 'PR reviews', [k('ABC-31', false, 9), k('ABC-77', true, 6)]),
  });
  const s = buildSnapshot(opts);
  const row = s.subjects.find((x) => x.subject === 'ABC-31');
  assert.equal(row.title, null, 'session titles say what a session did, not what the ticket is');
  assert.deepEqual(row.sessions, ['31000001-x']);
  assert.deepEqual(row.mentioned, ['31000002-x']);
  assert.equal(row.commits, 1, 'totals count the sessions that worked on it');
  assert.equal(s.sessions.find((x) => x.id === '31000002-x').relation, 'mentioned');
});

test('usageOf: only writes into a run folder count as working on it; reads do not', T, () => {
  const call = (name, input) => JSON.stringify({ type: 'assistant', message: { id: name, content: [{ type: 'tool_use', id: `t-${name}`, name, input }] } });
  const P = 'C:\\v\\projects\\a\\tickets\\T-1\\runs\\bug-resolution-r1';
  assert.deepEqual(usageOf([call('Read', { file_path: `${P}\\plan.md` }), call('Grep', { path: P }), call('Bash', { command: `cat "${P}/state.yaml"` })]).run_refs, []);
  assert.deepEqual(usageOf([call('Edit', { file_path: `${P}\\plan.md` })]).run_refs, ['T-1/bug-resolution-r1']);
  assert.deepEqual(usageOf([call('Bash', { command: `node tools/run-state/ledger.mjs append "${P}" step -` })]).run_refs, ['T-1/bug-resolution-r1']);
  assert.deepEqual(usageOf([call('Bash', { command: `echo x > "${P}/evidence/E-S3.md"` })]).run_refs, ['T-1/bug-resolution-r1']);
});

test('correlation: a session whose tool calls wrote into a run folder is confirmed for that run', T, () => {
  const { opts, gId, liveId } = fixture();
  const s = buildSnapshot(opts);
  const r = s.runs.find((x) => x.id === 'a/ABC-1/bug-resolution-r1');
  const links = Object.fromEntries(r.sessions.map((x) => [x.id, x.link]));
  assert.equal(links[gId], 'confirmed');
  assert.equal(links[liveId], 'probable', 'same subject and time only');
});

test('waiting run: the sheet it waits on, its numbered choices and the answer format; the ticket title from the intake', T, () => {
  const { opts } = fixture();
  const s = buildSnapshot(opts);
  const r = s.runs.find((x) => x.id === 'a/ABC-1/bug-resolution-r1');
  assert.equal(r.waiting.sheet_file, 'plan.md', 'named in handoff.open, or the first sheet found');
  assert.equal(r.waiting.sheet_title, 'Go-ahead: ABC-1 Draft row disappears');
  assert.deepEqual(r.waiting.items, ['1. Goal: the unsaved row stays. A) go (recommended)', '2. Fix option: A) drop the extra dependency B) add a guard']);
  assert.equal(r.waiting.answer_hint, 'Answer like "1A 2A". Item 2 left unanswered is taken as A.');
  assert.equal(r.title, 'Unsaved draft row disappears');
  assert.equal(s.subjects.find((x) => x.subject === 'ABC-1').title, 'Unsaved draft row disappears');
});

test('review fixes: hostile or malformed store values never break the snapshot nor reach the page as markup', T, () => {
  const { vault, opts, root } = fixture();
  write(vault, {
    // A digest whose counters are strings and whose lists are scalars.
    'projects/a/tickets/ABC-7/logs/2026-11-07-77777777.yaml': 'v: 2\nsession: "77777777-x"\nproject: a\nsubject: ABC-7\nstarted: "2026-11-07T14:00:00.000Z"\nowner_turns: "<form>x</form>"\nedits: "<b>x</b>"\nagents: 3\nchecks: 4\ncommits: 5\nflags: 6\n',
  });
  write(root, { 'sessions/500.json': JSON.stringify({ pid: 500, sessionId: 'bad-start', cwd: 'C:\\work\\fe', startedAt: 'x', status: 'busy', updatedAt: NOW }) });
  const s = buildSnapshot({ ...opts, isAlive: (pid) => [100, 200, 500].includes(pid) });
  const d = s.sessions.find((x) => x.id === '77777777-x');
  assert.equal(d.owner_turns, 0);
  assert.equal(d.edits, 0);
  assert.deepEqual([d.agents, d.checks, d.commits, d.flags], [[], [], [], []]);
  assert.ok(s.sessions.some((x) => x.id === 'bad-start'), 'a bad startedAt is no start, not a crash');
});

test('review fixes: a "busy" entry whose transcript has been quiet for an hour is not working; a dead one with a transcript is ended', T, () => {
  const { opts, root, liveId } = fixture();
  const tr = path.join(opts.projectsDir, transcriptSlug('C:\\work\\fe'), `${liveId}.jsonl`);
  const old = new Date(NOW - 90 * 60000);
  fs.utimesSync(tr, old, old);
  let s = buildSnapshot({ ...opts, cache: createCache() });
  assert.equal(s.sessions.find((x) => x.id === liveId).status, 'idle', 'PID alive (or reused), transcript quiet 90 min');
  s = buildSnapshot({ ...opts, cache: createCache(), isAlive: (pid) => pid === 200 });
  const gone = s.sessions.find((x) => x.id === liveId);
  assert.equal(gone.live, false, 'process gone: ended, kept from its transcript until the catch-up digests it');
  assert.equal(gone.status, 'ended');
  void root;
});

test('review fixes: confirmed links need the full id or an 8-character prefix; unfiled means no project or no subject', T, () => {
  const { vault, opts } = fixture();
  write(vault, {
    'projects/a/tickets/ABC-8/runs/bug-resolution-r1/state.yaml': state({ subject: 'ABC-8', status: 'done', next: 'END' }),
    'projects/a/tickets/ABC-8/runs/bug-resolution-r1/ledger.jsonl': ledger([{ ts: iso(50), kind: 'step', step: 'S0.2', result: 'x', session: 'a' }, { ts: iso(49), kind: 'answer', sheet: 'plan.md', item: 1, verbatim: 'OWNER-WORDS-SENTINEL' }, { ts: iso(48), kind: 'process', pid: 9, command: 'SECRET-PROC-CMD', event: 'started' }]),
  });
  const s = buildSnapshot(opts);
  const r = s.runs.find((x) => x.id === 'a/ABC-8/bug-resolution-r1');
  assert.ok(!r.sessions.some((l) => l.link === 'confirmed'), 'a one-letter session value confirms nothing');
  const json = JSON.stringify({ ...s, runs: s.runs.map(({ events, ...x }) => x) });
  assert.ok(!json.includes('OWNER-WORDS-SENTINEL'), "the owner's answer text stays in the ledger");
  assert.ok(!json.includes('SECRET-PROC-CMD'), 'process commands stay in the ledger');
});

test('snapshot: an unreadable file is skipped and listed, never fatal', T, () => {
  const { opts } = fixture();
  const s = buildSnapshot(opts);
  const skipped = s.skipped.map((x) => x.file.replaceAll('\\', '/'));
  assert.ok(skipped.some((f) => f.endsWith('tickets/a/ABC-4/logs/2026-11-07-dddddddd.yaml')));
  assert.ok(skipped.some((f) => f.endsWith('sessions/400.json')));
});

test('runs: state, timeline lanes, waiting gate, evidence, files, legacy run', T, () => {
  const { opts } = fixture();
  const s = buildSnapshot(opts);
  const r = s.runs.find((x) => x.id === 'a/ABC-1/bug-resolution-r1');
  assert.equal(r.status, 'waiting-human');
  assert.equal(r.playbook, 'bug-resolution');
  const { gate, sheet, since, open } = r.waiting;
  assert.deepEqual({ gate, sheet, since, open }, { gate: 'G2.1', sheet: null, since: r.events.at(-1).ts, open: ['G2.1 items 1 to 3'] });
  assert.deepEqual(r.timeline.lanes.map((l) => l.key), ['S0', 'P1', 'P2', 'F']);
  assert.deepEqual(r.timeline.marks.filter((m) => m.kind === 'gate').map((m) => [m.label, m.lane, m.result]), [['G1.7', 'P1', 'pass'], ['G2.1', 'P2', 'waiting']]);
  assert.deepEqual(r.timeline.marks.filter((m) => m.kind === 'step').map((m) => [m.label, m.lane]), [['S0.2', 'S0'], ['P1.3', 'P1'], ['P2.4', 'P2']]);
  assert.deepEqual(r.evidence.map((e) => [e.id, e.status]), [['E-P1.3', 'confirmed']]);
  assert.deepEqual(r.files.sort(), ['evidence/G1.md', 'intake.md', 'ledger.jsonl', 'plan.md', 'state.yaml']);
  const legacy = s.runs.find((x) => x.subject === 'ABC-5856');
  assert.equal(legacy.legacy, true);
  assert.deepEqual(legacy.files, ['state.md']);
});

test('correlation: a ledger line with the session id is confirmed; subject and time overlap is probable', T, () => {
  const { opts, liveId } = fixture();
  const s = buildSnapshot(opts);
  const r = s.runs.find((x) => x.id === 'a/ABC-1/bug-resolution-r1');
  const links = Object.fromEntries(r.sessions.map((x) => [x.id, x.link]));
  assert.equal(links['aaaaaaaa-0000-0000-0000-000000000001'], 'confirmed');
  assert.equal(links[liveId], 'probable');
  assert.equal(s.sessions.find((x) => x.id === liveId).runs[0].link, 'probable');
});

test('subjects: one row per project and subject with its latest run, tokens, sessions and notes', T, () => {
  const { opts } = fixture();
  const s = buildSnapshot(opts);
  const row = s.subjects.find((x) => x.project === 'a' && x.subject === 'ABC-1');
  assert.equal(row.status, 'waiting-human');
  assert.equal(row.playbook, 'bug-resolution');
  assert.equal(row.sessions.length, 3);
  assert.ok(row.tokens >= 1500);
  assert.equal(row.commits, 1);
  assert.deepEqual(row.notes.map((n) => n.result), ['partial']);
  const p = s.projects.find((x) => x.id === 'a');
  assert.equal(p.lessons, 2);
  assert.equal(p.live, 3);
});

test('alerts: budget, process, stale, waiting, context, worktree, red and friction; sorted by severity', T, () => {
  const { opts, liveId } = fixture();
  const s = buildSnapshot(opts);
  const has = (id, pred = () => true) => s.alerts.some((a) => a.id === id && pred(a));
  assert.ok(has('ALR-BUDGET', (a) => a.severity === 'critical' && a.subject === 'ABC-2'));
  assert.ok(has('ALR-STALE', (a) => a.subject === 'ABC-2'), 'active run, no live session, updated 200 min ago');
  assert.ok(!has('ALR-STALE', (a) => a.subject === 'ABC-1'), 'a waiting run is not stale');
  assert.ok(has('ALR-WAITING', (a) => a.run === 'a/ABC-1/bug-resolution-r1'));
  assert.ok(has('ALR-WAITING', (a) => a.session === 'aaaaaaaa-0000-0000-0000-000000000001'), 'idle 50 minutes');
  assert.ok(has('ALR-CONTEXT', (a) => a.session === liveId));
  assert.ok(has('ALR-RED', (a) => a.session.startsWith('aaaaaaaa')));
  // Plan 013 D7: friction is a quality signal, kept apart from the alerts that need the owner.
  assert.ok(!has('ALR-FRICTION'));
  assert.ok(s.alerts_quality.some((a) => a.id === 'ALR-FRICTION' && a.session.startsWith('aaaaaaaa')));
  assert.ok(Array.isArray(s.alerts_resolved));
  assert.ok(!has('ALR-PROCESS'), 'the run with a running process still has a live session on its subject');
  assert.ok(!has('ALR-WORKTREE'), 'the worktree belongs to a run that is still active');
  assert.ok(!has('ALR-RED', (a) => a.session.startsWith('bbbbbbbb')), 'sessions older than the look-back raise no session alert');
  const order = ['critical', 'high', 'medium', 'low'];
  const ranks = s.alerts.map((a) => order.indexOf(a.severity));
  assert.deepEqual(ranks, [...ranks].sort((x, y) => x - y));
});

test('alerts: a closed run with a process never stopped and a worktree left on disk', T, () => {
  const { vault, root, opts } = fixture();
  write(vault, {
    'tickets/a/ABC-9/runs/bug-resolution-r1/state.yaml': state({ subject: 'ABC-9', status: 'done', next: 'END', worktree: root }),
    'tickets/a/ABC-9/runs/bug-resolution-r1/ledger.jsonl': ledger([{ ts: iso(30), kind: 'process', pid: 77, command: 'vite', event: 'started' }]),
  });
  const s = buildSnapshot(opts);
  assert.ok(s.alerts.some((a) => a.id === 'ALR-PROCESS' && a.severity === 'critical' && a.subject === 'ABC-9'));
  assert.ok(s.alerts.some((a) => a.id === 'ALR-WORKTREE' && a.subject === 'ABC-9'));
});

test('kpis and tokens by day', T, () => {
  const { opts } = fixture();
  const s = buildSnapshot(opts);
  assert.equal(s.kpis.live_busy, 1);
  assert.equal(s.kpis.runs_waiting, 1);
  assert.ok(s.kpis.tokens_today >= 1500);
  const day = s.tokensByDay.find((d) => d.day === '2026-11-07' && d.project === 'a');
  assert.ok(day.main >= 1000 && day.agents >= 500);
});

test('cache: an unchanged file is parsed once', T, () => {
  const { opts } = fixture();
  buildSnapshot(opts);
  const before = opts.cache.parses;
  buildSnapshot(opts);
  assert.equal(opts.cache.parses, before);
});

test('privacy: the snapshot carries no prompt text', T, () => {
  const { opts } = fixture();
  assert.ok(!JSON.stringify(buildSnapshot(opts)).includes('go on with ABC-1'));
});

test('open links: a live VS Code session gets its window and session links; ended, terminal or unsafe ids get none', T, () => {
  const s = { id: 'cccccccc-0000-0000-0000-000000000003', live: true, entrypoint: 'claude-vscode', cwd: 'C:\\work\\my fe' };
  assert.deepEqual(openLinks(s), {
    window: 'vscode://file/C:/work/my%20fe',
    session: 'vscode://anthropic.claude-code/open?session=cccccccc-0000-0000-0000-000000000003',
  });
  assert.equal(openLinks({ ...s, cwd: '/home/me/fe' }).window, 'vscode://file/home/me/fe', 'a POSIX folder keeps one slash');
  assert.equal(openLinks({ ...s, cwd: null }).window, null, 'no folder: the session link alone');
  assert.equal(openLinks({ ...s, live: false }), null, 'an ended session is never resumed from the cockpit (PRD §10)');
  assert.equal(openLinks({ ...s, entrypoint: 'cli' }), null, 'a terminal session has no link to bring it forward');
  for (const id of ['a/b', 'a\\b', '..', 'x\u0000y', '']) assert.equal(openLinks({ ...s, id }), null, `the extension rejects ${JSON.stringify(id)}`);
});

test('open links: the snapshot carries the registry entrypoint and the links of live VS Code sessions only', T, () => {
  const { opts, liveId } = fixture();
  const s = buildSnapshot(opts);
  const by = (id) => s.sessions.find((x) => x.id.startsWith(id));
  assert.equal(by(liveId).entrypoint, 'claude-vscode');
  assert.equal(by(liveId).open.session, `vscode://anthropic.claude-code/open?session=${liveId}`);
  assert.equal(by(liveId).open.window, 'vscode://file/C:/work/fe');
  assert.equal(by('aaaaaaaa').entrypoint, 'cli');
  assert.equal(by('aaaaaaaa').open, null);
  assert.equal(by('bbbbbbbb').open, null, 'a session known from its digest only has no link');
});
