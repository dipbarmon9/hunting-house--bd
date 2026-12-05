/**
 * HUNTING HOUSE BD - OWNER DASHBOARD CONTROLLER
 * Handles Owner KPI overview, property CRUD + secure image upload,
 * verification status tracking, visit accept/reject, complaints, and profile settings.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const {
    getToken,
    saveSession,
    clearSession,
    getDashboardUrl,
    apiRequest,
    apiUpload,
    logout,
    showToast
  } = window.HHBDAuth;

  // 1. Enforce Owner Authentication
  const token = getToken();
  if (!token) {
    window.location.href = 'login.html';
    return;
  }

  let currentOwner = null;
  try {
    const authRes = await apiRequest('/api/auth/me');
    if (!authRes.user) throw new Error('Unauthorized');
    if (authRes.user.role !== 'owner' && authRes.user.role !== 'admin') {
      window.location.href = getDashboardUrl(authRes.user.role);
      return;
    }
    currentOwner = authRes.user;
    saveSession(token, currentOwner);
  } catch {
    clearSession();
    window.location.href = 'login.html';
    return;
  }

  // State
  let addFormImages = [];
  let editFormImages = [];
  let myPropertiesCache = [];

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

  function populateProfileHeader() {
    const initials = (currentOwner.name || 'O')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');

    document.getElementById('dashAvatar').textContent = initials || 'O';
    document.getElementById('dashUserName').textContent = currentOwner.name || 'Owner';
    document.getElementById('dashUserEmail').textContent = currentOwner.email || '';
    document.getElementById('dashBannerName').textContent = currentOwner.name || 'Property Owner';

    document.getElementById('profName').value = currentOwner.name || '';
    document.getElementById('profEmail').value = currentOwner.email || '';
    document.getElementById('profPhone').value = currentOwner.phone || '';
    document.getElementById('profAddress').value = currentOwner.address || '';
  }

  populateProfileHeader();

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

  // Section Navigation
  function switchSection(sectionKey) {
    document.querySelectorAll('.admin-nav-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-section') === sectionKey);
    });
    document.querySelectorAll('.admin-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `section-${sectionKey}`);
    });
    closeDrawer();

    if (sectionKey === 'overview') loadOverview();
    else if (sectionKey === 'my-properties') loadMyProperties();
    else if (sectionKey === 'visits') loadOwnerVisits();
    else if (sectionKey === 'complaints') loadOwnerComplaints();
  }

  document.querySelectorAll('.admin-nav-btn, .mobile-sec-link').forEach((btn) => {
    btn.addEventListener('click', () => switchSection(btn.getAttribute('data-section')));
  });

  document.getElementById('ownerQuickAddBtn').addEventListener('click', () => switchSection('add-property'));
  document.getElementById('bannerAddPropBtn').addEventListener('click', () => switchSection('add-property'));
  document.getElementById('overviewVisitsBtn').addEventListener('click', () => switchSection('visits'));

  // ==========================================
  // 1. OVERVIEW
  // ==========================================
  async function loadOverview() {
    try {
      const [overviewRes, visitsRes] = await Promise.all([
        apiRequest('/api/owner/overview'),
        apiRequest('/api/visits')
      ]);

      const s = overviewRes.stats;
      document.getElementById('ownerKpiTotalProps').textContent = s.totalProperties;
      document.getElementById('ownerKpiVerifiedProps').textContent = s.verifiedProperties;
      document.getElementById('ownerKpiPendingProps').textContent = s.pendingProperties;
      document.getElementById('ownerKpiRejectedProps').textContent = s.rejectedProperties;
      document.getElementById('ownerKpiPendingVisits').textContent = s.pendingVisits;
      document.getElementById('ownerKpiConfirmedVisits').textContent = s.confirmedVisits;

      document.getElementById('navCountMyProps').textContent = s.totalProperties;
      document.getElementById('navCountOwnerVisits').textContent = s.pendingVisits;
      document.getElementById('navCountOwnerComplaints').textContent = s.openComplaints;

      renderVisitsTable(
        visitsRes.visits ? visitsRes.visits.slice(0, 5) : [],
        document.getElementById('ownerOverviewVisitsContainer')
      );
    } catch (err) {
      showToast(err.message || 'Failed to load owner overview.', 'error');
    }
  }

  // ==========================================
  // 2. IMAGE UPLOAD & GALLERY THUMBNAILS
  // ==========================================
  function renderThumbs(imagesArr, containerEl, onRemove) {
    if (!imagesArr.length) {
      containerEl.innerHTML = '';
      return;
    }
    containerEl.innerHTML = imagesArr.map((url, idx) => `
      <div class="uploaded-thumb-card">
        <img src="${escapeHtml(url)}" alt="Property image ${idx + 1}">
        <button type="button" class="remove-thumb-btn" data-index="${idx}" title="Remove image">&times;</button>
      </div>
    `).join('');

    containerEl.querySelectorAll('.remove-thumb-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-index'));
        onRemove(idx);
      });
    });
  }

  async function handleFileUpload(files, targetArray, thumbsEl, onUpdate) {
    if (!files || !files.length) return;
    const formData = new FormData();
    Array.from(files).slice(0, 8).forEach((file) => {
      formData.append('images', file);
    });

    try {
      const res = await apiUpload('/api/properties/upload-images', formData);
      (res.images || []).forEach((imgUrl) => {
        if (!targetArray.includes(imgUrl)) targetArray.push(imgUrl);
      });
      onUpdate();
      showToast(res.message || 'Images uploaded!', 'success');
    } catch (err) {
      showToast(err.message || 'Image upload failed.', 'error');
    }
  }

  const addThumbsEl = document.getElementById('addUploadedThumbs');
  const refreshAddThumbs = () => {
    renderThumbs(addFormImages, addThumbsEl, (idx) => {
      addFormImages.splice(idx, 1);
      refreshAddThumbs();
    });
  };

  document.getElementById('triggerAddUploadBtn').addEventListener('click', () => {
    document.getElementById('addImageFilesInput').click();
  });

  document.getElementById('addImageFilesInput').addEventListener('change', (e) => {
    handleFileUpload(e.target.files, addFormImages, addThumbsEl, refreshAddThumbs);
    e.target.value = '';
  });

  document.getElementById('addImageUrlBtn').addEventListener('click', () => {
    const urlInput = document.getElementById('addImageUrlInput');
    const url = urlInput.value.trim();
    if (!/^https?:\/\/.+/i.test(url)) {
      showToast('Please enter a valid http:// or https:// image URL.', 'error');
      return;
    }
    if (!addFormImages.includes(url)) {
      addFormImages.push(url);
      refreshAddThumbs();
    }
    urlInput.value = '';
  });

  // ==========================================
  // 3. ADD NEW PROPERTY FORM
  // ==========================================
  document.getElementById('addPropertyForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const checkedFacilities = Array.from(
      document.querySelectorAll('#addFacilitiesGrid input[type="checkbox"]:checked')
    ).map((cb) => cb.value);

    const customFacilities = document.getElementById('propCustomFacilities').value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: document.getElementById('propTitle').value.trim(),
      propertyType: document.getElementById('propType').value,
      location: document.getElementById('propLocation').value,
      address: document.getElementById('propAddress').value.trim(),
      rent: Number(document.getElementById('propRent').value),
      size: Number(document.getElementById('propSize').value),
      bedrooms: Number(document.getElementById('propBedrooms').value),
      bathrooms: Number(document.getElementById('propBathrooms').value),
      serviceCharge: Number(document.getElementById('propServiceCharge').value || 0),
      utilitiesEstimate: Number(document.getElementById('propUtilities').value || 0),
      gasType: document.getElementById('propGasType').value,
      floor: document.getElementById('propFloor').value.trim(),
      description: document.getElementById('propDescription').value.trim(),
      facilities: [...new Set([...checkedFacilities, ...customFacilities])],
      images: addFormImages
    };

    if (payload.images.length === 0) {
      showToast('Please upload at least one property image or add an image URL.', 'error');
      return;
    }

    const submitBtn = document.getElementById('submitNewPropertyBtn');
    const origHtml = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving property...';

    try {
      const res = await apiRequest('/api/properties', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      document.getElementById('addPropertyForm').reset();
      addFormImages = [];
      refreshAddThumbs();

      if (res.duplicateWarning) {
        showToast(res.message, 'info', 6000);
      } else {
        showToast(res.message || 'Property submitted for Admin verification!', 'success');
      }

      loadOverview();
      switchSection('my-properties');
    } catch (err) {
      showToast(err.message || 'Failed to add property.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = origHtml;
    }
  });

  // ==========================================
  // 4. MY PROPERTIES (READ, EDIT, DELETE, VERIFICATION STATUS)
  // ==========================================
  async function loadMyProperties() {
    const container = document.getElementById('ownerPropertiesContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading your properties...</p></div>';

    const statusFilter = document.getElementById('ownerPropStatusFilter').value;
    const query = statusFilter ? `?verificationStatus=${encodeURIComponent(statusFilter)}` : '';

    try {
      const res = await apiRequest(`/api/properties/my/listings${query}`);
      myPropertiesCache = res.properties || [];

      if (!myPropertiesCache.length) {
        container.innerHTML = `
          <div class="empty-state-box">
            <i class="fa-solid fa-house-chimney"></i>
            <p>You have no properties matching this filter yet.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="owner-prop-grid">
          ${myPropertiesCache.map((p) => {
            const cover = (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80';
            const statusText = p.verificationStatus === 'verified'
              ? 'Verified • Live on Public Site'
              : p.verificationStatus === 'rejected'
                ? 'Rejected by Admin'
                : 'Pending Admin Verification';

            return `
              <div class="owner-prop-card">
                <div class="owner-prop-thumb-wrap">
                  <img src="${escapeHtml(cover)}" alt="${escapeHtml(p.title)}" class="owner-prop-thumb">
                  <div class="owner-prop-status-overlay">
                    <span class="status-badge status-${escapeHtml(p.verificationStatus)}">${escapeHtml(statusText)}</span>
                  </div>
                  <div class="owner-prop-count-overlay">
                    <i class="fa-regular fa-images"></i> ${(p.images || []).length}
                  </div>
                </div>

                <div class="owner-prop-body">
                  <span class="table-subtext"><i class="fa-solid fa-location-dot text-green"></i> ${escapeHtml(p.location)} • ${escapeHtml(p.propertyType)}</span>
                  <h4>${escapeHtml(p.title)}</h4>
                  <div style="font-family:var(--font-heading); font-size:1.15rem; font-weight:800; color:var(--primary);">
                    ${formatBDT(p.rent)} <small style="font-weight:500; font-size:0.78rem; color:var(--text-muted);">/ month</small>
                  </div>

                  <div class="owner-prop-meta">
                    <span><i class="fa-solid fa-bed text-green"></i> ${p.bedrooms} Beds</span>
                    <span><i class="fa-solid fa-bath text-green"></i> ${p.bathrooms} Baths</span>
                    <span><i class="fa-solid fa-ruler-combined text-green"></i> ${p.size} sq.ft</span>
                  </div>

                  ${p.verificationNotes ? `
                    <div class="owner-prop-notes ${p.verificationStatus === 'rejected' ? 'rejected' : ''}">
                      <strong>Admin Note:</strong> ${escapeHtml(p.verificationNotes)}
                    </div>
                  ` : ''}

                  <div class="action-btn-group" style="margin-top:auto;">
                    <button type="button" class="btn btn-outline btn-xs edit-prop-btn" data-id="${p._id}">
                      <i class="fa-regular fa-pen-to-square"></i> Edit
                    </button>
                    <button type="button" class="btn btn-danger-outline btn-xs delete-prop-btn" data-id="${p._id}">
                      <i class="fa-solid fa-trash"></i> Delete
                    </button>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      container.querySelectorAll('.edit-prop-btn').forEach((btn) => {
        btn.addEventListener('click', () => openEditPropertyModal(btn.getAttribute('data-id')));
      });

      container.querySelectorAll('.delete-prop-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-id');
          if (!window.confirm('Delete this property permanently?')) return;
          try {
            const resp = await apiRequest(`/api/properties/${id}`, { method: 'DELETE' });
            showToast(resp.message, 'success');
            loadMyProperties();
            loadOverview();
          } catch (err) {
            showToast(err.message || 'Failed to delete property.', 'error');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('ownerPropStatusFilter').addEventListener('change', loadMyProperties);

  // Edit Modal Logic
  const editThumbsEl = document.getElementById('editUploadedThumbs');
  const refreshEditThumbs = () => {
    renderThumbs(editFormImages, editThumbsEl, (idx) => {
      editFormImages.splice(idx, 1);
      refreshEditThumbs();
    });
  };

  function openEditPropertyModal(id) {
    const prop = myPropertiesCache.find((p) => p._id === id);
    if (!prop) return;

    document.getElementById('editPropId').value = prop._id;
    document.getElementById('editPropTitle').value = prop.title;
    document.getElementById('editPropType').value = prop.propertyType;
    document.getElementById('editPropLocation').value = prop.location;
    document.getElementById('editPropAddress').value = prop.address;
    document.getElementById('editPropRent').value = prop.rent;
    document.getElementById('editPropSize').value = prop.size;
    document.getElementById('editPropBedrooms').value = prop.bedrooms;
    document.getElementById('editPropBathrooms').value = prop.bathrooms;
    document.getElementById('editPropDescription').value = prop.description;
    document.getElementById('editPropFacilities').value = (prop.facilities || []).join(', ');

    editFormImages = [...(prop.images || [])];
    refreshEditThumbs();

    document.getElementById('editPropertyModal').classList.add('open');
  }

  document.getElementById('closeEditPropertyModal').addEventListener('click', () => {
    document.getElementById('editPropertyModal').classList.remove('open');
  });

  document.getElementById('triggerEditUploadBtn').addEventListener('click', () => {
    document.getElementById('editImageFilesInput').click();
  });

  document.getElementById('editImageFilesInput').addEventListener('change', (e) => {
    handleFileUpload(e.target.files, editFormImages, editThumbsEl, refreshEditThumbs);
    e.target.value = '';
  });

  document.getElementById('editPropertyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editPropId').value;

    if (!editFormImages.length) {
      showToast('Property must keep at least one image.', 'error');
      return;
    }

    const payload = {
      title: document.getElementById('editPropTitle').value.trim(),
      propertyType: document.getElementById('editPropType').value,
      location: document.getElementById('editPropLocation').value.trim(),
      address: document.getElementById('editPropAddress').value.trim(),
      rent: Number(document.getElementById('editPropRent').value),
      size: Number(document.getElementById('editPropSize').value),
      bedrooms: Number(document.getElementById('editPropBedrooms').value),
      bathrooms: Number(document.getElementById('editPropBathrooms').value),
      description: document.getElementById('editPropDescription').value.trim(),
      facilities: document.getElementById('editPropFacilities').value.split(',').map((s) => s.trim()).filter(Boolean),
      images: editFormImages
    };

    try {
      const resp = await apiRequest(`/api/properties/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      document.getElementById('editPropertyModal').classList.remove('open');
      showToast(resp.message, 'success');
      loadMyProperties();
      loadOverview();
    } catch (err) {
      showToast(err.message || 'Failed to update property.', 'error');
    }
  });

  // ==========================================
  // 5. TENANT VISIT REQUESTS (ACCEPT / REJECT)
  // ==========================================
  function renderVisitsTable(visits, container) {
    if (!visits.length) {
      container.innerHTML = '<div class="empty-state-box"><i class="fa-regular fa-calendar-xmark"></i><p>No tenant visit requests found.</p></div>';
      return;
    }

    container.innerHTML = `
      <div class="dash-table-wrap">
        <table class="dash-table">
          <thead>
            <tr>
              <th>Property</th>
              <th>Tenant</th>
              <th>Date & Time</th>
              <th>Type & Note</th>
              <th>Status</th>
              <th>Decision</th>
            </tr>
          </thead>
          <tbody>
            ${visits.map((v) => `
              <tr>
                <td>
                  <strong>${escapeHtml(v.propertyId?.title || 'Property')}</strong>
                  <span class="table-subtext">${escapeHtml(v.propertyId?.location || '')}</span>
                </td>
                <td>
                  <strong>${escapeHtml(v.tenantId?.name || 'Tenant')}</strong>
                  <span class="table-subtext">${escapeHtml(v.tenantId?.phone || '')}</span>
                </td>
                <td>
                  <strong>${escapeHtml(v.visitDate)}</strong>
                  <span class="table-subtext">${escapeHtml(v.visitTime)}</span>
                </td>
                <td>
                  ${escapeHtml(v.visitType || 'Physical Visit')}
                  ${v.notes ? `<span class="table-subtext">${escapeHtml(v.notes)}</span>` : ''}
                </td>
                <td><span class="status-badge status-${escapeHtml(v.status)}">${escapeHtml(v.status)}</span></td>
                <td>
                  <div class="action-btn-group">
                    ${v.status === 'pending' ? `
                      <button type="button" class="btn btn-primary btn-xs visit-action-btn" data-id="${v._id}" data-status="confirmed">
                        <i class="fa-solid fa-check"></i> Accept
                      </button>
                      <button type="button" class="btn btn-danger-outline btn-xs visit-action-btn" data-id="${v._id}" data-status="rejected">
                        <i class="fa-solid fa-xmark"></i> Reject
                      </button>
                    ` : v.status === 'confirmed' ? `
                      <button type="button" class="btn btn-outline btn-xs visit-action-btn" data-id="${v._id}" data-status="completed">
                        Mark Completed
                      </button>
                    ` : '<span class="table-subtext">Finalized</span>'}
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    container.querySelectorAll('.visit-action-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const status = btn.getAttribute('data-status');
        try {
          const resp = await apiRequest(`/api/visits/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status })
          });
          showToast(resp.message, 'success');
          loadOverview();
          loadOwnerVisits();
        } catch (err) {
          showToast(err.message || 'Failed to update visit.', 'error');
        }
      });
    });
  }

  async function loadOwnerVisits() {
    const container = document.getElementById('ownerVisitsContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading visit requests...</p></div>';
    const status = document.getElementById('ownerVisitStatusFilter').value;
    const query = status ? `?status=${encodeURIComponent(status)}` : '';

    try {
      const res = await apiRequest(`/api/visits${query}`);
      renderVisitsTable(res.visits || [], container);
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('ownerVisitStatusFilter').addEventListener('change', loadOwnerVisits);

  // ==========================================
  // 6. COMPLAINT MANAGEMENT
  // ==========================================
  async function loadOwnerComplaints() {
    const container = document.getElementById('ownerComplaintsContainer');
    container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-spinner fa-spin"></i><p>Loading complaints...</p></div>';

    try {
      const res = await apiRequest('/api/complaints');
      const list = res.complaints || [];

      if (!list.length) {
        container.innerHTML = '<div class="empty-state-box"><i class="fa-solid fa-circle-check"></i><p>You have not submitted any complaints.</p></div>';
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
                  <td>${c.adminResponse ? escapeHtml(c.adminResponse) : '<span class="table-subtext">Awaiting Admin review</span>'}</td>
                  <td>
                    ${c.status === 'open' ? `
                      <button type="button" class="btn btn-danger-outline btn-xs del-comp-btn" data-id="${c._id}">
                        Withdraw
                      </button>
                    ` : '—'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;

      container.querySelectorAll('.del-comp-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            const resp = await apiRequest(`/api/complaints/${btn.getAttribute('data-id')}`, { method: 'DELETE' });
            showToast(resp.message, 'info');
            loadOwnerComplaints();
            loadOverview();
          } catch (err) {
            showToast(err.message || 'Failed to delete complaint.', 'error');
          }
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state-box"><p>${escapeHtml(err.message)}</p></div>`;
    }
  }

  document.getElementById('ownerComplaintForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      category: document.getElementById('ownerCompCategory').value,
      subject: document.getElementById('ownerCompSubject').value.trim(),
      description: document.getElementById('ownerCompDesc').value.trim()
    };

    try {
      const resp = await apiRequest('/api/complaints', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      document.getElementById('ownerComplaintForm').reset();
      showToast(resp.message, 'success');
      loadOwnerComplaints();
      loadOverview();
    } catch (err) {
      showToast(err.message || 'Failed to submit complaint.', 'error');
    }
  });

  // ==========================================
  // 7. PROFILE SETTINGS
  // ==========================================
  document.getElementById('ownerProfileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: document.getElementById('profName').value.trim(),
      phone: document.getElementById('profPhone').value.trim(),
      address: document.getElementById('profAddress').value.trim()
    };

    try {
      const resp = await apiRequest(`/api/users/${currentOwner.id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      currentOwner = resp.user;
      saveSession(token, currentOwner);
      populateProfileHeader();
      showToast(resp.message || 'Profile updated successfully!', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update profile.', 'error');
    }
  });

  // Initial load
  loadOverview();
});
