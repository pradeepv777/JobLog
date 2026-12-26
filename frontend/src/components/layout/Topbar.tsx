import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PanelLeftOpen, LogOut, Moon, Sun, Search, Settings, Trash2, User } from 'lucide-react';
import { authApi } from '../../api/auth';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface TopbarProps {
  title: string;
  onToggleSidebar: () => void;
  onOpenCommand?: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({ title, onToggleSidebar, onOpenCommand }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showSuccess, showError } = useToast();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (!settingsOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsOpen]);

  return (
    <header className="app-topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="btn-icon btn-ghost mobile-menu-toggle"
          onClick={onToggleSidebar}
          title="Show sidebar"
          aria-label="Show sidebar"
        >
          <PanelLeftOpen size={19} />
        </button>
        <div className="topbar-brand" aria-hidden="true">
          <img
            src={theme === 'dark' ? '/joblog-mark-light.svg' : '/joblog-mark.svg'}
            alt=""
            width={22}
            height={22}
            style={{ display: 'block', flexShrink: 0 }}
          />
          <span className="topbar-brand-title">JobLog</span>
        </div>
        <h1 className="topbar-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.9rem', fontWeight: 600 }}>
          <span className="topbar-breadcrumb-prefix" style={{ color: 'var(--text-subtle)', fontWeight: 500 }}>Workspace</span>
          <span className="topbar-breadcrumb-prefix" style={{ color: 'var(--text-subtle)', fontWeight: 400 }}>/</span>
          <span className="topbar-page-name" style={{ color: 'var(--text-main)', fontWeight: 700 }}>{title}</span>
        </h1>
      </div>

      <div className="topbar-right">
        {onOpenCommand && (
          <button
            type="button"
            onClick={onOpenCommand}
            className="btn btn-secondary btn-sm topbar-action-btn"
            style={{ height: '34px', fontSize: '0.78rem', gap: '0.45rem' }}
            title="Quick command (Ctrl+K)"
            aria-label="Quick jump"
          >
            <Search size={14} />
            <span className="topbar-btn-label">Quick jump</span>
            <kbd
              className="topbar-kbd"
              style={{
                fontSize: '0.68rem',
                padding: '1px 5px',
                borderRadius: '4px',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-subtle)',
              }}
            >
              Ctrl+K
            </kbd>
          </button>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="btn-icon btn-secondary topbar-desktop-only"
          style={{ width: '34px', height: '34px', flexShrink: 0 }}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <button
          type="button"
          onClick={() => navigate('/more')}
          className="btn-icon topbar-mobile-account-btn"
          title="Account & menu"
          aria-label="Account and menu"
        >
          <User size={18} />
        </button>

        <div className="settings-menu-wrap topbar-desktop-only" ref={menuRef}>
          <button
            type="button"
            onClick={() => setSettingsOpen((open) => !open)}
            className="btn-icon btn-secondary"
            style={{ width: '34px', height: '34px', flexShrink: 0 }}
            title="Settings"
            aria-label="Settings"
            aria-haspopup="menu"
            aria-expanded={settingsOpen}
          >
            <Settings size={15} />
          </button>

          {settingsOpen && (
            <div className="settings-menu" role="menu">
              <div className="settings-menu-header">
                <div className="user-name">{user?.name || 'Account'}</div>
                <div className="user-email">{user?.email || 'Signed in'}</div>
              </div>
              <button
                type="button"
                role="menuitem"
                className="settings-menu-item"
                onClick={() => {
                  setSettingsOpen(false);
                  logout();
                }}
              >
                <LogOut size={15} />
                <span>Sign out</span>
              </button>
              <div className="settings-menu-divider" role="separator" />
              <button
                type="button"
                role="menuitem"
                className="settings-menu-item settings-menu-item-danger"
                onClick={() => {
                  setSettingsOpen(false);
                  setConfirmDeleteOpen(true);
                }}
              >
                <Trash2 size={15} />
                <span>Delete account</span>
              </button>
            </div>
          )}
        </div>
      </div>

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
    </header>
  );
};
