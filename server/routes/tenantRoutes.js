const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Property = require('../models/Property');
const Visit = require('../models/Visit');
const Complaint = require('../models/Complaint');
const { protect, authorize } = require('../middleware/auth');
const { calculateTotalCost } = require('../services/totalCostService');

const router = express.Router();

// Strictly protect all Tenant routes
router.use(protect, authorize('tenant', 'admin'));

/**
 * @route   GET /api/tenant/overview
 * @desc    Live MongoDB overview counts scoped strictly to the logged-in Tenant
 * @access  Private (Tenant)
 */
router.get('/overview', async (req, res, next) => {
  try {
    const tenantId = req.user._id;

    const [
      userDoc,
      activeVisitsCount,
      historyVisitsCount,
      totalVisitsCount,
      openComplaintsCount,
      verifiedListingsCount
    ] = await Promise.all([
      User.findById(tenantId).select('savedProperties').lean(),
      Visit.countDocuments({ tenantId, status: { $in: ['pending', 'confirmed', 'rescheduled'] } }),
      Visit.countDocuments({ tenantId, status: { $in: ['completed', 'cancelled', 'rejected'] } }),
      Visit.countDocuments({ tenantId }),
      Complaint.countDocuments({ userId: tenantId, status: { $in: ['open', 'in_review'] } }),
      Property.countDocuments({ verificationStatus: 'verified' })
    ]);

    const savedCount = Array.isArray(userDoc?.savedProperties) ? userDoc.savedProperties.length : 0;

    return res.status(200).json({
      success: true,
      stats: {
        savedCount,
        activeVisitsCount,
        historyVisitsCount,
        totalVisitsCount,
        openComplaintsCount,
        verifiedListingsCount
      }
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/tenant/saved
 * @desc    Get logged-in Tenant's saved favorite verified properties
 * @access  Private (Tenant)
 */
router.get('/saved', async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
      .populate({
        path: 'savedProperties',
        match: { verificationStatus: 'verified' },
        populate: { path: 'ownerId', select: 'name phone email' }
      })
      .lean();

    const saved = (user?.savedProperties || []).map((p) => ({
      ...p,
      costBreakdown: calculateTotalCost(p)
    }));

    return res.status(200).json({
      success: true,
      count: saved.length,
      properties: saved
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   POST /api/tenant/saved/:propertyId
 * @desc    Save a verified property to Tenant's favorites
 * @access  Private (Tenant)
 */
router.post('/saved/:propertyId', async (req, res, next) => {
  try {
    const { propertyId } = req.params;
    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const prop = await Property.findOne({ _id: propertyId, verificationStatus: 'verified' });
    if (!prop) {
      return res.status(404).json({
        success: false,
        message: 'Verified property not found.'
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $addToSet: { savedProperties: prop._id } },
      { new: true }
    ).select('savedProperties');

    return res.status(200).json({
      success: true,
      message: 'Property saved to your favorites!',
      savedIds: updatedUser.savedProperties
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   DELETE /api/tenant/saved/:propertyId
 * @desc    Remove a property from Tenant's favorites
 * @access  Private (Tenant)
 */
router.delete('/saved/:propertyId', async (req, res, next) => {
  try {
    const { propertyId } = req.params;
    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $pull: { savedProperties: propertyId } },
      { new: true }
    ).select('savedProperties');

    return res.status(200).json({
      success: true,
      message: 'Property removed from your favorites.',
      savedIds: updatedUser.savedProperties
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
