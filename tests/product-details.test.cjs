const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("product prices and pack details save while legacy fields remain intact", () => {
  let saved;
  let body;
  const form = {
    data: {
      name: "Test", cost: "1", reorder: "1",
      priceA: "3.25", priceB: "3.5", priceC: "0", retailPrice: "5.75",
      barcode: "001234", packType: "Box", packSize: "12", boxCost: "10.5"
    },
    reportValidity: () => true
  };
  const button = (value = "") => ({ value, addEventListener(type, handler) { this[type] = handler; } });
  const saveButton = button();
  const elements = { productForm: form, saveProductBtn: saveButton, productBarcode: button(), productBarcodeMatches: button(),
    productRetailPrice: button("5.75"), productPackType: button("Box"), productPackSize: button("12"),
    productPiecePrice: {}, productCartonPrice: {} };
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
  context.toast = () => {};
  context.editProduct();
  assert.doesNotMatch(body, /name="sku"/);
  assert.ok(body.indexOf('name="name"') < body.indexOf('name="barcode"'));
  assert.ok(body.indexOf('name="barcode"') < body.indexOf('name="cost"'));
  assert.ok(body.indexOf('name="cost"') < body.indexOf('name="retailPrice"'));
  assert.doesNotMatch(body, /name="(?:category|description|price|sku)"|Additional price tiers/);
  assert.doesNotMatch(body, /name="stock"|Opening stock/);
  assert.equal(elements.productPiecePrice.textContent, "$5.75");
  assert.equal(elements.productCartonPrice.textContent, "$69.00");
  elements.productPackSize.value = "24";
  elements.productPackSize.input();
  assert.equal(elements.productCartonPrice.textContent, "$138.00");
  elements.productPackSize.value = "1.5";
  elements.productPackSize.input();
  assert.equal(elements.productCartonPrice.textContent, "—");
  elements.productPackSize.value = "12";
  elements.productRetailPrice.value = "";
  elements.productRetailPrice.input();
  assert.equal(elements.productPiecePrice.textContent, "—");
  assert.equal(elements.productCartonPrice.textContent, "—");
  elements.productRetailPrice.value = "0";
  elements.productRetailPrice.input();
  assert.equal(elements.productCartonPrice.textContent, "$0.00");
  elements.productPackType.value = "";
  elements.productPackType.input();
  assert.equal(elements.productCartonPrice.textContent, "—");
  saveButton.click();
  const product = saved.products.at(-1);
  assert.equal(product.barcode, "001234");
  assert.equal(product.sku, "");
  assert.equal(product.packSize, 12);
  assert.equal(product.boxCost, 10.5);
  assert.equal(product.price, 5.75);
  assert.equal(product.cost, 1);
  assert.equal(product.stock, 0);
  assert.equal(product.category, "");
  assert.deepEqual([product.priceA, product.priceB, product.priceC, product.retailPrice], [3.25, 3.5, 0, 5.75]);
  assert.deepEqual(product.priceTiers, []);
  context.editProduct(vm.runInContext("DB.products.at(-1)", context));
  assert.match(body, /value="001234"/);
  assert.match(body, /name="retailPrice"[^>]*value="5.75"/);
  vm.runInContext("DB.products.at(-1).stock = 19", context);
  form.data.priceA = "2.75";
  form.data.priceB = "";
  saveButton.click();
  assert.equal(saved.products.at(-1).stock, 19);
  assert.equal(saved.products.at(-1).priceA, 2.75);
  assert.equal(saved.products.at(-1).priceB, null);
  const legacy = vm.runInContext("DB.products[0]", context);
  legacy.description = "Legacy description";
  legacy.priceTiers = [{ name: "Legacy tier", price: 3 }];
  context.editProduct(legacy);
  assert.match(body, /name="retailPrice"[^>]*value="24"/);
  form.data = { ...form.data, name: legacy.name, location: "",
    cost: String(legacy.cost), retailPrice: "27", reorder: String(legacy.reorder) };
  saveButton.click();
  assert.equal(saved.products[0].category, "Groceries");
  assert.equal(saved.products[0].stock, legacy.stock);
  assert.equal(saved.products[0].sku, legacy.sku);
  assert.equal(saved.products[0].description, "Legacy description");
  assert.deepEqual(saved.products[0].priceTiers, [{ name: "Legacy tier", price: 3 }]);
  assert.equal(saved.products[0].price, 27);
  assert.equal(saved.products[0].retailPrice, 27);
});

test("barcode lookup offers exact matches without replacing the form until confirmed", () => {
  const element = () => ({ addEventListener(type, handler) { this[type] = handler; } });
  const barcode = element(), matches = element(), save = element();
  const elements = { productForm: {}, saveProductBtn: save, productBarcode: barcode, productBarcodeMatches: matches,
    productRetailPrice: { ...element(), value: "" }, productPackType: { ...element(), value: "" },
    productPackSize: { ...element(), value: "" }, productPiecePrice: {}, productCartonPrice: {} };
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
