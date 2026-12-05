const express = require('express');
const Property = require('../models/Property');
const Visit = require('../models/Visit');
const Complaint = require('../models/Complaint');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Protect all Owner routes
router.use(protect, authorize('owner', 'admin'));

/**
 * @route   GET /api/owner/overview
 * @desc    Real-time KPI statistics scoped strictly to the logged-in Owner
 * @access  Private (Owner)
 */
router.get('/overview', async (req, res, next) => {
  try {
    const ownerId = req.user._id;

    const [
      totalProperties,
      verifiedProperties,
      pendingProperties,
      rejectedProperties,
      totalVisits,
      pendingVisits,
      confirmedVisits,
      totalComplaints,
      openComplaints
    ] = await Promise.all([
      Property.countDocuments({ ownerId }),
      Property.countDocuments({ ownerId, verificationStatus: 'verified' }),
      Property.countDocuments({ ownerId, verificationStatus: 'pending' }),
      Property.countDocuments({ ownerId, verificationStatus: 'rejected' }),
      Visit.countDocuments({ ownerId }),
      Visit.countDocuments({ ownerId, status: 'pending' }),
      Visit.countDocuments({ ownerId, status: 'confirmed' }),
      Complaint.countDocuments({ userId: ownerId }),
      Complaint.countDocuments({ userId: ownerId, status: { $in: ['open', 'in_review'] } })
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalProperties,
        verifiedProperties,
        pendingProperties,
        rejectedProperties,
        totalVisits,
        pendingVisits,
        confirmedVisits,
        totalComplaints,
        openComplaints
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
