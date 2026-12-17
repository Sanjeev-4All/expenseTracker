const mongoose = require('mongoose');

const walletSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required for a wallet'],
      unique: true, // Exactly one wallet per user
      index: true,
    },
    // Balance stored in standard currency units (e.g. INR Rupees)
    balance: {
      type: Number,
      required: true,
      default: 0,
      min: [0, 'Wallet balance cannot be negative'],
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['Active', 'Suspended', 'Locked', 'Closed'],
      default: 'Active',
      index: true,
    },
    totalDeposited: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalSpent: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRefunded: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastTopupAt: {
      type: Date,
    },
    lastTransactionAt: {
      type: Date,
      default: Date.now,
    },
    isLocked: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual helper for balance in paise (integer units)
walletSchema.virtual('balanceInPaise').get(function () {
  return Math.round((this.balance || 0) * 100);
});

module.exports = mongoose.model('Wallet', walletSchema);
