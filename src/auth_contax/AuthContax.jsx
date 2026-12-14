import React, { createContext, useState, useEffect, useCallback } from 'react';
import { apiUrl, getCsrfToken } from '../api';

export const AuthContext = createContext(null);

const REFRESH_TOKEN_API = apiUrl('refresh-token/');
const LOGOUT_API = apiUrl('logout/');

let refreshRequest = null;

const clearLegacyAuthData = () => {
  localStorage.removeItem('user');
  localStorage.removeItem('token');
  localStorage.removeItem('refreshToken');
  document.cookie = 'token=; path=/; max-age=0; SameSite=Lax';
  document.cookie = 'refreshToken=; path=/; max-age=0; SameSite=Lax';
  document.cookie = 'user=; path=/; max-age=0; SameSite=Lax';
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const buildHeaders = useCallback((headers, accessToken) => {
    const requestHeaders = new Headers(headers);
    const csrfToken = getCsrfToken();

    if (accessToken) {
      requestHeaders.set('Authorization', `Bearer ${accessToken}`);
    }
    if (csrfToken && !requestHeaders.has('X-CSRFToken')) {
      requestHeaders.set('X-CSRFToken', csrfToken);
    }

    return requestHeaders;
  }, []);

  const refreshSession = useCallback(async () => {
    if (!refreshRequest) {
      refreshRequest = (async () => {
        const response = await fetch(REFRESH_TOKEN_API, {
          method: 'POST',
          credentials: 'include',
          headers: buildHeaders({ Accept: 'application/json' }, null),
        });
        const data = await response.json().catch(() => ({}));

        if (
          !response.ok ||
          data.success === false ||
          data.status === 'error' ||
          data.error
        ) {
          setUser(null);
          setToken(null);
          setIsAuthenticated(false);
          return { authenticated: false, accessToken: null };
        }

        const payload = data.data && typeof data.data === 'object'
          ? data.data
          : data;
        const accessToken =
          payload.access_token || payload.access || payload.token || null;
        const refreshedUser = payload.user || null;

        setToken(accessToken);
        if (refreshedUser) {
          setUser(refreshedUser);
        }
        setIsAuthenticated(true);

        return { authenticated: true, accessToken };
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
  }, [buildHeaders]);

  const refreshAccessToken = useCallback(async () => {
    const result = await refreshSession();
    return result.accessToken;
  }, [refreshSession]);

  const authenticatedFetch = useCallback(async (input, init = {}) => {
    const sendRequest = (accessToken) => fetch(input, {
      ...init,
      credentials: 'include',
      headers: buildHeaders(init.headers, accessToken),
    });

    const response = await sendRequest(token);
    if (response.status !== 401) {
      return response;
    }

    const refreshedSession = await refreshSession();
    if (!refreshedSession.authenticated) {
      return response;
    }

    return sendRequest(refreshedSession.accessToken);
  }, [buildHeaders, refreshSession, token]);

  const login = useCallback((userData, accessToken) => {
    clearLegacyAuthData();
    setUser(userData || null);
    setToken(accessToken || null);
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(async () => {
    try {
      const response = await fetch(LOGOUT_API, {
        method: 'POST',
        credentials: 'include',
        headers: buildHeaders({ Accept: 'application/json' }, token),
      });
      const data = await response.json();

      if (
        !response.ok ||
        data.success === false ||
        data.status === 'error' ||
        data.error
      ) {
        console.error(
          data.message || data.detail || `Logout API returned ${response.status}.`
        );
      }
      return data;
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      setUser(null);
      setToken(null);
      setIsAuthenticated(false);
      clearLegacyAuthData();
    }
  }, [buildHeaders, token]);

  useEffect(() => {
    let active = true;
    clearLegacyAuthData();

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
    refreshAccessToken,
    authenticatedFetch,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
