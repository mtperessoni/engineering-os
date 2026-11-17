import { getInvoice, markInvoicePaid, INVOICE_STATUS } from '../invoices/invoice-service.js';

export const PAYMENT_METHODS = Object.freeze(['card', 'pix']);

function fail(status, message) {
  return Object.assign(new Error(message), { status });
}

export function payInvoice(db, invoiceId, { method, amountCents, paidAt = new Date().toISOString() } = {}) {
  const invoice = getInvoice(db, invoiceId);
  if (!invoice) throw fail(404, `invoice ${invoiceId} not found`);
  if (invoice.status === INVOICE_STATUS.VOID) throw fail(409, 'invoice is void');
  if (!PAYMENT_METHODS.includes(method)) throw fail(400, `unsupported payment method ${method}`);
  if (amountCents !== invoice.amountCents) throw fail(400, 'amount does not match the invoice');

  const payment = { id: db.nextId(), invoiceId, amountCents, method, paidAt };
  db.payments.set(payment.id, payment);
  markInvoicePaid(db, invoiceId, paidAt);
  return payment;
}

export function listPaymentsForInvoice(db, invoiceId) {
  return [...db.payments.values()].filter((payment) => payment.invoiceId === invoiceId);
}

// from is inclusive, to is exclusive; both compare against paidAt.
export function listPayments(db, { from, to } = {}) {
  return [...db.payments.values()].filter(
    (payment) => (!from || payment.paidAt >= from) && (!to || payment.paidAt < to),
  );
}
