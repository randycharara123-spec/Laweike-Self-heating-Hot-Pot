function renderCreditNotes(container) {
  document.getElementById("topbarActions").innerHTML = `<button class="btn" id="addCreditBtn">New credit note</button>`;
  document.getElementById("addCreditBtn").addEventListener("click", () => {
    openModal("New credit note", `
      <form id="creditForm" class="form-grid">
        <div class="field"><label>Customer</label><input name="customer" required></div>
        <div class="field"><label>Date</label><input name="date" type="date" value="${now()}" required></div>
        <div class="field full"><label>Amount</label><input name="amount" type="number" min=".01" step=".01" required></div>
        <div class="field full"><label>Reason</label><textarea name="reason"></textarea></div>
      </form>`, `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" id="saveCreditBtn">Save</button>`);
    document.getElementById("saveCreditBtn").addEventListener("click", () => {
      const form=document.getElementById("creditForm"); if(!form.reportValidity())return;
      const data=Object.fromEntries(new FormData(form));
      data.customer=data.customer.trim();data.reason=data.reason.trim();data.amount=Number(data.amount);
      if(!data.customer){toast("Customer name is required.","error");return;}
      DB.creditNotes.push({id:uid("CN"),number:nextDocumentNumber("CN",DB.creditNotes),...data});
      saveDB();closeModal();navigate("creditnotes");toast("Credit note saved","success");
    });
  });
  container.innerHTML=`<div class="panel"><div class="panel-header"><h2>Credit notes</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Number</th><th>Customer</th><th>Date</th><th>Reason</th><th class="text-right">Amount</th></tr></thead><tbody>
  ${DB.creditNotes.slice().reverse().map((c)=>`<tr><td>${escapeHTML(c.number)}</td><td>${escapeHTML(c.customer)}</td><td>${formatDate(c.date)}</td><td>${escapeHTML(c.reason)}</td><td class="text-right">${money(c.amount)}</td></tr>`).join("")||`<tr><td colspan="5" class="empty">No credit notes yet</td></tr>`}</tbody></table></div></div></div>`;
}
