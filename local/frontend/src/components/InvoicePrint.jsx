// src/components/InvoicePrint.jsx
import React from "react";
import { displayNum } from "../lib/helpers";

import DefaultTemplate from "./invoices/templates/DefaultTemplate";
import ModernTemplate from "./invoices/templates/ModernTemplate";
import ClassicTemplate from "./invoices/templates/ClassicTemplate";
import MinimalTemplate from "./invoices/templates/MinimalTemplate";
import ElegantTemplate from "./invoices/templates/ElegantTemplate";
import BoldTemplate from "./invoices/templates/BoldTemplate";

/* ---------- Rupees in words (Indian system) ---------- */
function rupeesInWords(n) {
  n = Math.floor(Number(n) || 0);
  if (n === 0) return "Zero Rupees";
  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];
  function toWords(num) {
    if (num < 20) return ones[num];
    if (num < 100)
      return tens[Math.floor(num / 10)] + (num % 10 ? " " + ones[num % 10] : "");
    if (num < 1000)
      return (
        ones[Math.floor(num / 100)] +
        " Hundred" +
        (num % 100 ? " " + toWords(num % 100) : "")
      );
    return "";
  }
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const hundredBelow = n;
  let parts = [];
  if (crore) parts.push(toWords(crore) + " Crore");
  if (lakh) parts.push(toWords(lakh) + " Lakh");
  if (thousand) parts.push(toWords(thousand) + " Thousand");
  if (hundredBelow) parts.push(toWords(hundredBelow));
  return parts.join(" ") + " Rupees";
}

const templateComponents = {
  default: DefaultTemplate,
  modern: ModernTemplate,
  classic: ClassicTemplate,
  minimal: MinimalTemplate,
  elegant: ElegantTemplate,
  bold: BoldTemplate,
};

function InvoicePrint({
  data,
  profile = {},
  subtotal = 0,
  perLineTax = [],
  fmt = (v) => v,
  logo = null,

  previewOpen = false,
  templateId = "default",
  pageIndex = 0,
  totalPages = 1,
  showTotals = true,
  startIndex = 0,
  // 🔥 NEW: which identity are we billing from?
  billingMode = "BUSINESS", // "INDIVIDUAL" | "BUSINESS"
}) {
  // Build effective profile depending on billing mode
  const effectiveProfile = React.useMemo(() => {
    // fallback base if nothing from backend/local
    const base =
      profile && Object.keys(profile).length > 0
        ? profile
        : {
            company: "Your Company",
            fullName: "Your Name",
            address: "Your Address",
            city: "Your City",
            state: "Your State",
            country: "India",
            postalCode: "Your Postal Code",
            gstin: "",
            email: "",
            phone: "",
          };

    const mode = billingMode === "INDIVIDUAL" ? "INDIVIDUAL" : "BUSINESS";

    // Build full address string
    const parts = [
      base.address,
      base.city,
      base.state,
      base.country,
      base.postalCode,
    ].filter(Boolean);
    const fullAddress = parts.join(", ");

    if (mode === "INDIVIDUAL") {
      // When billing as individual → show personal name, personal email/phone, no GSTIN/website
      const name = base.fullName || base.name || base.company || "Your Name";
      return {
        ...base,
        company: name, // DefaultTemplate uses company first for display name
        fullName: name,
        address: fullAddress || base.address || "",
        email: base.personalEmail || base.email || "",
        phone: base.personalPhone || base.phone || "",
        gstin: "", // usually not needed for pure individual billing
        website: "",
      };
    }

    // BUSINESS mode: show business details
    const businessName =
      base.businessName ||
      base.company ||
      base.company_name ||
      base.business_name ||
      base.fullName ||
      base.name ||
      "Your Business";

    return {
      ...base,
      company: businessName,
      fullName: businessName,
      address: fullAddress || base.address || "",
      email: base.businessEmail || base.email || "",
      phone: base.businessPhone || base.phone || "",
      gstin: base.gstin || "",
      website: base.website || "",
    };
  }, [profile, billingMode]);

  const TemplateComponent = templateComponents[templateId] || DefaultTemplate;

  const taxTypes = data.taxTypes || {};
  const cgstTotal = perLineTax.reduce((s, t) => s + (t.cgst || 0), 0);
  const sgstTotal = perLineTax.reduce((s, t) => s + (t.sgst || 0), 0);
  const igstTotal = perLineTax.reduce((s, t) => s + (t.igst || 0), 0);
  const utgstTotal = perLineTax.reduce((s, t) => s + (t.utgst || 0), 0);
  const gstTotal = perLineTax.reduce((s, t) => s + (t.gstTotal || 0), 0);

  const discountAmt =
    data.discountMode === "AMOUNT"
      ? Number(data.discountAmountManual) || 0
      : subtotal * ((Number(data.discountPct) || 0) / 100);

  const shippingN = Number(data.shipping) || 0;

  const total = Math.max(
    0,
    subtotal -
      discountAmt +
      (taxTypes.CGST || taxTypes.SGST || taxTypes.IGST || taxTypes.UTGST
        ? cgstTotal + sgstTotal + igstTotal + utgstTotal
        : gstTotal) +
      shippingN
  );

  // Prefer the absolute logo URL passed from Invoice.jsx; fallback to profile.logo if there
  const logoToUse = React.useMemo(() => {
    if (logo && typeof logo === "string" && logo.trim()) return logo;
    if (profile && typeof profile.logo === "string" && profile.logo.trim()) {
      return profile.logo;
    }
    return null;
  }, [logo, profile]);

  return (
    <TemplateComponent
      data={data}
      profile={effectiveProfile}
      subtotal={subtotal}
      perLineTax={perLineTax}
      fmt={fmt}
      logo={logoToUse}
      previewOpen={previewOpen}
      rupeesInWords={rupeesInWords}
      taxTypes={taxTypes}
      cgstTotal={cgstTotal}
      sgstTotal={sgstTotal}
      igstTotal={igstTotal}
      utgstTotal={utgstTotal}
      gstTotal={gstTotal}
      discountAmt={discountAmt}
      shippingN={shippingN}
      total={total}
      displayNum={displayNum}
      pageIndex={pageIndex}
      totalPages={totalPages}
      showTotals={showTotals}
      startIndex={startIndex}
      // If any template later wants to change design based on mode, they can also read this:
      billingMode={billingMode}
    />
  );
}

export default InvoicePrint;
