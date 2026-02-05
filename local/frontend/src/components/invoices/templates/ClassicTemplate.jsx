// src/components/invoices/templates/ClassicTemplate.jsx
import React from "react";
import { displayNum, fmt } from "../../../lib/helpers";

function ClassicTemplate({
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
    .template-classic {
      font-family: 'Georgia', 'Times New Roman', serif;
      color: #2d3748;
      background: #fff;
    }
    .template-classic .sheet-wrapper { width: 210mm; margin: 10mm auto; }
    .template-classic .paper {
      width: 100%; box-sizing: border-box; padding: 12mm; border: 2px solid #2d3748; background: #fff;
      position: relative; min-height: calc(297mm - 50mm);
    }
    .template-classic * { box-sizing: border-box; margin: 0; padding: 0; }
    .template-classic .header { 
      border-bottom: 2px solid #2d3748; 
      padding-bottom: 1rem; 
      margin-bottom: 1.5rem; 
      display: flex; 
      justify-content: space-between; 
      align-items: flex-start; 
    }
    .template-classic .company-name { 
      font-size: 24px; 
      font-weight: 700; 
      color: #2d3748; 
      text-transform: uppercase;
      letter-spacing: 1px;
      margin-bottom: 0.5rem; 
    }
    .template-classic .invoice-title { 
      font-size: 28px; 
      font-weight: 700; 
      color: #2d3748; 
      text-align: center;
      text-transform: uppercase;
    }
    .template-classic .address-box { 
      border: 2px solid #e2e8f0; 
      padding: 1rem; 
      background: white;
      margin-bottom: 1rem;
    }
    .template-classic table { 
      border: 2px solid #2d3748;
      margin: 1rem 0; 
    }
    .template-classic thead th { 
      background: #2d3748; 
      color: white; 
      font-weight: 600; 
      padding: 14px 8px; 
      text-transform: uppercase;
      letter-spacing: 0.5px;
      text-align: left; 
    }
    .template-classic tbody td { 
      padding: 12px 8px; 
      border-bottom: 1px solid #e2e8f0; 
      font-size: 13px; 
    }
    .template-classic tbody tr:nth-child(even) {
      background: #f8f9fa;
    }
    .template-classic .bottom-section { 
      display: flex; 
      gap: 20px; 
      width: 100%; 
      margin-top: 1rem; 
      align-items: flex-start; 
    }
    .template-classic .left-col { width: 60%; }
    .template-classic .right-col { width: 40%; }
    .template-classic .totals { 
      width: 100%; 
      max-width: 320px; 
      background: #f8f9fa; 
      border: 2px solid #2d3748; 
      padding: 1.5rem; 
      margin-left: auto;
    }
    .template-classic .totals .row { 
      display: flex; 
      justify-content: space-between; 
      padding: 8px 0; 
    }
    .template-classic .totals .row.total { 
      font-weight: 800; 
      font-size: 18px; 
      border-top: 3px double #2d3748; 
      padding-top: 12px; 
      margin-top: 8px; 
    }
    .template-classic .amount-words { 
      font-style: italic; 
      font-weight: 600; 
      font-size: 14px; 
      color: #2d3748; 
      margin-bottom: 1rem; 
      line-height: 1.4; 
      background: #f8f9fa; 
      padding: 1rem; 
      border: 1px solid #e2e8f0;
    }
    .template-classic .signature-box {
      width: 100%; 
      max-width: 320px; 
      border-top: 3px double #2d3748; 
      padding: 1rem 0; 
      margin-top: 1rem; 
      text-align: center;
    }
    .template-classic .signature-text {
      font-size: 14px; 
      font-weight: 600; 
      color: #2d3748; 
      text-transform: uppercase;
    }
    .template-classic .page-footer { 
      box-sizing: border-box; 
      text-align: center; 
      font-size: 12px; 
      color: #718096; 
      padding: 12px 10mm; 
      width: 210mm; 
      margin: 8mm auto 0 auto; 
      font-style: italic;
    }

    @media print {
      @page { size: A4; margin: 0; }
      html, body { height: 100%; margin: 0; -webkit-print-color-adjust: exact; }
      .template-classic .sheet-wrapper { margin: 0; }
      .template-classic .paper { 
        min-height: calc(297mm - 40mm); 
        padding: 12mm; 
        border: 2px solid #2d3748; 
      }
      .template-classic .page-footer { 
        position: fixed; 
        left: 0; 
        right: 0; 
        bottom: 10mm; 
        width: 210mm; 
        margin: 0 auto; 
      }
    }

    .template-classic .page { padding: 0; width: 794px; }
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
    <div className={previewOpen ? "max-w-4xl mx-auto bg-white rounded-2xl p-6 md:p-8 mt-6 border shadow-sm template-classic page" : "bg-white p-0 border template-classic page"} style={previewOpen ? {} : { width: "794px" }}>
      <style>{style}</style>

      <div className="sheet-wrapper">
        <div className="paper">
          <div className="header">
            <div className="flex items-start gap-4 flex-1">
              {logo && (
                <div className="logo-box w-16 h-16 rounded border border-gray-300 overflow-hidden flex items-center justify-center bg-white flex-shrink-0">
                  <img src={logo} alt="logo" className="w-full h-full object-contain" />
                </div>
              )}
              <div style={{ flex: 1 }}>
                <div className="company-name">{profile?.fullName || profile?.company || "Your Company"}</div>
                <div className="text-sm text-gray-600 mt-1">{profile?.address || "Address line 1\nAddress line 2"}</div>
                {profile?.email && <div className="text-sm text-gray-600 mt-1">{profile.email}</div>}
                {profile?.phone && <div className="text-sm text-gray-600 mt-1">{profile.phone}</div>}
                {profile?.gstin && <div className="text-sm text-gray-600 mt-1">GSTIN: {profile.gstin}</div>}
              </div>
            </div>
            <div className="invoice-title">TAX INVOICE</div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-4">
            <div className="address-box">
              <div className="font-semibold text-gray-800 mb-2 border-b pb-1">INVOICE DETAILS</div>
              <div className="text-sm"><strong>Invoice #:</strong> {data.number}</div>
              <div className="text-sm mt-1"><strong>Date:</strong> {data.date}</div>
              <div className="text-sm mt-1"><strong>Due Date:</strong> {data.due}</div>
            </div>
            
            <div className="address-box">
              <div className="font-semibold text-gray-800 mb-2 border-b pb-1">PLACE OF SUPPLY</div>
              <div className="text-sm">{displayPlaceOfSupply()}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="address-box">
              <div className="font-semibold text-gray-800 mb-2 border-b pb-1">BILL TO</div>
              <div className="font-semibold">{data.to.name || "—"}</div>
              {data.toCompany && <div className="text-sm text-gray-600">{data.toCompany}</div>}
              {data.to.address && <div className="text-sm text-gray-600 mt-1">{data.to.address}</div>}
              <div className="text-sm text-gray-600 mt-1">
                {data.to.phone && `Phone: ${data.to.phone}`}
                {data.to.phone && data.to.email ? " • " : ""}
                {data.to.email && `Email: ${data.to.email}`}
              </div>
              {data.to.gstin && <div className="text-sm text-gray-600 mt-1">GSTIN: {data.to.gstin}</div>}
            </div>

            <div className="address-box">
              <div className="font-semibold text-gray-800 mb-2 border-b pb-1">SHIP TO</div>
              {(() => {
                const s = effectiveShipTo();
                return (
                  <>
                    <div className="font-semibold">{s.name || "—"}</div>
                    {s.address && <div className="text-sm text-gray-600 mt-1">{s.address}</div>}
                    <div className="text-sm text-gray-600 mt-1">
                      {s.phone && `Phone: ${s.phone}`}
                      {s.phone && s.email ? " • " : ""}
                      {s.email && `Email: ${s.email}`}
                    </div>
                    {s.gstin && <div className="text-sm text-gray-600 mt-1">GSTIN: {s.gstin}</div>}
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
                  <th>HSN /SAC</th>
                  <th style={{textAlign:"right"}}>Qty</th>
                  <th style={{textAlign:"right"}}>Rate</th>
                  {data.taxTypes?.GST && <th style={{textAlign:"center"}}>GST %</th>}
                  {taxTypes.CGST && <th style={{textAlign:"center"}}>CGST %</th>}
                  {taxTypes.CGST && <th style={{textAlign:"right"}}>Amt</th>}
                  {taxTypes.SGST && <th style={{textAlign:"center"}}>SGST %</th>}
                  {taxTypes.SGST && <th style={{textAlign:"right"}}>Amt</th>}
                  {(!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST) && <th style={{textAlign:"right"}}>GST ₹</th>}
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
                        {it.desc && <div className="text-sm text-gray-600 mt-1">{it.desc}</div>}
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
                <div className="font-semibold text-gray-800 mb-2 border-b pb-1">NOTES</div>
                <div className="text-sm text-gray-700 whitespace-pre-wrap">{data.notes}</div>
              </div>
              <div className="terms-section mt-4">
                <div className="font-semibold text-gray-800 mb-2 border-b pb-1">TERMS & CONDITIONS</div>
                <div className="text-sm text-gray-700">{data.terms}</div>
              </div>
            </div>

            <div className="right-col">
              <div className="totals">
                <div className="row"><div className="text-sm">Sub Total</div><div>{fmt(subtotal, data.currency)}</div></div>
                {taxTypes.CGST && <div className="row"><div className="text-sm">CGST</div><div>{fmt(cgstTotal, data.currency)}</div></div>}
                {taxTypes.SGST && <div className="row"><div className="text-sm">SGST</div><div>{fmt(sgstTotal, data.currency)}</div></div>}
                {(!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST) && (<div className="row"><div className="text-sm">GST</div><div>{fmt(gstTotal, data.currency)}</div></div>)}
                {(Number(data.shipping) || 0) > 0 && <div className="row"><div className="text-sm">Shipping</div><div>{fmt(Number(data.shipping) || 0, data.currency)}</div></div>}
                <div className="row"><div className="text-sm">Discount</div><div>-{fmt(discountAmt, data.currency)}</div></div>
                <div className="row total"><div>Total</div><div>{fmt(total, data.currency)}</div></div>
                {paymentInfo?.paid_amount > 0 && (
                  <div className="mt-3 text-right font-bold">
                    Payment Made <div className="text-xl">(-) {fmt(paymentInfo.paid_amount, data.currency)}</div>
                  </div>
                )}
                {paymentInfo?.outstanding_amount > 0 ? (
                  <div className="mt-3 text-right font-bold">
                    Balance Due <div className="text-xl">{fmt(paymentInfo.outstanding_amount, data.currency)}</div>
                  </div>
                ) : paymentInfo?.paid_amount > 0 ? (
                  <div className="mt-3 text-right font-bold">
                    Balance Due <div className="text-xl">{fmt(0, data.currency)}</div>
                  </div>
                ) : (
                  <div className="mt-3 text-right font-bold">
                    Balance Due <div className="text-xl">{fmt(total, data.currency)}</div>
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
        <img src="/footerlogo.png" alt="" style={{ height: 35, width: "auto", display: "inline-block", marginLeft: 8, verticalAlign: "middle" }} />
      </div>
    </div>
  );
}

export default ClassicTemplate;