// src/pages/Home.jsx
import React, { useEffect, useMemo, useState, useRef } from "react";
import { BASE_URL } from "../config"; 
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  FiFileText,
  FiUsers,
  FiPlusCircle,
  FiUserPlus,
  FiList,
  FiActivity,
  FiDollarSign,
  FiTrendingUp,
  FiClock,
  FiCalendar,
  FiArrowUpRight,
  FiArrowDownRight,
  FiPieChart,
  FiTarget,
  FiBarChart2,
  FiCreditCard,
  FiSettings,
  FiChevronRight,
  FiGrid,
  FiAward,
  FiStar,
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

function MetricCard({ icon, label, value, change, trend = "up", loading }) {
  const trendColors = {
    up: "bg-green-100 text-green-600",
    down: "bg-red-100 text-red-600"
  };

  const changeColors = {
    up: "bg-green-50 text-green-700",
    down: "bg-red-50 text-red-700"
  };

  return (
    <motion.div
      whileHover={{ y: -4, boxShadow: "0 12px 32px rgba(15, 23, 42, 0.12)" }}
      className="rounded-2xl bg-white p-4 md:p-5 shadow-lg border border-gray-200 min-h-[120px] md:min-h-[140px]"
      data-search-card
      data-search-home={label}
    >
      {loading ? (
        <div className="animate-pulse">
          <div className="h-8 w-8 rounded-lg bg-gray-200 mb-4"></div>
          <div className="h-4 w-24 bg-gray-200 rounded mb-2"></div>
          <div className="h-8 w-32 bg-gray-200 rounded"></div>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <div className={`p-2 md:p-3 rounded-xl ${trendColors[trend]}`}>
              {icon}
            </div>
            {change && (
              <div className={`text-xs md:text-sm font-medium px-2 py-1 rounded-lg ${changeColors[trend]}`}>
                {trend === 'up' ? '+' : '-'}{change}%
              </div>
            )}
          </div>
          <div className="mb-1 text-xs md:text-sm font-medium text-gray-600 truncate">{label}</div>
          <div className="text-xl md:text-2xl font-bold text-gray-800 truncate">{value}</div>
        </>
      )}
    </motion.div>
  );
}

function QuickAction({ icon, label, description, onClick, color = "blue", compact = false }) {
  const colorMap = {
    blue: "from-blue-600 to-blue-700",
    purple: "from-purple-600 to-purple-700",
    green: "from-green-600 to-green-700",
    amber: "from-amber-600 to-amber-700"
  };

  const hoverColorMap = {
    blue: "hover:from-blue-700 hover:to-blue-800",
    purple: "hover:from-purple-700 hover:to-purple-800",
    green: "hover:from-green-700 hover:to-green-800",
    amber: "hover:from-amber-700 hover:to-amber-800"
  };

  return (
    <motion.button
      onClick={onClick}
      whileHover={{ y: -4, boxShadow: "0 16px 48px rgba(15, 23, 42, 0.15)" }}
      whileTap={{ scale: 0.98 }}
      className={`w-full rounded-2xl bg-gradient-to-r ${colorMap[color]} ${hoverColorMap[color]} text-white p-4 md:p-5 text-left shadow-lg transition-all duration-200 ${compact ? 'min-h-[100px]' : 'min-h-[120px]'}`}
      data-search-card
      data-search-home={label}
    >
      <div className="flex items-center gap-3 md:gap-4">
        <div className="h-10 w-10 md:h-12 md:w-12 rounded-xl bg-white/20 grid place-items-center text-lg md:text-xl">
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm md:text-base font-bold truncate">{label}</div>
          {description && !compact && (
            <div className="mt-1 text-xs md:text-sm text-white/80 truncate">{description}</div>
          )}
        </div>
      </div>
    </motion.button>
  );
}

function PremiumFeature({ icon, title, description, onClick }) {
  return (
    <motion.div
      whileHover={{ y: -3, boxShadow: "0 10px 40px rgba(139, 92, 246, 0.15)" }}
      className="rounded-2xl bg-gradient-to-br from-purple-50 to-white border border-purple-100 p-4 md:p-5"
    >
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-xl bg-gradient-to-r from-purple-600 to-purple-700 grid place-items-center text-white">
          {icon}
        </div>
        <div className="flex-1">
          <h3 className="text-sm md:text-base font-bold text-gray-800">{title}</h3>
          <p className="text-xs md:text-sm text-gray-600 mt-1">{description}</p>
          <button
            onClick={onClick}
            className="mt-3 text-xs md:text-sm font-medium text-purple-600 hover:text-purple-700 flex items-center gap-1 transition-colors duration-200"
          >
            Learn more <FiChevronRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </motion.div>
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
  const [showPremium, setShowPremium] = useState(false);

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
          getInvoices({ page_size: 1000, ordering: "-date_created" }),
          getCustomers({ page_size: 1000 }),
          getPayments({ page_size: 1000, ordering: "-payment_date" }),
        ]);

        if (cancelled) return;

        setProfile(profileData || null);
        setInvoices(asArray(invData));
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
  const { revenueThisMonth, pendingCount, totalRevenue, previousMonthRevenue, avgInvoiceValue } = useMemo(() => {
    let revenue = 0;
    let previousRevenue = 0;
    let pending = 0;
    let total = 0;
    let invoiceCount = 0;

    if (!Array.isArray(invoices))
      return { revenueThisMonth: 0, pendingCount: 0, totalRevenue: 0, previousMonthRevenue: 0, avgInvoiceValue: 0 };

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    
    const prevDate = new Date();
    prevDate.setMonth(prevDate.getMonth() - 1);
    const previousMonth = prevDate.getMonth();
    const previousYear = prevDate.getFullYear();

    invoices.forEach((inv) => {
      const d = normalizeDate(inv.date_created);
      if (!d) return;

      const { total: invTotal, outstanding } = extractAmounts(inv);
      total += invTotal;
      invoiceCount++;

      if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
        revenue += invTotal;
      }
      
      if (d.getMonth() === previousMonth && d.getFullYear() === previousYear) {
        previousRevenue += invTotal;
      }
      
      if (outstanding > 0.01) pending += 1;
    });

    const avgValue = invoiceCount > 0 ? total / invoiceCount : 0;

    return { 
      revenueThisMonth: revenue, 
      pendingCount: pending, 
      totalRevenue: total,
      previousMonthRevenue: previousRevenue,
      avgInvoiceValue: avgValue
    };
  }, [invoices]);

  const totalCustomers = Array.isArray(customers) ? customers.length : 0;
  const recentCustomers = Array.isArray(customers) ? customers.length : 0;
  const revenueGrowth = previousMonthRevenue > 0 
    ? ((revenueThisMonth - previousMonthRevenue) / previousMonthRevenue * 100).toFixed(1)
    : revenueThisMonth > 0 ? 100 : 0;

  // Top customers by revenue
  const topCustomers = useMemo(() => {
    if (!Array.isArray(invoices) || !Array.isArray(customers)) return [];
    
    const customerRevenue = {};
    invoices.forEach(inv => {
      if (!customerRevenue[inv.customer]) customerRevenue[inv.customer] = 0;
      const { total } = extractAmounts(inv);
      customerRevenue[inv.customer] += total;
    });

    return Object.entries(customerRevenue)
      .map(([customerId, revenue]) => ({
        id: customerId,
        revenue,
        name: customers.find(c => c.id == customerId)?.personName || "Unknown"
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [invoices, customers]);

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
    return sorted.slice(0, 6).map((inv) => {
      const { total, paidAmount, outstanding, status } = extractAmounts(inv);
      return {
        ...inv,
        customerName: customerMap[inv.customer] || "—",
        _total: total,
        _paidAmount: paidAmount,
        _outstanding: outstanding,
        _status: status,
        formattedDate: new Date(inv.date_created).toLocaleDateString('en-US', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        })
      };
    });
  }, [invoices, customerMap]);

  const displayName = profile?.fullName || username || "there";
  const greeting = getGreeting();
  const companyName = profile?.company && profile.company.trim().length > 0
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

  /* ---------- Smart search highlight ---------- */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    function handleGlobalSearch(e) {
      const raw = (e.detail || "").toString();
      const q = raw.trim().toLowerCase();

      const matches = new Set();
      const nodes = Array.from(
        root.querySelectorAll("[data-search-home], h1, h2, h3, button")
      );

      for (const node of nodes) {
        let text = "";
        if (node.hasAttribute("data-search-home")) {
          text = node.getAttribute("data-search-home") || node.textContent || "";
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
      const first = arr[0];
      if (first) {
        first.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    window.addEventListener("global-search", handleGlobalSearch);
    return () => window.removeEventListener("global-search", handleGlobalSearch);
  }, []);

  /* ---------- Mobile responsive helpers ---------- */
  const isMobile = useMemo(() => {
    return window.innerWidth < 768;
  }, []);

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
      />
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <main className="pt-16 md:pt-20 md:pl-64 px-3 md:px-6 pb-20 md:pb-12" ref={rootRef}>
        {/* Header with Welcome & Toggle */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4 mb-4 md:mb-6">
          <div>
            <h1 className="text-xl md:text-2xl lg:text-3xl font-bold text-gray-800">
              {greeting}, {displayName} 👋
            </h1>
            <p className="text-gray-600 text-xs md:text-sm mt-1">
              {companyName ? `Welcome to ${companyName} dashboard` : "Welcome to your invoice dashboard"}
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-gray-100 rounded-xl p-1">
              <button
                onClick={() => setShowPremium(false)}
                className={`px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-medium rounded-lg transition-all ${!showPremium ? 'bg-white text-gray-800 shadow-sm' : 'text-gray-600 hover:text-gray-700'}`}
              >
                Standard
              </button>
              <button
                onClick={() => setShowPremium(true)}
                className={`px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-medium rounded-lg transition-all ${showPremium ? 'bg-gradient-to-r from-purple-600 to-purple-700 text-white shadow-sm' : 'text-gray-600 hover:text-gray-700'}`}
              >
                <span className="flex items-center gap-1">
                  <FiStar className="w-3 h-3" /> Premium
                </span>
              </button>
            </div>
            
            <button
              onClick={() => nav("/invoice")}
              className="px-3 md:px-5 py-2 md:py-2.5 text-xs md:text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl transition-all duration-200 flex items-center gap-1 md:gap-2 shadow-lg hover:shadow-xl"
            >
              <FiPlusCircle className="w-3 h-3 md:w-4 md:h-4" /> 
              <span className="hidden md:inline">New Invoice</span>
              <span className="md:hidden">New</span>
            </button>
          </div>
        </div>

        {/* Standard Dashboard View */}
        {!showPremium ? (
          <>
            {/* Key Metrics Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-4 md:mb-6">
              <MetricCard
                icon={<FiDollarSign className="w-4 h-4 md:w-6 md:h-6" />}
                label="Monthly Revenue"
                value={fmt(revenueThisMonth || 0, "INR")}
                change={revenueGrowth}
                trend={revenueThisMonth >= previousMonthRevenue ? "up" : "down"}
                loading={loading}
              />
              <MetricCard
                icon={<FiUsers className="w-4 h-4 md:w-6 md:h-6" />}
                label="Total Customers"
                value={totalCustomers}
                loading={loading}
              />
              <MetricCard
                icon={<FiClock className="w-4 h-4 md:w-6 md:h-6" />}
                label="Pending Invoices"
                value={pendingCount || 0}
                loading={loading}
              />
              <MetricCard
                icon={<FiCalendar className="w-4 h-4 md:w-6 md:h-6" />}
                label="Recent Invoices"
                value={recentInvoices.length}
                loading={loading}
              />
            </div>

            {/* Quick Actions Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-4 md:mb-6">
              <QuickAction
                icon={<FiFileText className="w-4 h-4 md:w-6 md:h-6" />}
                label="Create Invoice"
                description="Generate professional invoices"
                onClick={() => nav("/invoice")}
                color="blue"
                compact={isMobile}
              />
              <QuickAction
                icon={<FiUserPlus className="w-4 h-4 md:w-6 md:h-6" />}
                label="Add Customer"
                description="Save customer details"
                onClick={() => nav("/customers?add=true")}
                color="purple"
                compact={isMobile}
              />
              <QuickAction
                icon={<FiUsers className="w-4 h-4 md:w-6 md:h-6" />}
                label="Customer List"
                description="Manage all customers"
                onClick={() => nav("/customers")}
                color="green"
                compact={isMobile}
              />
              <QuickAction
                icon={<FiActivity className="w-4 h-4 md:w-6 md:h-6" />}
                label="Invoice History"
                description="View all invoices"
                onClick={() => nav("/history")}
                color="amber"
                compact={isMobile}
              />
            </div>

            <div className="grid lg:grid-cols-3 gap-4 md:gap-6">
              {/* Left Column - Recent Invoices */}
              <div className="lg:col-span-2">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4 md:p-6">
                  <div className="flex items-center justify-between mb-4 md:mb-6">
                    <h2 className="text-base md:text-lg font-bold text-gray-800 flex items-center gap-2">
                      <FiList className="w-4 h-4 md:w-5 md:h-5 text-blue-600" />
                      Recent Invoices
                    </h2>
                    <button
                      className="px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors duration-200"
                      onClick={() => nav("/history")}
                    >
                      View All
                    </button>
                  </div>

                  {loading ? (
                    <div className="animate-pulse space-y-3">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="h-12 bg-gray-200 rounded-lg"></div>
                      ))}
                    </div>
                  ) : recentInvoices.length === 0 ? (
                    <div className="text-center py-6 md:py-8">
                      <div className="w-12 h-12 md:w-16 md:h-16 mx-auto mb-3 md:mb-4 rounded-full bg-blue-100 flex items-center justify-center">
                        <FiFileText className="w-6 h-6 md:w-8 md:h-8 text-blue-600" />
                      </div>
                      <h3 className="text-base md:text-lg font-medium text-gray-700 mb-2">No invoices yet</h3>
                      <p className="text-gray-500 text-sm">Create your first invoice to get started</p>
                      <button
                        className="mt-3 md:mt-4 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-lg transition-all duration-200"
                        onClick={() => nav("/invoice")}
                      >
                        Create First Invoice
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto -mx-4 md:mx-0">
                      <div className="min-w-full md:min-w-0">
                        <table className="w-full text-sm">
                          <thead className="hidden md:table-header-group">
                            <tr className="border-b border-gray-200">
                              <th className="py-3 px-4 text-left font-medium text-gray-600 text-xs">DATE</th>
                              <th className="py-3 px-4 text-left font-medium text-gray-600 text-xs">INVOICE #</th>
                              <th className="py-3 px-4 text-left font-medium text-gray-600 text-xs">CUSTOMER</th>
                              <th className="py-3 px-4 text-left font-medium text-gray-600 text-xs">TOTAL</th>
                              <th className="py-3 px-4 text-left font-medium text-gray-600 text-xs">STATUS</th>
                              <th className="py-3 px-4 text-left font-medium text-gray-600 text-xs">ACTION</th>
                            </tr>
                          </thead>
                          <tbody>
                            {recentInvoices.map((inv) => (
                              <React.Fragment key={inv.id}>
                                {/* Mobile Card View */}
                                <tr className="md:hidden border-b border-gray-100 last:border-0">
                                  <td colSpan="2" className="py-3">
                                    <div className="px-4">
                                      <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-2">
                                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs">
                                            {inv.customerName.charAt(0).toUpperCase()}
                                          </div>
                                          <div>
                                            <div className="font-medium text-gray-800 text-sm">{inv.invoice_number || "—"}</div>
                                            <div className="text-xs text-gray-600">{inv.customerName}</div>
                                          </div>
                                        </div>
                                        <div className="text-right">
                                          <div className="font-medium text-gray-800">{fmt(inv._total, "INR")}</div>
                                          <div className="text-xs text-gray-500">{inv.formattedDate}</div>
                                        </div>
                                      </div>
                                      <div className="flex items-center justify-between">
                                        {inv._status === "paid" ? (
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                            Paid
                                          </span>
                                        ) : inv._status === "partial" ? (
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                            Partial
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                                            Pending
                                          </span>
                                        )}
                                        <button
                                          className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200"
onClick={() => nav(`/history?view=split&invoice=${inv.id}`)}
>
                                          View
                                        </button>
                                      </div>
                                    </div>
                                  </td>
                                </tr>

                                {/* Desktop Table Row */}
                                <tr className="hidden md:table-row border-b border-gray-100 hover:bg-gray-50/50">
                                  <td className="py-3 px-4 text-gray-700">
                                    {inv.formattedDate}
                                  </td>
                                  <td className="py-3 px-4 font-medium text-gray-800">
                                    {inv.invoice_number || "—"}
                                  </td>
                                  <td className="py-3 px-4 text-gray-700">
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs">
                                        {inv.customerName.charAt(0).toUpperCase()}
                                      </div>
                                      <span className="truncate max-w-[120px]">{inv.customerName}</span>
                                    </div>
                                  </td>
                                  <td className="py-3 px-4 font-medium text-gray-800">
                                    {fmt(inv._total, "INR")}
                                  </td>
                                  <td className="py-3 px-4">
                                    {inv._status === "paid" ? (
                                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                        Paid
                                      </span>
                                    ) : inv._status === "partial" ? (
                                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                        Partial
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                                        Pending
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4">
                                    <button
                                      className="px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200"
onClick={() => nav(`/history?view=split&invoice=${inv.id}`)}>
                                      View
                                    </button>
                                  </td>
                                </tr>
                              </React.Fragment>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column - Analytics Summary */}
              <div className="lg:col-span-1">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4 md:p-6">
                  <h2 className="text-base md:text-lg font-bold text-gray-800 mb-4 md:mb-6 flex items-center gap-2">
                    <FiTrendingUp className="w-4 h-4 md:w-5 md:h-5 text-green-600" />
                    Revenue Summary
                  </h2>
                  
                  {loading ? (
                    <div className="animate-pulse space-y-4">
                      <div className="h-20 bg-gray-200 rounded-xl"></div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="h-16 bg-gray-200 rounded-xl"></div>
                        <div className="h-16 bg-gray-200 rounded-xl"></div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 md:space-y-4">
                      <div className="p-3 md:p-4 rounded-xl bg-gradient-to-r from-blue-50 to-blue-100">
                        <div className="text-xs md:text-sm font-medium text-blue-700 mb-1">This Month</div>
                        <div className="text-xl md:text-2xl font-bold text-gray-800">{fmt(revenueThisMonth || 0, "INR")}</div>
                        <div className="flex items-center gap-1 mt-2">
                          {revenueThisMonth >= previousMonthRevenue ? (
                            <FiArrowUpRight className="w-3 h-3 md:w-4 md:h-4 text-green-600" />
                          ) : (
                            <FiArrowDownRight className="w-3 h-3 md:w-4 md:h-4 text-red-600" />
                          )}
                          <span className={`text-xs md:text-sm font-medium ${revenueThisMonth >= previousMonthRevenue ? 'text-green-700' : 'text-red-700'}`}>
                            {revenueThisMonth >= previousMonthRevenue ? '+' : '-'}{revenueGrowth}% from last month
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 md:gap-3">
                        <div className="p-3 rounded-xl bg-gray-50">
                          <div className="text-xs text-gray-600 mb-1">Total Revenue</div>
                          <div className="text-base md:text-lg font-bold text-gray-800">{fmt(totalRevenue, "INR")}</div>
                        </div>
                        <div className="p-3 rounded-xl bg-gray-50">
                          <div className="text-xs text-gray-600 mb-1">Active Customers</div>
                          <div className="text-base md:text-lg font-bold text-gray-800">{recentCustomers}</div>
                        </div>
                      </div>

                      <div className="pt-3 md:pt-4 border-t border-gray-200">
                        <div className="flex items-center justify-between mb-2 md:mb-3">
                          <div className="text-sm font-medium text-gray-700">Invoice Status</div>
                          <div className="text-xs text-gray-500">{invoices.length || 0} total</div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-green-500"></div>
                              <span className="text-xs md:text-sm text-gray-600">Paid</span>
                            </div>
                            <span className="text-sm font-medium text-gray-800">
                              {invoices.filter(inv => extractAmounts(inv).outstanding <= 0.01).length}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-amber-500"></div>
                              <span className="text-xs md:text-sm text-gray-600">Pending</span>
                            </div>
                            <span className="text-sm font-medium text-gray-800">{pendingCount || 0}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                              <span className="text-xs md:text-sm text-gray-600">Partial</span>
                            </div>
                            <span className="text-sm font-medium text-gray-800">
                              {invoices.filter(inv => extractAmounts(inv).paidAmount > 0 && extractAmounts(inv).outstanding > 0.01).length}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Analytics Chart Section */}
            <div className="mt-4 md:mt-6 bg-white rounded-2xl shadow-lg border border-gray-200 p-4 md:p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 md:gap-4 mb-4 md:mb-6">
                <h2 className="text-base md:text-lg font-bold text-gray-800 flex items-center gap-2">
                  <FiActivity className="w-4 h-4 md:w-5 md:h-5 text-purple-600" />
                  Sales Analytics
                </h2>
                <div className="flex flex-wrap gap-2">
                  <select
                    className="px-2 md:px-3 py-1.5 md:py-2 text-xs md:text-sm bg-gray-50 border border-gray-300 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                    className="px-2 md:px-3 py-1.5 md:py-2 text-xs md:text-sm bg-gray-50 border border-gray-300 rounded-lg text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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

              {loading ? (
                <div className="animate-pulse h-48 md:h-64 bg-gray-200 rounded-xl"></div>
              ) : (
                <div className="grid lg:grid-cols-4 gap-4 md:gap-6">
                  {/* Chart */}
                  <div className="lg:col-span-3">
                    <div className="h-48 md:h-64 border border-gray-100 rounded-xl p-3 md:p-4 bg-gradient-to-b from-gray-50 to-white">
                      <div className="h-full flex items-end gap-1 md:gap-2">
                        {analytics.months.map((m) => {
                          const salesHeight = (m.sales / analytics.maxValue) * 100 || 0;
                          const receiptsHeight = (m.receipts / analytics.maxValue) * 100 || 0;
                          return (
                            <div key={m.monthIndex} className="flex-1 flex flex-col items-center gap-1 md:gap-2">
                              <div className="w-full flex items-end gap-0.5 md:gap-1">
                                <div
                                  className="flex-1 rounded-t md:rounded-t-lg bg-blue-500/80 hover:bg-blue-600 transition-colors duration-200"
                                  style={{ height: `${salesHeight}%` }}
                                  title={`Sales: ${fmt(m.sales, "INR")}`}
                                />
                                <div
                                  className="flex-1 rounded-t md:rounded-t-lg bg-green-500/80 hover:bg-green-600 transition-colors duration-200"
                                  style={{ height: `${receiptsHeight}%` }}
                                  title={`Receipts: ${fmt(m.receipts, "INR")}`}
                                />
                              </div>
                              <div className="text-xs text-gray-600 font-medium">
                                {m.label}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-3 md:mt-4 flex items-center gap-3 md:gap-4 text-xs md:text-sm text-gray-600">
                        <span className="inline-flex items-center gap-1 md:gap-2">
                          <span className="h-2 w-4 md:h-3 md:w-6 rounded bg-blue-500/80" /> Sales
                        </span>
                        <span className="inline-flex items-center gap-1 md:gap-2">
                          <span className="h-2 w-4 md:h-3 md:w-6 rounded bg-green-500/80" /> Receipts
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Totals */}
                  <div className="lg:col-span-1">
                    <div className="space-y-3 md:space-y-4">
                      <div className="p-3 md:p-4 rounded-xl bg-gradient-to-r from-blue-50 to-blue-100 border border-blue-200">
                        <div className="text-xs font-medium text-blue-700 mb-1">Total Sales</div>
                        <div className="text-lg md:text-xl font-bold text-gray-800">
                          {fmt(analytics.totals.sales, "INR")}
                        </div>
                      </div>
                      <div className="p-3 md:p-4 rounded-xl bg-gradient-to-r from-green-50 to-green-100 border border-green-200">
                        <div className="text-xs font-medium text-green-700 mb-1">Total Receipts</div>
                        <div className="text-lg md:text-xl font-bold text-gray-800">
                          {fmt(analytics.totals.receipts, "INR")}
                        </div>
                      </div>
                      <div className="p-3 md:p-4 rounded-xl bg-gradient-to-r from-red-50 to-red-100 border border-red-200">
                        <div className="text-xs font-medium text-red-700 mb-1">Total Expenses</div>
                        <div className="text-lg md:text-xl font-bold text-gray-800">
                          {fmt(analytics.totals.expenses, "INR")}
                        </div>
                        <div className="mt-2 text-xs text-red-600">
                          (No expense data yet)
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <p className="mt-3 md:mt-4 text-xs text-gray-500">
                * Sales are based on invoice totals; receipts are based on recorded payments.
              </p>
            </div>
          </>
        ) : (
          /* ------------------ PREMIUM DASHBOARD VIEW ------------------ */
          <>
            {/* Premium Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-4 md:mb-6">
              <MetricCard
                icon={<FiDollarSign className="w-4 h-4 md:w-6 md:h-6" />}
                label="Monthly Revenue"
                value={fmt(revenueThisMonth || 0, "INR")}
                change={revenueGrowth}
                trend={revenueThisMonth >= previousMonthRevenue ? "up" : "down"}
                loading={loading}
              />
              <MetricCard
                icon={<FiTarget className="w-4 h-4 md:w-6 md:h-6" />}
                label="Avg Invoice Value"
                value={fmt(avgInvoiceValue, "INR")}
                loading={loading}
              />
              <MetricCard
                icon={<FiBarChart2 className="w-4 h-4 md:w-6 md:h-6" />}
                label="Revenue Growth"
                value={`${revenueGrowth}%`}
                trend={revenueThisMonth >= previousMonthRevenue ? "up" : "down"}
                loading={loading}
              />
              <MetricCard
                icon={<FiCreditCard className="w-4 h-4 md:w-6 md:h-6" />}
                label="Payment Rate"
                value={`${invoices.length > 0 ? Math.round((invoices.filter(inv => extractAmounts(inv).outstanding <= 0.01).length / invoices.length) * 100) : 0}%`}
                loading={loading}
              />
            </div>

            <div className="grid lg:grid-cols-3 gap-4 md:gap-6">
              {/* Left Column - Advanced Analytics */}
              <div className="lg:col-span-2">
                <div className="bg-white rounded-2xl shadow-lg border border-gray-200 p-4 md:p-6">
                  <div className="flex items-center justify-between mb-4 md:mb-6">
                    <h2 className="text-base md:text-lg font-bold text-gray-800 flex items-center gap-2">
                      <FiActivity className="w-4 h-4 md:w-5 md:h-5 text-purple-600" />
                      Advanced Analytics
                    </h2>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-1 text-xs font-medium bg-gradient-to-r from-purple-100 to-purple-50 text-purple-700 rounded-lg">
                        PREMIUM
                      </span>
                    </div>
                  </div>

                  {loading ? (
                    <div className="animate-pulse h-64 bg-gray-200 rounded-xl"></div>
                  ) : (
                    <div className="space-y-4 md:space-y-6">
                      {/* Revenue Trend Chart */}
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <h3 className="text-sm md:text-base font-semibold text-gray-700">Revenue Trend (Last 6 Months)</h3>
                          <span className="text-xs text-gray-500">INR</span>
                        </div>
                        <div className="h-40 border border-gray-100 rounded-xl p-3 bg-gradient-to-b from-gray-50 to-white">
                          <div className="h-full flex items-end gap-2">
                            {[...Array(6)].map((_, idx) => {
                              const monthIdx = (new Date().getMonth() - idx + 12) % 12;
                              const monthData = analytics.months.find(m => m.monthIndex === monthIdx);
                              const height = monthData ? (monthData.sales / analytics.maxValue) * 100 : 0;
                              return (
                                <div key={idx} className="flex-1 flex flex-col items-center">
                                  <div
                                    className="w-full rounded-t-lg bg-gradient-to-t from-purple-600 to-purple-400"
                                    style={{ height: `${height}%` }}
                                  />
                                  <div className="mt-2 text-xs text-gray-500">
                                    {MONTH_LABELS[monthIdx]}
                                  </div>
                                </div>
                              );
                            }).reverse()}
                          </div>
                        </div>
                      </div>

                      {/* Top Customers */}
                      <div>
                        <h3 className="text-sm md:text-base font-semibold text-gray-700 mb-3">Top Customers by Revenue</h3>
                        <div className="space-y-2">
                          {topCustomers.map((customer, idx) => (
                            <div key={customer.id} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors duration-200">
                              <div className="flex items-center gap-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white ${idx === 0 ? 'bg-gradient-to-r from-yellow-500 to-amber-500' : idx === 1 ? 'bg-gradient-to-r from-gray-400 to-gray-500' : idx === 2 ? 'bg-gradient-to-r from-amber-700 to-amber-600' : 'bg-gradient-to-r from-gray-300 to-gray-400'}`}>
                                  {idx + 1}
                                </div>
                                <div>
                                  <div className="font-medium text-gray-800 text-sm">{customer.name}</div>
                                  <div className="text-xs text-gray-500">{fmt(customer.revenue, "INR")}</div>
                                </div>
                              </div>
                              <div className="text-xs font-medium text-gray-600">
                                {((customer.revenue / totalRevenue) * 100).toFixed(1)}%
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column - Premium Features & Insights */}
              <div className="lg:col-span-1">
                <div className="bg-gradient-to-br from-purple-50 to-white rounded-2xl shadow-lg border border-purple-100 p-4 md:p-6">
                  <h2 className="text-base md:text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                    <FiSettings className="w-4 h-4 md:w-5 md:h-5 text-purple-600" />
                    Premium Features
                  </h2>

                  <div className="space-y-3 md:space-y-4">
                    <PremiumFeature
                      icon={<FiPieChart className="w-4 h-4" />}
                      title="Advanced Analytics"
                      description="Deep insights into your business performance with predictive analytics"
                      onClick={() => setShowPremium(true)}
                    />
                    <PremiumFeature
                      icon={<FiTarget className="w-4 h-4" />}
                      title="Revenue Forecasting"
                      description="AI-powered revenue predictions and trend analysis"
                      onClick={() => setShowPremium(true)}
                    />
                    <PremiumFeature
                      icon={<FiBarChart2 className="w-4 h-4" />}
                      title="Performance Insights"
                      description="Detailed customer and product performance reports"
                      onClick={() => setShowPremium(true)}
                    />
                  </div>

                  {/* Upgrade CTA */}
                  <div className="mt-4 md:mt-6 p-3 md:p-4 rounded-xl bg-gradient-to-r from-purple-600 to-purple-700 text-white">
                    <h3 className="font-bold text-sm md:text-base mb-2">Unlock All Premium Features</h3>
                    <p className="text-xs md:text-sm text-purple-100 mb-3">Get advanced analytics, forecasting, and more</p>
                    <button
  onClick={async () => {
  try {
    const res = await fetch(
      `${BASE_URL}api/payments/premium/pay/`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("auth:token")}`,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await res.json();

    console.log("Premium payment response:", data); // 👈 IMPORTANT

    const redirectUrl =
      data?.data?.instrumentResponse?.redirectInfo?.url;

    if (!redirectUrl) {
      alert("PhonePe did not return redirect URL");
      return;
    }

    window.location.href = redirectUrl;
  } catch (err) {
    console.error(err);
    alert("Unable to start premium payment");
  }
}}

  className="w-full py-2 text-sm font-medium bg-white text-purple-700 rounded-lg hover:bg-purple-50"
>
  Buy Premium (Test ₹199)
</button>

                  </div>
                </div>

                {/* Quick Stats */}
                <div className="mt-4 md:mt-6 bg-white rounded-2xl shadow-lg border border-gray-200 p-4 md:p-6">
                  <h3 className="text-sm md:text-base font-bold text-gray-800 mb-3">Quick Stats</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Conversion Rate</span>
                      <span className="font-medium text-gray-800">24.5%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Avg Payment Days</span>
                      <span className="font-medium text-gray-800">12.3</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Customer Retention</span>
                      <span className="font-medium text-gray-800">78.2%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Invoice Aging</span>
                      <span className="font-medium text-gray-800">8.5 days</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Premium Quick Actions */}
            <div className="mt-4 md:mt-6 grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              <QuickAction
                icon={<FiFileText className="w-4 h-4 md:w-6 md:h-6" />}
                label="Batch Invoices"
                description="Create multiple invoices"
                onClick={() => nav("/invoice")}
                color="purple"
                compact={isMobile}
              />
              <QuickAction
                icon={<FiUsers className="w-4 h-4 md:w-6 md:h-6" />}
                label="Customer Insights"
                description="Analytics & reports"
                onClick={() => nav("/customers")}
                color="green"
                compact={isMobile}
              />
              <QuickAction
                icon={<FiActivity className="w-4 h-4 md:w-6 md:h-6" />}
                label="Advanced Reports"
                description="Export & analyze"
                onClick={() => nav("/history")}
                color="amber"
                compact={isMobile}
              />
              <QuickAction
                icon={<FiSettings className="w-4 h-4 md:w-6 md:h-6" />}
                label="Settings"
                description="Preferences & setup"
                onClick={() => nav("/profile")}
                color="blue"
                compact={isMobile}
              />
            </div>
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed inset-x-0 bottom-0 border-t border-gray-200 bg-white/95 backdrop-blur-sm">
        <div className="flex items-center justify-around px-4 py-2">
          <button
            onClick={() => nav("/invoice")}
            className="flex flex-col items-center justify-center p-2 text-gray-600 hover:text-blue-600 transition-colors duration-200"
          >
            <FiPlusCircle className="w-5 h-5" />
            <span className="text-xs mt-1">New</span>
          </button>
          <button
            onClick={() => nav("/customers")}
            className="flex flex-col items-center justify-center p-2 text-gray-600 hover:text-blue-600 transition-colors duration-200"
          >
            <FiUsers className="w-5 h-5" />
            <span className="text-xs mt-1">Customers</span>
          </button>
          <button
            onClick={() => nav("/history")}
            className="flex flex-col items-center justify-center p-2 text-gray-600 hover:text-blue-600 transition-colors duration-200"
          >
            <FiActivity className="w-5 h-5" />
            <span className="text-xs mt-1">History</span>
          </button>
          <button
            onClick={() => setShowPremium(!showPremium)}
            className="flex flex-col items-center justify-center p-2 text-gray-600 hover:text-purple-600 transition-colors duration-200"
          >
            <FiBarChart2 className="w-5 h-5" />
            <span className="text-xs mt-1">{showPremium ? "Standard" : "Premium"}</span>
          </button>
        </div>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="fixed inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="text-center">
            <div className="w-12 h-12 md:w-16 md:h-16 mx-auto mb-3 md:mb-4 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin"></div>
            <div className="text-gray-700 font-medium text-sm md:text-base">Loading dashboard...</div>
          </div>
        </div>
      )}
    </div>
  );
}