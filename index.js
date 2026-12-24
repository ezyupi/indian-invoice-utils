'use strict';
/* indian-invoice-utils: small, dependency-free helpers for Indian invoices.
   Money is handled in whole paise inside every function, so totals add up. */

const toPaise = (rupees) => {
  const n = Number(rupees);
  if (!Number.isFinite(n)) throw new TypeError('Amount must be a number');
  return Math.sign(n) * Math.round(Math.abs(n) * 100 + 1e-6);
};
const toRupees = (paise) => paise / 100;

/* GST ------------------------------------------------------------------ */

/** Split tax on an amount. inclusive=true means the amount already has GST in it. */
function gst(amount, rate, { inclusive = false, interState = false } = {}) {
  const p = toPaise(amount);
  const base = inclusive ? Math.round((p * 100) / (100 + rate)) : p;
  const tax = inclusive ? p - base : Math.round((base * rate) / 100);
  const out = { taxable: toRupees(base), tax: toRupees(tax), total: toRupees(base + tax) };
  if (interState) return { ...out, igst: toRupees(tax) };
  const cgst = Math.round(tax / 2);
  return { ...out, cgst: toRupees(cgst), sgst: toRupees(tax - cgst) };
}

/* GSTIN ---------------------------------------------------------------- */

const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Check digit for the first 14 characters of a GSTIN. */
function gstinCheckDigit(first14) {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const product = CHARS.indexOf(first14[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}

/** Format and check digit only. It cannot tell you that a GSTIN is registered. */
function isGstin(value) {
  const g = String(value).trim().toUpperCase();
  return /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g) && gstinCheckDigit(g) === g[14];
}

/* Bank ----------------------------------------------------------------- */

/** IFSC shape: four letters, a zero, six letters or digits. */
const isIfsc = (value) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(value).trim().toUpperCase());

/* Financial year --------------------------------------------------------- */

/** April to March year for a date, e.g. "2026-27". */
function financialYear(date = new Date()) {
  const start = date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** Next number in a series such as INV/2026-27/0042. Restarts each April. */
function nextInvoiceNumber(last, { prefix = 'INV', digits = 4, date = new Date() } = {}) {
  const fy = financialYear(date);
  const head = `${prefix}/${fy}/`;
  const n = last && last.startsWith(head) ? parseInt(last.slice(head.length), 10) + 1 : 1;
  const out = head + String(n).padStart(digits, '0');
  if (out.length > 16) throw new RangeError(`"${out}" is longer than the 16 characters GST allows`);
  return out;
}

/* Amount in words -------------------------------------------------------- */

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const under100 = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim());

function words(n) {
  if (n === 0) return 'Zero';
  const parts = [];
  const take = (size, name) => {
    const q = Math.floor(n / size);
    if (q) parts.push(`${q >= 100 ? words(q) : under100(q)} ${name}`);
    n %= size;
  };
  take(10000000, 'Crore');
  take(100000, 'Lakh');
  take(1000, 'Thousand');
  take(100, 'Hundred');
  if (n) parts.push(under100(n));
  return parts.join(' ');
}

/** "Rupees One Lakh Twenty Five Thousand and Fifty Paise Only" */
function amountInWords(amount) {
  const p = toPaise(amount);
  if (p < 0) throw new RangeError('Amount must not be negative');
  const rupees = Math.floor(p / 100);
  const paise = p % 100;
  if (!rupees && paise) return `${under100(paise)} Paise Only`;
  return `Rupees ${words(rupees)}${paise ? ` and ${under100(paise)} Paise` : ''} Only`;
}

/* Display ---------------------------------------------------------------- */

const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
const formatRupees = (amount) => formatter.format(amount);

module.exports = {
  gst, isGstin, gstinCheckDigit, isIfsc, financialYear, nextInvoiceNumber, amountInWords, formatRupees,
};
