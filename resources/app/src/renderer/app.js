const viewMeta = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Live KPIs, low-stock tracking, and stock distribution."
  },
  customers: {
    title: "Customers",
    subtitle: "Maintain customer master data used by sales entries."
  },
  products: {
    title: "Products",
    subtitle: "Manage product master data. Batch numbers are handled separately in purchases."
  },
  vendors: {
    title: "Vendors",
    subtitle: "Store supplier details used for purchasing and stock alerts."
  },
  "new-entry": {
    title: "New Entry",
    subtitle: "Quick shortcuts for purchase and sale posting."
  },
  purchase: {
    title: "Purchase",
    subtitle: "Create purchase invoices with multiple items and a separate batch number on each line."
  },
  sales: {
    title: "Sales",
    subtitle: "Create sales invoices with multiple items, batch selection, and item-wise discount percentage."
  },
  inventory: {
    title: "Inventory",
    subtitle: "Batch-wise stock ledger with separate balances for each product batch."
  },
  reports: {
    title: "Reports",
    subtitle: "Date-wise product and client reports with filtered sales and purchase activity."
  },
  "calc-dashboard": {
    title: "Calculus Dashboard",
    subtitle: "MTH-106 integrated analytical KPIs, demand trends, cost/revenue derivatives, and optimization."
  },
  "calc-functions-limits": {
    title: "Functions, Limits & Continuity",
    subtitle: "CLO1 & CLO2: Inventory models, domain/range, inverse target revenue, limits, and reorder discontinuities."
  },
  "calc-differentiation": {
    title: "Differentiation & Rates of Change",
    subtitle: "CLO3: Marginal cost/revenue/profit, differentiation rules, depletion rates, and implicit budget constraint."
  },
  "calc-tangents": {
    title: "Tangents, Normals & Linear Approximation",
    subtitle: "CLO3: Tangent/normal lines, horizontal-tangent normals, and small-change linear estimation."
  },
  "calc-optimization": {
    title: "Optimization & Extreme Values",
    subtitle: "CLO4: Economic Order Quantity (EOQ), profit maximization, and second derivative classification."
  },
  "calc-theorems": {
    title: "Rolle's Theorem & Mean Value Theorem",
    subtitle: "CLO4: Hypothesis verification, parallel secant/tangent c, concavity, and inflection points."
  },
  "calc-integration": {
    title: "Integration & Cumulative Analysis",
    subtitle: "CLO5: Fundamental Theorem of Calculus, area under demand curve, and syllabus integration techniques."
  },
  "calc-riemann": {
    title: "Numerical Integration & Riemann Sums",
    subtitle: "CLO5: Left, Right, Midpoint, and Trapezoidal approximations vs exact integral and historical sales."
  },
  "calc-learning": {
    title: "Calculus Learning Centre",
    subtitle: "MTH-106 CLO1–CLO5 syllabus mapping, formula reference, and presentation guide."
  }
};

const state = {
  dashboard: {
    customerCount: 0,
    productCount: 0,
    purchaseAmount: 0,
    saleAmount: 0,
    stockAmount: 0,
    profitLoss: 0,
    lowStockCount: 0,
    lowStockItems: [],
    chart: []
  },
  customers: [],
  vendors: [],
  products: [],
  purchases: [],
  sales: [],
  inventory: [],
  reportType: "product",
  reportProductId: "",
  reportCustomerId: "",
  reportDateFrom: "",
  reportDateTo: "",
  activeView: "dashboard",
  calc: window.CalculusViews ? window.CalculusViews.createDefaultCalcState() : {}
};

function createPurchaseInvoiceDraft() {
  return {
    vendor_id: "",
    purchase_date: today(),
    notes: "",
    line: {
      product_id: "",
      batch_number: "",
      units: "",
      cost: ""
    },
    items: []
  };
}

function createSaleInvoiceDraft() {
  return {
    customer_id: "",
    sale_date: today(),
    notes: "",
    line: {
      product_id: "",
      batch_number: "",
      units: "",
      sell_price: "",
      discount_percentage: "0"
    },
    items: []
  };
}

const invoiceDrafts = {
  purchase: createPurchaseInvoiceDraft(),
  sale: createSaleInvoiceDraft()
};

const titleNode = document.querySelector("#page-title");
const subtitleNode = document.querySelector("#page-subtitle");
const contentNode = document.querySelector("#content");
const navButtons = Array.from(document.querySelectorAll(".nav-link"));
const navGroupToggles = Array.from(document.querySelectorAll("[data-nav-group]"));
const toastNode = document.querySelector("#toast");
const reportPdfButton = document.querySelector("#report-pdf-button");
const importButton = document.querySelector("#import-button");
const exportButton = document.querySelector("#export-button");
const backupButton = document.querySelector("#backup-button");
const refreshButton = document.querySelector("#refresh-button");
const modalNode = document.querySelector("#entity-modal");
const modalTitleNode = document.querySelector("#modal-title");
const modalSubtitleNode = document.querySelector("#modal-subtitle");
const modalBodyNode = document.querySelector("#modal-body");
let activeReceiptPayload = null;

const entityConfig = {
  customer: {
    save: (payload) => window.inventoryApi.saveCustomer(payload),
    delete: (id) => window.inventoryApi.deleteCustomer(id),
    label: "customer"
  },
  vendor: {
    save: (payload) => window.inventoryApi.saveVendor(payload),
    delete: (id) => window.inventoryApi.deleteVendor(id),
    label: "vendor"
  },
  product: {
    save: (payload) => window.inventoryApi.saveProduct(payload),
    delete: (id) => window.inventoryApi.deleteProduct(id),
    label: "product"
  },
  purchase: {
    save: (payload) => (payload.id ? window.inventoryApi.updatePurchase(payload) : window.inventoryApi.createPurchase(payload)),
    delete: (id) => window.inventoryApi.deletePurchase(id),
    label: "purchase entry",
    invoiceSave: (payload) => window.inventoryApi.createPurchaseInvoice(payload),
    invoiceLabel: "purchase invoice"
  },
  sale: {
    save: (payload) => (payload.id ? window.inventoryApi.updateSale(payload) : window.inventoryApi.createSale(payload)),
    delete: (id) => window.inventoryApi.deleteSale(id),
    label: "sale entry",
    invoiceSave: (payload) => window.inventoryApi.createSaleInvoice(payload),
    invoiceLabel: "sale invoice"
  }
};

const submitButtonLabels = {
  customer: { create: "Save Customer", edit: "Update Customer" },
  vendor: { create: "Save Vendor", edit: "Update Vendor" },
  product: { create: "Save Product", edit: "Update Product" },
  purchase: { create: "Save Purchase", edit: "Update Purchase" },
  sale: { create: "Save Sale", edit: "Update Sale" }
};

const modalMeta = {
  customer: {
    title: "Customer Form",
    subtitle: "Add or update customer details in a popup form.",
    createAction: "Add Customer"
  },
  vendor: {
    title: "Vendor Form",
    subtitle: "Add or update supplier details in a popup form.",
    createAction: "Add Vendor"
  },
  product: {
    title: "Product Form",
    subtitle: "Double-click a product row any time to edit code, prices, vendor, or stock rule.",
    createAction: "Add Product"
  },
  purchase: {
    title: "Purchase Invoice",
    subtitle: "Create a purchase invoice with multiple product lines, or open any saved row to update a single line.",
    createAction: "New Purchase Invoice"
  },
  sale: {
    title: "Sales Invoice",
    subtitle: "Create a sales invoice with multiple items, or open any saved row to update a single line.",
    createAction: "New Sales Invoice"
  }
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 2
  }).format(Number(value ?? 0));
}

function formatDate(value) {
  if (!value) {
    return "-";
  }

  return new Date(`${value}T00:00:00`).toLocaleDateString("en-PK", {
    year: "numeric",
    month: "short",
    day: "2-digit"
  });
}

function formatNumber(value) {
  return Number(value ?? 0).toLocaleString("en-PK");
}

function today() {
  return new Date().toISOString().slice(0, 10);
}


function getReceiptRows(entity, invoiceNumber = "", recordId = "") {
  const source = entity === "purchase" ? state.purchases : state.sales;
  const normalizedInvoice = String(invoiceNumber || "").trim();

  if (normalizedInvoice) {
    return source.filter((item) => String(item.invoice_number || "").trim() === normalizedInvoice);
  }

  return source.filter((item) => String(item.id) === String(recordId));
}

function buildReceiptPayload(entity, invoiceNumber = "", recordId = "") {
  const rows = getReceiptRows(entity, invoiceNumber, recordId);
  if (!rows.length) {
    throw new Error("Receipt data could not be found.");
  }

  const first = rows[0];
  const normalizedInvoice = String(first.invoice_number || invoiceNumber || "").trim();
  const receiptNumber = normalizedInvoice || `${entity === "purchase" ? "PUR" : "SAL"}-ENTRY-${String(first.id).padStart(5, "0")}`;
  const notes = Array.from(new Set(rows.map((item) => String(item.notes || "").trim()).filter(Boolean))).join(" | ");

  if (entity === "purchase") {
    const vendor = getVendorById(first.vendor_id);
    const total = rows.reduce((sum, item) => sum + Number(item.amount || 0), 0);

    return {
      entity,
      title: "Purchase Receipt",
      typeLabel: "Purchase / Stock Receipt",
      receiptNumber,
      date: formatDate(first.purchase_date),
      party: {
        label: "Vendor / Supplier",
        name: first.vendor_name || vendor?.name || "Not specified",
        code: "",
        phone: vendor?.phone || "",
        address: ""
      },
      columns: ["Code", "Product", "Batch", "Quantity", "Unit Cost", "Amount"],
      rows: rows.map((item) => [
        item.product_code || "-",
        item.product_name || "-",
        item.batch_number || "-",
        formatNumber(item.units),
        formatCurrency(item.cost),
        formatCurrency(item.amount)
      ]),
      subtotal: formatCurrency(total),
      discount: "",
      total: formatCurrency(total),
      notes
    };
  }

  const customer = getCustomerById(first.customer_id);
  const grossTotal = rows.reduce((sum, item) => sum + Number(item.gross_amount || 0), 0);
  const discountTotal = rows.reduce((sum, item) => sum + Number(item.discount_amount || 0), 0);
  const netTotal = rows.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  return {
    entity,
    title: "Sales Receipt",
    typeLabel: "Customer Sales Receipt",
    receiptNumber,
    date: formatDate(first.sale_date),
    party: {
      label: "Customer",
      name: first.customer_name || customer?.name || "Not specified",
      code: first.customer_code || customer?.customer_code || "",
      phone: customer?.phone || "",
      address: customer?.address || ""
    },
    columns: ["Code", "Product", "Batch", "Quantity", "Unit Price", "Discount", "Net Amount"],
    rows: rows.map((item) => [
      item.product_code || "-",
      item.product_name || "-",
      item.batch_number || "-",
      formatNumber(item.sale_units),
      formatCurrency(item.sell_price),
      `${formatNumber(item.discount_percentage)}%`,
      formatCurrency(item.amount)
    ]),
    subtotal: formatCurrency(grossTotal),
    discount: formatCurrency(discountTotal),
    total: formatCurrency(netTotal),
    notes
  };
}

function renderReceiptPreview(payload) {
  const party = payload.party || {};
  const columns = payload.columns || [];
  const rows = payload.rows || [];

  return `
    <section class="receipt-preview-shell">
      <article class="receipt-preview">
        <header class="receipt-preview-header">
          <div>
            <p class="receipt-kicker">Inventory Management System</p>
            <h3>${escapeHtml(payload.title)}</h3>
          </div>
          <div class="receipt-number-block">
            <span>Receipt / Invoice</span>
            <strong>${escapeHtml(payload.receiptNumber)}</strong>
            <small>${escapeHtml(payload.date)}</small>
          </div>
        </header>

        <div class="receipt-party-card">
          <span>${escapeHtml(party.label || "Transaction Party")}</span>
          <strong>${escapeHtml(party.name || "-")}</strong>
          ${party.code ? `<p>${escapeHtml(party.code)}</p>` : ""}
          ${party.phone ? `<p>${escapeHtml(party.phone)}</p>` : ""}
          ${party.address ? `<p>${escapeHtml(party.address)}</p>` : ""}
        </div>

        <div class="table-wrap receipt-table-wrap">
          <table class="compact-table receipt-table">
            <thead><tr>${columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr></thead>
            <tbody>
              ${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}
            </tbody>
          </table>
        </div>

        <div class="receipt-summary">
          ${payload.subtotal ? `<div><span>Subtotal</span><strong>${escapeHtml(payload.subtotal)}</strong></div>` : ""}
          ${payload.discount ? `<div><span>Discount</span><strong>${escapeHtml(payload.discount)}</strong></div>` : ""}
          <div class="receipt-grand-total"><span>Total</span><strong>${escapeHtml(payload.total)}</strong></div>
        </div>

        ${payload.notes ? `<div class="receipt-notes"><strong>Notes</strong><p>${escapeHtml(payload.notes)}</p></div>` : ""}
      </article>

      <div class="form-actions receipt-preview-actions">
        <button class="primary-button" type="button" data-action="print-receipt">Print Receipt</button>
        <button class="secondary-button" type="button" data-action="save-receipt-pdf">Save as PDF</button>
        <button class="ghost-button" type="button" data-action="close-modal">Close</button>
      </div>
    </section>
  `;
}

function openReceiptModal(entity, invoiceNumber = "", recordId = "") {
  const payload = buildReceiptPayload(entity, invoiceNumber, recordId);
  activeReceiptPayload = payload;
  modalTitleNode.textContent = payload.title;
  modalSubtitleNode.textContent = `Receipt ${payload.receiptNumber}. Print it or save a PDF copy.`;
  modalBodyNode.innerHTML = renderReceiptPreview(payload);
  modalNode.classList.remove("hidden");
  modalNode.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
}

function setNavGroupOpen(groupName, isOpen) {
  const toggle = document.querySelector(`[data-nav-group="${groupName}"]`);
  const menu = document.querySelector(`[data-nav-menu="${groupName}"]`);
  if (!toggle || !menu) {
    return;
  }

  toggle.setAttribute("aria-expanded", String(isOpen));
  toggle.classList.toggle("active-group", isOpen);
  menu.hidden = !isOpen;
}

function revealActiveNavGroup() {
  for (const menu of document.querySelectorAll("[data-nav-menu]")) {
    const containsActiveView = Boolean(menu.querySelector(`[data-view="${state.activeView}"]`));
    if (containsActiveView) {
      setNavGroupOpen(menu.dataset.navMenu, true);
    }
  }
}

function getInvoiceDraft(entity) {
  return invoiceDrafts[entity];
}

function resetInvoiceDraft(entity) {
  if (entity === "purchase") {
    invoiceDrafts.purchase = createPurchaseInvoiceDraft();
  }

  if (entity === "sale") {
    invoiceDrafts.sale = createSaleInvoiceDraft();
  }
}

function setView(view) {
  closeModal();
  state.activeView = view;
  render();
}

function applyData(payload) {
  state.dashboard = payload.dashboard;
  state.customers = payload.customers;
  state.vendors = payload.vendors;
  state.products = payload.products;
  state.purchases = payload.purchases;
  state.sales = payload.sales;
  state.inventory = payload.inventory;

  const hasSelectedProduct = state.products.some((item) => String(item.id) === String(state.reportProductId));
  if (!hasSelectedProduct) {
    state.reportProductId = String(state.products[0]?.id ?? "");
  }

  const hasSelectedCustomer = state.customers.some((item) => String(item.id) === String(state.reportCustomerId));
  if (!hasSelectedCustomer) {
    state.reportCustomerId = String(state.customers[0]?.id ?? "");
  }

  if (state.calc) {
    const hasCalcProduct = state.products.some((item) => String(item.id) === String(state.calc.productId));
    if (!hasCalcProduct) {
      state.calc.productId = String(state.products[0]?.id ?? "");
    }
  }
}

function getProductById(productId) {
  return state.products.find((item) => String(item.id) === String(productId));
}

function getCustomerById(customerId) {
  return state.customers.find((item) => String(item.id) === String(customerId));
}

function getVendorById(vendorId) {
  return state.vendors.find((item) => String(item.id) === String(vendorId));
}

function getPurchaseById(purchaseId) {
  return state.purchases.find((item) => String(item.id) === String(purchaseId));
}

function getSaleById(saleId) {
  return state.sales.find((item) => String(item.id) === String(saleId));
}

function getInventoryByProductId(productId) {
  return state.inventory.filter((item) => String(item.product_id ?? item.id) === String(productId));
}

function getInventoryByBatch(productId, batchNumber) {
  return state.inventory.find((item) => (
    String(item.product_id ?? item.id) === String(productId)
    && String(item.batch_number ?? "") === String(batchNumber ?? "")
  ));
}

function getAvailableBatchInventory(productId, selectedBatchNumber = "") {
  return getInventoryByProductId(productId)
    .filter((item) => {
      const batchNumber = String(item.batch_number ?? "");
      const isSelected = batchNumber === String(selectedBatchNumber ?? "");
      return batchNumber && (Number(item.balance_stock || 0) > 0 || isSelected);
    })
    .slice()
    .sort((left, right) => String(left.batch_number).localeCompare(String(right.batch_number), "en", { sensitivity: "base" }));
}

function getInvoiceSaleReservedUnits(productId, batchNumber) {
  const saleDraft = getInvoiceDraft("sale");
  return saleDraft.items.reduce((total, item) => {
    if (
      String(item.product_id) === String(productId)
      && String(item.batch_number) === String(batchNumber)
    ) {
      return total + Number(item.units || 0);
    }

    return total;
  }, 0);
}

function getInvoiceSaleBatchInventory(productId, selectedBatchNumber = "") {
  return getInventoryByProductId(productId)
    .map((item) => {
      const reservedUnits = getInvoiceSaleReservedUnits(productId, item.batch_number);
      return {
        ...item,
        available_stock: Number(item.balance_stock || 0) - reservedUnits
      };
    })
    .filter((item) => {
      const batchNumber = String(item.batch_number ?? "");
      const isSelected = batchNumber === String(selectedBatchNumber ?? "");
      return batchNumber && (Number(item.available_stock || 0) > 0 || isSelected);
    })
    .slice()
    .sort((left, right) => String(left.batch_number).localeCompare(String(right.batch_number), "en", { sensitivity: "base" }));
}

function getInvoiceSaleAvailableStock(productId, batchNumber) {
  const match = getInvoiceSaleBatchInventory(productId, batchNumber)
    .find((item) => String(item.batch_number) === String(batchNumber));

  return Number(match?.available_stock || 0);
}

function getFileName(filePath) {
  return String(filePath ?? "").split(/[/\\]/).pop() || "file";
}

function getRowInvoiceKey(row, fallbackPrefix) {
  return String(row?.invoice_number || "").trim() || `${fallbackPrefix}-${row?.id ?? ""}`;
}

function getLaterDate(currentValue, candidateValue) {
  if (!currentValue) {
    return candidateValue || "";
  }

  if (!candidateValue) {
    return currentValue;
  }

  return currentValue >= candidateValue ? currentValue : candidateValue;
}

function isDateWithinRange(dateValue, dateFrom, dateTo) {
  const normalizedDate = String(dateValue || "").trim();
  if (!normalizedDate) {
    return false;
  }

  const from = String(dateFrom || "").trim();
  const to = String(dateTo || "").trim();

  if (from && normalizedDate < from) {
    return false;
  }

  if (to && normalizedDate > to) {
    return false;
  }

  return true;
}

function filterRowsByDate(rows, fieldName, dateFrom, dateTo) {
  return rows.filter((row) => isDateWithinRange(row[fieldName], dateFrom, dateTo));
}

function getReportDateLabel(dateFrom, dateTo) {
  const from = String(dateFrom || "").trim();
  const to = String(dateTo || "").trim();

  if (from && to) {
    return `${formatDate(from)} to ${formatDate(to)}`;
  }

  if (from) {
    return `From ${formatDate(from)}`;
  }

  if (to) {
    return `Up to ${formatDate(to)}`;
  }

  return "All Dates";
}

function sanitizeFileNamePart(value) {
  const normalized = String(value ?? "")
    .trim()
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "report";
}

function computeProductReport(productId, filters = {}) {
  const normalizedProductId = String(productId || "").trim();
  const product = getProductById(normalizedProductId);

  if (!product) {
    return null;
  }

  const dateFrom = String(filters.dateFrom || "").trim();
  const dateTo = String(filters.dateTo || "").trim();
  const purchases = filterRowsByDate(
    state.purchases.filter((item) => String(item.product_id) === normalizedProductId),
    "purchase_date",
    dateFrom,
    dateTo
  );
  const sales = filterRowsByDate(
    state.sales.filter((item) => String(item.product_id) === normalizedProductId),
    "sale_date",
    dateFrom,
    dateTo
  );
  const inventoryRows = getInventoryByProductId(normalizedProductId).filter((item) => String(item.batch_number || "").trim());
  const customerMap = new Map();
  const batchMap = new Map();

  for (const sale of sales) {
    const key = String(sale.customer_id || sale.customer_code || sale.customer_name || sale.id);
    const summary = customerMap.get(key) || {
      customer_id: sale.customer_id,
      customer_code: sale.customer_code,
      customer_name: sale.customer_name,
      invoiceKeys: new Set(),
      total_units: 0,
      gross_amount: 0,
      discount_amount: 0,
      net_amount: 0,
      last_sale_date: ""
    };

    summary.invoiceKeys.add(getRowInvoiceKey(sale, "sale"));
    summary.total_units += Number(sale.sale_units ?? sale.units ?? 0);
    summary.gross_amount += Number(sale.gross_amount ?? 0);
    summary.discount_amount += Number(sale.discount_amount ?? 0);
    summary.net_amount += Number(sale.amount ?? 0);
    summary.last_sale_date = getLaterDate(summary.last_sale_date, String(sale.sale_date || ""));
    customerMap.set(key, summary);

    const batchKey = String(sale.batch_number || "").trim() || "__no_batch__";
    const batchSummary = batchMap.get(batchKey) || {
      batch_number: sale.batch_number,
      vendor_name: "",
      purchase_units: 0,
      sale_units: 0,
      range_balance: 0,
      current_balance: Number(getInventoryByBatch(normalizedProductId, sale.batch_number)?.balance_stock || 0)
    };
    batchSummary.sale_units += Number(sale.sale_units ?? sale.units ?? 0);
    batchMap.set(batchKey, batchSummary);
  }

  for (const purchase of purchases) {
    const batchKey = String(purchase.batch_number || "").trim() || "__no_batch__";
    const batchSummary = batchMap.get(batchKey) || {
      batch_number: purchase.batch_number,
      vendor_name: purchase.vendor_name,
      purchase_units: 0,
      sale_units: 0,
      range_balance: 0,
      current_balance: Number(getInventoryByBatch(normalizedProductId, purchase.batch_number)?.balance_stock || 0)
    };
    batchSummary.vendor_name = batchSummary.vendor_name || purchase.vendor_name;
    batchSummary.purchase_units += Number(purchase.units || 0);
    batchMap.set(batchKey, batchSummary);
  }

  const customers = Array.from(customerMap.values())
    .map((item) => ({
      ...item,
      invoice_count: item.invoiceKeys.size
    }))
    .sort((left, right) => right.total_units - left.total_units || String(left.customer_name).localeCompare(String(right.customer_name), "en", { sensitivity: "base" }));

  const purchaseHistory = purchases
    .slice()
    .sort((left, right) => String(right.purchase_date || "").localeCompare(String(left.purchase_date || "")) || Number(right.id) - Number(left.id));

  const batchStock = Array.from(batchMap.values())
    .map((item) => ({
      ...item,
      range_balance: Number(item.purchase_units || 0) - Number(item.sale_units || 0)
    }))
    .sort((left, right) => String(left.batch_number || "").localeCompare(String(right.batch_number || ""), "en", { sensitivity: "base" }));

  const totals = {
    purchase_units: purchases.reduce((total, item) => total + Number(item.units || 0), 0),
    purchase_amount: purchases.reduce((total, item) => total + Number(item.amount || 0), 0),
    sale_units: sales.reduce((total, item) => total + Number(item.sale_units ?? item.units ?? 0), 0),
    gross_sale_amount: sales.reduce((total, item) => total + Number(item.gross_amount || 0), 0),
    discount_amount: sales.reduce((total, item) => total + Number(item.discount_amount || 0), 0),
    net_sale_amount: sales.reduce((total, item) => total + Number(item.amount || 0), 0),
    range_balance: batchStock.reduce((total, item) => total + Number(item.range_balance || 0), 0),
    current_stock: inventoryRows.reduce((total, item) => total + Number(item.balance_stock || 0), 0),
    stock_value: inventoryRows.reduce((total, item) => total + Number(item.amount || 0), 0),
    purchase_invoice_count: new Set(purchases.map((item) => getRowInvoiceKey(item, "purchase"))).size,
    sale_invoice_count: new Set(sales.map((item) => getRowInvoiceKey(item, "sale"))).size,
    customer_count: customers.length,
    batch_count: batchStock.length,
    current_batch_count: inventoryRows.length
  };

  return {
    product,
    dateLabel: getReportDateLabel(dateFrom, dateTo),
    totals,
    customers,
    purchaseHistory,
    batchStock
  };
}

function computeClientReport(customerId, filters = {}) {
  const normalizedCustomerId = String(customerId || "").trim();
  const customer = getCustomerById(normalizedCustomerId);

  if (!customer) {
    return null;
  }

  const dateFrom = String(filters.dateFrom || "").trim();
  const dateTo = String(filters.dateTo || "").trim();
  const sales = filterRowsByDate(
    state.sales.filter((item) => String(item.customer_id) === normalizedCustomerId),
    "sale_date",
    dateFrom,
    dateTo
  );
  const productMap = new Map();

  for (const sale of sales) {
    const key = String(sale.product_id || sale.product_code || sale.product_name || sale.id);
    const summary = productMap.get(key) || {
      product_id: sale.product_id,
      product_code: sale.product_code,
      product_name: sale.product_name,
      invoiceKeys: new Set(),
      batchKeys: new Set(),
      total_units: 0,
      gross_amount: 0,
      discount_amount: 0,
      net_amount: 0,
      last_sale_date: ""
    };

    summary.invoiceKeys.add(getRowInvoiceKey(sale, "sale"));
    summary.batchKeys.add(String(sale.batch_number || "").trim() || "-");
    summary.total_units += Number(sale.sale_units ?? sale.units ?? 0);
    summary.gross_amount += Number(sale.gross_amount || 0);
    summary.discount_amount += Number(sale.discount_amount || 0);
    summary.net_amount += Number(sale.amount || 0);
    summary.last_sale_date = getLaterDate(summary.last_sale_date, String(sale.sale_date || ""));
    productMap.set(key, summary);
  }

  const products = Array.from(productMap.values())
    .map((item) => ({
      ...item,
      invoice_count: item.invoiceKeys.size,
      batch_count: item.batchKeys.size
    }))
    .sort((left, right) => right.total_units - left.total_units || String(left.product_name).localeCompare(String(right.product_name), "en", { sensitivity: "base" }));

  const invoiceHistory = sales
    .slice()
    .sort((left, right) => String(right.sale_date || "").localeCompare(String(left.sale_date || "")) || Number(right.id) - Number(left.id));

  const totals = {
    product_count: products.length,
    invoice_count: new Set(sales.map((item) => getRowInvoiceKey(item, "sale"))).size,
    total_units: sales.reduce((total, item) => total + Number(item.sale_units ?? item.units ?? 0), 0),
    gross_amount: sales.reduce((total, item) => total + Number(item.gross_amount || 0), 0),
    discount_amount: sales.reduce((total, item) => total + Number(item.discount_amount || 0), 0),
    net_amount: sales.reduce((total, item) => total + Number(item.amount || 0), 0)
  };

  return {
    customer,
    dateLabel: getReportDateLabel(dateFrom, dateTo),
    totals,
    products,
    invoiceHistory
  };
}

function getCurrentReportExportPayload() {
  if (state.activeView !== "reports") {
    return null;
  }

  const generatedAt = new Date().toLocaleString("en-PK", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });

  if (state.reportType === "client") {
    const report = computeClientReport(state.reportCustomerId || state.customers[0]?.id || "", {
      dateFrom: state.reportDateFrom,
      dateTo: state.reportDateTo
    });

    if (!report) {
      return null;
    }

    return {
      suggestedFileName: `client-report-${sanitizeFileNamePart(report.customer.customer_code || report.customer.name)}-${today()}.pdf`,
      title: "Client Report",
      subtitle: `${report.customer.customer_code} | ${report.customer.name}`,
      generatedAt,
      metaLines: [
        `Date Range: ${report.dateLabel}`,
        `Phone: ${report.customer.phone || "-"}`,
        `Address: ${report.customer.address || "-"}`
      ],
      metrics: [
        { label: "Products Bought", value: formatNumber(report.totals.product_count) },
        { label: "Sale Invoices", value: formatNumber(report.totals.invoice_count) },
        { label: "Units Bought", value: formatNumber(report.totals.total_units) },
        { label: "Gross Sales", value: formatCurrency(report.totals.gross_amount) },
        { label: "Discount Given", value: formatCurrency(report.totals.discount_amount) },
        { label: "Net Sales", value: formatCurrency(report.totals.net_amount) }
      ],
      sections: [
        {
          title: "Product-Wise Client Sales",
          subtitle: "Products purchased by this client in the selected date range.",
          badge: `${formatNumber(report.totals.product_count)} products`,
          columns: ["Code", "Product", "Invoices", "Batches", "Units", "Discount", "Net Sales", "Last Sale"],
          rows: report.products.map((item) => [
            item.product_code || "-",
            item.product_name || "-",
            formatNumber(item.invoice_count),
            formatNumber(item.batch_count),
            formatNumber(item.total_units),
            formatCurrency(item.discount_amount),
            formatCurrency(item.net_amount),
            formatDate(item.last_sale_date)
          ]),
          note: "No product sales found for this client in the selected date range."
        },
        {
          title: "Client Sales History",
          subtitle: "Invoice line history for this client in the selected date range.",
          badge: `${formatNumber(report.totals.invoice_count)} invoices`,
          columns: ["Invoice", "Date", "Code", "Product", "Batch", "Units", "Sell Price", "Discount %", "Net Amount"],
          rows: report.invoiceHistory.map((item) => [
            item.invoice_number || "-",
            formatDate(item.sale_date),
            item.product_code || "-",
            item.product_name || "-",
            item.batch_number || "-",
            formatNumber(item.sale_units ?? item.units ?? 0),
            formatCurrency(item.sell_price),
            `${formatNumber(item.discount_percentage)}%`,
            formatCurrency(item.amount)
          ]),
          note: "No sales history found for this client in the selected date range."
        }
      ]
    };
  }

  const report = computeProductReport(state.reportProductId || state.products[0]?.id || "", {
    dateFrom: state.reportDateFrom,
    dateTo: state.reportDateTo
  });

  if (!report) {
    return null;
  }

  return {
    suggestedFileName: `product-report-${sanitizeFileNamePart(report.product.code || report.product.name)}-${today()}.pdf`,
    title: "Product Report",
    subtitle: `${report.product.code} | ${report.product.name}`,
    generatedAt,
    metaLines: [
      `Date Range: ${report.dateLabel}`,
      `Default Vendor: ${report.product.vendor_name || "Not assigned"}`,
      `Reorder Level: ${formatNumber(report.product.min_stock_level)}`,
      `Current Stock: ${formatNumber(report.totals.current_stock)}`
    ],
    metrics: [
      { label: "Purchase Units", value: formatNumber(report.totals.purchase_units) },
      { label: "Purchase Amount", value: formatCurrency(report.totals.purchase_amount) },
      { label: "Sale Units", value: formatNumber(report.totals.sale_units) },
      { label: "Net Sales", value: formatCurrency(report.totals.net_sale_amount) },
      { label: "Discount Given", value: formatCurrency(report.totals.discount_amount) },
      { label: "Stock Value", value: formatCurrency(report.totals.stock_value) }
    ],
    sections: [
      {
        title: "Client-Wise Sales",
        subtitle: "Customers who purchased this product in the selected date range.",
        badge: `${formatNumber(report.totals.sale_invoice_count)} sales invoices`,
        columns: ["Cust_ID", "Customer", "Invoices", "Units", "Discount", "Net Sales", "Last Sale"],
        rows: report.customers.map((item) => [
          item.customer_code || "-",
          item.customer_name || "-",
          formatNumber(item.invoice_count),
          formatNumber(item.total_units),
          formatCurrency(item.discount_amount),
          formatCurrency(item.net_amount),
          formatDate(item.last_sale_date)
        ]),
        note: "No customer-wise sales found for this product in the selected date range."
      },
      {
        title: "Batch Movement",
        subtitle: "Purchase and sale movement by batch for the selected date range.",
        badge: `${formatNumber(report.totals.batch_count)} active batches`,
        columns: ["Batch", "Vendor", "Purchased", "Sold", "Range Net", "Current Stock"],
        rows: report.batchStock.map((item) => [
          item.batch_number || "-",
          item.vendor_name || "-",
          formatNumber(item.purchase_units),
          formatNumber(item.sale_units),
          formatNumber(item.range_balance),
          formatNumber(item.current_balance)
        ]),
        note: "No batch movement found for this product in the selected date range."
      },
      {
        title: "Purchase History",
        subtitle: "Line-by-line purchase entries for this product in the selected date range.",
        badge: `${formatNumber(report.totals.purchase_invoice_count)} purchase invoices`,
        columns: ["Invoice", "Date", "Batch", "Vendor", "Units", "Cost", "Amount"],
        rows: report.purchaseHistory.map((item) => [
          item.invoice_number || "-",
          formatDate(item.purchase_date),
          item.batch_number || "-",
          item.vendor_name || "-",
          formatNumber(item.units),
          formatCurrency(item.cost),
          formatCurrency(item.amount)
        ]),
        note: "No purchase history found for this product in the selected date range."
      }
    ]
  };
}

function renderMetricCard(label, value, accentClass) {
  return `
    <article class="metric-card ${accentClass}">
      <p class="label">${escapeHtml(label)}</p>
      <p class="value">${value}</p>
    </article>
  `;
}

function renderEmptyState(message) {
  return `<div class="empty-state">${escapeHtml(message)}</div>`;
}

function renderDashboard() {
  const chartItems = state.dashboard.chart.slice(0, 5);
  const alertItems = state.dashboard.lowStockItems.slice(0, 4);
  const totalUnits = state.inventory.reduce(
    (total, item) => total + Number(item.balance_stock || 0),
    0
  );
  const totalSaleUnits = state.inventory.reduce(
    (total, item) => total + Number(item.sale_units || 0),
    0
  );

  const metrics = [
    renderMetricCard("Customers", formatNumber(state.dashboard.customerCount), "metric-accent-navy"),
    renderMetricCard("Products", formatNumber(state.dashboard.productCount), "metric-accent-green"),
    renderMetricCard("Purchase Amount", formatCurrency(state.dashboard.purchaseAmount), "metric-accent-yellow"),
    renderMetricCard("Sale Amount", formatCurrency(state.dashboard.saleAmount), "metric-accent-orange"),
    renderMetricCard("Stock Amount", formatCurrency(state.dashboard.stockAmount), "metric-accent-red"),
    renderMetricCard("Profit & Loss", formatCurrency(state.dashboard.profitLoss), "metric-accent-purple")
  ].join("");

  const chartMax = Math.max(
    1,
    ...chartItems.map((item) => Number(item.balanceStock || 0))
  );

  const chartRows = chartItems.length
    ? chartItems
        .map((item) => {
          const width = Math.max(6, Math.round((Number(item.balanceStock || 0) / chartMax) * 100));
          return `
            <div class="chart-row">
              <span>${escapeHtml(item.name)}</span>
              <div class="bar-track">
                <div class="bar-fill" style="width: ${width}%"></div>
              </div>
              <strong>${formatNumber(item.balanceStock)}</strong>
            </div>
          `;
        })
        .join("")
    : renderEmptyState("No purchase or sales activity yet. Add transactions to see live stock movement.");

  const alerts = alertItems.length
    ? alertItems
        .map((item) => `
          <div class="alert-card">
            <div>
              <strong>${escapeHtml(item.name)}</strong>
              <span>${escapeHtml(item.vendor_name || "No vendor assigned")} | Contact: ${escapeHtml(item.notification || "n/a")}</span>
            </div>
            <div class="alert-stock">
              <strong>${formatNumber(item.balance_stock)}</strong>
              <span>left</span>
            </div>
          </div>
        `)
        .join("")
    : renderEmptyState("No low stock alerts. Current stock levels are above reorder limits.");

  return `
    <section class="dashboard-layout">
      <section class="metrics-grid">${metrics}</section>

      <section class="dashboard-main-grid">
        <article class="panel">
          <div class="dashboard-highlights">
            <div class="highlight-card">
              <p>Units in Stock</p>
              <strong>${formatNumber(totalUnits)}</strong>
            </div>
            <div class="highlight-card">
              <p>Total Sale Units</p>
              <strong>${formatNumber(totalSaleUnits)}</strong>
            </div>
            <div class="highlight-card">
              <p>Need Restock</p>
              <strong>${formatNumber(state.dashboard.lowStockCount)} Items</strong>
            </div>
          </div>

          <div class="panel-header">
            <div>
              <h3 class="panel-title">Stock by Product</h3>
              <p class="panel-subtitle">Top product lines visible on one screen without extra scrolling.</p>
            </div>
            <span class="status-badge status-good">Top ${formatNumber(chartItems.length)} lines</span>
          </div>
          <div class="chart-stack">${chartRows}</div>
          <div class="dashboard-footer-note">
            <span>Inventory chart is compact for quick desktop review.</span>
            <button class="ghost-button" type="button" data-action="navigate" data-view="inventory">Open Full Inventory</button>
          </div>
        </article>

        <div class="dashboard-side-column">
          <article class="panel">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Low Stock Notifications</h3>
                <p class="panel-subtitle">Only the most urgent alerts are shown here for a cleaner dashboard.</p>
              </div>
              <span class="status-badge status-low">${formatNumber(state.dashboard.lowStockCount)} alerts</span>
            </div>
            <div class="stock-alert-list">${alerts}</div>
            <div class="dashboard-footer-note">
              <span>Use Inventory for the full notification list.</span>
              <button class="ghost-button" type="button" data-action="navigate" data-view="inventory">See All Alerts</button>
            </div>
          </article>
        </div>
      </section>
    </section>
  `;
}

function renderEntityToolbar(entity, title, subtitle, buttonLabel = modalMeta[entity]?.createAction || "Add") {
  return `
    <div class="panel-header panel-header-spread">
      <div>
        <h3 class="panel-title">${escapeHtml(title)}</h3>
        <p class="panel-subtitle">${escapeHtml(subtitle)}</p>
      </div>
      <button class="primary-button" type="button" data-action="open-form" data-entity="${entity}">
        ${escapeHtml(buttonLabel)}
      </button>
    </div>
  `;
}

function renderCustomerForm() {
  return `
    <form class="record-form" data-entity-form="customer">
      <input type="hidden" name="id" />
      <div class="field-grid">
        <div class="field">
          <label for="customer_code">Customer Code</label>
          <input id="customer_code" name="customer_code" type="text" placeholder="Auto generated if empty" />
        </div>
        <div class="field">
          <label for="customer_name">Customer Name</label>
          <input id="customer_name" name="name" type="text" placeholder="Enter customer name" required />
        </div>
        <div class="field">
          <label for="customer_address">Address</label>
          <textarea id="customer_address" name="address" placeholder="Enter customer address"></textarea>
        </div>
        <div class="field">
          <label for="customer_phone">Cell No</label>
          <input id="customer_phone" name="phone" type="text" placeholder="03xx..." />
        </div>
      </div>
      <div class="form-actions">
        <button class="primary-button" type="submit">Save Customer</button>
        <button class="ghost-button" type="button" data-action="reset-form" data-entity="customer">Clear</button>
        <button class="ghost-button" type="button" data-action="close-modal">Close</button>
      </div>
    </form>
  `;
}

function renderVendorForm() {
  return `
    <form class="record-form" data-entity-form="vendor">
      <input type="hidden" name="id" />
      <div class="field-grid">
        <div class="field">
          <label for="vendor_name">Vendor Name</label>
          <input id="vendor_name" name="name" type="text" placeholder="Enter vendor name" required />
        </div>
        <div class="field">
          <label for="vendor_phone">Cell No</label>
          <input id="vendor_phone" name="phone" type="text" placeholder="03xx..." />
        </div>
      </div>
      <div class="form-actions">
        <button class="primary-button" type="submit">Save Vendor</button>
        <button class="ghost-button" type="button" data-action="reset-form" data-entity="vendor">Clear</button>
        <button class="ghost-button" type="button" data-action="close-modal">Close</button>
      </div>
    </form>
  `;
}

function renderVendorOptions(selectedId = "") {
  return state.vendors
    .map((item) => `
      <option value="${item.id}" ${String(selectedId) === String(item.id) ? "selected" : ""}>
        ${escapeHtml(item.name)}
      </option>
    `)
    .join("");
}

function renderProductOptions(selectedId = "") {
  return state.products
    .map((item) => `
      <option value="${item.id}" ${String(selectedId) === String(item.id) ? "selected" : ""}>
        ${escapeHtml(item.code)} | ${escapeHtml(item.name)}
      </option>
    `)
    .join("");
}

function renderCustomerOptions(selectedId = "") {
  return state.customers
    .map((item) => `
      <option value="${item.id}" ${String(selectedId) === String(item.id) ? "selected" : ""}>
        ${escapeHtml(item.customer_code)} | ${escapeHtml(item.name)}
      </option>
    `)
    .join("");
}

function renderSaleBatchOptions(productId, selectedBatchNumber = "") {
  const items = getAvailableBatchInventory(productId, selectedBatchNumber);

  return items
    .map((item) => `
      <option value="${escapeHtml(item.batch_number)}" ${String(selectedBatchNumber) === String(item.batch_number) ? "selected" : ""}>
        ${escapeHtml(item.batch_number)} | Stock ${formatNumber(item.balance_stock)}
      </option>
    `)
    .join("");
}

function renderInvoiceSaleBatchOptions(productId, selectedBatchNumber = "") {
  const items = getInvoiceSaleBatchInventory(productId, selectedBatchNumber);

  return items
    .map((item) => `
      <option value="${escapeHtml(item.batch_number)}" ${String(selectedBatchNumber) === String(item.batch_number) ? "selected" : ""}>
        ${escapeHtml(item.batch_number)} | Stock ${formatNumber(item.available_stock)}
      </option>
    `)
    .join("");
}

function renderProductForm() {
  return `
    <form class="record-form" data-entity-form="product">
      <input type="hidden" name="id" />
      <div class="field-grid">
        <div class="field-row">
          <div class="field">
            <label for="product_code">Code</label>
            <input id="product_code" name="code" type="text" placeholder="R001" required />
          </div>
          <div class="field">
            <label for="product_name">Product Name</label>
            <input id="product_name" name="name" type="text" placeholder="Enter product name" required />
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="product_purchase_price">Purchase Price</label>
            <input id="product_purchase_price" name="purchase_price" type="number" step="0.01" min="0" required />
          </div>
          <div class="field">
            <label for="product_selling_price">Selling Price</label>
            <input id="product_selling_price" name="selling_price" type="number" step="0.01" min="0" required />
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="product_vendor">Vendor</label>
            <select id="product_vendor" name="vendor_id">
              <option value="">Select vendor</option>
              ${renderVendorOptions()}
            </select>
          </div>
          <div class="field">
            <label for="product_min_stock">Min Stock Level</label>
            <input id="product_min_stock" name="min_stock_level" type="number" min="0" step="1" value="50" />
          </div>
        </div>
      </div>
      <div class="form-actions">
        <button class="primary-button" type="submit">Save Product</button>
        <button class="ghost-button" type="button" data-action="reset-form" data-entity="product">Clear</button>
        <button class="ghost-button" type="button" data-action="close-modal">Close</button>
      </div>
    </form>
  `;
}

function renderCustomerView() {
  const rows = state.customers.length
    ? state.customers
        .map((item) => `
          <tr class="editable-row" data-row-entity="customer" data-id="${item.id}">
            <td>${escapeHtml(item.customer_code)}</td>
            <td>${escapeHtml(item.name)}</td>
            <td>${escapeHtml(item.address || "-")}</td>
            <td>${escapeHtml(item.phone || "-")}</td>
            <td class="table-actions">
              <button class="table-action" type="button" data-action="edit-record" data-entity="customer" data-id="${item.id}">Edit</button>
              <button class="table-action danger" type="button" data-action="delete-record" data-entity="customer" data-id="${item.id}">Delete</button>
            </td>
          </tr>
        `)
        .join("")
    : `<tr><td colspan="5">${renderEmptyState("No customers added yet.")}</td></tr>`;

  return `
    <section class="view-stack">
      <article class="panel">
        ${renderEntityToolbar("customer", "Customer Records", "Use popup form for creating and updating customer details.", "Add Customer")}
        <div class="summary-strip">
          <div class="summary-card">
            <p>Total Customers</p>
            <strong>${formatNumber(state.customers.length)}</strong>
          </div>
          <div class="summary-card">
            <p>Latest Code</p>
            <strong>${escapeHtml(state.customers[0]?.customer_code || "Not added yet")}</strong>
          </div>
          <div class="summary-card">
            <p>Used in Sales</p>
            <strong>${formatNumber(state.sales.length)}</strong>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Cust_ID</th>
                <th>Name</th>
                <th>Address</th>
                <th>Cell No</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </article>
    </section>
  `;
}

function renderVendorView() {
  const rows = state.vendors.length
    ? state.vendors
        .map((item) => `
          <tr class="editable-row" data-row-entity="vendor" data-id="${item.id}">
            <td>${escapeHtml(item.name)}</td>
            <td>${escapeHtml(item.phone || "-")}</td>
            <td>${formatNumber(item.product_count)}</td>
            <td class="table-actions">
              <button class="table-action" type="button" data-action="edit-record" data-entity="vendor" data-id="${item.id}">Edit</button>
              <button class="table-action danger" type="button" data-action="delete-record" data-entity="vendor" data-id="${item.id}">Delete</button>
            </td>
          </tr>
        `)
        .join("")
    : `<tr><td colspan="4">${renderEmptyState("No vendors added yet.")}</td></tr>`;

  return `
    <section class="view-stack">
      <article class="panel">
        ${renderEntityToolbar("vendor", "Vendor Records", "Keep the list visible and open vendor forms only when needed.", "Add Vendor")}
        <div class="summary-strip">
          <div class="summary-card">
            <p>Total Vendors</p>
            <strong>${formatNumber(state.vendors.length)}</strong>
          </div>
          <div class="summary-card">
            <p>Linked Products</p>
            <strong>${formatNumber(state.products.filter((item) => item.vendor_id).length)}</strong>
          </div>
          <div class="summary-card">
            <p>Purchase Entries</p>
            <strong>${formatNumber(state.purchases.length)}</strong>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Vendor Name</th>
                <th>Cell No</th>
                <th>Products</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </article>
    </section>
  `;
}

function renderProductView() {
  const rows = state.products.length
    ? state.products
        .map((item) => `
          <tr class="editable-row" data-row-entity="product" data-id="${item.id}">
            <td>${escapeHtml(item.code)}</td>
            <td class="product-name-cell">${escapeHtml(item.name)}</td>
            <td>${formatCurrency(item.purchase_price)}</td>
            <td>${formatCurrency(item.selling_price)}</td>
            <td class="product-vendor-cell">${escapeHtml(item.vendor_name || "-")}</td>
            <td>${formatNumber(item.min_stock_level)}</td>
            <td class="table-actions">
              <button class="table-action" type="button" data-action="edit-record" data-entity="product" data-id="${item.id}">Edit</button>
              <button class="table-action danger" type="button" data-action="delete-record" data-entity="product" data-id="${item.id}">Delete</button>
            </td>
          </tr>
        `)
        .join("")
    : `<tr><td colspan="7">${renderEmptyState("No products added yet.")}</td></tr>`;

  return `
    <section class="view-stack">
      <article class="panel">
        ${renderEntityToolbar("product", "Product Records", "Double-click any product row to open the update popup. Batch numbers are now handled inside purchases.", "Add Product")}
        <div class="summary-strip">
          <div class="summary-card">
            <p>Total Products</p>
            <strong>${formatNumber(state.products.length)}</strong>
          </div>
          <div class="summary-card">
            <p>Default Vendor Links</p>
            <strong>${formatNumber(state.products.filter((item) => item.vendor_id).length)}</strong>
          </div>
          <div class="summary-card">
            <p>Low Stock Rules</p>
            <strong>${formatNumber(state.products.filter((item) => item.min_stock_level > 0).length)}</strong>
          </div>
        </div>

        <div class="table-note">Compact table mode is active. Batch numbers now live in the purchase module, and rows can be double-clicked for update.</div>

        <div class="table-wrap compact-wrap product-table-wrap">
          <table class="compact-table product-table">
            <colgroup>
              <col style="width: 74px" />
              <col style="width: 220px" />
              <col style="width: 120px" />
              <col style="width: 120px" />
              <col style="width: 140px" />
              <col style="width: 84px" />
              <col style="width: 112px" />
            </colgroup>
            <thead>
              <tr>
                <th>Code</th>
                <th>Product Name</th>
                <th>Purchase Price</th>
                <th>Selling Price</th>
                <th>Vendor</th>
                <th>Min Stock</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </article>
    </section>
  `;
}

function renderNewEntryView() {
  return `
    <section class="action-grid">
      <article class="action-card purchase">
        <div>
          <h3>Purchase Section</h3>
          <p>Receive new stock from vendors and update available inventory.</p>
        </div>
        <button class="secondary-button" type="button" data-action="navigate" data-view="purchase">Open Purchase Section</button>
      </article>

      <article class="action-card sales">
        <div>
          <h3>Sales Section</h3>
          <p>Post customer sales, validate stock, and track outgoing ledger.</p>
        </div>
        <button class="secondary-button" type="button" data-action="navigate" data-view="sales">Open Sales Section</button>
      </article>
    </section>
  `;
}

function syncInvoiceDraftFromForm(entity) {
  const form = getEntityForm(entity);
  const draft = getInvoiceDraft(entity);

  if (!form || form.dataset.formMode !== "invoice" || !draft) {
    return draft;
  }

  if (entity === "purchase") {
    draft.vendor_id = form.elements.namedItem("vendor_id")?.value ?? "";
    draft.purchase_date = form.elements.namedItem("purchase_date")?.value || today();
    draft.notes = form.elements.namedItem("notes")?.value ?? "";
    draft.line = {
      product_id: form.elements.namedItem("draft_product_id")?.value ?? "",
      batch_number: form.elements.namedItem("draft_batch_number")?.value ?? "",
      units: form.elements.namedItem("draft_units")?.value ?? "",
      cost: form.elements.namedItem("draft_cost")?.value ?? ""
    };
  }

  if (entity === "sale") {
    draft.customer_id = form.elements.namedItem("customer_id")?.value ?? "";
    draft.sale_date = form.elements.namedItem("sale_date")?.value || today();
    draft.notes = form.elements.namedItem("notes")?.value ?? "";
    draft.line = {
      product_id: form.elements.namedItem("draft_product_id")?.value ?? "",
      batch_number: form.elements.namedItem("draft_batch_number")?.value ?? "",
      units: form.elements.namedItem("draft_units")?.value ?? "",
      sell_price: form.elements.namedItem("draft_sell_price")?.value ?? "",
      discount_percentage: form.elements.namedItem("draft_discount_percentage")?.value ?? "0"
    };
  }

  return draft;
}

function syncPurchaseInvoiceLine(resetDependentFields = false) {
  const draft = getInvoiceDraft("purchase");
  const product = getProductById(draft.line.product_id);

  if (resetDependentFields) {
    draft.line.batch_number = "";
    draft.line.units = "";
    draft.line.cost = product ? String(product.purchase_price ?? 0) : "";
    if (!draft.vendor_id && product?.vendor_id) {
      draft.vendor_id = String(product.vendor_id);
    }
  }
}

function syncSaleInvoiceLine(resetDependentFields = false) {
  const draft = getInvoiceDraft("sale");
  const product = getProductById(draft.line.product_id);

  if (resetDependentFields) {
    draft.line.batch_number = "";
    draft.line.units = "";
    draft.line.sell_price = product ? String(product.selling_price ?? 0) : "";
    draft.line.discount_percentage = "0";
  }

  const batchOptions = draft.line.product_id
    ? getInvoiceSaleBatchInventory(draft.line.product_id, draft.line.batch_number)
    : [];
  const hasSelectedBatch = batchOptions.some((item) => String(item.batch_number) === String(draft.line.batch_number));

  if (!hasSelectedBatch) {
    draft.line.batch_number = batchOptions[0]?.batch_number ?? "";
  }
}

function rerenderInvoiceModal(entity, focusName = "") {
  if (entity === "sale") {
    syncSaleInvoiceLine(false);
  }

  modalBodyNode.innerHTML = renderModalForm(entity);

  const focusField = focusName
    ? getEntityForm(entity)?.elements.namedItem(focusName)
    : modalBodyNode.querySelector("input:not([type=\"hidden\"]):not([readonly]), select:not([disabled]), textarea");

  focusField?.focus();
}

function renderPurchaseInvoiceForm() {
  const draft = getInvoiceDraft("purchase");
  const purchaseDisabled = !state.products.length;
  const totalUnits = draft.items.reduce((total, item) => total + Number(item.units || 0), 0);
  const totalAmount = draft.items.reduce((total, item) => total + (Number(item.units || 0) * Number(item.cost || 0)), 0);
  const rows = draft.items.length
    ? draft.items.map((item, index) => {
      const product = getProductById(item.product_id);
      return `
        <tr>
          <td>${escapeHtml(product?.code || "-")}</td>
          <td>${escapeHtml(product?.name || "-")}</td>
          <td>${escapeHtml(item.batch_number || "-")}</td>
          <td>${formatNumber(item.units)}</td>
          <td>${formatCurrency(item.cost)}</td>
          <td>${formatCurrency(Number(item.units || 0) * Number(item.cost || 0))}</td>
          <td class="table-actions">
            <button class="table-action danger" type="button" data-action="remove-invoice-item" data-entity="purchase" data-index="${index}">Remove</button>
          </td>
        </tr>
      `;
    }).join("")
    : `<tr><td colspan="7">${renderEmptyState("No purchase items added yet.")}</td></tr>`;

  return `
    ${purchaseDisabled ? `<div class="helper-note">No products exist yet. Add products first, then create a purchase invoice.</div>` : ""}

    <form class="record-form" data-entity-form="purchase" data-form-mode="invoice">
      <div class="helper-note">Invoice number is generated automatically on save. Add all purchase lines here, then save once.</div>

      <div class="summary-strip">
        <div class="summary-card">
          <p>Invoice Lines</p>
          <strong>${formatNumber(draft.items.length)}</strong>
        </div>
        <div class="summary-card">
          <p>Total Units</p>
          <strong>${formatNumber(totalUnits)}</strong>
        </div>
        <div class="summary-card">
          <p>Invoice Amount</p>
          <strong>${formatCurrency(totalAmount)}</strong>
        </div>
      </div>

      <div class="invoice-builder-grid">
        <section class="invoice-section">
          <h4>Invoice Header</h4>
          <div class="field-grid">
            <div class="field-row">
              <div class="field">
                <label for="purchase_invoice_vendor">Vendor</label>
                <select id="purchase_invoice_vendor" name="vendor_id">
                  <option value="">Use product vendor</option>
                  ${renderVendorOptions(draft.vendor_id)}
                </select>
              </div>
              <div class="field">
                <label for="purchase_invoice_date">Date</label>
                <input id="purchase_invoice_date" name="purchase_date" type="date" value="${escapeHtml(draft.purchase_date || today())}" />
              </div>
            </div>
            <div class="field">
              <label for="purchase_invoice_notes">Notes</label>
              <textarea id="purchase_invoice_notes" name="notes" placeholder="Optional notes for the full invoice">${escapeHtml(draft.notes || "")}</textarea>
            </div>
          </div>
        </section>

        <section class="invoice-section">
          <h4>Add Item</h4>
          <div class="field-grid">
            <div class="field-row">
              <div class="field">
                <label for="purchase_invoice_product">Product</label>
                <select id="purchase_invoice_product" name="draft_product_id" ${purchaseDisabled ? "disabled" : ""}>
                  <option value="">Select product</option>
                  ${renderProductOptions(draft.line.product_id)}
                </select>
              </div>
              <div class="field">
                <label for="purchase_invoice_batch">Batch Number</label>
                <input id="purchase_invoice_batch" name="draft_batch_number" type="text" placeholder="Enter batch number" value="${escapeHtml(draft.line.batch_number || "")}" ${purchaseDisabled ? "disabled" : ""} />
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="purchase_invoice_units">Units</label>
                <input id="purchase_invoice_units" name="draft_units" type="number" min="1" step="1" value="${escapeHtml(draft.line.units || "")}" ${purchaseDisabled ? "disabled" : ""} />
              </div>
              <div class="field">
                <label for="purchase_invoice_cost">Cost</label>
                <input id="purchase_invoice_cost" name="draft_cost" type="number" min="0" step="0.01" value="${escapeHtml(draft.line.cost || "")}" ${purchaseDisabled ? "disabled" : ""} />
              </div>
            </div>
          </div>
          <div class="form-actions inline-actions">
            <button class="secondary-button" type="button" data-action="add-invoice-item" data-entity="purchase" ${purchaseDisabled ? "disabled" : ""}>Add Item</button>
          </div>
        </section>
      </div>

      <div class="table-wrap compact-wrap invoice-draft-table-wrap">
        <table class="compact-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Product Name</th>
              <th>Batch</th>
              <th>Units</th>
              <th>Cost</th>
              <th>Amount</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>

      <div class="form-actions">
        <button class="primary-button" type="submit" ${purchaseDisabled || !draft.items.length ? "disabled" : ""}>Save Purchase Invoice</button>
        <button class="ghost-button" type="button" data-action="reset-form" data-entity="purchase">Clear Invoice</button>
        <button class="ghost-button" type="button" data-action="close-modal">Close</button>
      </div>
    </form>
  `;
}

function renderPurchaseForm() {
  const purchaseDisabled = !state.products.length;

  return `
    <form class="record-form" data-entity-form="purchase">
      <input type="hidden" name="id" />
      <div class="field-grid">
        <div class="field">
          <label for="purchase_invoice_number">Invoice Number</label>
          <input id="purchase_invoice_number" name="invoice_number" type="text" readonly />
        </div>
        <div class="field-row">
          <div class="field">
            <label for="purchase_product">Product</label>
            <select id="purchase_product" name="product_id" ${purchaseDisabled ? "disabled" : ""} required>
              <option value="">Select product</option>
              ${renderProductOptions()}
            </select>
          </div>
          <div class="field">
            <label for="purchase_batch_number">Batch Number</label>
            <input id="purchase_batch_number" name="batch_number" type="text" placeholder="Enter purchase batch" required />
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="purchase_vendor">Vendor</label>
            <select id="purchase_vendor" name="vendor_id">
              <option value="">Use product vendor</option>
              ${renderVendorOptions()}
            </select>
          </div>
          <div class="field">
            <label for="purchase_date">Date</label>
            <input id="purchase_date" name="purchase_date" type="date" value="${today()}" />
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="purchase_units">Units</label>
            <input id="purchase_units" name="units" type="number" min="1" step="1" required />
          </div>
          <div class="field">
            <label for="purchase_cost">Cost</label>
            <input id="purchase_cost" name="cost" type="number" min="0" step="0.01" required />
          </div>
        </div>
        <div class="field">
          <label for="purchase_notes">Notes</label>
          <textarea id="purchase_notes" name="notes" placeholder="Optional notes"></textarea>
        </div>
      </div>
      <div class="form-actions">
        <button class="primary-button" type="submit" ${purchaseDisabled ? "disabled" : ""}>Save Purchase</button>
        <button class="ghost-button" type="button" data-action="reset-form" data-entity="purchase">Clear</button>
        <button class="ghost-button" type="button" data-action="close-modal">Close</button>
      </div>
    </form>
  `;
}

function renderPurchaseView() {
  const invoiceCount = new Set(
    state.purchases
      .map((item) => String(item.invoice_number || "").trim())
      .filter(Boolean)
  ).size;
  const rows = state.purchases.length
    ? state.purchases
        .map((item) => `
          <tr class="editable-row" data-row-entity="purchase" data-id="${item.id}">
            <td>${escapeHtml(item.invoice_number || "-")}</td>
            <td>${escapeHtml(item.product_code)}</td>
            <td>${escapeHtml(item.product_name)}</td>
            <td>${escapeHtml(item.batch_number || "-")}</td>
            <td>${escapeHtml(item.vendor_name || "-")}</td>
            <td>${formatDate(item.purchase_date)}</td>
            <td>${formatNumber(item.units)}</td>
            <td>${formatCurrency(item.cost)}</td>
            <td>${formatCurrency(item.amount)}</td>
            <td class="table-actions">
              <button class="table-action receipt" type="button" data-action="view-receipt" data-entity="purchase" data-id="${item.id}" data-invoice="${escapeHtml(item.invoice_number || "")}">Receipt</button>
              <button class="table-action" type="button" data-action="edit-record" data-entity="purchase" data-id="${item.id}">Edit</button>
              <button class="table-action danger" type="button" data-action="delete-record" data-entity="purchase" data-id="${item.id}">Delete</button>
            </td>
          </tr>
        `)
        .join("")
    : `<tr><td colspan="10">${renderEmptyState("No purchase entries posted yet.")}</td></tr>`;

  return `
    <section class="view-stack">
      <article class="panel">
        ${renderEntityToolbar("purchase", "Purchase Ledger", "Open purchase invoice in popup. Add multiple items, and each line keeps its own batch number.", "New Purchase Invoice")}
        <div class="summary-strip">
          <div class="summary-card">
            <p>Total Purchases</p>
            <strong>${formatCurrency(state.dashboard.purchaseAmount)}</strong>
          </div>
          <div class="summary-card">
            <p>Invoices Posted</p>
            <strong>${formatNumber(invoiceCount)}</strong>
          </div>
          <div class="summary-card">
            <p>Entries Posted</p>
            <strong>${formatNumber(state.purchases.length)}</strong>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Code</th>
                <th>Product Name</th>
                <th>Batch Number</th>
                <th>Vendor</th>
                <th>Date</th>
                <th>Units</th>
                <th>Cost</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </article>
    </section>
  `;
}

function renderSaleInvoiceForm() {
  const draft = getInvoiceDraft("sale");
  const salesDisabled = !state.products.length || !state.customers.length;
  syncSaleInvoiceLine(false);
  const availableStock = draft.line.product_id && draft.line.batch_number
    ? getInvoiceSaleAvailableStock(draft.line.product_id, draft.line.batch_number)
    : 0;
  const totalUnits = draft.items.reduce((total, item) => total + Number(item.units || 0), 0);
  const grossAmount = draft.items.reduce((total, item) => total + (Number(item.units || 0) * Number(item.sell_price || 0)), 0);
  const discountAmount = draft.items.reduce((total, item) => {
    const lineGross = Number(item.units || 0) * Number(item.sell_price || 0);
    return total + (lineGross * Number(item.discount_percentage || 0) / 100);
  }, 0);
  const netAmount = grossAmount - discountAmount;
  const rows = draft.items.length
    ? draft.items.map((item, index) => {
      const product = getProductById(item.product_id);
      const lineGross = Number(item.units || 0) * Number(item.sell_price || 0);
      const lineDiscount = lineGross * Number(item.discount_percentage || 0) / 100;
      return `
        <tr>
          <td>${escapeHtml(product?.code || "-")}</td>
          <td>${escapeHtml(product?.name || "-")}</td>
          <td>${escapeHtml(item.batch_number || "-")}</td>
          <td>${formatNumber(item.units)}</td>
          <td>${formatCurrency(item.sell_price)}</td>
          <td>${formatNumber(item.discount_percentage)}%</td>
          <td>${formatCurrency(lineGross - lineDiscount)}</td>
          <td class="table-actions">
            <button class="table-action danger" type="button" data-action="remove-invoice-item" data-entity="sale" data-index="${index}">Remove</button>
          </td>
        </tr>
      `;
    }).join("")
    : `<tr><td colspan="8">${renderEmptyState("No sales items added yet.")}</td></tr>`;

  return `
    ${
      state.customers.length
        ? ""
        : `<div class="helper-note">No customers exist yet. Add a customer first, then create a sales invoice.</div>`
    }

    <form class="record-form" data-entity-form="sale" data-form-mode="invoice">
      <div class="helper-note">Invoice number is generated automatically on save. Add multiple sale lines, then save the invoice once.</div>

      <div class="summary-strip">
        <div class="summary-card">
          <p>Invoice Lines</p>
          <strong>${formatNumber(draft.items.length)}</strong>
        </div>
        <div class="summary-card">
          <p>Total Units</p>
          <strong>${formatNumber(totalUnits)}</strong>
        </div>
        <div class="summary-card">
          <p>Net Amount</p>
          <strong>${formatCurrency(netAmount)}</strong>
        </div>
      </div>

      <div class="invoice-builder-grid">
        <section class="invoice-section">
          <h4>Invoice Header</h4>
          <div class="field-grid">
            <div class="field-row">
              <div class="field">
                <label for="sale_invoice_customer">Customer</label>
                <select id="sale_invoice_customer" name="customer_id" ${salesDisabled ? "disabled" : ""}>
                  <option value="">Select customer</option>
                  ${renderCustomerOptions(draft.customer_id)}
                </select>
              </div>
              <div class="field">
                <label for="sale_invoice_date">Date</label>
                <input id="sale_invoice_date" name="sale_date" type="date" value="${escapeHtml(draft.sale_date || today())}" />
              </div>
            </div>
            <div class="field">
              <label for="sale_invoice_notes">Notes</label>
              <textarea id="sale_invoice_notes" name="notes" placeholder="Optional notes for the full invoice">${escapeHtml(draft.notes || "")}</textarea>
            </div>
          </div>
        </section>

        <section class="invoice-section">
          <h4>Add Item</h4>
          <div class="field-grid">
            <div class="field-row">
              <div class="field">
                <label for="sale_invoice_product">Product</label>
                <select id="sale_invoice_product" name="draft_product_id" ${salesDisabled ? "disabled" : ""}>
                  <option value="">Select product</option>
                  ${renderProductOptions(draft.line.product_id)}
                </select>
              </div>
              <div class="field">
                <label for="sale_invoice_batch">Batch Number</label>
                <select id="sale_invoice_batch" name="draft_batch_number" ${salesDisabled ? "disabled" : ""}>
                  <option value="">Select batch</option>
                  ${draft.line.product_id ? renderInvoiceSaleBatchOptions(draft.line.product_id, draft.line.batch_number) : ""}
                </select>
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="sale_invoice_stock">Available Stock</label>
                <input id="sale_invoice_stock" type="number" value="${escapeHtml(availableStock)}" readonly />
              </div>
              <div class="field">
                <label for="sale_invoice_units">Sale Unit</label>
                <input id="sale_invoice_units" name="draft_units" type="number" min="1" step="1" value="${escapeHtml(draft.line.units || "")}" ${salesDisabled ? "disabled" : ""} />
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="sale_invoice_price">Sell Price</label>
                <input id="sale_invoice_price" name="draft_sell_price" type="number" min="0" step="0.01" value="${escapeHtml(draft.line.sell_price || "")}" ${salesDisabled ? "disabled" : ""} />
              </div>
              <div class="field">
                <label for="sale_invoice_discount">Discount %</label>
                <input id="sale_invoice_discount" name="draft_discount_percentage" type="number" min="0" max="100" step="0.01" value="${escapeHtml(draft.line.discount_percentage || "0")}" ${salesDisabled ? "disabled" : ""} />
              </div>
            </div>
          </div>
          <div class="invoice-inline-summary">
            <span>Gross: ${formatCurrency(grossAmount)}</span>
            <span>Discount: ${formatCurrency(discountAmount)}</span>
          </div>
          <div class="form-actions inline-actions">
            <button class="secondary-button" type="button" data-action="add-invoice-item" data-entity="sale" ${salesDisabled ? "disabled" : ""}>Add Item</button>
          </div>
        </section>
      </div>

      <div class="table-wrap compact-wrap invoice-draft-table-wrap">
        <table class="compact-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Product Name</th>
              <th>Batch</th>
              <th>Units</th>
              <th>Sell Price</th>
              <th>Discount %</th>
              <th>Net Amount</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>

      <div class="form-actions">
        <button class="primary-button" type="submit" ${salesDisabled || !draft.items.length ? "disabled" : ""}>Save Sales Invoice</button>
        <button class="ghost-button" type="button" data-action="reset-form" data-entity="sale">Clear Invoice</button>
        <button class="ghost-button" type="button" data-action="close-modal">Close</button>
      </div>
    </form>
  `;
}

function renderSaleForm() {
  const salesDisabled = !state.products.length || !state.customers.length;

  return `
    ${
      state.customers.length
        ? ""
        : `<div class="helper-note">No customers exist yet. Add a customer first, then come back to post sales.</div>`
    }

    <form class="record-form" data-entity-form="sale">
      <input type="hidden" name="id" />
      <div class="field-grid">
        <div class="field">
          <label for="sale_invoice_number">Invoice Number</label>
          <input id="sale_invoice_number" name="invoice_number" type="text" readonly />
        </div>
        <div class="field">
          <label for="sale_customer">Cust_ID</label>
          <select id="sale_customer" name="customer_id" ${salesDisabled ? "disabled" : ""} required>
            <option value="">Select customer</option>
            ${renderCustomerOptions()}
          </select>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="sale_product">Product Code</label>
            <select id="sale_product" name="product_id" ${salesDisabled ? "disabled" : ""} required>
              <option value="">Select product</option>
              ${renderProductOptions()}
            </select>
          </div>
          <div class="field">
            <label for="sale_batch_number">Batch Number</label>
            <select id="sale_batch_number" name="batch_number" ${salesDisabled ? "disabled" : ""} required>
              <option value="">Select batch</option>
            </select>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="sale_date">Date</label>
            <input id="sale_date" name="sale_date" type="date" value="${today()}" />
          </div>
          <div class="field">
            <label for="sale_stock">Unit in Stock</label>
            <input id="sale_stock" type="number" value="0" readonly />
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="sale_units">Sale Unit</label>
            <input id="sale_units" name="units" type="number" min="1" step="1" ${salesDisabled ? "disabled" : ""} required />
          </div>
          <div class="field">
            <label for="sale_price">Sell Price</label>
            <input id="sale_price" name="sell_price" type="number" min="0" step="0.01" ${salesDisabled ? "disabled" : ""} required />
          </div>
        </div>
        <div class="field">
          <label for="sale_discount_percentage">Discount %</label>
          <input id="sale_discount_percentage" name="discount_percentage" type="number" min="0" max="100" step="0.01" value="0" ${salesDisabled ? "disabled" : ""} />
        </div>
        <div class="field">
          <label for="sale_notes">Notes</label>
          <textarea id="sale_notes" name="notes" placeholder="Optional notes"></textarea>
        </div>
      </div>
      <div class="form-actions">
        <button class="primary-button" type="submit" ${salesDisabled ? "disabled" : ""}>Save Sale</button>
        <button class="ghost-button" type="button" data-action="reset-form" data-entity="sale">Clear</button>
        <button class="ghost-button" type="button" data-action="close-modal">Close</button>
      </div>
    </form>
  `;
}

function renderSalesView() {
  const invoiceCount = new Set(
    state.sales
      .map((item) => String(item.invoice_number || "").trim())
      .filter(Boolean)
  ).size;
  const rows = state.sales.length
    ? state.sales
        .map((item) => `
          <tr class="editable-row" data-row-entity="sale" data-id="${item.id}">
            <td>${escapeHtml(item.invoice_number || "-")}</td>
            <td>${escapeHtml(item.customer_code)}</td>
            <td>${escapeHtml(item.customer_name)}</td>
            <td>${escapeHtml(item.product_code)}</td>
            <td>${escapeHtml(item.product_name)}</td>
            <td>${escapeHtml(item.batch_number || "-")}</td>
            <td>${formatDate(item.sale_date)}</td>
            <td>${formatNumber(item.stock_before_sale)}</td>
            <td>${formatNumber(item.sale_units)}</td>
            <td>${formatCurrency(item.sell_price)}</td>
            <td>${formatNumber(item.discount_percentage)}%</td>
            <td>${formatCurrency(item.discount_amount)}</td>
            <td>${formatCurrency(item.amount)}</td>
            <td class="table-actions">
              <button class="table-action receipt" type="button" data-action="view-receipt" data-entity="sale" data-id="${item.id}" data-invoice="${escapeHtml(item.invoice_number || "")}">Receipt</button>
              <button class="table-action" type="button" data-action="edit-record" data-entity="sale" data-id="${item.id}">Edit</button>
              <button class="table-action danger" type="button" data-action="delete-record" data-entity="sale" data-id="${item.id}">Delete</button>
            </td>
          </tr>
        `)
        .join("")
    : `<tr><td colspan="14">${renderEmptyState("No sales entries posted yet.")}</td></tr>`;

  return `
    <section class="view-stack">
      <article class="panel">
        ${renderEntityToolbar("sale", "Sales Ledger", "Open sales invoice in popup. Add multiple items with selected batches and item-wise discount percentage.", "New Sales Invoice")}
        <div class="summary-strip">
          <div class="summary-card">
            <p>Total Sales</p>
            <strong>${formatCurrency(state.dashboard.saleAmount)}</strong>
          </div>
          <div class="summary-card">
            <p>Invoices Posted</p>
            <strong>${formatNumber(invoiceCount)}</strong>
          </div>
          <div class="summary-card">
            <p>Entries Posted</p>
            <strong>${formatNumber(state.sales.length)}</strong>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Cust_ID</th>
                <th>Customer Name</th>
                <th>Product Code</th>
                <th>Product Name</th>
                <th>Batch Number</th>
                <th>Date</th>
                <th>Unit in Stock</th>
                <th>Sale Unit</th>
                <th>Sell Price</th>
                <th>Discount %</th>
                <th>Discount</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </article>
    </section>
  `;
}

function renderInventoryView() {
  const rows = state.inventory.length
    ? state.inventory
        .map((item) => `
          <tr>
            <td>${escapeHtml(item.code)}</td>
            <td>${escapeHtml(item.name)}</td>
            <td>${escapeHtml(item.batch_number || "-")}</td>
            <td>${escapeHtml(item.vendor_name || "-")}</td>
            <td>${formatCurrency(item.purchase_price)}</td>
            <td>${formatNumber(item.purchase_units)}</td>
            <td>${formatNumber(item.sale_units)}</td>
            <td>${formatNumber(item.balance_stock)}</td>
            <td>${formatCurrency(item.amount)}</td>
            <td>
              <span class="status-badge ${item.low_stock ? "status-low" : "status-good"}">
                ${item.low_stock ? `Alert: ${escapeHtml(item.notification || "Vendor missing")}` : "OK"}
              </span>
            </td>
          </tr>
        `)
        .join("")
    : `<tr><td colspan="10">${renderEmptyState("No inventory records available.")}</td></tr>`;

  return `
    <section class="panel">
      <div class="summary-strip">
        <div class="summary-card">
          <p>Stock Amount</p>
          <strong>${formatCurrency(state.dashboard.stockAmount)}</strong>
        </div>
        <div class="summary-card">
          <p>Low Stock Items</p>
          <strong>${formatNumber(state.dashboard.lowStockCount)}</strong>
        </div>
        <div class="summary-card">
          <p>Tracked Batches</p>
          <strong>${formatNumber(state.inventory.filter((item) => item.batch_number).length)}</strong>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
              <tr>
                <th>Code</th>
                <th>Product Name</th>
                <th>Batch Number</th>
                <th>Vendor</th>
                <th>Purchase Price</th>
                <th>Purchase Unit</th>
                <th>Sale Unit</th>
                <th>Balance Stock</th>
                <th>Amount</th>
              <th>Notifications</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
  `;
}

function renderReportsView() {
  const reportType = state.reportType === "client" ? "client" : "product";
  const selectedProductId = state.reportProductId || state.products[0]?.id || "";
  const selectedCustomerId = state.reportCustomerId || state.customers[0]?.id || "";

  if (selectedProductId && String(state.reportProductId || "") !== String(selectedProductId)) {
    state.reportProductId = String(selectedProductId);
  }

  if (selectedCustomerId && String(state.reportCustomerId || "") !== String(selectedCustomerId)) {
    state.reportCustomerId = String(selectedCustomerId);
  }

  const filtersMarkup = `
    <div class="report-filter-grid">
      <div class="field">
        <label for="report_type_select">Report Type</label>
        <select id="report_type_select" data-report-control="type">
          <option value="product" ${reportType === "product" ? "selected" : ""}>Product Report</option>
          <option value="client" ${reportType === "client" ? "selected" : ""}>Client Report</option>
        </select>
      </div>
      <div class="field">
        <label for="report_entity_select">${reportType === "product" ? "Product" : "Client"}</label>
        <select
          id="report_entity_select"
          data-report-control="${reportType === "product" ? "product" : "customer"}"
          ${reportType === "product" ? (!state.products.length ? "disabled" : "") : (!state.customers.length ? "disabled" : "")}
        >
          ${
            reportType === "product"
              ? renderProductOptions(selectedProductId)
              : renderCustomerOptions(selectedCustomerId)
          }
        </select>
      </div>
      <div class="field">
        <label for="report_date_from">Date From</label>
        <input id="report_date_from" type="date" value="${escapeHtml(state.reportDateFrom || "")}" data-report-control="date-from" />
      </div>
      <div class="field">
        <label for="report_date_to">Date To</label>
        <input id="report_date_to" type="date" value="${escapeHtml(state.reportDateTo || "")}" data-report-control="date-to" />
      </div>
      <div class="form-actions report-filter-actions">
        <button class="ghost-button" type="button" data-action="clear-report-filters">Clear Dates</button>
      </div>
    </div>
  `;

  if (reportType === "product") {
    if (!state.products.length) {
      return `
        <section class="panel">
          ${filtersMarkup}
          <div class="helper-note">No products exist yet. Add products first, then open date-wise product reports.</div>
        </section>
      `;
    }

    const report = computeProductReport(selectedProductId, {
      dateFrom: state.reportDateFrom,
      dateTo: state.reportDateTo
    });

    if (!report) {
      return `
        <section class="panel">
          ${filtersMarkup}
          <div class="helper-note">Select a valid product to open its date-wise report.</div>
        </section>
      `;
    }

    const customerRows = report.customers.length
      ? report.customers.map((item) => `
        <tr>
          <td>${escapeHtml(item.customer_code || "-")}</td>
          <td>${escapeHtml(item.customer_name || "-")}</td>
          <td>${formatNumber(item.invoice_count)}</td>
          <td>${formatNumber(item.total_units)}</td>
          <td>${formatCurrency(item.discount_amount)}</td>
          <td>${formatCurrency(item.net_amount)}</td>
          <td>${formatDate(item.last_sale_date)}</td>
        </tr>
      `).join("")
      : `<tr><td colspan="7">${renderEmptyState("No customer-wise sales found for this product in the selected date range.")}</td></tr>`;

    const purchaseRows = report.purchaseHistory.length
      ? report.purchaseHistory.map((item) => `
        <tr>
          <td>${escapeHtml(item.invoice_number || "-")}</td>
          <td>${formatDate(item.purchase_date)}</td>
          <td>${escapeHtml(item.batch_number || "-")}</td>
          <td>${escapeHtml(item.vendor_name || "-")}</td>
          <td>${formatNumber(item.units)}</td>
          <td>${formatCurrency(item.cost)}</td>
          <td>${formatCurrency(item.amount)}</td>
        </tr>
      `).join("")
      : `<tr><td colspan="7">${renderEmptyState("No purchase history found for this product in the selected date range.")}</td></tr>`;

    const batchRows = report.batchStock.length
      ? report.batchStock.map((item) => `
        <tr>
          <td>${escapeHtml(item.batch_number || "-")}</td>
          <td>${escapeHtml(item.vendor_name || "-")}</td>
          <td>${formatNumber(item.purchase_units)}</td>
          <td>${formatNumber(item.sale_units)}</td>
          <td>${formatNumber(item.range_balance)}</td>
          <td>${formatNumber(item.current_balance)}</td>
        </tr>
      `).join("")
      : `<tr><td colspan="6">${renderEmptyState("No batch movement found for this product in the selected date range.")}</td></tr>`;

    return `
      <section class="view-stack">
        <article class="panel">
          <div class="panel-header panel-header-spread">
            <div class="report-title-block">
              <h3 class="panel-title">Product Report</h3>
              <p class="panel-subtitle">Filter one product by date to review customer-wise sales, purchase history, and batch movement.</p>
            </div>
          </div>
          ${filtersMarkup}

          <div class="report-product-hero">
            <div>
              <p class="page-eyebrow">Selected Product</p>
              <h3>${escapeHtml(report.product.code)} | ${escapeHtml(report.product.name)}</h3>
              <p class="report-meta">
                Date Range: ${escapeHtml(report.dateLabel)}
                | Default Vendor: ${escapeHtml(report.product.vendor_name || "Not assigned")}
                | Reorder Level: ${formatNumber(report.product.min_stock_level)}
              </p>
            </div>
            <div class="report-meta-stack">
              <span class="status-badge status-good">${formatNumber(report.totals.customer_count)} customers</span>
              <span class="status-badge ${report.totals.current_stock < Number(report.product.min_stock_level || 0) ? "status-low" : "status-good"}">
                ${formatNumber(report.totals.current_stock)} current stock
              </span>
            </div>
          </div>
        </article>

        <section class="metrics-grid">
          ${renderMetricCard("Purchase Units", formatNumber(report.totals.purchase_units), "metric-accent-yellow")}
          ${renderMetricCard("Purchase Amount", formatCurrency(report.totals.purchase_amount), "metric-accent-orange")}
          ${renderMetricCard("Sale Units", formatNumber(report.totals.sale_units), "metric-accent-navy")}
          ${renderMetricCard("Net Sales", formatCurrency(report.totals.net_sale_amount), "metric-accent-green")}
          ${renderMetricCard("Discount Given", formatCurrency(report.totals.discount_amount), "metric-accent-red")}
          ${renderMetricCard("Stock Value", formatCurrency(report.totals.stock_value), "metric-accent-purple")}
        </section>

        <section class="split-grid report-split-grid">
          <article class="panel">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Client-Wise Sales</h3>
                <p class="panel-subtitle">Customers who purchased this product in the selected date range.</p>
              </div>
              <span class="status-badge status-good">${formatNumber(report.totals.sale_invoice_count)} sales invoices</span>
            </div>
            <div class="table-wrap compact-wrap">
              <table class="compact-table">
                <thead>
                  <tr>
                    <th>Cust_ID</th>
                    <th>Customer</th>
                    <th>Invoices</th>
                    <th>Units</th>
                    <th>Discount</th>
                    <th>Net Sales</th>
                    <th>Last Sale</th>
                  </tr>
                </thead>
                <tbody>${customerRows}</tbody>
              </table>
            </div>
          </article>

          <article class="panel">
            <div class="panel-header">
              <div>
                <h3 class="panel-title">Batch Movement</h3>
                <p class="panel-subtitle">Purchase and sale movement by batch for the selected date range.</p>
              </div>
              <span class="status-badge status-good">${formatNumber(report.totals.batch_count)} active batches</span>
            </div>
            <div class="table-wrap compact-wrap">
              <table class="compact-table">
                <thead>
                  <tr>
                    <th>Batch</th>
                    <th>Vendor</th>
                    <th>Purchased</th>
                    <th>Sold</th>
                    <th>Range Net</th>
                    <th>Current Stock</th>
                  </tr>
                </thead>
                <tbody>${batchRows}</tbody>
              </table>
            </div>
          </article>
        </section>

        <article class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Purchase History</h3>
              <p class="panel-subtitle">Line-by-line purchase entries for this product in the selected date range.</p>
            </div>
            <span class="status-badge status-good">${formatNumber(report.totals.purchase_invoice_count)} purchase invoices</span>
          </div>
          <div class="table-wrap compact-wrap">
            <table class="compact-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Date</th>
                  <th>Batch</th>
                  <th>Vendor</th>
                  <th>Units</th>
                  <th>Cost</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>${purchaseRows}</tbody>
            </table>
          </div>
        </article>
      </section>
    `;
  }

  if (!state.customers.length) {
    return `
      <section class="panel">
        ${filtersMarkup}
        <div class="helper-note">No customers exist yet. Add customers first, then open date-wise client reports.</div>
      </section>
    `;
  }

  const report = computeClientReport(selectedCustomerId, {
    dateFrom: state.reportDateFrom,
    dateTo: state.reportDateTo
  });

  if (!report) {
    return `
      <section class="panel">
        ${filtersMarkup}
        <div class="helper-note">Select a valid client to open its date-wise report.</div>
      </section>
    `;
  }

  const productRows = report.products.length
    ? report.products.map((item) => `
      <tr>
        <td>${escapeHtml(item.product_code || "-")}</td>
        <td>${escapeHtml(item.product_name || "-")}</td>
        <td>${formatNumber(item.invoice_count)}</td>
        <td>${formatNumber(item.batch_count)}</td>
        <td>${formatNumber(item.total_units)}</td>
        <td>${formatCurrency(item.discount_amount)}</td>
        <td>${formatCurrency(item.net_amount)}</td>
        <td>${formatDate(item.last_sale_date)}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="8">${renderEmptyState("No product sales found for this client in the selected date range.")}</td></tr>`;

  const saleRows = report.invoiceHistory.length
    ? report.invoiceHistory.map((item) => `
      <tr>
        <td>${escapeHtml(item.invoice_number || "-")}</td>
        <td>${formatDate(item.sale_date)}</td>
        <td>${escapeHtml(item.product_code || "-")}</td>
        <td>${escapeHtml(item.product_name || "-")}</td>
        <td>${escapeHtml(item.batch_number || "-")}</td>
        <td>${formatNumber(item.sale_units ?? item.units ?? 0)}</td>
        <td>${formatCurrency(item.sell_price)}</td>
        <td>${formatNumber(item.discount_percentage)}%</td>
        <td>${formatCurrency(item.amount)}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="9">${renderEmptyState("No sales history found for this client in the selected date range.")}</td></tr>`;

  return `
    <section class="view-stack">
      <article class="panel">
        <div class="panel-header panel-header-spread">
          <div class="report-title-block">
            <h3 class="panel-title">Client Report</h3>
            <p class="panel-subtitle">Filter one client by date to review product-wise sales and invoice history.</p>
          </div>
        </div>
        ${filtersMarkup}

        <div class="report-product-hero">
          <div>
            <p class="page-eyebrow">Selected Client</p>
            <h3>${escapeHtml(report.customer.customer_code)} | ${escapeHtml(report.customer.name)}</h3>
            <p class="report-meta">
              Date Range: ${escapeHtml(report.dateLabel)}
              | Phone: ${escapeHtml(report.customer.phone || "-")}
              | Address: ${escapeHtml(report.customer.address || "-")}
            </p>
          </div>
          <div class="report-meta-stack">
            <span class="status-badge status-good">${formatNumber(report.totals.product_count)} products</span>
            <span class="status-badge status-good">${formatNumber(report.totals.invoice_count)} sales invoices</span>
          </div>
        </div>
      </article>

      <section class="metrics-grid">
        ${renderMetricCard("Products Bought", formatNumber(report.totals.product_count), "metric-accent-navy")}
        ${renderMetricCard("Sale Invoices", formatNumber(report.totals.invoice_count), "metric-accent-green")}
        ${renderMetricCard("Units Bought", formatNumber(report.totals.total_units), "metric-accent-yellow")}
        ${renderMetricCard("Gross Sales", formatCurrency(report.totals.gross_amount), "metric-accent-orange")}
        ${renderMetricCard("Discount Given", formatCurrency(report.totals.discount_amount), "metric-accent-red")}
        ${renderMetricCard("Net Sales", formatCurrency(report.totals.net_amount), "metric-accent-purple")}
      </section>

      <article class="panel">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">Product-Wise Client Sales</h3>
            <p class="panel-subtitle">Products purchased by this client in the selected date range.</p>
          </div>
          <span class="status-badge status-good">${formatNumber(report.totals.product_count)} products</span>
        </div>
        <div class="table-wrap compact-wrap">
          <table class="compact-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Product</th>
                <th>Invoices</th>
                <th>Batches</th>
                <th>Units</th>
                <th>Discount</th>
                <th>Net Sales</th>
                <th>Last Sale</th>
              </tr>
            </thead>
            <tbody>${productRows}</tbody>
          </table>
        </div>
      </article>

      <article class="panel">
        <div class="panel-header">
          <div>
            <h3 class="panel-title">Client Sales History</h3>
            <p class="panel-subtitle">Invoice line history for this client in the selected date range.</p>
          </div>
          <span class="status-badge status-good">${formatNumber(report.totals.invoice_count)} invoices</span>
        </div>
        <div class="table-wrap compact-wrap">
          <table class="compact-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Date</th>
                <th>Code</th>
                <th>Product</th>
                <th>Batch</th>
                <th>Units</th>
                <th>Sell Price</th>
                <th>Discount %</th>
                <th>Net Amount</th>
              </tr>
            </thead>
            <tbody>${saleRows}</tbody>
          </table>
        </div>
      </article>
    </section>
  `;
}

function render() {
  const meta = viewMeta[state.activeView];
  titleNode.textContent = meta.title;
  subtitleNode.textContent = meta.subtitle;
  contentNode.className = `content-area${state.activeView === "dashboard" ? " dashboard-view" : ""}`;
  reportPdfButton?.classList.toggle("hidden", state.activeView !== "reports");

  navButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.view === state.activeView);
  });
  revealActiveNavGroup();

  switch (state.activeView) {
    case "dashboard":
      contentNode.innerHTML = renderDashboard();
      break;
    case "customers":
      contentNode.innerHTML = renderCustomerView();
      break;
    case "products":
      contentNode.innerHTML = renderProductView();
      break;
    case "vendors":
      contentNode.innerHTML = renderVendorView();
      break;
    case "new-entry":
      contentNode.innerHTML = renderNewEntryView();
      break;
    case "purchase":
      contentNode.innerHTML = renderPurchaseView();
      break;
    case "sales":
      contentNode.innerHTML = renderSalesView();
      break;
    case "inventory":
      contentNode.innerHTML = renderInventoryView();
      break;
    case "reports":
      contentNode.innerHTML = renderReportsView();
      break;
    case "calc-dashboard":
    case "calc-functions-limits":
    case "calc-differentiation":
    case "calc-tangents":
    case "calc-optimization":
    case "calc-theorems":
    case "calc-integration":
    case "calc-riemann":
    case "calc-learning":
      contentNode.innerHTML = window.CalculusViews
        ? window.CalculusViews.renderCalculusView(state.activeView, state, state.calc)
        : renderEmptyState("Calculus module failed to load.");
      break;
    default:
      contentNode.innerHTML = renderDashboard();
  }
}

function renderModalForm(entity, recordId = "") {
  if (entity === "customer") {
    return renderCustomerForm();
  }

  if (entity === "vendor") {
    return renderVendorForm();
  }

  if (entity === "product") {
    return renderProductForm();
  }

  if (entity === "purchase") {
    return recordId ? renderPurchaseForm() : renderPurchaseInvoiceForm();
  }

  if (entity === "sale") {
    return recordId ? renderSaleForm() : renderSaleInvoiceForm();
  }

  return "";
}

function getEntityForm(entity) {
  return document.querySelector(`form[data-entity-form="${entity}"]`);
}

function closeModal() {
  activeReceiptPayload = null;
  modalNode.classList.add("hidden");
  modalNode.setAttribute("aria-hidden", "true");
  modalBodyNode.innerHTML = "";
  document.body.classList.remove("modal-open");
}

function openEntityModal(entity, recordId = "") {
  const meta = modalMeta[entity];
  if (!meta) {
    return;
  }

  const isInvoiceCreate = !recordId && (entity === "purchase" || entity === "sale");
  if (isInvoiceCreate) {
    resetInvoiceDraft(entity);
  }

  modalTitleNode.textContent = recordId ? `Update ${meta.title}` : meta.title;
  modalSubtitleNode.textContent = meta.subtitle;
  modalBodyNode.innerHTML = renderModalForm(entity, recordId);
  modalNode.classList.remove("hidden");
  modalNode.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");

  if (recordId) {
    fillEntityForm(entity, recordId);
  } else if (!isInvoiceCreate) {
    resetForm(entity);
    const form = getEntityForm(entity);
    if (entity === "purchase" && form) {
      syncPurchaseForm(form);
    }
    if (entity === "sale" && form) {
      syncSaleForm(form);
    }
  } else {
    if (entity === "sale") {
      syncSaleInvoiceLine(false);
      rerenderInvoiceModal(entity, "customer_id");
      return;
    }
  }

  const firstField = modalBodyNode.querySelector("input:not([type=\"hidden\"]):not([readonly]), select:not([disabled]), textarea");
  firstField?.focus();
}

function showToast(message, type = "success") {
  toastNode.textContent = message;
  toastNode.className = `toast ${type === "error" ? "error" : ""}`.trim();
  toastNode.classList.remove("hidden");

  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    toastNode.classList.add("hidden");
  }, 2600);
}

function setFormSubmitState(form, entity, mode = "create") {
  const submitButton = form?.querySelector('button[type="submit"]');
  const labels = submitButtonLabels[entity];
  if (!submitButton || !labels) {
    return;
  }

  submitButton.textContent = labels[mode] || labels.create;
}

function resetForm(entity) {
  const form = getEntityForm(entity);
  if (!form) {
    return;
  }

  if (form.dataset.formMode === "invoice") {
    resetInvoiceDraft(entity);
    rerenderInvoiceModal(entity, entity === "sale" ? "customer_id" : "draft_product_id");
    return;
  }

  form.reset();

  const idField = form.querySelector('input[name="id"]');
  if (idField) {
    idField.value = "";
  }

  if (entity === "purchase") {
    const dateField = form.querySelector('input[name="purchase_date"]');
    if (dateField) {
      dateField.value = today();
    }
    syncPurchaseForm(form);
  }

  if (entity === "sale") {
    const dateField = form.querySelector('input[name="sale_date"]');
    const stockField = form.querySelector("#sale_stock");
    const discountField = form.querySelector('input[name="discount_percentage"]');
    if (dateField) {
      dateField.value = today();
    }
    if (stockField) {
      stockField.value = 0;
    }
    if (discountField) {
      discountField.value = 0;
    }
    syncSaleForm(form);
  }

  setFormSubmitState(form, entity, "create");
}

function fillEntityForm(entity, recordId) {
  const form = getEntityForm(entity);
  if (!form || form.dataset.formMode === "invoice") {
    return;
  }

  let source;
  if (entity === "customer") {
    source = getCustomerById(recordId);
  } else if (entity === "vendor") {
    source = getVendorById(recordId);
  } else if (entity === "product") {
    source = getProductById(recordId);
  } else if (entity === "purchase") {
    source = getPurchaseById(recordId);
  } else if (entity === "sale") {
    source = getSaleById(recordId);
  }

  if (!source) {
    return;
  }

  for (const [key, value] of Object.entries(source)) {
    const field = form.elements.namedItem(key);
    if (!field) {
      continue;
    }
    field.value = value ?? "";
  }

  if (entity === "purchase") {
    syncPurchaseForm(form, { preserveCost: true, preserveVendor: true });
  }

  if (entity === "sale") {
    syncSaleForm(form, { preservePrice: true, preserveBatch: true, preserveDiscount: true });
  }

  setFormSubmitState(form, entity, "edit");
}

function syncPurchaseForm(form, options = {}) {
  const productId = form.elements.namedItem("product_id")?.value;
  const product = getProductById(productId);
  const costField = form.elements.namedItem("cost");
  const vendorField = form.elements.namedItem("vendor_id");

  if (costField && !options.preserveCost) {
    if (!product) {
      costField.value = 0;
    } else {
      costField.value = product.purchase_price ?? 0;
    }
  }

  if (vendorField && !options.preserveVendor) {
    if (!product) {
      vendorField.value = "";
    } else {
      vendorField.value = product.vendor_id ?? "";
    }
  }
}

function syncSaleForm(form, options = {}) {
  const productId = form.elements.namedItem("product_id")?.value;
  const saleId = form.elements.namedItem("id")?.value;
  const product = getProductById(productId);
  const existingSale = saleId ? getSaleById(saleId) : null;
  const batchField = form.elements.namedItem("batch_number");
  const priceField = form.elements.namedItem("sell_price");
  const discountField = form.elements.namedItem("discount_percentage");
  const stockField = form.querySelector("#sale_stock");

  if (batchField) {
    const requestedBatch = options.preserveBatch
      ? String(batchField.value || existingSale?.batch_number || "").trim()
      : String(existingSale?.batch_number ?? "").trim();
    const batchOptions = productId ? renderSaleBatchOptions(productId, requestedBatch) : "";
    batchField.innerHTML = `<option value="">Select batch</option>${batchOptions}`;
    batchField.disabled = !productId || batchOptions === "";

    const matchingOption = Array.from(batchField.options).some((option) => option.value === requestedBatch);
    if (requestedBatch && matchingOption) {
      batchField.value = requestedBatch;
    } else if (batchField.options.length > 1) {
      batchField.value = batchField.options[1].value;
    }
  }

  if (priceField && !options.preservePrice) {
    priceField.value = product ? product.selling_price ?? 0 : 0;
  }

  if (discountField && !options.preserveDiscount) {
    discountField.value = existingSale ? existingSale.discount_percentage ?? 0 : 0;
  }

  const batchNumber = batchField?.value;
  const inventory = batchNumber ? getInventoryByBatch(productId, batchNumber) : null;
  let availableStock = inventory ? Number(inventory.balance_stock || 0) : 0;

  if (
    existingSale
    && String(existingSale.product_id) === String(productId)
    && String(existingSale.batch_number) === String(batchNumber)
  ) {
    availableStock += Number(existingSale.units ?? existingSale.sale_units ?? 0);
  }

  if (stockField) {
    stockField.value = batchNumber ? availableStock : 0;
  }
}

async function refreshData(showSuccess = false) {
  try {
    refreshButton.disabled = true;
    const payload = await window.inventoryApi.bootstrap();
    closeModal();
    applyData(payload);
    render();
    if (showSuccess) {
      showToast("Data refreshed.");
    }
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    refreshButton.disabled = false;
  }
}

async function runToolbarAction(button, task) {
  if (!button) {
    return;
  }

  button.disabled = true;

  try {
    await task();
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    button.disabled = false;
  }
}

async function handleBackup() {
  const response = await window.inventoryApi.backupData();
  if (response?.canceled) {
    return;
  }

  showToast(`Backup saved: ${getFileName(response.filePath)}`);
}

async function handleExport() {
  const response = await window.inventoryApi.exportData();
  if (response?.canceled) {
    return;
  }

  showToast(`Export saved: ${getFileName(response.filePath)}`);
}

async function handleReportPdfExport() {
  const payload = getCurrentReportExportPayload();
  if (!payload) {
    throw new Error("Open a valid report first, then export it to PDF.");
  }

  const response = await window.inventoryApi.exportReportPdf(payload);
  if (response?.canceled) {
    return;
  }

  showToast(`PDF saved: ${getFileName(response.filePath)}`);
}

async function handleImport() {
  if (!window.confirm("Import current data and replace everything in the app?")) {
    return;
  }

  const response = await window.inventoryApi.importData();
  if (response?.canceled) {
    return;
  }

  if (response?.data) {
    closeModal();
    applyData(response.data);
    render();
  }

  showToast(`Data imported: ${getFileName(response.filePath)}`);
}

async function handleDelete(entity, recordId) {
  const config = entityConfig[entity];
  if (!config?.delete) {
    return;
  }

  if (!window.confirm(`Delete this ${config.label}?`)) {
    return;
  }

  try {
    const payload = await config.delete(recordId);
    applyData(payload);
    render();
    showToast(`${config.label} deleted.`);
  } catch (error) {
    showToast(error.message, "error");
  }
}

function addPurchaseInvoiceItem() {
  const draft = syncInvoiceDraftFromForm("purchase");
  const productId = String(draft.line.product_id || "").trim();
  const batchNumber = String(draft.line.batch_number || "").trim();
  const units = Number(draft.line.units || 0);
  const cost = Number(draft.line.cost || 0);

  if (!productId) {
    throw new Error("Select a product before adding a purchase item.");
  }

  if (!batchNumber) {
    throw new Error("Batch number is required for each purchase item.");
  }

  if (!Number.isFinite(units) || units <= 0) {
    throw new Error("Purchase units must be greater than zero.");
  }

  if (!Number.isFinite(cost) || cost < 0) {
    throw new Error("Purchase cost must be zero or greater.");
  }

  draft.items.push({
    product_id: productId,
    batch_number: batchNumber,
    units: String(Math.trunc(units)),
    cost: String(cost)
  });

  draft.line = {
    product_id: "",
    batch_number: "",
    units: "",
    cost: ""
  };
}

function addSaleInvoiceItem() {
  const draft = syncInvoiceDraftFromForm("sale");
  const customerId = String(draft.customer_id || "").trim();
  const productId = String(draft.line.product_id || "").trim();
  const batchNumber = String(draft.line.batch_number || "").trim();
  const units = Number(draft.line.units || 0);
  const sellPrice = Number(draft.line.sell_price || 0);
  const discountPercentage = Number(draft.line.discount_percentage || 0);
  const availableStock = getInvoiceSaleAvailableStock(productId, batchNumber);

  if (!customerId) {
    throw new Error("Select a customer before adding sale items.");
  }

  if (!productId) {
    throw new Error("Select a product before adding a sale item.");
  }

  if (!batchNumber) {
    throw new Error("Select a batch before adding a sale item.");
  }

  if (!Number.isFinite(units) || units <= 0) {
    throw new Error("Sale units must be greater than zero.");
  }

  if (!Number.isFinite(sellPrice) || sellPrice < 0) {
    throw new Error("Sell price must be zero or greater.");
  }

  if (!Number.isFinite(discountPercentage) || discountPercentage < 0 || discountPercentage > 100) {
    throw new Error("Discount percentage must stay between 0 and 100.");
  }

  if (units > availableStock) {
    throw new Error(`Only ${formatNumber(availableStock)} units are available in the selected batch.`);
  }

  draft.items.push({
    product_id: productId,
    batch_number: batchNumber,
    units: String(Math.trunc(units)),
    sell_price: String(sellPrice),
    discount_percentage: String(discountPercentage)
  });

  draft.line = {
    product_id: "",
    batch_number: "",
    units: "",
    sell_price: "",
    discount_percentage: "0"
  };
}

function removeInvoiceItem(entity, index) {
  const draft = getInvoiceDraft(entity);
  if (!draft || index < 0 || index >= draft.items.length) {
    return;
  }

  draft.items.splice(index, 1);
}

async function handleInvoiceSubmit(entity) {
  const draft = syncInvoiceDraftFromForm(entity);
  const config = entityConfig[entity];
  if (!config?.invoiceSave) {
    return;
  }

  if (!draft.items.length) {
    throw new Error(`Add at least one ${config.label} before saving.`);
  }

  const payload = entity === "purchase"
    ? {
      vendor_id: draft.vendor_id,
      purchase_date: draft.purchase_date || today(),
      notes: draft.notes,
      items: draft.items.map((item) => ({ ...item }))
    }
    : {
      customer_id: draft.customer_id,
      sale_date: draft.sale_date || today(),
      notes: draft.notes,
      items: draft.items.map((item) => ({ ...item }))
    };

  const response = await config.invoiceSave(payload);
  const invoiceNumber = String(response?.actionResult || "").trim();
  closeModal();
  resetInvoiceDraft(entity);
  applyData(response);
  render();
  showToast(`${config.invoiceLabel} saved.`);

  if (invoiceNumber) {
    openReceiptModal(entity, invoiceNumber);
  }
}

async function handleFormSubmit(event) {
  const form = event.target.closest("form[data-entity-form]");
  if (!form) {
    return;
  }

  event.preventDefault();
  const entity = form.dataset.entityForm;
  if (form.dataset.formMode === "invoice") {
    try {
      await handleInvoiceSubmit(entity);
    } catch (error) {
      showToast(error.message, "error");
    }
    return;
  }

  const config = entityConfig[entity];
  if (!config?.save) {
    return;
  }

  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());
  const isEditing = Boolean(payload.id);

  try {
    const response = await config.save(payload);
    closeModal();
    applyData(response);
    render();
    showToast(`${config.label} ${isEditing ? "updated" : "saved"}.`);
  } catch (error) {
    showToast(error.message, "error");
  }
}

async function handleActionClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button) {
    return;
  }

  const action = button.dataset.action;
  const entity = button.dataset.entity;
  const recordId = button.dataset.id;
  const view = button.dataset.view;

  if (action === "navigate" && view) {
    setView(view);
    return;
  }

  if (action === "calc-sync-product") {
    const prod = state.products.find((p) => String(p.id) === String(state.calc?.productId)) || state.products[0];
    if (prod && state.calc) {
      if (Number(prod.purchase_price) > 0) state.calc.a = Number(prod.purchase_price);
      if (Number(prod.selling_price) > 0) state.calc.p0 = Number(prod.selling_price);
      state.calc.reorderThreshold = Number(prod.min_stock_level || 50);
      showToast(`Synced prices & reorder level from ${prod.name}.`, "success");
      render();
    }
    return;
  }

  if (action === "calc-eoq-from-sales") {
    if (window.InventoryAnalytics && state.calc) {
      const series = window.InventoryAnalytics.buildProductSalesSeries(state.sales, state.calc.productId, state.calc.dateFrom, state.calc.dateTo);
      const est = window.InventoryAnalytics.estimateLinearDemandFromSeries(series);
      if (est.hasData) {
        state.calc.eoqD = Math.max(10, Math.round(est.avgDailyDemand * 365));
        showToast(`Annualized EOQ demand set to ${state.calc.eoqD} units/year.`, "success");
        render();
      } else {
        showToast("No historical sales for this product; keeping manual D.", "error");
      }
    }
    return;
  }

  if (action === "calc-auto-rolle") {
    if (window.CalculusEngine && state.calc) {
      const m = window.CalculusEngine.buildInventoryModels(state.calc);
      const fnKey = state.calc.thmFnType || "profit";
      // For quadratic f(x) = c0 + c1*x + c2*x^2, vertex is x* = -c1/(2*c2); pick symmetric [x* - 30, x* + 30]
      let vertex = 50;
      if (fnKey === "profit") {
        vertex = (m.params.p0 - m.params.a) / Math.max(1e-6, 2 * (m.params.k + m.params.b));
      } else if (fnKey === "revenue") {
        vertex = m.params.p0 / Math.max(1e-6, 2 * m.params.k);
      } else if (fnKey === "cost") {
        vertex = -m.params.a / Math.max(1e-6, 2 * m.params.b);
      }
      const span = 30;
      state.calc.thmA = Number((vertex - span).toFixed(2));
      state.calc.thmB = Number((vertex + span).toFixed(2));
      showToast(`Symmetric Rolle interval [${state.calc.thmA}, ${state.calc.thmB}] set so f(a) = f(b).`, "success");
      render();
    }
    return;
  }

  if (action === "close-modal") {
    closeModal();
    return;
  }

  if (action === "open-form" && entity) {
    openEntityModal(entity);
    return;
  }

  if (action === "view-receipt" && entity) {
    try {
      openReceiptModal(entity, button.dataset.invoice || "", recordId || "");
    } catch (error) {
      showToast(error.message, "error");
    }
    return;
  }

  if (action === "print-receipt" && activeReceiptPayload) {
    try {
      const result = await window.inventoryApi.printReceipt(activeReceiptPayload);
      if (!result?.success && !result?.canceled) {
        throw new Error(result?.error || "Receipt printing was not completed.");
      }
      if (result?.success) {
        showToast("Receipt sent to printer.");
      }
    } catch (error) {
      showToast(error.message, "error");
    }
    return;
  }

  if (action === "save-receipt-pdf" && activeReceiptPayload) {
    try {
      const result = await window.inventoryApi.exportReceiptPdf(activeReceiptPayload);
      if (!result?.canceled) {
        showToast("Receipt PDF saved.");
      }
    } catch (error) {
      showToast(error.message, "error");
    }
    return;
  }

  if (action === "clear-report-filters") {
    state.reportDateFrom = "";
    state.reportDateTo = "";
    render();
    return;
  }

  if (action === "add-invoice-item" && entity) {
    try {
      if (entity === "purchase") {
        addPurchaseInvoiceItem();
      }

      if (entity === "sale") {
        addSaleInvoiceItem();
      }

      rerenderInvoiceModal(entity, "draft_product_id");
    } catch (error) {
      showToast(error.message, "error");
    }
    return;
  }

  if (action === "remove-invoice-item" && entity) {
    syncInvoiceDraftFromForm(entity);
    removeInvoiceItem(entity, Number(button.dataset.index || -1));
    rerenderInvoiceModal(entity, "draft_product_id");
    return;
  }

  if (action === "reset-form" && entity) {
    resetForm(entity);
    return;
  }

  if (action === "edit-record" && entity && recordId) {
    openEntityModal(entity, recordId);
    return;
  }

  if (action === "delete-record" && entity && recordId) {
    await handleDelete(entity, recordId);
  }
}

function handleFieldChange(event) {
  const calcField = event.target.dataset.calcField;
  if (calcField && state.calc) {
    if (event.target.type === "checkbox") {
      state.calc[calcField] = Boolean(event.target.checked);
    } else if (event.target.type === "number") {
      const parsed = Number(event.target.value);
      if (Number.isFinite(parsed)) {
        state.calc[calcField] = parsed;
      }
    } else {
      state.calc[calcField] = String(event.target.value ?? "");
    }
    render();
    return;
  }

  const reportControl = event.target.dataset.reportControl;
  if (reportControl) {
    if (reportControl === "type") {
      state.reportType = event.target.value === "client" ? "client" : "product";
    }

    if (reportControl === "product") {
      state.reportProductId = String(event.target.value || "");
    }

    if (reportControl === "customer") {
      state.reportCustomerId = String(event.target.value || "");
    }

    if (reportControl === "date-from") {
      state.reportDateFrom = String(event.target.value || "");
    }

    if (reportControl === "date-to") {
      state.reportDateTo = String(event.target.value || "");
    }

    render();
    return;
  }

  const form = event.target.closest("form[data-entity-form]");
  if (!form) {
    return;
  }

  if (form.dataset.formMode === "invoice") {
    const entity = form.dataset.entityForm;
    syncInvoiceDraftFromForm(entity);

    if (entity === "purchase" && event.target.name === "draft_product_id") {
      syncPurchaseInvoiceLine(true);
      rerenderInvoiceModal(entity, "draft_batch_number");
    }

    if (entity === "sale" && event.target.name === "draft_product_id") {
      syncSaleInvoiceLine(true);
      rerenderInvoiceModal(entity, "draft_batch_number");
    }

    if (entity === "sale" && event.target.name === "draft_batch_number") {
      syncSaleInvoiceLine(false);
      rerenderInvoiceModal(entity, "draft_units");
    }

    return;
  }

  if (form.dataset.entityForm === "purchase" && event.target.name === "product_id") {
    syncPurchaseForm(form);
  }

  if (form.dataset.entityForm === "sale" && event.target.name === "product_id") {
    syncSaleForm(form);
  }

  if (form.dataset.entityForm === "sale" && event.target.name === "batch_number") {
    syncSaleForm(form, { preservePrice: true, preserveBatch: true, preserveDiscount: true });
  }
}

function handleTableDoubleClick(event) {
  const row = event.target.closest("[data-row-entity][data-id]");
  if (!row) {
    return;
  }

  openEntityModal(row.dataset.rowEntity, row.dataset.id);
}

navButtons.forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

navGroupToggles.forEach((toggle) => {
  toggle.addEventListener("click", () => {
    const groupName = toggle.dataset.navGroup;
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    setNavGroupOpen(groupName, !isOpen);
  });
});

importButton?.addEventListener("click", () => {
  void runToolbarAction(importButton, handleImport);
});

exportButton?.addEventListener("click", () => {
  void runToolbarAction(exportButton, handleExport);
});

reportPdfButton?.addEventListener("click", () => {
  void runToolbarAction(reportPdfButton, handleReportPdfExport);
});

backupButton?.addEventListener("click", () => {
  void runToolbarAction(backupButton, handleBackup);
});

refreshButton.addEventListener("click", () => {
  refreshData(true);
});

contentNode.addEventListener("submit", (event) => {
  void handleFormSubmit(event);
});

modalNode.addEventListener("submit", (event) => {
  void handleFormSubmit(event);
});

contentNode.addEventListener("click", (event) => {
  void handleActionClick(event);
});

modalNode.addEventListener("click", (event) => {
  if (event.target === modalNode) {
    closeModal();
    return;
  }

  void handleActionClick(event);
});

contentNode.addEventListener("change", handleFieldChange);
modalNode.addEventListener("change", handleFieldChange);
contentNode.addEventListener("dblclick", handleTableDoubleClick);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modalNode.classList.contains("hidden")) {
    closeModal();
  }
});

document.addEventListener("click", (event) => {
  const link = event.target.closest("[data-external-url]");
  if (!link) {
    return;
  }

  event.preventDefault();
  const url = link.dataset.externalUrl;
  if (!url) {
    return;
  }

  if (window.inventoryApi?.openExternal) {
    void window.inventoryApi.openExternal(url);
    return;
  }

  window.open(url, "_blank");
});

void refreshData();
