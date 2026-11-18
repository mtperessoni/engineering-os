const service = require('./service');
const routes = require('./routes');

/**
 * Returns an order when it belongs to the given user, otherwise null.
 * @param {string} orderId
 * @param {string} userId
 * @returns {Promise<object|null>}
 */
function getOrder(orderId, userId) {
  return service.getOrder(orderId, userId);
}

/**
 * Applies the tier discount to a subtotal.
 * @param {number} subtotal
 * @param {string} tier
 * @returns {number}
 */
function applyDiscount(subtotal, tier) {
  return service.applyDiscount(subtotal, tier);
}

module.exports = { getOrder, applyDiscount, routes };
