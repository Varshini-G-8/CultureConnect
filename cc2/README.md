# 🪷 Culture Connect — Karnataka Cultural Discovery Platform

A complete full-stack web application for discovering, contributing to, and shopping at Karnataka's cultural destinations.

---

## ✅ Core Features

### For Everyone (Users)
- 🏛️ **Add new cultural places** — any logged-in user can submit a destination
- ✏️ **Edit your own places** — update details, replace cover image anytime
- 📸 **Upload & manage photos** — add new photos, delete photos you uploaded
- ⭐ **3-level rating system** — rate the **place**, individual **shops**, and individual **items**
- 🔖 **Bookmark favourites** — save places to revisit later

### For Vendors
- 🏪 **Add a shop at any cultural place** — register your business at the destination page
- 📦 **List items with prices** — add products/services with photos and pricing
- 📊 **Vendor dashboard** — manage all your shops, items and contributed places in one place
- ✏️ **Edit / delete shops and items** anytime

### For Admins
- 🔑 **Dedicated Admin Panel** — accessible via a red "Admin Panel" link in the navbar
- ✅ **Approve / reject destinations** submitted by users or vendors
- 🏪 **Approve / reject vendor shops**
- 👥 **User management** — change roles, ban/restore accounts
- ⭐ **Feature destinations** on the homepage
- ⏳ **Pending Review queue** — dedicated section for fast approvals

### UI/UX
- 🌙 **Dark / Light mode** toggle (persisted)
- 🦅 **Karnataka-inspired logo** (Gandabherunda-style emblem in saffron)
- 📱 Fully responsive, properly aligned navbar (logo left, links centred, actions right)
- 🖼️ Drag-and-drop image upload with live preview
- 💡 Lightbox photo viewer

---

## 🗂️ Project Structure

```
cc2/
├── backend/
│   ├── config/db.js                MySQL pool
│   ├── controllers/
│   │   ├── authController.js       Register/login/refresh/profile
│   │   ├── destController.js       Places, photos, shops, items, contributions
│   │   ├── reviewController.js     Place/shop/item reviews + bookmarks
│   │   └── adminController.js      Admin stats, users, destinations, shops
│   ├── middleware/
│   │   ├── auth.js                 JWT authenticate + authorize(roles)
│   │   └── upload.js               File-upload config (uses lib/multipart.js)
│   ├── lib/                        Pure Node.js web framework (no Express)
│   │   ├── app.js                  http.createServer wrapper + req/res helpers
│   │   ├── router.js               Express-Router-style route matching
│   │   ├── pathMatch.js            Path-to-regexp for :params and *
│   │   ├── bodyParser.js           JSON / urlencoded body parsing
│   │   ├── multipart.js            multipart/form-data + file upload parsing
│   │   ├── staticServe.js          Static file serving with MIME types
│   │   ├── rateLimit.js            In-memory sliding-window rate limiter
│   │   └── middleware.js           Security headers, CORS, request logger
│   ├── routes/api.js               All routes
│   ├── schema.sql                  Full schema + Karnataka seed data
│   ├── server.js
│   └── .env
│
└── frontend/
    ├── css/main.css                 Full design system, light+dark
    ├── js/app.js                    API client, Auth, Theme, helpers
    ├── index.html                   Homepage
    └── pages/
        ├── login.html
        ├── register.html
        ├── explore.html             Browse + filter
        ├── destination.html        Detail: photos, reviews, shops, items
        ├── add-place.html           Any user -> submit new cultural place
        ├── edit-place.html         Owner/admin -> edit a place
        ├── vendor.html              Vendor dashboard (shops/items/places)
        ├── admin.html               Admin panel
        └── profile.html             User profile, contributions, bookmarks
```

> **Backend framework:** the API server is built entirely on Node's built-in
> `http` module — there is no Express, Connect, or any HTTP framework
> dependency. `backend/lib/` contains a small, purpose-built router, body
> parser, multipart/file-upload parser, static file server, rate limiter, and
> CORS/security-header/logging middleware that together replace
> `express` + `cors` + `helmet` + `morgan` + `express-rate-limit` + `multer`.
> The only remaining dependencies are non-framework utility libraries:
> `mysql2`, `bcryptjs`, `jsonwebtoken`, `dotenv`, and `slugify`.

---

## 🚀 Setup

```bash
# 1. Database
mysql -u root -p < backend/schema.sql

# 2. Environment - edit backend/.env, set DB_PASSWORD

# 3. Install & run
cd backend
npm install
npm start
```
Open **http://localhost:5000**

---

## 🔑 Demo Credentials

| Role   | Email         | Password   |
|--------|---------------|------------|
| Admin  | admin@cc.com  | Admin@123  |
| Vendor | vendor@cc.com | Vendor@123 |
| User   | user@cc.com   | User@1234  |

---

## 🧭 How the Roles Work

| Action | User | Vendor | Admin |
|---|---|---|---|
| Browse destinations | Yes | Yes | Yes |
| Add a new cultural place | Yes | Yes | Yes |
| Edit/delete own place | Yes | Yes | Yes (any) |
| Upload/delete photos | Yes (own uploads) | Yes | Yes (any) |
| Rate a place | Yes | Yes | Yes |
| Add a shop at a place | No | Yes | Yes |
| Add items to own shop | No | Yes | Yes |
| Rate a shop / item | Yes | Yes | Yes |
| Approve/reject places & shops | No | No | Yes |
| Manage users (ban/role) | No | No | Yes |

---

## 📡 Key API Routes

| Method | Endpoint | Access |
|---|---|---|
| POST | /api/destinations | Any logged-in user |
| PUT  | /api/destinations/:id | Owner or Admin |
| POST | /api/destinations/:id/images | Owner or Admin |
| DELETE | /api/destinations/:id/images/:imgId | Uploader or Admin |
| POST | /api/shops | Vendor/Admin |
| POST | /api/items | Vendor/Admin (own shop) |
| POST | /api/reviews/place | Any logged-in user |
| POST | /api/reviews/shop | Any logged-in user |
| POST | /api/reviews/item | Any logged-in user |
| GET  | /api/admin/* | Admin only |

Full route list in `backend/routes/api.js`.
