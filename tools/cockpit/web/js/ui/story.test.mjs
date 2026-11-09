// The story card of the ticket page (plan 030): notes as chapters, what they left and the work folded under them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { storyCard } from './story.js';

const T = { timeout: 5000 };
const s = (v) => String(v);
const ses = (id, started, more = {}) => ({ id, name: id, project: 'a', subject: 'T-1', live: false, status: 'ended', started, last: started, active_min: 5, runs: [], story: { headline: `did ${id}`, body: `body of ${id}`, from: 'commit' }, ...more });
const note = (ts, title, result, more = {}) => ({ ts, title, result, did: `did: ${title}`, ...more });

function setup(row, sessions = [], runs = []) {
  Object.assign(S, { snap: { limits: { dormantHours: 12 }, subjects: [row], sessions, runs }, show: new Set(), page: {}, details: false });
}
const row = (notes) => ({ project: 'a', subject: 'T-1', notes, runs: [], milestones: { events: [] }, aliases: [] });

test('notes are chapters, newest first, with Left and Went wrong labelled apart; the work folds under its note', T, () => {
  const r = row([note('2026-01-02T00:00:00Z', 'First test', 'partial', { left: 'the proofs', wrong: 'the stack was down' }), note('2026-01-04T00:00:00Z', 'Second test', 'ok')]);
  setup(r, [ses('s1', '2026-01-01T00:00:00Z'), ses('s2', '2026-01-03T00:00:00Z')]);
  const out = s(storyCard(r));
  assert.match(out, /<h2>The story<\/h2>/);
  assert.ok(out.indexOf('Second test') < out.indexOf('did: First test'), 'newest first');
  assert.match(out, /Show what was left, what went wrong/);
  assert.doesNotMatch(out, /the proofs/, 'what it left is one click away');
  S.show.add('ch-2026-01-02T00:00:00Z:more');
  const more = s(storyCard(r));
  assert.match(more, /<b>Left<\/b> the proofs/);
  assert.match(more, /<b>Went wrong<\/b> the stack was down/);
  assert.match(out, /Show 1 session/);
  assert.doesNotMatch(out, /did s1/, 'folded by default');
  S.show.add('ch-2026-01-02T00:00:00Z');
  assert.match(s(storyCard(r)), /did s1/, 'opens alone');
  assert.doesNotMatch(s(storyCard(r)), /did s2/);
});

test('a session whose story is its note does not repeat the note inside the chapter', T, () => {
  const n = note('2026-01-04T00:00:00Z', 'The fix', 'ok', { session: 's1' });
  const r = row([n]);
  setup(r, [ses('s1', '2026-01-03T00:00:00Z', { story: { headline: 'The fix', body: n.did, from: 'note' } })]);
  S.show.add('ch-2026-01-04T00:00:00Z');
  const out = s(storyCard(r));
  assert.equal((out.match(/did: The fix/g) ?? []).length, 1, 'what it did appears once');
  assert.match(out, /href="#\/s\/s1"/, 'the session is still there');
});

test('a session that moved past its note does not tell that note again in the later fold', T, () => {
  const n = note('2026-01-04T00:00:00Z', 'The fix', 'ok', { session: 's1' });
  const r = row([n]);
  setup(r, [ses('s1', '2026-01-03T00:00:00Z', { last: '2026-01-09T00:00:00Z', story: { headline: 'The fix', body: n.did, from: 'note' } })]);
  S.show.add('ch-now');
  const out = s(storyCard(r));
  assert.match(out, /Since the last note/);
  assert.match(out, /href="#\/s\/s1"/);
  assert.equal((out.match(/did: The fix/g) ?? []).length, 1, 'what it did appears once');
});

test('two notes at the same moment are two chapters, each with its own fold', T, () => {
  const at = '2026-01-04T00:00:00Z';
  const r = row([note(at, 'One', 'ok', { left: 'a' }), note(at, 'Two', 'fail', { left: 'b' })]);
  setup(r);
  const out = s(storyCard(r));
  assert.equal((out.match(new RegExp(`id="ch-${at}"`, 'g')) ?? []).length, 1);
  assert.equal((out.match(new RegExp(`id="ch-${at}-1"`, 'g')) ?? []).length, 1);
  assert.match(out, new RegExp(`data-show="ch-${at}-1:more"`));
});

test('the story opens on its chapters: nothing above them, the time axis one click away', T, () => {
  const r = row([note('2026-01-02T00:00:00Z', 'One', 'fail')]);
  setup(r);
  const out = s(storyCard(r, { top: 'THE AXIS' }));
  assert.doesNotMatch(out, /class="strip"/);
  assert.doesNotMatch(out, /THE AXIS/);
  assert.match(out, /Show all of it on a time axis/);
  assert.ok(out.indexOf('class="tl story"') < out.indexOf('story-axis'), 'under the chapters');
  S.show.add('story-axis');
  assert.match(s(storyCard(r, { top: 'THE AXIS' })), /THE AXIS/);
});

test('a chapter with nothing behind it has no fold to open', T, () => {
  const r = row([note('2026-01-02T00:00:00Z', 'One', 'ok')]);
  setup(r);
  assert.doesNotMatch(s(storyCard(r)), /class="ch-fold"/);
});

test('work after the last note gets its own fold', T, () => {
  const r = row([note('2026-01-02T00:00:00Z', 'One', 'ok')]);
  setup(r, [ses('s1', '2026-01-05T00:00:00Z')]);
  const out = s(storyCard(r));
  assert.match(out, /Since the last note/);
  assert.match(out, /id="ch-now"/);
  assert.doesNotMatch(out, /did s1/);
});

test('a ticket with no note shows its timeline open, with no empty chapter', T, () => {
  const r = row([]);
  setup(r, [ses('s1', '2026-01-05T00:00:00Z')]);
  const out = s(storyCard(r));
  assert.match(out, /did s1/);
  assert.doesNotMatch(out, /Since the last note/);
});

test('store text cannot become markup', T, () => {
  const evil = '<img src=x onerror=alert(1)>';
  const r = row([note('2026-01-02T00:00:00Z', evil, 'ok', { left: evil, wrong: evil, lesson: evil })]);
  setup(r);
  S.show.add('ch-2026-01-02T00:00:00Z:more');
  assert.doesNotMatch(s(storyCard(r)), /<img/);
});
