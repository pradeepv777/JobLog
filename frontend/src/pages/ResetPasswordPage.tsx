import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/auth';
import { useToast } from '../context/ToastContext';
import { AuthSplitShell } from '../components/auth/AuthSplitView';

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
    <AuthSplitShell
      eyebrow="SET NEW PASSWORD"
      title="Reset password"
      subtitle="Choose a strong new password for your JobLog account."
    >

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
    </AuthSplitShell>
  );
};
