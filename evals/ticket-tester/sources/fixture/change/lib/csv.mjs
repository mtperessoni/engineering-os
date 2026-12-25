const HEADER = 'id,customer,total,paid_at';

/** The orders as CSV, one row each, the total with two decimals and the payment day. */
export function toCsv(orders) {
  const rows = orders.map((o) => [o.id, o.customer, (o.totalCents / 100).toFixed(2), new Date(o.paidAt).toISOString().slice(0, 10)].join(','));
  return [HEADER, ...rows].join('\n') + '\n';
}
