// Store texts with & and ' are escaped exactly once wherever the page joins pieces with a separator (gate labels in the
// run stepper and timeline, edited files and tool errors of a session, a project's repositories). Offline, over the
// fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../../test/fixture.mjs';
import { buildSnapshot } from '../../model.mjs';
import { lite } from '../../serve.mjs';
import { S } from './state.js';
import { route } from './routes.js';
import { stepper, stageGantt } from './charts/run.js';
import { html, join } from './html.js';

const T = { timeout: 20000 };
const TEXT = "a&b's";
const ONCE = 'a&amp;b&#39;s';
const TWICE = /&amp;(?:amp|lt|gt|quot|#39);/;

test('join interleaves a separator without turning markup into text', T, () => {
  assert.equal(String(html`${join([html`<b>${TEXT}</b>`, TEXT], html`<i>·</i>`)}`), `<b>${ONCE}</b><i>·</i>${ONCE}`);
  assert.equal(String(html`${join([TEXT, TEXT], ', ')}`), `${ONCE}, ${ONCE}`);
  assert.deepEqual(join([], ', '), []);
});

test('separated lists of store text are escaped once', T, async () => {
  const f = fixture();
  const snap = buildSnapshot(f.opts);
  const run = snap.runs.find((r) => !r.legacy && r.timeline.phases.some((p) => p.gates.length));
  for (const m of run.timeline.marks) if (m.kind === 'gate') m.label = TEXT;
  for (const r of snap.runs) for (const l of r.timeline?.lanes ?? []) l.title = TEXT; // the run a session works on, in words
  for (const p of run.timeline.phases) for (const g of p.gates) g.id = TEXT;
  const ses = snap.sessions.find((x) => x.live);
  ses.areas = [{ path: TEXT, edits: 2 }, { path: TEXT, edits: 1 }];
  ses.tool_errors = { [TEXT]: 3, Bash: 1 };
  for (const p of snap.projects) p.repos = [{ key: TEXT, name: `${TEXT}-remote` }, { key: TEXT, name: TEXT }];
  const { generated, ...rest } = lite(snap);
  Object.assign(S, { snap: { version: 'v1', generated, ...rest, error: null }, version: 'v1', details: true, recent: false, show: new Set(), page: {} }); // the fixture's clock is fixed: Now's "Recent only" would hide its sessions a day later
  S.sessions.clear();
  S.sessions.set(ses.id, ses);
  const outs = { stepper: stepper(run), gantt: stageGantt(run), session: await route(`#/s/${ses.id}`), project: await route('#/p/a'), now: await route('#/') };
  for (const [where, out] of Object.entries(outs)) {
    const text = String(out);
    assert.ok(text.includes(ONCE), `${where}: the text is there, escaped once`);
    assert.ok(!TWICE.test(text), `${where}: escaped twice near "${text.slice(Math.max(0, text.search(TWICE) - 40), text.search(TWICE) + 30)}"`);
  }
});
