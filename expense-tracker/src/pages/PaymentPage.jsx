import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  CreditCard,
  Crown,
  History,
  Lock,
  PlusCircle,
  ShieldCheck,
  Smartphone,
  Wallet as WalletIcon,
} from 'lucide-react';
import PaymentCheckout from '../components/PaymentCheckout';
import PaymentReceipt from '../components/PaymentReceipt';
import TransactionHistory from '../components/TransactionHistory';
import Wallet from '../components/Wallet';
import Pricing from './Pricing';
import './PaymentPage.css';

const PRESET_AMOUNTS = [100, 500, 1000, 2000, 5000, 10000];

const PAYMENT_METHODS = [
  {
    id: 'upi',
    name: 'UPI (Fastest)',
    desc: 'Google Pay, PhonePe, Paytm, BHIM, Cred',
    icon: <Smartphone size={18} />,
  },
  {
    id: 'card',
    name: 'Credit / Debit Card',
    desc: 'Visa, Mastercard, RuPay, Maestro',
    icon: <CreditCard size={18} />,
  },
  {
    id: 'netbanking',
    name: 'Net Banking',
    desc: 'HDFC, ICICI, SBI, Axis, Kotak & 50+ Banks',
    icon: <Building2 size={18} />,
  },
];

const PaymentPage = ({ defaultTab = 'wallet' }) => {
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [selectedAmount, setSelectedAmount] = useState(1000);
  const [customAmount, setCustomAmount] = useState('1000');
  const [selectedMethod, setSelectedMethod] = useState('upi');

  // Checkout modal state
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutPayload, setCheckoutPayload] = useState(null);

  // Status & Alerts
  const [notification, setNotification] = useState(null);
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [refreshHistory, setRefreshHistory] = useState(0);

  const handlePresetClick = (amt) => {
    setSelectedAmount(amt);
    setCustomAmount(amt.toString());
  };

  const handleCustomChange = (e) => {
    const val = e.target.value;
    setCustomAmount(val);
    const num = Number(val);
    if (num && PRESET_AMOUNTS.includes(num)) {
      setSelectedAmount(num);
    } else {
      setSelectedAmount(null);
    }
  };

  const handleInitiateTopup = (e) => {
    e.preventDefault();
    const amountNum = Number(customAmount);

    if (!amountNum || isNaN(amountNum) || amountNum < 1) {
      setNotification({
        type: 'error',
        message: 'Please enter a valid amount of at least ₹1.00',
      });
      return;
    }

    if (amountNum > 100000) {
      setNotification({
        type: 'error',
        message: 'Top-up amount cannot exceed ₹100,000 per transaction',
      });
      return;
    }

    setCheckoutPayload({
      amount: amountNum,
      paymentType: 'wallet_topup',
      plan: 'Wallet Top-up',
    });
    setIsCheckoutOpen(true);
  };

  const handlePaymentSuccess = (payment) => {
    setIsCheckoutOpen(false);
    setRefreshHistory((prev) => prev + 1);
    setNotification({
      type: 'success',
      message: `Success! ₹${payment.amount} has been safely credited to your wallet balance.`,
    });
    // Open receipt modal automatically
    setSelectedReceipt(payment);
  };

  const handlePaymentFailure = (errMsg) => {
    setIsCheckoutOpen(false);
    setNotification({
      type: 'error',
      message: errMsg || 'Payment failed or was cancelled.',
    });
  };

  return (
    <div className="payment-page-container animate-fade-in">
      {/* Page Header */}
      <div className="payment-page-header">
        <div>
          <span className="payment-page-eyebrow">
            <span className="payment-eyebrow-dot" />
            MONEY, MADE CLEARER
          </span>
          <h2>Wallet & payments</h2>
          <p>Keep your balance close, top up in a few taps, and find every payment in one place.</p>
        </div>
        <div className="header-badges">
          <span className="payment-security-badge">
            <ShieldCheck size={16} />
            <span><strong>Secure checkout</strong><small>Protected payments</small></span>
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="payment-tabs" role="tablist" aria-label="Wallet and payment sections">
        <button
          className={`payment-tab-btn ${activeTab === 'wallet' ? 'active' : ''}`}
          onClick={() => setActiveTab('wallet')}
          role="tab"
          aria-selected={activeTab === 'wallet'}
        >
          <WalletIcon size={18} />
          <span>Wallet</span>
          <small>Add or transfer funds</small>
        </button>

        <button
          className={`payment-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
          role="tab"
          aria-selected={activeTab === 'history'}
        >
          <History size={18} />
          <span>Payments</span>
          <small>History and receipts</small>
        </button>

        <button
          className={`payment-tab-btn ${activeTab === 'plans' ? 'active' : ''}`}
          onClick={() => setActiveTab('plans')}
          role="tab"
          aria-selected={activeTab === 'plans'}
        >
          <Crown size={18} />
          <span>Plans</span>
          <small>Explore membership</small>
        </button>
      </div>

      {/* Notification Toast Banner */}
      {notification && (
        <div className={`alert alert-${notification.type === 'success' ? 'success' : 'danger'} mb-4 animate-fade-in`}>
          {notification.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{notification.message}</span>
          <button className="btn-close ml-auto" onClick={() => setNotification(null)}>×</button>
        </div>
      )}

      {/* TAB 1: WALLET & ADD MONEY */}
      {activeTab === 'wallet' && (
        <div className="payment-grid">
          {/* Left Column: Virtual Wallet Card & Stats */}
          <div className="payment-col-left">
            <Wallet
              onAddMoneyClick={() => {
                const el = document.getElementById('add-money-input');
                if (el) el.focus();
              }}
              onTransferSuccess={() => setRefreshHistory((prev) => prev + 1)}
            />

            <div className="payment-card mt-4">
              <h4 className="payment-card-title">
                <ShieldCheck size={20} className="text-primary" />
                <span>Security & Trust Assurances</span>
              </h4>
              <ul className="security-features-list">
                <li>
                  <CheckCircle2 size={16} className="text-success" />
                  <span>256-Bit SSL military-grade encryption on all transactions</span>
                </li>
                <li>
                  <CheckCircle2 size={16} className="text-success" />
                  <span>Server-side HMAC-SHA256 cryptographic signature validation</span>
                </li>
                <li>
                  <CheckCircle2 size={16} className="text-success" />
                  <span>Strict idempotency controls to prevent double deductions</span>
                </li>
                <li>
                  <CheckCircle2 size={16} className="text-success" />
                  <span>PCI-DSS compliant through Razorpay Payments</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: Add Money Form */}
          <div className="payment-col-right">
            <div className="payment-card">
              <div className="topup-card-heading">
                <div className="topup-heading-icon"><PlusCircle size={21} /></div>
                <div>
                  <span className="payment-section-kicker">QUICK TOP-UP</span>
                  <h3 className="payment-card-title">Add money to wallet</h3>
                  <p>Choose an amount. Your balance updates after payment confirmation.</p>
                </div>
              </div>

              <form onSubmit={handleInitiateTopup}>
                {/* Amount Presets */}
                <label className="form-label mb-2 block">Choose an amount</label>
                <div className="amount-presets-grid">
                  {PRESET_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      className={`preset-amount-btn ${selectedAmount === amt ? 'selected' : ''}`}
                      onClick={() => handlePresetClick(amt)}
                    >
                      ₹{amt.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>

                {/* Custom Amount Input */}
                <label className="form-label mb-2 block" htmlFor="add-money-input">
                  Or Enter Custom Amount (₹)
                </label>
                <div className="custom-amount-input-box">
                  <span className="currency-symbol-prefix">₹</span>
                  <input
                    id="add-money-input"
                    type="number"
                    min="1"
                    max="100000"
                    step="1"
                    placeholder="Enter amount"
                    className="custom-amount-input font-mono"
                    value={customAmount}
                    onChange={handleCustomChange}
                    required
                  />
                </div>

                <div className="topup-amount-preview" aria-live="polite">
                  <span className="topup-preview-icon"><WalletIcon size={17} /></span>
                  <span className="topup-preview-copy">
                    <strong>Wallet top-up</strong>
                    <small>Amount to add</small>
                  </span>
                  <strong className="topup-preview-amount">
                    ₹{Number(customAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </strong>
                </div>

                {/* Preferred Method Selector */}
                <div className="payment-methods-selector">
                  <label className="form-label mb-2 block">Choose how to pay</label>
                  <div className="methods-list">
                    {PAYMENT_METHODS.map((m) => (
                      <div
                        key={m.id}
                        className={`method-option-card ${selectedMethod === m.id ? 'selected' : ''}`}
                        onClick={() => setSelectedMethod(m.id)}
                      >
                        <div className="method-left">
                          <div className="method-icon-box">{m.icon}</div>
                          <div>
                            <span className="method-name">{m.name}</span>
                            <span className="method-desc">{m.desc}</span>
                          </div>
                        </div>
                        <div className="method-radio-circle">
                          {selectedMethod === m.id && <div className="method-radio-dot"></div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pay Button */}
                <button
                  type="submit"
                  className="btn-pay-now-primary"
                  disabled={!customAmount || Number(customAmount) < 1}
                >
                  <Lock size={18} />
                  <span>
                    Pay Now & Add ₹{Number(customAmount || 0).toLocaleString('en-IN')}
                  </span>
                  <ArrowRight size={18} />
                </button>

                <div className="secure-badge-footer">
                  <ShieldCheck size={14} className="text-muted" />
                  <span>Powered by Razorpay Secure Checkout. Official GST Invoice provided.</span>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TRANSACTION HISTORY */}
      {activeTab === 'history' && (
        <div className="payment-card">
          <div className="payment-history-heading">
            <div>
              <span className="payment-section-kicker">YOUR ACTIVITY</span>
              <h3 className="payment-card-title mb-1">
                <History size={20} className="text-primary" />
                <span>Payment history</span>
              </h3>
              <p className="text-muted text-sm">
                Every top-up and payment, together with its status and receipt.
              </p>
            </div>
            <span className="payment-history-secure"><ShieldCheck size={15} /> Private to you</span>
          </div>

          <TransactionHistory
            refreshTrigger={refreshHistory}
            onViewPaymentReceipt={(payment) => setSelectedReceipt(payment)}
          />
        </div>
      )}

      {/* TAB 3: SUBSCRIPTION PLANS */}
      {activeTab === 'plans' && (
        <div>
          <Pricing />
        </div>
      )}

      {/* Razorpay / Sandbox Checkout Orchestration */}
      {isCheckoutOpen && checkoutPayload && (
        <PaymentCheckout
          isOpen={isCheckoutOpen}
          amount={checkoutPayload.amount}
          plan={checkoutPayload.plan}
          paymentType={checkoutPayload.paymentType}
          onSuccess={handlePaymentSuccess}
          onFailure={handlePaymentFailure}
          onClose={() => setIsCheckoutOpen(false)}
        />
      )}

      {/* Receipt Modal */}
      {selectedReceipt && (
        <PaymentReceipt
          payment={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
};

export default PaymentPage;
