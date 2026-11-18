const repository = require('./repository');

const DISCOUNT_RATES = { gold: 0.15, silver: 0.1 };

/**
 * Applies the tier discount to a subtotal.
 * @param {number} subtotal
 * @param {string} tier
 * @returns {number} the subtotal after discount, rounded to cents
 */
function applyDiscount(subtotal, tier) {
  const rate = DISCOUNT_RATES[tier] || 0;
  return Math.round(subtotal * (1 - rate) * 100) / 100;
}

async function getOrder(orderId, userId) {
  const order = await repository.findById(orderId);
  if (!order || order.customerId !== userId) return null;
  return order;
}

module.exports = { applyDiscount, getOrder };
