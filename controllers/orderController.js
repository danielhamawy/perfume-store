const Order = require('../models/Order');
const PromoCode = require('../models/PromoCode');

exports.validatePromo = (req, res, next) => {
  try {
    const { code } = req.body || {};
    const promo = PromoCode.findByCode(code);
    if (!promo || !promo.isValid()) {
      return res.status(400).json({ error: 'Invalid or inactive promo code.' });
    }

    const subtotal = req.user.cart.calculateSubtotal();
    const discountAmount = promo.calculateDiscount(subtotal);

    res.json({
      valid: true,
      promo: promo.toJSON(),
      discount_amount: discountAmount
    });
  } catch (err) {
    next(err);
  }
};

exports.placeOrder = (req, res, next) => {
  try {
    const order = req.user.placeOrder(req.body || {});
    req.session.cart = [];
    res.status(201).json({
      message: 'Order placed successfully.',
      order: order.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.myOrders = (req, res, next) => {
  try {
    const orders = Order.findByUserId(req.user.user_id);
    res.json({ orders: orders.map((o) => o.toJSON()) });
  } catch (err) {
    next(err);
  }
};

exports.getOrder = (req, res, next) => {
  try {
    const order = Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (req.user.role !== 'ADMIN' && order.user_id !== req.user.user_id) {
      return res.status(403).json({ error: 'Forbidden: You cannot view another customer order.' });
    }
    res.json({ order: order.toJSON() });
  } catch (err) {
    next(err);
  }
};

exports.cancelOrder = (req, res, next) => {
  try {
    req.user.cancelOrder(req.params.id);
    const updated = Order.findById(req.params.id);
    res.json({
      message: 'Order cancelled and stock restored.',
      order: updated.toJSON()
    });
  } catch (err) {
    next(err);
  }
};
