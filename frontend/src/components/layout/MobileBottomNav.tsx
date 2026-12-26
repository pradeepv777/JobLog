import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, Briefcase, CalendarCheck, MoreHorizontal } from 'lucide-react';

const MORE_PATHS = ['/more', '/companies', '/analytics', '/resume'];

export const MobileBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  const isMoreActive = MORE_PATHS.some((p) => pathname.startsWith(p));

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <NavLink
        to="/dashboard"
        className={({ isActive }) => `mobile-tab ${isActive ? 'active' : ''}`}
      >
        <span className="mobile-tab-icon">
          <LayoutDashboard size={20} />
        </span>
        <span>Overview</span>
      </NavLink>
      <NavLink
        to="/applications"
        className={({ isActive }) => `mobile-tab ${isActive ? 'active' : ''}`}
      >
        <span className="mobile-tab-icon">
          <Briefcase size={20} />
        </span>
        <span>Applications</span>
      </NavLink>
      <NavLink
        to="/interviews"
        className={({ isActive }) => `mobile-tab ${isActive ? 'active' : ''}`}
      >
        <span className="mobile-tab-icon">
          <CalendarCheck size={20} />
        </span>
        <span>Interviews</span>
      </NavLink>
      <NavLink
        to="/more"
        className={() => `mobile-tab ${isMoreActive ? 'active' : ''}`}
      >
        <span className="mobile-tab-icon">
          <MoreHorizontal size={20} />
        </span>
        <span>More</span>
      </NavLink>
    </nav>
  );
};
