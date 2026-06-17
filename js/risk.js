// ===================== 风险测算：Tab 切换 =====================

function initRiskTabs() {
  const tabs = document.querySelectorAll(".risk-tabs button");
  const panels = document.querySelectorAll(".risk-panel");
  if (!tabs.length) return;
  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabs.forEach((b) => b.classList.remove("active"));
      panels.forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.panel).classList.add("active");
    });
  });
}

function riskStatus(riskDegree, equity, warnThresh, liqThresh) {
  if (equity <= 0) return "danger";
  if (riskDegree >= liqThresh) return "danger";
  if (riskDegree >= warnThresh) return "warn";
  return "safe";
}

function statusLabel(status) {
  return status === "danger" ? "穿仓/强平" : status === "warn" ? "预警" : "安全";
}

function setMeter(fillEl, riskDegree, warnThresh, liqThresh) {
  const pct = Math.max(0, Math.min(150, riskDegree));
  fillEl.style.width = (pct / 150) * 100 + "%";
  if (riskDegree >= liqThresh) fillEl.style.background = "var(--up)";
  else if (riskDegree >= warnThresh) fillEl.style.background = "var(--warn)";
  else fillEl.style.background = "var(--down)";
}

const SHOCKS = [-30, -20, -15, -10, -7, -5, -3, -1, 0, 1, 3, 5, 7, 10, 15, 20, 30];

// ===================== 期货持仓风险测算 =====================

function initFuturesRisk() {
  const panel = document.getElementById("risk-futures");
  if (!panel) return;

  function getDir() {
    return document.querySelector('input[name="rf-dir"]:checked').value === "long" ? 1 : -1;
  }

  function recalc() {
    const E0 = parseFloat(document.getElementById("rf-equity").value);
    const mult = parseFloat(document.getElementById("rf-mult").value);
    const lots = parseFloat(document.getElementById("rf-lots").value);
    const S0 = parseFloat(document.getElementById("rf-open").value);
    const ratio = parseFloat(document.getElementById("rf-ratio").value) / 100;
    const warnThresh = parseFloat(document.getElementById("rf-warn").value);
    const liqThresh = parseFloat(document.getElementById("rf-liq").value);
    const dir = getDir();

    const notional = S0 * mult * lots;
    const margin = notional * ratio;
    const leverage = ratio !== 0 ? 1 / ratio : 0;
    const currentRisk = E0 !== 0 ? (margin / E0) * 100 : Infinity;

    document.getElementById("rf-notional").textContent = fmt(notional, 0);
    document.getElementById("rf-margin").textContent = fmt(margin, 0);
    document.getElementById("rf-leverage").textContent = fmt(leverage, 1) + " 倍";
    document.getElementById("rf-current-risk").textContent = fmt(currentRisk, 1) + "%";
    setMeter(document.getElementById("rf-meter-fill"), currentRisk, warnThresh, liqThresh);

    // 价格 S 满足 margin / (E0 + (S-S0)*mult*lots*dir) = thresh%
    function priceForRisk(threshPct) {
      const denom = mult * lots * dir;
      if (denom === 0) return NaN;
      const targetEquity = margin / (threshPct / 100);
      const pnlNeeded = targetEquity - E0;
      return S0 + pnlNeeded / denom;
    }
    function priceForWipeout() {
      const denom = mult * lots * dir;
      if (denom === 0) return NaN;
      return S0 - E0 / denom;
    }

    const warnPrice = priceForRisk(warnThresh);
    const liqPrice = priceForRisk(liqThresh);
    const wipeoutPrice = priceForWipeout();

    document.getElementById("rf-warn-price").textContent = warnPrice > 0 ? fmt(warnPrice, 1) : "不会触及";
    document.getElementById("rf-liq-price").textContent = liqPrice > 0 ? fmt(liqPrice, 1) : "不会触及";
    document.getElementById("rf-wipeout-price").textContent = wipeoutPrice > 0 ? fmt(wipeoutPrice, 1) : "不会触及";

    // 情景压力测试
    const tbody = document.getElementById("rf-scenario-body");
    tbody.innerHTML = "";
    SHOCKS.forEach((shockPct) => {
      const S = S0 * (1 + shockPct / 100);
      const pnl = (S - S0) * mult * lots * dir;
      const equity = E0 + pnl;
      const riskDegree = equity > 0 ? (margin / equity) * 100 : Infinity;
      const status = riskStatus(riskDegree, equity, warnThresh, liqThresh);

      const tr = document.createElement("tr");
      if (status === "danger") tr.className = "row-danger";
      else if (status === "warn") tr.className = "row-warn";

      const riskDisplay = equity > 0 ? fmt(riskDegree, 1) + "%" : "穿仓";
      tr.innerHTML = `
        <td>${shockPct >= 0 ? "+" : ""}${shockPct}%</td>
        <td>${fmt(S, 1)}</td>
        <td style="color:${pnl >= 0 ? "var(--down)" : "var(--up)"}">${pnl >= 0 ? "+" : ""}${fmt(pnl, 0)}</td>
        <td>${fmt(equity, 0)}</td>
        <td>${riskDisplay}</td>
        <td class="tag-${status}">${statusLabel(status)}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  [
    "rf-equity", "rf-mult", "rf-lots", "rf-open", "rf-ratio", "rf-warn", "rf-liq",
  ].forEach((id) => bindRange(id, recalc));
  document.querySelectorAll('input[name="rf-dir"]').forEach((r) => r.addEventListener("change", recalc));
  recalc();
}

// ===================== 期权义务仓（卖方）风险测算 =====================

const OPTION_WARN = 80;
const OPTION_LIQ = 100;

function sellerMarginPerUnit(S, K, premium, type, baseRatio, minRatio) {
  const virtualValue = type === "call" ? Math.max(K - S, 0) : Math.max(S - K, 0);
  return premium + Math.max(S * baseRatio - virtualValue, S * minRatio);
}

function initOptionSellerRisk() {
  const panel = document.getElementById("risk-option-seller");
  if (!panel) return;

  function getType() {
    return document.querySelector('input[name="ro-type"]:checked').value;
  }

  function recalc() {
    const type = getType();
    const E0 = parseFloat(document.getElementById("ro-equity").value);
    const S0 = parseFloat(document.getElementById("ro-S").value);
    const K = parseFloat(document.getElementById("ro-K").value);
    const premium = parseFloat(document.getElementById("ro-premium").value);
    const mult = parseFloat(document.getElementById("ro-mult").value);
    const lots = parseFloat(document.getElementById("ro-lots").value);
    const baseRatio = parseFloat(document.getElementById("ro-base-ratio").value) / 100;
    const minRatio = parseFloat(document.getElementById("ro-min-ratio").value) / 100;

    const marginPerUnit = sellerMarginPerUnit(S0, K, premium, type, baseRatio, minRatio);
    const marginPerLot = marginPerUnit * mult;
    const marginTotal = marginPerLot * lots;
    const premiumTotal = premium * mult * lots;
    const currentRisk = E0 !== 0 ? (marginTotal / E0) * 100 : Infinity;

    document.getElementById("ro-margin-per").textContent = fmt(marginPerLot, 0);
    document.getElementById("ro-margin-total").textContent = fmt(marginTotal, 0);
    document.getElementById("ro-premium-total").textContent = fmt(premiumTotal, 0);
    document.getElementById("ro-current-risk").textContent = fmt(currentRisk, 1) + "%";
    setMeter(document.getElementById("ro-meter-fill"), currentRisk, OPTION_WARN, OPTION_LIQ);

    const tbody = document.getElementById("ro-scenario-body");
    tbody.innerHTML = "";
    SHOCKS.forEach((shockPct) => {
      const S = S0 * (1 + shockPct / 100);
      const intrinsic = type === "call" ? Math.max(S - K, 0) : Math.max(K - S, 0);
      const pnlPerUnit = premium - intrinsic;
      const pnlTotal = pnlPerUnit * mult * lots;
      const equity = E0 + pnlTotal;

      const newMarginPerUnit = sellerMarginPerUnit(S, K, premium, type, baseRatio, minRatio);
      const newMarginTotal = newMarginPerUnit * mult * lots;
      const riskDegree = equity > 0 ? (newMarginTotal / equity) * 100 : Infinity;
      const status = riskStatus(riskDegree, equity, OPTION_WARN, OPTION_LIQ);

      const tr = document.createElement("tr");
      if (status === "danger") tr.className = "row-danger";
      else if (status === "warn") tr.className = "row-warn";

      const riskDisplay = equity > 0 ? fmt(riskDegree, 1) + "%" : "穿仓";
      tr.innerHTML = `
        <td>${shockPct >= 0 ? "+" : ""}${shockPct}%</td>
        <td>${fmt(S, 1)}</td>
        <td style="color:${pnlTotal >= 0 ? "var(--down)" : "var(--up)"}">${pnlTotal >= 0 ? "+" : ""}${fmt(pnlTotal, 0)}</td>
        <td>${fmt(equity, 0)}</td>
        <td>${riskDisplay}</td>
        <td class="tag-${status}">${statusLabel(status)}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  [
    "ro-equity", "ro-S", "ro-K", "ro-premium", "ro-mult", "ro-lots", "ro-base-ratio", "ro-min-ratio",
  ].forEach((id) => bindRange(id, recalc));
  document.querySelectorAll('input[name="ro-type"]').forEach((r) => r.addEventListener("change", recalc));
  recalc();
}

document.addEventListener("DOMContentLoaded", () => {
  initRiskTabs();
  initFuturesRisk();
  initOptionSellerRisk();
});
