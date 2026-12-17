import React, { useRef } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Printer,
  ShieldCheck,
  X
} from 'lucide-react';
import './ReceiptModal.css';

const PaymentReceipt = ({ payment, onClose }) => {
  const receiptRef = useRef(null);

  if (!payment) return null;

  const dateFormatted = payment.createdAt
    ? new Date(payment.createdAt).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : new Date().toLocaleString('en-IN');

  const amount = Number(payment.amount || 0);
  const gstRate = 0.18;
  const baseAmount = amount / (1 + gstRate);
  const totalTax = amount - baseAmount;
  const cgst = totalTax / 2;
  const sgst = totalTax / 2;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadText = () => {
    const textContent = `
==================================================
           EXPENSETRACK TECHNOLOGIES
          OFFICIAL TRANSACTION RECEIPT
==================================================
Receipt Number:   ${payment.receiptNumber || 'RCPT_' + payment._id}
Date & Time:      ${dateFormatted}
Status:           ${payment.status || 'Successful'}
--------------------------------------------------
CUSTOMER DETAILS:
Name:             ${payment.userName || 'Expense Tracker User'}
Email:            ${payment.userEmail || 'customer@example.com'}
--------------------------------------------------
PAYMENT DETAILS:
Payment Gateway:  Razorpay
Gateway Order ID: ${payment.gatewayOrderId || 'N/A'}
Gateway Pay ID:   ${payment.gatewayPaymentId || 'N/A'}
Payment Method:   ${payment.paymentMethod || 'UPI / Card'}
Payment Type:     ${payment.paymentType === 'wallet_topup' ? 'Wallet Balance Top-up' : (payment.plan || 'Standard Payment')}
--------------------------------------------------
BREAKDOWN (INR):
Base Amount:      ₹${baseAmount.toFixed(2)}
CGST (9%):        ₹${cgst.toFixed(2)}
SGST (9%):        ₹${sgst.toFixed(2)}
--------------------------------------------------
TOTAL PAID:       ₹${amount.toFixed(2)}
--------------------------------------------------
Thank you for using ExpenseTrack!
This is a computer-generated tax receipt.
==================================================
`;
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Receipt_${payment.receiptNumber || payment._id}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="receipt-modal-backdrop animate-fade-in" onClick={onClose}>
      <div
        className="receipt-modal-container"
        onClick={(e) => e.stopPropagation()}
        ref={receiptRef}
      >
        {/* Modal Actions */}
        <div className="receipt-modal-actions no-print">
          <div className="receipt-actions-left">
            <button className="btn-receipt-action" onClick={handlePrint} title="Print or save as PDF">
              <Printer size={16} />
              <span>Print / Save PDF</span>
            </button>
            <button className="btn-receipt-action" onClick={handleDownloadText} title="Download receipt details">
              <Download size={16} />
              <span>Details</span>
            </button>
          </div>
          <button className="btn-receipt-close" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {/* Printable Receipt Paper */}
        <div className="receipt-paper">
          <div className="receipt-header">
            <div className="receipt-brand">
              <div className="receipt-logo">
                <FileText size={24} />
              </div>
              <div>
                <h3 className="receipt-company">ExpenseTrack Technologies</h3>
                <span className="receipt-sub">Secure Payment Gateway Receipt</span>
              </div>
            </div>
            <div className="receipt-badge-status status-success">
              <CheckCircle2 size={15} />
              <span>{payment.status || 'Paid'}</span>
            </div>
          </div>

          <div className="receipt-total-hero">
            <div>
              <span className="receipt-total-kicker">PAYMENT CONFIRMED</span>
              <strong className="receipt-total-amount">
                ₹{amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
              <span className="receipt-total-caption">Total amount paid</span>
            </div>
            <span className="receipt-type-tag">
              {payment.paymentType === 'wallet_topup' ? 'Wallet top-up' : 'Subscription'}
            </span>
          </div>

          <div className="receipt-meta-grid">
            <div className="receipt-meta-col">
              <span className="receipt-meta-label">Receipt Number</span>
              <span className="receipt-meta-val font-mono">
                {payment.receiptNumber || `RCPT_${payment._id?.slice(-8)}`}
              </span>
            </div>
            <div className="receipt-meta-col">
              <span className="receipt-meta-label">Transaction Date</span>
              <span className="receipt-meta-val">{dateFormatted}</span>
            </div>
            <div className="receipt-meta-col">
              <span className="receipt-meta-label">Customer Name</span>
              <span className="receipt-meta-val">{payment.userName || 'Account Holder'}</span>
            </div>
            <div className="receipt-meta-col">
              <span className="receipt-meta-label">Registered Email</span>
              <span className="receipt-meta-val">{payment.userEmail || 'user@expensetrack.com'}</span>
            </div>
          </div>

          <div className="receipt-divider"></div>

          <div className="receipt-gateway-box">
            <div className="receipt-gateway-header">
              <ShieldCheck size={16} className="text-primary" />
              <span>Verified Gateway Transaction Details</span>
            </div>
            <div className="receipt-gateway-grid">
              <div>
                <span className="receipt-meta-label">Gateway:</span>
                <span className="receipt-meta-val">Razorpay Checkout</span>
              </div>
              <div>
                <span className="receipt-meta-label">Payment ID:</span>
                <span className="receipt-meta-val font-mono">
                  {payment.gatewayPaymentId || 'pay_sb_simulation'}
                </span>
              </div>
              <div>
                <span className="receipt-meta-label">Order ID:</span>
                <span className="receipt-meta-val font-mono">
                  {payment.gatewayOrderId || 'N/A'}
                </span>
              </div>
              <div>
                <span className="receipt-meta-label">Payment Method:</span>
                <span className="receipt-meta-val font-capitalize">
                  {payment.paymentMethod || 'UPI / Card'}
                </span>
              </div>
            </div>
          </div>

          {/* Line Item */}
          <div className="receipt-table-wrapper">
            <table className="receipt-table">
              <thead>
                <tr>
                  <th>Description</th>
                  <th className="text-center">Type</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <strong>
                      {payment.paymentType === 'wallet_topup' ? 'Wallet Top-up Balance Credit' : (payment.plan || 'Subscription')}
                    </strong>
                    <p className="text-muted text-xs">
                      {payment.paymentType === 'wallet_topup'
                        ? 'Added to Expense Tracker Wallet (Independent of bank balances)'
                        : 'ExpenseTrack Premium Subscription Access'}
                    </p>
                  </td>
                  <td className="text-center">
                    <span className="receipt-tag">
                      {payment.paymentType === 'wallet_topup' ? 'Wallet Top-up' : 'Service'}
                    </span>
                  </td>
                  <td className="text-right font-mono">₹{baseAmount.toFixed(2)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Tax Breakdown & Total */}
          <div className="receipt-summary-box">
            <div className="receipt-summary-row">
              <span>Subtotal:</span>
              <span className="font-mono">₹{baseAmount.toFixed(2)}</span>
            </div>
            <div className="receipt-summary-row text-muted">
              <span>CGST (9%):</span>
              <span className="font-mono">₹{cgst.toFixed(2)}</span>
            </div>
            <div className="receipt-summary-row text-muted">
              <span>SGST (9%):</span>
              <span className="font-mono">₹{sgst.toFixed(2)}</span>
            </div>
            <div className="receipt-divider"></div>
            <div className="receipt-summary-row total-row">
              <span>Total Paid:</span>
              <span className="receipt-total-val font-mono">₹{amount.toFixed(2)}</span>
            </div>
          </div>

          {/* Footer note */}
          <div className="receipt-footer">
            <div className="receipt-security-note">
              <ShieldCheck size={14} />
              <span>Secured with 256-Bit SSL encryption. Razorpay Payment Gateway.</span>
            </div>
            <p className="receipt-disclaimer">
              This is an electronically generated receipt and does not require a physical signature.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentReceipt;
