// src/pages/Profile.jsx

import React, {
  useEffect,
  useMemo,
  useState,
  useRef, // 👈 needed for root ref
} from "react";
import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";
import { getCurrentUser, logout } from "../lib/auth"; // 🔄 use full logout
import { useNavigate } from "react-router-dom";
import { nsKeys } from "../lib/storage";
import { Country, State } from "country-state-city";
import { getMyProfile, updateMyProfile } from "../api/profileApi";
import { BASE_URL } from "../config";

// 🔽 helper to build logo URLs safely
const apiBaseNoSlash = BASE_URL.replace(/\/+$/, "");

export default function Profile() {
  const nav = useNavigate();
  const current = getCurrentUser();
  const keys = nsKeys();

  useEffect(() => {
    if (!current) nav("/signin");
  }, [current, nav]);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  // root ref for search → scroll → highlight
  const formRootRef = useRef(null);

  // logo preview
  const [logoPreview, setLogoPreview] = useState("");

  // base profile from localStorage
  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(keys.profile) || "null") || {};
    } catch {
      return {};
    }
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(""); // ✅ success state
  const [saving, setSaving] = useState(false);

  // ---- form state (new structure) ----
  const [form, setForm] = useState({
    title: profile.title || "Mr",
    fullName: profile.fullName || "",
    personalEmail:
      profile.personalEmail || profile.email || current?.email || "",
    personalPhone: profile.personalPhone || profile.phone || "",
    businessName: profile.businessName || profile.company || "",
    businessEmail: profile.businessEmail || "",
    businessPhone: profile.businessPhone || "",
    website: profile.website || "",
    gstin: profile.gstin || "",
    address: profile.address || "",
    city: profile.city || "",
    country: profile.country || "",
    countryCode: profile.countryCode || "",
    state: profile.state || "",
    stateCode: profile.stateCode || "",
  });

  // Countries / states
  const countries = useMemo(() => Country.getAllCountries(), []);
  const states = useMemo(
    () => (form.countryCode ? State.getStatesOfCountry(form.countryCode) : []),
    [form.countryCode]
  );

  // Ensure state is valid when country changes
  useEffect(() => {
    if (!form.countryCode) return;
    const s = State.getStatesOfCountry(form.countryCode);
    if (!form.stateCode || !s.find((x) => x.isoCode === form.stateCode)) {
      setForm((prev) => ({ ...prev, state: "", stateCode: "" }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.countryCode]);

  // Load profile from backend once, merge with local
  useEffect(() => {
    let mounted = true;
    async function loadProfile() {
      try {
        const serverProfile = await getMyProfile();
        if (!mounted) return;
        const merged = { ...(profile || {}), ...(serverProfile || {}) };
        setProfile(merged);
        localStorage.setItem(keys.profile, JSON.stringify(merged));

        // sync form with merged profile
        setForm({
          title: merged.title || "Mr",
          fullName: merged.fullName || "",
          personalEmail:
            merged.personalEmail || merged.email || current?.email || "",
          personalPhone: merged.personalPhone || merged.phone || "",
          businessName: merged.businessName || merged.company || "",
          businessEmail: merged.businessEmail || "",
          businessPhone: merged.businessPhone || "",
          website: merged.website || "",
          gstin: merged.gstin || "",
          address: merged.address || "",
          city: merged.city || "",
          country: merged.country || "",
          countryCode: merged.countryCode || "",
          state: merged.state || "",
          stateCode: merged.stateCode || "",
        });
      } catch (e) {
        console.info("Profile: failed to load from backend, using local copy", e);
      }
    }
    loadProfile();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // when profile changes locally (e.g. from another place), keep form in sync
  useEffect(() => {
    setForm((prev) => ({
      title: profile.title || prev.title || "Mr",
      fullName: profile.fullName || prev.fullName || "",
      personalEmail:
        profile.personalEmail ||
        profile.email ||
        prev.personalEmail ||
        current?.email ||
        "",
      personalPhone:
        profile.personalPhone ||
        profile.phone ||
        prev.personalPhone ||
        "",
      businessName:
        profile.businessName ||
        profile.company ||
        prev.businessName ||
        "",
      businessEmail: profile.businessEmail || prev.businessEmail || "",
      businessPhone: profile.businessPhone || prev.businessPhone || "",
      website: profile.website || prev.website || "",
      gstin: profile.gstin || prev.gstin || "",
      address: profile.address || prev.address || "",
      city: profile.city || prev.city || "",
      country: profile.country || prev.country || "",
      countryCode: profile.countryCode || prev.countryCode || "",
      state: profile.state || prev.state || "",
      stateCode: profile.stateCode || prev.stateCode || "",
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  // when profile (from backend/local) changes, update logo preview URL
  useEffect(() => {
    if (profile && profile.logo) {
      const url = profile.logo.startsWith("http")
        ? profile.logo
        : `${apiBaseNoSlash}${profile.logo.startsWith("/") ? "" : "/"}${
            profile.logo
          }`;
      setLogoPreview(url);
    }
  }, [profile]);

  // ---- handlers ----

  function handleCountryChange(ev) {
    const code = ev.target.value;
    const c = countries.find((x) => x.isoCode === code);
    setForm((prev) => ({
      ...prev,
      countryCode: code,
      country: c?.name || "",
      stateCode: "",
      state: "",
    }));
  }

  function handleStateChange(ev) {
    const code = ev.target.value;
    const s = states.find((x) => x.isoCode === code);
    setForm((prev) => ({
      ...prev,
      stateCode: code,
      state: s?.name || "",
    }));
  }

  function handleAddLink() {
    setForm((prev) => {
      const current = prev.website || "";
      if (!current.trim()) return { ...prev, website: "" };
      const needsComma = !current.trim().endsWith(",");
      return {
        ...prev,
        website: current.trim() + (needsComma ? ", " : " "),
      };
    });
  }

  async function handleSave() {
    setError("");
    setSuccess(""); // clear previous success

    const requiredOk =
      form.fullName &&
      form.personalEmail &&
      form.personalPhone &&
      form.businessName &&
      form.city &&
      form.countryCode &&
      form.stateCode;

    if (!requiredOk) {
      setError(
        "Please fill all required fields (everything except GSTIN & links)."
      );
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();

      // Personal
      formData.append("fullName", form.fullName || "");
      formData.append("email", form.personalEmail || "");
      formData.append("phone", form.personalPhone || "");
      formData.append("company", form.businessName || "");
      formData.append("gstin", form.gstin || "");
      formData.append("city", form.city || "");
      formData.append("country", form.country || "");
      formData.append("countryCode", form.countryCode || "");
      formData.append("state", form.state || "");
      formData.append("stateCode", form.stateCode || "");
      formData.append("dialCode", form.dialCode || "");
      formData.append("website", form.website || "");
      formData.append("businessEmail", form.businessEmail || "");
      formData.append("businessPhone", form.businessPhone || "");
      formData.append("address", form.address || "");

      // ✅ append logo file if selected
      if (form.logoFile) {
        formData.append("logo", form.logoFile);
      }

      const updated = await updateMyProfile(formData);

      // keep profile in localStorage + state
      localStorage.setItem(keys.profile, JSON.stringify(updated));
      setProfile(updated);

      // update logo preview from backend response, if present
      if (updated.logo) {
        const url = updated.logo.startsWith("http")
          ? updated.logo
          : `${apiBaseNoSlash}${
              updated.logo.startsWith("/") ? "" : "/"
            }${updated.logo}`;
        setLogoPreview(url);
      }

      // ✅ success feedback
      setSuccess("Profile updated successfully!");
      setTimeout(() => {
        setSuccess("");
      }, 3000);
    } catch (err) {
      console.error("Profile save failed:", err);
      setError("Something went wrong saving your profile.");
    } finally {
      setSaving(false);
    }
  }

  function handleCancel() {
    nav(-1);
  }

  /* ---------------------------------------------------
   *  🔍 GLOBAL SEARCH → MULTI-FIELD SNAP HIGHLIGHT
   * --------------------------------------------------- */
  useEffect(() => {
    const root = formRootRef.current;
    if (!root) return;

    function clearHighlight(el) {
      // restore previous styles if stored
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
        // store previous once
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

      // Clear any previous highlights first
      clearAllHighlights();

      if (!q) return;

      const matches = new Set();

      // 1️⃣ Try: match label text
      const labels = Array.from(root.querySelectorAll("label"));
      for (const label of labels) {
        const text = (label.textContent || "").toLowerCase();
        if (!text.includes(q)) continue;

        let field =
          label.querySelector("input, textarea, select") ||
          (label.nextElementSibling &&
            label.nextElementSibling.querySelector &&
            label.nextElementSibling.querySelector(
              "input, textarea, select"
            )) ||
          label.nextElementSibling;

        if (
          field &&
          !["INPUT", "TEXTAREA", "SELECT"].includes(field.tagName)
        ) {
          const inner = field.querySelector?.("input, textarea, select");
          if (inner) field = inner;
        }

        if (
          field &&
          ["INPUT", "TEXTAREA", "SELECT"].includes(field.tagName)
        ) {
          matches.add(field);
        }
      }

      // 2️⃣ Fallback: match placeholder text if no label hit
      if (matches.size === 0) {
        const fields = Array.from(
          root.querySelectorAll(
            "input[placeholder], textarea[placeholder], select[placeholder]"
          )
        );
        for (const field of fields) {
          const ph =
            (field.getAttribute("placeholder") || "").toLowerCase();
          if (ph.includes(q)) {
            matches.add(field);
          }
        }
      }

      if (matches.size === 0) return;

      const arr = Array.from(matches);

      // apply highlight to all matches
      arr.forEach((el) => applyHighlight(el));

      // scroll to first match (DO NOT focus → keep typing in search box)
      const first = arr[0];
      if (first) {
        first.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      // snap off cleanly for all after 2s
      setTimeout(() => {
        arr.forEach((el) => {
          // Only clear if still marked as highlighted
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
            onLogout={async () => {
              await logout(); // 🔄 use full logout (clears tokens + firebase)
              nav("/signin"); // go to signin page
            }}
          />
        }
      />
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <main className="pt-16 md:pl-60 px-4 pb-10">
        <div className="max-w-6xl mx-auto" ref={formRootRef}>
          {/* Header row */}
          <div className="flex items-center justify-between mt-2 mb-4">
            <h1 className="text-xl font-semibold text-slate-900">
              Profile
            </h1>
            <div className="flex gap-2">
              <button className="btn" onClick={handleCancel}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>

          {/* Card */}
          <div className="card p-5 md:p-6 space-y-6">
            {success && (
              <div className="mb-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-700">
                {success}
              </div>
            )}

            {error && (
              <div className="mb-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* Personal Information */}
            <section className="rounded-2xl bg-slate-50/80 border border-slate-200 px-4 py-4 md:px-5 md:py-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Personal Information
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  This information appears on invoices and in your account.
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-3">
                <div className="grid grid-cols-[120px,1fr] gap-2 md:col-span-2">
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1">
                      Title
                    </label>
                    <select
                      className="input w-full"
                      value={form.title}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          title: e.target.value,
                        }))
                      }
                    >
                      <option value="Mr">Mr</option>
                      <option value="Ms">Ms</option>
                      <option value="Mrs">Mrs</option>
                      <option value="Dr">Dr</option>
                      <option value="Prof">Prof</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1">
                      Full name *
                    </label>
                    <input
                      className="input w-full"
                      placeholder="Your full name"
                      value={form.fullName}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          fullName: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Personal email *
                  </label>
                  <input
                    type="email"
                    className="input w-full"
                    placeholder="you@example.com"
                    value={form.personalEmail}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        personalEmail: e.target.value,
                      }))
                    }
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Personal phone *
                  </label>
                  <input
                    className="input w-full"
                    placeholder="Phone number"
                    value={form.personalPhone}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        personalPhone: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            </section>

            {/* Business Information */}
            <section className="rounded-2xl bg-slate-50/80 border border-slate-200 px-4 py-4 md:px-5 md:py-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Business Information
                </h2>
              </div>

              <div className="grid md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Business / company name *
                  </label>
                  <input
                    className="input w-full"
                    placeholder="Your company name"
                    value={form.businessName}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        businessName: e.target.value,
                      }))
                    }
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Business email
                  </label>
                  <input
                    type="email"
                    className="input w-full"
                    placeholder="billing@company.com"
                    value={form.businessEmail}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        businessEmail: e.target.value,
                      }))
                    }
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Business phone
                  </label>
                  <input
                    className="input w-full"
                    placeholder="Office phone"
                    value={form.businessPhone}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        businessPhone: e.target.value,
                      }))
                    }
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Website &amp; social links
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      className="input flex-1"
                      placeholder="https://yourwebsite.com"
                      value={form.website}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          website: e.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="text-xs font-medium text-blue-600 hover:underline"
                      onClick={handleAddLink}
                    >
                      + Add link
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">
                    You can add multiple links separated by comma. Example:
                    website, LinkedIn, Instagram.
                  </p>
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    GSTIN
                  </label>
                  <input
                    className="input w-full"
                    placeholder="GSTIN (optional)"
                    value={form.gstin}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        gstin: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
            </section>

            {/* Address */}
            <section className="rounded-2xl bg-slate-50/80 border border-slate-200 px-4 py-4 md:px-5 md:py-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Address
                </h2>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-medium text-slate-600 block mb-1">
                    Full address
                  </label>
                  <textarea
                    className="input w-full h-24 resize-y"
                    placeholder="Street, area, landmark…"
                    value={form.address}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        address: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="grid md:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1">
                      City *
                    </label>
                    <input
                      className="input w-full"
                      placeholder="City"
                      value={form.city}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          city: e.target.value,
                        }))
                      }
                    />
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1">
                      Country *
                    </label>
                    <select
                      className="input w-full"
                      value={form.countryCode}
                      onChange={handleCountryChange}
                    >
                      <option value="">Select country</option>
                      {countries.map((c) => (
                        <option key={c.isoCode} value={c.isoCode}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-600 block mb-1">
                      State / province *
                    </label>
                    <select
                      className="input w-full"
                      value={form.stateCode}
                      onChange={handleStateChange}
                      disabled={!form.countryCode}
                    >
                      <option value="">
                        {form.countryCode
                          ? "Select state / province"
                          : "Select country first"}
                      </option>
                      {states.map((s) => (
                        <option key={s.isoCode} value={s.isoCode}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </section>

            {/* Branding */}
            <section className="rounded-2xl bg-slate-50/80 border border-slate-200 px-4 py-4 md:px-5 md:py-5">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Branding
                </h2>
                <p className="text-xs text-slate-500">
                  This logo appears on invoices.
                </p>
              </div>

              <div className="flex items-center gap-4">
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt="Logo"
                    className="h-16 w-16 rounded-md border object-contain bg-white"
                  />
                ) : (
                  <div className="h-16 w-16 rounded-md border flex items-center justify-center text-xs text-slate-400">
                    No Logo
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;

                    // store file to send on save
                    setForm((f) => ({ ...f, logoFile: file }));

                    // instant preview
                    const reader = new FileReader();
                    reader.onload = () => {
                      setLogoPreview(String(reader.result || ""));
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
