const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { createModelProxy } = require('../services/jsonModelFactory');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address']
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      match: [
        /^(\+?8800?|0)?1[3-9]\d{7,8}$/,
        'Please provide a valid Bangladeshi phone number (e.g., +8801712345678 or 01712345678)'
      ]
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false
    },
    role: {
      type: String,
      enum: {
        values: ['tenant', 'owner', 'admin'],
        message: 'Role must be tenant, owner, or admin'
      },
      default: 'tenant'
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      minlength: [5, 'Address must be at least 5 characters'],
      maxlength: [250, 'Address cannot exceed 250 characters']
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'suspended', 'pending'],
        message: 'Status must be active, suspended, or pending'
      },
      default: 'active'
    },
    savedProperties: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Property'
      }
    ]
  },
  {
    timestamps: true
  }
);

// Hash password using bcryptjs before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare candidate password with stored bcrypt hash
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Return safe public user object without password
userSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    name: this.name,
    fullName: this.name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    address: this.address,
    status: this.status,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
};

const UserModel = mongoose.model('User', userSchema);
module.exports = createModelProxy('users', UserModel);
