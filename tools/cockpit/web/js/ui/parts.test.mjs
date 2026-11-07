// Tests for the "Open in VS Code" button in web/js/ui/parts.js: a browser launches one vscode:// link per click, and the
// page redraws the button every few seconds, so the two links go out on two clicks and the step survives a redraw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openBtn, openInVsCode } from './parts.js';

const T = { timeout: 5000 };
const ses = (id, window = `vscode://file/c:/work/${id}`) => ({ id, name: `t-${id}`, cwd: `c:\\work\\${id}`,
  open: { window, session: `vscode://anthropic.claude-code/open?session=${id}` } });
// The button as the page draws it: a fresh element each render, carrying the links in its data attributes.
const button = (x) => ({ dataset: { openSession: x.open.session, openWindow: x.open.window ?? '' }, textContent: '' });
const clicker = () => { const sent = []; return { sent, go: (u) => sent.push(u) }; };

test('the first click sends only the window link, and the redrawn button offers the session tab', T, () => {
  const x = ses('a1'); const c = clicker();
  openInVsCode(button(x), c.go);
  assert.deepEqual(c.sent, [x.open.window]);
  assert.match(String(openBtn(x)), /Open the session tab/);
});

test('the second click, on a redrawn button, sends only the session link', T, () => {
  const x = ses('a2'); const c = clicker();
  openInVsCode(button(x), c.go);
  openInVsCode(button(x), c.go);
  assert.deepEqual(c.sent, [x.open.window, x.open.session]);
});

test('after the session link, the next click starts again from the window', T, () => {
  const x = ses('a3'); const c = clicker();
  for (let i = 0; i < 3; i++) openInVsCode(button(x), c.go);
  assert.deepEqual(c.sent, [x.open.window, x.open.session, x.open.window]);
  assert.match(String(openBtn(x)), /Open the session tab/);
});

test('a window opened long ago is not trusted: the click sends the window link again', T, () => {
  const x = ses('a4'); const c = clicker(); const t0 = Date.now();
  openInVsCode(button(x), c.go, t0);
  openInVsCode(button(x), c.go, t0 + 3 * 60000);
  assert.deepEqual(c.sent, [x.open.window, x.open.window]);
});

test('a session without a folder link sends the session link at once', T, () => {
  const x = ses('a5', null); const c = clicker();
  openInVsCode(button(x), c.go);
  assert.deepEqual(c.sent, [x.open.session]);
  assert.match(String(openBtn(x)), /Open in VS Code/);
});

test('links other than vscode:// are never followed', T, () => {
  const c = clicker();
  openInVsCode({ dataset: { openSession: 'javascript:alert(1)', openWindow: 'https://evil.example' }, textContent: '' }, c.go);
  openInVsCode({ dataset: { openSession: 'vscode://anthropic.claude-code/open?session=a6', openWindow: 'javascript:alert(1)' }, textContent: '' }, c.go);
  assert.deepEqual(c.sent, ['vscode://anthropic.claude-code/open?session=a6']);
});

test('the other sessions keep their own step', T, () => {
  const x = ses('a7'); const y = ses('a8'); const c = clicker();
  openInVsCode(button(x), c.go);
  openInVsCode(button(y), c.go);
  assert.deepEqual(c.sent, [x.open.window, y.open.window]);
  assert.match(String(openBtn(ses('a9'))), /Open in VS Code/);
});
