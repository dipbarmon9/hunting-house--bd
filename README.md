# 🏡 Hunting House BD

> **Bangladesh's Full-Stack Rental House Finding Web Application**  
> Discover verified rental homes, calculate transparent living costs, detect duplicate listings, run Smart House Matching, and schedule visits directly with verified landlords.

---

## 🛠️ Technology Stack
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (No React, No Bootstrap)
- **Backend:** Node.js, Express.js
- **Database:** MongoDB + Mongoose
- **Authentication & Security:** JWT (`jsonwebtoken`), `bcryptjs` password hashing, Role-Based Access Control (`tenant`, `owner`, `admin`), `multer` validated image uploads

---

## 📁 Complete Project Folder Structure

```text
hunting-house-bd/
├── index.html                  # Public Landing Page (preserved)
├── style.css                   # Core design system & responsive styles
├── script.js                   # Landing Page interactivity & API integration
├── login.html                  # User Login page
├── register.html               # Owner & Tenant Registration page
├── tenant-dashboard.html       # Tenant Workspace (11 sections)
├── owner-dashboard.html        # Property Owner Portal (12 sections)
├── admin-dashboard.html        # Admin Governance Console (15 features)
├── css/
│   ├── auth.css                # Login & Register page styles
│   └── dashboard.css           # Shared dashboard layout & table styles
├── js/
│   ├── api.js                  # JWT session, fetch & multipart upload client
│   ├── auth-pages.js           # Login/Register validation & role redirects
│   ├── dashboard-guard.js      # Shared auth guard helper
│   ├── tenant-dashboard.js     # Tenant dashboard & algorithms UI
│   ├── owner-dashboard.js      # Owner property CRUD, image upload & visits
│   └── admin-dashboard.js      # Admin analytics, verification, duplicates & users
├── server/
│   ├── app.js                  # Express app, security filters & static serving
│   ├── seedAdmin.js            # Secure CLI script to create Admin account
│   ├── testAuth.js             # Auth & role redirect integration test
│   ├── testApi.js              # Core 4-model CRUD & API test
│   ├── testAdminApi.js         # Admin dashboard & duplicate detection test
│   ├── testOwnerApi.js         # Owner CRUD, multer upload & visibility test
│   ├── testTenantApi.js        # Smart match, compare, cost & saved test
│   ├── config/
│   │   └── db.js               # Mongoose MongoDB connection
│   ├── middleware/
│   │   ├── auth.js             # JWT protect, optionalAuth, role authorize
│   │   ├── errorHandler.js     # Centralized JSON error handling
│   │   └── upload.js           # Multer secure image storage & cleanup
│   ├── models/
│   │   ├── User.js             # User schema (bcrypt + savedProperties)
│   │   ├── Property.js         # Property schema (+ duplicateFlag)
│   │   ├── Visit.js            # Visit scheduling schema (conflict index)
│   │   └── Complaint.js        # Complaint & Admin response schema
│   ├── routes/
│   │   ├── authRoutes.js       # /api/auth/*
│   │   ├── userRoutes.js       # /api/users/*
│   │   ├── propertyRoutes.js   # /api/properties/*
│   │   ├── visitRoutes.js      # /api/visits/*
│   │   ├── complaintRoutes.js  # /api/complaints/*
│   │   ├── adminRoutes.js      # /api/admin/*
│   │   ├── ownerRoutes.js      # /api/owner/*
│   │   └── tenantRoutes.js     # /api/tenant/*
│   └── services/
│       ├── duplicateService.js # Duplicate Listing Detection algorithm
│       ├── matchingService.js  # Smart House Matching algorithm
│       └── totalCostService.js # Total Cost Calculation utility
├── uploads/                    # Uploaded property images (gitignored)
├── .env.example                # Environment variable template
├── .env                        # Local environment variables (gitignored)
├── .gitignore
└── package.json
```

---

## ⚙️ Installation & Setup

### 1. Prerequisites
- **Node.js (LTS v18+ / v20+)** and **npm**
- **MongoDB Community Server** (running locally on `27017`) or a **MongoDB Atlas** URI

### 2. Install Dependencies
```bash
cd C:\Users\User\.gemini\antigravity\scratch\hunting-house-bd
npm install
```

### 3. Configure `.env`
Verify or update `.env` (copied from `.env.example`):
```env
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/hunting_house_bd
JWT_SECRET=hunting_house_bd_super_secret_jwt_key_change_me_2026
JWT_EXPIRES_IN=7d

ADMIN_NAME=Platform Administrator
ADMIN_EMAIL=admin@huntinghousebd.com
ADMIN_PHONE=+8801700000000
ADMIN_ADDRESS=Banani, Dhaka-1213, Bangladesh
ADMIN_PASSWORD=Admin@HHBD2026!
```

### 4. Seed Admin Account Securely
```bash
npm run seed:admin
```

### 5. Run Integration Tests
```bash
npm run test:auth
npm run test:api
npm run test:admin
npm run test:owner
npm run test:tenant
```

### 6. Start Full-Stack Server
```bash
npm start
```
Open **`http://localhost:3000`** in your browser.
