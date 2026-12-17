import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ShieldAlert, Wallet } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { verifyEmail } from '../utils/notificationApi';
import './Auth.css';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState(() => ({
    loading: Boolean(token),
    message: token ? '' : 'This verification link is incomplete. Request a new one from Email Settings.',
  }));
  const requestStarted = useRef(false);

  useEffect(() => {
    if (requestStarted.current) return;
    requestStarted.current = true;
    if (!token) return;
    verifyEmail(token)
      .then((result) => setStatus({ loading: false, success: true, message: result.message }))
      .catch((error) => setStatus({ loading: false, message: error.message }));
  }, [token]);

  return (
    <div className="auth-container">
      <div className="auth-card card animate-fade-in">
        <div className="auth-header">
          <div className="logo auth-logo">
            <Wallet className="logo-icon" size={32} />
            <span className="logo-text">ExpenseTrack</span>
          </div>
          <h2>Verify your email</h2>
        </div>
        {status.loading ? (
          <p className="text-muted text-center">Verifying your email address…</p>
        ) : (
          <div className={`alert ${status.success ? 'alert-success' : 'alert-danger'} animate-fade-in`}>
            {status.success ? <CheckCircle2 size={20} /> : <ShieldAlert size={20} />}
            <span>{status.message}</span>
          </div>
        )}
        <div className="auth-footer">
          <Link to="/login" className="auth-link">Return to login</Link>
        </div>
      </div>
    </div>
  );
};

export default VerifyEmail;
