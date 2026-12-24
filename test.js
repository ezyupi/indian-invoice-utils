'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const u = require('./index.js');

test('gst adds tax and splits it for the same state', () => {
  assert.deepEqual(u.gst(1000, 18), { taxable: 1000, tax: 180, total: 1180, cgst: 90, sgst: 90 });
});

test('gst takes tax out of an inclusive price', () => {
  assert.deepEqual(u.gst(1180, 18, { inclusive: true }), { taxable: 1000, tax: 180, total: 1180, cgst: 90, sgst: 90 });
});

test('inter-state tax goes to IGST', () => {
  assert.deepEqual(u.gst(500, 5, { interState: true }), { taxable: 500, tax: 25, total: 525, igst: 25 });
});

test('the parts always add back to the total', () => {
  for (let p = 1; p <= 200000; p += 7) {
    for (const rate of [5, 18, 40]) {
      for (const inclusive of [true, false]) {
        const r = u.gst(p / 100, rate, { inclusive });
        const paise = (x) => Math.round(x * 100);
        assert.equal(paise(r.taxable) + paise(r.cgst) + paise(r.sgst), paise(r.total));
        if (inclusive) assert.equal(paise(r.total), p);
      }
    }
  }
});

test('gstin format and check digit', () => {
  assert.equal(u.isGstin('27AAPFU0939F1ZV'), true);   // widely used sample number
  assert.equal(u.isGstin('27AAPFU0939F1ZW'), false);  // wrong check digit
  assert.equal(u.isGstin('27AAPFU0939F1V'), false);   // too short
  assert.equal(u.isGstin(' 27aapfu0939f1zv '), true); // tidied before checking
});

test('ifsc shape', () => {
  assert.equal(u.isIfsc('ABCD0123456'), true);
  assert.equal(u.isIfsc('ABCD1123456'), false); // fifth character must be zero
  assert.equal(u.isIfsc('ABC00123456'), false);
});

test('financial year starts in April', () => {
  assert.equal(u.financialYear(new Date(2027, 2, 31)), '2026-27');
  assert.equal(u.financialYear(new Date(2027, 3, 1)), '2027-28');
  assert.equal(u.financialYear(new Date(2099, 5, 1)), '2099-00');
});

test('invoice numbers count up and restart in April', () => {
  assert.equal(u.nextInvoiceNumber(null, { date: new Date(2026, 11, 1) }), 'INV/2026-27/0001');
  assert.equal(u.nextInvoiceNumber('INV/2026-27/0041', { date: new Date(2026, 11, 1) }), 'INV/2026-27/0042');
  assert.equal(u.nextInvoiceNumber('INV/2026-27/0912', { date: new Date(2027, 3, 1) }), 'INV/2027-28/0001');
  assert.throws(() => u.nextInvoiceNumber(null, { prefix: 'SHOP', date: new Date(2026, 11, 1) }), RangeError);
});

test('amount in words', () => {
  assert.equal(u.amountInWords(0), 'Rupees Zero Only');
  assert.equal(u.amountInWords(15), 'Rupees Fifteen Only');
  assert.equal(u.amountInWords(125450.5), 'Rupees One Lakh Twenty Five Thousand Four Hundred Fifty and Fifty Paise Only');
  assert.equal(u.amountInWords(10000000), 'Rupees One Crore Only');
  assert.equal(u.amountInWords(1234567890), 'Rupees One Hundred Twenty Three Crore Forty Five Lakh Sixty Seven Thousand Eight Hundred Ninety Only');
  assert.equal(u.amountInWords(0.75), 'Seventy Five Paise Only');
});

test('rupee display uses lakh and crore commas', () => {
  assert.equal(u.formatRupees(1234567.5), '\u20b912,34,567.50');
});
