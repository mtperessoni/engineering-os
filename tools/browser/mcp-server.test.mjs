// Plan 071 slice 1: the Playwright MCP every eos agent explores with is pinned, isolated and headless unless the
// owner asked to watch, and a saved login reaches it by file path only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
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

// 2026-12-04, the owner: the browser tool runs the way the project's specs do, for a project with a limit such as a
// login that accepts one origin only. A project adds what only the browser's launch can set; the launcher refuses only
// what breaks isolation, headless or the storage rule.
const env0 = { pid: 1, tmp: '/t' };
test('extra @playwright/mcp flags pass through, as a JSON array or space-separated; extra caps join the testing ones', T, () => {
  const a = serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: '["--ignore-https-errors","--proxy-server","http://p:1","--init-page","/x/setup.ts","--caps","vision"]' } });
  for (const f of ['--ignore-https-errors', '--proxy-server', 'http://p:1', '--init-page', '/x/setup.ts']) assert.ok(a.includes(f), f);
  assert.ok(a.includes('--caps=testing,vision'));
  assert.equal(a.filter((x) => x.startsWith('--caps')).length, 1, 'one caps flag');
  for (const f of ['--isolated', '--headless']) assert.ok(a.includes(f), `${f} stays`);
  const b = serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: '--ignore-https-errors --viewport-size 1280x720' } });
  assert.equal(b[b.indexOf('--viewport-size') + 1], '1280x720');
});

test('a flag that would share a profile, attach to a real browser, serve over the network or move the output is refused', T, () => {
  for (const f of ['--user-data-dir', '--cdp-endpoint', '--cdp-header', '--extension', '--shared-browser-context', '--endpoint', '--port', '--host', '--output-dir']) {
    assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: `${f} x` } }), new RegExp(f), f);
    assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: `${f}=x` } }), new RegExp(f), `${f}=`);
  }
  assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: '--caps storage' } }), /storage/);
});

test('a project config file passes as --config; one that turns off isolation or headless, or adds storage, is refused', T, () => {
  const files = {
    '/ok.json': { browser: { launchOptions: { args: ['--host-resolver-rules=MAP localhost:3000 127.0.0.1:3001'] } } },
    '/shared.json': { browser: { isolated: false } },
    '/profile.json': { browser: { userDataDir: '/p' } },
    '/cdp.json': { browser: { cdpEndpoint: 'http://127.0.0.1:9222' } },
    '/window.json': { browser: { launchOptions: { headless: false } } },
    '/storage.json': { capabilities: ['storage'] },
    '/net.json': { server: { port: 8931 } },
  };
  const readFile = (p) => JSON.stringify(files[p.replaceAll('\\', '/')]);
  const a = serverArgs({ ...env0, env: { EOS_BROWSER_CONFIG: '/ok.json' }, readFile });
  assert.equal(a[a.indexOf('--config') + 1], '/ok.json');
  for (const f of ['/shared.json', '/profile.json', '/cdp.json', '/window.json', '/storage.json', '/net.json']) {
    assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_CONFIG: f }, readFile }), /EOS_BROWSER_CONFIG/, f);
  }
  assert.ok(serverArgs({ ...env0, env: { EOS_BROWSER_CONFIG: '/window.json', EOS_BROWSER_HEADED: '1' }, readFile }).includes('--config'), 'a window only when the owner asked');
});

test("the package's own environment variables cannot get around the checks: every PLAYWRIGHT_MCP_* is refused", T, () => {
  for (const v of ['PLAYWRIGHT_MCP_USER_DATA_DIR', 'PLAYWRIGHT_MCP_CDP_ENDPOINT', 'PLAYWRIGHT_MCP_CDP_HEADERS', 'PLAYWRIGHT_MCP_EXTENSION', 'PLAYWRIGHT_MCP_EXTENSION_TOKEN', 'PLAYWRIGHT_MCP_SHARED_BROWSER_CONTEXT', 'PLAYWRIGHT_MCP_CONFIG', 'PLAYWRIGHT_MCP_CAPS', 'PLAYWRIGHT_MCP_PORT', 'PLAYWRIGHT_MCP_PROFILE_DIR_NAME']) {
    assert.throws(() => serverArgs({ ...env0, env: { [v]: 'x' } }), new RegExp(v), v);
  }
});

// Review 1 of the flexible launcher.
test('a second config file, the config tool and unrestricted file access are refused; so is a refused flag in any case or as a value', T, () => {
  assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: '--config /other.json' } }), /--config/, 'a later --config would win over the checked one');
  assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: '--caps config' } }), /config/, 'browser_get_config returns secrets and proxy credentials');
  assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: '--caps=vision,Storage' } }), /storage/i);
  assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: '--allow-unrestricted-file-access' } }), /--allow-unrestricted-file-access/);
  assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: '--USER-DATA-DIR /p' } }), /--user-data-dir/);
  assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_ARGS: '["--proxy-server","--user-data-dir","/p"]' } }), /--user-data-dir/);
});

test('a config with a remote debugging port, a shared context, the config tool or unrestricted file access is refused; a BOM is fine, non-JSON is named', T, () => {
  const files = {
    '/debug.json': { browser: { launchOptions: { args: ['--remote-debugging-port=9222'] } } },
    '/shared.json': { sharedBrowserContext: true },
    '/configcap.json': { capabilities: ['config'] },
    '/files.json': { allowUnrestrictedFileAccess: true },
  };
  const readFile = (p) => {
    const k = p.replaceAll('\\', '/');
    if (k === '/bom.json') return '﻿' + JSON.stringify({ browser: { launchOptions: { args: ['--lang=pt-BR'] } } });
    if (k === '/ini.ini') return 'browser.isolated=false';
    return JSON.stringify(files[k]);
  };
  for (const f of Object.keys(files)) assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_CONFIG: f }, readFile }), /EOS_BROWSER_CONFIG/, f);
  assert.ok(serverArgs({ ...env0, env: { EOS_BROWSER_CONFIG: '/bom.json' }, readFile }).includes('--config'));
  assert.throws(() => serverArgs({ ...env0, env: { EOS_BROWSER_CONFIG: '/ini.ini' }, readFile }), /JSON only/);
});

test('a refused option stops the start with exit 2 and the reason, before anything installs', { timeout: 15000 }, () => {
  const launcher = path.join(import.meta.dirname, 'mcp-server.mjs');
  for (const env of [{ EOS_BROWSER_ARGS: '[not json' }, { EOS_BROWSER_CONFIG: path.join(import.meta.dirname, 'no-such-config.json') }, { EOS_BROWSER_ARGS: '--user-data-dir /p' }]) {
    const r = spawnSync(process.execPath, [launcher], { env: { ...process.env, ...env }, encoding: 'utf8', windowsHide: true, input: '' });
    assert.equal(r.status, 2, JSON.stringify(env));
    assert.match(r.stderr, /browser tool not started: /);
  }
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
