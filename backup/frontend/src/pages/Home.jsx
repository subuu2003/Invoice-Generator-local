// src/pages/Home.jsx
import React, { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  FiFileText,
  FiUsers,
  FiPlusCircle,
  FiUserPlus,
  FiList,
  FiActivity,
} from "react-icons/fi";

import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";

import { getCurrentUser, logoutLocal } from "../lib/auth";
import { fmt } from "../lib/helpers";

import {
  getMyProfile,
  getInvoices,
  getCustomers,
  getPayments,
} from "../api/profileApi";

/* ---------------- Helpers ---------------- */

// Fix browser date parsing issues for "YYYY-MM-DD" coming from Django
function normalizeDate(value) {
  if (!value) return null;
  const d = new Date(value + "T00:00:00");
  return isNaN(d.getTime()) ? null : d;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// Normalize API list responses (array OR {results: [...]})
function asArray(data) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

// Helper to get paid/outstanding with graceful fallback (for old data)
function extractAmounts(inv) {
  const total = parseFloat(inv.total_amount || 0) || 0;

  const paidAmount =
    inv.paid_amount !== undefined && inv.paid_amount !== null
      ? parseFloat(inv.paid_amount) || 0
      : inv.paid
      ? total
      : 0;

  const outstandingRaw =
    inv.outstanding_amount !== undefined && inv.outstanding_amount !== null
      ? parseFloat(inv.outstanding_amount) || 0
      : total - paidAmount;

  const outstanding = Math.max(outstandingRaw, 0);

  let status = inv.status;
  if (!status) {
    if (outstanding <= 0.01) status = "paid";
    else if (paidAmount > 0) status = "partial";
    else status = "pending";
  }

  return { total, paidAmount, outstanding, status };
}

function MetricCard({ label, value, hint }) {
  return (
    <motion.div
      whileHover={{ y: -3, boxShadow: "0 12px 40px rgba(15, 23, 42, 0.08)" }}
      className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm"
      data-search-card
      data-search-home={label}
    >
      <div className="text-xs font-medium tracking-wide text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </motion.div>
  );
}

function QuickAction({ icon, label, description, onClick }) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ y: -3, boxShadow: "0 14px 45px rgba(15, 23, 42, 0.12)" }}
      whileTap={{ scale: 0.98 }}
      className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-left shadow-sm"
      data-search-card
      data-search-home={label}
    >
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-xl bg-blue-50 border border-blue-100 grid place-items-center text-xl text-blue-600">
          {icon}
        </div>
        <div>
          <div className="text-sm font-semibold text-slate-900">{label}</div>
          {description && (
            <div className="mt-0.5 text-xs text-slate-500">{description}</div>
          )}
        </div>
      </div>
    </motion.button>
  );
}

/* ---------------- Page ---------------- */

export default function Home() {
  const nav = useNavigate();

  const currentUser = getCurrentUser();
  const username = currentUser?.username || null;

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  // Analytics filters
  const [analyticsMonth, setAnalyticsMonth] = useState("all");
  const [analyticsCustomer, setAnalyticsCustomer] = useState("all");

  // root ref for smart search highlight
  const rootRef = useRef(null);

  /* ---------- auth redirect ---------- */

  useEffect(() => {
    if (!username) nav("/");
  }, [username, nav]);

  /* ---------- load data from backend ---------- */

  useEffect(() => {
    if (!username) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const [profileData, invData, custData, payData] = await Promise.all([
          getMyProfile(),
          // 👇 Get a LOT of invoices for analytics (not just page 1)
          getInvoices({ page_size: 1000, ordering: "-date_created" }),
          getCustomers({ page_size: 1000 }),
          getPayments({ page_size: 1000, ordering: "-payment_date" }),
        ]);

        if (cancelled) return;

        setProfile(profileData || null);
        setInvoices(asArray(invData)); // normalize to arrays
        setCustomers(asArray(custData));
        setPayments(asArray(payData));
      } catch (err) {
        console.error("Failed to load dashboard data", err);
        setInvoices([]);
        setCustomers([]);
        setPayments([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [username]);

  /* ---------- derived metrics ---------- */

  const { revenueThisMonth, pendingCount } = useMemo(() => {
    let revenue = 0;
    let pending = 0;

    if (!Array.isArray(invoices))
      return { revenueThisMonth: 0, pendingCount: 0 };

    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();

    invoices.forEach((inv) => {
      const d = normalizeDate(inv.date_created);
      if (!d) return;

      const { total, outstanding } = extractAmounts(inv);

      if (d.getMonth() === month && d.getFullYear() === year) {
        revenue += total;
      }
      if (outstanding > 0.01) pending += 1;
    });

    return { revenueThisMonth: revenue, pendingCount: pending };
  }, [invoices]);

  const totalCustomers = Array.isArray(customers) ? customers.length : 0;

  const customerMap = useMemo(() => {
    const map = {};
    if (!Array.isArray(customers)) return map;
    customers.forEach((c) => {
      map[c.id] = c.personName || c.companyName || c.email || "—";
    });
    return map;
  }, [customers]);

  const recentInvoices = useMemo(() => {
    if (!Array.isArray(invoices)) return [];
    const sorted = [...invoices].sort(
      (a, b) => new Date(b.date_created) - new Date(a.date_created)
    );
    return sorted.slice(0, 4).map((inv) => {
      const { total, paidAmount, outstanding, status } = extractAmounts(inv);
      return {
        ...inv,
        customerName: customerMap[inv.customer] || "—",
        _total: total,
        _paidAmount: paidAmount,
        _outstanding: outstanding,
        _status: status,
      };
    });
  }, [invoices, customerMap]);

  const displayName = profile?.fullName || username || "there";
  const greeting = getGreeting();
  const companyName =
    profile?.company && profile.company.trim().length > 0
      ? profile.company
      : "";

  /* ---------- analytics (sales & receipts) ---------- */

  const invoiceById = useMemo(() => {
    const m = {};
    if (!Array.isArray(invoices)) return m;
    invoices.forEach((inv) => {
      m[inv.id] = inv;
    });
    return m;
  }, [invoices]);

  const analytics = useMemo(() => {
    if (!Array.isArray(invoices) || !Array.isArray(payments)) {
      return {
        months: MONTH_LABELS.map((label, idx) => ({
          monthIndex: idx,
          label,
          sales: 0,
          receipts: 0,
        })),
        totals: { sales: 0, receipts: 0, expenses: 0 },
        maxValue: 1,
      };
    }

    const monthFilter =
      analyticsMonth === "all" ? null : parseInt(analyticsMonth, 10);
    const customerFilter =
      analyticsCustomer === "all" ? null : String(analyticsCustomer);

    const months = MONTH_LABELS.map((label, idx) => ({
      monthIndex: idx,
      label,
      sales: 0,
      receipts: 0,
    }));

    // Sales from invoices
    invoices.forEach((inv) => {
      const d = normalizeDate(inv.date_created);
      if (!d) return;
      if (monthFilter !== null && d.getMonth() !== monthFilter) return;
      if (customerFilter && String(inv.customer) !== customerFilter) return;

      const idx = d.getMonth();
      const { total } = extractAmounts(inv);
      months[idx].sales += total;
    });

    // Receipts from payments
    payments.forEach((p) => {
      const inv = invoiceById[p.invoice];
      if (!inv) return;

      const d = normalizeDate(p.payment_date);
      if (!d) return;
      if (monthFilter !== null && d.getMonth() !== monthFilter) return;
      if (customerFilter && String(inv.customer) !== customerFilter) return;

      const idx = d.getMonth();
      months[idx].receipts += parseFloat(p.amount || 0) || 0;
    });

    const activeMonths =
      monthFilter !== null
        ? months.filter((m) => m.monthIndex === monthFilter)
        : months;

    const totals = activeMonths.reduce(
      (acc, m) => {
        acc.sales += m.sales;
        acc.receipts += m.receipts;
        return acc;
      },
      { sales: 0, receipts: 0 }
    );

    const expenses = 0;
    const maxValue = Math.max(
      1,
      ...activeMonths.map((m) => Math.max(m.sales, m.receipts))
    );

    return {
      months: activeMonths,
      totals: { ...totals, expenses },
      maxValue,
    };
  }, [invoices, payments, invoiceById, analyticsMonth, analyticsCustomer]);

  /* ---------- Smart search highlight (dashboard) ---------- */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    function clearHighlight(el) {
      if (el.dataset.prevOutline || el.dataset.prevBoxShadow) {
        el.style.outline = el.dataset.prevOutline || "";
        el.style.boxShadow = el.dataset.prevBoxShadow || "";
      } else {
        el.style.outline = "";
        el.style.boxShadow = "";
      }
      delete el.dataset.prevOutline;
      delete el.dataset.prevBoxShadow;
      delete el.dataset.searchHighlight;
    }

    function clearAllHighlights() {
      const highlighted = root.querySelectorAll("[data-search-highlight='1']");
      highlighted.forEach((el) => clearHighlight(el));
    }

    function applyHighlight(el) {
      if (!el.dataset.searchHighlight) {
        el.dataset.prevOutline = el.style.outline || "";
        el.dataset.prevBoxShadow = el.style.boxShadow || "";
      }
      el.dataset.searchHighlight = "1";
      el.style.outline = "2px solid #0ea5e9";
      el.style.boxShadow = "0 0 0 2px rgba(14,165,233,0.45)";
    }

    function handleGlobalSearch(e) {
      const raw = (e.detail || "").toString();
      const q = raw.trim().toLowerCase();

      clearAllHighlights();
      if (!q) return;

      const matches = new Set();

      // Search elements that describe sections/cards
      const nodes = Array.from(
        root.querySelectorAll("[data-search-home], h1, h2, h3, button")
      );

      for (const node of nodes) {
        let text = "";
        if (node.hasAttribute("data-search-home")) {
          text =
            node.getAttribute("data-search-home") ||
            node.textContent ||
            "";
        } else {
          text = node.textContent || "";
        }
        text = text.toLowerCase();
        if (!text.includes(q)) continue;

        const target = node.closest("[data-search-card]") || node;
        matches.add(target);
      }

      if (matches.size === 0) return;

      const arr = Array.from(matches);

      arr.forEach((el) => applyHighlight(el));

      const first = arr[0];
      if (first) {
        first.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      // Snap off cleanly for all matches
      setTimeout(() => {
        arr.forEach((el) => {
          if (el.dataset.searchHighlight === "1") {
            clearHighlight(el);
          }
        });
      }, 2000);
    }

    window.addEventListener("global-search", handleGlobalSearch);
    return () =>
      window.removeEventListener("global-search", handleGlobalSearch);
  }, []);

  /* ---------- render ---------- */

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-slate-100">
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
      />
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <main
        className="pt-16 md:pl-60 px-4 pb-24 md:pb-10"
        ref={rootRef}
      >
        {/* Greeting */}
        <div
          className="mb-6 rounded-2xl border border-slate-200 bg-white/80 backdrop-blur px-5 py-4 md:px-6 md:py-5 shadow-sm"
          data-search-card
          data-search-home="greeting welcome profile company new invoice"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-base md:text-lg font-semibold text-slate-900">
                {greeting}, {displayName} 👋
              </div>
              {companyName ? (
                <div className="mt-1 text-sm font-medium text-slate-800">
                  {companyName}
                </div>
              ) : (
                <div className="mt-1 text-xs text-slate-500">
                  Set your company name in Profile.
                </div>
              )}
            </div>

            <button
              onClick={() => nav("/invoice")}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs md:text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <FiPlusCircle /> New Invoice
            </button>
          </div>
        </div>

        {/* Metrics */}
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="REVENUE (THIS MONTH)"
            value={fmt(revenueThisMonth || 0, "INR")}
            hint="Sum of invoices created this month"
          />
          <MetricCard
            label="TOTAL CUSTOMERS"
            value={totalCustomers}
            hint="All-time customers in your account"
          />
          <MetricCard
            label="PENDING INVOICES"
            value={pendingCount || 0}
            hint="Invoices with outstanding amount > 0"
          />
          <MetricCard
            label="RECENT INVOICES"
            value={recentInvoices.length}
            hint="Latest invoice entries"
          />
        </div>

        {/* Quick actions */}
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <QuickAction
            icon={<FiFileText />}
            label="Create Invoice"
            description="Generate a new professional invoice"
            onClick={() => nav("/invoice")}
          />
          <QuickAction
            icon={<FiUserPlus />}
            label="Add Customer"
            description="Save a new customer record"
            onClick={() => nav("/customers?add=true")}
          />
          <QuickAction
            icon={<FiUsers />}
            label="Customer List"
            description="View and manage all customers"
            onClick={() => nav("/customers")}
          />
          <QuickAction
            icon={<FiActivity />}
            label="Invoice History"
            description="Review your invoice activity"
            onClick={() => nav("/history")}
          />
        </div>

        {/* Recent invoices */}
        <div
          className="rounded-2xl border border-slate-200 bg-white shadow-sm"
          data-search-card
          data-search-home="recent invoices history"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <div className="text-sm md:text-base font-semibold text-slate-900">
                Recent invoices
              </div>
              <div className="text-xs text-slate-500">
                Last {recentInvoices.length || 0} invoice entries
              </div>
            </div>
            <button
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
              onClick={() => nav("/history")}
            >
              <FiList /> View all
            </button>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="px-6 py-6 text-sm text-slate-500">
              No invoices yet. Create your first invoice to see activity here.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50">
                  <tr className="text-left text-slate-500">
                    <th className="px-5 py-2 font-medium">When</th>
                    <th className="px-5 py-2 font-medium">Invoice #</th>
                    <th className="px-5 py-2 font-medium">Customer</th>
                    <th className="px-5 py-2 font-medium text-right">Total</th>
                    <th className="px-5 py-2 font-medium text-right">
                      Outstanding
                    </th>
                    <th className="px-5 py-2 font-medium text-right">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recentInvoices.map((inv) => (
                    <tr
                      key={inv.id}
                      className="border-t border-slate-100 hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-2 text-slate-700">
                        {inv.date_created
                          ? new Date(inv.date_created).toLocaleString()
                          : "—"}
                      </td>
                      <td className="px-5 py-2 text-slate-700">
                        {inv.invoice_number || "—"}
                      </td>
                      <td className="px-5 py-2 text-slate-700">
                        {inv.customerName}
                      </td>
                      <td className="px-5 py-2 text-right text-slate-900">
                        {fmt(inv._total, "INR")}
                      </td>
                      <td className="px-5 py-2 text-right text-slate-900">
                        {fmt(inv._outstanding, "INR")}
                      </td>
                      <td className="px-5 py-2 text-right">
                        {inv._status === "paid" && (
                          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium bg-emerald-50 text-emerald-700">
                            Paid
                          </span>
                        )}
                        {inv._status === "partial" && (
                          <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium bg-sky-50 text-sky-700">
                            Partially paid
                          </span>
                        )}
                        {inv._status !== "paid" &&
                          inv._status !== "partial" && (
                            <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-700">
                              Pending
                            </span>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Analytics */}
        <section
          className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm px-5 py-4 md:px-6 md:py-5"
          data-search-card
          data-search-home="sales analytics chart receipts"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm md:text-base font-semibold text-slate-900">
              Sales &amp; Analytics
            </h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <select
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-slate-700"
                value={analyticsMonth}
                onChange={(e) => setAnalyticsMonth(e.target.value)}
              >
                <option value="all">All months</option>
                {MONTH_LABELS.map((m, idx) => (
                  <option key={idx} value={idx}>
                    {m}
                  </option>
                ))}
              </select>

              <select
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-slate-700"
                value={analyticsCustomer}
                onChange={(e) => setAnalyticsCustomer(e.target.value)}
              >
                <option value="all">All customers</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {customerMap[c.id]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-4">
            {/* Chart */}
            <div className="lg:col-span-3">
              <div className="h-48 border border-slate-100 rounded-xl px-3 py-3 flex items-end gap-3 bg-slate-50">
                {analytics.months.map((m) => {
                  const salesHeight =
                    (m.sales / analytics.maxValue) * 100 || 0;
                  const receiptsHeight =
                    (m.receipts / analytics.maxValue) * 100 || 0;
                  return (
                    <div
                      key={m.monthIndex}
                      className="flex-1 flex flex-col items-center gap-1"
                    >
                      <div className="flex-1 w-full flex items-end gap-1">
                        <div
                          className="flex-1 rounded-t-md bg-blue-500/80"
                          style={{ height: `${salesHeight}%` }}
                          title={`Sales: ${fmt(m.sales, "INR")}`}
                        />
                        <div
                          className="flex-1 rounded-t-md bg-emerald-500/80"
                          style={{ height: `${receiptsHeight}%` }}
                          title={`Receipts: ${fmt(m.receipts, "INR")}`}
                        />
                      </div>
                      <div className="text-[10px] text-slate-500">
                        {m.label}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex items-center gap-4 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-4 rounded-sm bg-blue-500/80" /> Sales
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-4 rounded-sm bg-emerald-500/80" />{" "}
                  Receipts
                </span>
              </div>
            </div>

            {/* Totals */}
            <div className="lg:col-span-1 border-l border-slate-100 pl-4">
              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Total Sales</div>
                  <div className="text-base font-semibold text-slate-900">
                    {fmt(analytics.totals.sales, "INR")}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">
                    Total Receipts
                  </div>
                  <div className="text-base font-semibold text-emerald-700">
                    {fmt(analytics.totals.receipts, "INR")}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">
                    Total Expenses
                  </div>
                  <div className="text-base font-semibold text-red-600">
                    {fmt(analytics.totals.expenses, "INR")}
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">
                    (No expense data yet)
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-slate-500">
            * Sales are based on invoice totals; receipts are based on
            recorded payments.
          </p>
        </section>
      </main>

      {/* Sticky mobile CTA */}
      <div className="fixed inset-x-0 bottom-0 border-t bg-white/95 px-4 py-3 backdrop-blur md:hidden">
        <button
          className="w-full rounded-xl bg-blue-600 py-3 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
          onClick={() => nav("/invoice")}
        >
          + New Invoice
        </button>
      </div>

      {loading && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center bg-white/40 text-xs text-slate-500">
          Loading dashboard…
        </div>
      )}
    </div>
  );
}
