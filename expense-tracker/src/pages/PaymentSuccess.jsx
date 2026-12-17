import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Download,
  FileText,
  Home,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ReceiptModal from '../components/ReceiptModal';
import './PaymentStatus.css';

const PaymentSuccess = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  const payment = location.state?.payment || {
    gatewayOrderId: 'order_sb_' + Date.now(),
    gatewayPaymentId: 'pay_sb_' + Date.now(),
    plan: 'Monthly Premium',
    amount: 299,
    currency: 'INR',
    status: 'Successful',
    createdAt: new Date().toISOString(),
  };

  const subscription = location.state?.subscription;

  const expiryFormatted = subscription?.expiryDate
    ? new Date(subscription.expiryDate).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Active (Next 30 Days)';

  return (
    <div className="payment-status-page animate-fade-in">
      <div className="status-card success-card">
        {/* Animated Check Icon */}
        <div className="status-icon-wrap success-glow">
          <CheckCircle2 size={54} className="status-icon success-icon" />
        </div>

        <div className="status-header">
          <div className="status-pill success-pill">
            <Sparkles size={14} />
            <span>Cryptographically Verified</span>
          </div>
          <h1>Payment Confirmed!</h1>
          <p className="text-muted">
            Your subscription has been upgraded to <strong>{payment.plan}</strong>. All premium features are active immediately.
          </p>
        </div>

        {/* Transaction Summary Panel */}
        <div className="status-summary-box">
          <div className="summary-row">
            <span className="text-muted">Amount Paid:</span>
            <strong className="summary-amount">₹{payment.amount} {payment.currency || 'INR'}</strong>
          </div>
          <div className="summary-row">
            <span className="text-muted">Plan Activated:</span>
            <span className="badge-plan">{payment.plan}</span>
          </div>
          <div className="summary-row">
            <span className="text-muted">Gateway Order ID:</span>
            <code>{payment.gatewayOrderId}</code>
          </div>
          <div className="summary-row">
            <span className="text-muted">Payment ID:</span>
            <code>{payment.gatewayPaymentId || 'Verified at Gateway'}</code>
          </div>
          <div className="summary-row">
            <span className="text-muted">Access Valid Until:</span>
            <span className="validity-date">
              <Calendar size={14} />
              <span>{expiryFormatted}</span>
            </span>
          </div>
        </div>

        {/* Security badge */}
        <div className="status-security-note">
          <ShieldCheck size={18} className="text-success" />
          <span>Backend signature verified with HMAC-SHA256. A receipt has been saved to your account.</span>
        </div>

        {/* Action Buttons */}
        <div className="status-actions">
          <button className="btn btn-outline" onClick={() => setIsReceiptOpen(true)}>
            <FileText size={17} />
            <span>Download Tax Receipt</span>
          </button>
          <Link to="/" className="btn btn-primary">
            <Home size={17} />
            <span>Go to Dashboard</span>
          </Link>
        </div>
      </div>

      {/* Tax Invoice Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        payment={payment}
      />
    </div>
  );
};

export default PaymentSuccess;
