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
  KeyRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { DeleteAccountDialog } from '../components/ui/DeleteAccountDialog';
import { ChangePasswordModal } from '../components/ui/ChangePasswordModal';

export const MorePage: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);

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
          <button type="button" className="more-row" onClick={() => setChangePasswordOpen(true)}>
            <span className="more-row-icon">
              <KeyRound size={18} />
            </span>
            <span className="more-row-text">
              <span className="more-row-title">Change password</span>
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

      <ChangePasswordModal
        isOpen={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
      />
      <DeleteAccountDialog
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
