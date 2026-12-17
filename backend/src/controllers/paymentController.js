const Payment      = require('../models/Payment');
const Wallet       = require('../models/Wallet');
const Refund       = require('../models/Refund');
const Transaction  = require('../models/Transaction');
const Subscription = require('../models/Subscription');
const User         = require('../models/User');
const {
  SUBSCRIPTION_PLANS,
  getRazorpayInstance,
  createGatewayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  processGatewayRefund,
} = require('../services/paymentService');
const { sendPaymentConfirmationEmail } = require('../services/emailService');

// ─── Shared response helpers ───────────────────────────────────────────────────

/** true if the caller owns the resource or is an Admin */
const isOwnerOrAdmin = (payment, user) =>
  payment.userId.toString() === user.id.toString() || user.role === 'Admin';

const ok      = (res, data, code = 200)  => res.status(code).json({ success: true,  ...data });
const fail    = (res, message, code = 500) => res.status(code).json({ success: false, message });
const notFound  = (res, msg = 'Not found')  => fail(res, msg, 404);
const forbidden = (res, msg = 'Unauthorized') => fail(res, msg, 403);

/**
 * Helper to ensure a user has an active Wallet document
 */
const getOrCreateWallet = async (userId) => {
  let wallet = await Wallet.findOne({ userId });
  if (!wallet) {
    wallet = await Wallet.create({
      userId,
      balance: 0,
      currency: 'INR',
      status: 'Active',
      totalDeposited: 0,
      totalSpent: 0,
      totalRefunded: 0,
    });
  }
  return wallet;
};

/**
 * @desc Create a payment order for Wallet Top-up or Subscription
 * @route POST /api/payments/create-order
 * @access Private
 */
const createOrder = async (req, res) => {
  try {
    const { amount, plan, paymentType = amount ? 'wallet_topup' : 'subscription' } = req.body;

    // Server-side input validation
    if (paymentType === 'wallet_topup') {
      const numAmount = Number(amount);
      if (!numAmount || isNaN(numAmount) || numAmount < 1) {
        return res.status(400).json({
          success: false,
          message: 'Top-up amount must be a valid positive number of at least ₹1.00',
        });
      }
      if (numAmount > 100000) {
        return res.status(400).json({
          success: false,
          message: 'Top-up amount cannot exceed ₹100,000 per transaction',
        });
      }
    } else if (paymentType === 'subscription') {
      if (!plan || !SUBSCRIPTION_PLANS[plan]) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or missing subscription plan.',
        });
      }
      if (plan === 'Free') {
        return res.status(400).json({
          success: false,
          message: 'Free Starter plan does not require a payment order.',
        });
      }
    }

    const wallet = await getOrCreateWallet(req.user.id);

    // Create Razorpay Order
    const orderData = await createGatewayOrder({
      amount,
      planId: plan,
      paymentType,
      userId: req.user.id,
      userEmail: req.user.email,
      userName: req.user.name,
    });

    // Record Pending Payment in Database
    const payment = await Payment.create({
      userId: req.user.id,
      userEmail: req.user.email,
      userName: req.user.name,
      walletId: wallet._id,
      paymentType,
      gateway: orderData.gateway,
      gatewayOrderId: orderData.orderId,
      plan: orderData.plan,
      amount: orderData.amount,
      amountInPaise: orderData.amountInPaise,
      currency: orderData.currency,
      status: 'Pending',
      receiptNumber: orderData.receiptNumber,
    });

    res.status(201).json({
      success: true,
      orderId: orderData.orderId,
      amount: orderData.amount,
      amountInPaise: orderData.amountInPaise,
      currency: orderData.currency,
      receiptNumber: orderData.receiptNumber,
      keyId: orderData.keyId,
      plan: orderData.plan,
      paymentType: orderData.paymentType,
      isSandbox: orderData.isSandbox,
      paymentId: payment._id,
    });
  } catch (error) {
    console.error('Error creating payment order:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create payment order',
    });
  }
};

/**
 * @desc Verify payment signature and credit wallet or activate subscription
 * @route POST /api/payments/verify
 * @access Private
 */
const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      paymentMethod = 'UPI',
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id) {
      return res.status(400).json({
        success: false,
        message: 'Missing required payment verification parameters (order_id, payment_id)',
      });
    }

    // Locate the payment record
    const payment = await Payment.findOne({ gatewayOrderId: razorpay_order_id });

    if (!payment) return notFound(res, 'No matching payment order found for this transaction');

    // Security: caller must own the payment
    if (!isOwnerOrAdmin(payment, req.user)) {
      return forbidden(res, 'Unauthorized: You cannot verify payment for another account');
    }

    // Idempotency: already processed — return existing record
    if (payment.status === 'Successful') {
      const [wallet, subscription] = await Promise.all([
        Wallet.findOne({ userId: req.user.id }),
        Subscription.findOne({ userId: req.user.id }),
      ]);
      return ok(res, { message: 'Payment was already verified and credited previously', payment, wallet, subscription });
    }

    // Cryptographic Signature Verification
    const isValid = verifyPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
      gateway: payment.gateway,
    });

    if (!isValid) return fail(res, 'Payment verification failed: Invalid HMAC-SHA256 signature detected', 400);

    let verifiedPayment;
    if (payment.gateway === 'razorpay') {
      const razorpay = getRazorpayInstance();
      if (!razorpay) return fail(res, 'Payment provider verification is currently unavailable', 503);

      try {
        verifiedPayment = await razorpay.payments.fetch(razorpay_payment_id);
      } catch (error) {
        console.error('Razorpay payment lookup failed:', error.code || 'PROVIDER_ERROR');
        return res.status(502).json({
          success: false,
          message: 'Could not verify payment status with the payment provider',
        });
      }

      if (
        verifiedPayment.status !== 'captured' ||
        verifiedPayment.order_id !== payment.gatewayOrderId ||
        verifiedPayment.amount !== payment.amountInPaise ||
        String(verifiedPayment.currency).toUpperCase() !== payment.currency
      ) {
        return res.status(400).json({
          success: false,
          message: 'Payment provider could not confirm a captured payment matching this order',
        });
      }
    }

    // Mark Payment Successful
    payment.status = 'Successful';
    payment.gatewayPaymentId = razorpay_payment_id;
    payment.gatewaySignature = razorpay_signature;
    payment.paymentMethod = verifiedPayment?.method || paymentMethod;
    payment.paidAt = verifiedPayment?.created_at
      ? new Date(verifiedPayment.created_at * 1000)
      : new Date();
    payment.errorMessage = null;
    await payment.save();

    let wallet = null;
    let subscription = null;

    // Handle Wallet Top-Up flow
    if (payment.paymentType === 'wallet_topup' || payment.plan === 'Wallet Top-up') {
      wallet = await getOrCreateWallet(payment.userId);

      // Atomic balance increment
      wallet.balance = Math.round((wallet.balance + payment.amount) * 100) / 100;
      wallet.totalDeposited = Math.round((wallet.totalDeposited + payment.amount) * 100) / 100;
      wallet.lastTopupAt = new Date();
      wallet.lastTransactionAt = new Date();
      await wallet.save();

      // Record in expense tracker transaction ledger
      // Notice: Kept as 'Wallet Top-up', NOT income, to keep bank balances accurate!
      try {
        await Transaction.create({
          user: payment.userId,
          payment: payment._id,
          wallet: wallet._id,
          type: 'Wallet Top-up',
          category: 'Wallet Top-up',
          amount: payment.amount,
          date: new Date(),
          paymentMethod: paymentMethod === 'upi' ? 'UPI' : (paymentMethod === 'card' ? 'Credit Card' : 'Net Banking'),
          description: `Wallet top-up via Razorpay (${razorpay_payment_id})`,
          reference: razorpay_payment_id,
          status: 'Completed',
        });
      } catch (txErr) {
        console.warn('Could not record Transaction ledger entry for topup:', txErr.message);
      }
    } else if (payment.paymentType === 'subscription') {
      // Handle Subscription flow
      const planConfig = SUBSCRIPTION_PLANS[payment.plan];
      const durationDays = planConfig ? planConfig.durationDays || 30 : 30;
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + durationDays);

      subscription = await Subscription.findOne({ userId: req.user.id });
      if (subscription) {
        subscription.plan = payment.plan;
        subscription.status = 'active';
        subscription.startDate = new Date();
        subscription.expiryDate = expiryDate;
        subscription.autoRenew = true;
        subscription.lastPaymentId = payment._id;
        subscription.features = planConfig ? planConfig.features : [];
        await subscription.save();
      } else {
        subscription = await Subscription.create({
          userId: req.user.id,
          plan: payment.plan,
          status: 'active',
          startDate: new Date(),
          expiryDate: expiryDate,
          autoRenew: true,
          lastPaymentId: payment._id,
          features: planConfig ? planConfig.features : [],
        });
      }
    }

    // Dispatch Payment Confirmation Email asynchronously
    sendPaymentConfirmationEmail({
      user: req.user,
      payment,
      walletBalance: wallet?.balance,
    }).catch((err) => {
      console.warn('Payment confirmation email failed:', err.message);
    });

    res.status(200).json({
      success: true,
      message: payment.paymentType === 'wallet_topup'
        ? `Payment verified! ₹${payment.amount} has been safely credited to your wallet.`
        : 'Payment verified successfully! Subscription activated.',
      payment,
      wallet,
      subscription,
    });
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error during payment verification',
    });
  }
};

/**
 * @desc Get logged-in user's payment history
 * @route GET /api/payments/history
 * @access Private
 */
const getPaymentHistory = async (req, res) => {
  try {
    const { status, search, type, limit = 20, page = 1 } = req.query;

    const query = { userId: req.user.id };

    if (status && status !== 'all') {
      query.status = status;
    }

    if (type && type !== 'all') {
      query.paymentType = type;
    }

    if (search) {
      query.$or = [
        { gatewayOrderId: { $regex: search, $options: 'i' } },
        { gatewayPaymentId: { $regex: search, $options: 'i' } },
        { receiptNumber: { $regex: search, $options: 'i' } },
        { plan: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const [payments, total] = await Promise.all([
      Payment.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      Payment.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      count: payments.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum) || 1,
      payments,
    });
  } catch (error) {
    console.error('Error fetching payment history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve payment history',
    });
  }
};

/**
 * @desc Get single payment by ID
 * @route GET /api/payments/:id
 * @access Private
 */
const getPaymentById = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);

    if (!payment) return notFound(res, 'Payment record not found');
    if (!isOwnerOrAdmin(payment, req.user)) {
      return forbidden(res, 'Unauthorized: You cannot access this payment record');
    }

    ok(res, { payment });
  } catch (error) {
    console.error('Error fetching payment by ID:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve payment details',
    });
  }
};

/**
 * @desc Process refund for a payment
 * @route POST /api/payments/refund or POST /api/payments/:id/refund
 * @access Private (Admin or authorized)
 */
const refundPayment = async (req, res) => {
  try {
    const paymentId = req.params.id || req.body.paymentId;
    const { reason = 'Customer refund requested', amount } = req.body;

    if (!paymentId) {
      return res.status(400).json({
        success: false,
        message: 'Payment ID is required to process a refund',
      });
    }

    const payment = await Payment.findById(paymentId);
    if (!payment) return notFound(res, 'Payment not found');
    if (!isOwnerOrAdmin(payment, req.user)) {
      return forbidden(res, 'Not authorized to process refunds for this payment');
    }
    if (payment.status !== 'Successful') {
      return fail(res, `Cannot refund payment with status: ${payment.status}`, 400);
    }

    const refundAmount = amount ? Number(amount) : payment.amount;
    const refundAmountInPaise = Math.round(refundAmount * 100);

    // Call Gateway Refund (Razorpay API or mock sandbox)
    const gatewayRefund = await processGatewayRefund({
      paymentId: payment.gatewayPaymentId || `pay_sb_${payment._id}`,
      amountInPaise: refundAmountInPaise,
      notes: { reason, refundedBy: req.user.id },
    });

    // Create Refund Document in MongoDB
    const refundDoc = await Refund.create({
      paymentId: payment._id,
      userId: payment.userId,
      walletId: payment.walletId,
      gatewayRefundId: gatewayRefund.refundId,
      gatewayPaymentId: payment.gatewayPaymentId,
      gatewayOrderId: payment.gatewayOrderId,
      amount: refundAmount,
      amountInPaise: refundAmountInPaise,
      currency: payment.currency,
      reason,
      status: 'Processed',
      processedBy: req.user.id,
      gatewayResponse: gatewayRefund.raw,
    });

    // Update Payment status
    payment.status = 'Refunded';
    payment.refundDetails = {
      refundId: gatewayRefund.refundId,
      refundAmount,
      refundAmountInPaise,
      reason,
      refundedAt: new Date(),
      refundedBy: req.user.id,
    };
    await payment.save();

    // If it was a wallet top-up, adjust wallet balance safely
    if (payment.paymentType === 'wallet_topup' || payment.plan === 'Wallet Top-up') {
      const wallet = await Wallet.findOne({ userId: payment.userId });
      if (wallet) {
        wallet.balance = Math.max(0, Math.round((wallet.balance - refundAmount) * 100) / 100);
        wallet.totalRefunded = Math.round((wallet.totalRefunded + refundAmount) * 100) / 100;
        wallet.lastTransactionAt = new Date();
        await wallet.save();

        // Create transaction entry for wallet refund
        try {
          await Transaction.create({
            user: payment.userId,
            payment: payment._id,
            wallet: wallet._id,
            type: 'Wallet Refund',
            category: 'Refund',
            amount: refundAmount,
            date: new Date(),
            paymentMethod: payment.paymentMethod || 'Bank Transfer',
            description: `Refund for payment ${payment.gatewayPaymentId || payment._id}: ${reason}`,
            reference: gatewayRefund.refundId,
            status: 'Completed',
          });
        } catch (e) {
          console.warn('Could not record Transaction for refund:', e.message);
        }
      }
    } else if (payment.paymentType === 'subscription') {
      // Reset subscription to Free
      const subscription = await Subscription.findOne({ userId: payment.userId });
      if (subscription) {
        subscription.plan = 'Free';
        subscription.status = 'cancelled';
        subscription.autoRenew = false;
        subscription.cancellationDate = new Date();
        subscription.cancellationReason = `Refunded: ${reason}`;
        await subscription.save();
      }
    }

    res.status(200).json({
      success: true,
      message: `Refund of ₹${refundAmount} processed successfully`,
      refund: refundDoc,
      payment,
    });
  } catch (error) {
    console.error('Error processing refund:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Server error processing refund',
    });
  }
};

/**
 * @desc Webhook handler for asynchronous gateway notifications
 * @route POST /api/payments/webhook
 * @access Public (cryptographically signed by Razorpay)
 */
const handleWebhook = async (req, res) => {
  try {
    const rawBody = req.rawBody ? req.rawBody.toString() : '';
    const signature = req.headers['x-razorpay-signature'];

    if (!rawBody || !process.env.RAZORPAY_WEBHOOK_SECRET) {
      return res.status(503).json({
        status: 'error',
        message: 'Webhook signature verification is not configured',
      });
    }
    if (!verifyWebhookSignature(rawBody, signature)) {
      console.warn('Webhook received with invalid signature');
      return res.status(400).json({ status: 'Invalid signature' });
    }

    const eventData = req.body;
    const event = eventData.event;
    console.log(`Razorpay webhook received: ${event}`);

    // Process event types
    if (event === 'payment.captured' || event === 'order.paid') {
      const paymentEntity = eventData.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id;
      const paymentId = paymentEntity?.id;

      if (orderId) {
        const payment = await Payment.findOne({ gatewayOrderId: orderId });
        if (
          payment &&
          (paymentEntity?.amount !== payment.amountInPaise ||
            String(paymentEntity?.currency).toUpperCase() !== payment.currency)
        ) {
          return res.status(400).json({ status: 'Invalid payment amount or currency' });
        }
        if (payment && payment.status !== 'Successful') {
          payment.status = 'Successful';
          payment.gatewayPaymentId = paymentId;
          payment.paymentMethod = paymentEntity?.method || 'card';
          payment.paidAt = paymentEntity?.created_at
            ? new Date(paymentEntity.created_at * 1000)
            : new Date();
          payment.webhookEvents.push({
            event,
            receivedAt: new Date(),
            payloadSummary: { id: paymentId, amount: paymentEntity?.amount },
          });
          await payment.save();

          // Credit wallet if top-up
          if (payment.paymentType === 'wallet_topup' || payment.plan === 'Wallet Top-up') {
            const wallet = await getOrCreateWallet(payment.userId);
            wallet.balance = Math.round((wallet.balance + payment.amount) * 100) / 100;
            wallet.totalDeposited = Math.round((wallet.totalDeposited + payment.amount) * 100) / 100;
            wallet.lastTopupAt = new Date();
            await wallet.save();
          }
        }

        if (payment?.status === 'Successful') {
          const [user, wallet] = await Promise.all([
            User.findById(payment.userId),
            payment.walletId ? Wallet.findById(payment.walletId) : null,
          ]);
          if (user) {
            sendPaymentConfirmationEmail({
              user,
              payment,
              walletBalance: wallet?.balance,
            }).catch(() => {
              console.warn('Payment confirmation email dispatch failed after verified webhook');
            });
          }
        }
      }
    } else if (event === 'payment.failed') {
      const paymentEntity = eventData.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id;

      if (orderId) {
        const payment = await Payment.findOne({ gatewayOrderId: orderId });
        if (payment && payment.status === 'Pending') {
          payment.status = 'Failed';
          payment.errorMessage = paymentEntity?.error_description || 'Payment failed';
          payment.webhookEvents.push({
            event,
            receivedAt: new Date(),
            payloadSummary: { error: paymentEntity?.error_description },
          });
          await payment.save();
        }
      }
    } else if (event === 'refund.processed') {
      const refundEntity = eventData.payload?.refund?.entity;
      const paymentId = refundEntity?.payment_id;

      if (paymentId) {
        const payment = await Payment.findOne({ gatewayPaymentId: paymentId });
        if (payment && payment.status !== 'Refunded') {
          payment.status = 'Refunded';
          payment.refundDetails = {
            refundId: refundEntity.id,
            refundAmount: refundEntity.amount / 100,
            refundedAt: new Date(),
          };
          payment.webhookEvents.push({
            event,
            receivedAt: new Date(),
            payloadSummary: { refundId: refundEntity.id },
          });
          await payment.save();
        }
      }
    }

    res.status(200).json({ status: 'ok', received: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({ status: 'error', message: error.message });
  }
};

/**
 * @desc Get admin payment metrics and list
 * @route GET /api/admin/payments
 * @access Private (Admin only)
 */
const getAdminPayments = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 20 } = req.query;

    const query = {};
    if (status && status !== 'all') {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { gatewayOrderId: { $regex: search, $options: 'i' } },
        { gatewayPaymentId: { $regex: search, $options: 'i' } },
        { receiptNumber: { $regex: search, $options: 'i' } },
        { userEmail: { $regex: search, $options: 'i' } },
        { userName: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 20;
    const skip = (pageNum - 1) * limitNum;

    const [payments, total, allStats] = await Promise.all([
      Payment.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      Payment.countDocuments(query),
      Payment.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            volume: { $sum: '$amount' },
          },
        },
      ]),
    ]);

    const stats = {
      totalVolume: 0,
      successfulCount: 0,
      pendingCount: 0,
      failedCount: 0,
      refundedCount: 0,
      refundVolume: 0,
    };

    allStats.forEach((s) => {
      if (s._id === 'Successful') {
        stats.successfulCount = s.count;
        stats.totalVolume = s.volume;
      } else if (s._id === 'Pending') {
        stats.pendingCount = s.count;
      } else if (s._id === 'Failed') {
        stats.failedCount = s.count;
      } else if (s._id === 'Refunded') {
        stats.refundedCount = s.count;
        stats.refundVolume = s.volume;
      }
    });

    res.status(200).json({
      success: true,
      stats,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum) || 1,
      payments,
    });
  } catch (error) {
    console.error('Error fetching admin payments:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve admin payment dashboard',
    });
  }
};

module.exports = {
  getOrCreateWallet,
  createOrder,
  verifyPayment,
  getPaymentHistory,
  getPaymentById,
  refundPayment,
  handleWebhook,
  getAdminPayments,
};
