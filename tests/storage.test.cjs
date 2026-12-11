const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../js/storage.js"), "utf8");

function createContext() {
  const context = vm.createContext({
    console,
    document: { addEventListener() {} },
    localStorage: { getItem() { return null; }, setItem() {} }
  });
  vm.runInContext(source, context);
  return context;
}

test("validates all persisted collections and reports malformed records", () => {
  const context = createContext();
  const db = context.sampleDB();
  const validated = context.validateDB(db);
  assert.equal(validated.products.length, 3);
  assert.equal(validated.invoices[0].items[0].cost, 18);
  assert.equal(validated.invoices[0].items[0].productId, validated.products[0].id);
  assert.equal(context.escapeHTML(`<script>" & 'x'</script>`), "&lt;script&gt;&quot; &amp; &#039;x&#039;&lt;/script&gt;");
  assert.equal(context.nextDocumentNumber("INV", validated.invoices), "INV-1002");
  assert.throws(() => context.validateDB({}), /must be an array/);

  db.expenses.push({ id: "bad-expense", description: "Broken", date: "today", category: "Other", amount: "not a number" });
  assert.throws(() => context.validateDB(db), /Invalid "amount" value/);
});

test("rejects duplicate product SKUs and invoice numbers in imported backups", () => {
  const context = createContext();
  const db = context.sampleDB();
  db.products.push({ ...db.products[0], id: "duplicate-product" });
  assert.throws(() => context.validateDB(db), /duplicate product SKU/);

  const another = context.sampleDB();
  another.invoices.push({ ...another.invoices[0], id: "duplicate-invoice" });
  assert.throws(() => context.validateDB(another), /duplicate invoice number/);
});

test("calculates paid sales, cost, expenses, credits, and customer balances consistently", () => {
  const context = createContext();
  const db = context.sampleDB();
  db.invoices.push({
    id: "sent-1", number: "INV-2000", customer: "Green Market", date: "2026-01-01",
    status: "Sent", total: 55, items: [{ productId: "", name: "Rice 5kg", qty: 1, price: 55 }]
  });
  db.invoices.push({
    id: "draft-1", number: "INV-2001", customer: "Green Market", date: "2026-01-01",
    status: "Draft", total: 20, items: [{ productId: "", name: "Rice 5kg", qty: 1, price: 20 }]
  });
  db.creditNotes.push({ id: "credit-1", number: "CN-1", customer: "Green Market", date: "2026-01-01", amount: 5, reason: "" });
  db.expenses.push({ id: "expense-1", description: "Delivery", date: "2026-01-01", category: "Operations", amount: 10 });
  context.testDB = db;

  const summary = vm.runInContext("DB = testDB; getFinancialSummary()", context);
  assert.deepEqual(JSON.parse(JSON.stringify(summary)), {
    sales: 91, creditNotes: 5, costOfGoods: 72, expenses: 10, profit: 9, outstanding: 55, drafts: 20
  });
  assert.equal(vm.runInContext('getCustomerBalance("green market")', context), 50);
});

test("records signed stock changes and refuses movements that would overdraw stock", () => {
  const context = createContext();
  context.testDB = context.validateDB(context.sampleDB());
  const result = vm.runInContext(`(() => {
    DB = testDB;
    const product = DB.products[0];
    const initial = product.stock;
    let stockOutError;
    try { recordStockMovement(product, "Stock out", initial + 1); }
    catch (error) { stockOutError = error.message; }
    const afterRejectedMove = product.stock;
    const adjustment = recordStockMovement(product, "Adjustment", 10);
    return {
      initial,
      afterRejectedMove,
      stockOutError,
      adjustment,
      finalStock: product.stock,
      ledgerChange: DB.stockMoves.at(-1).qty
    };
  })()`, context);

  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    initial: 42,
    afterRejectedMove: 42,
    stockOutError: "The movement cannot exceed the available stock.",
    adjustment: -32,
    finalStock: 10,
    ledgerChange: -32
  });
});

test("end of day summary totals categories and expected cash", () => {
  const context = createContext();
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/endofday.js"), "utf8"), context);
  const db = context.sampleDB();
  const d = db.invoices[0].date;
  db.invoices.push({ id: "i2", number: "INV-2", customer: "X", date: d, status: "Sent", items: [], total: 50 });
  db.creditNotes.push({ id: "c1", number: "CN-1", customer: "X", date: d, amount: 5 });
  db.transactions.push(
    { id: "t1", date: d, type: "Return Sale", amount: 10, note: "" },
    { id: "t2", date: d, type: "Purchase", amount: 30, note: "" },
    { id: "t3", date: d, type: "Return Purchase", amount: 4, note: "" });
  const validated = context.validateDB(db);
  const summary = context.summarizeDay(validated, d);
  assert.equal(summary.categories.find((c) => c.key === "Sale Credit").total, 50);
  assert.equal(summary.expectedCash, 96 - 10 - 30 + 4);
  assert.equal(context.eodDiscrepancy(60.1, 60), 0.1);
  assert.throws(() => context.validateDB({ ...db, transactions: [{ id: "x", date: d, type: "Bogus", amount: 1 }] }), /transaction type/);
});
