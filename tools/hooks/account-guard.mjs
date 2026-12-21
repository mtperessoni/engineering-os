#!/usr/bin/env node
// account-guard: PreToolUse hook that enforces R-ACCT-01, each work context uses only its own accounts.
// The map is user-level, ~/.claude/account-map.json (EOS_ACCOUNT_MAP overrides it), and never tracked: it names real
// addresses, so a tracked copy would be the leak it prevents.
//   { "contexts": { "<name>": { "remotes": ["host/org/"], "paths": ["C:/dir/"], "gitEmail": "...",
//                               "claudeAccount": "..." | ["...", "..."], "mcpServers": ["server"] } },
//     "forbiddenEverywhere": ["..."] }
// It blocks (exit 2, reason on stderr; the reason never repeats a forbidden address):
//   git commit   under an identity that is not the context's (config, -c, --author, GIT_*_EMAIL), with a forbidden
//                address in the command text, the message file or the added lines, or with a message file it cannot
//                judge (one the command neither names as readable nor writes itself; a `$VAR` path resolves from the hook's
//                environment or a same-command assignment, plan 103 S6)
//   git config   setting user.email to an identity that is not the context's
//   git push     to a remote of another context, or when an unpushed commit carries another context's identity or a
//                forbidden address
//   mcp__*       a mapped server used outside its context, reads included; a forbidden address sent to any server
//   Write, Edit, NotebookEdit   a forbidden address in the new text
//   gh, curl, wget and web cmdlets   a forbidden address anywhere in the command
//   mcp__claude_ai_*   a claude.ai connector, which acts as the Claude login, in a mapped context that is not the login's
// Any of the owner's Claude logins may run any context (owner, 2026-11-15): the login itself is never judged, only what
// a connected tool sees. Reads and searches stay free, and removing an address is never blocked. No map means no opinion,
// and unreadable input fails open. Known limits: a command hidden in quotes (bash -c "...") or a directory held in a
// variable the hook cannot resolve (not in its environment or a same-command assignment) is not judged; the hook runs before the command, so `git add x && git commit` in one call shows no staged
// diff and the push check catches it; merge, cherry-pick, rebase and aliases are judged only at push; a git call that
// times out judges nothing. The git identity comes from the git config, which holds outside Claude too. A safety net
// (R-SAFE-01).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { scanCommand, parseGit, expandVars, recordAssignments, WRAPPERS, CD } from './guard.mjs';

const SHELLS = new Set(['Bash', 'PowerShell']);
const FILE_TOOLS = new Set(['Write', 'Edit', 'NotebookEdit']);
const OUTWARD = /\b(?:gh|curl|wget|invoke-restmethod|invoke-webrequest|irm|iwr)\b/i;
const GIT_BINARY = /(?:^|[\\/])git(?:\.exe)?$/i;
const SHELL_PREFIX = /^(?:then|do|else|\{)$/i;
const lower = (s) => String(s ?? '').toLowerCase();
const OK = { block: false };

function git(cwd, ...args) {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 8000, maxBuffer: 1 << 27, windowsHide: true }); } catch { return ''; }
}

const slashes = (p) => lower(p).split('\\').join('/');
const samePath = (a, b) => Boolean(a && b) && slashes(path.resolve(a)) === slashes(path.resolve(b));

/** The context a remote URL text belongs to; `host:org/` (SSH) counts as `host/org/`. Null when none matches. */
function contextOfUrls(urls, map) {
  const text = lower(urls).replace(/:/g, '/');
  for (const [name, c] of Object.entries(map.contexts ?? {})) if ((c.remotes ?? []).some((r) => text.includes(lower(r)))) return name;
  return null;
}

/** The context of a directory: by any of its remotes first, then by a path prefix. Null when none matches. */
export function contextOf(dir, map) {
  if (!dir) return null;
  const byRemote = contextOfUrls(git(dir, 'config', '--get-regexp', '^remote\\..*\\.url$'), map);
  if (byRemote) return byRemote;
  const here = `${slashes(dir)}/`;
  for (const [name, c] of Object.entries(map.contexts ?? {})) if ((c.paths ?? []).some((p) => here.startsWith(slashes(p)))) return name;
  return null;
}

const forbiddenIn = (text, map) => (map.forbiddenEverywhere ?? []).some((f) => lower(text).includes(lower(f)));
const addedLines = (diff) => diff.split('\n').filter((l) => l.startsWith('+')).join('\n');

/** A real address unless the map forbids it, so that a reason never repeats a forbidden one. */
const shown = (address, name, map) => (forbiddenIn(address, map) ? `the login of context "${name}"` : address);

const MSG = {
  identity: (name, want, map) => `Blocked by account-guard (R-ACCT-01): this repository belongs to context "${name}", whose git identity is ${shown(want, name, map)}. Fix the identity (the ~/.gitconfig includes), never override it for one commit.`,
  commitText: 'Blocked by account-guard (R-ACCT-01): the commit message or the added lines contain an address the account map forbids. Remove it; refer to the person by name or role.',
  messageFile: 'Blocked by account-guard (R-ACCT-01): the commit message file cannot be read here, so its text cannot be judged. Write it first, or in this same command, and name it by a literal path.',
  pushRemote: (name, there) => `Blocked by account-guard (R-ACCT-01): this repository belongs to context "${name}", and this push goes to a remote of context "${there}". Never send one context's commits to another's remote.`,
  pushIdentity: (name, email) => `Blocked by account-guard (R-ACCT-01): an unpushed commit in this "${name}" repository was made as ${email}, an identity of another context. In a worktree, rewrite the unpushed commits with: git rebase --exec "git commit --amend --no-edit --reset-author" <base>`,
  pushForbidden: 'Blocked by account-guard (R-ACCT-01): an unpushed commit carries an address the account map forbids, as its author, in its message or in its added lines. In a worktree, rewrite the unpushed commits with: git rebase --exec "git commit --amend --no-edit --reset-author" <base>; an address in the content or the message needs a new commit series without it.',
  server: (server, owner, here) => `Blocked by account-guard (R-ACCT-01): MCP server "${server}" is logged in with the account of context "${owner}", and this session's directory is ${here ? `in context "${here}"` : 'in no mapped context'}. Open the session in a "${owner}" repository; never use it from here.`,
  text: 'Blocked by account-guard (R-ACCT-01): this would write or send an address the account map forbids. Remove it; refer to the person by name or role.',
  connector: (server, login, here, known) => `Blocked by account-guard (R-ACCT-01): the claude.ai connector "${server}" acts as this session's Claude login, which ${
    !known ? 'cannot be read here' : login ? `belongs to context "${login}"` : 'belongs to no context of the account map'}, and this session's directory is in context "${here}". Use that context's own MCP server here, or run this session under a login of "${here}".`,
};

/** A context's Claude logins: `claudeAccount` is one address or a list (the owner has several logins). */
const loginsOf = (c) => [c?.claudeAccount ?? []].flat().filter(Boolean).map(lower);
/** A context that lists this login, or null; one that `prefer` names first, so a login listed twice counts for both. */
const loginContext = (map, account, prefer = null) => {
  if (!account) return null;
  const has = (c) => loginsOf(c).includes(lower(account));
  if (prefer && has(map.contexts?.[prefer])) return prefer;
  return Object.entries(map.contexts ?? {}).find(([, c]) => has(c))?.[0] ?? null;
};

/** The identities a commit command would use: config or -c, then --author and the environment overrides. */
function identities(tokens, g, raw) {
  const out = [];
  let override = null;
  for (let i = 1; i < tokens.length - 1; i++) {
    if (lower(tokens[i]) === g.verb) break;
    if (tokens[i] !== '-c') continue;
    const [key, ...value] = tokens[i + 1].split('=');
    if (lower(key) === 'user.email') override = value.join('=');
    if (lower(key) === 'author.email' || lower(key) === 'committer.email') out.push(value.join('='));
  }
  out.push(override ?? git(g.dir, 'config', 'user.email').trim());
  g.args.forEach((a, i) => {
    const value = a.startsWith('--author=') ? a.slice('--author='.length) : a === '--author' ? g.args[i + 1] : null;
    if (value) out.push(/<([^>]+)>/.exec(value)?.[1] ?? value);
  });
  for (const m of raw.matchAll(/GIT_(?:AUTHOR|COMMITTER)_EMAIL\s*=\s*['"]?([^\s'";]+)/gi)) out.push(m[1]);
  return out.filter(Boolean);
}

/** The text of the message file, and whether it cannot be judged: unreadable, and not written by this same command. */
function messageFile(args, dir, raw, vars) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const p = a === '-F' || a === '--file' ? args[i + 1] : a.startsWith('--file=') ? a.slice('--file='.length) : /^-F./.test(a) ? a.slice(2) : null;
    if (!p) continue;
    if (p === '-') return { text: '', unjudged: !raw.includes('<<') };
    try {
      const file = dir ? expandVars(p, vars) : null; // a variable resolves from the environment or an assignment (plan 103 S6)
      if (!file || /%/.test(file)) throw new Error('unresolved');
      return { text: fs.readFileSync(path.resolve(dir, nativePath(file)), 'utf8'), unjudged: false };
    } catch {
      return { text: '', unjudged: raw.split(path.basename(p)).length <= 2 };
    }
  }
  return { text: '', unjudged: false };
}

function commitVerdict(tokens, g, raw, name, map, vars) {
  if (name) {
    const want = map.contexts[name].gitEmail;
    if (want && identities(tokens, g, raw).some((e) => lower(e) !== lower(want))) return { block: true, reason: MSG.identity(name, want, map) };
  }
  const all = g.args.some((a) => a === '--all' || /^-[a-z]*a[a-z]*$/i.test(a));
  const diff = g.dir ? (all && git(g.dir, 'diff', 'HEAD', '-U0')) || git(g.dir, 'diff', '--cached', '-U0') : '';
  const message = messageFile(g.args, g.dir, raw, vars);
  if (forbiddenIn(`${raw}\n${message.text}\n${addedLines(diff)}`, map)) return { block: true, reason: MSG.commitText };
  if (message.unjudged) return { block: true, reason: MSG.messageFile };
  return OK;
}

/** The revisions a push sends: the named local branches, every branch with --all, else HEAD. */
function pushRevisions(args) {
  if (args.includes('--all')) return ['--branches'];
  const named = args.filter((a) => !a.startsWith('-')).slice(1).map((a) => a.split(':')[0]).filter(Boolean);
  return named.length ? named : ['HEAD'];
}

function pushVerdict(g, name, map) {
  if (!g.dir) return OK;
  const destination = g.args.find((a) => !a.startsWith('-'));
  if (name && destination) {
    const there = contextOfUrls(/[:/@]/.test(destination) ? destination : git(g.dir, 'config', `remote.${destination}.url`), map);
    if (there && there !== name) return { block: true, reason: MSG.pushRemote(name, there) };
  }
  const revs = pushRevisions(g.args);
  const emails = new Set(git(g.dir, 'log', ...revs, '--not', '--remotes', '--format=%ae%n%ce').split('\n').map(lower).filter(Boolean));
  const others = new Set();
  for (const [n, c] of Object.entries(map.contexts ?? {})) if (n !== name) for (const e of [c.gitEmail, ...loginsOf(c)]) if (e) others.add(lower(e));
  if (name) for (const e of [map.contexts[name].gitEmail, ...loginsOf(map.contexts[name])]) if (e) others.delete(lower(e));
  for (const e of emails) {
    if (forbiddenIn(e, map)) return { block: true, reason: MSG.pushForbidden };
    if (name && others.has(e)) return { block: true, reason: MSG.pushIdentity(name, e) };
  }
  const messages = git(g.dir, 'log', ...revs, '--not', '--remotes', '--format=%B');
  const patches = git(g.dir, 'log', ...revs, '--not', '--remotes', '-p', '-U0', '--format=');
  if (forbiddenIn(`${messages}\n${addedLines(patches)}`, map)) return { block: true, reason: MSG.pushForbidden };
  return OK;
}

/** A leading ~ becomes the home folder; on Windows, Git Bash paths (/c/..., /tmp/...) become paths Node can resolve.
 *  Elsewhere /c/ and /tmp/ are real folders and stay as they are. A ~ inside a path is a Windows short name. */
function nativePath(token, platform = process.platform) {
  if (/^~[/\\]/.test(token)) return path.join(os.homedir(), token.slice(2));
  if (platform !== 'win32') return token;
  if (/^\/[a-z]\//i.test(token)) return `${token[1]}:/${token.slice(3)}`;
  if (/^\/tmp\//.test(token)) return path.join(os.tmpdir(), token.slice(5));
  return token;
}

/** The verdict on `git config user.email <value>`; reading it, or another key, is free. */
function configVerdict(g, map) {
  const [key, value] = g.args.filter((a) => !a.startsWith('-'));
  if (lower(key) !== 'user.email' || !value) return OK;
  const name = contextOf(g.dir, map);
  const want = name && map.contexts[name].gitEmail;
  return want && lower(value) !== lower(want) ? { block: true, reason: MSG.identity(name, want, map) } : OK;
}

function shellVerdict(input, map) {
  const raw = String(input.tool_input?.command ?? '').replace(/(?:\\|`)\r?\n/g, ' ');
  if (OUTWARD.test(raw) && forbiddenIn(raw, map)) return { block: true, reason: MSG.text };
  let dir = input.cwd ?? process.cwd();
  const scan = scanCommand(raw, input.tool_name === 'PowerShell');
  const { vars } = scan;
  for (const [index, seg] of scan.segs.entries()) {
    let tokens = seg.map((t) => nativePath(t.replace(/^(?:\$\(|\(|\{)+(?=.)/, '')));
    if (recordAssignments(tokens, vars, scan.assign.get(index))) continue;
    while (tokens.length > 1 && (WRAPPERS.has(lower(tokens[0])) || SHELL_PREFIX.test(tokens[0]) || /^[A-Za-z_]\w*=/.test(tokens[0]))) tokens = tokens.slice(1);
    if (CD.has(lower(tokens[0]))) {
      const p = tokens.slice(1).find((t) => !t.startsWith('-'));
      const x = p === undefined ? undefined : expandVars(p, vars);
      dir = p === undefined ? dir : x === null || /%/.test(x) ? null : path.resolve(dir ?? '.', nativePath(x));
      continue;
    }
    // Anywhere in the segment: `if ($?) { git ... }`, `timeout 30 git ...`, `true & git ...`, a full path to git.
    for (let i = 0; i < tokens.length; i++) {
      if (!GIT_BINARY.test(tokens[i])) continue;
      const call = tokens.slice(i);
      const g = parseGit(call, dir, vars);
      let v = OK;
      if (g.verb === 'config') v = configVerdict(g, map);
      if (g.verb === 'commit') v = commitVerdict(call, g, raw, contextOf(g.dir, map), map, vars);
      if (g.verb === 'push') v = pushVerdict(g, contextOf(g.dir, map), map);
      if (v.block) return v;
    }
  }
  return OK;
}

/** { block, reason } or { block: false } for one hook input. account: the Claude login, for the claude.ai connectors, or a
 *  function that reads it; it is called only for a claude.ai connector, so no other call parses `.claude.json`. */
export function verdict(input, { map, account, mapFile }) {
  const tool = String(input?.tool_name ?? '');
  const cwd = input?.cwd ?? process.cwd();
  if (SHELLS.has(tool)) return shellVerdict(input, map);
  const text = () => JSON.stringify(input.tool_input ?? {});
  if (FILE_TOOLS.has(tool)) {
    const { file_path, notebook_path, content, new_string, new_source } = input.tool_input ?? {};
    if (samePath(file_path ?? notebook_path, mapFile)) return OK;
    return forbiddenIn(`${content ?? ''}\n${new_string ?? ''}\n${new_source ?? ''}`, map) ? { block: true, reason: MSG.text } : OK;
  }
  if (!tool.startsWith('mcp__')) return OK;
  const server = tool.slice('mcp__'.length).split('__')[0];
  // A claude.ai connector is logged in as the Claude login itself: its context is the login's, whatever the map lists.
  if (server.startsWith('claude_ai_')) {
    const here = contextOf(cwd, map);
    const who = typeof account === 'function' ? account() : account; // plan 104 S5: .claude.json is read only here
    const login = loginContext(map, who, here);
    if (here && login !== here) return { block: true, reason: MSG.connector(server, login, here, Boolean(who)) };
  } else {
    const owner = Object.entries(map.contexts ?? {}).find(([, c]) => (c.mcpServers ?? []).includes(server))?.[0];
    const here = owner ? contextOf(cwd, map) : null;
    if (owner && owner !== here) return { block: true, reason: MSG.server(server, owner, here) };
  }
  if (forbiddenIn(text(), map)) return { block: true, reason: MSG.text };
  return OK;
}

/** The address of the Claude login this session runs under. */
function claudeAccount() {
  const dir = process.env.CLAUDE_CONFIG_DIR;
  const file = dir ? path.join(dir, '.claude.json') : path.join(os.homedir(), '.claude.json');
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).oauthAccount?.emailAddress ?? null; } catch { return null; }
}

function main() {
  const mapFile = process.env.EOS_ACCOUNT_MAP || path.join(os.homedir(), '.claude', 'account-map.json');
  if (!fs.existsSync(mapFile)) return 0;
  let input;
  let map;
  try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return 0; }
  try { map = JSON.parse(fs.readFileSync(mapFile, 'utf8')); } catch {
    process.stdout.write(`${JSON.stringify({ systemMessage: 'R-ACCT-01: the account map cannot be read, so account-guard is not protecting this session.' })}\n`);
    return 0;
  }
  try {
    const v = verdict(input, { map, account: claudeAccount, mapFile });
    if (v.block) { process.stderr.write(`${v.reason}\n`); return 2; }
  } catch { /* fail open */ }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main();
