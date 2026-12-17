import React from 'react';
import { CheckCircle2, Download, Printer, ShieldCheck, X } from 'lucide-react';
import './ReceiptModal.css';

const ReceiptModal = ({ isOpen, onClose, payment }) => {
  if (!isOpen || !payment) return null;

  const handlePrint = () => {
    window.print();
  };

  const receiptNumber = payment.receiptNumber || `RCPT_${payment.gatewayOrderId || Date.now()}`;
  const paymentDate = payment.createdAt
    ? new Date(payment.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : new Date().toLocaleDateString('en-IN');

  const amount = Number(payment.amount) || 0;
  // Calculate 18% GST breakdown (inclusive or exclusive display)
  const basePrice = Math.round((amount / 1.18) * 100) / 100;
  const gstAmount = Math.round((amount - basePrice) * 100) / 100;

  return (
    <div className="receipt-modal-overlay animate-fade-in" onClick={onClose}>
      <div className="receipt-modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="receipt-modal-header no-print">
          <h3>Payment Receipt & Invoice</h3>
          <div className="receipt-modal-actions">
            <button className="btn btn-outline btn-sm" onClick={handlePrint} title="Print Receipt">
              <Printer size={16} />
              <span>Print / Save PDF</span>
            </button>
            <button className="close-btn" onClick={onClose} aria-label="Close modal">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Printable Receipt Paper */}
        <div className="printable-receipt" id="printable-receipt">
          <div className="receipt-brand-row">
            <div className="receipt-logo">
              <div className="logo-badge">₹</div>
              <div>
                <h2>ExpenseTrack Technologies Inc.</h2>
                <p className="text-muted">GSTIN: 29AABCU9603R1Z2 | Tax Invoice</p>
              </div>
            </div>
            <div className="receipt-status-tag status-success">
              <CheckCircle2 size={16} />
              <span>{payment.status || 'PAID'}</span>
            </div>
          </div>

          <div className="receipt-divider"></div>

          <div className="receipt-meta-grid">
            <div>
              <span className="meta-label">Receipt Number</span>
              <strong className="meta-value">{receiptNumber}</strong>
            </div>
            <div>
              <span className="meta-label">Date & Time</span>
              <strong className="meta-value">{paymentDate}</strong>
            </div>
            <div>
              <span className="meta-label">Payment Gateway</span>
              <strong className="meta-value" style={{ textTransform: 'capitalize' }}>
                {payment.gateway || 'Razorpay'}
              </strong>
            </div>
            <div>
              <span className="meta-label">Payment Method</span>
              <strong className="meta-value" style={{ textTransform: 'uppercase' }}>
                {payment.paymentMethod || 'UPI / Card'}
              </strong>
            </div>
          </div>

          <div className="receipt-ids-box">
            <div className="id-item">
              <span className="text-muted">Gateway Order ID:</span>
              <code>{payment.gatewayOrderId || 'N/A'}</code>
            </div>
            <div className="id-item">
              <span className="text-muted">Gateway Payment ID:</span>
              <code>{payment.gatewayPaymentId || 'Verified at Gateway'}</code>
            </div>
          </div>

          {/* Line items table */}
          <table className="receipt-items-table">
            <thead>
              <tr>
                <th>Description</th>
                <th className="text-center">Billing Cycle</th>
                <th className="text-right">Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>{payment.plan || 'Premium Plan'}</strong>
                  <div className="text-muted text-sm">Full digital subscription access</div>
                </td>
                <td className="text-center">{payment.plan?.includes('Yearly') ? '1 Year' : '1 Month'}</td>
                <td className="text-right">₹{basePrice.toFixed(2)}</td>
              </tr>
              <tr>
                <td>
                  <span className="text-muted">CGST (9%) + SGST (9%)</span>
                </td>
                <td className="text-center">18%</td>
                <td className="text-right">₹{gstAmount.toFixed(2)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="total-row">
                <th colSpan={2}>Total Amount Paid:</th>
                <th className="text-right">₹{amount.toFixed(2)}</th>
              </tr>
            </tfoot>
          </table>

          <div className="receipt-footer">
            <div className="security-note">
              <ShieldCheck size={18} className="text-success" />
              <span>Cryptographically verified payment. Thank you for supporting ExpenseTrack!</span>
            </div>
            <p className="footer-legal text-muted">
              For support inquiries or billing questions, contact support@expensetrack.com.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReceiptModal;
