// Plan 026 slice 3: the focus mode (#/focus): one pending item at a time, to answer first, then to review; next, back,
// skip (to the end) and seen; "All clear" at the end. Offline, over the fixture snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { S } from '../state.js';
import { route } from '../routes.js';
import { focusOrder } from '../ui/queue.js';

const T = { timeout: 20000 };
const f = fixture();
const { generated, ...rest } = lite(buildSnapshot(f.opts));
const P = { version: 'v1', generated, ...rest, error: null };
const base = P.sessions.find((x) => x.live && x.open?.session) ?? P.sessions.find((x) => x.live);
const ago = (m) => new Date(Date.now() - m * 60000).toISOString();
const mk = (id, m, o) => ({ ...base, id, name: id, title: `Title ${id}`, status: 'idle', status_since: ago(m), last: ago(m), waits: false, ask: null, asking: [], on_prompt: false, runs: [], ...o });
const snapX = { ...P, runs: P.runs.map((r) => ({ ...r, waiting: null })), sessions: [...P.sessions.filter((x) => !x.live),
  mk('ANS-OLD', 30, { waits: true, ask: { kind: 'question', questions: ['Faço o push?'], options: [], summary: 'q' } }),
  mk('ANS-NEW', 5, { waits: true, entrypoint: 'claude-vscode', ask: { kind: 'decision', questions: ['Qual caminho?'], options: ['1. Escopo: A) seguir B) parar'], summary: 'sheet' } }),
  mk('REV-1', 20, { ask: { kind: 'report', questions: [], options: [], summary: 'Fixed the flaky test' } }),
  mk('BUSY-1', 1, { status: 'busy' })] };

async function focus(o = {}) {
  Object.assign(S, { snap: snapX, version: P.version, details: false, page: {}, pins: new Set(), seenMarks: new Set(), show: new Set(), recent: false,
    focusId: null, focusSkip: new Set(), ...o });
  return String(await route('#/focus'));
}
const current = (html) => /<article class="fcard[^"]*" data-focus-item="([^"]+)"/.exec(html)?.[1];

test('plan 026 slice 3: the order is to answer (longest wait first), then to review; a skipped item goes to the end', T, () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  const box = { answer: items, review: [{ id: 'r' }] };
  assert.deepEqual(focusOrder(box, new Set()).map((i) => i.id), ['a', 'b', 'r']);
  assert.deepEqual(focusOrder(box, new Set(['a'])).map((i) => i.id), ['b', 'r', 'a']);
});

test('plan 026 slice 3: #/focus opens on the longest wait, says where it is in the queue, and offers next with J', T, async () => {
  const html = await focus();
  assert.equal(current(html), 'ANS-OLD');
  assert.match(html, /1 of 3/);
  assert.match(html, /data-focus-go="ANS-NEW"[^>]*data-key="j"/, 'next is the second item');
  assert.doesNotMatch(html, /BUSY-1/, 'what works is not in the queue');
  assert.match(html, /Faço o push\?/, 'the question, in full');
});

test('plan 026 slice 3: the second item has back with K; a decision in VS Code shows its choices and reply box in place', T, async () => {
  const html = await focus({ focusId: 'ANS-NEW' });
  assert.equal(current(html), 'ANS-NEW');
  assert.match(html, /2 of 3/);
  assert.match(html, /data-focus-go="ANS-OLD"[^>]*data-key="k"/);
  assert.match(html, /data-reply-pick="1A" data-reply-for="ANS-NEW"/, 'the choices');
  assert.match(html, /data-reply-draft="ANS-NEW"/, 'the reply box, open');
});

test('plan 026 slice 3: skip moves the item to the end; a turn to review is marked seen and leads to the next', T, async () => {
  const skipped = await focus({ focusSkip: new Set(['ANS-OLD']) });
  assert.equal(current(skipped), 'ANS-NEW', 'skipped goes last');
  assert.match(skipped, /data-focus-skip="ANS-NEW"[^>]*data-key="s"/);
  const rev = await focus({ focusId: 'REV-1' });
  assert.equal(current(rev), 'REV-1');
  assert.match(rev, /Fixed the flaky test/);
  assert.match(rev, /data-focus-seen="REV-1@[^"]+"[^>]*data-key="x"/, 'seen with X');
});

test('plan 026 slice 3: an item that left the queue falls back to the first; an empty queue is "All clear"', T, async () => {
  assert.equal(current(await focus({ focusId: 'GONE' })), 'ANS-OLD');
  Object.assign(S, { snap: { ...snapX, sessions: snapX.sessions.filter((x) => !['ANS-OLD', 'ANS-NEW', 'REV-1'].includes(x.id)) } });
  const done = String(await route('#/focus'));
  assert.match(done, /All clear/);
  assert.doesNotMatch(done, /class="fcard/);
});
