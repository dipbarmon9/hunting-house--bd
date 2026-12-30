/**
 * HUNTING HOUSE BD - MAIN JAVASCRIPT
 * Modern House Finding Web Application for Bangladesh
 * Pure Vanilla JavaScript - Clean, Organized & Documented
 */

// ==========================================
// 1. SAMPLE BANGLADESHI PROPERTY DATA
// ==========================================
const sampleProperties = [
  {
    id: 1,
    title: "Parkview Sunlit 3-BHK Apartment",
    location: "Bashundhara R/A",
    fullAddress: "Block D, Road 7, Bashundhara R/A, Dhaka-1229",
    type: "Family Apartment",
    rent: 28000,
    serviceCharge: 4500,
    utilitiesEstimate: 3200,
    gasType: "Titas Pipeline",
    advanceMonths: 2,
    bedrooms: 3,
    bathrooms: 3,
    size: "1,550 sq.ft",
    floor: "5th Floor (Lift 24/7)",
    image: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80",
    tags: ["Verified", "Family Only", "South Facing"],
    badgeClass: "badge-verified",
    featured: true,
    ownerName: "Engr. Kabir Hossain",
    ownerPhone: "+880 1711-234567",
    description: "Spacious south-facing family apartment in serene Bashundhara Block D. Features 3 wide balconies, marble flooring, servant room with bath, and 1 dedicated basement car park.",
    amenities: ["24/7 Generator Backup", "Titas Gas Line", "Double Lift", "CCTV Security", "Dedicated Parking", "Children Play Area", "WASA Water Deep Tube"]
  },
  {
    id: 2,
    title: "Diplomatic Zone Executive Studio",
    location: "Gulshan",
    fullAddress: "Road 45, Gulshan-2, Dhaka-1212",
    type: "Studio Apartment",
    rent: 42000,
    serviceCharge: 6000,
    utilitiesEstimate: 4000,
    gasType: "LPG Central",
    advanceMonths: 2,
    bedrooms: 1,
    bathrooms: 1,
    size: "720 sq.ft",
    floor: "8th Floor (Corner Suite)",
    image: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80",
    tags: ["Verified", "Fully Furnished", "Expat Preferred"],
    badgeClass: "badge-featured",
    featured: true,
    ownerName: "Dr. Shireen Parveen",
    ownerPhone: "+880 1819-876543",
    description: "Modern interior-designed studio flat located adjacent to Gulshan-2 circle. Fully air-conditioned with Italian kitchen fittings, smart electronic keycard lock, and rooftop gym access.",
    amenities: ["Furnished Living & Bed", "Rooftop Gymnasium", "Card Access Entry", "Full Power Backup", "Covered Car Park", "High-Speed Fiber Net"]
  },
  {
    id: 3,
    title: "Student Friendly 2-Bed Mess/Flat",
    location: "Bashundhara R/A",
    fullAddress: "Block C, Near NSU & IUB, Bashundhara R/A, Dhaka",
    type: "Bachelor Mess",
    rent: 16000,
    serviceCharge: 2200,
    utilitiesEstimate: 1800,
    gasType: "LPG Cylinder",
    advanceMonths: 1,
    bedrooms: 2,
    bathrooms: 2,
    size: "850 sq.ft",
    floor: "3rd Floor",
    image: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80",
    tags: ["Bachelor Friendly", "Near Universities", "Verified"],
    badgeClass: "badge-bachelor",
    featured: false,
    ownerName: "Haji Nurul Islam",
    ownerPhone: "+880 1912-345678",
    description: "Ideal for North South University (NSU) or Independent University (IUB) students. 5 minutes walking distance to campus gates. No strict landlord curfew, with individual utility sub-meters.",
    amenities: ["No Midnight Curfew", "Separate Sub-meter", "High-Speed WiFi Ready", "Water Filter Installed", "Bike Parking", "24/7 Security Guard"]
  },
  {
    id: 4,
    title: "Lakeview Prime 4-BHK Residence",
    location: "Dhanmondi",
    fullAddress: "Road 9/A, Dhanmondi Residential Area, Dhaka-1209",
    type: "Family Apartment",
    rent: 55000,
    serviceCharge: 7000,
    utilitiesEstimate: 5000,
    gasType: "Titas Pipeline",
    advanceMonths: 2,
    bedrooms: 4,
    bathrooms: 4,
    size: "2,250 sq.ft",
    floor: "4th Floor (Lake Facing)",
    image: "https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=800&q=80",
    tags: ["Verified", "Lake Facing", "Luxury Finish"],
    badgeClass: "badge-family",
    featured: true,
    ownerName: "Barrister Anisur Rahman",
    ownerPhone: "+880 1713-998877",
    description: "Prestigious lake-facing luxury flat beside Dhanmondi Lake walking path. Features imported Spanish tiles, decorative false ceilings, 4 master bathrooms, and double car parking slots.",
    amenities: ["Dhanmondi Lake View", "2 Covered Car Parks", "Titas Gas Supply", "Full Generator Load (inc AC)", "Intercom & Video Bell", "Community Hall Access"]
  },
  {
    id: 5,
    title: "Sector 11 Metro-Adjacent Family Flat",
    location: "Uttara",
    fullAddress: "Sector 11, Road 18, Uttara Model Town, Dhaka-1230",
    type: "Family Apartment",
    rent: 24000,
    serviceCharge: 3500,
    utilitiesEstimate: 2800,
    gasType: "Titas Pipeline",
    advanceMonths: 2,
    bedrooms: 3,
    bathrooms: 3,
    size: "1,400 sq.ft",
    floor: "6th Floor",
    image: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80",
    tags: ["Verified", "Metro Station 2 Min", "Family Only"],
    badgeClass: "badge-verified",
    featured: false,
    ownerName: "Kazi Mokbul Hossain",
    ownerPhone: "+880 1720-112233",
    description: "Conveniently situated right beside Uttara North MRT Line-6 Station. Seamless commute to Motijheel in 35 minutes. Well-lit ventilated corner flat with 3 verandas and modern kitchen cabinets.",
    amenities: ["2 Min Walk to Metro", "Lift & Generator", "Titas Gas Line", "Rooftop Garden", "CCTV Surveillance", "Solar Backup"]
  },
  {
    id: 6,
    title: "Corporate Luxury Duplex House",
    location: "Banani",
    fullAddress: "Road 11, Block F, Banani, Dhaka-1213",
    type: "Luxury Duplex",
    rent: 95000,
    serviceCharge: 10000,
    utilitiesEstimate: 8000,
    gasType: "Titas Pipeline",
    advanceMonths: 3,
    bedrooms: 4,
    bathrooms: 5,
    size: "3,400 sq.ft",
    floor: "7th & 8th Floor Duplex",
    image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80",
    tags: ["Verified", "Luxury Duplex", "Private Terrace"],
    badgeClass: "badge-featured",
    featured: true,
    ownerName: "Syed Farhan Ahmed",
    ownerPhone: "+880 1841-556677",
    description: "Breathtaking penthouse duplex overlooking Banani commercial district. Double-height living room ceiling, internal wooden stairway, open terrace for private barbecue, and maid's quarters.",
    amenities: ["Private Open Terrace", "Double Height Living Area", "High-Speed Branded Lift", "Full Central Generator", "3 Designated Parks", "24/7 Professional Security"]
  },
  {
    id: 7,
    title: "Serene Residential Flat in Mirpur DOHS",
    location: "Mirpur",
    fullAddress: "Avenue 3, Mirpur DOHS, Dhaka-1216",
    type: "Family Apartment",
    rent: 22000,
    serviceCharge: 3200,
    utilitiesEstimate: 2500,
    gasType: "Titas Pipeline",
    advanceMonths: 2,
    bedrooms: 3,
    bathrooms: 2,
    size: "1,350 sq.ft",
    floor: "2nd Floor",
    image: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80",
    tags: ["Verified", "Gated Security", "Calm Environment"],
    badgeClass: "badge-verified",
    featured: false,
    ownerName: "Col. (Retd.) Tariqul Azam",
    ownerPhone: "+880 1715-443322",
    description: "Located within the highest security and tranquility of Mirpur DOHS. Perfect green surroundings, wide walking tracks, military-grade perimeter security, and children's park nearby.",
    amenities: ["DOHS Perimeter Security", "Lush Walking Tracks", "Titas Gas Available", "Generator Backup", "Designated Car Park", "Mosque in 1 Min Walk"]
  },
  {
    id: 8,
    title: "Chandanpura View Luxury Apartment",
    location: "Chattogram",
    fullAddress: "Panchlaish Residential Area, Chattogram",
    type: "Family Apartment",
    rent: 26000,
    serviceCharge: 3800,
    utilitiesEstimate: 2900,
    gasType: "Karnaphuli Gas",
    advanceMonths: 2,
    bedrooms: 3,
    bathrooms: 3,
    size: "1,600 sq.ft",
    floor: "4th Floor",
    image: "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=800&q=80",
    tags: ["Verified", "Chittagong Prime", "Elevator"],
    badgeClass: "badge-verified",
    featured: false,
    ownerName: "Alhaj M. A. Jalil",
    ownerPhone: "+880 1817-009988",
    description: "Prime family flat in Chattogram's elite Panchlaish neighborhood. Close proximity to Prabartak Circle, reputed schools, and medical facilities. High ceiling and cross ventilation.",
    amenities: ["Karnaphuli Gas Line", "Automatic Lift", "Standby Generator", "24/7 Security Guards", "Car Parking", "Rooftop Drying Area"]
  }
];

// In-memory bookmark state
let bookmarkedIds = new Set([1, 4]);

// ==========================================
// 2. DOM ELEMENTS CACHE
// ==========================================
const DOM = {
  // Navigation
  mainHeader: document.getElementById('mainHeader'),
  navLinks: document.querySelectorAll('.nav-links .nav-item'),
  mobileMenuBtn: document.getElementById('mobileMenuBtn'),
  closeDrawerBtn: document.getElementById('closeDrawerBtn'),
  mobileDrawer: document.getElementById('mobileDrawer'),
  mobileOverlay: document.getElementById('mobileOverlay'),
  mobileNavItems: document.querySelectorAll('.mobile-nav-item'),

  // Auth Modals & Triggers
  authModal: document.getElementById('authModal'),
  loginBtn: document.getElementById('loginBtn'),
  registerBtn: document.getElementById('registerBtn'),
  mLogBtn: document.getElementById('mLogBtn'),
  mRegBtn: document.getElementById('mRegBtn'),
  closeAuthModal: document.getElementById('closeAuthModal'),
  tabLogin: document.getElementById('tabLogin'),
  tabRegister: document.getElementById('tabRegister'),
  loginFormBox: document.getElementById('loginFormBox'),
  registerFormBox: document.getElementById('registerFormBox'),
  loginForm: document.getElementById('loginForm'),
  registerForm: document.getElementById('registerForm'),
  switchToReg: document.getElementById('switchToReg'),
  switchToLogin: document.getElementById('switchToLogin'),
  forgotPassLink: document.getElementById('forgotPassLink'),
  adminPortalNoticeBtn: document.getElementById('adminPortalNoticeBtn'),

  // Search & Filtering
  propertySearchForm: document.getElementById('propertySearchForm'),
  searchLocation: document.getElementById('searchLocation'),
  searchType: document.getElementById('searchType'),
  searchBudget: document.getElementById('searchBudget'),
  searchBeds: document.getElementById('searchBeds'),
  searchTabs: document.querySelectorAll('.search-tab'),
  quickFilterTags: document.querySelectorAll('.quick-filter-tag'),
  categoryFilterBtns: document.querySelectorAll('.filter-btn'),
  propertiesContainer: document.getElementById('propertiesContainer'),
  noResults: document.getElementById('noResults'),
  resetSearchBtn: document.getElementById('resetSearchBtn'),
  listingsCountText: document.getElementById('listingsCountText'),
  browseMoreBtn: document.getElementById('browseMoreBtn'),

  // Cost Calculator
  calcRent: document.getElementById('calcRent'),
  calcService: document.getElementById('calcService'),
  calcUtilities: document.getElementById('calcUtilities'),
  rentDisplay: document.getElementById('rentDisplay'),
  serviceDisplay: document.getElementById('serviceDisplay'),
  utilitiesDisplay: document.getElementById('utilitiesDisplay'),
  totalCostDisplay: document.getElementById('totalCostDisplay'),
  depositDisplay: document.getElementById('depositDisplay'),
  gasRadioInputs: document.querySelectorAll('input[name="gasType"]'),

  // Property Details Modal
  propertyDetailsModal: document.getElementById('propertyDetailsModal'),
  closePropertyModal: document.getElementById('closePropertyModal'),
  propertyModalBody: document.getElementById('propertyModalBody'),

  // Schedule Visit Modal
  scheduleModal: document.getElementById('scheduleModal'),
  closeScheduleModal: document.getElementById('closeScheduleModal'),
  scheduleVisitForm: document.getElementById('scheduleVisitForm'),
  schedulePropertyName: document.getElementById('schedulePropertyName'),
  schedulePropertyLocation: document.getElementById('schedulePropertyLocation'),
  schedulePropertyId: document.getElementById('schedulePropertyId'),
  visitDateInput: document.getElementById('visitDate'),

  // Contact Form
  contactForm: document.getElementById('contactForm'),
  contactName: document.getElementById('contactName'),
  contactEmail: document.getElementById('contactEmail'),
  contactSubject: document.getElementById('contactSubject'),
  contactMessage: document.getElementById('contactMessage'),
  newsletterForm: document.getElementById('newsletterForm'),
  newsletterEmail: document.getElementById('newsletterEmail'),

  // Utility elements
  toastContainer: document.getElementById('toastContainer'),
  backToTopBtn: document.getElementById('backToTopBtn'),
  currentYear: document.getElementById('currentYear'),
  zoneLinks: document.querySelectorAll('.zone-link'),
  openRegRoleBtns: document.querySelectorAll('.open-reg-role')
};

// ==========================================
// 3. UTILITY HELPER FUNCTIONS
// ==========================================

// Format BDT Currency (e.g. 28000 -> ৳ 28,000)
function formatBDT(amount) {
  return '৳ ' + Number(amount).toLocaleString('en-IN');
}

// Show Toast Message
function showToast(message, type = 'success', duration = 4000) {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let iconHtml = '<i class="fa-solid fa-circle-check toast-icon"></i>';
  if (type === 'error') {
    iconHtml = '<i class="fa-solid fa-triangle-exclamation toast-icon"></i>';
  } else if (type === 'info') {
    iconHtml = '<i class="fa-solid fa-circle-info toast-icon"></i>';
  }

  toast.innerHTML = `
    ${iconHtml}
    <div class="toast-message">${message}</div>
    <button class="toast-close" style="opacity:0.5; cursor:pointer;" aria-label="Close">&times;</button>
  `;

  // Close toast on click
  toast.querySelector('.toast-close').addEventListener('click', () => {
    toast.remove();
  });

  DOM.toastContainer.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Set Minimum Visit Date to Tomorrow
function initVisitDate() {
  if (DOM.visitDateInput) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yyyy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
    const dd = String(tomorrow.getDate()).padStart(2, '0');
    DOM.visitDateInput.min = `${yyyy}-${mm}-${dd}`;
    DOM.visitDateInput.value = `${yyyy}-${mm}-${dd}`;
  }
}

// Set Current Year in Footer
if (DOM.currentYear) {
  DOM.currentYear.textContent = new Date().getFullYear();
}

// ==========================================
// 4. PROPERTY RENDERING & FILTERING
// ==========================================

// Active properties list (populated from /api/properties when backend has verified listings; falls back to sampleProperties otherwise)
let activeProperties = [...sampleProperties];
let compareIds = [];

function normalizeDbProperty(p) {
  const typeClass =
    p.propertyType === 'Bachelor Mess'
      ? 'badge-bachelor'
      : p.propertyType === 'Luxury Duplex' || p.propertyType === 'Studio Apartment'
        ? 'badge-featured'
        : 'badge-verified';

  return {
    id: String(p._id),
    title: p.title,
    location: p.location,
    fullAddress: p.address,
    type: p.propertyType,
    rent: Number(p.rent || 0),
    serviceCharge: Number(p.serviceCharge || 0),
    utilitiesEstimate: Number(p.utilitiesEstimate || 0),
    gasType: p.gasType || 'Titas Pipeline',
    advanceMonths: Number(p.advanceMonths ?? 2),
    bedrooms: Number(p.bedrooms || 0),
    bathrooms: Number(p.bathrooms || 1),
    size: typeof p.size === 'number' ? `${p.size.toLocaleString('en-IN')} sq.ft` : String(p.size || ''),
    floor: p.floor || 'Standard Floor',
    image: (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
    tags: ['Verified', p.propertyType],
    badgeClass: typeClass,
    featured: true,
    ownerName: p.ownerId?.name || 'Verified Owner',
    ownerPhone: p.ownerId?.phone || '+8801700000000',
    description: p.description,
    amenities: Array.isArray(p.facilities) ? p.facilities : []
  };
}

async function loadVerifiedPropertiesFromApi() {
  if (window.location.protocol === 'file:') {
    renderProperties(activeProperties);
    return;
  }
  try {
    const token = localStorage.getItem('hhbd_token');
    let user = null;
    try { user = JSON.parse(localStorage.getItem('hhbd_user') || 'null'); } catch { user = null; }

    if (token && user && user.role === 'tenant') {
      const savedRes = await fetch(`${getApiBaseUrl()}/api/tenant/saved`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (savedRes.ok) {
        const savedData = await savedRes.json();
        if (savedData && Array.isArray(savedData.properties)) {
          bookmarkedIds = new Set(savedData.properties.map((p) => String(p._id)));
        }
      }
    }

    const res = await fetch(`${getApiBaseUrl()}/api/properties`);
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.properties) && data.properties.length > 0) {
        activeProperties = data.properties.map(normalizeDbProperty);
      }
    }
  } catch {
    // Keep offline fallback if API is unreachable
  }
  renderProperties(activeProperties);
}

// Render list of properties
function renderProperties(list) {
  DOM.propertiesContainer.innerHTML = '';

  if (!list || list.length === 0) {
    DOM.noResults.style.display = 'block';
    DOM.listingsCountText.textContent = 'Showing 0 verified properties';
    return;
  }

  DOM.noResults.style.display = 'none';
  DOM.listingsCountText.textContent = `Showing ${list.length} of ${activeProperties.length} verified properties`;

  list.forEach(prop => {
    const isBookmarked = bookmarkedIds.has(String(prop.id)) || bookmarkedIds.has(prop.id);
    const isCompared = compareIds.includes(String(prop.id));
    const card = document.createElement('div');
    card.className = 'property-card';
    card.innerHTML = `
      <div class="property-media">
        <img src="${prop.image}" alt="${prop.title}" class="property-img" loading="lazy">
        <div class="property-badge-wrap">
          <span class="property-badge ${prop.badgeClass}">
            <i class="fa-solid fa-shield-check"></i> ${prop.tags[0]}
          </span>
          ${prop.tags[1] ? `<span class="property-badge badge-verified"><i class="fa-solid fa-circle-dot"></i> ${prop.tags[1]}</span>` : ''}
        </div>
        <button type="button" class="compare-card-btn ${isCompared ? 'active' : ''}" data-id="${prop.id}" title="${isCompared ? 'Remove from comparison' : 'Compare this property'}">
          <i class="fa-solid fa-code-compare"></i> ${isCompared ? 'Added' : 'Compare'}
        </button>
        <button class="fav-btn ${isBookmarked ? 'active' : ''}" data-id="${prop.id}" title="${isBookmarked ? 'Remove from saved' : 'Save property'}">
          <i class="${isBookmarked ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
        </button>
        <div class="property-price-tag">
          ${formatBDT(prop.rent)} <span>/ month</span>
        </div>
      </div>

      <div class="property-details">
        <div class="property-location">
          <i class="fa-solid fa-location-dot"></i>
          <span>${prop.fullAddress}</span>
        </div>
        <h3 class="property-title">${prop.title}</h3>

        <div class="property-specs">
          <div class="spec-item" title="Bedrooms">
            <i class="fa-solid fa-bed"></i>
            <span>${prop.bedrooms} Beds</span>
          </div>
          <div class="spec-item" title="Bathrooms">
            <i class="fa-solid fa-bath"></i>
            <span>${prop.bathrooms} Baths</span>
          </div>
          <div class="spec-item" title="Carpet Area">
            <i class="fa-solid fa-ruler-combined"></i>
            <span>${prop.size}</span>
          </div>
          <div class="spec-item" title="Floor Level">
            <i class="fa-solid fa-elevator"></i>
            <span>${String(prop.floor || 'Flat').split(' ')[0]}</span>
          </div>
        </div>

        <div class="property-card-actions">
          <button class="btn btn-outline btn-sm view-details-btn" data-id="${prop.id}">
            <i class="fa-regular fa-eye"></i> View Details
          </button>
          <button class="btn btn-primary btn-sm schedule-btn" data-id="${prop.id}">
            <i class="fa-regular fa-calendar-check"></i> Schedule Visit
          </button>
        </div>
      </div>
    `;

    DOM.propertiesContainer.appendChild(card);
  });

  // Attach card event listeners
  attachCardEvents();
}

// Attach click listeners to cards
function attachCardEvents() {
  // Bookmark toggle (persisted in MongoDB when logged in as Tenant)
  document.querySelectorAll('.fav-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = String(btn.getAttribute('data-id'));
      const icon = btn.querySelector('i');
      const token = localStorage.getItem('hhbd_token');
      let user = null;
      try { user = JSON.parse(localStorage.getItem('hhbd_user') || 'null'); } catch { user = null; }

      if (token && user && user.role === 'tenant' && /^[a-f\d]{24}$/i.test(id)) {
        try {
          const isCurrentlySaved = bookmarkedIds.has(id);
          const res = await fetch(`${getApiBaseUrl()}/api/tenant/saved/${id}`, {
            method: isCurrentlySaved ? 'DELETE' : 'POST',
            headers: { Authorization: `Bearer ${token}` }
          });
          const data = await res.json();
          if (!res.ok) {
            showToast(data.message || 'Could not update saved property.', 'error');
            return;
          }
          if (isCurrentlySaved) {
            bookmarkedIds.delete(id);
            btn.classList.remove('active');
            icon.className = 'fa-regular fa-heart';
            showToast('Property removed from your saved list.', 'info');
          } else {
            bookmarkedIds.add(id);
            btn.classList.add('active');
            icon.className = 'fa-solid fa-heart';
            showToast('Property saved to your favorite homes!', 'success');
          }
          return;
        } catch {
          // Fall back to local toggle if offline
        }
      }

      if (bookmarkedIds.has(id)) {
        bookmarkedIds.delete(id);
        btn.classList.remove('active');
        icon.className = 'fa-regular fa-heart';
        showToast('Property removed from your saved list.', 'info');
      } else {
        bookmarkedIds.add(id);
        btn.classList.add('active');
        icon.className = 'fa-solid fa-heart';
        showToast('Property saved to your favorite homes!', 'success');
      }
    });
  });

  // View Details
  document.querySelectorAll('.view-details-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      openPropertyModal(id);
    });
  });

  // Schedule Visit
  document.querySelectorAll('.schedule-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      openScheduleModal(id);
    });
  });

  // Compare House Toggle
  document.querySelectorAll('.compare-card-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-id');
      toggleCompareProperty(id);
    });
  });
}

// Filter Properties based on Search Form and category
function filterProperties(filters = {}) {
  let filtered = [...activeProperties];

  // Location filter (substring match)
  if (filters.location && filters.location !== '') {
    const loc = filters.location.toLowerCase();
    filtered = filtered.filter(p => 
      p.location.toLowerCase().includes(loc) || 
      p.fullAddress.toLowerCase().includes(loc)
    );
  }

  // Property Type filter
  if (filters.type && filters.type !== '') {
    filtered = filtered.filter(p => p.type.toLowerCase() === filters.type.toLowerCase());
  }

  // Max Budget filter
  if (filters.maxBudget && Number(filters.maxBudget) < 999999) {
    filtered = filtered.filter(p => p.rent <= Number(filters.maxBudget));
  }

  // Bedrooms filter
  if (filters.bedrooms && filters.bedrooms !== '') {
    const beds = Number(filters.bedrooms);
    if (beds >= 4) {
      filtered = filtered.filter(p => p.bedrooms >= 4);
    } else {
      filtered = filtered.filter(p => p.bedrooms === beds);
    }
  }

  // Category Tab filter (from pills)
  if (filters.category && filters.category !== 'all') {
    filtered = filtered.filter(p => p.type.toLowerCase() === filters.category.toLowerCase());
  }

  renderProperties(filtered);
}

// Current active filter state
let currentFilters = {
  location: '',
  type: '',
  maxBudget: 999999,
  bedrooms: '',
  category: 'all'
};

// ==========================================
// 5. EVENT LISTENERS SETUP
// ==========================================

// Search Form Submission
if (DOM.propertySearchForm) {
  DOM.propertySearchForm.addEventListener('submit', (e) => {
    e.preventDefault();

    currentFilters.location = DOM.searchLocation.value;
    currentFilters.type = DOM.searchType.value;
    currentFilters.maxBudget = Number(DOM.searchBudget.value) || 999999;
    currentFilters.bedrooms = DOM.searchBeds.value;

    filterProperties(currentFilters);

    // Smooth scroll down to properties
    const propertiesSec = document.getElementById('properties');
    if (propertiesSec) {
      propertiesSec.scrollIntoView({ behavior: 'smooth' });
    }

    showToast(`Filters applied! Showing matching rental homes.`, 'info');
  });
}

// Hero Search Tab Switcher
DOM.searchTabs.forEach(tab => {
  tab.addEventListener('click', () => {
    DOM.searchTabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');

    const typeKey = tab.getAttribute('data-type');
    if (typeKey === 'family') {
      DOM.searchType.value = 'Family Apartment';
    } else if (typeKey === 'bachelor') {
      DOM.searchType.value = 'Bachelor Mess';
    } else if (typeKey === 'studio') {
      DOM.searchType.value = 'Studio Apartment';
    } else {
      DOM.searchType.value = '';
    }

    currentFilters.type = DOM.searchType.value;
    filterProperties(currentFilters);
  });
});

// Popular Location Quick Tag Click
DOM.quickFilterTags.forEach(btn => {
  btn.addEventListener('click', () => {
    const loc = btn.getAttribute('data-loc');
    DOM.searchLocation.value = loc;
    currentFilters.location = loc;
    filterProperties(currentFilters);

    document.getElementById('properties').scrollIntoView({ behavior: 'smooth' });
    showToast(`Filtered houses in ${loc}`, 'info');
  });
});

// Category Filter Tabs (All, Family, Bachelor, Studio, Duplex)
DOM.categoryFilterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    DOM.categoryFilterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    currentFilters.category = btn.getAttribute('data-filter');
    filterProperties(currentFilters);
  });
});

// Reset Search
if (DOM.resetSearchBtn) {
  DOM.resetSearchBtn.addEventListener('click', () => {
    DOM.propertySearchForm.reset();
    currentFilters = {
      location: '',
      type: '',
      maxBudget: 999999,
      bedrooms: '',
      category: 'all'
    };
    DOM.categoryFilterBtns.forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-filter') === 'all');
    });
    DOM.searchTabs.forEach(t => {
      t.classList.toggle('active', t.getAttribute('data-type') === 'all');
    });
    renderProperties(activeProperties);
    showToast('Search filters have been reset.', 'info');
  });
}

// Browse More Button
if (DOM.browseMoreBtn) {
  DOM.browseMoreBtn.addEventListener('click', () => {
    DOM.resetSearchBtn.click();
    showToast('All 3,800+ listings unlocked in demo mode.', 'success');
  });
}

// Zone Links in Footer
DOM.zoneLinks.forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    const zone = link.getAttribute('data-zone');
    DOM.searchLocation.value = zone;
    currentFilters.location = zone;
    filterProperties(currentFilters);
    document.getElementById('properties').scrollIntoView({ behavior: 'smooth' });
    showToast(`Showing listings around ${zone}`, 'info');
  });
});

// ==========================================
// 6. TOTAL COST CALCULATOR WIDGET
// ==========================================
function updateCostCalculator() {
  const rent = Number(DOM.calcRent.value);
  const service = Number(DOM.calcService.value);
  const utilities = Number(DOM.calcUtilities.value);

  // Selected Gas Cost
  let gasCost = 1080;
  const checkedGas = document.querySelector('input[name="gasType"]:checked');
  if (checkedGas) {
    gasCost = Number(checkedGas.value);
  }

  const totalMonthly = rent + service + utilities + gasCost;
  const deposit = rent * 2; // Typically 2 months advance in BD

  // Update text values
  DOM.rentDisplay.textContent = formatBDT(rent);
  DOM.serviceDisplay.textContent = formatBDT(service);
  DOM.utilitiesDisplay.textContent = formatBDT(utilities);
  DOM.totalCostDisplay.textContent = formatBDT(totalMonthly);
  DOM.depositDisplay.textContent = formatBDT(deposit);
}

if (DOM.calcRent && DOM.calcService && DOM.calcUtilities) {
  DOM.calcRent.addEventListener('input', updateCostCalculator);
  DOM.calcService.addEventListener('input', updateCostCalculator);
  DOM.calcUtilities.addEventListener('input', updateCostCalculator);
  DOM.gasRadioInputs.forEach(radio => {
    radio.addEventListener('change', updateCostCalculator);
  });
  // Initial run
  updateCostCalculator();
}

// ==========================================
// 7. MODALS & COMPARE HOUSES LOGIC
// ==========================================
const compareModalEl = document.getElementById('compareHousesModal');
const closeCompareModalBtn = document.getElementById('closeCompareModal');
const clearCompareModalBtn = document.getElementById('clearCompareModalBtn');
const compareModalBodyEl = document.getElementById('compareModalBody');
const landingCompareBarEl = document.getElementById('landingCompareBar');
const lcbCountEl = document.getElementById('lcbCount');
const lcbClearBtnEl = document.getElementById('lcbClearBtn');
const lcbOpenBtnEl = document.getElementById('lcbOpenBtn');

// Helper to open/close modal
function openModal(modalEl) {
  if (!modalEl) return;
  modalEl.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal(modalEl) {
  if (!modalEl) return;
  modalEl.classList.remove('open');
  document.body.style.overflow = '';
}

// Close Modals on backdrop click
[DOM.authModal, DOM.propertyDetailsModal, DOM.scheduleModal, compareModalEl].forEach(modal => {
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal(modal);
      }
    });
  }
});

// Close buttons
if (DOM.closeAuthModal) {
  DOM.closeAuthModal.addEventListener('click', () => closeModal(DOM.authModal));
}
if (DOM.closePropertyModal) {
  DOM.closePropertyModal.addEventListener('click', () => closeModal(DOM.propertyDetailsModal));
}
if (DOM.closeScheduleModal) {
  DOM.closeScheduleModal.addEventListener('click', () => closeModal(DOM.scheduleModal));
}
if (closeCompareModalBtn) {
  closeCompareModalBtn.addEventListener('click', () => closeModal(compareModalEl));
}

// Keyboard ESC to close any modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal(DOM.authModal);
    closeModal(DOM.propertyDetailsModal);
    closeModal(DOM.scheduleModal);
    closeModal(compareModalEl);
    closeMobileDrawer();
  }
});

function updateCompareBarUI() {
  document.querySelectorAll('.compare-card-btn').forEach((btn) => {
    const id = String(btn.getAttribute('data-id'));
    const active = compareIds.includes(id);
    btn.classList.toggle('active', active);
    btn.title = active ? 'Remove from comparison' : 'Compare this property';
    btn.innerHTML = `<i class="fa-solid fa-code-compare"></i> ${active ? 'Added' : 'Compare'}`;
  });

  if (landingCompareBarEl && lcbCountEl) {
    lcbCountEl.textContent = String(compareIds.length);
    landingCompareBarEl.classList.toggle('visible', compareIds.length > 0);
  }
  if (lcbOpenBtnEl) {
    lcbOpenBtnEl.disabled = compareIds.length < 2;
  }
}

function toggleCompareProperty(rawId) {
  const id = String(rawId);
  const idx = compareIds.indexOf(id);

  if (idx >= 0) {
    compareIds.splice(idx, 1);
    updateCompareBarUI();
    showToast('Removed property from comparison list.', 'info');
    return false;
  }

  if (compareIds.length >= 4) {
    showToast('You can compare up to 4 houses side-by-side at once.', 'info');
    return false;
  }

  compareIds.push(id);
  updateCompareBarUI();
  if (compareIds.length === 1) {
    showToast('1 house selected. Select 1 more house to compare side-by-side.', 'info');
  } else {
    showToast(`${compareIds.length} houses ready to compare! Click "Compare Now" below.`, 'success');
  }
  return true;
}

function clearCompareSelection() {
  compareIds = [];
  updateCompareBarUI();
  closeModal(compareModalEl);
}

function computeLocalComparisonItem(prop) {
  const gasCost = prop.gasType === 'Titas Pipeline' ? 1080 : 1600;
  const totalMonthlyCost = Number(prop.rent) + Number(prop.serviceCharge) + Number(prop.utilitiesEstimate) + gasCost;
  const advanceMonths = Number(prop.advanceMonths ?? 2);
  return {
    id: String(prop.id),
    title: prop.title,
    location: prop.fullAddress || prop.location,
    propertyType: prop.type,
    bedrooms: prop.bedrooms,
    bathrooms: prop.bathrooms,
    size: prop.size,
    floor: prop.floor || 'Standard Floor',
    image: prop.image,
    amenities: Array.isArray(prop.amenities) ? prop.amenities : [],
    costBreakdown: {
      baseRent: Number(prop.rent),
      serviceCharge: Number(prop.serviceCharge),
      utilitiesEstimate: Number(prop.utilitiesEstimate),
      gasType: prop.gasType,
      gasCost,
      totalMonthlyCost,
      advanceMonths,
      securityDeposit: Number(prop.rent) * advanceMonths
    }
  };
}

function renderCompareModalTable(items) {
  if (!compareModalBodyEl) return;

  const minTotal = Math.min(...items.map((item) => item.costBreakdown.totalMonthlyCost));

  compareModalBodyEl.innerHTML = `
    <div class="landing-compare-table-wrap">
      <table class="landing-compare-table">
        <thead>
          <tr>
            <th>Property Feature</th>
            ${items.map((item) => `
              <th>
                <img src="${item.image}" alt="${item.title}" class="compare-col-img">
                <div>${item.title}</div>
                <small style="font-weight:500; color:var(--text-muted);">${item.location}</small>
              </th>
            `).join('')}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Property Type</td>
            ${items.map((item) => `<td>${item.propertyType}</td>`).join('')}
          </tr>
          <tr>
            <td>Specs & Floor</td>
            ${items.map((item) => `<td>${item.bedrooms} Bed • ${item.bathrooms} Bath • ${item.size}<br><small style="color:var(--text-muted);">${item.floor}</small></td>`).join('')}
          </tr>
          <tr>
            <td>Base Monthly Rent</td>
            ${items.map((item) => `<td><strong>${formatBDT(item.costBreakdown.baseRent)}</strong></td>`).join('')}
          </tr>
          <tr>
            <td>Service Charge</td>
            ${items.map((item) => `<td>${formatBDT(item.costBreakdown.serviceCharge)}</td>`).join('')}
          </tr>
          <tr>
            <td>Utilities (DESCO/WASA)</td>
            ${items.map((item) => `<td>${formatBDT(item.costBreakdown.utilitiesEstimate)}</td>`).join('')}
          </tr>
          <tr>
            <td>Gas Supply</td>
            ${items.map((item) => `<td>${formatBDT(item.costBreakdown.gasCost)} <small style="color:var(--text-muted);">(${item.costBreakdown.gasType})</small></td>`).join('')}
          </tr>
          <tr>
            <td>Total Est. Monthly Cost</td>
            ${items.map((item) => {
              const isBest = item.costBreakdown.totalMonthlyCost === minTotal;
              return `<td>
                <strong style="color:var(--primary); font-size:1rem;">${formatBDT(item.costBreakdown.totalMonthlyCost)}</strong>
                ${isBest ? '<span class="best-price-pill">Lowest Cost</span>' : ''}
              </td>`;
            }).join('')}
          </tr>
          <tr>
            <td>Security Deposit</td>
            ${items.map((item) => `<td>${formatBDT(item.costBreakdown.securityDeposit)} <small style="color:var(--text-muted);">(${item.costBreakdown.advanceMonths} mo)</small></td>`).join('')}
          </tr>
          <tr>
            <td>Key Facilities</td>
            ${items.map((item) => `<td>${item.amenities.length ? item.amenities.slice(0, 5).join(', ') : 'Standard Residential Utilities'}</td>`).join('')}
          </tr>
          <tr>
            <td>Action</td>
            ${items.map((item) => `
              <td>
                <button type="button" class="btn btn-primary btn-sm compare-visit-btn" data-id="${item.id}">
                  <i class="fa-regular fa-calendar-check"></i> Schedule Visit
                </button>
              </td>
            `).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  `;

  compareModalBodyEl.querySelectorAll('.compare-visit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      closeModal(compareModalEl);
      openScheduleModal(id);
    });
  });
}

async function openCompareModal() {
  if (compareIds.length < 2) {
    showToast('Please select at least 2 properties to compare side-by-side.', 'info');
    return;
  }

  let items = compareIds
    .map((id) => activeProperties.find((p) => String(p.id) === String(id)))
    .filter(Boolean)
    .map(computeLocalComparisonItem);

  const allMongoIds = compareIds.every((id) => /^[a-f\d]{24}$/i.test(id));
  if (window.location.protocol !== 'file:' && allMongoIds) {
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/properties/compare`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyIds: compareIds })
      });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.properties) && data.properties.length >= 2) {
          items = data.properties.map((p) => ({
            id: String(p._id),
            title: p.title,
            location: p.address || p.location,
            propertyType: p.propertyType,
            bedrooms: p.bedrooms,
            bathrooms: p.bathrooms,
            size: typeof p.size === 'number' ? `${p.size.toLocaleString('en-IN')} sq.ft` : String(p.size || ''),
            floor: p.floor || 'Standard Floor',
            image: (p.images && p.images[0]) || 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
            amenities: Array.isArray(p.facilities) ? p.facilities : [],
            costBreakdown: p.costBreakdown
          }));
        }
      }
    } catch {
      // Fallback to locally computed cost breakdown
    }
  }

  if (items.length < 2) {
    showToast('Could not load selected properties for comparison.', 'error');
    return;
  }

  renderCompareModalTable(items);
  openModal(compareModalEl);
}

if (lcbOpenBtnEl) {
  lcbOpenBtnEl.addEventListener('click', openCompareModal);
}
if (lcbClearBtnEl) {
  lcbClearBtnEl.addEventListener('click', clearCompareSelection);
}
if (clearCompareModalBtn) {
  clearCompareModalBtn.addEventListener('click', clearCompareSelection);
}

// ==========================================
// 7B. BACKEND AUTH INTEGRATION (JWT & ROLE REDIRECT)
// ==========================================
function getDashboardPathByRole(role) {
  if (role === 'owner') return 'owner-dashboard.html';
  if (role === 'admin') return 'admin-dashboard.html';
  return 'tenant-dashboard.html';
}

function getApiBaseUrl() {
  return window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
}

function syncLandingNavbarAuthState() {
  const token = localStorage.getItem('hhbd_token');
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem('hhbd_user') || 'null');
  } catch {
    user = null;
  }

  const toggleAdminNetworkNav = (show) => {
    const navWrap = document.getElementById('navLinks');
    const mobileNavList = document.querySelector('.mobile-nav-list');
    const existingDesktop = document.getElementById('navNetworkLink');
    const existingMobile = document.getElementById('mNavNetworkLink');

    if (show) {
      if (navWrap && !existingDesktop) {
        const link = document.createElement('a');
        link.href = 'network.html';
        link.className = 'nav-item';
        link.id = 'navNetworkLink';
        link.textContent = 'Network';
        navWrap.appendChild(link);
      }
      if (mobileNavList && !existingMobile) {
        const mLink = document.createElement('a');
        mLink.href = 'network.html';
        mLink.className = 'mobile-nav-item';
        mLink.id = 'mNavNetworkLink';
        mLink.innerHTML = '<i class="fa-solid fa-signal"></i> Network';
        mobileNavList.appendChild(mLink);
      }
    } else {
      if (existingDesktop) existingDesktop.remove();
      if (existingMobile) existingMobile.remove();
    }
  };

  const applyLoggedOutNav = () => {
    toggleAdminNetworkNav(false);
    if (DOM.loginBtn) {
      DOM.loginBtn.innerHTML = '<i class="fa-regular fa-user"></i> Login';
      DOM.loginBtn.onclick = () => { window.location.href = 'login.html'; };
    }
    if (DOM.registerBtn) {
      DOM.registerBtn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Register';
      DOM.registerBtn.onclick = () => { window.location.href = 'register.html'; };
    }
    if (DOM.mLogBtn) {
      DOM.mLogBtn.innerHTML = '<i class="fa-regular fa-user"></i> Login';
      DOM.mLogBtn.onclick = () => { window.location.href = 'login.html'; };
    }
    if (DOM.mRegBtn) {
      DOM.mRegBtn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Create Account';
      DOM.mRegBtn.onclick = () => { window.location.href = 'register.html'; };
    }
  };

  const applyLoggedInNav = (activeUser) => {
    toggleAdminNetworkNav(activeUser && activeUser.role === 'admin');
    const dashUrl = getDashboardPathByRole(activeUser.role);
    const handleLogout = async () => {
      try {
        await fetch(`${getApiBaseUrl()}/api/auth/logout`, { method: 'POST' });
      } catch {
        // Ignore network errors on stateless logout
      }
      localStorage.removeItem('hhbd_token');
      localStorage.removeItem('hhbd_user');
      showToast('Logged out successfully.', 'info');
      applyLoggedOutNav();
    };

    if (DOM.loginBtn) {
      DOM.loginBtn.innerHTML = '<i class="fa-solid fa-gauge"></i> Dashboard';
      DOM.loginBtn.onclick = () => { window.location.href = dashUrl; };
    }
    if (DOM.registerBtn) {
      DOM.registerBtn.innerHTML = '<i class="fa-solid fa-right-from-bracket"></i> Logout';
      DOM.registerBtn.onclick = handleLogout;
    }
    if (DOM.mLogBtn) {
      DOM.mLogBtn.innerHTML = '<i class="fa-solid fa-gauge"></i> Dashboard';
      DOM.mLogBtn.onclick = () => { window.location.href = dashUrl; };
    }
    if (DOM.mRegBtn) {
      DOM.mRegBtn.innerHTML = '<i class="fa-solid fa-right-from-bracket"></i> Logout';
      DOM.mRegBtn.onclick = handleLogout;
    }
  };

  applyLoggedOutNav();

  if (token) {
    if (user && user.role) {
      applyLoggedInNav(user);
    }
    fetch(`${getApiBaseUrl()}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        if (data && data.user) {
          localStorage.setItem('hhbd_user', JSON.stringify(data.user));
          applyLoggedInNav(data.user);
        }
      })
      .catch(() => {
        localStorage.removeItem('hhbd_token');
        localStorage.removeItem('hhbd_user');
        applyLoggedOutNav();
      });
  }
}

// Auth Trigger Buttons (navigate to dedicated login.html & register.html)
function showAuthModal(defaultTab = 'login') {
  if (defaultTab === 'register') {
    window.location.href = 'register.html';
  } else {
    window.location.href = 'login.html';
  }
}

// Switch tabs inside Auth Modal
if (DOM.tabLogin && DOM.tabRegister) {
  DOM.tabLogin.addEventListener('click', () => {
    DOM.tabLogin.classList.add('active');
    DOM.tabRegister.classList.remove('active');
    DOM.loginFormBox.classList.add('active');
    DOM.registerFormBox.classList.remove('active');
  });

  DOM.tabRegister.addEventListener('click', () => {
    DOM.tabRegister.classList.add('active');
    DOM.tabLogin.classList.remove('active');
    DOM.registerFormBox.classList.add('active');
    DOM.loginFormBox.classList.remove('active');
  });
}

if (DOM.switchToReg) {
  DOM.switchToReg.addEventListener('click', () => DOM.tabRegister.click());
}
if (DOM.switchToLogin) {
  DOM.switchToLogin.addEventListener('click', () => DOM.tabLogin.click());
}

if (DOM.forgotPassLink) {
  DOM.forgotPassLink.addEventListener('click', (e) => {
    e.preventDefault();
    showToast('Password reset link sent to your phone/email.', 'info');
  });
}

// Role selection pills in registration modal
document.querySelectorAll('.role-pill-option').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.role-pill-option').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    const radio = pill.querySelector('input[type="radio"]');
    if (radio) radio.checked = true;
  });
});

// Open registration page from User Roles section buttons
DOM.openRegRoleBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const role = btn.getAttribute('data-role') || 'tenant';
    window.location.href = `register.html?role=${encodeURIComponent(role)}`;
  });
});

// Admin console button
if (DOM.adminPortalNoticeBtn) {
  DOM.adminPortalNoticeBtn.addEventListener('click', () => {
    let user = null;
    try {
      user = JSON.parse(localStorage.getItem('hhbd_user') || 'null');
    } catch {
      user = null;
    }
    if (user && user.role === 'admin' && localStorage.getItem('hhbd_token')) {
      window.location.href = 'admin-dashboard.html';
    } else {
      showToast('Please sign in with an Admin account to access the Admin Console.', 'info');
      setTimeout(() => { window.location.href = 'login.html'; }, 800);
    }
  });
}

// Modal Login Submit (connected to backend API)
if (DOM.loginForm) {
  DOM.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginIdentifier').value.trim();
    const password = document.getElementById('loginPassword').value;
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      if (!response.ok) {
        showToast(data.message || 'Login failed.', 'error');
        return;
      }
      localStorage.setItem('hhbd_token', data.token);
      localStorage.setItem('hhbd_user', JSON.stringify(data.user));
      closeModal(DOM.authModal);
      showToast(data.message || 'Logged in successfully!', 'success');
      window.location.href = getDashboardPathByRole(data.user.role);
    } catch {
      showToast('Unable to reach server. Please ensure the backend is running.', 'error');
    }
  });
}

// Modal Register Submit (redirects to full register.html with Address & Confirm Password)
if (DOM.registerForm) {
  DOM.registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const role = document.querySelector('input[name="accountRole"]:checked')?.value || 'tenant';
    window.location.href = `register.html?role=${encodeURIComponent(role)}`;
  });
}

// ==========================================
// 8. PROPERTY DETAILS MODAL POPULATION
// ==========================================
function openPropertyModal(id) {
  const prop = activeProperties.find(p => String(p.id) === String(id));
  if (!prop) return;

  const totalEstimatedMonthly = prop.rent + prop.serviceCharge + prop.utilitiesEstimate + (prop.gasType === 'Titas Pipeline' ? 1080 : 1600);

  DOM.propertyModalBody.innerHTML = `
    <div class="pm-hero-img-wrap">
      <img src="${prop.image}" alt="${prop.title}" class="pm-hero-img">
      <div class="property-badge-wrap">
        <span class="property-badge ${prop.badgeClass}"><i class="fa-solid fa-shield-check"></i> ${prop.tags[0]}</span>
      </div>
    </div>
    <div class="pm-body">
      <div class="pm-header-row">
        <div>
          <span class="property-location"><i class="fa-solid fa-location-dot"></i> ${prop.fullAddress}</span>
          <h2 class="pm-title">${prop.title}</h2>
        </div>
        <div class="pm-price">
          ${formatBDT(prop.rent)} <small style="font-size:0.75rem; color:var(--text-muted); font-weight:500;">/ mo</small>
        </div>
      </div>

      <!-- Specs Grid -->
      <div class="pm-specs-grid">
        <div class="pm-spec-box">
          <i class="fa-solid fa-bed"></i>
          <div>
            <span class="pm-spec-label">Bedrooms</span>
            <span class="pm-spec-val">${prop.bedrooms} Bed</span>
          </div>
        </div>
        <div class="pm-spec-box">
          <i class="fa-solid fa-bath"></i>
          <div>
            <span class="pm-spec-label">Bathrooms</span>
            <span class="pm-spec-val">${prop.bathrooms} Bath</span>
          </div>
        </div>
        <div class="pm-spec-box">
          <i class="fa-solid fa-ruler-combined"></i>
          <div>
            <span class="pm-spec-label">Flat Area</span>
            <span class="pm-spec-val">${prop.size}</span>
          </div>
        </div>
        <div class="pm-spec-box">
          <i class="fa-solid fa-building"></i>
          <div>
            <span class="pm-spec-label">Floor Level</span>
            <span class="pm-spec-val">${prop.floor}</span>
          </div>
        </div>
      </div>

      <!-- Description -->
      <p style="font-size:0.95rem; color:var(--text-body); line-height:1.65; margin-bottom:1.5rem;">
        ${prop.description}
      </p>

      <!-- Transparent Cost Breakdown Table -->
      <div class="pm-cost-breakdown">
        <div class="pm-breakdown-title">
          <i class="fa-solid fa-calculator text-green"></i> Total Cost Breakdown (Transparency Guarantee)
        </div>
        <table class="pm-breakdown-table">
          <tr>
            <td>Base Monthly Rent:</td>
            <td>${formatBDT(prop.rent)}</td>
          </tr>
          <tr>
            <td>Building Service & Maintenance Charge:</td>
            <td>+ ${formatBDT(prop.serviceCharge)}</td>
          </tr>
          <tr>
            <td>Estimated Electricity & Water (DESCO / WASA):</td>
            <td>+ ${formatBDT(prop.utilitiesEstimate)}</td>
          </tr>
          <tr>
            <td>Gas Supply (${prop.gasType}):</td>
            <td>+ ${prop.gasType === 'Titas Pipeline' ? '৳ 1,080' : '৳ 1,600'}</td>
          </tr>
          <tr class="total-row">
            <td>Estimated Total Monthly Out-of-Pocket:</td>
            <td style="color:var(--primary); font-size:1.15rem;">${formatBDT(totalEstimatedMonthly)}</td>
          </tr>
          <tr>
            <td style="color:var(--text-muted); font-size:0.82rem;">Security Advance Required (${prop.advanceMonths} Months):</td>
            <td style="color:var(--text-muted); font-size:0.82rem;">${formatBDT(prop.rent * prop.advanceMonths)}</td>
          </tr>
        </table>
      </div>

      <!-- Verified Amenities -->
      <h4 style="font-family:var(--font-heading); font-size:1rem; font-weight:700; margin-bottom:0.75rem;">Verified Amenities & Facilities</h4>
      <div class="pm-amenities-list">
        ${prop.amenities.map(a => `<span class="pm-amenity-pill"><i class="fa-solid fa-circle-check"></i> ${a}</span>`).join('')}
      </div>

      <!-- Owner Info Box & CTA Row -->
      <div style="background:var(--bg-light); border:1px solid var(--border-color); border-radius:var(--radius-md); padding:1rem 1.25rem; display:flex; justify-content:space-between; align-items:center; margin-bottom:1.5rem;">
        <div>
          <span style="font-size:0.78rem; text-transform:uppercase; color:var(--text-muted); font-weight:700;">Verified Landlord</span>
          <h5 style="font-family:var(--font-heading); font-size:1rem; color:var(--text-dark);">${prop.ownerName}</h5>
          <small style="color:var(--primary);"><i class="fa-solid fa-shield-check"></i> Title Deed & NID Verified</small>
        </div>
        <a href="tel:${prop.ownerPhone}" class="btn btn-outline btn-sm" style="border-radius:var(--radius-full);">
          <i class="fa-solid fa-phone"></i> Call Landlord
        </a>
      </div>

      <div class="pm-action-row">
        <button class="btn btn-outline w-100" id="pmCompareBtn" type="button">
          <i class="fa-solid fa-code-compare"></i> ${compareIds.includes(String(prop.id)) ? 'In Compare List' : 'Add to Compare'}
        </button>
        <button class="btn btn-outline w-100" id="pmShareBtn">
          <i class="fa-solid fa-share-nodes"></i> Share House
        </button>
        <button class="btn btn-primary w-100" id="pmScheduleBtn">
          <i class="fa-regular fa-calendar-check"></i> Schedule House Visit
        </button>
      </div>
    </div>
  `;

  // Attach modal action listeners
  document.getElementById('pmCompareBtn').addEventListener('click', (e) => {
    toggleCompareProperty(prop.id);
    const inList = compareIds.includes(String(prop.id));
    e.currentTarget.innerHTML = `<i class="fa-solid fa-code-compare"></i> ${inList ? 'In Compare List' : 'Add to Compare'}`;
  });

  document.getElementById('pmScheduleBtn').addEventListener('click', () => {
    closeModal(DOM.propertyDetailsModal);
    openScheduleModal(prop.id);
  });

  document.getElementById('pmShareBtn').addEventListener('click', () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      showToast('Property link copied to clipboard!', 'info');
    } else {
      showToast('Property shared: ' + prop.title, 'info');
    }
  });

  openModal(DOM.propertyDetailsModal);
}

// ==========================================
// 9. SCHEDULE VISIT MODAL LOGIC
// ==========================================
function openScheduleModal(id) {
  const prop = activeProperties.find(p => String(p.id) === String(id));
  if (!prop) return;

  DOM.schedulePropertyId.value = prop.id;
  DOM.schedulePropertyName.textContent = prop.title;
  DOM.schedulePropertyLocation.innerHTML = `<i class="fa-solid fa-location-dot"></i> ${prop.fullAddress}`;

  initVisitDate();
  openModal(DOM.scheduleModal);
}

if (DOM.scheduleVisitForm) {
  DOM.scheduleVisitForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const propertyId = DOM.schedulePropertyId.value;
    const visitDate = document.getElementById('visitDate').value;
    const visitTime = document.getElementById('visitTime').value;
    const visitType = document.querySelector('input[name="visitType"]:checked')?.value || 'Physical Visit';
    const notes = document.getElementById('visitorNotes') ? document.getElementById('visitorNotes').value.trim() : '';

    const token = localStorage.getItem('hhbd_token');
    let user = null;
    try { user = JSON.parse(localStorage.getItem('hhbd_user') || 'null'); } catch { user = null; }

    if (window.location.protocol !== 'file:' && /^[a-f\d]{24}$/i.test(propertyId)) {
      if (!token || !user || user.role !== 'tenant') {
        showToast('Please log in as a Tenant to schedule a property visit.', 'info');
        setTimeout(() => { window.location.href = 'login.html'; }, 800);
        return;
      }

      try {
        const res = await fetch(`${getApiBaseUrl()}/api/visits`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ propertyId, visitDate, visitTime, visitType, notes })
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.message || 'Could not schedule visit.', 'error');
          return;
        }
        closeModal(DOM.scheduleModal);
        DOM.scheduleVisitForm.reset();
        showToast(data.message || `Visit scheduled for ${visitDate} (${visitTime})!`, 'success', 5000);
        return;
      } catch {
        showToast('Unable to reach server. Please try again.', 'error');
        return;
      }
    }

    closeModal(DOM.scheduleModal);
    DOM.scheduleVisitForm.reset();

    showToast(`Appointment confirmed! Visit scheduled for ${visitDate} (${visitTime}). Landlord contacted.`, 'success', 5000);
  });
}

// ==========================================
// 10. CONTACT FORM VALIDATION & SUBMISSION
// ==========================================
function validateContactForm() {
  let isValid = true;

  // Name Validation
  const nameVal = DOM.contactName.value.trim();
  const nameGroup = DOM.contactName.closest('.form-group');
  if (nameVal.length < 2) {
    nameGroup.classList.add('has-error');
    isValid = false;
  } else {
    nameGroup.classList.remove('has-error');
  }

  // Email Validation
  const emailVal = DOM.contactEmail.value.trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const emailGroup = DOM.contactEmail.closest('.form-group');
  if (!emailRegex.test(emailVal)) {
    emailGroup.classList.add('has-error');
    isValid = false;
  } else {
    emailGroup.classList.remove('has-error');
  }

  // Subject Validation
  const subjectVal = DOM.contactSubject.value;
  const subjectGroup = DOM.contactSubject.closest('.form-group');
  if (!subjectVal) {
    subjectGroup.classList.add('has-error');
    isValid = false;
  } else {
    subjectGroup.classList.remove('has-error');
  }

  // Message Validation
  const messageVal = DOM.contactMessage.value.trim();
  const messageGroup = DOM.contactMessage.closest('.form-group');
  if (messageVal.length < 15) {
    messageGroup.classList.add('has-error');
    isValid = false;
  } else {
    messageGroup.classList.remove('has-error');
  }

  return isValid;
}

if (DOM.contactForm) {
  // Clear error on input
  [DOM.contactName, DOM.contactEmail, DOM.contactSubject, DOM.contactMessage].forEach(input => {
    input.addEventListener('input', () => {
      input.closest('.form-group').classList.remove('has-error');
    });
  });

  DOM.contactForm.addEventListener('submit', (e) => {
    e.preventDefault();

    if (validateContactForm()) {
      const submitBtn = document.getElementById('contactSubmitBtn');
      const originalHtml = submitBtn.innerHTML;

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Sending message...';

      // Simulated network latency
      setTimeout(() => {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
        DOM.contactForm.reset();
        showToast('Thank you! Your message has been sent to the Hunting House BD team.', 'success');
      }, 1000);
    } else {
      showToast('Please correct the highlighted errors in the form.', 'error');
    }
  });
}

// Newsletter Subscription Form
if (DOM.newsletterForm) {
  DOM.newsletterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = DOM.newsletterEmail.value.trim();
    if (email) {
      DOM.newsletterForm.reset();
      showToast(`Subscribed! New house alerts will be sent to ${email}.`, 'success');
    }
  });
}

// ==========================================
// 11. MOBILE DRAWER & NAVIGATION
// ==========================================
function openMobileDrawer() {
  DOM.mobileDrawer.classList.add('open');
  DOM.mobileOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeMobileDrawer() {
  DOM.mobileDrawer.classList.remove('open');
  DOM.mobileOverlay.classList.remove('open');
  document.body.style.overflow = '';
}

if (DOM.mobileMenuBtn) {
  DOM.mobileMenuBtn.addEventListener('click', openMobileDrawer);
}
if (DOM.closeDrawerBtn) {
  DOM.closeDrawerBtn.addEventListener('click', closeMobileDrawer);
}
if (DOM.mobileOverlay) {
  DOM.mobileOverlay.addEventListener('click', closeMobileDrawer);
}

// Close drawer when mobile navigation link is clicked
DOM.mobileNavItems.forEach(item => {
  item.addEventListener('click', () => {
    closeMobileDrawer();
  });
});

// ==========================================
// 12. SCROLL EFFECTS & BACK TO TOP
// ==========================================
window.addEventListener('scroll', () => {
  const scrollPos = window.scrollY;

  // Header Elevation on Scroll
  if (scrollPos > 40) {
    DOM.mainHeader.classList.add('scrolled');
  } else {
    DOM.mainHeader.classList.remove('scrolled');
  }

  // Back to Top button
  if (scrollPos > 400) {
    DOM.backToTopBtn.classList.add('visible');
  } else {
    DOM.backToTopBtn.classList.remove('visible');
  }

  // Active Nav Link Spy
  const sections = document.querySelectorAll('section[id]');
  sections.forEach(sec => {
    const top = sec.offsetTop - 120;
    const height = sec.offsetHeight;
    const id = sec.getAttribute('id');

    if (scrollPos >= top && scrollPos < top + height) {
      DOM.navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
      });
    }
  });
});

if (DOM.backToTopBtn) {
  DOM.backToTopBtn.addEventListener('click', () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  });
}

// ==========================================
// 13. INTERACTIVE 4-STEP CARDS & INITIALIZATION
// ==========================================
function handleHowItWorksStep(stepKey) {
  let user = null;
  try { user = JSON.parse(localStorage.getItem('hhbd_user') || 'null'); } catch { user = null; }
  const token = localStorage.getItem('hhbd_token');

  if (stepKey === 'register') {
    if (token && user && user.role) {
      window.location.href = getDashboardPathByRole(user.role);
    } else {
      window.location.href = 'register.html';
    }
    return;
  }

  if (stepKey === 'search') {
    const searchEl = document.getElementById('propertySearchForm') || document.getElementById('properties');
    if (searchEl) {
      searchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const locInput = document.getElementById('searchLocation');
    if (locInput) {
      setTimeout(() => locInput.focus(), 450);
    }
    showToast('Select your Location, Property Type, and Budget above, then click Search Houses.', 'info');
    return;
  }

  if (stepKey === 'compare') {
    if (compareIds.length >= 2) {
      openCompareModal();
      return;
    }
    if (activeProperties.length >= 2) {
      compareIds = [String(activeProperties[0].id), String(activeProperties[1].id)];
      updateCompareBarUI();
      openCompareModal();
      showToast('Comparing 2 featured houses side-by-side. Use "Compare" on any card to customize.', 'info');
      return;
    }
    const propSection = document.getElementById('properties');
    if (propSection) propSection.scrollIntoView({ behavior: 'smooth' });
    showToast('Select at least 2 properties using "Compare" on the cards to view a side-by-side breakdown.', 'info');
    return;
  }

  if (stepKey === 'visit') {
    const preferredId = compareIds[0] || (activeProperties[0] && String(activeProperties[0].id));
    if (preferredId) {
      openScheduleModal(preferredId);
      showToast('Choose your visit date, time slot, and Physical or Video Tour mode.', 'info');
    } else {
      const propSection = document.getElementById('properties');
      if (propSection) propSection.scrollIntoView({ behavior: 'smooth' });
      showToast('Browse properties below and click "Schedule Visit" on any listing.', 'info');
    }
  }
}

function initHowItWorksSteps() {
  document.querySelectorAll('.step-card.clickable-step').forEach((card) => {
    const stepKey = card.getAttribute('data-step');
    card.addEventListener('click', () => handleHowItWorksStep(stepKey));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleHowItWorksStep(stepKey);
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  // Sync navbar with active JWT session if logged in
  syncLandingNavbarAuthState();

  // Bind interactive 4-step workflow cards
  initHowItWorksSteps();

  // Load Admin-verified properties from backend API (with sample fallback)
  loadVerifiedPropertiesFromApi();

  // Initialize minimum visit date
  initVisitDate();

  console.log("Hunting House BD - Landing Page Initialized Successfully.");
});
