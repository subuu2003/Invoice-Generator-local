// src/pages/History.jsx
import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { FiFileText, FiDownload, FiEdit, FiTrash2, FiDollarSign, FiCalendar, FiUser, FiTrendingUp, FiChevronDown, FiChevronUp } from "react-icons/fi";

import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";
import Pagination from "../components/Pagination";

import { getCurrentUser, logoutLocal } from "../lib/auth";
import { getAllInvoices, deleteInvoice } from "../services/invoices";
import { listCustomers } from "../services/customers";
import { fmt } from "../lib/helpers";
import { getMyProfile } from "../api/profileApi";

/** 🔹 Helper: map backend invoice → history row structure */
function mapInvoiceToHistoryRow(inv, customerMap) {
  if (!inv) return null;

  const total = Number(inv.total_amount ?? inv.total ?? 0);

  const cgst = Number(inv.cgst_amount ?? inv.cgst ?? 0);
  const sgst = Number(inv.sgst_amount ?? inv.sgst ?? 0);
  const igst = Number(inv.igst_amount ?? inv.igst ?? 0);
  const utgst = Number(inv.utgst_amount ?? inv.utgst ?? 0);
  const shipping = Number(inv.shipping_amount ?? inv.shipping ?? 0);
  const discount = Number(inv.discount_amount ?? inv.discount ?? 0);

  const subtotal =
    inv.subtotal != null
      ? Number(inv.subtotal)
      : total - (cgst + sgst + igst + utgst + shipping) + discount;

  const paidAmount =
    Number(inv.paid_amount ?? inv.paidAmount ?? inv.paidSum ?? 0) ||
    0;

  const outstandingAmount =
    Number(inv.outstanding_amount ?? inv.outstandingAmount ?? (total - paidAmount)) ||
    Math.max(0, total - paidAmount);

  const cust =
    (inv.customer && customerMap && customerMap[inv.customer]) || null;

  const toName = cust?.personName || cust?.companyName || null;
  const toCompany = cust?.companyName || null;

  const statusRaw = (inv.status || "").toString().toLowerCase();
  let status = "pending";
  if (statusRaw) status = statusRaw;
  else if (total <= 0) status = "pending";
  else if (paidAmount >= total) status = "paid";
  else if (paidAmount > 0) status = "partial";
  else status = "pending";

  let overdue = false;
  try {
    const dueRaw = inv.due_date || inv.due || null;
    if (dueRaw) {
      const due = new Date(dueRaw);
      const dueDateOnly = new Date(due.getFullYear(), due.getMonth(), due.getDate());
      const now = new Date();
      const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      if (dueDateOnly < todayDateOnly && Number(outstandingAmount) > 0) {
        overdue = true;
      }
    }
  } catch (e) {
    // ignore parse errors
  }

  return {
    ts:
      inv.date_created ||
      inv.created_at ||
      inv.date ||
      new Date().toISOString(),
    invoiceId: inv.id,
    number: inv.invoice_number || inv.number || `#${inv.id}`,
    currency: inv.currency || "INR",

    subtotal,
    total,
    shipping,
    cgst,
    sgst,
    igst,
    utgst,
    discount,

    paid: Number(paidAmount) > 0 && Number(outstandingAmount) <= 0,
    paidAmount,
    outstandingAmount,

    items: inv.items || [],
    toName,
    toCompany,
    to: {
      address: cust?.address,
      gstin: cust?.gstin,
    },

    notes: inv.notes || "",
    terms: inv.terms || "",

    status,
    due_date: inv.due_date ?? inv.due ?? null,
    overdue,
  };
}

export default function History() {
  const nav = useNavigate();
  const current = getCurrentUser();

  // ✅ Use stable reference for user ID to prevent infinite loops
  const userId = useMemo(() => current?.id || current?.username || null, [current]);

  // redirect if not logged in
  useEffect(() => {
    if (!userId) nav("/");
  }, [userId, nav]);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ✅ profile state – start from localStorage cache
  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("auth:profile") || "null");
    } catch {
      return null;
    }
  });

  // ✅ load profile once from backend
  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    (async () => {
      try {
        const serverProfile = await getMyProfile();
        if (cancelled) return;
        if (serverProfile) {
          setProfile(serverProfile);
          try {
            localStorage.setItem("auth:profile", JSON.stringify(serverProfile));
          } catch {
            // ignore storage errors
          }
        }
      } catch (err) {
        console.error("Failed to load profile for history page:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // 🔍 search term
  const [q, setQ] = useState("");

  // pagination from backend
  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 10,
    totalItems: 0,
    totalPages: 1,
  });

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState([]);

  // sort state (backend)
  const [sort, setSort] = useState({
    field: "date",
    dir: "desc",
  });

  // Statistics
  const [stats, setStats] = useState({
    totalRevenue: 0,
    outstandingAmount: 0,
    paidAmount: 0,
    overdueCount: 0
  });

  async function loadBackendHistory(pageOverride, pageSizeOverride) {
    try {
      setLoading(true);

      let orderingField = "date_created";
      if (sort.field === "invoice") orderingField = "invoice_number";
      else if (sort.field === "total") orderingField = "total_amount";
      else if (sort.field === "status") orderingField = "paid";

      const orderingParam =
        (sort.dir === "desc" ? "-" : "") + orderingField;

      const page = pageOverride ?? pagination.currentPage;
      const pageSize = pageSizeOverride ?? pagination.pageSize;

      const respInv = await getAllInvoices({
        page,
        page_size: pageSize,
        search: q,
        ordering: orderingParam,
      });

      const respCust = await listCustomers();
      const customerList = respCust.results || [];
      setCustomers(customerList);

      const customerMap = {};
      customerList.forEach((c) => {
        if (!c || typeof c.id === "undefined") return;
        customerMap[c.id] = c;
      });

      const invoices = respInv.results || [];
      const mapped = invoices
        .map((inv) => mapInvoiceToHistoryRow(inv, customerMap))
        .filter(Boolean);

      // Calculate statistics
      const totalRevenue = mapped.reduce((sum, h) => sum + (h.total || 0), 0);
      const paidAmount = mapped.reduce((sum, h) => sum + (h.paidAmount || 0), 0);
      const outstandingAmount = mapped.reduce((sum, h) => sum + (h.outstandingAmount || 0), 0);
      const overdueCount = mapped.filter(h => h.overdue).length;

      setStats({
        totalRevenue,
        paidAmount,
        outstandingAmount,
        overdueCount
      });

      const totalItems = respInv.count || 0;
      const backendPageSize = respInv.page_size || pageSize;
      const totalPages =
        respInv.total_pages ||
        Math.max(1, Math.ceil(totalItems / backendPageSize));

      const nextPagination = {
        currentPage: respInv.current_page || page,
        pageSize: backendPageSize,
        totalItems,
        totalPages,
      };

      setEntries(mapped);

      setPagination((prev) => {
        if (
          prev.currentPage === nextPagination.currentPage &&
          prev.pageSize === nextPagination.pageSize &&
          prev.totalItems === nextPagination.totalItems &&
          prev.totalPages === nextPagination.totalPages
        ) {
          return prev;
        }
        return nextPagination;
      });
    } catch (err) {
      console.error("History load error:", err);
    } finally {
      setLoading(false);
    }
  }

  // reload when page / size / search / sort change
  useEffect(() => {
    loadBackendHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.currentPage, pagination.pageSize, q, sort]);

  // debounce search → reset to page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setPagination((prev) => ({ ...prev, currentPage: 1 }));
    }, 500);
    return () => clearTimeout(timer);
  }, [q]);

  async function handleDeleteInvoice(invoiceId) {
    if (!invoiceId) return;
    if (!window.confirm("Delete this invoice permanently?")) return;

    try {
      await deleteInvoice(invoiceId);
      await loadBackendHistory();
    } catch (err) {
      console.error(err);
      alert("Failed to delete invoice");
    }
  }

  function handleEditInvoice(invoiceId) {
    if (!invoiceId) return;
    nav(`/invoice/${invoiceId}`);
  }

  function exportSingleCSV(h) {
    const inv = h;

    const rows = [
      ["Invoice Number", inv.number],
      ["Client", inv.toName],
      ["Company", inv.toCompany],
      ["Date", new Date(inv.ts).toLocaleString()],
      [],
      ["Subtotal", inv.subtotal],
      ["Discount", inv.discount],
      ["Shipping", inv.shipping],
      ["CGST", inv.cgst],
      ["SGST", inv.sgst],
      ["IGST", inv.igst],
      ["UTGST", inv.utgst],
      ["Total", inv.total],
      ["Paid Amount", inv.paidAmount],
      ["Outstanding Amount", inv.outstandingAmount],
      [],
      ["Items:"],
      ["#", "Item", "Qty", "Price", "Line Total"],
    ];

    inv.items.forEach((it, idx) => {
      const qty = Number(it.quantity || 0);
      const price = Number(it.price || 0);
      rows.push([
        idx + 1,
        it.description,
        qty,
        price,
        (qty * price).toFixed(2),
      ]);
    });

    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${inv.number}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const handlePageChange = (page) => {
    setPagination((prev) => ({ ...prev, currentPage: page }));
  };

  const handlePageSizeChange = (pageSize) => {
    setPagination((prev) => {
      const totalPages =
        prev.totalItems > 0
          ? Math.max(1, Math.ceil(prev.totalItems / pageSize))
          : 1;
      return {
        ...prev,
        pageSize,
        currentPage: Math.min(prev.currentPage, totalPages),
        totalPages,
      };
    });
  };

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
              nav("/");
            }}
          />
        }
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Search invoices by number, customer, or amount…"
      />

      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <main className="pt-20 md:pl-64 px-4 md:px-6 pb-12">
        {/* Header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-800">
              Invoice History
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              Track and manage all your invoices in one place
            </p>
          </div>
          <button
            onClick={() => nav("/invoice")}
            className="px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl transition-all duration-200 flex items-center gap-2 shadow-lg hover:shadow-xl"
          >
            <FiFileText className="w-4 h-4" /> Create Invoice
          </button>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="rounded-2xl bg-white p-5 shadow-lg border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 rounded-xl bg-blue-100 text-blue-600">
                <FiDollarSign className="w-6 h-6" />
              </div>
            </div>
            <div className="mb-1 text-sm font-medium text-gray-600">Total Revenue</div>
            <div className="text-2xl font-bold text-gray-800">{fmt(stats.totalRevenue || 0, "INR")}</div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-lg border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 rounded-xl bg-green-100 text-green-600">
                <FiTrendingUp className="w-6 h-6" />
              </div>
            </div>
            <div className="mb-1 text-sm font-medium text-gray-600">Amount Paid</div>
            <div className="text-2xl font-bold text-gray-800">{fmt(stats.paidAmount || 0, "INR")}</div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-lg border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 rounded-xl bg-amber-100 text-amber-600">
                <FiCalendar className="w-6 h-6" />
              </div>
            </div>
            <div className="mb-1 text-sm font-medium text-gray-600">Outstanding</div>
            <div className="text-2xl font-bold text-gray-800">{fmt(stats.outstandingAmount || 0, "INR")}</div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-lg border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="p-3 rounded-xl bg-red-100 text-red-600">
                <FiUser className="w-6 h-6" />
              </div>
            </div>
            <div className="mb-1 text-sm font-medium text-gray-600">Overdue</div>
            <div className="text-2xl font-bold text-gray-800">{stats.overdueCount || 0} invoices</div>
          </div>
        </div>

        {/* Main Content */}
        <div className="rounded-2xl border border-gray-200 bg-white shadow-lg">
          <div className="px-5 md:px-6 py-4 md:py-5">
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-base font-semibold text-gray-900">
                  All Invoices
                </div>
                <div className="mt-1 text-sm text-gray-500">
                  {loading
                    ? "Loading from server…"
                    : `${pagination.totalItems} invoice${pagination.totalItems !== 1 ? 's' : ''} total • Page ${pagination.currentPage} of ${pagination.totalPages}`}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-600">
                    Sort by:
                  </span>
                  <select
                    className="px-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    value={sort.field}
                    onChange={(e) =>
                      setSort((prev) => ({
                        ...prev,
                        field: e.target.value,
                      }))
                    }
                  >
                    <option value="date">Date</option>
                    <option value="invoice">Invoice #</option>
                    <option value="total">Amount</option>
                    <option value="status">Status</option>
                  </select>
                  <button
                    className="p-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 transition-colors duration-200"
                    onClick={() =>
                      setSort((prev) => ({
                        ...prev,
                        dir: prev.dir === "asc" ? "desc" : "asc",
                      }))
                    }
                    title={
                      sort.dir === "asc"
                        ? "Ascending order"
                        : "Descending order"
                    }
                  >
                    {sort.dir === "asc" ? <FiChevronUp className="w-4 h-4" /> : <FiChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-12">
                <div className="w-12 h-12 mx-auto mb-4 rounded-full border-4 border-gray-200 border-t-blue-600 animate-spin"></div>
                <div className="text-gray-600">Loading invoices...</div>
              </div>
            ) : pagination.totalItems === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-12 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                  <FiFileText className="w-8 h-8 text-gray-400" />
                </div>
                <div className="text-gray-700 font-medium mb-2">
                  {q ? "No matches found" : "No invoices yet"}
                </div>
                <div className="text-sm text-gray-500 mb-4">
                  {q ? "Try a different search term" : "Create your first invoice to get started"}
                </div>
                {!q && (
                  <button
                    className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-200"
                    onClick={() => nav("/invoice")}
                  >
                    Create First Invoice
                  </button>
                )}
              </div>
            ) : (
              <div className="w-full overflow-hidden">
                {/* Mobile Cards View */}
                <div className="md:hidden space-y-3">
                  {entries.map((h, i) => (
                    <HistoryCard
                      key={i}
                      h={h}
                      onDelete={() => handleDeleteInvoice(h.invoiceId)}
                      onExport={() => exportSingleCSV(h)}
                      onEdit={() => handleEditInvoice(h.invoiceId)}
                      onRecordPayment={() => nav(`/invoice/${h.invoiceId}/payment`)}
                    />
                  ))}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto rounded-xl border border-gray-200 bg-white w-full">
                  <table className="min-w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Date</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Invoice #</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Customer</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Amount</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {entries.map((h, i) => (
                        <HistoryRow
                          key={i}
                          h={h}
                          onDelete={() => handleDeleteInvoice(h.invoiceId)}
                          onExport={() => exportSingleCSV(h)}
                          onEdit={() => handleEditInvoice(h.invoiceId)}
                          onRecordPayment={() => nav(`/invoice/${h.invoiceId}/payment`)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {pagination.totalItems > 0 && (
            <Pagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              onPageChange={handlePageChange}
              pageSize={pagination.pageSize}
              onPageSizeChange={handlePageSizeChange}
              totalItems={pagination.totalItems}
            />
          )}
        </div>
      </main>
    </div>
  );
}

/* ---------- Desktop Row Component ---------- */
function HistoryRow({ h, onDelete, onExport, onEdit, onRecordPayment }) {
  const [open, setOpen] = useState(false);
  const currency = h.currency || "INR";

  const statusBadge = h.overdue ? (
    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
      Overdue
    </span>
  ) : h.outstandingAmount > 0 ? (
    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
      Pending
    </span>
  ) : (
    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
      Paid
    </span>
  );

  return (
    <>
      <tr className="hover:bg-gray-50/50 transition-colors duration-150">
        <td className="px-6 py-4 text-gray-700">
          <div className="text-sm">{new Date(h.ts).toLocaleDateString()}</div>
          {h.due_date && (
            <div className="text-xs text-gray-500">Due: {new Date(h.due_date).toLocaleDateString()}</div>
          )}
        </td>
        <td className="px-6 py-4">
          <div className="font-medium text-gray-900">{h.number}</div>
        </td>
        <td className="px-6 py-4">
          <div className="text-gray-800">{h.toName || "—"}</div>
          <div className="text-xs text-gray-500 truncate max-w-[200px]">{h.toCompany || "—"}</div>
        </td>
        <td className="px-6 py-4">
          <div className="text-gray-900 font-medium">{fmt(h.total || 0, currency)}</div>
          <div className="text-xs text-gray-500">
            Paid: {fmt(h.paidAmount || 0, currency)}
          </div>
        </td>
        <td className="px-6 py-4">
          {statusBadge}
        </td>
        <td className="px-6 py-4">
          <div className="flex items-center gap-2">
            <button
              className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors duration-200"
              onClick={onEdit}
              title="Edit"
            >
              <FiEdit className="w-4 h-4" />
            </button>
            {h.overdue && (
              <button
                className="p-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors duration-200"
                onClick={onRecordPayment}
                title="Record Payment"
              >
                <FiDollarSign className="w-4 h-4" />
              </button>
            )}
            <button
              className="p-2 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors duration-200"
              onClick={onExport}
              title="Download CSV"
            >
              <FiDownload className="w-4 h-4" />
            </button>
            <button
              className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
              onClick={onDelete}
              title="Delete"
            >
              <FiTrash2 className="w-4 h-4" />
            </button>
          </div>
        </td>
      </tr>

      {open && (
        <tr>
          <td colSpan={6} className="bg-gray-50 px-6 py-4 border-t border-gray-200">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="font-medium text-gray-700 mb-1">Notes</div>
                <div className="text-gray-600">{h.notes || "—"}</div>
              </div>
              <div>
                <div className="font-medium text-gray-700 mb-1">Terms</div>
                <div className="text-gray-600">{h.terms || "—"}</div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

/* ---------- Mobile Card Component ---------- */
function HistoryCard({ h, onDelete, onExport, onEdit, onRecordPayment }) {
  const [open, setOpen] = useState(false);
  const currency = h.currency || "INR";

  const statusBadge = h.overdue ? (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
      Overdue
    </span>
  ) : h.outstandingAmount > 0 ? (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
      Pending
    </span>
  ) : (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
      Paid
    </span>
  );

  return (
    <div className="border border-gray-200 rounded-xl p-4 bg-white hover:bg-gray-50/50 transition-colors duration-200">
      {/* Header */}
      <div className="flex justify-between items-start mb-3">
        <div>
          <div className="font-bold text-gray-900">{h.number}</div>
          <div className="text-xs text-gray-500 mt-1">
            {new Date(h.ts).toLocaleDateString()}
            {h.due_date && ` • Due: ${new Date(h.due_date).toLocaleDateString()}`}
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold text-gray-800">{fmt(h.total || 0, currency)}</div>
          {statusBadge}
        </div>
      </div>

      {/* Customer Info */}
      <div className="mb-3">
        <div className="text-sm font-medium text-gray-800">{h.toName || "—"}</div>
        <div className="text-xs text-gray-500">{h.toCompany || "—"}</div>
      </div>

      {/* Payment Details */}
      <div className="grid grid-cols-2 gap-3 mb-3 text-sm">
        <div>
          <div className="text-xs text-gray-500">Paid</div>
          <div className="font-medium text-green-600">{fmt(h.paidAmount || 0, currency)}</div>
        </div>
        <div>
          <div className="text-xs text-gray-500">Outstanding</div>
          <div className="font-medium text-red-600">{fmt(h.outstandingAmount || 0, currency)}</div>
        </div>
      </div>

      {/* Expandable Details */}
      {open && (
        <div className="mb-3 pt-3 border-t border-gray-100">
          <div className="grid grid-cols-1 gap-2 text-sm">
            <div>
              <div className="font-medium text-gray-700">Notes</div>
              <div className="text-gray-600">{h.notes || "—"}</div>
            </div>
            <div>
              <div className="font-medium text-gray-700">Terms</div>
              <div className="text-gray-600">{h.terms || "—"}</div>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-2">
        <button
          className="flex-1 px-3 py-2 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200 flex items-center justify-center gap-1"
          onClick={onEdit}
        >
          <FiEdit className="w-3 h-3" /> Edit
        </button>
        {h.overdue && (
          <button
            className="flex-1 px-3 py-2 text-xs font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-lg transition-all duration-200 flex items-center justify-center gap-1"
            onClick={onRecordPayment}
          >
            <FiDollarSign className="w-3 h-3" /> Payment
          </button>
        )}
        <button
          className="flex-1 px-3 py-2 text-xs font-medium text-green-600 bg-green-50 hover:bg-green-100 rounded-lg transition-colors duration-200 flex items-center justify-center gap-1"
          onClick={onExport}
        >
          <FiDownload className="w-3 h-3" /> CSV
        </button>
        <button
          className="flex-1 px-3 py-2 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors duration-200 flex items-center justify-center gap-1"
          onClick={onDelete}
        >
          <FiTrash2 className="w-3 h-3" /> Delete
        </button>
      </div>
    </div>
  );
}