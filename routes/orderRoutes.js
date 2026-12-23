const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { requireAuth, requireCustomer } = require('../middleware/auth');

router.post('/promos/validate', requireCustomer, orderController.validatePromo);
router.post('/orders', requireCustomer, orderController.placeOrder);
router.get('/orders/my', requireCustomer, orderController.myOrders);
router.get('/orders/:id', requireAuth, orderController.getOrder);
router.post('/orders/:id/cancel', requireCustomer, orderController.cancelOrder);

module.exports = router;
