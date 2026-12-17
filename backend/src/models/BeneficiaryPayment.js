const mongoose = require('mongoose');

const beneficiaryPaymentSchema = new mongoose.Schema({
  beneficiary: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Beneficiary',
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
  amount: {
    type: Number,
    required: [true, 'Payment amount is required'],
    min: [0.01, 'Payment amount must be greater than zero'],
  },
  paymentDate: {
    type: Date,
    default: Date.now,
  },
  paymentMethod: {
    type: String,
    enum: ['UPI', 'Bank Transfer', 'Net Banking', 'Debit Card', 'Credit Card', 'Cash', 'Other'],
    default: 'UPI',
  },
  description: {
    type: String,
    trim: true,
  },
  referenceNumber: {
    type: String,
    trim: true,
    index: true,
  },
  category: {
    type: String,
    trim: true,
    default: 'Beneficiary Transfer',
  },
  status: {
    type: String,
    enum: ['Pending', 'Completed', 'Failed', 'Cancelled'],
    default: 'Completed',
    index: true,
  },
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

module.exports = mongoose.model('BeneficiaryPayment', beneficiaryPaymentSchema);
