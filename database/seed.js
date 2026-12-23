const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { getDb, closeDb } = require('../config/database');
const { initDatabase } = require('./initDb');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

const CATEGORY_COLORS = {
  Woody: { liquid: '#8B5E3C', accent: '#D4AF7A', glass: '#F5EFE6' },
  Floral: { liquid: '#C97B84', accent: '#E8C5B0', glass: '#FDF5F5' },
  Fresh: { liquid: '#6BA39E', accent: '#BFD8D2', glass: '#F2F8F7' },
  Oriental: { liquid: '#9A6B32', accent: '#DFB977', glass: '#FBF6EC' }
};

function createBottleSvg(perfume, categoryName) {
  const palette = CATEGORY_COLORS[categoryName] || CATEGORY_COLORS.Woody;
  const safeBrand = perfume.brand.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const safeName = perfume.name.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const safeConc = perfume.concentration;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 440" width="360" height="440">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FAF8F5"/>
      <stop offset="100%" stop-color="#EFE9E0"/>
    </linearGradient>
    <linearGradient id="liq" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.accent}" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="${palette.liquid}" stop-opacity="0.92"/>
    </linearGradient>
  </defs>
  <rect width="360" height="440" fill="url(#bg)"/>
  <ellipse cx="180" cy="390" rx="88" ry="12" fill="#D6CEC2" opacity="0.55"/>
  <!-- Cap -->
  <rect x="150" y="54" width="60" height="44" rx="4" fill="#1C1917"/>
  <rect x="156" y="58" width="12" height="36" rx="2" fill="#3B3531" opacity="0.5"/>
  <!-- Collar -->
  <rect x="160" y="98" width="40" height="18" fill="#B6945A"/>
  <!-- Glass Bottle Outer -->
  <rect x="92" y="116" width="176" height="264" rx="18" fill="${palette.glass}" stroke="#C9BFA9" stroke-width="2.5"/>
  <!-- Fragrance Liquid -->
  <rect x="102" y="156" width="156" height="214" rx="12" fill="url(#liq)"/>
  <!-- Glass Highlight -->
  <rect x="106" y="128" width="14" height="236" rx="7" fill="#FFFFFF" opacity="0.32"/>
  <!-- Label -->
  <rect x="118" y="192" width="124" height="128" rx="4" fill="#FAF8F5" stroke="#9A7B4F" stroke-width="1.4"/>
  <text x="180" y="220" text-anchor="middle" font-family="Georgia, serif" font-size="10" letter-spacing="2" fill="#78716C">${safeBrand.toUpperCase()}</text>
  <line x1="145" y1="230" x2="215" y2="230" stroke="#9A7B4F" stroke-width="0.8"/>
  <text x="180" y="258" text-anchor="middle" font-family="Georgia, serif" font-size="14" font-weight="bold" fill="#1C1917">${safeName}</text>
  <text x="180" y="286" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" letter-spacing="1.5" fill="#9A7B4F">${safeConc}</text>
  <text x="180" y="306" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" fill="#78716C">50 ml / 1.7 fl.oz</text>
</svg>`;
}

const CATEGORIES = [
  {
    category_name: 'Woody',
    description: 'Warm cedarwood, sandalwood, vetiver, and earthy forest resins.'
  },
  {
    category_name: 'Floral',
    description: 'Luminous rose, jasmine, iris, and delicate white blossom accords.'
  },
  {
    category_name: 'Fresh',
    description: 'Crisp citrus, marine sea salt, green tea, and aromatic herbs.'
  },
  {
    category_name: 'Oriental',
    description: 'Rich amber, smoky oud, Madagascar vanilla, and warm spices.'
  }
];

const PERFUMES = [
  // Woody (5)
  {
    slug: 'cedar-noir',
    category: 'Woody',
    name: 'Cedar Noir',
    brand: 'Maison Aurele',
    concentration: 'EDP',
    scent_notes: {
      top: ['Black Pepper', 'Bergamot'],
      heart: ['Atlas Cedar', 'Cypress'],
      base: ['Vetiver', 'Smoked Amber']
    },
    price: 128.00,
    stock_qty: 16,
    allergens: 'Alcohol Denat., Parfum, Limonene, Linalool, Coumarin.'
  },
  {
    slug: 'sandalwood-veil',
    category: 'Woody',
    name: 'Sandalwood Veil',
    brand: 'Atelier Vesper',
    concentration: 'Parfum',
    scent_notes: {
      top: ['Cardamom', 'Violet Leaf'],
      heart: ['Mysore Sandalwood', 'Orris Root'],
      base: ['Cashmere Wood', 'White Musk']
    },
    price: 168.00,
    stock_qty: 4, // Low stock
    allergens: 'Alcohol Denat., Parfum, Farnesol, Linalool, Eugenol.'
  },
  {
    slug: 'vetiver-reserve',
    category: 'Woody',
    name: 'Vetiver Reserve',
    brand: 'Maison Aurele',
    concentration: 'EDT',
    scent_notes: {
      top: ['Grapefruit', 'Pink Pepper'],
      heart: ['Haitian Vetiver', 'Nutmeg'],
      base: ['Oakmoss', 'Dry Cedar']
    },
    price: 88.00,
    stock_qty: 20,
    allergens: 'Alcohol Denat., Parfum, Limonene, Citral, Evernia Prunastri.'
  },
  {
    slug: 'cypress-mist',
    category: 'Woody',
    name: 'Cypress Mist',
    brand: 'Nordic Botanica',
    concentration: 'EDC',
    scent_notes: {
      top: ['Juniper Berry', 'Pine Needle'],
      heart: ['Blue Cypress', 'Clary Sage'],
      base: ['Silver Birch', 'Moss']
    },
    price: 58.00,
    stock_qty: 0, // Out of stock for REQ-CAT-5 verification
    allergens: 'Alcohol Denat., Parfum, Limonene, Linalool.'
  },
  {
    slug: 'amberwood-ember',
    category: 'Woody',
    name: 'Amberwood Ember',
    brand: 'Solstice House',
    concentration: 'EDP',
    scent_notes: {
      top: ['Saffron', 'Elemi'],
      heart: ['Guaiac Wood', 'Roasted Tonka'],
      base: ['Patchouli', 'Benzoin']
    },
    price: 136.00,
    stock_qty: 11,
    allergens: 'Alcohol Denat., Parfum, Coumarin, Benzyl Benzoate.'
  },

  // Floral (4)
  {
    slug: 'rose-imperial',
    category: 'Floral',
    name: 'Rose Imperial',
    brand: 'Maison Lumiere',
    concentration: 'Parfum',
    scent_notes: {
      top: ['Lychee', 'Pink Pepper'],
      heart: ['Damask Rose', 'Peony'],
      base: ['White Suede', 'Musk']
    },
    price: 175.00,
    stock_qty: 9,
    allergens: 'Alcohol Denat., Parfum, Citronellol, Geraniol, Linalool.'
  },
  {
    slug: 'jasmine-nocturne',
    category: 'Floral',
    name: 'Jasmine Nocturne',
    brand: 'Atelier Vesper',
    concentration: 'EDP',
    scent_notes: {
      top: ['Mandarin', 'Pear Blossom'],
      heart: ['Sambac Jasmine', 'Tuberose'],
      base: ['Creamy Sandalwood', 'Vanilla Bean']
    },
    price: 118.00,
    stock_qty: 14,
    allergens: 'Alcohol Denat., Parfum, Benzyl Salicylate, Linalool, Eugenol.'
  },
  {
    slug: 'neroli-bloom',
    category: 'Floral',
    name: 'Neroli Bloom',
    brand: 'Vallee dOr',
    concentration: 'EDT',
    scent_notes: {
      top: ['Bitter Orange', 'Petitgrain'],
      heart: ['Orange Blossom', 'Neroli'],
      base: ['Ambrette Seed', 'Soft Cedar']
    },
    price: 78.00,
    stock_qty: 3, // Low stock
    allergens: 'Alcohol Denat., Parfum, Linalool, Limonene, Geraniol.'
  },
  {
    slug: 'iris-poudre',
    category: 'Floral',
    name: 'Iris Poudre',
    brand: 'Maison Lumiere',
    concentration: 'EDP',
    scent_notes: {
      top: ['Angelica', 'Bergamot'],
      heart: ['Florentine Iris', 'Violet'],
      base: ['Heliotrope', 'Clean Musk']
    },
    price: 124.00,
    stock_qty: 12,
    allergens: 'Alcohol Denat., Parfum, Alpha-Isomethyl Ionone, Coumarin.'
  },

  // Fresh (5)
  {
    slug: 'bergamot-soleil',
    category: 'Fresh',
    name: 'Bergamot Soleil',
    brand: 'Vallee dOr',
    concentration: 'EDT',
    scent_notes: {
      top: ['Calabrian Bergamot', 'Amalfi Lemon'],
      heart: ['White Tea', 'Verbena'],
      base: ['Driftwood', 'Sheer Musk']
    },
    price: 74.00,
    stock_qty: 22,
    allergens: 'Alcohol Denat., Parfum, Limonene, Citral, Linalool.'
  },
  {
    slug: 'azure-sea-salt',
    category: 'Fresh',
    name: 'Azure Sea Salt',
    brand: 'Nordic Botanica',
    concentration: 'EDC',
    scent_notes: {
      top: ['Sea Salt', 'Lime Zest'],
      heart: ['Coastal Sage', 'Water Lily'],
      base: ['Mineral Amber', 'Cedar']
    },
    price: 54.00,
    stock_qty: 18,
    allergens: 'Alcohol Denat., Parfum, Limonene, Benzyl Salicylate.'
  },
  {
    slug: 'mint-basil-tonic',
    category: 'Fresh',
    name: 'Mint Basil Tonic',
    brand: 'Vallee dOr',
    concentration: 'EDC',
    scent_notes: {
      top: ['Crushed Mint', 'Green Mandarin'],
      heart: ['Sweet Basil', 'Cardamom'],
      base: ['Vetiver', 'White Wood']
    },
    price: 52.00,
    stock_qty: 15,
    allergens: 'Alcohol Denat., Parfum, Limonene, Citral, Eugenol.'
  },
  {
    slug: 'fig-verger',
    category: 'Fresh',
    name: 'Fig Verger',
    brand: 'Nordic Botanica',
    concentration: 'EDT',
    scent_notes: {
      top: ['Crushed Fig Leaf', 'Galbanum'],
      heart: ['Green Fig', 'Coconut Milk'],
      base: ['Blonde Cedar', 'Tonka']
    },
    price: 84.00,
    stock_qty: 5, // Low stock
    allergens: 'Alcohol Denat., Parfum, Linalool, Coumarin.'
  },
  {
    slug: 'citrus-verve',
    category: 'Fresh',
    name: 'Citrus Verve',
    brand: 'Solstice House',
    concentration: 'EDP',
    scent_notes: {
      top: ['Blood Orange', 'Yuzu'],
      heart: ['Ginger', 'Rosemary'],
      base: ['Crisp Amber', 'Vetiver']
    },
    price: 96.00,
    stock_qty: 13,
    allergens: 'Alcohol Denat., Parfum, Limonene, Citral, Geraniol.'
  },

  // Oriental (4)
  {
    slug: 'velvet-oud',
    category: 'Oriental',
    name: 'Velvet Oud',
    brand: 'Maison Aurele',
    concentration: 'Parfum',
    scent_notes: {
      top: ['Saffron', 'Nutmeg'],
      heart: ['Agarwood Oud', 'Turkish Rose'],
      base: ['Labdanum', 'Dark Vanilla']
    },
    price: 195.00,
    stock_qty: 2, // Low stock
    allergens: 'Alcohol Denat., Parfum, Citronellol, Eugenol, Linalool.'
  },
  {
    slug: 'amber-sultane',
    category: 'Oriental',
    name: 'Amber Sultane',
    brand: 'Solstice House',
    concentration: 'EDP',
    scent_notes: {
      top: ['Coriander', 'Cinnamon Bark'],
      heart: ['Golden Amber', 'Myrrh'],
      base: ['Benzoin', 'Madagascar Vanilla']
    },
    price: 142.00,
    stock_qty: 10,
    allergens: 'Alcohol Denat., Parfum, Cinnamal, Coumarin, Benzyl Benzoate.'
  },
  {
    slug: 'spiced-vanilla-elixir',
    category: 'Oriental',
    name: 'Spiced Vanilla Elixir',
    brand: 'Atelier Vesper',
    concentration: 'EDP',
    scent_notes: {
      top: ['Pink Pepper', 'Rum Accord'],
      heart: ['Bourbon Vanilla', 'Clove'],
      base: ['Tonka Bean', 'Sandalwood']
    },
    price: 115.00,
    stock_qty: 17,
    allergens: 'Alcohol Denat., Parfum, Coumarin, Eugenol, Limonene.'
  },
  {
    slug: 'incense-mystique',
    category: 'Oriental',
    name: 'Incense Mystique',
    brand: 'Maison Lumiere',
    concentration: 'Parfum',
    scent_notes: {
      top: ['Black Cardamom', 'Plum'],
      heart: ['Olibanum Incense', 'Leather'],
      base: ['Patchouli', 'Smoky Amber']
    },
    price: 162.00,
    stock_qty: 8,
    allergens: 'Alcohol Denat., Parfum, Limonene, Eugenol, Benzyl Alcohol.'
  }
];

function seedDatabase() {
  const db = getDb();
  initDatabase(db);

  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  // Clean up non-seed uploaded test images only if --reset is passed
  if (process.argv.includes('--reset')) {
    for (const file of fs.readdirSync(UPLOADS_DIR)) {
      if (!file.startsWith('seed-')) {
        fs.unlinkSync(path.join(UPLOADS_DIR, file));
      }
    }
  }

  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec(`
    DELETE FROM reviews;
    DELETE FROM order_items;
    DELETE FROM orders;
    DELETE FROM perfumes;
    DELETE FROM categories;
    DELETE FROM promo_codes;
    DELETE FROM users;
    DELETE FROM sqlite_sequence;
  `);
  db.exec('PRAGMA foreign_keys = ON;');

  // 1. Seed 4 Categories
  const insertCategory = db.prepare(
    'INSERT INTO categories (category_name, description, is_active) VALUES (?, ?, 1)'
  );
  const categoryIds = {};
  for (const cat of CATEGORIES) {
    const info = insertCategory.run(cat.category_name, cat.description);
    categoryIds[cat.category_name] = Number(info.lastInsertRowid);
  }

  // 2. Seed 18 Perfumes + local SVG bottle images in /uploads
  const insertPerfume = db.prepare(`
    INSERT INTO perfumes
      (category_id, name, brand, concentration, scent_notes, price, stock_qty, image_url, allergens, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  for (const p of PERFUMES) {
    const filename = `seed-${p.slug}.svg`;
    const filePath = path.join(UPLOADS_DIR, filename);
    fs.writeFileSync(filePath, createBottleSvg(p, p.category), 'utf8');

    insertPerfume.run(
      categoryIds[p.category],
      p.name,
      p.brand,
      p.concentration,
      JSON.stringify(p.scent_notes),
      p.price,
      p.stock_qty,
      `/uploads/${filename}`,
      p.allergens
    );
  }

  // 3. Seed 2 Promo Codes
  const insertPromo = db.prepare(
    'INSERT INTO promo_codes (code, discount_percent, is_active) VALUES (?, ?, 1)'
  );
  insertPromo.run('SCENT15', 15);
  insertPromo.run('LUXURY10', 10);

  // 4. Seed 1 Default Admin Account (and keep demo customer optional — prompt asks for 1 pre-seeded Admin account)
  const adminHash = bcrypt.hashSync('Admin1234!', 10);
  db.prepare(`
    INSERT INTO users (full_name, email, password_hash, role, address, wishlist_ids)
    VALUES (?, ?, ?, 'ADMIN', ?, '[]')
  `).run('Store Administrator', 'admin@perfumestore.com', adminHash, 'Headquarters');

  console.log(`Seeded ${CATEGORIES.length} categories, ${PERFUMES.length} perfumes, 2 promo codes, and 1 admin account.`);
}

if (require.main === module) {
  try {
    seedDatabase();
  } finally {
    closeDb();
  }
}

module.exports = { seedDatabase };
