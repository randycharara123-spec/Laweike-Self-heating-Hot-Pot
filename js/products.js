function renderProducts(container) {
  const actions = document.getElementById("topbarActions");
  actions.innerHTML = `<button class="btn" id="addProductBtn">Add product</button>`;
  document.getElementById("addProductBtn").addEventListener("click", () => editProduct());
  container.innerHTML = `
    <div class="panel">
      <div class="panel-header"><h2>Product catalogue</h2><span class="badge badge-blue">${DB.products.length} products</span></div>
      <div class="panel-body">
        <div class="search-row"><input id="productSearch" placeholder="Search name or SKU"></div>
        <div class="table-wrap"><table><thead><tr><th>SKU</th><th>Name</th><th>Category</th><th>Location</th><th class="text-right">Cost</th><th class="text-right">Price</th><th class="text-right">Stock</th><th></th></tr></thead>
        <tbody id="productRows">${productRows()}</tbody></table></div>
      </div>
    </div>`;
  document.getElementById("productSearch").addEventListener("input", (event) => {
    document.getElementById("productRows").innerHTML = productRows(event.target.value);
  });
}
function productRows(query = "") {
  const term = query.toLowerCase();
  const items = DB.products.filter((p) => `${p.name} ${p.sku} ${p.category}`.toLowerCase().includes(term));
  return items.map((p) => `
    <tr><td>${escapeHTML(p.sku)}</td><td><strong>${escapeHTML(p.name)}</strong></td><td>${escapeHTML(p.category)}</td><td>${escapeHTML(p.location || "Unassigned")}</td>
    <td class="text-right">${money(p.cost)}</td><td class="text-right">${money(p.price)}</td>
    <td class="text-right">${p.stock}</td><td class="text-right">
      <button class="btn btn-secondary btn-sm" data-edit-product="${escapeHTML(p.id)}">Edit</button>
      <button class="btn btn-danger btn-sm" data-delete-product="${escapeHTML(p.id)}">Delete</button>
    </td></tr>`).join("") || `<tr><td colspan="8" class="empty">No products found</td></tr>`;
}
document.addEventListener("click", (event) => {
  const edit = event.target.closest("[data-edit-product]");
  const remove = event.target.closest("[data-delete-product]");
  if (edit) editProduct(DB.products.find((p) => p.id === edit.dataset.editProduct));
  if (remove) {
    const product = DB.products.find((p) => p.id === remove.dataset.deleteProduct);
    if (confirm(`Delete ${product.name}?`)) {
      DB.products = DB.products.filter((p) => p.id !== product.id);
      saveDB(); navigate("products"); toast("Product deleted", "success");
    }
  }
});
function editProduct(product) {
  const p = product || { sku: "", name: "", category: "General", cost: 0, price: 0, stock: 0, reorder: 5 };
  openModal(product ? "Edit product" : "Add product", `
    <form id="productForm" class="form-grid">
      <div class="field"><label>SKU</label><input name="sku" required value="${escapeHTML(p.sku)}"></div>
      <div class="field"><label>Name</label><input name="name" required value="${escapeHTML(p.name)}"></div>
      <div class="field"><label>Category</label><input name="category" required value="${escapeHTML(p.category)}"></div>
      <div class="field"><label for="productLocation">Location</label><select id="productLocation" name="location" ${product && !p.location ? "" : "required"}>
        <option value="" ${p.location ? "disabled" : "selected"}>${product && !p.location ? "Unassigned" : "Select location"}</option>
        ${PRODUCT_LOCATIONS.map((location) => `<option value="${location}" ${p.location === location ? "selected" : ""}>${location}</option>`).join("")}
      </select></div>
      <div class="field"><label>Reorder level</label><input name="reorder" type="number" min="0" value="${p.reorder}"></div>
      <div class="field"><label>Cost</label><input name="cost" type="number" min="0" step=".01" value="${p.cost}"></div>
      <div class="field"><label>Price</label><input name="price" type="number" min="0" step=".01" value="${p.price}"></div>
      <div class="field"><label>Opening stock</label><input name="stock" type="number" min="0" value="${p.stock}"></div>
    </form>`,
    `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" id="saveProductBtn">Save</button>`);
  document.getElementById("saveProductBtn").addEventListener("click", () => {
    const form = document.getElementById("productForm");
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    data.cost = Number(data.cost); data.price = Number(data.price); data.stock = Number(data.stock); data.reorder = Number(data.reorder);
    data.sku = data.sku.trim();
    data.name = data.name.trim();
    data.category = data.category.trim();
    if (!data.sku || !data.name || !data.category) {
      toast("SKU, name, and category are required.", "error");
      return;
    }
    if (DB.products.some((item) => item.id !== product?.id && item.sku.toLowerCase() === data.sku.toLowerCase())) {
      toast("That SKU is already in use.", "error");
      return;
    }
    if (product) Object.assign(product, data);
    else DB.products.push({ id: uid("P"), ...data });
    saveDB(); closeModal(); navigate("products"); toast("Product saved", "success");
  });
}
