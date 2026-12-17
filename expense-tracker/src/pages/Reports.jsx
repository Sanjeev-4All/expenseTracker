import React, { useContext, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  DollarSign,
  FileText,
  Mail,
  RefreshCw,
  Send,
  TrendingDown,
  TrendingUp,
  Zap
} from 'lucide-react';
import ExpenseChart from '../components/ExpenseChart';
import SummaryCard from '../components/SummaryCard';
import { ExpenseContext } from '../context/expense-context';
import { calculateTotal, formatCurrency } from '../utils/calculations';
import { sendExpenseReport } from '../utils/notificationApi';
import { syncSavedTransactions } from '../utils/transactionSync';
import './Reports.css';

const Reports = () => {
  const { expenses, transactions, currency } = useContext(ExpenseContext);
  const [reportType, setReportType] = useState('monthly');

  // Date range state for Email Report
  const today = new Date();
  const formatYMD = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const startOfCurrentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [startDate, setStartDate] = useState(formatYMD(startOfCurrentMonth));
  const [endDate, setEndDate] = useState(formatYMD(today));
  const [emailSending, setEmailSending] = useState(false);
  const [emailStatus, setEmailStatus] = useState(null);

  const setQuickRange = (rangeType) => {
    const now = new Date();
    if (rangeType === 'thisMonth') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(formatYMD(start));
      setEndDate(formatYMD(now));
    } else if (rangeType === 'lastMonth') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(formatYMD(start));
      setEndDate(formatYMD(end));
    } else if (rangeType === 'last30') {
      const start = new Date(now);
      start.setDate(start.getDate() - 30);
      setStartDate(formatYMD(start));
      setEndDate(formatYMD(now));
    } else if (rangeType === 'ytd') {
      const start = new Date(now.getFullYear(), 0, 1);
      setStartDate(formatYMD(start));
      setEndDate(formatYMD(now));
    }
  };

  const handleSendEmailReport = async (e) => {
    e.preventDefault();
    if (!startDate || !endDate) {
      setEmailStatus({ type: 'danger', message: 'Please select both a start and end date.' });
      return;
    }
    if (endDate < startDate) {
      setEmailStatus({ type: 'danger', message: 'End date cannot be earlier than start date.' });
      return;
    }

    setEmailSending(true);
    setEmailStatus(null);

    try {
      // Sync local transactions to backend before generating report
      if (transactions && transactions.length > 0) {
        await syncSavedTransactions(transactions).catch((err) => {
          console.warn('Sync notice before report:', err.message);
        });
      }

      const res = await sendExpenseReport({ startDate, endDate });
      setEmailStatus({
        type: 'success',
        message: res.message || `Expense report successfully sent to your verified email address!`,
      });
    } catch (err) {
      setEmailStatus({
        type: 'danger',
        message: err.message || 'Could not send expense report. Verify that email notifications are enabled.',
      });
    } finally {
      setEmailSending(false);
    }
  };

  const totalSpending = calculateTotal(expenses);
  const highestExpense = expenses.length > 0
    ? [...expenses].reduce((prev, current) => (Number(prev.amount) > Number(current.amount) ? prev : current))
    : { amount: 0, title: 'None' };

  const uniqueDates = [...new Set(expenses.map((e) => e.date))];
  const averageDaily = totalSpending / (uniqueDates.length || 1);

  return (
    <div className="reports-page animate-fade-in">
      <div className="page-header">
        <h2>Financial Reports</h2>
      </div>

      {/* SUMMARY METRICS */}
      <div className="summary-grid">
        <SummaryCard 
          title="Total Spending" 
          amount={formatCurrency(totalSpending, currency)} 
          icon={<DollarSign size={24} />} 
          colorClass="icon-primary"
        />
        <SummaryCard 
          title="Highest Expense" 
          amount={formatCurrency(highestExpense.amount, currency)} 
          icon={<TrendingUp size={24} />} 
          colorClass="icon-danger"
          subtitle={highestExpense.title}
        />
        <SummaryCard 
          title="Average Daily" 
          amount={formatCurrency(averageDaily, currency)} 
          icon={<TrendingDown size={24} />} 
          colorClass="icon-warning"
          subtitle={`Across ${uniqueDates.length || 0} active days`}
        />
      </div>

      {/* EMAIL EXPENSE REPORT CARD */}
      <div className="reports-email-card card">
        <div className="email-report-header">
          <div className="report-icon-badge">
            <Mail size={22} />
          </div>
          <div>
            <h3>Receive Expense Report by Email</h3>
            <p className="text-muted">
              Select a date range to receive a comprehensive financial report in your inbox, including total income, expenses, remaining balance, category breakdown, budget status, and recent transactions.
            </p>
          </div>
        </div>

        {emailStatus && (
          <div className={`report-alert-banner ${emailStatus.type === 'success' ? 'alert-success' : 'alert-danger'}`}>
            {emailStatus.type === 'success' ? (
              <CheckCircle2 size={18} className="alert-icon" />
            ) : (
              <AlertCircle size={18} className="alert-icon" />
            )}
            <span>{emailStatus.message}</span>
            <button
              type="button"
              className="alert-close-btn"
              onClick={() => setEmailStatus(null)}
              aria-label="Dismiss alert"
            >
              ×
            </button>
          </div>
        )}

        <form onSubmit={handleSendEmailReport} className="report-date-form">
          <div className="quick-range-pills">
            <span className="pills-label">Quick select:</span>
            <button type="button" className="pill-btn" onClick={() => setQuickRange('thisMonth')}>This Month</button>
            <button type="button" className="pill-btn" onClick={() => setQuickRange('lastMonth')}>Last Month</button>
            <button type="button" className="pill-btn" onClick={() => setQuickRange('last30')}>Last 30 Days</button>
            <button type="button" className="pill-btn" onClick={() => setQuickRange('ytd')}>Year to Date</button>
          </div>

          <div className="date-inputs-row">
            <div className="date-input-group">
              <label htmlFor="report-start-date">Start Date</label>
              <div className="date-input-wrapper">
                <Calendar size={16} className="date-icon" />
                <input
                  id="report-start-date"
                  type="date"
                  className="form-input date-field"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="date-input-group">
              <label htmlFor="report-end-date">End Date</label>
              <div className="date-input-wrapper">
                <Calendar size={16} className="date-icon" />
                <input
                  id="report-end-date"
                  type="date"
                  className="form-input date-field"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="send-btn-group">
              <button
                type="submit"
                className="btn btn-primary send-report-btn"
                disabled={emailSending}
              >
                {emailSending ? (
                  <>
                    <RefreshCw size={16} className="spin-icon mr-1" />
                    Generating & Sending...
                  </>
                ) : (
                  <>
                    <Send size={16} className="mr-1" />
                    Send Report to My Email
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        <div className="report-includes-badge-bar">
          <span className="badge-item">✓ Total Income & Expenses</span>
          <span className="badge-item">✓ Remaining Balance</span>
          <span className="badge-item">✓ Category Breakdown</span>
          <span className="badge-item">✓ Top Spending</span>
          <span className="badge-item">✓ Budget Utilization</span>
          <span className="badge-item">✓ Recent Transactions</span>
        </div>
      </div>

      {/* CHARTS SECTION */}
      {expenses.length > 0 ? (
        <div className="reports-charts card">
          <div className="chart-controls">
            <button 
              className={`btn ${reportType === 'monthly' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setReportType('monthly')}
            >
              Monthly View
            </button>
            <button 
              className={`btn ${reportType === 'category' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setReportType('category')}
            >
              Category View
            </button>
          </div>
          
          <ExpenseChart expenses={expenses} type={reportType} />
        </div>
      ) : (
        <div className="empty-state card">
          <p className="text-muted">No expenses recorded yet. You can still request a financial report by email above.</p>
        </div>
      )}
    </div>
  );
};

export default Reports;
