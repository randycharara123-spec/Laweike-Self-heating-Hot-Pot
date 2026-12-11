const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("product details and multiple tiers save and edit without changing standard price", () => {
  let saved;
  let body;
  let message;
  const form = {
    data: {
      sku: "T-1", name: "Test", category: "General", cost: "1", price: "4", stock: "12", reorder: "1",
      barcode: "001234", description: "Description", packType: "Box", packSize: "12", boxCost: "10.5"
    },
    reportValidity: () => true
  };
  const rows = [
    { name: "Retail", price: "3.5" },
    { name: "Wholesale", price: "2.5" }
  ];
  const tiers = {
    addEventListener() {},
    querySelectorAll: () => rows.map((row) => ({
      querySelector: (selector) => ({ value: selector === ".tier-name" ? row.name : row.price })
    }))
  };
  const button = () => ({ addEventListener(type, handler) { this[type] = handler; } });
  const saveButton = button();
  const elements = { productForm: form, productPriceTiers: tiers, addProductPriceTier: button(), saveProductBtn: saveButton };
  const context = vm.createContext({
    console,
    document: { addEventListener() {}, getElementById: (id) => elements[id] },
    localStorage: { getItem: () => null, setItem(key, value) { saved = JSON.parse(value); } },
    FormData: class { constructor(element) { return Object.entries(element.data); } },
    setupProductBarcodeScanner() {},
    navigate() {}
  });
  for (const file of ["storage.js", "products.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", file), "utf8"), context);
  }
  context.openModal = (title, html) => { body = html; };
  context.closeModal = () => {};
  context.toast = (text) => { message = text; };
  context.editProduct();
  rows[1].name = " retail ";
  saveButton.click();
  assert.match(message, /unique/);
  assert.equal(saved, undefined);
  rows[1].name = "Wholesale";
  saveButton.click();
  const product = saved.products.at(-1);
  assert.equal(product.barcode, "001234");
  assert.equal(product.packSize, 12);
  assert.equal(product.boxCost, 10.5);
  assert.equal(product.price, 4);
  assert.deepEqual(product.priceTiers, [{ name: "Retail", price: 3.5 }, { name: "Wholesale", price: 2.5 }]);
  context.editProduct(vm.runInContext("DB.products.at(-1)", context));
  assert.match(body, /value="001234"/);
  assert.match(body, /value="Wholesale"/);
  assert.match(body, /value="2.5"/);
});
