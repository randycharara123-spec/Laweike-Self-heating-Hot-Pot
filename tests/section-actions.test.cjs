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
    ["renderUtilities", "Expense records", "addExpenseBtn", "Add expense"]
  ]) {
    getElement("topbarActions").innerHTML = "";
    context[render](container);
    const toolbar = container.innerHTML.match(/<div class="search-toolbar">[\s\S]*?<div class="table-wrap">/);
    if (render === "renderUtilities") {
      const actions = container.innerHTML.match(/<div class="expense-actions">[\s\S]*?<\/div>/);
      assert.ok(actions, heading);
      assert.match(actions[0], new RegExp(`id="${id}"`));
      assert.ok(actions[0].indexOf(`id="${id}"`) < actions[0].indexOf('id="addPurchaseBtn"'));
    } else {
      assert.ok(toolbar, heading);
      assert.match(toolbar[0], new RegExp(`id="${id}"`));
      assert.match(toolbar[0], render === "renderProducts" ? /id="productSearch"/ : /id="customerSearch"/);
      assert.ok(toolbar[0].indexOf(`id="${id}"`) < toolbar[0].indexOf(render === "renderProducts" ? 'id="productSearch"' : 'id="customerSearch"'));
      if (render === "renderProducts") {
        assert.ok(toolbar[0].indexOf('id="productSearch"') < toolbar[0].indexOf('id="scanSearchBarcode"'));
      }
    }
    assert.doesNotMatch(getElement("topbarActions").innerHTML, new RegExp(`id="${id}"`));
    getElement(id).click();
    assert.equal(title, expected);
  }
  assert.match(getElement("topbarActions").innerHTML, /id="importDBBtn"/);
  assert.match(getElement("topbarActions").innerHTML, /id="exportDBBtn"/);
  assert.ok(container.innerHTML.indexOf("Expense records") < container.innerHTML.indexOf("Total expenses"));
  assert.ok(container.innerHTML.indexOf("</table>") < container.innerHTML.indexOf("Total expenses"));
});

test("purchases record an expense and stock movement, and roll back failed saves", () => {
  const elements = {};
  const getElement = (id) => elements[id] ||= {
    innerHTML: "",
    addEventListener(type, handler) { this[type] = handler; }
  };
  let saved, failSave = false, modalTitle, message, closed = false;
  const context = vm.createContext({
    console: { error() {} }, document: { addEventListener() {}, getElementById: getElement },
    localStorage: {
      getItem() { return null; },
      setItem(key, value) { if (failSave) throw new Error("storage full"); saved = value; }
    },
    FormData: class { constructor(form) { return Object.entries(form.data); } },
    openModal(title) { modalTitle = title; },
    closeModal() { closed = true; },
    navigate() {}, toast(text) { message = text; },
    exportDB() {}, importDB() {}
  });
  for (const file of ["storage.js", "utilities.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", file), "utf8"), context);
  }
  context.openModal = (title) => { modalTitle = title; };
  context.closeModal = () => { closed = true; };
  context.toast = (text) => { message = text; };
  const container = { innerHTML: "" };
  context.renderUtilities(container);
  getElement("addPurchaseBtn").click();
  assert.equal(modalTitle, "Purchase");
  const product = vm.runInContext("DB.products[0]", context);
  const initialStock = product.stock;
  getElement("purchaseForm").reportValidity = () => true;
  getElement("purchaseForm").data = { product: product.id, date: "2026-03-04", qty: "3", amount: "12.50" };
  getElement("savePurchaseBtn").click();
  const persisted = JSON.parse(saved);
  assert.equal(persisted.products[0].stock, initialStock + 3);
  assert.deepEqual(persisted.stockMoves.map(({ date, product, type, qty }) => ({ date, product, type, qty })),
    [{ date: "2026-03-04", product: product.name, type: "Stock in", qty: 3 }]);
  assert.deepEqual(persisted.expenses.map(({ description, date, category, amount }) => ({ description, date, category, amount })),
    [{ description: `${product.name} x 3`, date: "2026-03-04", category: "Purchase", amount: 12.5 }]);
  assert.equal(closed, true);

  closed = false;
  context.renderUtilities(container);
  getElement("addPurchaseBtn").click();
  getElement("purchaseForm").data.qty = "1.5";
  getElement("savePurchaseBtn").click();
  assert.match(message, /whole number/);
  assert.equal(vm.runInContext("DB.products[0].stock", context), initialStock + 3);
  assert.equal(vm.runInContext("DB.expenses.length", context), 1);
  getElement("purchaseForm").data.qty = "2";
  failSave = true;
  getElement("savePurchaseBtn").click();
  assert.match(message, /Could not save data/);
  assert.equal(closed, false);
  assert.equal(vm.runInContext("DB.products[0].stock", context), initialStock + 3);
  assert.equal(vm.runInContext("DB.stockMoves.length", context), 1);
  assert.equal(vm.runInContext("DB.expenses.length", context), 1);
});

test("purchases require an existing product", () => {
  const elements = {};
  const getElement = (id) => elements[id] ||= { innerHTML: "", addEventListener(type, handler) { this[type] = handler; } };
  let message;
  const context = vm.createContext({
    console, document: { addEventListener() {}, getElementById: getElement },
    localStorage: { getItem() { return null; } },
    toast(text) { message = text; }, exportDB() {}, importDB() {}
  });
  for (const file of ["storage.js", "utilities.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", file), "utf8"), context);
  }
  context.toast = (text) => { message = text; };
  vm.runInContext("DB.products = []", context);
  context.renderUtilities({ innerHTML: "" });
  getElement("addPurchaseBtn").click();
  assert.match(message, /Add a product/);
});
