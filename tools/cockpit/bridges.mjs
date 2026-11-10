// The cockpit's side of the VS Code bridge (plan 025; vscode-bridge/bridge.mjs is the other side). Each open window
// registers {pid, port, token, folders}; this finds the window of a session's folder (the rule of vscode.mjs) and asks it
// to put the text in the box of the session's chat tab, or to open a new tab. The owner presses Enter in VS Code.
import fs from 'node:fs';
import path from 'node:path';
import { pidAlive } from './sources/registry.mjs';
import { bridgesDir } from './vscode-bridge/bridge.mjs';
import { holdersOf } from './vscode.mjs';

const CALL_MS = 15000; // a tab just opened takes seconds to load its box
const HEALTH_MS = 2000;
const GAP_MS = 400; // the window comes forward before its box takes focus

export function createBridges({ dir = bridgesDir(), alive = pidAlive, fetchFn = (...a) => fetch(...a), forward = async () => {}, gapMs = GAP_MS } = {}) {
  function read() {
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)); } catch { /* no window yet */ }
    const out = [];
    for (const f of names) {
      let b;
      try { b = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { continue; }
      if (b && Array.isArray(b.folders) && alive(b.pid)) out.push(b);
    }
    return out.sort((x, y) => x.pid - y.pid);
  }

  /** A registration can outlive its window after a crash, and the port can be someone else's by now. */
  async function answers(b) {
    try {
      const r = await fetchFn(`http://127.0.0.1:${b.port}/health`, { method: 'GET', headers: { 'x-bridge-token': b.token }, signal: AbortSignal.timeout(HEALTH_MS) });
      return r.ok && (await r.json()).pid === b.pid;
    } catch { return false; }
  }

  async function call(b, route, body, cwd, { front = true } = {}) {
    // Before the window comes forward: while the browser has the focus, the page can still copy the text.
    if (!await answers(b)) throw new Error('that VS Code window does not answer: reload it');
    if (front) {
      try { await forward(cwd); } catch { /* the text still goes to its box, on the clipboard too */ }
      if (gapMs) await new Promise((r) => setTimeout(r, gapMs));
    }
    const r = await fetchFn(`http://127.0.0.1:${b.port}${route}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-bridge-token': b.token }, body: JSON.stringify(body), signal: AbortSignal.timeout(CALL_MS),
    });
    const v = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(v.error ?? `the VS Code window answered ${r.status}`);
    return v;
  }

  /** The one connected window that holds a live VS Code session's folder; it rejects otherwise. */
  function holderOf(s) {
    if (!s?.live || s.entrypoint !== 'claude-vscode') throw new Error('this session is not open in VS Code');
    const held = holdersOf(s.cwd, read());
    if (!held.length) throw new Error(`no connected VS Code window holds ${s.cwd}`);
    // Nothing says which of them has the tab, and the other one would open a second tab on a live session.
    if (held.length > 1) throw new Error(`${held.length} VS Code windows hold ${s.cwd}: close one`);
    return held[0];
  }

  return {
    /** The connected windows, without their tokens. */
    windows: () => read().map((b) => ({ id: b.pid, folders: b.folders })),
    /** The text in the box of a live VS Code session's chat tab. */
    compose(s, text) {
      let b;
      try { b = holderOf(s); } catch (e) { return Promise.reject(e); }
      return call(b, '/compose', { session: s.id, text }, s.cwd);
    },
    /** Plan 041 slice 5: close a live VS Code session's chat tab, so the cockpit can take it; the window stays behind. */
    release(s) {
      let b;
      try { b = holderOf(s); } catch (e) { return Promise.reject(e); }
      return call(b, '/release', { session: s.id }, s.cwd, { front: false });
    },
    /** A new chat tab in a window, with the prompt in its box. */
    start(windowId, prompt) {
      const b = read().find((x) => x.pid === windowId);
      if (!b) return Promise.reject(new Error('that VS Code window is no longer connected'));
      return call(b, '/new', { prompt }, b.folders[0]);
    },
  };
}
