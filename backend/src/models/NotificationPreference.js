const mongoose = require('mongoose');

const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      unique: true,
      index: true,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    // Master switch for all notifications
    emailNotificationsEnabled: {
      type: Boolean,
      default: false,
    },
    // Individual notification toggles
    expenseAlerts: {
      type: Boolean,
      default: true,
    },
    incomeAlerts: {
      type: Boolean,
      default: true,
    },
    paymentAlerts: {
      type: Boolean,
      default: true,
    },
    budgetAlerts: {
      type: Boolean,
      default: true,
    },
    monthlyBudget: {
      type: Number,
      default: 25000, // Monthly budget limit in INR
      min: [0, 'Budget must be non-negative'],
    },
    // Prevents duplicate budget alerts in the same month (stores YYYY-MM)
    budgetAlert80SentMonth: {
      type: String,
      default: '',
    },
    budgetAlert100SentMonth: {
      type: String,
      default: '',
    },
    // Large expense alert toggle and threshold
    largeExpenseAlerts: {
      type: Boolean,
      default: true,
    },
    largeExpenseThreshold: {
      type: Number,
      default: 10000,
      min: [1, 'Threshold must be positive'],
    },
    // Monthly summary email
    monthlyReports: {
      type: Boolean,
      default: true,
    },
    monthlyDeliveryDay: {
      type: Number,
      min: 1,
      max: 31,
      default: 1,
    },
    monthlyReportsEnabledAt: {
      type: Date,
      default: null,
    },
    timeZone: {
      type: String,
      trim: true,
      default: () => process.env.REPORT_TIMEZONE || 'UTC',
    },
    lastMonthlyReportSentMonth: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('NotificationPreference', notificationPreferenceSchema);
