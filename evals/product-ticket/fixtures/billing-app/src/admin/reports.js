import { listInvoices, INVOICE_STATUS } from '../invoices/invoice-service.js';

export function invoiceSummaryReport(db, { from, to } = {}) {
  const invoices = listInvoices(db, { from, to });
  const byStatus = Object.fromEntries(Object.values(INVOICE_STATUS).map((status) => [status, 0]));
  let totalCents = 0;
  let paidCents = 0;
  for (const invoice of invoices) {
    byStatus[invoice.status] += 1;
    if (invoice.status === INVOICE_STATUS.VOID) continue;
    totalCents += invoice.amountCents;
    if (invoice.status === INVOICE_STATUS.PAID) paidCents += invoice.amountCents;
  }
  return { count: invoices.length, byStatus, totalCents, paidCents, openCents: totalCents - paidCents };
}

export function listOverdueInvoices(db, now = new Date().toISOString()) {
  return listInvoices(db, { status: INVOICE_STATUS.OPEN }).filter((invoice) => invoice.dueAt < now);
}
