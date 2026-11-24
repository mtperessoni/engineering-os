// Shared helpers of the tools that write their own ledger lines (check, proc, commit; plan 064 slice 2).
// Node built-ins only. A tool writes a line through ledger.mjs `appendMany`, or, for a subagent, to its lines file
// (run contract §4b), checked with the same `checkEntry` so a malformed line is refused at the source.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { appendMany, checkEntry } from './ledger.mjs';

/** Exit code of the tools' own failures, apart from the command's: 125 as `env` does. */
export const TOOL_ERROR = 125;

export const runName = (run) => path.basename(path.resolve(run));

/** `<tmp>/eos/<run name>/`, made on demand; EOS_TMP stands in for the system temp folder (tests). */
export function tmpDir(run) {
  const d = path.join(process.env.EOS_TMP || os.tmpdir(), 'eos', runName(run));
  fs.mkdirSync(d, { recursive: true });
  return d;
}

const SAFE = /^[\w@%+=:,./\\-]+$/;
/** One command line from an argv: a single argument is already a command line; several are quoted for the shell (cmd.exe's
 *  rules on Windows, unless `posix`: the command runs in bash). */
export function shellLine(argv, posix = false) {
  if (argv.length === 1) return argv[0];
  const win = process.platform === 'win32' && !posix;
  return argv.map((a) => (SAFE.test(a) ? a : win ? `"${a.replace(/"/g, '\\"')}"` : `'${a.replace(/'/g, `'\\''`)}'`)).join(' ');
}

/** Options of a tool: `--name value` pairs and bare flags, then `--` and the command. */
export function parseArgs(argv, flags = []) {
  const opt = {}; const pos = []; let cmd = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { cmd = argv.slice(i + 1); break; }
    if (a.startsWith('--')) { if (flags.includes(a.slice(2))) opt[a.slice(2)] = true; else opt[a.slice(2)] = argv[++i]; } else pos.push(a);
  }
  return { opt, pos, cmd };
}

export function git(cwd, args, input) {
  return spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, input, maxBuffer: 1 << 29 });
}

/** The content a command runs on: the id of the tree `git write-tree` makes from HEAD plus every change in the working
 *  folder, untracked and binary files included, through a temporary index (`GIT_INDEX_FILE`: `read-tree HEAD`, `add -A`,
 *  `write-tree`). The real index is never read for its content nor written ([R-GIT-01]), and no stash, no `add -N`. The id
 *  depends on the content only, so a commit that moves HEAD without changing the files keeps it. `{ id }` (40 hex), or
 *  null outside a repository or when git cannot make the tree. */
export function treeOf(cwd) {
  if (git(cwd, ['rev-parse', '--verify', '-q', 'HEAD']).status !== 0) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-tree-'));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: path.join(dir, 'index') };
    const run = (args) => spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, env, maxBuffer: 1 << 29 });
    if (run(['read-tree', 'HEAD']).status !== 0 || run(['add', '-A']).status !== 0) return null;
    const w = run(['write-tree']);
    const id = w.stdout.trim();
    return w.status === 0 && /^[0-9a-f]{40,64}$/.test(id) ? { id } : null;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/** Spawn options of a hidden LAUNCHER: a node process that outlives its starter ([R-OPS-03]). Detached, because on Windows
 *  a child of a live parent dies with it (libuv's job object); hidden, and never a console program started this way: a
 *  detached process has no console, so a node or npm it started would open a visible window. The launcher starts the real
 *  command with `commandOptions`: it has no console, so that child gets a hidden one and its children inherit it. On POSIX
 *  the launcher is also the process group `stop` signals. */
export function backgroundOptions(extra = {}) {
  return { ...extra, windowsHide: true, detached: true };
}

/** Spawn options of the command a launcher starts: through the shell, hidden, never detached. */
export function commandOptions(extra = {}) {
  return { ...extra, shell: true, windowsHide: true };
}

/** Write lines (`[{ kind, entry }]`): to the ledger, or with `lines` to that file as `<kind> <json>` rows. A refused entry
 *  throws and writes nothing. Returns where they went. */
export function writeLines(run, items, linesFile) {
  if (!linesFile) { appendMany(path.resolve(run), items); return 'ledger'; }
  for (const { kind, entry } of items) {
    const errs = checkEntry(kind, entry);
    if (errs.length) throw new Error(errs.join('; '));
  }
  fs.mkdirSync(path.dirname(path.resolve(linesFile)), { recursive: true });
  fs.appendFileSync(linesFile, items.map(({ kind, entry }) => `${kind} ${JSON.stringify(entry)}\n`).join(''));
  return path.basename(linesFile);
}

/** The `step` line a tool writes when it ends a step (`--step <id> [--next <id>]`): done when the step's own command
 *  held, fail when it did not. null without `--step`. */
export function stepItem(opt, ok) {
  if (!opt.step) return null;
  return { kind: 'step', entry: { step: opt.step, result: opt.result ?? (ok ? 'done' : 'fail'), ...(opt.next ? { next: opt.next } : {}) } };
}
