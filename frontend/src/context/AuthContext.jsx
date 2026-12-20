import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { TOKEN_KEY } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [warden, setWarden] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setWarden(null);
      setLoading(false);
      return;
    }

    try {
      const res = await api.get('/auth/me');
      setWarden(res.data.warden);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setWarden(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem(TOKEN_KEY, res.data.token);
    setWarden(res.data.warden);
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network errors during logout; clear local token either way
    } finally {
      localStorage.removeItem(TOKEN_KEY);
      setWarden(null);
    }
  };

  const updateToken = (token) => {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        warden,
        isAuthenticated: Boolean(warden),
        loading,
        login,
        logout,
        updateToken,
        refreshProfile: loadSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
