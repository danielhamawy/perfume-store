const { getDb, runTransaction, roundMoney } = require('../config/database');
const OrderItem = require('./OrderItem');
const PromoCode = require('./PromoCode');
const Perfume = require('./Perfume');
const Review = require('./Review');

const VALID_STATUSES = ['Pending', 'Shipped', 'Delivered', 'Cancelled'];
const VALID_PAYMENT_TYPES = ['COD', 'CARD'];

/**
 * UML Class: Order
 * Contains OrderItems (Composition 1 : 1..*) and optionally applies PromoCode (0..* : 0..1).
 * Handles atomic checkout and cancellation stock restoration.
 */
class Order {
  #order_id;
  #user_id;
  #customer_name;
  #customer_email;
  #order_date;
  #status;
  #payment_type;
  #shipping_address;
  #gift_wrap;
  #gift_note;
  #promo_code;
  #discount_amount;
  #shipping_fee;
  #items;
  #promo;

  constructor({
    order_id = null,
    user_id,
    customer_name = '',
    customer_email = '',
    order_date = null,
    status = 'Pending',
    payment_type = 'COD',
    shipping_address = '',
    gift_wrap = false,
    gift_note = '',
    promo_code = null,
    discount_amount = 0,
    shipping_fee = 5,
    items = [],
    promo = null
  }) {
    this.#order_id = order_id;
    this.#user_id = Number(user_id);
    this.#customer_name = customer_name;
    this.#customer_email = customer_email;
    this.#order_date = order_date;
    this.#status = status;
    this.#payment_type = payment_type;
    this.#shipping_address = String(shipping_address || '').trim();
    this.#gift_wrap = Boolean(gift_wrap);
    this.#gift_note = String(gift_note || '');
    this.#promo_code = promo_code || null;
    this.#discount_amount = roundMoney(discount_amount || 0);
    this.#shipping_fee = roundMoney(shipping_fee !== undefined ? shipping_fee : 5);
    this.#items = items.map((item) => (item instanceof OrderItem ? item : new OrderItem(item)));
    this.#promo = promo instanceof PromoCode ? promo : null;
  }

  get order_id() {
    return this.#order_id;
  }

  get user_id() {
    return this.#user_id;
  }

  get status() {
    return this.#status;
  }

  get items() {
    return [...this.#items];
  }

  getSubtotal() {
    const sum = this.#items.reduce((acc, item) => acc + item.getLineTotal(), 0);
    return roundMoney(sum);
  }

  /**
   * UML: +calculateTotal(): decimal (derived /total_amount)
   * Flat-rate shipping: $5.00 standard, $0.00 for subtotals >= $100.00 (REQ-CHK-2).
   * Gift wrapping: complimentary $0.00 (ISS-2 assumption).
   */
  calculateTotal() {
    const subtotal = this.getSubtotal();
    this.#shipping_fee = this.#items.length === 0 ? 0 : subtotal >= 100 ? 0 : 5;
    if (this.#promo && this.#promo.isValid()) {
      this.#discount_amount = this.#promo.calculateDiscount(subtotal);
    }
    return Math.max(0, roundMoney(subtotal - this.#discount_amount + this.#shipping_fee));
  }

  /**
   * UML: +applyPromoCode(code): bool
   */
  applyPromoCode(promoCodeObj) {
    if (!promoCodeObj || !(promoCodeObj instanceof PromoCode) || !promoCodeObj.isValid()) {
      return false;
    }
    this.#promo = promoCodeObj;
    this.#promo_code = promoCodeObj.code;
    this.#discount_amount = promoCodeObj.calculateDiscount(this.getSubtotal());
    return true;
  }

  /**
   * UML: +validatePayment(): bool
   * Validates Cash on Delivery or Simulated Card Payment without persisting card details (REQ-CHK-4).
   */
  validatePayment(paymentDetails = {}) {
    if (!VALID_PAYMENT_TYPES.includes(this.#payment_type)) {
      return false;
    }
    if (this.#payment_type === 'COD') {
      return true;
    }

    const rawCard = String(paymentDetails.cardNumber || '').replace(/[\s-]/g, '');
    const expiry = String(paymentDetails.cardExpiry || '').trim();
    const cvv = String(paymentDetails.cardCvv || '').trim();

    if (!/^\d{16}$/.test(rawCard)) {
      return false;
    }
    if (!/^\d{3}$/.test(cvv)) {
      return false;
    }

    const expMatch = expiry.match(/^(0[1-9]|1[0-2])\/(\d{2}|\d{4})$/);
    if (!expMatch) {
      return false;
    }

    const month = Number(expMatch[1]);
    let year = Number(expMatch[2]);
    if (expMatch[2].length === 2) {
      year += 2000;
    }

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (year < currentYear || (year === currentYear && month < currentMonth)) {
      return false;
    }

    return true;
  }

  /**
   * UML: +updateStatus(status): void
   */
  updateStatus(status) {
    if (!VALID_STATUSES.includes(status)) {
      const err = new Error('Invalid order status.');
      err.status = 400;
      throw err;
    }
    this.#status = status;
  }

  toJSON() {
    const subtotal = this.getSubtotal();
    const total_amount = Math.max(
      0,
      roundMoney(subtotal - this.#discount_amount + this.#shipping_fee)
    );
    return {
      order_id: this.#order_id,
      user_id: this.#user_id,
      customer_name: this.#customer_name,
      customer_email: this.#customer_email,
      order_date: this.#order_date,
      status: this.#status,
      payment_type: this.#payment_type,
      shipping_address: this.#shipping_address,
      gift_wrap: this.#gift_wrap,
      gift_wrap_fee: 0,
      gift_note: this.#gift_note,
      promo_code: this.#promo_code,
      discount_amount: this.#discount_amount,
      shipping_fee: this.#shipping_fee,
      subtotal,
      total_amount,
      items: this.#items.map((item) => item.toJSON())
    };
  }

  /**
   * Executes atomic checkout inside a single SQLite transaction (REQ-CHK-5, SAFE-2):
   * validates cart, stock, promo, payment, inserts ORDER + ORDER_ITEMs, deducts stock, clears cart.
   */
  static createOrderTransaction(customer, payload) {
    const shippingAddress = String(payload.shipping_address || customer.address || '').trim();
    if (!shippingAddress) {
      const err = new Error('Shipping address is required.');
      err.status = 400;
      throw err;
    }

    const cartEntries = customer.cart.items;
    if (!cartEntries.length) {
      const err = new Error('Your shopping cart is empty.');
      err.status = 400;
      throw err;
    }

    const giftWrap = Boolean(payload.gift_wrap);
    const rawGiftNote = giftWrap ? String(payload.gift_note || '').trim() : '';
    if (rawGiftNote.length > 200) {
      const err = new Error('Gift note must be 200 characters or fewer.');
      err.status = 400;
      throw err;
    }
    const sanitizedGiftNote = Review.escapeText(rawGiftNote);

    const paymentType = String(payload.payment_type || '').toUpperCase();
    const draftOrder = new Order({
      user_id: customer.user_id,
      payment_type: paymentType,
      shipping_address: shippingAddress,
      gift_wrap: giftWrap,
      gift_note: sanitizedGiftNote
    });

    if (!draftOrder.validatePayment(payload)) {
      const err = new Error(
        paymentType === 'CARD'
          ? 'Invalid card details. Provide a 16-digit card number, future MM/YY expiry, and 3-digit CVV.'
          : 'Invalid payment method. Choose COD or CARD.'
      );
      err.status = 400;
      throw err;
    }

    const createdOrderId = runTransaction((db) => {
      const lockedPerfumes = [];
      const orderItems = [];

      cartEntries.forEach((entry, index) => {
        const freshPerfume = Perfume.findById(entry.perfume.perfume_id, { includeInactive: false });
        if (!freshPerfume || !freshPerfume.isAvailable() || freshPerfume.stock_qty < entry.quantity) {
          const available = freshPerfume ? freshPerfume.stock_qty : 0;
          const err = new Error(
            `Insufficient stock for "${entry.perfume.name}" (available: ${available}, requested: ${entry.quantity}).`
          );
          err.status = 400;
          throw err;
        }
        lockedPerfumes.push({ perfume: freshPerfume, quantity: entry.quantity });
        orderItems.push(
          new OrderItem({
            line_no: index + 1,
            perfume_id: freshPerfume.perfume_id,
            quantity: entry.quantity,
            unit_price: freshPerfume.price,
            perfume_name: freshPerfume.name,
            perfume_brand: freshPerfume.brand,
            concentration: freshPerfume.concentration,
            image_url: freshPerfume.image_url
          })
        );
      });

      const order = new Order({
        user_id: customer.user_id,
        status: 'Pending',
        payment_type: paymentType,
        shipping_address: shippingAddress,
        gift_wrap: giftWrap,
        gift_note: sanitizedGiftNote,
        items: orderItems
      });

      const promoInput = String(payload.promo_code || '').trim().toUpperCase();
      if (promoInput) {
        const promo = PromoCode.findByCode(promoInput);
        if (!order.applyPromoCode(promo)) {
          const err = new Error(`Promo code "${promoInput}" is invalid or inactive.`);
          err.status = 400;
          throw err;
        }
      }

      const totalAmount = order.calculateTotal();
      const orderJson = order.toJSON();

      const info = db
        .prepare(
          `INSERT INTO orders
            (user_id, status, payment_type, shipping_address, gift_wrap, gift_note,
             promo_code, discount_amount, shipping_fee, total_amount)
           VALUES (?, 'Pending', ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          customer.user_id,
          paymentType,
          shippingAddress,
          giftWrap ? 1 : 0,
          sanitizedGiftNote,
          orderJson.promo_code,
          orderJson.discount_amount,
          orderJson.shipping_fee,
          totalAmount
        );

      const newOrderId = Number(info.lastInsertRowid);
      const insertItemStmt = db.prepare(
        `INSERT INTO order_items (order_id, line_no, perfume_id, quantity, unit_price)
         VALUES (?, ?, ?, ?, ?)`
      );

      orderItems.forEach((item, idx) => {
        insertItemStmt.run(
          newOrderId,
          item.line_no,
          item.perfume_id,
          item.quantity,
          item.unit_price
        );

        const deducted = lockedPerfumes[idx].perfume.deductStock(item.quantity);
        if (!deducted) {
          const err = new Error(`Concurrent stock change detected for "${lockedPerfumes[idx].perfume.name}".`);
          err.status = 409;
          throw err;
        }
      });

      return newOrderId;
    });

    customer.cart.clear();
    return Order.findById(createdOrderId);
  }

  /**
   * Cancels a Pending order for its owner and restores stock_qty atomically (REQ-ORD-2).
   */
  static cancelOrderTransaction(orderId, customerId) {
    return runTransaction((db) => {
      const order = Order.findById(orderId);
      if (!order || order.user_id !== Number(customerId)) {
        const err = new Error('Order not found.');
        err.status = 404;
        throw err;
      }
      if (order.status !== 'Pending') {
        const err = new Error('Only Pending orders can be cancelled.');
        err.status = 400;
        throw err;
      }

      order.updateStatus('Cancelled');
      db.prepare("UPDATE orders SET status = 'Cancelled' WHERE order_id = ?").run(order.order_id);

      for (const item of order.items) {
        const perfume = Perfume.findById(item.perfume_id, { includeInactive: true });
        if (perfume) {
          perfume.restoreStock(item.quantity);
        }
      }

      return Order.findById(order.order_id);
    });
  }

  /**
   * Admin status update with automatic stock restoration if cancelled (REQ-ADM-4).
   */
  static adminUpdateStatusTransaction(orderId, newStatus) {
    if (!VALID_STATUSES.includes(newStatus)) {
      const err = new Error('Invalid order status.');
      err.status = 400;
      throw err;
    }

    return runTransaction((db) => {
      const order = Order.findById(orderId);
      if (!order) {
        const err = new Error('Order not found.');
        err.status = 404;
        throw err;
      }
      if (order.status === 'Cancelled' && newStatus !== 'Cancelled') {
        const err = new Error('Cancelled orders cannot be reopened.');
        err.status = 400;
        throw err;
      }

      const previousStatus = order.status;
      order.updateStatus(newStatus);
      db.prepare('UPDATE orders SET status = ? WHERE order_id = ?').run(newStatus, order.order_id);

      if (previousStatus !== 'Cancelled' && newStatus === 'Cancelled') {
        for (const item of order.items) {
          const perfume = Perfume.findById(item.perfume_id, { includeInactive: true });
          if (perfume) {
            perfume.restoreStock(item.quantity);
          }
        }
      }

      return Order.findById(order.order_id);
    });
  }

  static _hydrateOrders(orderRows) {
    if (!orderRows.length) return [];
    const db = getDb();
    const orderIds = orderRows.map((o) => o.order_id);
    const placeholders = orderIds.map(() => '?').join(', ');

    const itemRows = db
      .prepare(
        `SELECT oi.order_id, oi.line_no, oi.perfume_id, oi.quantity, oi.unit_price,
                p.name AS perfume_name, p.brand AS perfume_brand,
                p.concentration, p.image_url
         FROM order_items oi
         JOIN perfumes p ON p.perfume_id = oi.perfume_id
         WHERE oi.order_id IN (${placeholders})
         ORDER BY oi.order_id ASC, oi.line_no ASC`
      )
      .all(...orderIds);

    const itemsByOrder = new Map();
    for (const row of itemRows) {
      const list = itemsByOrder.get(row.order_id) || [];
      list.push(new OrderItem({ ...row }));
      itemsByOrder.set(row.order_id, list);
    }

    return orderRows.map(
      (row) =>
        new Order({
          ...row,
          items: itemsByOrder.get(row.order_id) || []
        })
    );
  }

  static findById(orderId) {
    const db = getDb();
    const row = db
      .prepare(
        `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
         FROM orders o
         JOIN users u ON u.user_id = o.user_id
         WHERE o.order_id = ?`
      )
      .get(Number(orderId));
    if (!row) return null;
    return Order._hydrateOrders([{ ...row }])[0];
  }

  static findByUserId(userId) {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
         FROM orders o
         JOIN users u ON u.user_id = o.user_id
         WHERE o.user_id = ?
         ORDER BY o.order_date DESC, o.order_id DESC`
      )
      .all(Number(userId))
      .map((r) => ({ ...r }));
    return Order._hydrateOrders(rows);
  }

  static findAll() {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
         FROM orders o
         JOIN users u ON u.user_id = o.user_id
         ORDER BY o.order_date DESC, o.order_id DESC`
      )
      .all()
      .map((r) => ({ ...r }));
    return Order._hydrateOrders(rows);
  }
}

Order.VALID_STATUSES = VALID_STATUSES;
Order.VALID_PAYMENT_TYPES = VALID_PAYMENT_TYPES;

module.exports = Order;
