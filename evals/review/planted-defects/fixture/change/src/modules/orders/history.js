const orderRepository = require('./repository');
const billingRepository = require('../billing/repository');
const { formatMoney } = require('./money');
const { BaseHistoryProcessor } = require('./historyProcessor');

// TODO(ABC-456): paginate once customers have more than 100 orders.

const DISCOUNT_RATES = { gold: 0.15, silver: 0.1 };

function discountFor(tier, subtotal) {
  const rate = DISCOUNT_RATES[tier] || 0;
  return Math.round(subtotal * rate * 100) / 100;
}

async function getOrderHistory(customerId) {
  // Now we fetch the orders for the user
  const orders = await orderRepository.findByCustomer(customerId);
  const tier = await billingRepository.findTier(customerId);
  const processor = new BaseHistoryProcessor({ sortBy: 'createdAt', descending: true });

  const rows = [];
  for (const order of orders) {
    const items = await orderRepository.findItems(order.id);
    const subtotal = items.reduce((sum, item) => sum + item.unitPrice, 0);
    const total = subtotal - discountFor(tier, subtotal);
    rows.push({
      id: order.id,
      createdAt: order.createdAt,
      itemCount: items.length,
      total,
      totalLabel: formatMoney(total),
    });
  }

  // Return the processed rows
  return processor.process(rows);
}

function groupByMonth(rows) {
  const groups = {};
  for (const row of rows) {
    const key = String(row.createdAt).slice(0, 7);
    (groups[key] = groups[key] || []).push(row);
  }
  return groups;
}

module.exports = { getOrderHistory, groupByMonth };
