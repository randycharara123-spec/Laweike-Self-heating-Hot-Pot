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
      name: "Test", category: "Pieces", cost: "1", price: "4", stock: "12", reorder: "1",
      priceA: "3.25", priceB: "3.5", priceC: "0", retailPrice: "5.75",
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
  const elements = { productForm: form, productPriceTiers: tiers, addProductPriceTier: button(), saveProductBtn: saveButton,
    productBarcode: button(), productBarcodeMatches: button() };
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
  assert.doesNotMatch(body, /name="sku"/);
  assert.ok(body.indexOf('name="name"') < body.indexOf('name="barcode"'));
  assert.ok(body.indexOf('name="barcode"') < body.indexOf('name="category"'));
  assert.doesNotMatch(body, /name="stock"|Opening stock/);
  assert.match(body, /<select id="productCategory" name="category" required>/);
  for (const category of ["Pieces", "Carton", "Pack"]) assert.match(body, new RegExp(`value="${category}"`));
  rows[1].name = " retail ";
  saveButton.click();
  assert.match(message, /unique/);
  assert.equal(saved, undefined);
  rows[1].name = "Wholesale";
  saveButton.click();
  const product = saved.products.at(-1);
  assert.equal(product.barcode, "001234");
  assert.equal(product.sku, "");
  assert.equal(product.packSize, 12);
  assert.equal(product.boxCost, 10.5);
  assert.equal(product.price, 4);
  assert.equal(product.cost, 1);
  assert.equal(product.stock, 0);
  assert.equal(product.category, "Pieces");
  assert.deepEqual([product.priceA, product.priceB, product.priceC, product.retailPrice], [3.25, 3.5, 0, 5.75]);
  assert.deepEqual(product.priceTiers, [{ name: "Retail", price: 3.5 }, { name: "Wholesale", price: 2.5 }]);
  context.editProduct(vm.runInContext("DB.products.at(-1)", context));
  assert.match(body, /value="001234"/);
  assert.match(body, /value="Wholesale"/);
  assert.match(body, /value="2.5"/);
  assert.match(body, /name="retailPrice"[^>]*value="5.75"/);
  vm.runInContext("DB.products.at(-1).stock = 19", context);
  form.data.priceA = "2.75";
  form.data.priceB = "";
  saveButton.click();
  assert.equal(saved.products.at(-1).stock, 19);
  assert.equal(saved.products.at(-1).priceA, 2.75);
  assert.equal(saved.products.at(-1).priceB, null);
  const legacy = vm.runInContext("DB.products[0]", context);
  context.editProduct(legacy);
  assert.match(body, /value="Groceries" selected/);
  form.data = { ...form.data, name: legacy.name, category: legacy.category, location: "",
    cost: String(legacy.cost), price: String(legacy.price), reorder: String(legacy.reorder) };
  saveButton.click();
  assert.equal(saved.products[0].category, "Groceries");
  assert.equal(saved.products[0].stock, legacy.stock);
  assert.equal(saved.products[0].sku, legacy.sku);
});

test("barcode lookup offers exact matches without replacing the form until confirmed", () => {
  const element = () => ({ addEventListener(type, handler) { this[type] = handler; } });
  const barcode = element(), matches = element(), save = element(), tiers = element();
  const elements = { productForm: {}, productPriceTiers: tiers, addProductPriceTier: element(), saveProductBtn: save,
    productBarcode: barcode, productBarcodeMatches: matches };
  let modalBody, confirmations = 0, allow = false;
  const context = vm.createContext({
    console, document: { addEventListener() {}, getElementById: (id) => elements[id] },
    localStorage: { getItem() { return null; } }, setupProductBarcodeScanner() {},
    uiTranslate: (text) => text, confirm: () => { confirmations++; return allow; }
  });
  for (const file of ["storage.js", "products.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "../js", file), "utf8"), context);
  }
  context.openModal = (title, body) => { modalBody = body; };
  vm.runInContext('DB.products[0].barcode = "001234"; DB.products[1].barcode = "001234"; DB.products[2].barcode = "1234"', context);
  context.editProduct();
  const original = modalBody;
  barcode.value = "001234";
  barcode.input();
  assert.match(matches.innerHTML, /Rice 5kg/);
  assert.match(matches.innerHTML, /Cooking Oil 2L/);
  assert.doesNotMatch(matches.innerHTML, /Soft Drinks/);
  const id = vm.runInContext("DB.products[0].id", context);
  const target = { closest() { return { dataset: { barcodeProduct: id } }; } };
  matches.click({ target });
  assert.equal(confirmations, 1);
  assert.equal(modalBody, original);
  allow = true;
  matches.click({ target });
  assert.match(modalBody, /value="Rice 5kg"/);
  let prevented = false;
  barcode.keydown({ key: "Enter", preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  barcode.value = "missing";
  barcode.input();
  assert.equal(matches.innerHTML, "");
});
