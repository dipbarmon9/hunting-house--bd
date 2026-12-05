/**
 * HUNTING HOUSE BD - ADMIN DASHBOARD CONTROLLER
 * Strictly Admin-only; loads 100% live data from MongoDB via /api/admin/* endpoints.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const {
    getToken,
    saveSession,
    clearSession,
    getDashboardUrl,
    apiRequest,
    logout,
    showToast
  } = window.HHBDAuth;

  // 1. Enforce Admin Authentication
  const token = getToken();
  if (!token) {
    window.location.href = 'login.html';
    return;
  }

  let currentAdmin = null;
  try {
    const authRes = await apiRequest('/api/auth/me');
    if (!authRes.user) throw new Error('Unauthorized');
    if (authRes.user.role !== 'admin') {
      window.location.href = getDashboardUrl(authRes.user.role);
      return;
    }
    currentAdmin = authRes.user;
    saveSession(token, currentAdmin);
  } catch {
    clearSession();
    window.location.href = 'login.html';
    return;
  }

  // Populate Admin header identity
  const initials = (currentAdmin.name || 'A')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
  document.getElementById('dashAvatar').textContent = initials || 'A';
  document.getElementById('dashUserName').textContent = currentAdmin.name || 'Administrator';
  document.getElementById('dashUserEmail').textContent = currentAdmin.email || '';
  document.getElementById('dashBannerName').textContent = currentAdmin.name || 'Administrator';

  // State cache for modals & CSV export
  let latestOverviewStats = null;
  let latestReportsData = null;
  let cachedProperties = [];
  let cachedComplaints = [];

  // Helpers
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBDT(amount) {
    return '৳ ' + Number(amount || 0).toLocaleString('en-IN');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  // Logout & Mobile Drawer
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

  // Section Switching
  function switchSection(sectionKey) {
    document.querySelectorAll('.admin-nav-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-section') === sectionKey);
    });
    document.querySelectorAll('.admin-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `section-${sectionKey}`);
    });
    closeDrawer();

    if (sectionKey === 'overview') loadOverview();
    else if (sectionKey === 'users') loadUsers();
    else if (sectionKey === 'properties') loadProperties();
    else if (sectionKey === 'duplicates') loadDuplicates();
    else if (sectionKey === 'visits') loadVisits();
    else if (sectionKey === 'complaints') loadComplaints();
    else if (sectionKey === 'reports') loadReports();
  }

  document.querySelectorAll('.admin-nav-btn, .mobile-sec-link').forEach((btn) => {
    btn.addEventListener('click', () => switchSection(btn.getAttribute('data-section')));
  });

  document.getElementById('viewAllPropsShortcut').addEventListener('click', () => {
    switchSection('properties');
  });

  // ==========================================
  // 1. OVERVIEW & PENDING QUEUE
  // ==========================================
  async function loadOverview() {
    try {
      const [overviewRes, pendingPropsRes] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/admin/properties?verificationStatus=pending')
      ]);

      const s = overviewRes.stats;
      latestOverviewStats = s;

      document.getElementById('kpiTotalUsers').textContent = s.totalUsers;
      document.getElementById('kpiTotalOwners').textContent = s.totalOwners;
      document.getElementById('kpiTotalTenants').textContent = s.totalTenants;
      document.getElementById('kpiTotalProperties').textContent = s.totalProperties;
      document.getElementById('kpiPendingProperties').textContent = s.pendingProperties;
      document.getElementById('kpiVerifiedProperties').textContent = s.verifiedProperties;
      document.getElementById('kpiDuplicateAlerts').textContent = s.duplicateAlertsCount;
      document.getElementById('kpiTotalVisits').textContent = s.totalVisits;
      document.getElementById('kpiOpenComplaints').textContent = s.openComplaints;

      // Sidebar badges
      document.getElementById('navCountUsers').textContent = s.totalUsers;
      document.getElementById('navCountPending').textContent = s.pendingProperties;
      document.getElementById('navCountDuplicates').textContent = s.duplicateAlertsCount;
      document.getElementById('navCountVisits').textContent = s.totalVisits;
      document.getElementById('navCountComplaints').textContent = s.openComplaints;

      renderPendingQueue(pendingPropsRes.properties || []);
    } catch (err) {
      showToast(err.message || 'Failed to load dashboard overview.', 'error');
    }
  }

  function renderPendingQueue(list) {
    const container = document.getElementById('overviewPendingQueue');
    if (!list.length) {
      container.innerHTML = `
        <div class="empty-state-box">
          <i class="fa-solid fa-circle-check"></i>
          <p>All submitted properties have been reviewed. No pending listings right now.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="dash-table-wrap">
        <table class="dash-table">
          <thead>
            <tr>
              <th>Property</th>
              <th>Owner</th>
              <th>Rent</th>
              <th>Submitted</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.slice(0, 6).map((p) => `
              <tr>
                <td>
                  <strong>${escapeHtml(p.title)}</strong>
                  <span class="table-subtext">${escapeHtml(p.location)} • ${escapeHtml(p.propertyType)}</span>
                </td>
                <td>
                  ${escapeHtml(p.ownerId?.name || 'Unknown')}
                  <span class="table-subtext">${escapeHtml(p.ownerId?.phone || '')}</span>
                </td>
                <td><strong>${formatBDT(p.rent)}</strong></td>
                <td>${formatDate(p.createdAt)}</td>
                <td>
                  <div class="action-btn-group">
                    <button type="button" class="btn btn-primary btn-xs quick-approve-btn" data-id="${p._id}">
                      <i class="fa-solid fa-check"></i> Approve
                    </button>
                    <button type="button" class="btn btn-danger-outline btn-xs open-verify-modal-btn" data-id="${p._id}" data-title="${escapeHtml(p.title)}">
                      Review / Reject
                    </button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    attachPropertyActionListeners(container);
  }

  // ==========================================
  // 2. MANAGE USERS
  // ==========================================
  async function loadUsers() {
    const container = document.getElementById('usersTableContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading users...</p></div>';

    const params = new URLSearchParams();
    const search = document.getElementById('userSearchInput').value.trim();
    const role = document.getElementById('userRoleFilter').value;
    const status = document.getElementById('userStatusFilter').value;
    if (search) params.set('search', search);
    if (role) params.set('role', role);
    if (status) params.set('status', status);

    try {
      const res = await apiRequest(`/api/admin/users?${params.toString()}`);
      const users = res.users || [];

      if (!users.length) {
        container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-users-slash"></i><p>No users match your search criteria.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Phone & Address</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${users.map((u) => {
                const isSelf = u.id === currentAdmin.id;
                const nextStatus = u.status === 'active' ? 'suspended' : 'active';
                return `
                  <tr>
                    <td>
                      <strong>${escapeHtml(u.name)}</strong>
                      <span class="table-subtext">${escapeHtml(u.email)}</span>
                    </td>
                    <td>
                      ${escapeHtml(u.phone)}
                      <span class="table-subtext">${escapeHtml(u.address)}</span>
                    </td>
                    <td><span class="role-chip">${escapeHtml(u.role)}</span></td>
                    <td><span class="status-badge status-${escapeHtml(u.status)}">${escapeHtml(u.status)}</span></td>
                    <td>${formatDate(u.createdAt)}</td>
                    <td>
                      ${isSelf ? '<span class="table-subtext">Current Admin</span>' : `
                        <button
                          type="button"
                          class="btn ${u.status === 'active' ? 'btn-danger-outline' : 'btn-primary'} btn-xs toggle-user-status-btn"
                          data-id="${u.id}"
                          data-next="${nextStatus}"
                        >
                          ${u.status === 'active' ? '<i class="fa-solid fa-ban"></i> Deactivate' : '<i class="fa-solid fa-check"></i> Activate'}
                        </button>
                      `}
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('.toggle-user-status-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          const next = btn.getAttribute('data-next');
          try {
            const resp = await apiRequest(`/api/admin/users/${id}/status`, {
              method: 'PATCH',
              body: JSON.stringify({ status: next })
            });
            showToast(resp.message, 'success');
            loadUsers();
            loadOverview();
          } catch (err) {
            showToast(err.message || 'Failed to update user status.', 'error');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('applyUserFilterBtn').addEventListener('click', loadUsers);
  document.getElementById('userSearchInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadUsers();
  });

  // ==========================================
  // 3. MANAGE PROPERTIES & VERIFICATION
  // ==========================================
  async function loadProperties() {
    const container = document.getElementById('propertiesTableContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading properties...</p></div>';

    const params = new URLSearchParams();
    const search = document.getElementById('propSearchInput').value.trim();
    const status = document.getElementById('propStatusFilter').value;
    const type = document.getElementById('propTypeFilter').value;
    if (search) params.set('search', search);
    if (status) params.set('verificationStatus', status);
    if (type && type !== 'all') params.set('propertyType', type);

    try {
      const res = await apiRequest(`/api/admin/properties?${params.toString()}`);
      cachedProperties = res.properties || [];

      if (!cachedProperties.length) {
        container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-house-circle-xmark"></i><p>No properties found for the selected filters.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Property</th>
                <th>Owner</th>
                <th>Specs & Rent</th>
                <th>Verification</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${cachedProperties.map((p) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(p.title)}</strong>
                    <span class="table-subtext">${escapeHtml(p.location)} • ${escapeHtml(p.address)}</span>
                  </td>
                  <td>
                    ${escapeHtml(p.ownerId?.name || 'Unknown')}
                    <span class="table-subtext">${escapeHtml(p.ownerId?.email || '')}</span>
                  </td>
                  <td>
                    <strong>${formatBDT(p.rent)}</strong>/mo
                    <span class="table-subtext">${p.bedrooms} Bed • ${p.bathrooms} Bath • ${p.size} sq.ft</span>
                  </td>
                  <td>
                    <span class="status-badge status-${escapeHtml(p.verificationStatus)}">${escapeHtml(p.verificationStatus)}</span>
                    ${p.verificationNotes ? `<span class="table-subtext">${escapeHtml(p.verificationNotes)}</span>` : ''}
                  </td>
                  <td>
                    <div class="action-btn-group">
                      ${p.verificationStatus !== 'verified' ? `
                        <button type="button" class="btn btn-primary btn-xs quick-approve-btn" data-id="${p._id}">
                          <i class="fa-solid fa-check"></i> Approve
                        </button>
                      ` : ''}
                      <button type="button" class="btn btn-outline btn-xs open-verify-modal-btn" data-id="${p._id}" data-title="${escapeHtml(p.title)}" data-status="${escapeHtml(p.verificationStatus)}" data-notes="${escapeHtml(p.verificationNotes || '')}">
                        Verify / Reject
                      </button>
                      <button type="button" class="btn btn-danger-outline btn-xs delete-prop-btn" data-id="${p._id}">
                        <i class="fa-solid fa-trash"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      attachPropertyActionListeners(container);
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  function attachPropertyActionListeners(scopeEl) {
    scopeEl.querySelectorAll('.quick-approve-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        try {
          const resp = await apiRequest(`/api/properties/${id}/verify`, {
            method: 'PATCH',
            body: JSON.stringify({
              verificationStatus: 'verified',
              verificationNotes: 'Approved by Admin'
            })
          });
          showToast(resp.message, 'success');
          loadOverview();
          loadProperties();
        } catch (err) {
          showToast(err.message || 'Verification failed.', 'error');
        }
      });
    });

    scopeEl.querySelectorAll('.open-verify-modal-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('verifyPropId').value = btn.getAttribute('data-id');
        document.getElementById('verifyModalTitle').textContent = btn.getAttribute('data-title') || 'Verify Property';
        document.getElementById('verifyStatusSelect').value = btn.getAttribute('data-status') || 'verified';
        document.getElementById('verifyNotesInput').value = btn.getAttribute('data-notes') || '';
        document.getElementById('verifyModal').classList.add('open');
      });
    });

    scopeEl.querySelectorAll('.delete-prop-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        if (!window.confirm('Are you sure you want to permanently delete this property listing?')) return;
        try {
          const resp = await apiRequest(`/api/properties/${id}`, { method: 'DELETE' });
          showToast(resp.message, 'success');
          loadProperties();
          loadOverview();
          loadDuplicates();
        } catch (err) {
          showToast(err.message || 'Failed to delete property.', 'error');
        }
      });
    });
  }

  document.getElementById('applyPropFilterBtn').addEventListener('click', loadProperties);
  document.getElementById('closeVerifyModal').addEventListener('click', () => {
    document.getElementById('verifyModal').classList.remove('open');
  });

  document.getElementById('verifyPropertyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('verifyPropId').value;
    const verificationStatus = document.getElementById('verifyStatusSelect').value;
    const verificationNotes = document.getElementById('verifyNotesInput').value.trim();

    try {
      const resp = await apiRequest(`/api/properties/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ verificationStatus, verificationNotes })
      });
      document.getElementById('verifyModal').classList.remove('open');
      showToast(resp.message, 'success');
      loadProperties();
      loadOverview();
    } catch (err) {
      showToast(err.message || 'Failed to update verification status.', 'error');
    }
  });

  // ==========================================
  // 4. DUPLICATE LISTING DETECTION
  // ==========================================
  async function loadDuplicates() {
    const container = document.getElementById('duplicatesContainer');
    const summaryEl = document.getElementById('dupScanSummary');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Scanning MongoDB listings for duplicates...</p></div>';

    try {
      const res = await apiRequest('/api/admin/duplicates');
      const alerts = res.alerts || [];
      summaryEl.textContent = `Scanned ${res.scannedProperties} properties in MongoDB • Found ${alerts.length} potential duplicate pair(s).`;
      document.getElementById('navCountDuplicates').textContent = alerts.length;

      if (!alerts.length) {
        container.innerHTML = `
          <div class="empty-state-box">
            <i class="fa-solid fa-shield-check"></i>
            <p>Zero duplicate listings detected across ${res.scannedProperties} MongoDB properties.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="dup-list">
          ${alerts.map((alert) => `
            <div class="dup-card ${alert.severity === 'High' ? 'high' : ''}">
              <div class="dup-card-header">
                <div>
                  <span class="status-badge ${alert.severity === 'High' ? 'status-rejected' : 'status-pending'}">
                    ${escapeHtml(alert.severity)} Risk • ${alert.confidence}% Similarity
                  </span>
                </div>
                <div class="action-btn-group">
                  <button type="button" class="btn btn-danger-outline btn-xs dup-reject-btn" data-id="${alert.propertyB._id}">
                    Reject Newer Listing
                  </button>
                </div>
              </div>

              <div class="dup-pair-grid">
                <div class="dup-prop-box">
                  <span class="role-chip">Listing A (${escapeHtml(alert.propertyA.verificationStatus)})</span>
                  <h4 style="margin-top:0.5rem;">${escapeHtml(alert.propertyA.title)}</h4>
                  <p class="table-subtext">${escapeHtml(alert.propertyA.location)} • ${escapeHtml(alert.propertyA.address)}</p>
                  <p style="font-size:0.84rem; margin-top:0.4rem;">
                    <strong>${formatBDT(alert.propertyA.rent)}</strong> • ${alert.propertyA.bedrooms} Bed / ${alert.propertyA.bathrooms} Bath • ${alert.propertyA.size} sq.ft
                  </p>
                  <span class="table-subtext">Owner: ${escapeHtml(alert.propertyA.ownerId?.name || 'Unknown')} (${escapeHtml(alert.propertyA.ownerId?.email || '')})</span>
                </div>

                <div class="dup-prop-box">
                  <span class="role-chip">Listing B (${escapeHtml(alert.propertyB.verificationStatus)})</span>
                  <h4 style="margin-top:0.5rem;">${escapeHtml(alert.propertyB.title)}</h4>
                  <p class="table-subtext">${escapeHtml(alert.propertyB.location)} • ${escapeHtml(alert.propertyB.address)}</p>
                  <p style="font-size:0.84rem; margin-top:0.4rem;">
                    <strong>${formatBDT(alert.propertyB.rent)}</strong> • ${alert.propertyB.bedrooms} Bed / ${alert.propertyB.bathrooms} Bath • ${alert.propertyB.size} sq.ft
                  </p>
                  <span class="table-subtext">Owner: ${escapeHtml(alert.propertyB.ownerId?.name || 'Unknown')} (${escapeHtml(alert.propertyB.ownerId?.email || '')})</span>
                </div>
              </div>

              <div class="dup-reasons">
                ${alert.reasons.map((r) => `<span class="dup-reason-pill"><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(r)}</span>`).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;

      container.querySelectorAll('.dup-reject-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          try {
            await apiRequest(`/api/properties/${id}/verify`, {
              method: 'PATCH',
              body: JSON.stringify({
                verificationStatus: 'rejected',
                verificationNotes: 'Rejected by Admin: Flagged as duplicate listing.'
              })
            });
            showToast('Duplicate listing marked as rejected.', 'success');
            loadDuplicates();
            loadOverview();
          } catch (err) {
            showToast(err.message || 'Action failed.', 'error');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('runDupScanBtn').addEventListener('click', loadDuplicates);

  // ==========================================
  // 5. VISIT MANAGEMENT
  // ==========================================
  async function loadVisits() {
    const container = document.getElementById('visitsTableContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading visit requests...</p></div>';

    const status = document.getElementById('visitStatusFilter').value;
    const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';

    try {
      const res = await apiRequest(`/api/admin/visits${query}`);
      const visits = res.visits || [];

      if (!visits.length) {
        container.innerHTML = '<div class="empty-state-box"><i class="fa-regular fa-calendar-xmark"></i><p>No visit requests found.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Property</th>
                <th>Tenant</th>
                <th>Owner</th>
                <th>Date & Slot</th>
                <th>Status</th>
                <th>Admin Action</th>
              </tr>
            </thead>
            <tbody>
              ${visits.map((v) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(v.propertyId?.title || 'Deleted Property')}</strong>
                    <span class="table-subtext">${escapeHtml(v.propertyId?.location || '')}</span>
                  </td>
                  <td>
                    ${escapeHtml(v.tenantId?.name || 'Unknown')}
                    <span class="table-subtext">${escapeHtml(v.tenantId?.phone || '')}</span>
                  </td>
                  <td>
                    ${escapeHtml(v.ownerId?.name || 'Unknown')}
                    <span class="table-subtext">${escapeHtml(v.ownerId?.phone || '')}</span>
                  </td>
                  <td>
                    <strong>${escapeHtml(v.visitDate)}</strong>
                    <span class="table-subtext">${escapeHtml(v.visitTime)}</span>
                  </td>
                  <td><span class="status-badge status-${escapeHtml(v.status)}">${escapeHtml(v.status)}</span></td>
                  <td>
                    <select class="form-select admin-visit-status-select" data-id="${v._id}" style="height:2.2rem; font-size:0.8rem; min-width:130px;">
                      ${['pending', 'confirmed', 'completed', 'cancelled', 'rejected'].map((st) => `
                        <option value="${st}" ${v.status === st ? 'selected' : ''}>${st}</option>
                      `).join('')}
                    </select>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('.admin-visit-status-select').forEach((sel) => {
        sel.addEventListener('change', async () => {
          const id = sel.getAttribute('data-id');
          try {
            const resp = await apiRequest(`/api/visits/${id}/status`, {
              method: 'PATCH',
              body: JSON.stringify({ status: sel.value })
            });
            showToast(resp.message, 'success');
            loadVisits();
            loadOverview();
          } catch (err) {
            showToast(err.message || 'Failed to update visit status.', 'error');
            loadVisits();
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('applyVisitFilterBtn').addEventListener('click', loadVisits);
  document.getElementById('visitStatusFilter').addEventListener('change', loadVisits);

  // ==========================================
  // 6. COMPLAINT MANAGEMENT
  // ==========================================
  async function loadComplaints() {
    const container = document.getElementById('complaintsTableContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading complaints...</p></div>';

    const status = document.getElementById('complaintStatusFilter').value;
    const query = status ? `?status=${encodeURIComponent(status)}` : '';

    try {
      const res = await apiRequest(`/api/admin/complaints${query}`);
      cachedComplaints = res.complaints || [];

      if (!cachedComplaints.length) {
        container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-circle-check"></i><p>No complaints found for the selected filter.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Submitted By</th>
                <th>Subject & Category</th>
                <th>Description</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${cachedComplaints.map((c) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(c.userId?.name || 'Unknown')}</strong>
                    <span class="table-subtext">${escapeHtml(c.userId?.role || '')} • ${escapeHtml(c.userId?.email || '')}</span>
                  </td>
                  <td>
                    <strong>${escapeHtml(c.subject)}</strong>
                    <span class="table-subtext">${escapeHtml(c.category || 'Other')}</span>
                  </td>
                  <td style="max-width:260px;">
                    ${escapeHtml(c.description)}
                    ${c.adminResponse ? `<span class="table-subtext" style="color:var(--primary);">Response: ${escapeHtml(c.adminResponse)}</span>` : ''}
                  </td>
                  <td><span class="status-badge status-${escapeHtml(c.status)}">${escapeHtml(c.status.replace('_', ' '))}</span></td>
                  <td>
                    <button type="button" class="btn btn-primary btn-xs manage-complaint-btn" data-id="${c._id}">
                      Respond / Update
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('.manage-complaint-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = cachedComplaints.find((c) => c._id === btn.getAttribute('data-id'));
          if (!item) return;
          document.getElementById('complaintEditId').value = item._id;
          document.getElementById('complaintModalSubject').textContent = item.subject;
          document.getElementById('complaintModalDesc').textContent = item.description;
          document.getElementById('complaintStatusSelect').value = item.status;
          document.getElementById('complaintAdminResponse').value = item.adminResponse || '';
          document.getElementById('complaintModal').classList.add('open');
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('applyComplaintFilterBtn').addEventListener('click', loadComplaints);
  document.getElementById('complaintStatusFilter').addEventListener('change', loadComplaints);
  document.getElementById('closeComplaintModal').addEventListener('click', () => {
    document.getElementById('complaintModal').classList.remove('open');
  });

  document.getElementById('complaintUpdateForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('complaintEditId').value;
    const status = document.getElementById('complaintStatusSelect').value;
    const adminResponse = document.getElementById('complaintAdminResponse').value.trim();

    try {
      const resp = await apiRequest(`/api/complaints/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminResponse })
      });
      document.getElementById('complaintModal').classList.remove('open');
      showToast(resp.message, 'success');
      loadComplaints();
      loadOverview();
    } catch (err) {
      showToast(err.message || 'Failed to update complaint.', 'error');
    }
  });

  // ==========================================
  // 7. REPORTS & ANALYTICS
  // ==========================================
  async function loadReports() {
    const container = document.getElementById('reportsContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Generating summary report from MongoDB...</p></div>';

    try {
      const [overviewRes, reportsRes] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/admin/reports')
      ]);

      latestOverviewStats = overviewRes.stats;
      latestReportsData = reportsRes.reports;

      document.getElementById('reportGeneratedTime').textContent =
        `Live MongoDB Summary • Generated ${new Date(reportsRes.generatedAt).toLocaleString()}`;

      const locRows = latestReportsData.propertiesByLocation || [];
      const typeRows = latestReportsData.propertiesByType || [];
      const visitRows = latestReportsData.visitsByStatus || [];
      const complaintRows = latestReportsData.complaintsByStatus || [];

      const maxLocCount = Math.max(1, ...locRows.map((r) => r.totalListings));
      const maxTypeCount = Math.max(1, ...typeRows.map((r) => r.count));

      container.innerHTML = `
        <div class="reports-grid">
          <div class="dash-card" style="box-shadow:none;">
            <h3 class="dash-card-title"><i class="fa-solid fa-location-dot"></i> Properties by Neighborhood</h3>
            ${locRows.length === 0 ? '<p class="table-subtext">No properties in database yet.</p>' : locRows.map((r) => `
              <div class="report-bar-item">
                <div class="report-bar-label">
                  <span>${escapeHtml(r._id || 'Unspecified')}</span>
                  <span>${r.totalListings} listing(s) • Avg ${formatBDT(Math.round(r.avgRent || 0))}</span>
                </div>
                <div class="report-bar-track">
                  <div class="report-bar-fill" style="width:${Math.round((r.totalListings / maxLocCount) * 100)}%"></div>
                </div>
              </div>
            `).join('')}
          </div>

          <div class="dash-card" style="box-shadow:none;">
            <h3 class="dash-card-title"><i class="fa-solid fa-building"></i> Properties by Type</h3>
            ${typeRows.length === 0 ? '<p class="table-subtext">No properties in database yet.</p>' : typeRows.map((r) => `
              <div class="report-bar-item">
                <div class="report-bar-label">
                  <span>${escapeHtml(r._id || 'Other')}</span>
                  <span>${r.count} listing(s) • Avg ${formatBDT(Math.round(r.avgRent || 0))}</span>
                </div>
                <div class="report-bar-track">
                  <div class="report-bar-fill" style="width:${Math.round((r.count / maxTypeCount) * 100)}%"></div>
                </div>
              </div>
            `).join('')}
          </div>

          <div class="dash-card" style="box-shadow:none;">
            <h3 class="dash-card-title"><i class="fa-regular fa-calendar-check"></i> Visit Pipeline Breakdown</h3>
            ${visitRows.length === 0 ? '<p class="table-subtext">No visits recorded yet.</p>' : `
              <table class="dash-table" style="min-width:100%;">
                <thead><tr><th>Status</th><th>Count</th></tr></thead>
                <tbody>
                  ${visitRows.map((v) => `
                    <tr>
                      <td><span class="status-badge status-${escapeHtml(v._id)}">${escapeHtml(v._id)}</span></td>
                      <td><strong>${v.count}</strong></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>

          <div class="dash-card" style="box-shadow:none;">
            <h3 class="dash-card-title"><i class="fa-solid fa-gavel"></i> Complaint Status Summary</h3>
            ${complaintRows.length === 0 ? '<p class="table-subtext">No complaints submitted yet.</p>' : `
              <table class="dash-table" style="min-width:100%;">
                <thead><tr><th>Status</th><th>Count</th></tr></thead>
                <tbody>
                  ${complaintRows.map((c) => `
                    <tr>
                      <td><span class="status-badge status-${escapeHtml(c._id)}">${escapeHtml(c._id.replace('_', ' '))}</span></td>
                      <td><strong>${c.count}</strong></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
          </div>
        </div>
      `;
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  async function downloadSummaryCsv() {
    try {
      if (!latestOverviewStats || !latestReportsData) {
        const [ov, rp] = await Promise.all([
          apiRequest('/api/admin/overview'),
          apiRequest('/api/admin/reports')
        ]);
        latestOverviewStats = ov.stats;
        latestReportsData = rp.reports;
      }

      const lines = [
        'Section,Metric,Value',
        `Overview,Total Users,${latestOverviewStats.totalUsers}`,
        `Overview,Total Owners,${latestOverviewStats.totalOwners}`,
        `Overview,Total Tenants,${latestOverviewStats.totalTenants}`,
        `Overview,Total Properties,${latestOverviewStats.totalProperties}`,
        `Overview,Pending Properties,${latestOverviewStats.pendingProperties}`,
        `Overview,Verified Properties,${latestOverviewStats.verifiedProperties}`,
        `Overview,Rejected Properties,${latestOverviewStats.rejectedProperties}`,
        `Overview,Duplicate Alerts,${latestOverviewStats.duplicateAlertsCount}`,
        `Overview,Total Visits,${latestOverviewStats.totalVisits}`,
        `Overview,Open Complaints,${latestOverviewStats.openComplaints}`,
        `Overview,Resolved Complaints,${latestOverviewStats.resolvedComplaints}`
      ];

      (latestReportsData.propertiesByLocation || []).forEach((loc) => {
        lines.push(`Location,"${String(loc._id).replace(/"/g, '""')} (${loc.totalListings} listings)",Avg Rent ${Math.round(loc.avgRent || 0)} BDT`);
      });

      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hunting-house-bd-admin-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Admin summary report CSV downloaded.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to export report.', 'error');
    }
  }

  document.getElementById('refreshReportsBtn').addEventListener('click', loadReports);
  document.getElementById('downloadCsvBtn').addEventListener('click', downloadSummaryCsv);
  document.getElementById('exportReportCsvBtn').addEventListener('click', downloadSummaryCsv);
  document.getElementById('refreshAllBtn').addEventListener('click', () => {
    const activeBtn = document.querySelector('.admin-nav-btn.active');
    switchSection(activeBtn ? activeBtn.getAttribute('data-section') : 'overview');
    showToast('Dashboard data refreshed from MongoDB.', 'info');
  });

  // Initial load
  loadOverview();
});
