const db = require('../../shared/db');
const Customer = require('./models/customer');

async function findCustomer(customerId) {
  const rows = await db.query('SELECT * FROM shipping_customers WHERE id = $1', [customerId]);
  return rows[0] ? new Customer(rows[0]) : null;
}

module.exports = { findCustomer };
