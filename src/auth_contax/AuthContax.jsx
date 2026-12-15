import React, { createContext, useState, useEffect, useCallback, useContext } from 'react';
import { apiUrl, getCsrfToken } from '../api';

export const AuthContext = createContext(null);

const REFRESH_TOKEN_API = apiUrl('refresh-token/');
const LOGOUT_API = apiUrl('logout/');

let refreshRequest = null;

const buildHeaders = () => {
  return {
    Accept: 'application/json',
    'X-CSRFToken': getCsrfToken(),
  };
};

const getStoredUser = () => {
  try {
    return (
      JSON.parse(localStorage.getItem('user')) ||
      JSON.parse(localStorage.getItem('authUser')) ||
      null
    );
  } catch {
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const refreshSession = useCallback(async () => {
    if (!refreshRequest) {
      refreshRequest = (async () => {
        const response = await fetch(REFRESH_TOKEN_API, {
          method: 'POST',
          credentials: 'include',
          headers: buildHeaders(),
        });
        const data = await response.json().catch(() => ({}));

        if (!response.ok || data.success === false || data.error) {
          setUser(null);
          setIsAuthenticated(false);
          return false;
        }

        setUser(getStoredUser());
        setIsAuthenticated(true);
        return true;
      })();
    }

    const currentRequest = refreshRequest;
    try {
      return await currentRequest;
    } finally {
      if (refreshRequest === currentRequest) {
        refreshRequest = null;
      }
    }
  }, []);

  const login = useCallback((userData) => {
    if (userData) {
      localStorage.setItem('user', JSON.stringify(userData));
      localStorage.setItem('authUser', JSON.stringify(userData));
    }
    setUser(userData || null);
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      const response = await fetch(LOGOUT_API, {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders(),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success === false || data.error) {
        console.error(
          data.message || data.detail || data.error || `Logout API returned ${response.status}.`
        );
      }
      return data;
    } catch (error) {
      console.error('Logout API error:', error);
      return null;
    } finally {
      setUser(null);
      setIsAuthenticated(false);
      localStorage.removeItem('user');
      localStorage.removeItem('authUser');
    }
  }, []);

  useEffect(() => {
    let active = true;

    refreshSession()
      .catch((error) => {
        console.error('Session refresh error:', error);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [refreshSession]);

  const value = {
    user,
    loading,
    isAuthenticated,
    login,
    logout,
    refreshSession,
  };

  return (
    <AuthContext.Provider value={value}>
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
