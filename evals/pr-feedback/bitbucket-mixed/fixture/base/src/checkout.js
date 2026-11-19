import { validateOrder } from './validate.js';
import { subtotal } from './pricing.js';

export function checkout(input) {
  const order = validateOrder(input);
  return { order, totalCents: subtotal(order) };
}
