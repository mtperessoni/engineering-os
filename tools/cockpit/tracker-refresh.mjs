// Keeps each tracker's list fresh while the page is open (plan 032 slice 4; plan 027 D3): the page reads files, and this
// starts tools/tracker-sync/sync.mjs hidden when a list is older than 15 minutes, one at a time, with a timeout, and stops
// it with the server. The tool itself checks the project's egress and credential before any call goes out.
import { spawn } from 'node:child_process';
import path from 'node:path';

export const TRACKER_MAX_AGE_MS = 15 * 60000;
const TIMEOUT_MS = 120000;
const SYNC = path.join(import.meta.dirname, '..', 'tracker-sync', 'sync.mjs');
const isTracker = (s) => s?.source === 'jira' || s?.source === 'clickup';

/** The hidden process, on the Vault of this server. */
export const syncCommand = (vault) => ({
  file: process.execPath, args: [SYNC],
  options: { windowsHide: true, stdio: 'ignore', env: { ...process.env, ...(vault ? { EOS_VAULT: vault } : {}) } },
});

/** What the page asks of the lists: how many and how fresh, never the tasks themselves. */
export const trackerSummary = (sources = []) => sources.filter(isTracker).map((s) => ({ project: s.project, source: s.source, state: s.state, synced: s.synced ?? null, error: s.error ?? null, tasks: s.tasks?.length ?? 0 }));

export function createTrackerRefresh({ vault, spawner, now = Date.now, timeoutMs = TIMEOUT_MS } = {}) {
  const start = spawner ?? (() => { const c = syncCommand(vault); return spawn(c.file, c.args, { ...c.options, windowsHide: true }); });
  let child = null;
  let startedAt = 0;
  let last = null;
  let timer = null;
  const ended = (code) => {
    clearTimeout(timer);
    child = null;
    last = { at: new Date(now()).toISOString(), code };
  };
  const run = () => {
    if (child) return false;
    startedAt = now();
    try { child = start(); } catch { ended(-1); return false; }
    const mine = child;
    mine.once('error', () => { if (child === mine) ended(-1); });
    mine.once('exit', (code) => { if (child === mine) ended(code); });
    timer = setTimeout(() => mine.kill(), timeoutMs);
    timer.unref?.();
    return true;
  };
  return {
    /** The button: reads at once, unless one is running. */
    refresh: run,
    /** The page's read: starts one when a list is old, and not again for 15 minutes whatever the last one answered. */
    ifOld: (sources = []) => {
      const old = sources.filter(isTracker).some((s) => !s.synced || now() - Date.parse(s.synced) >= TRACKER_MAX_AGE_MS);
      return old && now() - startedAt >= TRACKER_MAX_AGE_MS ? run() : false;
    },
    status: () => ({ running: Boolean(child), since: startedAt ? new Date(startedAt).toISOString() : null, last }),
    stop: () => { clearTimeout(timer); child?.kill(); },
  };
}
