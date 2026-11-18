/**
 * Formats an amount as a currency string.
 * @param {number} amount
 * @param {string} [currency]
 * @returns {string}
 */
function formatCurrency(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

module.exports = { formatCurrency };
