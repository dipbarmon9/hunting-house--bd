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

  // ==========================================
  // BROWSER LOCAL JSON STORE (Fallback ONLY on file:// when localhost:3000 server is offline)
  // ==========================================
  const LOCAL_JSON_DB_KEY = 'hhbd_local_json_db';

  function loadBrowserJsonDb() {
    try {
      const raw = localStorage.getItem(LOCAL_JSON_DB_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        properties: Array.isArray(parsed.properties) ? parsed.properties : [],
        visits: Array.isArray(parsed.visits) ? parsed.visits : [],
        complaints: Array.isArray(parsed.complaints) ? parsed.complaints : []
      };
    } catch {
      return { users: [], properties: [], visits: [], complaints: [] };
    }
  }

  function saveBrowserJsonDb(db) {
    localStorage.setItem(LOCAL_JSON_DB_KEY, JSON.stringify(db));
  }

  function fileToCompressedDataUrl(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        const img = new Image();
        img.onload = () => {
          try {
            const maxW = 880;
            const scale = img.width > maxW ? maxW / img.width : 1;
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(rawUrl);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.72));
          } catch {
            resolve(rawUrl);
          }
        };
        img.onerror = () => resolve(rawUrl);
        img.src = rawUrl;
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  }

  function genHex24() {
    if (window.crypto && window.crypto.getRandomValues) {
      const bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    let out = '';
    while (out.length < 24) out += Math.floor(Math.random() * 16).toString(16);
    return out;
  }

  async function hashLocalPassword(pass) {
    const str = `hhbd_salt_2026:${String(pass)}`;
    if (window.crypto && window.crypto.subtle) {
      try {
        const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return 'sha256:' + Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
      } catch {
        // Fallback below on insecure origins
      }
    }
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'fnv1a:' + (h >>> 0).toString(16);
  }

  function sanitizeLocalUser(u) {
    if (!u) return null;
    return {
      id: u._id,
      _id: u._id,
      name: u.name,
      fullName: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      address: u.address,
      status: u.status,
      savedProperties: u.savedProperties || [],
      createdAt: u.createdAt,
      updatedAt: u.updatedAt
    };
  }

  function calcLocalCostBreakdown(p) {
    const baseRent = Number(p.rent || 0);
    const serviceCharge = Number(p.serviceCharge || 0);
    const utilitiesEstimate = Number(p.utilitiesEstimate || 0);
    const gasCost = p.gasType === 'Titas Pipeline' ? 1080 : p.gasType === 'None' ? 0 : 1600;
    const totalMonthlyCost = baseRent + serviceCharge + utilitiesEstimate + gasCost;
    const advanceMonths = Number(p.advanceMonths ?? 2);
    return {
      baseRent,
      serviceCharge,
      utilitiesEstimate,
      gasType: p.gasType || 'Titas Pipeline',
      gasCost,
      totalMonthlyCost,
      advanceMonths,
      securityDeposit: baseRent * advanceMonths,
      rentPerSqFt: p.size ? Math.round(baseRent / Number(p.size)) : 0
    };
  }

  function findLocalDuplicates(properties, db, threshold = 55) {
    const normalizeTokens = (txt) =>
      String(txt || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
    const enriched = properties.map((p) => ({
      ...p,
      ownerId: sanitizeLocalUser(db.users.find((u) => u._id === p.ownerId)) || { name: 'Unknown', email: '' }
    }));
    const alerts = [];
    for (let i = 0; i < enriched.length; i++) {
      for (let j = i + 1; j < enriched.length; j++) {
        const a = enriched[i];
        const b = enriched[j];
        const reasons = [];
        let score = 0;
        const addrA = String(a.address || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const addrB = String(b.address || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (addrA && addrA === addrB) {
          score += 45;
          reasons.push('Exact matching street address');
        } else {
          const setA = new Set(normalizeTokens(`${a.location} ${a.address}`));
          const setB = new Set(normalizeTokens(`${b.location} ${b.address}`));
          const union = new Set([...setA, ...setB]).size || 1;
          let inter = 0;
          setA.forEach((t) => { if (setB.has(t)) inter++; });
          const overlap = inter / union;
          if (overlap >= 0.5) {
            score += Math.round(overlap * 40);
            reasons.push(`${Math.round(overlap * 100)}% address overlap`);
          }
        }
        const imgsA = new Set((a.images || []).filter(Boolean));
        if ((b.images || []).some((img) => imgsA.has(img))) {
          score += 35;
          reasons.push('Shared property image');
        }
        if (a.propertyType === b.propertyType) score += 5;
        if (Number(a.bedrooms) === Number(b.bedrooms) && Math.abs(Number(a.rent) - Number(b.rent)) <= 2500) {
          score += 15;
          reasons.push('Similar specs & rent range');
        }
        if (score >= threshold) {
          alerts.push({
            severity: score >= 75 ? 'High' : 'Medium',
            confidence: Math.min(100, score),
            reasons,
            propertyA: a,
            propertyB: b
          });
        }
      }
    }
    return alerts.sort((x, y) => y.confidence - x.confidence);
  }

  function makeLocalToken(user) {
    return 'localjson.' + btoa(unescape(encodeURIComponent(JSON.stringify({ id: user._id, role: user.role }))));
  }

  function resolveLocalAuthUser(init, db) {
    const headers = init.headers || {};
    const authHeader =
      typeof headers.get === 'function'
        ? headers.get('Authorization')
        : headers.Authorization || headers.authorization || '';
    const token = String(authHeader || '').replace(/^Bearer\s+/i, '').trim() || getToken();
    if (!token || !token.startsWith('localjson.')) return null;
    try {
      const payload = JSON.parse(decodeURIComponent(escape(atob(token.slice('localjson.'.length)))));
      const found = db.users.find((u) => u._id === payload.id);
      return found && found.status === 'active' ? found : null;
    } catch {
      return null;
    }
  }

  async function executeLocalJsonApi(method, urlStr, init) {
    const parsed = new URL(urlStr, 'http://localhost');
    const path = parsed.pathname;
    const qs = parsed.searchParams;
    const db = loadBrowserJsonDb();
    let body = {};
    if (typeof init.body === 'string' && init.body.trim()) {
      try { body = JSON.parse(init.body); } catch { body = {}; }
    }

    const jsonRes = (status, data) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' }
      });

    // AUTH ROUTES
    if (path === '/api/auth/register' && method === 'POST') {
      const name = String(body.name || body.fullName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const phone = String(body.phone || '').replace(/[\s-]/g, '').trim();
      const address = String(body.address || '').trim();
      const role = String(body.role || '').trim().toLowerCase();
      const password = String(body.password || '');
      const confirmPassword = String(body.confirmPassword || '');

      if (role === 'admin') {
        return jsonRes(403, { success: false, message: 'Admin accounts cannot be created through public registration.' });
      }
      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^(\+?8800?|0)?1[3-9]\d{7,8}$/.test(phone) || address.length < 5 || password.length < 6 || password !== confirmPassword || !['owner', 'tenant'].includes(role)) {
        return jsonRes(400, { success: false, message: 'Please complete all required registration fields accurately.' });
      }
      if (db.users.some((u) => u.email === email)) {
        return jsonRes(409, { success: false, message: 'An account with this email already exists.' });
      }
      const now = new Date().toISOString();
      const newUser = {
        _id: genHex24(),
        name,
        email,
        phone,
        address,
        role,
        status: 'active',
        passwordHash: await hashLocalPassword(password),
        savedProperties: [],
        createdAt: now,
        updatedAt: now
      };
      db.users.push(newUser);
      saveBrowserJsonDb(db);
      return jsonRes(201, {
        success: true,
        message: 'Registration successful! (Saved to Browser Local JSON Store)',
        token: makeLocalToken(newUser),
        user: sanitizeLocalUser(newUser),
        redirectUrl: `/${getDashboardUrl(newUser.role)}`
      });
    }

    if (path === '/api/auth/login' && method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      // Ensure seeded Platform Admin exists for file:// Browser Local JSON mode (never creatable via public signup)
      if (email === 'admin@huntinghousebd.com' && !db.users.some((u) => u.role === 'admin')) {
        const now = new Date().toISOString();
        db.users.push({
          _id: genHex24(),
          name: 'Platform Administrator',
          email: 'admin@huntinghousebd.com',
          phone: '+8801700000000',
          address: 'Banani, Dhaka-1213, Bangladesh',
          role: 'admin',
          status: 'active',
          passwordHash: await hashLocalPassword('Admin@HHBD2026!'),
          savedProperties: [],
          createdAt: now,
          updatedAt: now
        });
        saveBrowserJsonDb(db);
      }

      const user = db.users.find((u) => u.email === email);
      if (!user || (await hashLocalPassword(password)) !== user.passwordHash) {
        return jsonRes(401, { success: false, message: 'Invalid email or password.' });
      }
      if (user.status !== 'active') {
        return jsonRes(403, { success: false, message: 'Your account is currently suspended.' });
      }
      return jsonRes(200, {
        success: true,
        message: `Welcome back, ${user.name}!`,
        token: makeLocalToken(user),
        user: sanitizeLocalUser(user),
        redirectUrl: `/${getDashboardUrl(user.role)}`
      });
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      return jsonRes(200, { success: true, message: 'Logged out successfully.' });
    }

    const me = resolveLocalAuthUser(init, db);

    if (path === '/api/auth/me' && method === 'GET') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      return jsonRes(200, { success: true, user: sanitizeLocalUser(me), redirectUrl: `/${getDashboardUrl(me.role)}` });
    }

    // PROFILE UPDATE
    if (path.startsWith('/api/users/') && method === 'PUT') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const targetId = path.split('/').pop();
      if (targetId !== me._id && me.role !== 'admin') return jsonRes(403, { success: false, message: 'Access denied.' });
      const target = db.users.find((u) => u._id === targetId);
      if (!target) return jsonRes(404, { success: false, message: 'User not found.' });
      if (body.name) target.name = String(body.name).trim();
      if (body.phone) target.phone = String(body.phone).trim();
      if (body.address) target.address = String(body.address).trim();
      target.updatedAt = new Date().toISOString();
      saveBrowserJsonDb(db);
      return jsonRes(200, { success: true, message: 'Profile updated successfully.', user: sanitizeLocalUser(target) });
    }

    // PROPERTIES
    if (path === '/api/properties' && method === 'GET') {
      let list = db.properties.filter((p) => p.verificationStatus === 'verified' && p.isAvailable !== false);
      const loc = (qs.get('location') || '').trim().toLowerCase();
      const type = (qs.get('propertyType') || '').trim();
      const maxRent = Number(qs.get('maxRent') || 0);
      const beds = Number(qs.get('bedrooms') || 0);
      if (loc) list = list.filter((p) => p.location.toLowerCase().includes(loc) || p.address.toLowerCase().includes(loc));
      if (type && type !== 'all') list = list.filter((p) => p.propertyType === type);
      if (maxRent > 0) list = list.filter((p) => Number(p.rent) <= maxRent);
      if (beds > 0) list = list.filter((p) => (beds >= 4 ? p.bedrooms >= 4 : p.bedrooms === beds));
      const enriched = list.map((p) => {
        const owner = db.users.find((u) => u._id === p.ownerId);
        return { ...p, ownerId: owner ? sanitizeLocalUser(owner) : null, costBreakdown: calcLocalCostBreakdown(p) };
      });
      return jsonRes(200, { success: true, count: enriched.length, properties: enriched });
    }

    if (path === '/api/properties/my' && method === 'GET') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const list = db.properties.filter((p) => p.ownerId === me._id).map((p) => ({ ...p, costBreakdown: calcLocalCostBreakdown(p) }));
      return jsonRes(200, { success: true, count: list.length, properties: list });
    }

    if ((path === '/api/properties/smart-match' && method === 'GET') || (path === '/api/properties/match' && method === 'POST')) {
      const params = method === 'POST' ? body : {
        maxBudget: qs.get('maxBudget'),
        location: qs.get('location'),
        bedrooms: qs.get('bedrooms')
      };
      const maxBudget = Number(params.maxBudget || params.budget || 0);
      const loc = String(params.location || '').trim().toLowerCase();
      const beds = Number(params.bedrooms || 0);
      const matches = db.properties
        .filter((p) => p.verificationStatus === 'verified')
        .map((p) => {
          let score = 55;
          if (loc && (p.location.toLowerCase().includes(loc) || p.address.toLowerCase().includes(loc))) score += 20;
          if (maxBudget > 0 && Number(p.rent) <= maxBudget) score += 15;
          if (beds > 0 && p.bedrooms >= beds) score += 10;
          return { ...p, matchScore: Math.min(100, score), matchReasons: ['Verified local JSON listing'], costBreakdown: calcLocalCostBreakdown(p) };
        })
        .sort((a, b) => b.matchScore - a.matchScore);
      return jsonRes(200, { success: true, count: matches.length, matches });
    }

    if (path === '/api/properties/compare' && method === 'POST') {
      const ids = Array.isArray(body.propertyIds) ? body.propertyIds : [];
      const found = db.properties
        .filter((p) => ids.includes(p._id) && p.verificationStatus === 'verified')
        .map((p) => ({ ...p, costBreakdown: calcLocalCostBreakdown(p) }));
      return jsonRes(200, { success: true, count: found.length, properties: found });
    }

    if ((path === '/api/properties/upload-images' || path === '/api/properties/upload') && method === 'POST') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const files = init && init.body instanceof FormData ? init.body.getAll('images') : [];
      const validFiles = files.filter((f) => f && typeof f.name === 'string' && (!f.type || f.type.startsWith('image/') || /\.(jpg|jpeg|jfif|png|webp)$/i.test(f.name)));
      if (!validFiles.length) {
        return jsonRes(400, { success: false, message: 'Please select valid JPG, JPEG, JFIF, PNG, or WEBP image files.' });
      }
      const uploadedImages = (await Promise.all(validFiles.slice(0, 8).map(fileToCompressedDataUrl))).filter(Boolean);
      return jsonRes(201, {
        success: true,
        images: uploadedImages,
        files: uploadedImages,
        message: `${uploadedImages.length} image(s) attached to your listing (Local JSON mode).`
      });
    }

    if (path === '/api/properties' && method === 'POST') {
      if (!me || !['owner', 'admin'].includes(me.role)) return jsonRes(403, { success: false, message: 'Owner account required.' });
      const now = new Date().toISOString();
      const prop = {
        _id: genHex24(),
        ownerId: me._id,
        title: String(body.title || '').trim(),
        description: String(body.description || '').trim(),
        location: String(body.location || '').trim(),
        address: String(body.address || '').trim(),
        rent: Number(body.rent || 0),
        bedrooms: Number(body.bedrooms || 1),
        bathrooms: Number(body.bathrooms || 1),
        size: Number(body.size || 800),
        facilities: Array.isArray(body.facilities) ? body.facilities : [],
        images: Array.isArray(body.images) && body.images.length ? body.images : ['https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80'],
        propertyType: body.propertyType || 'Family Apartment',
        serviceCharge: Number(body.serviceCharge || 0),
        utilitiesEstimate: Number(body.utilitiesEstimate || 0),
        gasType: body.gasType || 'Titas Pipeline',
        advanceMonths: Number(body.advanceMonths ?? 2),
        floor: body.floor || '',
        verificationStatus: 'pending',
        isAvailable: true,
        createdAt: now,
        updatedAt: now
      };
      db.properties.push(prop);
      saveBrowserJsonDb(db);
      return jsonRes(201, { success: true, message: 'Property submitted! (Saved to Browser Local JSON Store)', property: prop });
    }

    if (path.startsWith('/api/properties/') && method === 'PUT') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const id = path.split('/').pop();
      const prop = db.properties.find((p) => p._id === id);
      if (!prop) return jsonRes(404, { success: false, message: 'Property not found.' });
      if (prop.ownerId !== me._id && me.role !== 'admin') return jsonRes(403, { success: false, message: 'Access denied.' });
      Object.assign(prop, body, { _id: prop._id, ownerId: prop.ownerId, updatedAt: new Date().toISOString() });
      saveBrowserJsonDb(db);
      return jsonRes(200, { success: true, message: 'Property updated successfully.', property: prop });
    }

    if (path.startsWith('/api/properties/') && method === 'DELETE') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const id = path.split('/').pop();
      const idx = db.properties.findIndex((p) => p._id === id);
      if (idx < 0) return jsonRes(404, { success: false, message: 'Property not found.' });
      if (db.properties[idx].ownerId !== me._id && me.role !== 'admin') return jsonRes(403, { success: false, message: 'Access denied.' });
      db.properties.splice(idx, 1);
      saveBrowserJsonDb(db);
      return jsonRes(200, { success: true, message: 'Property deleted successfully.' });
    }

    // TENANT SAVED & OVERVIEW
    if (path === '/api/tenant/overview' && method === 'GET') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const myVisits = db.visits.filter((v) => v.tenantId === me._id);
      return jsonRes(200, {
        success: true,
        stats: {
          savedCount: (me.savedProperties || []).length,
          upcomingVisitsCount: myVisits.filter((v) => ['pending', 'confirmed', 'rescheduled'].includes(v.status)).length,
          pastVisitsCount: myVisits.filter((v) => ['completed', 'cancelled', 'rejected'].includes(v.status)).length,
          totalVisitsCount: myVisits.length,
          openComplaintsCount: db.complaints.filter((c) => c.userId === me._id && ['open', 'in_review'].includes(c.status)).length,
          verifiedPropertiesCount: db.properties.filter((p) => p.verificationStatus === 'verified').length
        }
      });
    }

    if (path === '/api/tenant/saved' && method === 'GET') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const saved = db.properties
        .filter((p) => (me.savedProperties || []).includes(p._id) && p.verificationStatus === 'verified')
        .map((p) => ({ ...p, costBreakdown: calcLocalCostBreakdown(p) }));
      return jsonRes(200, { success: true, count: saved.length, properties: saved });
    }

    if (path.startsWith('/api/tenant/saved/')) {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const propId = path.split('/').pop();
      const targetUser = db.users.find((u) => u._id === me._id);
      targetUser.savedProperties = targetUser.savedProperties || [];
      if (method === 'POST' && !targetUser.savedProperties.includes(propId)) targetUser.savedProperties.push(propId);
      if (method === 'DELETE') targetUser.savedProperties = targetUser.savedProperties.filter((x) => x !== propId);
      saveBrowserJsonDb(db);
      return jsonRes(200, { success: true, savedIds: targetUser.savedProperties });
    }

    // OWNER OVERVIEW
    if (path === '/api/owner/overview' && method === 'GET') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const myProps = db.properties.filter((p) => p.ownerId === me._id);
      const myVisits = db.visits.filter((v) => v.ownerId === me._id);
      const myComplaints = db.complaints.filter((c) => c.userId === me._id);
      return jsonRes(200, {
        success: true,
        stats: {
          totalProperties: myProps.length,
          verifiedProperties: myProps.filter((p) => p.verificationStatus === 'verified').length,
          pendingProperties: myProps.filter((p) => p.verificationStatus === 'pending').length,
          rejectedProperties: myProps.filter((p) => p.verificationStatus === 'rejected').length,
          totalVisits: myVisits.length,
          pendingVisits: myVisits.filter((v) => v.status === 'pending').length,
          confirmedVisits: myVisits.filter((v) => v.status === 'confirmed').length,
          totalComplaints: myComplaints.length,
          openComplaints: myComplaints.filter((c) => ['open', 'in_review'].includes(c.status)).length
        }
      });
    }

    // VISITS
    if (path === '/api/visits' && method === 'POST') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const prop = db.properties.find((p) => p._id === body.propertyId);
      if (!prop || prop.verificationStatus !== 'verified') return jsonRes(404, { success: false, message: 'Verified property not found.' });
      const now = new Date().toISOString();
      const visit = {
        _id: genHex24(),
        tenantId: me._id,
        ownerId: prop.ownerId,
        propertyId: prop._id,
        visitDate: body.visitDate,
        visitTime: body.visitTime,
        visitType: body.visitType || 'Physical Visit',
        notes: String(body.notes || ''),
        status: 'pending',
        createdAt: now,
        updatedAt: now
      };
      db.visits.push(visit);
      saveBrowserJsonDb(db);
      return jsonRes(201, { success: true, message: 'Visit scheduled successfully!', visit });
    }

    if (path === '/api/visits' && method === 'GET') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      let list = db.visits;
      if (me.role === 'tenant') list = list.filter((v) => v.tenantId === me._id);
      else if (me.role === 'owner') list = list.filter((v) => v.ownerId === me._id);
      const populated = list.map((v) => ({
        ...v,
        propertyId: db.properties.find((p) => p._id === v.propertyId) || null,
        tenantId: sanitizeLocalUser(db.users.find((u) => u._id === v.tenantId)),
        ownerId: sanitizeLocalUser(db.users.find((u) => u._id === v.ownerId))
      }));
      return jsonRes(200, { success: true, count: populated.length, visits: populated });
    }

    if (path.startsWith('/api/visits/') && path.endsWith('/status') && method === 'PATCH') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const visitId = path.split('/')[3];
      const visit = db.visits.find((v) => v._id === visitId);
      if (!visit) return jsonRes(404, { success: false, message: 'Visit not found.' });
      if (body.status) visit.status = body.status;
      if (body.visitDate) visit.visitDate = body.visitDate;
      if (body.visitTime) visit.visitTime = body.visitTime;
      visit.updatedAt = new Date().toISOString();
      saveBrowserJsonDb(db);
      return jsonRes(200, { success: true, message: `Visit updated to ${visit.status}.`, visit });
    }

    // COMPLAINTS
    if (path === '/api/complaints' && method === 'POST') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const now = new Date().toISOString();
      const complaint = {
        _id: genHex24(),
        userId: me._id,
        propertyId: body.propertyId || null,
        category: body.category || 'Other',
        subject: String(body.subject || '').trim(),
        description: String(body.description || '').trim(),
        status: 'open',
        adminResponse: '',
        createdAt: now,
        updatedAt: now
      };
      db.complaints.push(complaint);
      saveBrowserJsonDb(db);
      return jsonRes(201, { success: true, message: 'Complaint submitted successfully.', complaint });
    }

    if (path === '/api/complaints' && method === 'GET') {
      if (!me) return jsonRes(401, { success: false, message: 'Authentication required.' });
      const list = me.role === 'admin' ? db.complaints : db.complaints.filter((c) => c.userId === me._id);
      const populated = list.map((c) => ({
        ...c,
        userId: sanitizeLocalUser(db.users.find((u) => u._id === c.userId)),
        propertyId: db.properties.find((p) => p._id === c.propertyId) || null
      }));
      return jsonRes(200, { success: true, count: populated.length, complaints: populated });
    }

    if (path.startsWith('/api/complaints/') && method === 'PATCH') {
      if (!me || me.role !== 'admin') return jsonRes(403, { success: false, message: 'Admin access required.' });
      const compId = path.split('/').pop();
      const comp = db.complaints.find((c) => c._id === compId);
      if (!comp) return jsonRes(404, { success: false, message: 'Complaint not found.' });
      if (body.status) comp.status = body.status;
      if (body.adminResponse !== undefined) comp.adminResponse = String(body.adminResponse).trim();
      comp.updatedAt = new Date().toISOString();
      saveBrowserJsonDb(db);
      return jsonRes(200, { success: true, message: 'Complaint updated successfully.', complaint: comp });
    }

    // ADMIN ENDPOINTS (Browser Local JSON Mode)
    if (path.startsWith('/api/properties/') && path.endsWith('/verify') && method === 'PATCH') {
      if (!me || me.role !== 'admin') return jsonRes(403, { success: false, message: 'Admin access required.' });
      const propId = path.split('/')[3];
      const prop = db.properties.find((p) => p._id === propId);
      if (!prop) return jsonRes(404, { success: false, message: 'Property not found.' });
      const nextStatus = body.verificationStatus;
      if (!['pending', 'verified', 'rejected'].includes(nextStatus)) {
        return jsonRes(400, { success: false, message: 'Invalid verification status.' });
      }
      prop.verificationStatus = nextStatus;
      prop.verificationNotes = String(body.verificationNotes || '').trim();
      prop.verifiedBy = nextStatus === 'pending' ? null : me._id;
      prop.verifiedAt = nextStatus === 'pending' ? null : new Date().toISOString();
      prop.updatedAt = new Date().toISOString();
      saveBrowserJsonDb(db);
      return jsonRes(200, { success: true, message: `Property marked as ${nextStatus}.`, property: prop });
    }

    if (path.startsWith('/api/admin/')) {
      if (!me || me.role !== 'admin') return jsonRes(403, { success: false, message: 'Admin access required.' });

      if (path === '/api/admin/overview' && method === 'GET') {
        const duplicateAlerts = findLocalDuplicates(db.properties, db, 55);
        return jsonRes(200, {
          success: true,
          stats: {
            totalUsers: db.users.length,
            totalOwners: db.users.filter((u) => u.role === 'owner').length,
            totalTenants: db.users.filter((u) => u.role === 'tenant').length,
            activeUsers: db.users.filter((u) => u.status === 'active').length,
            suspendedUsers: db.users.filter((u) => u.status === 'suspended').length,
            totalProperties: db.properties.length,
            pendingProperties: db.properties.filter((p) => p.verificationStatus === 'pending').length,
            verifiedProperties: db.properties.filter((p) => p.verificationStatus === 'verified').length,
            rejectedProperties: db.properties.filter((p) => p.verificationStatus === 'rejected').length,
            totalVisits: db.visits.length,
            pendingVisits: db.visits.filter((v) => v.status === 'pending').length,
            confirmedVisits: db.visits.filter((v) => v.status === 'confirmed').length,
            totalComplaints: db.complaints.length,
            openComplaints: db.complaints.filter((c) => ['open', 'in_review'].includes(c.status)).length,
            resolvedComplaints: db.complaints.filter((c) => c.status === 'resolved').length,
            duplicateAlertsCount: duplicateAlerts.length
          }
        });
      }

      if (path === '/api/admin/users' && method === 'GET') {
        let users = [...db.users];
        const role = qs.get('role');
        const status = qs.get('status');
        const search = (qs.get('search') || '').trim().toLowerCase();
        if (role && ['tenant', 'owner', 'admin'].includes(role)) users = users.filter((u) => u.role === role);
        if (status && ['active', 'suspended', 'pending'].includes(status)) users = users.filter((u) => u.status === status);
        if (search) {
          users = users.filter((u) =>
            String(u.name || '').toLowerCase().includes(search) ||
            String(u.email || '').toLowerCase().includes(search) ||
            String(u.phone || '').toLowerCase().includes(search)
          );
        }
        users.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        return jsonRes(200, { success: true, count: users.length, users: users.map(sanitizeLocalUser) });
      }

      if (path.startsWith('/api/admin/users/') && path.endsWith('/status') && method === 'PATCH') {
        const uid = path.split('/')[4];
        const nextStatus = body.status;
        if (!['active', 'suspended'].includes(nextStatus)) {
          return jsonRes(400, { success: false, message: 'Status must be active or suspended.' });
        }
        if (uid === me._id && nextStatus === 'suspended') {
          return jsonRes(400, { success: false, message: 'You cannot deactivate your own Admin account.' });
        }
        const target = db.users.find((u) => u._id === uid);
        if (!target) return jsonRes(404, { success: false, message: 'User not found.' });
        target.status = nextStatus;
        target.updatedAt = new Date().toISOString();
        saveBrowserJsonDb(db);
        return jsonRes(200, {
          success: true,
          message: `User ${target.name} has been ${nextStatus === 'active' ? 'activated' : 'deactivated'}.`,
          user: sanitizeLocalUser(target)
        });
      }

      if (path === '/api/admin/properties' && method === 'GET') {
        let props = [...db.properties];
        const vStatus = qs.get('verificationStatus');
        const pType = qs.get('propertyType');
        const search = (qs.get('search') || '').trim().toLowerCase();
        if (vStatus && ['pending', 'verified', 'rejected'].includes(vStatus)) {
          props = props.filter((p) => p.verificationStatus === vStatus);
        }
        if (pType && pType !== 'all') props = props.filter((p) => p.propertyType === pType);
        if (search) {
          props = props.filter((p) =>
            String(p.title || '').toLowerCase().includes(search) ||
            String(p.location || '').toLowerCase().includes(search) ||
            String(p.address || '').toLowerCase().includes(search)
          );
        }
        props.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        const populated = props.map((p) => ({
          ...p,
          ownerId: sanitizeLocalUser(db.users.find((u) => u._id === p.ownerId)),
          verifiedBy: sanitizeLocalUser(db.users.find((u) => u._id === p.verifiedBy))
        }));
        return jsonRes(200, { success: true, count: populated.length, properties: populated });
      }

      if (path === '/api/admin/duplicates' && method === 'GET') {
        const threshold = Number(qs.get('threshold') || 55);
        const alerts = findLocalDuplicates(db.properties, db, threshold);
        return jsonRes(200, {
          success: true,
          scannedProperties: db.properties.length,
          count: alerts.length,
          alerts
        });
      }

      if (path === '/api/admin/visits' && method === 'GET') {
        let visits = [...db.visits];
        const status = qs.get('status');
        if (status && status !== 'all') visits = visits.filter((v) => v.status === status);
        visits.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        const populated = visits.map((v) => ({
          ...v,
          propertyId: db.properties.find((p) => p._id === v.propertyId) || null,
          tenantId: sanitizeLocalUser(db.users.find((u) => u._id === v.tenantId)),
          ownerId: sanitizeLocalUser(db.users.find((u) => u._id === v.ownerId))
        }));
        return jsonRes(200, { success: true, count: populated.length, visits: populated });
      }

      if (path === '/api/admin/complaints' && method === 'GET') {
        let comps = [...db.complaints];
        const status = qs.get('status');
        if (status && status !== 'all') comps = comps.filter((c) => c.status === status);
        comps.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        const populated = comps.map((c) => ({
          ...c,
          userId: sanitizeLocalUser(db.users.find((u) => u._id === c.userId)),
          propertyId: db.properties.find((p) => p._id === c.propertyId) || null
        }));
        return jsonRes(200, { success: true, count: populated.length, complaints: populated });
      }

      if (path === '/api/admin/reports' && method === 'GET') {
        const groupCount = (arr, key) => {
          const map = new Map();
          arr.forEach((item) => map.set(item[key] || 'Other', (map.get(item[key] || 'Other') || 0) + 1));
          return Array.from(map.entries()).map(([_id, count]) => ({ _id, count })).sort((a, b) => b.count - a.count);
        };
        const locMap = new Map();
        db.properties.forEach((p) => {
          const k = p.location || 'Unspecified';
          if (!locMap.has(k)) locMap.set(k, []);
          locMap.get(k).push(Number(p.rent || 0));
        });
        const propertiesByLocation = Array.from(locMap.entries())
          .map(([_id, rents]) => ({
            _id,
            totalListings: rents.length,
            avgRent: rents.reduce((s, r) => s + r, 0) / rents.length
          }))
          .sort((a, b) => b.totalListings - a.totalListings);

        const typeMap = new Map();
        db.properties.forEach((p) => {
          const k = p.propertyType || 'Other';
          if (!typeMap.has(k)) typeMap.set(k, []);
          typeMap.get(k).push(Number(p.rent || 0));
        });
        const propertiesByType = Array.from(typeMap.entries())
          .map(([_id, rents]) => ({
            _id,
            count: rents.length,
            avgRent: rents.reduce((s, r) => s + r, 0) / rents.length
          }))
          .sort((a, b) => b.count - a.count);

        return jsonRes(200, {
          success: true,
          generatedAt: new Date().toISOString(),
          reports: {
            propertiesByLocation,
            propertiesByType,
            visitsByStatus: groupCount(db.visits, 'status'),
            complaintsByStatus: groupCount(db.complaints, 'status'),
            complaintsByCategory: groupCount(db.complaints, 'category')
          }
        });
      }
    }

    return jsonRes(404, {
      success: false,
      message: 'Endpoint unavailable in browser local JSON mode. Start the Node.js server (`npm start`) for full backend features.'
    });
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
        const fetchOpts = { ...init };
        if (window.location.protocol === 'file:' && !fetchOpts.signal && typeof AbortSignal !== 'undefined' && AbortSignal.timeout) {
          fetchOpts.signal = AbortSignal.timeout(1200);
        }
        const response = await nativeFetch(input, fetchOpts);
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

        // If running via file:// with no local Node.js backend, use Browser Local JSON Store (excluding health/network checks)
        if (
          window.location.protocol === 'file:' &&
          !cleanPath.startsWith('/api/health') &&
          !cleanPath.startsWith('/api/network')
        ) {
          const localRes = await executeLocalJsonApi(method, urlStr, init);
          if (!skipLog) {
            recordNetworkLog({
              method,
              endpoint: `${cleanPath} (local-json)`,
              statusCode: localRes.status,
              responseTimeMs: Math.max(1, performance.now() - start),
              timestamp: new Date().toISOString(),
              errorMessage: localRes.ok ? null : `HTTP ${localRes.status}`
            });
          }
          return localRes;
        }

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
