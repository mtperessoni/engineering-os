const service = require('./service');
const routes = require('./routes');
const { getOrderHistory: loadHistory } = require('./historyApi');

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

/**
 * Returns a customer's orders, newest first. Each row has the order id, its
 * creation time, the number of line items and the total after the tier discount.
 * @param {string} customerId
 * @returns {Promise<Array<{id: string, createdAt: string, itemCount: number, total: number, totalLabel: string}>>}
 */
function getOrderHistory(customerId) {
  return loadHistory(customerId);
}

module.exports = { getOrder, applyDiscount, getOrderHistory, routes };
