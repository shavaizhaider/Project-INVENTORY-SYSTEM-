(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalculusViews = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function esc(val) {
    return String(val ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function createDefaultCalcState() {
    return {
      productId: "",
      dateFrom: "",
      dateTo: "",
      useHistoricalDemand: true,
      // Shared economic parameters
      F: 1200,
      a: 45,
      b: 0.25,
      p0: 180,
      k: 0.6,
      d0: 20,
      d1: 1.5,
      // EOQ parameters
      eoqD: 1200,
      eoqS: 150,
      eoqH: 12,
      // Module A & B
      fnType: "cost",
      targetRevenue: 8000,
      limitPoint: 50,
      reorderThreshold: 50,
      // Module C & E
      diffFnType: "cost",
      diffX: 25,
      budgetB: 5000,
      budgetP: 100,
      budgetH: 0.5,
      // Module D
      tanFnType: "profit",
      tanA: 40,
      tanDelta: 5,
      // Module F
      optTab: "eoq",
      // Module G
      thmFnType: "profit",
      thmA: 10,
      thmB: 100,
      // Module H, I, K
      intT1: 0,
      intT2: 14,
      subM: 2,
      subC: 1,
      subP: 3,
      partsAlpha: 10,
      partsBeta: 2,
      pfK: 100,
      pfR1: 1,
      pfR2: 2,
      // Module J
      riemannSource: "model", // "model" | "historical"
      riemannMethod: "midpoint", // "left" | "right" | "midpoint" | "trapezoidal"
      riemannN: 8,
      riemannA: 0,
      riemannB: 12
    };
  }

  function renderMathWorking(config) {
    const stepsHtml = (config.steps || [])
      .map((step, idx) => `<li><span class="mw-step-num">${idx + 1}.</span> <span>${step}</span></li>`)
      .join("");

    return `
      <section class="panel math-working-panel">
        <div class="panel-header">
          <div>
            <span class="mw-eyebrow">CLO Step-by-Step Derivation</span>
            <h3 class="panel-title">MATHEMATICAL WORKING</h3>
          </div>
          ${config.cloTag ? `<span class="status-badge status-good">${esc(config.cloTag)}</span>` : ""}
        </div>

        <div class="mw-grid">
          <div class="mw-block">
            <h4>1. Given Information</h4>
            <p>${config.given}</p>
          </div>
          <div class="mw-block">
            <h4>2. Definition of Variables</h4>
            <p>${config.variables}</p>
          </div>
          <div class="mw-block">
            <h4>3. Original Function</h4>
            <div class="mw-formula">${config.originalFunction}</div>
          </div>
          <div class="mw-block">
            <h4>4. Mathematical Operation</h4>
            <p>${config.operation}</p>
          </div>
        </div>

        <div class="mw-steps-box">
          <h4>5. Step-by-Step Solution</h4>
          <ol class="mw-steps-list">${stepsHtml}</ol>
        </div>

        <div class="mw-footer-grid">
          <div class="mw-answer-box">
            <h4>6. Final Answer</h4>
            <div class="mw-final-value">${config.finalAnswer}</div>
          </div>
          <div class="mw-graph-note-box">
            <h4>7. Graphical Representation</h4>
            <p>${config.graphNote}</p>
          </div>
          <div class="mw-interp-box">
            <h4>8. Practical Business Interpretation</h4>
            <p>${config.interpretation}</p>
          </div>
        </div>
      </section>
    `;
  }

  function renderProductSelectorBar(state, calcState, options = {}) {
    const products = state.products || [];
    const optionsHtml = products
      .map((p) => `<option value="${esc(p.id)}" ${String(p.id) === String(calcState.productId) ? "selected" : ""}>${esc(p.code)} - ${esc(p.name)}</option>`)
      .join("");

    return `
      <section class="panel calc-toolbar-panel">
        <div class="calc-toolbar-grid">
          <label class="calc-field">
            <span>Product Context</span>
            <select data-calc-field="productId">
              ${optionsHtml || `<option value="">No products available</option>`}
            </select>
          </label>
          ${options.showDates ? `
            <label class="calc-field">
              <span>Date From</span>
              <input type="date" data-calc-field="dateFrom" value="${esc(calcState.dateFrom)}" />
            </label>
            <label class="calc-field">
              <span>Date To</span>
              <input type="date" data-calc-field="dateTo" value="${esc(calcState.dateTo)}" />
            </label>
          ` : ""}
          ${options.showHistoricalToggle ? `
            <label class="calc-field calc-checkbox-field">
              <span>Demand Source</span>
              <div class="calc-toggle-row">
                <input type="checkbox" data-calc-field="useHistoricalDemand" ${calcState.useHistoricalDemand ? "checked" : ""} />
                <span>Estimate D(t) from historical sales</span>
              </div>
            </label>
          ` : ""}
          <div class="calc-toolbar-actions">
            <button type="button" class="ghost-button" data-action="calc-sync-product">Sync Product Prices</button>
          </div>
        </div>
      </section>
    `;
  }

  function resolveDemandAndModels(state, calcState, E, A) {
    const snapshot = A.getProductSnapshot(state, calcState.productId);
    const series = A.buildProductSalesSeries(state.sales, snapshot.product?.id, calcState.dateFrom, calcState.dateTo);
    const est = A.estimateLinearDemandFromSeries(series);

    const d0 = calcState.useHistoricalDemand && est.hasData ? est.d0 : E.safeNum(calcState.d0, 20);
    const d1 = calcState.useHistoricalDemand && est.hasData ? est.d1 : E.safeNum(calcState.d1, 1.5);
    const modelSource = calcState.useHistoricalDemand && est.hasData
      ? `Historical Estimate (${est.sourceLabel})`
      : "User-Defined Mathematical Model";

    const models = E.buildInventoryModels({
      F: calcState.F,
      a: calcState.a,
      b: calcState.b,
      p0: calcState.p0,
      k: calcState.k,
      d0,
      d1
    });

    return { snapshot, series, est, models, modelSource, d0, d1 };
  }

  // 1. CALCULUS DASHBOARD
  function renderCalculusDashboard(state, calcState, E, A, C) {
    const { snapshot, series, est, models, modelSource, d0, d1 } = resolveDemandAndModels(state, calcState, E, A);
    const eoq = E.calculateEOQ(calcState.eoqD, calcState.eoqS, calcState.eoqH);
    const profitOpt = E.optimizeProfit(models.params);

    const avgDaily = est.hasData ? est.avgDailyDemand : Math.max(0.1, d0);
    const depletionDays = avgDaily > 0 ? snapshot.currentStock / avgDaily : Infinity;

    const kpis = `
      <section class="metrics-grid calc-kpi-grid">
        <article class="metric-card metric-accent-navy"><p>Products Analyzed</p><strong>${E.fmt(state.products.length, 0)}</strong></article>
        <article class="metric-card metric-accent-green"><p>Avg Daily Demand</p><strong>${E.fmt(avgDaily, 2)} units/day</strong></article>
        <article class="metric-card metric-accent-orange"><p>Historical Sales Qty</p><strong>${E.fmt(est.totalUnits, 0)} units</strong></article>
        <article class="metric-card metric-accent-red"><p>Est. Stock Depletion</p><strong>${Number.isFinite(depletionDays) ? `${E.fmt(depletionDays, 1)} days` : "N/A"}</strong></article>
        <article class="metric-card metric-accent-purple"><p>Optimal Order Qty (Q*)</p><strong>${eoq.valid ? `${E.fmt(eoq.qStar, 1)} units` : "Invalid"}</strong></article>
        <article class="metric-card metric-accent-yellow"><p>Min Inventory Cost</p><strong>${eoq.valid ? `PKR ${E.fmt(eoq.totalCost, 2)}` : "N/A"}</strong></article>
      </section>
    `;

    // Chart 1: Demand over time
    const tMax = Math.max(10, series.length > 1 ? series.length - 1 : 14);
    const ts = E.linspace(0, tMax, 40);
    const demandTrendPts = ts.map((t) => ({ x: t, y: Math.max(0, models.demand(t)) }));
    const histDemandPts = series.map((r) => ({ x: r.dayIndex, y: r.units }));
    const chartDemand = C.renderPlot({
      title: "Demand Over Time",
      xLabel: "Time t (days)",
      yLabel: "Units / day",
      series: [
        ...(histDemandPts.length ? [{ name: "Historical Sales", color: "#db7a1d", points: histDemandPts }] : []),
        { name: "D(t) = d₀ + d₁t", color: "#1f4b84", dash: histDemandPts.length ? "5,4" : "", points: demandTrendPts }
      ]
    });

    // Chart 2: Cumulative Demand
    const integ = E.integrateLinearDemand(d0, d1, 0, tMax);
    const cumModelPts = ts.map((t) => ({ x: t, y: Math.max(0, integ.antideriv(t)) }));
    const cumHistPts = series.map((r) => ({ x: r.dayIndex, y: r.cumulativeUnits }));
    const chartCumulative = C.renderPlot({
      title: "Cumulative Demand",
      xLabel: "Time t (days)",
      yLabel: "Cumulative Units",
      series: [
        ...(cumHistPts.length ? [{ name: "Actual Cumulative", color: "#4f8a3d", points: cumHistPts }] : []),
        { name: "∫D(t)dt", color: "#1f4b84", points: cumModelPts }
      ]
    });

    // Chart 3: Cost & Marginal Cost
    const qMax = Math.max(60, Math.round((profitOpt.valid ? profitOpt.qStar : 50) * 1.8));
    const qs = E.linspace(0, qMax, 50);
    const chartCost = C.renderPlot({
      title: "Cost & Marginal Cost",
      xLabel: "Quantity q",
      yLabel: "PKR",
      series: [
        { name: "C(q) Total Cost", color: "#1f4b84", points: qs.map((q) => ({ x: q, y: models.cost(q) })) },
        { name: "MC(q) = C'(q)", color: "#bf3732", points: qs.map((q) => ({ x: q, y: models.marginalCost(q) })) }
      ]
    });

    // Chart 4: Revenue & Marginal Revenue
    const chartRevenue = C.renderPlot({
      title: "Revenue & Marginal Revenue",
      xLabel: "Quantity q",
      yLabel: "PKR",
      series: [
        { name: "R(q) Total Revenue", color: "#4f8a3d", points: qs.map((q) => ({ x: q, y: models.revenue(q) })) },
        { name: "MR(q) = R'(q)", color: "#6d4cb3", points: qs.map((q) => ({ x: q, y: models.marginalRevenue(q) })) }
      ]
    });

    // Chart 5: Profit Optimization
    const chartProfit = C.renderPlot({
      title: "Profit Optimization",
      xLabel: "Quantity q",
      yLabel: "Profit π(q)",
      series: [
        { name: "π(q) = R(q) - C(q)", color: "#6d4cb3", points: qs.map((q) => ({ x: q, y: models.profit(q) })) }
      ],
      vLines: profitOpt.valid ? [{ x: profitOpt.qStar, color: "#bf3732", label: `q* = ${E.fmt(profitOpt.qStar, 1)}` }] : [],
      markers: profitOpt.valid ? [{ x: profitOpt.qStar, y: profitOpt.maxProfit, color: "#bf3732", label: `Max π = ${E.fmt(profitOpt.maxProfit, 0)}` }] : []
    });

    // Chart 6: Inventory Depletion
    const I0 = Math.max(snapshot.currentStock, 100);
    const chartDepletion = C.renderPlot({
      title: "Inventory Depletion",
      xLabel: "Time t (days)",
      yLabel: "Stock I(t)",
      series: [
        {
          name: "I(t) = I₀ - ∫D(t)dt",
          color: "#db7a1d",
          points: ts.map((t) => ({ x: t, y: Math.max(0, I0 - integ.antideriv(t)) }))
        }
      ],
      hLines: [{ y: snapshot.minStockLevel, color: "#bf3732", dash: "4,4", label: `Reorder R=${snapshot.minStockLevel}` }]
    });

    // Chart 7: Area Under Demand Curve
    const t1 = Math.max(0, Math.min(tMax, E.safeNum(calcState.intT1, 0)));
    const t2 = Math.max(t1 + 1, Math.min(tMax, E.safeNum(calcState.intT2, Math.min(10, tMax))));
    const areaTs = E.linspace(t1, t2, 30);
    const areaVal = E.integrateLinearDemand(d0, d1, t1, t2).definiteValue;
    const chartArea = C.renderPlot({
      title: "Area Under Demand Curve",
      xLabel: "Time t",
      yLabel: "D(t)",
      series: [
        { name: "D(t)", color: "#1f4b84", points: ts.map((t) => ({ x: t, y: Math.max(0, models.demand(t)) })) },
        {
          name: `∫[${E.fmt(t1, 0)},${E.fmt(t2, 0)}] D(t)dt = ${E.fmt(areaVal, 1)}`,
          color: "#4f8a3d",
          shadedToZero: true,
          fillColor: "rgba(79,138,61,0.22)",
          points: areaTs.map((t) => ({ x: t, y: Math.max(0, models.demand(t)) }))
        }
      ]
    });

    return `
      <div class="calc-view-stack">
        ${renderProductSelectorBar(state, calcState, { showDates: true, showHistoricalToggle: true })}
        <div class="calc-source-banner">
          <span class="status-badge ${est.hasData && calcState.useHistoricalDemand ? "status-good" : "status-low"}">${esc(modelSource)}</span>
          <span>Selected Product: <strong>${esc(snapshot.product?.name || "N/A")}</strong> (Current Stock: <strong>${E.fmt(snapshot.currentStock, 0)}</strong> units, Price: <strong>PKR ${E.fmt(snapshot.sellingPrice, 2)}</strong>)</span>
        </div>
        ${kpis}
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Shared Mathematical Parameters</h3>
              <p class="panel-subtitle">Adjust parameters below — all 7 analytical charts and KPIs update immediately.</p>
            </div>
            <span class="status-badge status-good">Profit Max: q* = ${profitOpt.valid ? E.fmt(profitOpt.qStar, 1) : "N/A"}</span>
          </div>
          <div class="calc-params-grid">
            <label class="calc-field"><span>Fixed Cost F</span><input type="number" step="50" data-calc-field="F" value="${esc(calcState.F)}" /></label>
            <label class="calc-field"><span>Linear Cost a</span><input type="number" step="1" data-calc-field="a" value="${esc(calcState.a)}" /></label>
            <label class="calc-field"><span>Quad Cost b</span><input type="number" step="0.05" data-calc-field="b" value="${esc(calcState.b)}" /></label>
            <label class="calc-field"><span>Base Price p₀</span><input type="number" step="5" data-calc-field="p0" value="${esc(calcState.p0)}" /></label>
            <label class="calc-field"><span>Price Slope k</span><input type="number" step="0.05" data-calc-field="k" value="${esc(calcState.k)}" /></label>
            <label class="calc-field"><span>EOQ Demand D</span><input type="number" step="50" data-calc-field="eoqD" value="${esc(calcState.eoqD)}" /></label>
            <label class="calc-field"><span>Order Cost S</span><input type="number" step="10" data-calc-field="eoqS" value="${esc(calcState.eoqS)}" /></label>
            <label class="calc-field"><span>Holding Cost H</span><input type="number" step="1" data-calc-field="eoqH" value="${esc(calcState.eoqH)}" /></label>
          </div>
        </section>

        <section class="calc-charts-grid">
          <article class="panel"><h3 class="panel-title">1. Demand Over Time</h3>${chartDemand}</article>
          <article class="panel"><h3 class="panel-title">2. Cumulative Demand</h3>${chartCumulative}</article>
          <article class="panel"><h3 class="panel-title">3. Cost & Marginal Cost</h3>${chartCost}</article>
          <article class="panel"><h3 class="panel-title">4. Revenue & Marginal Revenue</h3>${chartRevenue}</article>
          <article class="panel"><h3 class="panel-title">5. Profit Optimization</h3>${chartProfit}</article>
          <article class="panel"><h3 class="panel-title">6. Inventory Depletion</h3>${chartDepletion}</article>
          <article class="panel calc-chart-wide"><h3 class="panel-title">7. Area Under the Demand Curve</h3>${chartArea}</article>
        </section>
      </div>
    `;
  }

  // 2. FUNCTIONS, LIMITS & CONTINUITY (CLO1 + CLO2)
  function renderFunctionsLimitsView(state, calcState, E, A, C) {
    const { snapshot, models, modelSource, d0, d1 } = resolveDemandAndModels(state, calcState, E, A);
    const fnType = calcState.fnType || "cost";
    const fnMap = {
      demand: {
        name: "Linear Demand D(t)",
        expr: `D(t) = ${E.fmt(d0)} ${E.fmtSigned(d1)}t`,
        domain: "t ∈ [0, ∞) (non-negative days)",
        range: d1 >= 0 ? `[${E.fmt(d0)}, ∞)` : `[0, ${E.fmt(d0)}]`,
        type: "Linear Function",
        fn: models.demand,
        xLabel: "Time t (days)",
        yLabel: "Demand D(t)",
        xMax: 30
      },
      cost: {
        name: "Quadratic Cost C(q)",
        expr: `C(q) = ${E.fmt(models.params.F)} + ${E.fmt(models.params.a)}q + ${E.fmt(models.params.b)}q²`,
        domain: "q ∈ [0, ∞) (order quantity)",
        range: `[${E.fmt(models.params.F)}, ∞)`,
        type: "Quadratic Polynomial",
        fn: models.cost,
        xLabel: "Quantity q",
        yLabel: "Cost C(q)",
        xMax: 120
      },
      revenue: {
        name: "Revenue R(q) = q·P(q)",
        expr: `R(q) = ${E.fmt(models.params.p0)}q - ${E.fmt(models.params.k)}q²`,
        domain: `q ∈ [0, ${models.params.k > 0 ? E.fmt(models.params.p0 / models.params.k, 1) : "∞"})`,
        range: `[0, ${models.params.k > 0 ? E.fmt((models.params.p0 ** 2) / (4 * models.params.k), 1) : "∞"}]`,
        type: "Quadratic Revenue Function",
        fn: models.revenue,
        xLabel: "Quantity q",
        yLabel: "Revenue R(q)",
        xMax: 150
      },
      avgcost: {
        name: "Average Cost AC(q) = C(q)/q",
        expr: `AC(q) = ${E.fmt(models.params.F)}/q + ${E.fmt(models.params.a)} + ${E.fmt(models.params.b)}q`,
        domain: "q ∈ (0, ∞) (q ≠ 0; vertical asymptote at q = 0)",
        range: `[${E.fmt(models.params.a + 2 * Math.sqrt(Math.max(0, models.params.F * models.params.b)), 2)}, ∞)`,
        type: "Rational Function",
        fn: models.avgCost,
        xLabel: "Quantity q",
        yLabel: "Average Cost AC(q)",
        xMin: 2,
        xMax: 120
      }
    };

    const selected = fnMap[fnType] || fnMap.cost;
    const xStart = selected.xMin ?? 0;
    const xs = E.linspace(xStart, selected.xMax, 60);
    const fnChart = C.renderPlot({
      title: selected.name,
      xLabel: selected.xLabel,
      yLabel: selected.yLabel,
      series: [{ name: selected.expr, color: "#1f4b84", points: xs.map((x) => ({ x, y: selected.fn(x) })) }]
    });

    // Inverse & Target Revenue
    const targetSolve = E.solveTargetRevenueQuantity(models.params.p0, models.params.k, calcState.targetRevenue);
    const cPt = Math.max(1, E.safeNum(calcState.limitPoint, 50));
    const limAnalysis = E.analyzeLimitAtPoint(selected.fn, cPt);

    // Piecewise Inventory Alert A(I)
    const R = Math.max(5, E.safeNum(calcState.reorderThreshold, snapshot.minStockLevel || 50));
    const iMax = Math.max(R * 2, 100);
    const leftBranch = E.linspace(0, R, 20).map((I) => ({ x: I, y: 1 }));
    const rightBranch = E.linspace(R + 0.01, iMax, 20).map((I) => ({ x: I, y: 0 }));
    const alertChart = C.renderPlot({
      title: "Piecewise Inventory Alert A(I)",
      xLabel: "Inventory Level I (units)",
      yLabel: "Alert State A(I)",
      yMin: -0.2,
      yMax: 1.3,
      series: [
        { name: `A(I) = 1 (I ≤ ${R})`, color: "#bf3732", points: leftBranch },
        { name: `A(I) = 0 (I > ${R})`, color: "#4f8a3d", points: rightBranch }
      ],
      vLines: [{ x: R, color: "#db7a1d", label: `Reorder R = ${R}` }],
      markers: [
        { x: R, y: 1, color: "#bf3732", hollow: false, label: `A(${R}) = 1` },
        { x: R, y: 0, color: "#4f8a3d", hollow: true, label: "lim I→R⁺ = 0" }
      ]
    });

    const limRows = limAnalysis.leftSamples.map((ls, idx) => {
      const rs = limAnalysis.rightSamples[idx];
      return `<tr><td>${E.fmt(ls.x, 4)}</td><td>${E.fmt(ls.y, 4)}</td><td>${E.fmt(rs.x, 4)}</td><td>${E.fmt(rs.y, 4)}</td></tr>`;
    }).join("");

    const working = renderMathWorking({
      cloTag: "CLO1 & CLO2",
      given: `Selected function: <strong>${esc(selected.name)}</strong> (${esc(modelSource)}). Reorder threshold <code>R = ${R}</code> units. Target revenue <code>R_target = PKR ${E.fmt(calcState.targetRevenue)}</code>.`,
      variables: `<code>q</code> = order/sales quantity, <code>t</code> = time (days), <code>I</code> = current inventory level, <code>R</code> = reorder threshold.`,
      originalFunction: `${esc(selected.expr)} &nbsp;|&nbsp; Alert: A(I) = { 1 if I ≤ ${R}; 0 if I > ${R} }`,
      operation: `Evaluate Domain/Range, solve inverse Target Revenue R(q) = R_target, and test left/right limits at c = ${E.fmt(cPt)} and I = ${R}.`,
      steps: [
        `<strong>Function Classification & Domain:</strong> ${esc(selected.type)} with Domain ${esc(selected.domain)} and Range ${esc(selected.range)}.`,
        `<strong>Inverse / Target Revenue:</strong> Setting ${E.fmt(models.params.p0)}q - ${E.fmt(models.params.k)}q² = ${E.fmt(calcState.targetRevenue)} gives ${targetSolve.feasible ? `feasible quantity q = ${targetSolve.roots.map((r) => E.fmt(r, 2)).join(" or ")} units.` : esc(targetSolve.reason)}`,
        `<strong>Two-Sided Limit at c = ${E.fmt(cPt)}:</strong> lim(x→c⁻) f(x) = ${E.fmt(limAnalysis.leftLimit, 3)}, lim(x→c⁺) f(x) = ${E.fmt(limAnalysis.rightLimit, 3)}, f(c) = ${E.fmt(limAnalysis.fAtC, 3)} → ${limAnalysis.continuous ? "Continuous at c" : "Discontinuous at c"}.`,
        `<strong>Piecewise Alert Discontinuity at I = ${R}:</strong> Left-hand limit lim(I→${R}⁻) A(I) = 1, while Right-hand limit lim(I→${R}⁺) A(I) = 0. Since LHL ≠ RHL, A(I) has a jump discontinuity at I = ${R}.`
      ],
      finalAnswer: `f(${E.fmt(cPt)}) = ${E.fmt(limAnalysis.fAtC, 3)} (${limAnalysis.continuous ? "Continuous" : "Discontinuous"}); A(I) jumps from 1 to 0 at I = ${R}.`,
      graphNote: `Left chart plots ${esc(selected.name)}; right chart shows the piecewise step function A(I) with a filled circle at (${R}, 1) and hollow circle at (${R}, 0).`,
      interpretation: `Inverse functions let managers compute exact sales volume needed for a revenue target. The jump discontinuity at I = ${R} represents the binary reorder trigger rule in the inventory system — it is a mathematical threshold, not a database error.`
    });

    return `
      <div class="calc-view-stack">
        ${renderProductSelectorBar(state, calcState, { showHistoricalToggle: true })}
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">CLO1: Inventory Functions, Domain, Range & Inverse</h3>
              <p class="panel-subtitle">Explore linear, quadratic, and rational inventory models and solve target revenue.</p>
            </div>
            <span class="status-badge status-good">${esc(selected.type)}</span>
          </div>
          <div class="calc-params-grid">
            <label class="calc-field">
              <span>Function Model</span>
              <select data-calc-field="fnType">
                <option value="cost" ${fnType === "cost" ? "selected" : ""}>Quadratic Cost C(q)</option>
                <option value="revenue" ${fnType === "revenue" ? "selected" : ""}>Quadratic Revenue R(q)</option>
                <option value="demand" ${fnType === "demand" ? "selected" : ""}>Linear Demand D(t)</option>
                <option value="avgcost" ${fnType === "avgcost" ? "selected" : ""}>Rational Average Cost AC(q)</option>
              </select>
            </label>
            <label class="calc-field"><span>Target Revenue (PKR)</span><input type="number" step="500" data-calc-field="targetRevenue" value="${esc(calcState.targetRevenue)}" /></label>
            <label class="calc-field"><span>Limit Point c</span><input type="number" step="1" data-calc-field="limitPoint" value="${esc(calcState.limitPoint)}" /></label>
            <label class="calc-field"><span>Reorder Threshold R</span><input type="number" step="5" data-calc-field="reorderThreshold" value="${esc(calcState.reorderThreshold)}" /></label>
          </div>
          <div class="calc-two-col">
            <div>${fnChart}</div>
            <div>${alertChart}</div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">CLO2: Left-Hand & Right-Hand Limit Convergence Table (x → ${E.fmt(cPt)})</h3>
              <p class="panel-subtitle">Approaching c = ${E.fmt(cPt)} from both sides.</p>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>x (Left: c - δ)</th><th>f(x) Left</th><th>x (Right: c + δ)</th><th>f(x) Right</th></tr></thead>
              <tbody>${limRows}</tbody>
            </table>
          </div>
        </section>
        ${working}
      </div>
    `;
  }

  // 3. DIFFERENTIATION & RATES OF CHANGE (CLO3: Module C + Module E)
  function renderDifferentiationView(state, calcState, E, A, C) {
    const { series, models, d0, d1 } = resolveDemandAndModels(state, calcState, E, A);
    const xVal = Math.max(0, E.safeNum(calcState.diffX, 25));
    const diffType = calcState.diffFnType || "cost";

    const defs = {
      cost: {
        title: "Total Cost C(q) & Marginal Cost MC(q)",
        fn: models.cost,
        dfn: models.marginalCost,
        d2fn: models.secondCost,
        rule: "Power Rule & Sum Rule",
        origStr: `C(q) = ${E.fmt(models.params.F)} + ${E.fmt(models.params.a)}q + ${E.fmt(models.params.b)}q²`,
        d1Str: `C'(q) = ${E.fmt(models.params.a)} + ${E.fmt(2 * models.params.b)}q`,
        d2Str: `C''(q) = ${E.fmt(2 * models.params.b)}`
      },
      revenue: {
        title: "Revenue R(q) = q·P(q) & Marginal Revenue MR(q)",
        fn: models.revenue,
        dfn: models.marginalRevenue,
        d2fn: models.secondRevenue,
        rule: "Product Rule: d/dq[q·P(q)] = P(q) + q·P'(q)",
        origStr: `R(q) = q(${E.fmt(models.params.p0)} - ${E.fmt(models.params.k)}q)`,
        d1Str: `R'(q) = (${E.fmt(models.params.p0)} - ${E.fmt(models.params.k)}q) + q(-${E.fmt(models.params.k)}) = ${E.fmt(models.params.p0)} - ${E.fmt(2 * models.params.k)}q`,
        d2Str: `R''(q) = -${E.fmt(2 * models.params.k)}`
      },
      profit: {
        title: "Profit π(q) & Marginal Profit π'(q)",
        fn: models.profit,
        dfn: models.marginalProfit,
        d2fn: models.secondProfit,
        rule: "Difference Rule: π'(q) = R'(q) - C'(q)",
        origStr: `π(q) = R(q) - C(q)`,
        d1Str: `π'(q) = ${E.fmt(models.params.p0 - models.params.a)} - ${E.fmt(2 * (models.params.k + models.params.b))}q`,
        d2Str: `π''(q) = -${E.fmt(2 * (models.params.k + models.params.b))}`
      },
      chain: {
        title: "Chain Rule: Cost over Time C(q(t))",
        fn: (t) => models.cost(Math.max(0, models.demand(t))),
        dfn: (t) => models.marginalCost(Math.max(0, models.demand(t))) * d1,
        d2fn: () => 2 * models.params.b * d1 * d1,
        rule: "Chain Rule: dC/dt = (dC/dq)·(dq/dt)",
        origStr: `C(q(t)) with q(t) = ${E.fmt(d0)} ${E.fmtSigned(d1)}t`,
        d1Str: `dC/dt = (${E.fmt(models.params.a)} + ${E.fmt(2 * models.params.b)}q(t)) · (${E.fmt(d1)})`,
        d2Str: `d²C/dt² = ${E.fmt(2 * models.params.b * d1 * d1)}`
      }
    };

    const sel = defs[diffType] || defs.cost;
    const xs = E.linspace(0, Math.max(80, xVal * 2), 60);
    const chartOrig = C.renderPlot({
      title: sel.title,
      xLabel: diffType === "chain" ? "Time t (days)" : "Quantity q",
      yLabel: "Function Value",
      series: [{ name: "f(x)", color: "#1f4b84", points: xs.map((x) => ({ x, y: sel.fn(x) })) }],
      markers: [{ x: xVal, y: sel.fn(xVal), color: "#bf3732", label: `f(${E.fmt(xVal, 1)})=${E.fmt(sel.fn(xVal), 1)}` }]
    });
    const chartDeriv = C.renderPlot({
      title: "First Derivative f'(x)",
      xLabel: diffType === "chain" ? "Time t (days)" : "Quantity q",
      yLabel: "Rate of Change f'(x)",
      series: [{ name: "f'(x) (Instantaneous Rate)", color: "#db7a1d", points: xs.map((x) => ({ x, y: sel.dfn(x) })) }],
      markers: [{ x: xVal, y: sel.dfn(xVal), color: "#bf3732", label: `f'(${E.fmt(xVal, 1)})=${E.fmt(sel.dfn(xVal), 2)}` }]
    });

    // Implicit Differentiation (Module E)
    const imp = E.analyzeImplicitBudget(calcState.budgetP, calcState.budgetH, calcState.budgetB);
    const ps = E.linspace(Math.max(10, calcState.budgetP * 0.4), calcState.budgetP * 1.8, 40);
    const impChart = C.renderPlot({
      title: "Budget Constraint q(p)",
      xLabel: "Unit Purchase Price p",
      yLabel: "Feasible Quantity q",
      series: [{
        name: "pq + hq² = B",
        color: "#6d4cb3",
        points: ps.map((p) => {
          const r = E.analyzeImplicitBudget(p, calcState.budgetH, calcState.budgetB);
          return { x: p, y: r.valid ? r.q : 0 };
        })
      }],
      markers: imp.valid ? [{ x: imp.p, y: imp.q, color: "#bf3732", label: `dq/dp = ${E.fmt(imp.dqdp, 3)}` }] : []
    });

    // Historical average rate of change
    let histRateText = "No multi-day historical sales found for this product.";
    if (series.length >= 2) {
      const first = series[0];
      const last = series[series.length - 1];
      const avgRate = (last.cumulativeUnits - first.cumulativeUnits) / Math.max(1, last.dayIndex - first.dayIndex);
      histRateText = `Historical average sales rate over ${series.length} days: ΔQ/Δt = ${E.fmt(avgRate, 2)} units/day (distinct from instantaneous dI/dt = -D(t)).`;
    }

    const working = renderMathWorking({
      cloTag: "CLO3",
      given: `Evaluate derivative at <code>x = ${E.fmt(xVal)}</code> using ${esc(sel.rule)}. Budget constraint: <code>B = ${E.fmt(calcState.budgetB)}</code>, <code>p = ${E.fmt(calcState.budgetP)}</code>, <code>h = ${E.fmt(calcState.budgetH)}</code>.`,
      variables: `<code>q</code> = quantity, <code>t</code> = time, <code>p</code> = purchase price, <code>h</code> = holding-cost coefficient, <code>B</code> = fixed budget.`,
      originalFunction: `${esc(sel.origStr)} &nbsp;|&nbsp; Budget: F(q,p) = pq + hq² - B = 0`,
      operation: `Compute first derivative f'(x), second derivative f''(x), and implicit derivative dq/dp.`,
      steps: [
        `<strong>First Derivative (${esc(sel.rule)}):</strong> ${esc(sel.d1Str)} ⇒ f'(${E.fmt(xVal)}) = ${E.fmt(sel.dfn(xVal), 4)}.`,
        `<strong>Second Derivative:</strong> ${esc(sel.d2Str)} ⇒ f''(${E.fmt(xVal)}) = ${E.fmt(sel.d2fn(xVal), 4)}.`,
        `<strong>Implicit Differentiation of pq + hq² - B = 0:</strong> Differentiating w.r.t. p gives q + p(dq/dp) + 2hq(dq/dp) = 0 ⇒ dq/dp = -q / (p + 2hq).`,
        `<strong>Numerical Check:</strong> ${imp.valid ? `At p = ${E.fmt(imp.p)}, feasible q = ${E.fmt(imp.q, 2)} units, and dq/dp = ${E.fmt(imp.dqdp, 4)} units/PKR.` : esc(imp.reason)} ${esc(histRateText)}`
      ],
      finalAnswer: `f'(${E.fmt(xVal)}) = ${E.fmt(sel.dfn(xVal), 3)}, dq/dp = ${imp.valid ? E.fmt(imp.dqdp, 4) : "N/A"}`,
      graphNote: `Top charts compare f(x) and f'(x); bottom chart plots feasible order quantity q against purchase price p under fixed budget B.`,
      interpretation: `Marginal cost/revenue measures the instantaneous cost or revenue of one additional unit. Negative dq/dp confirms that rising supplier prices reduce feasible order quantity under a fixed budget.`
    });

    return `
      <div class="calc-view-stack">
        ${renderProductSelectorBar(state, calcState, { showHistoricalToggle: true })}
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">CLO3: Differentiation, Rules & Rates of Change</h3>
              <p class="panel-subtitle">Compare original functions against their instantaneous derivatives.</p>
            </div>
            <span class="status-badge status-good">${esc(sel.rule)}</span>
          </div>
          <div class="calc-params-grid">
            <label class="calc-field">
              <span>Differentiation Model</span>
              <select data-calc-field="diffFnType">
                <option value="cost" ${diffType === "cost" ? "selected" : ""}>Cost & Marginal Cost C'(q)</option>
                <option value="revenue" ${diffType === "revenue" ? "selected" : ""}>Revenue (Product Rule) R'(q)</option>
                <option value="profit" ${diffType === "profit" ? "selected" : ""}>Profit & Marginal Profit π'(q)</option>
                <option value="chain" ${diffType === "chain" ? "selected" : ""}>Chain Rule C(q(t))</option>
              </select>
            </label>
            <label class="calc-field"><span>Evaluate at x (q or t)</span><input type="number" step="1" data-calc-field="diffX" value="${esc(calcState.diffX)}" /></label>
          </div>
          <div class="calc-two-col">
            <div>${chartOrig}</div>
            <div>${chartDeriv}</div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Module E: Implicit Differentiation (Fixed Inventory Budget)</h3>
              <p class="panel-subtitle">F(q, p) = pq + hq² - B = 0 ⇒ dq/dp = -q / (p + 2hq)</p>
            </div>
            <span class="status-badge status-low">${imp.valid ? `dq/dp = ${E.fmt(imp.dqdp, 4)}` : "Check Inputs"}</span>
          </div>
          <div class="calc-params-grid">
            <label class="calc-field"><span>Fixed Budget B</span><input type="number" step="200" data-calc-field="budgetB" value="${esc(calcState.budgetB)}" /></label>
            <label class="calc-field"><span>Unit Price p</span><input type="number" step="5" data-calc-field="budgetP" value="${esc(calcState.budgetP)}" /></label>
            <label class="calc-field"><span>Holding Coeff h</span><input type="number" step="0.1" data-calc-field="budgetH" value="${esc(calcState.budgetH)}" /></label>
          </div>
          ${impChart}
        </section>
        ${working}
      </div>
    `;
  }

  // 4. TANGENTS, NORMALS & LINEAR APPROXIMATION (CLO3: Module D)
  function renderTangentsView(state, calcState, E, A, C) {
    const { models } = resolveDemandAndModels(state, calcState, E, A);
    const fnKey = calcState.tanFnType || "profit";
    const map = {
      cost: { name: "Cost C(q)", fn: models.cost, dfn: models.marginalCost },
      revenue: { name: "Revenue R(q)", fn: models.revenue, dfn: models.marginalRevenue },
      profit: { name: "Profit π(q)", fn: models.profit, dfn: models.marginalProfit },
      demand: { name: "Demand D(t)", fn: models.demand, dfn: () => models.params.d1 }
    };
    const sel = map[fnKey] || map.profit;
    const aPt = E.safeNum(calcState.tanA, 40);
    const delta = E.safeNum(calcState.tanDelta, 5);
    const evalX = aPt + delta;

    const tn = E.tangentAndNormal(sel.fn, sel.dfn, aPt, evalX);
    const xMin = Math.max(0, aPt - 35);
    const xMax = aPt + 35;
    const xs = E.linspace(xMin, xMax, 60);

    const series = [
      { name: sel.name, color: "#1f4b84", points: xs.map((x) => ({ x, y: sel.fn(x) })) },
      { name: "Tangent Line L(x)", color: "#db7a1d", dash: "6,4", points: xs.map((x) => ({ x, y: tn.tangentAt(x) })) }
    ];
    if (!tn.isHorizontal) {
      series.push({ name: "Normal Line", color: "#6d4cb3", dash: "3,3", points: xs.map((x) => ({ x, y: tn.normalAt(x) })) });
    }

    const chart = C.renderPlot({
      title: `Tangent, Normal & Linear Approximation at a = ${E.fmt(aPt)}`,
      xLabel: "x",
      yLabel: "f(x)",
      series,
      vLines: tn.isHorizontal ? [{ x: aPt, color: "#6d4cb3", label: `Vertical Normal x=${E.fmt(aPt)}` }] : [],
      markers: [
        { x: aPt, y: tn.fa, color: "#bf3732", label: `P(${E.fmt(aPt)}, ${E.fmt(tn.fa, 1)})` },
        { x: evalX, y: tn.approxAtX, color: "#db7a1d", label: `L(${E.fmt(evalX)})=${E.fmt(tn.approxAtX, 1)}` },
        { x: evalX, y: tn.exactAtX, color: "#4f8a3d", label: `f(${E.fmt(evalX)})=${E.fmt(tn.exactAtX, 1)}` }
      ]
    });

    const working = renderMathWorking({
      cloTag: "CLO3",
      given: `Function <strong>${esc(sel.name)}</strong>, point of tangency <code>a = ${E.fmt(aPt)}</code>, increment <code>Δx = ${E.fmt(delta)}</code> (so <code>x = ${E.fmt(evalX)}</code>).`,
      variables: `<code>a</code> = base quantity/time, <code>f'(a)</code> = slope of tangent, <code>L(x)</code> = linear approximation.`,
      originalFunction: `L(x) = f(a) + f'(a)(x - a)`,
      operation: `Find tangent line, normal line, and compare linear approximation L(${E.fmt(evalX)}) with exact f(${E.fmt(evalX)}).`,
      steps: [
        `<strong>Point & Slope:</strong> f(${E.fmt(aPt)}) = ${E.fmt(tn.fa, 3)} and f'(${E.fmt(aPt)}) = ${E.fmt(tn.slope, 4)}.`,
        `<strong>Tangent Line:</strong> ${esc(tn.tangentEquation)}.`,
        `<strong>Normal Line:</strong> ${esc(tn.normalEquation)}.`,
        `<strong>Linear Approximation at x = ${E.fmt(evalX)}:</strong> L(${E.fmt(evalX)}) = ${E.fmt(tn.approxAtX, 3)} vs Exact f(${E.fmt(evalX)}) = ${E.fmt(tn.exactAtX, 3)}. Absolute error = ${E.fmt(tn.absError, 4)} (${E.fmt(tn.relErrorPct, 2)}%).`
      ],
      finalAnswer: `L(${E.fmt(evalX)}) ≈ ${E.fmt(tn.approxAtX, 2)} (Exact: ${E.fmt(tn.exactAtX, 2)})`,
      graphNote: `Solid blue curve is f(x); dashed orange line is the tangent L(x); purple line is the perpendicular normal.`,
      interpretation: `Linear approximation estimates the marginal impact of a small order change (Δq = ${E.fmt(delta)}) without re-evaluating the full nonlinear model.`
    });

    return `
      <div class="calc-view-stack">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Module D: Tangents, Normals & Linear Approximation</h3>
              <p class="panel-subtitle">Geometrical meaning of the derivative and small-change estimation.</p>
            </div>
            <span class="status-badge status-good">${tn.isHorizontal ? "Horizontal Tangent" : `Slope = ${E.fmt(tn.slope, 2)}`}</span>
          </div>
          <div class="calc-params-grid">
            <label class="calc-field">
              <span>Function</span>
              <select data-calc-field="tanFnType">
                <option value="profit" ${fnKey === "profit" ? "selected" : ""}>Profit π(q)</option>
                <option value="cost" ${fnKey === "cost" ? "selected" : ""}>Cost C(q)</option>
                <option value="revenue" ${fnKey === "revenue" ? "selected" : ""}>Revenue R(q)</option>
                <option value="demand" ${fnKey === "demand" ? "selected" : ""}>Demand D(t)</option>
              </select>
            </label>
            <label class="calc-field"><span>Point a</span><input type="number" step="1" data-calc-field="tanA" value="${esc(calcState.tanA)}" /></label>
            <label class="calc-field"><span>Small Change Δx</span><input type="number" step="1" data-calc-field="tanDelta" value="${esc(calcState.tanDelta)}" /></label>
          </div>
          ${chart}
        </section>
        ${working}
      </div>
    `;
  }

  // 5. OPTIMIZATION & EXTREME VALUES (CLO4: Module F)
  function renderOptimizationView(state, calcState, E, A, C) {
    const { models } = resolveDemandAndModels(state, calcState, E, A);
    const eoq = E.calculateEOQ(calcState.eoqD, calcState.eoqS, calcState.eoqH);
    const profitOpt = E.optimizeProfit(models.params);

    const F = models.params.F;
    const b = models.params.b;
    const acValid = F > 0 && b > 0;
    const acQStar = acValid ? Math.sqrt(F / b) : NaN;
    const acMin = acValid ? models.avgCost(acQStar) : NaN;

    // EOQ Chart
    const qMaxEoq = eoq.valid ? Math.max(20, eoq.qStar * 2.2) : 200;
    const qEoqPts = E.linspace(Math.max(5, qMaxEoq * 0.1), qMaxEoq, 60);
    const eoqChart = eoq.valid ? C.renderPlot({
      title: "EOQ Total Relevant Cost TC(Q)",
      xLabel: "Order Quantity Q",
      yLabel: "Annual Cost (PKR)",
      series: [
        { name: "TC(Q) = DS/Q + HQ/2", color: "#1f4b84", points: qEoqPts.map((Q) => ({ x: Q, y: (calcState.eoqD * calcState.eoqS) / Q + (calcState.eoqH * Q) / 2 })) },
        { name: "Holding HQ/2", color: "#4f8a3d", dash: "4,4", points: qEoqPts.map((Q) => ({ x: Q, y: (calcState.eoqH * Q) / 2 })) },
        { name: "Ordering DS/Q", color: "#db7a1d", dash: "4,4", points: qEoqPts.map((Q) => ({ x: Q, y: (calcState.eoqD * calcState.eoqS) / Q })) }
      ],
      vLines: [{ x: eoq.qStar, color: "#bf3732", label: `Q* = ${E.fmt(eoq.qStar, 1)}` }],
      markers: [{ x: eoq.qStar, y: eoq.totalCost, color: "#bf3732", label: `Min TC = ${E.fmt(eoq.totalCost, 0)}` }]
    }) : `<div class="empty-state">${esc(eoq.reason)}</div>`;

    // Profit Chart
    const qMaxProf = profitOpt.valid ? Math.max(40, profitOpt.qStar * 2) : 120;
    const qProfPts = E.linspace(0, qMaxProf, 60);
    const profChart = C.renderPlot({
      title: "Profit Maximization π(q)",
      xLabel: "Quantity q",
      yLabel: "Profit π(q)",
      series: [{ name: "π(q) = R(q) - C(q)", color: "#6d4cb3", points: qProfPts.map((q) => ({ x: q, y: models.profit(q) })) }],
      markers: profitOpt.valid ? [{ x: profitOpt.qStar, y: profitOpt.maxProfit, color: "#bf3732", label: `Max π(${E.fmt(profitOpt.qStar, 1)}) = ${E.fmt(profitOpt.maxProfit, 0)}` }] : []
    });

    const working = renderMathWorking({
      cloTag: "CLO4",
      given: `EOQ: <code>D = ${E.fmt(calcState.eoqD)}</code> units/yr, <code>S = PKR ${E.fmt(calcState.eoqS)}</code>/order, <code>H = PKR ${E.fmt(calcState.eoqH)}</code>/unit/yr. Profit: <code>p₀ = ${E.fmt(models.params.p0)}</code>, <code>k = ${E.fmt(models.params.k)}</code>, <code>F = ${E.fmt(F)}</code>, <code>a = ${E.fmt(models.params.a)}</code>, <code>b = ${E.fmt(b)}</code>.`,
      variables: `<code>Q</code> = order quantity, <code>Q*</code> = optimal EOQ, <code>q*</code> = profit-maximizing quantity.`,
      originalFunction: `TC(Q) = DS/Q + HQ/2 &nbsp;|&nbsp; π(q) = R(q) - C(q)`,
      operation: `Apply First-Order Condition (derivative = 0) and Second Derivative Test for maxima/minima.`,
      steps: [
        `<strong>EOQ First Derivative:</strong> TC'(Q) = -DS/Q² + H/2 = 0 ⇒ Q* = √(2DS/H) = ${eoq.valid ? `${E.fmt(eoq.qStar, 2)} units` : "N/A"}.`,
        `<strong>EOQ Second Derivative Test:</strong> TC''(Q*) = 2DS/(Q*)³ = ${eoq.valid ? `${E.fmt(eoq.secondDerivAtQStar, 5)} > 0` : "N/A"} ⇒ Confirmed Local & Global Minimum for Q > 0.`,
        `<strong>EOQ Breakdown:</strong> Ordering Cost = PKR ${eoq.valid ? E.fmt(eoq.orderingCost, 2) : "N/A"}, Holding Cost = PKR ${eoq.valid ? E.fmt(eoq.holdingCost, 2) : "N/A"}, Orders/yr = ${eoq.valid ? E.fmt(eoq.numOrders, 2) : "N/A"}, Avg Inventory = ${eoq.valid ? E.fmt(eoq.avgInventory, 2) : "N/A"}.`,
        `<strong>Profit Maximization & Min Avg Cost:</strong> π'(q) = 0 gives q* = ${profitOpt.valid ? E.fmt(profitOpt.qStar, 2) : "N/A"} (π'' = ${profitOpt.valid ? E.fmt(profitOpt.secondDeriv, 3) : "N/A"} < 0 ⇒ Maximum π = PKR ${profitOpt.valid ? E.fmt(profitOpt.maxProfit, 2) : "N/A"}). Min AC(q) occurs at q = √(F/b) = ${acValid ? `${E.fmt(acQStar, 2)} (AC = ${E.fmt(acMin, 2)})` : "N/A"}.`
      ],
      finalAnswer: `EOQ Q* = ${eoq.valid ? E.fmt(eoq.qStar, 1) : "N/A"} units (Min TC = PKR ${eoq.valid ? E.fmt(eoq.totalCost, 2) : "N/A"}); Max Profit q* = ${profitOpt.valid ? E.fmt(profitOpt.qStar, 1) : "N/A"}`,
      graphNote: `Left chart shows TC(Q) minimized where Ordering Cost DS/Q intersects Holding Cost HQ/2; right chart shows concave-downward profit π(q).`,
      interpretation: `Ordering ${eoq.valid ? E.fmt(eoq.qStar, 0) : "Q*"} units per batch balances fixed ordering fees against warehouse holding costs to achieve the lowest possible annual inventory cost.`
    });

    return `
      <div class="calc-view-stack">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Module F: Economic Order Quantity (EOQ) & Profit Optimization</h3>
              <p class="panel-subtitle">First and second derivative tests for inventory cost minimization and profit maximization.</p>
            </div>
            <button type="button" class="ghost-button" data-action="calc-eoq-from-sales">Use Historical Annualized Demand</button>
          </div>
          <div class="calc-params-grid">
            <label class="calc-field"><span>Annual Demand D</span><input type="number" step="50" data-calc-field="eoqD" value="${esc(calcState.eoqD)}" /></label>
            <label class="calc-field"><span>Ordering Cost S</span><input type="number" step="10" data-calc-field="eoqS" value="${esc(calcState.eoqS)}" /></label>
            <label class="calc-field"><span>Holding Cost H</span><input type="number" step="1" data-calc-field="eoqH" value="${esc(calcState.eoqH)}" /></label>
          </div>
          ${eoq.valid ? `
            <div class="metrics-grid calc-kpi-grid">
              <article class="metric-card metric-accent-navy"><p>Optimal EOQ (Q*)</p><strong>${E.fmt(eoq.qStar, 2)} units</strong></article>
              <article class="metric-card metric-accent-green"><p>Min Total Cost</p><strong>PKR ${E.fmt(eoq.totalCost, 2)}</strong></article>
              <article class="metric-card metric-accent-orange"><p>Orders / Year</p><strong>${E.fmt(eoq.numOrders, 2)}</strong></article>
              <article class="metric-card metric-accent-purple"><p>Avg Inventory (Q*/2)</p><strong>${E.fmt(eoq.avgInventory, 2)} units</strong></article>
            </div>
          ` : ""}
          <div class="calc-two-col">
            <div>${eoqChart}</div>
            <div>${profChart}</div>
          </div>
        </section>
        ${working}
      </div>
    `;
  }

  // 6. ROLLE'S THEOREM, MEAN VALUE THEOREM & CONCAVITY (CLO4: Module G)
  function renderTheoremsView(state, calcState, E, A, C) {
    const { models } = resolveDemandAndModels(state, calcState, E, A);
    const fnKey = calcState.thmFnType || "profit";
    const map = {
      profit: { name: "Profit π(q)", fn: models.profit, dfn: models.marginalProfit, d2fn: models.secondProfit },
      revenue: { name: "Revenue R(q)", fn: models.revenue, dfn: models.marginalRevenue, d2fn: models.secondRevenue },
      cost: { name: "Cost C(q)", fn: models.cost, dfn: models.marginalCost, d2fn: models.secondCost }
    };
    const sel = map[fnKey] || map.profit;
    const a = E.safeNum(calcState.thmA, 10);
    const b = E.safeNum(calcState.thmB, 100);
    const res = E.analyzeRolleAndMVT(sel.fn, sel.dfn, sel.d2fn, a, b);

    const xs = E.linspace(Math.min(a, b) - 5, Math.max(a, b) + 5, 60);
    const secantPts = res.valid ? [
      { x: a, y: res.fa },
      { x: b, y: res.fb }
    ] : [];

    const markers = [];
    const vLines = [];
    if (res.valid) {
      markers.push({ x: a, y: res.fa, color: "#1f4b84", label: `f(${a})=${E.fmt(res.fa, 1)}` });
      markers.push({ x: b, y: res.fb, color: "#1f4b84", label: `f(${b})=${E.fmt(res.fb, 1)}` });
      if (res.mvtC !== null) {
        markers.push({ x: res.mvtC, y: sel.fn(res.mvtC), color: "#bf3732", label: `c=${E.fmt(res.mvtC, 2)}` });
        vLines.push({ x: res.mvtC, color: "#bf3732", label: `MVT c=${E.fmt(res.mvtC, 2)}` });
      }
    }

    const chart = C.renderPlot({
      title: `Rolle's Theorem & MVT on [${a}, ${b}]`,
      xLabel: "Quantity q",
      yLabel: sel.name,
      series: [
        { name: sel.name, color: "#1f4b84", points: xs.map((x) => ({ x, y: sel.fn(x) })) },
        ...(secantPts.length ? [{ name: "Secant Line", color: "#4f8a3d", dash: "5,4", points: secantPts }] : [])
      ],
      vLines,
      markers
    });

    const working = renderMathWorking({
      cloTag: "CLO4",
      given: `Function <strong>${esc(sel.name)}</strong> on closed interval <code>[${a}, ${b}]</code>.`,
      variables: `<code>[a, b]</code> = quantity interval, <code>c ∈ (a, b)</code> = guaranteed critical/MVT point.`,
      originalFunction: `${esc(sel.name)} (Polynomial — continuous on [a,b] and differentiable on (a,b))`,
      operation: `Verify Rolle's Theorem, Mean Value Theorem, and Concavity using f''(x).`,
      steps: res.valid ? [
        `<strong>Continuity & Differentiability:</strong> Polynomials are continuous on [${a}, ${b}] and differentiable on (${a}, ${b}).`,
        `<strong>Rolle's Condition f(a) = f(b):</strong> f(${a}) = ${E.fmt(res.fa, 2)}, f(${b}) = ${E.fmt(res.fb, 2)}. ${res.rolleConditionMet ? `Condition satisfied! f'(c) = 0 at c = ${E.fmt(res.rolleC, 3)}.` : "Condition f(a) = f(b) not met on this interval; click 'Auto-Set Rolle Interval' to make f(a) = f(b)."}`,
        `<strong>Mean Value Theorem:</strong> Average rate [f(b)-f(a)]/(b-a) = ${E.fmt(res.avgSlope, 3)}. Solving f'(c) = ${E.fmt(res.avgSlope, 3)} yields c = ${res.mvtC !== null ? E.fmt(res.mvtC, 3) : "N/A"}.`,
        `<strong>Concavity Test:</strong> f''(x) = ${E.fmt(res.d2Mid, 3)} ⇒ ${esc(res.concavityAtMid)}.`
      ] : [esc(res.reason)],
      finalAnswer: res.valid ? `MVT c = ${res.mvtC !== null ? E.fmt(res.mvtC, 3) : "N/A"}; ${esc(res.concavityAtMid)}` : "Invalid interval",
      graphNote: `Green dashed line is the secant connecting (a, f(a)) and (b, f(b)); red marker shows c where tangent is parallel to the secant.`,
      interpretation: `MVT guarantees an operating quantity c where instantaneous marginal profit/cost equals the average rate of change over the entire production interval [a, b].`
    });

    return `
      <div class="calc-view-stack">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Module G: Rolle's Theorem, Mean Value Theorem & Concavity</h3>
              <p class="panel-subtitle">Verify theorem hypotheses and locate c ∈ (a, b).</p>
            </div>
            <button type="button" class="ghost-button" data-action="calc-auto-rolle">Auto-Set Rolle Interval (f(a)=f(b))</button>
          </div>
          <div class="calc-params-grid">
            <label class="calc-field">
              <span>Function</span>
              <select data-calc-field="thmFnType">
                <option value="profit" ${fnKey === "profit" ? "selected" : ""}>Profit π(q)</option>
                <option value="revenue" ${fnKey === "revenue" ? "selected" : ""}>Revenue R(q)</option>
                <option value="cost" ${fnKey === "cost" ? "selected" : ""}>Cost C(q)</option>
              </select>
            </label>
            <label class="calc-field"><span>Interval Start a</span><input type="number" step="5" data-calc-field="thmA" value="${esc(calcState.thmA)}" /></label>
            <label class="calc-field"><span>Interval End b</span><input type="number" step="5" data-calc-field="thmB" value="${esc(calcState.thmB)}" /></label>
          </div>
          ${chart}
        </section>
        ${working}
      </div>
    `;
  }

  // 7. INTEGRATION & CUMULATIVE ANALYSIS (CLO5: Module H, I, K)
  function renderIntegrationView(state, calcState, E, A, C) {
    const { d0, d1, models } = resolveDemandAndModels(state, calcState, E, A);
    const t1 = E.safeNum(calcState.intT1, 0);
    const t2 = Math.max(t1 + 1, E.safeNum(calcState.intT2, 14));
    const integ = E.integrateLinearDemand(d0, d1, t1, t2);

    const ts = E.linspace(Math.min(0, t1), t2 + 2, 50);
    const areaTs = E.linspace(t1, t2, 30);
    const areaChart = C.renderPlot({
      title: `Area Under Demand Curve ∫[${t1}, ${t2}] D(t)dt`,
      xLabel: "Time t (days)",
      yLabel: "Demand D(t)",
      series: [
        { name: "D(t)", color: "#1f4b84", points: ts.map((t) => ({ x: t, y: Math.max(0, models.demand(t)) })) },
        {
          name: `Area = ${E.fmt(integ.definiteValue, 2)} units`,
          color: "#4f8a3d",
          shadedToZero: true,
          fillColor: "rgba(79,138,61,0.22)",
          points: areaTs.map((t) => ({ x: t, y: Math.max(0, models.demand(t)) }))
        }
      ]
    });

    const sub = E.integrationBySubstitution(calcState.subM, calcState.subC, calcState.subP, t1, t2);
    const parts = E.integrationByParts(calcState.partsAlpha, calcState.partsBeta, t1, t2);
    const pf = E.integrationByPartialFractions(calcState.pfK, calcState.pfR1, calcState.pfR2, t1, t2);

    const working = renderMathWorking({
      cloTag: "CLO5",
      given: `Daily demand <code>D(t) = ${E.fmt(d0)} ${E.fmtSigned(d1)}t</code> over <code>[${t1}, ${t2}]</code>, plus syllabus integration technique models.`,
      variables: `<code>t</code> = time (days), <code>Q</code> = cumulative demand, <code>C</code> = constant of integration.`,
      originalFunction: `Q = ∫[${t1} to ${t2}] (${E.fmt(d0)} ${E.fmtSigned(d1)}t) dt`,
      operation: `Apply Fundamental Theorem of Calculus Q = F(t₂) - F(t₁), Substitution, Integration by Parts, and Partial Fractions.`,
      steps: [
        `<strong>Antiderivative:</strong> F(t) = ${E.fmt(d0)}t + ${E.fmt(0.5 * d1, 3)}t² + C.`,
        `<strong>FTC Definite Integral:</strong> F(${t2}) - F(${t1}) = ${E.fmt(integ.F2, 2)} - ${E.fmt(integ.F1, 2)} = <strong>${E.fmt(integ.definiteValue, 2)} units</strong>.`,
        `<strong>Substitution ∫(${calcState.subM}t ${E.fmtSigned(calcState.subC)})^${calcState.subP} dt:</strong> Let u = ${calcState.subM}t ${E.fmtSigned(calcState.subC)}, du = ${calcState.subM}dt ⇒ ${sub.valid ? `${esc(sub.antiderivativeText)}; Definite = ${E.fmt(sub.definite, 2)}` : esc(sub.reason)}.`,
        `<strong>By Parts ∫t(${calcState.partsAlpha} + ${calcState.partsBeta}t)dt & Partial Fractions ∫${calcState.pfK}/((t+${calcState.pfR1})(t+${calcState.pfR2}))dt:</strong> Parts = ${E.fmt(parts.definite, 2)}; Partial Fractions = ${pf.valid ? `${E.fmt(pf.definite, 4)} (A=${E.fmt(pf.A, 2)}, B=${E.fmt(pf.B, 2)})` : esc(pf.reason)}.`
      ],
      finalAnswer: `Cumulative Demand Q = ${E.fmt(integ.definiteValue, 2)} units over [${t1}, ${t2}]`,
      graphNote: `Shaded green region under D(t) visually equals the definite integral ∫D(t)dt.`,
      interpretation: `Integrating the daily demand rate gives total expected stock consumption over the planning horizon [${t1}, ${t2}].`
    });

    return `
      <div class="calc-view-stack">
        ${renderProductSelectorBar(state, calcState, { showHistoricalToggle: true })}
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Modules H & K: Cumulative Demand & Area Under the Curve</h3>
              <p class="panel-subtitle">Fundamental Theorem of Calculus applied to inventory consumption.</p>
            </div>
            <span class="status-badge status-good">∫D(t)dt = ${E.fmt(integ.definiteValue, 1)} units</span>
          </div>
          <div class="calc-params-grid">
            <label class="calc-field"><span>Start Time t₁</span><input type="number" step="1" data-calc-field="intT1" value="${esc(calcState.intT1)}" /></label>
            <label class="calc-field"><span>End Time t₂</span><input type="number" step="1" data-calc-field="intT2" value="${esc(calcState.intT2)}" /></label>
          </div>
          ${areaChart}
        </section>

        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Module I: Syllabus Integration Techniques</h3>
              <p class="panel-subtitle">Substitution, Integration by Parts, and Partial Fractions on [${t1}, ${t2}].</p>
            </div>
          </div>
          <div class="calc-three-col">
            <div class="calc-tech-card">
              <h4>1. Substitution: ∫(mt + c)ᵖ dt</h4>
              <div class="calc-mini-inputs">
                <label><span>m</span><input type="number" data-calc-field="subM" value="${esc(calcState.subM)}" /></label>
                <label><span>c</span><input type="number" data-calc-field="subC" value="${esc(calcState.subC)}" /></label>
                <label><span>p</span><input type="number" data-calc-field="subP" value="${esc(calcState.subP)}" /></label>
              </div>
              <p class="calc-tech-result">${sub.valid ? `F(t) = ${esc(sub.antiderivativeText)}<br>Definite = <strong>${E.fmt(sub.definite, 2)}</strong>` : esc(sub.reason)}</p>
            </div>
            <div class="calc-tech-card">
              <h4>2. By Parts: ∫t(α + βt) dt</h4>
              <div class="calc-mini-inputs">
                <label><span>α</span><input type="number" data-calc-field="partsAlpha" value="${esc(calcState.partsAlpha)}" /></label>
                <label><span>β</span><input type="number" data-calc-field="partsBeta" value="${esc(calcState.partsBeta)}" /></label>
              </div>
              <p class="calc-tech-result">F(t) = ${esc(parts.antiderivativeText)}<br>Definite = <strong>${E.fmt(parts.definite, 2)}</strong></p>
            </div>
            <div class="calc-tech-card">
              <h4>3. Partial Fractions: ∫K/((t+r₁)(t+r₂)) dt</h4>
              <div class="calc-mini-inputs">
                <label><span>K</span><input type="number" data-calc-field="pfK" value="${esc(calcState.pfK)}" /></label>
                <label><span>r₁</span><input type="number" data-calc-field="pfR1" value="${esc(calcState.pfR1)}" /></label>
                <label><span>r₂</span><input type="number" data-calc-field="pfR2" value="${esc(calcState.pfR2)}" /></label>
              </div>
              <p class="calc-tech-result">${pf.valid ? `A=${E.fmt(pf.A, 2)}, B=${E.fmt(pf.B, 2)}<br>Definite = <strong>${E.fmt(pf.definite, 4)}</strong>` : esc(pf.reason)}</p>
            </div>
          </div>
        </section>
        ${working}
      </div>
    `;
  }

  // 8. NUMERICAL INTEGRATION & RIEMANN SUMS (CLO5: Module J)
  function renderRiemannView(state, calcState, E, A, C) {
    const { series, models, d0, d1 } = resolveDemandAndModels(state, calcState, E, A);
    const n = Math.max(1, Math.min(60, Math.trunc(E.safeNum(calcState.riemannN, 8))));
    const a = E.safeNum(calcState.riemannA, 0);
    const b = Math.max(a + 1, E.safeNum(calcState.riemannB, 12));
    const method = calcState.riemannMethod || "midpoint";

    const exactVal = E.integrateLinearDemand(d0, d1, a, b).definiteValue;
    const rSum = E.riemannSumsFunction((t) => Math.max(0, models.demand(t)), a, b, n, exactVal);
    const disc = E.riemannSumsDiscrete(series.map((s) => s.units), n);

    const ts = E.linspace(a, b, 60);
    const rects = method === "left" ? rSum.rectsLeft : method === "right" ? rSum.rectsRight : method === "midpoint" ? rSum.rectsMid : [];
    const trapezoids = method === "trapezoidal" ? rSum.trapPoints : [];

    const chart = C.renderPlot({
      title: `Riemann Sum (${method.toUpperCase()}, n = ${n}, Δt = ${E.fmt(rSum.dx, 2)})`,
      xLabel: "Time t (days)",
      yLabel: "D(t)",
      series: [{ name: "D(t) Exact Curve", color: "#1f4b84", points: ts.map((t) => ({ x: t, y: Math.max(0, models.demand(t)) })) }],
      rects,
      trapezoids
    });

    const activeApprox = rSum[method];
    const activeErr = rSum.errors[method];

    const working = renderMathWorking({
      cloTag: "CLO5",
      given: `Interval <code>[${a}, ${b}]</code>, subintervals <code>n = ${n}</code>, width <code>Δt = (${b}-${a})/${n} = ${E.fmt(rSum.dx, 3)}</code>. Method: <strong>${esc(method)}</strong>.`,
      variables: `<code>n</code> = number of subintervals, <code>Δt</code> = subinterval width, <code>S_n</code> = numerical sum.`,
      originalFunction: `∫[${a} to ${b}] D(t) dt ≈ Σ f(t_i*) · Δt`,
      operation: `Compare Left, Right, Midpoint, and Trapezoidal approximations against Exact Analytical Integral (${E.fmt(exactVal, 3)}) and Actual Historical Sales (${disc.valid ? E.fmt(disc.actualTotal, 0) : "N/A"}).`,
      steps: [
        `<strong>Subinterval Width:</strong> Δt = (${b} - ${a}) / ${n} = ${E.fmt(rSum.dx, 4)}.`,
        `<strong>Left & Right Sums:</strong> Left = ${E.fmt(rSum.left, 3)} (err: ${E.fmt(rSum.errors.left, 4)}); Right = ${E.fmt(rSum.right, 3)} (err: ${E.fmt(rSum.errors.right, 4)}).`,
        `<strong>Midpoint & Trapezoidal:</strong> Midpoint = ${E.fmt(rSum.midpoint, 3)} (err: ${E.fmt(rSum.errors.midpoint, 4)}); Trapezoidal = ${E.fmt(rSum.trapezoidal, 3)} (err: ${E.fmt(rSum.errors.trapezoidal, 4)}).`,
        `<strong>Historical Sales Comparison:</strong> ${disc.valid ? `Actual recorded sales across ${disc.days} days = ${E.fmt(disc.actualTotal, 0)} units; discrete Midpoint estimate = ${E.fmt(disc.midpoint, 2)} units.` : esc(disc.reason)}`
      ],
      finalAnswer: `${method.toUpperCase()} Sum = ${E.fmt(activeApprox, 3)} (Error vs Exact = ${E.fmt(activeErr, 4)})`,
      graphNote: `Rectangles/trapezoids show the ${method} partition of [${a}, ${b}] into ${n} subintervals beneath D(t).`,
      interpretation: `Increasing subintervals n shrinks Δt and reduces approximation error, demonstrating convergence of numerical Riemann sums to the exact definite integral.`
    });

    return `
      <div class="calc-view-stack">
        ${renderProductSelectorBar(state, calcState, { showHistoricalToggle: true })}
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">Module J: Riemann Sums & Numerical Integration</h3>
              <p class="panel-subtitle">Adjust subintervals n to observe numerical convergence to the exact integral.</p>
            </div>
            <span class="status-badge status-good">Δt = ${E.fmt(rSum.dx, 3)} | Error = ${E.fmt(activeErr, 4)}</span>
          </div>
          <div class="calc-params-grid">
            <label class="calc-field">
              <span>Approximation Method</span>
              <select data-calc-field="riemannMethod">
                <option value="left" ${method === "left" ? "selected" : ""}>Left Riemann Sum</option>
                <option value="right" ${method === "right" ? "selected" : ""}>Right Riemann Sum</option>
                <option value="midpoint" ${method === "midpoint" ? "selected" : ""}>Midpoint Riemann Sum</option>
                <option value="trapezoidal" ${method === "trapezoidal" ? "selected" : ""}>Trapezoidal Rule</option>
              </select>
            </label>
            <label class="calc-field"><span>Subintervals n (1–60)</span><input type="number" min="1" max="60" step="1" data-calc-field="riemannN" value="${esc(n)}" /></label>
            <label class="calc-field"><span>Start a</span><input type="number" step="1" data-calc-field="riemannA" value="${esc(a)}" /></label>
            <label class="calc-field"><span>End b</span><input type="number" step="1" data-calc-field="riemannB" value="${esc(b)}" /></label>
          </div>
          ${chart}
        </section>
        ${working}
      </div>
    `;
  }

  // 9. CALCULUS LEARNING CENTRE
  function renderLearningCentreView() {
    const cloRows = [
      ["CLO1", "Functions, Domain, Range & Inverse Functions", "Demand D(t), Cost C(q), Revenue R(q), Profit π(q), Rational AC(q), Target Revenue Inverse", "Functions, Limits & Continuity"],
      ["CLO2", "Limits, Continuity & Piecewise Discontinuities", "Left/Right limits, limits at infinity for AC(q), Reorder Alert A(I) jump discontinuity at I = R", "Functions, Limits & Continuity"],
      ["CLO3", "Differentiation, Rules, Tangents, Normals, Approximation & Implicit", "MC(q), MR(q), Product/Quotient/Chain rules, dI/dt, Tangent/Normal L(x), Budget dq/dp", "Differentiation & Tangents/Normals"],
      ["CLO4", "Optimization, Extreme Values, Rolle's, MVT & Concavity", "EOQ Q* = √(2DS/H), Profit Max π'(q)=0, 2nd Deriv Test, Rolle's & MVT c, Inflection points", "Optimization & Rolle's/MVT"],
      ["CLO5", "Integration, Techniques, FTC, Riemann Sums & Area Under Curve", "Cumulative Demand ∫D(t)dt, Substitution, Parts, Partial Fractions, Left/Right/Mid/Trap sums", "Integration & Riemann Sums"]
    ];

    return `
      <div class="calc-view-stack">
        <section class="panel">
          <div class="panel-header">
            <div>
              <h3 class="panel-title">MTH-106: Calculus & Analytical Geometry — Syllabus Mapping</h3>
              <p class="panel-subtitle">Official Course Learning Outcomes (CLO1–CLO5) integrated with Inventory Management.</p>
            </div>
            <span class="status-badge status-good">5 / 5 CLOs Covered</span>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>CLO</th><th>Syllabus Topics</th><th>Inventory Application</th><th>Module</th></tr>
              </thead>
              <tbody>
                ${cloRows.map((r) => `<tr><td><strong>${esc(r[0])}</strong></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join("")}
              </tbody>
            </table>
          </div>
        </section>

        <section class="calc-two-col">
          <article class="panel">
            <h3 class="panel-title">Key Formulas Reference</h3>
            <ul class="calc-formula-list">
              <li><strong>EOQ:</strong> TC(Q) = DS/Q + HQ/2 ⇒ Q* = √(2DS/H)</li>
              <li><strong>Marginal Cost & Revenue:</strong> MC(q) = C'(q), MR(q) = R'(q)</li>
              <li><strong>Linear Approximation:</strong> L(x) = f(a) + f'(a)(x - a)</li>
              <li><strong>Implicit Budget Rate:</strong> dq/dp = -q / (p + 2hq)</li>
              <li><strong>Mean Value Theorem:</strong> f'(c) = [f(b) - f(a)] / (b - a)</li>
              <li><strong>Cumulative Demand (FTC):</strong> Q = ∫[t₁, t₂] D(t) dt = F(t₂) - F(t₁)</li>
            </ul>
          </article>
          <article class="panel">
            <h3 class="panel-title">University Presentation Guide</h3>
            <ol class="calc-formula-list">
              <li>Start on <strong>Calculus Dashboard</strong> to show live SQLite product data feeding all 7 charts.</li>
              <li>Use <strong>Functions & Limits</strong> to explain the reorder threshold discontinuity A(I) vs database state.</li>
              <li>Demonstrate <strong>Optimization</strong> (EOQ & Profit Max) with first and second derivative verification.</li>
              <li>Show <strong>Riemann Sums</strong> converging to the exact integral as subintervals n increase.</li>
            </ol>
          </article>
        </section>
      </div>
    `;
  }

  function renderCalculusView(view, state, calcState) {
    const E = typeof window !== "undefined" ? window.CalculusEngine : require("./mathEngine");
    const A = typeof window !== "undefined" ? window.InventoryAnalytics : require("./inventoryAnalytics");
    const C = typeof window !== "undefined" ? window.CalculusCharts : require("./svgCharts");

    switch (view) {
      case "calc-dashboard":
        return renderCalculusDashboard(state, calcState, E, A, C);
      case "calc-functions-limits":
        return renderFunctionsLimitsView(state, calcState, E, A, C);
      case "calc-differentiation":
        return renderDifferentiationView(state, calcState, E, A, C);
      case "calc-tangents":
        return renderTangentsView(state, calcState, E, A, C);
      case "calc-optimization":
        return renderOptimizationView(state, calcState, E, A, C);
      case "calc-theorems":
        return renderTheoremsView(state, calcState, E, A, C);
      case "calc-integration":
        return renderIntegrationView(state, calcState, E, A, C);
      case "calc-riemann":
        return renderRiemannView(state, calcState, E, A, C);
      case "calc-learning":
        return renderLearningCentreView();
      default:
        return renderCalculusDashboard(state, calcState, E, A, C);
    }
  }

  return {
    createDefaultCalcState,
    renderCalculusView
  };
});
