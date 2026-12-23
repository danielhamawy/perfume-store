(function () {
  const cartRoot = document.getElementById('cart-root');
  const wishlistRoot = document.getElementById('wishlist-root');

  async function loadCart() {
    try {
      const data = await apiFetch('/api/cart');
      const cart = data.cart;
      setGuestCartFromServer(cart);
      updateCartBadge(cart.item_count);
      renderCart(cart);
    } catch (err) {
      cartRoot.innerHTML = `<div class="empty-state"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  function renderCart(cart) {
    if (!cart.items.length) {
      cartRoot.innerHTML = `
        <div class="empty-state">
          <h3>Your shopping cart is empty</h3>
          <p class="muted">Explore our collection or take the Scent Finder Quiz to discover your match.</p>
          <div style="display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap;">
            <a class="btn btn-primary" href="/">Browse Catalog</a>
            <a class="btn btn-gold" href="/quiz.html">Take Scent Quiz</a>
          </div>
        </div>
      `;
      return;
    }

    const subtotal = Number(cart.subtotal);
    const shipping = Number(cart.shipping_fee);
    const estimatedTotal = subtotal + shipping;
    const isLoggedInCustomer = window.currentUser && window.currentUser.role === 'CUSTOMER';

    cartRoot.innerHTML = `
      <div class="two-col">
        <div class="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>Perfume</th>
                <th>Price</th>
                <th>Quantity</th>
                <th>Line Total</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${cart.items
                .map(
                  (item) => `
                  <tr>
                    <td>
                      <div style="display:flex; align-items:center; gap:0.75rem;">
                        <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}"
                          style="width:48px; height:58px; object-fit:cover; border-radius:4px;">
                        <div>
                          <a href="/perfume.html?id=${item.perfume_id}" style="font-weight:600;">${escapeHtml(item.name)}</a>
                          <div class="muted" style="font-size:0.8rem;">
                            ${escapeHtml(item.brand)} &bull; ${escapeHtml(item.concentration)} &bull; ${item.stock_qty} in stock
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>${formatCurrency(item.unit_price)}</td>
                    <td>
                      <div style="display:flex; align-items:center; gap:0.35rem;">
                        <button class="btn btn-outline btn-sm" type="button" data-qty-dec="${item.perfume_id}"
                          data-current="${item.quantity}">-</button>
                        <input class="input" type="number" min="1" max="${item.stock_qty}" value="${item.quantity}"
                          data-qty-input="${item.perfume_id}" style="width:62px; text-align:center;" aria-label="Quantity">
                        <button class="btn btn-outline btn-sm" type="button" data-qty-inc="${item.perfume_id}"
                          data-current="${item.quantity}" data-max="${item.stock_qty}">+</button>
                      </div>
                    </td>
                    <td><strong>${formatCurrency(item.line_total)}</strong></td>
                    <td>
                      <button class="btn btn-outline btn-sm" type="button" data-remove-cart="${item.perfume_id}">Remove</button>
                    </td>
                  </tr>
                `
                )
                .join('')}
            </tbody>
          </table>
        </div>

        <div class="panel">
          <h3 style="margin-top:0;">Order Summary</h3>
          <div class="summary-row">
            <span>Subtotal (${cart.item_count} item${cart.item_count === 1 ? '' : 's'})</span>
            <span>${formatCurrency(subtotal)}</span>
          </div>
          <div class="summary-row">
            <span>Standard Shipping</span>
            <span>${shipping === 0 ? 'Free ($100+ order)' : formatCurrency(shipping)}</span>
          </div>
          <div class="summary-row summary-total">
            <span>Estimated Total</span>
            <span>${formatCurrency(estimatedTotal)}</span>
          </div>
          <p class="muted" style="font-size:0.82rem; margin:0.65rem 0 1.1rem;">
            ${subtotal >= 100 ? 'You qualify for complimentary shipping.' : `Add ${formatCurrency(100 - subtotal)} more for free shipping.`}
          </p>
          ${
            isLoggedInCustomer
              ? `<a class="btn btn-primary" href="/checkout.html" style="width:100%;">Proceed to Checkout</a>`
              : `<a class="btn btn-primary" href="/login.html?redirect=/checkout.html" style="width:100%;">Log In to Checkout</a>`
          }
        </div>
      </div>
    `;
  }

  async function updateCartQuantity(perfumeId, quantity) {
    try {
      const res = await apiFetch(`/api/cart/items/${perfumeId}`, {
        method: 'PUT',
        body: { quantity }
      });
      setGuestCartFromServer(res.cart);
      updateCartBadge(res.cart.item_count);
      renderCart(res.cart);
    } catch (err) {
      showToast(err.message, 'error');
      await loadCart();
    }
  }

  cartRoot.addEventListener('click', async (e) => {
    const dec = e.target.closest('[data-qty-dec]');
    if (dec) {
      const id = Number(dec.dataset.qtyDec);
      const next = Number(dec.dataset.current) - 1;
      await updateCartQuantity(id, next);
      return;
    }

    const inc = e.target.closest('[data-qty-inc]');
    if (inc) {
      const id = Number(inc.dataset.qtyInc);
      const next = Number(inc.dataset.current) + 1;
      await updateCartQuantity(id, next);
      return;
    }

    const rem = e.target.closest('[data-remove-cart]');
    if (rem) {
      const id = Number(rem.dataset.removeCart);
      try {
        const res = await apiFetch(`/api/cart/items/${id}`, { method: 'DELETE' });
        setGuestCartFromServer(res.cart);
        updateCartBadge(res.cart.item_count);
        renderCart(res.cart);
        showToast('Item removed from cart.');
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  cartRoot.addEventListener('change', async (e) => {
    const input = e.target.closest('[data-qty-input]');
    if (!input) return;
    const id = Number(input.dataset.qtyInput);
    const val = Number(input.value);
    await updateCartQuantity(id, val);
  });

  async function loadWishlist() {
    if (!window.currentUser) {
      wishlistRoot.innerHTML = `
        <div class="empty-state">
          <p class="muted">Log in as a customer to save and manage your personal fragrance Wishlist.</p>
          <a class="btn btn-outline" href="/login.html?redirect=/cart.html">Log In</a>
        </div>
      `;
      return;
    }

    if (window.currentUser.role !== 'CUSTOMER') {
      wishlistRoot.innerHTML = '<p class="muted">Wishlist is available for customer accounts.</p>';
      return;
    }

    try {
      const data = await apiFetch('/api/wishlist');
      renderWishlist(data.items || []);
    } catch (err) {
      wishlistRoot.innerHTML = `<p class="muted">${escapeHtml(err.message)}</p>`;
    }
  }

  function renderWishlist(items) {
    if (!items.length) {
      wishlistRoot.innerHTML = `
        <div class="empty-state">
          <p class="muted">Your wishlist is empty. Tap the heart icon on any perfume to save it here.</p>
        </div>
      `;
      return;
    }

    wishlistRoot.innerHTML = `
      <div class="perfume-grid">
        ${items
          .map((p) => {
            const outOfStock = Number(p.stock_qty) <= 0;
            return `
              <article class="card">
                <div class="perfume-card-img">
                  <a href="/perfume.html?id=${p.perfume_id}">
                    <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}">
                  </a>
                </div>
                <div class="perfume-card-body">
                  <div class="card-top-row">
                    <span class="brand-label">${escapeHtml(p.brand)}</span>
                    <span class="badge badge-conc">${escapeHtml(p.concentration)}</span>
                  </div>
                  <h3 class="perfume-title"><a href="/perfume.html?id=${p.perfume_id}">${escapeHtml(p.name)}</a></h3>
                  <div>${stockBadgeHtml(p.stock_qty)}</div>
                  <div class="price-tag">${formatCurrency(p.price)}</div>
                  <div style="display:flex; gap:0.5rem; margin-top:auto; padding-top:0.5rem;">
                    <button class="btn btn-primary btn-sm" type="button" style="flex:1;"
                      data-move-cart="${p.perfume_id}" ${outOfStock ? 'disabled' : ''}>
                      ${outOfStock ? 'Out of Stock' : 'Move to Cart'}
                    </button>
                    <button class="btn btn-outline btn-sm" type="button" data-remove-wish="${p.perfume_id}">Remove</button>
                  </div>
                </div>
              </article>
            `;
          })
          .join('')}
      </div>
    `;
  }

  wishlistRoot.addEventListener('click', async (e) => {
    const moveBtn = e.target.closest('[data-move-cart]');
    if (moveBtn) {
      const id = Number(moveBtn.dataset.moveCart);
      try {
        const res = await apiFetch(`/api/wishlist/${id}/move-to-cart`, { method: 'POST' });
        setGuestCartFromServer(res.cart);
        updateCartBadge(res.cart.item_count);
        renderCart(res.cart);
        renderWishlist(res.items || []);
        showToast(res.message, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
      return;
    }

    const remBtn = e.target.closest('[data-remove-wish]');
    if (remBtn) {
      const id = Number(remBtn.dataset.removeWish);
      try {
        const res = await apiFetch('/api/wishlist/toggle', {
          method: 'POST',
          body: { perfume_id: id }
        });
        showToast(res.message);
        await loadWishlist();
      } catch (err) {
        showToast(err.message, 'error');
      }
    }
  });

  initLayout('cart').then(async () => {
    await loadCart();
    await loadWishlist();
  });
})();
