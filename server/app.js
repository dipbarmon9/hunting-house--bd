require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const propertyRoutes = require('./routes/propertyRoutes');
const visitRoutes = require('./routes/visitRoutes');
const complaintRoutes = require('./routes/complaintRoutes');
const adminRoutes = require('./routes/adminRoutes');
const ownerRoutes = require('./routes/ownerRoutes');
const tenantRoutes = require('./routes/tenantRoutes');
const { apiNotFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT_DIR = path.resolve(__dirname, '..');

// Global Middleware
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'Hunting House BD API',
    status: 'running'
  });
});

// Mount REST API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/visits', visitRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/owner', ownerRoutes);
app.use('/api/tenant', tenantRoutes);

// Block sensitive server/config files from static access
app.use((req, res, next) => {
  const blockedPrefixes = ['/server', '/.env', '/package.json', '/package-lock.json', '/.git'];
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

// Start server after connecting to MongoDB
async function startServer() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Hunting House BD Server running at http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
