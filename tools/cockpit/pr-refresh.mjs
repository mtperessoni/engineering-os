// Keeps each task's pull requests fresh while the page is open (owner, 2026-11-11): the run log's SessionStart hook syncs
// them only when a session starts, so a PR merged while no session started never reached Done. Each snapshot rebuild with
// a page connected asks; this starts tools/pr-sync/sync.mjs --every 15 hidden, at most once per 15 minutes, one at a
// time, with a timeout, and stops it with the server. The tool's own mark (<Vault>/local/pr-sync-last.json) keeps the
// hook and this to one sync per 15 minutes between them.
import { spawn } from 'node:child_process';
import path from 'node:path';

export const PR_EVERY_MIN = 15;
const TIMEOUT_MS = 5 * 60000;
const SYNC = path.join(import.meta.dirname, '..', 'pr-sync', 'sync.mjs');

/** The hidden process, on the Vault of this server. */
export const prSyncCommand = (vault) => ({
  file: process.execPath, args: [SYNC, '--every', String(PR_EVERY_MIN)],
  options: { windowsHide: true, stdio: 'ignore', env: { ...process.env, ...(vault ? { EOS_VAULT: vault } : {}) } },
});

export function createPrRefresh({ vault, spawner, now = Date.now, timeoutMs = TIMEOUT_MS } = {}) {
  const start = spawner ?? (() => { const c = prSyncCommand(vault); return spawn(c.file, c.args, { ...c.options, windowsHide: true }); });
  let child = null;
  let startedAt = -Infinity;
  let timer = null;
  const ended = () => { clearTimeout(timer); child = null; };
  return {
    /** Starts one unless one runs or the last started less than PR_EVERY_MIN ago; true when it started. */
    tick: () => {
      if (child || now() - startedAt < PR_EVERY_MIN * 60000) return false;
      startedAt = now();
      try { child = start(); } catch { ended(); return false; }
      const mine = child;
      mine.once('error', () => { if (child === mine) ended(); });
      mine.once('exit', () => { if (child === mine) ended(); });
      timer = setTimeout(() => mine.kill(), timeoutMs);
      timer.unref?.();
      return true;
    },
    running: () => Boolean(child),
    stop: () => { clearTimeout(timer); child?.kill(); },
  };
}
