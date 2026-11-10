// Tests for web/js/ui/live.js (the Live tab): the feed kept in the page, the stream as a chat, the session list and the
// default pick. Markup and data only, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feedMerge, groupItems, liveSessions, pickLive, streamOf } from './live.js';

const T = { timeout: 5000 };
const you = (id, text = 'go') => ({ id, kind: 'you', at: '2026-11-10T10:00:00Z', text });
const say = (id, text = 'hi') => ({ id, kind: 'text', at: '2026-11-10T10:00:01Z', text });
const tool = (id, name, summary = 'x') => ({ id, kind: 'tool', at: '2026-11-10T10:00:02Z', tool: `t-${id}`, name, summary });
const res = (id, of, ok = true, text = '') => ({ id, kind: 'result', at: '2026-11-10T10:00:03Z', tool: `t-${of}`, ok, text });

test('tool calls between two texts fold into one group, with their outcome; prose stays apart', T, () => {
  const g = groupItems([you('1'), say('2'), tool('3', 'Bash'), res('4', '3'), tool('5', 'Read'), tool('6', 'Bash'), res('7', '5', false, 'ENOENT'), say('8')]);
  assert.deepEqual(g.map((x) => x.kind), ['you', 'text', 'tools', 'text']);
  const calls = g[2].calls;
  assert.deepEqual(calls.map((c) => [c.name, c.ok]), [['Bash', true], ['Read', false], ['Bash', null]]);
  assert.equal(calls[1].err, 'ENOENT');
  assert.equal(g[2].key, '3');
});

test('the stream: the owner on the right, Claude as markdown, a folded group with counts in order of first use and its errors', T, () => {
  const items = [you('1', 'do <b>it</b>'), say('2', '**Done**'), tool('3', 'Bash', 'npm test'), res('4', '3'), tool('5', 'Read'), res('6', '5', false, 'boom'), tool('7', 'Bash')];
  const m = String(streamOf(items, { open: new Set(), working: true }));
  assert.match(m, /class="lv-you"/);
  assert.match(m, /do &lt;b&gt;it&lt;\/b&gt;/);
  assert.match(m, /<b>Done<\/b>/);
  assert.match(m, /3 tool calls · Bash ×2 · Read ×1/);
  assert.match(m, /1 error/);
  assert.match(m, /lv-tools run/, 'the last group of a working session is running');
  assert.match(m, /aria-expanded="false"/);
  assert.doesNotMatch(m, /lv-tool-list/, 'folded: no rows');
  const open = String(streamOf(items, { open: new Set(['3']), working: false }));
  assert.match(open, /aria-expanded="true"/);
  assert.match(open, /lv-tool-list/);
  assert.match(open, /npm test/);
  assert.match(open, /boom/);
  assert.doesNotMatch(open, /lv-tools run/);
});

test('the feed appends what is new once, keeps at most 200 items and says when it dropped some; a reset starts over', T, () => {
  let f = feedMerge(null, { items: [you('1'), say('2')], next: 10, truncated: false });
  f = feedMerge(f, { items: [say('2'), say('3')], next: 20 });
  assert.deepEqual(f.items.map((i) => i.id), ['1', '2', '3']);
  assert.equal(f.next, 20);
  f = feedMerge(f, { items: Array.from({ length: 250 }, (_, i) => say(`n${i}`)), next: 99 });
  assert.equal(f.items.length, 200);
  assert.equal(f.items.at(-1).id, 'n249');
  assert.equal(f.dropped, true);
  const r = feedMerge(f, { items: [say('z')], next: 5, reset: true, truncated: true });
  assert.deepEqual([r.items.map((i) => i.id), r.dropped], [['z'], true]);
  assert.equal(feedMerge(null, { items: [], next: 0, truncated: true }).dropped, true);
});

test('the list: driven sessions then other live ones, each by start, whatever their state; the open one never drops out', T, () => {
  const jobs = [
    { id: 'b', started: '2026-11-10T10:05:00Z', state: 'idle' },
    { id: 'a', started: '2026-11-10T10:00:00Z', state: 'working' },
    { id: 'old', started: '2026-11-10T08:00:00Z', state: 'ended', ended: '2026-11-10T08:10:00Z' },
  ];
  const sessions = [
    { id: 'v2', live: true, started: '2026-11-10T09:00:00Z' }, { id: 'v1', live: true, started: '2026-11-10T07:00:00Z' },
    { id: 'a', live: true, started: '2026-11-10T10:00:00Z' }, { id: 'gone', live: false },
  ];
  const now = Date.parse('2026-11-10T11:00:00Z');
  const one = liveSessions({ jobs, sessions, now });
  assert.deepEqual(one.driven.map((j) => j.id), ['a', 'b']);
  assert.deepEqual(one.others.map((s) => s.id), ['v1', 'v2']);
  const flipped = liveSessions({ jobs: jobs.map((j) => ({ ...j, state: { idle: 'working', working: 'idle' }[j.state] ?? j.state })), sessions, now });
  assert.deepEqual(flipped.driven.map((j) => j.id), ['a', 'b'], 'a state change never reorders');
  assert.deepEqual(liveSessions({ jobs, sessions, now, keep: 'old' }).driven.map((j) => j.id), ['old', 'a', 'b']);
});

test('the default pick: the last one picked, else a driven one waiting, else the newest working, else the newest live', T, () => {
  const list = { driven: [{ id: 'w1', state: 'working' }, { id: 'i1', state: 'idle' }, { id: 'w2', state: 'working' }], others: [{ id: 'v1' }, { id: 'v2' }] };
  assert.equal(pickLive(list, 'v1'), 'v1');
  assert.equal(pickLive(list, 'nope'), 'i1');
  assert.equal(pickLive({ ...list, driven: list.driven.filter((j) => j.state === 'working') }, null), 'w2');
  assert.equal(pickLive({ driven: [], others: list.others }, null), 'v2');
  assert.equal(pickLive({ driven: [], others: [] }, null), null);
});
