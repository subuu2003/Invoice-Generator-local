// src/services/attachments.js
import api from "../lib/api";

function safeListResponse(r) {
  if (!r || !r.data) return [];
  return Array.isArray(r.data) ? r.data : r.data.results || [];
}

export async function listAttachments({ invoiceId = null, customerId = null }) {
  const params = {};
  if (invoiceId) params.invoice = invoiceId;
  if (customerId) params.customer = customerId;

  const r = await api.get("/attachments/", { params });
  return safeListResponse(r);
}
