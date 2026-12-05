const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BD_PHONE_REGEX = /^(\+?880|0)?1[3-9]\d{8}$/;

function getRedirectUrl(role) {
  switch (role) {
    case 'owner':
      return '/owner-dashboard.html';
    case 'admin':
      return '/admin-dashboard.html';
    case 'tenant':
    default:
      return '/tenant-dashboard.html';
  }
}

function generateToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }
  return jwt.sign(
    { id: user._id, role: user.role },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

/**
 * @route   POST /api/auth/register
 * @desc    Register a new Owner or Tenant account (Admin blocked from public registration)
 * @access  Public
 */
router.post('/register', async (req, res) => {
  try {
    const {
      name = '',
      fullName = '',
      email = '',
      phone = '',
      address = '',
      password = '',
      confirmPassword = '',
      role = ''
    } = req.body;

    const normalizedName = String(name || fullName).trim();
    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedPhone = String(phone).replace(/[\s-]/g, '').trim();
    const normalizedAddress = String(address).trim();
    const normalizedRole = String(role).trim().toLowerCase();

    // 1. Block Admin creation via public registration
    if (normalizedRole === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot be created through public registration.'
      });
    }

    // 2. Validate required fields
    const errors = {};
    if (normalizedName.length < 2) {
      errors.name = 'Name must be at least 2 characters.';
    }
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!BD_PHONE_REGEX.test(normalizedPhone)) {
      errors.phone = 'Please enter a valid Bangladeshi phone number (e.g., 01712345678 or +8801712345678).';
    }
    if (normalizedAddress.length < 5) {
      errors.address = 'Address must be at least 5 characters.';
    }
    if (String(password).length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    if (String(password) !== String(confirmPassword)) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    if (!['owner', 'tenant'].includes(normalizedRole)) {
      errors.role = 'Please select a valid user role (Owner or Tenant).';
    }

    if (Object.keys(errors).length > 0) {
      const firstError = Object.values(errors)[0];
      return res.status(400).json({
        success: false,
        message: firstError,
        errors
      });
    }

    // 3. Prevent duplicate email registration
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        errors: { email: 'This email is already registered.' }
      });
    }

    // 4. Create user (password hashed in UserSchema pre-save hook via bcrypt)
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      address: normalizedAddress,
      password: String(password),
      role: normalizedRole,
      status: 'active'
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: 'Registration successful! Redirecting to your dashboard...',
      token,
      user: user.toSafeObject(),
      redirectUrl: getRedirectUrl(user.role)
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.'
      });
    }
    if (err.name === 'ValidationError') {
      const firstMsg = Object.values(err.errors)[0]?.message || 'Validation failed.';
      return res.status(400).json({
        success: false,
        message: firstMsg
      });
    }
    console.error('Register error:', err);
    return res.status(500).json({
      success: false,
      message: 'Server error during registration. Please try again.'
    });
  }
});

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user (Tenant, Owner, or Admin) and return JWT
 * @access  Public
 */
router.post('/login', async (req, res) => {
  try {
    const { email = '', password = '' } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.'
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required.'
      });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const isMatch = await user.comparePassword(String(password));
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Your account is suspended. Please contact platform support.'
      });
    }

    const token = generateToken(user);

    return res.status(200).json({
      success: true,
      message: `Welcome back, ${user.name}!`,
      token,
      user: user.toSafeObject(),
      redirectUrl: getRedirectUrl(user.role)
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({
      success: false,
      message: 'Server error during login. Please try again.'
    });
  }
});

/**
 * @route   GET /api/auth/me
 * @desc    Get current authenticated user profile and verify JWT
 * @access  Private
 */
router.get('/me', protect, async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeObject(),
    redirectUrl: getRedirectUrl(req.user.role)
  });
});

/**
 * @route   POST /api/auth/logout
 * @desc    Confirm logout (client clears JWT token)
 * @access  Public
 */
router.post('/logout', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.'
  });
});

module.exports = router;
