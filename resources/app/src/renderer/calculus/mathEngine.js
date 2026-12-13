(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalculusEngine = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function safeNum(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function fmt(value, decimals = 2) {
    if (!Number.isFinite(value)) return "Undefined";
    const fixed = Number(value.toFixed(decimals));
    return Object.is(fixed, -0) ? "0" : fixed.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals
    });
  }

  function fmtSigned(value, decimals = 2) {
    if (!Number.isFinite(value)) return "Undefined";
    const absVal = fmt(Math.abs(value), decimals);
    return value >= 0 ? `+ ${absVal}` : `- ${absVal}`;
  }

  function linspace(a, b, count = 80) {
    const n = Math.max(2, Math.trunc(count));
    const step = (b - a) / (n - 1);
    const pts = [];
    for (let i = 0; i < n; i += 1) {
      pts.push(a + i * step);
    }
    return pts;
  }

  // Numerical central-difference derivatives
  function numericalDerivative(fn, x, h = 1e-5) {
    const step = Math.max(1e-6, Math.abs(x) * 1e-5, h);
    const yPlus = fn(x + step);
    const yMinus = fn(x - step);
    if (!Number.isFinite(yPlus) || !Number.isFinite(yMinus)) return NaN;
    return (yPlus - yMinus) / (2 * step);
  }

  function numericalSecondDerivative(fn, x, h = 1e-4) {
    const step = Math.max(1e-5, Math.abs(x) * 1e-4, h);
    const yPlus = fn(x + step);
    const y0 = fn(x);
    const yMinus = fn(x - step);
    if (!Number.isFinite(yPlus) || !Number.isFinite(y0) || !Number.isFinite(yMinus)) return NaN;
    return (yPlus - 2 * y0 + yMinus) / (step * step);
  }

  // Bisection root finder on [a, b]
  function findRootBisection(fn, a, b, tol = 1e-7, maxIter = 100) {
    let lo = a;
    let hi = b;
    let flo = fn(lo);
    let fhi = fn(hi);
    if (!Number.isFinite(flo) || !Number.isFinite(fhi)) return null;
    if (Math.abs(flo) <= tol) return lo;
    if (Math.abs(fhi) <= tol) return hi;

    if (flo * fhi > 0) {
      // Scan subintervals in case of sign change inside [a, b]
      const samples = linspace(a, b, 120);
      let found = false;
      for (let i = 0; i < samples.length - 1; i += 1) {
        const x1 = samples[i];
        const x2 = samples[i + 1];
        const y1 = fn(x1);
        const y2 = fn(x2);
        if (Number.isFinite(y1) && Number.isFinite(y2)) {
          if (Math.abs(y1) <= tol) return x1;
          if (y1 * y2 <= 0) {
            lo = x1;
            hi = x2;
            flo = y1;
            fhi = y2;
            found = true;
            break;
          }
        }
      }
      if (!found) return null;
    }

    for (let iter = 0; iter < maxIter; iter += 1) {
      const mid = 0.5 * (lo + hi);
      const fmid = fn(mid);
      if (!Number.isFinite(fmid)) return null;
      if (Math.abs(fmid) <= tol || Math.abs(hi - lo) <= tol) {
        return mid;
      }
      if (flo * fmid <= 0) {
        hi = mid;
        fhi = fmid;
      } else {
        lo = mid;
        flo = fmid;
      }
    }
    return 0.5 * (lo + hi);
  }

  // CLO1: Inventory Function Models
  function buildInventoryModels(params) {
    const F = safeNum(params.F, 1200);
    const a = safeNum(params.a, 45);
    const b = safeNum(params.b, 0.25);
    const p0 = safeNum(params.p0, 180);
    const k = safeNum(params.k, 0.6);
    const d0 = safeNum(params.d0, 20);
    const d1 = safeNum(params.d1, 1.5);

    const demand = (t) => d0 + d1 * t;
    const demandInverse = (D) => (Math.abs(d1) > 1e-9 ? (D - d0) / d1 : NaN);

    const price = (q) => p0 - k * q;
    const priceInverse = (P) => (Math.abs(k) > 1e-9 ? (p0 - P) / k : NaN);

    const cost = (q) => F + a * q + b * q * q;
    const marginalCost = (q) => a + 2 * b * q;
    const secondCost = () => 2 * b;

    const avgCost = (q) => (q > 1e-9 ? F / q + a + b * q : NaN);

    const revenue = (q) => q * price(q);
    const marginalRevenue = (q) => p0 - 2 * k * q;
    const secondRevenue = () => -2 * k;

    const profit = (q) => revenue(q) - cost(q);
    const marginalProfit = (q) => marginalRevenue(q) - marginalCost(q);
    const secondProfit = () => -2 * (k + b);

    return {
      params: { F, a, b, p0, k, d0, d1 },
      demand,
      demandInverse,
      price,
      priceInverse,
      cost,
      marginalCost,
      secondCost,
      avgCost,
      revenue,
      marginalRevenue,
      secondRevenue,
      profit,
      marginalProfit,
      secondProfit
    };
  }

  // Solve quantity q >= 0 to reach target revenue R_target for R(q) = p0*q - k*q^2
  function solveTargetRevenueQuantity(p0, k, targetR) {
    if (targetR < 0) return { feasible: false, roots: [], reason: "Target revenue cannot be negative." };
    if (Math.abs(k) <= 1e-9) {
      if (Math.abs(p0) <= 1e-9) return { feasible: false, roots: [], reason: "Unit price p0 cannot be zero." };
      const q = targetR / p0;
      return q >= 0
        ? { feasible: true, roots: [q], reason: "Linear revenue R(q) = p0·q." }
        : { feasible: false, roots: [], reason: "Required quantity is negative." };
    }
    // k*q^2 - p0*q + targetR = 0
    const disc = p0 * p0 - 4 * k * targetR;
    if (disc < 0) {
      const maxR = (p0 * p0) / (4 * k);
      return {
        feasible: false,
        roots: [],
        maxRevenue: maxR,
        reason: `Target revenue (${fmt(targetR)}) exceeds maximum achievable revenue (${fmt(maxR)}).`
      };
    }
    const sqrtDisc = Math.sqrt(disc);
    const q1 = (p0 - sqrtDisc) / (2 * k);
    const q2 = (p0 + sqrtDisc) / (2 * k);
    const roots = [q1, q2].filter((q) => Number.isFinite(q) && q >= 0).sort((x, y) => x - y);
    return {
      feasible: roots.length > 0,
      roots,
      maxRevenue: k > 0 ? (p0 * p0) / (4 * k) : Infinity,
      reason: roots.length ? "Quadratic revenue equation solved." : "No non-negative quantity root."
    };
  }

  // CLO2: Limits and Continuity
  function analyzeLimitAtPoint(fn, c, deltas = [1, 0.5, 0.1, 0.01, 0.001]) {
    const leftSamples = deltas.map((d) => ({ x: c - d, y: fn(c - d), delta: d }));
    const rightSamples = deltas.map((d) => ({ x: c + d, y: fn(c + d), delta: d }));
    const eps = 1e-7;
    const leftLimit = fn(c - eps);
    const rightLimit = fn(c + eps);
    const fAtC = fn(c);
    const tol = Math.max(1e-3, Math.abs(fAtC || 0) * 1e-4);
    const limitExists = Number.isFinite(leftLimit) && Number.isFinite(rightLimit) && Math.abs(leftLimit - rightLimit) < tol;
    const continuous = limitExists && Number.isFinite(fAtC) && Math.abs(leftLimit - fAtC) < tol;
    return {
      c,
      leftSamples,
      rightSamples,
      leftLimit,
      rightLimit,
      twoSidedLimit: limitExists ? 0.5 * (leftLimit + rightLimit) : NaN,
      fAtC,
      limitExists,
      continuous
    };
  }

  function inventoryAlertPiecewise(I, R) {
    return I <= R ? 1 : 0;
  }

  // CLO3: Tangent, Normal, Linear Approximation
  function tangentAndNormal(fn, dfn, a, evalX) {
    const fa = fn(a);
    const slope = dfn(a);
    const isHorizontal = Math.abs(slope) < 1e-9;
    const tangentVal = (x) => fa + slope * (x - a);
    const normalSlope = isHorizontal ? Infinity : -1 / slope;
    const normalVal = (x) => (isHorizontal ? NaN : fa + normalSlope * (x - a));

    const exactAtX = fn(evalX);
    const approxAtX = tangentVal(evalX);
    const absError = Math.abs(exactAtX - approxAtX);
    const relErrorPct = Math.abs(exactAtX) > 1e-9 ? (absError / Math.abs(exactAtX)) * 100 : 0;

    return {
      a,
      fa,
      slope,
      isHorizontal,
      normalSlope,
      tangentAt: tangentVal,
      normalAt: normalVal,
      evalX,
      exactAtX,
      approxAtX,
      absError,
      relErrorPct,
      tangentEquation: `y = ${fmt(fa, 3)} ${fmtSigned(slope, 3)}(x - ${fmt(a, 2)})`,
      normalEquation: isHorizontal
        ? `x = ${fmt(a, 2)} (vertical normal; tangent is horizontal)`
        : `y = ${fmt(fa, 3)} ${fmtSigned(normalSlope, 3)}(x - ${fmt(a, 2)})`
    };
  }

  // CLO3: Implicit Differentiation on Budget Constraint: p*q + h*q^2 - B = 0
  function analyzeImplicitBudget(p, h, B) {
    if (p <= 0 || B <= 0 || h < 0) {
      return { valid: false, reason: "Price p > 0, budget B > 0, and holding coeff h >= 0 are required." };
    }
    let q;
    if (h < 1e-9) {
      q = B / p;
    } else {
      q = (-p + Math.sqrt(p * p + 4 * h * B)) / (2 * h);
    }
    const denom = p + 2 * h * q;
    const dqdp = denom > 1e-9 ? -q / denom : NaN;
    return {
      valid: true,
      p,
      h,
      B,
      q,
      dqdp,
      residual: p * q + h * q * q - B
    };
  }

  // CLO4: Economic Order Quantity (EOQ)
  function calculateEOQ(D, S, H) {
    if (D <= 0 || S <= 0 || H <= 0) {
      return {
        valid: false,
        reason: "Annual demand (D), ordering cost (S), and annual holding cost per unit (H) must all be strictly positive."
      };
    }
    const qStar = Math.sqrt((2 * D * S) / H);
    const orderingCost = (D * S) / qStar;
    const holdingCost = (H * qStar) / 2;
    const totalCost = orderingCost + holdingCost;
    const numOrders = D / qStar;
    const avgInventory = qStar / 2;
    const firstDerivAtQStar = -(D * S) / (qStar * qStar) + H / 2;
    const secondDerivAtQStar = (2 * D * S) / Math.pow(qStar, 3);

    return {
      valid: true,
      D,
      S,
      H,
      qStar,
      orderingCost,
      holdingCost,
      totalCost,
      numOrders,
      avgInventory,
      firstDerivAtQStar,
      secondDerivAtQStar,
      isMinimum: secondDerivAtQStar > 0
    };
  }

  // CLO4: Profit Maximization for pi(q) = -F + (p0 - a)*q - (k + b)*q^2
  function optimizeProfit(params) {
    const F = safeNum(params.F, 1200);
    const a = safeNum(params.a, 45);
    const b = safeNum(params.b, 0.25);
    const p0 = safeNum(params.p0, 180);
    const k = safeNum(params.k, 0.6);

    const linearTerm = p0 - a;
    const quadCoeff = k + b; // pi(q) = -F + linearTerm*q - quadCoeff*q^2
    if (quadCoeff <= 1e-9) {
      return {
        valid: false,
        reason: "Concave downward profit requires (k + b) > 0 so that π''(q) < 0."
      };
    }
    const rawQStar = linearTerm / (2 * quadCoeff);
    const qStar = Math.max(0, rawQStar);
    const maxProfit = -F + linearTerm * qStar - quadCoeff * qStar * qStar;
    const secondDeriv = -2 * quadCoeff;
    return {
      valid: true,
      qStar,
      rawQStar,
      clampedToZero: rawQStar < 0,
      maxProfit,
      secondDeriv,
      isMaximum: secondDeriv < 0 && rawQStar >= 0,
      revenueAtQStar: p0 * qStar - k * qStar * qStar,
      costAtQStar: F + a * qStar + b * qStar * qStar
    };
  }

  // CLO4: Rolle's Theorem & Mean Value Theorem
  function analyzeRolleAndMVT(fn, dfn, d2fn, a, b) {
    if (b <= a) {
      return { valid: false, reason: "Interval requires b > a." };
    }
    const fa = fn(a);
    const fb = fn(b);
    const avgSlope = (fb - fa) / (b - a);
    const rolleConditionMet = Math.abs(fa - fb) < 1e-2;
    const mvtC = findRootBisection((x) => dfn(x) - avgSlope, a, b);
    const rolleC = rolleConditionMet ? findRootBisection(dfn, a, b) : null;
    const mid = 0.5 * (a + b);
    const d2Mid = d2fn(mid);
    const inflectionPoint = findRootBisection(d2fn, a, b);

    return {
      valid: true,
      a,
      b,
      fa,
      fb,
      avgSlope,
      rolleConditionMet,
      rolleC,
      mvtC,
      d2Mid,
      concavityAtMid: d2Mid > 1e-6 ? "Concave Upward (f''(x) > 0)" : d2Mid < -1e-6 ? "Concave Downward (f''(x) < 0)" : "Near Inflection (f''(x) ≈ 0)",
      inflectionPoint
    };
  }

  // CLO5: Analytical Definite Integral for Linear Demand D(t) = d0 + d1*t
  function integrateLinearDemand(d0, d1, t1, t2) {
    const antideriv = (t) => d0 * t + 0.5 * d1 * t * t;
    const F1 = antideriv(t1);
    const F2 = antideriv(t2);
    return {
      F1,
      F2,
      definiteValue: F2 - F1,
      antideriv
    };
  }

  // CLO5: Riemann Sums & Numerical Integration for continuous function f(x) on [a, b]
  function riemannSumsFunction(fn, a, b, n, exactIntegral = null) {
    const subintervals = Math.max(1, Math.trunc(n));
    const dx = (b - a) / subintervals;
    let left = 0;
    let right = 0;
    let midpoint = 0;
    let trapezoidal = 0;

    const rectsLeft = [];
    const rectsRight = [];
    const rectsMid = [];
    const trapPoints = [];

    for (let i = 0; i < subintervals; i += 1) {
      const x0 = a + i * dx;
      const x1 = x0 + dx;
      const xm = 0.5 * (x0 + x1);
      const y0 = fn(x0);
      const y1 = fn(x1);
      const ym = fn(xm);

      left += y0 * dx;
      right += y1 * dx;
      midpoint += ym * dx;
      trapezoidal += 0.5 * (y0 + y1) * dx;

      rectsLeft.push({ x0, x1, h: y0 });
      rectsRight.push({ x0, x1, h: y1 });
      rectsMid.push({ x0, x1, h: ym });
      trapPoints.push({ x0, x1, y0, y1 });
    }

    // High-accuracy Simpson's rule reference if exactIntegral is not provided
    let reference = exactIntegral;
    if (reference === null || !Number.isFinite(reference)) {
      const simpsonN = 200;
      const h = (b - a) / simpsonN;
      let sum = fn(a) + fn(b);
      for (let i = 1; i < simpsonN; i += 1) {
        sum += (i % 2 === 0 ? 2 : 4) * fn(a + i * h);
      }
      reference = (h / 3) * sum;
    }

    return {
      a,
      b,
      n: subintervals,
      dx,
      left,
      right,
      midpoint,
      trapezoidal,
      reference,
      errors: {
        left: Math.abs(reference - left),
        right: Math.abs(reference - right),
        midpoint: Math.abs(reference - midpoint),
        trapezoidal: Math.abs(reference - trapezoidal)
      },
      rectsLeft,
      rectsRight,
      rectsMid,
      trapPoints
    };
  }

  // CLO5: Riemann Sums on Discrete Historical Sales Array
  function riemannSumsDiscrete(values, subintervalsRequested) {
    if (!Array.isArray(values) || values.length === 0) {
      return { valid: false, reason: "No historical daily sales records available." };
    }
    const actualTotal = values.reduce((acc, v) => acc + safeNum(v, 0), 0);
    const N = values.length;
    const k = Math.max(1, Math.min(N, Math.trunc(subintervalsRequested || N)));
    const dx = N / k;

    const sampleAt = (t) => {
      const idx = Math.min(N - 1, Math.max(0, Math.floor(t)));
      return safeNum(values[idx], 0);
    };

    let left = 0;
    let right = 0;
    let midpoint = 0;
    let trapezoidal = 0;

    for (let i = 0; i < k; i += 1) {
      const t0 = i * dx;
      const t1 = Math.min(N - 1, (i + 1) * dx);
      const tm = 0.5 * (t0 + t1);
      const y0 = sampleAt(t0);
      const y1 = sampleAt(t1);
      const ym = sampleAt(tm);

      left += y0 * dx;
      right += y1 * dx;
      midpoint += ym * dx;
      trapezoidal += 0.5 * (y0 + y1) * dx;
    }

    return {
      valid: true,
      days: N,
      subintervals: k,
      dx,
      actualTotal,
      left,
      right,
      midpoint,
      trapezoidal,
      errors: {
        left: Math.abs(actualTotal - left),
        right: Math.abs(actualTotal - right),
        midpoint: Math.abs(actualTotal - midpoint),
        trapezoidal: Math.abs(actualTotal - trapezoidal)
      }
    };
  }

  // CLO5: Integration Techniques (Educational / Analytical)
  function integrationBySubstitution(m, c, power, a, b) {
    // ∫ (m*t + c)^power dt from a to b
    if (Math.abs(m) < 1e-9 || power === -1) {
      return { valid: false, reason: "Requires m != 0 and power != -1 for power-rule substitution." };
    }
    const F = (t) => Math.pow(m * t + c, power + 1) / (m * (power + 1));
    const definite = F(b) - F(a);
    return {
      valid: true,
      m,
      c,
      power,
      a,
      b,
      definite,
      antiderivativeText: `(${fmt(m)}t ${fmtSigned(c)})^${power + 1} / ${fmt(m * (power + 1))} + C`
    };
  }

  function integrationByParts(alpha, beta, a, b) {
    // ∫ t * (alpha + beta * t) dt = alpha * t^2 / 2 + beta * t^3 / 3 + C
    // Using u = t -> du = dt; dv = (alpha + beta*t)dt -> v = alpha*t + beta*t^2/2
    const F = (t) => 0.5 * alpha * t * t + (beta / 3) * t * t * t;
    const definite = F(b) - F(a);
    return {
      valid: true,
      alpha,
      beta,
      a,
      b,
      definite,
      antiderivativeText: `${fmt(0.5 * alpha, 3)}t² + ${fmt(beta / 3, 3)}t³ + C`
    };
  }

  function integrationByPartialFractions(K, r1, r2, a, b) {
    // ∫ K / ((t + r1)(t + r2)) dt, requires t + r1 > 0 and t + r2 > 0 on [a, b] and r1 != r2
    if (Math.abs(r1 - r2) < 1e-9) {
      return { valid: false, reason: "Distinct linear factors require r₁ ≠ r₂." };
    }
    if (a + r1 <= 0 || b + r1 <= 0 || a + r2 <= 0 || b + r2 <= 0) {
      return { valid: false, reason: "Interval [a, b] must avoid vertical asymptotes (t + r₁ > 0 and t + r₂ > 0)." };
    }
    // K / ((t+r1)(t+r2)) = A/(t+r1) + B/(t+r2)
    // K = A(t+r2) + B(t+r1) => at t=-r1: A = K/(r2-r1), at t=-r2: B = K/(r1-r2)
    const A = K / (r2 - r1);
    const B = K / (r1 - r2);
    const F = (t) => A * Math.log(Math.abs(t + r1)) + B * Math.log(Math.abs(t + r2));
    const definite = F(b) - F(a);
    return {
      valid: true,
      K,
      r1,
      r2,
      A,
      B,
      a,
      b,
      definite,
      antiderivativeText: `${fmt(A, 3)}·ln|t ${fmtSigned(r1)}| ${fmtSigned(B, 3)}·ln|t ${fmtSigned(r2)}| + C`
    };
  }

  return {
    safeNum,
    fmt,
    fmtSigned,
    linspace,
    numericalDerivative,
    numericalSecondDerivative,
    findRootBisection,
    buildInventoryModels,
    solveTargetRevenueQuantity,
    analyzeLimitAtPoint,
    inventoryAlertPiecewise,
    tangentAndNormal,
    analyzeImplicitBudget,
    calculateEOQ,
    optimizeProfit,
    analyzeRolleAndMVT,
    integrateLinearDemand,
    riemannSumsFunction,
    riemannSumsDiscrete,
    integrationBySubstitution,
    integrationByParts,
    integrationByPartialFractions
  };
});
