#!/usr/bin/env node
// proc: background processes that record themselves (plan 064 slice 2, run contract §4b). Node, no dependencies.
//   node proc.mjs start <run> [--lines <file>] [--cwd <dir>] -- <command...>
//       starts the command hidden and detached ([R-OPS-03]), its output in <tmp>/eos/<run name>/proc-<pid>.txt, writes
//       the `process` line (`started`, pid, command) and prints the pid as its last word
//   node proc.mjs stop <run> --pid <n> [--lines <file>]    stops that process by PID ([R-OPS-01]) and writes `stopped`
//   node proc.mjs keep <run> --pid <n> [--command <text>] [--reason <text>] [--lines <file>]   writes `kept`
// A line goes to the ledger, or with --lines to a subagent's lines file. `stop` and `keep` take the command from the
// pid's `started` line (ledger or lines file). Exit 2 on a usage error, 125 on a tool failure.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { readLedger } from './ledger.mjs';
import { TOOL_ERROR, parseArgs, shellLine, tmpDir, writeLines } from './records.mjs';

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

/** Stop a process and its children by PID only. A pid already gone is not an error. */
function killPid(pid) {
  if (process.platform === 'win32') { spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }); return; }
  try { process.kill(-pid, 'SIGTERM'); } catch { try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ } }
}

function main(argv) {
  const [verb, ...rest] = argv;
  const { opt, pos, cmd } = parseArgs(rest);
  const [run] = pos;
  try {
    if (!['start', 'stop', 'keep'].includes(verb) || !run || !fs.existsSync(run)) { console.error(USAGE); return 2; }
    if (verb === 'start') {
      if (!cmd.length) { console.error(USAGE); return 2; }
      const command = shellLine(cmd);
      const out = path.join(tmpDir(run), `proc-${Date.now()}.txt`);
      const fd = fs.openSync(out, 'w');
      const child = spawn(command, { shell: true, detached: true, windowsHide: true, stdio: ['ignore', fd, fd], cwd: path.resolve(opt.cwd ?? process.cwd()) });
      fs.closeSync(fd);
      if (!child.pid) throw new Error(`could not start: ${command}`);
      child.on('error', () => {});
      child.unref();
      writeLines(run, [{ kind: 'process', entry: { command, event: 'started', pid: child.pid } }], opt.lines);
      console.log(`started: ${command} (output ${out}) · pid ${child.pid}`);
      return 0;
    }
    const pid = Number(opt.pid);
    if (!Number.isInteger(pid) || pid <= 0) { console.error(USAGE); return 2; }
    const command = opt.command ?? commandOf(run, pid, opt.lines) ?? `unknown (pid ${pid})`;
    if (verb === 'stop') killPid(pid);
    writeLines(run, [{ kind: 'process', entry: { command, event: verb === 'stop' ? 'stopped' : 'kept', pid, ...(opt.reason ? { reason: opt.reason } : {}) } }], opt.lines);
    console.log(`${verb === 'stop' ? 'stopped' : 'kept'}: pid ${pid} (${command})`);
    return 0;
  } catch (e) {
    console.error(`proc: ${e.message}`);
    return TOOL_ERROR;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
