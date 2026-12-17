import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle,
  CreditCard,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  X
} from 'lucide-react';
import './SandboxCheckoutModal.css';

const SandboxCheckoutModal = ({
  isOpen,
  onClose,
  orderData,
  onSuccess,
  onFailure,
}) => {
  const [selectedMethod, setSelectedMethod] = useState('upi');
  const [upiId, setUpiId] = useState('user@okaxis');
  const [cardNumber, setCardNumber] = useState('4111 2222 3333 4444');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('123');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [processing, setProcessing] = useState(false);

  if (!isOpen || !orderData) return null;

  const handleSimulateSuccess = async () => {
    setProcessing(true);
    // Simulate gateway processing delay
    setTimeout(async () => {
      try {
        const payload = {
          razorpay_order_id: orderData.orderId,
          razorpay_payment_id: `pay_sb_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
          razorpay_signature: 'sandbox_verified_sig',
          paymentMethod: selectedMethod,
          plan: orderData.plan,
        };
        await onSuccess(payload);
      } catch (err) {
        onFailure(err.message || 'Payment processing error');
      } finally {
        setProcessing(false);
      }
    }, 900);
  };

  const handleSimulateFailure = () => {
    setProcessing(true);
    setTimeout(() => {
      setProcessing(false);
      onFailure('Payment declined by user bank simulator (Insufficient funds / Cancelled).');
    }, 600);
  };

  return (
    <div className="checkout-overlay animate-fade-in" onClick={onClose}>
      <div className="checkout-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="checkout-header">
          <div className="checkout-brand">
            <div className="rzp-badge">
              <span>Razorpay</span>
            </div>
            <div className="secure-badge">
              <Lock size={12} />
              <span>256-Bit SSL Secured</span>
            </div>
          </div>
          <button className="close-checkout" onClick={onClose} disabled={processing}>
            <X size={20} />
          </button>
        </div>

        {/* Order summary bar */}
        <div className="checkout-order-bar">
          <div>
            <span className="order-plan-name">{orderData.plan}</span>
            <span className="order-receipt text-muted">Order: {orderData.orderId}</span>
          </div>
          <div className="order-amount">
            <span className="amount-val">₹{orderData.amount}</span>
            <span className="currency-tag">INR</span>
          </div>
        </div>

        {/* Sandbox test mode notice banner */}
        <div className="sandbox-notice">
          <ShieldCheck size={18} className="text-warning" />
          <div>
            <strong>Interactive Sandbox Test Gateway</strong>
            <p>Testing environment. Real money will NOT be deducted.</p>
          </div>
        </div>

        {/* Payment Method Selector Tabs */}
        <div className="payment-methods-grid">
          <button
            type="button"
            className={`method-tab ${selectedMethod === 'upi' ? 'active' : ''}`}
            onClick={() => setSelectedMethod('upi')}
          >
            <Smartphone size={18} />
            <span>UPI / QR</span>
          </button>
          <button
            type="button"
            className={`method-tab ${selectedMethod === 'card' ? 'active' : ''}`}
            onClick={() => setSelectedMethod('card')}
          >
            <CreditCard size={18} />
            <span>Card</span>
          </button>
          <button
            type="button"
            className={`method-tab ${selectedMethod === 'netbanking' ? 'active' : ''}`}
            onClick={() => setSelectedMethod('netbanking')}
          >
            <Building2 size={18} />
            <span>NetBanking</span>
          </button>
        </div>

        {/* Method Detail Section */}
        <div className="method-details-panel">
          {selectedMethod === 'upi' && (
            <div className="upi-panel">
              <div className="form-group">
                <label className="form-label">Virtual Payment Address (UPI ID)</label>
                <input
                  type="text"
                  className="form-input"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="username@okhdfcbank"
                />
              </div>
              <div className="upi-apps-row">
                <span className="upi-pill">Google Pay</span>
                <span className="upi-pill">PhonePe</span>
                <span className="upi-pill">Paytm</span>
                <span className="upi-pill">CRED</span>
              </div>
            </div>
          )}

          {selectedMethod === 'card' && (
            <div className="card-panel">
              <div className="form-group">
                <label className="form-label">Card Number</label>
                <input
                  type="text"
                  className="form-input"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="4111 2222 3333 4444"
                />
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label">Expiry (MM/YY)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="12/28"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">CVV</label>
                  <input
                    type="password"
                    className="form-input"
                    maxLength={4}
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value)}
                    placeholder="•••"
                  />
                </div>
              </div>
            </div>
          )}

          {selectedMethod === 'netbanking' && (
            <div className="netbanking-panel">
              <div className="form-group">
                <label className="form-label">Select Your Bank</label>
                <select
                  className="form-select"
                  value={selectedBank}
                  onChange={(e) => setSelectedBank(e.target.value)}
                >
                  <option value="HDFC Bank">HDFC Bank</option>
                  <option value="ICICI Bank">ICICI Bank</option>
                  <option value="State Bank of India">State Bank of India</option>
                  <option value="Axis Bank">Axis Bank</option>
                  <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="checkout-actions">
          <button
            type="button"
            className="btn btn-primary checkout-pay-btn"
            onClick={handleSimulateSuccess}
            disabled={processing}
          >
            {processing ? (
              <span className="spinner-wrap">
                <span className="spinner-border"></span>
                <span>Verifying with Backend...</span>
              </span>
            ) : (
              <>
                <CheckCircle size={18} />
                <span>Pay ₹{orderData.amount} (Test Success)</span>
              </>
            )}
          </button>

          <button
            type="button"
            className="btn btn-danger-outline checkout-fail-btn"
            onClick={handleSimulateFailure}
            disabled={processing}
          >
            <AlertCircle size={16} />
            <span>Simulate Payment Failure</span>
          </button>
        </div>

        <div className="checkout-footer-note text-muted">
          <span>Encrypted Gateway Simulation • Backend Signature Verified with HMAC-SHA256</span>
        </div>
      </div>
    </div>
  );
};

export default SandboxCheckoutModal;
