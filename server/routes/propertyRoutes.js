const express = require('express');
const mongoose = require('mongoose');
const Property = require('../models/Property');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { uploadPropertyImages, safeDeleteUploadedFile } = require('../middleware/upload');
const { computePairSimilarity } = require('../services/duplicateService');
const { matchProperties } = require('../services/matchingService');
const { calculateTotalCost } = require('../services/totalCostService');

const router = express.Router();

const ALLOWED_PROPERTY_TYPES = [
  'Family Apartment',
  'Bachelor Mess',
  'Studio Apartment',
  'Luxury Duplex',
  'Sublet'
];

function isSafeImageUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/uploads/properties/') ||
    /^https?:\/\/.+/i.test(trimmed) ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  );
}

function validatePropertyPayload(body, isUpdate = false) {
  const errors = [];
  const data = {};

  if (!isUpdate || body.title !== undefined) {
    const title = String(body.title || '').trim();
    if (title.length < 5) errors.push('Property title must be at least 5 characters.');
    else data.title = title;
  }

  if (!isUpdate || body.description !== undefined) {
    const description = String(body.description || '').trim();
    if (description.length < 20) errors.push('Description must be at least 20 characters.');
    else data.description = description;
  }

  if (!isUpdate || body.location !== undefined) {
    const location = String(body.location || '').trim();
    if (!location) errors.push('Location/neighborhood is required.');
    else data.location = location;
  }

  if (!isUpdate || body.address !== undefined) {
    const address = String(body.address || '').trim();
    if (address.length < 5) errors.push('Full address must be at least 5 characters.');
    else data.address = address;
  }

  if (!isUpdate || body.rent !== undefined) {
    const rent = Number(body.rent);
    if (!Number.isFinite(rent) || rent < 1000) errors.push('Monthly rent must be at least ৳1,000.');
    else data.rent = rent;
  }

  if (!isUpdate || body.bedrooms !== undefined) {
    const bedrooms = Number(body.bedrooms);
    if (!Number.isInteger(bedrooms) || bedrooms < 0 || bedrooms > 20) {
      errors.push('Bedrooms must be an integer between 0 and 20.');
    } else {
      data.bedrooms = bedrooms;
    }
  }

  if (!isUpdate || body.bathrooms !== undefined) {
    const bathrooms = Number(body.bathrooms);
    if (!Number.isInteger(bathrooms) || bathrooms < 1 || bathrooms > 20) {
      errors.push('Bathrooms must be an integer between 1 and 20.');
    } else {
      data.bathrooms = bathrooms;
    }
  }

  if (!isUpdate || body.size !== undefined) {
    const rawSize = typeof body.size === 'string' ? body.size.replace(/[^\d.]/g, '') : body.size;
    const size = Number(rawSize);
    if (!Number.isFinite(size) || size < 80) {
      errors.push('Property size must be at least 80 sq.ft.');
    } else {
      data.size = size;
    }
  }

  if (!isUpdate || body.propertyType !== undefined) {
    const propertyType = String(body.propertyType || '').trim();
    if (!ALLOWED_PROPERTY_TYPES.includes(propertyType)) {
      errors.push(`Property type must be one of: ${ALLOWED_PROPERTY_TYPES.join(', ')}.`);
    } else {
      data.propertyType = propertyType;
    }
  }

  if (!isUpdate || body.images !== undefined) {
    const images = Array.isArray(body.images)
      ? body.images.map((img) => String(img).trim()).filter(isSafeImageUrl)
      : [];
    if (images.length === 0) errors.push('At least one valid property image (uploaded file or http/https URL) is required.');
    else data.images = images;
  }

  if (body.facilities !== undefined) {
    data.facilities = Array.isArray(body.facilities)
      ? body.facilities.map((f) => String(f).trim()).filter(Boolean)
      : [];
  }

  if (body.serviceCharge !== undefined) {
    const serviceCharge = Number(body.serviceCharge);
    if (!Number.isFinite(serviceCharge) || serviceCharge < 0) {
      errors.push('Service charge must be a non-negative number.');
    } else {
      data.serviceCharge = serviceCharge;
    }
  }

  if (body.utilitiesEstimate !== undefined) {
    const utilitiesEstimate = Number(body.utilitiesEstimate);
    if (!Number.isFinite(utilitiesEstimate) || utilitiesEstimate < 0) {
      errors.push('Utilities estimate must be a non-negative number.');
    } else {
      data.utilitiesEstimate = utilitiesEstimate;
    }
  }

  if (body.gasType !== undefined) data.gasType = String(body.gasType).trim();
  if (body.advanceMonths !== undefined) data.advanceMonths = Number(body.advanceMonths);
  if (body.floor !== undefined) data.floor = String(body.floor).trim();
  if (body.isAvailable !== undefined) data.isAvailable = Boolean(body.isAvailable);

  return { errors, data };
}

/**
 * @route   GET /api/properties
 * @desc    List properties (public gets verified listings; admin can filter any verificationStatus)
 * @access  Public (Optional Auth)
 */
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const filter = {};
    const isAdmin = req.user && req.user.role === 'admin';

    if (isAdmin && req.query.verificationStatus && req.query.verificationStatus !== 'all') {
      filter.verificationStatus = req.query.verificationStatus;
    } else if (!isAdmin || req.query.verificationStatus !== 'all') {
      if (!isAdmin) {
        filter.verificationStatus = 'verified';
      }
    }

    if (req.query.location) {
      const locRegex = new RegExp(req.query.location.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$and = filter.$and || [];
      filter.$and.push({ $or: [{ location: locRegex }, { address: locRegex }] });
    }

    if (req.query.search && req.query.search.trim()) {
      const searchRegex = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { title: searchRegex },
          { location: searchRegex },
          { address: searchRegex },
          { description: searchRegex }
        ]
      });
    }

    if (req.query.propertyType) {
      filter.propertyType = req.query.propertyType;
    }

    if (req.query.maxRent || req.query.minRent) {
      filter.rent = {};
      if (req.query.minRent) filter.rent.$gte = Number(req.query.minRent);
      if (req.query.maxRent) filter.rent.$lte = Number(req.query.maxRent);
    }

    if (req.query.bedrooms) {
      const beds = Number(req.query.bedrooms);
      filter.bedrooms = beds >= 4 ? { $gte: 4 } : beds;
    }

    const properties = await Property.find(filter)
      .populate('ownerId', 'name phone email')
      .sort({ createdAt: -1 })
      .lean();

    const enriched = properties.map((p) => ({
      ...p,
      costBreakdown: calculateTotalCost(p)
    }));

    return res.status(200).json({
      success: true,
      count: enriched.length,
      properties: enriched
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   GET /api/properties/my/listings
 * @desc    Get properties owned by the authenticated Owner (supports verificationStatus filter)
 * @access  Private (Owner, Admin)
 */
router.get('/my/listings', protect, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const filter = { ownerId: req.user._id };
    if (req.query.verificationStatus && ['pending', 'verified', 'rejected'].includes(req.query.verificationStatus)) {
      filter.verificationStatus = req.query.verificationStatus;
    }

    const properties = await Property.find(filter).sort({ createdAt: -1 });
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
 * @route   POST /api/properties/upload-images
 * @desc    Securely upload multiple property images (JPG, PNG, WEBP up to 5MB each)
 * @access  Private (Owner, Admin)
 */
router.post(
  '/upload-images',
  protect,
  authorize('owner', 'admin'),
  uploadPropertyImages.array('images', 8),
  (req, res) => {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one image file to upload.'
      });
    }

    const uploadedUrls = req.files.map((file) => `/uploads/properties/${file.filename}`);
    return res.status(201).json({
      success: true,
      message: `${uploadedUrls.length} image(s) uploaded securely.`,
      images: uploadedUrls
    });
  }
);

/**
 * @route   POST /api/properties/match
 * @desc    Smart House Matching Algorithm across Admin-verified properties
 * @access  Public
 */
router.post('/match', async (req, res, next) => {
  try {
    const properties = await Property.find({ verificationStatus: 'verified', isAvailable: { $ne: false } })
      .populate('ownerId', 'name phone email')
      .lean();

    const matched = matchProperties(properties, req.body || {});
    return res.status(200).json({
      success: true,
      count: matched.length,
      properties: matched
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   POST /api/properties/compare
 * @desc    Compare 2 to 4 verified properties by rent, location, facilities & total monthly cost
 * @access  Public
 */
router.post('/compare', async (req, res, next) => {
  try {
    const { propertyIds = [] } = req.body;
    if (!Array.isArray(propertyIds) || propertyIds.length < 2 || propertyIds.length > 4) {
      return res.status(400).json({
        success: false,
        message: 'Please select between 2 and 4 properties to compare.'
      });
    }

    const validIds = propertyIds.filter((id) => mongoose.isValidObjectId(id));
    if (validIds.length !== propertyIds.length) {
      return res.status(400).json({ success: false, message: 'One or more property IDs are invalid.' });
    }

    const properties = await Property.find({
      _id: { $in: validIds },
      verificationStatus: 'verified'
    })
      .populate('ownerId', 'name phone email')
      .lean();

    const comparison = properties.map((p) => ({
      ...p,
      costBreakdown: calculateTotalCost(p)
    }));

    return res.status(200).json({
      success: true,
      count: comparison.length,
      properties: comparison
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   POST /api/properties/calculate-cost
 * @desc    Total Cost Calculation utility for rent, utilities, service charges & gas
 * @access  Public
 */
router.post('/calculate-cost', (req, res) => {
  const breakdown = calculateTotalCost(req.body || {});
  return res.status(200).json({
    success: true,
    breakdown
  });
});

/**
 * @route   GET /api/properties/:id
 * @desc    Get single property details
 * @access  Public (for verified); Owner/Admin (for pending/rejected)
 */
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const property = await Property.findById(req.params.id).populate('ownerId', 'name phone email');
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    const ownerRefId = property.ownerId && property.ownerId._id ? property.ownerId._id : property.ownerId;
    const isOwner = req.user && property.ownerId && String(ownerRefId) === String(req.user._id);
    const isAdmin = req.user && req.user.role === 'admin';

    if (property.verificationStatus !== 'verified' && !isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'This property listing is not yet verified for public viewing.'
      });
    }

    return res.status(200).json({
      success: true,
      property
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   POST /api/properties
 * @desc    Create a new property listing (forced to pending verification for owners)
 * @access  Private (Owner, Admin)
 */
router.post('/', protect, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    const { errors, data } = validatePropertyPayload(req.body, false);
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0],
        errors
      });
    }

    const property = await Property.create({
      ...data,
      ownerId: req.user._id,
      verificationStatus: 'pending'
    });

    // Check against existing listings for potential duplicates
    const others = await Property.find(
      { _id: { $ne: property._id } },
      'ownerId title location address rent bedrooms bathrooms size propertyType images'
    ).lean();
    let duplicateWarning = null;
    for (const other of others) {
      const sim = computePairSimilarity(property.toObject(), other);
      if (sim.score >= 55) {
        duplicateWarning = {
          confidence: sim.score,
          matchedTitle: other.title,
          reasons: sim.reasons
        };
        property.duplicateFlag = {
          isFlagged: true,
          confidence: sim.score,
          reasons: sim.reasons,
          matchedPropertyId: other._id
        };
        await property.save();
        break;
      }
    }

    return res.status(201).json({
      success: true,
      message: duplicateWarning
        ? `Property submitted as pending, but flagged for possible duplicate (${duplicateWarning.confidence}% similarity with "${duplicateWarning.matchedTitle}").`
        : 'Property submitted successfully and is pending Admin verification.',
      property,
      duplicateWarning
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   PUT /api/properties/:id
 * @desc    Update a property (Owner of listing or Admin)
 * @access  Private (Owner, Admin)
 */
router.put('/:id', protect, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    const isOwner = String(property.ownerId) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only modify your own properties.'
      });
    }

    const { errors, data } = validatePropertyPayload(req.body, true);
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0],
        errors
      });
    }

    const previousImages = [...(property.images || [])];
    Object.assign(property, data);

    // Clean up local uploaded images that were removed during edit
    if (data.images) {
      const nextSet = new Set(data.images);
      previousImages.forEach((img) => {
        if (!nextSet.has(img)) safeDeleteUploadedFile(img);
      });
    }

    // Non-admin edits require re-verification
    if (req.user.role !== 'admin') {
      property.verificationStatus = 'pending';
      property.verificationNotes = '';
      property.verifiedBy = null;
      property.verifiedAt = null;
    }

    await property.save();

    return res.status(200).json({
      success: true,
      message: 'Property updated successfully.',
      property
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   PATCH /api/properties/:id/verify
 * @desc    Verify or reject a property listing
 * @access  Private (Admin only)
 */
router.patch('/:id/verify', protect, authorize('admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const { verificationStatus, verificationNotes = '' } = req.body;
    if (!['verified', 'rejected', 'pending'].includes(verificationStatus)) {
      return res.status(400).json({
        success: false,
        message: 'verificationStatus must be verified, rejected, or pending.'
      });
    }

    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    property.verificationStatus = verificationStatus;
    property.verificationNotes = String(verificationNotes).trim();
    property.verifiedBy = verificationStatus === 'pending' ? null : req.user._id;
    property.verifiedAt = verificationStatus === 'pending' ? null : new Date();

    await property.save();

    return res.status(200).json({
      success: true,
      message: `Property status updated to ${verificationStatus}.`,
      property
    });
  } catch (err) {
    next(err);
  }
});

/**
 * @route   DELETE /api/properties/:id
 * @desc    Delete a property listing
 * @access  Private (Owner of listing or Admin)
 */
router.delete('/:id', protect, authorize('owner', 'admin'), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    const isOwner = String(property.ownerId) === String(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only delete your own properties.'
      });
    }

    const imagesToCleanup = [...(property.images || [])];
    await property.deleteOne();
    imagesToCleanup.forEach((img) => safeDeleteUploadedFile(img));

    return res.status(200).json({
      success: true,
      message: 'Property deleted successfully.'
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
