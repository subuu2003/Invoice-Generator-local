// src/lib/api.js
import axios from "axios";

import { BASE_URL } from "../config";

 
// IMPORTANT: baseURL MUST NOT contain "/api/api"
const api = axios.create({
  baseURL: `${BASE_URL}/api`,
  withCredentials: true,
});

// -----------------------------------------------
// REQUEST: attach JWT access token
// -----------------------------------------------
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

// -----------------------------------------------
// RESPONSE: auto-refresh token on 401
// -----------------------------------------------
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
        const resp = await axios.post(`${BASE_URL}/api/token/refresh/`, {
          refresh,
        });

        const newAccess = resp.data.access;
        localStorage.setItem("auth:token", newAccess);

        original.headers.Authorization = `Bearer ${newAccess}`;
        return axios(original);
      } catch {
        localStorage.clear();
        return Promise.reject(err);
      }
    }

    return Promise.reject(err);
  }
);

export default api;
