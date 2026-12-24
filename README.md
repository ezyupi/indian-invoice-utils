# indian-invoice-utils

Small JavaScript helpers for people writing billing code for India. One file, no dependencies, works in Node 18 and later. Copy `index.js` into your project.

Money is handled in whole paise inside every function, so taxable value, CGST and SGST always add back to the total. The tests check this for more than 170,000 combinations.

## What is in it

| Function | What it does |
| --- | --- |
| `gst(amount, rate, options)` | Adds GST, or takes it out of an inclusive price, and splits it into CGST + SGST or IGST |
| `isGstin(value)` | Checks a GSTIN's format and check digit |
| `isIfsc(value)` | Checks the shape of an IFSC code |
| `financialYear(date)` | `"2026-27"` for any date from April 2026 to March 2027 |
| `nextInvoiceNumber(last, options)` | Next number in a series, restarting each April, within the 16-character limit |
| `amountInWords(amount)` | Lakh and crore wording, with paise |
| `formatRupees(amount)` | `₹12,34,567.50` |

## Examples

```js
const u = require('./index.js');

u.gst(1000, 18);
// { taxable: 1000, tax: 180, total: 1180, cgst: 90, sgst: 90 }

u.gst(1180, 18, { inclusive: true });
// { taxable: 1000, tax: 180, total: 1180, cgst: 90, sgst: 90 }

u.gst(500, 5, { interState: true });
// { taxable: 500, tax: 25, total: 525, igst: 25 }

u.nextInvoiceNumber('INV/2026-27/0041', { date: new Date(2026, 11, 1) });
// 'INV/2026-27/0042'

u.amountInWords(125450.5);
// 'Rupees One Lakh Twenty Five Thousand Four Hundred Fifty and Fifty Paise Only'
```

## Ruby version

[lib/indian_invoice_utils.rb](lib/indian_invoice_utils.rb) does the same jobs in Ruby. Amounts are whole paise, so nothing is lost to rounding.

```ruby
require_relative 'lib/indian_invoice_utils'

IndianInvoiceUtils.remove_gst(99_900, 18)
# => { taxable: 84661, cgst: 7620, sgst: 7619, igst: 0, total: 99900 }

IndianInvoiceUtils.in_words(12_545_050)
# => "Rupees One Lakh Twenty Five Thousand Four Hundred Fifty and Fifty Paise Only"
```

Run its tests with `ruby test_ruby.rb`. The JavaScript guide is at [docs.page/ezyupi/indian-invoice-utils](https://docs.page/ezyupi/indian-invoice-utils).

## What it does not do

- `isGstin` and `isIfsc` catch typing mistakes. They cannot tell you that a number is registered or a branch exists. Look a GSTIN up on the GST portal before you rely on it.
- It does not know which GST rate applies to your goods. You pass the rate in.
- Tax is worked out per call. If you invoice several lines, decide whether you round per line or on the total, and stay with one method.

## Tests

```
npm test
```

## Just need an invoice, not code?

[ezyupi's GST invoice generator](https://ezyupi.com/invoice-generator) does all of this in the browser, adds a UPI payment QR code and exports a PDF. It is free and needs no account. There is also a separate [GST calculator](https://ezyupi.com/gst-calculator).

Made for [ezyupi](https://ezyupi.com/) with AI help. MIT licensed.
