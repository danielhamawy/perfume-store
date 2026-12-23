const { roundMoney } = require('../config/database');
const Perfume = require('./Perfume');

/**
 * UML Class: ShoppingCart
 * Owned by Customer (Composition 1 : 1) and holds Perfume objects (Aggregation 1 : 0..*).
 */
class ShoppingCart {
  #items; // Array of { perfume: Perfume, quantity: number }

  constructor(sessionItems = []) {
    this.#items = [];
    if (Array.isArray(sessionItems) && sessionItems.length > 0) {
      this.hydrateFromSession(sessionItems);
    }
  }

  get items() {
    return this.#items.map((entry) => ({
      perfume: entry.perfume,
      quantity: entry.quantity
    }));
  }

  /**
   * Hydrates live Perfume instances from DB for stored [{ perfume_id, quantity }] pairs.
   */
  hydrateFromSession(sessionItems = []) {
    this.#items = [];
    if (!Array.isArray(sessionItems) || sessionItems.length === 0) return;

    const ids = sessionItems.map((i) => Number(i.perfume_id)).filter((id) => id > 0);
    const perfumes = Perfume.findByIds(ids);
    const byId = new Map(perfumes.map((p) => [p.perfume_id, p]));

    for (const raw of sessionItems) {
      const perfume = byId.get(Number(raw.perfume_id));
      const qty = Number(raw.quantity);
      if (perfume && perfume.isAvailable() && Number.isInteger(qty) && qty >= 1) {
        const clampedQty = Math.min(qty, perfume.stock_qty);
        this.#items.push({ perfume, quantity: clampedQty });
      }
    }
  }

  /**
   * UML: +addItem(p: Perfume, qty): bool
   * Validates availability and stock_qty (REQ-CRT-1, REQ-CRT-2).
   */
  addItem(perfume, qty = 1) {
    const addQty = Number(qty);
    if (!perfume || !perfume.isAvailable() || !Number.isInteger(addQty) || addQty < 1) {
      return false;
    }

    const existing = this.#items.find((entry) => entry.perfume.perfume_id === perfume.perfume_id);
    const nextQty = existing ? existing.quantity + addQty : addQty;

    if (nextQty > perfume.stock_qty) {
      return false;
    }

    if (existing) {
      existing.quantity = nextQty;
      existing.perfume = perfume;
    } else {
      this.#items.push({ perfume, quantity: addQty });
    }
    return true;
  }

  /**
   * UML: +updateQuantity(p: Perfume, qty): bool
   */
  updateQuantity(perfume, qty) {
    const nextQty = Number(qty);
    if (!perfume || !Number.isInteger(nextQty)) {
      return false;
    }
    if (nextQty <= 0) {
      this.removeItem(perfume);
      return true;
    }
    if (!perfume.isAvailable() || nextQty > perfume.stock_qty) {
      return false;
    }

    const existing = this.#items.find((entry) => entry.perfume.perfume_id === perfume.perfume_id);
    if (existing) {
      existing.quantity = nextQty;
      existing.perfume = perfume;
    } else {
      this.#items.push({ perfume, quantity: nextQty });
    }
    return true;
  }

  /**
   * UML: +removeItem(p: Perfume): void
   */
  removeItem(perfume) {
    if (!perfume) return;
    const id = typeof perfume === 'number' ? perfume : perfume.perfume_id;
    this.#items = this.#items.filter((entry) => entry.perfume.perfume_id !== Number(id));
  }

  /**
   * UML: +calculateSubtotal(): decimal
   */
  calculateSubtotal() {
    const total = this.#items.reduce(
      (sum, entry) => sum + entry.perfume.price * entry.quantity,
      0
    );
    return roundMoney(total);
  }

  /**
   * UML: +clear(): void
   */
  clear() {
    this.#items = [];
  }

  getItemCount() {
    return this.#items.reduce((sum, entry) => sum + entry.quantity, 0);
  }

  toSession() {
    return this.#items.map((entry) => ({
      perfume_id: entry.perfume.perfume_id,
      quantity: entry.quantity
    }));
  }

  toJSON() {
    const subtotal = this.calculateSubtotal();
    const shipping_fee = this.#items.length === 0 ? 0 : subtotal >= 100 ? 0 : 5;
    return {
      items: this.#items.map((entry) => ({
        perfume_id: entry.perfume.perfume_id,
        name: entry.perfume.name,
        brand: entry.perfume.brand,
        concentration: entry.perfume.concentration,
        image_url: entry.perfume.image_url,
        unit_price: entry.perfume.price,
        stock_qty: entry.perfume.stock_qty,
        quantity: entry.quantity,
        line_total: roundMoney(entry.perfume.price * entry.quantity)
      })),
      item_count: this.getItemCount(),
      subtotal,
      shipping_fee,
      free_shipping_threshold: 100
    };
  }
}

module.exports = ShoppingCart;
