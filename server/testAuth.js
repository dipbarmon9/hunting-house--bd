/**
 * Automated verification test for Login & Registration module.
 * Tests: Registration (Owner/Tenant), Duplicate Email block, Admin Public Block,
 * Input Validation, bcrypt hashing, JWT auth, Role-based redirects, and Logout.
 * Usage: npm run test:auth (requires MongoDB running)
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
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, body: data });
          }
        });
      }
    );

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  await connectDB();

  const server = app.listen(0);
  const { port } = server.address();
  const suffix = Date.now();
  const tenantEmail = `test.tenant.${suffix}@example.com`;
  const ownerEmail = `test.owner.${suffix}@example.com`;
  const adminEmail = `test.admin.${suffix}@example.com`;

  try {
    console.log('1. Testing public registration block for admin role...');
    const adminRegRes = await request(port, 'POST', '/api/auth/register', {
      fullName: 'Fake Admin',
      email: adminEmail,
      phone: '01711000001',
      address: 'Banani, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'admin'
    });
    assert.strictEqual(adminRegRes.status, 403, 'Admin registration must return 403');

    console.log('2. Testing input validation (password mismatch & invalid phone)...');
    const badRegRes = await request(port, 'POST', '/api/auth/register', {
      fullName: 'Test User',
      email: tenantEmail,
      phone: '12345',
      address: 'Dhanmondi, Dhaka',
      password: 'Password123',
      confirmPassword: 'DifferentPassword',
      role: 'tenant'
    });
    assert.strictEqual(badRegRes.status, 400, 'Invalid registration must return 400');

    console.log('3. Testing valid Tenant registration...');
    const tenantRegRes = await request(port, 'POST', '/api/auth/register', {
      fullName: 'Test Tenant',
      email: tenantEmail,
      phone: '01712345678',
      address: 'Bashundhara R/A, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'tenant'
    });
    assert.strictEqual(tenantRegRes.status, 201);
    assert.ok(tenantRegRes.body.token, 'JWT token must be returned');
    assert.strictEqual(tenantRegRes.body.redirectUrl, '/tenant-dashboard.html');

    console.log('4. Verifying bcrypt password hashing in MongoDB...');
    const savedTenant = await User.findOne({ email: tenantEmail }).select('+password');
    assert.notStrictEqual(savedTenant.password, 'Password123', 'Password must be hashed');
    assert.ok(savedTenant.password.startsWith('$2'), 'Password must be a bcrypt hash');

    console.log('5. Testing duplicate email prevention...');
    const dupRes = await request(port, 'POST', '/api/auth/register', {
      fullName: 'Duplicate Tenant',
      email: tenantEmail,
      phone: '01812345678',
      address: 'Mirpur, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'tenant'
    });
    assert.strictEqual(dupRes.status, 409, 'Duplicate email must return 409');

    console.log('6. Testing valid Owner registration...');
    const ownerRegRes = await request(port, 'POST', '/api/auth/register', {
      fullName: 'Test Owner',
      email: ownerEmail,
      phone: '+8801912345678',
      address: 'Uttara Sector 11, Dhaka',
      password: 'OwnerPass123',
      confirmPassword: 'OwnerPass123',
      role: 'owner'
    });
    assert.strictEqual(ownerRegRes.status, 201);
    assert.strictEqual(ownerRegRes.body.redirectUrl, '/owner-dashboard.html');

    console.log('7. Testing Login with wrong password...');
    const badLoginRes = await request(port, 'POST', '/api/auth/login', {
      email: tenantEmail,
      password: 'WrongPassword'
    });
    assert.strictEqual(badLoginRes.status, 401);

    console.log('8. Testing Tenant Login & Role Redirect...');
    const tenantLoginRes = await request(port, 'POST', '/api/auth/login', {
      email: tenantEmail,
      password: 'Password123'
    });
    assert.strictEqual(tenantLoginRes.status, 200);
    assert.ok(tenantLoginRes.body.token);
    assert.strictEqual(tenantLoginRes.body.redirectUrl, '/tenant-dashboard.html');

    console.log('9. Testing Owner Login & Role Redirect...');
    const ownerLoginRes = await request(port, 'POST', '/api/auth/login', {
      email: ownerEmail,
      password: 'OwnerPass123'
    });
    assert.strictEqual(ownerLoginRes.status, 200);
    assert.strictEqual(ownerLoginRes.body.redirectUrl, '/owner-dashboard.html');

    console.log('10. Testing protected /api/auth/me endpoint & Admin redirect...');
    const meNoAuth = await request(port, 'GET', '/api/auth/me');
    assert.strictEqual(meNoAuth.status, 401);

    const meValid = await request(port, 'GET', '/api/auth/me', null, ownerLoginRes.body.token);
    assert.strictEqual(meValid.status, 200);
    assert.strictEqual(meValid.body.user.email, ownerEmail);

    await User.create({
      name: 'Test Admin',
      email: adminEmail,
      phone: '01700000999',
      address: 'Banani, Dhaka',
      password: 'AdminSecret123',
      role: 'admin',
      status: 'active'
    });
    const adminLoginRes = await request(port, 'POST', '/api/auth/login', {
      email: adminEmail,
      password: 'AdminSecret123'
    });
    assert.strictEqual(adminLoginRes.status, 200);
    assert.strictEqual(adminLoginRes.body.redirectUrl, '/admin-dashboard.html');

    console.log('11. Testing Logout endpoint...');
    const logoutRes = await request(port, 'POST', '/api/auth/logout');
    assert.strictEqual(logoutRes.status, 200);

    console.log('ALL AUTHENTICATION TESTS PASSED!');
  } finally {
    await User.deleteMany({ email: { $in: [tenantEmail, ownerEmail, adminEmail] } });
    server.close();
    await mongoose.connection.close();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
