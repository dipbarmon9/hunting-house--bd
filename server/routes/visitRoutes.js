const express = require('express');
const mongoose = require('mongoose');
const Visit = require('../models/Visit');
const Property = require('../models/Property');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

const ALLOWED_SLOTS = [
  'Morning (10:00 AM - 12:00 PM)',
  'Afternoon (02:00 PM - 04:00 PM)',
  'Late Afternoon (04:30 PM - 06:30 PM)',
  'Evening (07:00 PM - 08:30 PM)'
];

function isValidFutureOrTodayDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return dateStr >= todayStr;
}

/**
 * @route   POST /api/visits
 * @desc    Schedule a visit for a verified property (Tenant only)
 * @access  Private (Tenant)
 */
router.post('/', protect, authorize('tenant'), async (req, res, next) => {
  try {
    const {
      propertyId = '',
      visitDate = '',
      visitTime = '',
      visitType = 'Physical Visit',
      notes = ''
    } = req.body;

    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({ success: false, message: 'Valid propertyId is required.' });
    }

    if (!isValidFutureOrTodayDate(String(visitDate).trim())) {
      return res.status(400).json({
        success: false,
        message: 'visitDate must be today or a future date in YYYY-MM-DD format.'
      });
    }

    if (!ALLOWED_SLOTS.includes(String(visitTime).trim())) {
      return res.status(400).json({
        success: false,
        message: `visitTime must be one of: ${ALLOWED_SLOTS.join(', ')}.`
      });
    }

    const property = await Property.findById(propertyId);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    if (property.verificationStatus !== 'verified') {
      return res.status(400).json({
        success: false,
        message: 'Visits can only be scheduled for verified properties.'
      });
    }

    if (String(property.ownerId) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot schedule a visit on your own property.'
      });
    }

    const existingConflict = await Visit.findOne({
      propertyId,
      visitDate: String(visitDate).trim(),
      visitTime: String(visitTime).trim(),
      status: { $in: ['pending', 'confirmed'] }
    });

    if (existingConflict) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected date. Please pick another slot.'
      });
    }

    const visit = await Visit.create({
      tenantId: req.user._id,
      ownerId: property.ownerId,
      propertyId: property._id,
      visitDate: String(visitDate).trim(),
      visitTime: String(visitTime).trim(),
      visitType: ['Physical Visit', 'Video Walkthrough'].includes(visitType) ? visitType : 'Physical Visit',
      notes: String(notes).trim(),
      status: 'pending'
    });

    return res.status(201).json({
      success: true,
      message: 'Visit scheduled successfully! Waiting for owner confirmation.',
      visit
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/visits
 * @desc    List visits scoped by role (Tenant: own visits, Owner: property visits, Admin: all)
 * @access  Private
 */
router.get('/', protect, async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'tenant') {
      filter.tenantId = req.user._id;
    } else if (req.user.role === 'owner') {
      filter.ownerId = req.user._id;
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const visits = await Visit.find(filter)
      .populate('propertyId', 'title location address rent images')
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
 * @route   GET /api/visits/:id
 * @desc    Get single visit details (participants or Admin)
 * @access  Private
 */
router.get('/:id', protect, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid visit ID.' });
    }

    const visit = await Visit.findById(req.params.id)
      .populate('propertyId', 'title location address rent')
      .populate('tenantId', 'name email phone')
      .populate('ownerId', 'name email phone');

    if (!visit) {
      return res.status(404).json({ success: false, message: 'Visit not found.' });
    }

    const tId = visit.tenantId && visit.tenantId._id ? visit.tenantId._id : visit.tenantId;
    const oId = visit.ownerId && visit.ownerId._id ? visit.ownerId._id : visit.ownerId;
    const isParticipant =
      String(tId) === String(req.user._id) || String(oId) === String(req.user._id);
    if (!isParticipant && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    return res.status(200).json({
      success: true,
      visit
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   PATCH /api/visits/:id/status
 * @desc    Update visit status (Owner confirms/reschedules/rejects/completes; Tenant cancels; Admin any)
 * @access  Private
 */
router.patch('/:id/status', protect, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid visit ID.' });
    }

    const visit = await Visit.findById(req.params.id);
    if (!visit) {
      return res.status(404).json({ success: false, message: 'Visit not found.' });
    }

    const isTenant = String(visit.tenantId) === String(req.user._id);
    const isOwner = String(visit.ownerId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isTenant && !isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const { status, visitDate, visitTime } = req.body;
    const validStatuses = ['pending', 'confirmed', 'rescheduled', 'completed', 'cancelled', 'rejected'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid visit status.' });
    }

    if (isTenant && !isAdmin && status !== 'cancelled') {
      return res.status(403).json({
        success: false,
        message: 'Tenants can only cancel their scheduled visit.'
      });
    }

    if (isOwner && !isAdmin && !['confirmed', 'rescheduled', 'completed', 'rejected'].includes(status)) {
      return res.status(403).json({
        success: false,
        message: 'Owners can only confirm, reschedule, complete, or reject visits.'
      });
    }

    if (status === 'rescheduled') {
      if (!visitDate || !isValidFutureOrTodayDate(String(visitDate).trim())) {
        return res.status(400).json({ success: false, message: 'Valid new visitDate is required to reschedule.' });
      }
      if (!visitTime || !ALLOWED_SLOTS.includes(String(visitTime).trim())) {
        return res.status(400).json({ success: false, message: 'Valid new visitTime is required to reschedule.' });
      }

      const conflict = await Visit.findOne({
        _id: { $ne: visit._id },
        propertyId: visit.propertyId,
        visitDate: String(visitDate).trim(),
        visitTime: String(visitTime).trim(),
        status: { $in: ['pending', 'confirmed'] }
      });
      if (conflict) {
        return res.status(409).json({
          success: false,
          message: 'Requested reschedule slot is already occupied.'
        });
      }
      visit.visitDate = String(visitDate).trim();
      visit.visitTime = String(visitTime).trim();
    }

    visit.status = status;
    await visit.save();

    return res.status(200).json({
      success: true,
      message: `Visit status updated to ${status}.`,
      visit
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   DELETE /api/visits/:id
 * @desc    Delete a visit record (Tenant who booked it or Admin)
 * @access  Private
 */
router.delete('/:id', protect, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid visit ID.' });
    }

    const visit = await Visit.findById(req.params.id);
    if (!visit) {
      return res.status(404).json({ success: false, message: 'Visit not found.' });
    }

    if (String(visit.tenantId) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    await visit.deleteOne();
    return res.status(200).json({
      success: true,
      message: 'Visit removed successfully.'
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
