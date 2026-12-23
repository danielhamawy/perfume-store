const { roundMoney } = require('../config/database');

/**
 * UML Class: OrderItem
 * Weak entity identified by (order_id, line_no); references one Perfume.
 */
class OrderItem {
  #order_id;
  #line_no;
  #perfume_id;
  #quantity;
  #unit_price;
  #perfume_name;
  #perfume_brand;
  #concentration;
  #image_url;

  constructor({
    order_id = null,
    line_no,
    perfume_id,
    quantity,
    unit_price,
    perfume_name = '',
    perfume_brand = '',
    concentration = '',
    image_url = ''
  }) {
    this.#order_id = order_id;
    this.#line_no = Number(line_no);
    this.#perfume_id = Number(perfume_id);
    this.#quantity = Number(quantity);
    this.#unit_price = roundMoney(unit_price);
    this.#perfume_name = perfume_name;
    this.#perfume_brand = perfume_brand;
    this.#concentration = concentration;
    this.#image_url = image_url;
  }

  get order_id() {
    return this.#order_id;
  }

  get line_no() {
    return this.#line_no;
  }

  get perfume_id() {
    return this.#perfume_id;
  }

  get quantity() {
    return this.#quantity;
  }

  get unit_price() {
    return this.#unit_price;
  }

  /**
   * UML: +getLineTotal(): decimal
   */
  getLineTotal() {
    return roundMoney(this.#quantity * this.#unit_price);
  }

  toJSON() {
    return {
      order_id: this.#order_id,
      line_no: this.#line_no,
      perfume_id: this.#perfume_id,
      perfume_name: this.#perfume_name,
      perfume_brand: this.#perfume_brand,
      concentration: this.#concentration,
      image_url: this.#image_url,
      quantity: this.#quantity,
      unit_price: this.#unit_price,
      line_total: this.getLineTotal()
    };
  }
}

module.exports = OrderItem;
