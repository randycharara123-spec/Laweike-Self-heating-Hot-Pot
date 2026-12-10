const DB_KEY = "supermart-erp-db-v1";
const now = () => new Date().toISOString().slice(0, 10);
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function sampleDB() {
  return {
    products: [
      { id: uid("P"), sku: "SKU-001", name: "Rice 5kg", category: "Groceries", cost: 18, price: 24, stock: 42, reorder: 10 },
      { id: uid("P"), sku: "SKU-002", name: "Cooking Oil 2L", category: "Groceries", cost: 7.5, price: 11, stock: 8, reorder: 12 },
      { id: uid("P"), sku: "SKU-003", name: "Soft Drinks 1.5L", category: "Beverages", cost: 1.2, price: 2.5, stock: 75, reorder: 20 }
    ],
    stockMoves: [],
    invoices: [
      { id: uid("INV"), number: "INV-1001", customer: "Green Market", date: now(), status: "Paid", items: [{ name: "Rice 5kg", qty: 4, price: 24 }], total: 96 }
    ],
    quotations: [],
    creditNotes: [],
    customers: [
      { id: uid("C"), name: "Green Market", email: "orders@greenmarket.example", phone: "555-0101", balance: 0 },
      { id: uid("C"), name: "City Corner", email: "hello@citycorner.example", phone: "555-0102", balance: 0 }
    ],
    expenses: []
  };
}

let DB = loadDB();
function loadDB() {
  try {
    const saved = localStorage.getItem(DB_KEY);
    return saved ? JSON.parse(saved) : sampleDB();
  } catch (_) {
    return sampleDB();
  }
}
function saveDB() { localStorage.setItem(DB_KEY, JSON.stringify(DB)); }
function resetDB() {
  DB = sampleDB();
  saveDB();
  return DB;
}
function money(value) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value) || 0);
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}
function formatDate(value) {
  if (!value) return "";
  return new Date(`${value}T00:00:00`).toLocaleDateString();
}
function toast(message, type = "") {
  const element = document.getElementById("toast");
  element.textContent = message;
  element.className = `toast ${type}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.add("hidden"), 2600);
}
function openModal(title, body, footer = "") {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = body;
  document.getElementById("modalFooter").innerHTML = footer;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function closeModal() {
  document.getElementById("modalBackdrop").classList.add("hidden");
}
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("modalClose").addEventListener("click", closeModal);
  document.getElementById("modalBackdrop").addEventListener("click", (event) => {
    if (event.target.id === "modalBackdrop") closeModal();
  });
});
