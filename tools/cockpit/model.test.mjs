// Tests for tools/cockpit/model.mjs (plan 010). Offline: a temporary Vault, registry and transcripts, no network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { toYaml } from '../run-log/log.mjs';
import { waitMinutes } from './analytics.mjs';
import { parseFlowYaml, phasesOf, laneOf, buildSnapshot, createCache, transcriptSlug, usageOf, planTitles, openLinks, ranOf, askOf, relationOf } from './model.mjs';
import { NOW, iso, digest, state, ledger, fixture } from './test/fixture.mjs';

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

test('plan 032: a plan takes its title from its own project, never from Core under another one, and each project reports its source', T, () => {
  const { opts } = fixture();
  const repo = path.join(opts.vault, 'repo-p2').replaceAll('\\', '/');
  write(opts.vault, {
    'projects/a/tickets/plan-012/logs/notes.yaml': `- {ts: "${iso(52)}", result: ok, session: x, title: "Elsewhere"}\n`,
    'projects/p2/project.yaml': `id: p2\nrepos:\n  app: { remote: "https://example.invalid/p2/app.git", paths: ["${repo}"] }\nbindings:\n  tracker: { kind: none }\n  tasks: { source: plans, repo: app, dirs: [changes] }\n`,
    'projects/p2/tickets/plan-012/logs/notes.yaml': `- {ts: "${iso(52)}", result: ok, session: y, title: "Own"}\n`,
    'repo-p2/changes/012-own/plan.md': '# 012 Own title\n\nStatus: proposed\n',
    'repo-p2/changes/013-unworked/plan.md': '# 013 Nobody started this\n',
  });
  const s = buildSnapshot(opts);
  const title = (project) => s.subjects.find((x) => x.project === project && x.subject === 'plan-012')?.title;
  assert.equal(title('a'), null, 'Core has a plan 012, and project a does not borrow its title');
  assert.equal(title('p2'), '012 Own title');
  assert.equal(s.subjects.find((x) => x.subject === 'plan-010').title, '010 Orchestrator cockpit', 'work no project claims still reads Core');
  const p2 = s.sources.find((x) => x.project === 'p2');
  assert.equal(p2.state, 'ok');
  assert.deepEqual(p2.tasks.map((t) => [t.id, t.category]), [['plan-012', 'todo'], ['plan-013', 'todo']]);
  assert.equal(s.sources.find((x) => x.project === 'a').state, 'none');
});

test('tokens: the split comes from the digest when it has one, else from the transcript; new work = input + output + cache write', T, ()=> {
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

test('tokens: an open session counts its subagents once, and says what each day and model spent', T, () => {
  const { opts, liveId } = fixture();
  const dir = fs.readdirSync(opts.projectsDir)[0];
  const agent = { type: 'assistant', timestamp: iso(10), message: { id: 'sub1', model: 'claude-haiku-5-5', content: [{ type: 'text', text: 'x' }], usage: { input_tokens: 1, output_tokens: 2, cache_read_input_tokens: 3, cache_creation_input_tokens: 4 } } };
  write(opts.projectsDir, { [`${dir}/${liveId}/subagents/agent-a1.jsonl`]: `${JSON.stringify(agent)}\n` });
  const live = buildSnapshot(opts).sessions.find((x) => x.id === liveId);
  assert.deepEqual(live.tokens_by, { in: 170001, out: 152, cache_read: 2003, cache_write: 4, source: 'transcript' });
  assert.equal(live.tokens_new, 170157);
  assert.equal(live.tokens_new + live.tokens_by.cache_read, live.tokens_total, 'the split adds up to what was recorded');
  const day = new Date(NOW).toLocaleDateString('sv');
  assert.deepEqual(live.usage_by_day.map(({ usd, ...u }) => u), [{ day, model: 'claude-legacy-200k', new: 170150, reread: 2000 }, { day, model: 'claude-haiku-5-5', new: 7, reread: 3 }]);
  assert.equal(live.usage_by_day[0].usd, null, 'a model with no price has no cost, never zero');
  assert.ok(live.usage_by_day[1].usd > 0, 'the subagent\'s model has one');
});

test('tokens: an ended session takes its day and model split from its transcript; a message counts on its own day', T, () => {
  const { opts } = fixture();
  const ended = buildSnapshot(opts).sessions.find((x) => x.id.startsWith('bbbbbbbb'));
  assert.deepEqual(ended.usage_by_day.map((u) => [u.model, u.new, u.reread]), [[null, 55, 900]], 'a repeated message id counts once');
  const line = (id, ts, model, usage) => JSON.stringify({ type: 'assistant', timestamp: ts, message: { id, model, content: [], usage } });
  const rows = usageOf([
    line('m1', '2026-11-06T15:00:00', 'claude-opus-5-5', { output_tokens: 10, cache_read_input_tokens: 5 }),
    line('m2', '2026-11-07T15:00:00', 'claude-opus-5-5', { output_tokens: 20 }),
    line('m3', '2026-11-07T15:01:00', 'claude-sonnet-5-5', { input_tokens: 1, cache_creation_input_tokens: 2 }),
    line('m4', '2026-11-07T15:02:00', '<synthetic>', { input_tokens: 0, output_tokens: 0 }),
  ]).usage_by_day;
  assert.ok(rows.every((r) => r.usd > 0), 'each priced model has its cost; prices.test.mjs holds the amounts');
  assert.deepEqual(rows.map(({ usd, ...u }) => u), [
    { day: '2026-11-06', model: 'claude-opus-5-5', new: 10, reread: 5 },
    { day: '2026-11-07', model: 'claude-opus-5-5', new: 20, reread: 0 },
    { day: '2026-11-07', model: 'claude-sonnet-5-5', new: 3, reread: 0 },
  ]);
});

test('commits: one SHA in several sessions counts once, for the first that reported it; a row without a SHA stays', T, () => {
  const { opts } = fixture();
  const dg = (id, started, commits) => toYaml({ v: 2, session: id, project: 'a', subject: 'ABC-9', subject_from: 'ticket', started, ended: started, tokens: 1, tokens_agents: 0, commits }, { header: ['fixture'] });
  const sha = 'fe0ccf0a1b2c';
  write(opts.vault, {
    'projects/a/tickets/ABC-9/logs/2026-11-07-11111111.yaml': dg('11111111-0000-0000-0000-000000000001', iso(300), [{ sha, ts: iso(290) }, { sha: null, ts: iso(289) }]),
    // Started first, but it only printed the SHA later (a commit that failed, then git log).
    'projects/a/tickets/ABC-9/logs/2026-11-07-22222222.yaml': dg('22222222-0000-0000-0000-000000000002', iso(400), [{ sha: sha.slice(0, 7), ts: iso(200) }, { sha: 'bb012a9', ts: iso(199) }]),
  });
  const s = buildSnapshot(opts);
  const of = (p) => s.sessions.find((x) => x.id.startsWith(p));
  assert.deepEqual(of('11111111').commits.map((c) => c.sha), [sha, null]);
  assert.deepEqual(of('22222222').commits.map((c) => c.sha), ['bb012a9']);
  assert.equal(of('22222222').ran.commits, 1, 'what ran says the same');
  assert.equal(s.subjects.find((r) => r.subject === 'ABC-9').commits, 3);
});

test('agents keep their tool calls: the share of tool errors needs them', T, () => {
  const { opts } = fixture();
  const dg = toYaml({ v: 2, session: '33333333-0000-0000-0000-000000000003', project: 'a', subject: 'ABC-8', subject_from: 'ticket', started: iso(300), ended: iso(290), tokens: 1, tokens_agents: 1, agents: [{ type: 'Explore', tokens: 1, tool_calls: 7 }] }, { header: ['fixture'] });
  write(opts.vault, { 'projects/a/tickets/ABC-8/logs/2026-11-07-33333333.yaml': dg });
  assert.equal(buildSnapshot(opts).sessions.find((x) => x.id.startsWith('33333333')).agents[0].tool_calls, 7);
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

test('context: a session named by /rename or the session-title hook (custom-title) keeps that name over any ai-title', T, () => {
  const { opts, gId } = fixture();
  const file = path.join(opts.projectsDir, transcriptSlug('C:\\work\\fe'), `${gId}.jsonl`);
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.splice(1, 0, JSON.stringify({ type: 'custom-title', customTitle: 'ABC-1: Fix the draft row', sessionId: gId }));
  fs.writeFileSync(file, lines.join('\n'));
  const s = buildSnapshot(opts);
  assert.equal(s.sessions.find((x) => x.id === gId).title, 'ABC-1: Fix the draft row', 'a later ai-title never wins over the name');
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

test('plan 028: a session a run names works on the run\'s task, wherever the session is filed; it adds nothing to the totals', T, () => {
  const { vault, opts } = fixture();
  const live = 'cccccccc-0000-0000-0000-000000000003'; // busy, filed under ABC-1
  write(vault, {
    'projects/a/tickets/pr-fe-77/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-77', status: 'active', next: 'S2.6' }),
    'projects/a/tickets/pr-fe-77/runs/pr-feedback-r1/ledger.jsonl': ledger([{ ts: iso(30), kind: 'step', step: 'S0.2', result: 'started', session: live }]),
    'projects/a/tickets/pr-fe-78/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-78', status: 'active', next: 'S2.6' }),
    'projects/a/tickets/pr-fe-78/runs/pr-feedback-r1/ledger.jsonl': ledger([{ ts: iso(30), kind: 'step', step: 'S0.2', result: 'no session on this line' }]),
  });
  const s = buildSnapshot(opts);
  const row = s.subjects.find((x) => x.subject === 'pr-fe-77');
  assert.deepEqual(row.linked_sessions, [live]);
  assert.deepEqual([row.sessions.length, row.tokens, row.stage.holder, row.state.column], [0, 0, 'agent', 'running'], 'not "nobody", and no tokens of the other task');
  assert.equal(s.subjects.find((x) => x.subject === 'ABC-1').sessions.includes(live), true, 'the session stays under its own subject');
  const alone = s.subjects.find((x) => x.subject === 'pr-fe-78');
  assert.deepEqual([alone.linked_sessions, alone.stage.holder], [[], 'nobody'], 'no session named: nobody is still the truth');
});

// Plan 087 review: the snapshot dropped `standing` and `late` from a run's events, so the cockpit's "waited for you" ended a
// wait at hyper mode's standing answer (plan 042) and counted a late line as a time point.
test('plan 087: a run\'s events keep `standing` and `late`, so a standing answer ends no wait in the snapshot', T, () => {
  const { vault, opts } = fixture();
  write(vault, {
    'projects/a/tickets/pr-fe-95/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-95', status: 'waiting-human', next: 'S2.6' }),
    'projects/a/tickets/pr-fe-95/runs/pr-feedback-r1/ledger.jsonl': ledger([
      { ts: iso(100), kind: 'gate', id: 'G5', result: 'waiting' },
      { ts: iso(99), kind: 'answer', sheet: 'hyper', item: 'mode', standing: true },
      { ts: iso(98), kind: 'step', step: 'S9', result: 'late line', late: true },
    ]),
  });
  const r = buildSnapshot(opts).runs.find((x) => x.id === 'a/pr-fe-95/pr-feedback-r1');
  assert.deepEqual(r.events.map((e) => [e.kind, e.standing === true, e.late === true]), [['gate', false, false], ['answer', true, false], ['step', false, true]]);
  assert.equal(waitMinutes(r.events, NOW), 100, 'the standing answer ends no wait: it runs from the gate (100 minutes before NOW) to NOW');
});

test('plan 028: a PR joins its task by the code host, else by the one task its run\'s session works on; else it stands alone', T, () => {
  const { vault, opts } = fixture();
  const live = 'cccccccc-0000-0000-0000-000000000003'; // busy, filed under ABC-1
  const remote = (number) => toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number, title: 'x', url: '', state: 'open', ci: 'none', review: 'none', branch: 'x', created: iso(90), updated: iso(50), merged: null, closed: null }] });
  const run = (sub, session) => ({
    [`projects/a/tickets/${sub}/runs/pr-feedback-r1/state.yaml`]: state({ playbook: 'pr-feedback', subject: sub, status: 'active', next: 'S2.6' }),
    [`projects/a/tickets/${sub}/runs/pr-feedback-r1/ledger.jsonl`]: ledger([{ ts: iso(30), kind: 'step', step: 'S0.2', result: 'started', ...(session ? { session } : {}) }]),
  });
  write(vault, {
    'projects/a/tickets/ABC-30/remote.yaml': remote(90), // the host: PR 90 is ABC-30's, though the session is filed under ABC-1
    'projects/a/tickets/ABC-30/logs/notes.yaml': `- {ts: "${iso(600)}", result: partial, title: "started"}\n`,
    ...run('pr-fe-90', live),
    ...run('pr-fe-91', live), // no host fact: its run's session is on ABC-1
    ...run('pr-fe-92', null), // no fact at all
    'projects/a/tickets/pr-fe-93/remote.yaml': remote(93), // the host knows it, and it is on no task
    'projects/a/tickets/pr-fe-93/logs/notes.yaml': `- {ts: "${iso(40)}", result: ok, title: "reviewed"}\n`,
  });
  const s = buildSnapshot(opts);
  const of = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.deepEqual([of('pr-fe-90').alias_of, of('pr-fe-90').alias_how], ['ABC-30', 'host']);
  assert.deepEqual([of('pr-fe-91').alias_of, of('pr-fe-91').alias_how], ['ABC-1', 'run']);
  assert.deepEqual([of('pr-fe-92').alias_of, of('pr-fe-92').alias_how], [null, null]);
  assert.equal(of('pr-fe-93').alias_of, null);
  assert.ok(of('ABC-30').aliases.includes('pr-fe-90'));
  assert.ok(of('ABC-1').aliases.includes('pr-fe-91'));
  assert.ok(of('ABC-30').linked_sessions.includes(live), 'the session shows on the task its run served');
  assert.ok(of('ABC-1').sessions.includes(live), 'and stays on its own');
  assert.ok(!of('ABC-30').sessions.includes(live));
  assert.equal(of('ABC-30').stage.holder, 'agent', 'the task knows who is on it');
  assert.equal(of('ABC-30').work_state, 'working');
});

test('plan 028 review: a joined PR\'s run is an activity: it neither closes the task nor outranks its note, and a finished run\'s session has moved on', T, () => {
  const { vault, opts } = fixture();
  const live = 'cccccccc-0000-0000-0000-000000000003'; // busy, filed under ABC-1
  const remote = (number, o = {}) => toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number, title: 'x', url: '', state: 'open', ci: 'none', review: 'none', branch: 'x', created: iso(900), updated: iso(800), merged: null, closed: null, ...o }] });
  const run = (sub, status, session) => ({
    [`projects/a/tickets/${sub}/runs/pr-feedback-r1/state.yaml`]: state({ playbook: 'pr-feedback', subject: sub, status, next: status === 'done' ? 'END' : 'S2.6' }),
    [`projects/a/tickets/${sub}/runs/pr-feedback-r1/ledger.jsonl`]: ledger([{ ts: iso(30), kind: 'step', step: 'S0.2', result: 'started', ...(session ? { session } : {}) }]),
  });
  write(vault, {
    // The feedback run finished, and the PR's CI is red: the task is not closed.
    'projects/a/tickets/ABC-40/remote.yaml': remote(40, { ci: 'red' }),
    'projects/a/tickets/ABC-40/logs/notes.yaml': `- {ts: "${iso(600)}", title: "started"}\n`,
    ...run('pr-fe-40', 'done'),
    // A closing note, and a feedback run left open: the note stands.
    'projects/a/tickets/ABC-41/remote.yaml': remote(41, { state: 'merged', merged: iso(800) }),
    'projects/a/tickets/ABC-41/logs/notes.yaml': `- {ts: "${iso(100)}", result: ok, title: "done"}\n`,
    ...run('pr-fe-41', 'active'),
    // The run finished, and the session it names is busy elsewhere: listed on the task, not at work on it.
    'projects/a/tickets/ABC-42/remote.yaml': remote(42, { state: 'merged', merged: iso(800) }),
    'projects/a/tickets/ABC-42/logs/notes.yaml': `- {ts: "${iso(100)}", result: ok, title: "done"}\n`,
    ...run('pr-fe-42', 'done', live),
    // The same, on an open run: at work on it.
    'projects/a/tickets/ABC-43/remote.yaml': remote(43),
    'projects/a/tickets/ABC-43/logs/notes.yaml': `- {ts: "${iso(600)}", title: "started"}\n`,
    ...run('pr-fe-43', 'active', live),
    // A run left open for days names a session now busy elsewhere (review r2): the session has moved on, the note stands.
    'projects/a/tickets/ABC-44/remote.yaml': remote(44, { state: 'merged', merged: iso(800) }),
    'projects/a/tickets/ABC-44/logs/notes.yaml': `- {ts: "${iso(600)}", result: ok, title: "done"}\n`,
    'projects/a/tickets/pr-fe-44/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-44', status: 'active', next: 'S2.6', updated: iso(3000) }),
    'projects/a/tickets/pr-fe-44/runs/pr-feedback-r1/ledger.jsonl': ledger([{ ts: iso(3000), kind: 'step', step: 'S0.2', result: 'started', session: live }]),
  });
  const s = buildSnapshot(opts);
  const of = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.deepEqual([of('ABC-40').stage.stage, of('ABC-40').stage.next, of('ABC-40').work_state], ['pr', 'fix_ci', 'pr_feedback']);
  assert.deepEqual([of('ABC-41').outcome.value, of('ABC-41').outcome.from, of('ABC-41').work_state], ['done', 'note', 'done']);
  assert.deepEqual([of('ABC-42').linked_sessions, of('ABC-42').linked_live, of('ABC-42').work_state], [[live], [], 'done']);
  assert.deepEqual([of('ABC-43').linked_live, of('ABC-43').stage.holder, of('ABC-43').work_state], [[live], 'agent', 'working']);
  assert.deepEqual([of('ABC-44').linked_sessions, of('ABC-44').linked_live, of('ABC-44').outcome.value, of('ABC-44').work_state], [[live], [], 'done', 'done']);
  assert.equal(of('ABC-44').stage.backflows.count, 0, 'no reopening counted');
});

test('plan 028 review: a session waiting on its own task does not make the task of a run it serves ask', T, () => {
  const { vault, opts } = fixture();
  const idle = 'aaaaaaaa-0000-0000-0000-000000000001'; // idle, filed under ABC-1, whose run waits at a gate
  write(vault, {
    'projects/a/tickets/ABC-50/remote.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number: 50, title: 'x', url: '', state: 'open', ci: 'green', review: 'none', branch: 'x', created: iso(900), updated: iso(800), merged: null, closed: null }] }),
    'projects/a/tickets/ABC-50/logs/notes.yaml': `- {ts: "${iso(600)}", title: "started"}\n`,
    'projects/a/tickets/pr-fe-50/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-50', status: 'active', next: 'S2.6' }),
    'projects/a/tickets/pr-fe-50/runs/pr-feedback-r1/ledger.jsonl': ledger([{ ts: iso(30), kind: 'step', step: 'S0.2', result: 'started', session: idle }]),
  });
  const s = buildSnapshot(opts);
  const of = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.deepEqual(of('ABC-50').linked_live, [idle]);
  assert.notEqual(of('ABC-50').stage.next, 'answer');
  assert.equal(of('ABC-50').work_state, 'review', 'its turn ended: there is something to check, nothing to answer');
  assert.equal(s.sessions.find((x) => x.id === idle).waits, true, 'the session itself still waits');
});

test('plan 028 review 3: a PR\'s update is a move on its task, so it lifts a resolve mark set before it', T, () => {
  const { vault, opts } = fixture();
  write(vault, {
    'projects/a/tickets/ABC-52/remote.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number: 52, title: 'x', url: '', state: 'open', ci: 'red', review: 'none', branch: 'x', created: iso(900), updated: iso(5), merged: null, closed: null }] }),
    'projects/a/tickets/ABC-52/logs/notes.yaml': `- {ts: "${iso(600)}", result: ok, title: "done"}\n`,
  });
  const row = buildSnapshot(opts).subjects.find((x) => x.subject === 'ABC-52');
  assert.equal(Date.parse(row.state.moved), Date.parse(iso(5)));
  assert.equal(row.stage.next, 'fix_ci');
});

test('plan 028 review 3, kept: a session that stopped a joined PR\'s slice partly done waits for the owner, so the ticket asks', T, () => {
  const { vault, opts } = fixture();
  const idle = 'aaaaaaaa-0000-0000-0000-000000000001';
  write(vault, {
    'projects/a/tickets/ABC-53/remote.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number: 53, title: 'x', url: '', state: 'open', ci: 'green', review: 'none', branch: 'x', created: iso(900), updated: iso(800), merged: null, closed: null }] }),
    'projects/a/tickets/ABC-53/logs/notes.yaml': `- {ts: "${iso(600)}", title: "started"}\n`,
    'projects/a/tickets/pr-fe-53/logs/notes.yaml': `- {ts: "${iso(20)}", result: partial, title: "slice 1", left: "slice 2"}\n`,
    'projects/a/tickets/pr-fe-53/logs/2026-11-07-a0000000.yaml': digest({ session: idle, subject: 'pr-fe-53', started: iso(100), ended: iso(25) }),
  });
  const s = buildSnapshot(opts);
  const row = s.subjects.find((x) => x.subject === 'ABC-53');
  assert.equal(s.subjects.find((x) => x.subject === 'pr-fe-53').alias_of, 'ABC-53');
  assert.notEqual(row.outcome.value, 'partial', 'the PR\'s note does not decide the ticket\'s result');
  assert.deepEqual([row.stage.next, row.work_state], ['answer', 'asks'], 'but its session waits for the owner\'s yes');
});

test('plan 028 review: a run the session served waits at a gate: that task asks', T, () => {
  const { vault, opts } = fixture();
  const idle = 'aaaaaaaa-0000-0000-0000-000000000001';
  write(vault, {
    'projects/a/tickets/ABC-51/remote.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number: 51, title: 'x', url: '', state: 'open', ci: 'green', review: 'none', branch: 'x', created: iso(900), updated: iso(800), merged: null, closed: null }] }),
    'projects/a/tickets/ABC-51/logs/notes.yaml': `- {ts: "${iso(600)}", title: "started"}\n`,
    'projects/a/tickets/pr-fe-51/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-51', status: 'waiting-human', next: 'G1.1' }),
    'projects/a/tickets/pr-fe-51/runs/pr-feedback-r1/ledger.jsonl': ledger([{ ts: iso(30), kind: 'step', step: 'S0.2', result: 'started', session: idle }]),
  });
  const s = buildSnapshot(opts);
  assert.equal(s.subjects.find((x) => x.subject === 'ABC-51').stage.next, 'answer');
});

test('plan 028 review: a run\'s join does not depend on the order of the subjects, and a session of another project is no vote', T, () => {
  const { vault, opts } = fixture();
  const live = 'cccccccc-0000-0000-0000-000000000003'; // busy, filed under ABC-1
  const lg = (...named) => ledger(named.map((session) => ({ ts: iso(30), kind: 'step', step: 'S0.2', result: 'started', session })));
  const st = (sub) => state({ playbook: 'pr-feedback', subject: sub, status: 'active', next: 'S2.6' });
  write(vault, {
    'projects/a/tickets/pr-fe-50/runs/pr-feedback-r1/state.yaml': st('pr-fe-50'),
    'projects/a/tickets/pr-fe-50/runs/pr-feedback-r1/ledger.jsonl': lg(live),
    'projects/a/tickets/pr-fe-51/runs/pr-feedback-r1/state.yaml': st('pr-fe-51'),
    'projects/a/tickets/pr-fe-51/runs/pr-feedback-r1/ledger.jsonl': lg(live, 'ffffffff-0000-0000-0000-000000000006'), // the second ended, filed under _unregistered
    // Named only by a session filed under another PR that itself joins ABC-1: read before or after that join, the same.
    'projects/a/tickets/pr-fe-49/runs/pr-feedback-r1/state.yaml': st('pr-fe-49'),
    'projects/a/tickets/pr-fe-49/runs/pr-feedback-r1/ledger.jsonl': lg('dddddddd-0000-0000-0000-000000000004'),
  });
  const s = buildSnapshot(opts);
  assert.equal(s.subjects.find((x) => x.subject === 'pr-fe-50').alias_of, 'ABC-1');
  assert.equal(s.subjects.find((x) => x.subject === 'pr-fe-51').alias_of, null, 'another project\'s plan is not this project\'s task');
});

test('plan 028: a PR subject takes its title from the code host; a title from a run\'s intake wins', T, () => {
  const { vault, opts } = fixture();
  const remote = (title, number) => toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'a/fe', number, title, url: '', state: 'merged', ci: 'none', review: 'none', branch: 'x', created: iso(90), updated: iso(50), merged: iso(50), closed: null }] });
  write(vault, {
    'projects/a/tickets/pr-fe-80/remote.yaml': remote('Keep the draft row', 80),
    'projects/a/tickets/pr-fe-80/logs/notes.yaml': `- {ts: "${iso(40)}", result: ok, title: "reviewed"}\n`,
    'projects/a/tickets/pr-fe-81/remote.yaml': remote('From the host', 81),
    'projects/a/tickets/pr-fe-81/runs/pr-feedback-r1/state.yaml': state({ playbook: 'pr-feedback', subject: 'pr-fe-81', status: 'done', next: 'END' }),
    'projects/a/tickets/pr-fe-81/runs/pr-feedback-r1/intake.md': '# Intake\nSummary: From the intake\n',
  });
  const s = buildSnapshot(opts);
  assert.equal(s.subjects.find((x) => x.subject === 'pr-fe-80').title, 'Keep the draft row');
  assert.equal(s.subjects.find((x) => x.subject === 'pr-fe-81').title, 'From the intake');
});

test('runs: a corrected evidence id shows once, as its last line says', T, () => {
  // A bug-resolution run, 2026-11-10: an evidence id was appended again as refuted, and the run page still counted the first line as a confirmed fact.
  const { vault, opts } = fixture();
  const dir = 'projects/a/tickets/ABC-31/runs/bug-resolution-r1';
  write(vault, {
    [`${dir}/state.yaml`]: state({ subject: 'ABC-31', status: 'active' }),
    [`${dir}/evidence/a.md`]: 'a\n', [`${dir}/evidence/b.md`]: 'b\n',
    [`${dir}/ledger.jsonl`]: ledger([
      { ts: iso(30), kind: 'evidence', id: 'E-1', claim: 'TEST changed', status: 'confirmed', artifact: 'evidence/a.md' },
      { ts: iso(31), kind: 'evidence', id: 'E-2', claim: 'other', status: 'confirmed', artifact: 'evidence/b.md' },
      { ts: iso(40), kind: 'evidence', id: 'E-1', claim: 'correction: TEST did not change', status: 'refuted', artifact: 'evidence/b.md' },
      { ts: iso(41), kind: 'evidence', claim: 'no id one', status: 'probable', artifact: 'evidence/a.md' },
      { ts: iso(42), kind: 'evidence', claim: 'no id two', status: 'probable', artifact: 'evidence/a.md' },
    ]),
  });
  const r = buildSnapshot(opts).runs.find((x) => x.subject === 'ABC-31');
  assert.deepEqual(r.evidence.map((e) => [e.id, e.status, e.claim]), [['E-1', 'refuted', 'correction: TEST did not change'], ['E-2', 'confirmed', 'other'],
    [undefined, 'probable', 'no id one'], [undefined, 'probable', 'no id two']], 'a line without an id stays its own row');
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

test('review 1 of bbb5ab8: a numbered hand-back is a report; a list is a decision when it ends the message, asks or requests', T, () => {
  // A hand-back that repeats its "Done when" items and ends in prose asks nothing (a session of 2026-11-07 read "decision").
  const back = askOf('Feito, commit abc123.\n1. Testes passam: atendido\n2. Snapshot ao vivo: atendido\nGasto: cerca de 40 min.', []);
  assert.equal(back.kind, 'report');
  assert.equal(askOf('Done.\n1. Tests pass: met\n2. Live check: met\nSpend: about 40 min.', []).kind, 'report');
  // A sheet that ends on its choices, or closes with a request without "?", is a decision.
  assert.equal(askOf('Folha de decisão:\n1. Escopo: A) seguir B) parar\n2. Estimativa: A) ok B) parar', []).kind, 'decision');
  assert.equal(askOf('Decision sheet:\n1. Plan: fix the column\n2. Estimate: 60 min\nReply go to proceed.', []).kind, 'decision');
  assert.equal(askOf('Folha de decisão:\n1. Plano: corrigir\n2. Estimativa: 60 min\nResponda "siga" para começar.', []).kind, 'decision');
  // A question in a bullet line counts; so does one at the end of a long message (the model keeps its head and tail).
  assert.equal(askOf('Pronto.\n- Posso fazer o push agora?', []).kind, 'question');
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
  assert.deepEqual(p.repos, [{ key: 'fe', name: 'shop-client', host: 'example.invalid' }]);
});

test('plan 063 S5: a repository\'s review host is its remote\'s host, over https or ssh, and null without a remote', T, () => {
  const { vault, opts } = fixture();
  write(vault, { 'projects/a/project.yaml': 'id: a\nrepos:\n  fe: { remote: "git@bitbucket.org:acme/shop-client.git" }\n  api: { remote: "https://github.com/acme/shop-api" }\n  doc: { paths: ["C:/src/doc"] }\n' });
  const p = buildSnapshot({ ...opts, cache: createCache() }).projects.find((x) => x.id === 'a');
  assert.deepEqual(p.repos.map((r) => [r.key, r.host]), [['fe', 'bitbucket.org'], ['api', 'github.com'], ['doc', null]]);
});

test('owner, 2026-11-09: a project is addressed by the folder of its main repository, never by its letter', T, () => {
  const { vault, opts } = fixture();
  write(vault, {
    'projects/a/project.yaml': 'id: a\nrepos:\n  fe: { remote: "https://example.invalid/acme/shop-client.git", paths: ["C:/src/shop-*", "C:/src/shop-client"] }\n  bff: { remote: "https://example.invalid/acme/bff.git", paths: ["C:/src/bff"] }\n',
    'projects/b/project.yaml': 'id: b\nrepos:\n  fe: { remote: "https://example.invalid/acme/site.git", paths: ["D:/work/site/"] }\n',
    'projects/d/project.yaml': 'id: d\nrepos:\n  fe: { remote: "https://example.invalid/acme/site2.git", paths: [\'E:\\old\\site\'] }\n',
    'projects/c/project.yaml': 'id: c\nrepos:\n  app: { remote: "https://example.invalid/acme/c.git" }\n',
  });
  const snap = buildSnapshot({ ...opts, cache: createCache() });
  const slug = (id) => snap.projects.find((x) => x.id === id)?.slug;
  assert.equal(slug('a'), 'shop-client', 'the first folder that is not a pattern');
  assert.equal([slug('b'), slug('d')].join(), 'b,d', 'two projects on one folder name keep their ids');
  assert.equal(slug('c'), 'c', 'no folder: the id');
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

test('owner_last (plan 018): the time of the owner\'s latest message, not a meta record or a task notification', T, () => {
  const user = (ts, content, o = {}) => JSON.stringify({ type: 'user', timestamp: ts, origin: { kind: 'human' }, message: { role: 'user', content }, ...o });
  const lines = [
    user(iso(50), [{ type: 'text', text: 'Pode implementar' }]),
    user(iso(40), 'a plain string prompt'),
    user(iso(30), [{ type: 'text', text: '<task-notification><status>completed</status></task-notification>' }]),
    user(iso(20), [{ type: 'text', text: 'caveat' }], { isMeta: true }),
    JSON.stringify({ type: 'user', timestamp: iso(10), message: { content: [{ type: 'tool_result', tool_use_id: 't', content: 'ok' }] } }),
  ];
  assert.equal(usageOf(lines, NOW).owner_last, iso(40));
  assert.equal(usageOf(lines.slice(2), NOW).owner_last, null);
  // Review 1: the owner's answer to an AskUserQuestion is a tool_result with no origin; it is the owner speaking too.
  const ask = JSON.stringify({ type: 'assistant', timestamp: iso(9), message: { id: 'm-ask', content: [{ type: 'tool_use', id: 'q1', name: 'AskUserQuestion', input: { questions: [{ question: 'Which?' }] } }], usage: { output_tokens: 1 } } });
  const answer = JSON.stringify({ type: 'user', timestamp: iso(8), message: { content: [{ type: 'tool_result', tool_use_id: 'q1', content: 'User answered: 2' }] } });
  assert.equal(usageOf([...lines, ask, answer], NOW).owner_last, iso(8));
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

test('plan 018: a live session is closed by its own note filed under another subject than the session', T, () => {
  const { opts } = fixture();
  const id = 'kkkkkkkk-0000-0000-0000-000000000071';
  const cwd = 'C:\\work\\fe';
  const h = (o) => JSON.stringify({ sessionId: id, cwd, gitBranch: 'fix/ABC-71-x', ...o });
  write(opts.projectsDir, { [`${transcriptSlug(cwd)}/${id}.jsonl`]: [
    h({ type: 'user', origin: { kind: 'human' }, timestamp: iso(60), message: { role: 'user', content: 'do ABC-71' } }),
    h({ type: 'assistant', timestamp: iso(50), message: { id: 'k1', content: [{ type: 'text', text: 'Done and committed.' }], usage: { output_tokens: 1 } } }),
  ].join('\n') + '\n' });
  write(opts.sessionsDir, { '701.json': JSON.stringify({ pid: 701, sessionId: id, cwd, startedAt: NOW - 61 * 60000, status: 'idle', updatedAt: NOW - 50 * 60000, statusUpdatedAt: NOW - 50 * 60000, name: 'fe-71', kind: 'interactive' }) });
  write(opts.vault, { 'projects/a/tickets/plan-018/logs/notes.yaml': `- {ts: "${iso(52)}", result: ok, session: ${id}, title: "Elsewhere"}\n` });
  const s = buildSnapshot({ ...opts, isAlive: (pid) => pid === 701 || opts.isAlive(pid) });
  const x = s.sessions.find((r) => r.id === id);
  assert.notEqual(x.subject, 'plan-018', 'the fixture files the session under another subject');
  assert.deepEqual(x.closed, { result: 'ok', ts: iso(52), title: 'Elsewhere' });
});

test('done is done: a live idle session waits for the owner only when it asks; its done task is finished', T, () => {
  const { opts } = fixture();
  const cwd = 'C:\\work\\fe';
  const live = (id, pid, n, text) => {
    const h = (o) => JSON.stringify({ sessionId: id, cwd, gitBranch: `fix/ABC-${n}-x`, ...o });
    write(opts.projectsDir, { [`${transcriptSlug(cwd)}/${id}.jsonl`]: [
      h({ type: 'user', origin: { kind: 'human' }, timestamp: iso(60), message: { role: 'user', content: `do ABC-${n}` } }),
      h({ type: 'assistant', timestamp: iso(50), message: { id: `m${n}`, content: [{ type: 'text', text }], usage: { output_tokens: 1 } } }),
    ].join('\n') + '\n' });
    write(opts.sessionsDir, { [`${pid}.json`]: JSON.stringify({ pid, sessionId: id, cwd, startedAt: NOW - 61 * 60000, status: 'idle', updatedAt: NOW - 50 * 60000, statusUpdatedAt: NOW - 50 * 60000, name: `fe-${n}`, kind: 'interactive' }) });
  };
  const done = 'kkkkkkkk-0000-0000-0000-000000000081', asks = 'kkkkkkkk-0000-0000-0000-000000000082';
  live(done, 801, 81, 'Done and committed.');
  live(asks, 802, 82, 'Committed. Should I also push it to the remote?');
  const s0 = buildSnapshot({ ...opts, isAlive: (pid) => pid === 801 || pid === 802 || opts.isAlive(pid) });
  const subjectOf = (id) => s0.sessions.find((r) => r.id === id).subject;
  write(opts.vault, { [`projects/a/tickets/${subjectOf(done)}/logs/notes.yaml`]: `- {ts: "${iso(52)}", result: ok, session: ${done}, title: "Done"}\n` });
  const s = buildSnapshot({ ...opts, isAlive: (pid) => pid === 801 || pid === 802 || opts.isAlive(pid) });
  const x = (id) => s.sessions.find((r) => r.id === id);
  assert.deepEqual([x(done).waits, x(asks).waits], [false, true]);
  const row = s.subjects.find((r) => r.subject === subjectOf(done));
  assert.deepEqual([row.outcome.value, row.state.column], ['done', 'finished']);
  // Idle 50 min, past waitMin: only the session that asks raises "has waited for your reply".
  const waited = [...s.alerts, ...s.alerts_resolved, ...s.alerts_quality].filter((a) => a.id === 'ALR-WAITING').map((a) => a.session);
  assert.deepEqual([waited.includes(done), waited.includes(asks)], [false, true]);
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

test('correlation: a session of another project that touched a run folder did not run it', T, () => {
  const { opts, gId } = fixture();
  const s = buildSnapshot({ ...opts, projectOf: () => 'cockpit-dev' });
  const g = s.sessions.find((x) => x.id === gId);
  assert.equal(g.project, 'cockpit-dev');
  assert.ok(g.run_refs.includes('ABC-1/bug-resolution-r1'), 'its tool calls did touch the folder');
  const r = s.runs.find((x) => x.id === 'a/ABC-1/bug-resolution-r1');
  assert.ok(!r.sessions.some((l) => l.id === gId), 'so the run does not name it');
  assert.deepEqual(g.runs, []);
  // A session no project claims may be the one that ran it: what it wrote still confirms.
  const open = buildSnapshot({ ...fixture().opts, projectOf: () => '_unregistered' });
  assert.equal(open.runs.find((x) => x.id === 'a/ABC-1/bug-resolution-r1').sessions.find((l) => l.id === gId)?.link, 'confirmed');
});

test('plan 023 slice 6: an ask the contract refuses is dropped; the prose sheet still answers', T, () => {
  const { opts, vault } = fixture();
  const f = path.join(vault, 'projects', 'a', 'tickets', 'ABC-1', 'runs', 'bug-resolution-r1', 'ledger.jsonl');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('"kind":"decision"', '"kind":"vote"'));
  const r = buildSnapshot(opts).runs.find((x) => x.id === 'a/ABC-1/bug-resolution-r1');
  assert.equal(r.waiting.ask, null);
  assert.equal(r.waiting.items.length, 2);
});

test('waiting run: the sheet it waits on, its numbered choices and the answer format; the ticket title from the intake', T, () => {
  const { opts } = fixture();
  const s = buildSnapshot(opts);
  const r = s.runs.find((x) => x.id === 'a/ABC-1/bug-resolution-r1');
  assert.equal(r.waiting.sheet_file, 'plan.md', 'named in handoff.open, or the first sheet found');
  assert.equal(r.waiting.sheet_title, 'Go-ahead: ABC-1 Draft row disappears');
  assert.deepEqual(r.waiting.items, ['1. Goal: the unsaved row stays. A) go (recommended)', '2. Fix option: A) drop the extra dependency B) add a guard']);
  assert.equal(r.waiting.answer_hint, 'Answer like "1A 2A". Item 2 left unanswered is taken as A.');
  // Plan 023 slice 6: the gate's structured ask, read before the prose (run contract §4, the gate row).
  assert.equal(r.waiting.ask.question, 'Go ahead with the fix?');
  assert.deepEqual(r.waiting.ask.items.map((i) => [i.n, i.recommended ?? null, i.choices.map((c) => c.letter).join('')]), [[1, 'A', 'AB'], [2, null, 'AB']]);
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

test('plan 023: a registry entry "waiting" is a session stopped on a prompt in its tab; it waits for the owner', T, () => {
  const { opts } = fixture();
  const id = 'aaaaaaaa-0000-0000-0000-000000000001';
  const entry = JSON.parse(fs.readFileSync(path.join(opts.sessionsDir, '200.json'), 'utf8'));
  let s = buildSnapshot({ ...opts, cache: createCache() });
  assert.equal(s.sessions.find((x) => x.id === id).on_prompt, false, 'idle in the registry: no prompt');
  fs.writeFileSync(path.join(opts.sessionsDir, '200.json'), JSON.stringify({ ...entry, status: 'waiting', statusUpdatedAt: NOW - 2 * 60000 }));
  s = buildSnapshot({ ...opts, cache: createCache() });
  const x = s.sessions.find((y) => y.id === id);
  assert.equal(x.status, 'idle', 'not working');
  assert.equal(x.on_prompt, true);
  assert.equal(x.waits, true, 'a prompt in its tab waits for the owner');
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
  assert.equal(p.lessons, undefined, 'the Vault inbox holds legacy lessons: archive input, never counted for the owner (plan 069 D1)');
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

test('alerts: a machine-wide service the run kept on purpose is not left running (plan 050)', T, () => {
  const { vault, opts } = fixture();
  write(vault, {
    'tickets/a/ABC-10/runs/bug-resolution-r1/state.yaml': state({ subject: 'ABC-10', status: 'done', next: 'END' }),
    'tickets/a/ABC-10/runs/bug-resolution-r1/ledger.jsonl': ledger([{ ts: iso(30), kind: 'process', pid: 78, command: 'Docker Desktop', event: 'started' }, { ts: iso(20), kind: 'process', pid: 78, command: 'Docker Desktop', event: 'kept', reason: 'machine-wide' }]),
  });
  const s = buildSnapshot(opts);
  assert.ok(!s.alerts.some((a) => a.id === 'ALR-PROCESS' && a.subject === 'ABC-10'));
});

test('kpis: what the page reads, and no second count of tokens by the day a session started', T, () => {
  const { opts } = fixture();
  const s = buildSnapshot(opts);
  assert.equal(s.kpis.live_busy, 1);
  assert.equal(s.kpis.runs_waiting, 1);
  assert.ok(!('tokens_today' in s.kpis));
  assert.ok(!('tokensByDay' in s));
});

test('projects: an eval session adds nothing to its project\'s tokens', T, () => {
  const { opts } = fixture();
  const tokens = () => buildSnapshot({ ...opts, cache: createCache() }).projects.find((p) => p.id === 'a').tokens;
  const before = tokens();
  write(opts.vault, { 'projects/a/tickets/ABC-EV/logs/2026-11-07-e0000000.yaml': digest({ session: 'e0000000-0000-4000-8000-000000000000', subject: 'ABC-EV', eval: true, tokens: 9000, tokens_agents: 0, agents: [] }) });
  assert.equal(tokens(), before);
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

test('a PR carries what its host says happened on it; a task with no tracker read has no type', T, () => {
  const f = fixture();
  const pr = (o) => ({ repo: 'a/fe', number: 12, title: 'ABC-3 fix', url: 'https://example.invalid/a/fe/pull/12', state: 'open', ci: 'green', review: 'none', branch: 'fix/ABC-3', created: iso(600), updated: iso(500), merged: null, closed: null, ...o });
  fs.writeFileSync(path.join(f.vault, 'tickets', 'a', 'ABC-3', 'remote.yaml'), toYaml({ synced: iso(10), source: 'github', prs: [pr({ events: [{ kind: 'comment', at: iso(550), by: 'dev' }] }), pr({ number: 13 })] }, { header: ['remote'] }));
  const r3 = buildSnapshot(f.opts).subjects.find((x) => x.subject === 'ABC-3');
  assert.deepEqual(r3.remote.prs.find((p) => p.number === 12).events, [{ kind: 'comment', at: iso(550), by: 'dev', sha: null }]);
  assert.ok(!r3.remote.prs.find((p) => p.number === 13).events?.length, 'not read yet: nothing invented');
  assert.equal(r3.tracker_type, null);
});

test('plan 015: a task carries its PRs from remote.yaml and its stage, holder and next move', T, () => {
  const f = fixture();
  const pr = (o) => ({ repo: 'a/fe', number: 12, title: 'ABC-3 fix', url: 'https://example.invalid/a/fe/pull/12', state: 'open', ci: 'red', review: 'review_required', branch: 'fix/ABC-3', created: iso(600), updated: iso(500), merged: null, closed: null, ...o });
  fs.writeFileSync(path.join(f.vault, 'tickets', 'a', 'ABC-3', 'remote.yaml'), toYaml({ synced: iso(10), source: 'github', prs: [pr({ number: 9, state: 'closed', closed: iso(700), created: iso(800) }), pr({ state: 'bogus', number: 'x' }), pr()] }, { header: ['remote'] }));
  write(f.vault, { 'projects/a/tickets/ABC-1/remote.yaml': 'not: [valid\n' });
  const snap = buildSnapshot(f.opts);
  const row = (s) => snap.subjects.find((x) => x.subject === s);
  const r3 = row('ABC-3');
  assert.equal(r3.remote.synced, iso(10));
  assert.deepEqual(r3.remote.prs.map((p) => `${p.number}:${p.state}:${p.ci}`), ['9:closed:red', '12:open:red'], 'an entry with an unknown state is dropped');
  assert.deepEqual([r3.stage.stage, r3.stage.confidence, r3.stage.holder, r3.stage.next, r3.stage.pr.number], ['pr', 'confirmed', 'you', 'fix_ci', 12]);
  assert.equal(r3.stage.backflows.count, 1, 'the PR closed without merge');
  // No remote.yaml, or an unreadable one: no PR facts, the stage from the sessions alone.
  assert.equal(row('ABC-1').remote, null);
  assert.ok(['doing', 'pr', 'merged', 'closed'].includes(row('ABC-1').stage.stage));
  assert.equal(row('ABC-2').remote, null);
});

test('plan 024: a gate waiting in the ledger is waiting even when state.yaml lags behind it; an answer line ends it', T, () => {
  const { opts, vault } = fixture();
  const dir = path.join(vault, 'tickets', 'a', 'ABC-2', 'runs', 'feature-development-r1');
  const add = (e) => fs.appendFileSync(path.join(dir, 'ledger.jsonl'), `${JSON.stringify(e)}\n`);
  fs.mkdirSync(path.join(dir, 'sheets'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'sheets', 'ship.md'), '# Ship: ABC-2\n\nChoices\n1. Push: A) now B) later\n');
  add({ ts: iso(100), kind: 'gate', id: 'G5', result: 'waiting', evidence: 'E-1', sheet: 'ship', summary: 'Ship sheet shown' });
  add({ ts: iso(90), kind: 'step', step: 'S23-cleanup', result: 'cleaned up' });
  let r = buildSnapshot(opts).runs.find((x) => x.id === 'a/ABC-2/feature-development-r1');
  assert.equal(r.status, 'active', 'state.yaml still says active');
  assert.equal(r.waiting?.gate, 'G5', 'the ledger\'s waiting gate wins');
  assert.equal(r.waiting.sheet_file, 'sheets/ship.md');
  assert.equal(r.state_behind, true, 'the page can say its state file is behind its ledger');
  add({ ts: iso(80), kind: 'answer', sheet: 'ship', item: 1, verbatim: '1A' });
  r = buildSnapshot({ ...opts, cache: undefined }).runs.find((x) => x.id === 'a/ABC-2/feature-development-r1');
  assert.equal(r.waiting, null, 'answered: nothing waits');
});

test('plan 024 review: an answer line after the waiting gate ends it by position, whatever its time; the counts follow', T, () => {
  const { opts, vault } = fixture();
  const dir = path.join(vault, 'tickets', 'a', 'ABC-2', 'runs', 'feature-development-r1');
  const add = (e) => fs.appendFileSync(path.join(dir, 'ledger.jsonl'), `${JSON.stringify(e)}\n`);
  const id = 'a/ABC-2/feature-development-r1';
  add({ ts: iso(100), kind: 'gate', id: 'G5', result: 'waiting', evidence: 'E-1', summary: 'Ship sheet shown' });
  let snap = buildSnapshot({ ...opts, cache: undefined });
  const before = snap.projects.find((p) => p.id === 'a').waiting;
  assert.equal(snap.runs.find((x) => x.id === id).state_behind, true);
  assert.ok(snap.kpis.runs_waiting >= 1, 'a run whose ledger waits counts as waiting on the home page');
  assert.ok(before >= 1, 'and in its project');
  add({ ts: iso(100), kind: 'answer', item: 1, verbatim: '1A' });
  snap = buildSnapshot({ ...opts, cache: undefined });
  assert.equal(snap.runs.find((x) => x.id === id).waiting, null, 'an answer in the same second ends it');
  assert.equal(snap.projects.find((p) => p.id === 'a').waiting, before - 1);
  add({ ts: iso(50), kind: 'gate', id: 'G6', result: 'waiting', evidence: 'E-2', summary: 'next sheet' });
  add({ kind: 'answer', item: 1, verbatim: '1A' });
  snap = buildSnapshot({ ...opts, cache: undefined });
  assert.equal(snap.runs.find((x) => x.id === id).waiting, null, 'an answer line with no time ends it too');
});

test('plan 047 D7: a PR whose branch, else title, names a ticket of its project joins it, and makes the ticket when it has none', T, () => {
  const { vault, opts } = fixture();
  const remote = (number, branch, title = 'x') => toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number, title, url: '', state: 'open', ci: 'none', review: 'none', branch, created: iso(90), updated: iso(50), merged: null, closed: null }] });
  const note = `- {ts: "${iso(40)}", result: ok, title: "reviewed"}\n`;
  write(vault, {
    'projects/a/tickets/pr-fe-95/remote.yaml': remote(95, 'feat/ABC-1-draft-fix'),
    'projects/a/tickets/pr-fe-95/logs/notes.yaml': note,
    'projects/a/tickets/pr-fe-96/remote.yaml': remote(96, 'chore/cleanup', 'fix: abc-77 keep the filter'),
    'projects/a/tickets/pr-fe-96/logs/notes.yaml': note,
    'projects/a/tickets/pr-fe-97/remote.yaml': remote(97, 'feat/XYZ-5-other'),
    'projects/a/tickets/pr-fe-97/logs/notes.yaml': note,
  });
  const s = buildSnapshot(opts);
  const of = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.deepEqual([of('pr-fe-95').alias_of, of('pr-fe-95').alias_how], ['ABC-1', 'branch'], 'the branch names ABC-1');
  assert.ok(of('ABC-1').aliases.includes('pr-fe-95'));
  assert.deepEqual([of('pr-fe-96').alias_of, of('ABC-77')?.kind], ['ABC-77', 'ticket'], 'the title names a ticket no one filed: the PR makes it');
  assert.ok(of('ABC-77').aliases.includes('pr-fe-96'));
  assert.equal(of('pr-fe-97').alias_of, null, 'another tracker\'s key is not this project\'s ticket');
});

test('plan 047 D8: a session counts on each subject where it wrote a closing note stamped with its id, its tokens stay home', T, async () => {
  const { vault, opts } = fixture();
  const b = 'bbbbbbbb-0000-0000-0000-000000000002'; // ended, filed under ABC-3
  write(vault, {
    'projects/a/tickets/pr-fe-93/remote.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number: 93, title: 'x', url: '', state: 'open', ci: 'none', review: 'none', branch: 'x', created: iso(90), updated: iso(50), merged: null, closed: null }] }),
    'projects/a/tickets/pr-fe-93/logs/notes.yaml': `- {ts: "${iso(1450)}", result: ok, session: "${b}", title: "reviewed"}\n`,
  });
  const s = buildSnapshot(opts);
  const of = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.ok(of('pr-fe-93').sessions.includes(b), 'the review counts where its note is');
  assert.ok(of('ABC-3').sessions.includes(b), 'and stays where it was filed');
  assert.equal(of('pr-fe-93').tokens, 0, 'its tokens are counted once, at home');
  assert.equal(s.sessions.find((x) => x.id === b).subject, 'ABC-3');
  const { S } = await import('./web/js/state.js');
  const { taskSessions } = await import('./web/js/derive.js');
  S.snap = s;
  assert.ok(taskSessions(of('pr-fe-93')).some((x) => x.id === b), 'and its page lists it');
});

test('plan 047 D8: a session filed under a ticket that notes on a PR joined to that ticket counts once on it', T, async () => {
  const { vault, opts } = fixture();
  const b = 'bbbbbbbb-0000-0000-0000-000000000002'; // ended, filed under ABC-3
  write(vault, {
    'projects/a/project.yaml': 'id: a\nrepos:\n  fe:\n    remote: "https://example.invalid/a/fe.git"\nbindings:\n  tracker:\n    kind: jira\n    key_prefix: ABC\n',
    'projects/a/tickets/pr-fe-94/remote.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'a/fe', number: 94, title: 'x', url: '', state: 'open', ci: 'none', review: 'none', branch: 'fix/ABC-3', created: iso(90), updated: iso(50), merged: null, closed: null }] }),
    'projects/a/tickets/pr-fe-94/logs/notes.yaml': `- {ts: "${iso(1450)}", result: ok, session: "${b}", title: "reviewed"}\n`,
  });
  const snap = buildSnapshot(opts);
  const of = (sub) => snap.subjects.find((x) => x.subject === sub);
  assert.equal(of('pr-fe-94').alias_of, 'ABC-3');
  const { S } = await import('./web/js/state.js');
  const { taskSessions, taskTotals } = await import('./web/js/derive.js');
  S.snap = snap;
  assert.equal(taskSessions(of('ABC-3')).filter((x) => x.id === b).length, 1);
  assert.equal(taskTotals(of('ABC-3')).sessions, new Set([...of('ABC-3').sessions, ...of('pr-fe-94').sessions]).size, 'the card counts it once');
});

test('plan 047 D9: a ticket\'s tracker status is the newest of a session\'s fetch and the tracker sync\'s read', T, () => {
  const { vault, opts } = fixture();
  const dg = (id, subject, ended, tracker) => toYaml({ v: 2, session: id, project: 'a', subject, subject_from: 'ticket', started: iso(600), ended, tokens: 1, tokens_agents: 0, branches: [`fix/${subject}`], refs: { keys: [{ key: subject, weight: 9, confirmed: true }], prs: [], plans: [] }, tracker }, { header: ['fixture'] });
  const t = (key, status, category) => ({ [key]: { title: `Ticket ${key}`, status, category, type: 'Story' } });
  write(vault, {
    'projects/a/project.yaml': 'id: a\nrepos:\n  fe:\n    remote: "https://example.invalid/a/fe.git"\nbindings:\n  tracker:\n    kind: jira\n    key_prefix: ABC\n',
    'projects/a/tickets/_tracker.yaml': `project: a\nsource: jira\nsynced: "${iso(5)}"\nerror: null\ntasks:\n  - {id: ABC-63, title: "Listed", status: "In Progress", category: doing}\ncited:\n  - {id: ABC-61, title: "Cited", status: "Concluído", category: done, assignee: me, read: "${iso(10)}"}\n  - {id: ABC-62, title: "Cited old", status: "To Do", category: todo, assignee: me, read: "${iso(400)}"}\n`,
    'projects/a/tickets/ABC-61/logs/2026-11-07-61000001.yaml': dg('61000001-a', 'ABC-61', iso(450), t('ABC-61', 'Tarefas pendentes', 'todo')),
    'projects/a/tickets/ABC-62/logs/2026-11-07-62000001.yaml': dg('62000001-a', 'ABC-62', iso(20), t('ABC-62', 'In Review', 'doing')),
    'projects/a/tickets/ABC-63/logs/2026-11-07-63000001.yaml': dg('63000001-a', 'ABC-63', iso(450), t('ABC-63', 'To Do', 'todo')),
  });
  const s = buildSnapshot(opts);
  const of = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.deepEqual([of('ABC-61').tracker_status, of('ABC-61').outcome.value], ['Concluído', 'done'], 'the sync read it after the session: done');
  assert.equal(of('ABC-62').tracker_status, 'In Review', 'the session read it after the sync');
  assert.equal(of('ABC-63').tracker_status, 'In Progress', 'the listed task, read at the sync');
  assert.equal(of('ABC-63').tracker_type, 'Story', 'what only the session read stays');
});

test('plan 047 D6: the owner\'s link joins a subject to a ticket, makes the ticket if none, and wins over the code host', T, () => {
  const { vault, opts } = fixture();
  const remote = (number) => toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number, title: 'x', url: '', state: 'open', ci: 'none', review: 'none', branch: 'feat/ABC-1-x', created: iso(90), updated: iso(50), merged: null, closed: null }] });
  const note = `- {ts: "${iso(40)}", result: ok, title: "reviewed"}\n`;
  write(vault, {
    'projects/a/tickets/ABC-30/remote.yaml': remote(90), // the host says PR 90 is ABC-30's
    'projects/a/tickets/ABC-30/logs/notes.yaml': note,
    'projects/a/tickets/pr-fe-90/logs/notes.yaml': note,
    'projects/a/tickets/pr-fe-90/link.yaml': 'ticket: ABC-3\nat: "2026-11-11T12:00:00.000Z"\n',
    'projects/a/tickets/wip-chore/logs/notes.yaml': note,
    'projects/a/tickets/wip-chore/link.yaml': 'ticket: ABC-88\nat: "2026-11-11T12:00:00.000Z"\n',
  });
  const s = buildSnapshot(opts);
  const of = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.deepEqual([of('pr-fe-90').alias_of, of('pr-fe-90').alias_how], ['ABC-3', 'mark'], 'the owner\'s word over the host\'s');
  assert.ok(of('ABC-3').aliases.includes('pr-fe-90'));
  assert.ok(!of('ABC-30').aliases.includes('pr-fe-90'));
  assert.deepEqual([of('wip-chore').alias_of, of('ABC-88')?.kind], ['ABC-88', 'ticket'], 'a ticket no session filed is made');
});

test('plan 048 D1, D2, D4: a subtask joins its story, a PR naming the subtask resolves to the story, a story the list lacks is made', T, async () => {
  const { vault, opts } = fixture();
  const remote = (number, branch) => toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number, title: 'x', url: '', state: 'open', ci: 'none', review: 'none', branch, created: iso(90), updated: iso(50), merged: null, closed: null }] });
  const note = `- {ts: "${iso(40)}", result: partial, title: "worked", left: "more"}\n`;
  const dg = (id, subject) => toYaml({ v: 2, session: id, project: 'a', subject, subject_from: 'ticket', started: iso(600), ended: iso(450), tokens: 1, tokens_agents: 0, branches: [`fix/${subject}`], refs: { keys: [{ key: subject, weight: 9, confirmed: true }], prs: [], plans: [] } }, { header: ['fixture'] });
  write(vault, {
    'projects/a/project.yaml': 'id: a\nrepos:\n  fe:\n    remote: "https://example.invalid/a/fe.git"\nbindings:\n  tracker:\n    kind: jira\n    key_prefix: ABC\n',
    'projects/a/tickets/_tracker.yaml': `project: a\nsource: jira\nsynced: "${iso(5)}"\nerror: null\ntasks:\n`
      + '  - {id: ABC-50, title: "The story", status: "Waiting PR Review", category: doing, type: "Story", subtask: false, parent: ABC-9, subtasks: [ABC-51, ABC-52]}\n'
      + '  - {id: ABC-51, title: "Front end part", status: "In Progress", category: doing, type: "FE Task", subtask: true, parent: ABC-50, parent_title: "The story"}\n'
      + '  - {id: ABC-61, title: "My part of theirs", status: "To Do", category: todo, type: "FE Task", subtask: true, parent: ABC-60, parent_title: "Someone else\'s story", parent_status: "In Progress", parent_category: doing}\n'
      + '  - {id: ABC-70, title: "A story under its epic", status: "To Do", category: todo, type: "Story", subtask: false, parent: ABC-9, parent_title: "The epic"}\n',
    'projects/a/tickets/ABC-51/logs/2026-11-07-51000001.yaml': dg('51000001-a', 'ABC-51'),
    'projects/a/tickets/ABC-51/logs/notes.yaml': note,
    'projects/a/tickets/ABC-61/logs/notes.yaml': note,
    'projects/a/tickets/ABC-70/logs/notes.yaml': note,
    'projects/a/tickets/pr-fe-98/remote.yaml': remote(98, 'feat/ABC-51-front'),
    'projects/a/tickets/pr-fe-98/logs/notes.yaml': note,
  });
  const s = buildSnapshot(opts);
  const of = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.deepEqual([of('ABC-51').alias_of, of('ABC-51').alias_how], ['ABC-50', 'parent'], 'the subtask is the story\'s');
  assert.equal(of('ABC-50')?.kind, 'ticket', 'the story has its subject, made when no session filed it');
  assert.equal(of('pr-fe-98').alias_of, 'ABC-50', 'a PR whose branch names the subtask resolves to the story');
  assert.ok(of('ABC-50').aliases.includes('ABC-51') && of('ABC-50').aliases.includes('pr-fe-98'));
  assert.deepEqual([of('ABC-60')?.title, of('ABC-60')?.tracker_status, of('ABC-60')?.tracker_category], ['Someone else\'s story', 'In Progress', 'doing'], 'the story the list lacks, from its subtask\'s facts');
  assert.equal(of('ABC-61').alias_of, 'ABC-60');
  assert.equal(of('ABC-70').alias_of, null, 'a story does not fold into its epic');
  assert.equal(s.sessions.find((x) => x.id === '51000001-a')?.subject, 'ABC-51', 'the record stays where it ran (D2)');
  const { S } = await import('./web/js/state.js');
  const { taskSessions } = await import('./web/js/derive.js');
  S.snap = s;
  assert.ok(taskSessions(of('ABC-50')).some((x) => x.id === '51000001-a'), 'the story\'s page lists the subtask\'s session');
});

test('plan 048 D2: the owner\'s link on a subtask wins over its parent', T, () => {
  const { vault, opts } = fixture();
  write(vault, {
    'projects/a/project.yaml': 'id: a\nrepos: {}\nbindings:\n  tracker:\n    kind: jira\n    key_prefix: ABC\n',
    'projects/a/tickets/_tracker.yaml': `project: a\nsource: jira\nsynced: "${iso(5)}"\nerror: null\ntasks:\n  - {id: ABC-51, title: "Sub", status: "To Do", category: todo, subtask: true, parent: ABC-50, parent_title: "Story"}\n`,
    'projects/a/tickets/ABC-51/logs/notes.yaml': `- {ts: "${iso(40)}", result: partial, title: "worked", left: "more"}\n`,
    'projects/a/tickets/ABC-51/link.yaml': 'ticket: ABC-3\nat: "2026-11-11T12:00:00.000Z"\n',
  });
  const of = (sub) => buildSnapshot(opts).subjects.find((x) => x.subject === sub);
  assert.deepEqual([of('ABC-51').alias_of, of('ABC-51').alias_how], ['ABC-3', 'mark']);
});

test('plan 048 D8: the snapshot carries each project\'s PRs that wait for your review, open only, with their subject and ticket', T, () => {
  const { vault, opts } = fixture();
  const pr = (o) => ({ repo: 'acme/fe', number: 81, title: 'Their change', url: 'https://github.com/acme/fe/pull/81', state: 'open', ci: 'none', review: 'review_required', branch: 'feat/ABC-30-x', created: iso(300), updated: iso(200), merged: null, closed: null, author: 'Ana Souza', mine: false, ...o });
  write(vault, {
    'projects/a/project.yaml': 'id: a\nrepos:\n  fe:\n    remote: "https://example.invalid/a/fe.git"\nbindings:\n  tracker:\n    kind: jira\n    key_prefix: ABC\n',
    'projects/a/tickets/_reviews.yaml': toYaml({ synced: iso(5), source: 'github', prs: [pr({}), pr({ number: 82, state: 'merged' }), pr({ number: 83, branch: 'chore/x', title: 'no key' })] }),
  });
  const s = buildSnapshot(opts);
  const a = s.reviews.find((x) => x.project === 'a');
  assert.equal(a.synced, iso(5));
  assert.deepEqual(a.prs.map((p) => [p.number, p.subject, p.ticket, p.author]), [[81, 'pr-fe-81', 'ABC-30', 'Ana Souza'], [83, 'pr-fe-83', null, 'Ana Souza']], 'a settled one is dropped');
  assert.equal(s.subjects.some((x) => x.subject === '_reviews.yaml'), false, 'the file is no subject');
  assert.equal(s.reviews.some((x) => x.project === 'b'), false, 'no file: not read, no entry');
});

test('plan 048 review: work on a subtask filed in another project joins the story, and the story\'s card claims it', T, async () => {
  const { vault, opts } = fixture();
  write(vault, {
    'projects/a/project.yaml': 'id: a\nrepos: {}\nbindings:\n  tracker:\n    kind: jira\n    key_prefix: ABC\n',
    'projects/a/tickets/_tracker.yaml': `project: a\nsource: jira\nsynced: "${iso(5)}"\nerror: null\ntasks:\n  - {id: ABC-12, title: "Sub", status: "To Do", category: todo, subtask: true, parent: ABC-10, parent_title: "Their story", parent_status: "In Progress", parent_category: doing}\n`,
    'projects/b/project.yaml': 'id: b\nrepos: {}\nbindings:\n  tracker:\n    kind: none\n',
    'projects/b/tickets/ABC-12/logs/notes.yaml': `- {ts: "${iso(40)}", result: partial, title: "worked", left: "more"}\n`,
  });
  const s = buildSnapshot(opts);
  const row = s.subjects.find((x) => x.project === 'b' && x.subject === 'ABC-12');
  assert.deepEqual([row.alias_of, row.alias_how], ['ABC-10', 'parent']);
  const { tasksOf } = await import('./shared/tasks.mjs');
  const story = tasksOf(s).find((p) => p.project === 'a').tasks.find((t) => t.id === 'ABC-10');
  assert.ok(story.rows.some((r) => r.project === 'b'), 'the story card holds the work done from the other project');
});

test('plan 053: a ticket row carries work_at, the last real work: a commit, a note or a PR event; a session that only read it has none', T, () => {
  const { vault, opts } = fixture();
  write(vault, {
    'projects/a/tickets/ABC-61/logs/2026-11-07-61000001.yaml': digest({ session: '61000001-0000-4000-8000-000000000000', subject: 'ABC-61', started: iso(300), ended: iso(280), commits: [] }),
    'projects/a/tickets/ABC-62/logs/2026-11-07-62000001.yaml': digest({ session: '62000001-0000-4000-8000-000000000000', subject: 'ABC-62', started: iso(300), ended: iso(80), commits: [{ sha: 'abc1234', branch: 'fix/x', ts: iso(200) }] }),
    'projects/a/tickets/ABC-63/logs/notes.yaml': `- {ts: "${iso(150)}", result: partial, title: "Slice", left: "more"}
`,
    'projects/a/tickets/ABC-64/logs/notes.yaml': `- {ts: "${iso(600)}", result: ok, title: "early"}
`,
    'projects/a/tickets/ABC-64/remote.yaml': toYaml({ synced: iso(5), source: 'github', prs: [{ repo: 'acme/fe', number: 64, title: 'x', url: '', state: 'open', ci: 'green', review: 'none', branch: 'x', created: iso(900), updated: iso(40), merged: null, closed: null }] }),
  });
  const s = buildSnapshot(opts);
  const of = (sub) => s.subjects.find((x) => x.subject === sub);
  assert.equal(of('ABC-61').work_at, null, 'opened and read: moved says so, work_at does not');
  assert.ok(Date.parse(of('ABC-61').state.moved) > 0);
  assert.equal(of('ABC-62').work_at, iso(95), 'its green check after its commit; the close its sessions only suggest, stamped at their end, is not work');
  assert.equal(of('ABC-63').work_at, iso(150), 'its note');
  assert.equal(of('ABC-64').work_at, iso(40), 'its PR update');
  assert.equal(s.limits.idleHours, 48, 'the idle line of the board reaches the page');
});

test('plan 053 review: a session that only read a task after one that committed adds no work: the delivery its sessions suggest is stamped at the reader\'s end', T, () => {
  const { vault, opts } = fixture();
  write(vault, {
    'projects/a/tickets/ABC-65/logs/2026-11-07-65000001.yaml': digest({ session: '65000001-0000-4000-8000-000000000000', subject: 'ABC-65', started: iso(130), ended: iso(93), commits: [{ sha: 'abc6500', branch: 'fix/x', ts: iso(94) }] }),
    'projects/a/tickets/ABC-65/logs/2026-11-07-65000002.yaml': digest({ session: '65000002-0000-4000-8000-000000000000', subject: 'ABC-65', started: iso(60), ended: iso(10), commits: [] }),
  });
  const row = buildSnapshot(opts).subjects.find((x) => x.subject === 'ABC-65');
  assert.equal(row.outcome.value, 'delivered', 'its sessions suggest it was delivered, as of the reader\'s end');
  assert.equal(row.work_at, iso(94), 'the commit, not the end of the session that only read');
});
