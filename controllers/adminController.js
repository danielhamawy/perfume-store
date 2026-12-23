const Perfume = require('../models/Perfume');
const Category = require('../models/Category');
const Order = require('../models/Order');
const PromoCode = require('../models/PromoCode');
const Review = require('../models/Review');

function extractScentNotes(body = {}) {
  if (body.scent_notes) {
    return body.scent_notes;
  }
  const splitList = (val) =>
    String(val || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  return {
    top: splitList(body.top_notes),
    heart: splitList(body.heart_notes),
    base: splitList(body.base_notes)
  };
}

exports.getOverview = (req, res, next) => {
  try {
    const summary = req.user.viewSalesSummary();
    res.json(summary);
  } catch (err) {
    next(err);
  }
};

exports.listPerfumes = (req, res, next) => {
  try {
    const perfumes = Perfume.findAll({ includeInactive: true });
    res.json({ perfumes: perfumes.map((p) => p.toJSON()) });
  } catch (err) {
    next(err);
  }
};

exports.createPerfume = (req, res, next) => {
  try {
    const body = req.body || {};
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : String(body.image_url || '').trim();
    const perfume = req.user.addPerfume({
      category_id: body.category_id,
      name: body.name,
      brand: body.brand,
      concentration: body.concentration,
      scent_notes: extractScentNotes(body),
      price: body.price,
      stock_qty: body.stock_qty,
      allergens: body.allergens,
      image_url: imageUrl
    });

    res.status(201).json({
      message: 'Perfume created successfully.',
      perfume: perfume.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.updatePerfume = (req, res, next) => {
  try {
    const body = req.body || {};
    const existing = Perfume.findById(req.params.id, { includeInactive: true });
    if (!existing) {
      return res.status(404).json({ error: 'Perfume not found.' });
    }

    let imageUrl = existing.image_url;
    if (req.file) {
      Perfume.removeImageFile(existing.image_url);
      imageUrl = `/uploads/${req.file.filename}`;
    }

    const updated = req.user.editPerfume(req.params.id, {
      category_id: body.category_id,
      name: body.name,
      brand: body.brand,
      concentration: body.concentration,
      scent_notes: extractScentNotes(body),
      price: body.price,
      stock_qty: body.stock_qty,
      allergens: body.allergens,
      image_url: imageUrl
    });

    res.json({
      message: 'Perfume updated successfully.',
      perfume: updated.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.updateStock = (req, res, next) => {
  try {
    const updated = req.user.updateStock(req.params.id, (req.body || {}).stock_qty);
    res.json({
      message: 'Stock quantity updated.',
      perfume: updated.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.archivePerfume = (req, res, next) => {
  try {
    const archived = req.user.archivePerfume(req.params.id);
    res.json({
      message: 'Perfume archived.',
      perfume: archived.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.restorePerfume = (req, res, next) => {
  try {
    const restored = req.user.restorePerfume(req.params.id);
    res.json({
      message: 'Perfume restored.',
      perfume: restored.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.listCategories = (req, res, next) => {
  try {
    const categories = Category.findAll(true);
    res.json({ categories: categories.map((c) => c.toJSON()) });
  } catch (err) {
    next(err);
  }
};

exports.createCategory = (req, res, next) => {
  try {
    const category = Category.create(req.body || {});
    res.status(201).json({
      message: 'Category created.',
      category: category.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.updateCategory = (req, res, next) => {
  try {
    const category = Category.update(Number(req.params.id), req.body || {});
    res.json({
      message: 'Category updated.',
      category: category.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.archiveCategory = (req, res, next) => {
  try {
    const category = Category.setActive(Number(req.params.id), false);
    res.json({
      message: 'Category archived.',
      category: category.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.restoreCategory = (req, res, next) => {
  try {
    const category = Category.setActive(Number(req.params.id), true);
    res.json({
      message: 'Category restored.',
      category: category.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.listOrders = (req, res, next) => {
  try {
    const orders = Order.findAll();
    res.json({ orders: orders.map((o) => o.toJSON()) });
  } catch (err) {
    next(err);
  }
};

exports.updateOrderStatus = (req, res, next) => {
  try {
    const order = req.user.updateOrderStatus(req.params.id, (req.body || {}).status);
    res.json({
      message: `Order #${order.order_id} updated to ${order.status}.`,
      order: order.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.listPromos = (req, res, next) => {
  try {
    const promos = PromoCode.findAll();
    res.json({ promos: promos.map((p) => p.toJSON()) });
  } catch (err) {
    next(err);
  }
};

exports.createPromo = (req, res, next) => {
  try {
    const promo = req.user.managePromoCode(req.body || {}, 'create');
    res.status(201).json({
      message: `Promo code ${promo.code} created.`,
      promo: promo.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.togglePromo = (req, res, next) => {
  try {
    const existing = PromoCode.findByCode(req.params.code);
    if (!existing) {
      return res.status(404).json({ error: 'Promo code not found.' });
    }
    const action = existing.is_active ? 'deactivate' : 'activate';
    const updated = req.user.managePromoCode({ code: existing.code }, action);
    res.json({
      message: `Promo code ${updated.code} ${updated.is_active ? 'activated' : 'deactivated'}.`,
      promo: updated.toJSON()
    });
  } catch (err) {
    next(err);
  }
};

exports.listReviews = (req, res, next) => {
  try {
    const reviews = Review.findAll();
    res.json({ reviews: reviews.map((r) => r.toJSON()) });
  } catch (err) {
    next(err);
  }
};

exports.deleteReview = (req, res, next) => {
  try {
    req.user.deleteReview(req.params.id);
    res.json({ message: 'Review deleted.' });
  } catch (err) {
    next(err);
  }
};
