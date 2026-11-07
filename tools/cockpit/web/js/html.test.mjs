// Tests for tools/cockpit/web/js/html.js: markup built with html`…` escapes every value unless it is markup itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { html, raw, esc, Html } from './html.js';

const T = { timeout: 5000 };
const EVIL = '<img src=x onerror="alert(1)"> & \'q\'';

test('a value is escaped by default, in text and in a quoted attribute', T, () => {
  const out = String(html`<a title="${EVIL}">${EVIL}</a>`);
  assert.ok(!out.includes('<img'));
  assert.ok(!out.includes('"alert'));
  assert.equal(out, '<a title="&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;q&#39;">&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;q&#39;</a>');
  assert.equal(esc(EVIL), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;q&#39;');
});

test('markup from html`` or raw() goes in as it is, never escaped twice', T, () => {
  const inner = html`<b>${'a&b'}</b>`;
  assert.equal(String(html`<p>${inner}</p>`), '<p><b>a&amp;b</b></p>');
  assert.equal(String(html`<p>${raw('<i>x</i>')}</p>`), '<p><i>x</i></p>');
  assert.ok(inner instanceof Html);
});

test('a list renders each item and joins them; nothing, null and false render nothing; numbers render', T, () => {
  const items = ['<x>', html`<i>y</i>`, null, 0];
  assert.equal(String(html`<ul>${items.map((i) => html`<li>${i}</li>`)}</ul>`), '<ul><li>&lt;x&gt;</li><li><i>y</i></li><li></li><li>0</li></ul>');
  assert.equal(String(html`${null}${undefined}${false}${''}`), '');
  assert.equal(String(html`${3.5} ${-0}`), '3.5 0');
  assert.equal(String(html`${[['<a>', [html`<b></b>`]]]}`), '&lt;a&gt;<b></b>', 'nested lists flatten');
});

test('an object that is not markup is escaped through its text, so it cannot smuggle markup', T, () => {
  const sneaky = { toString: () => '<script>' };
  assert.equal(String(html`${sneaky}`), '&lt;script&gt;');
  assert.equal(String(html`${{ __html: '<script>' }}`), '[object Object]');
});
