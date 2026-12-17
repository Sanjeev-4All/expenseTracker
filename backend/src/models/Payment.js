const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    userEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    userName: {
      type: String,
      trim: true,
    },
    walletId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Wallet',
      index: true,
    },
    paymentType: {
      type: String,
      enum: ['wallet_topup', 'subscription', 'other'],
      default: 'wallet_topup',
      index: true,
    },
    gateway: {
      type: String,
      enum: ['razorpay', 'stripe', 'sandbox'],
      default: 'razorpay',
    },
    gatewayOrderId: {
      type: String,
      required: [true, 'Gateway order ID is required'],
      unique: true,
      index: true,
    },
    gatewayPaymentId: {
      type: String,
      sparse: true,
      index: true,
    },
    gatewaySignature: {
      type: String,
    },
    plan: {
      type: String,
      default: 'Wallet Top-up',
    },
    amount: {
      type: Number,
      required: [true, 'Amount in standard currency units is required'],
      min: [1, 'Amount must be at least 1'],
    },
    amountInPaise: {
      type: Number,
      required: [true, 'Amount in integer currency units (paise) is required'],
      min: [100, 'Amount in paise must be at least 100'],
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
    },
    status: {
      type: String,
      enum: ['Pending', 'Successful', 'Failed', 'Refunded', 'Cancelled'],
      default: 'Pending',
      index: true,
    },
    paidAt: {
      type: Date,
    },
    paymentMethod: {
      type: String,
      default: 'card', // 'card', 'upi', 'netbanking', 'wallet'
    },
    receiptNumber: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    errorMessage: {
      type: String,
    },
    idempotencyKey: {
      type: String,
      sparse: true,
      unique: true,
    },
    refundDetails: {
      refundId: { type: String },
      refundAmount: { type: Number },
      refundAmountInPaise: { type: Number },
      reason: { type: String },
      refundedAt: { type: Date },
      refundedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    webhookEvents: [
      {
        event: { type: String },
        receivedAt: { type: Date, default: Date.now },
        payloadSummary: { type: Object },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Composite indexes for fast query performance
paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ paymentType: 1, createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
