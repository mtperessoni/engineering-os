#!/usr/bin/env node
// session-tree: is the folder this session runs in the ticket's own worktree (plan 065 W)? The owner makes a ticket's tree
// in Orca and opens the session there; a playbook reuses it instead of making another when it is a linked worktree of the
// target repository, names the ticket key as a whole token in its branch or folder, has no uncommitted change and no commit
// of its own beyond the base. Anything else: create, with the reason (a mismatched key is named so the owner can fix it).
// Read-only: it never moves a branch or touches the tree.
//   node tools/playbooks/session-tree.mjs --main <main checkout> --key <KEY> --base <ref, e.g. origin/dev> [--cwd <dir>]
// Prints {verdict, reason, tree, branch, own_commits, off_base, behind} as JSON; exit 0 (a verdict), 2 on bad arguments.
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const git = (cwd, ...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }).toString().trim();
const tryGit = (cwd, ...a) => { try { return git(cwd, ...a); } catch { return null; } };
const norm = (p) => path.resolve(p).replace(/\\/g, '/').toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KEY = /(?:^|[^A-Za-z0-9])([A-Za-z][A-Za-z0-9]*-\d+)(?![0-9])/;

export function sessionTree({ main, key, base, cwd = process.cwd() }) {
  const out = (verdict, reason, extra = {}) => ({ verdict, reason, tree: extra.tree ?? null, branch: extra.branch ?? null, own_commits: extra.own_commits ?? null, off_base: extra.off_base ?? null, behind: extra.behind ?? null });
  const top = tryGit(cwd, 'rev-parse', '--show-toplevel');
  if (!top) return out('create', 'the session folder is not a git tree');
  const mainTop = tryGit(main, 'rev-parse', '--show-toplevel');
  const common = (dir) => { const c = tryGit(dir, 'rev-parse', '--git-common-dir'); return c ? norm(path.resolve(dir, c)) : null; };
  if (!mainTop || common(top) !== common(mainTop)) return out('create', 'the session tree belongs to another repository', { tree: top });
  if (norm(top) === norm(mainTop)) return out('create', 'the session runs in the main checkout', { tree: top });
  const branch = tryGit(top, 'branch', '--show-current') || '';
  const names = [branch, path.basename(top)];
  const token = new RegExp(`(?:^|[^A-Za-z0-9])${esc(key)}(?![0-9])`, 'i');
  if (!names.some((n) => token.test(n))) {
    const other = names.map((n) => KEY.exec(n)?.[1]).find(Boolean);
    return out('create', other ? `the session tree names ${other}, not ${key}: fix its name in Orca if it is this ticket's` : 'the session tree names no ticket key', { tree: top, branch });
  }
  const status = tryGit(top, 'status', '--porcelain');
  if (status === null) return out('create', 'git status failed in the session tree', { tree: top, branch });
  if (status) return out('create', 'the session tree has uncommitted changes', { tree: top, branch });
  if (!tryGit(top, 'rev-parse', '--verify', '--quiet', `${base}^{commit}`)) return out('create', `the base ${base} is not found; fetch first`, { tree: top, branch });
  // Its own work: commits in neither the base nor the remote's default branch (origin/HEAD). A tree Orca cut from the
  // default branch (origin/main where the project's PRs go to dev) has commits off the base that are nobody's work here;
  // a commit pushed to the ticket's own remote branch (an earlier attempt, an open PR) is work, so it counts.
  const head = tryGit(top, 'rev-parse', '--verify', '--quiet', 'refs/remotes/origin/HEAD');
  const own = Number(git(top, 'rev-list', '--count', 'HEAD', '--not', base, ...(head ? [head] : [])));
  const offBase = Number(git(top, 'rev-list', '--count', `${base}..HEAD`));
  const behind = Number(git(top, 'rev-list', '--count', `HEAD..${base}`));
  const facts = { tree: top, branch, own_commits: own, off_base: offBase, behind };
  if (own > 0) return out('create', `the session tree has ${own} commit(s) of its own, beyond the base and the default branch${head ? '' : ' (origin/HEAD is not set: `git remote set-head origin -a` lets a tree cut from the default branch be reused)'}`, facts);
  return out('reuse', `the session tree is ${key}'s, clean, with no commit of its own${offBase ? ` (cut off the base: ${offBase} commit(s) not in ${base}; the playbook moves it to the base)` : ''}`, facts);
}

function main(argv) {
  const arg = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : undefined; };
  const [m, key, base] = [arg('main'), arg('key'), arg('base')];
  if (!m || !key || !base) { process.stderr.write('usage: session-tree.mjs --main <dir> --key <KEY> --base <ref> [--cwd <dir>]\n'); return 2; }
  process.stdout.write(JSON.stringify(sessionTree({ main: m, key, base, cwd: arg('cwd') ?? process.cwd() })) + '\n');
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
