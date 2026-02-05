// src/services/invoices.js
import api from "../lib/api";

/**
 * Fetch all invoices with optional filters + pagination
 */
export async function getAllInvoices(params = {}) {
  const r = await api.get("/invoices/", {
    params: {
      page: params.page || 1,
      page_size: params.page_size || params.pageSize || 10,
      search: params.search || params.q || "",
      customer: params.customer || "",
      status: params.status || "",
      ordering: params.ordering || "-date_created",
      ...params,
    },
  });

  const data = r.data;

  // DRF paginated response
  if (data && (data.results !== undefined || data.count !== undefined)) {
    return {
      results: data.results || [],
      count: data.count || 0,
      total_pages: data.total_pages || 1,
      current_page: data.current_page || 1,
      next: data.next || null,
      previous: data.previous || null,
    };
  }

  // Fallback non-paginated
  const results = Array.isArray(data) ? data : [data];
  return {
    results,
    count: results.length,
    total_pages: 1,
    current_page: 1,
    next: null,
    previous: null,
  };
}

/**
 * Get single invoice by id
 */
export async function getInvoice(id) {
  if (!id) return null;
  const r = await api.get(`/invoices/${id}/`);
  return r.data;
}

/**
 * CREATE INVOICE
 * Matches backend InvoiceSerializer fields:
 *  - customer_id
 *  - invoice_number
 *  - date_created
 *  - due_date
 *  - total_amount
 *  - notes
 *  - terms
 *  - items[{ id?, description, quantity, price }]
 */
export async function createInvoice(payload) {
  const body = { ...payload };

  // ---------------- CUSTOMER ----------------
  // Backend expects `customer` (FK), not `customer_id`
  if (!body.customer && (body.customer_id || body.customerId)) {
    body.customer = Number(body.customer_id ?? body.customerId);
  }
  delete body.customer_id;
  delete body.customerId;

  // items with GST percentages
  if (!Array.isArray(body.items)) body.items = [];

  body.items = body.items.map((it) => ({
    id: Number.isInteger(it.id) ? it.id : undefined,
    name: it.name ?? "",
    description: it.description ?? it.desc ?? "",
    quantity: Number(it.quantity ?? it.qty ?? 0) || 0,
    price: Number(it.price ?? 0) || 0,
    hsn: it.hsn || "",
    // CRITICAL: ADD GST PERCENTAGE FIELDS
    gst_pct: Number(it.gst_pct ?? it.gstPct ?? 0) || 0,
    cgst_pct: Number(it.cgst_pct ?? it.cgstPct ?? 0) || 0,
    sgst_pct: Number(it.sgst_pct ?? it.sgstPct ?? 0) || 0,
    igst_pct: Number(it.igst_pct ?? it.igstPct ?? 0) || 0,
    utgst_pct: Number(it.utgst_pct ?? it.utgstPct ?? 0) || 0,
  }));

  // notes & terms
  body.notes = body.notes || "";
  body.terms = body.terms || "";

  // make sure due_date exists
  if (!body.due_date) {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    body.due_date = d.toISOString().slice(0, 10);
  }

  // Log the payload for debugging
  console.log("Creating invoice with payload:", {
    ...body,
    items: body.items.map(it => ({
      ...it,
      price: Number(it.price),
      gst_pct: it.gst_pct,
      cgst_pct: it.cgst_pct,
      sgst_pct: it.sgst_pct
    }))
  });

  const r = await api.post("/invoices/", body);
  return r.data;
}

/**
 * FULL UPDATE (PUT)
 */
export async function updateInvoice(id, payload) {
  const body = { ...payload };

  // items mapping same as create with GST percentages
  if (!Array.isArray(body.items)) body.items = [];
  body.items = body.items.map((it) => ({
    id: Number.isInteger(it.id) ? it.id : undefined,
    name: it.name ?? "",
    description: it.description ?? it.desc ?? "",
    quantity: Number(it.quantity ?? it.qty ?? 0) || 0,
    price: Number(it.price ?? 0) || 0,
    hsn: it.hsn || "",
    // CRITICAL: ADD GST PERCENTAGE FIELDS
    gst_pct: Number(it.gst_pct ?? it.gstPct ?? 0) || 0,
    cgst_pct: Number(it.cgst_pct ?? it.cgstPct ?? 0) || 0,
    sgst_pct: Number(it.sgst_pct ?? it.sgstPct ?? 0) || 0,
    igst_pct: Number(it.igst_pct ?? it.igstPct ?? 0) || 0,
    utgst_pct: Number(it.utgst_pct ?? it.utgstPct ?? 0) || 0,
  }));

  // notes & terms
  body.notes = body.notes || "";
  body.terms = body.terms || "";

  // Log the payload for debugging
  console.log("Updating invoice with payload:", {
    ...body,
    items: body.items.map(it => ({
      ...it,
      price: Number(it.price),
      gst_pct: it.gst_pct,
      cgst_pct: it.cgst_pct,
      sgst_pct: it.sgst_pct
    }))
  });

  const r = await api.put(`/invoices/${id}/`, body);
  return r.data;
}

/**
 * PARTIAL UPDATE (PATCH)
 */
export async function patchInvoice(id, payload) {
  const body = { ...payload };

  if (body.items) {
    if (!Array.isArray(body.items)) body.items = [];
    body.items = body.items.map((it) => ({
      id: Number.isInteger(it.id) ? it.id : undefined,
      name: it.name ?? "",
      description: it.description ?? it.desc ?? "",
      quantity: Number(it.quantity ?? it.qty ?? 0) || 0,
      price: Number(it.price ?? 0) || 0,
      hsn: it.hsn || "",
      // CRITICAL: ADD GST PERCENTAGE FIELDS HERE TOO
      gst_pct: Number(it.gst_pct ?? it.gstPct ?? 0) || 0,
      cgst_pct: Number(it.cgst_pct ?? it.cgstPct ?? 0) || 0,
      sgst_pct: Number(it.sgst_pct ?? it.sgstPct ?? 0) || 0,
      igst_pct: Number(it.igst_pct ?? it.igstPct ?? 0) || 0,
      utgst_pct: Number(it.utgst_pct ?? it.utgstPct ?? 0) || 0,
    }));
  }

  body.notes = body.notes ?? "";
  body.terms = body.terms ?? "";

  const r = await api.patch(`/invoices/${id}/`, body);
  return r.data;
}

/**
 * DELETE INVOICE
 */
export async function deleteInvoice(id) {
  if (!id) return null;
  const r = await api.delete(`/invoices/${id}/`);
  return r.data;
}

/**
 * GET invoice number settings
 */
export async function getInvoiceNumberSettings() {
  const r = await api.get("/invoice-number-settings/");
  return r.data;
}

/**
 * UPDATE invoice number settings
 */
export async function updateInvoiceNumberSettings(data) {
  const r = await api.put("/invoice-number-settings/", {
    auto_generate: data.autoGenerate ?? data.auto_generate,
    manual_mode: data.manualMode ?? data.manual_mode,
    prefix: data.prefix ?? "INV-",
    next_number: Number(data.nextNumber ?? data.next_number ?? 1),
  });
  return r.data;
}