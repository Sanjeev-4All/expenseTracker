import { useContext, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpCircle,
  ArrowUpRight,
  Download,
  Filter,
  HandCoins,
  History,
  Layers,
  Receipt,
  Search,
  Users
} from 'lucide-react';
import { ExpenseContext } from '../context/ExpenseContext';
import { formatCurrency } from '../utils/calculations';
import './Finance.css';

const transactionTypes = [
  'All',
  'Income',
  'Expense',
  'Transfer',
  'Loan Payment',
  'Beneficiary Payment',
  'Refund',
  'Adjustment'
];

const asMoney = (val, curr) => formatCurrency(Number(val) || 0, curr);

const getTypeIcon = (type) => {
  switch (type) {
    case 'Income':
    case 'Refund':
      return <ArrowUpCircle size={18} className="text-success" />;
    case 'Expense':
      return <ArrowDownCircle size={18} className="text-danger" />;
    case 'Loan Payment':
      return <HandCoins size={18} className="text-warning" />;
    case 'Beneficiary Payment':
      return <Users size={18} className="text-primary" />;
    case 'Transfer':
      return <ArrowLeftRight size={18} className="text-info" />;
    default:
      return <Receipt size={18} />;
  }
};

const Transactions = () => {
  const {
    transactions,
    accounts,
    currency,
    exportToCSV
  } = useContext(ExpenseContext);

  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState('All');
  const [selectedAccount, setSelectedAccount] = useState('All');
  const [sortBy, setSortBy] = useState('date-desc');

  // Filtered and Sorted Transactions
  const filtered = useMemo(() => {
    return transactions
      .filter((t) => {
        const matchesType = selectedType === 'All' || t.type === selectedType;
        const matchesAccount =
          selectedAccount === 'All' ||
          t.accountId === selectedAccount ||
          t.toAccountId === selectedAccount;

        const term = search.toLowerCase();
        const matchesSearch =
          !term ||
          (t.description || '').toLowerCase().includes(term) ||
          (t.category || '').toLowerCase().includes(term) ||
          (t.reference || '').toLowerCase().includes(term) ||
          (t.paymentMethod || '').toLowerCase().includes(term);

        return matchesType && matchesAccount && matchesSearch;
      })
      .sort((a, b) => {
        if (sortBy === 'date-desc') return new Date(b.date) - new Date(a.date);
        if (sortBy === 'date-asc') return new Date(a.date) - new Date(b.date);
        if (sortBy === 'amount-desc') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
        if (sortBy === 'amount-asc') return (Number(a.amount) || 0) - (Number(b.amount) || 0);
        return 0;
      });
  }, [transactions, selectedType, selectedAccount, search, sortBy]);

  // Aggregate Stats
  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfers = 0;

    transactions.forEach((t) => {
      const amt = Number(t.amount) || 0;
      if (t.type === 'Income' || t.type === 'Refund') {
        income += amt;
      } else if (t.type === 'Transfer') {
        transfers += amt;
      } else {
        expense += amt; // Expense, Loan Payment, Beneficiary Payment
      }
    });

    return { income, expense, transfers, net: income - expense };
  }, [transactions]);

  return (
    <section className="finance-page animate-fade-in">
      {/* Header */}
      <div className="finance-heading">
        <div>
          <p className="eyebrow">CENTRAL LEDGER</p>
          <h2>Transaction Management</h2>
          <p className="finance-subtitle">
            Comprehensive audit log of every financial operation: Income, Expenses, Transfers, Loan Payments, and Beneficiary Disbursements.
          </p>
        </div>
        <button className="btn btn-outline" onClick={exportToCSV}>
          <Download size={16} /> Export to CSV
        </button>
      </div>

      {/* KPI Stats Grid */}
      <div className="finance-summary-grid">
        <article className="finance-stat">
          <span>Total Income / Inflow</span>
          <strong className="text-success">+{asMoney(stats.income, currency)}</strong>
          <small>Salaries, refunds & credits</small>
        </article>
        <article className="finance-stat">
          <span>Total Outflow / Spent</span>
          <strong className="text-danger">-{asMoney(stats.expense, currency)}</strong>
          <small>Expenses, EMIs & Payees</small>
        </article>
        <article className="finance-stat">
          <span>Account Transfers</span>
          <strong className="text-primary">{asMoney(stats.transfers, currency)}</strong>
          <small>Internal account movements</small>
        </article>
        <article className="finance-stat">
          <span>Net Operational Balance</span>
          <strong className={stats.net >= 0 ? 'text-success' : 'text-danger'}>
            {asMoney(stats.net, currency)}
          </strong>
          <small>Inflow minus outflow</small>
        </article>
      </div>

      {/* Filter and Search Bar */}
      <div className="transaction-filters-bar card">
        <div className="search-field">
          <Search size={18} />
          <input
            aria-label="Search transactions"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search description, reference, category, or payment mode..."
          />
        </div>

        <div className="filters-dropdown-group">
          <select
            className="form-select sm"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
          >
            {transactionTypes.map((t) => (
              <option key={t} value={t}>
                Type: {t}
              </option>
            ))}
          </select>

          <select
            className="form-select sm"
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
          >
            <option value="All">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>

          <select
            className="form-select sm"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="date-desc">Newest First</option>
            <option value="date-asc">Oldest First</option>
            <option value="amount-desc">Highest Amount</option>
            <option value="amount-asc">Lowest Amount</option>
          </select>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="transactions-table-card card">
        <div className="section-title">
          <div>
            <h3>Audit Trail</h3>
            <span>Showing {filtered.length} of {transactions.length} recorded entries</span>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="finance-empty">
            <History size={36} />
            <strong>No transactions matched your filters</strong>
            <span>Try selecting "All" types or clearing your search query.</span>
          </div>
        ) : (
          <div className="finance-table-scroll">
            <table className="finance-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Account</th>
                  <th>Payment Mode</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const isPositive = t.type === 'Income' || t.type === 'Refund';
                  const isTransfer = t.type === 'Transfer';
                  const account = accounts.find((a) => a.id === t.accountId);
                  const toAccount = accounts.find((a) => a.id === t.toAccountId);

                  return (
                    <tr key={t.id || t.reference}>
                      <td>
                        <div className="type-badge-cell">
                          {getTypeIcon(t.type)}
                          <span className={`txn-badge badge-${t.type.toLowerCase().replace(/\s+/g, '-')}`}>
                            {t.type}
                          </span>
                        </div>
                      </td>
                      <td>{new Date(t.date).toLocaleDateString()}</td>
                      <td>
                        <strong>{t.description || 'Transaction'}</strong>
                      </td>
                      <td>
                        <span className="category-pill">{t.category}</span>
                      </td>
                      <td>
                        {account?.name || 'General'}
                        {isTransfer && toAccount && (
                          <span className="transfer-dest"> → {toAccount.name}</span>
                        )}
                      </td>
                      <td>{t.paymentMethod || 'Bank Transfer'}</td>
                      <td>
                        <code>{t.reference || t.id}</code>
                      </td>
                      <td>
                        <span className="finance-status status-paid">{t.status || 'Completed'}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <strong
                          className={
                            isPositive
                              ? 'text-success'
                              : isTransfer
                              ? 'text-primary'
                              : 'text-danger'
                          }
                        >
                          {isPositive ? '+' : isTransfer ? '' : '-'}
                          {asMoney(t.amount, currency)}
                        </strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};

export default Transactions;
