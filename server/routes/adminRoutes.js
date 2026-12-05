const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Property = require('../models/Property');
const Visit = require('../models/Visit');
const Complaint = require('../models/Complaint');
const { protect, authorize } = require('../middleware/auth');
const { findDuplicatePairs } = require('../services/duplicateService');

const router = express.Router();

// All routes in this file strictly require Admin role
router.use(protect, authorize('admin'));

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * @route   GET /api/admin/overview
 * @desc    Real-time KPI statistics aggregated directly from MongoDB
 * @access  Private (Admin)
 */
router.get('/overview', async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalOwners,
      totalTenants,
      activeUsers,
      suspendedUsers,
      totalProperties,
      pendingProperties,
      verifiedProperties,
      rejectedProperties,
      totalVisits,
      pendingVisits,
      confirmedVisits,
      totalComplaints,
      openComplaints,
      resolvedComplaints,
      allPropertiesForDupCheck
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'owner' }),
      User.countDocuments({ role: 'tenant' }),
      User.countDocuments({ status: 'active' }),
      User.countDocuments({ status: 'suspended' }),
      Property.countDocuments(),
      Property.countDocuments({ verificationStatus: 'pending' }),
      Property.countDocuments({ verificationStatus: 'verified' }),
      Property.countDocuments({ verificationStatus: 'rejected' }),
      Visit.countDocuments(),
      Visit.countDocuments({ status: 'pending' }),
      Visit.countDocuments({ status: 'confirmed' }),
      Complaint.countDocuments(),
      Complaint.countDocuments({ status: { $in: ['open', 'in_review'] } }),
      Complaint.countDocuments({ status: 'resolved' }),
      Property.find({}, 'ownerId title location address rent bedrooms bathrooms size propertyType images').lean()
    ]);

    const duplicateAlerts = findDuplicatePairs(allPropertiesForDupCheck, 55);

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalOwners,
        totalTenants,
        activeUsers,
        suspendedUsers,
        totalProperties,
        pendingProperties,
        verifiedProperties,
        rejectedProperties,
        totalVisits,
        pendingVisits,
        confirmedVisits,
        totalComplaints,
        openComplaints,
        resolvedComplaints,
        duplicateAlertsCount: duplicateAlerts.length
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/admin/users
 * @desc    Search and filter all registered users (without password hashes)
 * @access  Private (Admin)
 */
router.get('/users', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.role && ['tenant', 'owner', 'admin'].includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (req.query.status && ['active', 'suspended', 'pending'].includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [
        { name: regex },
        { email: regex },
        { phone: regex },
        { address: regex }
      ];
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
 * @route   PATCH /api/admin/users/:id/status
 * @desc    Activate or deactivate (suspend) a user account
 * @access  Private (Admin)
 */
router.patch('/users/:id/status', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID.' });
    }

    const { status } = req.body;
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be active or suspended.'
      });
    }

    if (req.user._id.toString() === req.params.id && status === 'suspended') {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own Admin account.'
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
      message: `User ${user.name} has been ${status === 'active' ? 'activated' : 'deactivated'}.`,
      user: user.toSafeObject()
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/admin/properties
 * @desc    View and filter all submitted properties (pending, verified, rejected)
 * @access  Private (Admin)
 */
router.get('/properties', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.verificationStatus && ['pending', 'verified', 'rejected'].includes(req.query.verificationStatus)) {
      filter.verificationStatus = req.query.verificationStatus;
    }
    if (req.query.propertyType && req.query.propertyType !== 'all') {
      filter.propertyType = req.query.propertyType;
    }
    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [
        { title: regex },
        { location: regex },
        { address: regex }
      ];
    }

    const properties = await Property.find(filter)
      .populate('ownerId', 'name email phone status')
      .populate('verifiedBy', 'name email')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: properties.length,
      properties
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/admin/duplicates
 * @desc    Detect potential duplicate property listings across MongoDB
 * @access  Private (Admin)
 */
router.get('/duplicates', async (req, res, next) => {
  try {
    const threshold = Number(req.query.threshold) || 55;
    const properties = await Property.find()
      .populate('ownerId', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();

    const alerts = findDuplicatePairs(properties, threshold);

    return res.status(200).json({
      success: true,
      scannedProperties: properties.length,
      count: alerts.length,
      alerts
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/admin/visits
 * @desc    View all visit requests across the platform
 * @access  Private (Admin)
 */
router.get('/visits', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }

    const visits = await Visit.find(filter)
      .populate('propertyId', 'title location address rent')
      .populate('tenantId', 'name email phone')
      .populate('ownerId', 'name email phone')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: visits.length,
      visits
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/admin/complaints
 * @desc    View all complaints with filter support
 * @access  Private (Admin)
 */
router.get('/complaints', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status && ['open', 'in_review', 'resolved', 'dismissed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const complaints = await Complaint.find(filter)
      .populate('userId', 'name email phone role')
      .populate('propertyId', 'title location')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: complaints.length,
      complaints
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/admin/reports
 * @desc    Generate summary analytics & reports directly from MongoDB aggregations
 * @access  Private (Admin)
 */
router.get('/reports', async (req, res, next) => {
  try {
    const [
      usersByRoleStatus,
      propertiesByLocation,
      propertiesByType,
      visitsByStatus,
      complaintsByStatus,
      complaintsByCategory
    ] = await Promise.all([
      User.aggregate([
        { $group: { _id: { role: '$role', status: '$status' }, count: { $sum: 1 } } },
        { $sort: { '_id.role': 1 } }
      ]),
      Property.aggregate([
        {
          $group: {
            _id: '$location',
            totalListings: { $sum: 1 },
            avgRent: { $avg: '$rent' },
            minRent: { $min: '$rent' },
            maxRent: { $max: '$rent' },
            verifiedCount: {
              $sum: { $cond: [{ $eq: ['$verificationStatus', 'verified'] }, 1, 0] }
            },
            pendingCount: {
              $sum: { $cond: [{ $eq: ['$verificationStatus', 'pending'] }, 1, 0] }
            }
          }
        },
        { $sort: { totalListings: -1 } }
      ]),
      Property.aggregate([
        {
          $group: {
            _id: '$propertyType',
            count: { $sum: 1 },
            avgRent: { $avg: '$rent' }
          }
        },
        { $sort: { count: -1 } }
      ]),
      Visit.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      Complaint.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      Complaint.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ])
    ]);

    return res.status(200).json({
      success: true,
      generatedAt: new Date().toISOString(),
      reports: {
        usersByRoleStatus,
        propertiesByLocation,
        propertiesByType,
        visitsByStatus,
        complaintsByStatus,
        complaintsByCategory
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
