// src/pages/Invoice.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import TopBar from "../components/TopBar";
import Sidebar from "../components/Sidebar";
import AvatarMenu from "../components/AvatarMenu";
import InvoicePrint from "../components/InvoicePrint";
import TemplateSelector from "../components/invoices/TemplateSelector";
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
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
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

const apiBaseNoSlash = BASE_URL.replace(/\/+$/, "");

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
    <div className="fixed inset-0 z-50 bg-black/60 p-2 md:p-6 grid">
      <div className="relative bg-white rounded-xl shadow-2xl overflow-hidden max-w-5xl w-full mx-auto h-[92vh]">
        <div className="flex items-center justify-between px-3 py-2 border-b">
          <div className="text-sm font-medium">Preview • PDF</div>
          <div className="flex gap-2">
            <button className="btn" onClick={onPrint}>
              Print
            </button>
            <button className="btn btn-primary" onClick={onDownload}>
              Download
            </button>
            <button className="btn" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>
        <iframe
          title="invoice-pdf"
          src={url}
          className="w-full h-[calc(92vh-44px)]"
        />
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
  const [showTemplateSelector, setShowTemplateSelector] = useState(false);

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

  const profileLocal = getUserProfile(current?.username) || {};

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
          name: it.description || it.name || "Item",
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
    } catch (err) {
      console.error("Failed to load invoice for editing", err);
      alert("Could not load this invoice. See console for details.");
    }
  })();
}, [isEditMode, invoiceId, customers, profileApi]);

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


  // helper: update invoice data
  const update = (patch) => {
    const next = { ...data, ...patch };
    setData(next);
  };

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
          name: "New item",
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
  async function buildPdf() {
    const el = printRef.current;
    if (!el) {
      console.warn("printRef not available");
      return null;
    }

    await new Promise((r) => setTimeout(r, 350));

    const elRect = el.getBoundingClientRect();
    const elScrollWidth = el.scrollWidth || Math.ceil(elRect.width);
    const elScrollHeight = el.scrollHeight || Math.ceil(elRect.height);

    let baseScale = Math.max(
      2,
      Math.min(4, Math.round(window.devicePixelRatio || 2))
    );
    const html2Options = {
      scale: baseScale,
      useCORS: true,
      backgroundColor: "#ffffff",
      width: elScrollWidth,
      height: elScrollHeight,
      windowWidth: Math.max(
        document.documentElement.clientWidth,
        elScrollWidth
      ),
      windowHeight: Math.max(
        document.documentElement.clientHeight,
        elScrollHeight
      ),
    };

    let canvas;
    try {
      canvas = await html2canvas(el, html2Options);
    } catch (err) {
      console.warn(
        "html2canvas first attempt failed, retrying with safer options",
        err
      );
    }

    if (!canvas || !canvas.width || !canvas.height) {
      try {
        const fallbackOptions = {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
        };
        canvas = await html2canvas(el, fallbackOptions);
      } catch (err) {
        console.error("html2canvas retry failed", err);
        return null;
      }
    }

    if (!canvas || !canvas.width || !canvas.height) {
      console.error(
        "Failed to render invoice to canvas: invalid canvas size",
        canvas
      );
      return null;
    }

    const imgWidthPt = 595.28;
    const imgHeightPt = 841.89;
    const pdf = new jsPDF({ orientation: "p", unit: "pt", format: "a4" });

    let ratio = Number(imgWidthPt) / Number(canvas.width);
    if (!isFinite(ratio) || ratio <= 0) {
      console.warn("Invalid ratio computed; falling back to 1");
      ratio = 1;
    }
    const pageHeightPx = Number(imgHeightPt) / ratio;

    let positionPx = 0;
    let pageIndex = 0;

    while (positionPx < canvas.height) {
      const sliceHeight = Math.min(pageHeightPx, canvas.height - positionPx);
      if (!isFinite(sliceHeight) || sliceHeight <= 0) break;

      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = canvas.width;
      pageCanvas.height = Math.max(1, Math.round(sliceHeight));

      const ctx = pageCanvas.getContext("2d");
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        Math.round(positionPx),
        canvas.width,
        pageCanvas.height,
        0,
        0,
        pageCanvas.width,
        pageCanvas.height
      );

      const jpgQuality = 0.78;
      let imgData;
      try {
        imgData = pageCanvas.toDataURL("image/jpeg", jpgQuality);
      } catch (err) {
        console.warn("pageCanvas.toDataURL failed, trying PNG fallback", err);
        try {
          imgData = pageCanvas.toDataURL("image/png");
        } catch (err2) {
          console.error("Failed to encode page image", err2);
          return null;
        }
      }

      let imgHeightPtForThisPage = pageCanvas.height * ratio;
      if (!isFinite(imgHeightPtForThisPage) || imgHeightPtForThisPage <= 0) {
        imgHeightPtForThisPage = imgHeightPt;
      }

      if (pageIndex > 0) pdf.addPage();
      try {
        pdf.addImage(imgData, "JPEG", 0, 0, imgWidthPt, imgHeightPtForThisPage);
      } catch (err) {
        console.error("pdf.addImage failed", err);
        try {
          pdf.addImage(
            imgData,
            "PNG",
            0,
            0,
            imgWidthPt,
            imgHeightPtForThisPage
          );
        } catch (err2) {
          console.error("pdf.addImage PNG fallback also failed", err2);
          return null;
        }
      }

      positionPx += pageHeightPx;
      pageIndex += 1;
    }

    const safe = (s) =>
      (s || "")
        .toString()
        .replace(/[^a-z0-9-_()+\[\]\s]/gi, "_")
        .trim()
        .replace(/\s+/g, "-");
    const fileName =
      `${safe(profileTop?.fullName)}_${safe(profileTop?.company)}_${safe(
        data.to.name
      )}_${safe(data.toCompany)}_${safe(data.number)}.pdf` || "invoice.pdf";

    return { pdf, fileName };
  }

  /* ---------- Actions: Download / Preview / Print ---------- */
  async function handleDownload() {
    const res = await buildPdf();
    if (!res) return;
    const { pdf, fileName } = res;
    pdf.save(fileName);
  }

  async function handlePreview() {
    const res = await buildPdf();
    if (!res) return;
    const { pdf } = res;
    const url = pdf.output("bloburl");
    setPreviewUrl(url);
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

      // for new invoice, ensure unique number; for edit, keep current
      let invoiceNumberToUse = data.number || DEFAULT_INV.number;
      if (!isEditMode) {
        invoiceNumberToUse = await ensureUniqueInvoiceNumber(
          invoiceNumberToUse
        );
        if (invoiceNumberToUse !== data.number) {
          update({ number: invoiceNumberToUse });
        }
      }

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
  description: it.name || it.desc || "",
  quantity: Number(it.qty) || 0,
  price: money(it.price),
  hsn: it.hsn || "",          // ✅ IMPORTANT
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
      } else {
        // CREATE new invoice
        saved = await createInvoice(payload);
        try {
          await addCustomerHistory(matched.id, "invoice_created", {
            invoice_number: saved.invoice_number || saved.id,
          });
        } catch (e) {}
      }

      initialSnapshotRef.current = JSON.stringify({
        ...data,
        number: invoiceNumberToUse,
      });
      setDirty(false);

      const msg = isEditMode
        ? "Invoice updated successfully."
        : invoiceNumberToUse !== data.number
        ? `Invoice number already existed. Saved as ${invoiceNumberToUse}.`
        : "Invoice saved successfully.";

      setSavedPopup({ show: true, msg });
      setTimeout(() => setSavedPopup({ show: false, msg: "" }), 3000);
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

          setSavedPopup({
            show: true,
            msg:
              backendMsg ||
              `Invoice number already existed. Updated to ${newNumber}. Click Save again.`,
          });

          setTimeout(
            () => setSavedPopup({ show: false, msg: "" }),
            2500
          );
        } else {
          setSavedPopup({
            show: true,
            msg:
              backendMsg ||
              "Invoice number already exists. Please change it.",
          });
          setTimeout(
            () => setSavedPopup({ show: false, msg: "" }),
            2500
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
    <div className="min-h-screen bg-slate-50">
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

      <main className="pt-16 md:pl-60 px-3 md:px-4 pb-12">
        {/* Controls Card */}
        <motion.div
          {...fadeIn}
          transition={{ duration: 0.35 }}
          className="rounded-2xl border bg-white p-3 shadow-sm flex flex-wrap gap-2 items-center justify-between"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold mr-1">
              {isEditMode ? "Edit Invoice" : "New Invoice"}
            </span>
            <input
              className="input w-40"
              value={data.number}
              disabled={isEditMode} // 🔒 cannot change invoice number in edit mode
              onChange={(e) => !isEditMode && update({ number: e.target.value })}
            />
            {!isEditMode && (
              <button
                className="btn"
                onClick={() => {
                  const m = (data.number || "").match(/(\D*)(\d+)/);
                  if (!m) return update({ number: data.number + "-1" });
                  const prefix = m[1];
                  const n = String(
                    parseInt(m[2] || "0", 10) + 1
                  ).padStart(m[2].length, "0");
                  update({ number: prefix + n });
                }}
              >
                Next
              </button>
            )}
            <select
              value={data.currency}
              onChange={(e) => update({ currency: e.target.value })}
              className="input w-28"
            >
              {Object.keys(CURRENCIES).map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              onClick={saveInvoice}
            >
              {isEditMode ? "Update" : "Save"}
            </button>

            <button
              className="flex items-center gap-2 px-3 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              onClick={() => setShowTemplateSelector(true)}
            >
              <svg
                className="w-4 h-4 text-slate-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17v4a2 2 0 002 2h4M15 5l2 2"
                />
              </svg>
              Template
            </button>
            <button className="btn" onClick={handlePreview}>
              Preview
            </button>
            <button className="btn btn-primary" onClick={handleDownload}>
              Download PDF
            </button>
          </div>
        </motion.div>

        {/* Settings + Customer */}
        <div className="grid lg:grid-cols-2 gap-6 mt-6">
          {/* Invoice & Billing From */}
          <motion.div
            {...fadeIn}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="card p-5"
          >
            <h2 className="text-lg font-semibold mb-4">Invoice & GST</h2>
            <div className="grid md:grid-cols-2 gap-3">
              <label className="text-sm">
                Invoice Date
                <input
                  type="date"
                  className="input"
                  value={data.date}
                  onChange={(e) => update({ date: e.target.value })}
                />
              </label>
              <label className="text-sm">
                Due Date
                <input
                  type="date"
                  className="input"
                  value={data.due}
                  onChange={(e) => update({ due: e.target.value })}
                />
              </label>

              {/* Billing From (Individual / Business) */}
              <div className="md:col-span-2">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-sm font-medium">Billing From</div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={`btn ${
                        billingMode === "INDIVIDUAL" ? "btn-primary" : ""
                      }`}
                      onClick={() => update({ billingMode: "INDIVIDUAL" })}
                    >
                      Individual
                    </button>
                    <button
                      type="button"
                      className={`btn ${
                        billingMode === "BUSINESS" ? "btn-primary" : ""
                      }`}
                      onClick={() => update({ billingMode: "BUSINESS" })}
                    >
                      Business
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border bg-slate-50 px-3 py-2 text-xs md:text-sm text-slate-700">
                  {billingMode === "INDIVIDUAL" ? (
                    <div className="space-y-1">
                      <div>
                        <span className="font-semibold">Name: </span>
                        {individualName || "—"}
                      </div>
                      <div>
                        <span className="font-semibold">Email: </span>
                        {individualEmail || "—"}
                      </div>
                      <div>
                        <span className="font-semibold">Phone: </span>
                        {individualPhone || "—"}
                      </div>
                      <div className="break-words">
                        <span className="font-semibold">Address: </span>
                        {fullAddress || "—"}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <div>
                        <span className="font-semibold">Business Name: </span>
                        {businessName || "—"}
                      </div>
                      <div>
                        <span className="font-semibold">Business Email: </span>
                        {businessEmail || "—"}
                      </div>
                      <div>
                        <span className="font-semibold">Business Phone: </span>
                        {businessPhone || "—"}
                      </div>
                      <div>
                        <span className="font-semibold">GSTIN: </span>
                        {businessGstin || "—"}
                      </div>
                      <div>
                        <span className="font-semibold">Website(s): </span>
                        {businessWebsite || "—"}
                      </div>
                      <div className="break-words">
                        <span className="font-semibold">Address: </span>
                        {fullAddress || "—"}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <label className="text-sm md:col-span-2">
                Place of Supply (invoice)
                <input
                  className="input"
                  value={data.placeOfSupply || ""}
                  onChange={(e) => update({ placeOfSupply: e.target.value })}
                  placeholder="City / State (will appear on printed invoice)"
                />
                <div className="text-xs text-slate-500 mt-1">
                  If left blank, customer's place of supply or state will be
                  used.
                </div>
              </label>
            </div>
          </motion.div>

          {/* Customer Card */}
          <motion.div
            {...fadeIn}
            transition={{ duration: 0.35, delay: 0.08 }}
            className="card p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Customer</h2>
              <div className="flex gap-2">
                {!isEditMode && (
                  <button className="btn" onClick={() => setPickerOpen(true)}>
                    {data.to?.name || data.toCompany
                      ? "Change Customer"
                      : "Select Customer"}
                  </button>
                )}
              </div>
            </div>

            {data.to?.name || data.toCompany ? (
              <div className="rounded-2xl border p-3 bg-white text-sm text-slate-700 shadow-sm">
                <div className="text-base font-semibold">
                  {data.to.name || "—"}{" "}
                  <span className="text-slate-500 font-normal">
                    • {data.toCompany || "—"}
                  </span>
                </div>
                <div className="mt-1 grid sm:grid-cols-2 gap-x-6">
                  <div>
                    <b>Phone:</b> {data.to.phone || "—"}
                  </div>
                  <div>
                    <b>Email:</b> {data.to.email || "—"}
                  </div>
                  <div>
                    <b>GSTIN:</b> {data.to.gstin || "—"}
                  </div>
                  <div>
                    <b>State:</b> {data.to.state || "—"}
                  </div>
                  <div className="sm:col-span-2 break-words">
                    <b>Address:</b> {data.to.address || "—"}
                  </div>
                  <div className="sm:col-span-2 break-words">
                    <b>Place of Supply:</b>{" "}
                    {data.placeOfSupply ||
                      data.to.placeOfSupply ||
                      data.to.state ||
                      "—"}
                  </div>
                </div>

                <div className="mt-4">
                  <div className="text-sm font-medium mb-2">Ship to</div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2">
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
                      />
                      <span className="text-sm">Same as billing</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="shipTo"
                        checked={!!data.shipTo?.useSeparate}
                        onChange={() =>
                          update({
                            shipTo: { ...(data.shipTo || {}), useSeparate: true },
                          })
                        }
                      />
                      <span className="text-sm">Separate details</span>
                    </label>
                  </div>

                  {data.shipTo?.useSeparate ? (
                    <div className="mt-3 grid grid-cols-1 gap-2">
                      <input
                        className="input"
                        placeholder="Ship to name"
                        value={data.shipTo?.name || ""}
                        onChange={(e) =>
                          setShipToField({ name: e.target.value })
                        }
                      />
                      <input
                        className="input"
                        placeholder="Ship to phone"
                        value={data.shipTo?.phone || ""}
                        onChange={(e) =>
                          setShipToField({ phone: e.target.value })
                        }
                      />
                      <input
                        className="input"
                        placeholder="Ship to email"
                        value={data.shipTo?.email || ""}
                        onChange={(e) =>
                          setShipToField({ email: e.target.value })
                        }
                      />
                      <input
                        className="input"
                        placeholder="Ship to state"
                        value={data.shipTo?.state || ""}
                        onChange={(e) =>
                          setShipToField({ state: e.target.value })
                        }
                      />
                      <input
                        className="input"
                        placeholder="Ship to GSTIN"
                        value={data.shipTo?.gstin || ""}
                        onChange={(e) =>
                          setShipToField({ gstin: e.target.value })
                        }
                      />
                      <textarea
                        className="input"
                        placeholder="Ship to address"
                        value={data.shipTo?.address || ""}
                        onChange={(e) =>
                          setShipToField({ address: e.target.value })
                        }
                      />
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-2">
                      <div className="text-sm">
                        <b>Name:</b> {data.to.name || "—"}
                      </div>
                      <div className="text-sm">
                        <b>Phone:</b> {data.to.phone || "—"}
                      </div>
                      <div className="text-sm">
                        <b>Email:</b> {data.to.email || "—"}
                      </div>
                      <div className="text-sm">
                        <b>State:</b> {data.to.state || "—"}
                      </div>
                      <div className="text-sm break-words">
                        <b>Address:</b> {data.to.address || "—"}
                      </div>
                      <div className="text-sm">
                        <b>GSTIN:</b> {data.to.gstin || "—"}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-slate-500 text-sm">
                No customer selected.{" "}
                {isEditMode ? "Customer is fixed for this invoice." : "Click \"Select Customer\"."}
              </div>
            )}
          </motion.div>
        </div>

        {/* Items + Tax Group + Discount/Shipping */}
        {!hasCustomerSelected && (
          <motion.div
            {...fadeIn}
            transition={{ duration: 0.35, delay: 0.12 }}
            className="card p-5 mt-6 text-sm text-slate-600"
          >
            <div className="font-semibold mb-2">Add a customer first</div>
            <p>
              To start adding invoice items, please{" "}
              <span className="font-medium">select a customer</span> on the
              right. This keeps your invoices clean and connected to the correct
              client.
            </p>
          </motion.div>
        )}

        {hasCustomerSelected && (
          <motion.div
            {...fadeIn}
            transition={{ duration: 0.35, delay: 0.12 }}
            className="card p-5 mt-6"
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold">Items</h2>
              <button onClick={addItem} className="btn btn-primary">
                Add item
              </button>
            </div>

            {/* MOBILE LAYOUT (cards) */}
            <div className="space-y-3 md:hidden">
              {data.items.map((it) => {
                const base =
                  (Number(it.qty) || 0) * (Number(it.price) || 0);

                return (
                  <div
                    key={it.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
                  >
                    {/* Top row: name + delete */}
                    <div className="flex items-start gap-2 mb-2">
                      <input
                        className="input h-9 text-sm flex-1"
                        value={it.name}
                        onChange={(e) =>
                          updateItem(it.id, { name: e.target.value })
                        }
                        placeholder="Item name"
                      />
                      <button
                        className="btn px-2 py-1 text-xs"
                        onClick={() => removeItem(it.id)}
                      >
                        ✕
                      </button>
                    </div>

                    {/* Description */}
                    <input
                      className="input h-9 text-xs mb-3"
                      placeholder="Description (optional)"
                      value={it.desc || ""}
                      onChange={(e) =>
                        updateItem(it.id, { desc: e.target.value })
                      }
                    />

                    {/* Main fields */}
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <div className="space-y-1 text-xs">
                        <div className="text-[11px] font-semibold text-slate-600">
                          HSN / SAC
                        </div>
                        <input
                          className="input h-9 text-xs"
                          placeholder="HSN / SAC"
                          value={it.hsn || ""}
                          onChange={(e) =>
                            updateItem(it.id, { hsn: e.target.value })
                          }
                        />
                      </div>

                      <div className="space-y-1 text-xs">
                        <div className="text-[11px] font-semibold text-slate-600">
                          Quantity
                        </div>
                        <input
                          type="number"
                          className="input h-9 text-right text-sm"
                          placeholder="0"
                          value={displayNum(it.qty)}
                          onChange={(e) =>
                            updateItem(it.id, { qty: parseNum(e.target.value) })
                          }
                          onBlur={(e) => {
                            if (e.target.value === "") {
                              e.target.value = "1";
                              updateItem(it.id, { qty: 1 });
                            }
                          }}
                        />
                      </div>

                      <div className="space-y-1 text-xs">
                        <div className="text-[11px] font-semibold text-slate-600">
                          Rate
                        </div>
                        <input
                          type="number"
                          className="input h-9 text-right text-sm"
                          placeholder="0"
                          value={displayNum(it.price)}
                          onChange={(e) =>
                            updateItem(it.id, {
                              price: parseNum(e.target.value),
                            })
                          }
                          onBlur={(e) => {
                            if (e.target.value === "") {
                              e.target.value = "0";
                              updateItem(it.id, { price: 0 });
                            }
                          }}
                        />
                      </div>

                      <div className="space-y-1 text-xs">
                        <div className="text-[11px] font-semibold text-slate-600">
                          Amount
                        </div>
                        <div className="px-2 py-2 rounded-lg border bg-slate-50 text-right text-sm">
                          {fmt(base, data.currency)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* DESKTOP LAYOUT (table) */}
            <div className="overflow-x-auto hidden md:block mt-2">
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                <table className="w-full text-sm min-w-[960px]">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b uppercase tracking-wide">
                    <tr>
                      <th className="py-2 px-3 text-left w-28">HSN / SAC</th>
                      <th className="py-2 px-3 text-left min-w-[260px]">
                        Item
                      </th>
                      <th className="py-2 px-3 text-right w-24">Quantity</th>
                      <th className="py-2 px-3 text-right w-28">Rate</th>
                      <th className="py-2 px-3 text-right w-32">Amount</th>
                      <th className="py-2 px-3 w-10" />
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {data.items.map((it) => {
                      const base =
                        (Number(it.qty) || 0) * (Number(it.price) || 0);

                      return (
                        <tr
                          key={it.id}
                          className="align-top hover:bg-slate-50 transition-colors"
                        >
                          {/* HSN / SAC */}
                          <td className="py-3 px-3 align-top">
                            <input
                              className="input h-9 text-xs"
                              placeholder="HSN / SAC"
                              value={it.hsn || ""}
                              onChange={(e) =>
                                updateItem(it.id, { hsn: e.target.value })
                              }
                            />
                          </td>

                          {/* Item name + description */}
                          <td className="py-3 px-3 align-top">
                            <input
                              className="input h-9 mb-2 text-sm"
                              value={it.name}
                              onChange={(e) =>
                                updateItem(it.id, { name: e.target.value })
                              }
                              placeholder="Item name"
                            />
                            <input
                              className="input h-9 text-xs"
                              placeholder="Description (optional)"
                              value={it.desc || ""}
                              onChange={(e) =>
                                updateItem(it.id, { desc: e.target.value })
                              }
                            />
                          </td>

                          {/* Quantity */}
                          <td className="py-3 px-3 align-top text-right">
                            <input
                              type="number"
                              className="input h-9 text-right text-sm w-full"
                              placeholder="0"
                              value={displayNum(it.qty)}
                              onChange={(e) =>
                                updateItem(it.id, {
                                  qty: parseNum(e.target.value),
                                })
                              }
                              onBlur={(e) => {
                                if (e.target.value === "") {
                                  e.target.value = "1";
                                  updateItem(it.id, { qty: 1 });
                                }
                              }}
                            />
                          </td>

                          {/* Rate */}
                          <td className="py-3 px-3 align-top text-right">
                            <input
                              type="number"
                              className="input h-9 text-right text-sm w-full"
                              placeholder="0"
                              value={displayNum(it.price)}
                              onChange={(e) =>
                                updateItem(it.id, {
                                  price: parseNum(e.target.value),
                                })
                              }
                              onBlur={(e) => {
                                if (e.target.value === "") {
                                  e.target.value = "0";
                                  updateItem(it.id, { price: 0 });
                                }
                              }}
                            />
                          </td>

                          {/* Amount (base) */}
                          <td className="py-3 px-3 align-top text-right font-semibold">
                            {fmt(base, data.currency)}
                          </td>

                          {/* Delete */}
                          <td className="py-3 px-3 align-top text-right">
                            <button
                              className="btn px-2 py-1 text-xs"
                              onClick={() => removeItem(it.id)}
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tax Group + Discount / Shipping / Notes / Terms + Totals */}
            <div className="mt-4 grid md:grid-cols-2 gap-4 items-start">
              <div className="space-y-5">
                {/* TAX GROUP */}
                <div>
                  <div className="text-sm font-medium mb-1">Tax Group</div>
                  <div className="mt-1 flex flex-wrap gap-3 items-start">
                    {/* Custom dropdown */}
                    <div className="relative">
                      <button
                        type="button"
                        className="input w-72 md:w-80 pr-10 flex items-center"
                        onClick={() => setTaxDropdownOpen((open) => !open)}
                      >
                        <span className="truncate">
                          {taxGroups.find((g) => g.id === data.taxGroupId)
                            ?.label || "Select a tax"}
                        </span>
                      </button>

                      {/* caret ▼ */}
                      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">
                        ▼
                      </span>

                      {/* Clear (✕) button when a tax group is selected */}
                      {data.taxGroupId && (
                        <button
                          type="button"
                          className="absolute right-7 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs"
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
                          ✕
                        </button>
                      )}

                      {taxDropdownOpen && (
                        <div className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-64 overflow-auto">
                          {taxGroups.map((g) => (
                            <div
                              key={g.id}
                              className="px-3 py-2 text-sm cursor-pointer hover:bg-slate-100 flex items-center justify-between"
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
                              <span className="truncate">{g.label}</span>
                              <span className="ml-2 text-xs text-slate-500">
                                {g.rate === null ? "Custom" : `${g.rate}%`}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Side popup with description */}
                    {(() => {
                      const activeId = hoveredTaxId || data.taxGroupId;
                      const active = taxGroups.find((g) => g.id === activeId);
                      if (!active) return null;

                      return (
                        <div className="hidden md:block p-3 rounded-xl border bg-slate-50 text-xs text-slate-700 shadow-sm w-72 md:w-80">
                          <div className="font-semibold mb-1 flex items-center justify-between">
                            <span className="truncate">{active.label}</span>
                            {active.rate !== null && (
                              <span className="ml-2 text-[11px] text-slate-500">
                                {active.rate}%
                              </span>
                            )}
                          </div>
                          <div>{active.description}</div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Dismissable help text */}
                  {showTaxHelp && (
                    <div className="mt-2 text-[11px] text-slate-500黑平台 flex items-start gap-2 leading-relaxed">
                      <p className="flex-1">
                        Selecting a tax group automatically sets GST% and chooses{" "}
                        <b>CGST + SGST</b> or <b>IGST</b> based on your state and the
                        customer's state. Choose <b>“New Tax System (Custom)”</b> to create
                        your own slab.
                      </p>
                      <button
                        type="button"
                        className="mt-0.5 px-1 text-[10px] rounded-full border border-slate-300 hover:bg-slate-100"
                        onClick={() => setShowTaxHelp(false)}
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </div>

                {/* DISCOUNT + SHIPPING in a 2-column grid */}
                <div className="grid sm:grid-cols-2 gap-4">
                  {/* Discount */}
                  <div>
                    <div className="text-sm font-medium mb-1">Discount</div>
                    <div className="flex items-center gap-2 mb-1">
                      <div className="flex items-center gap-2">
                        <button
                          className={`btn ${
                            data.discountMode === "PERCENT" ? "btn-primary" : ""
                          }`}
                          onClick={() => update({ discountMode: "PERCENT" })}
                        >
                          %
                        </button>
                        <button
                          className={`btn ${
                            data.discountMode === "AMOUNT" ? "btn-primary" : ""
                          }`}
                          onClick={() => update({ discountMode: "AMOUNT" })}
                        >
                          {data.currency}
                        </button>
                      </div>

                      {data.discountMode === "PERCENT" ? (
                        <input
                          type="number"
                          className="input w-24"
                          value={displayNum(data.discountPct)}
                          onChange={(e) =>
                            update({ discountPct: parseNum(e.target.value) })
                          }
                        />
                      ) : (
                        <input
                          type="number"
                          className="input w-32"
                          value={displayNum(data.discountAmountManual)}
                          onChange={(e) =>
                            update({
                              discountAmountManual: parseNum(e.target.value),
                            })
                          }
                        />
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      Discount amount:{" "}
                      <span className="font-medium">
                        {fmt(discountAmount, data.currency)}
                      </span>
                    </div>
                  </div>

                  {/* Shipping */}
                  <div>
                    <div className="text-sm font-medium mb-1">Shipping</div>
                    <input
                      type="number"
                      className="input w-full"
                      placeholder="0"
                      value={displayNum(data.shipping)}
                      onChange={(e) =>
                        update({ shipping: parseNum(e.target.value) })
                      }
                    />
                    <div className="mt-1 text-xs text-slate-500">
                      Optional shipping / handling charge.
                    </div>
                  </div>
                </div>

                {/* Customer note */}
                <div>
                  <div className="text-sm font-medium mb-1">Customer note</div>
                  <textarea
                    className="input h-20 resize-y w-full"
                    placeholder="Note to customer (appears on invoice)"
                    value={data.notes || ""}
                    onChange={(e) => update({ notes: e.target.value })}
                  />
                </div>

                {/* Terms */}
                <div>
                  <div className="text-sm font-medium mb-1">
                    Terms &amp; conditions
                  </div>
                  <textarea
                    className="input h-20 resize-y w-full"
                    placeholder="Terms & conditions"
                    value={data.terms || ""}
                    onChange={(e) => update({ terms: e.target.value })}
                  />
                </div>
              </div>

              {/* Totals Summary */}
              <div className="ml-auto w-full max-w-sm">
                <div className="flex justify-between py-2 text-sm">
                  <span>Subtotal</span>
                  <span>{fmt(subtotal, data.currency)}</span>
                </div>

                {data.taxTypes?.CGST && (
                  <div className="flex justify-between py-2 text-sm">
                    <span>CGST</span>
                    <span>
                      {fmt(
                        perLineTax.reduce((s, t) => s + t.cgst, 0),
                        data.currency
                      )}
                    </span>
                  </div>
                )}
                {data.taxTypes?.SGST && (
                  <div className="flex justify-between py-2 text-sm">
                    <span>SGST</span>
                    <span>
                      {fmt(
                        perLineTax.reduce((s, t) => s + t.sgst, 0),
                        data.currency
                      )}
                    </span>
                  </div>
                )}
                {data.taxTypes?.IGST && (
                  <div className="flex justify-between py-2 text-sm">
                    <span>IGST</span>
                    <span>
                      {fmt(
                        perLineTax.reduce((s, t) => s + t.igst, 0),
                        data.currency
                      )}
                    </span>
                  </div>
                )}
                {data.taxTypes?.UTGST && (
                  <div className="flex justify-between py-2 text-sm">
                    <span>UTGST</span>
                    <span>
                      {fmt(
                        perLineTax.reduce((s, t) => s + t.utgst, 0),
                        data.currency
                      )}
                    </span>
                  </div>
                )}

                {!data.taxTypes?.CGST &&
                  !data.taxTypes?.SGST &&
                  !data.taxTypes?.IGST &&
                  !data.taxTypes?.UTGST &&
                  data.taxTypes?.GST && (
                    <div className="flex justify-between py-2 text-sm">
                      <span>GST</span>
                      <span>
                        {fmt(
                          perLineTax.reduce((s, t) => s + t.gstTotal, 0),
                          data.currency
                        )}
                      </span>
                    </div>
                  )}

                {shippingN > 0 && (
                  <div className="flex justify-between py-2 text-sm">
                    <span>Shipping</span>
                    <span>{fmt(shippingN, data.currency)}</span>
                  </div>
                )}

                <div className="flex justify-between py-2 text-sm">
                  <span>Discount</span>
                  <span>-{fmt(discountAmount, data.currency)}</span>
                </div>

                <div className="my-2 border-t" />
                <div className="flex justify-between py-2 text-lg font-semibold">
                  <span>Total</span>
                  <span>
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
          </motion.div>
        )}

        {/* PRINT AREA - paginated pages used for PDF capture */}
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
                    width: "210mm",
                    height: "297mm",
                    boxSizing: "border-box",
                    pageBreakAfter: "always",
                    overflow: "hidden",
                    background: "#fff",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    justifyContent: "flex-start",
                    padding: "10mm",
                  }}
                >
                  {/* Border box */}
                  <div
                    style={{
                      boxSizing: "border-box",
                      border: "1px solid #000",
                      flex: "1 1 auto",
                      display: "flex",
                      flexDirection: "column",
                      padding: "0.5mm",
                      overflow: "hidden",
                    }}
                  >
                    {/* Inner content area */}
                    <div style={{ flex: 1, overflow: "hidden" }}>
                      <InvoicePrint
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
                      />
                    </div>
                  </div>

                  {/* Footer */}
                  <div
                    style={{
                      marginTop: "6px",
                      alignSelf: "stretch",
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        color: "#6b7280",
                        paddingTop: "6px",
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

      {/* small saved popup */}
      {savedPopup.show && (
        <div className="fixed right-6 bottom-6 bg-white border rounded-lg shadow p-3 z-50">
          <div className="text-sm font-medium">{savedPopup.msg}</div>
        </div>
      )}

      {/* Customer picker (only for create mode effectively, because button is hidden in edit) */}
      <CustomerPicker
        open={pickerOpen}
        customers={customers}
        onClose={() => setPickerOpen(false)}
        onAddCustomer={() => {
          if (isEditMode) return;
          nav("/customers?add=true&return=/invoice");
          setPickerOpen(false);
        }}
        onSelect={async (c) => {
          const hasExistingCustomer = !!(data.to?.name || data.toCompany);
          const hasInvoiceContent =
            hasExistingCustomer ||
            (data.items && data.items.length > 0) ||
            subtotal > 0 ||
            !!data.notes ||
            !!data.terms ||
            shippingN > 0 ||
            discountAmount > 0;

          let resetInvoice = false;
          if (hasInvoiceContent) {
            resetInvoice = window.confirm(
              "You changed the customer. Do you want to reset items, discount, shipping and taxes for this customer?"
            );
          }

          // always set customer fields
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

          if (resetInvoice) {
            patch.items = [
              {
                id: uid(),
                hsn: "",
                name: "New item",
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

          // get next invoice number from backend
          const nextNumber = await ensureUniqueInvoiceNumber(
            data.number || DEFAULT_INV.number
          );
          patch.number = nextNumber;

          update(patch);
          setSelectedCustomer(c);
          setPickerOpen(false);
        }}
      />

      {/* PDF Preview */}
      <PdfPreviewModal
        open={previewOpen}
        url={previewUrl}
        onClose={() => setPreviewOpen(false)}
        onPrint={handlePreviewPrint}
        onDownload={handleDownload}
      />

      {/* Custom Tax Slab Modal */}
      {customTaxModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center px-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">Create New Tax Slab</h3>
              <button
                className="btn px-2 py-1 text-xs"
                onClick={() => setCustomTaxModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <label className="block">
                <div className="mb-1 font-medium">Slab name</div>
                <input
                  className="input w-full"
                  placeholder="e.g. Consulting GST"
                  value={customTaxForm.name}
                  onChange={(e) =>
                    setCustomTaxForm((f) => ({ ...f, name: e.target.value }))
                  }
                />
              </label>

              <label className="block">
                <div className="mb-1 font-medium">GST rate %</div>
                <input
                  type="number"
                  className="input w-full"
                  placeholder="e.g. 14"
                  value={customTaxForm.rate}
                  onChange={(e) =>
                    setCustomTaxForm((f) => ({ ...f, rate: e.target.value }))
                  }
                />
                <div className="text-xs text-slate-500 mt-1">
                  This is the total GST rate. For intra-state it will be split
                  as CGST + SGST, for inter-state it will be IGST.
                </div>
              </label>

              <label className="block">
                <div className="mb-1 font-medium">Description (optional)</div>
                <textarea
                  className="input w-full h-16 resize-y"
                  placeholder="Explain when you use this slab…"
                  value={customTaxForm.description}
                  onChange={(e) =>
                    setCustomTaxForm((f) => ({
                      ...f,
                      description: e.target.value,
                    }))
                  }
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                className="btn"
                type="button"
                onClick={() => setCustomTaxModalOpen(false)}
              >
                Cancel
              </button>
              <button
  className="btn btn-primary"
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
  Save &amp; Apply
</button>

            </div>
          </div>
        </div>
      )}

      {/* Template Selector Modal */}
      <TemplateSelector
        currentTemplate={selectedTemplate}
        onTemplateSelect={setSelectedTemplate}
        isOpen={showTemplateSelector}
        onClose={() => setShowTemplateSelector(false)}
      />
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
    <div className="fixed inset-0 bg-black/30 grid place-items-center p-4 z-50">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Select Customer</h3>
          <div className="flex gap-2">
            <button className="btn btn-primary" onClick={onAddCustomer}>
              + Add Customer
            </button>
            <button className="btn" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        <input
          className="input mb-4"
          placeholder="Search by name, company, email, phone, GSTIN, state, address…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        <div className="max-h-[60vh] overflow-auto grid gap-3">
          {filtered.length === 0 ? (
            <div className="text-slate-500 text-sm">No customers found.</div>
          ) : (
            filtered.map((c) => (
              <div key={c.id} className="rounded-xl border p-3 bg-white">
                <div className="flex items-start justify-between">
                  <div className="text-sm text-slate-700">
                    <div className="text-base font-semibold">
                      {c.personName}{" "}
                      <span className="text-slate-500 font-normal">
                        • {c.companyName || "—"}
                      </span>
                    </div>
                    <div className="mt-1">
                      <div>
                        <b>Phone:</b> {c.phone || "—"}
                      </div>
                      <div>
                        <b>Email:</b> {c.email || "—"}
                      </div>
                      <div>
                        <b>GSTIN:</b> {c.gstin || "—"}
                      </div>
                      <div>
                        <b>State:</b> {c.state || "—"}
                      </div>
                      <div>
                        <b>Place of Supply:</b>{" "}
                        {c.placeOfSupply || (c.state ? c.state : "—")}
                      </div>
                      <div className="break-words">
                        <b>Address:</b> {c.address || "—"}
                      </div>
                    </div>
                  </div>
                  <button
                    className="btn btn-primary"
                    onClick={() => onSelect(c)} // pass full backend customer
                  >
                    Select
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
