import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/auth';
import { AuthSplitShell } from '../components/auth/AuthSplitView';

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
    <AuthSplitShell
      eyebrow="ACCOUNT RECOVERY"
      title="Forgot password"
      subtitle="Enter your email and we'll send a single-use link to reset your password."
    >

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
    </AuthSplitShell>
  );
};
