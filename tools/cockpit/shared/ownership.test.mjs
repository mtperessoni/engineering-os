// Tests for shared/ownership.mjs (plan 043 slice 3). Pure: no Vault, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MINE, citedIndex, ownerKey, ownerOptions, ownerPasses, ownershipOf, reviewedIn } from './ownership.mjs';

const T = { timeout: 5000 };
const jira = { project: 'a', source: 'jira', cited: [
  { id: 'SHOP-30', assignee: 'other', owner: 'Ana Souza' },
  { id: 'SHOP-32', assignee: 'me', owner: null },
  { id: 'SHOP-33', assignee: 'none', owner: null },
] };
const cited = citedIndex([jira, { project: 'b', source: 'plans', tasks: [] }]);
const row = (o) => ({ project: 'a', subject: 'X', kind: 'ticket', remote: null, reviewed: false, owner_mark: null, commits: 0, ...o });
const pr = (o) => ({ repo: 'acme/app', number: 40, author: 'Ana Souza', mine: false, role: 'reviewer', ...o });
const of = (o) => { const x = ownershipOf({ cited, ...o }); return [x.who, x.name, x.role, x.from]; };

test('a task on the owner\'s own tracker list is yours; a plan\'s task is Local', T, () => {
  assert.deepEqual(of({ task: { id: 'SHOP-12' }, source: 'jira', row: null }), ['you', null, 'owner', 'tracker']);
  assert.deepEqual(of({ task: { id: 'plan-043' }, source: 'plans', row: row({ kind: 'plan', subject: 'plan-043' }) }), ['local', null, 'owner', 'none']);
});

test('a ticket off the list says whose it is from its tracker, wherever the session was filed', T, () => {
  assert.deepEqual(of({ row: row({ subject: 'SHOP-30', project: 'core' }) }), ['other', 'Ana Souza', 'support', 'tracker']);
  assert.deepEqual(of({ row: row({ subject: 'SHOP-30', reviewed: true }) }), ['other', 'Ana Souza', 'reviewer', 'tracker']);
  assert.deepEqual(of({ row: row({ subject: 'SHOP-30', remote: { prs: [pr({ role: 'committer' })] }, reviewed: true }) }), ['other', 'Ana Souza', 'support', 'tracker'], 'a commit on it is support');
  assert.deepEqual(of({ row: row({ subject: 'shop-32' }) }), ['you', null, 'owner', 'tracker'], 'yours in Done stays yours');
  const none = ownershipOf({ cited, row: row({ subject: 'SHOP-33' }) });
  assert.deepEqual([none.who, none.source], ['unassigned', 'jira']);
});

test('a PR folder says whose from the code host; a PR of yours is yours', T, () => {
  const r = row({ kind: 'pr', subject: 'pr-app-40', remote: { prs: [pr()] } });
  assert.deepEqual(of({ row: r }), ['other', 'Ana Souza', 'reviewer', 'host']);
  assert.deepEqual(of({ row: { ...r, remote: { prs: [pr({ role: null })] } } }), ['other', 'Ana Souza', 'reviewer', 'host'], 'a PR folder of someone else\'s is a review by default');
  assert.deepEqual(of({ row: { ...r, commits: 2, remote: { prs: [pr({ role: null })] } } }), ['other', 'Ana Souza', 'support', 'host'], 'your commits make it support');
  assert.deepEqual(of({ row: { ...r, remote: { prs: [pr({ mine: true, role: 'author' })] } } }), ['you', null, 'owner', 'host']);
});

test('any row the tracker did not answer takes its PRs\' answer before the session signals', T, () => {
  const adhoc = (prs, o = {}) => row({ kind: 'adhoc', subject: 'adhoc-a-1', remote: { prs }, ...o });
  assert.deepEqual(of({ row: adhoc([pr({ mine: false, role: null }), pr({ number: 41, mine: true, role: 'author' })], { reviewed: true }) }), ['you', null, 'owner', 'host'], 'one PR of yours makes it yours');
  assert.deepEqual(of({ row: adhoc([pr({ role: null })], { reviewed: true }) }), ['other', 'Ana Souza', 'reviewer', 'host'], 'the author, not an unnamed review');
  assert.deepEqual(of({ row: adhoc([pr({ role: null })]) }), ['other', 'Ana Souza', 'support', 'host'], 'a non-PR row of someone else\'s defaults to support');
  assert.deepEqual(of({ row: row({ subject: 'NOPE-2', remote: { prs: [pr({ mine: null })] }, reviewed: true }) }), ['other', null, 'reviewer', 'session'], 'a host that could not tell falls to the session');
});

test('with no source, the session tells: a review skill is someone else\'s work; otherwise Local', T, () => {
  assert.deepEqual(of({ row: row({ kind: 'pr', subject: 'pr-app-41', reviewed: true }) }), ['other', null, 'reviewer', 'session']);
  assert.deepEqual(of({ row: row({ kind: 'adhoc', subject: 'adhoc-a-2026-11-11' }) }), ['local', null, 'owner', 'none']);
  assert.deepEqual(of({ row: row({ subject: 'NOPE-1' }) }), ['local', null, 'owner', 'none'], 'a key no tracker answered');
});

test('your mark wins over every source', T, () => {
  const r = row({ subject: 'SHOP-30', owner_mark: { who: 'you', role: 'owner' } });
  assert.deepEqual(of({ row: r }), ['you', null, 'owner', 'mark']);
  assert.deepEqual(of({ row: row({ subject: 'SHOP-32', owner_mark: { who: 'other', role: 'support', name: 'Bea' } }) }), ['other', 'Bea', 'support', 'mark']);
  assert.deepEqual(of({ row: row({ subject: 'SHOP-30', owner_mark: { who: 'other', role: 'reviewer' } }) }), ['other', 'Ana Souza', 'reviewer', 'mark'], 'a mark with no name keeps the source\'s');
});

test('options: You, Local, each person by name once (case aside), Someone else, Unassigned; with counts', T, () => {
  const list = [
    { who: 'you' }, { who: 'local' }, { who: 'local' }, { who: 'other', name: 'Ana Souza' }, { who: 'other', name: 'ana souza' },
    { who: 'other', name: null }, { who: 'unassigned' },
  ];
  assert.deepEqual(ownerOptions(list).map((o) => [o.key, o.label, o.count]), [
    ['you', 'You', 1], ['local', 'Local', 2], ['other:ana souza', 'Ana Souza', 2], ['other:', 'Someone else', 1], ['unassigned', 'Unassigned in source', 1],
  ]);
  assert.equal(ownerKey({ who: 'other', name: '  ANA souza ' }), 'other:ana souza');
});

test('passes: nothing picked keeps all; Mine is You and Local; people and roles combine', T, () => {
  const you = { who: 'you', role: 'owner' };
  const ana = { who: 'other', name: 'Ana Souza', role: 'reviewer' };
  const bea = { who: 'other', name: 'Bea', role: 'support' };
  assert.ok(ownerPasses(ana, {}));
  assert.deepEqual(MINE, ['you', 'local']);
  assert.ok(ownerPasses(you, { who: MINE }) && ownerPasses({ who: 'local', role: 'owner' }, { who: MINE }) && !ownerPasses(ana, { who: MINE }));
  assert.ok(ownerPasses(ana, { who: ['other:ana souza'] }) && !ownerPasses(bea, { who: ['other:ana souza'] }));
  assert.ok(ownerPasses(ana, { role: ['reviewer'] }) && !ownerPasses(bea, { role: ['reviewer'] }));
  assert.ok(!ownerPasses(ana, { who: ['other:ana souza'], role: ['support'] }), 'both must hold');
});

test('reviewedIn: a review skill or the pr-review playbook in the task\'s sessions or runs', T, () => {
  assert.equal(reviewedIn({ sessions: [{ skills: [{ name: 'review-pr' }] }], runs: [] }), true);
  assert.equal(reviewedIn({ sessions: [{ skills: [{ name: 'code-review' }] }] }), true);
  assert.equal(reviewedIn({ sessions: [], runs: [{ playbook: 'pr-review' }] }), true);
  assert.equal(reviewedIn({ sessions: [{ skills: [{ name: 'pr-feedback' }, { name: 'feature-development' }] }], runs: [{ playbook: 'pr-feedback' }] }), false, 'answering a review of yours is not a review');
  assert.equal(reviewedIn({}), false);
});
