import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';
import { setOnUnauthorized } from '../services/apiClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // 'loading' | 'authenticated' | 'unauthenticated' | 'backend_unreachable'
  const [status, setStatus] = useState('loading');

  const bootstrapSession = useCallback(async () => {
    setStatus('loading');
    try {
      await authService.refresh();
      const profile = await authService.getMe();
      setUser(profile);
      setStatus('authenticated');
    } catch (err) {
      setUser(null);
      if (err?.isNetworkError) {
        setStatus('backend_unreachable');
      } else {
        setStatus('unauthenticated');
      }
    }
  }, []);

  useEffect(() => {
    setOnUnauthorized(() => {
      setUser(null);
      setStatus('unauthenticated');
    });
    bootstrapSession();
    return () => setOnUnauthorized(null);
  }, [bootstrapSession]);

  const login = useCallback(async (credentials) => {
    const loggedInUser = await authService.login(credentials);
    setUser(loggedInUser);
    setStatus('authenticated');
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    const createdUser = await authService.register(payload);
    setUser(createdUser);
    setStatus('authenticated');
    return createdUser;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const logoutAll = useCallback(async () => {
    await authService.logoutAll();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo(
    () => ({
      user,
      setUser,
      status,
      isAuthenticated: status === 'authenticated',
      isBackendUnreachable: status === 'backend_unreachable',
      currency: user?.currency || 'USD',
      login,
      register,
      logout,
      logoutAll,
      refreshSession: bootstrapSession,
    }),
    [user, status, login, register, logout, logoutAll, bootstrapSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
