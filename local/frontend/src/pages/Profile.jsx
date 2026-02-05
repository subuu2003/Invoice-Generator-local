// src/pages/Profile.jsx

import React, {
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react";
import { FiSave, FiX, FiUpload, FiUser, FiBriefcase, FiMapPin, FiImage } from "react-icons/fi";
import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";
import { getCurrentUser, logout } from "../lib/auth";
import { useNavigate } from "react-router-dom";
import { nsKeys } from "../lib/storage";
import { Country, State } from "country-state-city";
import { getMyProfile, updateMyProfile } from "../api/profileApi";
import { BASE_URL } from "../config";

const apiBaseNoSlash = BASE_URL.replace(/\/+$/, "");

export default function Profile() {
  const nav = useNavigate();
  const current = getCurrentUser();
  const keys = nsKeys();

  useEffect(() => {
    if (!current) nav("/signin");
  }, [current, nav]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const formRootRef = useRef(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [logoError, setLogoError] = useState(false);
  const [removeLogoFlag, setRemoveLogoFlag] = useState(false);

  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(keys.profile) || "null") || {};
    } catch {
      return {};
    }
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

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

  const countries = useMemo(() => Country.getAllCountries(), []);
  const states = useMemo(
    () => (form.countryCode ? State.getStatesOfCountry(form.countryCode) : []),
    [form.countryCode]
  );

  useEffect(() => {
    if (!form.countryCode) return;
    const s = State.getStatesOfCountry(form.countryCode);
    if (!form.stateCode || !s.find((x) => x.isoCode === form.stateCode)) {
      setForm((prev) => ({ ...prev, state: "", stateCode: "" }));
    }
  }, [form.countryCode]);

  useEffect(() => {
    let mounted = true;
    async function loadProfile() {
      try {
        const serverProfile = await getMyProfile();
        if (!mounted) return;
        const merged = { ...(profile || {}), ...(serverProfile || {}) };
        setProfile(merged);
        localStorage.setItem(keys.profile, JSON.stringify(merged));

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
  }, []);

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
  }, [profile]);

  useEffect(() => {
    if (profile && profile.logo) {
      const timestamp = new Date().getTime();
      const url = profile.logo.startsWith("http")
        ? `${profile.logo}?t=${timestamp}`
        : `${apiBaseNoSlash}${profile.logo.startsWith("/") ? "" : "/"}${
            profile.logo
          }?t=${timestamp}`;
      setLogoPreview(url);
      setLogoError(false);
    } else {
      setLogoPreview("");
      setLogoError(false);
    }
  }, [profile]);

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
    setSuccess("");

    const requiredOk =
      form.fullName &&
      form.personalEmail &&
      form.personalPhone &&
      form.businessName &&
      form.city &&
      form.countryCode &&
      form.stateCode;

    if (!requiredOk) {
      setError("Please fill all required fields (marked with *)");
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();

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

      if (form.logoFile) {
        formData.append("logo", form.logoFile);
      }

      if (removeLogoFlag) {
        formData.append("removeLogo", "true");
      }

      const updated = await updateMyProfile(formData);

      // If logo removal was requested, ensure it's removed from the response
      if (removeLogoFlag) {
        updated.logo = null;
      }

      localStorage.setItem(keys.profile, JSON.stringify(updated));
      setProfile(updated);

      if (removeLogoFlag) {
        // Logo was removed successfully
        setLogoPreview("");
        setLogoError(false);
        setRemoveLogoFlag(false);
      } else if (updated.logo) {
        // Logo was uploaded successfully
        const timestamp = new Date().getTime();
        const url = updated.logo.startsWith("http")
          ? `${updated.logo}?t=${timestamp}`
          : `${apiBaseNoSlash}${
              updated.logo.startsWith("/") ? "" : "/"
            }${updated.logo}?t=${timestamp}`;
        setLogoPreview(url);
      } else {
        // No logo
        setLogoPreview("");
        setLogoError(false);
      }

      // Clear the logoFile from form after successful save
      setForm((prev) => ({
        ...prev,
        logoFile: null,
      }));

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
    nav("/");
  }

  useEffect(() => {
    const root = formRootRef.current;
    if (!root) return;

    function handleGlobalSearch(e) {
      const raw = (e.detail || "").toString();
      const q = raw.trim().toLowerCase();

      const matches = new Set();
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
      const first = arr[0];
      if (first) {
        first.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    window.addEventListener("global-search", handleGlobalSearch);
    return () =>
      window.removeEventListener("global-search", handleGlobalSearch);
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
            onLogout={async () => {
              await logout();
              nav("/signin");
            }}
          />
        }
      />
      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <main className="pt-20 md:pl-64 px-4 md:px-6 pb-12">
        <div className="max-w-4xl mx-auto" ref={formRootRef}>
          {/* Header */}
          <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-800">
                Profile Settings
              </h1>
              <p className="mt-1 text-sm text-gray-600">
                Update your personal and business information
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors duration-200 flex items-center gap-2"
                onClick={handleCancel}
              >
                <FiX className="w-4 h-4" /> Cancel
              </button>
              <button
                className="px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl transition-all duration-200 flex items-center gap-2 shadow-lg hover:shadow-xl"
                onClick={handleSave}
                disabled={saving}
              >
                <FiSave className="w-4 h-4" /> {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>

          {/* Alerts */}
          {success && (
            <div className="mb-6 rounded-xl bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-700 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500"></div>
              {success}
            </div>
          )}

          {error && (
            <div className="mb-6 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-500"></div>
              {error}
            </div>
          )}

          {/* Main Form */}
          <div className="space-y-6">
            {/* Personal Information */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 md:p-6 shadow-lg">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                  <FiUser className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Personal Information</h2>
                  <p className="text-sm text-gray-500 mt-1">This appears on invoices and your account</p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Title
                    </label>
                    <select
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Full Name *
                    </label>
                    <input
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Personal Email *
                  </label>
                  <input
                    type="email"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Personal Phone *
                  </label>
                  <input
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
            </div>

            {/* Business Information */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 md:p-6 shadow-lg">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-purple-50 flex items-center justify-center">
                  <FiBriefcase className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Business Information</h2>
                  <p className="text-sm text-gray-500 mt-1">Company details for invoices</p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Business Name *
                  </label>
                  <input
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Business Email
                  </label>
                  <input
                    type="email"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Business Phone
                  </label>
                  <input
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    GSTIN (Optional)
                  </label>
                  <input
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="GSTIN number"
                    value={form.gstin}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        gstin: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Website & Social Links
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="https://yourwebsite.com, LinkedIn, Instagram"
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
                      className="px-3 py-2.5 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200"
                      onClick={handleAddLink}
                    >
                      + Add
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    Separate multiple links with commas
                  </p>
                </div>
              </div>
            </div>

            {/* Address */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 md:p-6 shadow-lg">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                  <FiMapPin className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Address</h2>
                  <p className="text-sm text-gray-500 mt-1">Your business location</p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Full Address
                  </label>
                  <textarea
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent h-32 resize-none"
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

                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      City *
                    </label>
                    <input
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Country *
                    </label>
                    <select
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      State / Province *
                    </label>
                    <select
                      className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
            </div>

            {/* Branding */}
            <div className="rounded-2xl border border-gray-200 bg-white p-5 md:p-6 shadow-lg">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                  <FiImage className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">Branding</h2>
                  <p className="text-sm text-gray-500 mt-1">Logo appears on invoices</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                <div className="flex-shrink-0">
                  {logoPreview && !logoError ? (
                    <div className="relative">
                      <img
                        src={logoPreview}
                        alt="Logo"
                        className="h-24 w-24 rounded-xl border-2 border-gray-200 object-contain bg-white shadow-sm"
                        onError={() => {
                          setLogoError(true);
                          setLogoPreview("");
                        }}
                      />
                    </div>
                  ) : (
                    <div className="h-24 w-24 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 flex items-center justify-center">
                      <FiImage className="w-8 h-8 text-gray-400" />
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-3">
                    Upload Logo
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;

                          setForm((f) => ({ ...f, logoFile: file }));

                          const reader = new FileReader();
                          reader.onload = () => {
                            setLogoPreview(String(reader.result || ""));
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                      <div className="px-4 py-2.5 text-sm font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors duration-200 flex items-center gap-2">
                        <FiUpload className="w-4 h-4" /> Choose File
                      </div>
                    </label>
                    {logoPreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm((f) => ({ ...f, logoFile: null }));
                          setLogoPreview("");
                          setLogoError(false);
                          setRemoveLogoFlag(true);
                        }}
                        className="px-4 py-2.5 text-sm font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors duration-200 flex items-center gap-2"
                      >
                        <FiX className="w-4 h-4" /> Remove
                      </button>
                    )}
                    <div className="text-xs text-gray-500">
                      PNG, JPG up to 2MB
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-gray-500">
                    Recommended: 200×200px transparent PNG for best results
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}