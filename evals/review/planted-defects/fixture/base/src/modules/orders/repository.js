const db = require('../../shared/db');

async function findById(orderId) {
  const rows = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
  return rows[0] || null;
}

module.exports = { findById };
