// Tests for web/js/ui/stage.js (plan 015 slice 2b): a task's stage, holder, next move, PRs and close command as markup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taskStage } from '../../../shared/stages.mjs';
import { stageStepper, holderPill, nextLine, prList, backflowLine, closeCommand, ticketMenu, prCard } from './stage.js';

const T = { timeout: 5000 };
const EVIL = '<img src=x onerror=alert(1)>';
const pr = (o = {}) => ({
  repo: 'acme/shop', number: 7, title: 'Fix login', url: 'https://github.com/acme/shop/pull/7', state: 'open', ci: 'green',
  review: 'review_required', branch: 'b', created: '2026-11-01T10:00:00Z', updated: '2026-11-02T10:00:00Z', merged: null, closed: null, ...o,
});
const open = { value: 'open', confidence: 'probable', closed: false, since: null };
const st = (o = {}) => taskStage({ outcome: open, milestones: [{ key: 'started', ts: '2026-10-30T09:00:00Z' }], prs: [], lights: [], ...o });
const s = (m) => String(m);

test('stepper: four steps, the current one marked, its PR state named; mini is a row of dots', T, () => {
  const out = s(stageStepper(st({ prs: [pr({ ci: 'red' })] })));
  for (const w of ['Doing', 'PR', 'Merged', 'Closed']) assert.ok(out.includes(w), w);
  assert.match(out, /class="stg-step done"[^]*class="stg-step current"[^]*class="stg-step todo"/);
  assert.ok(out.includes('CI red'), 'the PR step names its CI');
  assert.ok(out.includes('aria-current="step"'));
  const mini = s(stageStepper(st(), { mini: true }));
  assert.ok(mini.includes('stg-mini') && !mini.includes('Merged<'), 'mini shows no labels');
  assert.equal(s(stageStepper(null)), '');
});

test('holder and next move in words; the PR number filled in; probable says so', T, () => {
  assert.match(s(holderPill(st({ prs: [pr({ ci: 'red' })] }))), /your move/);
  assert.match(s(holderPill(st())), /nobody is on it/);
  assert.equal(s(holderPill(st({ outcome: { value: 'done', confidence: 'confirmed', closed: true, since: '2026-11-06T00:00:00Z' } }))), '');
  assert.match(s(nextLine(st({ prs: [pr({ ci: 'red', number: 42 })] }))), /CI is red on PR #42/);
  const probable = s(nextLine(st({ prOpened: '2026-11-03T00:00:00Z' })));
  assert.ok(probable.includes('probable'), 'a stage only sessions suggest is marked probable');
  assert.ok(!probable.includes('#{pr}') && !probable.includes('#undefined'), 'no PR number to fill: the sentence still reads');
});

test('PR list: newest first, title escaped, state, CI and review as pills; only http(s) links', T, () => {
  const out = s(prList([pr({ number: 1, created: '2026-10-01T00:00:00Z', state: 'merged' }), pr({ number: 2, title: EVIL })]));
  assert.ok(out.indexOf('#2') < out.indexOf('#1'), 'newest first');
  assert.ok(!out.includes('<img'), 'title escaped');
  assert.ok(out.includes('&lt;img'));
  assert.ok(out.includes('href="https://github.com/acme/shop/pull/7"'));
  for (const w of ['merged', 'CI green', 'review needed']) assert.ok(out.includes(w), w);
  assert.ok(!s(prList([pr({ state: 'merged', review: 'review_required' })])).includes('review needed'), 'a merged PR shows no review state');
  const bad = s(prList([pr({ url: 'javascript:alert(1)' })]));
  assert.ok(!bad.includes('javascript:'), 'a non-http link is not rendered');
  assert.match(s(prList([])), /No pull request/);
});

test('backflows: a count with its reasons, nothing when none', T, () => {
  assert.equal(s(backflowLine(st())), '');
  const out = s(backflowLine(st({ prs: [pr({ state: 'closed', number: 3 }), pr({ number: 4, review: 'changes_requested' })] })));
  assert.match(out, /2 moves back/);
  assert.ok(out.includes('a PR was closed without merge') && out.includes('changes were requested on a PR'));
});

test('plan 030: the PR card holds the PRs with their sync time and the moves back; the next move lives in the move panel', T, () => {
  const row = { project: 'b', subject: 'WIP-x', remote: { synced: '2026-11-07T10:00:00Z', prs: [pr({ ci: 'red' })] }, stage: st({ prs: [pr({ ci: 'red' })] }) };
  const out = s(prCard(row));
  assert.match(out, /<h2>Pull request<\/h2>/);
  assert.ok(out.includes('pr-list'));
  assert.match(out, /synced/);
  assert.doesNotMatch(out, /your move|class="stg"/, 'not repeated here');
  assert.match(s(prCard({ ...row, remote: null, stage: st() })), /No pull request facts/);
  assert.equal(s(prCard({ project: 'b', subject: 'x' })), '', 'a row without a stage renders nothing');
});

test('plan 030: the thin stepper keeps the stages and the current PR state, marked for its own look', T, () => {
  const out = s(stageStepper(st({ prs: [pr({ review: 'changes_requested' })] }), { thin: true }));
  assert.match(out, /class="stg thin"/);
  assert.match(out, /aria-current="step"/);
  assert.match(out, /changes requested/);
});

test('close command: the run log note for this task, the same in PowerShell and bash; the button carries it', T, () => {
  assert.equal(closeCommand({ project: 'b', subject: 'WIP-feat-x' }),
    'node tools/run-log/log.mjs note --project "b" --subject "WIP-feat-x" --result ok --title "…"');
  // Only the run log's own folder characters reach the shell: a quote, $ or ` cannot end or expand the argument.
  assert.equal(closeCommand({ project: 'o"k$(x)`y`', subject: "s'; rm -rf /" }), 'node tools/run-log/log.mjs note --project "o-k-x-y-" --subject "s-rm--rf-" --result ok --title "…"');
  const open = { project: 'b', subject: EVIL, stage: { stage: 'pr' } };
  const menu = s(ticketMenu(open));
  assert.match(menu, /<wa-dropdown /);
  assert.match(menu, /aria-label="More actions"/, 'its trigger has a name');
  assert.ok(menu.includes('data-menu-copy="node tools/run-log/log.mjs'), 'the menu carries it');
  assert.ok(!menu.includes('<img'), 'escaped in the attribute');
  assert.doesNotMatch(s(ticketMenu({ ...open, stage: { stage: 'closed' } })), /Close: copy/, 'a closed task has nothing to close');
  assert.equal((menu.match(/<wa-dropdown-item /g) ?? []).length, (menu.match(/<wa-dropdown-item [^>]*tabindex="0"/g) ?? []).length, 'if the kit never loads, each item is still reached by keyboard');
});
