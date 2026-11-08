// The layout check over the fixture, and proof that it sees what it says it sees (plan 025 slice 5). Dev only: needs a
// browser. node --test tools/cockpit/dev/layout.e2e.mjs
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from '../test/fixture.mjs';
import { createServer } from '../serve.mjs';
import { checkRoutes, launch, lintPage, routesOf } from './layout-check.mjs';

const browser = await launch();
const f = fixture();
const bridges = { windows: () => [{ id: 1, folders: ['C:/work/fe'] }], compose: async () => ({}), start: async () => ({}) };
const app = createServer({ vault: f.opts.vault, core: f.opts.core, port: 0, everyMs: 60000, model: f.opts, bridges, opener: {} });
const port = await app.start();
const base = `http://127.0.0.1:${port}/`;
after(async () => { await browser?.close(); await app.stop(); });
const skip = !browser && 'no headless browser here';

test('the check finds each planted defect', { timeout: 60000, skip }, async () => {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  await page.goto(`${base}#/alerts`);
  await page.locator('#main h1').waitFor();
  const plant = async (markup) => {
    await page.evaluate((m) => { document.querySelector('#main').innerHTML = m; }, markup);
    return page.evaluate(lintPage);
  };
  assert.deepEqual(await plant('<div style="width:300px">fine · words</div>'), [], 'a clean page');
  assert.match((await plant('<div style="width:50px"><span style="display:inline-block;width:50px;white-space:nowrap">averyveryveryverylongwordthatdoesnotfit</span></div>')).join(), /overflow/);
  assert.match((await plant('<div style="width:100px"><div style="width:400px;height:20px"></div></div>')).join(), /past its parent/);
  assert.match((await plant('<div><h2 style="height:40px;margin:0">To answer</h2><div style="margin-top:-20px;height:50px;border:1px solid">list</div></div>')).join(), /heading collides/);
  assert.match((await plant('<div style="width:min-content">wwwwwwww · more</div>')).join(), /separator starts a line/);
  assert.match((await plant('<div style="width:60px"><span class="pill" style="white-space:normal">one two three four five six seven eight</span></div>')).join(), /wrapped pill/);
  assert.match((await plant('<div style="width:40px"><span style="display:block;overflow-wrap:anywhere">crushed text in a narrow box</span></div>')).join(), /crushed/);
  await page.setViewportSize({ width: 300, height: 600 });
  assert.match((await plant('<div style="width:900px;height:10px;position:absolute"></div>')).join(), /sideways page/);
  await page.close();
});

test('every route of the fixture is clean, at both widths and both themes', { timeout: 240000, skip }, async () => {
  const snap = await (await fetch(`${base}api/snapshot`)).json();
  const found = await checkRoutes(browser, base, routesOf(snap), { settleMs: 150 });
  assert.deepEqual(found.map((x) => `${x.route} ${x.width}${x.scheme[0]}: ${x.finding}`), []);
});
