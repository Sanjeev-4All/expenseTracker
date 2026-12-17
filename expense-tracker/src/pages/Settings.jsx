import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExpenseContext } from '../context/expense-context';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  DollarSign,
  Download,
  ExternalLink,
  Mail,
  Moon,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2
} from 'lucide-react';
import {
  fetchPreferences,
  sendTestNotification,
  updatePreferences
} from '../utils/notificationApi';
import './Settings.css';

const Settings = () => {
  const { 
    currency, 
    setCurrency, 
    theme, 
    setTheme, 
    resetData, 
    exportToCSV 
  } = useContext(ExpenseContext);

  // Email notification state
  const [emailLoading, setEmailLoading] = useState(true);
  const [emailSaving, setEmailSaving] = useState(false);
  const [testSending, setTestSending] = useState(false);
  const [emailNotice, setEmailNotice] = useState(null);
  const [accountUser, setAccountUser] = useState(null);

  const [emailPrefs, setEmailPrefs] = useState({
    emailNotificationsEnabled: false,
    expenseAlerts: true,
    budgetAlerts: true,
    monthlyBudget: 25000,
    monthlyReports: true,
    monthlyDeliveryDay: 1,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  });

  useEffect(() => {
    let isMounted = true;
    const loadSettings = async () => {
      try {
        const data = await fetchPreferences();
        if (isMounted) {
          if (data.preferences) {
            setEmailPrefs((prev) => ({
              ...prev,
              emailNotificationsEnabled: Boolean(data.preferences.emailNotificationsEnabled),
              expenseAlerts: data.preferences.expenseAlerts ?? true,
              budgetAlerts: data.preferences.budgetAlerts ?? true,
              monthlyBudget: Number(data.preferences.monthlyBudget) || 25000,
              monthlyReports: data.preferences.monthlyReports ?? true,
              monthlyDeliveryDay: Number(data.preferences.monthlyDeliveryDay) || 1,
              timeZone: data.preferences.timeZone || prev.timeZone,
            }));
          }
          if (data.user) {
            setAccountUser(data.user);
          }
        }
      } catch (err) {
        if (isMounted) {
          // If not logged in or backend unavailable, keep graceful default
          console.warn('Could not load email preferences:', err.message);
        }
      } finally {
        if (isMounted) setEmailLoading(false);
      }
    };

    loadSettings();
    return () => { isMounted = false; };
  }, []);

  const handleReset = () => {
    resetData();
  };

  const handleThemeToggle = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const handlePrefToggle = (field) => {
    setEmailPrefs((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  };

  const handleSaveEmailPreferences = async (e) => {
    if (e) e.preventDefault();
    setEmailSaving(true);
    setEmailNotice(null);

    try {
      const res = await updatePreferences({
        emailNotificationsEnabled: emailPrefs.emailNotificationsEnabled,
        expenseAlerts: emailPrefs.expenseAlerts,
        budgetAlerts: emailPrefs.budgetAlerts,
        monthlyBudget: Number(emailPrefs.monthlyBudget) || 25000,
        monthlyReports: emailPrefs.monthlyReports,
        monthlyDeliveryDay: Number(emailPrefs.monthlyDeliveryDay) || 1,
        timeZone: emailPrefs.timeZone,
      });

      if (res.preferences) {
        setEmailPrefs((prev) => ({
          ...prev,
          ...res.preferences,
        }));
      }

      setEmailNotice({
        type: 'success',
        message: res.message || 'Email notification settings saved successfully!',
      });
    } catch (err) {
      setEmailNotice({
        type: 'danger',
        message: err.message || 'Failed to save email notification settings.',
      });
    } finally {
      setEmailSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    setTestSending(true);
    setEmailNotice(null);

    try {
      const res = await sendTestNotification();
      setEmailNotice({
        type: 'success',
        message: res.message || 'Test notification sent to your email address!',
      });
    } catch (err) {
      setEmailNotice({
        type: 'danger',
        message: err.message || 'Failed to send test email. Check your email provider configuration.',
      });
    } finally {
      setTestSending(false);
    }
  };

  return (
    <div className="settings-page animate-fade-in">
      <div className="page-header">
        <h2>Settings</h2>
      </div>

      <div className="settings-container">
        {/* GENERAL PREFERENCES */}
        <div className="settings-section card">
          <h3>Preferences</h3>
          
          <div className="setting-item">
            <div className="setting-info">
              <h4>Currency</h4>
              <p className="text-muted">Select your primary currency for tracking</p>
            </div>
            <select 
              className="form-select setting-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="₹">₹ (INR)</option>
              <option value="$">$ (USD)</option>
              <option value="€">€ (EUR)</option>
              <option value="£">£ (GBP)</option>
            </select>
          </div>

          <div className="setting-item">
            <div className="setting-info">
              <h4>Theme</h4>
              <p className="text-muted">Toggle between light and dark mode</p>
            </div>
            <button className="btn btn-outline" onClick={handleThemeToggle}>
              {theme === 'light' ? <><Moon size={18} /> Dark Mode</> : <><Sun size={18} /> Light Mode</>}
            </button>
          </div>
        </div>

        {/* EMAIL NOTIFICATIONS SECTION */}
        <div className="settings-section card email-settings-card">
          <div className="email-section-header">
            <div className="section-title-wrap">
              <div className="section-icon-badge">
                <Mail size={20} />
              </div>
              <div>
                <h3>Email Notifications</h3>
                <p className="text-muted">
                  Configure automated transactional alerts, monthly summaries, and budget warnings.
                </p>
              </div>
            </div>
            <Link to="/email-settings" className="btn btn-outline btn-sm">
              <ExternalLink size={14} className="mr-1" />
              Full Audit History
            </Link>
          </div>

          {emailNotice && (
            <div className={`settings-alert-banner ${emailNotice.type === 'success' ? 'alert-success' : 'alert-danger'}`}>
              {emailNotice.type === 'success' ? (
                <CheckCircle2 size={18} className="alert-icon" />
              ) : (
                <AlertCircle size={18} className="alert-icon" />
              )}
              <span className="alert-text">{emailNotice.message}</span>
              <button 
                type="button" 
                className="alert-close-btn" 
                onClick={() => setEmailNotice(null)}
                aria-label="Dismiss alert"
              >
                ×
              </button>
            </div>
          )}

          {emailLoading ? (
            <div className="settings-loading-state">
              <RefreshCw size={24} className="spin-icon" />
              <p>Loading email notification preferences...</p>
            </div>
          ) : (
            <form onSubmit={handleSaveEmailPreferences} className="email-settings-form">
              {/* Account Email Display */}
              <div className="setting-item email-account-item">
                <div className="setting-info">
                  <h4>Account Email Address</h4>
                  <p className="text-muted">All automated notifications and reports are sent to this address</p>
                </div>
                <div className="email-account-display">
                  <span className="email-address-text">
                    {accountUser?.email || localStorage.getItem('expenseTrack_userEmail') || 'Logged in user email'}
                  </span>
                  {accountUser?.emailVerified ? (
                    <span className="verification-pill verified">
                      <ShieldCheck size={14} /> Verified
                    </span>
                  ) : (
                    <span className="verification-pill unverified">
                      <ShieldAlert size={14} /> Unverified
                    </span>
                  )}
                </div>
              </div>

              {/* Master Notification Toggle */}
              <div className="setting-item master-toggle-item">
                <div className="setting-info">
                  <h4>Enable Email Notifications</h4>
                  <p className="text-muted">Master switch to turn on or pause all outgoing email communications</p>
                </div>
                <label className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={emailPrefs.emailNotificationsEnabled}
                    onChange={() => handlePrefToggle('emailNotificationsEnabled')}
                  />
                  <span className="toggle-slider"></span>
                </label>
              </div>

              {/* Granular Toggles Group */}
              <div className={`granular-toggles-container ${!emailPrefs.emailNotificationsEnabled ? 'disabled-group' : ''}`}>
                {/* 1. Expense Confirmation Toggle */}
                <div className="setting-item">
                  <div className="setting-info">
                    <h4>Expense Confirmation Emails</h4>
                    <p className="text-muted">Receive an instant email receipt whenever a new expense is logged</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      disabled={!emailPrefs.emailNotificationsEnabled}
                      checked={emailPrefs.expenseAlerts}
                      onChange={() => handlePrefToggle('expenseAlerts')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>

                {/* 2. Budget Alert Toggle & Limit */}
                <div className="setting-item">
                  <div className="setting-info">
                    <h4>Budget Alert Emails</h4>
                    <p className="text-muted">Alert when total monthly expenses reach 80% and exceed 100% of budget</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      disabled={!emailPrefs.emailNotificationsEnabled}
                      checked={emailPrefs.budgetAlerts}
                      onChange={() => handlePrefToggle('budgetAlerts')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>

                {emailPrefs.budgetAlerts && emailPrefs.emailNotificationsEnabled && (
                  <div className="nested-setting-row animate-fade-in">
                    <div className="nested-label">
                      <DollarSign size={16} />
                      <span>Monthly Budget Threshold:</span>
                    </div>
                    <div className="input-group-budget">
                      <span className="currency-prefix">{currency}</span>
                      <input
                        type="number"
                        min="1"
                        max="1000000000"
                        className="form-input budget-input"
                        value={emailPrefs.monthlyBudget}
                        onChange={(e) => setEmailPrefs(p => ({ ...p, monthlyBudget: Number(e.target.value) || 0 }))}
                      />
                    </div>
                  </div>
                )}

                {/* 3. Monthly Expense Summary Toggle & Delivery Day */}
                <div className="setting-item">
                  <div className="setting-info">
                    <h4>Monthly Expense Summaries</h4>
                    <p className="text-muted">Receive an automated monthly statement with income, expense breakdown & savings</p>
                  </div>
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      disabled={!emailPrefs.emailNotificationsEnabled}
                      checked={emailPrefs.monthlyReports}
                      onChange={() => handlePrefToggle('monthlyReports')}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>

                {emailPrefs.monthlyReports && emailPrefs.emailNotificationsEnabled && (
                  <div className="nested-setting-row animate-fade-in">
                    <div className="nested-label">
                      <Calendar size={16} />
                      <span>Preferred Monthly Delivery Date:</span>
                    </div>
                    <select
                      className="form-select setting-select delivery-day-select"
                      value={emailPrefs.monthlyDeliveryDay}
                      onChange={(e) => setEmailPrefs(p => ({ ...p, monthlyDeliveryDay: Number(e.target.value) }))}
                    >
                      {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                        <option key={day} value={day}>
                          Day {day} of every month
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="email-actions-bar">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={emailSaving}
                >
                  {emailSaving ? (
                    <><RefreshCw size={16} className="spin-icon mr-1" /> Saving...</>
                  ) : (
                    <><Save size={16} className="mr-1" /> Save Preferences</>
                  )}
                </button>

                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={handleSendTestEmail}
                  disabled={testSending || !emailPrefs.emailNotificationsEnabled}
                  title={!emailPrefs.emailNotificationsEnabled ? 'Enable notifications first' : 'Send a test email'}
                >
                  {testSending ? (
                    <><RefreshCw size={16} className="spin-icon mr-1" /> Sending Test...</>
                  ) : (
                    <><Send size={16} className="mr-1" /> Send Test Email</>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* DATA MANAGEMENT */}
        <div className="settings-section card">
          <h3>Data Management</h3>
          
          <div className="setting-item">
            <div className="setting-info">
              <h4>Export Data</h4>
              <p className="text-muted">Download your expenses as a CSV file</p>
            </div>
            <button className="btn btn-primary" onClick={exportToCSV}>
              <Download size={18} />
              Export CSV
            </button>
          </div>

          <div className="setting-item">
            <div className="setting-info">
              <h4 className="text-danger">Danger Zone</h4>
              <p className="text-muted">Permanently delete all your data</p>
            </div>
            <button className="btn btn-danger" onClick={handleReset}>
              <Trash2 size={18} />
              Reset All Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
