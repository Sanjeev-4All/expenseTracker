const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  clientId: {
    type: String,
    trim: true,
    maxlength: 120,
  },
  account: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account',
    required: false, // May be optional for external/legacy records, but encouraged
    index: true,
  },
  toAccount: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account',
    required: false, // Populated for account-to-account transfers
  },
  beneficiary: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Beneficiary',
    required: false,
    index: true,
  },
  loan: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Loan',
    required: false,
    index: true,
  },
  payment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment',
    required: false,
    index: true,
  },
  wallet: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Wallet',
    required: false,
    index: true,
  },
  type: {
    type: String,
    enum: [
      'Income',
      'Expense',
      'Transfer',
      'Loan Payment',
      'Beneficiary Payment',
      'Refund',
      'Adjustment',
      'Wallet Top-up',
      'Wallet Debit',
      'Wallet Refund'
    ],
    required: true,
    index: true,
  },
  category: {
    type: String,
    required: true,
    trim: true,
  },
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0.01, 'Amount must be greater than zero'],
  },
  date: {
    type: Date,
    default: Date.now,
    index: true,
  },
  paymentMethod: {
    type: String,
    enum: ['Bank Transfer', 'UPI', 'Cash', 'Credit Card', 'Debit Card', 'Net Banking', 'Cheque', 'Other'],
    default: 'Bank Transfer',
  },
  description: {
    type: String,
    trim: true,
  },
  reference: {
    type: String,
    trim: true,
    index: true,
  },
  status: {
    type: String,
    enum: ['Completed', 'Pending', 'Failed', 'Cancelled'],
    default: 'Completed',
    index: true,
  },
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

transactionSchema.index(
  { user: 1, clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } }
);

module.exports = mongoose.model('Transaction', transactionSchema);
