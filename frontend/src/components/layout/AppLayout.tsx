import React, { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from './CommandPalette';
import { MobileBottomNav } from './MobileBottomNav';
import { request, subscribeNetworkBusy } from '../../api/client';

export const AppLayout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [commandOpen, setCommandOpen] = useState<boolean>(false);
  const [isNetworkBusy, setIsNetworkBusy] = useState<boolean>(false);
  const location = useLocation();

  useEffect(() => subscribeNetworkBusy(setIsNetworkBusy), []);

  // Warm tab caches once after sign-in so switching sections is instant
  useEffect(() => {
    [
      '/dashboard',
      '/interviews',
      '/analytics',
      '/resume',
      '/applications?page=1&limit=1',
      '/applications?page=1&limit=10&sort_by=id&order=asc',
      '/applications?page=1&limit=20&sort_by=id&order=desc',
      '/applications?page=1&limit=100&sort_by=company&order=asc',
      '/applications?page=1&limit=100&sort_by=id&order=desc',
    ].forEach((endpoint) => {
      request(endpoint).catch(() => {});
    });
  }, []);

  const handleToggleSidebar = () => {
    if (window.matchMedia('(max-width: 860px)').matches) {
      setSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const getPageTitle = (path: string) => {
    if (path.startsWith('/applications')) return 'Applications';
    if (path.startsWith('/companies')) return 'Companies';
    if (path.startsWith('/interviews')) return 'Interviews';
    if (path.startsWith('/analytics')) return 'Analytics';
    if (path.startsWith('/resume')) return 'Resume';
    if (path.startsWith('/more')) return 'More';
    return 'Overview';
  };

  const title = getPageTitle(location.pathname);

  return (
    <div className={`app-layout ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {isNetworkBusy && <div className="route-progress-bar" role="progressbar" aria-label="Loading data" />}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onCollapse={handleToggleSidebar}
      />
      <div className="app-main">
        <Topbar
          title={title}
          onToggleSidebar={handleToggleSidebar}
          onOpenCommand={() => setCommandOpen(true)}
        />
        <main className="page-container animate-fade-in">
          <Outlet />
        </main>
      </div>
      <CommandPalette isOpen={commandOpen} onClose={() => setCommandOpen(false)} />
      <MobileBottomNav />
    </div>
  );
};
