const express = require('express');
const mongoose = require('mongoose');
const Complaint = require('../models/Complaint');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

/**
 * @route   POST /api/complaints
 * @desc    Submit a complaint (Tenant or Owner)
 * @access  Private (Tenant, Owner)
 */
router.post('/', protect, authorize('tenant', 'owner'), async (req, res, next) => {
  try {
    const {
      subject = '',
      description = '',
      category = 'Other',
      propertyId = null
    } = req.body;

    const cleanSubject = String(subject).trim();
    const cleanDesc = String(description).trim();

    if (cleanSubject.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Complaint subject must be at least 3 characters.'
      });
    }

    if (cleanDesc.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Complaint description must be at least 10 characters.'
      });
    }

    if (propertyId && !mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid propertyId.'
      });
    }

    const complaint = await Complaint.create({
      userId: req.user._id,
      propertyId: propertyId || null,
      category,
      subject: cleanSubject,
      description: cleanDesc,
      status: 'open'
    });

    return res.status(201).json({
      success: true,
      message: 'Complaint submitted successfully. Our Admin team will review it shortly.',
      complaint
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/complaints
 * @desc    List complaints (Users see their own; Admin sees all)
 * @access  Private
 */
router.get('/', protect, async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { userId: req.user._id };

    if (req.query.status && ['open', 'in_review', 'resolved', 'dismissed'].includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const complaints = await Complaint.find(filter)
      .populate('userId', 'name email role')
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
 * @route   GET /api/complaints/:id
 * @desc    Get single complaint details (Complaint author or Admin)
 * @access  Private
 */
router.get('/:id', protect, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid complaint ID.' });
    }

    const complaint = await Complaint.findById(req.params.id)
      .populate('userId', 'name email role')
      .populate('propertyId', 'title location');

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found.' });
    }

    const ownerRefId = complaint.userId && complaint.userId._id ? complaint.userId._id : complaint.userId;
    const isOwner = String(ownerRefId) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    return res.status(200).json({
      success: true,
      complaint
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   PATCH /api/complaints/:id
 * @desc    Update complaint status and adminResponse
 * @access  Private (Admin only)
 */
router.patch('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid complaint ID.' });
    }

    const { status, adminResponse } = req.body;
    const validStatuses = ['open', 'in_review', 'resolved', 'dismissed'];

    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be open, in_review, resolved, or dismissed.'
      });
    }

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found.' });
    }

    if (status) complaint.status = status;
    if (adminResponse !== undefined) complaint.adminResponse = String(adminResponse).trim();

    await complaint.save();

    return res.status(200).json({
      success: true,
      message: 'Complaint updated successfully.',
      complaint
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   DELETE /api/complaints/:id
 * @desc    Delete complaint (Author while still open, or Admin)
 * @access  Private
 */
router.delete('/:id', protect, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid complaint ID.' });
    }

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found.' });
    }

    const isAuthor = String(complaint.userId) === String(req.user._id);
    if (!isAuthor && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (isAuthor && req.user.role !== 'admin' && complaint.status !== 'open') {
      return res.status(400).json({
        success: false,
        message: 'Only open complaints can be deleted by the submitter.'
      });
    }

    await complaint.deleteOne();
    return res.status(200).json({
      success: true,
      message: 'Complaint deleted successfully.'
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
