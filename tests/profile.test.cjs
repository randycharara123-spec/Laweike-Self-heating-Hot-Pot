const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");

test("profile page loads saved details and saves profile fields with derived initials", () => {
  const saved = new Map();
  const messages = [];
  const form = {
    values: { name: "Jordan Lee", email: "jordan@example.com", initials: "" },
    addEventListener(type, handler) { this[type] = handler; },
    reportValidity() { return true; }
  };
  class TestFormData {
    constructor(formElement) { this.entries = Object.entries(formElement.values); }
    [Symbol.iterator]() { return this.entries[Symbol.iterator](); }
  }
  const context = vm.createContext({
    console,
    FormData: TestFormData,
    localStorage: {
      getItem(key) { return saved.get(key) ?? null; },
      setItem(key, value) { saved.set(key, value); }
    },
    document: {
      addEventListener() {},
      querySelectorAll() { return []; },
      getElementById(id) { return id === "profileForm" ? form : null; }
    },
    window: { addEventListener() {} },
    location: { hash: "" },
    escapeHTML(value) { return String(value); },
    toast(message) { messages.push(message); }
  });
  vm.runInContext(source, context);

  const container = { innerHTML: "" };
  context.renderProfile(container);
  assert.match(container.innerHTML, /id="profileName"/);
  assert.equal(vm.runInContext("TAB_TITLES.profile", context), "Profile");

  let prevented = false;
  form.submit({ preventDefault() { prevented = true; } });

  assert.equal(prevented, true);
  assert.deepEqual(JSON.parse(saved.get("smart-stock-profile")), {
    name: "Jordan Lee",
    email: "jordan@example.com",
    initials: "JL"
  });
  assert.equal(messages.at(-1), "Profile saved");
  assert.match(container.innerHTML, />JL</);
});
