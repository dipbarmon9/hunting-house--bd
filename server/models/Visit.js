const mongoose = require('mongoose');
const { createModelProxy } = require('../services/jsonModelFactory');

const visitSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Tenant ID is required'],
      index: true
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner ID is required'],
      index: true
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: [true, 'Property ID is required'],
      index: true
    },
    visitDate: {
      type: String,
      required: [true, 'Visit date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Visit date must be in YYYY-MM-DD format']
    },
    visitTime: {
      type: String,
      required: [true, 'Visit time slot is required'],
      trim: true,
      enum: {
        values: [
          'Morning (10:00 AM - 12:00 PM)',
          'Afternoon (02:00 PM - 04:00 PM)',
          'Late Afternoon (04:30 PM - 06:30 PM)',
          'Evening (07:00 PM - 08:30 PM)'
        ],
        message: 'Invalid visit time slot'
      }
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'confirmed', 'rescheduled', 'completed', 'cancelled', 'rejected'],
        message: 'Invalid visit status'
      },
      default: 'pending',
      index: true
    },
    visitType: {
      type: String,
      enum: ['Physical Visit', 'Video Walkthrough'],
      default: 'Physical Visit'
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: ''
    }
  },
  {
    timestamps: true
  }
);

// Prevent double-booking active visits on the same property, date, and time slot
visitSchema.index(
  { propertyId: 1, visitDate: 1, visitTime: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'confirmed'] } }
  }
);

const VisitModel = mongoose.model('Visit', visitSchema);
module.exports = createModelProxy('visits', VisitModel);
