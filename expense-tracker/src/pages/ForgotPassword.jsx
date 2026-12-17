import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail, ShieldAlert, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../utils/notificationApi';
import './Auth.css';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);

    try {
      const res = await requestPasswordReset(email);
      setSuccessMessage(
        res.message || 'If an account exists with that email address, a password reset link has been dispatched.'
      );
    } catch (err) {
      setErrorMessage(err.message || 'Failed to send reset link. Please try again.');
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
          <h2>Reset Password</h2>
          <p className="text-muted">
            Enter your account email to receive a secure, time-limited reset link
          </p>
        </div>

        {errorMessage && (
          <div className="auth-error animate-fade-in flex items-center gap-2">
            <ShieldAlert size={18} />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage ? (
          <div className="alert alert-success animate-fade-in text-center py-4">
            <CheckCircle2 size={36} className="text-success mx-auto mb-2" />
            <h4 className="font-bold text-base mb-1">Check Your Inbox</h4>
            <p className="text-sm text-muted mb-4">{successMessage}</p>
            <Link to="/login" className="btn btn-outline btn-sm">
              Return to Log In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <label className="form-label" htmlFor="reset-email">
                Registered Email Address
              </label>
              <input
                type="email"
                id="reset-email"
                className="form-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary auth-btn"
              disabled={loading}
            >
              <Mail size={18} className="mr-2" />
              <span>{loading ? 'Sending Link...' : 'Send Password Reset Link'}</span>
            </button>
          </form>
        )}

        <div className="auth-footer">
          <p className="text-muted">
            Remember your password?{' '}
            <Link to="/login" className="auth-link inline-flex items-center">
              <ArrowLeft size={14} className="mr-1" /> Back to Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
