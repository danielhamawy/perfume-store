const bcrypt = require('bcryptjs');
const { getDb } = require('../config/database');

/**
 * UML Base Class: User
 * Holds shared account attributes (#protected via underscore convention) and login/logout.
 * Inherited by Customer and StoreAdmin.
 */
class User {
  constructor({ user_id = null, full_name, email, password_hash = '', role = 'CUSTOMER' }) {
    this._user_id = user_id;
    this._full_name = String(full_name || '').trim();
    this._email = String(email || '').trim().toLowerCase();
    this._password_hash = password_hash;
    this._role = role;
  }

  get user_id() {
    return this._user_id;
  }

  get full_name() {
    return this._full_name;
  }

  get email() {
    return this._email;
  }

  get role() {
    return this._role;
  }

  /**
   * UML: +login(email, password): bool
   */
  login(email, password) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !password || cleanEmail !== this._email) {
      return false;
    }
    return bcrypt.compareSync(String(password), this._password_hash);
  }

  /**
   * UML: +logout(): void
   */
  logout(session) {
    if (session && typeof session.destroy === 'function') {
      return new Promise((resolve, reject) => {
        session.destroy((err) => {
          if (err) return reject(err);
          resolve();
        });
      });
    }
    return Promise.resolve();
  }

  toJSON() {
    return {
      user_id: this._user_id,
      full_name: this._full_name,
      email: this._email,
      role: this._role
    };
  }

  static findRowByEmail(email) {
    const db = getDb();
    const row = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?)')
      .get(String(email || '').trim());
    return row ? { ...row } : null;
  }

  static findRowById(userId) {
    const db = getDb();
    const row = db.prepare('SELECT * FROM users WHERE user_id = ?').get(Number(userId));
    return row ? { ...row } : null;
  }

  static emailExists(email) {
    return Boolean(User.findRowByEmail(email));
  }
}

module.exports = User;
