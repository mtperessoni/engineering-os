// What the two single writers share (tools/vault-sync.mjs for the Vault, tools/artifacts/sync.mjs for the eos-artifacts branch):
// the stop that carries an exit code, the writer lock, and the pull-then-push half of a sync. Node, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export class SyncStop extends Error { constructor(message, code = 2) { super(message); this.code = code; } }

export const git = (dir, args, opts = {}) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', ...opts, windowsHide: true });
export const must = (dir, args, what, opts) => {
  const r = git(dir, args, opts);
  if (r.status !== 0) throw new SyncStop(`${what} failed: ${(r.stderr || r.stdout || '').trim().split('\n').slice(-6).join(' | ')}`);
  return r.stdout;
};
export const names = (s) => s.split('\0').filter(Boolean);
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

/** The writer lock of the checkout at `dir` (its own git dir). Returns its release function. */
export function takeLock(dir) {
  const gitDir = path.resolve(dir, must(dir, ['rev-parse', '--git-dir'], 'git rev-parse').trim());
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

/** `git pull --no-rebase` of `branch` when the remote has it (a conflict stops with code 3 and pushes nothing), then, only
 *  when `push`, `git push -u`. `env` replaces the environment of these git calls. */
export function integrate(dir, { remote, branch, pull = true, push = false, env } = {}) {
  const run = (args) => git(dir, args, env ? { env } : {});
  const gitDir = path.resolve(dir, must(dir, ['rev-parse', '--git-dir'], 'git rev-parse').trim());
  if (pull && run(['ls-remote', '--exit-code', '--heads', remote, branch]).status === 0) {
    const p = run(['pull', '--no-rebase', '--no-edit', remote, branch]);
    if (p.status !== 0) {
      const unmerged = names(must(dir, ['diff', '--name-only', '--diff-filter=U', '-z'], 'git diff'));
      if (unmerged.length || fs.existsSync(path.join(gitDir, 'MERGE_HEAD'))) {
        throw new SyncStop(`conflict in ${unmerged.length} file(s): ${unmerged.join(', ')}. Nothing was pushed; the owner resolves it.`, 3);
      }
      throw new SyncStop(`pull failed: ${(p.stderr || p.stdout || '').trim().split('\n').slice(-4).join(' | ')}`);
    }
  }
  if (!push) return { pushed: false };
  const ps = run(['push', '-u', remote, `HEAD:${branch}`]);
  if (ps.status !== 0) throw new SyncStop(`push refused: ${(ps.stderr || ps.stdout || '').trim().split('\n').slice(-8).join(' | ')}`);
  return { pushed: true };
}
