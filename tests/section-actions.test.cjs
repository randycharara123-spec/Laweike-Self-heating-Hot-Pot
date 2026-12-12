const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("product and account actions align with their search bars and open existing forms", () => {
  const elements = {};
  const getElement = (id) => elements[id] ||= {
    innerHTML: "", value: "",
    addEventListener(type, handler) { this[type] = handler; }
  };
  const context = vm.createContext({
    console, localStorage: { getItem() { return null; } },
    document: { addEventListener() {}, getElementById: getElement },
    exportDB() {}, importDB() {}, setupProductBarcodeScanner() {}
  });
  for (const file of ["storage.js", "products.js", "accounts.js", "utilities.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", file), "utf8"), context);
  }
  const container = {
    innerHTML: "",
    querySelector() { return getElement("search"); },
    querySelectorAll() { return []; }
  };
  let title;
  context.openModal = (value) => { title = value; };
  for (const [render, heading, id, expected] of [
    ["renderProducts", "Product catalogue", "addProductBtn", "Add product"],
    ["renderAccounts", "Customer accounts", "addCustomerBtn", "Add customer"],
    ["renderUtilities", "Expense records", "addPurchaseBtn", "Record purchase"]
  ]) {
    getElement("topbarActions").innerHTML = "";
    context[render](container);
    const toolbar = container.innerHTML.match(/<div class="search-toolbar">[\s\S]*?<div class="table-wrap">/);
    if (render === "renderUtilities") {
      const header = container.innerHTML.match(/<div class="panel-header section-header expense-header">[\s\S]*?<\/div>/);
      assert.ok(header, heading);
      assert.match(header[0], /id="addExpenseBtn"/);
      assert.match(header[0], /id="addPurchaseBtn"/);
      assert.match(header[0], /id="scanInvoiceBtn"/);
    } else {
      assert.ok(toolbar, heading);
      assert.match(toolbar[0], new RegExp(`id="${id}"`));
      assert.match(toolbar[0], render === "renderProducts" ? /id="productSearch"/ : /id="customerSearch"/);
      assert.ok(toolbar[0].indexOf(`id="${id}"`) < toolbar[0].indexOf(render === "renderProducts" ? 'id="productSearch"' : 'id="customerSearch"'));
      if (render === "renderProducts") {
        assert.ok(toolbar[0].indexOf('id="productSearch"') < toolbar[0].indexOf('id="scanSearchBarcode"'));
      }
    }
    if (render === "renderUtilities") {
      assert.doesNotMatch(getElement("topbarActions").innerHTML, /id="addExpenseBtn"/);
      assert.doesNotMatch(getElement("topbarActions").innerHTML, /id="addPurchaseBtn"/);
      getElement("addExpenseBtn").click();
      assert.equal(title, "Add expense");
    } else {
      assert.doesNotMatch(getElement("topbarActions").innerHTML, new RegExp(`id="${id}"`));
    }
    getElement(id).click();
    assert.equal(title, expected);
  }
  assert.match(getElement("topbarActions").innerHTML, /id="importDBBtn"/);
  assert.match(getElement("topbarActions").innerHTML, /id="exportDBBtn"/);
  assert.doesNotMatch(container.innerHTML, /Purchase records/);
  assert.ok(container.innerHTML.indexOf("Expense records") < container.innerHTML.indexOf("Total expenses"));
});

test("Expenses combines expense and purchase records and tags purchases", () => {
  const elements = {};
  const getElement = (id) => elements[id] ||= {
    innerHTML: "",
    addEventListener(type, handler) { this[type] = handler; }
  };
  const context = vm.createContext({
    console, localStorage: { getItem() { return null; } },
    document: { addEventListener() {}, getElementById: getElement },
    exportDB() {}, importDB() {}
  });
  for (const file of ["storage.js", "utilities.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", file), "utf8"), context);
  }
  context.testDB = context.validateDB(context.sampleDB());
  vm.runInContext("DB = testDB", context);
  vm.runInContext(`DB.expenses.push({ id: "expense-1", description: "Office rent", category: "Operations", date: "2026-03-10", amount: 100 });
  DB.transactions.push({
    id: "purchase-1", date: "2026-03-11", type: "Purchase", amount: 25,
    note: "Rice 5kg", productId: DB.products[0].id, quantity: 2
  });`, context);
  const container = { innerHTML: "" };
  context.renderUtilities(container);
  assert.match(container.innerHTML, /badge-green">Purchase<\/span>/);
  assert.match(container.innerHTML, /Office rent/);
  assert.match(container.innerHTML, /Rice 5kg/);
});

test("invoice OCR extracts editable expense field values from recognized text", () => {
  const context = vm.createContext({
    console, localStorage: { getItem() { return null; } },
    document: { addEventListener() {} }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/storage.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/utilities.js"), "utf8"), context);
  const result = context.parseInvoiceOCR(`NORTHWIND
Invoice Date: 2026-03-08
Description: Printer toner and paper
Category: Operations
Subtotal $1,100.00
Tax $88.00
Total Due $1,188.00`);
  assert.deepEqual(JSON.parse(JSON.stringify(result)), {
    date: "2026-03-08",
    description: "Printer toner and paper",
    category: "Operations",
    amount: 1188
  });
});

test("invoice image OCR opens the expense form with extracted values for review", async () => {
  const elements = {};
  const getElement = (id) => elements[id] ||= {
    innerHTML: "", files: [],
    addEventListener(type, handler) { this[type] = handler; }
  };
  const context = vm.createContext({
    console, localStorage: { getItem() { return null; } },
    document: { addEventListener() {}, getElementById: getElement },
    Tesseract: {
      async createWorker(language) {
        assert.equal(language, "eng");
        return {
          async recognize() {
            return { data: { text: "Vendor: Northwind\nDate: 2026-03-08\nDescription: Printer toner\nTotal: $25.00" } };
          },
          async terminate() {}
        };
      }
    },
    uiTranslate: (key, values = {}) => key.replace("{{error}}", values.error || ""),
    toast() {}, closeModal() {}, exportDB() {}, importDB() {}
  });
  for (const file of ["storage.js", "utilities.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", file), "utf8"), context);
  }
  const opened = [];
  context.openModal = (title, body) => opened.push({ title, body });
  context.closeModal = () => {};
  context.toast = () => {};
  context.renderUtilities({ innerHTML: "" });
  getElement("scanInvoiceBtn").click();
  getElement("invoiceImage").files = [{ type: "image/png" }];
  await getElement("invoiceImage").change();
  assert.equal(opened.length, 2, getElement("invoiceScanStatus").textContent);
  assert.equal(opened.at(-1).title, "Add expense");
  assert.match(opened.at(-1).body, /name="description" value="Printer toner"/);
  assert.match(opened.at(-1).body, /name="date" type="date" value="2026-03-08"/);
  assert.match(opened.at(-1).body, /name="amount"[^>]*value="25"/);
});
