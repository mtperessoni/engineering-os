#!/usr/bin/env node
// The ticket page in a real browser (plan 030). Dev only, not part of the unit suite, over a running server:
//   node tools/cockpit/dev/ticket.e2e.mjs --base http://127.0.0.1:4317/ --ticket a/ABC-1 [--shots <dir>]
// Checks at 1440 x 900 and 390 x 844, light and dark, in both page orders: on the first screen (desktop), the four answers
// in Summary first and the story in Story first; the whole message is in the panel; no console error or CSP violation. The
// order's switch: Enter, a click, the keyboard after the redraw, a reload. Then the kit's menu: Enter opens it, it survives a
// redraw, Esc closes it and gives the keyboard back, an arrow and Enter copy, and the redraw held back runs. Exit 1 on any failure.
import { launch } from './layout-check.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'http://127.0.0.1:4317/');
const ticket = arg('--ticket', 'a/ABC-1');
const shots = arg('--shots', null);
const url = `${base}#/t/${ticket}`;
const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };

const browser = await launch();
if (!browser) { console.error('no headless browser on this machine'); process.exit(2); }
try {
  for (const [w, h, scheme, order] of [[1440, 900], [390, 844]].flatMap(([w, h]) => ['light', 'dark'].flatMap((c) => ['summary', 'story'].map((o) => [w, h, c, o])))) {
    {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
      const page = await ctx.newPage();
      await page.addInitScript((o) => localStorage.setItem('cockpit.ticketOrder', o), order);
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url);
      await page.waitForSelector('.tk-story', { timeout: 60000 });
      await page.waitForFunction(() => customElements.get('wa-dropdown') && customElements.get('wa-tooltip'), null, { timeout: 15000 });
      const m = await page.evaluate(() => {
        const top = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; };
        const de = document.documentElement;
        const cards = document.querySelector('.ans-grid')?.getBoundingClientRect();
        return { story: top('.tk-story'), cards: cards ? Math.round(cards.bottom + scrollY) : null, height: de.scrollHeight, sideways: de.scrollWidth - de.clientWidth, msg: document.querySelector('.move .md-msg')?.scrollHeight ?? 0, primary: document.querySelectorAll('#main .tk-main .btn.primary').length };
      });
      const tag = `${w} ${scheme} ${order} first`;
      if (w === 1440 && order === 'story') check(m.story !== null && m.story < h, `${tag}: the story starts at ${m.story}px, inside ${h}px`);
      if (w === 1440 && order === 'summary') check(m.cards !== null && m.cards < h, `${tag}: the four answers end at ${m.cards}px, inside ${h}px`);
      check(m.sideways <= 0, `${tag}: no sideways scroll (${m.sideways})`);
      check(m.primary <= 1, `${tag}: ${m.primary} primary action in the main column`);
      check(!errors.length, `${tag}: no console error or CSP violation${errors.length ? `: ${errors[0]}` : ''}`);
      console.log(`     page ${m.height}px, message box ${m.msg}px of content`);
      if (shots) await page.screenshot({ path: `${shots}/ticket-${w}-${scheme}-${order}.png`, fullPage: true });
      await ctx.close();
    }
  }

  // The switch: Enter changes the order and keeps the keyboard, and the choice survives a reload.
  const sw = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const swp = await sw.newPage();
  await swp.goto(url);
  await swp.waitForSelector('.tk-order', { timeout: 60000 });
  const leads = () => swp.evaluate(() => { const a = document.querySelector('.ans-grid'), g = document.querySelector('.tk-grid'); return a.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING ? 'summary' : 'story'; });
  check(await leads() === 'summary', 'switch: the summary comes first by default');
  await swp.focus('[data-ticket-order="story"]');
  await swp.keyboard.press('Enter');
  await swp.waitForTimeout(300);
  check(await leads() === 'story', 'switch: Enter puts the story first');
  check(await swp.evaluate(() => document.activeElement?.dataset?.ticketOrder === 'story'), 'switch: the keyboard stays on it after the redraw');
  await swp.reload();
  await swp.waitForSelector('.tk-order', { timeout: 60000 });
  check(await leads() === 'story', 'switch: the choice survives a reload');
  await swp.click('[data-ticket-order="summary"]');
  await swp.waitForTimeout(300);
  check(await leads() === 'summary', 'switch: a click puts the summary back');
  await sw.close();

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForSelector('.tk-more', { timeout: 60000 });
  await page.waitForFunction(() => customElements.get('wa-dropdown'));
  const isOpen = () => page.evaluate(() => Boolean(document.querySelector('#main wa-dropdown[open]')));
  await page.focus('.tk-more');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  check(await isOpen(), 'menu: Enter opens it');
  await page.evaluate(() => { document.querySelector('#main').dataset.probe = 'kept'; const d = document.querySelector('#main wa-dropdown'); d.dataset.same = '1'; window.dispatchEvent(new StorageEvent('storage', { key: 'cockpit.recent' })); });
  await page.waitForTimeout(400);
  check(await isOpen() && await page.evaluate(() => document.querySelector('#main wa-dropdown')?.dataset.same === '1'), 'menu: a redraw waits while it is open');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  check(!(await isOpen()), 'menu: Esc closes it');
  check(await page.evaluate(() => !document.querySelector('#main wa-dropdown')?.dataset.same), 'menu: the redraw it held back ran when it closed');
  check(await page.evaluate(() => document.activeElement?.matches?.('.tk-more')), 'menu: the keyboard stays on its trigger after that redraw');
  await page.focus('.tk-more');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  check(/^node tools\/pr-sync\/sync\.mjs$|^node tools\/run-log|^[\w-]+$/.test(copied), `menu: arrows and Enter copy ("${copied.slice(0, 40)}")`);
  check(!errors.length, `menu: no console error${errors.length ? `: ${errors[0]}` : ''}`);
  await ctx.close();

  // The kit's files missing: the page still works and its commands are still there, as plain chips.
  const bare = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const plain = await bare.newPage();
  await plain.route('**/web/vendor/**', (r) => r.abort());
  await plain.goto(url);
  await plain.waitForSelector('.tk-story', { timeout: 60000 });
  check(await plain.evaluate(() => !customElements.get('wa-dropdown')), 'no kit: it really did not load');
  const items = plain.locator('wa-dropdown-item');
  check(await items.count() > 0 && await items.first().isVisible(), 'no kit: the commands stay on screen');
  check(!(await plain.locator('.tk-more').isVisible()), 'no kit: no trigger that opens nothing');
  await items.last().focus();
  await plain.keyboard.press('Enter');
  await plain.waitForTimeout(200);
  check((await plain.evaluate(() => navigator.clipboard.readText())).length > 0 && /Copied/.test(await items.last().innerText()), 'no kit: Enter copies, and says so');
  await bare.close();
} finally { await browser.close(); }
console.log(fails.length ? `${fails.length} failed` : 'all passed');
process.exit(fails.length ? 1 : 0);
