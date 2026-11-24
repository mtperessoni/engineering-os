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
/** One command line from an argv: a single argument is already a command line; several are quoted for the shell. */
export function shellLine(argv) {
  if (argv.length === 1) return argv[0];
  const win = process.platform === 'win32';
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

const hash = (cwd, text) => git(cwd, ['hash-object', '--stdin'], text).stdout.trim().slice(0, 12);

/** The tree a command runs on: HEAD (short), a hash of `git diff HEAD` and a hash of the untracked files `git ls-files -o
 *  --exclude-standard` lists, each file through `git hash-object`. Reads only: never a stash or `git add -N` ([R-GIT-01]).
 *  null outside a repository. */
export function treeOf(cwd) {
  const head = git(cwd, ['rev-parse', '--short=12', 'HEAD']);
  if (head.status !== 0) return null;
  const diff = git(cwd, ['diff', 'HEAD', '--no-color', '--no-ext-diff']).stdout;
  const files = git(cwd, ['-c', 'core.quotepath=false', 'ls-files', '-o', '--exclude-standard']).stdout.split('\n').filter(Boolean).sort();
  const hashes = files.length ? git(cwd, ['hash-object', '--stdin-paths'], files.join('\n') + '\n').stdout.split('\n').filter(Boolean) : [];
  return { head: head.stdout.trim(), diff: hash(cwd, diff), untracked: hash(cwd, files.map((f, i) => `${f} ${hashes[i]}`).join('\n')) };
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
