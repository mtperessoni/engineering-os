// Plan 071 slice 1: the Playwright MCP every eos agent explores with is pinned, isolated and headless unless the
// owner asked to watch, and a saved login reaches it by file path only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { MCP_VERSION, serverArgs, installDir, loginCode } from './mcp-server.mjs';

const T = { timeout: 5000 };

test('pinned, isolated, headless, the testing caps without the storage ones, a per-process output folder', T, () => {
  const a = serverArgs({ env: {}, pid: 42, tmp: '/t' });
  assert.match(MCP_VERSION, /^\d+\.\d+\.\d+$/);
  for (const f of ['--isolated', '--headless', '--caps=testing']) assert.ok(a.includes(f), f);
  assert.ok(!a.join(' ').includes('storage'), 'the storage caps read cookie and storage values into the context');
  assert.equal(a[a.indexOf('--output-dir') + 1], path.join('/t', 'eos', 'mcp', '42'));
});

test('headed only when the owner asked to watch (EOS_BROWSER_HEADED=1); isolated either way', T, () => {
  const a = serverArgs({ env: { EOS_BROWSER_HEADED: '1' }, pid: 1, tmp: '/t' });
  assert.ok(!a.includes('--headless'));
  assert.ok(a.includes('--isolated'));
  assert.ok(serverArgs({ env: { EOS_BROWSER_HEADED: 'yes' }, pid: 1, tmp: '/t' }).includes('--headless'), 'only the exact value 1 opens a window');
});

test('an explicit output folder and test id attribute pass through', T, () => {
  const a = serverArgs({ env: { EOS_BROWSER_OUT: '/o', EOS_TEST_ID_ATTRIBUTE: 'data-test' }, pid: 1, tmp: '/t' });
  assert.equal(a[a.indexOf('--output-dir') + 1], '/o');
  assert.equal(a[a.indexOf('--test-id-attribute') + 1], 'data-test');
});

test('the pinned package installs once per version under the cache folder', T, () => {
  assert.equal(installDir({ cache: '/c' }), path.join('/c', 'eos', 'playwright-mcp', MCP_VERSION));
});

test('the login code names only file paths, never a value', T, () => {
  const code = loginCode({ state: 'C:\\s\\qa.json', session: 'C:\\s\\qa.session.js' });
  assert.match(code, /^async \(page\) => \{/);
  assert.ok(code.includes('setStorageState("C:\\\\s\\\\qa.json")'));
  assert.ok(code.includes('addInitScript({ path: "C:\\\\s\\\\qa.session.js" })'));
  assert.ok(!loginCode({ state: '/s/qa.json' }).includes('addInitScript'), 'no session file, no init script');
});
