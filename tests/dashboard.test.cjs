const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("dashboard shows five newest invoices and exposes metric details without a low-stock panel", () => {
  const context = vm.createContext({
    console, localStorage: { getItem() { return null; } },
    document: { addEventListener() {}, querySelectorAll() { return []; } },
    window: { addEventListener() {} }, location: { hash: "" }
  });
  const js = path.join(__dirname, "../js");
  vm.runInContext(fs.readFileSync(path.join(js, "storage.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(js, "app.js"), "utf8"), context);
  vm.runInContext(`
    DB.invoices = ["2024-01-03","2024-01-06","2024-01-01","2024-01-05","2024-01-02","2024-01-04"].map(
      (date, index) => ({ id: String(index), number: "INV-" + date.slice(-2), customer: "Customer", date, status: "Sent", total: 10, items: [] })
    );
    Object.assign(DB.invoices[0], {status: "Paid", total: 100, taxAmount: 10, items: [{cost: 15, qty: 2}]});
    DB.creditNotes = [{date: "2024-01-01", amount: 5}];
    DB.expenses = [{date: "2024-01-01", amount: 20}];
  `, context);
  const detail = { dataset: { dashboardDetail: "stock" }, addEventListener(type, handler) { this[type] = handler; } };
  const year = { addEventListener() {} };
  const container = {
    innerHTML: "",
    querySelectorAll() { return [detail]; },
    querySelector(selector) { return selector === "#performanceYear" ? year : null; }
  };
  let modal;
  context.openModal = (title, body) => { modal = { title, body }; };
  context.renderDashboard(container, 2024);
  const invoices = container.innerHTML.match(/<h2 data-i18n="Recent invoices">[\s\S]*?<\/tbody>/)[0];
  assert.deepEqual([...invoices.matchAll(/INV-(\d\d)/g)].map((match) => match[1]), ["06", "05", "04", "03", "02"]);
  assert.doesNotMatch(container.innerHTML, /data-i18n="Low stock"|data-edit-product=/);
  assert.doesNotMatch(container.innerHTML, /data-dashboard-detail="(?:outstanding|drafts)"/);
  assert.equal((container.innerHTML.match(/class="card dashboard-card"/g) || []).length, 5);
  assert.match(container.innerHTML, /data-dashboard-detail="profit"[^]*?Net profit \(estimated\)<\/span><span class="card-value positive">\$35\.00<\/span>/);
  assert.equal((container.innerHTML.match(/class="chart-month"/g) || []).length, 12);
  detail.click();
  assert.equal(modal.title, "Stock value");
  assert.match(modal.body, /Cooking Oil 2L/);
  detail.dataset.dashboardDetail = "profit";
  detail.click();
  assert.equal(modal.title, "Net profit (estimated)");
  assert.match(modal.body, /\$85\.00/);
  assert.match(modal.body, /-?\$30\.00/);
  assert.match(modal.body, /-?\$20\.00/);
});
