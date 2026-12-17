const Wallet = require('../models/Wallet');
const Payment = require('../models/Payment');
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');

/**
 * @desc Get user's current wallet balance
 * @route GET /api/wallet/balance
 * @access Private
 */
const getWalletBalance = async (req, res) => {
  try {
    let wallet = await Wallet.findOne({ userId: req.user.id });

    if (!wallet) {
      wallet = await Wallet.create({
        userId: req.user.id,
        balance: 0,
        currency: 'INR',
        status: 'Active',
      });
    }

    res.status(200).json({
      success: true,
      balance: wallet.balance,
      balanceInPaise: wallet.balanceInPaise,
      currency: wallet.currency,
      status: wallet.status,
      totalDeposited: wallet.totalDeposited,
      totalSpent: wallet.totalSpent,
      totalRefunded: wallet.totalRefunded,
      lastTopupAt: wallet.lastTopupAt,
      lastTransactionAt: wallet.lastTransactionAt,
    });
  } catch (error) {
    console.error('Error fetching wallet balance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve wallet balance',
    });
  }
};

/**
 * @desc Get full wallet details and recent wallet transactions
 * @route GET /api/wallet
 * @access Private
 */
const getWalletDetails = async (req, res) => {
  try {
    let wallet = await Wallet.findOne({ userId: req.user.id });

    if (!wallet) {
      wallet = await Wallet.create({
        userId: req.user.id,
        balance: 0,
        currency: 'INR',
        status: 'Active',
      });
    }

    const [recentTopups, recentTransactions] = await Promise.all([
      Payment.find({ userId: req.user.id, paymentType: 'wallet_topup' })
        .sort({ createdAt: -1 })
        .limit(10),
      Transaction.find({
        user: req.user.id,
        type: { $in: ['Wallet Top-up', 'Wallet Debit', 'Wallet Refund'] },
      })
        .sort({ date: -1 })
        .limit(10),
    ]);

    res.status(200).json({
      success: true,
      wallet,
      recentTopups,
      recentTransactions,
    });
  } catch (error) {
    console.error('Error fetching wallet details:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve wallet details',
    });
  }
};

/**
 * @desc Transfer funds from wallet to a linked bank account
 * @route POST /api/wallet/transfer-to-account
 * @access Private
 */
const transferToAccount = async (req, res) => {
  try {
    const { accountId, amount, notes = 'Transfer from wallet' } = req.body;
    const transferAmount = Number(amount);

    if (!transferAmount || transferAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid transfer amount greater than 0',
      });
    }

    const wallet = await Wallet.findOne({ userId: req.user.id });
    if (!wallet || wallet.balance < transferAmount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient wallet balance for this transfer',
      });
    }

    const account = await Account.findOne({ _id: accountId, user: req.user.id });
    if (!account) {
      return res.status(404).json({
        success: false,
        message: 'Target bank account not found',
      });
    }

    // Deduct from wallet
    wallet.balance = Math.round((wallet.balance - transferAmount) * 100) / 100;
    wallet.totalSpent = Math.round((wallet.totalSpent + transferAmount) * 100) / 100;
    wallet.lastTransactionAt = new Date();
    await wallet.save();

    // Credit to account
    account.currentBalance = Math.round((account.currentBalance + transferAmount) * 100) / 100;
    await account.save();

    // Log transaction
    const transaction = await Transaction.create({
      user: req.user.id,
      account: account._id,
      wallet: wallet._id,
      type: 'Transfer',
      category: 'Wallet Transfer',
      amount: transferAmount,
      date: new Date(),
      paymentMethod: 'Bank Transfer',
      description: `Wallet payout to ${account.name}: ${notes}`,
      status: 'Completed',
    });

    res.status(200).json({
      success: true,
      message: `Successfully transferred ₹${transferAmount} to ${account.name}`,
      wallet,
      account,
      transaction,
    });
  } catch (error) {
    console.error('Error processing wallet transfer:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to process wallet transfer',
    });
  }
};

module.exports = {
  getWalletBalance,
  getWalletDetails,
  transferToAccount,
};
