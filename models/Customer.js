const bcrypt = require('bcryptjs');
const { getDb } = require('../config/database');
const User = require('./User');
const ShoppingCart = require('./ShoppingCart');
const Order = require('./Order');
const Review = require('./Review');

function parseWishlist(raw) {
  if (Array.isArray(raw)) {
    return raw.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0);
  }
  try {
    const parsed = JSON.parse(String(raw || '[]'));
    return Array.isArray(parsed)
      ? parsed.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
      : [];
  } catch (_) {
    return [];
  }
}

/**
 * UML Subclass: Customer extends User
 * Owns ShoppingCart (Composition 1 : 1), manages Wishlist, places/cancels Orders, writes Reviews.
 */
class Customer extends User {
  #address;
  #wishlist_ids;

  constructor(props = {}, sessionCartItems = []) {
    super({ ...props, role: 'CUSTOMER' });
    this.#address = String(props.address || '').trim();
    this.#wishlist_ids = parseWishlist(props.wishlist_ids);
    // UML Composition: Customer 1 ◆— 1 ShoppingCart
    this.cart = new ShoppingCart(sessionCartItems);
  }

  get address() {
    return this.#address;
  }

  get wishlist_ids() {
    return [...this.#wishlist_ids];
  }

  /**
   * UML: +register(): bool
   * Validates full_name, unique email, >= 8 char password, hashes with bcrypt (REQ-ACC-1, REQ-ACC-2).
   */
  register(plainPassword) {
    const password = String(plainPassword || '');
    if (!this._full_name) {
      const err = new Error('Full name is required.');
      err.status = 400;
      throw err;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this._email)) {
      const err = new Error('Please enter a valid email address.');
      err.status = 400;
      throw err;
    }
    if (password.length < 8) {
      const err = new Error('Password must be at least 8 characters long.');
      err.status = 400;
      throw err;
    }
    if (User.emailExists(this._email)) {
      const err = new Error('An account with this email already exists.');
      err.status = 409;
      throw err;
    }

    this._password_hash = bcrypt.hashSync(password, 10);
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, role, address, wishlist_ids)
         VALUES (?, ?, ?, 'CUSTOMER', ?, '[]')`
      )
      .run(this._full_name, this._email, this._password_hash, this.#address);

    this._user_id = Number(info.lastInsertRowid);
    return true;
  }

  /**
   * UML: +updateProfile(full_name, address): void (REQ-ACC-3)
   */
  updateProfile(full_name, address) {
    const cleanName = String(full_name || '').trim();
    const cleanAddress = String(address || '').trim();
    if (!cleanName) {
      const err = new Error('Full name cannot be empty.');
      err.status = 400;
      throw err;
    }

    const db = getDb();
    db.prepare('UPDATE users SET full_name = ?, address = ? WHERE user_id = ?').run(
      cleanName,
      cleanAddress,
      this._user_id
    );
    this._full_name = cleanName;
    this.#address = cleanAddress;
  }

  /**
   * UML: +toggleWishlist(p: Perfume): void (REQ-CRT-3)
   */
  toggleWishlist(perfume) {
    if (!perfume || !perfume.perfume_id) {
      const err = new Error('Perfume not found.');
      err.status = 404;
      throw err;
    }
    const pid = Number(perfume.perfume_id);
    const idx = this.#wishlist_ids.indexOf(pid);
    let inWishlist;

    if (idx >= 0) {
      this.#wishlist_ids.splice(idx, 1);
      inWishlist = false;
    } else {
      this.#wishlist_ids.push(pid);
      inWishlist = true;
    }

    const db = getDb();
    db.prepare('UPDATE users SET wishlist_ids = ? WHERE user_id = ?').run(
      JSON.stringify(this.#wishlist_ids),
      this._user_id
    );

    return { inWishlist, wishlist_ids: this.wishlist_ids };
  }

  /**
   * UML: +placeOrder(): Order
   */
  placeOrder(orderPayload) {
    return Order.createOrderTransaction(this, orderPayload);
  }

  /**
   * UML: +cancelOrder(order_id): bool
   */
  cancelOrder(orderId) {
    Order.cancelOrderTransaction(orderId, this._user_id);
    return true;
  }

  /**
   * UML: +writeReview(p: Perfume, rating, comment): Review
   */
  writeReview(perfume, rating, comment) {
    if (!perfume || !perfume.perfume_id) {
      const err = new Error('Perfume not found.');
      err.status = 404;
      throw err;
    }
    return Review.create({
      user_id: this._user_id,
      perfume_id: perfume.perfume_id,
      rating,
      comment
    });
  }

  toJSON() {
    return {
      ...super.toJSON(),
      address: this.#address,
      wishlist_ids: this.wishlist_ids
    };
  }

  static fromRow(row, sessionCartItems = []) {
    return new Customer(row, sessionCartItems);
  }
}

module.exports = Customer;
