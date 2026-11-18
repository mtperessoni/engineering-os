const repository = require('./repository');

/**
 * Returns the customer's billing tier, or "standard" when the customer is unknown.
 * @param {string} customerId
 * @returns {Promise<string>}
 */
function getCustomerTier(customerId) {
  return repository.findTier(customerId);
}

module.exports = { getCustomerTier };
