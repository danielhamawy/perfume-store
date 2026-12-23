const User = require('../models/User');
const Customer = require('../models/Customer');
const StoreAdmin = require('../models/StoreAdmin');

/**
 * Hydrates req.user as either a StoreAdmin or Customer (with ShoppingCart)
 * whenever a valid server-side session exists.
 */
function attachUser(req, res, next) {
  try {
    if (req.session && req.session.userId) {
      const row = User.findRowById(req.session.userId);
      if (row) {
        if (row.role === 'ADMIN') {
          req.user = StoreAdmin.fromRow(row);
        } else {
          req.user = Customer.fromRow(row, req.session.cart || []);
        }
      } else {
        delete req.session.userId;
        delete req.session.role;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Ensures any authenticated user is logged in (HTTP 401 otherwise).
 */
function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  next();
}

/**
 * Ensures the caller is an authenticated CUSTOMER (REQ-ACC-4, REQ-CHK-1).
 */
function requireCustomer(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Please log in as a customer to continue.' });
  }
  if (req.user.role !== 'CUSTOMER') {
    return res.status(403).json({ error: 'Forbidden: Customer account required.' });
  }
  next();
}

/**
 * Ensures ALL /api/admin/* endpoints verify role = ADMIN
 * and return HTTP 403 Forbidden to non-admin users (REQ-ADM-1).
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Forbidden: Admin access required.' });
  }
  next();
}

/**
 * Protects /admin and /admin.html page requests with HTTP 403 Forbidden (UC-04 1a, REQ-ADM-1).
 */
function requireAdminPage(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return res.status(403).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>403 Forbidden — Maison Scent</title>
  <link rel="stylesheet" href="/css/styles.css">
</head>
<body>
  <main class="container" style="padding: 4rem 1.5rem; text-align: center; max-width: 560px;">
    <p class="eyebrow">HTTP 403</p>
    <h1 style="margin: 0.5rem 0 1rem;">Forbidden — Admin Access Required</h1>
    <p style="color: var(--muted); margin-bottom: 1.5rem;">
      You do not have administrator permissions to view the Admin Dashboard.
    </p>
    <div style="display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap;">
      <a class="btn btn-primary" href="/">Return to Storefront</a>
      <a class="btn btn-outline" href="/login.html?redirect=/admin">Log In</a>
    </div>
  </main>
</body>
</html>`);
  }
  next();
}

module.exports = {
  attachUser,
  requireAuth,
  requireCustomer,
  requireAdmin,
  requireAdminPage
};
