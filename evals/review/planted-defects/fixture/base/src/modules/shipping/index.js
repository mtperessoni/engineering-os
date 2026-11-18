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

module.exports = { getShippingAddress };
