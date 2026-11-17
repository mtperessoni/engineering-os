export const PAYMENT_CSV_COLUMNS = Object.freeze(['id', 'invoice_id', 'amount', 'method', 'paid_at']);

export function escapeCsvField(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsvRow(values) {
  return values.map(escapeCsvField).join(',');
}

export function formatCents(cents) {
  return (cents / 100).toFixed(2);
}

// RFC 4180: header row, CRLF line ends, a trailing CRLF.
export function exportPaymentsCsv(payments) {
  const lines = [toCsvRow(PAYMENT_CSV_COLUMNS)];
  for (const payment of payments) {
    lines.push(toCsvRow([payment.id, payment.invoiceId, formatCents(payment.amountCents), payment.method, payment.paidAt]));
  }
  return `${lines.join('\r\n')}\r\n`;
}
