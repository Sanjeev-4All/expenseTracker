import React, { useState } from 'react';
import { CheckCircle2, Lock, ShieldAlert, Wallet } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../utils/notificationApi';
import './Auth.css';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!token) {
      return setErrorMessage('Missing password reset token in URL. Please request a new link.');
    }

    if (password !== confirmPassword) {
      return setErrorMessage('Passwords do not match');
    }

    if (password.length < 6) {
      return setErrorMessage('Password must be at least 6 characters long');
    }

    setLoading(true);

    try {
      const res = await resetPassword(token, password);
      setSuccess(true);
      if (res.token) {
        localStorage.setItem('expenseTrack_token', res.token);
      }
      setTimeout(() => {
        navigate('/');
      }, 2000);
    } catch (err) {
      setErrorMessage(err.message || 'Password reset failed. The token may be expired or invalid.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card card animate-fade-in">
        <div className="auth-header">
          <div className="logo auth-logo">
            <Wallet className="logo-icon" size={32} />
            <span className="logo-text">ExpenseTrack</span>
          </div>
          <h2>Create New Password</h2>
          <p className="text-muted">Enter and confirm your new secure password</p>
        </div>

        {errorMessage && (
          <div className="auth-error animate-fade-in flex items-center gap-2">
            <ShieldAlert size={18} />
            <span>{errorMessage}</span>
          </div>
        )}

        {success ? (
          <div className="alert alert-success animate-fade-in text-center py-4">
            <CheckCircle2 size={36} className="text-success mx-auto mb-2" />
            <h4 className="font-bold text-base mb-1">Password Reset Successful!</h4>
            <p className="text-sm text-muted">
              Your password has been securely updated. Redirecting you to your dashboard...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            {!token && (
              <div className="alert alert-warning mb-3 text-xs">
                ⚠️ No token found in URL. Please ensure you clicked the full reset link sent to your email.
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="new-password">
                New Password (minimum 6 characters)
              </label>
              <input
                type="password"
                id="new-password"
                className="form-input"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirm-new-password">
                Confirm New Password
              </label>
              <input
                type="password"
                id="confirm-new-password"
                className="form-input"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-btn"
              disabled={loading || !token}
            >
              <Lock size={18} className="mr-2" />
              <span>{loading ? 'Updating Password...' : 'Save New Password'}</span>
            </button>
          </form>
        )}

        <div className="auth-footer">
          <p className="text-muted">
            Remembered your credentials? <Link to="/login" className="auth-link">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
