const fs = require('fs');
const path = require('path');
const { getDb, roundMoney } = require('../config/database');

const VALID_CONCENTRATIONS = ['Parfum', 'EDP', 'EDT', 'EDC'];

function parseScentNotes(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return {
      top: Array.isArray(raw.top) ? raw.top.map((s) => String(s).trim()).filter(Boolean) : [],
      heart: Array.isArray(raw.heart) ? raw.heart.map((s) => String(s).trim()).filter(Boolean) : [],
      base: Array.isArray(raw.base) ? raw.base.map((s) => String(s).trim()).filter(Boolean) : []
    };
  }
  try {
    const parsed = JSON.parse(String(raw || '{}'));
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return {
        top: Array.isArray(parsed.top) ? parsed.top.map((s) => String(s).trim()).filter(Boolean) : [],
        heart: Array.isArray(parsed.heart) ? parsed.heart.map((s) => String(s).trim()).filter(Boolean) : [],
        base: Array.isArray(parsed.base) ? parsed.base.map((s) => String(s).trim()).filter(Boolean) : []
      };
    }
  } catch (_) {
    // Fallback if plain comma-separated text was stored
  }
  const flat = String(raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return { top: flat, heart: [], base: [] };
}

/**
 * UML Class: Perfume
 * Represents a fragrance product with Top/Heart/Base scent pyramid,
 * inventory checks, atomic stock updates, and average rating calculation.
 */
class Perfume {
  #perfume_id;
  #category_id;
  #category_name;
  #name;
  #brand;
  #concentration;
  #scent_notes;
  #price;
  #stock_qty;
  #image_url;
  #allergens;
  #is_active;

  constructor({
    perfume_id = null,
    category_id,
    category_name = '',
    name,
    brand,
    concentration,
    scent_notes,
    price,
    stock_qty = 0,
    image_url = '',
    allergens = '',
    is_active = 1,
    avg_rating = null,
    review_count = null
  }) {
    this.#perfume_id = perfume_id;
    this.#category_id = Number(category_id);
    this.#category_name = category_name;
    this.#name = name;
    this.#brand = brand;
    this.#concentration = concentration;
    this.#scent_notes = parseScentNotes(scent_notes);
    this.#price = roundMoney(price);
    this.#stock_qty = Number(stock_qty);
    this.#image_url = image_url || '';
    this.#allergens = allergens || '';
    this.#is_active = Boolean(is_active);
    this._cachedAvgRating = avg_rating !== null && avg_rating !== undefined ? Number(avg_rating) : null;
    this._cachedReviewCount = review_count !== null && review_count !== undefined ? Number(review_count) : null;
  }

  get perfume_id() {
    return this.#perfume_id;
  }

  get category_id() {
    return this.#category_id;
  }

  get category_name() {
    return this.#category_name;
  }

  get name() {
    return this.#name;
  }

  get brand() {
    return this.#brand;
  }

  get concentration() {
    return this.#concentration;
  }

  /**
   * Returns flat string[] of all notes (matches UML scent_notes: string[]).
   */
  get scent_notes() {
    return [
      ...this.#scent_notes.top,
      ...this.#scent_notes.heart,
      ...this.#scent_notes.base
    ];
  }

  /**
   * Returns structured Top / Heart / Base notes for the visual Olfactory Scent Pyramid.
   */
  get scent_pyramid() {
    return {
      top: [...this.#scent_notes.top],
      heart: [...this.#scent_notes.heart],
      base: [...this.#scent_notes.base]
    };
  }

  get price() {
    return this.#price;
  }

  get stock_qty() {
    return this.#stock_qty;
  }

  get image_url() {
    return this.#image_url;
  }

  get allergens() {
    return this.#allergens;
  }

  get is_active() {
    return this.#is_active;
  }

  /**
   * UML: +isAvailable(): bool
   */
  isAvailable() {
    return this.#is_active && this.#stock_qty > 0;
  }

  /**
   * UML: +isLowStock(): bool (REQ-ADM-3: stock_qty <= 5)
   */
  isLowStock() {
    return this.#stock_qty <= 5;
  }

  /**
   * UML: +deductStock(qty): bool
   * Performs a guarded parameterized update preventing negative inventory.
   */
  deductStock(qty) {
    const quantity = Number(qty);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return false;
    }
    const db = getDb();
    const result = db
      .prepare(
        `UPDATE perfumes
         SET stock_qty = stock_qty - ?
         WHERE perfume_id = ? AND is_active = 1 AND stock_qty >= ?`
      )
      .run(quantity, this.#perfume_id, quantity);

    if (result.changes !== 1) {
      return false;
    }
    this.#stock_qty -= quantity;
    return true;
  }

  /**
   * UML: +restoreStock(qty): void
   * Restores stock when a Pending order is cancelled (REQ-ORD-2).
   */
  restoreStock(qty) {
    const quantity = Number(qty);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return;
    }
    const db = getDb();
    db.prepare('UPDATE perfumes SET stock_qty = stock_qty + ? WHERE perfume_id = ?').run(
      quantity,
      this.#perfume_id
    );
    this.#stock_qty += quantity;
  }

  /**
   * UML: +calculateAvgRating(): double
   */
  calculateAvgRating() {
    const db = getDb();
    const row = db
      .prepare(
        'SELECT COALESCE(ROUND(AVG(rating), 2), 0) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE perfume_id = ?'
      )
      .get(this.#perfume_id);
    this._cachedAvgRating = row ? Number(row.avg_rating) : 0;
    this._cachedReviewCount = row ? Number(row.review_count) : 0;
    return this._cachedAvgRating;
  }

  toJSON() {
    const avgRating =
      this._cachedAvgRating !== null ? this._cachedAvgRating : this.calculateAvgRating();
    const reviewCount =
      this._cachedReviewCount !== null ? this._cachedReviewCount : 0;

    return {
      perfume_id: this.#perfume_id,
      category_id: this.#category_id,
      category_name: this.#category_name,
      name: this.#name,
      brand: this.#brand,
      concentration: this.#concentration,
      scent_notes: this.scent_notes,
      scent_pyramid: this.scent_pyramid,
      price: this.#price,
      stock_qty: this.#stock_qty,
      image_url: this.#image_url,
      allergens: this.#allergens,
      flammability_notice: 'Flammable — keep away from heat/flame',
      is_active: this.#is_active,
      is_available: this.isAvailable(),
      is_low_stock: this.isLowStock(),
      avg_rating: avgRating,
      review_count: reviewCount
    };
  }

  static findAll({
    keyword = '',
    category = '',
    concentration = '',
    minPrice = null,
    maxPrice = null,
    includeInactive = false
  } = {}) {
    const db = getDb();
    const conditions = [];
    const params = [];

    if (!includeInactive) {
      conditions.push('p.is_active = 1');
      conditions.push('c.is_active = 1');
    }

    const q = String(keyword || '').trim();
    if (q) {
      const like = `%${q}%`;
      conditions.push('(p.name LIKE ? OR p.brand LIKE ? OR p.scent_notes LIKE ?)');
      params.push(like, like, like);
    }

    if (category) {
      if (/^\d+$/.test(String(category))) {
        conditions.push('p.category_id = ?');
        params.push(Number(category));
      } else {
        conditions.push('LOWER(c.category_name) = LOWER(?)');
        params.push(String(category).trim());
      }
    }

    if (concentration) {
      conditions.push('LOWER(p.concentration) = LOWER(?)');
      params.push(String(concentration).trim());
    }

    if (minPrice !== null && minPrice !== '' && !Number.isNaN(Number(minPrice))) {
      conditions.push('p.price >= ?');
      params.push(Number(minPrice));
    }

    if (maxPrice !== null && maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
      conditions.push('p.price <= ?');
      params.push(Number(maxPrice));
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT
        p.perfume_id, p.category_id, c.category_name, p.name, p.brand,
        p.concentration, p.scent_notes, p.price, p.stock_qty, p.image_url,
        p.allergens, p.is_active,
        COALESCE(ROUND(AVG(r.rating), 2), 0) AS avg_rating,
        COUNT(r.review_id) AS review_count
      FROM perfumes p
      JOIN categories c ON c.category_id = p.category_id
      LEFT JOIN reviews r ON r.perfume_id = p.perfume_id
      ${whereClause}
      GROUP BY p.perfume_id
      ORDER BY p.perfume_id ASC
    `;

    return db
      .prepare(sql)
      .all(...params)
      .map((row) => new Perfume({ ...row }));
  }

  static findById(perfumeId, { includeInactive = false } = {}) {
    const db = getDb();
    const activeClause = includeInactive ? '' : 'AND p.is_active = 1 AND c.is_active = 1';
    const row = db
      .prepare(
        `SELECT
          p.perfume_id, p.category_id, c.category_name, p.name, p.brand,
          p.concentration, p.scent_notes, p.price, p.stock_qty, p.image_url,
          p.allergens, p.is_active,
          COALESCE(ROUND(AVG(r.rating), 2), 0) AS avg_rating,
          COUNT(r.review_id) AS review_count
        FROM perfumes p
        JOIN categories c ON c.category_id = p.category_id
        LEFT JOIN reviews r ON r.perfume_id = p.perfume_id
        WHERE p.perfume_id = ? ${activeClause}
        GROUP BY p.perfume_id`
      )
      .get(Number(perfumeId));
    return row ? new Perfume({ ...row }) : null;
  }

  static findByIds(ids = []) {
    const cleanIds = ids.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0);
    if (!cleanIds.length) return [];
    const db = getDb();
    const placeholders = cleanIds.map(() => '?').join(', ');
    const rows = db
      .prepare(
        `SELECT
          p.perfume_id, p.category_id, c.category_name, p.name, p.brand,
          p.concentration, p.scent_notes, p.price, p.stock_qty, p.image_url,
          p.allergens, p.is_active,
          COALESCE(ROUND(AVG(r.rating), 2), 0) AS avg_rating,
          COUNT(r.review_id) AS review_count
        FROM perfumes p
        JOIN categories c ON c.category_id = p.category_id
        LEFT JOIN reviews r ON r.perfume_id = p.perfume_id
        WHERE p.perfume_id IN (${placeholders}) AND p.is_active = 1
        GROUP BY p.perfume_id`
      )
      .all(...cleanIds);
    return rows.map((row) => new Perfume({ ...row }));
  }

  static findLowStock(threshold = 5) {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT
          p.perfume_id, p.category_id, c.category_name, p.name, p.brand,
          p.concentration, p.scent_notes, p.price, p.stock_qty, p.image_url,
          p.allergens, p.is_active,
          COALESCE(ROUND(AVG(r.rating), 2), 0) AS avg_rating,
          COUNT(r.review_id) AS review_count
        FROM perfumes p
        JOIN categories c ON c.category_id = p.category_id
        LEFT JOIN reviews r ON r.perfume_id = p.perfume_id
        WHERE p.is_active = 1 AND p.stock_qty <= ?
        GROUP BY p.perfume_id
        ORDER BY p.stock_qty ASC, p.name ASC`
      )
      .all(Number(threshold));
    return rows.map((row) => new Perfume({ ...row }));
  }

  /**
   * 4-question Scent Finder Quiz matching & scoring (REQ-CAT-4, UC-02):
   * - Filters only active, in-stock perfumes (stock_qty > 0).
   * - Scores Occasion, Scent Family, Desired Intensity, and Budget Range.
   * - Automatically relaxes budget/intensity if fewer than 3 exact matches exist.
   */
  static recommendForQuiz({ occasion = '', scentFamily = '', intensity = '', budget = '' }) {
    const inStock = Perfume.findAll().filter((p) => p.isAvailable());
    if (!inStock.length) {
      return { recommendations: [], relaxed: false };
    }

    const intensityMap = {
      Light: ['EDC', 'EDT'],
      Moderate: ['EDT', 'EDP'],
      Strong: ['EDP', 'Parfum']
    };

    const occasionKeywordMap = {
      Daily: { categories: ['Fresh', 'Floral'], concentrations: ['EDC', 'EDT', 'EDP'], notes: ['bergamot', 'citrus', 'tea', 'neroli', 'fig', 'mint', 'iris'] },
      Office: { categories: ['Fresh', 'Woody'], concentrations: ['EDT', 'EDP'], notes: ['vetiver', 'cedar', 'bergamot', 'iris', 'tea', 'cypress'] },
      Evening: { categories: ['Oriental', 'Woody'], concentrations: ['EDP', 'Parfum'], notes: ['oud', 'amber', 'vanilla', 'incense', 'sandalwood', 'saffron', 'patchouli'] },
      Romantic: { categories: ['Floral', 'Oriental'], concentrations: ['EDP', 'Parfum'], notes: ['rose', 'jasmine', 'vanilla', 'amber', 'sandalwood', 'musk'] }
    };

    function matchesBudget(price, range) {
      if (range === 'under_80') return price < 80;
      if (range === '80_140') return price >= 80 && price <= 140;
      if (range === 'over_140') return price > 140;
      return true;
    }

    function scorePerfume(perfume) {
      let score = 0;
      const reasons = [];

      // 1. Scent Family
      if (scentFamily && perfume.category_name.toLowerCase() === scentFamily.toLowerCase()) {
        score += 40;
        reasons.push(`${perfume.category_name} family match`);
      }

      // 2. Desired Intensity
      const allowedConcs = intensityMap[intensity] || [];
      if (allowedConcs.includes(perfume.concentration)) {
        score += 25;
        reasons.push(`${perfume.concentration} (${intensity.toLowerCase()} intensity)`);
      }

      // 3. Budget Range
      if (matchesBudget(perfume.price, budget)) {
        score += 20;
        reasons.push('Fits your budget');
      }

      // 4. Occasion
      const occRule = occasionKeywordMap[occasion];
      if (occRule) {
        const flatNotes = perfume.scent_notes.join(' ').toLowerCase();
        const catHit = occRule.categories.includes(perfume.category_name);
        const noteHit = occRule.notes.some((kw) => flatNotes.includes(kw));
        if (catHit || noteHit) {
          score += 15;
          reasons.push(`Suited for ${occasion.toLowerCase()} wear`);
        }
      }

      const exactMatch =
        (!scentFamily || perfume.category_name.toLowerCase() === scentFamily.toLowerCase()) &&
        (!allowedConcs.length || allowedConcs.includes(perfume.concentration)) &&
        matchesBudget(perfume.price, budget);

      return { perfume, score, reasons, exactMatch };
    }

    const scored = inStock
      .map(scorePerfume)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return b.perfume.calculateAvgRating() - a.perfume.calculateAvgRating();
      });

    const topThree = scored.slice(0, 3);
    const exactCount = topThree.filter((item) => item.exactMatch).length;

    return {
      recommendations: topThree.map((item) => ({
        ...item.perfume.toJSON(),
        match_score: item.score,
        match_reasons: item.reasons
      })),
      relaxed: exactCount < Math.min(3, inStock.length)
    };
  }

  static create(data) {
    const db = getDb();
    const {
      category_id,
      name,
      brand,
      concentration,
      scent_notes,
      price,
      stock_qty = 0,
      image_url = '',
      allergens = ''
    } = data;

    if (!name || !brand || !VALID_CONCENTRATIONS.includes(concentration)) {
      const err = new Error('Valid name, brand, and concentration (Parfum, EDP, EDT, EDC) are required.');
      err.status = 400;
      throw err;
    }
    const numPrice = Number(price);
    const numStock = Number(stock_qty);
    if (Number.isNaN(numPrice) || numPrice < 0 || !Number.isInteger(numStock) || numStock < 0) {
      const err = new Error('Price must be >= 0 and stock quantity must be an integer >= 0.');
      err.status = 400;
      throw err;
    }

    const cat = db.prepare('SELECT category_id FROM categories WHERE category_id = ?').get(Number(category_id));
    if (!cat) {
      const err = new Error('Selected category does not exist.');
      err.status = 400;
      throw err;
    }

    const structuredNotes = parseScentNotes(scent_notes);
    const info = db
      .prepare(
        `INSERT INTO perfumes
          (category_id, name, brand, concentration, scent_notes, price, stock_qty, image_url, allergens, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(
        Number(category_id),
        String(name).trim(),
        String(brand).trim(),
        concentration,
        JSON.stringify(structuredNotes),
        roundMoney(numPrice),
        numStock,
        image_url,
        String(allergens || '').trim()
      );

    return Perfume.findById(Number(info.lastInsertRowid), { includeInactive: true });
  }

  static update(perfumeId, data) {
    const db = getDb();
    const existing = Perfume.findById(perfumeId, { includeInactive: true });
    if (!existing) {
      const err = new Error('Perfume not found.');
      err.status = 404;
      throw err;
    }

    const category_id = data.category_id !== undefined ? Number(data.category_id) : existing.category_id;
    const name = data.name !== undefined ? String(data.name).trim() : existing.name;
    const brand = data.brand !== undefined ? String(data.brand).trim() : existing.brand;
    const concentration = data.concentration !== undefined ? data.concentration : existing.concentration;
    const price = data.price !== undefined ? Number(data.price) : existing.price;
    const stock_qty = data.stock_qty !== undefined ? Number(data.stock_qty) : existing.stock_qty;
    const allergens = data.allergens !== undefined ? String(data.allergens).trim() : existing.allergens;
    const image_url = data.image_url !== undefined ? data.image_url : existing.image_url;
    const structuredNotes = data.scent_notes !== undefined ? parseScentNotes(data.scent_notes) : existing.scent_pyramid;

    if (!name || !brand || !VALID_CONCENTRATIONS.includes(concentration)) {
      const err = new Error('Valid name, brand, and concentration are required.');
      err.status = 400;
      throw err;
    }
    if (Number.isNaN(price) || price < 0 || !Number.isInteger(stock_qty) || stock_qty < 0) {
      const err = new Error('Price must be >= 0 and stock quantity must be an integer >= 0.');
      err.status = 400;
      throw err;
    }

    const cat = db.prepare('SELECT category_id FROM categories WHERE category_id = ?').get(category_id);
    if (!cat) {
      const err = new Error('Selected category does not exist.');
      err.status = 400;
      throw err;
    }

    db.prepare(
      `UPDATE perfumes
       SET category_id = ?, name = ?, brand = ?, concentration = ?, scent_notes = ?,
           price = ?, stock_qty = ?, image_url = ?, allergens = ?
       WHERE perfume_id = ?`
    ).run(
      category_id,
      name,
      brand,
      concentration,
      JSON.stringify(structuredNotes),
      roundMoney(price),
      stock_qty,
      image_url,
      allergens,
      Number(perfumeId)
    );

    return Perfume.findById(Number(perfumeId), { includeInactive: true });
  }

  static updateStock(perfumeId, stockQty) {
    const db = getDb();
    const qty = Number(stockQty);
    if (!Number.isInteger(qty) || qty < 0) {
      const err = new Error('Stock quantity must be an integer >= 0.');
      err.status = 400;
      throw err;
    }
    const result = db
      .prepare('UPDATE perfumes SET stock_qty = ? WHERE perfume_id = ?')
      .run(qty, Number(perfumeId));
    if (result.changes === 0) {
      const err = new Error('Perfume not found.');
      err.status = 404;
      throw err;
    }
    return Perfume.findById(Number(perfumeId), { includeInactive: true });
  }

  static setActive(perfumeId, isActive) {
    const db = getDb();
    const result = db
      .prepare('UPDATE perfumes SET is_active = ? WHERE perfume_id = ?')
      .run(isActive ? 1 : 0, Number(perfumeId));
    if (result.changes === 0) {
      const err = new Error('Perfume not found.');
      err.status = 404;
      throw err;
    }
    return Perfume.findById(Number(perfumeId), { includeInactive: true });
  }

  static removeImageFile(imageUrl) {
    if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
    const filename = path.basename(imageUrl);
    if (filename.startsWith('seed-')) return;
    const target = path.join(__dirname, '..', 'uploads', filename);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  }
}

Perfume.VALID_CONCENTRATIONS = VALID_CONCENTRATIONS;
Perfume.parseScentNotes = parseScentNotes;

module.exports = Perfume;
