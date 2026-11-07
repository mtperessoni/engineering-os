// Tests for tools/cockpit/shared/: the pure helpers the server and the page both import. Offline, no files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ms, dayOf, minutesBetween, lastDays } from './time.mjs';
import { tok, dur, plural, pct, cut } from './format.mjs';
import { table, CLOSED, WAITING, SEVERITY, STATUS, KIND, KIND_HELP, PLAYBOOK, SKILL_VERB, TOOL, TEXT_FILE } from './vocab.mjs';

const T = { timeout: 5000 };

test('time: a store time in milliseconds, its local day, minutes between two times, the last n days', T, () => {
  assert.equal(ms(5), 5);
  assert.equal(ms('2026-11-07T00:00:00.000Z'), Date.UTC(2026, 10, 7));
  assert.ok(Number.isNaN(ms(undefined)));
  assert.ok(Number.isNaN(ms('not a date')));
  assert.equal(dayOf(new Date(2026, 0, 5, 10).getTime()), '2026-01-05');
  assert.equal(minutesBetween('2026-11-07T10:00:00Z', '2026-11-07T11:30:00Z'), 90);
  const now = new Date(2026, 10, 7, 12).getTime();
  assert.deepEqual(lastDays(3, now), ['2026-11-05', '2026-11-06', '2026-11-07']);
});

test('format: tokens, durations, plurals, shares and cut texts as the page shows them', T, () => {
  assert.equal(tok(null), '—');
  assert.equal(tok(999), '999');
  assert.equal(tok(1234), '1.2k');
  assert.equal(tok(123456), '123k');
  assert.equal(tok(1.5e6), '1.5M');
  assert.equal(tok(2.5e8), '250M');
  assert.equal(tok(1.234e9), '1.23B');
  assert.equal(dur(null), '—');
  assert.equal(dur(0), 'under a minute');
  assert.equal(dur(5), '5 min');
  assert.equal(dur(65), '1 h 05');
  assert.equal(dur(3000), '2 days');
  assert.equal(plural(1, 'session'), '1 session');
  assert.equal(plural(2, 'session'), '2 sessions');
  assert.equal(plural(3, 'match', 'matches'), '3 matches');
  assert.equal(pct(1, 3), 33);
  assert.equal(pct(1, 0), 0);
  assert.equal(cut('abcdef', 4), 'abc…');
  assert.equal(cut('abc', 4), 'abc');
  assert.equal(cut(null, 4), '');
});

test('vocab: lookup tables have no prototype, so a store value like "constructor" finds nothing', T, () => {
  for (const t of [STATUS, KIND, KIND_HELP, PLAYBOOK, SKILL_VERB, TOOL]) {
    assert.equal(Object.getPrototypeOf(t), null);
    assert.equal(t.constructor, undefined);
    assert.equal(t.__proto__, undefined);
  }
  assert.equal(table({ a: 1 }).a, 1);
});

test('vocab: one list of closed and waiting run states, severities in order, text files the server will serve', T, () => {
  assert.deepEqual([...CLOSED], ['done', 'partial', 'abandoned']);
  assert.deepEqual([...WAITING], ['waiting-human', 'blocked', 'waiting-review']);
  assert.deepEqual(SEVERITY, ['critical', 'high', 'medium', 'low']);
  for (const st of [...CLOSED, ...WAITING, 'busy', 'idle', 'active']) assert.ok(STATUS[st], `a label for ${st}`);
  assert.equal(STATUS.done[2], 'done');
  assert.equal(PLAYBOOK['bug-resolution'], 'Bug fix');
  assert.ok(TEXT_FILE.test('plan.md') && TEXT_FILE.test('work/ledger.jsonl') && TEXT_FILE.test('A.PATCH'));
  assert.ok(!TEXT_FILE.test('shot.png') && !TEXT_FILE.test('md'));
});
