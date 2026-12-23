const GUEST_CART_KEY = 'maison_scent_guest_cart';

const CONCENTRATION_HELP = {
  Parfum: 'Extrait de Parfum (20–30% aromatic oil): deepest, longest-lasting intensity.',
  EDP: 'Eau de Parfum (15–20% aromatic oil): rich, balanced all-day projection.',
  EDT: 'Eau de Toilette (5–15% aromatic oil): crisp, airy, ideal for daytime wear.',
  EDC: 'Eau de Cologne (2–4% aromatic oil): light, refreshing splash of citrus and herbs.'
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatCurrency(amount) {
  return `$${Number(amount || 0).toFixed(2)}`;
}

function renderStars(avg) {
  const num = Math.round(Number(avg || 0));
  return '★'.repeat(num) + '☆'.repeat(Math.max(0, 5 - num));
}

function stockBadgeHtml(stockQty) {
  const qty = Number(stockQty);
  if (qty <= 0) {
    return '<span class="badge badge-out-stock">Out of Stock</span>';
  }
  if (qty <= 5) {
    return `<span class="badge badge-low-stock">Low Stock (${qty})</span>`;
  }
  return '<span class="badge badge-in-stock">In Stock</span>';
}

function statusBadgeHtml(status) {
  const key = String(status || '').toLowerCase();
  const cls =
    key === 'pending'
      ? 'badge-pending'
      : key === 'shipped'
      ? 'badge-shipped'
      : key === 'delivered'
      ? 'badge-delivered'
      : 'badge-cancelled';
  return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
}

function showToast(message, type = 'default') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3400);
}

async function apiFetch(url, options = {}) {
  const config = {
    credentials: 'same-origin',
    ...options
  };
  if (config.body && !(config.body instanceof FormData) && typeof config.body === 'object') {
    config.headers = {
      'Content-Type': 'application/json',
      ...(config.headers || {})
    };
    config.body = JSON.stringify(config.body);
  }
  const res = await fetch(url, config);
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function getGuestCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(GUEST_CART_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function setGuestCartFromServer(cartObj) {
  if (!cartObj || !Array.isArray(cartObj.items)) return;
  const slim = cartObj.items.map((i) => ({ perfume_id: i.perfume_id, quantity: i.quantity }));
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(slim));
}

function clearGuestCart() {
  localStorage.removeItem(GUEST_CART_KEY);
}

async function syncGuestCartIfNeeded() {
  const guestItems = getGuestCart();
  if (!guestItems.length) return;
  try {
    const res = await apiFetch('/api/cart/sync', {
      method: 'POST',
      body: { items: guestItems }
    });
    if (res && res.cart) {
      updateCartBadge(res.cart.item_count);
    }
  } catch (_) {
    // Ignore sync errors for non-cart roles
  }
}

function updateCartBadge(count) {
  const badge = document.getElementById('nav-cart-count');
  if (badge) {
    badge.textContent = String(Number(count || 0));
  }
}

async function initLayout(activeNav = '') {
  const header = document.getElementById('site-header');
  if (!header) return;

  let authState = { user: null, cart_count: 0 };
  try {
    authState = await apiFetch('/api/auth/me');
    if (!authState.user && authState.cart_count === 0 && getGuestCart().length > 0) {
      await syncGuestCartIfNeeded();
      authState = await apiFetch('/api/auth/me');
    }
  } catch (_) {
    // Keep default guest state
  }

  window.currentUser = authState.user;
  const isAdmin = authState.user && authState.user.role === 'ADMIN';
  const isCustomer = authState.user && authState.user.role === 'CUSTOMER';

  const accountLinks = isAdmin
    ? `<a class="nav-link ${activeNav === 'admin' ? 'active' : ''}" href="/admin">Admin Dashboard</a>
       <span class="nav-user-pill">${escapeHtml(authState.user.full_name)}</span>
       <button class="btn btn-outline btn-sm" id="nav-logout-btn" type="button">Log Out</button>`
    : isCustomer
    ? `<a class="nav-link ${activeNav === 'orders' ? 'active' : ''}" href="/orders.html">My Orders</a>
       <span class="nav-user-pill">${escapeHtml(authState.user.full_name)}</span>
       <button class="btn btn-outline btn-sm" id="nav-logout-btn" type="button">Log Out</button>`
    : `<a class="nav-link ${activeNav === 'login' ? 'active' : ''}" href="/login.html">Log In / Register</a>`;

  header.innerHTML = `
    <div class="container">
      <nav class="navbar" aria-label="Primary navigation">
        <a class="brand-logo" href="/">
          <strong>MAISON SCENT</strong>
          <span>Fine Fragrance Atelier</span>
        </a>
        <form class="nav-search" id="nav-search-form" role="search">
          <input type="search" id="nav-search-input" placeholder="Search notes, brand, perfume..." aria-label="Search perfumes">
          <button type="submit">Search</button>
        </form>
        <div class="nav-links">
          <a class="nav-link ${activeNav === 'catalog' ? 'active' : ''}" href="/">Catalog</a>
          <a class="nav-link ${activeNav === 'quiz' ? 'active' : ''}" href="/quiz.html">Scent Quiz</a>
          ${!isAdmin ? `<a class="nav-link ${activeNav === 'wishlist' ? 'active' : ''}" href="/cart.html#wishlist">Wishlist</a>` : ''}
          ${!isAdmin ? `<a class="nav-link ${activeNav === 'cart' ? 'active' : ''}" href="/cart.html">Cart <span class="badge-count" id="nav-cart-count">${Number(authState.cart_count || 0)}</span></a>` : ''}
          ${accountLinks}
        </div>
      </nav>
    </div>
  `;

  const searchForm = document.getElementById('nav-search-form');
  const searchInput = document.getElementById('nav-search-input');
  const params = new URLSearchParams(window.location.search);
  if (params.get('q')) {
    searchInput.value = params.get('q');
  }
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (window.location.pathname === '/' || window.location.pathname === '/index.html') {
      const catalogKeyword = document.getElementById('filter-keyword');
      if (catalogKeyword) {
        catalogKeyword.value = q;
        catalogKeyword.dispatchEvent(new Event('input'));
        return;
      }
    }
    window.location.href = q ? `/?q=${encodeURIComponent(q)}` : '/';
  });

  const logoutBtn = document.getElementById('nav-logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try {
        await apiFetch('/api/auth/logout', { method: 'POST' });
        clearGuestCart();
        window.location.href = '/';
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.innerHTML = `
      <div class="container" style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:0.75rem;">
        <span><strong>Maison Scent</strong> — Release 1.0 Perfume Store Web Application</span>
        <span>Complimentary shipping on orders $100+ &bull; Flammable fragrance safety notices included</span>
      </div>
    `;
  }

  return authState;
}
