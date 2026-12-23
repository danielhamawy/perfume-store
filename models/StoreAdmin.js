const { getDb, roundMoney } = require('../config/database');
const User = require('./User');
const Perfume = require('./Perfume');
const Order = require('./Order');
const PromoCode = require('./PromoCode');
const Review = require('./Review');

/**
 * UML Subclass: StoreAdmin extends User
 * Manages perfumes, stock levels, order statuses, promo codes, reviews, and sales summary.
 */
class StoreAdmin extends User {
  constructor(props = {}) {
    super({ ...props, role: 'ADMIN' });
  }

  /**
   * UML: +addPerfume(p: Perfume): void
   */
  addPerfume(perfumeData) {
    return Perfume.create(perfumeData);
  }

  /**
   * UML: +editPerfume(p: Perfume): void
   */
  editPerfume(perfumeId, perfumeData) {
    return Perfume.update(perfumeId, perfumeData);
  }

  /**
   * UML: +archivePerfume(perfume_id): void (soft delete via is_active = 0)
   */
  archivePerfume(perfumeId) {
    return Perfume.setActive(perfumeId, false);
  }

  restorePerfume(perfumeId) {
    return Perfume.setActive(perfumeId, true);
  }

  /**
   * UML: +updateStock(perfume_id, stock_qty): void
   */
  updateStock(perfumeId, stockQty) {
    return Perfume.updateStock(perfumeId, stockQty);
  }

  /**
   * UML: +updateOrderStatus(order_id, status): void
   */
  updateOrderStatus(orderId, status) {
    return Order.adminUpdateStatusTransaction(orderId, status);
  }

  /**
   * UML: +managePromoCode(code: PromoCode): void
   */
  managePromoCode(promoInput, action = 'create') {
    if (action === 'create') {
      return PromoCode.create(promoInput);
    }
    if (action === 'deactivate') {
      return PromoCode.setActive(promoInput.code, false);
    }
    if (action === 'activate') {
      return PromoCode.setActive(promoInput.code, true);
    }
    const err = new Error('Unknown promo code action.');
    err.status = 400;
    throw err;
  }

  /**
   * UML: +deleteReview(review_id): void
   */
  deleteReview(reviewId) {
    return Review.deleteById(reviewId);
  }

  /**
   * UML: +viewSalesSummary(): void (returns KPIs & low-stock alerts for Admin Overview)
   */
  viewSalesSummary() {
    const db = getDb();
    const totals = db
      .prepare(
        `SELECT
          COUNT(*) AS total_orders,
          COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 0) AS total_revenue
         FROM orders`
      )
      .get();

    const lowStockPerfumes = Perfume.findLowStock(5);

    return {
      total_revenue: roundMoney(totals ? totals.total_revenue : 0),
      total_orders: totals ? Number(totals.total_orders) : 0,
      low_stock_count: lowStockPerfumes.length,
      low_stock_perfumes: lowStockPerfumes.map((p) => p.toJSON())
    };
  }

  static fromRow(row) {
    return new StoreAdmin(row);
  }
}

module.exports = StoreAdmin;
