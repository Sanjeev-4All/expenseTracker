const EmailLog = require('../models/EmailLog');
const NotificationPreference = require('../models/NotificationPreference');
const templates = require('./emailTemplates');

const nodemailer = require('nodemailer');
let sgMailClient = null;
try {
  sgMailClient = require('@sendgrid/mail');
} catch (e) {
  sgMailClient = null;
}

let customSendGridClient = null;

const setSendGridClient = (client) => {
  customSendGridClient = client;
};

const getSendGridClient = () => {
  if (customSendGridClient) return customSendGridClient;
  const apiKey = process.env.SENDGRID_API_KEY;
  if (apiKey && !/your_|placeholder|SG\.your/i.test(apiKey) && sgMailClient) {
    sgMailClient.setApiKey(apiKey);
    sgMailClient.setTimeout(10_000);
    return sgMailClient;
  }
  return null;
};

const retryDelays = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000];
const temporaryNetworkErrors = new Set([
  'ECONNECTION',
  'ECONNRESET',
  'ETIMEDOUT',
  'EHOSTUNREACH',
  'EAI_AGAIN',
  'ESOCKET',
]);
const uncertainNetworkErrors = new Set(['ECONNRESET', 'ETIMEDOUT', 'ESOCKET']);

const calculateBackoffWithJitter = (attemptCount, baseDelayMs = 60_000, maxDelayMs = 3600_000) => {
  const boundedAttempt = Math.min(Math.max(1, attemptCount), 10);
  const exponential = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, boundedAttempt - 1));
  const jitter = Math.floor(Math.random() * (exponential * 0.25));
  return exponential + jitter;
};

const isTemporaryProviderError = (error) => {
  const httpStatus = Number(error.response?.statusCode || error.statusCode);
  if (Number.isFinite(httpStatus) && httpStatus > 0) {
    return httpStatus === 429 || (httpStatus >= 500 && httpStatus < 600);
  }
  const smtpStatus = Number(error.responseCode);
  if (Number.isFinite(smtpStatus) && smtpStatus > 0) {
    return smtpStatus >= 400 && smtpStatus < 500;
  }
  return temporaryNetworkErrors.has(error.code);
};

const getProviderResponseFields = (response, responseCode) => {
  const fields = {};
  if (typeof response === 'string') {
    fields.providerResponse = response.slice(0, 500);
  } else if (response && typeof response === 'object') {
    try {
      fields.providerResponse = JSON.stringify(response).slice(0, 500);
    } catch {
      fields.providerResponse = String(response).slice(0, 500);
    }
  }
  if (responseCode !== undefined && responseCode !== null && Number.isFinite(Number(responseCode))) {
    fields.providerResponseCode = Number(responseCode);
  }
  return fields;
};

/**
 * Create a Nodemailer transport from server-only environment configuration.
 * Used for SMTP fallback or testing environments.
 */
const getTransporter = () => {
  // 1. Resend API support
  if (process.env.RESEND_API_KEY && !/your_|placeholder|re_xxx/i.test(process.env.RESEND_API_KEY)) {
    return nodemailer.createTransport({
      host: 'smtp.resend.com',
      port: 465,
      secure: true,
      auth: {
        user: 'resend',
        pass: process.env.RESEND_API_KEY,
      },
    });
  }

  // 2. Generic SMTP configuration
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  if (!host || !user || !pass ||
      [host, user, pass].some((value) => /your_|example\.com|placeholder/i.test(value))) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    tls: { rejectUnauthorized: true },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000,
  });
};

/**
 * Resolve sender details (name, email address, and formatted header)
 */
const getSenderDetails = () => {
  let address = process.env.EMAIL_FROM_ADDRESS || 'notifications@expensetrack.com';
  let name = process.env.EMAIL_FROM_NAME || 'ExpenseTrack Alerts';

  if (process.env.EMAIL_FROM && !/your-verified-domain|example\.com/i.test(process.env.EMAIL_FROM)) {
    const fromStr = process.env.EMAIL_FROM.trim();
    const match = fromStr.match(/^(?:"?([^"]*)"?\s)?<?([^>]+)>?$/);
    if (match) {
      if (match[1]) name = match[1].trim();
      if (match[2]) address = match[2].trim();
    }
  }

  return {
    name,
    address,
    full: `"${name}" <${address}>`,
  };
};

const getSenderEmail = () => getSenderDetails().full;

/**
 * Dispatch real email using SendGrid (official SDK) or SMTP fallback,
 * recording delivery state without storing raw sensitive message bodies.
 */
const sendEmail = async ({
  userId,
  to,
  subject,
  html,
  text,
  replyTo = process.env.EMAIL_REPLY_TO,
  notificationType,
  metadata = {},
  idempotencyKey,
  allowManualRetry = false,
}) => {
  const sender = getSenderDetails();
  const from = sender.full;

  if (typeof to !== 'string' || to.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    throw new Error('A valid recipient email address is required');
  }

  const sgClient = getSendGridClient();
  const transporter = getTransporter();

  const logData = {
    userId,
    recipientEmail: to,
    subject,
    notificationType,
    metadata,
  };
  let reservation;

  if (idempotencyKey) {
    const staleProcessingBefore = new Date(Date.now() - 10 * 60 * 1000);
    try {
      reservation = await EmailLog.create({
        ...logData,
        idempotencyKey,
        status: 'Processing',
        attemptCount: 1,
      });
    } catch (error) {
      if (error.code !== 11000) throw error;

      const existing = await EmailLog.findOne({ idempotencyKey });
      if (!existing) throw error;
      if (existing.status === 'Sent' || existing.status === 'Simulated' ||
          (existing.status === 'Processing' && existing.sentAt > staleProcessingBefore)) {
        return { skipped: true, reason: 'Notification already sent or currently being delivered' };
      }
      if (
        !allowManualRetry &&
        (uncertainNetworkErrors.has(existing.errorDetails) ||
          (existing.status === 'Processing' && existing.sentAt <= staleProcessingBefore) ||
          (existing.status === 'Failed' && !existing.nextRetryAt))
      ) {
        return {
          success: false,
          error: existing.errorDetails === 'DELIVERY_OUTCOME_UNCERTAIN'
            ? 'DELIVERY_OUTCOME_UNCERTAIN'
            : 'AUTOMATIC_RETRY_UNAVAILABLE',
          retryAt: null,
        };
      }
      if (existing.attemptCount >= 5 && !allowManualRetry) {
        return { skipped: true, reason: 'Notification retry limit was reached' };
      }
      if (existing.status === 'Failed' && existing.nextRetryAt > new Date() && !allowManualRetry) {
        return { skipped: true, reason: 'Notification retry is scheduled' };
      }

      reservation = await EmailLog.findOneAndUpdate(
        {
          _id: existing._id,
          $or: allowManualRetry
            ? [
                { status: 'Failed' },
                { status: 'Processing', sentAt: { $lte: staleProcessingBefore } },
              ]
            : [{ status: 'Failed', nextRetryAt: { $lte: new Date() } }],
        },
        {
          $set: {
            ...logData,
            status: 'Processing',
            sentAt: new Date(),
          },
          $inc: { attemptCount: 1 },
          $unset: {
            errorDetails: 1,
            providerMessageId: 1,
            providerResponse: 1,
            providerResponseCode: 1,
            nextRetryAt: 1,
          },
        },
        { new: true }
      );

      if (!reservation) {
        return { skipped: true, reason: 'Notification is already being delivered' };
      }
    }
  }

  const saveResult = async (fields) => {
    if (reservation) {
      const clearFailureState = fields.status === 'Sent' || fields.status === 'Simulated';
      await EmailLog.updateOne(
        { _id: reservation._id },
        {
          $set: fields,
          ...(clearFailureState ? { $unset: { errorDetails: 1, nextRetryAt: 1 } } : {}),
        }
      );
      return;
    }
    await EmailLog.create({ ...logData, attemptCount: 1, ...fields });
  };

  if (!sgClient && !transporter) {
    await saveResult({
      status: 'Failed',
      errorDetails: 'EMAIL_PROVIDER_NOT_CONFIGURED',
      nextRetryAt: null,
    });
    return {
      success: false,
      error: 'Email delivery provider is not configured',
      isSimulated: false,
      retryAt: null,
    };
  }

  let info;
  try {
    if (sgClient) {
      const msg = {
        to,
        from: {
          email: sender.address,
          name: sender.name,
        },
        subject,
        html,
        ...(text ? { text } : {}),
        ...(replyTo ? { replyTo } : {}),
      };
      const [sgResponse] = await sgClient.send(msg);
      info = {
        messageId: sgResponse?.headers?.['x-message-id'],
        response: `HTTP ${sgResponse?.statusCode || 202} Accepted`,
        responseCode: sgResponse?.statusCode || 202,
        provider: 'SendGrid',
      };
    } else {
      info = await transporter.sendMail({
        from,
        to,
        subject,
        html,
        ...(text ? { text } : {}),
        ...(replyTo ? { replyTo } : {}),
      });
      info.provider = 'SMTP';
    }
  } catch (error) {
    const rawCode = error.code || error.response?.statusCode || error.statusCode || '';
    const outcomeUncertain = uncertainNetworkErrors.has(error.code);
    const safeErrorCode = outcomeUncertain
      ? 'DELIVERY_OUTCOME_UNCERTAIN'
      : error.response?.statusCode === 429
      ? 'SENDGRID_RATE_LIMIT'
      : /^[A-Z0-9_]{1,40}$/i.test(String(rawCode))
        ? String(rawCode)
        : 'EMAIL_DELIVERY_FAILED';

    console.error(`[Email Failed] [${notificationType}] Code: ${safeErrorCode}`);
    const attemptCount = reservation?.attemptCount || 1;
    const retryable = !outcomeUncertain && isTemporaryProviderError(error);
    const delay = calculateBackoffWithJitter(attemptCount);
    const retryAt = idempotencyKey && retryable && attemptCount < 5
      ? new Date(Date.now() + delay)
      : null;

    await saveResult({
      status: 'Failed',
      errorDetails: safeErrorCode,
      nextRetryAt: retryAt,
      ...getProviderResponseFields(
        error.response?.body?.errors ? JSON.stringify(error.response.body.errors) : error.response,
        error.response?.statusCode || error.responseCode
      ),
    });
    return {
      success: false,
      error: safeErrorCode,
      isSimulated: false,
      retryAt,
      ...(outcomeUncertain ? { uncertain: true } : {}),
    };
  }

  await saveResult({
    status: 'Sent',
    provider: info.provider,
    providerMessageId: info.messageId,
    ...getProviderResponseFields(info.response, info.responseCode),
  });
  console.info(`[Email Sent] [${notificationType}] Message-ID: ${info.messageId || 'unavailable'}`);
  return { success: true, messageId: info.messageId, isSimulated: false, provider: info.provider };
};

/**
 * Helper to fetch or initialize notification preferences for a user
 */
const getUserPreferences = async (userId, email) => {
  let prefs = await NotificationPreference.findOne({ userId });
  if (!prefs) {
    prefs = await NotificationPreference.create({
      userId,
      email,
      emailNotificationsEnabled: false,
      expenseAlerts: true,
      incomeAlerts: true,
      paymentAlerts: true,
      budgetAlerts: true,
      monthlyReports: true,
    });
  }
  return prefs;
};

/**
 * 1. Send Welcome Email
 */
const sendWelcomeEmail = async ({ user }) => {
  if (!user || !user.email) return;

  const html = templates.welcomeTemplate({
    name: user.name,
    email: user.email,
  });

  return await sendEmail({
    userId: user._id,
    to: user.email,
    subject: 'Welcome to ExpenseTrack',
    html,
    notificationType: 'welcome',
    idempotencyKey: `welcome:${user._id}`,
  });
};

/**
 * 2. Send Expense Confirmation Email
 */
const sendExpenseEmail = async ({ user, transaction, monthlyTotal, idempotencyKey }) => {
  if (!user || !user.email) return;
  if (!user.emailVerified) return { skipped: true, reason: 'Recipient email is not verified' };

  const prefs = await getUserPreferences(user._id, user.email);
  if (!prefs.emailNotificationsEnabled || !prefs.expenseAlerts) {
    return { skipped: true, reason: 'User disabled expense alerts' };
  }

  const html = templates.expenseConfirmationTemplate({
    name: user.name,
    amount: transaction.amount,
    category: transaction.category,
    date: transaction.date,
    paymentMethod: transaction.paymentMethod,
    description: transaction.description,
    monthlyTotal,
    timeZone: prefs.timeZone,
  });

  return await sendEmail({
    userId: user._id,
    to: user.email,
    subject: 'Expense recorded',
    html,
    notificationType: 'expense_confirmation',
    metadata: {
      transactionId: transaction._id,
    },
    idempotencyKey: idempotencyKey || `expense:${transaction._id}`,
  });
};

/**
 * 3. Send Income Confirmation Email
 */
const sendIncomeEmail = async ({ user, transaction, idempotencyKey }) => {
  if (!user || !user.email) return;
  if (!user.emailVerified) return { skipped: true, reason: 'Recipient email is not verified' };

  const prefs = await getUserPreferences(user._id, user.email);
  if (!prefs.emailNotificationsEnabled || !prefs.incomeAlerts) {
    return { skipped: true, reason: 'User disabled income alerts' };
  }

  const html = templates.incomeConfirmationTemplate({
    name: user.name,
    amount: transaction.amount,
    category: transaction.category,
    date: transaction.date,
    paymentMethod: transaction.paymentMethod,
    description: transaction.description,
  });

  return await sendEmail({
    userId: user._id,
    to: user.email,
    subject: 'Income transaction recorded',
    html,
    notificationType: 'income_confirmation',
    metadata: {
      transactionId: transaction._id,
    },
    idempotencyKey: idempotencyKey || `income:${transaction._id}`,
  });
};

/**
 * 4. Send Payment Confirmation Email (with Idempotency Check)
 */
const sendPaymentConfirmationEmail = async ({ user, payment, walletBalance }) => {
  if (!user || !user.email || !payment) return;
  if (!user.emailVerified) return { skipped: true, reason: 'Recipient email is not verified' };

  const prefs = await getUserPreferences(user._id, user.email);
  if (!prefs.emailNotificationsEnabled || !prefs.paymentAlerts) {
    return { skipped: true, reason: 'User disabled payment alerts' };
  }

  // Idempotency: Prevent duplicate payment receipt emails (e.g. from repeated webhook retries)
  const html = templates.paymentConfirmationTemplate({
    name: user.name,
    holderName: payment.userName || user.name,
    amount: payment.amount,
    orderId: payment.gatewayOrderId,
    paymentId: payment.gatewayPaymentId,
    receiptNumber: payment.receiptNumber,
    paymentType: payment.paymentType,
    paymentMethod: payment.paymentMethod,
    walletBalance,
    date: payment.paidAt || payment.updatedAt || payment.createdAt || new Date(),
  });

  return await sendEmail({
    userId: user._id,
    to: user.email,
    subject: 'Payment confirmed',
    html,
    notificationType: 'payment_confirmation',
    metadata: {
      paymentId: payment._id.toString(),
      gatewayOrderId: payment.gatewayOrderId,
    },
    idempotencyKey: `payment-confirmation:${payment._id}`,
  });
};

/**
 * 5. Send Budget Alert Email (80% or 100%)
 */
const sendBudgetAlertEmail = async ({
  user,
  percentage,
  currentSpending,
  budgetLimit,
  alertLevel = Number(percentage) >= 100 ? 100 : 80,
}) => {
  if (!user || !user.email) return;
  if (!user.emailVerified) return { skipped: true, reason: 'Recipient email is not verified' };

  const prefs = await getUserPreferences(user._id, user.email);
  if (!prefs.emailNotificationsEnabled || !prefs.budgetAlerts) {
    return { skipped: true, reason: 'User disabled budget alerts' };
  }

  const monthParts = new Intl.DateTimeFormat('en', {
    timeZone: prefs.timeZone || process.env.REPORT_TIMEZONE || 'UTC',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const currentMonthKey =
    `${monthParts.find((part) => part.type === 'year')?.value}-` +
    `${monthParts.find((part) => part.type === 'month')?.value}`;

  // Avoid spamming duplicate alerts in the same month
  if (alertLevel >= 100) {
    if (prefs.budgetAlert100SentMonth === currentMonthKey) {
      return { skipped: true, reason: '100% budget alert already sent this month' };
    }
  } else if (percentage >= 80) {
    if (prefs.budgetAlert80SentMonth === currentMonthKey) {
      return { skipped: true, reason: '80% budget alert already sent this month' };
    }
  }

  const html = templates.budgetAlertTemplate({
    name: user.name,
    alertLevel,
    percentage,
    currentSpending,
    budgetLimit,
  });

  const result = await sendEmail({
    userId: user._id,
    to: user.email,
    subject: alertLevel >= 100 ? 'Monthly budget limit reached' : 'Monthly budget warning',
    html,
    notificationType: alertLevel >= 100 ? 'budget_warning_100' : 'budget_warning_80',
    metadata: {
      month: currentMonthKey,
      threshold: alertLevel,
    },
    idempotencyKey: `budget:${user._id}:${currentMonthKey}:${alertLevel}`,
  });
  if (result?.success) {
    if (alertLevel >= 100) prefs.budgetAlert100SentMonth = currentMonthKey;
    else prefs.budgetAlert80SentMonth = currentMonthKey;
    await prefs.save();
  }
  return result;
};

/**
 * 6. Send Monthly Financial Report Email
 */
const sendMonthlyReportEmail = async ({
  user,
  periodLabel,
  startDate,
  endDate,
  totalIncome,
  totalExpenses,
  remainingBalance,
  savings,
  savingsRate,
  previousMonthExpenses,
  expenseChange,
  expenseChangePercent,
  categories = [],
  topCategories = [],
  recentTransactions = [],
  budgetLimit,
  budgetUtilization,
  budgetStatus,
  reportPeriod,
  avgDailySpend,
  highestExpense,
  transactionCount,
  forceRetry = false,
}) => {
  if (!user || !user.email) return;
  if (!user.emailVerified) return { skipped: true, reason: 'Recipient email is not verified' };

  const prefs = await getUserPreferences(user._id, user.email);
  if (!prefs.emailNotificationsEnabled || !prefs.monthlyReports) {
    return { skipped: true, reason: 'User disabled monthly report emails' };
  }

  const report = {
    name: user.name,
    periodLabel,
    startDate,
    endDate,
    totalIncome,
    totalExpenses,
    remainingBalance,
    savings,
    savingsRate,
    previousMonthExpenses,
    expenseChange,
    expenseChangePercent,
    categories,
    topCategories,
    recentTransactions,
    budgetLimit,
    budgetUtilization,
    budgetStatus,
    avgDailySpend,
    highestExpense,
    transactionCount,
  };
  const html = templates.expenseReportTemplate(report);
  const text = templates.expenseReportTextTemplate(report);
  const subjectTemplate = process.env.EMAIL_MONTHLY_REPORT_SUBJECT ||
    'Your financial summary for {period}';
  const subject = subjectTemplate.replace(/\{period\}/g, periodLabel);

  const res = await sendEmail({
    userId: user._id,
    to: user.email,
    subject,
    html,
    text,
    notificationType: 'monthly_report',
    metadata: {
      month: reportPeriod,
    },
    idempotencyKey: `monthly-report:${user._id}:${reportPeriod}`,
    allowManualRetry: forceRetry,
  });

  if (res && res.success) {
    prefs.lastMonthlyReportSentMonth = reportPeriod;
    await prefs.save();
  }

  return res;
};

/**
 * 7. Send Password Reset Email
 */
const sendPasswordResetEmail = async ({ user, resetToken }) => {
  if (!user || !user.email) return;

  const resetUrl = `${templates.getFrontendUrl()}/reset-password?token=${encodeURIComponent(resetToken)}`;

  const html = templates.passwordResetTemplate({
    name: user.name,
    resetUrl,
    expiresInHours: 1,
  });

  return await sendEmail({
    userId: user._id,
    to: user.email,
    subject: 'ExpenseTrack password reset request',
    html,
    notificationType: 'password_reset',
  });
};

const sendEmailVerificationEmail = async ({ user, verificationToken }) => {
  if (!user || !user.email) return;
  const verificationUrl = `${templates.getFrontendUrl()}/verify-email?token=${encodeURIComponent(verificationToken)}`;
  const html = templates.emailVerificationTemplate({ name: user.name, verificationUrl });
  return sendEmail({
    userId: user._id,
    to: user.email,
    subject: 'Verify your ExpenseTrack email address',
    html,
    notificationType: 'email_verification',
  });
};

/**
 * 8. Send Test Notification Email
 */
const sendTestNotificationEmail = async ({ user }) => {
  if (!user || !user.email) return;

  const html = templates.testNotificationTemplate({
    name: user.name,
    email: user.email,
  });

  return await sendEmail({
    userId: user._id,
    to: user.email,
    subject: 'ExpenseTrack: Test Notification Verification',
    html,
    notificationType: 'test_notification',
  });
};

/**
 * 9. Send Large Expense Notification Email
 */
const sendLargeExpenseEmail = async ({ user, transaction, idempotencyKey }) => {
  if (!user || !user.email || !transaction) return;
  if (!user.emailVerified) return { skipped: true, reason: 'Recipient email is not verified' };

  const prefs = await getUserPreferences(user._id, user.email);
  if (!prefs.emailNotificationsEnabled || !prefs.largeExpenseAlerts) {
    return { skipped: true, reason: 'User disabled large expense alerts' };
  }

  const threshold = Number(prefs.largeExpenseThreshold) || 10000;
  if (Number(transaction.amount) < threshold) {
    return { skipped: true, reason: 'Transaction amount is below large expense threshold' };
  }

  const html = templates.largeExpenseTemplate({
    name: user.name,
    amount: transaction.amount,
    category: transaction.category,
    date: transaction.date,
    paymentMethod: transaction.paymentMethod,
    description: transaction.description,
    threshold,
  });

  return await sendEmail({
    userId: user._id,
    to: user.email,
    subject: `High-value expense alert: ₹${Number(transaction.amount).toLocaleString('en-IN')}`,
    html,
    notificationType: 'large_expense_alert',
    metadata: {
      transactionId: transaction._id,
      amount: transaction.amount,
      threshold,
    },
    idempotencyKey: idempotencyKey || `large-expense:${transaction._id}`,
  });
};

const sendExpenseReportEmail = async ({ user, report, idempotencyKey }) => {
  if (!user || !user.email) return;
  if (!user.emailVerified) return { skipped: true, reason: 'Recipient email is not verified' };
  const prefs = await getUserPreferences(user._id, user.email);
  if (!prefs.emailNotificationsEnabled) {
    return { skipped: true, reason: 'Email notifications are disabled' };
  }
  return sendEmail({
    userId: user._id,
    to: user.email,
    subject: `Your expense report: ${report.periodLabel}`,
    html: templates.expenseReportTemplate({ name: user.name, ...report }),
    notificationType: 'expense_report',
    metadata: { startDate: report.startDate, endDate: report.endDate },
    idempotencyKey,
  });
};

module.exports = {
  sendEmail,
  getUserPreferences,
  sendWelcomeEmail,
  sendExpenseEmail,
  sendIncomeEmail,
  sendPaymentConfirmationEmail,
  sendBudgetAlertEmail,
  sendMonthlyReportEmail,
  sendPasswordResetEmail,
  sendEmailVerificationEmail,
  sendTestNotificationEmail,
  sendLargeExpenseEmail,
  sendExpenseReportEmail,
  setSendGridClient,
  getSendGridClient,
  calculateBackoffWithJitter,
  isTemporaryProviderError,
  getSenderDetails,
  getSenderEmail,
};
