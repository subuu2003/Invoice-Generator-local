// src/pages/Customers.jsx
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { FiPlusCircle, FiUsers } from "react-icons/fi"; // ADD THIS LINE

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

import { deleteInvoice } from "../services/invoices";

import * as XLSX from "xlsx";

import CustomerHistoryModal from "../components/modals/CustomerHistoryModal";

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
      <div className="mb-4 rounded-2xl border border-gray-200 bg-white px-5 py-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              {initial ? "Edit Customer" : "New Customer"}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Fill in your customer's details. Fields marked * are required.
            </p>
          </div>
        </div>
      </div>

      {/* form body */}
      <div className="rounded-2xl border border-gray-200 bg-white px-5 py-5 shadow-sm">
        {/* primary info */}
        <div className="mb-4 border-b border-gray-100 pb-4">
          <h3 className="text-sm font-semibold text-gray-800">
            Primary Information
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            Name, company and contact details.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Customer Name *
            </label>
            <input
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.personName ? "border-red-400" : "border-gray-300"}`}
              placeholder="Enter customer name"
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
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Company Name *
            </label>
            <input
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.companyName ? "border-red-400" : "border-gray-300"}`}
              placeholder="Enter company name"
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
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Email Address *
            </label>
            <input
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.email ? "border-red-400" : "border-gray-300"}`}
              placeholder="email@example.com"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            {errors.email && (
              <div className="mt-1 text-xs text-red-500">{errors.email}</div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Phone *
            </label>
            <input
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.phone ? "border-red-400" : "border-gray-300"}`}
              placeholder="+1 234 567 8900"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            {errors.phone && (
              <div className="mt-1 text-xs text-red-500">{errors.phone}</div>
            )}
          </div>
        </div>

        {/* address & gst */}
        <div className="mt-6 mb-4 border-b border-gray-100 pb-4">
          <h3 className="text-sm font-semibold text-gray-800">
            Address & Tax Information
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            Billing address, country, state and GSTIN.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Country / Region *
            </label>
            <select
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.country ? "border-red-400" : "border-gray-300"}`}
              value={form.countryCode}
              onChange={onCountryChange}
            >
              <option value="">Select Country</option>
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
            <label className="mb-1 block text-xs font-medium text-gray-700">
              State / Province *
            </label>
            <select
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.state ? "border-red-400" : "border-gray-300"}`}
              value={form.stateCode}
              onChange={onStateChange}
              disabled={!form.countryCode}
            >
              <option value="">
                {form.countryCode
                  ? "Select State"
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
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Billing Address *
            </label>
            <textarea
              className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${errors.address ? "border-red-400" : "border-gray-300"}`}
              placeholder="Enter full billing address"
              rows={3}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            {errors.address && (
              <div className="mt-1 text-xs text-red-500">{errors.address}</div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
              GSTIN (optional)
            </label>
            <input
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter GSTIN number"
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value })}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
              Place Of Supply (optional)
            </label>
            <input
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="State for supply"
              value={form.placeOfSupply}
              onChange={(e) =>
                setForm({ ...form, placeOfSupply: e.target.value })
              }
            />
            <div className="mt-1 text-xs text-gray-400">
              If empty, invoices will use the customer's state.
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2 border-t border-gray-100 pt-4">
          <button className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors duration-200" onClick={onCancel}>
            Cancel
          </button>
          <button className="rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-2 text-sm font-medium text-white hover:from-blue-700 hover:to-blue-800 transition-all duration-200 shadow-sm hover:shadow" onClick={handleSave}>
            {initial ? "Save Changes" : "Create Customer"}
          </button>
        </div>
      </div>

      {/* validation popup */}
      <div
        className={`fixed inset-0 z-50 ${alertMsg ? "grid" : "hidden"} place-items-center p-4`}
      >
        <div
          className="absolute inset-0 bg-black/40"
          onClick={() => setAlertMsg("")}
        />
        <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
          <div className="mb-2 text-base font-semibold text-gray-900">Please fix these errors</div>
          <div className="whitespace-pre-line text-sm text-gray-700">
            {alertMsg}
          </div>
          <div className="mt-4 flex justify-end">
            <button
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors duration-200"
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
    async (opts = {}) => {
      if (!selectedCustomerId) return;

      try {
        let orderingField = "date_created";
        if (historySort.field === "amount") orderingField = "total_amount";
        else if (historySort.field === "status") orderingField = "paid";

        const orderingParam =
          (historySort.dir === "desc" ? "-" : "") + orderingField;

        const page = opts.page ?? invoices.pagination.currentPage ?? 1;
        const page_size = opts.page_size ?? invoices.pagination.pageSize ?? 10;

        const response = await getCustomerInvoices(selectedCustomerId, {
          page,
          page_size,
          ordering: orderingParam,
          search: q,
          ...opts,
        });

        const pageSize = response.page_size || page_size;
        const totalItems = response.count || 0;
        const totalPages =
          response.total_pages ||
          Math.ceil(totalItems / (pageSize || 1)) ||
          1;

        setInvoices({
          data: response.results || [],
          pagination: {
            currentPage:
              response.current_page || page || invoices.pagination.currentPage,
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
    if (mode === "detail" && selectedCustomerId) {
      setInvoices((prev) => ({
        ...prev,
        pagination: { ...prev.pagination, currentPage: 1 },
        data: [],
      }));
      fetchCustomerInvoices({ page: 1 });
    }
  }, [mode, selectedCustomerId, fetchCustomerInvoices]);

  useEffect(() => {
    if (selectedCustomerId && mode === "detail" && detailTab === "history") {
      fetchCustomerInvoices();
    }
  }, [selectedCustomerId, mode, detailTab, fetchCustomerInvoices]);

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

  const historyStats = useMemo(() => {
    if (!Array.isArray(invoices.data) || invoices.data.length === 0) {
      return { total: 0, paid: 0, outstanding: 0, count: 0 };
    }
    let total = 0;
    let paid = 0;
    invoices.data.forEach((inv) => {
      const amt = parseFloat(inv.total_amount || 0) || 0;
      total += amt;
      if (inv.paid) paid += amt;
    });
    return { total, paid, outstanding: total - paid, count: invoices.data.length };
  }, [invoices.data]);

  /* ---------- handlers ---------- */

  function handleAddClick() {
    setSuccess("");
    setEditing(null);
    setMode("form");
  }

  function handleRowClick(c) {
    setSuccess("");
    setInvoices((prev) => ({
      ...prev,
      pagination: { ...prev.pagination, currentPage: 1 },
      data: [],
    }));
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
    if (!selectedCustomer || invoices.data.length === 0) return;

    const rows = invoices.data.map((inv) => {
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
    fetchCustomerInvoices({ page });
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
    fetchCustomerInvoices({ page: 1, page_size: pageSize });
  };

  /* ---------------- RENDER ---------------- */

  const searchPlaceholder =
    mode === "list"
      ? "Search customers…"
      : mode === "detail" && detailTab === "history"
      ? "Search in customer invoices…"
      : "Search on this page…";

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

      <main className="pt-20 md:pl-64 px-4 md:px-6 pb-12">
        {/* top header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-gray-800">
              {mode === "list"
                ? "Customers"
                : mode === "form"
                ? editing
                  ? "Edit Customer"
                  : "New Customer"
                : selectedCustomer?.personName || "Customer Details"}
            </h1>
            <p className="mt-1 text-sm text-gray-600">
              {mode === "list"
                ? "Manage your customer database"
                : mode === "form"
                ? "Add or edit customer information"
                : "View customer details and history"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {returnTo && mode === "list" && (
              <button 
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors duration-200"
                onClick={() => nav(returnTo)}
              >
                ← Back to Invoice
              </button>
            )}
            {mode === "list" && (
              <button 
                className="px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl transition-all duration-200 flex items-center gap-2 shadow-lg hover:shadow-xl"
                onClick={handleAddClick}
              >
                <FiPlusCircle className="w-4 h-4" /> New Customer
              </button>
            )}
            {mode !== "list" && (
              <button 
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors duration-200"
                onClick={() => setMode("list")}
              >
                ← Back to List
              </button>
            )}
          </div>
        </div>

        {/* success banner */}
        {success && (
          <div className="mb-6 rounded-xl bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            {success}
          </div>
        )}

        {/* LIST VIEW */}
        {mode === "list" && (
          <div className="rounded-2xl border border-gray-200 bg-white shadow-lg">
            <div className="px-5 md:px-6 py-4 md:py-5">
              <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-base font-semibold text-gray-900">
                    All Customers
                  </div>
                  <div className="mt-1 text-sm text-gray-500">
                    Showing {pagination.totalItems} customer{pagination.totalItems !== 1 ? 's' : ''} • Page{" "}
                    {pagination.currentPage} of {pagination.totalPages}
                  </div>
                </div>
              </div>

              {/* Mobile Cards View */}
              <div className="md:hidden space-y-3 mb-4">
                {loadingServer ? (
                  <div className="text-center py-8">
                    <div className="w-8 h-8 mx-auto mb-3 rounded-full border-4 border-gray-200 border-t-blue-600 animate-spin"></div>
                    <div className="text-sm text-gray-600">Loading customers...</div>
                  </div>
                ) : !Array.isArray(list) || list.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-8 text-center">
                    <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gray-100 flex items-center justify-center">
                      <FiUsers className="w-6 h-6 text-gray-400" />
                    </div>
                    <div className="text-gray-700 font-medium mb-1">
                      {q ? "No matches found" : "No customers yet"}
                    </div>
                    <div className="text-sm text-gray-500">
                      {q ? "Try a different search term" : "Create your first customer to get started"}
                    </div>
                    {!q && (
                      <button 
                        className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-200"
                        onClick={handleAddClick}
                      >
                        Add First Customer
                      </button>
                    )}
                  </div>
                ) : (
                  list.map((c) => (
                    <div 
                      key={c.id ?? c._localId ?? uid()} 
                      className="border border-gray-200 rounded-xl p-4 bg-white cursor-pointer hover:bg-gray-50 transition-colors duration-200"
                      onClick={() => handleRowClick(c)}
                    >
                      {/* Avatar and Name */}
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-100 to-blue-50 flex items-center justify-center text-blue-600 font-semibold">
                          {c.personName?.charAt(0)?.toUpperCase() || "C"}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-gray-900 truncate">
                            {c.personName || "—"}
                          </div>
                          <div className="text-sm text-gray-500 mt-0.5 truncate">
                            {c.companyName || "—"}
                          </div>
                        </div>
                      </div>
                      
                      {/* Contact Details */}
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2">
                          <div className="w-5 text-gray-400">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                          </div>
                          <div className="text-gray-600 truncate">{c.email || "—"}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-5 text-gray-400">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                            </svg>
                          </div>
                          <div className="text-gray-600">{c.phone || "—"}</div>
                        </div>
                      </div>
                      
                      {/* Action Hint */}
                      <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                        <div className="text-gray-500">Tap to view details</div>
                        <div className="text-gray-400">→</div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table View */}
              <div className="hidden md:block overflow-x-auto rounded-xl border border-gray-200 bg-white w-full">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Customer</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Company</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Email</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Phone</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Location</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-200">
                    {loadingServer ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-8 text-center">
                          <div className="flex justify-center">
                            <div className="w-8 h-8 rounded-full border-4 border-gray-200 border-t-blue-600 animate-spin"></div>
                          </div>
                          <div className="mt-2 text-sm text-gray-600">Loading customers...</div>
                        </td>
                      </tr>
                    ) : !Array.isArray(list) || list.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center">
                          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                            <FiUsers className="w-8 h-8 text-gray-400" />
                          </div>
                          <div className="text-gray-700 font-medium mb-2">
                            {q ? "No matches found" : "No customers yet"}
                          </div>
                          <div className="text-sm text-gray-500 mb-4">
                            {q ? "Try a different search term" : "Create your first customer to get started"}
                          </div>
                          {!q && (
                            <button 
                              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors duration-200"
                              onClick={handleAddClick}
                            >
                              Add First Customer
                            </button>
                          )}
                        </td>
                      </tr>
                    ) : (
                      list.map((c) => {
                        return (
                          <tr
                            key={c.id ?? c._localId ?? uid()}
                            className="hover:bg-gray-50/50 transition-colors duration-150"
                          >
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-100 to-blue-50 flex items-center justify-center text-blue-600 font-semibold text-sm">
                                  {c.personName?.charAt(0)?.toUpperCase() || "C"}
                                </div>
                                <div>
                                  <div className="font-medium text-gray-900">
                                    {c.personName || "—"}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-gray-700">
                              {c.companyName || "—"}
                            </td>
                            <td className="px-6 py-4 text-gray-600">
                              {c.email || "—"}
                            </td>
                            <td className="px-6 py-4 text-gray-600">
                              {c.phone || "—"}
                            </td>
                            <td className="px-6 py-4 text-gray-600">
                              {c.state ? `${c.state}, ` : ""}{c.country || "—"}
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <button
                                  className="px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200"
                                  onClick={() => handleRowClick(c)}
                                >
                                  View
                                </button>
                                <button
                                  className="px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors duration-200"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteCustomer(c);
                                  }}
                                >
                                  Delete
                                </button>
                              </div>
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
          <div className="rounded-2xl border border-gray-200 bg-white shadow-lg overflow-hidden">
            {/* header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 px-5 py-5 md:px-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-r from-blue-100 to-blue-50 flex items-center justify-center text-blue-600 font-semibold text-lg">
                  {selectedCustomer.personName?.charAt(0)?.toUpperCase() || "C"}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900">
                    {selectedCustomer.personName || "Unnamed customer"}
                  </h2>
                  <p className="text-sm text-gray-600">
                    {selectedCustomer.companyName || "—"} • {selectedCustomer.email || "No email"}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  className="px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200"
                  onClick={() => {
                    setEditing(selectedCustomer);
                    setMode("form");
                  }}
                >
                  Edit
                </button>
                <button
                  className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors duration-200"
                  onClick={() => handleDeleteCustomer(selectedCustomer)}
                >
                  Delete
                </button>
              </div>
            </div>

            {/* tabs */}
            <div className="border-b border-gray-200 px-5 pt-4">
              <div className="flex gap-6">
                <button
                  className={`pb-3 text-sm font-medium ${detailTab === "overview"
                      ? "text-blue-600 border-b-2 border-blue-600"
                      : "text-gray-500 hover:text-gray-700"
                    }`}
                  onClick={() => {
                    setDetailTab("overview");
                  }}
                >
                  Overview
                </button>
                <button
                  className={`pb-3 text-sm font-medium ${detailTab === "history"
                      ? "text-blue-600 border-b-2 border-blue-600"
                      : "text-gray-500 hover:text-gray-700"
                    }`}
                  onClick={() => {
                    setDetailTab("history");
                    fetchCustomerInvoices({ page: invoices.pagination.currentPage });
                  }}
                >
                  History
                </button>
              </div>
            </div>

            {/* Overview tab */}
            {detailTab === "overview" && (
              <div className="p-5 md:p-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left column (spans 2) */}
                  <div className="lg:col-span-2 space-y-6">
                    {/* Address card */}
                    <div className="rounded-xl border border-gray-200 bg-white p-5">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
                          <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900">Address Information</h3>
                      </div>
                      <div className="text-sm text-gray-800 leading-relaxed">
                        {selectedCustomer.address || "No address provided"}
                      </div>
                      <div className="mt-3 text-sm text-gray-600">
                        {selectedCustomer.state && `${selectedCustomer.state}, `}{selectedCustomer.country || ""}
                      </div>
                    </div>

                    {/* Contact details card */}
                    <div className="rounded-xl border border-gray-200 bg-white p-5">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-lg bg-purple-50 flex items-center justify-center">
                          <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900">Contact Details</h3>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <div className="text-xs font-medium text-gray-500 mb-1">Email</div>
                          <div className="text-sm text-gray-800 truncate">{selectedCustomer.email || "—"}</div>
                        </div>
                        <div>
                          <div className="text-xs font-medium text-gray-500 mb-1">Phone</div>
                          <div className="text-sm text-gray-800">{selectedCustomer.phone || "—"}</div>
                        </div>
                        <div>
                          <div className="text-xs font-medium text-gray-500 mb-1">GSTIN</div>
                          <div className="text-sm text-gray-800">{selectedCustomer.gstin || "—"}</div>
                        </div>
                        <div>
                          <div className="text-xs font-medium text-gray-500 mb-1">Place of Supply</div>
                          <div className="text-sm text-gray-800">{selectedCustomer.placeOfSupply || selectedCustomer.state || "—"}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right column (receivables + invoice summary) */}
                  <div className="space-y-6">
                    {/* Receivables card */}
                    <div className="rounded-xl border border-gray-200 bg-white p-5">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center">
                          <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900">Receivables</h3>
                      </div>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <div className="text-sm text-gray-600">Currency</div>
                          <div className="text-sm font-medium text-gray-900">{selectedCustomer.currency || "INR"}</div>
                        </div>
                        <div className="flex justify-between items-center">
                          <div className="text-sm text-gray-600">Outstanding</div>
                          <div className="text-sm font-medium text-red-600">{fmt(historyStats.outstanding || 0, selectedCustomer.currency || "INR")}</div>
                        </div>
                        <div className="flex justify-between items-center">
                          <div className="text-sm text-gray-600">Unused Credits</div>
                          <div className="text-sm font-medium text-gray-900">0</div>
                        </div>
                      </div>
                    </div>

                    {/* Invoice Summary card */}
                    <div className="rounded-xl border border-gray-200 bg-white p-5">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center">
                          <svg className="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                          </svg>
                        </div>
                        <h3 className="text-lg font-semibold text-gray-900">Invoice Summary</h3>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-lg bg-gray-50 p-3 text-center">
                          <div className="text-xs text-gray-600">Invoices</div>
                          <div className="text-lg font-bold text-gray-900 mt-1">{historyStats.count || 0}</div>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-3 text-center">
                          <div className="text-xs text-gray-600">Paid</div>
                          <div className="text-lg font-bold text-green-600 mt-1">{fmt(historyStats.paid || 0, selectedCustomer.currency || "INR")}</div>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-3 text-center">
                          <div className="text-xs text-gray-600">Outstanding</div>
                          <div className="text-lg font-bold text-red-600 mt-1">{fmt(historyStats.outstanding || 0, selectedCustomer.currency || "INR")}</div>
                        </div>
                      </div>
                      <div className="mt-3 text-xs text-gray-400">
                        * Based on invoices in the current page for this customer.
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* History tab */}
            {detailTab === "history" && (
              <CustomerHistoryModal
                customer={selectedCustomer}
                invoices={invoices}
                customerInvoices={invoices.data.filter((inv) => inv.customer === selectedCustomer.id)}
                historySort={historySort}
                setHistorySort={setHistorySort}
                onRefresh={() => fetchCustomerInvoices()}
                onDeleteInvoice={async (invoiceId) => {
                  if (!invoiceId) return;
                  if (!window.confirm("Delete this invoice permanently?")) return;
                  try {
                    await deleteInvoice(invoiceId);
                    await fetchCustomerInvoices();
                    return true;
                  } catch (err) {
                    console.error("Failed to delete invoice:", err);
                    alert("Failed to delete invoice.");
                    return false;
                  }
                }}
                onExportCSV={(inv) => {
                  const rows = [
                    ["Invoice Number", inv.invoice_number || inv.number || `#${inv.id}`],
                    ["Client", inv.customer_name || inv.customer || ""],
                    ["Date", inv.date_created ? new Date(inv.date_created).toLocaleString() : ""],
                    [],
                    ["Subtotal", inv.subtotal || inv.subtotal || 0],
                    ["Discount", inv.discount || inv.discount || 0],
                    ["Shipping", inv.shipping || inv.shipping || 0],
                    ["CGST", inv.cgst || 0],
                    ["SGST", inv.sgst || 0],
                    ["IGST", inv.igst || 0],
                    ["UTGST", inv.utgst || 0],
                    ["Total", inv.total_amount || inv.total || 0],
                    ["Paid Amount", inv.paid_amount || 0],
                    ["Outstanding Amount", inv.outstanding_amount || 0],
                    [],
                    ["Items:"],
                    ["#", "Item", "Qty", "Price", "Line Total"],
                  ];

                  (inv.items || []).forEach((it, idx) => {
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
                  const name = inv.invoice_number || `invoice_${inv.id}`;
                  a.download = `${name}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                onNavigate={(path) => nav(path)}
                fmt={fmt}
                downloadHistoryExcel={downloadHistoryExcel}
                onPageChange={handleInvoicesPageChange}
                onPageSizeChange={handleInvoicesPageSizeChange}
                fetchCustomerInvoices={fetchCustomerInvoices}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}