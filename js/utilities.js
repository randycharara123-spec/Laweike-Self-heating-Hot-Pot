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
  const addExpense = (values = {}) => {
    openModal("Add expense",`<form id="expenseForm" class="form-grid">
      <div class="field"><label data-i18n="Description">Description</label><input name="description" value="${escapeHTML(values.description || "")}" required></div><div class="field"><label data-i18n="Date">Date</label><input name="date" type="date" value="${escapeHTML(values.date || now())}" required></div>
      <div class="field"><label data-i18n="Category">Category</label><select name="category">${["Operations", "Utilities", "Payroll", "Marketing", "Other"].map((category) => `<option value="${category}" data-i18n="${category}" ${values.category === category ? "selected" : ""}>${category}</option>`).join("")}</select></div>
      <div class="field"><label data-i18n="Amount">Amount</label><input name="amount" type="number" min=".01" step=".01" value="${values.amount == null ? "" : escapeHTML(values.amount)}" required></div>
    </form>`,`<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button><button class="btn" id="saveExpenseBtn" data-i18n="Save">Save</button>`);
    document.getElementById("saveExpenseBtn").addEventListener("click",()=>{
      const form=document.getElementById("expenseForm");if(!form.reportValidity())return;
      const data=Object.fromEntries(new FormData(form));data.description=data.description.trim();data.amount=Number(data.amount);
      if(!data.description){toast("Description is required.","error");return;}
      DB.expenses.push({id:uid("EX"),...data});saveDB();closeModal();navigate("utilities");toast("Expense saved","success");
    });
  };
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
  const scanInvoice = () => {
    openModal("Scan invoice", `<div class="form-grid">
      <div class="field full"><label for="invoiceImage" data-i18n="Invoice image">Invoice image</label><input id="invoiceImage" type="file" accept="image/*" capture="environment"></div>
      <p class="muted field full" data-i18n="Invoice OCR runs in your browser. The image stays on this device; the OCR engine and English model are downloaded on first use.">Invoice OCR runs in your browser. The image stays on this device; the OCR engine and English model are downloaded on first use.</p>
      <p id="invoiceScanStatus" class="muted field full" role="status" aria-live="polite" data-i18n-live></p>
    </div>`, `<button class="btn btn-secondary" data-close-modal data-i18n="Cancel">Cancel</button>`);
    const fileInput = document.getElementById("invoiceImage");
    const status = document.getElementById("invoiceScanStatus");
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        status.textContent = uiTranslate("Choose an invoice image.");
        return;
      }
      fileInput.disabled = true;
      status.textContent = uiTranslate("Loading invoice OCR...");
      let worker;
      try {
        const engine = await loadInvoiceOCR();
        worker = await engine.createWorker("eng", 1, {
          logger: (progress) => {
            const currentStatus = document.getElementById("invoiceScanStatus");
            if (currentStatus && progress.status) {
              const percent = Number.isFinite(progress.progress) ? ` ${Math.round(progress.progress * 100)}%` : "";
              currentStatus.textContent = `${progress.status}${percent}`;
            }
          }
        });
        const result = await worker.recognize(file);
        const values = parseInvoiceOCR(result.data.text);
        closeModal();
        addExpense(values);
        toast("Review the extracted invoice details before saving.", "success");
      } catch (error) {
        console.error("Could not scan invoice.", error);
        status.textContent = uiTranslate("Could not scan invoice: {{error}}", { error: error.message });
        fileInput.disabled = false;
      } finally {
        if (worker) await worker.terminate();
      }
    });
  };
  const total=DB.expenses.reduce((sum,e)=>sum+e.amount,0);
  const records = [
    ...DB.expenses.map((expense) => ({ ...expense, recordType: "Expense" })),
    ...(DB.transactions || [])
      .filter((transaction) => ["Purchase", "Purchase Credit", "Return Purchase"].includes(transaction.type))
      .map((transaction) => ({
        date: transaction.date,
        description: transaction.productId
          ? DB.products.find((product) => product.id === transaction.productId)?.name || transaction.note
          : transaction.note || transaction.type,
        category: transaction.type,
        amount: transaction.amount,
        quantity: transaction.quantity,
        recordType: transaction.type
      }))
  ].sort((a, b) => b.date.localeCompare(a.date));
  container.innerHTML=`<div class="panel"><div class="panel-header section-header expense-header"><h2 data-i18n="Expense records">Expense records</h2><div class="expense-header-actions">
    <button class="btn compact-action" id="addExpenseBtn" title="Add expense" data-i18n-title="Add expense"><span aria-hidden="true">+</span><span class="compact-action-label" data-i18n="Add expense">Add expense</span></button>
    <button class="btn compact-action" id="addPurchaseBtn" title="Record purchase" data-i18n-title="Record purchase"><span aria-hidden="true">+</span><span class="compact-action-label" data-i18n="Purchase">Purchase</span></button>
    <button class="btn btn-secondary compact-action" id="scanInvoiceBtn" title="Scan invoice" data-i18n-title="Scan invoice"><span aria-hidden="true">OCR</span><span class="compact-action-label" data-i18n="Scan invoice">Scan invoice</span></button>
  </div></div><div class="panel-body"><div class="table-wrap"><table><thead><tr><th data-i18n="Date">Date</th><th data-i18n="Description">Description</th><th data-i18n="Category">Category</th><th class="text-right" data-i18n="Amount">Amount</th></tr></thead><tbody>
  ${records.map((record)=>`<tr><td>${formatDate(record.date)}</td><td>${escapeHTML(record.description)}${record.quantity ? ` <span class="muted">(${record.quantity} pcs)</span>` : ""}</td><td>${record.recordType === "Expense" ? escapeHTML(record.category) : `<span class="badge ${record.recordType === "Purchase" ? "badge-green" : record.recordType === "Purchase Credit" ? "badge-yellow" : "badge-blue"}">${escapeHTML(record.recordType)}</span>`}</td><td class="text-right">${money(record.amount)}</td></tr>`).join("")||`<tr><td colspan="4" class="empty" data-i18n="No expenses yet">No expenses yet</td></tr>`}</tbody></table></div></div></div>
  <div class="card"><div class="card-label" data-i18n="Total expenses">Total expenses</div><div class="card-value negative">${money(total)}</div></div>`;
  document.getElementById("addExpenseBtn").addEventListener("click", () => addExpense());
  document.getElementById("addPurchaseBtn").addEventListener("click", addPurchase);
  document.getElementById("scanInvoiceBtn").addEventListener("click", scanInvoice);
}

let invoiceOCRPromise;
function loadInvoiceOCR() {
  if (typeof Tesseract !== "undefined") return Promise.resolve(Tesseract);
  if (!invoiceOCRPromise) {
    invoiceOCRPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
      script.onload = () => typeof Tesseract === "undefined"
        ? reject(new Error("OCR engine did not initialize."))
        : resolve(Tesseract);
      script.onerror = () => {
        invoiceOCRPromise = null;
        reject(new Error("Could not load the OCR engine. Check your internet connection and try again."));
      };
      document.head.appendChild(script);
    });
  }
  return invoiceOCRPromise;
}

function parseInvoiceOCR(text) {
  const lines = String(text).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const normalized = lines.join("\n");
  const date = parseInvoiceDate(normalized) || now();
  const descriptionLine = lines.find((line) => /^description\s*[:#-]\s*\S/i.test(line)) ||
    lines.find((line) => /^(?:vendor|supplier|merchant)\s*[:#-]\s*\S/i.test(line));
  const description = (descriptionLine
    ? descriptionLine.replace(/^(?:description|vendor|supplier|merchant)\s*[:#-]\s*/i, "")
    : lines.find((line) => !/^(?:invoice|receipt|tax invoice|date|tel|phone|email|www\.|https?:)/i.test(line) &&
      !/(?:invoice|receipt)\s*(?:no|number|#)\s*[:#-]?\s*\w+/i.test(line) && line.length > 2)) || "";
  const category = inferExpenseCategory(normalized);
  const amount = parseInvoiceAmount(lines);
  return { date, description, category, amount: amount ?? "" };
}

function parseInvoiceDate(text) {
  const iso = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(text);
  if (iso) return validInvoiceDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const numeric = /\b(\d{1,2})[/. -](\d{1,2})[/. -](20\d{2})\b/.exec(text);
  if (numeric) return validInvoiceDate(Number(numeric[3]), Number(numeric[1]), Number(numeric[2]));
  const named = /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(20\d{2})\b/i.exec(text);
  if (named) {
    const month = new Date(`${named[1]} 1, ${named[3]}`).getMonth() + 1;
    return validInvoiceDate(Number(named[3]), month, Number(named[2]));
  }
  return "";
}

function validInvoiceDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseInvoiceAmount(lines) {
  const amountPattern = /(?:[$€£]\s*)?\(?-?\d[\d,]*(?:\.\d{2})\)?/g;
  const preferred = lines.filter((line) => /\b(?:grand\s+total|invoice\s+total|amount\s+due|balance\s+due|total\s+due|total)\b/i.test(line));
  for (const line of [...preferred].reverse()) {
    const matches = [...line.matchAll(amountPattern)];
    if (matches.length) {
      const value = Number(matches.at(-1)[0].replace(/[$€£,\s()]/g, ""));
      if (Number.isFinite(value) && value > 0) return value;
    }
  }
  const values = lines.filter((line) => !/\b(?:date|invoice|receipt|phone|tel|fax|tax\s+id)\b/i.test(line))
    .flatMap((line) => [...line.matchAll(amountPattern)].map((match) =>
    Number(match[0].replace(/[$€£,\s()]/g, ""))))
    .filter((value) => Number.isFinite(value) && value > 0);
  return values.length ? Math.max(...values) : null;
}

function inferExpenseCategory(text) {
  const explicit = /\bcategory\s*[:=-]\s*(operations|utilities|payroll|marketing|other)\b/i.exec(text);
  if (explicit) return explicit[1][0].toUpperCase() + explicit[1].slice(1).toLowerCase();
  const lower = text.toLowerCase();
  if (/\b(?:electricity|water bill|internet|utility|utilities|gas bill)\b/.test(lower)) return "Utilities";
  if (/\b(?:salary|payroll|wages)\b/.test(lower)) return "Payroll";
  if (/\b(?:advertising|marketing|promotion)\b/.test(lower)) return "Marketing";
  if (/\b(?:office|supplies|maintenance|rent|operations)\b/.test(lower)) return "Operations";
  return "Other";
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
