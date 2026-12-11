function renderReceipts(container) {
  container.innerHTML = `
    <div class="panel">
      <div class="panel-header"><h2>New receipt</h2></div>
      <div class="panel-body">
        <p class="muted">Receipts are standalone records and do not update invoices, balances, or accounting totals.</p>
        <form id="receiptForm" class="form-grid">
          <div class="field"><label for="receiptDate">Date</label><input id="receiptDate" name="date" type="date" value="${now()}" required></div>
          <div class="field"><label for="receiptCustomer">Customer</label><input id="receiptCustomer" name="customer" list="receiptCustomers" required>
            <datalist id="receiptCustomers">${DB.customers.map((customer) => `<option value="${escapeHTML(customer.name)}">`).join("")}</datalist></div>
          <div class="field"><label for="receiptAmount">Amount paid (USD)</label><input id="receiptAmount" name="amount" type="number" min=".01" step=".01" required></div>
          <div class="field"><label for="receiptPaymentMethod">Payment method</label><select id="receiptPaymentMethod" name="paymentMethod" required>
            <option value="">Select a payment method</option><option>Cash</option><option>Card</option><option>Bank transfer</option><option>Other</option>
          </select></div>
          <div class="field full"><label for="receiptSignature">Signature (typed name)</label><input id="receiptSignature" name="signature" required></div>
          <div class="field full"><div><button class="btn" type="submit">Save receipt</button></div></div>
        </form>
      </div>
    </div>
    <div class="panel"><div class="panel-header"><h2>Receipts</h2></div>
      <div class="panel-body"><div class="table-wrap"><table>
        <thead><tr><th>Number</th><th>Date</th><th>Customer</th><th>Payment method</th><th>Signature</th><th class="text-right">Amount paid</th></tr></thead>
        <tbody>${DB.receipts.slice().reverse().map((receipt) => `
          <tr><td>${escapeHTML(receipt.number)}</td><td>${formatDate(receipt.date)}</td><td>${escapeHTML(receipt.customer)}</td>
          <td>${escapeHTML(receipt.paymentMethod)}</td><td>${escapeHTML(receipt.signature)}</td><td class="text-right">${money(receipt.amount)}</td></tr>`).join("") ||
          `<tr><td colspan="6" class="empty">No receipts yet</td></tr>`}</tbody>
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
    DB = { ...DB, receipts: [...DB.receipts, receipt] };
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
