import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp, listBooks, listLoans } from '../server.mjs';

const T = { timeout: 5_000 };
let server;
let base;

before(async () => {
  server = createApp({ failLoans: false });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

test('GET /api/books lists every book with its loan count', T, async () => {
  const res = await fetch(`${base}/api/books`);
  assert.equal(res.status, 200);
  const books = await res.json();
  assert.equal(books.length, 6);
  for (const b of books) assert.deepEqual(Object.keys(b).sort(), ['author', 'copies', 'id', 'onLoan', 'title']);
});

test('GET /api/books?query= matches titles case-insensitively', T, async () => {
  const books = await (await fetch(`${base}/api/books?query=EARTH`)).json();
  assert.deepEqual(books.map((b) => b.title), ['A Wizard of Earthsea']);
});

test('GET /api/books?query= with no match returns an empty list', T, async () => {
  const books = await (await fetch(`${base}/api/books?query=zzz`)).json();
  assert.deepEqual(books, []);
});

test('GET /api/loans lists loans with the book title', T, async () => {
  const res = await fetch(`${base}/api/loans`);
  assert.equal(res.status, 200);
  const loans = await res.json();
  assert.equal(loans.length, 3);
  assert.ok(loans.every((l) => l.title && l.member && l.due));
});

test('the index page and the script are served', T, async () => {
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  const script = await fetch(`${base}/app.js`);
  assert.equal(script.status, 200);
  assert.match(script.headers.get('content-type'), /javascript/);
});

test('unknown API paths and paths outside public/ answer 404', T, async () => {
  assert.equal((await fetch(`${base}/api/members`)).status, 404);
  assert.equal((await fetch(`${base}/..%2Fserver.mjs`)).status, 404);
});

test('only GET is accepted', T, async () => {
  assert.equal((await fetch(`${base}/api/books`, { method: 'POST' })).status, 405);
});

test('listBooks counts the copies on loan per book', T, () => {
  const byId = Object.fromEntries(listBooks().map((b) => [b.id, b.onLoan]));
  assert.deepEqual(byId, { 1: 1, 2: 1, 3: 0, 4: 0, 5: 1, 6: 0 });
});

test('listLoans resolves each loan to its title', T, () => {
  assert.deepEqual(listLoans().map((l) => l.title), ['The Left Hand of Darkness', 'Dune', 'Piranesi']);
});
