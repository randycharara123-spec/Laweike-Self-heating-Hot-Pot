const TAB_TITLES = {
  dashboard:"Dashboard", products:"Products", warehouse:"Warehouse", invoices:"Invoices",
  quotations:"Quotations", creditnotes:"Credit Notes", accounts:"Accounts", utilities:"Utilities"
};
function renderDashboard(container) {
  const financials=getFinancialSummary();
  const stockValue=DB.products.reduce((sum,p)=>sum+p.stock*p.cost,0);
  const lowStock=DB.products.filter((p)=>p.stock<=p.reorder).length;
  container.innerHTML=`
    <div class="cards-grid">
      <div class="card"><div class="card-label">Paid sales, net of credits</div><div class="card-value positive">${money(financials.sales)}</div></div>
      <div class="card"><div class="card-label">Stock value</div><div class="card-value">${money(stockValue)}</div></div>
      <div class="card"><div class="card-label">Expenses</div><div class="card-value negative">${money(financials.expenses)}</div></div>
      <div class="card"><div class="card-label">Cost of goods sold</div><div class="card-value">${money(financials.costOfGoods)}</div></div>
      <div class="card"><div class="card-label">Estimated profit</div><div class="card-value ${financials.profit>=0?"positive":"negative"}">${money(financials.profit)}</div></div>
      <div class="card"><div class="card-label">Low stock</div><div class="card-value ${lowStock?"negative":""}">${lowStock}</div></div>
    </div>
    <div class="panel"><div class="panel-body two-col">
      <div><strong>Sent invoices outstanding</strong><br>${money(financials.outstanding)}</div>
      <div><strong>Draft invoices (not yet recognized)</strong><br>${money(financials.drafts)}</div>
    </div></div>
    <div class="two-col">
      <div class="panel"><div class="panel-header"><h2>Recent invoices</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Number</th><th>Customer</th><th>Date</th><th class="text-right">Total</th></tr></thead><tbody>
      ${DB.invoices.slice().reverse().slice(0,5).map((i)=>`<tr><td>${escapeHTML(i.number)}</td><td>${escapeHTML(i.customer)}</td><td>${formatDate(i.date)}</td><td class="text-right">${money(i.total)}</td></tr>`).join("")||`<tr><td colspan="4" class="empty">No invoices yet</td></tr>`}</tbody></table></div></div></div>
      <div class="panel"><div class="panel-header"><h2>Low stock</h2></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th>Product</th><th class="text-right">Stock</th><th class="text-right">Reorder</th></tr></thead><tbody>
      ${DB.products.filter((p)=>p.stock<=p.reorder).map((p)=>`<tr><td>${escapeHTML(p.name)}</td><td class="text-right">${p.stock}</td><td class="text-right">${p.reorder}</td></tr>`).join("")||`<tr><td colspan="3" class="empty">All stocked up</td></tr>`}</tbody></table></div></div></div>
    </div>`;
}
function navigate(tab) {
  const selected=TAB_TITLES[tab]?tab:"dashboard";
  document.querySelectorAll(".nav-item").forEach((item)=>item.classList.toggle("active",item.dataset.tab===selected));
  document.getElementById("pageTitle").textContent=TAB_TITLES[selected];
  document.getElementById("topbarActions").innerHTML="";
  if(location.hash!==`#${selected}`) location.hash=selected;
  const content=document.getElementById("content");
  const render={dashboard:renderDashboard,products:renderProducts,warehouse:renderWarehouse,invoices:renderInvoices,quotations:renderQuotations,creditnotes:renderCreditNotes,accounts:renderAccounts,utilities:renderUtilities};
  render[selected](content);
}
document.querySelectorAll(".nav-item").forEach((item)=>{
  item.addEventListener("click",(event)=>{event.preventDefault();navigate(item.dataset.tab);});
});
window.addEventListener("hashchange",()=>navigate(location.hash.slice(1)));
document.addEventListener("DOMContentLoaded",()=>{
  initTheme();
  if(!initAuth()) return;
  navigate(location.hash.slice(1)||"dashboard");
});
