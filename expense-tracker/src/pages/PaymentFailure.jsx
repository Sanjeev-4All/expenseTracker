import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Headphones,
  Home,
  RefreshCw,
  XCircle
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import './PaymentStatus.css';

const PaymentFailure = () => {
  const location = useLocation();

  const errorMessage =
    location.state?.error ||
    'The transaction could not be completed. Your bank or card provider may have declined the authorization.';
  const orderId = location.state?.orderId;

  return (
    <div className="payment-status-page animate-fade-in">
      <div className="status-card failure-card">
        {/* Animated Error Icon */}
        <div className="status-icon-wrap failure-glow">
          <XCircle size={54} className="status-icon failure-icon" />
        </div>

        <div className="status-header">
          <div className="status-pill failure-pill">
            <AlertTriangle size={14} />
            <span>Transaction Unsuccessful</span>
          </div>
          <h1>Payment Failed</h1>
          <p className="text-muted">
            We were unable to process your payment. <strong>No money has been debited</strong> from your bank account or card.
          </p>
        </div>

        {/* Error Detail Panel */}
        <div className="status-summary-box failure-summary-box">
          <div className="summary-row">
            <span className="text-muted">Failure Reason:</span>
            <span className="failure-reason-text">{errorMessage}</span>
          </div>
          {orderId && (
            <div className="summary-row">
              <span className="text-muted">Order Reference:</span>
              <code>{orderId}</code>
            </div>
          )}
          <div className="summary-row">
            <span className="text-muted">Status:</span>
            <span className="badge-failed">Failed / Cancelled</span>
          </div>
        </div>

        {/* Troubleshooting guidance */}
        <div className="troubleshoot-box">
          <h4>Common causes:</h4>
          <ul>
            <li>UPI app timeout or incorrect PIN entered</li>
            <li>Insufficient balance or international transaction disabled on card</li>
            <li>Bank OTP authentication was cancelled or expired</li>
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="status-actions">
          <Link to="/pricing" className="btn btn-primary">
            <RefreshCw size={17} />
            <span>Retry Payment</span>
          </Link>
          <Link to="/" className="btn btn-outline">
            <Home size={17} />
            <span>Return to Dashboard</span>
          </Link>
        </div>

        <div className="support-footer-note">
          <Headphones size={16} />
          <span>Need help? Contact our billing support at support@expensetrack.com</span>
        </div>
      </div>
    </div>
  );
};

export default PaymentFailure;
