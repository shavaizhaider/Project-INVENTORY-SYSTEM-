const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const seedData = require("./seedData");

function normalizeText(value) {
  return String(value ?? "").trim();
}

function normalizeNumber(value, fallback = 0) {
  if (value === "" || value === null || value === undefined) {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error("Numeric value is invalid.");
  }

  return parsed;
}

function normalizeInteger(value, fallback = 0) {
  const parsed = normalizeNumber(value, fallback);
  return Math.trunc(parsed);
}

function normalizePercentage(value, fallback = 0) {
  const parsed = normalizeNumber(value, fallback);
  if (parsed < 0 || parsed > 100) {
    throw new Error("Discount percentage must stay between 0 and 100.");
  }

  return parsed;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function sqliteString(value) {
  return String(value ?? "").replaceAll("'", "''");
}

class InventoryDatabase {
  constructor(databasePath) {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true });
    this.db = new DatabaseSync(databasePath);
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.createSchema();
    this.applyMigrations();
    this.seedDefaults();
  }

  close() {
    this.db.close();
  }

  createSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS vendors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        phone TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL UNIQUE,
        batch_number TEXT DEFAULT '',
        purchase_price REAL NOT NULL DEFAULT 0,
        selling_price REAL NOT NULL DEFAULT 0,
        vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
        min_stock_level INTEGER NOT NULL DEFAULT 50,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        address TEXT DEFAULT '',
        phone TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
        vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
        invoice_number TEXT DEFAULT '',
        batch_number TEXT NOT NULL DEFAULT '',
        purchase_date TEXT NOT NULL,
        units INTEGER NOT NULL CHECK(units > 0),
        cost REAL NOT NULL CHECK(cost >= 0),
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
        product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
        invoice_number TEXT DEFAULT '',
        batch_number TEXT NOT NULL DEFAULT '',
        sale_date TEXT NOT NULL,
        units INTEGER NOT NULL CHECK(units > 0),
        sell_price REAL NOT NULL CHECK(sell_price >= 0),
        discount_percentage REAL NOT NULL DEFAULT 0,
        stock_before_sale INTEGER NOT NULL DEFAULT 0,
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_products_vendor_id ON products(vendor_id);
      CREATE INDEX IF NOT EXISTS idx_purchases_product_id ON purchases(product_id);
      CREATE INDEX IF NOT EXISTS idx_sales_product_id ON sales(product_id);
      CREATE INDEX IF NOT EXISTS idx_sales_customer_id ON sales(customer_id);
    `);
  }

  applyMigrations() {
    this.ensureColumn("products", "batch_number", "TEXT DEFAULT ''");
    this.ensureColumn("purchases", "invoice_number", "TEXT DEFAULT ''");
    this.ensureColumn("purchases", "batch_number", "TEXT DEFAULT ''");
    this.ensureColumn("sales", "invoice_number", "TEXT DEFAULT ''");
    this.ensureColumn("sales", "batch_number", "TEXT DEFAULT ''");
    this.ensureColumn("sales", "discount_percentage", "REAL NOT NULL DEFAULT 0");
    this.db.exec("CREATE INDEX IF NOT EXISTS idx_purchases_product_batch ON purchases(product_id, batch_number)");
    this.db.exec("CREATE INDEX IF NOT EXISTS idx_sales_product_batch ON sales(product_id, batch_number)");
    this.backfillLegacyPurchaseBatches();
    this.backfillLegacySaleBatches();
  }

  ensureColumn(tableName, columnName, definition) {
    const columns = this.db.prepare(`PRAGMA table_info(${tableName})`).all();
    const hasColumn = columns.some((column) => column.name === columnName);

    if (!hasColumn) {
      this.db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
    }
  }

  backfillLegacyPurchaseBatches() {
    const rows = this.db.prepare(`
      SELECT id, product_id
      FROM purchases
      WHERE TRIM(COALESCE(batch_number, '')) = ''
      ORDER BY id ASC
    `).all();

    const updateStatement = this.db.prepare(`
      UPDATE purchases
      SET batch_number = ?
      WHERE id = ?
    `);

    for (const row of rows) {
      updateStatement.run(this.getLegacyBatchLabel(row.product_id), row.id);
    }
  }

  backfillLegacySaleBatches() {
    const rows = this.db.prepare(`
      SELECT id, product_id
      FROM sales
      WHERE TRIM(COALESCE(batch_number, '')) = ''
      ORDER BY id ASC
    `).all();

    const updateStatement = this.db.prepare(`
      UPDATE sales
      SET batch_number = ?
      WHERE id = ?
    `);

    for (const row of rows) {
      updateStatement.run(this.getLegacyBatchLabel(row.product_id), row.id);
    }
  }

  seedDefaults() {
    const vendorCount = this.getScalar("SELECT COUNT(*) FROM vendors");
    if (vendorCount === 0) {
      const statement = this.db.prepare(`
        INSERT INTO vendors (name, phone)
        VALUES (?, ?)
      `);

      for (const vendor of seedData.vendors) {
        statement.run(vendor.name, vendor.phone ?? "");
      }
    }

    const productCount = this.getScalar("SELECT COUNT(*) FROM products");
    if (productCount === 0) {
      const statement = this.db.prepare(`
        INSERT INTO products (code, name, batch_number, purchase_price, selling_price, vendor_id, min_stock_level, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      for (const product of seedData.products) {
        const vendorId = this.findVendorIdByName(product.vendorName);
        statement.run(
          product.code,
          product.name,
          product.batchNumber ?? "",
          product.purchasePrice,
          product.sellingPrice,
          vendorId,
          product.minStockLevel ?? 50
        );
      }
    }
  }

  getScalar(sql, ...params) {
    const row = this.db.prepare(sql).get(...params);
    return row ? Number(Object.values(row)[0]) : 0;
  }

  runInTransaction(handler) {
    this.db.exec("BEGIN");

    try {
      handler();
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  findVendorIdByName(name) {
    const row = this.db.prepare("SELECT id FROM vendors WHERE name = ?").get(normalizeText(name));
    return row ? row.id : null;
  }

  getProductRow(productId) {
    return this.db.prepare(`
      SELECT id, code, name, batch_number, purchase_price, selling_price, vendor_id, min_stock_level
      FROM products
      WHERE id = ?
    `).get(normalizeInteger(productId, 0));
  }

  getLegacyBatchLabel(productId) {
    const product = this.getProductRow(productId);
    const existingPurchaseBatch = this.db.prepare(`
      SELECT batch_number
      FROM purchases
      WHERE product_id = ?
        AND TRIM(COALESCE(batch_number, '')) <> ''
      ORDER BY purchase_date ASC, id ASC
      LIMIT 1
    `).get(normalizeInteger(productId, 0));

    return normalizeText(existingPurchaseBatch?.batch_number)
      || normalizeText(product?.batch_number)
      || `LEGACY-${product?.code ?? normalizeInteger(productId, 0)}`;
  }

  nextCustomerCode() {
    const nextId = this.getScalar("SELECT COALESCE(MAX(id), 0) + 1 FROM customers");
    return `C${String(nextId).padStart(3, "0")}`;
  }

  nextInvoiceNumber(tableName, prefix) {
    const normalizedTable = String(tableName);
    const normalizedPrefix = normalizeText(prefix).toUpperCase();
    const row = this.db.prepare(`
      SELECT invoice_number
      FROM ${normalizedTable}
      WHERE TRIM(COALESCE(invoice_number, '')) <> ''
      ORDER BY id DESC
      LIMIT 1
    `).get();

    const currentValue = normalizeText(row?.invoice_number);
    const match = currentValue.match(/(\d+)$/);
    const nextNumber = match ? Number(match[1]) + 1 : 1;
    return `${normalizedPrefix}-${String(nextNumber).padStart(5, "0")}`;
  }

  getProductStock(productId) {
    const row = this.db.prepare(`
      SELECT
        COALESCE((SELECT SUM(units) FROM purchases WHERE product_id = ?), 0)
        - COALESCE((SELECT SUM(units) FROM sales WHERE product_id = ?), 0) AS balance_stock
    `).get(productId, productId);

    return row?.balance_stock ?? 0;
  }

  getBatchStock(productId, batchNumber) {
    const normalizedBatch = normalizeText(batchNumber);
    const row = this.db.prepare(`
      SELECT
        COALESCE((SELECT SUM(units) FROM purchases WHERE product_id = ? AND batch_number = ?), 0)
        - COALESCE((SELECT SUM(units) FROM sales WHERE product_id = ? AND batch_number = ?), 0) AS balance_stock
    `).get(productId, normalizedBatch, productId, normalizedBatch);

    return row?.balance_stock ?? 0;
  }

  saveCustomer(payload) {
    const id = normalizeInteger(payload.id, 0);
    const customerCode = normalizeText(payload.customer_code) || this.nextCustomerCode();
    const name = normalizeText(payload.name);
    const address = normalizeText(payload.address);
    const phone = normalizeText(payload.phone);

    if (!name) {
      throw new Error("Customer name is required.");
    }

    if (id > 0) {
      this.db.prepare(`
        UPDATE customers
        SET customer_code = ?, name = ?, address = ?, phone = ?
        WHERE id = ?
      `).run(customerCode, name, address, phone, id);
      return;
    }

    this.db.prepare(`
      INSERT INTO customers (customer_code, name, address, phone)
      VALUES (?, ?, ?, ?)
    `).run(customerCode, name, address, phone);
  }

  deleteCustomer(id) {
    const normalizedId = normalizeInteger(id, 0);
    if (!normalizedId) {
      throw new Error("Customer id is required.");
    }

    this.db.prepare("DELETE FROM customers WHERE id = ?").run(normalizedId);
  }

  saveVendor(payload) {
    const id = normalizeInteger(payload.id, 0);
    const name = normalizeText(payload.name);
    const phone = normalizeText(payload.phone);

    if (!name) {
      throw new Error("Vendor name is required.");
    }

    if (id > 0) {
      this.db.prepare(`
        UPDATE vendors
        SET name = ?, phone = ?
        WHERE id = ?
      `).run(name, phone, id);
      return;
    }

    this.db.prepare(`
      INSERT INTO vendors (name, phone)
      VALUES (?, ?)
    `).run(name, phone);
  }

  deleteVendor(id) {
    const normalizedId = normalizeInteger(id, 0);
    if (!normalizedId) {
      throw new Error("Vendor id is required.");
    }

    this.db.prepare("DELETE FROM vendors WHERE id = ?").run(normalizedId);
  }

  saveProduct(payload) {
    const id = normalizeInteger(payload.id, 0);
    const existingProduct = id > 0 ? this.getProductRow(id) : null;
    const hasBatchField = Object.prototype.hasOwnProperty.call(payload ?? {}, "batch_number");
    const code = normalizeText(payload.code);
    const name = normalizeText(payload.name);
    const batchNumber = hasBatchField ? normalizeText(payload.batch_number) : normalizeText(existingProduct?.batch_number);
    const purchasePrice = normalizeNumber(payload.purchase_price, 0);
    const sellingPrice = normalizeNumber(payload.selling_price, 0);
    const vendorId = normalizeInteger(payload.vendor_id, 0) || null;
    const minStockLevel = normalizeInteger(payload.min_stock_level, 50);

    if (!code || !name) {
      throw new Error("Product code and name are required.");
    }

    if (id > 0) {
      this.db.prepare(`
        UPDATE products
        SET code = ?, name = ?, batch_number = ?, purchase_price = ?, selling_price = ?, vendor_id = ?, min_stock_level = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(code, name, batchNumber, purchasePrice, sellingPrice, vendorId, minStockLevel, id);
      return;
    }

    this.db.prepare(`
      INSERT INTO products (code, name, batch_number, purchase_price, selling_price, vendor_id, min_stock_level, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).run(code, name, batchNumber, purchasePrice, sellingPrice, vendorId, minStockLevel);
  }

  deleteProduct(id) {
    const normalizedId = normalizeInteger(id, 0);
    if (!normalizedId) {
      throw new Error("Product id is required.");
    }

    this.db.prepare("DELETE FROM products WHERE id = ?").run(normalizedId);
  }

  normalizePurchasePayload(payload, existingPurchase = null) {
    const productId = normalizeInteger(payload.product_id, 0);
    const selectedVendorId = normalizeInteger(payload.vendor_id, 0);
    const invoiceNumber = normalizeText(payload.invoice_number) || normalizeText(existingPurchase?.invoice_number);
    const batchNumber = normalizeText(payload.batch_number);
    const purchaseDate = normalizeText(payload.purchase_date) || today();
    const units = normalizeInteger(payload.units, 0);
    const cost = normalizeNumber(payload.cost, 0);
    const notes = normalizeText(payload.notes);

    if (!productId) {
      throw new Error("Product selection is required for a purchase.");
    }

    if (!batchNumber) {
      throw new Error("Batch number is required for a purchase.");
    }

    if (units <= 0) {
      throw new Error("Purchase units must be greater than zero.");
    }

    const product = this.getProductRow(productId);
    if (!product) {
      throw new Error("Selected product could not be found.");
    }

    const vendorId = selectedVendorId || product.vendor_id || null;

    return {
      productId,
      vendorId,
      invoiceNumber,
      batchNumber,
      purchaseDate,
      units,
      cost,
      notes
    };
  }

  insertPurchase(purchase) {
    this.db.prepare(`
      INSERT INTO purchases (product_id, vendor_id, invoice_number, batch_number, purchase_date, units, cost, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      purchase.productId,
      purchase.vendorId,
      purchase.invoiceNumber,
      purchase.batchNumber,
      purchase.purchaseDate,
      purchase.units,
      purchase.cost,
      purchase.notes
    );
  }

  createPurchase(payload) {
    const purchase = this.normalizePurchasePayload(payload);
    this.insertPurchase(purchase);
  }

  createPurchaseInvoice(payload) {
    const items = Array.isArray(payload?.items) ? payload.items : [];
    if (!items.length) {
      throw new Error("Add at least one purchase item before saving the invoice.");
    }

    const invoiceNumber = this.nextInvoiceNumber("purchases", "PUR");

    this.runInTransaction(() => {
      for (const item of items) {
        const purchase = this.normalizePurchasePayload({
          ...payload,
          ...item,
          invoice_number: invoiceNumber
        });
        this.insertPurchase(purchase);
      }
    });

    return invoiceNumber;
  }

  updatePurchase(payload) {
    const id = normalizeInteger(payload.id, 0);
    if (!id) {
      throw new Error("Purchase id is required.");
    }

    const existingPurchase = this.db.prepare(`
      SELECT id, product_id, vendor_id, invoice_number, batch_number, purchase_date, units, cost, notes
      FROM purchases
      WHERE id = ?
    `).get(id);

    if (!existingPurchase) {
      throw new Error("Selected purchase entry could not be found.");
    }

    const nextValues = this.normalizePurchasePayload(payload, existingPurchase);
    let projectedPreviousBatchStock = this.getBatchStock(existingPurchase.product_id, existingPurchase.batch_number) - existingPurchase.units;

    if (
      existingPurchase.product_id === nextValues.productId
      && normalizeText(existingPurchase.batch_number) === nextValues.batchNumber
    ) {
      projectedPreviousBatchStock += nextValues.units;
    }

    if (projectedPreviousBatchStock < 0) {
      throw new Error("This batch has already been used in sales. Adjust related sales before reducing or moving this purchase stock.");
    }

    this.db.prepare(`
      UPDATE purchases
      SET product_id = ?, vendor_id = ?, invoice_number = ?, batch_number = ?, purchase_date = ?, units = ?, cost = ?, notes = ?
      WHERE id = ?
    `).run(
      nextValues.productId,
      nextValues.vendorId,
      nextValues.invoiceNumber,
      nextValues.batchNumber,
      nextValues.purchaseDate,
      nextValues.units,
      nextValues.cost,
      nextValues.notes,
      id
    );
  }

  deletePurchase(id) {
    const normalizedId = normalizeInteger(id, 0);
    if (!normalizedId) {
      throw new Error("Purchase id is required.");
    }

    const purchase = this.db.prepare(`
      SELECT id, product_id, batch_number, units
      FROM purchases
      WHERE id = ?
    `).get(normalizedId);

    if (!purchase) {
      throw new Error("Selected purchase entry could not be found.");
    }

    const projectedBatchStock = this.getBatchStock(purchase.product_id, purchase.batch_number) - purchase.units;
    if (projectedBatchStock < 0) {
      throw new Error("This batch already has sales against it. Remove or adjust those sales before deleting the purchase.");
    }

    this.db.prepare("DELETE FROM purchases WHERE id = ?").run(normalizedId);
  }

  normalizeSalePayload(payload, existingSale = null) {
    const customerId = normalizeInteger(payload.customer_id, 0);
    const productId = normalizeInteger(payload.product_id, 0);
    const invoiceNumber = normalizeText(payload.invoice_number) || normalizeText(existingSale?.invoice_number);
    const batchNumber = normalizeText(payload.batch_number);
    const saleDate = normalizeText(payload.sale_date) || today();
    const units = normalizeInteger(payload.units, 0);
    const sellPrice = normalizeNumber(payload.sell_price, 0);
    const discountPercentage = normalizePercentage(payload.discount_percentage, 0);
    const notes = normalizeText(payload.notes);

    if (!customerId) {
      throw new Error("Customer selection is required for a sale.");
    }

    if (!productId) {
      throw new Error("Product selection is required for a sale.");
    }

    if (!batchNumber) {
      throw new Error("Batch selection is required for a sale.");
    }

    if (units <= 0) {
      throw new Error("Sale units must be greater than zero.");
    }

    const product = this.getProductRow(productId);
    if (!product) {
      throw new Error("Selected product could not be found.");
    }

    const currentStock = this.getBatchStock(productId, batchNumber);
    const stockBeforeSale = existingSale
      && existingSale.product_id === productId
      && normalizeText(existingSale.batch_number) === batchNumber
      ? currentStock + normalizeInteger(existingSale.units, 0)
      : currentStock;

    if (units > stockBeforeSale) {
      throw new Error(`Only ${stockBeforeSale} units are available in the selected batch.`);
    }

    return {
      customerId,
      productId,
      invoiceNumber,
      batchNumber,
      saleDate,
      units,
      sellPrice,
      discountPercentage,
      stockBeforeSale,
      notes
    };
  }

  insertSale(sale) {
    this.db.prepare(`
      INSERT INTO sales (customer_id, product_id, invoice_number, batch_number, sale_date, units, sell_price, discount_percentage, stock_before_sale, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      sale.customerId,
      sale.productId,
      sale.invoiceNumber,
      sale.batchNumber,
      sale.saleDate,
      sale.units,
      sale.sellPrice,
      sale.discountPercentage,
      sale.stockBeforeSale,
      sale.notes
    );
  }

  createSale(payload) {
    const sale = this.normalizeSalePayload(payload);
    this.insertSale(sale);
  }

  createSaleInvoice(payload) {
    const items = Array.isArray(payload?.items) ? payload.items : [];
    if (!items.length) {
      throw new Error("Add at least one sale item before saving the invoice.");
    }

    const invoiceNumber = this.nextInvoiceNumber("sales", "SAL");

    this.runInTransaction(() => {
      for (const item of items) {
        const sale = this.normalizeSalePayload({
          ...payload,
          ...item,
          invoice_number: invoiceNumber
        });
        this.insertSale(sale);
      }
    });

    return invoiceNumber;
  }

  updateSale(payload) {
    const id = normalizeInteger(payload.id, 0);
    if (!id) {
      throw new Error("Sale id is required.");
    }

    const existingSale = this.db.prepare(`
      SELECT id, customer_id, product_id, invoice_number, batch_number, sale_date, units, sell_price, discount_percentage, stock_before_sale, notes
      FROM sales
      WHERE id = ?
    `).get(id);

    if (!existingSale) {
      throw new Error("Selected sale entry could not be found.");
    }

    const sale = this.normalizeSalePayload(payload, existingSale);

    this.db.prepare(`
      UPDATE sales
      SET customer_id = ?, product_id = ?, invoice_number = ?, batch_number = ?, sale_date = ?, units = ?, sell_price = ?, discount_percentage = ?, stock_before_sale = ?, notes = ?
      WHERE id = ?
    `).run(
      sale.customerId,
      sale.productId,
      sale.invoiceNumber,
      sale.batchNumber,
      sale.saleDate,
      sale.units,
      sale.sellPrice,
      sale.discountPercentage,
      sale.stockBeforeSale,
      sale.notes,
      id
    );
  }

  deleteSale(id) {
    const normalizedId = normalizeInteger(id, 0);
    if (!normalizedId) {
      throw new Error("Sale id is required.");
    }

    this.db.prepare("DELETE FROM sales WHERE id = ?").run(normalizedId);
  }

  backupTo(destinationPath) {
    const normalizedPath = normalizeText(destinationPath);
    if (!normalizedPath) {
      throw new Error("Backup location is required.");
    }

    if (fs.existsSync(normalizedPath)) {
      fs.rmSync(normalizedPath, { force: true });
    }

    this.db.exec(`VACUUM INTO '${sqliteString(normalizedPath)}'`);
  }

  exportDataSnapshot() {
    return {
      version: 3,
      exported_at: new Date().toISOString(),
      vendors: this.db.prepare(`
        SELECT id, name, phone, created_at
        FROM vendors
        ORDER BY id ASC
      `).all(),
      products: this.db.prepare(`
        SELECT
          id,
          code,
          name,
          batch_number,
          purchase_price,
          selling_price,
          vendor_id,
          min_stock_level,
          created_at,
          updated_at
        FROM products
        ORDER BY id ASC
      `).all(),
      customers: this.db.prepare(`
        SELECT id, customer_code, name, address, phone, created_at
        FROM customers
        ORDER BY id ASC
      `).all(),
      purchases: this.db.prepare(`
        SELECT id, product_id, vendor_id, invoice_number, batch_number, purchase_date, units, cost, notes, created_at
        FROM purchases
        ORDER BY id ASC
      `).all(),
      sales: this.db.prepare(`
        SELECT id, customer_id, product_id, invoice_number, batch_number, sale_date, units, sell_price, discount_percentage, stock_before_sale, notes, created_at
        FROM sales
        ORDER BY id ASC
      `).all()
    };
  }

  importDataSnapshot(snapshot) {
    const payload = snapshot && typeof snapshot === "object" ? snapshot : null;
    const vendors = Array.isArray(payload?.vendors) ? payload.vendors : null;
    const products = Array.isArray(payload?.products) ? payload.products : null;
    const customers = Array.isArray(payload?.customers) ? payload.customers : null;
    const purchases = Array.isArray(payload?.purchases) ? payload.purchases : null;
    const sales = Array.isArray(payload?.sales) ? payload.sales : null;

    if (!vendors || !products || !customers || !purchases || !sales) {
      throw new Error("Import file format is invalid.");
    }

    const productLookup = new Map(
      products.map((row) => [
        normalizeInteger(row.id, 0),
        {
          code: normalizeText(row.code) || `P${normalizeInteger(row.id, 0)}`,
          batchNumber: normalizeText(row.batch_number)
        }
      ])
    );

    const insertVendor = this.db.prepare(`
      INSERT INTO vendors (id, name, phone, created_at)
      VALUES (?, ?, ?, ?)
    `);
    const insertProduct = this.db.prepare(`
      INSERT INTO products (
        id,
        code,
        name,
        batch_number,
        purchase_price,
        selling_price,
        vendor_id,
        min_stock_level,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertCustomer = this.db.prepare(`
      INSERT INTO customers (id, customer_code, name, address, phone, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertPurchase = this.db.prepare(`
      INSERT INTO purchases (id, product_id, vendor_id, invoice_number, batch_number, purchase_date, units, cost, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertSale = this.db.prepare(`
      INSERT INTO sales (id, customer_id, product_id, invoice_number, batch_number, sale_date, units, sell_price, discount_percentage, stock_before_sale, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    this.runInTransaction(() => {
      this.db.exec(`
        DELETE FROM sales;
        DELETE FROM purchases;
        DELETE FROM customers;
        DELETE FROM products;
        DELETE FROM vendors;
      `);

      for (const row of vendors) {
        insertVendor.run(
          normalizeInteger(row.id, 0) || null,
          normalizeText(row.name),
          normalizeText(row.phone),
          normalizeText(row.created_at) || new Date().toISOString()
        );
      }

      for (const row of products) {
        insertProduct.run(
          normalizeInteger(row.id, 0) || null,
          normalizeText(row.code),
          normalizeText(row.name),
          normalizeText(row.batch_number),
          normalizeNumber(row.purchase_price, 0),
          normalizeNumber(row.selling_price, 0),
          normalizeInteger(row.vendor_id, 0) || null,
          normalizeInteger(row.min_stock_level, 50),
          normalizeText(row.created_at) || new Date().toISOString(),
          normalizeText(row.updated_at) || new Date().toISOString()
        );
      }

      for (const row of customers) {
        insertCustomer.run(
          normalizeInteger(row.id, 0) || null,
          normalizeText(row.customer_code) || this.nextCustomerCode(),
          normalizeText(row.name),
          normalizeText(row.address),
          normalizeText(row.phone),
          normalizeText(row.created_at) || new Date().toISOString()
        );
      }

      for (const row of purchases) {
        const productId = normalizeInteger(row.product_id, 0);
        const productMeta = productLookup.get(productId);
        const batchNumber = normalizeText(row.batch_number)
          || normalizeText(productMeta?.batchNumber)
          || `LEGACY-${productMeta?.code ?? productId}`;

        insertPurchase.run(
          normalizeInteger(row.id, 0) || null,
          productId,
          normalizeInteger(row.vendor_id, 0) || null,
          normalizeText(row.invoice_number),
          batchNumber,
          normalizeText(row.purchase_date) || today(),
          normalizeInteger(row.units, 0),
          normalizeNumber(row.cost, 0),
          normalizeText(row.notes),
          normalizeText(row.created_at) || new Date().toISOString()
        );
      }

      for (const row of sales) {
        const productId = normalizeInteger(row.product_id, 0);
        const productMeta = productLookup.get(productId);
        const batchNumber = normalizeText(row.batch_number)
          || normalizeText(productMeta?.batchNumber)
          || `LEGACY-${productMeta?.code ?? productId}`;

        insertSale.run(
          normalizeInteger(row.id, 0) || null,
          normalizeInteger(row.customer_id, 0),
          productId,
          normalizeText(row.invoice_number),
          batchNumber,
          normalizeText(row.sale_date) || today(),
          normalizeInteger(row.units, 0),
          normalizeNumber(row.sell_price, 0),
          normalizePercentage(row.discount_percentage, 0),
          normalizeInteger(row.stock_before_sale, 0),
          normalizeText(row.notes),
          normalizeText(row.created_at) || new Date().toISOString()
        );
      }
    });

    this.backfillLegacyPurchaseBatches();
    this.backfillLegacySaleBatches();
  }

  listCustomers() {
    return this.db.prepare(`
      SELECT id, customer_code, name, address, phone, created_at
      FROM customers
      ORDER BY id DESC
    `).all();
  }

  listVendors() {
    return this.db.prepare(`
      SELECT
        vendors.id,
        vendors.name,
        vendors.phone,
        COUNT(products.id) AS product_count,
        vendors.created_at
      FROM vendors
      LEFT JOIN products ON products.vendor_id = vendors.id
      GROUP BY vendors.id
      ORDER BY vendors.name COLLATE NOCASE ASC
    `).all();
  }

  listProducts() {
    return this.db.prepare(`
      SELECT
        products.id,
        products.code,
        products.name,
        products.batch_number,
        products.purchase_price,
        products.selling_price,
        products.min_stock_level,
        products.vendor_id,
        COALESCE(vendors.name, '') AS vendor_name,
        COALESCE(vendors.phone, '') AS vendor_phone,
        products.created_at,
        products.updated_at
      FROM products
      LEFT JOIN vendors ON vendors.id = products.vendor_id
      ORDER BY products.name COLLATE NOCASE ASC
    `).all();
  }

  listPurchases() {
    return this.db.prepare(`
      SELECT
        purchases.id,
        purchases.product_id,
        purchases.vendor_id,
        purchases.invoice_number,
        purchases.batch_number,
        purchases.purchase_date,
        products.code AS product_code,
        products.name AS product_name,
        COALESCE(vendors.name, '') AS vendor_name,
        purchases.units,
        purchases.cost,
        purchases.units * purchases.cost AS amount,
        purchases.notes,
        purchases.created_at
      FROM purchases
      INNER JOIN products ON products.id = purchases.product_id
      LEFT JOIN vendors ON vendors.id = COALESCE(purchases.vendor_id, products.vendor_id)
      ORDER BY purchases.purchase_date DESC, purchases.id DESC
    `).all();
  }

  listSales() {
    return this.db.prepare(`
      SELECT
        sales.id,
        sales.customer_id,
        sales.product_id,
        sales.invoice_number,
        sales.batch_number,
        sales.sale_date,
        customers.customer_code,
        customers.name AS customer_name,
        products.code AS product_code,
        products.name AS product_name,
        sales.stock_before_sale,
        sales.units,
        sales.units AS sale_units,
        sales.sell_price,
        sales.discount_percentage,
        sales.units * sales.sell_price AS gross_amount,
        (sales.units * sales.sell_price * sales.discount_percentage / 100.0) AS discount_amount,
        (sales.units * sales.sell_price * (1 - sales.discount_percentage / 100.0)) AS amount,
        sales.notes,
        sales.created_at
      FROM sales
      INNER JOIN customers ON customers.id = sales.customer_id
      INNER JOIN products ON products.id = sales.product_id
      ORDER BY sales.sale_date DESC, sales.id DESC
    `).all();
  }

  getInventoryBatchRows() {
    return this.db.prepare(`
      SELECT
        MIN(purchases.id) AS id,
        products.id AS product_id,
        products.code,
        products.name,
        purchases.batch_number,
        COALESCE(MAX(vendors.name), '') AS vendor_name,
        COALESCE(MAX(vendors.phone), '') AS vendor_phone,
        products.min_stock_level,
        products.selling_price,
        ROUND(COALESCE(SUM(purchases.units * purchases.cost) / NULLIF(SUM(purchases.units), 0), 0), 2) AS purchase_price,
        SUM(purchases.units) AS purchase_units,
        COALESCE(sales_totals.sale_units, 0) AS sale_units
      FROM purchases
      INNER JOIN products ON products.id = purchases.product_id
      LEFT JOIN vendors ON vendors.id = COALESCE(purchases.vendor_id, products.vendor_id)
      LEFT JOIN (
        SELECT
          product_id,
          batch_number,
          SUM(units) AS sale_units
        FROM sales
        GROUP BY product_id, batch_number
      ) AS sales_totals
        ON sales_totals.product_id = purchases.product_id
        AND sales_totals.batch_number = purchases.batch_number
      GROUP BY products.id, purchases.batch_number
      ORDER BY products.name COLLATE NOCASE ASC, purchases.batch_number COLLATE NOCASE ASC
    `).all().map((row) => ({
      ...row,
      id: row.id,
      product_id: row.product_id,
      code: row.code,
      name: row.name,
      batch_number: normalizeText(row.batch_number),
      vendor_name: normalizeText(row.vendor_name),
      vendor_phone: normalizeText(row.vendor_phone),
      min_stock_level: normalizeInteger(row.min_stock_level, 0),
      selling_price: normalizeNumber(row.selling_price, 0),
      purchase_price: normalizeNumber(row.purchase_price, 0),
      purchase_units: normalizeInteger(row.purchase_units, 0),
      sale_units: normalizeInteger(row.sale_units, 0)
    }));
  }

  listInventory() {
    const products = this.listProducts();
    const batchRows = this.getInventoryBatchRows();
    const productTotals = new Map(products.map((product) => [product.id, 0]));

    for (const row of batchRows) {
      const nextTotal = (productTotals.get(row.product_id) ?? 0) + (row.purchase_units - row.sale_units);
      productTotals.set(row.product_id, nextTotal);
    }

    const rows = [...batchRows];
    const coveredProducts = new Set(batchRows.map((row) => row.product_id));

    for (const product of products) {
      if (coveredProducts.has(product.id)) {
        continue;
      }

      rows.push({
        id: `inventory-${product.id}`,
        product_id: product.id,
        code: product.code,
        name: product.name,
        batch_number: "",
        vendor_name: product.vendor_name,
        vendor_phone: product.vendor_phone,
        min_stock_level: normalizeInteger(product.min_stock_level, 0),
        selling_price: normalizeNumber(product.selling_price, 0),
        purchase_price: normalizeNumber(product.purchase_price, 0),
        purchase_units: 0,
        sale_units: 0
      });
    }

    return rows
      .slice()
      .sort((left, right) => {
        const nameResult = String(left.name).localeCompare(String(right.name), "en", { sensitivity: "base" });
        if (nameResult !== 0) {
          return nameResult;
        }

        return String(left.batch_number || "").localeCompare(String(right.batch_number || ""), "en", { sensitivity: "base" });
      })
      .map((row) => {
        const balanceStock = row.purchase_units - row.sale_units;
        const productTotalStock = productTotals.get(row.product_id) ?? 0;
        const amount = balanceStock * row.purchase_price;
        const lowStock = productTotalStock < row.min_stock_level;

        return {
          ...row,
          batch_key: `${row.product_id}::${row.batch_number || "__none__"}`,
          balance_stock: balanceStock,
          product_total_stock: productTotalStock,
          amount,
          low_stock: lowStock,
          notification: lowStock ? row.vendor_phone || row.vendor_name : ""
        };
      });
  }

  getDashboardData() {
    const products = this.listProducts();
    const inventory = this.listInventory();
    const customerCount = this.getScalar("SELECT COUNT(*) FROM customers");
    const productCount = products.length;
    const purchaseAmount = this.getScalar("SELECT COALESCE(SUM(units * cost), 0) FROM purchases");
    const saleAmount = this.getScalar(`
      SELECT COALESCE(SUM(units * sell_price * (1 - discount_percentage / 100.0)), 0)
      FROM sales
    `);
    const stockAmount = inventory.reduce((total, item) => total + item.amount, 0);
    const productSummaries = new Map();

    for (const product of products) {
      productSummaries.set(product.id, {
        id: product.id,
        name: product.name,
        vendor_name: product.vendor_name,
        vendor_phone: product.vendor_phone,
        notification: product.vendor_phone || product.vendor_name || "",
        min_stock_level: normalizeInteger(product.min_stock_level, 0),
        balance_stock: 0,
        purchase_units: 0,
        sale_units: 0,
        amount: 0
      });
    }

    for (const item of inventory) {
      const summary = productSummaries.get(item.product_id);
      if (!summary) {
        continue;
      }

      summary.balance_stock += Number(item.balance_stock || 0);
      summary.purchase_units += Number(item.purchase_units || 0);
      summary.sale_units += Number(item.sale_units || 0);
      summary.amount += Number(item.amount || 0);

      if (!summary.vendor_name && item.vendor_name) {
        summary.vendor_name = item.vendor_name;
      }

      if (!summary.notification && item.notification) {
        summary.notification = item.notification;
      }
    }

    const summaries = Array.from(productSummaries.values()).map((item) => ({
      ...item,
      low_stock: item.balance_stock < item.min_stock_level,
      notification: item.balance_stock < item.min_stock_level
        ? item.notification || item.vendor_phone || item.vendor_name
        : ""
    }));

    const profitLoss = stockAmount + saleAmount - purchaseAmount;
    const lowStockItems = summaries.filter((item) => item.low_stock);
    const chartSource = summaries
      .slice()
      .sort((left, right) => right.balance_stock - left.balance_stock)
      .slice(0, 8);

    return {
      customerCount,
      productCount,
      purchaseAmount,
      saleAmount,
      stockAmount,
      profitLoss,
      lowStockCount: lowStockItems.length,
      lowStockItems: lowStockItems.slice(0, 8),
      chart: chartSource.map((item) => ({
        name: item.name,
        balanceStock: item.balance_stock,
        saleUnits: item.sale_units,
        purchaseUnits: item.purchase_units
      }))
    };
  }

  getBootstrapData() {
    return {
      dashboard: this.getDashboardData(),
      customers: this.listCustomers(),
      vendors: this.listVendors(),
      products: this.listProducts(),
      purchases: this.listPurchases(),
      sales: this.listSales(),
      inventory: this.listInventory()
    };
  }
}

module.exports = {
  InventoryDatabase
};
