// src/lib/helpers.js
export const uid = () => Math.random().toString(36).slice(2, 9);
export const todayISO = () => new Date().toISOString().slice(0,10);
export const inDaysISO = (d) => new Date(Date.now()+d*86400000).toISOString().slice(0,10);

export const CURRENCIES = { INR:"₹", USD:"$", EUR:"€", GBP:"£", JPY:"¥", AUD:"A$", CAD:"C$" };
export const fmt = (n, cur="INR") => {
  try { return new Intl.NumberFormat(undefined,{style:"currency",currency:cur}).format(n||0); }
  catch { return (CURRENCIES[cur]||"") + Number(n||0).toFixed(2); }
};

export const displayNum = (n) => (n===0 || n==null ? "" : String(n));
export const parseNum = (v) => {
  if (v==="" || v==null) return 0;
  const n = Number(v); return Number.isFinite(n) ? n : 0;
};
