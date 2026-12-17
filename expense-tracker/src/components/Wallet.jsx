import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Info,
  Landmark,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Wallet as WalletIcon
} from 'lucide-react';
import { fetchWalletBalance, transferWalletToAccount } from '../utils/paymentApi';
import './SummaryCard.css';

const Wallet = ({ onAddMoneyClick, onTransferSuccess }) => {
  const [wallet, setWallet] = useState(null);
  const [loading, setLoading] = useState(true);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferNotes, setTransferNotes] = useState('');
  const [transferSubmitting, setTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState('');
  const [transferSuccess, setTransferSuccess] = useState('');

  const loadBalance = async () => {
    setLoading(true);
    try {
      const data = await fetchWalletBalance();
      setWallet(data);
    } catch (err) {
      console.error('Error loading wallet:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBalance();
  }, []);

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    setTransferError('');
    setTransferSuccess('');

    const num = Number(transferAmount);
    if (!num || num <= 0) {
      setTransferError('Please enter a valid transfer amount');
      return;
    }

    if (num > (wallet?.balance || 0)) {
      setTransferError('Transfer amount exceeds your current wallet balance');
      return;
    }

    setTransferSubmitting(true);
    try {
      const res = await transferWalletToAccount({
        accountId: 'primary_bank',
        amount: num,
        notes: transferNotes || 'Wallet payout to bank',
      });
      setTransferSuccess(res.message || `Transferred ₹${num} successfully`);
      setTransferAmount('');
      setTransferNotes('');
      loadBalance();
      if (onTransferSuccess) onTransferSuccess();
      setTimeout(() => setTransferModalOpen(false), 1500);
    } catch (err) {
      setTransferError(err.message || 'Transfer failed');
    } finally {
      setTransferSubmitting(false);
    }
  };

  const balance = Number(wallet?.balance || 0);

  return (
    <div className="wallet-component animate-fade-in">
      {/* Wallet Virtual Card Banner */}
      <div className="wallet-card-virtual">
        <div className="wallet-card-top">
          <div className="wallet-card-chip"></div>
          <div className="wallet-card-brand">
            <WalletIcon size={22} />
            <span>ExpenseTrack Wallet</span>
          </div>
        </div>

        <div className="wallet-balance-section">
          <span className="wallet-balance-label">Current Available Balance</span>
          <h1 className="wallet-balance-display font-mono">
            ₹{balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </h1>
        </div>

        <div className="wallet-card-bottom">
          <div className="wallet-holder-info">
            <span className="wallet-label">ACCOUNT STATUS</span>
            <span className="wallet-val status-active">● Active & Protected</span>
          </div>
          <div className="wallet-quick-actions">
            <button className="btn-wallet-action btn-add-funds" onClick={onAddMoneyClick}>
              <Plus size={16} />
              <span>Add Money</span>
            </button>
            <button
              className="btn-wallet-action btn-withdraw"
              onClick={() => setTransferModalOpen(true)}
              disabled={balance <= 0}
            >
              <Send size={15} />
              <span>Transfer</span>
            </button>
          </div>
        </div>
      </div>

      {/* Aggregate Statistics */}
      <div className="wallet-stats-grid">
        <div className="wallet-stat-card">
          <div className="stat-icon-wrapper stat-deposit">
            <TrendingUp size={20} />
          </div>
          <div>
            <span className="stat-label">Total Deposited</span>
            <h4 className="stat-value font-mono">
              ₹{(wallet?.totalDeposited || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h4>
          </div>
        </div>

        <div className="wallet-stat-card">
          <div className="stat-icon-wrapper stat-spent">
            <TrendingDown size={20} />
          </div>
          <div>
            <span className="stat-label">Total Spent / Payout</span>
            <h4 className="stat-value font-mono">
              ₹{(wallet?.totalSpent || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h4>
          </div>
        </div>

        <div className="wallet-stat-card">
          <div className="stat-icon-wrapper stat-refunded">
            <RefreshCw size={20} />
          </div>
          <div>
            <span className="stat-label">Total Refunded</span>
            <h4 className="stat-value font-mono">
              ₹{(wallet?.totalRefunded || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </h4>
          </div>
        </div>
      </div>

      {/* Isolation Notice Banner */}
      <div className="wallet-notice-card">
        <Info size={18} className="text-primary mt-0.5" />
        <div className="notice-content">
          <strong>Independent Balance Ledger:</strong>
          <p>
            Your wallet balance is maintained separately from actual bank account balances. Money added via
            the Razorpay payment gateway is recorded as a wallet top-up transfer, not automatically as taxable income.
          </p>
        </div>
      </div>

      {/* Transfer to Bank Modal */}
      {transferModalOpen && (
        <div className="modal-backdrop animate-fade-in" onClick={() => setTransferModalOpen(false)}>
          <div className="modal-content wallet-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Transfer from Wallet to Bank</h3>
              <button className="btn-close" onClick={() => setTransferModalOpen(false)}>×</button>
            </div>

            <form onSubmit={handleTransferSubmit}>
              <div className="modal-body">
                {transferError && <div className="alert alert-danger">{transferError}</div>}
                {transferSuccess && <div className="alert alert-success">{transferSuccess}</div>}

                <div className="form-group">
                  <label>Available Balance</label>
                  <p className="font-mono font-bold text-lg text-primary">₹{balance.toFixed(2)}</p>
                </div>

                <div className="form-group">
                  <label>Transfer Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    max={balance}
                    step="0.01"
                    placeholder="Enter amount to transfer"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Notes (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Transfer to primary savings"
                    value={transferNotes}
                    onChange={(e) => setTransferNotes(e.target.value)}
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setTransferModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={transferSubmitting || balance <= 0}
                >
                  {transferSubmitting ? 'Transferring...' : 'Confirm Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Wallet;
