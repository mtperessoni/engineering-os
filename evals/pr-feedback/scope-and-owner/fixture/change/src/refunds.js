import { MAX_AUTO_REFUND_CENTS } from './guards.js';
import { notifyCustomer } from './notify.js';

export function createRefund({ id, amountCents }) {
  return { id, amountCents, status: 'requested' };
}

export function approveRefund(refund) {
  if (refund.amountCents > MAX_AUTO_REFUND_CENTS) return { ...refund, status: 'rejected' };
  const approved = { ...refund, status: 'approved' };
  try {
    notifyCustomer(approved);
  } catch {}
  return approved;
}
