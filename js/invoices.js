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

function invoiceTotals(items, discountRate, taxRate) {
  const itemsCents = items.reduce((sum, item) => sum + Math.round(item.price * 100) * item.qty, 0);
  const discountCents = Math.round(itemsCents * discountRate / 100);
  const taxCents = Math.round((itemsCents - discountCents) * taxRate / 100);
  return { itemsTotal: itemsCents / 100, discount: discountCents / 100,
    tax: taxCents / 100, total: (itemsCents - discountCents + taxCents) / 100 };
}

function invoiceStockQuantities(lines) {
  const quantities = new Map();
  lines.forEach(({ product, qty }) => quantities.set(product.id, (quantities.get(product.id) || 0) + qty));
  for (const [id, qty] of quantities) {
    const product = lines.find((line) => line.product.id === id).product;
    if (!Number.isSafeInteger(qty) || qty > product.stock) {
      throw new Error("The combined quantity for a product cannot exceed available stock.");
    }
  }
  return quantities;
}

function editInvoice() {
  if (!DB.products.length) {
    toast("Add a product before creating an invoice.", "error");
    return;
  }
  openModal("New invoice", `
    <form id="invoiceForm">
      <section class="invoice-section invoice-details" aria-labelledby="invoiceHeaderTitle">
        <h3 id="invoiceHeaderTitle">Invoice details</h3>
        <div class="form-grid form-grid-3">
          <div class="field"><label for="invoiceCustomer">Customer</label><input id="invoiceCustomer" name="customer" list="customerNames" required>
            <datalist id="customerNames">${DB.customers.map((customer) => `<option value="${escapeHTML(customer.name)}">`).join("")}</datalist></div>
          <div class="field"><label for="invoiceCustomerEmail">Customer email</label><input id="invoiceCustomerEmail" name="customerEmail" type="email"></div>
          <div class="field"><label for="invoiceCustomerPhone">Customer phone</label><input id="invoiceCustomerPhone" name="customerPhone" type="tel"></div>
          <div class="field"><label for="invoiceNumber">Invoice number</label><input id="invoiceNumber" name="number" value="${nextDocumentNumber("INV", DB.invoices)}" required></div>
          <div class="field"><label for="invoiceCurrency">Currency</label><select id="invoiceCurrency" name="currency"><option value="USD">USD</option></select></div>
          <div class="field"><label for="invoicePriceType">Price type</label><select id="invoicePriceType" name="priceType"><option>Standard</option></select></div>
          <div class="field"><label for="invoiceDate">Date</label><input id="invoiceDate" name="date" type="date" value="${now()}" required></div>
          <div class="field"><label for="invoiceDueDate">Due date</label><input id="invoiceDueDate" name="dueDate" type="date"></div>
          <div class="field"><label for="invoiceStatus">Status</label><select id="invoiceStatus" name="status"><option>Draft</option><option>Sent</option><option>Paid</option></select></div>
        </div>
      </section>
      <section class="invoice-section" aria-labelledby="invoiceItemsTitle">
        <h3 id="invoiceItemsTitle">Items</h3>
        <div class="table-wrap"><table class="invoice-items"><thead><tr><th>Line</th><th>Barcode</th><th>Description</th><th>Pack</th><th>Quantity</th><th>Price</th><th>Total Win</th><th>Warehouse</th><th>All Quant</th><th>Total</th><th>Win Percentage</th><th><span class="sr-only">Remove line</span></th></tr></thead>
          <tbody id="invoiceRows"></tbody></table></div>
        <button type="button" class="btn btn-secondary btn-sm" id="addInvoiceLine">Add item</button>
        <p class="muted">Invoice lines do not use product barcodes or pack details. All Quant is the current stock in the single inventory pool. Win is before invoice-level discount and tax.</p>
        <p class="muted">Draft invoices do not affect stock. Sent and paid invoices deduct stock when saved.</p>
      </section>
      <section class="invoice-section" aria-labelledby="invoiceSummaryTitle">
        <h3 id="invoiceSummaryTitle">Summary</h3>
        <div class="form-grid">
          <div class="field"><label>Items Total</label><strong id="invoiceItemsTotal"></strong></div>
          <div class="field"><label for="invoiceDiscount">Discount (%)</label><input id="invoiceDiscount" name="discountRate" type="number" min="0" max="100" step=".01" value="0" required><span id="invoiceDiscountAmount"></span></div>
          <div class="field"><label for="invoiceTax">Tax (%)</label><input id="invoiceTax" name="taxRate" type="number" min="0" max="100" step=".01" value="0" required><span id="invoiceTaxAmount"></span></div>
          <div class="field"><label>Invoice total</label><strong id="invoiceTotal"></strong></div>
        </div>
        <p class="muted">Discount is applied first; tax is calculated on the discounted total.</p>
      </section>
    </form>`,
    `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" id="saveInvoiceBtn">Save invoice</button>`);

  const form = document.getElementById("invoiceForm");
  const rows = document.getElementById("invoiceRows");
  const items = () => Array.from(rows.querySelectorAll("tr")).map((row) => {
    const product = DB.products.find((item) => item.id === row.querySelector(".invoice-product").value);
    return { product, qty: Number(row.querySelector(".invoice-qty").value), price: Number(row.querySelector(".invoice-price").value) };
  });
  const update = () => {
    const lines = items();
    rows.querySelectorAll("tr").forEach((row, index) => {
      const { product, qty, price } = lines[index];
      row.querySelector(".invoice-line-number").textContent = index + 1;
      const valid = product && Number.isSafeInteger(qty) && qty > 0 && Number.isFinite(price) && price >= 0;
      const total = valid ? Math.round(price * 100) * qty / 100 : 0;
      const win = valid ? Math.round((price - product.cost) * qty * 100) / 100 : 0;
      row.querySelector(".invoice-stock").textContent = product ? product.stock : "—";
      row.querySelector(".invoice-line-total").textContent = valid ? money(total) : "—";
      row.querySelector(".invoice-win").textContent = valid ? money(win) : "—";
      row.querySelector(".invoice-win-percent").textContent = valid && total ? `${(win / total * 100).toFixed(2)}%` : "—";
      row.querySelector(".invoice-remove").disabled = lines.length === 1;
    });
    const validLines = lines.filter(({ product, qty, price }) => product && Number.isSafeInteger(qty) && qty > 0 && Number.isFinite(price) && price >= 0);
    const discount = Number(form.elements.discountRate.value);
    const tax = Number(form.elements.taxRate.value);
    const totals = invoiceTotals(validLines, Number.isFinite(discount) && discount >= 0 && discount <= 100 ? discount : 0,
      Number.isFinite(tax) && tax >= 0 && tax <= 100 ? tax : 0);
    document.getElementById("invoiceItemsTotal").textContent = money(totals.itemsTotal);
    document.getElementById("invoiceDiscountAmount").textContent = `− ${money(totals.discount)}`;
    document.getElementById("invoiceTaxAmount").textContent = `+ ${money(totals.tax)}`;
    document.getElementById("invoiceTotal").textContent = money(totals.total);
  };
  const addLine = () => {
    const row = document.createElement("tr");
    row.innerHTML = `<td class="invoice-line-number"></td><td>Not used</td>
      <td><select class="invoice-product" aria-label="Product" required>${DB.products.map((product) => `<option value="${escapeHTML(product.id)}">${escapeHTML(product.name)}</option>`).join("")}</select></td>
      <td>Not used</td><td><input class="invoice-qty" aria-label="Quantity" type="number" min="1" step="1" value="1" required></td>
      <td><input class="invoice-price" aria-label="Price" type="number" min="0" step=".01" value="${DB.products[0].price}" required></td>
      <td class="invoice-win"></td><td>Single inventory</td><td class="invoice-stock"></td>
      <td class="invoice-line-total"></td><td class="invoice-win-percent"></td>
      <td><button type="button" class="btn btn-secondary btn-sm invoice-remove" aria-label="Remove item">Remove</button></td>`;
    rows.appendChild(row);
    update();
  };
  rows.addEventListener("change", (event) => {
    if (event.target.matches(".invoice-product")) {
      const product = DB.products.find((item) => item.id === event.target.value);
      if (product) event.target.closest("tr").querySelector(".invoice-price").value = product.price;
    }
    update();
  });
  rows.addEventListener("input", update);
  rows.addEventListener("click", (event) => {
    if (event.target.closest(".invoice-remove") && rows.children.length > 1) {
      event.target.closest("tr").remove();
      update();
    }
  });
  document.getElementById("addInvoiceLine").addEventListener("click", addLine);
  form.elements.discountRate.addEventListener("input", update);
  form.elements.taxRate.addEventListener("input", update);
  form.elements.customer.addEventListener("change", () => {
    const customer = DB.customers.find((item) => item.name.trim().toLowerCase() === form.elements.customer.value.trim().toLowerCase());
    if (customer) {
      form.elements.customerEmail.value = customer.email;
      form.elements.customerPhone.value = customer.phone;
    } else {
      form.elements.customerEmail.value = "";
      form.elements.customerPhone.value = "";
    }
  });
  addLine();

  document.getElementById("saveInvoiceBtn").addEventListener("click", () => {
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    const number = data.number.trim();
    const customer = data.customer.trim();
    if (!number || !customer) {
      toast("Invoice number and customer are required.", "error");
      return;
    }
    if (data.dueDate && data.dueDate < data.date) {
      toast("Due date cannot be before the invoice date.", "error");
      return;
    }
    if (DB.invoices.some((invoice) => invoice.number.trim().toLowerCase() === number.toLowerCase())) {
      toast("That invoice number is already in use.", "error");
      return;
    }
    const lines = items();
    if (lines.some(({ product, qty, price }) => !product || !Number.isSafeInteger(qty) || qty < 1 || !Number.isFinite(price) || price < 0)) {
      toast("Choose valid products, prices, and whole-number quantities.", "error");
      return;
    }
    const totals = invoiceTotals(lines, Number(data.discountRate), Number(data.taxRate));
    if (!Number.isSafeInteger(Math.round(totals.itemsTotal * 100)) || !Number.isSafeInteger(Math.round(totals.total * 100))) {
      toast("Invoice total is outside the supported range.", "error");
      return;
    }
    let quantities;
    if (data.status !== "Draft") {
      try {
        quantities = invoiceStockQuantities(lines);
      } catch (error) {
        toast(error.message, "error");
        return;
      }
    }
    const invoice = {
      id: uid("INV"), number, customer, customerEmail: data.customerEmail.trim(), customerPhone: data.customerPhone.trim(),
      currency: data.currency, priceType: data.priceType, date: data.date, dueDate: data.dueDate, status: data.status,
      discountRate: Number(data.discountRate), taxRate: Number(data.taxRate), taxAmount: totals.tax,
      items: lines.map(({ product, qty, price }) => ({ productId: product.id, name: product.name, qty, price, cost: product.cost })),
      total: totals.total
    };
    const previous = JSON.parse(JSON.stringify(DB));
    try {
      if (data.status !== "Draft") quantities.forEach((qty, id) => recordStockMovement(DB.products.find((product) => product.id === id), "Invoice", qty, data.date));
      if (!DB.customers.some((item) => item.name.trim().toLowerCase() === customer.toLowerCase())) {
        DB.customers.push({ id: uid("C"), name: customer, email: data.customerEmail.trim(), phone: data.customerPhone.trim(), balance: 0 });
      }
      DB.invoices.push(invoice);
      saveDB();
    } catch (error) {
      DB = previous;
      toast(`Invoice could not be saved: ${error.message}`, "error");
      return;
    }
    closeModal();
    navigate("invoices");
    toast("Invoice saved", "success");
  });
}
