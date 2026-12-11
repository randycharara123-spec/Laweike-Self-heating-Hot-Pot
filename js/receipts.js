function renderReceipts(container) {
  container.innerHTML = `
    <div class="panel">
      <div class="panel-header"><h2 data-i18n="New receipt">New receipt</h2></div>
      <div class="panel-body">
        <p class="muted" data-i18n="Receipts credit the customer's account on the receipt date. They do not mark invoices as paid or change accounting totals.">Receipts credit the customer's account on the receipt date. They do not mark invoices as paid or change accounting totals.</p>
        <form id="receiptForm" class="form-grid">
          <div class="field"><label for="receiptDate" data-i18n="Date">Date</label><input id="receiptDate" name="date" type="date" value="${now()}" required></div>
          <div class="field"><label for="receiptCustomer" data-i18n="Customer">Customer</label><input id="receiptCustomer" name="customer" list="receiptCustomers" required>
            <datalist id="receiptCustomers">${DB.customers.map((customer) => `<option value="${escapeHTML(customer.name)}">`).join("")}</datalist></div>
          <div class="field"><label for="receiptAmount" data-i18n="Amount paid (USD)">Amount paid (USD)</label><input id="receiptAmount" name="amount" type="number" min=".01" step=".01" required></div>
          <div class="field"><label for="receiptPaymentMethod" data-i18n="Payment method">Payment method</label><select id="receiptPaymentMethod" name="paymentMethod" required>
            <option value="" data-i18n="Select a payment method">Select a payment method</option><option value="Cash" data-i18n="Cash">Cash</option><option value="Card" data-i18n="Card">Card</option><option value="Bank transfer" data-i18n="Bank transfer">Bank transfer</option><option value="Other" data-i18n="Other">Other</option>
          </select></div>
          <div class="field full"><label for="receiptSignature" data-i18n="Signature (typed name)">Signature (typed name)</label><input id="receiptSignature" name="signature" required></div>
          <div class="field full"><div><button class="btn" type="submit" data-i18n="Save receipt">Save receipt</button></div></div>
        </form>
      </div>
    </div>
    <div class="panel"><div class="panel-header"><h2 data-i18n="Receipts">Receipts</h2></div>
      <div class="panel-body"><div class="table-wrap"><table>
        <thead><tr><th data-i18n="Number">Number</th><th data-i18n="Date">Date</th><th data-i18n="Customer">Customer</th><th data-i18n="Payment method">Payment method</th><th data-i18n="Signature">Signature</th><th class="text-right" data-i18n="Amount paid">Amount paid</th></tr></thead>
        <tbody>${DB.receipts.slice().reverse().map((receipt) => `
          <tr><td>${escapeHTML(receipt.number)}</td><td>${formatDate(receipt.date)}</td><td>${escapeHTML(receipt.customer)}</td>
          <td data-i18n="${escapeHTML(receipt.paymentMethod)}">${escapeHTML(receipt.paymentMethod)}</td><td>${escapeHTML(receipt.signature)}</td><td class="text-right">${money(receipt.amount)}</td></tr>`).join("") ||
          `<tr><td colspan="6" class="empty" data-i18n="No receipts yet">No receipts yet</td></tr>`}</tbody>
      </table></div></div>
    </div>`;
  document.getElementById("receiptForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    const customer = data.customer.trim();
    const signature = data.signature.trim();
    if (!customer || !signature) {
      toast("Customer and signature are required.", "error");
      return;
    }
    const receipt = {
      id: uid("R"), number: nextDocumentNumber("RCT", DB.receipts),
      date: data.date, customer, amount: Number(data.amount), paymentMethod: data.paymentMethod, signature
    };
    const previous = DB;
    const known = DB.customers.some((item) => item.name.trim().toLowerCase() === customer.toLowerCase());
    DB = {
      ...DB, receipts: [...DB.receipts, receipt],
      customers: known ? DB.customers : [...DB.customers, { id: uid("C"), name: customer, email: "", phone: "" }]
    };
    try {
      saveDB();
    } catch (error) {
      DB = previous;
      return;
    }
    navigate("receipt");
    toast("Receipt saved", "success");
  });
}
