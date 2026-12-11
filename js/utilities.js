function renderUtilities(container) {
  document.getElementById("topbarActions").innerHTML=`
    <input id="importDBFile" type="file" accept=".json,application/json" class="hidden">
    <button class="btn btn-secondary" id="importDBBtn">Import backup</button>
    <button class="btn btn-secondary" id="exportDBBtn">Export backup</button>
    <button class="btn" id="addExpenseBtn">Add expense</button>`;
  document.getElementById("exportDBBtn").addEventListener("click", exportDB);
  document.getElementById("importDBBtn").addEventListener("click", () => document.getElementById("importDBFile").click());
  document.getElementById("importDBFile").addEventListener("change", (event) => {
    if (event.target.files[0]) importDB(event.target.files[0]);
  });
  document.getElementById("addExpenseBtn").addEventListener("click",()=>{
    openModal("Add expense",`<form id="expenseForm" class="form-grid">
      <div class="field"><label>Description</label><input name="description" required></div><div class="field"><label>Date</label><input name="date" type="date" value="${now()}" required></div>
      <div class="field"><label>Category</label><select name="category"><option>Operations</option><option>Utilities</option><option>Payroll</option><option>Marketing</option><option>Other</option></select></div>
      <div class="field"><label>Amount</label><input name="amount" type="number" min=".01" step=".01" required></div>
    </form>`,`<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" id="saveExpenseBtn">Save</button>`);
    document.getElementById("saveExpenseBtn").addEventListener("click",()=>{
      const form=document.getElementById("expenseForm");if(!form.reportValidity())return;
      const data=Object.fromEntries(new FormData(form));data.description=data.description.trim();data.amount=Number(data.amount);
      if(!data.description){toast("Description is required.","error");return;}
      DB.expenses.push({id:uid("EX"),...data});saveDB();closeModal();navigate("utilities");toast("Expense saved","success");
    });
  });
  const total=DB.expenses.reduce((sum,e)=>sum+e.amount,0);
  container.innerHTML=`<div class="card" style="margin-bottom:18px"><div class="card-label">Total expenses</div><div class="card-value negative">${money(total)}</div></div>
  <div class="panel"><div class="panel-header"><h2>Expense records</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th class="text-right">Amount</th></tr></thead><tbody>
  ${DB.expenses.slice().reverse().map((e)=>`<tr><td>${formatDate(e.date)}</td><td>${escapeHTML(e.description)}</td><td>${escapeHTML(e.category)}</td><td class="text-right">${money(e.amount)}</td></tr>`).join("")||`<tr><td colspan="4" class="empty">No expenses yet</td></tr>`}</tbody></table></div></div></div>`;
}
