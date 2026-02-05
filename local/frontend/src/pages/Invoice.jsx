// src/pages/Invoice.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";
import { listTaxGroups, createTaxGroup } from "../services/taxGroups";

import {
  getCurrentUser,
  getUserProfile,
  logoutLocal,
} from "../lib/auth";
import {
  CURRENCIES,
  displayNum,
  fmt,
  inDaysISO,
  parseNum,
  todayISO,
  uid,
} from "../lib/helpers";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";

// API
import { getMyProfile, getInvoices, getCustomers } from "../api/profileApi";
import {
  createInvoice,
  getInvoice,
  updateInvoice,
} from "../services/invoices";
import { addCustomerHistory } from "../services/history";
import { BASE_URL } from "../config";

import {
  getInvoiceNumberSettings,
  updateInvoiceNumberSettings,
} from "../services/invoices";


const apiBaseNoSlash = BASE_URL.replace(/\/+$/, "");

function getAuthHeaders() {
  const user = getCurrentUser();
  const token = user?.access || user?.token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchInvoiceNumberSettings() {
  const res = await fetch(`${apiBaseNoSlash}/api/invoice-number-settings/`, {
    headers: getAuthHeaders(),
  });
  if (!res.ok) throw new Error("Failed to fetch invoice number settings");
  return res.json();
}

export async function saveInvoiceNumberSettings(data) {
  const res = await fetch(`${apiBaseNoSlash}/api/invoice-number-settings/`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
    },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to save invoice number settings");
  return res.json();
}




const templates = {
  default: {
    id: "default",
    name: "Default",
    description: "Your original invoice design",
    category: "professional",
  },
  modern: {
    id: "modern",
    name: "Modern Clean",
    description: "Professional minimalist design",
    category: "professional",
  },
  classic: {
    id: "classic",
    name: "Classic Professional",
    description: "Traditional business invoice",
    category: "professional",
  },
  minimal: {
    id: "minimal",
    name: "Minimal",
    description: "Clean and simple design",
    category: "simple",
  },
  elegant: {
    id: "elegant",
    name: "Elegant",
    description: "Sophisticated design with accents",
    category: "premium",
  },
  bold: {
    id: "bold",
    name: "Bold Modern",
    description: "Strong colors and modern typography",
    category: "creative",
  },
};

// 🔹 Preset GST tax groups (Zoho-style)
const TAX_GROUPS = [
  {
    id: "GST0",
    label: "GST 0%",
    rate: 0,
    description:
      "No GST applicable — exempt goods/services (education, books, some exports).",
  },
  {
    id: "GST5",
    label: "GST 5%",
    rate: 5,
    description:
      "Low-rate essential products (medicine, food, transport, basic goods).",
  },
  {
    id: "GST12",
    label: "GST 12%",
    rate: 12,
    description: "Standard category goods/services under GST.",
  },
  {
    id: "GST18",
    label: "GST 18%",
    rate: 18,
    description:
      "Most common GST rate — design work, software, SaaS, IT services, etc.",
  },
  {
    id: "GST28",
    label: "GST 28%",
    rate: 28,
    description:
      "Highest slab — luxury items like cars, tobacco, high-end products.",
  },
  {
    id: "CUSTOM",
    label: "New Tax System (Custom)",
    rate: null,
    description:
      "Allows you to define custom GST / CGST / SGST / IGST values manually.",
  },
];

/* ---------- Defaults ---------- */
const DEFAULT_INV = {
  number: "INV-0001",
  date: todayISO(),
  due: inDaysISO(7),
  currency: "INR",
  to: {
    name: "",
    email: "",
    phone: "",
    address: "",
    state: "",
    gstin: "",
    placeOfSupply: "",
  },
  toCompany: "",
  placeOfSupply: "",
  items: [
    {
      id: uid(),
      hsn: "",
      name: "Design Work",
      desc: "Landing page",
      qty: 1,
      price: 20000,
      gstPct: 18,
      cgstPct: 9,
      sgstPct: 9,
      igstPct: 0,
      utgstPct: 0,
    },
  ],
  discountPct: 0,
  discountMode: "PERCENT",
  discountAmountManual: 0,
  shipping: 0,
  notes: "Thanks for your business!",
  terms: "Payment due within 7 days.",
  taxTypes: { GST: false, CGST: false, SGST: false, IGST: false, UTGST: false },
  shipTo: {
    useSeparate: false,
    name: "",
    phone: "",
    email: "",
    address: "",
    state: "",
    gstin: "",
  },
  billingMode: "BUSINESS",
  taxGroupId: "",
};

/* ---------- PDF Preview Modal ---------- */
function PdfPreviewModal({ open, url, onClose, onPrint, onDownload }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/60 p-2 md:p-6 flex items-center justify-center">
      <div className="relative bg-white rounded-2xl shadow-2xl overflow-hidden w-full max-w-6xl mx-auto h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b bg-gradient-to-r from-gray-50 to-white">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
            <div className="text-sm font-semibold text-gray-700 ml-2">PDF Preview</div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors duration-200 flex items-center gap-2"
              onClick={onPrint}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Print
            </button>
            <button 
              className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-lg shadow-md transition-all duration-200 flex items-center gap-2"
              onClick={onDownload}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download
            </button>
            <button 
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors duration-200"
              onClick={onClose}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        <iframe
  title="invoice-pdf"
  src={url || "/invoice/print"} 
  className="w-full flex-1 border-0"
/>

      </div>
    </div>
  );
}

function InvoiceNumberConfigModal({
  open,
  config,
  onClose,
  onSave
}) {
  const [localConfig, setLocalConfig] = React.useState(config);

  React.useEffect(() => {
    if (open) setLocalConfig(config);
  }, [open, config]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">

        {/* Header */}
        <div className="p-5 border-b bg-gradient-to-r from-blue-600 to-blue-700">
          <h3 className="text-lg font-semibold text-white">
            Configure Invoice Number Preferences
          </h3>
          <p className="text-blue-100 text-xs mt-1">
            Your invoice numbers are set on auto-generate mode to save your time.
          </p>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">

          {/* Auto generate option */}
          <label className="flex gap-3 cursor-pointer">
            <input
              type="radio"
              checked={localConfig.autoGenerate && !localConfig.manualMode}
              onChange={() =>
                setLocalConfig(prev => ({
                  ...prev,
                  autoGenerate: true,
                  manualMode: false
                }))
              }
              className="mt-1 text-blue-600"
            />

            <div className="flex-1">
              <p className="text-sm font-medium text-gray-800">
                Continue auto-generating invoice numbers
              </p>

              {localConfig.autoGenerate && !localConfig.manualMode && (
                <div className="mt-4 grid grid-cols-2 gap-4">

                  {/* Prefix */}
                  <div>
                    <label className="text-xs font-medium text-gray-600">
                      Prefix
                    </label>
                    <input
                      type="text"
                      value={localConfig.prefix}
                      onChange={e =>
                        setLocalConfig(prev => ({
                          ...prev,
                          prefix: e.target.value
                        }))
                      }
                      className="mt-1 w-full px-3 py-2 border rounded-lg bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      placeholder="INV-"
                    />
                  </div>

                  {/* Next Number */}
                  <div>
                    <label className="text-xs font-medium text-gray-600">
  Next Number
</label>

<input
  type="text"
  value={localConfig.nextNumber}
  onChange={e => {
    // allow only digits but DO NOT pad
    const value = e.target.value.replace(/\D/g, '');
    setLocalConfig(prev => ({
      ...prev,
      nextNumber: value
    }));
  }}
  className="mt-1 w-full px-3 py-2 border rounded-lg bg-gray-50 font-mono
             focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
  placeholder="000015"
/>

<p className="text-xs text-gray-500 mt-1">
  Current format:&nbsp;
  {(localConfig.prefix || 'INV-')}
  {localConfig.nextNumber || '000001'}
</p>

                  </div>
                </div>
              )}
            </div>
          </label>

          {/* Manual mode */}
          <label className="flex gap-3 cursor-pointer">
            <input
              type="radio"
              checked={localConfig.manualMode}
              onChange={() =>
                setLocalConfig(prev => ({
                  ...prev,
                  manualMode: true,
                  autoGenerate: false
                }))
              }
              className="mt-1 text-blue-600"
            />

            <div className="flex-1">
              <p className="text-sm font-medium text-gray-800">
                Enter invoice numbers manually
              </p>

              {localConfig.manualMode && (
                <div className="mt-3 p-3 bg-gray-50 border rounded-lg text-xs text-gray-600">
                  <p className="font-medium mb-1">Hybrid Mode Behavior:</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>You can type any invoice number</li>
                    <li>If you enter a number higher than current counter, counter jumps forward</li>
                    <li>If you enter a lower number, counter stays unchanged</li>
                    <li>Deleted invoice numbers are never reused</li>
                  </ul>
                </div>
              )}
            </div>
          </label>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 flex justify-end gap-3 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm bg-gray-200 hover:bg-gray-300"
          >
            Cancel
          </button>

          <button
            onClick={() => {
              onSave(localConfig);
              onClose();
            }}
            className="px-4 py-2 rounded-xl text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 shadow"
          >
            Save Preferences
          </button>
        </div>
      </div>
    </div>
  );
}


/* ---------- CustomerPicker ---------- */
function CustomerPicker({ open, customers, onClose, onSelect, onAddCustomer }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const v = q.trim().toLowerCase();
    if (!v) return customers;
    return customers.filter((c) =>
      [
        c.personName,
        c.companyName,
        c.email,
        c.phone,
        c.gstin,
        c.state,
        c.address,
        c.placeOfSupply,
      ]
        .filter(Boolean)
        .some((s) => String(s).toLowerCase().includes(v))
    );
  }, [q, customers]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm grid place-items-center p-4 z-50">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-bold text-white">Select Customer</h3>
              <p className="text-blue-100 text-sm mt-1">Choose a customer for this invoice</p>
            </div>
            <div className="flex gap-2">
              <button 
                className="px-4 py-2 text-sm font-medium text-white bg-white/20 hover:bg-white/30 rounded-xl transition-all duration-200 flex items-center gap-2"
                onClick={onAddCustomer}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add Customer
              </button>
              <button 
                className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors duration-200"
                onClick={onClose}
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
          
          <div className="mt-4 relative">
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              className="w-full px-12 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-blue-200 focus:outline-none focus:ring-2 focus:ring-white/50 focus:border-transparent"
              placeholder="Search by name, company, email, phone, GSTIN, state, address…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        <div className="max-h-[60vh] overflow-auto p-2">
          {filtered.length === 0 ? (
            <div className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <h4 className="text-gray-700 font-medium mb-2">No customers found</h4>
              <p className="text-gray-500 text-sm">Try a different search term or add a new customer</p>
            </div>
          ) : (
            <div className="grid gap-3 p-2">
              {filtered.map((c) => (
                <div key={c.id} className="rounded-xl border border-gray-200 bg-white p-4 hover:border-blue-300 hover:shadow-md transition-all duration-200">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-start gap-3 mb-2">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-r from-blue-100 to-blue-200 flex items-center justify-center flex-shrink-0">
                          <span className="text-blue-700 font-semibold">
                            {(c.personName || "C")[0].toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <div className="font-semibold text-gray-800">{c.personName}</div>
                          <div className="text-sm text-gray-600 mt-1">{c.companyName || "—"}</div>
                        </div>
                      </div>
                      
                      <div className="grid sm:grid-cols-2 gap-3 text-sm">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                            </svg>
                            <span className="text-gray-600">{c.phone || "—"}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                            </svg>
                            <span className="text-gray-600">{c.email || "—"}</span>
                          </div>
                        </div>
                        
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                            <span className="text-gray-600 font-mono text-xs">{c.gstin || "—"}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            </svg>
                            <span className="text-gray-600">{c.state || "—"}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <button
                      className="ml-4 px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-lg transition-all duration-200 flex-shrink-0 self-start"
                      onClick={() => onSelect(c)}
                    >
                      Select
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Invoice page ---------- */
export default function Invoice() {
  const nav = useNavigate();
  const { id: invoiceId } = useParams();
  const isEditMode = !!invoiceId;

  const current = getCurrentUser();

  // backend profile (from API)
  const [profileApi, setProfileApi] = useState(null);

  // Customers from backend
  const [customers, setCustomers] = useState([]);

  // Which backend customer is selected (full object with id)
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  // INVOICE DATA – in memory only
  const [data, setData] = useState(DEFAULT_INV);

  // Payment information from backend (for PDF display)
  const [paymentInfo, setPaymentInfo] = useState({
    paid_amount: 0,
    outstanding_amount: 0,
  });

  // tax groups (built-in + custom slabs)
  const [taxGroups, setTaxGroups] = useState(TAX_GROUPS);

  // custom tax slab modal
  const [customTaxModalOpen, setCustomTaxModalOpen] = useState(false);
  const [customTaxForm, setCustomTaxForm] = useState({
    name: "",
    rate: "",
    description: "",
  });

  // custom tax dropdown + hover
  const [taxDropdownOpen, setTaxDropdownOpen] = useState(false);
  const [hoveredTaxId, setHoveredTaxId] = useState(null);
  const [showTaxHelp, setShowTaxHelp] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState("default");

  // mobile sidebar
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Customer picker
  const [pickerOpen, setPickerOpen] = useState(false);

  // Print content ref (HTML we rasterize to PDF)
  const printRef = useRef(null);

  // PDF preview state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");

  // saved popup
  const [savedPopup, setSavedPopup] = useState({ show: false, msg: "" });

  // unsaved (dirty) state tracking
  const [dirty, setDirty] = useState(false);
  const initialSnapshotRef = useRef(JSON.stringify(DEFAULT_INV));

  // Invoice number configuration state
  const [invoiceNumberModalOpen, setInvoiceNumberModalOpen] = useState(false);
  const [invoiceNumberConfig, setInvoiceNumberConfig] = useState({
    autoGenerate: true,
    prefix: "INV-",
    nextNumber: "000001",
    manualMode: false
  });

  const profileLocal = getUserProfile(current?.username) || {};

  // helper: update invoice data
  const update = (patch) => {
    const next = { ...data, ...patch };
    setData(next);
  };

  // Function to handle invoice number config changes
  const handleInvoiceNumberConfigChange = async (config) => {
  try {
    // Save to backend using authenticated axios client
    await updateInvoiceNumberSettings({
      autoGenerate: config.autoGenerate,
      manualMode: config.manualMode,
      prefix: config.prefix,
      nextNumber: Number(config.nextNumber || 1),
    });

    setInvoiceNumberConfig(config);

    if (config.autoGenerate && !isEditMode) {
      const prefix = config.prefix || "INV-";
     const nextNum = String(config.nextNumber || "1");
update({ number: prefix + nextNum });

    }
  } catch (e) {
    console.error("Failed to save invoice number settings:", e);
    alert("Failed to save invoice number settings. Please try again.");
  }
};


  // Handle auto next button click
  const handleAutoNextClick = async () => {
    // In edit mode, don't allow auto-next as it would change the existing invoice number
    if (isEditMode) {
      alert("Cannot auto-generate next number for existing invoices. Please edit the invoice number manually if needed.");
      return;
    }
    
    try {
const settings = await getInvoiceNumberSettings();
      
      if (settings.auto_generate && !settings.manual_mode) {
        // Auto-generate next number using backend settings
        const prefix = settings.prefix || "INV-";
const nextNum = String(settings.next_number);
        update({ number: prefix + nextNum });
      } else {
        // Manual mode - just increment locally
        const m = (data.number || "").match(/(\D*)(\d+)/);
        if (!m) return update({ number: data.number + "-1" });
        const prefix = m[1];
        const n = String(
          parseInt(m[2] || "0", 10) + 1
        ).padStart(m[2].length, "0");
        update({ number: prefix + n });
      }
    } catch (e) {
      console.warn("Failed to get settings for auto-next, using local logic");
      // Fallback to local logic (only for create mode)
      if (!isEditMode) {
        const m = (data.number || "").match(/(\D*)(\d+)/);
        if (!m) return update({ number: data.number + "-1" });
        const prefix = m[1];
        const n = String(
          parseInt(m[2] || "0", 10) + 1
        ).padStart(m[2].length, "0");
        update({ number: prefix + n });
      }
    }
  };

  // FETCH PROFILE ONCE
  useEffect(() => {
    const user = getCurrentUser();
    if (!user) return;
    (async () => {
      try {
        const profileFromServer = await getMyProfile();
        setProfileApi(profileFromServer || {});
      } catch (err) {
        console.error("❌ Failed loading profile from backend:", err);
      }
    })();
  }, []);

  // FETCH CUSTOMERS (backend)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const resp = await getCustomers();
        const arr = Array.isArray(resp)
          ? resp
          : resp && Array.isArray(resp.results)
          ? resp.results
          : [];
        if (mounted) setCustomers(arr);
      } catch (e) {
        console.error("❌ Failed to load customers for invoice page", e);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Load invoice number settings on page open
useEffect(() => {
  (async () => {
    try {
      const s = await getInvoiceNumberSettings();

      setInvoiceNumberConfig({
        autoGenerate: s.auto_generate,
        manualMode: s.manual_mode,
        prefix: s.prefix,
nextNumber: String(s.next_number),
      });

      // immediately apply number to invoice form
      if (s.auto_generate) {
        update({
number: s.prefix + String(s.next_number),
        });
      }
    } catch (err) {
      console.warn("Invoice number settings not found yet");
    }
  })();
}, []);


  // 🔁 EDIT MODE: load existing invoice (including tax, discount, shipping, notes, terms)
  useEffect(() => {
    if (!isEditMode || !invoiceId) return;
    if (!customers || customers.length === 0) return;

    (async () => {
      try {
        const inv = await getInvoice(invoiceId);

        // find customer object
        let customer = null;
        if (inv.customer) {
          customer =
            customers.find((c) => Number(c.id) === Number(inv.customer)) ||
            null;
        }

        // 1️⃣ Map items from backend
        const mappedItems = (inv.items || []).map((it) => {
          const qty = it.quantity ?? it.qty ?? 1;
          const price = Number(it.price ?? 0);

          return {
            id: it.id || uid(),
            hsn: it.hsn || "",
            name: it.name || "Item",
            desc: it.description || "",
            qty,
            price,

            // Try to read per-item tax from backend if it exists,
            // otherwise we'll rebuild it below.
            gstPct: Number(it.gst_pct ?? it.gstPct ?? 0),
            cgstPct: Number(it.cgst_pct ?? it.cgstPct ?? 0),
            sgstPct: Number(it.sgst_pct ?? it.sgstPct ?? 0),
            igstPct: Number(it.igst_pct ?? it.igstPct ?? 0),
            utgstPct: Number(it.utgst_pct ?? it.utgstPct ?? 0),
          };
        });

        const discountAmountFromApi =
          Number(inv.discount_amount ?? inv.discount ?? 0) || 0;
        const shippingFromApi =
          Number(inv.shipping_amount ?? inv.shipping ?? 0) || 0;

        let mappedData = {
          ...DEFAULT_INV,
          number: inv.invoice_number || DEFAULT_INV.number,
          date:
            (inv.date_created &&
              inv.date_created.toString().slice(0, 10)) || todayISO(),
          due:
            (inv.due_date && inv.due_date.toString().slice(0, 10)) ||
            inDaysISO(7),
          currency: "INR",
          items: mappedItems.length ? mappedItems : DEFAULT_INV.items,
          discountMode: "AMOUNT",
          discountAmountManual: discountAmountFromApi,
          discountPct: 0,
          shipping: shippingFromApi,
          notes: inv.notes || DEFAULT_INV.notes,
          terms: inv.terms || DEFAULT_INV.terms,
          taxGroupId: inv.tax_group || inv.tax_group_id || "",
          // default taxTypes will be fixed below
          taxTypes: DEFAULT_INV.taxTypes,
        };

        if (customer) {
          mappedData.to = {
            name: customer.personName || "",
            email: customer.email || "",
            phone: customer.phone || "",
            address: customer.address || "",
            state: customer.state || "",
            gstin: customer.gstin || "",
            placeOfSupply: customer.placeOfSupply || "",
          };
          mappedData.toCompany = customer.companyName || "";
          mappedData.placeOfSupply =
            customer.placeOfSupply || customer.state || "";
        }

        // 2️⃣ Rebuild tax from saved amounts so tax shows again in edit
        try {
          const subtotalFromItems = mappedItems.reduce(
            (s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0),
            0
          );

          // Prefer explicit tax amount fields if backend has them
          const cgstAmount = Number(inv.cgst_amount ?? 0);
          const sgstAmount = Number(inv.sgst_amount ?? 0);
          const igstAmount = Number(inv.igst_amount ?? 0);
          const utgstAmount = Number(inv.utgst_amount ?? 0);

          let totalTax = cgstAmount + sgstAmount + igstAmount + utgstAmount;

          // Fallback: derive tax from total if individual tax fields not present
          if ((!totalTax || isNaN(totalTax)) && subtotalFromItems > 0) {
            const totalFromApi = Number(inv.total_amount ?? 0);
            const discount = discountAmountFromApi;
            const shipping = shippingFromApi;
            totalTax = totalFromApi - subtotalFromItems + discount - shipping;
          }

          if (subtotalFromItems > 0 && totalTax > 0) {
            let effRate = (totalTax / subtotalFromItems) * 100;
            effRate = Math.round(effRate * 100) / 100; // round to 2 decimals

            // Try to map this rate back to one of the predefined tax groups
            let groupId = mappedData.taxGroupId || "";
            if (!groupId) {
              const match = TAX_GROUPS.find(
                (g) =>
                  g.rate !== null && Math.abs(Number(g.rate) - effRate) < 0.01
              );
              if (match) groupId = match.id;
              else if (effRate > 0) groupId = "CUSTOM";
            }

            // Decide same-state vs inter-state using customer + profile API
            const supplierState = (profileApi?.state || "")
              .toString()
              .trim()
              .toLowerCase();
            const customerState = (mappedData.to?.state || "")
              .toString()
              .trim()
              .toLowerCase();
            const sameState =
              supplierState &&
              customerState &&
              supplierState.length > 0 &&
              supplierState === customerState;

            // Apply per-item percentages based on effective rate
            const rebuiltItems = mappedItems.map((it) => {
              if (sameState) {
                return {
                  ...it,
                  gstPct: effRate,
                  cgstPct: effRate / 2,
                  sgstPct: effRate / 2,
                  igstPct: 0,
                  utgstPct: 0,
                };
              }
              // inter-state → IGST
              return {
                ...it,
                gstPct: effRate,
                cgstPct: 0,
                sgstPct: 0,
                igstPct: effRate,
                utgstPct: 0,
              };
            });

            mappedData = {
              ...mappedData,
              items: rebuiltItems,
              taxGroupId: groupId,
              taxTypes: sameState
                ? {
                    GST: false,
                    CGST: true,
                    SGST: true,
                    IGST: false,
                    UTGST: false,
                  }
                : {
                    GST: false,
                    CGST: false,
                    SGST: false,
                    IGST: true,
                    UTGST: false,
                  },
            };
          }
        } catch (taxErr) {
          console.warn("Failed to rebuild tax for edited invoice:", taxErr);
        }

        setData(mappedData);
        setSelectedCustomer(customer);
        initialSnapshotRef.current = JSON.stringify(mappedData);
        setDirty(false);

        // 3️⃣ Capture payment information from backend for PDF display
        setPaymentInfo({
          paid_amount: Number(inv.paid_amount ?? 0) || 0,
          outstanding_amount: Number(inv.outstanding_amount ?? 0) || 0,
        });
      } catch (err) {
        console.error("Failed to load invoice for editing", err);
        alert("Could not load this invoice. See console for details.");
      }
    })();
  }, [isEditMode, invoiceId, customers]);

  // 🔄 Load tax groups from backend (and merge with preset slabs)
  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const { results } = await listTaxGroups({ page_size: 100 });
        const backendGroups = results || [];

        if (!mounted) return;

        const mappedBackend = backendGroups.map((g) => ({
          id: g.id,                     // numeric primary key from backend
          label: g.name,                // shown in dropdown
          rate: Number(g.rate || 0),
          description:
            g.mode === "IGST"
              ? "Inter-state supply (IGST)"
              : g.mode === "CUSTOM"
              ? "Custom tax slab"
              : "Intra-state supply (CGST + SGST)",
          _backend: true,
        }));

        // Keep your preset Zoho-style slabs at the top
        setTaxGroups([...TAX_GROUPS, ...mappedBackend]);
      } catch (e) {
        console.warn("Failed to load tax groups from backend", e);
        // fallback: at least keep presets
        setTaxGroups(TAX_GROUPS);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const updateItem = (id, patch) => {
    const items = data.items.map((it) =>
      it.id === id ? { ...it, ...patch } : it
    );
    update({ items });
  };

  const addItem = () =>
    update({
      items: [
        ...data.items,
        {
          id: uid(),
          hsn: "",
          name: "",
          desc: "",
          qty: 1,
          price: 0,
          gstPct: 18,
          cgstPct: 9,
          sgstPct: 9,
          igstPct: 0,
          utgstPct: 0,
        },
      ],
    });

  const removeItem = (id) =>
    update({ items: data.items.filter((it) => it.id !== id) });

  // ensure taxTypes exists in stored data (merge safe)
  useEffect(() => {
    if (!data.taxTypes) update({ taxTypes: DEFAULT_INV.taxTypes });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // detect unsaved changes
  useEffect(() => {
    const snap = initialSnapshotRef.current || "";
    const now = JSON.stringify(data || {});
    setDirty(now !== snap);
  }, [data]);

  // warn on tab close / page reload if there are unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue =
        "You have unsaved changes. Are you sure you want to leave?";
      return "You have unsaved changes. Are you sure you want to leave?";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  // subtotal = sum of base item values (qty * price)
  const subtotal = useMemo(() => {
    return data.items.reduce((s, it) => {
      const base = (Number(it.qty) || 0) * (Number(it.price) || 0);
      return s + base;
    }, 0);
  }, [data.items]);

  // perLineTax: compute cgst, sgst, igst, utgst, gstTotal
  const perLineTax = useMemo(() => {
    const taxTypes = data.taxTypes || {};
    return data.items.map((it) => {
      const base = (Number(it.qty) || 0) * (Number(it.price) || 0);
      const gstPct = Number(it.gstPct || 0);

      const cgstPct = Number(it.cgstPct ?? (gstPct ? gstPct / 2 : 0));
      const sgstPct = Number(it.sgstPct ?? (gstPct ? gstPct / 2 : 0));
      const igstPct = Number(it.igstPct ?? gstPct);
      const utgstPct = Number(it.utgstPct ?? 0);

      const cgst = taxTypes.CGST ? base * (cgstPct / 100) : 0;
      const sgst = taxTypes.SGST ? base * (sgstPct / 100) : 0;
      const igst = taxTypes.IGST ? base * (igstPct / 100) : 0;
      const utgst = taxTypes.UTGST ? base * (utgstPct / 100) : 0;

      let gstTotal = 0;
      if (taxTypes.CGST || taxTypes.SGST || taxTypes.IGST || taxTypes.UTGST) {
        gstTotal = cgst + sgst + igst + utgst;
      } else if (taxTypes.GST) {
        gstTotal = base * (gstPct / 100);
      }

      return { id: it.id, base, cgst, sgst, igst, utgst, gstTotal };
    });
  }, [data.items, data.taxTypes]);

  const gstBreakdown = useMemo(() => {
  const firstItem = data.items[0];
  return {
    cgstTotal: perLineTax.reduce((s, t) => s + t.cgst, 0),
    sgstTotal: perLineTax.reduce((s, t) => s + t.sgst, 0),
    igstTotal: perLineTax.reduce((s, t) => s + t.igst, 0),
    utgstTotal: perLineTax.reduce((s, t) => s + t.utgst, 0),
    cgstRate: firstItem?.cgstPct || 0,
    sgstRate: firstItem?.sgstPct || 0,
    igstRate: firstItem?.igstPct || 0,
    utgstRate: firstItem?.utgstPct || 0,
  };
}, [data.items, perLineTax]);

  // discount amount (derived)
  const discountAmount = useMemo(() => {
    if (data.discountMode === "AMOUNT") {
      return Math.max(0, Number(data.discountAmountManual) || 0);
    }
    return Math.max(0, subtotal * ((Number(data.discountPct) || 0) / 100));
  }, [data.discountMode, data.discountAmountManual, data.discountPct, subtotal]);

  // shipping value
  const shippingN = Number(data.shipping) || 0;

  /* ---------- MERGED PROFILE (backend + local + fallback) ---------- */
  const profileTop = useMemo(() => {
    const stored = getUserProfile(current?.username) || {};
    const base =
      profileApi && Object.keys(profileApi).length ? profileApi : stored;

    if (!base || Object.keys(base).length === 0) {
      return {
        company: current?.company || "Your Company",
        fullName: current?.name || current?.username || "Your Name",
        address: "Your Address",
        city: "Your City",
        state: "Your State",
        country: "India",
        gstin: "",
        email: current?.email || "",
        phone: "",
      };
    }

    return {
      ...base,
      company:
        base.company ||
        base.business_name ||
        base.company_name ||
        stored.company ||
        current?.company ||
        "Your Company",
      fullName:
        base.fullName ||
        base.full_name ||
        base.name ||
        stored.fullName ||
        stored.name ||
        current?.name ||
        current?.username ||
        "Your Name",
      address: base.address || stored.address || "Your Address",
      city: base.city || stored.city || "Your City",
      state: base.state || stored.state || "Your State",
      country: base.country || stored.country || "India",
      gstin: base.gstin || stored.gstin || "",
      email: base.email || stored.email || current?.email || "",
      phone: base.phone || base.mobile || stored.phone || "",
      taxGroups: base.taxGroups || base.tax_groups || [],
    };
  }, [profileApi, current]);

  // Smart Tax Group handling
  function applyTaxGroup(groupId) {
    const group = taxGroups.find((g) => g.id === groupId);

    if (!group) {
      update({ taxGroupId: groupId });
      return;
    }

    const supplierState = (profileTop?.state || "").trim().toLowerCase();
    const customerState = (data.to?.state || "").trim().toLowerCase();
    const sameState =
      supplierState &&
      customerState &&
      supplierState.length > 0 &&
      supplierState === customerState;

    // SPECIAL: CUSTOM trigger → only decides which slabs are enabled
    if (group.id === "CUSTOM") {
      let newTaxTypes;
      if (sameState) {
        newTaxTypes = {
          GST: false,
          CGST: true,
          SGST: true,
          IGST: false,
          UTGST: false,
        };
      } else {
        newTaxTypes = {
          GST: false,
          CGST: false,
          SGST: false,
          IGST: true,
          UTGST: false,
        };
      }

      update({
        taxGroupId: groupId,
        taxTypes: {
          ...(data.taxTypes || DEFAULT_INV.taxTypes),
          ...newTaxTypes,
        },
      });
      return;
    }

    const rate = group.rate || 0;

    const newItems = data.items.map((it) => {
      if (rate === 0) {
        return {
          ...it,
          gstPct: 0,
          cgstPct: 0,
          sgstPct: 0,
          igstPct: 0,
          utgstPct: 0,
        };
      }

      if (sameState) {
        return {
          ...it,
          gstPct: rate,
          cgstPct: rate / 2,
          sgstPct: rate / 2,
          igstPct: 0,
          utgstPct: 0,
        };
      }

      return {
        ...it,
        gstPct: rate,
        cgstPct: 0,
        sgstPct: 0,
        igstPct: rate,
        utgstPct: 0,
      };
    });

    let newTaxTypes;
    if (rate === 0) {
      newTaxTypes = {
        GST: false,
        CGST: false,
        SGST: false,
        IGST: false,
        UTGST: false,
      };
    } else if (sameState) {
      newTaxTypes = {
        GST: false,
        CGST: true,
        SGST: true,
        IGST: false,
        UTGST: false,
      };
    } else {
      newTaxTypes = {
        GST: false,
        CGST: false,
        SGST: false,
        IGST: true,
        UTGST: false,
      };
    }

    update({
      taxGroupId: groupId,
      items: newItems,
      taxTypes: {
        ...(data.taxTypes || DEFAULT_INV.taxTypes),
        ...newTaxTypes,
      },
    });
  }

  // Build absolute logo URL from backend
  const logoUrl = useMemo(() => {
    if (!profileTop || !profileTop.logo) return "";
    const raw = profileTop.logo;
    if (typeof raw !== "string") return "";
    return raw.startsWith("http")
      ? raw
      : `${apiBaseNoSlash}${raw.startsWith("/") ? "" : "/"}${raw}`;
  }, [profileTop]);

  // Billing mode (fallback to BUSINESS)
  const billingMode = data.billingMode || "BUSINESS";

  // Derived issuer details
  const individualName =
    profileTop.fullName || profileLocal.fullName || "Your Name";
  const individualEmail =
    profileTop.personalEmail ||
    profileTop.email ||
    profileLocal.personalEmail ||
    profileLocal.email ||
    "";
  const individualPhone =
    profileTop.personalPhone ||
    profileTop.phone ||
    profileLocal.personalPhone ||
    profileLocal.phone ||
    "";

  const addressParts = [
    profileTop.address,
    profileTop.city,
    profileTop.state,
    profileTop.country,
    profileTop.postalCode,
  ].filter(Boolean);
  const fullAddress = addressParts.join(", ");

  const businessName =
    profileTop.businessName ||
    profileTop.company ||
    profileLocal.businessName ||
    profileLocal.company ||
    individualName ||
    "Your Business";

  const businessEmail =
    profileTop.businessEmail ||
    profileTop.email ||
    profileLocal.businessEmail ||
    profileLocal.email ||
    "";

  const businessPhone =
    profileTop.businessPhone ||
    profileTop.phone ||
    profileLocal.businessPhone ||
    profileLocal.phone ||
    "";

  const businessGstin = profileTop.gstin || profileLocal.gstin || "";
  const businessWebsite = profileTop.website || profileLocal.website || "";

  const fadeIn = {
    initial: { y: 16, opacity: 0 },
    animate: { y: 0, opacity: 1 },
  };

  /* ---------- Ship to helpers ---------- */
  function setShipToField(patch) {
    update({ shipTo: { ...(data.shipTo || {}), ...patch } });
  }

  /* ---------- Build PDF ---------- */


  /* ---------- Actions: Download / Preview / Print ---------- */
  function handleDownload() {
  const iframe = document.querySelector('iframe[title="invoice-pdf"]');
  if (!iframe || !iframe.contentWindow) return;

  iframe.contentWindow.focus();
  iframe.contentWindow.print(); // User chooses "Save as PDF"
}


  function handlePreview() {
  // just open the printable iframe
  const iframe = document.querySelector('iframe[title="invoice-pdf"]');
  if (!iframe) return;

  setPreviewUrl(iframe.src);
  setPreviewOpen(true);
}


  async function handlePreviewPrint() {
    try {
      const iframe = document.querySelector('iframe[title="invoice-pdf"]');
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      }
    } catch {}
  }

  // helper to safely round monetary values to 2 decimals
  const money = (n) => {
    const num = Number(n || 0);
    if (!Number.isFinite(num)) return 0;
    return Number(num.toFixed(2));
  };

  /* ---------- Ensure unique invoice number (backend only) ---------- */
  async function ensureUniqueInvoiceNumber(baseNumber) {
    const raw = (baseNumber || "INV-0001").toString().trim() || "INV-0001";
    let current = raw;

    let resp;
    try {
      resp = await getInvoices();
    } catch (e) {
      console.warn(
        "Failed to fetch invoices for uniqueness check; using current number",
        e
      );
      return current;
    }

    const list = Array.isArray(resp)
      ? resp
      : resp && Array.isArray(resp.results)
      ? resp.results
      : [];

    const existing = new Set(
      list
        .map((inv) => (inv.invoice_number || "").toString().trim())
        .filter(Boolean)
    );

    if (!existing.has(current)) return current;

    const m = current.match(/^(.*?)(\d+)$/);
    let prefix = "";
    let n = 0;
    let width = 3;
    if (m) {
      prefix = m[1];
      n = parseInt(m[2] || "0", 10) || 0;
      width = m[2].length;
    } else {
      prefix = current;
      n = 0;
      width = 3;
    }

    const maxTries = 100;
    for (let i = 0; i < maxTries; i++) {
      n += 1;
      const candidate = prefix + String(n).padStart(width, "0");
      if (!existing.has(candidate)) {
        return candidate;
      }
    }

    console.warn(
      "Could not generate a unique invoice number after many tries; using original"
    );
    return current;
  }

  /* ---------- Save invoice action (Save / Update button) ---------- */
  async function saveInvoice() {
    try {
      const to = data.to || {};
      const clients = Array.isArray(customers) ? customers : [];

      // Prefer directly selected backend customer
      let matched = selectedCustomer || null;

      // Fallback: try to match (if somehow selectedCustomer not set)
      if (!matched && to.gstin) {
        matched = clients.find(
          (c) =>
            (c.gstin || "").toString().trim().toUpperCase() ===
            to.gstin.toString().trim().toUpperCase()
        );
      }
      if (!matched && to.email) {
        matched = clients.find(
          (c) =>
            (c.email || "").toString().trim().toLowerCase() ===
            to.email.toString().trim().toLowerCase()
        );
      }
      if (!matched && to.name) {
        matched = clients.find(
          (c) =>
            (c.personName || "").toString().trim() ===
            to.name.toString().trim()
        );
      }

      if (!matched || !matched.id || typeof matched.id !== "number") {
        alert(
          "No matching backend customer found.\n\nPlease select an existing customer from the picker (or create one in Customers) before saving the invoice."
        );
        return;
      }

      // Use the invoice number from the form (user can edit it in both create and edit modes)
      let invoiceNumberToUse = data.number || DEFAULT_INV.number;

      // Only do auto-numbering for new invoices (not edit mode)
      if (!isEditMode) {
        try {
          const settings = await getInvoiceNumberSettings();
          
          if (settings.auto_generate && !settings.manual_mode) {
            // Auto-generate mode - use the next number from settings
            const numStr = String(settings.next_number);
            invoiceNumberToUse = `${settings.prefix}${numStr}`;
            
            // Update will happen in perform_create, but update locally for consistency
            if (invoiceNumberToUse !== data.number) {
              update({ number: invoiceNumberToUse });
            }
          }
          // Manual mode - user's typed number will be used as-is
          // Hybrid rules are handled in perform_create on backend
        } catch (e) {
          console.warn("Failed to fetch settings for invoice number", e);
          // Fallback to existing logic - ensure uniqueness for new invoices
          invoiceNumberToUse = await ensureUniqueInvoiceNumber(invoiceNumberToUse);
          if (invoiceNumberToUse !== data.number) {
            update({ number: invoiceNumberToUse });
          }
        }
      }
      // For edit mode, just use whatever number the user entered
      // The backend will handle uniqueness validation

      // raw sums
      const rawTaxC = perLineTax.reduce((s, t) => s + t.cgst, 0);
      const rawTaxS = perLineTax.reduce((s, t) => s + t.sgst, 0);
      const rawTaxI = perLineTax.reduce((s, t) => s + t.igst, 0);
      const rawTaxU = perLineTax.reduce((s, t) => s + t.utgst, 0);

      // round everything to 2 decimals to satisfy Decimal(12,2)
      const subtotalRounded = money(subtotal);
      const discountRounded = money(discountAmount);
      const shippingRounded = money(shippingN);
      const cgstRounded = money(rawTaxC);
      const sgstRounded = money(rawTaxS);
      const igstRounded = money(rawTaxI);
      const utgstRounded = money(rawTaxU);

      const totalRaw =
        subtotalRounded -
        discountRounded +
        cgstRounded +
        sgstRounded +
        igstRounded +
        utgstRounded +
        shippingRounded;

      const totalRounded = money(Math.max(0, totalRaw));

      // Find backend tax group (only numeric ids are stored in DB)
      let taxGroupIdToSend;
      if (data.taxGroupId != null) {
        const tg = taxGroups.find(
          (g) =>
            g._backend &&
            (g.id === data.taxGroupId ||
              g.id === Number(data.taxGroupId))
        );
        if (tg && typeof tg.id === "number") {
          taxGroupIdToSend = tg.id;
        }
      }

      const payload = {
        customer: matched.id,               // 👈 we already fixed this earlier
        invoice_number: invoiceNumberToUse,
        date_created: data.date,
        due_date: data.due,
        subtotal: subtotalRounded,
        discount_amount: discountRounded,
        shipping_amount: shippingRounded,
        cgst_amount: cgstRounded,
        sgst_amount: sgstRounded,
        igst_amount: igstRounded,
        utgst_amount: utgstRounded,
        total_amount: totalRounded,
        notes: data.notes || "",
        terms: data.terms || "",
        ...(taxGroupIdToSend
          ? { taxGroupId: taxGroupIdToSend }
          : {}),

items: data.items.map((it) => ({
  id: Number.isInteger(it.id) ? it.id : undefined,
  name: it.name || "",
  description: it.desc && it.desc.trim() !== "" ? it.desc : ".",
  quantity: Number(it.qty) || 0,
  price: money(it.price),
  hsn: it.hsn || "",
  // ADD THESE GST PERCENTAGE FIELDS - CRITICAL!
  gst_pct: Number(it.gstPct) || 0,
  cgst_pct: Number(it.cgstPct) || 0,
  sgst_pct: Number(it.sgstPct) || 0,
  igst_pct: Number(it.igstPct) || 0,
  utgst_pct: Number(it.utgstPct) || 0,
})),
      };

    let saved;
if (isEditMode) {
  // UPDATE existing invoice
  saved = await updateInvoice(invoiceId, payload);
  try {
    await addCustomerHistory(matched.id, "invoice_updated", {
      invoice_number: saved.invoice_number || saved.id,
    });
  } catch (e) {}
  
  // Show success message and redirect to split view
  const msg = "Invoice updated successfully.";
  setSavedPopup({ show: true, msg });
  setTimeout(() => {
    setSavedPopup({ show: false, msg: "" });
    // REDIRECT: Use the saved invoice ID (or fallback to invoiceId)
    nav(`/history?view=split&invoice=${saved.id || invoiceId}`);
  }, 1500);
  
} else {
  // CREATE new invoice
  saved = await createInvoice(payload);
  try {
    await addCustomerHistory(matched.id, "invoice_created", {
      invoice_number: saved.invoice_number || saved.id,
    });
  } catch (e) {}
  
  // Show success message and redirect to split view
  const msg = "Invoice created successfully.";
  setSavedPopup({ show: true, msg });
  setTimeout(() => {
    setSavedPopup({ show: false, msg: "" });
    // REDIRECT: Use the newly created invoice ID
    nav(`/history?view=split&invoice=${saved.id}`);
  }, 1500);
}
      // Clear dirty state
      initialSnapshotRef.current = JSON.stringify({
        ...data,
        number: invoiceNumberToUse,
      });
      setDirty(false);

    } catch (err) {
      console.error("Save invoice failed", err);

      const resp = err.response;

      if (resp && resp.status === 400 && resp.data && resp.data.invoice_number) {
        const backendMsg = Array.isArray(resp.data.invoice_number)
          ? resp.data.invoice_number.join(" ")
          : String(resp.data.invoice_number);

        const currentNum = data.number || "";
        const m = currentNum.match(/(\D*)(\d+)/);
        if (m) {
          const prefix = m[1];
          const oldNumStr = m[2];
          const oldNum = parseInt(oldNumStr || "0", 10) || 0;
          const nextNumStr = String(oldNum + 1).padStart(
            oldNumStr.length,
            "0"
          );
          const newNumber = prefix + nextNumStr;

          update({ number: newNumber });

          alert(
            backendMsg ||
            `Invoice number already existed. Updated to ${newNumber}. Click Save again.`
          );
        } else {
          alert(
            backendMsg ||
            "Invoice number already exists. Please change it."
          );
        }
      } else {
        alert("Failed to save invoice. See console for details.");
      }
    }
  }

  /* ---------- Helpers for pagination ---------- */
  function chunkArray(arr, size) {
    const out = [];
    for (let i = 0; i < arr.length; i += size) {
      out.push(arr.slice(i, i + size));
    }
    return out;
  }

  // Auto-accept selection if Customers sent a new one back (via localStorage bridge)
  useEffect(() => {
    if (isEditMode) return; // do not auto-select when editing existing invoice
    const u = getCurrentUser();
    if (!u) return;
    const key = `selectBack:${u.username}`;
    (async () => {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return;
        const c = JSON.parse(raw);

        // Optional: try to find this customer in backend list by email/gstin
        const backendMatch =
          customers.find(
            (bc) =>
              c.email &&
              bc.email &&
              bc.email.toLowerCase() === c.email.toLowerCase()
          ) || null;

        if (backendMatch) {
          setSelectedCustomer(backendMatch);
        }

        const nextNumber = await ensureUniqueInvoiceNumber(
          data.number || DEFAULT_INV.number
        );

        update({
          number: nextNumber,
          to: {
            name: c.personName || "",
            email: c.email || "",
            phone: c.phone || "",
            address: c.address || "",
            state: c.state || "",
            gstin: c.gstin || "",
            placeOfSupply: c.placeOfSupply || "",
          },
          toCompany: c.companyName || "",
          placeOfSupply: c.placeOfSupply || "",
        });
      } finally {
        const key2 = `selectBack:${getCurrentUser()?.username}`;
        localStorage.removeItem(key2);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditMode]);

  const hasCustomerSelected = !!(data.to?.name || data.toCompany);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <TopBar
        menuOpen={sidebarOpen}
        onHamburger={() => setSidebarOpen((s) => !s)}
        rightSlot={
          <AvatarMenu
            profile={profileTop}
            onEdit={() => nav("/profile")}
            onHistory={() => nav("/history")}
            onLogout={() => {
              logoutLocal();
              nav("/");
            }}
          />
        }
        showSearch={false}
      />

      <Sidebar open={sidebarOpen} setOpen={setSidebarOpen} />

      <main className="pt-20 md:pl-64 px-4 md:px-6 pb-12">
        {/* Header with Actions */}
        <motion.div
          {...fadeIn}
          transition={{ duration: 0.35 }}
          className="rounded-2xl bg-white p-6 shadow-lg border border-gray-200 mb-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-800">
                  {isEditMode ? "Edit Invoice" : "Create New Invoice"}
                </h1>
                <p className="text-gray-600 text-sm mt-1">
                  {isEditMode 
                    ? "Update invoice details and save changes" 
                    : "Fill in the details below to create a new invoice"}
                </p>
              </div>
            </div>
            
            {/* Only show Save/Update button */}
            {(hasCustomerSelected || isEditMode) ? (
              <div className="flex flex-wrap gap-3">
                <button
                  className="px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl transition-all duration-200 flex items-center gap-2 shadow-lg hover:shadow-xl"
                  onClick={saveInvoice}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  {isEditMode ? "Update Invoice" : "Save Draft"}
                </button>
              </div>
            ) : null}
          </div>

          {/* Invoice Info Bar - Show only when customer is selected or in edit mode */}
          {(hasCustomerSelected || isEditMode) && (
            <div className="mt-6 pt-6 border-t border-gray-100">
              <div className="flex flex-wrap items-center gap-6">
               <div className="flex items-center gap-3">
  <div className="text-sm font-medium text-gray-700">Invoice #</div>
  <div className="relative">
    <input
  className="px-4 py-2 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent w-40 pr-10"
  value={data.number}
  disabled={invoiceNumberConfig.autoGenerate && !isEditMode}
  onChange={(e) => update({ number: e.target.value })}
/>
    <button
      className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50/50 rounded transition-colors duration-200"
      onClick={() => setInvoiceNumberModalOpen(true)}
      title="Configure invoice number settings"
      type="button"
    >
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    </button>
  </div>
  <button
    className="px-3 py-2 text-sm font-medium text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
    onClick={handleAutoNextClick}
    disabled={isEditMode}
    title={isEditMode ? "Cannot auto-next in edit mode" : "Generate next invoice number"}
  >
    Auto Next
  </button>
</div>

                <div className="flex items-center gap-3">
                  <div className="text-sm font-medium text-gray-700">Currency</div>
                  <select
                    value={data.currency}
                    onChange={(e) => update({ currency: e.target.value })}
                    className="px-4 py-2 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    {Object.keys(CURRENCIES).map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                {/* REMOVED Template selector from Invoice header */}
              </div>
            </div>
          )}
        </motion.div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Left Column - Invoice Details */}
          <div className="space-y-6">
            {/* Invoice & GST Section */}
            <motion.div
              {...fadeIn}
              transition={{ duration: 0.35, delay: 0.05 }}
              className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Invoice & GST Details
                </h2>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Invoice Date
                  </label>
                  <input
                    type="date"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    value={data.date}
                    onChange={(e) => update({ date: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Due Date
                  </label>
                  <input
                    type="date"
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    value={data.due}
                    min={data.date}
                    onChange={(e) => update({ due: e.target.value })}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Place of Supply (invoice)
                  </label>
                  <input
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    value={data.placeOfSupply || ""}
                    onChange={(e) => update({ placeOfSupply: e.target.value })}
                    placeholder="City / State (will appear on printed invoice)"
                  />
                  <div className="text-xs text-gray-500 mt-2">
                    If left blank, customer's place of supply or state will be used.
                  </div>
                </div>
              </div>

              {/* Billing From */}
              <div className="mt-6">
                <div className="flex items-center justify-between mb-4">
                  <label className="block text-sm font-medium text-gray-700">
                    Billing From
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={`px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200 ${
                        billingMode === "INDIVIDUAL" 
                          ? "bg-blue-100 text-blue-700 border border-blue-300" 
                          : "bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200"
                      }`}
                      onClick={() => update({ billingMode: "INDIVIDUAL" })}
                    >
                      Individual
                    </button>
                    <button
                      type="button"
                      className={`px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200 ${
                        billingMode === "BUSINESS" 
                          ? "bg-blue-100 text-blue-700 border border-blue-300" 
                          : "bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200"
                      }`}
                      onClick={() => update({ billingMode: "BUSINESS" })}
                    >
                      Business
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border-2 border-dashed border-gray-200 bg-gradient-to-r from-gray-50 to-white p-4">
                  {billingMode === "INDIVIDUAL" ? (
                    <div className="space-y-2">
                      <div className="flex items-start">
                        <div className="w-24 text-sm font-medium text-gray-600">Name:</div>
                        <div className="flex-1 text-gray-800">{individualName || "—"}</div>
                      </div>
                      <div className="flex items-start">
                        <div className="w-24 text-sm font-medium text-gray-600">Email:</div>
                        <div className="flex-1 text-gray-800">{individualEmail || "—"}</div>
                      </div>
                      <div className="flex items-start">
                        <div className="w-24 text-sm font-medium text-gray-600">Phone:</div>
                        <div className="flex-1 text-gray-800">{individualPhone || "—"}</div>
                      </div>
                      <div className="flex items-start">
                        <div className="w-24 text-sm font-medium text-gray-600">Address:</div>
                        <div className="flex-1 text-gray-800 break-words">{fullAddress || "—"}</div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-start">
                        <div className="w-32 text-sm font-medium text-gray-600">Business Name:</div>
                        <div className="flex-1 text-gray-800">{businessName || "—"}</div>
                      </div>
                      <div className="flex items-start">
                        <div className="w-32 text-sm font-medium text-gray-600">Business Email:</div>
                        <div className="flex-1 text-gray-800">{businessEmail || "—"}</div>
                      </div>
                      <div className="flex items-start">
                        <div className="w-32 text-sm font-medium text-gray-600">Business Phone:</div>
                        <div className="flex-1 text-gray-800">{businessPhone || "—"}</div>
                      </div>
                      <div className="flex items-start">
                        <div className="w-32 text-sm font-medium text-gray-600">GSTIN:</div>
                        <div className="flex-1 text-gray-800">{businessGstin || "—"}</div>
                      </div>
                      <div className="flex items-start">
                        <div className="w-32 text-sm font-medium text-gray-600">Website:</div>
                        <div className="flex-1 text-gray-800">{businessWebsite || "—"}</div>
                      </div>
                      <div className="flex items-start">
                        <div className="w-32 text-sm font-medium text-gray-600">Address:</div>
                        <div className="flex-1 text-gray-800 break-words">{fullAddress || "—"}</div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>

          {/* Right Column - Customer Section */}
          <div className="space-y-6">
            {/* Customer Card */}
            <motion.div
              {...fadeIn}
              transition={{ duration: 0.35, delay: 0.08 }}
              className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  Customer Details
                </h2>
                <button
                  className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 rounded-xl transition-all duration-200 flex items-center gap-2"
                  onClick={() => setPickerOpen(true)}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                  {data.to?.name || data.toCompany ? "Change Customer" : "Select Customer"}
                </button>
              </div>

              {data.to?.name || data.toCompany ? (
                <>
                  <div className="rounded-xl border border-gray-200 bg-gradient-to-r from-green-50 to-white p-5 mb-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="text-lg font-bold text-gray-800">{data.to.name || "—"}</div>
                        <div className="text-sm text-gray-600 mt-1">{data.toCompany || "—"}</div>
                      </div>
                      <div className="px-3 py-1 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                        Active
                      </div>
                    </div>
                    
                    <div className="grid sm:grid-cols-2 gap-4 text-sm">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                          </svg>
                          <span className="font-medium text-gray-700">Phone:</span>
                          <span className="text-gray-800">{data.to.phone || "—"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                          <span className="font-medium text-gray-700">Email:</span>
                          <span className="text-gray-800">{data.to.email || "—"}</span>
                        </div>
                      </div>
                      
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                          </svg>
                          <span className="font-medium text-gray-700">GSTIN:</span>
                          <span className="text-gray-800 font-mono">{data.to.gstin || "—"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span className="font-medium text-gray-700">State:</span>
                          <span className="text-gray-800">{data.to.state || "—"}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="mt-4 text-sm">
                      <div className="flex items-start gap-2">
                        <svg className="w-4 h-4 text-gray-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        </svg>
                        <div>
                          <span className="font-medium text-gray-700">Address:</span>
                          <div className="text-gray-800 mt-1">{data.to.address || "—"}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
                        </svg>
                        <span className="font-medium text-gray-700">Place of Supply:</span>
                        <span className="text-gray-800">{data.placeOfSupply || data.to.placeOfSupply || data.to.state || "—"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Ship To Section */}
                  <div className="mt-6">
                    <h3 className="text-md font-semibold text-gray-800 mb-4 flex items-center gap-2">
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                      </svg>
                      Ship To Address
                    </h3>
                    
                    <div className="flex items-center gap-4 mb-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="shipTo"
                          checked={!data.shipTo?.useSeparate}
                          onChange={() =>
                            update({
                              shipTo: {
                                ...(data.shipTo || {}),
                                useSeparate: false,
                              },
                            })
                          }
                          className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-700">Same as billing</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="shipTo"
                          checked={!!data.shipTo?.useSeparate}
                          onChange={() =>
                            update({
                              shipTo: { ...(data.shipTo || {}), useSeparate: true },
                            })
                          }
                          className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-700">Separate details</span>
                      </label>
                    </div>

                    {data.shipTo?.useSeparate ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          className="px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Ship to name"
                          value={data.shipTo?.name || ""}
                          onChange={(e) => setShipToField({ name: e.target.value })}
                        />
                        <input
                          className="px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Ship to phone"
                          value={data.shipTo?.phone || ""}
                          onChange={(e) => setShipToField({ phone: e.target.value })}
                        />
                        <input
                          className="px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Ship to email"
                          value={data.shipTo?.email || ""}
                          onChange={(e) => setShipToField({ email: e.target.value })}
                        />
                        <input
                          className="px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Ship to state"
                          value={data.shipTo?.state || ""}
                          onChange={(e) => setShipToField({ state: e.target.value })}
                        />
                        <input
                          className="px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Ship to GSTIN"
                          value={data.shipTo?.gstin || ""}
                          onChange={(e) => setShipToField({ gstin: e.target.value })}
                        />
                        <textarea
                          className="px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent sm:col-span-2"
                          placeholder="Ship to address"
                          value={data.shipTo?.address || ""}
                          onChange={(e) => setShipToField({ address: e.target.value })}
                          rows="2"
                        />
                      </div>
                    ) : (
                      <div className="rounded-lg bg-gray-50 p-4 text-sm">
                        <div className="text-gray-600">Using billing address for shipping</div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                  <div className="text-center py-8">
    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
      <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    </div>
    <h3 className="text-lg font-medium text-gray-700 mb-2">No Customer Selected</h3>
    <p className="text-gray-500 mb-6">
      Select a customer for this invoice
    </p>
    <button
      className="px-6 py-3 text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl font-medium transition-all duration-200 shadow-md hover:shadow-lg"
      onClick={() => setPickerOpen(true)}
    >
      Select Customer
    </button>
  </div>
              )}
            </motion.div>
          </div>
        </div>

        {/* Items & Financial Details Section */}
        {!hasCustomerSelected && (
          <motion.div
            {...fadeIn}
            transition={{ duration: 0.35, delay: 0.12 }}
            className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6 mt-6"
          >
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-blue-100 flex items-center justify-center">
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Add a customer first</h3>
              <p className="text-gray-600 max-w-md mx-auto">
                To start adding invoice items, please select a customer. This keeps your invoices 
                clean and connected to the correct client.
              </p>
            </div>
          </motion.div>
        )}

        {hasCustomerSelected && (
          <motion.div
            {...fadeIn}
            transition={{ duration: 0.35, delay: 0.12 }}
            className="bg-white rounded-2xl shadow-lg border border-gray-200 p-6 mt-6"
          >
            {/* Items Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                Invoice Items
              </h2>
              <button 
                onClick={addItem} 
                className="px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-purple-600 to-purple-700 hover:from-purple-700 hover:to-purple-800 rounded-xl transition-all duration-200 flex items-center gap-2 shadow-md hover:shadow-lg"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add Item
              </button>
            </div>

            {/* Mobile Items Layout */}
            <div className="space-y-4 md:hidden">
              {data.items.map((it) => {
                const base = (Number(it.qty) || 0) * (Number(it.price) || 0);

                return (
                  <div key={it.id} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between mb-3">
                      <input
                        className="flex-1 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        value={it.name}
                        onChange={(e) => updateItem(it.id, { name: e.target.value })}
                        placeholder="Item name"
                      />
                      <button
                        className="ml-2 p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors duration-200"
                        onClick={() => removeItem(it.id)}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    <input
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-xs mb-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Description (optional)"
                      value={it.desc || ""}
                      onChange={(e) => updateItem(it.id, { desc: e.target.value })}
                    />

                    <div className="grid grid-cols-2 gap-3">
                      <div>
  <div className="text-xs font-medium text-gray-600 mb-1">HSN / SAC</div>
  <input
className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"    placeholder="HSN / SAC"
    value={it.hsn || ""}
    onChange={(e) => {
      // Remove all non-digit characters and limit to 8 digits
      const value = e.target.value.replace(/\D/g, '').substring(0, 8);
      updateItem(it.id, { hsn: value });
    }}
    onBlur={(e) => {
      // Add format hint on blur if invalid
      const value = e.target.value.replace(/\D/g, '');
      if (value && value.length !== 4 && value.length !== 6 && value.length !== 8) {
        alert("HSN must be 4, 6, or 8 digits\nSAC must be 6 digits");
      }
    }}
    pattern="[0-9]*"
    inputMode="numeric"
  />
</div>
                      <div>
                        <div className="text-xs font-medium text-gray-600 mb-1">Quantity</div>
                        <input
                          type="number"
                          className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="0"
                          value={displayNum(it.qty)}
                          onChange={(e) => updateItem(it.id, { qty: parseNum(e.target.value) })}
                          onBlur={(e) => {
                            if (e.target.value === "") {
                              e.target.value = "1";
                              updateItem(it.id, { qty: 1 });
                            }
                          }}
                        />
                      </div>

                      <div>
                        <div className="text-xs font-medium text-gray-600 mb-1">Rate</div>
                        <input
                          type="number"
                          className="w-full px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="0"
                          value={displayNum(it.price)}
                          onChange={(e) => updateItem(it.id, { price: parseNum(e.target.value) })}
                          onBlur={(e) => {
                            if (e.target.value === "") {
                              e.target.value = "0";
                              updateItem(it.id, { price: 0 });
                            }
                          }}
                        />
                      </div>

                      <div>
                        <div className="text-xs font-medium text-gray-600 mb-1">Amount</div>
                        <div className="px-3 py-2 rounded-lg bg-gray-100 text-right font-medium text-gray-800">
                          {fmt(base, data.currency)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Items Table */}
            <div className="hidden md:block rounded-xl bg-white shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="py-4 px-6 text-left font-medium text-gray-600 text-xs">
                        HSN / SAC
                      </th>
                      <th className="py-4 px-6 text-left font-medium text-gray-600 text-xs min-w-[280px]">
                        Item Details
                      </th>
                      <th className="py-4 px-6 text-right font-medium text-gray-600 text-xs w-32">
                        Quantity
                      </th>
                      <th className="py-4 px-6 text-right font-medium text-gray-600 text-xs w-40">
                        Rate
                      </th>
                      <th className="py-4 px-6 text-right font-medium text-gray-600 text-xs w-48">
                        Amount
                      </th>
                      <th className="py-4 px-6 text-center font-medium text-gray-600 text-xs w-20">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.items.map((it) => {
                      const base = (Number(it.qty) || 0) * (Number(it.price) || 0);

                      return (
                        <tr key={it.id} className="hover:bg-gray-50/50 transition-colors duration-150">
                          <td className="py-4 px-4 align-top">
  <input
    className="w-28 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent hover:border-gray-300"
    placeholder="HSN / SAC"
    value={it.hsn || ""}
    onChange={(e) => {
      // Remove all non-digit characters and limit to 8 digits
      const value = e.target.value.replace(/\D/g, '').substring(0, 8);
      updateItem(it.id, { hsn: value });
    }}
    onBlur={(e) => {
      // Add format hint on blur if invalid
      const value = e.target.value.replace(/\D/g, '');
      if (value && value.length !== 4 && value.length !== 6 && value.length !== 8) {
        alert("HSN must be 4, 6, or 8 digits\nSAC must be 6 digits");
      }
    }}
    pattern="[0-9]*"
    inputMode="numeric"
  />
</td>
                          <td className="py-4 px-6 align-top">
                            <input
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent hover:border-gray-300"
                              value={it.name}
                              onChange={(e) => updateItem(it.id, { name: e.target.value })}
                              placeholder="Item name"
                            />
                            <input
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent hover:border-gray-300"
                              placeholder="Description (optional)"
                              value={it.desc || ""}
                              onChange={(e) => updateItem(it.id, { desc: e.target.value })}
                            />
                          </td>
                          <td className="py-4 px-6 align-top text-right">
                            <input
                              type="number"
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent hover:border-gray-300"
                              placeholder="0"
                              value={displayNum(it.qty)}
                              onChange={(e) => updateItem(it.id, { qty: parseNum(e.target.value) })}
                              onBlur={(e) => {
                                if (e.target.value === "") {
                                  e.target.value = "1";
                                  updateItem(it.id, { qty: 1 });
                                }
                              }}
                            />
                          </td>
                          <td className="py-4 px-6 align-top text-right">
                            <input
                              type="number"
                              className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent hover:border-gray-300"
                              placeholder="0"
                              value={displayNum(it.price)}
                              onChange={(e) => updateItem(it.id, { price: parseNum(e.target.value) })}
                              onBlur={(e) => {
                                if (e.target.value === "") {
                                  e.target.value = "0";
                                  updateItem(it.id, { price: 0 });
                                }
                              }}
                            />
                          </td>
                          <td className="py-4 px-6 align-top text-right">
                            <div className="px-3 py-2 rounded-lg bg-gray-50 font-semibold text-gray-800 border border-gray-100">
                              {fmt(base, data.currency)}
                            </div>
                          </td>
                          <td className="py-4 px-6 align-top text-center">
                            <button
                              className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50/70 rounded-lg transition-colors duration-200"
                              onClick={() => removeItem(it.id)}
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tax, Discount, Shipping & Totals */}
            <div className="mt-8 grid lg:grid-cols-2 gap-8">
              {/* Left Column - Tax, Discount, Notes */}
              <div className="space-y-6">
                {/* Tax Group */}
                <div>
                  <h3 className="text-md font-semibold text-gray-800 mb-3 flex items-center gap-2">
                    <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
                    </svg>
                    Tax Configuration
                  </h3>
                  
                  <div className="space-y-3">
                    <div className="relative">
                      <button
                        type="button"
                        className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-left flex items-center justify-between hover:bg-gray-100 transition-colors duration-200"
                        onClick={() => setTaxDropdownOpen((open) => !open)}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-2 h-2 rounded-full ${data.taxGroupId ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                          <span className="text-gray-800">
                            {taxGroups.find((g) => g.id === data.taxGroupId)?.label || "Select a tax group"}
                          </span>
                        </div>
                        <svg className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${taxDropdownOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>

                      {data.taxGroupId && (
                        <button
                          type="button"
                          className="absolute right-12 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-red-500 transition-colors duration-200"
                          onClick={() => {
                            const clearedItems = data.items.map((it) => ({
                              ...it,
                              gstPct: 0,
                              cgstPct: 0,
                              sgstPct: 0,
                              igstPct: 0,
                              utgstPct: 0,
                            }));

                            update({
                              taxGroupId: "",
                              items: clearedItems,
                              taxTypes: {
                                GST: false,
                                CGST: false,
                                SGST: false,
                                IGST: false,
                                UTGST: false,
                              },
                            });

                            setHoveredTaxId(null);
                          }}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )

                      }

                      {taxDropdownOpen && (
                        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-64 overflow-auto">
                          {taxGroups.map((g) => (
                            <div
                              key={g.id}
                              className="px-4 py-3 text-sm cursor-pointer hover:bg-gray-50 flex items-center justify-between border-b border-gray-100 last:border-0"
                              onMouseEnter={() => setHoveredTaxId(g.id)}
                              onMouseLeave={() => setHoveredTaxId(null)}
                              onClick={() => {
                                if (g.id === "CUSTOM") {
                                  setCustomTaxForm({
                                    name: "",
                                    rate: "",
                                    description: "",
                                  });
                                  setCustomTaxModalOpen(true);
                                } else {
                                  applyTaxGroup(g.id);
                                }
                                setTaxDropdownOpen(false);
                              }}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-2 h-2 rounded-full ${g.rate === 0 ? 'bg-gray-400' : g.rate <= 12 ? 'bg-blue-500' : g.rate <= 18 ? 'bg-green-500' : 'bg-red-500'}`}></div>
                                <span className="text-gray-800">{g.label}</span>
                              </div>
                              <span className="text-xs font-medium px-2 py-1 bg-gray-100 text-gray-600 rounded">
                                {g.rate === null ? "Custom" : `${g.rate}%`}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {showTaxHelp && (
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="flex items-start justify-between">
                          <div className="text-xs text-blue-800 flex-1">
                            <span className="font-semibold">Tip:</span> Tax groups automatically set GST rates and choose between 
                            <span className="font-medium"> CGST+SGST</span> (intra-state) or <span className="font-medium">IGST</span> (inter-state) 
                            based on your and customer's location.
                          </div>
                          <button
                            type="button"
                            className="ml-2 p-1 text-blue-400 hover:text-blue-600 transition-colors duration-200"
                            onClick={() => setShowTaxHelp(false)}
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Discount & Shipping */}
                <div className="grid sm:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-md font-semibold text-gray-800 mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Discount
                    </h3>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <button
                          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                            data.discountMode === "PERCENT" 
                              ? "bg-blue-100 text-blue-700 border border-blue-300" 
                              : "bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200"
                          }`}
                          onClick={() => update({ discountMode: "PERCENT" })}
                        >
                          %
                        </button>
                        <button
                          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                            data.discountMode === "AMOUNT" 
                              ? "bg-blue-100 text-blue-700 border border-blue-300" 
                              : "bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200"
                          }`}
                          onClick={() => update({ discountMode: "AMOUNT" })}
                        >
                          {data.currency}
                        </button>
                        
                        {data.discountMode === "PERCENT" ? (
                          <div className="flex-1 relative">
                            <input
                              type="number"
                              className="w-full px-4 py-2 bg-gray-50 border border-gray-300 rounded-lg text-right focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              value={displayNum(data.discountPct)}
                              onChange={(e) =>
                                update({ discountPct: parseNum(e.target.value) })
                              }
                            />
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">%</span>
                          </div>
                        ) : (
                          <div className="flex-1 relative">
                            <input
                              type="number"
                              className="w-full px-4 py-2 bg-gray-50 border border-gray-300 rounded-lg text-right focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              value={displayNum(data.discountAmountManual)}
                              onChange={(e) =>
                                update({
                                  discountAmountManual: parseNum(e.target.value),
                                })
                              }
                            />
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">{data.currency}</span>
                          </div>
                        )}
                      </div>
                      <div className="text-sm text-gray-600">
                        Discount amount:{" "}
                        <span className="font-semibold text-gray-800">
                          {fmt(discountAmount, data.currency)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-md font-semibold text-gray-800 mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                      </svg>
                      Shipping
                    </h3>
                    <div className="space-y-3">
                      <div className="relative">
                        <input
                          type="number"
                          className="w-full px-4 py-2 bg-gray-50 border border-gray-300 rounded-lg pr-12 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="0"
                          value={displayNum(data.shipping)}
                          onChange={(e) =>
                            update({ shipping: parseNum(e.target.value) })
                          }
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">{data.currency}</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        Optional shipping / handling charge.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Notes & Terms */}
                <div className="space-y-6">
                  <div>
                    <h3 className="text-md font-semibold text-gray-800 mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                      </svg>
                      Customer Note
                    </h3>
                    <textarea
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 resize-none"
                      placeholder="Add a note for your customer (appears on invoice)"
                      value={data.notes || ""}
                      onChange={(e) => update({ notes: e.target.value })}
                      rows="3"
                    />
                  </div>

                  <div>
                    <h3 className="text-md font-semibold text-gray-800 mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      Terms & Conditions
                    </h3>
                    <textarea
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 resize-none"
                      placeholder="Terms & conditions"
                      value={data.terms || ""}
                      onChange={(e) => update({ terms: e.target.value })}
                      rows="3"
                    />
                  </div>
                </div>
              </div>

              {/* Right Column - Totals Summary */}
<div>
  <div className="sticky top-6 bg-gradient-to-br from-gray-50 to-white rounded-2xl border border-gray-200 shadow-sm p-6">
    <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
      <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
      Invoice Summary
    </h3>

    <div className="space-y-4">
      <div className="flex justify-between items-center py-3 border-b border-gray-100">
        <span className="text-gray-600">Subtotal</span>
        <span className="font-medium text-gray-800">{fmt(subtotal, data.currency)}</span>
      </div>

      {/* Get current tax rate */}
      {(() => {
  // Get the FIRST item's GST percentages (they should all be the same when using tax groups)
  const firstItem = data.items[0];
  const gstRate = firstItem?.gstPct || 0;
  const cgstRate = firstItem?.cgstPct || 0;
  const sgstRate = firstItem?.sgstPct || 0;
  const igstRate = firstItem?.igstPct || 0;
  
  return (
    <>
      {data.taxTypes?.CGST && cgstRate > 0 && (
        <div className="flex justify-between items-center py-2">
          <span className="text-gray-600">CGST ({cgstRate}%)</span>
          <span className="font-medium text-gray-800">
            {fmt(perLineTax.reduce((s, t) => s + t.cgst, 0), data.currency)}
          </span>
        </div>
      )}
      
      {data.taxTypes?.SGST && sgstRate > 0 && (
        <div className="flex justify-between items-center py-2">
          <span className="text-gray-600">SGST ({sgstRate}%)</span>
          <span className="font-medium text-gray-800">
            {fmt(perLineTax.reduce((s, t) => s + t.sgst, 0), data.currency)}
          </span>
        </div>
      )}
      
      {data.taxTypes?.IGST && igstRate > 0 && (
        <div className="flex justify-between items-center py-2">
          <span className="text-gray-600">IGST ({igstRate}%)</span>
          <span className="font-medium text-gray-800">
            {fmt(perLineTax.reduce((s, t) => s + t.igst, 0), data.currency)}
          </span>
        </div>
      )}
      
      {data.taxTypes?.UTGST && (
        <div className="flex justify-between items-center py-2">
          <span className="text-gray-600">UTGST ({gstRate}%)</span>
          <span className="font-medium text-gray-800">
            {fmt(perLineTax.reduce((s, t) => s + t.utgst, 0), data.currency)}
          </span>
        </div>
      )}

      {!data.taxTypes?.CGST &&
        !data.taxTypes?.SGST &&
        !data.taxTypes?.IGST &&
        !data.taxTypes?.UTGST &&
        data.taxTypes?.GST && gstRate > 0 && (
          <div className="flex justify-between items-center py-2">
            <span className="text-gray-600">GST ({gstRate}%)</span>
            <span className="font-medium text-gray-800">
              {fmt(perLineTax.reduce((s, t) => s + t.gstTotal, 0), data.currency)}
            </span>
          </div>
        )}
    </>
  );
})()}

      {shippingN > 0 && (
        <div className="flex justify-between items-center py-2">
          <span className="text-gray-600">Shipping</span>
          <span className="font-medium text-gray-800">{fmt(shippingN, data.currency)}</span>
        </div>
      )}

      {discountAmount > 0 && (
        <div className="flex justify-between items-center py-2">
          <span className="text-gray-600">Discount</span>
          <span className="font-medium text-red-600">-{fmt(discountAmount, data.currency)}</span>
        </div>
      )}

      <div className="my-4 border-t border-gray-300"></div>
      
      <div className="flex justify-between items-center py-4 bg-gradient-to-r from-blue-50 to-blue-100 rounded-xl px-4">
        <span className="text-lg font-bold text-gray-800">Total</span>
        <span className="text-2xl font-bold text-gray-900">
          {fmt(
            Math.max(
              0,
              subtotal -
                discountAmount +
                perLineTax.reduce(
                  (s, t) => s + t.cgst + t.sgst + t.igst + t.utgst,
                  0
                ) +
                shippingN
            ),
            data.currency
          )}
        </span>
      </div>
    </div>
  </div>
</div>
            </div>
          </motion.div>
        )}

                {/* PRINT AREA - Hidden for PDF generation */}
        <div
          ref={printRef}
          style={
            previewOpen
              ? {}
              : { position: "absolute", left: "-10000px", top: 0, width: "210mm" }
          }
        >
          {(() => {
            const ITEMS_PER_PAGE_BY_TEMPLATE = {
              default: 8,
              modern: 8,
              classic: 14,
              minimal: 18,
              elegant: 13,
              bold: 12,
            };
            const ITEMS_PER_PAGE =
              ITEMS_PER_PAGE_BY_TEMPLATE[selectedTemplate] || 14;

            const pages = chunkArray(data.items, ITEMS_PER_PAGE);
            const totalPages = pages.length || 1;

            return pages.map((pageItems, idx) => {
              const pageData = { ...data, items: pageItems };
              const showTotals = idx === totalPages - 1;
              const startIndex = idx * ITEMS_PER_PAGE;

              return (
                <div
                  key={"page-" + idx}
                  style={{
                    width: "208mm",
                    minHeight: "295mm",
                    height: "auto",
                    boxSizing: "border-box",
                    pageBreakAfter: "always",
                    background: "#fff",
                    position: "relative",
                    margin: "0 auto",
                    border: "1mm solid #000",
                    padding: "12px",
                  }}
                >
                  {/* <InvoicePrint
                    data={pageData}
                    profile={profileTop}
                    subtotal={subtotal}
                    perLineTax={perLineTax}
                    fmt={fmt}
                    logo={logoUrl}
                    previewOpen={false}
                    templateId={selectedTemplate}
                    pageIndex={idx}
                    totalPages={totalPages}
                    showTotals={showTotals}
                    startIndex={startIndex}
                    billingMode={data.billingMode || "BUSINESS"}
                    paymentInfo={paymentInfo}
                    gstBreakdown={gstBreakdown}
                  /> */}

                  {/* Footer */}
                  <div
                    style={{
                      position: "absolute",
                      bottom: "10px",
                      left: 0,
                      right: 0,
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        color: "#6b7280",
                      }}
                    >
                      <span
                        style={{
                          fontSize: 15,
                          color: "#6b7280",
                          lineHeight: "1",
                        }}
                      >
                        Create Invoice with <strong>Di Invoice</strong>
                      </span>
                      <img
                        src="/footerlogo.png"
                        alt=""
                        style={{
                          height: 20,
                          width: "auto",
                          display: "inline-block",
                          marginLeft: 8,
                          verticalAlign: "lower",
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            });
          })()}
        </div>
      </main>

{/* Saved Popup */}
{savedPopup.show && (
  <div className="fixed inset-0 z-50 pointer-events-none">
    <div className="absolute top-4 md:top-6 left-1/2 transform -translate-x-1/2 w-full max-w-md px-4">
      <motion.div
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -20, opacity: 0 }}
        className="rounded-xl bg-gradient-to-r from-green-500 to-green-600 text-white shadow-2xl overflow-hidden pointer-events-auto"
      >
        <div className="p-4">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0">
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-white/20 flex items-center justify-center">
                <svg className="w-4 h-4 md:w-5 md:h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-sm md:text-base">Success!</div>
              <div className="text-xs md:text-sm font-medium text-white/90 truncate">{savedPopup.msg}</div>
            </div>
            <button
              onClick={() => setSavedPopup({ show: false, msg: "" })}
              className="p-1 hover:bg-white/10 rounded-full transition-colors flex-shrink-0"
              aria-label="Close notification"
            >
              <svg className="w-4 h-4 md:w-5 md:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          
          {/* Progress bar */}
          <div className="mt-3 h-1 bg-white/20 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: "100%" }}
              animate={{ width: "0%" }}
              transition={{ duration: 3, ease: "linear" }}
              className="h-full bg-white"
              onAnimationComplete={() => setSavedPopup({ show: false, msg: "" })}
            />
          </div>
        </div>
      </motion.div>
    </div>
  </div>
)}

      {/* Customer Picker Modal */}
      <CustomerPicker
        open={pickerOpen}
        customers={customers}
        onClose={() => setPickerOpen(false)}
        onAddCustomer={() => {
  nav("/customers?add=true&return=/invoice");
  setPickerOpen(false);
}}
        onSelect={async (c) => {
  // In edit mode, don't ask about resetting - just update the customer
  // In create mode, ask about resetting if there's existing content
  let resetInvoice = false;
  const hasExistingCustomer = !!(data.to?.name || data.toCompany);
  
  if (!isEditMode) {
    const hasInvoiceContent =
      hasExistingCustomer ||
      (data.items && data.items.length > 0) ||
      subtotal > 0 ||
      !!data.notes ||
      !!data.terms ||
      shippingN > 0 ||
      discountAmount > 0;
    
    if (hasInvoiceContent) {
      resetInvoice = window.confirm(
        "You changed the customer. Do you want to reset items, discount, shipping and taxes for this customer?"
      );
    }
  }

  // Always update customer fields
  const patch = {
    to: {
      name: c.personName || "",
      email: c.email || "",
      phone: c.phone || "",
      address: c.address || "",
      state: c.state || "",
      gstin: c.gstin || "",
      placeOfSupply: c.placeOfSupply || "",
    },
    toCompany: c.companyName || "",
    placeOfSupply: c.placeOfSupply || "",
  };

  // Only reset invoice data if not in edit mode AND user confirmed
  if (!isEditMode && resetInvoice) {
    patch.items = [
      {
        id: uid(),
        hsn: "",
        name: "",
        desc: "",
        qty: 1,
        price: 0,
        gstPct: 0,
        cgstPct: 0,
        sgstPct: 0,
        igstPct: 0,
        utgstPct: 0,
      },
    ];
    patch.discountPct = 0;
    patch.discountMode = "PERCENT";
    patch.discountAmountManual = 0;
    patch.shipping = 0;
    patch.taxTypes = {
      GST: false,
      CGST: false,
      SGST: false,
      IGST: false,
      UTGST: false,
    };
    patch.taxGroupId = "";
  }

  // In edit mode, keep the existing invoice number
  // In create mode, get new invoice number
  if (!isEditMode) {
    const nextNumber = await ensureUniqueInvoiceNumber(
      data.number || DEFAULT_INV.number
    );
    patch.number = nextNumber;
  }

  update(patch);
  setSelectedCustomer(c);
  setPickerOpen(false);
}}
      />

      {/* PDF Preview Modal */}
      <PdfPreviewModal
        open={previewOpen}
        url={previewUrl}
        onClose={() => setPreviewOpen(false)}
        onPrint={handlePreviewPrint}
        onDownload={handleDownload}
      />

      {/* Invoice Number Configuration Modal */}
      <InvoiceNumberConfigModal
        open={invoiceNumberModalOpen}
        config={invoiceNumberConfig}
        onClose={() => setInvoiceNumberModalOpen(false)}
        onSave={(newConfig) => {
          setInvoiceNumberConfig(newConfig);
          handleInvoiceNumberConfigChange(newConfig);
        }}
      />

      {/* Custom Tax Slab Modal */}
      {customTaxModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">Create New Tax Slab</h3>
                <button
                  className="p-1 text-white/80 hover:text-white transition-colors duration-200"
                  onClick={() => setCustomTaxModalOpen(false)}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-blue-100 text-sm mt-1">Define custom GST / CGST / SGST / IGST values</p>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Slab Name
                  </label>
                  <input
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="e.g. Consulting GST"
                    value={customTaxForm.name}
                    onChange={(e) =>
                      setCustomTaxForm((f) => ({ ...f, name: e.target.value }))
                    }
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    GST Rate (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent pr-12"
                      placeholder="e.g. 14"
                      value={customTaxForm.rate}
                      onChange={(e) =>
                        setCustomTaxForm((f) => ({ ...f, rate: e.target.value }))
                      }
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">%</span>
                  </div>
                  <div className="text-xs text-gray-500 mt-2">
                    Total GST rate. Will be split as CGST+SGST for intra-state or IGST for inter-state.
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description (Optional)
                  </label>
                  <textarea
                    className="w-full px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    placeholder="Explain when you use this slab…"
                    value={customTaxForm.description}
                    onChange={(e) =>
                      setCustomTaxForm((f) => ({
                        ...f,
                        description: e.target.value,
                      }))
                    }
                    rows="3"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-4 bg-gray-50 flex justify-end gap-3">
              <button
                className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-gray-200 hover:bg-gray-300 rounded-xl transition-all duration-200"
                type="button"
                onClick={() => setCustomTaxModalOpen(false)}
              >
                Cancel
              </button>
              <button
                className="px-5 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 rounded-xl transition-all duration-200 shadow-md hover:shadow-lg"
                type="button"
                onClick={async () => {
                  const name = (customTaxForm.name || "").trim();
                  const rateNum = Number(customTaxForm.rate);

                  if (!name) {
                    alert("Please enter a slab name.");
                    return;
                  }
                  if (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > 100) {
                    alert("Please enter a valid GST % between 0 and 100.");
                    return;
                  }

                  // Decide mode based on states (intra-state vs inter-state)
                  const supplierState =
                    (profileTop?.state || "").toString().trim().toLowerCase();
                  const customerState =
                    (data.to?.state || "").toString().trim().toLowerCase();
                  const sameState =
                    supplierState && customerState && supplierState === customerState;

                  const mode = sameState ? "CGST/SGST" : "IGST";

                  try {
                    // 1️⃣ Save to backend
                    const saved = await createTaxGroup({
                      name,
                      rate: rateNum,
                      mode,
                    });

                    // 2️⃣ Map backend record for dropdown
                    const newGroup = {
                      id: saved.id,
                      label: saved.name,
                      rate: Number(saved.rate || rateNum),
                      description:
                        saved.mode === "IGST"
                          ? "Inter-state supply (IGST)"
                          : saved.mode === "CUSTOM"
                          ? "Custom tax slab"
                          : "Intra-state supply (CGST + SGST)",
                      _backend: true,
                    };

                    // 3️⃣ Add to list & select
                    setTaxGroups((prev) => [...prev, newGroup]);
                    update({ taxGroupId: newGroup.id });
                    applyTaxGroup(newGroup.id);

                    setCustomTaxModalOpen(false);
                  } catch (e) {
                    console.error("Failed to create tax group", e);
                    alert("Could not save this tax slab to server.");
                  }
                }}
              >
                Save & Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}