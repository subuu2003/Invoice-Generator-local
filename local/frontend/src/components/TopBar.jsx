// src/components/TopBar.jsx

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";

export default function TopBar({
  rightSlot,
  onHamburger,
  menuOpen = false,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  showSearch = true,
}) {
  const location = useLocation();
  const path = location.pathname || "";
  const [searchParams, setSearchParams] = useSearchParams();
  const inputRef = useRef(null);

  // Placeholder based on section
  const autoPlaceholder = useMemo(() => {
    if (path.startsWith("/invoice")) return "Search in invoices…";
    if (path.startsWith("/customers")) return "Search in customers…";
    if (path.startsWith("/history")) return "Search in invoice history…";
    if (path.startsWith("/profile")) return "Search profile settings…";
    return "Search dashboard…";
  }, [path]);

  const finalPlaceholder = searchPlaceholder || autoPlaceholder;

  // URL sync
  const getUrlQuery = () =>
    searchParams.get("q") || searchParams.get("search") || "";

  const [internalSearch, setInternalSearch] = useState(getUrlQuery());

  useEffect(() => {
    if (typeof searchValue === "string") return;
    setInternalSearch(getUrlQuery());
  }, [searchParams]);

  const value = typeof searchValue === "string" ? searchValue : internalSearch;

  const updateUrlQuery = (v) => {
    const next = new URLSearchParams(searchParams.toString());
    if (v && v.trim()) next.set("q", v.trim());
    else next.delete("q");
    setSearchParams(next, { replace: true });
  };

  const handleSearchChange = (e) => {
    const v = e.target.value;

    // 🔥 Emit global search event for profile auto-scroll logic
    window.dispatchEvent(new CustomEvent("global-search", { detail: v }));

    if (onSearchChange) onSearchChange(v);
    else {
      setInternalSearch(v);
      updateUrlQuery(v);
    }
  };

  // Shortcut "/"
  useEffect(() => {
    const keyHandler = (e) => {
      if (e.key === "/" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const tag = e.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;

        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", keyHandler);
    return () => window.removeEventListener("keydown", keyHandler);
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-40 h-14 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="flex h-full items-center px-3 md:px-4">
        
        {/* mobile menu */}
<button
  onClick={onHamburger}
  className="md:hidden flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm"
>
  {menuOpen ? (
    // X icon when sidebar is open
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 text-slate-700"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 6l12 12" />
      <path d="M18 6l-12 12" />
    </svg>
  ) : (
    // 3-line hamburger when sidebar is closed
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 text-slate-700"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h12" />
    </svg>
  )}
</button>


        <div className="hidden md:block md:w-44 lg:w-52" />

              {/* Search + right side */}
      <div className="flex flex-1 items-center gap-3 ml-4 md:ml-6 lg:ml-8">
        {showSearch && (
          <div className="group/search flex-1 max-w-[11rem] md:max-w-xs transition-all duration-200 focus-within:max-w-md">
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 focus-within:border-sky-500">
              <svg
                className="h-4 w-4 text-slate-400"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="6" />
                <path d="m16 16 4 4" />
              </svg>
              <input
                ref={inputRef}
                value={value}
                onChange={handleSearchChange}
                placeholder={finalPlaceholder}
                className="w-full bg-transparent text-xs md:text-sm outline-none"
              />
            </div>
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          {rightSlot}
        </div>
      </div>

      </div>
    </header>
  );
}
