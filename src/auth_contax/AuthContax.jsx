import React, { createContext, useState, useEffect, useCallback, useContext } from 'react';
import { apiClient, refreshSession, setAccessToken } from '../api';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const login = useCallback((userData) => {
    setUser(userData || null);
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      const response = await apiClient.post('logout/');
      return response.data;
    } catch (error) {
      console.error('Logout API error:', error);
      return null;
    } finally {
      setAccessToken(null);
      setUser(null);
      setIsAuthenticated(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    refreshSession()
      .then(() => {
        if (active) setIsAuthenticated(true);
      })
      .catch((error) => {
        console.error('Session refresh error:', error);
        if (active) setIsAuthenticated(false);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated,
    login,
    logout,
    refreshSession,
    apiClient,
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
