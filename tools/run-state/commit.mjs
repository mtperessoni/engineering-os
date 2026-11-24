#!/usr/bin/env node
// commit: a commit that writes its own side_effect line (plan 064 slice 2, run contract §4b). Node, no dependencies.
//   node commit.mjs <run> --message <file> --repo <key> --change <fix, slice or finding id> [--cwd <repo>]
//                   [--lines <file>] [--answer <sheet/item>] [--step <id> [--next <id>]] -- <paths...>
//     stages the given paths and commits only them (`git commit --only`, message from the file), so a change another
//     session staged in the same tree stays staged and out of the commit; never a stash, reset, checkout or amend
//     ([R-GIT-01]). Then writes `side_effect` {commit, <repo>@<branch>#<change>, host_id = the commit's SHA}, both from
//     git, to the ledger or with --lines to a subagent's lines file. A refused commit writes no line.
// Exit 2 on a usage error, 125 on a tool failure, git's own status when git refuses.
import fs from 'node:fs';
import path from 'node:path';
import { TOOL_ERROR, git, parseArgs, stepItem, writeLines } from './records.mjs';

const USAGE = 'usage: commit.mjs <run> --message <file> --repo <key> --change <id> [--cwd <repo>] [--lines <file>] [--answer <sheet/item>] [--step <id> [--next <id>]] -- <paths...>';

function main(argv) {
  const { opt, pos, cmd: paths } = parseArgs(argv);
  const [run] = pos;
  const cwd = path.resolve(opt.cwd ?? process.cwd());
  if (!run || !fs.existsSync(run) || !opt.repo || !opt.change || !paths.length || !opt.message || !fs.existsSync(opt.message)) { console.error(USAGE); return 2; }
  try {
    const message = path.resolve(opt.message);
    const add = git(cwd, ['add', '--', ...paths]);
    if (add.status !== 0) { console.error(`commit: git add refused:\n${add.stderr.trim()}`); return add.status ?? TOOL_ERROR; }
    const c = git(cwd, ['commit', '--only', '-F', message, '--', ...paths]);
    if (c.status !== 0) { console.error(`commit: git refused (no line written):\n${(c.stderr + c.stdout).trim()}`); return c.status ?? TOOL_ERROR; }
    const sha = git(cwd, ['rev-parse', 'HEAD']).stdout.trim();
    const branch = git(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim();
    const items = [{ kind: 'side_effect', entry: { action: 'commit', target: `${opt.repo}@${branch}#${opt.change}`, host_id: sha, ...(opt.answer ? { answer: opt.answer } : {}) } }];
    const step = stepItem(opt, true); if (step) items.push(step);
    const where = writeLines(run, items, opt.lines);
    console.log(`committed ${sha.slice(0, 12)} on ${branch} (${paths.length} path(s)); side_effect in ${where}`);
    return 0;
  } catch (e) {
    console.error(`commit: ${e.message}`);
    return TOOL_ERROR;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
