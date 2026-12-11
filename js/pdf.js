function printDocument(type, id) {
  let documentData;
  if (type === "invoice") documentData = DB.invoices.find((item) => item.id === id);
  if (!documentData) return;
  const win = window.open("", "_blank");
  if (!win) {
    toast("The print window was blocked by the browser.", "error");
    return;
  }
  const totals = invoiceTotals(documentData.items, documentData.discountRate || 0, documentData.taxRate || 0);
  win.document.write(`<!doctype html><html><head><title>${escapeHTML(documentData.number)}</title><style>body{font-family:Arial;color:#111;padding:40px}table{width:100%;border-collapse:collapse}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}.right{text-align:right}h1{margin-bottom:4px}</style></head><body>
    <h1>Smart Stock</h1><p>Invoice ${escapeHTML(documentData.number)}</p><p><strong>Customer:</strong> ${escapeHTML(documentData.customer)}<br>${documentData.customerEmail ? `<strong>Email:</strong> ${escapeHTML(documentData.customerEmail)}<br>` : ""}${documentData.customerPhone ? `<strong>Phone:</strong> ${escapeHTML(documentData.customerPhone)}<br>` : ""}<strong>Date:</strong> ${formatDate(documentData.date)}${documentData.dueDate ? `<br><strong>Due date:</strong> ${formatDate(documentData.dueDate)}` : ""}<br><strong>Currency:</strong> ${escapeHTML(documentData.currency || "USD")}</p>
    <table><thead><tr><th>Item</th><th class="right">Quantity</th><th class="right">Price</th><th class="right">Amount</th></tr></thead><tbody>
    ${documentData.items.map((item)=>`<tr><td>${escapeHTML(item.name)}</td><td class="right">${item.qty}</td><td class="right">${money(item.price)}</td><td class="right">${money(item.qty*item.price)}</td></tr>`).join("")}
    </tbody></table><p class="right">Items Total: ${money(totals.itemsTotal)}<br>Discount (${documentData.discountRate || 0}%): − ${money(totals.discount)}<br>Tax (${documentData.taxRate || 0}%): + ${money(totals.tax)}</p><h2 class="right">Total: ${money(documentData.total)}</h2></body></html>`);
  win.document.close();
  win.focus();
  win.print();
}
