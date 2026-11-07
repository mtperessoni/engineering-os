import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { books, loans } from './data.mjs';

const PUBLIC = path.join(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

export function listBooks(query) {
  const withCounts = books.map((b) => ({ ...b, onLoan: loans.filter((l) => l.bookId === b.id).length }));
  const q = (query ?? '').trim().toLowerCase();
  return q ? withCounts.filter((b) => b.title.toLowerCase().includes(q)) : withCounts;
}

export function listLoans() {
  return loans.map((l) => ({ ...l, title: books.find((b) => b.id === l.bookId)?.title ?? '' }));
}

async function serveStatic(res, pathname) {
  const rel = pathname === '/' ? 'index.html' : pathname.slice(1);
  const file = path.resolve(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + path.sep)) return sendJson(res, 404, { error: 'not found' });
  try {
    const body = await fs.readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    sendJson(res, 404, { error: 'not found' });
  }
}

export function createApp({ failLoans = process.env.FAIL_LOANS === '1' } = {}) {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'method not allowed' });
    if (url.pathname === '/api/books') return sendJson(res, 200, listBooks(url.searchParams.get('query')));
    if (url.pathname === '/api/loans') {
      if (failLoans) return sendJson(res, 500, { error: 'loans service unavailable' });
      return sendJson(res, 200, listLoans());
    }
    if (url.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'not found' });
    let pathname;
    try { pathname = decodeURIComponent(url.pathname); } catch { return sendJson(res, 400, { error: 'bad path' }); }
    return serveStatic(res, pathname);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const port = Number(process.env.PORT ?? 3000);
  createApp().listen(port, '127.0.0.1', () => console.log(`shelf-app listening on http://127.0.0.1:${port}`));
}
