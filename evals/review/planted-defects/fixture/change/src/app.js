const express = require('express');
const orders = require('./modules/orders');
const { requireAuth } = require('./shared/auth');

const app = express();

app.use(express.json());

// Updated to handle the new history feature
app.get('/orders/history', requireAuth, async (req, res) => {
  try {
    const history = await orders.getOrderHistory(req.query.customerId);
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: 'history_unavailable' });
  }
});

app.use(orders.routes);

module.exports = app;
