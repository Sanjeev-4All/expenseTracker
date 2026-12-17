const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      unique: true,
      index: true,
    },
    plan: {
      type: String,
      enum: ['Free', 'Monthly Premium', 'Yearly Premium'],
      default: 'Free',
    },
    status: {
      type: String,
      enum: ['active', 'cancelled', 'expired'],
      default: 'active',
      index: true,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      default: null, // null means never expires (Free plan)
    },
    autoRenew: {
      type: Boolean,
      default: true,
    },
    lastPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
    },
    gatewaySubscriptionId: {
      type: String,
    },
    cancellationDate: {
      type: Date,
    },
    cancellationReason: {
      type: String,
    },
    features: {
      type: [String],
      default: [
        'Standard expense logging',
        'Up to 2 accounts',
        'Standard visual reports',
      ],
    },
  },
  {
    timestamps: true,
  }
);

// Method to verify if subscription is currently valid
subscriptionSchema.methods.isActive = function () {
  if (this.plan === 'Free') return true;
  if (this.status !== 'active') return false;
  if (!this.expiryDate) return true;
  return new Date(this.expiryDate) > new Date();
};

module.exports = mongoose.model('Subscription', subscriptionSchema);
