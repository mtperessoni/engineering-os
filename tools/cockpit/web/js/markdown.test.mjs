// Tests for web/js/markdown.js (plan 017): an agent's message rendered as safe markup. Offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { md } from './markdown.js';

const T = { timeout: 5000 };
const r = (s) => String(md(s));

test('blocks: headings, paragraphs, lists (nested), quotes, rules, code fences and tables', T, () => {
  const out = r('## Plan\n\nFirst line\ncontinues.\n\n1. One\n2. Two\n   - nested\n\n- a\n- b\n\n> quoted\n\n---\n\n```js\nconst a = 1 < 2;\n```\n\n| A | B |\n|---|---|\n| 1 | **2** |');
  assert.match(out, /<div class="md-h md-h2">Plan<\/div>/);
  assert.match(out, /<p>First line continues\.<\/p>/);
  assert.match(out, /<ol><li>One<\/li><li>Two<ul><li>nested<\/li><\/ul><\/li><\/ol>/);
  assert.match(out, /<ul><li>a<\/li><li>b<\/li><\/ul>/);
  assert.match(out, /<blockquote><p>quoted<\/p><\/blockquote>/);
  assert.match(out, /<hr>/);
  assert.match(out, /<pre class="md-code"><code>const a = 1 &lt; 2;<\/code><\/pre>/);
  assert.match(out, /<table class="md-table"><thead><tr><th>A<\/th><th>B<\/th><\/tr><\/thead><tbody><tr><td>1<\/td><td><b>2<\/b><\/td><\/tr><\/tbody><\/table>/);
});

test('inline: bold, italic, code, http links; a numbered list keeps its start', T, () => {
  const out = r('**Bold** and *it* and `x<y` and [site](https://example.com/a?b=1&c=2)\n\n3. three\n4. four');
  assert.match(out, /<b>Bold<\/b>/);
  assert.match(out, /<i>it<\/i>/);
  assert.match(out, /<code>x&lt;y<\/code>/);
  assert.match(out, /<a href="https:\/\/example\.com\/a\?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">site<\/a>/);
  assert.match(out, /<ol start="3">/);
});

test('safety: no raw HTML, no script URL, a file link stays text', T, () => {
  const out = r('<script>alert(1)</script> <img src=x onerror=alert(1)>\n\n[x](javascript:alert(1)) [f](src/a.ts) [q](https://e.com/"onmouseover="a)');
  assert.doesNotMatch(out, /<script|<img|href="javascript/);
  assert.match(out, /&lt;script&gt;/);
  assert.match(out, /<span class="md-ref" title="src\/a\.ts">f<\/span>/);
  assert.doesNotMatch(out, /"onmouseover="/);
  assert.equal(r(''), '');
  assert.equal(r(null), '');
});

test('review (Critical): an indented "#" line never hangs the page; it is a heading or text', T, () => {
  for (const s of [' # x', 'a\n  # b', '1. Run:\n\n   # install deps\n   npm i', '    # code-ish', '\t# tab']) {
    const out = r(s); // a hang fails the per-test timeout
    assert.ok(out.length > 0, JSON.stringify(s));
  }
  assert.match(r('  ## Title'), /<div class="md-h md-h2">Title<\/div>/);
});

test('review: a fenced block inside a list item stays code, in its item', T, () => {
  const out = r('1. Install:\n   ```bash\n   npm test\n   ```\n2. Run');
  assert.match(out, /<ol><li>Install:<pre class="md-code"><code>npm test<\/code><\/pre><\/li><li>Run<\/li><\/ol>/);
});
