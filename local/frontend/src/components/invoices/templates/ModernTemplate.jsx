// src/components/invoices/templates/ModernBWTemplate.jsx
import React from "react";
import { displayNum, fmt } from "../../../lib/helpers";

// Modern Black & White Invoice Template (final patched version)
// Prevents runtime crash when `profile` is null by normalizing to `prof`.

export default function ModernBWTemplate({
  data,
  profile = {},
  subtotal = 0,
  perLineTax = [],
  fmt = (v) => v,
  logo = null,
  previewOpen = false,
  rupeesInWords,
  paymentInfo = { paid_amount: 0, outstanding_amount: 0 }
}) {
  // Normalize profile to avoid null dereference
  const prof = profile || {};

  const taxTypes = data.taxTypes || {};
  const cgstTotal = perLineTax.reduce((s, t) => s + (t.cgst || 0), 0);
  const sgstTotal = perLineTax.reduce((s, t) => s + (t.sgst || 0), 0);
  const igstTotal = perLineTax.reduce((s, t) => s + (t.igst || 0), 0);
  const utgstTotal = perLineTax.reduce((s, t) => s + (t.utgst || 0), 0);
  const gstTotal = perLineTax.reduce((s, t) => s + (t.gstTotal || 0), 0);

  const discountAmt = data.discountMode === "AMOUNT"
    ? (Number(data.discountAmountManual) || 0)
    : subtotal * ((Number(data.discountPct) || 0) / 100);
  const shippingN = Number(data.shipping) || 0;
  const total = Math.max(
    0,
    (subtotal - discountAmt) +
      (taxTypes.CGST || taxTypes.SGST || taxTypes.IGST || taxTypes.UTGST
        ? (cgstTotal + sgstTotal + igstTotal + utgstTotal)
        : gstTotal) +
      shippingN
  );

  const style = `
    .mbw { font-family: 'Helvetica Neue', Arial, sans-serif; color:#111; background:#fff }
    .mbw .sheet { width:210mm; margin:10mm auto }
    .mbw .paper { padding:18px; border:1px solid #d9d9d9; background:#fff; border-radius:6px }

    .mbw .top { display:flex; justify-content:space-between; align-items:flex-start; gap:12px }
    .mbw .brand { display:flex; gap:12px; align-items:center }
    .mbw .logo { width:64px; height:64px; border:1px solid #e6e6e6; display:flex; align-items:center; justify-content:center; border-radius:6px; overflow:hidden; background:#fafafa }
    .mbw .company { font-weight:700; font-size:18px }
    .mbw .meta { font-size:12px; color:#444; margin-top:6px; line-height:1.25 }

    .mbw .invoice-title { text-align:right; }
    .mbw .invoice-title h1 { margin:0; font-size:32px; letter-spacing:1px; font-weight:800 }
    .mbw .invoice-meta { margin-top:8px; font-size:12px; color:#444 }

    .mbw .info-row { display:flex; gap:12px; margin-top:14px }
    .mbw .box { border:1px solid #e9e9e9; padding:10px 12px; border-radius:4px; background:#fff; flex:1 }
    .mbw .box .label { font-weight:700; font-size:12px; color:#222; margin-bottom:6px }
    .mbw .small { font-size:13px; color:#333 }

    table.mbw-table { width:100%; border-collapse:collapse; margin-top:14px; font-size:13px }
    table.mbw-table thead th { text-align:left; padding:10px 8px; border-bottom:2px solid #eaeaea; font-weight:700; font-size:12px }
    table.mbw-table tbody td { padding:10px 8px; border-bottom:1px solid #f3f3f3; vertical-align:top }
    table.mbw-table tbody tr:nth-child(odd) td { background:#fbfbfb }

    .mbw .bottom { display:flex; gap:18px; margin-top:16px }
    .mbw .left { flex:1 }
    .mbw .right { width:320px }

    .mbw .totals { border-left:4px solid #111; padding:12px; background:#fff; border-radius:4px }
    .mbw .totals .row { display:flex; justify-content:space-between; padding:6px 0; font-size:13px }
    .mbw .totals .row.total { font-weight:900; font-size:18px; margin-top:8px; border-top:1px dashed #eaeaea; padding-top:10px }

    .mbw .amount-words { margin-bottom:12px; font-style:italic; color:#333; font-size:13px }

    .mbw .notes { margin-top:10px; border:1px solid #efefef; padding:10px; border-radius:4px; font-size:13px }

    .mbw .footer { margin-top:18px; font-size:12px; color:#666; text-align:center }

    @media print { @page { size:A4; margin:10mm } }
  `;

  const displayPlaceOfSupply = () =>
    data.placeOfSupply || data.to?.placeOfSupply || data.to?.state || prof?.location || "—";

  const effectiveShipTo = () => {
    if (data.shipTo?.useSeparate) return data.shipTo || {};
    return {
      name: data.to?.name || "",
      phone: data.to?.phone || "",
      email: data.to?.email || "",
      address: data.to?.address || "",
      state: data.to?.state || "",
      gstin: data.to?.gstin || ""
    };
  };

  return (
    <div
      className={previewOpen ? "max-w-3xl mx-auto bg-white rounded p-6 shadow-sm mbw" : "mbw"}
      style={previewOpen ? {} : { width: 794 }}
    >
      <style>{style}</style>

      <div className="sheet">
        <div className="paper">
          <div className="top">
            <div className="brand">
              {logo ? (
                <div className="logo">
                  <img src={logo} alt="logo" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
                </div>
              ) : null}

              <div>
                <div className="company">{prof.fullName || prof.company || "Your Company"}</div>
                <div className="meta">
                  {(prof.address || "Street Address\nCity, ST ZIP").split("\n").map((l, i) => (
                    <div key={i}>{l}</div>
                  ))}
                </div>
                <div className="meta" style={{ marginTop: 6 }}>
                  {prof.email}
                  {prof.email && prof.phone ? " • " : ""}
                  {prof.phone}
                </div>
              </div>
            </div>

            <div className="invoice-title">
              <h1>INVOICE</h1>
              <div className="invoice-meta">
                <div>
                  <strong>Date:</strong> {data.date}
                </div>
                <div>
                  <strong>Invoice #</strong> {data.number}
                </div>
                <div>
                  <strong>Due:</strong> {data.due}
                </div>
              </div>
            </div>
          </div>

          <div className="info-row">
            <div className="box">
              <div className="label">Bill To</div>
              <div className="small" style={{ fontWeight: 700 }}>
                {data.to.name || "—"}
              </div>
              {data.toCompany && <div className="small">{data.toCompany}</div>}
              {data.to.address && (
                <div style={{ marginTop: 8 }} className="small">
                  {data.to.address}
                </div>
              )}
              <div style={{ marginTop: 6 }} className="small">
                {data.to.phone && `Phone: ${data.to.phone}`}
                {data.to.phone && data.to.email ? " • " : ""}
                {data.to.email && `Email: ${data.to.email}`}
              </div>
              {data.to.gstin && (
                <div style={{ marginTop: 6 }} className="small">
                  GSTIN: {data.to.gstin}
                </div>
              )}
            </div>

            <div className="box">
              <div className="label">Ship To / Place of Supply</div>
              <div className="small" style={{ fontWeight: 700 }}>
                {displayPlaceOfSupply()}
              </div>
              {(() => {
                const s = effectiveShipTo();
                return (
                  <div style={{ marginTop: 8 }}>
                    <div className="small" style={{ fontWeight: 700 }}>
                      {s.name || "—"}
                    </div>
                    {s.address && <div className="small">{s.address}</div>}
                    <div style={{ marginTop: 6 }} className="small">
                      {s.phone && `Phone: ${s.phone}`}
                      {s.phone && s.email ? " • " : ""}
                      {s.email && `Email: ${s.email}`}
                    </div>
                    {s.gstin && (
                      <div style={{ marginTop: 6 }} className="small">
                        GSTIN: {s.gstin}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          <table className="mbw-table" aria-label="Items">
            <thead>
              <tr>
                <th style={{ width: 30 }}>#</th>
                <th>DESCRIPTION</th>
                <th style={{ width: 90 }} className="center">
                  HSN/SAC
                </th>
                <th style={{ width: 80 }} className="right">
                  QTY
                </th>
                <th style={{ width: 110 }} className="right">
                  RATE
                </th>
                {data.taxTypes?.GST && (
                  <th style={{ width: 70 }} className="center">
                    GST %
                  </th>
                )}
                {taxTypes.CGST && (
                  <th style={{ width: 70 }} className="center">
                    CGST %
                  </th>
                )}
                {taxTypes.CGST && (
                  <th style={{ width: 80 }} className="right">
                    CGST ₹
                  </th>
                )}
                {taxTypes.SGST && (
                  <th style={{ width: 70 }} className="center">
                    SGST %
                  </th>
                )}
                {taxTypes.SGST && (
                  <th style={{ width: 80 }} className="right">
                    SGST ₹
                  </th>
                )}
                {!taxTypes.CGST &&
                  !taxTypes.SGST &&
                  !taxTypes.IGST &&
                  !taxTypes.UTGST &&
                  data.taxTypes?.GST && (
                    <th style={{ width: 100 }} className="right">
                      GST ₹
                    </th>
                  )}
                <th style={{ width: 120 }} className="right">
                  AMOUNT
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((it, idx) => {
                const base = (Number(it.qty) || 0) * (Number(it.price) || 0);
                const cgstPct = Number(it.cgstPct ?? (it.gstPct ? it.gstPct / 2 : 0));
                const sgstPct = Number(it.sgstPct ?? (it.gstPct ? it.gstPct / 2 : 0));
                const igstPct = Number(it.igstPct ?? (it.gstPct || 0));
                const utgstPct = Number(it.utgstPct ?? 0);
                const gstPct = Number(it.gstPct || 0);
                const cgst = taxTypes.CGST ? base * (cgstPct / 100) : 0;
                const sgst = taxTypes.SGST ? base * (sgstPct / 100) : 0;
                const igst = taxTypes.IGST ? base * (igstPct / 100) : 0;
                const utgst = taxTypes.UTGST ? base * (utgstPct / 100) : 0;
                const gstCombined =
                  !taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST
                    ? base * (gstPct / 100)
                    : 0;
                const gstLine = cgst + sgst + igst + utgst + gstCombined;
                const lineTotal = base + gstLine;

                return (
                  <tr key={it.id}>
                    <td className="center" style={{ fontWeight: 700 }}>
                      {idx + 1}
                    </td>
                    <td>
                      <div style={{ fontWeight: 700 }}>{it.name}</div>
                      {it.desc && <div style={{ marginTop: 6, color: "#444" }}>{it.desc}</div>}
                    </td>
                    <td className="center" style={{ fontWeight: 700 }}>
                      {it.hsn || "—"}
                    </td>
                    <td className="right" style={{ fontWeight: 700 }}>
                      {displayNum(it.qty)}
                    </td>
                    <td className="right" style={{ fontWeight: 700 }}>
                      {fmt(it.price, data.currency)}
                    </td>
                    {data.taxTypes?.GST && (
                      <td className="center" style={{ fontWeight: 700 }}>
                        {it.gstPct || 0}
                      </td>
                    )}
                    {taxTypes.CGST && (
                      <td className="center" style={{ fontWeight: 700 }}>
                        {displayNum(cgstPct)}
                      </td>
                    )}
                    {taxTypes.CGST && (
                      <td className="right" style={{ fontWeight: 700 }}>
                        {fmt(cgst, data.currency)}
                      </td>
                    )}
                    {taxTypes.SGST && (
                      <td className="center" style={{ fontWeight: 700 }}>
                        {displayNum(sgstPct)}
                      </td>
                    )}
                    {taxTypes.SGST && (
                      <td className="right" style={{ fontWeight: 700 }}>
                        {fmt(sgst, data.currency)}
                      </td>
                    )}
                    {!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST && (
                      <td className="right" style={{ fontWeight: 700 }}>
                        {fmt(gstCombined, data.currency)}
                      </td>
                    )}
                    <td className="right" style={{ fontWeight: 800 }}>
                      {fmt(lineTotal, data.currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="bottom">
            <div className="left">
              <div className="amount-words">{rupeesInWords(total)} Only</div>

              <div className="notes">
                <div style={{ fontWeight: 700, marginBottom: 6 }}>Other Comments</div>
                <div style={{ fontSize: 13, color: "#333" }}>
                  {data.notes ||
                    "1. Total payment due in 30 days\n2. Please include the invoice number on your check"}
                </div>
              </div>
            </div>

            <div className="right">
              <div className="totals">
                <div className="row">
                  <div>Subtotal</div>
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
                {shippingN > 0 && (
                  <div className="row">
                    <div>Shipping</div>
                    <div>{fmt(shippingN, data.currency)}</div>
                  </div>
                )}
                <div className="row">
                  <div>Discount</div>
                  <div>-{fmt(discountAmt, data.currency)}</div>
                </div>
                <div className="row total">
                  <div>TOTAL</div>
                  <div>{fmt(total, data.currency)}</div>
                </div>

                {paymentInfo?.paid_amount > 0 && (
                  <div style={{ marginTop: 12, textAlign: "right" }}>
                    <div style={{ fontSize: 12, color: "#444" }}>Payment Made</div>
                    <div style={{ fontWeight: 900, fontSize: 20 }}>(-) {fmt(paymentInfo.paid_amount, data.currency)}</div>
                  </div>
                )}
                {paymentInfo?.outstanding_amount > 0 ? (
                  <div style={{ marginTop: 12, textAlign: "right" }}>
                    <div style={{ fontSize: 12, color: "#444" }}>Balance Due</div>
                    <div style={{ fontWeight: 900, fontSize: 20 }}>{fmt(paymentInfo.outstanding_amount, data.currency)}</div>
                  </div>
                ) : paymentInfo?.paid_amount > 0 ? (
                  <div style={{ marginTop: 12, textAlign: "right" }}>
                    <div style={{ fontSize: 12, color: "#444" }}>Balance Due</div>
                    <div style={{ fontWeight: 900, fontSize: 20 }}>{fmt(0, data.currency)}</div>
                  </div>
                ) : (
                  <div style={{ marginTop: 12, textAlign: "right" }}>
                    <div style={{ fontSize: 12, color: "#444" }}>Balance Due</div>
                    <div style={{ fontWeight: 900, fontSize: 20 }}>{fmt(total, data.currency)}</div>
                  </div>
                )}
              </div>

              <div style={{ textAlign: "center", marginTop: 12 }}>
                <div style={{ height: 1, background: "#eaeaea", marginBottom: 8 }} />
                <div style={{ fontWeight: 700 }}>Make all checks payable to</div>
                <div style={{ marginTop: 6 }}>{prof.fullName || prof.company || "[Your Company Name]"}</div>
              </div>
            </div>
          </div>

          <div className="footer">
            If you have any questions about this invoice, please contact {prof.email || "[Name, Phone, E-mail]"} — Thank You
            For Your Business!
          </div>
        </div>
      </div>
    </div>
  );
}
