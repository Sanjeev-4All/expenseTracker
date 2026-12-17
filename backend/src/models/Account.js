const mongoose = require('mongoose');

const accountSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: [true, 'Account name is required'],
    trim: true,
  },
  type: {
    type: String,
    enum: [
      'Cash Account',
      'Bank Account',
      'Savings Account',
      'Credit Card',
      'Loan Account',
      'Investment Account'
    ],
    required: [true, 'Account type is required'],
  },
  openingBalance: {
    type: Number,
    required: [true, 'Opening balance is required'],
    default: 0,
  },
  currentBalance: {
    type: Number,
    required: [true, 'Current balance is required'],
    default: 0,
  },
  currency: {
    type: String,
    default: '₹',
    trim: true,
  },
  status: {
    type: String,
    enum: ['Active', 'Inactive', 'Closed'],
    default: 'Active',
  },
  accountNumberMasked: {
    type: String,
    trim: true,
  },
  institutionName: {
    type: String,
    trim: true,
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

module.exports = mongoose.model('Account', accountSchema);
