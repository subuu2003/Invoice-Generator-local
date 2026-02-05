// src/pages/History.jsx
import React, { useEffect, useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { 
  FiFileText, 
  FiDownload, 
  FiEdit, 
  FiTrash2, 
  FiDollarSign, 
  FiChevronDown, 
  FiChevronUp, 
  FiX, 
  FiGrid, 
  FiList, 
  FiChevronRight, 
  FiChevronLeft,
  FiEye
} from "react-icons/fi";
import { TbFileInvoice } from "react-icons/tb";
import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";
import Pagination from "../components/Pagination";
import HistoryInvoicePreview from "../components/HistoryInvoicePreview";

import { getCurrentUser, logoutLocal } from "../lib/auth";
import { getAllInvoices, deleteInvoice, getInvoice } from "../services/invoices";
import { listCustomers } from "../services/customers";
import { fmt } from "../lib/helpers";
import { getMyProfile } from "../api/profileApi";

/** 🔹 Normalize invoice numbers → numeric sorting */
function normalizeInvoiceNumber(num) {
  if (!num) return 0;
  return Number(num.toString().replace(/\D/g, "")) || 0;
}

/** 🔹 Helper: map backend invoice → history row structure */
function mapInvoiceToHistoryRow(inv, customerMap) {
  if (!inv) return null;

  // ✅ CORRECT DATE HANDLING: Use invoice_date first, then fallbacks
  const invoiceDate = 
    inv.invoice_date || 
    inv.date || 
    inv.issue_date || 
    inv.date_created || 
    inv.created_at || 
    new Date().toISOString();

  const total = Number(inv.total_amount ?? inv.total ?? 0);

  const cgst = Number(inv.cgst_amount ?? inv.cst ?? 0);
  const sgst = Number(inv.sgst_amount ?? inv.sgst ?? 0);
  const igst = Number(inv.igst_amount ?? inv.igst ?? 0);
  const utgst = Number(inv.utgst_amount ?? inv.utgst ?? 0);
  const shipping = Number(inv.shipping_amount ?? inv.shipping ?? 0);
  const discount = Number(inv.discount_amount ?? inv.discount ?? 0);

  const subtotal =
    inv.subtotal != null
      ? Number(inv.subtotal)
      : total - (cgst + sgst + igst + utgst + shipping) + discount;

  const paidAmount = Number(inv.paid_amount ?? 0);
  const outstandingAmount = Math.max(0, total - paidAmount);

  const cust = inv.customer ? customerMap?.[inv.customer] : null;

  const statusRaw = (inv.status || "").toLowerCase();
  let status = "pending";
  
  if (statusRaw) status = statusRaw;
  else if (paidAmount >= total) status = "paid";
  else if (paidAmount > 0) status = "partial";
  else status = "pending";

  // 🔹 Accurate overdue logic
  let overdue = false;
  let overdueDays = 0;
  
  try {
    const dueRaw = inv.due_date || null;
    if (dueRaw) {
      const due = new Date(dueRaw);
      const today = new Date();
      const diff = today - due;
      
      overdueDays = Math.floor(diff / (1000 * 60 * 60 * 24));
      
      if (diff > 0 && outstandingAmount > 0) {
        overdue = true;
      }
    }
  } catch (e) {
    // ignore parse errors
  }

  return {
    ts: new Date(invoiceDate).toISOString(), // ✅ Always use normalized invoice date
    invoiceId: inv.id,
    number: inv.invoice_number || inv.number || `#${inv.id}`,
    invoiceNumberNumeric: normalizeInvoiceNumber(inv.invoice_number || inv.number), // ✅ For numeric sorting
    currency: inv.currency || "INR",

    subtotal,
    total,
    shipping,
    cgst,
    sgst,
    igst,
    utgst,
    discount,

    paid: paidAmount > 0 && outstandingAmount <= 0,
    paidAmount,
    outstandingAmount,

    items: inv.items || [],
    toName: cust?.personName || cust?.companyName || "",
    toCompany: cust?.companyName || "",
    to: {
      address: cust?.address,
      gstin: cust?.gstin,
      state: cust?.state,
      placeOfSupply: cust?.placeOfSupply,
    },

    notes: inv.notes || "",
    terms: inv.terms || "",

    status,
    due_date: inv.due_date ?? null,
    overdue,
    overdueDays,
  };
}

/** 🔹 Status sorting priority: Overdue → Pending → Partial → Paid */
function getStatusPriority(status) {
  switch (status) {
    case "overdue": return 0;
    case "pending": return 1;
    case "partial": return 2;
    case "paid": return 3;
    default: return 4;
  }
}

/* ---------- Compact Invoice List Item ---------- */
function CompactInvoiceItem({ invoice, isSelected, onClick }) {
  const formatDate = (dateString) => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return dateString;
    }
  };

  const getStatusText = () => {
    if (invoice.overdue) return `Overdue`;
    if (invoice.paidAmount >= invoice.total) return "Paid";
    if (invoice.outstandingAmount > 0) return "Pending";
    return "Draft";
  };

  const getStatusColor = () => {
    if (invoice.paidAmount >= invoice.total) {
      return "text-green-600 bg-green-50";
    } else if (invoice.overdue) {
      return "text-red-600 bg-red-50";
    } else if (invoice.outstandingAmount > 0) {
      return "text-amber-600 bg-amber-50";
    }
    return "text-gray-600 bg-gray-50";
  };

  return (
    <div 
      className={`p-3 border-b border-gray-100 cursor-pointer transition-all duration-200 hover:bg-gray-50 ${isSelected ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''}`}
      onClick={onClick}
    >
      <div className="flex justify-between items-start mb-1">
        <div className="font-bold text-base text-gray-900 truncate mr-2">
          {fmt(invoice.total || 0, invoice.currency || "INR")}
        </div>
        <div className={`text-xs px-2 py-1 rounded-full ${getStatusColor()} whitespace-nowrap flex-shrink-0`}>
          {getStatusText()}
        </div>
      </div>
      
      <div className="text-sm font-medium text-gray-800 truncate mb-1">
        {invoice.toName || "Unknown Customer"}
      </div>
      
      <div className="text-xs text-gray-600 truncate mb-2">
        {invoice.number}
      </div>
      
      <div className="flex justify-between items-center">
        <div className="text-xs text-gray-500 whitespace-nowrap">
          {formatDate(invoice.ts)}
        </div>
        <div className="flex items-center">
          {invoice.overdue && (
            <span className="text-xs text-red-600 mr-2">
              {invoice.overdueDays}d
            </span>
          )}
          {isSelected && (
            <FiChevronRight className="w-4 h-4 text-blue-500 flex-shrink-0" />
          )}
        </div>
      </div>
    </div>
  );
}

export default function History() {
  const nav = useNavigate();
  const location = useLocation();
  const current = getCurrentUser();

  // ✅ Read sort parameters from URL
  const searchParams = new URLSearchParams(location.search);
  const invoiceIdFromUrl = searchParams.get('invoice');
  const viewFromUrl = searchParams.get('view');
  const sortFieldFromUrl = searchParams.get('sort');
  const sortDirFromUrl = searchParams.get('dir');
  
  // ✅ Selected invoice for preview
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  // ✅ Full invoice data for preview
  const [selectedInvoiceFull, setSelectedInvoiceFull] = useState(null);
  // ✅ Loading state for preview
  const [loadingPreview, setLoadingPreview] = useState(false);
  // ✅ View mode: 'list' or 'split'
  const [viewMode, setViewMode] = useState(viewFromUrl === 'split' ? 'split' : 'list');
  
  // ✅ Use stable reference for user ID to prevent infinite loops
  const userId = useMemo(() => current?.id || current?.username || null, [current]);

  // ✅ SORT STATE (Persisted in URL)
  const [sort, setSort] = useState({
    field: sortFieldFromUrl || "date",
    dir: sortDirFromUrl || "desc"
  });

  // ✅ Update sort and persist in URL
  const updateSort = (field) => {
    const newDir = 
      sort.field === field 
        ? (sort.dir === "asc" ? "desc" : "asc")
        : "desc";

    const params = new URLSearchParams(location.search);
    params.set("sort", field);
    params.set("dir", newDir);
    params.set("page", "1"); // Reset to page 1 when sorting

    nav(`/history?${params.toString()}`, { replace: true });

    setSort({ field, dir: newDir });
  };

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

  // Load full invoice data when selected
  useEffect(() => {
    if (!selectedInvoice || viewMode !== 'split') return;

    const loadFullInvoice = async () => {
      setLoadingPreview(true);
      try {
        const fullInvoice = await getInvoice(selectedInvoice.invoiceId);
        setSelectedInvoiceFull(fullInvoice);
      } catch (err) {
        console.error("Failed to load invoice details:", err);
        // Fallback to using the summary data
        setSelectedInvoiceFull(selectedInvoice);
      } finally {
        setLoadingPreview(false);
      }
    };

    loadFullInvoice();
  }, [selectedInvoice, viewMode]);

  // Handle URL parameters when entries load
  useEffect(() => {
    if (viewFromUrl === 'split' && invoiceIdFromUrl && entries.length > 0 && !loading) {
      const invoice = entries.find(inv => inv.invoiceId == invoiceIdFromUrl);
      if (invoice) {
        setSelectedInvoice(invoice);
        setViewMode('split');
      } else if (entries.length > 0) {
        // If specific invoice not found, select first one
        setSelectedInvoice(entries[0]);
        setViewMode('split');
      }
    }
  }, [entries, invoiceIdFromUrl, viewFromUrl, loading]);

  // Auto-select first invoice when entering split view
  useEffect(() => {
    if (viewMode === 'split' && entries.length > 0 && !selectedInvoice && !loading) {
      setSelectedInvoice(entries[0]);
    }
  }, [viewMode, entries, selectedInvoice, loading]);

  async function loadBackendHistory(pageOverride, pageSizeOverride) {
    try {
      setLoading(true);

      // ✅ Map UI sort field to backend ordering
      let orderingField = "invoice_date"; // ✅ Use invoice_date for date sorting
      
      switch (sort.field) {
        case "invoice":
          orderingField = "invoice_number";
          break;
        case "total":
          orderingField = "total_amount";
          break;
        case "status":
          orderingField = "status";
          break;
        case "date":
        default:
          orderingField = "invoice_date"; // ✅ Correct backend field
          break;
      }

      const orderingParam = (sort.dir === "desc" ? "-" : "") + orderingField;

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

      // ✅ Client-side fallback sorting (in case backend doesn't sort correctly)
      mapped.sort((a, b) => {
        switch (sort.field) {
          case "invoice":
            // ✅ Numeric invoice number sorting
            return sort.dir === "asc"
              ? a.invoiceNumberNumeric - b.invoiceNumberNumeric
              : b.invoiceNumberNumeric - a.invoiceNumberNumeric;

          case "total":
            return sort.dir === "asc"
              ? a.total - b.total
              : b.total - a.total;

          case "status":
            // ✅ Status priority sorting: Overdue → Pending → Partial → Paid
            const aPriority = getStatusPriority(a.overdue ? "overdue" : a.status);
            const bPriority = getStatusPriority(b.overdue ? "overdue" : b.status);
            return sort.dir === "asc"
              ? aPriority - bPriority
              : bPriority - aPriority;

          case "date":
          default:
            // ✅ Date sorting using normalized invoice date
            return sort.dir === "asc"
              ? new Date(a.ts) - new Date(b.ts)
              : new Date(b.ts) - new Date(a.ts);
        }
      });

      setEntries(mapped);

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

  // Handle invoice click in split view
  const handleInvoiceClick = (invoice) => {
    setSelectedInvoice(invoice);
    // Update URL to reflect selected invoice
    const params = new URLSearchParams(location.search);
    params.set('view', 'split');
    params.set('invoice', invoice.invoiceId);
    nav(`/history?${params.toString()}`, { replace: true });
  };

  // Navigation between invoices
  const handleNextInvoice = () => {
    if (!selectedInvoice || !entries.length) return;
    const currentIndex = entries.findIndex(inv => inv.invoiceId === selectedInvoice.invoiceId);
    if (currentIndex < entries.length - 1) {
      handleInvoiceClick(entries[currentIndex + 1]);
    }
  };

  const handlePrevInvoice = () => {
    if (!selectedInvoice || !entries.length) return;
    const currentIndex = entries.findIndex(inv => inv.invoiceId === selectedInvoice.invoiceId);
    if (currentIndex > 0) {
      handleInvoiceClick(entries[currentIndex - 1]);
    }
  };

  // Action handlers
  const handleEditInvoice = (invoiceId) => {
    if (!invoiceId) return;
    nav(`/invoice/${invoiceId}`);
  };

  const handleRecordPayment = (invoiceId) => {
    if (!invoiceId) return;
    nav(`/invoice/${invoiceId}/payment`);
  };

  const handleDeleteInvoice = async (invoiceId) => {
    if (!invoiceId) return;
    if (!window.confirm("Delete this invoice permanently?")) return;

    try {
      await deleteInvoice(invoiceId);
      await loadBackendHistory();
      // Clear selected invoice if it was deleted
      if (selectedInvoice && selectedInvoice.invoiceId === invoiceId) {
        setSelectedInvoice(null);
        setSelectedInvoiceFull(null);
      }
    } catch (err) {
      console.error(err);
      alert("Failed to delete invoice");
    }
  };

  // Close preview
  const handleClosePreview = () => {
    setSelectedInvoice(null);
    setSelectedInvoiceFull(null);
    setViewMode('list');
    nav('/history', { replace: true });
  };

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
        it.description || it.name,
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

  // Find customer for the selected invoice
  const selectedCustomer = useMemo(() => {
    if (!selectedInvoiceFull || !customers.length) return null;
    return customers.find(c => c.id === selectedInvoiceFull.customer) || null;
  }, [selectedInvoiceFull, customers]);

  // Check if there are next/prev invoices
  const hasNextInvoice = useMemo(() => {
    if (!selectedInvoice || !entries.length) return false;
    const currentIndex = entries.findIndex(inv => inv.invoiceId === selectedInvoice.invoiceId);
    return currentIndex < entries.length - 1;
  }, [selectedInvoice, entries]);

  const hasPrevInvoice = useMemo(() => {
    if (!selectedInvoice || !entries.length) return false;
    const currentIndex = entries.findIndex(inv => inv.invoiceId === selectedInvoice.invoiceId);
    return currentIndex > 0;
  }, [selectedInvoice, entries]);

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
        
        {/* CONDITIONAL RENDERING BASED ON VIEW MODE */}
        {viewMode === 'list' ? (
          /* LIST VIEW - Full Table */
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
                      onChange={(e) => updateSort(e.target.value)}
                    >
                      <option value="date">Date</option>
                      <option value="invoice">Invoice #</option>
                      <option value="total">Amount</option>
                      <option value="status">Status</option>
                    </select>
                    <button
                      className="p-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 transition-colors duration-200"
                      onClick={() => updateSort(sort.field)}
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
                        onPreview={() => handleInvoiceClick(h)}
                        onRecordPayment={() => handleRecordPayment(h.invoiceId)}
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
                            onPreview={() => handleInvoiceClick(h)}
                            onRecordPayment={() => handleRecordPayment(h.invoiceId)}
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
        ) : (
          /* SPLIT VIEW - 25% List + 75% Enhanced Preview */
          <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-140px)] min-h-[650px]">
            {/* Left Column - Compact Invoice List (1/4 width) */}
            <div className="lg:w-1/4 flex-shrink-0">
              <div className="rounded-2xl border border-gray-200 bg-white shadow-lg h-full overflow-hidden flex flex-col">
                {/* List Header - FIXED */}
                <div className="p-4 border-b border-gray-200 bg-gradient-to-r from-gray-50 to-white flex-shrink-0">
                  <div className="flex items-center justify-between mb-3">
                    {/* Left — heading */}
                    <div className="flex-1 min-w-0">
                      <div className="text-base font-semibold text-gray-900 truncate">
                        Invoices
                      </div>
                      <div className="mt-1 text-sm text-gray-500 truncate">
                        {loading
                          ? "Loading..."
                          : `${pagination.totalItems} invoice${pagination.totalItems !== 1 ? 's' : ''} total`}
                      </div>
                    </div>

                    {/* Right — button */}
                    <button
                      onClick={() => nav("/invoice")}
                      className="ml-2 px-3 py-1.5 text-xs font-semibold text-white
                               bg-gradient-to-r from-blue-600 to-blue-700
                               hover:from-blue-700 hover:to-blue-800
                               rounded-lg shadow-sm hover:shadow
                               transition-all duration-200
                               flex items-center gap-1 whitespace-nowrap flex-shrink-0"
                    >
                      <FiFileText className="w-3 h-3" />
                      Create
                    </button>
                  </div>
                  
                  {/* Sort Controls */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-gray-600 whitespace-nowrap">
                      Sort:
                    </span>
                    <select
                      className="flex-1 min-w-0 px-2 py-1 text-xs bg-gray-50 border border-gray-300 rounded text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-transparent truncate"
                      value={sort.field}
                      onChange={(e) => updateSort(e.target.value)}
                    >
                      <option value="date">Date</option>
                      <option value="total">Amount</option>
                      <option value="invoice">Invoice #</option>
                      <option value="status">Status</option>
                    </select>
                    <button
                      className="p-1.5 rounded border border-gray-300 bg-white hover:bg-gray-50 transition-colors duration-200 flex-shrink-0"
                      onClick={() => updateSort(sort.field)}
                      title={
                        sort.dir === "asc"
                          ? "Ascending order"
                          : "Descending order"
                      }
                    >
                      {sort.dir === "asc" ? <FiChevronUp className="w-3 h-3" /> : <FiChevronDown className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                {/* Invoice List - SCROLLABLE */}
                <div className="flex-1 overflow-y-auto min-h-0">
                  <div className="h-full">
                    {loading ? (
                      <div className="h-full flex flex-col items-center justify-center py-8">
                        <div className="w-8 h-8 mx-auto mb-4 rounded-full border-2 border-gray-200 border-t-blue-600 animate-spin"></div>
                        <div className="text-gray-600 text-sm">Loading...</div>
                      </div>
                    ) : entries.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center py-8 px-4">
                        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                          <FiFileText className="w-6 h-6 text-gray-400" />
                        </div>
                        <div className="text-gray-700 font-medium text-sm mb-2 text-center">
                          No invoices found
                        </div>
                        <div className="text-xs text-gray-500 mb-4 text-center">
                          {q ? "Try a different search" : "Create your first invoice"}
                        </div>
                        {!q && (
                          <button
                            className="px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded transition-colors duration-200"
                            onClick={() => nav("/invoice")}
                          >
                            Create Invoice
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="divide-y divide-gray-100">
                        {entries.map((invoice) => (
                          <CompactInvoiceItem
                            key={invoice.invoiceId}
                            invoice={invoice}
                            isSelected={selectedInvoice?.invoiceId === invoice.invoiceId}
                            onClick={() => handleInvoiceClick(invoice)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Pagination - FIXED */}
                {pagination.totalItems > 0 && (
                  <div className="border-t border-gray-200 p-4 bg-white flex-shrink-0 mt-auto">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-600 whitespace-nowrap">
                        Page {pagination.currentPage} of {pagination.totalPages}
                      </span>
                      <div className="flex gap-1">
                        <button
                          onClick={() => handlePageChange(Math.max(1, pagination.currentPage - 1))}
                          disabled={pagination.currentPage === 1}
                          className="px-2 py-1 text-xs rounded border border-gray-300 bg-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 whitespace-nowrap"
                        >
                          ← Prev
                        </button>
                        <button
                          onClick={() => handlePageChange(Math.min(pagination.totalPages, pagination.currentPage + 1))}
                          disabled={pagination.currentPage === pagination.totalPages}
                          className="px-2 py-1 text-xs rounded border border-gray-300 bg-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 whitespace-nowrap"
                        >
                          Next →
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column - Enhanced Invoice Preview (3/4 width) */}
            <div className="lg:w-3/4 flex-1 min-w-0">
              <div className="bg-white rounded-2xl shadow-lg border border-gray-200 h-full overflow-hidden flex flex-col">
                {selectedInvoice ? (
                  <>
                    {loadingPreview ? (
                      <div className="flex-1 flex items-center justify-center">
                        <div className="text-center">
                          <div className="w-12 h-12 mx-auto mb-4 rounded-full border-4 border-gray-200 border-t-blue-600 animate-spin"></div>
                          <div className="text-gray-600">Loading invoice preview...</div>
                        </div>
                      </div>
                    ) : (
                      <HistoryInvoicePreview 
                        invoice={selectedInvoiceFull || selectedInvoice}
                        customer={selectedCustomer}
                        profile={profile}
                        onClose={handleClosePreview}
                        onEdit={() => handleEditInvoice(selectedInvoice.invoiceId)}
                        onRecordPayment={() => handleRecordPayment(selectedInvoice.invoiceId)}
                        onDelete={() => handleDeleteInvoice(selectedInvoice.invoiceId)}
                        onDownloadCSV={() => exportSingleCSV(selectedInvoice)}
                        onNextInvoice={handleNextInvoice}
                        onPrevInvoice={handlePrevInvoice}
                        hasNext={hasNextInvoice}
                        hasPrev={hasPrevInvoice}
                        isSplitView={true}
                      />
                    )}
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8">
                    <div className="w-24 h-24 mx-auto mb-6 rounded-full bg-gray-100 flex items-center justify-center">
                      <TbFileInvoice className="w-12 h-12 text-gray-400" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-800 mb-3 text-center">Select an Invoice</h3>
                    <p className="text-gray-600 mb-6 max-w-md text-center">
                      Choose an invoice from the list on the left to preview it here
                    </p>
                    <div className="text-sm text-gray-500 text-center">
                      The preview will show the complete invoice in printable A4 format
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

/* ---------- Desktop Row Component ---------- */
function HistoryRow({ h, onDelete, onExport, onEdit, onPreview, onRecordPayment }) {
  const [open, setOpen] = useState(false);
  const currency = h.currency || "INR";

  const statusBadge = h.overdue ? (
    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
      Overdue by {h.overdueDays} days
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
          <div
            className="font-medium text-blue-700 hover:underline cursor-pointer"
            onClick={onPreview}
          >
            {h.number}
          </div>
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
              className="p-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors duration-200"
              onClick={onPreview}
              title="View Invoice"
            >
              <FiEye className="w-4 h-4" />
            </button>

            {h.overdue && (
              <button
                className="p-2 text-green-600 hover:text-green-700 hover:bg-green-50 rounded-lg transition-colors duration-200"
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
function HistoryCard({ h, onDelete, onExport, onEdit, onPreview, onRecordPayment }) {
  const [open, setOpen] = useState(false);
  const currency = h.currency || "INR";

  const statusBadge = h.overdue ? (
    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
      Overdue by {h.overdueDays} days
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
          <div
            className="font-bold text-blue-700 hover:underline cursor-pointer"
            onClick={onPreview}
          >
            {h.number}
          </div>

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
          onClick={onPreview}
        >
          <FiEye className="w-3 h-3" /> View
        </button>

        {h.overdue && (
          <button
            className="flex-1 px-3 py-2 text-xs font-medium text-white bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 rounded-lg transition-all duration-200 flex items-center justify-center gap-1"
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