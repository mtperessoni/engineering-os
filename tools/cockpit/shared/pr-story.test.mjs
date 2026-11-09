// All that happened on one pull request, from the code host and from our own records, on one time line. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prStory } from './pr-story.mjs';

const T = { timeout: 5000 };
const pr = (o = {}) => ({ number: 7, repo: 'acme/fe', branch: 'feat/x', state: 'open', ci: 'green', review: 'none', created: '2026-01-02T00:00:00Z', updated: '2026-01-03T00:00:00Z', merged: null, closed: null, ...o });
const kinds = (s) => s.events.map((e) => e.kind);

test('it opens when the host says, and merges or closes the same way', T, () => {
  assert.deepEqual(kinds(prStory({ pr: pr() })), ['opened']);
  assert.deepEqual(kinds(prStory({ pr: pr({ state: 'merged', merged: '2026-01-05T00:00:00Z' }) })), ['opened', 'merged']);
  assert.deepEqual(kinds(prStory({ pr: pr({ state: 'closed', closed: '2026-01-05T00:00:00Z' }) })), ['opened', 'closed']);
});

test('the host\'s events come in time order with who did them', T, () => {
  const s = prStory({ pr: pr({ events: [
    { kind: 'changes_requested', at: '2026-01-04T00:00:00Z', by: 'Ana' },
    { kind: 'approved', at: '2026-01-05T00:00:00Z', by: 'Bo' },
    { kind: 'push', at: '2026-01-03T00:00:00Z', by: 'Me', sha: 'abc' },
  ] }) });
  assert.deepEqual(kinds(s), ['opened', 'push', 'changes_requested', 'approved']);
  assert.deepEqual(s.events.find((e) => e.kind === 'approved'), { t: Date.parse('2026-01-05T00:00:00Z'), lane: 'host', kind: 'approved', tone: 'ok', text: 'Approved', by: 'Bo' });
  assert.equal(s.events.find((e) => e.kind === 'changes_requested').tone, 'bad');
});

test('comments in a row by one person on one day fold into one, with their count', T, () => {
  const s = prStory({ pr: pr({ events: [
    { kind: 'comment', at: '2026-01-03T08:00:00Z', by: 'Ana' }, { kind: 'comment', at: '2026-01-03T09:00:00Z', by: 'Ana' }, { kind: 'comment', at: '2026-01-03T10:00:00Z', by: 'Bo' },
    { kind: 'comment', at: '2026-01-04T10:00:00Z', by: 'Bo' },
  ] }) });
  const comments = s.events.filter((e) => e.kind === 'comment');
  assert.deepEqual(comments.map((c) => [c.by, c.count ?? 1, c.text]), [['Ana', 2, '2 comments'], ['Bo', 1, 'Comment'], ['Bo', 1, 'Comment']]);
  assert.equal(s.counts.comments, 4);
});

test('commits count only from its branch, from sessions of the ticket, once each', T, () => {
  const sessions = [
    { id: 's1', commits: [{ sha: 'aaa', branch: 'feat/x', ts: '2026-01-03T00:00:00Z', subject: 'One' }, { sha: 'bbb', branch: 'other', ts: '2026-01-03T01:00:00Z' }] },
    { id: 's2', commits: [{ sha: 'aaa', branch: 'feat/x', ts: '2026-01-03T00:00:00Z', subject: 'One' }, { sha: 'ccc', branch: 'feat/x', ts: '2026-01-01T00:00:00Z' }] },
  ];
  const s = prStory({ pr: pr(), sessions });
  const commits = s.events.filter((e) => e.kind === 'commit');
  assert.deepEqual(commits.map((c) => c.sha), ['ccc', 'aaa']);
  assert.equal(commits[1].text, 'One');
  assert.equal(commits[0].text, 'Commit ccc');
  assert.equal(commits[1].session, 's1');
  assert.equal(s.counts.commits, 2);
  assert.equal(s.events[0].kind, 'commit', 'a commit before the PR opened comes first');
});

test('a run on its branch or named for it shows with its span and result; a run of another PR does not', T, () => {
  const onBranch = { id: 'a', playbook: 'ticket-tester', run: 'r1', subject: 'T-1', status: 'done', verdict: 'FAIL', started: '2026-01-03T00:00:00Z', updated: '2026-01-03T02:00:00Z', repos: [{ branch: 'feat/x' }] };
  const named = { id: 'b', playbook: 'pr-feedback', run: 'r1', subject: 'pr-fe-7', status: 'active', started: '2026-01-04T00:00:00Z', updated: '2026-01-04T02:00:00Z', repos: [] };
  const other = { id: 'c', playbook: 'pr-feedback', run: 'r1', subject: 'pr-bff-8', status: 'done', started: '2026-01-04T00:00:00Z', updated: '2026-01-04T02:00:00Z', repos: [] };
  const s = prStory({ pr: pr(), runs: [onBranch, named, other], sharedRuns: false });
  const runs = s.events.filter((e) => e.kind === 'run');
  assert.deepEqual(runs.map((r) => r.run), ['a', 'b']);
  assert.equal(runs[0].tone, 'bad');
  assert.equal(runs[0].to, Date.parse('2026-01-03T02:00:00Z'));
  assert.equal(runs[1].tone, 'busy');
  assert.equal(s.counts.runs, 2);
});

test('with one PR on the task, a run that names no branch still belongs to it', T, () => {
  const plain = { id: 'a', playbook: 'bug-resolution', subject: 'T-1', status: 'done', started: '2026-01-03T00:00:00Z', updated: '2026-01-03T02:00:00Z', repos: [] };
  assert.equal(prStory({ pr: pr(), runs: [plain], sharedRuns: true }).counts.runs, 1);
  assert.equal(prStory({ pr: pr(), runs: [plain], sharedRuns: false }).counts.runs, 0);
});

test('review rounds of its runs, by what they found', T, () => {
  const r = { id: 'a', subject: 'pr-fe-7', status: 'done', started: '2026-01-03T00:00:00Z', updated: '2026-01-03T02:00:00Z', repos: [], reviews: [{ round: 1, critical: 1, high: 1, ts: '2026-01-03T01:00:00Z' }, { round: 2, critical: 0, high: 0, ts: '2026-01-03T01:30:00Z' }] };
  const rounds = prStory({ pr: pr(), runs: [r] }).events.filter((e) => e.kind === 'review');
  assert.deepEqual(rounds.map((x) => [x.tone, x.text]), [['bad', 'Review round 1: 1 critical, 1 high'], ['ok', 'Review round 2: clean']]);
});

test('what a run did on the PR shows; its commits are not told twice', T, () => {
  const r = { id: 'a', subject: 'pr-fe-7', status: 'done', started: '2026-01-03T00:00:00Z', updated: '2026-01-03T02:00:00Z', repos: [], side_effects: [{ action: 'commit', target: 'fe@x#F3', ts: '2026-01-03T00:30:00Z' }, { action: 'push', target: 'fe@x', ts: '2026-01-03T00:40:00Z' }, { action: 'pr-comment', target: 'PR 7', ts: '2026-01-03T00:50:00Z' }] };
  const did = prStory({ pr: pr(), runs: [r] }).events.filter((e) => e.kind === 'action');
  assert.deepEqual(did.map((x) => x.text), ['push fe@x', 'pr-comment PR 7']);
});

test('notes since it opened show by their result; older notes are the ticket\'s, not the PR\'s', T, () => {
  const notes = [{ ts: '2026-01-01T00:00:00Z', result: 'ok', title: 'Before' }, { ts: '2026-01-03T00:00:00Z', result: 'partial', title: 'After', session: 's1' }];
  const s = prStory({ pr: pr(), notes, sharedRuns: true });
  const listed = s.events.filter((e) => e.kind === 'note');
  assert.deepEqual(listed.map((n) => [n.text, n.tone]), [['After', 'warn']]);
});

test('a note after it merged is not its story, and with two PRs a note shows only on the one it names', T, () => {
  const note = (title, did) => ({ ts: '2026-01-03T00:00:00Z', result: 'ok', title, did });
  const texts = (s) => s.events.filter((e) => e.kind === 'note').map((n) => n.text);
  assert.deepEqual(texts(prStory({ pr: pr({ state: 'merged', merged: '2026-01-02T12:00:00Z' }), notes: [note('Later')], sharedRuns: true })), []);
  const notes = [note('Plain'), note('Answered', 'replied on PR #7'), note('Other', 'replied on PR #70')];
  assert.deepEqual(texts(prStory({ pr: pr(), notes, sharedRuns: false })), ['Answered']);
});

test('a commit the host lists is a commit, not a push; ours tells it once, with its subject', T, () => {
  const s = prStory({ pr: pr({ events: [{ kind: 'commit', at: '2026-01-03T00:00:00Z', by: 'Me', sha: 'aaaaaaaaa' }, { kind: 'commit', at: '2026-01-03T01:00:00Z', by: 'Me', sha: 'bbbbbbbbb' }] }), sessions: [{ id: 's', commits: [{ sha: 'aaaaaaa', branch: 'feat/x', ts: '2026-01-03T00:00:00Z', subject: 'One' }] }] });
  const commits = s.events.filter((e) => e.kind === 'commit');
  assert.deepEqual(commits.map((c) => [c.lane, c.text]), [['code', 'One'], ['code', 'Commit bbbbbbb']]);
  assert.equal(s.counts.commits, 2);
  assert.equal(s.counts.pushes, 0);
});

test('commits a session recorded with no sha are each kept, and none reads "null"', T, () => {
  const s = prStory({ pr: pr(), sessions: [{ id: 's', commits: [{ sha: null, branch: 'feat/x', ts: '2026-01-03T00:00:00Z' }, { sha: null, branch: 'feat/x', ts: '2026-01-03T01:00:00Z', subject: 'Two' }] }] });
  assert.deepEqual(s.events.filter((e) => e.kind === 'commit').map((c) => c.text), ['Commit', 'Two']);
});

test('a run nobody works on any more reads as stalled in the story too', T, () => {
  const r = { id: 'a', subject: 'pr-fe-7', status: 'active', started: '2026-01-03T00:00:00Z', updated: '2026-01-03T02:00:00Z', repos: [] };
  assert.equal(prStory({ pr: pr(), runs: [r], staleRuns: new Set(['a']) }).events.find((e) => e.kind === 'run').tone, 'warn');
});

test('with no host history it says so, and the current review stands with no date', T, () => {
  const s = prStory({ pr: pr({ review: 'changes_requested' }) });
  assert.equal(s.hostHistory, false);
  assert.deepEqual(s.now, { ci: 'green', review: 'changes_requested' });
  assert.equal(prStory({ pr: pr({ events: [] }) }).hostHistory, true, 'an empty list is a read that found nothing');
});

test('an entry with no usable time is left out, never drawn at zero', T, () => {
  const s = prStory({ pr: pr({ events: [{ kind: 'approved', at: null, by: 'Ana' }] }), sessions: [{ id: 's', commits: [{ sha: 'a', branch: 'feat/x', ts: null }] }], notes: [{ ts: null, title: 'x' }] });
  assert.deepEqual(kinds(s), ['opened']);
});

test('an unknown host event kind is left out', T, () => {
  assert.deepEqual(kinds(prStory({ pr: pr({ events: [{ kind: 'constructor', at: '2026-01-03T00:00:00Z' }] }) })), ['opened']);
});
