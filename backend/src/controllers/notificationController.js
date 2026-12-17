const NotificationPreference = require('../models/NotificationPreference');
const EmailLog = require('../models/EmailLog');
const User = require('../models/User');
const MonthlyReport = require('../models/MonthlyReport');
const mongoose = require('mongoose');
const {
  getUserPreferences,
  sendTestNotificationEmail,
} = require('../services/emailService');
const {
  generateUserMonthlyReport,
  generateUserExpenseReport,
} = require('../services/reportScheduler');

/**
 * @desc Get user notification preferences
 * @route GET /api/notifications/preferences
 * @access Private
 */
const getPreferences = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const preferences = await getUserPreferences(user._id, user.email);
    const preferenceData = preferences.toObject();
    if (!preferenceData.monthlyDeliveryDay) preferenceData.monthlyDeliveryDay = 1;
    if (!preferenceData.timeZone) preferenceData.timeZone = process.env.REPORT_TIMEZONE || 'UTC';
    const latestMonthlyReport = await MonthlyReport.findOne({ userId: user._id })
      .select('reportingPeriod periodLabel generationStatus deliveryStatus lastAttemptAt sentAt nextRetryAt lastError providerMessageId')
      .sort({ reportingPeriod: -1 })
      .lean();

    res.status(200).json({
      success: true,
      preferences: preferenceData,
      latestMonthlyReport,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: Boolean(user.emailVerified),
      },
    });
  } catch (error) {
    console.error('Error fetching preferences:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve notification preferences' });
  }
};

/**
 * @desc Update user notification preferences
 * @route PUT /api/notifications/preferences
 * @access Private
 */
const updatePreferences = async (req, res) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, message: 'A preferences object is required' });
    }

    const booleanFields = [
      'emailNotificationsEnabled',
      'expenseAlerts',
      'incomeAlerts',
      'paymentAlerts',
      'budgetAlerts',
      'largeExpenseAlerts',
      'monthlyReports',
    ];
    const allowedFields = new Set([
      ...booleanFields,
      'monthlyBudget',
      'largeExpenseThreshold',
      'monthlyDeliveryDay',
      'timeZone',
    ]);
    const unknownField = Object.keys(req.body).find((field) => !allowedFields.has(field));
    if (unknownField) {
      return res.status(400).json({ success: false, message: `Unsupported preference: ${unknownField}` });
    }
    for (const field of booleanFields) {
      if (req.body[field] !== undefined && typeof req.body[field] !== 'boolean') {
        return res.status(400).json({ success: false, message: `${field} must be a boolean` });
      }
    }
    if (req.body.monthlyBudget !== undefined) {
      const budget = Number(req.body.monthlyBudget);
      if (!Number.isFinite(budget) || budget <= 0 || budget > 1000000000) {
        return res.status(400).json({
          success: false,
          message: 'Monthly budget must be a number greater than 0 and no more than 1,000,000,000',
        });
      }
    }
    if (req.body.largeExpenseThreshold !== undefined) {
      const threshold = Number(req.body.largeExpenseThreshold);
      if (!Number.isFinite(threshold) || threshold < 1 || threshold > 1000000000) {
        return res.status(400).json({
          success: false,
          message: 'Large expense threshold must be between 1 and 1,000,000,000',
        });
      }
    }
    if (req.body.monthlyDeliveryDay !== undefined &&
        (!Number.isInteger(req.body.monthlyDeliveryDay) ||
          req.body.monthlyDeliveryDay < 1 || req.body.monthlyDeliveryDay > 31)) {
      return res.status(400).json({ success: false, message: 'Monthly delivery day must be between 1 and 31' });
    }
    if (req.body.timeZone !== undefined) {
      if (typeof req.body.timeZone !== 'string' || req.body.timeZone.length > 100) {
        return res.status(400).json({ success: false, message: 'A valid IANA time zone is required' });
      }
      try {
        new Intl.DateTimeFormat('en', { timeZone: req.body.timeZone });
      } catch {
        return res.status(400).json({ success: false, message: 'A valid IANA time zone is required' });
      }
    }

    const {
      emailNotificationsEnabled,
      expenseAlerts,
      incomeAlerts,
      paymentAlerts,
      budgetAlerts,
      largeExpenseAlerts,
      monthlyBudget,
      largeExpenseThreshold,
      monthlyReports,
      monthlyDeliveryDay,
      timeZone,
    } = req.body;

    let prefs = await NotificationPreference.findOne({ userId: req.user.id });

    if (!prefs) {
      prefs = new NotificationPreference({
        userId: req.user.id,
        email: req.user.email,
      });
    }

    if (emailNotificationsEnabled !== undefined) prefs.emailNotificationsEnabled = emailNotificationsEnabled;
    if (expenseAlerts !== undefined) prefs.expenseAlerts = expenseAlerts;
    if (incomeAlerts !== undefined) prefs.incomeAlerts = incomeAlerts;
    if (paymentAlerts !== undefined) prefs.paymentAlerts = paymentAlerts;
    if (budgetAlerts !== undefined) prefs.budgetAlerts = budgetAlerts;
    if (largeExpenseAlerts !== undefined) prefs.largeExpenseAlerts = largeExpenseAlerts;
    if (monthlyReports !== undefined) prefs.monthlyReports = monthlyReports;
    if (monthlyDeliveryDay !== undefined) prefs.monthlyDeliveryDay = monthlyDeliveryDay;
    if (timeZone !== undefined) prefs.timeZone = timeZone;

    if (monthlyBudget !== undefined) {
      const budgetNum = Number(monthlyBudget);
      prefs.monthlyBudget = budgetNum;
    }
    if (largeExpenseThreshold !== undefined) {
      prefs.largeExpenseThreshold = Number(largeExpenseThreshold);
    }
    if (!prefs.emailNotificationsEnabled || !prefs.monthlyReports) {
      prefs.monthlyReportsEnabledAt = null;
    } else if (!prefs.monthlyReportsEnabledAt) {
      prefs.monthlyReportsEnabledAt = new Date();
    }

    await prefs.save();

    res.status(200).json({
      success: true,
      message: 'Notification preferences saved successfully',
      preferences: prefs,
    });
  } catch (error) {
    console.error('Error updating preferences:', error);
    res.status(500).json({ success: false, message: 'Failed to update notification preferences' });
  }
};

/**
 * @desc Send test notification email
 * @route POST /api/notifications/test
 * @access Private
 */
const sendTestEmail = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (!user.emailVerified) {
      return res.status(403).json({ success: false, message: 'Verify your email address before sending a test message.' });
    }

    const result = await sendTestNotificationEmail({ user });
    if (!result?.success) {
      return res.status(502).json({
        success: false,
        message: result?.error || 'The email provider could not send the test email',
      });
    }

    res.status(200).json({
      success: true,
      message: `Test notification sent successfully to ${user.email}.`,
    });
  } catch (error) {
    console.error('Error sending test notification:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to send test notification' });
  }
};

const getFailedMonthlyReports = async (req, res) => {
  try {
    const reports = await MonthlyReport.find({ deliveryStatus: 'Failed' })
      .select('reportingPeriod periodLabel generationStatus deliveryStatus attemptCount nextRetryAt lastError lastAttemptAt sentAt provider providerMessageId')
      .sort({ lastAttemptAt: 1 })
      .limit(100)
      .populate('userId', 'name email emailVerified')
      .lean();
    return res.status(200).json({
      success: true,
      reports: reports.map(({ userId, ...report }) => ({
        ...report,
        user: userId
          ? { id: userId._id, name: userId.name, email: userId.email, emailVerified: userId.emailVerified }
          : null,
      })),
    });
  } catch (error) {
    console.error('[Admin] Failed monthly report lookup:', error.code || 'REPORT_LOOKUP_FAILED');
    return res.status(500).json({ success: false, message: 'Could not retrieve failed monthly reports' });
  }
};

const retryFailedMonthlyReport = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'A valid report ID is required' });
    }
    const report = await MonthlyReport.findById(req.params.id);
    if (!report || report.deliveryStatus !== 'Failed') {
      return res.status(404).json({ success: false, message: 'Failed monthly report was not found' });
    }
    const user = await User.findById(report.userId);
    if (!user || !user.emailVerified) {
      return res.status(409).json({ success: false, message: 'The report recipient is missing or not verified' });
    }
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(report.reportingPeriod);
    if (!match) {
      return res.status(409).json({ success: false, message: 'The report period is invalid and cannot be recovered' });
    }
    const targetDate = new Date(Date.UTC(Number(match[1]), Number(match[2]), 15, 12));
    const result = await generateUserMonthlyReport(user, targetDate, {
      reportingPeriod: report.reportingPeriod,
      forceRetry: true,
    });
    if (!result?.success) {
      return res.status(result?.skipped ? 409 : 502).json({
        success: false,
        message: result?.reason || result?.error || 'The report delivery failed again',
      });
    }
    return res.status(200).json({ success: true, message: 'Failed monthly report was retried successfully' });
  } catch (error) {
    console.error('[Admin] Failed monthly report recovery:', error.code || 'REPORT_RECOVERY_FAILED');
    return res.status(500).json({ success: false, message: 'Could not recover the failed monthly report' });
  }
};

/**
 * @desc Get user's email notification delivery history
 * @route GET /api/notifications/history
 * @access Private
 */
const getNotificationHistory = async (req, res) => {
  try {
    const { page = 1, limit = 20, type } = req.query;

    const pageNum = Number(page);
    const limitNum = Number(limit);
    if (!Number.isInteger(pageNum) || pageNum < 1 ||
        !Number.isInteger(limitNum) || limitNum < 1 || limitNum > 100) {
      return res.status(400).json({ success: false, message: 'Page and limit must be valid positive integers (limit max 100)' });
    }

    const validTypes = new Set([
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
    ]);
    if (type && type !== 'all' && !validTypes.has(type)) {
      return res.status(400).json({ success: false, message: 'Invalid notification type' });
    }

    const query = { userId: req.user.id };
    if (type && type !== 'all') {
      query.notificationType = type;
    }

    const skip = (pageNum - 1) * limitNum;

    const [logs, total] = await Promise.all([
      EmailLog.find(query)
        .select('notificationType subject status providerMessageId sentAt')
        .sort({ sentAt: -1 })
        .skip(skip)
        .limit(limitNum),
      EmailLog.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      count: logs.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum) || 1,
      logs,
    });
  } catch (error) {
    console.error('Error fetching notification history:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve notification history' });
  }
};

/**
 * @desc Manually trigger monthly report for current user
 * @route POST /api/notifications/send-monthly-report
 * @access Private
 */
const triggerMonthlyReport = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (!user.emailVerified) {
      return res.status(403).json({
        success: false,
        message: 'Verify your email address before requesting a financial report.',
      });
    }

    const result = await generateUserMonthlyReport(user);
    if (result?.success === false || result?.skipped) {
      return res.status(result?.skipped ? 409 : 502).json({
        success: false,
        message: result?.reason || result?.error || 'The monthly report could not be sent. Check notification preferences and email provider configuration.',
      });
    }

    res.status(200).json({
      success: true,
      message: result?.skipped
        ? 'Monthly report was not sent because it is disabled or has already been delivered.'
        : 'Monthly report generated and sent.',
    });
  } catch (error) {
    console.error('Error triggering monthly report:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to generate monthly report' });
  }
};

const sendExpenseReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.body || {};
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const parseDate = (value) => {
      if (typeof value !== 'string' || !datePattern.test(value)) return null;
      const parsed = new Date(`${value}T00:00:00.000Z`);
      return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value ? null : parsed;
    };
    const start = parseDate(startDate);
    const end = parseDate(endDate);
    if (!start || !end || end < start) {
      return res.status(400).json({ success: false, message: 'Select a valid start and end date range' });
    }
    if ((end - start) / 86_400_000 > 366) {
      return res.status(400).json({ success: false, message: 'The report date range cannot exceed 367 days' });
    }

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (!user.emailVerified) {
      return res.status(403).json({
        success: false,
        message: 'Verify your email address before requesting a financial report.',
      });
    }

    const result = await generateUserExpenseReport({ user, startDate, endDate });
    if (!result?.success) {
      return res.status(result?.skipped ? 409 : 502).json({
        success: false,
        message: result?.reason || result?.error ||
          'Could not send the report. Enable email notifications and check email provider configuration.',
      });
    }
    return res.status(200).json({ success: true, message: 'Your expense report has been sent to your verified email address.' });
  } catch (error) {
    console.error('Error sending expense report:', error.code || 'EXPENSE_REPORT_FAILED');
    return res.status(500).json({ success: false, message: 'Failed to prepare or send the expense report' });
  }
};

module.exports = {
  getPreferences,
  updatePreferences,
  sendTestEmail,
  getNotificationHistory,
  triggerMonthlyReport,
  sendExpenseReport,
  getFailedMonthlyReports,
  retryFailedMonthlyReport,
};
