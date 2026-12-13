(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.CalculusCharts = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function escapeXml(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function niceNum(val) {
    if (!Number.isFinite(val)) return "0";
    if (Math.abs(val) >= 10000) return val.toExponential(1);
    if (Math.abs(val) >= 100) return val.toFixed(0);
    if (Math.abs(val) >= 1) return Number(val.toFixed(2)).toString();
    return Number(val.toFixed(3)).toString();
  }

  /**
   * Renders a responsive inline SVG Cartesian plot.
   * options:
   *  - width, height
   *  - xLabel, yLabel, title
   *  - xMin, xMax, yMin, yMax (optional auto-fit)
   *  - series: [{ name, color, width, dash, points: [{x, y}], shadedToZero?: boolean, fillColor?: string }]
   *  - rects: [{ x0, x1, h, fill, stroke }]
   *  - trapezoids: [{ x0, x1, y0, y1, fill, stroke }]
   *  - vLines: [{ x, color, dash, label }]
   *  - hLines: [{ y, color, dash, label }]
   *  - markers: [{ x, y, color, label, hollow?: boolean }]
   */
  function renderPlot(options) {
    const W = options.width || 680;
    const H = options.height || 310;
    const padL = 58;
    const padR = 22;
    const padT = 26;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const seriesList = Array.isArray(options.series) ? options.series : [];
    const rects = Array.isArray(options.rects) ? options.rects : [];
    const trapezoids = Array.isArray(options.trapezoids) ? options.trapezoids : [];
    const markers = Array.isArray(options.markers) ? options.markers : [];
    const vLines = Array.isArray(options.vLines) ? options.vLines : [];
    const hLines = Array.isArray(options.hLines) ? options.hLines : [];

    let xs = [];
    let ys = [];
    for (const s of seriesList) {
      for (const p of s.points || []) {
        if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
          xs.push(p.x);
          ys.push(p.y);
        }
      }
    }
    for (const r of rects) {
      if (Number.isFinite(r.x0)) xs.push(r.x0);
      if (Number.isFinite(r.x1)) xs.push(r.x1);
      if (Number.isFinite(r.h)) ys.push(r.h, 0);
    }
    for (const t of trapezoids) {
      if (Number.isFinite(t.x0)) xs.push(t.x0);
      if (Number.isFinite(t.x1)) xs.push(t.x1);
      if (Number.isFinite(t.y0) && Number.isFinite(t.y1)) ys.push(t.y0, t.y1, 0);
    }
    for (const m of markers) {
      if (Number.isFinite(m.x) && Number.isFinite(m.y)) {
        xs.push(m.x);
        ys.push(m.y);
      }
    }

    let xMin = options.xMin !== undefined ? options.xMin : (xs.length ? Math.min(...xs) : 0);
    let xMax = options.xMax !== undefined ? options.xMax : (xs.length ? Math.max(...xs) : 10);
    if (Math.abs(xMax - xMin) < 1e-9) {
      xMin -= 1;
      xMax += 1;
    }

    let yMin = options.yMin !== undefined ? options.yMin : (ys.length ? Math.min(...ys) : 0);
    let yMax = options.yMax !== undefined ? options.yMax : (ys.length ? Math.max(...ys) : 10);
    if (Math.abs(yMax - yMin) < 1e-9) {
      yMin -= 1;
      yMax += 1;
    } else if (options.yMin === undefined || options.yMax === undefined) {
      const yPad = (yMax - yMin) * 0.1;
      if (options.yMin === undefined) yMin -= yPad;
      if (options.yMax === undefined) yMax += yPad;
    }

    const toPxX = (x) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
    const toPxY = (y) => padT + plotH - ((y - yMin) / (yMax - yMin)) * plotH;

    const parts = [];
    // Background
    parts.push(`<rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="#ffffff" />`);

    // Gridlines (5x4)
    const xTicks = 5;
    const yTicks = 4;
    for (let i = 0; i <= xTicks; i += 1) {
      const xv = xMin + (i / xTicks) * (xMax - xMin);
      const px = toPxX(xv);
      parts.push(`<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + plotH}" stroke="#e6eef8" stroke-width="1" />`);
      parts.push(`<text x="${px.toFixed(1)}" y="${padT + plotH + 16}" text-anchor="middle" font-size="10.5" fill="#627086">${escapeXml(niceNum(xv))}</text>`);
    }
    for (let j = 0; j <= yTicks; j += 1) {
      const yv = yMin + (j / yTicks) * (yMax - yMin);
      const py = toPxY(yv);
      parts.push(`<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="#e6eef8" stroke-width="1" />`);
      parts.push(`<text x="${padL - 7}" y="${(py + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#627086">${escapeXml(niceNum(yv))}</text>`);
    }

    // Zero axes if inside range
    if (yMin <= 0 && yMax >= 0) {
      const y0 = toPxY(0);
      parts.push(`<line x1="${padL}" y1="${y0.toFixed(1)}" x2="${padL + plotW}" y2="${y0.toFixed(1)}" stroke="#9fb3cf" stroke-width="1.2" />`);
    }
    if (xMin <= 0 && xMax >= 0) {
      const x0 = toPxX(0);
      parts.push(`<line x1="${x0.toFixed(1)}" y1="${padT}" x2="${x0.toFixed(1)}" y2="${padT + plotH}" stroke="#9fb3cf" stroke-width="1.2" />`);
    }

    // Clip region for shapes
    const clipId = `clip-${Math.random().toString(36).slice(2, 9)}`;
    parts.push(`<defs><clipPath id="${clipId}"><rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" /></clipPath></defs>`);
    parts.push(`<g clip-path="url(#${clipId})">`);

    // Riemann Rectangles
    const baseY = toPxY(Math.max(yMin, Math.min(yMax, 0)));
    for (const r of rects) {
      const rx = toPxX(r.x0);
      const rw = Math.max(1, toPxX(r.x1) - rx);
      const ryTop = toPxY(r.h);
      const yTop = Math.min(ryTop, baseY);
      const rh = Math.abs(baseY - ryTop);
      parts.push(`<rect x="${rx.toFixed(1)}" y="${yTop.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" fill="${r.fill || "rgba(31,75,132,0.18)"}" stroke="${r.stroke || "#1f4b84"}" stroke-width="1" />`);
    }

    // Trapezoids
    for (const t of trapezoids) {
      const x0 = toPxX(t.x0).toFixed(1);
      const x1 = toPxX(t.x1).toFixed(1);
      const y0 = toPxY(t.y0).toFixed(1);
      const y1 = toPxY(t.y1).toFixed(1);
      const yb = baseY.toFixed(1);
      parts.push(`<polygon points="${x0},${yb} ${x0},${y0} ${x1},${y1} ${x1},${yb}" fill="${t.fill || "rgba(79,138,61,0.18)"}" stroke="${t.stroke || "#4f8a3d"}" stroke-width="1.1" />`);
    }

    // Reference lines
    for (const vl of vLines) {
      const px = toPxX(vl.x);
      parts.push(`<line x1="${px.toFixed(1)}" y1="${padT}" x2="${px.toFixed(1)}" y2="${padT + plotH}" stroke="${vl.color || "#db7a1d"}" stroke-width="1.4" stroke-dasharray="${vl.dash || "5,4"}" />`);
    }
    for (const hl of hLines) {
      const py = toPxY(hl.y);
      parts.push(`<line x1="${padL}" y1="${py.toFixed(1)}" x2="${padL + plotW}" y2="${py.toFixed(1)}" stroke="${hl.color || "#6d4cb3"}" stroke-width="1.3" stroke-dasharray="${hl.dash || "4,4"}" />`);
    }

    // Series paths
    for (const s of seriesList) {
      const validPts = (s.points || []).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
      if (!validPts.length) continue;

      if (s.shadedToZero && validPts.length >= 2) {
        const first = validPts[0];
        const last = validPts[validPts.length - 1];
        const areaD = [
          `M ${toPxX(first.x).toFixed(1)} ${baseY.toFixed(1)}`,
          ...validPts.map((p) => `L ${toPxX(p.x).toFixed(1)} ${toPxY(p.y).toFixed(1)}`),
          `L ${toPxX(last.x).toFixed(1)} ${baseY.toFixed(1)}`,
          "Z"
        ].join(" ");
        parts.push(`<path d="${areaD}" fill="${s.fillColor || "rgba(31,75,132,0.16)"}" />`);
      }

      const d = validPts
        .map((p, idx) => `${idx === 0 ? "M" : "L"} ${toPxX(p.x).toFixed(1)} ${toPxY(p.y).toFixed(1)}`)
        .join(" ");
      parts.push(`<path d="${d}" fill="none" stroke="${s.color || "#1f4b84"}" stroke-width="${s.width || 2.4}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ""} stroke-linecap="round" stroke-linejoin="round" />`);
    }

    // Markers
    for (const m of markers) {
      if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) continue;
      const mx = toPxX(m.x);
      const my = toPxY(m.y);
      const fill = m.hollow ? "#ffffff" : (m.color || "#bf3732");
      const stroke = m.color || "#bf3732";
      parts.push(`<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="4.8" fill="${fill}" stroke="${stroke}" stroke-width="2.2" />`);
      if (m.label) {
        const tx = Math.min(padL + plotW - 10, Math.max(padL + 10, mx + 8));
        const ty = Math.max(padT + 14, my - 8);
        parts.push(`<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" font-size="10.5" font-weight="700" fill="${stroke}">${escapeXml(m.label)}</text>`);
      }
    }

    parts.push(`</g>`);

    // Border & Axis Labels
    parts.push(`<rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="none" stroke="#c6d3e7" stroke-width="1" />`);

    if (options.xLabel) {
      parts.push(`<text x="${padL + plotW / 2}" y="${H - 6}" text-anchor="middle" font-size="11" font-weight="600" fill="#415066">${escapeXml(options.xLabel)}</text>`);
    }
    if (options.yLabel) {
      parts.push(`<text x="15" y="${padT + plotH / 2}" text-anchor="middle" font-size="11" font-weight="600" fill="#415066" transform="rotate(-90 15 ${padT + plotH / 2})">${escapeXml(options.yLabel)}</text>`);
    }

    // Vertical line labels at top
    for (const vl of vLines) {
      if (!vl.label) continue;
      const px = Math.min(padL + plotW - 35, Math.max(padL + 35, toPxX(vl.x)));
      parts.push(`<text x="${px.toFixed(1)}" y="${padT - 8}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${vl.color || "#db7a1d"}">${escapeXml(vl.label)}</text>`);
    }

    const legendItems = seriesList
      .filter((s) => s.name)
      .map((s) => `
        <span class="calc-legend-item">
          <span class="calc-legend-swatch" style="background:${s.color || "#1f4b84"}"></span>
          ${escapeXml(s.name)}
        </span>
      `)
      .join("");

    return `
      <div class="calc-chart-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="calc-svg-chart" role="img" aria-label="${escapeXml(options.title || "Mathematical Graph")}">
          ${parts.join("")}
        </svg>
        ${legendItems ? `<div class="calc-chart-legend">${legendItems}</div>` : ""}
      </div>
    `;
  }

  return {
    renderPlot
  };
});
