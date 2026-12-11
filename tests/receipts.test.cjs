const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

test("receipt entry saves, rejects blank signatures, and rolls back failed writes", () => {
  let saved;
  let failWrite = false;
  const messages = [];
  const form = {
    data: { date: "2026-03-04", customer: " Market ", amount: "12.50", paymentMethod: "Cash", signature: " Jane " },
    reportValidity: () => true,
    addEventListener(type, handler) { this[type] = handler; }
  };
  const context = vm.createContext({
    console: { error() {} },
    document: { addEventListener() {}, getElementById: () => form },
    localStorage: {
      getItem: () => null,
      setItem(key, value) {
        if (failWrite) throw new Error("storage unavailable");
        saved = JSON.parse(value);
      }
    },
    FormData: class { constructor(element) { return Object.entries(element.data); } },
    navigate() {}
  });
  const root = path.join(__dirname, "..", "js");
  vm.runInContext(fs.readFileSync(path.join(root, "storage.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(root, "receipts.js"), "utf8"), context);
  context.toast = (message) => messages.push(message);
  context.renderReceipts({ innerHTML: "" });
  const submit = () => form.submit({ preventDefault() {}, currentTarget: form });
  submit();
  assert.equal(saved.receipts.length, 1);
  assert.equal(saved.receipts[0].customer, "Market");
  assert.equal(saved.receipts[0].signature, "Jane");
  assert.equal(saved.receipts[0].amount, 12.5);
  form.data.signature = "  ";
  submit();
  assert.match(messages.at(-1), /signature/i);
  assert.equal(vm.runInContext("DB.receipts.length", context), 1);
  form.data.signature = "Jane";
  failWrite = true;
  submit();
  assert.match(messages.at(-1), /storage unavailable/);
  assert.equal(vm.runInContext("DB.receipts.length", context), 1);
  assert.equal(saved.receipts.length, 1);
});
