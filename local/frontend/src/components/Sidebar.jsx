// src/components/Sidebar.jsx
import React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { logoutLocal } from "../lib/auth";

function NavItem({ to, label, icon, onClick, active }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={[
        "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors no-underline",
        active
          ? "bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-md"
          : "text-gray-700 hover:bg-gradient-to-r hover:from-blue-50 hover:to-blue-100 hover:text-blue-700",
      ].join(" ")}
      style={{ textDecoration: "none" }}
    >
      <span
        className={[
          "flex h-8 w-8 items-center justify-center rounded-xl text-[13px]",
          active
            ? "bg-white/20 text-white border border-white/30"
            : "border border-gray-200 bg-white group-hover:border-blue-200 group-hover:bg-blue-50",
        ].join(" ")}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {icon}
        </svg>
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}

export default function Sidebar({ open, setOpen }) {
  const { pathname } = useLocation();
  const nav = useNavigate();

  const closeOnMobile = () => setOpen?.(false);

  const handleLogout = () => {
    logoutLocal();
    nav("/");
    setOpen?.(false);
  };

  return (
    <>
      {/* Dim overlay on mobile */}
      <div
        onClick={() => setOpen?.(false)}
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity md:hidden ${
          open
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        className={[
          "fixed top-0 left-0 z-50 h-full",
          "w-64 md:w-56 lg:w-56",
          "bg-white text-gray-700 border-r border-gray-200 shadow-lg",
          "flex flex-col",
          "transform transition-transform duration-200",
          open ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        ].join(" ")}
      >
        {/* BRANDING HEADER */}
        <div className="flex items-center justify-between px-4 h-[56px] bg-gradient-to-r from-blue-600 to-blue-700 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="relative flex h-8 w-8 items-center justify-center rounded-sm bg-white shadow-md overflow-hidden">
              <img
                src="/logo.png"
                alt="Di Invoice"
                // className="h-full w-full object-contain p-1"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                  e.currentTarget.parentElement.innerHTML = `
                    <div class="h-full w-full flex items-center justify-center bg-gradient-to-r from-blue-500 to-blue-600 text-white font-bold text-lg">
                      Di
                    </div>
                  `;
                }}
              />
            </div>
            <div className="hidden md:block leading-tight">
              <div className="text-sm font-semibold tracking-tight text-white">
                Di Invoice
              </div>
              <div className="text-[11px] text-blue-100">
                Professional Billing
              </div>
            </div>
          </div>

          <button
            className="md:hidden rounded-full border border-white/20 px-2 py-1 text-[11px] text-white hover:bg-white/10"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </div>

        {/* NAVIGATION */}
        <div className="flex-1 overflow-y-auto px-3 pb-4 pt-3 text-xs">
          <div className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-500">
            Menu
          </div>

          <nav className="space-y-1">
            <NavItem
              to="/app"
              label="Dashboard"
              active={pathname === "/app" || pathname === "/"}
              onClick={closeOnMobile}
              icon={
                <>
                  <path d="M4 11.5 12 4l8 7.5" />
                  <path d="M6 10v9h4v-5h4v5h4v-9" />
                </>
              }
            />

            <NavItem
              to="/invoice"
              label="Create Invoice"
              active={pathname === "/invoice"}
              onClick={closeOnMobile}
              icon={
                <>
                  <path d="M8 4h7l5 5v11H8z" />
                  <path d="M8 4v16H4V4z" />
                  <path d="M13 4v5h5" />
                </>
              }
            />

            <NavItem
              to="/customers"
              label="Customers"
              active={pathname === "/customers"}
              onClick={closeOnMobile}
              icon={
                <>
                  <path d="M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
                  <path d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
                  <path d="M4 20a4 4 0 0 1 7.5-2.5" />
                  <path d="M20 20a4 4 0 0 0-7.5-2.5" />
                </>
              }
            />

            <NavItem
              to="/history"
              label="Invoice History"
              active={pathname === "/history"}
              onClick={closeOnMobile}
              icon={
                <>
                  <path d="M4 4v5h5" />
                  <path d="M5 13a7 7 0 1 0 1.5-4.3" />
                  <path d="M12 8v5l3 2" />
                </>
              }
            />

            <NavItem
              to="/profile"
              label="Profile"
              active={pathname === "/profile"}
              onClick={closeOnMobile}
              icon={
                <>
                  <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4z" />
                  <path d="M5 20a7 7 0 0 1 14 0" />
                </>
              }
            />
          </nav>

          {/* Quick Stats Section */}
          <div className="mt-6 px-1">
            <div className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gray-500">
              Quick Stats
            </div>
            <div className="rounded-xl bg-gradient-to-r from-blue-50 to-blue-100 border border-blue-200 p-3">
              <div className="text-[11px] font-medium text-blue-700 mb-1">This Month</div>
              <div className="text-base font-bold text-gray-800">₹1,24,856</div>
              <div className="text-[10px] text-blue-600">+12.5% from last month</div>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="border-t border-gray-200 px-3 pb-3 pt-2 text-xs">
          <button
            onClick={handleLogout}
            className="mb-2 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-gray-700 hover:bg-gradient-to-r hover:from-red-50 hover:to-red-100 hover:text-red-700 transition-colors"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-gray-200 bg-white">
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10 5H5v14h5" />
                <path d="M15 12H9" />
                <path d="m18 9 3 3-3 3" />
              </svg>
            </span>
            Logout
          </button>

          <div className="text-center text-[11px] text-gray-500">
            © {new Date().getFullYear()} DiracAI
          </div>
        </div>
      </aside>
    </>
  );
}