export function createRefund({ id, amountCents }) {
  return { id, amountCents, status: 'requested' };
}
