import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { authApi } from '../api/auth';
import { setToken, removeToken, setOnUnauthorized } from '../api/client';
import { RegisterRequest } from '../types/auth';
import { useToast } from './ToastContext';

interface UserInfo {
  email: string;
  name?: string;
}

interface AuthContextType {
  token: string | null;
  user: UserInfo | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string, rememberMe?: boolean) => Promise<void>;
  register: (data: RegisterRequest) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const { showError } = useToast();

  const clearSession = useCallback(() => {
    removeToken();
    setUser(null);
  }, []);

  const logout = useCallback(() => {
    try {
      sessionStorage.setItem('joblog_signed_out_loader', '1');
    } catch {
      // Ignore storage errors
    }
    authApi.logout().catch(() => {});
    clearSession();
  }, [clearSession]);

  useEffect(() => {
    // Only notify session expiry if a user was signed in
    setOnUnauthorized(() => {
      setUser((prev) => {
        if (prev) {
          showError('Session Expired', 'Your session has expired. Please log in again.');
        }
        return null;
      });
      removeToken();
    });

    authApi
      .me()
      .then((me) => {
        setUser({ email: me.email, name: me.name });
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [showError]);

  const login = async (email: string, password: string, rememberMe: boolean = true) => {
    await authApi.login(email, password, rememberMe);
    setToken('', rememberMe);

    const normalizedEmail = email.trim().toLowerCase();
    let userInfo: UserInfo = { email: normalizedEmail, name: normalizedEmail.split('@')[0] };
    try {
      const me = await authApi.me();
      userInfo = { email: me.email, name: me.name };
    } catch {
      // Fallback to email prefix if /auth/me fails transiently
    }
    setUser(userInfo);
  };

  const register = async (data: RegisterRequest) => {
    await authApi.register(data);
  };

  return (
    <AuthContext.Provider
      value={{
        token: user ? 'cookie' : null,
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
