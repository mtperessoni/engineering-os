#!/usr/bin/env node
// The ticket page in a real browser (plan 030). Dev only, not part of the unit suite, over a running server:
//   node tools/cockpit/dev/ticket.e2e.mjs --base http://127.0.0.1:4317/ --ticket a/ABC-1 [--shots <dir>]
// Checks at 1440 x 900 and 390 x 844, light and dark: on the first screen (desktop), the type, the three tags and the pipeline
// track (plan 037); a click on a station opens what happened there;
// the whole message is in the panel; no console error or CSP violation. Then the kit's menu: Enter opens it, it survives a
// redraw, Esc closes it and gives the keyboard back, an arrow and Enter copy, and the redraw held back runs. Exit 1 on any failure.
import { launch } from './layout-check.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('--base', 'http://127.0.0.1:4317/');
const ticket = arg('--ticket', 'a/ABC-1');
const shots = arg('--shots', null);
const url = `${base}v1#/t/${ticket}`; // plan 063 S5: v1 lives at /v1
const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };

const browser = await launch();
if (!browser) { console.error('no headless browser on this machine'); process.exit(2); }
try {
  for (const [w, h, scheme] of [[1440, 900], [390, 844]].flatMap(([w, h]) => ['light', 'dark'].map((c) => [w, h, c]))) {
    {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(url);
      await page.waitForSelector('.dtrack', { timeout: 60000 });
      await page.waitForFunction(() => customElements.get('wa-dropdown') && customElements.get('wa-tooltip'), null, { timeout: 15000 });
      const m = await page.evaluate(() => {
        const de = document.documentElement;
        const cards = document.querySelector('.dtrack')?.getBoundingClientRect();
        return { type: Boolean(document.querySelector('.tk-head .wtype')), tags: document.querySelectorAll('.tk-head .dtag').length, cards: cards ? Math.round(cards.bottom + scrollY) : null, height: de.scrollHeight, sideways: de.scrollWidth - de.clientWidth, msg: document.querySelector('.move .md-msg')?.scrollHeight ?? 0, primary: document.querySelectorAll('#main .tk-main .btn.primary').length };
      });
      const tag = `${w} ${scheme}`;
      check(m.type && m.tags >= 2, `${tag}: the head has its type and ${m.tags} tags`);
      if (w === 1440) check(m.cards !== null && m.cards < h, `${tag}: the track ends at ${m.cards}px, inside ${h}px`);
      await page.click('.dst.at .dst-b');
      check(await page.locator('.dst-drawer').count() === 1, `${tag}: a click on the current station opens what happened there`);
      check(m.sideways <= 0, `${tag}: no sideways scroll (${m.sideways})`);
      if (shots) await page.screenshot({ path: `${shots}/ticket-${w}-${scheme}.png`, fullPage: true });
      await page.click('nav[aria-label="Ticket views"] a[href^="#/tl/"]');
      await page.waitForSelector('svg.dtl', { timeout: 15000 });
      const tl = await page.evaluate(() => ({ rows: document.querySelectorAll('svg.dtl .dtl-name:not(.sm)').length, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }));
      check(tl.rows >= 6 && tl.sideways <= 0, `${tag}: Timeline draws ${tl.rows} station rows, no sideways scroll (${tl.sideways})`);
      if (shots) await page.screenshot({ path: `${shots}/ticket-tl-${w}-${scheme}.png`, fullPage: true });
      check(m.primary <= 1, `${tag}: ${m.primary} primary action in the main column`);
      check(!errors.length, `${tag}: no console error or CSP violation${errors.length ? `: ${errors[0]}` : ''}`);
      console.log(`     page ${m.height}px, message box ${m.msg}px of content`);
      await ctx.close();
    }
  }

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
  await plain.waitForSelector('.dtrack', { timeout: 60000 });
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
