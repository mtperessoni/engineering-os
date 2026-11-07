// The page's render test: every route over the fixture snapshot renders without throwing, in calm and detailed
// mode, with every fold open; a store text carrying markup arrives escaped, and no markup is escaped twice.
// Offline: views are pure functions of the UI state; the detail API is answered from the snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../../test/fixture.mjs';
import { buildSnapshot } from '../../model.mjs';
import { analyticsOf } from '../../analytics.mjs';
import { lite } from '../../serve.mjs';
import { S } from './state.js';
import { route } from './routes.js';
import { rail } from './views/rail.js';

const T = { timeout: 20000 };
const EVIL = '<img src=x onerror=alert(1)>';
// A tag of the page's own markup, escaped: a value built as markup went through esc() a second time.
// An attribute fragment (data-tip="…") escaped the same way shows as name=&quot;.
const TWICE = /&lt;\/?(?:div|span|a|section|svg|button|p|b|i|li|ol|table|tr|td|th|details|summary|rect|path|text|line|em|small|h\d|dl|dt|dd|nav|option|article|strong|circle|g)[\s>&]|[\w-]=&quot;/;

function page() {
  const f = fixture();
  const snap = buildSnapshot(f.opts);
  // Store texts carrying markup, everywhere the page prints a name, a title or a sentence from a store.
  for (const s of snap.sessions) { s.title = `${EVIL} title`; s.name = `${EVIL} name`; if (s.last_text) s.last_text = `${EVIL} said`; for (const a of s.agents) a.desc = `${EVIL} agent`; }
  for (const r of snap.subjects) r.title = `${EVIL} subject`;
  for (const a of snap.alerts) a.title = `${EVIL} alert`;
  for (const r of snap.runs) { if (r.waiting) r.waiting.items = [`1. ${EVIL} choice`]; for (const e of r.evidence ?? []) e.claim = `${EVIL} claim`; }
  for (const p of snap.projects) p.name = `${EVIL} project`;
  const { generated, ...rest } = lite(snap);
  globalThis.fetch = async (url) => {
    const u = new URL(url, 'http://127.0.0.1');
    const body = u.pathname === '/api/session' ? snap.sessions.find((x) => x.id === u.searchParams.get('id'))
      : u.pathname === '/api/run' ? (({ dir, ...r }) => r)(snap.runs.find((x) => x.id === u.searchParams.get('id')))
        : u.pathname === '/api/analytics' ? analyticsOf(snap, { days: Number(u.searchParams.get('days')), now: f.opts.now }) : null;
    return { ok: Boolean(body), status: body ? 200 : 404, json: async () => body ?? { error: 'none' } };
  };
  return { f, snap, page: { version: 'v1', generated, ...rest, error: null } };
}

const { f, snap, page: P } = page();
const run = snap.runs.find((r) => r.waiting);
const HASHES = ['#/', '#/work', '#/alerts', '#/tokens', '#/analytics', '#/analytics/sessions', '#/analytics/tasks', '#/p/a', '#/t/a/ABC-1', '#/t/a/ABC-2',
  `#/r/${encodeURIComponent(run.id)}`, `#/s/${f.liveId}`, `#/s/${f.gId}`, '#/nothing-here'];

function check(where, out) {
  const text = String(out);
  assert.ok(text.length > 100, `${where}: rendered something`);
  assert.ok(!text.includes(EVIL), `${where}: a store text became markup`);
  const twice = TWICE.exec(text);
  assert.ok(!twice, `${where}: markup escaped twice near "${twice && text.slice(twice.index - 60, twice.index + 40)}"`);
  const dup = /<[a-z][^<>]*?\sclass="[^"]*"[^<>]*?\sclass="/i.exec(text);
  assert.ok(!dup, `${where}: a tag with two class attributes (the second is ignored): ${dup?.[0].slice(0, 100)}`);
  return text;
}

test('every route renders, calm and detailed, and store text never becomes markup', T, async () => {
  let seen = 0;
  for (const details of [false, true]) {
    Object.assign(S, { snap: P, version: P.version, details, adhoc: details, older: details, show: new Set(), page: {}, ana: null });
    S.runs.clear(); S.sessions.clear();
    if (details) for (const k of ['ticket-tech', 'evidence', 'files', 'mentioned', 'dormant', 'checks', ...snap.sessions.flatMap((x) => [`ran-${x.id}`, `msg-${x.id}`])]) S.show.add(k);
    for (const hash of HASHES) {
      const text = check(`${hash} details=${details}`, await route(hash));
      if (text.includes('&lt;img')) seen++;
    }
    const side = rail('#/');
    check('rail', side.nav);
    assert.ok(!String(side.options).includes(EVIL));
  }
  assert.ok(seen > 10, 'the poisoned texts reached the page, escaped');
});

test('the work board renders in every grouping', T, async () => {
  Object.assign(S, { snap: P, version: P.version, details: true, older: true, adhoc: true, page: {} });
  for (const group of ['status', 'project', 'kind', 'playbook', 'plan']) {
    S.group = group;
    check(`board by ${group}`, await route('#/work'));
  }
});
