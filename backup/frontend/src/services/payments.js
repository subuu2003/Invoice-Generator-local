// src/services/payments.js
import api from "../lib/api";
import api from "../api/apiClient";


const BASE = "/api/payments/";


export async function createPayment(data) {
  const res = await api.post("/payments/", data);
  return res.data;
}

/**
 * Normalize response to array
 */
function normalize(resp) {
  if (!resp) return [];
  const d = resp.data ?? resp;
  if (Array.isArray(d)) return d;
  if (d && Array.isArray(d.results)) return d.results;
  return [];
}

/**
 * List payments for an invoice (GET /api/payments/?invoice=ID)
 */
export async function listInvoicePayments(invoiceId, params = {}) {
  const resp = await api.get(BASE, { params: { ...params, invoice: invoiceId } });
  return normalize(resp);
}
