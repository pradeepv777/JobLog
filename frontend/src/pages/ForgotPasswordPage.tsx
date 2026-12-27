import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/auth';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset link right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="joblog-auth-shell">
      <section className="joblog-auth-hero">
        <div className="joblog-auth-hero-inner">
          <div className="joblog-auth-hero-brand">
            <img src="/joblog-mark-light.svg" alt="JobLog" width={40} height={40} style={{ display: 'block' }} />
            <span className="joblog-auth-hero-wordmark">JobLog</span>
          </div>
          <div className="joblog-auth-eyebrow">JOB APPLICATION MANAGER</div>
          <h1 className="joblog-auth-headline">
            Make your{' '}<br />next move.
          </h1>
          <p className="joblog-auth-copy">
            Applications, interviews, and resumes.<br />
            One place to see what&apos;s next.
          </p>
        </div>
      </section>

      <section className="joblog-auth-form-col">
        <div className="joblog-auth-form-inner">
          <div className="joblog-auth-form-brand">
            <img src="/joblog-mark.svg" alt="" width={24} height={24} style={{ display: 'block' }} />
            <span style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.03em', color: '#171717' }}>
              JobLog
            </span>
          </div>
          <div className="joblog-auth-eyebrow" style={{ color: '#626262', marginBottom: '0.45rem' }}>
            ACCOUNT RECOVERY
          </div>
          <h2 style={{ fontSize: '2.1rem', fontWeight: 800, letterSpacing: '-0.035em', color: '#171717', lineHeight: 1.1, marginBottom: '0.45rem' }}>
            Forgot password
          </h2>
          <p style={{ fontSize: '0.9rem', color: '#595753', marginBottom: '1.65rem' }}>
            Enter your email and we&apos;ll send a single-use link to reset your password.
          </p>

          <form onSubmit={handleSubmit} className="joblog-auth-form" noValidate>
            {error && (
              <div className="auth-error-banner" role="alert">
                <span>{error}</span>
              </div>
            )}
            {message && (
              <div
                role="status"
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: '6px',
                  background: '#edf0fc',
                  border: '1px solid #d1d9ef',
                  color: '#2a3e7f',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                }}
              >
                {message}
              </div>
            )}
            <div className="joblog-field">
              <label htmlFor="fp-email">Email</label>
              <input
                id="fp-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
            <button type="submit" className="joblog-auth-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Sending...' : 'Send reset link'}
            </button>
          </form>

          <p className="joblog-auth-switch">
            Remembered it? <Link to="/login">Back to sign in ↗</Link>
          </p>
        </div>
      </section>
    </div>
  );
};
