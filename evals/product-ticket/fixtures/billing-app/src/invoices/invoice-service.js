export const INVOICE_STATUS = Object.freeze({ OPEN: 'open', PAID: 'paid', VOID: 'void' });

function fail(status, message) {
  return Object.assign(new Error(message), { status });
}

export function createInvoice(db, { customerId, amountCents, currency = 'BRL', dueAt, issuedAt = new Date().toISOString() }) {
  if (!db.customers.has(customerId)) throw fail(400, `unknown customer ${customerId}`);
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw fail(400, 'amountCents must be a positive integer');
  if (!dueAt) throw fail(400, 'dueAt is required');
  const id = db.nextId();
  const invoice = {
    id,
    number: `INV-${id}`,
    customerId,
    amountCents,
    currency,
    status: INVOICE_STATUS.OPEN,
    issuedAt,
    dueAt,
    paidAt: null,
  };
  db.invoices.set(id, invoice);
  return invoice;
}

export function getInvoice(db, id) {
  return db.invoices.get(id) ?? null;
}

// from is inclusive, to is exclusive; both compare against issuedAt.
export function listInvoices(db, { status, from, to } = {}) {
  return [...db.invoices.values()].filter(
    (invoice) =>
      (!status || invoice.status === status) &&
      (!from || invoice.issuedAt >= from) &&
      (!to || invoice.issuedAt < to),
  );
}

export function markInvoicePaid(db, id, paidAt) {
  const invoice = db.invoices.get(id);
  invoice.status = INVOICE_STATUS.PAID;
  invoice.paidAt = paidAt;
  return invoice;
}

export function voidInvoice(db, id) {
  const invoice = getInvoice(db, id);
  if (!invoice) throw fail(404, `invoice ${id} not found`);
  if (invoice.status !== INVOICE_STATUS.OPEN) throw fail(409, `only an open invoice can be voided (is ${invoice.status})`);
  invoice.status = INVOICE_STATUS.VOID;
  return invoice;
}
