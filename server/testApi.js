/**
 * Comprehensive API integration test suite for Hunting House BD.
 * Tests all 4 models (User, Property, Visit, Complaint) & REST endpoints,
 * JWT authentication, role-based authorization, input validation, and secret safety.
 * Usage: npm run test:api (requires MongoDB running)
 */
require('dotenv').config();
const assert = require('assert');
const http = require('http');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { app } = require('./app');
const User = require('./models/User');
const Property = require('./models/Property');
const Visit = require('./models/Visit');
const Complaint = require('./models/Complaint');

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

async function runApiTests() {
  await connectDB();
  const server = app.listen(0);
  const { port } = server.address();

  const ts = Date.now();
  const tenantEmail = `api.tenant.${ts}@example.com`;
  const ownerEmail = `api.owner.${ts}@example.com`;
  const adminEmail = `api.admin.${ts}@example.com`;

  let createdPropertyId = null;
  let createdVisitId = null;
  let createdComplaintId = null;

  try {
    // 1. Register Tenant & Owner + Create Admin
    console.log('1. Creating Tenant, Owner, and Admin accounts...');
    const tReg = await request(port, 'POST', '/api/auth/register', {
      name: 'API Tenant',
      email: tenantEmail,
      phone: '01711111111',
      address: 'Dhanmondi, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'tenant'
    });
    assert.strictEqual(tReg.status, 201);
    assert.ok(!tReg.raw.includes('Password123'), 'Response must never expose password');
    const tenantToken = tReg.body.token;
    const tenantId = tReg.body.user.id;

    const oReg = await request(port, 'POST', '/api/auth/register', {
      name: 'API Owner',
      email: ownerEmail,
      phone: '01811111111',
      address: 'Bashundhara R/A, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'owner'
    });
    assert.strictEqual(oReg.status, 201);
    const ownerToken = oReg.body.token;

    await User.create({
      name: 'API Admin',
      email: adminEmail,
      phone: '01911111111',
      address: 'Banani, Dhaka',
      password: 'AdminPassword123',
      role: 'admin',
      status: 'active'
    });
    const aLogin = await request(port, 'POST', '/api/auth/login', {
      email: adminEmail,
      password: 'AdminPassword123'
    });
    assert.strictEqual(aLogin.status, 200);
    const adminToken = aLogin.body.token;

    // 2. User API Authorization checks
    console.log('2. Testing /api/users authorization & profile updates...');
    const tenantListUsers = await request(port, 'GET', '/api/users', null, tenantToken);
    assert.strictEqual(tenantListUsers.status, 403, 'Tenant must not list all users');

    const adminListUsers = await request(port, 'GET', '/api/users', null, adminToken);
    assert.strictEqual(adminListUsers.status, 200);
    assert.ok(!adminListUsers.raw.includes('$2a$') && !adminListUsers.raw.includes('$2b$'), 'Users list must not leak password hashes');

    const selfUpdate = await request(port, 'PUT', `/api/users/${tenantId}`, {
      name: 'Updated API Tenant',
      address: 'Uttara Sector 11, Dhaka'
    }, tenantToken);
    assert.strictEqual(selfUpdate.status, 200);
    assert.strictEqual(selfUpdate.body.user.name, 'Updated API Tenant');

    // 3. Property API CRUD & Verification
    console.log('3. Testing /api/properties CRUD, validation & Admin verification...');
    const tenantCreateProp = await request(port, 'POST', '/api/properties', {
      title: 'Unauthorized Tenant Property',
      description: 'Tenants should not be allowed to create property listings.',
      location: 'Mirpur',
      address: 'Mirpur DOHS, Dhaka',
      rent: 20000,
      bedrooms: 2,
      bathrooms: 2,
      size: 1100,
      facilities: ['Lift'],
      images: ['https://example.com/flat.jpg'],
      propertyType: 'Family Apartment'
    }, tenantToken);
    assert.strictEqual(tenantCreateProp.status, 403, 'Tenant must not create properties');

    const badProp = await request(port, 'POST', '/api/properties', {
      title: 'Bad',
      rent: -500
    }, ownerToken);
    assert.strictEqual(badProp.status, 400, 'Invalid property payload must return 400');

    const ownerCreateProp = await request(port, 'POST', '/api/properties', {
      title: 'Verified Bashundhara 3-BHK Test Flat',
      description: 'Spacious family apartment in Block D with 24/7 generator backup and Titas gas line.',
      location: 'Bashundhara R/A',
      address: 'Block D, Road 7, Bashundhara R/A, Dhaka',
      rent: 28000,
      bedrooms: 3,
      bathrooms: 3,
      size: 1550,
      facilities: ['Generator', 'Titas Gas', 'Lift'],
      images: ['https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80'],
      propertyType: 'Family Apartment'
    }, ownerToken);
    assert.strictEqual(ownerCreateProp.status, 201);
    assert.strictEqual(ownerCreateProp.body.property.verificationStatus, 'pending');
    createdPropertyId = ownerCreateProp.body.property._id;

    // Pending property must not appear publicly yet
    const publicBeforeVerify = await request(port, 'GET', `/api/properties/${createdPropertyId}`);
    assert.strictEqual(publicBeforeVerify.status, 403);

    // Owner tries to self-verify -> 403
    const ownerSelfVerify = await request(port, 'PATCH', `/api/properties/${createdPropertyId}/verify`, {
      verificationStatus: 'verified'
    }, ownerToken);
    assert.strictEqual(ownerSelfVerify.status, 403);

    // Admin verifies property -> 200
    const adminVerify = await request(port, 'PATCH', `/api/properties/${createdPropertyId}/verify`, {
      verificationStatus: 'verified',
      verificationNotes: 'NID and utility bill verified'
    }, adminToken);
    assert.strictEqual(adminVerify.status, 200);
    assert.strictEqual(adminVerify.body.property.verificationStatus, 'verified');

    const publicAfterVerify = await request(port, 'GET', '/api/properties?location=Bashundhara');
    assert.strictEqual(publicAfterVerify.status, 200);
    assert.ok(publicAfterVerify.body.properties.some((p) => p._id === createdPropertyId));

    // 4. Visit Scheduling API
    console.log('4. Testing /api/visits scheduling, conflict prevention & status flow...');
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const visitSlot = 'Morning (10:00 AM - 12:00 PM)';

    const tenantBookVisit = await request(port, 'POST', '/api/visits', {
      propertyId: createdPropertyId,
      visitDate: tomorrow,
      visitTime: visitSlot,
      notes: 'Looking for family rental'
    }, tenantToken);
    assert.strictEqual(tenantBookVisit.status, 201);
    createdVisitId = tenantBookVisit.body.visit._id;

    // Double booking same slot must return 409
    const doubleBook = await request(port, 'POST', '/api/visits', {
      propertyId: createdPropertyId,
      visitDate: tomorrow,
      visitTime: visitSlot
    }, tenantToken);
    assert.strictEqual(doubleBook.status, 409, 'Double-booked visit slot must return 409');

    // Owner confirms visit
    const ownerConfirm = await request(port, 'PATCH', `/api/visits/${createdVisitId}/status`, {
      status: 'confirmed'
    }, ownerToken);
    assert.strictEqual(ownerConfirm.status, 200);
    assert.strictEqual(ownerConfirm.body.visit.status, 'confirmed');

    // 5. Complaint API
    console.log('5. Testing /api/complaints submission & Admin resolution...');
    const createComplaint = await request(port, 'POST', '/api/complaints', {
      propertyId: createdPropertyId,
      category: 'Other',
      subject: 'Question about service charge details',
      description: 'Please clarify whether the generator fuel charge is included in service charge.'
    }, tenantToken);
    assert.strictEqual(createComplaint.status, 201);
    createdComplaintId = createComplaint.body.complaint._id;

    // Tenant cannot update complaint adminResponse -> 403
    const tenantResolve = await request(port, 'PATCH', `/api/complaints/${createdComplaintId}`, {
      status: 'resolved',
      adminResponse: 'Self resolved'
    }, tenantToken);
    assert.strictEqual(tenantResolve.status, 403);

    // Admin resolves complaint -> 200
    const adminResolve = await request(port, 'PATCH', `/api/complaints/${createdComplaintId}`, {
      status: 'resolved',
      adminResponse: 'Confirmed with landlord: generator maintenance is included in service charge.'
    }, adminToken);
    assert.strictEqual(adminResolve.status, 200);
    assert.strictEqual(adminResolve.body.complaint.status, 'resolved');

    // 6. Verify sensitive files blocked from static serving
    console.log('6. Verifying .env and /server files are blocked from HTTP static serving...');
    const envAttempt = await request(port, 'GET', '/.env');
    assert.strictEqual(envAttempt.status, 403, '.env must be blocked');
    const serverAttempt = await request(port, 'GET', '/server/app.js');
    assert.strictEqual(serverAttempt.status, 403, '/server must be blocked');

    console.log('ALL BACKEND API TESTS PASSED!');
  } finally {
    if (createdComplaintId) await Complaint.deleteMany({ _id: createdComplaintId });
    if (createdVisitId) await Visit.deleteMany({ _id: createdVisitId });
    if (createdPropertyId) await Property.deleteMany({ _id: createdPropertyId });
    await User.deleteMany({ email: { $in: [tenantEmail, ownerEmail, adminEmail] } });
    server.close();
    await mongoose.connection.close();
  }
}

runApiTests().catch((err) => {
  console.error('API TEST FAILED:', err);
  process.exit(1);
});
