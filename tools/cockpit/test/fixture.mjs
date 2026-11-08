// The cockpit's fixture: a temporary Vault with project a (tickets with a waiting run, an active run, a legacy run,
// notes, an unreadable digest), a Core with playbook phases and plans, a live registry and transcripts (a busy session,
// an idle one that asks the owner a question). Shared by the model tests and the page's render test. Offline.
import { after } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toYaml } from '../../run-log/log.mjs';
import { createCache, transcriptSlug } from '../model.mjs';

const made = [];
after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));
const tmp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-cockpit-')); made.push(d); return d; };
const write = (root, files) => {
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(root, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
};

export const NOW = Date.parse('2026-11-07T15:00:00Z');
export const iso = (minAgo) => new Date(NOW - minAgo * 60000).toISOString();

export function digest(o) {
  return toYaml({
    v: 2, session: o.session, source: 'hook', digested: iso(1), project: o.project ?? 'a', subject: o.subject, subject_from: o.subject_from ?? 'ticket', repo: 'fe',
    summary: { subject: o.subject },
    started: o.started ?? iso(120), ended: o.ended ?? iso(90), active_min: 25, tokens: o.tokens ?? 1000, tokens_agents: o.tokens_agents ?? 500,
    turns: 10, tool_calls: 20, peak_context: 50000, models: ['claude-opus-5-5'], cwd: 'C:\\work\\fe', branches: ['fix/x'], eval: o.eval ?? false, owner_turns: 3,
    skills: [],
    agents: o.agents ?? [{ type: 'general-purpose', desc: 'Review the diff', result: 'ok', tokens: 500, active_min: 2 }],
    check_counts: { test: { green: 1, red: 0 } },
    checks: [{ kind: 'test', cmd: 'node --test', ts: iso(95), exit: 0 }],
    commits: o.commits ?? [{ sha: 'abc1234', branch: 'fix/x', ts: iso(91) }],
    pushes: 0, prs: 0, edits: 4, interrupts: 0, denials: 0, compactions: 0,
    tool_errors: { Bash: 1 }, flags: o.flags ?? [], refs: { keys: [], prs: [], plans: [] }, tokens_by: o.tokens_by,
  }, { header: ['Run log: fixture'], inline: ['summary'] });
}

export const state = (o) => [
  `playbook: "${o.playbook ?? 'bug-resolution'}"`, `subject: "${o.subject}"`, 'run: r1', 'previous: ~', `project: "a"`,
  `status: ${o.status}`, `next: ${o.next ?? 'G2.1'}`, 'route: M', `started: "${o.started ?? iso(100)}"`, `updated: "${o.updated ?? iso(40)}"`,
  `estimate_min: ${o.estimate ?? 60}`, `elapsed_min: ${o.elapsed ?? 30}`, `stop_at_min: ${o.stopAt ?? '~'}`, 'slice: ~', 'session: 1',
  `progress: "${o.subject} · progress line"`, 'plan: ~', '', 'repos:', '  fe:', '    branch: ~', '    base: ~', '    anchor: ~',
  `    worktree: ${o.worktree ? JSON.stringify(o.worktree) : '~'}`, '', 'handoff:', '  resume_at: ~', '  do_not_redo: []', '  decisions: []',
  `  open: [${o.open ? JSON.stringify(o.open) : ''}]`, '  read_first: []', '  reviewers: []', '',
].join('\n');

export const ledger = (events) => events.map((e) => JSON.stringify(e)).join('\n') + '\n';

/** A Vault with project a (two tickets, a legacy subject and a legacy run), a Core with one PRD, a registry and transcripts. */
export function fixture() {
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
      { ts: iso(45), kind: 'gate', id: 'G2.1', result: 'waiting', evidence: 'plan.md', ask: { kind: 'decision', question: 'Go ahead with the fix?', items: [
        { n: 1, title: 'Goal', choices: [{ letter: 'A', text: 'the unsaved row stays' }, { letter: 'B', text: 'drop it' }], recommended: 'A' },
        { n: 2, title: 'Fix option', choices: [{ letter: 'A', text: 'drop the extra dependency' }, { letter: 'B', text: 'add a guard' }] }] } },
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
