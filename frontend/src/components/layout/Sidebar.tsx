import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  Building2,
  CalendarCheck,
  BarChart3,
  FileText,
  PanelLeftClose,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, onCollapse }) => {
  const { user } = useAuth();
  const { theme } = useTheme();

  const navItems = [
    { to: '/dashboard', label: 'Overview', icon: <LayoutDashboard size={17} /> },
    { to: '/applications', label: 'Applications', icon: <Briefcase size={17} /> },
    { to: '/companies', label: 'Companies', icon: <Building2 size={17} /> },
    { to: '/interviews', label: 'Interviews', icon: <CalendarCheck size={17} /> },
    { to: '/analytics', label: 'Analytics', icon: <BarChart3 size={17} /> },
    { to: '/resume', label: 'Resume', icon: <FileText size={17} /> },
  ];

  const userInitial = user?.name ? user.name[0].toUpperCase() : user?.email ? user.email[0].toUpperCase() : 'U';

  return (
    <>
      {isOpen && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 35 }}
          onClick={onClose}
        />
      )}
      <aside className={`app-sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
            <img
              src={theme === 'dark' ? '/joblog-mark-light.svg' : '/joblog-mark.svg'}
              alt=""
              width={26}
              height={26}
              style={{ display: 'block', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <div className="sidebar-brand-title" style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)', letterSpacing: '-0.03em' }}>JobLog</div>
              <div className="sidebar-brand-sub">Job application manager</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCollapse}
            className="btn-icon btn-ghost sidebar-collapse-btn"
            title="Hide sidebar"
            aria-label="Hide sidebar"
          >
            <PanelLeftClose size={17} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div style={{ fontSize: '0.66rem', fontWeight: 700, letterSpacing: '0.1em', color: 'var(--text-subtle)', padding: '0 0.75rem 0.45rem' }}>
            WORKSPACE
          </div>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-snippet">
            <div className="user-avatar">{userInitial}</div>
            <div className="user-details">
              <div className="user-name">{user?.name || 'Account'}</div>
              <div className="user-email">{user?.email || 'Signed in'}</div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
