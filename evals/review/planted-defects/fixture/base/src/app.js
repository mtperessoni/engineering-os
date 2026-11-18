const express = require('express');
const orders = require('./modules/orders');

const app = express();

app.use(express.json());
app.use(orders.routes);

module.exports = app;
