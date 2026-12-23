(function () {
  const grid = document.getElementById('perfume-grid');
  const resultsCount = document.getElementById('results-count');
  const keywordInput = document.getElementById('filter-keyword');
  const categorySelect = document.getElementById('filter-category');
  const concSelect = document.getElementById('filter-concentration');
  const minPriceInput = document.getElementById('filter-min-price');
  const maxPriceInput = document.getElementById('filter-max-price');
  const resetBtn = document.getElementById('reset-filters-btn');

  let wishlistSet = new Set();
  let debounceTimer = null;

  async function loadCategories() {
    try {
      const data = await apiFetch('/api/categories');
      for (const cat of data.categories || []) {
        const opt = document.createElement('option');
        opt.value = cat.category_name;
        opt.textContent = cat.category_name;
        categorySelect.appendChild(opt);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function loadCatalog() {
    const params = new URLSearchParams();
    if (keywordInput.value.trim()) params.set('q', keywordInput.value.trim());
    if (categorySelect.value) params.set('category', categorySelect.value);
    if (concSelect.value) params.set('concentration', concSelect.value);
    if (minPriceInput.value !== '') params.set('minPrice', minPriceInput.value);
    if (maxPriceInput.value !== '') params.set('maxPrice', maxPriceInput.value);

    try {
      const query = params.toString();
      const data = await apiFetch(`/api/perfumes${query ? `?${query}` : ''}`);
      renderPerfumes(data.perfumes || []);
    } catch (err) {
      grid.innerHTML = `<div class="empty-state"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  function renderPerfumes(perfumes) {
    resultsCount.textContent = `${perfumes.length} fragrance${perfumes.length === 1 ? '' : 's'} shown`;

    if (!perfumes.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>No perfumes matched your filters</h3>
          <p class="muted">Try clearing a filter or searching another scent note.</p>
          <button class="btn btn-primary" type="button" id="empty-reset-btn">Reset Filters</button>
        </div>
      `;
      document.getElementById('empty-reset-btn').addEventListener('click', resetFilters);
      return;
    }

    const isAdmin = window.currentUser && window.currentUser.role === 'ADMIN';

    grid.innerHTML = perfumes
      .map((p) => {
        const inWishlist = wishlistSet.has(p.perfume_id);
        const concTip = CONCENTRATION_HELP[p.concentration] || p.concentration;
        const outOfStock = Number(p.stock_qty) <= 0;
        const ratingText =
          p.review_count > 0 ? `${Number(p.avg_rating).toFixed(1)} (${p.review_count})` : 'No reviews yet';

        return `
          <article class="card">
            <div class="perfume-card-img">
              <a href="/perfume.html?id=${p.perfume_id}">
                <img src="${escapeHtml(p.image_url || '/uploads/seed-cedar-noir.svg')}" alt="${escapeHtml(p.name)} bottle">
              </a>
              ${
                !isAdmin
                  ? `<button class="wishlist-icon-btn ${inWishlist ? 'active' : ''}"
                      type="button"
                      data-wishlist-id="${p.perfume_id}"
                      title="${inWishlist ? 'Remove from Wishlist' : 'Save to Wishlist'}"
                      aria-label="Toggle wishlist">&#9829;</button>`
                  : ''
              }
            </div>
            <div class="perfume-card-body">
              <div class="card-top-row">
                <span class="brand-label">${escapeHtml(p.brand)}</span>
                <span class="badge badge-conc tooltip-trigger" title="${escapeHtml(concTip)}">${escapeHtml(p.concentration)}</span>
              </div>
              <h2 class="perfume-title">
                <a href="/perfume.html?id=${p.perfume_id}">${escapeHtml(p.name)}</a>
              </h2>
              <div style="font-size:0.8rem; color:var(--muted);">${escapeHtml(p.category_name)}</div>
              <div class="rating-row">
                <span class="stars">${renderStars(p.avg_rating)}</span>
                <span>${escapeHtml(ratingText)}</span>
              </div>
              <div>${stockBadgeHtml(p.stock_qty)}</div>
              <div class="card-footer">
                <span class="price-tag">${formatCurrency(p.price)}</span>
                ${
                  isAdmin
                    ? `<a class="btn btn-outline btn-sm" href="/perfume.html?id=${p.perfume_id}">View</a>`
                    : `<button class="btn btn-primary btn-sm" type="button"
                        data-add-cart="${p.perfume_id}"
                        ${outOfStock ? 'disabled' : ''}>
                        ${outOfStock ? 'Out of Stock' : 'Add to Cart'}
                      </button>`
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function resetFilters() {
    keywordInput.value = '';
    categorySelect.value = '';
    concSelect.value = '';
    minPriceInput.value = '';
    maxPriceInput.value = '';
    const navInput = document.getElementById('nav-search-input');
    if (navInput) navInput.value = '';
    loadCatalog();
  }

  grid.addEventListener('click', async (e) => {
    const addBtn = e.target.closest('[data-add-cart]');
    if (addBtn) {
      const perfumeId = Number(addBtn.dataset.addCart);
      try {
        const res = await apiFetch('/api/cart/items', {
          method: 'POST',
          body: { perfume_id: perfumeId, quantity: 1 }
        });
        setGuestCartFromServer(res.cart);
        updateCartBadge(res.cart.item_count);
        showToast(res.message || 'Added to cart.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
      return;
    }

    const wishBtn = e.target.closest('[data-wishlist-id]');
    if (wishBtn) {
      if (!window.currentUser) {
        showToast('Please log in as a customer to save items to your Wishlist.', 'error');
        setTimeout(() => {
          window.location.href = '/login.html';
        }, 800);
        return;
      }
      const perfumeId = Number(wishBtn.dataset.wishlistId);
      try {
        const res = await apiFetch('/api/wishlist/toggle', {
          method: 'POST',
          body: { perfume_id: perfumeId }
        });
        wishlistSet = new Set(res.wishlist_ids || []);
        wishBtn.classList.toggle('active', res.in_wishlist);
        showToast(res.message, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  function scheduleReload() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(loadCatalog, 180);
  }

  keywordInput.addEventListener('input', scheduleReload);
  categorySelect.addEventListener('change', loadCatalog);
  concSelect.addEventListener('change', loadCatalog);
  minPriceInput.addEventListener('input', scheduleReload);
  maxPriceInput.addEventListener('input', scheduleReload);
  resetBtn.addEventListener('click', resetFilters);

  async function init() {
    const auth = await initLayout('catalog');
    if (auth.user && Array.isArray(auth.user.wishlist_ids)) {
      wishlistSet = new Set(auth.user.wishlist_ids);
    }
    await loadCategories();
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('q')) {
      keywordInput.value = urlParams.get('q');
    }
    await loadCatalog();
  }

  init();
})();
