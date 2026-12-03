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

// Review 1 of plan 071: two agents starting at once on a fresh machine must not install into the same folder.
test('the pinned package installs into a folder of its own, then is renamed into place; a finished install is kept', T, async () => {
  const fs = (await import('node:fs')).default;
  const os = (await import('node:os')).default;
  const { ensureInstalled } = await import('./mcp-server.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-mcp-install-'));
  const cliIn = (d) => path.join(d, 'node_modules', '@playwright', 'mcp', 'cli.js');
  const put = (d) => { fs.mkdirSync(path.dirname(cliIn(d)), { recursive: true }); fs.writeFileSync(cliIn(d), '//'); };
  try {
    const dir = path.join(root, 'a');
    const prefixes = [];
    assert.equal(ensureInstalled({ dir, install: (p) => { prefixes.push(p); put(p); return ''; } }), cliIn(dir));
    assert.notEqual(prefixes[0], dir, 'npm never writes into the final folder');
    assert.deepEqual(fs.readdirSync(root), ['a'], 'no partial folder is left');
    // Another process finished first: its install is kept and this one's partial folder removed.
    const dir2 = path.join(root, 'b');
    assert.equal(ensureInstalled({ dir: dir2, install: (p) => { put(p); put(dir2); return ''; } }), cliIn(dir2));
    assert.deepEqual(fs.readdirSync(root).sort(), ['a', 'b']);
    assert.throws(() => ensureInstalled({ dir: path.join(root, 'c'), install: () => 'npm ERR' }), /did not install/);
    assert.deepEqual(fs.readdirSync(root).sort(), ['a', 'b', 'c.install.log'], 'a failed install keeps its log, not its folder');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

// Review 2 of plan 071: Windows holds fresh files for a moment, and an older version left a folder without the package.
test('the rename is retried while Windows holds the files, and a folder left without the package is replaced', T, async () => {
  const fs = (await import('node:fs')).default;
  const os = (await import('node:os')).default;
  const { ensureInstalled } = await import('./mcp-server.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-mcp-retry-'));
  const cliIn = (d) => path.join(d, 'node_modules', '@playwright', 'mcp', 'cli.js');
  const put = (d) => { fs.mkdirSync(path.dirname(cliIn(d)), { recursive: true }); fs.writeFileSync(cliIn(d), '//'); };
  try {
    const dir = path.join(root, 'a');
    let calls = 0;
    const rename = (from, to) => { if (++calls < 3) throw Object.assign(new Error('busy'), { code: 'EPERM' }); fs.renameSync(from, to); };
    assert.equal(ensureInstalled({ dir, install: (p) => { put(p); return ''; }, rename, waitMs: 1 }), cliIn(dir));
    assert.equal(calls, 3);
    const stale = path.join(root, 'b');
    fs.mkdirSync(stale);
    fs.writeFileSync(path.join(stale, 'install.log'), 'npm ERR');
    assert.equal(ensureInstalled({ dir: stale, install: (p) => { put(p); return ''; }, waitMs: 1 }), cliIn(stale));
    assert.deepEqual(fs.readdirSync(root).sort(), ['a', 'b']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
