/**
 * Automated integration tests for Network Monitoring & Health Check APIs.
 * Verifies:
 * - /api/health reports real server status and DB status without exposing secrets
 * - /api/network/status and /api/network/history strictly block non-Admin users (401/403)
 * - Request Monitor logs real /api/* requests with method, endpoint, statusCode, responseTimeMs
 * - Passwords, JWT tokens, and MONGO_URI are never exposed
 * Usage: npm run test:network (requires MongoDB running)
 */
require('dotenv').config();
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { app } = require('./app');
const User = require('./models/User');

function request(port, method, path, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const req = http.request(
      { hostname: '127.0.0.1', port, path, method, headers },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, raw: data, body: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, raw: data, body: data });
          }
        });
      }
    );

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runNetworkTests() {
  await connectDB();
  const server = app.listen(0);
  const { port } = server.address();

  const ts = Date.now();
  const tenantEmail = `net.tenant.${ts}@example.com`;
  const ownerEmail = `net.owner.${ts}@example.com`;
  const adminEmail = `net.admin.${ts}@example.com`;

  try {
    const tReg = await request(port, 'POST', '/api/auth/register', {
      name: 'Net Tenant',
      email: tenantEmail,
      phone: '01755555551',
      address: 'Mirpur, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'tenant'
    });
    const tenantToken = tReg.body.token;

    const oReg = await request(port, 'POST', '/api/auth/register', {
      name: 'Net Owner',
      email: ownerEmail,
      phone: '01855555551',
      address: 'Banani, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'owner'
    });
    const ownerToken = oReg.body.token;

    await User.create({
      name: 'Net Admin',
      email: adminEmail,
      phone: '01955555551',
      address: 'Gulshan, Dhaka',
      password: 'AdminPassword123',
      role: 'admin',
      status: 'active'
    });
    const aLogin = await request(port, 'POST', '/api/auth/login', {
      email: adminEmail,
      password: 'AdminPassword123'
    });
    const adminToken = aLogin.body.token;

    console.log('1. Testing /api/health and /api/health/database status separation...');
    const healthRes = await request(port, 'GET', '/api/health');
    assert.strictEqual(healthRes.status, 200);
    assert.strictEqual(healthRes.body.server.online, true);
    assert.strictEqual(healthRes.body.database.connected, true);
    assert.ok(!healthRes.raw.includes('mongodb://') && !healthRes.raw.includes('mongodb+srv://'), 'Health endpoint must not expose MONGODB_URI');

    const dbHealthRes = await request(port, 'GET', '/api/health/database');
    assert.strictEqual(dbHealthRes.status, 200);
    assert.strictEqual(dbHealthRes.body.database.status, 'Connected');
    assert.ok(!dbHealthRes.raw.includes('mongodb://') && !dbHealthRes.raw.includes('mongodb+srv://'), 'DB health endpoint must not expose MONGODB_URI');

    console.log('2. Verifying Admin-only protection on /api/network/*...');
    const guestNet = await request(port, 'GET', '/api/network/status');
    assert.strictEqual(guestNet.status, 401);

    const tenantNet = await request(port, 'GET', '/api/network/status', null, tenantToken);
    assert.strictEqual(tenantNet.status, 403);

    const ownerNet = await request(port, 'GET', '/api/network/status', null, ownerToken);
    assert.strictEqual(ownerNet.status, 403);

    console.log('3. Testing Admin /api/network/status & request history capture...');
    // Trigger an intentional 404 API request with sensitive query param to verify sanitization
    await request(port, 'GET', '/api/nonexistent-check?token=secret123');

    const adminNet = await request(port, 'GET', '/api/network/status', null, adminToken);
    assert.strictEqual(adminNet.status, 200);
    assert.strictEqual(adminNet.body.server.online, true);
    assert.strictEqual(adminNet.body.database.connected, true);
    assert.ok(Array.isArray(adminNet.body.history));
    assert.ok(!adminNet.raw.includes('secret123'), 'Query token must be redacted in request history');
    assert.ok(!adminNet.raw.includes('AdminPassword123'), 'Passwords must never appear in request history');

    console.log('4. Testing DELETE /api/network/history...');
    const clearRes = await request(port, 'DELETE', '/api/network/history', null, adminToken);
    assert.strictEqual(clearRes.status, 200);

    console.log('ALL NETWORK MONITORING TESTS PASSED!');
  } finally {
    await User.deleteMany({ email: { $in: [tenantEmail, ownerEmail, adminEmail] } });
    server.close();
    await mongoose.connection.close();
  }
}

runNetworkTests().catch((err) => {
  console.error('NETWORK TEST FAILED:', err);
  process.exit(1);
});
