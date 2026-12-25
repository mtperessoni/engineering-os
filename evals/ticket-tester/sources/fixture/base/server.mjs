import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { ORDERS } from './lib/data.mjs';
import { byStatus, labelOf } from './lib/orders.mjs';

const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };

/** The caller's role comes from the `x-role` header (`manager` or `viewer`); the gateway sets it in production. */
export function createServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/orders') {
      return json(res, 200, byStatus(ORDERS, url.searchParams.get('status')).map((o) => ({ ...o, label: labelOf(o.status) })));
    }
    return json(res, 404, { error: 'not found' });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 4600);
  createServer().listen(port, '127.0.0.1', () => console.log(`orders-api on ${port}`));
}
