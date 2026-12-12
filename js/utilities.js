function renderUtilities(container) {
  document.getElementById("topbarActions").innerHTML=`
    <input id="importDBFile" type="file" accept=".json,application/json" class="hidden">
    <button class="btn btn-secondary" id="importDBBtn" data-i18n="Import backup">Import backup</button>
    <button class="btn btn-secondary" id="exportDBBtn" data-i18n="Export backup">Export backup</button>`;
  document.getElementById("exportDBBtn").addEventListener("click", exportDB);
  document.getElementById("importDBBtn").addEventListener("click", () => document.getElementById("importDBFile").click());
  document.getElementById("importDBFile").addEventListener("change", (event) => {
    if (event.target.files[0]) importDB(event.target.files[0]);
  });
  const addExpense=()=>{
    openModal("Add expense",`<form id="expenseForm" class="form-grid">
      <div class="field"><label data-i18n="Description">Description</label><input name="description" required></div><div class="field"><label data-i18n="Date">Date</label><input name="date" type="date" value="${now()}" required></div>
      <div class="field"><label data-i18n="Category">Category</label><select name="category"><option value="Operations" data-i18n="Operations">Operations</option><option value="Utilities" data-i18n="Utilities">Utilities</option><option value="Payroll" data-i18n="Payroll">Payroll</option><option value="Marketing" data-i18n="Marketing">Marketing</option><option value="Other" data-i18n="Other">Other</option></select></div>
      <div class="field"><label data-i18n="Amount">Amount</label><input name="amount" type="number" min=".01" step=".01" required></div>
    </form>`,`<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button><button class="btn" id="saveExpenseBtn" data-i18n="Save">Save</button>`);
    document.getElementById("saveExpenseBtn").addEventListener("click",()=>{
      const form=document.getElementById("expenseForm");if(!form.reportValidity())return;
      const data=Object.fromEntries(new FormData(form));data.description=data.description.trim();data.amount=Number(data.amount);
      if(!data.description){toast("Description is required.","error");return;}
      DB.expenses.push({id:uid("EX"),...data});saveDB();closeModal();navigate("Expenses");toast("Expense saved","success");
    });
  };
  const addPurchase=()=>{
    if (!DB.products.length) {
      toast("Add a product before recording a purchase.", "error");
      return;
    }
    openModal("Purchase", `<form id="purchaseForm" class="form-grid">
      <div class="field"><label for="purchaseProduct" data-i18n="Product">Product</label><select id="purchaseProduct" name="product" required>${DB.products.map((p)=>`<option value="${escapeHTML(p.id)}">${escapeHTML(p.name)}</option>`).join("")}</select></div>
      <div class="field"><label for="purchaseDate" data-i18n="Date">Date</label><input id="purchaseDate" name="date" type="date" value="${now()}" required></div>
      <div class="field"><label for="purchaseQty" data-i18n="Quantity (pieces)">Quantity (pieces)</label><input id="purchaseQty" name="qty" type="number" min="1" step="1" value="1" required></div>
      <div class="field"><label for="purchaseAmount" data-i18n="Total amount">Total amount</label><input id="purchaseAmount" name="amount" type="number" min=".01" step=".01" required></div>
    </form>`, `<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button><button class="btn" id="savePurchaseBtn" data-i18n="Save">Save</button>`);
    document.getElementById("savePurchaseBtn").addEventListener("click",()=>{
      const form=document.getElementById("purchaseForm");if(!form.reportValidity())return;
      const data=Object.fromEntries(new FormData(form));
      const product=DB.products.find((p)=>p.id===data.product);
      const qty=Number(data.qty), amount=Number(data.amount);
      if (!Number.isFinite(amount) || amount<=0) {
        toast("Enter a valid purchase amount.", "error");
        return;
      }
      const previousDB=JSON.parse(JSON.stringify(DB));
      try {
        recordStockMovement(product, "Stock in", qty, data.date);
      } catch (error) {
        toast(error.message, "error");
        return;
      }
      DB.expenses.push({id:uid("EX"), description:`${product.name} x ${qty}`, date:data.date, category:"Purchase", amount});
      try {
        saveDB();
      } catch (error) {
        DB=previousDB;
        return;
      }
      closeModal();navigate("Expenses");toast("Purchase saved", "success");
    });
  };
  const total=DB.expenses.reduce((sum,e)=>sum+e.amount,0);
  container.innerHTML=`<div class="panel"><div class="panel-header section-header"><h2 data-i18n="Expense records">Expense records</h2></div><div class="panel-body"><div class="expense-actions"><button class="btn" id="addExpenseBtn" data-i18n="Add expense">Add expense</button><button class="btn" id="addPurchaseBtn" data-i18n="Purchase">Purchase</button></div><div class="table-wrap"><table><thead><tr><th data-i18n="Date">Date</th><th data-i18n="Description">Description</th><th data-i18n="Category">Category</th><th class="text-right" data-i18n="Amount">Amount</th></tr></thead><tbody>
  ${DB.expenses.slice().reverse().map((e)=>`<tr><td>${formatDate(e.date)}</td><td>${escapeHTML(e.description)}</td><td ${["Operations", "Utilities", "Payroll", "Marketing", "Other", "Purchase"].includes(e.category) ? `data-i18n="${escapeHTML(e.category)}"` : ""}>${escapeHTML(e.category)}</td><td class="text-right">${money(e.amount)}</td></tr>`).join("")||`<tr><td colspan="4" class="empty" data-i18n="No expenses yet">No expenses yet</td></tr>`}</tbody></table></div></div></div>
  <div class="card"><div class="card-label" data-i18n="Total expenses">Total expenses</div><div class="card-value negative">${money(total)}</div></div>`;
  document.getElementById("addExpenseBtn").addEventListener("click",addExpense);
  document.getElementById("addPurchaseBtn").addEventListener("click",addPurchase);
}
