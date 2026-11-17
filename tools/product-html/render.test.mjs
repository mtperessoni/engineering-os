// Tests for tools/product-html/render.mjs: fidelity (every REQ id once, every sentence verbatim), safety (text stays text, no
// network), flows, links between questions and rules, determinism. Offline, pure: it renders to strings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readProduct } from './parse.mjs';
import { renderPrd, renderHub } from './render.mjs';

const T = { timeout: 10000 };
const HERE = import.meta.dirname;
const CORE = path.resolve(HERE, '..', '..');
const FEIRA = path.join(HERE, 'fixtures', 'feira');
const BROKEN = path.join(HERE, 'fixtures', 'broken');
const SHELF = path.join(CORE, 'evals', 'product', 'fixtures', 'shelf');
const SPLIT = path.join(CORE, 'evals', 'product', 'fixtures', 'extras', 'split-prd');
const META = { generated: '2026-11-17T14:02:00.000Z', now: '2026-11-17T14:02:00.000Z', commit: 'a1b2c3d', dirty: 0, digest: 'sha256:abc', version: '0.1.0', sources: [{ file: 'docs/product/INDEX.md', sha256: 'f00' }] };
const unesc = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const count = (s, needle) => s.split(needle).length - 1;
const pagesOf = (m) => new Set(m.prds.map((p) => p.id));

test('every REQ id is an id exactly once and its sentence is verbatim, in every fixture', T, () => {
  let n = 0;
  for (const dir of [FEIRA, SHELF, SPLIT, BROKEN]) {
    const m = readProduct(dir);
    for (const p of m.prds) {
      const html = renderPrd(m, p, META);
      for (const r of p.all.filter((x) => x.id)) {
        assert.equal(count(html, `id="${r.anchor}"`), 1, `${p.id} ${r.anchor}`);
        const art = new RegExp(`<article class="rule[^"]*" id="${r.anchor}"[\\s\\S]*?</article>`).exec(html);
        assert.ok(art, r.anchor);
        const ears = /<p class="(?:ears|plain)[^"]*">([\s\S]*?)<\/p>/.exec(art[0]);
        assert.equal(unesc(ears[1]), r.text, `${r.anchor} sentence`);
        n++;
      }
    }
  }
  assert.ok(n > 60);
});

test('a script in a cell renders as text, and no page names a network resource', T, () => {
  const m = readProduct(BROKEN);
  const html = renderPrd(m, m.prds[0], META);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert(1)'));
  for (const dir of [FEIRA, SHELF, SPLIT, BROKEN]) {
    const mm = readProduct(dir);
    const pages = [renderHub(mm, pagesOf(mm), META), ...mm.prds.map((p) => renderPrd(mm, p, META))];
    for (const html of pages) {
      assert.doesNotMatch(html, /https?:|\/\/[a-z]|\ssrc=|@import|url\(|<link|<img|<iframe/i);
    }
  }
});

test('the journey: one station per step, in order, and each rule sits under its step', T, () => {
  const m = readProduct(FEIRA);
  const p = m.prds.find((x) => x.id === 'PRD-003');
  const html = renderPrd(m, p, META);
  const stations = [...html.matchAll(/<a class="station" href="#step-(\d+)"/g)].map((x) => x[1]);
  assert.deepEqual(stations, ['1', '2']);
  assert.ok(html.indexOf('id="step-1"') < html.indexOf('id="step-2"'));
  const step2 = html.slice(html.indexOf('id="step-2"'));
  for (const r of p.steps[1].reqs) assert.match(step2, new RegExp(`data-req="${r.id}"[^>]*data-step="2"|data-step="2"[^>]*data-req="${r.id}"`));
  assert.match(html, /data-step="1"[^>]*>[\s\S]*?6 rules/);
  const readmeOnly = renderPrd(m, m.prds.find((x) => x.id === 'PRD-002'), META);
  assert.equal([...readmeOnly.matchAll(/<a class="station"/g)].length, 3, 'a README-only PRD still draws its line');
  assert.match(readmeOnly, /Requirements \(not split by step\)/);
});

test('a question and its rules link both ways, and a question that blocks the skeleton says so', T, () => {
  const m = readProduct(FEIRA);
  const p = m.prds.find((x) => x.id === 'PRD-003');
  const html = renderPrd(m, p, META);
  const q1 = /<article class="question[^"]*" id="Q1"[\s\S]*?<\/article>/.exec(html)[0];
  assert.match(q1, /href="#REQ-003\.5"/);
  assert.match(q1, /href="#REQ-003\.6"/);
  assert.match(q1, /blocks the skeleton/);
  for (const id of ['REQ-003.5', 'REQ-003.6']) {
    const art = new RegExp(`<article class="rule[^"]*" id="${id}"[\\s\\S]*?</article>`).exec(html)[0];
    assert.match(art, /href="#Q1"/);
    assert.match(art, /until answered/);
  }
});

test('the same input and the same time give the same bytes', T, () => {
  const m = readProduct(FEIRA);
  const a = [renderHub(m, pagesOf(m), META), ...m.prds.map((p) => renderPrd(m, p, META))];
  const m2 = readProduct(FEIRA);
  const b = [renderHub(m2, pagesOf(m2), META), ...m2.prds.map((p) => renderPrd(m2, p, META))];
  assert.deepEqual(a, b);
});

test('the hub: three phase columns, one card per PRD, nine planned ghost cards for Feira', T, () => {
  const m = readProduct(FEIRA);
  const html = renderHub(m, new Set(['PRD-001', 'PRD-003']), META);
  for (const ph of ['skeleton', 'next', 'later']) assert.match(html, new RegExp(`data-col="${ph}"`));
  assert.equal(count(html, 'class="card prd'), 4);
  assert.equal(count(html, 'class="card planned'), 9);
  assert.match(html, /not rendered: <code>\/product-html PRD-002<\/code>/);
  assert.match(html, /href="PRD-001-seller-shops-catalog\.html"/);
  assert.match(html, /An order exists only after its payment is approved\./);
  assert.match(html, /id="reqs" type="application\/json"/);
});

test('the header says where the page came from, and the page carries its digest and sources', T, () => {
  const m = readProduct(FEIRA);
  const html = renderPrd(m, m.prds[0], { ...META, dirty: 2 });
  assert.match(html, /Generated 2026-11-17 14:02 UTC from <code>docs\/product<\/code> at <code>a1b2c3d<\/code> \(2 files with uncommitted changes\)/);
  assert.match(html, /<meta name="product-html" content="v=1;kind=prd;prd=PRD-001;digest=sha256:abc;generated=2026-11-17T14:02:00.000Z;commit=a1b2c3d">/);
  assert.match(html, /<script type="application\/json" id="sources">[^<]*"docs\/product\/INDEX.md"/);
  const nogit = renderPrd(m, m.prds[0], { ...META, commit: null });
  assert.match(nogit, /no git/);
});

test('the status stamp, the review-overdue chip, and an assumed row are marked', T, () => {
  const m = readProduct(FEIRA);
  const p = m.prds.find((x) => x.id === 'PRD-001');
  const html = renderPrd(m, p, { ...META, now: '2027-06-01T00:00:00.000Z' });
  assert.match(html, /class="stamp s-in-review"/);
  assert.match(html, /review overdue/);
  assert.doesNotMatch(renderPrd(m, p, META), /review overdue/);
  assert.match(html, /data-assumed="1"/);
});

test('malformed rows are kept, flagged, and show their raw line', T, () => {
  const m = readProduct(BROKEN);
  const html = renderPrd(m, m.prds[0], META);
  assert.match(html, /could not read this row cleanly/);
  assert.match(html, /<details class="raw">[\s\S]*REQ-001\.2/);
  assert.match(html, /id="REQ-001\.4-2"/);
  assert.match(html, /class="warncard"[^>]*>[\s\S]*02-second\.md/);
});

test('inline code in the Who rows is drawn as code, not as literal backticks', T, () => {
  const m = readProduct(SPLIT);
  const p = m.prds.find((x) => x.id === 'PRD-005');
  const html = renderPrd(m, p, META);
  const who = /<section id="who">[\s\S]*?<\/section>/.exec(html)[0];
  assert.match(who, /<code>/, 'a backtick span in a Who row becomes <code>');
  assert.doesNotMatch(who.replace(/<span class="tick">`<\/span>/g, ''), /`/, 'no visible backtick is left in the Who rows');
});
