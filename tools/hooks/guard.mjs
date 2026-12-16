#!/usr/bin/env node
// guard: PreToolUse hook for Bash and PowerShell (plan 003 W5.1). Turns three advisory invariants into checks:
//   R-GIT-01  no stash, reset, checkout, switch, restore, clean -f or commit --amend in a shared tree (a main
//             checkout; a linked worktree made for the work is not shared)
//   R-OPS-01  no killing processes by image name (taskkill /IM or /FI IMAGENAME, Stop-Process by name or from a
//             Get-Process pipe, kill -Name, pkill, killall)
//             rebase and pull --rebase join them (plan 078, decision 3)
//   force push (--force, -f, --force-with-lease, --mirror, a +refspec): it rewrites a branch reviewers already read.
//             Exception (owner's R-SAFE-01 yes, 2026-12-16): --force, -f, --force-with-lease and a +refspec pass when the
//             push's destination resolves to a repository listed in the user-level, untracked forcePushAllow file
//             (~/.claude/guard-force-push.json, EOS_GUARD_CONFIG overrides it), by exact host/owner/repo. Only as the command's first segment
//             (use `git -C <dir>`, not `cd <dir> &&`), with plain tokens and the value-less options of PUSH_FLAGS; --mirror,
//             a remote set as a mirror, -c or any git global option but -C, shell syntax, an unresolvable destination or a missing file keep the block.
//   git worktree remove --force and a forced branch delete (-D, -d -f), anywhere: they discard work git protects (plan 078)
// The command is split into segments (; && || | newline) outside quotes and tokenised with quotes, so quoted text
// (a grep pattern, a commit message) is never judged as a command. `cd`, `Set-Location`, `Push-Location` and
// `pushd` move the directory the next segments are judged in; a directory that cannot be resolved (a variable)
// counts as shared. Exit 2 with the reason on stderr blocks the call; exit 0 allows it. Fails open on unreadable
// hook input. A safety net (R-SAFE-01): the owner said yes to wiring it (plan 076 decision 1); install-hooks.mjs registers
// it in a profile's settings.json, and a change to what it blocks still needs the owner's yes.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SHELLS = ['Bash', 'PowerShell'];
export const WRAPPERS = new Set(['rtk', 'proxy', '&', 'sudo', 'command', 'exec', 'time']);
export const CD = new Set(['cd', 'set-location', 'sl', 'push-location', 'pushd', 'chdir']);
const REWRITE = new Set(['stash', 'reset', 'checkout', 'switch', 'restore', 'clean', 'commit', 'rebase', 'pull']);

/** Split into segments outside quotes; each segment is a list of tokens with quotes removed. */
export function segments(cmd) {
  const out = []; let tokens = []; let cur = ''; let quote = null; let has = false;
  const endToken = () => { if (has) tokens.push(cur); cur = ''; has = false; };
  const endSeg = () => { endToken(); if (tokens.length) out.push(tokens); tokens = []; };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (quote) { if (c === quote) quote = null; else { cur += c; } continue; }
    if (c === '"' || c === "'") { quote = c; has = true; continue; }
    if (c === ';' || c === '\n' || c === '|' || (c === '&' && cmd[i + 1] === '&')) { if (c === '&' || (c === '|' && cmd[i + 1] === '|')) i++; endSeg(); continue; }
    if (/\s/.test(c)) { endToken(); continue; }
    cur += c; has = true;
  }
  endSeg();
  return out;
}

function git(cwd, ...args) {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000, windowsHide: true }).trim(); } catch { return ''; }
}

/** True when dir is inside a linked worktree (its git dir differs from the common dir). */
function isLinkedWorktree(dir) {
  if (!dir || !fs.existsSync(dir)) return false;
  const gd = git(dir, 'rev-parse', '--path-format=absolute', '--git-dir');
  const cd = git(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  return Boolean(gd && cd && path.resolve(gd) !== path.resolve(cd));
}

const lower = (s) => s.toLowerCase();
const isGit = (t) => /^git(\.exe)?$/i.test(t);

/** Parse `git [global options] <verb> <args>` from tokens; returns { dir, verb, args, config, otherOptions } with -C
 *  applied, each -c value, and otherOptions true when any other global option but --no-pager/-P was given (--git-dir,
 *  --config-env, --exec-path, --bare...: each can change what a command acts on). */
export function parseGit(tokens, dir) {
  let i = 1; let d = dir; const config = []; let otherOptions = false;
  while (i < tokens.length && tokens[i].startsWith('-')) {
    const t = tokens[i];
    if (t === '-C') { const p = tokens[i + 1]; d = p === undefined || /[$%]/.test(p) ? null : path.resolve(d ?? '.', p); i += 2; continue; }
    if (t === '-c') { config.push(tokens[i + 1] ?? ''); i += 2; continue; }
    if (t !== '--no-pager' && t !== '-P') otherOptions = true;
    if (t === '--git-dir' || t === '--work-tree' || t === '--namespace') { i += 2; continue; }
    i++;
  }
  return { dir: d, verb: lower(tokens[i] ?? ''), args: tokens.slice(i + 1), config, otherOptions };
}

const rebases = (v) => v !== undefined && v !== '' && !/^(false|no|0|off)$/i.test(v);

/** A pull rebases when its flag says so, else when a -c value or the repository's pull.rebase or branch.<current>.rebase does
 *  (review round 1 of plan 078: a configured rebase rewrites a shared tree as surely as the flag). */
function pullRebases(args, config, dir) {
  // The last flag wins, as in git; --ff-only refuses anything but a fast-forward.
  const flag = args.filter((a) => ['-r', '--rebase', '--no-rebase', '--ff-only'].includes(a) || a.startsWith('--rebase=')).pop();
  if (flag) return flag === '-r' || flag === '--rebase' || (flag.startsWith('--rebase=') && rebases(flag.slice(9)));
  // branch.<current>.rebase outranks pull.rebase, and a key's last -c outranks the repository's value, as in git;
  // `-c key` with no value is true. With no readable directory, any branch's -c counts.
  const known = Boolean(dir) && fs.existsSync(dir);
  const branch = known ? git(dir, 'symbolic-ref', '--short', '-q', 'HEAD') : '';
  const lastC = (test) => { const kv = config.map((c) => c.split('=')).filter(([k]) => test(lower(k))).pop(); return kv && (kv.length === 1 ? 'true' : kv[1]); };
  const repo = (key) => (known ? git(dir, 'config', '--get', key) || undefined : undefined);
  const forBranch = branch
    ? lastC((k) => k === lower(`branch.${branch}.rebase`)) ?? repo(`branch.${branch}.rebase`)
    : lastC((k) => k.startsWith('branch.') && k.endsWith('.rebase'));
  return rebases(forBranch ?? lastC((k) => k === 'pull.rebase') ?? repo('pull.rebase'));
}

function rewriteReason(verb, args, config = [], dir = null) {
  if (!REWRITE.has(verb)) return null;
  if (verb === 'stash' && ['list', 'show'].includes(lower(args[0] ?? ''))) return null;
  if (verb === 'commit' && !args.includes('--amend')) return null;
  if (verb === 'pull') return pullRebases(args, config, dir) ? 'pull --rebase' : null;
  if (verb === 'clean' && !args.some((a) => /^-[a-z]*f/i.test(a) || a === '--force')) return null;
  return verb === 'commit' ? 'commit --amend' : verb;
}

function forcePush(args) {
  return args.some((a) => ['--force', '-f', '--mirror'].includes(a) || a.startsWith('--force-with-lease') || /^-[a-z]*f[a-z]*$/i.test(a) && !a.startsWith('--') || /^\+/.test(a));
}

/** host/owner/repo of a git URL (https, ssh, git, scp-like), lower case, without user, port, `.git` or a trailing slash;
 *  null for anything else (another transport, a path). */
export function repoId(url) {
  const u = String(url ?? '').trim();
  const m = u.match(/^(?:https|ssh|git|git\+ssh|ssh\+git):\/\/(?:[\w.~-]+(?::[^@/]*)?@)?([\w.-]+)(?::\d*)?\/([\w./~-]+)$/i)
    || u.match(/^(?:[\w.-]+@)?([\w-]+(?:\.[\w-]+)+):(?!\/\/)([\w./~-]+)$/);
  if (!m) return null;
  const p = m[2].replace(/\/+$/, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  return p ? lower(`${m[1]}/${p}`) : null;
}

/** The repositories a force push may go to: forcePushAllow of the user-level file, normalised like repoId; [] when absent. */
function forcePushAllow() {
  const file = process.env.EOS_GUARD_CONFIG || path.join(os.homedir(), '.claude', 'guard-force-push.json');
  try {
    const list = JSON.parse(fs.readFileSync(file, 'utf8')).forcePushAllow;
    return Array.isArray(list) ? list.filter((e) => typeof e === 'string').map((e) => repoId(/:/.test(e) ? e : `https://${e}`)).filter(Boolean) : [];
  } catch { return []; }
}

// Options of `git push` that take no value and do not change the destination. Any other option (one that takes a
// value, an abbreviation git would accept, --mirror, --all) makes the destination unknown to the guard.
const PUSH_FLAGS = new Set(['--force', '--force-if-includes', '--no-force-if-includes', '--set-upstream', '--quiet', '--verbose',
  '--dry-run', '--no-verify', '--verify', '--atomic', '--no-atomic', '--follow-tags', '--no-follow-tags', '--tags', '--porcelain',
  '--progress', '--no-progress', '--prune', '--delete', '--thin', '--no-thin', '--ipv4', '--ipv6']);
const pushFlag = (a) => PUSH_FLAGS.has(a) || a === '--force-with-lease' || a.startsWith('--force-with-lease=') || /^-[fuqvnd46]+$/.test(a);

/** The destination repositories of a push, as repoIds, or null when they cannot be resolved without guessing. */
function pushTargets(g) {
  if (!g.dir || !fs.existsSync(g.dir) || g.otherOptions || g.config.length) return null;
  let repo;
  for (const a of g.args) {
    if (a.startsWith('-')) { if (!pushFlag(a)) return null; continue; }
    repo ??= a;
  }
  if (repo === undefined) {
    const branch = git(g.dir, 'symbolic-ref', '--short', '-q', 'HEAD');
    const cfg = (k) => git(g.dir, 'config', '--get', k);
    repo = (branch && cfg(`branch.${branch}.pushRemote`)) || cfg('remote.pushDefault') || (branch && cfg(`branch.${branch}.remote`)) || 'origin';
  }
  if (!repo) return null;
  // A remote name resolves through pushurl, insteadOf and pushInsteadOf; a URL through insteadOf, and a configured
  // pushInsteadOf could still redirect it, so that case keeps the block.
  const named = git(g.dir, 'remote', 'get-url', '--push', '--all', repo);
  if (named) {
    // A remote set as a mirror (remote.<name>.mirror) turns the push into --mirror, which keeps the block.
    if (git(g.dir, 'config', '--bool', '--get', `remote.${repo}.mirror`) === 'true') return null;
    return named.split('\n').map((l) => repoId(l.trim()));
  }
  if (!/[:/]/.test(repo) || git(g.dir, 'config', '--get-regexp', '^url\\..*\\.pushinsteadof$')) return null;
  return [repoId(git(g.dir, 'ls-remote', '--get-url', repo))];
}

/** A force push the owner allowed: the command's first segment, every token plain text (no shell syntax a tokeniser
 *  could misread: a comment, a variable, a subshell, a redirection), and every destination listed in forcePushAllow.
 *  An earlier segment could change the remote, the branch, the directory or the environment before the push runs. */
function allowedForcePush(g, tokens, first) {
  if (!first || tokens.some((t) => /^[#~@]|[`$%(){}<>!*?[\]]/.test(t))) return false;
  const allow = forcePushAllow();
  if (!allow.length) return false;
  const targets = pushTargets(g);
  return Boolean(targets?.length) && targets.every((t) => t && allow.includes(t));
}

/** A delete that discards work git would otherwise protect: a forced worktree removal, a forced branch delete. */
function forcedDelete(verb, args) {
  const flags = args.filter((a) => a.startsWith('-'));
  const short = (c) => flags.some((a) => /^-[a-z]+$/i.test(a) && a.includes(c));
  if (verb === 'worktree' && ['remove', 'move'].includes(lower(args[0] ?? '')) && (flags.includes('--force') || short('f'))) return 'worktree';
  if (verb === 'branch') {
    if (flags.some((a) => /^-[a-z]*[DMC][a-z]*$/.test(a))) return 'branch';
    const del = flags.includes('--delete') || short('d');
    if (del && (flags.includes('--force') || short('f'))) return 'branch';
  }
  return null;
}

function killByName(tokens, prev) {
  const [head, ...rest] = tokens.map(lower);
  if (head === 'taskkill') return rest.some((a) => a === '/im') || rest.some((a, i) => a === '/fi' && /imagename/.test(rest[i + 1] ?? ''));
  if (head === 'stop-process' || head === 'spps') {
    if (rest.some((a) => /^-(n|na|nam|name|processname)$/.test(a))) return true;
    const byId = rest.some((a) => /^-(id|inputobject)$/.test(a) || /^\d+$/.test(a));
    return !byId && Boolean(prev) && /^(get-process|gps|ps)$/.test(lower(prev[0])) && !prev.map(lower).includes('-id');
  }
  if (head === 'kill') return rest.some((a) => /^-(n|na|nam|name|processname)$/.test(a)) || rest.some((a) => a.startsWith('%'));
  return head === 'pkill' || head === 'killall';
}

const MSG = {
  force: 'Blocked by engineering-os guard: force push rewrites a branch others already read. Push new commits instead; a rewrite needs the owner\'s explicit request.',
  kill: 'Blocked by engineering-os guard (R-OPS-01): never kill processes by image name; it stops other sessions\' processes too. Stop your own by PID (taskkill /PID <pid>, Stop-Process -Id <pid>, kill <pid>), from the run\'s process lines.',
  worktree: 'Blocked by engineering-os guard (R-GIT-01): a forced worktree removal or move discards or strands uncommitted work, possibly another session\'s. Run `git worktree remove <path>` without --force; when git refuses, the tree is dirty: ask the owner.',
  branch: 'Blocked by engineering-os guard (R-GIT-01): a forced branch delete, rename (-M) or copy (-C) drops commits no other branch holds, possibly another session\'s. Use `git branch -d <branch>`, which deletes a merged branch only; deleting an unmerged one is the owner\'s call.',
  rewrite: (v) => `Blocked by engineering-os guard (R-GIT-01): \`git ${v}\` in a shared tree (a main checkout, or a directory it cannot resolve) can discard or hide the owner's work. Make a worktree for the change (git worktree add <path> -b <branch> origin/<base>) and run it there, or read with git show / git diff.`,
};

/** { block, reason } for one hook input. */
export function verdict(input) {
  if (!SHELLS.includes(input?.tool_name)) return { block: false };
  let dir = input.cwd ?? process.cwd();
  let prev = null; let first = true;
  for (const seg of segments(String(input.tool_input?.command ?? ''))) {
    let tokens = seg; const isFirst = first; first = false;
    while (tokens.length > 1 && WRAPPERS.has(lower(tokens[0]))) tokens = tokens.slice(1);
    if (CD.has(lower(tokens[0]))) {
      const p = tokens.slice(1).find((t) => !t.startsWith('-'));
      dir = p === undefined ? dir : /^~|[$%]/.test(p) ? null : path.resolve(dir ?? '.', p); // ~ inside a path is a Windows short name
      prev = tokens; continue;
    }
    if (killByName(tokens, prev)) return { block: true, reason: MSG.kill };
    if (isGit(tokens[0])) {
      const g = parseGit(tokens, dir);
      if (g.verb === 'push' && forcePush(g.args) && !allowedForcePush(g, tokens, isFirst)) return { block: true, reason: MSG.force };
      const d = forcedDelete(g.verb, g.args);
      if (d) return { block: true, reason: MSG[d] };
      const v = rewriteReason(g.verb, g.args, g.config, g.dir);
      if (v && !(g.dir && isLinkedWorktree(g.dir))) return { block: true, reason: MSG.rewrite(v) };
    }
    prev = tokens;
  }
  return { block: false };
}

function main() {
  let input;
  try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return 0; }
  try {
    const v = verdict(input);
    if (v.block) { process.stderr.write(v.reason + '\n'); return 2; }
  } catch { /* fail open */ }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main();
