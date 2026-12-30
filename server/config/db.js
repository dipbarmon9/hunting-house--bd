const mongoose = require('mongoose');

let cachedPromise = null;

function getMongoUri() {
  return (process.env.MONGODB_URI || process.env.MONGO_URI || '').trim();
}

function isMongoConfigured() {
  const uri = getMongoUri();
  if (!uri) return false;
  const placeholderPatterns = ['<username>', '<password>', '<db_password>', '<cluster>', 'your_'];
  const lower = uri.toLowerCase();
  if (placeholderPatterns.some((p) => lower.includes(p))) return false;
  return lower.startsWith('mongodb://') || lower.startsWith('mongodb+srv://');
}

/**
 * Connect to MongoDB Atlas / MongoDB using Mongoose with connection caching
 * for both persistent Express servers and serverless deployments.
 */
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!isMongoConfigured()) {
    throw new Error('MONGODB_URI is not configured in .env');
  }

  const mongoUri = getMongoUri();
  if (!cachedPromise) {
    cachedPromise = mongoose
      .connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
      .then((conn) => {
        console.log(`MongoDB Connected: ${conn.connection.host} (${conn.connection.name})`);
        return conn.connection;
      })
      .catch((err) => {
        cachedPromise = null;
        throw err;
      });
  }

  return cachedPromise;
}

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
};

/**
 * Perform a real MongoDB connection & ping check without exposing credentials or URI.
 */
async function getDatabaseStatus() {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      connected: false,
      status: 'Not Configured',
      state: 'not_configured',
      pingMs: null
    };
  }

  const readyState = mongoose.connection.readyState;
  const stateLabel = READY_STATE_LABELS[readyState] || 'unknown';

  if (readyState !== 1 || !mongoose.connection.db) {
    return {
      configured: true,
      connected: false,
      status: 'Disconnected',
      state: stateLabel,
      pingMs: null
    };
  }

  const start = Date.now();
  try {
    await mongoose.connection.db.admin().ping();
    return {
      configured: true,
      connected: true,
      status: 'Connected',
      state: 'connected',
      pingMs: Date.now() - start
    };
  } catch {
    return {
      configured: true,
      connected: false,
      status: 'Disconnected',
      state: 'error',
      pingMs: null
    };
  }
}

function isJsonStorageActive() {
  const mode = String(process.env.DB_MODE || '').trim().toLowerCase();
  if (mode === 'json') return true;
  if (mode === 'mongodb') return false;
  return !isMongoConfigured();
}

function getStorageMode() {
  return isJsonStorageActive() ? 'json' : 'mongodb';
}

module.exports = connectDB;
module.exports.getDatabaseStatus = getDatabaseStatus;
module.exports.isMongoConfigured = isMongoConfigured;
module.exports.isJsonStorageActive = isJsonStorageActive;
module.exports.getStorageMode = getStorageMode;
