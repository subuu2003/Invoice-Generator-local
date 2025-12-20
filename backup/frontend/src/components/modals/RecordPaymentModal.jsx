// src/components/modals/RecordPaymentModal.jsx
import React, { useState } from "react";
import { createPayment } from "../../services/payments";

export default function RecordPaymentModal({ invoice, onClose, onSuccess }) {
  const [amount, setAmount] = useState(invoice?.outstanding_amount || 0);
  const [method, setMethod] = useState("UPI");
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    if (!amount || Number(amount) <= 0) {
      alert("Enter a valid payment amount.");
      return;
    }

    setLoading(true);
    try {
      await createPayment({
        invoice: invoice.id,
        amount: Number(amount),
        method,
        reference,
      });

      onSuccess(); // Refresh parent state
      onClose();
    } catch (err) {
      alert("Payment failed. Check console.");
      console.error(err);
    }
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 className="mb-2 text-lg font-semibold text-slate-900">
          Record Payment
        </h2>
        <p className="text-sm text-slate-500">
          Invoice: <strong>{invoice.invoice_number}</strong>
        </p>

        <div className="mt-4 space-y-3">
          <div>
            <label className="text-sm text-slate-600">Amount *</label>
            <input
              type="number"
              min="1"
              step="0.01"
              className="input w-full"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <div className="text-xs text-slate-400">
              Outstanding: ₹{invoice.outstanding_amount}
            </div>
          </div>

          <div>
            <label className="text-sm text-slate-600">Payment Method</label>
            <select
              className="input w-full"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            >
              <option>UPI</option>
              <option>Cash</option>
              <option>Bank Transfer</option>
              <option>Debit / Credit Card</option>
              <option>Cheque</option>
              <option>Other</option>
            </select>
          </div>

          <div>
            <label className="text-sm text-slate-600">Reference (Optional)</label>
            <input
              type="text"
              className="input w-full"
              placeholder="UPI ID, cheque no, bank txn ID..."
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button className="btn" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? "Saving..." : "Save Payment"}
          </button>
        </div>
      </div>
    </div>
  );
}
