# Inventory Management System

An offline desktop Inventory Management System built with Electron and SQLite. It manages products, vendors, customers, purchases, sales, batch-wise stock, receipts, reports, backups, and data import/export.

## Features

- Customer, vendor, and product management
- Multi-item purchase and sales invoices
- Batch-wise stock tracking and available-stock validation
- Low-stock notifications and dashboard KPIs
- Product and client transaction reports
- Printable receipts and PDF report export
- SQLite database backup and JSON import/export
- Offline SVG-based dashboard analytics using actual sales history

## Calculus Insights

The dashboard includes two compact, data-driven analytics cards:

- **Rate of Change:** Calculates numerical first derivatives from actual daily sales data. Interior points use a central difference; endpoints use forward or backward differences. The graph shows the selected point, slope in units/day, and its tangent line.
- **Accumulated Sales:** Calculates a definite integral over a chosen date interval with the Trapezoidal Rule. The graph shades the exact trapezoids used in the calculation and shows the estimated area in unit-days alongside actual posted units.

If fewer than two sales dates exist, the dashboard displays an empty state instead of using sample data.

## Project Structure

```text
resources/app/
  main.js                       Electron main process and IPC handlers
  preload.js                    Secure renderer API bridge
  src/main/database.js          SQLite schema, validation, and inventory logic
  src/renderer/app.js           User interface behavior and views
  src/renderer/calculus/        Sales analytics and offline SVG renderer
tests/
  verify_inventory_and_insights.js
```

## Run from Source

1. Install a compatible Electron runtime locally.
2. Open a terminal in `resources/app`.
3. Run:

```powershell
.\node_modules\electron\dist\electron.exe .
```

> On managed Windows devices, Device Guard or organization policy may block Electron. In that case, use an approved Electron build or ask your administrator to allow it.

## Testing

Run the verification suite from the project root:

```powershell
node tests\verify_inventory_and_insights.js
```

The test suite checks inventory operations, backup/import, grouped historical sales data, numerical differentiation, and Trapezoidal Rule integration.

## Data Safety

The live SQLite database is created in the signed-in Windows user's application-data directory. Use the **Backup DB** action regularly before importing data or moving the application to another computer.

