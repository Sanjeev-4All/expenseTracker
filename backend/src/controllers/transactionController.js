const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const NotificationPreference = require('../models/NotificationPreference');
const { sendExpenseEmail, sendIncomeEmail } = require('../services/emailService');
const {
  checkUserBudgetThreshold,
  getCalendarMonth,
  getMonthBounds,
  getDateBounds,
  getReportTimezone,
} = require('../services/reportScheduler');

const synchronizedTypes = new Set([
  'Expense',
  'Income',
  'Refund',
  'Loan Payment',
  'Beneficiary Payment',
  'Wallet Debit',
  'Wallet Refund',
]);
const transactionStatuses = new Set(['Completed', 'Pending', 'Failed', 'Cancelled']);
const paymentMethods = new Set([
  'Bank Transfer',
  'UPI',
  'Cash',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Cheque',
  'Other',
]);

const normalizeSyncedTransaction = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) ||
      !synchronizedTypes.has(payload.type)) {
    throw new Error('This financial transaction type cannot be synced');
  }
  const amount = Number(payload.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000000) {
    throw new Error('Transaction amount must be a valid positive number');
  }
  if (typeof payload.category !== 'string' || !payload.category.trim() || payload.category.length > 100) {
    throw new Error('Transaction category must contain 1 to 100 characters');
  }
  if (typeof payload.date !== 'string' || payload.date.length > 40 ||
      Number.isNaN(new Date(payload.date).getTime())) {
    throw new Error('Transaction date is invalid');
  }
  const dateOnlyMatch = /^(\d{4}-\d{2}-\d{2})$/.exec(payload.date);
  if (dateOnlyMatch) {
    const parsedDate = new Date(`${dateOnlyMatch[1]}T00:00:00Z`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== dateOnlyMatch[1]) {
      throw new Error('Transaction date is invalid');
    }
  }
  if (payload.description !== undefined &&
      (typeof payload.description !== 'string' || payload.description.length > 2000)) {
    throw new Error('Transaction description cannot exceed 2000 characters');
  }
  if (payload.reference !== undefined &&
      (typeof payload.reference !== 'string' || payload.reference.length > 100)) {
    throw new Error('Transaction reference cannot exceed 100 characters');
  }
  if (payload.status !== undefined && !transactionStatuses.has(payload.status)) {
    throw new Error('Transaction status is invalid');
  }
  if (payload.paymentMethod !== undefined && !paymentMethods.has(payload.paymentMethod)) {
    throw new Error('Transaction payment method is invalid');
  }

  const paymentMethod = paymentMethods.has(payload.paymentMethod) ? payload.paymentMethod : 'Other';
  return {
    type: payload.type,
    category: payload.category.trim(),
    amount,
    date: payload.date,
    paymentMethod,
    description: (payload.description || '').trim(),
    reference: (payload.reference || '').trim(),
    status: payload.status || 'Completed',
  };
};

const persistSyncedTransaction = async (userId, clientId, values, timeZone) => {
  const dateOnlyMatch = /^(\d{4}-\d{2}-\d{2})$/.exec(values.date);
  const date = dateOnlyMatch
    ? getDateBounds(dateOnlyMatch[1], dateOnlyMatch[1], timeZone).start
    : new Date(values.date);
  const update = {
    ...values,
    date,
  };
  const filter = { user: userId, clientId };
  try {
    await Transaction.updateOne(
      filter,
      { $set: update, $setOnInsert: { user: userId, clientId } },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    await Transaction.updateOne(filter, { $set: update }, { runValidators: true });
  }
};

const isSyncValidationError = (error) =>
  error.name === 'ValidationError' ||
  (typeof error.message === 'string' &&
    (error.message.startsWith('Transaction') || error.message.startsWith('This financial')));

const syncSavedTransactions = async (req, res) => {
  try {
    const { transactions } = req.body || {};
    if (!Array.isArray(transactions) || transactions.length > 50) {
      return res.status(400).json({ success: false, message: 'Provide up to 50 transactions per sync request' });
    }
    const prefs = await NotificationPreference.findOne({ userId: req.user.id });
    const timeZone = prefs?.timeZone || getReportTimezone();
    for (const item of transactions) {
      if (!item || typeof item.clientId !== 'string' ||
          !item.clientId.trim() || item.clientId.length > 120) {
        return res.status(400).json({ success: false, message: 'Each transaction requires a valid clientId' });
      }
      const values = normalizeSyncedTransaction(item.transaction);
      await persistSyncedTransaction(req.user.id, item.clientId.trim(), values, timeZone);
    }
    return res.status(200).json({ success: true, synced: transactions.length });
  } catch (error) {
    return res.status(isSyncValidationError(error) ? 400 : 500).json({
      success: false,
      message: isSyncValidationError(error) ? error.message : 'Could not sync transaction data',
    });
  }
};

const syncTransaction = async (req, res) => {
  try {
    const { transaction: transactionPayload, notifyNew = false } = req.body || {};
    if (typeof notifyNew !== 'boolean') {
      return res.status(400).json({ success: false, message: 'notifyNew must be a boolean' });
    }
    if (typeof req.params.clientId !== 'string' || req.params.clientId.length > 120) {
      return res.status(400).json({ success: false, message: 'A valid clientId is required' });
    }
    const values = normalizeSyncedTransaction(transactionPayload);
    const prefs = await NotificationPreference.findOne({ userId: req.user.id });
    const timeZone = prefs?.timeZone || getReportTimezone();
    await persistSyncedTransaction(req.user.id, req.params.clientId, values, timeZone);

    let emailDelivery;
    if (notifyNew && values.status === 'Completed' && values.type === 'Expense') {
      const transaction = await Transaction.findOne({
        user: req.user.id,
        clientId: req.params.clientId,
      });
      const { year, month } = getCalendarMonth(transaction.date, timeZone);
      const { start, end } = getMonthBounds(year, month, timeZone);
      const [aggregate] = await Transaction.aggregate([
        {
          $match: {
            user: req.user._id,
            type: 'Expense',
            status: 'Completed',
            date: { $gte: start, $lt: end },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      emailDelivery = await sendExpenseEmail({
        user: req.user,
        transaction,
        monthlyTotal: aggregate?.total || transaction.amount,
        idempotencyKey: `expense:${req.user._id}:${req.params.clientId}`,
      });
      await checkUserBudgetThreshold(req.user.id);
    } else if (notifyNew && values.status === 'Completed' && values.type === 'Income') {
      const transaction = await Transaction.findOne({
        user: req.user.id,
        clientId: req.params.clientId,
      });
      emailDelivery = await sendIncomeEmail({
        user: req.user,
        transaction,
        idempotencyKey: `income:${req.user._id}:${req.params.clientId}`,
      });
    }
    return res.status(200).json({
      success: true,
      synced: true,
      emailDelivery: emailDelivery || null,
      message: emailDelivery?.success === false
        ? 'Transaction saved, but its email could not be delivered.'
        : 'Transaction synced.',
    });
  } catch (error) {
    return res.status(isSyncValidationError(error) ? 400 : 500).json({
      success: false,
      message: isSyncValidationError(error) ? error.message : 'Could not sync this transaction',
    });
  }
};

const deleteSyncedTransaction = async (req, res) => {
  try {
    const clientId = req.params.clientId;
    if (typeof clientId !== 'string' || clientId.length > 120) {
      return res.status(400).json({ success: false, message: 'A valid clientId is required' });
    }
    const result = await Transaction.deleteOne({ user: req.user.id, clientId });
    return res.status(200).json({ success: true, deleted: result.deletedCount });
  } catch {
    return res.status(500).json({ success: false, message: 'Could not remove the synced transaction' });
  }
};

// @desc Get transactions with filtering
// @route GET /api/transactions
const getTransactions = async (req, res) => {
  try {
    const { type, category, accountId, startDate, endDate, search, limit = 50, page = 1 } = req.query;

    const query = { user: req.user.id };

    if (type && type !== 'All') {
      query.type = type;
    }
    if (category && category !== 'All') {
      query.category = category;
    }
    if (accountId) {
      query.account = accountId;
    }
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(new Date(endDate).setHours(23, 59, 59, 999));
    }
    if (search) {
      query.$or = [
        { description: { $regex: search, $options: 'i' } },
        { reference: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [transactions, total] = await Promise.all([
      Transaction.find(query)
        .populate('account', 'name type')
        .populate('toAccount', 'name type')
        .populate('beneficiary', 'name nickname accountType')
        .populate('loan', 'name type lenderName')
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Transaction.countDocuments(query)
    ]);

    res.status(200).json({
      success: true,
      count: transactions.length,
      total,
      currentPage: Number(page),
      totalPages: Math.ceil(total / Number(limit)),
      data: transactions
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Get single transaction
// @route GET /api/transactions/:id
const getTransactionById = async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ _id: req.params.id, user: req.user.id })
      .populate('account', 'name type')
      .populate('toAccount', 'name type')
      .populate('beneficiary', 'name nickname')
      .populate('loan', 'name type');

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }
    res.status(200).json({ success: true, data: transaction });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Create new transaction
// @route POST /api/transactions
const createTransaction = async (req, res) => {
  try {
    const {
      accountId,
      beneficiaryId,
      loanId,
      type,
      category,
      amount,
      date,
      paymentMethod,
      description,
      reference,
      status
    } = req.body;

    const parsedAmount = Number(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid amount is required' });
    }

    let account = null;
    if (accountId) {
      account = await Account.findOne({ _id: accountId, user: req.user.id });
      if (!account) {
        return res.status(404).json({ success: false, message: 'Account not found' });
      }

      // Check balance if debiting
      const isDebit = ['Expense', 'Loan Payment', 'Beneficiary Payment'].includes(type);
      if (isDebit && account.currentBalance < parsedAmount) {
        return res.status(400).json({
          success: false,
          message: `Insufficient funds in account '${account.name}'. Available: ${account.currentBalance}`
        });
      }

      // Update account balance
      if (['Income', 'Refund'].includes(type)) {
        account.currentBalance += parsedAmount;
      } else if (isDebit) {
        account.currentBalance -= parsedAmount;
      }
      await account.save();
    }

    const transaction = await Transaction.create({
      user: req.user.id,
      account: accountId || undefined,
      beneficiary: beneficiaryId || undefined,
      loan: loanId || undefined,
      type,
      category,
      amount: parsedAmount,
      date: date || new Date(),
      paymentMethod: paymentMethod || 'Bank Transfer',
      description,
      reference: reference || `TXN-${Date.now().toString().slice(-8)}`,
      status: status || 'Completed',
    });

    // Asynchronous Email Notifications & Budget Threshold Checking (non-blocking)
    (async () => {
      try {
        if (type === 'Expense') {
          // Calculate monthly total for the expense email summary
          const timeZone = getReportTimezone();
          const { year, month } = getCalendarMonth(new Date(), timeZone);
          const { start: startOfMonth, end: endOfMonth } = getMonthBounds(year, month, timeZone);

          const agg = await Transaction.aggregate([
            {
              $match: {
                user: req.user._id,
                type: 'Expense',
                date: { $gte: startOfMonth, $lt: endOfMonth },
              },
            },
            { $group: { _id: null, total: { $sum: '$amount' } } },
          ]);
          const monthlyTotal = agg[0]?.total || parsedAmount;

          await sendExpenseEmail({
            user: req.user,
            transaction,
            monthlyTotal,
          });

          // Check if user has crossed 80% or 100% of their monthly budget
          await checkUserBudgetThreshold(req.user.id);
        } else if (type === 'Income') {
          await sendIncomeEmail({
            user: req.user,
            transaction,
          });
        }
      } catch (notifyErr) {
        console.warn('Transaction email notification failed:', notifyErr.message);
      }
    })();

    res.status(201).json({ success: true, data: transaction });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc Get transaction analytics/summary
// @route GET /api/transactions/summary
const getTransactionSummary = async (req, res) => {
  try {
    const stats = await Transaction.aggregate([
      { $match: { user: req.user._id } },
      {
        $group: {
          _id: '$type',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    let income = 0;
    let expense = 0;
    let loanPayment = 0;
    let beneficiaryPayment = 0;
    let transfer = 0;

    stats.forEach(stat => {
      if (stat._id === 'Income' || stat._id === 'Refund') income += stat.totalAmount;
      if (stat._id === 'Expense') expense += stat.totalAmount;
      if (stat._id === 'Loan Payment') loanPayment += stat.totalAmount;
      if (stat._id === 'Beneficiary Payment') beneficiaryPayment += stat.totalAmount;
      if (stat._id === 'Transfer') transfer += stat.totalAmount;
    });

    res.status(200).json({
      success: true,
      summary: {
        totalIncome: income,
        totalExpenses: expense,
        loanPayments: loanPayment,
        beneficiaryPayments: beneficiaryPayment,
        transfers: transfer,
        netBalance: income - (expense + loanPayment + beneficiaryPayment)
      },
      stats
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getTransactions,
  getTransactionById,
  createTransaction,
  getTransactionSummary,
  syncSavedTransactions,
  syncTransaction,
  deleteSyncedTransaction,
};
