/**
 * Automated integration tests for Tenant Dashboard APIs & Algorithms:
 * - Smart House Matching (location, budget, bedrooms, facilities)
 * - Rent Comparison (POST /api/properties/compare)
 * - Total Cost Calculation (POST /api/properties/calculate-cost)
 * - Saved Properties (GET/POST/DELETE /api/tenant/saved)
 * - Visit Scheduling & Booking History
 * - Tenant-specific data isolation
 * Usage: npm run test:tenant (requires MongoDB running)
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

async function runTenantTests() {
  await connectDB();
  const server = app.listen(0);
  const { port } = server.address();

  const ts = Date.now();
  const ownerEmail = `ttest.owner.${ts}@example.com`;
  const tenant1Email = `ttest.tenant1.${ts}@example.com`;
  const tenant2Email = `ttest.tenant2.${ts}@example.com`;
  const adminEmail = `ttest.admin.${ts}@example.com`;

  const createdPropIds = [];
  let visitId = null;

  try {
    const oReg = await request(port, 'POST', '/api/auth/register', {
      name: 'TenantTest Owner',
      email: ownerEmail,
      phone: '01744444441',
      address: 'Banani, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'owner'
    });
    const ownerToken = oReg.body.token;

    const t1Reg = await request(port, 'POST', '/api/auth/register', {
      name: 'TenantTest One',
      email: tenant1Email,
      phone: '01844444441',
      address: 'Bashundhara, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'tenant'
    });
    const tenant1Token = t1Reg.body.token;

    const t2Reg = await request(port, 'POST', '/api/auth/register', {
      name: 'TenantTest Two',
      email: tenant2Email,
      phone: '01844444442',
      address: 'Mirpur, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'tenant'
    });
    const tenant2Token = t2Reg.body.token;

    await User.create({
      name: 'TenantTest Admin',
      email: adminEmail,
      phone: '01944444441',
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

    // Create & verify 2 properties
    const p1 = await request(port, 'POST', '/api/properties', {
      title: 'Bashundhara 3-BHK Smart Match Target',
      description: 'Ideal 3-BHK flat in Bashundhara R/A with Titas Gas and 24/7 Generator.',
      location: 'Bashundhara R/A',
      address: 'Block D, Road 4, Bashundhara R/A, Dhaka',
      rent: 26000,
      serviceCharge: 3500,
      utilitiesEstimate: 2500,
      gasType: 'Titas Pipeline',
      bedrooms: 3,
      bathrooms: 3,
      size: 1500,
      facilities: ['Generator', 'Titas Gas', 'Lift'],
      images: ['https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80'],
      propertyType: 'Family Apartment'
    }, ownerToken);
    createdPropIds.push(p1.body.property._id);

    const p2 = await request(port, 'POST', '/api/properties', {
      title: 'Gulshan 4-BHK Luxury Residence',
      description: 'High-end apartment in Gulshan 2 with rooftop gym and parking.',
      location: 'Gulshan',
      address: 'Road 71, Gulshan-2, Dhaka',
      rent: 75000,
      serviceCharge: 8000,
      utilitiesEstimate: 5000,
      gasType: 'LPG Central',
      bedrooms: 4,
      bathrooms: 4,
      size: 2400,
      facilities: ['Parking', 'Lift'],
      images: ['https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80'],
      propertyType: 'Family Apartment'
    }, ownerToken);
    createdPropIds.push(p2.body.property._id);

    for (const id of createdPropIds) {
      await request(port, 'PATCH', `/api/properties/${id}/verify`, {
        verificationStatus: 'verified'
      }, adminToken);
    }

    console.log('1. Testing Smart House Matching...');
    const matchRes = await request(port, 'POST', '/api/properties/match', {
      location: 'Bashundhara R/A',
      maxBudget: 35000,
      bedrooms: 3,
      propertyType: 'Family Apartment',
      facilities: ['Generator', 'Titas Gas']
    });
    assert.strictEqual(matchRes.status, 200);
    const bashMatch = matchRes.body.properties.find((p) => p._id === createdPropIds[0]);
    const gulMatch = matchRes.body.properties.find((p) => p._id === createdPropIds[1]);
    assert.ok(bashMatch.matchScore > gulMatch.matchScore, 'Matching Bashundhara flat must score higher');

    console.log('2. Testing Rent & Cost Comparison...');
    const compRes = await request(port, 'POST', '/api/properties/compare', {
      propertyIds: createdPropIds
    });
    assert.strictEqual(compRes.status, 200);
    assert.strictEqual(compRes.body.properties.length, 2);
    assert.ok(compRes.body.properties[0].costBreakdown.totalMonthlyCost > 0);

    console.log('3. Testing Total Cost Calculation endpoint...');
    const calcRes = await request(port, 'POST', '/api/properties/calculate-cost', {
      rent: 26000,
      serviceCharge: 3500,
      utilitiesEstimate: 2500,
      gasType: 'Titas Pipeline',
      additionalCosts: 1000,
      advanceMonths: 2
    });
    assert.strictEqual(calcRes.status, 200);
    assert.strictEqual(calcRes.body.breakdown.totalMonthlyCost, 34080);
    assert.strictEqual(calcRes.body.breakdown.securityDeposit, 52000);

    console.log('4. Testing Saved Properties & Tenant-specific privacy...');
    const saveRes = await request(port, 'POST', `/api/tenant/saved/${createdPropIds[0]}`, null, tenant1Token);
    assert.strictEqual(saveRes.status, 200);

    const t1Saved = await request(port, 'GET', '/api/tenant/saved', null, tenant1Token);
    const t2Saved = await request(port, 'GET', '/api/tenant/saved', null, tenant2Token);
    assert.ok(t1Saved.body.properties.some((p) => p._id === createdPropIds[0]));
    assert.ok(!t2Saved.body.properties.some((p) => p._id === createdPropIds[0]), 'Saved properties must be isolated per tenant');

    console.log('5. Testing Visit Scheduling & Tenant-specific visit privacy...');
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const vRes = await request(port, 'POST', '/api/visits', {
      propertyId: createdPropIds[0],
      visitDate: tomorrow,
      visitTime: 'Morning (10:00 AM - 12:00 PM)'
    }, tenant1Token);
    assert.strictEqual(vRes.status, 201);
    visitId = vRes.body.visit._id;

    const t2Visits = await request(port, 'GET', '/api/visits', null, tenant2Token);
    assert.ok(!t2Visits.body.visits.some((v) => v._id === visitId), 'Tenant 2 must not see Tenant 1 visits');

    const ovRes = await request(port, 'GET', '/api/tenant/overview', null, tenant1Token);
    assert.strictEqual(ovRes.status, 200);
    assert.strictEqual(ovRes.body.stats.savedCount, 1);
    assert.strictEqual(ovRes.body.stats.activeVisitsCount, 1);

    console.log('ALL TENANT DASHBOARD TESTS PASSED!');
  } finally {
    if (visitId) await Visit.deleteMany({ _id: visitId });
    if (createdPropIds.length) await Property.deleteMany({ _id: { $in: createdPropIds } });
    await User.deleteMany({ email: { $in: [ownerEmail, tenant1Email, tenant2Email, adminEmail] } });
    server.close();
    await mongoose.connection.close();
  }
}

runTenantTests().catch((err) => {
  console.error('TENANT TEST FAILED:', err);
  process.exit(1);
});
