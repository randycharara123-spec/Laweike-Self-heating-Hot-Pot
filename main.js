const TAB_TITLES = {
  dashboard: "Dashboard",
  products: "Products",
  warehouse: "Warehouse",
  invoices: "Invoices",
  quotations: "Quotations",
  creditnotes: "Credit Notes",
  accounts: "Accounts",
  utilities: "Utilities"
};

function navigate(tab) {
  const selectedTab = TAB_TITLES[tab] ? tab : "dashboard";
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.tab === selectedTab);
  });

  document.getElementById("pageTitle").textContent = TAB_TITLES[selectedTab];
  location.hash = selectedTab;

  const content = document.getElementById("content");
  content.innerHTML = selectedTab === "dashboard"
    ? '<div class="cards-grid"><div class="card"><div class="card-label">Status</div><div class="card-value">Ready</div></div></div>'
    : '<div class="panel"><div class="panel-header"><h2>' + TAB_TITLES[selectedTab] + '</h2></div><div class="panel-body"><p>No sample data is configured.</p></div></div>';
}

document.querySelectorAll(".nav-item").forEach((item) => {
  item.addEventListener("click", () => navigate(item.dataset.tab));
});

document.getElementById("themeToggle").addEventListener("click", () => {
  const root = document.documentElement;
  const isDark = root.dataset.theme === "dark";
  root.dataset.theme = isDark ? "light" : "dark";
  document.getElementById("themeLabel").textContent = isDark ? "Dark Mode" : "Light Mode";
});

document.getElementById("resetDataBtn").addEventListener("click", () => {
  if (confirm("Reset data to the initial state?")) {
    navigate("dashboard");
  }
});

window.addEventListener("hashchange", () => {
  navigate(location.hash.slice(1));
});

navigate(location.hash.slice(1) || "dashboard");