import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  RefreshCw,
  Search,
  Wallet,
  XCircle
} from 'lucide-react';
import { fetchPaymentHistory } from '../utils/paymentApi';
import PaymentReceipt from './PaymentReceipt';
import './ExpenseTable.css';
import './TransactionHistory.css';

const TransactionHistory = ({ refreshTrigger, onViewPaymentReceipt }) => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedReceiptPayment, setSelectedReceiptPayment] = useState(null);

  const loadHistory = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchPaymentHistory({
        status: statusFilter,
        type: typeFilter,
        search,
      });
      if (res && res.payments) {
        setPayments(res.payments);
      } else {
        setPayments([]);
      }
    } catch (err) {
      console.error('Error loading payment history:', err);
      setError('Could not retrieve payment history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [refreshTrigger, statusFilter, typeFilter]);

  // Handle Search filtering client-side or on enter
  const filteredPayments = useMemo(() => {
    if (!search.trim()) return payments;
    const q = search.toLowerCase();
    return payments.filter(
      (p) =>
        (p.gatewayPaymentId && p.gatewayPaymentId.toLowerCase().includes(q)) ||
        (p.gatewayOrderId && p.gatewayOrderId.toLowerCase().includes(q)) ||
        (p.receiptNumber && p.receiptNumber.toLowerCase().includes(q)) ||
        (p.plan && p.plan.toLowerCase().includes(q)) ||
        (p.paymentMethod && p.paymentMethod.toLowerCase().includes(q))
    );
  }, [payments, search]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Successful':
        return (
          <span className="history-status status-success">
            <CheckCircle2 size={13} />
            <span>Successful</span>
          </span>
        );
      case 'Pending':
        return (
          <span className="history-status status-pending">
            <Clock size={13} />
            <span>Pending</span>
          </span>
        );
      case 'Refunded':
        return (
          <span className="history-status status-refunded">
            <RefreshCw size={13} />
            <span>Refunded</span>
          </span>
        );
      case 'Failed':
        return (
          <span className="history-status status-failed">
            <XCircle size={13} />
            <span>Failed</span>
          </span>
        );
      default:
        return <span className="history-status status-unknown">{status || 'Unknown'}</span>;
    }
  };

  const handleOpenReceipt = (payment) => {
    if (onViewPaymentReceipt) {
      onViewPaymentReceipt(payment);
    } else {
      setSelectedReceiptPayment(payment);
    }
  };

  const summary = useMemo(() => ({
    matched: filteredPayments.length,
    successful: filteredPayments.filter((payment) => payment.status === 'Successful').length,
    walletTopups: filteredPayments.filter(
      (payment) => payment.paymentType === 'wallet_topup' || payment.plan === 'Wallet Top-up',
    ).length,
  }), [filteredPayments]);

  return (
    <div className="transaction-history-wrapper animate-fade-in">
      {/* Header and Filter Controls */}
      <div className="history-overview" aria-label="Payment history summary">
        <div className="history-overview-item">
          <span className="history-overview-icon overview-total"><FileText size={17} /></span>
          <span><strong>{summary.matched}</strong><small>Matching payments</small></span>
        </div>
        <div className="history-overview-item">
          <span className="history-overview-icon overview-success"><CheckCircle2 size={17} /></span>
          <span><strong>{summary.successful}</strong><small>Successful</small></span>
        </div>
        <div className="history-overview-item">
          <span className="history-overview-icon overview-wallet"><Wallet size={17} /></span>
          <span><strong>{summary.walletTopups}</strong><small>Wallet top-ups</small></span>
        </div>
      </div>

      <div className="table-controls-bar">
        <div className="search-box">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search by Payment ID, Order ID, Receipt..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button className="clear-search-btn" onClick={() => setSearch('')}>
              ×
            </button>
          )}
        </div>

        <div className="filter-group">
          <select
            className="select-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="Successful">Successful</option>
            <option value="Pending">Pending</option>
            <option value="Refunded">Refunded</option>
            <option value="Failed">Failed</option>
          </select>

          <select
            className="select-filter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Types</option>
            <option value="wallet_topup">Wallet Top-up</option>
            <option value="subscription">Subscription</option>
          </select>

          <button className="btn-icon-refresh" onClick={loadHistory} title="Refresh Table">
            <RefreshCw size={16} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading transactions...</p>
        </div>
      )}

      {error && !loading && (
        <div className="alert alert-danger">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button className="btn btn-sm btn-outline ml-auto" onClick={loadHistory}>
            Retry
          </button>
        </div>
      )}

      {/* Payment cards */}
      {!loading && !error && filteredPayments.length > 0 && (
        <div className="payment-history-list" aria-live="polite">
          {filteredPayments.map((payment) => {
            const date = payment.createdAt ? new Date(payment.createdAt) : null;
            const isTopup = payment.paymentType === 'wallet_topup' || payment.plan === 'Wallet Top-up';
            const itemTitle = isTopup ? 'Wallet top-up' : (payment.plan || 'Payment');
            const dateLabel = date && !Number.isNaN(date.getTime())
              ? date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
              : 'Date unavailable';
            const timeLabel = date && !Number.isNaN(date.getTime())
              ? date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
              : '';

            return (
              <article className="payment-history-item" key={payment._id || payment.gatewayOrderId}>
                <div className={`history-item-icon ${isTopup ? 'history-icon-topup' : 'history-icon-plan'}`}>
                  {isTopup ? <Wallet size={19} /> : <CreditCard size={19} />}
                </div>

                <div className="history-item-main">
                  <div className="history-item-title-row">
                    <div className="history-item-title">
                      <strong>{itemTitle}</strong>
                      {payment.receiptNumber && <span>Receipt {payment.receiptNumber}</span>}
                    </div>
                    {getStatusBadge(payment.status)}
                  </div>

                  <div className="history-item-meta">
                    <span>{dateLabel}{timeLabel && ` · ${timeLabel}`}</span>
                    <span className="history-meta-dot" />
                    <span>{payment.paymentMethod || 'UPI / Card'}</span>
                  </div>

                  <div className="history-item-reference">
                    <span>Payment <code>{payment.gatewayPaymentId || 'pay_sb_simulation'}</code></span>
                    {payment.gatewayOrderId && (
                      <span>Order <code>{payment.gatewayOrderId}</code></span>
                    )}
                  </div>
                </div>

                <div className="history-item-amount">
                  <strong>₹{Number(payment.amount || 0).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}</strong>
                  {payment.status === 'Successful' ? (
                    <button
                      className="history-receipt-button"
                      onClick={() => handleOpenReceipt(payment)}
                      title="View or print receipt"
                    >
                      <FileText size={14} />
                      <span>Receipt</span>
                    </button>
                  ) : (
                    <span className="history-no-receipt">No receipt</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && filteredPayments.length === 0 && (
        <div className="payment-history-empty">
          <span className="payment-empty-icon"><Wallet size={25} /></span>
          <h3>No payments to show</h3>
          <p>
            {search || statusFilter !== 'all' || typeFilter !== 'all'
              ? 'No payments match those filters. Try changing your search or filter selections.'
              : 'Your wallet top-ups and payments will appear here when you make your first transaction.'}
          </p>
        </div>
      )}

      {/* Standalone Receipt Modal */}
      {selectedReceiptPayment && (
        <PaymentReceipt
          payment={selectedReceiptPayment}
          onClose={() => setSelectedReceiptPayment(null)}
        />
      )}
    </div>
  );
};

export default TransactionHistory;
