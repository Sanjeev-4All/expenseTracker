const mongoose = require('mongoose');

const beneficiarySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: [true, 'Beneficiary name is required'],
    trim: true,
  },
  accountType: {
    type: String,
    enum: [
      'Family',
      'Friend',
      'Vendor',
      'Business',
      'Bank Account',
      'Utility',
      'Rent',
      'Education',
      'Other'
    ],
    required: [true, 'Account/Beneficiary type is required'],
  },
  bankName: {
    type: String,
    trim: true,
  },
  accountHolderName: {
    type: String,
    trim: true,
  },
  accountNumber: {
    type: String,
    trim: true,
    select: false, // Protected from ordinary queries for security
  },
  accountLast4: {
    type: String,
    trim: true,
  },
  ifscCode: {
    type: String,
    trim: true,
    uppercase: true,
  },
  upiId: {
    type: String,
    trim: true,
    lowercase: true,
  },
  phoneNumber: {
    type: String,
    trim: true,
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
  },
  nickname: {
    type: String,
    trim: true,
  },
  category: {
    type: String,
    trim: true,
    default: 'General',
  },
  status: {
    type: String,
    enum: ['Active', 'Inactive', 'Blocked'],
    default: 'Active',
  },
  notes: {
    type: String,
    trim: true,
  }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for masked account display
beneficiarySchema.virtual('maskedAccountNumber').get(function() {
  if (this.accountLast4) {
    return `****${this.accountLast4}`;
  }
  return null;
});

module.exports = mongoose.model('Beneficiary', beneficiarySchema);
