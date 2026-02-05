// src/lib/helpers.js
export const uid = () => Math.random().toString(36).slice(2, 9);
export const todayISO = () => new Date().toISOString().slice(0,10);
export const inDaysISO = (d) => new Date(Date.now()+d*86400000).toISOString().slice(0,10);

export const CURRENCIES = { INR:"₹", USD:"$", EUR:"€", GBP:"£", JPY:"¥", AUD:"A$", CAD:"C$" };

// Format number in Indian numbering system (e.g., 12,34,567.89)
// Groups: Last 3 digits, then every 2 digits to the left
// 1234567 → 12,34,567 (12 lakhs, 34 thousands, 567 ones)
// 12345678 → 1,23,45,678 (1 crore, 23 lakhs, 45 thousands, 678 ones)
const formatIndian = (n) => {
  const num = parseFloat(n || 0).toFixed(2);
  const [intPart, decPart] = num.split('.');
  
  // If 3 or fewer digits, no formatting needed
  if (intPart.length <= 3) {
    return intPart + '.' + decPart;
  }
  
  // Extract last 3 digits
  const lastThree = intPart.slice(-3);
  const remaining = intPart.slice(0, -3);
  
  // Format remaining with comma every 2 digits from right
  // Using regex to match positions where exactly 2-digit groups follow to the end
  const formattedRemaining = remaining.replace(/\B(?=(\d{2})+$)/g, ',');
  
  return formattedRemaining + ',' + lastThree + '.' + decPart;
};

export const fmt = (n, cur="INR") => {
  try { 
    if (cur === "INR") {
      // Use Indian format for INR
      return "₹" + formatIndian(n || 0);
    }
    return new Intl.NumberFormat(undefined,{style:"currency",currency:cur}).format(n||0); 
  }
  catch { return (CURRENCIES[cur]||"") + Number(n||0).toFixed(2); }
};

export const displayNum = (n) => (n===0 || n==null ? "" : String(n));
export const parseNum = (v) => {
  if (v==="" || v==null) return 0;
  const n = Number(v); return Number.isFinite(n) ? n : 0;
};

// Rupees in Words function
export const rupeesInWords = (num) => {
  if (!num && num !== 0) return "";
  
  // Convert to integer
  const n = Math.round(num);
  
  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen"
  ];
  
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
  ];
  
  const crore = 10000000;
  const lakh = 100000;
  const thousand = 1000;
  const hundred = 100;
  
  if (n === 0) return "Zero Rupees";
  
  let result = "";
  
  // Crore part
  if (n >= crore) {
    const crorePart = Math.floor(n / crore);
    result += convertToWords(crorePart) + " Crore ";
  }
  
  // Lakh part
  const lakhPart = Math.floor((n % crore) / lakh);
  if (lakhPart > 0) {
    result += convertToWords(lakhPart) + " Lakh ";
  }
  
  // Thousand part
  const thousandPart = Math.floor((n % lakh) / thousand);
  if (thousandPart > 0) {
    result += convertToWords(thousandPart) + " Thousand ";
  }
  
  // Hundred part
  const hundredPart = Math.floor((n % thousand) / hundred);
  if (hundredPart > 0) {
    result += convertToWords(hundredPart) + " Hundred ";
  }
  
  // Ones and tens part
  const remainder = n % hundred;
  if (remainder > 0) {
    if (result !== "") result += "and ";
    result += convertToWords(remainder) + " ";
  }
  
  return result.trim() + " Rupees";
  
  function convertToWords(num) {
    if (num < 20) return ones[num];
    const ten = Math.floor(num / 10);
    const one = num % 10;
    return tens[ten] + (one ? " " + ones[one] : "");
  }
};