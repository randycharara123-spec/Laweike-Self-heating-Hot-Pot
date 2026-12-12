const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.join(__dirname, "..");

test("information links work before and after sign-in and lead back to the app", () => {
  const entryPoints = [
    fs.readFileSync(path.join(root, "js/auth.js"), "utf8"),
    fs.readFileSync(path.join(root, "index.html"), "utf8")
  ];
  for (const [file, label] of [
    ["privacy.html", "Privacy Policy"],
    ["terms.html", "Terms of Service"],
    ["support.html", "Support"],
    ["white-paper.html", "White Paper"]
  ]) {
    for (const source of entryPoints) {
      assert.ok(source.includes(`href="docs/${file}">${label}</a>`), `${label} link missing`);
    }
    const page = fs.readFileSync(path.join(root, "docs", file), "utf8");
    assert.match(page, /<main class="document-page">/);
    assert.match(page, /href="\.\.\/index\.html"/);
    assert.match(page, /<h1>/);
  }
});
