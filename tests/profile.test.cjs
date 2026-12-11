const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");

function setup(initial) {
  const saved = new Map(initial ? [["smart-stock-profile", JSON.stringify(initial)]] : []);
  const messages = [];
  const readers = [];
  const elements = {};
  function element() {
    return {
      files: [], children: [], value: "",
      setAttribute(name, value) { this[name] = value; },
      addEventListener(type, handler) { this[type] = handler; },
      replaceChildren() { this.children = []; this.textContent = ""; },
      appendChild(child) { this.children.push(child); }
    };
  }
  const form = element();
  form.values = {
    name: " Jordan Lee ", email: " jordan@example.com ", phone: " 555-0101 ",
    jobTitle: " Manager ", staffId: " S-7 ", branch: " North ",
    workSchedule: " Mon-Fri ", shiftNotes: " Close register "
  };
  form.reportValidity = () => true;
  elements.profileForm = form;
  elements.profilePhoto = element();
  elements.profilePhoto.click = () => { elements.profilePhoto.clicked = true; };
  elements.profileAvatarPreview = element();
  class TestFormData {
    constructor(formElement) { this.entries = Object.entries(formElement.values); }
    [Symbol.iterator]() { return this.entries[Symbol.iterator](); }
  }
  class TestFileReader {
    constructor() { readers.push(this); }
    readAsDataURL(file) { this.file = file; }
  }
  const context = vm.createContext({
    console, FormData: TestFormData, FileReader: TestFileReader,
    localStorage: {
      getItem(key) { return saved.get(key) ?? null; },
      setItem(key, value) { saved.set(key, value); }
    },
    document: {
      addEventListener() {},
      querySelectorAll() { return []; },
      getElementById(id) { return elements[id]; },
      createElement() { return element(); }
    },
    window: { addEventListener() {} }, location: { hash: "" },
    escapeHTML(value) {
      return String(value).replace(/[&<>"']/g, (c) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
      })[c]);
    },
    toast(message, type) { messages.push({ message, type }); }
  });
  vm.runInContext(source, context);
  const container = { innerHTML: "" };
  const render = () => context.renderProfile(container);
  const submit = () => form.submit({ preventDefault() {} });
  return { saved, messages, readers, elements, container, render, submit, form };
}

test("saves all profile fields and photo and reloads them", () => {
  const app = setup({ name: "Old name", email: "old@example.com", initials: "OL" });
  app.render();
  assert.match(app.container.innerHTML, /value="Old name"/);
  assert.doesNotMatch(app.container.innerHTML, /profileInitials/);
  assert.match(app.container.innerHTML, /<button[^>]+id="profileAvatarPreview"[^>]+aria-label="Change profile photo"/);
  assert.match(app.container.innerHTML, /<input id="profilePhoto"[^>]+hidden/);
  assert.doesNotMatch(app.container.innerHTML, /removeProfilePhoto/);
  app.elements.profileAvatarPreview.click();
  assert.equal(app.elements.profilePhoto.clicked, true);
  app.elements.profilePhoto.files = [{ type: "image/png", size: 12 }];
  app.elements.profilePhoto.change();
  app.submit();
  assert.equal(app.saved.get("smart-stock-profile").includes("Old name"), true);
  assert.match(app.messages.at(-1).message, /wait/);
  app.readers[0].result = "data:image/png;base64,YQ==";
  app.readers[0].onload();
  assert.equal(app.elements.profileAvatarPreview.children[0].src, app.readers[0].result);
  app.submit();
  assert.deepEqual(JSON.parse(app.saved.get("smart-stock-profile")), {
    name: "Jordan Lee", email: "jordan@example.com", phone: "555-0101",
    jobTitle: "Manager", staffId: "S-7", branch: "North", workSchedule: "Mon-Fri",
    shiftNotes: "Close register", photo: "data:image/png;base64,YQ==", initials: "OL"
  });
  assert.match(app.container.innerHTML, /value="S-7"/);
  assert.match(app.container.innerHTML, />Close register<\/textarea>/);
  assert.equal(app.elements.profileAvatarPreview.children[0].src, app.readers[0].result);
  assert.equal(app.messages.at(-1).message, "Profile saved");
});

test("rejects invalid photos, handles read errors and ignores older photo reads", () => {
  const app = setup({ name: "Jordan", photo: "data:image/jpeg;base64,Yg==" });
  app.render();
  app.elements.profilePhoto.files = [{ type: "image/svg+xml", size: 1 }];
  app.elements.profilePhoto.change();
  assert.match(app.messages.at(-1).message, /Choose/);
  app.elements.profilePhoto.files = [{ type: "image/png", size: 1024 * 1024 + 1 }];
  app.elements.profilePhoto.change();
  assert.match(app.messages.at(-1).message, /Choose/);
  app.elements.profilePhoto.files = [{ type: "image/png", size: 1 }];
  app.elements.profilePhoto.change();
  app.readers[0].onerror();
  assert.match(app.messages.at(-1).message, /Could not read/);
  app.elements.profilePhoto.change();
  app.elements.profilePhoto.change();
  app.readers[1].result = "data:image/png;base64,YQ==";
  app.readers[1].onload();
  app.readers[2].result = "data:image/png;base64,Yw==";
  app.readers[2].onload();
  app.submit();
  assert.equal(JSON.parse(app.saved.get("smart-stock-profile")).photo, "data:image/png;base64,Yw==");
  assert.equal(app.elements.profileAvatarPreview.children[0].src, "data:image/png;base64,Yw==");
});
