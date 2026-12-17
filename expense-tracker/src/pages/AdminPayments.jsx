import React, { useContext, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle,
  Clock,
  DollarSign,
  Download,
  FileText,
  Filter,
  RefreshCcw,
  Search,
  Shield,
  ShieldAlert,
  Users,
  XCircle
} from 'lucide-react';
import { Navigate } from 'react-router-dom';
import ReceiptModal from '../components/ReceiptModal';
import { AuthContext } from '../context/auth-context';
import { fetchAdminPayments, processAdminRefund } from '../utils/paymentApi';
import './AdminPayments.css';

const AdminPayments = () => {
  const { currentUser } = useContext(AuthContext);

  const [stats, setStats] = useState({
    totalVolume: 0,
    successfulCount: 0,
    pendingCount: 0,
    failedCount: 0,
    refundedCount: 0,
    refundVolume: 0,
  });

  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Refund Modal state
  const [refundModalPayment, setRefundModalPayment] = useState(null);
  const [refundReason, setRefundReason] = useState('Customer requested refund');
  const [refunding, setRefunding] = useState(false);
  const [adminNotice, setAdminNotice] = useState(null);

  // Receipt Modal state
  const [receiptPayment, setReceiptPayment] = useState(null);

  // Security check: Only Admin can access
  const isAdmin = currentUser?.role === 'Admin' || currentUser?.email?.toLowerCase().includes('admin');

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchAdminPayments({
        status: statusFilter,
        search: searchQuery,
      });
      if (data.stats) {
        setStats(data.stats);
      }
      setPayments(data.payments || []);
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadData();
    }
  }, [statusFilter, isAdmin]);

  if (!isAdmin) {
    return (
      <div className="admin-access-denied animate-fade-in">
        <ShieldAlert size={56} className="text-danger" />
        <h2>Access Denied</h2>
        <p className="text-muted">
          This payment management dashboard is restricted to administrators only.
        </p>
      </div>
    );
  }

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  const handleExecuteRefund = async () => {
    if (!refundModalPayment) return;
    setRefunding(true);
    try {
      const res = await processAdminRefund(refundModalPayment._id || refundModalPayment.gatewayOrderId, refundReason);
      setAdminNotice({ type: 'success', text: res.message });
      setRefundModalPayment(null);
      loadData();
    } catch (err) {
      setAdminNotice({ type: 'error', text: err.message || 'Refund processing failed' });
    } finally {
      setRefunding(false);
    }
  };

  return (
    <div className="admin-payments-page animate-fade-in">
      {/* Page Header */}
      <div className="admin-header-row">
        <div>
          <div className="admin-badge">
            <Shield size={14} />
            <span>Admin Control Room</span>
          </div>
          <h2>Payment & Revenue Management</h2>
          <p className="text-muted">
            Monitor real-time payment volume, inspect Razorpay transaction IDs, and process refunds
          </p>
        </div>
        <button className="btn btn-outline" onClick={loadData} title="Refresh records">
          <RefreshCcw size={16} />
          <span>Refresh</span>
        </button>
      </div>

      {adminNotice && (
        <div className={`admin-alert ${adminNotice.type === 'success' ? 'alert-success' : 'alert-danger'}`}>
          {adminNotice.type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
          <span>{adminNotice.text}</span>
          <button className="close-btn" onClick={() => setAdminNotice(null)}>×</button>
        </div>
      )}

      {/* KPI Metric Cards Grid */}
      <div className="admin-kpis-grid">
        <div className="kpi-card">
          <div className="kpi-icon-wrap volume-icon">
            <DollarSign size={22} />
          </div>
          <div>
            <span className="kpi-label">Total Payment Volume</span>
            <strong className="kpi-value text-primary">₹{stats.totalVolume.toLocaleString('en-IN')}</strong>
            <span className="kpi-subtext text-success">
              <ArrowUpRight size={14} /> {stats.successfulCount} captured payments
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-wrap success-icon-bg">
            <CheckCircle size={22} />
          </div>
          <div>
            <span className="kpi-label">Successful Transactions</span>
            <strong className="kpi-value text-success">{stats.successfulCount}</strong>
            <span className="kpi-subtext text-muted">100% Signature Verified</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-wrap pending-icon-bg">
            <Clock size={22} />
          </div>
          <div>
            <span className="kpi-label">Pending Orders</span>
            <strong className="kpi-value text-warning">{stats.pendingCount}</strong>
            <span className="kpi-subtext text-muted">Awaiting webhook or customer action</span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon-wrap refund-icon-bg">
            <RefreshCcw size={22} />
          </div>
          <div>
            <span className="kpi-label">Refunded Volume</span>
            <strong className="kpi-value text-purple">₹{stats.refundVolume.toLocaleString('en-IN')}</strong>
            <span className="kpi-subtext text-muted">{stats.refundedCount} transactions reversed</span>
          </div>
        </div>
      </div>

      {/* Filters & Search Row */}
      <div className="admin-table-card">
        <div className="table-controls-row">
          <div className="status-filter-pills">
            {['all', 'Successful', 'Pending', 'Failed', 'Refunded'].map((st) => (
              <button
                key={st}
                className={`filter-btn ${statusFilter === st ? 'active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="admin-search-form">
            <div className="search-wrap">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Search email, order ID, payment ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="search-input"
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm">
              Search
            </button>
          </form>
        </div>

        {/* Transactions Table */}
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Customer / User</th>
                <th>Plan</th>
                <th>Gateway & Order ID</th>
                <th>Payment ID</th>
                <th>Amount</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-4 text-muted">
                    Loading payments...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-muted">
                    No transactions found.
                  </td>
                </tr>
              ) : (
                payments.map((p) => {
                  const dateStr = p.createdAt
                    ? new Date(p.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'N/A';

                  return (
                    <tr key={p._id || p.gatewayOrderId}>
                      <td className="text-sm">{dateStr}</td>
                      <td>
                        <div className="customer-info">
                          <strong>{p.userName || 'Customer'}</strong>
                          <span className="text-muted text-xs">{p.userEmail || 'registered user'}</span>
                        </div>
                      </td>
                      <td>
                        <span className="plan-badge-sm">{p.plan}</span>
                      </td>
                      <td>
                        <code>{p.gatewayOrderId}</code>
                      </td>
                      <td>
                        {p.gatewayPaymentId ? (
                          <code>{p.gatewayPaymentId}</code>
                        ) : (
                          <span className="text-muted text-xs">—</span>
                        )}
                      </td>
                      <td>
                        <strong>₹{p.amount}</strong>
                      </td>
                      <td>
                        <span className={`status-pill-badge st-${p.status?.toLowerCase()}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="action-buttons-cell">
                          {p.status === 'Successful' && (
                            <>
                              <button
                                className="btn btn-outline btn-xs"
                                onClick={() => setReceiptPayment(p)}
                                title="Inspect Tax Receipt"
                              >
                                <FileText size={13} />
                                <span>Receipt</span>
                              </button>
                              <button
                                className="btn btn-outline-danger btn-xs"
                                onClick={() => setRefundModalPayment(p)}
                                title="Process Refund"
                              >
                                <span>Refund</span>
                              </button>
                            </>
                          )}
                          {p.status === 'Refunded' && (
                            <span className="text-muted text-xs">Reversed</span>
                          )}
                          {p.status === 'Failed' && (
                            <span className="text-danger text-xs">{p.errorMessage || 'Failed'}</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tax Invoice Receipt Modal */}
      {receiptPayment && (
        <ReceiptModal
          isOpen={Boolean(receiptPayment)}
          onClose={() => setReceiptPayment(null)}
          payment={receiptPayment}
        />
      )}

      {/* Refund Confirmation Modal */}
      {refundModalPayment && (
        <div className="modal-overlay animate-fade-in" onClick={() => setRefundModalPayment(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Initiate Payment Refund</h3>
              <button className="close-btn" onClick={() => setRefundModalPayment(null)}>×</button>
            </div>
            <div className="modal-body">
              <p>
                You are about to issue a full refund of <strong>₹{refundModalPayment.amount}</strong> for:
              </p>
              <div className="refund-summary-box">
                <div>
                  <span className="text-muted">Order ID:</span> <code>{refundModalPayment.gatewayOrderId}</code>
                </div>
                <div>
                  <span className="text-muted">Payment ID:</span> <code>{refundModalPayment.gatewayPaymentId || 'N/A'}</code>
                </div>
                <div>
                  <span className="text-muted">Plan:</span> <strong>{refundModalPayment.plan}</strong>
                </div>
              </div>
              <div className="refund-warning-alert">
                <AlertTriangle size={18} className="text-danger" />
                <span>
                  Issuing this refund will automatically revert the customer's subscription back to the Free plan.
                </span>
              </div>
              <div className="form-group mt-3">
                <label className="form-label">Refund Reason (logged for auditing):</label>
                <input
                  type="text"
                  className="form-input"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="e.g. Customer requested refund within 7-day guarantee"
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                className="btn btn-outline"
                onClick={() => setRefundModalPayment(null)}
                disabled={refunding}
              >
                Cancel
              </button>
              <button
                className="btn btn-danger"
                onClick={handleExecuteRefund}
                disabled={refunding}
              >
                {refunding ? 'Reversing...' : 'Confirm & Issue Refund'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPayments;
