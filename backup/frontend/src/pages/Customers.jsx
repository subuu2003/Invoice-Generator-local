// src/pages/Customers.jsx
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";

import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";
import Pagination from "../components/Pagination";

import {
  getCurrentUser,
  getUserProfile,
  logout,
} from "../lib/auth";
import { uid, fmt } from "../lib/helpers";

import { Country, State } from "country-state-city";

import {
  listCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerInvoices,
} from "../services/customers";
import { addCustomerHistory } from "../services/history";

import * as XLSX from "xlsx";

/* ---------------- Helpers ---------------- */

const emailOk = (v) => /^\S+@\S+\.\S+$/.test(v);
const phoneOk = (v) => String(v || "").replace(/\D/g, "").length >= 6;

/* ===================================================================
   FULL-PAGE NEW / EDIT CUSTOMER FORM
   =================================================================== */

function CustomerFormPage({ initial, onCancel, onSave }) {
  const [form, setForm] = useState({
    personName: initial?.personName || "",
    companyName: initial?.companyName || "",
    email: initial?.email || "",
    phone: initial?.phone || "",
    country: initial?.country || "",
    countryCode: initial?.countryCode || "",
    state: initial?.state || "",
    stateCode: initial?.stateCode || "",
    address: initial?.address || "",
    gstin: initial?.gstin || "",
    placeOfSupply: initial?.placeOfSupply || "",
  });

  const [errors, setErrors] = useState({});
  const [alertMsg, setAlertMsg] = useState("");

  const countries = useMemo(() => Country.getAllCountries(), []);
  const states = useMemo(
    () => (form.countryCode ? State.getStatesOfCountry(form.countryCode) : []),
    [form.countryCode]
  );

  useEffect(() => {
    if (!form.countryCode && form.country) {
      const c = countries.find((x) => x.name === form.country);
      if (c) setForm((prev) => ({ ...prev, countryCode: c.isoCode }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countries]);

  useEffect(() => {
    if (form.countryCode && form.state && !form.stateCode) {
      const s = State.getStatesOfCountry(form.countryCode).find(
        (x) => x.name === form.state
      );
      if (s) setForm((prev) => ({ ...prev, stateCode: s.isoCode }));
    }
  }, [form.countryCode, form.state]);

  function validate() {
    const e = {};
    if (!form.personName.trim()) e.personName = "Person name is required.";
    if (!form.companyName.trim()) e.companyName = "Company name is required.";
    if (!form.email.trim()) e.email = "Email is required.";
    else if (!emailOk(form.email)) e.email = "Enter a valid email.";
    if (!form.phone.trim()) e.phone = "Phone is required.";
    else if (!phoneOk(form.phone)) e.phone = "Enter a valid phone.";
    if (!form.countryCode) e.country = "Country is required.";
    if (!form.stateCode) e.state = "State / Region is required.";
    if (!form.address.trim()) e.address = "Billing address is required.";

    setErrors(e);
    if (Object.keys(e).length) {
      const msg = Object.values(e)
        .map((x) => `• ${x}`)
        .join("\n");
      setAlertMsg(msg);
      return false;
    }
    return true;
  }

  function handleSave() {
    if (!validate()) return;
    onSave({
      personName: form.personName,
      companyName: form.companyName,
      email: form.email,
      phone: form.phone,
      country: form.country,
      countryCode: form.countryCode,
      state: form.state,
      stateCode: form.stateCode,
      address: form.address,
      gstin: form.gstin,
      placeOfSupply: form.placeOfSupply,
    });
  }

  function onCountryChange(e) {
    const code = e.target.value;
    const c = countries.find((x) => x.isoCode === code);
    setForm((prev) => ({
      ...prev,
      countryCode: code,
      country: c?.name || "",
      stateCode: "",
      state: "",
    }));
  }

  function onStateChange(e) {
    const code = e.target.value;
    const s = states.find((x) => x.isoCode === code);
    setForm((prev) => ({
      ...prev,
      stateCode: code,
      state: s?.name || "",
    }));
  }

  return (
    <>
      {/* header bar */}
      <div className="mb-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {initial ? "Edit Customer" : "New Customer"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Fill in your customer&apos;s details. Fields marked * are
              required.
            </p>
          </div>
        </div>
      </div>

      {/* form body */}
      <div className="rounded-2xl border border-slate-200 bg-white px-5 py-5 shadow-sm">
        {/* primary info */}
        <div className="mb-4 border-b border-slate-100 pb-4">
          <h3 className="text-sm font-semibold text-slate-800">
            Primary Information
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Name, company and contact details.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <input
              className={`input ${errors.personName ? "border-red-400" : ""}`}
              placeholder="Customer Name *"
              value={form.personName}
              onChange={(e) =>
                setForm({ ...form, personName: e.target.value })
              }
            />
            {errors.personName && (
              <div className="mt-1 text-xs text-red-500">
                {errors.personName}
              </div>
            )}
          </div>

          <div>
            <input
              className={`input ${
                errors.companyName ? "border-red-400" : ""
              }`}
              placeholder="Company Name *"
              value={form.companyName}
              onChange={(e) =>
                setForm({ ...form, companyName: e.target.value })
              }
            />
            {errors.companyName && (
              <div className="mt-1 text-xs text-red-500">
                {errors.companyName}
              </div>
            )}
          </div>

          <div>
            <input
              className={`input ${errors.email ? "border-red-400" : ""}`}
              placeholder="Email Address *"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            {errors.email && (
              <div className="mt-1 text-xs text-red-500">{errors.email}</div>
            )}
          </div>

          <div>
            <input
              className={`input ${errors.phone ? "border-red-400" : ""}`}
              placeholder="Phone *"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            {errors.phone && (
              <div className="mt-1 text-xs text-red-500">{errors.phone}</div>
            )}
          </div>
        </div>

        {/* address & gst */}
        <div className="mt-6 mb-4 border-b border-slate-100 pb-4">
          <h3 className="text-sm font-semibold text-slate-800">
            Address &amp; Tax Information
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Billing address, country, state and GSTIN.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <select
              className={`input ${errors.country ? "border-red-400" : ""}`}
              value={form.countryCode}
              onChange={onCountryChange}
            >
              <option value="">Country / Region *</option>
              {countries.map((c) => (
                <option key={c.isoCode} value={c.isoCode}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.country && (
              <div className="mt-1 text-xs text-red-500">{errors.country}</div>
            )}
          </div>

          <div>
            <select
              className={`input ${errors.state ? "border-red-400" : ""}`}
              value={form.stateCode}
              onChange={onStateChange}
              disabled={!form.countryCode}
            >
              <option value="">
                {form.countryCode
                  ? "State / Province *"
                  : "Select country first"}
              </option>
              {states.map((s) => (
                <option key={s.isoCode} value={s.isoCode}>
                  {s.name}
                </option>
              ))}
            </select>
            {errors.state && (
              <div className="mt-1 text-xs text-red-500">{errors.state}</div>
            )}
          </div>

          <div className="md:col-span-2">
            <textarea
              className={`input ${errors.address ? "border-red-400" : ""}`}
              placeholder="Billing Address *"
              rows={3}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            {errors.address && (
              <div className="mt-1 text-xs text-red-500">{errors.address}</div>
            )}
          </div>

          <div>
            <input
              className="input"
              placeholder="GSTIN (optional)"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
            />
          </div>

          <div>
            <input
              className="input"
              placeholder="Place Of Supply (optional)"
              value={form.placeOfSupply}
              onChange={(e) =>
                setForm({ ...form, placeOfSupply: e.target.value })
              }
            />
            <div className="mt-1 text-[11px] text-slate-400">
              If empty, invoices will use the customer&apos;s state.
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={handleSave}>
            {initial ? "Save" : "Save"}
          </button>
        </div>
      </div>

      {/* validation popup */}
      <div
        className={`fixed inset-0 z-50 ${
          alertMsg ? "grid" : "hidden"
        } place-items-center p-4`}
      >
        <div
          className="absolute inset-0 bg-black/40"
          onClick={() => setAlertMsg("")}
        />
        <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
          <div className="mb-2 text-base font-semibold">Please fix these</div>
          <div className="whitespace-pre-line text-sm text-slate-700">
            {alertMsg}
          </div>
          <div className="mt-4 flex justify-end">
            <button
              className="btn btn-primary"
              onClick={() => setAlertMsg("")}
            >
              OK
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/* ===================================================================
   MAIN PAGE
   =================================================================== */

export default function Customers() {
  const nav = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const returnTo = params.get("return");

  const current = getCurrentUser();

  const memoizedCurrent = useMemo(
    () => current,
    [current?.username]
  );

  useEffect(() => {
    if (!memoizedCurrent) nav("/signin");
  }, [memoizedCurrent, nav]);

  // ✅ profile state loaded from backend (and localStorage fallback)
  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("auth:profile") || "null");
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!memoizedCurrent) return;

    let cancelled = false;

    (async () => {
      try {
        const p = await getUserProfile(); // async, uses token
        if (!cancelled) setProfile(p || null);
      } catch (err) {
        console.error("Failed to load profile on Customers page:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [memoizedCurrent]);

  // State for pagination (customers)
  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 10,
    totalItems: 0,
    totalPages: 1,
  });

  const [list, setList] = useState([]);
  const [invoices, setInvoices] = useState({
    data: [],
    pagination: {
      currentPage: 1,
      pageSize: 10,
      totalItems: 0,
      totalPages: 1,
    },
  });

  const [mode, setMode] = useState("list");
  const [editing, setEditing] = useState(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [detailTab, setDetailTab] = useState("overview");

  // 🔍 shared search term
  const [q, setQ] = useState("");

  const [loadingServer, setLoadingServer] = useState(false);
  const [serverError, setServerError] = useState(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [success, setSuccess] = useState("");

  // history sort state
  const [historySort, setHistorySort] = useState({
    field: "date",
    dir: "desc",
  });

  // 🔹 Load customers
  const fetchCustomers = useCallback(
    async () => {
      if (!memoizedCurrent || mode !== "list") return;

      setLoadingServer(true);
      setServerError(null);
      try {
        const response = await listCustomers({
          page: pagination.currentPage,
          page_size: pagination.pageSize,
          search: q,
        });

        setList(response.results || []);
        setPagination((prev) => ({
          ...prev,
          currentPage: response.current_page || pagination.currentPage,
          totalPages:
            response.total_pages ||
            Math.ceil((response.count || 0) / pagination.pageSize) ||
            1,
          totalItems: response.count || 0,
        }));
      } catch (err) {
        setServerError(err);
        console.error("Error loading customers:", err);
      } finally {
        setLoadingServer(false);
      }
    },
    [memoizedCurrent, mode, pagination.currentPage, pagination.pageSize, q]
  );

  // 🔹 Load per-customer invoices
  const fetchCustomerInvoices = useCallback(
    async () => {
      if (!selectedCustomerId) return;

      try {
        let orderingField = "date_created";
        if (historySort.field === "amount") orderingField = "total_amount";
        else if (historySort.field === "status") orderingField = "paid";

        const orderingParam =
          (historySort.dir === "desc" ? "-" : "") + orderingField;

        const response = await getCustomerInvoices(selectedCustomerId, {
          page: invoices.pagination.currentPage,
          page_size: invoices.pagination.pageSize,
          ordering: orderingParam,
          search: q,
        });

        const pageSize = response.page_size || invoices.pagination.pageSize;
        const totalItems = response.count || 0;
        const totalPages =
          response.total_pages ||
          Math.ceil(totalItems / (pageSize || 1)) ||
          1;

        setInvoices({
          data: response.results || [],
          pagination: {
            currentPage:
              response.current_page || invoices.pagination.currentPage,
            pageSize,
            totalItems,
            totalPages,
          },
        });
      } catch (err) {
        console.error("Error loading customer invoices:", err);
      }
    },
    [
      selectedCustomerId,
      invoices.pagination.currentPage,
      invoices.pagination.pageSize,
      historySort,
      q,
    ]
  );

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    if (selectedCustomerId && mode === "detail" && detailTab === "history") {
      fetchCustomerInvoices();
    }
  }, [selectedCustomerId, mode, detailTab, fetchCustomerInvoices]);

  // search debounce
  useEffect(() => {
    const timer = setTimeout(() => {
      if (mode === "list") {
        setPagination((prev) => ({ ...prev, currentPage: 1 }));
      } else if (mode === "detail" && detailTab === "history") {
        setInvoices((prev) => ({
          ...prev,
          pagination: { ...prev.pagination, currentPage: 1 },
        }));
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [q, mode, detailTab]);

  const selectedCustomer = useMemo(
    () =>
      (Array.isArray(list) &&
        list.find((c) => c.id === selectedCustomerId)) ||
      null,
    [list, selectedCustomerId]
  );

  const receivablesMap = useMemo(() => {
    const map = {};
    if (!Array.isArray(invoices.data)) return map;
    invoices.data.forEach((inv) => {
      const customerId = inv.customer;
      if (!customerId) return;
      const amount = parseFloat(inv.total_amount || 0) || 0;
      if (!inv.paid) {
        map[customerId] = (map[customerId] || 0) + amount;
      }
    });
    return map;
  }, [invoices.data]);

  const customerInvoices = useMemo(() => {
    if (!selectedCustomer || !Array.isArray(invoices.data)) return [];
    return invoices.data.filter((inv) => inv.customer === selectedCustomer.id);
  }, [selectedCustomer, invoices.data]);

  const historyStats = useMemo(() => {
    if (!Array.isArray(customerInvoices) || customerInvoices.length === 0) {
      return { total: 0, paid: 0, outstanding: 0 };
    }
    let total = 0;
    let paid = 0;
    customerInvoices.forEach((inv) => {
      const amt = parseFloat(inv.total_amount || 0) || 0;
      total += amt;
      if (inv.paid) paid += amt;
    });
    return { total, paid, outstanding: total - paid };
  }, [customerInvoices]);

  /* ---------- handlers ---------- */

  function handleAddClick() {
    setSuccess("");
    setEditing(null);
    setMode("form");
  }

  function handleRowClick(c) {
    setSuccess("");
    setSelectedCustomerId(c.id);
    setDetailTab("overview");
    setMode("detail");
  }

  async function handleDeleteCustomer(c) {
    if (!window.confirm("Delete this customer?")) return;

    setSuccess("");
    try {
      if (c.id && typeof c.id === "number") {
        await deleteCustomer(c.id);
        try {
          await addCustomerHistory(c.id, "deleted", {
            personName: c.personName,
          });
        } catch {}
      }
      setList((prev) =>
        Array.isArray(prev) ? prev.filter((x) => x.id !== c.id) : []
      );
      setSelectedCustomerId(null);
      setMode("list");
      setSuccess("Customer deleted successfully.");
      setTimeout(() => {
        setSuccess("");
      }, 3000);
    } catch (err) {
      console.warn(
        "Delete failed on server, removing locally",
        err?.message || err
      );
      setList((prev) =>
        Array.isArray(prev) ? prev.filter((x) => x.id !== c.id) : []
      );
      setSelectedCustomerId(null);
      setMode("list");
      setSuccess("Customer deleted locally.");
    }
  }

  function downloadHistoryExcel() {
    if (!selectedCustomer || customerInvoices.length === 0) return;

    const rows = customerInvoices.map((inv) => {
      const total = parseFloat(inv.total_amount || 0) || 0;
      const paidAmount = inv.paid ? total : 0;
      const outstanding = total - paidAmount;

      return {
        "Invoice #": inv.invoice_number || "",
        Date: inv.date_created
          ? new Date(inv.date_created).toLocaleDateString()
          : "",
        "Due Date": inv.due_date
          ? new Date(inv.due_date).toLocaleDateString()
          : "",
        "Payment Date": inv.payment_date
          ? new Date(inv.payment_date).toLocaleDateString()
          : "",
        Amount: total,
        "Paid Amount": paidAmount,
        "Outstanding Amount": outstanding,
        Status: inv.paid ? "Paid" : "Pending",
        CGST: inv.cgst || 0,
        SGST: inv.sgst || 0,
        IGST: inv.igst || 0,
        UTGST: inv.utgst || 0,
        Discount: inv.discount || 0,
        Shipping: inv.shipping || 0,
      };
    });

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Invoices");

    const safeName = (selectedCustomer.personName || "customer")
      .toString()
      .replace(/[^a-z0-9-_]+/gi, "_");

    XLSX.writeFile(wb, `${safeName}_invoices.xlsx`);
  }

  const handlePageChange = (page) => {
    setPagination((prev) => ({ ...prev, currentPage: page }));
  };

  const handlePageSizeChange = (pageSize) => {
    setPagination((prev) => ({
      ...prev,
      pageSize,
      currentPage: 1,
    }));
  };

  const handleInvoicesPageChange = (page) => {
    setInvoices((prev) => ({
      ...prev,
      pagination: { ...prev.pagination, currentPage: page },
    }));
  };

  const handleInvoicesPageSizeChange = (pageSize) => {
    setInvoices((prev) => {
      const totalPages =
        prev.pagination.totalItems > 0
          ? Math.ceil(prev.pagination.totalItems / pageSize)
          : 1;
      return {
        ...prev,
        pagination: {
          ...prev.pagination,
          pageSize,
          currentPage: Math.min(prev.pagination.currentPage, totalPages),
          totalPages,
        },
      };
    });
  };

  /* ---------------- RENDER ---------------- */

  const searchPlaceholder =
    mode === "list"
      ? "Search customers…"
      : mode === "detail" && detailTab === "history"
      ? "Search in customer invoices…"
      : "Search on this page…";

  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar
        menuOpen={sidebarOpen}
        onHamburger={() => setSidebarOpen((s) => !s)}
        rightSlot={
          <AvatarMenu
            profile={profile}
            // ✅ same behaviour as Home: always go to profile page
            onEdit={() => nav("/profile")}
              onHistory={() => nav("/history")}  
            onLogout={async () => {
              await logout();
              nav("/signin");
            }}
          />
        }
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder={searchPlaceholder}
      />
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <main className="pt-16 md:pl-60 px-4 pb-10">
        {/* top header */}
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-xl font-semibold text-slate-900">
            {mode === "list"
              ? "All Customers"
              : mode === "form"
              ? editing
                ? "Edit Customer"
                : "New Customer"
              : "Customer Details"}
          </h1>
          <div className="flex gap-2">
            {returnTo && mode === "list" && (
              <button className="btn" onClick={() => nav(returnTo)}>
                ← Back to Invoice
              </button>
            )}
            {mode === "list" && (
              <button className="btn btn-primary" onClick={handleAddClick}>
                + New
              </button>
            )}
            {mode !== "list" && (
              <button className="btn" onClick={() => setMode("list")}>
                Back to List
              </button>
            )}
          </div>
        </div>

        {/* success banner */}
        {success && (
          <div className="mb-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">
            {success}
          </div>
        )}

        {/* LIST VIEW */}
        {mode === "list" && (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="px-5 py-4 md:px-6 md:py-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    All Customers
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {pagination.totalItems} customer(s) total • Page{" "}
                    {pagination.currentPage} of {pagination.totalPages}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white w-full">
                <table className="min-w-[900px] w-full text-xs md:text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3 text-left font-medium">Name</th>
                      <th className="px-5 py-3 text-left font-medium">
                        Company Name
                      </th>
                      <th className="px-5 py-3 text-left font-medium">Email</th>
                      <th className="px-5 py-3 text-left font-medium">
                        Work Phone
                      </th>
                      <th className="px-5 py-3 text-right font-medium">
                        Receivables (BCY)
                      </th>
                      <th className="px-5 py-3 text-right font-medium">
                        Unused Credits (BCY)
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {loadingServer ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-5 py-6 text-center text-sm text-slate-500"
                        >
                          Loading...
                        </td>
                      </tr>
                    ) : !Array.isArray(list) || list.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-5 py-6 text-center text-sm text-slate-500"
                        >
                          {q
                            ? "No customers found for your search."
                            : "No customers found."}
                        </td>
                      </tr>
                    ) : (
                      list.map((c) => {
                        const receivable = receivablesMap[c.id] || 0;
                        return (
                          <tr
                            key={c.id ?? c._localId ?? uid()}
                            className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                            onClick={() => handleRowClick(c)}
                          >
                            <td className="px-5 py-2 text-slate-800">
                              {c.personName || "—"}
                            </td>
                            <td className="px-5 py-2 text-slate-700">
                              {c.companyName || "—"}
                            </td>
                            <td className="px-5 py-2 text-slate-600">
                              {c.email || "—"}
                            </td>
                            <td className="px-5 py-2 text-slate-600">
                              {c.phone || "—"}
                            </td>
                            <td className="px-5 py-2 text-right text-slate-900">
                              {receivable ? fmt(receivable, "INR") : "₹0.00"}
                            </td>
                            <td className="px-5 py-2 text-right text-slate-500">
                              ₹0.00
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <Pagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              onPageChange={handlePageChange}
              pageSize={pagination.pageSize}
              onPageSizeChange={handlePageSizeChange}
              totalItems={pagination.totalItems}
            />
          </div>
        )}

        {/* FORM VIEW */}
        {mode === "form" && (
          <CustomerFormPage
            initial={editing}
            onCancel={() => setMode("list")}
            onSave={async (val) => {
              setSuccess("");
              let newCustomer;
              try {
                if (editing) {
                  if (editing.id && typeof editing.id === "number") {
                    const updated = await updateCustomer(editing.id, val);
                    setList((prev) =>
                      Array.isArray(prev)
                        ? prev.map((x) => (x.id === editing.id ? updated : x))
                        : [updated]
                    );
                    newCustomer = updated;
                    try {
                      await addCustomerHistory(updated.id, "updated", {
                        changed: "fields updated",
                      });
                    } catch {}
                  } else {
                    const merged = { ...editing, ...val };
                    setList((prev) =>
                      Array.isArray(prev)
                        ? prev.map((x) => (x.id === editing.id ? merged : x))
                        : [merged]
                    );
                    newCustomer = merged;
                  }
                } else {
                  try {
                    const created = await createCustomer(val);
                    setList((prev) =>
                      Array.isArray(prev) ? [created, ...prev] : [created]
                    );
                    newCustomer = created;
                    try {
                      await addCustomerHistory(created.id, "created", {
                        personName: created.personName,
                      });
                    } catch {}
                  } catch (e) {
                    console.warn(
                      "Create customer failed on server, saving locally",
                      e?.message || e
                    );
                    newCustomer = { id: uid(), ...val };
                    setList((prev) =>
                      Array.isArray(prev)
                        ? [newCustomer, ...prev]
                        : [newCustomer]
                    );
                  }
                }

                if (returnTo) {
                  const u = getCurrentUser();
                  if (u?.username && newCustomer) {
                    localStorage.setItem(
                      `selectBack:${u.username}`,
                      JSON.stringify({
                        personName: newCustomer.personName,
                        companyName: newCustomer.companyName,
                        email: newCustomer.email,
                        phone: newCustomer.phone,
                        gstin: newCustomer.gstin,
                        country: newCustomer.country,
                        state: newCustomer.state,
                        address: newCustomer.address,
                        placeOfSupply: newCustomer.placeOfSupply || "",
                      })
                    );
                  }
                  nav(returnTo);
                  return;
                }

                setSelectedCustomerId(newCustomer?.id || null);
                setDetailTab("overview");
                setMode("detail");

                setSuccess(
                  editing
                    ? "Customer updated successfully."
                    : "Customer added successfully."
                );

                setTimeout(() => {
                  setSuccess("");
                }, 3000);
              } catch (err) {
                console.error("Failed saving customer:", err);
                alert("Failed to save customer. See console for details.");
              }
            }}
          />
        )}

        {/* DETAIL VIEW */}
        {mode === "detail" && selectedCustomer && (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            {/* header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <div className="text-base font-semibold text-slate-900">
                  {selectedCustomer.personName || "Unnamed customer"}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {selectedCustomer.companyName || "—"}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  className="btn"
                  onClick={() => {
                    setEditing(selectedCustomer);
                    setMode("form");
                  }}
                >
                  Edit
                </button>
                <button
                  className="btn btn-danger"
                  onClick={() => handleDeleteCustomer(selectedCustomer)}
                >
                  Delete
                </button>
              </div>
            </div>

            {/* tabs */}
            <div className="border-b border-slate-200 px-5 pt-3">
              <div className="flex gap-4 text-xs">
                <button
                  className={`pb-2 ${
                    detailTab === "overview"
                      ? "border-b-2 border-blue-600 font-medium text-blue-600"
                      : "text-slate-500"
                  }`}
                  onClick={() => setDetailTab("overview")}
                >
                  Overview
                </button>
                <button
                  className={`pb-2 ${
                    detailTab === "history"
                      ? "border-b-2 border-blue-600 font-medium text-blue-600"
                      : "text-slate-500"
                  }`}
                  onClick={() => setDetailTab("history")}
                >
                  History
                </button>
              </div>
            </div>

            {/* Overview tab */}
            {detailTab === "overview" && (
              <div className="grid gap-5 px-5 py-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1.1fr)] text-xs md:text-sm">
                {/* left */}
                <div className="space-y-4">
                  <section className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Address
                    </div>
                    {selectedCustomer.address ? (
                      <>
                        <p className="whitespace-pre-line text-slate-800">
                          {selectedCustomer.address}
                        </p>
                        {(selectedCustomer.state ||
                          selectedCustomer.country) && (
                          <p className="mt-2 text-[11px] text-slate-500">
                            {selectedCustomer.state || ""}
                            {selectedCustomer.state &&
                            selectedCustomer.country
                              ? ", "
                              : ""}
                            {selectedCustomer.country || ""}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-slate-400">
                        No billing address. Click Edit to add one.
                      </p>
                    )}
                  </section>

                  <section className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Other details
                    </div>
                    <div className="space-y-1 text-slate-700">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Email</span>
                        <span>{selectedCustomer.email || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Phone</span>
                        <span>{selectedCustomer.phone || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">GSTIN</span>
                        <span>{selectedCustomer.gstin || "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Place of Supply</span>
                        <span>
                          {selectedCustomer.placeOfSupply ||
                            selectedCustomer.state ||
                            "—"}
                        </span>
                      </div>
                    </div>
                  </section>
                </div>

                {/* right */}
                <div className="space-y-4">
                  <section className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Receivables
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Currency</span>
                        <span className="font-medium text-slate-800">INR</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">
                          Outstanding Receivables
                        </span>
                        <span className="font-semibold text-slate-900">
                          {fmt(
                            receivablesMap[selectedCustomer.id] || 0,
                            "INR"
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Unused Credits</span>
                        <span className="text-slate-700">₹0.00</span>
                      </div>
                    </div>
                  </section>

                  <section className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3">
                    <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Invoice summary
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-[11px] md:text-xs">
                      <div className="rounded-xl bg-white px-3 py-2 shadow-sm">
                        <div className="text-slate-500">Invoices (this page)</div>
                        <div className="mt-1 text-sm font-semibold text-slate-900">
                          {customerInvoices.length}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white px-3 py-2 shadow-sm">
                        <div className="text-slate-500">Paid (this page)</div>
                        <div className="mt-1 text-sm font-semibold text-emerald-700">
                          {fmt(historyStats.paid, "INR")}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white px-3 py-2 shadow-sm">
                        <div className="text-slate-500">
                          Outstanding (this page)
                        </div>
                        <div className="mt-1 text-sm font-semibold text-amber-700">
                          {fmt(historyStats.outstanding, "INR")}
                        </div>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-slate-500">
                      * Based on invoices in the current page for this customer.
                    </p>
                  </section>
                </div>
              </div>
            )}

            {/* History tab */}
            {detailTab === "history" && (
              <>
                <div className="px-5 py-5 text-xs md:text-sm">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Invoice history
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {invoices.pagination.totalItems === 0
                          ? "No invoices recorded for this customer yet."
                          : `${invoices.pagination.totalItems} invoice(s) total for this customer • Page ${invoices.pagination.currentPage} of ${invoices.pagination.totalPages}`}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                      {invoices.pagination.totalItems > 0 && (
                        <>
                          <div className="flex items-center gap-2 text-[11px] mr-2">
                            <span className="text-slate-500">Sort </span>
                            <select
                              className="input h-8 w-28 text-[11px]"
                              value={historySort.field}
                              onChange={(e) =>
                                setHistorySort((prev) => ({
                                  ...prev,
                                  field: e.target.value,
                                }))
                              }
                            >
                              <option value="date">Date</option>
                              <option value="amount">Amount</option>
                              <option value="status">Status</option>
                            </select>
                            <button
                              className="btn h-8 px-2 text-[11px]"
                              onClick={() =>
                                setHistorySort((prev) => ({
                                  ...prev,
                                  dir: prev.dir === "asc" ? "desc" : "asc",
                                }))
                              }
                              title={
                                historySort.dir === "asc"
                                  ? "Ascending order"
                                  : "Descending order"
                              }
                            >
                              {historySort.dir === "asc" ? "ASC" : "DESC"}
                            </button>
                          </div>

                          <div className="flex flex-wrap gap-2 text-[11px] mr-2">
                            <div className="rounded-full bg-slate-100 px-3 py-1 text-slate-700">
                              Total (page):{" "}
                              <span className="font-semibold">
                                {fmt(historyStats.total, "INR")}
                              </span>
                            </div>
                            <div className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                              Paid (page):{" "}
                              <span className="font-semibold">
                                {fmt(historyStats.paid, "INR")}
                              </span>
                            </div>
                            <div className="rounded-full bg-amber-50 px-3 py-1 text-amber-700">
                              Outstanding (page):{" "}
                              <span className="font-semibold">
                                {fmt(historyStats.outstanding, "INR")}
                              </span>
                            </div>
                          </div>

                          <button
                            className="btn btn-primary text-[11px] h-8"
                            onClick={downloadHistoryExcel}
                          >
                            Download Excel
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {invoices.pagination.totalItems === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-slate-500">
                      No invoices recorded for this customer yet.
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <table className="min-w-full text-xs md:text-sm">
                          <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                            <tr>
                              <th className="px-4 py-2 text-left font-medium">
                                Date
                              </th>
                              <th className="px-4 py-2 text-left font-medium">
                                Invoice #
                              </th>
                              <th className="px-4 py-2 text-left font-medium">
                                Due date
                              </th>
                              <th className="px-4 py-2 text-right font-medium">
                                Amount
                              </th>
                              <th className="px-4 py-2 text-right font-medium">
                                Paid
                              </th>
                              <th className="px-4 py-2 text-right font-medium">
                                Outstanding
                              </th>
                              <th className="px-4 py-2 text-right font-medium">
                                Status
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {customerInvoices.map((inv) => {
                              const issueDate = inv.date_created
                                ? new Date(
                                    inv.date_created
                                  ).toLocaleDateString()
                                : "—";
                              const dueDate = inv.due_date
                                ? new Date(inv.due_date).toLocaleDateString()
                                : "—";
                              const total =
                                parseFloat(inv.total_amount || 0) || 0;
                              const paidAmount = inv.paid ? total : 0;
                              const outstanding = total - paidAmount;

                              return (
                                <tr
                                  key={inv.id}
                                  className="cursor-pointer border-t border-slate-100 hover:bg-slate-50"
                                  onClick={() => nav(`/invoice/${inv.id}`)}
                                >
                                  <td className="px-4 py-2 text-slate-700">
                                    {issueDate}
                                  </td>
                                  <td className="px-4 py-2 text-slate-700">
                                    {inv.invoice_number || "—"}
                                  </td>
                                  <td className="px-4 py-2 text-slate-700">
                                    {dueDate}
                                  </td>
                                  <td className="px-4 py-2 text-right text-slate-900">
                                    {fmt(total, "INR")}
                                  </td>
                                  <td className="px-4 py-2 text-right text-slate-900">
                                    {fmt(paidAmount, "INR")}
                                  </td>
                                  <td className="px-4 py-2 text-right text-slate-900">
                                    {fmt(outstanding, "INR")}
                                  </td>
                                  <td className="px-4 py-2 text-right">
                                    {inv.paid ? (
                                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                        Paid
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                        Pending
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>

                {invoices.pagination.totalPages > 1 && (
                  <Pagination
                    currentPage={invoices.pagination.currentPage}
                    totalPages={invoices.pagination.totalPages}
                    onPageChange={handleInvoicesPageChange}
                    pageSize={invoices.pagination.pageSize}
                    onPageSizeChange={handleInvoicesPageSizeChange}
                    totalItems={invoices.pagination.totalItems}
                    showInfo={false}
                  />
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
