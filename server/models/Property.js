const mongoose = require('mongoose');
const { createModelProxy } = require('../services/jsonModelFactory');

const propertySchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Owner ID is required'],
      index: true
    },
    title: {
      type: String,
      required: [true, 'Property title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [150, 'Title cannot exceed 150 characters']
    },
    description: {
      type: String,
      required: [true, 'Property description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    location: {
      type: String,
      required: [true, 'Location/neighborhood is required'],
      trim: true,
      index: true
    },
    address: {
      type: String,
      required: [true, 'Full address is required'],
      trim: true,
      minlength: [5, 'Address must be at least 5 characters'],
      maxlength: [300, 'Address cannot exceed 300 characters']
    },
    rent: {
      type: Number,
      required: [true, 'Monthly rent is required'],
      min: [1000, 'Monthly rent must be at least ৳1,000'],
      max: [1000000, 'Monthly rent cannot exceed ৳1,000,000']
    },
    bedrooms: {
      type: Number,
      required: [true, 'Number of bedrooms is required'],
      min: [0, 'Bedrooms cannot be negative'],
      max: [20, 'Bedrooms cannot exceed 20']
    },
    bathrooms: {
      type: Number,
      required: [true, 'Number of bathrooms is required'],
      min: [1, 'Property must have at least 1 bathroom'],
      max: [20, 'Bathrooms cannot exceed 20']
    },
    size: {
      type: Number,
      required: [true, 'Property size (sq.ft) is required'],
      min: [80, 'Property size must be at least 80 sq.ft'],
      max: [50000, 'Property size cannot exceed 50,000 sq.ft']
    },
    facilities: {
      type: [String],
      default: []
    },
    images: {
      type: [String],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one property image URL or path is required'
      }
    },
    propertyType: {
      type: String,
      required: [true, 'Property type is required'],
      enum: {
        values: ['Family Apartment', 'Bachelor Mess', 'Studio Apartment', 'Luxury Duplex', 'Sublet'],
        message: 'Invalid property type'
      },
      index: true
    },
    verificationStatus: {
      type: String,
      enum: {
        values: ['pending', 'verified', 'rejected'],
        message: 'Verification status must be pending, verified, or rejected'
      },
      default: 'pending',
      index: true
    },
    // Optional transparent living cost & verification metadata
    serviceCharge: {
      type: Number,
      default: 0,
      min: [0, 'Service charge cannot be negative']
    },
    utilitiesEstimate: {
      type: Number,
      default: 0,
      min: [0, 'Utilities estimate cannot be negative']
    },
    gasType: {
      type: String,
      enum: ['Titas Pipeline', 'LPG Cylinder', 'LPG Central', 'Karnaphuli Gas', 'None'],
      default: 'Titas Pipeline'
    },
    advanceMonths: {
      type: Number,
      default: 2,
      min: 0,
      max: 12
    },
    floor: {
      type: String,
      trim: true,
      default: ''
    },
    verificationNotes: {
      type: String,
      trim: true,
      default: ''
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    isAvailable: {
      type: Boolean,
      default: true
    },
    duplicateFlag: {
      isFlagged: { type: Boolean, default: false },
      confidence: { type: Number, default: 0 },
      reasons: { type: [String], default: [] },
      matchedPropertyId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Property',
        default: null
      }
    }
  },
  {
    timestamps: true
  }
);

const PropertyModel = mongoose.model('Property', propertySchema);
module.exports = createModelProxy('properties', PropertyModel);
