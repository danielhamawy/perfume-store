const User = require('../models/User');
const Customer = require('../models/Customer');
const StoreAdmin = require('../models/StoreAdmin');
const ShoppingCart = require('../models/ShoppingCart');
const Perfume = require('../models/Perfume');

function mergeGuestItemsIntoCart(cart, guestItems = []) {
  if (!Array.isArray(guestItems) || guestItems.length === 0) return;
  for (const item of guestItems) {
    const perfume = Perfume.findById(item.perfume_id);
    const qty = Number(item.quantity);
    if (perfume && perfume.isAvailable() && Number.isInteger(qty) && qty > 0) {
      const existing = cart.items.find((e) => e.perfume.perfume_id === perfume.perfume_id);
      const maxAddable = perfume.stock_qty - (existing ? existing.quantity : 0);
      if (maxAddable > 0) {
        cart.addItem(perfume, Math.min(qty, maxAddable));
      }
    }
  }
}

exports.register = (req, res, next) => {
  try {
    const { full_name, email, password, address = '', guestCart = [] } = req.body || {};
    const customer = new Customer({ full_name, email, address });
    customer.register(password);

    req.session.userId = customer.user_id;
    req.session.role = customer.role;

    const existingSessionCart = req.session.cart || [];
    customer.cart.hydrateFromSession(existingSessionCart);
    mergeGuestItemsIntoCart(customer.cart, guestCart);
    req.session.cart = customer.cart.toSession();

    res.status(201).json({
      message: 'Registration successful.',
      user: customer.toJSON(),
      cart_count: customer.cart.getItemCount(),
      redirect: '/'
    });
  } catch (err) {
    next(err);
  }
};

exports.login = (req, res, next) => {
  try {
    const { email, password, guestCart = [] } = req.body || {};
    const row = User.findRowByEmail(email);

    if (!row) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = row.role === 'ADMIN' ? StoreAdmin.fromRow(row) : Customer.fromRow(row, req.session.cart || []);
    if (!user.login(email, password)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    req.session.userId = user.user_id;
    req.session.role = user.role;

    let cartCount = 0;
    if (user.role === 'CUSTOMER') {
      mergeGuestItemsIntoCart(user.cart, guestCart);
      req.session.cart = user.cart.toSession();
      cartCount = user.cart.getItemCount();
    } else {
      delete req.session.cart;
    }

    res.json({
      message: 'Login successful.',
      user: user.toJSON(),
      cart_count: cartCount,
      redirect: user.role === 'ADMIN' ? '/admin' : '/'
    });
  } catch (err) {
    next(err);
  }
};

exports.logout = async (req, res, next) => {
  try {
    if (req.user) {
      await req.user.logout(req.session);
    } else if (req.session) {
      await new Promise((resolve, reject) => {
        req.session.destroy((err) => (err ? reject(err) : resolve()));
      });
    }
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.me = (req, res) => {
  if (!req.user) {
    const guestCart = new ShoppingCart(req.session ? req.session.cart || [] : []);
    return res.json({
      user: null,
      cart_count: guestCart.getItemCount()
    });
  }

  const cartCount = req.user.role === 'CUSTOMER' ? req.user.cart.getItemCount() : 0;
  res.json({
    user: req.user.toJSON(),
    cart_count: cartCount
  });
};

exports.updateProfile = (req, res, next) => {
  try {
    if (req.user.role !== 'CUSTOMER') {
      return res.status(403).json({ error: 'Only customer profiles can be updated here.' });
    }
    const { full_name, address = '' } = req.body || {};
    req.user.updateProfile(full_name, address);
    res.json({
      message: 'Profile updated successfully.',
      user: req.user.toJSON()
    });
  } catch (err) {
    next(err);
  }
};
