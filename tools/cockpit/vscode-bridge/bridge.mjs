// The cockpit's bridge into VS Code (plan 025). Runs inside each VS Code window, loaded by the installed stub (install.mjs).
// It serves 127.0.0.1 on a free port with a random token and registers {pid, port, token, folders} in
// ~/.claude/cockpit/bridges/<pid>.json, so the cockpit server finds the window that holds a session's folder.
//   POST /new      a new chat tab with the prompt in its box
//   POST /compose  a session's chat tab forward, with the text in its box
//   GET  /health
// The owner presses Enter in VS Code: the chat tab takes no outside "send" (extension 2.1.319), and what is sent is
// what the owner saw. Its open command fills the box of a tab it creates and drops the prompt on a tab already open, so
// /compose focuses the box and pastes, through VS Code's own paste command. The text stays on the clipboard as well, and
// only there ({pasted: false, reason}) when the paste could land anywhere else.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

export const OPEN = 'claude-vscode.primaryEditor.open';
export const FOCUS = 'claude-vscode.focus';
export const PASTE = 'editor.action.clipboardPasteAction';
export const MAX_TEXT = 4000; // the cockpit's REPLY.maxChars
const CHAT_TAB = 'claudeVSCodePanel';
const REVEALED_MS = 300; // a tab already open comes forward
const LOADING_MS = 2500; // a tab just created loads its webview
const FOCUS_MS = 150; // the box takes focus before the paste
const ACTIVE_STEP_MS = 100, ACTIVE_TRIES = 30; // the open command returns before its tab is active
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const bridgesDir = (home = os.homedir()) => path.join(home, '.claude', 'cockpit', 'bridges');
const foldersOf = (vscode) => (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath);
const isChat = (t) => String(t?.input?.viewType ?? '').includes(CHAT_TAB);
const chatTabs = (vscode) => vscode.window.tabGroups.all.flatMap((g) => g.tabs).filter(isChat).length;
const chatsInView = (vscode) => vscode.window.tabGroups.all.filter((g) => isChat(g.activeTab)).length;
const chatActive = (vscode) => isChat(vscode.window.tabGroups.activeTabGroup?.activeTab);

/** handle(method, path, body) → {status, body}. vscode: the extension API (or a fake). */
export function createHandler({ vscode, pid = process.pid, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const err = (status, error) => ({ status, body: { error } });
  // One at a time: a tab that loads for seconds must not take the paste of the next request.
  let last = Promise.resolve();
  const inTurn = (fn) => { const run = last.then(fn, fn); last = run.catch(() => {}); return run; };
  const textOf = (v) => {
    const t = String(v ?? '').trim();
    if (!t) return [null, 'the text is empty'];
    return t.length > MAX_TEXT ? [null, `the text is longer than ${MAX_TEXT} characters`] : [t, null];
  };
  return async function handle(method, route, body = {}) {
    if (method === 'GET' && route === '/health') return { status: 200, body: { ok: true, pid, folders: foldersOf(vscode) } };
    if (method === 'POST' && route === '/new') {
      const [prompt, no] = textOf(body.prompt);
      if (no) return err(400, no);
      await inTurn(() => vscode.commands.executeCommand(OPEN, undefined, prompt));
      return { status: 200, body: { opened: true } };
    }
    if (method === 'POST' && route === '/compose') {
      if (!UUID.test(String(body.session ?? ''))) return err(400, 'session must be a UUID');
      const [text, no] = textOf(body.text);
      if (no) return err(400, no);
      return inTurn(async () => {
        const held = (opened, reason) => ({ status: 200, body: { pasted: false, opened, reason } });
        const before = chatTabs(vscode);
        await vscode.commands.executeCommand(OPEN, body.session);
        // The tab list follows the command late, and a paste with an editor active would land in that file.
        for (let i = 0; i < ACTIVE_TRIES && !chatActive(vscode); i += 1) await sleep(ACTIVE_STEP_MS);
        const opened = chatTabs(vscode) > before;
        await vscode.env.clipboard.writeText(text);
        if (!chatActive(vscode)) return held(opened, 'its chat tab did not come forward');
        // The focus command reaches every chat in view, so the paste could land in the other one.
        if (chatsInView(vscode) > 1) return held(opened, 'another chat tab is in view');
        await sleep(opened ? LOADING_MS : REVEALED_MS);
        await vscode.commands.executeCommand(FOCUS);
        await sleep(FOCUS_MS);
        if (!chatActive(vscode)) return held(opened, 'the focus moved away from its chat tab');
        await vscode.commands.executeCommand(PASTE);
        return { status: 200, body: { pasted: true, opened } };
      });
    }
    return err(404, 'no such route');
  };
}

/** Serve the handler for a window and register it; returns dispose(). The stub calls it on activation. */
export async function serve({ vscode, dir = bridgesDir(), pid = process.pid }) {
  const token = crypto.randomBytes(16).toString('hex');
  const handle = createHandler({ vscode, pid });
  const server = http.createServer((req, res) => {
    const reply = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    const got = Buffer.from(String(req.headers['x-bridge-token'] ?? ''));
    if (got.length !== token.length || !crypto.timingSafeEqual(got, Buffer.from(token))) { req.resume(); return reply(403, { error: 'bad token' }); }
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (c) => { raw += c; if (raw.length > 64 * 1024) req.destroy(); });
    req.on('end', async () => {
      let body = {};
      try { body = raw ? JSON.parse(raw) : {}; } catch { return reply(400, { error: 'bad JSON' }); }
      try { const r = await handle(req.method, new URL(req.url, 'http://x').pathname, body); reply(r.status, r.body); } catch (e) { reply(500, { error: String(e?.message ?? e) }); }
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const file = path.join(dir, `${pid}.json`);
  const register = () => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ pid, port: server.address().port, token, folders: foldersOf(vscode) }), { mode: 0o600 });
  };
  register();
  const sub = vscode.workspace.onDidChangeWorkspaceFolders?.(register);
  return () => { sub?.dispose?.(); server.close(); try { fs.unlinkSync(file); } catch { /* gone */ } };
}
