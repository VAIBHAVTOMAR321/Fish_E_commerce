import axios from "axios";

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  "/fisheriesecommerce/fisheriesecommerce_bakend/api"
).replace(/\/+$/, "");

export const CSRF_TOKEN = "Qlov9t6OyUVgmD6P4Wwi23KU9cNegAXi";

export const apiUrl = (path = "") => {
  const cleanPath = String(path).replace(/^\/+/, "");
  return cleanPath ? `${API_BASE_URL}/${cleanPath}` : API_BASE_URL;
};

export const getCookie = (name) => {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

export const getCsrfToken = () => getCookie("csrftoken") || CSRF_TOKEN;

let sessionAccessToken = null;

export const setAccessToken = (token) => {
  sessionAccessToken = token || null;
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

const inFlightGetRequests = new Map();

export const apiGet = (url, config = {}) => {
  if (config.signal) return apiClient.get(url, config);

  const key = JSON.stringify([
    url,
    config.params || null,
    config.headers || null,
    config.withCredentials ?? apiClient.defaults.withCredentials,
    config.headers?.Authorization ||
      getCookie("access_token") ||
      getCookie("access") ||
      sessionAccessToken,
  ]);
  const existingRequest = inFlightGetRequests.get(key);
  if (existingRequest) return existingRequest;

  const request = apiClient.get(url, config).finally(() => {
    if (inFlightGetRequests.get(key) === request) {
      inFlightGetRequests.delete(key);
    }
  });
  inFlightGetRequests.set(key, request);
  return request;
};

let refreshRequest = null;

export const refreshSession = () => {
  if (!refreshRequest) {
    refreshRequest = apiClient
      .post("refresh-token/", null, { _skipRefresh: true })
      .finally(() => {
        refreshRequest = null;
      });
  }

  return refreshRequest;
};

apiClient.interceptors.request.use((config) => {
  const csrfToken = getCsrfToken();
  const accessToken =
    getCookie("access_token") ||
    getCookie("access") ||
    sessionAccessToken;
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${String(accessToken).replace(/^Bearer\s+/i, "")}`;
  }
  if (csrfToken && config.method && !["get", "head", "options"].includes(config.method.toLowerCase())) {
    config.headers["X-CSRFToken"] = csrfToken;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isRefreshRequest = originalRequest?._skipRefresh;
    const isLoginRequest = originalRequest?.url?.replace(/^\/+/, "") === "login/";

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isRefreshRequest ||
      isLoginRequest
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      await refreshSession();
      return apiClient(originalRequest);
    } catch {
      return Promise.reject(error);
    }
  },
);
