// src/services/http.js
// Small compatibility wrapper so services that import "./http"
// can use a single axios instance (same behavior as src/lib/api.js)

import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

// Attach JWT access token if present
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("auth:token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (err) => Promise.reject(err)
);

// Auto-refresh token on 401 (best-effort)
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (!original || original._retry) return Promise.reject(err);

    if (err.response?.status === 401) {
      original._retry = true;
      const refresh = localStorage.getItem("auth:refresh");
      if (!refresh) return Promise.reject(err);

      try {
        const resp = await axios.post(`${API_BASE}/api/token/refresh/`, {
          refresh,
        });
        const newAccess = resp.data.access;

        localStorage.setItem("auth:token", newAccess);

        original.headers = original.headers || {};
        original.headers.Authorization = `Bearer ${newAccess}`;
        return axios(original);
      } catch (e) {
        // refresh failed → clear auth
        localStorage.removeItem("auth:token");
        localStorage.removeItem("auth:refresh");
        localStorage.removeItem("auth:currentUser");
        return Promise.reject(err);
      }
    }

    return Promise.reject(err);
  }
);

export default api;
