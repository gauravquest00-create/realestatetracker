'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, Monitor } from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import { useToast } from '../../../contexts/ToastContext';
import { validateLoginForm } from '../../../validators/formValidators';
import './login.css';

export default function LoginPage() {
  const router = useRouter();
  const { user, loading: sessionLoading, login } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!sessionLoading && user) {
      router.replace('/dashboard');
    }
  }, [user, sessionLoading, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const errs = validateLoginForm({ email, password });
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      await login({ email, password, rememberMe });
      showToast('Welcome back! Loading your dashboard.', 'success');
      router.replace('/dashboard');
    } catch (err) {
      setServerError(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-shell">
      <section className="login-hero">
        <div className="login-brand">
          <img src="/logo/logo.svg" alt="Real Estate Tracker Logo" />
          <div>
            <h1>Real Estate Tracker</h1>
            <span>Track • Manage • Convert • Grow</span>
          </div>
        </div>

        <div className="login-hero-copy">
          <h2>Your Personal Real Estate CRM</h2>
          <p>Stay Focused. Achieve More.</p>
          <ul className="login-bullets">
            <li><span className="login-bullet-icon"><Check size={13} /></span>Track Prospects &amp; Leads</li>
            <li><span className="login-bullet-icon"><Check size={13} /></span>Manage Follow-ups &amp; Meetings</li>
            <li><span className="login-bullet-icon"><Check size={13} /></span>Monitor Performance</li>
            <li><span className="login-bullet-icon"><Check size={13} /></span>Grow Your Business</li>
          </ul>
        </div>
      </section>

      <section className="login-form-side">
        <div className="login-card">
          <div className="login-card-header">
            <h2>Welcome Back</h2>
            <p>Sign in to continue your journey</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit} noValidate>
            {serverError && <div className="login-alert">{serverError}</div>}

            <div>
              <div className="login-input-group">
                <Mail size={17} className="login-input-icon" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  autoComplete="email"
                  required
                />
              </div>
              {fieldErrors.email && <div className="login-field-err">{fieldErrors.email}</div>}
            </div>

            <div>
              <div className="login-input-group">
                <Lock size={17} className="login-input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="login-eye-btn"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {fieldErrors.password && <div className="login-field-err">{fieldErrors.password}</div>}
            </div>

            <div className="login-row">
              <label className="login-remember">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember Me</span>
              </label>
              <Link href="/forgot-password" className="login-forgot">Forgot Password?</Link>
            </div>

            <button type="submit" className="login-submit-btn" disabled={submitting}>
              <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
              {!submitting && <ArrowRight size={17} />}
            </button>

            <div className="login-divider">or</div>

            <a
              href={process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL || '#windows-desktop'}
              className="login-win-btn"
              onClick={(e) => {
                if (!process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL || process.env.NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL.startsWith('#')) {
                  e.preventDefault();
                  showToast('Run "npm run electron:build" inside Client/ to generate the Windows EXE installer.', 'info', 5000);
                }
              }}
            >
              <Monitor size={17} />
              <span>Download Windows App</span>
            </a>
          </form>

          <div className="login-trust">Secure • Private • Personal</div>
        </div>
      </section>
    </main>
  );
}
