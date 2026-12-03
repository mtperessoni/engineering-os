#!/usr/bin/env node
// The Playwright MCP every eos agent explores with (plan 071): a pinned version, an in-memory profile per process
// (`--isolated`, so parallel agents and sessions never share a browser), headless unless the owner asked to watch
// (EOS_BROWSER_HEADED=1, R-OPS-03), the testing tools on (locators, visible checks) and the storage tools off (they
// read cookies and storage values into the context), and its files under <tmp>/eos/mcp/<pid>.
// An agent file starts it through EOS_CORE, since agent frontmatter does not expand variables:
//   command: node, args: ["-e", "import(require('node:url').pathToFileURL(process.env.EOS_CORE+'/tools/browser/mcp-server.mjs')).then(m=>m.main())"]
//   node tools/browser/mcp-server.mjs                      the stdio MCP server (stdout is the protocol)
//   node tools/browser/mcp-server.mjs --install            install the pinned package once, print its path
//   node tools/browser/mcp-server.mjs --login-code <state.json> [<session.js>]
//                                                          the browser_run_code_unsafe code that loads a saved login
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

// Pinned: the version proven on this machine (plan 071 slice 1 probe); a bump reruns that probe.
export const MCP_VERSION = '0.0.83';

export function serverArgs({ env = process.env, pid = process.pid, tmp = os.tmpdir() } = {}) {
  const out = env.EOS_BROWSER_OUT || path.join(tmp, 'eos', 'mcp', String(pid));
  const args = ['--isolated', '--caps=testing', '--output-dir', out];
  if (env.EOS_BROWSER_HEADED !== '1') args.push('--headless');
  if (env.EOS_TEST_ID_ATTRIBUTE) args.push('--test-id-attribute', env.EOS_TEST_ID_ATTRIBUTE);
  return args;
}

export function installDir({ cache = process.env.LOCALAPPDATA || path.join(os.homedir(), '.cache') } = {}) {
  return path.join(cache, 'eos', 'playwright-mcp', MCP_VERSION);
}

/** Code for `browser_run_code_unsafe`: it loads a saved login by path, so no cookie or token enters a tool call.
 * `browser_set_storage_state` refuses a file outside the workspace roots, where saved logins never live. */
export function loginCode({ state, session }) {
  const lines = [`await page.context().setStorageState(${JSON.stringify(state)});`];
  if (session) lines.push(`await page.context().addInitScript({ path: ${JSON.stringify(session)} });`);
  return `async (page) => { ${lines.join(' ')} }`;
}

// npm is a .cmd on Windows, so it needs the shell; the arguments are fixed. Its output is returned for a file:
// stdout is the protocol.
function npmInstall(prefix) {
  const r = spawnSync(`npm install --prefix "${prefix}" --no-audit --no-fund @playwright/mcp@${MCP_VERSION}`, {
    shell: true, windowsHide: true, encoding: 'utf8',
  });
  return `${r.stdout ?? ''}${r.stderr ?? ''}`;
}

/** Installs into a folder of its own, then renames it into place, so two agents starting at once on a fresh machine
 * never write into the same folder or leave a half install that a later start would accept. A first start installs
 * (about a minute); `--install` does it ahead of time. */
export function ensureInstalled({ dir = installDir(), install = npmInstall, rename = fs.renameSync, waitMs = 500 } = {}) {
  const cliIn = (d) => path.join(d, 'node_modules', '@playwright', 'mcp', 'cli.js');
  if (fs.existsSync(cliIn(dir))) return cliIn(dir);
  // A folder without the package (an older version created it before installing) would block the rename for ever.
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  const partial = `${dir}.partial-${process.pid}`;
  fs.mkdirSync(partial, { recursive: true });
  const output = install(partial) ?? '';
  try {
    if (!fs.existsSync(cliIn(partial))) {
      const log = `${dir}.install.log`;
      fs.writeFileSync(log, output);
      throw new Error(`@playwright/mcp@${MCP_VERSION} did not install; see ${log}`);
    }
    fs.writeFileSync(path.join(partial, 'install.log'), output);
    // Windows may hold files npm has just written (antivirus, indexer): a few tries, with a short wait.
    for (let attempt = 1; ; attempt++) {
      try {
        rename(partial, dir);
        break;
      } catch (e) {
        if (fs.existsSync(cliIn(dir))) break; // another start finished first: its install is kept
        if (attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, waitMs * attempt);
      }
    }
  } finally {
    // Never throws: a partial folder left behind is pruned later, and must not hide an install that is ready.
    try { fs.rmSync(partial, { recursive: true, force: true, maxRetries: 3 }); } catch {}
  }
  return cliIn(dir);
}

export function main(argv = process.argv.slice(2)) {
  if (argv[0] === '--install') {
    console.log(ensureInstalled());
  } else if (argv[0] === '--login-code') {
    if (!argv[1]) { console.error('usage: --login-code <state.json> [<session.js>]'); process.exit(2); }
    console.log(loginCode({ state: path.resolve(argv[1]), session: argv[2] && path.resolve(argv[2]) }));
  } else {
    const child = spawn(process.execPath, [ensureInstalled(), ...serverArgs()], { stdio: 'inherit', windowsHide: true });
    for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill());
    child.on('exit', (code) => process.exit(code ?? 0));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
