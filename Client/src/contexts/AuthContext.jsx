'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authApi } from '../services/api/authApi';
import { clearStoredToken, setStoredToken } from '../services/api/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  const restoreSession = useCallback(async () => {
    try {
      const res = await authApi.me();
      setUser(res.data.user);
      setSettings(res.data.settings);
    } catch {
      setUser(null);
      setSettings(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
    const onUnauthorized = () => {
      setUser(null);
      setSettings(null);
      router.replace('/login');
    };
    window.addEventListener('ret:unauthorized', onUnauthorized);
    return () => window.removeEventListener('ret:unauthorized', onUnauthorized);
  }, [restoreSession, router]);

  const login = async ({ email, password, rememberMe }) => {
    const res = await authApi.login({ email, password, rememberMe });
    setStoredToken(res.data.token, rememberMe);
    setUser(res.data.user);
    setSettings(res.data.settings);
    return res.data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network error on logout
    }
    clearStoredToken();
    setUser(null);
    setSettings(null);
    router.replace('/login');
  };

  return (
    <AuthContext.Provider value={{ user, settings, setSettings, setUser, loading, login, logout, restoreSession }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
