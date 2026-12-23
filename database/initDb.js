const { getDb, closeDb } = require('../config/database');

/**
 * Initializes the 7 approved database tables (6 core ERD entities + promo_codes).
 */
function initDatabase(db = getDb()) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('CUSTOMER', 'ADMIN')) DEFAULT 'CUSTOMER',
      address TEXT NOT NULL DEFAULT '',
      wishlist_ids TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      category_id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS perfumes (
      perfume_id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      concentration TEXT NOT NULL CHECK (concentration IN ('Parfum', 'EDP', 'EDT', 'EDC')),
      scent_notes TEXT NOT NULL,
      price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
      stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
      image_url TEXT NOT NULL DEFAULT '',
      allergens TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS promo_codes (
      code TEXT PRIMARY KEY,
      discount_percent DECIMAL(5, 2) NOT NULL CHECK (discount_percent > 0 AND discount_percent <= 100),
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      order_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      order_date TEXT NOT NULL DEFAULT (datetime('now')),
      status TEXT NOT NULL CHECK (status IN ('Pending', 'Shipped', 'Delivered', 'Cancelled')) DEFAULT 'Pending',
      payment_type TEXT NOT NULL CHECK (payment_type IN ('COD', 'CARD')),
      shipping_address TEXT NOT NULL,
      gift_wrap INTEGER NOT NULL DEFAULT 0,
      gift_note TEXT NOT NULL DEFAULT '',
      promo_code TEXT NULL,
      discount_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
      shipping_fee DECIMAL(10, 2) NOT NULL DEFAULT 5.00,
      total_amount DECIMAL(10, 2) NOT NULL CHECK (total_amount >= 0),
      FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
      FOREIGN KEY (promo_code) REFERENCES promo_codes(code)
        ON UPDATE CASCADE
        ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      order_id INTEGER NOT NULL,
      line_no INTEGER NOT NULL,
      perfume_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity >= 1),
      unit_price DECIMAL(10, 2) NOT NULL CHECK (unit_price >= 0),
      PRIMARY KEY (order_id, line_no),
      FOREIGN KEY (order_id) REFERENCES orders(order_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
      FOREIGN KEY (perfume_id) REFERENCES perfumes(perfume_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS reviews (
      review_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      perfume_id INTEGER NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, perfume_id),
      FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
      FOREIGN KEY (perfume_id) REFERENCES perfumes(perfume_id)
        ON UPDATE CASCADE
        ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_perfumes_category ON perfumes(category_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_reviews_perfume ON reviews(perfume_id);
  `);
}

if (require.main === module) {
  try {
    initDatabase();
    console.log('Database schema initialized successfully.');
  } finally {
    closeDb();
  }
}

module.exports = { initDatabase };
