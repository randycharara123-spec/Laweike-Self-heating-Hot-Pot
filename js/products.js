function renderProducts(container) {
  container.innerHTML = `
    <div class="panel">
      <div class="panel-header"><h2 data-i18n="Product catalogue">Product catalogue</h2><span class="badge badge-blue" data-i18n="{{count}} products" data-i18n-param-count="${DB.products.length}">${DB.products.length} products</span></div>
      <div class="panel-body">
        <div class="search-toolbar"><button class="btn compact-action" id="addProductBtn" title="Add product" data-i18n-title="Add product"><span aria-hidden="true">+</span><span class="compact-action-label" data-i18n="Add product">Add product</span></button><div class="search-row"><input id="productSearch" type="search" placeholder="Search products or barcode" data-i18n-placeholder="Search products or barcode" aria-label="Search products or barcode" data-i18n-aria-label="Search products or barcode">
          <button type="button" class="btn btn-secondary" id="scanSearchBarcode" aria-label="Scan barcode with camera" data-i18n-aria-label="Scan barcode with camera" title="Scan barcode with camera" data-i18n-title="Scan barcode with camera">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M2 4h2v16H2zm3 0h1v16H5zm3 0h3v16H8zm4 0h1v16h-1zm3 0h2v16h-2zm3 0h1v16h-1zm2 0h2v16h-2z"/></svg>
          </button>
        </div></div>
        <div class="hidden search-scanner" id="searchBarcodeScanner">
          <video id="searchBarcodeVideo" playsinline muted aria-label="Camera barcode preview" data-i18n-aria-label="Camera barcode preview"></video>
          <p id="searchBarcodeStatus" class="muted" role="status" data-i18n-live></p>
          <button type="button" class="btn btn-secondary btn-sm" id="stopSearchBarcodeScanner" data-i18n="Close scanner">Close scanner</button>
        </div>
        <div class="table-wrap"><table><thead><tr><th data-i18n="Name">Name</th><th data-i18n="Barcode">Barcode</th><th data-i18n="Category">Category</th><th data-i18n="Location">Location</th><th class="text-right" data-i18n="Cost">Cost</th><th class="text-right" data-i18n="Price">Price</th><th class="text-right" data-i18n="Stock">Stock</th><th></th></tr></thead>
        <tbody id="productRows">${productRows()}</tbody></table></div>
      </div>
    </div>`;
  document.getElementById("addProductBtn").addEventListener("click", () => editProduct());
  document.getElementById("productSearch").addEventListener("input", (event) => {
    document.getElementById("productRows").innerHTML = productRows(event.target.value);
  });
  setupProductBarcodeScanner(container.querySelector(".panel"), true);
}
function productRows(query = "") {
  const term = query.trim().toLowerCase();
  const items = DB.products.filter((p) => [p.name, p.sku, p.category, p.barcode || ""].some((value) => value.toLowerCase().includes(term)));
  return items.map((p) => `
    <tr><td><strong>${escapeHTML(p.name)}</strong></td><td>${escapeHTML(p.barcode || "")}</td><td>${escapeHTML(p.category)}</td><td data-i18n="${escapeHTML(p.location || "Unassigned")}">${escapeHTML(p.location || "Unassigned")}</td>
    <td class="text-right">${money(p.cost)}</td><td class="text-right">${money(p.price)}</td>
    <td class="text-right">${p.stock}</td><td class="text-right">
      <button class="btn btn-secondary btn-sm" data-edit-product="${escapeHTML(p.id)}" data-i18n="Edit">Edit</button>
      <button class="btn btn-danger btn-sm" data-delete-product="${escapeHTML(p.id)}" data-i18n="Delete">Delete</button>
    </td></tr>`).join("") || `<tr><td colspan="8" class="empty" data-i18n="No products found">No products found</td></tr>`;
}
document.addEventListener("click", (event) => {
  const edit = event.target.closest("[data-edit-product]");
  const remove = event.target.closest("[data-delete-product]");
  if (edit) editProduct(DB.products.find((p) => p.id === edit.dataset.editProduct));
  if (remove) {
    const product = DB.products.find((p) => p.id === remove.dataset.deleteProduct);
    if (confirm(typeof uiTranslate === "function" ? uiTranslate("Delete {{name}}?", { name: product.name }) : `Delete ${product.name}?`)) {
      DB.products = DB.products.filter((p) => p.id !== product.id);
      saveDB(); navigate("products"); toast("Product deleted", "success");
    }
  }
});
function editProduct(product) {
  const p = product || { name: "", category: "", cost: 0, price: 0, stock: 0, reorder: 5 };
  const categories = ["Pieces", "Carton", "Pack"];
  openModal(product ? "Edit product" : "Add product", `
    <form id="productForm" class="form-grid">
      <div class="field"><label data-i18n="Name">Name</label><input name="name" required value="${escapeHTML(p.name)}"></div>
      <div class="field"><label for="productBarcode" data-i18n="Barcode">Barcode</label><div class="barcode-input">
        <input id="productBarcode" name="barcode" value="${escapeHTML(p.barcode || "")}">
        <button type="button" class="btn btn-secondary" id="scanProductBarcode" aria-label="Scan barcode with camera" data-i18n-aria-label="Scan barcode with camera" title="Scan barcode with camera" data-i18n-title="Scan barcode with camera">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M2 4h2v16H2zm3 0h1v16H5zm3 0h3v16H8zm4 0h1v16h-1zm3 0h2v16h-2zm3 0h1v16h-1zm2 0h2v16h-2z"/></svg>
        </button>
      </div></div>
      <div class="field full" id="productBarcodeMatches" aria-live="polite"></div>
      <div class="field full hidden" id="barcodeScanner">
        <video id="barcodeVideo" playsinline muted aria-label="Camera barcode preview" data-i18n-aria-label="Camera barcode preview"></video>
        <p id="barcodeStatus" class="muted" role="status" data-i18n-live></p>
        <div><button type="button" class="btn btn-secondary btn-sm" id="stopBarcodeScanner" data-i18n="Close scanner">Close scanner</button></div>
      </div>
      <div class="field"><label for="productCategory" data-i18n="Category">Category</label><select id="productCategory" name="category" required>
        <option value="" ${p.category ? "disabled" : "selected"} data-i18n="Select category">Select category</option>
        ${product && p.category && !categories.includes(p.category) ? `<option value="${escapeHTML(p.category)}" selected>${escapeHTML(p.category)}</option>` : ""}
        ${categories.map((category) => `<option value="${category}" ${p.category === category ? "selected" : ""} data-i18n="${category}">${category}</option>`).join("")}
      </select></div>
      <div class="field"><label for="productLocation" data-i18n="Location">Location</label><select id="productLocation" name="location" ${product && !p.location ? "" : "required"}>
        <option value="" ${p.location ? "disabled" : "selected"} data-i18n="${product && !p.location ? "Unassigned" : "Select location"}">${product && !p.location ? "Unassigned" : "Select location"}</option>
        ${PRODUCT_LOCATIONS.map((location) => `<option value="${location}" ${p.location === location ? "selected" : ""} data-i18n="${location}">${location}</option>`).join("")}
      </select></div>
      <div class="field"><label data-i18n="Reorder level">Reorder level</label><input name="reorder" type="number" min="0" value="${p.reorder}"></div>
      <div class="field"><label for="productCost" data-i18n="Cost price">Cost price</label><input id="productCost" name="cost" type="number" min="0" step=".01" value="${p.cost}" required></div>
      <div class="field"><label data-i18n="Standard price">Standard price</label><input name="price" type="number" min="0" step=".01" value="${p.price}"></div>
      <div class="field"><label for="productPriceA" data-i18n="Price A">Price A</label><input id="productPriceA" name="priceA" type="number" min="0" step=".01" value="${p.priceA ?? ""}"></div>
      <div class="field"><label for="productPriceB" data-i18n="Price B">Price B</label><input id="productPriceB" name="priceB" type="number" min="0" step=".01" value="${p.priceB ?? ""}"></div>
      <div class="field"><label for="productPriceC" data-i18n="Price C">Price C</label><input id="productPriceC" name="priceC" type="number" min="0" step=".01" value="${p.priceC ?? ""}"></div>
      <div class="field"><label for="productRetailPrice" data-i18n="Retail Price">Retail Price</label><input id="productRetailPrice" name="retailPrice" type="number" min="0" step=".01" value="${p.retailPrice ?? ""}"></div>
      <div class="field full"><label for="productDescription" data-i18n="Description">Description</label><textarea id="productDescription" name="description">${escapeHTML(p.description || "")}</textarea></div>
      <div class="field"><label for="productPackType" data-i18n="Pack type">Pack type</label><input id="productPackType" name="packType" value="${escapeHTML(p.packType || "")}"></div>
      <div class="field"><label for="productPackSize" data-i18n="Pack size (units)">Pack size (units)</label><input id="productPackSize" name="packSize" type="number" min="1" step="1" value="${p.packSize ?? ""}"></div>
      <div class="field"><label for="productBoxCost" data-i18n="Box cost">Box cost</label><input id="productBoxCost" name="boxCost" type="number" min="0" step=".01" value="${p.boxCost ?? ""}"></div>
      <div class="field full"><label data-i18n="Additional price tiers">Additional price tiers</label>
        <div id="productPriceTiers">${(p.priceTiers || []).map(productPriceTierRow).join("")}</div>
        <div><button type="button" class="btn btn-secondary btn-sm" id="addProductPriceTier" data-i18n="Add price tier">Add price tier</button></div>
      </div>
    </form>`,
    `<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button><button class="btn" id="saveProductBtn" data-i18n="Save">Save</button>`);
  const form = document.getElementById("productForm");
  const tiers = document.getElementById("productPriceTiers");
  const barcode = document.getElementById("productBarcode");
  const matches = document.getElementById("productBarcodeMatches");
  barcode.addEventListener("input", () => {
    const value = barcode.value.trim();
    const found = value ? DB.products.filter((item) => item.id !== product?.id && item.barcode?.trim() === value) : [];
    matches.innerHTML = found.map((item) => `<button type="button" class="btn btn-secondary btn-sm" data-barcode-product="${escapeHTML(item.id)}"><span data-i18n="Open existing product">Open existing product</span>: ${escapeHTML(item.name)}</button>`).join("");
  });
  barcode.addEventListener("keydown", (event) => {
    if (event.key === "Enter") event.preventDefault();
  });
  matches.addEventListener("click", (event) => {
    const button = event.target.closest("[data-barcode-product]");
    if (!button) return;
    const match = DB.products.find((item) => item.id === button.dataset.barcodeProduct);
    if (!match) { toast("Product not found.", "error"); return; }
    if (confirm(uiTranslate("Discard current product form and open the existing product?"))) editProduct(match);
  });
  document.getElementById("addProductPriceTier").addEventListener("click", () => {
    tiers.insertAdjacentHTML("beforeend", productPriceTierRow());
    tiers.lastElementChild.querySelector(".tier-name").focus();
  });
  tiers.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-remove-tier]");
    if (remove) remove.closest(".product-price-tier").remove();
  });
  setupProductBarcodeScanner(form);
  document.getElementById("saveProductBtn").addEventListener("click", () => {
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    data.cost = Number(data.cost); data.price = Number(data.price); data.reorder = Number(data.reorder);
    if (product) delete data.stock;
    else data.stock = 0;
    for (const field of ["priceA", "priceB", "priceC", "retailPrice"]) {
      data[field] = data[field] === "" ? null : Number(data[field]);
    }
    data.packSize = data.packSize === "" ? null : Number(data.packSize);
    data.boxCost = data.boxCost === "" ? null : Number(data.boxCost);
    data.barcode = data.barcode.trim(); data.description = data.description.trim(); data.packType = data.packType.trim();
    data.priceTiers = Array.from(tiers.querySelectorAll(".product-price-tier"), (row) => ({
      name: row.querySelector(".tier-name").value.trim(), price: Number(row.querySelector(".tier-price").value)
    }));
    data.name = data.name.trim();
    data.category = data.category.trim();
    if (!data.name || !data.category) {
      toast("Name and category are required.", "error");
      return;
    }
    if (!categories.includes(data.category) && (!product || data.category !== product.category)) {
      toast("Choose a valid product category.", "error");
      return;
    }
    const tierNames = data.priceTiers.map((tier) => tier.name.toLowerCase());
    if (tierNames.some((name) => !name) || new Set(tierNames).size !== tierNames.length) {
      toast("Price tier names must be nonempty and unique.", "error");
      return;
    }
    const previous = DB;
    DB = { ...DB, products: product
      ? DB.products.map((item) => item.id === product.id ? { ...item, ...data } : item)
      : [...DB.products, { id: uid("P"), ...data }] };
    try {
      saveDB();
    } catch (error) {
      DB = previous;
      return;
    }
    closeModal(); navigate("products"); toast("Product saved", "success");
  });
}

function productPriceTierRow(tier = { name: "", price: "" }) {
  return `<div class="product-price-tier">
    <input class="tier-name" aria-label="Price tier name" data-i18n-aria-label="Price tier name" placeholder="Tier name" data-i18n-placeholder="Tier name" required value="${escapeHTML(tier.name)}">
    <input class="tier-price" aria-label="Price tier amount" data-i18n-aria-label="Price tier amount" placeholder="Price" data-i18n-placeholder="Price" type="number" min="0" step=".01" required value="${escapeHTML(tier.price)}">
    <button type="button" class="btn btn-secondary btn-sm" data-remove-tier aria-label="Remove price tier" data-i18n-aria-label="Remove price tier" data-i18n="Remove">Remove</button>
  </div>`;
}
