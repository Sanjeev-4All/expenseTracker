const Beneficiary = require('../models/Beneficiary');
const BeneficiaryPayment = require('../models/BeneficiaryPayment');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');

// @desc Get all beneficiaries with masked sensitive info
// @route GET /api/beneficiaries
const getBeneficiaries = async (req, res) => {
  try {
    const beneficiaries = await Beneficiary.find({ user: req.user.id }).sort({ createdAt: -1 });

    const safeList = beneficiaries.map(b => {
      const obj = b.toObject();
      obj.accountNumber = b.maskedAccountNumber || (b.accountLast4 ? `****${b.accountLast4}` : undefined);
      return obj;
    });

    res.status(200).json({ success: true, count: safeList.length, data: safeList });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Get single beneficiary
// @route GET /api/beneficiaries/:id
const getBeneficiaryById = async (req, res) => {
  try {
    const beneficiary = await Beneficiary.findOne({ _id: req.params.id, user: req.user.id });
    if (!beneficiary) {
      return res.status(404).json({ success: false, message: 'Beneficiary not found' });
    }

    const payments = await BeneficiaryPayment.find({ beneficiary: beneficiary._id }).sort({ paymentDate: -1 });

    const obj = beneficiary.toObject();
    obj.accountNumber = beneficiary.maskedAccountNumber || (beneficiary.accountLast4 ? `****${beneficiary.accountLast4}` : undefined);

    res.status(200).json({
      success: true,
      data: {
        ...obj,
        payments
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Create new beneficiary
// @route POST /api/beneficiaries
const createBeneficiary = async (req, res) => {
  try {
    const {
      name,
      accountType,
      bankName,
      accountHolderName,
      accountNumber,
      ifscCode,
      upiId,
      phoneNumber,
      email,
      nickname,
      category,
      notes
    } = req.body;

    if (!name || !accountType) {
      return res.status(400).json({ success: false, message: 'Name and account type are required' });
    }

    let accountLast4 = '';
    if (accountNumber) {
      const cleanNum = accountNumber.toString().replace(/\s+/g, '');
      if (cleanNum.length >= 4) {
        accountLast4 = cleanNum.slice(-4);
      }
    }

    const beneficiary = await Beneficiary.create({
      user: req.user.id,
      name,
      accountType,
      bankName,
      accountHolderName,
      accountNumber: accountNumber ? `CONFIDENTIAL_${accountLast4}` : undefined,
      accountLast4: accountLast4 || undefined,
      ifscCode: ifscCode ? ifscCode.toUpperCase().trim() : undefined,
      upiId: upiId ? upiId.toLowerCase().trim() : undefined,
      phoneNumber,
      email,
      nickname,
      category: category || 'General',
      notes
    });

    const safeResponse = beneficiary.toObject();
    safeResponse.accountNumber = beneficiary.maskedAccountNumber || (accountLast4 ? `****${accountLast4}` : undefined);

    res.status(201).json({ success: true, data: safeResponse });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc Update beneficiary
// @route PUT /api/beneficiaries/:id
const updateBeneficiary = async (req, res) => {
  try {
    const beneficiary = await Beneficiary.findOne({ _id: req.params.id, user: req.user.id });
    if (!beneficiary) {
      return res.status(404).json({ success: false, message: 'Beneficiary not found' });
    }

    const fields = ['name', 'accountType', 'bankName', 'accountHolderName', 'upiId', 'phoneNumber', 'email', 'nickname', 'category', 'status', 'notes'];
    fields.forEach(field => {
      if (req.body[field] !== undefined) beneficiary[field] = req.body[field];
    });

    if (req.body.ifscCode) {
      beneficiary.ifscCode = req.body.ifscCode.toUpperCase().trim();
    }

    if (req.body.accountNumber) {
      const cleanNum = req.body.accountNumber.toString().replace(/\s+/g, '');
      if (cleanNum.length >= 4) {
        beneficiary.accountLast4 = cleanNum.slice(-4);
      }
    }

    await beneficiary.save();

    const safeResponse = beneficiary.toObject();
    safeResponse.accountNumber = beneficiary.maskedAccountNumber || (beneficiary.accountLast4 ? `****${beneficiary.accountLast4}` : undefined);

    res.status(200).json({ success: true, data: safeResponse });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc Delete beneficiary
// @route DELETE /api/beneficiaries/:id
const deleteBeneficiary = async (req, res) => {
  try {
    const beneficiary = await Beneficiary.findOne({ _id: req.params.id, user: req.user.id });
    if (!beneficiary) {
      return res.status(404).json({ success: false, message: 'Beneficiary not found' });
    }

    await beneficiary.deleteOne();
    res.status(200).json({ success: true, message: 'Beneficiary deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Pay a beneficiary
// @route POST /api/beneficiaries/:id/pay
const payBeneficiary = async (req, res) => {
  try {
    const {
      amount,
      accountId,
      paymentMethod = 'UPI',
      description,
      category = 'Beneficiary Transfer'
    } = req.body;

    const parsedAmount = Number(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Payment amount must be greater than zero' });
    }

    const beneficiary = await Beneficiary.findOne({ _id: req.params.id, user: req.user.id });
    if (!beneficiary) {
      return res.status(404).json({ success: false, message: 'Beneficiary not found' });
    }

    if (beneficiary.status === 'Blocked') {
      return res.status(400).json({ success: false, message: 'Cannot make payments to a blocked beneficiary' });
    }

    // Deduct from source account
    let account = null;
    if (accountId) {
      account = await Account.findOne({ _id: accountId, user: req.user.id });
      if (!account) {
        return res.status(404).json({ success: false, message: 'Source account not found' });
      }
      if (account.currentBalance < parsedAmount) {
        return res.status(400).json({
          success: false,
          message: `Insufficient balance in '${account.name}'. Available: ${account.currentBalance}`
        });
      }
      account.currentBalance -= parsedAmount;
      await account.save();
    }

    const refNumber = `BEN-${Date.now().toString().slice(-8)}`;

    const payment = await BeneficiaryPayment.create({
      beneficiary: beneficiary._id,
      user: req.user.id,
      account: accountId || undefined,
      amount: parsedAmount,
      paymentDate: new Date(),
      paymentMethod,
      description: description || `Payment to ${beneficiary.name}`,
      referenceNumber: refNumber,
      category,
      status: 'Completed'
    });

    // Create central transaction entry
    await Transaction.create({
      user: req.user.id,
      account: accountId || undefined,
      beneficiary: beneficiary._id,
      type: 'Beneficiary Payment',
      category: beneficiary.category || category,
      amount: parsedAmount,
      date: payment.paymentDate,
      paymentMethod,
      description: payment.description,
      reference: refNumber,
      status: 'Completed'
    });

    res.status(201).json({
      success: true,
      message: `Payment of ${parsedAmount} to ${beneficiary.name} completed successfully`,
      data: payment
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc Get payment history for beneficiary
// @route GET /api/beneficiaries/:id/payments
const getPaymentHistory = async (req, res) => {
  try {
    const payments = await BeneficiaryPayment.find({ beneficiary: req.params.id, user: req.user.id })
      .populate('account', 'name type')
      .sort({ paymentDate: -1 });

    res.status(200).json({ success: true, count: payments.length, data: payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getBeneficiaries,
  getBeneficiaryById,
  createBeneficiary,
  updateBeneficiary,
  deleteBeneficiary,
  payBeneficiary,
  getPaymentHistory
};
