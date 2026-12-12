const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function setup() {
  const context = vm.createContext({
    console, document: { addEventListener() {} },
    localStorage: { getItem() { return null; }, setItem() {} }
  });
  for (const file of ["storage.js", "invoices.js", "creditnotes.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", file), "utf8"), context);
  }
  vm.runInContext("DB = validateDB(sampleDB())", context);
  return context;
}

test("linked credits copy invoice lines, limit cumulative quantities and retain stock", () => {
  const context = setup();
  const result = vm.runInContext(`(() => {
    const invoice = DB.invoices[0];
    const stock = DB.products[0].stock;
    const data = {number: "CN-1001", customer: invoice.customer, date: invoice.date, reason: "", discountRate: 0, taxRate: 0};
    const line = {...invoice.items[0], invoiceLine: 0, qty: 2};
    const credit = buildCreditNote(data, [line], invoice.id);
    DB.creditNotes.push(credit);
    const restored = validateDB(JSON.parse(JSON.stringify(DB)));
    return {credit, restored: restored.creditNotes[0], stock, after: DB.products[0].stock};
  })()`, context);
  assert.equal(result.credit.amount, 48);
  assert.equal(result.restored.items[0].invoiceLine, 0);
  assert.equal(result.restored.invoiceId, result.credit.invoiceId);
  assert.equal(result.after, result.stock);
  assert.throws(() => vm.runInContext(`buildCreditNote(
    {number:"CN-1002", customer:DB.invoices[0].customer, date:"2026-01-01", reason:""},
    [{...DB.invoices[0].items[0], invoiceLine:0, qty:3}], DB.invoices[0].id)`, context), /remaining invoiced quantity/);
  assert.throws(() => vm.runInContext(`buildCreditNote(
    {number:"CN-1002", customer:DB.invoices[0].customer, date:"2026-01-01", reason:""},
    [{...DB.invoices[0].items[0], invoiceLine:0, qty:1, price:0.01}], DB.invoices[0].id)`, context), /must match/);
  assert.throws(() => vm.runInContext(`(() => {
    const backup = JSON.parse(JSON.stringify(DB));
    backup.creditNotes[0].items[0].qty = 5;
    return validateDB(backup);
  })()`, context), /quantity exceeds/);
});

test("linked partial credits allocate invoice rounding without over-crediting", () => {
  const context = setup();
  const amounts = vm.runInContext(`(() => {
    const invoice = DB.invoices[0];
    invoice.items = [{productId: DB.products[0].id, name: DB.products[0].name, qty: 3, price: 0.05, cost: 0}];
    invoice.discountRate = 10; invoice.taxRate = 0; invoice.total = invoiceTotals(invoice.items, 10, 0).total;
    const amounts = [];
    for (let i = 0; i < 3; i++) {
      const note = buildCreditNote({number: "CN-" + i, customer: invoice.customer, date: invoice.date, reason: ""},
        [{...invoice.items[0], qty: 1, invoiceLine: 0}], invoice.id);
      DB.creditNotes.push(note); amounts.push(note.amount);
    }
    return amounts;
  })()`, context);
  assert.deepEqual(Array.from(amounts), [0.04, 0.05, 0.04]);
  assert.equal(vm.runInContext("validateDB(DB).creditNotes.length", context), 3);
});

test("standalone credit notes retain editable amounts and legacy notes remain valid", () => {
  const context = setup();
  const result = vm.runInContext(`(() => {
    const data = {number: "CN-1001", customer: "Walk-in", date: "2026-01-01", reason: "Adjustment", discountRate: "10", taxRate: "5"};
    const note = buildCreditNote(data, [{name:"Service", qty:2, price:10}], "");
    DB.creditNotes.push(note, {id:"old", number:"CN-OLD", customer:"Walk-in", date:"2026-01-01", reason:"", amount:4});
    return validateDB(DB).creditNotes;
  })()`, context);
  assert.equal(result[0].amount, 18.9);
  assert.equal(result[0].items[0].name, "Service");
  assert.equal(result[1].amount, 4);
});
