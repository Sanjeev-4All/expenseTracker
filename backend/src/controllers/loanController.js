const Loan = require('../models/Loan');
const Repayment = require('../models/Repayment');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');

// Helper to compute amortization schedule
const generateAmortizationSchedule = (loan, repayments = []) => {
  const P = loan.principalAmount;
  const annualRate = loan.interestRate;
  const N = loan.loanTenure;
  const emi = loan.emiAmount;
  const monthlyRate = annualRate / 1200;

  let balance = P;
  let totalPaidSoFar = loan.amountPaid;
  const schedule = [];

  const startDate = new Date(loan.startDate);
  const now = new Date();

  for (let i = 1; i <= N; i++) {
    const dueDate = new Date(startDate);
    dueDate.setMonth(dueDate.getMonth() + i);

    let interest = 0;
    let principal = 0;

    if (monthlyRate === 0) {
      principal = Math.min(balance, P / N);
      interest = 0;
    } else {
      interest = balance * monthlyRate;
      principal = Math.min(balance, emi - interest);
    }

    balance = Math.max(0, balance - principal);

    // Track payment for this specific installment
    const installmentDue = emi;
    let installmentPaid = 0;
    let status = 'Pending';

    if (totalPaidSoFar >= installmentDue) {
      installmentPaid = installmentDue;
      totalPaidSoFar -= installmentDue;
      status = 'Paid';
    } else if (totalPaidSoFar > 0) {
      installmentPaid = totalPaidSoFar;
      totalPaidSoFar = 0;
      status = 'Pending';
    } else {
      installmentPaid = 0;
      if (dueDate < now) {
        status = 'Overdue';
      } else if (i === 1 || schedule[i - 2]?.status === 'Paid') {
        status = 'Upcoming';
      } else {
        status = 'Pending';
      }
    }

    schedule.push({
      emiNo: i,
      dueDate,
      emi: Math.round(emi * 100) / 100,
      principal: Math.round(principal * 100) / 100,
      interest: Math.round(interest * 100) / 100,
      paid: Math.round(installmentPaid * 100) / 100,
      remaining: Math.round(balance * 100) / 100,
      status
    });
  }

  return schedule;
};

// @desc Get all loans
// @route GET /api/loans
const getLoans = async (req, res) => {
  try {
    const loans = await Loan.find({ user: req.user.id })
      .populate('linkedAccount', 'name type currentBalance')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: loans.length, data: loans });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Get single loan with repayments
// @route GET /api/loans/:id
const getLoanById = async (req, res) => {
  try {
    const loan = await Loan.findOne({ _id: req.params.id, user: req.user.id })
      .populate('linkedAccount', 'name type currentBalance');

    if (!loan) {
      return res.status(404).json({ success: false, message: 'Loan not found' });
    }

    const repayments = await Repayment.find({ loan: loan._id }).sort({ paymentDate: -1 });

    res.status(200).json({
      success: true,
      data: {
        ...loan.toObject(),
        repayments
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Create new loan with automatic calculations
// @route POST /api/loans
const createLoan = async (req, res) => {
  try {
    const {
      name,
      type,
      lenderName,
      principalAmount,
      interestRate,
      loanTenure,
      startDate,
      paymentFrequency = 'Monthly',
      linkedAccountId,
      notes
    } = req.body;

    const P = Number(principalAmount);
    const R = Number(interestRate);
    const N = Number(loanTenure);

    if (!P || P <= 0 || !N || N <= 0 || R < 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid principal amount, tenure (in months), and interest rate are required'
      });
    }

    // Calculate using loan formula
    const calc = Loan.calculateLoanDetails(P, R, N);

    const start = new Date(startDate || Date.now());
    const end = new Date(start);
    end.setMonth(end.getMonth() + N);

    const nextPayment = new Date(start);
    nextPayment.setMonth(nextPayment.getMonth() + 1);

    const loan = await Loan.create({
      user: req.user.id,
      name,
      type,
      lenderName,
      principalAmount: P,
      interestRate: R,
      loanTenure: N,
      startDate: start,
      endDate: end,
      emiAmount: calc.emiAmount,
      paymentFrequency,
      totalInterest: calc.totalInterest,
      totalPayableAmount: calc.totalPayableAmount,
      amountPaid: 0,
      remainingAmount: calc.totalPayableAmount,
      nextPaymentDate: nextPayment,
      status: 'Active',
      linkedAccount: linkedAccountId || undefined,
      notes
    });

    res.status(201).json({ success: true, data: loan });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc Get loan EMI schedule with status filters (All, Paid, Pending, Overdue)
// @route GET /api/loans/:id/schedule
const getLoanSchedule = async (req, res) => {
  try {
    const { filter = 'All' } = req.query;
    const loan = await Loan.findOne({ _id: req.params.id, user: req.user.id });

    if (!loan) {
      return res.status(404).json({ success: false, message: 'Loan not found' });
    }

    const repayments = await Repayment.find({ loan: loan._id });
    const fullSchedule = generateAmortizationSchedule(loan, repayments);

    let filteredSchedule = fullSchedule;
    if (filter && filter !== 'All') {
      filteredSchedule = fullSchedule.filter(row => row.status.toLowerCase() === filter.toLowerCase());
    }

    res.status(200).json({
      success: true,
      loanId: loan._id,
      loanName: loan.name,
      filter,
      totalInstallments: fullSchedule.length,
      schedule: filteredSchedule
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Record a loan repayment (partial or full)
// @route POST /api/loans/:id/repayments
const addRepayment = async (req, res) => {
  try {
    const {
      paymentDate,
      paymentAmount,
      paymentMethod = 'Bank Transfer',
      accountId,
      transactionReference,
      notes
    } = req.body;

    const amount = Number(paymentAmount);
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero' });
    }

    const loan = await Loan.findOne({ _id: req.params.id, user: req.user.id });
    if (!loan) {
      return res.status(404).json({ success: false, message: 'Loan not found' });
    }

    if (amount > loan.remainingAmount + 0.01) {
      return res.status(400).json({
        success: false,
        message: `Payment amount cannot exceed remaining balance of ${loan.remainingAmount}`
      });
    }

    // If source account provided, verify and deduct balance
    let account = null;
    if (accountId) {
      account = await Account.findOne({ _id: accountId, user: req.user.id });
      if (!account) {
        return res.status(404).json({ success: false, message: 'Payment account not found' });
      }
      if (account.currentBalance < amount) {
        return res.status(400).json({
          success: false,
          message: `Insufficient funds in '${account.name}'. Available: ${account.currentBalance}`
        });
      }
      account.currentBalance -= amount;
      await account.save();
    }

    // Split interest vs principal based on amortization
    const monthlyRate = loan.interestRate / 1200;
    const approximateRemainingPrincipal = Math.max(0, loan.principalAmount - (loan.amountPaid * (loan.principalAmount / loan.totalPayableAmount)));
    const interestComponent = Math.min(amount, approximateRemainingPrincipal * monthlyRate);
    const principalComponent = amount - interestComponent;

    // Create repayment record
    const repayment = await Repayment.create({
      loan: loan._id,
      user: req.user.id,
      account: accountId || undefined,
      paymentDate: paymentDate || new Date(),
      paymentAmount: amount,
      principalPaid: Math.round(principalComponent * 100) / 100,
      interestPaid: Math.round(interestComponent * 100) / 100,
      paymentMethod,
      transactionReference: transactionReference || `REP-${Date.now().toString().slice(-6)}`,
      notes
    });

    // Update loan status and balance
    loan.amountPaid += amount;
    loan.remainingAmount = Math.max(0, loan.totalPayableAmount - loan.amountPaid);

    if (loan.remainingAmount <= 0.01) {
      loan.status = 'Paid';
      loan.nextPaymentDate = null;
    } else {
      // Advance next payment date by 1 month
      const currentNext = loan.nextPaymentDate ? new Date(loan.nextPaymentDate) : new Date();
      currentNext.setMonth(currentNext.getMonth() + 1);
      loan.nextPaymentDate = currentNext;
    }
    await loan.save();

    // Create central transaction entry
    await Transaction.create({
      user: req.user.id,
      account: accountId || undefined,
      loan: loan._id,
      type: 'Loan Payment',
      category: 'Loan EMI',
      amount,
      date: repayment.paymentDate,
      paymentMethod,
      description: `EMI payment for ${loan.name} (${loan.lenderName})`,
      reference: repayment.transactionReference,
      status: 'Completed'
    });

    res.status(201).json({
      success: true,
      message: loan.status === 'Paid' ? 'Loan paid in full! Marked as Paid.' : 'Repayment recorded successfully',
      data: repayment,
      updatedLoan: loan
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc Get repayments for loan
// @route GET /api/loans/:id/repayments
const getRepayments = async (req, res) => {
  try {
    const repayments = await Repayment.find({ loan: req.params.id, user: req.user.id })
      .populate('account', 'name type')
      .sort({ paymentDate: -1 });

    res.status(200).json({ success: true, count: repayments.length, data: repayments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Delete repayment
// @route DELETE /api/loans/repayments/:repaymentId
const deleteRepayment = async (req, res) => {
  try {
    const repayment = await Repayment.findOne({ _id: req.params.repaymentId, user: req.user.id });
    if (!repayment) {
      return res.status(404).json({ success: false, message: 'Repayment record not found' });
    }

    const loan = await Loan.findById(repayment.loan);
    if (loan) {
      loan.amountPaid = Math.max(0, loan.amountPaid - repayment.paymentAmount);
      loan.remainingAmount = Math.min(loan.totalPayableAmount, loan.totalPayableAmount - loan.amountPaid);
      if (loan.remainingAmount > 0) {
        loan.status = 'Active';
      }
      await loan.save();
    }

    await repayment.deleteOne();
    res.status(200).json({ success: true, message: 'Repayment deleted and loan balance recalculated' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Delete loan
// @route DELETE /api/loans/:id
const deleteLoan = async (req, res) => {
  try {
    const loan = await Loan.findOne({ _id: req.params.id, user: req.user.id });
    if (!loan) {
      return res.status(404).json({ success: false, message: 'Loan not found' });
    }

    await Repayment.deleteMany({ loan: loan._id });
    await loan.deleteOne();

    res.status(200).json({ success: true, message: 'Loan and its repayment history removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getLoans,
  getLoanById,
  createLoan,
  getLoanSchedule,
  addRepayment,
  getRepayments,
  deleteRepayment,
  deleteLoan
};
