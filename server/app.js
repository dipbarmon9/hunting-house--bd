require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { isMongoConfigured, isJsonStorageActive } = require('./config/db');
const { getJsonDbPath } = require('./services/jsonDb');
const { requestMonitor } = require('./middleware/requestMonitor');
const { getServerHealth, getDatabaseHealth } = require('./controllers/healthController');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const propertyRoutes = require('./routes/propertyRoutes');
const visitRoutes = require('./routes/visitRoutes');
const complaintRoutes = require('./routes/complaintRoutes');
const adminRoutes = require('./routes/adminRoutes');
const ownerRoutes = require('./routes/ownerRoutes');
const tenantRoutes = require('./routes/tenantRoutes');
const networkRoutes = require('./routes/networkRoutes');
const { apiNotFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT_DIR = path.resolve(__dirname, '..');

// Proper CORS configuration using ALLOWED_ORIGINS + localhost/Vercel support
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin/non-browser tools (no origin) or configured/localhost/vercel origins
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
        /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS policy'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestMonitor);

// Real Health Check endpoints (distinguishing Backend Server vs MongoDB Database)
app.get('/api/health', getServerHealth);
app.get('/api/health/database', getDatabaseHealth);

// Mount REST API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/visits', visitRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/tenant', tenantRoutes);
app.use('/api/network', networkRoutes);

// Block sensitive server/config files from static access (API routes are already mounted above)
app.use((req, res, next) => {
  const blockedPrefixes = ['/server', '/api', '/.env', '/package.json', '/package-lock.json', '/.git', '/vercel.json'];
  const lowerPath = req.path.toLowerCase();
  if (blockedPrefixes.some(prefix => lowerPath === prefix || lowerPath.startsWith(prefix + '/') || lowerPath.startsWith(prefix + '.'))) {
    return res.status(403).json({ success: false, message: 'Forbidden' });
  }
  next();
});

// Serve static frontend files (preserves existing Landing Page at /)
app.use(express.static(ROOT_DIR));

// Handle unknown API endpoints & centralized errors
app.use('/api/*', apiNotFound);
app.use(errorHandler);

// Start server (uses Local JSON Database automatically when MongoDB is not configured)
async function startServer() {
  if (isJsonStorageActive()) {
    console.log(`Local JSON Database active: ${getJsonDbPath()}`);
  } else if (!isMongoConfigured()) {
    console.warn('Notice: MONGODB_URI is not configured in .env. Server will start and report Database Status as "Not Configured".');
  } else {
    try {
      await connectDB();
    } catch (err) {
      console.warn(`Warning: Initial MongoDB connection failed (${err.message}). Server will keep running and report DB as Disconnected.`);
    }
  }
  app.listen(PORT, () => {
    console.log(`Hunting House BD Server running at http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
