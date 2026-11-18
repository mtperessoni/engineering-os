import React, { useEffect, useState } from 'react';
import { formatCurrency } from '../../src/shared/format';

export default function OrderList({ orders }) {
  const [totalSpent, setTotalSpent] = useState(0);

  // Update the total whenever the orders change
  useEffect(() => {
    setTotalSpent(orders.reduce((sum, order) => sum + order.total, 0));
  }, [orders]);

  if (orders.length === 0) {
    return <p className="empty">You have not placed any orders yet.</p>;
  }

  return (
    <section>
      <p>Total spent: {formatCurrency(totalSpent)}</p>
      <ul className="order-list">
        {orders.map((order) => (
          <li key={order.id}>
            {new Date(order.createdAt).toLocaleDateString()} - {order.itemCount} items -{' '}
            {order.totalLabel}
          </li>
        ))}
      </ul>
    </section>
  );
}
