const connectDB = require('../config/db');
const { getDatabaseStatus, isMongoConfigured, isJsonStorageActive } = require('../config/db');
const {
  getBackendRequestHistory,
  clearBackendRequestHistory
} = require('../middleware/requestMonitor');

async function probeDatabase() {
  if (isJsonStorageActive()) {
    return {
      configured: true,
      connected: true,
      status: 'Local JSON Connected',
      state: 'local_json_ready',
      storageEngine: 'local-json',
      pingMs: 1
    };
  }

  let dbStatus = await getDatabaseStatus();
  if (!dbStatus.connected && isMongoConfigured()) {
    try {
      await connectDB();
      dbStatus = await getDatabaseStatus();
    } catch {
      dbStatus = await getDatabaseStatus();
    }
  }
  return {
    ...dbStatus,
    storageEngine: 'mongodb'
  };
}

/**
 * GET /api/health
 * Reports real Backend Server status, API status, and MongoDB status.
 */
async function getServerHealth(req, res) {
  const dbStatus = await probeDatabase();
  const apiStatus = dbStatus.connected
    ? 'Healthy'
    : dbStatus.configured
      ? 'Degraded (Database Disconnected)'
      : 'Degraded (Database Not Configured)';

  return res.status(200).json({
    success: true,
    service: 'Hunting House BD API',
    status: 'Online',
    server: {
      online: true,
      status: 'Online',
      uptimeSeconds: Math.round(process.uptime())
    },
    database: dbStatus,
    api: {
      connected: true,
      status: apiStatus
    },
    timestamp: new Date().toISOString()
  });
}

/**
 * GET /api/health/database
 * Dedicated MongoDB Atlas / Mongoose connection check endpoint.
 */
async function getDatabaseHealth(req, res) {
  const dbStatus = await probeDatabase();
  const httpCode = dbStatus.connected ? 200 : 503;

  return res.status(httpCode).json({
    success: dbStatus.connected,
    database: dbStatus,
    checkedAt: new Date().toISOString()
  });
}

/**
 * GET /api/network/status (Admin only)
 * Full diagnostics + sanitized backend API request history.
 */
async function getNetworkStatus(req, res) {
  const apiStart = Date.now();
  const dbStatus = await probeDatabase();

  const apiStatus = dbStatus.connected
    ? 'Healthy'
    : dbStatus.configured
      ? 'Degraded (Database Disconnected)'
      : 'Degraded (Database Not Configured)';

  return res.status(200).json({
    success: true,
    checkedAt: new Date().toISOString(),
    server: {
      online: true,
      status: 'Online',
      service: 'Hunting House BD API',
      uptimeSeconds: Math.round(process.uptime())
    },
    database: dbStatus,
    api: {
      connected: true,
      status: apiStatus,
      latencyMs: Math.max(1, Date.now() - apiStart)
    },
    history: getBackendRequestHistory()
  });
}

/**
 * DELETE /api/network/history (Admin only)
 */
function clearNetworkHistory(req, res) {
  clearBackendRequestHistory();
  return res.status(200).json({
    success: true,
    message: 'Backend API request history cleared.'
  });
}

module.exports = {
  getServerHealth,
  getDatabaseHealth,
  getNetworkStatus,
  clearNetworkHistory
};
