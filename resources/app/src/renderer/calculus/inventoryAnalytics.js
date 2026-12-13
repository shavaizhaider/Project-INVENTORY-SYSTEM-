(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.InventoryAnalytics = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function buildProductSalesSeries(sales, productId, dateFrom = "", dateTo = "") {
    const filtered = (sales || []).filter((s) => {
      if (productId && String(s.product_id) !== String(productId)) return false;
      const d = String(s.sale_date || "");
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });

    const byDate = new Map();
    for (const s of filtered) {
      const date = String(s.sale_date || "").slice(0, 10);
      if (!date) continue;
      const units = Number(s.units || 0);
      const price = Number(s.sell_price || 0);
      const disc = Number(s.discount_percentage || 0);
      const net = units * price * (1 - disc / 100);
      const prev = byDate.get(date) || { date, units: 0, revenue: 0 };
      prev.units += units;
      prev.revenue += net;
      byDate.set(date, prev);
    }

    const sorted = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
    let cumulative = 0;
    return sorted.map((row, idx) => {
      cumulative += row.units;
      return {
        dayIndex: idx,
        date: row.date,
        units: row.units,
        revenue: row.revenue,
        cumulativeUnits: cumulative
      };
    });
  }

  function estimateLinearDemandFromSeries(series) {
    if (!series || series.length === 0) {
      return {
        hasData: false,
        d0: 20,
        d1: 1.5,
        avgDailyDemand: 20,
        totalUnits: 0,
        daysCount: 0,
        sourceLabel: "Default Theoretical Parameters (no historical sales for selection)"
      };
    }

    const totalUnits = series.reduce((sum, r) => sum + r.units, 0);
    const n = series.length;
    const avgDailyDemand = totalUnits / n;

    if (n === 1) {
      return {
        hasData: true,
        d0: series[0].units,
        d1: 0,
        avgDailyDemand,
        totalUnits,
        daysCount: 1,
        sourceLabel: "Estimated from 1 historical sale day (constant rate)"
      };
    }

    // OLS regression: units = d0 + d1 * t
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    for (let i = 0; i < n; i += 1) {
      const x = series[i].dayIndex;
      const y = series[i].units;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumXX += x * x;
    }
    const denom = n * sumXX - sumX * sumX;
    const d1 = Math.abs(denom) > 1e-9 ? (n * sumXY - sumX * sumY) / denom : 0;
    const d0 = (sumY - d1 * sumX) / n;

    return {
      hasData: true,
      d0,
      d1,
      avgDailyDemand,
      totalUnits,
      daysCount: n,
      sourceLabel: `Estimated via OLS from ${n} historical sales days`
    };
  }

  function getProductSnapshot(state, productId) {
    const products = state?.products || [];
    const inventory = state?.inventory || [];
    const product = products.find((p) => String(p.id) === String(productId)) || products[0] || null;
    if (!product) {
      return {
        product: null,
        currentStock: 0,
        minStockLevel: 50,
        purchasePrice: 100,
        sellingPrice: 180
      };
    }
    const batches = inventory.filter((row) => String(row.product_id) === String(product.id));
    const currentStock = batches.reduce((sum, row) => sum + Number(row.balance_stock || 0), 0);
    return {
      product,
      currentStock,
      minStockLevel: Number(product.min_stock_level || 50),
      purchasePrice: Number(product.purchase_price || 0),
      sellingPrice: Number(product.selling_price || 0)
    };
  }

  return {
    buildProductSalesSeries,
    estimateLinearDemandFromSeries,
    getProductSnapshot
  };
});
