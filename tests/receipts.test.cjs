const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function setup() {
  const elements = {};
  const element = (id) => elements[id] ||= {
    value: "", innerHTML: "", textContent: "",
    addEventListener(type, handler) { this[type] = handler; },
    reportValidity() { return true; }
  };
  const messages = [];
  let saved, scan, failWrite = false, navigated;
  const container = { innerHTML: "", querySelectorAll() { return []; } };
  const context = vm.createContext({
    console: { error() {} },
    document: { addEventListener() {}, getElementById: element },
    localStorage: { getItem() { return null; }, setItem(key, value) { if (failWrite) throw new Error("storage unavailable"); saved = JSON.parse(value); } },
    FormData: class { constructor(form) { return Object.entries(form.data); } },
    setupProductBarcodeScanner(form, search, callback) { scan = callback; },
    navigate(tab) { navigated = tab; }
  });
  const root = path.join(__dirname, "..", "js");
  for (const file of ["storage.js", "invoices.js", "endofday.js", "receipts.js"]) {
    vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context);
  }
  context.toast = (message) => messages.push(message);
  vm.runInContext(`
    DB.invoices = [];
    DB.products[0].barcode = "00123";
    DB.products[1].barcode = "00456";
    DB.customers[0].allowCredit = true;
    DB.customers[0].creditLimit = 100;
  `, context);
  context.renderReceipts(container);
  const customerId = vm.runInContext("DB.customers[0].id", context);
  element("receiptForm").data = { customer: customerId, paymentMethod: "Cash" };
  element("accountPaymentForm").data = { customer: customerId, date: "2026-03-04", amount: "12.50", paymentMethod: "Cash", signature: " Jane " };
  return {
    context, container, element, messages, customerId,
    scan(value) { scan(value); },
    submit() { element("receiptForm").submit({ preventDefault() {} }); },
    payment() { element("accountPaymentForm").submit({ preventDefault() {}, currentTarget: element("accountPaymentForm") }); },
    get saved() { return saved; }, set failWrite(value) { failWrite = value; }, get navigated() { return navigated; }
  };
}

test("cash sale scans items, deducts stock, and records the receipt and accounting totals", () => {
  const f = setup();
  f.scan("00123");
  f.element("productSearch").value = "00456";
  f.element("addReceiptBarcode").click();
  f.scan("00123");
  f.submit();
  const receipt = f.saved.receipts[0];
  assert.equal(receipt.number, "RCT-1001");
  assert.equal(receipt.customerId, f.customerId);
  assert.equal(receipt.paymentMethod, "Cash");
  assert.equal(receipt.amount, 59);
  assert.equal(receipt.items.length, 2);
  assert.equal(receipt.items[0].qty, 2);
  assert.equal(new Date(receipt.timestamp).toISOString(), receipt.timestamp);
  assert.equal(receipt.date, receipt.timestamp.slice(0, 10));
  assert.equal(f.saved.products[0].stock, 40);
  assert.equal(f.saved.products[1].stock, 7);
  assert.deepEqual(f.saved.stockMoves.map((m) => m.qty), [-2, -1]);
  assert.equal(f.navigated, "receipt");
  assert.equal(f.context.getCustomerBalance(receipt.customer), 0);
  assert.equal(f.context.getCustomerLedger(receipt.customer).amountPaid, 59);
  assert.equal(f.context.getFinancialSummary().sales, 59);
  assert.equal(f.context.getFinancialSummary().costOfGoods, 43.5);
  assert.equal(f.context.summarizeDay(f.saved, receipt.date).expectedCash, 59);
  assert.equal(f.context.validateDB(JSON.parse(JSON.stringify(f.saved))).receipts[0].items.length, 2);
  const invalid = JSON.parse(JSON.stringify(f.saved));
  invalid.receipts[0].customerId = "missing";
  assert.throws(() => f.context.validateDB(invalid), /customer/);
  invalid.receipts[0].customerId = f.customerId;
  invalid.receipts[0].amount = 1;
  assert.throws(() => f.context.validateDB(invalid), /total/);
});

test("walk-in cash sales from scans and manual product selection persist in the log without an account", () => {
  const f = setup();
  f.element("receiptForm").data.customer = "";
  vm.runInContext('DB.customers = []; DB.products[1].barcode = ""', f.context);
  f.scan("00123");
  f.element("receiptProduct").value = vm.runInContext("DB.products[1].id", f.context);
  f.element("addReceiptProduct").click();
  f.submit();
  const receipt = f.saved.receipts[0];
  assert.equal(receipt.customer, "");
  assert.equal(receipt.customerId, "");
  assert.equal(receipt.amount, 35);
  assert.equal(receipt.items.length, 2);
  assert.equal(f.saved.products[0].stock, 41);
  assert.equal(f.saved.products[1].stock, 7);
  assert.equal(f.context.getCustomerLedger("").entries.length, 0);
  assert.equal(f.context.getCustomerLedger("Green Market").entries.length, 0);
  assert.equal(f.context.getFinancialSummary().sales, 35);
  assert.equal(f.context.summarizeDay(f.saved, receipt.date).expectedCash, 35);
  assert.equal(f.context.validateDB(JSON.parse(JSON.stringify(f.saved))).receipts[0].customerId, "");
  f.context.renderReceipts(f.container);
  assert.match(f.container.innerHTML, /Cash Sales log/);
  assert.ok(f.container.innerHTML.includes(receipt.number));
  assert.match(f.container.innerHTML, /Walk-in customer/);
  assert.match(f.context.formatReceipt(receipt), /Customer: Walk-in customer/);

  const invalid = JSON.parse(JSON.stringify(f.saved));
  invalid.receipts[0].paymentMethod = "Credit";
  assert.throws(() => f.context.validateDB(invalid), /customer/i);
  invalid.receipts[0].paymentMethod = "Cash";
  invalid.receipts[0].customer = "Green Market";
  assert.throws(() => f.context.validateDB(invalid), /customer/i);
});

test("cash sales choose and deduct stock from the selected product location", () => {
  const f = setup();
  vm.runInContext(`DB.products[0].location = "Warehouse";
    DB.products[0].stockByLocation = { Store: 0, Warehouse: 42 };`, f.context);
  f.scan("00123");
  assert.match(f.element("receiptItems").innerHTML, /class="receipt-location"[\s\S]*?Warehouse \(42\)/);
  f.submit();
  assert.equal(f.saved.receipts[0].items[0].location, "Warehouse");
  assert.equal(f.saved.stockMoves[0].location, "Warehouse");
  assert.equal(f.saved.products[0].stock, 41);
  assert.deepEqual(f.saved.products[0].stockByLocation, { Store: 0, Warehouse: 41 });
});

test("credit sales require a customer and manual product selections must be valid", () => {
  const f = setup();
  f.element("receiptProduct").value = "missing";
  f.element("addReceiptProduct").click();
  assert.match(f.messages.at(-1), /valid product/);
  f.scan("00123");
  f.element("receiptForm").data = { customer: "", paymentMethod: "Credit" };
  f.submit();
  assert.match(f.messages.at(-1), /customer for a credit sale/);
  assert.equal(vm.runInContext("DB.receipts.length", f.context), 0);
  assert.equal(vm.runInContext("DB.products[0].stock", f.context), 42);
});

test("credit sale increases the customer balance and enforces credit and stock limits", () => {
  const f = setup();
  f.element("receiptForm").data.paymentMethod = "Credit";
  f.scan("00123");
  vm.runInContext("DB.customers[0].allowCredit = false", f.context);
  f.submit();
  assert.match(f.messages.at(-1), /Enable credit/);
  vm.runInContext("DB.customers[0].allowCredit = true; DB.customers[0].creditLimit = 23", f.context);
  f.submit();
  assert.match(f.messages.at(-1), /credit limit/);
  vm.runInContext("DB.customers[0].creditLimit = 100; DB.products[0].stock = 0; DB.products[0].stockByLocation.Store = 0", f.context);
  f.submit();
  assert.match(f.messages.at(-1), /available stock/);
  assert.equal(vm.runInContext("DB.receipts.length", f.context), 0);
  vm.runInContext("DB.products[0].stock = 42; DB.products[0].stockByLocation.Store = 42", f.context);
  f.submit();
  const receipt = f.saved.receipts[0];
  assert.equal(f.context.getCustomerBalance(receipt.customer), 24);
  assert.equal(f.context.getCustomerLedger(receipt.customer).amountPaid, 0);
  assert.equal(f.context.getFinancialSummary().sales, 0);
  assert.equal(f.context.getFinancialSummary().outstanding, 24);
  assert.equal(f.context.summarizeDay(f.saved, receipt.date).expectedCash, 0);
  assert.equal(f.context.summarizeDay(f.saved, receipt.date).categories.find((c) => c.key === "Sale Credit").total, 24);
});

test("receipt rejects unknown barcodes and rolls back stock and records on failed save", () => {
  const f = setup();
  f.scan("missing");
  assert.match(f.messages.at(-1), /No product/);
  f.submit();
  assert.match(f.messages.at(-1), /at least one/);
  f.scan("00123");
  f.failWrite = true;
  f.submit();
  assert.match(f.messages.at(-1), /storage unavailable/);
  assert.equal(vm.runInContext("DB.products[0].stock", f.context), 42);
  assert.equal(vm.runInContext("DB.stockMoves.length", f.context), 0);
  assert.equal(vm.runInContext("DB.receipts.length", f.context), 0);
});

test("duplicate barcodes and invalid customer selections do not create sales", () => {
  const f = setup();
  vm.runInContext('DB.products[1].barcode = "00123"', f.context);
  f.scan("00123");
  assert.match(f.messages.at(-1), /Multiple products/);
  vm.runInContext('DB.products[1].barcode = "00456"', f.context);
  f.scan("00123");
  f.element("receiptForm").data.customer = "missing";
  f.submit();
  assert.match(f.messages.at(-1), /valid customer/);
  assert.equal(vm.runInContext("DB.products[0].stock", f.context), 42);
  assert.equal(vm.runInContext("DB.receipts.length", f.context), 0);
});

test("account payments retain legacy behavior and roll back failed writes", () => {
  const f = setup();
  f.payment();
  assert.equal(f.saved.receipts[0].signature, "Jane");
  assert.equal(f.context.getCustomerBalance("Green Market"), -12.5);
  f.element("accountPaymentForm").data.signature = "  ";
  f.payment();
  assert.match(f.messages.at(-1), /signature/i);
  f.element("accountPaymentForm").data.signature = "Jane";
  f.failWrite = true;
  f.payment();
  assert.match(f.messages.at(-1), /storage unavailable/);
  assert.equal(vm.runInContext("DB.receipts.length", f.context), 1);
});

test("saved receipts provide full escaped details for print and share links", () => {
  const f = setup();
  vm.runInContext('DB.products[0].name = "Rice <&>"', f.context);
  f.scan("00123");
  f.submit();
  const receipt = f.saved.receipts[0];
  const text = f.context.formatReceipt(receipt);
  for (const part of [receipt.number, receipt.customer, "Cash", "Rice <&>", "1 x $24.00", "$24.00"]) assert.ok(text.includes(part), part);
  f.context.renderReceipts(f.container);
  const whatsapp = f.container.innerHTML.match(/href="(https:\/\/wa\.me\/\?text=[^"]+)"/)[1];
  const email = f.container.innerHTML.match(/href="(mailto:[^"]+)"/)[1].replace(/&amp;/g, "&");
  assert.equal(new URL(whatsapp).searchParams.get("text"), text);
  assert.equal(new URL(email).searchParams.get("body"), text);
  assert.match(f.container.innerHTML, /data-print-receipt=/);
});
