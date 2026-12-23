(function () {
  const ordersList = document.getElementById('orders-list');
  const profileForm = document.getElementById('profile-form');
  const nameInput = document.getElementById('profile-name');
  const emailInput = document.getElementById('profile-email');
  const addressInput = document.getElementById('profile-address');

  async function loadOrders() {
    try {
      const data = await apiFetch('/api/orders/my');
      renderOrders(data.orders || []);
    } catch (err) {
      ordersList.innerHTML = `<div class="empty-state"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  function renderOrders(orders) {
    if (!orders.length) {
      ordersList.innerHTML = `
        <div class="empty-state">
          <h3>No orders placed yet</h3>
          <p class="muted">When you place an order, itemized receipts and live status tracking appear here.</p>
          <a class="btn btn-primary" href="/">Explore Perfumes</a>
        </div>
      `;
      return;
    }

    ordersList.innerHTML = orders
      .map(
        (order) => `
        <article class="panel" style="margin-bottom:1.25rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; border-bottom:1px solid var(--surface-alt); padding-bottom:0.75rem;">
            <div>
              <strong style="font-size:1.05rem;">Order #${order.order_id}</strong>
              <span class="muted" style="font-size:0.84rem; margin-left:0.5rem;">${escapeHtml(order.order_date)}</span>
            </div>
            <div style="display:flex; align-items:center; gap:0.5rem;">
              ${statusBadgeHtml(order.status)}
              ${
                order.status === 'Pending'
                  ? `<button class="btn btn-outline btn-sm" type="button" data-cancel-order="${order.order_id}">Cancel Order</button>`
                  : ''
              }
            </div>
          </div>

          <div style="margin:0.75rem 0; font-size:0.86rem; color:var(--muted);">
            <span><strong>Payment:</strong> ${escapeHtml(order.payment_type)}</span> &bull;
            <span><strong>Ship to:</strong> ${escapeHtml(order.shipping_address)}</span>
            ${order.gift_wrap ? ` &bull; <span><strong>Gift Wrap</strong>${order.gift_note ? `: "${order.gift_note}"` : ''}</span>` : ''}
          </div>

          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Perfume</th>
                  <th>Unit Price</th>
                  <th>Qty</th>
                  <th>Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${order.items
                  .map(
                    (i) => `
                    <tr>
                      <td>
                        <a href="/perfume.html?id=${i.perfume_id}" style="font-weight:600;">${escapeHtml(i.perfume_name)}</a>
                        <span class="muted" style="font-size:0.8rem;">(${escapeHtml(i.concentration)})</span>
                      </td>
                      <td>${formatCurrency(i.unit_price)}</td>
                      <td>${i.quantity}</td>
                      <td>${formatCurrency(i.line_total)}</td>
                      <td>
                        ${
                          order.status === 'Delivered'
                            ? `<a class="btn btn-outline btn-sm" href="/perfume.html?id=${i.perfume_id}#reviews-section">Review</a>`
                            : ''
                        }
                      </td>
                    </tr>
                  `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:0.75rem; margin-top:0.85rem; padding-top:0.75rem; border-top:1px solid var(--surface-alt); font-size:0.9rem;">
            <span class="muted">
              Subtotal: ${formatCurrency(order.subtotal)}
              ${order.discount_amount > 0 ? ` &bull; Discount (${escapeHtml(order.promo_code)}): -${formatCurrency(order.discount_amount)}` : ''}
              &bull; Shipping: ${formatCurrency(order.shipping_fee)}
            </span>
            <strong>Total: ${formatCurrency(order.total_amount)}</strong>
          </div>
        </article>
      `
      )
      .join('');
  }

  ordersList.addEventListener('click', async (e) => {
    const cancelBtn = e.target.closest('[data-cancel-order]');
    if (!cancelBtn) return;
    const orderId = Number(cancelBtn.dataset.cancelOrder);
    try {
      const res = await apiFetch(`/api/orders/${orderId}/cancel`, { method: 'POST' });
      showToast(res.message, 'success');
      await loadOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: {
          full_name: nameInput.value,
          address: addressInput.value
        }
      });
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  initLayout('orders').then(async (auth) => {
    if (!auth.user) {
      window.location.href = '/login.html?redirect=/orders.html';
      return;
    }
    if (auth.user.role !== 'CUSTOMER') {
      window.location.href = '/admin';
      return;
    }
    nameInput.value = auth.user.full_name || '';
    emailInput.value = auth.user.email || '';
    addressInput.value = auth.user.address || '';
    await loadOrders();
  });
})();
