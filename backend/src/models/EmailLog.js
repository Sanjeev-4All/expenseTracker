const mongoose = require('mongoose');

const emailLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    notificationType: {
      type: String,
      enum: [
        'welcome',
        'email_verification',
        'expense_confirmation',
        'income_confirmation',
        'payment_confirmation',
        'budget_warning_80',
        'budget_warning_100',
        'large_expense_alert',
        'monthly_report',
        'expense_report',
        'password_reset',
        'test_notification',
      ],
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['Processing', 'Sent', 'Failed', 'Simulated'],
      default: 'Sent',
      index: true,
    },
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
    },
    provider: {
      type: String,
      enum: ['SendGrid', 'SMTP'],
    },
    providerMessageId: {
      type: String,
      sparse: true,
    },
    providerResponse: {
      type: String,
      maxlength: 500,
    },
    providerResponseCode: {
      type: Number,
    },
    attemptCount: {
      type: Number,
      default: 1,
      min: 0,
    },
    nextRetryAt: {
      type: Date,
      default: null,
      index: true,
    },
    errorDetails: {
      type: String,
    },
    // Keep metadata limited to non-financial identifiers and reporting periods.
    metadata: {
      type: mongoose.Schema.Types.Mixed,
    },
    sentAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Composite indexes for performance
emailLogSchema.index({ userId: 1, sentAt: -1 });
emailLogSchema.index({ notificationType: 1, sentAt: -1 });
emailLogSchema.index({ status: 1, nextRetryAt: 1, sentAt: 1 });

module.exports = mongoose.model('EmailLog', emailLogSchema);
