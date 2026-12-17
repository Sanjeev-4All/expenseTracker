import { useContext, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building,
  CheckCircle2,
  CreditCard,
  History,
  Lock,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X
} from 'lucide-react';
import { ExpenseContext } from '../context/ExpenseContext';
import { formatCurrency } from '../utils/calculations';
import './Finance.css';
import './Beneficiaries.css';

const beneficiaryTypes = [
  'Family',
  'Friend',
  'Vendor',
  'Business',
  'Bank Account',
  'Utility',
  'Rent',
  'Education',
  'Other'
];

const beneficiaryFilters = ['All', 'Family', 'Friend', 'Vendor', 'Rent', 'Utility'];

const asMoney = (val, curr) => formatCurrency(Number(val) || 0, curr);

const createBeneficiaryForm = (beneficiary) => ({
  name: beneficiary?.name || '',
  accountType: beneficiary?.accountType || beneficiary?.type || beneficiaryTypes[0],
  nickname: beneficiary?.nickname || '',
  bankName: beneficiary?.bankName || '',
  accountHolderName: beneficiary?.accountHolderName || beneficiary?.accountHolder || '',
  // Account numbers are not loaded into the edit form; users must enter them again.
  accountNumber: '',
  ifscCode: beneficiary?.ifscCode || beneficiary?.ifsc || '',
  upiId: beneficiary?.upiId || '',
  phoneNumber: beneficiary?.phoneNumber || beneficiary?.phone || '',
  email: beneficiary?.email || '',
  category: beneficiary?.category || '',
  status: beneficiary?.status || 'Active',
  notes: beneficiary?.notes || '',
});

const createPaymentForm = (accounts, beneficiary) => ({
  amount: '',
  accountId: accounts[0]?.id || '',
  paymentMethod: !beneficiary || beneficiary.upiId ? 'UPI' : 'Bank Transfer',
  description: beneficiary ? `Payment to ${beneficiary.name}` : '',
  category: beneficiary
    ? beneficiary.category || 'Beneficiary Transfer'
    : 'Beneficiary Payment',
});

const getPayments = (beneficiary) => beneficiary.payments || [];

const getPaymentMetrics = (beneficiaries) => {
  const currentDate = new Date();

  return beneficiaries.reduce(
    (metrics, beneficiary) => {
      const payments = getPayments(beneficiary);
      metrics.totalPaymentsCount += payments.length;

      payments.forEach((payment) => {
        const amount = Number(payment.amount || 0);
        metrics.totalDisbursed += amount;

        const paymentDate = new Date(payment.paymentDate || payment.date);
        if (
          paymentDate.getMonth() === currentDate.getMonth() &&
          paymentDate.getFullYear() === currentDate.getFullYear()
        ) {
          metrics.thisMonthDisbursed += amount;
        }
      });

      return metrics;
    },
    { totalPaymentsCount: 0, totalDisbursed: 0, thisMonthDisbursed: 0 }
  );
};

const matchesBeneficiary = (beneficiary, search, categoryFilter) => {
  const beneficiaryType = beneficiary.accountType || beneficiary.type || '';
  const searchText = `${beneficiary.name} ${beneficiary.nickname || ''} ${beneficiaryType} ${beneficiary.bankName || ''} ${beneficiary.category || ''}`
    .toLowerCase();
  const matchesSearch = searchText.includes(search.toLowerCase());
  const matchesCategory =
    categoryFilter === 'All' ||
    beneficiaryType === categoryFilter ||
    beneficiary.category === categoryFilter;

  return matchesSearch && matchesCategory;
};

const Beneficiaries = () => {
  const {
    beneficiaries,
    accounts,
    addBeneficiary,
    updateBeneficiary,
    deleteBeneficiary,
    payBeneficiary,
    currency
  } = useContext(ExpenseContext);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [payingBeneficiary, setPayingBeneficiary] = useState(null);
  const [historyFor, setHistoryFor] = useState('');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [form, setForm] = useState(() => createBeneficiaryForm());
  const [paymentForm, setPaymentForm] = useState(() => createPaymentForm(accounts));

  const filtered = useMemo(() => {
    return beneficiaries.filter((beneficiary) =>
      matchesBeneficiary(beneficiary, search, categoryFilter)
    );
  }, [beneficiaries, search, categoryFilter]);

  const metrics = useMemo(() => getPaymentMetrics(beneficiaries), [beneficiaries]);

  const handleFormChange = (field) => (event) => {
    setForm((currentForm) => ({ ...currentForm, [field]: event.target.value }));
  };

  const handlePaymentFormChange = (field) => (event) => {
    setPaymentForm((currentForm) => ({
      ...currentForm,
      [field]: event.target.value,
    }));
  };

  const handleOpenCreate = () => {
    setEditing(null);
    setForm(createBeneficiaryForm());
    setError('');
    setSuccessMsg('');
    setFormOpen(true);
  };

  const handleOpenEdit = (beneficiary) => {
    setEditing(beneficiary);
    setForm(createBeneficiaryForm(beneficiary));
    setError('');
    setSuccessMsg('');
    setFormOpen(true);
  };

  const handleSubmitBeneficiary = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!form.name.trim()) {
      return setError('Beneficiary name is required.');
    }

    if (form.accountNumber) {
      const cleanNum = form.accountNumber.replace(/\s+/g, '');
      if (!/^\d{6,20}$/.test(cleanNum)) {
        return setError('Account number must contain between 6 and 20 numeric digits.');
      }
    }

    if (form.ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifscCode.toUpperCase().trim())) {
      return setError('Enter a valid 11-character Indian IFSC code (e.g., HDFC0001234).');
    }

    if (form.upiId && !/^[\w.-]+@[\w.-]+$/.test(form.upiId.trim())) {
      return setError('Enter a valid UPI ID (e.g., username@bank).');
    }

    const beneficiaryDetails = {
      ...form,
      ifscCode: form.ifscCode ? form.ifscCode.toUpperCase().trim() : undefined,
      upiId: form.upiId ? form.upiId.toLowerCase().trim() : undefined,
    };

    try {
      if (editing) {
        updateBeneficiary({
          ...editing,
          ...beneficiaryDetails,
        });
        setSuccessMsg(`Beneficiary '${form.name}' updated successfully.`);
      } else {
        addBeneficiary(beneficiaryDetails);
        setSuccessMsg(`Beneficiary '${form.name}' added securely.`);
      }
      setFormOpen(false);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleOpenPay = (beneficiary) => {
    setPayingBeneficiary(beneficiary);
    setPaymentForm(createPaymentForm(accounts, beneficiary));
    setError('');
    setSuccessMsg('');
  };

  const handleConfirmPayment = (e) => {
    e.preventDefault();
    setError('');

    if (!payingBeneficiary) return;

    try {
      const amt = Number(paymentForm.amount);
      if (!amt || amt <= 0) {
        throw new Error('Please enter a valid transfer amount.');
      }

      payBeneficiary(payingBeneficiary.id, {
        amount: amt,
        accountId: paymentForm.accountId,
        paymentMethod: paymentForm.paymentMethod,
        description: paymentForm.description,
        category: paymentForm.category,
      });

      setSuccessMsg(`Transferred ${asMoney(amt, currency)} to ${payingBeneficiary.name}!`);
      setPayingBeneficiary(null);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="finance-page beneficiaries-page animate-fade-in">
      {/* Page Header */}
      <div className="finance-heading">
        <div>
          <p className="eyebrow">PAYMENTS / BENEFICIARIES</p>
          <h2>Beneficiary payments</h2>
          <p className="finance-subtitle">
            Manage your trusted payees and keep every transfer close at hand.
          </p>
        </div>
        <button className="btn btn-primary" onClick={handleOpenCreate}>
          <Plus size={17} /> Add Beneficiary
        </button>
      </div>

      {/* Security Banner */}
      <div className="finance-security-banner">
        <ShieldCheck size={22} className="shield-icon" />
        <div>
          <strong>Your payee details stay private.</strong> Account numbers are masked in this list and only the last four digits are shown.
        </div>
      </div>

      {successMsg && <div className="finance-alert success-alert">{successMsg}</div>}
      {error && !formOpen && !payingBeneficiary && <div className="finance-error" role="alert">{error}</div>}

      {/* Top Metrics Cards */}
      <div className="finance-summary-grid beneficiary-summary">
        <article className="finance-stat beneficiary-stat">
          <div className="beneficiary-stat-icon"><Users size={18} /></div>
          <div className="beneficiary-stat-content">
            <span>Saved beneficiaries</span>
            <strong>{beneficiaries.length}</strong>
            <small>Trusted payee profiles</small>
          </div>
        </article>
        <article className="finance-stat beneficiary-stat">
          <div className="beneficiary-stat-icon"><ArrowUpRight size={18} /></div>
          <div className="beneficiary-stat-content">
            <span>Total sent</span>
            <strong className="text-primary">{asMoney(metrics.totalDisbursed, currency)}</strong>
            <small>{metrics.totalPaymentsCount} payments recorded</small>
          </div>
        </article>
        <article className="finance-stat beneficiary-stat">
          <div className="beneficiary-stat-icon"><History size={18} /></div>
          <div className="beneficiary-stat-content">
            <span>Sent this month</span>
            <strong className="text-warning">{asMoney(metrics.thisMonthDisbursed, currency)}</strong>
            <small>Across all beneficiaries</small>
          </div>
        </article>
        <article className="finance-stat beneficiary-stat">
          <div className="beneficiary-stat-icon"><CreditCard size={18} /></div>
          <div className="beneficiary-stat-content">
            <span>Primary source account</span>
            <strong>{accounts[0]?.name || 'No account yet'}</strong>
            <small>Available: {asMoney(accounts[0]?.currentBalance || 0, currency)}</small>
          </div>
        </article>
      </div>

      {/* Search and Filters Toolbar */}
      <div className="beneficiary-toolbar">
        <div className="search-field">
          <Search size={17} />
          <input
            aria-label="Search beneficiaries"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search payees, banks, or categories"
          />
        </div>

        <div className="filter-pill-group">
          {beneficiaryFilters.map((cat) => (
            <button
              key={cat}
              className={`filter-pill ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="beneficiary-section-heading">
        <div>
          <h3>Saved payees</h3>
          <p>Choose a beneficiary to send a payment or review past transfers.</p>
        </div>
        <span>{filtered.length} {filtered.length === 1 ? 'payee' : 'payees'}</span>
      </div>

      {/* Beneficiary List */}
      {filtered.length === 0 ? (
        <div className="finance-empty">
          <Users size={36} />
          <strong>No matching beneficiaries found</strong>
          <span>{search ? 'Try clearing your search filters.' : 'Add your first payee to begin scheduling payments.'}</span>
        </div>
      ) : (
        <div className="beneficiary-list">
          {filtered.map((ben) => {
            const payments = getPayments(ben);
            const totalPaid = payments.reduce(
              (total, payment) => total + Number(payment.amount || 0),
              0
            );
            const lastPayment = payments[0];
            const isHistoryOpen = historyFor === ben.id;

            // Security Masking: display ****1234
            const maskedDisplay = ben.accountLast4
              ? `•••• ${ben.accountLast4}`
              : ben.upiId || 'No direct account attached';

            return (
              <article className="beneficiary-item card" key={ben.id}>
                <div className="beneficiary-main">
                  <div className="finance-icon beneficiary-icon">
                    {ben.name ? ben.name.charAt(0).toUpperCase() : 'B'}
                  </div>

                  <div className="beneficiary-name">
                    <h3>
                      {ben.nickname || ben.name}{' '}
                      {ben.nickname && <span className="real-name">({ben.name})</span>}
                    </h3>
                    <p>
                      <span className="beneficiary-tag">{ben.accountType || ben.type}</span>
                      {ben.bankName && <span> · {ben.bankName}</span>}
                    </p>
                  </div>

                  <div className="beneficiary-account">
                    <small>
                      <Lock size={12} style={{ display: 'inline', marginRight: 4 }} />
                      Account / UPI
                    </small>
                    <strong className="masked-digits">{maskedDisplay}</strong>
                  </div>

                  <div className="beneficiary-total">
                    <small>Total Transferred</small>
                    <strong>{asMoney(totalPaid, currency)}</strong>
                  </div>

                  <div className="beneficiary-last">
                    <small>Recent Payment</small>
                    <span>{lastPayment ? new Date(lastPayment.paymentDate || lastPayment.date).toLocaleDateString() : '—'}</span>
                  </div>

                  <div className="beneficiary-actions">
                    <button className="btn btn-primary pay-button" onClick={() => handleOpenPay(ben)}>
                      <ArrowUpRight size={16} /> Pay
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Edit"
                      title="Edit Beneficiary"
                      onClick={() => handleOpenEdit(ben)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-button danger-icon"
                      aria-label="Delete"
                      title="Delete Beneficiary"
                      onClick={() => {
                        if (window.confirm(`Delete ${ben.name}? Payment records will remain in ledger.`)) {
                          deleteBeneficiary(ben.id);
                        }
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {/* Payment History Toggle */}
                <div className="beneficiary-footer-bar">
                  <button
                    className="history-toggle"
                    onClick={() => setHistoryFor(isHistoryOpen ? '' : ben.id)}
                  >
                    <History size={14} />
                    {isHistoryOpen ? 'Hide Payment History' : `Payment History (${payments.length})`}
                  </button>

                  {ben.upiId && <span className="upi-chip">UPI: {ben.upiId}</span>}
                  {ben.ifscCode && <span className="ifsc-chip">IFSC: {ben.ifscCode}</span>}
                </div>

                {/* History Drawer */}
                {isHistoryOpen && (
                  <div className="payment-history-drawer animate-fade-in">
                    {payments.length === 0 ? (
                      <p className="no-history-msg">No payments recorded to this beneficiary yet.</p>
                    ) : (
                      <div className="payment-history-table-wrap">
                        <table className="finance-table">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Description</th>
                              <th>Method</th>
                              <th>Reference</th>
                              <th>Status</th>
                              <th>Amount</th>
                            </tr>
                          </thead>
                          <tbody>
                            {payments.map((p) => (
                              <tr key={p.id}>
                                <td>{new Date(p.paymentDate || p.date).toLocaleDateString()}</td>
                                <td>{p.description || 'Payment'}</td>
                                <td>{p.paymentMethod || 'UPI'}</td>
                                <td><code>{p.referenceNumber || p.id}</code></td>
                                <td>
                                  <span className="finance-status status-paid">{p.status || 'Completed'}</span>
                                </td>
                                <td>
                                  <strong className="text-danger">-{asMoney(p.amount, currency)}</strong>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Beneficiary Modal */}
      {formOpen && (
        <div className="finance-modal-backdrop">
          <div className="finance-modal" role="dialog" aria-modal="true">
            <form onSubmit={handleSubmitBeneficiary}>
              <div className="section-title">
                <div>
                  <p className="eyebrow">SECURITY PROTECTED</p>
                  <h3>{editing ? 'Edit Beneficiary Payee' : 'Register New Beneficiary'}</h3>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close"
                  onClick={() => setFormOpen(false)}
                >
                  <X size={19} />
                </button>
              </div>

              {error && <p className="finance-error" role="alert">{error}</p>}

              <div className="finance-form-grid">
                <label>
                  Legal Name / Business Name *
                  <input
                    className="form-input"
                    required
                    value={form.name}
                    onChange={handleFormChange('name')}
                    placeholder="e.g. Rahul Sharma / ABC Corp"
                  />
                </label>

                <label>
                  Beneficiary Type *
                  <select
                    className="form-select"
                    value={form.accountType}
                    onChange={handleFormChange('accountType')}
                  >
                    {beneficiaryTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Nickname (Optional)
                  <input
                    className="form-input"
                    value={form.nickname}
                    onChange={handleFormChange('nickname')}
                    placeholder="e.g. Brother, Plumber, Landlord"
                  />
                </label>

                <label>
                  Bank Name
                  <input
                    className="form-input"
                    value={form.bankName}
                    onChange={handleFormChange('bankName')}
                    placeholder="e.g. HDFC Bank, SBI, ICICI"
                  />
                </label>

                <label>
                  Account Holder Name
                  <input
                    className="form-input"
                    value={form.accountHolderName}
                    onChange={handleFormChange('accountHolderName')}
                    placeholder="Name as per bank passbook"
                  />
                </label>

                <label>
                  Bank Account Number
                  <input
                    className="form-input"
                    autoComplete="off"
                    value={form.accountNumber}
                    onChange={handleFormChange('accountNumber')}
                    placeholder={editing?.accountLast4 ? `Replace account (ending ${editing.accountLast4})` : '6-20 digits'}
                  />
                </label>

                <label>
                  IFSC Code
                  <input
                    className="form-input"
                    autoComplete="off"
                    value={form.ifscCode}
                    onChange={(e) =>
                      setForm((currentForm) => ({
                        ...currentForm,
                        ifscCode: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="e.g. HDFC0001234"
                  />
                </label>

                <label>
                  UPI ID (VPA)
                  <input
                    className="form-input"
                    value={form.upiId}
                    onChange={handleFormChange('upiId')}
                    placeholder="name@okaxis or mobile@upi"
                  />
                </label>

                <label>
                  Phone Number
                  <input
                    className="form-input"
                    type="tel"
                    value={form.phoneNumber}
                    onChange={handleFormChange('phoneNumber')}
                    placeholder="+91 98765 43210"
                  />
                </label>

                <label>
                  Email Address
                  <input
                    className="form-input"
                    type="email"
                    value={form.email}
                    onChange={handleFormChange('email')}
                    placeholder="payee@example.com"
                  />
                </label>

                <label>
                  Category
                  <input
                    className="form-input"
                    value={form.category}
                    onChange={handleFormChange('category')}
                    placeholder="e.g. Rent, Salary, Utility"
                  />
                </label>

                <label className="full-width">
                  Notes
                  <input
                    className="form-input"
                    value={form.notes}
                    onChange={handleFormChange('notes')}
                    placeholder="Reference, consumer number, or remarks"
                  />
                </label>
              </div>

              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {editing ? 'Save Changes' : 'Register Beneficiary'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Beneficiary Modal */}
      {payingBeneficiary && (
        <div className="finance-modal-backdrop">
          <div className="finance-modal pay-modal" role="dialog" aria-modal="true">
            <form onSubmit={handleConfirmPayment}>
              <div className="section-title">
                <div>
                  <p className="eyebrow">FUND TRANSFER</p>
                  <h3>Transfer Money to {payingBeneficiary.name}</h3>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close"
                  onClick={() => setPayingBeneficiary(null)}
                >
                  <X size={19} />
                </button>
              </div>

              {error && <p className="finance-error" role="alert">{error}</p>}

              <div className="payee-badge-row">
                <Building size={18} />
                <div>
                  <strong>{payingBeneficiary.bankName || 'Verified Payee'}</strong>
                  <span>Account: {payingBeneficiary.accountLast4 ? `•••• ${payingBeneficiary.accountLast4}` : payingBeneficiary.upiId}</span>
                </div>
              </div>

              <div className="finance-form-grid">
                <label>
                  Transfer Amount ({currency}) *
                  <input
                    className="form-input"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    autoFocus
                    value={paymentForm.amount}
                    onChange={handlePaymentFormChange('amount')}
                    placeholder="0.00"
                  />
                </label>

                <label>
                  Debit From Account *
                  <select
                    className="form-select"
                    value={paymentForm.accountId}
                    onChange={handlePaymentFormChange('accountId')}
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({asMoney(acc.currentBalance, currency)})
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Payment Mode
                  <select
                    className="form-select"
                    value={paymentForm.paymentMethod}
                    onChange={handlePaymentFormChange('paymentMethod')}
                  >
                    <option value="UPI">UPI Transfer</option>
                    <option value="Bank Transfer">NEFT / IMPS / Net Banking</option>
                    <option value="Debit Card">Debit Card</option>
                    <option value="Cash">Cash Handover</option>
                  </select>
                </label>

                <label>
                  Purpose / Description
                  <input
                    className="form-input"
                    value={paymentForm.description}
                    onChange={handlePaymentFormChange('description')}
                    placeholder="e.g. Monthly rent, Grocery bill"
                  />
                </label>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setPayingBeneficiary(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  <CheckCircle2 size={16} /> Confirm & Send Transfer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};

export default Beneficiaries;