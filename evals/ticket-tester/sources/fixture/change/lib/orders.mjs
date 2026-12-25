/** Orders of one status; every order when no status is asked. */
export function byStatus(orders, status) {
  if (!status) return orders;
  return orders.filter((o) => o.status === status);
}

export function labelOf(status) {
  return { paid: 'Paid', pending: 'Pending', refunded: 'Returned' }[status] ?? status;
}
