# Maison Scent — Perfume Store Web Application

Academic Phase 3 implementation of the **Perfume Store Web Application** strictly aligned with the Phase 1 Software Requirements Specification (SRS v1.0) and Phase 2 UML Class Diagram & System Architecture.

---

## 1. Project Overview

Maison Scent is a self-contained, monolithic three-tier online fragrance store supporting:
- **Guest & Customer Discovery:** Perfume catalog with keyword search (`name`, `brand`, `scent_notes`), multi-filter browsing (`category`, `concentration`, price range), visual 3-tier Olfactory Scent Pyramids, allergen/flammability safety notices, and a 4-question Scent Finder Quiz returning up to 3 in-stock recommendations.
- **Shopping Cart & Wishlist:** Live stock-validated cart quantities, guest-to-login cart syncing, and a customer Wishlist with direct move-to-cart support.
- **Checkout & Orders:** Flat-rate shipping (`$5.00`, free for subtotals `>= $100.00`), promo codes, complimentary gift wrapping (`$0.00`) with a 200-character gift note, Cash on Delivery (COD) and Simulated Card Payment, atomic SQL transaction stock deduction, printable receipts, Pending order cancellation with automatic stock restoration, and verified-buyer reviews (Delivered orders only, XSS-escaped).
- **Admin Dashboard:** Role-protected (`/admin` and `/api/admin/*` return `403 Forbidden` to non-admins) single-screen dashboard with KPIs, low-stock alerts (`stock_qty <= 5`), perfume & category management with local bottle image uploads (`<= 2 MB`), order status updates, promo code management, and review moderation.

---

## 2. Technology Stack

- **Backend:** Node.js + Express (`express`, `express-session`, `multer`)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (Fetch API)
- **Database:** SQLite via built-in `node:sqlite` (`DatabaseSync`) with parameterized SQL queries
- **Authentication:** `bcryptjs` salted password hashing + server-side HTTP session cookies
- **Local File Storage:** `/uploads` directory for perfume bottle images (JPEG, PNG, WebP, max 2 MB)

---

## 3. Folder Structure & Responsibilities

```text
.
├── config/
│   └── database.js          # SQLite connection, WAL + foreign keys, atomic runTransaction()
├── controllers/             # Tier 2 Business Logic Layer (request validation, calls models)
│   ├── adminController.js
│   ├── authController.js
│   ├── cartController.js
│   ├── orderController.js
│   ├── perfumeController.js
│   ├── reviewController.js
│   └── wishlistController.js
├── database/
│   ├── initDb.js            # Creates the 7 SQLite tables (6 core ERD entities + promo_codes)
│   ├── seed.js              # Seeds 4 categories, 18 perfumes + SVGs, 2 promos, 1 admin
│   └── perfume_store.db     # Generated SQLite database file
├── middleware/
│   ├── auth.js              # Session user hydration and RBAC guards (401 / 403)
│   └── upload.js            # Multer config (JPEG/PNG/WebP, max 2 MB) saving to /uploads
├── models/                  # Tier 2 Data Access Layer (10 UML classes + parameterized SQL)
│   ├── Category.js
│   ├── Customer.js
│   ├── Order.js
│   ├── OrderItem.js
│   ├── Perfume.js
│   ├── PromoCode.js
│   ├── Review.js
│   ├── ShoppingCart.js
│   ├── StoreAdmin.js
│   └── User.js
├── public/                  # Tier 1 Frontend (HTML5, CSS3, Vanilla JS)
│   ├── css/styles.css
│   ├── js/
│   │   ├── admin.js
│   │   ├── auth.js
│   │   ├── cart.js
│   │   ├── catalog.js
│   │   ├── checkout.js
│   │   ├── common.js
│   │   ├── orders.js
│   │   ├── perfume.js
│   │   └── quiz.js
│   ├── admin.html
│   ├── cart.html
│   ├── checkout.html
│   ├── index.html
│   ├── login.html
│   ├── orders.html
│   ├── perfume.html
│   └── quiz.html
├── routes/                  # Tier 2 REST endpoint definitions
│   ├── adminRoutes.js
│   ├── authRoutes.js
│   ├── cartRoutes.js
│   ├── orderRoutes.js
│   ├── perfumeRoutes.js
│   ├── reviewRoutes.js
│   └── wishlistRoutes.js
├── uploads/                 # Tier 3 Local bottle image storage
├── package.json
├── README.md
└── server.js                # Express application entry point
```

---

## 4. Installation Instructions

Requires **Node.js v22.5+ (tested on Node v26)** with built-in `node:sqlite`.

```bash
npm install
```

---

## 5. Database Initialization

Creates the SQLite schema (`users`, `categories`, `perfumes`, `promo_codes`, `orders`, `order_items`, `reviews`) in `database/perfume_store.db`:

```bash
npm run init-db
```

---

## 6. Seed Instructions

Populates 4 scent categories (`Woody`, `Floral`, `Fresh`, `Oriental`), 18 perfumes with Top/Heart/Base scent pyramids and local SVG bottle images in `/uploads`, 2 promo codes (`SCENT15`, `LUXURY10`), and 1 Admin account:

```bash
npm run seed
```

To also clear any test-uploaded files from `uploads/`:

```bash
node database/seed.js --reset
```

---

## 7. How to Run the Application

```bash
npm start
```

Open your browser at **http://localhost:3000**.

---

## 8. Demo Credentials & Promo Codes

- **Admin Account:**
  - **Email:** `admin@perfumestore.com`
  - **Password:** `Admin1234!`
- **Promo Codes:**
  - `SCENT15` — 15% discount
  - `LUXURY10` — 10% discount
- **Customers:** Register any new customer account via **Log In / Register** (`/login.html?mode=register`) with a password of at least 8 characters.

---

## 9. Main API Endpoints

| Method & Path | Access | Purpose |
| :--- | :--- | :--- |
| `POST /api/auth/register` | Guest | Register a new `CUSTOMER` account (bcrypt hash) |
| `POST /api/auth/login` | Public | Authenticate user and start server-side session |
| `POST /api/auth/logout` | Authenticated | Destroy session |
| `GET /api/auth/me` | Public | Return current user and cart item count |
| `PUT /api/auth/profile` | Customer | Update `full_name` and default shipping `address` |
| `GET /api/categories` | Public | List active scent categories |
| `GET /api/perfumes` | Public | List/search/filter active perfumes |
| `GET /api/perfumes/:id` | Public | Get perfume details, scent pyramid, allergens, rating |
| `POST /api/perfumes/quiz` | Public | Return top 3 matching in-stock perfumes for quiz answers |
| `GET /api/cart` | Public | View shopping cart with live stock and subtotal |
| `POST /api/cart/items` | Public | Add perfume to cart (validates `stock_qty`) |
| `PUT /api/cart/items/:perfumeId` | Public | Update item quantity (validates `1 <= qty <= stock_qty`) |
| `DELETE /api/cart/items/:perfumeId` | Public | Remove item from cart |
| `GET /api/wishlist` | Customer | List saved wishlist perfumes |
| `POST /api/wishlist/toggle` | Customer | Add/remove perfume in wishlist |
| `POST /api/wishlist/:perfumeId/move-to-cart` | Customer | Move in-stock wishlist perfume into cart |
| `POST /api/promos/validate` | Customer | Validate promo code and preview discount |
| `POST /api/orders` | Customer | Atomic checkout (order creation + stock deduction) |
| `GET /api/orders/my` | Customer | View customer order history and receipts |
| `POST /api/orders/:id/cancel` | Customer | Cancel a `Pending` order and restore `stock_qty` |
| `GET /api/perfumes/:id/reviews` | Public | View perfume reviews and eligibility flags |
| `POST /api/perfumes/:id/reviews` | Customer | Submit verified purchase review (Delivered only, XSS-escaped) |
| `GET /api/admin/overview` | Admin (`403` otherwise) | KPIs (Revenue, Orders, Low-Stock Count) + low-stock list |
| `GET/POST/PUT/DELETE /api/admin/perfumes...` | Admin (`403` otherwise) | Perfume CRUD, stock update, archive/restore, image upload |
| `GET/POST/PUT/DELETE /api/admin/categories...` | Admin (`403` otherwise) | Category management |
| `GET/PUT /api/admin/orders...` | Admin (`403` otherwise) | View all orders and update fulfillment status |
| `GET/POST/PATCH /api/admin/promos...` | Admin (`403` otherwise) | Create and activate/deactivate promo codes |
| `GET/DELETE /api/admin/reviews...` | Admin (`403` otherwise) | View and delete inappropriate reviews |

---

## 10. Three-Tier & Closed-Layered MVC Architecture

Requests strictly follow **Tier 1 (Frontend) → Tier 2 (Business Logic: Routes & Controllers → Data Access: Models) → Tier 3 (SQLite DB & `/uploads`)**:
1. **Tier 1 (`public/`):** Uses Fetch API to call REST endpoints; never touches the database directly.
2. **Tier 2 (`routes/`, `controllers/`, `models/`):** Closed layers ensure RBAC checks, XSS escaping, promo/payment rules, and atomic transactions cannot be bypassed. Controllers delegate all SQL access to the model classes.
3. **Tier 3 (`database/`, `uploads/`):** Stores the 7 relational tables and local bottle images.

---

## 11. UML Class-to-Code Mapping & Resolved TBD Assumptions

| UML Class | File Location | Key Relationships Implemented |
| :--- | :--- | :--- |
| `User` | [models/User.js](models/User.js) | Base class with protected (`_`) fields and `login()` / `logout()` |
| `Customer` | [models/Customer.js](models/Customer.js) | Inherits `User`; owns `ShoppingCart` (`1:1` composition); wishlist, orders, reviews |
| `StoreAdmin` | [models/StoreAdmin.js](models/StoreAdmin.js) | Inherits `User`; manages perfumes, stock, orders, promos, reviews, KPIs |
| `Category` | [models/Category.js](models/Category.js) | Aggregates `Perfume` objects (`1:0..*`) |
| `Perfume` | [models/Perfume.js](models/Perfume.js) | Availability, low-stock (`<= 5`), `deductStock()`, `restoreStock()`, `calculateAvgRating()` |
| `ShoppingCart` | [models/ShoppingCart.js](models/ShoppingCart.js) | Aggregates `Perfume` items (`1:0..*`), stock-validated add/update, subtotal |
| `Order` | [models/Order.js](models/Order.js) | Composes `OrderItem` (`1:1..*`), applies `PromoCode` (`0..*:0..1`), atomic SQL transactions |
| `OrderItem` | [models/OrderItem.js](models/OrderItem.js) | Weak entity keyed by `(order_id, line_no)`, references `Perfume`, `getLineTotal()` |
| `PromoCode` | [models/PromoCode.js](models/PromoCode.js) | `isValid()`, `calculateDiscount(subtotal)` |
| `Review` | [models/Review.js](models/Review.js) | `sanitizeComment()` XSS escaping, verified Delivered purchase check |

**Resolved SRS Appendix C (TBD) Assumptions:**
- **ISS-1 (Backend Stack):** Node.js + Express + SQLite (`node:sqlite`).
- **ISS-2 (Gift Wrapping Price):** Complimentary (`$0.00`).
- **ISS-3 (Seed Catalog):** 18 perfumes across Woody, Floral, Fresh, and Oriental with real Top/Heart/Base scent notes and generated local SVG bottle illustrations in `/uploads`.
