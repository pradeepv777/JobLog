import React, { useEffect, useState } from 'react';
import { AuthSplitView } from '../components/auth/AuthSplitView';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';

const SIGNED_OUT_LOADER_KEY = 'joblog_signed_out_loader';

export const LoginPage: React.FC = () => {
  const [showLoader, setShowLoader] = useState<boolean>(() => {
    try {
      if (sessionStorage.getItem(SIGNED_OUT_LOADER_KEY) === '1') {
        sessionStorage.removeItem(SIGNED_OUT_LOADER_KEY);
        return true;
      }
    } catch {
      // Ignore storage errors
    }
    return false;
  });

  useEffect(() => {
    if (!showLoader) return;
    const timer = window.setTimeout(() => setShowLoader(false), 450);
    return () => window.clearTimeout(timer);
  }, [showLoader]);

  if (showLoader) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-main)',
        }}
      >
        <LoadingSpinner />
      </div>
    );
  }

  return <AuthSplitView key="login" defaultMode="login" />;
};
