import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/auth';
import { useToast } from '../context/ToastContext';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { showSuccess } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError('Missing reset token. Please request a new password reset link.');
      return;
    }
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await authApi.resetPassword(token, newPassword);
      showSuccess('Password reset', res.message);
      navigate('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired reset link.');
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
            SET NEW PASSWORD
          </div>
          <h2 style={{ fontSize: '2.1rem', fontWeight: 800, letterSpacing: '-0.035em', color: '#171717', lineHeight: 1.1, marginBottom: '0.45rem' }}>
            Reset password
          </h2>
          <p style={{ fontSize: '0.9rem', color: '#595753', marginBottom: '1.65rem' }}>
            Choose a strong new password for your JobLog account.
          </p>

          <form onSubmit={handleSubmit} className="joblog-auth-form" noValidate>
            {error && (
              <div className="auth-error-banner" role="alert">
                <span>{error}</span>
              </div>
            )}
            <div className="joblog-field">
              <label htmlFor="rp-new">New password</label>
              <input
                id="rp-new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                required
              />
            </div>
            <div className="joblog-field">
              <label htmlFor="rp-confirm">Confirm new password</label>
              <input
                id="rp-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
            </div>
            <button type="submit" className="joblog-auth-submit" disabled={isSubmitting}>
              {isSubmitting ? 'Resetting...' : 'Reset password'}
            </button>
          </form>

          <p className="joblog-auth-switch">
            Need a new link? <Link to="/forgot-password">Request reset ↗</Link>
          </p>
        </div>
      </section>
    </div>
  );
};
