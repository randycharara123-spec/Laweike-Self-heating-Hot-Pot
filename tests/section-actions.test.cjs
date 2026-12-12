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
      const header = container.innerHTML.match(new RegExp(`<div class="panel-header section-header expense-header"><h2[^>]*>${heading}</h2>[\\s\\S]*?</div>`));
      assert.ok(header, heading);
      assert.match(header[0], new RegExp(`id="${id}"`));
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
      assert.match(getElement("topbarActions").innerHTML, /id="addExpenseBtn"/);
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
  assert.ok(container.innerHTML.indexOf("Expense records") < container.innerHTML.indexOf("Purchase records"));
  assert.ok(container.innerHTML.indexOf("Purchase records") < container.innerHTML.indexOf("Total expenses"));
});
