/**
 * HUNTING HOUSE BD - ADMIN NETWORK MONITORING CONTROLLER
 * Strictly Admin-only; checks actual backend health-check API and MongoDB status,
 * merges frontend & backend API request logs, and displays colored indicators.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const {
    getApiBase,
    getToken,
    saveSession,
    clearSession,
    getDashboardUrl,
    apiRequest,
    logout,
    showToast,
    getFrontendNetworkLogs,
    clearFrontendNetworkLogs
  } = window.HHBDAuth;

  // 1. Strict Admin Authentication Guard
  const token = getToken();
  if (!token) {
    window.location.href = 'login.html';
    return;
  }

  try {
    const authRes = await apiRequest('/api/auth/me');
    if (!authRes.user) throw new Error('Unauthorized');
    if (authRes.user.role !== 'admin') {
      window.location.href = getDashboardUrl(authRes.user.role);
      return;
    }
    saveSession(token, authRes.user);
  } catch (err) {
    // Only redirect to login if authentication explicitly failed (401/403)
    if (err.status === 401 || err.status === 403) {
      clearSession();
      window.location.href = 'login.html';
      return;
    }
  }

  // State
  let backendHistoryCache = [];
  let autoRefreshSecondsLeft = 30;
  let autoRefreshTimerId = null;

  // Mobile Drawer & Logout
  document.querySelectorAll('.logout-trigger').forEach((btn) => {
    btn.addEventListener('click', () => logout('login.html'));
  });

  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const closeDrawerBtn = document.getElementById('closeDrawerBtn');
  const mobileDrawer = document.getElementById('mobileDrawer');
  const mobileOverlay = document.getElementById('mobileOverlay');

  function closeDrawer() {
    if (mobileDrawer) mobileDrawer.classList.remove('open');
    if (mobileOverlay) mobileOverlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  if (mobileMenuBtn) {
    mobileMenuBtn.addEventListener('click', () => {
      mobileDrawer.classList.add('open');
      mobileOverlay.classList.add('open');
      document.body.style.overflow = 'hidden';
    });
  }
  if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeDrawer);
  if (mobileOverlay) mobileOverlay.addEventListener('click', closeDrawer);

  // Helpers
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTimestamp(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function formatUptime(seconds) {
    const s = Number(seconds) || 0;
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  }

  function setStatusCard(prefix, color, badgeText, mainVal, leftMeta, rightMeta) {
    const card = document.getElementById(`card${prefix}`);
    const badge = document.getElementById(`badge${prefix}`);
    const val = document.getElementById(`val${prefix}`);

    if (card) card.className = `net-status-card state-${color}`;
    if (badge) {
      badge.className = `net-indicator ${color}`;
      badge.innerHTML = `<span class="net-dot"></span> ${escapeHtml(badgeText)}`;
    }
    if (val) val.textContent = mainVal;

    if (prefix === 'ServerStatus') {
      document.getElementById('metaServerService').textContent = leftMeta;
      document.getElementById('metaServerUptime').textContent = rightMeta;
    } else if (prefix === 'DbStatus') {
      document.getElementById('metaDbState').textContent = leftMeta;
      document.getElementById('metaDbPing').textContent = rightMeta;
    } else if (prefix === 'ApiStatus') {
      document.getElementById('metaApiEndpoint').textContent = leftMeta;
      document.getElementById('metaApiLatency').textContent = rightMeta;
    }
  }

  function setCheckingState(isLoading) {
    const banner = document.getElementById('netLoadingBanner');
    const btns = [
      document.getElementById('refreshStatusBtn'),
      document.getElementById('navRefreshStatusBtn')
    ];

    if (isLoading) {
      banner.classList.add('show');
      btns.forEach((b) => {
        if (b) {
          b.disabled = true;
          b.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Checking...';
        }
      });
      setStatusCard('ServerStatus', 'yellow', 'Pending', 'Checking...', 'Node.js / Express.js', 'Uptime: Checking...');
      setStatusCard('DbStatus', 'yellow', 'Pending', 'Checking...', 'ReadyState: Checking...', 'Ping: Checking...');
      setStatusCard('ApiStatus', 'yellow', 'Pending', 'Checking...', 'Endpoint: /api/network/status', 'Latency: Checking...');
    } else {
      banner.classList.remove('show');
      btns.forEach((b) => {
        if (b) {
          b.disabled = false;
          b.innerHTML = '<i class="fa-solid fa-rotate"></i> Refresh Status';
        }
      });
    }
  }

  // ==========================================
  // LIVE HEALTH & NETWORK STATUS CHECK
  // ==========================================
  async function checkNetworkStatus(showFeedback = false) {
    setCheckingState(true);
    const startMs = performance.now();

    try {
      // 1. Primary Admin network diagnostics endpoint
      const res = await apiRequest('/api/network/status');
      const roundTripMs = Math.max(1, Math.round(performance.now() - startMs));

      // Backend Server Status (Green)
      setStatusCard(
        'ServerStatus',
        res.server?.online ? 'green' : 'red',
        res.server?.online ? 'Online' : 'Offline',
        res.server?.status || 'Online',
        res.server?.service || 'Hunting House BD API',
        `Uptime: ${formatUptime(res.server?.uptimeSeconds)}`
      );

      // MongoDB Database Status (Green: Connected, Yellow: Not Configured, Red: Disconnected)
      const dbConnected = Boolean(res.database?.connected);
      const dbConfigured = res.database?.configured !== false;
      const dbColor = dbConnected ? 'green' : dbConfigured ? 'red' : 'yellow';
      const dbText = res.database?.status || (dbConnected ? 'Connected' : dbConfigured ? 'Disconnected' : 'Not Configured');

      setStatusCard(
        'DbStatus',
        dbColor,
        dbText,
        dbText,
        `ReadyState: ${res.database?.state || 'unknown'}`,
        dbConnected && res.database?.pingMs !== null ? `Ping: ${res.database.pingMs} ms` : 'Ping: Unavailable'
      );

      // API Connection Status (Green if DB connected, Yellow warning if server online but DB disconnected/not configured)
      setStatusCard(
        'ApiStatus',
        dbConnected ? 'green' : 'yellow',
        dbConnected ? 'Healthy' : 'Degraded',
        res.api?.status || (dbConnected ? 'Healthy' : 'Degraded'),
        'Endpoint: /api/network/status',
        `Round-Trip: ${roundTripMs} ms`
      );

      backendHistoryCache = Array.isArray(res.history) ? res.history : [];
      document.getElementById('netLastCheckedLine').textContent =
        `Last checked: ${formatTimestamp(res.checkedAt)} • Live diagnostics from /api/network/status`;

      if (showFeedback) {
        showToast(
          dbConnected
            ? 'All systems operational: Server Online & MongoDB Connected.'
            : `Backend Server is Online, but MongoDB status is "${dbText}".`,
          dbConnected ? 'success' : 'error'
        );
      }
    } catch (err) {
      const roundTripMs = Math.max(1, Math.round(performance.now() - startMs));

      if (err.status === 401 || err.status === 403) {
        clearSession();
        window.location.href = 'login.html';
        return;
      }

      // If /api/network/status failed, probe /api/health and /api/health/database directly
      try {
        const [healthRes, dbHealthRes] = await Promise.all([
          fetch(`${getApiBase()}/api/health`),
          fetch(`${getApiBase()}/api/health/database`)
        ]);
        if (healthRes.ok) {
          const hData = await healthRes.json();
          const dData = await dbHealthRes.json().catch(() => ({}));
          const dbInfo = dData.database || hData.database || {};
          const dbOk = Boolean(dbInfo.connected);
          const dbConf = dbInfo.configured !== false;
          const dbColor = dbOk ? 'green' : dbConf ? 'red' : 'yellow';
          const dbText = dbInfo.status || (dbOk ? 'Connected' : dbConf ? 'Disconnected' : 'Not Configured');

          setStatusCard(
            'ServerStatus',
            'green',
            'Online',
            'Online',
            hData.service || 'Hunting House BD API',
            `Uptime: ${formatUptime(hData.server?.uptimeSeconds)}`
          );
          setStatusCard(
            'DbStatus',
            dbColor,
            dbText,
            dbText,
            `ReadyState: ${dbInfo.state || 'unknown'}`,
            dbOk && dbInfo.pingMs !== null ? `Ping: ${dbInfo.pingMs} ms` : 'Ping: Unavailable'
          );
          setStatusCard(
            'ApiStatus',
            'yellow',
            'Warning',
            `Partial (HTTP ${err.status || 'Error'})`,
            'Endpoint: /api/health/database',
            `Latency: ${roundTripMs} ms`
          );
        } else {
          throw new Error(`HTTP ${healthRes.status}`);
        }
      } catch (offlineErr) {
        // Server itself is offline / unreachable
        setStatusCard(
          'ServerStatus',
          'red',
          'Offline',
          'Offline',
          'Backend server unreachable',
          'Uptime: —'
        );
        setStatusCard(
          'DbStatus',
          'red',
          'Disconnected',
          'Disconnected',
          'ReadyState: unreachable',
          'Ping: —'
        );
        setStatusCard(
          'ApiStatus',
          'red',
          'Failed',
          'Unreachable',
          'Endpoint: /api/health',
          `Error: ${err.message || offlineErr.message}`
        );

        document.getElementById('netLastCheckedLine').textContent =
          `Last checked: ${formatTimestamp(new Date().toISOString())} • Backend server is currently offline or unreachable.`;

        if (showFeedback) {
          showToast('Backend Server is Offline / Unreachable.', 'error');
        }
      }
    } finally {
      setCheckingState(false);
      renderRequestHistory();
    }
  }

  // ==========================================
  // RENDER COMBINED API REQUEST HISTORY
  // ==========================================
  function renderRequestHistory() {
    const container = document.getElementById('networkHistoryContainer');
    const sourceFilter = document.getElementById('netSourceFilter').value;
    const methodFilter = document.getElementById('netMethodFilter').value;
    const outcomeFilter = document.getElementById('netOutcomeFilter').value;

    const frontendLogs = getFrontendNetworkLogs();
    let combined = [];

    if (sourceFilter === 'all' || sourceFilter === 'frontend') {
      combined = combined.concat(frontendLogs);
    }
    if (sourceFilter === 'all' || sourceFilter === 'backend') {
      combined = combined.concat(backendHistoryCache);
    }

    if (methodFilter !== 'all') {
      combined = combined.filter((item) => item.method === methodFilter);
    }

    if (outcomeFilter === 'success') {
      combined = combined.filter((item) => item.statusCode >= 200 && item.statusCode < 300);
    } else if (outcomeFilter === 'error') {
      combined = combined.filter((item) => item.statusCode === 0 || item.statusCode >= 400);
    }

    // Sort newest first
    combined.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    document.getElementById('historyCountLabel').textContent =
      `Showing ${combined.length} API request log(s) (Frontend: ${frontendLogs.length}, Backend: ${backendHistoryCache.length}).`;

    if (!combined.length) {
      container.innerHTML = `
        <div class="empty-state-box">
          <i class="fa-solid fa-wave-square"></i>
          <p>No API requests recorded for the selected filters yet.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="dash-table-wrap">
        <table class="dash-table">
          <thead>
            <tr>
              <th>Method</th>
              <th>API Endpoint</th>
              <th>Status Code</th>
              <th>Response Time</th>
              <th>Timestamp</th>
              <th>Source</th>
              <th>Error Message</th>
            </tr>
          </thead>
          <tbody>
            ${combined.map((item) => {
              const code = Number(item.statusCode ?? 0);
              const indColor = code >= 200 && code < 300 ? 'green' : code >= 300 && code < 400 ? 'yellow' : 'red';
              const codeLabel = code === 0 ? 'NET ERR' : String(code);

              return `
                <tr>
                  <td>
                    <span class="http-method-badge method-${escapeHtml(item.method)}">${escapeHtml(item.method)}</span>
                  </td>
                  <td><code style="font-size:0.82rem; color:var(--text-dark);">${escapeHtml(item.endpoint)}</code></td>
                  <td>
                    <span class="net-indicator ${indColor}">
                      <span class="net-dot"></span> ${escapeHtml(codeLabel)}
                    </span>
                  </td>
                  <td><strong>${escapeHtml(item.responseTimeMs)} ms</strong></td>
                  <td>${escapeHtml(formatTimestamp(item.timestamp))}</td>
                  <td><span class="role-chip">${escapeHtml(item.source || 'frontend')}</span></td>
                  <td style="max-width:260px; color:${item.errorMessage ? '#b91c1c' : 'var(--text-muted)'};">
                    ${item.errorMessage ? escapeHtml(item.errorMessage) : '—'}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  // ==========================================
  // CLEAR REQUEST HISTORY
  // ==========================================
  async function handleClearHistory() {
    clearFrontendNetworkLogs();
    backendHistoryCache = [];

    try {
      await apiRequest('/api/network/history', { method: 'DELETE' });
      showToast('Frontend and backend API request history cleared.', 'info');
    } catch {
      showToast('Frontend API request history cleared.', 'info');
    }
    renderRequestHistory();
  }

  // Wire Controls
  document.getElementById('refreshStatusBtn').addEventListener('click', () => {
    autoRefreshSecondsLeft = 30;
    checkNetworkStatus(true);
  });
  document.getElementById('navRefreshStatusBtn').addEventListener('click', () => {
    autoRefreshSecondsLeft = 30;
    checkNetworkStatus(true);
  });
  document.getElementById('clearHistoryBtn').addEventListener('click', handleClearHistory);
  document.getElementById('clearHistoryTopBtn').addEventListener('click', handleClearHistory);

  document.getElementById('netSourceFilter').addEventListener('change', renderRequestHistory);
  document.getElementById('netMethodFilter').addEventListener('change', renderRequestHistory);
  document.getElementById('netOutcomeFilter').addEventListener('change', renderRequestHistory);

  // Automatic status refresh every 30 seconds
  function startAutoRefresh() {
    const infoEl = document.getElementById('netAutoRefreshInfo');
    if (autoRefreshTimerId) clearInterval(autoRefreshTimerId);
    autoRefreshTimerId = setInterval(() => {
      autoRefreshSecondsLeft -= 1;
      if (autoRefreshSecondsLeft <= 0) {
        autoRefreshSecondsLeft = 30;
        checkNetworkStatus(false);
      }
      if (infoEl) {
        infoEl.textContent = `Auto-refresh: ${autoRefreshSecondsLeft}s`;
      }
    }, 1000);
  }

  // Initial Load
  await checkNetworkStatus(false);
  startAutoRefresh();
});
