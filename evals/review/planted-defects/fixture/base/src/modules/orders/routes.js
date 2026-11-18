const express = require('express');
const { requireAuth } = require('../../shared/auth');
const service = require('./service');

const router = express.Router();

router.get('/orders/:id', requireAuth, async (req, res) => {
  const order = await service.getOrder(req.params.id, req.user.id);
  if (!order) return res.status(404).json({ error: 'not_found' });
  res.json(order);
});

module.exports = router;
