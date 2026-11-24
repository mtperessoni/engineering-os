// The page's render test: every route over the fixture snapshot renders without throwing, in calm and detailed
// mode, with every fold open; a store text carrying markup arrives escaped, and no markup is escaped twice.
// Offline: views are pure functions of the UI state; the detail API is answered from the snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../../test/fixture.mjs';
import { buildSnapshot } from '../../model.mjs';
import { analyticsOf } from '../../analytics.mjs';
import { lite } from '../../serve.mjs';
import { taskCost } from '../../task-cost.mjs';
import { S } from './state.js';
import { route } from './routes.js';
import { rail, sectionTabs } from './views/rail.js';

const T = { timeout: 20000 };
const EVIL = '<img src=x onerror=alert(1)>';
// A tag of the page's own markup, escaped: a value built as markup went through esc() a second time.
// An attribute fragment (data-tip="…") escaped the same way shows as name=&quot;.
const TWICE = /&lt;\/?(?:div|span|a|section|svg|button|p|b|i|li|ol|table|tr|td|th|details|summary|rect|path|text|line|em|small|h\d|dl|dt|dd|nav|option|article|strong|circle|g)[\s>&]|[\w-]=&quot;/;

// The transcript-based answers (plan 010 slices 7-9), each with store texts carrying markup where the page prints them.
const auditSample = (id) => ({
  session: id, totals: { new: 5000, reread: 90000, out: 300, messages: 3, calls: 2 }, window: 1_000_000, peak: 40000,
  curve: [{ ts: '2026-11-07T12:00:00Z', ctx: 1000 }, { ts: '2026-11-07T12:30:00Z', ctx: 40000 }],
  marks: [{ kind: 'compaction', ts: '2026-11-07T12:10:00Z', label: `${EVIL} compacted` }, { kind: 'agent', ts: '2026-11-07T12:20:00Z', label: `${EVIL} agent` }],
  by_cause: [{ cause: `${EVIL} Read`, tokens: 3000 }, { cause: 'model output', tokens: 300 }],
  top_results: [{ tool: `${EVIL}tool`, target: `${EVIL} file.md`, chars: 8000, tokens_est: 2000, ts: '2026-11-07T12:05:00Z' }],
  rewrites: [{ ts: '2026-11-07T12:25:00Z', idle_min: 12, tokens: 30000, ctx: 40000 }],
  agents: [{ type: `${EVIL} Explore`, desc: `${EVIL} find`, new: 900, reread: 100, peak: 5000, messages: 2 }],
});
const taskSample = (snap) => ({
  sessions: snap.sessions.slice(0, 2).map((s) => ({ id: s.id, title: `${EVIL} title`, tokens_new: 1000, active_min: 5, agents_share: 0.2, live: false })),
  read: { sessions: 2, with_transcript: 1 },
  causes: [{ cause: `${EVIL} Read`, tokens: 600 }, { cause: 'model output', tokens: 400 }],
  top_results: [{ tool: `${EVIL}Bash`, target: `${EVIL} npm test`, chars: 4000, tokens_est: 1000, session: snap.sessions[0].id }],
  eos: [{ id: 'playbook:x', kind: 'playbook', name: `${EVIL} playbook`, uses: 1, chars: 40, sessions: 1, tokens_est: 10 }],
  run: { id: 'r', playbook: 'bug-resolution', status: 'done' },
  phases: [{ key: 'S1', title: `${EVIL} Intake`, new: 700, reread: 10, messages: 3 }], phase_coverage: { linked: 1, scanned: 1 },
});
const eosSample = (snap) => ({
  days: 7, coverage: { sessions: 3, scanned: 2, no_transcript: 1, core_dev: 1 }, adoption: { sessions: 2, playbook: 1, knowledge: 1, tool: 0, any: 1 },
  assets: [{ kind: 'playbook', id: 'playbook:x', name: `${EVIL} playbook`, sessions: 1, dev_sessions: 0, uses: 1, chars: 40, tokens_est: 10, last: '2026-11-07T12:00:00Z', hook: null },
    { kind: 'tool', id: 'tool:t', name: `${EVIL} tool`, sessions: 0, dev_sessions: 1, uses: 0, chars: 0, tokens_est: 0, last: null, hook: [`${EVIL}End`] }],
  unused: [{ kind: 'knowledge', id: 'vault:k', name: `${EVIL} learning`, dev_sessions: 0 }, { kind: 'playbook', id: 'playbook:y', name: 'y', dev_sessions: 1 }],
  hooks: [{ id: 'tool:t', name: `${EVIL} tool`, events: ['SessionEnd'] }], rules: { chars: 6000, tokens_est: 1500, confirmed_sessions: 1, sessions: 2 },
  compare: [{ what: 'playbook', group: 'ticket', with: { n: 1, median: 900, rework: 0, active_median: 3 }, without: { n: 1, median: 400, rework: null, active_median: 2 }, enough: false }],
  by_session: {}, by_task: { [`${snap.subjects[0].project}/${snap.subjects[0].subject}`]: ['playbook:x', `vault:${EVIL}`] },
});

// What ran and what consumes (consumers.mjs), with store texts carrying markup wherever the page prints a name.
const usedSample = () => ({
  owners: [
    { key: 'none', kind: 'none', name: '', origin: null, uses: 0, nested: 0, main: 700, agents: 900, new: 1600, sessions: 2, by_agent: [{ type: `${EVIL} agent`, new: 900 }], top: [{ id: 'gone', new: 1600 }] },
    { key: 'playbook:bug-resolution', kind: 'playbook', name: 'bug-resolution', origin: 'ours', uses: 1, nested: 0, main: 500, agents: 0, new: 500, sessions: 1, by_agent: [], top: [{ id: 'gone', new: 500 }] },
    { key: `skill:${EVIL}`, kind: 'skill', name: `${EVIL} skill`, origin: 'project', uses: 2, nested: 0, main: 300, agents: 0, new: 300, sessions: 1, by_agent: [], top: [] },
    { key: 'skill:nested', kind: 'skill', name: 'nested', origin: 'other', uses: 0, nested: 1, main: 0, agents: 0, new: 0, sessions: 1, by_agent: [], top: [] },
  ],
  agents: [{ type: `${EVIL} agent`, origin: 'other', runs: 1, new: 900, sessions: 1, top: [{ desc: `${EVIL} job`, session: 'gone', new: 900 }] }],
  mcp: [{ server: `${EVIL} mcp`, uses: 3, sessions: 1, tokens_est: 40 }],
  totals: { new: 2400, main: 1500, agents: 900 },
});
const flowSample = (snap) => {
  const at = Date.parse('2026-11-07T12:00:00Z');
  const seg = (key, kind, name, origin, run, a, b) => ({ key, kind, name, origin, run, from: at + a * 60000, to: at + b * 60000, new: 100, calls: 2 });
  const { totals, ...used } = usedSample();
  return {
    generated: 'x', totals, used, read: { sessions: 2, with_transcript: 1 },
    lanes: [
      { id: snap.sessions[0].id, started: '2026-11-07T12:00:00Z', new: 400, segments: [seg('none', 'none', '', null, null, 0, 5), seg('playbook:bug-resolution', 'playbook', 'bug-resolution', 'ours', 'a/ABC-1/bug-resolution-r1', 6, 60), seg(`skill:${EVIL}`, 'skill', `${EVIL} skill`, 'project', 'a/ABC-1/bug-resolution-r1', 300, 340)],
        agents: Array.from({ length: 10 }, (_, i) => ({ type: `${EVIL} agent`, origin: 'other', desc: `${EVIL} job`, model: null, owner: 'none', run: i ? null : 'a/ABC-1/bug-resolution-r1', from: at + (10 + i) * 60000, to: at + (12 + i) * 60000, new: 90 - i, calls: 3, skills: [`${EVIL} nested`] })),
        marks: [{ kind: 'gate', t: at + 20 * 60000, label: `${EVIL} G-1`, result: 'fail', run: 'a/ABC-1/bug-resolution-r1' }, { kind: 'commit', t: at + 30 * 60000, label: `abc ${EVIL}` }, { kind: 'compaction', t: at + 310 * 60000, label: 'context compacted' }] },
      { id: 'gone', started: '2026-11-07T13:00:00Z', missing: true, new: 0, segments: [], agents: [], marks: [] },
    ],
  };
};
const consumersSample = () => ({ generated: 'x', days: 7, project: null, from: 'x', ...usedSample(), flows: [{ from: 'none', to: 'main', new: 700 }, { from: 'none', to: `${EVIL} agent`, new: 900 }, { from: 'playbook:bug-resolution', to: 'main', new: 500 }, { from: `skill:${EVIL}`, to: 'main', new: 300 }], by_project: [{ project: 'a', new: 2000 }, { project: 'b', new: 400 }], coverage: { sessions: 3, read: 2, missing: 1 } });

function page() {
  const f = fixture();
  const snap = buildSnapshot(f.opts);
  // Store texts carrying markup, everywhere the page prints a name, a title or a sentence from a store.
  for (const s of snap.sessions) { s.title = `${EVIL} title`; s.name = `${EVIL} name`; if (s.last_text) s.last_text = `${EVIL} said`; for (const a of s.agents) a.desc = `${EVIL} agent`; }
  for (const r of snap.subjects) r.title = `${EVIL} subject`;
  for (const a of snap.alerts) a.title = `${EVIL} alert`;
  for (const r of snap.runs) { if (r.waiting) r.waiting.items = [`1. ${EVIL} choice`]; for (const e of r.evidence ?? []) e.claim = `${EVIL} claim`; }
  for (const p of snap.projects) p.name = `${EVIL} project`;
  const { generated, ...rest } = lite(snap);
  globalThis.fetch = async (url) => {
    const u = new URL(url, 'http://127.0.0.1');
    const body = u.pathname === '/api/session' ? snap.sessions.find((x) => x.id === u.searchParams.get('id'))
      : u.pathname === '/api/launch' ? { playbooks: [{ name: 'bug-resolution', summary: `${EVIL} fix` }], windows: [{ id: 7, folders: [`c:/${EVIL}`] }, { id: 8, folders: ['c:/a', 'c:/b'] }] }
      : u.pathname === '/api/run' ? (({ dir, ...r }) => r)(snap.runs.find((x) => x.id === u.searchParams.get('id')))
        : u.pathname === '/api/analytics' ? analyticsOf(snap, { days: Number(u.searchParams.get('days')), now: f.opts.now, project: u.searchParams.get('project') || null })
          : u.pathname === '/api/eos' ? eosSample(snap)
            : u.pathname === '/api/ticket-flow' ? flowSample(snap)
            : u.pathname === '/api/consumers' ? consumersSample()
            : u.pathname === '/api/audit' ? auditSample(u.searchParams.get('id'))
              : u.pathname === '/api/task-tokens' ? taskSample(snap)
                : u.pathname === '/api/task-cost' ? taskCost(snap, u.searchParams.get('project'), u.searchParams.get('subject'), { now: f.opts.now }) : null;
    return { ok: Boolean(body), status: body ? 200 : 404, json: async () => body ?? { error: 'none' } };
  };
  return { f, snap, page: { version: 'v1', generated, ...rest, error: null } };
}

const { f, snap, page: P } = page();
const run = snap.runs.find((r) => r.waiting);
const HASHES = ['#/', '#/pipeline', '#/pipeline/lines', '#/pipeline/health', '#/pipelines', '#/pipelines/bug-resolution', '#/playbook-runs', '#/runs', '#/runs/bug-resolution', '#/new', '#/agents', '#/focus', '#/compact', '#/work', '#/insights', '#/insights/tokens', '#/insights/sessions', '#/insights/skills', '#/insights/skills/a', '#/insights/overview/a', '#/topics', '#/alerts', '#/tokens', '#/crons', '#/analytics', '#/analytics/sessions', '#/analytics/tasks', '#/analytics/eos', '#/analytics/projects', '#/analytics/overview/a', '#/analytics/tasks/a', '#/p/a', '#/t/a/ABC-1', '#/t/a/ABC-2', '#/ch/a/ABC-1', '#/ac/a/ABC-1',
  `#/r/${encodeURIComponent(run.id)}`, `#/s/${f.liveId}`, `#/s/${f.gId}`, '#/nothing-here'];

function check(where, out) {
  const text = String(out);
  assert.ok(text.length > 100, `${where}: rendered something`);
  assert.ok(!text.includes(EVIL), `${where}: a store text became markup`);
  const twice = TWICE.exec(text);
  assert.ok(!twice, `${where}: markup escaped twice near "${twice && text.slice(twice.index - 60, twice.index + 40)}"`);
  const dup = /<[a-z][^<>]*?\sclass="[^"]*"[^<>]*?\sclass="/i.exec(text);
  assert.ok(!dup, `${where}: a tag with two class attributes (the second is ignored): ${dup?.[0].slice(0, 100)}`);
  return text;
}

test('plan 032: a project is named by its repositories on every screen, never by its opaque id', T, async () => {
  const named = { ...P, projects: P.projects.map((p) => ({ ...p, name: 'repo-name' })) };
  Object.assign(S, { snap: named, version: P.version, details: true, show: new Set(), page: {}, ana: null });
  // Plan 044 slice 3: the projects left the rail for Work's tabs.
  assert.match(String(sectionTabs('#/work')), /repo-name/);
  assert.doesNotMatch(String(sectionTabs('#/work')), /title="project id"/);
  assert.doesNotMatch(String(rail('#/').nav), /title="project id"/);
  const page = check('#/p/a', await route('#/p/a'));
  assert.match(page, /repo-name/);
  assert.doesNotMatch(page, /title="project id"/);
});

test('every route renders, calm and detailed, and store text never becomes markup', T, async () => {
  let seen = 0;
  for (const details of [false, true]) {
    Object.assign(S, { snap: P, version: P.version, details, adhoc: details, older: details, show: new Set(), page: {}, ana: null });
    S.runs.clear(); S.sessions.clear();
    if (details) for (const k of ['ticket-tech', 'evidence', 'files', 'mentioned', 'dormant', 'checks', ...snap.sessions.flatMap((x) => [`ran-${x.id}`, `msg-${x.id}`])]) S.show.add(k);
    for (const hash of HASHES) {
      const text = check(`${hash} details=${details}`, await route(hash));
      if (text.includes('&lt;img')) seen++;
    }
    const side = rail('#/');
    check('rail', side.nav);
    assert.ok(!String(side.options).includes(EVIL));
  }
  assert.ok(seen > 10, 'the poisoned texts reached the page, escaped');
});

test('what ran: the ticket shows it reading, then all of it, and an open run its own part', T, async () => {
  const opened = 'run-open-a/ABC-1/bug-resolution-r1';
  Object.assign(S, { snap: P, version: P.version, details: false, show: new Set([opened]), page: {}, redraw: null });
  await route('#/t/a/ABC-2'); // nothing held yet for this one: it starts reading
  let drawn = false;
  S.redraw = () => { drawn = true; };
  const first = String(await route('#/tl/a/ABC-3'));
  assert.match(first, /Reading the transcripts/);
  for (let i = 0; i < 20 && !drawn; i++) await new Promise((r) => setImmediate(r));
  S.redraw = null;
  assert.ok(drawn, 'the page draws again when the answer lands');
  const text = check('the flow', await route('#/tl/a/ABC-3'));
  assert.match(text, /How it ran/);
  assert.match(text, /class="frows"/, 'a row per session by default');
  assert.ok(!text.includes('class="flow"'), 'its chart is a click away');
  const laneKey = /data-show="(flow-lane-[^"]+)"/.exec(text)[1];
  S.show.add(laneKey);
  const lane = check('a lane', await route('#/tl/a/ABC-3'));
  assert.match(lane, /class="frow-lane"/, 'a session opens its lane in place');
  assert.match(lane, /and 2 smaller subagents/, 'a lane draws its costliest subagents and counts the rest');
  S.show.delete(laneKey);
  S.show.add('flow-one-clock');
  const clock = check('one clock', await route('#/tl/a/ABC-3'));
  assert.ok(!clock.includes('class="frows"'));
  assert.match(clock, /flow-tick/, 'one clock has one axis, with its times');
  S.show.delete('flow-one-clock');
  assert.match(text, /beyond our playbooks: 2 skills, 1 subagent, 1 MCP server/);
  assert.match(text, /its transcript is gone/);
  assert.match(text, /Subagents/);
  assert.match(text, /MCP servers/);
});

test('what consumes most: loading, failed and with no token say so; the tab shows both rankings and the flow', T, async () => {
  const { consumersTab } = await import('./ui/consumers.js');
  Object.assign(S, { snap: P, version: P.version, details: false, show: new Set(['cons-o-none', 'cons-a-' + `${EVIL} agent`]), page: {} });
  assert.match(String(consumersTab({ loading: true })), /Reading the transcripts/);
  assert.match(String(consumersTab({ error: `${EVIL} broke` })), /&lt;img/);
  assert.match(String(consumersTab({ ...consumersSample(), totals: { new: 0, main: 0, agents: 0 } })), /No token recorded/);
  const text = check('consumers', consumersTab(consumersSample()));
  assert.match(text, /67 % of 2.4K new tokens ran outside any skill or playbook/i);
  assert.match(text, /38 % went to subagents/);
  assert.match(text, /costliest named one is Bug fix/);
  assert.match(text, /By subagent type/);
  assert.match(text, /How the tokens flow/);
  assert.match(text, /By project/);
  assert.match(text, /1 session of 3 left no transcript/);
  assert.ok(!check('one project', consumersTab(consumersSample(), 'a')).includes('By project'), 'narrowed to a project, no split by project');
});

test('a run shows only its part of the flow, with the marks of its time', T, async () => {
  const { ofRun, runFlow } = await import('./ui/flow.js');
  Object.assign(S, { snap: P, version: P.version, details: false, show: new Set(), page: {} });
  const flow = flowSample(snap);
  const own = ofRun(flow, 'a/ABC-1/bug-resolution-r1');
  assert.equal(own.lanes.length, 1, 'the lane with no block of this run is left out');
  assert.equal(own.lanes[0].segments.length, 2);
  assert.equal(own.lanes[0].agents.length, 1);
  assert.deepEqual(own.lanes[0].marks.map((m) => m.kind), ['gate', 'commit', 'compaction'], 'its gate, and what happened inside its span');
  assert.equal(ofRun(flow, 'another').lanes.length, 0);
  assert.equal(String(runFlow(flow, 'another')), '');
  assert.equal(String(runFlow({ loading: true }, 'x')), '');
  assert.match(check('run flow', runFlow(flow, 'a/ABC-1/bug-resolution-r1')), /How this run flowed/);
});

test('where the tokens went: the session audit, the task card and the Engineering OS tab render loaded, loading and failed', T, async () => {
  Object.assign(S, { snap: P, version: P.version, details: true, show: new Set(['eos-unused-knowledge', 'eos-unused-playbook', 'eos-unused-tool']), page: {}, ana: null, eos: null });
  S.audits.clear(); S.taskTok.clear();
  const sid = f.gId;
  const subj = snap.subjects.find((r) => r.sessions.length);
  const key = `${subj.project}/${subj.subject}`;
  assert.match(String(await route(`#/s/${sid}`)), /data-audit=/, 'a button reads the transcript on request');
  // The ticket's two views (CKP-ANA-13): its story links to its cost and effort, which reads the transcripts on request.
  assert.match(String(await route(`#/t/${subj.project}/${subj.subject}`)), /href="#\/c\//);
  const cost = check('ticket cost', await route(`#/c/${subj.project}/${subj.subject}`));
  assert.match(cost, /data-tasktok=/);
  assert.match(cost, /Rework and friction/);
  S.audits.set(sid, auditSample(sid)); S.taskTok.set(key, taskSample(snap));
  const ses = check('session audit', await route(`#/s/${sid}`));
  assert.match(ses, /<polyline/);
  assert.match(ses, /cache rewrite|written to the cache again/);
  assert.match(check('ticket cost, transcripts read', await route(`#/c/${subj.project}/${subj.subject}`)), /New tokens by cause/);
  check('engineering-os tab', await route('#/analytics/eos'));
  assert.match(String(await route('#/c/a/NO-SUCH')), /No subject/);
  S.audits.set(sid, { loading: true }); assert.match(String(await route(`#/s/${sid}`)), /Reading the transcript/);
  S.audits.set(sid, { error: `${EVIL} gone` }); check('audit error', await route(`#/s/${sid}`));
});

test('plan 063 S6: a card worked on now wears its ring and says how and where; one at rest wears none', T, async () => {
  // A project's board, every card shown (the fixture's work is older than Recent only's window).
  Object.assign(S, { snap: P, version: P.version, details: true, older: true, adhoc: true, recent: false, page: {}, group: 'status' });
  const text = check('project board', await route('#/p/a'));
  const card = (key) => text.slice(text.lastIndexOf('<article', text.indexOf(`<span class="wkey">${key}</span>`)), text.indexOf('</article>', text.indexOf(`<span class="wkey">${key}</span>`)));
  const one = card('ABC-1');
  assert.match(one, /class="wcard [^"]*wrun wrun-waiting"/, 'its run waits for the owner, its session is open');
  assert.match(one, /Waiting for you/);
  assert.match(one, /main folder/);
  assert.doesNotMatch(card('ABC-3'), /wrun/, 'nobody works on it');
  // Ring, line, the place, the stopped state and the worktree's button are tested on their own in ui/runline.test.mjs.
});

test('the work list renders in both groupings', T, async () => {
  Object.assign(S, { snap: P, version: P.version, details: true, older: true, adhoc: true, page: {} });
  for (const group of ['flow', 'status', 'feature']) {
    S.group = group;
    check(`list by ${group}`, await route('#/work'));
  }
});

test('Now and its side panel with a seen mark and the folds open (plan 016; plan 026 D3: no topic board on Now)', T, async () => {
  const { orchestrate, seenKey } = await import('../../shared/orchestrate.mjs');
  const live = P.sessions.filter((x) => x.live);
  assert.ok(live.length, 'the fixture has an open session');
  const o = orchestrate(P, {});
  const keys = o.groups.map((g) => g.key);
  Object.assign(S, { snap: P, version: P.version, details: false, page: {}, seenMarks: new Set([seenKey(live[0])]),
    show: new Set(['otoday', ...keys.map((k) => `oended-${k}`)]) });
  const compact = check('now compact', await route('#/compact'));
  assert.match(compact, /class="oboard compact"/);
  assert.doesNotMatch(compact, /Needs a look/, 'the side panel shows only the sessions');
  const inbox = check('now as the inbox', await route('#/'));
  assert.match(inbox, /id="answer"/);
  assert.match(inbox, /id="working"/);
  assert.match(inbox, /class="oline /, 'a session line');
  assert.doesNotMatch(inbox, /class="ogroup /);
  assert.doesNotMatch(inbox, /data-nowby=/);
  S.seenMarks = new Set();
});

test('plan 023 slice 3: Now is the inbox: each open session in one section, the sections are the inbox, review can be marked seen at once', T, async () => {
  const { inboxOf } = await import('../../shared/inbox.mjs');
  const base = P.sessions.find((x) => x.live);
  const at = new Date(Date.now() - 5 * 60000).toISOString();
  const mk = (id, o) => ({ ...base, id, name: id, title: id, status: 'idle', status_since: at, last: at, waits: false, ask: null, asking: [], on_prompt: false, runs: [], ...o });
  const snapX = { ...P, runs: P.runs.map((r) => ({ ...r, waiting: null })), sessions: [...P.sessions.filter((x) => !x.live),
    mk('ANS-Q', { waits: true, ask: { kind: 'question', questions: ['Sigo?'], options: [], summary: 'q' } }),
    mk('ANS-P', { waits: true, on_prompt: true }),
    mk('REV-1', { ask: { kind: 'report', questions: [], options: [], summary: 'Done one' } }),
    mk('REV-2', { ask: { kind: 'report', questions: [], options: [], summary: 'Done two' } }),
    mk('BUSY-1', { status: 'busy' })] };
  Object.assign(S, { snap: snapX, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false });
  const now = check('now inbox', await route('#/'));
  const part = (id, next) => now.slice(now.indexOf(`id="${id}"`), next ? now.indexOf(`id="${next}"`) : undefined);
  const answer = part('answer', 'review'), review = part('review', 'look'), working = part('working', 'answer'); // plan 033: Working's cards lead
  assert.match(answer, /ANS-Q/); assert.match(answer, /ANS-P/); assert.doesNotMatch(answer, /REV-1|BUSY-1/);
  assert.match(review, /REV-1/); assert.match(review, /REV-2/); assert.doesNotMatch(review, /ANS-Q|BUSY-1/);
  assert.match(working, /BUSY-1/);
  for (const id of ['ANS-Q', 'ANS-P', 'REV-1', 'REV-2', 'BUSY-1']) assert.equal(now.split(`data-row="${id}"`).length - 1, 1, `${id} once`);
  const box = inboxOf(snapX, { seen: S.seenMarks });
  assert.equal((answer.match(/data-row="/g) ?? []).length, box.counts.answer, 'answer = the inbox');
  assert.equal((review.match(/data-row="/g) ?? []).length, box.counts.review, 'review = the inbox');
  assert.match(answer, /class="btn primary"[^>]*>Answer</, 'one primary action: answer');
  const all = /data-seen-all="([^"]+)"/.exec(review)?.[1].split(' ') ?? [];
  assert.deepEqual(all.sort(), box.review.map((i) => i.session && `${i.session.id}@${Date.parse(i.session.status_since)}`).sort(), 'Mark all as seen carries the review keys');
  // Review 1 of slices 3-4: an answer is never hidden by a seen mark; a seen line is folded apart, with Unmark.
  assert.doesNotMatch(answer, /data-seen-mark/, 'no Seen on a line to answer');
  S.seenMarks = new Set([all.find((k) => k.startsWith('REV-1@'))]); S.show = new Set(['iseen']);
  const marked = check('now inbox, one seen', await route('#/'));
  const rev = marked.slice(marked.indexOf('id="review"'), marked.indexOf('data-show="iseen"'));
  assert.doesNotMatch(rev, /REV-1/);
  assert.match(marked, /1 session marked seen/);
  assert.match(marked, /data-seen-mark="REV-1@[^"]+"[^>]*>Unmark</);
  assert.equal(marked.split('data-row="REV-1"').length - 1, 1, 'still once');
  S.snap = P; S.seenMarks = new Set(); S.show = new Set();
});

test('plan 023 slice 5: a line to answer opens its reply in place: the sheet\'s picks, the box, Send to VS Code', T, async () => {
  const base = P.sessions.find((x) => x.live && x.open?.session);
  assert.ok(base, 'the fixture has an open session VS Code can open');
  const at = new Date(Date.now() - 5 * 60000).toISOString();
  const x = { ...base, id: 'DEC-1', name: 'DEC-1', title: 'DEC-1', status: 'idle', status_since: at, waits: true, on_prompt: false, asking: [], runs: [], entrypoint: 'claude-vscode',
    ask: { kind: 'decision', questions: [], options: [`1. Escopo: A) seguir B) parar ${EVIL}`], summary: 'sheet' } }; // check() asserts EVIL arrives escaped
  const snapX = { ...P, sessions: [...P.sessions.filter((s) => !s.live), x] };
  Object.assign(S, { snap: snapX, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false });
  const closed = check('now, reply folded', await route('#/'));
  assert.match(closed, /data-show="reply-DEC-1"/, 'a Reply here toggle');
  assert.doesNotMatch(closed, /data-reply-pick/);
  S.show = new Set(['reply-DEC-1']);
  const open = check('now, reply open', await route('#/'));
  assert.match(open, /data-reply-pick="1A" data-reply-for="DEC-1"/);
  assert.match(open, /data-reply-vscode="DEC-1"/);  S.snap = P; S.show = new Set();
});

test('done is done: Now and the rail count only the sessions that wait for you; one that only reported is apart', T, async () => {
  const base = P.sessions.find((x) => x.live);
  const at = new Date(Date.now() - 5 * 60000).toISOString();
  const idle = (id, name, waits, kind) => ({ ...base, id, name, title: name, status: 'idle', status_since: at, waits,
    ask: { kind, questions: kind === 'report' ? [] : ['Posso seguir?'], options: [], summary: `${name} said` }, asking: [], runs: [] }); // no linked run: a waiting one would make the model's waits true
  const snapX = { ...P, sessions: [...P.sessions.filter((x) => !x.live), idle('w-1', 'ASKS-ONE', true, 'question'), idle('d-1', 'DONE-ONE', false, 'report')] };
  Object.assign(S, { snap: snapX, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false });
  const now = check('now inbox, done is done', await route('#/'));
  const needs = now.slice(now.indexOf('id="answer"'), now.indexOf('id="review"'));
  assert.match(needs, /ASKS-ONE/, 'the session that asks waits for you');
  assert.doesNotMatch(needs, /DONE-ONE/, 'the one that only reported is to review');
  // Plan 023: the rail's badge, Now's header and the inbox are one number (a waiting run its open session carries counts once).
  const { inboxOf } = await import('../../shared/inbox.mjs');
  const badge = /title="to answer">(\d+)</.exec(String(rail('#/').nav));
  const answer = inboxOf(snapX, { seen: S.seenMarks }).counts.answer;
  assert.ok(answer >= 1);
  assert.equal(Number(badge?.[1]), answer, 'rail = inbox');
  // Plan 026 slice 2: the header is the queue's first step.
  const header = /<span class="qcount">(\d+)<\/span> to answer/.exec(check('now, done is done', await route('#/')));
  assert.equal(Number(header?.[1]), answer, 'Now header = inbox');
  S.snap = P;
});

test('plan 023: a session stopped on a prompt in its tab is the first thing to answer, in its own words', T, async () => {
  const base = P.sessions.find((x) => x.live);
  const snapX = { ...P, sessions: [...P.sessions.filter((x) => !x.live), { ...base, id: 'p-1', name: 'PROMPT-ONE', title: 'PROMPT-ONE', status: 'idle',
    status_since: new Date(Date.now() - 60000).toISOString(), waits: true, on_prompt: true, ask: null, asking: [] }] };
  Object.assign(S, { snap: snapX, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false });
  const now = check('now, a prompt waits', await route('#/'));
  assert.match(now, /stopped on a prompt/);
  assert.match(now, /Stopped on a prompt in its tab/);
  S.snap = P;
});

test('the project page shows where its work stands; its charts are on its Analytics page', T, async () => {
  Object.assign(S, { snap: P, version: P.version, details: true, page: {}, ana: null });
  const proj = check('project page', await route('#/p/a'));
  assert.ok(!proj.includes('New work per day') && !proj.includes('Friction over time'), 'no charts on the project page');
  assert.match(proj, /href="#\/insights\/overview\/a"/); // plan 023 slice 7: Analytics lives in Insights
  const ana = check('project analytics', await route('#/analytics/overview/a'));
  assert.match(ana, /Friction over time/);
  assert.match(ana, /re-read from cache/);
});

test('the project page says when its analytics cannot be read, and never waits on a slow read once it has had one', T, async () => {
  const real = globalThis.fetch;
  const analyticsAnswer = (answer) => { globalThis.fetch = async (url) => (new URL(url, 'http://127.0.0.1').pathname === '/api/analytics' ? answer() : real(url)); };
  Object.assign(S, { snap: P, details: false, page: {}, ana: null });
  S.anaLast.clear();
  try {
    S.version = 'pv0';
    analyticsAnswer(() => ({ ok: false, status: 500, json: async () => ({ error: 'down' }) }));
    const failed = check('project page, analytics down', await route('#/p/a'));
    assert.match(failed, /Analytics unavailable: down/);
    assert.ok(!failed.includes('Open the analytics of this project'));
    globalThis.fetch = real;
    S.version = 'pv1';
    assert.match(String(await route('#/p/a')), /Open the analytics of this project/);
    // A new snapshot version and a read that never ends: the page renders with the last analytics, refreshed behind it.
    S.version = 'pv2';
    analyticsAnswer(() => new Promise(() => {}));
    const out = await Promise.race([route('#/p/a'), new Promise((r) => setTimeout(() => r('timed out'), 1000))]);
    assert.notEqual(out, 'timed out');
    assert.match(String(out), /Open the analytics of this project/);
  } finally { globalThis.fetch = real; }
});

test('plan 023 slice 7: the rail is Now, New session (plan 025), Work, Alerts, Insights, Crons; old routes redirect and render the same view', T, async () => {
  const { redirectOf } = await import('./routes.js');
  assert.equal(redirectOf('#/topics'), '#/work');
  assert.equal(redirectOf('#/work/topics'), '#/work');
  assert.equal(redirectOf('#/tokens'), '#/insights/tokens');
  assert.equal(redirectOf('#/analytics'), '#/insights');
  assert.equal(redirectOf('#/analytics/tasks/a%20b'), '#/insights/tasks/a%20b');
  assert.equal(redirectOf('#/work'), null);
  assert.equal(redirectOf('#/'), null);
  Object.assign(S, { snap: P, version: P.version, details: false, page: {}, show: new Set() });
  for (const [old, now] of [['#/topics', '#/work'], ['#/work/topics', '#/work'], ['#/tokens', '#/insights/tokens'], ['#/analytics/sessions', '#/insights/sessions']]) {
    assert.equal(String(await route(old)), String(await route(now)), `${old} renders ${now}`);
  }
  const { rail } = await import('./views/rail.js');
  const nav = String(rail('#/work').nav);
  // Plan 047 D11: the projects follow the sections in the rail, in their own group.
  const views = [...nav.split('aria-label="Projects"')[0].matchAll(/class="nav-item[^"]*" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(views, ['#/', '#/work', '#/agents', '#/insights'], 'plan 044 slice 3: four sections; their views are tabs (sections.js); plan 049: Sessions opens on Agents');
  assert.match(nav, /class="nav-item active" href="#\/work"/, 'Work lights itself');
  const tokens = String(await route('#/insights/tokens'));
  assert.match(tokens, /href="#\/insights\/tokens"[^>]*aria-current="page"[^>]*>Tokens</);
  assert.doesNotMatch(String(await route('#/insights')), /href="#\/analytics/, 'no link to an old route');
});

test('the ticket page leads with its head, its pipeline, then the overview, then the move and the story', T, async () => {
  Object.assign(S, { snap: P, version: P.version, details: false, page: {}, show: new Set(), pickRun: null });
  const page = check('ticket', await route('#/t/a/ABC-1'));
  assert.ok(page.indexOf('class="dtags"') < page.indexOf('class="dtrack"'), 'the tags in the head, then the track');
  assert.ok(page.indexOf('class="dtrack"') < page.indexOf('class="ov-grid"'), 'the track above the columns');
  assert.ok(page.indexOf('class="ov-grid"') < page.indexOf('class="tk-grid"'), 'the overview first');
  assert.doesNotMatch(page, /data-ticket-order/, 'one order: no switch');
});

test('plan 023 slice 7: the ticket shows what it waits for right under its status, with the ask\'s choices; one progress view unless Details', T, async () => {
  Object.assign(S, { snap: P, version: P.version, details: false, page: {}, show: new Set(), pickRun: null });
  const calm = check('ticket calm', await route('#/t/a/ABC-1'));
  const wait = calm.indexOf('data-move="gate"');
  assert.ok(wait > 0, 'the waiting panel');
  assert.ok(wait < calm.indexOf('<h2>Playbook runs</h2>'), 'before the runs');
  assert.ok(!calm.includes('<h2>The story</h2>'), 'the history is its Timeline tab');
  assert.match(calm, /Go ahead with the fix\?/, 'the ask\'s question');
  assert.match(calm, /A\) the unsaved row stays ★/, 'its choices, the recommended one starred');
  assert.doesNotMatch(calm, /Stages over time/, 'the extra progress views wait for Details');
  assert.doesNotMatch(calm, /steps done/);
  S.details = true;
  const full = check('ticket details', await route('#/t/a/ABC-1'));
  assert.match(full, /steps done/);
  S.details = false;
  const s = check('session', await route(`#/s/${f.liveId}`));
  if (/open-vsc/.test(s)) assert.match(s, /class="btn primary open-vsc"/, 'Open in VS Code is the session\'s primary action');
});

test('review 1 of slice 7: a blocked run or one waiting for review says so without Details', T, async () => {
  const r = snap.runs.find((x) => x.waiting);
  const was = r.status;
  Object.assign(S, { snap: P, version: P.version, details: false, page: {}, show: new Set(), pickRun: null });
  try {
    for (const [status, word] of [['blocked', /blocked/], ['waiting-review', /waiting for review/]]) {
      r.status = status; S.runs.clear(); // the run detail is cached until a new snapshot (api.js detail)
      const t = check(`ticket ${status}`, await route(`#/r/${encodeURIComponent(r.id)}`));
      const wait = t.slice(t.indexOf('data-move="gate"'), t.indexOf('<h2>Playbook runs</h2>'));
      assert.match(wait, word, `${status}: said where the owner looks`);
      assert.match(t, /class="stepper"/, `${status}: the stepper shows its caption`);
    }
    r.status = 'waiting-human'; S.runs.clear();
    assert.doesNotMatch(check('ticket waiting', await route(`#/r/${encodeURIComponent(r.id)}`)), /class="stepper"/, 'a plain gate keeps one progress view');
  } finally { r.status = was; S.runs.clear(); }
});

test('plan 024: "your move" says what to do: the sheet that waits and its button, or what each finished session said', T, async () => {
  Object.assign(S, { snap: P, version: P.version, details: false, page: {}, show: new Set(), pickRun: null });
  S.runs.clear();
  const t = check('ticket move', await route('#/t/a/ABC-1'));
  const panel = t.slice(t.indexOf('data-move="gate"'), t.indexOf('</section>', t.indexOf('data-move="gate"')));
  assert.match(panel, /gate G2\.1/);
  assert.match(panel, /plan\.md/, 'the sheet it means');
  assert.equal((t.match(/data-file="[^"]*plan\.md"/g) ?? []).length, 1, 'one Open the sheet on the page');
});

test('plan 025: New session lists the windows and the playbooks, and says when no window is connected', T, async () => {
  Object.assign(S, { snap: P, version: P.version, details: false, show: new Set(), page: {} });
  const m = check('new session', await route('#/new'));
  assert.match(m, /data-launch-window="8"[^>]*>a \+1</);
  assert.match(m, /data-launch-playbook="bug-resolution"/);
  assert.match(m, /data-launch-playbook=""/, 'a plain session too');
  assert.match(m, /data-launch-go/);
  assert.match(String(rail('#/new').nav), /href="#\/new"/);
  const { viewNew } = await import('./views/new.js');
  assert.match(String(await viewNew({ read: async () => ({ playbooks: [], windows: [] }) })), /No VS Code window is connected/);
  assert.match(String(await viewNew({ read: async () => ({ error: 'gone' }) })), /gone/);
});

test('plan 038: Live lists the driven sessions and the other live ones, and shows the picked one as a chat with its composer', T, async () => {
  const { setDriveJobs } = await import('./ui/drive.js');
  const ID = '5a1e0000-0000-4000-8000-000000000001';
  const other = P.sessions.find((s) => s.live);
  Object.assign(S, { snap: P, version: P.version, details: false, page: {}, show: new Set() });
  setDriveJobs([{ id: ID, cwd: 'C:\Projects\eos', title: EVIL, state: 'working', started: '2026-11-10T10:00:00Z', steps: [], tools: 3, last_tool: 'Bash', cost_usd: 0.2, denials: 0, queued: 1, error: null }]);
  const m = String(await route(`#/live/${ID}`));
  assert.match(m, /lv-page has-convo/);
  assert.match(m, /Driven from here/);
  assert.match(m, new RegExp(`data-lv-stream="${ID}"`));
  assert.match(m, /data-drive-view="head"/);
  assert.match(m, /data-drive-view="dock"/);
  assert.match(m, new RegExp(`data-drive-send="${ID}"`));
  assert.match(m, /US\$ 0\.20 · 3 tools · 1 queued/);
  assert.doesNotMatch(m, /<img/);
  assert.doesNotMatch(m, TWICE);
  if (other) {
    const ro = String(await route(`#/live/${other.id}`));
    assert.match(ro, /Followed read only/);
    assert.doesNotMatch(ro, /data-drive-send/);
  }
  setDriveJobs([]);
  assert.match(String(await route('#/live/nope')), /not running or driven any more/);
  setDriveJobs([]);
});
