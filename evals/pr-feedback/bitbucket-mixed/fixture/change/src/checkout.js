import { validateOrder } from './validate.js';
import { orderTotal } from './pricing.js';

export function checkout(input) {
  const order = validateOrder(input);
  return { order, totalCents: orderTotal(order) };
}
