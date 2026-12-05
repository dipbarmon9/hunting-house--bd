/**
 * HUNTING HOUSE BD - API & SESSION CLIENT
 * Shared helper for JWT storage, authenticated API requests, and role redirects.
 */
(function (window) {
  const TOKEN_KEY = 'hhbd_token';
  const USER_KEY = 'hhbd_user';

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

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || 'Request failed');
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
      const error = new Error(data.message || 'File upload failed');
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
    getToken,
    getStoredUser,
    saveSession,
    clearSession,
    getDashboardUrl,
    apiRequest,
    apiUpload,
    logout,
    showToast
  };
})(window);
