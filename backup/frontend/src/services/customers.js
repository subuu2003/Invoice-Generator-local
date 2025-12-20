// src/services/customers.js
import api from "../lib/api";

/**
 * Customers service — paths do NOT start with "/api" because baseURL already contains "/api".
 */

export async function listCustomers(params = {}) {
  const r = await api.get("/customers/", { 
    params: {
      page: params.page || 1,
      page_size: params.page_size || params.pageSize || 10,
      search: params.search || params.q || '',
      ordering: params.ordering || '-updated_at',
      ...params
    }
  });
  
  // Handle paginated response
  if (r.data && (r.data.results !== undefined || r.data.count !== undefined)) {
    return {
      results: r.data.results || r.data,
      count: r.data.count || (Array.isArray(r.data) ? r.data.length : 0),
      total_pages: r.data.total_pages || 1,
      current_page: r.data.current_page || 1,
      next: r.data.next,
      previous: r.data.previous
    };
  }
  
  // Fallback for non-paginated response
  const results = Array.isArray(r.data) ? r.data : [r.data];
  return {
    results,
    count: results.length,
    total_pages: 1,
    current_page: 1,
    next: null,
    previous: null
  };
}

export async function getCustomer(id) {
  if (!id) return null;
  const r = await api.get(`/customers/${id}/`);
  return r.data;
}

export async function createCustomer(payload) {
  const r = await api.post("/customers/", payload);
  return r.data;
}

export async function updateCustomer(id, payload) {
  const r = await api.put(`/customers/${id}/`, payload);
  return r.data;
}

export async function patchCustomer(id, payload) {
  const r = await api.patch(`/customers/${id}/`, payload);
  return r.data;
}

export async function deleteCustomer(id) {
  if (!id) return null;
  const r = await api.delete(`/customers/${id}/`);
  return r.data;
}

/**
 * convenience: get invoices for a specific customer with pagination
 */
export async function getCustomerInvoices(customerId, params = {}) {
  if (!customerId) return { results: [], count: 0, next: null, previous: null };
  const r = await api.get("/invoices/", { 
    params: {
      customer: customerId,
      page: params.page || 1,
      page_size: params.page_size || params.pageSize || 10,
      search: params.search || params.q || '',
      ordering: params.ordering || '-date_created',
      ...params
    }
  });
  
  // Handle paginated response
  if (r.data && (r.data.results !== undefined || r.data.count !== undefined)) {
    return {
      results: r.data.results || r.data,
      count: r.data.count || (Array.isArray(r.data) ? r.data.length : 0),
      total_pages: r.data.total_pages || 1,
      current_page: r.data.current_page || 1,
      next: r.data.next,
      previous: r.data.previous
    };
  }
  
  // Fallback for non-paginated response
  const results = Array.isArray(r.data) ? r.data : [r.data];
  return {
    results,
    count: results.length,
    total_pages: 1,
    current_page: 1,
    next: null,
    previous: null
  };
}