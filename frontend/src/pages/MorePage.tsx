import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  BarChart3,
  FileText,
  ChevronRight,
  Sun,
  Moon,
  LogOut,
  Trash2,
  User,
} from 'lucide-react';
import { authApi } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

export const MorePage: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showSuccess, showError } = useToast();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      await authApi.deleteAccount();
      setConfirmDeleteOpen(false);
      showSuccess('Account deleted', 'Your account and all data have been removed.');
      logout();
    } catch (err) {
      showError(
        'Could not delete account',
        err instanceof Error ? err.message : 'Please try again.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="more-page">
      <div className="more-header">
        <div className="more-eyebrow">WORKSPACE / MENU</div>
        <h1 className="more-title">More</h1>
      </div>

      <div className="card more-profile-card">
        <div className="more-profile-avatar">
          <User size={20} />
        </div>
        <div className="user-details">
          <div className="user-name" style={{ fontSize: '0.96rem' }}>
            {user?.name || 'Account'}
          </div>
          <div className="user-email" style={{ fontSize: '0.8rem' }}>
            {user?.email || 'Signed in'}
          </div>
        </div>
      </div>

      <section className="more-section">
        <h2 className="more-section-title">Workspace</h2>
        <div className="card more-list">
          <Link to="/companies" className="more-row">
            <span className="more-row-icon">
              <Building2 size={18} />
            </span>
            <span className="more-row-text">
              <span className="more-row-title">Companies</span>
              <span className="more-row-sub">Group applications by company</span>
            </span>
            <ChevronRight size={17} className="more-row-chevron" />
          </Link>
          <Link to="/analytics" className="more-row">
            <span className="more-row-icon">
              <BarChart3 size={18} />
            </span>
            <span className="more-row-text">
              <span className="more-row-title">Analytics</span>
              <span className="more-row-sub">View rates and salary trends</span>
            </span>
            <ChevronRight size={17} className="more-row-chevron" />
          </Link>
          <Link to="/resume" className="more-row">
            <span className="more-row-icon">
              <FileText size={18} />
            </span>
            <span className="more-row-text">
              <span className="more-row-title">Resume</span>
              <span className="more-row-sub">Manage your master PDF</span>
            </span>
            <ChevronRight size={17} className="more-row-chevron" />
          </Link>
        </div>
      </section>

      <section className="more-section">
        <h2 className="more-section-title">Settings</h2>
        <div className="card more-list">
          <button type="button" className="more-row" onClick={toggleTheme}>
            <span className="more-row-icon">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </span>
            <span className="more-row-text">
              <span className="more-row-title">Theme</span>
              <span className="more-row-sub">{theme === 'dark' ? 'Dark' : 'Light'}</span>
            </span>
            <ChevronRight size={17} className="more-row-chevron" />
          </button>
          <button type="button" className="more-row" onClick={logout}>
            <span className="more-row-icon">
              <LogOut size={18} />
            </span>
            <span className="more-row-text">
              <span className="more-row-title">Sign out</span>
            </span>
            <ChevronRight size={17} className="more-row-chevron" />
          </button>
          <button
            type="button"
            className="more-row more-row-danger"
            onClick={() => setConfirmDeleteOpen(true)}
          >
            <span className="more-row-icon">
              <Trash2 size={18} />
            </span>
            <span className="more-row-text">
              <span className="more-row-title">Delete account</span>
            </span>
            <ChevronRight size={17} className="more-row-chevron" />
          </button>
        </div>
      </section>

      <ConfirmDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
        title="Delete Account"
        message="This permanently deletes your account, job applications, interviews, and uploaded resumes. This action cannot be undone."
        confirmText="Delete account"
        isDestructive
        isLoading={isDeleting}
      />
    </div>
  );
};
