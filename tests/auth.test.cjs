const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../js/auth.js"), "utf8");

test("logging out clears only the demo session and returns to the entry screen", () => {
  const session = new Map([["supermart-demo-notice", "accepted"], ["unrelated", "value"]]);
  const local = new Map([["supermart-erp-db-v1", "saved data"]]);
  let destination;
  let screen;
  const enterButton = { addEventListener(type, handler) { this[type] = handler; } };
  const context = vm.createContext({
    console,
    sessionStorage: {
      getItem: (key) => session.get(key) ?? null,
      setItem: (key, value) => session.set(key, value),
      removeItem: (key) => session.delete(key)
    },
    localStorage: local,
    location: { href: "https://example.com/app/?mode=demo#invoices", hash: "#invoices", replace(url) { destination = url; } },
    document: {
      createElement() { return { remove() { this.removed = true; } }; },
      body: { appendChild(element) { screen = element; } },
      getElementById() { return enterButton; }
    },
    navigate(tab) { context.navigated = tab; }
  });
  vm.runInContext(source, context);

  assert.equal(context.initAuth(), true);
  context.logOut();
  assert.equal(session.has("supermart-demo-notice"), false);
  assert.equal(session.get("unrelated"), "value");
  assert.equal(local.get("supermart-erp-db-v1"), "saved data");
  assert.equal(destination, "https://example.com/app/?mode=demo");
  assert.equal(context.initAuth(), false);
  assert.match(screen.innerHTML, /does not authenticate users/);
  enterButton.click();
  assert.equal(session.get("supermart-demo-notice"), "accepted");
  assert.equal(screen.removed, true);
});

test("logout reports storage failure instead of claiming the session ended", () => {
  const errors = [];
  let redirected = false;
  const context = vm.createContext({
    console: { error() {} },
    sessionStorage: { removeItem() { throw new Error("storage unavailable"); } },
    location: { replace() { redirected = true; } },
    toast(message, type) { errors.push({ message, type }); }
  });
  vm.runInContext(source, context);
  context.logOut();
  assert.equal(redirected, false);
  assert.match(errors[0].message, /storage unavailable/);
  assert.equal(errors[0].type, "error");
});
