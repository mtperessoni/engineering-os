// The page's visual scale (plan 023 slice 2): every font size, radius and weight in the stylesheets is a token of
// tokens.css, so the page cannot drift back to 18 font sizes and 13 radii; and --muted text keeps WCAG AA contrast
// (4.5:1) on every surface of its theme. Offline: reads the CSS files only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const T = { timeout: 5000 };
const DIR = path.dirname(fileURLToPath(import.meta.url));
const SHEETS = fs.readdirSync(DIR).filter((f) => f.endsWith('.css') && f !== 'tokens.css');
const TOKENS = fs.readFileSync(path.join(DIR, 'tokens.css'), 'utf8');

test('plan 048 D9: the page\'s main column has no maximum width; it fills the window beside the rail', T, () => {
  const css = fs.readFileSync(path.join(DIR, 'base.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const main = [...css.matchAll(/(?:^|\})\s*main\s*\{([^}]*)\}/g)].map((m) => m[1]).join(';');
  assert.ok(main.includes('width: 100%'), 'main takes the whole width');
  assert.doesNotMatch(main, /max-width/);
});

/** Every `prop: value` of the sheets, with where it is. */
function decls(prop) {
  const out = [];
  for (const f of SHEETS) {
    const css = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(new RegExp(`(?<![\\w-])${prop}\\s*:\\s*([^;}]+)`, 'g'))) out.push({ f, value: m[1].trim() });
  }
  return out;
}
const bad = (list, ok) => list.filter((d) => !ok(d.value)).map((d) => `${d.f}: ${d.value}`);

test('font sizes, radii and weights come from the tokens', T, () => {
  const size = (v) => /^var\(--fs-[a-z0-9]+\)$/.test(v) || v === 'inherit' || /^[\d.]+em$/.test(v);
  const radius = (v) => v.split(/\s+/).every((p) => /^var\(--(r-[a-z]+|radius)\)$/.test(p) || p === '0' || p === '50%');
  const weight = (v) => /^var\(--fw-[a-z]+\)$/.test(v) || v === 'inherit';
  const font = (v) => v === 'inherit' || /^var\(--fs-[a-z0-9]+\)\/[\d.]+ var\(--(font|mono)\)$/.test(v);
  assert.deepEqual(bad(decls('font-size'), size), [], 'font-size outside --fs-*');
  assert.deepEqual(bad(decls('border-radius'), radius), [], 'border-radius outside --r-*');
  assert.deepEqual(bad(decls('font-weight'), weight), [], 'font-weight outside --fw-*');
  assert.deepEqual(bad(decls('font'), font), [], 'font shorthand outside the tokens');
});

/** A theme block's custom properties: the first block is light, the `[data-theme="dark"]` block is dark. */
function theme(name) {
  const block = name === 'light' ? TOKENS.slice(TOKENS.indexOf(':root {'), TOKENS.indexOf('}')) : TOKENS.slice(TOKENS.indexOf(':root[data-theme="dark"]'));
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('muted and secondary text keep 4.5:1 on every surface, light and dark', T, () => {
  for (const name of ['light', 'dark']) {
    const t = theme(name);
    for (const ink of ['muted', 'ink-2']) {
      for (const bg of ['bg', 'surface', 'surface-2', 'surface-3']) {
        assert.ok(ratio(t[ink], t[bg]) >= 4.5, `${name}: --${ink} ${t[ink]} on --${bg} ${t[bg]} is ${ratio(t[ink], t[bg]).toFixed(2)}:1`);
      }
    }
  }
});

test('plan 024: a page-chrome style never targets a generic state class that content also carries (.live)', T, () => {
  // The top bar's indicator was styled as `.live`; a timeline item of a live session carries `live` too and turned into
  // a squeezed pill (its text one letter per line on a phone). Chrome is styled by its id.
  for (const f of SHEETS) {
    const css = fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const sel of css.matchAll(/(^|[},])\s*([^{}@]+)\{/g)) {
      for (const part of sel[2].split(',')) assert.doesNotMatch(part.trim(), /^\.live\b/, `${f}: "${part.trim()}" styles every element with the class live`);
    }
  }
});
