// Plan 026 slice 3: the focus mode (#/focus): one pending item at a time, to answer first, then to review; next, back,
// skip (to the end) and seen; "All clear" at the end. Offline, over the fixture snapshot; the steps go through the same
// actions the page's buttons call (ui/focus-flow.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fixture } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { S } from '../state.js';
import { route } from '../routes.js';
import { focusOrder } from '../ui/queue.js';
import { compactOn, enterFocus, focusKey, focusTarget, goTo, markSeen, skip } from '../ui/focus-flow.js';
import { itemSays } from '../ui/orchestrate.js';

const T = { timeout: 20000 };
// The browser's store, so seen marks survive between steps as they do on the page.
const stored = new Map();
globalThis.localStorage = { getItem: (k) => stored.get(k) ?? null, setItem: (k, v) => stored.set(k, String(v)), removeItem: (k) => stored.delete(k) };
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
  Object.assign(S, { snap: snapX, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false,
    focusId: null, focusAt: 0, focusFrom: '#/', focusSkip: new Set(), ...o });
  return String(await route('#/focus'));
}
const current = (html) => /<article class="fcard[^"]*" data-focus-item="([^"]+)"/.exec(html)?.[1];

test('plan 026 slice 3: the order is to answer (longest wait first), then to review; a skipped item goes to the end', T, () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  const box = { answer: items, review: [{ id: 'r' }] };
  assert.deepEqual(focusOrder(box, new Set()).map((i) => i.id), ['a', 'b', 'r']);
  assert.deepEqual(focusOrder(box, new Set(['a'])).map((i) => i.id), ['b', 'r', 'a']);
  const keyed = { answer: [{ id: 'a', key: 'a@2' }, { id: 'b' }], review: [] };
  assert.deepEqual(focusOrder(keyed, new Set(['a@1'])).map((i) => i.id), ['a', 'b'], 'a skipped item that asks something new comes back');
});

test('plan 026 slice 3: #/focus opens on the longest wait, says where it is in the queue, and offers next with J', T, async () => {
  const html = await focus();
  assert.equal(current(html), 'ANS-OLD');
  assert.match(html, /1 of 3/);
  assert.doesNotMatch(html, /aria-live/, 'a live region inside the redrawn page is replaced, so it does not announce');
  assert.match(readFileSync(new URL('../../index.html', import.meta.url), 'utf8'), /id="focus-live"[^>]*aria-live="polite"/, 'the place is announced from outside it');
  assert.match(html, /data-focus-go="ANS-NEW"[^>]*data-key="j"/, 'next is the second item');
  assert.doesNotMatch(html, /BUSY-1/, 'what works is not in the queue');
  assert.match(html, /class="fask">Faço o push\?</, 'the question, without the prefix the state word already says');
});

test('plan 026 slice 3: the second item has back with K; a decision in VS Code shows its choices and reply box in place', T, async () => {
  const html = await focus({ focusId: 'ANS-NEW' });
  assert.equal(current(html), 'ANS-NEW');
  assert.match(html, /2 of 3/);
  assert.match(html, /data-focus-go="ANS-OLD"[^>]*data-key="k"/);
  assert.match(html, /data-reply-pick="1A" data-reply-for="ANS-NEW"/, 'the choices');
  assert.match(html, /data-reply-draft="ANS-NEW"/, 'the reply box, open');
});

test('plan 026 slice 3: skip moves the item to the end; a turn to review offers seen, and says what still waits behind it', T, async () => {
  const skipped = await focus({ focusSkip: new Set([`ANS-OLD@${Date.parse(snapX.sessions.find((x) => x.id === 'ANS-OLD').status_since)}`]) });
  assert.equal(current(skipped), 'ANS-NEW', 'skipped goes last');
  assert.match(skipped, /data-focus-skip="ANS-NEW@[^"]+" data-focus-then="REV-1"[^>]*data-key="s"/, 'skip names the key and where to go');
  const rev = await focus({ focusId: 'REV-1' });
  assert.equal(current(rev), 'REV-1');
  assert.match(rev, /Fixed the flaky test/);
  assert.match(rev, /data-focus-seen="REV-1@[^"]+"[^>]*data-key="x"/, 'seen with X');
  assert.match(rev, /data-focus-go="ANS-OLD"[^>]*>2 still to answer/, 'what waits behind is said, one click away');
});

test('plan 026 review 1: an item that left the queue says so and never swaps to another item on its own', T, async () => {
  const html = await focus({ focusId: 'GONE', focusAt: 1 });
  assert.equal(current(html), undefined, 'no card, so no reply box of another session');
  assert.match(html, /left the queue/);
  assert.match(html, /data-focus-go="ANS-NEW"[^>]*data-key="j"/, 'the next item stands at its old place');
  assert.doesNotMatch(html, /data-reply-draft/);
  assert.match(await focus({ focusId: 'GONE', focusAt: 99 }), /data-focus-go="REV-1"/, 'past the end: the last item');
});

test('plan 026 review 1: the keys follow the page: not while typing, not behind the sheet, not on a repeat; Caps Lock still works', T, () => {
  const on = { hash: '#/focus', drawerOpen: false };
  const ev = (key, o = {}) => ({ key, target: { tagName: 'BODY' }, ...o });
  assert.equal(focusKey(ev('j'), on), 'j');
  assert.equal(focusKey(ev('J'), on), 'j', 'Caps Lock');
  assert.equal(focusKey(ev('Escape'), on), 'Escape');
  assert.equal(focusKey(ev('j'), { ...on, hash: '#/' }), null, 'other screens');
  assert.equal(focusKey(ev('j', { target: { tagName: 'TEXTAREA' } }), on), null, 'typing');
  assert.equal(focusKey(ev('j'), { ...on, drawerOpen: true }), null, 'the sheet is open');
  assert.equal(focusKey(ev('Escape', { defaultPrevented: true }), on), null, 'Esc closed the sheet: it stays on the item');
  assert.equal(focusKey(ev('x', { repeat: true }), on), null, 'holding X marks one, not many');
  assert.equal(focusKey(ev('j', { ctrlKey: true }), on), null);
});

test('plan 026 review 1: coming from Now starts at the longest wait and remembers the way back; from an item page it keeps the place', T, () => {
  Object.assign(S, { focusId: 'REV-1', focusAt: 2, focusFrom: '#/' });
  enterFocus('#/s/REV-1');
  assert.equal(S.focusId, 'REV-1', 'back from the item page');
  enterFocus('#/compact');
  assert.equal(S.focusId, null);
  assert.equal(S.focusAt, 0);
  assert.equal(S.focusFrom, '#/compact');
  enterFocus('');
  assert.equal(S.focusFrom, '#/');
});

test('plan 026 slice 3: the whole queue, walked through its own actions, ends on "All clear"', T, async () => {
  stored.clear();
  let html = await focus();
  assert.equal(current(html), 'ANS-OLD');
  const attr = (name) => new RegExp(`${name}="([^"]*)"`).exec(html)?.[1];
  goTo(attr('data-focus-go'));
  html = String(await route('#/focus'));
  assert.equal(current(html), 'ANS-NEW', 'J');
  skip(attr('data-focus-skip'), attr('data-focus-then'));
  html = String(await route('#/focus'));
  assert.equal(current(html), 'REV-1', 'S goes on to the next item, not back to the first');
  const mark = attr('data-focus-seen');
  markSeen(mark, attr('data-focus-then'));
  assert.ok(S.seenMarks.has(mark), 'the mark Now reads');
  assert.ok(stored.get('cockpit.seenMarks').includes(mark), 'kept in the browser');
  html = String(await route('#/focus'));
  assert.notEqual(current(html), 'REV-1', 'X leaves the queue');
  // The two answers are given: their sessions go to work and leave the queue.
  S.snap = { ...S.snap, sessions: S.snap.sessions.map((x) => (['ANS-OLD', 'ANS-NEW'].includes(x.id) ? { ...x, status: 'busy' } : x)) };
  html = String(await route('#/focus'));
  assert.match(html, /All clear/);
  assert.doesNotMatch(html, /class="fcard/);
  stored.clear(); S.seenMarks = new Set();
});

test('plan 026 review 1: a run at a gate shows its decisions once numbered, with their choices and the recommended one', T, async () => {
  const run = { ...P.runs[0], id: 'RUN-G', updated: ago(90), waiting: { gate: 'G2', since: ago(90), sheet_file: 'plan.md', ask: { question: 'Go ahead?', items: [{ n: 1, title: 'Scope', recommended: 'A', choices: [{ letter: 'A', text: 'Fix only' }, { letter: 'B', text: 'Refactor' }] }] } } };
  const html = await focus({ snap: { ...snapX, runs: [...snapX.runs, run] } });
  assert.equal(current(html), 'RUN-G');
  assert.match(html, /<li value="1">Scope/, 'the list numbers it, not the text: once, by its own n (plan 044 D11)');
  assert.match(html, /A\) Fix only ★/);
  assert.match(html, /B\) Refactor/);
  assert.doesNotMatch(html, /Refactor ★/);
});

test('plan 026 review 2: the keyboard goes to the title on a new screen, stays on its control, and never leaves a field outside the page', T, () => {
  const at = (o) => focusTarget({ screen: 'a', shown: 'a', onTitle: false, keyed: null, inMain: false, outside: false, ...o });
  assert.equal(at({ shown: 'b' }), 'title', 'another item');
  assert.equal(at({ screen: 'gone', shown: 'done' }), 'title', 'All clear and "left the queue" are different screens');
  assert.equal(at({ screen: null, shown: 'a' }), null, 'off the focus mode');
  assert.equal(at({ onTitle: true }), 'title');
  assert.equal(at({ keyed: 'k', inMain: true }), 'keyed');
  assert.equal(at({ inMain: true }), 'title', 'a control with no key would drop the focus to body');
  assert.equal(at({ screen: null, shown: null, inMain: true }), null, 'other pages keep their own rule');
  assert.equal(at({}), null, 'nothing was focused: nothing to do');
  assert.equal(at({ shown: 'b', outside: true }), null, 'typing in the top search: the letters must not become focus keys');
});

test('plan 026 review 2: the focus mode entered from the side panel stays a side panel', T, () => {
  assert.equal(compactOn('#/compact', '#/'), true);
  assert.equal(compactOn('#/focus', '#/compact'), true);
  assert.equal(compactOn('#/focus', '#/'), false);
  assert.equal(compactOn('#/runs', '#/compact'), false);
});

test('plan 026 review 2: the focus mode shows a long question whole', T, () => {
  const long = `${'word '.repeat(400)}end?`;
  const says = itemSays({ light: 'question', session: { ask: { kind: 'question', questions: [long], options: [] } } });
  assert.ok(says.includes('end?'), 'nothing is cut: the operator answers from this text');
});
