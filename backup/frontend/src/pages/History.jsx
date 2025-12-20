// src/pages/History.jsx
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";
import Pagination from "../components/Pagination";

import { getCurrentUser, logoutLocal } from "../lib/auth";
import { getAllInvoices, deleteInvoice } from "../services/invoices";
import { listCustomers } from "../services/customers";
import { fmt } from "../lib/helpers";
import { getMyProfile } from "../api/profileApi"; // ✅ use API profile, not auth helper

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

  const statusRaw = (inv.status || "").toString().toLowerCase();
  const paidFlag = inv.paid === true || statusRaw === "paid";
  const paidAmount = paidFlag ? total : 0;
  const outstandingAmount = total - paidAmount;

  const cust =
    (inv.customer && customerMap && customerMap[inv.customer]) || null;

  const toName = cust?.personName || cust?.companyName || null;
  const toCompany = cust?.companyName || null;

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

    paid: paidFlag,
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
  };
}

export default function History() {
  const nav = useNavigate();
  const current = getCurrentUser();

  // redirect if not logged in
  useEffect(() => {
    if (!current) nav("/");
  }, [current, nav]);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ✅ profile state – start from localStorage cache
  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("auth:profile") || "null");
    } catch {
      return null;
    }
  });

  // ✅ load profile once from backend (no infinite /me/ loop)
  useEffect(() => {
    if (!current) return;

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
  }, [current]);

  // 🔍 search term (wired to TopBar)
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

      // ✅ IMPORTANT: only update pagination if values actually changed
      setPagination((prev) => {
        if (
          prev.currentPage === nextPagination.currentPage &&
          prev.pageSize === nextPagination.pageSize &&
          prev.totalItems === nextPagination.totalItems &&
          prev.totalPages === nextPagination.totalPages
        ) {
          return prev; // no change → no re-render → no request loop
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
    <div className="min-h-screen bg-slate-50">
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
        searchPlaceholder="Search in invoice history…"
      />

      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <main className="pt-16 md:pl-60 px-4 pb-10">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-semibold text-slate-900">
            Invoice History
          </h1>
        </div>

        <div className="border border-slate-200 bg-white rounded-2xl shadow-sm w-full overflow-hidden">
          <div className="px-5 py-5">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  All Invoices
                </div>
                <div className="text-xs text-slate-500">
                  {loading
                    ? "Loading from server…"
                    : `${pagination.totalItems} invoice(s) total • Page ${pagination.currentPage} of ${pagination.totalPages}`}
                </div>
              </div>

              <div className="flex flex-col gap-2 md:flex-row md:items-center">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-slate-600">
                    Sort
                  </span>

                  <select
                    className="input h-9 text-xs md:text-sm px-3"
                    style={{ minWidth: "7rem" }}
                    value={sort.field}
                    onChange={(e) =>
                      setSort((prev) => ({
                        ...prev,
                        field: e.target.value,
                      }))
                    }
                  >
                    <option value="date">Date</option>
                    <option value="invoice">Invoice No</option>
                    <option value="total">Total</option>
                    <option value="status">Status</option>
                  </select>

                  <button
                    className="btn h-8 px-2 text-[11px]"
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
                    {sort.dir === "asc" ? "ASC" : "DESC"}
                  </button>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="text-sm text-slate-500">Loading…</div>
            ) : pagination.totalItems === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                {q
                  ? "No invoices found for your search."
                  : "No history found."}
              </div>
            ) : (
              <div className="w-full overflow-hidden">
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white w-full">
                  <table className="min-w-[1100px] w-full text-xs md:text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-3 text-left font-medium">
                          Date
                        </th>
                        <th className="px-5 py-3 text-left font-medium">
                          Invoice #
                        </th>
                        <th className="px-5 py-3 text-left font-medium">
                          Customer
                        </th>
                        <th className="px-5 py-3 text-left font-medium">
                          Company
                        </th>
                        <th className="px-5 py-3 text-right font-medium">
                          Total
                        </th>
                        <th className="px-5 py-3 text-right font-medium">
                          Paid
                        </th>
                        <th className="px-5 py-3 text-right font-medium">
                          Outstanding
                        </th>
                        <th className="px-5 py-3 text-right font-medium">
                          Status
                        </th>
                        <th className="px-5 py-3 text-right font-medium">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((h, i) => (
                        <HistoryRow
                          key={i}
                          h={h}
                          onDelete={() => handleDeleteInvoice(h.invoiceId)}
                          onExport={() => exportSingleCSV(h)}
                          onEdit={() => handleEditInvoice(h.invoiceId)}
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

/* ---------- Row component ---------- */
function HistoryRow({ h, onDelete, onExport, onEdit }) {
  const [open, setOpen] = useState(false);
  const currency = h.currency || "INR";

  const statusBadge =
    h.outstandingAmount > 0 ? (
      <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
        Pending
      </span>
    ) : (
      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
        Paid
      </span>
    );

  return (
    <>
      <tr className="border-t border-slate-100 hover:bg-slate-50">
        <td className="px-4 py-2 text-slate-700">
          {new Date(h.ts).toLocaleString()}
        </td>
        <td className="px-4 py-2 text-slate-700">{h.number}</td>
        <td className="px-4 py-2 text-slate-700">{h.toName || "—"}</td>
        <td className="px-4 py-2 text-slate-700">{h.toCompany || "—"}</td>
        <td className="px-4 py-2 text-right text-slate-900">
          {fmt(h.total || 0, currency)}
        </td>
        <td className="px-4 py-2 text-right text-slate-900">
          {fmt(h.paidAmount || 0, currency)}
        </td>
        <td className="px-4 py-2 text-right text-slate-900">
          {fmt(h.outstandingAmount || 0, currency)}
        </td>
        <td className="px-4 py-2 text-right">{statusBadge}</td>
        <td className="px-4 py-2 text-right">
          <div className="inline-flex gap-1">
            <button
              className="btn text-[11px] px-2 py-1"
              onClick={() => setOpen((o) => !o)}
            >
              {open ? "Hide" : "View"}
            </button>
            <button className="btn text-[11px] px-2 py-1" onClick={onEdit}>
              Edit
            </button>
            <button className="btn text-[11px] px-2 py-1" onClick={onExport}>
              CSV
            </button>
            <button
              className="btn btn-danger text-[11px] px-2 py-1"
              onClick={onDelete}
            >
              Delete
            </button>
          </div>
        </td>
      </tr>

      {open && (
        <tr>
          <td
            colSpan={9}
            className="bg-white px-4 py-4 border-t border-slate-100"
          >
            {/* details content unchanged – keep your existing JSX here */}
          </td>
        </tr>
      )}
    </>
  );
}
