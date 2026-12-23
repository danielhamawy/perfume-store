const { getDb, roundMoney } = require('../config/database');

/**
 * UML Class: PromoCode
 * Validates discount codes and computes percentage discounts.
 */
class PromoCode {
  #code;
  #discount_percent;
  #is_active;

  constructor({ code, discount_percent, is_active = 1 }) {
    this.#code = String(code || '').trim().toUpperCase();
    this.#discount_percent = Number(discount_percent);
    this.#is_active = Boolean(is_active);
  }

  get code() {
    return this.#code;
  }

  get discount_percent() {
    return this.#discount_percent;
  }

  get is_active() {
    return this.#is_active;
  }

  /**
   * UML: +isValid(): bool
   */
  isValid() {
    return Boolean(this.#code && this.#is_active && this.#discount_percent > 0 && this.#discount_percent <= 100);
  }

  /**
   * UML: +calculateDiscount(subtotal): decimal
   */
  calculateDiscount(subtotal) {
    if (!this.isValid()) return 0;
    const sub = Number(subtotal);
    if (Number.isNaN(sub) || sub <= 0) return 0;
    return roundMoney(sub * (this.#discount_percent / 100));
  }

  toJSON() {
    return {
      code: this.#code,
      discount_percent: this.#discount_percent,
      is_active: this.#is_active
    };
  }

  static findByCode(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) return null;
    const db = getDb();
    const row = db
      .prepare('SELECT code, discount_percent, is_active FROM promo_codes WHERE UPPER(code) = ?')
      .get(clean);
    return row ? new PromoCode({ ...row }) : null;
  }

  static findAll() {
    const db = getDb();
    return db
      .prepare('SELECT code, discount_percent, is_active FROM promo_codes ORDER BY code ASC')
      .all()
      .map((row) => new PromoCode({ ...row }));
  }

  static create({ code, discount_percent }) {
    const db = getDb();
    const cleanCode = String(code || '').trim().toUpperCase();
    const pct = Number(discount_percent);

    if (!/^[A-Z0-9_-]{3,24}$/.test(cleanCode)) {
      const err = new Error('Promo code must be 3–24 alphanumeric characters.');
      err.status = 400;
      throw err;
    }
    if (Number.isNaN(pct) || pct <= 0 || pct > 100) {
      const err = new Error('Discount percent must be between 1 and 100.');
      err.status = 400;
      throw err;
    }

    const existing = PromoCode.findByCode(cleanCode);
    if (existing) {
      const err = new Error('Promo code already exists.');
      err.status = 409;
      throw err;
    }

    db.prepare('INSERT INTO promo_codes (code, discount_percent, is_active) VALUES (?, ?, 1)')
      .run(cleanCode, roundMoney(pct));

    return PromoCode.findByCode(cleanCode);
  }

  static setActive(code, isActive) {
    const db = getDb();
    const cleanCode = String(code || '').trim().toUpperCase();
    const result = db
      .prepare('UPDATE promo_codes SET is_active = ? WHERE UPPER(code) = ?')
      .run(isActive ? 1 : 0, cleanCode);
    if (result.changes === 0) {
      const err = new Error('Promo code not found.');
      err.status = 404;
      throw err;
    }
    return PromoCode.findByCode(cleanCode);
  }
}

module.exports = PromoCode;
