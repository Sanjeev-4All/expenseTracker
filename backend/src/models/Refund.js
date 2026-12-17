const mongoose = require('mongoose');

const refundSchema = new mongoose.Schema(
  {
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      required: [true, 'Payment reference is required'],
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    walletId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Wallet',
      index: true,
    },
    gatewayRefundId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    gatewayPaymentId: {
      type: String,
      index: true,
    },
    gatewayOrderId: {
      type: String,
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Refund amount is required'],
      min: [1, 'Refund amount must be at least 1 currency unit'],
    },
    amountInPaise: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
    },
    reason: {
      type: String,
      trim: true,
      default: 'Customer requested refund',
    },
    status: {
      type: String,
      enum: ['Pending', 'Processed', 'Failed'],
      default: 'Processed',
      index: true,
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    gatewayResponse: {
      type: Object,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
refundSchema.index({ userId: 1, createdAt: -1 });
refundSchema.index({ paymentId: 1 });

module.exports = mongoose.model('Refund', refundSchema);
