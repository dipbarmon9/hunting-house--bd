/**
 * Secure CLI script to create or update the Platform Admin account.
 * Admin accounts cannot be created via public HTTP registration.
 * Usage: npm run seed:admin
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { isJsonStorageActive } = require('./config/db');
const User = require('./models/User');

async function seedAdmin() {
  const usingJson = isJsonStorageActive();
  try {
    if (!usingJson) {
      await connectDB();
    }

    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@huntinghousebd.com').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@HHBD2026!';
    const adminName = process.env.ADMIN_NAME || 'Platform Administrator';
    const adminPhone = process.env.ADMIN_PHONE || '+8801700000000';
    const adminAddress = process.env.ADMIN_ADDRESS || 'Banani, Dhaka-1213, Bangladesh';

    const existingAdmin = await User.findOne({ email: adminEmail }).select('+password');
    if (existingAdmin) {
      existingAdmin.name = adminName;
      existingAdmin.phone = adminPhone;
      existingAdmin.address = adminAddress;
      existingAdmin.role = 'admin';
      existingAdmin.status = 'active';
      existingAdmin.password = adminPassword;
      await existingAdmin.save();
      console.log(`Admin account updated securely: ${adminEmail}`);
    } else {
      await User.create({
        name: adminName,
        email: adminEmail,
        phone: adminPhone,
        address: adminAddress,
        password: adminPassword,
        role: 'admin',
        status: 'active'
      });
      console.log(`Admin account created securely: ${adminEmail}`);
    }
  } catch (err) {
    console.error('Failed to seed admin account:', err.message);
    process.exitCode = 1;
  } finally {
    if (!usingJson) {
      await mongoose.connection.close();
    }
  }
}

seedAdmin();
