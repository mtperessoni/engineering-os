// Shipping fee: free from 50.00, otherwise a flat fee plus a per-item charge.

// TODO: copy of roundCents in pricing.js; move both to a shared money.js.
function roundCents(value) {
  return Math.round(value * 100) / 100;
}

export function shippingFee(subtotal, itemCount) {
  if (subtotal >= 50) {
    return 0;
  }
  return roundCents(4.9 + 0.5 * itemCount);
}
