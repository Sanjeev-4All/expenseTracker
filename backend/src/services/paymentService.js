const crypto = require('crypto');

// Configuration for supported subscription plans
const SUBSCRIPTION_PLANS = {
  Free: {
    id: 'Free',
    name: 'Free Starter',
    amount: 0,
    amountInPaise: 0,
    currency: 'INR',
    interval: 'forever',
    durationDays: null,
    features: [
      'Standard expense and income tracking',
      'Up to 2 accounts (Cash & Bank)',
      'Basic monthly expense charts',
      'Local data backup',
    ],
  },
  'Monthly Premium': {
    id: 'Monthly Premium',
    name: 'Monthly Premium',
    amount: 299,
    amountInPaise: 29900,
    currency: 'INR',
    interval: 'month',
    durationDays: 30,
    features: [
      'Unlimited accounts & money transfers',
      'Loan EMI calculator & amortisation schedules',
      'Beneficiary management & direct payment logs',
      'Export detailed PDF transaction receipts',
      'AI spending insights & custom categories',
      'Real-time cloud database backup',
    ],
  },
  'Yearly Premium': {
    id: 'Yearly Premium',
    name: 'Yearly Premium (Save ~30%)',
    amount: 2499,
    amountInPaise: 249900,
    currency: 'INR',
    interval: 'year',
    durationDays: 365,
    features: [
      'All features included in Monthly Premium',
      'Family multi-user ledger sharing',
      'Advanced financial forecasting & alerts',
      'Priority customer support',
      'Custom invoice branding on receipts',
      'Save over ₹1,000 annually with 2 months free',
    ],
  },
};

// Check if Razorpay SDK is available
let Razorpay;
try {
  Razorpay = require('razorpay');
} catch (e) {
  Razorpay = null;
}

/**
 * Initialize Razorpay instance if keys are configured
 */
const getRazorpayInstance = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (
    Razorpay &&
    keyId &&
    keySecret &&
    !/your_|mock|placeholder/i.test(keyId) &&
    !/your_|mock|placeholder/i.test(keySecret)
  ) {
    return new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
  }
  return null;
};

/**
 * Create an order via Razorpay API or Sandbox fallback
 * Supports both Wallet Top-ups (custom amount) and Subscription Plans
 */
const createGatewayOrder = async ({
  amount,
  planId,
  paymentType = 'wallet_topup',
  userId,
  userEmail,
  userName,
}) => {
  let finalAmount = 0;
  let finalAmountInPaise = 0;
  let currency = 'INR';
  let planName = 'Wallet Top-up';

  if (paymentType === 'subscription' && planId) {
    const plan = SUBSCRIPTION_PLANS[planId];
    if (!plan) {
      throw new Error(`Invalid plan selected: ${planId}`);
    }
    if (plan.amount === 0) {
      throw new Error('Free plan does not require a payment order.');
    }
    finalAmount = plan.amount;
    finalAmountInPaise = plan.amountInPaise;
    currency = plan.currency;
    planName = plan.id;
  } else {
    // Wallet top-up
    const parsedAmount = Number(amount);
    if (!parsedAmount || isNaN(parsedAmount) || parsedAmount < 1) {
      throw new Error('Top-up amount must be at least ₹1.00');
    }
    if (parsedAmount > 100000) {
      throw new Error('Top-up amount cannot exceed ₹100,000 per transaction');
    }
    finalAmount = Math.round(parsedAmount * 100) / 100;
    finalAmountInPaise = Math.round(finalAmount * 100);
    planName = 'Wallet Top-up';
  }

  const receipt = `RCPT_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const rzp = getRazorpayInstance();

  if (rzp) {
    try {
      const order = await rzp.orders.create({
        amount: finalAmountInPaise,
        currency,
        receipt: receipt.slice(0, 40),
        notes: {
          paymentType,
          plan: planName,
          userId: userId ? userId.toString() : '',
          userEmail: userEmail || '',
          userName: userName || '',
        },
      });

      return {
        orderId: order.id,
        amount: finalAmount,
        amountInPaise: finalAmountInPaise,
        currency,
        receiptNumber: receipt,
        gateway: 'razorpay',
        keyId: process.env.RAZORPAY_KEY_ID,
        isSandbox: false,
        plan: planName,
        paymentType,
      };
    } catch (error) {
      console.error('Razorpay API order creation failed, using sandbox fallback:', error.message);
      if (process.env.NODE_ENV === 'production') {
        throw new Error('Payment provider is unavailable. Please try again later.');
      }
    }
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('Payment provider credentials are not configured.');
  }

  // Fallback to secure Sandbox Order mode for testing & demo without live keys
  const sandboxOrderId = `order_sb_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  return {
    orderId: sandboxOrderId,
    amount: finalAmount,
    amountInPaise: finalAmountInPaise,
    currency,
    receiptNumber: receipt,
    gateway: 'sandbox',
    keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_mock_sandbox_key',
    isSandbox: true,
    plan: planName,
    paymentType,
  };
};

/**
 * Verify Razorpay payment signature
 * Razorpay formula: HMAC_SHA256(order_id + "|" + payment_id, key_secret) === signature
 */
const verifyPaymentSignature = ({ orderId, paymentId, signature, gateway }) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  // Sandbox simulation signature support for seamless dev testing
  if (gateway === 'sandbox' && process.env.NODE_ENV !== 'production' &&
      orderId && orderId.startsWith('order_sb_') && paymentId && signature) {
    const expectedSandboxSig = crypto
      .createHmac('sha256', keySecret || 'mock_sandbox_secret')
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (signature === 'sandbox_verified_sig' || safeCompareHex(signature, expectedSandboxSig)) {
      return true;
    }
  }

  if (!keySecret || /your_|mock|placeholder/i.test(keySecret) || !orderId || !paymentId || !signature) return false;

  const generatedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  return safeCompareHex(signature, generatedSignature);
};

const safeCompareHex = (provided, expected) => {
  if (typeof provided !== 'string' || !/^[a-f\d]{64}$/i.test(provided)) return false;
  const providedBuffer = Buffer.from(provided, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  return providedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(providedBuffer, expectedBuffer);
};

/**
 * Verify Webhook Signature using raw body
 */
const verifyWebhookSignature = (bodyString, receivedSignature) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret || /your_|mock|placeholder/i.test(webhookSecret) ||
      typeof receivedSignature !== 'string') return false;

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(bodyString)
    .digest('hex');

  return safeCompareHex(receivedSignature, expectedSignature);
};

/**
 * Issue refund via Razorpay API or Sandbox fallback
 */
const processGatewayRefund = async ({ paymentId, amountInPaise, notes = {} }) => {
  const rzp = getRazorpayInstance();

  if (rzp && !paymentId.startsWith('pay_sb_')) {
    try {
      const options = {};
      if (amountInPaise) options.amount = amountInPaise;
      if (notes) options.notes = notes;

      const refund = await rzp.payments.refund(paymentId, options);
      return {
        refundId: refund.id,
        status: refund.status || 'processed',
        raw: refund,
      };
    } catch (err) {
      console.error('Razorpay refund API call failed:', err.message);
      throw new Error(`Gateway Refund Error: ${err.message}`);
    }
  }

  // Sandbox Mock Refund
  const mockRefundId = `rfnd_sb_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  return {
    refundId: mockRefundId,
    status: 'processed',
    raw: { id: mockRefundId, payment_id: paymentId, mock: true },
  };
};

module.exports = {
  SUBSCRIPTION_PLANS,
  getRazorpayInstance,
  createGatewayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature,
  processGatewayRefund,
};
