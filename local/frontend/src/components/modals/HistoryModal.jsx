// src/components/modals/HistoryModal.jsx
import React, { useEffect, useMemo, useState } from "react";
import { getCustomerInvoices } from "../../services/customers";
import { deleteInvoice as deleteInvoiceApi } from "../../services/invoices";

import {
  listCustomerHistory,
  deleteCustomerHistory,
  listInvoiceHistory
} from "../../services/history";

import { listAttachments } from "../../services/attachments";

/* ---------- Utilities ---------- */

function safeArray(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  if (v.results && Array.isArray(v.results)) return v.results;
  return [];
}

function normalizeNumber(v) {
  if (v == null || v === "") return NaN;
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
}

function formatMoney(v, currency = "INR") {
  const n = normalizeNumber(v);
  if (!Number.isFinite(n)) return "—";
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${n.toFixed(2)} ${currency}`;
  }
}

/* Humanize history entries for display */
function humanizeHistoryEntry(entry) {
  if (!entry) return "";
  const t = (entry.action_type || entry.event || "").toString();
  const payload = entry.payload || entry.detail || {};
  const invNum = payload.invoice_number || payload.number || payload.invoice || "";
  const amount = payload.total_amount ?? payload.total ?? payload.amount;
  const who = entry.user || payload.user || "";

  switch (t) {
    case "created":
      if (invNum) return `${who ? `${who} — ` : ""}Created invoice ${invNum}.`;
      if (payload.personName) return `${who ? `${who} — ` : ""}Customer created: ${payload.personName}.`;
      return `${who ? `${who} — ` : ""}Created.`;
    case "deleted":
      return `${who ? `${who} — ` : ""}Deleted ${payload.personName || invNum || "item"}.`;
    case "payment_received":
      if (amount) return `${who ? `${who} — ` : ""}Payment received: ${amount}.`;
      return `${who ? `${who} — ` : ""}Payment received.`;
    case "invoice_sent":
      return `${who ? `${who} — ` : ""}Invoice sent${payload.to ? ` to ${payload.to}` : ""}.`;
    case "note_added":
      return `${who ? `${who} — ` : ""}Note added.`;
    case "saved_invoice":
    case "invoice_saved":
    case "invoice_created":
      if (invNum && amount) return `${who ? `${who} — ` : ""}Created invoice ${invNum} • Total ${formatMoney(amount)}.`;
      if (invNum) return `${who ? `${who} — ` : ""}Created invoice ${invNum}.`;
      return `${who ? `${who} — ` : ""}Created invoice.`;
    case "updated":
      if (invNum) return `${who ? `${who} — ` : ""}Invoice ${invNum} updated.`;
      return `${who ? `${who} — ` : ""}Updated.`;
    default:
      if (invNum || amount) {
        const parts = [];
        if (invNum) parts.push(`Invoice ${invNum}`);
        if (amount) parts.push(`Total ${formatMoney(amount)}`);
        return `${who ? `${who} — ` : ""}${parts.join(" • ")}.`;
      }
      if (entry.action_type) return `${who ? `${who} — ` : ""}${entry.action_type.replace(/_/g, " ")}.`;
      return `${who ? `${who} — ` : ""}Activity.`;
  }
}

/* Render bill details from payload if present */
function BillDetailsFromPayload(payload) {
  if (!payload) return null;
  const invoiceNumber = payload.invoice_number || payload.number || payload.invoice;
  const subtotal = payload.subtotal ?? payload.sub_total ?? payload.base_amount;
  const discount = payload.discount ?? payload.discount_amount ?? payload.discountPct;
  const cgst = payload.cgst ?? payload.cgst_amount;
  const sgst = payload.sgst ?? payload.sgst_amount;
  const igst = payload.igst ?? payload.igst_amount;
  const utgst = payload.utgst ?? payload.utgst_amount;
  const gst = payload.gst ?? payload.gst_amount;
  const shipping = payload.shipping ?? payload.shipment ?? payload.shipping_amount;
  const total = payload.total_amount ?? payload.total ?? payload.amount;

  const nothing = [subtotal, discount, cgst, sgst, igst, utgst, gst, shipping, total].every(v => v === undefined || v === null || v === "");
  if (nothing) return null;

  return (
    <div className="mt-2 text-xs text-slate-700 bg-slate-50 rounded-md p-2 border">
      {invoiceNumber && <div><b>Invoice:</b> {invoiceNumber}</div>}
      {subtotal !== undefined && <div><b>Subtotal:</b> {formatMoney(subtotal)}</div>}
      {discount !== undefined && <div><b>Discount:</b> {formatMoney(discount)}</div>}
      {cgst !== undefined && <div><b>CGST:</b> {formatMoney(cgst)}</div>}
      {sgst !== undefined && <div><b>SGST:</b> {formatMoney(sgst)}</div>}
      {igst !== undefined && <div><b>IGST:</b> {formatMoney(igst)}</div>}
      {utgst !== undefined && <div><b>UTGST:</b> {formatMoney(utgst)}</div>}
      {gst !== undefined && <div><b>GST:</b> {formatMoney(gst)}</div>}
      {shipping !== undefined && <div><b>Shipping:</b> {formatMoney(shipping)}</div>}
      {total !== undefined && <div className="mt-1"><b>Total:</b> {formatMoney(total)}</div>}
    </div>
  );
}

/* Build CSV for an invoice */
function invoiceToCSV(invoice, items = []) {
  const rows = [];
  const meta = {
    invoice_id: invoice.id,
    invoice_number: invoice.invoice_number || invoice.number || "",
    date_created: invoice.date_created || invoice.date || "",
    due_date: invoice.due_date || invoice.due || "",
    total_amount: invoice.total_amount ?? invoice.total ?? "",
    paid: invoice.paid ?? "",
    customer_id: invoice.customer ?? "",
  };
  for (const k of Object.keys(meta)) {
    rows.push([k, String(meta[k] ?? "")]);
  }
  rows.push([]);
  const itemFields = ["description", "quantity", "price"];
  rows.push(itemFields);
  for (const it of items) {
    rows.push([it.description ?? (it.name ?? ""), String(it.quantity ?? it.qty ?? ""), String(it.price ?? it.unit_price ?? "")]);
  }
  const esc = (v) => {
    if (v == null) return "";
    const s = String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  return rows.map(r => r.map(esc).join(",")).join("\n");
}

/* ---------- Component ---------- */

export default function HistoryModal({ customer, onClose }) {
  const [loading, setLoading] = useState(false);
  const [custHistory, setCustHistory] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [invoiceDetails, setInvoiceDetails] = useState({}); // invoiceId -> { history: [], attachments: [], items: [] }
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;

    async function loadAll() {
      if (!customer || !customer.id) return;
      setLoading(true);
      setError(null);
      try {
        // ----- customer history (ask server for the specific customer; fallback to global and filter) -----
        let ch = [];
        try {
          ch = await listCustomerHistory(customer.id);
        } catch (e) {
          console.warn("listCustomerHistory failed; attempting global fetch", e);
          try {
            ch = await listCustomerHistory(null);
          } catch {
            ch = [];
          }
        }
        const chArr = safeArray(ch || []);

        // filter entries to the selected customer by checking h.customer or payload fields
        const filteredByCustomer = chArr.filter(h => {
          const cid = h.customer && (typeof h.customer === "object" ? (h.customer.id ?? h.customer.pk) : h.customer);
          const payloadCid = h.payload && (h.payload.customer || h.payload.customer_id || h.payload.customerId);
          const ids = [cid, payloadCid].filter(Boolean).map(x => String(x));
          return ids.includes(String(customer.id));
        });

        const filtered = filteredByCustomer.filter(h => (h.action_type !== "payment_received" && h.action_type !== "updated"));
        if (!mounted) return;
        setCustHistory(filtered);

        // ----- invoices for this customer -----
        let inv = [];
        try {
          inv = await getCustomerInvoices(customer.id);
        } catch (e) {
          console.warn("getCustomerInvoices failed", e);
          inv = [];
        }
        const invArr = safeArray(inv);
        if (!mounted) return;
        setInvoices(invArr);

        // ----- prefetch invoice histories & attachments for these invoices -----
        const details = {};
        await Promise.all(invArr.map(async (iv) => {
          try {
            // invoice history (ask server filter by invoice; fallback to global and filter)
            let ih = [];
            try {
              ih = await listInvoiceHistory(iv.id);
            } catch (e) {
              try { ih = await listInvoiceHistory(null); } catch { ih = []; }
            }
            const ihArr = safeArray(ih || []);
            const ihFilteredByInvoice = ihArr.filter(h => {
              const pid = h.invoice && (typeof h.invoice === 'object' ? (h.invoice.id ?? h.invoice.pk) : h.invoice);
              const payloadPid = h.payload && (h.payload.invoice_id || h.payload.invoice || h.payload.invoiceNumber);
              const ids = [pid, payloadPid].filter(Boolean).map(x => String(x));
              return ids.includes(String(iv.id));
            }).filter(h => (h.action_type !== "payment_received" && h.action_type !== "updated"));

            const att = await listAttachments({ invoice: iv.id, customer: customer.id }).catch(()=>[]);
            details[iv.id] = {
              history: ihFilteredByInvoice,
              attachments: safeArray(att),
              items: iv.items ? safeArray(iv.items) : [],
            };
          } catch (e) {
            details[iv.id] = { history: [], attachments: [], items: [] };
          }
        }));
        if (!mounted) return;
        setInvoiceDetails(details);

        // default select first invoice
        if (!selectedInvoiceId && invArr.length > 0) setSelectedInvoiceId(invArr[0].id);

      } catch (e) {
        console.error("HistoryModal load error", e);
        if (mounted) setError(e?.message || String(e));
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadAll();
    return () => { mounted = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer]);

  // selected invoice object
  const selectedInvoice = useMemo(() => {
    return invoices.find(i => i.id === selectedInvoiceId) || null;
  }, [invoices, selectedInvoiceId]);

  function downloadInvoiceCSV(invoice) {
    const details = invoiceDetails[invoice.id] || { items: [] };
    const csv = invoiceToCSV(invoice, details.items || []);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invoice-${invoice.invoice_number || invoice.number || invoice.id}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteInvoice(invoiceId) {
    if (!invoiceId) return;
    if (!window.confirm("Delete this invoice? This will remove it from server and customer history.")) return;
    try {
      setLoading(true);
      await deleteInvoiceApi(invoiceId);
      // Remove from invoices list
      setInvoices(prev => prev.filter(inv => inv.id !== invoiceId));
      // Remove details cache
      setInvoiceDetails(prev => {
        const copy = { ...prev };
        delete copy[invoiceId];
        return copy;
      });
      // Remove any customer-history entries that reference this invoice (by payload.invoice_id or payload.invoice)
      setCustHistory(prev => prev.filter(h => {
        const pid = h.payload && (h.payload.invoice_id || h.payload.invoice || h.payload.invoice_number);
        if (!pid) return true;
        // compare numeric ids or invoice_number
        return !(String(pid) === String(invoiceId) || Number(pid) === Number(invoiceId));
      }));
      // if deleted invoice was selected, clear selection
      if (selectedInvoiceId === invoiceId) setSelectedInvoiceId(null);
    } catch (e) {
      console.error("Delete invoice failed", e);
      alert("Failed to delete invoice. See console for details.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 grid place-items-center p-4 z-50">
      <div className="w-full max-w-5xl bg-white rounded-2xl shadow-xl p-4 overflow-auto max-h-[90vh]">
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-lg font-semibold ml-3">Customer — {customer?.personName || customer?.name || "—"}</h3>
          <div className="flex gap-2">
            <button className="btn" onClick={onClose}>Close</button>
          </div>
        </div>

        {loading && <div className="text-sm text-slate-500 mt-2">Loading...</div>}
        {error && <div className="text-sm text-red-600 mt-2">{String(error)}</div>}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Left column: Customer summary + history */}
          <div className="col-span-1 bg-white rounded-lg border p-4">
            <div className="mb-3">
              <div className="text-sm text-slate-500">Summary</div>
              <div className="font-medium mt-1">{customer?.personName || customer?.name || "—"}</div>
              <div className="text-xs text-slate-600 mt-1">
                <div><b>Company:</b> {customer?.companyName || customer?.company || "—"}</div>
                <div><b>Email:</b> {customer?.email || "—"}</div>
                <div><b>Phone:</b> {customer?.phone || "—"}</div>
                <div><b>GSTIN:</b> {customer?.gstin || "—"}</div>
                <div className="break-words"><b>Address:</b> {customer?.address || "—"}</div>
              </div>
            </div>

            <div>
              <div className="text-sm font-medium mb-2">Customer history</div>
              {custHistory.length === 0 ? (
                <div className="text-sm text-slate-500">No history found.</div>
              ) : (
                <div className="space-y-2 max-h-[55vh] overflow-auto pr-2">
                  {custHistory.map(h => (
                    <div key={h.id ?? `${h.action_type}_${h.created_at}_${Math.random()}`} className="rounded-md border p-3 bg-slate-50">
                      <div className="text-xs text-slate-500">
                        {h.user ? h.user : ""}
                        {h.created_at ? ` — ${new Date(h.created_at).toLocaleString()}` : ""}
                      </div>
                      <div className="mt-1 text-sm">{humanizeHistoryEntry(h)}</div>
                      {BillDetailsFromPayload(h.payload || h.detail || {})}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right column: Invoices list and selected details */}
          <div className="col-span-1 md:col-span-2 bg-white rounded-lg border p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-sm font-medium">Invoices ({invoices.length})</div>
              <div className="text-xs text-slate-500">Click an invoice to view details / export</div>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              {invoices.length === 0 ? (
                <div className="text-sm text-slate-500">No invoices for this customer.</div>
              ) : (
                invoices.map(inv => {
                  const d = invoiceDetails[inv.id] || { history: [], attachments: [], items: inv.items ? inv.items : [] };
                  const isSelected = selectedInvoiceId === inv.id;
                  return (
                    <div key={inv.id ?? `${inv.invoice_number}_${Math.random()}`} className={`rounded-xl border p-3 ${isSelected ? "bg-blue-50" : "bg-white"}`}>
                      <div className="flex items-start justify-between">
                        <div style={{flex:1}}>
                          <div className="font-medium text-sm">{inv.invoice_number || inv.number || `#${inv.id}`}</div>
                          <div className="text-xs text-slate-500">{inv.date_created || inv.date || ""} • Due: {inv.due_date || inv.due || "—"}</div>
                          <div className="mt-2 text-sm">
                            <div><b>Total:</b> {formatMoney(inv.total_amount ?? inv.total ?? inv.amount)}</div>
                            <div><b>Paid:</b> {String(inv.paid ?? false)}</div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          <button
                            className="btn btn-ghost text-xs"
                            onClick={() => setSelectedInvoiceId(inv.id)}
                          >
                            View
                          </button>
                          <button
                            className="btn btn-primary text-xs"
                            onClick={() => downloadInvoiceCSV(inv)}
                          >
                            Export CSV
                          </button>
                          <button
                            className="btn btn-danger text-xs"
                            onClick={() => handleDeleteInvoice(inv.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 text-xs text-slate-600">
                        <div>History: {d.history.length}</div>
                        <div>Attachments: {d.attachments.length}</div>
                        <div>Items: {(d.items && d.items.length) || (inv.items ? inv.items.length : 0)}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Selected invoice details */}
            {selectedInvoice && (
              <div className="mt-4 border rounded-lg p-4 bg-white">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-sm font-medium">Invoice {selectedInvoice.invoice_number || selectedInvoice.number}</div>
                    <div className="text-xs text-slate-500">{selectedInvoice.date_created || selectedInvoice.date || ""} • Due: {selectedInvoice.due_date || selectedInvoice.due || ""}</div>
                  </div>
                  <div className="text-sm">
                    <div><b>Total:</b> {formatMoney(selectedInvoice.total_amount ?? selectedInvoice.total ?? selectedInvoice.amount)}</div>
                    <div><b>Paid:</b> {String(selectedInvoice.paid ?? false)}</div>
                  </div>
                </div>

                {/* items table-like */}
                <div className="mb-3">
                  <div className="text-sm font-medium mb-2">Items</div>
                  <div className="w-full overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-slate-500">
                          <th className="pb-1">Description</th>
                          <th className="pb-1">Quantity</th>
                          <th className="pb-1">Price</th>
                          <th className="pb-1">Line total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(invoiceDetails[selectedInvoice.id]?.items || selectedInvoice.items || []).map((it, idx) => (
                          <tr key={idx} className="border-t">
                            <td className="py-2">{it.description || it.name || "—"}</td>
                            <td className="py-2">{it.quantity ?? it.qty ?? 0}</td>
                            <td className="py-2">{formatMoney(it.price ?? it.unit_price ?? 0)}</td>
                            <td className="py-2">
                              {(() => {
                                const q = Number(it.quantity ?? it.qty ?? 0);
                                const p = Number(it.price ?? it.unit_price ?? 0);
                                const tot = (q * p).toFixed(2);
                                return formatMoney(tot);
                              })()}
                            </td>
                          </tr>
                        ))}
                        {((invoiceDetails[selectedInvoice.id]?.items || selectedInvoice.items || []).length === 0) && (
                          <tr>
                            <td colSpan="4" className="py-3 text-slate-500">No items recorded.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* invoice history (human readable) */}
                <div className="mb-3">
                  <div className="text-sm font-medium mb-2">Invoice history</div>
                  <div className="space-y-2 max-h-[30vh] overflow-auto pr-2">
                    {(invoiceDetails[selectedInvoice.id]?.history || []).length === 0 ? (
                      <div className="text-sm text-slate-500">No invoice history.</div>
                    ) : (
                      invoiceDetails[selectedInvoice.id].history.map(h => (
                        <div key={h.id ?? `${h.action_type}_${h.created_at}_${Math.random()}`} className="rounded-md border p-2 bg-slate-50">
                          <div className="text-xs text-slate-500">{h.user ?? ""} {h.created_at ? `— ${new Date(h.created_at).toLocaleString()}` : ""}</div>
                          <div className="mt-1 text-sm">{humanizeHistoryEntry(h)}</div>
                          {BillDetailsFromPayload(h.payload || h.detail || {})}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* attachments */}
                <div>
                  <div className="text-sm font-medium mb-2">Attachments</div>
                  {(invoiceDetails[selectedInvoice.id]?.attachments || []).length === 0 ? (
                    <div className="text-sm text-slate-500">No attachments.</div>
                  ) : (
                    <div className="space-y-2">
                      {invoiceDetails[selectedInvoice.id].attachments.map(a => (
                        <div key={a.id ?? a.filename} className="rounded p-2 bg-slate-50 text-sm">
                          <div>{a.filename || a.file || "attachment"}</div>
                          <div className="text-xs text-slate-500">{a.mime_type || ""} {a.size ? `• ${a.size} bytes` : ""}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex justify-end gap-2">
                  <button className="btn" onClick={() => setSelectedInvoiceId(null)}>Close details</button>
                  <button className="btn btn-primary" onClick={() => downloadInvoiceCSV(selectedInvoice)}>Export CSV</button>
                  <button className="btn btn-danger" onClick={() => handleDeleteInvoice(selectedInvoice.id)}>Delete Invoice</button>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
