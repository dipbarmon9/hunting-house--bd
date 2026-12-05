/**
 * HUNTING HOUSE BD - TENANT DASHBOARD CONTROLLER
 * Connects all 11 Tenant sections to live MongoDB APIs:
 * Overview, Search Houses, Smart House Matching, Compare Properties,
 * Saved Properties, Active Visits, Booking History, Total Cost Calculator,
 * Submit Complaints, Profile Settings, and Logout.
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

  // 1. Enforce Tenant Authentication
  const token = getToken();
  if (!token) {
    window.location.href = 'login.html';
    return;
  }

  let currentTenant = null;
  try {
    const authRes = await apiRequest('/api/auth/me');
    if (!authRes.user) throw new Error('Unauthorized');
    if (authRes.user.role !== 'tenant' && authRes.user.role !== 'admin') {
      window.location.href = getDashboardUrl(authRes.user.role);
      return;
    }
    currentTenant = authRes.user;
    saveSession(token, currentTenant);
  } catch {
    clearSession();
    window.location.href = 'login.html';
    return;
  }

  // State
  let verifiedPropertiesCache = [];
  let savedIdSet = new Set();
  let compareIdList = [];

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

  function populateProfile() {
    const initials = (currentTenant.name || 'T')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
    document.getElementById('dashAvatar').textContent = initials || 'T';
    document.getElementById('dashUserName').textContent = currentTenant.name || 'Tenant';
    document.getElementById('dashUserEmail').textContent = currentTenant.email || '';
    document.getElementById('dashBannerName').textContent = currentTenant.name || 'Tenant';

    document.getElementById('tProfName').value = currentTenant.name || '';
    document.getElementById('tProfEmail').value = currentTenant.email || '';
    document.getElementById('tProfPhone').value = currentTenant.phone || '';
    document.getElementById('tProfAddress').value = currentTenant.address || '';
  }

  populateProfile();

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
    else if (sectionKey === 'search') loadSearchHouses();
    else if (sectionKey === 'matching') runSmartMatch();
    else if (sectionKey === 'compare') loadCompareView();
    else if (sectionKey === 'saved') loadSavedProperties();
    else if (sectionKey === 'visits') loadTenantVisits();
    else if (sectionKey === 'history') loadTenantHistory();
    else if (sectionKey === 'complaints') loadTenantComplaints();
  }

  document.querySelectorAll('.admin-nav-btn, .mobile-sec-link').forEach((btn) => {
    btn.addEventListener('click', () => switchSection(btn.getAttribute('data-section')));
  });

  document.getElementById('tenantQuickMatchBtn').addEventListener('click', () => switchSection('matching'));
  document.getElementById('bannerSearchBtn').addEventListener('click', () => switchSection('search'));
  document.getElementById('overviewToVisitsBtn').addEventListener('click', () => switchSection('visits'));
  document.getElementById('goToCompareBtn').addEventListener('click', () => switchSection('compare'));

  // ==========================================
  // SHARED PROPERTY CARD RENDERER
  // ==========================================
  function updateCompareTrayUI() {
    document.getElementById('navCountCompare').textContent = compareIdList.length;
    const banner = document.getElementById('compareTrayBanner');
    const countSpan = document.getElementById('compareTrayCount');
    if (banner && countSpan) {
      countSpan.textContent = compareIdList.length;
      banner.style.display = compareIdList.length > 0 ? 'flex' : 'none';
    }
  }

  function renderPropertyCardsGrid(list, containerEl, options = {}) {
    if (!list.length) {
      containerEl.innerHTML = `
        <div class="empty-state-box">
          <i class="fa-solid fa-house-circle-xmark"></i>
          <p>${escapeHtml(options.emptyMessage || 'No verified properties found.')}</p>
        </div>
      `;
      return;
    }

    containerEl.innerHTML = `
      <div class="owner-prop-grid">
        ${list.map((p) => {
          const cover = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80';
          const isSaved = savedIdSet.has(p._id);
          const isCompared = compareIdList.includes(p._id);
          const totalMonthly = p.costBreakdown ? p.costBreakdown.totalMonthlyCost : p.rent;

          return `
            <div class="owner-prop-card">
              <div class="owner-prop-thumb-wrap">
                <img src="${escapeHtml(cover)}" alt="${escapeHtml(p.title)}" class="owner-prop-thumb">
                <div class="owner-prop-status-overlay">
                  <span class="status-badge status-verified"><i class="fa-solid fa-shield-check"></i> Verified</span>
                </div>
                ${typeof p.matchScore === 'number' ? `<div class="match-score-pill">${p.matchScore}% Match</div>` : ''}
              </div>

              <div class="owner-prop-body">
                <span class="table-subtext"><i class="fa-solid fa-location-dot text-green"></i> ${escapeHtml(p.location)} • ${escapeHtml(p.propertyType)}</span>
                <h4>${escapeHtml(p.title)}</h4>
                <div style="font-family:var(--font-heading); font-size:1.1rem; font-weight:800; color:var(--primary);">
                  ${formatBDT(p.rent)} <small style="font-weight:500; font-size:0.75rem; color:var(--text-muted);">/mo (Est. Total: ${formatBDT(totalMonthly)})</small>
                </div>

                <div class="owner-prop-meta">
                  <span><i class="fa-solid fa-bed text-green"></i> ${p.bedrooms} Beds</span>
                  <span><i class="fa-solid fa-bath text-green"></i> ${p.bathrooms} Baths</span>
                  <span><i class="fa-solid fa-ruler-combined text-green"></i> ${p.size} sq.ft</span>
                </div>

                ${Array.isArray(p.matchReasons) && p.matchReasons.length ? `
                  <div class="match-reasons-list">
                    ${p.matchReasons.slice(0, 3).map((r) => `<span class="match-reason-tag">${escapeHtml(r)}</span>`).join('')}
                  </div>
                ` : ''}

                <div class="action-btn-group" style="margin-top:auto;">
                  <button type="button" class="btn btn-outline btn-xs t-view-prop-btn" data-id="${p._id}">
                    Details
                  </button>
                  <button type="button" class="btn btn-primary btn-xs t-sched-prop-btn" data-id="${p._id}">
                    Schedule Visit
                  </button>
                  <button type="button" class="btn ${isSaved ? 'btn-secondary' : 'btn-outline'} btn-xs t-save-prop-btn" data-id="${p._id}">
                    <i class="${isSaved ? 'fa-solid' : 'fa-regular'} fa-heart"></i> ${isSaved ? 'Saved' : 'Save'}
                  </button>
                  <button type="button" class="btn ${isCompared ? 'btn-secondary' : 'btn-outline'} btn-xs t-compare-prop-btn" data-id="${p._id}">
                    <i class="fa-solid fa-code-compare"></i> ${isCompared ? 'Added' : 'Compare'}
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    containerEl.querySelectorAll('.t-view-prop-btn').forEach((btn) => {
      btn.addEventListener('click', () => openTenantPropertyModal(btn.getAttribute('data-id')));
    });

    containerEl.querySelectorAll('.t-sched-prop-btn').forEach((btn) => {
      btn.addEventListener('click', () => openScheduleVisitModal(btn.getAttribute('data-id')));
    });

    containerEl.querySelectorAll('.t-save-prop-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        await toggleSaveProperty(id);
        renderPropertyCardsGrid(list, containerEl, options);
      });
    });

    containerEl.querySelectorAll('.t-compare-prop-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        if (compareIdList.includes(id)) {
          compareIdList = compareIdList.filter((item) => item !== id);
          showToast('Removed from comparison list.', 'info');
        } else {
          if (compareIdList.length >= 4) {
            showToast('You can compare up to 4 properties at once.', 'error');
            return;
          }
          compareIdList.push(id);
          showToast('Added to comparison list.', 'success');
        }
        updateCompareTrayUI();
        renderPropertyCardsGrid(list, containerEl, options);
      });
    });
  }

  async function syncSavedIds() {
    try {
      const res = await apiRequest('/api/tenant/saved');
      const props = res.properties || [];
      savedIdSet = new Set(props.map((p) => p._id));
      document.getElementById('navCountSaved').textContent = props.length;
      return props;
    } catch {
      return [];
    }
  }

  async function toggleSaveProperty(propertyId) {
    try {
      if (savedIdSet.has(propertyId)) {
        await apiRequest(`/api/tenant/saved/${propertyId}`, { method: 'DELETE' });
        savedIdSet.delete(propertyId);
        showToast('Removed from Saved Properties.', 'info');
      } else {
        await apiRequest(`/api/tenant/saved/${propertyId}`, { method: 'POST' });
        savedIdSet.add(propertyId);
        showToast('Saved to your favorite properties!', 'success');
      }
      document.getElementById('navCountSaved').textContent = savedIdSet.size;
      loadOverviewCountsOnly();
    } catch (err) {
      showToast(err.message || 'Failed to update saved properties.', 'error');
    }
  }

  // ==========================================
  // 1. OVERVIEW
  // ==========================================
  async function loadOverviewCountsOnly() {
    try {
      const ovRes = await apiRequest('/api/tenant/overview');
      const s = ovRes.stats;
      document.getElementById('tenantKpiVerified').textContent = s.verifiedListingsCount;
      document.getElementById('tenantKpiSaved').textContent = s.savedCount;
      document.getElementById('tenantKpiActiveVisits').textContent = s.activeVisitsCount;
      document.getElementById('tenantKpiHistory').textContent = s.historyVisitsCount;
      document.getElementById('tenantKpiComplaints').textContent = s.openComplaintsCount;

      document.getElementById('navCountVerified').textContent = s.verifiedListingsCount;
      document.getElementById('navCountSaved').textContent = s.savedCount;
      document.getElementById('navCountActiveVisits').textContent = s.activeVisitsCount;
      document.getElementById('navCountHistory').textContent = s.historyVisitsCount;
      document.getElementById('navCountTenantComplaints').textContent = s.openComplaintsCount;
    } catch {
      // Ignore silent refresh error
    }
  }

  async function loadOverview() {
    try {
      const [, visitsRes] = await Promise.all([
        loadOverviewCountsOnly(),
        apiRequest('/api/visits')
      ]);
      const activeVisits = (visitsRes.visits || []).filter((v) =>
        ['pending', 'confirmed', 'rescheduled'].includes(v.status)
      );
      renderVisitsTable(
        activeVisits.slice(0, 5),
        document.getElementById('tenantOverviewVisitsContainer'),
        true
      );
    } catch (err) {
      showToast(err.message || 'Failed to load tenant overview.', 'error');
    }
  }

  // ==========================================
  // 2. SEARCH HOUSES
  // ==========================================
  async function preloadVerifiedProperties() {
    try {
      const res = await apiRequest('/api/properties');
      verifiedPropertiesCache = res.properties || [];

      // Populate Calculator Preset & Complaint Property dropdowns
      const presetSel = document.getElementById('calcPropertyPreset');
      const compPropSel = document.getElementById('tCompProperty');
      if (presetSel) {
        presetSel.innerHTML = '<option value="">Custom Manual Entry</option>' +
          verifiedPropertiesCache.map((p) =>
            `<option value="${p._id}">${escapeHtml(p.title)} (${formatBDT(p.rent)})</option>`
          ).join('');
      }
      if (compPropSel) {
        compPropSel.innerHTML = '<option value="">None / General Complaint</option>' +
          verifiedPropertiesCache.map((p) =>
            `<option value="${p._id}">${escapeHtml(p.title)} - ${escapeHtml(p.location)}</option>`
          ).join('');
      }
    } catch {
      verifiedPropertiesCache = [];
    }
  }

  async function loadSearchHouses() {
    const container = document.getElementById('tSearchResultsContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Searching verified properties...</p></div>';

    const params = new URLSearchParams();
    const search = document.getElementById('tSearchKeyword').value.trim();
    const location = document.getElementById('tSearchLocation').value;
    const propertyType = document.getElementById('tSearchType').value;
    const maxRent = document.getElementById('tSearchMaxRent').value.trim();
    const bedrooms = document.getElementById('tSearchBeds').value;

    if (search) params.set('search', search);
    if (location) params.set('location', location);
    if (propertyType) params.set('propertyType', propertyType);
    if (maxRent) params.set('maxRent', maxRent);
    if (bedrooms) params.set('bedrooms', bedrooms);

    try {
      await syncSavedIds();
      const res = await apiRequest(`/api/properties?${params.toString()}`);
      const props = res.properties || [];
      props.forEach((p) => {
        if (!verifiedPropertiesCache.some((c) => c._id === p._id)) {
          verifiedPropertiesCache.push(p);
        }
      });
      renderPropertyCardsGrid(props, container, {
        emptyMessage: 'No verified properties match your current search filters.'
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('tApplySearchBtn').addEventListener('click', loadSearchHouses);
  document.getElementById('tSearchKeyword').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loadSearchHouses();
  });

  // ==========================================
  // 3. SMART HOUSE MATCHING
  // ==========================================
  async function runSmartMatch() {
    const container = document.getElementById('smartMatchResultsContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Running Smart House Matching algorithm...</p></div>';

    const facilities = Array.from(
      document.querySelectorAll('#matchFacilitiesGrid input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    const payload = {
      location: document.getElementById('matchLocation').value,
      maxBudget: Number(document.getElementById('matchMaxBudget').value) || 0,
      bedrooms: document.getElementById('matchBedrooms').value,
      propertyType: document.getElementById('matchType').value,
      facilities
    };

    try {
      await syncSavedIds();
      const res = await apiRequest('/api/properties/match', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      renderPropertyCardsGrid(res.properties || [], container, {
        emptyMessage: 'No verified listings found in database yet.'
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('smartMatchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    runSmartMatch();
  });

  // ==========================================
  // 4. COMPARE PROPERTIES (RENT COMPARISON)
  // ==========================================
  async function loadCompareView() {
    const container = document.getElementById('compareTableContainer');
    if (compareIdList.length < 2) {
      container.innerHTML = `
        <div class="empty-state-box">
          <i class="fa-solid fa-code-compare"></i>
          <p>Select at least <strong>2 properties</strong> (up to 4) using the "Compare" button in Search Houses, Smart Matching, or Saved Properties.</p>
          <button type="button" class="btn btn-primary btn-sm" id="jumpToSearchFromCompare" style="margin-top:0.75rem;">
            Browse Houses to Compare
          </button>
        </div>
      `;
      document.getElementById('jumpToSearchFromCompare').addEventListener('click', () => switchSection('search'));
      return;
    }

    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Generating side-by-side rent & cost comparison...</p></div>';
    try {
      const res = await apiRequest('/api/properties/compare', {
        method: 'POST',
        body: JSON.stringify({ propertyIds: compareIdList })
      });
      const list = res.properties || [];
      if (list.length < 2) {
        container.innerHTML = '<div class="empty-state-box"><p>Selected properties are no longer available.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="dash-table-wrap">
          <table class="dash-table compare-table">
            <thead>
              <tr>
                <th>Attribute</th>
                ${list.map((p) => `<th>${escapeHtml(p.title)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Location</td>
                ${list.map((p) => `<td>${escapeHtml(p.location)}<span class="table-subtext">${escapeHtml(p.address)}</span></td>`).join('')}
              </tr>
              <tr>
                <td>Property Type</td>
                ${list.map((p) => `<td>${escapeHtml(p.propertyType)}</td>`).join('')}
              </tr>
              <tr>
                <td>Base Monthly Rent</td>
                ${list.map((p) => `<td><strong>${formatBDT(p.costBreakdown.baseRent)}</strong></td>`).join('')}
              </tr>
              <tr>
                <td>Service Charge</td>
                ${list.map((p) => `<td>${formatBDT(p.costBreakdown.serviceCharge)}</td>`).join('')}
              </tr>
              <tr>
                <td>Utilities (DESCO/WASA)</td>
                ${list.map((p) => `<td>${formatBDT(p.costBreakdown.utilitiesEstimate)}</td>`).join('')}
              </tr>
              <tr>
                <td>Gas (${escapeHtml('Supply')})</td>
                ${list.map((p) => `<td>${formatBDT(p.costBreakdown.gasCost)} (${escapeHtml(p.costBreakdown.gasType)})</td>`).join('')}
              </tr>
              <tr>
                <td>Estimated Total / Month</td>
                ${list.map((p) => `<td style="color:var(--primary); font-size:1rem;"><strong>${formatBDT(p.costBreakdown.totalMonthlyCost)}</strong></td>`).join('')}
              </tr>
              <tr>
                <td>Security Deposit</td>
                ${list.map((p) => `<td>${formatBDT(p.costBreakdown.securityDeposit)} (${p.costBreakdown.advanceMonths} mo)</td>`).join('')}
              </tr>
              <tr>
                <td>Size & Rent/sq.ft</td>
                ${list.map((p) => `<td>${p.size} sq.ft <span class="table-subtext">${formatBDT(p.costBreakdown.rentPerSqFt)} / sq.ft</span></td>`).join('')}
              </tr>
              <tr>
                <td>Bedrooms / Bathrooms</td>
                ${list.map((p) => `<td>${p.bedrooms} Bed / ${p.bathrooms} Bath</td>`).join('')}
              </tr>
              <tr>
                <td>Facilities</td>
                ${list.map((p) => `<td>${(p.facilities || []).map((f) => escapeHtml(f)).join(', ') || '—'}</td>`).join('')}
              </tr>
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  function clearCompare() {
    compareIdList = [];
    updateCompareTrayUI();
  }

  document.getElementById('clearCompareBtn').addEventListener('click', () => {
    clearCompare();
    loadSearchHouses();
  });
  document.getElementById('clearComparePageBtn').addEventListener('click', () => {
    clearCompare();
    loadCompareView();
  });

  // ==========================================
  // 5. SAVED PROPERTIES
  // ==========================================
  async function loadSavedProperties() {
    const container = document.getElementById('savedPropertiesContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading your saved properties...</p></div>';
    try {
      const savedList = await syncSavedIds();
      renderPropertyCardsGrid(savedList, container, {
        emptyMessage: 'You have not saved any favorite properties yet.'
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  // ==========================================
  // 6 & 7. MY VISIT REQUESTS & BOOKING HISTORY
  // ==========================================
  function renderVisitsTable(visits, container, allowCancel = false) {
    if (!visits.length) {
      container.innerHTML = '<div class="empty-state-box"><i class="fa-regular fa-calendar-xmark"></i><p>No visit records found.</p></div>';
      return;
    }

    container.innerHTML = `
      <div class="dash-table-wrap">
        <table class="dash-table">
          <thead>
            <tr>
              <th>Property</th>
              <th>Owner Contact</th>
              <th>Scheduled Date & Slot</th>
              <th>Type</th>
              <th>Status</th>
              ${allowCancel ? '<th>Action</th>' : ''}
            </tr>
          </thead>
          <tbody>
            ${visits.map((v) => `
              <tr>
                <td>
                  <strong>${escapeHtml(v.propertyId?.title || 'Property')}</strong>
                  <span class="table-subtext">${escapeHtml(v.propertyId?.location || '')} • ${formatBDT(v.propertyId?.rent || 0)}/mo</span>
                </td>
                <td>
                  ${escapeHtml(v.ownerId?.name || 'Owner')}
                  <span class="table-subtext">${escapeHtml(v.ownerId?.phone || '')}</span>
                </td>
                <td>
                  <strong>${escapeHtml(v.visitDate)}</strong>
                  <span class="table-subtext">${escapeHtml(v.visitTime)}</span>
                </td>
                <td>${escapeHtml(v.visitType || 'Physical Visit')}</td>
                <td><span class="status-badge status-${escapeHtml(v.status)}">${escapeHtml(v.status)}</span></td>
                ${allowCancel ? `
                  <td>
                    <button type="button" class="btn btn-danger-outline btn-xs cancel-visit-btn" data-id="${v._id}">
                      Cancel Visit
                    </button>
                  </td>
                ` : ''}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    if (allowCancel) {
      container.querySelectorAll('.cancel-visit-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            const resp = await apiRequest(`/api/visits/${btn.getAttribute('data-id')}/status`, {
              method: 'PATCH',
              body: JSON.stringify({ status: 'cancelled' })
            });
            showToast(resp.message, 'info');
            loadTenantVisits();
            loadOverview();
          } catch (err) {
            showToast(err.message || 'Failed to cancel visit.', 'error');
          }
        });
      });
    }
  }

  async function loadTenantVisits() {
    const container = document.getElementById('tenantActiveVisitsContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading active visits...</p></div>';
    try {
      const res = await apiRequest('/api/visits');
      const active = (res.visits || []).filter((v) => ['pending', 'confirmed', 'rescheduled'].includes(v.status));
      renderVisitsTable(active, container, true);
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  async function loadTenantHistory() {
    const container = document.getElementById('tenantHistoryContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading booking history...</p></div>';
    try {
      const res = await apiRequest('/api/visits');
      const history = (res.visits || []).filter((v) => ['completed', 'cancelled', 'rejected'].includes(v.status));
      renderVisitsTable(history, container, false);
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  // Property Details Modal & Schedule Visit Modal
  function openTenantPropertyModal(id) {
    const p = verifiedPropertiesCache.find((item) => item._id === id);
    if (!p) return;

    const cost = p.costBreakdown || {
      baseRent: p.rent,
      serviceCharge: p.serviceCharge || 0,
      utilitiesEstimate: p.utilitiesEstimate || 0,
      gasType: p.gasType || 'Titas Pipeline',
      gasCost: 1080,
      totalMonthlyCost: p.rent + (p.serviceCharge || 0) + (p.utilitiesEstimate || 0) + 1080,
      advanceMonths: p.advanceMonths ?? 2,
      securityDeposit: p.rent * (p.advanceMonths ?? 2)
    };

    const cover = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80';
    document.getElementById('tenantPropertyModalBody').innerHTML = `
      <div class="pm-hero-img-wrap">
        <img src="${escapeHtml(cover)}" alt="${escapeHtml(p.title)}" class="pm-hero-img">
      </div>
      <div class="pm-body">
        <div class="pm-header-row">
          <div>
            <span class="property-location"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(p.address)}</span>
            <h2 class="pm-title">${escapeHtml(p.title)}</h2>
          </div>
          <div class="pm-price">${formatBDT(p.rent)} <small style="font-size:0.75rem;">/mo</small></div>
        </div>
        <div class="pm-specs-grid">
          <div class="pm-spec-box"><i class="fa-solid fa-bed"></i><div><span class="pm-spec-label">Bedrooms</span><span class="pm-spec-val">${p.bedrooms}</span></div></div>
          <div class="pm-spec-box"><i class="fa-solid fa-bath"></i><div><span class="pm-spec-label">Bathrooms</span><span class="pm-spec-val">${p.bathrooms}</span></div></div>
          <div class="pm-spec-box"><i class="fa-solid fa-ruler-combined"></i><div><span class="pm-spec-label">Size</span><span class="pm-spec-val">${p.size} sq.ft</span></div></div>
          <div class="pm-spec-box"><i class="fa-solid fa-building"></i><div><span class="pm-spec-label">Type</span><span class="pm-spec-val">${escapeHtml(p.propertyType)}</span></div></div>
        </div>
        <p style="font-size:0.94rem; margin-bottom:1.25rem;">${escapeHtml(p.description)}</p>
        <div class="pm-cost-breakdown">
          <div class="pm-breakdown-title"><i class="fa-solid fa-calculator text-green"></i> Total Monthly Expense Breakdown</div>
          <table class="pm-breakdown-table">
            <tr><td>Base Rent</td><td>${formatBDT(cost.baseRent)}</td></tr>
            <tr><td>Service Charge</td><td>+ ${formatBDT(cost.serviceCharge)}</td></tr>
            <tr><td>Utilities (DESCO/WASA)</td><td>+ ${formatBDT(cost.utilitiesEstimate)}</td></tr>
            <tr><td>Gas (${escapeHtml(cost.gasType)})</td><td>+ ${formatBDT(cost.gasCost)}</td></tr>
            <tr class="total-row"><td>Total Monthly Expense</td><td style="color:var(--primary);">${formatBDT(cost.totalMonthlyCost)}</td></tr>
          </table>
        </div>
        <div class="pm-amenities-list">
          ${(p.facilities || []).map((f) => `<span class="pm-amenity-pill"><i class="fa-solid fa-circle-check"></i> ${escapeHtml(f)}</span>`).join('')}
        </div>
        <button type="button" class="btn btn-primary w-100" id="modalOpenSchedBtn">
          <i class="fa-regular fa-calendar-check"></i> Schedule a Visit
        </button>
      </div>
    `;
    document.getElementById('modalOpenSchedBtn').addEventListener('click', () => {
      document.getElementById('tenantPropertyModal').classList.remove('open');
      openScheduleVisitModal(p._id);
    });
    document.getElementById('tenantPropertyModal').classList.add('open');
  }

  function openScheduleVisitModal(id) {
    const p = verifiedPropertiesCache.find((item) => item._id === id);
    if (!p) return;

    document.getElementById('tSchedPropId').value = p._id;
    document.getElementById('tSchedTitle').textContent = p.title;
    document.getElementById('tSchedLoc').textContent = `${p.location} • ${p.address}`;

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dateInput = document.getElementById('tVisitDate');
    dateInput.min = new Date().toISOString().slice(0, 10);
    dateInput.value = tomorrow;

    document.getElementById('tenantScheduleModal').classList.add('open');
  }

  document.getElementById('closeTenantPropModal').addEventListener('click', () => {
    document.getElementById('tenantPropertyModal').classList.remove('open');
  });
  document.getElementById('closeTenantScheduleModal').addEventListener('click', () => {
    document.getElementById('tenantScheduleModal').classList.remove('open');
  });

  document.getElementById('tenantScheduleForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      propertyId: document.getElementById('tSchedPropId').value,
      visitDate: document.getElementById('tVisitDate').value,
      visitTime: document.getElementById('tVisitTime').value,
      visitType: document.querySelector('input[name="tVisitType"]:checked')?.value || 'Physical Visit',
      notes: document.getElementById('tVisitNotes').value.trim()
    };

    try {
      const resp = await apiRequest('/api/visits', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      document.getElementById('tenantScheduleModal').classList.remove('open');
      document.getElementById('tenantScheduleForm').reset();
      showToast(resp.message, 'success');
      loadOverview();
      switchSection('visits');
    } catch (err) {
      showToast(err.message || 'Failed to schedule visit.', 'error');
    }
  });

  // ==========================================
  // 8. TOTAL COST CALCULATOR
  // ==========================================
  document.getElementById('calcPropertyPreset').addEventListener('change', (e) => {
    const p = verifiedPropertiesCache.find((item) => item._id === e.target.value);
    if (!p) return;
    document.getElementById('tCalcRent').value = p.rent || 0;
    document.getElementById('tCalcService').value = p.serviceCharge || 0;
    document.getElementById('tCalcUtilities').value = p.utilitiesEstimate || 0;
    document.getElementById('tCalcGas').value = p.gasType || 'Titas Pipeline';
    document.getElementById('tCalcAdvance').value = p.advanceMonths ?? 2;
    calculateTenantExpenses();
  });

  async function calculateTenantExpenses() {
    const payload = {
      rent: Number(document.getElementById('tCalcRent').value || 0),
      serviceCharge: Number(document.getElementById('tCalcService').value || 0),
      utilitiesEstimate: Number(document.getElementById('tCalcUtilities').value || 0),
      additionalCosts: Number(document.getElementById('tCalcAdditional').value || 0),
      gasType: document.getElementById('tCalcGas').value,
      advanceMonths: Number(document.getElementById('tCalcAdvance').value || 0)
    };

    try {
      const res = await apiRequest('/api/properties/calculate-cost', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      const b = res.breakdown;
      document.getElementById('tCalcTotalDisplay').textContent = formatBDT(b.totalMonthlyCost);
      document.getElementById('tCalcDepositDisplay').textContent = formatBDT(b.securityDeposit);
      document.getElementById('tCalcBreakdownLines').innerHTML = `
        Base Rent: ${formatBDT(b.baseRent)}<br>
        Service Charge: ${formatBDT(b.serviceCharge)}<br>
        Utilities (DESCO/WASA): ${formatBDT(b.utilitiesEstimate)}<br>
        Gas Supply (${escapeHtml(b.gasType)}): ${formatBDT(b.gasCost)}<br>
        Additional Costs: ${formatBDT(b.additionalCosts)}
      `;
    } catch (err) {
      showToast(err.message || 'Calculation failed.', 'error');
    }
  }

  document.getElementById('tenantCostCalcForm').addEventListener('submit', (e) => {
    e.preventDefault();
    calculateTenantExpenses();
  });

  // ==========================================
  // 9. SUBMIT COMPLAINTS
  // ==========================================
  async function loadTenantComplaints() {
    const container = document.getElementById('tenantComplaintsContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading complaints...</p></div>';
    try {
      const res = await apiRequest('/api/complaints');
      const list = res.complaints || [];
      if (!list.length) {
        container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-circle-check"></i><p>You have no submitted complaints.</p></div>';
        return;
      }

      container.innerHTML = `
        <div class="dash-table-wrap">
          <table class="dash-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Description</th>
                <th>Status</th>
                <th>Admin Response</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${list.map((c) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(c.subject)}</strong>
                    <span class="table-subtext">${escapeHtml(c.category)}</span>
                  </td>
                  <td>${escapeHtml(c.description)}</td>
                  <td><span class="status-badge status-${escapeHtml(c.status)}">${escapeHtml(c.status.replace('_', ' '))}</span></td>
                  <td>${c.adminResponse ? escapeHtml(c.adminResponse) : '<span class="table-subtext">Pending Admin review</span>'}</td>
                  <td>
                    ${c.status === 'open' ? `
                      <button type="button" class="btn btn-danger-outline btn-xs t-del-comp-btn" data-id="${c._id}">Withdraw</button>
                    ` : '—'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('.t-del-comp-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            const resp = await apiRequest(`/api/complaints/${btn.getAttribute('data-id')}`, { method: 'DELETE' });
            showToast(resp.message, 'info');
            loadTenantComplaints();
            loadOverview();
          } catch (err) {
            showToast(err.message || 'Failed to withdraw complaint.', 'error');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('tenantComplaintForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      category: document.getElementById('tCompCategory').value,
      propertyId: document.getElementById('tCompProperty').value || null,
      subject: document.getElementById('tCompSubject').value.trim(),
      description: document.getElementById('tCompDesc').value.trim()
    };

    try {
      const resp = await apiRequest('/api/complaints', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      document.getElementById('tenantComplaintForm').reset();
      showToast(resp.message, 'success');
      loadTenantComplaints();
      loadOverview();
    } catch (err) {
      showToast(err.message || 'Failed to submit complaint.', 'error');
    }
  });

  // ==========================================
  // 10. PROFILE SETTINGS
  // ==========================================
  document.getElementById('tenantProfileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById('tProfName').value.trim(),
      phone: document.getElementById('tProfPhone').value.trim(),
      address: document.getElementById('tProfAddress').value.trim()
    };

    try {
      const resp = await apiRequest(`/api/users/${currentTenant.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      currentTenant = resp.user;
      saveSession(token, currentTenant);
      populateProfile();
      showToast(resp.message || 'Profile updated successfully!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update profile.', 'error');
    }
  });

  // Initial Load
  await preloadVerifiedProperties();
  await syncSavedIds();
  await loadOverview();
  calculateTenantExpenses();
});
