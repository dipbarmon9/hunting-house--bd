const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
const BD_PHONE_REGEX = /^(\+?880|0)?1[3-9]\d{8}$/;

/**
 * @route   GET /api/users
 * @desc    List all users (without passwords), filterable by role/status
 * @access  Private (Admin only)
 */
router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.role && ['tenant', 'owner', 'admin'].includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (req.query.status && ['active', 'suspended', 'pending'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const users = await User.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      count: users.length,
      users: users.map((u) => u.toSafeObject())
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/users/:id
 * @desc    Get single user profile (self or Admin)
 * @access  Private
 */
router.get('/:id', protect, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const isSelf = req.user._id.toString() === req.params.id;
    if (!isSelf && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      user: user.toSafeObject()
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   PUT /api/users/:id
 * @desc    Update own profile (name, phone, address); role & password cannot be escalated here
 * @access  Private (Self or Admin)
 */
router.put('/:id', protect, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const isSelf = req.user._id.toString() === req.params.id;
    if (!isSelf && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const { name, phone, address } = req.body;
    if (name !== undefined) {
      const trimmedName = String(name).trim();
      if (trimmedName.length < 2) {
        return res.status(400).json({ success: false, message: 'Name must be at least 2 characters.' });
      }
      user.name = trimmedName;
    }

    if (phone !== undefined) {
      const normalizedPhone = String(phone).replace(/[\s-]/g, '').trim();
      if (!BD_PHONE_REGEX.test(normalizedPhone)) {
        return res.status(400).json({ success: false, message: 'Invalid Bangladeshi phone number.' });
      }
      user.phone = normalizedPhone;
    }

    if (address !== undefined) {
      const trimmedAddress = String(address).trim();
      if (trimmedAddress.length < 5) {
        return res.status(400).json({ success: false, message: 'Address must be at least 5 characters.' });
      }
      user.address = trimmedAddress;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'User profile updated successfully.',
      user: user.toSafeObject()
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   PATCH /api/users/:id/status
 * @desc    Update user account status (active/suspended/pending)
 * @access  Private (Admin only)
 */
router.patch('/:id/status', protect, authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const { status } = req.body;
    if (!['active', 'suspended', 'pending'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be active, suspended, or pending.'
      });
    }

    if (req.user._id.toString() === req.params.id && status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'Admin cannot suspend their own active account.'
      });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      message: `User status updated to ${status}.`,
      user: user.toSafeObject()
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   DELETE /api/users/:id
 * @desc    Delete a non-admin user account
 * @access  Private (Admin only)
 */
router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot be deleted through this endpoint.'
      });
    }

    await user.deleteOne();
    return res.status(200).json({
      success: true,
      message: 'User deleted successfully.'
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
