// src/components/invoices/templates/MinimalTemplate.jsx
import React from "react";
import { displayNum, fmt } from "../../../lib/helpers";

function MinimalTemplate({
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
  const taxTypes = data.taxTypes || {};
  const cgstTotal = perLineTax.reduce((s, t) => s + t.cgst, 0);
  const sgstTotal = perLineTax.reduce((s, t) => s + t.sgst, 0);
  const igstTotal = perLineTax.reduce((s, t) => s + t.igst, 0);
  const utgstTotal = perLineTax.reduce((s, t) => s + t.utgst, 0);
  const gstTotal = perLineTax.reduce((s, t) => s + t.gstTotal, 0);

  const discountAmt = data.discountMode === "AMOUNT" ? (Number(data.discountAmountManual) || 0) : subtotal * ((Number(data.discountPct) || 0) / 100);
  const shippingN = Number(data.shipping) || 0;
  const total = Math.max(0, (subtotal - discountAmt) + (taxTypes.CGST || taxTypes.SGST || taxTypes.IGST || taxTypes.UTGST ? (cgstTotal + sgstTotal + igstTotal + utgstTotal) : gstTotal) + shippingN);

  const style = `
    .template-minimal {
      font-family: 'SF Pro Display', 'Helvetica Neue', sans-serif;
      color: #374151;
      background: #fff;
    }
    .template-minimal .sheet-wrapper { width: 210mm; margin: 10mm auto; }
    .template-minimal .paper {
      width: 100%; box-sizing: border-box; padding: 10mm; background: #fff;
      position: relative; min-height: calc(297mm - 50mm);
    }
    .template-minimal * { box-sizing: border-box; margin: 0; padding: 0; }
    .template-minimal .header { 
      margin-bottom: 2rem; 
      display: flex; 
      justify-content: space-between; 
      align-items: flex-start; 
    }
    .template-minimal .company-name { 
      font-size: 22px; 
      font-weight: 600; 
      color: #111827; 
      margin-bottom: 0.25rem; 
    }
    .template-minimal .invoice-title { 
      font-size: 24px; 
      font-weight: 700; 
      color: #111827; 
      text-align: right; 
    }
    .template-minimal .address-box { 
      border: none;
      border-bottom: 1px solid #e5e7eb; 
      padding: 1rem 0; 
      background: transparent;
      margin-bottom: 1rem;
    }
    .template-minimal table { 
      border: none;
      margin: 1rem 0; 
    }
    .template-minimal thead th { 
      background: transparent; 
      color: #374151; 
      font-weight: 600; 
      padding: 12px 8px; 
      border-bottom: 2px solid #e5e7eb;
      text-align: left; 
    }
    .template-minimal tbody td { 
      padding: 12px 8px; 
      border-bottom: 1px solid #f3f4f6; 
      font-size: 13px; 
    }
    .template-minimal .bottom-section { 
      display: flex; 
      gap: 20px; 
      width: 100%; 
      margin-top: 1rem; 
      align-items: flex-start; 
    }
    .template-minimal .left-col { width: 60%; }
    .template-minimal .right-col { width: 40%; }
    .template-minimal .totals { 
      width: 100%; 
      max-width: 320px; 
      background: transparent; 
      border: none; 
      border-top: 2px solid #e5e7eb; 
      padding: 1.5rem 0; 
      margin-left: auto;
    }
    .template-minimal .totals .row { 
      display: flex; 
      justify-content: space-between; 
      padding: 6px 0; 
    }
    .template-minimal .totals .row.total { 
      font-weight: 800; 
      font-size: 18px; 
      padding-top: 12px; 
      margin-top: 8px; 
    }
    .template-minimal .amount-words { 
      font-weight: 500; 
      font-size: 14px; 
      color: #374151; 
      margin-bottom: 1rem; 
      line-height: 1.4; 
      padding: 0; 
    }
    .template-minimal .signature-box {
      width: 100%; 
      max-width: 320px; 
      border-top: 1px solid #e5e7eb; 
      padding: 1rem 0; 
      margin-top: 1rem; 
      text-align: right;
    }
    .template-minimal .signature-text {
      font-size: 13px; 
      font-weight: 500; 
      color: #6b7280;
    }
    .template-minimal .page-footer { 
      box-sizing: border-box; 
      text-align: center; 
      font-size: 11px; 
      color: #9ca3af; 
      padding: 8px 10mm; 
      width: 210mm; 
      margin: 8mm auto 0 auto; 
    }

    @media print {
      @page { size: A4; margin: 0; }
      html, body { height: 100%; margin: 0; -webkit-print-color-adjust: exact; }
      .template-minimal .sheet-wrapper { margin: 0; }
      .template-minimal .paper { 
        min-height: calc(297mm - 40mm); 
        padding: 10mm; 
      }
      .template-minimal .page-footer { 
        position: fixed; 
        left: 0; 
        right: 0; 
        bottom: 10mm; 
        width: 210mm; 
        margin: 0 auto; 
      }
    }

    .template-minimal .page { padding: 0; width: 794px; }
  `;

  const displayPlaceOfSupply = () => {
    return data.placeOfSupply || data.to?.placeOfSupply || data.to?.state || profile?.location || "—";
  };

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
    <div className={previewOpen ? "max-w-4xl mx-auto bg-white rounded-2xl p-6 md:p-8 mt-6 border shadow-sm template-minimal page" : "bg-white p-0 border template-minimal page"} style={previewOpen ? {} : { width: "794px" }}>
      <style>{style}</style>

      <div className="sheet-wrapper">
        <div className="paper">
          <div className="header">
            <div className="flex items-start gap-4 flex-1">
              {logo && (
                <div className="logo-box w-12 h-12 rounded-lg overflow-hidden flex items-center justify-center bg-white flex-shrink-0">
                  <img src={logo} alt="logo" className="w-full h-full object-contain" />
                </div>
              )}
              <div style={{ flex: 1 }}>
                <div className="company-name">{profile?.fullName || profile?.company || "Your Company"}</div>
                <div className="text-sm text-gray-500 mt-1">{profile?.address || "Address line 1\nAddress line 2"}</div>
                {profile?.email && <div className="text-sm text-gray-500 mt-1">{profile.email}</div>}
                {profile?.phone && <div className="text-sm text-gray-500 mt-1">{profile.phone}</div>}
                {profile?.gstin && <div className="text-sm text-gray-500 mt-1">GSTIN: {profile.gstin}</div>}
              </div>
            </div>
            <div className="invoice-title">INVOICE</div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="address-box">
              <div className="font-medium text-gray-800 mb-2">Details</div>
              <div className="text-sm">Invoice #: {data.number}</div>
              <div className="text-sm mt-1">Date: {data.date}</div>
              <div className="text-sm mt-1">Due: {data.due}</div>
            </div>
            
            <div className="address-box">
              <div className="font-medium text-gray-800 mb-2">Place of Supply</div>
              <div className="text-sm">{displayPlaceOfSupply()}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="address-box">
              <div className="font-medium text-gray-800 mb-2">Bill To</div>
              <div className="font-semibold">{data.to.name || "—"}</div>
              {data.toCompany && <div className="text-sm text-gray-500">{data.toCompany}</div>}
              {data.to.address && <div className="text-sm text-gray-500 mt-1">{data.to.address}</div>}
              <div className="text-sm text-gray-500 mt-1">
                {data.to.phone && `${data.to.phone}`}
                {data.to.phone && data.to.email ? " • " : ""}
                {data.to.email && `${data.to.email}`}
              </div>
            </div>

            <div className="address-box">
              <div className="font-medium text-gray-800 mb-2">Ship To</div>
              {(() => {
                const s = effectiveShipTo();
                return (
                  <>
                    <div className="font-semibold">{s.name || "—"}</div>
                    {s.address && <div className="text-sm text-gray-500 mt-1">{s.address}</div>}
                    <div className="text-sm text-gray-500 mt-1">
                      {s.phone && `${s.phone}`}
                      {s.phone && s.email ? " • " : ""}
                      {s.email && `${s.email}`}
                    </div>
                  </>
                );
              })()}
            </div>
          </div>

          <div className="items">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Item & Description</th>
                  <th>HSN</th>
                  <th style={{textAlign:"right"}}>Qty</th>
                  <th style={{textAlign:"right"}}>Rate</th>
                  {data.taxTypes?.GST && <th style={{textAlign:"center"}}>GST%</th>}
                  {taxTypes.CGST && <th style={{textAlign:"center"}}>CGST%</th>}
                  {taxTypes.CGST && <th style={{textAlign:"right"}}>Amt</th>}
                  {taxTypes.SGST && <th style={{textAlign:"center"}}>SGST%</th>}
                  {taxTypes.SGST && <th style={{textAlign:"right"}}>Amt</th>}
                  {(!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST) && <th style={{textAlign:"right"}}>GST</th>}
                  <th style={{textAlign:"right"}}>Amount</th>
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
                  const gstCombined = (!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST) ? base * (gstPct / 100) : 0;
                  const gstLine = (cgst + sgst + igst + utgst) + gstCombined;
                  const lineTotal = base + gstLine;

                  return (
                    <tr key={it.id}>
                      <td style={{textAlign:"center"}}>{idx+1}</td>
                      <td>
                        <div style={{fontWeight:600}}>{it.name}</div>
                        {it.desc && <div className="text-sm text-gray-500 mt-1">{it.desc}</div>}
                      </td>
                      <td style={{textAlign:"center"}}>{it.hsn || "—"}</td>
                      <td style={{textAlign:"right"}}>{displayNum(it.qty)}</td>
                      <td style={{textAlign:"right"}}>{fmt(it.price, data.currency)}</td>
                      {data.taxTypes?.GST && <td style={{textAlign:"center"}}>{it.gstPct || 0}</td>}
                      {taxTypes.CGST && <td style={{textAlign:"center"}}>{displayNum(cgstPct)}</td>}
                      {taxTypes.CGST && <td style={{textAlign:"right"}}>{fmt(cgst, data.currency)}</td>}
                      {taxTypes.SGST && <td style={{textAlign:"center"}}>{displayNum(sgstPct)}</td>}
                      {taxTypes.SGST && <td style={{textAlign:"right"}}>{fmt(sgst, data.currency)}</td>}
                      {(!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST) && (<td style={{textAlign:"right"}}>{fmt(gstCombined, data.currency)}</td>)}
                      <td style={{textAlign:"right", fontWeight:600}}>{fmt(lineTotal, data.currency)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="bottom-section">
            <div className="left-col">
              <div className="amount-words">
                {rupeesInWords(total)} Only
              </div>
              <div className="notes-section mt-4">
                <div className="font-medium text-gray-800 mb-2">Notes</div>
                <div className="text-sm text-gray-600 whitespace-pre-wrap">{data.notes}</div>
              </div>
            </div>

            <div className="right-col">
              <div className="totals">
                <div className="row"><div className="text-sm">Subtotal</div><div>{fmt(subtotal, data.currency)}</div></div>
                {taxTypes.CGST && <div className="row"><div className="text-sm">CGST</div><div>{fmt(cgstTotal, data.currency)}</div></div>}
                {taxTypes.SGST && <div className="row"><div className="text-sm">SGST</div><div>{fmt(sgstTotal, data.currency)}</div></div>}
                {(!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST) && (<div className="row"><div className="text-sm">GST</div><div>{fmt(gstTotal, data.currency)}</div></div>)}
                {(Number(data.shipping) || 0) > 0 && <div className="row"><div className="text-sm">Shipping</div><div>{fmt(Number(data.shipping) || 0, data.currency)}</div></div>}
                <div className="row"><div className="text-sm">Discount</div><div>-{fmt(discountAmt, data.currency)}</div></div>
                <div className="row total"><div>Total</div><div>{fmt(total, data.currency)}</div></div>
                {paymentInfo?.paid_amount > 0 && (
                  <div className="mt-3 text-right font-semibold">
                    Payment Made <div className="text-lg">(-) {fmt(paymentInfo.paid_amount, data.currency)}</div>
                  </div>
                )}
                {paymentInfo?.outstanding_amount > 0 ? (
                  <div className="mt-3 text-right font-semibold">
                    Balance Due <div className="text-lg">{fmt(paymentInfo.outstanding_amount, data.currency)}</div>
                  </div>
                ) : paymentInfo?.paid_amount > 0 ? (
                  <div className="mt-3 text-right font-semibold">
                    Balance Due <div className="text-lg">{fmt(0, data.currency)}</div>
                  </div>
                ) : (
                  <div className="mt-3 text-right font-semibold">
                    Balance Due <div className="text-lg">{fmt(total, data.currency)}</div>
                  </div>
                )}
              </div>

              <div className="signature-box">
                <div className="signature-text">Authorized Signatory</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="page-footer">
        <span>Create Invoice with <strong>Di Invoice</strong></span>
        <img src="/footerlogo.png" alt="" style={{ height: 30, width: "auto", display: "inline-block", marginLeft: 6, verticalAlign: "middle" }} />
      </div>
    </div>
  );
}

export default MinimalTemplate;