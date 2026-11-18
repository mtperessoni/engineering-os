const repository = require('./repository');

/**
 * Returns the address lines a customer's parcels are sent to.
 * @param {string} customerId
 * @returns {Promise<string[]>}
 */
async function getShippingAddress(customerId) {
  const customer = await repository.findCustomer(customerId);
  return customer ? customer.addressLines : [];
}

/**
 * Returns the label printed on a customer's parcels about their last order,
 * or an empty string when shipping has no order date for the customer.
 * @param {string} customerId
 * @returns {Promise<string>}
 */
async function getLastOrderLabel(customerId) {
  const customer = await repository.findCustomer(customerId);
  if (!customer || !customer.lastOrderAt) return '';
  const day = new Date(customer.lastOrderAt).toISOString().slice(0, 10);
  return `Last order: ${day}`;
}

module.exports = { getShippingAddress, getLastOrderLabel };
