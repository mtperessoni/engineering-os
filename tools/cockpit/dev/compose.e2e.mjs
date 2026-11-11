// End-to-end check of the cockpit's way into VS Code (plan 025): a real headless browser on the real page and server, real
// HTTP with the token to the real bridge, over the fixture and a fake of the vscode API (the only fake). Dev only, never a
// dependency of the page, and not part of the unit suite: it needs a browser.
//   node --test tools/cockpit/dev/compose.e2e.mjs
//   PLAYWRIGHT_CORE: the playwright-core folder; CHROME_BIN: a headless Chromium. Default: the npx cache and ms-playwright.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fixture } from '../test/fixture.mjs';
import { createBridges } from '../bridges.mjs';
import { createServer } from '../serve.mjs';
import { FOCUS, OPEN, PASTE, serve } from '../vscode-bridge/bridge.mjs';

const T = { timeout: 90000 };
const LOCAL = process.env.LOCALAPPDATA ?? '';

/** The first folder under `root` that holds `file`, newest name first. */
function found(root, file) {
  try {
    for (const d of fs.readdirSync(root).sort().reverse()) if (fs.existsSync(path.join(root, d, file))) return path.join(root, d, file);
  } catch { /* no such folder */ }
  return null;
}
const pw = process.env.PLAYWRIGHT_CORE ?? path.dirname(found(path.join(LOCAL, 'npm-cache', '_npx'), path.join('node_modules', 'playwright-core', 'package.json')) ?? '.');
const chrome = process.env.CHROME_BIN ?? found(path.join(LOCAL, 'ms-playwright'), path.join('chrome-headless-shell-win64', 'chrome-headless-shell.exe'));
const missing = !fs.existsSync(path.join(pw, 'package.json')) || !chrome;

function fakeVscode(folders, log) {
  return {
    workspace: { workspaceFolders: folders.map((f) => ({ uri: { fsPath: f } })) },
    window: { tabGroups: (() => { const tab = { input: { viewType: 'mainThreadWebview-claudeVSCodePanel' } }; const g = { tabs: [tab], activeTab: tab }; return { all: [g], activeTabGroup: g }; })() },
    env: { clipboard: { writeText: async (t) => { log.push(['clipboard', t]); } } },
    commands: { executeCommand: async (...a) => { log.push(a); } },
  };
}

test('from the page into VS Code: a new session, an answer, and the way back when no window is connected', { ...T, skip: missing && 'no headless browser here' }, async (t) => {
  const f = fixture();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-e2e-bridges-'));
  const cwd = 'C:\\work\\fe';
  const log = [];
  const forwards = [];
  const opened = [];
  let stopBridge = await serve({ vscode: fakeVscode([cwd], log), dir, pid: 4242 });
  const bridges = createBridges({ dir, alive: () => true, forward: async (c) => { forwards.push(c); }, gapMs: 0 });
  const opener = { open: async (s) => { opened.push(s.id); return { window: 'W' }; }, forward: async () => ({ window: 'W' }) };
  const core = f.opts.core;
  fs.writeFileSync(path.join(core, 'playbooks', 'bug-resolution', 'SKILL.md'), `---\nname: bug-resolution\ndescription: Fix a reported defect. More words.\n---\n${fs.readFileSync(path.join(core, 'playbooks', 'bug-resolution', 'SKILL.md'), 'utf8')}`);
  fs.mkdirSync(path.join(core, 'playbooks', 'start-work'), { recursive: true });
  fs.writeFileSync(path.join(core, 'playbooks', 'start-work', 'SKILL.md'), '---\nname: start-work\ndescription: Reads a request and hands over.\n---\n');
  const app = createServer({ vault: f.opts.vault, core, port: 0, everyMs: 60000, model: f.opts, bridges, opener });
  const port = await app.start();
  const { chromium } = createRequire(import.meta.url)(pw);
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  after(async () => { await browser.close(); await app.stop(); stopBridge?.(); fs.rmSync(dir, { recursive: true, force: true }); });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/status of 409/.test(m.text())) problems.push(m.text()); });
  const base = `http://127.0.0.1:${port}/`;

  await t.test('New session: pick a playbook, write, open: the text lands in a new tab of that window', async () => {
    await page.goto(`${base}#/new`);
    await page.locator('[data-launch-playbook="bug-resolution"]').click();
    await page.locator('[data-launch-window].on').waitFor();
    assert.equal(await page.locator('[data-launch-window].on').innerText(), 'fe');
    await page.locator('#launch-target').fill('ABC-1');
    await page.locator('#launch-prompt').fill('corrija agora');
    assert.equal(await page.locator('#launch-preview').innerText(), '/bug-resolution ABC-1 - corrija agora');
    await page.locator('[data-launch-go]').click();
    await page.getByText('In a new tab: press Enter in VS Code.').waitFor();
    assert.deepEqual(log, [[OPEN, undefined, '/bug-resolution ABC-1 - corrija agora']]);
    assert.deepEqual(forwards, [cwd], 'its window comes forward');
    assert.equal(await page.locator('#launch-prompt').inputValue(), '', 'the form is clear for the next one');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
  });

  await t.test('Start on Work (plan 029): the router skill and the text land in a new tab; a card fills the box', async () => {
    log.length = 0; forwards.length = 0;
    await page.goto(`${base}#/work`);
    await page.locator('[data-launch-window].on').waitFor();
    await page.locator('#start-text').fill('ABC-12 corrija o login');
    await page.locator('[data-start-go]').click();
    await page.getByText('In a new tab: press Enter in VS Code.').waitFor();
    assert.deepEqual(log, [[OPEN, undefined, '/start-work ABC-12 corrija o login']]);
    assert.equal(await page.locator('#start-text').inputValue(), '', 'clear for the next one');
    await page.locator('#start-text').fill('escrevendo');
    await page.locator('#start-text').press('Enter');
    await page.waitForFunction(() => document.querySelector('#start-text')?.value === '');
    assert.equal(log.at(-1)[2], '/start-work escrevendo', 'Enter starts too');
    await page.getByRole('button', { name: /Recent only/ }).click(); // the fixture's clock is not today's
    // A card's Start opens the start dialog with that task (owner, 2026-11-11), on Work and on a project's page alike.
    const start = page.locator('[data-task-start]').first();
    await start.waitFor();
    const key = (await start.getAttribute('data-task-start')).split('|').slice(1).join('|');
    await start.click();
    await page.waitForFunction((k) => document.querySelector('#start-dialog[open] #sdlg-preview')?.textContent.includes(k), key);
    await page.keyboard.press('Escape');
    await page.goto(`${base}#/p/a`);
    const onProject = page.locator('[data-task-start]').first();
    await onProject.waitFor();
    const other = (await onProject.getAttribute('data-task-start')).split('|').slice(1).join('|');
    await onProject.click();
    await page.waitForFunction((k) => location.hash === '#/p/a' && document.querySelector('#start-dialog[open] #sdlg-preview')?.textContent.includes(k), other);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0);
  });

  const liveId = 'cccccccc-0000-0000-0000-000000000003'; // the fixture's live VS Code session
  await t.test('Answer: the text goes into the box of the session tab, on the clipboard too; nothing is sent', async () => {
    log.length = 0; forwards.length = 0;
    await page.goto(`${base}#/s/${liveId}`);
    const box = page.locator(`[data-reply-draft="${liveId}"]`);
    await box.fill('Siga em frente');
    await page.locator(`[data-reply-vscode="${liveId}"]`).click();
    await page.getByText(/check its box and press Enter in VS Code/).waitFor();
    assert.deepEqual(log, [[OPEN, liveId], ['clipboard', 'Siga em frente'], [FOCUS], [PASTE]]);
    assert.deepEqual(forwards, [cwd]);
    assert.deepEqual(opened, [], 'the old way stays unused');
  });

  await t.test('No window connected: the page says so, and an answer falls back to copy and open', async () => {
    stopBridge(); stopBridge = null;
    log.length = 0;
    await page.goto(`${base}#/new`);
    await page.getByText('No VS Code window is connected').waitFor();
    await page.goto(`${base}#/s/${liveId}`);
    await page.reload();
    const box = page.locator(`[data-reply-draft="${liveId}"]`);
    await box.fill('outra resposta');
    await page.locator(`[data-reply-vscode="${liveId}"]`).click();
    await page.getByText(/Copied: paste it|Opened; copy failed/).waitFor();
    assert.deepEqual(log, [], 'nothing reached a window');
    assert.deepEqual(opened, [liveId]);
  });

  assert.deepEqual(problems, [], 'no console error');
});
