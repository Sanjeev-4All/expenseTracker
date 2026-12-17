const mongoose = require('mongoose');

const repaymentSchema = new mongoose.Schema({
  loan: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Loan',
    required: true,
    index: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  account: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account',
    required: false,
  },
  paymentDate: {
    type: Date,
    default: Date.now,
    required: true,
  },
  paymentAmount: {
    type: Number,
    required: [true, 'Payment amount is required'],
    min: [0.01, 'Payment amount must be greater than zero'],
  },
  principalPaid: {
    type: Number,
    required: true,
    default: 0,
  },
  interestPaid: {
    type: Number,
    required: true,
    default: 0,
  },
  paymentMethod: {
    type: String,
    enum: ['Bank Transfer', 'UPI', 'Auto Debit', 'Debit Card', 'Credit Card', 'Cash', 'Net Banking', 'Cheque', 'Other'],
    default: 'Bank Transfer',
  },
  transactionReference: {
    type: String,
    trim: true,
  },
  notes: {
    type: String,
    trim: true,
  },
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

module.exports = mongoose.model('Repayment', repaymentSchema);
