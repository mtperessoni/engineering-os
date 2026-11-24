#!/usr/bin/env node
// Layout check of the cockpit (plan 025 slice 5, plan 024 slice 5): every route at 1440 and 390 px, light and dark, in a
// headless browser, over a running server. Dev only, never a dependency of the page, and not part of the unit suite. Beyond
// overflow it finds what a person sees: a heading that runs into what follows, a separator that starts a line, a pill
// that wrapped, text crushed into a narrow box, a page that scrolls sideways, a console error.
//   node tools/cockpit/dev/layout-check.mjs [--base http://127.0.0.1:4317/]    exit 1 when it finds something
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const LOCAL = process.env.LOCALAPPDATA ?? '';
function found(root, file) {
  try {
    for (const d of fs.readdirSync(root).sort().reverse()) if (fs.existsSync(path.join(root, d, file))) return path.join(root, d, file);
  } catch { /* no such folder */ }
  return null;
}

/** Launch a headless browser from PLAYWRIGHT_CORE and CHROME_BIN, by default the npx cache and ms-playwright; null when
 *  this machine has none. */
export async function launch() {
  const pw = process.env.PLAYWRIGHT_CORE ?? path.dirname(found(path.join(LOCAL, 'npm-cache', '_npx'), path.join('node_modules', 'playwright-core', 'package.json')) ?? '.');
  const chrome = process.env.CHROME_BIN ?? found(path.join(LOCAL, 'ms-playwright'), path.join('chrome-headless-shell-win64', 'chrome-headless-shell.exe'));
  if (!fs.existsSync(path.join(pw, 'package.json')) || !chrome) return null;
  return createRequire(import.meta.url)(pw).chromium.launch({ executablePath: chrome, headless: true });
}

/** Runs in the page: what looks broken in #main. Returns one line per finding. */
export function lintPage() {
  const out = new Set();
  const main = document.querySelector('#main');
  const name = (e) => `${e.tagName.toLowerCase()}${typeof e.className === 'string' && e.className.trim() ? `.${e.className.trim().split(/\s+/).slice(0, 2).join('.')}` : ''}`;
  const text = (e) => (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const shown = (e) => { const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
  const clips = (e) => /(hidden|clip|auto|scroll)/.test(getComputedStyle(e).overflowX);
  const clipped = (e) => { for (let p = e.parentElement; p && p !== main; p = p.parentElement) if (clips(p)) return true; return false; };
  const de = document.documentElement;
  if (de.scrollWidth - de.clientWidth > 0) out.add(`sideways page: ${de.scrollWidth - de.clientWidth}px`);
  for (const e of main.querySelectorAll('*')) {
    if (!shown(e) || e.closest('svg')) continue;
    const c = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    const leaf = e.children.length === 0;
    // Text past its own box.
    if (leaf && c.overflowX === 'visible' && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 2 && !clipped(e)) out.add(`overflow: ${name(e)} ${e.clientWidth}<${e.scrollWidth} "${text(e)}"`);
    // Past the right edge of its parent, when nothing clips it.
    const p = e.parentElement;
    if (p && p !== main && !['absolute', 'fixed'].includes(c.position) && !clips(p) && !clipped(e) && r.right > p.getBoundingClientRect().right + 4) out.add(`past its parent: ${name(e)} by ${Math.round(r.right - p.getBoundingClientRect().right)}px "${text(e)}"`);
    // A heading running into what follows it.
    if (/^H[1-4]$/.test(e.tagName) || /(^|\s)(sec|section|card)[-_]?(h|head|title)(\s|$)/.test(String(e.className))) {
      const next = e.nextElementSibling;
      const b = next && shown(next) && !['absolute', 'fixed'].includes(getComputedStyle(next).position) ? next.getBoundingClientRect() : null;
      if (b && b.top < r.bottom - 1 && b.bottom > r.top + 1 && b.left < r.right - 1 && b.right > r.left + 1) out.add(`heading collides: ${name(e)} "${text(e)}" with ${name(next)}`);
    }
    // A pill or chip that wrapped.
    const lh = parseFloat(c.lineHeight) || parseFloat(c.fontSize) * 1.4;
    if (c.display.includes('inline') && /(^|\s)(pill|badge|tag|mchip)(\s|$)/.test(String(e.className)) && r.height > 2 * lh) out.add(`wrapped pill: ${name(e)} h=${Math.round(r.height)} "${text(e)}"`);
    // Text crushed into a narrow box.
    if (leaf && text(e).length > 12 && r.width < 70 && r.height > 3 * lh) out.add(`crushed: ${name(e)} w=${Math.round(r.width)} "${text(e)}"`);
  }
  // A separator that starts a line: a "·" lower than the character before it, in text or as a .sep element's ::before.
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const rectAt = (node, i) => { range.setStart(node, i); range.setEnd(node, i + 1); return range.getClientRects()[0]; };
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const s = n.nodeValue;
    if (!s.includes('·') || !n.parentElement || !shown(n.parentElement)) continue;
    for (let i = s.indexOf('·'); i > 0; i = s.indexOf('·', i + 1)) {
      let k = i - 1;
      while (k >= 0 && /\s/.test(s[k])) k -= 1;
      if (k < 0) continue;
      const a = rectAt(n, k), b = rectAt(n, i);
      if (a && b && b.top > a.top + a.height / 2) out.add(`separator starts a line: "${s.slice(i, i + 30).trim()}"`);
    }
  }
  for (const e of main.querySelectorAll('.sep')) {
    const prev = e.previousElementSibling;
    if (!prev || !shown(e) || !shown(prev) || !getComputedStyle(e, '::before').content.includes('·')) continue;
    if (getComputedStyle(e, '::before').position === 'absolute' && clips(e.parentElement)) continue; // it hangs, and the row clips it at a line start
    if (e.getBoundingClientRect().top > prev.getBoundingClientRect().top + prev.getBoundingClientRect().height / 2) out.add(`separator starts a line: ${name(e)} "${text(e)}"`);
  }
  return [...out];
}

/** Every route at both widths and both themes: [{ route, width, scheme, finding }]. */
export async function checkRoutes(browser, base, routes, { widths = [1440, 390], schemes = ['light', 'dark'], settleMs = 500 } = {}) {
  const all = [];
  for (const scheme of schemes) {
    for (const width of widths) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
      const page = await ctx.newPage();
      let errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      for (const route of routes) {
        errors = [];
        await page.goto(`${base}v1${route}`, { waitUntil: 'load' }); // plan 063 S5: v1 lives at /v1
        await page.locator('#main').waitFor();
        await page.waitForFunction(() => !/Loading the snapshot/.test(document.querySelector('#main')?.innerText ?? ''), null, { timeout: 15000 }).catch(() => errors.push('never left "Loading the snapshot"'));
        await page.waitForTimeout(settleMs);
        for (const finding of [...await page.evaluate(lintPage), ...errors.map((e) => `console error: ${e}`)]) all.push({ route, width, scheme, finding });
      }
      await ctx.close();
    }
  }
  return all;
}

/** Routes with real data: the views, and a project, a ticket with runs, a run and a live session from the snapshot. */
export function routesOf(s) {
  const run = s.runs?.[0];
  const live = s.sessions?.find((x) => x.live) ?? s.sessions?.[0];
  const project = s.projects?.find((p) => p.subjects)?.id;
  const ticket = s.subjects?.find((x) => x.project === run?.project && x.subject === run?.subject) ?? s.subjects?.[0];
  return ['#/', '#/new', '#/focus', '#/compact', '#/work', '#/alerts', '#/insights', '#/insights/tokens', '#/crons', '#/pipelines', '#/runs',
    ...(project ? [`#/p/${project}`] : []), ...(ticket ? [`#/t/${ticket.project}/${ticket.subject}`] : []), ...(run ? [`#/r/${run.id}`] : []), ...(live ? [`#/s/${live.id}`] : [])];
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const i = process.argv.indexOf('--base');
  const base = i > 0 ? process.argv[i + 1] : 'http://127.0.0.1:4317/';
  const browser = await launch();
  if (!browser) { console.error('no headless browser here: set PLAYWRIGHT_CORE and CHROME_BIN'); process.exit(2); }
  const snap = await (await fetch(`${base}api/snapshot`)).json();
  const found2 = await checkRoutes(browser, base, routesOf(snap));
  await browser.close();
  const grouped = new Map();
  for (const f of found2) { const k = `${f.route} ${f.finding}`; grouped.set(k, [...(grouped.get(k) ?? []), `${f.width}${f.scheme[0]}`]); }
  for (const [k, where] of grouped) console.log(`${k}  [${where.join(' ')}]`);
  console.log(`${grouped.size} finding(s)`);
  process.exitCode = grouped.size ? 1 : 0;
}
