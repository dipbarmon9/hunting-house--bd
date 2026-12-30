/**
 * HUNTING HOUSE BD - API & SESSION CLIENT
 * Shared helper for JWT storage, authenticated API requests, role redirects,
 * and automatic frontend API request/response monitoring.
 */
(function (window) {
  const TOKEN_KEY = 'hhbd_token';
  const USER_KEY = 'hhbd_user';
  const NETWORK_LOG_KEY = 'hhbd_network_logs';
  const MAX_CLIENT_LOGS = 100;

  function getApiBase() {
    if (window.location.protocol === 'file:') {
      return 'http://localhost:3000';
    }
    return '';
  }

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getStoredUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(token, user) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  function getDashboardUrl(role) {
    switch (role) {
      case 'owner':
        return 'owner-dashboard.html';
      case 'admin':
        return 'admin-dashboard.html';
      case 'tenant':
      default:
        return 'tenant-dashboard.html';
    }
  }

  function sanitizeEndpointUrl(urlStr) {
    try {
      const parsed = new URL(urlStr, window.location.origin);
      const sensitive = ['token', 'password', 'secret', 'jwt', 'auth', 'key'];
      for (const k of Array.from(parsed.searchParams.keys())) {
        if (sensitive.some((s) => k.toLowerCase().includes(s))) {
          parsed.searchParams.set(k, '[REDACTED]');
        }
      }
      return parsed.pathname + (parsed.search || '');
    } catch {
      return String(urlStr || '').split('?')[0];
    }
  }

  function getFrontendNetworkLogs() {
    try {
      const raw = localStorage.getItem(NETWORK_LOG_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function recordNetworkLog(entry) {
    try {
      const logs = getFrontendNetworkLogs();
      logs.unshift({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        method: String(entry.method || 'GET').toUpperCase(),
        endpoint: sanitizeEndpointUrl(entry.endpoint),
        statusCode: Number(entry.statusCode ?? 0),
        responseTimeMs: Math.max(1, Math.round(Number(entry.responseTimeMs) || 1)),
        timestamp: entry.timestamp || new Date().toISOString(),
        errorMessage: entry.errorMessage ? String(entry.errorMessage).slice(0, 220) : null,
        source: 'frontend'
      });
      if (logs.length > MAX_CLIENT_LOGS) {
        logs.length = MAX_CLIENT_LOGS;
      }
      localStorage.setItem(NETWORK_LOG_KEY, JSON.stringify(logs));
    } catch {
      // Ignore storage quota errors
    }
  }

  function clearFrontendNetworkLogs() {
    localStorage.removeItem(NETWORK_LOG_KEY);
  }

  // Wrap window.fetch once so ALL frontend /api/* requests are monitored automatically
  if (typeof window.fetch === 'function' && !window.__hhbdFetchWrapped) {
    const nativeFetch = window.fetch.bind(window);
    window.__hhbdFetchWrapped = true;

    window.fetch = async function (input, init = {}) {
      const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
      const isApiCall = urlStr.includes('/api/');
      const method = (init.method || (input && input.method) || 'GET').toUpperCase();

      if (!isApiCall) {
        return nativeFetch(input, init);
      }

      // Skip logging DELETE /api/network/history so clearing stays clean
      const cleanPath = sanitizeEndpointUrl(urlStr);
      const skipLog = cleanPath === '/api/network/history' && method === 'DELETE';

      const start = performance.now();
      try {
        const response = await nativeFetch(input, init);
        const durationMs = performance.now() - start;

        if (!skipLog) {
          let errorMessage = null;
          if (!response.ok) {
            try {
              const cloned = response.clone();
              const ct = cloned.headers.get('content-type') || '';
              if (ct.includes('application/json')) {
                const errJson = await cloned.json();
                errorMessage = errJson.message || `HTTP ${response.status}`;
              } else {
                errorMessage = `HTTP ${response.status} ${response.statusText || 'Error'} (non-JSON response)`;
              }
            } catch {
              errorMessage = `HTTP ${response.status}`;
            }
          }

          recordNetworkLog({
            method,
            endpoint: cleanPath,
            statusCode: response.status,
            responseTimeMs: durationMs,
            timestamp: new Date().toISOString(),
            errorMessage
          });
        }

        return response;
      } catch (networkErr) {
        const durationMs = performance.now() - start;
        if (!skipLog) {
          recordNetworkLog({
            method,
            endpoint: cleanPath,
            statusCode: 0,
            responseTimeMs: durationMs,
            timestamp: new Date().toISOString(),
            errorMessage: networkErr.message || 'Network connection failed (Backend unreachable)'
          });
        }
        throw networkErr;
      }
    };
  }

  async function apiRequest(endpoint, options = {}) {
    const token = getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${getApiBase()}${endpoint}`, {
      ...options,
      headers
    });

    const contentType = response.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await response.json().catch(() => ({}))
      : {};

    if (!response.ok) {
      const fallbackMsg =
        response.status === 404 || response.status === 405
          ? `HTTP ${response.status}: Backend API route unavailable (${endpoint}). Ensure the Node.js server is running.`
          : `Request failed (HTTP ${response.status})`;
      const error = new Error(data.message || fallbackMsg);
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  async function apiUpload(endpoint, formData) {
    const token = getToken();
    const headers = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`${getApiBase()}${endpoint}`, {
      method: 'POST',
      headers,
      body: formData
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || `File upload failed (HTTP ${response.status})`);
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  }

  async function logout(redirectTo = 'login.html') {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Stateless JWT logout still clears client session
    } finally {
      clearSession();
      window.location.href = redirectTo;
    }
  }

  function showToast(message, type = 'success', duration = 4000) {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    let iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-triangle-exclamation';
    else if (type === 'info') iconClass = 'fa-circle-info';

    toast.innerHTML = `
      <i class="fa-solid ${iconClass} toast-icon"></i>
      <div class="toast-message"></div>
      <button type="button" class="toast-close" style="opacity:0.5; cursor:pointer;" aria-label="Close">&times;</button>
    `;
    toast.querySelector('.toast-message').textContent = message;
    toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());

    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  window.HHBDAuth = {
    getApiBase,
    getToken,
    getStoredUser,
    saveSession,
    clearSession,
    getDashboardUrl,
    apiRequest,
    apiUpload,
    logout,
    showToast,
    getFrontendNetworkLogs,
    clearFrontendNetworkLogs
  };
})(window);
