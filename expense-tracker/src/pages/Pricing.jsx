import React, { useContext, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CreditCard,
  Crown,
  History,
  Shield,
  Sparkles,
  Zap
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import SandboxCheckoutModal from '../components/SandboxCheckoutModal';
import { AuthContext } from '../context/auth-context';
import {
  createPaymentOrder,
  fetchMySubscription,
  loadRazorpayScript,
  SUBSCRIPTION_PLANS,
  verifyPayment
} from '../utils/paymentApi';
import './Pricing.css';

const Pricing = () => {
  const { currentUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' | 'yearly'
  const [currentSub, setCurrentSub] = useState(null);
  const [loadingPlan, setLoadingPlan] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Sandbox checkout modal state
  const [isSandboxModalOpen, setIsSandboxModalOpen] = useState(false);
  const [activeOrderData, setActiveOrderData] = useState(null);

  useEffect(() => {
    const loadSub = async () => {
      try {
        const sub = await fetchMySubscription();
        setCurrentSub(sub);
      } catch (e) {
        console.error(e);
      }
    };
    loadSub();
  }, []);

  const handleSelectPlan = async (planKey) => {
    if (planKey === 'Free') {
      return;
    }

    setErrorMsg('');
    setLoadingPlan(planKey);

    try {
      // 1. Create order on the backend
      const order = await createPaymentOrder(planKey);

      if (!order || !order.orderId) {
        throw new Error('Failed to create payment order. Please try again.');
      }

      // Check if Razorpay script can be used with live keys
      const hasScript = await loadRazorpayScript();
      const isLiveKey = order.keyId && !order.keyId.includes('mock') && !order.isSandbox;

      if (hasScript && isLiveKey && window.Razorpay) {
        // Open Real Razorpay Checkout modal
        const options = {
          key: order.keyId,
          amount: order.amountInPaise,
          currency: order.currency || 'INR',
          name: 'ExpenseTrack Technologies',
          description: `Subscription: ${order.plan}`,
          order_id: order.orderId,
          prefill: {
            name: currentUser?.name || 'Customer',
            email: currentUser?.email || 'customer@example.com',
          },
          theme: {
            color: '#4f46e5',
          },
          handler: async (response) => {
            try {
              const verifyRes = await verifyPayment({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                plan: planKey,
              });

              navigate('/payment-success', {
                state: {
                  payment: verifyRes.payment,
                  subscription: verifyRes.subscription,
                },
              });
            } catch (vErr) {
              navigate('/payment-failure', {
                state: {
                  error: vErr.message,
                  orderId: response.razorpay_order_id,
                },
              });
            }
          },
          modal: {
            ondismiss: () => {
              setLoadingPlan(null);
            },
          },
        };

        const rzpInstance = new window.Razorpay(options);
        rzpInstance.on('payment.failed', (failResp) => {
          navigate('/payment-failure', {
            state: {
              error: failResp.error?.description || 'Payment was cancelled or failed.',
              orderId: order.orderId,
            },
          });
        });
        rzpInstance.open();
        setLoadingPlan(null);
      } else {
        // Open interactive Sandbox test modal for smooth local testing
        setActiveOrderData({
          ...order,
          plan: planKey,
        });
        setIsSandboxModalOpen(true);
        setLoadingPlan(null);
      }
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Error initiating payment');
      setLoadingPlan(null);
    }
  };

  const handleSandboxSuccess = async (verificationPayload) => {
    setIsSandboxModalOpen(false);
    try {
      const verifyRes = await verifyPayment(verificationPayload);
      navigate('/payment-success', {
        state: {
          payment: verifyRes.payment,
          subscription: verifyRes.subscription,
        },
      });
    } catch (err) {
      navigate('/payment-failure', {
        state: {
          error: err.message,
          orderId: verificationPayload.razorpay_order_id,
        },
      });
    }
  };

  const handleSandboxFailure = (reason) => {
    setIsSandboxModalOpen(false);
    navigate('/payment-failure', {
      state: {
        error: reason,
        orderId: activeOrderData?.orderId,
      },
    });
  };

  const activePlanName = currentSub?.plan || 'Free';

  return (
    <div className="pricing-page animate-fade-in">
      {/* Header */}
      <div className="pricing-hero">
        <div className="pricing-badge">
          <Sparkles size={16} />
          <span>Simple, Transparent Pricing</span>
        </div>
        <h1>Supercharge Your Financial Intelligence</h1>
        <p className="pricing-subtitle">
          Unlock unlimited multi-currency accounts, automated loan EMI schedules, PDF receipts, and AI budget forecasts.
        </p>

        {/* Billing cycle toggle */}
        <div className="billing-toggle-container">
          <div className="billing-toggle">
            <button
              className={`toggle-option ${billingCycle === 'monthly' ? 'active' : ''}`}
              onClick={() => setBillingCycle('monthly')}
            >
              Monthly Billing
            </button>
            <button
              className={`toggle-option ${billingCycle === 'yearly' ? 'active' : ''}`}
              onClick={() => setBillingCycle('yearly')}
            >
              Annual Billing
              <span className="save-pill">Save ~30%</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="pricing-error-banner">
            <AlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Cards Grid */}
      <div className="pricing-cards-grid">
        {/* Card 1: Free Starter */}
        <div className={`pricing-card ${activePlanName === 'Free' ? 'is-current' : ''}`}>
          <div className="card-top">
            <div className="plan-icon free-icon">
              <Zap size={22} />
            </div>
            <h3 className="plan-name">Free Starter</h3>
            <p className="plan-desc">For basic manual expense tracking</p>
            <div className="plan-price">
              <span className="price-num">₹0</span>
              <span className="price-cycle">/ forever</span>
            </div>
          </div>

          <div className="plan-features">
            <span className="features-label">Included:</span>
            <ul>
              {SUBSCRIPTION_PLANS.Free.features.map((f, i) => (
                <li key={i}>
                  <Check size={16} className="feature-check" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-bottom">
            <button className="btn btn-outline plan-btn" disabled>
              {activePlanName === 'Free' ? 'Your Current Plan' : 'Free Tier'}
            </button>
          </div>
        </div>

        {/* Card 2: Monthly Pro */}
        <div
          className={`pricing-card popular-card ${
            activePlanName === 'Monthly Premium' ? 'is-current' : ''
          } ${billingCycle === 'monthly' ? 'highlighted' : ''}`}
        >
          <div className="popular-badge">
            <Crown size={14} />
            <span>Most Popular</span>
          </div>
          <div className="card-top">
            <div className="plan-icon pro-icon">
              <Crown size={22} />
            </div>
            <h3 className="plan-name">Monthly Pro</h3>
            <p className="plan-desc">For serious personal budgeting and loan tracking</p>
            <div className="plan-price">
              <span className="price-num">₹299</span>
              <span className="price-cycle">/ month</span>
            </div>
          </div>

          <div className="plan-features">
            <span className="features-label">Everything in Starter, plus:</span>
            <ul>
              {SUBSCRIPTION_PLANS['Monthly Premium'].features.map((f, i) => (
                <li key={i}>
                  <Check size={16} className="feature-check active-check" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-bottom">
            <button
              className="btn btn-primary plan-btn"
              disabled={loadingPlan === 'Monthly Premium'}
              onClick={() => handleSelectPlan('Monthly Premium')}
            >
              {loadingPlan === 'Monthly Premium' ? (
                <span>Preparing Order...</span>
              ) : activePlanName === 'Monthly Premium' ? (
                'Extend Monthly Pro'
              ) : (
                <>
                  <span>Upgrade to Monthly Pro</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Card 3: Annual VIP */}
        <div
          className={`pricing-card vip-card ${
            activePlanName === 'Yearly Premium' ? 'is-current' : ''
          } ${billingCycle === 'yearly' ? 'highlighted' : ''}`}
        >
          <div className="save-banner">
            <span>2 Months Free</span>
          </div>
          <div className="card-top">
            <div className="plan-icon vip-icon">
              <Sparkles size={22} />
            </div>
            <h3 className="plan-name">Annual VIP</h3>
            <p className="plan-desc">Total financial management with VIP privileges</p>
            <div className="plan-price">
              <span className="price-num">₹2,499</span>
              <span className="price-cycle">/ year (~₹208/mo)</span>
            </div>
          </div>

          <div className="plan-features">
            <span className="features-label">All Monthly Pro features, plus:</span>
            <ul>
              {SUBSCRIPTION_PLANS['Yearly Premium'].features.map((f, i) => (
                <li key={i}>
                  <Check size={16} className="feature-check vip-check" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-bottom">
            <button
              className="btn btn-vip plan-btn"
              disabled={loadingPlan === 'Yearly Premium'}
              onClick={() => handleSelectPlan('Yearly Premium')}
            >
              {loadingPlan === 'Yearly Premium' ? (
                <span>Preparing Order...</span>
              ) : activePlanName === 'Yearly Premium' ? (
                'Extend Annual VIP'
              ) : (
                <>
                  <span>Upgrade to Annual VIP</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Trust & Guarantee Section */}
      <div className="pricing-trust-bar">
        <div className="trust-item">
          <Shield size={24} className="text-primary" />
          <div>
            <strong>Razorpay Secured Payment</strong>
            <p className="text-muted">Supports UPI, NetBanking, RuPay, Visa, and Mastercard</p>
          </div>
        </div>
        <div className="trust-item">
          <CreditCard size={24} className="text-primary" />
          <div>
            <strong>Instant Activation</strong>
            <p className="text-muted">Your account updates immediately with cryptographic signature proof</p>
          </div>
        </div>
        <div className="trust-item">
          <History size={24} className="text-primary" />
          <div>
            <strong>Downloadable Receipts</strong>
            <p className="text-muted">GST compliant tax invoices generated for every transaction</p>
          </div>
        </div>
      </div>

      {/* Sandbox Test Mode Modal */}
      <SandboxCheckoutModal
        isOpen={isSandboxModalOpen}
        onClose={() => setIsSandboxModalOpen(false)}
        orderData={activeOrderData}
        onSuccess={handleSandboxSuccess}
        onFailure={handleSandboxFailure}
      />
    </div>
  );
};

export default Pricing;
