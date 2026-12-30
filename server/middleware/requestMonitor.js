/**
 * BACKEND API REQUEST MONITORING MIDDLEWARE
 * Captures real /api/* requests, status codes, response times, and safe error messages.
 * Never stores passwords, JWT tokens, Authorization headers, or DB credentials.
 */

const MAX_HISTORY_ENTRIES = 150;
const requestHistory = [];

function sanitizeEndpoint(originalUrl) {
  const raw = String(originalUrl || '/');
  const [pathOnly, query] = raw.split('?');
  if (!query) return pathOnly;

  const params = new URLSearchParams(query);
  const sensitiveKeys = ['token', 'password', 'secret', 'jwt', 'auth', 'key'];
  for (const key of Array.from(params.keys())) {
    if (sensitiveKeys.some((s) => key.toLowerCase().includes(s))) {
      params.set(key, '[REDACTED]');
    }
  }
  const safeQuery = params.toString();
  return safeQuery ? `${pathOnly}?${safeQuery}` : pathOnly;
}

function requestMonitor(req, res, next) {
  if (!req.originalUrl.startsWith('/api/')) {
    return next();
  }

  // Avoid polluting history when Admin clears history
  if (req.originalUrl === '/api/network/history' && req.method === 'DELETE') {
    return next();
  }

  const startHr = process.hrtime.bigint();
  let capturedError = null;

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (body && body.success === false && typeof body.message === 'string') {
      capturedError = body.message;
    }
    return originalJson(body);
  };

  res.on('finish', () => {
    const durationNs = Number(process.hrtime.bigint() - startHr);
    const responseTimeMs = Math.max(1, Math.round(durationNs / 1e6));

    requestHistory.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      method: req.method,
      endpoint: sanitizeEndpoint(req.originalUrl),
      statusCode: res.statusCode,
      responseTimeMs,
      timestamp: new Date().toISOString(),
      errorMessage: res.statusCode >= 400 ? (capturedError || `HTTP ${res.statusCode}`) : null,
      source: 'backend'
    });

    if (requestHistory.length > MAX_HISTORY_ENTRIES) {
      requestHistory.length = MAX_HISTORY_ENTRIES;
    }
  });

  next();
}

function getBackendRequestHistory() {
  return [...requestHistory];
}

function clearBackendRequestHistory() {
  requestHistory.length = 0;
}

module.exports = {
  requestMonitor,
  getBackendRequestHistory,
  clearBackendRequestHistory
};
