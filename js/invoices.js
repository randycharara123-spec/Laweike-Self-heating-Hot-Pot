function renderInvoices(container) {
  document.getElementById("topbarActions").innerHTML = `<button class="btn" id="addInvoiceBtn">New invoice</button>`;
  document.getElementById("addInvoiceBtn").addEventListener("click", editInvoice);
  container.innerHTML = `
    <div class="panel"><div class="panel-header"><h2>Invoices</h2><span class="badge badge-blue">${DB.invoices.length} records</span></div>
      <div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Number</th><th>Customer</th><th>Date</th><th>Status</th><th class="text-right">Total</th><th></th></tr></thead>
      <tbody>${DB.invoices.slice().reverse().map((invoice) => `
        <tr><td><strong>${escapeHTML(invoice.number)}</strong></td><td>${escapeHTML(invoice.customer)}</td><td>${formatDate(invoice.date)}</td>
        <td><span class="badge ${invoice.status === "Paid" ? "badge-green" : "badge-yellow"}">${escapeHTML(invoice.status)}</span></td>
        <td class="text-right">${money(invoice.total)}</td><td class="text-right">
        <button class="btn btn-secondary btn-sm" data-print-invoice="${escapeHTML(invoice.id)}">Print</button></td></tr>`).join("") ||
        `<tr><td colspan="6" class="empty">No invoices yet</td></tr>`}</tbody></table></div></div>
    </div>`;
  container.querySelectorAll("[data-print-invoice]").forEach((button) => {
    button.addEventListener("click", () => printDocument("invoice", button.dataset.printInvoice));
  });
}

function editInvoice() {
  if (!DB.products.length) {
    toast("Add a product before creating an invoice.", "error");
    return;
  }
  openModal("New invoice", `
    <form id="invoiceForm" class="form-grid">
      <div class="field"><label for="invoiceNumber">Invoice number</label><input id="invoiceNumber" name="number" value="${nextDocumentNumber("INV", DB.invoices)}" required></div>
      <div class="field"><label for="invoiceCustomer">Customer</label><input id="invoiceCustomer" name="customer" list="customerNames" required>
        <datalist id="customerNames">${DB.customers.map((customer) => `<option value="${escapeHTML(customer.name)}">`).join("")}</datalist></div>
      <div class="field"><label for="invoiceDate">Date</label><input id="invoiceDate" name="date" type="date" value="${now()}" required></div>
      <div class="field"><label for="invoiceStatus">Status</label><select id="invoiceStatus" name="status"><option>Draft</option><option>Sent</option><option>Paid</option></select></div>
      <div class="field"><label for="invoiceProduct">Product</label><select id="invoiceProduct" name="product">${DB.products.map((product) => `<option value="${escapeHTML(product.id)}">${escapeHTML(product.name)}</option>`).join("")}</select></div>
      <div class="field"><label for="invoiceQty">Quantity</label><input id="invoiceQty" name="qty" type="number" min="1" step="1" value="1" required></div>
      <p class="field full">Draft invoices do not affect stock. Sent and paid invoices deduct stock when saved.</p>
    </form>`,
    `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" id="saveInvoiceBtn">Save invoice</button>`);
  document.getElementById("saveInvoiceBtn").addEventListener("click", () => {
    const form = document.getElementById("invoiceForm");
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    const number = data.number.trim();
    const customer = data.customer.trim();
    if (!number || !customer) {
      toast("Invoice number and customer are required.", "error");
      return;
    }
    if (DB.invoices.some((invoice) => invoice.number.trim().toLowerCase() === number.toLowerCase())) {
      toast("That invoice number is already in use.", "error");
      return;
    }
    const product = DB.products.find((item) => item.id === data.product);
    const qty = Number(data.qty);
    if (!product || !Number.isSafeInteger(qty) || qty < 1) {
      toast("Choose a valid product and whole-number quantity.", "error");
      return;
    }
    const invoice = {
      id: uid("INV"), number, customer, date: data.date, status: data.status,
      items: [{ productId: product.id, name: product.name, qty, price: product.price, cost: product.cost }],
      total: qty * product.price
    };
    if (data.status !== "Draft") {
      try {
        recordStockMovement(product, "Invoice", qty, data.date);
      } catch (error) {
        toast(error.message, "error");
        return;
      }
    }
    if (!DB.customers.some((item) => item.name.trim().toLowerCase() === customer.toLowerCase())) {
      DB.customers.push({ id: uid("C"), name: customer, email: "", phone: "", balance: 0 });
    }
    DB.invoices.push(invoice);
    saveDB();
    closeModal();
    navigate("invoices");
    toast("Invoice saved", "success");
  });
}
