const mongoose = require('mongoose');

const monthlyReportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    reportingPeriod: {
      type: String, // format: 'YYYY-MM', e.g., '2026-09'
      required: [true, 'Reporting period is required'],
      trim: true,
    },
    periodLabel: {
      type: String, // e.g., 'September 2026'
      trim: true,
    },
    startDate: {
      type: String, // 'YYYY-MM-DD'
    },
    endDate: {
      type: String, // 'YYYY-MM-DD'
    },
    generationStatus: {
      type: String,
      enum: ['Pending', 'Generating', 'Generated', 'Failed'],
      default: 'Pending',
      index: true,
    },
    deliveryStatus: {
      type: String,
      enum: ['Pending', 'Sending', 'Sent', 'Failed', 'Skipped'],
      default: 'Pending',
      index: true,
    },
    summaryData: {
      totalIncome: { type: Number, default: 0 },
      totalExpenses: { type: Number, default: 0 },
      remainingBalance: { type: Number, default: 0 },
      savings: { type: Number, default: 0 },
      savingsRate: { type: Number, default: 0 },
      previousMonthExpenses: { type: Number, default: 0 },
      expenseChange: { type: Number, default: 0 },
      expenseChangePercent: { type: Number, default: null },
      budgetLimit: { type: Number, default: 0 },
      budgetUtilization: { type: Number, default: null },
      budgetStatus: { type: String, default: 'Not set' },
      topCategories: { type: Array, default: [] },
      categories: { type: Array, default: [] },
      transactionCount: { type: Number, default: 0 },
      avgDailySpend: { type: Number, default: 0 },
      highestExpense: {
        category: String,
        amount: Number,
        description: String,
      },
    },
    provider: {
      type: String,
      default: 'SendGrid',
    },
    providerMessageId: {
      type: String,
      sparse: true,
    },
    recipientEmail: {
      type: String,
      lowercase: true,
      trim: true,
    },
    attemptCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    nextRetryAt: {
      type: Date,
      default: null,
      index: true,
    },
    lastError: {
      type: String,
      default: null,
    },
    lastAttemptAt: {
      type: Date,
      default: null,
    },
    leaseExpiresAt: {
      type: Date,
      default: null,
      index: true,
    },
    leaseToken: {
      type: String,
      default: null,
      select: false,
    },
    sentAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Database-level unique constraint to guarantee no duplicate monthly report per user and period
monthlyReportSchema.index({ userId: 1, reportingPeriod: 1 }, { unique: true });
monthlyReportSchema.index({ deliveryStatus: 1, nextRetryAt: 1 });
monthlyReportSchema.index({ createdAt: -1 });

module.exports = mongoose.model('MonthlyReport', monthlyReportSchema);
