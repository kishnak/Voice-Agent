import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, setToken, getToken } from './api.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [tenant, setTenant] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setTenant(null);
      setLoading(false);
      return;
    }
    try {
      const data = await api.get('/auth/me');
      setUser(data.user);
      setTenant((prev) => {
        if (data.tenant) return data.tenant;
        // For platform admins, keep the selected tenant from session if available
        if (data.user?.role === 'admin' && prev) return prev;
        return null;
      });
    } catch {
      setToken(null);
      setUser(null);
      setTenant(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = async (email, password, { portal = 'customer' } = {}) => {
    const { token, user } = await api.post('/auth/login', { email, password, portal });
    setToken(token);
    setUser(user);
    await refresh();
    return user;
  };

  const adminLogin = async (email, password) => {
    const { token, user } = await api.post('/auth/admin-login', { email, password });
    setToken(token);
    setUser(user);
    await refresh();
    return user;
  };

  const signup = async (email, password, name) => {
    const { token, user } = await api.post('/auth/signup', { email, password, name, terms_version:'2026-12-31' });
    setToken(token);
    setUser(user);
    await refresh();
    return user;
  };

  const switchTenant = (t) => {
    setTenant(t);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setTenant(null);
  };

  return (
    <AuthCtx.Provider value={{ user, tenant, setTenant, switchTenant, loading, login, adminLogin, signup, logout, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
