const Transaction = require('../models/Transaction');
const User = require('../models/User');
const crypto = require('crypto');
const NotificationPreference = require('../models/NotificationPreference');
const EmailLog = require('../models/EmailLog');
const Payment = require('../models/Payment');
const Wallet = require('../models/Wallet');
const MonthlyReport = require('../models/MonthlyReport');
const {
  sendWelcomeEmail,
  sendExpenseEmail,
  sendIncomeEmail,
  sendPaymentConfirmationEmail,
  sendBudgetAlertEmail,
  sendMonthlyReportEmail,
  sendExpenseReportEmail,
  calculateBackoffWithJitter,
} = require('./emailService');

let cron;
try {
  cron = require('node-cron');
} catch (e) {
  cron = null;
}

const getReportTimezone = () => process.env.REPORT_TIMEZONE || 'Asia/Kolkata';
const incomeTypes = ['Income', 'Refund', 'Wallet Refund'];
const expenseTypes = ['Expense', 'Loan Payment', 'Beneficiary Payment', 'Wallet Debit'];
const reportTransactionTypes = [...incomeTypes, ...expenseTypes];

const getMonthKey = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  return `${parts.find((part) => part.type === 'year')?.value}-${parts.find((part) => part.type === 'month')?.value}`;
};

const getCalendarMonth = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value) - 1;
  return { year, month };
};

const getZonedDateParts = (date, timeZone) => {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
};

const formatMonthKey = (year, month) =>
  `${year}-${String(month + 1).padStart(2, '0')}`;

const getDueReportPeriods = ({ createdAt, now, timeZone, deliveryDay }) => {
  const localNow = getZonedDateParts(now, timeZone);
  const currentMonth = { year: localNow.year, month: localNow.month - 1 };
  const registrationMonth = getCalendarMonth(createdAt, timeZone);
  const duePeriods = [];
  let year = registrationMonth.year;
  let month = registrationMonth.month;

  while (year < currentMonth.year || (year === currentMonth.year && month < currentMonth.month)) {
    const deliveryMonth = month === 11 ? { year: year + 1, month: 0 } : { year, month: month + 1 };
    const daysInDeliveryMonth = new Date(Date.UTC(deliveryMonth.year, deliveryMonth.month + 1, 0)).getUTCDate();
    const scheduledDay = Math.min(Math.max(1, Number(deliveryDay) || 1), daysInDeliveryMonth);
    const deliveryIsDue = deliveryMonth.year < localNow.year ||
      (deliveryMonth.year === localNow.year && deliveryMonth.month < localNow.month - 1) ||
      (deliveryMonth.year === localNow.year &&
        deliveryMonth.month === localNow.month - 1 &&
        (localNow.day > scheduledDay || (localNow.day === scheduledDay && localNow.hour >= 9)));

    if (deliveryIsDue) duePeriods.push(formatMonthKey(year, month));
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }

  return duePeriods;
};

const getMonthBounds = (year, month, timeZone) => {
  const localMidnightAsUtc = (day) => {
    const desiredUtc = Date.UTC(year, month, day);
    let candidate = new Date(desiredUtc);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(candidate);
      const values = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
      const representedUtc = Date.UTC(
        values.year,
        values.month - 1,
        values.day,
        values.hour,
        values.minute,
        values.second
      );
      candidate = new Date(candidate.getTime() + desiredUtc - representedUtc);
    }

    return candidate;
  };

  return {
    start: localMidnightAsUtc(1),
    end: localMidnightAsUtc(1 + new Date(Date.UTC(year, month + 1, 0)).getUTCDate()),
  };
};

const getDateBounds = (startDate, endDate, timeZone) => {
  const zonedMidnight = (value) => {
    const [year, month, day] = value.split('-').map(Number);
    const desiredUtc = Date.UTC(year, month - 1, day);
    let candidate = new Date(desiredUtc);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(candidate);
      const values = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
      const representedUtc = Date.UTC(
        values.year,
        values.month - 1,
        values.day,
        values.hour,
        values.minute,
        values.second
      );
      candidate = new Date(candidate.getTime() + desiredUtc - representedUtc);
    }
    return candidate;
  };
  const nextDate = new Date(`${endDate}T00:00:00Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  return { start: zonedMidnight(startDate), end: zonedMidnight(nextDate.toISOString().slice(0, 10)) };
};

/**
 * Check if a user has crossed 80% or 100% of their monthly budget
 * Called after every new Expense transaction
 */
const checkUserBudgetThreshold = async (userId) => {
  try {
    const [user, prefs] = await Promise.all([
      User.findById(userId),
      NotificationPreference.findOne({ userId }),
    ]);

    if (!user || !prefs || !prefs.emailNotificationsEnabled || !prefs.budgetAlerts) {
      return;
    }

    const budgetLimit = Number(prefs.monthlyBudget);
    if (!budgetLimit || budgetLimit <= 0) return;

    // Calculate current month's total expenses
    const now = new Date();
    const timeZone = prefs.timeZone || getReportTimezone();
    const { year, month } = getCalendarMonth(now, timeZone);
    const { start: startOfMonth, end: endOfMonth } = getMonthBounds(year, month, timeZone);

    const expenseAggregation = await Transaction.aggregate([
      {
        $match: {
          user: user._id,
          type: 'Expense',
          status: 'Completed',
          date: { $gte: startOfMonth, $lt: endOfMonth },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);

    const currentSpending = expenseAggregation[0]?.total || 0;
    const percentage = (currentSpending / budgetLimit) * 100;

    if (percentage >= 80) {
      await sendBudgetAlertEmail({
        user,
        percentage,
        currentSpending,
        budgetLimit,
        alertLevel: 80,
      });
    }
    if (percentage >= 100) {
      await sendBudgetAlertEmail({
        user,
        percentage,
        currentSpending,
        budgetLimit,
        alertLevel: 100,
      });
    }
  } catch (error) {
    console.error('Error checking budget thresholds:', error.message);
  }
};

const buildExpenseReport = async ({ user, startDate, endDate, timeZone, prefs }) => {
  const { start, end } = getDateBounds(startDate, endDate, timeZone);
  const from = new Date(`${startDate}T00:00:00Z`);
  const to = new Date(`${endDate}T00:00:00Z`);

  // Calculate prior month date range for month-over-month comparison
  const fromYear = from.getUTCFullYear();
  const fromMonth = from.getUTCMonth();
  const prevYear = fromMonth === 0 ? fromYear - 1 : fromYear;
  const prevMonth = fromMonth === 0 ? 11 : fromMonth - 1;
  const prevDays = new Date(Date.UTC(prevYear, prevMonth + 1, 0)).getUTCDate();
  const prevStartStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-01`;
  const prevEndStr = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(prevDays).padStart(2, '0')}`;
  const { start: prevStart, end: prevEnd } = getDateBounds(prevStartStr, prevEndStr, timeZone);

  const daysCount = Math.max(1, Math.round((end - start) / 86400000));

  const [
    totals,
    categories,
    recentTransactions,
    prevExpenseAgg,
    highestExpenseDoc,
    txCount,
  ] = await Promise.all([
    Transaction.aggregate([
      {
        $match: {
          user: user._id,
          type: { $in: reportTransactionTypes },
          status: 'Completed',
          date: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ]),
    Transaction.aggregate([
      {
        $match: {
          user: user._id,
          type: { $in: expenseTypes },
          status: 'Completed',
          date: { $gte: start, $lt: end },
        },
      },
      { $group: { _id: '$category', amount: { $sum: '$amount' } } },
      { $sort: { amount: -1, _id: 1 } },
    ]),
    Transaction.find({
      user: user._id,
      type: { $in: reportTransactionTypes },
      status: 'Completed',
      date: { $gte: start, $lt: end },
    })
      .select('type category amount date description')
      .sort({ date: -1 })
      .limit(10)
      .lean(),
    Transaction.aggregate([
      {
        $match: {
          user: user._id,
          type: { $in: expenseTypes },
          status: 'Completed',
          date: { $gte: prevStart, $lt: prevEnd },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]),
    Transaction.findOne({
      user: user._id,
      type: { $in: expenseTypes },
      status: 'Completed',
      date: { $gte: start, $lt: end },
    })
      .sort({ amount: -1 })
      .select('category amount description')
      .lean(),
    Transaction.countDocuments({
      user: user._id,
      type: { $in: reportTransactionTypes },
      status: 'Completed',
      date: { $gte: start, $lt: end },
    }),
  ]);

  const totalIncome = totals
    .filter((item) => incomeTypes.includes(item._id))
    .reduce((total, item) => total + item.total, 0);
  const totalExpenses = totals
    .filter((item) => expenseTypes.includes(item._id))
    .reduce((total, item) => total + item.total, 0);
  const budgetTrackedExpenses = totals.find((item) => item._id === 'Expense')?.total || 0;
  const budgetLimit = Number(prefs.monthlyBudget) || 0;

  const previousMonthExpenses = prevExpenseAgg[0]?.total || 0;
  const expenseChange = totalExpenses - previousMonthExpenses;
  const expenseChangePercent = previousMonthExpenses > 0
    ? ((totalExpenses - previousMonthExpenses) / previousMonthExpenses) * 100
    : null;

  const savings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? Math.max(0, (savings / totalIncome) * 100) : 0;
  const avgDailySpend = daysCount > 0 ? totalExpenses / daysCount : 0;

  const periodLabel = from.getUTCFullYear() === to.getUTCFullYear() &&
      from.getUTCMonth() === to.getUTCMonth()
    ? new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(from)
    : `${startDate} to ${endDate}`;

  return {
    startDate,
    endDate,
    periodLabel,
    totalIncome,
    totalExpenses,
    remainingBalance: savings,
    savings,
    savingsRate,
    previousMonthExpenses,
    expenseChange,
    expenseChangePercent,
    categories: categories.map((item) => ({
      category: item._id || 'General',
      amount: item.amount,
    })),
    topCategories: categories.slice(0, 3).map((item) => ({
      category: item._id || 'General',
      amount: item.amount,
    })),
    recentTransactions: recentTransactions.map((item) => ({
      type: item.type,
      category: item.category || 'General',
      amount: item.amount,
      date: item.date.toISOString().slice(0, 10),
      description: item.description || '',
    })),
    budgetLimit,
    budgetUtilization: budgetLimit > 0 ? (budgetTrackedExpenses / budgetLimit) * 100 : null,
    budgetStatus: budgetLimit <= 0
      ? 'No monthly budget set'
      : budgetTrackedExpenses > budgetLimit
        ? 'Over budget'
        : 'Within budget',
    avgDailySpend,
    highestExpense: highestExpenseDoc
      ? {
          category: highestExpenseDoc.category || 'General',
          amount: highestExpenseDoc.amount,
          description: highestExpenseDoc.description || '',
        }
      : null,
    transactionCount: txCount,
  };
};

const generateUserExpenseReport = async ({ user, startDate, endDate, idempotencyKey }) => {
  const prefs = await NotificationPreference.findOne({ userId: user._id });
  const report = await buildExpenseReport({
    user,
    startDate,
    endDate,
    timeZone: prefs?.timeZone || getReportTimezone(),
    prefs: prefs || { monthlyBudget: 0 },
  });
  const requestMinute = Math.floor(Date.now() / 60_000);
  return sendExpenseReportEmail({
    user,
    report,
    idempotencyKey: idempotencyKey ||
      `expense-report:${user._id}:${startDate}:${endDate}:${requestMinute}`,
  });
};

const generateUserMonthlyReport = async (user, targetDate = new Date(), { reportingPeriod, forceRetry = false } = {}) => {
  let monthlyReport;
  let leaseToken;
  try {
    const prefs = await NotificationPreference.findOne({ userId: user._id });
    if (!user.emailVerified) {
      return { skipped: true, reason: 'Recipient email is not verified' };
    }
    if (!prefs?.emailNotificationsEnabled || !prefs.monthlyReports) {
      return { skipped: true, reason: 'User disabled monthly report emails' };
    }
    const timeZone = prefs?.timeZone || getReportTimezone();
    const currentMonth = getCalendarMonth(targetDate, timeZone);
    const previousMonth = new Date(Date.UTC(currentMonth.year, currentMonth.month - 1, 1));
    const reportPeriod = reportingPeriod || formatMonthKey(previousMonth.getUTCFullYear(), previousMonth.getUTCMonth());
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(reportPeriod)) {
      throw new Error('A valid reporting period is required');
    }
    const [year, monthValue] = reportPeriod.split('-').map(Number);
    const month = monthValue - 1;
    const startDate = `${reportPeriod}-01`;
    const endDate = `${reportPeriod}-${String(new Date(Date.UTC(year, month + 1, 0)).getUTCDate()).padStart(2, '0')}`;

    const now = new Date();
    try {
      monthlyReport = await MonthlyReport.findOneAndUpdate(
        { userId: user._id, reportingPeriod },
        {
          $setOnInsert: {
            userId: user._id,
            reportingPeriod,
            startDate,
            endDate,
            generationStatus: 'Pending',
            deliveryStatus: 'Pending',
            recipientEmail: user.email,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
      monthlyReport = await MonthlyReport.findOne({ userId: user._id, reportingPeriod });
      if (!monthlyReport) throw error;
    }
    leaseToken = crypto.randomBytes(16).toString('hex');
    const claimConditions = [
      { deliveryStatus: 'Pending' },
      { deliveryStatus: 'Sending', leaseExpiresAt: { $lte: now } },
      { deliveryStatus: 'Generating', leaseExpiresAt: { $lte: now } },
    ];
    if (forceRetry) {
      claimConditions.push({ deliveryStatus: 'Failed' });
    } else {
      claimConditions.push({ deliveryStatus: 'Failed', nextRetryAt: { $lte: now } });
    }
    monthlyReport = await MonthlyReport.findOneAndUpdate(
      { _id: monthlyReport._id, $or: claimConditions },
      {
        $set: {
          generationStatus: 'Generating',
          deliveryStatus: 'Sending',
          recipientEmail: user.email,
          lastAttemptAt: now,
          leaseExpiresAt: new Date(now.getTime() + 10 * 60 * 1000),
          leaseToken,
        },
        $inc: { attemptCount: 1 },
        $unset: { lastError: 1, nextRetryAt: 1 },
      },
      { new: true }
    );
    if (!monthlyReport) {
      const current = await MonthlyReport.findOne({ userId: user._id, reportingPeriod });
      return {
        skipped: true,
        reason: current?.deliveryStatus === 'Sent' || current?.deliveryStatus === 'Skipped'
          ? 'Monthly report already delivered for this period'
          : 'Monthly report is already being generated or is not yet eligible for retry',
      };
    }

    const report = await buildExpenseReport({
      user,
      startDate,
      endDate,
      timeZone,
      prefs: prefs || { monthlyBudget: 0 },
    });

    const generationUpdate = await MonthlyReport.updateOne(
      { _id: monthlyReport._id, leaseToken },
      {
        $set: {
          periodLabel: report.periodLabel,
          summaryData: {
            totalIncome: report.totalIncome,
            totalExpenses: report.totalExpenses,
            remainingBalance: report.remainingBalance,
            savings: report.savings,
            savingsRate: report.savingsRate,
            previousMonthExpenses: report.previousMonthExpenses,
            expenseChange: report.expenseChange,
            expenseChangePercent: report.expenseChangePercent,
            budgetLimit: report.budgetLimit,
            budgetUtilization: report.budgetUtilization,
            budgetStatus: report.budgetStatus,
            topCategories: report.topCategories,
            categories: report.categories,
            transactionCount: report.transactionCount,
            avgDailySpend: report.avgDailySpend,
            highestExpense: report.highestExpense,
          },
          generationStatus: 'Generated',
        },
      }
    );
    if (!generationUpdate.matchedCount) {
      return { skipped: true, reason: 'Monthly report generation lease expired before delivery' };
    }

    let sendResult = await sendMonthlyReportEmail({ user, ...report, reportPeriod, forceRetry });
    if (sendResult?.skipped && sendResult.reason === 'Notification already sent or currently being delivered') {
      const priorDelivery = await EmailLog.findOne({
        idempotencyKey: `monthly-report:${user._id}:${reportPeriod}`,
        status: 'Sent',
      })
        .select('provider providerMessageId')
        .lean();
      if (priorDelivery) {
        sendResult = {
          success: true,
          provider: priorDelivery.provider || 'SendGrid',
          messageId: priorDelivery.providerMessageId,
        };
      }
    }

    const deliveryFields = sendResult?.success
      ? {
          deliveryStatus: 'Sent',
          sentAt: new Date(),
          providerMessageId: sendResult.messageId,
          provider: sendResult.provider || 'SendGrid',
          lastError: null,
          nextRetryAt: null,
        }
      : sendResult?.skipped
        ? {
            deliveryStatus: 'Skipped',
            lastError: sendResult.reason || 'Skipped',
            nextRetryAt: null,
          }
        : {
            deliveryStatus: 'Failed',
            lastError: sendResult?.error || 'DELIVERY_FAILED',
            nextRetryAt: sendResult?.retryAt || null,
          };
    await MonthlyReport.updateOne(
      { _id: monthlyReport._id, leaseToken },
      { $set: deliveryFields, $unset: { leaseExpiresAt: 1, leaseToken: 1 } }
    );

    return sendResult;
  } catch (err) {
    console.error(`[Monthly Report] Generation failed for user ${user._id}:`, err.code || 'REPORT_GENERATION_FAILED');
    if (monthlyReport?._id && leaseToken) {
      const retryAt = monthlyReport.attemptCount < 5
        ? new Date(Date.now() + calculateBackoffWithJitter(monthlyReport.attemptCount || 1))
        : null;
      await MonthlyReport.updateOne(
        { _id: monthlyReport._id, leaseToken },
        {
          $set: {
            generationStatus: 'Failed',
            deliveryStatus: 'Failed',
            lastError: err.code || 'REPORT_GENERATION_FAILED',
            nextRetryAt: retryAt,
          },
          $unset: { leaseExpiresAt: 1, leaseToken: 1 },
        }
      );
    }
    throw err;
  }
};

const retryEmailLog = async (log) => {
  const user = await User.findById(log.userId);
  if (!user || user.email.toLowerCase() !== log.recipientEmail.toLowerCase()) {
    await EmailLog.updateOne(
      { _id: log._id },
      { $set: { nextRetryAt: null, errorDetails: 'RECIPIENT_UNAVAILABLE' } }
    );
    return;
  }

  let result;
  if (log.notificationType === 'welcome') {
    result = await sendWelcomeEmail({ user });
  } else if (log.notificationType === 'expense_confirmation' || log.notificationType === 'income_confirmation') {
    const transaction = await Transaction.findOne({
      _id: log.metadata?.transactionId,
      user: user._id,
      type: log.notificationType === 'expense_confirmation' ? 'Expense' : 'Income',
    });
    if (!transaction) {
      await EmailLog.updateOne(
        { _id: log._id },
        { $set: { nextRetryAt: null, errorDetails: 'SOURCE_RECORD_UNAVAILABLE' } }
      );
      return;
    }

    if (log.notificationType === 'expense_confirmation') {
      const timeZone = (await NotificationPreference.findOne({ userId: user._id }))?.timeZone || getReportTimezone();
      const { year, month } = getCalendarMonth(transaction.date, timeZone);
      const { start, end } = getMonthBounds(year, month, timeZone);
      const [aggregate] = await Transaction.aggregate([
        {
          $match: {
            user: user._id,
            type: 'Expense',
            status: 'Completed',
            date: { $gte: start, $lt: end },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      result = await sendExpenseEmail({
        user,
        transaction,
        monthlyTotal: aggregate?.total || transaction.amount,
        idempotencyKey: log.idempotencyKey,
      });
    } else {
      result = await sendIncomeEmail({ user, transaction, idempotencyKey: log.idempotencyKey });
    }
  } else if (log.notificationType === 'payment_confirmation') {
    const payment = await Payment.findOne({
      _id: log.metadata?.paymentId,
      userId: user._id,
      status: 'Successful',
    });
    if (!payment) {
      await EmailLog.updateOne(
        { _id: log._id },
        { $set: { nextRetryAt: null, errorDetails: 'SOURCE_RECORD_UNAVAILABLE' } }
      );
      return;
    }
    const wallet = payment.walletId ? await Wallet.findById(payment.walletId) : null;
    result = await sendPaymentConfirmationEmail({ user, payment, walletBalance: wallet?.balance });
  } else if (log.notificationType === 'budget_warning_80' || log.notificationType === 'budget_warning_100') {
    const prefs = await NotificationPreference.findOne({ userId: user._id });
    if (log.metadata?.month !== getMonthKey(new Date(), prefs?.timeZone || getReportTimezone())) {
      await EmailLog.updateOne(
        { _id: log._id },
        { $set: { nextRetryAt: null, errorDetails: 'REPORTING_PERIOD_EXPIRED' } }
      );
      return;
    }
    await checkUserBudgetThreshold(user._id);
    const updated = await EmailLog.findById(log._id).select('status nextRetryAt');
    if (
      updated?.status === 'Failed' &&
      (!updated.nextRetryAt || updated.nextRetryAt <= new Date())
    ) {
      await EmailLog.updateOne(
        { _id: log._id, status: 'Failed' },
        { $set: { nextRetryAt: null, errorDetails: 'RETRY_SKIPPED' } }
      );
    }
    return;
  } else if (log.notificationType === 'monthly_report') {
    const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(log.metadata?.month || '');
    if (!match) {
      await EmailLog.updateOne(
        { _id: log._id },
        { $set: { nextRetryAt: null, errorDetails: 'REPORTING_PERIOD_INVALID' } }
      );
      return;
    }
    result = await generateUserMonthlyReport(
      user,
      new Date(Date.UTC(Number(match[1]), Number(match[2]), 15, 12))
    );
  } else if (log.notificationType === 'expense_report') {
    const { startDate, endDate } = log.metadata || {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate || '') ||
        !/^\d{4}-\d{2}-\d{2}$/.test(endDate || '')) {
      await EmailLog.updateOne(
        { _id: log._id },
        { $set: { nextRetryAt: null, errorDetails: 'REPORTING_PERIOD_INVALID' } }
      );
      return;
    }
    result = await generateUserExpenseReport({
      user,
      startDate,
      endDate,
      idempotencyKey: log.idempotencyKey,
    });
  } else {
    await EmailLog.updateOne(
      { _id: log._id },
      { $set: { nextRetryAt: null, errorDetails: 'AUTOMATIC_RETRY_UNAVAILABLE' } }
    );
    return;
  }

  if (result?.skipped) {
    await EmailLog.updateOne(
      { _id: log._id, status: 'Failed' },
      { $set: { nextRetryAt: null, errorDetails: 'RETRY_SKIPPED' } }
    );
  }
};

const retryFailedEmails = async () => {
  const now = new Date();
  const staleProcessingBefore = new Date(now.getTime() - 10 * 60 * 1000);
  await EmailLog.updateMany(
    {
      status: 'Processing',
      sentAt: { $lte: staleProcessingBefore },
    },
    {
      $set: {
        status: 'Failed',
        errorDetails: 'DELIVERY_OUTCOME_UNCERTAIN',
        nextRetryAt: null,
      },
    }
  );
  const dueEmails = await EmailLog.find({
    idempotencyKey: { $exists: true, $ne: null },
    attemptCount: { $lt: 5 },
    status: 'Failed',
    nextRetryAt: { $type: 'date', $lte: now },
  })
    .sort({ sentAt: 1 })
    .limit(50);

  for (const log of dueEmails) {
    try {
      await retryEmailLog(log);
    } catch (error) {
      console.error(`[Email Retry] Failed to process ${log.notificationType}:`, error.code || 'RETRY_FAILED');
    }
  }
};

const processDueMonthlyReports = async (now = new Date()) => {
  const eligibleUsers = await NotificationPreference.find({
    emailNotificationsEnabled: true,
    monthlyReports: true,
  }).populate('userId');

  for (const pref of eligibleUsers) {
    const user = pref.userId;
    if (!user || !user.emailVerified) continue;
    try {
      const timeZone = pref.timeZone || getReportTimezone();
      const duePeriods = getDueReportPeriods({
        createdAt: pref.monthlyReportsEnabledAt || pref.createdAt || user.createdAt || now,
        now,
        timeZone,
        deliveryDay: pref.monthlyDeliveryDay,
      });
      if (duePeriods.length === 0) continue;
      const priorReports = await MonthlyReport.find({
        userId: user._id,
        reportingPeriod: { $in: duePeriods },
      })
        .select('reportingPeriod deliveryStatus nextRetryAt')
        .lean();
      const reportsByPeriod = new Map(priorReports.map((report) => [report.reportingPeriod, report]));
      const reportingPeriod = duePeriods.find((period) => {
        const existing = reportsByPeriod.get(period);
        if (!existing) return true;
        if (existing.deliveryStatus === 'Failed') {
          return existing.nextRetryAt && existing.nextRetryAt <= now;
        }
        return !['Sent', 'Skipped'].includes(existing.deliveryStatus);
      });
      if (!reportingPeriod) continue;
      await generateUserMonthlyReport(user, now, { reportingPeriod });
    } catch (error) {
      console.error(`[Scheduler] Monthly report failed for user ${user._id}:`, error.code || 'REPORT_DELIVERY_FAILED');
    }
  }
};

/**
 * Run reports after each user's configured delivery day and local 09:00.
 */
const initMonthlyReportScheduler = () => {
  if (!cron) {
    console.warn('[Scheduler] node-cron not installed. Monthly report background cron is in manual mode.');
    return;
  }

  cron.schedule('* * * * *', async () => {
    try {
      await processDueMonthlyReports();
    } catch (error) {
      console.error('[Scheduler] Error during monthly report run:', error.code || error.message);
    }
  }, { timezone: 'UTC' });

  cron.schedule('*/5 * * * *', async () => {
    try {
      await retryFailedEmails();
    } catch (error) {
      console.error('[Email Retry] Retry worker failed:', error.code || 'RETRY_WORKER_FAILED');
    }
  }, { timezone: 'UTC' });

  console.log('[Scheduler] Per-user monthly reports run each minute at/after the configured local 09:00 delivery day.');
  console.log('[Scheduler] Failed transactional email retry initialized (every 5 minutes, max 5 attempts).');
};

module.exports = {
  checkUserBudgetThreshold,
  generateUserMonthlyReport,
  generateUserExpenseReport,
  processDueMonthlyReports,
  initMonthlyReportScheduler,
  getCalendarMonth,
  getDueReportPeriods,
  buildExpenseReport,
  getMonthBounds,
  getDateBounds,
  getReportTimezone,
};
