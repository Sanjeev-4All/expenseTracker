/**
 * API client for notification settings and password-reset endpoints.
 * Notification settings are server-backed; failures are surfaced rather than
 * reported as successful local-only updates.
 */
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getAuthHeaders = () => {
  let token = localStorage.getItem('expenseTrack_token');
  if (!token) {
    try {
      const stored = localStorage.getItem('expenseTrack_currentUser');
      if (stored) {
        const parsed = JSON.parse(stored);
        token = parsed.token;
      }
    } catch {
      // ignore
    }
  }
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const request = async (path, options = {}) => {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    throw new Error('Could not connect to the ExpenseTrack server. Check that the backend is running.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('The server returned an invalid response.');
  }

  if (!response.ok) {
    throw new Error(data.message || 'The request could not be completed.');
  }
  return data;
};

export const fetchPreferences = () =>
  request('/notifications/preferences', { headers: getAuthHeaders() });

export const fetchFailedMonthlyReports = () =>
  request('/notifications/admin/monthly-reports/failed', { headers: getAuthHeaders() });

export const retryFailedMonthlyReport = (reportId) =>
  request(`/notifications/admin/monthly-reports/${encodeURIComponent(reportId)}/retry`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });

export const updatePreferences = (preferencesData) =>
  request('/notifications/preferences', {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(preferencesData),
  });

export const sendTestNotification = () =>
  request('/notifications/test', {
    method: 'POST',
    headers: getAuthHeaders(),
  });

export const fetchNotificationHistory = ({ page = 1, limit = 20, type = 'all' } = {}) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    type,
  });
  return request(`/notifications/history?${params.toString()}`, {
    headers: getAuthHeaders(),
  });
};

export const triggerMonthlyReport = () =>
  request('/notifications/send-monthly-report', {
    method: 'POST',
    headers: getAuthHeaders(),
  });

export const sendExpenseReport = ({ startDate, endDate }) =>
  request('/notifications/send-report', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ startDate, endDate }),
  });

export const resendEmailVerification = () =>
  request('/auth/verify-email/resend', {
    method: 'POST',
    headers: getAuthHeaders(),
  });

export const verifyEmail = (token) =>
  request('/auth/verify-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  });

export const requestPasswordReset = (email) =>
  request('/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

export const resetPassword = (token, password) =>
  request('/auth/reset-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password }),
  });
