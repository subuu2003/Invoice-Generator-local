import axios from "axios";
import { BASE_URL } from "../config";

// Clean trailing slashes
const base = BASE_URL.replace(/\/+$/, "");
const apiPrefix = base.endsWith("/api") ? "" : "/api";

const client = axios.create({
  baseURL: base,
});

// Token helper (supports multiple stored token keys)
export const getAccessToken = () =>
  localStorage.getItem("auth:token") ||
  localStorage.getItem("access") ||
  null;

// Attach token to all outgoing requests
client.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/* ---------------------------------
   PROFILE
----------------------------------- */

const PROFILE_ENDPOINT = `${apiPrefix}/profiles/me/`;

// Fetch current user profile (returns stored taxGroups also)
export async function getMyProfile() {
  const res = await client.get(PROFILE_ENDPOINT);
  return res.data;
}

// Patch profile (supports JSON + file uploads)
export async function updateMyProfile(payload) {
  const isFormData = payload instanceof FormData;

  const res = await client.patch(PROFILE_ENDPOINT, payload, {
    headers: isFormData
      ? { "Content-Type": "multipart/form-data" }
      : { "Content-Type": "application/json" },
  });

  return res.data;
}

/* ---------------------------------
   DASHBOARD HELPERS
   NOTE: These are for dashboard/analytics, so we
   explicitly request a LARGE page_size to avoid
   pagination issues.
----------------------------------- */

// GET /api/invoices/
export async function getInvoices(params = {}) {
  const res = await client.get(`${apiPrefix}/invoices/`, {
    params: {
      page: params.page || 1,
      page_size: params.page_size || 1000, // 👈 big size for analytics
      ordering: params.ordering || "-date_created",
      ...params,
    },
  });

  const data = res.data;
  // Normalize to a plain array
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return data.results || data;
}

// GET /api/customers/
export async function getCustomers(params = {}) {
  const res = await client.get(`${apiPrefix}/customers/`, {
    params: {
      page: params.page || 1,
      page_size: params.page_size || 1000, // 👈 get many for dashboard
      ordering: params.ordering || "-id",
      ...params,
    },
  });

  const data = res.data;
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return data.results || data;
}

// GET /api/payments/
export async function getPayments(params = {}) {
  const res = await client.get(`${apiPrefix}/payments/`, {
    params: {
      page: params.page || 1,
      page_size: params.page_size || 1000, // 👈 for analytics graph
      ordering: params.ordering || "-payment_date",
      ...params,
    },
  });

  const data = res.data;
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return data.results || data;
}

export default client;
