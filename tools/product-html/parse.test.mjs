// Tests for tools/product-html/parse.mjs: the Markdown of docs/product/ read into one model (offline, no temp files:
// the cut-at-every-line test reads from memory). Fixtures: Feira (copied here), broken (here), shelf and split-prd (read in place).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { readProduct, memorySource, splitEars, rebuildEars, splitAcceptance, parseTable } from './parse.mjs';

const T = { timeout: 10000 };
const HERE = import.meta.dirname;
const CORE = path.resolve(HERE, '..', '..');
const FEIRA = path.join(HERE, 'fixtures', 'feira');
const BROKEN = path.join(HERE, 'fixtures', 'broken');
const SHELF = path.join(CORE, 'evals', 'product', 'fixtures', 'shelf');
const SPLIT = path.join(CORE, 'evals', 'product', 'fixtures', 'extras', 'split-prd');
const prdOf = (m, id) => m.prds.find((p) => p.id === id);
const reqOf = (p, id) => [...p.reqs, ...p.across, ...p.steps.flatMap((s) => s.reqs)].find((r) => r.id === id);

const filesUnder = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const f = path.join(dir, e.name);
  return e.isDirectory() ? filesUnder(f, base) : [path.relative(base, f).split(path.sep).join('/')];
});
const allRows = (m) => m.prds.flatMap((p) => [...p.reqs, ...p.across, ...p.steps.flatMap((s) => s.reqs)]);

test('a shelf PRD: header fields and a three-step journey', T, () => {
  const m = readProduct(SHELF);
  const p = prdOf(m, 'PRD-002');
  assert.equal(p.name, 'Reading progress');
  assert.equal(p.header.status, 'approved');
  assert.equal(p.header.owner, 'owner');
  assert.equal(p.header.reviewed, '2026-11-16');
  assert.equal(p.trd.none, true);
  assert.deepEqual(p.journey.map((s) => s.name), ['mark a book reading', 'record the page', 'see the totals']);
  assert.match(p.subtitle, /^Load this when you work on book status/);
  assert.equal(m.warnings.length, 0, JSON.stringify(m.warnings));
});

test('an escaped pipe inside a cell stays in the sentence (REQ-002.1)', T, () => {
  const r = reqOf(prdOf(readProduct(SHELF), 'PRD-002'), 'REQ-002.1');
  assert.match(r.text, /`shelf status <id> <want\|reading\|done>`/);
  assert.equal(r.phase, 'skeleton');
});

test('a split PRD with no Requirements heading: rows go to steps and Across steps (split-prd, PRD-005)', T, () => {
  const p = prdOf(readProduct(SPLIT), 'PRD-005');
  assert.equal(p.steps.length, 2);
  assert.deepEqual(p.steps[0].reqs.map((r) => r.id), ['REQ-005.1', 'REQ-005.2', 'REQ-005.3', 'REQ-005.4', 'REQ-005.5', 'REQ-005.6']);
  assert.ok(p.steps[0].reqs.every((r) => r.step === 1));
  assert.deepEqual(p.steps[1].reqs.map((r) => r.step), [2, 2, 2, 2, 2, 2]);
  assert.deepEqual(p.across.map((r) => r.id), ['REQ-005.13']);
  assert.equal(p.across[0].step, null);
  assert.equal(p.reqs.length, 0);
  assert.equal(p.steps[0].scenario, 'the reader hands a book to a friend, runs one command, and later asks which books are out.');
});

test('Feira: "Rows sit in the step files" is a note, not a warning, and the journey maps to the step files', T, () => {
  const m = readProduct(FEIRA);
  const p1 = prdOf(m, 'PRD-001');
  assert.match(p1.requirementsNote, /^Rows sit in the step files/);
  assert.equal(p1.reqs.length, 0);
  assert.deepEqual(p1.steps.map((s) => [s.n, s.name, s.file]), [[1, 'Open the shop', '01-open-shop.md'], [2, 'List products', '02-list-products.md']]);
  assert.equal(m.warnings.length, 0, JSON.stringify(m.warnings));
  assert.equal(allRows(m).length, 44);
});

test('Feira: a README-only PRD keeps its journey and lists its rules unsplit', T, () => {
  const p = prdOf(readProduct(FEIRA), 'PRD-002');
  assert.equal(p.steps.length, 3);
  assert.ok(p.steps.every((s) => s.reqs.length === 0 && !s.missing));
  assert.ok(p.reqs.length > 0);
});

test('a vision map of four columns: "(no PRD yet)" rows are planned contexts with a phase and a note', T, () => {
  const v = readProduct(FEIRA).vision;
  assert.equal(v.product, 'Feira');
  assert.equal(v.header.status, 'draft');
  assert.equal(v.principles.length, 4);
  const planned = v.map.filter((r) => r.planned);
  assert.equal(planned.length, 9);
  assert.equal(planned[0].name, 'Reviews and ratings');
  assert.match(planned[0].scope, /^after delivery/);
  const loyalty = planned.find((r) => /Loyalty/.test(r.name));
  assert.equal(loyalty.phase, 'later');
  assert.match(loyalty.note, /second phase/);
  assert.equal(v.map.filter((r) => !r.planned).length, 4);
  assert.deepEqual(v.nonGoals.items.length, 2);
});

test('EARS split: every kind, and trigger, subject and response rebuild the sentence', T, () => {
  const cases = [
    ['When a buyer starts checkout, the system shall hold the stock.', 'when', 'a buyer starts checkout', 'the system', 'hold the stock.'],
    ['While no loan is open, `shelf lent` shall print `nothing lent` and exit with code 0', 'while', 'no loan is open', '`shelf lent`', 'print `nothing lent` and exit with code 0'],
    ['If a shop name is already taken, then the system shall reject it and say so.', 'if', 'a shop name is already taken', 'the system', 'reject it and say so.'],
    ['Where a loan is open for longer than the limit, `shelf lent` shall mark it `overdue`', 'where', 'a loan is open for longer than the limit', '`shelf lent`', 'mark it `overdue`'],
    ['When a seller saves the shop settings (origin CEP, the methods Correios, own carrier, or both), the system shall keep them.', 'when', 'a seller saves the shop settings (origin CEP, the methods Correios, own carrier, or both)', 'the system', 'keep them.'],
    ['When the reader runs `shelf lend <id>, <borrower>`, the system shall record a loan.', 'when', 'the reader runs `shelf lend <id>, <borrower>`', 'the system', 'record a loan.'],
  ];
  for (const [text, kind, trigger, subject, response] of cases) {
    const p = splitEars(text);
    assert.deepEqual([p.kind, p.trigger, p.subject, p.response], [kind, trigger, subject, response], text);
    assert.equal(rebuildEars(p), text);
  }
  const always = splitEars('The system shall store and show every price in BRL.');
  assert.equal(always.kind, 'always');
  assert.equal(rebuildEars(always), 'The system shall store and show every price in BRL.');
  for (const text of ['shelf lend shall exit', 'A buyer pays and the system confirms', '', 'When x shall y']) {
    const p = splitEars(text);
    assert.equal(p.kind, 'plain', text);
    assert.equal(rebuildEars(p), text);
  }
});

test('the rebuild holds for every row of every fixture', T, () => {
  let n = 0;
  for (const dir of [FEIRA, SHELF, SPLIT, BROKEN]) {
    for (const r of allRows(readProduct(dir))) {
      assert.equal(rebuildEars(r.ears), r.text, `${r.id}`);
      n++;
    }
  }
  assert.ok(n > 60, `${n} rows checked`);
});

test('acceptance splits on ";" into scenarios and on Given, When, Then inside one', T, () => {
  const a = splitAcceptance('Given a seller saves a product at price 0, When the form is submitted, Then it is rejected with the reason; Given price 39.9, Then it shows R$ 39,90');
  assert.equal(a.length, 2);
  assert.deepEqual([a[0].kind, a[0].given, a[0].when, a[0].then], ['gwt', 'a seller saves a product at price 0', 'the form is submitted', 'it is rejected with the reason']);
  assert.deepEqual([a[1].given, a[1].when, a[1].then], ['price 39.9', '', 'it shows R$ 39,90']);
  const loose = splitAcceptance('Given a valid test card, When the buyer pays, Then the approved result is shown; with a declined test card, the declined result');
  assert.equal(loose[1].kind, 'text');
  assert.equal(loose[1].raw, 'with a declined test card, the declined result');
  const t = splitAcceptance('test: after `lend; again`, the data file holds one open loan');
  assert.equal(t.length, 1, 'a ";" inside backticks does not split');
  assert.deepEqual([t[0].kind, t[0].test], ['test', 'after `lend; again`, the data file holds one open loan']);
  assert.deepEqual(splitAcceptance(''), []);
});

test('open questions: every REQ id in the cell, and the PRD links both ways', T, () => {
  const p = prdOf(readProduct(FEIRA), 'PRD-003');
  const q1 = p.questions.find((q) => q.n === '1');
  assert.deepEqual(q1.reqs, ['REQ-003.5', 'REQ-003.6']);
  assert.match(q1.default, /^Held for 15 minutes/);
  assert.deepEqual(reqOf(p, 'REQ-003.5').questions, ['1']);
  assert.deepEqual(reqOf(p, 'REQ-003.6').questions, ['1']);
  assert.deepEqual(reqOf(p, 'REQ-003.9').questions, ['3']);
  assert.equal(q1.blocksSkeleton, true);
  assert.equal(q1.missingReqs.length, 0);
});

test('malformed input: a warning with file:line for each case, nothing thrown', T, () => {
  const m = readProduct(BROKEN);
  const w = m.warnings.map((x) => `${x.file}:${x.line}: ${x.message}`);
  const has = (re) => assert.ok(w.some((l) => re.test(l)), `${re} in\n${w.join('\n')}`);
  const base = 'docs/product/prds/PRD-001-broken';
  has(new RegExp(`^${base}/01-first.md:10: .*3 cells.*5`));
  has(new RegExp(`^${base}/01-first.md:11: .*6 cells.*5`));
  has(new RegExp(`^${base}/01-first.md:13: .*REQ-001.4.*twice`));
  has(new RegExp(`^${base}/README.md:\\d+: .*no ID column`));
  has(new RegExp(`^${base}/README.md:\\d+: .*02-second.md.*not found`));
  has(/^docs\/product\/INDEX.md:\d+: .*PRD-001.*approved.*in-review/);
  const p = prdOf(m, 'PRD-001');
  const short = reqOf(p, 'REQ-001.2');
  assert.equal(short.bad, true);
  assert.equal(short.phase, '');
  assert.match(short.raw, /^\| REQ-001\.2/);
  assert.equal(reqOf(p, 'REQ-001.3').bad, true);
  assert.equal(p.status, 'in-review', 'the README wins over INDEX.md');
  const dups = p.steps[0].reqs.filter((r) => r.id === 'REQ-001.4');
  assert.deepEqual(dups.map((r) => r.anchor), ['REQ-001.4', 'REQ-001.4-2']);
  assert.equal(p.steps[1].missing, true);
  assert.equal(m.vision.map.find((r) => r.planned).phase, '', 'an unknown phase is kept as a note');
  assert.equal(m.vision.map.find((r) => r.planned).note, 'someday');
  assert.deepEqual(p.noId.map((t) => t.rows.length), [1], 'the table without an ID column is kept as a plain table');
});

test('a script in a cell stays text in the model', T, () => {
  const r = reqOf(prdOf(readProduct(BROKEN), 'PRD-001'), 'REQ-001.4');
  assert.match(r.text, /<script>alert\(1\)<\/script>/);
});

test('parseTable reads by header name and flags a row of the wrong width', T, () => {
  const lines = ['| A | B |', '|---|---|', '| 1 | 2 |', '| 3 |', '', 'after'];
  const w = [];
  const t = parseTable(lines, 0, 'f.md', w);
  assert.deepEqual(t.header, ['A', 'B']);
  assert.equal(t.rows.length, 2);
  assert.equal(t.rows[1].bad, true);
  assert.equal(t.end, 4);
  assert.equal(w.length, 1);
  assert.equal(w[0].line, 4);
});

test('no throw when any fixture file is cut at any line', T, () => {
  for (const dir of [FEIRA, BROKEN, SPLIT, SHELF]) {
    const files = Object.fromEntries(filesUnder(dir).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
    for (const f of Object.keys(files)) {
      if (!f.endsWith('.md')) continue;
      const lines = files[f].split('\n');
      for (let cut = 0; cut <= lines.length; cut++) {
        const cutFiles = { ...files, [f]: lines.slice(0, cut).join('\n') };
        const m = readProduct('x', { source: memorySource(cutFiles) });
        assert.ok(Array.isArray(m.prds), `${dir} ${f} cut at ${cut}`);
        for (const r of allRows(m)) assert.equal(rebuildEars(r.ears), r.text);
      }
    }
  }
  const m = readProduct('x', { source: memorySource({}) });
  assert.deepEqual(m.prds, []);
  assert.equal(m.hasIndex, false);
});

test('the sources list names every Markdown file read, repository-relative', T, () => {
  const m = readProduct(FEIRA);
  assert.ok(m.sources.includes('docs/product/INDEX.md'));
  assert.ok(m.sources.includes('docs/product/prds/PRD-003-cart-checkout-payment/02-payment-and-confirmation.md'));
  assert.equal(new Set(m.sources).size, m.sources.length);
  assert.equal(prdOf(m, 'PRD-003').files.length, 3);
});
