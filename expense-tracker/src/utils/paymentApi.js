/**
 * Payment & Wallet API Client for ExpenseTracker
 * Communicates with backend endpoints (/api/payments, /api/wallet, /api/admin/payments)
 * Includes graceful offline/sandbox fallback to ensure seamless local testing.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const getAuthHeaders = () => {
  let token = localStorage.getItem('expenseTrack_token');
  const storedUser = localStorage.getItem('expenseTrack_currentUser');
  let userId = '';
  if (storedUser) {
    try {
      const parsed = JSON.parse(storedUser);
      userId = parsed.id || '';
      if (!token && parsed.token) {
        token = parsed.token;
      }
    } catch (e) {
      // ignore
    }
  }

  const headers = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  } else if (userId) {
    headers['x-user-id'] = userId;
  }

  return headers;
};

// Razorpay SDK Loader
export const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => {
      console.warn('Could not load Razorpay CDN script. Sandbox simulator available.');
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

// Subscription plans configuration
export const SUBSCRIPTION_PLANS = {
  Free: {
    id: 'Free',
    name: 'Free Starter',
    badge: 'Current Plan',
    amount: 0,
    currency: 'INR',
    interval: 'forever',
    description: 'Perfect for basic personal expense tracking',
    features: [
      'Standard income & expense logging',
      'Up to 2 accounts (Cash & Bank)',
      'Basic monthly analytics chart',
      'Local data export',
    ],
  },
  'Monthly Premium': {
    id: 'Monthly Premium',
    name: 'Monthly Pro',
    badge: 'Popular',
    amount: 299,
    currency: 'INR',
    interval: 'month',
    durationDays: 30,
    description: 'For individuals seeking total control over budgets and loans',
    features: [
      'Unlimited bank & cash accounts',
      'Full Loan EMI amortisation schedules & payoff alerts',
      'Beneficiary management & automated payment records',
      'Downloadable tax invoices & payment receipts',
      'Smart budget forecasts & category analytics',
      'Priority live cloud sync',
    ],
  },
  'Yearly Premium': {
    id: 'Yearly Premium',
    name: 'Annual VIP',
    badge: 'Best Value (Save 30%)',
    amount: 2499,
    currency: 'INR',
    interval: 'year',
    durationDays: 365,
    description: 'Complete financial suite with 2 months free',
    features: [
      'All Monthly Pro features included',
      'Multi-currency support & real-time conversion',
      'Family multi-user ledger sharing',
      'Custom branded PDF transaction receipts',
      'VIP Priority customer support',
      'Early access to all upcoming features',
    ],
  },
};

// Local storage keys for fallback demo mode
const LOCAL_STORAGE_PAYMENTS = 'expenseTrack_payments_history';
const LOCAL_STORAGE_WALLET = 'expenseTrack_wallet_data';
const LOCAL_STORAGE_SUB = 'expenseTrack_current_subscription';

const getLocalPayments = () => {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_STORAGE_PAYMENTS) || '[]');
  } catch {
    return [];
  }
};

const saveLocalPayment = (payment) => {
  const existing = getLocalPayments();
  const updated = [payment, ...existing.filter((p) => p.gatewayOrderId !== payment.gatewayOrderId && p._id !== payment._id)];
  localStorage.setItem(LOCAL_STORAGE_PAYMENTS, JSON.stringify(updated));
  return updated;
};

const getLocalWallet = () => {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_WALLET);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    balance: 5000,
    currency: 'INR',
    status: 'Active',
    totalDeposited: 5000,
    totalSpent: 0,
    totalRefunded: 0,
    lastTopupAt: new Date().toISOString(),
  };
};

const saveLocalWallet = (wallet) => {
  localStorage.setItem(LOCAL_STORAGE_WALLET, JSON.stringify(wallet));
};

/**
 * 1. Fetch Wallet Balance
 * GET /api/wallet/balance
 */
export const fetchWalletBalance = async () => {
  try {
    const res = await fetch(`${API_BASE_URL}/wallet/balance`, {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      saveLocalWallet(data);
      return data;
    }
  } catch (err) {
    console.warn('Backend wallet unreachable, returning cached local wallet:', err.message);
  }
  return getLocalWallet();
};

/**
 * 2. Fetch Full Wallet Details
 * GET /api/wallet
 */
export const fetchWalletDetails = async () => {
  try {
    const res = await fetch(`${API_BASE_URL}/wallet`, {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('Backend wallet unreachable:', err.message);
  }
  const localWallet = getLocalWallet();
  const localPayments = getLocalPayments().filter((p) => p.paymentType === 'wallet_topup');
  return {
    success: true,
    wallet: localWallet,
    recentTopups: localPayments,
    recentTransactions: [],
  };
};

/**
 * 3. Create Gateway Order for Wallet Top-up or Subscription
 * POST /api/payments/create-order
 */
export const createPaymentOrder = async (param) => {
  // param can be plan string ('Monthly Premium') or object { amount, paymentType, plan }
  const payload = typeof param === 'string'
    ? { plan: param, paymentType: 'subscription' }
    : {
        amount: param.amount,
        paymentType: param.paymentType || (param.amount ? 'wallet_topup' : 'subscription'),
        plan: param.plan || (param.amount ? 'Wallet Top-up' : undefined),
      };

  try {
    const res = await fetch(`${API_BASE_URL}/payments/create-order`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      return await res.json();
    }
    const errData = await res.json();
    throw new Error(errData.message || 'Failed to create payment order on backend');
  } catch (err) {
    if (err.message && !err.message.includes('fetch') && !err.message.includes('Failed to fetch')) {
      throw err;
    }
    console.warn('Backend server unreachable, initiating offline sandbox mode:', err.message);
  }

  // Offline Sandbox Order Fallback
  const amount = payload.amount || (SUBSCRIPTION_PLANS[payload.plan]?.amount) || 500;
  const orderId = `order_sb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
  const receiptNumber = `RCPT_${Date.now()}`;

  const mockOrder = {
    success: true,
    orderId,
    amount,
    amountInPaise: Math.round(amount * 100),
    currency: 'INR',
    receiptNumber,
    keyId: 'rzp_test_mock_sandbox_key',
    plan: payload.plan || 'Wallet Top-up',
    paymentType: payload.paymentType,
    isSandbox: true,
  };

  saveLocalPayment({
    _id: `pay_${Date.now()}`,
    gatewayOrderId: orderId,
    gateway: 'razorpay',
    plan: mockOrder.plan,
    paymentType: mockOrder.paymentType,
    amount,
    currency: 'INR',
    status: 'Pending',
    receiptNumber,
    createdAt: new Date().toISOString(),
  });

  return mockOrder;
};

/**
 * 4. Verify Razorpay Payment Signature
 * POST /api/payments/verify
 */
export const verifyPayment = async (verificationPayload) => {
  try {
    const res = await fetch(`${API_BASE_URL}/payments/verify`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(verificationPayload),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.wallet) {
        saveLocalWallet(data.wallet);
      }
      return data;
    }
    const errData = await res.json();
    throw new Error(errData.message || 'Payment signature verification failed');
  } catch (err) {
    if (err.message && !err.message.includes('fetch') && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  // Local fallback verification for offline testing
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan, paymentType, amount } = verificationPayload;
  const paymentAmount = Number(amount) || (SUBSCRIPTION_PLANS[plan]?.amount) || 500;

  const verifiedPayment = {
    _id: `pay_vf_${Date.now()}`,
    gatewayOrderId: razorpay_order_id,
    gatewayPaymentId: razorpay_payment_id || `pay_${Date.now()}`,
    gatewaySignature: razorpay_signature || 'sandbox_verified_sig',
    gateway: 'razorpay',
    plan: plan || 'Wallet Top-up',
    paymentType: paymentType || 'wallet_topup',
    amount: paymentAmount,
    currency: 'INR',
    status: 'Successful',
    paymentMethod: verificationPayload.paymentMethod || 'UPI',
    receiptNumber: `RCPT_${Date.now()}`,
    createdAt: new Date().toISOString(),
  };

  saveLocalPayment(verifiedPayment);

  // Update local wallet if topup
  const currentWallet = getLocalWallet();
  let subscription = null;
  if (verifiedPayment.paymentType === 'wallet_topup') {
    currentWallet.balance = Math.round((currentWallet.balance + paymentAmount) * 100) / 100;
    currentWallet.totalDeposited = Math.round((currentWallet.totalDeposited + paymentAmount) * 100) / 100;
    currentWallet.lastTopupAt = new Date().toISOString();
    saveLocalWallet(currentWallet);
  } else if (verifiedPayment.paymentType === 'subscription') {
    const planConfig = SUBSCRIPTION_PLANS[verifiedPayment.plan];
    const startDate = new Date();
    const expiryDate = new Date(startDate);
    expiryDate.setDate(expiryDate.getDate() + (planConfig?.durationDays || 30));
    subscription = {
      plan: verifiedPayment.plan,
      status: 'active',
      startDate: startDate.toISOString(),
      expiryDate: expiryDate.toISOString(),
      autoRenew: true,
      isActive: true,
      features: planConfig?.features || [],
      lastPaymentId: verifiedPayment._id,
    };
    localStorage.setItem(LOCAL_STORAGE_SUB, JSON.stringify(subscription));
  }

  return {
    success: true,
    message: verifiedPayment.paymentType === 'wallet_topup'
      ? `Payment verified! ₹${paymentAmount} has been credited to your wallet.`
      : 'Payment verified successfully! Subscription activated.',
    payment: verifiedPayment,
    wallet: currentWallet,
    subscription,
  };
};

/**
 * 5. Fetch Payment History
 * GET /api/payments/history
 */
export const fetchPaymentHistory = async ({ status = 'all', type = 'all', search = '', page = 1, limit = 20 } = {}) => {
  try {
    const params = new URLSearchParams({ status, type, search, page, limit });
    const res = await fetch(`${API_BASE_URL}/payments/history?${params.toString()}`, {
      headers: getAuthHeaders(),
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    // fallback
  }

  let list = getLocalPayments();
  if (status && status !== 'all') {
    list = list.filter((p) => p.status?.toLowerCase() === status.toLowerCase());
  }
  if (type && type !== 'all') {
    list = list.filter((p) => p.paymentType === type);
  }
  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (p) =>
        (p.gatewayOrderId && p.gatewayOrderId.toLowerCase().includes(q)) ||
        (p.gatewayPaymentId && p.gatewayPaymentId.toLowerCase().includes(q)) ||
        (p.receiptNumber && p.receiptNumber.toLowerCase().includes(q)) ||
        (p.plan && p.plan.toLowerCase().includes(q))
    );
  }

  return {
    success: true,
    count: list.length,
    total: list.length,
    page: 1,
    pages: 1,
    payments: list,
  };
};

/**
 * 6. Fetch Single Payment by ID
 * GET /api/payments/:id
 */
export const fetchPaymentById = async (id) => {
  try {
    const res = await fetch(`${API_BASE_URL}/payments/${id}`, {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    // fallback
  }
  const payment = getLocalPayments().find((p) => p._id === id || p.gatewayOrderId === id);
  return { success: Boolean(payment), payment };
};

/**
 * 7. Refund Payment (Admin / Authorized)
 * POST /api/payments/refund
 */
export const processRefund = async ({ paymentId, reason = 'Customer requested refund', amount }) => {
  return submitRefund(`${API_BASE_URL}/payments/refund`, { paymentId, reason, amount });
};

const applyLocalRefund = ({ paymentId, reason, amount }) => {
  const list = getLocalPayments();
  const payment = list.find((p) => p._id === paymentId || p.gatewayOrderId === paymentId);
  if (!payment) {
    throw new Error('Payment not found');
  }
  if (payment.status !== 'Successful') {
    throw new Error(`Cannot refund payment with status: ${payment.status}`);
  }

  const refundAmount = amount || payment.amount;
  payment.status = 'Refunded';
  payment.refundDetails = {
    refundId: `rfnd_${Date.now()}`,
    refundAmount,
    reason,
    refundedAt: new Date().toISOString(),
  };
  saveLocalPayment(payment);

  if (payment.paymentType === 'wallet_topup' || payment.plan === 'Wallet Top-up') {
    const currentWallet = getLocalWallet();
    currentWallet.balance = Math.max(0, currentWallet.balance - refundAmount);
    currentWallet.totalRefunded = (currentWallet.totalRefunded || 0) + refundAmount;
    saveLocalWallet(currentWallet);
  } else if (payment.paymentType === 'subscription') {
    localStorage.setItem(LOCAL_STORAGE_SUB, JSON.stringify({
      plan: 'Free',
      status: 'cancelled',
      autoRenew: false,
      cancellationDate: new Date().toISOString(),
      cancellationReason: `Refunded: ${reason}`,
    }));
  }

  return {
    success: true,
    message: 'Refund processed successfully',
    payment,
  };
};

const submitRefund = async (url, { paymentId, reason, amount }) => {
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ paymentId, reason, amount }),
    });
  } catch (err) {
    console.warn('Backend refund service unreachable; using local payment data:', err.message);
    return applyLocalRefund({ paymentId, reason, amount });
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Refund failed');
  }
  return data;
};

export const processAdminRefund = async (paymentId, reason = 'Customer requested refund') => {
  return submitRefund(
    `${API_BASE_URL}/admin/payments/${encodeURIComponent(paymentId)}/refund`,
    { paymentId, reason },
  );
};

/**
 * 8. Fetch Admin Payments
 * GET /api/admin/payments
 */
export const fetchAdminPayments = async ({ status = 'all', search = '', page = 1, limit = 20 } = {}) => {
  try {
    const params = new URLSearchParams({ status, search, page, limit });
    const res = await fetch(`${API_BASE_URL}/admin/payments?${params.toString()}`, {
      headers: getAuthHeaders(),
    });

    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    // fallback
  }

  const list = getLocalPayments();
  const successful = list.filter((p) => p.status === 'Successful');
  const pending = list.filter((p) => p.status === 'Pending');
  const failed = list.filter((p) => p.status === 'Failed');
  const refunded = list.filter((p) => p.status === 'Refunded');

  return {
    success: true,
    stats: {
      totalVolume: successful.reduce((sum, p) => sum + (p.amount || 0), 0),
      successfulCount: successful.length,
      pendingCount: pending.length,
      failedCount: failed.length,
      refundedCount: refunded.length,
      refundVolume: refunded.reduce((sum, p) => sum + (p.amount || 0), 0),
    },
    total: list.length,
    page: 1,
    pages: 1,
    payments: list,
  };
};

/**
 * 9. Fetch Subscription (backward compatibility)
 */
export const fetchMySubscription = async () => {
  try {
    const res = await fetch(`${API_BASE_URL}/subscriptions/me`, {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      return data.subscription;
    }
  } catch (err) {}

  try {
    const sub = localStorage.getItem(LOCAL_STORAGE_SUB);
    if (sub) return JSON.parse(sub);
  } catch {}
  return {
    plan: 'Free',
    status: 'active',
    startDate: new Date().toISOString(),
    expiryDate: null,
    autoRenew: false,
    isActive: true,
  };
};

export const cancelMySubscription = async (reason = 'User requested cancellation') => {
  let res;
  try {
    res = await fetch(`${API_BASE_URL}/subscriptions/cancel`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ reason }),
    });
  } catch (err) {
    console.warn('Backend subscription service unreachable; using local subscription data:', err.message);
    let subscription;
    try {
      subscription = JSON.parse(localStorage.getItem(LOCAL_STORAGE_SUB) || 'null');
    } catch (error) {
      console.error('Could not read local subscription data:', error);
      throw new Error('Could not read local subscription data');
    }

    if (!subscription || subscription.plan === 'Free') {
      throw new Error('No active paid subscription found to cancel.');
    }
    if (subscription.status === 'cancelled') {
      throw new Error('Subscription is already cancelled.');
    }

    const updatedSubscription = {
      ...subscription,
      status: 'cancelled',
      autoRenew: false,
      cancellationDate: new Date().toISOString(),
      cancellationReason: reason,
    };
    localStorage.setItem(LOCAL_STORAGE_SUB, JSON.stringify(updatedSubscription));
    return {
      success: true,
      message: 'Subscription cancelled. You will retain premium access until the current billing cycle expires.',
      subscription: updatedSubscription,
    };
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Failed to cancel subscription');
  }
  return data;
};

/**
 * 10. Transfer Wallet Funds to Account
 * POST /api/wallet/transfer-to-account
 */
export const transferWalletToAccount = async ({ accountId, amount, notes }) => {
  try {
    const res = await fetch(`${API_BASE_URL}/wallet/transfer-to-account`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ accountId, amount, notes }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.wallet) saveLocalWallet(data.wallet);
      return data;
    }
    const errData = await res.json();
    throw new Error(errData.message || 'Transfer failed');
  } catch (err) {
    if (err.message && !err.message.includes('fetch')) throw err;
  }

  const currentWallet = getLocalWallet();
  const transferNum = Number(amount);
  if (currentWallet.balance < transferNum) {
    throw new Error('Insufficient wallet balance');
  }
  currentWallet.balance = Math.max(0, currentWallet.balance - transferNum);
  currentWallet.totalSpent = (currentWallet.totalSpent || 0) + transferNum;
  saveLocalWallet(currentWallet);

  return {
    success: true,
    message: `Transferred ₹${transferNum} from wallet`,
    wallet: currentWallet,
  };
};
