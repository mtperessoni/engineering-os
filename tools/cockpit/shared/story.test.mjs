// A ticket's story in chapters (plan 030): each outcome note closes a chapter; the work goes under the note it led to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storyChapters } from './story.mjs';

const T = { timeout: 5000 };
const note = (ts, session = null, title = ts) => ({ ts, session, title });
const ses = (id, ts, end = ts) => ({ id, ts, end, session: id });
const ids = (list) => list.map((e) => e.id);

test('work goes under the first note at or after it; what came after the last note is "since"; newest first', T, () => {
  const { chapters, since } = storyChapters(
    [note('2026-01-02T00:00:00Z'), note('2026-01-04T00:00:00Z')],
    [ses('a', '2026-01-01T00:00:00Z'), ses('b', '2026-01-03T00:00:00Z'), ses('c', '2026-01-03T12:00:00Z'), ses('d', '2026-01-05T00:00:00Z')],
  );
  assert.deepEqual(chapters.map((c) => c.note.ts), ['2026-01-04T00:00:00Z', '2026-01-02T00:00:00Z']);
  assert.deepEqual(ids(chapters[0].entries), ['c', 'b']);
  assert.deepEqual(ids(chapters[1].entries), ['a']);
  assert.deepEqual(ids(since), ['d']);
});

test('a session that stopped right after its last note stays with that note', T, () => {
  const { chapters, since } = storyChapters(
    [note('2026-01-02T00:00:00Z', 'a'), note('2026-01-03T00:00:00Z', 'a'), note('2026-01-04T00:00:00Z', 'b')],
    [ses('a', '2026-01-01T00:00:00Z', '2026-01-03T00:10:00Z')],
  );
  assert.deepEqual(since, []);
  assert.deepEqual(ids(chapters.find((c) => c.note.ts === '2026-01-03T00:00:00Z').entries), ['a']);
  assert.deepEqual(ids(chapters.find((c) => c.note.ts === '2026-01-04T00:00:00Z').entries), []);
});

test('a session that kept working after its last note moves on: to the next note, else to "since"', T, () => {
  const notes = [note('2026-01-03T00:00:00Z', 'a'), note('2026-01-04T00:00:00Z', 'b')];
  const between = storyChapters(notes, [ses('a', '2026-01-01T00:00:00Z', '2026-01-03T12:00:00Z')]);
  assert.deepEqual(ids(between.chapters.find((c) => c.note.ts === '2026-01-04T00:00:00Z').entries), ['a']);
  const after = storyChapters(notes, [ses('a', '2026-01-01T00:00:00Z', '2026-01-09T00:00:00Z')]);
  assert.deepEqual(ids(after.since), ['a'], 'a reopened task shows the work that reopened it');
  assert.deepEqual(after.chapters.flatMap((c) => c.entries), []);
  assert.deepEqual(ids(storyChapters(notes, [ses('a', '2026-01-01T00:00:00Z', '2026-01-03T00:40:00Z')], 60).chapters.find((c) => c.note.ts === '2026-01-03T00:00:00Z').entries), ['a'], 'the grace comes from the limits');
});

test('an entry without an end is placed by its start; no notes keeps all the work in "since"', T, () => {
  const run = { id: 'r', ts: '2026-01-01T00:00:00Z' };
  assert.deepEqual(ids(storyChapters([note('2026-01-02T00:00:00Z')], [run]).chapters[0].entries), ['r']);
  const none = storyChapters([], [run]);
  assert.deepEqual(none.chapters, []);
  assert.deepEqual(ids(none.since), ['r']);
  assert.deepEqual(storyChapters(undefined, undefined), { chapters: [], since: [] });
});

test('review 1: a run still active counts from its last update, so it never hides under an old note', T, () => {
  const { chapters, since } = storyChapters([note('2026-01-02T00:00:00Z')], [{ id: 'active', ts: '2026-01-01T00:00:00Z', end: '2026-01-05T00:00:00Z' }]);
  assert.deepEqual(chapters[0].entries, []);
  assert.deepEqual(ids(since), ['active']);
});

test('the same note twice (a ticket and its alias) is one chapter', T, () => {
  const { chapters } = storyChapters([note('2026-01-02T00:00:00Z', 'a', 'x'), note('2026-01-02T00:00:00Z', 'a', 'x')], []);
  assert.equal(chapters.length, 1);
});
