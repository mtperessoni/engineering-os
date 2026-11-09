// What ran and what consumes: every new token has one owner, a subagent counts for who launched it, and a skill's window
// ends where its turn ends. Offline, over hand-made scans.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { consumersOf, consumerSessions, originOf, skillCatalog, skillName, ticketFlowOf } from './consumers.mjs';
import { runWindow } from './playbooks.mjs';
import { scanLines } from './transcript.mjs';

const T = { timeout: 5000 };
const t = (min) => new Date(Date.parse('2026-11-07T12:00:00Z') + min * 60000).toISOString();
const NOW = Date.parse(t(600));
const msg = (min, o = {}) => ({ ts: t(min), in: 0, out: 10, cr: 100, cw: 0, ctx: 100, after: [], compacted: false, ...o });
const stream = (messages, o = {}) => ({ messages, calls: [], skills: [], prompts: [], compactions: [], ...o });
const agent = (type, messages, o = {}) => ({ type, desc: `${type} job`, model: null, scan: stream(messages, o) });
const scan = (messages, o = {}, agents = []) => ({ main: stream(messages, o), agents });
const skill = (name, min) => ({ name, via: 'tool', ts: t(min) });
const session = (id, o = {}) => ({ id, project: 'a', subject: 'T', started: t(0), last: t(100), commits: [], ...o });
const catalog = { ours: new Set(['x']), project: new Set(['skills/local', 'agents/reviewer']), personal: new Set(['skills/mine']), scoped: new Set() };
const run = (id, o = {}) => ({ id: `a/T/${id}`, project: 'a', subject: 'T', folder: id, playbook: 'x', status: 'done', started: t(10), updated: t(20), sessions: [{ id: 's1', link: 'confirmed' }], timeline: { phases: [], marks: [] }, ...o });
const model = (scans, o = {}) => consumersOf({ sessions: o.sessions ?? Object.keys(scans).map((id) => session(id)), runs: o.runs ?? [] }, { scanOf: (id) => scans[id] ?? null, catalog: o.ours ? { ...catalog, ours: new Set(o.ours) } : catalog, days: o.days ?? 7, project: o.project ?? null, now: NOW });
const owner = (data, key) => data.owners.find((x) => x.key === key);
const flow = (scans, sessions, runs = []) => ticketFlowOf({ sessions, runs, scanOf: (id) => scans[id] ?? null, catalog, now: NOW });

test('every new token has one owner: the owners sum to the total, subagents included', T, () => {
  const data = model({ s1: scan([msg(1), msg(5), msg(30)], { skills: [skill('local', 2)] }, [agent('reviewer', [msg(6), msg(7)])]) });
  assert.equal(data.totals.new, 50);
  assert.equal(data.owners.reduce((n, x) => n + x.new, 0), 50);
  assert.equal(data.totals.main, 30);
  assert.equal(data.totals.agents, 20);
  assert.equal(data.agents.reduce((n, x) => n + x.new, 0), 20);
});

test('a skill owns its turn: the next typed message or the next skill ends it', T, () => {
  const data = model({ s1: scan([msg(1), msg(3), msg(4), msg(6), msg(11)], { skills: [skill('local', 2), skill('mine', 10)], prompts: [t(5)] }) });
  assert.equal(owner(data, 'none').main, 20, 'minutes 1 and 6');
  assert.equal(owner(data, 'skill:local').main, 20, 'minutes 3 and 4');
  assert.equal(owner(data, 'skill:mine').main, 10);
  assert.equal(owner(data, 'skill:local').uses, 1);
});

test('a playbook owns its run window, across the owner answers; before the run it owns its loading; after it, nothing', T, () => {
  const data = model({ s1: scan([msg(8), msg(12), msg(18), msg(40)], { skills: [skill('x', 7)], prompts: [t(15)] }) }, { runs: [run('x-r1')] });
  assert.equal(owner(data, 'playbook:x').main, 30, 'minutes 8, 12 and 18');
  assert.equal(owner(data, 'none').main, 10, 'minute 40: the run has closed');
});

test('our playbook with no run recorded still owns the session after it, until another skill', T, () => {
  const data = model({ s1: scan([msg(8), msg(30), msg(50)], { skills: [skill('x', 7), skill('local', 40)], prompts: [t(20)] }) });
  assert.equal(owner(data, 'playbook:x').main, 20);
  assert.equal(owner(data, 'skill:local').main, 10);
});

test('a skill called inside a run owns its turn, and the run takes the rest', T, () => {
  const data = model({ s1: scan([msg(11), msg(13), msg(15)], { skills: [skill('x', 9), skill('local', 12)], prompts: [t(14)] }) }, { runs: [run('x-r1')] });
  assert.equal(owner(data, 'playbook:x').main, 20);
  assert.equal(owner(data, 'skill:local').main, 10);
});

test('review 1: our playbook called inside another run owns its turn; the run takes the rest', T, () => {
  const data = model({ s1: scan([msg(30), msg(40), msg(55)], { skills: [skill('x', 9), skill('y', 25)], prompts: [t(50)] }) }, { runs: [run('x-r1', { status: 'active' })], ours: ['x', 'y'] });
  assert.equal(owner(data, 'playbook:y').main, 20);
  assert.equal(owner(data, 'playbook:x').main, 10);
});

test('review 1: a call long before a later run of that playbook is no loading: it ran with no run of its own', T, () => {
  const data = model({ s1: scan([msg(100), msg(420)], { skills: [skill('x', 7)], prompts: [t(50)] }) }, { runs: [run('x-r1', { started: t(400), updated: t(500) })] });
  const flowed = flow({ s1: scan([msg(100)], { skills: [skill('x', 7)] }) }, [session('s1')], [run('x-r1', { started: t(400), updated: t(500) })]);
  assert.equal(flowed.lanes[0].segments[0].run, null, 'that later run is not named on it');
  assert.equal(owner(data, 'playbook:x').main, 20);
});

test('review 1: a second call after its run closed, with no run of its own, owns what follows, as any such call', T, () => {
  const data = model({ s1: scan([msg(15), msg(35), msg(40)], { skills: [skill('x', 9), skill('x', 30)] }) }, { runs: [run('x-r1')] });
  assert.equal(owner(data, 'playbook:x').main, 30);
  assert.equal(owner(data, 'none'), undefined);
});

test('review 1: a call inside its own run ends with that run', T, () => {
  const data = model({ s1: scan([msg(15), msg(40)], { skills: [skill('x', 12)] }) }, { runs: [run('x-r1')] });
  assert.equal(owner(data, 'playbook:x').main, 10);
  assert.equal(owner(data, 'none').main, 10);
});

test('review 1: the ticket reads a session against all its runs: work on another ticket is not this run', T, () => {
  const mine = run('x-r2', { started: t(30), updated: t(40) });
  const other = { ...run('x-r1'), id: 'a/OTHER/x-r1', subject: 'OTHER' };
  const f = ticketFlowOf({ sessions: [session('s1')], runs: [mine], allRuns: [other, mine], scanOf: () => scan([msg(11), msg(15), msg(31)], { skills: [skill('x', 9), skill('x', 29)] }), catalog, now: NOW });
  assert.deepEqual(f.lanes[0].segments.map((s) => [s.run, s.calls]), [['a/OTHER/x-r1', 2], ['a/T/x-r2', 1]]);
});

test('review 1: a skill named like a built-in, called as a skill, is a skill; only the typed command is not', T, () => {
  const data = model({ s1: scan([msg(3), msg(6)], { skills: [{ name: 'plan', via: 'tool', ts: t(2) }] }) });
  assert.equal(owner(data, 'skill:plan').main, 20);
});

test('review 1: an image in an MCP answer counts at what a model pays for it, not its base64 length', T, () => {
  const call = { id: 'c', name: 'mcp__browser__shot', ts: t(5), target: '', chars: 400100, image_chars: 400000, images: 1 };
  const data = model({ s1: scan([msg(1)], { calls: [call] }) });
  assert.equal(data.mcp[0].tokens_est, 1525);
});

test('a built-in command is no skill, and it ends the skill before it', T, () => {
  const data = model({ s1: scan([msg(3), msg(6)], { skills: [skill('local', 2), { name: 'compact', via: 'command', ts: t(5) }] }) });
  assert.equal(owner(data, 'skill:compact'), undefined);
  assert.equal(owner(data, 'skill:local').main, 10);
  assert.equal(owner(data, 'none').main, 10);
});

test('a subagent counts for who launched it, and the flow says so', T, () => {
  const data = model({ s1: scan([msg(3), msg(30)], { skills: [skill('local', 2)], prompts: [t(20)] }, [agent('reviewer', [msg(4)]), agent('Explore', [msg(31)])]) });
  assert.equal(owner(data, 'skill:local').agents, 10);
  assert.equal(owner(data, 'none').agents, 10);
  assert.deepEqual(data.flows.filter((f) => f.to !== 'main').map((f) => [f.from, f.to, f.new]).sort(), [['none', 'Explore', 10], ['skill:local', 'reviewer', 10]]);
  assert.equal(data.flows.filter((f) => f.to === 'main').reduce((n, f) => n + f.new, 0), 20);
  assert.equal(data.agents.find((a) => a.type === 'reviewer').top[0].desc, 'reviewer job');
});

test('a skill that ran only inside a subagent is listed with no tokens of its own', T, () => {
  const data = model({ s1: scan([msg(3)], {}, [agent('reviewer', [msg(4)], { skills: [skill('mine', 4)] })]) });
  const row = owner(data, 'skill:mine');
  assert.equal(row.new, 0);
  assert.equal(row.nested, 1);
});

test('a range counts each message by its own time; a project narrows it; a session without a transcript is counted apart', T, () => {
  const sessions = [session('s1', { last: t(100) }), session('s2', { project: 'b' }), session('gone')];
  const data = consumersOf({ sessions, runs: [] }, { scanOf: (id) => ({ s1: scan([msg(-3000), msg(10)]), s2: scan([msg(10)]) })[id] ?? null, catalog, days: 2, now: NOW });
  assert.equal(data.totals.new, 20, 'the message of over two days ago is out of the range');
  assert.deepEqual(data.coverage, { sessions: 3, read: 2, missing: 1 });
  assert.deepEqual(data.by_project.map((p) => [p.project, p.new]), [['a', 10], ['b', 10]]);
  const narrow = consumersOf({ sessions, runs: [] }, { scanOf: (id) => ({ s1: scan([msg(10)]), s2: scan([msg(10)]) })[id] ?? null, catalog, days: 7, project: 'b', now: NOW });
  assert.equal(narrow.totals.new, 10);
});

test('the sessions to read leave out evals, other projects and those idle since before the range', T, () => {
  const snap = { sessions: [session('s1'), session('e', { eval: true }), session('o', { project: 'b' }), session('old', { started: t(-90000), last: t(-90000) })] };
  assert.deepEqual(consumerSessions(snap, { days: 7, project: 'a', now: NOW }).map((s) => s.id), ['s1']);
});

test('MCP servers count their uses and what their answers weigh, in the main thread and in subagents', T, () => {
  const call = (name, chars) => ({ id: name, name, ts: t(5), target: '', chars });
  const data = model({ s1: scan([msg(1)], { calls: [call('mcp__figma__get', 400), call('Read', 999)] }, [agent('x', [msg(2)], { calls: [call('mcp__figma__get', 400)] })]) });
  assert.deepEqual(data.mcp, [{ server: 'figma', uses: 2, sessions: 1, tokens_est: 200 }]);
});

test('skill names: a worktree scope is the same skill, a plugin stays apart', T, () => {
  assert.deepEqual(skillName('shop-ABC-1:create-pr'), { name: 'create-pr', scoped: true });
  assert.deepEqual(skillName('apps/web:deploy'), { name: 'deploy', scoped: true });
  assert.deepEqual(skillName('shop-client:create-pr', 'c:\\work\\shop-client'), { name: 'create-pr', scoped: true });
  assert.deepEqual(skillName('anthropic-skills:docs'), { name: 'anthropic-skills:docs', scoped: false });
  assert.deepEqual(skillName('write-tests'), { name: 'write-tests', scoped: false });
  const data = model({ s1: scan([msg(3), msg(6)], { skills: [skill('shop-T-1:local', 2), skill('local', 5)] }) });
  assert.equal(owner(data, 'skill:local').uses, 2);
});

test('origins: ours, the project, personal, a plugin, built-in or other', T, () => {
  assert.equal(originOf('playbook', 'x', catalog), 'ours');
  assert.equal(originOf('skill', 'x', catalog), 'ours');
  assert.equal(originOf('skill', 'local', catalog), 'project');
  assert.equal(originOf('skill', 'mine', catalog), 'personal');
  assert.equal(originOf('skill', 'anthropic-skills:docs', catalog), 'plugin');
  assert.equal(originOf('skill', 'nobody', catalog), 'other');
  assert.equal(originOf('agent', 'general-purpose', catalog), 'built-in');
  assert.equal(originOf('agent', 'reviewer', catalog), 'project');
  assert.equal(originOf('agent', 'nobody', catalog), 'other');
  assert.equal(originOf('skill', 'seen', { ...catalog, scoped: new Set(['seen']) }), 'project');
});

test('the catalog reads our playbooks, the personal folder and each project, and a folder that is gone is nothing', T, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-consumers-'));
  try {
    const mk = (rel) => fs.mkdirSync(path.join(root, rel), { recursive: true });
    mk('core/playbooks/x'); mk('core/playbooks/_shared'); mk('home/.claude/skills/mine'); mk('repo/.claude/skills/local'); mk('repo/.claude/agents');
    fs.writeFileSync(path.join(root, 'repo/.claude/agents/reviewer.md'), '# r');
    const c = skillCatalog({ core: path.join(root, 'core'), home: path.join(root, 'home'), cwds: [path.join(root, 'repo'), path.join(root, 'gone'), null] });
    assert.deepEqual([...c.ours], ['x']);
    assert.deepEqual([...c.personal], ['skills/mine']);
    assert.deepEqual([...c.project].sort(), ['agents/reviewer', 'skills/local']);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('a lane breaks into blocks by owner and by a long pause, and its blocks sum to its main thread', T, () => {
  const f = flow({ s1: scan([msg(1), msg(3), msg(5), msg(40), msg(42)], { skills: [skill('local', 2)], prompts: [t(4)] }) }, [session('s1')]);
  const [lane] = f.lanes;
  assert.deepEqual(lane.segments.map((s) => [s.kind, s.name, s.calls]), [['none', '', 1], ['skill', 'local', 1], ['none', '', 1], ['none', '', 2]]);
  assert.equal(lane.segments[1].origin, 'project');
  assert.equal(lane.segments.reduce((n, s) => n + s.new, 0), 50);
  assert.equal(lane.new, 50);
  assert.equal(f.totals.new, 50);
});

test('a block carries its run, and two runs in one session stay two blocks', T, () => {
  const runs = [run('x-r1'), run('x-r2', { started: t(21), updated: t(30) })];
  const f = flow({ s1: scan([msg(11), msg(12), msg(22)], { skills: [skill('x', 9)] }) }, [session('s1')], runs);
  assert.deepEqual(f.lanes[0].segments.map((s) => [s.name, s.run, s.calls]), [['x', 'a/T/x-r1', 2], ['x', 'a/T/x-r2', 1]]);
});

test('a subagent keeps its time, its owner, its run and the skills it ran', T, () => {
  const f = flow({ s1: scan([msg(11)], { skills: [skill('x', 9)] }, [agent('reviewer', [msg(12), msg(15)], { skills: [skill('mine', 12)] })]) }, [session('s1')], [run('x-r1')]);
  const [a] = f.lanes[0].agents;
  assert.deepEqual([a.type, a.origin, a.owner, a.run, a.new, a.calls, a.skills], ['reviewer', 'project', 'playbook:x', 'a/T/x-r1', 20, 2, ['mine']]);
  assert.equal(a.from, Date.parse(t(12)));
  assert.equal(a.to, Date.parse(t(15)));
});

test('marks: compactions and commits on their session, a gate on the session working at its time', T, () => {
  const gate = { ts: t(13), kind: 'gate', label: 'G-1', result: 'pass' };
  const runs = [run('x-r1', { sessions: [{ id: 's1', link: 'confirmed' }, { id: 's2', link: 'confirmed' }], timeline: { phases: [], marks: [gate] } })];
  const f = flow({ s1: scan([msg(1)], { compactions: [{ ts: t(1), pre: 9, post: 1 }] }), s2: scan([msg(12), msg(14)]) }, [session('s1', { commits: [{ sha: 'abc1234', ts: t(1), subject: 'fix it' }] }), session('s2')], runs);
  assert.deepEqual(f.lanes[0].marks.map((m) => m.kind).sort(), ['commit', 'compaction']);
  assert.deepEqual(f.lanes[1].marks.map((m) => [m.kind, m.label, m.result, m.run]), [['gate', 'G-1', 'pass', 'a/T/x-r1']]);
});

test('a session whose transcript is gone keeps its lane, marked, and the used list covers the rest', T, () => {
  const f = flow({ s1: scan([msg(1)], { skills: [skill('local', 0)] }, [agent('reviewer', [msg(2)])]) }, [session('s1'), session('gone')]);
  assert.deepEqual(f.lanes.map((l) => [l.id, Boolean(l.missing)]), [['s1', false], ['gone', true]]);
  assert.deepEqual(f.read, { sessions: 2, with_transcript: 1 });
  assert.deepEqual(f.used.owners.map((o) => o.key).sort(), ['skill:local']);
  assert.deepEqual(f.used.agents.map((a) => [a.type, a.runs]), [['reviewer', 1]]);
});

test('lanes run oldest first, so a live update never moves them', T, () => {
  const f = flow({ a: scan([msg(9)]), b: scan([msg(1)]) }, [session('a', { started: t(9) }), session('b', { started: t(1) })]);
  assert.deepEqual(f.lanes.map((l) => l.id), ['b', 'a']);
});

test('a run window reaches what its timeline recorded outside its clock', T, () => {
  const r = run('x-r1', { timeline: { phases: [{ start: t(5), end: t(25) }], marks: [{ ts: t(30) }] } });
  assert.deepEqual(runWindow(r, NOW), { from: Date.parse(t(5)), to: Date.parse(t(30)) });
  assert.deepEqual(runWindow({ status: 'active', started: t(5) }, NOW), { from: Date.parse(t(5)), to: NOW });
  assert.deepEqual(runWindow({ status: 'active' }, NOW), { from: null, to: NOW });
});

test('the scan keeps when the owner typed: not a command, a task notification, a meta record or a tool result', T, () => {
  const u = (min, content, o = {}) => JSON.stringify({ type: 'user', timestamp: t(min), origin: { kind: 'human' }, message: { content }, ...o });
  const s = scanLines([
    u(1, 'please fix it'),
    u(2, [{ type: 'text', text: 'and this' }]),
    u(3, '<command-name>/x</command-name>'),
    u(4, '<task-notification>done</task-notification>'),
    u(5, 'meta', { isMeta: true }),
    u(6, [{ type: 'tool_result', tool_use_id: 'c', content: 'out' }]),
    JSON.stringify({ type: 'user', timestamp: t(7), message: { content: 'no human origin' } }),
    JSON.stringify({ type: 'attachment', timestamp: t(8), attachment: { type: 'queued_command', commandMode: 'prompt', origin: { kind: 'human' }, prompt: 'typed while it worked' } }),
    JSON.stringify({ type: 'attachment', timestamp: t(9), attachment: { type: 'queued_command', commandMode: 'prompt', origin: { kind: 'peer' }, prompt: 'another session wrote' } }),
    JSON.stringify({ type: 'attachment', timestamp: t(10), attachment: { type: 'queued_command', commandMode: 'task-notification', origin: { kind: 'task-notification' }, prompt: 'done' } }),
  ]);
  assert.deepEqual(s.prompts, [t(1), t(2), t(8)]);
  assert.deepEqual(s.skills.map((k) => k.name), ['x']);
});
