// Tests for tools/cockpit/shared/inbox.mjs (plan 023 slice 1): one definition of what waits for the owner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inboxOf, inboxJson, newMoves } from './inbox.mjs';
import { seenKey } from './orchestrate.mjs';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-08T15:00:00Z');
const at = (minAgo) => NOW - minAgo * 60000;
const iso = (minAgo) => new Date(at(minAgo)).toISOString();

function ses(o = {}) {
  return {
    id: o.id, name: o.name ?? `${o.id}-name`, title: o.title ?? null, live: true, status: o.status ?? 'idle', status_since: o.status_since ?? at(5),
    project: 'core', subject: o.subject ?? 'plan-010', started: iso(60), ended: null, last: iso(1),
    asking: o.asking ?? [], ask: o.ask ?? null, runs: o.runs ?? [], relation: 'worked', on_prompt: o.on_prompt ?? false,
  };
}
const ask = (kind, text) => ({ kind, questions: kind === 'report' ? [] : [text], options: [], summary: `${kind} summary` });
const gate = (id, o = {}) => ({ id, project: 'core', subject: 'plan-013', title: '013 Task progress', status: 'waiting-human', updated: iso(40),
  waiting: { gate: 'G2', sheet: 'plan', since: iso(o.minAgo ?? 40), open: [], sheet_file: null, sheet_title: o.title ?? 'Go-ahead sheet', items: [], answer_hint: null } });
const subjects = [{ project: 'core', subject: 'plan-010', kind: 'plan', title: '010 Orchestrator cockpit' }, { project: 'core', subject: 'plan-013', kind: 'plan', title: '013 Task progress' }];

const snap = {
  subjects,
  runs: [gate('core/plan-010/r1'), gate('core/plan-013/r1', { minAgo: 90, title: 'Verdict sheet' }), { id: 'core/plan-013/r0', status: 'done', waiting: null }],
  sessions: [
    ses({ id: 'prompt', on_prompt: true, status_since: at(2) }),
    ses({ id: 'asks', ask: ask('question', 'Which branch?'), status_since: at(20) }),
    ses({ id: 'gated', runs: [{ run: 'core/plan-010/r1', link: 'confirmed' }], status_since: at(10) }),
    ses({ id: 'done', ask: ask('report') }),
    ses({ id: 'busy', status: 'busy' }),
  ],
};

test('plan 033: activity never moves a list: Working keeps the order sessions started, and a tie has one order', T, () => {
  const busy = (id, started, last) => ({ ...ses({ id, status: 'busy' }), started: iso(started), last: iso(last) });
  const order = (a, b, c) => inboxOf({ subjects, runs: [], sessions: [busy('newer', 10, a), busy('older', 50, b), busy('middle', 30, c)] }, { now: NOW }).working.map((i) => i.id);
  assert.deepEqual(order(1, 5, 9), ['older', 'middle', 'newer']);
  assert.deepEqual(order(9, 1, 5), ['older', 'middle', 'newer'], 'the same when another session is the latest to move');
  const asks = (id, o = {}) => ({ ...ses({ id, ask: ask('question', 'Sigo?') }), status_since: null, ...o });
  const ties = (list) => inboxOf({ subjects, runs: [], sessions: list }, { now: NOW }).answer.map((i) => i.id);
  assert.deepEqual(ties([asks('b'), asks('a')]), ['a', 'b']);
  assert.deepEqual(ties([asks('a'), asks('b', { last: iso(0) })]), ['a', 'b'], 'with no wait to compare, by id');
});

test('inbox: Answer holds prompts, questions, decisions and a run at a gate no open session carries; longest wait first', T, () => {
  const box = inboxOf(snap, { now: NOW });
  assert.deepEqual(box.answer.map((i) => i.id), ['core/plan-013/r1', 'asks', 'gated', 'prompt'], 'by the time it has waited');
  assert.deepEqual(box.answer.map((i) => i.light), ['gate', 'question', 'decision', 'waiting']);
  assert.ok(!box.answer.some((i) => i.id === 'core/plan-010/r1'), 'the gate its open session already carries is not counted twice');
  assert.deepEqual(box.review.map((i) => i.id), ['done']);
  assert.deepEqual(box.working.map((i) => i.id), ['busy']);
  assert.deepEqual(box.counts, { answer: 4, review: 1, working: 1 });
});

test('inbox: a seen mark takes a session out of the count; its gate does not come back as a separate item', T, () => {
  const seen = new Set([seenKey(snap.sessions[1]), seenKey(snap.sessions[2])]);
  const box = inboxOf(snap, { now: NOW, seen });
  assert.deepEqual(box.answer.map((i) => i.id), ['core/plan-013/r1', 'prompt']);
  assert.equal(box.counts.answer, 2);
});

test('inbox: a gate of a topic the owner resolved (under Recent only) leaves with its topic, so a resolve lowers the count', T, () => {
  const resolved = new Map([['core/plan-013', at(1)]]);
  assert.ok(inboxOf(snap, { now: NOW }).answer.some((i) => i.id === 'core/plan-013/r1'));
  const box = inboxOf(snap, { now: NOW, recentHours: 24, resolved });
  assert.ok(!box.answer.some((i) => i.id === 'core/plan-013/r1'), 'resolved after its gate opened');
  const later = inboxOf({ ...snap, runs: [gate('core/plan-013/r1', { minAgo: 0 })] }, { now: NOW, recentHours: 24, resolved });
  assert.ok(later.answer.some((i) => i.id === 'core/plan-013/r1'), 'a gate that opened after the resolve mark comes back');
});

test('inbox as JSON: plain fields for a client (the API, a mod), no session record, what it asks in one line', T, () => {
  const j = inboxJson(inboxOf(snap, { now: NOW }));
  assert.deepEqual(j.counts, { answer: 4, review: 1, working: 1 });
  const q = j.answer.find((i) => i.id === 'asks');
  assert.deepEqual(Object.keys(q).sort(), ['id', 'kind', 'light', 'name', 'project', 'says', 'since', 'subject', 'title']);
  assert.equal(q.says, 'Which branch?');
  assert.equal(q.title, '010 Orchestrator cockpit');
  assert.equal(q.since, iso(20));
  const g = j.answer.find((i) => i.kind === 'gate');
  assert.deepEqual([g.says, g.title, g.subject], ['Verdict sheet', '013 Task progress', 'plan-013']);
  assert.equal(j.answer.find((i) => i.id === 'prompt').says, null, 'a prompt in its tab: the page words it');
  assert.ok(!JSON.stringify(j).includes('"session":'), 'no session record leaks');
});

test('inbox (plan 026): a gate only a guessed link points at stays an item of its own, so its question is never hidden', T, () => {
  const box = inboxOf({ ...snap, sessions: [ses({ id: 'guess', status_since: at(10), runs: [{ run: 'core/plan-010/r1', link: 'probable' }] })] }, { now: NOW });
  assert.ok(box.answer.some((i) => i.kind === 'gate' && i.id === 'core/plan-010/r1'));
});

// Plan 044 slice 2: one rule for "needs you". A ticket whose delivery waits for the owner (Pipeline's "Waits for you")
// is in To answer too, unless a session or a gate of the inbox already carries it.
const ticket = (subject, o = {}) => ({ project: 'core', subject, kind: 'ticket', title: `${subject} title`, work_state: o.state ?? 'pr_waiting',
  delivery: { at: 'pr', holder: o.holder ?? 'you', next: o.next ?? 'merge', pr: 5110, since: iso(o.minAgo ?? 30) }, ...o.extra });
const moves = (subs, sessions = [], runs = [], opts = {}) => inboxOf({ subjects: [...subjects, ...subs], runs, sessions }, { now: NOW, ...opts }).answer.filter((i) => i.kind === 'move');

test('plan 044: a ticket whose move is the owner\'s is to answer, with its next move', T, () => {
  const [m] = moves([ticket('ABC-7')]);
  assert.ok(m, 'the PR to merge reaches Now');
  assert.equal(m.id, 'move:core/ABC-7');
  assert.equal(m.next, 'merge');
  assert.equal(m.row.subject, 'ABC-7');
  assert.equal(m.since, at(30));
  assert.equal(inboxOf({ subjects: [ticket('ABC-7')], runs: [], sessions: [] }, { now: NOW }).counts.answer, 1, 'and it counts');
});

test('plan 044: a ticket another holder has, a done one, an alias, or one a session or gate carries is not counted twice', T, () => {
  assert.deepEqual(moves([ticket('ABC-8', { holder: 'others' })]), []);
  assert.deepEqual(moves([ticket('ABC-9', { state: 'done' })]), []);
  assert.deepEqual(moves([ticket('ABC-10', { extra: { alias_of: 'core/ABC-7' } })]), []);
  assert.deepEqual(moves([{ ...ticket('ABC-11'), delivery: { ...ticket('ABC-11').delivery, at: 'done' } }]), []);
  assert.deepEqual(moves([ticket('ABC-12')], [ses({ id: 'on-it', subject: 'ABC-12', ask: ask('question', 'Merge now?') })]), [], 'its session asks already');
  assert.deepEqual(moves([ticket('ABC-13')], [ses({ id: 'busy-on-it', subject: 'ABC-13', status: 'busy' })]), [], 'its session is at work');
  assert.deepEqual(moves([ticket('plan-013')], [], [gate('core/plan-013/r1')]), [], 'its gate is to answer already');
});

test('plan 044: a ticket move the owner resolved leaves under "Recent only"', T, () => {
  const resolved = new Map([['core/ABC-14', NOW]]);
  assert.deepEqual(moves([ticket('ABC-14')], [], [], { recentHours: 24, resolved }), []);
  assert.equal(moves([ticket('ABC-14')], [], [], { resolved }).length, 1, 'without "Recent only" it stays');
});

test('plan 044: the API names a ticket move', T, () => {
  const j = inboxJson(inboxOf({ subjects: [ticket('ABC-15')], runs: [], sessions: [] }, { now: NOW }));
  assert.deepEqual(j.answer[0], { kind: 'move', id: 'move:core/ABC-15', light: 'move', name: null, project: 'core', subject: 'ABC-15', title: 'ABC-15 title', says: 'merge', since: iso(30) });
});

test('review 2 of plan 044: a session or a gate on an alias of the ticket, or linked to its run, carries its move', T, () => {
  const alias = { project: 'core', subject: 'WIP-ABC-20-login', kind: 'branch', alias_of: 'ABC-20' };
  const onAlias = ses({ id: 's-alias', subject: 'WIP-ABC-20-login', ask: ask('question', 'Merge it?') });
  const box = inboxOf({ subjects: [...subjects, ticket('ABC-20'), alias], runs: [], sessions: [onAlias] }, { now: NOW });
  assert.equal(box.answer.filter((i) => i.kind === 'move').length, 0, 'its session asks already, under the branch');
  assert.equal(box.counts.answer, 1);
  const aliasRun = { ...gate('core/pr-fe-9/r1'), subject: 'pr-fe-9' };
  assert.deepEqual(moves([ticket('ABC-21'), { project: 'core', subject: 'pr-fe-9', alias_of: 'ABC-21' }], [], [aliasRun]), [], 'a gate on its PR folder');
  const linked = ses({ id: 's-linked', subject: 'plan-010', status: 'busy', runs: [{ run: 'core/ABC-22/r1', link: 'confirmed' }] });
  assert.deepEqual(moves([ticket('ABC-22')], [linked]), [], 'a session filed elsewhere but surely on its run');
});

test('review 2 of plan 044: under "Recent only" a ticket quiet for longer leaves, like its sessions', T, () => {
  const quiet = ticket('ABC-23', { extra: { last: iso(48 * 60) } });
  assert.deepEqual(moves([quiet], [], [], { recentHours: 24 }), []);
  assert.equal(moves([ticket('ABC-24', { extra: { last: iso(60) } })], [], [], { recentHours: 24 }).length, 1, 'recent: it stays');
  assert.equal(moves([quiet]).length, 1, 'without "Recent only" it stays');
});

test('review 2 recheck: "Recent only" reads when the task really moved, as the boards do: a PR that changed an hour ago stays', T, () => {
  const prMoved = ticket('ABC-25', { extra: { last: iso(48 * 60), state: { moved: iso(60) } } });
  assert.equal(moves([prMoved], [], [], { recentHours: 24 }).length, 1, 'its PR moved: Pipeline and Work keep it, so Now does');
});

test('plan 044 slice 3: a ticket move that is new since the last snapshot is announced once; the first snapshot announces nothing', T, () => {
  const box = (subs) => inboxOf({ subjects: [...subjects, ...subs], runs: [], sessions: [] }, { now: NOW });
  const before = box([ticket('ABC-7')]);
  assert.deepEqual(newMoves(null, before), [], 'the page just opened: nothing is new');
  const after = box([ticket('ABC-7'), ticket('ABC-8', { next: 'fix_ci' })]);
  assert.deepEqual(newMoves(before, after).map((m) => m.id), ['move:core/ABC-8']);
  assert.deepEqual(newMoves(after, after), [], 'the same moves announce nothing');
  const next = box([ticket('ABC-7', { next: 'address_comments' }), ticket('ABC-8', { next: 'fix_ci' })]);
  assert.deepEqual(newMoves(after, next).map((m) => m.id), ['move:core/ABC-7'], 'a new move on the same ticket is new');
});

test('plan 044 review 3: a move a session carried and let go is not announced again; one that left and came back is', T, () => {
  const carrier = ses({ id: 'rev', subject: 'ABC-7', status: 'idle', ask: ask('report') });
  const box = (sessions, subs = [ticket('ABC-7')]) => inboxOf({ subjects: [...subjects, ...subs], runs: [], sessions }, { now: NOW });
  const open = box([]);
  const carried = box([carrier]);
  assert.deepEqual(carried.answer.filter((i) => i.kind === 'move'), [], 'its session carries it');
  assert.deepEqual(newMoves(carried, box([])), [], 'its session went to sleep: the same move, already in sight');
  assert.deepEqual(newMoves(box([], []), open).map((m) => m.id), ['move:core/ABC-7'], 'a move that was gone and came back is new');
});

test('plan 044 review 4: carried, then gone, then back is announced; carried and released is not', T, () => {
  const carrier = ses({ id: 'rev', subject: 'ABC-7', status: 'idle', ask: ask('report') });
  const box = (sessions, subs = [ticket('ABC-7')]) => inboxOf({ subjects: [...subjects, ...subs], runs: [], sessions }, { now: NOW });
  const carried = box([carrier]);
  const gone = box([], []);
  assert.deepEqual(newMoves(carried, gone), []);
  assert.deepEqual(newMoves(gone, box([])).map((m) => m.id), ['move:core/ABC-7'], 'it left the board and came back: news');
});
