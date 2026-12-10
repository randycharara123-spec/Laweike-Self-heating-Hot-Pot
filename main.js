function renderDashboard(container) {
  // skeleton first
  renderSkeleton(container, 5);

  // small delay for perceived smoothness
  setTimeout(() => {
    const sales = DB.invoices.reduce((s, i) => s + i.total, 0);
    const stockValue = DB.products.reduce((s, p) => s + p.stock * p.cost, 0);
    const lowStock = DB.products.filter(p => p.stock <= p.reorder).length;
    const expenses = DB.utilities.reduce((s, u) => s + u.amount, 0);
    const profit = sales - expenses;

    const recentInv = [...DB.invoices].reverse().slice(0, 5).map(i => `
      <tr><td>${i.number}</td><td>${i.customer}</td><td>${formatDate(i.date)}</td><td class="text-right">${money(i.total)}</td></tr>
    `).join("");

    const lowList = DB.products.filter(p => p.stock <= p.reorder).slice(0, 5).map(p => `
      <tr><td>${p.name}</td><td class="text-center">${p.stock}</td><td class="text-center">${p.reorder}</td><td class="text-center">${stockBadge(p)}</td></tr>
    `).join("");

    container.innerHTML = `
      <div class="cards-grid">
        <div class="card"><div class="card-label">Total Sales</div><div class="card-value positive count-up" data-counter="${sales}" data-money="1">${money(0)}</div></div>
        <div class="card"><div class="card-label">Stock Value</div><div class="card-value count-up" data-counter="${stockValue}" data-money="1">${money(0)}</div></div>
        <div class="card"><div class="card-label">Total Expenses</div><div class="card-value negative count-up" data-counter="${expenses}" data-money="1">${money(0)}</div></div>
        <div class="card"><div class="card-label">Est. Profit</div><div class="card-value ${profit >= 0 ? 'positive' : 'negative'} count-up" data-counter="${profit}" data-money="1">${money(0)}</div></div>
        <div class="card"><div class="card-label">Low Stock</div><div class="card-value ${lowStock ? 'negative' : ''} count-up" data-counter="${lowStock}">0</div></div>
      </div>

      <div class="chart-grid">
        <div class="panel">
          <div class="panel-header"><h2>Sales — Last 7 Days</h2></div>
          <div class="panel-body"><div class="chart-wrap"><canvas id="salesChart"></canvas></div></div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2>Expense Breakdown</h2></div>
          <div class="panel-body"><div class="chart-wrap"><canvas id="expenseChart"></canvas></div></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h2>Recent Invoices</h2></div>
        <div class="panel-body">
          <div class="table-wrap"><table>
            <thead><tr><th>#</th><th>Customer</th><th>Date</th><th class="text-right">Total</th></tr></thead>
            <tbody>${recentInv || `<tr><td colspan="4" class="empty">No invoices yet</td></tr>`}</tbody>
          </table></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h2>Low Stock</h2></div>
        <div class="panel-body">
          <div class="table-wrap"><table>
            <thead><tr><th>Product</th><th class="text-center">Stock</th><th class="text-center">Reorder</th><th class="text-center">Status</th></tr></thead>
            <tbody>${lowList || `<tr><td colspan="4" class="empty">All stocked up 🎉</td></tr>`}</tbody>
          </table></div>
        </div>
      </div>
    `;

    animateCounters();
    renderCharts();
    refreshIcons();
  }, 150);
}