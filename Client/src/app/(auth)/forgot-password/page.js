'use client';

import { useState } from 'react';
import Link from 'next/link';
import { authApi } from '../../../services/api/authApi';
import { useToast } from '../../../contexts/ToastContext';
import './forgot-password.css';

export default function ForgotPasswordPage() {
  const { showToast } = useToast();
  const [step, setStep] = useState('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email);
      showToast(res.message, 'success');
      if (res.data?.devResetHint) setToken(res.data.devResetHint);
      setStep('reset');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.resetPassword({ email, token, newPassword });
      showToast('Password updated! You can sign in now.', 'success');
      setStep('done');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="forgot-shell">
      <div className="forgot-card">
        <div className="forgot-header">
          <img src="/logo/logo.svg" alt="Real Estate Tracker" width={46} height={46} />
          <h1>Reset Your Password</h1>
          <p>Securely recover access to your Real Estate Tracker workspace.</p>
        </div>

        {step === 'request' && (
          <form className="forgot-form" onSubmit={handleRequest}>
            <div className="form-field">
              <label>Registered Email Address</label>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <button type="submit" className="btn btn-navy" disabled={loading}>
              {loading ? 'Sending...' : 'Request Reset Token'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form className="forgot-form" onSubmit={handleReset}>
            <div className="form-field">
              <label>Reset Token</label>
              <input className="input" value={token} onChange={(e) => setToken(e.target.value)} required />
            </div>
            <div className="form-field">
              <label>New Password (min 8 chars)</label>
              <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <p style={{ textAlign: 'center', color: 'var(--green-600)', fontWeight: 600 }}>
            Password updated successfully.
          </p>
        )}

        <Link href="/login" className="forgot-back">← Back to Sign In</Link>
      </div>
    </main>
  );
}
