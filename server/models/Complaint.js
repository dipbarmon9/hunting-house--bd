const mongoose = require('mongoose');
const { createModelProxy } = require('../services/jsonModelFactory');

const complaintSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      default: null
    },
    category: {
      type: String,
      enum: [
        'Fake Listing',
        'Duplicate Listing',
        'Broker Fraud',
        'Owner Dispute',
        'Tenant Dispute',
        'Technical Issue',
        'Other'
      ],
      default: 'Other'
    },
    subject: {
      type: String,
      required: [true, 'Complaint subject is required'],
      trim: true,
      minlength: [3, 'Subject must be at least 3 characters'],
      maxlength: [150, 'Subject cannot exceed 150 characters']
    },
    description: {
      type: String,
      required: [true, 'Complaint description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    status: {
      type: String,
      enum: {
        values: ['open', 'in_review', 'resolved', 'dismissed'],
        message: 'Status must be open, in_review, resolved, or dismissed'
      },
      default: 'open',
      index: true
    },
    adminResponse: {
      type: String,
      trim: true,
      maxlength: [2000, 'Admin response cannot exceed 2000 characters'],
      default: ''
    }
  },
  {
    timestamps: true
  }
);

const ComplaintModel = mongoose.model('Complaint', complaintSchema);
module.exports = createModelProxy('complaints', ComplaintModel);
