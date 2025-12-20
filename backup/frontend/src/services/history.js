// src/services/history.js
import api from "../lib/api";

/* ------------------------------
   Helpers
------------------------------ */
function normalizePaginatedResponse(res) {
  if (!res || !res.data) return { 
    results: [], 
    count: 0, 
    total_pages: 1,
    current_page: 1,
    next: null, 
    previous: null 
  };

  // If backend returns raw array (no pagination)
  if (Array.isArray(res.data)) {
    return {
      results: res.data,
      count: res.data.length,
      total_pages: 1,
      current_page: 1,
      next: null,
      previous: null
    };
  }

  // Standard DRF response
  return {
    results: res.data.results || [],
    count: res.data.count ?? 0,
    total_pages: res.data.total_pages ?? 1,
    current_page: res.data.current_page ?? 1,
    next: res.data.next ?? null,
    previous: res.data.previous ?? null,
  };
}

function extractId(maybeField) {
  if (maybeField == null) return null;
  if (typeof maybeField === "object") {
    return maybeField.id ?? maybeField.pk ?? null;
  }
  return maybeField;
}

/* ------------------------------
   CUSTOMER HISTORY (PAGINATED)
------------------------------ */

export async function listCustomerHistory(customerId, params = {}) {
  if (!customerId) return { 
    results: [], 
    count: 0, 
    total_pages: 1,
    current_page: 1,
    next: null, 
    previous: null 
  };

  try {
    const r = await api.get("/customer-history/", {
      params: { 
        customer: customerId,
        page: params.page || 1,
        page_size: params.page_size || params.pageSize || 10,
        ...params 
      },
    });

    const normalized = normalizePaginatedResponse(r);

    // Filter to ensure items match the correct customer
    const filtered = normalized.results.filter((h) => {
      const cid = extractId(h.customer);
      if (cid && String(cid) === String(customerId)) return true;

      const payload = h.payload || h.detail || {};
      const payloadCid = payload.customer ?? payload.customer_id ?? payload.customerId;
      return payloadCid && String(payloadCid) === String(customerId);
    });

    return { ...normalized, results: filtered };
  } catch (e) {
    console.warn("listCustomerHistory error", e);
    return { 
      results: [], 
      count: 0, 
      total_pages: 1,
      current_page: 1,
      next: null, 
      previous: null 
    };
  }
}

export async function addCustomerHistory(customerId, actionType, payload = {}) {
  if (!customerId) throw new Error("customerId required");
  if (!actionType) throw new Error("actionType required");

  const body = {
    customer: customerId,
    action_type: actionType,
    payload: payload || {},
  };

  const r = await api.post("/customer-history/", body);
  return r.data;
}

export async function deleteCustomerHistory(id) {
  if (!id) return null;
  return api.delete(`/customer-history/${id}/`);
}

/* ------------------------------
   INVOICE HISTORY (PAGINATED)
------------------------------ */

export async function listInvoiceHistory(invoiceId, params = {}) {
  if (!invoiceId) return { 
    results: [], 
    count: 0, 
    total_pages: 1,
    current_page: 1,
    next: null, 
    previous: null 
  };

  try {
    const r = await api.get("/invoice-history/", {
      params: { 
        invoice: invoiceId,
        page: params.page || 1,
        page_size: params.page_size || params.pageSize || 10,
        ...params 
      },
    });

    const normalized = normalizePaginatedResponse(r);

    const filtered = normalized.results.filter((h) => {
      const iid = extractId(h.invoice);
      if (iid && String(iid) === String(invoiceId)) return true;

      const payload = h.payload || h.detail || {};
      const payloadIid =
        payload.invoice_id ??
        payload.invoice ??
        payload.invoiceId ??
        payload.number;

      return payloadIid && String(payloadIid) === String(invoiceId);
    });

    return { ...normalized, results: filtered };
  } catch (e) {
    console.warn("listInvoiceHistory error", e);
    return { 
      results: [], 
      count: 0, 
      total_pages: 1,
      current_page: 1,
      next: null, 
      previous: null 
    };
  }
}

export async function addInvoiceHistory(invoiceId, actionType, payload = {}) {
  if (!invoiceId) throw new Error("invoiceId required");
  if (!actionType) throw new Error("actionType required");

  const body = {
    invoice: invoiceId,
    action_type: actionType,
    payload: payload || {},
  };

  const r = await api.post("/invoice-history/", body);
  return r.data;
}

export async function deleteInvoiceHistory(id) {
  if (!id) return null;
  return api.delete(`/invoice-history/${id}/`);
}