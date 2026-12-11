function renderQuotations(container) {
  document.getElementById("topbarActions").innerHTML = `<button class="btn" id="addQuoteBtn">New quotation</button>`;
  document.getElementById("addQuoteBtn").addEventListener("click", () => {
    openModal("New quotation", `
      <form id="quoteForm" class="form-grid">
        <div class="field"><label>Customer</label><input name="customer" required></div>
        <div class="field"><label>Valid until</label><input name="expiry" type="date" value="${now()}" required></div>
        <div class="field full"><label>Amount</label><input name="total" type="number" min=".01" step=".01" required></div>
        <div class="field full"><label>Notes</label><textarea name="notes"></textarea></div>
      </form>`, `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" id="saveQuoteBtn">Save</button>`);
    document.getElementById("saveQuoteBtn").addEventListener("click", () => {
      const form=document.getElementById("quoteForm"); if(!form.reportValidity())return;
      const data=Object.fromEntries(new FormData(form));
      data.customer=data.customer.trim();data.notes=data.notes.trim();data.total=Number(data.total);
      if(!data.customer){toast("Customer name is required.","error");return;}
      DB.quotations.push({id:uid("Q"),number:nextDocumentNumber("QUO",DB.quotations),date:now(),status:"Draft",...data});
      saveDB();closeModal();navigate("quotations");toast("Quotation saved","success");
    });
  });
  container.innerHTML=`<div class="panel"><div class="panel-header"><h2>Quotations</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Number</th><th>Customer</th><th>Valid until</th><th>Status</th><th class="text-right">Amount</th></tr></thead><tbody>
  ${DB.quotations.slice().reverse().map((q)=>`<tr><td>${escapeHTML(q.number)}</td><td>${escapeHTML(q.customer)}</td><td>${formatDate(q.expiry)}</td><td><span class="badge badge-yellow">${escapeHTML(q.status)}</span></td><td class="text-right">${money(q.total)}</td></tr>`).join("")||`<tr><td colspan="5" class="empty">No quotations yet</td></tr>`}</tbody></table></div></div></div>`;
}
