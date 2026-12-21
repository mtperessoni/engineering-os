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

/** Split into segments outside quotes; each is { tokens, before }: the tokens with quotes removed, and the separator (`;`,
 *  newline, `&&`, `||`, `|`, or '' for the first) that joins it to the segment before. */
export function segmentsEx(cmd) {
  const out = []; let tokens = []; let cur = ''; let quote = null; let has = false; let pending = '';
  const endToken = () => { if (has) tokens.push(cur); cur = ''; has = false; };
  const endSeg = (next) => {
    endToken();
    if (tokens.length) { out.push({ tokens, before: pending }); pending = next; } else if (!['&&', '||', '|'].includes(pending)) pending = next;
    tokens = [];
  };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (quote) { if (c === quote) quote = null; else { cur += c; } continue; }
    if (c === '"' || c === "'") { quote = c; has = true; continue; }
    if (c === ';' || c === '\n' || c === '|' || (c === '&' && cmd[i + 1] === '&')) {
      const sep = c === '\n' ? '\n' : c === ';' ? ';' : cmd[i + 1] === c ? c + c : c;
      if (c === '&' || (c === '|' && cmd[i + 1] === '|')) i++;
      endSeg(sep); continue;
    }
    if (/\s/.test(c)) { endToken(); continue; }
    cur += c; has = true;
  }
  endSeg('');
  return out;
}

/** Segments of a command as token lists. */
export const segments = (cmd) => segmentsEx(cmd).map((s) => s.tokens);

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

/** A token with its `$VAR` and `${VAR}` replaced from `vars` (a Map from scanCommand: a name it holds is the literal value
 *  of its one sure assignment, or null for a name the command touches) or else, for a name the command never touches, the
 *  hook's environment (plan 103 S6). In PowerShell (`vars.ps`) only `$env:NAME` and `${env:NAME}` resolve, never a bare `$X`.
 *  Null when anything stays unresolved: an unset, empty or touched variable, a command substitution, a `${VAR:-x}`
 *  expansion, a `%VAR%`, a backtick. */
/** `$env:NAME` by its spelling, else by a case-blind match: process.env ignores case on Windows only, and the names
 *  scanCommand records are lower-cased. Several keys that differ only in case, possible outside Windows, resolve nothing. */
function envNoCase(name) {
  if (process.env[name] !== undefined) return process.env[name];
  const keys = Object.keys(process.env).filter((k) => k.toLowerCase() === name.toLowerCase());
  return keys.length === 1 ? process.env[keys[0]] : undefined;
}

export function expandVars(token, vars = new Map()) {
  let ok = !/[`%]|\$\(/.test(token);
  const out = token.replace(vars.ps ? /\$(?:env:(\w+)|\{env:(\w+)\})/gi : /\$(?:(\w+)|\{(\w+)\})/g, (_, a, b) => {
    const name = vars.ps ? (a ?? b).toLowerCase() : a ?? b;
    const v = vars.has(name) ? vars.get(name) : vars.hideEnv ? undefined : vars.ps ? envNoCase(a ?? b) : process.env[name];
    if (!v || /[$%`]/.test(v)) { ok = false; return ''; }
    return v;
  });
  return ok && !/\$/.test(out) ? out : null;
}

const ASSIGN = /^[A-Za-z_]\w*=/;
const LOOSE_ASSIGN = /(?<![\w$])([A-Za-z_]\w*)\+?=(?!=)/g; // any `NAME=` or `NAME+=` in a token, even after `(`, `{` or `$(`
const NAME_TAINT_HEADS = new Set(['unset', 'read', 'mapfile', 'readarray', 'getopts', 'declare', 'typeset', 'local', 'readonly', 'export', 'printf', 'for', 'select']);
const ALL_TAINT_HEADS = new Set(['eval', 'source', '.', 'let', 'iex', 'invoke-expression']);
const COMPOUND = /^(?:[({]|(?:if|then|else|elif|fi|while|until|for|do|done|case|esac|select|function|coproc)\b)/i;
const literal = (v) => v !== '' && !/[$`%()]/.test(v);

/** Which variables the command may resolve (plan 103 S6 review). A name resolves only when (a) its one assignment is a plain
 *  `NAME=value` or `export NAME=value` at the top level (not after `&&`, `||` or `|`, not before a `|` or `||`, not inside a
 *  subshell, loop, function or block) with a literal value, and nothing else in the command touches it (`unset`, `read`,
 *  `+=`, `for NAME`, `declare`, `local`, `${NAME:...}`, `export NAME`, a second assignment); or (b) it is touched nowhere and
 *  comes from the hook's environment. A touched name stays null, so it never falls back to the environment. In PowerShell
 *  only `$env:NAME` resolves, by (b). Returns { segs, vars, assign }: the segments as token lists, the Map for expandVars,
 *  and the values recordAssignments applies when it reaches the assignment's segment. */
export function scanCommand(cmd, powershell = false) {
  const segs = segmentsEx(cmd);
  const vars = new Map(); const assign = new Map();
  vars.ps = powershell;
  const counts = new Map(); const tainted = new Set();
  const bump = (n) => counts.set(n, (counts.get(n) ?? 0) + 1);
  const all = segs.flatMap((s) => s.tokens);
  if (powershell) {
    for (const [i, t] of all.entries()) {
      for (const m of t.matchAll(/(?<!\$\{|[$\w])env:(\w+)/gi)) tainted.add(m[1].toLowerCase()); // Env:NAME as a path: Set-Item, Remove-Item...
      const m = /^\$\{?env:(\w+)\}?(.*)$/is.exec(t);
      if (m && (/^[-+*/%]?=/.test(m[2]) || /^[-+*/%]?=(?!=)/.test(all[i + 1] ?? ''))) tainted.add(m[1].toLowerCase());
      if (/^\[environment\]::/i.test(t) || ALL_TAINT_HEADS.has(t.toLowerCase()) || /^(?:set-item|si|remove-item|ri|new-item|ni|clear-item|set-variable|sv|new-variable|nv)$/i.test(t)) vars.hideEnv = true;
    }
    for (const n of tainted) vars.set(n, null);
    return { segs: segs.map((s) => s.tokens), vars, assign };
  }
  if (/\(\(/.test(cmd)) vars.hideEnv = true; // arithmetic can assign
  // Plan 103 review round 2: a comment, an escape, a heredoc or a command substitution can make text look like a segment the
  // shell never runs (`# x; W=/wt`, `echo \; W=/wt`, `<<EOF` bodies), so nothing resolves: every $VAR stays blocked.
  if (/[#\\`]|<<|\$\(/.test(cmd)) { vars.hideEnv = true; return { segs: segs.map((s) => s.tokens), vars, assign }; }
  for (const { tokens } of segs) {
    tokens.forEach((t, j) => {
      for (const m of t.matchAll(LOOSE_ASSIGN)) bump(m[1]);
      for (const m of t.matchAll(/\$\{!?([A-Za-z_]\w*)(?=[^\w}])/g)) tainted.add(m[1]);
      const head = t.replace(/^[({]+/, '').toLowerCase();
      if (ALL_TAINT_HEADS.has(head)) vars.hideEnv = true;
      if (NAME_TAINT_HEADS.has(head)) {
        const names = head === 'for' || head === 'select' ? tokens.slice(j + 1, j + 2) : tokens.slice(j + 1).filter((a) => !a.startsWith('-') && !a.includes('='));
        for (const a of names) { const n = /^[A-Za-z_]\w*/.exec(a)?.[0]; if (n) tainted.add(n); }
      }
    });
  }
  for (const n of [...counts.keys(), ...tainted]) vars.set(n, null);
  let compound = false;
  segs.forEach(({ tokens, before }, i) => {
    const rest = tokens[0] === 'export' ? tokens.slice(1) : tokens;
    const sure = !compound && !vars.hideEnv && rest.length && rest.every((t) => ASSIGN.test(t))
      && ['', ';', '\n'].includes(before) && !['|', '||'].includes(segs[i + 1]?.before ?? '');
    if (sure) {
      const pairs = rest.map((t) => [t.slice(0, t.indexOf('=')), t.slice(t.indexOf('=') + 1)]);
      for (const [n, v] of pairs) if (counts.get(n) === 1 && !tainted.has(n) && literal(v)) assign.set(i, [...(assign.get(i) ?? []), [n, v]]);
    }
    if (COMPOUND.test(tokens[0]) || tokens.some((t) => /[`(){}]/.test(t))) compound = true;
  });
  return { segs: segs.map((s) => s.tokens), vars, assign };
}

/** True when the segment only assigns (`TREE=/x`, `export TREE=/x`, `M+=x`), so it is no command; the values scanCommand
 *  found sure for segment `plan` are recorded in `vars`. */
export function recordAssignments(tokens, vars, plan = []) {
  if (vars.ps) return false;
  const rest = /^(?:export|declare|local|readonly)$/i.test(tokens[0] ?? '') ? tokens.slice(1) : tokens;
  if (!rest.length || !rest.every((t) => /^[A-Za-z_]\w*\+?=/.test(t))) return false;
  for (const [n, v] of plan) vars.set(n, v);
  return true;
}

const isGit = (t) => /^git(\.exe)?$/i.test(t);

/** Parse `git [global options] <verb> <args>` from tokens; returns { dir, verb, args, config, otherOptions } with -C
 *  applied, each -c value, and otherOptions true when any other global option but --no-pager/-P was given (--git-dir,
 *  --config-env, --exec-path, --bare...: each can change what a command acts on). */
export function parseGit(tokens, dir, vars = new Map()) {
  let i = 1; let d = dir; const config = []; let otherOptions = false;
  while (i < tokens.length && tokens[i].startsWith('-')) {
    const t = tokens[i];
    if (t === '-C') { const p = tokens[i + 1] === undefined ? null : expandVars(tokens[i + 1], vars); d = p === null || /%/.test(p) ? null : path.resolve(d ?? '.', p); i += 2; continue; }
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
  const scan = scanCommand(String(input.tool_input?.command ?? ''), input.tool_name === 'PowerShell');
  const { vars } = scan;
  for (const [index, seg] of scan.segs.entries()) {
    let tokens = seg; const isFirst = first; first = false;
    if (recordAssignments(tokens, vars, scan.assign.get(index))) { prev = tokens; continue; }
    // A loop or block body (`do git ...`, `then git ...`, `{ git ...`, `(git ...`) is judged like a plain command.
    tokens = [tokens[0].replace(/^(?:\$\(|\(|\{)+(?=.)/, ''), ...tokens.slice(1)];
    while (tokens.length > 1 && (WRAPPERS.has(lower(tokens[0])) || /^(?:then|do|else|\{)$/i.test(tokens[0]))) tokens = tokens.slice(1);
    if (CD.has(lower(tokens[0]))) {
      const p = tokens.slice(1).find((t) => !t.startsWith('-'));
      // A leading ~ or ~/ is the home folder (bash and Git Bash alike); ~user and a ~ inside a path (a Windows short name) stay unresolved.
      const home = p !== undefined && /^~(?:[/\\]|$)/.test(p) ? expandVars(path.join(os.homedir(), p.slice(2)), vars) : undefined;
      const x = p === undefined ? undefined : home !== undefined ? home : /^~/.test(p) ? null : expandVars(p, vars);
      dir = p === undefined ? dir : x === null || /%/.test(x) ? null : path.resolve(dir ?? '.', x);
      prev = tokens; continue;
    }
    if (killByName(tokens, prev)) return { block: true, reason: MSG.kill };
    if (isGit(tokens[0])) {
      const g = parseGit(tokens, dir, vars);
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
