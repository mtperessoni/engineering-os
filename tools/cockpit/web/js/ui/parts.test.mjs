// Tests for the "Open in VS Code" button in web/js/ui/parts.js (plan 018 slice 2): one button, one click. It carries the
// session id only; the server finds the window that holds the session and opens its tab (vscode.mjs, POST /api/open),
// so the markup holds no vscode:// link and no step to remember across redraws.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openBtn, reveal } from './parts.js';
import { S } from '../state.js';

const T = { timeout: 5000 };
const ses = (id, o = {}) => ({ id, name: `t-${id}`, cwd: `c:\\work\\${id}`,
  open: { window: `vscode://file/c:/work/${id}`, session: `vscode://anthropic.claude-code/open?session=${id}` }, ...o });

test('a live VS Code session gets one button that carries its id and says which window it brings forward', T, () => {
  const b = String(openBtn(ses('a6')));
  assert.match(b, /data-open-session="a6"/);
  assert.match(b, /↗ Open in VS Code/);
  assert.match(b, /window of a6/);
  assert.doesNotMatch(b, /vscode:\/\//, 'no link in the markup: the server opens it');
  assert.doesNotMatch(b, /data-open-window|②/, 'no second step');
});

test('no button for a session VS Code cannot open (ended, or started in a terminal)', T, () => {
  assert.equal(openBtn(ses('a7', { open: null })), '');
  assert.equal(openBtn(null), '');
});

test('plan 026: a closed reveal says aria-expanded="false", not an empty attribute', T, () => {
  S.show = new Set();
  assert.match(String(reveal('k-closed', 'more')), /aria-expanded="false"/);
  S.show.add('k-closed');
  assert.match(String(reveal('k-closed', 'more')), /aria-expanded="true"/);
  S.show = new Set();
});
