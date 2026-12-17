import { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Landmark,
  Layers,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { ExpenseContext } from '../context/ExpenseContext';
import { formatCurrency } from '../utils/calculations';
import './Finance.css';

// ─── Constants ────────────────────────────────────────────────────────────────

const ACCOUNT_TYPES = [
  'Cash Account',
  'Bank Account',
  'Savings Account',
  'Credit Card',
  'Loan Account',
  'Investment Account',
];

/** Map account type → icon component */
const ACCOUNT_ICON_MAP = {
  'Cash Account':       <Wallet size={22} />,
  'Bank Account':       <Landmark size={22} />,
  'Savings Account':    <PiggyBank size={22} />,
  'Credit Card':        <CreditCard size={22} />,
  'Investment Account': <TrendingUp size={22} />,
  'Loan Account':       <DollarSign size={22} />,
};

const BLANK_ACCOUNT_FORM = {
  name: '',
  type: 'Bank Account',
  openingBalance: '',
  currency: '₹',
  institutionName: '',
  accountNumberMasked: '',
  notes: '',
};

const BLANK_TRANSFER_FORM = {
  fromAccountId: '',
  toAccountId: '',
  amount: '',
  notes: '',
  paymentMethod: 'Bank Transfer',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Format a numeric value as currency */
const money = (val, curr) => formatCurrency(Number(val) || 0, curr);

/** Return the icon for a given account type */
const getAccountIcon = (type) => ACCOUNT_ICON_MAP[type] ?? <Layers size={22} />;

// ─── Sub-components ───────────────────────────────────────────────────────────

/** One KPI tile displayed in the summary grid */
function SummaryCard({ label, value, valueClass, note }) {
  return (
    <article className="finance-stat">
      <span>{label}</span>
      <strong className={valueClass}>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

/** Single account card */
function AccountCard({ acc, currency, onEdit, onDelete, onTransfer }) {
  const isNegative = acc.currentBalance < 0;
  const cssType    = acc.type.toLowerCase().replace(/\s+/g, '-');

  const confirmDelete = () => {
    if (window.confirm(`Delete ${acc.name}? Transactions will remain linked.`)) {
      onDelete(acc.id);
    }
  };

  return (
    <article className={`account-card card ${cssType}`}>
      {/* Header row */}
      <div className="account-card-header">
        <div className="account-icon-wrapper">{getAccountIcon(acc.type)}</div>
        <div className="account-card-titles">
          <h4>{acc.name}</h4>
          <span className="account-type-pill">{acc.type}</span>
        </div>
        <div className="account-card-actions">
          <button className="icon-button" title="Edit Account" onClick={() => onEdit(acc)}>
            <Pencil size={15} />
          </button>
          <button className="icon-button danger-icon" title="Delete Account" onClick={confirmDelete}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Current balance */}
      <div className="account-balance-section">
        <small>Current Balance</small>
        <div className={`account-balance-amount ${isNegative ? 'text-danger' : 'text-success'}`}>
          {money(acc.currentBalance, acc.currency || currency)}
        </div>
      </div>

      {/* Optional details */}
      <div className="account-details-list">
        {acc.institutionName && (
          <div><span>Institution:</span> <strong>{acc.institutionName}</strong></div>
        )}
        {acc.accountNumberMasked && (
          <div><span>Account:</span> <code>{acc.accountNumberMasked}</code></div>
        )}
        <div>
          <span>Opening Balance:</span>
          <span>{money(acc.openingBalance, acc.currency || currency)}</span>
        </div>
        {acc.notes && <p className="account-notes-text">{acc.notes}</p>}
      </div>

      {/* Footer action */}
      <div className="account-card-footer">
        <button className="btn btn-outline btn-sm full-width" onClick={() => onTransfer(acc.id)}>
          <ArrowRight size={14} /> Transfer Funds
        </button>
      </div>
    </article>
  );
}

/** Generic modal backdrop + container */
function Modal({ children, className = '', onClose }) {
  return (
    <div className="finance-modal-backdrop">
      <div className={`finance-modal ${className}`} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  );
}

/** Shared modal header with title and close button */
function ModalHeader({ eyebrow, title, onClose }) {
  return (
    <div className="section-title">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h3>{title}</h3>
      </div>
      <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
        <X size={19} />
      </button>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const Accounts = () => {
  const { accounts, addAccount, updateAccount, deleteAccount, transferMoney, currency } =
    useContext(ExpenseContext);

  // Modal visibility
  const [formOpen, setFormOpen]         = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);

  // Which account is being edited (null = create mode)
  const [editing, setEditing] = useState(null);

  // User-facing feedback
  const [error, setError]         = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form state
  const [form, setForm]               = useState({ ...BLANK_ACCOUNT_FORM, currency: currency || '₹' });
  const [transferForm, setTransferForm] = useState(BLANK_TRANSFER_FORM);

  // ── Derived totals ──────────────────────────────────────────────────────────

  const totals = useMemo(() => {
    let assets = 0;
    let liabilities = 0;

    for (const acc of accounts) {
      const bal = Number(acc.currentBalance || 0);
      // Any negative balance = liability; any positive = asset
      if (bal < 0) liabilities += Math.abs(bal);
      else          assets      += bal;
    }

    return { assets, liabilities, netWorth: assets - liabilities };
  }, [accounts]);

  // ── Generic helpers ─────────────────────────────────────────────────────────

  const clearMessages = () => { setError(''); setSuccessMsg(''); };

  /** Returns an onChange handler that patches a single field in `form` */
  const patchForm = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  /** Returns an onChange handler that patches a single field in `transferForm` */
  const patchTransferForm = (field) => (e) =>
    setTransferForm((prev) => ({ ...prev, [field]: e.target.value }));

  // ── Account handlers ────────────────────────────────────────────────────────

  const openCreate = () => {
    setEditing(null);
    setForm({ ...BLANK_ACCOUNT_FORM, currency: currency || '₹' });
    clearMessages();
    setFormOpen(true);
  };

  const openEdit = (acc) => {
    setEditing(acc);
    setForm({
      name:                acc.name,
      type:                acc.type,
      openingBalance:      acc.openingBalance,
      currency:            acc.currency || currency,
      institutionName:     acc.institutionName     ?? '',
      accountNumberMasked: acc.accountNumberMasked ?? '',
      notes:               acc.notes               ?? '',
    });
    clearMessages();
    setFormOpen(true);
  };

  const saveAccount = (e) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) return setError('Account name is required.');

    try {
      if (editing) {
        updateAccount(editing.id, {
          name:                form.name,
          type:                form.type,
          institutionName:     form.institutionName,
          accountNumberMasked: form.accountNumberMasked,
          notes:               form.notes,
        });
        setSuccessMsg(`Account '${form.name}' updated successfully.`);
      } else {
        addAccount(form);
        setSuccessMsg(
          `Account '${form.name}' created with opening balance of ${money(form.openingBalance || 0, currency)}.`
        );
      }
      setFormOpen(false);
    } catch (err) {
      setError(err.message);
    }
  };

  // ── Transfer handlers ───────────────────────────────────────────────────────

  const openTransfer = (sourceId = null) => {
    const fromId = sourceId || accounts[0]?.id || '';
    const toId   = accounts.find((a) => a.id !== fromId)?.id || '';
    setTransferForm({ ...BLANK_TRANSFER_FORM, fromAccountId: fromId, toAccountId: toId });
    clearMessages();
    setTransferOpen(true);
  };

  const executeTransfer = (e) => {
    e.preventDefault();
    setError('');
    try {
      transferMoney(transferForm);
      setSuccessMsg('Transfer completed successfully!');
      setTransferOpen(false);
    } catch (err) {
      setError(err.message);
    }
  };

  // Derive transfer account names for the flow indicator
  const findAccountName = (id, fallback) =>
    accounts.find((a) => a.id === id)?.name || fallback;

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <section className="finance-page animate-fade-in">

      {/* ── Page Header ── */}
      <div className="finance-heading">
        <div>
          <p className="eyebrow">PORTFOLIO & ASSETS</p>
          <h2>Accounts & Fund Transfers</h2>
          <p className="finance-subtitle">
            Manage your Cash, Bank, Savings, Credit Cards, and Investment accounts in one place.
          </p>
        </div>
        <div className="finance-heading-actions">
          <Link to="/wallet" className="btn btn-outline">
            <Wallet size={17} /> Wallet & Add Money
          </Link>
          <button className="btn btn-outline" onClick={() => openTransfer()}>
            <ArrowLeftRight size={17} /> Transfer Money
          </button>
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={17} /> Add Account
          </button>
        </div>
      </div>

      {/* ── Alerts ── */}
      {successMsg && <div className="finance-alert success-alert">{successMsg}</div>}
      {error && !formOpen && !transferOpen && (
        <div className="finance-error" role="alert">{error}</div>
      )}

      {/* ── KPI Summary ── */}
      <div className="finance-summary-grid">
        <SummaryCard
          label="Net Financial Position"
          value={money(totals.netWorth, currency)}
          valueClass={totals.netWorth >= 0 ? 'text-success' : 'text-danger'}
          note="Total Assets minus Liabilities"
        />
        <SummaryCard
          label="Total Liquid Assets"
          value={money(totals.assets, currency)}
          valueClass="text-primary"
          note="Cash, Bank, Savings & Investments"
        />
        <SummaryCard
          label="Total Liabilities"
          value={money(totals.liabilities, currency)}
          valueClass="text-warning"
          note="Credit card dues & loan liabilities"
        />
        <SummaryCard
          label="Registered Accounts"
          value={accounts.length}
          note="Active financial accounts"
        />
      </div>

      {/* ── Accounts Grid ── */}
      <div className="section-title">
        <div>
          <h3>All Accounts</h3>
          <span>Overview of balances and institutions</span>
        </div>
      </div>

      <div className="accounts-grid">
        {accounts.map((acc) => (
          <AccountCard
            key={acc.id}
            acc={acc}
            currency={currency}
            onEdit={openEdit}
            onDelete={deleteAccount}
            onTransfer={openTransfer}
          />
        ))}
      </div>

      {/* ── Add / Edit Account Modal ── */}
      {formOpen && (
        <Modal onClose={() => setFormOpen(false)}>
          <form onSubmit={saveAccount}>
            <ModalHeader
              eyebrow="ACCOUNTS"
              title={editing ? 'Edit Account' : 'Create New Account'}
              onClose={() => setFormOpen(false)}
            />

            {error && <p className="finance-error" role="alert">{error}</p>}

            <div className="finance-form-grid">
              <label>
                Account Name *
                <input
                  className="form-input"
                  required
                  value={form.name}
                  onChange={patchForm('name')}
                  placeholder="e.g. HDFC Main Savings / Cash Wallet"
                />
              </label>

              <label>
                Account Type *
                <select className="form-select" value={form.type} onChange={patchForm('type')}>
                  {ACCOUNT_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </label>

              {!editing && (
                <label>
                  Opening Balance ({currency})
                  <input
                    className="form-input"
                    type="number"
                    step="0.01"
                    value={form.openingBalance}
                    onChange={patchForm('openingBalance')}
                    placeholder="e.g. 10000"
                  />
                </label>
              )}

              <label>
                Institution / Provider
                <input
                  className="form-input"
                  value={form.institutionName}
                  onChange={patchForm('institutionName')}
                  placeholder="e.g. HDFC, SBI, Zerodha"
                />
              </label>

              <label>
                Masked Number / Identifier
                <input
                  className="form-input"
                  value={form.accountNumberMasked}
                  onChange={patchForm('accountNumberMasked')}
                  placeholder="e.g. ••••4512"
                />
              </label>

              <label className="full-width">
                Notes / Remarks
                <input
                  className="form-input"
                  value={form.notes}
                  onChange={patchForm('notes')}
                  placeholder="Purpose of this account"
                />
              </label>
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {editing ? 'Save Changes' : 'Create Account'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Transfer Modal ── */}
      {transferOpen && (
        <Modal className="pay-modal" onClose={() => setTransferOpen(false)}>
          <form onSubmit={executeTransfer}>
            <ModalHeader
              eyebrow="MONEY TRANSFER SYSTEM"
              title="Account-to-Account Transfer"
              onClose={() => setTransferOpen(false)}
            />

            {error && <p className="finance-error" role="alert">{error}</p>}

            {/* Flow indicator */}
            <div className="transfer-flow-indicator">
              <div className="flow-step">
                <small>From Source</small>
                <strong>{findAccountName(transferForm.fromAccountId, 'Source')}</strong>
              </div>
              <ArrowRight size={22} className="flow-arrow" />
              <div className="flow-step">
                <small>To Destination</small>
                <strong>{findAccountName(transferForm.toAccountId, 'Destination')}</strong>
              </div>
            </div>

            <div className="finance-form-grid">
              <label>
                From Account (Source) *
                <select
                  className="form-select"
                  value={transferForm.fromAccountId}
                  onChange={patchTransferForm('fromAccountId')}
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({money(acc.currentBalance, currency)})
                    </option>
                  ))}
                </select>
              </label>

              <label>
                To Account (Destination) *
                <select
                  className="form-select"
                  value={transferForm.toAccountId}
                  onChange={patchTransferForm('toAccountId')}
                >
                  {accounts
                    .filter((acc) => acc.id !== transferForm.fromAccountId)
                    .map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({money(acc.currentBalance, currency)})
                      </option>
                    ))}
                </select>
              </label>

              <label>
                Transfer Amount ({currency}) *
                <input
                  className="form-input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  autoFocus
                  value={transferForm.amount}
                  onChange={patchTransferForm('amount')}
                  placeholder="0.00"
                />
              </label>

              <label>
                Transfer Mode
                <select
                  className="form-select"
                  value={transferForm.paymentMethod}
                  onChange={patchTransferForm('paymentMethod')}
                >
                  <option value="Bank Transfer">Bank Transfer / IMPS / NEFT</option>
                  <option value="UPI">UPI Transfer</option>
                  <option value="Cash">Cash Deposit / Withdrawal</option>
                  <option value="Cheque">Cheque Clearance</option>
                </select>
              </label>

              <label className="full-width">
                Transfer Description / Reason
                <input
                  className="form-input"
                  value={transferForm.notes}
                  onChange={patchTransferForm('notes')}
                  placeholder="e.g. ATM cash withdrawal, emergency savings transfer"
                />
              </label>
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-outline" onClick={() => setTransferOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                <CheckCircle2 size={16} /> Execute Transfer
              </button>
            </div>
          </form>
        </Modal>
      )}

    </section>
  );
};

export default Accounts;
