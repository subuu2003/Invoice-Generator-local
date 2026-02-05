import React from "react";
import { displayNum, fmt } from "../../../lib/helpers";

// Clean, professional black & white invoice template
// Usage: same props as BoldTemplate
export default function CleanBWTemplate({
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
  const cgstTotal = perLineTax.reduce((s, t) => s + (t.cgst || 0), 0);
  const sgstTotal = perLineTax.reduce((s, t) => s + (t.sgst || 0), 0);
  const igstTotal = perLineTax.reduce((s, t) => s + (t.igst || 0), 0);
  const utgstTotal = perLineTax.reduce((s, t) => s + (t.utgst || 0), 0);
  const gstTotal = perLineTax.reduce((s, t) => s + (t.gstTotal || 0), 0);

  const discountAmt = data.discountMode === "AMOUNT"
    ? (Number(data.discountAmountManual) || 0)
    : subtotal * ((Number(data.discountPct) || 0) / 100);
  const shippingN = Number(data.shipping) || 0;
  const total = Math.max(0, (subtotal - discountAmt) + (taxTypes.CGST || taxTypes.SGST || taxTypes.IGST || taxTypes.UTGST ? (cgstTotal + sgstTotal + igstTotal + utgstTotal) : gstTotal) + shippingN);

  const style = `
    .clean-bw { font-family: Inter, Roboto, Helvetica, Arial, sans-serif; color: #111; background: #fff; }
    .clean-bw .sheet { width: 210mm; margin: 10mm auto; }
    .clean-bw .paper { width: 100%; box-sizing: border-box; padding: 28px; background: #fff; border: 1px solid #e6e6e6; }

    .clean-bw .top { display:flex; justify-content:space-between; align-items:center; gap:16px; }
    .clean-bw .brand { display:flex; align-items:center; gap:12px; }
    .clean-bw .logo { width:72px; height:72px; display:inline-flex; align-items:center; justify-content:center; border-radius:8px; border:1px solid #ddd; overflow:hidden; }
    .clean-bw .company { font-weight:700; font-size:18px; }
    .clean-bw .company-sub { font-size:12px; color:#333; margin-top:6px; }

    .clean-bw .invoice-title { font-weight:800; font-size:20px; letter-spacing:0.6px; }

    .clean-bw .grid-2 { display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-top:18px; }
    .clean-bw .box { border:1px solid #efefef; padding:14px; border-radius:8px; background:#fff; }
    .clean-bw .label { font-size:12px; font-weight:700; color:#222; margin-bottom:6px; }
    .clean-bw .muted { font-size:13px; color:#444; }

    table.clean-table { width:100%; border-collapse:collapse; margin-top:16px; font-size:13px; }
    table.clean-table thead th { text-align:left; padding:12px 8px; border-bottom:2px solid #eaeaea; font-weight:700; font-size:12px; color:#111; }
    table.clean-table tbody td { padding:12px 8px; border-bottom:1px solid #f3f3f3; vertical-align:top; }
    table.clean-table tbody tr:last-child td { border-bottom:none; }

    .right { text-align:right; }
    .center { text-align:center; }

    .bottom { display:flex; gap:18px; margin-top:18px; }
    .left-col { flex:1; }
    .right-col { width:320px; }

    .totals { border:1px solid #efefef; border-radius:8px; padding:14px; }
    .totals .row { display:flex; justify-content:space-between; padding:6px 0; font-size:14px; }
    .totals .row.total { font-weight:800; border-top:1px dashed #e6e6e6; padding-top:12px; margin-top:8px; }

    .amount-words { font-size:13px; color:#222; padding:12px; border-left:3px solid #111; background:#fafafa; border-radius:6px; }

    .notes, .terms { margin-top:12px; font-size:13px; color:#333; }

    .signature { margin-top:18px; text-align:center; }
    .signature .line { height:1px; background:#e6e6e6; margin:28px 0 8px 0; }

    @media print { @page { size:A4; margin:10mm } .clean-bw .sheet { margin:0 } }
  `;

  const displayPlaceOfSupply = () => data.placeOfSupply || data.to?.placeOfSupply || data.to?.state || profile?.location || "—";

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
    <div className={previewOpen ? "max-w-3xl mx-auto bg-white rounded p-6 shadow-sm clean-bw" : "clean-bw"} style={previewOpen ? {} : { width: 794 }}>
      <style>{style}</style>

      <div className="sheet">
        <div className="paper">
          <div className="top">
            <div className="brand">
              {logo && (
                <div className="logo">
                  <img src={logo} alt="logo" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                </div>
              )}

              <div style={{ flex: 1 }}>
                <div className="company">{profile?.fullName || profile?.company || "Your Company"}</div>
                <div className="company-sub">{profile?.address ? profile.address.split('\n').map((l,i)=>(<div key={i}>{l}</div>)) : "Address line 1"}</div>
                <div style={{ marginTop:6, fontSize:12, color:'#555' }}>{profile?.email || ''}{profile?.email && profile?.phone ? ' • ' : ''}{profile?.phone || ''}</div>
              </div>
            </div>

            <div className="invoice-title">
              <div>TAX INVOICE</div>
              <div style={{ fontSize:12, color:'#444', marginTop:6 }}><strong>Invoice #</strong> {data.number}</div>
              <div style={{ fontSize:12, color:'#444' }}><strong>Date</strong> {data.date}</div>
            </div>
          </div>

          <div className="grid-2">
            <div className="box">
              <div className="label">Bill To</div>
              <div className="muted" style={{fontWeight:700}}>{data.to.name || '—'}</div>
              {data.toCompany && <div className="muted">{data.toCompany}</div>}
              {data.to.address && <div className="muted" style={{marginTop:8}}>{data.to.address}</div>}
              <div style={{marginTop:8}} className="muted">{data.to.phone && `📞 ${data.to.phone}`}{data.to.phone && data.to.email ? ' • ' : ''}{data.to.email && `✉️ ${data.to.email}`}</div>
              {data.to.gstin && <div style={{marginTop:6}} className="muted">GSTIN: {data.to.gstin}</div>}
            </div>

            <div className="box">
              <div className="label">Ship To / Place of Supply</div>
              <div className="muted" style={{fontWeight:700}}>{displayPlaceOfSupply()}</div>
              {(() => { const s = effectiveShipTo(); return (
                <div style={{marginTop:8}}>
                  <div className="muted" style={{fontWeight:700}}>{s.name || '—'}</div>
                  {s.address && <div className="muted">{s.address}</div>}
                  <div style={{marginTop:8}} className="muted">{s.phone && `📞 ${s.phone}`}{s.phone && s.email ? ' • ' : ''}{s.email && `✉️ ${s.email}`}</div>
                  {s.gstin && <div style={{marginTop:6}} className="muted">GSTIN: {s.gstin}</div>}
                </div>
              ) })()}
            </div>
          </div>

          <table className="clean-table" aria-label="Items">
            <thead>
              <tr>
                <th style={{width:30}}>#</th>
                <th>Item & Description</th>
                <th style={{width:90}} className="center">HSN/SAC</th>
                <th style={{width:80}} className="right">Qty</th>
                <th style={{width:110}} className="right">Rate</th>
                {data.taxTypes?.GST && <th style={{width:70}} className="center">GST %</th>}
                {(taxTypes.CGST || taxTypes.SGST) && <th style={{width:70}} className="center">CGST</th>}
                {(taxTypes.CGST || taxTypes.SGST) && <th style={{width:80}} className="right">CGST ₹</th>}
                {taxTypes.SGST && <th style={{width:70}} className="center">SGST</th>}
                {taxTypes.SGST && <th style={{width:80}} className="right">SGST ₹</th>}
                {(!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST) && <th style={{width:100}} className="right">GST ₹</th>}
                <th style={{width:120}} className="right">Amount</th>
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
                    <td className="center" style={{fontWeight:700}}>{idx+1}</td>
                    <td>
                      <div style={{fontWeight:700}}>{it.name}</div>
                      {it.desc && <div style={{marginTop:6, color:'#555'}}>{it.desc}</div>}
                    </td>
                    <td className="center" style={{fontWeight:700}}>{it.hsn || '—'}</td>
                    <td className="right" style={{fontWeight:700}}>{displayNum(it.qty)}</td>
                    <td className="right" style={{fontWeight:700}}>{fmt(it.price, data.currency)}</td>
                    {data.taxTypes?.GST && <td className="center" style={{fontWeight:700}}>{it.gstPct || 0}</td>}
                    {taxTypes.CGST && <td className="center" style={{fontWeight:700}}>{displayNum(cgstPct)}</td>}
                    {taxTypes.CGST && <td className="right" style={{fontWeight:700}}>{fmt(cgst, data.currency)}</td>}
                    {taxTypes.SGST && <td className="center" style={{fontWeight:700}}>{displayNum(sgstPct)}</td>}
                    {taxTypes.SGST && <td className="right" style={{fontWeight:700}}>{fmt(sgst, data.currency)}</td>}
                    {(!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST) && (<td className="right" style={{fontWeight:700}}>{fmt(gstCombined, data.currency)}</td>)}
                    <td className="right" style={{fontWeight:800}}>{fmt(lineTotal, data.currency)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="bottom">
            <div className="left-col">
              <div className="amount-words">Amount (in words): {rupeesInWords(total)} Only</div>

              <div className="notes">
                <div style={{fontWeight:700, marginBottom:6}}>Notes</div>
                <div style={{background:'#fff', padding:10, border:'1px solid #f3f3f3', borderRadius:6}}>{data.notes || '—'}</div>
              </div>

              <div className="terms">
                <div style={{fontWeight:700, marginBottom:6}}>Terms & Conditions</div>
                <div style={{background:'#fff', padding:10, border:'1px solid #f3f3f3', borderRadius:6}}>{data.terms || '—'}</div>
              </div>
            </div>

            <div className="right-col">
              <div className="totals">
                <div className="row"><div>Sub Total</div><div>{fmt(subtotal, data.currency)}</div></div>
                {taxTypes.CGST && <div className="row"><div>CGST</div><div>{fmt(cgstTotal, data.currency)}</div></div>}
                {taxTypes.SGST && <div className="row"><div>SGST</div><div>{fmt(sgstTotal, data.currency)}</div></div>}
                {(!taxTypes.CGST && !taxTypes.SGST && !taxTypes.IGST && !taxTypes.UTGST && data.taxTypes?.GST) && <div className="row"><div>GST</div><div>{fmt(gstTotal, data.currency)}</div></div>}
                {shippingN > 0 && <div className="row"><div>Shipping</div><div>{fmt(shippingN, data.currency)}</div></div>}
                <div className="row"><div>Discount</div><div>-{fmt(discountAmt, data.currency)}</div></div>
                <div className="row total"><div>Total</div><div>{fmt(total, data.currency)}</div></div>

                {paymentInfo?.paid_amount > 0 && (
                  <div style={{marginTop:12, textAlign:'right'}}>
                    <div style={{fontSize:12, color:'#444'}}>Payment Made</div>
                    <div style={{fontWeight:800, fontSize:20}}>(-) {fmt(paymentInfo.paid_amount, data.currency)}</div>
                  </div>
                )}
                {paymentInfo?.outstanding_amount > 0 ? (
                  <div style={{marginTop:12, textAlign:'right'}}>
                    <div style={{fontSize:12, color:'#444'}}>Balance Due</div>
                    <div style={{fontWeight:800, fontSize:20}}>{fmt(paymentInfo.outstanding_amount, data.currency)}</div>
                  </div>
                ) : paymentInfo?.paid_amount > 0 ? (
                  <div style={{marginTop:12, textAlign:'right'}}>
                    <div style={{fontSize:12, color:'#444'}}>Balance Due</div>
                    <div style={{fontWeight:800, fontSize:20}}>{fmt(0, data.currency)}</div>
                  </div>
                ) : (
                  <div style={{marginTop:12, textAlign:'right'}}>
                    <div style={{fontSize:12, color:'#444'}}>Balance Due</div>
                    <div style={{fontWeight:800, fontSize:20}}>{fmt(total, data.currency)}</div>
                  </div>
                )}
              </div>

              <div className="signature">
                <div className="line" />
                <div style={{fontWeight:700}}>Authorized Signatory</div>
              </div>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
