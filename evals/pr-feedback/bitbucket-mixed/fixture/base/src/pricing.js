import { sumCents } from './lib/money.js';

export function subtotal(order) {
  return sumCents(order.items.map((i) => i.priceCents * i.qty));
}
