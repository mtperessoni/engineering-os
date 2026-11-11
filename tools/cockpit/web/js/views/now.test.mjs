// Plan 026: Now as a queue. The rows' anatomy (slice 1). Offline, over the fixture snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../../../test/fixture.mjs';
import { buildSnapshot } from '../../../model.mjs';
import { lite } from '../../../serve.mjs';
import { S } from '../state.js';
import { route } from '../routes.js';
import { sessionLine } from '../ui/orchestrate.js';
import { rail, sectionTabs } from './rail.js';

const T = { timeout: 20000 };
const f = fixture();
const snap = buildSnapshot(f.opts);
const { generated, ...rest } = lite(snap);
const P = { version: 'v1', generated, ...rest, error: null };
const base = P.sessions.find((x) => x.live && x.open?.session) ?? P.sessions.find((x) => x.live);
const at = new Date(Date.now() - 5 * 60000).toISOString();
const mk = (id, o) => ({ ...base, id, name: id, title: `Title ${id}`, status: 'idle', status_since: at, last: at, waits: false, ask: null, asking: [], on_prompt: false, runs: [], ...o });
const snapX = { ...P, runs: P.runs.map((r) => ({ ...r, waiting: null })), sessions: [...P.sessions.filter((x) => !x.live),
  mk('ANS-Q', { waits: true, ask: { kind: 'question', questions: ['Sigo?'], options: [], summary: 'q' } }),
  mk('ANS-D', { waits: true, entrypoint: 'claude-vscode', ask: { kind: 'decision', questions: [], options: ['1. Escopo: A) seguir B) parar'], summary: 'sheet' } }),
  mk('REV-1', { ask: { kind: 'report', questions: [], options: [], summary: 'Done one thing' } }),
  mk('BUSY-1', { status: 'busy' })] };

async function now(show = []) {
  Object.assign(S, { snap: snapX, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(show), recent: false });
  return String(await route('#/'));
}
const rowsOf = (html) => html.split('class="oline ').slice(1);

test('plan 033: a working session is a card at the top, with its running subagents, and the keys still reach it', T, async () => {
  const running = { type: 'general', desc: 'Map the code', started: at, result: null, ended: null };
  const done = { type: 'general', desc: 'Older one', started: at, result: 'ok', ended: at };
  const sessions = snapX.sessions.map((x) => (x.id === 'BUSY-1' ? { ...x, agents: [running, done] } : x));
  Object.assign(S, { snap: { ...snapX, sessions }, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false });
  const html = String(await route('#/'));
  const working = html.slice(html.indexOf('id="working"'), html.indexOf('id="answer"'));
  assert.ok(html.indexOf('id="working"') > 0 && html.indexOf('id="working"') < html.indexOf('id="answer"'), 'before the queue');
  assert.match(working, /class="tile busy"/, 'the card, moving');
  assert.match(working, /class="otile oline" tabindex="0" data-row="BUSY-1"/, 'j, k and Enter reach it');
  assert.match(working, /class="agent-chip"[^>]*>[\s\S]*?general · Map the code/);
  assert.doesNotMatch(working, /Older one/, 'only what still runs');
  assert.equal(html.split('data-row="BUSY-1"').length - 1, 1, 'once on the page');
  assert.match(String(await route('#/compact')), /class="oline busy"|class="oline /, 'the narrow panel stays in lines');
  assert.doesNotMatch(String(await route('#/compact')), /class="tile/);
});

test('plan 033: with nothing at work Now says so, and the step still has its section to jump to', T, async () => {
  const quiet = { ...snapX, sessions: snapX.sessions.filter((x) => x.id !== 'BUSY-1') };
  Object.assign(S, { snap: quiet, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false });
  const html = String(await route('#/'));
  assert.match(html, /id="working"[\s\S]*No session is working right now/);
  assert.doesNotMatch(html, /class="tile/);
});

test('plan 033: the projects are listed by name, whatever moves (in the tabs of Work since plan 044 slice 3)', T, () => {
  const p = (id, name, live, last) => ({ id, name, live, last, subjects: 1, repos: [] });
  const names = (projects) => { S.snap = { ...snapX, projects }; return [...String(sectionTabs('#/work')).matchAll(/href="#\/p\/([^"]+)"/g)].map((m) => m[1]); };
  const old = new Date(Date.now() - 86400000).toISOString();
  assert.deepEqual(names([p('z', 'Zeta', 5, at), p('a', 'Alpha', 0, old), p('m', 'Mid', 1, at)]), ['a', 'm', 'z']);
  assert.deepEqual(names([p('z', 'Zeta', 0, old), p('a', 'Alpha', 9, at), p('m', 'Mid', 0, old)]), ['a', 'm', 'z'], 'the same when others are live');
  S.snap = snapX;
});

test('plan 026 slice 1: every row leads with a fixed state mark that names its state for screen readers', T, async () => {
  const rows = rowsOf(await now());
  assert.ok(rows.length >= 3, 'the rows rendered; a working session is a card (plan 033)');
  for (const r of rows) {
    assert.match(r, /^[^"]*" tabindex="0" data-row="[^"]+">\s*<span class="ostate [^"]*" role="img" aria-label="[^"]+" title="[^"]+">/, 'a state mark first');
    assert.doesNotMatch(r.slice(0, r.indexOf('oline-main')), /class="pill olight/, 'no pill of varying width in the first column');
  }
});

test('plan 026 slice 1: the facts under a row never start a line with a separator', T, async () => {
  for (const r of rowsOf(await now())) {
    const main = r.slice(r.indexOf('oline-main'), r.indexOf('oline-act'));
    assert.doesNotMatch(main, /class="sep"/, 'no leading-dot separator');
    assert.match(main, /<div class="oline-meta"><div class="oline-facts">/, 'the facts sit in a clipped list');
  }
});

test('plan 026 slice 1: the state word stays visible, first in the facts', T, async () => {
  const html = await now();
  const q = rowsOf(html).find((r) => r.includes('data-row="ANS-Q"'));
  assert.match(q, /<div class="oline-facts"><span class="ostate-word [^"]*">asks you<\/span>/);
});

test('plan 026 slice 1: a session whose run waits at a gate says what the gate asks, not its last "Finished" line', T, async () => {
  const run = { ...P.runs[0], id: 'RUN-G5', waiting: { gate: 'G5', since: at, ask: { question: 'Push, open the PR and comment on the ticket?', items: [] } } };
  const s = mk('GATE-S', { ask: { kind: 'report', questions: [], options: [], summary: 'ABC-12 is fully up to date now' }, runs: [{ run: 'RUN-G5', link: 'confirmed' }] });
  Object.assign(S, { snap: { ...snapX, runs: [...snapX.runs, run], sessions: [...snapX.sessions, s] }, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false });
  const row = rowsOf(String(await route('#/'))).find((r) => r.includes('data-row="GATE-S"'));
  assert.ok(row, 'the session is in the inbox');
  assert.match(row, /class="oline-says">Its run waits at G5: Push, open the PR and comment on the ticket\?</);
  assert.doesNotMatch(row, /Finished, waiting/);
});

test('plan 026 review 1: only a confirmed link speaks for a gate, the newest first; a guessed link never shows another run\'s question', T, async () => {
  const gate = (id, m, q) => ({ ...P.runs[0], id, waiting: { gate: id, since: new Date(Date.now() - m * 60000).toISOString(), ask: { question: q, items: [] } } });
  const runs = [...snapX.runs, gate('OLD-G', 90, 'Old question?'), gate('NEW-G', 10, 'New question?'), gate('GUESS-G', 5, 'Guessed question?')];
  const report = { kind: 'report', questions: [], options: [], summary: 'Its own words' };
  const both = mk('S-BOTH', { ask: report, runs: [{ run: 'OLD-G', link: 'confirmed' }, { run: 'NEW-G', link: 'confirmed' }] });
  const guess = mk('S-GUESS', { ask: report, runs: [{ run: 'GUESS-G', link: 'probable' }] });
  Object.assign(S, { snap: { ...snapX, runs, sessions: [...snapX.sessions, both, guess] }, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false });
  const rows = rowsOf(String(await route('#/')));
  const row = (id) => rows.find((r) => r.includes(`data-row="${id}"`));
  assert.match(row('S-BOTH'), /Its run waits at NEW-G: New question\?/);
  assert.doesNotMatch(row('S-GUESS'), /Guessed question/);
});

test('plan 026 review 1: a closed answer says aria-expanded="false"; a folded result keeps its whole text on hover', T, async () => {
  const html = await now();
  assert.match(html, /data-show="reply-ANS-D" aria-expanded="false"/);
  assert.match(rowsOf(html).find((r) => r.includes('data-row="REV-1"')), /class="oline-says oline-open"[^>]*title="Done one thing">/);
});

test('plan 026 slice 2: Now leads with the queue: three steps with the inbox counts and one Start into the focus mode', T, async () => {
  const { inboxOf } = await import('../../../shared/inbox.mjs');
  const html = await now();
  const box = inboxOf(snapX, {});
  const steps = /<ol class="qsteps"[^>]*>([\s\S]*?)<\/ol>/.exec(html)?.[1] ?? '';
  const n = [...steps.matchAll(/class="qcount">(\d+)</g)].map((m) => Number(m[1]));
  assert.deepEqual(n, [box.counts.answer, box.counts.review, box.counts.working], 'answer, review, working');
  assert.match(html, /<a class="btn primary qstart" href="#\/focus"/, 'one way into the flow');
  assert.ok(html.indexOf('class="qsteps"') < html.indexOf('id="answer"'), 'the steps come before the lists');
});

test('plan 026 slice 2: Now has no topic board and no toggle; the right column holds the alerts, not the KPIs', T, async () => {
  Object.assign(S, { snap: snapX, version: P.version, details: false, page: {}, seenMarks: new Set(), show: new Set(), recent: false });
  const html = String(await route('#/'));
  assert.doesNotMatch(html, /data-nowby=/);
  assert.doesNotMatch(html, /class="ogroup /, 'no topic group on Now (D3)');
  assert.match(html, /id="answer"/);
  assert.match(html, /Needs a look/);
  assert.doesNotMatch(html, /Active time today|Commits today|new tokens in sessions/);
  const compact = String(await route('#/compact'));
  assert.match(compact, /id="answer"/, 'the side panel is the queue too');
  assert.doesNotMatch(compact, /class="ogroup /);
});

test('plan 026 slice 2: a turn to review is one folded line that says its result, without the "Finished" prefix', T, async () => {
  const html = await now();
  const rev = rowsOf(html).find((r) => r.includes('data-row="REV-1"'));
  assert.match(rev, /^fold report"/, 'folded');
  assert.match(rev, /class="oline-says[^"]*"[^>]*>Done one thing</);
  assert.match(rev, /data-seen-mark="REV-1@/);
});

test('plan 026 slice 1: the actions stack with the primary first, and the open reply keeps them in place', T, async () => {
  const closed = rowsOf(await now()).find((r) => r.includes('data-row="ANS-D"'));
  const act = (r) => r.slice(r.indexOf('class="oline-act"'), r.indexOf('</div>', r.indexOf('class="oline-act"')));
  assert.match(act(closed), /^class="oline-act">\s*<button class="btn primary"/, 'primary first');
  const open = rowsOf(await now(['reply-ANS-D'])).find((r) => r.includes('data-row="ANS-D"'));
  assert.match(open, /class="oline-reply"/, 'the reply opened under the row');
  assert.equal((act(open).match(/<(?:a|button) /g) ?? []).length, (act(closed).match(/<(?:a|button) /g) ?? []).length, 'same buttons open or closed');
});

test('plan 026: a folded turn to review opens on a click, alone, and says it is a button', T, async () => {
  const long = `${'result '.repeat(60)}the end.`;
  await now();
  const row = { id: 'S-FOLD', light: 'report', session: mk('S-FOLD', { ask: { kind: 'report', questions: [], options: [], summary: long } }) };
  const closed = String(sessionLine(row, { primary: true, fold: true }));
  assert.match(closed, /<button class="oline-says oline-open" data-show="says-S-FOLD" aria-expanded="false"/);
  assert.doesNotMatch(closed.replace(/title="[^"]*"/g, ''), /the end\./, 'closed: one line');
  S.show.add('says-S-FOLD');
  const open = String(sessionLine(row, { primary: true, fold: true }));
  assert.match(open, /aria-expanded="true"/);
  assert.match(open, /the end\./, 'open: all of it');
  assert.match(open, /^<div class="oline fold open /, 'its row unfolds');
  S.show.delete('says-S-FOLD');
  assert.doesNotMatch(String(sessionLine(row, { primary: true })), /data-show="says-/, 'only a folded row opens');
});
