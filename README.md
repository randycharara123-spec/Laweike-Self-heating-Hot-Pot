# Smart Stock

A dependency-free, browser-based ERP prototype for products, warehouse stock, invoices,
receipts, quotations, credit notes, accounts, and utilities.

> **Demo limitation:** this is a local-only prototype, not a production accounting or
> inventory system. The continue screen is an acknowledgement, not authentication.
> Data is stored in browser localStorage and is not encrypted, synchronized, or protected
> from other users of the same browser profile. Log Out only ends the current tab's demo
> session and returns to the acknowledgement screen; it does not secure or erase data.
> Do not enter real customer or financial data.

## Run locally

The project has no build step or package dependencies. Serve the repository root with Python:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

You can also open `index.html` directly, but a local HTTP server matches GitHub Pages behavior and avoids browser restrictions on locally served resources.

## Repository layout

- `index.html` - application shell
- `css/style.css` - application styles and responsive layout
- `css/print.css` - print and PDF styles
- `js/storage.js` - sample data, persistence, and shared helpers
- `js/auth.js` - demo-only data/security notice
- `js/products.js` - product CRUD
- `js/warehouse.js` - stock movements and warehouse overview
- `js/invoices.js` - invoice creation and management
- `js/receipts.js` - standalone receipt entry and history
- `js/quotations.js` - quotation management
- `js/creditnotes.js` - credit note management
- `js/accounts.js` - customer accounts
- `js/utilities.js` - expense tracking
- `js/pdf.js` - printable document rendering
- `js/enhancements.js` - theme, export/import, and shared UI helpers
- `js/app.js` - navigation and dashboard
- `tests/storage.test.cjs` - backup validation, inventory, and accounting tests

Invoices in `Draft` status do not change stock. Saving an invoice as `Sent` or `Paid`
deducts stock and records a signed movement; insufficient stock is rejected. Customer
balances include sent invoices less credit notes. The dashboard counts paid invoices,
excluding invoice tax, subtracts credit notes, and estimates profit after item cost and expenses; it is not a
substitute for a formal accounting ledger.

Invoice creation supports multiple product lines, USD, and standard pricing. Line win is
the difference between selling price and cost times quantity; win percentage is win divided
by the line sales total (before invoice-level discount and tax). A zero-sales line has no
win percentage. Discount and tax are percentages, applied in that order, with each amount
rounded to cents. Invoice lines do not use product barcodes, pack details, or additional
price tiers; All Quant shows the product's current stock in the single inventory pool.

Products support an optional barcode, description, pack type and size, box cost, and
additional named price tiers. These are stored in backups; invoices continue to use the
standard price, and pack details do not change stock or cost calculations. The camera
scanner requires HTTPS (or localhost) and camera permission; barcodes can also be entered
manually. Scanning is performed locally using the browser's `BarcodeDetector` or the
bundled Apache-2.0-licensed ZXing library (`@zxing/library` 0.23.0).

Products can be labeled Store or Warehouse. Existing products without a location remain
unassigned until edited. The label does not split stock or track transfers between locations.

Data is stored in the browser's localStorage. Utilities provides JSON backup import and
export; imports are validated before replacing current data.
Receipts include a typed-name signature and are included in backups. They are standalone
records; saving one does not update invoices, customer balances, or accounting totals.
The typed signature is not verified and does not provide authentication.

Profile details and the avatar photo are stored separately in this browser's localStorage,
not in the Utilities backup. They are not synchronized across devices and can be lost when
browser data is cleared. Click the avatar to choose a JPEG, PNG, or WebP photo up to
1 MB, then save the profile to keep it.

Run the focused data validation and accounting tests with:

```bash
node --test tests/storage.test.cjs
```
