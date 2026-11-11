// The Vault's one writer (slice 0.1c; stores-and-layout rule 4): derive the term list, take a lock, stage only the
// given paths (never `git add -f`), commit through a message file, `git pull --no-rebase`, push. A conflict stops
// the run and is reported; this script never resolves it.
// Usage: node tools/vault-sync.mjs --vault <path> --paths <p1,p2,...> (--message <text> | --message-file <file>) [--remote origin] [--push]
// Exit 0 synced (or nothing to do) · 3 conflict · 2 any other stop.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { derive } from './terms-derive.mjs';

export class SyncStop extends Error { constructor(message, code = 2) { super(message); this.code = code; } }

const git = (vault, args, opts = {}) => spawnSync('git', ['-C', vault, ...args], { encoding: 'utf8', ...opts, windowsHide: true });
const must = (vault, args, what) => {
  const r = git(vault, args);
  if (r.status !== 0) throw new SyncStop(`${what} failed: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-6).join(' | ')}`);
  return r.stdout;
};
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

/** The Vault's writer lock (also taken by tools/vault/rename-project.mjs). Returns its release function. */
export function takeLock(vault) {
  const gitDir = path.resolve(vault, must(vault, ['rev-parse', '--git-dir'], 'git rev-parse').trim());
  const f = path.join(gitDir, 'eos-sync.lock');
  for (let attempt = 0; attempt < 2; attempt++) {
    try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); return () => { try { fs.rmSync(f, { force: true }); } catch { /* gone */ } }; }
    catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const pid = Number(fs.readFileSync(f, 'utf8'));
      if (pid && alive(pid)) throw new SyncStop(`another sync holds the lock (process ${pid})`);
      fs.rmSync(f, { force: true }); // stale: its process is gone
    }
  }
  throw new SyncStop('cannot take the sync lock');
}

function cleanPaths(vault, paths) {
  if (!paths.length) throw new SyncStop('no paths given; the sync stages only the paths its run wrote');
  return paths.map((p) => {
    const n = p.replace(/\\/g, '/').replace(/^\.\//, '');
    if (!n || n.startsWith('/') || /^[a-z]:/i.test(n) || n.split('/').includes('..') || n.startsWith('-') || n.startsWith(':')) throw new SyncStop(`path "${p}" is not a plain relative path inside the Vault`);
    if (n === '.' || n === './') throw new SyncStop('the sync never stages the whole Vault');
    if (/[*?[\]]/.test(n)) throw new SyncStop(`path "${p}" holds a glob character; name each path the run wrote`);
    return n;
  });
}

// `push` defaults to false: until slice 0.4 imports R-OUT-01's OD-12 text, a Vault push runs only on the owner's
// request (plan D9). The push happens inside this process, where the harness's `ask` rules cannot see it, so the
// caller must ask for it explicitly (`--push`).
export function sync({ vault, paths, message, messageFile, remote = 'origin', push = false, log = () => {} }) {
  vault = path.resolve(vault);
  const list = cleanPaths(vault, paths);
  if (!message && !messageFile) throw new SyncStop('a commit message is required');
  try { derive({ vault }); } catch (e) { throw new SyncStop(`terms-derive failed: ${e.message}`); }
  const release = takeLock(vault);
  const tmps = [];
  try {
    const gitDir = path.resolve(vault, must(vault, ['rev-parse', '--git-dir'], 'git rev-parse').trim());
    const merging = () => fs.existsSync(path.join(gitDir, 'MERGE_HEAD'));
    if (merging()) throw new SyncStop('a merge is in progress in the Vault; the owner resolves it first', 3);
    const pre = names(must(vault, ['diff', '--cached', '--name-only', '-z'], 'git diff'));
    const under = (f) => list.some((p) => f === p || f.startsWith(p.replace(/\/?$/, '/')));
    const foreign = pre.filter((f) => !under(f));
    if (foreign.length) throw new SyncStop(`the index already holds ${foreign.length} staged path(s) outside the given paths (first: ${foreign[0]}); nothing was staged`);
    const add = git(vault, ['add', '-A', '--', ...list]);
    if (add.status !== 0) throw new SyncStop(`git add refused (an ignored path, or a path that does not exist): ${(add.stderr || '').trim().split('\n')[0]}`);
    const staged = names(must(vault, ['diff', '--cached', '--name-only', '-z'], 'git diff'));
    const stray = staged.filter((f) => !under(f));
    if (stray.length) throw new SyncStop(`staged paths outside the given paths: ${stray.length}`);
    let committed = false;
    if (staged.length) {
      let mf = messageFile;
      if (!mf) { mf = path.join(os.tmpdir(), `eos-sync-msg-${process.pid}.txt`); fs.writeFileSync(mf, message.replace(/\r?\n?$/, '\n')); tmps.push(mf); }
      const c = git(vault, ['commit', '-q', '-F', mf]);
      if (c.status !== 0) throw new SyncStop(`commit refused: ${(c.stderr || c.stdout || '').trim().split('\n').slice(-6).join(' | ')}`);
      committed = true;
    }
    const branch = must(vault, ['rev-parse', '--abbrev-ref', 'HEAD'], 'git rev-parse').trim();
    if (!must(vault, ['remote'], 'git remote').split('\n').includes(remote)) {
      log(`no remote "${remote}"; ${committed ? 'committed locally' : 'nothing to commit'}`);
      return { committed, pushed: false };
    }
    if (!push) {
      log(`${committed ? 'committed locally' : 'nothing to commit'}; not pushed: no --push (pushes run on the owner's request until 0.4)`);
      return { committed, pushed: false };
    }
    const remoteHas = git(vault, ['ls-remote', '--exit-code', '--heads', remote, branch]).status === 0;
    if (remoteHas) {
      const p = git(vault, ['pull', '--no-rebase', '--no-edit', remote, branch]);
      if (p.status !== 0) {
        const unmerged = names(must(vault, ['diff', '--name-only', '--diff-filter=U', '-z'], 'git diff'));
        if (unmerged.length || merging()) {
          throw new SyncStop(`conflict in ${unmerged.length} file(s): ${unmerged.join(', ')}. Nothing was pushed; the owner resolves it.`, 3);
        }
        throw new SyncStop(`pull failed: ${(p.stderr || p.stdout || '').trim().split('\n').slice(-4).join(' | ')}`);
      }
    }
    const ps = git(vault, ['push', '-u', remote, `HEAD:${branch}`]);
    if (ps.status !== 0) throw new SyncStop(`push refused: ${(ps.stderr || ps.stdout || '').trim().split('\n').slice(-8).join(' | ')}`);
    return { committed, pushed: true };
  } finally {
    for (const t of tmps) fs.rmSync(t, { force: true });
    release();
  }
}

const names = (s) => s.split('\0').filter(Boolean);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  try {
    const r = sync({
      vault: arg('--vault') || '.', paths: (arg('--paths') || '').split(',').map((s) => s.trim()).filter(Boolean),
      message: arg('--message'), messageFile: arg('--message-file'), remote: arg('--remote') || 'origin', push: process.argv.includes('--push'),
      log: (m) => console.log(`vault-sync: ${m}`),
    });
    console.log(`vault-sync: ${r.committed ? 'committed' : 'nothing to commit'}, ${r.pushed ? 'pushed' : 'not pushed'}`);
  } catch (e) {
    if (!(e instanceof SyncStop)) throw e;
    console.error(`vault-sync: ${e.message}`); process.exit(e.code);
  }
}
