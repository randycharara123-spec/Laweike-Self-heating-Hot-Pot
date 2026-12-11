function renderAccounts(container) {
  const saveCustomer=(form, customer=null)=>{
    if(!form.reportValidity())return;
    const data=Object.fromEntries(new FormData(form));
    data.name=data.name.trim();data.email=data.email.trim();data.phone=data.phone.trim();
    if(!data.name){toast("Customer name is required.","error");return;}
    if(DB.customers.some((item)=>item.id!==customer?.id&&item.name.trim().toLowerCase()===data.name.toLowerCase())){
      toast("That customer already exists.","error");return;
    }
    if(customer){
      const oldName=customer.name.trim().toLowerCase();
      if(oldName!==data.name.toLowerCase()){
        ["invoices","quotations","creditNotes"].forEach((collection)=>{
          DB[collection].forEach((record)=>{
            if(record.customer.trim().toLowerCase()===oldName)record.customer=data.name;
          });
        });
      }
      Object.assign(customer,data);
      saveDB();closeModal();navigate("accounts");toast("Customer updated","success");
      return;
    }
    DB.customers.push({id:uid("C"),balance:0,...data});saveDB();closeModal();navigate("accounts");toast("Customer saved","success");
  };
  document.getElementById("topbarActions").innerHTML=`<button class="btn" id="addCustomerBtn" data-i18n="Add customer">Add customer</button>`;
  document.getElementById("addCustomerBtn").addEventListener("click",()=>{
    openModal("Add customer",`<form id="customerForm" class="form-grid">
      <div class="field"><label data-i18n="Name">Name</label><input name="name" required></div><div class="field"><label data-i18n="Phone">Phone</label><input name="phone"></div>
      <div class="field full"><label data-i18n="Email">Email</label><input name="email" type="email"></div>
    </form>`,`<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button><button class="btn" id="saveCustomerBtn" data-i18n="Save">Save</button>`);
    document.getElementById("saveCustomerBtn").addEventListener("click",()=>{
      saveCustomer(document.getElementById("customerForm"));
    });
  });
  container.innerHTML=`<div class="panel"><div class="panel-header"><h2 data-i18n="Customer accounts">Customer accounts</h2></div><div class="panel-body"><p class="muted" data-i18n="Balance includes sent invoices less customer credit notes; drafts and paid invoices are excluded.">Balance includes sent invoices less customer credit notes; drafts and paid invoices are excluded.</p><div class="table-wrap"><table><thead><tr><th data-i18n="Name">Name</th><th data-i18n="Email">Email</th><th data-i18n="Phone">Phone</th><th class="text-right" data-i18n="Balance">Balance</th><th></th></tr></thead><tbody>
  ${DB.customers.map((c)=>`<tr><td><strong>${escapeHTML(c.name)}</strong></td><td>${escapeHTML(c.email)}</td><td>${escapeHTML(c.phone)}</td><td class="text-right">${money(getCustomerBalance(c.name))}</td><td class="text-right"><button class="btn btn-secondary btn-sm" data-edit-customer="${escapeHTML(c.id)}" data-i18n="Edit">Edit</button></td></tr>`).join("")||`<tr><td colspan="5" class="empty" data-i18n="No customers yet">No customers yet</td></tr>`}</tbody></table></div></div></div>`;
  container.querySelectorAll("[data-edit-customer]").forEach((button)=>{
    button.addEventListener("click",()=>{
      const customer=DB.customers.find((item)=>item.id===button.dataset.editCustomer);
      if(!customer){toast("Customer not found.","error");return;}
      openModal("Edit customer",`<form id="customerForm" class="form-grid">
        <div class="field"><label data-i18n="Name">Name</label><input name="name" value="${escapeHTML(customer.name)}" required></div><div class="field"><label data-i18n="Phone">Phone</label><input name="phone" value="${escapeHTML(customer.phone)}"></div>
        <div class="field full"><label data-i18n="Email">Email</label><input name="email" type="email" value="${escapeHTML(customer.email)}"></div>
      </form>`,`<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button><button class="btn" id="saveCustomerBtn" data-i18n="Save">Save</button>`);
      document.getElementById("saveCustomerBtn").addEventListener("click",()=>{
        saveCustomer(document.getElementById("customerForm"),customer);
      });
    });
  });
}
