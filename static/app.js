"use strict";

/* Delta Futures Lab - Step 10 Custom Strategy Builder, Save-Only Results Catalog & Modern Research Lab UI. */

const $ = (id) => document.getElementById(id);
const state = {
  status: null,
  customStrategies: [],
  savedResults: [],
  presets: [],
  anchor: null,
  result: null,
  resultSaved: false,
  indicatorsVisible: true,
  chartSymbol: null,
  legsOverride: null,
  selectedTrade: null,
  overlaySeries: [],
  tradeLines: [],
  startLine: null,
  syncTimer: null,
  lb: { source: "step3c", sort: "net", desc: true, columns: [], rows: [], days: 180 },
};

const COLORS = { up: "#0ECB81", down: "#F6465D", warn: "#F0B90B", accent: "#2962FF", muted: "#848E9C", grid: "rgba(132, 142, 156, 0.08)", border: "#242930", panel: "#161A1E" };
const OVERLAY_STYLE = {
  ema9: { color: "#f5d76e" }, ema21: { color: "#f59e0b" }, ema50: { color: "#a78bfa" }, ema55: { color: "#c084fc" },
  ema100: { color: "#60a5fa" }, ema200: { color: "#e879f9", width: 2 },
  ema_fast: { color: "#38bdf8", width: 2 }, ema_slow: { color: "#f59e0b", width: 2 }, ema_trend: { color: "#a78bfa", style: 2 },
  vwap: { color: "#fbbf24", style: 2 },
  bb_upper: { color: "#38bdf8" }, bb_mid: { color: "#a78bfa", style: 2 }, bb_lower: { color: "#38bdf8" },
  kc_upper: { color: "#f472b6", style: 2 }, kc_lower: { color: "#f472b6", style: 2 },
  dc_high: { color: "#34d399", style: 1 }, dc_low: { color: "#fb7185", style: 1 },
  supertrend_up: { color: "#10b981", width: 2 }, supertrend_down: { color: "#f43f5e", width: 2 },
};

const RULE_PARAM_DEFS = {
  session_orb_breakout: [
    { key: "box_lookback", label: "Prior Range Bars", def: 16, step: 1, min: 2 },
    { key: "session_start_utc", label: "Session Start Hour UTC", def: 7, step: 1, min: 0 },
    { key: "session_end_utc", label: "Session End Hour UTC", def: 19, step: 1, min: 1 },
    { key: "ema_trend", label: "Trend EMA", def: 50, step: 1, min: 2 },
    { key: "rvol_min", label: "Minimum RVOL", def: 1.15, step: 0.05, min: 0 },
    { key: "rsi_period", label: "RSI Period", def: 14, step: 1, min: 2 },
  ],
  ema_macd_pullback: [
    { key: "fast_ema", label: "Fast EMA", def: 20, step: 1, min: 2 },
    { key: "mid_ema", label: "Middle EMA", def: 50, step: 1, min: 2 },
    { key: "slow_ema", label: "Slow EMA", def: 200, step: 1, min: 2 },
    { key: "pullback_tol", label: "EMA Touch Tolerance", def: 0.003, step: 0.001, min: 0 },
    { key: "rsi_period", label: "RSI Period", def: 14, step: 1, min: 2 },
    { key: "adx_min", label: "Minimum ADX", def: 18, step: 1, min: 0 },
  ],
  liquidity_sweep_sfp: [
    { key: "swing_lookback", label: "Prior Swing Bars", def: 20, step: 1, min: 2 },
    { key: "wick_ratio", label: "Min Rejection Wick / Range", def: 0.38, step: 0.01, min: 0 },
    { key: "rvol_min", label: "Min Relative Volume", def: 1.2, step: 0.1, min: 0 },
    { key: "max_pierce_atr", label: "Max Sweep Depth / ATR", def: 1.8, step: 0.1, min: 0 },
    { key: "rsi_period", label: "RSI Period", def: 14, step: 1, min: 2 },
    { key: "rsi_max_long", label: "Max Long RSI", def: 60, step: 1, min: 0 },
    { key: "rsi_min_short", label: "Min Short RSI", def: 40, step: 1, min: 0 },
    { key: "use_cost_gate", label: "Cost Gate (1=on, 0=off)", def: 0, step: 1, min: 0 },
    { key: "use_4h_trend", label: "Closed 4h Trend (1=on, 0=off)", def: 0, step: 1, min: 0 },
  ],
  liquidity_sweep_mss: [
    { key: "swing_lookback", label: "Prior Swing Bars", def: 24, step: 1, min: 2 },
    { key: "sweep_window", label: "Sweep Window Bars", def: 3, step: 1, min: 1 },
    { key: "body_ratio", label: "Min Displacement Body / Range", def: 0.48, step: 0.01, min: 0 },
    { key: "rvol_min", label: "Min Relative Volume", def: 1.2, step: 0.1, min: 0 },
    { key: "use_cost_gate", label: "Cost Gate (1=on, 0=off)", def: 0, step: 1, min: 0 },
    { key: "use_4h_trend", label: "Closed 4h Trend (1=on, 0=off)", def: 0, step: 1, min: 0 },
  ],
  vol_obv_breakout: [
    { key: "obv_span", label: "OBV EMA Span", def: 20, step: 1, min: 5 },
    { key: "rvol_min", label: "Min RVOL ×", def: 1.3, step: 0.1, min: 0.8 },
    { key: "dc_period", label: "Breakout Bars (N)", def: 12, step: 1, min: 0 },
    { key: "ema_filter", label: "Trend EMA", def: 50, step: 5, min: 10 },
    { key: "adx_min", label: "Min ADX", def: 18, step: 1, min: 5 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  vol_climax_reversal: [
    { key: "climax_mult", label: "Climax RVOL ×", def: 2.8, step: 0.1, min: 1.5 },
    { key: "wick_ratio", label: "Min Absorption Wick", def: 0.40, step: 0.05, min: 0.15 },
    { key: "bb_period", label: "BB Period", def: 20, step: 1, min: 5 },
    { key: "rsi_os", label: "RSI Oversold", def: 38, step: 1, min: 10 },
    { key: "rsi_ob", label: "RSI Overbought", def: 62, step: 1, min: 50 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  vol_vwap_expansion: [
    { key: "rvol_min", label: "Min RVOL Burst ×", def: 2.0, step: 0.1, min: 1.0 },
    { key: "ema_period", label: "EMA Period", def: 20, step: 1, min: 5 },
    { key: "body_ratio", label: "Min Body Ratio", def: 0.50, step: 0.05, min: 0.2 },
    { key: "adx_min", label: "Min ADX", def: 20, step: 1, min: 5 },
    { key: "dc_period", label: "Breakout Bars (N)", def: 10, step: 1, min: 0 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  vol_dryup_breakout: [
    { key: "dryup_bars", label: "Dry-Up Bars", def: 3, step: 1, min: 2 },
    { key: "dryup_max_ratio", label: "Max Dry-Up RVOL", def: 0.65, step: 0.05, min: 0.2 },
    { key: "burst_mult", label: "Impulse RVOL ×", def: 2.4, step: 0.1, min: 1.2 },
    { key: "dc_period", label: "Breakout Bars (N)", def: 15, step: 1, min: 4 },
    { key: "adx_min", label: "Min ADX", def: 18, step: 1, min: 5 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  meme_liq_snapback: [
    { key: "bb_period", label: "BB Period", def: 20, step: 1, min: 5 },
    { key: "bb_std", label: "BB StdDev", def: 2.0, step: 0.1, min: 0.5 },
    { key: "rsi_period", label: "Fast RSI Period", def: 7, step: 1, min: 2 },
    { key: "rsi_os", label: "RSI Oversold", def: 28, step: 1, min: 5 },
    { key: "rsi_ob", label: "RSI Overbought", def: 72, step: 1, min: 55 },
    { key: "wick_ratio", label: "Min Wick Ratio", def: 0.35, step: 0.05, min: 0.1 },
  ],
  meme_pump_ignition: [
    { key: "bb_period", label: "BB Period", def: 20, step: 1, min: 5 },
    { key: "dc_period", label: "Breakout Bars (N)", def: 15, step: 1, min: 4 },
    { key: "vol_mult", label: "Volume Pump ×", def: 2.2, step: 0.1, min: 1.0 },
    { key: "body_ratio", label: "Min Body Ratio", def: 0.50, step: 0.05, min: 0.2 },
    { key: "adx_min", label: "Min ADX", def: 20, step: 1, min: 5 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  alt_ema_wave: [
    { key: "fast_ema", label: "Fast EMA", def: 9, step: 1, min: 2 },
    { key: "mid_ema", label: "Pullback EMA", def: 21, step: 1, min: 5 },
    { key: "slow_ema", label: "Trend EMA", def: 50, step: 5, min: 10 },
    { key: "adx_min", label: "Min ADX", def: 18, step: 1, min: 5 },
    { key: "pullback_tol", label: "Pullback Tol", def: 0.003, step: 0.001, min: 0.0005 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  scalp_vwap_ema: [
    { key: "fast_ema", label: "Fast EMA", def: 9, step: 1, min: 2 },
    { key: "slow_ema", label: "Slow EMA", def: 21, step: 1, min: 5 },
    { key: "trend_ema", label: "Trend EMA", def: 50, step: 5, min: 10 },
    { key: "rsi_period", label: "RSI Period", def: 7, step: 1, min: 2 },
    { key: "pullback_tol", label: "Pullback Tol", def: 0.0015, step: 0.0005, min: 0.0005 },
    { key: "adx_min", label: "Min ADX", def: 16, step: 1, min: 5 },
  ],
  scalp_rsi4_bb: [
    { key: "bb_period", label: "BB Period", def: 20, step: 1, min: 5 },
    { key: "bb_std", label: "BB StdDev", def: 2.0, step: 0.1, min: 0.5 },
    { key: "rsi_period", label: "Fast RSI Period", def: 4, step: 1, min: 2 },
    { key: "rsi_os", label: "RSI Oversold", def: 20, step: 1, min: 5 },
    { key: "rsi_ob", label: "RSI Overbought", def: 80, step: 1, min: 60 },
    { key: "ema_filter", label: "Trend EMA", def: 200, step: 10, min: 0 },
  ],
  scalp_vol_burst: [
    { key: "dc_period", label: "Micro Range (N)", def: 15, step: 1, min: 4 },
    { key: "vol_mult", label: "Volume Spike ×", def: 2.0, step: 0.1, min: 1.0 },
    { key: "body_ratio", label: "Min Body Ratio", def: 0.55, step: 0.05, min: 0.2 },
    { key: "adx_min", label: "Min ADX", def: 20, step: 1, min: 5 },
    { key: "cost_gate_mult", label: "Cost Gate ×", def: 1.5, step: 0.2, min: 0 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  scalp_ema_ribbon: [
    { key: "ema1", label: "Ribbon EMA 1", def: 8, step: 1, min: 2 },
    { key: "ema2", label: "Ribbon EMA 2", def: 13, step: 1, min: 5 },
    { key: "ema3", label: "Ribbon EMA 3", def: 21, step: 1, min: 8 },
    { key: "ema4", label: "Ribbon EMA 4", def: 55, step: 5, min: 20 },
    { key: "adx_min", label: "Min ADX", def: 18, step: 1, min: 5 },
    { key: "vol_mult", label: "Volume Mult", def: 1.25, step: 0.05, min: 0.5 },
  ],
  bb_squeeze_quick_tp: [
    { key: "bb_period", label: "BB Period", def: 20, step: 1, min: 5 },
    { key: "bb_std", label: "BB StdDev", def: 2.0, step: 0.1, min: 0.5 },
    { key: "adx_min", label: "Min ADX", def: 18, step: 1, min: 5 },
    { key: "vol_mult", label: "Volume Mult", def: 1.25, step: 0.05, min: 0.5 },
    { key: "body_ratio", label: "Min Body Ratio", def: 0.40, step: 0.05, min: 0.1 },
    { key: "cost_gate_mult", label: "Cost Gate ×", def: 2.0, step: 0.2, min: 0 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  ema_pullback_scalp: [
    { key: "fast_ema", label: "Pullback EMA", def: 20, step: 1, min: 5 },
    { key: "slow_ema", label: "Trend EMA", def: 50, step: 5, min: 10 },
    { key: "adx_min", label: "Min ADX", def: 18, step: 1, min: 5 },
    { key: "pullback_tol", label: "Pullback Tol", def: 0.002, step: 0.001, min: 0.001 },
    { key: "cost_gate_mult", label: "Cost Gate ×", def: 1.8, step: 0.2, min: 0 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  bb_rsi_snapback: [
    { key: "bb_period", label: "BB Period", def: 20, step: 1, min: 5 },
    { key: "bb_std", label: "BB StdDev", def: 2.0, step: 0.1, min: 0.5 },
    { key: "rsi_period", label: "RSI Period", def: 14, step: 1, min: 2 },
    { key: "rsi_os", label: "RSI Oversold", def: 34, step: 1, min: 10 },
    { key: "rsi_ob", label: "RSI Overbought", def: 66, step: 1, min: 50 },
    { key: "cost_gate_mult", label: "Cost Gate ×", def: 1.8, step: 0.2, min: 0 },
  ],
  vwap_st_burst: [
    { key: "atr_period", label: "ST ATR Period", def: 10, step: 1, min: 2 },
    { key: "atr_mult", label: "ST Multiplier", def: 2.5, step: 0.1, min: 0.5 },
    { key: "ema_period", label: "EMA Period", def: 20, step: 1, min: 5 },
    { key: "vol_mult", label: "Volume Mult", def: 1.25, step: 0.05, min: 0.5 },
    { key: "adx_min", label: "Min ADX", def: 18, step: 1, min: 5 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  bb_squeeze_adx: [
    { key: "bb_period", label: "BB Period", def: 20, step: 1, min: 5 },
    { key: "bb_std", label: "BB StdDev", def: 2.0, step: 0.1, min: 0.5 },
    { key: "adx_min", label: "Min ADX (Rising)", def: 20, step: 1, min: 5 },
    { key: "vol_mult", label: "Volume Mult", def: 1.25, step: 0.05, min: 0.5 },
    { key: "body_ratio", label: "Min Body Ratio", def: 0.45, step: 0.05, min: 0.1 },
    { key: "cost_gate_mult", label: "Cost Gate ×", def: 2.0, step: 0.2, min: 0 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  supertrend_ema_pullback: [
    { key: "atr_period", label: "ST ATR Period", def: 10, step: 1, min: 2 },
    { key: "atr_mult", label: "ST Multiplier", def: 3.0, step: 0.1, min: 0.5 },
    { key: "pullback_ema", label: "Pullback EMA", def: 21, step: 1, min: 5 },
    { key: "ema_4h", label: "4h Macro EMA", def: 100, step: 10, min: 20 },
    { key: "adx_min", label: "Min ADX", def: 16, step: 1, min: 5 },
  ],
  donchian_adx_breakout: [
    { key: "dc_period", label: "Donchian Bars (N)", def: 20, step: 1, min: 5 },
    { key: "adx_min", label: "Min ADX", def: 20, step: 1, min: 5 },
    { key: "vol_mult", label: "Volume Mult", def: 1.2, step: 0.05, min: 0.5 },
    { key: "ema_filter", label: "Trend EMA", def: 200, step: 10, min: 10 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  ema_swing_4h: [
    { key: "fast_ema", label: "Fast EMA", def: 21, step: 1, min: 2 },
    { key: "slow_ema", label: "Slow EMA", def: 55, step: 1, min: 5 },
    { key: "trend_ema", label: "Trend EMA (0=off)", def: 100, step: 10, min: 0 },
    { key: "adx_min", label: "Min ADX", def: 18, step: 1, min: 5 },
    { key: "cost_gate_mult", label: "Cost Gate ×", def: 2.0, step: 0.2, min: 0 },
  ],
  keltner_momentum: [
    { key: "kc_period", label: "KC EMA Period", def: 20, step: 1, min: 5 },
    { key: "kc_mult", label: "KC ATR Mult", def: 1.5, step: 0.1, min: 0.5 },
    { key: "adx_min", label: "Min ADX", def: 20, step: 1, min: 5 },
    { key: "ema_filter", label: "Trend EMA", def: 100, step: 10, min: 10 },
    { key: "use_4h_trend", label: "4h Trend (1=on,0=off)", def: 1, step: 1, min: 0 },
  ],
  ema_cross: [
    { key: "fast_ema", label: "Fast EMA", def: 9, step: 1, min: 2 },
    { key: "slow_ema", label: "Slow EMA", def: 21, step: 1, min: 3 },
    { key: "trend_ema", label: "Trend EMA (0=off)", def: 50, step: 1, min: 0 },
    { key: "rsi_period", label: "RSI Period", def: 14, step: 1, min: 2 },
    { key: "rsi_ob", label: "RSI Overbought", def: 70, step: 1, min: 50 },
    { key: "rsi_os", label: "RSI Oversold", def: 30, step: 1, min: 5 },
  ],
  supertrend: [
    { key: "atr_period", label: "ATR Period", def: 10, step: 1, min: 2 },
    { key: "atr_mult", label: "ATR Multiplier", def: 3.0, step: 0.1, min: 0.5 },
    { key: "ema_filter", label: "Trend EMA", def: 200, step: 5, min: 10 },
    { key: "rsi_period", label: "RSI Period", def: 14, step: 1, min: 2 },
    { key: "adx_min", label: "Min ADX", def: 18, step: 1, min: 5 },
  ],
  rsi_reversal: [
    { key: "rsi_period", label: "RSI Period", def: 14, step: 1, min: 2 },
    { key: "rsi_os", label: "RSI Oversold Cross", def: 35, step: 1, min: 5 },
    { key: "rsi_ob", label: "RSI Overbought Cross", def: 65, step: 1, min: 50 },
    { key: "ema_filter", label: "Trend EMA", def: 50, step: 5, min: 5 },
  ],
  bollinger_breakout: [
    { key: "bb_period", label: "BB Period", def: 20, step: 1, min: 5 },
    { key: "bb_std", label: "BB StdDev", def: 2.0, step: 0.1, min: 0.5 },
    { key: "vol_mult", label: "Volume Mult", def: 1.3, step: 0.1, min: 0.5 },
    { key: "ema_filter", label: "Trend EMA", def: 50, step: 5, min: 5 },
  ],
  macd_cross: [
    { key: "fast_ema", label: "Fast EMA", def: 12, step: 1, min: 2 },
    { key: "slow_ema", label: "Slow EMA", def: 26, step: 1, min: 5 },
    { key: "signal_ema", label: "Signal EMA", def: 9, step: 1, min: 2 },
    { key: "ema_filter", label: "Trend EMA", def: 200, step: 5, min: 10 },
  ],
};

/* ------------------------------------------------------------------ utils */
async function api(path, opts = {}) {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  let body = null;
  try { body = await res.json(); } catch (_) { /* non-JSON */ }
  if (!res.ok) {
    const d = body && body.detail;
    const msg = typeof d === "string" ? d : Array.isArray(d) ? d.map((e) => `${(e.loc || []).slice(-1)[0]}: ${e.msg}`).join("; ") :
      d && typeof d === "object" ? `${d.symbol || ""}: ${Object.entries(d.mismatches || {}).map(([k, v]) => `${k}: profile ${v.profile}, wallet ${v.wallet}`).join("; ")}. ${d.action || d.message || JSON.stringify(d)}` : res.statusText;
    const err = new Error(msg || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return body;
}

const nf2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const isNum = (x) => typeof x === "number" && Number.isFinite(x);
function inr(x, signed = true) {
  if (!isNum(x)) return "–";
  const sign = x < 0 ? "−" : signed && x > 0 ? "+" : "";
  return `${sign}₹${nf2.format(Math.abs(x))}`;
}
function usd(x) { return isNum(x) ? `${x < 0 ? "−" : ""}$${Math.abs(x).toFixed(4)}` : "–"; }
function pct(x, signed = false, d = 2) {
  if (!isNum(x)) return "–";
  const sign = x < 0 ? "−" : signed && x > 0 ? "+" : "";
  return `${sign}${Math.abs(x).toFixed(d)}%`;
}
function pf(x) { return x === "inf" ? "∞" : isNum(x) ? x.toFixed(2) : "–"; }
function cls(x) { return isNum(x) ? (x > 0 ? "pos" : x < 0 ? "neg" : "") : ""; }
function fmtTime(x) {
  if (x == null) return "–";
  const d = typeof x === "number" ? new Date(x * 1000) : new Date(x);
  return d.toISOString().slice(0, 16).replace("T", " ");
}
function decimals(step) {
  const [base, exponent] = String(step).toLowerCase().split("e");
  return Math.max(0, (base.split(".")[1] || "").length - Number(exponent || 0));
}
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

function toast(msg, isError = false) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.toggle("error", isError);
  t.classList.remove("hidden");
  clearTimeout(toast._h);
  toast._h = setTimeout(() => t.classList.add("hidden"), isError ? 7000 : 4000);
}
function setOptions(sel, items, keep = true) {
  if (!sel) return;
  const prev = sel.value;
  sel.innerHTML = items.map((it) => {
    const [v, l] = Array.isArray(it) ? it : [it, it];
    return `<option value="${esc(v)}">${esc(l)}</option>`;
  }).join("");
  if (keep && [...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

/* ------------------------------------------------------------------ charts */
let priceChart, equityChart, candleSeries, volumeSeries, equitySeries, ddSeries;

function baseChartOptions() {
  return {
    autoSize: false,
    layout: { background: { type: "solid", color: COLORS.panel }, textColor: COLORS.muted, fontFamily: "'JetBrains Mono', ui-monospace, Consolas, monospace", fontSize: 11, attributionLogo: true },
    grid: { vertLines: { color: COLORS.grid }, horzLines: { color: COLORS.grid } },
    rightPriceScale: { borderColor: COLORS.border },
    leftPriceScale: { borderColor: COLORS.border },
    timeScale: { borderColor: COLORS.border, timeVisible: true, secondsVisible: false, rightOffset: 3 },
    crosshair: { mode: LightweightCharts.CrosshairMode.Normal },
  };
}

function resizeChart(chart, container) {
  if (chart && container.clientWidth && container.clientHeight) {
    chart.resize(container.clientWidth, container.clientHeight);
  }
}

function observeChartSize(chart, container) {
  const resize = () => resizeChart(chart, container);
  if (window.ResizeObserver) {
    new ResizeObserver(resize).observe(container);
  } else {
    window.addEventListener("resize", resize);
  }
  resize();
}

function resizeTerminalCharts() {
  resizeChart(priceChart, $("priceChart"));
  resizeChart(equityChart, $("equityChart"));
  resizeChart(mt.chart, $("mtChart"));
}

function initCharts() {
  priceChart = LightweightCharts.createChart($("priceChart"), baseChartOptions());
  candleSeries = priceChart.addCandlestickSeries({
    upColor: COLORS.up, downColor: COLORS.down, borderVisible: false, wickUpColor: COLORS.up, wickDownColor: COLORS.down,
  });
  volumeSeries = priceChart.addHistogramSeries({ priceScaleId: "vol", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false });
  priceChart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });

  equityChart = LightweightCharts.createChart($("equityChart"), { ...baseChartOptions(), leftPriceScale: { visible: true, borderColor: COLORS.border } });
  equitySeries = equityChart.addAreaSeries({
    lineColor: COLORS.accent, topColor: "rgba(59,130,246,0.32)", bottomColor: "rgba(59,130,246,0.02)", lineWidth: 2,
    priceFormat: { type: "custom", formatter: (v) => `₹${nf0.format(v)}`, minMove: 0.01 },
  });
  ddSeries = equityChart.addHistogramSeries({
    priceScaleId: "left", color: "rgba(244,63,94,0.45)", lastValueVisible: false, priceLineVisible: false,
    priceFormat: { type: "custom", formatter: (v) => `${v.toFixed(1)}%`, minMove: 0.01 },
  });

  let syncing = false;
  const link = (a, b) => a.timeScale().subscribeVisibleTimeRangeChange((r) => {
    if (!r || syncing) return;
    syncing = true;
    try { b.timeScale().setVisibleRange(r); } catch (_) { /* empty */ }
    syncing = false;
  });
  link(priceChart, equityChart);
  link(equityChart, priceChart);

  priceChart.subscribeClick((p) => {
    if (p && p.hoveredObjectId && state.result) {
      const tr = state.result.trades.find((t) => String(t.trade_id) === String(p.hoveredObjectId));
      if (tr) selectTrade(tr, { fromChart: true });
    }
  });
  observeChartSize(priceChart, $("priceChart"));
  observeChartSize(equityChart, $("equityChart"));
}

function renderChart(sym) {
  const r = state.result;
  const ch = r && r.charts[sym];
  if (!ch) return;
  state.chartSymbol = sym;
  $("priceChartSubtitle").textContent = `${sym} · ${ch.timeframe}`;
  const tick = state.status && state.status.products[sym] && state.status.products[sym].tick_size;
  if (tick) candleSeries.applyOptions({ priceFormat: { type: "price", precision: decimals(tick), minMove: Number(tick) } });
  candleSeries.setData(ch.candles);
  volumeSeries.setData(ch.volume.map((v) => ({ time: v.time, value: v.value, color: v.up ? "rgba(14,203,129,0.28)" : "rgba(246,70,93,0.28)" })));

  state.overlaySeries.forEach((s) => priceChart.removeSeries(s));
  state.overlaySeries = [];
  clearTradeLines();
  const legend = [];
  if (state.indicatorsVisible) {
    for (const ov of ch.overlays) {
      const st = OVERLAY_STYLE[ov.name] || { color: "#94a3b8" };
      const s = priceChart.addLineSeries({
        color: st.color, lineWidth: st.width || 1, lineStyle: st.style || 0,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
      });
      s.setData(ov.data);
      state.overlaySeries.push(s);
      legend.push(`<span><i style="background:${st.color}"></i>${esc(ov.name)}</span>`);
    }
  }
  legend.push(`<span><i style="background:#2dd4bf"></i>BUY ▲</span><span><i style="background:#f87171"></i>SELL ▼</span>`);
  $("legend").innerHTML = legend.join("");
  candleSeries.setMarkers(ch.markers.map((m) => ({ time: m.time, position: m.position, shape: m.shape, color: m.color, text: m.text, id: String(m.trade_id) })));

  document.querySelectorAll("#chartTabs .tab").forEach((b) => b.classList.toggle("active", b.dataset.sym === sym));
  priceChart.timeScale().fitContent();
}

function renderEquity() {
  const r = state.result;
  const eq = r.equity;
  equitySeries.setData(eq.equity);
  ddSeries.setData(eq.drawdown.map((d) => ({ time: d.time, value: d.value, color: d.value < -10 ? "rgba(244,63,94,0.75)" : "rgba(244,63,94,0.38)" })));
  if (state.startLine) equitySeries.removePriceLine(state.startLine);
  const startCap = r.config.capital_inr || r.config.initial_capital_inr;
  state.startLine = equitySeries.createPriceLine({
    price: startCap, color: COLORS.muted, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: "start",
  });
  $("eqStartLabel").textContent = `Starting capital ₹${nf0.format(startCap)}`;
  $("eqEndValue").textContent = `₹${nf2.format(r.summary.final_equity_inr)}`;
  $("eqEndPct").innerHTML = `<span class="${cls(r.summary.net_return_pct)}">${pct(r.summary.net_return_pct, true)}</span>`;
  equityChart.timeScale().fitContent();
}

function clearTradeLines() {
  state.tradeLines.forEach((l) => candleSeries.removePriceLine(l));
  state.tradeLines = [];
}

/* ------------------------------------------------------------------ Custom Strategies & Saved Results */
async function loadCustomStrategies(symbol = null, selectId = null) {
  const sym = symbol || $("symbolSelect").value || "ETHUSD";
  const r = await api(`/api/strategies?symbol=${encodeURIComponent(sym)}`);
  state.customStrategies = r.strategies || [];
  const opts = state.customStrategies.map((s) => {
    const suffix = s.symbol && s.symbol !== "ALL" && !s.name.startsWith(`${s.symbol} `) ? ` (${s.symbol})` : "";
    return [s.id, `${s.name}${suffix}`];
  });
  setOptions($("strategySelect"), opts, !selectId);
  if (selectId && [...$("strategySelect").options].some((o) => o.value === selectId)) {
    $("strategySelect").value = selectId;
  }
  applySelectedStrategyDefaults();
}

function currentStrategyObj() {
  const id = $("strategySelect").value;
  return state.customStrategies.find((s) => s.id === id) || state.customStrategies[0] || null;
}

function applySelectedStrategyDefaults() {
  const st = currentStrategyObj();
  if (!st) {
    $("strategyRuleHint").textContent = "No strategy for this coin — click + New to create one";
    return;
  }
  const pStr = Object.entries(st.params || {}).map(([k, v]) => `${k}=${v}`).join(", ");
  $("strategyRuleHint").textContent = `${st.rule_type} · ${pStr}`;
  setTimeframePill(st.timeframe || "1h");
  if (st.capital_inr) $("capital").value = st.capital_inr;
  if (st.leverage) $("leverage").value = st.leverage;
  if (st.risk_pct) setRiskValue(st.risk_pct);
  if (st.sl_type) $("slType").value = st.sl_type;
  if (st.sl_value) $("slValue").value = st.sl_value;
  if (st.tp_type) $("tpType").value = st.tp_type;
  if (st.tp_value) $("tpValue").value = st.tp_value;
  if (st.trail_mult !== undefined) $("trailAtr").value = st.trail_mult;
  if (st.fee_mode) $("feeMode").value = st.fee_mode;
  if (st.slippage_bps !== undefined) $("slippage").value = String(Math.round(st.slippage_bps));
  if (st.verification && (st.rule_type?.startsWith("liquidity_sweep_") || st.verification.generator === "test_trx_xau_strategies.py")) {
    $("trailEnabled").checked = false;
    $("triggerSource").value = "trade";
    $("dailyLoss").value = st.verification.max_daily_loss_pct;
    $("trend4h").checked = false;
    $("costGate").checked = !!st.verification.cost_gate;
    $("strictLot").checked = true;
  }
  // Explicit preset values override switches left over from another strategy.
  if (st.trailing_stop !== undefined) $("trailEnabled").checked = !!st.trailing_stop;
  if (st.trigger_source !== undefined) $("triggerSource").value = st.trigger_source;
  if (st.max_daily_loss_pct !== undefined) $("dailyLoss").value = st.max_daily_loss_pct;
  const curRisk = Number($("risk").value || 2);
  const curDaily = Number($("dailyLoss").value || 5);
  if (curRisk >= curDaily) {
    $("dailyLoss").value = Math.min(100, Math.max(25, Math.ceil(curRisk * 2)));
  }
  if (st.use_4h_trend !== undefined) $("trend4h").checked = !!st.use_4h_trend;
  if (st.use_cost_gate !== undefined) $("costGate").checked = !!st.use_cost_gate;
  if (st.strict_lot_cap !== undefined) $("strictLot").checked = !!st.strict_lot_cap;
  if (st.backtest_window) {
    $("daysSelect").value = "custom";
    $("startDate").value = st.backtest_window.start.slice(0, 10);
    $("endDate").value = st.backtest_window.end.slice(0, 10);
    toggleCustomRange();
  }
  updateAdvSummary();
  updateOverviewHeaderPreview();
}

function setTimeframePill(tf) {
  $("tfSelect").value = tf;
  document.querySelectorAll("#tfPills .tf-pill").forEach((b) => b.classList.toggle("active", b.dataset.tf === tf));
}

function setRiskValue(val) {
  $("risk").value = val;
  document.querySelectorAll("[data-risk]").forEach((b) => b.classList.toggle("active", Number(b.dataset.risk) === Number(val)));
}

function updateAdvSummary() {
  const lev = $("leverage").value || 10;
  const slT = $("slType").value === "fixed_pct" ? `Fixed ${$("slValue").value}% SL` : `${$("slValue").value}x ATR SL`;
  const tpT = $("tpType").value === "rr_ratio" ? `${$("tpValue").value}R TP` : $("tpType").value === "fixed_pct" ? `${$("tpValue").value}% TP` : `${$("tpValue").value}x ATR TP`;
  $("advFootSummary").textContent = `${lev}x leverage · ${slT} / ${tpT} · Fees + GST`;
}

function updateOverviewHeaderPreview() {
  const sym = $("symbolSelect").value || "ETHUSD";
  const st = currentStrategyObj();
  const sname = st ? st.name : "Custom Strategy";
  const tf = $("tfSelect").value || "1h";
  const lev = $("leverage").value || 10;
  $("overviewSubtitle").textContent = `${sym} · ${sname} · ${tf} · ${lev}x`;
  $("priceChartSubtitle").textContent = `${sym} · ${tf}`;
}

function markPreviewStale() {
  updateAdvSummary();
  updateOverviewHeaderPreview();
  if (!state.result) {
    $("emptyRunOverlay").classList.remove("hidden");
    $("saveResultBtn").disabled = true;
    $("unsavedBadge").textContent = "Configure parameters & click Run backtest";
    $("unsavedBadge").className = "unsaved-badge";
  } else {
    state.resultSaved = false;
    $("unsavedBadge").textContent = "Parameters modified — click Run backtest to refresh";
    $("unsavedBadge").className = "unsaved-badge unsaved";
  }
}

function renderRuleParamInputs(ruleType, params = {}) {
  const defs = RULE_PARAM_DEFS[ruleType] || RULE_PARAM_DEFS.ema_cross;
  $("stratParamsContainer").innerHTML = defs.map((d) => {
    const val = params[d.key] !== undefined ? params[d.key] : d.def;
    return `<div class="field">
      <label for="param_${d.key}">${esc(d.label)}</label>
      <input id="param_${d.key}" data-param="${d.key}" type="number" min="${d.min}" step="${d.step}" value="${val}">
    </div>`;
  }).join("");
}

function openStrategyModal(isNew = false) {
  const st = isNew ? null : currentStrategyObj();
  $("stratDialogTitle").textContent = isNew ? "Create New Custom Strategy" : `Edit Strategy — ${st ? st.name : ""}`;
  $("stratIdInput").value = st ? st.id : "";
  $("stratNameInput").value = st ? st.name : "";
  const coinOpts = [["ALL", "ALL (Available on every coin)"], ...(state.status ? state.status.symbols : ["ETHUSD", "BTCUSD", "SOLUSD"]).map((s) => [s, `${s} only`])];
  setOptions($("stratSymbolInput"), coinOpts, false);
  $("stratSymbolInput").value = st ? (st.symbol || "ALL") : ($("symbolSelect").value || "ALL");
  $("stratRuleInput").value = st ? st.rule_type : "ema_cross";
  $("stratTfInput").value = st ? (st.timeframe || "1h") : ($("tfSelect").value || "1h");
  renderRuleParamInputs($("stratRuleInput").value, st ? (st.params || {}) : {});
  $("stratCapInput").value = st ? st.capital_inr : ($("capital").value || 50000);
  $("stratLevInput").value = st ? st.leverage : ($("leverage").value || 10);
  $("stratRiskInput").value = st ? st.risk_pct : ($("risk").value || 2.0);
  $("stratSlTypeInput").value = st ? st.sl_type : ($("slType").value || "atr_mult");
  $("stratSlValInput").value = st ? st.sl_value : ($("slValue").value || 2.0);
  $("stratTpTypeInput").value = st ? st.tp_type : ($("tpType").value || "atr_mult");
  $("stratTpValInput").value = st ? st.tp_value : ($("tpValue").value || 5.0);
  $("stratDeleteBtn").classList.toggle("hidden", isNew || !st);
  $("stratFormMsg").textContent = "";
  $("strategyDialog").showModal();
}

async function saveStrategyFromModal(ev) {
  ev.preventDefault();
  const id = $("stratIdInput").value.trim();
  const params = {};
  document.querySelectorAll("#stratParamsContainer [data-param]").forEach((inp) => {
    params[inp.dataset.param] = Number(inp.value);
  });
  const payload = {
    name: $("stratNameInput").value.trim(),
    symbol: $("stratSymbolInput").value,
    timeframe: $("stratTfInput").value,
    rule_type: $("stratRuleInput").value,
    params,
    capital_inr: Number($("stratCapInput").value) || 50000,
    leverage: Number($("stratLevInput").value) || 10,
    risk_pct: Number($("stratRiskInput").value) || 2.0,
    sl_type: $("stratSlTypeInput").value,
    sl_value: Number($("stratSlValInput").value) || 2.0,
    tp_type: $("stratTpTypeInput").value,
    tp_value: Number($("stratTpValInput").value) || 5.0,
    trail_mult: $("trailAtr").value !== "" ? Number($("trailAtr").value) : 2.5,
  };
  try {
    let saved;
    if (id) {
      saved = await api(`/api/strategies/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(payload) });
      toast(`Updated strategy "${saved.name}"`);
    } else {
      saved = await api("/api/strategies", { method: "POST", body: JSON.stringify(payload) });
      toast(`Created strategy "${saved.name}"`);
    }
    $("strategyDialog").close();
    if (saved.symbol !== "ALL" && saved.symbol !== $("symbolSelect").value) {
      $("symbolSelect").value = saved.symbol;
    }
    await loadCustomStrategies($("symbolSelect").value, saved.id);
  } catch (e) {
    $("stratFormMsg").textContent = e.message;
  }
}

async function deleteStrategyFromModal() {
  const id = $("stratIdInput").value.trim();
  if (!id) return;
  if (!confirm("Delete this custom strategy?")) return;
  try {
    await api(`/api/strategies/${encodeURIComponent(id)}`, { method: "DELETE" });
    $("strategyDialog").close();
    toast("Strategy deleted");
    await loadCustomStrategies($("symbolSelect").value);
  } catch (e) {
    $("stratFormMsg").textContent = e.message;
  }
}

function openSaveResultModal() {
  const r = state.result;
  if (!r) return;
  const st = currentStrategyObj();
  const leg0 = r.legs[0] || {};
  const sym = leg0.symbol || $("symbolSelect").value || "ETHUSD";
  const tf = leg0.timeframe || $("tfSelect").value || "1h";
  const ruleLbl = (st && (st.name || st.rule_type)) || r.config.strategy_name || r.config.rule_type || leg0.strategy || "Strategy";
  const defaultName = `${sym} ${tf} ${ruleLbl}`;
  $("saveResultNameInput").value = defaultName;
  $("saveResultNotesInput").value = "";
  $("saveResultModalMsg").textContent = "";

  const slLbl = `${r.config.sl_value || $("slValue").value}${(r.config.sl_type || $("slType").value) === "fixed_pct" ? "%" : "x ATR"}`;
  const tpType = r.config.tp_type || $("tpType").value;
  const tpLbl = `${r.config.tp_value || $("tpValue").value}${tpType === "rr_ratio" ? "R" : tpType === "fixed_pct" ? "%" : "x ATR"}`;
  $("saveResultPreviewSummary").innerHTML = `
    <div class="sl-save-preview-row">
      <span><b>${esc(sym)}</b> · <b>${esc(tf)}</b> · ${r.config.leverage}x · Risk ${r.config.risk_pct || r.config.risk_per_trade_pct}% · SL ${esc(slLbl)} / TP ${esc(tpLbl)}</span>
      <span class="${cls(r.summary.net_pnl_inr)}"><b>${inr(r.summary.net_pnl_inr)}</b> (${pct(r.summary.net_return_pct, true, 1)}) · WR ${pct(r.summary.win_rate_pct, false, 1)} · PF ${pf(r.summary.profit_factor)}</span>
    </div>`;
  $("saveResultModal").showModal();
  setTimeout(() => {
    $("saveResultNameInput").focus();
    $("saveResultNameInput").select();
  }, 30);
}

async function confirmSaveBacktestResult(ev) {
  if (ev) ev.preventDefault();
  const r = state.result;
  if (!r) return;
  const leg0 = r.legs[0] || {};
  const customName = ($("saveResultNameInput") ? $("saveResultNameInput").value.trim() : "")
    || `${leg0.symbol} ${leg0.timeframe} ${r.config.strategy_name}`;
  const notes = $("saveResultNotesInput") ? $("saveResultNotesInput").value.trim() : "";
  if (!r.run_id) { toast("Rerun this backtest before saving", true); return; }
  const payload = {run_id: r.run_id, custom_name: customName, notes};
  $("saveResultBtn").disabled = true;
  if ($("saveResultConfirmBtn")) $("saveResultConfirmBtn").disabled = true;
  try {
    const saved = await api("/api/backtest/save_result", { method: "POST", body: JSON.stringify(payload) });
    if ($("saveResultModal") && $("saveResultModal").open) $("saveResultModal").close();
    state.resultSaved = true;
    $("unsavedBadge").textContent = `✓ Saved as "${saved.custom_name || customName}"`;
    $("unsavedBadge").className = "unsaved-badge saved";
    toast(`Saved "${saved.custom_name || customName}" to Strategy Lab`);
    await loadSavedResults();
    if (typeof loadStrategyLab === "function") loadStrategyLab();
  } catch (e) {
    $("saveResultBtn").disabled = false;
    if ($("saveResultModalMsg")) $("saveResultModalMsg").textContent = e.message;
    toast(`Save failed: ${e.message}`, true);
  } finally {
    if ($("saveResultConfirmBtn")) $("saveResultConfirmBtn").disabled = false;
  }
}

async function saveCurrentBacktestResult() {
  openSaveResultModal();
}

async function loadSavedResults() {
  const q = new URLSearchParams();
  if ($("resSymbolFilter").value) q.set("symbol", $("resSymbolFilter").value);
  if ($("resStratFilter").value.trim()) q.set("search", $("resStratFilter").value.trim());
  if ($("resTfFilter").value) q.set("timeframe", $("resTfFilter").value);
  if ($("resMinWrFilter").value !== "") q.set("min_win_rate", $("resMinWrFilter").value);
  if ($("resMinPfFilter").value !== "") q.set("min_pf", $("resMinPfFilter").value);
  try {
    const r = await api(`/api/backtest/results?${q}`);
    state.savedResults = r.results || [];
    $("savedCountBadge").textContent = String(state.savedResults.length);
    if ($("navStratBadge")) $("navStratBadge").textContent = String(state.savedResults.length);
    $("resCatalogCount").textContent = `${state.savedResults.length} saved result(s)`;
    renderSavedResultsTable();
  } catch (e) {
    toast(`Could not load saved results: ${e.message}`, true);
  }
}

function renderSavedResultsTable() {
  const rows = state.savedResults;
  const head = `<thead><tr>
    <th class="l">Date (UTC)</th><th class="l">Custom Name</th><th class="l">Coin</th><th>TF</th>
    <th>Capital ₹</th><th>Lev</th><th>SL / TP</th><th>Net P&amp;L ₹</th><th>Win Rate</th>
    <th>PF</th><th>Max DD</th><th>Trades</th><th class="l">Actions</th>
  </tr></thead>`;
  if (!rows.length) {
    $("resultsTable").innerHTML = head + `<tbody><tr><td class="l muted" colspan="13">No saved backtest results match your filters. Run a backtest and click "🔖 Save result" to add one.</td></tr></tbody>`;
    return;
  }
  const body = rows.map((r, i) => {
    const slLbl = `${r.sl_value}${r.sl_type === "fixed_pct" ? "%" : "x ATR"}`;
    const tpLbl = `${r.tp_value}${r.tp_type === "rr_ratio" ? "R" : r.tp_type === "fixed_pct" ? "%" : "x ATR"}`;
    const cName = r.custom_name || r.strategy_name || "Custom Strategy";
    return `<tr data-i="${i}">
      <td class="l">${fmtTime(r.saved_at)}</td>
      <td class="l"><b>${esc(cName)}</b>${r.notes ? `<div class="muted" style="font-size:10.5px">${esc(r.notes)}</div>` : ""}</td>
      <td class="l"><b>${esc(r.symbol)}</b></td>
      <td>${esc(r.timeframe)}</td>
      <td>₹${nf0.format(r.capital_inr)}</td>
      <td>${r.leverage}x</td>
      <td>${esc(slLbl)} / ${esc(tpLbl)}</td>
      <td class="${cls(r.net_pnl_inr)}"><b>${inr(r.net_pnl_inr)}</b> <span class="muted">(${pct(r.return_pct, true, 1)})</span></td>
      <td>${pct(r.win_rate_pct, false, 1)}</td>
      <td>${pf(r.profit_factor)}</td>
      <td class="neg">${pct(-Math.abs(r.max_dd_pct || 0), false, 2)}</td>
      <td>${r.total_trades}</td>
      <td class="l">
        <button type="button" class="btn btn-xs btn-primary" data-deploy-res="${esc(r.id)}">🚀 Deploy</button>
        <button type="button" class="btn btn-xs btn-ghost" data-load-res="${esc(r.id)}">📊 Load</button>
        <button type="button" class="btn btn-xs btn-danger" data-del-res="${esc(r.id)}">Delete</button>
      </td>
    </tr>`;
  }).join("");
  $("resultsTable").innerHTML = head + `<tbody>${body}</tbody>`;
  $("resultsTable").querySelectorAll("[data-deploy-res]").forEach((btn) => {
    btn.onclick = (ev) => {
      ev.stopPropagation();
      deploySavedStrategyToBot(btn.dataset.deployRes);
    };
  });
  $("resultsTable").querySelectorAll("[data-load-res]").forEach((btn) => {
    btn.onclick = (ev) => {
      ev.stopPropagation();
      const item = state.savedResults.find((x) => x.id === btn.dataset.loadRes);
      if (item) restoreSavedResult(item);
    };
  });
  $("resultsTable").querySelectorAll("[data-del-res]").forEach((btn) => {
    btn.onclick = async (ev) => {
      ev.stopPropagation();
      try {
        await api(`/api/backtest/results/${encodeURIComponent(btn.dataset.delRes)}`, { method: "DELETE" });
        toast("Saved result deleted");
        loadSavedResults();
        if (typeof loadStrategyLab === "function") loadStrategyLab();
      } catch (e) { toast(e.message, true); }
    };
  });
}

async function restoreSavedResult(item) {
  showView("lab");
  const req = item.request || {};
  const cfg = item.effective_config || {};
  const sym = item.symbol || req.symbol || "ETHUSD";
  if ($("symbolSelect") && ![...$("symbolSelect").options].some((o) => o.value === sym)) {
    const opt = document.createElement("option");
    opt.value = sym;
    opt.textContent = sym;
    $("symbolSelect").appendChild(opt);
  }
  $("symbolSelect").value = sym;
  const sid = item.strategy_id || req.strategy_id || req.strategy;
  await loadCustomStrategies(sym, sid);
  let st = state.customStrategies.find((s) => s.id === sid);
  const ruleType = item.rule_type || req.rule_type || (st && st.rule_type);
  const mergedParams = { ...(st?.params || {}), ...(req.params || {}), ...(item.params || {}) };
  if (!st && ruleType) {
    st = {
      id: sid || `saved_${item.id}`,
      name: item.custom_name || item.strategy_name || sid || "Saved Strategy",
      symbol: sym,
      timeframe: item.timeframe || req.timeframe || "1h",
      rule_type: ruleType,
      params: mergedParams,
    };
    state.customStrategies.unshift(st);
    const opt = document.createElement("option");
    opt.value = st.id;
    opt.textContent = st.name;
    $("strategySelect").insertBefore(opt, $("strategySelect").firstChild);
    $("strategySelect").value = st.id;
  } else if (st) {
    if (ruleType) st.rule_type = ruleType;
    st.params = mergedParams;
    delete st.history_start;
    delete st.backtest_window;
  }
  if (st) {
    st.cooldown_bars = item.cooldown_bars ?? req.cooldown_bars ?? cfg.cooldown_bars ?? st.cooldown_bars ?? 1;
    st.mark_fill_mode = item.mark_fill_mode ?? req.mark_fill_mode ?? cfg.mark_fill_mode ?? st.mark_fill_mode ?? "trigger";
    const pStr = Object.entries(st.params || {}).map(([k, v]) => `${k}=${v}`).join(", ");
    $("strategyRuleHint").textContent = `${st.rule_type} · ${pStr}`;
  }

  setTimeframePill(item.timeframe || req.timeframe || "1h");
  $("capital").value = item.capital_inr ?? req.capital_inr ?? cfg.initial_capital_inr ?? 50000;
  $("leverage").value = item.leverage ?? req.leverage ?? cfg.leverage ?? 10;
  const riskVal = Number(item.risk_pct ?? req.risk_per_trade_pct ?? cfg.risk_per_trade_pct ?? 2.0);
  setRiskValue(riskVal);

  const rawDailyLoss = Number(
    item.daily_loss_limit_pct ??
    item.max_daily_loss_pct ??
    req.max_daily_loss_pct ??
    cfg.max_daily_loss_pct ??
    0
  );
  const effDailyLoss = (!rawDailyLoss || riskVal >= rawDailyLoss)
    ? Math.min(100, Math.max(rawDailyLoss || 0, 25, Math.ceil(riskVal * 2)))
    : rawDailyLoss;
  if ($("dailyLoss")) $("dailyLoss").value = effDailyLoss;

  $("slType").value = item.sl_type || req.sl_type || "atr_mult";
  $("slValue").value = item.sl_value ?? req.sl_value ?? 2.0;
  $("tpType").value = item.tp_type || req.tp_type || "atr_mult";
  $("tpValue").value = item.tp_value ?? req.tp_value ?? 5.0;

  const trailMult = Number(item.trail_mult ?? req.trail_atr_mult ?? cfg.trailing_atr_mult ?? 0);
  const rawTrailOn = item.trailing_stop !== undefined ? item.trailing_stop : req.trailing_stop;
  const trailOn = rawTrailOn !== undefined ? (!!rawTrailOn && trailMult > 0) : (trailMult > 0);
  if ($("trailEnabled")) $("trailEnabled").checked = trailOn;
  if ($("trailAtr")) $("trailAtr").value = trailMult;

  const feeMode = item.fee_mode || req.fee_mode || cfg.fee_mode;
  if (feeMode && $("feeMode")) $("feeMode").value = feeMode;

  const slipVal = item.slippage_bps ?? req.slippage_bps ?? cfg.slippage_bps;
  if (slipVal !== undefined && $("slippage")) {
    const sStr = String(Math.round(Number(slipVal)));
    if (![...$("slippage").options].some((o) => o.value === sStr)) {
      const opt = document.createElement("option");
      opt.value = sStr;
      opt.textContent = `${sStr} bps`;
      $("slippage").appendChild(opt);
    }
    $("slippage").value = sStr;
  }

  const trig = item.trigger_source || req.trigger_source || cfg.trigger_source || "trade";
  if ($("triggerSource") && [...$("triggerSource").options].some((o) => o.value === trig)) {
    $("triggerSource").value = trig;
  }

  if ($("trend4h")) $("trend4h").checked = !!(item.use_4h_trend ?? req.trend_filter_4h ?? false);
  if ($("costGate")) $("costGate").checked = !!(item.use_cost_gate ?? req.cost_gate ?? false);
  if ($("strictLot")) $("strictLot").checked = !!(item.strict_lot_cap ?? req.strict_lot_cap ?? false);

  const d = String(Math.round(Number(item.period_days || item.window?.days || req.days || 180)));
  if ($("daysSelect")) {
    if (![...$("daysSelect").options].some((o) => o.value === d)) {
      const opt = document.createElement("option");
      opt.value = d;
      opt.textContent = `${d} days`;
      $("daysSelect").insertBefore(opt, $("daysSelect").querySelector('option[value="custom"]'));
    }
    $("daysSelect").value = d;
  }
  if ($("endSelect")) $("endSelect").value = "latest";
  toggleCustomRange();
  updateAdvSummary();
  updateOverviewHeaderPreview();
  await runBacktest({ markSaved: true });
}

/* ------------------------------------------------------------------ status, presets */
async function loadStatus() {
  const s = await api("/api/status");
  state.status = s;
  state.anchor = s.step3c_anchor;
  state.anchor4b = s.step4b_anchor;
  $("endSelect").querySelector('option[value="step4b"]').disabled = !state.anchor4b;

  const live = s.is_live;
  const mb = $("modeBadge");
  mb.innerHTML = `<span class="dot"></span> ${live ? "Live trading enabled" : "Live trading disabled"}`;
  mb.className = `status-pill ${live ? "live" : ""}`;
  $("envBadge").textContent = `${s.environment} · ${s.rest_url.replace("https://", "")}`;

  $("coverage").innerHTML = s.symbols.map((sym) => {
    const c = s.coverage[sym] && s.coverage[sym].series.TRADE;
    if (!c) return `<span class="cov-chip"><b>${esc(sym)}</b> no data</span>`;
    const gaps = Object.values(s.coverage[sym].series).reduce((a, x) => a + (x ? x.gaps : 0), 0);
    return `<span class="cov-chip"><b>${esc(sym)}</b> ${c.days}d · <span class="${gaps ? "bad" : "ok"}">${gaps} gaps</span></span>`;
  }).join("");

  const symbolsWithData = s.symbols.filter((x) => s.coverage[x] && s.coverage[x].series.TRADE);
  setOptions($("symbolSelect"), symbolsWithData);
  setOptions($("resSymbolFilter"), [["", "All Coins"], ...symbolsWithData.map((x) => [x, x])]);
  setOptions($("tfSelect"), s.timeframes);
  setOptions($("exitMode"), s.exit_modes);
  setOptions($("feeMode"), [
    ["taker_maker_tp", "Taker Entry / Maker TP"],
    ["maker_maker", "Maker Entry + Maker TP (0.02%)"],
    ["taker", "All Taker (0.05%)"],
    ["maker", "All Maker (0.02%)"],
  ]);
  setOptions($("triggerSource"), s.trigger_sources);

  await loadCustomStrategies($("symbolSelect").value);
  await loadSavedResults();
  renderSyncStatus(s.sync);
  if (s.sync && s.sync.state === "running") pollSync();
}

function toggleCustomRange() {
  const custom = $("daysSelect").value === "custom";
  $("customRange").classList.toggle("hidden", !custom);
  $("endSelect").disabled = custom;
}

/* ------------------------------------------------------------------ backtest */
function readRequest() {
  const sym = $("symbolSelect").value;
  const st = currentStrategyObj();
  const trailOn = $("trailEnabled").checked;
  const req = {
    symbol: sym,
    symbols: [sym].filter(Boolean),
    strategy: (st && st.id) || $("strategySelect").value || "bollinger_volume_breakout",
    strategy_id: st ? st.id : $("strategySelect").value,
    strategy_name: st ? st.name : $("strategySelect").value,
    rule_type: st ? st.rule_type : null,
    params: st ? st.params : null,
    timeframe: $("tfSelect").value || "1h",
    sl_type: $("slType").value,
    stop_mode: $("slType").value === "fixed_pct" ? "pct" : "atr",
    sl_value: Number($("slValue").value),
    tp_type: $("tpType").value,
    tp_value: Number($("tpValue").value),
    trailing_stop: trailOn,
    exit_mode: trailOn ? "trail" : "fixed",
    trail_mult: Number($("trailAtr").value),
    trail_atr_mult: Number($("trailAtr").value),
    fee_mode: $("feeMode").value || "taker_maker_tp",
    trigger_source: $("triggerSource").value || "trade",
    capital_inr: Number($("capital").value),
    initial_capital_inr: Number($("capital").value),
    leverage: Number($("leverage").value),
    risk_pct: Number($("risk").value),
    risk_per_trade_pct: Number($("risk").value),
    max_daily_loss_pct: Number($("dailyLoss").value || 5),
    slippage_bps: Number($("slippage").value || 0),
    trend_filter_4h: $("trend4h").checked,
    cost_gate: $("costGate").checked,
    strict_lot_cap: $("strictLot").checked,
    cooldown_bars: st?.cooldown_bars ?? 1,
    mark_fill_mode: st?.mark_fill_mode ?? "trigger",
    walk_forward_windows: 3,
    include_chart: true,
  };
  if ($("daysSelect").value === "custom") {
    if (!$("startDate").value || !$("endDate").value) throw new Error("Pick a custom start and end date");
    req.days = null;
    req.start = `${$("startDate").value}T00:00:00Z`;
    req.end = `${$("endDate").value}T00:00:00Z`;
  } else {
    req.days = Number($("daysSelect").value);
    const a = $("endSelect").value === "step3c" ? state.anchor : $("endSelect").value === "step4b" ? state.anchor4b : null;
    if (a) { req.end = a.end; req.history_start = a.warmup_start; }
  }
  if (st?.history_start) req.history_start = st.history_start;
  return req;
}

async function runBacktest(opts = {}) {
  let req;
  try { req = opts.requestOverride || readRequest(); } catch (e) { toast(e.message, true); return; }
  if (!req.symbols.length) { toast("Select a coin", true); return; }
  $("runBtn").disabled = true;
  $("chartLoading").classList.remove("hidden");
  try {
    const r = await api("/api/backtest/run", { method: "POST", body: JSON.stringify(req) });
    state.result = r;
    state.resultSaved = !!opts.markSaved;
    state.selectedTrade = null;
    $("emptyRunOverlay").classList.add("hidden");
    renderResult();
    const w = r.window;
    $("runInfo").textContent = `${fmtTime(w.start)} → ${fmtTime(w.end)} UTC (${Math.round(w.days)}d) · ${r.elapsed_ms} ms`;
    if (state.resultSaved) {
      $("unsavedBadge").textContent = "Loaded from saved result";
      $("unsavedBadge").className = "unsaved-badge saved";
      $("saveResultBtn").disabled = false;
    } else {
      $("unsavedBadge").textContent = "Unsaved preview — click Save result to keep";
      $("unsavedBadge").className = "unsaved-badge unsaved";
      $("saveResultBtn").disabled = false;
    }
  } catch (e) {
    toast(`Backtest failed: ${e.message}`, true);
  } finally {
    $("runBtn").disabled = false;
    $("chartLoading").classList.add("hidden");
  }
}

function renderResult() {
  const r = state.result;
  const leg0 = r.legs[0] || {};
  $("overviewSubtitle").textContent = `${leg0.symbol} · ${r.config.strategy_name || leg0.strategy} · ${leg0.timeframe} · ${r.config.leverage}x`;
  renderKpis(r);
  const syms = Object.keys(r.charts);
  $("chartTabs").innerHTML = syms.length > 1 ? syms.map((s) => `<button class="tab" data-sym="${esc(s)}">${esc(s)}</button>`).join("") : "";
  document.querySelectorAll("#chartTabs .tab").forEach((b) => { b.onclick = () => renderChart(b.dataset.sym); });
  renderEquity();
  renderChart(syms.includes(state.chartSymbol) ? state.chartSymbol : syms[0]);
  renderLedger();
  renderResearchRejects();
  renderWalkForward();
}

function kpi(label, value, sub = "", extra = "") {
  return `<div class="kpi ${extra}"><div class="k-label">${label}</div><div class="k-value">${value}</div><div class="k-sub">${sub}</div></div>`;
}

function renderKpis(r) {
  const s = r.summary;
  const wins = r.trades.filter((t) => t.net_pnl_usd > 0).length;
  $("kpis").innerHTML = [
    `<div class="kpi">
      <div class="kpi-top"><span class="kpi-ico ico-green">📊</span><span class="k-label">Net profit</span></div>
      <div class="k-value ${cls(s.net_pnl_inr)}">${inr(s.net_pnl_inr, false)}</div>
      <div class="k-sub ${cls(s.net_return_pct)}">${pct(s.net_return_pct, true)} return</div>
    </div>`,
    `<div class="kpi">
      <div class="kpi-top"><span class="kpi-ico ico-blue">%</span><span class="k-label">Win rate</span></div>
      <div class="k-value">${pct(s.win_rate_pct, false, 1)}</div>
      <div class="k-sub">${wins} of ${s.total_trades} trades</div>
    </div>`,
    `<div class="kpi">
      <div class="kpi-top"><span class="kpi-ico ico-blue">📈</span><span class="k-label">Profit factor</span></div>
      <div class="k-value">${pf(s.profit_factor)}</div>
      <div class="k-sub">gross wins / losses</div>
    </div>`,
    `<div class="kpi">
      <div class="kpi-top"><span class="kpi-ico ico-red">↘</span><span class="k-label">Max drawdown</span></div>
      <div class="k-value neg">${pct(-Math.abs(s.max_drawdown_pct || 0), false)}</div>
      <div class="k-sub">Fees+GST ${inr(-s.fees_gst_inr)}</div>
    </div>`,
    `<div class="kpi">
      <div class="kpi-top"><span class="kpi-ico ico-slate">≣</span><span class="k-label">Total trades</span></div>
      <div class="k-value">${s.total_trades}</div>
      <div class="k-sub">L ${s.long_trades} · S ${s.short_trades}</div>
    </div>`,
  ].join("");
}

/* ------------------------------------------------------------------ ledger */
const LEDGER_COLS = [
  ["entry_time", "Date / Time (Entry)", "l"],
  ["exit_time", "Exit Time", "l"],
  ["symbol", "Symbol", "l"],
  ["side", "Side", "l"],
  ["entry_price", "Entry Price"],
  ["exit_price", "Exit Price"],
  ["net_pnl_inr", "Net P&L (₹)"],
  ["exit_reason", "Exit Reason", "l"],
  ["minutes_held", "Duration"],
  ["equity_after_inr", "Equity (₹)"],
];

function fmtTradePx(v) {
  if (!isNum(v)) return esc(v);
  const abs = Math.abs(v);
  if (abs > 0 && abs < 1) return v.toFixed(4);
  if (abs > 0 && abs < 10) return v.toFixed(3);
  return v.toFixed(2);
}

function exitReasonBadge(reason) {
  const r = String(reason || "EXIT").toUpperCase();
  const label = r === "TSL" ? "TRAIL" : r;
  const klass = r === "TP" ? "tag-tp" : r === "SL" ? "tag-sl" : (r === "TSL" || r === "TRAIL") ? "tag-trail" : r === "BE" ? "tag-be" : "tag-reason";
  return `<span class="tag ${klass}">${esc(label)}</span>`;
}

function ledgerCell(t, key) {
  const v = t[key];
  switch (key) {
    case "entry_time":
    case "exit_time":
      return `<span class="ts-mono">${esc(fmtTime(v))} UTC</span>`;
    case "side":
      return `<span class="tag ${v === "LONG" ? "tag-long" : "tag-short"}">${esc(v)}</span>`;
    case "entry_price":
    case "exit_price":
      return fmtTradePx(v);
    case "net_pnl_inr":
      return `<span class="${cls(v)}"><b>${inr(v)}</b></span>`;
    case "exit_reason":
      return exitReasonBadge(v);
    case "equity_after_inr":
      return `₹${nf2.format(v)}`;
    case "minutes_held":
      return v >= 1440 ? `${(v / 1440).toFixed(1)}d` : v >= 60 ? `${(v / 60).toFixed(1)}h` : `${v}m`;
    default:
      return esc(v);
  }
}

function renderLedger() {
  const trades = state.result.trades;
  $("ledgerCount").textContent = `${trades.length} trades · Sample rows from current run`;
  $("exportCsv").disabled = !trades.length;
  const head = `<thead><tr>${LEDGER_COLS.map(([, l, a]) => `<th class="${a || ""}">${l}</th>`).join("")}</tr></thead>`;
  const body = trades.length
    ? trades.map((t, i) => `<tr data-i="${i}">${LEDGER_COLS.map(([k, , a]) => `<td class="${a || ""}">${ledgerCell(t, k)}</td>`).join("")}</tr>`).join("")
    : `<tr><td class="l muted" colspan="${LEDGER_COLS.length}">No trades in this window</td></tr>`;
  $("ledgerTable").innerHTML = head + `<tbody id="tradesTableBody">${body}</tbody>`;
  $("ledgerTable").querySelectorAll("tbody tr[data-i]").forEach((tr) => {
    tr.onclick = () => selectTrade(trades[Number(tr.dataset.i)]);
  });
}

function selectTrade(tr, { fromChart = false } = {}) {
  state.selectedTrade = tr.trade_id;
  if (tr.symbol !== state.chartSymbol) renderChart(tr.symbol);
  const ch = state.result.charts[tr.symbol];
  const pad = Math.max(30 * ch.tf_sec, (tr.exit_time_ts - tr.entry_time_ts) * 0.6);
  priceChart.timeScale().setVisibleRange({ from: tr.entry_time_ts - pad, to: tr.exit_time_ts + pad });

  clearTradeLines();
  const long = tr.side === "LONG";
  const line = (price, color, title) => candleSeries.createPriceLine({ price, color, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title });
  state.tradeLines = [
    line(tr.entry_price, "#cbd5e1", `#${tr.trade_id} entry`),
    line(tr.initial_sl, COLORS.down, "SL"),
    line(tr.tp_price, COLORS.up, "TP"),
    line(tr.exit_price, long === tr.exit_price > tr.entry_price ? "#4ade80" : "#fb923c", `exit ${tr.exit_reason}`),
  ];
  if (tr.final_sl !== tr.initial_sl) state.tradeLines.push(line(tr.final_sl, COLORS.warn, "final SL"));

  showTab("ledger");
  const rows = $("ledgerTable").querySelectorAll("tbody tr");
  rows.forEach((row) => row.classList.toggle("selected", state.result.trades[Number(row.dataset.i)].trade_id === tr.trade_id));
  const sel = $("ledgerTable").querySelector("tbody tr.selected");
  if (sel && fromChart) sel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  if (!fromChart) $("priceChart").scrollIntoView({ block: "center", behavior: "smooth" });
}

function exportCsv() {
  const trades = state.result && state.result.trades;
  if (!trades || !trades.length) return;
  const cols = ["trade_id", "entry_time", "exit_time", "symbol", "side", "entry_price", "exit_price", "net_pnl_inr",
    "exit_reason", "minutes_held", "equity_after_inr", "signal_bar", "contracts", "contract_value",
    "initial_sl", "final_sl", "tp_price", "notional_entry_usd", "notional_exit_usd",
    "margin_usd", "gross_pnl_usd", "entry_fee_rate", "exit_fee_rate", "entry_fee_usd", "exit_fee_usd", "fees_usd", "gst_usd",
    "funding_usd", "funding_events", "net_pnl_usd", "gross_pnl_inr", "fees_inr", "gst_inr", "funding_inr"];
  const fmtCsvVal = (t, c) => {
    if (c === "entry_time" || c === "exit_time") return t[c] ? `${fmtTime(t[c])} UTC` : "";
    return t[c];
  };
  const q = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = [cols.join(","), ...trades.map((t) => cols.map((c) => q(fmtCsvVal(t, c))).join(","))].join("\n");
  const legs = state.result.legs.map((l) => `${l.symbol}-${l.strategy}-${l.timeframe}`).join("_");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = `ledger_${legs}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ------------------------------------------------------------------ walk-forward */
function renderWalkForward() {
  const r = state.result;
  const rows = [...r.windows.map((w) => ({ ...w, label: w.name })),
    { label: "Full", start: r.window.start, end: r.window.end, days: r.window.days, summary: r.summary, audit_passed: r.audit.passed }];
  const syms = r.legs.map((l) => l.symbol);
  $("wfNote").textContent = r.windows.length
    ? `Each window is an independent run with fresh ₹${nf0.format(r.config.initial_capital_inr)} capital.`
    : "Window breakdown disabled.";
  const head = ["Window", "Start (UTC)", "End (UTC)", "Days", "Trades", syms.length > 1 ? syms.join(" / ") : null, "Win %", "Gross ₹", "Fees+GST ₹", "Funding ₹", "Net ₹", "Return", "PF", "Max DD", "Audit"].filter(Boolean);
  const body = rows.map((w) => {
    const s = w.summary;
    const cells = [
      `<td class="l"><b>${esc(w.label)}</b></td>`, `<td class="l">${fmtTime(w.start)}</td>`, `<td class="l">${fmtTime(w.end)}</td>`,
      `<td>${w.days}</td>`, `<td>${s.total_trades}</td>`,
      syms.length > 1 ? `<td>${syms.map((x) => s.trades_by_symbol[x] || 0).join(" / ")}</td>` : null,
      `<td>${pct(s.win_rate_pct, false, 1)}</td>`, `<td class="${cls(s.gross_pnl_inr)}">${inr(s.gross_pnl_inr)}</td>`,
      `<td>${inr(-s.fees_gst_inr)}</td>`, `<td class="${cls(s.funding_inr)}">${inr(s.funding_inr)}</td>`,
      `<td class="${cls(s.net_pnl_inr)}"><b>${inr(s.net_pnl_inr)}</b></td>`, `<td class="${cls(s.net_return_pct)}">${pct(s.net_return_pct, true)}</td>`,
      `<td>${pf(s.profit_factor)}</td>`, `<td>${pct(s.max_drawdown_pct)}</td>`,
      `<td><span class="tag ${w.audit_passed ? "tag-ok" : "tag-bad"}">${w.audit_passed ? "OK" : "FAIL"}</span></td>`,
    ].filter(Boolean);
    return `<tr>${cells.join("")}</tr>`;
  }).join("");
  $("wfTable").innerHTML = `<thead><tr>${head.map((h, i) => `<th class="${i < 3 ? "l" : ""}">${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody>`;
}

/* ------------------------------------------------------------------ sync */
function renderSyncStatus(s) {
  if (!s || s.state === "idle") { $("syncStatus").textContent = ""; return; }
  if (s.state === "running") $("syncStatus").textContent = `Syncing… ${s.message || ""}`;
  else if (s.state === "done") $("syncStatus").textContent = `Synced ${fmtTime(s.finished)} UTC`;
  else if (s.state === "error") $("syncStatus").textContent = `Sync error: ${s.error}`;
  $("syncBtn").disabled = s.state === "running";
}

async function startSync(body = {}) {
  const r = await api("/api/data/sync", { method: "POST", body: JSON.stringify(body) });
  renderSyncStatus(r);
  pollSync();
  return r;
}

function pollSync() {
  clearInterval(state.syncTimer);
  state.syncTimer = setInterval(async () => {
    let s;
    try { s = await api("/api/data/sync"); } catch (_) { return; }
    renderSyncStatus(s);
    if (s.state === "running") return;
    clearInterval(state.syncTimer);
    if (s.state === "done") {
      const fetched = (s.results || []).reduce((a, x) => a + x.fetched, 0);
      toast(`Sync complete: ${fetched.toLocaleString()} new 1m rows${s.add_symbol ? ` · added ${s.add_symbol}` : ""}`);
      await loadStatus();
    } else if (s.state === "error") {
      toast(`Sync failed: ${s.error}`, true);
    }
  }, 1500);
}

/* ------------------------------------------------------------------ wiring */
function renderResearchRejects() {
  const summary = state.result?.summary;
  const reasons = [
    ["skipped_in_position", "Position already open", "A position was already open for the symbol."],
    ["skipped_cooldown", "Cooldown", "The strategy was waiting for its entry cooldown to finish."],
    ["skipped_daily_halt", "Daily loss halt", "The daily loss limit blocked new entries."],
    ["skipped_insufficient_capital", "Insufficient capital", "Available capital could not cover the required position."],
    ["skipped_lot_budget", "Lot / risk budget", "The minimum lot exceeded the trade risk budget."],
    ["skipped_no_atr", "ATR unavailable", "The required ATR value was not available."],
  ];
  const rows = summary ? reasons.filter(([key]) => key in summary) : [];
  const total = rows.reduce((sum, [key]) => sum + Number(summary[key] || 0), 0);
  $("researchRejectsNote").textContent = summary
    ? `${nf0.format(total)} skipped signals · Aggregate counts for the current backtest`
    : "Run a backtest to inspect blocked entries and skipped signals.";
  $("researchRejectsTable").querySelector("tbody").innerHTML = rows.length
    ? rows.map(([key, label, description]) => `<tr><td class="l">${label}</td><td><span class="tag ${summary[key] ? "tag-warn" : "tag-reason"}">${nf0.format(summary[key] || 0)}</span></td><td class="l reject-description">${description}</td></tr>`).join("")
    : `<tr><td class="l muted" colspan="3">${summary ? "This result does not include skipped-entry counters." : "No active backtest preview."}</td></tr>`;
}

function showTab(name) {
  document.querySelectorAll(".bottom .tab").forEach((b) => {
    const active = b.dataset.tab === name;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
    b.tabIndex = active ? 0 : -1;
  });
  ["ledger", "equity", "rejects", "results", "wf"].forEach((t) => {
    const el = $(`tab-${t}`);
    if (el) el.classList.toggle("hidden", t !== name);
  });
  if (name === "equity") requestAnimationFrame(resizeTerminalCharts);
}

function bind() {
  $("runBtn").onclick = () => runBacktest();
  $("saveResultBtn").onclick = saveCurrentBacktestResult;

  $("symbolSelect").onchange = async () => {
    await loadCustomStrategies($("symbolSelect").value);
    markPreviewStale();
  };
  $("strategySelect").onchange = () => {
    applySelectedStrategyDefaults();
    markPreviewStale();
  };

  document.querySelectorAll("#tfPills .tf-pill").forEach((b) => {
    b.onclick = () => {
      setTimeframePill(b.dataset.tf);
      markPreviewStale();
    };
  });

  document.querySelectorAll("[data-risk]").forEach((b) => {
    b.onclick = () => {
      setRiskValue(b.dataset.risk);
      markPreviewStale();
    };
  });
  $("risk").oninput = () => {
    setRiskValue($("risk").value);
    markPreviewStale();
  };

  ["capital", "leverage", "slType", "slValue", "tpType", "tpValue", "trailEnabled", "trailAtr", "slippage", "feeMode", "daysSelect"].forEach((id) => {
    const el = $(id);
    if (el) el.addEventListener("change", () => {
      if (id === "daysSelect") toggleCustomRange();
      markPreviewStale();
    });
  });

  $("newStrategyBtn").onclick = () => openStrategyModal(true);
  $("editStrategyBtn").onclick = () => openStrategyModal(false);
  $("stratRuleInput").onchange = () => renderRuleParamInputs($("stratRuleInput").value, {});
  $("stratCancelBtn").onclick = () => $("strategyDialog").close();
  $("strategyForm").addEventListener("submit", saveStrategyFromModal);
  $("stratDeleteBtn").onclick = deleteStrategyFromModal;

  $("toggleIndicatorsBtn").onclick = () => {
    state.indicatorsVisible = !state.indicatorsVisible;
    $("toggleIndicatorsBtn").classList.toggle("active", state.indicatorsVisible);
    if (state.result && state.chartSymbol) renderChart(state.chartSymbol);
  };
  $("expandChartBtn").onclick = () => {
    $("priceChartCard").classList.toggle("expanded");
    if (priceChart) priceChart.timeScale().fitContent();
  };

  const researchTabs = [...document.querySelectorAll(".bottom .tab")];
  researchTabs.forEach((b, index) => {
    b.onclick = () => {
      showTab(b.dataset.tab);
      if (b.dataset.tab === "results") loadSavedResults();
    };
    b.addEventListener("keydown", event => {
      let next;
      if (event.key === "ArrowRight") next = (index + 1) % researchTabs.length;
      else if (event.key === "ArrowLeft") next = (index - 1 + researchTabs.length) % researchTabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = researchTabs.length - 1;
      else return;
      event.preventDefault();
      researchTabs[next].click();
      researchTabs[next].focus();
    });
  });
  $("exportCsv").onclick = exportCsv;

  ["resSymbolFilter", "resTfFilter", "resMinWrFilter", "resMinPfFilter"].forEach((id) => {
    $(id).addEventListener("change", loadSavedResults);
  });
  $("resStratFilter").addEventListener("input", () => {
    clearTimeout(state._filterTimer);
    state._filterTimer = setTimeout(loadSavedResults, 220);
  });
  $("resClearFiltersBtn").onclick = () => {
    $("resSymbolFilter").value = "";
    $("resStratFilter").value = "";
    $("resTfFilter").value = "";
    $("resMinWrFilter").value = "";
    $("resMinPfFilter").value = "";
    loadSavedResults();
  };

}

/* ------------------------------------------------------------------ Step 7: bot operations view */
const bot = { status: null, busy: false };
const terminal = { view: "lab", status: null, pending: null, requested: 0, rendered: 0 };

function setMoreMenu(open) {
  $("terminalMoreMenu").classList.toggle("more-open", open);
  $("terminalMoreToggle").setAttribute("aria-expanded", String(open));
}

function showView(name) {
  if (name === "research") name = "lab";
  const changed = terminal.view !== name;
  terminal.view = name;
  const moreWasOpen = $("terminalMoreToggle").getAttribute("aria-expanded") === "true";
  if (moreWasOpen && $("terminalMoreMenu").contains(document.activeElement)) $("terminalMoreToggle").focus();
  setMoreMenu(false);
  $("terminalMoreToggle").classList.toggle("active", name === "analytics" || name === "settings");
  document.querySelectorAll(".vbtn[data-view]").forEach((b) => {
    const active = b.dataset.view === name;
    b.classList.toggle("active", active);
    if (active) {
      b.setAttribute("aria-current", "page");
      $("terminalPageTitle").textContent = b.querySelector(".nav-label").textContent;
      $("terminalBreadcrumb").textContent = b.querySelector(".nav-short").textContent;
    } else {
      b.removeAttribute("aria-current");
    }
  });
  $("labView").classList.toggle("hidden", name !== "lab");
  $("botView").classList.toggle("hidden", name !== "bot");
  $("manualView").classList.toggle("hidden", name !== "manual");
  if ($("dataView")) $("dataView").classList.toggle("hidden", name !== "data");
  if ($("strategiesView")) $("strategiesView").classList.toggle("hidden", name !== "strategies");
  $("analyticsView").classList.toggle("hidden", name !== "analytics");
  $("settingsView").classList.toggle("hidden", name !== "settings");
  if (history.replaceState) history.replaceState(null, "", name === "lab" ? "#research" : `#${name}`);
  if (changed) window.scrollTo(0, 0);
  clearInterval(mt.timer);
  if (name === "bot") {
    refreshBotView();
  } else if (name === "manual") {
    mtEnter();
  } else if (name === "data") {
    dlEnter();
  } else if (name === "strategies") {
    slEnter();
  } else if (name === "analytics") {
    loadAnalytics();
  } else if (name === "settings") {
    loadDiagnostics();
  }
  requestAnimationFrame(resizeTerminalCharts);
}

function botMsg(text, isError = false) {
  const m = $("botMsg");
  m.textContent = text;
  m.classList.toggle("error", isError);
}

function setBadge(id, text, klass) {
  const b = $(id);
  if (!b) return;
  b.textContent = text;
  b.className = `badge ${klass}`;
}

function terminalMode(s) {
  return s?.runner?.running ? s.runner.mode : s?.journal_mode || s?.mode;
}

function renderTerminalStatus(s, request) {
  if (request < terminal.rendered) return;
  terminal.rendered = request;
  terminal.status = s;
  const running = !!s?.runner?.running;
  const mode = terminalMode(s);
  const modeLabel = mode?.toUpperCase();
  const modeStyle = { paper: "badge-paper", testnet: "badge-testnet", live: "badge-live" }[mode] || "badge-bot-off";
  const stopped = s && s.process?.state !== "unknown";
  const status = running ? "RUNNING" : stopped ? "BOT STOPPED" : "BOT UNKNOWN";
  const badgeText = modeLabel ? `${status} · ${modeLabel}` : status;
  if ($("botBadge").textContent !== badgeText) setBadge("botBadge", badgeText, running ? modeStyle : "badge-bot-off");
  $("terminalBotActive").classList.toggle("hidden", !running);
  setBadge("terminalAccountMode", modeLabel || "—", modeStyle);

  const wallet = mode === (s?.journal_mode || s?.mode) ? s?.wallet : null;
  renderTerminalEquity(wallet?.total_equity_inr);
  const pnl = wallet?.today_pnl_pct;
  const limit = wallet?.daily_loss_limit_pct;
  const used = isNum(pnl) ? Math.max(0, -pnl) : null;
  const ratio = used !== null && isNum(limit) && limit > 0 ? used / limit : null;
  const guard = $("terminalLossGuard");
  guard.classList.toggle("safe", ratio !== null && ratio < .75);
  guard.classList.toggle("caution", ratio !== null && ratio >= .75 && ratio < 1);
  guard.classList.toggle("exhausted", ratio !== null && ratio >= 1);
  const format = value => isNum(value) ? `${Number(value.toFixed(2))}%` : "—";
  $("terminalLossValue").textContent = `${format(used)} / ${format(limit)}`;
  $("terminalLossFill").style.width = `${Math.min(100, (ratio ?? 0) * 100)}%`;
  guard.setAttribute("aria-label", `Daily loss ${format(used)} used out of ${format(limit)}. Open Bot Account Settings.`);
}

function loadTerminalStatus() {
  if (!terminal.pending) {
    const request = ++terminal.requested;
    terminal.pending = api("/api/bot/status", { signal: AbortSignal.timeout(15000) })
      .then(s => renderTerminalStatus(s, request))
      .catch(() => renderTerminalStatus(null, request))
      .finally(() => { terminal.pending = null; });
  }
  return terminal.pending;
}

async function refreshBotView() {
  const request = ++terminal.requested;
  const s = await loadBotStatus();
  if (s && !s.historical_session && (s.journal_mode || s.mode) === (s.runner.running ? s.runner.mode : "paper")) {
    renderTerminalStatus(s, request);
  } else {
    await loadTerminalStatus();
  }
}

const paperAccountUi = {session: "", offset: 0, draftKey: null, draftBinding: null, dirty: false,
  busy: false, request: null, loadSeq: 0, accountSeq: 0, processSeq: 0,
  account: null, catalog: null, loadedSession: null, process: null, accountError: "", statusError: "",
  accountApi: "loading", stopping: false, minRevision: null, minRevisionSession: null};

function botSelectedMode() { return $("botMode").value || "paper"; }

function accountForMode(s = bot.status || {}) {
  const mode = botSelectedMode();
  const cached = paperAccountUi.account;
  return cached && (cached.mode || "paper") === mode ? cached : (mode === "paper" ? s.paper_account : null);
}
function accountRequestKey(mode = botSelectedMode()) { return mode === "paper" ? "deltaPaperAccountRequest" : `deltaAccountRequest:${mode}`; }
function paperDraftPreview() {
  const a = accountForMode(), limit = Number($("paperDailyLossInput").value);
  const valid = Number.isFinite(limit) && limit >= 0.5 && limit <= 95;
  $("dailyLossMeterValue").textContent = valid ? `${limit}%` : "–";
  $("dailyLossMeterFill").style.width = `${valid ? limit : 0}%`;
  $("dailyLossMeter").setAttribute("aria-valuenow", String(valid ? limit : 0));
  $("dailyLossMeter").setAttribute("aria-valuetext", valid ? `${limit}% of daily opening balance` : "Enter a valid daily loss limit");
  const baseline = Number(a?.daily_baseline_inr);
  $("dailyLossAllowance").textContent = a?.initialized && valid && Number.isFinite(baseline)
    ? `${limit}% of ${inr(baseline, false)} UTC opening balance = ${inr(baseline * limit / 100, false)} max daily loss`
    : "Enter a daily loss percentage between 0.5% and 95%.";
  if (!a?.initialized) { $("paperAccountDraft").textContent = "Initialize a paper account or refresh the Delta wallet to load applied values."; return; }
  $("paperAccountDraft").textContent = valid
    ? `Draft allowance ${inr(baseline * limit / 100, false)}. Click Update limit to save.`
    : "Daily Loss Limit must be between 0.5% and 95%.";
}

function renderBotHaltAlert(s, account, mode, archive) {
  const current = (s.journal_mode || s.mode) === mode;
  const halted = (current ? s.daily_halted : undefined) ?? account?.halted;
  const notices = [];
  if (current && s.wallet_provisional) notices.push(`Funding settlements pending (${(s.pending_funding || []).length}). Wallet P&L is provisional; new entries are blocked while protective management continues.`);
  if (halted) notices.push(`Account halted: ${(current && s.halt_reason) || account?.halt_reason || "review account risk and runner diagnostics"}.`);
  $("botAlertText").textContent = notices.join(" ");
  $("botAlert").classList.toggle("is-hidden", notices.length === 0);
  $("botClearHalt").classList.toggle("is-hidden", !halted || archive || (mode !== "paper" && mode !== "live"));
  $("botClearHalt").disabled = paperAccountUi.busy || bot.busy;
}

function renderPaperAccount(s) {
  s = s || bot.status || {};
  const mode = botSelectedMode(), isPaper = mode === "paper";
  const a = accountForMode(s);
  const matchingCatalog = !paperAccountUi.catalog?.mode || paperAccountUi.catalog.mode === mode;
  const catalog = (matchingCatalog ? paperAccountUi.catalog : null) || (isPaper ? s.paper_session_catalog : null) || a || {};
  const archive = isPaper && (!!paperAccountUi.session || !!(paperAccountUi.catalog ? catalog.historical_session : s.historical_session));
  const loadingSession = isPaper && paperAccountUi.catalog && paperAccountUi.loadedSession !== paperAccountUi.session;
  renderBotHaltAlert(s, a, mode, archive);
  $("paperAccountCard").classList.toggle("hidden", false);
  $("accountSettingsTitle").textContent = `${mode.toUpperCase()} Account Settings`;
  $("paperCapitalField").classList.toggle("hidden", !isPaper);
  $("paperSessionField").classList.toggle("hidden", !isPaper);
  $("paperSessionNew").classList.toggle("hidden", !isPaper);
  const process = paperAccountUi.stopping ? {state:"stopping",pid:paperAccountUi.process?.pid} :
    (paperAccountUi.process || s.process || {state:"unknown",error:"Process status has not been verified."});
  $("paperAccountLifecycle").textContent = `Account API: ${paperAccountUi.accountApi} · Runner: ${process.state.toUpperCase()}${process.pid ? " · PID " + process.pid : ""}. Daily limits can be changed while running.`;
  const blockers = [];
  if (loadingSession) blockers.push("Loading selected session.");
  if (archive) blockers.push("Archived session is read-only.");
  if (paperAccountUi.accountError) blockers.push(`Account verification failed: ${paperAccountUi.accountError}`);
  if (isPaper && paperAccountUi.statusError) blockers.push(`Status verification failed: ${paperAccountUi.statusError}`);
  const binding = paperAccountUi.draftBinding;
  if (paperAccountUi.dirty && binding && (binding.mode || "paper") === mode &&
      (binding.session_id !== catalog.session_id || binding.revision !== catalog.revision))
    blockers.push("Account changed since this draft. Reload Applied Values before saving.");
  const resetBlockers = [];
  if (process.state !== "stopped") resetBlockers.push(`Stop Bot Process and verify termination${process.error ? ": " + process.error : ""}`);
  if (a?.positions) resetBlockers.push(`close ${a.positions} position(s)`);
  if (a?.unresolved_intents) resetBlockers.push(`resolve ${a.unresolved_intents} order intent(s)`);
  if (a?.funding_obligations) resetBlockers.push(`book ${a.funding_obligations} funding obligation(s)`);
  $("paperAccountBlockers").textContent = [...blockers, ...(isPaper && resetBlockers.length ? [`New paper session requires: ${resetBlockers.join(", ")}.`] : [])].join(" ");
  const select = $("paperSessionSelect"), wanted = paperAccountUi.session;
  const options = `<option value="">Active paper account</option>` + (catalog.sessions || []).map(x =>
    `<option value="${esc(x.id)}">Archived ${esc(x.closed_at)} · ${x.trade_count} trades · ${inr(x.equity_inr, false)}${x.halted ? " · HALTED" : ""}</option>`).join("");
  if (select.innerHTML !== options) select.innerHTML = options;
  select.value = wanted;
  if (loadingSession) $("paperAccountApplied").textContent = "Loading selected session…";
  else if (!a?.initialized) $("paperAccountApplied").textContent = isPaper ? "No persisted paper wallet. Start New Paper Session to initialize it." : "Loading the real Delta wallet and applied daily limit…";
  else {
    $("paperAccountApplied").textContent = `${archive ? "ARCHIVED · read only. " : "Applied: "}Daily loss ${a.daily_loss_limit_pct}% · ${isPaper ? "Capital" : "Delta wallet"} ${inr(isPaper ? a.capital_inr : a.equity_inr, false)} · Allowance ${inr(a.allowance_inr, false)}. Basis: ${a.baseline_basis}, ${a.baseline_date_utc || "not initialized"} UTC, ${inr(a.daily_baseline_inr, false)}. ${a.halted ? "HALTED · " + (a.halt_reason || "") : "Account active"}.`;
    const key = `${mode}:${catalog.session_id}:${catalog.revision}`;
    if (!archive && !paperAccountUi.dirty && paperAccountUi.draftKey !== key) {
      if (isPaper) $("paperCapitalInput").value = a.capital_inr;
      $("paperDailyLossInput").value = a.daily_loss_limit_pct;
      paperAccountUi.draftKey = key;
      paperAccountUi.draftBinding = {mode,session_id:catalog.session_id,revision:catalog.revision};
    }
  }
  const request = paperAccountUi.request;
  const pending = catalog.pending || (request && (request.body?.mode || "paper") === mode ? request : null);
  const blocked = blockers.length > 0 || paperAccountUi.busy || bot.busy;
  const limit = Number($("paperDailyLossInput").value), capital = Number($("paperCapitalInput").value);
  const validLimit = Number.isFinite(limit) && limit >= 0.5 && limit <= 95;
  const limitDiffers = Boolean(a?.initialized && validLimit && Math.abs(limit - Number(a.daily_loss_limit_pct)) > 1e-9);
  $("paperCapitalInput").disabled = !isPaper || archive || paperAccountUi.busy || !!pending;
  $("paperDailyLossInput").disabled = archive || paperAccountUi.busy || !!pending;
  $("paperLimitSave").disabled = !!blocked || !!pending || !validLimit || !a?.initialized || !limitDiffers;
  $("paperSessionNew").disabled = !isPaper || !!blocked || !!pending || resetBlockers.length > 0 || !a || !validLimit || !Number.isFinite(capital) || capital <= 0;
  $("paperAccountRetry").classList.toggle("hidden", !pending || archive);
  $("paperAccountRetry").disabled = archive || loadingSession || paperAccountUi.busy || bot.busy || !!paperAccountUi.accountError || (isPaper && !!paperAccountUi.statusError);
  for (const preset of [4,5,10,25,50]) {
    $("dailyPreset" + preset).disabled = archive || paperAccountUi.busy || !!pending || !a?.initialized;
    $("dailyPreset" + preset).classList.toggle("active", limit === preset);
  }
  if (isPaper) {
    $("botStart").disabled = $("botStep").disabled = process.state !== "stopped" || archive || !!catalog.pending || !!paperAccountUi.statusError || bot.busy || paperAccountUi.busy;
    $("botStop").disabled = process.state !== "running" || archive || bot.busy;
  }
  $("botProcessStatus").textContent = `Runner process: ${process.state.toUpperCase()}${process.pid ? " ? PID " + process.pid : ""}${process.error ? " ? " + process.error : ""}. Account ${a?.halted ? "HALTED" : (a?.initialized ? "active" : "uninitialized")}; process and account state are independent.`;
  if (pending && !$("paperAccountError").textContent) $("paperAccountError").textContent = "Retry the pending account operation to confirm its outcome.";
  if (archive) $("paperAccountDraft").textContent = "Historical journal selected. Select Active paper account to change settings.";
  else paperDraftPreview();
  for (const id of ["botStart","botStep","botStop","botPause","botResume","botFlatten","botBackup","botTelegram"]) {
    if (archive) $(id).disabled = true;
  }
  $("botMode").disabled = archive || paperAccountUi.busy;
  if (catalog.pending) $("botStart").disabled = $("botStep").disabled = true;
  if (s && s.journal_mode) {
    const rows = s.evaluation_history || [];
    $("paperEvalHistory").innerHTML = `<thead><tr><th>Symbol</th><th>Candle close UTC</th><th>Evaluation UTC</th><th>Raw</th><th>Decision / reason</th><th>Saved configuration</th></tr></thead><tbody>` +
      rows.map(e => `<tr>${td(esc(e.symbol))}${td(esc(e.bar_close))}${td(esc(e.evaluated_at))}${td(esc(e.raw_signal ?? "not evaluated"))}${td(esc(e.decision + " · " + (e.skip_reason || "")))}${td(`<details><summary>${esc(e.config_id.slice(0,12))}</summary><pre>${esc(e.config_json)}</pre><pre>${esc(e.detail)}</pre></details>`)}</tr>`).join("") + `</tbody>`;
    $("paperEvalPrev").disabled = !s.evaluation_offset;
    $("paperEvalNext").disabled = !s.more_evaluations;
    const settlements = [...(s.settlement_history || [])];
    for (const f of s.funding_history || []) if (!settlements.some(x => x.symbol === f.symbol && x.at_us === f.at_us)) settlements.push({...f,status:"BOOKED (legacy)"});
    $("paperFundingHistory").innerHTML = `<thead><tr><th>Symbol</th><th>Settlement UTC</th><th>Status</th><th>Contracts</th><th>Rate (decimal)</th><th>Mark USD</th><th>Cashflow USD</th><th>Reason</th></tr></thead><tbody>` +
      (settlements.length ? settlements.map(f => `<tr>${td(esc(f.symbol))}${td(esc(new Date(f.at_us/1000).toISOString()))}${td(esc(f.status))}${td(esc(f.contracts))}${td(esc(f.rate ?? "missing"))}${td(esc(f.mark_price ?? "missing"))}${td(esc(f.cashflow_usd ?? "unresolved"))}${td(esc(f.reason || ""))}</tr>`).join("") : `<tr><td colspan="8">No settlement accounting records</td></tr>`) + `</tbody>`;
  }
}

async function clearBotHalt() {
  const button = $("botClearHalt"), mode = botSelectedMode();
  if (button.disabled || button.classList.contains("is-hidden") || bot.busy ||
      !window.confirm("Clear halt and reset consecutive loss streak to 0?")) return;
  paperAccountUi.busy = true;
  ++paperAccountUi.loadSeq;
  ++paperAccountUi.accountSeq;
  renderPaperAccount();
  try {
    const result = await api("/api/bot/clear_halt", {method:"POST", body:JSON.stringify({mode,reset_loss_streak:true})});
    const {daily_halted, halt_reason, halt_until, loss_streak, paper_account} = result.status;
    const account = accountForMode();
    if (account) Object.assign(account, {halted:daily_halted,halt_reason,halt_until_us:paper_account?.halt_until_us ?? null});
    const current = bot.status;
    if (current && (current.journal_mode || current.mode) === mode) {
      Object.assign(current, {daily_halted,halt_reason,halt_until,loss_streak,paper_account});
      renderBot(current);
    }
    toast("Halt cleared and consecutive loss streak reset to 0.");
  } catch (e) {
    toast(`Could not clear halt: ${e.message}`, true);
  } finally {
    paperAccountUi.busy = false;
    await loadBotStatus();
  }
}

async function paperAccountAction(operation, retry = false) {
  const mode = botSelectedMode(), isPaper = mode === "paper", isNew = operation === "new_session";
  if (paperAccountUi.busy || isPaper && (paperAccountUi.session || paperAccountUi.catalog?.historical_session || bot.status?.historical_session)) return;
  if (isPaper && paperAccountUi.catalog && paperAccountUi.loadedSession !== paperAccountUi.session) return;
  if (isNew && !isPaper) return;
  const a = accountForMode();
  if (!a || (!a.initialized && operation !== "new_session" && !retry)) return;
  const process = paperAccountUi.process;
  if (paperAccountUi.accountError || (isPaper && paperAccountUi.statusError) || isNew &&
      (paperAccountUi.stopping || process?.state !== "stopped" || a.positions || a.unresolved_intents || a.funding_obligations)) {
    $("paperAccountError").textContent = isNew ? "Stop the runner and resolve positions, intents and funding before starting a new paper session." : "Refresh account verification before applying settings.";
    return;
  }
  let request = retry ? ((paperAccountUi.catalog || bot.status?.paper_session_catalog)?.pending || paperAccountUi.request) : null;
  if (request && (request.body?.mode || "paper") !== mode) {
    $("paperAccountError").textContent = "The pending operation belongs to another mode. Select that mode to retry it.";
    return;
  }
  if (!request) {
    const limit = Number($("paperDailyLossInput").value), capital = Number($("paperCapitalInput").value);
    if (!Number.isFinite(limit) || limit < 0.5 || limit > 95 ||
        (operation === "new_session" && (!Number.isFinite(capital) || capital <= 0))) {
      $("paperAccountError").textContent = "Enter a finite Daily Loss Limit between 0.5% and 95%. New paper capital must be positive.";
      return;
    }
    if (operation === "daily_limit" && Math.abs(limit - Number(a.daily_loss_limit_pct)) <= 1e-9) {
      $("paperAccountError").textContent = "Enter a Daily Loss Limit % different from the applied value before saving.";
      return;
    }
    if (operation === "new_session" && !window.confirm(`${a.initialized ? `Archive the current paper session with equity ${inr(a.equity_inr, false)} and ${a.trade_count} trades?` : "Initialize a new paper account?"}\nNew capital: ${inr(capital, false)}; daily loss limit: ${limit}%.\nHistory will remain viewable. The new session starts STOPPED; it will not start trading automatically.`)) return;
    const binding = paperAccountUi.draftBinding || a;
    const requestId = crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
    request = {operation, body: {mode,request_id: requestId, expected_session_id:binding.session_id,
      expected_revision:binding.revision, daily_loss_limit_pct:limit}};
    if (operation === "new_session") Object.assign(request.body,{capital_inr:capital,confirmed_equity_inr:a.equity_inr ?? 0});
  }
  if (!request) return;
  paperAccountUi.request = request;
  localStorage.setItem(accountRequestKey(mode), JSON.stringify(request));
  paperAccountUi.busy = true;
  ++paperAccountUi.loadSeq;
  ++paperAccountUi.accountSeq; ++paperAccountUi.processSeq;
  renderPaperAccount(bot.status);
  try {
    const newSession = request.operation === "new_session";
    const result = await api(newSession ? "/api/bot/paper/sessions" : isPaper ? "/api/bot/paper/account/daily-loss" : "/api/bot/settings", {
      method:newSession ? "POST" : "PUT", body:JSON.stringify(request.body)});
    paperAccountUi.request = null;
    localStorage.removeItem(accountRequestKey(mode));
    paperAccountUi.dirty = false; paperAccountUi.draftKey = null; paperAccountUi.draftBinding = null;
    const applied = result.account_settings || result.paper_account;
    if (applied && mode === botSelectedMode()) {
      paperAccountUi.minRevision = Number(applied.revision);
      paperAccountUi.minRevisionSession = applied.session_id;
      paperAccountUi.account = applied;
      if (paperAccountUi.catalog) {
        paperAccountUi.catalog = {...paperAccountUi.catalog, ...applied, account_settings:applied, paper_account:isPaper ? applied : null};
      }
    }
    if (newSession) { paperAccountUi.session = ""; paperAccountUi.offset = 0; }
    $("paperAccountError").textContent = result.message;
    if (!newSession) toast(`Daily loss limit saved at ${result.daily_loss_limit_pct ?? request.body.daily_loss_limit_pct}%.`);
  } catch (e) {
    $("paperAccountError").textContent = e.message;
    if (request.operation === "daily_limit") toast(`Could not save daily loss limit: ${e.message}`, true);
    if (e.status && e.status < 500) {
      paperAccountUi.request = null;
      localStorage.removeItem(accountRequestKey(mode));
    }
  } finally {
    paperAccountUi.busy = false;
    await loadBotStatus();
  }
}

function initPaperAccount() {
  try { paperAccountUi.request = JSON.parse(localStorage.getItem(accountRequestKey()) || "null"); } catch (_) { /* no valid pending client request */ }
  for (const id of ["paperCapitalInput","paperDailyLossInput"]) $(id).oninput = () => { paperAccountUi.dirty = true; renderPaperAccount(); };
  $("paperDraftReload").onclick = () => { paperAccountUi.dirty = false; paperAccountUi.draftKey = null; renderPaperAccount(); };
  $("paperSessionSelect").onchange = () => { paperAccountUi.session = $("paperSessionSelect").value; paperAccountUi.offset = 0; loadBotStatus(); };
  $("paperLimitSave").onclick = () => paperAccountAction("daily_limit");
  $("botClearHalt").onclick = clearBotHalt;
  for (const limit of [4,5,10,25,50]) $("dailyPreset" + limit).onclick = () => {
    $("paperDailyLossInput").value = limit;
    paperAccountUi.dirty = true;
    renderPaperAccount();
  };
  $("paperSessionNew").onclick = () => paperAccountAction("new_session");
  $("paperAccountRetry").onclick = () => paperAccountAction(null,true);
  $("paperEvalPrev").onclick = () => { paperAccountUi.offset = Math.max(0,paperAccountUi.offset-100); loadBotStatus(); };
  $("paperEvalNext").onclick = () => { paperAccountUi.offset += 100; loadBotStatus(); };
}

async function loadPaperAccount() {
  const mode = botSelectedMode(), session = mode === "paper" ? paperAccountUi.session : "";
  renderPaperAccount();
  if (paperAccountUi.busy) return;
  const accountSeq = ++paperAccountUi.accountSeq, processSeq = ++paperAccountUi.processSeq;
  const current = () => botSelectedMode() === mode && (mode !== "paper" || paperAccountUi.session === session) && !paperAccountUi.busy;
  const query = session ? "?paper_session_id=" + encodeURIComponent(session) : "";
  await Promise.allSettled([
    api(mode === "paper" ? "/api/bot/paper/sessions" + query : `/api/bot/settings?mode=${mode}`, {signal:AbortSignal.timeout(8000)}).then(catalog => {
      if (!current() || accountSeq !== paperAccountUi.accountSeq) return;
      const incoming = catalog.account_settings || catalog.paper_account || catalog;
      if (!session && paperAccountUi.minRevision !== null &&
          incoming?.session_id === paperAccountUi.minRevisionSession &&
          Number(incoming?.revision) < paperAccountUi.minRevision) {
        return;
      }
      paperAccountUi.catalog = catalog; paperAccountUi.account = incoming;
      paperAccountUi.loadedSession = session;
      paperAccountUi.accountApi = "available"; paperAccountUi.accountError = ""; renderPaperAccount();
    }).catch(e => {
      if (!current() || accountSeq !== paperAccountUi.accountSeq) return;
      paperAccountUi.accountApi = "unavailable"; paperAccountUi.accountError = e.message; renderPaperAccount();
    }),
    api("/api/bot/process", {signal:AbortSignal.timeout(8000)}).then(process => {
      if (!current() || processSeq !== paperAccountUi.processSeq) return;
      paperAccountUi.process = process; renderPaperAccount();
    }).catch(e => {
      if (!current() || processSeq !== paperAccountUi.processSeq) return;
      paperAccountUi.process = {state:"unknown",error:`Process verification failed: ${e.message}`}; renderPaperAccount();
    })
  ]);
}

async function loadBotStatus() {
  const settings = loadPaperAccount(); // Independent of runtime status/market recalculation.
  try {
    if (paperAccountUi.busy) return;
    const seq = ++paperAccountUi.loadSeq;
    const mode = botSelectedMode(), session = paperAccountUi.session;
    const query = new URLSearchParams({mode, evaluation_offset: String(paperAccountUi.offset)});
    if (mode === "paper" && session) query.set("paper_session_id", session);
    const s = await api("/api/bot/status?" + query);
    if (seq !== paperAccountUi.loadSeq || paperAccountUi.busy || mode !== botSelectedMode() || session !== paperAccountUi.session) return;
    const returnedMode = s.journal_mode || s.mode;
    if (returnedMode !== mode) {
      throw new Error(`Journal mode mismatch: requested ${mode}, received ${returnedMode}`);
    }
    if (mode === "paper" && session && s.selected_paper_session_id !== session) {
      throw new Error(`Session mismatch: requested ${session}, received ${s.selected_paper_session_id || "active"}`);
    }
    if (mode === "paper" && !session && paperAccountUi.minRevision !== null &&
        s.paper_session_catalog?.session_id === paperAccountUi.minRevisionSession &&
        Number(s.paper_session_catalog?.revision) < paperAccountUi.minRevision) {
      return;
    }
    paperAccountUi.statusError = "";
    bot.status = s;
    renderBot(s);
    $("botRefresh").textContent = `updated ${new Date().toISOString().slice(11, 19)} UTC · auto-refresh 5s`;
    return s;
  } catch (e) {
    paperAccountUi.statusError = e.message;
    $("botRefresh").textContent = `status failed: ${e.message}`;
    renderPaperAccount(bot.status);
  } finally {
    await settings;
  }
}

function chip(ok, yes = "PASS", no = "block") { return `<span class="chip ${ok ? "ok" : "no"}">${ok ? yes : no}</span>`; }
function td(v, k = "") { return `<td class="${k}">${v}</td>`; }
function coinTag(symbol) { return `<span class="coin-tag">${esc(symbol)}</span>`; }
function sideTag(side) { return `<span class="tag ${/^(LONG|BUY)$/i.test(side) ? "tag-long" : /^(SHORT|SELL)$/i.test(side) ? "tag-short" : "tag-reason"}">${esc(side)}</span>`; }
function statusTag(status) {
  const value = String(status || "");
  const tone = /^(TP|TAKE_PROFIT|FILLED|ACTIVE|OBSERVED_READY)$/i.test(value) ? "tag-ok" :
    /^(SL|STOP_LOSS|HALTED|REJECTED|OUTCOME_UNKNOWN)$/i.test(value) ? "tag-bad" :
    /^(PENDING|PAUSED|NEW|SUBMITTED)$/i.test(value) ? "tag-warn" : "tag-reason";
  return `<span class="tag ${tone}">${esc(value)}</span>`;
}

function shortTime(x) { return x ? String(x).slice(5, 16).replace("T", " ") : "–"; }

function renderRunnerEvidence(s) {
  const evaluations = Object.entries(s.runner_evaluations || {});
  $("botEvaluations").innerHTML = `<thead><tr><th>Symbol</th><th>Strategy</th><th>Candle close UTC</th><th>Evaluated UTC</th><th>Raw signal</th><th>Decision</th><th>Reason</th><th>Config</th><th>Session</th></tr></thead><tbody>` +
    (evaluations.length ? evaluations.map(([sym, e]) => `<tr>${td(esc(sym))}${td(esc(e.strategy))}${td(esc(e.bar_close))}${td(esc(e.evaluated_at))}${td(e.raw_signal === null ? "NOT EVALUATED" : ({1:"LONG", "-1":"SHORT"}[e.raw_signal] || "NONE"))}${td(esc(e.decision))}${td(esc(e.skip_reason || ""))}${td(esc(e.config_id.slice(0,12)))}${td(e.from_current_run ? "current" : "previous")}</tr>`).join("") : `<tr><td colspan="9">No recorded runner evaluations yet</td></tr>`) + `</tbody>`;
  $("botAccounting").textContent = s.wallet_provisional ? `ACCOUNTING PENDING: ${(s.pending_funding || []).length} settlement(s). Wallet P&L is provisional; new entries blocked. Protective management continues.` : "Settlement accounting reconciled";

}

function renderBot(s) {
  const jmode = s.journal_mode || s.mode || "paper";
  setBadge("botModeBadge", `${jmode.toUpperCase()} JOURNAL${s.settings.live_allowed ? "" : " · LIVE (DISABLED)"}`,
    jmode === "testnet" ? "badge-testnet" : jmode === "live" ? "badge-live" : "badge-paper");
  const rs = s.readiness_state || "–";
  setBadge("botStateBadge", rs === "STOPPED" ? `STOPPED (last: ${s.last_known_state || "–"})` : rs,
    rs === "OBSERVED_READY" ? "badge-ok" : rs === "HALTED" || rs === "DEGRADED" ? "badge-bad" : "badge-env");
  $("botPausedBadge").classList.toggle("hidden", !s.entries_paused);
  $("botHaltBadge").classList.toggle("hidden", !s.daily_halted);
  $("botHaltBadge").textContent = s.daily_halted ? `HALTED · ${s.halt_reason || ""}`.slice(0, 80) : "HALTED";
  const running = s.runner.running;
  const exchangeMode = jmode !== "paper";
  const exchangeUnavailable = exchangeMode && !s.exchange?.connected;
  $("botStart").disabled = running || (exchangeMode && (exchangeUnavailable || (jmode === "live" && !s.settings.live_allowed)));
  $("botStep").disabled = running || exchangeMode;
  $("botStop").disabled = !running;
  $("botPause").disabled = !!s.entries_paused;
  $("botResume").disabled = !s.entries_paused;
  $("botMode").querySelector('option[value="live"]').disabled = !s.settings.live_allowed;
  $("botMode").querySelector('option[value="live"]').textContent = s.settings.live_allowed ? "Live (real money)" : "Live (disabled)";
  $("botMode").querySelector('option[value="testnet"]').disabled = !s.settings.testnet_keys;
  $("botTelegram").title = s.settings.telegram_configured ? "send a test message" : "no Telegram credentials: dry run";

  const w = s.wallet || {};
  const pos = s.positions || [];
  const streak = `${s.loss_streak ?? 0} / ${s.max_consecutive_losses ?? 4}`;
  $("botKpis").innerHTML = [
    kpi("Total equity", inr(w.total_equity_inr, false), `${exchangeMode ? "Delta wallet" : "realized"} ${inr(w.realized_equity_inr, false)}`),
    kpi("Available margin", inr(w.available_margin_inr, false), `used ${inr(w.used_margin_inr, false)}`),
    kpi("Today's PnL", `<span class="${cls(w.today_pnl_inr)}">${inr(w.today_pnl_inr)}</span>`, `${pct(w.today_pnl_pct, true)} · limit −${w.daily_loss_limit_pct ?? 5}% (${inr(isNum(w.daily_loss_limit_inr) ? -w.daily_loss_limit_inr : null)})${exchangeMode ? " · wallet change since first UTC observation, including transfers" : ""}`),
    kpi("Open positions", exchangeUnavailable ? "unavailable" : String(pos.length), exchangeUnavailable ? s.exchange.error : pos.map((p) => `${p.symbol} ${p.side}`).join(", ") || "flat"),
    kpi("Loss streak", streak, s.daily_halted ? "breaker TRIPPED" : "breaker armed"),
  ].join("");
  $("botExtraKpis").innerHTML = [
    kpi("Runner", `<span class="badge ${running ? "badge-ok" : "badge-bot-off"}">${running ? "RUNNING" : "STOPPED"}</span>`, running ? `PID ${s.runner.pid} · ${(s.runner.mode || "").toUpperCase()} · ${rs}` : `last ${s.last_known_state || "–"}`, "primary"),
    kpi("Unrealized", `<span class="${cls(w.unrealized_pnl_inr)}">${inr(w.unrealized_pnl_inr)}</span>`, exchangeMode ? "Delta positions · mark price" : "open positions"),
    kpi("Closed trades", String(w.closed_trades ?? 0), `net ${inr(w.closed_net_inr)}`),
    kpi("Unknown intents", String(s.outcome_unknown_intents ?? 0), (s.outcome_unknown_intents ? "entries blocked — reconcile" : "none")),
  ].join("");

  renderPaperAccount(s);
  renderRunnerEvidence(s);
  renderBotLayoutStatus(s);

  const sig = s.signals || {};
  const dep = s.deployed_strategies || {};
  const sigEntries = Object.entries(sig);
  $("botSignals").innerHTML = `<thead><tr><th class="l">Symbol</th><th class="l">Deployed Strategy</th><th>TF</th><th>Lev / Risk</th><th class="l">SL / TP</th><th>Bar (UTC)</th><th>Close</th><th>ATR14</th><th>Cost gate</th><th>Raw L/S</th><th>Status</th><th>Signal</th></tr></thead><tbody>` +
    (sigEntries.length ? sigEntries.map(([sym, x]) => {
      const d = dep[sym] || {};
      const cName = x.custom_name || d.custom_name || x.strategy_name || x.variant || "–";
      const tf = x.timeframe || d.timeframe || "1h";
      const levRisk = `${x.leverage || d.leverage || 3}x · ${x.risk_pct || d.risk_pct || 1}%`;
      const slTp = `${x.sl_value || d.sl_value || 2}x / ${x.tp_value || d.tp_value || 3}x`;
      const enChip = (x.enabled !== false && d.enabled !== false) ? `<span class="chip ok">ACTIVE</span>` : `<span class="chip no">PAUSED</span>`;
      return x.error ? `<tr>${td(esc(sym), "l")}${td(esc(cName), "l")}${td(`<span class="sl-tf-badge">${esc(tf)}</span>`)}${td(esc(levRisk))}${td(esc(slTp), "l")}<td class="l" colspan="7">${esc(x.error)}</td></tr>` : `<tr>
      ${td(coinTag(sym), "l")}${td(`<strong>${esc(cName)}</strong>`, "l")}${td(`<span class="sl-tf-badge">${esc(tf)}</span>`)}${td(esc(levRisk))}${td(esc(slTp), "l")}
      ${td(shortTime(x.bar_open))}${td(nf2.format(x.close))}${td(nf2.format(x.atr14))}
      ${td(x.cost_gate_used ? chip(x.cost_gate_pass) : "off")}${td(`${x.cond_long ? 1 : 0}/${x.cond_short ? 1 : 0}`)}
      ${td(enChip)}${td(x.signal_side ? sideTag(x.signal_side) : "none")}</tr>`;
    }).join("") : `<tr><td class="l muted" colspan="12">No strategies deployed to Paper Bot yet — open <a href="#strategies" onclick="showView('strategies');return false;" style="color:#60a5fa;text-decoration:underline">Strategy Lab</a> to deploy saved strategies.</td></tr>`) + "</tbody>";

  $("botPosCount").textContent = pos.length ? `${pos.length} open` : "flat";
  $("botPositions").innerHTML = `<thead><tr><th class="l">Symbol</th><th class="l">Side</th><th>Lots</th><th>Entry</th><th>Mark</th><th>Unrealized ₹</th>
    <th>SL</th><th>TP</th><th>Trail</th><th class="l">SL / TP order</th><th>Opened</th></tr></thead><tbody>` +
    (pos.length ? pos.map((p) => `<tr>${td(coinTag(p.symbol), "l")}${td(sideTag(p.side), "l")}${td(p.contracts)}${td(fmtPx(p.entry_price, p.tick_size))}
      ${td(fmtPx(p.mark_price, p.tick_size))}${td(`<span class="${cls(p.unrealized_pnl_inr)}">${inr(p.unrealized_pnl_inr)}</span>`)}
      ${td(fmtPx(p.sl_price, p.tick_size))}${td(fmtPx(p.tp_price, p.tick_size))}${td(p.trail_amount ? fmtPx(p.trail_amount, p.tick_size) : "–")}
      ${td(`${esc(p.sl_order_id || (exchangeMode ? "–" : "paper"))} / ${esc(p.tp_order_id || (exchangeMode ? "–" : "paper"))}`, "l")}${td(shortTime(p.opened_at))}</tr>`).join("")
      : `<tr><td class="l muted" colspan="11">No open positions</td></tr>`) + "</tbody>";

  const ints = s.intents || [];
  const unknown = ints.filter((i) => i.alert).length;
  $("botIntentNote").textContent = unknown ? `${unknown} OUTCOME_UNKNOWN — new entries on that symbol are blocked until reconciled` : `${ints.length} most recent`;
  $("botIntents").innerHTML = `<thead><tr><th>Created</th><th class="l">Symbol</th><th class="l">Role</th><th class="l">Side</th><th>Size</th><th class="l">State</th>
    <th>Fill</th><th>SL</th><th>TP</th><th class="l">Client order id</th><th class="l">Exch. id</th></tr></thead><tbody>` +
    (ints.length ? ints.map((i) => `<tr class="${i.alert ? "alert-row" : ""}">${td(shortTime(i.created_at))}${td(coinTag(i.symbol), "l")}${td(esc(i.role), "l")}
      ${td(sideTag(i.side), "l")}${td(i.size)}${td(statusTag(i.state), "l")}${td(isNum(i.avg_fill_price) ? nf2.format(i.avg_fill_price) : "–")}
      ${td(isNum(i.sl_price) ? nf2.format(i.sl_price) : "–")}${td(isNum(i.tp_price) ? nf2.format(i.tp_price) : "–")}
      ${td(esc(i.client_order_id), "l")}${td(esc(i.exchange_order_id || "–"), "l")}</tr>`).join("")
      : `<tr><td class="l muted" colspan="11">No order intents yet</td></tr>`) + "</tbody>";

  const trs = s.trades || [];
  $("botTradeCount").textContent = `${w.closed_trades ?? 0} closed`;
  $("botTrades").innerHTML = `<thead><tr><th>Closed</th><th class="l">Symbol</th><th class="l">Side</th><th>Lots</th><th>Entry</th><th>Exit</th><th class="l">Reason</th>
    <th>Gross ₹</th><th>Fees+GST ₹</th><th>Funding ₹</th><th>Net ₹</th><th>Equity ₹</th></tr></thead><tbody>` +
    (trs.length ? trs.map((t) => `<tr>${td(shortTime(t.closed_at))}${td(coinTag(t.symbol), "l")}${td(sideTag(t.side), "l")}${td(t.contracts)}
      ${td(nf2.format(t.entry_price))}${td(nf2.format(t.exit_price))}${td(statusTag(t.exit_reason), "l")}${td(inr(t.gross_pnl_inr))}${td(inr(-t.fees_gst_inr))}
      ${td(inr(t.funding_inr))}${td(`<span class="${cls(t.net_pnl_inr)}">${inr(t.net_pnl_inr)}</span>`)}${td(inr(t.equity_after_inr, false))}</tr>`).join("")
      : `<tr><td class="l muted" colspan="12">No closed bot trades yet</td></tr>`) + "</tbody>";

  $("botRecon").textContent = s.last_reconciled_at ? `last reconciled ${shortTime(s.last_reconciled_at)} UTC · ws gen ${s.ws_generation ?? "–"}` : "never reconciled";
  const rows = [
    ...(s.transitions || []).map((t) => ({ at: t.at, level: "STATE", kind: `${t.from || "–"} → ${t.to}`, detail: t.reason || "" })),
    ...(s.events || []).map((e) => ({ at: e.at, level: e.level, kind: e.kind + (e.symbol ? ` ${e.symbol}` : ""), detail: e.detail || "" })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 60);
  $("botEvents").innerHTML = `<thead><tr><th>Time (UTC)</th><th class="l">Level</th><th class="l">Event</th><th class="l">Detail</th></tr></thead><tbody>` +
    (rows.length ? rows.map((r) => `<tr class="lvl-${esc(r.level)}">${td(shortTime(r.at))}${td(esc(r.level), "l")}${td(esc(r.kind), "l")}
      <td class="l" title="${esc(r.detail)}">${esc(String(r.detail).slice(0, 110))}</td></tr>`).join("")
      : `<tr><td class="l muted" colspan="4">No events yet</td></tr>`) + "</tbody>";
}

async function botAction(label, path, body = null, confirmText = null) {
  if (confirmText && !confirm(confirmText)) return;
  if (bot.busy) return;
  bot.busy = true;
  if (path.endsWith("/stop")) {
    paperAccountUi.stopping = true;
    ++paperAccountUi.processSeq;
    renderPaperAccount();
  }
  botMsg(`${label}…`);
  document.querySelectorAll(".bot-controls button").forEach((b) => { b.dataset.wasDisabled = b.disabled; b.disabled = true; });
  try {
    const payload = {
      mode: botSelectedMode(),
      ...(botSelectedMode() === "paper" && paperAccountUi.session ? { paper_session_id: paperAccountUi.session } : {}),
      ...(body || {}),
    };
    const r = await api(path, { method: "POST", body: JSON.stringify(payload) });
    botMsg(`${label}: ${botSummary(path, r)}`);
    toast(`${label} done`);
  } catch (e) {
    botMsg(`${label} failed: ${e.message}`, true);
    toast(`${label} failed: ${e.message}`, true);
  } finally {
    bot.busy = false;
    paperAccountUi.stopping = false;
    if (path.endsWith("/stop")) paperAccountUi.process = {state:"unknown",error:"Verifying process after stop request."};
    document.querySelectorAll(".bot-controls button").forEach((b) => { b.disabled = b.dataset.wasDisabled === "true"; });
    await loadBotStatus();
  }
}

function botSummary(path, r) {
  if (path.endsWith("/step")) {
    const ev = Object.entries(r.evaluations || {}).map(([k, v]) => `${k} ${v.signal_side || "no signal"}`).join(", ");
    return `${r.state} in ${r.seconds}s · ${ev}${r.entries.length ? ` · ${r.entries.length} entry` : ""}${r.summary.issues.length ? ` · issues: ${r.summary.issues.join("; ")}` : ""}`;
  }
  if (path.endsWith("/start")) return `PID ${r.pid} (${r.mode}) · log ${r.log_file}`;
  if (path.endsWith("/stop")) return r.stopped ? `stopped (exit ${r.exit_code ?? "?"}${r.forced_terminate ? ", forced" : ""}) · lock released` : r.reason || "not stopped";
  if (path.endsWith("/flatten")) return `${r.status} · closed ${(r.closed || []).map((c) => `${c.symbol} @ ${c.exit_price ?? "?"}`).join(", ") || "nothing open"}${(r.residual || []).length ? ` · RESIDUAL ${JSON.stringify(r.residual)}` : ""} · entries paused`;
  if (path.endsWith("/backup")) return `${r.backup} · integrity ${r.verify.integrity.join(",")} · ${r.verify.bytes} bytes`;
  if (path.endsWith("/test-telegram")) return r.status + (r.error ? ` (${r.error})` : "");
  return JSON.stringify(r);
}

function resetBotModeDraft() {
  ++paperAccountUi.loadSeq; ++paperAccountUi.accountSeq; ++paperAccountUi.processSeq;
  Object.assign(paperAccountUi, {statusError:"",accountError:"",account:null,catalog:null,dirty:false,draftKey:null,draftBinding:null,minRevision:null,minRevisionSession:null});
  try { paperAccountUi.request = JSON.parse(localStorage.getItem(accountRequestKey()) || "null"); } catch (_) { paperAccountUi.request = null; }
}

function bindBot() {
  document.querySelectorAll(".vbtn[data-view]").forEach((b) => { b.onclick = () => showView(b.dataset.view); });
  $("botStep").onclick = () => botAction("Run 1 cycle", "/api/bot/step");
  $("botStart").onclick = () => {
    const mode = $("botMode").value;
    botAction(`Start ${mode} loop`, "/api/bot/start", { mode },
      `Start the 24/7 ${mode.toUpperCase()} bot loop as a background process?\n\nIt keeps running after you close this page; stop it with "Stop Bot".`);
  };
  $("botPause").onclick = () => botAction("Pause new entries", "/api/bot/pause", null, "Pause NEW entries? Trailing stops and exits stay active.");
  $("botResume").onclick = () => botAction("Resume entries", "/api/bot/resume");
  $("botStop").onclick = () => botAction("Stop bot", "/api/bot/stop", null,
    "Stop the bot process?\n\nOpen paper positions stop being managed until it is restarted; exchange-resident SL/TP orders (testnet/live) stay in place.");
  initPaperAccount();
  $("botMode").onchange = () => {
    resetBotModeDraft();
    renderPaperAccount(); loadBotStatus();
  };
  $("botBackup").onclick = () => botAction("Backup state DB", "/api/bot/backup");
  $("botTelegram").onclick = () => botAction("Test Telegram alert", "/api/bot/test-telegram");
}

function bindEmergencyControls() {
  const dialog = $("emergencyDialog");
  const input = $("emergencyConfirmInput");
  const field = $("emergencyConfirmField");
  const next = $("emergencyNext");
  const submit = $("emergencySubmit");
  const cancel = $("emergencyCancel");
  const result = $("emergencyResult");
  let keyword, target, step, submitting;

  function open(stopAll) {
    if (bot.busy || dialog.open) return;
    keyword = stopAll ? "STOP" : "FLATTEN";
    target = stopAll ? terminal.status : null;
    const mode = stopAll ? terminalMode(target) : botSelectedMode();
    step = 1;
    submitting = false;
    $("emergencyStep").textContent = "Step 1 of 2";
    $("emergencyTitle").textContent = stopAll ? "Stop all bots" : "Emergency flatten";
    const warning = stopAll
      ? "This will flatten open bot positions at market, pause new entries, and then stop the active bot runner."
      : "This will flatten open positions at market and pause new bot entries.";
    $("emergencyWarning").textContent = warning + (mode ? ` Account: ${mode.toUpperCase()}.` : "") +
      (mode && mode !== "paper" ? " Exchange-wide flattening can also close manual positions in this account." : "");
    $("emergencyKeyword").textContent = keyword;
    input.value = "";
    field.hidden = input.disabled = submit.hidden = submit.disabled = true;
    submit.textContent = stopAll ? "Flatten & stop" : "Flatten positions";
    next.hidden = false;
    cancel.disabled = false;
    cancel.textContent = "Cancel";
    result.textContent = "";
    result.classList.remove("error");
    dialog.showModal();
    cancel.focus();
  }

  $("stopAllBtn").onclick = () => open(true);
  $("botFlatten").onclick = () => open(false);
  cancel.onclick = () => dialog.close();
  dialog.addEventListener("cancel", event => { if (submitting) event.preventDefault(); });
  next.onclick = () => {
    step = 2;
    $("emergencyStep").textContent = "Step 2 of 2";
    next.hidden = true;
    field.hidden = input.disabled = submit.hidden = false;
    input.focus();
  };
  input.oninput = () => { submit.disabled = submitting || input.value !== keyword; };

  $("emergencyForm").onsubmit = async event => {
    event.preventDefault();
    if (!dialog.open || step !== 2 || submitting || bot.busy || input.value !== keyword) return;
    if (keyword === "FLATTEN") {
      dialog.close();
      await botAction("Emergency flatten", "/api/bot/flatten");
      return;
    }

    submitting = bot.busy = true;
    input.disabled = submit.disabled = cancel.disabled = true;
    result.textContent = "Verifying the active bot account…";
    let flattened = false;
    try {
      const mode = terminalMode(target);
      const request = ++terminal.requested;
      const current = await api("/api/bot/status", { signal: AbortSignal.timeout(15000) });
      renderTerminalStatus(current, request);
      if (!mode || target.process?.state === "unknown" || terminalMode(current) !== mode || current.process?.state === "unknown" ||
          current.runner.running !== target.runner.running || current.runner.pid !== target.runner.pid ||
          current.runner.started !== target.runner.started) {
        throw new Error("The runner or account changed or could not be verified. Reopen STOP ALL to review the current account.");
      }
      const options = { method: "POST", body: JSON.stringify({ mode }) };
      result.textContent = "Flattening positions and pausing entries…";
      const report = await api("/api/bot/flatten", options);
      if (report.status !== "FLAT") {
        const remaining = `${report.residual?.length || 0} residual position entries, ${report.open_entry_orders?.length || 0} open entry orders`;
        throw new Error(`Flatten could not verify a flat account (${remaining}). Runner stop was skipped.`);
      }
      flattened = true;
      result.textContent = "Account flat. Stopping the runner…";
      const stopped = await api("/api/bot/stop", options);
      if (!stopped.stopped) throw new Error(stopped.reason || "Runner exit could not be verified.");
      result.textContent = `${mode.toUpperCase()} account flat and runner stopped.`;
      botMsg(result.textContent);
    } catch (e) {
      result.textContent = `${flattened ? "Account flat. Runner stop not verified." : "STOP ALL did not complete."} ${e.message}`;
      result.classList.add("error");
      botMsg(result.textContent, true);
    } finally {
      step = 3;
      submitting = bot.busy = false;
      field.hidden = submit.hidden = true;
      cancel.disabled = false;
      cancel.textContent = "Close";
      cancel.focus();
      if (terminal.view === "bot") refreshBotView();
      else loadTerminalStatus();
    }
  };
}

function bindTerminalShell() {
  const toggle = $("sidebarToggle");
  toggle.onclick = () => {
    const collapsed = document.body.classList.toggle("sidebar-collapsed");
    const label = collapsed ? "Expand sidebar" : "Collapse sidebar";
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    requestAnimationFrame(resizeTerminalCharts);
  };
  $("syncBtn").onclick = async () => {
    try { await startSync({}); } catch (e) { toast(e.message, true); }
  };
  $("addCoinBtn").onclick = () => { $("addCoinMsg").textContent = ""; $("addCoinDialog").showModal(); $("newSymbol").focus(); };
  $("addCoinForm").addEventListener("submit", async (ev) => {
    if (ev.submitter && ev.submitter.value === "cancel") return;
    ev.preventDefault();
    const sym = $("newSymbol").value.trim().toUpperCase();
    $("addCoinMsg").textContent = `Validating ${sym}…`;
    $("addCoinSubmit").disabled = true;
    try {
      await startSync({ add_symbol: sym, days: Number($("newDays").value) || 90 });
      $("addCoinDialog").close();
      toast(`${sym} validated — downloading history in the background`);
    } catch (e) {
      $("addCoinMsg").textContent = e.message;
    } finally {
      $("addCoinSubmit").disabled = false;
    }
  });
  $("terminalLossGuard").onclick = () => {
    const selection = $("botMode");
    const mode = terminalMode(terminal.status) || selection.value;
    if (mode !== selection.value) {
      selection.value = mode;
      resetBotModeDraft();
    }
    if (mode === "paper" && paperAccountUi.session) {
      $("paperSessionSelect").value = paperAccountUi.session = "";
      paperAccountUi.offset = 0;
    }
    showView("bot");
    requestAnimationFrame(() => {
      const account = $("paperAccountCard");
      account.focus({ preventScroll: true });
      account.scrollIntoView({ block: "start" });
    });
  };
  bindEmergencyControls();
}

/* ------------------------------------------------------------------ Step 8: manual trade terminal */
const mt = { symbol: "BTCUSD", res: "5m", timer: null, chart: null, series: null, lines: [], lastBarTime: null, chartKey: null,
  catalog: null, product: null, state: null, previewTimer: null, preview: null, busy: false, protectSym: null, requestId: null };

function mtBinding(src, confirmText) {
  const b = { expected_mode: src.mode, mode_generation: src.mode_generation };
  if (src.mode === "live") b.confirm = confirmText;
  return b;
}
function mtNewRequestId() { return `ui-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`; }
function mtLiveConfirm(question) {
  return prompt(`⚠ REAL MONEY — ${question}\n\nType LIVE to send it:`) === "LIVE" ? "LIVE" : null;
}
const LEV_CHIPS = [1, 2, 3, 5, 10, 20, 25, 50, 75, 100, 125, 150, 200];

function fmtPx(x, tickSize) {
  if (!isNum(x)) return "–";
  const t = tickSize || (mt.product ? mt.product.tick_size : 0.01);
  const d = Math.min(8, Math.max(2, decimals(t)));
  return x.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
}

function mtMsg(text, isError = false) {
  $("mtMsg").textContent = text;
  $("mtMsg").classList.toggle("error", isError);
  $("mtMsg").style.color = isError ? "var(--down)" : "";
}

async function mtLoadCatalog() {
  if (mt.catalog) return;
  try {
    const c = await api("/api/products/catalog");
    mt.catalog = Object.fromEntries(c.products.map((p) => [p.symbol, p]));
    $("mtCatalog").innerHTML = c.products.map((p) => `<option value="${esc(p.symbol)}">${esc(p.description || "")} · max ${p.max_leverage}x</option>`).join("");
  } catch (e) { mtMsg(`catalog failed: ${e.message}`, true); }
}

function mtInitChart() {
  if (mt.chart || !window.LightweightCharts) return;
  const el = $("mtChart");
  mt.chart = LightweightCharts.createChart(el, { ...baseChartOptions(),
    width: el.clientWidth, height: el.clientHeight });
  mt.series = mt.chart.addCandlestickSeries({ upColor: COLORS.up, downColor: COLORS.down, borderVisible: false,
    wickUpColor: COLORS.up, wickDownColor: COLORS.down });
  observeChartSize(mt.chart, el);
}

function mtSetLevBounds(maxLev) {
  const m = Math.max(1, Math.floor(maxLev || 100));
  $("mtLevRange").max = m;
  $("mtLev").max = m;
  $("mtLevMax").textContent = `(max ${maxLev}x)`;
  if (Number($("mtLev").value) > m) { $("mtLev").value = m; $("mtLevRange").value = m; }
  $("mtLevChips").innerHTML = LEV_CHIPS.filter((x) => x <= m).map((x) => `<button type="button" data-lev="${x}">${x}x</button>`).join("");
  $("mtLevChips").querySelectorAll("button").forEach((b) => { b.onclick = () => { mtSetLev(Number(b.dataset.lev)); }; });
  mtHighlightChip();
}

function mtSetLev(v) {
  const m = Number($("mtLev").max) || 100;
  v = Math.min(m, Math.max(1, Math.round(Number(v) || 1)));
  $("mtLev").value = v;
  $("mtLevRange").value = v;
  mtHighlightChip();
  mtSchedulePreview();
}
function mtHighlightChip() {
  const v = Number($("mtLev").value);
  $("mtLevChips").querySelectorAll("button").forEach((b) => b.classList.toggle("active", Number(b.dataset.lev) === v));
}

function mtReadOrder(side) {
  const type = document.querySelector('input[name="mtType"]:checked').value;
  const size = document.querySelector('input[name="mtSize"]:checked').value;
  const v = Number($("mtSizeVal").value);
  const body = { symbol: mt.symbol, side, order_type: type, leverage: Number($("mtLev").value) };
  if (type === "limit") body.limit_price = Number($("mtLimit").value) || null;
  if (size === "margin") body.margin_inr = v; else if (size === "contracts") body.contracts = Math.floor(v); else body.risk_pct = v;
  const sl = Number($("mtSl").value), tp = Number($("mtTp").value), tr = Number($("mtTrail").value);
  if (sl > 0) body[$("mtSlMode").value === "pct" ? "sl_pct" : "sl_price"] = sl;
  if (tp > 0) body[$("mtTpMode").value === "pct" ? "tp_pct" : "tp_price"] = tp;
  if (tr > 0) body.trail_amount = tr;
  return body;
}

function mtSchedulePreview() {
  clearTimeout(mt.previewTimer);
  mt.previewTimer = setTimeout(mtRunPreview, 350);
}

function kv(k, v, c = "") { return `<div class="kv"><span>${k}</span><span class="${c}">${v}</span></div>`; }

async function mtRunPreview() {
  const box = $("mtPreview");
  try {
    const [l, s] = await Promise.all([api("/api/manual/preview", { method: "POST", body: JSON.stringify(mtReadOrder("LONG")) }),
      api("/api/manual/preview", { method: "POST", body: JSON.stringify(mtReadOrder("SHORT")) })]);
    mt.preview = { LONG: l, SHORT: s };
    const p = l;
    box.innerHTML = kv("Contracts", `${p.contracts} × ${p.contract_value}`) +
      kv("Order value", `${inr(p.notional_inr, false)} · $${nf2.format(p.notional_usd)}`) +
      kv("Required margin", `${inr(p.required_margin_inr, false)} @ ${p.leverage}x`) +
      kv(`Est. fee + GST (${p.fee_type})`, inr(p.est_entry_fee_inr, false)) +
      kv("Est. entry LONG / SHORT", `${fmtPx(l.est_entry_price)} / ${fmtPx(s.est_entry_price)}`) +
      kv("Est. liq. LONG / SHORT", `<span class="neg">${fmtPx(l.est_liquidation_price)}</span> / <span class="neg">${fmtPx(s.est_liquidation_price)}</span>`) +
      (isNum(l.sl_loss_inr) || isNum(s.sl_loss_inr) ? kv("SL loss LONG / SHORT", `${inr(-(l.sl_loss_inr ?? NaN))} / ${inr(-(s.sl_loss_inr ?? NaN))}`) : "") +
      (isNum(l.tp_gain_inr) || isNum(s.tp_gain_inr) ? kv("TP gain LONG / SHORT", `${inr(l.tp_gain_inr ?? NaN)} / ${inr(s.tp_gain_inr ?? NaN)}`) : "") +
      kv("Available margin", inr(p.available_margin_inr, false)) +
      (p.real_money ? `<div class="real-note">⚠ LIVE — orders use REAL MONEY on Delta Exchange India</div>` : "") +
      [...new Set([...(l.problems || []).map((x) => `LONG: ${x}`), ...(s.problems || []).map((x) => `SHORT: ${x}`)])]
        .map((x) => `<div class="warn">⚠ ${esc(x)}</div>`).join("");
    mtUpdateButtons();
  } catch (e) {
    mt.preview = null;
    box.innerHTML = `<div class="err">${esc(e.message)}</div>`;
    mtUpdateButtons();
  }
}

function mtUpdateButtons() {
  const enabled = mt.state && mt.state.manual_enabled;
  $("mtBuy").disabled = !enabled || !mt.preview || !mt.preview.LONG.can_submit || mt.busy;
  $("mtSell").disabled = !enabled || !mt.preview || !mt.preview.SHORT.can_submit || mt.busy;
}

async function mtPlace(side) {
  const pv = mt.preview && mt.preview[side];
  if (!pv) return;
  if (pv.mode !== mt.state.mode || pv.mode_generation !== mt.state.mode_generation) {
    mtMsg("The trading mode changed after this ticket was priced — review the new preview first", true);
    mt.preview = null; mtUpdateButtons(); mtSchedulePreview();
    return;
  }
  const txt = `${side === "LONG" ? "BUY / LONG" : "SELL / SHORT"} ${pv.contracts} ${pv.symbol} @ ${pv.order_type.toUpperCase()}${pv.resting_limit ? " (resting limit)" : ""}\n` +
    `Leverage ${pv.leverage}x · margin ${inr(pv.required_margin_inr, false)} · value ${inr(pv.notional_inr, false)}\n` +
    `Est. entry ${fmtPx(pv.est_entry_price)} · est. liquidation ${fmtPx(pv.est_liquidation_price)}\n` +
    `SL ${pv.sl_price ?? "none"} · TP ${pv.tp_price ?? "none"}${pv.trail_amount ? ` · trail ${pv.trail_amount}` : ""}\n\nPlace this ${(pv.mode || "paper").toUpperCase()} order?`;
  let typed = null;
  if (pv.real_money) {
    typed = prompt(`⚠ REAL MONEY ORDER on Delta Exchange India\n\n${txt}\n\nType LIVE to send it:`);
    if (typed !== "LIVE") { mtMsg("Live order cancelled"); return; }
  } else if (!confirm(txt)) return;
  mt.busy = true; mtUpdateButtons();
  mt.requestId = mt.requestId || mtNewRequestId();
  try {
    const body = { ...mtReadOrder(side), ...mtBinding(pv, typed), client_request_id: mt.requestId };
    const r = await api("/api/manual/order", { method: "POST", body: JSON.stringify(body) });
    mt.requestId = null;
    const f = r.fill || {};
    const ex = r.exchange || {};
    const px = f.price || ex.price;
    mtMsg(`${side} ${pv.symbol} [${(r.mode || mt.state.mode || "paper").toUpperCase()}]: ${r.result}${px ? ` @ ${fmtPx(px)}` : ""}${r.result === "resting" ? ` (limit ${req_limit(pv)})` : ""}${ex.exchange_order_id ? ` · order ${ex.exchange_order_id}` : ""}`);
    toast(`Manual ${side} ${pv.symbol}: ${r.result}`);
  } catch (e) {
    if (e.status) mt.requestId = null;
    mtMsg(`Order failed: ${e.message}`, true);
    toast(`Order failed: ${e.message}`, true);
  } finally {
    mt.busy = false;
    mtLoadState(true);
  }
}

function mtRenderCandles(bars, force) {
  if (!mt.series || !bars) return;
  const key = `${mt.symbol}:${mt.res}`;
  if (force || mt.chartKey !== key || !mt.lastBarTime) {
    mt.series.setData(bars);
    mt.chart.timeScale().fitContent();
    mt.chartKey = key;
  } else {
    bars.filter((b) => b.time >= mt.lastBarTime).forEach((b) => mt.series.update(b));
  }
  if (bars.length) mt.lastBarTime = bars[bars.length - 1].time;
  mt.series.applyOptions({ priceFormat: { type: "price", precision: Math.min(8, decimals(mt.product ? mt.product.tick_size : 0.01)),
    minMove: mt.product ? mt.product.tick_size : 0.01 } });
}

function mtRenderLines(positions) {
  mt.lines.forEach((l) => mt.series.removePriceLine(l));
  mt.lines = [];
  const p = positions.find((x) => x.symbol === mt.symbol);
  if (!p || !mt.series) return;
  const add = (price, color, title, style = 0) => { if (isNum(price)) mt.lines.push(mt.series.createPriceLine({ price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title })); };
  add(p.entry_price, COLORS.accent, `${p.side} ${p.contracts} @ ${p.leverage}x`);
  add(p.sl_price, COLORS.down, "SL", 2);
  add(p.tp_price, COLORS.up, "TP", 2);
  add(p.liq_price_est, COLORS.warn, "LIQ (est)", 1);
}

function mtRender(s, forceChart) {
  mt.state = s;
  if ($("mtProtectDialog").open) mtProtectPreview();
  mt.product = s.product;
  const w = s.wallet;
  const mode = (s.mode || s.journal.mode || "paper").toUpperCase();
  mtRenderModeBar(s);
  setBadge("mtModeBadge", mode === "PAPER" ? `PAPER WALLET ${inr(w.initial_capital_inr, false)}` : mode === "LIVE" ? "LIVE WALLET (Delta India)" : "TESTNET WALLET",
    mode === "LIVE" ? "badge-live-real" : mode === "TESTNET" ? "badge-testnet" : "badge-paper-blue");
  $("mtBalance").textContent = inr(w.realized_equity_inr, false);
  $("mtAvail").textContent = inr(w.available_margin_inr, false);
  $("mtUsed").textContent = inr(w.used_margin_inr, false);
  $("mtUpnl").innerHTML = `<span class="${cls(w.unrealized_pnl_inr)}">${inr(w.unrealized_pnl_inr)}</span>`;
  $("mtEquity").textContent = inr(w.total_equity_inr, false);
  const wt = s.watcher || {};
  $("mtWatch").textContent = `paper watcher: ${wt.status || "–"}${wt.last_error ? ` · ${wt.last_error}` : ""}`;
  $("mtBotBanner").classList.toggle("hidden", !s.bot.running);

  const syms = [...new Set([...(s.coins || []), ...s.positions.map((p) => p.symbol), mt.symbol])];
  const sel = $("mtSymbol");
  if (sel.options.length !== syms.length || [...sel.options].some((o, i) => o.value !== syms[i])) {
    sel.innerHTML = syms.map((x) => `<option value="${esc(x)}">${esc(x)}</option>`).join("");
  }
  sel.value = mt.symbol;
  const pr = s.product;
  $("mtProduct").textContent = `${pr.symbol} · id ${pr.product_id} · 1 contract = ${pr.contract_value} ${pr.underlying || ""} · tick ${pr.tick_size} · max ${pr.max_leverage}x · maint. ${pr.maintenance_margin_pct}%`;
  if (Number($("mtLevRange").max) !== Math.floor(pr.max_leverage || 100)) mtSetLevBounds(pr.max_leverage);

  const t = s.ticker;
  $("mtTicker").innerHTML = `<span class="sym">${esc(s.symbol)}</span><span class="px ${cls(t.change_24h_pct)}">${fmtPx(t.last_price)}</span>
    <span><span class="lbl">24h</span><span class="${cls(t.change_24h_pct)}">${pct(t.change_24h_pct, true)}</span></span>
    <span><span class="lbl">mark</span>${fmtPx(t.mark_price)}</span><span><span class="lbl">spot</span>${fmtPx(t.spot_price)}</span>
    <span><span class="lbl">bid</span><span class="pos">${fmtPx(t.best_bid)}</span></span><span><span class="lbl">ask</span><span class="neg">${fmtPx(t.best_ask)}</span></span>
    <span><span class="lbl">funding/8h</span>${pct(t.funding_rate_pct, true, 4)}</span>
    <span><span class="lbl">24h H/L</span>${fmtPx(t.high_24h)} / ${fmtPx(t.low_24h)}</span>`;
  mtRenderCandles(s.candles.bars, forceChart);
  mtRenderLines(s.positions);

  const pos = s.positions;
  $("mtPosNote").textContent = pos.length ? `${pos.length} open · auto-refresh 2.5s` : "flat";
  $("mtPositions").innerHTML = `<thead><tr><th class="l">Symbol</th><th class="l">Side</th><th>Lev</th><th>Contracts</th><th>Entry</th><th>Mark</th>
    <th>Est. liq</th><th>Margin ₹</th><th>uPnL ₹</th><th>ROE</th><th>SL</th><th>TP</th><th>Trail</th><th class="l">Source</th><th class="l">Actions</th></tr></thead><tbody>` +
    (pos.length ? pos.map((p) => `<tr>${td(esc(p.symbol), "l")}${td(`<span class="${p.side === "LONG" ? "pos" : "neg"}">${p.side}</span>`, "l")}
      ${td(p.leverage ? `${p.leverage}x` : "–")}${td(p.contracts)}${td(fmtPx(p.entry_price, p.tick_size))}${td(fmtPx(p.mark_price, p.tick_size))}${td(`<span class="neg">${fmtPx(p.liq_price_est, p.tick_size)}</span>${p.liq_source === "delta" ? ' <span class="muted">Δ</span>' : ""}`)}
      ${td(inr(p.margin_inr, false))}${td(`<span class="${cls(p.unrealized_pnl_inr)}">${inr(p.unrealized_pnl_inr)}</span>`)}
      ${td(`<span class="${cls(p.roe_pct)}">${pct(p.roe_pct, true)}</span>`)}${td(isNum(p.sl_price) ? fmtPx(p.sl_price, p.tick_size) : "–")}
      ${td(isNum(p.tp_price) ? fmtPx(p.tp_price, p.tick_size) : "–")}${td(p.trail_amount ? p.trail_amount : "–")}${td(esc(p.source || "bot"), "l")}
      <td class="l"><button class="btn btn-xs" data-edit="${esc(p.symbol)}">SL/TP</button>
      <button class="btn btn-xs" data-half="${esc(p.symbol)}" data-need-multi="${p.contracts < 2 ? "1" : "0"}" title="${p.contracts < 2 ? "Need >= 2 contracts for 50% close" : `Close 50% (${Math.floor(p.contracts / 2)}) of ${p.contracts} contracts at market`}">50%</button>
      <button class="btn btn-xs" data-part="${esc(p.symbol)}" data-need-multi="${p.contracts < 2 ? "1" : "0"}" title="${p.contracts < 2 ? "Need >= 2 contracts for 50% close" : "Close a custom number of contracts"}">Close part…</button>
      <button class="btn btn-xs btn-danger" data-close="${esc(p.symbol)}">Close</button></td></tr>`).join("")
      : `<tr><td class="l muted" colspan="15">No open positions</td></tr>`) + "</tbody>";
  $("mtPositions").querySelectorAll("[data-edit]").forEach((b) => { b.onclick = () => mtOpenProtect(b.dataset.edit); });
  $("mtPositions").querySelectorAll("[data-half]").forEach((b) => { b.onclick = () => {
    const p = pos.find((x) => x.symbol === b.dataset.half);
    if (!p) return;
    if (p.contracts < 2) {
      mtMsg("Need >= 2 contracts for 50% close (use Close for 1 contract)", true);
      toast("Need >= 2 contracts for 50% close", true);
      return;
    }
    mtClose(p.symbol, Math.floor(p.contracts / 2));
  }; });
  $("mtPositions").querySelectorAll("[data-close]").forEach((b) => { b.onclick = () => mtClose(b.dataset.close, null); });
  $("mtPositions").querySelectorAll("[data-part]").forEach((b) => { b.onclick = () => {
    const p = pos.find((x) => x.symbol === b.dataset.part);
    if (!p) return;
    if (p.contracts < 2) {
      mtMsg("Need >= 2 contracts for 50% close (use Close for 1 contract)", true);
      toast("Need >= 2 contracts for 50% close", true);
      return;
    }
    const raw = prompt(`Close how many of ${p.contracts} ${p.symbol} contracts?`, String(Math.max(1, Math.floor(p.contracts / 2))));
    if (raw === null) return;
    const n = Math.floor(Number(raw));
    if (!Number.isFinite(n) || n < 1 || n > p.contracts) {
      mtMsg(`Enter a whole number of contracts between 1 and ${p.contracts}`, true);
      toast(`Enter 1 to ${p.contracts} contracts`, true);
      return;
    }
    mtClose(p.symbol, n);
  }; });
  const disabled = !s.manual_enabled;
  $("mtPositions").querySelectorAll("button").forEach((b) => { b.disabled = disabled || b.dataset.needMulti === "1"; });

  const pend = s.pending_orders || [];
  $("mtPending").innerHTML = `<thead><tr><th class="l">Symbol</th><th class="l">Side</th><th>Size</th><th>Limit</th><th>Lev</th><th>SL</th><th>TP</th><th class="l"></th></tr></thead><tbody>` +
    (pend.length ? pend.map((o) => `<tr>${td(esc(o.symbol), "l")}${td(esc(o.side), "l")}${td(o.size)}${td(fmtPx(o.limit_price))}${td(`${o.leverage}x`)}
      ${td(isNum(o.sl_price) ? fmtPx(o.sl_price) : "–")}${td(isNum(o.tp_price) ? fmtPx(o.tp_price) : "–")}
      <td class="l"><button class="btn btn-xs" data-cancel="${esc(o.intent_id || o.exchange_order_id)}" ${disabled ? "disabled" : ""}>Cancel</button>${o.external ? ' <span class="muted">exchange</span>' : ""}</td></tr>`).join("")
      : `<tr><td class="l muted" colspan="8">No resting limit orders</td></tr>`) + "</tbody>";
  $("mtPending").querySelectorAll("[data-cancel]").forEach((b) => { b.onclick = async () => {
    let typed = null;
    if (mt.state.real_money && !(typed = mtLiveConfirm(`cancel LIVE order ${b.dataset.cancel} on Delta Exchange India?`))) return;
    const q = new URLSearchParams(Object.entries(mtBinding(mt.state, typed)).filter(([, v]) => v !== null && v !== undefined));
    try { await api(`/api/manual/order/${b.dataset.cancel}?${q}`, { method: "DELETE" }); toast("Order cancelled"); } catch (e) { toast(e.message, true); }
    mtLoadState(true);
  }; });

  const trs = s.trades || [];
  $("mtTradeNote").textContent = `${trs.length} shown`;
  $("mtTrades").innerHTML = `<thead><tr><th>Closed</th><th class="l">Symbol</th><th class="l">Side</th><th class="l">Source</th><th>Lev</th><th>Lots</th><th>Entry</th><th>Exit</th>
    <th class="l">Reason</th><th>Gross ₹</th><th>Fees+GST ₹</th><th>Funding ₹</th><th>Net ₹</th><th>Equity ₹</th></tr></thead><tbody>` +
    (trs.length ? trs.map((t) => `<tr>${td(shortTime(t.closed_at))}${td(esc(t.symbol), "l")}${td(esc(t.side), "l")}${td(esc(t.source || "bot"), "l")}
      ${td(t.leverage ? `${t.leverage}x` : "–")}${td(t.contracts)}${td(fmtPx(t.entry_price))}${td(fmtPx(t.exit_price))}${td(esc(t.exit_reason), "l")}
      ${td(inr(t.gross_pnl_inr))}${td(inr(-t.fees_gst_inr))}${td(inr(t.funding_inr))}${td(`<span class="${cls(t.net_pnl_inr)}">${inr(t.net_pnl_inr)}</span>`)}
      ${td(inr(t.equity_after_inr, false))}</tr>`).join("")
      : `<tr><td class="l muted" colspan="14">No closed trades yet</td></tr>`) + "</tbody>";
  mtUpdateButtons();
}

async function mtLoadState(forceChart = false) {
  try {
    const s = await api(`/api/manual/state?symbol=${encodeURIComponent(mt.symbol)}&resolution=${mt.res}`);
    mtRender(s, forceChart);
  } catch (e) {
    mtMsg(`state failed: ${e.message}`, true);
  }
}

async function mtSelect(sym, add = false) {
  sym = String(sym || "").trim().toUpperCase();
  if (!sym) return;
  if (mt.catalog && !mt.catalog[sym]) { mtMsg(`${sym} is not a live Delta India perpetual`, true); return; }
  try {
    if (add) {
      const r = await api("/api/manual/symbols", { method: "POST", body: JSON.stringify({ symbol: sym }) });
      toast(`${sym} added · auto-bot profile ${r.auto_bot_profile} · history ${r.backfill}`);
    }
    mt.symbol = sym;
    mt.lastBarTime = null;
    $("mtSearch").value = "";
    mtMsg(`${sym} loaded`);
    await mtLoadState(true);
    mtSchedulePreview();
  } catch (e) { mtMsg(e.message, true); }
}

function mtOpenProtect(sym) {
  const p = mt.state && mt.state.positions && mt.state.positions.find((x) => x.symbol === sym);
  if (!p) return;
  mt.protectSym = sym;
  mt.protectBinding = mtBinding(mt.state);
  mt.protectBusy = false;
  const exch = mt.state.mode !== "paper";
  $("mtProtectTitle").textContent = `Edit protection — ${sym}`;
  $("mtPReference").value = "entry";
  // Existing triggers stay exact prices; empty legs use the order form's units (default %).
  $("mtPSlMode").value = isNum(p.sl_price) ? "price" : ($("mtSlMode").value || "pct");
  $("mtPTpMode").value = isNum(p.tp_price) ? "price" : ($("mtTpMode").value || "pct");
  $("mtPSl").value = isNum(p.sl_price) ? p.sl_price : "";
  $("mtPTp").value = isNum(p.tp_price) ? p.tp_price : "";
  $("mtPTrail").value = exch ? "" : (p.trail_amount || 0);
  $("mtPTrail").disabled = exch;
  $("mtPClearSl").checked = false;
  $("mtPClearTp").checked = false;
  $("mtProtectMsg").textContent = "";
  mtProtectPreview();
  $("mtProtectDialog").showModal();
}

function mtProtectValues() {
  if (!mt.state || !mt.protectBinding || mt.state.mode !== mt.protectBinding.expected_mode ||
      mt.state.mode_generation !== mt.protectBinding.mode_generation) throw new Error("Trading mode changed; reopen SL/TP.");
  const p = (mt.state.positions || []).find((x) => x.symbol === mt.protectSym);
  if (!p || p.stale) throw new Error("Position is no longer open; refresh and reopen SL/TP.");
  const product = (mt.catalog || {})[p.symbol] || (mt.product?.symbol === p.symbol ? mt.product : {});
  const tick = Number(p.tick_size || product.tick_size);
  if (!(tick > 0)) throw new Error("Tick size unavailable; refresh the position.");
  const d = p.side === "LONG" ? 1 : -1, ref = $("mtPReference").value === "mark" ? p.mark_price : p.entry_price;
  const priceText = v => Number(v).toFixed(Math.min(12, decimals(tick)));
  const body = { reference: $("mtPReference").value }, previews = {}, errors = [];
  for (const [leg, id, clearId, sign] of [["sl", "mtPSl", "mtPClearSl", -1], ["tp", "mtPTp", "mtPClearTp", 1]]) {
    const clear = $(clearId).checked, raw = $(id).value.trim(), mode = $(id + "Mode").value;
    $(id).disabled = clear;
    $(id).placeholder = mode === "pct" ? "e.g. 6 (%)" : "Trigger price ($)";
    if (clear) { body[`clear_${leg}`] = true; previews[leg] = "Remove this trigger"; continue; }
    if (raw === "") { previews[leg] = "Unchanged"; continue; }
    const value = Number(raw);
    const boundedPercent = leg === "sl" || p.side === "SHORT";
    if (!Number.isFinite(value) || value <= 0 || (mode === "pct" && boundedPercent && value >= 100)) {
      errors.push(`${leg.toUpperCase()}: enter ${mode === "pct" ? (boundedPercent ? "a percentage between 0 and 100" : "a positive percentage") : "a positive price"}.`);
      previews[leg] = "Invalid value"; continue;
    }
    const rawPrice = mode === "pct" ? ref * (1 + sign * d * value / 100) : value;
    // Positive prices use the same nearest-tick, half-up rounding as the server.
    const units = rawPrice / tick;
    const price = Number((Math.floor(units + 0.5 + Number.EPSILON * units * 2) * tick).toFixed(Math.min(12, decimals(tick))));
    const pnl = d * p.contracts * p.contract_value * (price - p.entry_price) * (mt.state.usd_inr_rate || 85);
    previews[leg] = `Trigger $${priceText(price)} · est. PnL ${inr(pnl)}`;
    if (!(p.mark_price > 0) || price <= 0 || sign * d * (price - p.mark_price) <= 0) {
      errors.push(`${leg.toUpperCase()} would trigger immediately against Mark Price. Adjust it or choose Current Mark Price as the percentage reference.`);
    }
    body[`${leg}_${mode === "pct" ? "pct" : "price"}`] = value;
  }
  return { p, body, previews, errors, priceText };
}

function mtProtectPreview() {
  try {
    const { p, previews, errors } = mtProtectValues();
    const positionPrice = v => Number(v).toLocaleString("en-IN", { maximumFractionDigits: 12 });
    $("mtProtectPosition").textContent = `${p.symbol} · ${p.side} · ${p.contracts} contracts · Entry $${positionPrice(p.entry_price)} · Mark $${positionPrice(p.mark_price)}`;
    $("mtPSlPreview").textContent = previews.sl;
    $("mtPTpPreview").textContent = previews.tp;
    $("mtProtectMsg").textContent = errors.join(" ");
    $("mtProtectSave").disabled = mt.protectBusy || errors.length > 0;
  } catch (e) {
    $("mtProtectMsg").textContent = e.message;
    $("mtProtectSave").disabled = true;
  }
}

async function mtSaveProtect(ev) {
  if (ev.submitter && ev.submitter.value === "cancel") return;
  ev.preventDefault();
  if (!mt.state || !mt.protectSym || mt.protectBusy) return;
  let body;
  try {
    const values = mtProtectValues();
    if (values.errors.length) throw new Error(values.errors.join(" "));
    body = values.body;
  } catch (e) { $("mtProtectMsg").textContent = e.message; return; }
  if (mt.state.mode === "paper" && $("mtPTrail").value !== "") body.trail_amount = Number($("mtPTrail").value);
  if (Object.keys(body).length === 1) {
    $("mtProtectMsg").textContent = "Enter a Stop-Loss or Take-Profit (or check Remove).";
    return;
  }
  let typed = null;
  if (mt.state.real_money && !(typed = mtLiveConfirm(`change SL/TP of the LIVE ${mt.protectSym} position on Delta Exchange India?`))) return;
  Object.assign(body, mtBinding(mt.state, typed));
  mt.protectBusy = true;
  $("mtProtectSave").disabled = true;
  try {
    await api(`/api/manual/position/${encodeURIComponent(mt.protectSym)}/protection`, { method: "PUT", body: JSON.stringify(body) });
    $("mtProtectDialog").close();
    mtMsg(`${mt.protectSym} SL/TP protection updated`);
    toast(`${mt.protectSym} protection updated`);
    await mtLoadState(true);
  } catch (e) {
    $("mtProtectMsg").textContent = e.message;
    toast(`SL/TP update failed: ${e.message}`, true);
  } finally {
    mt.protectBusy = false;
    $("mtProtectSave").disabled = false;
  }
}

async function mtClose(sym, contracts) {
  const p = mt.state && mt.state.positions && mt.state.positions.find((x) => x.symbol === sym);
  if (!p) return;
  if (contracts !== null && contracts !== undefined && contracts < 1) {
    mtMsg("Need >= 2 contracts for 50% close", true);
    toast("Need >= 2 contracts for 50% close", true);
    return;
  }
  const q = `Close ${contracts ?? p.contracts} of ${p.contracts} ${sym} ${p.side} at market (reduce-only)?`;
  let typed = null;
  if (mt.state.real_money) {
    if (!(typed = mtLiveConfirm(q))) return;
  } else if (!confirm(q)) return;
  const body = { ...mtBinding(mt.state, typed), client_request_id: mtNewRequestId() };
  if (contracts) body.contracts = contracts;
  try {
    const r = await api(`/api/manual/position/${encodeURIComponent(sym)}/close`, { method: "POST", body: JSON.stringify(body) });
    const t = r.trade || {};
    const px = t.exit_price ?? t.price;
    const net = t.net_pnl_inr;
    const rem = r.remaining ?? 0;
    mtMsg(`${sym}: ${r.result}${isNum(px) ? ` @ ${fmtPx(px)}` : ""}${isNum(net) ? ` · net ${inr(net)}` : ""} · ${rem} left`);
    toast(`${sym} ${rem > 0 ? `reduced (${rem} left)` : "closed"}${isNum(net) ? `: net ${inr(net)}` : ""}`);
  } catch (e) { mtMsg(`Close failed: ${e.message}`, true); toast(e.message, true); }
  await mtLoadState(true);
  mtSchedulePreview();
}

function mtEnter() {
  mtInitChart();
  mtLoadCatalog();
  mtLoadState(true).then(mtSchedulePreview);
  clearInterval(mt.timer);
  mt.timer = setInterval(() => { if (!document.hidden) mtLoadState(); }, 2500);
}

function req_limit(pv) { return pv.order_type === "limit" ? pv.reference_price : ""; }

function mtRenderModeBar(s) {
  const mode = s.mode || "paper";
  document.querySelectorAll("#mtModeBar .mbtn").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  $("mtModeTestnet").classList.toggle("hidden", !(s.gates && s.gates.testnet_keys) && mode !== "testnet");
  const liveOk = s.gates && s.gates.live_gates_open && s.gates.live_keys;
  $("mtModeLive").disabled = !liveOk && mode !== "live";
  $("mtModeLive").title = liveOk ? "real-money manual orders on Delta Exchange India" :
    "needs MODE=live, LIVE_TRADING_ENABLED=true and DELTA_API_KEY / DELTA_API_SECRET in .env";
  const tag = mode === "live" ? ["LIVE — REAL MONEY (Delta India)", "badge-live-real"] :
    mode === "testnet" ? ["TESTNET — Delta India demo", "badge-testnet"] : [`PAPER — Virtual ${inr(ee_capital(s), false)}`, "badge-paper-blue"];
  setBadge("mtModeTag", tag[0], tag[1]);
  $("mtModeGen").textContent = `mode #${s.mode_generation ?? 0}`;
  $("manualView").classList.toggle("real-money", mode === "live");
  $("mtTrail").disabled = mode !== "paper";
  $("mtTrail").placeholder = mode === "paper" ? "e.g. 1.5" : "paper only";
  if (s.exchange && !s.exchange.connected) $("mtConn").innerHTML = `<span class="bad">✖ ${esc(s.exchange.error || "not connected")}</span>`;
}
function ee_capital(s) { return (s.wallet && s.wallet.initial_capital_inr) || 50000; }

async function mtSwitchMode(mode) {
  let body = { mode };
  if (mode === "live") {
    const typed = prompt("Type LIVE to enable real-money manual orders on Delta Exchange India");
    if (typed !== "LIVE") { mtMsg("Still in the previous mode (LIVE not confirmed)"); return; }
    body.confirm = "LIVE";
  }
  try {
    const r = await api("/api/manual/mode", { method: "POST", body: JSON.stringify(body) });
    toast(`Manual mode: ${r.mode.toUpperCase()} (journal ${r.journal.split(/[\\/]/).pop()})`);
    mt.preview = null;
    mt.requestId = null;
    await mtLoadState(true);
    mtSchedulePreview();
    if (mode !== "paper") mtVerify();
  } catch (e) { mtMsg(e.message, true); toast(e.message, true); }
}

async function mtVerify() {
  $("mtConn").textContent = "checking…";
  try {
    const c = await api("/api/manual/connection_status?verify=true");
    const mode = c.active_mode;
    const parts = [];
    for (const m of ["live", "testnet"]) {
      const x = c.modes[m];
      if (!x.key_present) { if (m === "live") parts.push(`<span class="bad">LIVE: no API key in .env</span>`); continue; }
      parts.push(x.connected ? `<span class="ok">${m.toUpperCase()} ${esc(x.api_key_masked)} Connected ✔</span> · equity ${inr(x.wallet_equity_inr, false)} · available ${inr(x.available_margin_inr, false)} · ${x.open_positions} open position(s)`
        : `<span class="bad">${m.toUpperCase()} ${esc(x.api_key_masked || "")} ✖ ${esc(x.message || "")}</span>`);
    }
    if (!c.live_gates_open) parts.push(`<span class="muted">live gates closed (MODE=${esc(c.MODE)}, LIVE_TRADING_ENABLED=${c.LIVE_TRADING_ENABLED})</span>`);
    if (mode !== "paper") {
      try { await api("/api/manual/sync_exchange", { method: "POST" }); } catch (e) { parts.push(`<span class="bad">sync: ${esc(e.message)}</span>`); }
    }
    $("mtConn").innerHTML = parts.join(" &nbsp;|&nbsp; ") || "paper mode — no exchange account";
    mtLoadState();
  } catch (e) { $("mtConn").innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
}

function bindManual() {
  document.querySelectorAll("#mtModeBar .mbtn").forEach((b) => { b.onclick = () => { if (!b.classList.contains("active")) mtSwitchMode(b.dataset.mode); }; });
  $("mtVerify").onclick = mtVerify;
  $("mtSymbol").onchange = () => mtSelect($("mtSymbol").value);
  $("mtLoad").onclick = () => mtSelect($("mtSearch").value);
  $("mtAdd").onclick = () => mtSelect($("mtSearch").value || mt.symbol, true);
  $("mtSearch").addEventListener("keydown", (e) => { if (e.key === "Enter") mtSelect($("mtSearch").value); });
  $("mtLevRange").oninput = () => mtSetLev($("mtLevRange").value);
  $("mtLev").onchange = () => mtSetLev($("mtLev").value);
  document.querySelectorAll('input[name="mtType"]').forEach((r) => { r.onchange = () => {
    const lim = document.querySelector('input[name="mtType"]:checked').value === "limit";
    $("mtLimit").classList.toggle("hidden", !lim);
    if (lim && !$("mtLimit").value && mt.state) $("mtLimit").value = mt.state.ticker.best_bid;
    mtSchedulePreview();
  }; });
  document.querySelectorAll('input[name="mtSize"]').forEach((r) => { r.onchange = () => {
    const v = document.querySelector('input[name="mtSize"]:checked').value;
    $("mtSizeVal").value = v === "margin" ? 5000 : v === "contracts" ? 1 : 1;
    mtSchedulePreview();
  }; });
  ["mtSizeVal", "mtLimit", "mtSl", "mtTp", "mtTrail", "mtSlMode", "mtTpMode"].forEach((id) => $(id).addEventListener("input", mtSchedulePreview));
  ["mtSlMode", "mtTpMode"].forEach((id) => $(id).addEventListener("change", mtSchedulePreview));
  $("mtBuy").onclick = () => mtPlace("LONG");
  $("mtSell").onclick = () => mtPlace("SHORT");
  $("mtResTabs").querySelectorAll(".tab").forEach((b) => { b.onclick = () => {
    mt.res = b.dataset.res;
    $("mtResTabs").querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === b));
    mt.lastBarTime = null;
    mtLoadState(true);
  }; });
  $("mtStopBot").onclick = async () => {
    if (!confirm("Stop the 24/7 auto-bot so you can trade manually?\n\nOpen positions are then protected by the dashboard's paper watcher (paper) or exchange orders (testnet).")) return;
    $("mtStopBot").disabled = true;
    try {
      const r = await api("/api/bot/stop", { method: "POST" });
      toast(r.stopped ? "Auto-bot stopped — manual trading enabled" : `Not stopped: ${r.reason || ""}`, !r.stopped);
    } catch (e) { toast(e.message, true); }
    $("mtStopBot").disabled = false;
    mtLoadState();
  };
  $("mtProtectForm").addEventListener("submit", mtSaveProtect);
  ["mtPSl", "mtPTp", "mtPSlMode", "mtPTpMode", "mtPReference", "mtPClearSl", "mtPClearTp"].forEach(id => {
    $(id).addEventListener("input", mtProtectPreview);
    $(id).addEventListener("change", mtProtectPreview);
  });
  mtSetLevBounds(100);
}

/* ------------------------------------------------------------------ Step 17: Data Lab View (/#data) */
const dl = {
  inventory: [],
  summary: null,
  catalogList: [],
  pollTimer: null,
};

async function dlEnter() {
  await loadDataInventory();
  dlLoadCatalogList();
  const bf = dl.summary && dl.summary.backfill_status;
  if (bf && bf.is_running) {
    dlStartPolling();
  }
}

async function loadDataInventory() {
  try {
    const r = await api("/api/data/inventory");
    dl.summary = r;
    dl.inventory = r.items || [];
    renderDataLab(r);
  } catch (e) {
    toast(`Inventory load failed: ${e.message}`, true);
  }
}

function renderDataLab(r) {
  if (!$("dlKpiCoins")) return;
  const items = r.items || [];
  $("dlKpiCoins").textContent = `${r.total_symbols || items.length} Coins`;
  $("dlKpiCoinsSub").textContent = items.map((x) => x.symbol.replace(/USD$/, "")).join(" · ") || "No coins tracked";
  $("dlKpiCandles").textContent = nf0.format(r.total_candles_all_coins || 0);
  $("dlKpiCandlesSub").textContent = `${nf0.format(r.total_rows_all_series || 0)} total Parquet rows (T+M+F)`;
  $("dlKpiDisk").textContent = `${nf2.format(r.total_disk_size_mb || 0)} MB`;
  $("dlKpiDiskSub").textContent = ` across ${items.length * 3} Parquet files`;

  const bf = r.backfill_status || {};
  const running = !!bf.is_running;
  $("dlKpiStatus").textContent = running ? "Syncing…" : (bf.error ? "Warning" : "Up to date ✔");
  $("dlKpiStatus").className = `k-value ${running ? "" : bf.error ? "neg" : "pos"}`;
  $("dlKpiStatusSub").textContent = r.latest_sync_utc ? `Latest: ${r.latest_sync_utc}` : "No local history";
  $("dlInventorySubtitle").textContent = `${items.length} tracked perpetual futures · 1-minute resolution (TRADE + MARK + FUNDING)`;

  dlRenderProgress(bf);

  const head = `<thead><tr>
    <th class="l">Coin</th>
    <th>Coverage (Days)</th>
    <th class="l">Date Range (UTC)</th>
    <th>1m Candles</th>
    <th>Gaps &amp; Health</th>
    <th>Size</th>
    <th class="l">Actions</th>
  </tr></thead>`;

  if (!items.length) {
    $("dlInventoryTable").innerHTML = head + `<tbody><tr><td class="l muted" colspan="7">No coins tracked yet. Click "+ Add Coin from Delta Catalog" to add one.</td></tr></tbody>`;
    return;
  }

  const body = items.map((x) => {
    const days = Number(x.coverage_days || 0);
    const covClass = days >= 300 ? "dl-cov-high" : days >= 55 ? "dl-cov-mid" : "dl-cov-low";
    const startShort = x.start_date ? x.start_date.slice(0, 16) : "—";
    const endShort = x.end_date ? x.end_date.slice(0, 16) : "—";
    const gaps = Number(x.gaps_count || 0);
    const healthBadge = gaps === 0 && x.trade_rows > 0
      ? `<span class="dl-health-ok">&#9679; 0 gaps</span>`
      : x.trade_rows === 0
      ? `<span class="dl-health-warn">No Data</span>`
      : `<span class="dl-health-warn">${gaps} Gap(s) (${x.missing_minutes || 0}m)</span>`;

    const statusTag = x.status === "downloading" || x.status === "syncing"
      ? `<span class="badge badge-testnet" style="margin-left:6px">SYNCING…</span>` : "";

    return `<tr>
      <td class="l">
        <div class="dl-coin-cell">
          <span class="dl-sym-pill">${esc(x.symbol)}</span>
          <div class="dl-coin-meta">
            <span class="dl-coin-name">${esc(x.name || x.symbol)}${statusTag}</span>
            <span class="dl-coin-spec">lot ${esc(x.contract_value ?? "–")} · tick ${esc(x.tick_size ?? "–")} · max ${esc(x.max_leverage ?? 20)}x</span>
          </div>
        </div>
      </td>
      <td><span class="dl-cov-badge ${covClass}">${nf0.format(days)} days</span></td>
      <td class="l">
        <div><b>${esc(startShort)}</b> → <b>${esc(endShort)}</b></div>
        <div class="muted" style="font-size:11px">UTC 1m continuous</div>
      </td>
      <td>
        <div><b>${nf0.format(x.trade_rows || 0)}</b></div>
        <div class="muted" style="font-size:10.5px">M:${nf0.format(x.mark_rows || 0)} · F:${nf0.format(x.funding_rows || 0)}</div>
      </td>
      <td>${healthBadge}</td>
      <td><b>${nf2.format(x.file_size_mb || 0)} MB</b></td>
      <td class="l">
        <div class="dl-row-actions">
          <button type="button" class="btn btn-xs btn-sync" data-dl-sync="${esc(x.symbol)}" title="Incremental sync up to latest closed minute">Sync</button>
          <button type="button" class="btn btn-xs btn-primary" data-dl-backfill="${esc(x.symbol)}" title="Extend past history or backfill custom date range">Backfill</button>
          <button type="button" class="btn btn-xs btn-ghost" data-dl-repair="${esc(x.symbol)}" title="Scan and repair any missing 1m candles">Repair</button>
        </div>
      </td>
    </tr>`;
  }).join("");

  $("dlInventoryTable").innerHTML = head + `<tbody>${body}</tbody>`;
  filterDataInventory();

  $("dlInventoryTable").querySelectorAll("[data-dl-sync]").forEach((btn) => {
    btn.onclick = () => triggerBackfill({ symbol: btn.dataset.dlSync, mode: "latest", days_to_add: 7 });
  });
  $("dlInventoryTable").querySelectorAll("[data-dl-backfill]").forEach((btn) => {
    btn.onclick = () => openBackfillModal(btn.dataset.dlBackfill);
  });
  $("dlInventoryTable").querySelectorAll("[data-dl-repair]").forEach((btn) => {
    btn.onclick = () => repairSymbolGaps(btn.dataset.dlRepair);
  });
}

function dlRenderProgress(bf) {
  const running = !!(bf && bf.is_running);
  const pctVal = Math.max(0, Math.min(100, Number(bf && bf.progress_pct) || 0));
  const msg = (bf && bf.message) || (running ? "Downloading…" : "Idle");

  if ($("dlGlobalProgressWrap")) {
    $("dlGlobalProgressWrap").classList.toggle("hidden", !running && (bf && bf.state !== "done"));
    $("dlGlobalProgressText").textContent = msg;
    $("dlGlobalProgressPct").textContent = `${pctVal.toFixed(0)}%`;
    $("dlGlobalProgressBar").style.width = `${pctVal}%`;
  }
  if ($("bfModalProgressWrap") && $("backfillModal") && $("backfillModal").open) {
    $("bfModalProgressWrap").classList.toggle("hidden", !running && (bf && bf.state !== "done"));
    $("bfModalProgressText").textContent = msg;
    $("bfModalProgressPct").textContent = `${pctVal.toFixed(0)}%`;
    $("bfModalProgressBar").style.width = `${pctVal}%`;
  }
  if ($("acModalProgressWrap") && $("addCoinModal") && $("addCoinModal").open) {
    $("acModalProgressWrap").classList.toggle("hidden", !running && (bf && bf.state !== "done"));
    $("acModalProgressText").textContent = msg;
    $("acModalProgressPct").textContent = `${pctVal.toFixed(0)}%`;
    $("acModalProgressBar").style.width = `${pctVal}%`;
  }
}

function dlStartPolling() {
  clearInterval(dl.pollTimer);
  dl.pollTimer = setInterval(async () => {
    try {
      const bf = await api("/api/data/backfill/status");
      dlRenderProgress(bf);
      if (!bf.is_running) {
        clearInterval(dl.pollTimer);
        dl.pollTimer = null;
        if (bf.error) {
          toast(`Backfill error: ${bf.error}`, true);
        } else {
          toast(bf.message || "History update complete ✔");
        }
        await loadDataInventory();
        await loadStatus();
      }
    } catch (_) {
      clearInterval(dl.pollTimer);
      dl.pollTimer = null;
    }
  }, 900);
}

async function triggerBackfill(payload) {
  try {
    const st = await api("/api/data/backfill", { method: "POST", body: JSON.stringify(payload) });
    dlRenderProgress(st);
    toast(`Started ${payload.mode} job for ${payload.symbol}`);
    dlStartPolling();
  } catch (e) {
    toast(e.message, true);
    if ($("bfModalMsg")) $("bfModalMsg").textContent = e.message;
  }
}

function openBackfillModal(sym) {
  const item = dl.inventory.find((x) => x.symbol === sym) || { symbol: sym, coverage_days: 0, trade_rows: 0 };
  $("bfSymbolLabel").textContent = sym;
  $("bfSymbolInput").value = sym;
  const sDate = item.start_date ? item.start_date.slice(0, 10) : "—";
  const eDate = item.end_date ? item.end_date.slice(0, 10) : "—";
  $("bfCurrentCoverage").textContent = `Current on disk: ${sDate} to ${eDate} (${Number(item.coverage_days || 0).toFixed(1)} days, ${nf0.format(item.trade_rows || 0)} candles)`;
  $("bfFromDate").value = "";
  $("bfToDate").value = "";
  $("bfModeInput").value = "older";
  $("bfDaysInput").value = "60";
  document.querySelectorAll("#bfPresetBtns .dl-preset-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.bfMode === "older" && b.dataset.bfDays === "60");
  });
  $("bfModalProgressWrap").classList.add("hidden");
  $("bfModalMsg").textContent = "";
  $("backfillModal").showModal();
}

async function repairSymbolGaps(sym) {
  toast(`Scanning & repairing 1m gaps for ${sym}…`);
  try {
    const r = await api("/api/data/repair_gaps", { method: "POST", body: JSON.stringify({ symbol: sym }) });
    toast(`${sym}: ${r.gaps_before} gap(s) scanned → ${r.gaps_after} remaining (${r.rows_added} rows added)`);
    await loadDataInventory();
  } catch (e) {
    toast(`Repair failed: ${e.message}`, true);
  }
}

async function dlLoadCatalogList() {
  if (dl.catalogList.length) {
    renderAddCoinCatalogOptions($("acSearchInput") ? $("acSearchInput").value : "");
    return;
  }
  try {
    const c = await api("/api/products/catalog");
    dl.catalogList = c.products || [];
    renderAddCoinCatalogOptions($("acSearchInput") ? $("acSearchInput").value : "");
  } catch (e) {
    if ($("acModalMsg")) $("acModalMsg").textContent = `Catalog load error: ${e.message}`;
  }
}

function renderAddCoinCatalogOptions(query = "") {
  const sel = $("acCatalogSelect");
  if (!sel) return;
  const q = String(query || "").trim().toUpperCase();
  const tracked = new Set((dl.inventory || []).map((x) => x.symbol));
  const filtered = dl.catalogList.filter((p) => !q || p.symbol.includes(q) || String(p.description || "").toUpperCase().includes(q));
  if ($("acCatalogCount")) $("acCatalogCount").textContent = String(filtered.length);
  sel.innerHTML = filtered.slice(0, 250).map((p, idx) => {
    const tag = tracked.has(p.symbol) ? " [Already Tracked]" : "";
    return `<option value="${esc(p.symbol)}" ${idx === 0 ? "selected" : ""}>${esc(p.symbol)} — ${esc(p.description || "Perpetual")} (max ${p.max_leverage}x · lot ${p.contract_value})${tag}</option>`;
  }).join("");
}

function bindDataLab() {
  if (!$("dlAddCoinBtn")) return;
  $("dlRefreshBtn").onclick = () => loadDataInventory();
  $("dlSyncAllBtn").onclick = () => triggerBackfill({ symbol: "ALL", mode: "latest", days_to_add: 7 });
  $("dlExtendAltsBtn").onclick = () => triggerBackfill({ symbol: "ALTCOINS", mode: "target_days", days_to_add: 365 });

  $("dlAddCoinBtn").onclick = async () => {
    $("acModalMsg").textContent = "";
    $("acModalProgressWrap").classList.add("hidden");
    $("addCoinModal").showModal();
    await dlLoadCatalogList();
    $("acSearchInput").focus();
  };

  $("acSearchInput").addEventListener("input", () => renderAddCoinCatalogOptions($("acSearchInput").value));
  document.querySelectorAll("#acDepthBtns .dl-preset-btn").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("#acDepthBtns .dl-preset-btn").forEach((b) => b.classList.toggle("active", b === btn));
      $("acDaysInput").value = btn.dataset.acDays;
    };
  });
  $("acCancelBtn").onclick = () => $("addCoinModal").close();
  $("addCoinCatalogForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const sym = ($("acCatalogSelect").value || $("acSearchInput").value || "").trim().toUpperCase();
    const days = Number($("acDaysInput").value) || 60;
    if (!sym) { $("acModalMsg").textContent = "Select a perpetual symbol first"; return; }
    $("acSubmitBtn").disabled = true;
    $("acModalMsg").textContent = `Adding ${sym} and starting ${days}d download…`;
    try {
      const r = await api("/api/data/add_coin", { method: "POST", body: JSON.stringify({ symbol: sym, initial_days: days }) });
      dlRenderProgress(r.backfill_status);
      toast(`${sym} added to tracked coins — downloading ${days}d history`);
      dlStartPolling();
      await loadDataInventory();
      await loadStatus();
    } catch (e) {
      $("acModalMsg").textContent = e.message;
    } finally {
      $("acSubmitBtn").disabled = false;
    }
  });

  document.querySelectorAll("#bfPresetBtns .dl-preset-btn").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("#bfPresetBtns .dl-preset-btn").forEach((b) => b.classList.toggle("active", b === btn));
      $("bfModeInput").value = btn.dataset.bfMode;
      $("bfDaysInput").value = btn.dataset.bfDays;
      $("bfFromDate").value = "";
      $("bfToDate").value = "";
    };
  });
  const onCustomDateChange = () => {
    if ($("bfFromDate").value && $("bfToDate").value) {
      document.querySelectorAll("#bfPresetBtns .dl-preset-btn").forEach((b) => b.classList.remove("active"));
      $("bfModeInput").value = "custom_range";
    }
  };
  $("bfFromDate").addEventListener("change", onCustomDateChange);
  $("bfToDate").addEventListener("change", onCustomDateChange);
  $("bfCloseBtn").onclick = () => $("backfillModal").close();

  $("backfillForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const sym = $("bfSymbolInput").value;
    const fromD = $("bfFromDate").value;
    const toD = $("bfToDate").value;
    const mode = (fromD && toD) ? "custom_range" : ($("bfModeInput").value || "older");
    const days = Number($("bfDaysInput").value) || 60;
    $("bfModalMsg").textContent = `Starting ${mode} backfill for ${sym}…`;
    await triggerBackfill({
      symbol: sym,
      mode,
      days_to_add: days,
      start_date: fromD || null,
      end_date: toD || null,
    });
  });
}

/* ------------------------------------------------------------------ Step 18: Strategy Lab & Paper Bot Deployment */
const sl = { deployed: [], summary: {}, saved: [] };

async function slEnter() {
  await loadStrategyLab();
}

function slQuery() {
  const q = new URLSearchParams();
  const v = (id) => ($(id) ? String($(id).value || "").trim() : "");
  const s = v("slSearchInput"), c = v("slCoinFilter"), t = v("slTfFilter"), w = v("slMinWrFilter"), p = v("slMinPfFilter");
  if (s) q.set("search", s);
  if (c && !/^all/i.test(c)) q.set("symbol", c);
  if (t && !/^all/i.test(t)) q.set("timeframe", t);
  if (w !== "") q.set("min_win_rate", w);
  if (p !== "") q.set("min_pf", p);
  return q.toString();
}

async function loadStrategyLab() {
  try {
    const [dep, lib] = await Promise.all([
      api("/api/bot/deployed"),
      api(`/api/backtest/results?${slQuery()}`),
    ]);
    sl.deployed = Array.isArray(dep.deployed) ? dep.deployed : Object.values(dep.deployed || {});
    sl.summary = dep;
    sl.saved = lib.results || [];
    if ($("navStratBadge") && !slQuery()) $("navStratBadge").textContent = String(sl.saved.length);
    renderStrategyLab();
  } catch (e) {
    toast(`Strategy Lab load failed: ${e.message}`, true);
  }
}

function slTpLabel(r) {
  const sv = r.sl_value ?? "–", tv = r.tp_value ?? "–";
  const slL = `${sv}${r.sl_type === "fixed_pct" ? "%" : "x ATR"}`;
  const tpL = `${tv}${r.tp_type === "rr_ratio" ? "R" : r.tp_type === "fixed_pct" ? "%" : "x ATR"}`;
  return `${slL} / ${tpL}`;
}

function renderStrategyLab() {
  renderStrategyLabRoster();
  renderStrategyLabLibrary();
}

function renderStrategyLabRoster() {
  const rows = sl.deployed || [];
  const sum = sl.summary || {};
  if ($("slActiveCoinsCount")) $("slActiveCoinsCount").textContent = `${sum.active_count ?? 0} enabled`;
  if ($("slCombinedRisk")) $("slCombinedRisk").textContent = `${nf2.format(sum.combined_risk_pct ?? 0)}% (${inr(sum.combined_risk_inr ?? 0, false)})`;
  if ($("slClearDeployedBtn")) $("slClearDeployedBtn").disabled = !rows.length;
  $("slDeployedEmpty")?.classList.toggle("hidden", rows.length > 0);
  $("slDeployedTableWrap")?.classList.toggle("hidden", rows.length === 0);
  const tbl = $("slDeployedTable");
  if (!tbl) return;
  const head = `<thead class="sr-only"><tr><th>Coin / Strategy / Timeframe</th><th>On / Off</th><th>Capital ₹</th><th>Lev / Risk</th><th>SL / TP</th><th>Last signal</th><th>Actions</th></tr></thead>`;
  const body = rows.map((d) => `<tr class="${d.enabled === false ? "sl-row-paused" : ""}">
    <td class="sl-card-identity"><div class="sl-card-symbol"><b>${esc(d.symbol)}</b><span class="sl-tf-badge">${esc(d.timeframe || "1h")}</span></div><div class="sl-card-name" title="${esc(d.custom_name || d.strategy || "Strategy")}">${esc(d.custom_name || d.strategy || "Strategy")}</div></td>
    <td class="sl-card-switch"><label class="sl-switch-label"><input type="checkbox" class="sl-roster-toggle" data-symbol="${esc(d.symbol)}" aria-label="Enable ${esc(d.symbol)} strategy" ${d.enabled !== false ? "checked" : ""}><span class="sl-switch-state" aria-hidden="true"></span></label></td>
    <td class="sl-card-stat"><span>Capital</span><b>₹${nf0.format(d.capital_inr || 0)}</b></td>
    <td class="sl-card-stat"><span>Lev / Risk</span><b>${esc(d.leverage)}x <span class="muted">/</span> ${esc(d.risk_pct)}%</b></td>
    <td class="sl-card-stat"><span>SL / TP</span><b>${esc(d.sl_tp || slTpLabel(d))}</b></td>
    <td class="sl-card-signal"><span class="sl-stat-label">Last signal</span>${d.last_signal && d.last_signal !== "none" ? `<span class="chip sig">${esc(d.last_signal)}</span>` : `<span class="sl-signal-none">No signal</span>`}</td>
    <td class="sl-card-actions"><button type="button" class="btn btn-xs btn-danger sl-roster-remove" data-symbol="${esc(d.symbol)}">Remove</button></td>
  </tr>`).join("");
  tbl.innerHTML = head + `<tbody>${body}</tbody>`;
  tbl.querySelectorAll(".sl-roster-toggle").forEach((chk) => {
    chk.onchange = async () => {
      try {
        await api(`/api/bot/deployed/${encodeURIComponent(chk.dataset.symbol)}/toggle`, {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: chk.checked }),
        });
        await loadStrategyLab();
      } catch (e) { toast(`Toggle failed: ${e.message}`, true); }
    };
  });
  tbl.querySelectorAll(".sl-roster-remove").forEach((btn) => {
    btn.onclick = async () => {
      try {
        await api(`/api/bot/deployed/${encodeURIComponent(btn.dataset.symbol)}`, { method: "DELETE" });
        await loadStrategyLab();
      } catch (e) { toast(`Remove failed: ${e.message}`, true); }
    };
  });
}

function slIsDeployed(r) {
  return (sl.deployed || []).some((d) => d.symbol === r.symbol && d.saved_result_id && d.saved_result_id === r.id);
}

function updateSlBatchBtn() {
  const n = document.querySelectorAll("#slLibraryTable .sl-lib-check:checked").length;
  const b = $("slBatchDeployBtn");
  if (b) { b.disabled = n === 0; b.textContent = `Deploy selected (${n})`; }
}

function renderStrategyLabLibrary() {
  const rows = sl.saved || [];
  if ($("slLibraryCount")) $("slLibraryCount").textContent = `${rows.length} saved strateg${rows.length === 1 ? "y" : "ies"}`;
  const tbl = $("slLibraryTable");
  if (!tbl) return;
  const head = `<thead><tr><th><input type="checkbox" id="slSelectAll"></th><th class="l">Custom Name</th><th class="l">Coin</th><th>TF</th><th>Capital ₹</th><th>Lev</th><th>SL / TP</th><th>Net P&amp;L ₹</th><th>Win Rate</th><th>PF</th><th>Max DD</th><th>Trades</th><th>Status</th><th class="l">Actions</th></tr></thead>`;
  if (!rows.length) {
    tbl.innerHTML = head + `<tbody><tr><td class="l muted" colspan="14">No saved strategies match your filters. Save a backtest from Research Lab.</td></tr></tbody>`;
    updateSlBatchBtn();
    return;
  }
  const body = rows.map((r) => {
    const cName = r.custom_name || r.strategy_name || "Custom Strategy";
    return `<tr>
    <td><input type="checkbox" class="sl-lib-check" data-rid="${esc(r.id)}"></td>
    <td class="l"><b>${esc(cName)}</b>${r.notes ? `<div class="muted" style="font-size:10.5px">${esc(r.notes)}</div>` : ""}</td>
    <td class="l"><b>${esc(r.symbol)}</b></td>
    <td><span class="sl-tf-badge">${esc(r.timeframe)}</span></td>
    <td>₹${nf0.format(r.capital_inr || 0)}</td>
    <td>${r.leverage}x</td>
    <td>${esc(slTpLabel(r))}</td>
    <td class="${cls(r.net_pnl_inr)}"><b>${inr(r.net_pnl_inr)}</b> <span class="muted">(${pct(r.return_pct, true, 1)})</span></td>
    <td>${pct(r.win_rate_pct, false, 1)}</td>
    <td>${pf(r.profit_factor)}</td>
    <td class="neg">${pct(-Math.abs(r.max_dd_pct || 0), false, 2)}</td>
    <td>${r.total_trades}</td>
    <td>${slIsDeployed(r) ? `<span class="sl-status-deployed">&#9679; Deployed</span>` : `<span class="sl-status-saved">Saved</span>`}</td>
    <td class="l">
      <button type="button" class="btn btn-xs btn-primary" data-act="deploy" data-rid="${esc(r.id)}">&#9654; Deploy to paper</button>
      <button type="button" class="btn btn-xs btn-ghost" data-act="load" data-rid="${esc(r.id)}">Load</button>
      <button type="button" class="btn btn-xs btn-ghost" data-act="rename" data-rid="${esc(r.id)}">Rename</button>
      <button type="button" class="btn btn-xs btn-danger" data-act="del" data-rid="${esc(r.id)}">Delete</button>
    </td></tr>`;
  }).join("");
  tbl.innerHTML = head + `<tbody>${body}</tbody>`;
  tbl.querySelector("#slSelectAll").onchange = (ev) => {
    tbl.querySelectorAll(".sl-lib-check").forEach((c) => { c.checked = ev.target.checked; });
    updateSlBatchBtn();
  };
  tbl.querySelectorAll(".sl-lib-check").forEach((c) => { c.onchange = updateSlBatchBtn; });
  tbl.querySelectorAll("button[data-act]").forEach((btn) => {
    btn.onclick = async () => {
      const item = rows.find((x) => x.id === btn.dataset.rid);
      if (!item) return;
      const act = btn.dataset.act;
      if (act === "deploy") await deploySavedStrategyToBot(item);
      else if (act === "load") { showView("lab"); await restoreSavedResult(item); }
      else if (act === "rename") await renameSavedStrategy(item);
      else if (act === "del") {
        try {
          await api(`/api/backtest/results/${encodeURIComponent(item.id)}`, { method: "DELETE" });
          toast("Deleted saved strategy");
          await loadSavedResults();
          await loadStrategyLab();
        } catch (e) { toast(`Delete failed: ${e.message}`, true); }
      }
    };
  });
  updateSlBatchBtn();
}

function deployPayload(row) {
  const id = row.id || row.result_id;
  return { result_id: id, enabled: true, mode: "paper" };
}

async function deploySavedStrategyToBot(itemOrId) {
  const row = typeof itemOrId === "string"
    ? ((state.savedResults || []).find((x) => x.id === itemOrId || x.result_id === itemOrId)
       || (sl.saved || []).find((x) => x.id === itemOrId || x.result_id === itemOrId)
       || { id: itemOrId })
    : itemOrId;
  try {
    await api("/api/bot/deploy", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(deployPayload(row)),
    });
    toast(`🚀 Deployed "${row.custom_name || row.strategy_name || row.symbol}" to Paper Bot`);
    await loadStrategyLab();
    loadBotStatus();
  } catch (e) {
    toast(`Deploy failed: ${e.message}`, true);
  }
}

async function renameSavedStrategy(item) {
  const current = item.custom_name || item.strategy_name || "";
  const nextName = window.prompt("New custom name:", current);
  if (!nextName || !nextName.trim() || nextName.trim() === current) return;
  try {
    await api(`/api/backtest/results/${encodeURIComponent(item.id)}`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ custom_name: nextName.trim() }),
    });
    toast(`Renamed to "${nextName.trim()}"`);
    await loadSavedResults();
    await loadStrategyLab();
  } catch (e) { toast(`Rename failed: ${e.message}`, true); }
}

function bindStrategyLab() {
  $("saveResultForm")?.addEventListener("submit", confirmSaveBacktestResult);
  if ($("saveResultCancelBtn")) $("saveResultCancelBtn").onclick = () => $("saveResultModal")?.close();
  if ($("slGoResearchBtn")) $("slGoResearchBtn").onclick = () => showView("lab");
  if ($("slOpenBotBtn")) $("slOpenBotBtn").onclick = () => showView("bot");
  if ($("slRefreshBtn")) $("slRefreshBtn").onclick = () => loadStrategyLab();
  if ($("slClearDeployedBtn")) $("slClearDeployedBtn").onclick = async () => {
    try {
      await api("/api/bot/deployed", { method: "DELETE" });
      toast("Cleared all deployed strategies");
      await loadStrategyLab();
      loadBotStatus();
    } catch (e) { toast(`Clear failed: ${e.message}`, true); }
  };
  if ($("slBatchDeployBtn")) $("slBatchDeployBtn").onclick = async () => {
    const ids = Array.from(document.querySelectorAll("#slLibraryTable .sl-lib-check:checked")).map((c) => c.dataset.rid);
    if (!ids.length) return;
    try {
      await api("/api/bot/deploy", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result_ids: ids, enabled: true, mode: "paper" }),
      });
      toast(`🚀 Deployed ${ids.length} strateg${ids.length === 1 ? "y" : "ies"} to Paper Bot`);
      await loadStrategyLab();
      loadBotStatus();
    } catch (e) { toast(`Batch deploy failed: ${e.message}`, true); }
  };
  if ($("slClearFiltersBtn")) $("slClearFiltersBtn").onclick = () => {
    ["slSearchInput", "slCoinFilter", "slTfFilter", "slMinWrFilter", "slMinPfFilter"].forEach((id) => { if ($(id)) $(id).value = ""; });
    loadStrategyLab();
  };
  ["slSearchInput", "slMinWrFilter", "slMinPfFilter"].forEach((id) => $(id)?.addEventListener("input", () => loadStrategyLab()));
  ["slCoinFilter", "slTfFilter"].forEach((id) => $(id)?.addEventListener("change", () => loadStrategyLab()));
}

/* UI-only layout wiring: the existing input nodes, polling, and API handlers stay mounted. */
function renderBotLayoutStatus(s) {
  const running = !!s.runner.running;
  setBadge("botRunnerStatus", running ? "Runner running" : "Runner stopped", running ? "badge-ok" : "badge-bot-off");
  $("botEntriesActive").classList.toggle("hidden", !!s.entries_paused);
}

function filterDataInventory() {
  const query = ($("dlInventorySearch").value || "").trim().toLowerCase();
  const rows = [...$("dlInventoryTable").querySelectorAll("tbody tr")].filter(row => row.querySelector("[data-dl-sync]"));
  let matches = 0;
  rows.forEach(row => {
    const show = !query || row.textContent.toLowerCase().includes(query);
    row.classList.toggle("is-hidden", !show);
    if (show) matches++;
  });
  $("dlSearchEmpty").classList.toggle("is-hidden", !query || matches > 0 || rows.length === 0);
}

function bindTerminalLayout() {
  document.querySelectorAll("[data-ui-tabs]").forEach(group => {
    const buttons = [...group.querySelectorAll("[data-ui-tab]")];
    const panes = [...group.querySelectorAll("[data-ui-pane]")];
    const activate = button => {
      buttons.forEach(b => {
        const active = b === button;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
        b.tabIndex = active ? 0 : -1;
      });
      panes.forEach(p => p.classList.toggle("is-hidden", p.dataset.uiPane !== button.dataset.uiTab));
    };
    buttons.forEach((button, index) => {
      button.addEventListener("click", () => activate(button));
      button.addEventListener("keydown", event => {
        let next;
        if (event.key === "ArrowRight") next = (index + 1) % buttons.length;
        else if (event.key === "ArrowLeft") next = (index - 1 + buttons.length) % buttons.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = buttons.length - 1;
        else return;
        event.preventDefault();
        activate(buttons[next]);
        buttons[next].focus();
      });
    });
  });
  $("dlInventorySearch").addEventListener("input", filterDataInventory);

  const settings = $("advancedSettingsDrawer");
  const toggle = $("openAdvancedSettings");
  let snapshot = null;
  const closeSettings = apply => {
    if (apply) {
      const invalid = [...$("advBox").querySelectorAll("input, select")].find(el => el.willValidate && !el.checkValidity());
      if (invalid) { invalid.reportValidity(); return; }
      markPreviewStale();
    } else if (snapshot) {
      snapshot.controls.forEach(({el, value, checked}) => { el.value = value; el.checked = checked; });
      updateAdvSummary();
      updateOverviewHeaderPreview();
      if (state.result === snapshot.result) {
        state.resultSaved = snapshot.resultSaved;
        $("saveResultBtn").disabled = snapshot.saveDisabled;
        $("unsavedBadge").textContent = snapshot.badgeText;
        $("unsavedBadge").className = snapshot.badgeClass;
        $("emptyRunOverlay").classList.toggle("hidden", snapshot.overlayHidden);
      }
    }
    settings.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
    snapshot = null;
  };
  toggle.addEventListener("click", () => {
    if (!settings.hidden) { closeSettings(true); return; }
    snapshot = {
      controls: [...$("advBox").querySelectorAll("input, select")].map(el => ({el, value: el.value, checked: el.checked})),
      result: state.result, resultSaved: state.resultSaved, saveDisabled: $("saveResultBtn").disabled,
      badgeText: $("unsavedBadge").textContent, badgeClass: $("unsavedBadge").className,
      overlayHidden: $("emptyRunOverlay").classList.contains("hidden"),
    };
    settings.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
  });
  $("applyAdvancedSettings").addEventListener("click", () => closeSettings(true));
  ["cancelAdvancedSettings", "closeAdvancedSettings"].forEach(id => $(id).addEventListener("click", () => closeSettings(false)));
  settings.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); closeSettings(false); }
  });
}

/* ------------------------------------------------------------------ Analytics and settings */
const DISPLAY_FX_RATE = 85;
const usdFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const tradeNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 12 });
const calendarMoney = {
  INR: new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 }),
  USD: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }),
};
const analytics = { mode: "paper", month: new Date().toISOString().slice(0, 7), data: null, request: null, day: null, filtered: [] };
const diagnostics = { data: null, loading: false, testingTelegram: false };
let displayCurrency = "INR";

function displayAmount(value, signed = false) {
  if (!isNum(value)) return "—";
  if (displayCurrency === "INR") return inr(value, signed);
  const sign = value < 0 ? "−" : signed && value > 0 ? "+" : "";
  return sign + usdFormat.format(Math.abs(value) / DISPLAY_FX_RATE);
}

function renderTerminalEquity(value) {
  terminal.equity = value;
  const formatted = displayAmount(value);
  $("terminalAccountEquity").textContent = formatted;
  $("terminalHeaderEquity").textContent = formatted;
  $("terminalHeaderEquity").title = `Active account equity ${formatted}`;
}

function changeDisplayCurrency(currency) {
  displayCurrency = currency;
  $("terminalCurrencyInr").setAttribute("aria-pressed", String(currency === "INR"));
  $("terminalCurrencyUsd").setAttribute("aria-pressed", String(currency === "USD"));
  renderTerminalEquity(terminal.equity);
  if (analytics.data) renderAnalytics();
}

function renderAnalytics() {
  const data = analytics.data;
  $("analyticsNet").textContent = displayAmount(data?.net_pnl_inr, true);
  $("analyticsNet").classList.toggle("pos", data?.net_pnl_inr > 0);
  $("analyticsNet").classList.toggle("neg", data?.net_pnl_inr < 0);
  $("analyticsTotal").textContent = data ? `${nf0.format(data.total_trades)} closed trades` : "—";
  $("analyticsWinRate").textContent = data ? pct(data.win_rate_pct, false, 1) : "—";
  $("analyticsProfitFactor").textContent = data?.profit_factor === "inf" ? "∞" :
    isNum(data?.profit_factor) ? nf2.format(data.profit_factor) : "—";
  $("analyticsAvgWin").textContent = displayAmount(data?.avg_win_inr);
  $("analyticsAvgLoss").textContent = displayAmount(data?.avg_loss_inr);
  $("analyticsFees").textContent = displayAmount(data?.total_fees_inr);
  renderAnalyticsCalendar();
  renderAnalyticsTrades();
}

function calendarDayDetail(date) {
  const day = analytics.data?.calendar[date];
  const count = day?.trades || 0;
  const pnl = day ? displayAmount(day.net_pnl_inr, true) : displayAmount(0);
  return `${date} UTC · ${pnl} · ${count} ${count === 1 ? "trade" : "trades"}`;
}

function renderAnalyticsCalendar() {
  const calendar = $("analyticsCalendar");
  const data = analytics.data?.calendar;
  if (!data) {
    calendar.replaceChildren();
    $("analyticsDayDetail").textContent = "";
    return;
  }
  const dates = new Date(`${analytics.month}-01T00:00:00Z`);
  const monthEnd = new Date(dates);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1, 0);
  const highest = Math.max(1, ...Object.values(data).map(day => Math.abs(day.net_pnl_inr)));
  const cells = Array.from({ length: dates.getUTCDay() }, () => '<span aria-hidden="true"></span>');
  for (let day = 1; day <= monthEnd.getUTCDate(); day++) {
    const date = `${analytics.month}-${String(day).padStart(2, "0")}`;
    const entry = data[date];
    const pnl = entry?.net_pnl_inr || 0;
    const tone = pnl > 0 ? "profit" : pnl < 0 ? "loss" : "";
    const alpha = .08 + .29 * Math.abs(pnl) / highest;
    const amount = entry ? calendarMoney[displayCurrency].format(pnl / (displayCurrency === "USD" ? DISPLAY_FX_RATE : 1)) : "";
    const detail = esc(calendarDayDetail(date));
    cells.push(`<button type="button" class="pnl-day ${tone}" data-calendar-date="${date}" style="--pnl-intensity:${alpha.toFixed(3)}" title="${detail}" aria-label="${detail}" aria-pressed="${date === analytics.day}"><span>${day}</span><strong>${esc(amount)}</strong></button>`);
  }
  calendar.innerHTML = cells.join("");
  $("analyticsDayDetail").textContent = analytics.day ? calendarDayDetail(analytics.day) : "Select a day for exact PnL and trade count.";
}

function renderAnalyticsTrades() {
  const search = $("analyticsSearch").value.trim().toLowerCase();
  const pair = $("analyticsPair").value;
  const side = $("analyticsSide").value;
  const all = analytics.data?.trades || [];
  analytics.filtered = all.filter(trade => (!pair || pair === trade.symbol) && (!side || side === trade.side) &&
    (!search || [trade.symbol, trade.side, trade.strategy, trade.source, trade.reason, trade.entry_time, trade.exit_time]
      .some(value => String(value ?? "").toLowerCase().includes(search))));
  $("analyticsFeesHeading").textContent = `Fees (${displayCurrency})`;
  $("analyticsPnlHeading").textContent = `Net PnL (${displayCurrency})`;
  $("analyticsExport").disabled = !analytics.filtered.length;
  $("analyticsTradeCount").textContent = analytics.data ? `${nf0.format(analytics.filtered.length)} of ${nf0.format(all.length)} trades` : "";
  const num = value => isNum(value) ? tradeNumber.format(value) : "—";
  const stamp = value => value ? esc(value.replace("T", " ").slice(0, 19)) : "—";
  $("analyticsTradeRows").innerHTML = analytics.filtered.length ? analytics.filtered.map(trade =>
    `<tr>${td(stamp(trade.entry_time), "l mono")}${td(stamp(trade.exit_time), "l mono")}${td(esc(trade.symbol || "—"), "l")}${td(sideTag(trade.side || "—"), "l")}
    ${td(esc([trade.source, trade.strategy].filter(Boolean).join(" / ") || "—"), "l")}${td(num(trade.contracts))}
    ${td(num(trade.entry_price))}${td(num(trade.exit_price))}${td(esc(trade.reason || "—"), "l")}
    ${td(displayAmount(trade.fees_inr))}${td(displayAmount(trade.net_pnl_inr, true), cls(trade.net_pnl_inr))}</tr>`).join("") :
    `<tr><td class="l muted" colspan="11">${analytics.request ? "Loading trade history…" : !analytics.data ? "Trade history unavailable." : all.length ? "No trades match these filters." : "No closed trades in this journal."}</td></tr>`;
}

async function loadAnalytics() {
  analytics.request?.abort();
  const request = new AbortController();
  analytics.request = request;
  analytics.day = null;
  analytics.data = null;
  $("analyticsMonth").value = analytics.month;
  $("analyticsPrevMonth").disabled = analytics.month === "0001-01";
  $("analyticsNextMonth").disabled = analytics.month === "9999-12";
  $("analyticsPaper").setAttribute("aria-pressed", String(analytics.mode === "paper"));
  $("analyticsLive").setAttribute("aria-pressed", String(analytics.mode === "live"));
  const status = $("analyticsLoadStatus");
  status.textContent = "Loading journal…";
  status.classList.remove("neg");
  renderAnalytics();
  try {
    const query = new URLSearchParams({ mode: analytics.mode, month: analytics.month });
    const data = await api("/api/analytics/summary?" + query, { signal: request.signal });
    if (request.signal.aborted) return;
    analytics.data = data;
    const pairs = [...new Set(data.trades.map(trade => trade.symbol).filter(Boolean))].sort();
    setOptions($("analyticsPair"), [["", "All pairs"], ...pairs]);
    status.textContent = "";
  } catch (e) {
    if (request.signal.aborted) return;
    status.textContent = `Journal unavailable. ${e.message}`;
    status.classList.add("neg");
  } finally {
    if (!request.signal.aborted) {
      analytics.request = null;
      renderAnalytics();
    }
  }
}

function changeAnalyticsMonth(offset) {
  const date = new Date(`${analytics.month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  analytics.month = date.toISOString().slice(0, 7);
  loadAnalytics();
}

function exportAnalyticsCsv() {
  if (!analytics.filtered.length) return;
  const columns = [
    ["entry_time"], ["exit_time"], ["symbol"], ["side"], ["source"], ["strategy"], ["contracts"],
    ["entry_price", "entry_price_usd"], ["exit_price", "exit_price_usd"], ["reason"], ["fees_inr"], ["net_pnl_inr"],
  ];
  const cell = value => {
    if (value == null) return "";
    let text = String(value);
    if (typeof value === "string" && /^[\s]*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  };
  const lines = [columns.map(([field, heading]) => heading || field).join(","),
    ...analytics.filtered.map(trade => columns.map(([field]) => cell(trade[field])).join(","))];
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
  link.href = url;
  link.download = `delta-${analytics.mode}-executed-trades.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

async function loadDiagnostics() {
  if (diagnostics.loading) return;
  diagnostics.loading = true;
  const status = $("terminalDiagnosticsStatus");
  status.textContent = "Checking server settings…";
  status.classList.remove("neg");
  try {
    const data = await api("/api/settings/diagnostics");
    diagnostics.data = data;
    const flag = value => value ? "Enabled" : "Disabled";
    $("terminalRuntimeMode").textContent = String(data.mode).toUpperCase();
    $("terminalDashboardAuth").textContent = flag(data.dashboard_auth_enabled);
    $("terminalFxRate").textContent = isNum(data.fx_rate_inr) ? nf2.format(data.fx_rate_inr) : "—";
    $("terminalMaskedKey").textContent = data.api_key_masked || "Not configured";
    $("terminalLiveFlag").textContent = flag(data.live_trading_enabled);
    $("terminalAutoBotFlag").textContent = flag(data.auto_bot_live_enabled);
    $("terminalPublicIp").textContent = data.server_public_ipv4 || "Unavailable";
    $("terminalCopyIp").disabled = !data.server_public_ipv4;
    $("terminalTelegramFlag").textContent = data.telegram_configured ? "Configured" : "Not configured";
    $("terminalTestTelegram").disabled = !data.telegram_configured || diagnostics.testingTelegram;
    status.textContent = "";
  } catch (e) {
    status.textContent = `Diagnostics unavailable. ${e.message}`;
    status.classList.add("neg");
  } finally {
    diagnostics.loading = false;
  }
}

async function copyTerminalIp() {
  const ip = diagnostics.data?.server_public_ipv4;
  if (!ip) return;
  const result = $("terminalIpResult");
  try {
    const copied = navigator.clipboard && await navigator.clipboard.writeText(ip).then(() => true, () => false);
    if (!copied) {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents($("terminalPublicIp"));
      selection.removeAllRanges();
      selection.addRange(range);
      try {
        if (!document.execCommand("copy")) throw new Error("Clipboard unavailable");
      } finally {
        selection.removeAllRanges();
      }
    }
    result.className = "workspace-status pos";
    result.textContent = "IP copied.";
  } catch (_) {
    result.className = "workspace-status neg";
    result.textContent = "Copy was blocked. Select the address to copy it manually.";
  }
}

async function runTerminalDiagnostic(kind) {
  const telegram = kind === "telegram";
  const button = $(telegram ? "terminalTestTelegram" : "terminalTestApi");
  const result = $(telegram ? "terminalTelegramResult" : "terminalApiResult");
  if (button.disabled) return;
  if (telegram) diagnostics.testingTelegram = true;
  button.disabled = true;
  result.className = "workspace-status";
  result.textContent = telegram ? "Sending alert…" : "Checking wallet access…";
  try {
    const data = await api(`/api/settings/test_${kind}`, { method: "POST" });
    const latency = isNum(data.latency_ms) ? `${data.latency_ms} ms` : "";
    if (!data.ok) throw new Error([data.error || "Check failed.", latency].filter(Boolean).join(" · "));
    result.classList.add("pos");
    result.textContent = telegram ? "Test alert sent." : `Connected · ${latency}`;
  } catch (e) {
    result.classList.add("neg");
    result.textContent = e.message;
  } finally {
    if (telegram) diagnostics.testingTelegram = false;
    button.disabled = telegram && !diagnostics.data?.telegram_configured;
  }
}

function bindAnalyticsSettings() {
  const more = $("terminalMoreToggle");
  const menu = $("terminalMoreMenu");
  more.onclick = () => setMoreMenu(more.getAttribute("aria-expanded") !== "true");
  document.addEventListener("click", event => {
    if (!more.contains(event.target) && !menu.contains(event.target)) setMoreMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || more.getAttribute("aria-expanded") !== "true") return;
    setMoreMenu(false);
    more.focus();
  });
  $("terminalCurrencyInr").onclick = () => changeDisplayCurrency("INR");
  $("terminalCurrencyUsd").onclick = () => changeDisplayCurrency("USD");
  for (const mode of ["paper", "live"]) {
    $(mode === "paper" ? "analyticsPaper" : "analyticsLive").onclick = () => {
      if (analytics.mode === mode) return;
      analytics.mode = mode;
      $("analyticsPair").value = "";
      loadAnalytics();
    };
  }
  $("analyticsPrevMonth").onclick = () => changeAnalyticsMonth(-1);
  $("analyticsNextMonth").onclick = () => changeAnalyticsMonth(1);
  $("analyticsMonth").onchange = event => {
    if (!event.target.validity.valid || !event.target.value) {
      event.target.value = analytics.month;
      return;
    }
    analytics.month = event.target.value;
    loadAnalytics();
  };
  $("analyticsSearch").oninput = renderAnalyticsTrades;
  $("analyticsPair").onchange = renderAnalyticsTrades;
  $("analyticsSide").onchange = renderAnalyticsTrades;
  $("analyticsExport").onclick = exportAnalyticsCsv;
  $("analyticsCalendar").onclick = event => {
    const day = event.target.closest("[data-calendar-date]");
    if (!day) return;
    $("analyticsCalendar").querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
    day.setAttribute("aria-pressed", "true");
    analytics.day = day.dataset.calendarDate;
    $("analyticsDayDetail").textContent = calendarDayDetail(analytics.day);
  };
  $("terminalCopyIp").onclick = copyTerminalIp;
  $("terminalTestApi").onclick = () => runTerminalDiagnostic("api");
  $("terminalTestTelegram").onclick = () => runTerminalDiagnostic("telegram");
}

async function main() {
  bindTerminalShell();
  bindTerminalLayout();
  bindBot();
  bindManual();
  bindDataLab();
  bindStrategyLab();
  bindAnalyticsSettings();
  const applyHashView = () => {
    const h = (location.hash || "").replace(/^#\/?/, "");
    if (h === "research") showView("lab");
    else if (["bot", "manual", "data", "strategies", "lab", "analytics", "settings"].includes(h)) showView(h);
  };
  applyHashView();
  if (terminal.view !== "bot") refreshBotView();
  setInterval(() => {
    if (document.hidden || bot.busy) return;
    if (terminal.view === "bot") refreshBotView();
    else loadTerminalStatus();
  }, 5000);
  window.addEventListener("hashchange", applyHashView);
  if (!window.LightweightCharts) {
    toast("Could not load TradingView Lightweight Charts from unpkg.com — check your internet connection.", true);
    return;
  }
  initCharts();
  bind();
  try {
    await loadStatus();
  } catch (e) {
    toast(`Status failed: ${e.message}`, true);
  }
}

main();
