const Perfume = require('../models/Perfume');

exports.getWishlist = (req, res, next) => {
  try {
    const perfumes = Perfume.findByIds(req.user.wishlist_ids);
    res.json({
      wishlist_ids: req.user.wishlist_ids,
      items: perfumes.map((p) => p.toJSON())
    });
  } catch (err) {
    next(err);
  }
};

exports.toggleWishlist = (req, res, next) => {
  try {
    const { perfume_id } = req.body || {};
    const perfume = Perfume.findById(perfume_id, { includeInactive: false });
    if (!perfume) {
      return res.status(404).json({ error: 'Perfume not found.' });
    }

    const result = req.user.toggleWishlist(perfume);
    res.json({
      message: result.inWishlist ? 'Added to wishlist.' : 'Removed from wishlist.',
      in_wishlist: result.inWishlist,
      wishlist_ids: result.wishlist_ids
    });
  } catch (err) {
    next(err);
  }
};

exports.moveToCart = (req, res, next) => {
  try {
    const perfume = Perfume.findById(req.params.perfumeId, { includeInactive: false });
    if (!perfume) {
      return res.status(404).json({ error: 'Perfume not found.' });
    }
    if (!perfume.isAvailable()) {
      return res.status(400).json({ error: `"${perfume.name}" is out of stock and cannot be moved to cart.` });
    }

    if (!req.user.cart.addItem(perfume, 1)) {
      return res.status(400).json({
        error: `Cannot exceed available stock (${perfume.stock_qty} available for "${perfume.name}").`
      });
    }

    if (req.user.wishlist_ids.includes(perfume.perfume_id)) {
      req.user.toggleWishlist(perfume);
    }

    req.session.cart = req.user.cart.toSession();
    const remaining = Perfume.findByIds(req.user.wishlist_ids);

    res.json({
      message: `Moved "${perfume.name}" to your shopping cart.`,
      cart: req.user.cart.toJSON(),
      wishlist_ids: req.user.wishlist_ids,
      items: remaining.map((p) => p.toJSON())
    });
  } catch (err) {
    next(err);
  }
};
