#!/usr/bin/env node
// commit: a commit that writes its own side_effect line (plan 064 slice 2, run contract §4b). Node, no dependencies.
//   node commit.mjs <run> --message <file> --repo <key> --change <fix, slice or finding id> [--cwd <repo>]
//                   [--lines <file>] [--answer <sheet/item>] [--step <id> [--next <id>]] -- <paths...>
//     commits only the given paths, message from the file, through a temporary index (GIT_INDEX_FILE: HEAD plus those paths,
//     then `git commit`, hooks included), so a change another session staged in the same tree stays staged and out of the
//     commit, and a commit git refuses leaves the shared index exactly as it was (unstaging afterwards would need reset or
//     restore, forbidden by [R-GIT-01]); never a stash, reset, checkout or amend. Only once the commit is made are those
//     paths staged in the shared index too, as `git commit --only` leaves them. Then writes `side_effect` {commit, <repo>@<branch>#<change>, host_id = the commit's SHA}, both from
//     git, to the ledger or with --lines to a subagent's lines file. A refused commit writes no line.
// Exit 2 on a usage error, 125 on a tool failure, git's own status when git refuses. A 125 after a "committed" line means the
// commit is made and recorded but the shared index is stale: run the `git add` it prints, never commit again.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { TOOL_ERROR, git, parseArgs, stepItem, writeLines } from './records.mjs';

const USAGE = 'usage: commit.mjs <run> --message <file> --repo <key> --change <id> [--cwd <repo>] [--lines <file>] [--answer <sheet/item>] [--step <id> [--next <id>]] -- <paths...> (commits through a temporary index: a refused commit leaves the shared index as it was)';

function main(argv) {
  const { opt, pos, cmd: paths } = parseArgs(argv);
  const [run] = pos;
  const cwd = path.resolve(opt.cwd ?? process.cwd());
  if (!run || !fs.existsSync(run) || !opt.repo || !opt.change || !paths.length || !opt.message || !fs.existsSync(opt.message)) { console.error(USAGE); return 2; }
  try {
    const message = path.resolve(opt.message);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-commit-'));
    try {
      const env = { ...process.env, GIT_INDEX_FILE: path.join(dir, 'index') };
      const tmpGit = (args) => spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, env, maxBuffer: 1 << 29 });
      if (git(cwd, ['rev-parse', '--verify', '-q', 'HEAD']).status === 0) {
        const rt = tmpGit(['read-tree', 'HEAD']);
        if (rt.status !== 0) { console.error(`commit: git read-tree refused:\n${rt.stderr.trim()}`); return rt.status ?? TOOL_ERROR; }
      }
      const add = tmpGit(['add', '--', ...paths]);
      if (add.status !== 0) { console.error(`commit: git add refused:\n${add.stderr.trim()}`); return add.status ?? TOOL_ERROR; }
      const c = tmpGit(['commit', '-F', message]);
      if (c.status !== 0) { console.error(`commit: git refused (no line written; the shared index is untouched):\n${(c.stderr + c.stdout).trim()}`); return c.status ?? TOOL_ERROR; }
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    // The shared index now takes what HEAD holds for these paths, as commit --only leaves it; one retry for a passing index.lock.
    let staged = git(cwd, ['add', '--', ...paths]);
    if (staged.status !== 0 && /index\.lock/.test(staged.stderr)) { spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},1500)'], { windowsHide: true }); staged = git(cwd, ['add', '--', ...paths]); }
    const sha = git(cwd, ['rev-parse', 'HEAD']).stdout.trim();
    const branch = git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim();
    const items = [{ kind: 'side_effect', entry: { action: 'commit', target: `${opt.repo}@${branch}#${opt.change}`, host_id: sha, ...(opt.answer ? { answer: opt.answer } : {}) } }];
    const step = stepItem(opt, true); if (step) items.push(step);
    const where = writeLines(run, items, opt.lines);
    console.log(`committed ${sha.slice(0, 12)} on ${branch} (${paths.length} path(s)); side_effect in ${where}`);
    if (staged.status !== 0) {
      // The commit stands, but the shared index still holds the old content: a plain commit from it would revert these paths.
      console.error(`commit: the commit is made, but git could not update the shared index:\n${staged.stderr.trim()}\nbefore any other commit in this tree, run: git add -- ${paths.map((p) => (/[\s"'$`\\]/.test(p) ? `'${p.replace(/'/g, `'\\''`)}'` : p)).join(' ')}`);
      return TOOL_ERROR;
    }
    return 0;
  } catch (e) {
    console.error(`commit: ${e.message}`);
    return TOOL_ERROR;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
