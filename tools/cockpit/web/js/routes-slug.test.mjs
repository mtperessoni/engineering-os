// Owner, 2026-11-09: no address says a/b/c. A project is addressed by its main repository's folder; an old address
// by its id still opens. Offline, over the fixture snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { NOW, fixture } from '../../test/fixture.mjs';
import { buildSnapshot } from '../../model.mjs';
import { lite } from '../../serve.mjs';
import { redirectOf, route } from './routes.js';
import { anaHref } from './views/analytics.js';
import { S } from './state.js';
import { href } from './ui/parts.js';
import { costHref } from './ui/usage.js';

const T = { timeout: 20000 };
const f = fixture();
fs.writeFileSync(path.join(f.vault, 'projects/a/project.yaml'),
  'id: a\nrepos:\n  fe: { remote: "https://example.invalid/a/fe.git", paths: ["C:/src/shop-client"] }\nbindings:\n  tracker:\n    key_prefix: ABC\n');
const full = buildSnapshot(f.opts);
const { generated, ...rest } = lite(full);
const asked = [];
globalThis.fetch = async (url) => {
  const u = new URL(url, 'http://127.0.0.1');
  asked.push(u.pathname + u.search);
  const body = u.pathname === '/api/run' ? (({ dir, ...r }) => r)(full.runs.find((x) => x.id === u.searchParams.get('id'))) : null;
  return { ok: Boolean(body), status: body ? 200 : 404, json: async () => body ?? { error: 'none' } };
};
const realNow = Date.now;
const at = async (hash) => {
  Object.assign(S, { snap: { version: 'v1', generated, ...rest, error: null }, version: 'v1', details: false, page: {}, show: new Set(), q: '', adhoc: false, older: false, group: 'flow', project: 'all', repo: 'all', resolved: new Map(), recent: false });
  Date.now = () => NOW;
  try { return String(await route(hash)); } finally { Date.now = realNow; }
};

test('links name the folder, never the letter', T, async () => {
  await at('#/');
  assert.equal(href.project('a'), '#/p/shop-client');
  assert.equal(href.ticket('a', 'ABC-1'), '#/t/shop-client/ABC-1');
  assert.equal(costHref('a', 'ABC-1'), '#/c/shop-client/ABC-1');
  assert.equal(href.run('a/ABC-1/bug-resolution-r1'), '#/r/shop-client%2FABC-1%2Fbug-resolution-r1');
  assert.equal(href.project('zz'), '#/p/zz', 'a project the snapshot lacks keeps its id');
});

test('the folder opens the project, the ticket, its cost and its run; no link on them says /a/', T, async () => {
  for (const hash of ['#/p/shop-client', '#/t/shop-client/ABC-1', '#/r/shop-client%2FABC-1%2Fbug-resolution-r1']) {
    const page = await at(hash);
    // Plan 044 slice 3: Work's tabs list every project, the pseudo-project "No project" too; the page itself must resolve.
    assert.doesNotMatch(page.replace(/<nav class="ana-tabs section-tabs"[\s\S]*?<\/nav>/, ''), /No subject|No project/, hash);
    assert.doesNotMatch(page, /href="#\/[ptcr]\/a(\/|%2F|")/, `${hash}: a link with the letter`);
  }
  assert.match(await at('#/t/shop-client/ABC-1'), /ABC-1/);
  await at('#/c/shop-client/ABC-1');
  assert.ok(asked.includes('/api/task-cost?project=a&subject=ABC-1'), 'the cost page asks the server by the id');
});

test('review 1: Insights names the folder too, and an old address by id becomes the folder one', T, async () => {
  await at('#/');
  assert.equal(anaHref('', 'a'), '#/insights/overview/shop-client');
  assert.equal(anaHref('tasks', 'a'), '#/insights/tasks/shop-client');
  assert.doesNotMatch(await at('#/p/shop-client'), /href="#\/insights\/[a-z]+\/a"/, 'the project page links Insights by the folder');
  assert.equal(redirectOf('#/p/a'), '#/p/shop-client');
  assert.equal(redirectOf('#/t/a/ABC-1'), '#/t/shop-client/ABC-1');
  assert.equal(redirectOf('#/c/a/ABC-1'), '#/c/shop-client/ABC-1');
  assert.equal(redirectOf('#/r/a%2FABC-1%2Fbug-resolution-r1'), '#/r/shop-client%2FABC-1%2Fbug-resolution-r1');
  assert.equal(redirectOf('#/insights/tasks/a'), '#/insights/tasks/shop-client');
  assert.equal(redirectOf('#/t/shop-client/ABC-1'), null, 'already by the folder');
  assert.equal(redirectOf('#/p/zz'), null, 'a project the snapshot lacks');
  asked.length = 0;
  await at('#/insights/overview/shop-client').catch(() => {}); // the fake server has no analytics: only the request counts
  assert.ok(asked.some((u) => /^\/api\/analytics\?days=\d+&project=a$/.test(u)), `Insights asks the server by the id: ${asked}`);
});

test('an old address by the id still opens the same page', T, async () => {
  assert.equal(await at('#/t/a/ABC-1'), await at('#/t/shop-client/ABC-1'));
  assert.equal(await at('#/p/a'), await at('#/p/shop-client'));
  assert.equal(await at('#/r/a%2FABC-1%2Fbug-resolution-r1'), await at('#/r/shop-client%2FABC-1%2Fbug-resolution-r1'));
});
