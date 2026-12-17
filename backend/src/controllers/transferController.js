const mongoose = require('mongoose');
const Account = require('../models/Account');
const Transaction = require('../models/Transaction');

// @desc Transfer money between accounts
// @route POST /api/transfers
const transferMoney = async (req, res) => {
  const {
    fromAccountId,
    toAccountId,
    amount,
    date,
    paymentMethod = 'Bank Transfer',
    description
  } = req.body;

  const parsedAmount = Number(amount);
  if (!parsedAmount || parsedAmount <= 0) {
    return res.status(400).json({ success: false, message: 'Transfer amount must be greater than zero' });
  }

  if (fromAccountId === toAccountId) {
    return res.status(400).json({ success: false, message: 'Source and destination accounts must be different' });
  }

  // Attempt using mongoose session if supported
  let session = null;
  let useSession = true;

  try {
    session = await mongoose.startSession();
    session.startTransaction();
  } catch (sessErr) {
    useSession = false;
  }

  try {
    const fromAccount = await Account.findOne({ _id: fromAccountId, user: req.user.id }).session(useSession ? session : null);
    const toAccount = await Account.findOne({ _id: toAccountId, user: req.user.id }).session(useSession ? session : null);

    if (!fromAccount) {
      if (useSession) await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Source account not found' });
    }

    if (!toAccount) {
      if (useSession) await session.abortTransaction();
      return res.status(404).json({ success: false, message: 'Destination account not found' });
    }

    if (fromAccount.currentBalance < parsedAmount) {
      if (useSession) await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: `Insufficient balance in source account '${fromAccount.name}'. Available: ${fromAccount.currentBalance}`
      });
    }

    // Deduct from source and add to destination
    fromAccount.currentBalance -= parsedAmount;
    toAccount.currentBalance += parsedAmount;

    await fromAccount.save(useSession ? { session } : {});
    await toAccount.save(useSession ? { session } : {});

    const reference = `TRF-${Date.now().toString().slice(-8)}`;

    // Create central transfer transaction
    const transaction = await Transaction.create(
      [
        {
          user: req.user.id,
          account: fromAccount._id,
          toAccount: toAccount._id,
          type: 'Transfer',
          category: 'Account Transfer',
          amount: parsedAmount,
          date: date || new Date(),
          paymentMethod,
          description: description || `Transfer from ${fromAccount.name} to ${toAccount.name}`,
          reference,
          status: 'Completed'
        }
      ],
      useSession ? { session } : {}
    );

    if (useSession) {
      await session.commitTransaction();
      session.endSession();
    }

    res.status(201).json({
      success: true,
      message: `Successfully transferred ${parsedAmount} from ${fromAccount.name} to ${toAccount.name}`,
      reference,
      data: {
        fromAccount: { id: fromAccount._id, name: fromAccount.name, balance: fromAccount.currentBalance },
        toAccount: { id: toAccount._id, name: toAccount.name, balance: toAccount.currentBalance },
        transaction: transaction[0] || transaction
      }
    });
  } catch (error) {
    if (useSession && session) {
      await session.abortTransaction();
      session.endSession();
    }
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  transferMoney
};
