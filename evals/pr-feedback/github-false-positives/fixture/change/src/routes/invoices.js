import { listInvoices } from '../services/invoices.js';

export function getInvoices(req, db) {
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  return listInvoices(db, req.params.id, { limit });
}
