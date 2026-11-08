// Tests for web/js/ui/reply.js (plan 017 slice 3): the "Continue this session" card. Markup only, offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replyBody, replyDraft, jobBody } from './reply.js';

const T = { timeout: 5000 };
const ID = '409a0d95-6650-476b-8d16-0a54b1d9c749';
const ses = (o = {}) => ({ id: ID, live: false, entrypoint: 'claude-vscode', cwd: 'C:\\x', ask: { options: ['1. A', '2. B'] }, open: null, ...o });

test('an ended session is continued here: quick answers, the box and "Continue here"', T, () => {
  const m = String(replyBody(ses(), { draft: 'oi <b>' }));
  assert.match(m, /data-reply-quick="1"/);
  assert.match(m, /data-reply-quick="Siga em frente"/);
  assert.match(m, /data-reply-send="409a0d95/);
  assert.ok(m.includes('oi &lt;b&gt;</textarea>'), 'the draft is escaped');
  assert.doesNotMatch(m, /data-reply-vscode/);
});

test('a live VS Code session is answered by typing into its tab; a terminal one says where to answer', T, () => {
  const live = String(replyBody(ses({ live: true, open: { window: 'vscode://file/C:/x', session: `vscode://anthropic.claude-code/open?session=${ID}` } })));
  assert.match(live, /data-reply-vscode="409a0d95/);
  assert.doesNotMatch(live, /data-reply-window|②/, 'plan 018: one click, the server brings the window forward');
  assert.match(live, /Send to VS Code/);
  assert.doesNotMatch(live, /data-reply-send/);
  const term = String(replyBody(ses({ live: true, entrypoint: 'cli' })));
  assert.match(term, /terminal/);
  assert.doesNotMatch(term, /textarea/);
});

test('a running job shows progress and Stop; a finished one its answer, cost and denials', T, () => {
  const run = String(jobBody({ id: 'j1', state: 'running', tools: 2, last_tool: 'Read', text: 'Reading.' }));
  assert.match(run, /data-reply-stop="j1"/);
  assert.match(run, /2 tool calls/);
  const done = String(jobBody({ id: 'j1', state: 'done', text: 'Feito <ok>', cost_usd: 0.0121, denials: 1, turns: 3 }));
  assert.ok(done.includes('Feito &lt;ok&gt;'));
  assert.match(done, /US\$0\.01/);
  assert.match(done, /1 tool call was denied/);
  assert.doesNotMatch(done, /data-reply-stop/);
  assert.match(String(jobBody({ id: 'j2', state: 'failed', error: 'No conversation found' })), /No conversation found/);
  assert.match(String(jobBody({ id: 'j3', state: 'done', cost_usd: 0.001 })), /&lt;US\$0\.01/);
});

test('browser check: the card has one wrapper per session whatever its mode, so a finished job can redraw it', T, () => {
  for (const job of [null, { id: 'j1', session: ID, state: 'running' }]) {
    assert.match(String(replyBody(ses(), { job })), new RegExp(`^<div class="reply-in" data-reply-card="${ID}">`));
  }
  assert.match(String(replyBody(ses({ live: true, open: { window: '', session: 'vscode://x' } }))), /Open in VS Code: the answer/);
});

test('review 1 (#2): after a server restart a 403 reads the new token and retries once', T, async () => {
  const { postJson } = await import('./reply.js');
  const calls = [];
  let tok = 'new';
  globalThis.fetch = async (url, init = {}) => {
    calls.push([url, init.headers?.['X-Cockpit-Token'] ?? null]);
    if (url === '/api/control') return { ok: true, json: async () => ({ token: tok, jobs: [] }) };
    const good = init.headers['X-Cockpit-Token'] === tok;
    return { ok: good, status: good ? 202 : 403, json: async () => (good ? { id: 'j9' } : { error: 'bad token' }) };
  };
  try {
    tok = 'old'; await postJson('/api/continue', {}); // the page read a token
    tok = 'new'; // the server restarted
    assert.equal((await postJson('/api/continue', { session: 'x' })).id, 'j9');
    assert.deepEqual(calls.slice(-3).map((c) => c[1]), ['old', null, 'new']);
  } finally { delete globalThis.fetch; }
});

test('plan 025: the answer goes into the box of its tab; without a bridge the old copy and open still works', T, async () => {
  const { composeLive } = await import('./reply.js');
  const posted = [];
  const r = await composeLive(ID, ' Siga ', { post: async (p, b) => { posted.push([p, b]); return { pasted: true }; }, legacy: async () => { throw new Error('not used'); } });
  assert.deepEqual(posted, [['/api/compose', { session: ID, text: 'Siga' }]]);
  assert.deepEqual(r, { composed: true, pasted: true });
  const old = await composeLive(ID, 'x', { post: async () => { throw new Error('no connected VS Code window holds c:/x'); }, legacy: async () => ({ copied: true, window: 'W' }) });
  assert.deepEqual(old, { composed: false, reason: 'no connected VS Code window holds c:/x', copied: true, window: 'W' });
  assert.equal(await composeLive(ID, '  ', { post: async () => { throw new Error('not used'); }, legacy: async () => { throw new Error('not used'); } }), null);
});

test('plan 018 P2: a live tab drops prompt=, so the answer is copied first, then the session opened', T, async () => {
  const { openLive } = await import('./reply.js');
  const seen = [];
  const r = await openLive(ID, 'Siga em frente', { copy: async (t) => seen.push(['copy', t]), open: async (id) => { seen.push(['open', id]); return { window: 'W' }; } });
  assert.deepEqual(seen, [['copy', 'Siga em frente'], ['open', ID]]);
  assert.deepEqual(r, { copied: true, window: 'W' });
  const failed = await openLive(ID, 'x', { copy: async () => { throw new Error('denied'); }, open: async () => ({ window: 'W' }) });
  assert.equal(failed.copied, false, 'the tab still opens when the clipboard is refused');
  assert.equal((await openLive(ID, '  ', { copy: async () => {}, open: async () => ({}) })), null);
});

test('plan 018 slice 2: open asks the server (POST /api/open); a server older than the page falls back to the link', T, async () => {
  const { openVsCode } = await import('./reply.js');
  const posts = [], went = [];
  assert.deepEqual(await openVsCode(ID, { post: async (p, b) => { posts.push([p, b]); return { window: 'c:/w' }; }, go: (u) => went.push(u) }), { window: 'c:/w' });
  assert.deepEqual(posts, [['/api/open', { session: ID }]]);
  assert.deepEqual(went, []);
  const old = await openVsCode(ID, { post: async () => { throw new Error('HTTP 405'); }, go: (u) => went.push(u) });
  assert.deepEqual(old, { fallback: true });
  assert.match(went[0], /^vscode:\/\/anthropic\.claude-code\/open\?session=409a0d95/);
  await assert.rejects(openVsCode(ID, { post: async () => { throw new Error('no open VS Code window holds C:\\x'); }, go: (u) => went.push(u) }), /no open VS Code window/);
  assert.equal(went.length, 1, 'a refusal is reported, never sent to the last active window');
});

test('review 1 #6: a session continued here that shows up live in VS Code is flagged', T, () => {
  const job = { id: 'j1', session: ID, state: 'running' };
  assert.match(String(replyBody(ses({ live: true }), { job })), /also open in VS Code/);
  assert.doesNotMatch(String(replyBody(ses({ live: false }), { job })), /also open in VS Code/);
  assert.doesNotMatch(String(replyBody(ses({ live: true, entrypoint: 'sdk-cli' }), { job })), /also open in VS Code/);
});

test('owner 2026-11-07: a server older than the page (no /api/control) says to restart it instead of failing on click', T, async () => {
  const { replyCard, forgetControl } = await import('./reply.js');
  forgetControl(); // the page read a token from an earlier server (an earlier test)
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => { throw new Error('not json'); } });
  try {
    const m = String(await replyCard(ses()));
    assert.match(m, /restart the cockpit/);
    assert.doesNotMatch(m, /data-reply-send/);
  } finally { delete globalThis.fetch; }
});

test('plan 023 slice 5: a sheet with lettered choices gets one button per choice, the pick shown, the box holding "1A"', T, () => {
  const ask = { kind: 'decision', options: ['1. Escopo: A) seguir B) parar', '2. Push: A) agora B) depois'] };
  const m = String(replyBody(ses({ live: true, ask, open: { session: 'x' } }), { picks: { 1: 'B' }, draft: '1B' }));
  assert.match(m, /data-reply-pick="1B" data-reply-for="409a0d95[^"]*"/);
  assert.match(m, /data-reply-pick="2A"/);
  assert.match(m, /class="chip on"[^>]*data-reply-pick="1B"/, 'the pick is shown');
  assert.match(m, /title="seguir"/);
  assert.ok(m.includes('1B</textarea>'));
  assert.doesNotMatch(String(replyBody(ses({ live: true, open: { session: 'x' } }))), /data-reply-pick/, 'no lettered choices, no pick buttons');
});

test('review 1 of slice 5: a pick keeps what the owner typed after the picks; the run\'s decisions and their recommendation show', T, async () => {
  const { withPicks } = await import('./reply.js');
  assert.equal(withPicks('', '1A'), '1A');
  assert.equal(withPicks('1A cap at 30 min', '1A 2B'), '1A 2B cap at 30 min');
  assert.equal(withPicks('cap at 30 min', '1A'), '1A cap at 30 min');
  assert.equal(withPicks('1A note', ''), 'note');
  // Review 1 of slice 6: leading picks in the box are the old picks, replaced, never doubled.
  assert.equal(withPicks('1A 2B', '1B'), '1B', 'an unsent draft of a past turn');
  assert.equal(withPicks('1A', '1A'), '1A', 'typed by hand, then clicked');
  const decisions = [{ n: '1', title: 'Scope', choices: [{ letter: 'A', text: 'go' }, { letter: 'B', text: 'stop' }], recommended: 'A' }];
  const m = String(replyBody(ses({ live: true, open: { session: 'x' }, ask: null }), { decisions }));
  assert.match(m, /data-reply-pick="1A"[^>]*title="go \(recommended\)">A\) go ★</);
});

test('plan 026 review 2: a draft of an earlier turn stays in the box and says so', T, () => {
  const id = 'draft-turn-session';
  const x = (since) => ses({ id, status_since: since });
  assert.match(String(replyBody(x('t1'))), /data-reply-turn="t1"/);
  replyDraft({ dataset: { replyDraft: id, replyTurn: 't1' }, value: '1A 2B' });
  assert.doesNotMatch(String(replyBody(x('t1'))), /earlier question/, 'the same turn: no warning');
  const next = String(replyBody(x('t2')));
  assert.ok(next.includes('1A 2B</textarea>'), 'typed text is never thrown away');
  assert.match(next, /earlier question/);
  replyDraft({ dataset: { replyDraft: id, replyTurn: 't2' }, value: '1B' });
  assert.doesNotMatch(String(replyBody(x('t2'))), /earlier question/, 'edited on the new turn: the operator has seen it');
});

test('plan 025 review 1: the page says only what it knows, and a draft goes only when the text is safe elsewhere', T, async () => {
  const { composeOutcome } = await import('./reply.js');
  const pasted = composeOutcome({ composed: true, pasted: true });
  assert.equal(pasted.clear, true);
  assert.match(pasted.text, /check its box/, 'a permission prompt can take the paste, so it says check');
  assert.match(pasted.text, /clipboard/);
  const held = composeOutcome({ composed: true, pasted: false, reason: 'another chat tab is in view' });
  assert.equal(held.clear, false, 'the box keeps it');
  assert.match(held.text, /clipboard/);
  assert.equal(composeOutcome({ composed: false, copied: true, reason: 'r' }).clear, true);
  const lost = composeOutcome({ composed: false, copied: false, reason: 'that window does not answer' });
  assert.equal(lost.clear, false, 'neither placed nor copied: the typed answer stays');
});
