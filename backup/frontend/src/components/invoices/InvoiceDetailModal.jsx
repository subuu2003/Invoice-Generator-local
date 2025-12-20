// src/components/invoices/InvoiceDetailModal.jsx
import React from "react";
import { fmt } from "../../lib/helpers";

export default function InvoiceDetailModal({ invoice, onClose }) {
  if (!invoice) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl animate-fadeIn">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Invoice Details</h2>
          <button className="text-slate-500 hover:text-black text-lg" onClick={onClose}>✕</button>
        </div>

        {/* Invoice Summary Card */}
        <div className="rounded-xl border p-4 bg-slate-50 shadow-sm mb-4">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div><strong>Invoice Number:</strong> {invoice.invoice_number}</div>
            <div><strong>Date:</strong> {new Date(invoice.date_created).toLocaleDateString()}</div>
            <div><strong>Due Date:</strong> {new Date(invoice.due_date).toLocaleDateString()}</div>
            <div><strong>Status:</strong> 
              <span className={`ml-2 px-2 py-1 rounded-full text-xs ${
                invoice.status === "paid" ? "bg-emerald-100 text-emerald-700" :
                invoice.status === "partial" ? "bg-amber-100 text-amber-700" :
                "bg-red-100 text-red-700"
              }`}>
                {invoice.status.toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        {/* Items Table */}
        <h3 className="text-sm font-semibold text-slate-700 mb-2">Items</h3>
        <div className="rounded-xl border overflow-hidden mb-4">
          <table className="w-full text-sm">
            <thead className="bg-slate-100">
              <tr>
                <th className="p-2 text-left">Description</th>
                <th className="p-2 text-center">Qty</th>
                <th className="p-2 text-right">Price</th>
                <th className="p-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items?.map((it, idx) => (
                <tr key={idx} className="border-t">
                  <td className="p-2">{it.description}</td>
                  <td className="p-2 text-center">{it.quantity}</td>
                  <td className="p-2 text-right">{fmt(it.price, "INR")}</td>
                  <td className="p-2 text-right">{fmt(it.price * it.quantity, "INR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="text-right space-y-1 text-sm">
          <div><strong>Total Amount:</strong> {fmt(invoice.total_amount, "INR")}</div>
          <div><strong>Paid:</strong> {fmt(invoice.paid_amount || 0, "INR")}</div>
          <div><strong>Outstanding:</strong> {fmt(invoice.outstanding_amount || 0, "INR")}</div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex justify-end">
          <button className="btn btn-primary" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
