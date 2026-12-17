import { useContext, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDollarSign,
  Clock,
  Filter,
  HandCoins,
  History,
  Layers,
  Plus,
  Trash2,
  X
} from 'lucide-react';
import { ExpenseContext, calculateLoanEMI, generateEMISchedule } from '../context/ExpenseContext';
import { formatCurrency } from '../utils/calculations';
import './Finance.css';

const loanTypes = [
  'Personal Loan',
  'Home Loan',
  'Car Loan',
  'Education Loan',
  'Business Loan',
  'Credit Loan',
  'Other Loan'
];

const frequencies = ['Monthly', 'Quarterly', 'Yearly'];

const asMoney = (val, curr) => formatCurrency(Number(val) || 0, curr);

const Loans = () => {
  const {
    loans,
    accounts,
    addLoan,
    deleteLoan,
    recordLoanRepayment,
    deleteRepayment,
    currency
  } = useContext(ExpenseContext);

  const [formOpen, setFormOpen] = useState(false);
  const [expandedLoan, setExpandedLoan] = useState(loans[0]?.id || '');
  const [scheduleFilter, setScheduleFilter] = useState('All');
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Repayment form state per loan
  const [paymentModes, setPaymentModes] = useState({}); // 'partial' or 'full'
  const [paymentAmounts, setPaymentAmounts] = useState({});
  const [selectedAccounts, setSelectedAccounts] = useState({});
  const [paymentNotes, setPaymentNotes] = useState({});
  const [paymentMethods, setPaymentMethods] = useState({});

  // Loan creation form
  const [form, setForm] = useState({
    name: '',
    type: loanTypes[0],
    lenderName: '',
    principalAmount: '',
    interestRate: '',
    loanTenure: '',
    paymentFrequency: 'Monthly',
    startDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  // Live Loan EMI calculation preview
  const liveCalc = useMemo(() => {
    return calculateLoanEMI(form.principalAmount, form.interestRate, form.loanTenure);
  }, [form.principalAmount, form.interestRate, form.loanTenure]);

  // Totals & KPI Metrics
  const metrics = useMemo(() => {
    return loans.reduce(
      (acc, loan) => {
        const principal = Number(loan.principalAmount || loan.principal || 0);
        const paid = Number(loan.amountPaid || 0);
        const total = Number(loan.totalPayableAmount || loan.totalPayable || 0);
        const remaining = Math.max(0, total - paid);
        const emi = Number(loan.emiAmount || loan.emi || 0);

        const isOverdue = loan.status === 'Overdue' || (loan.nextPaymentDate && new Date(loan.nextPaymentDate) < new Date() && remaining > 0);

        return {
          totalBorrowed: acc.totalBorrowed + principal,
          totalPaid: acc.totalPaid + paid,
          totalRemaining: acc.totalRemaining + remaining,
          monthlyEMI: acc.monthlyEMI + (loan.status === 'Active' ? emi : 0),
          activeCount: acc.activeCount + (loan.status === 'Active' ? 1 : 0),
          overdueCount: acc.overdueCount + (isOverdue ? 1 : 0),
        };
      },
      { totalBorrowed: 0, totalPaid: 0, totalRemaining: 0, monthlyEMI: 0, activeCount: 0, overdueCount: 0 }
    );
  }, [loans]);

  // Submit new loan
  const handleCreateLoan = (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    try {
      if (!form.name.trim() || !form.lenderName.trim()) {
        throw new Error('Please fill in the loan name and lender name.');
      }
      if (!liveCalc) {
        throw new Error('Please enter valid principal, interest rate and tenure.');
      }

      addLoan(form);
      setForm({
        name: '',
        type: loanTypes[0],
        lenderName: '',
        principalAmount: '',
        interestRate: '',
        loanTenure: '',
        paymentFrequency: 'Monthly',
        startDate: new Date().toISOString().slice(0, 10),
        notes: '',
      });
      setFormOpen(false);
      setSuccessMsg('Loan account created successfully!');
    } catch (err) {
      setError(err.message);
    }
  };

  // Submit loan repayment (partial or full)
  const handleSubmitRepayment = (e, loan) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const loanId = loan.id;
    const remaining = loan.totalPayableAmount
      ? Math.max(0, loan.totalPayableAmount - loan.amountPaid)
      : Math.max(0, loan.totalPayable - loan.amountPaid);

    const mode = paymentModes[loanId] || 'partial';
    const amountToPay = mode === 'full' ? remaining : Number(paymentAmounts[loanId]);

    try {
      if (!amountToPay || amountToPay <= 0) {
        throw new Error('Please specify a positive repayment amount.');
      }

      const accountId = selectedAccounts[loanId] || accounts[0]?.id;

      recordLoanRepayment(loanId, {
        amount: amountToPay,
        paymentMethod: paymentMethods[loanId] || 'Bank Transfer',
        notes: paymentNotes[loanId] || `${mode === 'full' ? 'Full loan payoff' : 'EMI installment'} payment`,
        accountId,
      });

      // Clear form inputs for this loan
      setPaymentAmounts((prev) => ({ ...prev, [loanId]: '' }));
      setPaymentNotes((prev) => ({ ...prev, [loanId]: '' }));
      setSuccessMsg(`Repayment of ${asMoney(amountToPay, currency)} recorded successfully!`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section className="finance-page animate-fade-in">
      {/* Page Header */}
      <div className="finance-heading">
        <div>
          <p className="eyebrow">BORROWING & LIABILITIES</p>
          <h2>Loan Account Management</h2>
          <p className="finance-subtitle">
            Track EMIs, auto-generated amortization schedules, repayments, and outstanding balances.
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setFormOpen((prev) => !prev);
            setError('');
            setSuccessMsg('');
          }}
        >
          <Plus size={17} /> Add Loan Account
        </button>
      </div>

      {/* Alert Banners */}
      {metrics.overdueCount > 0 && (
        <div className="finance-alert overdue-alert">
          <AlertCircle size={20} />
          <div>
            <strong>Attention Required:</strong> You have {metrics.overdueCount} loan(s) with overdue installments. Record repayments to avoid penalties.
          </div>
        </div>
      )}

      {successMsg && <div className="finance-alert success-alert">{successMsg}</div>}
      {error && <div className="finance-error" role="alert">{error}</div>}

      {/* KPI Metrics Grid */}
      <div className="finance-summary-grid">
        <article className="finance-stat">
          <span>Total Borrowed</span>
          <strong>{asMoney(metrics.totalBorrowed, currency)}</strong>
          <small>{loans.length} total loans registered</small>
        </article>
        <article className="finance-stat">
          <span>Paid to Date</span>
          <strong className="text-success">{asMoney(metrics.totalPaid, currency)}</strong>
          <small>Principal & interest cleared</small>
        </article>
        <article className="finance-stat">
          <span>Remaining Balance</span>
          <strong className="text-warning">{asMoney(metrics.totalRemaining, currency)}</strong>
          <small>Total payable across all active loans</small>
        </article>
        <article className="finance-stat">
          <span>Monthly Total EMI</span>
          <strong>{asMoney(metrics.monthlyEMI, currency)}</strong>
          <small>Obligation across {metrics.activeCount} active loans</small>
        </article>
      </div>

      {/* Create Loan Modal Form */}
      {formOpen && (
        <div className="finance-modal-backdrop">
          <div className="finance-modal" role="dialog" aria-modal="true">
            <form onSubmit={handleCreateLoan}>
              <div className="section-title">
                <div>
                  <p className="eyebrow">NEW BORROWING</p>
                  <h3>Add Loan Account</h3>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Close form"
                  onClick={() => setFormOpen(false)}
                >
                  <X size={19} />
                </button>
              </div>

              <div className="finance-form-grid">
                <label>
                  Loan Name *
                  <input
                    className="form-input"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Home Mortgage / Car Loan"
                  />
                </label>

                <label>
                  Loan Type *
                  <select
                    className="form-select"
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                  >
                    {loanTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Lender Name *
                  <input
                    className="form-input"
                    required
                    value={form.lenderName}
                    onChange={(e) => setForm({ ...form, lenderName: e.target.value })}
                    placeholder="e.g. HDFC Bank, ICICI, SBI"
                  />
                </label>

                <label>
                  Principal Amount ({currency}) *
                  <input
                    className="form-input"
                    required
                    min="1"
                    step="0.01"
                    type="number"
                    value={form.principalAmount}
                    onChange={(e) => setForm({ ...form, principalAmount: e.target.value })}
                    placeholder="e.g. 500000"
                  />
                </label>

                <label>
                  Interest Rate (% p.a.) *
                  <input
                    className="form-input"
                    required
                    min="0"
                    step="0.01"
                    type="number"
                    value={form.interestRate}
                    onChange={(e) => setForm({ ...form, interestRate: e.target.value })}
                    placeholder="e.g. 8.5"
                  />
                </label>

                <label>
                  Tenure (Months) *
                  <input
                    className="form-input"
                    required
                    min="1"
                    max="480"
                    type="number"
                    value={form.loanTenure}
                    onChange={(e) => setForm({ ...form, loanTenure: e.target.value })}
                    placeholder="e.g. 60"
                  />
                </label>

                <label>
                  Payment Frequency
                  <select
                    className="form-select"
                    value={form.paymentFrequency}
                    onChange={(e) => setForm({ ...form, paymentFrequency: e.target.value })}
                  >
                    {frequencies.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Start Date *
                  <input
                    className="form-input"
                    required
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  />
                </label>

                <label className="full-width">
                  Notes / Loan Reference
                  <input
                    className="form-input"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Account number, branch, or remarks"
                  />
                </label>
              </div>

              {/* Automatic Calculation Preview Display */}
              {liveCalc ? (
                <div className="emi-estimate-box">
                  <div className="estimate-header">
                    <CircleDollarSign size={20} />
                    <strong>Automatic EMI Calculation</strong>
                  </div>
                  <div className="estimate-grid">
                    <div>
                      <span>Monthly EMI:</span>
                      <strong>{asMoney(liveCalc.emi, currency)}</strong>
                    </div>
                    <div>
                      <span>Total Interest:</span>
                      <strong>{asMoney(liveCalc.totalInterest, currency)}</strong>
                    </div>
                    <div>
                      <span>Total Payable:</span>
                      <strong>{asMoney(liveCalc.totalPayable, currency)}</strong>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="form-hint">Enter principal, interest rate, and months to calculate EMI.</p>
              )}

              <div className="form-actions">
                <button type="button" className="btn btn-outline" onClick={() => setFormOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Loan Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Loan Accounts List */}
      <div className="section-title loans-list-title">
        <div>
          <h3>Your Loan Accounts</h3>
          <span>{loans.length} active and completed loans</span>
        </div>
      </div>

      {loans.length === 0 ? (
        <div className="finance-empty">
          <HandCoins size={36} />
          <strong>No loan accounts added yet</strong>
          <span>Click "Add Loan Account" above to calculate your EMIs and track repayments.</span>
        </div>
      ) : (
        <div className="loan-list">
          {loans.map((loan) => {
            const principal = Number(loan.principalAmount || loan.principal || 0);
            const totalPayable = Number(loan.totalPayableAmount || loan.totalPayable || 0);
            const amountPaid = Number(loan.amountPaid || 0);
            const remaining = Math.max(0, totalPayable - amountPaid);
            const emi = Number(loan.emiAmount || loan.emi || 0);
            const progress = totalPayable > 0 ? Math.min(100, (amountPaid / totalPayable) * 100) : 0;
            const isExpanded = expandedLoan === loan.id;

            // Compute remaining principal and remaining interest
            const monthlyRate = (loan.interestRate || 0) / 1200;
            const remainingPrincipal = Math.max(0, principal - (amountPaid * (principal / totalPayable)));
            const remainingInterest = Math.max(0, remaining - remainingPrincipal);

            // EMI Amortization Schedule
            const schedule = generateEMISchedule(loan);
            const filteredSchedule = scheduleFilter === 'All'
              ? schedule
              : schedule.filter((row) => row.status.toLowerCase() === scheduleFilter.toLowerCase());

            const isPaidOff = loan.status === 'Paid' || remaining <= 0.01;
            const currentMode = paymentModes[loan.id] || 'partial';

            return (
              <article className={`loan-item ${isPaidOff ? 'loan-paid-card' : ''}`} key={loan.id}>
                {/* Main Card Header */}
                <div className="loan-main">
                  <div className="loan-ident">
                    <div className={`finance-icon loan-icon ${isPaidOff ? 'icon-success' : ''}`}>
                      <CircleDollarSign size={22} />
                    </div>
                    <div>
                      <h4>{loan.name}</h4>
                      <p>
                        {loan.type} <span>·</span> {loan.lenderName || loan.lender}
                      </p>
                    </div>
                  </div>

                  <div className="loan-balance">
                    <small>Remaining Payable</small>
                    <strong>{asMoney(remaining, currency)}</strong>
                  </div>

                  <div className="loan-emi">
                    <small>Monthly EMI</small>
                    <strong>{asMoney(emi, currency)}</strong>
                  </div>

                  <div className="loan-next">
                    <small>Next Due</small>
                    <span>{loan.nextPaymentDate ? new Date(loan.nextPaymentDate).toLocaleDateString() : 'Paid Off'}</span>
                  </div>

                  <span className={`finance-status status-${loan.status.toLowerCase()}`}>
                    {loan.status}
                  </span>

                  <button
                    className="icon-button"
                    aria-label={isExpanded ? 'Collapse' : 'Expand'}
                    onClick={() => setExpandedLoan(isExpanded ? '' : loan.id)}
                  >
                    {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="loan-progress">
                  <div>
                    <span>Repayment Progress</span>
                    <strong>{progress.toFixed(1)}% ({asMoney(amountPaid, currency)} / {asMoney(totalPayable, currency)})</strong>
                  </div>
                  <div className="progress-track">
                    <span style={{ width: `${progress}%` }} />
                  </div>
                </div>

                {/* Expanded Loan Details */}
                {isExpanded && (
                  <div className="loan-details">
                    {/* Metrics Breakdown */}
                    <div className="loan-metrics-banner">
                      <div>
                        <span>Original Principal</span>
                        <strong>{asMoney(principal, currency)}</strong>
                      </div>
                      <div>
                        <span>Total Interest</span>
                        <strong>{asMoney(loan.totalInterest, currency)}</strong>
                      </div>
                      <div>
                        <span>Remaining Principal</span>
                        <strong>{asMoney(remainingPrincipal, currency)}</strong>
                      </div>
                      <div>
                        <span>Remaining Interest</span>
                        <strong>{asMoney(remainingInterest, currency)}</strong>
                      </div>
                      <div>
                        <span>Annual Rate</span>
                        <strong>{loan.interestRate}% p.a.</strong>
                      </div>
                      <div>
                        <span>Tenure</span>
                        <strong>{loan.loanTenure || loan.tenureMonths} Months</strong>
                      </div>
                    </div>

                    {/* Repayment Action Form (if not fully paid) */}
                    {!isPaidOff && (
                      <div className="repayment-section card">
                        <div className="repayment-header">
                          <HandCoins size={18} />
                          <h4>Record Loan Repayment</h4>
                        </div>

                        <form onSubmit={(e) => handleSubmitRepayment(e, loan)} className="repayment-controls-grid">
                          <div className="payment-type-toggle">
                            <button
                              type="button"
                              className={`toggle-pill ${currentMode === 'partial' ? 'active' : ''}`}
                              onClick={() => setPaymentModes((p) => ({ ...p, [loan.id]: 'partial' }))}
                            >
                              Partial / Regular EMI
                            </button>
                            <button
                              type="button"
                              className={`toggle-pill ${currentMode === 'full' ? 'active' : ''}`}
                              onClick={() => setPaymentModes((p) => ({ ...p, [loan.id]: 'full' }))}
                            >
                              Full Loan Payoff ({asMoney(remaining, currency)})
                            </button>
                          </div>

                          <div className="repayment-inputs">
                            {currentMode === 'partial' ? (
                              <label>
                                Payment Amount ({currency}) *
                                <input
                                  className="form-input"
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  max={remaining}
                                  required
                                  value={paymentAmounts[loan.id] || ''}
                                  onChange={(e) =>
                                    setPaymentAmounts((prev) => ({ ...prev, [loan.id]: e.target.value }))
                                  }
                                  placeholder={`EMI: ${asMoney(emi, currency)}`}
                                />
                              </label>
                            ) : (
                              <div className="full-payoff-notice">
                                <CheckCircle2 size={18} />
                                <span>You are paying off the complete outstanding balance of <strong>{asMoney(remaining, currency)}</strong>.</span>
                              </div>
                            )}

                            <label>
                              Debit From Account
                              <select
                                className="form-select"
                                value={selectedAccounts[loan.id] || accounts[0]?.id || ''}
                                onChange={(e) =>
                                  setSelectedAccounts((prev) => ({ ...prev, [loan.id]: e.target.value }))
                                }
                              >
                                {accounts.map((acc) => (
                                  <option key={acc.id} value={acc.id}>
                                    {acc.name} ({asMoney(acc.currentBalance, currency)})
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label>
                              Payment Method
                              <select
                                className="form-select"
                                value={paymentMethods[loan.id] || 'Bank Transfer'}
                                onChange={(e) =>
                                  setPaymentMethods((prev) => ({ ...prev, [loan.id]: e.target.value }))
                                }
                              >
                                <option value="Bank Transfer">Bank Transfer / Net Banking</option>
                                <option value="UPI">UPI</option>
                                <option value="Auto Debit">Auto Debit / NACH</option>
                                <option value="Debit Card">Debit Card</option>
                                <option value="Cash">Cash</option>
                              </select>
                            </label>

                            <label>
                              Notes / Reference
                              <input
                                className="form-input"
                                value={paymentNotes[loan.id] || ''}
                                onChange={(e) =>
                                  setPaymentNotes((prev) => ({ ...prev, [loan.id]: e.target.value }))
                                }
                                placeholder="e.g. Month 3 installment"
                              />
                            </label>

                            <button className="btn btn-primary record-pay-btn" type="submit">
                              <Check size={16} /> Confirm Payment
                            </button>
                          </div>
                        </form>
                      </div>
                    )}

                    {/* EMI Schedule Table with Filters */}
                    <div className="schedule-wrap card">
                      <div className="schedule-header">
                        <div>
                          <Layers size={18} />
                          <h4>Loan EMI Schedule</h4>
                          <span className="text-muted">Breakdown of principal, interest and due dates</span>
                        </div>

                        {/* Filter Tabs */}
                        <div className="filter-pill-group">
                          {['All', 'Paid', 'Pending', 'Overdue'].map((filt) => (
                            <button
                              key={filt}
                              className={`filter-pill ${scheduleFilter === filt ? 'active' : ''}`}
                              onClick={() => setScheduleFilter(filt)}
                            >
                              {filt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="finance-table-scroll">
                        <table className="finance-table">
                          <thead>
                            <tr>
                              <th>EMI No</th>
                              <th>Due Date</th>
                              <th>EMI</th>
                              <th>Principal</th>
                              <th>Interest</th>
                              <th>Paid</th>
                              <th>Remaining</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredSchedule.slice(0, 12).map((row) => (
                              <tr key={row.number}>
                                <td><strong>#{row.number}</strong></td>
                                <td>{row.dueDate.toLocaleDateString()}</td>
                                <td>{asMoney(row.emi, currency)}</td>
                                <td>{asMoney(row.principal, currency)}</td>
                                <td>{asMoney(row.interest, currency)}</td>
                                <td className={row.paid > 0 ? 'text-success' : ''}>{asMoney(row.paid, currency)}</td>
                                <td>{asMoney(row.remaining, currency)}</td>
                                <td>
                                  <span className={`finance-status status-${row.status.toLowerCase()}`}>
                                    {row.status}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {filteredSchedule.length > 12 && (
                          <p className="table-caption">
                            Showing first 12 of {filteredSchedule.length} installments matching filter.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Repayment History */}
                    {loan.repayments && loan.repayments.length > 0 && (
                      <div className="repayment-history card">
                        <div className="repayment-header">
                          <History size={18} />
                          <h4>Repayment History ({loan.repayments.length})</h4>
                        </div>
                        <div className="repayment-history-list">
                          {loan.repayments.map((rep) => (
                            <div key={rep.id} className="repayment-history-item">
                              <div>
                                <strong>{asMoney(rep.paymentAmount || rep.amount, currency)}</strong>
                                <small>
                                  {new Date(rep.paymentDate || rep.date).toLocaleDateString()} <span>·</span> {rep.paymentMethod || 'Bank'} <span>·</span> Ref: {rep.transactionReference || rep.id}
                                </small>
                                {rep.principalPaid && (
                                  <span className="split-text">
                                    Principal: {asMoney(rep.principalPaid, currency)} | Interest: {asMoney(rep.interestPaid, currency)}
                                  </span>
                                )}
                              </div>
                              <button
                                className="icon-button danger-icon"
                                title="Delete repayment record"
                                onClick={() => {
                                  if (window.confirm('Delete this repayment? Loan balance will be adjusted.')) {
                                    deleteRepayment(loan.id, rep.id);
                                  }
                                }}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Delete Loan Button */}
                    <div className="loan-footer-actions">
                      <button
                        className="delete-link"
                        onClick={() => {
                          if (window.confirm(`Are you sure you want to delete loan account '${loan.name}'?`)) {
                            deleteLoan(loan.id);
                          }
                        }}
                      >
                        <Trash2 size={16} /> Delete Loan Account
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default Loans;