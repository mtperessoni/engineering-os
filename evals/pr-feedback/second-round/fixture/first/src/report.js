import { formatMoney } from './lib/format.js';

export function salesReport(rows) {
  if (rows.length === 0) return '';
  const header = 'date;sku;amount';
  const lines = rows.map((r) => `${r.date.toLocaleDateString()};${r.sku};${(r.amountCents / 100).toFixed(2)}`);
  return [header, ...lines].join('\n');
}
