// A project's connection test (plan 063 S5): the v2 Projects screen's button runs the tracker sync and the PR sync dry,
// for that project only, each hidden with a timeout, and answers ok or the reason for each. The syncs themselves check
// the egress and the credential before any call goes out, and redact their reasons; the cockpit never holds a secret.
// One test at a time; stopped with the server.
import { spawn as nodeSpawn } from 'node:child_process';
import path from 'node:path';
import { redactText } from '../run-log/log.mjs';

const TIMEOUT_MS = 120000;
const OUT_MAX = 256 * 1024;
const TOOLS = {
  tracker: path.join(import.meta.dirname, '..', 'tracker-sync', 'sync.mjs'),
  review: path.join(import.meta.dirname, '..', 'pr-sync', 'sync.mjs'),
};
const clean = (s) => redactText(String(s ?? '')).slice(0, 300);

/**
 * One sync, hidden, on this Vault: the JSON line it prints with `--json`. Rejects on no such line or the timeout.
 * @param {'tracker'|'review'} tool
 */
export function syncRun(tool, args, { vault, spawn = nodeSpawn, timeoutMs = TIMEOUT_MS, children = new Set() } = {}) {
  if (!TOOLS[tool]) return Promise.reject(new Error(`unknown sync ${tool}`));
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [TOOLS[tool], ...args], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, ...(vault ? { EOS_VAULT: vault } : {}) } });
    children.add(child);
    let out = '';
    const timer = setTimeout(() => { child.kill(); }, timeoutMs);
    timer.unref?.();
    child.stdout?.on('data', (b) => { if (out.length < OUT_MAX) out += String(b); });
    child.once('error', (e) => { clearTimeout(timer); children.delete(child); reject(e); });
    child.once('close', () => {
      clearTimeout(timer);
      children.delete(child);
      const line = out.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.startsWith('{')).at(-1);
      try { if (!line) throw new Error('x'); resolve(JSON.parse(line)); } catch { reject(new Error('the sync gave no answer (stopped or timed out)')); }
    });
  });
}

/** The tracker sync's answer for one project: tasks read, or why not; null ok when the project binds no tracker. */
export function trackerCheck(out, project) {
  if (!out || typeof out !== 'object') return { ok: false, text: 'the tracker sync gave no answer' };
  if (out.error) return { ok: false, text: clean(out.error) };
  const bad = [...(out.failed ?? []), ...(out.skipped ?? [])].find((x) => x?.project === project);
  if (bad) return { ok: false, text: clean(bad.reason) };
  const w = (out.written ?? []).find((x) => x?.project === project);
  return w ? { ok: true, text: `${Number(w.tasks) || 0} task(s) read` } : { ok: null, text: 'no tracker is bound' };
}

/** The PR sync's answer for one project: each repository that could not be read, else the PRs read. */
export function reviewCheck(out, project) {
  if (!out || typeof out !== 'object') return { ok: false, text: 'the PR sync gave no answer' };
  if (out.error) return { ok: false, text: clean(out.error) };
  const bad = (out.skipped ?? []).filter((x) => x?.project === project);
  if (bad.length) return { ok: false, text: clean(bad.map((x) => (x.repo ? `${x.repo}: ${x.reason}` : x.reason)).join('; ')) };
  return { ok: true, text: `${Number(out.prs) || 0} PR(s) read` };
}

/** @param {{vault?: string, run?: (tool: string, args: string[]) => Promise<any>}} [o] */
export function createConnectionTest({ vault, run } = {}) {
  const children = new Set();
  const runner = run ?? ((tool, args) => syncRun(tool, args, { vault, children }));
  let busy = false;
  const settle = (tool, check, project, args) => runner(tool, args).then((out) => check(out, project), (e) => ({ ok: false, text: clean(`the ${tool === 'tracker' ? 'tracker' : 'PR'} sync failed: ${e.message}`) }));
  return {
    running: () => busy,
    /** Both checks for one project, dry: nothing is written. */
    async test(project) {
      if (busy) throw Object.assign(new Error('a connection test is already running'), { code: 409 });
      busy = true;
      try {
        const args = ['--project', String(project), '--dry-run', '--json'];
        const [tracker, review] = await Promise.all([settle('tracker', trackerCheck, project, args), settle('review', reviewCheck, project, args)]);
        return { project, at: new Date().toISOString(), tracker, review };
      } finally { busy = false; }
    },
    stop: () => { for (const c of children) c.kill(); },
  };
}
