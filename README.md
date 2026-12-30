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
├── index.html
├── style.css
├── script.js
├── login.html
├── register.html
├── tenant-dashboard.html
├── owner-dashboard.html
├── admin-dashboard.html
├── css/
├── js/
├── server/
│   ├── app.js
│   ├── seedAdmin.js
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   └── services/
├── uploads/
├── .env.example
├── .gitignore
└── package.json
```

---

## ⚙️ Installation & Setup

### 1. Prerequisites
- Node.js (LTS v18+ / v20+) and npm
- MongoDB Community Server or MongoDB Atlas

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create `.env` using `.env.example`.

```env
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/hunting_house_bd
JWT_SECRET=your_secure_secret
JWT_EXPIRES_IN=7d
```

### 4. Seed Admin Account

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

### 6. Start Server

```bash
npm start
```

Open: `http://localhost:3000`

---

**Project:** Hunting House BD  
**Purpose:** Smart Rental House Finding Platform  
**Technology:** HTML, CSS, JavaScript, Node.js, Express.js, MongoDB
