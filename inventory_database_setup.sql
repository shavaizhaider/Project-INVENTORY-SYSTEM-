-- Inventory Management System
-- SQLite database setup and reference script
-- Compatible with the packaged desktop application schema
--
-- The desktop application creates and manages its own database automatically.
-- This script is included for database review, manual setup, migration, and reporting.

PRAGMA foreign_keys = ON;

BEGIN TRANSACTION;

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
  purchase_price REAL NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
  selling_price REAL NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  vendor_id INTEGER REFERENCES vendors(id) ON DELETE SET NULL,
  min_stock_level INTEGER NOT NULL DEFAULT 50 CHECK (min_stock_level >= 0),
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
  units INTEGER NOT NULL CHECK (units > 0),
  cost REAL NOT NULL CHECK (cost >= 0),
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
  units INTEGER NOT NULL CHECK (units > 0),
  sell_price REAL NOT NULL CHECK (sell_price >= 0),
  discount_percentage REAL NOT NULL DEFAULT 0 CHECK (discount_percentage BETWEEN 0 AND 100),
  stock_before_sale INTEGER NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_products_vendor_id
  ON products(vendor_id);

CREATE INDEX IF NOT EXISTS idx_purchases_product_id
  ON purchases(product_id);

CREATE INDEX IF NOT EXISTS idx_purchases_product_batch
  ON purchases(product_id, batch_number);

CREATE INDEX IF NOT EXISTS idx_purchases_invoice_number
  ON purchases(invoice_number);

CREATE INDEX IF NOT EXISTS idx_sales_product_id
  ON sales(product_id);

CREATE INDEX IF NOT EXISTS idx_sales_customer_id
  ON sales(customer_id);

CREATE INDEX IF NOT EXISTS idx_sales_product_batch
  ON sales(product_id, batch_number);

CREATE INDEX IF NOT EXISTS idx_sales_invoice_number
  ON sales(invoice_number);

-- Batch-wise live stock used by the inventory screen.
CREATE VIEW IF NOT EXISTS inventory_batch_stock AS
SELECT
  p.id AS product_id,
  p.code AS product_code,
  p.name AS product_name,
  purchase_totals.batch_number,
  COALESCE(purchase_totals.purchase_units, 0) AS purchase_units,
  COALESCE(sale_totals.sale_units, 0) AS sale_units,
  COALESCE(purchase_totals.purchase_units, 0) - COALESCE(sale_totals.sale_units, 0) AS balance_stock,
  ROUND(COALESCE(purchase_totals.average_cost, p.purchase_price, 0), 2) AS average_cost,
  ROUND(
    (COALESCE(purchase_totals.purchase_units, 0) - COALESCE(sale_totals.sale_units, 0))
    * COALESCE(purchase_totals.average_cost, p.purchase_price, 0),
    2
  ) AS stock_value,
  p.min_stock_level,
  CASE
    WHEN (
      COALESCE((SELECT SUM(pu.units) FROM purchases pu WHERE pu.product_id = p.id), 0)
      - COALESCE((SELECT SUM(sa.units) FROM sales sa WHERE sa.product_id = p.id), 0)
    ) < p.min_stock_level THEN 1
    ELSE 0
  END AS low_stock
FROM products p
INNER JOIN (
  SELECT
    product_id,
    batch_number,
    SUM(units) AS purchase_units,
    SUM(units * cost) / NULLIF(SUM(units), 0) AS average_cost
  FROM purchases
  GROUP BY product_id, batch_number
) AS purchase_totals ON purchase_totals.product_id = p.id
LEFT JOIN (
  SELECT product_id, batch_number, SUM(units) AS sale_units
  FROM sales
  GROUP BY product_id, batch_number
) AS sale_totals
  ON sale_totals.product_id = purchase_totals.product_id
  AND sale_totals.batch_number = purchase_totals.batch_number;

-- Purchase receipt lines grouped by invoice number.
CREATE VIEW IF NOT EXISTS purchase_receipt_lines AS
SELECT
  pu.invoice_number,
  pu.purchase_date,
  COALESCE(v.name, '') AS vendor_name,
  COALESCE(v.phone, '') AS vendor_phone,
  p.code AS product_code,
  p.name AS product_name,
  pu.batch_number,
  pu.units,
  pu.cost AS unit_cost,
  ROUND(pu.units * pu.cost, 2) AS line_amount,
  pu.notes
FROM purchases pu
INNER JOIN products p ON p.id = pu.product_id
LEFT JOIN vendors v ON v.id = COALESCE(pu.vendor_id, p.vendor_id);

-- Sales receipt lines grouped by invoice number.
CREATE VIEW IF NOT EXISTS sales_receipt_lines AS
SELECT
  s.invoice_number,
  s.sale_date,
  c.customer_code,
  c.name AS customer_name,
  c.address AS customer_address,
  c.phone AS customer_phone,
  p.code AS product_code,
  p.name AS product_name,
  s.batch_number,
  s.units,
  s.sell_price AS unit_price,
  s.discount_percentage,
  ROUND(s.units * s.sell_price, 2) AS gross_amount,
  ROUND(s.units * s.sell_price * s.discount_percentage / 100.0, 2) AS discount_amount,
  ROUND(s.units * s.sell_price * (1 - s.discount_percentage / 100.0), 2) AS net_amount,
  s.notes
FROM sales s
INNER JOIN customers c ON c.id = s.customer_id
INNER JOIN products p ON p.id = s.product_id;

COMMIT;

-- ---------------------------------------------------------------------------
-- Optional starter data examples. Remove the leading "--" to use them.
-- ---------------------------------------------------------------------------
-- INSERT OR IGNORE INTO vendors (name, phone)
-- VALUES ('Sample Supplier', '0300-0000000');
--
-- INSERT OR IGNORE INTO products
--   (code, name, batch_number, purchase_price, selling_price, vendor_id, min_stock_level)
-- SELECT
--   'P001', 'Sample Product', 'OPENING-001', 100, 150, id, 10
-- FROM vendors
-- WHERE name = 'Sample Supplier';
--
-- INSERT OR IGNORE INTO customers (customer_code, name, address, phone)
-- VALUES ('C001', 'Sample Customer', 'Lahore', '0300-0000000');
--
-- INSERT INTO purchases
--   (product_id, vendor_id, invoice_number, batch_number, purchase_date, units, cost, notes)
-- SELECT
--   p.id, p.vendor_id, 'PUR-00001', 'OPENING-001', DATE('now'), 100, 100, 'Opening stock'
-- FROM products p
-- WHERE p.code = 'P001';

-- Useful receipt queries:
-- SELECT * FROM purchase_receipt_lines WHERE invoice_number = 'PUR-00001';
-- SELECT * FROM sales_receipt_lines WHERE invoice_number = 'SAL-00001';
-- SELECT * FROM inventory_batch_stock ORDER BY product_name, batch_number;
