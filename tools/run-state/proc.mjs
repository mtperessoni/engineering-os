#!/usr/bin/env node
// proc: background processes that record themselves (plan 064 slice 2, run contract §4b). Node, no dependencies.
//   node proc.mjs start <run> [--lines <file>] [--cwd <dir>] -- <command...>
//       starts the command hidden ([R-OPS-03]) behind a hidden detached node launcher (the recorded pid): a detached
//       cmd.exe would give its command no console and a node or npm in it a visible window, and a command that is not detached
//       dies with its starter on Windows. Its output in <tmp>/eos/<run name>/proc-<n>.txt, writes the `process` line (`started`, pid, command) and prints
//       the pid as its last word
//   node proc.mjs stop <run> --pid <n> [--lines <file>]    stops that process by PID ([R-OPS-01]) and writes `stopped`
//       only once it is gone. It refuses (exit 1, nothing stopped, no line) a pid with no `started` line in this run, or whose
//       live command line does not hold the recorded command (the pid was reused, or is another session's): resume.md.
//   node proc.mjs keep <run> --pid <n> [--command <text>] [--reason <text>] [--lines <file>]   writes `kept`
// A line goes to the ledger, or with --lines to a subagent's lines file. `stop` and `keep` take the command from the
// pid's `started` line (ledger or lines file). Exit 2 on a usage error, 125 on a tool failure.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { readLedger } from './ledger.mjs';
import { TOOL_ERROR, backgroundOptions, commandOptions, parseArgs, shellLine, tmpDir, writeLines } from './records.mjs';

const USAGE = 'usage: proc.mjs start <run> [--lines <file>] [--cwd <dir>] -- <command...> | stop <run> --pid <n> [--lines <file>] | keep <run> --pid <n> [--command <text>] [--reason <text>] [--lines <file>]';

/** The command a pid was started with: its newest `started` line in the ledger, else in the lines file. */
function commandOf(run, pid, linesFile) {
  const rows = [];
  try { rows.push(...readLedger(path.resolve(run)).entries.filter((e) => e.kind === 'process' && e.event === 'started')); } catch { /* no ledger yet */ }
  if (linesFile && fs.existsSync(linesFile)) {
    for (const l of fs.readFileSync(linesFile, 'utf8').split('\n')) {
      const m = /^process (\{.*\})$/.exec(l.trim());
      try { if (m) { const o = JSON.parse(m[1]); if (o.event === 'started') rows.push(o); } } catch { /* a malformed row is the append's to refuse */ }
    }
  }
  return rows.filter((r) => r.pid === pid).at(-1)?.command;
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const squash = (t) => t.replace(/["'\\]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

/** The command line a live pid runs ('' when it cannot be read). */
function liveCommand(pid) {
  const r = process.platform === 'win32'
    ? spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`], { encoding: 'utf8', windowsHide: true, timeout: 30000 })
    : spawnSync('ps', ['-o', 'args=', '-p', String(pid)], { encoding: 'utf8', windowsHide: true, timeout: 10000 });
  return r.status === 0 ? r.stdout.trim() : '';
}

/** Stop a process and its children by PID only; true once the pid is gone (a pid already gone is not an error). */
function killPid(pid) {
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
  else { try { process.kill(-pid, 'SIGTERM'); } catch { try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ } } }
  for (let i = 0; i < 30 && alive(pid); i++) sleep(100);
  if (alive(pid) && process.platform !== 'win32') { try { process.kill(-pid, 'SIGKILL'); } catch { try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ } } for (let i = 0; i < 20 && alive(pid); i++) sleep(100); }
  return !alive(pid);
}

/** The launcher `start` runs (internal): the command through the shell, hidden, its output in --out; ends with it. */
function launch(opt, command) {
  if (!opt.out || !command) return 2;
  const fd = fs.openSync(opt.out, 'a');
  const child = spawn(command, commandOptions({ stdio: ['ignore', fd, fd], cwd: opt.cwd ?? process.cwd(), windowsHide: true }));
  child.on('error', () => process.exit(127));
  child.on('exit', (code) => process.exit(code ?? 1));
  return undefined;
}

function main(argv) {
  const [verb, ...rest] = argv;
  const { opt, pos, cmd } = parseArgs(rest);
  const [run] = pos;
  try {
    if (verb === 'launch') return launch(opt, cmd[0]);
    if (!['start', 'stop', 'keep'].includes(verb) || !run || !fs.existsSync(run)) { console.error(USAGE); return 2; }
    if (verb === 'start') {
      if (!cmd.length) { console.error(USAGE); return 2; }
      const command = shellLine(cmd);
      const out = path.join(tmpDir(run), `proc-${Date.now()}.txt`);
      fs.closeSync(fs.openSync(out, 'w'));
      const child = spawn(process.execPath, [import.meta.filename, 'launch', '--out', out, '--cwd', path.resolve(opt.cwd ?? process.cwd()), '--', command], backgroundOptions({ stdio: 'ignore', windowsHide: true }));
      child.on('error', () => {});
      if (!child.pid) throw new Error(`could not start: ${command}`);
      child.unref();
      writeLines(run, [{ kind: 'process', entry: { command, event: 'started', pid: child.pid } }], opt.lines);
      console.log(`started: ${command} (output ${out}) · pid ${child.pid}`);
      return 0;
    }
    const pid = Number(opt.pid);
    if (!Number.isInteger(pid) || pid <= 0) { console.error(USAGE); return 2; }
    const started = commandOf(run, pid, opt.lines);
    if (verb === 'stop') {
      if (started === undefined) { console.error(`proc: refused: no \`started\` line for pid ${pid} in this run${opt.lines ? ' or its lines file' : ''}; a pid this run did not start is never stopped`); return 1; }
      if (alive(pid)) {
        const live = liveCommand(pid);
        if (!live || !squash(live).includes(squash(started))) { console.error(`proc: refused: pid ${pid} is not running the recorded command (${started}); its command line is ${live ? JSON.stringify(live.slice(0, 200)) : 'unreadable'}`); return 1; }
        if (!killPid(pid)) { console.error(`proc: pid ${pid} (${started}) is still running after the kill; no line written`); return 1; }
      }
    }
    const command = verb === 'stop' ? started : opt.command ?? started ?? `unknown (pid ${pid})`;
    writeLines(run, [{ kind: 'process', entry: { command, event: verb === 'stop' ? 'stopped' : 'kept', pid, ...(opt.reason ? { reason: opt.reason } : {}) } }], opt.lines);
    console.log(`${verb === 'stop' ? 'stopped' : 'kept'}: pid ${pid} (${command})`);
    return 0;
  } catch (e) {
    console.error(`proc: ${e.message}`);
    return TOOL_ERROR;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) { const code = main(process.argv.slice(2)); if (code !== undefined) process.exitCode = code; }
