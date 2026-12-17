const Account = require('../models/Account');
const Transaction = require('../models/Transaction');

// @desc Get all accounts for user
// @route GET /api/accounts
const getAccounts = async (req, res) => {
  try {
    const accounts = await Account.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: accounts.length,
      data: accounts
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Get single account
// @route GET /api/accounts/:id
const getAccountById = async (req, res) => {
  try {
    const account = await Account.findOne({ _id: req.params.id, user: req.user.id });
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    res.status(200).json({ success: true, data: account });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc Create new account
// @route POST /api/accounts
const createAccount = async (req, res) => {
  try {
    const { name, type, openingBalance, currency, institutionName, accountNumberMasked, notes } = req.body;

    const opBal = Number(openingBalance) || 0;

    const account = await Account.create({
      user: req.user.id,
      name,
      type,
      openingBalance: opBal,
      currentBalance: opBal,
      currency: currency || '₹',
      institutionName,
      accountNumberMasked,
      notes,
    });

    // Optionally create an opening balance transaction
    if (opBal > 0) {
      await Transaction.create({
        user: req.user.id,
        account: account._id,
        type: 'Income',
        category: 'Opening Balance',
        amount: opBal,
        date: new Date(),
        description: `Opening balance for ${account.name}`,
        reference: `OB-${account._id.toString().slice(-6).toUpperCase()}`,
        status: 'Completed'
      });
    }

    res.status(201).json({ success: true, data: account });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc Update account
// @route PUT /api/accounts/:id
const updateAccount = async (req, res) => {
  try {
    const { name, type, status, notes, institutionName, currency } = req.body;
    let account = await Account.findOne({ _id: req.params.id, user: req.user.id });

    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    account.name = name || account.name;
    account.type = type || account.type;
    account.status = status || account.status;
    account.notes = notes !== undefined ? notes : account.notes;
    account.institutionName = institutionName !== undefined ? institutionName : account.institutionName;
    account.currency = currency || account.currency;

    await account.save();
    res.status(200).json({ success: true, data: account });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// @desc Delete account
// @route DELETE /api/accounts/:id
const deleteAccount = async (req, res) => {
  try {
    const account = await Account.findOne({ _id: req.params.id, user: req.user.id });
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    await account.deleteOne();
    res.status(200).json({ success: true, message: 'Account removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getAccounts,
  getAccountById,
  createAccount,
  updateAccount,
  deleteAccount,
};
