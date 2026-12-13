# Calculus-Integrated Smart Inventory Management System (MTH-106)

## Overview
This desktop application extends the existing Electron + SQLite Inventory Management System with a comprehensive **Calculus & Mathematical Applications** suite aligned with **MTH-106: Calculus and Analytical Geometry**. All existing operational features (Customers, Vendors, Products, Purchases, Sales, Batch-wise Inventory, Reports, PDF Receipts, and Database Backup/Import) are fully preserved.

## New Architecture
- `src/renderer/calculus/mathEngine.js`: Pure-JavaScript offline mathematical engine (functions, limits, numerical & analytical derivatives, tangents/normals, linear approximation, implicit differentiation, EOQ & profit optimization, Rolle's/MVT root-finding, analytical integrals, substitution, integration by parts, partial fractions, and Riemann sums).
- `src/renderer/calculus/inventoryAnalytics.js`: Bridges live SQLite data (`products`, `sales`, `inventory`) to the mathematical models, computing historical daily sales series and OLS linear demand estimates (explicitly labeled vs. user-defined models).
- `src/renderer/calculus/svgCharts.js`: Zero-dependency inline SVG plotting engine supporting multi-series curves, shaded areas under curves, Riemann rectangles/trapezoids, tangent/normal lines, and discontinuity markers.
- `src/renderer/calculus/calculusViews.js`: Implements all 9 Calculus submodules with interactive controls and an 8-part **MATHEMATICAL WORKING** panel in every analytical view.

## MTH-106 CLO Mapping Table

| CLO | Syllabus Topics | Inventory Management Application | Application Submodule(s) |
| :--- | :--- | :--- | :--- |
| **CLO1** | Functions, domain, range, linear/quadratic/polynomial/rational functions, inverse functions | Demand `D(t)`, Cost `C(q)`, Revenue `R(q)`, Profit `π(q)`, Average Cost `AC(q)`, and Target Revenue inverse solver | Functions, Limits & Continuity |
| **CLO2** | Limits (left-hand, right-hand, two-sided, at infinity), continuity, discontinuities | Convergence tables around `c`, `lim(q→∞) AC(q)`, and piecewise Reorder Alert `A(I)` jump discontinuity at `I = R` | Functions, Limits & Continuity |
| **CLO3** | Differentiation, geometric/physical meaning, rates of change, power/product/quotient/chain rules, tangents, normals, linear approximation, implicit differentiation | Marginal Cost `MC(q)`, Marginal Revenue `MR(q)`, Marginal Profit `π'(q)`, depletion rate `dI/dt = -D(t)`, Tangent/Normal & `L(x)` estimation, Budget constraint `dq/dp = -q/(p + 2hq)` | Differentiation & Rates; Tangents, Normals & Approximation |
| **CLO4** | Extreme values, maxima/minima, 1st & 2nd derivative tests, Rolle's Theorem, Mean Value Theorem, concavity & inflection points | Economic Order Quantity `Q* = √(2DS/H)` (`TC''(Q*) > 0`), Profit Maximization (`π''(q*) < 0`), Min Average Cost, Rolle's & MVT `c ∈ (a,b)` verification | Optimization & EOQ; Rolle's & Mean Value Theorem |
| **CLO5** | Indefinite/definite integrals, substitution, integration by parts, partial fractions, Fundamental Theorem of Calculus, Riemann sums, area under the curve | Cumulative demand `Q = ∫D(t)dt`, shaded area under demand curve, Substitution/Parts/Partial Fractions models, Left/Right/Midpoint/Trapezoidal Riemann sums vs historical sales | Integration & Cumulative Analysis; Numerical & Riemann Sums |

## Verification
All mathematical modules and existing SQLite database operations are verified offline via `tests/verify_calculus_and_db.js` using Node.js (`node:sqlite` + `node:assert`).
