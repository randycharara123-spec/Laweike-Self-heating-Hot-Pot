const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.join(__dirname, "..");

test("Sales groups its four pages and leaves Return Sales disabled", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const menu = html.match(/<details id="salesMenu"[\s\S]*?<\/details>/)[0];
  assert.match(menu, /<summary[^>]*>[\s\S]*?Sales<\/span><\/summary>/);
  for (const tab of ["invoices", "return-sales", "warehouse", "creditnotes"]) {
    assert.match(menu, new RegExp(`data-tab="${tab}"`));
    assert.equal((html.match(new RegExp(`data-tab="${tab}"`, "g")) || []).length, 1);
  }
  assert.match(menu, /data-tab="return-sales" aria-disabled="true"/);
  assert.match(html, /data-tab="products"/);
});

test("navigating directly to a sales page opens its menu", () => {
  const menu = { open: false };
  const elements = { salesMenu: menu, pageTitle: {}, topbarActions: {}, content: {} };
  const render = () => {};
  const context = vm.createContext({
    document: {
      querySelectorAll() { return []; },
      getElementById(id) { return elements[id]; },
      addEventListener() {}
    },
    window: { addEventListener() {} },
    location: { hash: "" },
    renderProducts: render, renderWarehouse: render, renderInvoices: render,
    renderQuotations: render, renderCreditNotes: render, renderAccounts: render, renderUtilities: render
  });
  vm.runInContext(fs.readFileSync(path.join(root, "js/app.js"), "utf8"), context);
  for (const tab of ["invoices", "warehouse", "creditnotes"]) {
    menu.open = false;
    context.navigate(tab);
    assert.equal(menu.open, true);
    assert.equal(context.location.hash, tab);
  }
  menu.open = false;
  context.navigate("products");
  assert.equal(menu.open, false);
});
