const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const { InventoryDatabase } = require("./src/main/database");

let mainWindow;
let database;
let databasePath;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function datedFileName(prefix, extension) {
  return `${prefix}-${new Date().toISOString().slice(0, 10)}.${extension}`;
}

function renderReportPdfHtml(payload) {
  const title = escapeHtml(payload?.title || "Inventory Report");
  const subtitle = escapeHtml(payload?.subtitle || "");
  const generatedAt = escapeHtml(payload?.generatedAt || new Date().toLocaleString("en-PK"));
  const metaLines = Array.isArray(payload?.metaLines) ? payload.metaLines : [];
  const metrics = Array.isArray(payload?.metrics) ? payload.metrics : [];
  const sections = Array.isArray(payload?.sections) ? payload.sections : [];

  const metaMarkup = metaLines.length
    ? `<div class="meta-block">${metaLines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}</div>`
    : "";

  const metricMarkup = metrics.length
    ? `
      <section class="metrics-grid">
        ${metrics.map((metric) => `
          <article class="metric-card">
            <p>${escapeHtml(metric.label || "")}</p>
            <strong>${escapeHtml(metric.value || "")}</strong>
          </article>
        `).join("")}
      </section>
    `
    : "";

  const sectionsMarkup = sections.map((section) => {
    const columns = Array.isArray(section?.columns) ? section.columns : [];
    const rows = Array.isArray(section?.rows) ? section.rows : [];
    const note = escapeHtml(section?.note || "");
    const badge = section?.badge ? `<span class="badge">${escapeHtml(section.badge)}</span>` : "";
    const bodyMarkup = rows.length
      ? `
        <table>
          <thead>
            <tr>${columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr>
          </thead>
          <tbody>
            ${rows.map((row) => `
              <tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>
            `).join("")}
          </tbody>
        </table>
      `
      : `<div class="empty-state">${note || "No rows available."}</div>`;

    return `
      <section class="report-section">
        <div class="section-header">
          <div>
            <h2>${escapeHtml(section?.title || "Report Section")}</h2>
            ${section?.subtitle ? `<p>${escapeHtml(section.subtitle)}</p>` : ""}
          </div>
          ${badge}
        </div>
        ${bodyMarkup}
      </section>
    `;
  }).join("");

  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>${title}</title>
        <style>
          :root {
            --ink: #1e2430;
            --muted: #627086;
            --line: #d7e1ef;
            --panel: #f3f7fc;
            --accent: #1f4b84;
          }

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            padding: 26px 30px 34px;
            font-family: "Segoe UI", Tahoma, sans-serif;
            color: var(--ink);
            font-size: 12px;
            line-height: 1.45;
          }

          h1, h2, h3, p {
            margin: 0;
          }

          .page-header {
            margin-bottom: 18px;
            padding-bottom: 14px;
            border-bottom: 2px solid var(--accent);
          }

          .page-header h1 {
            font-size: 24px;
          }

          .page-header .subtitle {
            margin-top: 6px;
            font-size: 14px;
            color: var(--muted);
          }

          .page-header .generated {
            margin-top: 8px;
            font-size: 11px;
            color: var(--muted);
          }

          .meta-block {
            display: grid;
            gap: 4px;
            margin-bottom: 16px;
          }

          .meta-block p {
            color: var(--muted);
          }

          .metrics-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 10px;
            margin-bottom: 18px;
          }

          .metric-card {
            border: 1px solid var(--line);
            background: var(--panel);
            border-radius: 12px;
            padding: 10px 12px;
          }

          .metric-card p {
            color: var(--muted);
            text-transform: uppercase;
            font-size: 10px;
            letter-spacing: 0.08em;
          }

          .metric-card strong {
            display: block;
            margin-top: 4px;
            font-size: 16px;
          }

          .report-section {
            margin-top: 18px;
            page-break-inside: avoid;
          }

          .section-header {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            align-items: flex-start;
            margin-bottom: 10px;
          }

          .section-header h2 {
            font-size: 16px;
          }

          .section-header p {
            margin-top: 4px;
            color: var(--muted);
          }

          .badge {
            padding: 5px 10px;
            border-radius: 999px;
            background: #e8f0fb;
            color: var(--accent);
            font-weight: 700;
            white-space: nowrap;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            table-layout: fixed;
          }

          thead {
            display: table-header-group;
          }

          th, td {
            border: 1px solid var(--line);
            padding: 8px 9px;
            text-align: left;
            vertical-align: top;
            word-break: break-word;
          }

          th {
            background: #edf3fb;
            color: var(--muted);
            text-transform: uppercase;
            letter-spacing: 0.06em;
            font-size: 10px;
          }

          tr {
            page-break-inside: avoid;
          }

          .empty-state {
            border: 1px dashed var(--line);
            border-radius: 12px;
            padding: 14px;
            color: var(--muted);
            background: #fafcff;
          }
        </style>
      </head>
      <body>
        <header class="page-header">
          <h1>${title}</h1>
          ${subtitle ? `<p class="subtitle">${subtitle}</p>` : ""}
          <p class="generated">Generated: ${generatedAt}</p>
        </header>
        ${metaMarkup}
        ${metricMarkup}
        ${sectionsMarkup}
      </body>
    </html>
  `;
}

function renderReceiptHtml(payload) {
  const title = escapeHtml(payload?.title || "Transaction Receipt");
  const receiptNumber = escapeHtml(payload?.receiptNumber || "-");
  const transactionDate = escapeHtml(payload?.date || "-");
  const party = payload?.party || {};
  const columns = Array.isArray(payload?.columns) ? payload.columns : [];
  const rows = Array.isArray(payload?.rows) ? payload.rows : [];
  const notes = escapeHtml(payload?.notes || "");
  const subtotal = escapeHtml(payload?.subtotal || "");
  const discount = escapeHtml(payload?.discount || "");
  const total = escapeHtml(payload?.total || "");

  const partyLines = [
    party.name ? `<strong>${escapeHtml(party.name)}</strong>` : "",
    party.code ? `<span>${escapeHtml(party.code)}</span>` : "",
    party.phone ? `<span>${escapeHtml(party.phone)}</span>` : "",
    party.address ? `<span>${escapeHtml(party.address)}</span>` : ""
  ].filter(Boolean).join("");

  return `
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <title>${title} ${receiptNumber}</title>
        <style>
          :root {
            --ink: #172033;
            --muted: #66758c;
            --line: #d5dfed;
            --accent: #1f4b84;
            --soft: #eef4fb;
          }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            padding: 28px;
            font-family: "Segoe UI", Tahoma, sans-serif;
            color: var(--ink);
            font-size: 12px;
            line-height: 1.45;
            background: #fff;
          }
          h1, h2, p { margin: 0; }
          .receipt { max-width: 820px; margin: 0 auto; }
          .brand-row {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 22px;
            padding-bottom: 18px;
            border-bottom: 3px solid var(--accent);
          }
          .brand h1 { font-size: 24px; color: var(--accent); }
          .brand p { margin-top: 5px; color: var(--muted); }
          .receipt-meta { text-align: right; }
          .receipt-meta h2 { font-size: 20px; }
          .receipt-meta p { margin-top: 5px; color: var(--muted); }
          .details-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
            margin: 18px 0;
          }
          .detail-card {
            min-height: 92px;
            padding: 13px 15px;
            border: 1px solid var(--line);
            border-radius: 12px;
            background: var(--soft);
          }
          .detail-card label {
            display: block;
            margin-bottom: 7px;
            color: var(--muted);
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: .08em;
          }
          .party-lines { display: grid; gap: 3px; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; }
          th, td {
            border: 1px solid var(--line);
            padding: 9px 10px;
            text-align: left;
            vertical-align: top;
            word-break: break-word;
          }
          th {
            background: #eaf1fa;
            color: var(--muted);
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: .06em;
          }
          .totals {
            width: min(340px, 100%);
            margin: 16px 0 0 auto;
            border: 1px solid var(--line);
            border-radius: 12px;
            overflow: hidden;
          }
          .total-row {
            display: flex;
            justify-content: space-between;
            gap: 20px;
            padding: 9px 12px;
            border-bottom: 1px solid var(--line);
          }
          .total-row:last-child { border-bottom: 0; }
          .total-row span { color: var(--muted); }
          .total-row.grand {
            background: var(--accent);
            color: #fff;
            font-size: 14px;
            font-weight: 800;
          }
          .total-row.grand span { color: #fff; }
          .notes {
            margin-top: 18px;
            padding: 12px 14px;
            border: 1px dashed var(--line);
            border-radius: 12px;
          }
          .notes strong { display: block; margin-bottom: 5px; }
          .footer {
            margin-top: 24px;
            padding-top: 12px;
            border-top: 1px solid var(--line);
            text-align: center;
            color: var(--muted);
            font-size: 10px;
          }
          @media print {
            body { padding: 0; }
            .receipt { max-width: none; }
          }
        </style>
      </head>
      <body>
        <main class="receipt">
          <header class="brand-row">
            <div class="brand">
              <h1>Inventory Management System</h1>
              <p>Stock, purchase, and sales management</p>
            </div>
            <div class="receipt-meta">
              <h2>${title}</h2>
              <p><strong>No:</strong> ${receiptNumber}</p>
              <p><strong>Date:</strong> ${transactionDate}</p>
            </div>
          </header>

          <section class="details-grid">
            <div class="detail-card">
              <label>${escapeHtml(party.label || "Transaction Party")}</label>
              <div class="party-lines">${partyLines || "<span>-</span>"}</div>
            </div>
            <div class="detail-card">
              <label>Receipt Details</label>
              <div class="party-lines">
                <strong>${receiptNumber}</strong>
                <span>${transactionDate}</span>
                <span>${escapeHtml(payload?.typeLabel || "Transaction")}</span>
              </div>
            </div>
          </section>

          <table>
            <thead>
              <tr>${columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}</tr>
            </thead>
            <tbody>
              ${rows.length
                ? rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")
                : `<tr><td colspan="${Math.max(columns.length, 1)}">No receipt items found.</td></tr>`}
            </tbody>
          </table>

          <section class="totals">
            ${subtotal ? `<div class="total-row"><span>Subtotal</span><strong>${subtotal}</strong></div>` : ""}
            ${discount ? `<div class="total-row"><span>Discount</span><strong>${discount}</strong></div>` : ""}
            <div class="total-row grand"><span>Total</span><strong>${total || subtotal || "-"}</strong></div>
          </section>

          ${notes ? `<section class="notes"><strong>Notes</strong><p>${notes}</p></section>` : ""}
          <footer class="footer">Computer-generated receipt from Inventory Management System.</footer>
        </main>
      </body>
    </html>
  `;
}

function receiptFileName(payload) {
  const base = String(payload?.receiptNumber || "transaction-receipt")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "-")
    .replace(/\s+/g, "-");
  return `${base || "transaction-receipt"}.pdf`;
}

async function exportReceiptPdf(payload) {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: "Save Receipt PDF",
    defaultPath: path.join(app.getPath("documents"), receiptFileName(payload)),
    filters: [{ name: "PDF", extensions: ["pdf"] }]
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  const receiptWindow = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true }
  });

  try {
    const html = renderReceiptHtml(payload);
    await receiptWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const pdfBuffer = await receiptWindow.webContents.printToPDF({
      landscape: false,
      printBackground: true,
      margins: { top: 0.35, bottom: 0.35, left: 0.35, right: 0.35 },
      pageSize: "A4"
    });
    fs.writeFileSync(result.filePath, pdfBuffer);
  } finally {
    if (!receiptWindow.isDestroyed()) {
      receiptWindow.close();
    }
  }

  return { canceled: false, filePath: result.filePath };
}

async function printReceipt(payload) {
  const receiptWindow = new BrowserWindow({
    parent: mainWindow,
    show: false,
    width: 920,
    height: 980,
    title: String(payload?.title || "Print Receipt"),
    webPreferences: { sandbox: true }
  });

  try {
    const html = renderReceiptHtml(payload);
    await receiptWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    receiptWindow.show();

    return await new Promise((resolve) => {
      receiptWindow.webContents.print(
        { silent: false, printBackground: true, margins: { marginType: "default" } },
        (success, errorType) => resolve({
          canceled: !success && String(errorType || "").toLowerCase().includes("cancel"),
          success,
          error: success ? "" : String(errorType || "Printing was not completed.")
        })
      );
    });
  } finally {
    if (!receiptWindow.isDestroyed()) {
      receiptWindow.close();
    }
  }
}

async function exportReportPdf(payload) {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: "Export Report PDF",
    defaultPath: path.join(app.getPath("documents"), String(payload?.suggestedFileName || datedFileName("inventory-report", "pdf"))),
    filters: [
      { name: "PDF", extensions: ["pdf"] }
    ]
  });

  if (result.canceled || !result.filePath) {
    return { canceled: true };
  }

  const pdfWindow = new BrowserWindow({
    show: false,
    webPreferences: {
      sandbox: true
    }
  });

  try {
    const html = renderReportPdfHtml(payload);
    await pdfWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const pdfBuffer = await pdfWindow.webContents.printToPDF({
      landscape: true,
      printBackground: true,
      margins: {
        top: 0.4,
        bottom: 0.4,
        left: 0.35,
        right: 0.35
      },
      pageSize: "A4"
    });
    fs.writeFileSync(result.filePath, pdfBuffer);
  } finally {
    if (!pdfWindow.isDestroyed()) {
      pdfWindow.close();
    }
  }

  return {
    canceled: false,
    filePath: result.filePath
  };
}

function reopenDatabase() {
  if (database) {
    database.close();
  }

  database = new InventoryDatabase(databasePath);
}

function validateImportedDatabase(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error("Selected database file could not be found.");
  }

  const tempDatabase = new DatabaseSync(filePath);

  try {
    const tables = new Set(
      tempDatabase
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
        .all()
        .map((row) => row.name)
    );

    for (const requiredTable of ["vendors", "products", "customers", "purchases", "sales"]) {
      if (!tables.has(requiredTable)) {
        throw new Error("Selected database is not a valid inventory backup.");
      }
    }
  } finally {
    tempDatabase.close();
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1460,
    height: 940,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: "#dbe7f7",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (url !== mainWindow.webContents.getURL()) {
      event.preventDefault();
      void shell.openExternal(url);
    }
  });

  mainWindow.loadFile(path.join(__dirname, "src", "renderer", "index.html"));
}

function registerIpc() {
  ipcMain.handle("app:bootstrap", () => database.getBootstrapData());
  ipcMain.handle("app:open-external", (_, payload) => shell.openExternal(String(payload?.url ?? "")));

  const mutate = (channel, handler) => {
    ipcMain.handle(channel, (_, payload) => {
      const actionResult = handler(payload ?? {});
      return {
        ...database.getBootstrapData(),
        actionResult: actionResult ?? null
      };
    });
  };

  mutate("customers:save", (payload) => database.saveCustomer(payload));
  mutate("customers:delete", (payload) => database.deleteCustomer(payload.id));
  mutate("vendors:save", (payload) => database.saveVendor(payload));
  mutate("vendors:delete", (payload) => database.deleteVendor(payload.id));
  mutate("products:save", (payload) => database.saveProduct(payload));
  mutate("products:delete", (payload) => database.deleteProduct(payload.id));
  mutate("purchases:create", (payload) => database.createPurchase(payload));
  mutate("purchases:create-invoice", (payload) => database.createPurchaseInvoice(payload));
  mutate("purchases:update", (payload) => database.updatePurchase(payload));
  mutate("purchases:delete", (payload) => database.deletePurchase(payload.id));
  mutate("sales:create", (payload) => database.createSale(payload));
  mutate("sales:create-invoice", (payload) => database.createSaleInvoice(payload));
  mutate("sales:update", (payload) => database.updateSale(payload));
  mutate("sales:delete", (payload) => database.deleteSale(payload.id));

  ipcMain.handle("data:backup", async () => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: "Save Inventory Backup",
      defaultPath: path.join(app.getPath("documents"), datedFileName("inventory-backup", "db")),
      filters: [
        { name: "SQLite Database", extensions: ["db", "sqlite", "sqlite3"] }
      ]
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    database.backupTo(result.filePath);
    return {
      canceled: false,
      filePath: result.filePath
    };
  });

  ipcMain.handle("data:export", async () => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: "Export Inventory Data",
      defaultPath: path.join(app.getPath("documents"), datedFileName("inventory-export", "json")),
      filters: [
        { name: "JSON", extensions: ["json"] }
      ]
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    const snapshot = database.exportDataSnapshot();
    fs.writeFileSync(result.filePath, JSON.stringify(snapshot, null, 2), "utf8");

    return {
      canceled: false,
      filePath: result.filePath
    };
  });

  ipcMain.handle("data:export-report-pdf", async (_, payload) => exportReportPdf(payload));
  ipcMain.handle("data:export-receipt-pdf", async (_, payload) => exportReceiptPdf(payload));
  ipcMain.handle("data:print-receipt", async (_, payload) => printReceipt(payload));

  ipcMain.handle("data:import", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "Import Inventory Data",
      properties: ["openFile"],
      filters: [
        { name: "Inventory Files", extensions: ["json", "db", "sqlite", "sqlite3"] }
      ]
    });

    if (result.canceled || !result.filePaths.length) {
      return { canceled: true };
    }

    const sourcePath = result.filePaths[0];
    const extension = path.extname(sourcePath).toLowerCase();

    if (extension === ".json") {
      const snapshot = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
      database.importDataSnapshot(snapshot);

      return {
        canceled: false,
        filePath: sourcePath,
        data: database.getBootstrapData()
      };
    }

    validateImportedDatabase(sourcePath);

    if (database) {
      database.close();
    }

    if (path.resolve(sourcePath) !== path.resolve(databasePath)) {
      fs.copyFileSync(sourcePath, databasePath);
    }

    database = new InventoryDatabase(databasePath);

    return {
      canceled: false,
      filePath: sourcePath,
      data: database.getBootstrapData()
    };
  });
}

app.whenReady().then(() => {
  databasePath = path.join(app.getPath("userData"), "inventory-management.db");
  reopenDatabase();
  registerIpc();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("before-quit", () => {
  if (database) {
    database.close();
  }
});
