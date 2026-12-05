/**
 * Automated integration tests for Admin Dashboard APIs.
 * Verifies: Admin-only access control, Overview counts, User search/activation,
 * Property verification, Duplicate Listing Detection, Visit & Complaint management,
 * and MongoDB-aggregated summary reports.
 * Usage: npm run test:admin (requires MongoDB running)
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

async function runAdminTests() {
  await connectDB();
  const server = app.listen(0);
  const { port } = server.address();

  const ts = Date.now();
  const ownerEmail = `admtest.owner.${ts}@example.com`;
  const tenantEmail = `admtest.tenant.${ts}@example.com`;
  const adminEmail = `admtest.admin.${ts}@example.com`;

  const createdPropIds = [];
  let createdVisitId = null;
  let createdComplaintId = null;

  try {
    const oReg = await request(port, 'POST', '/api/auth/register', {
      name: 'AdminTest Owner',
      email: ownerEmail,
      phone: '01722222221',
      address: 'Banani, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'owner'
    });
    const ownerToken = oReg.body.token;
    const ownerId = oReg.body.user.id;

    const tReg = await request(port, 'POST', '/api/auth/register', {
      name: 'AdminTest Tenant',
      email: tenantEmail,
      phone: '01822222221',
      address: 'Mirpur, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'tenant'
    });
    const tenantToken = tReg.body.token;
    const tenantId = tReg.body.user.id;

    await User.create({
      name: 'AdminTest Admin',
      email: adminEmail,
      phone: '01922222221',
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

    console.log('1. Verifying non-admin users are blocked from /api/admin/*...');
    const blockedOverview = await request(port, 'GET', '/api/admin/overview', null, ownerToken);
    assert.strictEqual(blockedOverview.status, 403);
    const blockedReports = await request(port, 'GET', '/api/admin/reports', null, tenantToken);
    assert.strictEqual(blockedReports.status, 403);

    console.log('2. Creating two similar properties to trigger Duplicate Detection...');
    const sharedImg = 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80';
    const prop1 = await request(port, 'POST', '/api/properties', {
      title: 'Unique Test Flat A',
      description: 'Lovely 3-bedroom apartment in Block D Bashundhara R/A with lift.',
      location: 'Bashundhara R/A',
      address: 'Block D, Road 7, Bashundhara R/A, Dhaka',
      rent: 28000,
      bedrooms: 3,
      bathrooms: 3,
      size: 1550,
      facilities: ['Lift', 'Generator'],
      images: [sharedImg],
      propertyType: 'Family Apartment'
    }, ownerToken);
    createdPropIds.push(prop1.body.property._id);

    const prop2 = await request(port, 'POST', '/api/properties', {
      title: 'Duplicate Test Flat B',
      description: 'Reposted 3-bedroom apartment in Block D Bashundhara R/A with lift.',
      location: 'Bashundhara R/A',
      address: 'Block D, Road 7, Bashundhara R/A, Dhaka',
      rent: 29500,
      bedrooms: 3,
      bathrooms: 3,
      size: 1550,
      facilities: ['Lift'],
      images: [sharedImg],
      propertyType: 'Family Apartment'
    }, ownerToken);
    createdPropIds.push(prop2.body.property._id);

    console.log('3. Testing /api/admin/duplicates...');
    const dupRes = await request(port, 'GET', '/api/admin/duplicates', null, adminToken);
    assert.strictEqual(dupRes.status, 200);
    assert.ok(dupRes.body.alerts.some((a) =>
      (a.propertyA._id === createdPropIds[0] && a.propertyB._id === createdPropIds[1]) ||
      (a.propertyA._id === createdPropIds[1] && a.propertyB._id === createdPropIds[0])
    ), 'Duplicate pair should be flagged');

    console.log('4. Testing Admin user search & activate/deactivate...');
    const userSearch = await request(port, 'GET', `/api/admin/users?search=${encodeURIComponent(tenantEmail)}`, null, adminToken);
    assert.strictEqual(userSearch.status, 200);
    assert.strictEqual(userSearch.body.users.length, 1);

    const suspendRes = await request(port, 'PATCH', `/api/admin/users/${tenantId}/status`, { status: 'suspended' }, adminToken);
    assert.strictEqual(suspendRes.status, 200);
    assert.strictEqual(suspendRes.body.user.status, 'suspended');

    const reactivateRes = await request(port, 'PATCH', `/api/admin/users/${tenantId}/status`, { status: 'active' }, adminToken);
    assert.strictEqual(reactivateRes.status, 200);
    assert.strictEqual(reactivateRes.body.user.status, 'active');

    console.log('5. Testing Admin property approval, visit & complaint management...');
    const approveRes = await request(port, 'PATCH', `/api/properties/${createdPropIds[0]}/verify`, {
      verificationStatus: 'verified',
      verificationNotes: 'Verified for admin test'
    }, adminToken);
    assert.strictEqual(approveRes.status, 200);

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const visitRes = await request(port, 'POST', '/api/visits', {
      propertyId: createdPropIds[0],
      visitDate: tomorrow,
      visitTime: 'Afternoon (02:00 PM - 04:00 PM)'
    }, tenantToken);
    createdVisitId = visitRes.body.visit._id;

    const adminVisits = await request(port, 'GET', '/api/admin/visits', null, adminToken);
    assert.strictEqual(adminVisits.status, 200);
    assert.ok(adminVisits.body.visits.some((v) => v._id === createdVisitId));

    const compRes = await request(port, 'POST', '/api/complaints', {
      propertyId: createdPropIds[1],
      category: 'Duplicate Listing',
      subject: 'Duplicate listing report',
      description: 'Listing B appears to be an exact duplicate of Listing A.'
    }, tenantToken);
    createdComplaintId = compRes.body.complaint._id;

    const adminComplaints = await request(port, 'GET', '/api/admin/complaints?status=open', null, adminToken);
    assert.strictEqual(adminComplaints.status, 200);
    assert.ok(adminComplaints.body.complaints.some((c) => c._id === createdComplaintId));

    console.log('6. Testing /api/admin/overview and /api/admin/reports...');
    const ovRes = await request(port, 'GET', '/api/admin/overview', null, adminToken);
    assert.strictEqual(ovRes.status, 200);
    assert.ok(ovRes.body.stats.totalUsers >= 3);
    assert.ok(ovRes.body.stats.totalProperties >= 2);
    assert.ok(ovRes.body.stats.duplicateAlertsCount >= 1);

    const repRes = await request(port, 'GET', '/api/admin/reports', null, adminToken);
    assert.strictEqual(repRes.status, 200);
    assert.ok(Array.isArray(repRes.body.reports.propertiesByLocation));

    console.log('ALL ADMIN DASHBOARD TESTS PASSED!');
  } finally {
    if (createdComplaintId) await Complaint.deleteMany({ _id: createdComplaintId });
    if (createdVisitId) await Visit.deleteMany({ _id: createdVisitId });
    if (createdPropIds.length) await Property.deleteMany({ _id: { $in: createdPropIds } });
    await User.deleteMany({ email: { $in: [ownerEmail, tenantEmail, adminEmail] } });
    server.close();
    await mongoose.connection.close();
  }
}

runAdminTests().catch((err) => {
  console.error('ADMIN TEST FAILED:', err);
  process.exit(1);
});
