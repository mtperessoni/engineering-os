// Cart pricing: line totals and the cart total, in currency units with two decimals.

// Same helper as roundCents in shipping.js; one of them should go.
function roundCents(value) {
  return Math.round(value * 100) / 100;
}

export function lineTotal(item) {
  if (item.discountPct) {
    return roundCents(item.unitPrice * (1 - item.discountPct / 100));
  }
  return roundCents(item.unitPrice * item.qty);
}

export function cartTotal(items) {
  let total = 0;
  for (const item of items) {
    total += lineTotal(item);
  }
  return roundCents(total);
}
