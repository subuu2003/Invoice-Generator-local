// src/services/payments.js
import api from "../lib/api";

/**
 * Payments service
 *
 * createPayment(payload, opts)
 * - payload can be:
 *    - plain object { invoice, amount, ... } (may include attachment: File)
 *    - FormData instance (when caller already built FormData)
 * - opts: { isFormData: boolean }  (optional) - forces FormData mode
 */
export async function createPayment(payload, opts = {}) {
  if (!payload) throw new Error("payload required to create payment");

  // If caller passed a FormData instance (or set flag), send as multipart
  const isFormDataInstance = typeof FormData !== "undefined" && payload instanceof FormData;
  const forceForm = !!opts.isFormData;

  if (isFormDataInstance || forceForm) {
    const fd = isFormDataInstance ? payload : (function () {
      const _fd = new FormData();
      Object.keys(payload).forEach((k) => {
        const v = payload[k];
        // skip undefined
        if (typeof v === "undefined" || v === null) return;
        // If value is boolean, convert to string (Django expects text form values)
        if (typeof v === "boolean") _fd.append(k, v ? "true" : "false");
        else _fd.append(k, v);
      });
      return _fd;
    })();

    const r = await api.post("/payments/", fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return r.data;
  }

  // Otherwise assume plain JSON payload
  if (!payload.invoice) {
    throw new Error("invoice id required to create payment");
  }

  const body = {
    invoice: payload.invoice,
    amount: payload.amount,
    bank_charges: typeof payload.bank_charges !== "undefined" ? payload.bank_charges : 0,
    tax_deducted: !!payload.tax_deducted,
    payment_date: payload.payment_date || null,
    method: payload.method || "bank",
    reference: payload.reference || "",
    notes: payload.notes || "",
  };

  const r = await api.post("/payments/", body);
  return r.data;
}

/* Helper to list payments for invoice */
function normalize(resp) {
  if (!resp) return [];
  const d = resp.data ?? resp;
  if (Array.isArray(d)) return d;
  if (d && Array.isArray(d.results)) return d.results;
  return [];
}

export async function listInvoicePayments(invoiceId, params = {}) {
  if (!invoiceId) return [];
  const resp = await api.get("/payments/", {
    params: { invoice: invoiceId, ...params },
  });
  return normalize(resp);
}
