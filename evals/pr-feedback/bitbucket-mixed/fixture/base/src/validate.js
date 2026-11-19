// The one boundary check: code after it trusts the order's shape (CLAUDE.md).
export function validateOrder(input) {
  if (!input || !Array.isArray(input.items) || input.items.length === 0) throw new Error('order needs items');
  for (const i of input.items) {
    if (!Number.isInteger(i.priceCents) || i.priceCents < 0) throw new Error('priceCents must be a non-negative integer');
    if (!Number.isInteger(i.qty) || i.qty < 1) throw new Error('qty must be a positive integer');
  }
  const address = input.customer?.address;
  if (!address) throw new Error('order needs a customer address');
  const coupon = input.coupon ?? null;
  if (coupon && !(Number.isInteger(coupon.percent) && coupon.percent >= 1 && coupon.percent <= 100)) {
    throw new Error('coupon percent must be an integer from 1 to 100');
  }
  const extraFeeCents = Number.isInteger(address.extraFeeCents) ? address.extraFeeCents : 0;
  return { items: input.items, coupon, customer: { ...input.customer, address: { ...address, extraFeeCents } } };
}
