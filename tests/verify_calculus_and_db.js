const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const E = require("../resources/app/src/renderer/calculus/mathEngine");
const A = require("../resources/app/src/renderer/calculus/inventoryAnalytics");
const Views = require("../resources/app/src/renderer/calculus/calculusViews");
const { InventoryDatabase } = require("../resources/app/src/main/database");

function approxEqual(actual, expected, tol = 1e-3, msg = "") {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${msg} expected ${expected} ± ${tol}, got ${actual}`
  );
}

console.log("1. Testing CLO1: Functions & Inverse Target Revenue...");
const m = E.buildInventoryModels({ F: 1200, a: 45, b: 0.25, p0: 180, k: 0.6, d0: 20, d1: 1.5 });
assert.equal(m.cost(0), 1200);
assert.equal(m.demand(10), 35);
approxEqual(m.demandInverse(35), 10, 1e-6, "Demand inverse");
const tr = E.solveTargetRevenueQuantity(180, 0.6, 8000);
assert.equal(tr.feasible, true);
for (const qRoot of tr.roots) {
  approxEqual(m.revenue(qRoot), 8000, 1e-4, "Target revenue root check");
}

console.log("2. Testing CLO2: Limits & Piecewise Continuity...");
const limC = E.analyzeLimitAtPoint(m.cost, 50);
assert.equal(limC.continuous, true);
approxEqual(limC.twoSidedLimit, m.cost(50), 1e-2);
assert.equal(E.inventoryAlertPiecewise(50, 50), 1);
assert.equal(E.inventoryAlertPiecewise(51, 50), 0);
const limAlert = E.analyzeLimitAtPoint((i) => E.inventoryAlertPiecewise(i, 50), 50);
assert.equal(limAlert.leftLimit, 1);
assert.equal(limAlert.rightLimit, 0);
assert.equal(limAlert.limitExists, false);
assert.equal(limAlert.continuous, false);

console.log("3. Testing CLO3: Derivatives, Tangents/Normals, Linear Approx, Implicit...");
approxEqual(m.marginalCost(25), E.numericalDerivative(m.cost, 25), 1e-4, "MC vs numDeriv");
approxEqual(m.marginalRevenue(25), E.numericalDerivative(m.revenue, 25), 1e-4, "MR vs numDeriv");
approxEqual(m.marginalProfit(25), E.numericalDerivative(m.profit, 25), 1e-4, "MP vs numDeriv");

// Horizontal tangent at profit vertex
const pOpt = E.optimizeProfit(m.params);
const tnVert = E.tangentAndNormal(m.profit, m.marginalProfit, pOpt.qStar, pOpt.qStar + 2);
assert.equal(tnVert.isHorizontal, true);
assert.ok(tnVert.normalEquation.includes("vertical normal"));

// Implicit differentiation dq/dp check against finite difference
const imp0 = E.analyzeImplicitBudget(100, 0.5, 5000);
const imp1 = E.analyzeImplicitBudget(100.01, 0.5, 5000);
assert.equal(imp0.valid, true);
approxEqual(imp0.residual, 0, 1e-6, "Budget constraint residual");
approxEqual(imp0.dqdp, (imp1.q - imp0.q) / 0.01, 1e-3, "Implicit dq/dp vs finite diff");

console.log("4. Testing CLO4: EOQ, Profit Max, Rolle's & MVT...");
const eoq = E.calculateEOQ(1200, 150, 12);
assert.equal(eoq.valid, true);
approxEqual(eoq.qStar, Math.sqrt((2 * 1200 * 150) / 12), 1e-6, "EOQ Q*");
approxEqual(eoq.firstDerivAtQStar, 0, 1e-6, "EOQ TC'(Q*) = 0");
assert.equal(eoq.isMinimum, true);

assert.equal(pOpt.valid, true);
approxEqual(m.marginalProfit(pOpt.qStar), 0, 1e-6, "Profit π'(q*) = 0");
assert.equal(pOpt.isMaximum, true);

// Rolle's on symmetric interval around pOpt.qStar
const thmRolle = E.analyzeRolleAndMVT(m.profit, m.marginalProfit, m.secondProfit, pOpt.qStar - 20, pOpt.qStar + 20);
assert.equal(thmRolle.rolleConditionMet, true);
approxEqual(thmRolle.rolleC, pOpt.qStar, 1e-3, "Rolle's c");
const thmMvt = E.analyzeRolleAndMVT(m.cost, m.marginalCost, m.secondCost, 10, 50);
approxEqual(m.marginalCost(thmMvt.mvtC), thmMvt.avgSlope, 1e-3, "MVT f'(c) = avgSlope");

console.log("5. Testing CLO5: Integration, Techniques & Riemann Convergence...");
const exactInt = E.integrateLinearDemand(20, 1.5, 0, 12).definiteValue;
approxEqual(exactInt, 20 * 12 + 0.5 * 1.5 * 144, 1e-6, "FTC linear demand");
const r8 = E.riemannSumsFunction(m.demand, 0, 12, 8, exactInt);
const r64 = E.riemannSumsFunction(m.demand, 0, 12, 64, exactInt);
assert.ok(r64.errors.left < r8.errors.left, "Left Riemann sum converges as n increases");
approxEqual(r8.midpoint, exactInt, 1e-4, "Midpoint exact for linear function");
approxEqual(r8.trapezoidal, exactInt, 1e-4, "Trapezoidal exact for linear function");

// Techniques vs numerical Riemann(n=200)
const sub = E.integrationBySubstitution(2, 1, 3, 0, 2);
const subNum = E.riemannSumsFunction((t) => Math.pow(2 * t + 1, 3), 0, 2, 200);
approxEqual(sub.definite, subNum.midpoint, 1e-2, "Substitution vs numerical");

const parts = E.integrationByParts(10, 2, 0, 5);
const partsNum = E.riemannSumsFunction((t) => t * (10 + 2 * t), 0, 5, 200);
approxEqual(parts.definite, partsNum.midpoint, 1e-2, "By Parts vs numerical");

const pf = E.integrationByPartialFractions(100, 1, 2, 0, 4);
const pfNum = E.riemannSumsFunction((t) => 100 / ((t + 1) * (t + 2)), 0, 4, 200);
approxEqual(pf.definite, pfNum.midpoint, 1e-2, "Partial Fractions vs numerical");

console.log("6. Testing All 9 Calculus Views Rendering & Existing SQLite Database...");
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ims-calc-test-"));
const dbPath = path.join(tmpDir, "test.db");
const backupPath = path.join(tmpDir, "backup.db");
const db = new InventoryDatabase(dbPath);

try {
  const boot1 = db.getBootstrapData();
  assert.ok(boot1.products.length > 0, "Seeded products exist");
  assert.ok(boot1.vendors.length > 0, "Seeded vendors exist");

  db.saveCustomer({ customer_code: "C-TEST", name: "Test Pharmacy", address: "Lahore", phone: "03001234567" });
  const cust = db.getBootstrapData().customers.find((c) => c.customer_code === "C-TEST");
  assert.ok(cust, "Customer saved");
  const prod = boot1.products[0];
  db.createPurchaseInvoice({
    vendor_id: boot1.vendors[0].id,
    purchase_date: "2026-12-01",
    notes: "Test batch",
    items: [{ product_id: prod.id, batch_number: "B-101", units: 120, cost: prod.purchase_price || 100 }]
  });
  db.createSaleInvoice({
    customer_id: cust.id,
    sale_date: "2026-12-02",
    notes: "Test sale",
    items: [{ product_id: prod.id, batch_number: "B-101", units: 20, sell_price: prod.selling_price || 150, discount_percentage: 5 }]
  });

  const boot2 = db.getBootstrapData();
  const invRow = boot2.inventory.find((r) => r.product_id === prod.id && r.batch_number === "B-101");
  assert.ok(invRow, "Batch inventory row created");
  assert.equal(invRow.balance_stock, 100, "Batch stock deducted accurately (120 - 20 = 100)");

  db.backupTo(backupPath);
  assert.ok(fs.existsSync(backupPath), "SQLite backup file created");
  const snap = db.exportDataSnapshot();
  db.importDataSnapshot(snap);
  assert.equal(db.getBootstrapData().sales.length, boot2.sales.length, "JSON snapshot import preserves sales");

  // Render all 9 views
  const calcState = Views.createDefaultCalcState();
  calcState.productId = String(prod.id);
  const viewIds = [
    "calc-dashboard",
    "calc-functions-limits",
    "calc-differentiation",
    "calc-tangents",
    "calc-optimization",
    "calc-theorems",
    "calc-integration",
    "calc-riemann",
    "calc-learning"
  ];
  for (const vid of viewIds) {
    const html = Views.renderCalculusView(vid, boot2, calcState);
    assert.ok(html && html.length > 200, `View ${vid} rendered HTML`);
    if (vid !== "calc-learning") {
      assert.ok(html.includes("<svg"), `View ${vid} includes SVG chart`);
      if (vid !== "calc-dashboard") {
        assert.ok(html.includes("MATHEMATICAL WORKING"), `View ${vid} includes MATHEMATICAL WORKING`);
      }
    }
  }
} finally {
  db.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log("ALL CALCULUS & INVENTORY DATABASE VERIFICATION TESTS PASSED!");
