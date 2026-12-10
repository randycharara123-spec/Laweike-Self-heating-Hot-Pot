function renderWarehouse(container) {
  const actions = document.getElementById("topbarActions");
  actions.innerHTML = `<button class="btn" id="stockMoveBtn">Record movement</button>`;
  document.getElementById("stockMoveBtn").addEventListener("click", showStockMove);
  const low = DB.products.filter((p) => p.stock <= p.reorder);
  container.innerHTML = `
    <div class="cards-grid">
      <div class="card"><div class="card-label">Stock value</div><div class="card-value">${money(DB.products.reduce((s,p)=>s+p.stock*p.cost,0))}</div></div>
      <div class="card"><div class="card-label">Units</div><div class="card-value">${DB.products.reduce((s,p)=>s+p.stock,0)}</div></div>
      <div class="card"><div class="card-label">Low stock</div><div class="card-value ${low.length ? "negative" : ""}">${low.length}</div></div>
    </div>
    <div class="two-col">
      <div class="panel"><div class="panel-header"><h2>Stock levels</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Product</th><th class="text-right">Available</th><th>Status</th></tr></thead><tbody>
      ${DB.products.map((p)=>`<tr><td>${escapeHTML(p.name)}</td><td class="text-right">${p.stock}</td><td><span class="badge ${p.stock<=p.reorder?"badge-red":"badge-green"}">${p.stock<=p.reorder?"Reorder":"In stock"}</span></td></tr>`).join("")}
      </tbody></table></div></div></div>
      <div class="panel"><div class="panel-header"><h2>Recent movements</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Date</th><th>Product</th><th>Type</th><th class="text-right">Qty</th></tr></thead><tbody>
      ${DB.stockMoves.slice().reverse().slice(0,10).map((m)=>`<tr><td>${formatDate(m.date)}</td><td>${escapeHTML(m.product)}</td><td>${escapeHTML(m.type)}</td><td class="text-right">${m.qty}</td></tr>`).join("") || `<tr><td colspan="4" class="empty">No movements yet</td></tr>`}
      </tbody></table></div></div></div>
    </div>`;
}
function showStockMove() {
  openModal("Record stock movement", `
    <form id="stockForm" class="form-grid">
      <div class="field"><label>Product</label><select name="product">${DB.products.map((p)=>`<option value="${p.id}">${escapeHTML(p.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Movement</label><select name="type"><option>Stock in</option><option>Stock out</option><option>Adjustment</option></select></div>
      <div class="field full"><label>Quantity</label><input name="qty" type="number" min="1" value="1" required></div>
    </form>`, `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn" id="saveMoveBtn">Save</button>`);
  document.getElementById("saveMoveBtn").addEventListener("click", () => {
    const form = document.getElementById("stockForm");
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form)); const product = DB.products.find((p)=>p.id===data.product);
    const qty = Number(data.qty); product.stock = data.type === "Stock out" ? Math.max(0, product.stock-qty) : product.stock+qty;
    DB.stockMoves.push({ id: uid("SM"), date: now(), product: product.name, type: data.type, qty });
    saveDB(); closeModal(); navigate("warehouse"); toast("Stock movement saved", "success");
  });
}
