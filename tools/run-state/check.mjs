#!/usr/bin/env node
// check: a command that records itself (plan 064 slice 2, run contract §4b). Node, no dependencies.
//   node check.mjs <run> --id <evidence id> [--lines <file>] [--kind check] [--cwd <repo>] [--claim <text>]
//                  [--expect-fail] [--step <id> [--next <id>] [--result <r>]] -- <command...>
//     runs the command (hidden window, [R-OPS-03]) with its raw output in <tmp>/eos/<run name>/<id>.txt, prints the exit
//     code, the counts it can parse (jest, vitest, playwright, node:test, tsc, eslint) and at most 20 failure lines, and
//     writes the `evidence` line itself (status from the exit code, artifact `digest: <command>`, command, exit_code,
//     counts, tree) to the ledger, or with --lines to a subagent's lines file. The exit code is the command's; 125 is
//     this tool's own failure. --expect-fail records a red run (exit != 0) as confirmed. --step also writes the step line.
//   node check.mjs --same <run> --tree [--cwd <repo>] -- <command...>
//     exit 0 and the id when a passing check line of the same command already holds the current tree, else 1.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readLedger } from './ledger.mjs';
import { TOOL_ERROR, parseArgs, shellLine, tmpDir, treeOf, writeLines, stepItem } from './records.mjs';
export { treeOf };

const USAGE = 'usage: check.mjs <run> --id <evidence id> [--lines <file>] [--kind <evidence kind>] [--cwd <repo>] [--claim <text>] [--expect-fail] [--step <id> [--next <id>]] -- <command...> | check.mjs --same <run> --tree [--cwd <repo>] -- <command...>';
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

function same(run, cwd, command) {
  const tree = treeOf(cwd);
  if (!tree) { console.log('none: not a git repository'); return 1; }
  const { entries } = readLedger(path.resolve(run));
  const hit = entries.filter((e) => e.kind === 'evidence' && e.evidence_kind === 'check' && e.exit_code === 0 && e.command === command
    && e.tree && e.tree.head === tree.head && e.tree.diff === tree.diff && e.tree.untracked === tree.untracked).at(-1);
  if (!hit) { console.log('none'); return 1; }
  console.log(`same: ${hit.id} passed this command on this tree (${tree.head} ${tree.diff} ${tree.untracked}) at ${hit.ts}; no rerun without a change in between`);
  return 0;
}

function main(argv) {
  const { opt, pos, cmd } = parseArgs(argv, ['same', 'tree', 'expect-fail']);
  const [run] = pos;
  const cwd = path.resolve(opt.cwd ?? process.cwd());
  try {
    if (!run || !cmd.length || (!opt.same && !opt.id)) { console.error(USAGE); return TOOL_ERROR; }
    const command = shellLine(cmd);
    if (opt.same) return same(run, cwd, command);
    if (!fs.existsSync(run)) throw new Error(`no run folder at ${run}`);
    const tree = treeOf(cwd);
    const rawFile = path.join(tmpDir(run), `${String(opt.id).replace(/[^\w.-]+/g, '_')}.txt`);
    const fd = fs.openSync(rawFile, 'w');
    let res;
    try { res = spawnSync(command, { shell: true, cwd, windowsHide: true, stdio: ['ignore', fd, fd] }); } finally { fs.closeSync(fd); }
    const exit = res.status ?? (res.error ? TOOL_ERROR : 1);
    const raw = fs.readFileSync(rawFile, 'utf8');
    if (!raw.trim()) fs.writeFileSync(rawFile, `(no output) command: ${command}; exit code: ${exit}\n`);
    const counts = parseCounts(raw); const fails = failureLines(raw, exit);
    const held = opt['expect-fail'] ? exit !== 0 : exit === 0;
    const summary = countsText(counts);
    const claim = opt.claim ?? `\`${command}\` ${held ? (opt['expect-fail'] ? 'fails as expected' : 'passes') : 'does not pass'} (exit ${exit}${summary ? `, ${summary}` : ''})`;
    const entry = { id: opt.id, claim, status: held ? 'confirmed' : 'refuted', artifact: `digest: ${command}`, kind: opt.kind ?? 'check', command, exit_code: exit, ...(Object.keys(counts).length ? { counts } : {}), ...(tree ? { tree } : {}) };
    const items = [{ kind: 'evidence', entry }]; const step = stepItem(opt, held); if (step) items.push(step);
    const where = writeLines(run, items, opt.lines);
    console.log(`exit ${exit}${summary ? ` · ${counts.tool ?? 'counts'}: ${summary}` : ''} · raw: ${rawFile}`);
    if (fails.length) console.log(['failures:', ...fails.map((l) => `  ${l}`)].join('\n'));
    console.log(`recorded ${opt.id} (${entry.status}) in ${where}${tree ? ` · tree ${tree.head} ${tree.diff} ${tree.untracked}` : ''}`);
    return exit;
  } catch (e) {
    console.error(`check: ${e.message}`);
    return TOOL_ERROR;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
