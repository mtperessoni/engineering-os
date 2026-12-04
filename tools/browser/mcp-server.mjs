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

// A project adds what only the browser's launch can set, the way its specs' config does (a host rule for a login that
// accepts one origin, a proxy, a certificate rule, an init page): EOS_BROWSER_ARGS, @playwright/mcp flags as a JSON
// array or space-separated, and EOS_BROWSER_CONFIG, an @playwright/mcp config file. Only what breaks the defaults
// above is refused: a shared or persistent profile, a real browser attached, a network server, another output folder
// or config file, a tool that puts secrets in a result (storage, config) or reads files outside the workspace, a window
// the owner did not ask for. Every PLAYWRIGHT_MCP_* variable is refused, since the package reads them past the checks.
const REFUSED_FLAGS = {
  '--user-data-dir': 'a persistent profile is shared between sessions',
  '--profile-dir-name': 'a persistent profile is shared between sessions',
  '--shared-browser-context': 'clients would share one browser context',
  '--cdp-endpoint': 'it attaches to a real browser, with its own logins',
  '--cdp-header': 'it attaches to a real browser',
  '--extension': 'it attaches to the owner\'s browser',
  '--endpoint': 'it attaches to a browser outside this process',
  '--port': 'it serves the tool over the network instead of stdio',
  '--host': 'it serves the tool over the network instead of stdio',
  '--output-dir': 'the output folder is EOS_BROWSER_OUT, so housekeeping finds it',
  '--config': 'a second config file would win over the checked one: use EOS_BROWSER_CONFIG',
  '--allow-unrestricted-file-access': 'file:// and files outside the workspace would reach saved logins',
};
// Tool capabilities whose results carry secrets: the storage tools (cookies, storage values) and browser_get_config
// (the resolved config: secrets, proxy credentials, extra headers).
const SECRET_CAPS = /storage|config/i;
const REMOTE_DEBUGGING = /^--remote-debugging-(port|address|pipe)/i;

function extraFlags(raw) {
  if (!raw) return [];
  const t = raw.trim();
  return t.startsWith('[') ? JSON.parse(t).map(String) : t.split(/\s+/);
}

function checkConfig(file, env, readFile) {
  const text = String(readFile(file, 'utf8')).replace(/^﻿/, '');
  let c;
  try { c = JSON.parse(text); } catch { throw new Error(`EOS_BROWSER_CONFIG ${file} refused: JSON only, so the launcher can check it`); }
  const b = c.browser ?? {};
  const why = b.isolated === false ? 'browser.isolated is false'
    : b.userDataDir ? 'browser.userDataDir shares a profile'
    : b.cdpEndpoint || b.remoteEndpoint ? 'it attaches to a browser outside this process'
    : c.extension ? 'it attaches to the owner\'s browser'
    : c.sharedBrowserContext || b.sharedBrowserContext ? 'clients would share one browser context'
    : (b.launchOptions?.args ?? []).some((a) => REMOTE_DEBUGGING.test(a)) ? 'a remote debugging port opens the signed-in browser to other processes'
    : b.launchOptions?.headless === false && env.EOS_BROWSER_HEADED !== '1' ? 'it opens a window the owner did not ask for (EOS_BROWSER_HEADED=1)'
    : (c.capabilities ?? []).some((x) => SECRET_CAPS.test(x)) ? 'a tool would put cookies, storage values or the config\'s secrets in a result'
    : JSON.stringify(c).includes('"allowUnrestrictedFileAccess":true') ? 'file:// and files outside the workspace would reach saved logins'
    : c.server?.port || c.server?.host ? 'it serves the tool over the network instead of stdio'
    : c.outputDir ? 'the output folder is EOS_BROWSER_OUT, so housekeeping finds it'
    : '';
  if (why) throw new Error(`EOS_BROWSER_CONFIG ${file} refused: ${why}`);
}

export function serverArgs({ env = process.env, pid = process.pid, tmp = os.tmpdir(), readFile = fs.readFileSync } = {}) {
  for (const v of Object.keys(env)) if (/^PLAYWRIGHT_MCP_/i.test(v)) throw new Error(`${v} is set: use EOS_BROWSER_ARGS or EOS_BROWSER_CONFIG, which the launcher checks`);
  const out = env.EOS_BROWSER_OUT || path.join(tmp, 'eos', 'mcp', String(pid));
  const caps = ['testing'];
  const extra = [];
  const flags = extraFlags(env.EOS_BROWSER_ARGS);
  for (let i = 0; i < flags.length; i++) {
    const [raw, inline] = flags[i].split(/=(.*)/s);
    const flag = raw.toLowerCase();
    if (REFUSED_FLAGS[flag]) throw new Error(`EOS_BROWSER_ARGS ${flag} refused: ${REFUSED_FLAGS[flag]}`);
    if (flag === '--caps') {
      const value = inline ?? flags[++i] ?? '';
      if (SECRET_CAPS.test(value)) throw new Error(`EOS_BROWSER_ARGS --caps ${value} refused: the storage and config tools put cookies, storage values or secrets in a result`);
      caps.push(...value.split(',').filter(Boolean));
    } else if (flag !== '--isolated' && flag !== '--headless') extra.push(flags[i]);
  }
  const args = ['--isolated', `--caps=${[...new Set(caps)].join(',')}`, '--output-dir', out];
  if (env.EOS_BROWSER_HEADED !== '1') args.push('--headless');
  if (env.EOS_TEST_ID_ATTRIBUTE) args.push('--test-id-attribute', env.EOS_TEST_ID_ATTRIBUTE);
  if (env.EOS_BROWSER_CONFIG) {
    checkConfig(env.EOS_BROWSER_CONFIG, env, readFile);
    args.push('--config', env.EOS_BROWSER_CONFIG);
  }
  return [...args, ...extra];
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
    let args;
    try { args = serverArgs(); } catch (e) { console.error(`browser tool not started: ${e.message}`); process.exit(2); }
    const child = spawn(process.execPath, [ensureInstalled(), ...args], { stdio: 'inherit', windowsHide: true });
    for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => child.kill());
    child.on('exit', (code) => process.exit(code ?? 0));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
