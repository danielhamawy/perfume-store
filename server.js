const path = require('path');
const express = require('express');
const session = require('express-session');
const multer = require('multer');

const { initDatabase } = require('./database/initDb');
const { attachUser, requireAdminPage } = require('./middleware/auth');
const { UPLOADS_DIR } = require('./middleware/upload');

const authRoutes = require('./routes/authRoutes');
const perfumeRoutes = require('./routes/perfumeRoutes');
const cartRoutes = require('./routes/cartRoutes');
const wishlistRoutes = require('./routes/wishlistRoutes');
const orderRoutes = require('./routes/orderRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const adminRoutes = require('./routes/adminRoutes');

initDatabase();

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'maison-scent-dev-session-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24 // 24 hours
    }
  })
);

app.use(attachUser);

// Serve uploaded perfume bottle images locally from /uploads
app.use('/uploads', express.static(UPLOADS_DIR));

// Protect Admin Dashboard HTML route before static serving (REQ-ADM-1 -> HTTP 403)
app.get(['/admin', '/admin.html'], requireAdminPage, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Tier 1: Frontend static files
app.use(express.static(path.join(__dirname, 'public')));

// Tier 2: REST API endpoints
app.use('/api/auth', authRoutes);
app.use('/api', perfumeRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api', orderRoutes);
app.use('/api', reviewRoutes);
app.use('/api/admin', adminRoutes);

// Handle unknown /api routes cleanly
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Centralized error handler (including Multer file upload validation errors)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Image size must not exceed 2 MB.' });
    }
    return res.status(400).json({ error: err.message });
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error('[Server Error]', err);
  }
  res.status(status).json({ error: err.message || 'Internal server error.' });
});

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Maison Scent Perfume Store running at http://localhost:${PORT}`);
  });
}

module.exports = app;
