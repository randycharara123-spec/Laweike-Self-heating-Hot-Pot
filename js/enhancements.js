function initTheme() {
  const saved = localStorage.getItem("supermart-theme") || "light";
  document.documentElement.dataset.theme = saved;
  updateThemeLabel();
  document.getElementById("themeToggle").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("supermart-theme", next);
    updateThemeLabel();
  });
  document.getElementById("resetDataBtn").addEventListener("click", () => {
    if (!confirm("Reset all local ERP data to sample state?")) return;
    resetDB(); navigate("dashboard"); toast("Data reset","success");
  });
}
function updateThemeLabel() {
  const dark = document.documentElement.dataset.theme === "dark";
  document.getElementById("themeLabel").textContent = dark ? "Light Mode" : "Dark Mode";
}
function exportDB() {
  const blob = new Blob([JSON.stringify(DB,null,2)], { type:"application/json" });
  const link=document.createElement("a"); link.href=URL.createObjectURL(blob); link.download=`supermart-backup-${now()}.json`; link.click(); URL.revokeObjectURL(link.href);
}
function importDB(file) {
  const reader=new FileReader();
  reader.onload=()=>{try{const data=JSON.parse(reader.result);if(!data.products||!data.invoices)throw new Error("Invalid backup");DB=data;saveDB();navigate(location.hash.slice(1)||"dashboard");toast("Backup imported","success");}catch(error){toast(error.message,"error");}};
  reader.readAsText(file);
}
