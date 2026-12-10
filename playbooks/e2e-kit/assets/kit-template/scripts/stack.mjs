#!/usr/bin/env node
// `npm run stack -- up|down|status`: the stack contract the project fills in `stack.config.json` (or the file named by
// `--config`), so a run starts the stack from one command instead of rediscovering it (plan 079 B5).
//  - Every process starts hidden (windowsHide, detached, output to a log file under E2E_STATE_DIR), never in a window and
//    never with a redirect the shell can hang on.
//  - Readiness is polled by URL, within a bound. A process that does not become ready is stopped with the others this
//    invocation started, and the log's path is printed.
//  - The PIDs are kept in `<E2E_STATE_DIR>/stack.json`; `down` stops those PIDs and their children, never a process by
//    image name, so another session's work is never touched (R-OPS-01).
//   node scripts/stack.mjs up | down | status [--config <file>] [--json]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const KIT = path.resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const flag = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
const command = argv[0];
const CONFIG = path.resolve(flag('--config') ?? path.join(KIT, 'stack.config.json'));
const STATE_DIR = process.env.E2E_STATE_DIR ?? path.join(os.tmpdir(), 'eos', 'e2e-kit', process.env.E2E_PROJECT ?? '{project}');
const STATE_FILE = path.join(STATE_DIR, 'stack.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadConfig() {
  if (!fs.existsSync(CONFIG)) throw new Error(`no stack config at ${CONFIG}: copy stack.config.json from the template and fill it`);
  const cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  const list = cfg.processes ?? [];
  for (const p of list) if (!p.name || !p.command) throw new Error(`stack config: every process needs a name and a command (${JSON.stringify(p)})`);
  return { list, unset: cfg.unsetEnv ?? ['PORT'] };
}
const readState = () => (fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : { processes: [] });
function writeState(state) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  if (!state.processes.length) fs.rmSync(STATE_FILE, { force: true });
  else fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}
function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
}
/**
 * What identifies the process behind a PID: its start time on Windows, its start time and command line elsewhere. A PID the
 * system reused after a reboot has another identity, so it is never mistaken for the process this state file recorded.
 */
function identities(pids) {
  const ids = [...new Set(pids.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  const out = new Map();
  if (!ids.length) return out;
  // One lookup for all the PIDs, never one process per PID (a PowerShell start is slow on Windows).
  if (process.env.E2E_STACK_LOG_LOOKUPS) fs.appendFileSync(process.env.E2E_STACK_LOG_LOOKUPS, `lookup ${ids.length} pid(s)\n`);
  if (process.platform === 'win32') {
    const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', `Get-Process -Id ${ids.join(',')} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id)|$($_.StartTime.ToUniversalTime().ToString('o'))" }`], { encoding: 'utf8', windowsHide: true });
    for (const line of (r.stdout ?? '').split(/\r?\n/)) {
      const m = /^(\d+)\|(.+)$/.exec(line.trim());
      if (m) out.set(Number(m[1]), m[2]);
    }
  } else {
    const r = spawnSync('ps', ['-o', 'pid=,lstart=,command=', '-p', ids.join(',')], { encoding: 'utf8', windowsHide: true });
    for (const line of (r.stdout ?? '').split(/\r?\n/)) {
      const m = /^\s*(\d+)\s+(\S.*)$/.exec(line);
      if (m) out.set(Number(m[1]), m[2].trim());
    }
  }
  return out;
}
/**
 * A check for a set of recorded processes, made from one identity lookup: true for a process that is still the one this file
 * recorded. A record with no identity, or one whose PID now has another identity, is never verified.
 */
function verifier(entries) {
  const found = identities(entries.filter((e) => alive(e.pid)).map((e) => e.pid));
  return (e) => alive(e.pid) && Boolean(e.identity) && found.get(Number(e.pid)) === e.identity;
}
/** Readiness: any answer below 500 from the URL. A refused connection or a timeout is "not yet". */
async function ready(url) {
  if (!url) return true;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return res.status < 500;
  } catch {
    return false;
  }
}
function envFile(file) {
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#')) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}
function childEnv(p, unset) {
  const env = { ...process.env };
  for (const k of unset) delete env[k];
  const dir = path.dirname(CONFIG);
  for (const f of p.envFiles ?? []) {
    const file = path.resolve(dir, f);
    if (!fs.existsSync(file)) throw new Error(`${p.name}: env file ${file} does not exist`);
    Object.assign(env, envFile(file));
  }
  return { ...env, ...(p.env ?? {}) };
}
/** Stops one process and its children by PID. Windows: taskkill /PID /T; elsewhere the detached process group. */
async function stopPid(pid) {
  if (!alive(pid)) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else {
    try { process.kill(-pid, 'SIGTERM'); } catch { try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ } }
    for (let i = 0; i < 20 && alive(pid); i += 1) await sleep(250);
    if (alive(pid)) try { process.kill(-pid, 'SIGKILL'); } catch { /* gone */ }
  }
  for (let i = 0; i < 20 && alive(pid); i += 1) await sleep(250);
}
function start(p, unset) {
  const logDir = path.join(STATE_DIR, 'stack');
  fs.mkdirSync(logDir, { recursive: true });
  const log = path.join(logDir, `${p.name}.log`);
  const fd = fs.openSync(log, 'a');
  return new Promise((resolve, reject) => {
    const child = spawn(p.command, p.args ?? [], {
      cwd: path.resolve(path.dirname(CONFIG), p.cwd ?? '.'),
      env: childEnv(p, unset),
      detached: true,
      windowsHide: true,
      shell: p.shell === true,
      stdio: ['ignore', fd, fd],
    });
    child.once('error', (e) => {
      fs.closeSync(fd);
      reject(e);
    });
    child.once('spawn', () => {
      child.unref();
      fs.closeSync(fd);
      resolve({ name: p.name, pid: child.pid, identity: identities([child.pid]).get(child.pid) ?? null, log, ready: p.ready ?? null, port: p.port ?? null, startedAt: new Date().toISOString() });
    });
  });
}

async function up() {
  const { list, unset } = loadConfig();
  const state = readState();
  const started = [];
  const same = verifier(state.processes);
  for (const p of list) {
    const recorded = state.processes.find((x) => x.name === p.name);
    let entry = recorded && same(recorded) ? recorded : undefined;
    if (entry) console.log(`${p.name}: already running (pid ${entry.pid})`);
    else {
      // A record whose PID is live but whose identity cannot be confirmed may be this process: a second copy would be an orphan.
      if (recorded && alive(recorded.pid)) {
        await abort(started, state, `${p.name}: pid ${recorded.pid} is recorded as running but its identity cannot be confirmed; not starting a second copy (check it, then \`down --forget-unverified\`)`);
        return 1;
      }
      state.processes = state.processes.filter((x) => x.name !== p.name);
      try {
        entry = await start(p, unset);
      } catch (e) {
        await abort(started, state, `${p.name}: could not start: ${e.message}`);
        return 1;
      }
      state.processes.push(entry);
      started.push(entry);
      writeState(state);
      console.log(`${p.name}: started (pid ${entry.pid}), log ${entry.log}`);
    }
    const bound = p.readyTimeoutMs ?? 60000;
    const deadline = Date.now() + bound;
    let ok = await ready(p.ready);
    while (!ok && Date.now() < deadline && alive(entry.pid)) {
      await sleep(p.readyIntervalMs ?? 500);
      ok = await ready(p.ready);
    }
    if (!ok) {
      await abort(started, state, `${p.name}: ${alive(entry.pid) ? `not ready at ${p.ready} within ${bound} ms` : 'exited before it was ready'}; log ${entry.log}`);
      return 1;
    }
    console.log(`${p.name}: ready${p.ready ? ` (${p.ready})` : ''}`);
  }
  return 0;
}
/** A failed `up` leaves nothing it started running. */
async function abort(started, state, message) {
  // These are the processes this very call started, so their PIDs are ours: stopped by PID, whatever an identity lookup says.
  for (const e of [...started].reverse()) await stopPid(e.pid);
  const alone = started.filter((e) => alive(e.pid));
  state.processes = state.processes.filter((x) => !started.some((s) => s.pid === x.pid) || alone.some((s) => s.pid === x.pid));
  writeState(state);
  console.error(message);
  for (const e of alone) console.error(`${e.name}: pid ${e.pid} did not stop; its record is kept`);
}
async function down() {
  const state = readState();
  if (!state.processes.length) console.log('stack: nothing recorded as running');
  const left = [];
  const ok = verifier(state.processes);
  for (const e of [...state.processes].reverse()) {
    if (!alive(e.pid)) console.log(`${e.name}: stopped (pid ${e.pid})`);
    else if (!ok(e)) {
      // A live PID whose identity cannot be confirmed is never signalled, and its record stays until the owner gives it up.
      if (argv.includes('--forget-unverified')) console.log(`${e.name}: pid ${e.pid} is not the recorded process; record dropped, not signalled`);
      else {
        left.push(e);
        console.log(`${e.name}: pid ${e.pid} is not the recorded process; not signalled (record kept: check it, then \`down --forget-unverified\`)`);
      }
    } else {
      await stopPid(e.pid);
      if (alive(e.pid)) left.push(e);
      console.log(`${e.name}: ${alive(e.pid) ? `pid ${e.pid} did not stop` : `stopped (pid ${e.pid})`}`);
    }
  }
  writeState({ processes: left });
  return left.length ? 1 : 0;
}
async function status() {
  const { list } = loadConfig();
  const state = readState();
  const rows = [];
  const ok = verifier(state.processes);
  for (const p of list) {
    const e = state.processes.find((x) => x.name === p.name);
    const running = Boolean(e && ok(e));
    rows.push({ name: p.name, pid: e?.pid ?? null, running, ready: running ? await ready(p.ready) : false, url: p.ready ?? null, port: p.port ?? null });
  }
  if (argv.includes('--json')) console.log(JSON.stringify(rows));
  else for (const r of rows) console.log(`${r.name}: ${r.running ? `running (pid ${r.pid})${r.ready ? ', ready' : ', not ready'}` : 'stopped'}${r.url ? ` ${r.url}` : ''}${r.port ? ` port ${r.port}` : ''}`);
  if (!rows.length) console.log('stack: no process in the config');
  return rows.length && rows.every((r) => r.running && r.ready) ? 0 : 1;
}

if (!['up', 'down', 'status'].includes(command)) {
  console.log('usage: npm run stack -- up | down [--forget-unverified] | status [--config <file>] [--json]');
  process.exit(command ? 1 : 0);
}
try {
  process.exit(await { up, down, status }[command]());
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
