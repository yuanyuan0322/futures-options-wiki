// ===================== 通用工具 =====================

function erf(x) {
  // Abramowitz-Stegun 近似
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741,
        a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}

function normCDF(x) {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}

function normPDF(x) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

function fmt(n, decimals = 2) {
  if (!isFinite(n)) return "--";
  return n.toLocaleString("zh-CN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function bindRange(id, onChange) {
  const el = document.getElementById(id);
  const valEl = document.getElementById(id + "-val");
  if (!el) return;
  const update = () => {
    if (valEl) valEl.textContent = el.value;
    onChange();
  };
  el.addEventListener("input", update);
  return update;
}

function drawAxes(ctx, w, h, padding) {
  ctx.strokeStyle = "#2a2f3d";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding.l, padding.t);
  ctx.lineTo(padding.l, h - padding.b);
  ctx.lineTo(w - padding.r, h - padding.b);
  ctx.stroke();
}

// ===================== Black-Scholes 期权定价 =====================

function blackScholes(S, K, T, sigma, r, type) {
  if (T <= 0) T = 0.0001;
  if (sigma <= 0) sigma = 0.0001;
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + (sigma * sigma) / 2) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const Nd1 = normCDF(d1);
  const Nd2 = normCDF(d2);
  const nd1 = normPDF(d1);
  const discK = K * Math.exp(-r * T);

  let price, delta, theta, rho;
  if (type === "call") {
    price = S * Nd1 - discK * Nd2;
    delta = Nd1;
    theta = (-(S * nd1 * sigma) / (2 * sqrtT) - r * discK * Nd2) / 365;
    rho = (discK * T * Nd2) / 100;
  } else {
    const Nnd1 = normCDF(-d1);
    const Nnd2 = normCDF(-d2);
    price = discK * Nnd2 - S * Nnd1;
    delta = Nd1 - 1;
    theta = (-(S * nd1 * sigma) / (2 * sqrtT) + r * discK * Nnd2) / 365;
    rho = (-discK * T * Nnd2) / 100;
  }
  const gamma = nd1 / (S * sigma * sqrtT);
  const vega = (S * nd1 * sqrtT) / 100;

  return { price, delta, gamma, vega, theta, rho };
}

function initOptionPricing() {
  const chart = document.getElementById("opt-chart");
  if (!chart) return;
  const ctx = chart.getContext("2d");

  function getType() {
    return document.querySelector('input[name="opt-type"]:checked').value;
  }

  function recalc() {
    const S = parseFloat(document.getElementById("opt-S").value);
    const K = parseFloat(document.getElementById("opt-K").value);
    const days = parseFloat(document.getElementById("opt-T").value);
    const T = days / 365;
    const sigma = parseFloat(document.getElementById("opt-sigma").value) / 100;
    const r = parseFloat(document.getElementById("opt-r").value) / 100;
    const type = getType();

    const res = blackScholes(S, K, T, sigma, r, type);
    const intrinsic = type === "call" ? Math.max(S - K, 0) : Math.max(K - S, 0);
    const timeValue = res.price - intrinsic;

    document.getElementById("res-price").textContent = fmt(res.price);
    document.getElementById("res-intrinsic").textContent = fmt(intrinsic);
    document.getElementById("res-timevalue").textContent = fmt(timeValue);
    document.getElementById("res-delta").textContent = fmt(res.delta, 4);
    document.getElementById("res-gamma").textContent = fmt(res.gamma, 4);
    document.getElementById("res-vega").textContent = fmt(res.vega, 4);
    document.getElementById("res-theta").textContent = fmt(res.theta, 4);
    document.getElementById("res-rho").textContent = fmt(res.rho, 4);

    drawOptChart(S, K, T, sigma, r, type);
  }

  function drawOptChart(S, K, T, sigma, r, type) {
    const w = chart.width, h = chart.height;
    const padding = { l: 50, r: 20, t: 20, b: 30 };
    ctx.clearRect(0, 0, w, h);
    drawAxes(ctx, w, h, padding);

    const sMin = Math.max(1, S * 0.3);
    const sMax = S * 1.7;
    const points = [];
    let maxPrice = 0;
    for (let i = 0; i <= 100; i++) {
      const s = sMin + (sMax - sMin) * (i / 100);
      const p = blackScholes(s, K, T, sigma, r, type).price;
      points.push([s, p]);
      if (p > maxPrice) maxPrice = p;
    }
    maxPrice = Math.max(maxPrice, 1);

    const xScale = (s) => padding.l + ((s - sMin) / (sMax - sMin)) * (w - padding.l - padding.r);
    const yScale = (p) => h - padding.b - (p / maxPrice) * (h - padding.t - padding.b);

    // 当前标的价格的竖线
    ctx.strokeStyle = "#f0a93b";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(xScale(S), padding.t);
    ctx.lineTo(xScale(S), h - padding.b);
    ctx.stroke();
    ctx.setLineDash([]);

    // 曲线
    ctx.strokeStyle = "#4f9cff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach(([s, p], i) => {
      const x = xScale(s), y = yScale(p);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    ctx.fillStyle = "#9aa3b5";
    ctx.font = "12px sans-serif";
    ctx.fillText(sMin.toFixed(0), padding.l, h - 10);
    ctx.fillText(sMax.toFixed(0), w - padding.r - 30, h - 10);
    ctx.fillText(maxPrice.toFixed(1), 5, padding.t + 10);
    ctx.fillText("S=" + S.toFixed(1), xScale(S) + 4, padding.t + 12);
  }

  ["opt-S", "opt-K", "opt-T", "opt-sigma", "opt-r"].forEach((id) => bindRange(id, recalc));
  document.querySelectorAll('input[name="opt-type"]').forEach((r) => r.addEventListener("change", recalc));
  recalc();
}

// ===================== 期货定价（持有成本模型） =====================

function initFuturesPricing() {
  const chart = document.getElementById("fut-chart");
  if (!chart) return;
  const ctx = chart.getContext("2d");

  function theoreticalF(S, r, c, y, T) {
    return S * Math.exp((r + c - y) * T);
  }

  function recalc() {
    const S = parseFloat(document.getElementById("fut-S").value);
    const r = parseFloat(document.getElementById("fut-r").value) / 100;
    const c = parseFloat(document.getElementById("fut-c").value) / 100;
    const y = parseFloat(document.getElementById("fut-y").value) / 100;
    const days = parseFloat(document.getElementById("fut-T").value);
    const T = days / 365;

    const F = theoreticalF(S, r, c, y, T);
    const basis = S - F;

    document.getElementById("fut-price").textContent = fmt(F);
    document.getElementById("fut-basis").textContent = fmt(basis);
    const stateEl = document.getElementById("fut-state");
    if (F > S) {
      stateEl.textContent = "正向市场（升水）";
      stateEl.style.color = "var(--up)";
    } else if (F < S) {
      stateEl.textContent = "反向市场（贴水）";
      stateEl.style.color = "var(--down)";
    } else {
      stateEl.textContent = "持平";
      stateEl.style.color = "var(--text)";
    }

    drawFutChart(S, r, c, y);
  }

  function drawFutChart(S, r, c, y) {
    const w = chart.width, h = chart.height;
    const padding = { l: 60, r: 20, t: 20, b: 30 };
    ctx.clearRect(0, 0, w, h);
    drawAxes(ctx, w, h, padding);

    const maxDays = 365;
    const points = [];
    let minF = Infinity, maxF = -Infinity;
    for (let d = 0; d <= maxDays; d += 5) {
      const T = d / 365;
      const F = theoreticalF(S, r, c, y, T);
      points.push([d, F]);
      if (F < minF) minF = F;
      if (F > maxF) maxF = F;
    }
    minF = Math.min(minF, S) * 0.98;
    maxF = Math.max(maxF, S) * 1.02;

    const xScale = (d) => padding.l + (d / maxDays) * (w - padding.l - padding.r);
    const yScale = (f) => h - padding.b - ((f - minF) / (maxF - minF)) * (h - padding.t - padding.b);

    // 现货水平参考线
    ctx.strokeStyle = "#9aa3b5";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(padding.l, yScale(S));
    ctx.lineTo(w - padding.r, yScale(S));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = "#4f9cff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach(([d, f], i) => {
      const x = xScale(d), y2 = yScale(f);
      if (i === 0) ctx.moveTo(x, y2); else ctx.lineTo(x, y2);
    });
    ctx.stroke();

    ctx.fillStyle = "#9aa3b5";
    ctx.font = "12px sans-serif";
    ctx.fillText("0天", padding.l, h - 10);
    ctx.fillText(maxDays + "天", w - padding.r - 30, h - 10);
    ctx.fillText("现货 S=" + S.toFixed(0), padding.l + 4, yScale(S) - 6);
  }

  ["fut-S", "fut-r", "fut-c", "fut-y", "fut-T"].forEach((id) => bindRange(id, recalc));
  recalc();
}

// ===================== 保证金 / 盈亏模拟器 =====================

function initMarginSim() {
  const panel = document.getElementById("margin-sim");
  if (!panel) return;

  function getDir() {
    return document.querySelector('input[name="margin-dir"]:checked').value;
  }

  function recalc() {
    const mult = parseFloat(document.getElementById("margin-mult").value);
    const lots = parseFloat(document.getElementById("margin-lots").value);
    const open = parseFloat(document.getElementById("margin-open").value);
    const now = parseFloat(document.getElementById("margin-now").value);
    const ratio = parseFloat(document.getElementById("margin-ratio").value) / 100;
    const dir = getDir();

    const notional = open * mult * lots;
    const usedMargin = notional * ratio;
    const priceDiff = dir === "long" ? (now - open) : (open - now);
    const pnl = priceDiff * mult * lots;
    const pnlRatio = usedMargin !== 0 ? (pnl / usedMargin) * 100 : 0;
    const leverage = ratio !== 0 ? 1 / ratio : 0;

    document.getElementById("margin-notional").textContent = fmt(notional, 0);
    document.getElementById("margin-used").textContent = fmt(usedMargin, 0);

    const pnlEl = document.getElementById("margin-pnl");
    pnlEl.textContent = (pnl >= 0 ? "+" : "") + fmt(pnl, 0);
    pnlEl.style.color = pnl >= 0 ? "var(--up)" : "var(--down)";

    const pnlRatioEl = document.getElementById("margin-pnl-ratio");
    pnlRatioEl.textContent = (pnlRatio >= 0 ? "+" : "") + fmt(pnlRatio, 1) + "%";
    pnlRatioEl.style.color = pnlRatio >= 0 ? "var(--up)" : "var(--down)";

    document.getElementById("margin-leverage").textContent = fmt(leverage, 1) + " 倍";

    const warnEl = document.getElementById("margin-warning");
    const explainEl = document.getElementById("margin-explain");
    if (pnl < 0 && Math.abs(pnl) >= usedMargin) {
      warnEl.textContent = "⚠ 亏损已超过保证金，存在强行平仓风险";
      warnEl.style.color = "var(--up)";
    } else if (pnl < 0 && Math.abs(pnl) >= usedMargin * 0.7) {
      warnEl.textContent = "亏损接近保证金 70%，需关注追加保证金";
      warnEl.style.color = "var(--warn)";
    } else {
      warnEl.textContent = "暂无强平风险";
      warnEl.style.color = "var(--down)";
    }

    explainEl.textContent =
      `当前用 ${fmt(usedMargin, 0)} 元保证金控制了价值 ${fmt(notional, 0)} 元的合约头寸，杠杆约为 ${fmt(leverage, 1)} 倍。` +
      `标的价格从 ${open} 移动到 ${now}（${dir === "long" ? "做多" : "做空"}方向），` +
      `产生浮动盈亏 ${fmt(pnl, 0)} 元，相当于保证金的 ${fmt(pnlRatio, 1)}%。` +
      `这说明价格只需小幅波动，保证金账户的盈亏比例就会被显著放大，这正是杠杆交易的风险所在。`;
  }

  ["margin-mult", "margin-lots", "margin-open", "margin-now", "margin-ratio"].forEach((id) => bindRange(id, recalc));
  document.querySelectorAll('input[name="margin-dir"]').forEach((r) => r.addEventListener("change", recalc));
  recalc();
}

// ===================== 期权盈亏图 =====================

function legPayoff(spotArr, side, type, K, premium, qty) {
  return spotArr.map((S) => {
    let intrinsic = type === "call" ? Math.max(S - K, 0) : Math.max(K - S, 0);
    let pnl = side === "buy" ? (intrinsic - premium) : (premium - intrinsic);
    return pnl * qty;
  });
}

function initPayoffDiagram() {
  const chart = document.getElementById("payoff-chart");
  if (!chart) return;
  const ctx = chart.getContext("2d");
  const leg2Enable = document.getElementById("leg2-enable");
  const leg2Fields = document.getElementById("leg2-fields");

  function leg1Params() {
    return {
      side: document.querySelector('input[name="leg1-side"]:checked').value,
      type: document.querySelector('input[name="leg1-type"]:checked').value,
      K: parseFloat(document.getElementById("leg1-K").value),
      premium: parseFloat(document.getElementById("leg1-premium").value),
      qty: parseFloat(document.getElementById("leg1-qty").value),
    };
  }
  function leg2Params() {
    return {
      side: document.querySelector('input[name="leg2-side"]:checked').value,
      type: document.querySelector('input[name="leg2-type"]:checked').value,
      K: parseFloat(document.getElementById("leg2-K").value),
      premium: parseFloat(document.getElementById("leg2-premium").value),
      qty: parseFloat(document.getElementById("leg2-qty").value),
    };
  }

  function recalc() {
    leg2Fields.style.opacity = leg2Enable.checked ? "1" : "0.4";
    Array.from(leg2Fields.querySelectorAll("input")).forEach((el) => (el.disabled = !leg2Enable.checked));

    const l1 = leg1Params();
    const l2 = leg2Enable.checked ? leg2Params() : null;

    const centerK = l2 ? (l1.K + l2.K) / 2 : l1.K;
    const sMin = Math.max(1, centerK * 0.4);
    const sMax = centerK * 1.6;
    const N = 200;
    const spots = [];
    for (let i = 0; i <= N; i++) spots.push(sMin + (sMax - sMin) * (i / N));

    const p1 = legPayoff(spots, l1.side, l1.type, l1.K, l1.premium, l1.qty);
    const p2 = l2 ? legPayoff(spots, l2.side, l2.type, l2.K, l2.premium, l2.qty) : spots.map(() => 0);
    const total = p1.map((v, i) => v + p2[i]);

    const maxProfit = Math.max(...total);
    const maxLoss = Math.min(...total);
    const risingAtEdge = total[total.length - 1] > total[total.length - 6];
    const fallingAtLeftEdge = total[5] > total[0];
    document.getElementById("payoff-maxprofit").textContent =
      (total[total.length - 1] === maxProfit && risingAtEdge) || (total[0] === maxProfit && fallingAtLeftEdge)
        ? "理论无限"
        : "+" + fmt(maxProfit, 0);
    document.getElementById("payoff-maxloss").textContent = fmt(maxLoss, 0);

    // 盈亏平衡点：寻找符号变化处
    const breakevens = [];
    for (let i = 1; i < total.length; i++) {
      if ((total[i - 1] < 0 && total[i] >= 0) || (total[i - 1] > 0 && total[i] <= 0)) {
        breakevens.push(spots[i].toFixed(1));
      }
    }
    document.getElementById("payoff-breakeven").textContent = breakevens.length ? breakevens.join(" / ") : "--";

    drawPayoffChart(spots, total, centerK);
  }

  function drawPayoffChart(spots, total, centerK) {
    const w = chart.width, h = chart.height;
    const padding = { l: 60, r: 20, t: 20, b: 30 };
    ctx.clearRect(0, 0, w, h);

    const sMin = spots[0], sMax = spots[spots.length - 1];
    let minP = Math.min(...total, 0), maxP = Math.max(...total, 0);
    const pad = (maxP - minP) * 0.1 || 1;
    minP -= pad; maxP += pad;

    const xScale = (s) => padding.l + ((s - sMin) / (sMax - sMin)) * (w - padding.l - padding.r);
    const yScale = (p) => padding.t + (1 - (p - minP) / (maxP - minP)) * (h - padding.t - padding.b);

    drawAxes(ctx, w, h, padding);

    // 零盈亏水平线
    ctx.strokeStyle = "#2a2f3d";
    ctx.beginPath();
    ctx.moveTo(padding.l, yScale(0));
    ctx.lineTo(w - padding.r, yScale(0));
    ctx.stroke();

    // 盈亏曲线，盈利绿色填充，亏损红色填充
    ctx.beginPath();
    total.forEach((p, i) => {
      const x = xScale(spots[i]), y = yScale(p);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = "#4f9cff";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = "#9aa3b5";
    ctx.font = "12px sans-serif";
    ctx.fillText(sMin.toFixed(0), padding.l, h - 10);
    ctx.fillText(sMax.toFixed(0), w - padding.r - 30, h - 10);
    ctx.fillText("0", padding.l - 16, yScale(0) + 4);
    ctx.fillText("盈亏", 5, padding.t + 10);
  }

  [
    "leg1-K", "leg1-premium", "leg1-qty",
    "leg2-K", "leg2-premium", "leg2-qty",
  ].forEach((id) => bindRange(id, recalc));
  document.querySelectorAll('input[name="leg1-side"], input[name="leg1-type"], input[name="leg2-side"], input[name="leg2-type"]')
    .forEach((r) => r.addEventListener("change", recalc));
  leg2Enable.addEventListener("change", recalc);

  recalc();
}

// ===================== Tab 切换 =====================

function initCalcTabs() {
  const tabs = document.querySelectorAll(".calc-tabs button");
  const panels = document.querySelectorAll(".calc-panel");
  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabs.forEach((b) => b.classList.remove("active"));
      panels.forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.panel).classList.add("active");
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initCalcTabs();
  initOptionPricing();
  initFuturesPricing();
  initMarginSim();
  initPayoffDiagram();
});
