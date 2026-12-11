function renderCreditNotes(container) {
  document.getElementById("topbarActions").innerHTML = `<button class="btn" id="addCreditBtn" data-i18n="New credit note">New credit note</button>`;
  document.getElementById("addCreditBtn").addEventListener("click", () => {
    openModal("New credit note", `
      <form id="creditForm" class="form-grid">
        <div class="field"><label data-i18n="Customer">Customer</label><input name="customer" required></div>
        <div class="field"><label data-i18n="Date">Date</label><input name="date" type="date" value="${now()}" required></div>
        <div class="field full"><label data-i18n="Amount">Amount</label><input name="amount" type="number" min=".01" step=".01" required></div>
        <div class="field full"><label data-i18n="Reason">Reason</label><textarea name="reason"></textarea></div>
      </form>`, `<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button><button class="btn" id="saveCreditBtn" data-i18n="Save">Save</button>`);
    document.getElementById("saveCreditBtn").addEventListener("click", () => {
      const form=document.getElementById("creditForm"); if(!form.reportValidity())return;
      const data=Object.fromEntries(new FormData(form));
      data.customer=data.customer.trim();data.reason=data.reason.trim();data.amount=Number(data.amount);
      if(!data.customer){toast("Customer name is required.","error");return;}
      DB.creditNotes.push({id:uid("CN"),number:nextDocumentNumber("CN",DB.creditNotes),...data});
      saveDB();closeModal();navigate("creditnotes");toast("Credit note saved","success");
    });
  });
  container.innerHTML=`<div class="panel"><div class="panel-header"><h2 data-i18n="Credit notes">Credit notes</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th data-i18n="Number">Number</th><th data-i18n="Customer">Customer</th><th data-i18n="Date">Date</th><th data-i18n="Reason">Reason</th><th class="text-right" data-i18n="Amount">Amount</th></tr></thead><tbody>
  ${DB.creditNotes.slice().reverse().map((c)=>`<tr><td>${escapeHTML(c.number)}</td><td>${escapeHTML(c.customer)}</td><td>${formatDate(c.date)}</td><td>${escapeHTML(c.reason)}</td><td class="text-right">${money(c.amount)}</td></tr>`).join("")||`<tr><td colspan="5" class="empty" data-i18n="No credit notes yet">No credit notes yet</td></tr>`}</tbody></table></div></div></div>`;
}
