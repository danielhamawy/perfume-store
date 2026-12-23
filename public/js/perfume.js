(function () {
  const detailRoot = document.getElementById('perfume-detail-root');
  const reviewsSection = document.getElementById('reviews-section');
  const reviewsSummary = document.getElementById('reviews-summary');
  const reviewFormContainer = document.getElementById('review-form-container');
  const reviewsList = document.getElementById('reviews-list');

  const params = new URLSearchParams(window.location.search);
  const perfumeId = Number(params.get('id'));

  let currentPerfume = null;
  let inWishlist = false;

  async function loadPerfume() {
    if (!perfumeId) {
      detailRoot.innerHTML = '<div class="empty-state"><h3>Perfume not specified</h3><a class="btn btn-primary" href="/">Browse Catalog</a></div>';
      return;
    }

    try {
      const data = await apiFetch(`/api/perfumes/${perfumeId}`);
      currentPerfume = data.perfume;
      document.title = `${currentPerfume.name} — Maison Scent`;
      if (window.currentUser && Array.isArray(window.currentUser.wishlist_ids)) {
        inWishlist = window.currentUser.wishlist_ids.includes(currentPerfume.perfume_id);
      }
      renderDetail(currentPerfume);
      await loadReviews();
    } catch (err) {
      detailRoot.innerHTML = `<div class="empty-state"><h3>${escapeHtml(err.message)}</h3><a class="btn btn-primary" href="/">Return to Catalog</a></div>`;
    }
  }

  function renderNotesChips(notes) {
    if (!notes || !notes.length) return '<span class="muted">Not specified</span>';
    return notes.map((n) => `<span class="note-chip">${escapeHtml(n)}</span>`).join('');
  }

  function renderDetail(p) {
    const outOfStock = Number(p.stock_qty) <= 0;
    const isAdmin = window.currentUser && window.currentUser.role === 'ADMIN';
    const concTip = CONCENTRATION_HELP[p.concentration] || p.concentration;
    const pyramid = p.scent_pyramid || { top: [], heart: [], base: [] };

    detailRoot.innerHTML = `
      <div class="detail-split">
        <div class="detail-image-box">
          <img src="${escapeHtml(p.image_url || '/uploads/seed-cedar-noir.svg')}" alt="${escapeHtml(p.name)} bottle">
        </div>

        <div class="panel">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <span class="brand-label">${escapeHtml(p.brand)} &bull; ${escapeHtml(p.category_name)}</span>
            <span class="badge badge-conc tooltip-trigger" title="${escapeHtml(concTip)}">${escapeHtml(p.concentration)}</span>
          </div>

          <h1 style="margin:0.4rem 0 0.5rem; font-size:2rem;">${escapeHtml(p.name)}</h1>

          <div class="rating-row" style="margin-bottom:0.85rem;">
            <span class="stars">${renderStars(p.avg_rating)}</span>
            <span>${p.review_count > 0 ? `${Number(p.avg_rating).toFixed(1)} (${p.review_count} reviews)` : 'No reviews yet'}</span>
          </div>

          <div style="display:flex; align-items:center; gap:1rem; margin-bottom:1.1rem;">
            <span style="font-size:1.6rem; font-weight:700;">${formatCurrency(p.price)}</span>
            ${stockBadgeHtml(p.stock_qty)}
          </div>

          ${
            !isAdmin
              ? `<div style="display:flex; gap:0.75rem; align-items:center; flex-wrap:wrap; margin-bottom:1.25rem;">
                  <input class="input" type="number" id="detail-qty" value="1" min="1" max="${Math.max(1, p.stock_qty)}"
                    style="width:86px;" ${outOfStock ? 'disabled' : ''} aria-label="Quantity">
                  <button class="btn btn-primary" type="button" id="detail-add-cart" ${outOfStock ? 'disabled' : ''}>
                    ${outOfStock ? 'Out of Stock' : 'Add to Cart'}
                  </button>
                  <button class="btn btn-outline" type="button" id="detail-wishlist-btn">
                    ${inWishlist ? '♥ Saved in Wishlist' : '♡ Save to Wishlist'}
                  </button>
                </div>`
              : ''
          }

          <div style="border-top:1px solid var(--border); padding-top:1rem;">
            <h3 style="margin:0 0 0.25rem;">
              Olfactory Scent Pyramid
              <span class="tooltip-trigger" style="font-size:0.85rem;" title="Top notes greet you first, Heart notes form the core aroma, Base notes linger longest on skin.">(?)</span>
            </h3>
            <div class="scent-pyramid">
              <div class="pyramid-tier pyramid-tier-top">
                <div class="pyramid-tier-label">Top Notes &mdash; First Impression</div>
                <div class="note-chips">${renderNotesChips(pyramid.top)}</div>
              </div>
              <div class="pyramid-tier pyramid-tier-heart">
                <div class="pyramid-tier-label">Heart Notes &mdash; Fragrance Core</div>
                <div class="note-chips">${renderNotesChips(pyramid.heart)}</div>
              </div>
              <div class="pyramid-tier pyramid-tier-base">
                <div class="pyramid-tier-label">Base Notes &mdash; Lasting Dry-Down</div>
                <div class="note-chips">${renderNotesChips(pyramid.base)}</div>
              </div>
            </div>
          </div>

          <div class="safety-box">
            <strong>Ingredients &amp; Allergens:</strong>
            <span>${escapeHtml(p.allergens || 'Alcohol Denat., Parfum (Fragrance).')}</span>
            <div class="flammable-notice">&#9888; ${escapeHtml(p.flammability_notice || 'Flammable — keep away from heat/flame')}</div>
          </div>
        </div>
      </div>
    `;

    const addCartBtn = document.getElementById('detail-add-cart');
    if (addCartBtn) {
      addCartBtn.addEventListener('click', async () => {
        const qty = Number(document.getElementById('detail-qty').value);
        try {
          const res = await apiFetch('/api/cart/items', {
            method: 'POST',
            body: { perfume_id: p.perfume_id, quantity: qty }
          });
          setGuestCartFromServer(res.cart);
          updateCartBadge(res.cart.item_count);
          showToast(res.message, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    const wishBtn = document.getElementById('detail-wishlist-btn');
    if (wishBtn) {
      wishBtn.addEventListener('click', async () => {
        if (!window.currentUser) {
          showToast('Please log in as a customer to save items to your Wishlist.', 'error');
          setTimeout(() => (window.location.href = '/login.html'), 700);
          return;
        }
        try {
          const res = await apiFetch('/api/wishlist/toggle', {
            method: 'POST',
            body: { perfume_id: p.perfume_id }
          });
          inWishlist = res.in_wishlist;
          wishBtn.textContent = inWishlist ? '♥ Saved in Wishlist' : '♡ Save to Wishlist';
          showToast(res.message, 'success');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  async function loadReviews() {
    reviewsSection.style.display = 'block';
    try {
      const data = await apiFetch(`/api/perfumes/${perfumeId}/reviews`);
      reviewsSummary.textContent =
        data.review_count > 0
          ? `Average rating: ${Number(data.avg_rating).toFixed(1)} / 5 from ${data.review_count} verified purchase${data.review_count === 1 ? '' : 's'}`
          : 'No verified reviews yet.';

      if (window.currentUser && window.currentUser.role === 'CUSTOMER') {
        if (data.already_reviewed) {
          reviewFormContainer.innerHTML = '<p class="alert-inline alert-success">Thank you — you have already reviewed this perfume.</p>';
        } else if (data.can_review) {
          reviewFormContainer.innerHTML = `
            <form id="review-form" class="panel" style="background:var(--bg);">
              <h3 style="margin-top:0;">Write a Verified Purchase Review</h3>
              <div style="display:grid; gap:0.85rem;">
                <div class="field" style="max-width:180px;">
                  <label for="review-rating">Rating (1–5 Stars)</label>
                  <select id="review-rating" required>
                    <option value="5">5 Stars — Exceptional</option>
                    <option value="4">4 Stars — Very Good</option>
                    <option value="3">3 Stars — Pleasant</option>
                    <option value="2">2 Stars — Fair</option>
                    <option value="1">1 Star — Poor</option>
                  </select>
                </div>
                <div class="field">
                  <label for="review-comment">Comment (Optional, max 500 characters)</label>
                  <textarea id="review-comment" rows="3" maxlength="500" placeholder="Share your impressions of longevity, sillage, and scent notes..."></textarea>
                  <small class="muted"><span id="review-char-count">0</span> / 500</small>
                </div>
                <div>
                  <button class="btn btn-primary" type="submit">Submit Review</button>
                </div>
              </div>
            </form>
          `;
          const textarea = document.getElementById('review-comment');
          const counter = document.getElementById('review-char-count');
          textarea.addEventListener('input', () => {
            counter.textContent = String(textarea.value.length);
          });
          document.getElementById('review-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
              const res = await apiFetch(`/api/perfumes/${perfumeId}/reviews`, {
                method: 'POST',
                body: {
                  rating: Number(document.getElementById('review-rating').value),
                  comment: textarea.value
                }
              });
              showToast(res.message, 'success');
              await loadPerfume();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        } else {
          reviewFormContainer.innerHTML =
            '<p class="muted" style="font-size:0.88rem;">Verified purchase required: only customers with a <strong>Delivered</strong> order for this perfume can submit a review.</p>';
        }
      } else if (!window.currentUser) {
        reviewFormContainer.innerHTML =
          '<p class="muted" style="font-size:0.88rem;"><a href="/login.html" style="text-decoration:underline;">Log in</a> after receiving a Delivered order to leave a verified review.</p>';
      } else {
        reviewFormContainer.innerHTML = '';
      }

      if (!data.reviews.length) {
        reviewsList.innerHTML = '<p class="muted">Be the first verified buyer to review this fragrance.</p>';
      } else {
        reviewsList.innerHTML = data.reviews
          .map(
            (r) => `
            <div style="border-top:1px solid var(--surface-alt); padding:0.9rem 0;">
              <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:0.5rem;">
                <strong>${escapeHtml(r.customer_name)}</strong>
                <span class="muted" style="font-size:0.8rem;">${escapeHtml(r.created_at)}</span>
              </div>
              <div class="stars" style="margin:0.2rem 0;">${renderStars(r.rating)}</div>
              ${r.comment ? `<p style="margin:0.25rem 0 0;">${r.comment}</p>` : ''}
            </div>
          `
          )
          .join('');
      }
    } catch (err) {
      reviewsList.innerHTML = `<p class="muted">${escapeHtml(err.message)}</p>`;
    }
  }

  initLayout('catalog').then(loadPerfume);
})();
