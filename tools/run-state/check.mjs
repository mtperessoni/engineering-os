#!/usr/bin/env node
// check: a command that records itself (plan 064 slice 2, run contract §4b). Node, no dependencies.
//   node check.mjs <run> --id <evidence id> [--lines <file>] [--kind check] [--cwd <repo>] [--claim <text>]
//                  [--expect-fail] [--background] [--step <id> [--next <id>] [--result <r>]] -- <command...>
//     runs the command (hidden window, [R-OPS-03]) with its raw output in <tmp>/eos/<run name>/<id>.txt, prints the exit
//     code, the counts it can parse (jest, vitest, playwright, node:test, tsc, eslint) and at most 20 failure lines, and
//     writes the `evidence` line itself (status from the exit code, artifact `digest: <command>`, command, exit_code,
//     counts, tree) to the ledger, or with --lines to a subagent's lines file. The exit code is the command's; 125 is
//     this tool's own failure. --expect-fail records a red run (exit != 0) as confirmed. --step also writes the step line.
//     The command runs with bash when it is installed (Git Bash on Windows), so `VAR=1 cmd` and `&&` mean the same on
//     every machine; else with the platform shell (cmd.exe on Windows).
//     --background starts the same check hidden and returns at once, with the `process` line (`started`, the pid) written;
//     when the command ends the check writes its `evidence` line and the process's `stopped` line in one append, so a long
//     suite runs once and is recorded once. Wait with `ledger.mjs has <run> --kind evidence --id <id>`; the tree it records
//     is the one at the start.
//   node check.mjs --same <run> --tree [--cwd <repo>] -- <command...>
//     exit 0 and the id when the newest line of the same command on the current tree (its content: `git write-tree` of
//     HEAD plus the working folder through a temporary index) passed, else 1; a commit that changes no file keeps the tree.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { readLedger } from './ledger.mjs';
import { TOOL_ERROR, backgroundOptions, parseArgs, shellLine, tmpDir, treeOf, writeLines, stepItem } from './records.mjs';
export { treeOf };

const USAGE = 'usage: check.mjs <run> --id <evidence id> [--lines <file>] [--kind <evidence kind>] [--cwd <repo>] [--claim <text>] [--expect-fail] [--background] [--step <id> [--next <id>]] -- <command...> | check.mjs --same <run> --tree [--cwd <repo>] -- <command...> (the command runs in Git Bash or bash when installed, else in cmd.exe or sh; EOS_CHECK_SHELL=platform forces the platform shell)';
// eslint-disable-next-line no-control-regex
const stripAnsi = (t) => t.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');
const num = (m, w) => { const x = new RegExp(`(\\d+) ${w}\\b`).exec(m); return x ? Number(x[1]) : undefined; };
const pick = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** The counts a test, type or lint reporter prints; {} when none is recognised. Key order: tool first. */
export function parseCounts(raw) {
  const t = stripAnsi(raw); let m;
  if ((m = /^(?:#|ℹ) tests (\d+)/m.exec(t))) {
    const g = (n) => { const x = new RegExp(`^(?:#|ℹ) ${n} (\\d+)`, 'm').exec(t); return x ? Number(x[1]) : undefined; };
    return pick({ tool: 'node:test', total: Number(m[1]), passed: g('pass'), failed: g('fail'), skipped: g('skipped') });
  }
  if ((m = /^Tests:\s+(.*)$/m.exec(t))) return pick({ tool: 'jest', failed: num(m[1], 'failed'), passed: num(m[1], 'passed'), skipped: num(m[1], 'skipped'), total: num(m[1], 'total') });
  if ((m = /^\s*Tests {2,}(.*)$/m.exec(t))) {
    const tot = /\((\d+)\)/.exec(m[1]);
    return pick({ tool: 'vitest', failed: num(m[1], 'failed'), passed: num(m[1], 'passed'), skipped: num(m[1], 'skipped'), total: tot ? Number(tot[1]) : undefined });
  }
  if (/^\s+\d+ (?:passed|failed|skipped|flaky)\b/m.test(t)) {
    const g = (w) => { const x = new RegExp(`^\\s+(\\d+) ${w}\\b`, 'm').exec(t); return x ? Number(x[1]) : undefined; };
    return pick({ tool: 'playwright', failed: g('failed'), passed: g('passed'), skipped: g('skipped'), flaky: g('flaky') });
  }
  if ((m = /✖ \d+ problems? \((\d+) errors?, (\d+) warnings?\)/.exec(t))) return { tool: 'eslint', errors: Number(m[1]), warnings: Number(m[2]) };
  const ts = t.match(/error TS\d+/g);
  if (ts) return { tool: 'tsc', errors: ts.length };
  return {};
}

const FAILURE = /(✕|✖|✘|✗|\bFAIL(?:ED)?\b|^\s*●|not ok \d+|error TS\d+|\d+:\d+\s+error\b|AssertionError|^\s*\d+\) )/;
/** At most 20 lines that name a failure; with none and a non-zero exit, the last 10 lines. */
export function failureLines(raw, exit) {
  const lines = stripAnsi(raw).split(/\r?\n/).map((l) => l.trimEnd()).filter(Boolean);
  const hits = [...new Set(lines.filter((l) => FAILURE.test(l)))].slice(0, 20).map((l) => l.slice(0, 240));
  return hits.length || exit === 0 ? hits : lines.slice(-10).map((l) => l.slice(0, 240));
}

const countsText = (c) => ['total', 'passed', 'failed', 'skipped', 'flaky', 'errors', 'warnings'].filter((k) => c[k] !== undefined).map((k) => `${c[k]} ${k}`).join(', ');

/** The bash a command runs in, or null for the platform shell. On Windows only Git for Windows' bash counts (never the
 *  WSL launcher in System32, which would run the command in another filesystem). EOS_CHECK_SHELL=platform forces null. */
let bashPath;
export function shellOf() {
  if (bashPath !== undefined) return bashPath;
  bashPath = null;
  if (process.env.EOS_CHECK_SHELL === 'platform') return bashPath;
  const cands = [];
  if (process.platform === 'win32') {
    const g = spawnSync('where', ['git'], { encoding: 'utf8', windowsHide: true, timeout: 20000 });
    // `where git` prints <Git>\cmd\git.exe (or <Git>\bin\git.exe, <Git>\mingw64\bin\git.exe): bash is <Git>\bin\bash.exe
    for (const l of (g.stdout ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) for (let d = path.dirname(l), i = 0; i < 3; i++, d = path.dirname(d)) cands.push(path.join(d, 'bin', 'bash.exe'));
    for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')]) if (base) cands.push(path.join(base, 'Git', 'bin', 'bash.exe'));
  } else cands.push('bash');
  for (const c of cands) {
    if (c !== 'bash' && !fs.existsSync(c)) continue;
    const r = spawnSync(c, ['-c', 'echo ok'], { encoding: 'utf8', windowsHide: true, timeout: 20000 });
    if (!r.error && r.status === 0 && r.stdout.trim() === 'ok') { bashPath = c; break; }
  }
  return bashPath;
}

function same(run, cwd, command) {
  const tree = treeOf(cwd);
  if (!tree) { console.log('none: not a git repository, or git cannot make its tree'); return 1; }
  const { entries } = readLedger(path.resolve(run));
  // The newest line of this command on this tree decides: a later failure of the same command on the same files is not a pass.
  const last = entries.filter((e) => e.kind === 'evidence' && e.evidence_kind === 'check' && e.command === command && e.tree?.id === tree.id).at(-1);
  if (!last || last.exit_code !== 0 || last.status !== 'confirmed') { console.log(last ? `none: the newest line of this command on this tree (${last.id}) did not pass` : 'none'); return 1; }
  console.log(`same: ${last.id} passed this command on this tree (${tree.id.slice(0, 12)}) at ${last.ts}; no rerun without a change in between`);
  return 0;
}

/** The options that take no value. */
const FLAGS = ['same', 'tree', 'expect-fail', 'background', 'as-process'];

/** --background: the same check as a hidden child, its `started` line written now and its `stopped` line by the child with the evidence. */
function startBackground(run, argv, cwd, command, rawFile, opt) {
  const args = argv.filter((a, i) => a !== '--background' || argv.slice(0, i).includes('--'));
  const at = args.indexOf('--');
  // The child starts in `cwd`: the run folder and the path options are made absolute here, from the caller's folder.
  let runDone = false;
  const own = args.slice(0, at).map((a, i, all) => {
    if (['--lines', '--cwd'].includes(all[i - 1])) return path.resolve(a);
    const prev = String(all[i - 1] ?? '');
    const takesValue = prev.startsWith('--') && !FLAGS.includes(prev.slice(2));
    if (!runDone && a === run && !takesValue) { runDone = true; return path.resolve(a); }
    return a;
  });
  const child = spawn(process.execPath, [import.meta.filename, ...own, '--as-process', ...args.slice(at)], backgroundOptions({ cwd, stdio: 'ignore', windowsHide: true }));
  child.on('error', () => {});
  if (!child.pid) throw new Error(`could not start: ${command}`);
  child.unref();
  writeLines(run, [{ kind: 'process', entry: { command, event: 'started', pid: child.pid } }], opt.lines);
  console.log(`started in the background: ${command} · pid ${child.pid} · raw: ${rawFile}
the check writes ${opt.id} and the process's stopped line when it ends; wait with: ${opt.lines ? `a line starting "evidence " with id ${opt.id} in ${path.resolve(opt.lines)}` : `ledger.mjs has <run> --kind evidence --id ${opt.id}`}`);
  return 0;
}

function main(argv) {
  const { opt, pos, cmd } = parseArgs(argv, FLAGS);
  const [run] = pos;
  const cwd = path.resolve(opt.cwd ?? process.cwd());
  try {
    if (!run || !cmd.length || (!opt.same && !opt.id)) { console.error(USAGE); return TOOL_ERROR; }
    const command = shellLine(cmd, shellOf() !== null);
    if (opt.same) return same(run, cwd, command);
    if (!fs.existsSync(run)) throw new Error(`no run folder at ${run}`);
    const tree = treeOf(cwd);
    const rawFile = path.join(tmpDir(run), `${String(opt.id).replace(/[^\w.-]+/g, '_')}.txt`);
    if (opt.background) return startBackground(run, argv, cwd, command, rawFile, opt);
    const fd = fs.openSync(rawFile, 'w');
    const sh = shellOf();
    let res;
    try { res = spawnSync(command, { shell: sh ?? true, cwd, windowsHide: true, stdio: ['ignore', fd, fd] }); } finally { fs.closeSync(fd); }
    const exit = res.status ?? (res.error ? TOOL_ERROR : 1);
    const raw = fs.readFileSync(rawFile, 'utf8');
    if (!raw.trim()) fs.writeFileSync(rawFile, `(no output) command: ${command}; exit code: ${exit}\n`);
    const counts = parseCounts(raw); const fails = failureLines(raw, exit);
    const held = opt['expect-fail'] ? exit !== 0 : exit === 0;
    const summary = countsText(counts);
    const claim = opt.claim ?? `\`${command}\` ${held ? (opt['expect-fail'] ? 'fails as expected' : 'passes') : 'does not pass'} (exit ${exit}${summary ? `, ${summary}` : ''})`;
    const entry = { id: opt.id, claim, status: held ? 'confirmed' : 'refuted', artifact: `digest: ${command}`, kind: opt.kind ?? 'check', command, exit_code: exit, ...(Object.keys(counts).length ? { counts } : {}), ...(tree ? { tree } : {}) };
    const items = [{ kind: 'evidence', entry }]; const step = stepItem(opt, held); if (step) items.push(step);
    if (opt['as-process']) items.push({ kind: 'process', entry: { command, event: 'stopped', pid: process.pid } }); // the background run's own end
    const where = writeLines(run, items, opt.lines);
    console.log(`exit ${exit}${summary ? ` · ${counts.tool ?? 'counts'}: ${summary}` : ''} · raw: ${rawFile}`);
    if (fails.length) console.log(['failures:', ...fails.map((l) => `  ${l}`)].join('\n'));
    console.log(`recorded ${opt.id} (${entry.status}) in ${where}${tree ? ` · tree ${tree.id.slice(0, 12)}` : ''}`);
    return exit;
  } catch (e) {
    console.error(`check: ${e.message}`);
    return TOOL_ERROR;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
