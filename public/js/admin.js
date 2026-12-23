(function () {
  const tabBtns = document.querySelectorAll('.admin-tab-btn');
  const tabPanes = document.querySelectorAll('.admin-tab-pane');

  const kpisEl = document.getElementById('admin-kpis');
  const lowStockTableEl = document.getElementById('low-stock-table');
  const perfumesTableEl = document.getElementById('admin-perfumes-table');
  const categoriesTableEl = document.getElementById('admin-categories-table');
  const ordersTableEl = document.getElementById('admin-orders-table');
  const promosTableEl = document.getElementById('admin-promos-table');
  const reviewsTableEl = document.getElementById('admin-reviews-table');

  const modal = document.getElementById('perfume-modal');
  const modalTitle = document.getElementById('perfume-modal-title');
  const modalForm = document.getElementById('perfume-modal-form');

  let cachedPerfumes = [];
  let cachedCategories = [];

  function switchTab(tabName) {
    tabBtns.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    tabPanes.forEach((p) => {
      p.style.display = p.id === `tab-${tabName}` ? 'block' : 'none';
    });
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  async function loadOverview() {
    const data = await apiFetch('/api/admin/overview');
    kpisEl.innerHTML = `
      <div class="kpi-card">
        <span class="eyebrow">Total Revenue</span>
        <div class="kpi-value">${formatCurrency(data.total_revenue)}</div>
      </div>
      <div class="kpi-card">
        <span class="eyebrow">Total Orders</span>
        <div class="kpi-value">${data.total_orders}</div>
      </div>
      <div class="kpi-card">
        <span class="eyebrow">Low-Stock Count (&le; 5)</span>
        <div class="kpi-value" style="color:${data.low_stock_count > 0 ? 'var(--warning)' : 'var(--success)'};">
          ${data.low_stock_count}
        </div>
      </div>
    `;

    const alerts = data.low_stock_perfumes || [];
    if (!alerts.length) {
      lowStockTableEl.innerHTML = '<p class="muted">All active perfumes have healthy stock levels (&gt; 5 units).</p>';
      return;
    }

    lowStockTableEl.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Perfume</th>
            <th>Brand</th>
            <th>Category</th>
            <th>Stock Status</th>
            <th>Quick Restock</th>
          </tr>
        </thead>
        <tbody>
          ${alerts
            .map(
              (p) => `
              <tr class="row-low-stock">
                <td><strong>${escapeHtml(p.name)}</strong></td>
                <td>${escapeHtml(p.brand)}</td>
                <td>${escapeHtml(p.category_name)}</td>
                <td>${stockBadgeHtml(p.stock_qty)}</td>
                <td>
                  <div style="display:flex; gap:0.4rem; align-items:center;">
                    <input class="input" type="number" min="0" value="${p.stock_qty}" data-overview-stock-input="${p.perfume_id}" style="width:76px;">
                    <button class="btn btn-primary btn-sm" type="button" data-overview-stock-save="${p.perfume_id}">Update</button>
                  </div>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  async function loadPerfumesAndCategories() {
    const [pRes, cRes] = await Promise.all([
      apiFetch('/api/admin/perfumes'),
      apiFetch('/api/admin/categories')
    ]);
    cachedPerfumes = pRes.perfumes || [];
    cachedCategories = cRes.categories || [];

    const catSelect = document.getElementById('pm-category');
    catSelect.innerHTML = cachedCategories
      .map((c) => `<option value="${c.category_id}">${escapeHtml(c.category_name)}${c.is_active ? '' : ' (Archived)'}</option>`)
      .join('');

    perfumesTableEl.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Bottle</th>
            <th>Perfume</th>
            <th>Category</th>
            <th>Price</th>
            <th>Stock</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${cachedPerfumes
            .map(
              (p) => `
              <tr class="${p.is_active && p.stock_qty <= 5 ? 'row-low-stock' : ''}">
                <td>
                  <img src="${escapeHtml(p.image_url || '/uploads/seed-cedar-noir.svg')}" alt="${escapeHtml(p.name)}"
                    style="width:42px; height:52px; object-fit:cover; border-radius:4px;">
                </td>
                <td>
                  <strong>${escapeHtml(p.name)}</strong>
                  <div class="muted" style="font-size:0.78rem;">${escapeHtml(p.brand)} &bull; ${escapeHtml(p.concentration)}</div>
                </td>
                <td>${escapeHtml(p.category_name)}</td>
                <td>${formatCurrency(p.price)}</td>
                <td>
                  <div style="display:flex; gap:0.35rem; align-items:center;">
                    <input class="input" type="number" min="0" value="${p.stock_qty}" data-stock-input="${p.perfume_id}" style="width:70px;">
                    <button class="btn btn-outline btn-sm" type="button" data-save-stock="${p.perfume_id}">Set</button>
                  </div>
                  <div style="margin-top:0.25rem;">${stockBadgeHtml(p.stock_qty)}</div>
                </td>
                <td>
                  <span class="badge ${p.is_active ? 'badge-in-stock' : 'badge-out-stock'}">
                    ${p.is_active ? 'Active' : 'Archived'}
                  </span>
                </td>
                <td>
                  <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
                    <button class="btn btn-outline btn-sm" type="button" data-edit-perfume="${p.perfume_id}">Edit</button>
                    ${
                      p.is_active
                        ? `<button class="btn btn-danger btn-sm" type="button" data-archive-perfume="${p.perfume_id}">Archive</button>`
                        : `<button class="btn btn-gold btn-sm" type="button" data-restore-perfume="${p.perfume_id}">Restore</button>`
                    }
                  </div>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `;

    categoriesTableEl.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Description</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${cachedCategories
            .map(
              (c) => `
              <tr>
                <td>#${c.category_id}</td>
                <td><input class="input" type="text" value="${escapeHtml(c.category_name)}" data-cat-name="${c.category_id}"></td>
                <td><input class="input" type="text" value="${escapeHtml(c.description)}" data-cat-desc="${c.category_id}"></td>
                <td><span class="badge ${c.is_active ? 'badge-in-stock' : 'badge-out-stock'}">${c.is_active ? 'Active' : 'Archived'}</span></td>
                <td>
                  <div style="display:flex; gap:0.35rem;">
                    <button class="btn btn-outline btn-sm" type="button" data-save-cat="${c.category_id}">Save</button>
                    ${
                      c.is_active
                        ? `<button class="btn btn-danger btn-sm" type="button" data-archive-cat="${c.category_id}">Archive</button>`
                        : `<button class="btn btn-gold btn-sm" type="button" data-restore-cat="${c.category_id}">Restore</button>`
                    }
                  </div>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  async function loadOrders() {
    const res = await apiFetch('/api/admin/orders');
    const orders = res.orders || [];
    if (!orders.length) {
      ordersTableEl.innerHTML = '<p class="muted">No customer orders have been placed yet.</p>';
      return;
    }

    ordersTableEl.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Order</th>
            <th>Customer</th>
            <th>Items</th>
            <th>Total</th>
            <th>Status</th>
            <th>Update Status</th>
          </tr>
        </thead>
        <tbody>
          ${orders
            .map(
              (o) => `
              <tr>
                <td>
                  <strong>#${o.order_id}</strong>
                  <div class="muted" style="font-size:0.78rem;">${escapeHtml(o.order_date)}</div>
                </td>
                <td>
                  <div>${escapeHtml(o.customer_name)}</div>
                  <div class="muted" style="font-size:0.78rem;">${escapeHtml(o.customer_email)}</div>
                </td>
                <td style="font-size:0.84rem;">
                  ${o.items.map((i) => `${escapeHtml(i.perfume_name)} &times; ${i.quantity}`).join('<br>')}
                  ${o.gift_wrap ? `<div class="muted">Gift Wrap${o.gift_note ? `: "${o.gift_note}"` : ''}</div>` : ''}
                </td>
                <td>
                  <strong>${formatCurrency(o.total_amount)}</strong>
                  <div class="muted" style="font-size:0.78rem;">${escapeHtml(o.payment_type)}</div>
                </td>
                <td>${statusBadgeHtml(o.status)}</td>
                <td>
                  <div style="display:flex; gap:0.4rem; align-items:center;">
                    <select data-order-status="${o.order_id}" ${o.status === 'Cancelled' ? 'disabled' : ''}>
                      ${['Pending', 'Shipped', 'Delivered', 'Cancelled']
                        .map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`)
                        .join('')}
                    </select>
                    <button class="btn btn-primary btn-sm" type="button" data-save-order-status="${o.order_id}"
                      ${o.status === 'Cancelled' ? 'disabled' : ''}>Save</button>
                  </div>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  async function loadPromos() {
    const res = await apiFetch('/api/admin/promos');
    const promos = res.promos || [];
    promosTableEl.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Code</th>
            <th>Discount</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${promos
            .map(
              (p) => `
              <tr>
                <td><strong>${escapeHtml(p.code)}</strong></td>
                <td>${p.discount_percent}%</td>
                <td><span class="badge ${p.is_active ? 'badge-in-stock' : 'badge-out-stock'}">${p.is_active ? 'Active' : 'Inactive'}</span></td>
                <td>
                  <button class="btn btn-outline btn-sm" type="button" data-toggle-promo="${escapeHtml(p.code)}">
                    ${p.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  async function loadReviews() {
    const res = await apiFetch('/api/admin/reviews');
    const reviews = res.reviews || [];
    if (!reviews.length) {
      reviewsTableEl.innerHTML = '<p class="muted">No customer reviews submitted yet.</p>';
      return;
    }

    reviewsTableEl.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Perfume</th>
            <th>Customer</th>
            <th>Rating</th>
            <th>Comment</th>
            <th>Date</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${reviews
            .map(
              (r) => `
              <tr>
                <td><strong>${escapeHtml(r.perfume_name)}</strong></td>
                <td>${escapeHtml(r.customer_name)}</td>
                <td><span class="stars">${renderStars(r.rating)}</span> (${r.rating})</td>
                <td>${r.comment || '<span class="muted">—</span>'}</td>
                <td class="muted" style="font-size:0.8rem;">${escapeHtml(r.created_at)}</td>
                <td>
                  <button class="btn btn-danger btn-sm" type="button" data-delete-review="${r.review_id}">Delete</button>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    `;
  }

  function openPerfumeModal(perfume = null) {
    modalForm.reset();
    document.getElementById('pm-id').value = perfume ? perfume.perfume_id : '';
    modalTitle.textContent = perfume ? `Edit Perfume: ${perfume.name}` : 'Add Perfume';

    if (perfume) {
      document.getElementById('pm-name').value = perfume.name;
      document.getElementById('pm-brand').value = perfume.brand;
      document.getElementById('pm-category').value = perfume.category_id;
      document.getElementById('pm-concentration').value = perfume.concentration;
      document.getElementById('pm-price').value = perfume.price;
      document.getElementById('pm-stock').value = perfume.stock_qty;
      document.getElementById('pm-top').value = (perfume.scent_pyramid.top || []).join(', ');
      document.getElementById('pm-heart').value = (perfume.scent_pyramid.heart || []).join(', ');
      document.getElementById('pm-base').value = (perfume.scent_pyramid.base || []).join(', ');
      document.getElementById('pm-allergens').value = perfume.allergens || '';
    }
    modal.classList.add('open');
  }

  function closePerfumeModal() {
    modal.classList.remove('open');
  }

  document.getElementById('open-add-perfume-btn').addEventListener('click', () => openPerfumeModal(null));
  document.getElementById('close-perfume-modal').addEventListener('click', closePerfumeModal);
  document.getElementById('cancel-perfume-modal').addEventListener('click', closePerfumeModal);

  modalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('pm-id').value;
    const formData = new FormData();
    formData.append('name', document.getElementById('pm-name').value);
    formData.append('brand', document.getElementById('pm-brand').value);
    formData.append('category_id', document.getElementById('pm-category').value);
    formData.append('concentration', document.getElementById('pm-concentration').value);
    formData.append('price', document.getElementById('pm-price').value);
    formData.append('stock_qty', document.getElementById('pm-stock').value);
    formData.append('top_notes', document.getElementById('pm-top').value);
    formData.append('heart_notes', document.getElementById('pm-heart').value);
    formData.append('base_notes', document.getElementById('pm-base').value);
    formData.append('allergens', document.getElementById('pm-allergens').value);

    const fileInput = document.getElementById('pm-image');
    if (fileInput.files && fileInput.files[0]) {
      formData.append('image', fileInput.files[0]);
    }

    try {
      const res = await apiFetch(id ? `/api/admin/perfumes/${id}` : '/api/admin/perfumes', {
        method: id ? 'PUT' : 'POST',
        body: formData
      });
      showToast(res.message, 'success');
      closePerfumeModal();
      await Promise.all([loadPerfumesAndCategories(), loadOverview()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Overview low-stock update
  lowStockTableEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-overview-stock-save]');
    if (!btn) return;
    const id = btn.dataset.overviewStockSave;
    const input = lowStockTableEl.querySelector(`[data-overview-stock-input="${id}"]`);
    try {
      const res = await apiFetch(`/api/admin/perfumes/${id}/stock`, {
        method: 'PATCH',
        body: { stock_qty: Number(input.value) }
      });
      showToast(res.message, 'success');
      await Promise.all([loadOverview(), loadPerfumesAndCategories()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Perfumes table actions
  perfumesTableEl.addEventListener('click', async (e) => {
    const saveStock = e.target.closest('[data-save-stock]');
    if (saveStock) {
      const id = saveStock.dataset.saveStock;
      const input = perfumesTableEl.querySelector(`[data-stock-input="${id}"]`);
      try {
        const res = await apiFetch(`/api/admin/perfumes/${id}/stock`, {
          method: 'PATCH',
          body: { stock_qty: Number(input.value) }
        });
        showToast(res.message, 'success');
        await Promise.all([loadPerfumesAndCategories(), loadOverview()]);
      } catch (err) {
        showToast(err.message, 'error');
      }
      return;
    }

    const editBtn = e.target.closest('[data-edit-perfume]');
    if (editBtn) {
      const p = cachedPerfumes.find((item) => item.perfume_id === Number(editBtn.dataset.editPerfume));
      if (p) openPerfumeModal(p);
      return;
    }

    const archBtn = e.target.closest('[data-archive-perfume]');
    if (archBtn) {
      try {
        const res = await apiFetch(`/api/admin/perfumes/${archBtn.dataset.archivePerfume}`, {
          method: 'DELETE'
        });
        showToast(res.message, 'success');
        await Promise.all([loadPerfumesAndCategories(), loadOverview()]);
      } catch (err) {
        showToast(err.message, 'error');
      }
      return;
    }

    const restBtn = e.target.closest('[data-restore-perfume]');
    if (restBtn) {
      try {
        const res = await apiFetch(`/api/admin/perfumes/${restBtn.dataset.restorePerfume}/restore`, {
          method: 'PATCH'
        });
        showToast(res.message, 'success');
        await Promise.all([loadPerfumesAndCategories(), loadOverview()]);
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  // Categories actions
  document.getElementById('add-category-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/admin/categories', {
        method: 'POST',
        body: {
          category_name: document.getElementById('new-cat-name').value,
          description: document.getElementById('new-cat-desc').value
        }
      });
      e.target.reset();
      showToast(res.message, 'success');
      await loadPerfumesAndCategories();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  categoriesTableEl.addEventListener('click', async (e) => {
    const saveBtn = e.target.closest('[data-save-cat]');
    if (saveBtn) {
      const id = saveBtn.dataset.saveCat;
      const name = categoriesTableEl.querySelector(`[data-cat-name="${id}"]`).value;
      const desc = categoriesTableEl.querySelector(`[data-cat-desc="${id}"]`).value;
      try {
        const res = await apiFetch(`/api/admin/categories/${id}`, {
          method: 'PUT',
          body: { category_name: name, description: desc }
        });
        showToast(res.message, 'success');
        await loadPerfumesAndCategories();
      } catch (err) {
        showToast(err.message, 'error');
      }
      return;
    }

    const archBtn = e.target.closest('[data-archive-cat]');
    if (archBtn) {
      try {
        const res = await apiFetch(`/api/admin/categories/${archBtn.dataset.archiveCat}`, {
          method: 'DELETE'
        });
        showToast(res.message, 'success');
        await loadPerfumesAndCategories();
      } catch (err) {
        showToast(err.message, 'error');
      }
      return;
    }

    const restBtn = e.target.closest('[data-restore-cat]');
    if (restBtn) {
      try {
        const res = await apiFetch(`/api/admin/categories/${restBtn.dataset.restoreCat}/restore`, {
          method: 'PATCH'
        });
        showToast(res.message, 'success');
        await loadPerfumesAndCategories();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  // Orders status update
  ordersTableEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-save-order-status]');
    if (!btn) return;
    const id = btn.dataset.saveOrderStatus;
    const select = ordersTableEl.querySelector(`[data-order-status="${id}"]`);
    try {
      const res = await apiFetch(`/api/admin/orders/${id}/status`, {
        method: 'PUT',
        body: { status: select.value }
      });
      showToast(res.message, 'success');
      await Promise.all([loadOrders(), loadOverview(), loadPerfumesAndCategories()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Promos
  document.getElementById('add-promo-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/admin/promos', {
        method: 'POST',
        body: {
          code: document.getElementById('new-promo-code').value,
          discount_percent: Number(document.getElementById('new-promo-pct').value)
        }
      });
      e.target.reset();
      showToast(res.message, 'success');
      await loadPromos();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  promosTableEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-toggle-promo]');
    if (!btn) return;
    try {
      const res = await apiFetch(`/api/admin/promos/${encodeURIComponent(btn.dataset.togglePromo)}/toggle`, {
        method: 'PATCH'
      });
      showToast(res.message, 'success');
      await loadPromos();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Reviews
  reviewsTableEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-delete-review]');
    if (!btn) return;
    try {
      const res = await apiFetch(`/api/admin/reviews/${btn.dataset.deleteReview}`, {
        method: 'DELETE'
      });
      showToast(res.message, 'success');
      await loadReviews();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  initLayout('admin').then(async (auth) => {
    if (!auth.user || auth.user.role !== 'ADMIN') {
      window.location.href = '/login.html?redirect=/admin';
      return;
    }
    await Promise.all([
      loadOverview(),
      loadPerfumesAndCategories(),
      loadOrders(),
      loadPromos(),
      loadReviews()
    ]);
  });
})();
