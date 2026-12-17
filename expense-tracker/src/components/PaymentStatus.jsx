import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  HelpCircle,
  Home,
  Receipt,
  RefreshCw,
  ShieldAlert,
  Wallet,
  XCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import '../pages/PaymentStatus.css';

const PaymentStatus = ({
  status = 'success', // 'success' | 'failed' | 'pending' | 'cancelled'
  payment,
  errorMessage,
  onRetry,
  onViewReceipt,
}) => {
  const navigate = useNavigate();

  const isSuccess = status === 'success' || payment?.status === 'Successful';
  const isFailed = status === 'failed' || payment?.status === 'Failed';
  const isPending = status === 'pending' || payment?.status === 'Pending';
  const isCancelled = status === 'cancelled';

  const amount = payment?.amount ? `₹${Number(payment.amount).toFixed(2)}` : null;

  return (
    <div className="payment-status-container animate-fade-in">
      <div className="status-card">
        {/* Status Icon */}
        <div className="status-icon-wrapper">
          {isSuccess && (
            <div className="icon-circle icon-success">
              <CheckCircle2 size={44} />
            </div>
          )}
          {isFailed && (
            <div className="icon-circle icon-failure">
              <XCircle size={44} />
            </div>
          )}
          {isPending && (
            <div className="icon-circle icon-pending">
              <Clock size={44} />
            </div>
          )}
          {isCancelled && (
            <div className="icon-circle icon-cancelled">
              <AlertTriangle size={44} />
            </div>
          )}
        </div>

        {/* Status Title and Subtitle */}
        <h2 className="status-title">
          {isSuccess && 'Payment Successful!'}
          {isFailed && 'Payment Failed'}
          {isPending && 'Payment Pending Verification'}
          {isCancelled && 'Payment Cancelled'}
        </h2>

        <p className="status-subtitle">
          {isSuccess && (
            payment?.paymentType === 'wallet_topup'
              ? `Your wallet balance has been safely credited with ${amount}.`
              : 'Your payment was successfully verified and processed.'
          )}
          {isFailed && (errorMessage || payment?.errorMessage || 'The payment transaction could not be completed by your bank or gateway.')}
          {isPending && 'Your payment is being confirmed with the payment gateway. It usually updates within seconds.'}
          {isCancelled && 'You closed the checkout window before completing the payment. No charges were made.'}
        </p>

        {/* Transaction Summary Card */}
        {payment && (
          <div className="status-details-box">
            <div className="detail-item">
              <span className="detail-label">Amount</span>
              <span className="detail-value font-mono highlight-amount">{amount || '—'}</span>
            </div>
            {payment.receiptNumber && (
              <div className="detail-item">
                <span className="detail-label">Receipt #</span>
                <span className="detail-value font-mono">{payment.receiptNumber}</span>
              </div>
            )}
            {payment.gatewayPaymentId && (
              <div className="detail-item">
                <span className="detail-label">Payment ID</span>
                <span className="detail-value font-mono">{payment.gatewayPaymentId}</span>
              </div>
            )}
            {payment.gatewayOrderId && (
              <div className="detail-item">
                <span className="detail-label">Order ID</span>
                <span className="detail-value font-mono">{payment.gatewayOrderId}</span>
              </div>
            )}
            <div className="detail-item">
              <span className="detail-label">Payment Method</span>
              <span className="detail-value font-capitalize">{payment.paymentMethod || 'UPI / Card'}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Date & Time</span>
              <span className="detail-value">
                {payment.createdAt ? new Date(payment.createdAt).toLocaleString('en-IN') : new Date().toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="status-actions">
          {isSuccess && (
            <>
              {onViewReceipt && (
                <button className="btn btn-outline" onClick={onViewReceipt}>
                  <Receipt size={17} />
                  <span>View Receipt</span>
                </button>
              )}
              <button className="btn btn-primary" onClick={() => navigate('/wallet')}>
                <Wallet size={17} />
                <span>Go to Wallet</span>
              </button>
              <button className="btn btn-outline" onClick={() => navigate('/')}>
                <Home size={17} />
                <span>Dashboard</span>
              </button>
            </>
          )}

          {isFailed && (
            <>
              {onRetry && (
                <button className="btn btn-primary" onClick={onRetry}>
                  <RefreshCw size={17} />
                  <span>Try Again</span>
                </button>
              )}
              <button className="btn btn-outline" onClick={() => navigate('/wallet')}>
                <Wallet size={17} />
                <span>Return to Wallet</span>
              </button>
            </>
          )}

          {(isPending || isCancelled) && (
            <>
              {onRetry && (
                <button className="btn btn-primary" onClick={onRetry}>
                  <RefreshCw size={17} />
                  <span>Try Payment Again</span>
                </button>
              )}
              <button className="btn btn-outline" onClick={() => navigate('/wallet')}>
                <Wallet size={17} />
                <span>Back to Wallet</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentStatus;
