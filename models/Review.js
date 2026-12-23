const { getDb } = require('../config/database');

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * UML Class: Review
 * Verified purchase 1-5 star rating and XSS-sanitized comment.
 */
class Review {
  #review_id;
  #user_id;
  #perfume_id;
  #rating;
  #comment;
  #created_at;
  #customer_name;
  #perfume_name;

  constructor({
    review_id = null,
    user_id,
    perfume_id,
    rating,
    comment = '',
    created_at = null,
    customer_name = '',
    perfume_name = ''
  }) {
    this.#review_id = review_id;
    this.#user_id = Number(user_id);
    this.#perfume_id = Number(perfume_id);
    this.#rating = Number(rating);
    this.#comment = String(comment || '').trim();
    this.#created_at = created_at;
    this.#customer_name = customer_name;
    this.#perfume_name = perfume_name;
  }

  get review_id() {
    return this.#review_id;
  }

  get user_id() {
    return this.#user_id;
  }

  get perfume_id() {
    return this.#perfume_id;
  }

  get rating() {
    return this.#rating;
  }

  get comment() {
    return this.#comment;
  }

  get created_at() {
    return this.#created_at;
  }

  /**
   * UML: +sanitizeComment(): string
   * Escapes HTML characters to neutralize XSS payloads (REQ-REV-2, SEC-2).
   */
  sanitizeComment() {
    this.#comment = escapeHtml(this.#comment);
    return this.#comment;
  }

  toJSON() {
    return {
      review_id: this.#review_id,
      user_id: this.#user_id,
      perfume_id: this.#perfume_id,
      customer_name: this.#customer_name,
      perfume_name: this.#perfume_name,
      rating: this.#rating,
      comment: this.#comment,
      created_at: this.#created_at
    };
  }

  static escapeText(str) {
    return escapeHtml(str);
  }

  static findByPerfumeId(perfumeId) {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT r.review_id, r.user_id, r.perfume_id, r.rating, r.comment, r.created_at,
                u.full_name AS customer_name, p.name AS perfume_name
         FROM reviews r
         JOIN users u ON u.user_id = r.user_id
         JOIN perfumes p ON p.perfume_id = r.perfume_id
         WHERE r.perfume_id = ?
         ORDER BY r.created_at DESC, r.review_id DESC`
      )
      .all(Number(perfumeId));
    return rows.map((row) => new Review({ ...row }));
  }

  static findAll() {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT r.review_id, r.user_id, r.perfume_id, r.rating, r.comment, r.created_at,
                u.full_name AS customer_name, p.name AS perfume_name
         FROM reviews r
         JOIN users u ON u.user_id = r.user_id
         JOIN perfumes p ON p.perfume_id = r.perfume_id
         ORDER BY r.created_at DESC, r.review_id DESC`
      )
      .all();
    return rows.map((row) => new Review({ ...row }));
  }

  static hasDeliveredPurchase(userId, perfumeId) {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT 1 AS ok
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.order_id
         WHERE o.user_id = ? AND oi.perfume_id = ? AND o.status = 'Delivered'
         LIMIT 1`
      )
      .get(Number(userId), Number(perfumeId));
    return Boolean(row);
  }

  static existsForUserAndPerfume(userId, perfumeId) {
    const db = getDb();
    const row = db
      .prepare('SELECT review_id FROM reviews WHERE user_id = ? AND perfume_id = ?')
      .get(Number(userId), Number(perfumeId));
    return Boolean(row);
  }

  static create({ user_id, perfume_id, rating, comment = '' }) {
    const numRating = Number(rating);
    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      const err = new Error('Rating must be an integer between 1 and 5.');
      err.status = 400;
      throw err;
    }

    const rawComment = String(comment || '').trim();
    if (rawComment.length > 500) {
      const err = new Error('Review comment must be 500 characters or fewer.');
      err.status = 400;
      throw err;
    }

    if (!Review.hasDeliveredPurchase(user_id, perfume_id)) {
      const err = new Error('Only customers with a Delivered order for this perfume can submit a review.');
      err.status = 403;
      throw err;
    }

    if (Review.existsForUserAndPerfume(user_id, perfume_id)) {
      const err = new Error('You have already reviewed this perfume.');
      err.status = 409;
      throw err;
    }

    const review = new Review({
      user_id,
      perfume_id,
      rating: numRating,
      comment: rawComment
    });
    const sanitized = review.sanitizeComment();

    const db = getDb();
    const info = db
      .prepare('INSERT INTO reviews (user_id, perfume_id, rating, comment) VALUES (?, ?, ?, ?)')
      .run(Number(user_id), Number(perfume_id), numRating, sanitized);

    const row = db
      .prepare(
        `SELECT r.review_id, r.user_id, r.perfume_id, r.rating, r.comment, r.created_at,
                u.full_name AS customer_name, p.name AS perfume_name
         FROM reviews r
         JOIN users u ON u.user_id = r.user_id
         JOIN perfumes p ON p.perfume_id = r.perfume_id
         WHERE r.review_id = ?`
      )
      .get(Number(info.lastInsertRowid));

    return new Review({ ...row });
  }

  static deleteById(reviewId) {
    const db = getDb();
    const result = db.prepare('DELETE FROM reviews WHERE review_id = ?').run(Number(reviewId));
    if (result.changes === 0) {
      const err = new Error('Review not found.');
      err.status = 404;
      throw err;
    }
    return true;
  }
}

module.exports = Review;
