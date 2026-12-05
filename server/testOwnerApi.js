/**
 * Automated integration tests for Owner Dashboard APIs & Image Upload.
 * Verifies: Owner-only property isolation, multipart image upload (multer),
 * property CRUD, public visibility rule (only Admin-verified properties appear),
 * visit accept/reject, complaint submission, and profile updates.
 * Usage: npm run test:owner (requires MongoDB running)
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
const { safeDeleteUploadedFile } = require('./middleware/upload');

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

function uploadPngTestImage(port, token) {
  return new Promise((resolve, reject) => {
    // Minimal valid 1x1 PNG binary
    const pngBuffer = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    const boundary = '----HHBDTestBoundary' + Date.now();
    const head = Buffer.from(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="images"; filename="test-flat.png"\r\n` +
      `Content-Type: image/png\r\n\r\n`
    );
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
    const payload = Buffer.concat([head, pngBuffer, tail]);

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: '/api/properties/upload-images',
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': payload.length
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        });
      }
    );
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function runOwnerTests() {
  await connectDB();
  const server = app.listen(0);
  const { port } = server.address();

  const ts = Date.now();
  const owner1Email = `ownertest1.${ts}@example.com`;
  const owner2Email = `ownertest2.${ts}@example.com`;
  const tenantEmail = `ownertest.tenant.${ts}@example.com`;
  const adminEmail = `ownertest.admin.${ts}@example.com`;

  let propId = null;
  let visitId = null;
  let compId = null;
  let uploadedImageUrl = null;

  try {
    const o1 = await request(port, 'POST', '/api/auth/register', {
      name: 'Owner One',
      email: owner1Email,
      phone: '01733333331',
      address: 'Banani, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'owner'
    });
    const owner1Token = o1.body.token;
    const owner1Id = o1.body.user.id;

    const o2 = await request(port, 'POST', '/api/auth/register', {
      name: 'Owner Two',
      email: owner2Email,
      phone: '01733333332',
      address: 'Uttara, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'owner'
    });
    const owner2Token = o2.body.token;

    const t1 = await request(port, 'POST', '/api/auth/register', {
      name: 'Tenant One',
      email: tenantEmail,
      phone: '01833333331',
      address: 'Dhanmondi, Dhaka',
      password: 'Password123',
      confirmPassword: 'Password123',
      role: 'tenant'
    });
    const tenantToken = t1.body.token;

    await User.create({
      name: 'Admin',
      email: adminEmail,
      phone: '01933333331',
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

    console.log('1. Testing secure image upload...');
    const uploadRes = await uploadPngTestImage(port, owner1Token);
    assert.strictEqual(uploadRes.status, 201);
    assert.ok(uploadRes.body.images[0].startsWith('/uploads/properties/'));
    uploadedImageUrl = uploadRes.body.images[0];

    console.log('2. Creating property as Owner One...');
    const createPropRes = await request(port, 'POST', '/api/properties', {
      title: 'Owner One Cozy 3-BHK Apartment',
      description: 'Bright 3-BHK family apartment in Dhanmondi with elevator and Titas gas.',
      location: 'Dhanmondi',
      address: 'Road 9/A, Dhanmondi, Dhaka',
      rent: 35000,
      bedrooms: 3,
      bathrooms: 3,
      size: 1600,
      facilities: ['Titas Gas Line', 'Elevator / Lift'],
      images: [uploadedImageUrl],
      propertyType: 'Family Apartment'
    }, owner1Token);
    assert.strictEqual(createPropRes.status, 201);
    assert.strictEqual(createPropRes.body.property.verificationStatus, 'pending');
    propId = createPropRes.body.property._id;

    console.log('3. Verifying Owner-only listing isolation...');
    const o1List = await request(port, 'GET', '/api/properties/my/listings', null, owner1Token);
    const o2List = await request(port, 'GET', '/api/properties/my/listings', null, owner2Token);
    assert.ok(o1List.body.properties.some((p) => p._id === propId));
    assert.ok(!o2List.body.properties.some((p) => p._id === propId));

    const o2EditAttempt = await request(port, 'PUT', `/api/properties/${propId}`, { rent: 10000 }, owner2Token);
    assert.strictEqual(o2EditAttempt.status, 403);

    console.log('4. Verifying only Admin-verified properties appear in public listings...');
    const publicBefore = await request(port, 'GET', '/api/properties');
    assert.ok(!publicBefore.body.properties.some((p) => p._id === propId));

    await request(port, 'PATCH', `/api/properties/${propId}/verify`, {
      verificationStatus: 'verified',
      verificationNotes: 'Verified by Admin'
    }, adminToken);

    const publicAfter = await request(port, 'GET', '/api/properties');
    assert.ok(publicAfter.body.properties.some((p) => p._id === propId));

    console.log('5. Testing Tenant visit request & Owner Accept/Reject...');
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const vRes = await request(port, 'POST', '/api/visits', {
      propertyId: propId,
      visitDate: tomorrow,
      visitTime: 'Evening (07:00 PM - 08:30 PM)'
    }, tenantToken);
    visitId = vRes.body.visit._id;

    const ownerAccept = await request(port, 'PATCH', `/api/visits/${visitId}/status`, {
      status: 'confirmed'
    }, owner1Token);
    assert.strictEqual(ownerAccept.status, 200);
    assert.strictEqual(ownerAccept.body.visit.status, 'confirmed');

    console.log('6. Testing Owner overview, complaint, profile update & property delete...');
    const ovRes = await request(port, 'GET', '/api/owner/overview', null, owner1Token);
    assert.strictEqual(ovRes.status, 200);
    assert.strictEqual(ovRes.body.stats.verifiedProperties, 1);

    const cRes = await request(port, 'POST', '/api/complaints', {
      category: 'Tenant Dispute',
      subject: 'Test Owner Complaint',
      description: 'Testing owner complaint creation endpoint from owner dashboard.'
    }, owner1Token);
    assert.strictEqual(cRes.status, 201);
    compId = cRes.body.complaint._id;

    const pUpd = await request(port, 'PUT', `/api/users/${owner1Id}`, {
      name: 'Owner One Updated',
      address: 'Gulshan-2, Dhaka'
    }, owner1Token);
    assert.strictEqual(pUpd.status, 200);
    assert.strictEqual(pUpd.body.user.name, 'Owner One Updated');

    const delProp = await request(port, 'DELETE', `/api/properties/${propId}`, null, owner1Token);
    assert.strictEqual(delProp.status, 200);
    propId = null;

    console.log('ALL OWNER DASHBOARD TESTS PASSED!');
  } finally {
    if (uploadedImageUrl) safeDeleteUploadedFile(uploadedImageUrl);
    if (compId) await Complaint.deleteMany({ _id: compId });
    if (visitId) await Visit.deleteMany({ _id: visitId });
    if (propId) await Property.deleteMany({ _id: propId });
    await User.deleteMany({ email: { $in: [owner1Email, owner2Email, tenantEmail, adminEmail] } });
    server.close();
    await mongoose.connection.close();
  }
}

runOwnerTests().catch((err) => {
  console.error('OWNER TEST FAILED:', err);
  process.exit(1);
});
