// src/components/invoices/templates/DefaultTemplate.jsx
import React from "react";
import { displayNum, fmt } from "../../../lib/helpers";

/* ---------- Rupees in words (Indian system) - fallback ---------- */
function fallbackRupeesInWords(n) {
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
      return (
        tens[Math.floor(num / 10)] + (num % 10 ? " " + ones[num % 10] : "")
      );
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

function DefaultTemplate({
  data,
  profile = {},
  subtotal = 0,
  perLineTax = [],
  fmt = (v) => v,
  logo = null,
  previewOpen = false,
  pageIndex = 0,
  totalPages = 1,
  showTotals = true,
  startIndex = 0,
  rupeesInWords = null,
}) {
  const rupeesToWords = rupeesInWords || fallbackRupeesInWords;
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

  const displayName =
    profile?.company ||
    profile?.fullName ||
    profile?.full_name ||
    profile?.name ||
    "Your Company";

  let address = (profile?.address || "").trim();

  const addIfMissing = (text) => {
    if (!text) return;
    const normalized = address.toLowerCase();
    if (!normalized.includes(text.toLowerCase())) {
      address += (address ? ", " : "") + text;
    }
  };

  addIfMissing(profile?.city);
  addIfMissing(profile?.state);
  addIfMissing(profile?.country);
  addIfMissing(profile?.postalCode);

  const displayAddress = address || "Address not provided";

  const style = `
 .template-default { 
  font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; 
  color: #000000ff; 
  background: transparent;
}

.template-default * { 
  box-sizing: border-box; 
  margin: 0; 
  padding: 0; 
}

.template-default .page-inner {
  display: block;
  width: 100%;
  /* IMPORTANT: allow content to grow onto next pages */
  overflow: visible;
  padding: 6px;
}

/* Header */
.template-default .header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding-bottom: 2px;
}

.template-default .logo-box {
  width: 150px;
  height: 150px;
  border-radius: 6px;
  overflow: hidden;
  display:flex; 
  align-items:center; 
  justify-content:center;
  background:#fff; 
  flex-shrink:0; 
}

.template-default .company-name { 
  font-size: 17px; 
  font-weight: 700; 
}

.template-default .meta-title {
  font-size: 32px;
  font-weight: 900;
  margin-top: 85px;
  text-align: right;
}

/* Address Boxes (Invoice Details + Place of Supply) */
.template-default .addresses { 
  display:flex; 
  gap:0; 
  margin-bottom:0; 
}

.template-default .addr-box { 
  flex:1; 
  border-top: 1px solid #000;      /* top line */
  border-bottom: 1px solid #000;   /* bottom line */
  padding: 8px; 
  min-height:72px; 
}

/* center vertical line only */
.template-default .addr-box:first-child {
  border-right: 1px solid #000;
}
.template-default .addr-box:last-child {
  border-right: none;
}

/* label + inner separator line */
.template-default .addr-box .label {
  display: block;
  font-weight:700;
  font-size:12px;
  margin-bottom:1px;
  position: relative;
}

.template-default .addr-box .label::after {
  content: "";
  display: block;
  border-bottom:1px solid #000;
  margin-top:12px;
  margin-left: -8px;
  margin-right: -8px;
}

/* Bill & Ship To */
.template-default .two-col-box {
  display: flex;
  width: 100%;
  border-top: none;                 /* joins with addr-box bottom */
  border-bottom: 1px solid #000;
  border-left: none;
  border-right: none;
  background: #fff;
}

.template-default .two-col-box .col {
  flex: 1;
  padding: 10px;
  border-right: 1px solid #000;     /* center vertical line */
  min-height: 90px;
}

.template-default .two-col-box .col:last-child { 
  border-right: none; 
}

/* label line in Bill / Ship To */
.template-default .two-col-box .label {
  display: block;
  font-weight:700;
  font-size:12px;
  margin-bottom:1px;
  position: relative;
}

.template-default .two-col-box .label::after {
  content: "";
  display: block;
  border-bottom:1px solid #000;
  margin-top:12px;
  margin-left: -10px;
  margin-right: -10px;
}

.template-default .two-col-box .value { 
  font-size:12px; 
  margin-top:4px; 
}

.template-default .two-col-box .value.name { 
  font-weight:600; 
  font-size:13px; 
}

.template-default .two-col-box .value.muted { 
  color: #6b7280; 
}

/* Table – single-line grid, no left-side border, tight to Bill/Ship section */
.template-default table { 
  width: 100%;
  border-collapse: collapse;
  border-spacing: 0;
  font-size: 13px;
  margin-top: 0;                 /* no gap under Bill/Ship block */
  border: none;                  /* outer border removed */
}

/* Header + body cells */
.template-default thead th,
.template-default tbody td {
  padding: 8px 6px;
  text-align: left;
}

/* Header row bottom line */
.template-default thead tr {
  border-bottom: 1px solid #000;
}

/* Body row lines */
.template-default tbody tr {
  border-bottom: 1px solid #000;
}

/* Vertical column lines – start from 2nd column (no left border overall) */
.template-default thead th + th,
.template-default tbody td + td {
  border-left: 1px solid #000;
}

/* Page Continue Notice */
.template-default .continued-note { 
  text-align:center; 
  font-size:12px; 
  color:#666; 
  margin:12px 0; 
}

/* Bottom Section */
.template-default .bottom-block {
  margin-top: 0;
  display: flex;
  gap: 12px;
  align-items: flex-start;
  width: 100%;
}

.template-default .left-col { 
  flex: 1 1 60%; 
}

.template-default .right-col { 
  flex: 0 0 320px; 
}

.template-default .amount-words-label { 
  font-weight:700; 
  font-size:13px; 
  margin-bottom:4px; 
}

.template-default .amount-words { 
  font-style: italic; 
  font-family: Georgia, "Times New Roman", Times, serif; 
  font-weight:600; 
  font-size:13px; 
  margin-bottom:8px; 
}

.template-default .notes, 
.template-default .terms { 
  font-size:13px; 
  color:#374151; 
  white-space: pre-wrap; 
}

/* Totals */
.template-default .totals { 
  border: 1px solid #000; 
  border-right: none;             /* no vertical at page edge */
  border-top: none;               /* uses line from table above */
  padding:4px 8px 8px 8px;
}

.template-default .totals .row { 
  display:flex; 
  justify-content:space-between; 
  padding:4px 0; 
  font-size:13px; 
}

/* TOTAL row: smaller than Balance Due, with top border */
.template-default .totals .row.total {
  border-top: 1px solid #000;
  padding-top: 4px;
  margin-top: 4px;
}

.template-default .totals .row.total div {
  font-size: 13px;
  font-weight: 600;
}

/* BALANCE DUE row: no border above, bigger & bolder */
.template-default .totals .row.balance-due {
  border-top: none;    /* no line between total & balance due */
  margin-top: 2px;
}

.template-default .totals .row.balance-due div {
  font-size: 15px;
  font-weight: 800;
}


/* Signature */
.template-default .signature-box { 
  width:100%; 
  margin-top:0; 
  border: 1px solid #000; 
  border-right: none;            /* no vertical at page edge */
  border-top: none;              /* aligns with totals */
  padding:8px 8px 12px 8px; 
  text-align:center; 
  min-height:72px; 
  display:flex; 
  align-items:flex-end; 
  justify-content:center; 
}

.template-default .signature-text { 
  font-size:12px; 
  font-weight:600; 
  color:#333; 
  text-transform:uppercase; 
}
/* ---- Make ALL text pure black ---- */
.template-default,
.template-default * {
  color: #000 !important;
}

/* Keep only values that should stay muted? (optional delete later) */
.template-default .value.muted {
  color: #000 !important;
}

/* Notes and terms also black */
.template-default .notes,
.template-default .terms {
  color: #000 !important;
}

/* Right column numbers (subtotal, gst, taxes) — ensure black */
.template-default .totals .row div {
  color: #000 !important;
}

/* --- Print-specific page-break handling --- */
@media print {
  /* Don't split bottom section across pages:
     if not enough space, move whole block to next page */
  .template-default .bottom-block,
  .template-default .totals,
  .template-default .signature-box {
    page-break-inside: avoid;
    break-inside: avoid-page;
  }

  /* Try to avoid breaking a row across pages */
  .template-default table tbody tr {
    page-break-inside: avoid;
    break-inside: avoid-page;
  }
}
  `;

  const displayPlaceOfSupply = () => {
    return (
      data.placeOfSupply ||
      data.to?.placeOfSupply ||
      data.to?.state ||
      profile?.location ||
      "—"
    );
  };

  const effectiveShipTo = () => {
    if (data.shipTo?.useSeparate) return data.shipTo || {};
    return {
      name: data.to?.name || "",
      phone: data.to?.phone || "",
      email: data.to?.email || "",
      address: data.to?.address || "",
      state: data.to?.state || "",
      gstin: data.to?.gstin || "",
    };
  };

  return (
    <div className="template-default" style={{ width: "100%" }}>
      <style>{style}</style>

      <div className="page-inner">
        <div className="header">
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div className="logo-box">
              {logo ? (
                <img
                  src={logo}
                  alt="logo"
                  style={{ width: "100%", height: "100%", objectFit: "contain" }}
                />
              ) : (
                <div style={{ fontSize: 48, color: "#6b7280" }}>Di</div>
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="company-name">{displayName}</div>
              <div
                style={{
                  fontSize: 12,
                  color: "#6b7280",
                  marginTop: 6,
                  whiteSpace: "pre-wrap",
                }}
              >
                {displayAddress}
              </div>
              {profile?.gstin && (
                <div
                  style={{
                    fontSize: 12,
                    color: "#6b7280",
                    marginTop: 6,
                  }}
                >
                  GSTIN: {profile.gstin}
                </div>
              )}
              <div
                style={{
                  fontSize: 12,
                  color: "#6b7280",
                  marginTop: 6,
                }}
              >
                {profile?.email || ""}
                {profile?.email && profile?.phone ? " • " : ""}
                {profile?.phone || ""}
              </div>
            </div>
          </div>

          <div className="meta-title">TAX INVOICE</div>
        </div>

        {/* Invoice Details + Place of Supply */}
        <div className="addresses">
          <div className="addr-box">
            <div className="label">Invoice Details</div>
            <div style={{ fontSize: 12 }}>
              <strong>Invoice #:</strong>{" "}
              <span style={{ fontWeight: 700 }}>{data.number}</span>
            </div>
            <div style={{ fontSize: 12, marginTop: 6 }}>
              <strong>Invoice Date:</strong>{" "}
              <span style={{ fontWeight: 700 }}>{data.date}</span>
            </div>
            <div style={{ fontSize: 12, marginTop: 6 }}>
              <strong>Due Date:</strong>{" "}
              <span style={{ fontWeight: 700 }}>{data.due}</span>
            </div>
          </div>

          <div className="addr-box">
            <div className="label">Place Of Supply</div>
            <div style={{ fontSize: 12 }}>{displayPlaceOfSupply()}</div>
          </div>
        </div>

        {/* Bill To + Ship To */}
        <div className="two-col-box">
          <div className="col">
            <div className="label">Bill To</div>
            <div className="value name">{data.to.name || "—"}</div>
            {data.toCompany && (
              <div className="value muted">{data.toCompany}</div>
            )}
            {data.to.address && (
              <div className="value muted" style={{ marginTop: 6 }}>
                {data.to.address}
              </div>
            )}
            <div className="value muted" style={{ marginTop: 6 }}>
              {data.to.phone && `Phone: ${data.to.phone}`}
              {data.to.phone && data.to.email ? " • " : ""}
              {data.to.email && `Email: ${data.to.email}`}
            </div>
            {data.to.gstin && (
              <div className="value muted" style={{ marginTop: 6 }}>
                GSTIN: {data.to.gstin}
              </div>
            )}
            {data.to.state && (
              <div className="value muted" style={{ marginTop: 6 }}>
                State: {data.to.state}
              </div>
            )}
          </div>

          <div className="col">
            <div className="label">Ship To</div>
            {(() => {
              const s = effectiveShipTo();
              return (
                <>
                  <div className="value name">{s.name || "—"}</div>
                  {s.address && (
                    <div className="value muted" style={{ marginTop: 6 }}>
                      {s.address}
                    </div>
                  )}
                  <div className="value muted" style={{ marginTop: 6 }}>
                    {s.phone && `Phone: ${s.phone}`}
                    {s.phone && s.email ? " • " : ""}
                    {s.email && `Email: ${s.email}`}
                  </div>
                  {s.gstin && (
                    <div className="value muted" style={{ marginTop: 6 }}>
                      GSTIN: {s.gstin}
                    </div>
                  )}
                  {s.state && (
                    <div className="value muted" style={{ marginTop: 6 }}>
                      State: {s.state}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>

        {/* Items */}
        <div style={{ marginTop: 8, overflow: "visible" }}>
          <table>
            <thead>
              <tr>
                <th style={{ width: "4%" }}>#</th>
                <th style={{ width: "33%" }}>Item & Description</th>
                <th style={{ width: "10%" }}>HSN / SAC</th>
                <th style={{ width: "7%", textAlign: "right" }}>Qty</th>
                <th style={{ width: "10%", textAlign: "right" }}>Rate</th>

                {data.taxTypes?.GST && (
                  <th style={{ width: "6%", textAlign: "center" }}>GST %</th>
                )}
                {taxTypes.CGST && (
                  <th style={{ width: "6%", textAlign: "center" }}>CGST %</th>
                )}
                {taxTypes.CGST && (
                  <th style={{ width: "8%", textAlign: "right" }}>CGST ₹</th>
                )}
                {taxTypes.SGST && (
                  <th style={{ width: "6%", textAlign: "center" }}>SGST %</th>
                )}
                {taxTypes.SGST && (
                  <th style={{ width: "8%", textAlign: "right" }}>SGST ₹</th>
                )}
                {taxTypes.IGST && (
                  <th style={{ width: "6%", textAlign: "center" }}>IGST %</th>
                )}
                {taxTypes.IGST && (
                  <th style={{ width: "8%", textAlign: "right" }}>IGST ₹</th>
                )}
                {taxTypes.UTGST && (
                  <th style={{ width: "6%", textAlign: "center" }}>UTGST %</th>
                )}
                {taxTypes.UTGST && (
                  <th style={{ width: "8%", textAlign: "right" }}>UTGST ₹</th>
                )}

                {!taxTypes.CGST &&
                  !taxTypes.SGST &&
                  !taxTypes.IGST &&
                  !taxTypes.UTGST &&
                  data.taxTypes?.GST && (
                    <th style={{ width: "10%", textAlign: "right" }}>GST ₹</th>
                  )}

                <th style={{ width: "12%", textAlign: "right" }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((it, idx) => {
                const serial = startIndex + idx + 1;
                const base = (Number(it.qty) || 0) * (Number(it.price) || 0);
                const cgstPct = Number(
                  it.cgstPct ?? (it.gstPct ? it.gstPct / 2 : 0)
                );
                const sgstPct = Number(
                  it.sgstPct ?? (it.gstPct ? it.gstPct / 2 : 0)
                );
                const igstPct = Number(it.igstPct ?? (it.gstPct || 0));
                const utgstPct = Number(it.utgstPct ?? 0);
                const gstPct = Number(it.gstPct || 0);
                const cgst = taxTypes.CGST ? base * (cgstPct / 100) : 0;
                const sgst = taxTypes.SGST ? base * (sgstPct / 100) : 0;
                const igst = taxTypes.IGST ? base * (igstPct / 100) : 0;
                const utgst = taxTypes.UTGST ? base * (utgstPct / 100) : 0;
                const gstCombined =
                  !taxTypes.CGST &&
                  !taxTypes.SGST &&
                  !taxTypes.IGST &&
                  !taxTypes.UTGST &&
                  data.taxTypes?.GST
                    ? base * (gstPct / 100)
                    : 0;
                const gstLine = cgst + sgst + igst + utgst + gstCombined;
                const lineTotal = base + gstLine;

                return (
                  <tr key={it.id}>
                    <td style={{ textAlign: "center" }}>{serial}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{it.name}</div>
                      {it.desc && (
                        <div
                          style={{
                            fontSize: 12,
                            color: "#6b7280",
                            marginTop: 6,
                          }}
                        >
                          {it.desc}
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: "center" }}>{it.hsn || "—"}</td>
                    <td style={{ textAlign: "right" }}>
                      {displayNum(it.qty)}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {fmt(it.price, data.currency)}
                    </td>

                    {data.taxTypes?.GST && (
                      <td style={{ textAlign: "center" }}>{it.gstPct || 0}</td>
                    )}
                    {taxTypes.CGST && (
                      <td style={{ textAlign: "center" }}>
                        {displayNum(cgstPct)}
                      </td>
                    )}
                    {taxTypes.CGST && (
                      <td style={{ textAlign: "right" }}>
                        {fmt(cgst, data.currency)}
                      </td>
                    )}
                    {taxTypes.SGST && (
                      <td style={{ textAlign: "center" }}>
                        {displayNum(sgstPct)}
                      </td>
                    )}
                    {taxTypes.SGST && (
                      <td style={{ textAlign: "right" }}>
                        {fmt(sgst, data.currency)}
                      </td>
                    )}
                    {taxTypes.IGST && (
                      <td style={{ textAlign: "center" }}>
                        {displayNum(igstPct)}
                      </td>
                    )}
                    {taxTypes.IGST && (
                      <td style={{ textAlign: "right" }}>
                        {fmt(igst, data.currency)}
                      </td>
                    )}
                    {taxTypes.UTGST && (
                      <td style={{ textAlign: "center" }}>
                        {displayNum(utgstPct)}
                      </td>
                    )}
                    {taxTypes.UTGST && (
                      <td style={{ textAlign: "right" }}>
                        {fmt(utgst, data.currency)}
                      </td>
                    )}

                    {!taxTypes.CGST &&
                      !taxTypes.SGST &&
                      !taxTypes.IGST &&
                      !taxTypes.UTGST &&
                      data.taxTypes?.GST && (
                        <td style={{ textAlign: "right" }}>
                          {fmt(gstCombined, data.currency)}
                        </td>
                      )}

                    <td style={{ textAlign: "right" }}>
                      {fmt(lineTotal, data.currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Bottom section */}
        {!showTotals ? (
          <div className="continued-note">Continued on next page...</div>
        ) : (
          <div className="bottom-block">
            <div className="left-col">
              <div className="amount-words-label">Rupees (in words):</div>
              <div className="amount-words">
                {rupeesToWords(total)} Only
              </div>

              <div style={{ marginTop: 8 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Notes</div>
                <div className="notes">{data.notes}</div>
              </div>

              <div style={{ marginTop: 8 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>
                  Terms &amp; Conditions
                </div>
                <div className="terms">{data.terms}</div>
              </div>
            </div>

            <div className="right-col">
              <div className="totals">
                <div className="row">
                  <div>Sub Total</div>
                  <div>{fmt(subtotal, data.currency)}</div>
                </div>
                {taxTypes.CGST && (
                  <div className="row">
                    <div>CGST</div>
                    <div>{fmt(cgstTotal, data.currency)}</div>
                  </div>
                )}
                {taxTypes.SGST && (
                  <div className="row">
                    <div>SGST</div>
                    <div>{fmt(sgstTotal, data.currency)}</div>
                  </div>
                )}
                {taxTypes.IGST && (
                  <div className="row">
                    <div>IGST</div>
                    <div>{fmt(igstTotal, data.currency)}</div>
                  </div>
                )}
                {taxTypes.UTGST && (
                  <div className="row">
                    <div>UTGST</div>
                    <div>{fmt(utgstTotal, data.currency)}</div>
                  </div>
                )}
                {!taxTypes.CGST &&
                  !taxTypes.SGST &&
                  !taxTypes.IGST &&
                  !taxTypes.UTGST &&
                  data.taxTypes?.GST && (
                    <div className="row">
                      <div>GST</div>
                      <div>{fmt(gstTotal, data.currency)}</div>
                    </div>
                  )}
                {(Number(data.shipping) || 0) > 0 && (
                  <div className="row">
                    <div>Shipping</div>
                    <div>
                      {fmt(Number(data.shipping) || 0, data.currency)}
                    </div>
                  </div>
                )}
                <div className="row">
                  <div>Discount</div>
                  <div>-{fmt(discountAmt, data.currency)}</div>
                </div>
                <div className="row total">
                  <div>Total</div>
                  <div>{fmt(total, data.currency)}</div>
                </div>
                <div className="row balance-due">
                  <div>Balance Due</div>
                  <div>{fmt(total, data.currency)}</div>
                </div>
              </div>

              <div className="signature-box">
                <div className="signature-text">Authorized Signatory</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default DefaultTemplate;
