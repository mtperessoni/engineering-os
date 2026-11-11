// Plan 041: the session that speaks for a task, on every card and on the ticket's Sessions card. Offline, over plain records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../state.js';
import { setDriveJobs } from './drive.js';
import { chatHref, keySession, sessionChip, sessionsCard } from './sessions.js';

const T = { timeout: 5000 };
const s = (v) => String(v);
const at = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString();
const ses = (id, more = {}) => ({ id, name: id, title: `Title ${id}`, project: 'a', subject: 'T-1', live: false, status: 'ended', status_since: at(60), last: at(60), started: at(120), waits: false, runs: [], ...more });
const row = { project: 'a', subject: 'T-1' };

function setup() { Object.assign(S, { snap: { limits: { dormantHours: 12 }, sessions: [], runs: [], subjects: [], projects: [] }, show: new Set(), page: {} }); }

test('keySession: one at work, then one that waits for you, then one open, else the newest', T, () => {
  setup();
  const old = ses('old', { last: at(300) });
  const recent = ses('recent', { last: at(10) });
  assert.equal(keySession([old, recent]).id, 'recent', 'the newest');
  const open = ses('open', { live: true, status: 'idle', status_since: at(30), last: at(30) });
  assert.equal(keySession([recent, open]).id, 'open', 'one open before a closed one');
  const waits = ses('waits', { live: true, status: 'idle', waits: true, last: at(50) });
  assert.equal(keySession([recent, open, waits]).id, 'waits', 'one that waits for you before one open');
  const busy = ses('busy', { live: true, status: 'busy', last: at(80) });
  assert.equal(keySession([recent, open, waits, busy]).id, 'busy', 'one at work first');
  assert.equal(keySession([]), null);
  // Review 1: a session the cockpit drives at work ranks first, whatever the snapshot says yet.
  setDriveJobs([{ id: 'recent', state: 'working', started: at(10) }]);
  assert.equal(keySession([recent, open, waits, busy]).id, 'recent');
  setDriveJobs([]);
});

test('sessionChip: every card names its key session, its state and a way to its chat', T, () => {
  setup();
  const out = s(sessionChip(row, [ses('a1', { last: at(5) }), ses('a2', { live: true, status: 'busy', open: { session: 'vscode://x' } })]));
  assert.match(out, /class="wcard-ses busy"/);
  assert.match(out, /Title a2/);
  assert.match(out, /class="ses-link"[^>]*title="Title a2\. Open its conversation/, 'a name cut short still reads in full in its tooltip');
  assert.match(out, /working/);
  assert.match(out, new RegExp(chatHref('a', 'T-1', 'a2').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(out, /data-open-session="a2"/, 'open in VS Code while it is open');
  assert.match(s(sessionChip(row, [ses('a1')])), /closed/, 'a closed one says so');
  assert.equal(s(sessionChip(row, [])), '', 'no session, no chip');
});

test('sessionsCard: every session of the task, newest first, the key one in bold', T, () => {
  setup();
  const list = [ses('a1', { last: at(300), started: at(400) }), ses('a2', { live: true, status: 'idle', waits: true, last: at(100), started: at(200) }), ses('a3', { last: at(5), started: at(50) })];
  const out = s(sessionsCard(row, list, list));
  const order = [...out.matchAll(/data-ses-row="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, ['a3', 'a2', 'a1'], 'newest first');
  assert.match(out, /<li class="ses-row key[^"]*" data-ses-row="a2"/, 'the key one is marked');
  assert.match(out, /<b class="ses-name">Title a2<\/b>/, 'and its name in bold');
  assert.match(out, /waits for you/);
  assert.match(out, /href="#\/ch\/a\/T-1\/~a1"/, 'each opens in the Chat tab');
  assert.equal(s(sessionsCard(row, [], [])), '', 'none: no card');
  // Review 1: none on the task now: the key one is chosen among them all, as on the Chat tab, never none.
  assert.match(s(sessionsCard(row, list, [])), /<li class="ses-row key[^"]*" data-ses-row="a2"/);
  assert.match(s(sessionsCard(row, [list[0], list[2]], [])), /<li class="ses-row key[^"]*" data-ses-row="a3"/, 'all closed: the newest');
});
