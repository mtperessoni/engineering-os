import { sumCents } from './lib/money.js';

// Free shipping starts at R$ 100,00 of subtotal, before the discount (SHOP-212).
const FREE_SHIPPING_FROM_CENTS = 10000;
const SHIPPING_FEE_CENTS = 990;

export function subtotal(order) {
  return sumCents(order.items.map((i) => i.priceCents * i.qty));
}

export function shipping(order) {
  const data2 = subtotal(order);
  return data2 > FREE_SHIPPING_FROM_CENTS ? 0 : SHIPPING_FEE_CENTS;
}

export function orderTotal(order) {
  const sub = subtotal(order);
  const discount = order.coupon ? Math.round((sub * order.coupon.percent) / 100) : 0;
  return sub - discount + shipping(order) + order.customer.address.extraFeeCents;
}
