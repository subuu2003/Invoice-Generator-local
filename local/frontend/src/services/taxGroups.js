// src/services/taxGroups.js
import api from "../lib/api";

// List tax groups (paginated or plain)
export async function listTaxGroups(params = {}) {
  const r = await api.get("/tax-groups/", {
    params: {
      page: params.page || 1,
      page_size: params.page_size || params.pageSize || 100,
      ...params,
    },
  });

  const data = r.data;
  if (data && (data.results !== undefined || data.count !== undefined)) {
    return {
      results: data.results || [],
      count: data.count || 0,
    };
  }
  return {
    results: Array.isArray(data) ? data : [],
    count: Array.isArray(data) ? data.length : 0,
  };
}

// Create a new tax group
export async function createTaxGroup(payload) {
  const r = await api.post("/tax-groups/", payload);
  return r.data;
}
