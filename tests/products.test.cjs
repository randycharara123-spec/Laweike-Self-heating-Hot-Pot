const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("product location is saved, displayed, and retained when editing", () => {
  let modalBody;
  let persisted;
  const form = {
    data: { sku: "SKU-004", name: "Test", category: "Pieces", cost: "1", price: "2", stock: "3", reorder: "1", location: "Warehouse",
      priceA: "", priceB: "", priceC: "", retailPrice: "", barcode: "", description: "", packType: "", packSize: "", boxCost: "" },
    reportValidity: () => true
  };
  const saveButton = { addEventListener(type, handler) { this[type] = handler; } };
  const tiers = { addEventListener() {}, querySelectorAll() { return []; } };
  const context = vm.createContext({
    console,
    document: {
      addEventListener() {},
      getElementById(id) { return id === "productForm" ? form : id === "productPriceTiers" ? tiers : saveButton; }
    },
    localStorage: { getItem() { return null; }, setItem(key, value) { persisted = JSON.parse(value); } },
    FormData: class { constructor(element) { return Object.entries(element.data); } },
    navigate() {},
    setupProductBarcodeScanner() {}
  });
  const root = path.join(__dirname, "..", "js");
  vm.runInContext(fs.readFileSync(path.join(root, "storage.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(root, "products.js"), "utf8"), context);
  context.openModal = (title, body) => { modalBody = body; };
  context.closeModal = () => {};
  context.toast = () => {};
  context.editProduct();
  assert.match(modalBody, /name="location" required/);
  assert.match(modalBody, /value="Store"/);
  assert.match(modalBody, /value="Warehouse"/);
  saveButton.click();
  assert.equal(persisted.products.at(-1).location, "Warehouse");
  assert.equal(persisted.products.at(-1).stock, 0);
  assert.match(context.productRows("Test"), /<td[^>]*>Warehouse<\/td>/);
  const product = vm.runInContext("DB.products.at(-1)", context);
  context.editProduct(product);
  assert.match(modalBody, /value="Warehouse" selected/);
  form.data.location = "Store";
  saveButton.click();
  assert.equal(persisted.products.at(-1).location, "Store");
  assert.match(context.productRows("Test"), /<td[^>]*>Store<\/td>/);
  assert.match(context.productRows("Rice"), /<td[^>]*>Unassigned<\/td>/);
});
