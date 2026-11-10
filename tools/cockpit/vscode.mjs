// One click to a live session's VS Code tab (plan 018 slice 2, D5). A vscode:// link goes to the last active VS Code
// window, and the Claude Code extension opens a second tab on the session when that window does not hold it; a browser
// launches one such link per click. So the server does it: it finds the window that holds the session's folder in
// VS Code's own window list (storage.json), brings that window forward with `code <its folder or workspace>`, then opens
// the session with `code --open-url`, which lands in the window just brought forward. Both run hidden through the
// CLI's Code.exe + cli.js, without a shell (R-OPS-03 hides every process the cockpit starts; bringing the window
// forward on the owner's click is the owner's exception, plan 018 item a).
import { spawn as nodeSpawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openLinks } from './records.mjs';

const STEP_GAP_MS = 400; // let the first step's window come forward before the URL is routed to the active window
const STEP_TIMEOUT_MS = 15000; // a `code` call hands its arguments to the running VS Code and exits in about a second

/** The code CLI without a shell: VSCODE_BIN; on Windows the Code.exe and cli.js beside the code.cmd on PATH (what the
 *  .cmd runs, with ELECTRON_RUN_AS_NODE=1); elsewhere `code` on PATH. Null when none is found. */
export function findCode({ env = process.env, exists = fs.existsSync, platform = process.platform } = {}) {
  const p = platform === 'win32' ? path.win32 : path.posix;
  // What a code.cmd in `dir` runs: a .cmd itself cannot run without a shell.
  const behindCmd = (dir) => {
    const exe = p.join(dir, '..', 'Code.exe'), cli = p.join(dir, '..', 'resources', 'app', 'out', 'cli.js');
    return exists(exe) && exists(cli) ? { exe, args: [cli], env: { ELECTRON_RUN_AS_NODE: '1' } } : null;
  };
  if (env.VSCODE_BIN) return platform === 'win32' && /\.cmd$/i.test(env.VSCODE_BIN) ? behindCmd(p.dirname(env.VSCODE_BIN)) : { exe: env.VSCODE_BIN, args: [], env: {} };
  for (const dir of String(env.PATH ?? env.Path ?? '').split(platform === 'win32' ? ';' : ':').filter(Boolean)) {
    if (platform !== 'win32') { if (exists(p.join(dir, 'code'))) return { exe: p.join(dir, 'code'), args: [], env: {} }; continue; }
    if (!exists(p.join(dir, 'code.cmd'))) continue;
    const found = behindCmd(dir);
    if (found) return found;
  }
  return null;
}

/** Rewrite the text outside JSON strings: rest(s, i) returns [text to keep, next index] for a character outside one. */
function outsideStrings(s, rest) {
  let out = '', i = 0;
  while (i < s.length) {
    if (s[i] === '"') {
      let j = i + 1;
      while (j < s.length && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
      out += s.slice(i, j + 1); i = j + 1;
    } else { const [keep, next] = rest(s, i); out += keep; i = next; }
  }
  return out;
}

/** JSON with comments and trailing commas (a .code-workspace file); null when it does not parse. Comments go first,
 *  then a comma before a closing bracket, both only outside strings. */
export function parseJsonc(text) {
  const bare = outsideStrings(String(text ?? ''), (s, i) => {
    if (s[i] === '/' && s[i + 1] === '/') { const e = s.indexOf('\n', i); return ['', e < 0 ? s.length : e]; }
    if (s[i] === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); return ['', e < 0 ? s.length : e + 2]; }
    return [s[i], i + 1];
  });
  const clean = outsideStrings(bare, (s, i) => [s[i] === ',' && /^,\s*[}\]]/.test(s.slice(i, i + 200)) ? '' : s[i], i + 1]);
  try { return JSON.parse(clean); } catch { return null; }
}

/** The local path of a file:// URI (a Windows drive loses its leading slash); null for any other scheme. */
export function fileUriPath(uri) {
  const m = /^file:\/\/([^/]*)(\/.*)$/.exec(String(uri ?? ''));
  if (!m) return null;
  let host, p;
  try { host = decodeURIComponent(m[1]); p = decodeURIComponent(m[2]); } catch { return null; }
  if (host && host.toLowerCase() !== 'localhost') return `//${host}${p}`; // a UNC share: \\host\share
  return /^\/[A-Za-z]:/.test(p) ? p.slice(1) : p;
}

const norm = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
const inside = (dir, p) => { const d = norm(dir), x = norm(p); return x === d || x.startsWith(`${d}/`); };

/** The open VS Code windows, the last active first: what to open to bring each forward (`target`, its folder or its
 *  .code-workspace file) and the folders it holds. storage: the text of VS Code's storage.json. */
export function vscodeWindows({ storage, readFile = (f) => fs.readFileSync(f, 'utf8') }) {
  let state;
  try { state = JSON.parse(storage)?.windowsState; } catch { return []; }
  const list = [state?.lastActiveWindow, ...(Array.isArray(state?.openedWindows) ? state.openedWindows : [])].filter(Boolean);
  const out = [];
  for (const w of list) {
    let win = null;
    if (w.folder) {
      const f = fileUriPath(w.folder);
      if (f) win = { target: f, folders: [f] };
    } else if (w.workspaceIdentifier?.configURIPath) {
      const file = fileUriPath(w.workspaceIdentifier.configURIPath);
      // Only a saved workspace: `code <untitled workspace.json>` would open the JSON as a file in the active window.
      let ws = null;
      try { ws = file && /\.code-workspace$/i.test(file) ? parseJsonc(readFile(file)) : null; } catch { ws = null; }
      if (ws && Array.isArray(ws.folders)) {
        const base = path.posix.dirname(file.replace(/\\/g, '/'));
        const folders = ws.folders.map((x) => (x?.path ? String(x.path).replace(/\\/g, '/') : fileUriPath(x?.uri)))
          .filter(Boolean).map((f) => (/^([A-Za-z]:)?\//.test(f) ? f : path.posix.join(base, f)));
        win = { target: file, folders };
      }
    }
    if (win && !out.some((o) => norm(o.target) === norm(win.target))) out.push(win);
  }
  return out;
}

/** The window that holds a folder: the one with the deepest folder containing it; the last active wins a tie. */
export function windowFor(cwd, windows) {
  if (!cwd) return null;
  let best = null, depth = -1;
  for (const w of windows) {
    for (const f of w.folders) {
      const d = norm(f).length;
      if (inside(f, cwd) && d > depth) { best = w; depth = d; }
    }
  }
  return best;
}

/** Every window that holds cwd at the deepest folder: more than one means a tie. */
export function holdersOf(cwd, windows) {
  if (!cwd) return [];
  const depth = (w) => Math.max(-1, ...w.folders.filter((f) => inside(f, cwd)).map((f) => norm(f).length));
  const best = Math.max(-1, ...windows.map(depth));
  return best < 0 ? [] : windows.filter((w) => depth(w) === best);
}

/** What to run for a session: bring its window forward, then open its tab. An error when it is not a live VS Code
 *  session (records.mjs openLinks says which are) or no open window holds its folder. */
export function openSteps(s, windows) {
  const link = openLinks(s)?.session;
  if (!link) return { error: 'this session is not open in VS Code (ended, or started in a terminal)' };
  const w = windowFor(s.cwd, windows);
  if (!w) return { error: `no open VS Code window holds ${s.cwd}` };
  return { window: w.target, steps: [[w.target], ['--open-url', link]] };
}

/** Plan 038, a take over: an ended session (the cockpit's own process has just let go) opened in the window that holds
 *  its folder, where the extension's `/open?session=` resumes it. Never a live one: that would be a second writer. */
export function resumeSteps(s, windows) {
  const id = String(s?.id ?? '');
  if (!/^[0-9a-f-]{8,}$/i.test(id)) return { error: 'no such session' };
  if (s.live) return { error: 'this session is still open somewhere: close it first' };
  const w = windowFor(s.cwd, windows);
  if (!w) return { error: `no open VS Code window holds ${s.cwd}` };
  return { window: w.target, steps: [[w.target], ['--open-url', `vscode://anthropic.claude-code/open?session=${encodeURIComponent(id)}`]] };
}

/** Where VS Code keeps its window list: %APPDATA% on Windows, Application Support on macOS, the XDG config elsewhere. */
export function storagePathFor({ platform = process.platform, env = process.env, home = os.homedir() } = {}) {
  const base = platform === 'win32' ? env.APPDATA ?? path.join(home, 'AppData', 'Roaming')
    : platform === 'darwin' ? path.join(home, 'Library', 'Application Support') : env.XDG_CONFIG_HOME ?? path.join(home, '.config');
  return path.join(base, 'Code', 'User', 'globalStorage', 'storage.json');
}
const defaultStorage = () => storagePathFor();

/** open(session): runs the steps hidden, one after the other; resolves with the window, rejects with the reason. Opens
 *  run one at a time (two at once would send the first URL to the second window), each step bounded by stepTimeoutMs. */
export function createOpener({ spawn = nodeSpawn, code = undefined, storagePath = defaultStorage(), readFile = (f) => fs.readFileSync(f, 'utf8'), delayMs = STEP_GAP_MS, stepTimeoutMs = STEP_TIMEOUT_MS, env = process.env } = {}) {
  const cli = code === undefined ? findCode({ env }) : code;
  const run = (args) => new Promise((resolve, reject) => {
    const child = spawn(cli.exe, [...cli.args, ...args], { windowsHide: true, shell: false, stdio: 'ignore', env: { ...env, ...cli.env } });
    const timer = setTimeout(() => { try { child.kill(); } catch { /* gone */ } reject(new Error(`code ${args[0]} did not finish in ${stepTimeoutMs} ms`)); }, stepTimeoutMs);
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('exit', (c) => { clearTimeout(timer); if (c === 0) resolve(); else reject(new Error(`code ${args[0]} exited with ${c}`)); });
  });
  let queue = Promise.resolve();
  return {
    open(s) {
      const next = queue.then(() => openOne(s));
      queue = next.catch(() => {});
      return next;
    },
    /** Plan 038: open an ended session's tab in the window of its folder, which resumes it there. */
    resume(s) {
      const next = queue.then(() => openOne(s, resumeSteps));
      queue = next.catch(() => {});
      return next;
    },
    /** Bring forward the window that holds a folder, nothing else (plan 025: the bridge then fills its tab's box). */
    forward(cwd) {
      const next = queue.then(() => forwardOne(cwd));
      queue = next.catch(() => {});
      return next;
    },
  };
  async function forwardOne(cwd) {
    let storage = '';
    try { storage = readFile(storagePath); } catch { /* no window list: reported below */ }
    const w = windowFor(cwd, vscodeWindows({ storage, readFile }));
    if (!w) throw new Error(`no open VS Code window holds ${cwd}`);
    if (!cli) throw new Error("VS Code's code command was not found on PATH (or set VSCODE_BIN)");
    await run([w.target]);
    return { window: w.target };
  }
  async function openOne(s, stepsOf = openSteps) {
    let storage = '';
    try { storage = readFile(storagePath); } catch { /* no window list: the steps report no window */ }
    const plan = stepsOf(s, vscodeWindows({ storage, readFile }));
    if (plan.error) throw new Error(plan.error);
    if (!cli) throw new Error("VS Code's code command was not found on PATH (or set VSCODE_BIN)");
    for (const [i, args] of plan.steps.entries()) {
      if (i) await new Promise((r) => setTimeout(r, delayMs));
      await run(args);
    }
    return { window: plan.window };
  }
}
