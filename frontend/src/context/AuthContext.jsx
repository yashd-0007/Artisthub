import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => api.getToken());
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  // Refresh current user session from API on mount or token change
  const fetchCurrentUser = useCallback(async () => {
    const currentToken = api.getToken();
    if (!currentToken) {
      setUser(null);
      setToken(null);
      setLoading(false);
      return;
    }

    try {
      const userData = await api.getMe();
      setUser(userData);
      setToken(currentToken);
      window.dispatchEvent(new CustomEvent('artisthub:user-loaded', { detail: userData }));
      // Fetch unread count for badge
      try {
        const countData = await api.getUnreadCount();
        setUnreadCount(countData.unread_count || 0);
      } catch (e) {
        // quiet fallback
      }
    } catch (err) {
      console.warn("Session check failed or expired, resetting credentials:", err.message);
      api.setToken(null);
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCurrentUser();

    // Listen for global 401 unauthorized events
    const handleUnauthorized = () => {
      setUser(null);
      setToken(null);
    };

    window.addEventListener('artisthub:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('artisthub:unauthorized', handleUnauthorized);
    };
  }, [fetchCurrentUser]);

  const login = async (email, password) => {
    setLoading(true);
    try {
      const res = await api.login(email, password);
      setUser(res.user);
      setToken(res.access_token);
      window.dispatchEvent(new CustomEvent('artisthub:user-loaded', { detail: res.user }));
      try {
        const countData = await api.getUnreadCount();
        setUnreadCount(countData.unread_count || 0);
      } catch (e) {}
      return res;
    } finally {
      setLoading(false);
    }
  };

  const register = async (userData) => {
    setLoading(true);
    try {
      const res = await api.register(userData);
      setUser(res.user);
      setToken(res.access_token);
      return res;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    api.setToken(null);
    setUser(null);
    setToken(null);
    setUnreadCount(0);
  };

  const refreshUser = async () => {
    return fetchCurrentUser();
  };

  const updateUser = (updatedFields) => {
    setUser(prev => prev ? ({ ...prev, ...updatedFields }) : prev);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        unreadCount,
        setUnreadCount,
        login,
        register,
        logout,
        refreshUser,
        updateUser,
        isAuthenticated: !!token && !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
