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
          ? "bg-blue-900/20 border border-blue-500/30 text-blue-300 shadow-sm"
          : "text-slate-200 hover:bg-slate-800 hover:text-white",
      ].join(" ")}
      style={{ textDecoration: "none" }}
    >
      <span
        className={[
          "flex h-8 w-8 items-center justify-center rounded-xl border text-[13px]",
          active
            ? "border-blue-500 bg-blue-500/20 text-blue-300"
            : "border-slate-700 bg-slate-900/60 group-hover:border-slate-500",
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
          "bg-slate-900 text-slate-200 border-r border-slate-800 shadow-xl",
          "flex flex-col",
          "transform transition-transform duration-200",
          open ? "translate-x-0" : "-translate-x-full md:translate-x-0",
        ].join(" ")}
      >
        {/* BRANDING HEADER (now aligned perfectly with topbar height) */}
        <div className="flex items-center justify-between px-4 h-[56px] bg-gradient-to-br from-slate-900 to-slate-950 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white shadow-md overflow-hidden">
              <span className="pointer-events-none select-none">Di</span>

              <img
                src="/logo.png"
                alt="Di Invoice"
                className="absolute inset-0 h-full w-full object-contain"
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            </div>
            <div className="hidden md:block leading-tight">
              <div className="text-sm font-semibold tracking-tight">
                Di Invoice
              </div>
              <div className="text-[11px] text-slate-400">
                Billing & GST Suite
              </div>
            </div>
          </div>

          <button
            className="md:hidden rounded-full border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </div>

        {/* NAVIGATION */}
        <div className="flex-1 overflow-y-auto px-3 pb-4 pt-3 text-xs">
          <div className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">
            Menu
          </div>

          <nav className="space-y-1">
            <NavItem
              to="/app"
              label="Home"
              active={pathname === "/app"}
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
              label="History"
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
        </div>

        {/* FOOTER */}
        <div className="border-t border-slate-800 px-3 pb-3 pt-2 text-xs">
          <button
            onClick={handleLogout}
            className="mb-2 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/70">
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

          <div className="text-center text-[11px] text-slate-500">
            © DiracAI
          </div>
        </div>
      </aside>
    </>
  );
}
