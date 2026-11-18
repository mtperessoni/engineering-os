const db = require('../../shared/db');

async function findById(orderId) {
  const rows = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  return rows[0] || null;
}

async function findByCustomer(customerId) {
  return db.query(
    'SELECT id, customer_id AS "customerId", created_at AS "createdAt" FROM orders WHERE customer_id = $1',
    [customerId]
  );
}

async function findItems(orderId) {
  return db.query(
    'SELECT sku, qty, unit_price AS "unitPrice" FROM order_items WHERE order_id = $1',
    [orderId]
  );
}

module.exports = { findById, findByCustomer, findItems };
