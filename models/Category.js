const { getDb } = require('../config/database');

/**
 * UML Class: Category
 * Groups Perfume objects (Aggregation 1 : 0..*).
 */
class Category {
  #category_id;
  #category_name;
  #description;
  #is_active;
  #perfumes;

  constructor({ category_id = null, category_name, description = '', is_active = 1 }) {
    this.#category_id = category_id;
    this.#category_name = category_name;
    this.#description = description;
    this.#is_active = Boolean(is_active);
    this.#perfumes = [];
  }

  get category_id() {
    return this.#category_id;
  }

  get category_name() {
    return this.#category_name;
  }

  get description() {
    return this.#description;
  }

  get is_active() {
    return this.#is_active;
  }

  get perfumes() {
    return [...this.#perfumes];
  }

  /**
   * Adds a Perfume object to this category's in-memory aggregation list.
   */
  addPerfume(perfume) {
    if (!perfume) return;
    const exists = this.#perfumes.some((p) => p.perfume_id === perfume.perfume_id);
    if (!exists) {
      this.#perfumes.push(perfume);
    }
  }

  /**
   * Removes a Perfume object from this category's in-memory aggregation list.
   */
  removePerfume(perfume) {
    if (!perfume) return;
    this.#perfumes = this.#perfumes.filter((p) => p.perfume_id !== perfume.perfume_id);
  }

  toJSON() {
    return {
      category_id: this.#category_id,
      category_name: this.#category_name,
      description: this.#description,
      is_active: this.#is_active
    };
  }

  static findAll(includeInactive = false) {
    const db = getDb();
    const sql = includeInactive
      ? 'SELECT category_id, category_name, description, is_active FROM categories ORDER BY category_id ASC'
      : 'SELECT category_id, category_name, description, is_active FROM categories WHERE is_active = 1 ORDER BY category_id ASC';
    return db.prepare(sql).all().map((row) => new Category({ ...row }));
  }

  static findById(categoryId) {
    const db = getDb();
    const row = db
      .prepare('SELECT category_id, category_name, description, is_active FROM categories WHERE category_id = ?')
      .get(categoryId);
    return row ? new Category({ ...row }) : null;
  }

  static create({ category_name, description = '' }) {
    const db = getDb();
    const cleanName = String(category_name || '').trim();
    if (!cleanName) {
      throw new Error('Category name is required.');
    }
    const existing = db
      .prepare('SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?)')
      .get(cleanName);
    if (existing) {
      const err = new Error('Category name already exists.');
      err.status = 409;
      throw err;
    }
    const info = db
      .prepare('INSERT INTO categories (category_name, description, is_active) VALUES (?, ?, 1)')
      .run(cleanName, String(description || '').trim());
    return Category.findById(Number(info.lastInsertRowid));
  }

  static update(categoryId, { category_name, description = '' }) {
    const db = getDb();
    const existing = Category.findById(categoryId);
    if (!existing) {
      const err = new Error('Category not found.');
      err.status = 404;
      throw err;
    }
    const cleanName = String(category_name || '').trim();
    if (!cleanName) {
      const err = new Error('Category name is required.');
      err.status = 400;
      throw err;
    }
    const duplicate = db
      .prepare('SELECT category_id FROM categories WHERE LOWER(category_name) = LOWER(?) AND category_id != ?')
      .get(cleanName, categoryId);
    if (duplicate) {
      const err = new Error('Category name already exists.');
      err.status = 409;
      throw err;
    }
    db.prepare('UPDATE categories SET category_name = ?, description = ? WHERE category_id = ?')
      .run(cleanName, String(description || '').trim(), categoryId);
    return Category.findById(categoryId);
  }

  static setActive(categoryId, isActive) {
    const db = getDb();
    const existing = Category.findById(categoryId);
    if (!existing) {
      const err = new Error('Category not found.');
      err.status = 404;
      throw err;
    }
    db.prepare('UPDATE categories SET is_active = ? WHERE category_id = ?')
      .run(isActive ? 1 : 0, categoryId);
    return Category.findById(categoryId);
  }
}

module.exports = Category;
