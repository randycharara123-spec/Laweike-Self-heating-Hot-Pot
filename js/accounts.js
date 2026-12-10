function renderAccounts(container) {
  document.getElementById("topbarActions").innerHTML=`<button class="btn" id="addCustomerBtn">Add customer</button>`;
  document.getElementById("addCustomerBtn").addEventListener("click",()=>{
    openModal("Add customer",`<form id="customerForm" class="form-grid">
      <div class="field"><label>Name</label><input name="name" required></div><div class="field"><label>Phone</label><input name="phone"></div>
      <div class="field full"><label>Email</label><input name="email" type="email"></div>
    </form>`,`<button class="btn btn-secondary" onclick="closeModal()">Cancel</button><button class="btn" id="saveCustomerBtn">Save</button>`);
    document.getElementById("saveCustomerBtn").addEventListener("click",()=>{
      const form=document.getElementById("customerForm");if(!form.reportValidity())return;
      const data=Object.fromEntries(new FormData(form));DB.customers.push({id:uid("C"),balance:0,...data});saveDB();closeModal();navigate("accounts");toast("Customer saved","success");
    });
  });
  container.innerHTML=`<div class="panel"><div class="panel-header"><h2>Customer accounts</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th class="text-right">Balance</th></tr></thead><tbody>
  ${DB.customers.map((c)=>`<tr><td><strong>${escapeHTML(c.name)}</strong></td><td>${escapeHTML(c.email)}</td><td>${escapeHTML(c.phone)}</td><td class="text-right">${money(c.balance)}</td></tr>`).join("")||`<tr><td colspan="4" class="empty">No customers yet</td></tr>`}</tbody></table></div></div></div>`;
}
