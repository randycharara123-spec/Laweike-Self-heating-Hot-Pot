function renderInvoices(container) {
  document.getElementById("topbarActions").innerHTML = `<button class="btn" id="addInvoiceBtn">New invoice</button>`;
  document.getElementById("addInvoiceBtn").addEventListener("click", () => editInvoice());
  container.innerHTML = `<div class="panel"><div class="panel-header"><h2>Invoices</h2><span class="badge badge-blue">${DB.invoices.length} records</span></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Number</th><th>Customer</th><th>Date</th><th>Status</th><th class="text-right">Total</th><th></th></tr></thead><tbody>
  ${DB.invoices.slice().reverse().map((i)=>`<tr><td><strong>${escapeHTML(i.number)}</strong></td><td>${escapeHTML(i.customer)}</td><td>${formatDate(i.date)}</td><td><span class="badge ${i.status==="Paid"?"badge-green":"badge-yellow"}">${escapeHTML(i.status)}</span></td><td class="text-right">${money(i.total)}</td><td class="text-right"><button class="btn btn-secondary btn-sm" onclick="printDocument('invoice', '${i.id}')">Print</button></td></tr>`).join("") || `<tr><td colspan="6" class="empty">No invoices yet</td></tr>`}
  </tbody></table></div></div></div>`;
}
function editInvoice() {
  openModal("New invoice", `
    <form id="invoiceForm" class="form-grid">
      <div class="field"><label>Invoice number</label><input name="number" value="INV-${1000+DB.invoices.length+1}" required></div>
      <div class="field"><label>Customer</label><input name="customer" list="customerNames" required><datalist id="customerNames">${DB.customers.map((c)=>`<option value="${escapeHTML(c.name)}">`).join("")}</datalist></div>
      <div class="field"><label>Date</label><input name="date" type="date" value="${now()}"></div>
      <div class="field"><label>Status</label><select name="status"><option>Draft</option><option>Sent</option><option>Paid</option></select></div>
      <div class="field"><label>Product</label><select name="product">${DB.products.map((p)=>`<option value="${p.id}">${escapeHTML(p.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Quantity</label><input name="qty" type="number" min="1" value="1"></div>
    </form>`, `<button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn" id="saveInvoiceBtn">Save invoice</button>`);
  document.getElementById("saveInvoiceBtn").addEventListener("click", () => {
    const form = document.getElementById("invoiceForm"); if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form)); const product = DB.products.find((p)=>p.id===data.product);
    const qty = Number(data.qty); if (!product || qty > product.stock) { toast("Insufficient stock", "error"); return; }
    product.stock -= qty;
    const invoice = { id: uid("INV"), number:data.number, customer:data.customer, date:data.date, status:data.status, items:[{name:product.name,qty,price:product.price}], total:qty*product.price };
    DB.invoices.push(invoice); saveDB(); closeModal(); navigate("invoices"); toast("Invoice saved", "success");
  });
}
