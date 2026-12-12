function renderUtilities(container) {
  document.getElementById("topbarActions").innerHTML=`
    <input id="importDBFile" type="file" accept=".json,application/json" class="hidden">
    <button class="btn" id="addExpenseBtn" data-i18n="Add expense">Add expense</button>
    <button class="btn btn-secondary" id="importDBBtn" data-i18n="Import backup">Import backup</button>
    <button class="btn btn-secondary" id="exportDBBtn" data-i18n="Export backup">Export backup</button>`;
  document.getElementById("exportDBBtn").addEventListener("click", exportDB);
  document.getElementById("importDBBtn").addEventListener("click", () => document.getElementById("importDBFile").click());
  document.getElementById("importDBFile").addEventListener("change", (event) => {
    if (event.target.files[0]) importDB(event.target.files[0]);
  });
  const addExpense = () => {
    openModal("Add expense",`<form id="expenseForm" class="form-grid">
      <div class="field"><label data-i18n="Description">Description</label><input name="description" required></div><div class="field"><label data-i18n="Date">Date</label><input name="date" type="date" value="${now()}" required></div>
      <div class="field"><label data-i18n="Category">Category</label><select name="category"><option value="Operations" data-i18n="Operations">Operations</option><option value="Utilities" data-i18n="Utilities">Utilities</option><option value="Payroll" data-i18n="Payroll">Payroll</option><option value="Marketing" data-i18n="Marketing">Marketing</option><option value="Other" data-i18n="Other">Other</option></select></div>
      <div class="field"><label data-i18n="Amount">Amount</label><input name="amount" type="number" min=".01" step=".01" required></div>
    </form>`,`<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button><button class="btn" id="saveExpenseBtn" data-i18n="Save">Save</button>`);
    document.getElementById("saveExpenseBtn").addEventListener("click",()=>{
      const form=document.getElementById("expenseForm");if(!form.reportValidity())return;
      const data=Object.fromEntries(new FormData(form));data.description=data.description.trim();data.amount=Number(data.amount);
      if(!data.description){toast("Description is required.","error");return;}
      DB.expenses.push({id:uid("EX"),...data});saveDB();closeModal();navigate("utilities");toast("Expense saved","success");
    });
  };
  document.getElementById("addExpenseBtn").addEventListener("click", addExpense);
  const addPurchase = () => {
    if (!DB.products.length) {
      toast("Add a product before recording a purchase.", "error");
      return;
    }
    openModal("Record purchase", `<form id="purchaseForm" class="form-grid">
      <div class="field full"><label for="purchaseProduct" data-i18n="Product">Product</label><select id="purchaseProduct" name="productId" required>${DB.products.map((product) => `<option value="${escapeHTML(product.id)}">${escapeHTML(product.name)}</option>`).join("")}</select></div>
      <div class="field"><label for="purchaseQuantity" data-i18n="Quantity (pieces)">Quantity (pieces)</label><input id="purchaseQuantity" name="quantity" type="number" min="1" step="1" value="1" required></div>
      <div class="field"><label for="purchaseUnitCost" data-i18n="Cost per piece">Cost per piece</label><input id="purchaseUnitCost" name="unitCost" type="number" min=".01" step=".01" value="${DB.products[0].cost}" required></div>
      <div class="field"><label for="purchaseDate" data-i18n="Date">Date</label><input id="purchaseDate" name="date" type="date" value="${now()}" required></div>
      <div class="field"><label data-i18n="Total">Total</label><output id="purchaseTotal">${money(DB.products[0].cost)}</output></div>
    </form>`, `<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button><button class="btn" id="savePurchaseBtn" data-i18n="Save">Save</button>`);
    const form = document.getElementById("purchaseForm");
    const productInput = document.getElementById("purchaseProduct");
    const quantityInput = document.getElementById("purchaseQuantity");
    const unitCostInput = document.getElementById("purchaseUnitCost");
    const totalOutput = document.getElementById("purchaseTotal");
    const updateTotal = () => {
      const total = Number(quantityInput.value) * Number(unitCostInput.value);
      totalOutput.textContent = Number.isFinite(total) ? money(total) : "—";
    };
    productInput.addEventListener("change", () => {
      const product = DB.products.find((item) => item.id === productInput.value);
      if (product) unitCostInput.value = String(product.cost);
      updateTotal();
    });
    quantityInput.addEventListener("input", updateTotal);
    unitCostInput.addEventListener("input", updateTotal);
    document.getElementById("savePurchaseBtn").addEventListener("click", () => {
      if (!form.reportValidity()) return;
      const data = Object.fromEntries(new FormData(form));
      try {
        recordPurchase(
          DB.products.find((product) => product.id === data.productId),
          Number(data.quantity),
          Number(data.unitCost),
          data.date
        );
      } catch (error) {
        toast(error.message, "error");
        return;
      }
      saveDB(); closeModal(); navigate("utilities"); toast("Purchase recorded", "success");
    });
  };
  const total=DB.expenses.reduce((sum,e)=>sum+e.amount,0);
  const purchases = (DB.transactions || []).filter((transaction) => transaction.type === "Purchase" && transaction.productId);
  container.innerHTML=`<div class="panel"><div class="panel-header section-header expense-header"><h2 data-i18n="Expense records">Expense records</h2><button class="btn compact-action" id="addPurchaseBtn" title="Record purchase" data-i18n-title="Record purchase"><span aria-hidden="true">+</span><span class="compact-action-label" data-i18n="Purchase">Purchase</span></button></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th data-i18n="Date">Date</th><th data-i18n="Description">Description</th><th data-i18n="Category">Category</th><th class="text-right" data-i18n="Amount">Amount</th></tr></thead><tbody>
  ${DB.expenses.slice().reverse().map((e)=>`<tr><td>${formatDate(e.date)}</td><td>${escapeHTML(e.description)}</td><td ${["Operations", "Utilities", "Payroll", "Marketing", "Other"].includes(e.category) ? `data-i18n="${escapeHTML(e.category)}"` : ""}>${escapeHTML(e.category)}</td><td class="text-right">${money(e.amount)}</td></tr>`).join("")||`<tr><td colspan="4" class="empty" data-i18n="No expenses yet">No expenses yet</td></tr>`}</tbody></table></div></div></div>
  <div class="panel"><div class="panel-header"><h2 data-i18n="Purchase records">Purchase records</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th data-i18n="Date">Date</th><th data-i18n="Product">Product</th><th class="text-right" data-i18n="Quantity (pieces)">Quantity (pieces)</th><th class="text-right" data-i18n="Amount">Amount</th></tr></thead><tbody>
  ${purchases.slice().reverse().map((purchase)=>`<tr><td>${formatDate(purchase.date)}</td><td>${escapeHTML(purchase.note)}</td><td class="text-right">${purchase.quantity}</td><td class="text-right">${money(purchase.amount)}</td></tr>`).join("")||`<tr><td colspan="4" class="empty" data-i18n="No purchases yet">No purchases yet</td></tr>`}</tbody></table></div></div></div>
  <div class="card"><div class="card-label" data-i18n="Total expenses">Total expenses</div><div class="card-value negative">${money(total)}</div></div>`;
  document.getElementById("addPurchaseBtn").addEventListener("click", addPurchase);
}

function recordPurchase(product, quantity, unitCost, date = now()) {
  if (!product || !DB.products.some((item) => item.id === product.id)) throw new Error("Choose a valid product.");
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error("Quantity must be a valid whole number.");
  if (!Number.isFinite(unitCost) || unitCost <= 0 ||
      !Number.isSafeInteger(Math.round(unitCost * 100)) ||
      Math.abs(unitCost * 100 - Math.round(unitCost * 100)) > 1e-7) {
    throw new Error("Cost per piece must be a valid amount greater than zero.");
  }
  const totalCents = Math.round(unitCost * 100) * quantity;
  if (!Number.isSafeInteger(totalCents)) throw new Error("The purchase total is outside the supported range.");
  recordStockMovement(product, "Purchase", quantity, date);
  DB.transactions.push({
    id: uid("TX"), date, type: "Purchase", amount: totalCents / 100,
    note: product.name, productId: product.id, quantity
  });
}
