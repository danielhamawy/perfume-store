(function () {
  const checkoutView = document.getElementById('checkout-view');
  const receiptView = document.getElementById('receipt-view');
  const summaryEl = document.getElementById('checkout-summary');
  const form = document.getElementById('checkout-form');
  const errorBox = document.getElementById('checkout-error');

  const addressInput = document.getElementById('shipping-address');
  const giftCheckbox = document.getElementById('gift-wrap-checkbox');
  const giftNoteWrap = document.getElementById('gift-note-wrap');
  const giftNoteInput = document.getElementById('gift-note');
  const giftNoteCount = document.getElementById('gift-note-count');

  const promoInput = document.getElementById('promo-code-input');
  const applyPromoBtn = document.getElementById('apply-promo-btn');
  const promoFeedback = document.getElementById('promo-feedback');
  const cardFields = document.getElementById('card-fields');

  let currentCart = null;
  let appliedPromo = null; // { code, discount_percent, discount_amount }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function clearError() {
    errorBox.style.display = 'none';
  }

  function renderSummary() {
    if (!currentCart || !currentCart.items.length) {
      summaryEl.innerHTML = '<p class="muted">Your cart is empty.</p><a class="btn btn-primary" href="/">Return to Catalog</a>';
      return;
    }

    const subtotal = Number(currentCart.subtotal);
    const shipping = subtotal >= 100 ? 0 : 5;
    const discount = appliedPromo ? Number(appliedPromo.discount_amount) : 0;
    const total = Math.max(0, subtotal - discount + shipping);

    summaryEl.innerHTML = `
      <h2 style="margin-top:0;">Cart Summary</h2>
      <div style="display:flex; flex-direction:column; gap:0.65rem; margin-bottom:1rem;">
        ${currentCart.items
          .map(
            (i) => `
            <div style="display:flex; justify-content:space-between; font-size:0.9rem;">
              <span>${escapeHtml(i.name)} &times; ${i.quantity}</span>
              <strong>${formatCurrency(i.line_total)}</strong>
            </div>
          `
          )
          .join('')}
      </div>
      <div style="border-top:1px solid var(--border); padding-top:0.75rem;">
        <div class="summary-row"><span>Subtotal</span><span>${formatCurrency(subtotal)}</span></div>
        ${
          appliedPromo
            ? `<div class="summary-row" style="color:var(--success);"><span>Promo (${escapeHtml(appliedPromo.code)} - ${appliedPromo.discount_percent}%)</span><span>-${formatCurrency(discount)}</span></div>`
            : ''
        }
        <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? 'Free ($100+)' : formatCurrency(shipping)}</span></div>
        <div class="summary-row"><span>Gift Wrapping</span><span>${giftCheckbox.checked ? '$0.00 (Complimentary)' : 'Not selected'}</span></div>
        <div class="summary-row summary-total"><span>Grand Total</span><span>${formatCurrency(total)}</span></div>
      </div>
    `;
  }

  giftCheckbox.addEventListener('change', () => {
    giftNoteWrap.style.display = giftCheckbox.checked ? 'block' : 'none';
    renderSummary();
  });

  giftNoteInput.addEventListener('input', () => {
    giftNoteCount.textContent = String(giftNoteInput.value.length);
  });

  document.querySelectorAll('input[name="payment_type"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      cardFields.style.display = radio.value === 'CARD' && radio.checked ? 'block' : 'none';
    });
  });

  applyPromoBtn.addEventListener('click', async () => {
    const code = promoInput.value.trim();
    if (!code) {
      appliedPromo = null;
      promoFeedback.textContent = '';
      renderSummary();
      return;
    }
    try {
      const res = await apiFetch('/api/promos/validate', {
        method: 'POST',
        body: { code }
      });
      appliedPromo = {
        code: res.promo.code,
        discount_percent: res.promo.discount_percent,
        discount_amount: res.discount_amount
      };
      promoFeedback.innerHTML = `<span style="color:var(--success);">Applied ${escapeHtml(res.promo.code)} (${res.promo.discount_percent}% off).</span>`;
      renderSummary();
    } catch (err) {
      appliedPromo = null;
      promoFeedback.innerHTML = `<span style="color:var(--danger);">${escapeHtml(err.message)}</span>`;
      renderSummary();
    }
  });

  function validateCardClientSide() {
    const num = document.getElementById('card-number').value.replace(/[\s-]/g, '');
    const exp = document.getElementById('card-expiry').value.trim();
    const cvv = document.getElementById('card-cvv').value.trim();

    if (!/^\d{16}$/.test(num)) return 'Card number must be exactly 16 digits.';
    const match = exp.match(/^(0[1-9]|1[0-2])\/(\d{2}|\d{4})$/);
    if (!match) return 'Expiry must be in MM/YY format.';
    const month = Number(match[1]);
    let year = Number(match[2]);
    if (match[2].length === 2) year += 2000;
    const now = new Date();
    if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
      return 'Card expiry date must be in the future.';
    }
    if (!/^\d{3}$/.test(cvv)) return 'CVV must be 3 digits.';
    return null;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const paymentType = document.querySelector('input[name="payment_type"]:checked').value;
    if (paymentType === 'CARD') {
      const cardErr = validateCardClientSide();
      if (cardErr) {
        showError(cardErr);
        return;
      }
    }

    const payload = {
      shipping_address: addressInput.value.trim(),
      gift_wrap: giftCheckbox.checked,
      gift_note: giftCheckbox.checked ? giftNoteInput.value.trim() : '',
      promo_code: appliedPromo ? appliedPromo.code : promoInput.value.trim(),
      payment_type: paymentType
    };

    if (paymentType === 'CARD') {
      payload.cardNumber = document.getElementById('card-number').value;
      payload.cardExpiry = document.getElementById('card-expiry').value;
      payload.cardCvv = document.getElementById('card-cvv').value;
    }

    try {
      const res = await apiFetch('/api/orders', {
        method: 'POST',
        body: payload
      });
      clearGuestCart();
      updateCartBadge(0);
      renderReceipt(res.order);
    } catch (err) {
      showError(err.message);
    }
  });

  function renderReceipt(order) {
    checkoutView.style.display = 'none';
    receiptView.style.display = 'block';

    receiptView.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:start; flex-wrap:wrap; gap:1rem; border-bottom:1px solid var(--border); padding-bottom:1rem;">
        <div>
          <p class="eyebrow">Order Confirmed</p>
          <h1 style="margin:0.2rem 0;">Receipt #${order.order_id}</h1>
          <p class="muted" style="margin:0;">Placed on ${escapeHtml(order.order_date)}</p>
        </div>
        <div>${statusBadgeHtml(order.status)}</div>
      </div>

      <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:1rem; margin:1.25rem 0;">
        <div>
          <strong class="eyebrow">Shipping Address</strong>
          <p style="margin:0.25rem 0 0;">${escapeHtml(order.shipping_address)}</p>
        </div>
        <div>
          <strong class="eyebrow">Payment Method</strong>
          <p style="margin:0.25rem 0 0;">${order.payment_type === 'CARD' ? 'Simulated Card Payment (Approved)' : 'Cash on Delivery'}</p>
        </div>
      </div>

      ${
        order.gift_wrap
          ? `<div class="safety-box">
              <strong>Gift Wrapping Included (Complimentary)</strong>
              ${order.gift_note ? `<div style="margin-top:0.25rem;">Message: <em>${order.gift_note}</em></div>` : ''}
            </div>`
          : ''
      }

      <div class="table-wrap" style="margin:1rem 0;">
        <table>
          <thead>
            <tr>
              <th>Line</th>
              <th>Perfume</th>
              <th>Unit Price</th>
              <th>Qty</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${order.items
              .map(
                (i) => `
                <tr>
                  <td>#${i.line_no}</td>
                  <td>${escapeHtml(i.perfume_name)} <span class="muted">(${escapeHtml(i.concentration)})</span></td>
                  <td>${formatCurrency(i.unit_price)}</td>
                  <td>${i.quantity}</td>
                  <td><strong>${formatCurrency(i.line_total)}</strong></td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
      </div>

      <div style="max-width:320px; margin-left:auto;">
        <div class="summary-row"><span>Subtotal</span><span>${formatCurrency(order.subtotal)}</span></div>
        ${
          order.discount_amount > 0
            ? `<div class="summary-row" style="color:var(--success);"><span>Promo (${escapeHtml(order.promo_code)})</span><span>-${formatCurrency(order.discount_amount)}</span></div>`
            : ''
        }
        <div class="summary-row"><span>Shipping</span><span>${order.shipping_fee === 0 ? '$0.00 (Free)' : formatCurrency(order.shipping_fee)}</span></div>
        <div class="summary-row summary-total"><span>Total Paid / Due</span><span>${formatCurrency(order.total_amount)}</span></div>
      </div>

      <div class="no-print" style="display:flex; gap:0.75rem; flex-wrap:wrap; margin-top:1.75rem;">
        <button class="btn btn-outline" type="button" onclick="window.print()">Print Receipt</button>
        <a class="btn btn-primary" href="/orders.html">View My Orders</a>
        <a class="btn btn-gold" href="/">Continue Shopping</a>
      </div>
    `;
  }

  initLayout('cart').then(async (auth) => {
    if (!auth.user) {
      window.location.href = '/login.html?redirect=/checkout.html';
      return;
    }
    if (auth.user.role !== 'CUSTOMER') {
      window.location.href = '/admin';
      return;
    }

    addressInput.value = auth.user.address || '';

    try {
      const res = await apiFetch('/api/cart');
      currentCart = res.cart;
      if (!currentCart.items.length) {
        window.location.href = '/cart.html';
        return;
      }
      renderSummary();
    } catch (err) {
      showError(err.message);
    }
  });
})();
