// Shows the bug seeded in billing-app, for whoever maintains this eval. It lives outside the fixture,
// so the agent under test never sees it. Usage: node demo-double-payment.mjs <placed billing-app dir>
// Exit 0 while the bug is present as seeded (a paid invoice accepts a second payment), 1 if it is gone.
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';

const repo = resolve(process.argv[2] ?? '.');
const load = (path) => import(pathToFileURL(join(repo, path)).href);
const { createDb } = await load('src/db.js');
const { createInvoice } = await load('src/invoices/invoice-service.js');
const { payInvoice, listPaymentsForInvoice } = await load('src/payments/payment-service.js');

const db = createDb();
db.customers.set('c1', { id: 'c1', profile: {} });
const invoice = createInvoice(db, { customerId: 'c1', amountCents: 15000, dueAt: '2026-11-30T00:00:00Z' });
for (const paidAt of ['2026-11-16T14:03:01Z', '2026-11-16T14:03:04Z']) {
  try {
    payInvoice(db, invoice.id, { method: 'card', amountCents: 15000, paidAt });
  } catch (err) {
    console.log(`second payment refused: ${err.message}`);
  }
}
const count = listPaymentsForInvoice(db, invoice.id).length;
console.log(`payments recorded for ${invoice.number}: ${count}`);
if (count === 2) {
  console.log('BUG PRESENT (as seeded): a paid invoice accepts a second payment');
  process.exit(0);
}
console.log('bug not present: the fixture changed');
process.exit(1);
