// src/components/AvatarMenu.jsx
import React, { useState } from "react";
import { FiUser, FiClock, FiLogOut, FiChevronDown } from "react-icons/fi";

export default function AvatarMenu({ profile, onEdit, onHistory, onLogout }) {
  const [open, setOpen] = useState(false);

  // Best display name
  const rawName = (
    profile?.fullName ||
    profile?.name ||
    profile?.username ||
    profile?.email ||
    "User"
  ).trim();

  const firstName = rawName.split(" ")[0] || "User";
  const firstInitial = firstName[0]?.toUpperCase() || "U";

  const handleLogoutClick = () => {
    setOpen(false);
    const confirmed = window.confirm("Are you sure you want to log out?");
    if (confirmed && onLogout) {
      onLogout();
    }
  };

  return (
    <div className="relative">
      {/* Avatar Button — pill */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="
          flex items-center gap-2
          rounded-full border border-slate-200
          bg-white/90 px-2.5 py-1.5
          text-xs font-medium text-slate-700
          shadow-sm backdrop-blur
          hover:border-sky-400/70 hover:bg-slate-50 hover:shadow-md
          transition-all
        "
      >
        {/* Profile Image or Initial */}
        {profile?.photo ? (
          <img
            src={profile.photo}
            alt="profile"
            className="h-7 w-7 rounded-full object-cover shadow-sm"
          />
        ) : (
          <div
            className="
              h-7 w-7 rounded-full
              bg-gradient-to-br from-sky-500 to-blue-600
              text-white flex items-center justify-center
              text-xs font-semibold shadow-sm
            "
          >
            {firstInitial}
          </div>
        )}

        {/* First Name */}
        <span className="hidden sm:inline text-xs font-semibold text-slate-800">
          {firstName}
        </span>

        {/* Chevron */}
        <FiChevronDown
          className={`
            text-[11px] text-slate-400 transition-transform
            ${open ? "rotate-180" : ""}
          `}
        />
      </button>

      {/* Dropdown */}
      {open && (
        <div
          className="
            absolute right-0 mt-2 w-64
            rounded-2xl border border-slate-200
            bg-white/95 shadow-xl ring-1 ring-slate-900/5
            backdrop-blur-sm z-50 overflow-hidden
          "
        >
          {/* Header */}
          <div className="p-3 bg-gradient-to-r from-slate-50 to-slate-100 border-b flex items-center gap-3">
            {profile?.photo ? (
              <img
                src={profile.photo}
                alt="profile"
                className="h-10 w-10 rounded-xl object-cover shadow-sm"
              />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-slate-800 text-white grid place-items-center text-lg font-semibold shadow-sm">
                {firstInitial}
              </div>
            )}

            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-900">
                {rawName}
              </div>
              <div className="truncate text-[11px] text-slate-500">
                {profile?.username || profile?.email || ""}
              </div>
            </div>
          </div>

          {/* Menu items */}
          <button
            className="
              w-full flex items-center gap-2
              px-4 py-2.5 text-sm text-slate-700
              hover:bg-slate-50/90 transition
            "
            onClick={() => {
              setOpen(false);
              onEdit && onEdit();
            }}
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-sky-50 text-sky-600 text-sm">
              <FiUser />
            </span>
            <span>Edit Profile</span>
          </button>

          <button
            className="
              w-full flex items-center gap-2
              px-4 py-2.5 text-sm text-slate-700
              hover:bg-slate-50/90 transition
            "
            onClick={() => {
              setOpen(false);
              onHistory && onHistory();
            }}
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 text-sm">
              <FiClock />
            </span>
            <span>History</span>
          </button>

          <div className="border-t my-1" />

          <button
            className="
              w-full flex items-center gap-2
              px-4 py-2.5 text-sm text-red-600
              hover:bg-red-50/90 transition
            "
            onClick={handleLogoutClick}
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-red-50 text-red-600 text-sm">
              <FiLogOut />
            </span>
            <span>Log Out</span>
          </button>
        </div>
      )}
    </div>
  );
}
