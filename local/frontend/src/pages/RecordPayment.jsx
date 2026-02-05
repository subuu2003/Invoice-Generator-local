// src/pages/RecordPayment.jsx
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiDollarSign, FiCalendar, FiCreditCard, FiFileText, FiUpload, FiX, FiSave, FiCheckCircle } from "react-icons/fi";

import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";

import { getCurrentUser, logoutLocal, getUserProfile } from "../lib/auth";
import { getInvoice } from "../services/invoices";
import api from "../lib/api";
import { fmt } from "../lib/helpers";

export default function RecordPaymentPage() {
  const { invoiceId } = useParams();
  const nav = useNavigate();
  const current = getCurrentUser();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("auth:profile") || "null");
    } catch {
      return null;
    }
  });

  const [invoice, setInvoice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    amount: "",
    payment_date: new Date().toISOString().split('T')[0], // Default to today
    method: "bank",
    reference: "",
    notes: "",
    attachment: null,
  });

  // redirect if not logged in
  useEffect(() => {
    if (!current) nav("/signin");
  }, [current, nav]);

  // load profile
  useEffect(() => {
    (async () => {
      try {
        const p = await getUserProfile();
        if (p) setProfile(p);
      } catch (e) {
        // ignore
      }
    })();
  }, []);

  // load invoice
  async function loadInvoice(id) {
    try {
      setLoading(true);
      const inv = await getInvoice(id);
      setInvoice(inv);

      // prefill amount with outstanding
      const outstanding = Number(
        inv?.outstanding_amount ?? inv?.outstanding ?? inv?.total_amount ?? 0
      );
      setForm((prev) => ({
        ...prev,
        amount: outstanding > 0 ? String(outstanding) : "",
      }));
    } catch (e) {
      console.error("Failed to load invoice:", e);
      setError("Unable to load invoice.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!invoiceId) return;
      if (!mounted) return;
      await loadInvoice(invoiceId);
    })();
    return () => {
      mounted = false;
    };
  }, [invoiceId]);

  function onChange(e) {
    const { name, value, type, files } = e.target;
    if (type === "file") {
      setForm((prev) => ({ ...prev, attachment: files[0] || null }));
    } else {
      setForm((prev) => ({ ...prev, [name]: value }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!invoice) return;

    const amountVal = Number(form.amount);
    if (!form.amount || isNaN(amountVal) || amountVal <= 0) {
      alert("Payment amount is required and must be greater than 0.");
      return;
    }

    if (amountVal > (invoice?.outstanding_amount ?? 0)) {
      if (!window.confirm("Payment amount exceeds outstanding balance. Continue anyway?")) {
        return;
      }
    }

    setSaving(true);
    setError("");

    try {
      const fd = new FormData();
      fd.append("invoice", invoice.id);
      fd.append("amount", amountVal);
      if (form.payment_date) fd.append("payment_date", form.payment_date);
      if (form.method) fd.append("method", form.method);
      if (form.reference) fd.append("reference", form.reference);
      if (form.notes) fd.append("notes", form.notes);
      if (form.attachment instanceof File) {
        fd.append("attachment", form.attachment);
      }

      await api.post("/payments/", fd);
      
      // Show success message for a moment
      setSuccess(true);
      
      // Wait 1 second then redirect to history page with invoice in split view
      setTimeout(() => {
        nav(`/history?view=split&invoice=${invoice.id}&payment_recorded=true`);
      }, 1000);
      
    } catch (e) {
      console.error("Payment error:", e);
      const msg =
        e?.response?.data?.message ||
        e?.response?.data?.error ||
        e?.message ||
        "Failed to record payment. Please try again.";
      setError(msg);
      setSaving(false);
    }
  }

  // Success view
  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <TopBar
          menuOpen={sidebarOpen}
          onHamburger={() => setSidebarOpen((s) => !s)}
          rightSlot={
            <AvatarMenu
              profile={profile}
              onEdit={() => nav("/profile")}
              onHistory={() => nav("/history")}
              onLogout={() => {
                logoutLocal();
                nav("/signin");
              }}
            />
          }
          showSearch={false}
        />
        <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />
        <main className="pt-20 md:pl-64 px-4 md:px-6 pb-12">
          <div className="max-w-4xl mx-auto">
            <div className="rounded-2xl border border-gray-200 bg-white p-8 md:p-12 shadow-lg text-center">
              <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-green-100 flex items-center justify-center">
                <FiCheckCircle className="w-8 h-8 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-800 mb-3">
                Payment Recorded Successfully!
              </h2>
              <p className="text-gray-600 mb-6">
                Payment of {fmt(Number(form.amount) || 0, invoice?.currency || "INR")} has been recorded for invoice #{invoice?.invoice_number || invoice?.number || invoice?.id}
              </p>
              <div className="animate-pulse text-sm text-gray-500 mb-8">
                Redirecting to invoice...
              </div>
              <button
                onClick={() => nav(`/history?view=split&invoice=${invoice.id}`)}
                className="px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl transition-all duration-200"
              >
                Go to Invoice Now
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <TopBar
          menuOpen={sidebarOpen}
          onHamburger={() => setSidebarOpen((s) => !s)}
          rightSlot={
            <AvatarMenu
              profile={profile}
              onEdit={() => nav("/profile")}
              onHistory={() => nav("/history")}
              onLogout={() => {
                logoutLocal();
                nav("/signin");
              }}
            />
          }
          showSearch={false}
        />
        <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />
        <main className="pt-20 md:pl-64 px-4 md:px-6 pb-12">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 rounded-full border-4 border-gray-200 border-t-blue-600 animate-spin"></div>
              <div className="text-gray-600">Loading invoice details...</div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  function customerName(inv) {
    if (!inv) return "—";
    if (inv.customer_name) return inv.customer_name;
    if (inv.customer) {
      if (typeof inv.customer === "object") {
        return inv.customer.personName || inv.customer.companyName || "—";
      }
      if (inv.to) return inv.to;
      return "—";
    }
    if (inv.to) return inv.to;
    return "—";
  }

  // compute amounts
  const totalAmt = Number(invoice?.total_amount ?? invoice?.total ?? 0);
  let paidAmt = 0;
  if (typeof invoice?.paid_amount !== "undefined" && invoice?.paid_amount !== null) {
    paidAmt = Number(invoice.paid_amount || 0);
  } else if (invoice?.paid === true) {
    paidAmt = totalAmt;
  } else {
    paidAmt = 0;
  }

  const outstandingAmt =
    typeof invoice?.outstanding_amount !== "undefined" && invoice?.outstanding_amount !== null
      ? Number(invoice.outstanding_amount || 0)
      : Math.max(0, totalAmt - paidAmt);

  const currency = invoice?.currency || "INR";

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <TopBar
        menuOpen={sidebarOpen}
        onHamburger={() => setSidebarOpen((s) => !s)}
        rightSlot={
          <AvatarMenu
            profile={profile}
            onEdit={() => nav("/profile")}
            onHistory={() => nav("/history")}
            onLogout={() => {
              logoutLocal();
              nav("/signin");
            }}
          />
        }
        showSearch={false}
      />

      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <main className="pt-20 md:pl-64 px-4 md:px-6 pb-12">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-800">
                Record Payment
              </h1>
              <p className="mt-1 text-sm text-gray-600">
                Add payment details for invoice #{invoice?.invoice_number || invoice?.number || invoice?.id}
                <button
                  onClick={() => nav(`/history?view=split&invoice=${invoice.id}`)}
                  className="ml-3 text-xs text-blue-600 hover:text-blue-700 hover:underline"
                >
                  (View Invoice in History)
                </button>
              </p>
            </div>
            <button
              onClick={() => nav(`/history?view=split&invoice=${invoiceId}`)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors duration-200 flex items-center gap-2"
            >
              <FiX className="w-4 h-4" /> Back to Invoice
            </button>
          </div>

          {/* Invoice Summary Card */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 md:p-6 shadow-lg mb-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                <FiFileText className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Invoice #{invoice?.invoice_number || invoice?.number || invoice?.id}
                </h2>
                <p className="text-sm text-gray-500 mt-1">Customer: {customerName(invoice)}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-3 rounded-xl bg-gray-50">
                <div className="text-xs text-gray-600 mb-1">Total Amount</div>
                <div className="text-lg font-bold text-gray-800">{fmt(totalAmt, currency)}</div>
              </div>
              <div className="p-3 rounded-xl bg-green-50">
                <div className="text-xs text-green-600 mb-1">Amount Paid</div>
                <div className="text-lg font-bold text-green-700">{fmt(paidAmt, currency)}</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50">
                <div className="text-xs text-amber-600 mb-1">Outstanding</div>
                <div className="text-lg font-bold text-amber-700">{fmt(outstandingAmt, currency)}</div>
              </div>
              <div className="p-3 rounded-xl bg-red-50">
                <div className="text-xs text-red-600 mb-1">This Payment</div>
                <div className="text-lg font-bold text-red-700">{fmt(Number(form.amount) || 0, currency)}</div>
              </div>
            </div>
          </div>

          {/* Payment Form */}
          <div className="rounded-2xl border border-gray-200 bg-white p-5 md:p-6 shadow-lg">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                <FiDollarSign className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Payment Details</h2>
                <p className="text-sm text-gray-500 mt-1">Enter the payment information</p>
              </div>
            </div>

            {error && (
              <div className="mb-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="grid md:grid-cols-2 gap-6">
                {/* Amount */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Payment Amount *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <span className="text-gray-500">{currency === "INR" ? "₹" : "$"}</span>
                    </div>
                    <input
                      name="amount"
                      type="number"
                      step="0.01"
                      min="0"
                      max={outstandingAmt}
                      className="w-full rounded-lg border border-gray-300 pl-8 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="0.00"
                      value={form.amount}
                      onChange={onChange}
                      required
                    />
                  </div>
                  <div className="mt-2 text-xs text-gray-500">
                    Outstanding: {fmt(outstandingAmt, currency)}
                  </div>
                </div>

                {/* Payment Date */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Payment Date *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <FiCalendar className="w-4 h-4 text-gray-400" />
                    </div>
                    <input
                      type="date"
                      name="payment_date"
                      className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      value={form.payment_date}
                      onChange={onChange}
                      required
                    />
                  </div>
                </div>

                {/* Payment Method */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Payment Method *
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <FiCreditCard className="w-4 h-4 text-gray-400" />
                    </div>
                    <select
                      name="method"
                      className="w-full rounded-lg border border-gray-300 pl-10 pr-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      value={form.method}
                      onChange={onChange}
                      required
                    >
                      <option value="bank">Bank Transfer</option>
                      <option value="cash">Cash</option>
                      <option value="cheque">Cheque</option>
                      <option value="upi">UPI</option>
                      <option value="card">Credit/Debit Card</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                {/* Reference */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Reference / Transaction ID
                  </label>
                  <input
                    name="reference"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g., TXN123456"
                    value={form.reference}
                    onChange={onChange}
                  />
                </div>

                {/* Notes */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Notes
                  </label>
                  <textarea
                    name="notes"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    rows={3}
                    placeholder="Additional payment notes..."
                    value={form.notes}
                    onChange={onChange}
                  />
                </div>

                {/* Attachment */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Payment Proof (Attachment)
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        name="attachment"
                        onChange={onChange}
                        accept="image/*,application/pdf,.doc,.docx"
                        className="hidden"
                      />
                      <div className="px-4 py-2.5 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200 flex items-center gap-2">
                        <FiUpload className="w-4 h-4" /> Choose File
                      </div>
                    </label>
                    {form.attachment && (
                      <div className="text-sm text-gray-600 flex items-center gap-2">
                        <FiFileText className="w-4 h-4" />
                        {form.attachment.name}
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    Supported: Images, PDF, Word documents (optional)
                  </p>
                </div>

                {/* Form Actions */}
                <div className="md:col-span-2 flex justify-end gap-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => nav(`/history?view=split&invoice=${invoiceId}`)}
                    className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors duration-200 flex items-center gap-2"
                    disabled={saving}
                  >
                    <FiX className="w-4 h-4" /> Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl transition-all duration-200 flex items-center gap-2 shadow-lg hover:shadow-xl disabled:opacity-50"
                    disabled={saving}
                  >
                    <FiSave className="w-4 h-4" />
                    {saving ? "Processing..." : "Record Payment"}
                  </button>
                </div>
              </div>
            </form>

            {/* Help Text */}
            <div className="mt-6 pt-4 border-t border-gray-200">
              <p className="text-sm text-gray-500">
                After recording payment, you'll be redirected to view the updated invoice in History page.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
  
}