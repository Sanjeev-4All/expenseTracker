import React, { useContext, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Mail,
  PieChart,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  XCircle,
  Zap
} from 'lucide-react';
import {
  fetchNotificationHistory,
  fetchPreferences,
  sendTestNotification,
  sendExpenseReport,
  resendEmailVerification,
  triggerMonthlyReport,
  updatePreferences,
  fetchFailedMonthlyReports,
  retryFailedMonthlyReport,
} from '../utils/notificationApi';
import './EmailSettings.css';
import { ExpenseContext } from '../context/expense-context';
import { syncSavedTransactions } from '../utils/transactionSync';

const AdminFailedReports = ({ onRetry }) => {
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [retryingReport, setRetryingReport] = useState(null);
  const [error, setError] = useState('');

  const loadReports = async () => {
    setLoadingReports(true);
    try {
      const result = await fetchFailedMonthlyReports();
      setReports(result.reports);
      setError('');
    } catch (loadError) {
      setError(loadError.message || 'Could not load failed monthly reports.');
    } finally {
      setLoadingReports(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchFailedMonthlyReports()
      .then((result) => {
        if (!active) return;
        setReports(result.reports);
        setError('');
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || 'Could not load failed monthly reports.');
      })
      .finally(() => {
        if (active) setLoadingReports(false);
      });
    return () => { active = false; };
  }, []);

  const handleRetry = async (reportId) => {
    setRetryingReport(reportId);
    try {
      await onRetry(reportId);
      await loadReports();
    } catch (retryError) {
      setError(retryError.message || 'Could not retry this monthly report.');
    } finally {
      setRetryingReport(null);
    }
  };

  return (
    <section className="settings-section-card">
      <h3><AlertCircle size={20} className="text-warning" /> Failed monthly reports (admin)</h3>
      {loadingReports ? <p className="text-muted text-sm">Loading failed reports…</p> : null}
      {error ? <p className="text-danger text-sm" role="alert">{error}</p> : null}
      {!loadingReports && !error && reports.length === 0
        ? <p className="text-muted text-sm">There are no failed monthly reports.</p>
        : null}
      {reports.map((report) => (
        <div className="notification-toggle-row" key={report._id}>
          <div className="toggle-text-info">
            <h4>{report.periodLabel || report.reportingPeriod} — {report.user?.email || 'Recipient unavailable'}</h4>
            <p>
              {report.lastError || 'Delivery failed'}
              {report.lastAttemptAt ? ` · Last attempt ${new Date(report.lastAttemptAt).toLocaleString()}` : ''}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm btn-outline"
            onClick={() => handleRetry(report._id)}
            disabled={Boolean(retryingReport)}
          >
            <RefreshCw size={14} className={retryingReport === report._id ? 'spin' : ''} />
            {retryingReport === report._id ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      ))}
    </section>
  );
};

const EmailSettings = () => {
  const { transactions } = useContext(ExpenseContext);
  const today = new Date();
  const localDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [rangeReporting, setRangeReporting] = useState(false);
  const [verificationSending, setVerificationSending] = useState(false);
  const [reportRange, setReportRange] = useState({
    startDate: localDate(firstOfMonth),
    endDate: localDate(today),
  });
  const [userProfile, setUserProfile] = useState(null);
  const [latestMonthlyReport, setLatestMonthlyReport] = useState(null);
  const [alertNotice, setAlertNotice] = useState(null);

  // Form State
  const [prefs, setPrefs] = useState({
    emailNotificationsEnabled: false,
    expenseAlerts: true,
    incomeAlerts: true,
    paymentAlerts: true,
    budgetAlerts: true,
    largeExpenseAlerts: true,
    largeExpenseThreshold: 10000,
    monthlyBudget: 25000,
    monthlyReports: true,
    monthlyDeliveryDay: 1,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  });

  // History State
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [preferencesResult, historyResult] = await Promise.allSettled([
        fetchPreferences(),
        fetchNotificationHistory({ limit: 10 }),
      ]);
      if (!active) return;
      const errors = [];

      if (preferencesResult.status === 'fulfilled') {
        setPrefs(preferencesResult.value.preferences);
        setUserProfile(preferencesResult.value.user);
        setLatestMonthlyReport(preferencesResult.value.latestMonthlyReport);
      } else {
        errors.push(preferencesResult.reason?.message || 'Could not load notification preferences.');
      }

      if (historyResult.status === 'fulfilled') {
        setHistory(historyResult.value.logs);
      } else {
        errors.push(historyResult.reason?.message || 'Could not load notification history.');
      }

      if (errors.length) setAlertNotice({ type: 'danger', message: errors.join(' ') });
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, []);

  const refreshHistory = async () => {
    try {
      const [historyResult, preferencesResult] = await Promise.all([
        fetchNotificationHistory({ limit: 10 }),
        fetchPreferences(),
      ]);
      setHistory(historyResult.logs);
      setLatestMonthlyReport(preferencesResult.latestMonthlyReport);
    } catch {
      setAlertNotice({
        type: 'danger',
        message: 'The email action completed, but notification history could not be refreshed.',
      });
    }
  };

  const handleToggle = (key) => {
    setPrefs((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleBudgetChange = (e) => {
    const val = Number(e.target.value);
    setPrefs((prev) => ({
      ...prev,
      monthlyBudget: val >= 0 ? val : 0,
    }));
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    if (!Number.isFinite(Number(prefs.monthlyBudget)) || Number(prefs.monthlyBudget) <= 0) {
      setAlertNotice({ type: 'danger', message: 'Enter a monthly budget greater than zero.' });
      return;
    }
    if (!Number.isFinite(Number(prefs.largeExpenseThreshold)) ||
        Number(prefs.largeExpenseThreshold) < 1 || Number(prefs.largeExpenseThreshold) > 1000000000) {
      setAlertNotice({ type: 'danger', message: 'Enter a large expense threshold between 1 and 1,000,000,000.' });
      return;
    }
    if (!Number.isInteger(Number(prefs.monthlyDeliveryDay)) ||
        Number(prefs.monthlyDeliveryDay) < 1 || Number(prefs.monthlyDeliveryDay) > 31) {
      setAlertNotice({ type: 'danger', message: 'Choose a monthly delivery day from 1 through 31.' });
      return;
    }
    if (!prefs.timeZone?.trim()) {
      setAlertNotice({ type: 'danger', message: 'Enter a valid IANA time zone, such as Europe/London.' });
      return;
    }
    setSaving(true);
    setAlertNotice(null);

    try {
      const res = await updatePreferences({
        emailNotificationsEnabled: prefs.emailNotificationsEnabled,
        expenseAlerts: prefs.expenseAlerts,
        incomeAlerts: prefs.incomeAlerts,
        paymentAlerts: prefs.paymentAlerts,
        budgetAlerts: prefs.budgetAlerts,
        largeExpenseAlerts: prefs.largeExpenseAlerts,
        largeExpenseThreshold: Number(prefs.largeExpenseThreshold),
        monthlyBudget: Number(prefs.monthlyBudget),
        monthlyReports: prefs.monthlyReports,
        monthlyDeliveryDay: Number(prefs.monthlyDeliveryDay),
        timeZone: prefs.timeZone,
      });
      if (res.preferences) setPrefs(res.preferences);
      setAlertNotice({
        type: 'success',
        message: res.message || 'Notification preferences saved successfully!',
      });
    } catch (err) {
      setAlertNotice({
        type: 'danger',
        message: err.message || 'Failed to save preferences. Please try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    setTesting(true);
    setAlertNotice(null);

    try {
      const res = await sendTestNotification();
      setAlertNotice({
        type: 'success',
        message: res.message || 'Test notification sent to your email address!',
      });
      await refreshHistory();
    } catch (err) {
      setAlertNotice({
        type: 'danger',
        message: err.message || 'Could not send test email.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleResendVerification = async () => {
    setVerificationSending(true);
    setAlertNotice(null);
    try {
      const result = await resendEmailVerification();
      setAlertNotice({ type: 'success', message: result.message });
    } catch (err) {
      setAlertNotice({ type: 'danger', message: err.message || 'Could not send the verification email.' });
    } finally {
      setVerificationSending(false);
    }
  };

  const handleSendExpenseReport = async () => {
    if (!reportRange.startDate || !reportRange.endDate || reportRange.endDate < reportRange.startDate) {
      setAlertNotice({ type: 'danger', message: 'Choose a valid report date range.' });
      return;
    }
    if ((new Date(`${reportRange.endDate}T00:00:00Z`) -
        new Date(`${reportRange.startDate}T00:00:00Z`)) / 86_400_000 > 366) {
      setAlertNotice({ type: 'danger', message: 'The report date range cannot exceed 367 days.' });
      return;
    }
    setRangeReporting(true);
    setAlertNotice(null);
    try {
      await syncSavedTransactions(transactions);
      const result = await sendExpenseReport(reportRange);
      setAlertNotice({ type: 'success', message: result.message });
      await refreshHistory();
    } catch (err) {
      setAlertNotice({ type: 'danger', message: err.message || 'Could not send the expense report.' });
    } finally {
      setRangeReporting(false);
    }
  };

  const handleTriggerMonthlyReport = async () => {
    setReporting(true);
    setAlertNotice(null);

    try {
      const res = await triggerMonthlyReport();
      setAlertNotice({
        type: 'success',
        message: res.message || 'Monthly report statement generated successfully!',
      });
      await refreshHistory();
    } catch (err) {
      setAlertNotice({
        type: 'danger',
        message: err.message || 'Could not trigger monthly report.',
      });
    } finally {
      setReporting(false);
    }
  };

  const formatNotificationType = (type) => {
    switch (type) {
      case 'welcome':
        return 'Welcome Email';
      case 'email_verification':
        return 'Email Verification';
      case 'expense_confirmation':
        return 'Expense Alert';
      case 'income_confirmation':
        return 'Income Credit';
      case 'payment_confirmation':
        return 'Payment Verified';
      case 'budget_warning_80':
        return '80% Budget Warning';
      case 'budget_warning_100':
        return '100% Budget Exceeded';
      case 'large_expense_alert':
        return 'Large Expense Alert';
      case 'monthly_report':
        return 'Monthly Statement';
      case 'expense_report':
        return 'Requested Expense Report';
      case 'password_reset':
        return 'Password Reset';
      case 'test_notification':
        return 'Test Ping';
      default:
        return type;
    }
  };

  return (
    <div className="email-settings-page animate-fade-in">
      {/* Page Header */}
      <div className="email-settings-header">
        <div>
          <h2>Email Notifications</h2>
          <p className="text-muted">
            Configure automated transactional alerts, payment receipts, and monthly financial statements
          </p>
        </div>
      </div>

      {/* Alert Notice Banner */}
      {alertNotice && (
        <div className={`alert alert-${alertNotice.type} animate-fade-in mb-4`}>
          {alertNotice.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{alertNotice.message}</span>
          <button className="btn-close ml-auto" onClick={() => setAlertNotice(null)}>×</button>
        </div>
      )}

      {/* User Email & Verification Status Banner */}
      <div className="user-email-banner">
        <div className="email-banner-left">
          <div className="email-avatar-icon">
            <Mail size={24} />
          </div>
          <div>
            <h3 className="email-address-text">
              {userProfile?.email || (loading ? 'Loading email address…' : 'Email address unavailable')}
            </h3>
            <span className={`email-status-pill ${userProfile?.emailVerified ? 'is-verified' : 'is-unverified'}`}>
              {userProfile?.emailVerified ? <ShieldCheck size={13} /> : <AlertCircle size={13} />}
              <span>
                {loading
                  ? 'Checking verification status'
                  : userProfile?.emailVerified
                    ? 'Verified email address'
                    : 'Email address not verified'}
              </span>
            </span>
          </div>
        </div>

        <div className="email-banner-right">
          <div className="email-actions">
            {!loading && !userProfile?.emailVerified && (
              <button
                className="btn-send-test"
                onClick={handleResendVerification}
                disabled={verificationSending}
              >
                <ShieldCheck size={15} className={verificationSending ? 'spin' : ''} />
                <span>{verificationSending ? 'Sending Link...' : 'Resend Verification'}</span>
              </button>
            )}
            <button
              className="btn-send-test"
              onClick={handleSendTestEmail}
              disabled={testing || loading}
            >
              <Send size={15} className={testing ? 'spin' : ''} />
              <span>{testing ? 'Sending Test...' : 'Send Test Email'}</span>
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSavePreferences}>
        {/* Master Toggle Switch */}
        <div className="master-switch-card">
          <div className="master-switch-left">
            <h3>Enable All Email Notifications</h3>
            <p className="text-muted text-sm">
              Master switch to permit ExpenseTrack to dispatch transactional and security emails to your address.
            </p>
          </div>
          <label className="toggle-switch-container">
            <input
              type="checkbox"
              className="toggle-input"
              checked={prefs.emailNotificationsEnabled}
              onChange={() => handleToggle('emailNotificationsEnabled')}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>

        {/* Detailed Notification Controls */}
        <div className={`settings-section-card ${!prefs.emailNotificationsEnabled ? 'opacity-50 pointer-events-none' : ''}`}>
          <h3>
            <Bell size={20} className="text-primary" />
            <span>Transactional Email Preferences</span>
          </h3>

          <div className="notification-toggle-list">
            {/* Expense Alerts */}
            <div className="notification-toggle-row">
              <div className="toggle-text-info">
                <h4>
                  <TrendingDown size={16} className="inline mr-1 text-danger" />
                  Expense Confirmation
                </h4>
                <p>Receive an instant confirmation whenever a new expense transaction is logged with monthly spending totals.</p>
              </div>
              <label className="toggle-switch-container">
                <input
                  type="checkbox"
                  className="toggle-input"
                  checked={prefs.expenseAlerts}
                  onChange={() => handleToggle('expenseAlerts')}
                  disabled={!prefs.emailNotificationsEnabled}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>

            {/* Income Alerts */}
            <div className="notification-toggle-row">
              <div className="toggle-text-info">
                <h4>
                  <TrendingUp size={16} className="inline mr-1 text-success" />
                  Income Confirmation
                </h4>
                <p>Receive an alert when new salary, deposit, or income is credited to any of your accounts.</p>
              </div>
              <label className="toggle-switch-container">
                <input
                  type="checkbox"
                  className="toggle-input"
                  checked={prefs.incomeAlerts}
                  onChange={() => handleToggle('incomeAlerts')}
                  disabled={!prefs.emailNotificationsEnabled}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>

            {/* Payment & Wallet Alerts */}
            <div className="notification-toggle-row">
              <div className="toggle-text-info">
                <h4>
                  <CreditCard size={16} className="inline mr-1 text-primary" />
                  Payment & Wallet Top-up Confirmations
                </h4>
                <p>Get verified official Razorpay payment receipts and wallet balance credit confirmations.</p>
              </div>
              <label className="toggle-switch-container">
                <input
                  type="checkbox"
                  className="toggle-input"
                  checked={prefs.paymentAlerts}
                  onChange={() => handleToggle('paymentAlerts')}
                  disabled={!prefs.emailNotificationsEnabled}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>

            {/* Budget Alerts & Limit */}
            <div className="notification-toggle-row flex-col items-start">
              <div className="w-full flex justify-between items-center">
                <div className="toggle-text-info">
                  <h4>
                    <Zap size={16} className="inline mr-1 text-warning" />
                    Monthly Budget Warnings (80% & 100%)
                  </h4>
                  <p>Receive intelligent alerts when your spending reaches 80% or exceeds 100% of your configured budget.</p>
                </div>
                <label className="toggle-switch-container">
                  <input
                    type="checkbox"
                    className="toggle-input"
                    checked={prefs.budgetAlerts}
                    onChange={() => handleToggle('budgetAlerts')}
                    disabled={!prefs.emailNotificationsEnabled}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>

              {prefs.budgetAlerts && prefs.emailNotificationsEnabled && (
                <div className="budget-setting-box w-full animate-fade-in">
                  <label className="form-label block text-xs font-semibold uppercase text-muted">
                    Set Monthly Spending Budget Limit (₹)
                  </label>
                  <div className="budget-input-wrapper">
                    <span className="budget-input-currency">₹</span>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      className="budget-input-field font-mono"
                      value={prefs.monthlyBudget || 0}
                      onChange={handleBudgetChange}
                    />
                  </div>
                  <p className="text-xs text-muted mt-2">
                    Alerts will trigger at <strong>₹{((prefs.monthlyBudget || 0) * 0.8).toLocaleString('en-IN')}</strong> (80%) and <strong>₹{(prefs.monthlyBudget || 0).toLocaleString('en-IN')}</strong> (100%).
                  </p>
                </div>
              )}
            </div>

            {/* Monthly Report */}
            <div className="notification-toggle-row flex-col items-start">
              <div className="w-full flex justify-between items-center">
                <div className="toggle-text-info">
                  <h4>
                    <Zap size={16} className="inline mr-1 text-warning" />
                    Large Expense Alerts
                  </h4>
                  <p>Receive a notification when an expense reaches your configured amount threshold.</p>
                </div>
                <label className="toggle-switch-container">
                  <input
                    type="checkbox"
                    className="toggle-input"
                    checked={prefs.largeExpenseAlerts}
                    onChange={() => handleToggle('largeExpenseAlerts')}
                    disabled={!prefs.emailNotificationsEnabled}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>
              {prefs.largeExpenseAlerts && prefs.emailNotificationsEnabled && (
                <div className="budget-setting-box w-full animate-fade-in">
                  <label className="form-label block text-xs font-semibold uppercase text-muted">
                    Large expense threshold (₹)
                  </label>
                  <input
                    className="form-input mt-2"
                    type="number"
                    min="1"
                    max="1000000000"
                    step="0.01"
                    required
                    value={prefs.largeExpenseThreshold || ''}
                    onChange={(event) => setPrefs((prev) => ({
                      ...prev,
                      largeExpenseThreshold: Number(event.target.value),
                    }))}
                  />
                </div>
              )}
            </div>

            {/* Monthly Report */}
            <div className="notification-toggle-row flex-col items-start">
              <div className="w-full flex justify-between items-center">
                <div className="toggle-text-info">
                  <h4>
                    <PieChart size={16} className="inline mr-1 text-primary" />
                    Automated Monthly Financial Statement
                  </h4>
                  <p>Receive a statement with income, expenses, savings, category breakdown, and budget utilization on your selected monthly delivery day.</p>
                </div>
                <label className="toggle-switch-container">
                  <input
                    type="checkbox"
                    className="toggle-input"
                    checked={prefs.monthlyReports}
                    onChange={() => handleToggle('monthlyReports')}
                    disabled={!prefs.emailNotificationsEnabled}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>

              {prefs.monthlyReports && prefs.emailNotificationsEnabled && (
                <div className="monthly-schedule-controls">
                  <label className="form-label">
                    Delivery day (1–31)
                    <input
                      className="form-input"
                      type="number"
                      min="1"
                      max="31"
                      value={prefs.monthlyDeliveryDay ?? 1}
                      onChange={(event) => setPrefs((prev) => ({
                        ...prev,
                        monthlyDeliveryDay: Number(event.target.value),
                      }))}
                    />
                  </label>
                  <label className="form-label">
                    Time zone (IANA)
                    <input
                      className="form-input"
                      type="text"
                      maxLength="100"
                      placeholder="Europe/London"
                      value={prefs.timeZone || ''}
                      onChange={(event) => setPrefs((prev) => ({
                        ...prev,
                        timeZone: event.target.value,
                      }))}
                    />
                  </label>
                  <p className="text-xs text-muted">
                    Reports are sent at approximately 9:00 AM local time. Days 29–31 use the last available day in shorter months.
                  </p>
                  <p className="text-xs text-muted" aria-live="polite">
                    Latest monthly report: {latestMonthlyReport
                      ? `${latestMonthlyReport.periodLabel || latestMonthlyReport.reportingPeriod} — ${latestMonthlyReport.deliveryStatus}` +
                        (latestMonthlyReport.sentAt
                          ? ` on ${new Date(latestMonthlyReport.sentAt).toLocaleString()}`
                          : latestMonthlyReport.lastError
                            ? ` (${latestMonthlyReport.lastError})`
                            : '')
                      : 'No report has been generated yet.'}
                  </p>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={handleTriggerMonthlyReport}
                    disabled={reporting || !userProfile?.emailVerified || !prefs.emailNotificationsEnabled}
                  >
                    <FileText size={14} />
                    <span>{reporting ? 'Sending...' : 'Send Previous Month Report Now'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {userProfile?.role === 'Admin' && (
          <AdminFailedReports onRetry={async (reportId) => {
            await retryFailedMonthlyReport(reportId);
            await refreshHistory();
          }} />
        )}

        {/* Save Preferences Button */}
        <div className="email-settings-footer">
          <button
            type="submit"
            className="btn-save-preferences"
            disabled={saving || loading}
          >
            <Save size={18} />
            <span>{saving ? 'Saving Changes...' : 'Save Notification Preferences'}</span>
          </button>
        </div>
      </form>

      <div className="settings-section-card mt-8">
        <h3>
          <FileText size={20} className="text-primary" />
          <span>Send an Expense Report</span>
        </h3>
        <p className="text-muted text-sm">
          Email a private report with income, expenses, balance, categories, budget utilization, and recent transactions.
        </p>
        <div className="report-range-controls">
          <label className="form-label">
            Start date
            <input
              className="form-input"
              type="date"
              value={reportRange.startDate}
              max={reportRange.endDate || localDate(today)}
              onChange={(event) => setReportRange((prev) => ({ ...prev, startDate: event.target.value }))}
            />
          </label>
          <label className="form-label">
            End date
            <input
              className="form-input"
              type="date"
              value={reportRange.endDate}
              min={reportRange.startDate}
              max={localDate(today)}
              onChange={(event) => setReportRange((prev) => ({ ...prev, endDate: event.target.value }))}
            />
          </label>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSendExpenseReport}
            disabled={rangeReporting || loading || !userProfile?.emailVerified || !prefs.emailNotificationsEnabled}
          >
            <Send size={16} className={rangeReporting ? 'spin' : ''} />
            <span>{rangeReporting ? 'Preparing Report...' : 'Send Expense Report'}</span>
          </button>
        </div>
        {(!userProfile?.emailVerified || !prefs.emailNotificationsEnabled) && (
          <p className="text-xs text-muted mt-2">
            Verify your email address and enable email notifications before requesting a financial report.
          </p>
        )}
      </div>

      {/* Email Delivery Audit Log Table */}
      <div className="settings-section-card mt-8">
        <h3>
          <Clock size={20} className="text-primary" />
          <span>Recent Email Notification History</span>
        </h3>

        {history && history.length > 0 ? (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Notification Type</th>
                  <th>Subject</th>
                  <th className="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((log) => (
                  <tr key={log._id}>
                    <td className="text-xs text-muted font-mono">
                      {new Date(log.sentAt).toLocaleString('en-IN', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td>
                      <span className="font-semibold text-sm">
                        {formatNotificationType(log.notificationType)}
                      </span>
                    </td>
                    <td className="text-sm">{log.subject}</td>
                    <td className="text-center">
                      <span
                        className={`badge ${
                          log.status === 'Sent'
                            ? 'badge-status-sent'
                            : log.status === 'Simulated'
                            ? 'badge-status-simulated'
                            : log.status === 'Processing'
                            ? 'badge-status-processing'
                            : 'badge-status-failed'
                        }`}
                      >
                        {log.status === 'Sent' && <CheckCircle2 size={12} className="inline mr-1" />}
                        {log.status === 'Simulated' && <Zap size={12} className="inline mr-1" />}
                        {log.status === 'Processing' && <RefreshCw size={12} className="inline mr-1 spin" />}
                        {log.status === 'Failed' && <XCircle size={12} className="inline mr-1" />}
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-muted text-sm text-center py-4">
            No notification emails dispatched yet. Click "Send Test Email" to test the pipeline!
          </p>
        )}
      </div>
    </div>
  );
};

export default EmailSettings;
