const db = require('../../shared/db');
const Customer = require('./models/customer');

async function findCustomer(customerId) {
  const rows = await db.query('SELECT * FROM billing_customers WHERE id = $1', [customerId]);
  return rows[0] ? new Customer(rows[0]) : null;
}

async function findTier(customerId) {
  const customer = await findCustomer(customerId);
  return customer ? customer.tier : 'standard';
}

module.exports = { findCustomer, findTier };
