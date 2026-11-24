// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prsOfTask, reviewSignal, reviewRequests, prUrlKnown, PR_URL } from './review.mjs';

const T = { timeout: 5000 };
const pr = (number, o = {}) => ({ repo: 'acme/web', number, title: `PR ${number}`, url: `https://bitbucket.org/acme/web/pull-requests/${number}`, state: 'open', ci: 'green', review: 'review_required', pending: 0, ...o });
const snap = {
  subjects: [
    { project: 'a', subject: 'SHOP-1', remote: { synced: null, prs: [pr(1, { state: 'merged' }), pr(2, { pending: 3 })] } },
    { project: 'b', subject: 'SHOP-1', remote: { synced: null, prs: [pr(99)] } },
  ],
  open_prs: [{ project: 'a', synced: null, prs: [pr(4, { ticket: 'SHOP-2', review: 'changes_requested' })] }],
  reviews: [{ project: 'a', synced: null, prs: [pr(7, { author: 'Ana', ticket: 'SHOP-9', subject: 'pr-web-7', mine: false })] }],
};

test('plan 063 S3: a task\'s PRs from its folder and from the open list, open ones first, in its own project only', T, () => {
  assert.deepEqual(prsOfTask(snap, 'a', 'SHOP-1').map((p) => p.number), [2, 1]);
  assert.deepEqual(prsOfTask(snap, 'a', 'shop-2').map((p) => p.number), [4], 'by its ticket, whatever the case');
  assert.deepEqual(prsOfTask(snap, 'a', 'SHOP-3'), []);
  assert.deepEqual(prsOfTask({}, 'a', 'SHOP-1'), []);
});

test('plan 063 S3: open threads or requested changes ask to resolve; a clean or settled PR does not', T, () => {
  assert.deepEqual(reviewSignal([pr(2, { pending: 3 })]), { pr: pr(2, { pending: 3 }), pending: 3, changes: false, resolve: true });
  assert.equal(reviewSignal([pr(4, { review: 'changes_requested' })]).resolve, true);
  assert.equal(reviewSignal([pr(5)]).resolve, false, 'no thread open');
  assert.equal(reviewSignal([pr(5, { pending: null })]).pending, null, 'not counted is not zero');
  assert.equal(reviewSignal([pr(6, { state: 'merged', pending: 2 })]), null, 'a merged PR asks nothing');
  assert.equal(reviewSignal([]), null);
});

test('plan 063 S3: the review requests of a project; a PR URL is one the snapshot knows', T, () => {
  assert.deepEqual(reviewRequests(snap, 'a').map((p) => p.number), [7]);
  assert.deepEqual(reviewRequests(snap, 'b'), []);
  assert.equal(prUrlKnown(snap, 'https://bitbucket.org/acme/web/pull-requests/7'), true);
  assert.equal(prUrlKnown(snap, 'https://bitbucket.org/acme/web/pull-requests/2'), true);
  assert.equal(prUrlKnown(snap, 'https://bitbucket.org/acme/web/pull-requests/8'), false);
  // Review: a play names a PR of its own project only.
  assert.equal(prUrlKnown(snap, 'https://bitbucket.org/acme/web/pull-requests/2', 'a'), true);
  assert.equal(prUrlKnown(snap, 'https://bitbucket.org/acme/web/pull-requests/2', 'b'), false);
  assert.equal(prUrlKnown(snap, 'https://bitbucket.org/acme/web/pull-requests/7', 'b'), false);
  assert.equal(prUrlKnown(snap, 'https://bitbucket.org/acme/web/pull-requests/99', 'b'), true);
  assert.ok(PR_URL.test('https://github.com/acme/web/pull/12') && PR_URL.test('https://bitbucket.org/acme/web/pull-requests/12'));
  assert.ok(!PR_URL.test('https://bitbucket.org/acme/web/pull-requests/12; rm -rf') && !PR_URL.test('http://evil/x'));
});
