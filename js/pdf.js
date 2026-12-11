function printDocument(type, id) {
  let documentData;
  if (type === "invoice") documentData = DB.invoices.find((item) => item.id === id);
  if (!documentData) return;
  const win = window.open("", "_blank");
  if (!win) {
    toast("The print window was blocked by the browser.", "error");
    return;
  }
  win.document.write(`<!doctype html><html><head><title>${escapeHTML(documentData.number)}</title><style>body{font-family:Arial;color:#111;padding:40px}table{width:100%;border-collapse:collapse}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}.right{text-align:right}h1{margin-bottom:4px}</style></head><body>
    <h1>SuperMart ERP</h1><p>Invoice ${escapeHTML(documentData.number)}</p><p><strong>Customer:</strong> ${escapeHTML(documentData.customer)}<br><strong>Date:</strong> ${formatDate(documentData.date)}</p>
    <table><thead><tr><th>Item</th><th class="right">Quantity</th><th class="right">Price</th><th class="right">Amount</th></tr></thead><tbody>
    ${documentData.items.map((item)=>`<tr><td>${escapeHTML(item.name)}</td><td class="right">${item.qty}</td><td class="right">${money(item.price)}</td><td class="right">${money(item.qty*item.price)}</td></tr>`).join("")}
    </tbody></table><h2 class="right">Total: ${money(documentData.total)}</h2></body></html>`);
  win.document.close();
  win.focus();
  win.print();
}
