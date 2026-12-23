const Perfume = require('../models/Perfume');
const ShoppingCart = require('../models/ShoppingCart');

function getActiveCart(req) {
  if (req.user && req.user.role === 'CUSTOMER') {
    return req.user.cart;
  }
  return new ShoppingCart(req.session.cart || []);
}

function persistCart(req, cart) {
  req.session.cart = cart.toSession();
}

exports.getCart = (req, res, next) => {
  try {
    const cart = getActiveCart(req);
    persistCart(req, cart);
    res.json({ cart: cart.toJSON() });
  } catch (err) {
    next(err);
  }
};

exports.addItem = (req, res, next) => {
  try {
    if (req.user && req.user.role === 'ADMIN') {
      return res.status(403).json({ error: 'Administrators cannot use the customer shopping cart.' });
    }
    const { perfume_id, quantity = 1 } = req.body || {};
    const qty = Number(quantity);
    const perfume = Perfume.findById(perfume_id, { includeInactive: false });

    if (!perfume) {
      return res.status(404).json({ error: 'Perfume not found.' });
    }
    if (!perfume.isAvailable()) {
      return res.status(400).json({ error: `"${perfume.name}" is currently out of stock.` });
    }
    if (!Number.isInteger(qty) || qty < 1) {
      return res.status(400).json({ error: 'Quantity must be at least 1.' });
    }

    const cart = getActiveCart(req);
    if (!cart.addItem(perfume, qty)) {
      return res.status(400).json({
        error: `Cannot exceed available stock (${perfume.stock_qty} available for "${perfume.name}").`
      });
    }

    persistCart(req, cart);
    res.status(201).json({
      message: `Added "${perfume.name}" to your cart.`,
      cart: cart.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.updateItem = (req, res, next) => {
  try {
    if (req.user && req.user.role === 'ADMIN') {
      return res.status(403).json({ error: 'Administrators cannot use the customer shopping cart.' });
    }
    const perfume = Perfume.findById(req.params.perfumeId, { includeInactive: false });
    if (!perfume) {
      return res.status(404).json({ error: 'Perfume not found.' });
    }

    const qty = Number((req.body || {}).quantity);
    if (!Number.isInteger(qty)) {
      return res.status(400).json({ error: 'Quantity must be a whole number.' });
    }

    const cart = getActiveCart(req);
    if (!cart.updateQuantity(perfume, qty)) {
      return res.status(400).json({
        error: `Requested quantity exceeds available stock (${perfume.stock_qty} available).`
      });
    }

    persistCart(req, cart);
    res.json({ cart: cart.toJSON() });
  } catch (err) {
    next(err);
  }
};

exports.removeItem = (req, res, next) => {
  try {
    const cart = getActiveCart(req);
    cart.removeItem(Number(req.params.perfumeId));
    persistCart(req, cart);
    res.json({ cart: cart.toJSON() });
  } catch (err) {
    next(err);
  }
};

exports.syncCart = (req, res, next) => {
  try {
    if (req.user && req.user.role === 'ADMIN') {
      return res.json({ cart: { items: [], item_count: 0, subtotal: 0, shipping_fee: 0 } });
    }
    const guestItems = Array.isArray((req.body || {}).items) ? req.body.items : [];
    const cart = getActiveCart(req);

    for (const item of guestItems) {
      const perfume = Perfume.findById(item.perfume_id, { includeInactive: false });
      const qty = Number(item.quantity);
      if (perfume && perfume.isAvailable() && Number.isInteger(qty) && qty >= 1) {
        const existing = cart.items.find((e) => e.perfume.perfume_id === perfume.perfume_id);
        const currentQty = existing ? existing.quantity : 0;
        const canAdd = Math.min(qty, Math.max(0, perfume.stock_qty - currentQty));
        if (canAdd > 0) {
          cart.addItem(perfume, canAdd);
        }
      }
    }

    persistCart(req, cart);
    res.json({ cart: cart.toJSON() });
  } catch (err) {
    next(err);
  }
};
