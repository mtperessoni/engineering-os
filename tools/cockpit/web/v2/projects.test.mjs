// @ts-check
// Plan 063 S5: the v2 Projects screen: each registered project's task source and repositories, connected or the steps
// left, its last connection test, and every store text escaped once (the cockpit's Rule 3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewProjects } from './projects.js';

const T = { timeout: 5000 };
const NOW = Date.parse('2026-11-24T12:00:00Z');
const EVIL = '<img src=x onerror=alert(1)>';
const snap = () => ({
  projects: [
    { id: 'shop', slug: 'shop-web', name: 'Shop web', registered: true, repos: [{ key: 'web', name: 'shop-web', host: 'bitbucket.org' }, { key: 'api', name: 'shop-api', host: null }] },
    { id: 'leg', slug: 'leg', name: EVIL, registered: true, repos: [] },
    { id: '_unregistered', slug: '_unregistered', name: null, registered: false, repos: [] },
  ],
  sources: [
    { project: 'shop', source: 'jira', state: 'ok', synced: '2026-11-24T11:50:00Z', error: null, where: 'acme.atlassian.net', steps: [], tasks: [{ id: 'SHOP-1' }], columns: [{ name: 'To Do', statuses: [] }], columns_error: null },
    { project: 'leg', source: 'clickup', state: 'not_connected', synced: null, error: 'not connected: set CU_TOKEN', where: null, steps: [{ done: true, text: 'Bind the tracker' }, { done: false, text: 'Set CU_TOKEN' }], tasks: [], columns: [], columns_error: null },
  ],
});

test('each registered project shows its source, where, state, columns and repositories; an unregistered one never', T, () => {
  const out = String(viewProjects({ snap: snap(), tests: {}, busy: null, now: NOW }));
  assert.match(out, /Shop web/);
  assert.match(out, /Jira/);
  assert.match(out, /acme\.atlassian\.net/);
  assert.match(out, /1 task\(s\)/);
  assert.match(out, /1 board column\(s\)/);
  assert.match(out, /shop-web/);
  assert.match(out, /shop-api/);
  assert.match(out, /shop-web<span class="v2-muted"> · bitbucket.org/, 'its review host');
  assert.match(out, /synced 10 min ago/);
  assert.doesNotMatch(out, /_unregistered/);
});

test('a source not connected lists the steps left, done ones marked', T, () => {
  const out = String(viewProjects({ snap: snap(), tests: {}, busy: null, now: NOW }));
  assert.match(out, /ClickUp/);
  assert.match(out, /not connected: set CU_TOKEN/);
  assert.match(out, /v2-step-done[^>]*>✓ Bind the tracker/);
  assert.match(out, /<li class="">Set CU_TOKEN/);
});

test('the test button per project, disabled while one runs, and the last answer of each check', T, () => {
  const tests = { shop: { project: 'shop', at: '2026-11-24T11:59:00Z', tracker: { ok: true, text: '3 task(s) read' }, review: { ok: false, text: `web: ${EVIL}` } } };
  const out = String(viewProjects({ snap: snap(), tests, busy: 'leg', now: NOW }));
  assert.match(out, /data-v2-test="shop"[^>]*disabled/);
  assert.match(out, /data-v2-test="leg"[^>]*disabled[^>]*>Testing…/);
  assert.match(out, /3 task\(s\) read/);
  assert.match(out, /v2-check-bad/);
  assert.match(out, /v2-check-ok/);
  assert.doesNotMatch(out, /<img src=x/, 'store text is escaped');
  assert.match(out, /&lt;img src=x/);
});

test('a test that could not run says why on its project', T, () => {
  const out = String(viewProjects({ snap: snap(), tests: { leg: { error: 'a connection test is already running' } }, busy: null, now: NOW }));
  assert.match(out, /a connection test is already running/);
});
