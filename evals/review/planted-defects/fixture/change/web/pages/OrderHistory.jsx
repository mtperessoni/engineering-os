import React, { useEffect, useState } from 'react';
import Spinner from '../components/Spinner';
import ErrorBanner from '../components/ErrorBanner';
import OrderList from '../components/OrderList';
import { useAuth } from '../hooks/useAuth';

export default function OrderHistory() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Now we load the history when the page mounts
    fetch(`/orders/history?customerId=${user.id}`, { headers: { 'x-user-id': user.id } })
      .then((res) => {
        if (!res.ok) throw new Error('Could not load your orders.');
        return res.json();
      })
      .then(setOrders)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [user.id]);

  if (loading) return <Spinner label="Loading orders" />;
  if (error) return <ErrorBanner message={error} />;
  return <OrderList orders={orders} />;
}
