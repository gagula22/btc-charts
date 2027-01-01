/* גרפי ביטקוין / Bitcoin Charts — app.js
 * Loads data/*.json (refreshed every 15 min by GitHub Actions), the live BTC price
 * (Binance WebSocket → Binance REST → Coinbase), and draws every chart with
 * TradingView Lightweight Charts v4 (assets/vendor). Texts: assets/i18n.js + assets/texts-btc-*.js
 */
(function () {
  'use strict';

  const LW = window.LW_PX;
  const I = window.I18N;
  const TX = window.TX || {};
  const t = (k, v) => I.t(k, v);
  const pick = (p) => I.pick(p);

  const DAY = 86400;
  const GENESIS = Date.UTC(2009, 0, 3) / 1000;
  const HALVINGS = ['2012-11-28', '2016-07-09', '2020-05-11', '2024-04-20'].map(toT);
  const NEXT_HALVING_EST = toT('2028-04-15');
  const KEYS = window.BTC_BOOT.KEYS; // the list lives in assets/boot.js (loaded in <head>, starts the downloads early)
  const DATA_REFRESH_MS = 5 * 60 * 1000;
  const LIVE_CHART_THROTTLE_MS = 5000;
  const LIVE_FIG_MS = 30000; // Bitbo-style figures redraw with the live price every 30 s
  const CAT_ORDER = ['risk', 'cycles', 'projection', 'ma', 'indicators', 'onchain', 'mining', 'price', 'halving', 'pricedbtc', 'macro', 'etf', 'calc'];
  const UNAVAILABLE = { onchain: ['Reserve Risk'] };

  const COL = {
    price: '#F7931A', gold: '#B8862A', blue: '#2D5D8A', green: '#2F7D4F', red: '#A8322D', purple: '#6B4C9A',
    teal: '#2A7F7A', orange: '#C2410C', grey: '#A89A84', olive: '#7D7A2A', pink: '#B0477A', navy: '#1F3A5F'
  };
  const RAINBOW = ['#2E4A9E', '#2F7FBF', '#2FA37A', '#7DB743', '#E3C62E', '#F0A030', '#E8702A', '#D2402F', '#9E1F3A'];
  const RIBBON = ['#9E1F3A', '#D2402F', '#E8702A', '#F0A030', '#C9B22E', '#7DB743', '#2FA37A', '#2F7FBF'];

  const state = {
    raw: null, meta: null, d: null,
    live: { price: NaN, change: NaN, src: '', at: 0 },
    charts: [], liveSeries: [], legendRenders: [], builtFor: null, builtOnce: false, io: null, lastLiveChartUpdate: 0
  };

  // ---------- utils ----------
  function toT(iso) { return Date.parse(iso + 'T00:00:00Z') / 1000; }
  function todayT() { return Math.floor(Date.now() / 1000 / DAY) * DAY; }
  function fin(x) { return typeof x === 'number' && isFinite(x); }
  function contiguous(series) {
    if (!series || series.length < 2) return null;
    const t0 = series[0][0], t1 = series[series.length - 1][0];
    const n = Math.round((t1 - t0) / DAY) + 1;
    const v = new Array(n).fill(NaN);
    for (const [tt, x] of series) { const i = Math.round((tt - t0) / DAY); if (i >= 0 && i < n) v[i] = x; }
    for (let i = 1; i < n; i++) if (!fin(v[i])) v[i] = v[i - 1];
    return { t0, v };
  }
  function at(c, tt) { if (!c) return NaN; const i = Math.round((tt - c.t0) / DAY); return i >= 0 && i < c.v.length ? c.v[i] : NaN; }
  function tAt(c, i) { return c.t0 + i * DAY; }
  function lastT(c) { return c.t0 + (c.v.length - 1) * DAY; }
  function sma(v, w) {
    const out = new Array(v.length).fill(NaN); let s = 0, cnt = 0;
    for (let i = 0; i < v.length; i++) {
      if (!fin(v[i])) { s = 0; cnt = 0; continue; }
      s += v[i]; cnt++;
      if (cnt > w) { s -= v[i - w]; cnt--; }
      if (cnt === w) out[i] = s / w;
    }
    return out;
  }
  function ema(v, w) {
    const out = new Array(v.length).fill(NaN); const k = 2 / (w + 1); let e = NaN, cnt = 0, s = 0;
    for (let i = 0; i < v.length; i++) {
      if (!fin(v[i])) continue;
      if (cnt < w) { s += v[i]; cnt++; if (cnt === w) { e = s / w; out[i] = e; } continue; }
      e = v[i] * k + e * (1 - k); out[i] = e;
    }
    return out;
  }
  function rollStd(v, w) {
    const out = new Array(v.length).fill(NaN); let s = 0, q = 0, cnt = 0;
    for (let i = 0; i < v.length; i++) {
      const x = v[i]; if (!fin(x)) { s = 0; q = 0; cnt = 0; continue; }
      s += x; q += x * x; cnt++;
      if (cnt > w) { const y = v[i - w]; s -= y; q -= y * y; cnt--; }
      if (cnt === w) out[i] = Math.sqrt(Math.max(0, q / w - (s / w) * (s / w)));
    }
    return out;
  }
  function rsiArr(v, n = 14) {
    const o = new Array(v.length).fill(NaN); let g = 0, l = 0;
    for (let i = 1; i < v.length; i++) {
      const ch = v[i] - v[i - 1], up = Math.max(ch, 0), dn = Math.max(-ch, 0);
      if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; o[i] = 100 - 100 / (1 + g / (l || 1e-12)); } }
      else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = 100 - 100 / (1 + g / (l || 1e-12)); }
    }
    return o;
  }
  function pts(c, arr, from, to) {
    const out = []; if (!c || !arr) return out;
    const start = from ? Math.max(0, Math.round((from - c.t0) / DAY)) : 0;
    const end = to ? Math.min(arr.length - 1, Math.round((to - c.t0) / DAY)) : arr.length - 1;
    for (let i = start; i <= end; i++) { const x = arr[i]; if (fin(x)) out.push({ time: c.t0 + i * DAY, value: x }); }
    return out;
  }
  function pctFmt(x, d = 1) { return fin(x) ? (x >= 0 ? '+' : '') + (x * 100).toFixed(d) + '%' : '—'; }
  function usd(v) {
    if (!fin(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e12) return '$' + (v / 1e12).toFixed(2) + 'T';
    if (a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
    if (a >= 1e4) return '$' + (v / 1e3).toFixed(1) + 'K';
    if (a >= 100) return '$' + v.toFixed(0);
    if (a >= 1) return '$' + v.toFixed(2);
    return '$' + v.toPrecision(3);
  }
  function usdFull(v) { return fin(v) ? '$' + v.toLocaleString('en-US', { maximumFractionDigits: v < 10 ? 2 : 0 }) : '—'; }
  const num = (d) => (v) => (fin(v) ? v.toFixed(d) : '—');
  const pctv = (d) => (v) => (fin(v) ? v.toFixed(d) + '%' : '—');
  function big(v) {
    if (!fin(v)) return '—';
    const a = Math.abs(v);
    if (a >= 1e18) return (v / 1e18).toFixed(1) + 'E';
    if (a >= 1e15) return (v / 1e15).toFixed(1) + 'P';
    if (a >= 1e12) return (v / 1e12).toFixed(1) + 'T';
    if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(1) + 'K';
    return v.toFixed(2);
  }
  const btcFmt = (v) => (fin(v) ? (v >= 1 ? v.toFixed(3) : v >= 0.001 ? v.toFixed(5) : v.toExponential(2)) + ' ₿' : '—');
  function fmtDate(tt) {
    return new Intl.DateTimeFormat(I.lang === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(tt * 1000));
  }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // ---------- Binance funding-rate history (browser; GitHub's US runners are blocked from fapi) ----------
  const FUND = { data: null, p: null };
  function loadFunding() {
    if (FUND.p) return FUND.p;
    FUND.p = (async () => {
      const byDay = new Map(); let start = Date.parse('2022-05-01T00:00:00Z');
      for (let k = 0; k < 12; k++) {
        const r = await fetch('https://fapi.binance.com/fapi/v1/fundingRate?symbol=BTCUSDT&limit=1000&startTime=' + start);
        if (!r.ok) throw new Error('funding ' + r.status);
        const j = await r.json(); if (!j.length) break;
        j.forEach((x) => { const dd = Math.floor(x.fundingTime / 86400000) * DAY; const a = byDay.get(dd) || [0, 0]; a[0] += +x.fundingRate; a[1]++; byDay.set(dd, a); });
        start = j[j.length - 1].fundingTime + 1; if (j.length < 1000) break;
      }
      const ks = [...byDay.keys()].sort((a, b) => a - b);
      FUND.data = { x: ks, y: ks.map((k) => byDay.get(k)[0] / byDay.get(k)[1] * 100) };
      const h = location.hash; if (h === '#c-funding' || h === '#cat-indicators') route();
    })().catch((e) => { console.warn(e); setTimeout(() => { FUND.p = null; }, 60000); });
    return FUND.p;
  }

  // ---------- data ----------
  function bases() {
    const out = []; const h = location.hostname;
    if (h.endsWith('.github.io')) {
      const user = h.split('.')[0];
      const seg = location.pathname.split('/').filter(Boolean)[0];
      const repo = seg && !seg.includes('.') ? seg : h;
      out.push(`https://raw.githubusercontent.com/${user}/${repo}/main/data/`);
    }
    out.push('data/');
    return out;
  }
  async function fetchJSON(url) { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }
  async function loadData() {
    if (window.EMBEDDED_DATA) return window.EMBEDDED_DATA; // preview build
    const BOOT = window.BTC_BOOT;
    let lastErr;
    // first load: use the downloads boot.js started in <head>
    if (BOOT.pre) {
      const pre = BOOT.pre; BOOT.pre = null;
      try {
        const [meta, res] = await Promise.all([pre.meta, Promise.all(pre.files)]);
        if (!res[0]) throw new Error('price data missing at ' + pre.base);
        const raw = {}; KEYS.forEach((k, i) => { raw[k] = res[i]; });
        return { raw, meta };
      } catch (e) { lastErr = e; console.warn(e); }
    }
    for (const b of bases()) {
      try {
        const [meta, res] = await Promise.all([BOOT.getJSON(b + 'meta.json').catch(() => ({})), Promise.all(KEYS.map((k) => BOOT.getJSON(b + k + '.json').then((j) => j.series).catch(() => null)))]);
        if (!res[0]) throw new Error('price data missing at ' + b);
        const raw = {}; KEYS.forEach((k, i) => { raw[k] = res[i]; });
        return { raw, meta };
      } catch (e) { lastErr = e; console.warn(e); }
    }
    throw lastErr || new Error('no data');
  }

  // ---------- derived metrics ----------
  // ---------- Electric floor: electricity cost to mine one BTC (Bitbo "Electric Floor Cost" method) ----------
  // cost per BTC = network power × 24 h × $/kWh ÷ BTC mined per day. With hashrate implied from difficulty (144 blocks/day),
  // blocks cancel out: cost = difficulty·2^32·(J/TH)·24·$/kWh ÷ (86400·1e12·1000·block subsidy). Fees are left out.
  // Fleet efficiency (J/TH): the mix of machines actually running (GPUs 2011, FPGAs 2012, Avalon 2013, S1–S7 2014–15, S9 2016–18,
  // S17/S19 2019–21, S19 XP/S21 since 2022), calibrated against Bitbo's published series; the latest day is pinned at 21.55 J/TH.
  const EF_ANCHORS = [['2011-01-01', 450000], ['2011-10-01', 365000], ['2012-04-01', 102000], ['2013-01-01', 100000], ['2013-04-01', 61000], ['2013-07-01', 25600], ['2013-10-01', 11000],
    ['2014-01-01', 8000], ['2014-04-01', 5700], ['2014-07-01', 4350], ['2014-10-01', 1720], ['2015-01-01', 1330], ['2015-07-01', 700], ['2016-01-01', 520], ['2016-07-01', 372], ['2017-01-01', 214],
    ['2017-07-01', 157], ['2018-01-01', 113], ['2019-01-01', 113], ['2019-07-01', 104], ['2020-01-01', 82], ['2020-07-01', 72], ['2021-01-01', 57], ['2021-07-01', 47], ['2022-01-01', 40.5],
    ['2022-07-01', 38], ['2023-01-01', 32.5], ['2023-07-01', 31.5], ['2024-01-01', 29.2], ['2024-07-01', 27.6], ['2025-01-01', 26.5], ['2025-07-01', 23.2], ['2026-01-01', 23.4]].map(([a, b]) => [toT(a), b]);
  const EF_NOW = 21.55, EF_KWH = 0.05, EF_LOW = 0.02, EF_HIGH = 0.15;
  function efEff(tt, tLast) { // log-linear between anchors; from the last anchor to the latest day glide to 21.55
    const A = EF_ANCHORS.concat([[tLast, EF_NOW]]);
    if (tt <= A[0][0]) return A[0][1];
    for (let k = 1; k < A.length; k++) if (tt <= A[k][0]) { const f = (tt - A[k - 1][0]) / (A[k][0] - A[k - 1][0]); return Math.exp(Math.log(A[k - 1][1]) + f * (Math.log(A[k][1]) - Math.log(A[k - 1][1]))); }
    return EF_NOW;
  }
  function efSubsidy(tt) { let s0 = 50; HALVINGS.forEach((h, k) => { if (tt >= h) s0 = 50 / Math.pow(2, k + 1); }); return s0; }
  // returns {S (difficulty series), v (cost per BTC at kwh), eff (J/TH per day)}; jthNow / kwh = custom cost (fleet curve scaled so the latest day = jthNow)
  function efloor(Df, kwh, jthNow) {
    if (!Df || !Df.v.length) return null;
    const n = Df.v.length, tLast = tAt(Df, n - 1), sc = (jthNow || EF_NOW) / EF_NOW, avg = sma(Df.v.map((x) => (x > 0 ? x : NaN)), 7);
    const eff = Df.v.map((_, i) => efEff(tAt(Df, i), tLast) * sc);
    const v = avg.map((dd, i) => (fin(dd) && tAt(Df, i) >= toT('2011-01-01') ? dd * 4294967296 * eff[i] * 24 * (kwh || EF_KWH) / (86400 * 1e12 * 1000 * efSubsidy(tAt(Df, i))) : NaN));
    return { S: Df, v, eff };
  }

  function derive(raw) {
    const d = { c: {} };
    KEYS.forEach((k) => { d.c[k] = contiguous(raw[k]); });
    d.P = d.c.price;
    // NVT = market cap / on-chain tx volume; NVT Signal uses the 90-day average volume
    const MCn = d.c.market_cap, TVn = d.c.tx_volume_usd;
    if (MCn && TVn && !d.c.nvt) {
      const tv = MCn.v.map((_, i) => at(TVn, tAt(MCn, i))), tv90 = sma(tv, 90);
      d.c.nvt = { t0: MCn.t0, v: MCn.v.map((m, i) => (tv[i] > 0 ? m / tv[i] : NaN)) };
      d.c.nvts = { t0: MCn.t0, v: MCn.v.map((m, i) => (tv90[i] > 0 ? m / tv90[i] : NaN)) };
    }
    const tt = todayT();
    while (lastT(d.P) < tt) d.P.v.push(d.P.v[d.P.v.length - 1]);
    const v = d.P.v;
    d.end = lastT(d.P);
    const S = (w) => (d['sma' + w] = d['sma' + w] || sma(v, w));
    [20, 50, 111, 140, 200, 350, 365, 700, 730, 1400, 1460].forEach(S);
    d.ema147 = ema(v, 147);
    d.mayer = v.map((x, i) => x / d.sma200[i]);
    d.lr = v.map((x, i) => (i ? Math.log(x / v[i - 1]) : NaN));

    // power law
    const from = toT('2010-07-18');
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < v.length; i++) {
      const tm = tAt(d.P, i); if (tm < from || !(v[i] > 0)) continue;
      const x = Math.log10((tm - GENESIS) / DAY), y = Math.log10(v[i]);
      n++; sx += x; sy += y; sxx += x * x; sxy += x * y;
    }
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
    d.plFit = (tm) => Math.pow(10, a + b * Math.log10((tm - GENESIS) / DAY));
    d.plRes = v.map((x, i) => { const tm = tAt(d.P, i); return tm < from ? NaN : Math.log10(x) - Math.log10(d.plFit(tm)); });
    const res = d.plRes.filter(fin); d.plMin = Math.min(...res); d.plMax = Math.max(...res);
    d.pl = { a, b };

    // on-chain
    const M = d.c.mvrv, MC = d.c.market_cap, Sup = d.c.supply;
    if (M) { d.RP = M.v.map((m, i) => at(d.P, tAt(M, i)) / m); d.nupl = M.v.map((m) => 1 - 1 / m); }
    if (MC && M) {
      const z = new Array(MC.v.length).fill(NaN), rc = new Array(MC.v.length).fill(NaN), avgCap = new Array(MC.v.length).fill(NaN);
      let cnt = 0, mean = 0, m2 = 0, sum = 0;
      for (let i = 0; i < MC.v.length; i++) {
        const tm = tAt(MC, i), mc = MC.v[i], mv = at(M, tm);
        if (!(mc > 0)) continue;
        cnt++; sum += mc; const delta = mc - mean; mean += delta / cnt; m2 += delta * (mc - mean);
        avgCap[i] = sum / cnt;
        if (mv > 0) rc[i] = mc / mv;
        if (cnt < 365 || !(mv > 0)) continue;
        z[i] = (mc - mc / mv) / Math.sqrt(m2 / (cnt - 1));
      }
      d.Z = z; d.RC = rc; d.avgCap = avgCap; d.mcSd = Math.sqrt(m2 / Math.max(1, cnt - 1));
      if (Sup) {
        d.deltaPrice = MC.v.map((_, i) => { const s = at(Sup, tAt(MC, i)); return s > 0 && fin(rc[i]) ? (rc[i] - avgCap[i]) / s : NaN; });
        d.topPrice = MC.v.map((_, i) => { const s = at(Sup, tAt(MC, i)); return s > 0 ? avgCap[i] * 35 / s : NaN; });
      }
    }
    const HR = d.c.hash_rate, REV = d.c.miners_revenue;
    if (HR) { d.hr30 = sma(HR.v, 30); d.hr60 = sma(HR.v, 60); }
    if (REV) {
      const s365 = sma(REV.v, 365); d.puell = REV.v.map((x, i) => x / s365[i]);
      let cum = 0; d.thermo = REV.v.map((x) => (cum += x));
      if (MC) d.thermoMult = REV.v.map((_, i) => at(MC, tAt(REV, i)) / d.thermo[i]);
    }
    if (Sup) {
      d.flow = Sup.v.map((x, i) => (i >= 365 ? x - Sup.v[i - 365] : NaN));
      d.infl = Sup.v.map((x, i) => (fin(d.flow[i]) && x > 0 ? (d.flow[i] / x) * 100 : NaN));
      d.sf = Sup.v.map((x, i) => (d.flow[i] > 0 ? x / d.flow[i] : NaN));
      d.s2f = Sup.v.map((x, i) => (fin(d.sf[i]) ? Math.exp(14.6) * Math.pow(d.sf[i], 3.3) / x : NaN));
      d.issue30 = Sup.v.map((x, i) => (i >= 30 ? (x - Sup.v[i - 30]) / 30 : NaN));
    }
    // weekly / monthly closes
    d.weekly = { t: [], v: [] }; d.monthly = { t: [], v: [] };
    for (let i = 0; i < v.length; i++) {
      const tm = tAt(d.P, i); const dt = new Date(tm * 1000);
      if (dt.getUTCDay() === 0 || i === v.length - 1) { d.weekly.t.push(tm); d.weekly.v.push(v[i]); }
      const nx = new Date((tm + DAY) * 1000);
      if (nx.getUTCMonth() !== dt.getUTCMonth() || i === v.length - 1) { d.monthly.t.push(tm); d.monthly.v.push(v[i]); }
    }
    let ath = 0, athI = 0;
    d.ath = []; d.dd = []; d.daysAth = [];
    for (let i = 0; i < v.length; i++) { if (v[i] >= ath) { ath = v[i]; athI = i; } d.ath.push(ath); d.dd.push((v[i] / ath - 1) * 100); d.daysAth.push(i - athI); }
    return d;
  }

  // ---------- chart helpers (Plotly through assets/plotly-adapter.js) ----------
  function makeChart(container, o = {}) {
    const opts = {
      rightPriceScale: { mode: o.log ? LW.PriceScaleMode.Logarithmic : LW.PriceScaleMode.Normal },
      leftPriceScale: { visible: !!o.left, mode: o.leftLog ? LW.PriceScaleMode.Logarithmic : LW.PriceScaleMode.Normal },
      _thumb: !!state.thumbMode, _dayAxis: !!o.dayAxis, _logDays: !!o.logDays, _yLeft: !!o.yLeft, _lang: I.lang
    };
    const chart = LW.createChart(container, opts);
    chart._fmt = o.fmt || usd;
    if (!state.thumbMode) state.charts.push(chart);
    return chart;
  }
  function line(chart, data, color, o = {}) {
    const s = chart.addLineSeries({
      color, lineWidth: o.w || 2, priceScaleId: o.scale || 'right',
      lineStyle: o.dash ? LW.LineStyle.Dashed : LW.LineStyle.Solid,
      lastValueVisible: o.lastValue !== false,
      priceFormat: { type: 'custom', formatter: o.fmt || chart._fmt || usd, minMove: 0.000001 }
    });
    s.setData(data);
    return s;
  }
  function hline(series, price, color, title) {
    series.createPriceLine({ price, color, lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: true, title: title || '' });
  }
  // names the series (legend + hover + downloads) and the axis titles
  function legend(chart, legendEl, items) {
    items.forEach((it) => { it.s.title = it.name; if (it.fmt) it.s.fmt = it.fmt; });
    const titles = {};
    const onRight = items.filter((it) => (it.s.scale || 'right') === 'right');
    const onLeft = items.filter((it) => it.s.scale === 'left');
    if (onRight.some((it) => it.name === 'BTC' || it.name === t('priceName'))) titles.right = t('priceUsd');
    else if (onRight.length) titles.right = onRight[0].name;
    if (onLeft.length) titles.left = onLeft[0].name;
    chart.axisTitles = Object.assign(titles, chart.axisTitles || {});
    return () => {};
  }
  function priceLine(chart, d, from, o = {}) {
    const s = line(chart, pts(d.P, d.P.v, from), COL.price, Object.assign({ w: 1.6, fmt: usd }, o));
    if (!state.thumbMode) state.liveSeries.push(s);
    return s;
  }
  const N = (he, en) => [he, en]; // bilingual legend name

  // ---------- chart factories ----------
  // Generic chart. Like the reference site, an indicator without its own price line is drawn on the
  // left axis with the BTC price (log) on the right axis; cfg.overlay === false turns that off.
  function chart(cfg) {
    return (box, lg, d) => {
      if (cfg.need && cfg.need.some((k) => !(d[k] || d.c[k]))) return null;
      const overlay = !cfg.price && cfg.overlay !== false;
      const c = overlay ? makeChart(box, { log: true, fmt: cfg.fmt, left: true, leftLog: cfg.log }) : makeChart(box, { log: cfg.log, fmt: cfg.fmt, left: cfg.left, leftLog: cfg.leftLog, logDays: cfg.logDays, yLeft: cfg.yLeft });
      const items = [];
      let p = null;
      if (cfg.price) { p = priceLine(c, d, cfg.from, cfg.priceScale ? { scale: cfg.priceScale } : {}); items.push({ s: p, name: t('priceName'), color: COL.price, fmt: usd }); }
      let first = null, firstName = '', minT = Infinity;
      const LS = cfg.lines ? cfg.lines(d) : [];
      // live box input (assets/live.js): the named non-price lines of this chart and its levels
      if (!state.thumbMode) state.__liveInfo = { lines: LS.filter((L) => L && L.data && L.data.length > 1 && L.n !== null && L.scale !== 'price').map((L) => ({ name: pick(L.n), data: L.data, fmt: L.fmt })), levels: cfg.levels || [], price: !!cfg.price };
      LS.forEach((L) => {
        if (!L || !L.data || L.data.length < 2) return;
        const scale = L.scale === 'price' ? 'right' : overlay && (!L.scale || L.scale === 'right') ? 'left' : (L.scale || 'right');
        const s = L.base != null
          ? c.addBaselineSeries({ baseValue: L.base, priceScaleId: scale, priceFormat: { type: 'custom', formatter: L.fmt || c._fmt, minMove: 0.000001 } })
          : L.area
          ? c.addAreaSeries({ lineColor: L.c, topColor: L.top || 'rgba(0,0,0,0)', bottomColor: L.bottom || 'rgba(0,0,0,0)', lineWidth: L.w || 1.5, priceScaleId: scale, priceFormat: { type: 'custom', formatter: L.fmt || c._fmt, minMove: 0.000001 } })
          : L.hist
            ? c.addHistogramSeries({ color: L.c, priceScaleId: scale, lastValueVisible: false, priceFormat: { type: 'custom', formatter: L.fmt || c._fmt, minMove: 0.000001 } })
            : line(c, [], L.c, { w: L.w || 1.6, dash: L.dash, scale, fmt: L.fmt, lastValue: L.lastValue });
        s.setData(L.data);
        minT = Math.min(minT, L.data[0].time);
        if (L.scaleMargins) c.priceScale(L.scale).applyOptions({ scaleMargins: L.scaleMargins });
        if (L.markers) s.setMarkers(L.markers);
        if (L.n !== null) { const nm = pick(L.n); items.push({ s, name: nm, color: L.c, fmt: L.fmt || c._fmt }); if (!first) { first = s; firstName = nm; } }
        else if (!first) first = s;
      });
      if (!items.length) return null;
      if (cfg.levels && first) cfg.levels.forEach(([lv, col, label]) => hline(first, lv, col, label === '' ? ' ' : (label && label !== String(lv) ? label : firstName + ' = ' + lv)));
      if (cfg.markers && p) p.setMarkers(cfg.markers(d));
      if (overlay) { const ps = priceLine(c, d, fin(minT) ? minT : cfg.from); items.push({ s: ps, name: t('priceName'), color: COL.price, fmt: usd }); }
      legend(c, lg, items);
      return { chart: c, end: d.end };
    };
  }
  // BTC (right, log) against another series (left)
  const vsBtc = (key, name, fmt, from, leftLog) => chart({
    need: [key], price: true, log: true, left: true, leftLog, from,
    lines: (d) => [{ n: name, c: COL.blue, data: pts(d.c[key], d.c[key].v, from), scale: 'left', fmt: fmt || num(2), w: 1.4 }]
  });
  // asset priced in BTC
  const inBtc = (key, name, from) => chart({
    overlay: false, need: [key], log: true, fmt: btcFmt,
    lines: (d) => {
      const c = d.c[key]; const out = [];
      for (let tm = Math.max(c.t0, from || 0); tm <= lastT(c); tm += DAY) { const a = at(c, tm), p = at(d.P, tm); if (a > 0 && p > 0) out.push({ time: tm, value: a / p }); }
      return [{ n: name + '/BTC', c: COL.orange, data: out, fmt: btcFmt, w: 1.8 }];
    }
  });
  // rolling correlation of daily returns between BTC and an asset
  const corrWith = (key, name, W = 90) => chart({
    need: [key], fmt: num(2), levels: [[0, COL.grey, '0']],
    lines: (d) => {
      const c = d.c[key]; const days = [];
      for (let tm = Math.max(c.t0, toT('2013-01-01')); tm <= lastT(c); tm += DAY) { const wd = new Date(tm * 1000).getUTCDay(); if (wd !== 0 && wd !== 6) days.push(tm); }
      const rs = [];
      for (let i = 1; i < days.length; i++) {
        const a = at(c, days[i]) / at(c, days[i - 1]) - 1, b = at(d.P, days[i]) / at(d.P, days[i - 1]) - 1;
        if (fin(a) && fin(b) && a !== 0) rs.push([days[i], a, b]);
      }
      const out = [];
      for (let i = W; i < rs.length; i++) {
        let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
        for (let j = i - W + 1; j <= i; j++) { const [, a, b] = rs[j]; sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; }
        const r = (sab - sa * sb / W) / Math.sqrt((saa - sa * sa / W) * (sbb - sb * sb / W));
        if (fin(r)) out.push({ time: rs[i][0], value: r });
      }
      return [{ n: 'BTC/' + name, c: COL.teal, data: out, fmt: num(2) }];
    }
  });
  // ETF price + daily dollar volume
  const etf = (key, name) => chart({
    overlay: false, need: [key], fmt: usd,
    lines: (d) => {
      const vk = d.c[key + '_vol'];
      return [
        { n: name, c: COL.navy, data: pts(d.c[key], d.c[key].v), fmt: usd },
        vk ? { n: N('נפח $', '$ volume'), c: 'rgba(184,118,42,.55)', data: pts(vk, vk.v).filter((p) => p.value > 0), hist: true, scale: 'vol', fmt: usd, scaleMargins: { top: 0.7, bottom: 0 } } : null
      ];
    }
  });
  // daily metric with an optional moving average
  const metric = (key, name, fmt, maW, o = {}) => chart({
    need: [key], log: o.log, fmt,
    lines: (d) => {
      const c = d.c[key]; const vals = o.map ? c.v.map((x, i) => o.map(x, tAt(c, i), d)) : c.v;
      const from = o.from || toT('2011-01-01');
      const out = [{ n: name, c: maW ? 'rgba(43,33,22,.35)' : (o.color || COL.blue), data: pts(c, vals, from), fmt, w: maW ? 1 : 1.6, lastValue: !maW }];
      if (maW) out.push({ n: maW + 'D', c: o.color || COL.blue, data: pts(c, sma(vals, maW), from), fmt, w: 2 });
      return out;
    },
    levels: o.levels
  });
  // series computed on the price grid
  const onP = (d, f) => d.P.v.map((x, i) => f(x, i, tAt(d.P, i)));
  // sparse (weekly/monthly) series to points
  const sparse = (s, arr, from) => s.t.map((tm, i) => ({ time: tm, value: arr[i] })).filter((p) => fin(p.value) && (!from || p.time >= from));

  // ---------- chart specs ----------
  function specs(d) {
    const L = [];
    const add = (cat, id, build, o = {}) => L.push(Object.assign({ cat, id, build }, o));
    const F11 = toT('2011-01-01'), F12 = toT('2012-01-01'), F13 = toT('2013-01-01'), F15 = toT('2015-01-01'), F19 = toT('2019-01-01');
    const plGrid = (mult) => { const o = []; for (let tm = toT('2010-07-18'); tm <= d.end + 730 * DAY; tm += 3 * DAY) o.push({ time: tm, value: d.plFit(tm) * mult }); return o; };

    // ===== projection =====
    const plLong = (mult) => { const o = []; for (let tm = toT('2010-07-18'); tm <= toT('2036-12-31'); tm += 7 * DAY) o.push({ time: tm, value: d.plFit(tm) * mult }); return o; };
    add('projection', 'powerlaw', chart({ price: true, log: true, logDays: true, yLeft: true, from: toT('2010-07-18'), lines: () => [
      { n: N('התנגדות', 'Resistance'), c: '#9b1fb1', data: plLong(Math.pow(10, d.plMax)), w: 2 },
      { n: N('מודל', 'Model'), c: '#1a9a1a', data: plLong(1), w: 2 },
      { n: N('תמיכה', 'Support'), c: '#e01010', data: plLong(Math.pow(10, d.plMin)), w: 2 }] }));
    add('projection', 'plosc', chart({ fmt: num(2), levels: [[0, COL.grey], [0.8, COL.red, ''], [-0.8, COL.green, '']], lines: () => [
      { n: N('מתנד', 'Oscillator'), c: COL.purple, data: pts(d.P, d.plRes.map((r) => (fin(r) ? ((r - d.plMin) / (d.plMax - d.plMin)) * 2 - 1 : NaN)), F11), fmt: num(2), base: 0 }] }), { short: true });
    add('projection', 'rainbow', (box, lg) => {
      const c = makeChart(box, { log: true });
      const names = pick(I.UI.rainbowNames);
      const items = RAINBOW.map((col, j) => ({ s: line(c, plGrid(Math.pow(10, d.plMin + (d.plMax - d.plMin) * (j / (RAINBOW.length - 1)))), col, { w: 2.5, lastValue: false }), name: names[j], color: col }));
      const p = priceLine(c, d, toT('2010-07-18'), { w: 1.8 });
      legend(c, lg, [{ s: p, name: t('priceName'), color: COL.price }].concat(items));
      return { chart: c, end: d.end };
    }, { wide: true });
    add('projection', 's2f', chart({ need: ['s2f'], price: true, log: true, from: F11, lines: () => [{ n: 'S2F', c: COL.purple, data: pts(d.c.supply, d.s2f, F11) }] }));
    add('projection', 's2fratio', chart({ need: ['s2f'], log: true, fmt: num(2), levels: [[1, COL.grey, '1']], lines: () => [
      { n: N('מחיר / S2F', 'Price / S2F'), c: COL.purple, data: pts(d.P, onP(d, (x, i, tm) => x / at({ t0: d.c.supply.t0, v: d.s2f }, tm)), F12), fmt: num(2) }] }));
    const cycleRepeat = (cycles) => (box, lg) => {
      const c = makeChart(box, { log: true });
      const H = HALVINGS[HALVINGS.length - 1];
      const dNow = Math.round((d.end - H) / DAY), now = d.P.v[d.P.v.length - 1];
      const items = [{ s: priceLine(c, d, H - 500 * DAY), name: t('priceName'), color: COL.price }];
      cycles.forEach(([k, col]) => {
        const hk = HALVINGS[k], base = at(d.P, hk + dNow * DAY); if (!(base > 0)) return;
        const data = [];
        for (let dd = dNow; dd <= 1500; dd++) { const x = at(d.P, hk + dd * DAY); if (!(x > 0)) break; data.push({ time: H + dd * DAY, value: now * x / base }); }
        items.push({ s: line(c, data, col, { w: 1.6, dash: true }), name: t('like') + ' ' + new Date(hk * 1000).getUTCFullYear(), color: col });
      });
      legend(c, lg, items);
      return { chart: c, end: H + 1500 * DAY - 3 * 365 * DAY };
    };
    add('projection', 'cycle', cycleRepeat([[1, COL.blue], [2, COL.green]]), { defRange: '4Y' });
    add('projection', 'cycle2012', cycleRepeat([[0, COL.red]]), { defRange: '4Y' });
    add('projection', 'models', chart({ price: true, log: true, from: F12, lines: () => [
      { n: 'Power Law', c: COL.gold, data: plGrid(1).filter((p) => p.time >= F12) },
      d.s2f ? { n: 'S2F', c: COL.purple, data: pts(d.c.supply, d.s2f, F12), w: 1.3 } : null,
      d.RP ? { n: 'Realized', c: COL.teal, data: pts(d.c.mvrv, d.RP, F12), w: 1.3 } : null,
      { n: '200W MA', c: COL.red, data: pts(d.P, d.sma1400, F12), w: 1.3 }] }));
    add('projection', 'pltable', (box) => {
      const tb = el('table', 'table-plain');
      const h = tb.createTHead().insertRow();
      [t('date'), t('plSup'), t('plFair'), t('plRes')].forEach((x) => h.append(el('th', null, x)));
      const body = tb.createTBody(); const y0 = new Date(d.end * 1000).getUTCFullYear();
      for (let y = y0 + 1; y <= y0 + 10; y++) {
        const tm = toT(y + '-01-01'), f = d.plFit(tm); const tr = body.insertRow();
        tr.append(el('td', null, '1/1/' + y), el('td', 'n', usd(f * Math.pow(10, d.plMin))), el('td', 'n', usd(f)), el('td', 'n', usd(f * Math.pow(10, d.plMax))));
      }
      box.replaceChildren(tb); return { html: true };
    }, { html: true });

    // ===== moving averages =====
    add('ma', 'wma200', chart({ price: true, log: true, from: F11, lines: () => [{ n: '200W MA', c: COL.gold, data: pts(d.P, d.sma1400), w: 2 }] }));
    add('ma', 'wmagrowth', chart({ fmt: pctv(1), levels: [[0, COL.grey, '0']], lines: () => [
      { n: N('צמיחה חודשית', 'Monthly growth'), c: COL.gold, data: pts(d.P, d.sma1400.map((x, i) => (i >= 30 ? (x / d.sma1400[i - 30] - 1) * 100 : NaN)), F13), fmt: pctv(2), area: true, top: 'rgba(184,118,42,.35)', bottom: 'rgba(184,118,42,.02)' }] }), { short: true });
    add('ma', 'mayer', chart({ fmt: num(2), levels: [[0.8, COL.green], [2.4, COL.red], [1, COL.grey, '']], lines: () => [{ n: 'Mayer', c: COL.blue, data: pts(d.P, d.mayer, F11), fmt: num(2) }] }));
    add('ma', 'mayerbands', chart({ price: true, log: true, from: F12, lines: () => [
      { n: '200D ×0.8', c: COL.green, data: pts(d.P, d.sma200.map((x) => x * 0.8), F12), w: 1.3 },
      { n: '200D', c: COL.gold, data: pts(d.P, d.sma200, F12), w: 1.5 },
      { n: '200D ×2.4', c: COL.red, data: pts(d.P, d.sma200.map((x) => x * 2.4), F12), w: 1.3 }] }));
    add('ma', 'pi', chart({ price: true, log: true, from: F12, lines: () => [
      { n: '111D MA', c: COL.orange, data: pts(d.P, d.sma111, F12), w: 1.5 },
      { n: '350D MA ×2', c: COL.teal, data: pts(d.P, d.sma350.map((x) => x * 2), F12), w: 1.5 }],
      markers: () => { const m = []; for (let i = 1; i < d.P.v.length; i++) if (d.sma111[i] > 2 * d.sma350[i] && d.sma111[i - 1] <= 2 * d.sma350[i - 1]) m.push({ time: tAt(d.P, i), position: 'aboveBar', color: COL.red, shape: 'arrowDown', text: 'Pi' }); return m; } }));
    add('ma', 'ma2y', chart({ price: true, log: true, from: F12, lines: () => [
      { n: '2Y MA', c: COL.green, data: pts(d.P, d.sma730, F12) }, { n: '2Y MA ×5', c: COL.red, data: pts(d.P, d.sma730.map((x) => x * 5), F12) }] }));
    add('ma', 'golden', chart({ price: true, log: true, from: F12, lines: () => [[1, COL.green, '350D'], [1.6, COL.teal, '×1.6'], [2, COL.blue, '×2'], [3, COL.orange, '×3'], [5, COL.red, '×5']]
      .map(([m, c, n]) => ({ n, c, data: pts(d.P, d.sma350.map((x) => x * m), F12), w: 1.3, lastValue: false })) }));
    add('ma', 'bmsb', chart({ price: true, log: true, from: F13, lines: () => [
      { n: '20W SMA', c: COL.red, data: pts(d.P, d.sma140, F13), w: 1.5 }, { n: '21W EMA', c: COL.green, data: pts(d.P, d.ema147, F13), w: 1.5 }] }), { defRange: '4Y' });
    add('ma', 'goldencross', chart({ price: true, log: true, from: F13, lines: () => [
      { n: '50D', c: COL.gold, data: pts(d.P, d.sma50, F13), w: 1.4 }, { n: '200D', c: COL.blue, data: pts(d.P, d.sma200, F13), w: 1.4 }],
      markers: () => { const m = []; for (let i = 1; i < d.P.v.length; i++) { if (tAt(d.P, i) < F13) continue; const up = d.sma50[i] > d.sma200[i], was = d.sma50[i - 1] > d.sma200[i - 1]; if (fin(d.sma200[i - 1]) && up !== was) m.push({ time: tAt(d.P, i), position: up ? 'belowBar' : 'aboveBar', color: up ? COL.green : COL.red, shape: up ? 'arrowUp' : 'arrowDown', text: up ? 'GC' : 'DC' }); } return m; } }), { defRange: '4Y' });
    add('ma', 'wma100', chart({ price: true, log: true, from: F12, lines: () => [{ n: '100W MA', c: COL.purple, data: pts(d.P, d.sma700, F12) }, { n: '200W MA', c: COL.gold, data: pts(d.P, d.sma1400, F12), w: 1.3 }] }));
    add('ma', 'ma1y', chart({ price: true, log: true, from: F12, lines: () => [{ n: '1Y MA', c: COL.teal, data: pts(d.P, d.sma365, F12) }] }));
    add('ma', 'ma4y', chart({ log: true, fmt: num(2), levels: [[1, COL.grey, '1']], lines: () => [{ n: N('מחיר / ממוצע 4 שנים', 'Price / 4Y MA'), c: COL.olive, data: pts(d.P, onP(d, (x, i) => x / d.sma1460[i]), F13), fmt: num(2) }] }));
    add('ma', 'emaribbon', chart({ price: true, log: true, from: F15, lines: () => [20, 30, 50, 70, 100, 130, 160, 200].map((w, j) => ({ n: 'EMA' + w, c: RIBBON[j], data: pts(d.P, ema(d.P.v, w), F15), w: 1.1, lastValue: false })) }), { defRange: '4Y' });
    add('ma', 'madist', chart({ fmt: pctv(0), levels: [[0, COL.grey, '0']], lines: () => [
      { n: N('מול 50D', 'vs 50D'), c: COL.gold, data: pts(d.P, onP(d, (x, i) => (x / d.sma50[i] - 1) * 100), F13), fmt: pctv(1), w: 1.3 },
      { n: N('מול 200D', 'vs 200D'), c: COL.blue, data: pts(d.P, onP(d, (x, i) => (x / d.sma200[i] - 1) * 100), F13), fmt: pctv(1), w: 1.3 }] }), { defRange: '4Y' });

    // ===== indicators =====
    const rsiD = rsiArr(d.P.v), rsiW = rsiArr(d.weekly.v), rsiM = rsiArr(d.monthly.v);
    const rsiLv = [[70, COL.red, '70'], [30, COL.green, '30']];
    add('indicators', 'rsid', chart({ fmt: num(1), levels: rsiLv, lines: () => [{ n: 'RSI 14D', c: COL.teal, data: pts(d.P, rsiD, F15), fmt: num(1), w: 1.2 }] }), { short: true, defRange: '1Y' });
    add('indicators', 'rsiw', chart({ fmt: num(1), levels: rsiLv, lines: () => [{ n: 'RSI 14W', c: COL.teal, data: sparse(d.weekly, rsiW, F12), fmt: num(1) }] }), { short: true });
    add('indicators', 'rsim', chart({ fmt: num(1), levels: [[80, COL.red, '80'], [50, COL.grey, '50']], lines: () => [{ n: 'RSI 14M', c: COL.teal, data: sparse(d.monthly, rsiM, F12), fmt: num(1) }] }), { short: true });
    add('indicators', 'macdw', (box, lg) => {
      const w = d.weekly.v, e12 = ema(w, 12), e26 = ema(w, 26), macd = w.map((_, i) => e12[i] - e26[i]);
      const sig = ema(macd.map((x) => (fin(x) ? x : NaN)), 9); const histo = macd.map((x, i) => x - sig[i]);
      const c = makeChart(box, { fmt: usd });
      const h = c.addHistogramSeries({ priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'custom', formatter: usd, minMove: 0.01 } });
      h.setData(sparse(d.weekly, histo, F13).map((p) => ({ ...p, color: p.value >= 0 ? 'rgba(47,125,79,.55)' : 'rgba(168,50,45,.55)' })));
      const a = line(c, sparse(d.weekly, macd, F13), COL.blue, { w: 1.5 }); const b = line(c, sparse(d.weekly, sig, F13), COL.orange, { w: 1.5 });
      legend(c, lg, [{ s: a, name: 'MACD', color: COL.blue }, { s: b, name: N('סיגנל', 'Signal')[I.lang === 'he' ? 0 : 1], color: COL.orange }, { s: h, name: N('היסטוגרמה', 'Histogram')[I.lang === 'he' ? 0 : 1], color: COL.grey }]);
      return { chart: c, end: d.end };
    });
    add('indicators', 'stochrsi', chart({ fmt: num(0), levels: [[80, COL.red, '80'], [20, COL.green, '20']], lines: () => {
      const k = new Array(rsiD.length).fill(NaN);
      for (let i = 13; i < rsiD.length; i++) { let lo = Infinity, hi = -Infinity; for (let j = i - 13; j <= i; j++) { if (!fin(rsiD[j])) { lo = NaN; break; } lo = Math.min(lo, rsiD[j]); hi = Math.max(hi, rsiD[j]); } if (fin(lo)) k[i] = hi > lo ? (rsiD[i] - lo) / (hi - lo) * 100 : 50; }
      const K = sma(k, 3), D3 = sma(K, 3);
      return [{ n: '%K', c: COL.blue, data: pts(d.P, K, F15), fmt: num(0), w: 1.2 }, { n: '%D', c: COL.orange, data: pts(d.P, D3, F15), fmt: num(0), w: 1.2 }];
    } }), { short: true, defRange: '1Y' });
    const sd20 = rollStd(d.P.v, 20);
    add('indicators', 'boll', chart({ price: true, log: true, from: F15, lines: () => [
      { n: N('עליון', 'Upper'), c: COL.red, data: pts(d.P, d.sma20.map((m, i) => m + 2 * sd20[i]), F15), w: 1.1 },
      { n: 'SMA20', c: COL.gold, data: pts(d.P, d.sma20, F15), w: 1.1 },
      { n: N('תחתון', 'Lower'), c: COL.green, data: pts(d.P, d.sma20.map((m, i) => m - 2 * sd20[i]), F15), w: 1.1 }] }), { defRange: '1Y' });
    add('indicators', 'bbw', chart({ fmt: pctv(1), lines: () => [{ n: 'BBW', c: COL.purple, data: pts(d.P, d.sma20.map((m, i) => (4 * sd20[i] / m) * 100), F13), fmt: pctv(1), w: 1.2 }] }), { short: true });
    const sdR30 = rollStd(d.lr, 30), sdR365 = rollStd(d.lr, 365);
    add('indicators', 'vol30', chart({ fmt: pctv(0), lines: () => [{ n: N('תנודתיות 30 יום', '30D volatility'), c: COL.red, data: pts(d.P, sdR30.map((s) => s * Math.sqrt(365) * 100), F12), fmt: pctv(0), w: 1.2 }] }), { short: true });
    add('indicators', 'vol365', chart({ fmt: pctv(0), lines: () => [{ n: N('תנודתיות שנתית', '1Y volatility'), c: COL.red, data: pts(d.P, sdR365.map((s) => s * Math.sqrt(365) * 100), F12), fmt: pctv(0) }] }), { short: true });
    const mR365 = sma(d.lr, 365);
    add('indicators', 'sharpe', chart({ fmt: num(2), levels: [[0, COL.grey, '0'], [1, COL.green, '1']], lines: () => [{ n: 'Sharpe 1Y', c: COL.blue, data: pts(d.P, mR365.map((m, i) => (m * 365) / (sdR365[i] * Math.sqrt(365))), F12), fmt: num(2) }] }), { short: true });
    add('indicators', 'sortino', chart({ fmt: num(2), levels: [[0, COL.grey, '0']], lines: () => {
      const neg = d.lr.map((x) => (fin(x) ? Math.min(x, 0) : NaN)); const dsd = sma(neg.map((x) => x * x), 365).map(Math.sqrt);
      return [{ n: 'Sortino 1Y', c: COL.teal, data: pts(d.P, mR365.map((m, i) => (m * 365) / (dsd[i] * Math.sqrt(365))), F12), fmt: num(2) }];
    } }), { short: true });
    add('indicators', 'roi1y', chart({ fmt: pctv(0), levels: [[0, COL.grey, '0']], lines: () => [{ n: 'ROI 1Y', c: COL.gold, data: pts(d.P, onP(d, (x, i) => (i >= 365 ? (x / d.P.v[i - 365] - 1) * 100 : NaN)), F12), fmt: pctv(0), area: true, top: 'rgba(184,118,42,.3)', bottom: 'rgba(184,118,42,.02)' }] }));
    add('indicators', 'cagr4y', chart({ fmt: pctv(0), levels: [[0, COL.grey, '0']], lines: () => [{ n: 'CAGR 4Y', c: COL.green, data: pts(d.P, onP(d, (x, i) => (i >= 1460 ? (Math.pow(x / d.P.v[i - 1460], 1 / 4) - 1) * 100 : NaN)), F15), fmt: pctv(0) }] }), { short: true });
    const sd365p = rollStd(d.P.v, 365);
    add('indicators', 'zprice', chart({ fmt: num(2), levels: [[0, COL.grey, '0'], [2, COL.red, '2'], [-1, COL.green, '-1']], lines: () => [{ n: 'Z 1Y', c: COL.purple, data: pts(d.P, onP(d, (x, i) => (x - d.sma365[i]) / sd365p[i]), F12), fmt: num(2), w: 1.2 }] }), { short: true });

    // ===== on-chain =====
    const has = (k) => !!d.c[k];
    add('onchain', 'realized', chart({ need: ['RP'], price: true, log: true, from: F11, lines: () => [{ n: 'Realized', c: COL.teal, data: pts(d.c.mvrv, d.RP, F11) }] }));
    add('onchain', 'rcap', chart({ need: ['RC'], log: true, lines: () => [
      { n: N('שווי שוק', 'Market cap'), c: COL.price, data: pts(d.c.market_cap, d.c.market_cap.v, F11), w: 1.4 },
      { n: N('שווי ממומש', 'Realized cap'), c: COL.teal, data: pts(d.c.market_cap, d.RC, F11) }] }));
    add('onchain', 'mvrv', chart({ need: ['mvrv'], fmt: num(2), levels: [[1, COL.grey]], lines: () => [
      { n: 'MVRV', c: COL.green, data: pts(d.c.mvrv, d.c.mvrv.v, F11), fmt: num(2), base: 1 },
      d.RP ? { n: 'Realized Price', c: '#5b6b8c', data: pts(d.c.mvrv, d.RP, F11), scale: 'price', fmt: usd, w: 1.2 } : null] }));
    add('onchain', 'mvrvz', chart({ need: ['Z'], fmt: num(2), levels: [[0, COL.green], [7, COL.red]], lines: () => [{ n: 'MVRV Z-Score', c: COL.purple, data: pts(d.c.market_cap, d.Z), fmt: num(2), base: 0 }] }));
    add('onchain', 'nupl', chart({ need: ['nupl'], fmt: num(2), levels: [[0, COL.red, '0'], [0.25, COL.orange, '0.25'], [0.5, COL.green, '0.5'], [0.75, COL.blue, '0.75']], lines: () => [
      { n: 'NUPL', c: COL.navy, data: pts(d.c.mvrv, d.nupl, F11), fmt: num(3), base: 0 }] }));
    add('onchain', 'mvrvbands', chart({ need: ['RP'], price: true, log: true, from: F11, lines: () => [[1, COL.green, 'RP ×1'], [2, COL.gold, 'RP ×2'], [3.5, COL.red, 'RP ×3.5']]
      .map(([m, c, n]) => ({ n, c, data: pts(d.c.mvrv, d.RP.map((x) => x * m), F11), w: 1.3 })) }));
    add('onchain', 'deltatop', chart({ need: ['deltaPrice'], price: true, log: true, from: F12, lines: () => [
      { n: 'Delta', c: COL.green, data: pts(d.c.market_cap, d.deltaPrice, F12).filter((p) => p.value > 0) },
      { n: 'Top', c: COL.red, data: pts(d.c.market_cap, d.topPrice, F12) }] }));
    add('onchain', 'thermocap', chart({ need: ['thermo', 'market_cap'], log: true, lines: () => [
      { n: N('שווי שוק', 'Market cap'), c: COL.price, data: pts(d.c.market_cap, d.c.market_cap.v, F11), w: 1.3 },
      { n: 'Thermocap', c: COL.orange, data: pts(d.c.miners_revenue, d.thermo, F11) }] }));
    add('onchain', 'thermomult', chart({ need: ['thermoMult'], log: true, fmt: num(1), levels: [[8, COL.green, '8'], [32, COL.red, '32']], lines: () => [{ n: N('מכפיל', 'Multiple'), c: COL.orange, data: pts(d.c.miners_revenue, d.thermoMult, F12), fmt: num(1) }] }));
    add('onchain', 'nvt', metric('nvt', 'NVT', num(1), 30, { log: true }));
    add('onchain', 'nvts', metric('nvts', 'NVT Signal', num(1), 0, { log: true, color: COL.purple }));
    add('onchain', 'ntx', metric('n_tx', N('טרנזקציות ביום', 'Transactions / day'), big, 30, { color: COL.blue }));
    add('onchain', 'addresses', metric('addresses', N('כתובות פעילות', 'Active addresses'), big, 30, { color: COL.teal }));
    add('onchain', 'txvol', metric('tx_volume_usd', N('נפח טרנזקציות', 'Tx volume'), usd, 30, { log: true, color: COL.gold }));
    add('onchain', 'avgtx', metric('tx_volume_usd', N('ערך טרנזקציה ממוצע', 'Avg tx value'), usd, 30, { log: true, color: COL.olive, map: (x, tm) => x / at(d.c.n_tx, tm) }), { need: ['n_tx'] });
    add('onchain', 'costtx', metric('cost_per_tx', N('עלות לטרנזקציה', 'Cost per tx'), usd, 30, { log: true, color: COL.red }));
    add('onchain', 'utxo', metric('utxo', 'UTXO', big, 0, { color: COL.navy }));
    add('onchain', 'blocksize', metric('block_size', N('גודל בלוק (MB)', 'Block size (MB)'), num(2), 30, { color: COL.grey }));
    add('onchain', 'metcalfe', chart({ need: ['addresses', 'market_cap'], log: true, lines: () => {
      const A = sma(d.c.addresses.v, 30); let sx = 0, sy = 0, n2 = 0; const pairs = [];
      A.forEach((a, i) => { const tm = tAt(d.c.addresses, i); const mc = at(d.c.market_cap, tm); if (a > 0 && mc > 0 && tm >= F12) { const x = Math.log(a * a), y = Math.log(mc); pairs.push([tm, a]); sx += x; sy += y; n2++; } });
      const k = Math.exp((sy - sx) / Math.max(1, n2));
      return [{ n: N('שווי שוק', 'Market cap'), c: COL.price, data: pts(d.c.market_cap, d.c.market_cap.v, F12), w: 1.3 },
        { n: "Metcalfe", c: COL.blue, data: pairs.map(([tm, a]) => ({ time: tm, value: k * a * a })) }];
    } }));
    add('onchain', 'tradevol', metric('trade_volume', N('נפח מסחר בבורסות', 'Exchange volume'), usd, 30, { log: true, color: COL.navy }));

    // ===== mining =====
    add('mining', 'hash', chart({ need: ['hash_rate'], log: true, fmt: (v) => big(v * 1e12) + 'H/s', lines: () => {
      const HR = d.c.hash_rate; const m = []; let below = 0;
      for (let i = 1; i < HR.v.length; i++) { if (!fin(d.hr60[i])) continue; if (d.hr30[i] < d.hr60[i]) below++; else { if (below >= 10 && tAt(HR, i) >= F12) m.push({ time: tAt(HR, i), position: 'belowBar', color: COL.green, shape: 'arrowUp', text: '' }); below = 0; } }
      return [{ n: 'Hash rate', c: 'rgba(43,33,22,.35)', data: pts(HR, HR.v, F12), w: 1, lastValue: false },
        { n: '30D', c: COL.orange, data: pts(HR, d.hr30, F12), markers: m }, { n: '60D', c: COL.blue, data: pts(HR, d.hr60, F12) }];
    } }));
    add('mining', 'puell', chart({ need: ['puell'], fmt: num(2), levels: [[0.5, COL.green], [4, COL.red]], lines: () => [{ n: 'Puell', c: COL.olive, data: pts(d.c.miners_revenue, d.puell, toT('2011-06-01')), fmt: num(2) }] }));
    add('mining', 'revenue', metric('miners_revenue', N('הכנסות כורים', 'Miner revenue'), usd, 30, { log: true, color: COL.gold }));
    add('mining', 'revbtc', metric('miners_revenue', N('הכנסות ב-BTC ליום', 'Revenue in BTC / day'), num(0), 30, { color: COL.orange, map: (x, tm) => x / at(d.P, tm) }));
    add('mining', 'difficulty', metric('difficulty', N('קושי', 'Difficulty'), big, 0, { log: true, color: COL.navy }));
    add('mining', 'diffribbon', chart({ need: ['difficulty'], log: true, fmt: big, lines: () => [9, 14, 25, 40, 60, 90, 128, 200].map((w, j) => ({ n: 'SMA' + w, c: RIBBON[j], data: pts(d.c.difficulty, sma(d.c.difficulty.v, w), F13), w: 1.1, lastValue: false })) }), { defRange: '4Y' });
    add('mining', 'hashprice', metric('miners_revenue', N('Hash price ($ ל-PH/s ליום)', 'Hash price ($ per PH/s per day)'), usd, 30, { log: true, color: COL.teal, map: (x, tm) => x / (at(d.c.hash_rate, tm) / 1000) }), { need: ['hash_rate'] });
    add('mining', 'fees', metric('fees_usd', N('עמלות ביום', 'Fees per day'), usd, 30, { log: true, color: COL.red }));
    add('mining', 'feeshare', metric('fees_usd', N('נתח העמלות מההכנסה', 'Fee share of revenue'), pctv(1), 30, { color: COL.purple, map: (x, tm) => x / at(d.c.miners_revenue, tm) * 100 }), { need: ['miners_revenue'] });
    add('mining', 'feepertx', metric('fees_usd', N('עמלה ממוצעת לטרנזקציה', 'Average fee per tx'), usd, 30, { log: true, color: COL.orange, map: (x, tm) => x / at(d.c.n_tx, tm) }), { need: ['n_tx'] });
    add('mining', 'security', metric('miners_revenue', N('תקציב אבטחה שנתי (% משווי השוק)', 'Annual security budget (% of market cap)'), pctv(2), 30, { log: true, color: COL.navy, map: (x, tm) => x * 365 / at(d.c.market_cap, tm) * 100 }), { need: ['market_cap'] });

    // ===== price =====
    add('price', 'history', chart({ price: true, log: true, from: toT('2010-07-18'), lines: () => [{ n: 'ATH', c: 'rgba(184,118,42,.7)', data: pts(d.P, d.ath, toT('2010-07-18')), dash: true, w: 1 }],
      markers: () => HALVINGS.map((h) => ({ time: h, position: 'belowBar', color: COL.gold, shape: 'circle', text: 'Halving' })) }), { wide: true });
    add('price', 'candles', (box, lg) => {
      const c = makeChart(box, { log: true });
      const s = c.addCandlestickSeries({ upColor: COL.green, downColor: COL.red, borderUpColor: COL.green, borderDownColor: COL.red, wickUpColor: COL.green, wickDownColor: COL.red, priceFormat: { type: 'custom', formatter: usd, minMove: 0.01 } });
      const data = []; let cur = null;
      for (let i = 0; i < d.P.v.length; i++) {
        const tm = tAt(d.P, i), x = d.P.v[i]; if (tm < F12) continue;
        const wk = tm - ((new Date(tm * 1000).getUTCDay() + 6) % 7) * DAY;
        if (!cur || cur.time !== wk) { if (cur) data.push(cur); cur = { time: wk, open: x, high: x, low: x, close: x }; }
        else { cur.high = Math.max(cur.high, x); cur.low = Math.min(cur.low, x); cur.close = x; }
      }
      if (cur) data.push(cur);
      s.setData(data);
      legend(c, lg, [{ s, name: 'BTC 1W', color: COL.price }]);
      if (!state.thumbMode) state.candleSeries = { s, last: cur };
      return { chart: c, end: d.end };
    }, { defRange: '4Y' });
    add('price', 'drawdown', chart({ fmt: pctv(1), lines: () => [{ n: 'Drawdown', c: COL.red, data: pts(d.P, d.dd, F11), fmt: pctv(1), area: true, top: 'rgba(168,50,45,.05)', bottom: 'rgba(168,50,45,.35)' }] }), { short: true });
    add('price', 'daysath', chart({ fmt: num(0), lines: () => [{ n: N('ימים מאז השיא', 'Days since ATH'), c: COL.navy, data: pts(d.P, d.daysAth, F11), fmt: num(0), area: true, top: 'rgba(31,58,95,.3)', bottom: 'rgba(31,58,95,.02)' }] }), { short: true });
    add('price', 'returns', (box) => { if (state.thumbMode) box.replaceChildren(monthlyHeat(d)); else returnsView(box, d); return { html: true }; }, { wide: true, html: true });
    add('price', 'yearly', (box) => {
      const rows = []; const yrs = {};
      d.monthly.t.forEach((tm, i) => { const y = new Date(tm * 1000).getUTCFullYear(); yrs[y] = d.monthly.v[i]; });
      const ys = Object.keys(yrs).map(Number).sort();
      for (let k = 1; k < ys.length; k++) if (ys[k] >= 2011) rows.push([String(ys[k]), yrs[ys[k]] / yrs[ys[k - 1]] - 1]);
      box.replaceChildren(barList(rows.reverse(), (x) => pctFmt(x, 0), 3)); return { html: true };
    }, { html: true });
    add('price', 'weekday', (box) => {
      const sum = new Array(7).fill(0), cnt = new Array(7).fill(0);
      for (let i = 1; i < d.P.v.length; i++) { const tm = tAt(d.P, i); if (tm < F15) continue; const r = d.P.v[i] / d.P.v[i - 1] - 1; if (!fin(r)) continue; const wd = new Date(tm * 1000).getUTCDay(); sum[wd] += r; cnt[wd]++; }
      const names = pick(I.UI.weekdays);
      box.replaceChildren(barList(names.map((n, i) => [n, cnt[i] ? sum[i] / cnt[i] : NaN]), (x) => pctFmt(x, 2), 0.006)); return { html: true };
    }, { html: true });
    add('price', 'perf', (box) => {
      const now = d.P.v[d.P.v.length - 1]; const tb = el('table', 'table-plain');
      const h = tb.createTHead().insertRow(); [t('period'), t('change')].forEach((x) => h.append(el('th', null, x)));
      const body = tb.createTBody();
      [[1, '24h'], [7, '7D'], [30, '30D'], [90, '90D'], [182, '6M'], [365, '1Y'], [730, '2Y'], [1460, '4Y'], [3650, '10Y']].forEach(([n, lbl]) => {
        const i = d.P.v.length - 1 - n; if (i < 0) return; const r = now / d.P.v[i] - 1; const tr = body.insertRow();
        const td = el('td', 'n', pctFmt(r, 1)); td.style.color = r >= 0 ? 'var(--ok)' : 'var(--bad)'; tr.append(el('td', null, lbl), td);
      });
      box.replaceChildren(tb); state.perfBox = box; return { html: true };
    }, { html: true });

    // ===== halving & supply =====
    add('halving', 'supply', chart({ overlay: false, need: ['supply'], left: true, lines: () => [
      { n: N('היצע (BTC)', 'Supply (BTC)'), c: COL.gold, data: pts(d.c.supply, d.c.supply.v), scale: 'left', fmt: big },
      { n: N('אינפלציה', 'Inflation'), c: COL.red, data: pts(d.c.supply, d.infl, toT('2010-06-01')), fmt: pctv(2) }] }));
    add('halving', 'halvingprog', (box, lg) => {
      const c = makeChart(box, { log: true, dayAxis: true, fmt: (v) => (fin(v) ? '×' + (v >= 10 ? v.toFixed(0) : v.toFixed(2)) : '—') });
      const cols = [COL.grey, COL.blue, COL.green, COL.gold]; const items = [];
      HALVINGS.forEach((h, k) => {
        const stop = k + 1 < HALVINGS.length ? HALVINGS[k + 1] : d.end, base = at(d.P, h); if (!(base > 0)) return;
        const data = []; for (let tm = h; tm <= stop; tm += DAY) { const x = at(d.P, tm); if (x > 0) data.push({ time: (Math.round((tm - h) / DAY) + 1) * DAY, value: x / base }); }
        items.push({ s: line(c, data, cols[k], { w: k === HALVINGS.length - 1 ? 2.6 : 1.6 }), name: String(new Date(h * 1000).getUTCFullYear()), color: cols[k] });
      });
      legend(c, lg, items, true);
      return { chart: c, end: null };
    }, { wide: true, ranges: false });
    add('halving', 'halvingtable', (box) => {
      const tb = el('table', 'table-plain');
      const h = tb.createTHead().insertRow(); [t('halvingNo'), t('date'), t('reward'), t('priceAt'), t('cycleHigh'), t('daysToHigh'), t('cycleLow')].forEach((x) => h.append(el('th', null, x)));
      const body = tb.createTBody();
      HALVINGS.concat([NEXT_HALVING_EST]).forEach((hh, k) => {
        const tr = body.insertRow(); const est = k === HALVINGS.length;
        const stop = k + 1 < HALVINGS.length ? HALVINGS[k + 1] : d.end;
        let hi = 0, hiT = hh, lo = Infinity;
        if (!est) { for (let tm = hh; tm <= stop; tm += DAY) { const x = at(d.P, tm); if (x > hi) { hi = x; hiT = tm; } } for (let tm = hiT; tm <= stop; tm += DAY) { const x = at(d.P, tm); if (x < lo) lo = x; } }
        tr.append(el('td', null, String(k + 1)), el('td', null, fmtDate(hh) + (est ? ' ' + t('estimated') : '')), el('td', 'n', (50 / Math.pow(2, k + 1)) + ' ₿'),
          el('td', 'n', est ? '—' : usd(at(d.P, hh))), el('td', 'n', est ? '—' : usd(hi)), el('td', 'n', est ? '—' : String(Math.round((hiT - hh) / DAY))), el('td', 'n', est || !fin(lo) ? '—' : usd(lo)));
      });
      box.replaceChildren(tb); return { html: true };
    }, { html: true, wide: true });
    add('halving', 'issuance', metric('supply', N('מטבעות חדשים ביום', 'New coins per day'), num(0), 0, { color: COL.gold, map: (x, tm) => at({ t0: d.c.supply.t0, v: d.issue30 }, tm) }));
    add('halving', 'sfratio', chart({ need: ['sf'], log: true, fmt: num(1), lines: () => [{ n: 'Stock-to-Flow', c: COL.purple, data: pts(d.c.supply, d.sf, F11), fmt: num(1) }] }));
    add('halving', 'schedule', (box, lg) => {
      const c = makeChart(box, { fmt: big }); const data = []; let s = 0; let tm = GENESIS;
      for (let era = 0; era < 33; era++) { const rew = 50 / Math.pow(2, era); for (let blk = 0; blk < 210000; blk += 1050) { s += rew * 1050; tm += 1050 * 600; if (blk % 10500 === 0) data.push({ time: Math.floor(tm / DAY) * DAY, value: s }); } }
      const dedup = []; data.forEach((p) => { if (!dedup.length || p.time > dedup[dedup.length - 1].time) dedup.push(p); });
      const sr = line(c, dedup, COL.gold, { fmt: big });
      legend(c, lg, [{ s: sr, name: pick(N('היצע צפוי (BTC)', 'Projected supply (BTC)')), color: COL.gold, fmt: big }]);
      return { chart: c, end: null };
    }, { ranges: false });

    // ===== priced in BTC =====
    add('pricedbtc', 'btcgold', chart({ overlay: false, need: ['gold'], log: true, fmt: (v) => (fin(v) ? v.toFixed(v < 10 ? 2 : 1) + ' oz' : '—'), lines: () => {
      const out = []; for (let i = 0; i < d.P.v.length; i++) { const tm = tAt(d.P, i); if (tm < F11) continue; const g = at(d.c.gold, tm); if (g > 0) out.push({ time: tm, value: d.P.v[i] / g }); }
      return [{ n: 'BTC/Gold', c: COL.gold, data: out }];
    } }));
    [['silver', N('כסף', 'Silver'), F13], ['spx', 'S&P 500', F13], ['ndx', 'Nasdaq', F13], ['dji', 'Dow Jones', F13], ['aapl', 'Apple', F13], ['tsla', 'Tesla', F13],
      ['nvda', 'Nvidia', F13], ['msft', 'Microsoft', F13], ['amzn', 'Amazon', F13], ['googl', 'Alphabet', F15], ['meta_stock', 'Meta', F13],
      ['mstr', 'MSTR', F19], ['coin', 'Coinbase', toT('2021-04-14')], ['mara', 'MARA', F19], ['riot', 'RIOT', F19], ['oil', N('נפט', 'Oil'), F13]]
      .forEach(([k, name, from]) => add('pricedbtc', k + 'btc', inBtc(k, pick(name), from)));

    // ===== macro =====
    add('macro', 'dxy', vsBtc('dxy', 'DXY', num(1), F13), { defRange: '4Y' });
    add('macro', 'assets', chart({ overlay: false, log: true, fmt: num(0), lines: () => {
      const base = toT('2015-01-02');
      const mk = (c, col, n) => { if (!c) return null; const b0 = at(c, base); const data = []; for (let tm = base; tm <= lastT(c); tm += DAY) { const x = at(c, tm); if (x > 0) data.push({ time: tm, value: x / b0 * 100 }); } return { n, c: col, data, fmt: num(0), w: 1.6 }; };
      return [mk(d.P, COL.gold, 'BTC'), mk(d.c.spx, COL.blue, 'S&P 500'), mk(d.c.ndx, COL.purple, 'Nasdaq'), mk(d.c.gold, COL.olive, N('זהב', 'Gold'))];
    } }));
    add('macro', 'corrspx', corrWith('spx', 'S&P 500'), { short: true });
    add('macro', 'corrndx', corrWith('ndx', 'Nasdaq'), { short: true });
    add('macro', 'corrgold', corrWith('gold', N('זהב', 'Gold')[I.lang === 'he' ? 0 : 1]), { short: true });
    add('macro', 'ndx', vsBtc('ndx', 'Nasdaq', big, F13, true));
    add('macro', 'tnx', vsBtc('tnx', N('תשואת אג"ח 10 שנים', '10Y yield'), pctv(2), F13), { defRange: '4Y' });
    add('macro', 'vix', vsBtc('vix', 'VIX', num(1), F13), { defRange: '4Y' });
    add('macro', 'oil', vsBtc('oil', N('נפט', 'Oil'), usd, F13), { defRange: '4Y' });
    add('macro', 'eurusd', vsBtc('eurusd', 'EUR/USD', num(4), F13), { defRange: '4Y' });
    add('macro', 'rut', vsBtc('rut', 'Russell 2000', big, F13));
    add('macro', 'tlt', vsBtc('tlt', 'TLT', usd, F13), { defRange: '4Y' });
    add('macro', 'coppergold', chart({ need: ['copper', 'gold'], price: true, log: true, left: true, from: F13, lines: () => {
      const out = []; for (let tm = F13; tm <= lastT(d.c.copper); tm += DAY) { const cu = at(d.c.copper, tm), g = at(d.c.gold, tm); if (cu > 0 && g > 0) out.push({ time: tm, value: cu / g * 1000 }); }
      return [{ n: N('נחושת/זהב ×1000', 'Copper/Gold ×1000'), c: COL.orange, data: out, scale: 'left', fmt: num(2), w: 1.4 }];
    } }), { defRange: '4Y' });

    // ===== ETFs =====
    add('etf', 'etfvolume', chart({ overlay: false, need: ['ibit_vol'], fmt: usd, lines: () => {
      const keys = ['ibit_vol', 'fbtc_vol', 'gbtc_vol', 'arkb_vol'].filter((k) => d.c[k]);
      const start = Math.min(...keys.map((k) => d.c[k].t0)), end = Math.max(...keys.map((k) => lastT(d.c[k])));
      const out = []; for (let tm = start; tm <= end; tm += DAY) { const wd = new Date(tm * 1000).getUTCDay(); if (wd === 0 || wd === 6) continue; let s = 0; keys.forEach((k) => { const raw = state.rawMap[k]; const x = raw && raw.get(tm); if (x > 0) s += x; }); if (s > 0) out.push({ time: tm, value: s }); }
      return [{ n: N('נפח מסחר כולל', 'Total volume'), c: 'rgba(31,58,95,.7)', data: out, hist: true, fmt: usd }, { n: '20D', c: COL.gold, data: (() => { const v = out.map((p) => p.value); const m = sma(v, 20); return out.map((p, i) => ({ time: p.time, value: m[i] })).filter((p) => fin(p.value)); })(), fmt: usd }];
    } }), { wide: true });
    [['ibit', 'IBIT (BlackRock)'], ['fbtc', 'FBTC (Fidelity)'], ['gbtc', 'GBTC (Grayscale)'], ['arkb', 'TBIT (21shares)']].forEach(([k, n]) => add('etf', k, etf(k, n)));

    // ===== calculators =====
    add('calc', 'dca', (box) => dcaCalc(box, d), { wide: true, html: true });
    add('calc', 'roicalc', (box) => roiCalc(box, d), { html: true });
    add('calc', 'plcalc', (box) => plCalc(box, d), { html: true });
    // ===================================================================================
    // Bitbo-identical charts. Trace types, colours, axes, legend positions, reference lines
    // and annotations copied from charts.bitbo.io (Plotly layouts read 2026-11-30); only the
    // background is white. Each override replaces the generic chart of the same id.
    // ===================================================================================
    const nm = (he, en) => (I.lang === 'he' ? he : en);
    const isoD = (tm) => new Date(tm * 1000).toISOString().slice(0, 10);
    const HALV_ALL = HALVINGS.concat(['2028-04-14', '2032-04-18', '2036-04-22'].map(toT));
    const daysToHalving = (tm) => { for (const h of HALV_ALL) if (h > tm) return Math.round((h - tm) / DAY); return 0; };
    const HALV_CS = [[0, '#0000ff'], [0.33, '#00ff00'], [0.66, '#ffff00'], [1, '#ff0000']];
    const RSI_CS = [[0, '#ff0000'], [0.4, '#ff0000'], [0.6, '#ffff00'], [1, '#00ff00']];
    const DEF = ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd'];
    const USD_T = nm('דולר', 'USD'), PRICE_T = nm('מחיר (דולר)', 'Price (USD)');
    const ser = (c, arr, from, to) => {
      const x = [], y = []; if (!c || !arr) return { x, y };
      const s = from ? Math.max(0, Math.round((from - c.t0) / DAY)) : 0;
      const e = to ? Math.min(arr.length - 1, Math.round((to - c.t0) / DAY)) : arr.length - 1;
      for (let i = s; i <= e; i++) { const v = arr[i]; if (fin(v)) { x.push(c.t0 + i * DAY); y.push(v); } }
      return { x, y };
    };
    const sp = (c, from, to) => ser(c, c && c.v, from, to);
    const mapS = (s, f) => { const x = [], y = []; s.x.forEach((tm, i) => { const v = f(s.y[i], tm, i); if (fin(v)) { x.push(tm); y.push(v); } }); return { x, y }; };
    const ln = (name, s, color, o = {}) => Object.assign({ type: 'scatter', mode: 'lines', name, x: s.x, y: s.y, line: { color, width: o.w || 1.5, dash: o.dash } },
      o.y2 ? { yaxis: 'y2' } : {}, o.y3 ? { yaxis: 'y3' } : {}, o.hide ? { visible: 'legendonly' } : {}, o.ht ? { hovertemplate: o.ht } : {}, o.extra || {});
    const priceHT = '$%{y:,.2f}';
    const halvMarkers = (name, s, size, o = {}) => Object.assign({
      type: 'scatter', mode: 'markers', name, x: s.x, y: s.y, hovertemplate: priceHT,
      marker: { color: s.x.map(daysToHalving), colorscale: HALV_CS, cmin: 0, cmax: 1400, size, colorbar: { title: { text: nm('ימים עד ההאלווינג הבא', 'Days until next halving'), side: 'right' }, thickness: 10 } }
    }, o);
    const vline = (tm, color, dash, width = 1, opacity) => Object.assign({ type: 'line', xref: 'x', yref: 'paper', x0: isoD(tm), x1: isoD(tm), y0: 0, y1: 1, line: { color, width, dash } }, opacity ? { opacity } : {});
    const hline = (y, color, dash, yref = 'y', width = 1) => ({ type: 'line', xref: 'paper', x0: 0, x1: 1, yref, y0: y, y1: y, line: { color, width, dash } });
    const halvLines = (y = 0.95, color = 'grey') => ({
      shapes: HALVINGS.map((h) => vline(h, color, 'dot', 1.5)),
      annotations: HALVINGS.map((h) => ({ x: isoD(h), y, xref: 'x', yref: 'paper', text: nm('האלווינג', 'Halving') }))
    });
    const logAx = (title, o = {}) => Object.assign({ type: 'log', title: { text: title }, tickformat: ',.2~f', nticks: 10 }, o);
    const linAx = (title, o = {}) => Object.assign({ type: 'linear', title: { text: title }, nticks: 10 }, o);
    const y2 = (ax) => Object.assign({ overlaying: 'y', side: 'right', showgrid: false }, ax);
    const xDate = (o = {}) => Object.assign({ type: 'date', nticks: 20, showgrid: true }, o);
    const legendBelow = { orientation: 'h', x: 0.5, xanchor: 'center', y: -0.12, yanchor: 'top' };
    const figure = (build, o = {}) => (box) => {
      let f = null;
      try { f = build(); } catch (e) { console.error('bitbo', e); f = null; }
      if (!f || !f.traces || !f.traces.some((t) => (t.x && t.x.length) || t.z)) return null;
      const c = LW.createFigure(box, { thumb: !!state.thumbMode, lang: I.lang });
      c.set(f);
      // live price: the open chart is rebuilt from the updated price array (zoom is kept via uirevision)
      if (!state.thumbMode) { c.rebuild = () => { let g = null; try { g = build(); } catch (_) { g = null; } if (g) { c.set(g); c.render(); } }; state.charts.push(c); }
      return { chart: c, end: f.xNum ? 0 : (f.end || d.end) };
    };
    const ov = (id, build, opts) => { const s = L.find((x) => x.id === id); if (s) { s.build = figure(build); delete s.html; Object.assign(s, opts || {}); } };
    const P = d.P, end = d.end;
    // extended supply (actual + issuance schedule) for S2F and inflation projections
    const supX = (() => {
      const Sp = d.c.supply; if (!Sp) return null;
      const v = Sp.v.slice(); let s = v[v.length - 1];
      for (let tm = lastT(Sp) + DAY; tm <= toT('2041-01-01'); tm += DAY) { const era = HALV_ALL.filter((h) => h <= tm).length; s = Math.min(21e6, s + 144 * 50 / Math.pow(2, era)); v.push(s); }
      return { t0: Sp.t0, v };
    })();
    // price = e^a · SF^b, SF = supply / yearly flow over W days. a/b fitted to Bitbo's own S2F lines
    // (charts.bitbo.io/stock-to-flow, 34 dates 2011-2026, error ~6%).
    const S2F_AB = { 463: [-1.8273, 3.0727], 10: [-1.8412, 3.0769] };
    const s2fModel = (W) => (supX ? supX.v.map((x, i) => { if (i < W) return NaN; const flow = (x - supX.v[i - W]) * 365 / W; const [a, b] = S2F_AB[W]; return flow > 0 ? Math.exp(a) * Math.pow(x / flow, b) : NaN; }) : null);
    // expanding average: before n days exist, average all days so far (Bitbo starts long MAs this way); optional start date
    const expAvg = (n, fromT) => { const v = P.v, i0 = fromT ? Math.max(0, Math.round((fromT - P.t0) / DAY)) : 0, out = new Array(v.length).fill(NaN); let s = 0;
      for (let i = i0; i < v.length; i++) { s += v[i]; if (i - i0 >= n) s -= v[i - n]; out[i] = s / Math.min(i - i0 + 1, n); } return out; };
    // Bitbo's Long Term Power Law (charts.bitbo.io/long-term-power-law): x = days since 2009-01-01 (+1), log10 fits
    const LTPL = { fit: [-17.017, 5.8456], sup: [-17.4514, 5.8418], res: [-13.368, 5.0298] };
    const ltplDay = (tm) => (tm - Date.UTC(2009, 0, 1) / 1000) / DAY + 1;
    const ltpl = (k, tm) => Math.pow(10, LTPL[k][0] + LTPL[k][1] * Math.log10(ltplDay(tm)));
    const s2f463 = s2fModel(463), s2f10 = s2fModel(10);
    d.s2f463 = s2f463; d.supX = supX; // used by the home-page cards
    const corrSeries = (key, W) => {
      // Bitbo (charts.bitbo.io/equities-correlation): Pearson correlation of the two PRICE series over the last W trading days
      const r = rawS(key, toT('2011-01-01')); if (r.x.length < W) return { x: [], y: [] };
      const a = r.y, b = r.x.map((tm) => at(P, tm)), x = [], y = [];
      for (let i = 0; i < a.length; i++) {
        const j0 = Math.max(0, i - W + 1), n = i - j0 + 1; if (n < 2) continue;
        let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
        for (let j = j0; j <= i; j++) { sa += a[j]; sb += b[j]; saa += a[j] * a[j]; sbb += b[j] * b[j]; sab += a[j] * b[j]; }
        const c = (sab - sa * sb / n) / Math.sqrt((saa - sa * sa / n) * (sbb - sb * sb / n));
        if (fin(c)) { x.push(r.x[i]); y.push(c); }
      }
      return { x, y };
    };

    // ----- projection -----
    ov('plosc', () => {
      // Bitbo (charts.bitbo.io/power-law-oscillator): log10 deviation of price from a power-law fit of ALL
      // history up to that day (re-fitted daily), and the running median of that oscillator.
      const v = P.v, osc = new Array(v.length).fill(NaN); let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
      for (let i = 0; i < v.length; i++) {
        if (!(v[i] > 0)) continue; const x = Math.log10((tAt(P, i) - GENESIS) / DAY), y = Math.log10(v[i]);
        n++; sx += x; sy += y; sxx += x * x; sxy += x * y;
        if (n > 30) { const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n; osc[i] = y - (a + b * x); }
      }
      const o = ser(P, osc, toT('2011-01-03')), sorted = [], med = [];
      o.y.forEach((val) => { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < val) lo = m + 1; else hi = m; } sorted.splice(lo, 0, val);
        const k = sorted.length; med.push(k % 2 ? sorted[(k - 1) / 2] : (sorted[k / 2 - 1] + sorted[k / 2]) / 2); });
      return { traces: [
        ln(nm('מתנד', 'Oscillator'), o, '#775ECF', { w: 2, ht: '%{y:.2f}' }),
        ln(nm('מחיר בדולר', 'USD price'), sp(P, toT('2011-01-03')), '#00F294', { w: 2, y2: true, ht: priceHT }),
        ln(nm('חציון', 'Median'), { x: o.x, y: med }, '#f29000', { w: 2, ht: '%{y:.3f}' })],
      layout: { legend: { x: 0.98, y: 0.1 }, yaxis: linAx(nm('מתנד', 'USD oscillator'), { tickformat: ',.2f', nticks: 20, range: [-0.9, 1.04] }),
        yaxis2: y2({ type: 'log', title: { text: nm('מחיר בדולר', 'USD price') }, tickformat: ',.0f' }), xaxis: xDate() } };
    });
    // Rainbow: two source versions. Bitbo = Power Law Rainbow (bands fitted to charts.bitbo.io/power-law-rainbow,
    // regression & support are exact power laws); CoinCodex = classic log-regression rainbow (lines fitted to
    // coincodex.com/bitcoin-rainbow-chart data: log10(p) = a + b·ln(days since 2009-07-03), error < 1%).
    ov('rainbow', () => {
      const spec = L.find((x) => x.id === 'rainbow');
      const v = curVariant(spec);
      const grid = (from, to, step = 3) => { const g = []; for (let tm = from; tm <= to; tm += step * DAY) g.push(tm); return g; };
      const ld = (tm) => Math.log10((tm - GENESIS) / DAY);
      if (v.key === 'coincodex') {
        const O = Date.UTC(2009, 6, 3, 12) / 1000;
        const L10 = [[-15.533983, 2.290896], [-15.032574, 2.248927], [-14.531166, 2.206959], [-14.029757, 2.16499], [-13.528348, 2.123021], [-13.026939, 2.081052], [-12.52553, 2.039083], [-12.024121, 1.997114], [-11.522713, 1.955145], [-11.021304, 1.913176]];
        const names = [nm('כחול', 'Blue'), nm('תכלת', 'Light Blue'), nm('ירוק', 'Green'), nm('ירוק בהיר', 'Light Green'), nm('צהוב', 'Yellow'), nm('כתום בהיר', 'Light Orange'), nm('כתום כהה', 'Dark Orange'), nm('אדום', 'Red'), nm('אדום כהה', 'Dark Red')];
        const cols = ['#3f7fb5', '#5fb0b4', '#5cb85c', '#a8d26a', '#f2d64b', '#f4b04b', '#ef7a35', '#e2412b', '#b3121e'];
        const g = grid(toT('2010-07-17'), toT('2031-12-31'));
        const line = (k) => ({ x: g, y: g.map((tm) => Math.pow(10, L10[k][0] + L10[k][1] * Math.log((tm - O) / DAY))) });
        const tr = [ln('', line(0), cols[0], { w: 0.5, extra: { showlegend: false, hoverinfo: 'skip' } })];
        for (let k = 1; k < L10.length; k++) tr.push(ln(names[k - 1], line(k), cols[k - 1], { w: 0.5, ht: priceHT, extra: { fill: 'tonexty', fillcolor: cols[k - 1] } }));
        tr.push(ln(nm('מחיר', 'Price'), sp(P, toT('2010-07-17')), '#111111', { w: 1.6, ht: priceHT }));
        return { traces: tr, layout: { legend: { x: 0.99, y: 0.05, traceorder: 'reversed' }, yaxis: logAx(USD_T), xaxis: xDate() }, end: toT('2031-12-31') };
      }
      const Q = { Low: [-42.7344051, 18.8848209, -1.665895418, '2012-09-24'], Purple: [-24.55880112, 9.670401613, -0.4892625052, '2011-09-25'], Blue: [-10.40825994, 2.511421063, 0.4247153653, '2011-01-01'],
        Green: [-1.720462935, -1.731389223, 0.9491455467, '2011-01-01'], Yellow: [3.694966781, -4.242473845, 1.24401693, '2011-01-01'], Orange: [7.286244485, -5.806633671, 1.415596372, '2011-01-01'], Red: [9.76577013, -6.805647993, 1.515049347, '2011-01-01'] };
      const he = { Low: 'תחתית', Purple: 'סגול', Blue: 'כחול', Green: 'ירוק', Yellow: 'צהוב', Orange: 'כתום', Red: 'אדום' };
      const cols = { Low: '#b868f5', Purple: '#b868f5', Blue: '#0000ff', Green: '#00c800', Yellow: '#e6d200', Orange: '#ffa500', Red: '#ff0000' };
      const end30 = toT('2030-12-31');
      const tr = Object.entries(Q).map(([k, c], j) => { const g = grid(toT(c[3]), end30, 1); return ln(nm(he[k], k), { x: g, y: g.map((tm) => { const x = ld(tm); return Math.pow(10, c[0] + c[1] * x + c[2] * x * x); }) }, cols[k], { w: 1, ht: priceHT, extra: j ? { fill: 'tonexty' } : {} }); });
      const g = grid(toT('2011-01-01'), end30, 1);
      tr.push(ln(nm('מחיר', 'Price'), sp(P, F11), '#ffffff', { w: 1, ht: priceHT }));
      tr.push(ln(nm('קו רגרסיית חוק החזקה', 'Power Law Regression Line'), { x: g, y: g.map((tm) => Math.pow(10, -16.9903 + 5.83862 * ld(tm))) }, '#FF5733', { w: 1, ht: priceHT }));
      tr.push(ln(nm('תמיכת חוק החזקה', 'Power Law Support'), { x: g, y: g.map((tm) => Math.pow(10, -17.44214 + 5.83912 * ld(tm))) }, 'red', { hide: true, ht: priceHT }));
      return { traces: tr, layout: { legend: { x: 0.99, y: 0.05 }, yaxis: logAx(USD_T, { range: [Math.log10(5), Math.log10(3e6)] }), xaxis: xDate({ range: ['2012-09-01', '2030-12-31'] }) }, end: end30 };
    }, { variants: [{ key: 'bitbo', label: 'Bitbo (Power Law Rainbow)', url: 'https://charts.bitbo.io/power-law-rainbow/' }, { key: 'coincodex', label: 'CoinCodex (Rainbow Chart)', url: 'https://coincodex.com/bitcoin-rainbow-chart/' }] });
    ov('s2f', () => {
      if (!s2f463) return null;
      const m463 = ser(supX, s2f463, toT('2010-01-01'), toT('2030-01-01')), m10 = ser(supX, s2f10, toT('2010-01-01'), end);
      const price = sp(P, toT('2010-07-18'));
      const mult = mapS(price, (p, tm) => p / at({ t0: supX.t0, v: s2f463 }, tm));
      return { traces: [
        { type: 'scatter', mode: 'markers', name: nm('מכפיל S2F', 'S2F Multiple'), x: mult.x, y: mult.y, yaxis: 'y2', marker: { color: mult.y.map((v) => (v < 1 ? 'green' : 'red')), size: 3 }, hovertemplate: '%{y:.2f}x<extra></extra>' },
        ln('Stock/Flow 10 ' + nm('ימים', 'days'), m10, '#00F294', { w: 2, hide: true, ht: priceHT }),
        ln('Stock/Flow 463 ' + nm('ימים', 'days'), m463, '#F2A900', { w: 2, ht: priceHT }),
        halvMarkers(nm('מחיר סוף יום', 'Price end of day'), price, 5)],
      layout: { legend: legendBelow, yaxis: logAx(USD_T, { tickformat: ',.2f' }), yaxis2: { type: 'log', overlaying: 'y', showgrid: false, showticklabels: false, range: [-1.5, 8], zeroline: false },
        xaxis: xDate({ range: ['2009-12-20', '2030-01-01'] }) }, end: toT('2030-01-01') };
    });
    ov('s2fratio', () => {
      if (!s2f463) return null;
      const price = sp(P, F11);
      const h = halvLines(0.99, '#51a8d1');
      return { traces: [
        ln('Multiple 10d S/F', mapS(price, (p, tm) => p / at({ t0: supX.t0, v: s2f10 }, tm)), DEF[0], { w: 1, ht: '%{y:.2f}' }),
        ln('Multiple 463 S/F', mapS(price, (p, tm) => p / at({ t0: supX.t0, v: s2f463 }, tm)), DEF[1], { w: 1, ht: '%{y:.2f}' })],
      layout: { legend: { x: 0.98, y: 0.9 }, yaxis: { type: 'log', nticks: 4, title: { text: nm('מכפיל', 'multiple') } }, xaxis: xDate({ title: { text: nm('חודש', 'Month') } }),
        shapes: [hline(1, '#0f0', 'dashdot')].concat(h.shapes.map((s) => Object.assign(s, { line: { color: '#51a8d1', width: 1, dash: 'dot' } }))), annotations: h.annotations } };
    });
    const cycleFig = (k) => () => {
      const H = HALVINGS[HALVINGS.length - 1], hk = HALVINGS[k];
      const nowI = P.v.length - 1, now = P.v[nowI], dNow = Math.round((end - H) / DAY);
      const base = at(P, hk + dNow * DAY); if (!(base > 0)) return null;
      const lastDay = toT('2030-11-10');
      const comb = P.v.slice();
      for (let tm = end + DAY; tm <= lastDay; tm += DAY) { const x = at(P, hk + Math.round((tm - H) / DAY) * DAY); comb.push(x > 0 ? now * x / base : NaN); }
      for (let i = 1; i < comb.length; i++) if (!fin(comb[i])) comb[i] = comb[i - 1];
      // diminishing-returns version (2026-12-02): every move of the old cycle is shrunk in log terms by
      // f = ln(this cycle's halving-to-peak multiple) / ln(the reference cycle's halving-to-peak multiple)
      const pkMult = (j) => { const h0 = HALVINGS[j], h1 = j + 1 < HALVINGS.length ? HALVINGS[j + 1] : end, p0 = at(P, h0); let pk = 0; for (let tm = h0; tm <= h1; tm += DAY) { const v = at(P, tm); if (v > pk) pk = v; } return pk / p0; };
      const mRef = pkMult(k), mCur = pkMult(HALVINGS.length - 1), f = Math.max(0.05, Math.min(1, Math.log(mCur) / Math.log(mRef)));
      const combD = P.v.slice(); for (let tm = end + DAY; tm <= lastDay; tm += DAY) { const x = at(P, hk + Math.round((tm - H) / DAY) * DAY); combD.push(x > 0 ? now * Math.pow(x / base, f) : NaN); }
      for (let i = 1; i < combD.length; i++) if (!fin(combD[i])) combD[i] = combD[i - 1];
      const C = { t0: P.t0, v: comb }, from = toT('2022-12-20');
      const s = ser(C, comb, from), ma1458 = ser(C, sma(comb, 1458), from), ma200 = ser(C, sma(comb, 200), from);
      let topA = -1, topAi = 0, bot = Infinity, botI = 0, topP = -1, topPi = 0;
      s.x.forEach((tm, i) => { const v = s.y[i]; if (tm <= end && v > topA) { topA = v; topAi = i; } if (tm > end && tm < end + 800 * DAY && v < bot) { bot = v; botI = i; } });
      s.x.forEach((tm, i) => { if (i > botI && s.y[i] > topP) { topP = s.y[i]; topPi = i; } });
      const sD = ser({ t0: P.t0, v: combD }, combD, end); let botD = Infinity, botDi = 0, topD = -1, topDi = 0;
      sD.x.forEach((tm, i) => { if (tm < end + 800 * DAY && sD.y[i] < botD) { botD = sD.y[i]; botDi = i; } });
      sD.x.forEach((tm, i) => { if (i > botDi && sD.y[i] > topD) { topD = sD.y[i]; topDi = i; } });
      const box = (c) => ({ bgcolor: 'rgba(255,255,255,0.92)', bordercolor: c, borderwidth: 1, borderpad: 4, arrowcolor: c, arrowwidth: 1.5, showarrow: true, arrowhead: 2 });
      const annD = (i, label, ax, ay) => Object.assign(box('#7c3aed'), { x: isoD(sD.x[i]), y: Math.log10(sD.y[i]), xref: 'x', yref: 'y', text: '<b>' + label + '</b><br>' + usdFull(sD.y[i]), ax, ay, font: { color: '#7c3aed', size: 12 } });
      cycleFig.damp = cycleFig.damp || {}; cycleFig.damp[k] = { f, mRef, mCur };
      const ann = (i, label, ax, ay, c) => Object.assign(box(c || '#15803d'), { x: isoD(s.x[i]), y: Math.log10(s.y[i]), xref: 'x', yref: 'y', text: '<b>' + label + '</b><br>' + usdFull(s.y[i]), ax, ay, font: { color: c || '#15803d', size: 12 } });
      return { traces: [ln('MA1458d', ma1458, DEF[0], { w: 2, ht: priceHT }), ln('MA200d', ma200, DEF[1], { w: 2, ht: priceHT }), ln(nm('מחיר סוף יום (והקרנה מקורית)', 'Price end of day (and original projection)'), s, DEF[2], { w: 2, ht: priceHT }), ln(nm('הקרנה מתוקנת לתשואה פוחתת', 'Projection adjusted for diminishing returns'), sD, '#7c3aed', { w: 2.4, dash: 'dash', ht: priceHT })],
        layout: { legend: { x: 0.97, y: 0.08 }, yaxis: logAx(USD_T, { tickformat: '$,.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }),
          shapes: [vline(end, 'grey', 'dot', 1.5)],
          annotations: [{ x: isoD(end), y: 0.98, xref: 'x', yref: 'paper', text: nm('היום ▼', '▼ today'), font: { color: '#475569', size: 12 } }, ann(topAi, nm('שיא המחזור הנוכחי (בפועל)', 'This cycle\'s top (actual)'), 0, -45, '#111827'),
            ann(botI, nm('תחתית לפי הקרנה מקורית', 'Low, original projection'), -110, 105), ann(topPi, nm('שיא לפי הקרנה מקורית', 'Top, original projection'), -70, -40),
            annD(botDi, nm('תחתית לפי הקרנה מתוקנת', 'Low, adjusted projection'), 90, 75), annD(topDi, nm('שיא לפי הקרנה מתוקנת', 'Top, adjusted projection'), 0, 75)] },
        end: lastDay };
    };
    ov('cycle', cycleFig(2), { defRange: null });
    ov('cycle2012', cycleFig(0), { defRange: null });
    ov('models', () => {
      // Bitbo price-prediction: Rainbow HPR (power law through halving prices), Stock to Income (S2F with fees in the
      // flow, 4-year window), Stock to Flow, Power Law (LTPL). HPR / S2I coefficients fitted to Bitbo's lines (error <0.1% / ~6%).
      const lastDay = toT('2035-12-31'), grid = []; for (let tm = F11; tm <= lastDay; tm += DAY) grid.push(tm);
      const tr = [ln(nm('מחיר', 'Price'), sp(P, F11), '#f2a900', { ht: priceHT }),
        ln('Rainbow HPR', { x: grid, y: grid.map((tm) => Math.pow(10, -18.138 + 6.1005 * Math.log10((tm - GENESIS) / DAY))) }, '#af68f5', { ht: priceHT })];
      const FB = d.c.fees_btc;
      if (supX && FB) {
        const fAvg = (() => { let s = 0, n = 0; for (let k = 0; k < 365; k++) { const x = FB.v[FB.v.length - 1 - k]; if (fin(x)) { s += x; n++; } } return n ? s / n : 0; })();
        const cum = [], W = 1460; let c = 0;
        supX.v.forEach((_, i) => { const tm = supX.t0 + i * DAY, f = tm <= lastT(FB) ? at(FB, tm) : fAvg; c += fin(f) ? f : 0; cum.push(c); });
        const s2i = supX.v.map((x, i) => { if (i < 365) return NaN; const w = Math.min(W, i), flow = ((x - supX.v[i - w]) + (cum[i] - cum[i - w])) * 365 / w; return flow > 0 ? Math.exp(1.947) * Math.pow(x / flow, 2.262) : NaN; });
        tr.push(ln('Stock to Income', ser(supX, s2i, F11, lastDay), '#00F294', { ht: priceHT }));
      }
      if (s2f463) tr.push(ln('Stock to Flow', ser(supX, s2f463, F11, lastDay), '#17BECF', { ht: priceHT }));
      tr.push(ln('Power Law', { x: grid, y: grid.map((tm) => ltpl('fit', tm)) }, 'green', { ht: priceHT }));
      return { traces: tr, layout: { showlegend: true, legend: { x: 0.98, y: 0.1 }, yaxis: logAx(PRICE_T, { tickformat: ',.2f' }), xaxis: xDate() }, end: lastDay };
    });

    // ----- moving averages -----
    ov('wma200', () => ({ traces: [ln('SMA 200w', ser(P, expAvg(1400), F11), '#89CFF0', { ht: priceHT }), ln(nm('מחיר סוף יום', 'Price end of day'), sp(P, F11), '#f2a900', { ht: priceHT })],
      layout: { legend: { x: 0.98, y: 0.08 }, yaxis: logAx(USD_T), xaxis: xDate({ title: { text: nm('חודש', 'Month') } }) } }));
    const expAvg200 = expAvg(200);
    ov('mayer', () => ({ traces: [
      s2f463 ? ln('Stock/Flow 463 ' + nm('ימים', 'day'), ser(supX, s2f463, F11, end), '#775ECF', { ht: priceHT }) : null,
      s2f10 ? ln('Stock/Flow 10 ' + nm('ימים', 'day'), ser(supX, s2f10, F11, end), '#17BECF', { hide: true, ht: priceHT }) : null,
      halvMarkers(nm('מחיר סוף יום', 'Price end of day'), sp(P, F11), 3),
      ln(nm('מכפיל מאייר', 'Mayer multiple'), ser(P, P.v.map((x, i, a) => x / expAvg200[i]), F11), '#f00', { w: 1, y2: true, ht: '%{y:.2f}' })].filter(Boolean),
    layout: { legend: { x: 0.98, y: 0.4 }, yaxis: logAx(USD_T, { tickformat: ',.2f' }), yaxis2: y2({ type: 'linear', title: { text: nm('מכפיל מאייר', 'Mayer multiple') }, range: [0, 10] }),
      xaxis: xDate({ title: { text: nm('יום', 'Day') } }), shapes: [hline(2.4, 'rgb(50, 171, 96)', 'dashdot', 'y2')] } }));
    ov('boll', () => {
      // Bitbo layout (charts.bitbo.io/bollinger-bands, read 2026-12-01): SMA20 ± 2σ on a linear price panel,
      // %B and bandwidth panels below, 2Y window by default.
      const sd = rollStd(P.v, 20), m = d.sma20, from = toT('2011-01-02');
      const up = m.map((x, i) => x + 2 * sd[i]), lo = m.map((x, i) => x - 2 * sd[i]);
      const pb = P.v.map((v, i) => (up[i] > lo[i] ? (v - lo[i]) / (up[i] - lo[i]) : NaN)), bw = m.map((x, i) => (x > 0 ? (up[i] - lo[i]) / x : NaN));
      const pB = ser(P, pb, from), one = { x: pB.x, y: pB.x.map(() => 1) }, zero = { x: pB.x, y: pB.x.map(() => 0) };
      const guide = { color: 'rgba(120,120,120,0.45)', width: 1, dash: 'dot' };
      return { traces: [
        ln(nm('רצועה תחתונה', 'Lower Band'), ser(P, lo, from), '#00bfff', { w: 1.5, ht: priceHT }),
        ln(nm('רצועה עליונה', 'Upper Band'), ser(P, up, from), '#00bfff', { w: 1.5, ht: priceHT, extra: { fill: 'tonexty', fillcolor: 'rgba(0, 191, 255, 0.07)' } }),
        ln('SMA 20', ser(P, m, from), '#f2a900', { w: 1.5, ht: priceHT }),
        ln(nm('מחיר', 'Price'), sp(P, from), '#ffffff', { w: 1.5, ht: priceHT }),
        { type: 'scatter', mode: 'lines', name: '%B = 1', x: one.x, y: one.y, yaxis: 'y2', line: guide, showlegend: false, hoverinfo: 'skip' },
        { type: 'scatter', mode: 'lines', name: '%B = 0', x: zero.x, y: zero.y, yaxis: 'y2', line: guide, showlegend: false, hoverinfo: 'skip' },
        ln('%B', pB, '#f2a900', { w: 1.5, ht: '%{y:.2f}', extra: { yaxis: 'y2' } }),
        ln(nm('רוחב רצועה', 'Bandwidth'), ser(P, bw, from), '#00F294', { w: 1.5, ht: '%{y:.3f}', extra: { yaxis: 'y3', fill: 'tozeroy', fillcolor: 'rgba(0, 242, 148, 0.08)' } })],
      layout: { legend: { x: 0.99, y: 0.99, xanchor: 'right', yanchor: 'top', traceorder: 'normal' },
        yaxis: { type: 'linear', domain: [0.34, 1], tickformat: ',.2f', anchor: 'x' },
        yaxis2: { type: 'linear', domain: [0.17, 0.3], tickformat: ',.1f', anchor: 'x', showgrid: false, zeroline: false },
        yaxis3: { type: 'linear', domain: [0, 0.13], tickformat: ',.2f', anchor: 'x', showgrid: false },
        xaxis: xDate({ anchor: 'y3' }) } };
    }, { defRange: '2Y' });
    ov('mayerbands', () => {
      // Bitbo's bands (read from charts.bitbo.io/mayer-bands 2026-12-01): 200-day SMA x 0.55 / 1.1 / 1.7 / 2.5 / 4.5.
      // Fills = Bitbo's rendered colours (line colour at 50% over its black background).
      const bands = [[0.55, nm('מכירת יתר', 'Oversold'), '#00ff00', '#008000'], [1.1, nm('דובי', 'Bearish'), '#77ff77', '#3c803c'], [1.7, nm('שורי', 'Bullish'), '#ffff00', '#808000'],
        [2.5, nm('הרחבה שורית', 'Bullish extension'), '#ff7777', '#803c3c'], [4.5, nm('קניית יתר', 'Overbought'), '#ff0000', '#800000']];
      const v = P.v, ma = d.sma200.map((x, i) => { if (fin(x)) return x; let s = 0, n = 0; for (let k = Math.max(0, i - 199); k <= i; k++) if (fin(v[k])) { s += v[k]; n++; } return n ? s / n : NaN; });
      const base = ser(P, ma, F11);
      const tr = bands.map(([m, n, c, f], j) => ln(n, mapS(base, (x) => x * m), c, { w: 1, ht: priceHT, extra: { fill: j ? 'tonexty' : 'tozeroy', fillcolor: f } }));
      tr.push(ln(nm('מחיר', 'Price'), sp(P, F11), 'rgb(255,255,255)', { w: 1, ht: priceHT }));
      return { traces: tr, layout: { legend: { x: 0.99, xanchor: 'right', y: 0.05, traceorder: 'normal', bgcolor: 'rgb(0,0,0)', font: { color: 'rgb(255,255,255)' } }, yaxis: logAx(USD_T, { tickformat: ',.2f', range: [-1.1566, 6.0571], autorange: false }), xaxis: xDate() } };
    });
    ov('pi', () => {
      const from = toT('2020-01-01');
      const a = ser(P, d.sma111, from), b = mapS(ser(P, d.sma350, from), (x) => x * 2);
      // Bitbo: the slope of each MA over the last 10 days, extended in a straight line until the two lines cross
      const ka = (a.y[a.y.length - 1] - a.y[a.y.length - 11]) / 10, kb = (b.y[b.y.length - 1] - b.y[b.y.length - 11]) / 10;
      const a0 = a.y[a.y.length - 1], b0 = b.y[b.y.length - 1], t0 = a.x[a.x.length - 1];
      let cross = -1; const pa = { x: [], y: [] }, pb = { x: [], y: [] };
      for (let j = 0; j <= 3650; j++) { const ya = a0 + ka * j, yb = b0 + kb * j; if (ya <= 0 || yb <= 0) break; pa.x.push(t0 + j * DAY); pa.y.push(ya); pb.x.push(t0 + j * DAY); pb.y.push(yb); if (j && (ya - yb) * (a0 - b0) <= 0) { cross = j; break; } }
      const label = cross > 0 ? nm('חצייה צפויה: ', 'Projected cross: ') + isoD(pa.x[cross]) : nm('אין חצייה צפויה', 'No Projected Cross');
      return { traces: [ln(PRICE_T, sp(P, from), '#ada504', { ht: priceHT }), ln('SMA111d', a, '#0ffcf3', { ht: priceHT }), ln('SMA350d X 2', b, '#ff2cf3', { ht: priceHT }),
        ln('SMA111d ' + nm('תחזית', 'Projection'), pa, '#0ffcf3', { dash: 'dot', ht: priceHT }), ln('SMA350d X 2 ' + nm('תחזית', 'Projection'), pb, '#ff2cf3', { dash: 'dot', ht: priceHT })],
      layout: { legend: { x: 0.5, y: 0.98 }, yaxis: logAx(PRICE_T, { tickformat: ',.2f', nticks: 5 }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }),
        annotations: [{ x: isoD(end), y: Math.log10(P.v[P.v.length - 1]), xref: 'x', yref: 'y', text: label, showarrow: true, arrowhead: 2, ay: -40 }] }, end: pa.x[pa.x.length - 1] };
    });
    ov('golden', () => {
      const mults = [[1.236, '1,236', '#5d096e'], [1.6, '1,6', '#6e998c'], [2, '2', '#a9b051'], [3, '3', '#0a6ecd'], [5, '5', '#716439'], [8, '8', '#fa21c4'], [13, '13', '#fad77c'], [21, '21', '#62407e']];
      const base = ser(P, d.sma350, F12);
      return { traces: [ln('MA350d', base, '#ba27b2', { w: 2, ht: priceHT })].concat(mults.map(([m, n, c]) => ln(n, mapS(base, (x) => x * m), c, { ht: priceHT })),
        [ln(nm('מחיר סגירה', 'Close price'), sp(P, F12), '#00ff00', { w: 2, ht: priceHT })]),
      layout: { legend: { x: 0.98, y: 0.08 }, yaxis: logAx(USD_T, { tickformat: ',.2f', nticks: 12 }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('goldencross', () => {
      const shapes = [];
      for (let i = 1; i < P.v.length; i++) if (fin(d.sma200[i - 1]) && d.sma50[i] > d.sma200[i] && d.sma50[i - 1] <= d.sma200[i - 1]) shapes.push(vline(tAt(P, i), 'gold', 'dash', 2));
      return { traces: [ln('SMA 50d', ser(P, d.sma50, F11), '#f2a900', { ht: priceHT }), ln(nm('מחיר סוף יום', 'Price end of day'), sp(P, F11), '#00F294', { ht: priceHT }), ln('SMA 200d', ser(P, expAvg200, F11), '#89CFF0', { ht: priceHT })],
        layout: { legend: { x: 0.98, y: 0.08 }, yaxis: logAx(USD_T), xaxis: xDate({ title: { text: nm('חודש', 'Month') } }), shapes } };
    }, { defRange: null });
    ov('ma4y', () => {
      const i0 = Math.round((toT('2011-05-08') - P.t0) / DAY), m = ser(P, P.v.map((x, i) => (i - 1460 >= i0 ? x / P.v[i - 1460] : NaN)));
      return { traces: [halvMarkers(nm('מכפיל 4 שנים', '4 years multiple'), m, 6, { hovertemplate: '%{y:.2f}x' })],
        layout: { legend: { x: 0.98, y: 0.1 }, yaxis: { type: 'log', title: { text: nm('מכפיל', 'Multiple') }, tickformat: ',.1f', range: [-0.0076, 2.223] }, xaxis: xDate() } };
    });

    // ----- indicators -----
    ov('rsid', () => {
      const r = ser(P, rsiD, F12);
      return { traces: [ln(nm('מחיר', 'Price'), sp(P, F12), '#f2a900', { w: 2, ht: priceHT }),
        { type: 'scatter', mode: 'markers', name: 'RSI', x: r.x, y: r.y, yaxis: 'y2', hovertemplate: 'RSI %{y:.1f}', marker: { color: r.y, colorscale: RSI_CS, cmin: 0, cmax: 100, size: 2, showscale: false } }],
      layout: { legend: { x: 0.05, y: 0.81 }, yaxis: logAx(PRICE_T, { tickformat: ',.2f' }), yaxis2: y2({ type: 'linear', range: [0, 300], showticklabels: false }), xaxis: xDate() } };
    }, { defRange: null });
    ov('rsim', () => {
      const r12 = rsiArr(d.monthly.v, 12); const x = [], y = [];
      d.monthly.t.forEach((tm, i) => { if (fin(r12[i])) { x.push(tm); y.push(r12[i]); } });
      return { traces: [{ type: 'scatter', mode: 'lines+markers', name: 'RSI 12m', x, y, line: { color: '#4f4f4f' }, hovertemplate: 'RSI %{y:.1f}',
        marker: { color: y, colorscale: RSI_CS, cmin: 0, cmax: 100, size: 10, colorbar: { title: { text: 'RSI', side: 'right' }, thickness: 15 } } }],
      layout: { legend: { x: 0.98, y: 0.08 }, yaxis: linAx('RSI 12m'), xaxis: xDate() } };
    });
    ov('macdw', () => {
      // Bitbo (charts.bitbo.io/macd): daily closes, EMA12 - EMA26, signal EMA9, 1-year window by default
      const v = P.v, e12 = ema(v, 12), e26 = ema(v, 26), macd = v.map((_, i) => e12[i] - e26[i]);
      const sig = ema(macd.map((x) => (fin(x) ? x : NaN)), 9), from = toT('2010-07-18');
      const h = ser(P, macd.map((x, i) => x - sig[i]), from);
      return { traces: [
        { type: 'bar', name: nm('היסטוגרמה', 'Histogram'), x: h.x, y: h.y, marker: { color: h.y.map((v) => (v >= 0 ? '#26a69a' : '#ef5350')) }, hovertemplate: '%{y:,.2f}' },
        ln('MACD', ser(P, macd, from), '#2962ff', { ht: '%{y:,.2f}' }), ln(nm('סיגנל', 'Signal'), ser(P, sig, from), '#f2a900', { ht: '%{y:,.2f}' }),
        ln(nm('מחיר', 'Price'), sp(P, from), '#6f7b94', { w: 1, y2: true, ht: '$%{y:,.0f}' })],
      layout: { bargap: 0, legend: Object.assign({}, legendBelow, { y: -0.15 }), yaxis: linAx('MACD', { zeroline: true, zerolinewidth: 1, tickformat: ',.0f', nticks: 11, showgrid: false }),
        yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f', nticks: 11 }), xaxis: xDate({ title: { text: nm('יום', 'Day') }, showgrid: false }) } };
    }, { defRange: '1Y' });
    // Public companies' bitcoin treasuries (CoinGecko snapshot every 15 min); double-click opens CoinMarketCap
    add('etf', 'treasuries', (box) => { if (state.thumbMode) return null; box.replaceChildren(); loadTreasuries(box); const iv = setInterval(() => { if (!document.body.contains(box)) clearInterval(iv); else loadTreasuries(box); }, 30 * 60 * 1000); return { html: true }; }, { html: true, wide: true });
    // Liquidation heatmap (model estimate from Binance futures OI + candles; assets/liqheat.js)
    add('indicators', 'liqheat', (box) => { if (state.thumbMode || !window.LiqHeat) return null; window.LiqHeat.mount(box, I.lang); return { html: true }; }, { html: true, wide: true });
    // Coinbase Premium and market leverage (live, assets/snapshot.js)
    add('indicators', 'cbprem', (box) => { if (state.thumbMode || !window.Snap) return null; window.Snap.mountCbp(box); return { html: true }; }, { html: true, wide: true });
    add('indicators', 'leverage', (box) => { if (state.thumbMode || !window.Snap) return null; window.Snap.mountLev(box); return { html: true }; }, { html: true, wide: true });
    // BEAM = ln(price / MA(min(n, 1400))) / 2.5 — BitcoinEconomics.io, layout from charts.bitbo.io/beam
    add('indicators', 'beam', null);
    ov('beam', () => {
      const v = P.v, ma = new Array(v.length).fill(NaN); let s = 0;
      for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= 1400) s -= v[i - 1400]; ma[i] = s / Math.min(i + 1, 1400); }
      const b = ser(P, v.map((x, i) => Math.log(x / ma[i]) / 2.5), toT('2014-07-01'));
      return { traces: [halvMarkers(nm('מדד BEAM', 'BEAM indicator'), b, 5, { hovertemplate: 'BEAM %{y:.2f}<extra></extra>' })],
        layout: { legend: { x: 0.98, y: 0.1 }, yaxis: linAx(nm('מדד BEAM', 'BEAM Indicator'), { tickformat: ',.2f', range: [-0.5, 1.5] }), xaxis: xDate(),
          shapes: [{ type: 'rect', xref: 'paper', yref: 'y', x0: 0, x1: 1, y0: 0.96, y1: 1.5, fillcolor: '#ff0000', opacity: 0.12, line: { width: 0 }, layer: 'below' },
            { type: 'rect', xref: 'paper', yref: 'y', x0: 0, x1: 1, y0: -0.5, y1: 0.07, fillcolor: '#00ff00', opacity: 0.15, line: { width: 0 }, layer: 'below' }],
          annotations: [{ x: 0.5, y: 1.3, xref: 'paper', yref: 'y', text: nm('אזור מכירה', 'SHORT ZONE'), bgcolor: '#dc2626', font: { color: 'rgb(255,255,255)', size: 14 }, borderpad: 6 },
            { x: 0.5, y: -0.3, xref: 'paper', yref: 'y', text: nm('אזור קנייה', 'LONG ZONE'), bgcolor: '#16a34a', font: { color: 'rgb(255,255,255)', size: 14 }, borderpad: 6 }] } };
    });
    // Bitbo: (mean daily simple return × 365 − Rf) / (stdev × √365); Rf = 365-day average of the 10-year Treasury yield
    const sharpeArr = () => {
      const v = P.v, r = v.map((x, i) => (i ? x / v[i - 1] - 1 : NaN)), T = d.c.tnx;
      const rf = v.map((_, i) => { const y = T ? at(T, tAt(P, i)) : NaN; return fin(y) ? y / 100 : 0; });
      const mr = sma(r, 365), sr = rollStd(r, 365), mrf = sma(rf, 365);
      return v.map((_, i) => (sr[i] > 0 ? (mr[i] * 365 - (fin(mrf[i]) ? mrf[i] : 0)) / (sr[i] * Math.sqrt(365)) : NaN));
    };
    ov('sharpe', () => ({ traces: [ln(nm('מחיר ביטקוין', 'BTC Price'), sp(P, F12), '#f2a900', { ht: priceHT }),
      ln(nm('יחס שארפ', 'Sharpe Ratio'), ser(P, sharpeArr(), F12), '#00F294', { y2: true, ht: '%{y:.2f}' })],
    layout: { legend: { x: 0.68, y: 0.08 }, yaxis: logAx(nm('מחיר ביטקוין (דולר)', 'BTC Price (USD)'), { tickformat: ',.2f', nticks: 5, showgrid: false }),
      yaxis2: y2({ type: 'linear', title: { text: nm('יחס שארפ', 'Sharpe ratio') } }), xaxis: xDate({ title: { text: nm('יום', 'Day') }, showgrid: false }) } }));
    ov('roi1y', () => {
      const from = toT('2014-06-01');
      const yoy = ser(P, onP(d, (x, i) => (i >= 365 ? (x / P.v[i - 365] - 1) * 100 : NaN)), from);
      return { traces: [ln(nm('מחיר', 'Price'), sp(P, from), '#f29000', { ht: priceHT }),
        { type: 'bar', name: nm('שינוי שנתי %', 'YoY % Change'), x: yoy.x, y: yoy.y, yaxis: 'y2', marker: { color: yoy.y.map((v) => (v >= 0 ? '#0f0' : '#f00')) }, hovertemplate: '%{y:,.0f}%' }],
      layout: { legend: { x: 0.02, y: 0.85 }, yaxis: logAx(PRICE_T, { nticks: 11 }), yaxis2: y2({ type: 'linear', title: { text: nm('% שינוי', '% Change') }, tickformat: ',.0f', nticks: 11 }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('cagr4y', () => {
      const from = toT('2015-01-01');
      const cg = (Y) => ser(P, onP(d, (x, i) => (i >= Y * 365 ? (Math.pow(x / P.v[i - Y * 365], 1 / Y) - 1) * 100 : NaN)), from);
      return { traces: [ln('CAGR 5 ' + nm('שנים', 'Years'), cg(5), 'lightblue', { hide: true, ht: '%{y:.1f}%' }), ln('CAGR 4 ' + nm('שנים', 'Years'), cg(4), '#00F294', { ht: '%{y:.1f}%' }),
        ln('CAGR 10 ' + nm('שנים', 'Years'), cg(10), '#ff7f7f', { hide: true, ht: '%{y:.1f}%' }), ln(nm('מחיר נוכחי', 'Current Price'), sp(P, from), '#f2a900', { y2: true, ht: priceHT })],
      layout: { legend: { x: 0.05, y: 0.85 }, yaxis: linAx('CAGR', { ticksuffix: '%' }), yaxis2: y2({ type: 'log', title: { text: USD_T }, tickformat: ',.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });

    // ----- on-chain -----
    const M = d.c.mvrv;
    ov('realized', () => {
      if (!d.RP) return null;
      const rp = ser(M, d.RP, F11), price = sp(P, F11), mv = ser(M, M.v, F11);
      const ann = []; let st = -1;
      price.x.forEach((tm, i) => {
        const below = price.y[i] < at({ t0: M.t0, v: d.RP }, tm);
        if (below && st < 0) st = i;
        if ((!below || i === price.x.length - 1) && st >= 0) { const n = i - st; if (n >= 20) ann.push({ x: isoD(price.x[Math.floor((st + i) / 2)]), y: 0.025, xref: 'x', yref: 'paper', text: n + nm(' ימים מתחת', ' day(s) below') }); st = -1; }
      });
      return { traces: [ln(nm('מחיר ממומש', 'Realized price'), rp, '#f2a900', { w: 2, ht: priceHT }), halvMarkers(nm('מחיר בפועל', 'Actual price'), price, 4),
        { type: 'scatter', mode: 'markers', name: nm('בפועל / ממומש (MVRV)', 'Actual / Real (MVRV)'), x: mv.x, y: mv.y, marker: { color: '#9a9a9a', size: 1 }, hovertemplate: '%{y:.2f}' }],
      layout: { legend: { x: 0.05, y: 0.81 }, yaxis: logAx(USD_T, { tickformat: ',.2f' }), xaxis: xDate(), shapes: [hline(1, '#f00', 'solid')], annotations: ann } };
    });
    const mvrvAxis = { type: 'linear', title: { text: 'MVRV' }, nticks: 11, tickvals: [-1, 0, 1, 2, 3, 4, 5, 6, 7], ticktext: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
    ov('mvrv', () => {
      if (!M) return null;
      const m = ser(M, M.v, toT('2011-02-01'));
      return { traces: [
        { type: 'bar', name: 'MVRV', x: m.x, y: m.y.map((v) => v - 1), customdata: m.y.map((v) => v.toFixed(2)), marker: { color: m.y.map((v) => (v >= 1 ? '#0f0' : '#f00')) }, hovertemplate: 'MVRV: %{customdata}<extra></extra>' },
        ln(nm('מחיר', 'Price'), sp(P, toT('2011-02-01')), '#f29000', { y2: true, ht: priceHT }),
        d.RP ? ln(nm('מחיר ממומש', 'Realized Price'), ser(M, d.RP, toT('2011-02-01')), '#89CFF0', { y2: true, hide: true, ht: priceHT }) : null].filter(Boolean),
      layout: { bargap: 0, legend: { x: 0.98, y: 0.5 }, yaxis: Object.assign({}, mvrvAxis, { range: [-2, 8] }), yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f', nticks: 11 }),
        xaxis: xDate({ title: { text: nm('יום', 'Day') } }), shapes: [hline(0, '#ffffff', 'dot', 'y', 2)], annotations: [{ x: 0.45, y: -0.45, xref: 'paper', yref: 'y', text: 'MVRV = 1' }] } };
    });
    ov('nupl', () => {
      if (!d.nupl) return null;
      const n = ser(M, d.nupl, F11);
      const zone = (y0, y1, fillcolor, opacity) => ({ type: 'rect', xref: 'paper', yref: 'y', x0: 0, x1: 1, y0, y1, fillcolor, opacity, line: { width: 0 }, layer: 'below' });
      const lab = (y, text) => ({ x: 0.05, y, xref: 'paper', yref: 'y', text, xanchor: 'left' });
      return { traces: [ln(nm('מחיר סוף יום', 'Price end of day'), sp(P, F11), '#ffffff', { y2: true, ht: priceHT }), ln('NUPL', n, '#ff0', { w: 1, ht: '%{y:.1%}' })],
        layout: { showlegend: true, legend: { x: 0.98, y: 0.05 }, yaxis: linAx(nm('רווח/הפסד לא ממומש נטו', 'Net unrealized profit/loss'), { tickformat: ',.0%', range: [-1.5, 1] }),
          yaxis2: y2({ type: 'log', title: { text: USD_T }, tickformat: ',.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }),
          shapes: [zone(0.75, 1, '#ff0000', 0.4), zone(0.5, 0.75, '#ffff00', 0.4), zone(0.25, 0.5, '#ffff00', 0.2), zone(0, 0.25, '#bfc5d2', 0.4), zone(-1.5, 0, '#00ff00', 0.3)],
          annotations: [lab(0.85, nm('אופוריה / חמדנות', 'Euphoria / Greed')), lab(0.63, nm('אמונה / הכחשה', 'Belief / Denial')), lab(0.37, nm('אופטימיות / חרדה', 'Optimism / Anxiety')), lab(0.12, nm('תקווה / פחד', 'Hope / Fear')), lab(-0.1, nm('כניעה', 'Capitulation'))] } };
    });
    ov('mvrvbands', () => {
      if (!M) return null;
      const m = ser(M, M.v, toT('2011-02-01'));
      // Bitbo (charts.bitbo.io/mvrv-bands): rolling 90-day mean and standard deviation (fitted: error 0.01)
      const mu = [], sd = [];
      m.y.forEach((_, i) => { const w = m.y.slice(Math.max(0, i - 89), i + 1); const mm = w.reduce((a, b) => a + b, 0) / w.length; mu.push(mm); sd.push(Math.sqrt(w.reduce((a, b) => a + (b - mm) * (b - mm), 0) / w.length)); });
      const band = (k) => ({ x: m.x, y: mu.map((x, i) => x + k * sd[i] - 1) });
      const bl = (name, k, color) => ln(name, band(k), color, { w: 2, dash: 'dash', extra: { customdata: band(k).y.map((v) => (v + 1).toFixed(2)), hovertemplate: name + ': %{customdata}<extra></extra>' } });
      return { traces: [
        { type: 'bar', name: 'MVRV', x: m.x, y: m.y.map((v) => v - 1), customdata: m.y.map((v) => v.toFixed(2)), marker: { color: m.y.map((v) => (v >= 1 ? 'rgba(102,187,106,0.45)' : 'rgba(239,83,80,0.5)')) }, hovertemplate: 'MVRV: %{customdata}<extra></extra>' },
        bl('+1.5 Std', 1.5, '#ef5350'), bl('+1 Std', 1, '#ab47bc'), bl(nm('ממוצע', 'Mean'), 0, '#ffffff'), bl('-0.5 Std', -0.5, '#26c6da'),
        ln(nm('מחיר', 'Price'), sp(P, toT('2011-02-01')), '#f29000', { y2: true, ht: priceHT }),
        d.RP ? ln(nm('מחיר ממומש', 'Realized Price'), ser(M, d.RP, toT('2011-02-01')), '#89CFF0', { y2: true, ht: priceHT }) : null].filter(Boolean),
      layout: { bargap: 0, legend: Object.assign({}, legendBelow, { y: -0.18 }), yaxis: mvrvAxis, yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f', nticks: 11 }),
        xaxis: xDate(), shapes: [hline(0, '#ffffff', 'dot', 'y', 2)], annotations: [{ x: 0.45, y: -0.45, xref: 'paper', yref: 'y', text: 'MVRV = 1' }] } };
    });
    ov('thermomult', () => {
      if (!d.thermoMult) return null;
      return { traces: [ln(nm('מחיר', 'Price'), sp(P, F11), '#00F294', { y2: true, ht: priceHT }), ln(nm('מכפיל תרמוקאפ', 'Thermocap multiple'), ser(d.c.miners_revenue, d.thermo.map((th, i) => at(P, tAt(d.c.miners_revenue, i)) / th * 1e8), F11), '#f2a900', { ht: '%{y:.2f}' })],
        layout: { legend: { x: 0.05, y: 0.88 }, yaxis: linAx(nm('מכפיל תרמוקאפ (1e-8)', 'Thermocap multiple (1e-8)'), { tickformat: ',.0f' }), yaxis2: y2({ type: 'log', title: { text: USD_T }, tickformat: ',.0f' }),
          xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('nvt', () => {
      if (!d.c.nvt && !d.c.nvts) return null;
      return { traces: [ln(nm('מחיר', 'Price'), sp(P, F11), '#00F294', { ht: priceHT }),
        d.c.nvt ? ln('NVT', sp(d.c.nvt, F11), '#ADD8E6', { y2: true, hide: true, ht: '%{y:,.2f}' }) : null,
        d.c.nvts ? ln('NVTS', sp(d.c.nvts, F11), '#f2a900', { y2: true, ht: '%{y:,.2f}' }) : null].filter(Boolean),
      layout: { legend: { x: 0.05, y: 0.88 }, yaxis: logAx(PRICE_T, { nticks: 8, side: 'left' }), yaxis2: y2({ type: 'log', title: { text: 'NVTR' }, tickformat: '2s', nticks: 5 }),
        xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('ntx', () => {
      const c = d.c.n_tx; if (!c) return null;
      const from = c.t0;
      return { traces: [ln(nm('מחיר', 'Price'), sp(P), '#00F294', { y2: true, hide: true, ht: priceHT }),
        ln(nm('טרנזקציות (גולמי)', 'Transactions (Raw)'), sp(c, from), 'red', { hide: true, ht: '%{y:,.0f}' }),
        ln(nm('טרנזקציות (ממוצע 7 ימים)', 'Transactions (7d MA)'), ser(c, sma(c.v, 7), from), '#ffffff', { hide: true, ht: '%{y:,.0f}' }),
        ln(nm('טרנזקציות (ממוצע 30 יום)', 'Transactions (30d MA)'), ser(c, sma(c.v, 30), from), '#f2a900', { ht: '%{y:,.0f}' })],
      layout: { legend: { x: 0.98, y: 0.08 }, yaxis: { type: 'log', title: { text: nm('טרנזקציות ביום', 'Transactions Per Day') }, tickformat: '2s', nticks: 5 },
        yaxis2: y2({ type: 'log', title: { text: USD_T }, tickformat: ',.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('utxo', () => {
      const c = d.c.utxo; if (!c) return null;
      const x = [], y = [];
      for (let yr = new Date(c.t0 * 1000).getUTCFullYear(); yr <= new Date(lastT(c) * 1000).getUTCFullYear(); yr++) { const tm = Math.min(lastT(c), toT(yr + '-12-31')); const v = at(c, tm); if (fin(v)) { x.push(yr); y.push(v); } }
      return { xNum: true, xTitle: nm('שנה', 'Year'), traces: [{ type: 'bar', name: nm('פלטים שלא הוצאו (UTXO)', 'Unspent outputs (UTXO)'), x, y, marker: { color: '#775ECF' }, hovertemplate: '%{y:,.0f}' }],
        layout: { legend: { x: 0.05, y: 0.85 }, yaxis: linAx('UTXO', { tickformat: ',.0f' }), xaxis: { type: 'linear', title: { text: nm('שנה', 'Year') }, dtick: 1 } } };
    });

    // ----- mining -----
    ov('hash', () => {
      const HR = d.c.hash_rate; if (!HR) return null;
      const eh = (arr) => mapS(ser(HR, arr, toT('2010-01-01')), (v) => v / 1e6);
      const h30 = eh(d.hr30), h60 = eh(d.hr60);
      const shapes = [], rx = [], ry = [], rl = []; let st = -1;
      h30.x.forEach((tm, i) => {
        const cap = h30.y[i] < at({ t0: HR.t0, v: d.hr60.map((v) => v / 1e6) }, tm);
        if (cap && st < 0) st = i;
        if ((!cap || i === h30.x.length - 1) && st >= 0) {
          shapes.push({ type: 'rect', xref: 'x', yref: 'paper', x0: isoD(h30.x[st]), x1: isoD(tm), y0: 0, y1: 1, opacity: 0.16, fillcolor: '#ff5050', line: { width: 0 }, layer: 'below' });
          if (!cap) { const p = at(P, tm); if (fin(p)) { rx.push(tm); ry.push(p); rl.push((tm - h30.x[st]) / DAY); } }
          st = -1;
        }
      });
      // Capriole's full buy signal (public definition): after miner capitulation ends (30-day hashrate back above the 60-day),
      // wait for price momentum to turn up — the 10-day price average crossing above the 20-day — then "Buy"
      const bx = [], by = [], p10 = sma(P.v, 10), p20 = sma(P.v, 20);
      rx.forEach((tm, n) => { if (rl[n] < 14) return; const i = Math.round((tm - P.t0) / DAY); for (let j = i; j < Math.min(P.v.length, i + 120); j++) { if (p10[j] > p20[j]) { bx.push(P.t0 + j * DAY); by.push(P.v[j]); break; } } });
      return { traces: [ln(nm('מחיר ביטקוין', 'Bitcoin price'), sp(P), '#7d8ea3', { w: 1.2, ht: priceHT }),
        { type: 'scatter', mode: 'markers', name: nm('איתות קנייה (כניעה של 14+ יום הסתיימה + מומנטום)', 'Buy signal (14+ day capitulation over + momentum)'), x: bx, y: by.map((v) => v * 0.8), marker: { symbol: 'triangle-up', size: 13, color: '#0a8f3c' }, hovertemplate: nm('איתות קנייה', 'Buy signal') + '<extra></extra>' },
        ln(nm('האשרייט 30 יום', '30-day hashrate'), h30, '#3399ff', { w: 2.5, y2: true, ht: '%{y:,.1f} EH/s' }),
        ln(nm('האשרייט 60 יום', '60-day hashrate'), h60, '#cc00ff', { w: 2.5, y2: true, ht: '%{y:,.1f} EH/s' }),
        { type: 'scatter', mode: 'markers', name: nm('אות חצייה חוזרת', 'Re-cross signal'), x: rx, y: ry, marker: { symbol: 'triangle-up', size: 11, color: '#00e676', line: { width: 0.5, color: '#003d1f' } }, hovertemplate: priceHT }],
      layout: { showlegend: true, legend: { x: 0.98, y: 0.05 }, yaxis: logAx(USD_T, { tickformat: ',.2f', showgrid: false, zeroline: false }),
        yaxis2: y2({ type: 'log', title: { text: nm('האשרייט (EH/s)', 'Hashrate (EH/s)') }, zeroline: false }), xaxis: xDate({ showgrid: false }), shapes } };
    }, { defRange: null });
    ov('puell', () => {
      if (!d.puell) return null;
      const h = halvLines();
      return { traces: [ln(nm('מכפיל פואל', 'The Puell multiple'), ser(d.c.miners_revenue, d.puell, F11), '#f2a900', { w: 1, ht: '%{y:.2f}' }), ln(nm('מחיר סוף יום', 'Price end of day'), sp(P, F11), '#00F294', { w: 1, y2: true, ht: priceHT })],
        layout: { legend: { x: 0.88, y: 0.08 }, yaxis: { type: 'log', title: { text: nm('מכפיל פואל 365', 'Puell 365 multiple') }, tickformat: ',.2f', nticks: 5 },
          yaxis2: y2({ type: 'log', title: { text: nm('מחיר בדולר', 'USD price') }, tickformat: ',.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }), shapes: h.shapes, annotations: h.annotations } };
    });
    ov('hashprice', () => {
      const R = d.c.miners_revenue, HR = d.c.hash_rate; if (!R || !HR) return null;
      return { traces: [ln(nm('מחיר האש', 'Hash price'), mapS(sp(R, F11), (x, tm) => x / (at(HR, tm) / 1000)), '#f2a900', { ht: '$%{y:,.2f}' })],
        layout: { legend: { x: 0.98, y: 0.08 }, yaxis: logAx('$/PH/s'), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('fees', () => {
      const B = d.c.fees_btc, U = d.c.fees_usd; if (!B && !U) return null;
      return { traces: [
        B ? ln(nm('עמלות ביום (BTC)', 'Fees per day (BTC)'), sp(B, F11), '#ADD8E6', { hide: true, ht: '%{y:,.2f} BTC' }) : null,
        U ? ln(nm('עמלות ביום (דולר)', 'Fees per day (USD)'), sp(U, F11), '#FFB6C1', { y2: true, hide: true, ht: '$%{y:,.0f}' }) : null,
        B ? ln(nm('עמלות ביום - BTC (ממוצע 30)', 'Fees per day - BTC (30D MA)'), ser(B, sma(B.v, 30), F11), '#f2a900', { ht: '%{y:,.2f} BTC' }) : null,
        U ? ln(nm('עמלות ביום - דולר (ממוצע 30)', 'Fees per day - USD (30D MA)'), ser(U, sma(U.v, 30), F11), '#00F294', { y2: true, hide: true, ht: '$%{y:,.0f}' }) : null].filter(Boolean),
      layout: { legend: { x: 0.98, y: 0.08 }, yaxis: logAx('BTC', { tickformat: ',.2f', nticks: 11 }), yaxis2: y2({ type: 'log', title: { text: USD_T }, tickformat: ',.2f', nticks: 11 }),
        xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('feeshare', () => {
      const U = d.c.fees_usd, R = d.c.miners_revenue; if (!U || !R) return null;
      return { traces: [ln(nm('עמלות / הכנסה', 'Fees / income'), mapS(sp(U), (x, tm) => x / at(R, tm) * 100), '#f2a900', { ht: '%{y:.2f}%' })],
        layout: { legend: { x: 0.98, y: 0.08 }, yaxis: linAx(nm('עמלות / סך הכנסת הבלוק (%)', 'Fees / Total block income (%)'), { tickformat: ',.0f', nticks: 11, rangemode: 'tozero' }),
          xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });

    // ----- price -----
    ov('drawdown', () => {
      const dd = ser(P, d.dd);
      return { traces: [{ type: 'bar', name: nm('ירידה מהשיא', 'Price Drawdown'), x: dd.x, y: dd.y, marker: { color: '#338f49' }, hovertemplate: '%{y:.1f}%' },
        ln(nm('מחיר', 'Price'), sp(P), '#F8C8DC', { y2: true, ht: priceHT })],
      layout: { bargap: 0, legend: { x: 0.02, y: 0.85 }, yaxis: linAx(nm('ירידה מהשיא', 'Price Drawdown from ATH'), { tickformat: ',.0f', ticksuffix: '%', nticks: 11 }),
        yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f', nticks: 11 }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('daysath', () => ({ traces: [ln(nm('מחיר', 'Price'), sp(P, F11), '#00F294', { ht: priceHT }), ln(nm('ימים', 'Days'), ser(P, d.daysAth, F11), '#f2a900', { y2: true, ht: '%{y:,.0f}' })],
      layout: { legend: { x: 0.02, y: 0.85 }, yaxis: logAx(PRICE_T, { nticks: 11 }), yaxis2: y2({ type: 'linear', title: { text: nm('ימים מאז השיא', 'Days after ATH') }, tickformat: ',.0f', nticks: 11 }),
        xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } }));
    ov('yearly', () => {
      const cols = ['#f0f04f', '#f2a900', '#00F294', '#FF69B4', '#c69874', '#c4c4c4', '#87CEEB'];
      const dashes = ['dot', 'dot', 'dash', 'dash', 'dot', 'dash', 'dash', 'dash', 'dot', 'solid', 'dash', 'dash', 'dot', 'solid', 'dash', 'solid'];
      const y1 = new Date(end * 1000).getUTCFullYear(); const tr = [];
      for (let yr = y1, j = 0; yr >= 2011; yr--, j++) {
        const t0 = toT(yr + '-01-01'), b = at(P, t0); if (!(b > 0)) continue;
        const x = [], y = [];
        for (let k = 0; k < 366; k++) { const tm = t0 + k * DAY; if (tm > end || new Date(tm * 1000).getUTCFullYear() !== yr) break; x.push(k + 1); y.push(at(P, tm) / b); }
        tr.push({ type: 'scatter', mode: 'lines', name: String(yr), x, y, line: { color: cols[j % cols.length], dash: dashes[j % dashes.length] }, hovertemplate: '%{y:.2f}x' });
      }
      return { xNum: true, xTitle: nm('יום בשנה', 'Day of year'), traces: tr,
        layout: { legend: { x: 0.05, y: 0.9 }, yaxis: { type: 'log', title: { text: 'ROI' }, tickformat: ',.2f', tickvals: [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 5, 10, 50] },
          xaxis: { type: 'linear', title: { text: nm('ימים שעברו בשנה', 'Days Passed In Year') }, nticks: 16, showgrid: true }, shapes: [hline(1, '#ffffff', 'dash', 'y', 2)] } };
    });

    // ----- halving -----
    ov('supply', () => {
      if (!supX) return null;
      const x = [], y = [];
      for (let i = 365; i < supX.v.length; i += 3) { const tm = supX.t0 + i * DAY; if (tm < toT('2010-01-01')) continue; const f = (supX.v[i] - supX.v[i - 365]) / supX.v[i]; if (f > 0) { x.push(tm); y.push(f); } }
      return { traces: [ln(nm('אינפלציה % לשנה', 'Inflation % p.a.'), { x, y }, '#f2a900', { ht: '%{y:.2%}' })],
        layout: { showlegend: false, yaxis: { type: 'log', title: { text: nm('קצב אינפלציה % לשנה', 'Inflation rate % p.a.') }, tickformat: ',.2%' }, xaxis: xDate() }, end: toT('2040-12-01') };
    }, { defRange: null });
    // Cycle Low Multiple (charts.bitbo.io/cycle-low-multiple, model by @ChartsBtc): each era = 730 days either side of a
    // halving; value = price / lowest price of that era so far
    add('halving', 'cyclelow', null);
    ov('cyclelow', () => {
      const H = HALVINGS.concat([NEXT_HALVING_EST]); const tr = [];
      H.forEach((h, j) => {
        const from = Math.max(h - 730 * DAY, j === 0 ? toT('2012-01-01') : 0), to = Math.min(h + 730 * DAY, end);
        if (from > end) return;
        let lo = Infinity; for (let tm = from; tm <= h + 730 * DAY && tm <= end; tm += DAY) { const v = at(P, tm); if (v > 0 && v < lo) lo = v; }
        const x = [], y = [], cd = [];
        for (let tm = from; tm <= to; tm += DAY) { const v = at(P, tm); if (v > 0) { x.push(Math.round((tm - h) / DAY)); y.push(v / lo); cd.push(isoD(tm) + ' · ' + usdFull(v)); } }
        tr.push({ type: 'scatter', mode: 'lines', name: nm('עידן ', 'Era ') + (j + 1) + ' (' + new Date(h * 1000).getUTCFullYear() + ')', x, y, customdata: cd, line: { color: DEF[j % DEF.length], width: 1.6 },
          hovertemplate: nm('מכפיל: ', 'Mult: ') + '%{y:,.2f}<br>%{customdata}<extra></extra>' });
      });
      return { xNum: true, xTitle: nm('ימים מההאלווינג', 'Days from halving'), traces: tr,
        layout: { legend: { x: 0.98, y: 0.1 }, yaxis: { type: 'log', title: { text: nm('מכפיל (מחיר נוכחי / מחיר השפל של העידן)', 'Multiple (current price / cycle low price)') }, tickformat: ',.1f' },
          xaxis: { type: 'linear', title: { text: nm('ימים מההאלווינג', 'Days from halving') }, nticks: 16, range: [-730, 730] }, shapes: [{ type: 'line', xref: 'x', yref: 'paper', x0: 0, x1: 0, y0: 0, y1: 1, line: { color: '#9aa3b5', width: 1, dash: 'dot' } }] } };
    });
    // ===================================================================================
    // Group 1 (2026-12-01): more Bitbo charts. Layouts follow charts.bitbo.io (Plotly specs read
    // 2026-12-01); data from our own sources: price history, FRED, CoinMetrics, CMC, alternative.me,
    // mempool.space (via GitHub Actions) and Binance funding (browser).
    // ===================================================================================
    const rawS = (k, from) => { const r = (state.raw && state.raw[k]) || []; const x = [], y = []; r.forEach(([tm, v]) => { if (tm >= (from || 0) && fin(v)) { x.push(tm); y.push(v); } }); return { x, y }; };
    const pctChg = (s, lag) => { const x = [], y = []; for (let i = lag; i < s.y.length; i++) if (s.y[i - lag] > 0) { x.push(s.x[i]); y.push((s.y[i] / s.y[i - lag] - 1) * 100); } return { x, y }; };
    const lagIdx = (s, days) => { // index lag that matches `days` for a sparse series (monthly / weekly)
      if (s.x.length < 3) return 1; const step = (s.x[s.x.length - 1] - s.x[0]) / (s.x.length - 1) / DAY; return Math.max(1, Math.round(days / step));
    };
    const barsPN = (name, s, o = {}) => Object.assign({ type: 'bar', name, x: s.x, y: s.y, yaxis: 'y2', marker: { color: s.y.map((v) => (v >= 0 ? '#00c853' : '#ff3d3d')) }, hovertemplate: '%{y:.2f}%' }, o);
    const right2 = { xaxis: xDate({ title: { text: nm('יום', 'Day') }, domain: [0, 0.9] }) };
    // macro layout shared by M2 / M1 / CPI / mortgage / Tether: level (left), YoY bars (y2), BTC price (y3, log)
    const macroYoY = (key, levelName, yTitle, from, o = {}) => () => {
      const lvl = o.daily ? sp(d.c[key], from) : rawS(key, from - 400 * DAY);
      if (lvl.x.length < 3) return null;
      const lag = o.daily ? (o.lagDays || 365) : lagIdx(lvl, o.lagDays || 365);
      let ch = pctChg(lvl, lag);
      if (o.daily) { const m = { x: [], y: [] }; let last = ''; ch.x.forEach((tm, i) => { const k = isoD(tm).slice(0, 7); if (k !== last) { last = k; m.x.push(tm); m.y.push(ch.y[i]); } }); ch = m; }
      ch = { x: ch.x.filter((tm) => tm >= from), y: ch.y.filter((_, i) => ch.x[i] >= from) };
      const shown = { x: lvl.x.filter((tm) => tm >= from), y: lvl.y.filter((_, i) => lvl.x[i] >= from) };
      return { traces: [
        ln(levelName, shown, '#f2a900', { w: 2, hide: !!o.hideLevel, ht: o.levelHT || '%{y:,.1f}' }),
        barsPN(o.barName || 'YoY %', ch),
        ln(nm('מחיר ביטקוין', 'Bitcoin Price'), sp(P, from), '#00F294', { y3: true, ht: priceHT })],
      layout: { legend: legendBelow, bargap: 0.15,
        yaxis: Object.assign({ type: o.log ? 'log' : 'linear', title: { text: yTitle }, side: 'left', showgrid: true }, o.log ? { tickformat: ',.3s' } : { tickformat: ',.0f' },
          o.hideLevel ? { range: [Math.min(...shown.y), Math.max(...shown.y)], autorange: false } : {}),
        yaxis2: Object.assign({ type: 'linear', overlaying: 'y', side: 'right', anchor: 'x', showgrid: false, ticksuffix: '%', title: { text: o.barTitle || nm('שינוי שנתי %', 'YoY %') } }, o.y2Range ? { range: o.y2Range, autorange: false } : {}),
        yaxis3: { type: 'log', overlaying: 'y', side: 'right', anchor: 'free', position: 1, showgrid: false, tickformat: ',.0f', title: { text: PRICE_T } },
        xaxis: right2.xaxis, shapes: [hline(0, '#9aa3b5', 'dot', 'y2')] } };
    };
    const vsPrice = (key, name, yTitle, color, from, fmtHT) => () => {
      const s = rawS(key, from); if (s.x.length < 3) return null;
      return { traces: [ln(name, s, color, { w: 2, ht: fmtHT }), ln(nm('מחיר ביטקוין', 'Bitcoin Price'), sp(P, from), '#f2a900', { y2: true, ht: priceHT })],
        layout: { legend: legendBelow, yaxis: linAx(yTitle, { tickformat: ',.2~f' }), yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    };

    // ----- moving averages -----
    const crosses = (a, b, up) => { const out = []; for (let i = 1; i < P.v.length; i++) { const p0 = a[i - 1] - b[i - 1], p1 = a[i] - b[i]; if (fin(p0) && fin(p1) && (up ? p0 < 0 && p1 >= 0 : p0 > 0 && p1 <= 0)) out.push(tAt(P, i)); } return out; };
    const crossMarks = (ts, text) => ({ shapes: ts.map((tm) => vline(tm, '#9aa3b5', 'dot', 1.5)), annotations: ts.map((tm) => ({ x: isoD(tm), y: 0.97, xref: 'x', yref: 'paper', text, showarrow: false, textangle: -90, xanchor: 'right' })) });
    add('ma', 'pitop', null);
    ov('pitop', () => {
      const a = d.sma111, b = d.sma350.map((x) => x * 2);
      const cm = crossMarks(crosses(a, b, true).filter((tm) => tm >= F12), 'Pi Top');
      return { traces: [ln(PRICE_T, sp(P, F12), '#ada504', { ht: priceHT }), ln('SMA111d', ser(P, a, F12), '#0ffcf3', { ht: priceHT }), ln('SMA350d X 2', ser(P, b, F12), '#ff2cf3', { ht: priceHT })],
        layout: Object.assign({ legend: { x: 0.02, y: 0.98 }, yaxis: logAx(PRICE_T, { tickformat: ',.2f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) }, cm) };
    });
    add('ma', 'pibottom', null);
    ov('pibottom', () => {
      const e150 = d.ema150 = d.ema150 || ema(P.v, 150), s471 = (d.sma471 = d.sma471 || sma(P.v, 471)).map((x) => x * 0.745);
      const cm = crossMarks(crosses(e150, s471, false).filter((tm) => tm >= F12), 'Pi Bottom');
      return { traces: [ln(PRICE_T, sp(P, F12), '#ada504', { ht: priceHT }), ln('EMA150d', ser(P, e150, F12), '#0ffcf3', { ht: priceHT }), ln('SMA471d X 0.745', ser(P, s471, F12), '#ff2cf3', { ht: priceHT })],
        layout: Object.assign({ legend: { x: 0.02, y: 0.98 }, yaxis: logAx(PRICE_T, { tickformat: ',.2f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) }, cm) };
    });
    const expMA = (n) => { const v = P.v, out = new Array(v.length).fill(NaN); let s = 0; for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= n) s -= v[i - n]; out[i] = s / Math.min(i + 1, n); } return out; };
    add('ma', 'wma50', null);
    ov('wma50', () => ({ traces: [ln('SMA 50w', ser(P, expMA(350), F11), '#89CFF0', { w: 2, ht: priceHT }), ln(nm('מחיר סגירה יומי', 'Price end of day'), sp(P, F11), '#f2a900', { ht: priceHT })],
      layout: { legend: { x: 0.02, y: 0.98 }, yaxis: logAx(USD_T, { tickformat: ',.2f' }), xaxis: xDate({ title: { text: nm('חודש', 'Month') } }) } }));
    add('ma', 'wma300', null);
    ov('wma300', () => ({ traces: [ln(nm('ממוצע 300 שבועות', '300w MA'), ser(P, expMA(2100), F11), '#89CFF0', { w: 2, ht: priceHT }), ln(nm('מחיר ביטקוין', 'BTC Price'), sp(P, F11), '#f2a900', { ht: priceHT })],
      layout: { legend: { x: 0.02, y: 0.98 }, yaxis: logAx(USD_T, { tickformat: ',.2f' }), xaxis: xDate({ title: { text: nm('חודש', 'Month') } }) } }));
    add('ma', 'mult90', null);
    ov('mult90', () => { const m = d.sma90 = d.sma90 || sma(P.v, 90);
      return { traces: [ln(nm('מכפיל 90 יום', '90 Day Multiple'), ser(P, P.v.map((x, i) => x / m[i]), F11), '#f2a900', { ht: '%{y:.2f}' })],
        layout: { showlegend: false, yaxis: linAx(nm('מחיר / ממוצע 90 יום', 'Price / 90 days average'), { tickformat: ',.2f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }), shapes: [hline(1, '#9aa3b5', 'dot')] } }; });

    // ----- indicators -----
    add('indicators', 'temperature', null);
    ov('temperature', () => {
      const v = P.v, W = 1460, out = new Array(v.length).fill(NaN); let s = 0, q = 0;
      for (let i = 0; i < v.length; i++) { s += v[i]; q += v[i] * v[i]; if (i >= W) { s -= v[i - W]; q -= v[i - W] * v[i - W]; } const n = Math.min(i + 1, W), m = s / n, sd = Math.sqrt(Math.max(0, q / n - m * m)); if (i > 30 && sd > 0) out[i] = (v[i] - m) / sd; }
      const t = ser(P, out, toT('2014-07-01'));
      return { traces: [{ type: 'scatter', mode: 'markers', name: nm('טמפרטורת מחיר', 'Bitcoin Price Temperature'), x: t.x, y: t.y, hovertemplate: 'BPT %{y:.2f}<extra></extra>',
        marker: { size: 4, color: t.y, colorscale: [[0, '#0000ff'], [0.25, '#00ffff'], [0.5, '#00ff00'], [0.75, '#ffff00'], [1, '#ff0000']], cmin: -1, cmax: 6, colorbar: { title: { text: 'BPT', side: 'right' }, thickness: 10 } } }],
      layout: { showlegend: false, yaxis: linAx(nm('טמפרטורת מחיר ביטקוין', 'Bitcoin Price Temperature'), { tickformat: ',.2f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    // Fear & Greed (alternative.me daily history, fetched by Actions)
    const FG = d.c.fng_hist, FGF = toT('2018-02-01');
    const FG_CS = [[0, '#ff0000'], [0.25, '#ff8c00'], [0.5, '#ffff00'], [0.75, '#7cfc00'], [1, '#00c800']];
    const fgMA = (n) => (FG ? ser(FG, sma(FG.v, n), FGF) : { x: [], y: [] });
    add('indicators', 'fng', null);
    ov('fng', () => {
      if (!FG) return null; const pr = sp(P, FGF), col = pr.x.map((tm) => at(FG, tm));
      const fi = ser(FG, FG.v, FGF), m30 = fgMA(30);
      return { traces: [{ type: 'scatter', mode: 'markers', name: nm('מחיר בדולר', 'Price USD'), x: pr.x, y: pr.y, customdata: col, hovertemplate: '$%{y:,.0f} · F&G %{customdata}<extra></extra>',
        marker: { size: 4, color: col, colorscale: FG_CS, cmin: 0, cmax: 100, colorbar: { title: { text: nm('פחד ותאוות בצע', 'Fear & Greed'), side: 'right' }, thickness: 10, x: 1.08 } } },
        { type: 'scatter', mode: 'markers', name: 'F&G 30d MA', x: m30.x, y: m30.y, yaxis: 'y2', visible: 'legendonly', marker: { size: 3, color: m30.y, colorscale: FG_CS, cmin: 0, cmax: 100 }, hovertemplate: '%{y:.1f}' },
        { type: 'scatter', mode: 'markers', name: nm('מדד F&G', 'F&G Index'), x: fi.x, y: fi.y, yaxis: 'y2', visible: 'legendonly', marker: { size: 3, color: fi.y, colorscale: FG_CS, cmin: 0, cmax: 100 }, hovertemplate: '%{y:.0f}' }],
      layout: { legend: legendBelow, yaxis: logAx(nm('מחיר בדולר', 'USD price'), { tickformat: ',.0f' }), yaxis2: y2({ type: 'linear', range: [0, 100], autorange: false, title: { text: 'F&G' } }), xaxis: xDate() } };
    });
    add('indicators', 'fng100', null);
    ov('fng100', () => {
      if (!FG) return null; const m = fgMA(100);
      return { traces: [{ type: 'scatter', mode: 'markers', name: nm('ממוצע 100 יום של פחד ותאוות בצע', 'Fear and Greed 100 day MA'), x: m.x, y: m.y, yaxis: 'y2', hovertemplate: 'F&G 100d %{y:.1f}<extra></extra>',
        marker: { size: 4, color: m.y, colorscale: FG_CS, cmin: 20, cmax: 80, colorbar: { title: { text: 'F&G 100d', side: 'right' }, thickness: 10, x: 1.08 } } },
        ln(nm('מחיר ביטקוין (דולר)', 'Bitcoin Price (USD)'), sp(P, FGF), '#ffa500', { w: 2, ht: priceHT })],
      layout: { legend: legendBelow, yaxis: logAx(nm('מחיר בדולר', 'USD Price'), { side: 'left', tickformat: ',.0f' }), yaxis2: y2({ type: 'linear', title: { text: nm('ממוצע נע פחד ותאוות בצע', 'Fear & Greed Moving Average') } }), xaxis: xDate() } };
    });
    // Funding rate: Binance BTCUSDT perpetual, daily average of the 8-hour rates (fetched in the browser)
    add('indicators', 'funding', null);
    ov('funding', () => {
      if (!FUND.data) { loadFunding(); return null; }
      const f = FUND.data, from = toT('2022-05-16');
      const s = { x: f.x.filter((tm) => tm >= from), y: f.y.filter((_, i) => f.x[i] >= from) };
      return { traces: [{ type: 'bar', name: nm('מימון', 'Funding Rate'), x: s.x, y: s.y, marker: { color: s.y.map((v) => (v >= 0 ? '#00c853' : '#ff3d3d')) }, hovertemplate: '%{y:.4f}%<extra></extra>' },
        ln(nm('מחיר ביטקוין', 'BTC Price'), sp(P, from), '#f2a900', { y2: true, ht: priceHT })],
      layout: { legend: legendBelow, bargap: 0, yaxis: linAx(nm('מימון (%)', 'Funding Rate (%)'), { side: 'right', tickformat: '.3f' }),
        yaxis2: { type: 'log', overlaying: 'y', side: 'left', showgrid: false, title: { text: PRICE_T }, tickformat: ',.0f' }, xaxis: xDate() } };
    });

    // ----- price -----
    // cycle tops (exact day = max close within ±90 days of the known top) and the following lows
    const TOPS = ['2011-06-08', '2013-12-04', '2017-12-17', '2021-11-08', '2025-10-06'].map((s) => {
      const c = toT(s); let best = c, bv = 0; for (let tm = c - 90 * DAY; tm <= c + 90 * DAY; tm += DAY) { const v = at(P, tm); if (v > bv) { bv = v; best = tm; } } return { t: best, v: bv };
    });
    const cycles = TOPS.map((tp, j) => { const lim = j + 1 < TOPS.length ? TOPS[j + 1].t : end; let lo = tp.t, lv = tp.v; for (let tm = tp.t; tm <= lim; tm += DAY) { const v = at(P, tm); if (v > 0 && v < lv) { lv = v; lo = tm; } } return { top: tp, low: { t: lo, v: lv } }; });
    add('price', 'nlb', null);
    ov('nlb', () => { const v = P.v, out = new Array(v.length); let m = Infinity; for (let i = v.length - 1; i >= 0; i--) { if (fin(v[i]) && v[i] < m) m = v[i]; out[i] = m; }
      return { traces: [ln(nm('מחיר "לעולם לא מסתכל אחורה"', 'Never Look Back Price'), ser(P, out), '#f2a900', { w: 2, ht: priceHT })],
        layout: { showlegend: false, yaxis: logAx(USD_T, { tickformat: ',.2f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } }; });
    add('price', 'bearmarkets', null);
    ov('bearmarkets', () => {
      const pr = sp(P, F11), bear = pr.y.map((v, i) => (cycles.some((c) => pr.x[i] >= c.top.t && pr.x[i] <= c.low.t) ? v : null));
      const lows = cycles.filter((c) => c.low.t > c.top.t);
      return { traces: [ln(nm('שוק שורי', 'Bull Market'), pr, '#f2a900', { ht: priceHT }), ln(nm('שוק דובי', 'Bear Market'), { x: pr.x, y: bear }, '#FF0000', { w: 2, ht: priceHT }),
        { type: 'scatter', mode: 'markers+text', name: nm('ירידה בשוק הדובי', 'Bear Drawdown'), x: lows.map((c) => c.low.t), y: lows.map((c) => c.low.v), text: lows.map((c) => (100 * (c.low.v / c.top.v - 1)).toFixed(1) + '%'),
          textposition: 'bottom center', textfont: { color: '#FF0000', size: 12 }, marker: { color: '#FF0000', size: 7 }, hovertemplate: '$%{y:,.0f} · %{text}<extra></extra>' }],
      layout: { legend: { x: 0.02, y: 0.98 }, yaxis: logAx(USD_T, { side: 'left', tickformat: ',.2f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    add('price', 'roipeaks', null);
    ov('roipeaks', () => {
      const cols = ['#0000FF', 'red', 'orange', 'green', '#00FFFF'];
      const tr = TOPS.map((tp, j) => { const nx = TOPS[j + 1], to = nx ? nx.t : end, x = [], y = [], cd = [];
        for (let tm = tp.t, k = 1; tm <= to; tm += DAY, k++) { const v = at(P, tm); if (v > 0) { x.push(k); y.push(v / tp.v); cd.push(isoD(tm)); } }
        const y0 = new Date(tp.t * 1000).getUTCFullYear(), y1 = nx ? new Date(nx.t * 1000).getUTCFullYear() : nm('היום', 'Now');
        return { type: 'scatter', mode: 'lines', name: nm('שיא ', 'Peak ') + (j + 1) + '-' + (nx ? j + 2 : nm('היום', 'Current Day')) + ' (' + y0 + '-' + y1 + ')', x, y, customdata: cd, line: { color: cols[j], width: 1.6 }, hovertemplate: 'ROI %{y:.2f}x · %{customdata}<extra></extra>' }; });
      return { xNum: true, traces: tr, layout: { legend: { x: 0.02, y: 0.98 }, yaxis: { type: 'log', title: { text: 'ROI' }, tickformat: ',.2~f' },
        xaxis: { type: 'linear', title: { text: nm('ימים מאז שיא המחיר', 'Days Since Price Peak') }, nticks: 16 }, shapes: [hline(1, '#9aa3b5', 'dash', 'y', 2)] } };
    });
    add('price', 'dayshigher', null);
    ov('dayshigher', () => {
      const pr = sp(P), sorted = pr.y.slice().sort((a, b) => a - b), n = sorted.length;
      const higher = pr.y.map((v) => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] <= v) lo = m + 1; else hi = m; } return n - lo; });
      return { traces: [{ type: 'scatter', mode: 'markers', name: nm('מחיר סגירה יומי', 'Price end of day'), x: pr.x, y: pr.y, customdata: higher,
        hovertemplate: '$%{y:,.2f}<br>' + nm('ימים שנסגרו גבוה יותר: ', 'Days closed higher: ') + '%{customdata:,}<extra></extra>',
        marker: { size: 4, color: higher, colorscale: [[0, '#0000ff'], [0.25, '#00ffff'], [0.5, '#00ff00'], [0.75, '#ffff00'], [1, '#ff0000']], cmin: 0, cmax: 500, colorbar: { title: { text: nm('ימים גבוהים יותר', 'Days higher'), side: 'right' }, thickness: 10 } } }],
      layout: { showlegend: false, yaxis: logAx(USD_T, { tickformat: ',.2f' }), xaxis: xDate() } };
    });
    // BTC dominance: weekly seed (TradingView CRYPTOCAP:BTC.D) + daily CMC snapshots; ETH / stablecoin shares from
    // CoinMetrics caps divided by the implied total market cap (BTC cap / BTC dominance)
    const domSeries = () => {
      const seed = rawS('btc_dom_seed'), daily = (state.raw && state.raw.dom_daily) || [];
      const MCp = d.c.market_cap; if (seed.x.length < 10 || !MCp) return null;
      const dmap = new Map(daily.map((r) => [Math.floor(r[0] / DAY) * DAY, r]));
      const x = [], b = [], e = [], s = [], o = []; let j = 0;
      for (let tm = toT('2015-08-10'); tm <= end; tm += DAY) {
        const r = dmap.get(tm); let bd;
        if (r) bd = r[1]; else { while (j + 1 < seed.x.length && seed.x[j + 1] <= tm) j++; const t0 = seed.x[j], t1 = seed.x[j + 1]; bd = t1 ? seed.y[j] + (seed.y[j + 1] - seed.y[j]) * (tm - t0) / (t1 - t0) : seed.y[j]; }
        const tot = at(MCp, tm) / (bd / 100); if (!(tot > 0)) continue;
        const ed = r && r[2] ? r[2] : 100 * (at(d.c.eth_cap, tm) || 0) / tot;
        const sd = r && r[3] ? r[3] : 100 * ((at(d.c.usdt_cap, tm) || 0) + (at(d.c.usdc_cap, tm) || 0)) / tot;
        x.push(tm); b.push(bd); e.push(ed); s.push(sd); o.push(Math.max(0, 100 - bd - ed - sd));
      }
      return { x, b, e, s, o };
    };
    add('price', 'dominance', null);
    ov('dominance', () => { const D = domSeries(); if (!D) return null; const a = (name, y, c, hide) => ln(name, { x: D.x, y }, c, { hide, ht: '%{y:.2f}%', extra: { fill: 'tozeroy' } });
      return { traces: [a('BTC', D.b, 'rgb(242,144,0)'), a('ETH', D.e, 'rgb(98,126,234)', true), a(nm('מטבעות יציבים', 'Stablecoins'), D.s, 'rgb(38,161,123)', true), a(nm('אחרים', 'Others'), D.o, 'rgb(75,85,110)', true)],
        layout: { legend: legendBelow, yaxis: linAx('', { side: 'right', ticksuffix: '%', range: [0, 100] }), xaxis: xDate() } }; });
    add('price', 'flippening', null);
    ov('flippening', () => { const E = d.c.eth_cap, MCp = d.c.market_cap; if (!E || !MCp) return null; const from = toT('2015-08-08'), btc = sp(MCp, from);
      return { traces: [ln('BTC', btc, '#f2a900', { y2: true, hide: true, ht: '$%{y:,.3s}' }), ln('ETH', sp(E, from), '#95bae0', { y2: true, hide: true, ht: '$%{y:,.3s}' }),
        ln(nm('פליפנינג %', 'Flippening %'), mapS(btc, (v, tm) => at(E, tm) / v), '#00F294', { w: 2, ht: '%{y:.2%}' })],
      layout: { legend: legendBelow, yaxis: linAx(nm('פליפנינג % (שווי ETH / שווי BTC)', 'Flippening % (ETH cap / BTC cap)'), { tickformat: '.0%' }),
        yaxis2: y2({ type: 'log', title: { text: nm('שווי שוק', 'Market Cap') }, tickformat: '$,.2s', range: [8, 13], autorange: false }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }), shapes: [hline(1, '#9aa3b5', 'dot')] } }; });

    // ----- halving -----
    add('halving', 'comparebull', null);
    ov('comparebull', () => {
      // breakout = first daily close above the previous cycle top; each era is scaled to the current era's breakout price
      const brk = TOPS.slice(0, 4).map((tp) => { for (let tm = tp.t + 365 * DAY; tm <= end; tm += DAY) { const v = at(P, tm); if (v > tp.v) return { t: tm, v }; } return null; });
      const cur = brk[3]; if (!cur) return null;
      const tr = brk.map((b, j) => { if (!b) return null; const to = j < 3 && brk[j + 1] ? Math.min(b.t + 1242 * DAY, brk[j + 1].t) : end, x = [], y = [], cd = [];
        for (let tm = b.t, k = 1; tm <= to; tm += DAY, k++) { const v = at(P, tm); if (v > 0) { x.push(k); y.push(v / b.v * cur.v); cd.push([isoD(tm), usdFull(v)]); } }
        return { type: 'scatter', mode: 'lines', name: nm('עידן ', 'Era ') + (j + 2), x, y, customdata: cd, line: { color: DEF[j], width: 1.6 },
          hovertemplate: nm('עידן ', 'Era ') + (j + 2) + ' · %{customdata[0]}<br>' + nm('יום ', 'Day ') + '%{x} · ' + nm('מנורמל ', 'scaled ') + '$%{y:,.0f} · ' + nm('בפועל ', 'actual ') + '%{customdata[1]}<extra></extra>' }; }).filter(Boolean);
      const last = tr[tr.length - 1]; let pk = 0; last.y.forEach((v, i) => { if (v > last.y[pk]) pk = i; });
      return { xNum: true, traces: tr, layout: { legend: { x: 0.98, xanchor: 'right', y: 0.05 }, yaxis: { type: 'log', title: { text: nm('מחיר ביטקוין מנורמל לעידן התגמול הנוכחי', 'Bitcoin price scaled to current reward era') }, tickformat: ',.0f' },
        xaxis: { type: 'linear', title: { text: nm('ימים אחרי הפריצה', 'Days After Breakout') }, nticks: 16 },
        shapes: [{ type: 'line', xref: 'x', yref: 'paper', x0: last.x[pk], x1: last.x[pk], y0: 0, y1: 1, line: { color: 'grey', width: 1.5, dash: 'dot' } }],
        annotations: [{ x: last.x[pk], y: 0.98, xref: 'x', yref: 'paper', text: nm('שיא העידן הנוכחי', 'Current era ATH'), showarrow: false, xanchor: 'left' }] } };
    });

    // ----- mining -----
    add('mining', 'retarget', null);
    ov('retarget', () => { const s = rawS('retarget'); if (s.x.length < 2) return null;
      return { traces: [ln(nm('ימים משוערים עד ההתאמה', 'Estimated Days Until Retarget'), s, '#f2a900', { w: 2, ht: '%{y:.2f} ' + nm('ימים', 'days') })],
        layout: { showlegend: false, yaxis: linAx(nm('ימים משוערים עד התאמת הקושי', 'Estimated Days Until Retarget'), { tickformat: '.1f', rangemode: 'tozero' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } }; });
    add('mining', 'blocktime', null);
    ov('blocktime', () => { const H = d.c.hash_rate, Df = d.c.difficulty; if (!H || !Df) return null;
      const raw = H.v.map((h, i) => { const df = at(Df, tAt(H, i)); return h > 0 && df > 0 ? df * 4294967296 / (h * 1e12) / 60 : NaN; });
      const sm = sma(raw, 7), m30 = sma(raw, 30);
      return { traces: [ln(nm('זמן בלוק ממוצע (גולמי)', 'Avg BTC Block Time (raw data)'), ser(H, raw, F11), '#f2a900', { hide: true, ht: '%{y:.2f} min' }),
        ln(nm('זמן בלוק ממוצע (7 ימים)', 'Avg BTC Block Time (7-day MA)'), ser(H, sm, F11), '#00B8D9', { ht: '%{y:.2f} min' }),
        ln(nm('זמן בלוק ממוצע (30 יום)', 'Avg BTC Block Time (30-day MA)'), ser(H, m30, F11), '#00F294', { hide: true, ht: '%{y:.2f} min' })],
      layout: { legend: legendBelow, yaxis: linAx(nm('דקות לבלוק', 'Minutes per block'), { tickformat: '.1f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }), shapes: [hline(10, '#9aa3b5', 'dot')] } }; });

    // electric floor (Bitbo "Electric Floor Cost"); "custom cost" = your J/TH and $/kWh (localStorage btc-charts-efloor)
    add('mining', 'efloor', null);
    {
      const efBuild = () => {
        const Df = d.c.difficulty; if (!Df) return null;
        const mid = efloor(Df, EF_KWH), lo = efloor(Df, EF_LOW), hi = efloor(Df, EF_HIGH); if (!mid) return null;
        let cu = null; try { cu = JSON.parse(localStorage.getItem('btc-charts-efloor') || 'null'); } catch (_) { cu = null; }
        const from = toT('2011-01-01'), tr = [
          ln(nm('עלות חשמל גבוהה ($' + EF_HIGH + '/קוט"ש)', 'High power cost ($' + EF_HIGH + '/kWh)'), ser(Df, hi.v, from), 'rgba(94,160,214,0.35)', { w: 1, ht: '$%{y:,.0f}' }),
          ln(nm('עלות חשמל נמוכה ($' + EF_LOW + '/קוט"ש)', 'Low power cost ($' + EF_LOW + '/kWh)'), ser(Df, lo.v, from), 'rgba(94,160,214,0.35)', { w: 1, ht: '$%{y:,.0f}' }),
          ln(nm('רצפת עלות החשמל', 'Electric Floor Cost'), ser(Df, mid.v, from), '#5EA0D6', { w: 2, ht: '$%{y:,.0f}' }),
          ln(nm('מחיר ביטקוין', 'Bitcoin Price (USD)'), ser(P, P.v, from), '#E0A526', { w: 1.6, ht: '$%{y:,.0f}' })];
        if (cu && cu.jth > 0 && cu.kwh > 0) { const c2 = efloor(Df, cu.kwh, cu.jth); tr.push(ln(nm('עלות מותאמת (' + cu.jth + ' J/TH, $' + cu.kwh + ')', 'Custom cost (' + cu.jth + ' J/TH, $' + cu.kwh + ')'), ser(Df, c2.v, from), '#9b59b6', { w: 1.6, dash: 'dash', ht: '$%{y:,.0f}' })); }
        return { traces: tr, layout: { legend: legendBelow, yaxis: logAx(nm('מחיר ביטקוין (USD)', 'Bitcoin Price (USD)')), xaxis: xDate({ title: { text: nm('יום', 'Day') } }),
          shapes: HALVINGS.map((h) => vline(h, '#9aa3b5', 'dot')) } };
      };
      const sp = L.find((x) => x.id === 'efloor'), fig = figure(efBuild);
      if (sp) { sp.build = (box) => {
        if (state.thumbMode) return fig(box);
        let cu = null; try { cu = JSON.parse(localStorage.getItem('btc-charts-efloor') || 'null'); } catch (_) { cu = null; }
        const he = I.lang === 'he', bar = el('div', 'ef-bar'), plot = el('div', 'ef-plot');
        bar.innerHTML = '<span>' + (he ? 'עלות מותאמת:' : 'Custom cost:') + '</span><label>J/TH <input type="number" step="0.1" min="1" value="' + (cu ? cu.jth : EF_NOW) + '"></label>' +
          '<label>' + (he ? '$ לקוט"ש' : '$ per kWh') + ' <input type="number" step="0.005" min="0.001" value="' + (cu ? cu.kwh : EF_KWH) + '"></label><button type="button" class="ef-add">' + (cu ? (he ? 'עדכן' : 'Update') : (he ? 'הוסף לגרף' : 'Add to chart')) + '</button>' +
          (cu ? '<button type="button" class="ef-del">' + (he ? 'הסר' : 'Remove') + '</button>' : '') + '<span class="muted">' + (he ? 'עקומת המכונות נשמרת, ומוזזת כך שהיום = ה-J/TH שלך.' : 'The hardware curve is kept, scaled so today = your J/TH.') + '</span>';
        box.append(bar, plot);
        const r = fig(plot);
        const [ij, ik] = bar.querySelectorAll('input');
        bar.querySelector('.ef-add').addEventListener('click', () => { const jth = +ij.value, kwh = +ik.value; if (jth > 0 && kwh > 0) { try { localStorage.setItem('btc-charts-efloor', JSON.stringify({ jth, kwh })); } catch (_) { /* ignore */ } route(); } });
        const del = bar.querySelector('.ef-del'); if (del) del.addEventListener('click', () => { try { localStorage.removeItem('btc-charts-efloor'); } catch (_) { /* ignore */ } route(); });
        return r;
      }; }
    }

    // ----- risk (2026-12-02): our 0-1 risk model inspired by Into The Cryptoverse (scripts/risk_model.py) -----
    // data/risk_price.json, risk_onchain.json, risk_sum.json, risk_stbr.json (daily) + data/risk_meta.json
    // (log-regression bands, components, band statistics, multi-asset table). Every chart has a "reading now" box above it.
    {
      const RISK_CS = [[0, '#2563eb'], [0.2, '#16a34a'], [0.4, '#a3c936'], [0.6, '#eab308'], [0.8, '#f97316'], [1, '#dc2626']];
      const RM = () => window.__riskMeta || null;
      const rkEsc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      if (!window.__riskMetaP) {
        window.__riskMetaP = (async () => {
          for (const b of bases()) { try { const j = await window.BTC_BOOT.getJSON(b + 'risk_meta.json'); if (j && j.current) return j; } catch (_) { /* next */ } }
          return null;
        })().then((j) => { window.__riskMeta = j; if (j && fin(state.live.price) && window.__riskLive) window.__riskLive(state.live.price, true); if (j && /^#c-(risk|logreg|stbr|modelboard|models|cycscen|rainbow)/.test(location.hash)) route(); return j; });
      }
      const he = () => I.lang === 'he';
      const f2 = (v) => (fin(v) ? v.toFixed(2) : '—');
      const pc = (v) => (fin(v) ? (v >= 0 ? '+' : '') + Math.round(v * 100) + '%' : '—');
      const bandOf = (r) => (r < 0.2 ? 0 : r < 0.4 ? 1 : r < 0.6 ? 2 : r < 0.8 ? 3 : 4);
      const BAND_N = [['נמוך מאוד', 'very low'], ['נמוך', 'low'], ['בינוני', 'medium'], ['גבוה', 'high'], ['גבוה מאוד', 'very high']];
      const BAND_C = ['#2563eb', '#16a34a', '#ca8a04', '#ea580c', '#dc2626'];
      // ---- live risk (2026-12-02): today's values are recomputed from the live BTC price with the parameters in
      // risk_meta.live (scripts/risk_model.py live_params; live_calc there is the Python mirror of this code) ----
      const ltD = (tm) => Math.log10(Math.max((tm - GENESIS) / DAY, 1));
      const envAt = (e, tm, v) => { let u = e.top[0] + e.top[1] * ltD(tm), l0 = e.bottom[0] + e.bottom[1] * ltD(tm); if (u - l0 < 0.2) { const mid = (u + l0) / 2; u = mid + 0.1; l0 = mid - 0.1; } return Math.min(1, Math.max(0, (v - l0) / (u - l0))); };
      const riskCalc = (Lv, price, tm) => {
        const band = envAt(Lv.env, tm, Math.log10(price) - (Lv.a + Lv.b * ltD(tm)));
        const e = Math.log(price / ((Lv.sum199 + price) / 200)), q = Lv.ext_q;
        let i = 0; while (i < q.length && q[i] < e) i++;
        const pct = i === 0 ? 0 : i >= q.length ? 1 : (i - 1 + (e - q[i - 1]) / ((q[i] - q[i - 1]) || 1)) / (q.length - 1);
        const pr = Math.min(1, Math.max(0, 0.65 * band + 0.35 * pct));
        const oc = (envAt(Lv.env_mv, tm, Math.log(price / Lv.real_price)) + envAt(Lv.env_mt, tm, Math.log(Lv.thermo_k * price))) / 2;
        return { price: pr, onchain: oc, sum: (pr + oc) / 2, stbr: price / ((Lv.sum139 + price) / 140) };
      };
      // ---- tools (2026-12-02, ITC item 7): DCA by risk level, and an exit planner (sell ladder by risk level) ----
      add('calc', 'riskdca', (box) => riskDca(box), { wide: true, html: true });
      add('calc', 'exitplan', (box) => exitPlan(box), { wide: true, html: true });
      const BANDS5 = [[0, 0.2], [0.2, 0.4], [0.4, 0.6], [0.6, 0.8], [0.8, 1.01]];
      const fx = (v, n) => (fin(v) ? Number(v).toFixed(n) : '—');
      const riskDca = (box) => {
        const H = he(), form = el('div', 'calc'); box.dir = H ? 'rtl' : 'ltr';
        const asset = el('select'); [['BTC', 'ביטקוין (BTC)'], ['ETH', 'את\'ריום (ETH)'], ['SOL', 'סולנה (SOL)'], ['BNB', 'BNB']].forEach(([v, x]) => { if (v === 'BTC' || (d.c['risk_' + v.toLowerCase()] && state.raw['px_' + v.toLowerCase()])) asset.append(new Option(H ? x : v, v)); }); field(form, H ? 'נכס' : 'Asset', asset);
        const amt = field(form, H ? 'סכום בסיס לכל קנייה ($)' : 'Base amount per buy ($)', Object.assign(el('input'), { type: 'number', min: '1', step: '1', value: '100' }));
        const freq = el('select'); [['7', H ? 'שבועי' : 'Weekly'], ['30', H ? 'חודשי' : 'Monthly']].forEach(([v, x]) => freq.append(new Option(x, v))); field(form, H ? 'תדירות' : 'Frequency', freq);
        const start = field(form, H ? 'תאריך התחלה' : 'Start date', Object.assign(el('input'), { type: 'date', value: '2020-01-01', min: '2012-01-01' }));
        const mult = el('div', 'rdca-mult'); mult.innerHTML = '<b>' + (H ? 'כמה לקנות בכל רמת סיכון (פי כמה מסכום הבסיס):' : 'How much to buy at each risk level (times the base amount):') + '</b>';
        const DEF = [3, 2, 1, 0.5, 0]; const mIn = BANDS5.map((b, i) => { const l = el('label', null, b[0].toFixed(1) + '–' + Math.min(1, b[1]).toFixed(1)); const inp = Object.assign(el('input'), { type: 'number', min: '0', step: '0.5', value: String(DEF[i]) }); l.append(inp); mult.append(l); return inp; });
        const sellL = el('label', 'rdca-sell'); const sellOn = Object.assign(el('input'), { type: 'checkbox' }); const sellPct = Object.assign(el('input'), { type: 'number', min: '1', max: '50', step: '1', value: '5' });
        sellL.append(sellOn, document.createTextNode(H ? ' גם למכור כשהסיכון מעל 0.8: ' : ' Also sell when risk is above 0.8: '), sellPct, document.createTextNode(H ? '% מההחזקה בכל מועד קנייה' : '% of holdings on each buy date')); mult.append(sellL);
        const [out, cells] = outCells([['inv', H ? 'הושקע (לפי סיכון)' : 'Invested (risk-based)'], ['val', H ? 'שווי היום (לפי סיכון)' : 'Value today (risk-based)'], ['roi', H ? 'תשואה (לפי סיכון)' : 'Return (risk-based)'], ['avg', H ? 'מחיר קנייה ממוצע (לפי סיכון)' : 'Average cost (risk-based)'], ['roi0', H ? 'תשואה ב-DCA רגיל' : 'Return, plain DCA'], ['avg0', H ? 'מחיר ממוצע ב-DCA רגיל' : 'Average cost, plain DCA']]);
        const now = el('div', 'rk-example'), lg = el('div', 'legend'), chBox = el('div', 'chart short'), note = el('p', 'muted');
        note.textContent = H ? 'חשוב: הבדיקה משתמשת במודל הסיכון של היום, שכבר "מכיר" את כל ההיסטוריה (גם את השיאים והתחתיות שהיו). לכן התוצאות על העבר טובות יותר ממה שהיה אפשר להשיג באמת בזמן אמת. זה כלי לתכנון משמעת, לא הבטחה ולא ייעוץ השקעות.' : 'Important: the backtest uses today\'s risk model, which already "knows" all of history (including past tops and lows). So past results look better than what was really achievable in real time. It is a discipline-planning tool, not a promise or investment advice.';
        box.replaceChildren(form, mult, now, out, lg, chBox, note);
        const c = makeChart(chBox, {}); const sV = line(c, [], COL.gold, { w: 2 }), sI = line(c, [], COL.gold, { w: 1.2, dash: true }), sV0 = line(c, [], COL.blue, { w: 2 }), sI0 = line(c, [], COL.blue, { w: 1.2, dash: true });
        const render = legend(c, lg, [{ s: sV, name: H ? 'שווי, לפי סיכון' : 'Value, risk-based', color: COL.gold }, { s: sI, name: H ? 'הושקע, לפי סיכון' : 'Invested, risk-based', color: COL.gold }, { s: sV0, name: H ? 'שווי, DCA רגיל' : 'Value, plain DCA', color: COL.blue }, { s: sI0, name: H ? 'הושקע, DCA רגיל' : 'Invested, plain DCA', color: COL.blue }]);
        const run = () => {
          const a = asset.value, R = a === 'BTC' ? d.c.risk_sum : d.c['risk_' + a.toLowerCase()], PX = a === 'BTC' ? d.P : mkCurve(state.raw['px_' + a.toLowerCase()]); if (!R || !PX) return;
          const base = Math.max(0, +amt.value || 0), step = +freq.value || 7, mm = mIn.map((x) => Math.max(0, +x.value || 0)), sp = sellOn.checked ? Math.min(0.5, Math.max(0, (+sellPct.value || 0) / 100)) : 0;
          let tm0 = Math.max(toT(start.value || '2020-01-01'), PX.t0, R.t0); if (!fin(tm0)) return;
          const bandI = (r) => { let i = 0; while (i < 4 && r >= BANDS5[i][1]) i++; return i; };
          let q = 0, inv = 0, cash = 0, q0 = 0, inv0 = 0, next = tm0; const V = [], I0 = [], V0 = [], II = [];
          const endT = PX.t0 + (PX.v.length - 1) * DAY;
          for (let tm = tm0; tm <= endT; tm += DAY) { const p = at(PX, tm), r = at(R, tm);
            if (tm >= next && p > 0) { next = tm + step * DAY; q0 += base / p; inv0 += base;
              if (fin(r)) { const k = mm[bandI(r)] * base; q += k / p; inv += k; if (sp > 0 && r >= 0.8 && q > 0) { const s = q * sp; q -= s; cash += s * p; } } }
            if (p > 0) { V.push({ time: tm, value: q * p + cash }); II.push({ time: tm, value: inv }); V0.push({ time: tm, value: q0 * p }); I0.push({ time: tm, value: inv0 }); } }
          const pN = PX.v[PX.v.length - 1], val = q * pN + cash, val0 = q0 * pN, roi = inv ? val / inv - 1 : NaN, roi0 = inv0 ? val0 / inv0 - 1 : NaN;
          cells.inv.textContent = usdFull(inv); cells.val.textContent = usdFull(val); cells.roi.textContent = pctFmt(roi, 0); cells.roi.style.color = roi >= 0 ? 'var(--ok)' : 'var(--bad)';
          cells.avg.textContent = q > 0 ? usdFull((inv - cash) / q > 0 ? (inv - cash) / q : inv / q) : '—'; cells.roi0.textContent = pctFmt(roi0, 0); cells.roi0.style.color = roi0 >= 0 ? 'var(--ok)' : 'var(--bad)'; cells.avg0.textContent = q0 > 0 ? usdFull(inv0 / q0) : '—';
          const rN = a === 'BTC' && window.__riskMeta ? window.__riskMeta.current.sum : R.v[R.v.length - 1], kN = mm[bandI(rN)];
          now.innerHTML = H ? '<b>מה לעשות היום לפי האסטרטגיה:</b> הסיכון של ' + a + ' עכשיו הוא <b>' + fx(rN, 2) + '</b>, כלומר תחום ' + BANDS5[bandI(rN)][0].toFixed(1) + '–' + Math.min(1, BANDS5[bandI(rN)][1]).toFixed(1) + '. לפי הטבלה שלך קונים פי ' + kN + ' מסכום הבסיס: <b>' + usdFull(kN * base) + '</b> בקנייה הבאה' + (sp > 0 && rN >= 0.8 ? ', ובנוסף מוכרים ' + Math.round(sp * 100) + '% מההחזקה.' : '.') + ' בהשוואה ל-DCA רגיל: ' + (roi > roi0 ? 'האסטרטגיה לפי סיכון הייתה מניבה תשואה גבוהה יותר (' + pctFmt(roi, 0) + ' מול ' + pctFmt(roi0, 0) + ').' : 'DCA רגיל היה מניב תשואה גבוהה יותר בתקופה הזו (' + pctFmt(roi0, 0) + ' מול ' + pctFmt(roi, 0) + ').')
            : '<b>What to do today by the strategy:</b> ' + a + '\'s risk now is <b>' + fx(rN, 2) + '</b>, band ' + BANDS5[bandI(rN)][0].toFixed(1) + '–' + Math.min(1, BANDS5[bandI(rN)][1]).toFixed(1) + '. Your table says buy ' + kN + 'x the base: <b>' + usdFull(kN * base) + '</b> on the next buy' + (sp > 0 && rN >= 0.8 ? ', and also sell ' + Math.round(sp * 100) + '% of holdings.' : '.') + ' Versus plain DCA: ' + (roi > roi0 ? 'the risk-based strategy would have returned more (' + pctFmt(roi, 0) + ' vs ' + pctFmt(roi0, 0) + ').' : 'plain DCA would have returned more over this period (' + pctFmt(roi0, 0) + ' vs ' + pctFmt(roi, 0) + ').');
          sV.setData(V); sI.setData(II); sV0.setData(V0); sI0.setData(I0); c.timeScale().fitContent(); render(null); c.render();
        };
        [asset, amt, freq, start, sellOn, sellPct].concat(mIn).forEach((i) => i.addEventListener('input', run)); run();
        return { html: true };
      };
      const mkCurve = (raw) => { if (!raw || !raw.length) return null; const t0 = raw[0][0], v = []; raw.forEach(([tm, x]) => { v[Math.round((tm - t0) / DAY)] = x; }); for (let i = 1; i < v.length; i++) if (v[i] === undefined) v[i] = v[i - 1]; return { t0, v }; };
      // exit planner: at which price would bitcoin's summary risk reach each level today (bisection on the live risk model)
      const priceForRisk = (lvl, tm) => { const m = window.__riskMeta; if (!m || !m.live) return NaN; let lo = 100, hi = 1e8; for (let k = 0; k < 60; k++) { const mid = Math.sqrt(lo * hi); if (riskCalc(m.live, mid, tm).sum < lvl) lo = mid; else hi = mid; } return Math.sqrt(lo * hi); };
      const exitPlan = (box) => {
        const H = he(), form = el('div', 'calc'); box.dir = H ? 'rtl' : 'ltr';
        const qty = field(form, H ? 'כמה ביטקוין יש לך' : 'How much bitcoin you hold', Object.assign(el('input'), { type: 'number', min: '0', step: '0.01', value: '1' }));
        const cost = field(form, H ? 'מחיר קנייה ממוצע ($)' : 'Average purchase price ($)', Object.assign(el('input'), { type: 'number', min: '0', step: '100', value: '40000' }));
        const LV = [0.6, 0.7, 0.8, 0.9, 0.95], DEFP = [0, 10, 20, 30, 30];
        const lad = el('div', 'rdca-mult'); lad.innerHTML = '<b>' + (H ? 'כמה אחוז מההחזקה למכור כשהסיכון מגיע לכל רמה:' : 'What % of holdings to sell when risk reaches each level:') + '</b>';
        const pIn = LV.map((l, i) => { const lb = el('label', null, (H ? 'סיכון ' : 'Risk ') + l.toFixed(2)); const inp = Object.assign(el('input'), { type: 'number', min: '0', max: '100', step: '5', value: String(DEFP[i]) }); lb.append(inp); lad.append(lb); return inp; });
        const res = el('div', 'rk-host'), note = el('p', 'muted');
        note.textContent = H ? 'איך זה מחושב: לכל רמת סיכון מוצא המחשבון את המחיר שבו הסיכון המסכם של ביטקוין יגיע לרמה הזו היום, לפי מודל הסיכון החי. ככל שהזמן עובר, קווי המודל עולים, ולכן גם המחירים בטבלה עולים מעצמם. כדאי לחזור לכלי מדי חודש. זה כלי תכנון, לא ייעוץ השקעות.' : 'How it works: for each risk level the calculator finds the price at which bitcoin\'s summary risk would reach that level today, using the live risk model. As time passes the model lines rise, so the prices in the table rise by themselves. Revisit the tool monthly. A planning tool, not investment advice.';
        box.replaceChildren(form, lad, res, note);
        const run = () => {
          const m = window.__riskMeta; if (!m || !m.live) { res.innerHTML = '<p class="muted">' + (H ? 'טוען את מודל הסיכון…' : 'Loading the risk model…') + '</p>'; return; }
          const Q = Math.max(0, +qty.value || 0), C = Math.max(0, +cost.value || 0), tm = Math.floor(Date.now() / 1000), p0 = fin(state.live && state.live.price) ? state.live.price : d.P.v[d.P.v.length - 1], r0 = m.current.sum;
          let left = Q, cash = 0, totPct = 0; const u = (v) => usdFull(v);
          const rows = LV.map((l, i) => { const pc = Math.max(0, +pIn[i].value || 0) / 100; totPct += pc; const pr = priceForRisk(l, tm), sell = Math.min(left, Q * pc); left -= sell; cash += sell * pr; return { l, pr, sell, proceeds: sell * pr, gain: C > 0 ? pr / C - 1 : NaN, done: r0 >= l }; });
          res.innerHTML = '<div class="rk-example">' + (H ? 'היום: מחיר <b>' + u(p0) + '</b>, סיכון מסכם <b>' + fx(r0, 2) + '</b>. אם תמכור לפי התוכנית בכל הרמות, תקבל בסך הכול <b>' + u(cash) + '</b> ותישאר עם <b>' + left.toFixed(4) + ' BTC</b>' + (totPct > 1.0001 ? ' (שים לב: סך האחוזים מעל 100%, אז המכירה נעצרת כשנגמרים המטבעות).' : '.') : 'Today: price <b>' + u(p0) + '</b>, summary risk <b>' + fx(r0, 2) + '</b>. Selling by the plan at every level gives <b>' + u(cash) + '</b> in total and leaves <b>' + left.toFixed(4) + ' BTC</b>' + (totPct > 1.0001 ? ' (note: the percentages add up to over 100%, so selling stops when the coins run out).' : '.')) + '</div>' +
            '<div class="rk-table" dir="' + (H ? 'rtl' : 'ltr') + '"><table><thead><tr><th>' + (H ? 'רמת סיכון' : 'Risk level') + '</th><th>' + (H ? 'המחיר שבו מגיעים לרמה (היום)' : 'Price that reaches it (today)') + '</th><th>' + (H ? 'מרחק מהמחיר עכשיו' : 'Distance from price now') + '</th><th>' + (H ? 'כמה למכור' : 'How much to sell') + '</th><th>' + (H ? 'תמורה' : 'Proceeds') + '</th><th>' + (H ? 'רווח על כל מטבע מול מחיר הקנייה' : 'Gain per coin vs your cost') + '</th></tr></thead><tbody>' +
            rows.map((r) => '<tr' + (r.done ? ' class="cy-open"' : '') + '><td><b>' + r.l.toFixed(2) + '</b>' + (r.done ? '<small class="mb-sub" style="color:#b45309">' + (H ? 'כבר מעל הרמה' : 'already above') + '</small>' : '') + '</td><td><b>' + u(r.pr) + '</b></td><td><bdi dir="ltr">' + pctFmt(r.pr / p0 - 1, 0) + '</bdi></td><td>' + r.sell.toFixed(4) + ' BTC</td><td>' + u(r.proceeds) + '</td><td><bdi dir="ltr">' + pctFmt(r.gain, 0) + '</bdi></td></tr>').join('') + '</tbody></table></div>';
        };
        [qty, cost].concat(pIn).forEach((i) => i.addEventListener('input', run)); run();
        if (window.__riskMetaP) window.__riskMetaP.then(() => run());
        return { html: true };
      };
      window.__riskLive = (price, force) => {
        const m = window.__riskMeta, dd = state.d; if (!m || !m.live || !fin(price) || !dd) return;
        const tt = todayT(); if (tt <= m.live.t_base) return; // parameters older than today's day are not used
        const r = riskCalc(m.live, price, tt), r4 = (x) => Math.round(x * 10000) / 10000;
        m.current = { price: r4(r.price), onchain: r4(r.onchain), sum: r4(r.sum), stbr: r4(r.stbr) }; m.last_price = price; m.live_at = Date.now();
        [['risk_sum', 'sum'], ['risk_price', 'price'], ['risk_onchain', 'onchain'], ['risk_stbr', 'stbr']].forEach(([k, f]) => {
          const S = dd.c[k]; if (!S || !S.v || !S.v.length) return;
          while (lastT(S) < tt) S.v.push(S.v[S.v.length - 1]);
          S.v[S.v.length - 1] = m.current[f];
        });
        const row = (m.table || []).find((x) => x.s === 'BTC'); if (row) { row.risk = m.current.sum; row.price_risk = m.current.price; row.onchain_risk = m.current.onchain; }
        if (!force && Date.now() - (window.__rkPaint || 0) < 5000) return;
        window.__rkPaint = Date.now();
        document.querySelectorAll('.rk-wrap, .rk-host').forEach((x) => { if (x.__rk) { try { x.__rk(); } catch (_) { /* ignore */ } } });
      };
      // hover / tap explanations for table rows (risk table + macro board): rows carry data-tip (escaped HTML)
      window.__rowTips = (box) => {
        let tip = document.getElementById('rk-tip');
        if (!tip) { tip = document.createElement('div'); tip.id = 'rk-tip'; tip.className = 'rk-tip'; document.body.appendChild(tip); }
        const place = (e) => { const w = tip.offsetWidth, h = tip.offsetHeight, x = Math.min(window.innerWidth - w - 8, Math.max(8, e.clientX - w / 2)), y = e.clientY + 18 + h > window.innerHeight ? e.clientY - h - 14 : e.clientY + 18; tip.style.left = x + 'px'; tip.style.top = y + 'px'; };
        const hide = () => { tip.style.display = 'none'; };
        box.querySelectorAll('tr[data-tip], th[data-tip], .rk-info[data-tip]').forEach((tr) => {
          tr.addEventListener('mouseenter', (e) => { tip.innerHTML = tr.dataset.tip; tip.dir = I.lang === 'he' ? 'rtl' : 'ltr'; tip.style.display = 'block'; place(e); });
          tr.addEventListener('mousemove', place);
          tr.addEventListener('mouseleave', hide);
          // touch: first tap shows the explanation, a second tap on the same row opens its chart
          tr.addEventListener('click', (e) => { if (!tr.dataset.go) { if (tip.style.display === 'block' && tip.dataset.row === '_' + tr.dataset.tip.length) { hide(); tip.dataset.row = ''; } else { tip.dataset.row = '_' + tr.dataset.tip.length; tip.innerHTML = tr.dataset.tip; tip.dir = I.lang === 'he' ? 'rtl' : 'ltr'; tip.style.display = 'block'; place(e); } return; } if (matchMedia('(hover: none)').matches && tip.dataset.row !== tr.dataset.go) { e.stopImmediatePropagation(); tip.dataset.row = tr.dataset.go; tip.innerHTML = tr.dataset.tip + '<p class="rk-tip-go">' + (I.lang === 'he' ? 'הקישו שוב לפתיחת הגרף' : 'Tap again to open the chart') + '</p>'; tip.dir = I.lang === 'he' ? 'rtl' : 'ltr'; tip.style.display = 'block'; place(e); } else hide(); }, true);
        });
        window.addEventListener('scroll', hide, { passive: true, once: true });
      };
      const tipAttr = (h) => ' data-tip="' + String(h).replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"';
      window.__tipAttr = tipAttr;
      const liveLine = (m) => (m && m.live_at ? '<p class="rk-live"><span class="live-dot on"></span> ' + (he() ? 'מתעדכן בזמן אמת: מחושב עכשיו מהמחיר $' : 'Live: computed now from the price $') + Math.round(m.last_price).toLocaleString('en-US') +
        (he() ? ' (רכיבי האון-צ\'יין והממוצעים מעודכנים לסגירת היום הקודם; מתרעננים כל 15 דקות).' : ' (on-chain inputs and averages as of the previous daily close; refreshed every 15 minutes).') + '</p>' : '');
      const BAND_MEAN = [
        ['היסטורית זה אזור הצבירה של המחזור: המחיר קרוב לקו השווי ההוגן או מתחתיו, והאופוריה נמחקה. מי שקנה כאן החזיק לרוב רווח אחרי שנה, אבל המחיר יכול להמשיך לדשדש או לרדת עוד חודשים. מתאים ל-DCA הדרגתי, לא לכניסה במכה.',
          'Historically the accumulation zone of the cycle: price is near or below fair value and the euphoria is gone. Buyers here were usually in profit a year later, but price can keep ranging or falling for months. Suits gradual DCA, not one big entry.'],
        ['סיכון נמוך: השוק עדיין זול ביחס למגמה ארוכת הטווח. שלב מוקדם של התאוששות או סוף ירידה. היסטורית יחס סיכוי/סיכון טוב לקנייה הדרגתית.',
          'Low risk: the market is still cheap versus the long-term trend. Early recovery or the end of a decline. Historically a good risk/reward for gradual buying.'],
        ['אזור אמצע: לא זול ולא יקר. כאן ההחלטה תלויה יותר במגמה (ממוצעים, מבנה וויקוף) ובמאקרו. קנייה מכאן הניבה תוצאות מעורבות היסטורית.',
          'Middle zone: neither cheap nor expensive. Decisions depend more on trend (averages, Wyckoff structure) and macro. Buying here gave mixed results historically.'],
        ['סיכון גבוה: המחיר מתוח מעל הקו ההוגן ונתוני האון-צ\'יין מראים רווחים גדולים שלא מומשו. היסטורית זה החלק המאוחר של שוק שורי. זה הזמן לתכנן מימוש הדרגתי ולא להגדיל סיכון.',
          'High risk: price is stretched above fair value and on-chain data shows large unrealised profits. Historically the late part of a bull market. Time to plan gradual profit-taking, not to add risk.'],
        ['סיכון גבוה מאוד: כמעט כל שיא מחזור היה כאן. שנה אחרי, המחיר היה לרוב נמוך יותר. זה האזור שבו בן קאוון ממליץ לממש בהדרגה, ושבו קנייה חדשה מסוכנת במיוחד.',
          'Very high risk: almost every cycle top was here. A year later, price was usually lower. This is where Ben Cowen suggests gradual selling, and where new buying is especially dangerous.']];
      const statsRow = (stats, r) => { const k = Math.min(9, Math.floor(r * 10)); return stats ? stats[k] : null; };
      const histLine = (st) => {
        if (!st) return '';
        const H = he(), share = Math.round((st.share || 0) * 100), band = '<bdi dir="ltr">' + st.band[0].toFixed(1) + '–' + st.band[1].toFixed(1) + '</bdi>';
        const n = (v) => '<bdi dir="ltr">' + Math.round(Math.abs(v) * 100) + '%</bdi>';
        const mv = (v) => (!fin(v) ? '—' : H ? (v >= 0 ? 'עלה בכ-' : 'ירד בכ-') + n(v) : (v >= 0 ? 'rose about ' : 'fell about ') + n(v));
        const p365 = Math.round((st.p365 || 0) * 100);
        if (H) return 'מאז 2010 הסיכון היה בתחום ' + band + ' ב-' + st.days.toLocaleString('en-US') + ' ימים (' + share + '% מהזמן). בדקנו מה קרה למי שקנה באחד מהימים האלה:<ul class="rk-hist">' +
          '<li><b>אחרי 90 יום:</b> בתוצאה הטיפוסית (האמצעית) המחיר ' + mv(st.r90) + '.</li>' +
          '<li><b>אחרי שנה:</b> בתוצאה הטיפוסית המחיר ' + mv(st.r365) + '. ' + (p365 >= 99 ? 'בכל הפעמים, בלי יוצא מן הכלל, המחיר היה גבוה יותר מאשר ביום הקנייה.' : 'ב-' + p365 + ' מכל 100 פעמים המחיר היה גבוה יותר מאשר ביום הקנייה, וב-' + (100 - p365) + ' נמוך יותר.') + '</li>' +
          '<li><b>בתרחיש הגרוע</b> (10% מהמקרים, החלשים ביותר): אחרי שנה המחיר ' + mv(st.w365) + (fin(st.w365) && st.w365 >= 0 ? ', כלומר גם במקרה הרע הקונה היה ברווח.' : '.') + '</li></ul>' +
          '<span class="muted">זה מה שקרה בעבר, לא הבטחה לעתיד.</span>';
        return 'Since 2010 risk was in the ' + band + ' band on ' + st.days.toLocaleString('en-US') + ' days (' + share + '% of the time). What happened to someone who bought on one of those days:<ul class="rk-hist">' +
          '<li><b>After 90 days:</b> in the typical (middle) case price ' + mv(st.r90) + '.</li>' +
          '<li><b>After a year:</b> in the typical case price ' + mv(st.r365) + '. ' + (p365 >= 99 ? 'Every single time, price was higher than on the buying day.' : 'In ' + p365 + ' of every 100 times price was higher than on the buying day, and lower in ' + (100 - p365) + '.') + '</li>' +
          '<li><b>Bad case</b> (the weakest 10% of cases): after a year price ' + mv(st.w365) + (fin(st.w365) && st.w365 >= 0 ? ', so even the bad case ended in profit.' : '.') + '</li></ul>' +
          '<span class="muted">This is what happened in the past, not a promise.</span>';
      };
      const trendLine = (h) => {
        if (!h) return '';
        const H = he(), arrow = (a, b) => (fin(a) && fin(b) ? (b > a + 0.02 ? '↑' : b < a - 0.02 ? '↓' : '→') : '');
        return (H ? 'לפני שבוע ' + f2(h.d7) + ', לפני חודש ' + f2(h.d30) + ', לפני 3 חודשים ' + f2(h.d90) + ', לפני שנה ' + f2(h.d365) + '. טווח השנה האחרונה: ' + f2(h.min365) + '–' + f2(h.max365) + '.'
          : 'A week ago ' + f2(h.d7) + ', a month ago ' + f2(h.d30) + ', 3 months ago ' + f2(h.d90) + ', a year ago ' + f2(h.d365) + '. Last-year range: ' + f2(h.min365) + '–' + f2(h.max365) + '.') + ' ' + arrow(h.d30, null);
      };
      // the box above each risk chart: value, band, trend, what history says, and the practical conclusion
      const nowBox = (title, v, h, st, extra) => {
        const H = he(), b = bandOf(v);
        return '<div class="rk-now" dir="' + (H ? 'rtl' : 'ltr') + '"><div class="rk-v" style="border-color:' + BAND_C[b] + '"><b style="color:' + BAND_C[b] + '">' + f2(v) + '</b><span>' + (H ? 'סיכון ' : 'risk ') + BAND_N[b][H ? 0 : 1] + '</span></div>' +
          '<div class="rk-t"><h4>' + title + (H ? ' · מה זה אומר עכשיו' : ' · what it says now') + '</h4>' +
          '<p>' + BAND_MEAN[b][H ? 0 : 1] + '</p>' +
          (h ? '<p class="muted">' + trendLine(h) + (fin(h.d30) ? (H ? (v > h.d30 + 0.03 ? ' הסיכון עלה בחודש האחרון: המחיר מתרחק מהקו ההוגן.' : v < h.d30 - 0.03 ? ' הסיכון ירד בחודש האחרון: המחיר מתקרב לאזור זול יותר.' : ' הסיכון יציב בחודש האחרון.')
            : (v > h.d30 + 0.03 ? ' Risk rose over the last month: price is moving away from fair value.' : v < h.d30 - 0.03 ? ' Risk fell over the last month: price is moving towards a cheaper zone.' : ' Risk is stable over the last month.')) : '') + '</p>' : '') +
          (st ? '<div class="rk-histbox"><b>' + (H ? 'מה קרה בעבר כשהסיכון היה ברמה של היום: ' : 'What happened before at today\'s risk level: ') + '</b>' + histLine(st) + '</div>' : '') +
          (extra || '') + liveLine(RM()) +
          '<p class="rk-dis">' + (H ? 'מודל שלנו בהשראת Into The Cryptoverse (הנוסחה שלהם לא פורסמה). תיאור עבר, לא תחזית ולא ייעוץ השקעות.' : 'Our model inspired by Into The Cryptoverse (their formula is not public). A description of the past, not a forecast or investment advice.') + '</p></div></div>';
      };
      // wrap a figure with the "reading now" box (charts open full; thumbnails stay plain)
      // asset switch (BTC / ETH / SOL / BNB, shared with the Cycles page): ETH / SOL / BNB use the generic price-risk model
      const RK_ASSET = ['risk', 'riskprice', 'riskbands', 'stbr'], RK_BTC_ONLY = ['riskonchain', 'logreg'];
      const curA = (id) => ((RK_ASSET.includes(id) || RK_BTC_ONLY.includes(id)) && window.__cyA ? window.__cyA() : 'BTC');
      const sw = (h) => (window.__swapN ? window.__swapN(h) : h);
      const altFigs = {}, altBoxes = {}, boxFns = {}, afterFns = {};
      const withNow = (id, build, boxHTML) => {
        const s = L.find((x) => x.id === id); if (!s) return; boxFns[id] = boxHTML;
        const fig = figure(build), figA = figure(() => { const f = altFigs[id] ? altFigs[id](curA(id)) : null; if (f && f.traces) f.traces.forEach((tr) => { tr.name = sw(tr.name); }); return f; });
        const boxOf = (m) => { const a = curA(id); const chipsH = window.__cyChips && (RK_ASSET.includes(id) || RK_BTC_ONLY.includes(id)) ? window.__cyChips(id) : '';
          const LV = { risk: 'risk_sum', riskprice: 'risk_price', riskonchain: 'risk_onchain' };
          if (a === 'BTC' && LV[id]) return chipsH + lvlChips(id) + lvlBox(d.c[LV[id]], P) + boxHTML(m);
          if (a === 'BTC' && id === 'riskbands') return chipsH + rbChips() + boxHTML(m);
          if (a === 'BTC' || RK_BTC_ONLY.includes(id)) return chipsH + (id === 'riskonchain' && a !== 'BTC' ? lvlChips(id) : '') + (a !== 'BTC' ? '<p class="rk-only">' + (he() ? 'הגרף הזה מבוסס על נתוני און-צ\'יין ורגרסיה של ביטקוין בלבד, ולכן הוא מוצג לביטקוין. ל-' + a + ' ראו "סיכון מסכם" ו"סיכון מחיר".' : 'This chart is built on bitcoin-only on-chain and regression data, so it shows bitcoin. For ' + a + ' see "Summary risk" and "Price risk".') + '</p>' : '') + boxHTML(m);
          const C0 = d.c['risk_' + a.toLowerCase()], y0 = C0 ? new Date(C0.t0 * 1000).getUTCFullYear() : 2010;
          if (['risk', 'riskprice'].includes(id)) return chipsH + lvlChips(id) + sw(lvlBox(C0, window.__cyPx(a))) + sw(altBoxes[id] ? altBoxes[id](m, a) : boxHTML(m)).replace(/מאז 2010/g, 'מאז ' + y0).replace(/Since 2010/g, 'Since ' + y0);
          if (id === 'riskbands') return chipsH + rbChips() + sw(altBoxes[id](m, a)).replace(/מאז 2010/g, 'מאז ' + y0).replace(/Since 2010/g, 'Since ' + y0);
          return chipsH + sw(altBoxes[id] ? altBoxes[id](m, a) : boxHTML(m)).replace(/מאז 2010/g, 'מאז ' + y0).replace(/Since 2010/g, 'Since ' + y0); };
        s.build = (box) => {
          if (state.thumbMode) return fig(box);
          const top = el('div', 'rk-wrap'), plot = el('div', 'ef-plot');
          const m = RM(), a = curA(id);
          top.innerHTML = m ? boxOf(m) : '<div class="rk-now"><p class="muted">' + (he() ? 'טוען את מודל הסיכון…' : 'Loading the risk model…') + '</p></div>';
          top.__rk = () => { const mm = RM(); if (mm && curA(id) === 'BTC') top.innerHTML = boxOf(mm); };
          const addAfter = () => { if (afterFns[id]) { const af = el('div', 'cy-after'); af.innerHTML = sw(afterFns[id](a)); box.append(af); if (window.__rowTips) window.__rowTips(af); } };
          if (a !== 'BTC' && RK_ASSET.includes(id) && altFigs[id]) { box.append(top, plot); const r0 = figA(plot); addAfter(); return r0; }
          box.append(top, plot);
          const r1 = fig(plot); addAfter(); return r1;
        };
        delete s.html;
      };
      const riskAx = (t) => linAx(t || nm('סיכון (0–1)', 'Risk (0–1)'), { range: [0, 1], dtick: 0.1, tickformat: '.1f' });
      const bandShapes = (yref) => [0.2, 0.4, 0.6, 0.8].map((y) => hline(y, 'rgba(120,120,120,0.35)', 'dot', yref || 'y2'));
      // risk-level filter (state.rkLvl = [lo, hi]): only days whose risk is inside the range keep their colour, like ITC's level picker
      const LVLS = [[0, 0.2], [0.2, 0.4], [0.4, 0.6], [0.6, 0.8], [0.8, 1.0001]];
      const priceLine = (tr, faint) => ({ type: 'scatter', mode: 'lines', name: nm('מחיר', 'Price'), x: tr.x, y: tr.y, line: { color: faint ? 'rgba(100,116,139,0.45)' : 'rgba(30,41,59,0.55)', width: faint ? 1 : 1.2 }, hoverinfo: 'skip', showlegend: false });
      const lvlSplit = (tr) => { const L0 = state.rkLvl; if (!tr || !tr.marker || !Array.isArray(tr.marker.color)) return [tr];
        if (!L0) return [priceLine(tr, false), Object.assign({}, tr, { marker: Object.assign({}, tr.marker, { size: 4 }) })];
        const gx = [], gy = [], sx = [], sy = [], sc = [];
        tr.x.forEach((x, i) => { const r = tr.marker.color[i]; if (r >= L0[0] && r < L0[1]) { sx.push(x); sy.push(tr.y[i]); sc.push(r); } else { gx.push(x); gy.push(tr.y[i]); } });
        return [Object.assign(priceLine(tr, true), { name: nm('מחיר (ימים מחוץ לרמה שנבחרה)', 'Price (days outside the chosen level)'), showlegend: true }),
          Object.assign({}, tr, { name: tr.name + ' · \u200E' + L0[0].toFixed(1) + '–' + Math.min(1, L0[1]).toFixed(1) + '\u200E', x: sx, y: sy, marker: Object.assign({}, tr.marker, { color: sc, size: 7, line: { color: 'rgba(15,23,42,0.35)', width: 0.5 } }) })]; };
      const lvlChips = (id) => '<div class="cy-assets rk-lvls" data-id="' + id + '"><span class="muted">' + (he() ? 'הדגש רמת סיכון על המחיר:' : 'Highlight a risk level on the price:') + '</span><button type="button" class="rk-lvl' + (!state.rkLvl ? ' on' : '') + '" data-l="">' + (he() ? 'הכל' : 'All') + '</button>' +
        LVLS.map((l, i) => '<button type="button" class="rk-lvl' + (state.rkLvl && state.rkLvl[0] === l[0] ? ' on' : '') + '" data-l="' + i + '" style="--c:' + ['#2563eb', '#16a34a', '#ca8a04', '#ea580c', '#dc2626'][i] + '">' + l[0].toFixed(1) + '–' + Math.min(1, l[1]).toFixed(1) + '</button>').join('') + '</div>';
      if (!window.__rkLvlBound) { window.__rkLvlBound = true;
        document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.rk-lvl, .rb-opt'); if (!b) return; e.preventDefault();
          if (b.classList.contains('rk-lvl')) state.rkLvl = b.dataset.l === '' ? null : LVLS[+b.dataset.l];
          else { if (b.dataset.h) state.rbH = +b.dataset.h; if (b.dataset.m) state.rbM = b.dataset.m; }
          route(); }); }
      // exact "what happened next" for the chosen level, from the daily risk and price series
      const lvlStats = (riskC, priceC, L0) => { if (!riskC || !priceC || !L0) return null; const out = { n: 0, total: 0, y0: null };
        [30, 90, 365].forEach((h) => { out[h] = []; });
        for (let i = 0; i < riskC.v.length; i++) { const r = riskC.v[i]; if (!fin(r)) continue; out.total++; if (!(r >= L0[0] && r < L0[1])) continue; const tm = tAt(riskC, i), p0 = at(priceC, tm); if (!fin(p0)) continue;
          out.n++; if (out.y0 === null) out.y0 = new Date(tm * 1000).getUTCFullYear();
          [30, 90, 365].forEach((h) => { const p1 = at(priceC, tm + h * DAY); if (fin(p1) && tm + h * DAY <= tAt(priceC, priceC.v.length - 1)) out[h].push(p1 / p0 - 1); }); }
        [30, 90, 365].forEach((h) => { const a = out[h].sort((x, y) => x - y); out[h] = a.length ? { med: a[Math.floor(a.length / 2)], up: a.filter((x) => x > 0).length / a.length, bad: a[Math.floor(a.length / 10)], n: a.length } : null; });
        return out; };
      const lvlBox = (riskC, priceC) => { const L0 = state.rkLvl; if (!L0) return ''; const S0 = lvlStats(riskC, priceC, L0), H0 = he(); if (!S0 || !S0.n) return '<p class="rk-lvl-box">' + (H0 ? 'אין ימים בתחום הזה.' : 'No days in this range.') + '</p>';
        const pc = (v) => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';
        const cell = (h, lab) => { const x = S0[h]; return x ? '<div><b>' + lab + '</b><span>' + (H0 ? 'חציון ' : 'median ') + '<bdi dir="ltr">' + pc(x.med) + '</bdi></span><span>' + (H0 ? 'עלה ב-' : 'up in ') + Math.round(x.up * 100) + '%' + (H0 ? ' מהמקרים' : ' of cases') + '</span><span class="muted">' + (H0 ? 'מקרה רע: ' : 'bad case: ') + '<bdi dir="ltr">' + pc(x.bad) + '</bdi></span></div>' : ''; };
        return '<div class="rk-lvl-box"><p><b>' + (H0 ? 'בחרת רמת סיכון ' : 'Chosen risk level ') + '<bdi dir="ltr">' + L0[0].toFixed(1) + '–' + Math.min(1, L0[1]).toFixed(1) + '</bdi>:</b> ' + (H0 ? S0.n.toLocaleString('en-US') + ' ימים מאז ' + S0.y0 + ' (' + Math.round(S0.n / S0.total * 100) + '% מהזמן). בגרף הם צבועים, וכל השאר באפור. <b>מה קרה למחיר אחרי הימים האלה:</b>' : S0.n.toLocaleString('en-US') + ' days since ' + S0.y0 + ' (' + Math.round(S0.n / S0.total * 100) + '% of the time). They are coloured on the chart, everything else grey. <b>What price did after those days:</b>') + '</p><div class="cy-stats">' +
          cell(30, H0 ? 'אחרי 30 יום' : 'After 30 days') + cell(90, H0 ? 'אחרי 90 יום' : 'After 90 days') + cell(365, H0 ? 'אחרי שנה' : 'After a year') + '</div></div>'; };
      const coloredPrice = (riskC, from, label) => {
        const R = ser(riskC, riskC && riskC.v, from), x = [], y = [], c = [];
        R.x.forEach((tm, i) => { const p = at(P, tm); if (fin(p)) { x.push(tm); y.push(p); c.push(R.y[i]); } });
        return { type: 'scatter', mode: 'markers', name: label ? nm('מחיר ביטקוין, צבוע לפי ', 'Bitcoin price, coloured by ') + label : nm('מחיר צבוע לפי סיכון', 'Price coloured by risk'), x, y,
          marker: { color: c, colorscale: RISK_CS, cmin: 0, cmax: 1, size: 3, colorbar: { title: { text: nm('סיכון', 'Risk'), side: 'right' }, thickness: 10, x: 1.07 } },
          hovertemplate: '$%{y:,.0f} · ' + nm('סיכון', 'risk') + ' %{marker.color:.2f}<extra></extra>' };
      };
      const riskChart = (key, title, color, comps) => () => {
        const C = d.c[key]; if (!C) return null;
        const from = toT('2011-01-01'), tr = lvlSplit(coloredPrice(C, from, title)).concat([ln(title + nm(' (קו, ציר ימני)', ' (line, right axis)'), sp(C, from), state.rkLvl ? 'rgba(17,24,39,0.35)' : color, { y2: true, w: state.rkLvl ? 1 : 1.5, ht: '%{y:.2f}' })]);
        const m = RM();
        if (comps && m && m.components) comps.forEach(([k, n, c]) => { const x = [], y = []; m.components.t.forEach((t, i) => { const v = m.components[k][i]; if (fin(v) && t >= from) { x.push(t); y.push(v); } }); tr.push(ln(n, { x, y }, c, { y2: true, w: 1, dash: 'dot', hide: true, ht: '%{y:.2f}' })); });
        return { traces: tr, layout: { legend: legendBelow, yaxis: logAx(nm('מחיר ביטקוין (USD)', 'Bitcoin Price (USD)')), yaxis2: y2(riskAx()), xaxis: xDate({ title: { text: nm('יום', 'Day') } }),
          shapes: bandShapes('y2').concat(HALVINGS.map((h) => vline(h, '#9aa3b5', 'dot'))) } };
      };

      add('risk', 'risk', null);
      const mainBadge = (m) => '<div class="rk-main">★ ' + (he() ? '<b>המדד הראשי.</b> הסיכון המסכם הוא <b>הממוצע</b> של שני המדדים האחרים: (סיכון מחיר <b>' + f2(m.current.price) + '</b> + סיכון און-צ\'יין <b>' + f2(m.current.onchain) + '</b>) ÷ 2 = <b>' + f2(m.current.sum) + '</b>. כששני המדדים מסכימים, האות חזק יותר; כשהם חלוקים, כדאי לבדוק כל אחד בנפרד.'
        : '<b>The main measure.</b> Summary risk is the <b>average</b> of the other two: (price risk <b>' + f2(m.current.price) + '</b> + on-chain risk <b>' + f2(m.current.onchain) + '</b>) ÷ 2 = <b>' + f2(m.current.sum) + '</b>. When both agree, the signal is stronger; when they differ, check each one.') + '</div>';
      withNow('risk', riskChart('risk_sum', nm('סיכון מסכם', 'Summary risk'), '#111827'), (m) => mainBadge(m) + nowBox(nm('סיכון מסכם', 'Summary risk'), m.current.sum, m.hist.sum, statsRow(m.stats_sum, m.current.sum),
        '<p class="muted">' + nm('מורכב מ: סיכון מחיר ', 'Made of: price risk ') + f2(m.current.price) + nm(' + סיכון און-צ\'יין ', ' + on-chain risk ') + f2(m.current.onchain) + nm(' (ממוצע).', ' (average).') + '</p>'));
      add('risk', 'riskprice', null);
      withNow('riskprice', riskChart('risk_price', nm('סיכון מחיר', 'Price risk'), '#7c3aed', [['band', nm('מיקום בין רצועות הרגרסיה', 'Position between regression bands'), '#0ea5e9'], ['ext', nm('מתיחה מעל ממוצע 200 יום', 'Stretch above 200-day MA'), '#f59e0b']]),
        (m) => nowBox(nm('סיכון מחיר', 'Price risk'), m.current.price, m.hist.price, statsRow(m.stats_price, m.current.price)));
      add('risk', 'riskonchain', null);
      withNow('riskonchain', riskChart('risk_onchain', nm('סיכון און-צ\'יין', 'On-chain risk'), '#0891b2', [['mvrv', 'MVRV', '#16a34a'], ['mcap_thermo', nm('שווי שוק / Thermocap', 'Market cap / Thermocap'), '#ea580c']]),
        (m) => nowBox(nm('סיכון און-צ\'יין', 'On-chain risk'), m.current.onchain, m.hist.onchain, null,
          '<p class="muted">' + nm('רכיבים עכשיו (0–1): MVRV ', 'Components now (0–1): MVRV ') + f2(m.components.mvrv[m.components.mvrv.length - 1]) + nm(', שווי שוק/Thermocap ', ', market cap/Thermocap ') + f2(m.components.mcap_thermo[m.components.mcap_thermo.length - 1]) + '.</p>'));

      // time in each risk band + what happened 90 / 365 days later
      add('risk', 'riskbands', null);
      const rbChips = () => { const H0 = he(), h = state.rbH || 365, mm = state.rbM || 'sum', a = window.__cyA ? window.__cyA() : 'BTC';
        return '<div class="cy-assets"><span class="muted">' + (H0 ? 'מה קרה אחרי:' : 'What happened after:') + '</span>' + [[30, H0 ? '30 יום' : '30 days'], [90, H0 ? '90 יום' : '90 days'], [365, H0 ? 'שנה' : '1 year']].map(([v, l]) => '<button type="button" class="rb-opt cy-chip' + (h === v ? ' on' : '') + '" data-h="' + v + '">' + l + '</button>').join('') +
          (a === 'BTC' ? '<span class="muted" style="margin-inline-start:14px">' + (H0 ? 'לפי איזה מדד:' : 'Which measure:') + '</span>' + [['sum', H0 ? 'סיכון מסכם' : 'Summary risk'], ['price', H0 ? 'סיכון מחיר' : 'Price risk']].map(([v, l]) => '<button type="button" class="rb-opt cy-chip' + (mm === v ? ' on' : '') + '" data-m="' + v + '">' + l + '</button>').join('') : '') + '</div>'; };
      const bandsFig = (S, curV, measureName) => { const h = state.rbH || 365, H0 = he(), labels = S.map((r) => r.band[0].toFixed(1) + '–' + r.band[1].toFixed(1)), cur = Math.min(9, Math.floor(curV * 10));
        const med = S.map((r) => (fin(r['r' + h]) ? r['r' + h] * 100 : null)), up = S.map((r) => (fin(r['p' + h]) ? r['p' + h] * 100 : null));
        const hl = h === 365 ? (H0 ? 'שנה' : 'a year') : h + (H0 ? ' יום' : ' days');
        return { xNum: true, traces: [
          { type: 'bar', name: nm('חציון התשואה אחרי ', 'Median return after ') + hl, x: labels, y: med, marker: { color: med.map((v, i) => (i === cur ? '#111827' : v >= 0 ? '#16a34a' : '#dc2626')), line: { color: med.map((_, i) => (i === cur ? '#f59e0b' : 'rgba(0,0,0,0)')), width: 3 } },
            text: med.map((v, i) => (v === null ? '' : (v >= 0 ? '+' : '') + Math.round(v) + '%<br>' + (H0 ? 'סיכוי עלייה: ' + Math.round(up[i]) + '%' : 'up in ' + Math.round(up[i]) + '%'))), textposition: 'outside', cliponaxis: false,
            customdata: S.map((r) => [(r.share || 0) * 100, r.days]), hovertemplate: '%{x}: ' + nm('חציון ', 'median ') + '%{y:.0f}%<br>' + nm('ימים בתחום: ', 'days in band: ') + '%{customdata[1]} (%{customdata[0]:.0f}%)<extra></extra>' },
          { type: 'scatter', mode: 'lines+markers', name: nm('% מהזמן שביטקוין בילה בתחום (ציר ימני)', '% of time spent in the band (right axis)'), x: labels, y: S.map((r) => (r.share || 0) * 100), yaxis: 'y2', line: { color: '#94a3b8', width: 1.5, dash: 'dot' }, marker: { size: 5 }, customdata: S.map((r) => r.days), hovertemplate: '%{x}: %{y:.1f}% ' + nm('מכל הימים', 'of all days') + ' (%{customdata:,} ' + nm('ימים', 'days') + ')<extra></extra>' }],
          layout: { legend: legendBelow, xaxis: { type: 'category', title: { text: nm('תחום ', 'Band of ') + measureName + nm(' (בתחילת התקופה)', ' (at the start)') } }, yaxis: linAx('', { zeroline: true, zerolinecolor: '#475569', ticksuffix: '%', title: { text: '' } }),
            yaxis2: y2({ title: { text: '' }, ticksuffix: '%', rangemode: 'tozero', showgrid: false }),
            annotations: [{ x: 0, y: 1.0, xref: 'paper', yref: 'paper', xanchor: 'left', yanchor: 'top', yshift: -22, text: nm('▲ ציר שמאל: תשואה חציונית אחרי ', '▲ Left axis: median return after ') + hl, showarrow: false, font: { color: '#15803d', size: 12 } },
              { x: 1, y: 1.0, xref: 'paper', yref: 'paper', xanchor: 'right', yanchor: 'top', yshift: -22, text: nm('ציר ימין: אחוז מכל הימים (הקו האפור) ▲', 'Right axis: share of all days (grey line) ▲'), showarrow: false, font: { color: '#64748b', size: 12 } },{ x: labels[cur], y: 1.02, xref: 'x', yref: 'paper', xanchor: 'center', text: nm('היום ▼', '▼ today'), showarrow: false, font: { color: '#b45309', size: 12 } }] } }; };
      const bandsTable = (S, curV) => { const H0 = he(), cur = Math.min(9, Math.floor(curV * 10)), pc = (v) => (fin(v) ? (v >= 0 ? '+' : '') + Math.round(v * 100) + '%' : '—');
        const c3 = (r, h) => '<td><b><bdi dir="ltr">' + pc(r['r' + h]) + '</bdi></b><small class="mb-sub">' + (fin(r['p' + h]) ? (H0 ? 'סיכוי עלייה ' : 'up in ') + Math.round(r['p' + h] * 100) + '%' : '') + '</small></td>';
        const ic = ' <span class="rk-i">ⓘ</span>', th = (t, tip) => '<th' + tipAttr(tip) + ' class="rk-th-tip">' + t + ic + '</th>';
        const afterTip = (n) => H0 ? '<b>אחרי ' + n + '</b><br>לוקחים כל יום שבו הסיכון היה בתחום של השורה, ובודקים את המחיר ' + n + ' אחר כך.<br><b>המספר הגדול</b> = החציון: התוצאה האמצעית מכל המקרים (חצי מהמקרים היו טובים ממנה וחצי גרועים). למשל +5% אומר שבמקרה "הרגיל" המחיר היה גבוה ב-5% ' + n + ' אחר כך.<br><b>"סיכוי עלייה 67%"</b> = למשל, ב-67% מהימים האלה המחיר היה ' + n + ' אחר כך גבוה יותר מביום ההתחלה, וב-33% נמוך יותר. זה סיכוי ההצלחה ההיסטורי.' : '<b>After ' + n + '</b><br>Take every day when risk was in the row\'s band and check the price ' + n + ' later.<br><b>Big number</b> = the median: the middle result of all cases (half were better, half worse).<br><b>"up in 67%"</b> = e.g. in 67% of those days the price was higher ' + n + ' later than on the starting day. That is the historical success rate.';
        const r0 = S[cur], ex = r0 && fin(r0.r30) ? (H0 ? '<div class="rk-example"><b>דוגמה מהשורה של היום (' + r0.band[0].toFixed(1) + '–' + r0.band[1].toFixed(1) + '):</b> מאז תחילת הנתונים היו ' + r0.days.toLocaleString('en-US') + ' ימים (' + Math.round((r0.share || 0) * 100) + '% מכל הימים) שבהם הסיכון היה בתחום הזה. זה מספר ימים, לא ערך בגרף. אם קנית באחד מהימים האלה, אחרי 30 יום התוצאה האמצעית הייתה <bdi dir="ltr">' + pc(r0.r30) + '</bdi>, והמחיר היה גבוה יותר ב-' + Math.round(r0.p30 * 100) + '% מהמקרים. אחרי שנה התוצאה האמצעית הייתה <bdi dir="ltr">' + pc(r0.r365) + '</bdi> (גובה העמודה בגרף כשבוחרים "שנה"), והמחיר היה גבוה יותר ב-' + Math.round(r0.p365 * 100) + '% מהמקרים. רחפו או הקישו על ⓘ ליד כל כותרת להסבר.</div>' : '<div class="rk-example"><b>Example, today\'s row (' + r0.band[0].toFixed(1) + '–' + r0.band[1].toFixed(1) + '):</b> since the data starts there were ' + r0.days.toLocaleString('en-US') + ' days (' + Math.round((r0.share || 0) * 100) + '% of all days) with risk in this band. That is a count of days, not a value on the chart. Buying on one of those days, 30 days later the middle result was <bdi dir="ltr">' + pc(r0.r30) + '</bdi> and price was higher in ' + Math.round(r0.p30 * 100) + '% of cases. A year later the middle result was <bdi dir="ltr">' + pc(r0.r365) + '</bdi> (the bar height when "1 year" is selected) and price was higher in ' + Math.round(r0.p365 * 100) + '% of cases. Hover or tap ⓘ next to each header for an explanation.</div>') : '';
        return ex + '<div class="rk-table" dir="' + (H0 ? 'rtl' : 'ltr') + '"><table><thead><tr>' +
          th(H0 ? 'תחום סיכון' : 'Risk band', H0 ? '<b>תחום סיכון</b><br>רמת הסיכון (0 עד 1) ביום ההתחלה. 0.0–0.1 = מחיר זול מאוד ביחס להיסטוריה, 0.9–1.0 = יקר מאוד. "◀ היום" מסמן את התחום שבו אנחנו עכשיו.' : '<b>Risk band</b><br>The risk level (0 to 1) on the starting day. 0.0–0.1 = very cheap versus history, 0.9–1.0 = very expensive. "◀ today" marks the band we are in now.') +
          th(H0 ? 'ימים בתחום' : 'Days in band', H0 ? '<b>ימים בתחום</b><br>כמה ימים בסך הכול, מאז תחילת הנתונים, הסיכון היה בתחום הזה. בסוגריים: איזה חלק זה מכל הימים. זה <b>לא</b> הציר של הגרף: בגרף הגובה של העמודה הוא תשואה באחוזים, והחלק מהימים מוצג בקו האפור ובציר הימני.<br>יותר ימים = הסטטיסטיקה של השורה אמינה יותר.' : '<b>Days in band</b><br>How many days in total, since the data starts, risk was in this band. In brackets: the share of all days. This is <b>not</b> the chart axis: on the chart bar height is a percent return, and the share of days is the grey line on the right axis.<br>More days = more reliable row statistics.') +
          th(H0 ? 'אחרי 30 יום' : 'After 30 days', afterTip(H0 ? '30 יום' : '30 days')) + th(H0 ? 'אחרי 90 יום' : 'After 90 days', afterTip(H0 ? '90 יום' : '90 days')) + th(H0 ? 'אחרי שנה' : 'After a year', afterTip(H0 ? 'שנה' : 'a year')) +
          th(H0 ? 'מקרה רע אחרי שנה<br>(10% הגרועים)' : 'Bad case after a year<br>(worst 10%)', H0 ? '<b>מקרה רע אחרי שנה</b><br>התוצאה שרק 10% מהמקרים היו גרועים ממנה. כלומר ב-90% מהמקרים התוצאה אחרי שנה הייתה טובה מהמספר הזה. זה מודד כמה כואב יכול להיות "תרחיש רע" אם קונים בתחום הזה.' : '<b>Bad case after a year</b><br>The result that only 10% of cases were worse than. So 90% of cases ended the year better than this number. It measures how painful a bad scenario can be when buying in this band.') + '</tr></thead><tbody>' +
          S.map((r, i) => '<tr' + (i === cur ? ' class="cy-open"' : '') + '><td><b><bdi dir="ltr">' + r.band[0].toFixed(1) + '–' + r.band[1].toFixed(1) + '</bdi></b>' + (i === cur ? '<small class="mb-sub" style="color:#b45309">' + (H0 ? '◀ היום' : '◀ today') + '</small>' : '') + '</td><td>' + r.days.toLocaleString('en-US') + ' <small class="muted">(' + Math.round((r.share || 0) * 100) + '%)</small></td>' + c3(r, 30) + c3(r, 90) + c3(r, 365) + '<td><bdi dir="ltr">' + pc(r.w365) + '</bdi></td></tr>').join('') + '</tbody></table></div>' +
          '<div class="rk-legend" dir="' + (H0 ? 'rtl' : 'ltr') + '"><span>' + (H0 ? 'איך קוראים שורה: "בכל הימים שבהם הסיכון היה בתחום הזה, מה קרה למחיר 30 יום / 90 יום / שנה אחר כך". המספר הגדול = החציון (התוצאה האמצעית), "סיכוי עלייה" = בכמה מהמקרים המחיר היה גבוה יותר בסוף התקופה.' : 'How to read a row: "on all days when risk was in this band, what did price do 30 days / 90 days / a year later". The big number = the median (middle result), "up" = share of cases that ended in profit.') + '</span></div>'; };
      withNow('riskbands', () => {
        const m = RM(); if (!m) return null;
        const mm = state.rbM === 'price' ? 'price' : 'sum';
        return bandsFig(mm === 'price' ? m.stats_price : m.stats_sum, mm === 'price' ? m.current.price : m.current.sum, mm === 'price' ? nm('סיכון מחיר', 'price risk') : nm('סיכון מסכם', 'summary risk'));
      }, (m) => nowBox(nm('מה קרה אחרי כל רמת סיכון', 'What happened after each risk level'), state.rbM === 'price' ? m.current.price : m.current.sum, null, statsRow(state.rbM === 'price' ? m.stats_price : m.stats_sum, state.rbM === 'price' ? m.current.price : m.current.sum),
        '<p class="muted">' + nm('בגרף: כל עמודה היא תחום סיכון. הגובה = חציון התשואה של ביטקוין אחרי התקופה שבחרת, למעלה, אם הוא התחיל באותו תחום. ירוק = עלייה, אדום = ירידה. העמודה הכהה עם המסגרת = התחום של היום. הקו האפור = כמה מהזמן ביטקוין בילה בכל תחום. שימו לב: הציר השמאלי הוא תשואה באחוזים (למשל 250%), והציר הימני הוא אחוז מכל הימים. מספר הימים עצמו מופיע בטבלה למטה ובריחוף על עמודה.', 'On the chart: each bar is a risk band. Height = bitcoin\'s median return over the period you chose above, starting in that band. Green = up, red = down. The dark framed bar = today\'s band. The grey line = how much of the time bitcoin spent in each band. Note: the left axis is a percent return (e.g. 250%), the right axis is a share of all days. The day count itself is in the table below and on hover.') + '</p>'));
      afterFns.riskbands = (a) => { const m = RM(); if (!m) return ''; if (a !== 'BTC') { const A0 = m.alts && m.alts[a]; return A0 ? bandsTable(A0.stats, A0.current) : ''; } const mm = state.rbM === 'price'; return bandsTable(mm ? m.stats_price : m.stats_sum, mm ? m.current.price : m.current.sum); };
      // logarithmic regression: fair value and the diminishing-returns bands, one year ahead
      add('risk', 'logreg', null);
      withNow('logreg', () => {
        const m = RM(); if (!m) return null;
        const B = m.bands, F = m.future, from = toT('2011-01-01');
        const line = (k, n, c, o) => { const x = [], y = []; B.t.forEach((t, i) => { if (t >= from && fin(B[k][i])) { x.push(t); y.push(B[k][i]); } }); return ln(n, { x, y }, c, Object.assign({ ht: '$%{y:,.0f}' }, o || {})); };
        const fut = (k, c) => ln(nm('המשך צפוי', 'Projection'), { x: F.t, y: F[k] }, c, { dash: 'dot', w: 1, ht: '$%{y:,.0f}', extra: { showlegend: false } });
        return { traces: [line('top', nm('תקרה (סיכון 1.0)', 'Top (risk 1.0)'), '#dc2626', { w: 1 }), line('high', nm('סיכון 0.8', 'Risk 0.8'), '#f97316', { w: 1, dash: 'dash' }),
          line('fair', nm('קו שווי הוגן (רגרסיה)', 'Fair value (regression)'), '#111827', { w: 2 }), line('low', nm('סיכון 0.2', 'Risk 0.2'), '#16a34a', { w: 1, dash: 'dash' }), line('bottom', nm('רצפה (סיכון 0)', 'Floor (risk 0)'), '#2563eb', { w: 1 }),
          ln(nm('מחיר ביטקוין', 'Bitcoin Price'), sp(P, from), '#E0A526', { w: 1.6, ht: '$%{y:,.0f}' }),
          fut('top', '#dc2626'), fut('high', '#f97316'), fut('fair', '#111827'), fut('low', '#16a34a'), fut('bottom', '#2563eb')],
          layout: { legend: legendBelow, yaxis: logAx(nm('מחיר ביטקוין (USD)', 'Bitcoin Price (USD)')), xaxis: xDate({ title: { text: nm('יום', 'Day') } }), shapes: HALVINGS.map((h) => vline(h, '#9aa3b5', 'dot')) } };
      }, (m) => {
        const B = m.bands, i = B.t.length - 1, p = m.last_price, H = he();
        const fv = B.fair[i], dev = p / fv - 1, oneY = m.future.fair[m.future.fair.length - 1];
        const extra = '<p><b>' + (H ? 'המספרים היום: ' : 'Today\'s numbers: ') + '</b>' + (H ? 'מחיר $' : 'price $') + Math.round(p).toLocaleString('en-US') + (H ? ' · שווי הוגן $' : ' · fair value $') + Math.round(fv).toLocaleString('en-US') +
          ' (' + pc(dev) + ')' + (H ? ' · תחום סיכון 0.2–0.8: $' : ' · risk 0.2–0.8 range: $') + Math.round(B.low[i]).toLocaleString('en-US') + '–$' + Math.round(B.high[i]).toLocaleString('en-US') +
          (H ? ' · קו השווי ההוגן בעוד שנה: $' : ' · fair value in a year: $') + Math.round(oneY).toLocaleString('en-US') + '.</p>';
        return nowBox(nm('רגרסיה לוגריתמית', 'Logarithmic regression'), m.current.price, m.hist.price, null, extra);
      });

      // short-term bubble risk: price / 20-week SMA
      add('risk', 'stbr', null);
      withNow('stbr', () => {
        const C = d.c.risk_stbr; if (!C) return null; const from = toT('2011-06-01');
        return { traces: [ln(nm('מחיר ביטקוין', 'Bitcoin Price'), sp(P, from), '#E0A526', { y2: true, w: 1.2, ht: '$%{y:,.0f}' }), ln(nm('מחיר / ממוצע 20 שבועות', 'Price / 20-week SMA'), sp(C, from), '#7c3aed', { w: 1.6, ht: '%{y:.2f}' })],
          layout: { legend: legendBelow, yaxis: logAx(nm('יחס למחיר הממוצע', 'Ratio to the average'), { tickformat: '.2f' }), yaxis2: y2({ type: 'log', title: { text: USD_T }, tickformat: ',.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }),
            shapes: [hline(1, '#6b7280', 'dash', 'y'), hline(1.5, '#f97316', 'dot', 'y'), hline(2, '#dc2626', 'dot', 'y'), hline(0.8, '#16a34a', 'dot', 'y')] } };
      }, (m) => {
        const v = m.current.stbr, H = he();
                const txt = v >= 2 ? (H ? 'המחיר יותר מכפול מהממוצע של 20 שבועות: זה קרה רק בשיאי בועות (2011, 2013, 2017, 2021). תיקון חד היה כמעט תמיד בהמשך.' : 'Price is more than double the 20-week average: this only happened at bubble peaks (2011, 2013, 2017, 2021). A sharp correction almost always followed.')
          : v >= 1.5 ? (H ? 'מתיחה גבוהה מעל הממוצע: עלייה מהירה מדי לטווח הקצר. היסטורית תיקונים של 20–40% הגיעו מאזורים כאלה.' : 'High stretch above the average: too fast for the short term. Historically 20–40% pullbacks started from here.')
            : v >= 1.1 ? (H ? 'מעל הממוצע במידה בריאה: מגמה עולה בלי בועה.' : 'Healthily above the average: an uptrend without a bubble.')
              : v >= 0.9 ? (H ? 'צמוד לממוצע של 20 שבועות: השוק מתלבט. בשוק שורי זו תמיכה, בשוק דובי התנגדות.' : 'Right at the 20-week average: the market is undecided. Support in bull markets, resistance in bear markets.')
                : (H ? 'מתחת לממוצע של 20 שבועות: מומנטום שלילי לטווח הקצר. היסטורית אזור כזה הופיע בתיקונים ובשווקים דוביים; אין בועה, אבל גם אין עדיין מגמה עולה.' : 'Below the 20-week average: negative short-term momentum. It appeared in corrections and bear markets; no bubble, but no uptrend yet either.');
        const zc = v >= 2 ? '#dc2626' : v >= 1.5 ? '#f97316' : v >= 1.1 ? '#16a34a' : v >= 0.9 ? '#ca8a04' : '#2563eb';
        const zn = v >= 2 ? (H ? 'בועה' : 'bubble') : v >= 1.5 ? (H ? 'מתוח' : 'stretched') : v >= 1.1 ? (H ? 'מגמה בריאה' : 'healthy trend') : v >= 0.9 ? (H ? 'על הממוצע' : 'at the average') : (H ? 'מתחת לממוצע' : 'below the average');
        return '<div class="rk-now" dir="' + (H ? 'rtl' : 'ltr') + '"><div class="rk-v" style="border-color:' + zc + '"><b style="color:' + zc + '">' + f2(v) + '</b><span>' + zn + '</span></div><div class="rk-t"><h4>' + nm('סיכון בועה קצר טווח', 'Short-term bubble risk') + (H ? ' · מה זה אומר עכשיו' : ' · what it says now') + '</h4><p>' +
          (H ? 'המחיר הוא פי ' : 'Price is ') + f2(v) + (H ? ' מהממוצע של 20 השבועות האחרונים. ' : 'x its 20-week average. ') + txt + '</p><p class="muted">' + (H ? 'המשך הדרך: חזרה מעל 1 (ואז תמיכה עליו) תסמן שהמומנטום התהפך לחיובי; כל עוד המחיר מתחת, הממוצע משמש כהתנגדות.' : 'Next: a move back above 1 (then holding it) would mark momentum turning positive; while price stays below, the average acts as resistance.') +
          '</p>' + liveLine(m) + '<p class="rk-dis">' + (H ? 'בהשראת Into The Cryptoverse. תיאור עבר, לא תחזית ולא ייעוץ השקעות.' : 'Inspired by Into The Cryptoverse. A description of the past, not a forecast or investment advice.') + '</p></div></div>';
      });

      // multi-asset risk table (crypto, indices, metals, stocks) with confidence 1-9 like ITC
      // ---- ETH / SOL / BNB versions (generic price-risk model: 50% position in the 4-year range + 50% stretch above the 200-day average)
      const altM = (m, a) => (m && m.alts && m.alts[a]) || null;
      const altRisk = (a) => d.c['risk_' + a.toLowerCase()];
      const altRiskFig = (a) => { const C = altRisk(a), PX = window.__cyPx ? window.__cyPx(a) : null; if (!C || !PX) return null;
        const from = Math.max(toT('2017-01-01'), C.t0), R = sp(C, from), x = [], y = [], c = [];
        R.x.forEach((tm, i) => { const p = at(PX, tm); if (fin(p)) { x.push(tm); y.push(p); c.push(R.y[i]); } });
        return { traces: lvlSplit({ type: 'scatter', mode: 'markers', name: nm('מחיר צבוע לפי הסיכון', 'Price coloured by risk'), x, y, marker: { color: c, colorscale: RISK_CS, cmin: 0, cmax: 1, size: 3, colorbar: { title: { text: nm('סיכון', 'Risk'), side: 'right' }, thickness: 10, x: 1.07 } }, hovertemplate: '$%{y:,.4~f} · ' + nm('סיכון', 'risk') + ' %{marker.color:.2f}<extra></extra>' }).concat([
          ln(nm('סיכון (מודל כללי)', 'Risk (generic model)'), R, state.rkLvl ? 'rgba(17,24,39,0.35)' : '#111827', { y2: true, w: state.rkLvl ? 1 : 1.5, ht: '%{y:.2f}' })]),
          layout: { legend: legendBelow, yaxis: logAx(nm('מחיר (דולר)', 'Price (USD)')), yaxis2: y2(riskAx()), xaxis: xDate({ title: { text: nm('יום', 'Day') } }), shapes: bandShapes('y2') } }; };
      altFigs.risk = altRiskFig; altFigs.riskprice = altRiskFig;
      const altRiskBox = (title) => (m, a) => { const A0 = altM(m, a); if (!A0) return '<div class="rk-now"><p class="muted">' + (he() ? 'הנתונים של ' + a + ' עוד לא חושבו (יגיעו בעדכון הבא).' : a + ' data not computed yet (comes with the next update).') + '</p></div>';
        return nowBox(title, A0.current, A0.hist, statsRow(A0.stats, A0.current), '<p class="muted">' + (he() ? 'ל-' + a + ' אין נתוני און-צ\'יין ומודל רגרסיה ארוכי טווח כמו לביטקוין, ולכן הציון כאן הוא <b>מודל כללי</b>: 50% איפה המחיר נמצא בין השפל לשיא של 4 השנים האחרונות, ו-50% כמה הוא מתוח מעל ממוצע 200 יום (באחוזון מכל ההיסטוריה שלו). ' + A0.years + ' שנות נתונים. נתונים יומיים, מתעדכנים כל 15 דקות.'
          : a + ' has no long on-chain and regression history like bitcoin, so the score here is a <b>generic model</b>: 50% where price sits between the 4-year low and high, and 50% how stretched it is above the 200-day average (percentile of its history). ' + A0.years + ' years of data. Daily data, refreshed every 15 minutes.') + '</p>'); };
      altBoxes.risk = altRiskBox(nm('סיכון מסכם', 'Summary risk'));
      altBoxes.riskprice = altRiskBox(nm('סיכון מחיר', 'Price risk'));
      altFigs.riskbands = (a) => { const A0 = altM(RM(), a); if (!A0) return null; const S = A0.stats, labels = S.map((r) => r.band[0].toFixed(1) + '–' + r.band[1].toFixed(1)), cur = Math.min(9, Math.floor(A0.current * 10));
        return { xNum: true, traces: [
          { type: 'bar', name: nm('% מהימים בתחום', '% of days in band'), x: labels, y: S.map((r) => (r.share || 0) * 100), marker: { color: S.map((_, i) => (i === cur ? '#111827' : '#94a3b8')) }, hovertemplate: '%{y:.1f}%<extra></extra>' },
          { type: 'scatter', mode: 'lines+markers', name: nm('חציון תשואה אחרי שנה', 'Median return after 1 year'), x: labels, y: S.map((r) => (fin(r.r365) ? r.r365 * 100 : null)), yaxis: 'y2', line: { color: '#16a34a', width: 2 }, hovertemplate: '%{y:.0f}%<extra></extra>' },
          { type: 'scatter', mode: 'lines+markers', name: nm('חציון תשואה אחרי 90 יום', 'Median return after 90 days'), x: labels, y: S.map((r) => (fin(r.r90) ? r.r90 * 100 : null)), yaxis: 'y2', line: { color: '#2563eb', width: 1.5, dash: 'dot' }, hovertemplate: '%{y:.0f}%<extra></extra>' },
          { type: 'scatter', mode: 'lines+markers', name: nm('מקרה רע אחרי שנה (10% תחתונים)', 'Bad case after 1 year (bottom 10%)'), x: labels, y: S.map((r) => (fin(r.w365) ? r.w365 * 100 : null)), yaxis: 'y2', line: { color: '#dc2626', width: 1.2, dash: 'dash' }, hovertemplate: '%{y:.0f}%<extra></extra>' }],
          layout: { legend: legendBelow, xaxis: { type: 'category', title: { text: nm('תחום סיכון', 'Risk band') } }, yaxis: linAx(nm('% מהימים', '% of days'), { rangemode: 'tozero' }), yaxis2: y2({ title: { text: nm('תשואה אחרי (%)', 'Return after (%)') }, zeroline: true, zerolinecolor: '#9ca3af' }) } }; };
      altBoxes.riskbands = (m, a) => { const A0 = altM(m, a); if (!A0) return altRiskBox('')(m, a); return nowBox(nm('זמן בכל תחום סיכון', 'Time in risk bands'), A0.current, null, statsRow(A0.stats, A0.current), '<p class="muted">' + (he() ? 'מחושב מ-' + A0.years + ' שנות נתונים של ' + a + ' בלבד, כך שיש פחות מקרים מאשר ל-BTC והמספרים פחות יציבים. אם הקו הירוק לא יורד בעקביות משמאל לימין, המודל פחות אמין למטבע הזה.' : 'Computed from ' + A0.years + ' years of ' + a + ' data only, so there are fewer cases than for BTC and the numbers are less stable. If the green line does not fall steadily from left to right, the model is less reliable for this coin.') + '</p>'); };
      const altStbr = (a) => { const PX = window.__cyPx ? window.__cyPx(a) : null; if (!PX) return null; const s140 = sma(PX.v, 140); return { PX, r: PX.v.map((v, i) => (fin(v) && s140[i] > 0 ? v / s140[i] : NaN)) }; };
      altBoxes.stbr = (m, a) => { const S0 = altStbr(a); if (!S0) return ''; let i = S0.r.length - 1; while (i > 0 && !fin(S0.r[i])) i--; return boxFns.stbr({ current: { stbr: S0.r[i] } }); };
      altFigs.stbr = (a) => { const S0 = altStbr(a); if (!S0) return null; const from = Math.max(S0.PX.t0 + 150 * DAY, toT('2017-01-01'));
        return { traces: [ln(nm('מחיר', 'Price'), ser(S0.PX, S0.PX.v, from), '#E0A526', { y2: true, w: 1.2, ht: '$%{y:,.4~f}' }), ln(nm('מחיר / ממוצע 20 שבועות', 'Price / 20-week SMA'), ser(S0.PX, S0.r, from), '#7c3aed', { w: 1.6, ht: '%{y:.2f}' })],
          layout: { legend: legendBelow, yaxis: logAx(nm('יחס למחיר הממוצע', 'Ratio to the average'), { tickformat: '.2f' }), yaxis2: y2({ type: 'log', title: { text: USD_T } }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }),
            shapes: [hline(1, '#6b7280', 'dash', 'y'), hline(1.5, '#f97316', 'dot', 'y'), hline(2, '#dc2626', 'dot', 'y'), hline(0.8, '#16a34a', 'dot', 'y')] } }; };
      altFigs.riskbands = (a) => { const A0 = altM(RM(), a); return A0 ? bandsFig(A0.stats, A0.current, nm('סיכון', 'risk')) : null; };
      add('risk', 'risktable', null);
      {
        const s = L.find((x) => x.id === 'risktable');
        if (s) {
          delete s.html;
          s.build = (box) => {
            const m = RM(), H = he();
            if (!m) { box.innerHTML = '<p class="muted" style="padding:20px">' + (H ? 'טוען…' : 'Loading…') + '</p>'; return null; }
            if (state.thumbMode) { box.innerHTML = '<div class="rk-mini">' + m.table.slice(0, 12).map((r) => '<span style="background:' + BAND_C[bandOf(r.risk || 0)] + '">' + rkEsc(r.s.toUpperCase()) + ' ' + f2(r.risk) + '</span>').join('') + '</div>'; return { html: true }; }
            const KIND = { crypto: ['קריפטו', 'Crypto'], index: ['מדדים', 'Indices'], metal: ['מתכות', 'Metals'], stock: ['מניות', 'Stocks'] };
            const spark = (a) => { const v = (a || []).filter(fin); if (v.length < 2) return ''; return '<svg viewBox="0 0 100 24" width="100" height="24" preserveAspectRatio="none"><polyline fill="none" stroke="#64748b" stroke-width="1.3" points="' + v.map((y, i) => (i / (v.length - 1) * 100).toFixed(1) + ',' + (22 - y * 20).toFixed(1)).join(' ') + '"/></svg>'; };
            const arrow = (a, b) => (fin(a) && fin(b) ? (b - a > 0.03 ? '<span style="color:#dc2626">↑</span>' : b - a < -0.03 ? '<span style="color:#16a34a">↓</span>' : '→') : '');
            let html = nowBox(nm('טבלת סיכון', 'Risk table'), m.current.sum, m.hist.sum, null, '<p class="muted">' + (H ? 'ביטקוין: המודל המלא (מחיר + און-צ\'יין). שאר הנכסים: מודל כללי (מיקום בין השפל לשיא של 4 השנים האחרונות + מתיחה מעל ממוצע 200 יום). ציון הביטחון (1–9) עולה עם שנות ההיסטוריה.' : 'Bitcoin: the full model (price + on-chain). Other assets: a generic model (position between the 4-year low and high + stretch above the 200-day MA). Confidence (1–9) grows with years of history.') + '</p>');
            html += '<div class="rk-table" dir="' + (H ? 'rtl' : 'ltr') + '"><table><thead><tr><th>' + (H ? 'נכס' : 'Asset') + '</th><th>' + (H ? 'סיכון' : 'Risk') + '</th><th>' + (H ? 'לפני חודש' : '1M ago') + '</th><th>' + (H ? 'לפני 3 חודשים' : '3M ago') + '</th><th>' + (H ? 'שנה אחרונה' : 'Last year') + '</th><th>' + (H ? 'ביטחון' : 'Confidence') + '</th><th>' + (H ? 'שנות נתונים' : 'Years') + '</th></tr></thead><tbody>';
            ['crypto', 'index', 'metal', 'stock'].forEach((k) => {
              const rows = m.table.filter((r) => r.k === k); if (!rows.length) return;
              html += '<tr class="rk-g"><td colspan="7">' + KIND[k][H ? 0 : 1] + '</td></tr>';
              rows.forEach((r) => {
                const b = bandOf(r.risk || 0), ch = fin(r.r30) && fin(r.risk) ? r.risk - r.r30 : NaN;
                const tp = '<h5>' + rkEsc(r.s.toUpperCase()) + ' · ' + rkEsc(r.n) + '</h5><p><b style="color:' + BAND_C[b] + '">' + (H ? 'סיכון ' : 'Risk ') + f2(r.risk) + ' · ' + BAND_N[b][H ? 0 : 1] + '</b></p><p>' + BAND_MEAN[b][H ? 0 : 1] + '</p>' +
                  '<p>' + (H ? 'לפני חודש ' + f2(r.r30) + ', לפני 3 חודשים ' + f2(r.r90) + '. ' + (!fin(ch) ? '' : ch > 0.03 ? 'הסיכון עלה בחודש האחרון: המחיר התרחק מהאזור הזול.' : ch < -0.03 ? 'הסיכון ירד בחודש האחרון: המחיר התקרב לאזור זול יותר.' : 'הסיכון כמעט לא השתנה בחודש.')
                    : '1M ago ' + f2(r.r30) + ', 3M ago ' + f2(r.r90) + '. ' + (!fin(ch) ? '' : ch > 0.03 ? 'Risk rose over the month: price moved away from the cheap zone.' : ch < -0.03 ? 'Risk fell over the month: price moved towards a cheaper zone.' : 'Risk barely changed over the month.')) + '</p>' +
                  '<p class="muted">' + (H ? 'ביטחון ' + r.conf + '/9 לפי ' + r.years + ' שנות נתונים' + (r.s === 'BTC' ? '; ביטקוין מחושב במודל המלא (מחיר + און-צ\'יין).' : '; מודל כללי (מיקום בטווח של 4 שנים + מתיחה מעל ממוצע 200 יום).') : 'Confidence ' + r.conf + '/9 from ' + r.years + ' years of data' + (r.s === 'BTC' ? '; bitcoin uses the full model (price + on-chain).' : '; generic model (position in the 4-year range + stretch above the 200-day average).')) + '</p>';
                html += '<tr' + tipAttr(tp) + '><td><b>' + rkEsc(r.s.toUpperCase()) + '</b> <small class="muted">' + rkEsc(r.n) + '</small></td><td><span class="rk-pill" style="background:' + BAND_C[b] + '">' + f2(r.risk) + '</span> ' + arrow(r.r30, r.risk) + '</td><td>' + f2(r.r30) + '</td><td>' + f2(r.r90) + '</td><td>' + spark(r.spark) + '</td><td>' + r.conf + '/9</td><td>' + r.years + '</td></tr>';
              });
            });
            html += '</tbody></table>' + (m.table_failed && m.table_failed.length ? '<p class="muted" style="font-size:12px">' + (H ? 'לא נטענו: ' : 'Not loaded: ') + rkEsc(m.table_failed.map((x) => x.split(':')[0]).join(', ')) + '</p>' : '') + '</div>';
            html += '<div class="rk-legend" dir="' + (H ? 'rtl' : 'ltr') + '"><b>' + (H ? 'מקרא: ' : 'Legend: ') + '</b>' +
              BAND_N.map((n, i) => '<span><i style="background:' + BAND_C[i] + '"></i>' + (i * 0.2).toFixed(1) + '–' + (i * 0.2 + 0.2).toFixed(1) + ' ' + n[H ? 0 : 1] + '</span>').join('') +
              '<span>' + (H ? '<b style="color:#dc2626">↑</b> הסיכון עלה בחודש · <b style="color:#16a34a">↓</b> ירד · → כמעט ללא שינוי' : '<b style="color:#dc2626">↑</b> risk rose over the month · <b style="color:#16a34a">↓</b> fell · → about flat') + '</span>' +
              '<span>' + (H ? '"שנה אחרונה" = גרף הסיכון ב-12 החודשים האחרונים · "ביטחון" 1–9 = כמה היסטוריה יש למודל' : '"Last year" = risk over the last 12 months · "Confidence" 1–9 = how much history the model has') + '</span>' +
              '<span class="muted">' + (H ? 'העבירו את העכבר על שורה להסבר (בטלפון: הקשה).' : 'Hover a row for an explanation (on phones: tap).') + '</span></div>';
            box.innerHTML = html;
            window.__rowTips(box);
            box.classList.add('rk-host'); box.__rk = () => s.build(box);
            return { html: true };
          };
        }
      }
    }

    // ----- macro (FRED + Tether) -----
    add('macro', 'usm2', null);
    ov('usm2', macroYoY('us_m2', 'M2', nm('M2 (מיליארדי דולר)', 'M2 (Billions)'), F11));
    add('macro', 'usm1', null);
    ov('usm1', macroYoY('us_m1', 'M1', nm('M1 (מיליארדי דולר)', 'M1 (Billions)'), F11));
    add('macro', 'fedbs', null);
    ov('fedbs', vsPrice('fed_bs', nm('מאזן הפד', 'Fed Balance Sheet'), nm('מאזן הפד (מיליוני דולר)', 'Fed Balance Sheet (Millions)'), '#00F294', F11, '$%{y:,.0f}M'));
    add('macro', 'fedfunds', null);
    ov('fedfunds', vsPrice('fed_funds', nm('ריבית הפד', 'Fed Funds Rate'), nm('ריבית הפד (%)', 'Fed Funds Rate (%)'), '#00F294', F11, '%{y:.2f}%'));
    add('macro', 'cpi', null);
    ov('cpi', macroYoY('cpi', 'CPI', 'CPI', F11, { hideLevel: true, barName: nm('אינפלציה שנתית %', 'CPI YoY %') }));
    add('macro', 'mortgage', null);
    ov('mortgage', macroYoY('mortgage30', nm('ריבית משכנתא 30 שנה', '30yr Mortgage Rate'), nm('ריבית משכנתא 30 שנה (%)', 'Mortgage (30yr) (%)'), F11, { hideLevel: true, levelHT: '%{y:.2f}%', barName: nm('שינוי שנתי בריבית %', 'Mortgage YoY %') }));
    add('macro', 'tetheryoy', null);
    ov('tetheryoy', macroYoY('usdt_cap', nm('היצע Tether', 'Tether Supply'), nm('שווי Tether (דולר)', 'Tether Cap (USD)'), toT('2016-03-01'), { daily: true, log: true, y2Range: [-60, 400], levelHT: '$%{y:,.3s}', barName: nm('Tether שינוי שנתי %', 'Tether YoY %') }));
    add('macro', 'tethermom', null);
    ov('tethermom', macroYoY('usdt_cap', nm('היצע Tether', 'Tether Supply'), nm('שווי Tether (דולר)', 'Tether Cap (USD)'), toT('2016-03-01'), { daily: true, log: true, lagDays: 30, y2Range: [-25, 50], levelHT: '$%{y:,.3s}', barName: nm('Tether שינוי חודשי %', 'Tether MoM %'), barTitle: nm('שינוי חודשי %', 'MoM %') }));

    // ----- macro indicators from FRED (2026-12-02, inspired by Into The Cryptoverse's macro page) -----
    // Each chart: the indicator (left axis), BTC price (right, log), US recessions shaded, zone lines, and a live
    // "what it says now" box: latest value + date, change over 3 / 12 months, zone meaning, signal for risk assets, what to watch.
    // 'macroboard' gathers every indicator in one table with an overall reading (also used by the dashboard card).
    {
      const MF = toT('2007-01-01');
      const H = () => I.lang === 'he';
      const rkE = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
      const MC = { g: '#16a34a', lg: '#65a30d', y: '#ca8a04', o: '#ea580c', r: '#dc2626', b: '#2563eb' };
      const sgn = (v, n = 2) => (fin(v) ? (v >= 0 ? '+' : '') + v.toFixed(n) : '—');
      const MON_HE = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
      const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const dateTxt = (tm, freq) => { const dt = new Date(tm * 1000), m = dt.getUTCMonth(), y = dt.getUTCFullYear();
        if (freq === 'm') return H() ? MON_HE[m] + ' ' + y : MON_EN[m] + ' ' + y;
        if (freq === 'q') return 'Q' + (Math.floor(m / 3) + 1) + ' ' + y;
        return isoD(tm); };
      const FREQ = { d: ['יומי', 'daily'], w: ['שבועי', 'weekly'], m: ['חודשי', 'monthly'], q: ['רבעוני', 'quarterly'] };
      // ---- next-release estimate (2026-12-02): from the last observation date and the agency's usual schedule.
      // rel: { a: agency, r: report name he/en, k: rule } ; rules: 'ff' first Friday, 'lf' last Friday, 'lt' last Tuesday,
      // 'd' around day N, 'bd' next business day, 'thu' / 'wed' weekly, 'q30' / 'q85' days after quarter end. lag = months after the next period.
      const UTCd = (y, m, d) => Date.UTC(y, m, d) / 1000;
      const wdIn = (y, m, wd, last) => { if (last) { const e = new Date(Date.UTC(y, m + 1, 0)); const d = e.getUTCDate() - ((e.getUTCDay() - wd + 7) % 7); return UTCd(y, m, d); } const f = new Date(Date.UTC(y, m, 1)); return UTCd(y, m, 1 + ((wd - f.getUTCDay() + 7) % 7)); };
      const nextRel = (c, lastT) => {
        const R0 = c.rel; if (!R0) return null; const now = Date.now() / 1000, dt = new Date(lastT * 1000);
        const today = new Date(), dayAdd = (n) => Math.floor(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + n) / 1000);
        const nextWd = (wd) => dayAdd(((wd - today.getUTCDay() + 7) % 7) || 7);
        if (R0.k === 'bd') { let add = 1; while ([0, 6].includes(new Date(dayAdd(add) * 1000).getUTCDay())) add++; return { t: dayAdd(add), every: true }; }
        if (R0.k === 'thu') return { t: nextWd(4), every: true };
        if (R0.k === 'wed') return { t: nextWd(3), every: true };
        let t;
        if (R0.k === 'q30' || R0.k === 'q85') { const qEnd = UTCd(dt.getUTCFullYear(), dt.getUTCMonth() + 6, 1); t = qEnd + (R0.k === 'q30' ? 29 : 85) * DAY; }
        else { const m = dt.getUTCMonth() + 1 + (R0.lag || 1), Y = dt.getUTCFullYear() + Math.floor(m / 12), M = m % 12; // release month of the NEXT period
          t = R0.k === 'ff' ? wdIn(Y, M, 5) : R0.k === 'lf' ? wdIn(Y, M, 5, true) : R0.k === 'lt' ? wdIn(Y, M, 2, true) : UTCd(Y, M, R0.day || 12); }
        return { t, late: t < now - 2 * DAY, approx: R0.k !== 'ff' };
      };
      const relTxt = (c, lastT, short) => {
        const n = nextRel(c, lastT), he = H(); if (!n) return '';
        const WD = he ? ['א\'', 'ב\'', 'ג\'', 'ד\'', 'ה\'', 'ו\'', 'ש\''] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const d = new Date(n.t * 1000), dm = d.getUTCDate() + '.' + (d.getUTCMonth() + 1), ds = dm + '.' + d.getUTCFullYear();
        if (short) return n.every ? (he ? 'יום ' : '') + WD[d.getUTCDay()] + ' ' + dm : n.late ? (he ? 'באיחור' : 'overdue') : (n.approx ? '~' : '') + dm;
        const who = c.rel.r[he ? 0 : 1] + ' (' + c.rel.a + ')';
        const ev = { bd: ['כל יום עסקים', 'every business day'], thu: ['כל יום חמישי', 'every Thursday'], wed: ['כל יום רביעי', 'every Wednesday'] }[c.rel.k];
        if (n.every) return he ? 'מתעדכן ' + ev[0] + '; הבא: יום ' + WD[d.getUTCDay()] + ' ' + ds + ' · ' + who : 'Updates ' + ev[1] + '; next: ' + WD[d.getUTCDay()] + ' ' + ds + ' · ' + who;
        if (n.late) return he ? 'הדוח הבא (' + who + ') מאחר לעומת הלוח הרגיל; צפוי בימים הקרובים.' : 'The next report (' + who + ') is late versus the usual schedule; expected in the coming days.';
        return (he ? 'הדוח הבא: ' + who + ', ' + (n.approx ? 'בערך ב-' : 'ביום ' + WD[d.getUTCDay()] + ' ') + ds : 'Next report: ' + who + ', ' + (n.approx ? 'around ' : WD[d.getUTCDay()] + ' ') + ds) + (c.rel.note ? ' (' + c.rel.note[he ? 0 : 1] + ')' : '') + '.';
      };
      // the series as shown: level, YoY %, monthly change, or scaled level
      const mSeries = (c) => {
        const r = rawS(c.key, MF - 800 * DAY); if (r.x.length < 3) return null;
        let s = r;
        if (c.tr === 'yoy') s = pctChg(r, lagIdx(r, 365));
        else if (c.tr === 'mchg') { const x = [], y = []; for (let i = 1; i < r.y.length; i++) { x.push(r.x[i]); y.push(r.y[i] - r.y[i - 1]); } s = { x, y }; }
        if (c.scale) s = { x: s.x, y: s.y.map((v) => v * c.scale) };
        const keep = s.x.map((tm) => tm >= MF - 400 * DAY);
        return { x: s.x.filter((_, i) => keep[i]), y: s.y.filter((_, i) => keep[i]) };
      };
      const valAt = (s, tm) => { let v = NaN; for (let i = 0; i < s.x.length && s.x[i] <= tm; i++) v = s.y[i]; return v; };
      const zoneOf = (c, v) => c.zones.find((z) => v < z[0]) || c.zones[c.zones.length - 1];
      const recShapes = () => {
        const r = rawS('mx_usrec', MF), out = []; let st = null;
        r.x.forEach((tm, i) => { if (r.y[i] >= 1 && st === null) st = tm; if (r.y[i] < 1 && st !== null) { out.push([st, tm]); st = null; } });
        if (st !== null) out.push([st, r.x[r.x.length - 1] + 31 * DAY]);
        return out.map(([a, b]) => ({ type: 'rect', xref: 'x', yref: 'paper', x0: isoD(a), x1: isoD(b), y0: 0, y1: 1, fillcolor: 'rgba(148,163,184,0.22)', line: { width: 0 }, layer: 'below' }));
      };
      // reading = everything the box and the board need
      const mRead = (c) => {
        const s = mSeries(c); if (!s || !s.x.length) return null;
        const i = s.x.length - 1, tm = s.x[i], v = s.y[i];
        const v3 = valAt(s, tm - 91 * DAY), v12 = valAt(s, tm - 365 * DAY);
        const avg3 = c.avg3 ? s.y.slice(-3).reduce((a, b) => a + b, 0) / Math.min(3, s.y.length) : v;
        const z = zoneOf(c, v), sg = c.sig(v, v - v3, v - v12, s, avg3);
        const hot = !!(c.hot && sg[0] > 0 && c.hot(v, v - v3, v - v12, s, avg3));
        return { c, s, tm, v, v3, v12, c3: v - v3, c12: v - v12, avg3, z, sig: sg[0], why: sg[1], whyEn: sg[2], hot, notable: sg[0] < 0 || hot };
      };
      const nxT = (c, rd) => (typeof c.next === 'function' ? (rd ? c.next(rd) : ['', '']) : c.next);
      const fmtV = (c, v) => (!fin(v) ? '—' : c.fmt ? c.fmt(v) : v.toFixed(c.dp == null ? 2 : c.dp) + (c.u || ''));
      const trendWord = (c, ch) => { const e = c.eps || 0.05; if (!fin(ch)) return ['', ''];
        return Math.abs(ch) < e ? ['יציב', 'flat'] : ch > 0 ? ['עולה', 'rising'] : ['יורד', 'falling']; };
      const SIG = { 1: ['רוח גבית לנכסי סיכון', 'tailwind for risk assets', '#16a34a', '▲'], 0: ['ניטרלי', 'neutral', '#64748b', '●'], '-1': ['רוח נגדית לנכסי סיכון', 'headwind for risk assets', '#dc2626', '▼'] };
      const mBox = (rd) => {
        const c = rd.c, he = H(), z = rd.z, col = MC[z[1]], sg = SIG[rd.sig], tw3 = trendWord(c, rd.c3), tw12 = trendWord(c, rd.c12);
        const ch = (x) => (c.fmtCh ? c.fmtCh(x) : sgn(x, c.dp == null ? 2 : c.dp) + (c.u === '%' ? (he ? ' נק\' אחוז' : ' pp') : ''));
        return '<div class="rk-now" dir="' + (he ? 'rtl' : 'ltr') + '"><div class="rk-v" style="border-color:' + col + '"><b style="color:' + col + '">' + fmtV(c, rd.v) + '</b><span>' + z[he ? 2 : 3] + '</span></div>' +
          '<div class="rk-t"><h4>' + c.t[he ? 0 : 1] + (he && c.term ? ' (<span dir="ltr">' + c.term + '</span>)' : '') + (he ? ' · מה זה אומר עכשיו' : ' · what it says now') + '</h4>' +
          '<p><b>' + (he ? 'הנתון האחרון (' : 'Latest (') + dateTxt(rd.tm, c.freq) + '): ' + fmtV(c, rd.v) + '.</b> ' +
          (he ? 'לפני 3 חודשים ' + fmtV(c, rd.v3) + ' (' + ch(rd.c3) + ', ' + tw3[0] + '), לפני שנה ' + fmtV(c, rd.v12) + ' (' + ch(rd.c12) + ', ' + tw12[0] + ').'
            : '3 months ago ' + fmtV(c, rd.v3) + ' (' + ch(rd.c3) + ', ' + tw3[1] + '), a year ago ' + fmtV(c, rd.v12) + ' (' + ch(rd.c12) + ', ' + tw12[1] + ').') +
          (c.avg3 ? (he ? ' ממוצע 3 החודשים האחרונים: ' : ' Last 3-month average: ') + fmtV(c, rd.avg3) + '.' : '') + '</p>' +
          '<p>' + z[he ? 4 : 5] + '</p>' +
          '<p><b style="color:' + sg[2] + '">' + sg[3] + ' ' + (he ? 'מה זה אומר לביטקוין: ' : 'What it means for bitcoin: ') + sg[he ? 0 : 1] + '.</b> ' + (he ? rd.why : rd.whyEn) + '</p>' +
          '<p class="muted"><b>' + (he ? 'מה לחפש בהמשך: ' : 'What to watch next: ') + '</b>' + nxT(c, rd)[he ? 0 : 1] + '</p>' +
          (c.rel ? '<p class="muted">🗓 ' + relTxt(c, rd.tm) + '</p>' : '') +
          '<p class="rk-dis">' + (he ? 'מקור: FRED (הפד של סנט לואיס), סדרה ' : 'Source: FRED (St. Louis Fed), series ') + c.fred + ' · ' + FREQ[c.freq][he ? 0 : 1] +
          (he ? ' · נשאב אוטומטית כל שעתיים; הנתון מתעדכן כשהממשלה מפרסמת. אזורים מוצללים = מיתון בארה"ב. תיאור, לא ייעוץ השקעות.' : ' · pulled automatically every 2 hours; the value changes when the government publishes. Shaded areas = US recessions. A description, not investment advice.') + '</p></div></div>';
      };
      const mChart = (c) => () => {
        const s = mSeries(c); if (!s || s.x.length < 3) return null;
        const sx = { x: s.x.filter((tm) => tm >= MF), y: s.y.filter((_, i) => s.x[i] >= MF) };
        const name = c.t[H() ? 0 : 1], ht = '%{y:,.' + (c.dp == null ? 2 : c.dp) + 'f}' + (c.u || '');
        const main = c.bars ? { type: 'bar', name, x: sx.x, y: sx.y, marker: { color: sx.y.map((v) => MC[zoneOf(c, v)[1]]) }, hovertemplate: ht + '<extra></extra>' }
          : ln(name, sx, '#1d4ed8', { w: 2, ht });
        const lines = c.zones.slice(0, -1).map((z) => hline(z[0], '#94a3b8', 'dot', 'y'));
        return { traces: [main, ln(nm('מחיר ביטקוין', 'Bitcoin Price'), sp(P, MF), '#f2a900', { y2: true, w: 1.2, ht: priceHT })],
          layout: { legend: legendBelow, bargap: 0.1, yaxis: linAx(c.yt[H() ? 0 : 1], c.yr ? { range: c.yr, autorange: false } : {}),
            yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }),
            shapes: recShapes().concat(lines, c.zero ? [hline(0, '#475569', 'solid', 'y')] : []) } };
      };
      // un-inversion of the yield curve: months since it last turned positive after being negative
      const sinceUninv = (s) => { let last = null; for (let i = 1; i < s.y.length; i++) if (s.y[i - 1] < 0 && s.y[i] >= 0) last = s.x[i]; return last ? (s.x[s.x.length - 1] - last) / DAY / 30.4 : Infinity; };
      const curveSig = (v, c3, c12, s) => {
        if (v < 0) return [-1, 'העקום הפוך: ריבית קצרה גבוהה מארוכה. היסטורית זה קדם לכל מיתון מאז שנות ה-70, בדרך כלל בתוך 6–24 חודשים.', 'The curve is inverted: short rates above long rates. Historically this preceded every recession since the 1970s, usually within 6–24 months.'];
        const m = sinceUninv(s);
        if (m < 12) return [-1, 'העקום חזר לחיובי לפני ' + Math.round(m) + ' חודשים אחרי היפוך. היסטורית דווקא השלב הזה (התיישרות אחרי היפוך) הוא הזמן שבו מיתונים התחילו, ונכסי סיכון ירדו.', 'The curve turned positive ' + Math.round(m) + ' months ago after an inversion. Historically this re-steepening phase is when recessions began and risk assets fell.'];
        if (m < 24) return [0, 'העקום חיובי כבר ' + Math.round(m) + ' חודשים אחרי היפוך. הסכנה ההיסטורית פוחתת, אבל עדיין בטווח שבו מיתונים הופיעו.', 'Positive for ' + Math.round(m) + ' months after an inversion. The historical danger is fading but still inside the window where recessions appeared.'];
        return [1, 'עקום נורמלי (ריבית ארוכה מעל קצרה) בלי היפוך אחרון. מצב של כלכלה בריאה.', 'A normal curve (long above short) with no recent inversion. A healthy-economy setting.'];
      };
      const MX = [
        { id: 'mxunrate', term: 'Unemployment Rate', rel: { a: 'BLS', r: ['דו"ח התעסוקה', 'Employment Situation'], k: 'ff' }, hot: (v, c3, c12) => c12 <= -0.3, key: 'mx_unrate', fred: 'UNRATE', freq: 'm', t: ['שיעור האבטלה בארה"ב', 'US unemployment rate'], yt: ['אבטלה (%)', 'Unemployment (%)'], u: '%', dp: 1, eps: 0.1, grp: 'jobs',
          zones: [[4, 'g', 'שוק עבודה חזק', 'strong labour market', 'אבטלה נמוכה מאוד: כמעט כל מי שרוצה לעבוד עובד. הכלכלה חזקה, אבל הפד לא ממהר להוריד ריבית.', 'Very low unemployment: almost everyone who wants a job has one. The economy is strong, but the Fed is in no hurry to cut rates.'],
            [5, 'lg', 'נורמלי', 'normal', 'אבטלה בטווח הרגיל. מה שחשוב כאן הוא הכיוון: עלייה מהירה היא סימן מיתון.', 'Unemployment in its normal range. What matters here is direction: a fast rise is a recession sign.'],
            [6.5, 'o', 'נחלש', 'weakening', 'אבטלה גבוהה מהרגיל: שוק העבודה נחלש, הצריכה בסכנה.', 'Above-normal unemployment: the labour market is weakening and spending is at risk.'],
            [99, 'r', 'מיתוני', 'recessionary', 'אבטלה ברמה של מיתון.', 'Unemployment at recession levels.']],
          sig: (v, c3, c12) => (c12 >= 0.5 ? [-1, 'האבטלה עלתה בחצי אחוז או יותר בשנה. עלייה כזו הופיעה כמעט רק לפני או בתוך מיתון; בשלב הראשון מניות וקריפטו נוטים לרדת, ורק אחר כך הורדות הריבית עוזרות.', 'Unemployment rose 0.5 pp or more in a year. Rises like this almost only came before or during recessions; risk assets tend to fall first, and only later do rate cuts help.']
            : c12 <= -0.2 ? [1, 'האבטלה יורדת: הכלכלה מתחזקת, טוב לרווחים ולתיאבון הסיכון.', 'Unemployment is falling: the economy is strengthening, good for earnings and risk appetite.']
              : [0, 'האבטלה יציבה יחסית. אין כאן כרגע איתות חזק לשום כיוון.', 'Unemployment is fairly stable. No strong signal either way right now.']),
          next: (rd) => { const lo = Math.min(...rd.s.y.filter((_, i) => rd.s.x[i] >= rd.tm - 365 * DAY)), tr = lo + 0.5, gap = tr - rd.v;
            return ['היום ' + rd.v.toFixed(1) + '%. השפל של 12 החודשים האחרונים: ' + lo.toFixed(1) + '%. אם האבטלה תעלה אל ' + tr.toFixed(1) + '% ומעלה (חצי אחוז מעל השפל' + (gap > 0 ? ', עוד ' + gap.toFixed(1) + ' נק\' אחוז מהיום' : ', כבר שם') + ') זה סימן מיתון קלאסי: מכביד על מניות וקריפטו. אם תמשיך לרדת או תישאר יציבה, הכלכלה בריאה ואין איתות שלילי.',
              'Today ' + rd.v.toFixed(1) + '%. 12-month low: ' + lo.toFixed(1) + '%. If unemployment rises to ' + tr.toFixed(1) + '% or more (0.5 pp above the low' + (gap > 0 ? ', ' + gap.toFixed(1) + ' pp from today' : ', already there') + ') that is a classic recession sign: a headwind for stocks and crypto. If it keeps falling or stays flat, the economy is healthy and there is no negative signal.']; } },
        { id: 'mxsahm', term: 'Sahm Rule', rel: { a: 'BLS', r: ['דו"ח התעסוקה', 'Employment Situation'], k: 'ff' }, key: 'mx_sahm', fred: 'SAHMREALTIME', freq: 'm', t: ['חוק סאם (אזהרת מיתון)', 'Sahm rule recession indicator'], yt: ['נקודות אחוז', 'Percentage points'], dp: 2, eps: 0.05, grp: 'jobs',
          zones: [[0.3, 'g', 'רגוע', 'calm', 'ממוצע האבטלה של 3 חודשים קרוב לשפל של השנה האחרונה. אין סימן מיתון.', 'The 3-month average unemployment is close to its 12-month low. No recession sign.'],
            [0.5, 'y', 'אזהרה', 'warning', 'האבטלה מתחילה לטפס. עוד לא טריגר, אבל המגמה מדאיגה.', 'Unemployment is starting to climb. Not a trigger yet, but the trend is worrying.'],
            [99, 'r', 'טריגר מיתון', 'recession trigger', 'מעל 0.5: לפי חוק סאם, כל פעם שזה קרה מאז 1970 ארה"ב כבר הייתה בתחילת מיתון (חריג אחד: 2024).', 'Above 0.5: by the Sahm rule, every time this happened since 1970 the US was already entering a recession (one miss: 2024).']],
          sig: (v) => (v >= 0.5 ? [-1, 'טריגר מיתון פעיל. היסטורית מניות ירדו בחודשים הראשונים של מיתון.', 'Recession trigger is on. Historically stocks fell in the first months of a recession.']
            : v >= 0.3 ? [0, 'אזור אזהרה. כדאי לעקוב כל חודש.', 'Warning zone. Worth watching every month.'] : [1, 'אין סימן מיתון משוק העבודה.', 'No recession sign from the labour market.']),
          next: (rd) => ['היום ' + rd.v.toFixed(2) + '. שלושה מצבים: מתחת ל-0.3 = רגוע, אין סימן מיתון (המצב עכשיו' + (rd.v < 0.3 ? '' : ' לא') + '). אם המדד יעלה אל 0.3–0.5 = אזהרה: האבטלה מתחילה לטפס. אם יעלה מעל 0.5 (עוד ' + Math.max(0, 0.5 - rd.v).toFixed(2) + ' מהיום) = הטריגר: היסטורית ארה"ב כבר הייתה בתחילת מיתון, ומניות וקריפטו ירדו בחודשים שאחרי. ירידה חזרה מתחת ל-0.3 אחרי טריגר = הרגעה.',
              'Today ' + rd.v.toFixed(2) + '. Three states: below 0.3 = calm, no recession sign. If it rises to 0.3–0.5 = warning: unemployment is starting to climb. If it rises above 0.5 (' + Math.max(0, 0.5 - rd.v).toFixed(2) + ' from today) = the trigger: historically the US was already entering a recession, and stocks and crypto fell in the months after. A drop back below 0.3 after a trigger = all clear.'] },
        { id: 'mxpayems', term: 'Nonfarm Payrolls', rel: { a: 'BLS', r: ['דו"ח התעסוקה (NFP)', 'Employment Situation (NFP)'], k: 'ff' }, key: 'mx_payems', fred: 'PAYEMS', freq: 'm', tr: 'mchg', bars: true, avg3: true, t: ['תוספת משרות חודשית (NFP)', 'Monthly job gains (NFP)'], yt: ['אלפי משרות בחודש', 'Thousands of jobs per month'], dp: 0, eps: 20, grp: 'jobs', yr: [-800, 1200], zero: true,
          fmt: (v) => (v >= 0 ? '+' : '') + Math.round(v) + (I.lang === 'he' ? ' אלף' : 'K'), fmtCh: (x) => (x >= 0 ? '+' : '') + Math.round(x),
          zones: [[0, 'r', 'מאבדים משרות', 'losing jobs', 'המשק מאבד משרות: זה סימן מובהק של מיתון.', 'The economy is losing jobs: a clear recession sign.'],
            [100, 'y', 'האטה', 'slowing', 'תוספת משרות חלשה: המשק מאט.', 'Weak job gains: the economy is slowing.'],
            [250, 'g', 'צמיחה בריאה', 'healthy growth', 'תוספת משרות בריאה: הכלכלה צומחת בקצב טוב.', 'Healthy job gains: the economy is growing at a good pace.'],
            [1e9, 'o', 'חם מאוד', 'very hot', 'תוספת משרות חזקה מאוד: יכולה ללחוץ על השכר והאינפלציה ולהשאיר את הריבית גבוהה.', 'Very strong gains: can push wages and inflation up and keep rates high.']],
          sig: (v, c3, c12, s, a3) => (a3 < 0 ? [-1, 'ממוצע 3 חודשים שלילי: המשק מאבד משרות.', 'The 3-month average is negative: the economy is losing jobs.'] : a3 < 75 ? [0, 'קצב יצירת המשרות נחלש. אם זה ממשיך, זה מגדיל סיכוי למיתון אבל גם להורדות ריבית.', 'Job creation is slowing. If it continues, recession odds rise, but so do rate-cut odds.']
            : a3 > 300 ? [0, 'שוק עבודה חם מאוד: טוב לכלכלה, אבל הפד עלול להשאיר ריבית גבוהה.', 'Very hot labour market: good for the economy, but the Fed may keep rates high.'] : [1, 'יצירת משרות בריאה: כלכלה צומחת בלי להתחמם יתר על המידה.', 'Healthy job creation: growth without overheating.']),
          next: (rd) => ['ממוצע 3 החודשים האחרונים היום: ' + (rd.avg3 >= 0 ? '+' : '') + Math.round(rd.avg3) + ' אלף משרות בחודש. אם הממוצע יירד מתחת ל-100 אלף = האטה; מתחת ל-0 (המשק מאבד משרות) = סימן מיתון חזק ומכביד. אם יעלה מעל 250 אלף = שוק חם מדי, והפד עלול להשאיר ריבית גבוהה. בין 100 ל-250 אלף = האזור הבריא. שימו לב: החודשים האחרונים מתוקנים לעיתים קרובות.',
              'Last 3-month average today: ' + (rd.avg3 >= 0 ? '+' : '') + Math.round(rd.avg3) + 'K jobs a month. If the average drops below 100K = slowdown; below 0 (losing jobs) = a strong recession sign, a headwind. Above 250K = too hot, and the Fed may keep rates high. 100–250K = the healthy zone. Note: recent months are often revised.'] },
        { id: 'mxclaims', term: 'Initial Jobless Claims', rel: { a: 'DOL', r: ['תביעות אבטלה', 'Jobless claims'], k: 'thu' }, hot: (v) => v < 210, key: 'mx_claims', fred: 'ICSA', freq: 'w', scale: 0.001, t: ['תביעות אבטלה ראשוניות (שבועי)', 'Initial jobless claims (weekly)'], yt: ['אלפי תביעות בשבוע', 'Thousands per week'], dp: 0, eps: 8, grp: 'jobs', yr: [150, 450],
          fmt: (v) => Math.round(v) + (I.lang === 'he' ? ' אלף' : 'K'), fmtCh: (x) => (x >= 0 ? '+' : '') + Math.round(x),
          zones: [[250, 'g', 'נמוך', 'low', 'מעט אנשים מגישים תביעת אבטלה חדשה: פיטורים נדירים.', 'Few new jobless claims: layoffs are rare.'],
            [300, 'y', 'עולה', 'rising', 'הפיטורים מתרבים. זה הנתון המהיר ביותר על שוק העבודה (מתפרסם כל יום חמישי).', 'Layoffs are picking up. This is the fastest labour-market data (published every Thursday).'],
            [1e9, 'r', 'גבוה', 'high', 'רמת תביעות של האטה חדה או מיתון.', 'Claims at levels of a sharp slowdown or recession.']],
          sig: (v, c3, c12) => (v >= 300 || c12 > 50 ? [-1, 'התביעות גבוהות או עלו חד בשנה: גל פיטורים.', 'Claims are high or up sharply over the year: a layoff wave.'] : v < 250 ? [1, 'פיטורים מעטים: שוק עבודה יציב.', 'Few layoffs: a stable labour market.'] : [0, 'עלייה מתונה. עדיין לא מדאיג.', 'A moderate rise. Not alarming yet.']),
          next: (rd) => ['היום ' + Math.round(rd.v) + ' אלף בשבוע. אם יעלה מעל 300 אלף ויישאר שם 3–4 שבועות (עוד ' + Math.max(0, Math.round(300 - rd.v)) + ' אלף מהיום) = גל פיטורים, סימן מיתון ומכביד. בין 250 ל-300 אלף = התחממות שכדאי לעקוב אחריה. מתחת ל-250 אלף = שוק עבודה יציב.',
              'Today ' + Math.round(rd.v) + 'K a week. If it rises above 300K and stays there 3–4 weeks (' + Math.max(0, Math.round(300 - rd.v)) + 'K from today) = a layoff wave, a recession sign and a headwind. 250–300K = heating up, worth watching. Below 250K = a stable labour market.'] },
        { id: 'mxcorecpi', term: 'Core CPI', rel: { a: 'BLS', r: ['מדד המחירים לצרכן', 'CPI'], k: 'd', day: 12 }, hot: (v, c3) => v < 2.5 || c3 <= -0.3, key: 'mx_corecpi', fred: 'CPILFESL', freq: 'm', tr: 'yoy', t: ['אינפלציית ליבה (CPI בלי מזון ואנרגיה)', 'Core CPI inflation (ex food & energy)'], yt: ['שינוי שנתי (%)', 'Year-over-year (%)'], u: '%', dp: 2, eps: 0.1, grp: 'infl',
          zones: [[2.5, 'g', 'קרוב ליעד', 'near target', 'האינפלציה קרובה ליעד של 2%. זה נותן לפד מרחב להוריד ריבית.', 'Inflation is close to the 2% target. That gives the Fed room to cut rates.'],
            [3.5, 'y', 'מעל היעד', 'above target', 'האינפלציה עדיין מעל היעד. הפד נזהר בהורדות ריבית.', 'Inflation is still above target. The Fed is careful about cuts.'],
            [99, 'r', 'גבוהה', 'high', 'אינפלציה גבוהה: לחץ על הפד להעלות או להשאיר ריבית גבוהה. כך היה ב-2022, שנה רעה לקריפטו.', 'High inflation: pressure on the Fed to hike or hold. That was 2022, a bad year for crypto.']],
          sig: (v, c3) => (v < 2.5 ? [1, 'אינפלציה נמוכה מאפשרת לפד להוריד ריבית: כסף זול יותר, טוב לנכסי סיכון.', 'Low inflation lets the Fed cut: cheaper money, good for risk assets.'] : v > 3.5 ? [-1, 'אינפלציה גבוהה מרחיקה הורדות ריבית ושומרת כסף יקר.', 'High inflation pushes rate cuts away and keeps money expensive.']
            : c3 < -0.15 ? [1, 'מעל היעד, אבל יורדת: הכיוון תומך בהורדות ריבית.', 'Above target but falling: the direction supports rate cuts.'] : c3 > 0.15 ? [-1, 'מעל היעד ועולה שוב: סיכון שהפד יעצור את ההורדות.', 'Above target and rising again: risk that the Fed pauses cuts.'] : [0, 'מעל היעד ויציבה: הפד ימשיך בזהירות.', 'Above target and steady: the Fed stays cautious.']),
          next: (rd) => ['היום ' + rd.v.toFixed(2) + '% (לפני 3 חודשים ' + rd.v3.toFixed(2) + '%). אם תרד מתחת ל-2.5% (עוד ' + Math.max(0, rd.v - 2.5).toFixed(2) + ' נק\' אחוז) = הפד מקבל מרחב להוריד ריבית: כסף זול יותר, תומך בביטקוין. אם תעלה מעל 3.5% = הפד עלול להחזיק או להעלות ריבית, מכביד (כמו 2022). בין לבין: הכיוון קובע, ירידה טובה ועלייה רעה.',
              'Today ' + rd.v.toFixed(2) + '% (3 months ago ' + rd.v3.toFixed(2) + '%). If it falls below 2.5% (' + Math.max(0, rd.v - 2.5).toFixed(2) + ' pp away) = room for the Fed to cut: cheaper money, supportive for bitcoin. If it rises above 3.5% = the Fed may hold or hike, a headwind (like 2022). In between: direction decides, falling is good and rising is bad.'] },
        { id: 'mxcorepce', term: 'Core PCE', rel: { a: 'BEA', r: ['הכנסה והוצאה אישית (PCE)', 'Personal Income & Outlays (PCE)'], k: 'lf' }, hot: (v, c3) => v < 2.3 || c3 <= -0.3, key: 'mx_corepce', fred: 'PCEPILFE', freq: 'm', tr: 'yoy', t: ['אינפלציית PCE ליבה (המדד של הפד)', 'Core PCE inflation (the Fed\'s gauge)'], yt: ['שינוי שנתי (%)', 'Year-over-year (%)'], u: '%', dp: 2, eps: 0.1, grp: 'infl',
          zones: [[2.3, 'g', 'ביעד', 'on target', 'המדד שהפד באמת מכוון אליו קרוב ל-2%.', 'The measure the Fed actually targets is close to 2%.'],
            [3, 'y', 'מעל היעד', 'above target', 'מעט מעל היעד של הפד.', 'Somewhat above the Fed\'s target.'],
            [99, 'r', 'גבוהה', 'high', 'רחוק מהיעד: הפד לא יוריד ריבית בקלות.', 'Far from target: the Fed will not cut easily.']],
          sig: (v, c3) => (v < 2.3 ? [1, 'הפד ביעד שלו: מרחב להקלות.', 'The Fed is on target: room to ease.'] : v > 3 ? [-1, 'רחוק מהיעד: מדיניות הדוקה נשארת.', 'Far from target: tight policy stays.'] : c3 < -0.1 ? [1, 'יורדת לכיוון היעד.', 'Falling towards target.'] : [0, 'מעל היעד בלי ירידה ברורה.', 'Above target without a clear decline.']),
          next: (rd) => ['היום ' + rd.v.toFixed(2) + '% (לפני 3 חודשים ' + rd.v3.toFixed(2) + '%). אם תרד אל 2.3% ומטה (עוד ' + Math.max(0, rd.v - 2.3).toFixed(2) + ' נק\' אחוז) = הפד ביעד ויכול להוריד ריבית: תומך. כל עוד מעל 3% = הפד לא ימהר להקל: מכביד. בין 2.3% ל-3% = ניטרלי, תלוי בכיוון.',
              'Today ' + rd.v.toFixed(2) + '% (3 months ago ' + rd.v3.toFixed(2) + '%). If it falls to 2.3% or lower (' + Math.max(0, rd.v - 2.3).toFixed(2) + ' pp away) = the Fed is on target and can cut: supportive. While above 3% = the Fed won\'t rush to ease: a headwind. 2.3–3% = neutral, direction decides.'] },
        { id: 'mxt10y2y', term: '10Y–2Y Treasury Spread', rel: { a: 'Treasury', r: ['תשואות האוצר', 'Treasury yields'], k: 'bd' }, key: 'mx_t10y2y', fred: 'T10Y2Y', freq: 'd', t: ['עקום התשואות: 10 שנים פחות 2 שנים', 'Yield curve: 10-year minus 2-year'], yt: ['פער (נק\' אחוז)', 'Spread (pp)'], dp: 2, eps: 0.1, grp: 'rates', zero: true,
          zones: [[0, 'r', 'הפוך', 'inverted', 'ריבית לשנתיים גבוהה מריבית ל-10 שנים: השוק מצפה להאטה והורדות ריבית בעתיד.', 'The 2-year rate is above the 10-year: markets expect a slowdown and future cuts.'],
            [0.5, 'y', 'שטוח', 'flat', 'עקום שטוח: אין פרמיה על הלוואה ארוכה.', 'A flat curve: no premium for lending long.'],
            [99, 'g', 'נורמלי', 'normal', 'עקום חיובי ותלול: המצב הרגיל של כלכלה בריאה.', 'A positive, steep curve: the normal state of a healthy economy.']],
          sig: curveSig, next: (rd) => ['היום ' + rd.v.toFixed(2) + '. אם הפער יירד מתחת ל-0 (עקום הפוך) = אזהרת מיתון לטווח של 6–24 חודשים: מכביד. אם יחזור מעל 0 אחרי היפוך = שלב ההתיישרות, שבו היסטורית המיתונים התחילו בפועל: מכביד במיוחד בשנה הראשונה. כל עוד הפער חיובי ואין היפוך בשנתיים האחרונות = מצב תקין.',
              'Today ' + rd.v.toFixed(2) + '. If the spread drops below 0 (inverted) = a recession warning for the next 6–24 months: a headwind. If it climbs back above 0 after an inversion = the re-steepening phase, when recessions historically actually began: a strong headwind in the first year. While positive with no inversion in the last two years = normal.'] },
        { id: 'mxt10y3m', term: '10Y–3M Treasury Spread', rel: { a: 'Treasury', r: ['תשואות האוצר', 'Treasury yields'], k: 'bd' }, key: 'mx_t10y3m', fred: 'T10Y3M', freq: 'd', t: ['עקום התשואות: 10 שנים פחות 3 חודשים', 'Yield curve: 10-year minus 3-month'], yt: ['פער (נק\' אחוז)', 'Spread (pp)'], dp: 2, eps: 0.1, grp: 'rates', zero: true,
          zones: [[0, 'r', 'הפוך', 'inverted', 'המדד שהפד של ניו יורק משתמש בו לחיזוי מיתון. הפוך = סיכוי מיתון גבוה.', 'The spread the New York Fed uses for recession odds. Inverted = high recession odds.'],
            [0.75, 'y', 'שטוח', 'flat', 'עקום שטוח.', 'A flat curve.'],
            [99, 'g', 'נורמלי', 'normal', 'עקום תקין.', 'A healthy curve.']],
          sig: curveSig, next: (rd) => ['היום ' + rd.v.toFixed(2) + '. אם יירד מתחת ל-0 = עקום הפוך, הפד של ניו יורק מעלה את סיכויי המיתון: מכביד. חזרה מעל 0 אחרי היפוך = שלב ההתיישרות המסוכן. מעל 0.75 ויציב = עקום תקין.',
              'Today ' + rd.v.toFixed(2) + '. If it drops below 0 = inverted, the New York Fed\'s recession odds rise: a headwind. Back above 0 after an inversion = the dangerous re-steepening phase. Above 0.75 and steady = a healthy curve.'] },
        { id: 'mxreal10', term: '10Y Real Yield (TIPS)', rel: { a: 'Treasury', r: ['תשואות TIPS', 'TIPS yields'], k: 'bd' }, hot: (v, c3) => v < 0.5 || c3 <= -0.4, key: 'mx_real10', fred: 'DFII10', freq: 'd', t: ['ריבית ריאלית ל-10 שנים (TIPS)', '10-year real yield (TIPS)'], yt: ['ריבית ריאלית (%)', 'Real yield (%)'], u: '%', dp: 2, eps: 0.1, grp: 'rates', zero: true,
          zones: [[0, 'g', 'שלילית', 'negative', 'ריבית אחרי אינפלציה שלילית: להחזיק מזומן ואג"ח מפסיד, אז כסף זורם לנכסים כמו ביטקוין וזהב (2020–2021).', 'Rates below inflation: holding cash and bonds loses, so money flows to assets like bitcoin and gold (2020–2021).'],
            [1.5, 'y', 'מתונה', 'moderate', 'ריבית ריאלית חיובית מתונה.', 'A moderate positive real yield.'],
            [99, 'o', 'גבוהה', 'high', 'כסף "יקר": אג"ח ממשלתי בטוח נותן תשואה ריאלית טובה, וזה מתחרה בנכסי סיכון.', 'Expensive money: safe government bonds pay a good real return, which competes with risk assets.']],
          sig: (v, c3) => (c3 <= -0.25 ? [1, 'הריבית הריאלית יורדת: תנאים נוחים יותר לנכסים בלי תשואה כמו ביטקוין.', 'Real yields are falling: friendlier for non-yielding assets like bitcoin.'] : c3 >= 0.25 ? [-1, 'הריבית הריאלית עולה: לחץ על נכסי סיכון.', 'Real yields are rising: pressure on risk assets.'] : v < 0.5 ? [1, 'ריבית ריאלית נמוכה.', 'Low real yields.'] : v > 2 ? [-1, 'ריבית ריאלית גבוהה ויציבה.', 'High, steady real yields.'] : [0, 'יציבה, בלי השפעה מיוחדת.', 'Steady, no special effect.']),
          next: (rd) => ['היום ' + rd.v.toFixed(2) + '% (לפני 3 חודשים ' + rd.v3.toFixed(2) + '%). אם תרד מתחת ל-1.5% (עוד ' + Math.max(0, rd.v - 1.5).toFixed(2) + ' נק\' אחוז) = כסף זול יותר, תומך בביטקוין; מתחת ל-0 = מצב כמו 2020–2021, תומך מאוד. אם תעלה מעל 2.5% = כסף יקר מאוד, מכביד. גם הכיוון חשוב: ירידה של 0.25 נק\' אחוז ויותר ב-3 חודשים = תומך, עלייה דומה = מכביד.',
              'Today ' + rd.v.toFixed(2) + '% (3 months ago ' + rd.v3.toFixed(2) + '%). If it falls below 1.5% (' + Math.max(0, rd.v - 1.5).toFixed(2) + ' pp away) = cheaper money, supportive for bitcoin; below 0 = like 2020–2021, very supportive. If it rises above 2.5% = very expensive money, a headwind. Direction matters too: a fall of 0.25 pp or more over 3 months = supportive, a similar rise = a headwind.'] },
        { id: 'mxrrp', term: 'Overnight Reverse Repo (ON RRP)', rel: { a: 'NY Fed', r: ['ריפו הפוך', 'Reverse repo'], k: 'bd' }, key: 'mx_rrp', fred: 'RRPONTSYD', freq: 'd', t: ['ריפו הפוך של הפד (ONRRP)', 'Fed overnight reverse repo (ONRRP)'], yt: ['מיליארדי דולר', 'Billions of USD'], dp: 0, eps: 25, grp: 'liq',
          fmt: (v) => '$' + Math.round(v).toLocaleString('en-US') + 'B', fmtCh: (x) => (x >= 0 ? '+$' : '-$') + Math.abs(Math.round(x)).toLocaleString('en-US') + 'B',
          zones: [[100, 'o', 'כמעט ריק', 'nearly empty', 'הכרית התרוקנה: הכסף שחנה בפד כבר חזר לשווקים. מקור הנזילות הזה מוצה.', 'The cushion is drained: money parked at the Fed has already returned to markets. This liquidity source is used up.'],
            [800, 'y', 'בינוני', 'medium', 'יש עדיין כסף שחונה בפד ויכול לזרום לשווקים.', 'Some money is still parked at the Fed and can flow to markets.'],
            [1e9, 'b', 'גבוה', 'high', 'הרבה כסף חונה בפד במקום בשווקים (שיא 2.5 טריליון ב-2022).', 'Lots of money parked at the Fed instead of markets (peak $2.5T in 2022).']],
          sig: (v, c3) => (v < 100 ? [0, 'אין יותר "דלק" מהריפו ההפוך. מעכשיו הנזילות תלויה במאזן הפד ובחשבון האוצר.', 'No more "fuel" from reverse repo. Liquidity now depends on the Fed balance sheet and the Treasury account.'] : c3 < -50 ? [1, 'הכסף יוצא מהפד וחוזר לשווקים: תוספת נזילות (כמו 2023–2024).', 'Money is leaving the Fed and returning to markets: added liquidity (like 2023–2024).'] : c3 > 50 ? [-1, 'כסף נשאב חזרה לפד: פחות נזילות לשווקים.', 'Money is being pulled back into the Fed: less market liquidity.'] : [0, 'יציב.', 'Steady.']),
          next: (rd) => ['היום $' + Math.round(rd.v) + ' מיליארד. ' + (rd.v < 100 ? 'הכרית כמעט ריקה, אז ממנה כבר לא יבוא עוד כסף לשווקים. ' : '') + 'אם היתרה תזנק פתאום (למשל מעל 200 מיליארד בתוך שבועות) = כסף בורח לחוף מבטחים, סימן ללחץ: מכביד. ירידה מתמשכת מרמה גבוהה = כסף חוזר לשווקים: תומך.',
              'Today $' + Math.round(rd.v) + 'B. ' + (rd.v < 100 ? 'The cushion is almost empty, so no more money will come to markets from it. ' : '') + 'If the balance jumps suddenly (e.g. above $200B within weeks) = money fleeing to safety, a stress sign: a headwind. A steady fall from a high level = money returning to markets: supportive.'] },
        { id: 'mxnfci', term: 'NFCI – Financial Conditions', rel: { a: 'Chicago Fed', r: ['NFCI', 'NFCI'], k: 'wed' }, hot: (v) => v < -0.5, key: 'mx_nfci', fred: 'NFCI', freq: 'w', t: ['מדד תנאים פיננסיים (NFCI, פד שיקגו)', 'Financial conditions index (NFCI, Chicago Fed)'], yt: ['ערך המדד', 'Index'], dp: 2, eps: 0.05, grp: 'liq', zero: true,
          zones: [[-0.5, 'g', 'רופפים מאוד', 'very loose', 'קל מאוד ללוות ולגייס כסף: סביבה טובה מאוד לנכסי סיכון.', 'Very easy to borrow and raise money: a very good setting for risk assets.'],
            [0, 'lg', 'רופפים', 'loose', 'תנאים נוחים מהממוצע ההיסטורי.', 'Conditions easier than the historical average.'],
            [0.5, 'o', 'מתהדקים', 'tightening', 'תנאים הדוקים מהממוצע: האשראי מתייקר.', 'Tighter than average: credit is getting more expensive.'],
            [99, 'r', 'לחץ', 'stress', 'לחץ פיננסי (כמו 2008 או מרץ 2020).', 'Financial stress (like 2008 or March 2020).']],
          sig: (v, c3) => (v > 0 ? [-1, 'תנאים הדוקים מהממוצע: רוח נגדית.', 'Tighter than average: a headwind.'] : c3 > 0.1 ? [0, 'עדיין רופפים, אבל מתהדקים.', 'Still loose, but tightening.'] : [1, 'תנאים פיננסיים רופפים: כסף זמין, תומך בנכסי סיכון.', 'Loose financial conditions: money is available, supportive for risk assets.']),
          next: (rd) => ['היום ' + rd.v.toFixed(2) + '. אם יעלה מעל 0 (עוד ' + Math.max(0, -rd.v).toFixed(2) + ') = תנאים הדוקים מהממוצע, האשראי מתייקר: מכביד. מעל 0.5 = לחץ פיננסי. אם ירד מתחת ל-‎-0.5 = תנאים רופפים מאוד: טוב במיוחד לנכסי סיכון.',
              'Today ' + rd.v.toFixed(2) + '. If it rises above 0 (' + Math.max(0, -rd.v).toFixed(2) + ' away) = tighter than average, credit gets more expensive: a headwind. Above 0.5 = financial stress. If it falls below -0.5 = very loose: especially good for risk assets.'] },
        { id: 'mxhy', term: 'High Yield Spread (OAS)', rel: { a: 'ICE BofA', r: ['פער אשראי', 'Credit spread'], k: 'bd' }, key: 'mx_hy', fred: 'BAMLH0A0HYM2', freq: 'd', t: ['פער אג"ח זבל (High Yield)', 'High-yield credit spread'], yt: ['פער מעל אג"ח ממשלתי (%)', 'Spread over Treasuries (%)'], u: '%', dp: 2, eps: 0.15, grp: 'liq',
          zones: [[3.5, 'g', 'תיאבון סיכון גבוה', 'high risk appetite', 'משקיעים מוכנים להלוות לחברות חלשות בפרמיה נמוכה: אופטימיות.', 'Investors lend to weak companies for a small premium: optimism.'],
            [5, 'y', 'רגיל', 'normal', 'פער בטווח הרגיל.', 'A normal spread.'],
            [7, 'o', 'פחד', 'fear', 'משקיעים דורשים פיצוי גבוה: חשש מפשיטות רגל.', 'Investors demand a high premium: fear of defaults.'],
            [99, 'r', 'פאניקת אשראי', 'credit panic', 'משבר אשראי (2008, 2020).', 'A credit crisis (2008, 2020).']],
          sig: (v, c3) => (c3 >= 0.75 || v >= 6 ? [-1, 'הפער התרחב ב-0.75 נק\' אחוז או יותר ב-3 חודשים, או גבוה מ-6%: פחד בשוק האשראי, לרוב יחד עם ירידות במניות ובקריפטו.', 'The spread widened 0.75 pp or more in 3 months, or is above 6%: fear in credit markets, usually alongside falling stocks and crypto.'] : v < 4 ? [1, 'פער צר: שוק האשראי רגוע ומוכן לסיכון.', 'A tight spread: credit markets are calm and risk-on.'] : [0, 'פער רגיל.', 'A normal spread.']),
          next: (rd) => ['היום ' + rd.v.toFixed(2) + '% (לפני 3 חודשים ' + rd.v3.toFixed(2) + '%). אם הפער ימשיך לעלות מעל 5% = פחד בשוק האשראי; מעל 7% = פאניקה, לרוב יחד עם ירידות חדות במניות ובקריפטו. אם יחזור מתחת ל-3.5% = רגיעה: תומך.',
              'Today ' + rd.v.toFixed(2) + '% (3 months ago ' + rd.v3.toFixed(2) + '%). If the spread keeps rising above 5% = fear in credit markets; above 7% = panic, usually with sharp falls in stocks and crypto. If it returns below 3.5% = calm: supportive.'] },
        { id: 'mxgdp', term: 'Real GDP Growth', rel: { a: 'BEA', r: ['תמ"ג (אומדן ראשון)', 'GDP (advance estimate)'], k: 'q30', note: ['בין לבין יש תיקונים חודשיים', 'revisions come monthly in between'] }, hot: (v) => v >= 3, key: 'mx_gdp', fred: 'GDPC1', freq: 'q', tr: 'yoy', bars: true, t: ['צמיחת התמ"ג הריאלי (שנתי)', 'Real GDP growth (year over year)'], yt: ['שינוי שנתי (%)', 'Year-over-year (%)'], u: '%', dp: 1, eps: 0.2, grp: 'growth', zero: true, yr: [-10, 13],
          zones: [[0, 'r', 'מיתון', 'contraction', 'הכלכלה מתכווצת.', 'The economy is shrinking.'],
            [1.5, 'y', 'האטה', 'slow', 'צמיחה חלשה.', 'Weak growth.'],
            [3.5, 'g', 'צמיחה', 'growth', 'צמיחה בריאה.', 'Healthy growth.'],
            [99, 'lg', 'חזקה', 'strong', 'צמיחה חזקה.', 'Strong growth.']],
          sig: (v) => (v < 0 ? [-1, 'כלכלה מתכווצת: רווחים יורדים ותיאבון סיכון נמוך.', 'A shrinking economy: falling earnings and low risk appetite.'] : v < 1 ? [0, 'צמיחה חלשה מאוד.', 'Very weak growth.'] : [1, 'הכלכלה צומחת.', 'The economy is growing.']),
          next: (rd) => ['היום ' + rd.v.toFixed(1) + '% בשנה. אם הצמיחה תרד מתחת ל-1.5% = האטה; מתחת ל-0 = הכלכלה מתכווצת (מיתון): מכביד. מעל 3% = צמיחה חזקה: טוב במיוחד.',
              'Today ' + rd.v.toFixed(1) + '% a year. If growth drops below 1.5% = slowdown; below 0 = contraction (recession): a headwind. Above 3% = strong growth: especially good.'] },
        { id: 'mxdebt', term: 'Debt-to-GDP', rel: { a: 'OMB/Fed', r: ['חוב/תמ"ג', 'Debt/GDP'], k: 'q85' }, key: 'mx_debtgdp', fred: 'GFDEGDQ188S', freq: 'q', t: ['חוב ממשלתי ביחס לתמ"ג', 'Federal debt to GDP'], yt: ['% מהתמ"ג', '% of GDP'], u: '%', dp: 1, eps: 0.5, grp: 'growth',
          zones: [[80, 'g', 'נמוך', 'low', 'חוב ממשלתי מתון.', 'Moderate government debt.'],
            [100, 'y', 'גבוה', 'high', 'החוב קרוב לגודל הכלכלה כולה.', 'Debt is close to the size of the whole economy.'],
            [99999, 'o', 'גבוה מאוד', 'very high', 'החוב גדול מהכלכלה כולה. ממשלות במצב כזה נוטות להדפיס כסף ולשחוק את המטבע לאורך זמן.', 'Debt is larger than the whole economy. Governments in this position tend to print and debase the currency over time.']],
          sig: () => [0, 'זה נתון מבני לטווח ארוך, לא כלי תזמון. חוב גבוה ועולה הוא חלק מתזת ביטקוין כהגנה מפני שחיקת הדולר.', 'This is a structural long-term number, not a timing tool. High and rising debt is part of the bitcoin thesis as a hedge against dollar debasement.'],
          next: (rd) => ['היום ' + rd.v.toFixed(1) + '% מהתמ"ג. אין כאן נקודת טריגר לטווח קצר. המשמעות היא לטווח של שנים: כל עוד החוב עולה, הלחץ על הממשלה להדפיס כסף ולשחוק את הדולר גדל, וזה מחזק את תזת ביטקוין כמגן.',
              'Today ' + rd.v.toFixed(1) + '% of GDP. There is no short-term trigger here. The meaning is over years: while debt keeps rising, pressure to print money and debase the dollar grows, which strengthens the bitcoin-as-a-hedge thesis.'] },
        { id: 'mxumich', term: 'UMich Consumer Sentiment', rel: { a: 'U. Michigan', r: ['אמון הצרכנים', 'Consumer sentiment'], k: 'd', day: 28, note: ['ב-FRED הנתון מופיע באיחור של חודש; הקריאה המוקדמת יוצאת באמצע החודש באתר האוניברסיטה', 'FRED shows it a month late; the preliminary reading comes mid-month on the university site'] }, hot: (v, c3) => c3 >= 6, key: 'mx_umich', fred: 'UMCSENT', freq: 'm', t: ['אמון הצרכנים (אוניברסיטת מישיגן)', 'Consumer sentiment (University of Michigan)'], yt: ['ערך המדד', 'Index'], dp: 1, eps: 2, grp: 'growth',
          zones: [[60, 'r', 'פסימיות עמוקה', 'deep pessimism', 'הצרכנים פסימיים מאוד. מעניין: היסטורית שפלים כאלה הופיעו קרוב לתחתיות בשוק (2008, 2022).', 'Consumers are very pessimistic. Interestingly, lows like this appeared near market bottoms (2008, 2022).'],
            [75, 'o', 'חלש', 'weak', 'אמון נמוך מהרגיל.', 'Below-normal confidence.'],
            [90, 'y', 'בינוני', 'fair', 'אמון בינוני.', 'Middling confidence.'],
            [999, 'g', 'אופטימיות', 'optimism', 'צרכנים אופטימיים.', 'Optimistic consumers.']],
          sig: (v, c3) => (c3 >= 4 ? [1, 'האמון משתפר: הצרכנים צפויים להוציא יותר.', 'Confidence is improving: consumers likely to spend more.'] : c3 <= -6 ? [-1, 'האמון צונח מהר.', 'Confidence is falling fast.'] : v < 60 ? [0, 'פסימיות עמוקה. היסטורית זה מדד נגדי: שפלים קרובים לתחתיות.', 'Deep pessimism. Historically a contrarian sign: lows were near bottoms.'] : [0, 'בלי שינוי חד.', 'No sharp change.']),
          next: (rd) => ['היום ' + rd.v.toFixed(1) + ' (לפני 3 חודשים ' + rd.v3.toFixed(1) + '). אם המדד יפנה למעלה ויעלה 4 נקודות ויותר ב-3 חודשים = שיפור באמון: תומך; פנייה כזו מאזור מתחת ל-60 הופיעה היסטורית קרוב לתחתיות בשוק. אם ימשיך לצנוח 6 נקודות ויותר ב-3 חודשים = מכביד.',
              'Today ' + rd.v.toFixed(1) + ' (3 months ago ' + rd.v3.toFixed(1) + '). If it turns up 4 points or more in 3 months = improving confidence: supportive; such turns from below 60 historically came near market bottoms. If it keeps falling 6 points or more in 3 months = a headwind.'] },
        { id: 'mxhouse', term: 'Case-Shiller Home Price Index', rel: { a: 'S&P', r: ['Case-Shiller', 'Case-Shiller'], k: 'lt', lag: 2 }, key: 'mx_house', fred: 'CSUSHPINSA', freq: 'm', tr: 'yoy', t: ['מחירי הדיור (Case-Shiller, שנתי)', 'Home prices (Case-Shiller, YoY)'], yt: ['שינוי שנתי (%)', 'Year-over-year (%)'], u: '%', dp: 1, eps: 0.3, grp: 'house', zero: true,
          zones: [[0, 'r', 'ירידת מחירים', 'falling', 'מחירי הבתים יורדים: אנשים מרגישים עניים יותר (2007–2011).', 'Home prices are falling: households feel poorer (2007–2011).'],
            [3, 'y', 'מתון', 'mild', 'עלייה מתונה.', 'A mild rise.'],
            [8, 'g', 'עולה', 'rising', 'מחירים עולים יפה.', 'Prices are rising nicely.'],
            [99, 'o', 'חם', 'hot', 'שוק דיור לוהט (2021–2022).', 'A red-hot housing market (2021–2022).']],
          sig: (v, c3) => (v < 0 ? [-1, 'ירידת מחירי בתים פוגעת בעושר של משקי הבית.', 'Falling home prices hurt household wealth.'] : [0, 'שוק הדיור לא שולח איתות חד.', 'Housing sends no sharp signal.']),
          next: (rd) => ['היום ' + rd.v.toFixed(1) + '% בשנה. אם השינוי השנתי יירד מתחת ל-0 = מחירי הבתים יורדים ומשקי הבית מרגישים עניים יותר: מכביד. מעל 8% = שוק לוהט. בין 0 ל-8% = אין איתות חד.',
              'Today ' + rd.v.toFixed(1) + '% a year. If the yearly change drops below 0 = home prices are falling and households feel poorer: a headwind. Above 8% = a red-hot market. 0–8% = no sharp signal.'] },
        { id: 'mxhoust', term: 'Housing Starts', rel: { a: 'Census', r: ['התחלות בנייה', 'Housing starts'], k: 'd', day: 18 }, key: 'mx_houst', fred: 'HOUST', freq: 'm', t: ['התחלות בנייה', 'Housing starts'], yt: ['אלפי יחידות (קצב שנתי)', 'Thousands of units (annual rate)'], dp: 0, eps: 30, grp: 'house',
          fmt: (v) => Math.round(v).toLocaleString('en-US') + (I.lang === 'he' ? ' אלף' : 'K'), fmtCh: (x) => (x >= 0 ? '+' : '') + Math.round(x),
          zones: [[1000, 'r', 'נמוך', 'low', 'בנייה מעטה: סימן של האטה (התחלות בנייה מקדימות את הכלכלה).', 'Little building: a slowdown sign (starts lead the economy).'],
            [1300, 'y', 'בינוני', 'medium', 'קצב בנייה בינוני.', 'A medium pace.'],
            [1e9, 'g', 'גבוה', 'high', 'בנייה ערה.', 'Busy construction.']],
          sig: (v, c3, c12) => (c12 / (v - c12) < -0.12 ? [-1, 'התחלות הבנייה ירדו ביותר מ-12% בשנה: אינדיקטור מקדים שמצביע על האטה.', 'Starts fell more than 12% in a year: a leading indicator pointing to a slowdown.'] : c12 / (v - c12) > 0.08 ? [1, 'הבנייה מתרחבת.', 'Construction is expanding.'] : [0, 'יציב.', 'Steady.']),
          next: (rd) => { const lim = Math.round(rd.v12 * 0.88); return ['היום ' + Math.round(rd.v).toLocaleString('en-US') + ' אלף (לפני שנה ' + Math.round(rd.v12).toLocaleString('en-US') + '). אם יירד מתחת ל-' + lim.toLocaleString('en-US') + ' אלף (ירידה של 12% בשנה) = אינדיקטור מקדים להאטה: מכביד. מתחת למיליון = רמה נמוכה. עלייה של 8% ויותר בשנה = הבנייה מתרחבת: תומך.',
              'Today ' + Math.round(rd.v).toLocaleString('en-US') + 'K (a year ago ' + Math.round(rd.v12).toLocaleString('en-US') + 'K). If it drops below ' + lim.toLocaleString('en-US') + 'K (a 12% yearly fall) = a leading slowdown sign: a headwind. Below 1 million = low. A rise of 8% or more a year = expanding construction: supportive.']; } },
        { id: 'mxcredit', term: 'Consumer Credit (G.19)', rel: { a: 'Fed', r: ['אשראי צרכני (G.19)', 'Consumer credit (G.19)'], k: 'd', day: 7, lag: 2 }, key: 'mx_credit', fred: 'TOTALSL', freq: 'm', tr: 'yoy', t: ['אשראי צרכני (שנתי)', 'Consumer credit (YoY)'], yt: ['שינוי שנתי (%)', 'Year-over-year (%)'], u: '%', dp: 1, eps: 0.3, grp: 'house', zero: true,
          zones: [[0, 'r', 'מתכווץ', 'shrinking', 'הלוואות הצרכנים מצטמקות: צריכה נחלשת.', 'Consumer borrowing is shrinking: spending is weakening.'],
            [4, 'y', 'איטי', 'slow', 'האשראי גדל לאט.', 'Credit is growing slowly.'],
            [8, 'g', 'בריא', 'healthy', 'צמיחת אשראי בריאה.', 'Healthy credit growth.'],
            [99, 'o', 'מהיר', 'fast', 'אשראי מתרחב מהר: צריכה חזקה, אבל גם מינוף.', 'Credit is expanding fast: strong spending, but also leverage.']],
          sig: (v) => (v < 0 ? [-1, 'אשראי מתכווץ.', 'Credit is contracting.'] : v >= 3 && v <= 8 ? [1, 'צריכה ממומנת באשראי ממשיכה.', 'Credit-financed spending continues.'] : [0, 'קצב חלש או חם מדי.', 'Weak or overheated pace.']),
          next: (rd) => ['היום ' + rd.v.toFixed(1) + '% בשנה. אם יירד מתחת ל-0 = הצטמקות אשראי, הצריכה נחלשת: מכביד. בין 3% ל-8% = בריא: תומך. מעל 8% = מינוף מהיר, צריכה חזקה אבל מסוכנת.',
              'Today ' + rd.v.toFixed(1) + '% a year. If it drops below 0 = credit is shrinking, spending weakens: a headwind. 3–8% = healthy: supportive. Above 8% = fast leverage, strong but risky spending.'] }];
      window.__MX = MX; window.__mxRead = mRead;
      MX.forEach((c) => {
        add('macro', c.id, null);
        const s = L.find((x) => x.id === c.id); if (!s) return;
        const fig = figure(mChart(c));
        s.build = (box) => {
          if (state.thumbMode) return fig(box);
          const top = el('div', 'rk-wrap'), plot = el('div', 'ef-plot');
          const rd = mRead(c);
          top.innerHTML = rd ? mBox(rd) : '<div class="rk-now"><p class="muted">' + (H() ? 'הנתונים עוד לא נשאבו (העדכון הבא יביא אותם).' : 'Data not pulled yet (the next update will bring it).') + '</p></div>';
          box.append(top, plot);
          return fig(plot);
        };
        delete s.html;
      });
      // the macro board: every indicator in one table + an overall reading
      const GRP = { jobs: ['שוק העבודה', 'Jobs'], infl: ['אינפלציה', 'Inflation'], rates: ['ריבית ועקום', 'Rates & curve'], liq: ['נזילות ואשראי', 'Liquidity & credit'], growth: ['צמיחה ואמון', 'Growth & confidence'], house: ['דיור וצרכנות', 'Housing & consumer'] };
      // the score as it was N days ago (each indicator cut at that date and judged with the same rules) — for the trend in the explanation
      const sigAt = (c, T) => { const s0 = mSeries(c); if (!s0 || !s0.x.length) return null; let k = -1; for (let i = 0; i < s0.x.length && s0.x[i] <= T; i++) k = i; if (k < 0) return null;
        const sc0 = { x: s0.x.slice(0, k + 1), y: s0.y.slice(0, k + 1) }, tm = sc0.x[k], v = sc0.y[k], v3 = valAt(sc0, tm - 91 * DAY), v12 = valAt(sc0, tm - 365 * DAY);
        const avg3 = c.avg3 ? sc0.y.slice(-3).reduce((x, y) => x + y, 0) / Math.min(3, sc0.y.length) : v; try { return c.sig(v, v - v3, v - v12, sc0, avg3)[0]; } catch (_) { return null; } };
      window.__macroScoreAt = (days) => { const T = Date.now() / 1000 - days * DAY; let up = 0, dn = 0; const sg = {}; MX.forEach((c, i) => { const g = sigAt(c, T); sg[i] = g; if (g > 0) up++; else if (g < 0) dn++; }); return { score: up - dn, up, dn, sg }; };
      window.__macroScore = () => { const rs = MX.map(mRead).filter(Boolean); if (!rs.length) return null; const up = rs.filter((r) => r.sig > 0).length, dn = rs.filter((r) => r.sig < 0).length; return { rs, up, dn, n: rs.length, score: up - dn }; };
      add('macro', 'macroboard', null);
      {
        const s = L.find((x) => x.id === 'macroboard');
        if (s) {
          delete s.html;
          s.build = (box) => {
            const sc = window.__macroScore(), he = H();
            if (!sc) { box.innerHTML = '<p class="muted" style="padding:20px">' + (he ? 'הנתונים עוד לא נשאבו.' : 'Data not pulled yet.') + '</p>'; return { html: true }; }
            if (state.thumbMode) { box.innerHTML = '<div class="rk-mini">' + sc.rs.slice(0, 12).map((r) => '<span style="background:' + SIG[r.sig][2] + '">' + SIG[r.sig][3] + ' ' + rkE(r.c.t[he ? 0 : 1].split(' (')[0]) + '</span>').join('') + '</div>'; return { html: true }; }
            const tot = sc.score >= 3 ? ['רוח גבית', 'tailwind', '#16a34a', 'רוב האינדיקטורים תומכים: כסף זמין, אינפלציה מתונה, בלי סימני מיתון חזקים. סביבה כזו היסטורית תמכה בעליות של ביטקוין.', 'Most indicators are supportive: money is available, inflation is moderate, no strong recession signs. Settings like this historically supported bitcoin rallies.']
              : sc.score <= -3 ? ['רוח נגדית', 'headwind', '#dc2626', 'רוב האינדיקטורים מכבידים: סימני האטה או מיתון, אשראי מתהדק או אינפלציה גבוהה. בסביבה כזו נכסי סיכון נלחצו היסטורית, גם כשהמודלים של ביטקוין זולים.', 'Most indicators weigh down: slowdown or recession signs, tightening credit or high inflation. In such settings risk assets were pressured historically, even when bitcoin models looked cheap.']
                : ['מעורב', 'mixed', '#ca8a04', 'התמונה מעורבת: חלק מהאינדיקטורים תומכים וחלק מכבידים. במצב כזה המחזור הפנימי של ביטקוין (מודל הסיכון, האלווינג) חשוב יותר מהמאקרו.', 'A mixed picture: some indicators help and some hurt. In such times bitcoin\'s own cycle (risk model, halving) matters more than macro.'];
            const list = (sg) => sc.rs.filter((r) => r.sig === sg).map((r) => r.c.t[he ? 0 : 1]).join(he ? '; ' : '; ') || '—';
            let html = '<div class="rk-now" dir="' + (he ? 'rtl' : 'ltr') + '"><div class="rk-v" style="border-color:' + tot[2] + '"><b style="color:' + tot[2] + '">' + (sc.score > 0 ? '+' : '') + sc.score + '</b><span>' + tot[he ? 0 : 1] + '</span></div><div class="rk-t"><h4>' + (he ? 'לוח המאקרו · מה זה אומר עכשיו' : 'Macro board · what it says now') + '</h4>' +
              '<p>' + (he ? 'מתוך ' + sc.n + ' אינדיקטורים: ' + sc.up + ' תומכים, ' + sc.dn + ' מכבידים, ' + (sc.n - sc.up - sc.dn) + ' ניטרליים. ' : 'Of ' + sc.n + ' indicators: ' + sc.up + ' supportive, ' + sc.dn + ' weighing, ' + (sc.n - sc.up - sc.dn) + ' neutral. ') + tot[he ? 3 : 4] + '</p>' +
              // what the big number means (Moshe 2026-12-08): what it is, its range, the good direction and the zones
              '<p class="mx-score"><b>' + (he ? 'מה המספר ' : 'What the number ') + '<bdi dir="ltr">' + (sc.score > 0 ? '+' : '') + sc.score + '</bdi>' + (he ? ' אומר: ' : ' means: ') + '</b>' + (he
                ? 'מספר האינדיקטורים התומכים בביטקוין פחות מספר המכבידים (' + sc.up + ' − ' + sc.dn + '). הוא נע בין ‎−' + sc.n + ' (כולם מכבידים) ל-‎+' + sc.n + ' (כולם תומכים). <b>ככל שהוא גבוה יותר, טוב יותר לביטקוין.</b> ‎+3 ומעלה = רוח גבית (ירוק); בין ‎−2 ל-‎+2 = מעורב (צהוב); ‎−3 ומטה = רוח נגדית (אדום). המצב האופטימלי: ‎+6 ומעלה, כשרוב גדול של המאקרו תומך. סימן לשיפור: עלייה של המספר לאורך כמה שבועות.'
                : 'The number of indicators supporting bitcoin minus those weighing on it (' + sc.up + ' − ' + sc.dn + '). It ranges from −' + sc.n + ' (all weighing) to +' + sc.n + ' (all supportive). <b>Higher is better for bitcoin.</b> +3 or more = tailwind (green); −2 to +2 = mixed (yellow); −3 or less = headwind (red). The ideal: +6 or more, when a large majority of macro supports. A sign of improvement: the number rising over several weeks.') + '</p>' +
              (() => { // now / trend / what changed / what to expect (Moshe 2026-12-08: detailed, natural Hebrew, not translated English)
                let P; try { P = [30, 91, 182, 365].map((d) => window.__macroScoreAt(d)); } catch (_) { P = null; } if (!P) return '';
                const f = (v) => '<bdi dir="ltr">' + (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '</bdi>', d3 = sc.score - P[1].score;
                const bpts = (n) => n === 1 ? 'בנקודה אחת' : 'ב-' + n + ' נקודות';
                const pts = (n) => he ? (n === 1 ? 'נקודה אחת' : n + ' נקודות') : (n === 1 ? '1 point' : n + ' points');
                const andJoin = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + (he ? ' ו' : ' and ') + a[a.length - 1];
                const nowSig = {}; sc.rs.forEach((r) => { nowSig[MX.indexOf(r.c)] = r.sig; });
                const nm = (i) => MX[i].t[he ? 0 : 1].split(' (')[0];
                const K = Object.keys(nowSig);
                const toUp = K.filter((i) => nowSig[i] > 0 && !(P[1].sg[i] > 0)).map(nm), toDn = K.filter((i) => nowSig[i] < 0 && !(P[1].sg[i] < 0)).map(nm);
                const leftUp = K.filter((i) => nowSig[i] === 0 && P[1].sg[i] > 0).map(nm), leftDn = K.filter((i) => nowSig[i] === 0 && P[1].sg[i] < 0).map(nm);
                const need = 3 - sc.score, needDn = sc.score + 3, tr = d3 >= 2 ? 1 : d3 <= -2 ? -1 : 0;
                const zone = sc.score >= 3 ? (he ? 'רוח גבית' : 'tailwind') : sc.score <= -3 ? (he ? 'רוח נגדית' : 'headwind') : (he ? 'מעורב' : 'mixed');
                let nowL, trendL, chL, outL;
                if (he) {
                  nowL = 'הציון היום ' + f(sc.score) + ', כלומר ' + zone + ': ' + sc.up + ' מדדים תומכים בביטקוין, ' + sc.dn + ' מכבידים עליו ו-' + (sc.n - sc.up - sc.dn) + ' ניטרליים.';
                  trendL = 'לפני שנה הציון עמד על ' + f(P[3].score) + ', לפני חצי שנה על ' + f(P[2].score) + ', לפני שלושה חודשים על ' + f(P[1].score) + ', לפני חודש על ' + f(P[0].score) + ', והיום הוא ' + f(sc.score) + '. ' +
                    (d3 < 0 ? 'בשלושת החודשים האחרונים הציון ירד ' + bpts(-d3) : d3 > 0 ? 'בשלושת החודשים האחרונים הציון עלה ' + bpts(d3) : 'בשלושת החודשים האחרונים הציון לא השתנה') +
                    (tr < 0 ? ', כלומר <b>המצב מחמיר</b>.' : tr > 0 ? ', כלומר <b>המצב משתפר</b>.' : ', כלומר <b>המצב יציב</b>.');
                  const parts = [];
                  if (toDn.length) parts.push(andJoin(toDn) + (toDn.length > 1 ? ' עברו לצד המכביד' : ' עבר לצד המכביד'));
                  if (toUp.length) parts.push(andJoin(toUp) + (toUp.length > 1 ? ' עברו לצד התומך' : ' עבר לצד התומך'));
                  if (leftUp.length) parts.push(andJoin(leftUp) + (leftUp.length > 1 ? ' הפסיקו לתמוך ועברו לניטרלי' : ' הפסיק לתמוך ועבר לניטרלי'));
                  if (leftDn.length) parts.push(andJoin(leftDn) + (leftDn.length > 1 ? ' הפסיקו להכביד ועברו לניטרלי' : ' הפסיק להכביד ועבר לניטרלי'));
                  chL = parts.length ? parts.join('; ') + '.' : 'אף מדד לא החליף צד.';
                  outL = (sc.score >= 3 ? 'המאקרו תומך בביטקוין. כל עוד הציון נשאר ' + f(3) + ' ומעלה, זו רוח גבית. ירידה מתחת ל-' + f(3) + ' תהיה סימן ראשון להיחלשות.'
                    : sc.score <= -3 ? 'המאקרו מכביד על ביטקוין. כדי לצאת מהרוח הנגדית הציון צריך לעלות ' + bpts(needDn) + '. עד שזה יקרה, היסטורית נכסי סיכון כמו ביטקוין נלחצו.'
                    : 'כדי שהמאקרו יהפוך לרוח גבית (' + f(3) + ' ומעלה), הציון צריך לעלות בעוד ' + pts(need) + '. כל מדד מכביד שהופך לניטרלי, או ניטרלי שהופך לתומך, מוסיף נקודה אחת. מנגד, אם הציון ירד ' + bpts(needDn) + ', נגיע לרוח נגדית (' + f(-3) + ' ומטה). ' +
                      (tr < 0 ? 'מאחר שהמצב מחמיר בחודשים האחרונים, כדאי להיזהר: כרגע הכיוון הוא לרוח נגדית.' : tr > 0 ? 'מאחר שהמצב משתפר בחודשים האחרונים, סביר יותר להגיע לרוח גבית מאשר לרוח נגדית.' : 'מאחר שהמצב יציב, המאקרו כרגע לא מכריע, והמחזור של ביטקוין עצמו (מודל הסיכון, תנאי התחתית של כהן) חשוב יותר.')) +
                    ' האירועים הקרובים שעשויים להזיז את הציון מופיעים בטבלה למטה: החלטת הריבית משפיעה על מדדי הריבית והנזילות, ומדד המחירים לצרכן (CPI) משפיע על מדדי האינפלציה.';
                } else {
                  nowL = 'Today the score is ' + f(sc.score) + ' (' + zone + '): ' + sc.up + ' indicators support bitcoin, ' + sc.dn + ' weigh on it and ' + (sc.n - sc.up - sc.dn) + ' are neutral.';
                  trendL = 'A year ago the score was ' + f(P[3].score) + ', six months ago ' + f(P[2].score) + ', three months ago ' + f(P[1].score) + ', a month ago ' + f(P[0].score) + ', and today ' + f(sc.score) + '. ' +
                    (d3 < 0 ? 'Over the last three months it fell ' + pts(-d3) : d3 > 0 ? 'Over the last three months it rose ' + pts(d3) : 'Over the last three months it did not change') + (tr < 0 ? ': <b>worsening</b>.' : tr > 0 ? ': <b>improving</b>.' : ': <b>stable</b>.');
                  const parts = [];
                  if (toDn.length) parts.push(andJoin(toDn) + ' turned to weighing'); if (toUp.length) parts.push(andJoin(toUp) + ' turned supportive');
                  if (leftUp.length) parts.push(andJoin(leftUp) + ' stopped supporting (now neutral)'); if (leftDn.length) parts.push(andJoin(leftDn) + ' stopped weighing (now neutral)');
                  chL = parts.length ? parts.join('; ') + '.' : 'No indicator changed sides.';
                  outL = (sc.score >= 3 ? 'Macro supports bitcoin. While the score stays at ' + f(3) + ' or more it is a tailwind; a drop below ' + f(3) + ' is the first sign of weakening.'
                    : sc.score <= -3 ? 'Macro weighs on bitcoin. Leaving the headwind takes a rise of ' + pts(needDn) + '; until then risk assets were historically pressured.'
                    : 'Reaching a tailwind (' + f(3) + ' or more) takes ' + pts(need) + ' more. Each weighing indicator turning neutral, or neutral turning supportive, adds one point. A drop of ' + pts(needDn) + ' means a headwind (' + f(-3) + ' or less). ' +
                      (tr < 0 ? 'Since it has been worsening, be careful: the direction is toward a headwind.' : tr > 0 ? 'Since it has been improving, a tailwind is likelier than a headwind.' : 'Since it is stable, macro is not decisive now; bitcoin\'s own cycle matters more.')) +
                    ' Upcoming events that can move the score are in the table below: the rate decision moves the rates and liquidity rows, CPI the inflation rows.';
                }
                return '<div class="mx-score mx-detail"><b>' + (he ? '📍 עכשיו: ' : '📍 Now: ') + '</b>' + nowL + '<br><b>' + (he ? '📈 המגמה: ' : '📈 Trend: ') + '</b>' + trendL + '<br><b>' +
                  (he ? '🔄 מה השתנה בשלושת החודשים האחרונים: ' : '🔄 What changed in the last three months: ') + '</b>' + chL + '<br><b>' + (he ? '🔮 מה צפוי בהמשך: ' : '🔮 What to expect: ') + '</b>' + outL + '</div>'; })() +
'<div class="mx-cal-slot"></div>' +
              '<p><b style="color:#16a34a">▲ ' + (he ? 'תומכים: ' : 'Supportive: ') + '</b>' + list(1) + '</p><p><b style="color:#dc2626">▼ ' + (he ? 'מכבידים: ' : 'Weighing: ') + '</b>' + list(-1) + '</p>' +
              (() => { const W = sc.rs.filter((r) => r.notable).sort((a, b) => a.sig - b.sig); if (!W.length) return '';
                return '<div class="mx-watch"><b>' + (he ? '👁 מה לעקוב אחריו (חריגים):' : '👁 What to track (stand-outs):') + '</b><ul>' + W.map((r) => '<li><b style="color:' + (r.sig < 0 ? '#dc2626' : '#16a34a') + '">' + (r.sig < 0 ? '▼ ' : '★ ') + rkE(r.c.t[he ? 0 : 1]) + (he && r.c.term ? ' (<span dir="ltr">' + rkE(r.c.term) + '</span>)' : '') + ' ' + fmtV(r.c, r.v) + '</b> ' +
                  (r.sig < 0 ? (he ? '(מכביד): ' : '(weighing): ') : (he ? '(טוב במיוחד): ' : '(especially good): ')) + (he ? r.why : r.whyEn) + ' <b>' + (he ? 'מה לחפש: ' : 'Watch: ') + '</b>' + nxT(r.c, r)[he ? 0 : 1] + ' <span class="mx-rel">🗓 ' + relTxt(r.c, r.tm) + '</span></li>').join('') + '</ul></div>'; })() +
              '<p class="rk-dis">' + (he ? 'הציון = מספר התומכים פחות המכבידים. כל שורה מבוססת על כללים פשוטים ושקופים (רשומים בגרף של כל אינדיקטור). נתוני FRED, נשאבים כל שעתיים. לא ייעוץ השקעות.' : 'Score = supportive minus weighing. Every row uses simple, transparent rules (shown on each indicator\'s chart). FRED data, pulled every 2 hours. Not investment advice.') + '</p></div></div>';
            setTimeout(() => { const slot = box.querySelector('.mx-cal-slot'); if (slot) macroCalFill(slot, he); }, 0);
            html += '<div class="rk-table" dir="' + (he ? 'rtl' : 'ltr') + '"><table><thead><tr><th>' + (he ? 'אינדיקטור' : 'Indicator') + '</th><th>' + (he ? 'עכשיו' : 'Now') + '</th><th>' + (he ? 'לפני 3 חודשים' : '3M ago') + '</th><th>' + (he ? 'לפני שנה' : '1Y ago') + '</th><th>' + (he ? 'מצב' : 'State') + '</th><th>' + (he ? 'לביטקוין' : 'For bitcoin') + '</th><th>' + (he ? 'תאריך הנתון' : 'As of') + '</th><th>' + (he ? 'עדכון הבא' : 'Next update') + '</th></tr></thead><tbody>';
            Object.keys(GRP).forEach((g) => {
              const rows = sc.rs.filter((r) => r.c.grp === g); if (!rows.length) return;
              html += '<tr class="rk-g"><td colspan="8">' + GRP[g][he ? 0 : 1] + '</td></tr>';
              rows.forEach((r) => {
                const sgT = SIG[r.sig], tp = '<h5>' + rkE(r.c.t[he ? 0 : 1]) + (he && r.c.term ? ' · <span dir="ltr">' + rkE(r.c.term) + '</span>' : '') + '</h5><p><b>' + fmtV(r.c, r.v) + '</b> (' + dateTxt(r.tm, r.c.freq) + ') · <b style="color:' + MC[r.z[1]] + '">' + r.z[he ? 2 : 3] + '</b></p><p>' + r.z[he ? 4 : 5] + '</p>' +
                  '<p><b style="color:' + sgT[2] + '">' + sgT[3] + ' ' + sgT[he ? 0 : 1] + ':</b> ' + (he ? r.why : r.whyEn) + '</p><p class="muted"><b>' + (he ? 'מה לחפש: ' : 'Watch: ') + '</b>' + nxT(r.c, r)[he ? 0 : 1] + '</p>' + (r.c.rel ? '<p class="muted">🗓 ' + relTxt(r.c, r.tm) + '</p>' : '');
                html += '<tr class="mx-row" data-go="' + r.c.id + '"' + window.__tipAttr(tp) + '><td><b>' + rkE(r.c.t[he ? 0 : 1]) + '</b>' + (he && r.c.term ? '<small class="mx-en" dir="ltr">' + rkE(r.c.term) + '</small>' : '') + '</td><td><b><bdi dir="ltr">' + fmtV(r.c, r.v) + '</bdi></b></td><td><bdi dir="ltr">' + fmtV(r.c, r.v3) + '</bdi></td><td><bdi dir="ltr">' + fmtV(r.c, r.v12) + '</bdi></td><td><span class="rk-pill" style="background:' + MC[r.z[1]] + '">' + r.z[he ? 2 : 3] + '</span></td><td style="color:' + SIG[r.sig][2] + '">' + SIG[r.sig][3] + ' ' + (he ? (r.sig > 0 ? 'תומך' : r.sig < 0 ? 'מכביד' : 'ניטרלי') : (r.sig > 0 ? 'supportive' : r.sig < 0 ? 'weighing' : 'neutral')) + '</td><td class="muted">' + dateTxt(r.tm, r.c.freq) + '</td><td class="muted">' + relTxt(r.c, r.tm, true) + '</td></tr>';
              });
            });
            html += '</tbody></table></div>';
            html += '<div class="rk-legend" dir="' + (he ? 'rtl' : 'ltr') + '"><b>' + (he ? 'מקרא: ' : 'Legend: ') + '</b>' +
              (he ? '<span>"עכשיו / לפני 3 חודשים / לפני שנה" = ערך האינדיקטור באותו זמן</span><span>מצב: <i style="background:#16a34a"></i>בריא <i style="background:#ca8a04"></i>גבולי <i style="background:#ea580c"></i>מתוח <i style="background:#dc2626"></i>מסוכן <i style="background:#2563eb"></i>גבוה</span><span>לביטקוין: <b style="color:#16a34a">▲</b> תומך (רוח גבית) · <b style="color:#64748b">●</b> ניטרלי · <b style="color:#dc2626">▼</b> מכביד (רוח נגדית)</span><span>"תאריך הנתון" = התקופה של הנתון האחרון שפורסם · "עדכון הבא" = מתי צפוי הדוח הבא (~ = הערכה לפי הלוח הרגיל)</span><span>★ = טוב במיוחד, ▼ = מכביד; שניהם מופיעים ברשימת המעקב למעלה</span><span class="muted">העבירו את העכבר על שורה להסבר; לחיצה פותחת את הגרף (בטלפון: הקשה להסבר, הקשה נוספת לגרף).</span>'
                : '<span>"Now / 3M ago / 1Y ago" = the indicator\'s value at that time</span><span>State: <i style="background:#16a34a"></i>healthy <i style="background:#ca8a04"></i>borderline <i style="background:#ea580c"></i>stretched <i style="background:#dc2626"></i>danger <i style="background:#2563eb"></i>high</span><span>For bitcoin: <b style="color:#16a34a">▲</b> supportive (tailwind) · <b style="color:#64748b">●</b> neutral · <b style="color:#dc2626">▼</b> weighing (headwind)</span><span>"As of" = the period of the latest published value · "Next update" = when the next report is due (~ = estimate from the usual schedule)</span><span>★ = especially good, ▼ = weighing; both appear in the watch list above</span><span class="muted">Hover a row for an explanation; click opens the chart (phones: tap for the explanation, tap again for the chart).</span>') + '</div>';
            box.innerHTML = html;
            window.__rowTips(box);
            box.querySelectorAll('.mx-row').forEach((tr) => tr.addEventListener('click', () => { location.hash = '#c-' + tr.dataset.go; }));
            return { html: true };
          };
        }
      }
      // the board opens the macro category, then the 18 indicators
      { const i0 = L.findIndex((x) => x.cat === 'macro'), ib = L.findIndex((x) => x.id === 'macroboard');
        if (i0 >= 0 && ib > i0) { const mv = L.splice(ib - MX.length, MX.length + 1); L.splice(i0, 0, mv.pop(), ...mv); } }
    }

    // ----- cycles (2026-12-02, ITC-inspired item 4): ROI from cycle bottoms, 4-year cycle years, days since a 30% fall /
    // 25% rise, total crypto market cap vs its log trend, return-correlation table. Every chart has a live box above it.
    {
      const he = () => I.lang === 'he';
      // ---- asset switch (BTC / ETH / SOL), shared by every Cycles chart except the total market cap ----
      const BTCP = P;
      const mkC = (raw) => { if (!raw || raw.length < 400) return null; const t0 = Math.floor(raw[0][0] / DAY) * DAY, v = []; raw.forEach(([tm, x]) => { const i = Math.round((Math.floor(tm / DAY) * DAY - t0) / DAY); while (v.length < i) v.push(v.length ? v[v.length - 1] : x); v[i] = x; }); return { t0, v }; };
      const ASSETS = { BTC: { he: 'ביטקוין', en: 'Bitcoin', heL: 'לביטקוין', key: null }, ETH: { he: 'את\'ריום', en: 'Ethereum', heL: 'לאת\'ריום', key: 'px_eth' }, SOL: { he: 'סולנה', en: 'Solana', heL: 'לסולנה', key: 'px_sol' }, BNB: { he: 'BNB', en: 'BNB', heL: 'ל-BNB', key: 'px_bnb' } };
      const A = () => { let a = state.cyAsset; if (!a) { try { a = localStorage.getItem('btc-charts-cy-asset'); } catch (_) { /* ignore */ } } return ASSETS[a] && (a === 'BTC' || mkC(state.raw && state.raw[ASSETS[a].key])) ? a : 'BTC'; };
      let PA = P;
      window.__cyA = A;
      window.__cyPx = (a) => (a === 'BTC' ? BTCP : (state.__cyC && state.__cyC[a]) || (state.__cyC = Object.assign(state.__cyC || {}, { [a]: mkC(state.raw[ASSETS[a].key]) }))[a]);
      const useA = () => { const a = A(); PA = a === 'BTC' ? BTCP : (state.__cyC && state.__cyC[a]) || (state.__cyC = Object.assign(state.__cyC || {}, { [a]: mkC(state.raw[ASSETS[a].key]) }))[a]; return a; };
      const swapN = (h) => { const a = A(); if (a === 'BTC' || !h) return h; const X = ASSETS[a];
        return String(h).replace(/לביטקוין/g, X.heL).replace(/ביטקוין/g, X.he).replace(/\bbitcoin\b/g, X.en.toLowerCase()).replace(/\bBitcoin\b/g, X.en).replace(/\(BTC\)/g, '(' + a + ')'); };
      const chips = (id) => '<div class="cy-assets" data-cy="' + id + '">' + Object.keys(ASSETS).map((k) => '<button type="button" class="cy-chip' + (A() === k ? ' on' : '') + '" data-a="' + k + '">' + k + '</button>').join('') + '<span class="muted">' + (he() ? (A() === 'BTC' ? 'מתעדכן עם המחיר החי' : 'נתונים יומיים, מתעדכנים כל 15 דקות') : (A() === 'BTC' ? 'follows the live price' : 'daily data, refreshed every 15 minutes')) + '</span></div>';
      window.__cyChips = chips; window.__swapN = swapN;
      if (!window.__cyChipsBound) { window.__cyChipsBound = true;
        document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.cy-chip'); if (!b) return; e.preventDefault(); state.cyAsset = b.dataset.a; try { localStorage.setItem('btc-charts-cy-asset', b.dataset.a); } catch (_) { /* ignore */ } route(); }); }
      const cE = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
      const fx = (v, n = 1) => (fin(v) ? v.toFixed(n) : '—');
      const pcS = (v, n = 0) => (fin(v) ? (v >= 0 ? '+' : '') + (v * 100).toFixed(n) + '%' : '—');
      const usdS = (v) => (fin(v) ? '$' + Math.round(v).toLocaleString('en-US') : '—');
      const bigS = (v) => (!fin(v) ? '—' : v >= 1e12 ? '$' + (v / 1e12).toFixed(2) + 'T' : '$' + (v / 1e9).toFixed(0) + 'B');
      const cyBox = (col, val, label, title, parts) => '<div class="rk-now" dir="' + (he() ? 'rtl' : 'ltr') + '"><div class="rk-v" style="border-color:' + col + '"><b style="color:' + col + '">' + val + '</b><span>' + label + '</span></div><div class="rk-t"><h4>' + title + (he() ? ' · מה זה אומר עכשיו' : ' · what it says now') + '</h4>' + parts.filter(Boolean).map((p) => (p.startsWith('<div') ? p : '<p' + (p.startsWith('~') ? ' class="muted"' : '') + '>' + p.replace(/^~/, '') + '</p>')).join('') +
        '<p class="rk-dis">' + (he() ? 'בהשראת Into The Cryptoverse. מחושב מהמחיר היומי (היום מתעדכן מהמחיר החי). תיאור של העבר, לא תחזית ולא ייעוץ השקעות.' : 'Inspired by Into The Cryptoverse. Computed from daily prices (today follows the live price). A description of the past, not a forecast or investment advice.') + '</p></div></div>';
      const withBox = (id, build, boxFn, o = {}) => {
        const s = L.find((x) => x.id === id); if (!s) return;
        const fig = build ? figure(() => { if (!o.noAsset) useA(); const f = build(); if (f && f.traces && !o.noAsset) f.traces.forEach((tr) => { tr.name = swapN(tr.name); }); return f; }) : null;
        const boxH = () => { if (!o.noAsset) useA(); let h = ''; try { h = boxFn(); } catch (e) { h = ''; } return (o.noAsset ? '' : chips(id)) + (o.noAsset ? h : swapN(h)); };
        s.build = (box) => {
          if (state.thumbMode && fig) return fig(box);
          const top = el('div', 'rk-wrap');
          top.innerHTML = boxH() || '<div class="rk-now"><p class="muted">' + (he() ? 'אין מספיק נתונים.' : 'Not enough data.') + '</p></div>';
          top.__rk = () => { try { if (A() === 'BTC' || o.noAsset) keepOpenHTML(top, boxH()); } catch (_) { /* ignore */ } };
          box.append(top);
          if (!fig) return { html: true };
          const plot = el('div', 'ef-plot'); box.append(plot); const r = fig(plot);
          if (o.after) { const af = el('div', 'cy-after'); try { if (!o.noAsset) useA(); af.innerHTML = o.noAsset ? o.after() : swapN(o.after()); } catch (_) { /* ignore */ } box.append(af); if (window.__rowTips) window.__rowTips(af); }
          return r;
        };
        delete s.html;
      };
      const lastI = () => { let i = PA.v.length - 1; while (i > 0 && !fin(PA.v[i])) i--; return i; };

      // 1) ROI from cycle bottoms (the lowest close within ±60 days of each known bear-market low)
      const BOT_D = { BTC: ['2011-11-18', '2015-01-14', '2018-12-15', '2022-11-21'], ETH: ['2015-10-21', '2018-12-15', '2022-06-18'], SOL: ['2022-12-29'], BNB: ['2018-12-15', '2022-06-18'] };
      const bottoms = () => BOT_D[A()].filter((s0) => toT(s0) - 60 * DAY >= PA.t0 || A() === 'BTC').map((s0) => {
        const t0 = toT(s0); let bt = t0, bv = at(PA, t0);
        for (let k = -60; k <= 60; k++) { const v = at(PA, t0 + k * DAY); if (fin(v) && v < bv) { bv = v; bt = t0 + k * DAY; } }
        return { t: bt, p: bv };
      });
      const cycRuns = () => { const BOTTOMS = bottoms(); return BOTTOMS.map((b, j) => {
        const stop = j + 1 < BOTTOMS.length ? BOTTOMS[j + 1].t : tAt(PA, lastI());
        const x = [], y = []; let pk = 0, pkD = 0;
        for (let tm = b.t, k = 0; tm <= stop; tm += DAY, k++) { const v = at(PA, tm); if (!fin(v)) continue; const m = v / b.p; x.push(k); y.push(m); if (m > pk) { pk = m; pkD = k; } }
        return { b, x, y, pk, pkD, yr: new Date(b.t * 1000).getUTCFullYear(), cur: j === BOTTOMS.length - 1 };
      }); };
      // ETH / SOL: no halving of their own, so the box describes the cycle and points to bitcoin's timeline
      const altRoiBox = (R, c, N, m, past) => {
        const H = he(), dS = (tm) => { const q = new Date(tm * 1000); return q.getUTCDate() + '.' + (q.getUTCMonth() + 1) + '.' + q.getUTCFullYear(); };
        const pkP = c.b.p * c.pk, pkT = c.b.t + c.pkD * DAY, ddNow = m / c.pk - 1;
        let lowI = c.pkD; for (let k = c.pkD; k < c.y.length; k++) if (c.y[k] < c.y[lowI]) lowI = k;
        const lowP = c.b.p * c.y[lowI], lowT = c.b.t + c.x[lowI] * DAY;
        const P0 = past.map((r, j) => ({ yr: r.yr, pk: r.pk, pkD: r.pkD, len: r.x[r.x.length - 1], dd: R[j + 1].b.p / (r.b.p * r.pk) - 1 }));
        const col = ddNow < -0.5 ? '#2563eb' : ddNow < -0.25 ? '#ca8a04' : '#16a34a';
        return cyBox(col, 'x' + fx(m, 2), H ? 'יום ' + N : 'day ' + N, nm('תשואה מתחתית המחזור', 'ROI from the cycle low'), [
          H ? 'היום יום ' + N.toLocaleString('en-US') + ' מאז תחתית ' + c.yr + ' (' + usdS(c.b.p) + ', ' + dS(c.b.t) + '). המחיר פי ' + fx(m, 2) + ' מהתחתית. שיא המחזור: ' + usdS(pkP) + ' (פי ' + fx(c.pk, 1) + ') ב-' + dS(pkT) + ', יום ' + c.pkD + '. היום ' + pcS(ddNow) + ' מהשיא; השפל מאז השיא: ' + usdS(lowP) + ' ב-' + dS(lowT) + '.'
            : 'Today is day ' + N.toLocaleString('en-US') + ' since the ' + c.yr + ' low (' + usdS(c.b.p) + ', ' + dS(c.b.t) + '). Price is ' + fx(m, 2) + 'x the low. Cycle peak: ' + usdS(pkP) + ' (' + fx(c.pk, 1) + 'x) on ' + dS(pkT) + ', day ' + c.pkD + '. Today ' + pcS(ddNow) + ' from the peak; lowest since the peak: ' + usdS(lowP) + ' on ' + dS(lowT) + '.',
          P0.length ? (H ? 'מחזורים קודמים: ' : 'Past cycles: ') + P0.map((r) => r.yr + (H ? ': שיא ביום ' + r.pkD + ' (פי ' + fx(r.pk, 0) + '), ירידה של ' + pcS(r.dd) + ' עד התחתית הבאה ביום ' + r.len : ': peak on day ' + r.pkD + ' (' + fx(r.pk, 0) + 'x), ' + pcS(r.dd) + ' to the next low on day ' + r.len)).join(' · ') + '.'
            : (H ? 'יש כאן רק מחזור אחד מלא בנתונים, כך שאין עדיין מחזור קודם להשוואה.' : 'There is only one cycle in the data, so no earlier cycle to compare with.'),
          '<b>' + (H ? 'לוחות זמנים: ' : 'Timeline: ') + '</b>' + (H ? 'למטבע הזה אין האלווינג משלו. היסטורית השיאים והתחתיות של האלטקוינים הגיעו בערך יחד עם ביטקוין או מעט אחריו, והירידות בשוק הדובי היו עמוקות יותר (לרוב 80%–95%). לכן חלון הזמנים בגרף של BTC (תחתית צפויה, ההאלווינג הבא באפריל 2028 והשיא הבא) רלוונטי גם כאן.'
            : 'This coin has no halving of its own. Historically altcoin peaks and lows came around the same time as bitcoin\'s or slightly after, and bear-market falls were deeper (usually 80%–95%). So the timeline on the BTC chart (expected low, next halving in April 2028, next peak) applies here too.'),
          '~' + (H ? 'נתונים יומיים מ-Coin Metrics / Binance, מתעדכנים כל 15 דקות. תיאור עבר, לא תחזית.' : 'Daily data from Coin Metrics / Binance, refreshed every 15 minutes. A description of the past, not a forecast.')]);
      };
      add('cycles', 'roibottom', null);
      withBox('roibottom', () => {
        const R = cycRuns(), cols = ['#a855f7', '#0ea5e9', '#16a34a', '#dc2626'].slice(-R.length);
        return { xNum: true, traces: R.map((r, j) => ({ type: 'scatter', mode: 'lines', name: nm('מחזור מתחתית ', 'Cycle from low ') + r.yr + (r.cur ? nm(' (נוכחי)', ' (current)') : ''), x: r.x, y: r.y, line: { color: cols[j], width: r.cur ? 3 : 1.6 },
          hovertemplate: nm('יום ', 'Day ') + '%{x} · x%{y:.2f}<extra>' + r.yr + '</extra>' })),
          layout: { legend: legendBelow, yaxis: { type: 'log', title: { text: nm('פי כמה מהתחתית', 'Multiple of the low') }, tickformat: ',.2~f' }, xaxis: { type: 'linear', title: { text: nm('ימים מתחתית המחזור', 'Days since the cycle low') } },
            shapes: [hline(1, '#94a3b8', 'dot', 'y')] } };
      }, () => {
        const R = cycRuns(), c = R[R.length - 1], H = he(), N = c.x[c.x.length - 1], m = c.y[c.y.length - 1], past = R.slice(0, -1);
        if (A() !== 'BTC') return altRoiBox(R, c, N, m, past);
        const dS = (tm) => { const q = new Date(tm * 1000); return q.getUTCDate() + '.' + (q.getUTCMonth() + 1) + '.' + q.getUTCFullYear(); };
        const mS = (tm) => { const q = new Date(tm * 1000); return H ? ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'][q.getUTCMonth()] + ' ' + q.getUTCFullYear() : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][q.getUTCMonth()] + ' ' + q.getUTCFullYear(); };
        // past cycles: peak price/day, next low, drawdown, days peak->low and low->peak
        const P0 = past.map((r, j) => { const nb = R[j + 1].b; const pkP = r.b.p * r.pk; return { yr: r.yr, pk: r.pk, pkD: r.pkD, len: r.x[r.x.length - 1], dd: nb.p / pkP - 1, p2l: r.x[r.x.length - 1] - r.pkD, pkT: r.b.t + r.pkD * DAY }; });
        const ddNow = m / c.pk - 1, pkP = c.b.p * c.pk, pkT = c.b.t + c.pkD * DAY, sincePk = N - c.pkD;
        let lowI = c.pkD; for (let k = c.pkD; k < c.y.length; k++) if (c.y[k] < c.y[lowI]) lowI = k;
        const lowP = c.b.p * c.y[lowI], lowT = c.b.t + c.x[lowI] * DAY, ddLow = lowP / pkP - 1;
        const rec = P0.slice(-3), dds = rec.map((r) => r.dd), p2ls = rec.map((r) => r.p2l), l2ps = P0.slice(-2).map((r) => r.pkD), lens = P0.map((r) => r.len);
        const ddNext = dds[dds.length - 1] + (dds[dds.length - 1] - dds[dds.length - 2]); // diminishing drawdowns continued one step
        const ddA = Math.max(ddNext, dds[dds.length - 1]), ddB = Math.min(ddNext, dds[dds.length - 1]);
        const botHi = pkP * (1 + ddA), botLo = pkP * (1 + ddB);
        const tA = pkT + Math.min(...p2ls) * DAY, tB = pkT + Math.max(...p2ls) * DAY;
        const H5 = HALVINGS[HALVINGS.length - 1] + 1458 * DAY; // next halving: ~210,000 blocks at ~10 min ≈ 4 years
        const h2p = [P0[0], P0[1], P0[2]].map((r, j) => r ? r.pkT - HALVINGS[j] : NaN).concat([pkT - HALVINGS[3]]).filter(fin).map((x) => x / DAY);
        const nPkA = H5 + Math.min(...h2p) * DAY, nPkB = H5 + Math.max(...h2p) * DAY;
        const ratios = []; for (let j = 1; j < R.length; j++) ratios.push(R[j - 1].pk / R[j].pk);
        const lastRatio = ratios[ratios.length - 1], minRatio = Math.min(...ratios);
        const nMultLo = c.pk / Math.max(...ratios.slice(-2)), nMultHi = c.pk / Math.min(...ratios.slice(-2));
        const col = ddNow < -0.4 ? '#2563eb' : ddNow < -0.2 ? '#ca8a04' : '#16a34a';
        const inWin = Date.now() / 1000 >= tA && Date.now() / 1000 <= tB + 60 * DAY, after = Date.now() / 1000 > tB + 60 * DAY;
        const p1 = H ? 'היום יום ' + N.toLocaleString('en-US') + ' מאז תחתית ' + c.yr + ' (' + usdS(c.b.p) + '). המחיר פי ' + fx(m, 2) + ' מהתחתית. שיא המחזור: ' + usdS(pkP) + ' (פי ' + fx(c.pk, 2) + ') ב-' + dS(pkT) + ', יום ' + c.pkD + ' מהתחתית. מאז עברו ' + sincePk + ' ימים והמחיר ' + pcS(ddNow) + ' מהשיא. השפל הנמוך ביותר מאז השיא: ' + usdS(lowP) + ' (' + pcS(ddLow) + ') ב-' + dS(lowT) + '.'
          : 'Today is day ' + N.toLocaleString('en-US') + ' since the ' + c.yr + ' low (' + usdS(c.b.p) + '). Price is ' + fx(m, 2) + 'x the low. Cycle peak: ' + usdS(pkP) + ' (' + fx(c.pk, 2) + 'x) on ' + dS(pkT) + ', day ' + c.pkD + '. Since then ' + sincePk + ' days and price is ' + pcS(ddNow) + ' from the peak. Lowest close since the peak: ' + usdS(lowP) + ' (' + pcS(ddLow) + ') on ' + dS(lowT) + '.';
        const p2 = (H ? 'מחזורים קודמים: ' : 'Past cycles: ') + P0.map((r) => r.yr + (H ? ': שיא ביום ' + r.pkD + ' (פי ' + fx(r.pk, 0) + '), ירידה של ' + pcS(r.dd) + ' עד התחתית הבאה, ' + r.p2l + ' ימים אחרי השיא (תחתית ביום ' + r.len + ')' : ': peak on day ' + r.pkD + ' (' + fx(r.pk, 0) + 'x), ' + pcS(r.dd) + ' to the next low, ' + r.p2l + ' days after the peak (low on day ' + r.len + ')')).join(' · ') + '.';
        const p3 = '<b>' + (H ? 'מה זה אומר ש"המחזור ארוך מהקודמים": ' : 'What "longer than past cycles" means: ') + '</b>' + (H
          ? 'השיא של המחזור הזה הגיע בדיוק בזמן (יום ' + c.pkD + ', כמו ' + P0.slice(-2).map((r) => r.pkD).join(' ו-') + ' במחזורים הקודמים). מה שמתארך הוא השוק הדובי: מתחתית לתחתית המחזורים נמשכו ' + Math.min(...lens) + '–' + Math.max(...lens) + ' ימים, ואנחנו ביום ' + N + '. כלומר: או שהתחתית של המחזור הזה כבר נמצאת מאחורינו (השפל של ' + usdS(lowP) + ') ולא הייתה עמוקה כמו בעבר, או שהיא עוד לפנינו והמחזורים מתארכים, כמו שחלק מהאנליסטים (כולל בן קאוון) טוענים מאז כניסת קרנות ה-ETF.'
          : 'This cycle\'s peak came right on time (day ' + c.pkD + ', like ' + P0.slice(-2).map((r) => r.pkD).join(' and ') + ' before). What is stretching is the bear market: low-to-low cycles lasted ' + Math.min(...lens) + '–' + Math.max(...lens) + ' days, and we are on day ' + N + '. So either this cycle\'s low is already behind us (the ' + usdS(lowP) + ' low) and was shallower than before, or it is still ahead and cycles are lengthening, as some analysts (including Ben Cowen) argue since the ETFs arrived.');
        const p4 = '<b>' + (H ? 'השפל, אם הדפוס חוזר: ' : 'The low, if the pattern repeats: ') + '</b>' + (H
          ? 'הירידות משיא לתחתית קטנו ממחזור למחזור (' + dds.map((x) => pcS(x)).join(', ') + '). אם הירידה הפעם תהיה בין ' + pcS(ddA) + ' ל-' + pcS(ddB) + ', התחתית תהיה סביב ' + usdS(botHi) + '–' + usdS(botLo) + '. היום אנחנו ' + pcS(ddNow) + ' מהשיא, כך ש' + (ddNow <= ddA ? 'המחיר כבר בתוך הטווח הזה.' : 'לפי הדפוס יש עוד מקום לרדת ' + pcS(botHi / m / c.b.p - 1) + ' עד ' + pcS(botLo / m / c.b.p - 1) + '.') +
            ' בזמן: התחתיות הגיעו ' + Math.min(...p2ls) + '–' + Math.max(...p2ls) + ' ימים אחרי השיא, כלומר בין ' + dS(tA) + ' ל-' + dS(tB) + '. ' + (after ? 'החלון הזה כבר עבר, מה שמחזק את האפשרות שהמחזור מתארך.' : inWin ? 'אנחנו בתוך החלון הזה עכשיו.' : 'החלון עוד לא הגיע.')
          : 'Peak-to-low falls shrank each cycle (' + dds.map((x) => pcS(x)).join(', ') + '). If this time the fall is between ' + pcS(ddA) + ' and ' + pcS(ddB) + ', the low would be around ' + usdS(botHi) + '–' + usdS(botLo) + '. Today we are ' + pcS(ddNow) + ' from the peak, so ' + (ddNow <= ddA ? 'price is already inside that range.' : 'by the pattern there is room for another ' + pcS(botHi / m / c.b.p - 1) + ' to ' + pcS(botLo / m / c.b.p - 1) + '.') +
            ' Timing: lows came ' + Math.min(...p2ls) + '–' + Math.max(...p2ls) + ' days after the peak, i.e. between ' + dS(tA) + ' and ' + dS(tB) + '. ' + (after ? 'That window has passed, which supports the lengthening-cycle view.' : inWin ? 'We are inside that window now.' : 'The window has not arrived yet.'));
        const p5 = '<b>' + (H ? 'השיא הבא ולוחות זמנים: ' : 'The next peak and timeline: ') + '</b>' + (H
          ? 'ההאלווינג הבא צפוי בערך ב-' + mS(H5) + '. השיאים הגיעו ' + Math.round(Math.min(...h2p)) + '–' + Math.round(Math.max(...h2p)) + ' ימים אחרי ההאלווינג, כלומר חלון לשיא הבא: ' + mS(nPkA) + ' עד ' + mS(nPkB) + '. מתחתית לשיא עברו ' + l2ps.join(' ו-') + ' ימים במחזורים האחרונים. בגובה: כל שיא היה קטן פי ' + ratios.map((x) => fx(x, 1)).join(', ') + ' מהקודם (במכפיל מהתחתית). אם זה ממשיך, השיא הבא יהיה בערך פי ' + fx(nMultLo, 1) + '–' + fx(nMultHi, 1) + ' מהתחתית שתיקבע. מכיוון שהתשואות הפוחתות חזקות, יש סיכוי שהשיא הבא לא יהיה רחוק בהרבה מהשיא הקודם (' + usdS(pkP) + ').'
          : 'The next halving is expected around ' + mS(H5) + '. Peaks came ' + Math.round(Math.min(...h2p)) + '–' + Math.round(Math.max(...h2p)) + ' days after the halving, so a window for the next peak: ' + mS(nPkA) + ' to ' + mS(nPkB) + '. Low to peak took ' + l2ps.join(' and ') + ' days in the last cycles. In size: each peak was ' + ratios.map((x) => fx(x, 1)).join(', ') + 'x smaller than the one before (as a multiple of the low). If that continues, the next peak would be about ' + fx(nMultLo, 1) + '–' + fx(nMultHi, 1) + 'x the low that forms. With returns diminishing this fast, the next peak may not be far above the last one (' + usdS(pkP) + ').');
        const p6 = '~' + (H ? 'כל הטווחים כאן הם המשך מכני של 3 מחזורים קודמים בלבד, לא תחזית. הם מתעדכנים לבד עם המחיר החי: אם ייקבע שפל חדש, כל החישובים זזים איתו.' : 'All ranges here are a mechanical extension of only 3 past cycles, not a forecast. They update by themselves with the live price: if a new low forms, every number moves with it.');
        return cyBox(col, 'x' + fx(m, 2), H ? 'יום ' + N : 'day ' + N, nm('תשואה מתחתית המחזור', 'ROI from the cycle low'), [p1, p2, p3, p4, p5, p6]);
      });

      // ---- cycle return scenarios (2026-12-02): bitcoin by four models (live price + on-chain MVRV / realised price) and the
      // top-20 coins (data/cycle_alts.json, daily; live prices from Binance). Scenarios, not forecasts.
      if (!window.__altCycP) window.__altCycP = (async () => { for (const b of bases()) { try { const j = await window.BTC_BOOT.getJSON(b + 'cycle_alts.json'); if (j && j.rows) return j; } catch (_) { /* next */ } } return null; })().then((j) => { window.__altCyc = j; if (j && location.hash === '#c-cycscen') route(); return j; });
      const altLive = () => { const now = Date.now(); if (window.__altLiveT && now - window.__altLiveT < 60000) return; window.__altLiveT = now;
        fetch('https://data-api.binance.vision/api/v3/ticker/price').then((r) => r.json()).then((a) => { const m = {}; (a || []).forEach((x) => { if (/USDT$/.test(x.symbol)) m[x.symbol.slice(0, -4)] = +x.price; }); window.__altLiveM = m; if (location.hash === '#c-cycscen' && !window.__altLiveDone) { window.__altLiveDone = true; route(); } }).catch(() => { /* file prices stay */ }); };
      const btcScen = () => {
        const prev = state.cyAsset; state.cyAsset = 'BTC'; PA = BTCP;
        try {
          const R = cycRuns(), c = R[R.length - 1], N = c.x[c.x.length - 1], m = c.y[c.y.length - 1], now = tAt(PA, lastI()), price = PA.v[lastI()];
          const P0 = R.slice(0, -1).map((r, j) => ({ r, nb: R[j + 1].b, pkT: r.b.t + r.pkD * DAY, pkP: r.b.p * r.pk, len: r.x[r.x.length - 1] }));
          const pkT = c.b.t + c.pkD * DAY, pkP = c.b.p * c.pk;
          let lowI = c.pkD; for (let k = c.pkD; k < c.y.length; k++) if (c.y[k] < c.y[lowI]) lowI = k;
          const L = c.b.p * c.y[lowI], LT = c.b.t + c.x[lowI] * DAY;
          // timing
          const H5 = HALVINGS[HALVINGS.length - 1] + 1458 * DAY;
          const h2p = P0.map((x, j) => (x.pkT - HALVINGS[j]) / DAY).concat([(pkT - HALVINGS[3]) / DAY]).filter((x) => fin(x) && x > 0);
          const wA = H5 + Math.min(...h2p) * DAY, wB = H5 + Math.max(...h2p) * DAY, wM = (wA + wB) / 2;
          const p2l = P0.slice(-3).map((x) => x.len - x.r.pkD), bA = pkT + Math.min(...p2l) * DAY, bB = pkT + Math.max(...p2l) * DAY;
          const dds = P0.slice(-3).map((x) => x.nb.p / x.pkP - 1), ddN = dds[2] + (dds[2] - dds[1]);
          // model 1: diminishing peak multiples
          const ratios = []; for (let j = 1; j < R.length; j++) ratios.push(R[j - 1].pk / R[j].pk);
          const r2 = ratios.slice(-2), m1 = [L * c.pk / Math.max(...r2), L * c.pk / Math.min(...r2)];
          // model 2: the price-risk level reached at each cycle peak keeps falling
          const RP = d.c.risk_price, rk = [];
          P0.forEach((x) => { const v = at(RP, x.pkT); if (fin(v)) rk.push(v); }); { const v = at(RP, pkT); if (fin(v)) rk.push(v); }
          const meta = window.__riskMeta, Lv = meta && meta.live;
          const priceAtBand = (r, tm) => { if (!Lv) return NaN; const x = Math.log10((tm - GENESIS) / DAY), u = Lv.env.top[0] + Lv.env.top[1] * x, l0 = Lv.env.bottom[0] + Lv.env.bottom[1] * x; return 10 ** (Lv.a + Lv.b * x + l0 + r * (u - l0)); };
          const rkN = rk.length >= 2 ? Math.max(0.05, rk[rk.length - 1] + (rk[rk.length - 1] - rk[rk.length - 2])) : NaN, rkL = rk[rk.length - 1];
          const m2 = fin(rkN) ? [priceAtBand(Math.min(rkN, rkL), wM), priceAtBand(Math.max(rkN, rkL), wM)] : [NaN, NaN];
          // model 3: log-regression fair value across the peak window
          const fair = (tm) => (Lv ? 10 ** (Lv.a + Lv.b * Math.log10((tm - GENESIS) / DAY)) : NaN);
          const m3 = [fair(wA), fair(wB)];
          // model 4 (on-chain): MVRV at peaks keeps falling; realised price grows between the cycle low and the peak
          const MV = d.c.mvrv, rpAt = (tm) => { const v = at(MV, tm), p = at(PA, tm); return fin(v) && v > 0 ? p / v : NaN; };
          const mvPk = P0.map((x) => at(MV, x.pkT)).concat([at(MV, pkT)]).filter(fin);
          const grow = P0.map((x) => rpAt(x.pkT) / rpAt(x.r.b.t)).concat([rpAt(pkT) / rpAt(c.b.t)]).filter(fin);
          const mvN = mvPk.length >= 2 ? Math.max(1.2, mvPk[mvPk.length - 1] + (mvPk[mvPk.length - 1] - mvPk[mvPk.length - 2])) : NaN, mvL = mvPk[mvPk.length - 1];
          const gL = grow[grow.length - 1], gN = grow.length >= 2 ? Math.max(1, gL * gL / grow[grow.length - 2]) : gL;
          const rpNow = Lv && Lv.real_price ? Lv.real_price : rpAt(now);
          const m4 = [rpNow * Math.min(gN, gL) * Math.min(mvN, mvL), rpNow * Math.max(gN, gL) * Math.max(mvN, mvL)];
          const mvLow = P0.map((x) => at(MV, x.nb.t)).concat([at(MV, c.b.t)]).filter(fin);
          // bottom scenarios
          const b1 = [pkP * (1 + Math.min(ddN, dds[2])), pkP * (1 + Math.max(ddN, dds[2]))];
          const b2 = [rpNow * Math.min(...mvLow), rpNow * Math.max(...mvLow)];
          const models = [m1, m2, m3, m4].filter((x) => fin(x[0]) && fin(x[1]));
          const med = (a) => { const s0 = a.slice().sort((x, y) => x - y); return s0.length % 2 ? s0[(s0.length - 1) / 2] : (s0[s0.length / 2 - 1] + s0[s0.length / 2]) / 2; };
          const cons = [med(models.map((x) => x[0])), med(models.map((x) => x[1]))];
          return { R, c, N, price, now, pkT, pkP, L, LT, H5, wA, wB, wM, bA, bB, dds, ddN, ratios, m1, rk, rkN, m2, m3, mvPk, mvN, grow, gN, rpNow, m4, mvLow, b1, b2, cons, fair, priceAtBand };
        } finally { state.cyAsset = prev; }
      };
      add('cycles', 'cycscen', null);
      withBox('cycscen', () => {
        const S = btcScen(), from = toT('2018-01-01'), end2 = toT('2030-06-30');
        const fx2 = (a, b) => [isoD(a), isoD(b)];
        const rect = (t0, t1, lo, hi, col, op) => ({ type: 'rect', xref: 'x', yref: 'y', x0: isoD(t0), x1: isoD(t1), y0: lo, y1: hi, fillcolor: col, opacity: op || 0.22, line: { width: 1, color: col } });
        const fut = []; for (let tm = toT('2018-01-01'); tm <= end2; tm += 14 * DAY) fut.push(tm);
        const rp = mapS(sp(BTCP, from), (p, tm) => { const v = at(d.c.mvrv, tm); return fin(v) && v > 0 ? p / v : NaN; });
        const MC = ['#7c3aed', '#0ea5e9', '#111827', '#16a34a'];
        const lab = (t, y, txt, col) => ({ x: isoD(t), y: Math.log10(y), xref: 'x', yref: 'y', text: txt, showarrow: false, font: { size: 11, color: col }, bgcolor: 'rgba(255,255,255,0.8)', xanchor: 'left' });
        return { traces: [ln(nm('מחיר ביטקוין', 'Bitcoin Price'), sp(BTCP, from), '#f2a900', { w: 1.6, ht: priceHT }),
          ln(nm('שווי הוגן (רגרסיה), כולל המשך', 'Fair value (regression), extended'), { x: fut, y: fut.map(S.fair) }, '#111827', { w: 1, dash: 'dot', ht: priceHT }),
          ln(nm('Realized Price (און-צ\'יין)', 'Realized Price (on-chain)'), rp, '#16a34a', { w: 1.2, ht: priceHT })],
          layout: { legend: legendBelow, yaxis: logAx(PRICE_T, { tickformat: '$,.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') }, range: fx2(from, end2) }),
            shapes: [rect(S.bA, S.bB + 120 * DAY, Math.min(S.b1[0], S.b2[0]), Math.max(S.b1[1], S.b2[1], S.L), '#2563eb', 0.18),
              rect(S.wA, S.wB, S.m1[0], S.m1[1], MC[0]), rect(S.wA, S.wB, S.m2[0], S.m2[1], MC[1]), rect(S.wA, S.wB, S.m3[0], S.m3[1], MC[2], 0.12), rect(S.wA, S.wB, S.m4[0], S.m4[1], MC[3]),
              vline(S.H5, '#9aa3b5', 'dot')].filter((x) => fin(x.y0) && fin(x.y1) || x.type === 'line'),
            annotations: [lab(S.bA, Math.min(S.b1[0], S.b2[0]) * 0.8, nm('אזור התחתית האפשרי', 'Possible low zone'), '#1d4ed8'), lab(S.wB + 20 * DAY, S.cons[1], nm('טווח השיא הבא (4 מודלים)', 'Next-peak range (4 models)'), '#6d28d9'),
              { x: isoD(S.H5), y: 1, xref: 'x', yref: 'paper', text: nm('האלווינג 2028', 'Halving 2028'), showarrow: false, font: { size: 11 }, yanchor: 'top' }] } };
      }, () => {
        const S = btcScen(), H = he(), dS = (tm) => { const q = new Date(tm * 1000); return (H ? ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])[q.getUTCMonth()] + ' ' + q.getUTCFullYear(); };
        const rg = (a) => usdS(a[0]) + ' – ' + usdS(a[1]), up = (a) => pcS(a[0] / S.price - 1) + ' → ' + pcS(a[1] / S.price - 1);
        const kS = (v) => '$' + Math.round(v / 1000) + 'K';
        const row = (col, name, a, how) => '<tr><td><i class="sc-dot" style="background:' + col + '"></i><b>' + name + '</b></td><td><b><bdi dir="ltr">' + rg(a) + '</bdi></b></td><td><bdi dir="ltr">' + up(a) + '</bdi></td><td class="muted">' + how + '</td></tr>';
        const tbl = '<div class="rk-table" dir="' + (H ? 'rtl' : 'ltr') + '"><table><thead><tr><th>' + (H ? 'מודל' : 'Model') + '</th><th>' + (H ? 'שיא המחזור הבא' : 'Next cycle peak') + '</th><th>' + (H ? 'מהמחיר היום' : 'From today\'s price') + '</th><th>' + (H ? 'על מה זה מבוסס' : 'Based on') + '</th></tr></thead><tbody>' +
          row('#7c3aed', H ? 'תשואה פוחתת' : 'Diminishing returns', S.m1, H ? 'כל שיא היה קטן פי ' + S.ratios.map((x) => fx(x, 1)).join(', ') + ' מהקודם (במכפיל מהתחתית); מוכפל בשפל הנוכחי ' + usdS(S.L) : 'each peak was ' + S.ratios.map((x) => fx(x, 1)).join(', ') + 'x smaller than the last (multiple of the low); applied to the current low ' + usdS(S.L)) +
          row('#0ea5e9', H ? 'רמת השיא במודל הסיכון' : 'Peak level in the risk model', S.m2, H ? 'השיאים הגיעו לסיכון מחיר ' + S.rk.map((x) => fx(x, 2)).join(', ') + '; ההמשך ' + fx(Math.min(S.rkN, S.rk[S.rk.length - 1]), 2) + '–' + fx(Math.max(S.rkN, S.rk[S.rk.length - 1]), 2) + ' ב-' + dS(S.wM) : 'peaks reached price risk ' + S.rk.map((x) => fx(x, 2)).join(', ') + '; next ' + fx(Math.min(S.rkN, S.rk[S.rk.length - 1]), 2) + '–' + fx(Math.max(S.rkN, S.rk[S.rk.length - 1]), 2) + ' in ' + dS(S.wM)) +
          row('#111827', H ? 'שווי הוגן (רגרסיה)' : 'Fair value (regression)', S.m3, H ? 'קו השווי ההוגן בחלון השיא; בשני המחזורים האחרונים השיא היה סביב הקו הזה או מעט מעליו' : 'the fair-value line in the peak window; the last two peaks were around it or a bit above') +
          row('#16a34a', H ? 'און-צ\'יין (MVRV)' : 'On-chain (MVRV)', S.m4, H ? 'Realized Price היום ' + usdS(S.rpNow) + ' (מחיר הקנייה הממוצע של כל המחזיקים); בשיאים MVRV היה ' + S.mvPk.map((x) => fx(x, 1)).join(', ') + ' והוא יורד, וה-Realized Price גדל פי ' + S.grow.map((x) => fx(x, 1)).join(', ') + ' מתחתית לשיא' : 'Realized Price today ' + usdS(S.rpNow) + ' (average cost of all holders); MVRV at peaks was ' + S.mvPk.map((x) => fx(x, 1)).join(', ') + ' and falling, realised price grew ' + S.grow.map((x) => fx(x, 1)).join(', ') + 'x low to peak') +
          '<tr class="sc-cons"><td><b>' + (H ? 'קונצנזוס (חציון 4 המודלים)' : 'Consensus (median of 4 models)') + '</b></td><td><b><bdi dir="ltr">' + rg(S.cons) + '</bdi></b></td><td><bdi dir="ltr">' + up(S.cons) + '</bdi></td><td class="muted">' + (H ? 'חלון זמן: ' + dS(S.wA) + ' עד ' + dS(S.wB) : 'Time window: ' + dS(S.wA) + ' to ' + dS(S.wB)) + '</td></tr></tbody></table></div>';
        const bot = H ? 'השפל הנמוך ביותר מאז השיא עד היום: ' + usdS(S.L) + ' (' + pcS(S.L / S.pkP - 1) + '). אם השוק הדובי עוד לא נגמר, שני תרחישים לתחתית: <b>לפי דפוס הירידות</b> (' + pcS(Math.max(S.ddN, S.dds[2])) + ' עד ' + pcS(Math.min(S.ddN, S.dds[2])) + ' מהשיא) ' + usdS(S.b1[0]) + '–' + usdS(S.b1[1]) + '; <b>לפי און-צ\'יין</b> (בתחתיות MVRV ירד ל-' + S.mvLow.map((x) => fx(x, 2)).join(', ') + ', כלומר המחיר מתחת למחיר הקנייה הממוצע) ' + usdS(S.b2[0]) + '–' + usdS(S.b2[1]) + '. החלון בזמן לתחתית לפי המחזורים הקודמים: ' + dS(S.bA) + '–' + dS(S.bB) + '.'
          : 'The lowest close since the peak so far: ' + usdS(S.L) + ' (' + pcS(S.L / S.pkP - 1) + '). If the bear market is not over, two low scenarios: <b>by the drawdown pattern</b> (' + pcS(Math.max(S.ddN, S.dds[2])) + ' to ' + pcS(Math.min(S.ddN, S.dds[2])) + ' from the peak) ' + usdS(S.b1[0]) + '–' + usdS(S.b1[1]) + '; <b>on-chain</b> (at lows MVRV fell to ' + S.mvLow.map((x) => fx(x, 2)).join(', ') + ', i.e. price below the average cost) ' + usdS(S.b2[0]) + '–' + usdS(S.b2[1]) + '. Time window for the low from past cycles: ' + dS(S.bA) + '–' + dS(S.bB) + '.';
        return cyBox('#7c3aed', '<bdi dir="ltr">' + kS(S.cons[0]) + '–' + kS(S.cons[1]) + '</bdi>', H ? 'טווח השיא הבא' : 'next-peak range', nm('תרחישי תשואה למחזור · ביטקוין', 'Cycle return scenarios · bitcoin'), [
          H ? 'ביטקוין היום ' + usdS(S.price) + '. ארבעה מודלים שונים, כל אחד מבוסס על נתון אחר (מחיר, מודל הסיכון, רגרסיה, ואון-צ\'יין), מחשבים איפה <b>יכול</b> להיות השיא של המחזור הבא אם הדפוסים של העבר ימשיכו. ההאלווינג הבא צפוי ב-' + dS(S.H5) + ', וחלון השיא לפי המחזורים הקודמים: ' + dS(S.wA) + ' עד ' + dS(S.wB) + '.'
            : 'Bitcoin today ' + usdS(S.price) + '. Four different models, each based on different data (price, the risk model, regression, on-chain), estimate where the next cycle peak <b>could</b> be if past patterns continue. The next halving is expected in ' + dS(S.H5) + ', and the peak window from past cycles is ' + dS(S.wA) + ' to ' + dS(S.wB) + '.',
          '<div>' + tbl + '</div>',
          '<b>' + (H ? 'התחתית: ' : 'The low: ') + '</b>' + bot,
          '<b>' + (H ? 'איך לקרוא את זה: ' : 'How to read it: ') + '</b>' + (H ? 'כשהמודלים קרובים זה לזה, יש יותר הסכמה; כשהם רחוקים, יש אי-ודאות גדולה. כאן הפער בין המודל הזהיר לאופטימי הוא פי ' + fx(Math.max(S.m1[1], S.m2[1], S.m3[1], S.m4[1]) / Math.min(S.m1[0], S.m2[0], S.m3[0], S.m4[0]), 1) + ', כלומר אי-ודאות גבוהה. כל המספרים מתעדכנים לבד: המחיר והשפל בזמן אמת, ה-MVRV וה-Realized Price מנתוני הבלוקצ\'יין של היום הקודם.'
            : 'When the models are close, there is more agreement; when far apart, uncertainty is large. Here the gap between the cautious and optimistic model is ' + fx(Math.max(S.m1[1], S.m2[1], S.m3[1], S.m4[1]) / Math.min(S.m1[0], S.m2[0], S.m3[0], S.m4[0]), 1) + 'x, i.e. high uncertainty. All numbers update by themselves: price and the low in real time, MVRV and Realized Price from the previous day\'s blockchain data.'),
          '~' + (H ? 'תרחיש, לא תחזית: המשך מכני של 3–4 מחזורים קודמים. השוק יכול לשבור כל דפוס.' : 'A scenario, not a forecast: a mechanical extension of 3–4 past cycles. The market can break any pattern.')]);
      }, { noAsset: true, after: () => {
        const J = window.__altCyc, H = he(); if (!J) return '<p class="muted">' + (H ? 'נתוני המטבעות נטענים…' : 'Loading coin data…') + '</p>';
        altLive(); const LM = window.__altLiveM || {};
        const S = btcScen(), bNow = S.price, sc = [['b', S.L], ['lo', S.cons[0]], ['hi', S.cons[1]]];
        const pf = (v) => (!fin(v) ? '—' : v >= 100 ? usdS(v) : v >= 1 ? '$' + v.toFixed(2) : v >= 0.01 ? '$' + v.toFixed(4) : '$' + v.toPrecision(3));
        const imp = (r, p, target) => { const b = Math.min(3, Math.max(0.3, r.beta)); return fin(r.beta) ? p * Math.pow(target / bNow, b) : NaN; };
        let html = '<div class="rk-now cy-sum" dir="' + (H ? 'rtl' : 'ltr') + '"><div class="rk-t"><h4>' + (H ? '20 המטבעות הגדולים · מה קרה במחזור האחרון ומה התרחיש' : 'Top 20 coins · the last cycle and the scenario') + '</h4><p>' +
          (H ? 'לכל מטבע: פי כמה עלה מהתחתית של 2022–2023 עד השיא שלו, לעומת ביטקוין באותו מחזור (פי ' + fx(J.btc.peak / J.btc.low, 1) + '), כמה הוא רחוק היום מהשיא, ועד כמה הוא "ממונף" מול ביטקוין (בטא). שלוש העמודות האחרונות מתרגמות את תרחישי ביטקוין למחיר המטבע: <b>אם ביטקוין יגיע לשפל / לתחתית טווח השיא / לראש טווח השיא</b>, איפה המטבע יעמוד לפי ההתנהגות שלו מול ביטקוין בשנה האחרונה.'
            : 'For each coin: how many times it rose from its 2022–2023 low to its peak, versus bitcoin over the same cycle (' + fx(J.btc.peak / J.btc.low, 1) + 'x), how far it is from that peak today, and how "leveraged" it is versus bitcoin (beta). The last three columns translate the bitcoin scenarios into the coin\'s price: <b>if bitcoin reaches the low / the bottom of the peak range / the top of the peak range</b>, where the coin would be by its behaviour versus bitcoin over the last year.') + '</p></div></div>';
        html += '<div class="rk-table" dir="' + (H ? 'rtl' : 'ltr') + '"><table><thead><tr><th>#</th><th>' + (H ? 'מטבע' : 'Coin') + '</th><th>' + (H ? 'מחיר' : 'Price') + '</th><th>' + (H ? 'מחזור אחרון<br>תחתית→שיא' : 'Last cycle<br>low→peak') + '</th><th>' + (H ? 'מול ביטקוין' : 'vs bitcoin') + '</th><th>' + (H ? 'מהשיא' : 'From peak') + '</th><th>' + (H ? 'בטא' : 'Beta') + '</th><th>' + (H ? 'אם BTC ב-<br>' : 'If BTC at<br>') + usdS(S.L) + '</th><th>' + (H ? 'אם BTC ב-<br>' : 'If BTC at<br>') + usdS(S.cons[0]) + '</th><th>' + (H ? 'אם BTC ב-<br>' : 'If BTC at<br>') + usdS(S.cons[1]) + '</th></tr></thead><tbody>';
        J.rows.forEach((r, i) => {
          const p = fin(LM[r.s]) ? LM[r.s] : r.price, live = fin(LM[r.s]), rel = r.mult / r.btcMult, dd = p / r.peak - 1;
          const vals = sc.map(([, t]) => imp(r, p, t));
          const dt = (tm) => { const q = new Date(tm * 1000); return (q.getUTCMonth() + 1) + '/' + q.getUTCFullYear(); };
          const tp = '<h5>' + cE(r.n) + ' (' + cE(r.s) + ')</h5><p>' + (H ? 'תחתית ' + pf(r.low) + ' (' + dt(r.lowT) + ') → שיא ' + pf(r.peak) + ' (' + dt(r.peakT) + '): פי ' + fx(r.mult, 1) + '. ביטקוין באותו מחזור: פי ' + fx(r.btcMult, 1) + '. ' + (rel >= 1 ? 'כלומר ' + cE(r.s) + ' <b>היכה</b> את ביטקוין פי ' + fx(rel, 1) + '.' : 'כלומר ' + cE(r.s) + ' <b>פיגר</b> אחרי ביטקוין (רק ' + Math.round(rel * 100) + '% מהתשואה שלו).') + (r.listed ? ' (המטבע נסחר מאז ' + dt(r.lowT) + ', אז התחתית היא תחילת המסחר.)' : '')
            : 'Low ' + pf(r.low) + ' (' + dt(r.lowT) + ') → peak ' + pf(r.peak) + ' (' + dt(r.peakT) + '): ' + fx(r.mult, 1) + 'x. Bitcoin in the same cycle: ' + fx(r.btcMult, 1) + 'x. ' + (rel >= 1 ? 'So ' + cE(r.s) + ' <b>beat</b> bitcoin ' + fx(rel, 1) + 'x.' : 'So ' + cE(r.s) + ' <b>lagged</b> bitcoin (only ' + Math.round(rel * 100) + '% of its return).') + (r.listed ? ' (Trading since ' + dt(r.lowT) + ', so the low is the start of trading.)' : '')) + '</p><p>' +
            (H ? 'היום ' + pcS(dd) + ' מהשיא. בטא ' + fx(r.beta, 2) + ': כשביטקוין זז 1%, ' + cE(r.s) + ' זז בממוצע ' + fx(r.beta, 2) + '% (מתאם ' + fx(r.corr, 2) + ').' : 'Today ' + pcS(dd) + ' from the peak. Beta ' + fx(r.beta, 2) + ': when bitcoin moves 1%, ' + cE(r.s) + ' moves ' + fx(r.beta, 2) + '% on average (correlation ' + fx(r.corr, 2) + ').') + '</p><p>' +
            (H ? 'בתרחיש: אם ביטקוין יגיע ל-' + usdS(S.cons[0]) + '–' + usdS(S.cons[1]) + ', ' + cE(r.s) + ' יעמוד סביב ' + pf(vals[1]) + '–' + pf(vals[2]) + ' (' + pcS(vals[1] / p - 1) + ' עד ' + pcS(vals[2] / p - 1) + '). אם ביטקוין ירד לשפל ' + usdS(S.L) + ': סביב ' + pf(vals[0]) + '.' : 'Scenario: if bitcoin reaches ' + usdS(S.cons[0]) + '–' + usdS(S.cons[1]) + ', ' + cE(r.s) + ' would be around ' + pf(vals[1]) + '–' + pf(vals[2]) + ' (' + pcS(vals[1] / p - 1) + ' to ' + pcS(vals[2] / p - 1) + '). If bitcoin falls to ' + usdS(S.L) + ': around ' + pf(vals[0]) + '.') + '</p><p class="muted">' + (H ? 'תרחיש מכני לפי הבטא של השנה האחרונה, לא תחזית. אלטקוינים נוטים לפגר בתחילת מחזור ולזנק בסופו.' : 'A mechanical scenario from the last year\'s beta, not a forecast. Altcoins tend to lag early in a cycle and jump late.') + '</p>';
          html += '<tr' + window.__tipAttr(tp) + '><td class="muted">' + (i + 1) + '</td><td><b>' + cE(r.s) + '</b><small class="mx-en" dir="ltr">' + cE(r.n) + '</small></td><td><bdi dir="ltr">' + pf(p) + '</bdi>' + (live ? ' <span class="live-dot on" title="live"></span>' : '') + '</td><td><bdi dir="ltr">x' + fx(r.mult, 1) + '</bdi></td><td><span class="rk-pill" style="background:' + (rel >= 1.5 ? '#15803d' : rel >= 1 ? '#16a34a' : rel >= 0.5 ? '#ca8a04' : '#dc2626') + '"><bdi dir="ltr">' + (rel >= 1 ? 'x' + fx(rel, 1) : Math.round(rel * 100) + '%') + '</bdi></span></td><td><bdi dir="ltr">' + pcS(dd) + '</bdi></td><td><bdi dir="ltr">' + fx(r.beta, 2) + '</bdi></td>' +
            vals.map((v) => '<td><bdi dir="ltr">' + pf(v) + '</bdi><br><small class="muted"><bdi dir="ltr">' + pcS(v / p - 1) + '</bdi></small></td>').join('') + '</tr>';
        });
        html += '</tbody></table></div><div class="rk-legend" dir="' + (H ? 'rtl' : 'ltr') + '"><b>' + (H ? 'מקרא: ' : 'Legend: ') + '</b>' + (H
          ? '<span>"מחזור אחרון" = פי כמה המטבע עלה מהתחתית של 2022–2023 לשיא שאחריה</span><span>"מול ביטקוין": <i style="background:#15803d"></i>היכה פי 1.5+ <i style="background:#16a34a"></i>היכה <i style="background:#ca8a04"></i>פיגר (50%–100% מהתשואה של BTC) <i style="background:#dc2626"></i>פיגר מאוד</span><span>"בטא" = כמה המטבע זז בממוצע כשביטקוין זז 1% (שנה אחרונה). 1.5 = זז פי 1.5 מביטקוין, לשני הכיוונים</span><span>3 העמודות האחרונות = מחיר המטבע אם ביטקוין יגיע לשפל / לתחתית טווח השיא / לראש טווח השיא</span><span class="muted">מחיר עם נקודה ירוקה = חי מ-Binance. נתוני המחזור מחושבים כל 6 שעות. העבירו את העכבר על שורה להסבר.</span>'
          : '<span>"Last cycle" = how many times the coin rose from its 2022–2023 low to the peak after it</span><span>"vs bitcoin": <i style="background:#15803d"></i>beat 1.5x+ <i style="background:#16a34a"></i>beat <i style="background:#ca8a04"></i>lagged (50%–100% of BTC\'s return) <i style="background:#dc2626"></i>lagged a lot</span><span>"Beta" = how much the coin moves on average when bitcoin moves 1% (last year). 1.5 = moves 1.5x bitcoin, both ways</span><span>The last 3 columns = the coin\'s price if bitcoin reaches the low / the bottom of the peak range / the top of the peak range</span><span class="muted">Price with a green dot = live from Binance. Cycle data recomputed every 6 hours. Hover a row for an explanation.</span>') + '</div>';
        return html;
      } });

      // 2) the 4-year cycle by calendar year (halving years 2012/16/20/24)
      const YT = [['שנת האלווינג', 'Halving year', '#0ea5e9'], ['שנת השיא', 'Peak year', '#16a34a'], ['שנה דובית', 'Bear year', '#dc2626'], ['שנת התאוששות', 'Recovery year', '#ca8a04']];
      const yearRets = () => {
        const out = [], li = lastI(), lastY = new Date(tAt(PA, li) * 1000).getUTCFullYear();
        for (let y = Math.max(2011, new Date(PA.t0 * 1000).getUTCFullYear() + 1); y <= lastY; y++) {
          const p0 = at(PA, toT((y - 1) + '-12-31')), p1 = y === lastY ? PA.v[li] : at(PA, toT(y + '-12-31'));
          if (fin(p0) && fin(p1)) out.push({ y, r: p1 / p0 - 1, k: ((y - 2012) % 4 + 4) % 4, ytd: y === lastY });
        }
        return out;
      };
      add('cycles', 'cycleyears', null);
      withBox('cycleyears', () => {
        const Y = yearRets();
        return { xNum: true, traces: YT.map((t, k) => { const rs = Y.filter((r) => r.k === k); return { type: 'bar', name: t[he() ? 0 : 1], x: rs.map((r) => String(r.y) + (r.ytd ? '*' : '')), y: rs.map((r) => Math.min(r.r * 100, 420)), customdata: rs.map((r) => r.r * 100), text: rs.map((r) => (r.r >= 0 ? '+' : '') + Math.round(r.r * 100) + '%'), textposition: 'outside', cliponaxis: false, marker: { color: t[2] }, hovertemplate: '%{x}: %{customdata:.0f}%<extra></extra>' }; }),
          layout: { legend: legendBelow, barmode: 'group', xaxis: { type: 'category', categoryorder: 'category ascending', title: { text: nm('שנה (* = עד היום)', 'Year (* = to date)') } }, yaxis: { type: 'linear', title: { text: nm('תשואה שנתית (%, חתוך ב-400%)', 'Yearly return (%, cut at 400%)') }, ticksuffix: '%', range: [-100, 470] }, shapes: [hline(0, '#475569', 'solid', 'y')] } };
      }, () => {
        const Y = yearRets(), H = he(), cur = Y[Y.length - 1], k = cur.k, nk = (k + 1) % 4;
        const same = Y.filter((r) => r.k === k && !r.ytd), nxt = Y.filter((r) => r.k === nk && !r.ytd);
        const med = (a) => { const s = a.map((r) => r.r).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
        const list = (a) => a.map((r) => r.y + ' ' + pcS(r.r)).join(', ');
        const col = cur.r >= 0 ? '#16a34a' : '#dc2626';
        return cyBox(col, pcS(cur.r), YT[k][H ? 0 : 1] + ' ' + cur.y, nm('שנות המחזור של 4 שנים', 'The 4-year cycle by year'), [
          H ? cur.y + ' היא "' + YT[k][0] + '" במחזור של 4 שנים. מתחילת השנה ביטקוין ' + pcS(cur.r) + '. בשנים מאותו סוג: ' + list(same) + ' (חציון ' + pcS(med(same)) + ').'
            : cur.y + ' is a "' + YT[k][1] + '" in the 4-year cycle. Year to date bitcoin is ' + pcS(cur.r) + '. Same-type years: ' + list(same) + ' (median ' + pcS(med(same)) + ').',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? 'השנה הבאה (' + (cur.y + 1) + ') היא "' + YT[nk][0] + '". בעבר: ' + list(nxt) + ' (חציון ' + pcS(med(nxt)) + ').' : 'Next year (' + (cur.y + 1) + ') is a "' + YT[nk][1] + '". In the past: ' + list(nxt) + ' (median ' + pcS(med(nxt)) + ').') +
            (nk === 3 ? (H ? ' היסטורית שנת ההתאוששות שלפני ההאלווינג הייתה חיובית בכל המחזורים.' : ' Historically the pre-halving recovery year was positive in every cycle.') : nk === 2 ? (H ? ' היסטורית השנה הדובית הייתה שלילית בכל המחזורים.' : ' Historically the bear year was negative in every cycle.') : ''),
          '~' + (H ? 'שיטה: התשואה מסגירת 31 בדצמבר לסגירת 31 בדצמבר. רק 3–4 מחזורים קודמים, כך שזה דפוס ולא חוק.' : 'Method: return from Dec 31 close to Dec 31 close. Only 3–4 past cycles, so this is a pattern, not a law.')]);
      });

      // 2b) quarterly returns by year, coloured by cycle-year type (Cowen's "midterm year" view: 2014, 2018, 2022, 2026 = bear / midterm years)
      const qRets = () => {
        const li = lastI(), tl = tAt(PA, li), out = [];
        for (let y = 2011; y <= new Date(tl * 1000).getUTCFullYear(); y++) for (let q = 0; q < 4; q++) {
          const s = toT(y + '-' + String(q * 3 + 1).padStart(2, '0') + '-01') - DAY, e = q === 3 ? toT(y + '-12-31') : toT(y + '-' + String(q * 3 + 4).padStart(2, '0') + '-01') - DAY;
          if (s >= tl) break; const p0 = at(PA, s), p1 = e >= tl ? PA.v[li] : at(PA, e);
          if (fin(p0) && fin(p1)) out.push({ y, q, r: p1 / p0 - 1, k: ((y - 2012) % 4 + 4) % 4, part: e >= tl });
        }
        return out;
      };
      add('cycles', 'quarters', null);
      withBox('quarters', null, () => {
        const Q = qRets(); if (!Q.length) return ''; const H = he(), cur = Q[Q.length - 1];
        const med = (a) => { const s = a.map((r) => r.r).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
        const same = Q.filter((r) => r.k === cur.k && r.q === cur.q && !r.part), nq = (cur.q + 1) % 4, nk = cur.q === 3 ? (cur.k + 1) % 4 : cur.k;
        const nxt = Q.filter((r) => r.k === nk && r.q === nq && !r.part), list = (a) => a.map((r) => r.y + ' ' + pcS(r.r)).join(', ');
        const bg = (r) => { if (!fin(r)) return 'transparent'; const a = Math.min(Math.abs(r) / 0.6, 1) * 0.7 + 0.08; return r >= 0 ? 'rgba(22,163,74,' + a + ')' : 'rgba(220,38,38,' + a + ')'; };
        const years = [...new Set(Q.map((r) => r.y))].sort((a, b) => b - a);
        let tb = '<div style="overflow-x:auto"><table class="heat" style="margin-top:8px"><thead><tr><th></th><th>' + (H ? 'סוג השנה' : 'Year type') + '</th><th>Q1</th><th>Q2</th><th>Q3</th><th>Q4</th></tr></thead><tbody>';
        years.forEach((y) => { const k = ((y - 2012) % 4 + 4) % 4; tb += '<tr><td class="y">' + y + '</td><td style="color:' + YT[k][2] + ';white-space:nowrap">' + YT[k][H ? 0 : 1] + '</td>'; for (let q = 0; q < 4; q++) { const r = Q.find((x) => x.y === y && x.q === q); tb += '<td class="n" style="background:' + bg(r && r.r) + '">' + (r ? pcS(r.r) + (r.part ? '*' : '') : '') + '</td>'; } tb += '</tr>'; });
        const avgRow = (k) => { let h = '<tr><td class="y">' + (H ? 'חציון' : 'Median') + '</td><td style="color:' + YT[k][2] + ';white-space:nowrap">' + YT[k][H ? 0 : 1] + '</td>'; for (let q = 0; q < 4; q++) { const m = med(Q.filter((r) => r.k === k && r.q === q && !r.part)); h += '<td class="n" style="background:' + bg(m) + '">' + pcS(m) + '</td>'; } return h + '</tr>'; };
        tb += [0, 1, 2, 3].map(avgRow).join('') + '</tbody></table></div>';
        const col = cur.r >= 0 ? '#16a34a' : '#dc2626', qn = 'Q' + (cur.q + 1);
        return cyBox(col, pcS(cur.r), qn + ' ' + cur.y + (H ? ' עד היום' : ' to date'), nm('תשואות רבעוניות לפי שנת המחזור', 'Quarterly returns by cycle year'), [
          H ? 'הרבעון הנוכחי (' + qn + ' של "' + YT[cur.k][0] + '") עד היום: ' + pcS(cur.r) + '. אותו רבעון בשנים מאותו סוג: ' + (list(same) || '—') + ' (חציון ' + pcS(med(same)) + ').'
            : 'This quarter (' + qn + ' of a "' + YT[cur.k][1] + '") to date: ' + pcS(cur.r) + '. Same quarter in same-type years: ' + (list(same) || '—') + ' (median ' + pcS(med(same)) + ').',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? 'הרבעון הבא (Q' + (nq + 1) + ' של "' + YT[nk][0] + '") היה בעבר: ' + (list(nxt) || '—') + ' (חציון ' + pcS(med(nxt)) + ').' + (cur.k === 2 && cur.q === 3 ? ' בנג\'מין כהן מדגיש שבשנות האמצע (2014, 2018, 2022) התחתית של ביטקוין נקבעה ברבעון הרביעי, והרבעון הראשון שאחריו היה חיובי.' : '')
            : 'Next quarter (Q' + (nq + 1) + ' of a "' + YT[nk][1] + '") in the past: ' + (list(nxt) || '—') + ' (median ' + pcS(med(nxt)) + ').' + (cur.k === 2 && cur.q === 3 ? ' Benjamin Cowen stresses that in midterm years (2014, 2018, 2022) bitcoin\'s low formed in Q4, and the following Q1 was positive.' : '')),
          tb,
          '~' + (H ? 'שיטה: תשואה מסגירת היום האחרון של הרבעון הקודם לסגירת היום האחרון של הרבעון (* = רבעון שעוד לא הסתיים). "שנה דובית" = שנת הבחירות האמצעיות בארה"ב (Midterm). רק 3–4 מחזורים קודמים: דפוס, לא חוק.' : 'Method: return from the previous quarter\'s last close to this quarter\'s last close (* = quarter not finished). "Bear year" = the US midterm election year. Only 3–4 past cycles: a pattern, not a law.')]);
      });

      // 2c) capitulation volume (Cowen's "high-volume capitulation / volume crescendo"): 7-day exchange volume vs its 1-year median
      const capSer = () => {
        const c = d.c.trade_volume; if (!c || !c.v) return null; const n = c.v.length, x = [], m = [], p = [], dn = [];
        const w7 = new Array(n).fill(NaN); let s = 0, k = 0;
        for (let i = 0; i < n; i++) { const v = c.v[i]; if (fin(v)) { s += v; k++; } if (i >= 7) { const o = c.v[i - 7]; if (fin(o)) { s -= o; k--; } } w7[i] = k >= 5 ? s / k * 7 : NaN; }
        const from = toT('2019-01-01'); // blockchain.com's volume series changes method before 2018, which breaks the ratio
        for (let i = 365; i < n; i++) {
          const tm = c.t0 + i * DAY; if (tm < from || !fin(w7[i])) continue;
          const win = []; for (let j = i - 365; j < i; j += 7) if (fin(w7[j])) win.push(w7[j]); if (win.length < 30) continue;
          win.sort((a, b) => a - b); const med = win[win.length >> 1], pr = at(PA, tm), p7 = at(PA, tm - 7 * DAY);
          x.push(tm); m.push(w7[i] / med); p.push(pr); dn.push(fin(pr) && fin(p7) ? pr / p7 - 1 : NaN);
        }
        return { x, m, p, dn };
      };
      add('cycles', 'capvol', null);
      withBox('capvol', () => {
        const S = capSer(); if (!S || !S.x.length) return null;
        const col = S.m.map((v, i) => (v >= 2 && S.dn[i] < 0 ? '#dc2626' : v >= 2 ? '#16a34a' : v >= 1.5 ? '#f59e0b' : '#94a3b8'));
        return { traces: [
          { type: 'bar', name: nm('נפח שבועי ÷ חציון שנתי', 'Weekly volume ÷ 1-year median'), x: S.x.map((t) => new Date(t * 1000)), y: S.m.map((v) => Math.min(v, 8)), customdata: S.m, marker: { color: col }, hovertemplate: '×%{customdata:.2f}<extra></extra>' },
          ln(nm('מחיר ביטקוין', 'Bitcoin price'), { x: S.x, y: S.p }, '#111827', { w: 1.3, ht: '$%{y:,.0f}' })].map((t, i) => (i ? Object.assign(t, { yaxis: 'y2' }) : t)),
          layout: { legend: legendBelow, bargap: 0, xaxis: xDate(), yaxis: { title: { text: nm('כפולת נפח', 'Volume multiple') }, range: [0, 8] }, yaxis2: { type: 'log', overlaying: 'y', side: 'right', tickformat: '$,.0f', showgrid: false },
            shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 2, y1: 2, line: { color: '#dc2626', dash: 'dot', width: 1 } }] } };
      }, () => {
        const S = capSer(); if (!S || !S.x.length) return ''; const H = he(), i = S.x.length - 1, v = S.m[i];
        let last = -1; for (let j = i; j >= 0; j--) if (S.m[j] >= 2 && S.dn[j] < 0) { last = j; break; }
        const dt = (j) => new Date(S.x[j] * 1000).toISOString().slice(0, 10), ago = last >= 0 ? Math.round((S.x[i] - S.x[last]) / DAY) : NaN;
        const z = v >= 2 && S.dn[i] < 0 ? ['כניעה בנפח גבוה', 'high-volume capitulation', '#dc2626'] : v >= 1.5 ? ['נפח גבוה', 'elevated volume', '#f59e0b'] : v < 0.8 ? ['נפח נמוך (אדישות)', 'low volume (apathy)', '#64748b'] : ['נפח רגיל', 'normal volume', '#2563eb'];
        return cyBox(z[2], '×' + v.toFixed(2), z[H ? 0 : 1], nm('נפח כניעה', 'Capitulation volume'), [
          H ? 'נפח המסחר בבורסות ב-7 הימים האחרונים הוא פי ' + v.toFixed(2) + ' מהחציון של השנה האחרונה. המחיר השתנה ' + pcS(S.dn[i]) + ' בשבוע.' + (last >= 0 ? ' השבוע האחרון עם כניעה בנפח גבוה (פי 2 ומעלה ביחד עם ירידה): ' + dt(last) + ' (לפני ' + ago + ' ימים).' : '')
            : 'Exchange volume over the last 7 days is ' + v.toFixed(2) + '× the 1-year median. Price changed ' + pcS(S.dn[i]) + ' this week.' + (last >= 0 ? ' Last high-volume capitulation week (2× or more with a fall): ' + dt(last) + ' (' + ago + ' days ago).' : ''),
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (ago <= 30 ? 'הייתה כניעה בנפח גבוה בחודש האחרון. לפי בנג\'מין כהן, תחתיות מקומיות נוטות להיווצר סביב "קרשנדו" כזה של נפח, אבל תחתית המחזור נקבעה בדרך כלל אחרי כמה כניעות כאלה, ולא אחרי הראשונה.' : v < 0.8 ? 'הנפח נמוך: שוק אדיש. ככה נראו חודשי הבסיס שאחרי תחתיות 2015, 2018 ו-2022.' : 'אין כרגע כניעה בנפח גבוה. אות לתחתית יהיה עמודה אדומה (פי 2 ומעלה ביחד עם ירידה).')
            : (ago <= 30 ? 'There was a high-volume capitulation in the last month. Per Benjamin Cowen, local lows tend to form around such a volume "crescendo", but the cycle low usually came after several, not the first.' : v < 0.8 ? 'Volume is low: an apathetic market, like the basing months after the 2015, 2018 and 2022 lows.' : 'No high-volume capitulation right now. A bottom signal would be a red bar (2× or more together with a fall).')),
          '~' + (H ? 'מקור: נפח מסחר בבורסות בדולרים (blockchain.com), מעודכן פעם ביום. אדום = פי 2 ומעלה בשבוע יורד, ירוק = פי 2 ומעלה בשבוע עולה, כתום = פי 1.5.' : 'Source: exchange trade volume in USD (blockchain.com), daily. Red = 2× or more in a down week, green = 2× or more in an up week, orange = 1.5×.')]);
      }, { noAsset: true });

      // 2d) fees risk (Cowen's "transaction fees risk"; our model): 30-day fees in USD vs their long-term log trend, scaled 0–1
      const feeRisk = () => {
        const c = d.c.fees_usd; if (!c || !c.v) return null; const n = c.v.length, G = toT('2009-01-03'), x = [], lx = [], ly = [];
        let s = 0, k = 0; const m30 = new Array(n).fill(NaN);
        for (let i = 0; i < n; i++) { const v = c.v[i]; if (fin(v)) { s += v; k++; } if (i >= 30) { const o = c.v[i - 30]; if (fin(o)) { s -= o; k--; } } m30[i] = k >= 20 ? s / k : NaN; }
        for (let i = 0; i < n; i++) { const tm = c.t0 + i * DAY; if (tm < toT('2012-01-01') || !(m30[i] > 0)) continue; x.push(tm); lx.push(Math.log10((tm - G) / DAY)); ly.push(Math.log10(m30[i])); }
        if (x.length < 400) return null; const N = x.length, mx = lx.reduce((a, b) => a + b, 0) / N, my = ly.reduce((a, b) => a + b, 0) / N;
        let sxy = 0, sxx = 0; for (let i = 0; i < N; i++) { sxy += (lx[i] - mx) * (ly[i] - my); sxx += (lx[i] - mx) ** 2; }
        const b = sxy / sxx, a = my - b * mx, res = ly.map((v, i) => v - (a + b * lx[i])), so = res.slice().sort((p, q) => p - q);
        const lo = so[Math.floor(N * 0.02)], hi = so[Math.floor(N * 0.98)];
        return { x, r: res.map((v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)))), p: x.map((tm) => at(PA, tm)), fee: x.map((_, i) => 10 ** ly[i]) };
      };
      add('risk', 'feesrisk', null);
      withBox('feesrisk', () => {
        const F = feeRisk(); if (!F) return null; const X = F.x.map((t) => new Date(t * 1000));
        return { traces: [
          { type: 'scatter', mode: 'markers', name: nm('מחיר ביטקוין צבוע לפי סיכון העמלות', 'BTC price coloured by fees risk'), x: X, y: F.p, marker: { size: 3, color: F.r, colorscale: [[0, '#1d4ed8'], [0.35, '#16a34a'], [0.5, '#eab308'], [0.7, '#f97316'], [1, '#dc2626']], cmin: 0, cmax: 1, showscale: true, colorbar: { title: { text: nm('סיכון', 'Risk') }, len: 0.6 } }, customdata: F.r, hovertemplate: '$%{y:,.0f} · %{customdata:.2f}<extra></extra>' },
          { type: 'scatter', mode: 'lines', name: nm('סיכון העמלות (0–1)', 'Fees risk (0–1)'), x: X, y: F.r, yaxis: 'y2', line: { color: '#6b7280', width: 1 }, hovertemplate: '%{y:.2f}<extra></extra>' }],
          layout: { legend: legendBelow, xaxis: xDate(), yaxis: logAx('', { tickformat: '$,.0f', domain: [0.32, 1] }), yaxis2: { domain: [0, 0.26], range: [0, 1], title: { text: nm('סיכון', 'Risk') } } } };
      }, () => {
        const F = feeRisk(); if (!F) return ''; const H = he(), i = F.x.length - 1, r = F.r[i], f = F.fee[i];
        const z = r < 0.2 ? ['עמלות נמוכות מאוד (אדישות)', 'very low fees (apathy)', '#1d4ed8'] : r < 0.4 ? ['עמלות נמוכות', 'low fees', '#16a34a'] : r < 0.6 ? ['עמלות רגילות', 'normal fees', '#ca8a04'] : r < 0.8 ? ['עמלות גבוהות', 'high fees', '#f97316'] : ['עמלות קיצוניות (התלהבות)', 'extreme fees (euphoria)', '#dc2626'];
        const big = (v) => (v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : '$' + Math.round(v / 1e3) + 'K');
        return cyBox(z[2], r.toFixed(2), z[H ? 0 : 1], nm('סיכון עמלות', 'Fees risk'), [
          H ? 'הכורים מקבלים היום בממוצע ' + big(f) + ' ביום בעמלות (ממוצע 30 יום). זה מתורגם לסיכון ' + r.toFixed(2) + ' בסקלה של 0 עד 1: כמה העמלות גבוהות או נמוכות ביחס לקו המגמה ארוך הטווח שלהן.'
            : 'Miners now earn on average ' + big(f) + ' a day in fees (30-day average). That is a risk of ' + r.toFixed(2) + ' on a 0–1 scale: how high or low fees are against their long-term trend line.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (r < 0.4 ? 'אף אחד לא נלחם על מקום בבלוק: אין התלהבות ברשת. היסטורית מצב כזה התאים לשווקים דוביים ולבסיסים, לא לשיאים.' : r < 0.7 ? 'פעילות רגילה ברשת, בלי אות חזק לשום כיוון.' : 'עומס חריג ברשת: היסטורית (סוף 2017, אפריל 2021) עמלות קיצוניות הופיעו ליד שיאים מקומיים.')
            : (r < 0.4 ? 'Nobody is fighting for block space: no excitement on the network. Historically this fits bear markets and bases, not tops.' : r < 0.7 ? 'Normal network activity, no strong signal either way.' : 'Unusual congestion: historically (late 2017, April 2021) extreme fees came near local tops.')),
          '~' + (H ? 'מודל שלנו בהשראת "Transaction Fees Risk" של בנג\'מין כהן: לוג של עמלות 30 יום מול קו מגמה לוגריתמי לפי הזמן, מנורמל בין האחוזון ה-2 ל-98. מקור: blockchain.com, מתעדכן פעם ביום. בשיא 2021 (נובמבר) העמלות לא היו גבוהות, כך שזה לא אות שיא אמין לבד.' : 'Our model inspired by Benjamin Cowen\'s "Transaction Fees Risk": log of 30-day fees against a logarithmic time trend, scaled between the 2nd and 98th percentiles. Source: blockchain.com, daily. At the November 2021 top fees were not high, so it is not a reliable top signal on its own.')]);
      }, { noAsset: true });

      // 2e) market breadth (Cowen's "market breadth"): % of ~65 large coins above their own 200-day / 50-day average — data/breadth.json (fetch_data.py)
      if (!window.__brP) window.__brP = (async () => { for (const b of bases()) { try { const j = await window.BTC_BOOT.getJSON(b + 'breadth.json'); if (j && j.series && j.series.length) return j; } catch (_) { /* next */ } } return null; })().then((j) => { window.__br = j; if (j && /^#(c-breadth|cat-indicators)/.test(location.hash)) route(); return j; });
      add('indicators', 'breadth', null);
      withBox('breadth', () => {
        const B = window.__br; if (!B) return null; const R = B.series.filter((r) => r[0] >= toT('2017-01-01')), X = R.map((r) => new Date(r[0] * 1000));
        return { traces: [
          { type: 'scatter', mode: 'lines', name: nm('% מעל ממוצע 200 יום', '% above 200-day average'), x: X, y: R.map((r) => r[1]), line: { color: '#7c3aed', width: 1.8 }, fill: 'tozeroy', fillcolor: 'rgba(124,58,237,.08)', hovertemplate: '%{y:.0f}%<extra></extra>' },
          { type: 'scatter', mode: 'lines', name: nm('% מעל ממוצע 50 יום', '% above 50-day average'), x: X, y: R.map((r) => r[2]), line: { color: '#f59e0b', width: 1 }, visible: 'legendonly', hovertemplate: '%{y:.0f}%<extra></extra>' },
          ln(nm('מחיר ביטקוין', 'Bitcoin price'), { x: R.map((r) => r[0]), y: R.map((r) => at(PA, r[0])) }, '#111827', { w: 1.2, ht: '$%{y:,.0f}' })].map((t, i) => (i === 2 ? Object.assign(t, { yaxis: 'y2' }) : t)),
          layout: { legend: legendBelow, xaxis: xDate(), yaxis: { range: [0, 100], title: { text: '%' } }, yaxis2: { type: 'log', overlaying: 'y', side: 'right', tickformat: '$,.0f', showgrid: false },
            shapes: [20, 80].map((y) => ({ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: y, y1: y, line: { color: y < 50 ? '#16a34a' : '#dc2626', dash: 'dot', width: 1 } })) } };
      }, () => {
        const B = window.__br; if (!B) return ''; const S = B.series, H = he(), r = S[S.length - 1], v = r[1], v50 = r[2], n = r[3];
        const back = (days) => { const t0 = r[0] - days * DAY; for (let i = S.length - 1; i >= 0; i--) if (S[i][0] <= t0) return S[i][1]; return NaN; }, m1 = back(30);
        const z = v <= 20 ? ['רוחב שוק קורס', 'washed-out breadth', '#1d4ed8'] : v <= 40 ? ['רוחב שוק חלש', 'weak breadth', '#16a34a'] : v < 60 ? ['רוחב שוק מעורב', 'mixed breadth', '#ca8a04'] : v < 80 ? ['רוחב שוק חזק', 'strong breadth', '#f97316'] : ['רוחב שוק קיצוני', 'extreme breadth', '#dc2626'];
        return cyBox(z[2], Math.round(v) + '%', z[H ? 0 : 1], nm('רוחב שוק', 'Market breadth'), [
          H ? Math.round(v) + '% מתוך ' + n + ' המטבעות הגדולים נסחרים מעל הממוצע של 200 יום שלהם (לפני חודש: ' + (fin(m1) ? Math.round(m1) + '%' : '—') + '). מעל הממוצע של 50 יום: ' + (fin(v50) ? Math.round(v50) + '%' : '—') + '.'
            : Math.round(v) + '% of ' + n + ' large coins trade above their 200-day average (a month ago: ' + (fin(m1) ? Math.round(m1) + '%' : '—') + '). Above the 50-day average: ' + (fin(v50) ? Math.round(v50) + '%' : '—') + '.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (v <= 20 ? 'כמעט כל השוק במגמת ירידה: אזור של מכירות יתר. היסטורית תחתיות נבנו כשהרוחב היה נמוך מאוד, אבל הוא יכול להישאר נמוך חודשים בשוק דובי. סימן ראשון לשינוי: עלייה חזרה מעל 40%.' : v <= 40 ? 'רוב המטבעות עדיין מתחת לממוצע הארוך: אין עדיין עלייה רחבה.' : v < 60 ? 'השוק מתפצל: חלק במגמת עלייה וחלק בירידה.' : v < 80 ? 'עלייה רחבה: רוב המטבעות במגמת עלייה. מצב בריא בשוק שורי.' : 'כמעט הכל מעל הממוצע: השוק מתוח. היסטורית שיאים מקומיים הגיעו ברוחב קיצוני כזה.')
            : (v <= 20 ? 'Almost the whole market is in a downtrend: an oversold zone. Historically lows formed at very low breadth, but it can stay low for months in a bear market. First sign of change: back above 40%.' : v <= 40 ? 'Most coins are still below their long average: no broad rally yet.' : v < 60 ? 'The market is split: some coins in uptrends, some in downtrends.' : v < 80 ? 'A broad rally: most coins in uptrends. Healthy in a bull market.' : 'Almost everything is above average: a stretched market. Historically local tops came at such extreme breadth.')),
          (() => { const C = B.coins || []; if (!C.length) return ''; const pc = (v) => '<bdi dir="ltr">' + (v >= 0 ? '+' : '') + v.toFixed(1) + '%</bdi>', chip = (c, col) => '<span style="display:inline-block;margin:2px 3px;padding:1px 7px;border-radius:999px;background:' + col + ';font-size:12.5px"><b>' + c.s + '</b> ' + pc(c.d200) + '</span>';
            const up = C.filter((c) => c.d200 > 0), near = C.filter((c) => c.d200 <= 0).slice(0, 10), has150 = C.some((c) => fin(c.d150)), up150 = has150 ? C.filter((c) => c.d150 > 0).sort((a, b) => b.d150 - a.d150) : [];
            const chip150 = (c) => '<span style="display:inline-block;margin:2px 3px;padding:1px 7px;border-radius:999px;background:#dbeafe;font-size:12.5px"><b>' + c.s + '</b> ' + pc(c.d150) + '</span>';
            const T200 = H ? 'כמה אחוזים המחיר של המטבע היום מעל (+) או מתחת (−) לממוצע של מחירי הסגירה ב-200 הימים האחרונים. זו המגמה הארוכה: מעל = מגמת עלייה ארוכה, מתחת = מגמת ירידה ארוכה. למשל +16.5% = המחיר גבוה ב-16.5% מהממוצע של 200 יום.' : 'How far (%) the coin\'s price today is above (+) or below (−) the average of its last 200 daily closes. The long trend: above = long uptrend, below = long downtrend. E.g. +16.5% = price 16.5% above its 200-day average.';
            const T150 = H ? 'אותו דבר מול הממוצע של 150 הימים האחרונים (בערך 30 שבועות): מגמה בינונית-ארוכה שמגיבה מעט מהר יותר מ-200 יום. בשיטת סטן ויינשטיין (Stan Weinstein), מעל ממוצע 30 שבועות שעולה = שלב 2, מגמת עלייה.' : 'The same against the average of the last 150 days (about 30 weeks): a medium-long trend that reacts a bit faster than 200 days. In Stan Weinstein\'s method, above a rising 30-week average = stage 2, an uptrend.';
            const T50 = H ? 'אותו דבר מול הממוצע של 50 הימים האחרונים: המגמה הקצרה-בינונית. מטבע שעובר את ממוצע 50 לפני ממוצע 200 הוא לרוב הראשון שמתחיל להתאושש.' : 'The same against the 50-day average: the short-to-medium trend. A coin that clears its 50-day before its 200-day is usually the first to recover.';
            const cell = (v) => '<td style="color:' + (v > 0 ? '#16a34a' : '#dc2626') + '">' + (fin(v) ? pc(v) : '—') + '</td>';
            const rows = C.map((c) => '<tr><td><b>' + c.s + '</b></td>' + cell(c.d200) + (has150 ? cell(c.d150) : '') + cell(c.d50) + '</tr>').join('');
            return '<div style="margin:6px 0"><p><b>' + (H ? 'מעל הממוצע של 200 יום (' + up.length + '): ' : 'Above the 200-day average (' + up.length + '): ') + '</b>' + (up.length ? up.map((c) => chip(c, '#dcfce7')).join('') : (H ? 'אף מטבע.' : 'none.')) + '</p>'
              + (near.length ? '<p><b>' + (H ? 'הקרובים ביותר לחצות מעלה: ' : 'Closest to crossing above: ') + '</b>' + near.map((c) => chip(c, '#fef3c7')).join('') + '</p>' : '')
              + (has150 ? '<p><b>' + (H ? 'מעל הממוצע של 150 יום (' + up150.length + '): ' : 'Above the 150-day average (' + up150.length + '): ') + '</b>' + (up150.length ? up150.map(chip150).join('') : (H ? 'אף מטבע.' : 'none.')) + '</p>' : '')
              + '<details><summary style="cursor:pointer">' + (H ? 'כל ' + C.length + ' המטבעות (מרחק מהממוצעים של 200, 150 ו-50 יום)' : 'All ' + C.length + ' coins (distance from the 200-, 150- and 50-day averages)') + '</summary>' +
              '<p class="muted" style="font-size:12.5px;margin:6px 0">' + (H ? 'ⓘ הצבע על כותרת עמודה להסבר. "מול 200 יום" = כמה אחוזים המחיר היום מעל או מתחת לממוצע של 200 הימים האחרונים. ירוק = מעל (מגמת עלייה), אדום = מתחת (מגמת ירידה).' : 'ⓘ Hover a column title for an explanation. "vs 200-day" = how far (%) today\'s price is above or below the average of the last 200 days. Green = above (uptrend), red = below (downtrend).') + '</p>' +
              '<table class="heat" style="margin-top:6px"><thead><tr><th>' + (H ? 'מטבע' : 'Coin') + '</th><th title="' + T200 + '" style="cursor:help">' + (H ? 'מול 200 יום ⓘ' : 'vs 200-day ⓘ') + '</th>' + (has150 ? '<th title="' + T150 + '" style="cursor:help">' + (H ? 'מול 150 יום ⓘ' : 'vs 150-day ⓘ') + '</th>' : '') + '<th title="' + T50 + '" style="cursor:help">' + (H ? 'מול 50 יום ⓘ' : 'vs 50-day ⓘ') + '</th></tr></thead><tbody>' + rows + '</tbody></table></details></div>'; })(),
          '~' + (H ? 'מקור: מחירי סגירה יומיים של כ-65 מטבעות גדולים (CoinMetrics, גיבוי CryptoCompare / Binance), מתעדכן כל כמה שעות. רק מטבעות שעדיין קיימים: יש הטיית שורדים.' : 'Source: daily closes of ~65 large coins (CoinMetrics, fallback CryptoCompare / Binance), refreshed every few hours. Only coins that still exist: survivorship bias.')]);
      }, { noAsset: true });

      // 3) days since a 30% fall from the 1-year high / a 25% rise from the 1-year low
      const sinceSer = () => {
        const n = PA.v.length, from = Math.max(365, Math.round((toT('2012-01-01') - PA.t0) / DAY));
        const x = [], dn = [], up = [], ddA = [], ruA = []; let lastDn = -1, lastUp = -1;
        for (let i = 365; i < n; i++) {
          const v = PA.v[i]; if (!fin(v)) continue; let hi = 0, lo = Infinity;
          for (let j = i - 365; j <= i; j++) { const w = PA.v[j]; if (fin(w)) { if (w > hi) hi = w; if (w < lo) lo = w; } }
          const dd = v / hi - 1, ru = v / lo - 1; if (dd <= -0.3) lastDn = i; if (ru >= 0.25 && (i === 0 || PA.v[i - 1] / lo - 1 < 0.25 || lastUp < 0)) lastUp = i;
          if (i >= from) { x.push(tAt(PA, i)); dn.push(lastDn >= 0 ? i - lastDn : NaN); up.push(lastUp >= 0 ? i - lastUp : NaN); ddA.push(dd); ruA.push(ru); }
        }
        return { x, dn, up, ddA, ruA };
      };
      // summary table for the 30% indicator: every stay in the red zone (gaps under 30 days merged) and the streaks between them
      const sinceTable = () => {
        const S = sinceSer(), H = he(), n = S.x.length, ep = [];
        let st = -1;
        for (let i = 0; i < n; i++) { const bad = S.ddA[i] <= -0.3; if (bad && st < 0) st = i; if (!bad && st >= 0) { ep.push([st, i - 1]); st = -1; } }
        if (st >= 0) ep.push([st, n - 1]);
        const mg = []; ep.forEach((e) => { const l = mg[mg.length - 1]; if (l && e[0] - l[1] < 30) l[1] = e[1]; else mg.push(e.slice()); });
        const dS = (tm) => { const q = new Date(tm * 1000); return q.getUTCDate() + '.' + (q.getUTCMonth() + 1) + '.' + q.getUTCFullYear(); };
        const pxAt = (tm) => at(PA, tm);
        const rows = mg.map(([a, b], k) => { let lo = a; for (let i = a; i <= b; i++) if (S.ddA[i] < S.ddA[lo]) lo = i;
          let mn = a; for (let i = a; i <= b; i++) if (pxAt(S.x[i]) < pxAt(S.x[mn])) mn = i;
          const open = b === n - 1 && S.ddA[n - 1] <= -0.3, nxt = mg[k + 1], gapEnd = nxt ? nxt[0] - 1 : n - 1;
          let pk = b + 1; for (let i = b + 1; i <= gapEnd && i < n; i++) if (pxAt(S.x[i]) > pxAt(S.x[pk])) pk = i;
          return { a, b, open, days: b - a + 1, deep: S.ddA[lo], lowP: pxAt(S.x[mn]), lowT: S.x[mn], inP: pxAt(S.x[a]), outP: open ? NaN : pxAt(S.x[Math.min(b + 1, n - 1)]),
            streak: !open && b + 1 < n ? gapEnd - b : NaN, gain: !open && b + 1 < n && pk < n ? pxAt(S.x[pk]) / pxAt(S.x[b + 1]) - 1 : NaN, streakOpen: !open && !nxt }; });
        if (!rows.length) return '';
        const done = rows.filter((r) => !r.open), avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
        const avgDays = avg(done.map((r) => r.days)), avgDeep = avg(rows.map((r) => r.deep)), streaks = rows.filter((r) => fin(r.streak) && !r.streakOpen).map((r) => r.streak), avgStr = avg(streaks);
        const cur = rows[rows.length - 1], curIn = cur.open;
        const long = done.filter((r) => r.days >= 120), longAvg = avg(long.map((r) => r.days));
        let html = '<div class="rk-now cy-sum" dir="' + (H ? 'rtl' : 'ltr') + '"><div class="rk-t"><h4>' + (H ? 'טבלה מסכמת · כל התקופות באזור ה-30%' : 'Summary · every stay in the 30% zone') + '</h4><div class="cy-stats">' +
          [[String(rows.length), H ? 'כניסות לאזור האדום' : 'entries into the red zone'], [fx(avgDays, 0) + (H ? ' ימים' : ' days'), H ? 'משך ממוצע בתוך האזור' : 'average stay inside'],
            [fx(longAvg, 0) + (H ? ' ימים' : ' days'), H ? 'משך ממוצע בשווקים דוביים (120+ יום)' : 'average stay in bear markets (120+ days)'], [pcS(avgDeep), H ? 'עומק ממוצע מתחת לשיא השנתי' : 'average depth below the yearly high'],
            [fx(avgStr, 0) + (H ? ' ימים' : ' days'), H ? 'רצף ממוצע בלי ירידה של 30%' : 'average streak without a 30% fall'],
            [curIn ? (H ? cur.days + ' ימים' : cur.days + ' days') : (H ? 'בחוץ' : 'outside'), H ? (curIn ? 'אנחנו בתוך האזור כבר' : 'מצב היום') : (curIn ? 'we have been inside for' : 'status today')]]
            .map(([v, l]) => '<div><b>' + v + '</b><span>' + l + '</span></div>').join('') + '</div>' +
          '<p>' + (H ? (curIn ? 'התקופה הנוכחית באזור האדום נמשכת ' + cur.days + ' ימים (מ-' + dS(S.x[cur.a]) + '), והעומק המרבי עד עכשיו ' + pcS(cur.deep) + '. בשווקים דוביים קודמים השהייה באזור נמשכה בממוצע ' + fx(longAvg, 0) + ' ימים' + (cur.days < longAvg ? ', כך שאם זה שוק דובי מלא, לפי הממוצע נשארו בערך ' + fx(longAvg - cur.days, 0) + ' ימים.' : ', והתקופה הנוכחית כבר ארוכה מהממוצע.') : 'כרגע מחוץ לאזור האדום.')
            : (curIn ? 'The current stay in the red zone has lasted ' + cur.days + ' days (since ' + dS(S.x[cur.a]) + '), deepest so far ' + pcS(cur.deep) + '. In past bear markets the stay averaged ' + fx(longAvg, 0) + ' days' + (cur.days < longAvg ? ', so if this is a full bear market, by the average about ' + fx(longAvg - cur.days, 0) + ' days remain.' : ', and the current one is already longer than average.') : 'Currently outside the red zone.')) + '</p></div></div>';
        html += '<div class="rk-table" dir="' + (H ? 'rtl' : 'ltr') + '"><table><thead><tr><th>' + (H ? 'נכנס לאזור' : 'Entered') + '</th><th>' + (H ? 'יצא מהאזור' : 'Left') + '</th><th>' + (H ? 'ימים באזור' : 'Days inside') + '</th><th>' + (H ? 'עומק מרבי' : 'Deepest') + '</th><th>' + (H ? 'השפל' : 'The low') + '</th><th>' + (H ? 'רצף אחרי (ימים בלי 30%)' : 'Streak after (days without 30%)') + '</th><th>' + (H ? 'עלייה ברצף' : 'Gain in the streak') + '</th></tr></thead><tbody>';
        rows.slice().reverse().forEach((r) => {
          const tp = '<h5>' + dS(S.x[r.a]) + ' → ' + (r.open ? (H ? 'עכשיו' : 'now') : dS(S.x[r.b])) + '</h5><p>' + (H ? 'המחיר נכנס לאזור ב-' + usdS(r.inP) + ', ירד עד ' + usdS(r.lowP) + ' (' + dS(r.lowT) + ')' + (r.open ? '.' : ' ויצא ב-' + usdS(r.outP) + '.') : 'Price entered at ' + usdS(r.inP) + ', fell to ' + usdS(r.lowP) + ' (' + dS(r.lowT) + ')' + (r.open ? '.' : ' and left at ' + usdS(r.outP) + '.')) + '</p>' +
            (fin(r.streak) ? '<p>' + (H ? 'אחרי היציאה עברו ' + r.streak + ' ימים ' + (r.streakOpen ? '(עד היום) ' : '') + 'בלי ירידה של 30%, והמחיר עלה בהם עד ' + pcS(r.gain) + '.' : 'After leaving, ' + r.streak + ' days ' + (r.streakOpen ? '(so far) ' : '') + 'passed without a 30% fall, and price rose up to ' + pcS(r.gain) + '.') + '</p>' : '');
          html += '<tr' + (window.__tipAttr ? window.__tipAttr(tp) : '') + (r.open ? ' class="cy-open"' : '') + '><td>' + dS(S.x[r.a]) + '</td><td>' + (r.open ? '<b>' + (H ? 'עדיין בפנים' : 'still inside') + '</b>' : dS(S.x[r.b])) + '</td><td><b>' + r.days + '</b></td><td><bdi dir="ltr">' + pcS(r.deep) + '</bdi></td><td>' + usdS(r.lowP) + '</td><td>' + (fin(r.streak) ? r.streak + (r.streakOpen ? (H ? ' (עד היום)' : ' (so far)') : '') : '—') + '</td><td><bdi dir="ltr">' + (fin(r.gain) ? pcS(r.gain) : '—') + '</bdi></td></tr>';
        });
        html += '</tbody></table></div><div class="rk-legend" dir="' + (H ? 'rtl' : 'ltr') + '"><span>' + (H ? 'אזור אדום = המחיר 30% ויותר מתחת לשיא של 365 הימים האחרונים. כניסות שהפער ביניהן קצר מ-30 יום אוחדו לתקופה אחת. "רצף אחרי" = כמה ימים עברו עד הכניסה הבאה, ו"עלייה ברצף" = העלייה מהיציאה ועד השיא של אותו רצף.' : 'Red zone = price 30%+ below its 365-day high. Entries less than 30 days apart were merged. "Streak after" = days until the next entry; "gain in the streak" = rise from the exit to that streak\'s peak.') + '</span><span class="muted">' + (H ? 'העבירו את העכבר על שורה לפרטים.' : 'Hover a row for details.') + '</span></div>';
        return html;
      };
      add('cycles', 'dayssince', null);
      withBox('dayssince', () => {
        const S = sinceSer(), dd = S.ddA.map((v) => v * 100);
        // red background wherever price was 30%+ below its 1-year high (merged into periods)
        const rects = []; let st = null;
        S.x.forEach((tm, i) => { const bad = S.ddA[i] <= -0.3; if (bad && st === null) st = tm; if ((!bad || i === S.x.length - 1) && st !== null) { rects.push({ type: 'rect', xref: 'x', yref: 'paper', x0: isoD(st), x1: isoD(tm), y0: 0, y1: 1, fillcolor: 'rgba(220,38,38,0.13)', line: { width: 0 }, layer: 'below' }); st = null; } });
        return { traces: [
          ln(nm('מחיר ביטקוין', 'Bitcoin Price'), sp(PA, toT('2012-01-01')), '#f2a900', { w: 1.4, ht: priceHT }),
          ln(nm('מרחק מהשיא השנתי (%)', 'Distance from the 1-year high (%)'), { x: S.x, y: dd }, '#dc2626', { w: 1.2, ht: '%{y:.0f}%', extra: { yaxis: 'y2', fill: 'tozeroy', fillcolor: 'rgba(220,38,38,0.15)' } }),
          ln(nm('ימים מאז ירידה של 30% (מונה)', 'Days since a 30% fall (counter)'), { x: S.x, y: S.dn }, '#16a34a', { w: 1.2, ht: '%{y:,.0f} ' + nm('ימים', 'days'), hide: true, extra: { yaxis: 'y3' } })],
          layout: { legend: legendBelow, hoversubplots: 'axis',
            yaxis: { type: 'log', title: { text: PRICE_T }, tickformat: ',.0f', domain: [0.42, 1] },
            yaxis2: { type: 'linear', title: { text: nm('מתחת לשיא השנתי', 'Below 1-year high') }, ticksuffix: '%', range: [-90, 2], domain: [0, 0.34] },
            yaxis3: { type: 'linear', overlaying: 'y2', side: 'right', showgrid: false, rangemode: 'tozero', showticklabels: false, zeroline: false },
            xaxis: xDate({ title: { text: nm('יום', 'Day') }, anchor: 'y2' }),
            shapes: rects.concat([hline(-30, '#7f1d1d', 'dash', 'y2', 1.5)]),
            annotations: [{ xref: 'paper', yref: 'y2', x: 0.01, y: -30, text: nm('קו 30%-', '-30% line'), showarrow: false, yanchor: 'bottom', font: { size: 11, color: '#7f1d1d' } },
              { xref: 'paper', yref: 'paper', x: 0.01, y: 0.99, text: nm('רקע אדום = המחיר 30%+ מתחת לשיא של השנה (תיקון עמוק / שוק דובי)', 'Red background = price 30%+ below its 1-year high (deep correction / bear market)'), showarrow: false, xanchor: 'left', yanchor: 'top', font: { size: 11, color: '#991b1b' }, bgcolor: 'rgba(255,255,255,0.75)' }] } };
      }, () => {
        const S = sinceSer(), H = he(), i = S.x.length - 1, dn = S.dn[i], dd = S.ddA[i], ru = S.ruA[i];
        let best = 0; for (let k = 0; k < S.dn.length; k++) if (fin(S.dn[k]) && S.dn[k] > best) best = S.dn[k];
        // length of the current run inside the 30% zone
        let inRun = 0; for (let k = i; k >= 0 && S.ddA[k] <= -0.3; k--) inRun++;
        const inBear = dd <= -0.3, col = inBear ? '#dc2626' : dn > 365 ? '#16a34a' : '#ca8a04';
        const hiP = PA.v[lastI()] / (1 + dd), loP = PA.v[lastI()] / (1 + ru);
        // a visual bar: 0% (at the high) ... -30% (red line) ... -80%
        const pos = Math.min(100, Math.max(0, -dd / 0.8 * 100));
        const bar = '<div class="ds-bar" dir="ltr"><div class="ds-fill" style="width:' + pos.toFixed(1) + '%;background:' + col + '"></div><div class="ds-mark" style="left:' + (30 / 80 * 100).toFixed(1) + '%"><span>-30%</span></div><div class="ds-now" style="left:' + pos.toFixed(1) + '%"><span>' + pcS(dd) + '</span></div></div><div class="ds-ends" dir="ltr"><span>' + (H ? 'בשיא השנתי ' : 'at the yearly high ') + usdS(hiP) + '</span><span>-80%</span></div>';
        return cyBox(col, inBear ? pcS(dd) : String(dn), inBear ? (H ? 'מתחת לשיא השנתי' : 'below the yearly high') : (H ? 'ימים בלי ירידה של 30%' : 'days without a 30% fall'), nm('ירידה מהשיא השנתי וימים מאז ירידה של 30%', 'Fall from the 1-year high and days since a 30% fall'), [
          bar,
          H ? 'השיא של השנה האחרונה: ' + usdS(hiP) + '. המחיר היום ' + pcS(dd) + ' ממנו, ו-' + pcS(ru) + ' מעל השפל של השנה (' + usdS(loP) + '). ' + (inBear ? 'אנחנו בתוך "אזור ה-30%" (הרקע האדום בגרף) כבר ' + inRun + ' ימים ברצף.' : 'הירידה האחרונה של 30% מהשיא השנתי הייתה לפני ' + dn + ' ימים.')
            : 'The last year\'s high: ' + usdS(hiP) + '. Price is ' + pcS(dd) + ' from it and ' + pcS(ru) + ' above the year\'s low (' + usdS(loP) + '). ' + (inBear ? 'We have been inside the "30% zone" (red background) for ' + inRun + ' days in a row.' : 'The last 30% fall from the yearly high was ' + dn + ' days ago.'),
          H ? 'איך קוראים: בגרף העליון, רקע אדום = תקופות שבהן המחיר היה 30% ויותר מתחת לשיא השנתי. אלה כל השווקים הדוביים והתיקונים העמוקים. בגרף התחתון רואים כמה עמוק המחיר מתחת לשיא בכל יום. בשווקים שוריים חזקים עברו עד ' + best + ' ימים בלי לגעת בקו ה-30%.'
            : 'How to read it: on the top chart, red background = periods when price was 30%+ below its yearly high. Those are all the bear markets and deep corrections. The bottom chart shows how deep below the high price was each day. Strong bull markets went up to ' + best + ' days without touching the 30% line.',
          '<b>' + (H ? 'מה לחפש: ' : 'What to watch: ') + '</b>' + (H ? (inBear ? 'יציאה מהאזור האדום: עלייה מעל ' + usdS(hiP * 0.7) + ' (פחות מ-30% מתחת לשיא השנתי). בנוסף, השיא השנתי עצמו יורד עם הזמן ככל שימים ישנים יוצאים מהחלון של 365 יום, כך שקו היציאה הזה יכול להתקרב גם בלי עלייה.' : 'אם המחיר ירד מתחת ל-' + usdS(hiP * 0.7) + ', נכנסים לאזור האדום והמונה מתאפס.')
            : (inBear ? 'Leaving the red zone: a rise above ' + usdS(hiP * 0.7) + ' (less than 30% below the yearly high). The yearly high itself falls over time as old days leave the 365-day window, so this exit line can come closer even without a rally.' : 'If price drops below ' + usdS(hiP * 0.7) + ', we enter the red zone and the counter resets.'))]);
      }, { after: sinceTable });

      // 4) total crypto market cap vs its log-log trend (fit since 2015-08, bands at ±1 / ±2 standard deviations)
      const totFit = () => {
        const D = domSeries(); if (!D || D.x.length < 400) return null;
        const tot = D.x.map((tm, i) => at(d.c.market_cap, tm) / (D.b[i] / 100));
        const xs = [], ys = [], ts = []; D.x.forEach((tm, i) => { if (tot[i] > 0) { xs.push(Math.log10((tm - GENESIS) / DAY)); ys.push(Math.log10(tot[i])); ts.push(tm); } });
        const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
        let sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
        const b = sxy / sxx, a = my - b * mx, res = ys.map((y, i) => y - (a + b * xs[i])), sd = Math.sqrt(res.reduce((s0, r) => s0 + r * r, 0) / n);
        return { ts, tot: ys.map((y) => 10 ** y), fit: (tm) => 10 ** (a + b * Math.log10((tm - GENESIS) / DAY)), sd, res };
      };
      add('cycles', 'totalcap', null);
      withBox('totalcap', () => {
        const F = totFit(); if (!F) return null;
        const band = (k, n, c, dash) => ln(n, { x: F.ts, y: F.ts.map((tm) => F.fit(tm) * 10 ** (k * F.sd)) }, c, { w: 1, dash, ht: '$%{y:,.3s}' });
        return { traces: [band(2, nm('+2 סטיות (בועה)', '+2 SD (bubble)'), '#dc2626', 'dot'), band(1, nm('+1 סטייה', '+1 SD'), '#f97316', 'dash'), band(0, nm('קו מגמה', 'Trend'), '#111827'), band(-1, nm('‎-1 סטייה', '-1 SD'), '#16a34a', 'dash'), band(-2, nm('‎-2 סטיות (זול מאוד)', '-2 SD (very cheap)'), '#2563eb', 'dot'),
          ln(nm('שווי שוק קריפטו כולל', 'Total crypto market cap'), { x: F.ts, y: F.tot }, '#7c3aed', { w: 2, ht: '$%{y:,.3s}' })],
          layout: { legend: legendBelow, yaxis: logAx(nm('שווי שוק (דולר)', 'Market cap (USD)'), { tickformat: '$,.2s' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
      }, () => {
        const F = totFit(); if (!F) return ''; const H = he(), i = F.ts.length - 1, v = F.tot[i], fv = F.fit(F.ts[i]), z = F.res[i] / F.sd;
        const zone = z >= 2 ? ['בועה', 'bubble', '#dc2626'] : z >= 1 ? ['יקר', 'expensive', '#f97316'] : z > -1 ? ['סביב המגמה', 'around trend', '#ca8a04'] : z > -2 ? ['זול', 'cheap', '#16a34a'] : ['זול מאוד', 'very cheap', '#2563eb'];
        return cyBox(zone[2], (z >= 0 ? '+' : '') + fx(z, 2), (H ? 'סטיות תקן · ' : 'SD · ') + zone[H ? 0 : 1], nm('שווי שוק הקריפטו הכולל מול קו המגמה', 'Total crypto market cap vs trend'), [
          H ? 'שווי השוק הכולל היום ' + bigS(v) + '. קו המגמה ארוך הטווח עומד על ' + bigS(fv) + ', כלומר השוק ' + pcS(v / fv - 1) + ' ממנו (' + fx(z, 2) + ' סטיות תקן).' : 'Total market cap today ' + bigS(v) + '. The long-term trend is ' + bigS(fv) + ', so the market is ' + pcS(v / fv - 1) + ' from it (' + fx(z, 2) + ' standard deviations).',
          H ? 'איך קוראים: שיאי 2017 ו-2021 היו סביב ‎+2 סטיות; התחתיות של 2018–2019 ו-2022 היו סביב ‎-1 עד ‎-2. מעל ‎+1 = שוק יקר, מתחת ל-‎-1 = זול.' : 'How to read it: the 2017 and 2021 tops were near +2 SD; the 2018–2019 and 2022 lows near -1 to -2. Above +1 = expensive, below -1 = cheap.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (z <= -1 ? 'השוק כולו נמצא באזור שבו היסטורית נבנו תחתיות. מתאים לצבירה הדרגתית.' : z >= 1 ? 'השוק כולו מתוח מעל המגמה; היסטורית זה אזור לזהירות ולמימוש.' : 'השוק קרוב לקו המגמה: לא זול במיוחד ולא יקר. הכיוון של הקו בחודשים הקרובים יקבע.') + ' קו המגמה עצמו מטפס לאט, ובעוד שנה הוא צפוי לעמוד על ' + bigS(F.fit(F.ts[i] + 365 * DAY)) + '.'
            : (z <= -1 ? 'The whole market is in the zone where lows were built historically. Suits gradual accumulation.' : z >= 1 ? 'The whole market is stretched above trend; historically a zone for caution and profit-taking.' : 'The market is near its trend: neither especially cheap nor expensive. Direction over the coming months decides.') + ' The trend itself climbs slowly and should be about ' + bigS(F.fit(F.ts[i] + 365 * DAY)) + ' in a year.'),
          '~' + (H ? 'השווי הכולל מחושב משווי ביטקוין חלקי הדומיננטיות שלו (CoinMarketCap / TradingView), מאוגוסט 2015.' : 'Total cap = bitcoin\'s cap divided by its dominance (CoinMarketCap / TradingView), since August 2015.')]);
      }, { noAsset: true });

      // ---- on-chain cohorts (2026-12-02): data/oc_bg.json from the free BGeometrics API, refreshed once a day by the data run.
      // Free history covers the last 4 years; the file keeps every day it ever stored, so it grows over time.
      if (!window.__ocBgP) window.__ocBgP = (async () => { for (const b of bases()) { try { const j = await window.BTC_BOOT.getJSON(b + 'oc_bg.json'); if (j && j.t && j.t.length) return j; } catch (_) { /* next */ } } return null; })().then((j) => { window.__ocBg = j; if (j && /^#(c-(supplyprofit|cddoc|rhodl|hodlwaves|sopr|sthrp|floors|rloss|etfflow)|cat-onchain|cat-etf)/.test(location.hash)) route(); return j; });
      const OC = () => window.__ocBg;
      const ocS = (k, f) => { const j = OC(); if (!j) return { x: [], y: [] }; const x = [], y = []; j.t.forEach((tm, i) => { const v = f ? f(j[k][i], i) : j[k][i]; if (fin(v)) { x.push(tm); y.push(v); } }); return { x, y }; };
      const ocMA = (s, n) => { const y = []; let sum = 0, q = []; s.y.forEach((v) => { q.push(v); sum += v; if (q.length > n) sum -= q.shift(); y.push(q.length >= Math.min(n, 7) ? sum / q.length : NaN); }); return { x: s.x, y }; };
      const ocPct = (arr, v) => { const a = arr.filter(fin); return a.length ? a.filter((x) => x <= v).length / a.length : NaN; };
      const ocPx = (s) => ({ x: s.x, y: s.x.map((tm) => at(BTCP, tm)) });
      const ocSince = () => { const j = OC(); return j && j.t.length ? new Date(j.t[0] * 1000).toISOString().slice(0, 7) : ''; };
      const ocNote = () => '~' + (he() ? 'מקור: BGeometrics (תוכנית חינמית), מתעדכן פעם ביום. ההיסטוריה החינמית מתחילה ב-' + ocSince() + ' (4 שנים אחרונות) ומתארכת מעצמה כל יום. זה מספיק למחזור אחד, לא לכל ההיסטוריה של ביטקוין.' : 'Source: BGeometrics (free plan), updated daily. Free history starts ' + ocSince() + ' (last 4 years) and grows by itself every day. Enough for one cycle, not bitcoin\'s full history.');
      const pxTrace = (s) => ln(nm('מחיר ביטקוין (ציר ימני)', 'Bitcoin price (right axis)'), ocPx(s), '#9ca3af', { w: 1.2, y2: true, ht: '$%{y:,.0f}' });
      const pxAx = () => y2({ type: 'log', title: { text: '' }, tickformat: '$,.0f' });

      // 1) supply in profit
      add('onchain', 'supplyprofit', null);
      withBox('supplyprofit', () => {
        const s = ocS('sp'); if (!s.x.length) return null;
        return { traces: [ln(nm('% מההיצע ברווח', '% of supply in profit'), s, '#16a34a', { w: 2, ht: '%{y:.1f}%' }), ln(nm('ממוצע 30 יום', '30-day average'), ocMA(s, 30), '#111827', { w: 1.5, dash: 'dot', ht: '%{y:.1f}%' }), pxTrace(s)],
          layout: { legend: legendBelow, yaxis: linAx('', { range: [0, 100], ticksuffix: '%' }), yaxis2: pxAx(), xaxis: xDate(),
            shapes: [{ type: 'rect', xref: 'paper', x0: 0, x1: 1, yref: 'y', y0: 95, y1: 100, fillcolor: 'rgba(220,38,38,0.12)', line: { width: 0 } }, { type: 'rect', xref: 'paper', x0: 0, x1: 1, yref: 'y', y0: 0, y1: 50, fillcolor: 'rgba(22,163,74,0.10)', line: { width: 0 } }],
            annotations: [{ x: 0.01, xref: 'paper', y: 97.5, yref: 'y', xanchor: 'left', text: nm('מעל 95%: כמעט כולם ברווח, אזור של שיאים', 'Above 95%: almost everyone in profit, top zone'), font: { color: '#b91c1c', size: 12 } }, { x: 0.01, xref: 'paper', y: 45, yref: 'y', xanchor: 'left', text: nm('מתחת ל-50%: רוב ההיצע בהפסד, אזור של תחתיות', 'Below 50%: most supply at a loss, bottom zone'), font: { color: '#15803d', size: 12 } }] } };
      }, () => {
        const s = ocS('sp'); if (!s.x.length) return ''; const H = he(), i = s.y.length - 1, v = s.y[i], v30 = s.y[Math.max(0, i - 30)], v365 = s.y[Math.max(0, i - 365)];
        const mn = Math.min(...s.y), mx = Math.max(...s.y), z = v >= 95 ? ['אופוריה', 'euphoria', '#dc2626'] : v >= 75 ? ['רוב השוק ברווח', 'most in profit', '#f97316'] : v >= 50 ? ['ביניים', 'middle', '#ca8a04'] : ['רוב השוק בהפסד', 'most at a loss', '#16a34a'];
        return cyBox(z[2], fx(v, 0) + '%', z[H ? 0 : 1], nm('היצע ברווח', 'Supply in profit'), [
          H ? 'היום ' + fx(v, 1) + '% מכל הביטקוינים נמצאים ברווח: המחיר שבו הם זזו לאחרונה בבלוקצ\'יין נמוך מהמחיר של היום. ' + fx(100 - v, 1) + '% נמצאים בהפסד. לפני חודש: ' + fx(v30, 0) + '%, לפני שנה: ' + fx(v365, 0) + '%.' : 'Today ' + fx(v, 1) + '% of all bitcoins are in profit: the price at which they last moved on-chain is below today\'s price. ' + fx(100 - v, 1) + '% are at a loss. A month ago: ' + fx(v30, 0) + '%, a year ago: ' + fx(v365, 0) + '%.',
          H ? 'איך קוראים: כשכמעט כולם ברווח (מעל 95%) יש הרבה מוכרים פוטנציאליים שמממשים, ושם נוצרו שיאים. כשרוב ההיצע בהפסד (מתחת ל-50%) המוכרים החלשים כבר יצאו, ושם נוצרו תחתיות (2015, 2018, 2022). בטווח הנתונים שלנו: מינימום ' + fx(mn, 0) + '%, מקסימום ' + fx(mx, 0) + '%.' : 'How to read it: when almost everyone is in profit (above 95%) there are many potential sellers taking profit, and tops formed there. When most supply is at a loss (below 50%) the weak sellers are gone, and lows formed there (2015, 2018, 2022). In our data range: low ' + fx(mn, 0) + '%, high ' + fx(mx, 0) + '%.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (v < 50 ? 'רוב ההיצע בהפסד: זה אזור התחתיות ההיסטורי. מתאים לצבירה הדרגתית, גם אם המחיר יכול לרדת עוד.' : v < 75 ? 'השוק באמצע: לא אופוריה ולא כניעה. הכיוון (עולה או יורד מהממוצע) חשוב יותר מהרמה.' : v < 95 ? 'רוב השוק ברווח: שלב עלייה בריא, אבל כדאי לעקוב אם מתקרבים ל-95%.' : 'כמעט כולם ברווח: אזור שבו היסטורית נוצרו שיאים. זמן לזהירות ולמימוש חלקי.') : (v < 50 ? 'Most supply is at a loss: the historical bottom zone. Suits gradual accumulation, even if price can fall further.' : v < 75 ? 'The market is in the middle: neither euphoria nor capitulation. Direction (rising or falling vs the average) matters more than the level.' : v < 95 ? 'Most of the market is in profit: a healthy up phase, but watch for a move toward 95%.' : 'Almost everyone is in profit: the zone where tops formed historically. Time for caution and partial profit-taking.')),
          ocNote()]);
      }, { noAsset: true });

      // 2) coin days destroyed (old coins moving)
      add('onchain', 'cddoc', null);
      withBox('cddoc', () => {
        const s = ocS('cdd', (v) => (v > 0 ? v : NaN)); if (!s.x.length) return null;
        return { traces: [ln(nm('CDD יומי', 'Daily CDD'), s, 'rgba(37,99,235,0.35)', { w: 1, ht: '%{y:,.3s}' }), ln(nm('ממוצע 30 יום', '30-day average'), ocMA(s, 30), '#1d4ed8', { w: 2, ht: '%{y:,.3s}' }), ln(nm('ממוצע 90 יום', '90-day average'), ocMA(s, 90), '#f97316', { w: 2, ht: '%{y:,.3s}' }), pxTrace(s)],
          layout: { legend: legendBelow, yaxis: logAx('', { tickformat: '.2s' }), yaxis2: pxAx(), xaxis: xDate() } };
      }, () => {
        const s = ocS('cdd', (v) => (v > 0 ? v : NaN)); if (!s.x.length) return ''; const H = he(), m30 = ocMA(s, 30).y, i = m30.length - 1, now = m30[i];
        const yr = s.y.slice(-365).slice().sort((a, b) => a - b), med = yr[Math.floor(yr.length / 2)], r = now / med;
        const z = r >= 2 ? ['פעילות חריגה של ותיקים', 'unusual old-coin activity', '#dc2626'] : r >= 1.3 ? ['מעל הרגיל', 'above normal', '#f97316'] : r >= 0.7 ? ['רגיל', 'normal', '#ca8a04'] : ['שקט: ותיקים מחזיקים', 'quiet: holders holding', '#16a34a'];
        return cyBox(z[2], 'x' + fx(r, 2), z[H ? 0 : 1], nm('ימי-מטבע שנהרסו (CDD)', 'Coin days destroyed (CDD)'), [
          H ? 'מה המדד מודד: כל ביטקוין צובר "יום-מטבע" על כל יום שהוא לא זז. כשהוא זז, הימים שצבר "נהרסים". לכן מטבע שישב 5 שנים וזז היום מוסיף הרבה יותר מאשר מטבע שזז אתמול. CDD גבוה = מחזיקים ותיקים מזיזים מטבעות (לרוב כדי למכור).' : 'What it measures: every bitcoin earns a "coin day" for each day it does not move. When it moves, those days are "destroyed". So a coin that sat for 5 years and moved today adds far more than one that moved yesterday. High CDD = long-term holders moving coins (usually to sell).',
          H ? 'היום: הממוצע של 30 הימים האחרונים הוא פי ' + fx(r, 2) + ' מהחציון של השנה האחרונה.' : 'Today: the 30-day average is ' + fx(r, 2) + 'x the median of the last year.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (r >= 2 ? 'מחזיקים ותיקים מוכרים בהיקף חריג. ליד שיאים זה סימן חלוקה (מכירה לקונים חדשים); אחרי ירידה חדה זה יכול להיות כניעה.' : r >= 1.3 ? 'יותר מטבעות ותיקים זזים מהרגיל. שווה לעקוב אם זה הופך לגל מכירות.' : r >= 0.7 ? 'פעילות רגילה של מטבעות ותיקים: אין לחץ מכירה מיוחד מצד הוותיקים.' : 'מטבעות ותיקים כמעט לא זזים: המחזיקים לא מוכרים. זה אופייני לתקופות צבירה ולתחתיות.') : (r >= 2 ? 'Long-term holders are selling in unusual size. Near tops that is distribution; after a sharp fall it can be capitulation.' : r >= 1.3 ? 'More old coins are moving than usual. Watch whether it turns into a selling wave.' : r >= 0.7 ? 'Normal old-coin activity: no special selling pressure from long-term holders.' : 'Old coins are barely moving: holders are not selling. Typical of accumulation periods and lows.')),
          ocNote()]);
      }, { noAsset: true });

      // 3) RHODL-style ratio: realized-cap share of coins moved in the last week vs coins held 1-2 years
      const rhodlS = () => ocS('hw', (w) => (w && w[6] > 0 ? (w[0] + w[1]) / w[6] : NaN));
      add('onchain', 'rhodl', null);
      withBox('rhodl', () => {
        const s = rhodlS(); if (!s.x.length) return null; const srt = s.y.slice().sort((a, b) => a - b), q = (p) => srt[Math.floor(p * (srt.length - 1))];
        return { traces: [ln(nm('יחס כסף חם למחזיקים', 'Hot money to holders ratio'), s, '#7c3aed', { w: 1, ht: '%{y:.3f}' }), ln(nm('ממוצע 30 יום', '30-day average'), ocMA(s, 30), '#4c1d95', { w: 2.2, ht: '%{y:.3f}' }), pxTrace(s)],
          layout: { legend: legendBelow, yaxis: logAx('', { tickformat: '.2f' }), yaxis2: pxAx(), xaxis: xDate(), shapes: [hline(q(0.9), '#dc2626', 'dash'), hline(q(0.1), '#16a34a', 'dash')],
            annotations: [{ x: 0.01, xref: 'paper', y: Math.log10(q(0.9)), yref: 'y', xanchor: 'left', yanchor: 'bottom', text: nm('10% העליונים: כסף חדש וחם', 'Top 10%: hot new money'), font: { color: '#b91c1c', size: 12 } }, { x: 0.01, xref: 'paper', y: Math.log10(q(0.1)), yref: 'y', xanchor: 'left', yanchor: 'top', text: nm('10% התחתונים: השוק בידי מחזיקים', 'Bottom 10%: market held by holders'), font: { color: '#15803d', size: 12 } }] } };
      }, () => {
        const s = rhodlS(); if (!s.x.length) return ''; const H = he(), m = ocMA(s, 30).y, v = m[m.length - 1], p = ocPct(m, v);
        const z = p >= 0.9 ? ['חם מאוד', 'very hot', '#dc2626'] : p >= 0.65 ? ['חם', 'warm', '#f97316'] : p > 0.35 ? ['ביניים', 'middle', '#ca8a04'] : p > 0.1 ? ['קר', 'cool', '#16a34a'] : ['קר מאוד', 'very cold', '#2563eb'];
        return cyBox(z[2], Math.round(p * 100) + '%', z[H ? 0 : 1], nm('יחס כסף חם למחזיקים (בהשראת RHODL)', 'Hot money vs holders (RHODL-inspired)'), [
          H ? 'מה המדד מודד: משווה בין כמות הביטקוינים שזזו בשבוע האחרון (כסף חם, סוחרים) לבין כמות הביטקוינים שלא זזו שנה עד שנתיים (מחזיקים). כשהכסף החם גדול מאוד ביחס למחזיקים, השוק מחומם. כשהוא קטן, השוק בידי מחזיקים סבלניים.' : 'What it measures: compares the bitcoins that moved in the last week (hot money, traders) with the bitcoins unmoved for one to two years (holders). When hot money is very large versus holders, the market is heated. When it is small, the market is in patient hands.',
          H ? 'היום: הממוצע של 30 יום עומד על ' + fx(v, 3) + ', גבוה מ-' + Math.round(p * 100) + '% מהימים בטווח הנתונים (מ-' + ocSince() + ').' : 'Today: the 30-day average is ' + fx(v, 3) + ', higher than ' + Math.round(p * 100) + '% of days in the data range (since ' + ocSince() + ').',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (p >= 0.9 ? 'כסף חדש וחם שולט: אזור של שיאים מקומיים. זהירות.' : p >= 0.65 ? 'השוק מתחמם. לא קיצון, אבל מעל הרגיל.' : p > 0.35 ? 'מצב ביניים, אין איתות קיצון.' : 'השוק בידי מחזיקים ותיקים וכסף חדש כמעט לא נכנס: אופייני לתחתיות ולתקופות צבירה.') : (p >= 0.9 ? 'Hot new money dominates: a zone of local tops. Caution.' : p >= 0.65 ? 'The market is warming. Not extreme, but above normal.' : p > 0.35 ? 'Middle ground, no extreme signal.' : 'The market is held by long-term holders and little new money is coming in: typical of lows and accumulation.')),
          '~' + (H ? 'מודל שלנו בהשראת RHODL Ratio של Philip Swift (LookIntoBitcoin). המקורי משתמש בשווי ממומש לפי גיל, ואנחנו בכמות המטבעות (הנתון החינמי של שווי ממומש לפי גיל זהה לכמות). לכן משווים לאחוזון בתוך טווח הנתונים ולא לרמות של המודל המקורי.' : 'Our model inspired by Philip Swift\'s RHODL Ratio (LookIntoBitcoin). The original uses realized value by age; we use coin counts (the free realized-value-by-age data equals the counts). So it is compared by percentile within the data range, not with the original model\'s levels.'),
          ocNote()]);
      }, { noAsset: true });

      // 4) HODL waves: share of supply by how long ago it last moved
      const HW_G = [[[0, 1, 2], ['פחות מחודש', 'Under 1 month'], '#dc2626'], [[3, 4], ['1–6 חודשים', '1–6 months'], '#f97316'], [[5], ['6–12 חודשים', '6–12 months'], '#eab308'], [[6], ['1–2 שנים', '1–2 years'], '#84cc16'], [[7, 8, 9], ['2–5 שנים', '2–5 years'], '#16a34a'], [[10, 11, 12], ['מעל 5 שנים', 'Over 5 years'], '#1e3a8a']];
      const hwOld = (w) => (w ? w.slice(6).reduce((a, b) => a + b, 0) * 100 : NaN);
      add('onchain', 'hodlwaves', null);
      withBox('hodlwaves', () => {
        const j = OC(); if (!j) return null; const idx = j.t.map((_, i) => i).filter((i) => j.hw[i]); if (!idx.length) return null; const x = idx.map((i) => j.t[i]);
        return { traces: HW_G.map(([b, n, c]) => ({ type: 'scatter', mode: 'lines', stackgroup: 'hw', name: n[he() ? 0 : 1], x, y: idx.map((i) => b.reduce((a, k) => a + j.hw[i][k], 0) * 100), line: { width: 0.5, color: c }, fillcolor: c, hovertemplate: '%{y:.1f}%' })).concat([Object.assign(pxTrace({ x, y: x }), { line: { color: '#ffffff', width: 1.8 } })]),
          layout: { legend: legendBelow, hovermode: 'x', yaxis: linAx('', { range: [0, 100], ticksuffix: '%' }), yaxis2: pxAx(), xaxis: xDate() } };
      }, () => {
        const j = OC(); if (!j) return ''; const H = he(); let i = j.t.length - 1; while (i > 0 && !j.hw[i]) i--; const v = hwOld(j.hw[i]), v30 = hwOld(j.hw[Math.max(0, i - 30)]), v365 = hwOld(j.hw[Math.max(0, i - 365)]), dl = v - v30;
        const z = dl > 0.5 ? ['ותיקים צוברים', 'holders accumulating', '#16a34a'] : dl < -0.5 ? ['ותיקים מוכרים', 'holders distributing', '#dc2626'] : ['יציב', 'stable', '#ca8a04'];
        return cyBox(z[2], fx(v, 1) + '%', z[H ? 0 : 1], nm('גלי HODL', 'HODL waves'), [
          H ? 'מה רואים: כל צבע הוא קבוצת גיל של מטבעות, לפי כמה זמן עבר מאז שהם זזו בפעם האחרונה. אדום וכתום = מטבעות "צעירים" שזזו לאחרונה (סוחרים וקונים חדשים). ירוק וכחול = מטבעות שלא זזו שנה ויותר (מחזיקים ארוכי טווח).' : 'What you see: each colour is an age group of coins, by how long since they last moved. Red and orange = "young" coins that moved recently (traders and new buyers). Green and blue = coins that have not moved for a year or more (long-term holders).',
          H ? 'היום ' + fx(v, 1) + '% מההיצע לא זז יותר משנה. לפני חודש: ' + fx(v30, 1) + '%, לפני שנה: ' + fx(v365, 1) + '%.' : 'Today ' + fx(v, 1) + '% of supply has not moved for over a year. A month ago: ' + fx(v30, 1) + '%, a year ago: ' + fx(v365, 1) + '%.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (dl > 0.5 ? 'החלק של המחזיקים הוותיקים עולה: מטבעות עוברים לידיים סבלניות. זה אופייני לשוק דובי ולצבירה לפני עלייה.' : dl < -0.5 ? 'החלק של הוותיקים יורד: מחזיקים ארוכי טווח מוכרים לקונים חדשים. זה אופייני לשלבים מאוחרים של שוק שורי.' : 'החלוקה יציבה: אין העברה משמעותית בין ותיקים לחדשים בחודש האחרון.') : (dl > 0.5 ? 'The long-term holder share is rising: coins are moving into patient hands. Typical of bear markets and accumulation before a rise.' : dl < -0.5 ? 'The long-term holder share is falling: holders are selling to new buyers. Typical of late bull-market phases.' : 'The split is stable: no significant transfer between old and new holders over the last month.')),
          ocNote()]);
      }, { noAsset: true });

      // 5) SOPR: are coins being sold at a profit (>1) or a loss (<1)? all coins and short-term holders, 7-day averages
      add('onchain', 'sopr', null);
      withBox('sopr', () => {
        const a0 = ocS('sopr'), s0 = ocS('sthsopr'); if (!a0.x.length && !s0.x.length) return null;
        return { traces: [ln(nm('SOPR כל השוק (ממוצע 7 יום)', 'SOPR all coins (7-day average)'), ocMA(a0, 7), '#2563eb', { w: 2, ht: '%{y:.3f}' }), ln(nm('STH-SOPR מחזיקים קצרי טווח (ממוצע 7 יום)', 'STH-SOPR short-term holders (7-day average)'), ocMA(s0, 7), '#f97316', { w: 2, ht: '%{y:.3f}' }), pxTrace(s0.x.length ? s0 : a0)],
          layout: { legend: legendBelow, yaxis: linAx(''), yaxis2: pxAx(), xaxis: xDate(), shapes: [hline(1, '#111827', 'dash')],
            annotations: [{ x: 0.01, xref: 'paper', y: 1, yref: 'paper', xanchor: 'left', yanchor: 'top', bgcolor: 'rgba(255,255,255,0.85)', text: nm('קו מקווקו = 1. מעל 1: מוכרים ברווח · מתחת ל-1: מוכרים בהפסד', 'Above 1: selling at a profit · below 1: selling at a loss'), font: { color: '#111827', size: 12 } }] } };
      }, () => {
        const s0 = ocS('sthsopr'), a0 = ocS('sopr'); if (!s0.x.length) return ''; const H = he(), m = ocMA(s0, 7).y, v = m[m.length - 1], v30 = m[Math.max(0, m.length - 31)], ma = ocMA(a0, 7).y, va = ma[ma.length - 1];
        const below = m.slice(-60).filter((x) => x < 1).length;
        const z = v < 0.97 ? ['מכירה בהפסד כבד', 'heavy loss-selling', '#2563eb'] : v < 1 ? ['מכירה בהפסד', 'selling at a loss', '#16a34a'] : v < 1.03 ? ['סביב האיזון', 'around break-even', '#ca8a04'] : ['מכירה ברווח', 'profit-taking', '#f97316'];
        return cyBox(z[2], fx(v, 3), z[H ? 0 : 1], 'SOPR', [
          H ? 'מה המדד מודד: כל מטבע שזז ברשת נמכר במחיר מסוים, ונקנה קודם במחיר אחר. SOPR = מחיר המכירה חלקי מחיר הקנייה, בממוצע לכל המטבעות שזזו באותו יום. מעל 1 = בממוצע מוכרים ברווח. מתחת ל-1 = מוכרים בהפסד. STH-SOPR (הקו הכתום) מודד רק את המחזיקים קצרי הטווח (פחות מ-155 יום), והוא הרגיש ביותר.' : 'What it measures: every coin that moves was sold at some price and bought earlier at another. SOPR = sale price / purchase price, averaged over all coins that moved that day. Above 1 = selling at a profit on average. Below 1 = selling at a loss. STH-SOPR (the orange line) covers only short-term holders (under 155 days) and is the most sensitive.',
          H ? 'היום: STH-SOPR (ממוצע 7 יום) = ' + fx(v, 3) + ', לפני חודש ' + fx(v30, 3) + '. SOPR של כל השוק = ' + fx(va, 3) + '. ב-' + below + ' מתוך 60 הימים האחרונים הקונים החדשים מכרו בהפסד.' : 'Today: STH-SOPR (7-day average) = ' + fx(v, 3) + ', a month ago ' + fx(v30, 3) + '. All-coins SOPR = ' + fx(va, 3) + '. On ' + below + ' of the last 60 days new buyers sold at a loss.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (v < 0.97 ? 'קונים חדשים מוכרים בהפסד כבד: זו התנהגות של כניעה. בתחתיות של מחזורים זה הופיע לפני היפוך, אבל בשוק דובי הוא יכול להישאר מתחת ל-1 חודשים.' : v < 1 ? 'קונים חדשים מוכרים בהפסד. בשוק שורי זה סימן ל"תיקון שנגמר" (מי שפחד כבר מכר); בשוק דובי, כל עלייה ל-1 נוטה להיתקל במכירות של מי שרוצה "לצאת באפס".' : v < 1.03 ? 'סביב 1: השוק מאוזן. חזרה ויציבות מעל 1 אחרי תקופה מתחת היא סימן חיובי.' : 'מוכרים ברווח: שוק בריא כל עוד זה לא קיצוני. ערכים גבוהים מאוד לאורך זמן מופיעים ליד שיאים מקומיים.') : (v < 0.97 ? 'New buyers are selling at a heavy loss: capitulation behaviour. At cycle lows it came before a turn, but in a bear market it can stay below 1 for months.' : v < 1 ? 'New buyers are selling at a loss. In a bull market that marks a correction ending (the fearful have sold); in a bear market every rise to 1 tends to meet "get out at break-even" selling.' : v < 1.03 ? 'Around 1: the market is balanced. Reclaiming and holding above 1 after a spell below is a positive sign.' : 'Selling at a profit: a healthy market as long as it is not extreme. Very high values for long appear near local tops.')),
          ocNote()]);
      }, { noAsset: true });

      // 6) short- and long-term holder realized price: the average cost of new buyers and of veterans
      add('onchain', 'sthrp', null);
      withBox('sthrp', () => {
        const st = ocS('sthrp'), lt = ocS('lthrp'); if (!st.x.length) return null;
        return { traces: [ln(nm('מחיר ביטקוין', 'Bitcoin price'), ocPx(st), '#111827', { w: 1.5, ht: '$%{y:,.0f}' }), ln(nm('עלות ממוצעת של מחזיקים קצרי טווח (STH)', 'Short-term holder cost (STH)'), st, '#f97316', { w: 2.2, ht: '$%{y:,.0f}' }), ln(nm('עלות ממוצעת של מחזיקים ארוכי טווח (LTH)', 'Long-term holder cost (LTH)'), lt, '#16a34a', { w: 2.2, ht: '$%{y:,.0f}' })],
          layout: { legend: legendBelow, yaxis: logAx('', { tickformat: '$,.0f' }), xaxis: xDate() } };
      }, () => {
        const st = ocS('sthrp'), lt = ocS('lthrp'); if (!st.x.length) return ''; const H = he(), i = st.y.length - 1, sv = st.y[i], lv = lt.y[lt.y.length - 1], p = fin(state.live && state.live.price) ? state.live.price : at(BTCP, st.x[i]), q = p / sv;
        const days = (() => { let n = 0; for (let k = i; k >= 0; k--) { const pk = at(BTCP, st.x[k]); if (!fin(pk) || (pk < st.y[k]) !== (p < sv)) break; n++; } return n; })();
        const z = p < lv ? ['מתחת לעלות של הוותיקים', 'below veteran cost', '#2563eb'] : q < 1 ? ['קונים חדשים בהפסד', 'new buyers at a loss', '#16a34a'] : q < 1.3 ? ['מעל עלות הקונים החדשים', 'above new-buyer cost', '#ca8a04'] : ['רחוק מעל העלות', 'far above cost', '#f97316'];
        const u = (v) => '$' + Math.round(v).toLocaleString('en-US');
        return cyBox(z[2], u(sv), z[H ? 0 : 1], nm('עלות ממוצעת לפי סוג מחזיק', 'Average cost by holder type'), [
          H ? 'מה המדד מודד: הקו הכתום הוא מחיר הקנייה הממוצע של מי שמחזיק פחות מ-155 יום (קונים חדשים, STH). הקו הירוק הוא של המחזיקים הוותיקים (LTH). המחיר עכשיו (' + u(p) + ') הוא ' + pcS(q - 1) + ' מהעלות של הקונים החדשים (' + u(sv) + '), וכבר ' + days + ' ימים בצד הזה של הקו. העלות של הוותיקים: ' + u(lv) + '.' : 'What it measures: the orange line is the average purchase price of holders under 155 days (new buyers, STH). The green line is that of veteran holders (LTH). Price now (' + u(p) + ') is ' + pcS(q - 1) + ' from new-buyer cost (' + u(sv) + '), on this side of the line for ' + days + ' days. Veteran cost: ' + u(lv) + '.',
          H ? 'איך קוראים: בשוק שורי המחיר נשאר מעל הקו הכתום, והקו משמש תמיכה (תיקונים נעצרו עליו). בשוק דובי המחיר מתחתיו, והקו הופך להתנגדות: קונים חדשים שחוזרים לאפס מוכרים. ירידה עד הקו הירוק (עלות הוותיקים) הופיעה בתחתיות העמוקות של מחזורים.' : 'How to read it: in a bull market price stays above the orange line, which acts as support (corrections stopped there). In a bear market price is below it and the line turns into resistance: new buyers getting back to break-even sell. A fall to the green line (veteran cost) appeared at deep cycle lows.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (p < lv ? 'המחיר מתחת לעלות של הוותיקים: אזור נדיר של תחתיות עמוקות. היסטורית אזור קנייה לטווח ארוך.' : q < 1 ? 'המחיר מתחת לעלות של הקונים החדשים: מגמה דובית. הסימן לשינוי יהיה חזרה ויציבות מעל ' + u(sv) + '. התמיכה העמוקה היא עלות הוותיקים ב-' + u(lv) + '.' : q < 1.3 ? 'המחיר מעל עלות הקונים החדשים: מגמה שורית בריאה. כל עוד ' + u(sv) + ' מחזיק, תיקונים נקנים.' : 'המחיר רחוק מעל עלות הקונים החדשים: השוק מתוח, ותיקון חזרה לכיוון הקו הכתום סביר.') : (p < lv ? 'Price is below veteran cost: a rare deep-low zone. Historically a long-term buying zone.' : q < 1 ? 'Price is below new-buyer cost: a bearish trend. The sign of change is reclaiming and holding above ' + u(sv) + '. Deep support is veteran cost at ' + u(lv) + '.' : q < 1.3 ? 'Price is above new-buyer cost: a healthy bull trend. While ' + u(sv) + ' holds, dips get bought.' : 'Price is far above new-buyer cost: the market is stretched, and a pullback toward the orange line is likely.')),
          ocNote()]);
      }, { noAsset: true });

      // 7) price floors and ceilings (Cowen's "bottoming" models): realized, balanced, transfer, terminal, investor, true market mean
      const rpS = () => (d.RP && d.c.mvrv ? ser(d.c.mvrv, d.RP, toT('2011-01-01')) : { x: [], y: [] });
      const floorS = () => { const rp = rpS(), te = ocS('term'); const tr = { x: te.x, y: te.y.map((v) => v / 21) }; const bal = { x: te.x, y: te.x.map((tm, i) => { const r = at({ t0: d.c.mvrv.t0, v: d.RP }, tm); return fin(r) ? r - tr.y[i] : NaN; }) }; return { rp, te, tr, bal, inv: ocS('inv'), tmm: ocS('tmm') }; };
      add('onchain', 'floors', null);
      withBox('floors', () => {
        const F = floorS(); if (!F.te.x.length || !F.rp.x.length) return null; const from = F.te.x[0] - 400 * DAY, cut = (s) => ({ x: s.x.filter((t) => t >= from), y: s.y.filter((_, i) => s.x[i] >= from) });
        return { traces: [ln(nm('מחיר ביטקוין', 'Bitcoin price'), cut({ x: F.rp.x, y: F.rp.x.map((t) => at(BTCP, t)) }), '#111827', { w: 1.6, ht: '$%{y:,.0f}' }),
          ln(nm('מחיר טרמינלי (תקרה)', 'Terminal price (ceiling)'), F.te, '#dc2626', { w: 2, ht: '$%{y:,.0f}' }),
          ln(nm('ממוצע השוק האמיתי (True Market Mean)', 'True Market Mean'), F.tmm, '#f97316', { w: 1.8, ht: '$%{y:,.0f}' }),
          ln(nm('מחיר ממומש (Realized)', 'Realized price'), cut(F.rp), '#0d9488', { w: 2, ht: '$%{y:,.0f}' }),
          ln(nm('מחיר המשקיעים (Investor)', 'Investor price'), F.inv, '#7c3aed', { w: 1.6, dash: 'dot', ht: '$%{y:,.0f}' }),
          ln(nm('מחיר מאוזן (Balanced, רצפה)', 'Balanced price (floor)'), F.bal, '#16a34a', { w: 2.4, ht: '$%{y:,.0f}' })],
          layout: { legend: legendBelow, yaxis: logAx('', { tickformat: '$,.0f' }), xaxis: xDate() } };
      }, () => {
        const F = floorS(); if (!F.te.x.length || !F.rp.x.length) return ''; const H = he(), u = (v) => '$' + Math.round(v).toLocaleString('en-US'), last = (s) => s.y[s.y.length - 1];
        const p = fin(state.live && state.live.price) ? state.live.price : at(BTCP, F.te.x[F.te.x.length - 1]);
        const lv = [[nm('מחיר מאוזן', 'Balanced price'), last(F.bal)], [nm('מחיר המשקיעים', 'Investor price'), last(F.inv)], [nm('מחיר ממומש', 'Realized price'), last(F.rp)], [nm('ממוצע השוק האמיתי', 'True Market Mean'), last(F.tmm)], [nm('מחיר טרמינלי', 'Terminal price'), last(F.te)]].filter((x) => fin(x[1])).sort((a, b) => a[1] - b[1]);
        const below = lv.filter((x) => p < x[1]).map((x) => x[0]), bal = last(F.bal), rp = last(F.rp);
        const z = p < bal ? ['מתחת לרצפה המאוזנת', 'below the balanced floor', '#2563eb'] : p < rp ? ['בין המאוזן לממומש', 'between balanced and realized', '#16a34a'] : p < last(F.tmm) ? ['מעל הממומש', 'above realized', '#ca8a04'] : ['מעל ממוצע השוק', 'above the market mean', '#f97316'];
        return cyBox(z[2], u(p), z[H ? 0 : 1], nm('רצפות ותקרות מחיר', 'Price floors and ceilings'), [
          '<b>' + (H ? 'הרמות היום (מהנמוכה לגבוהה): ' : 'Levels today (low to high): ') + '</b>' + lv.map((x) => x[0] + ' <bdi dir="ltr">' + u(x[1]) + '</bdi> (' + pcS(p / x[1] - 1) + ')').join(' · '),
          H ? 'איך קוראים: המחיר המאוזן (Balanced) והמחיר הממומש (Realized) הם הרצפות ההיסטוריות. בכל שוק דובי קודם, התחתית נקבעה אחרי שהמחיר ירד מתחת לשניהם. המחיר הטרמינלי (Terminal) הוא התקרה שסימנה שיאים. המחיר של המשקיעים (Investor) הוא העלות של מי שקנה בשוק, בלי מטבעות של כורים, ובדרך כלל נמצא ליד הרצפות. ממוצע השוק האמיתי (True Market Mean) הוא "קו האמצע": מעליו המגמה בריאה.' : 'How to read it: the balanced and realized prices are the historical floors. In every past bear market the bottom came after price fell below both. The terminal price is the ceiling that marked tops. The investor price is the cost of those who bought in the market, without miners\' coins, and usually sits near the floors. The True Market Mean is the midline: above it the trend is healthy.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (p < bal ? 'המחיר מתחת למחיר המאוזן: זה אזור התחתיות העמוק ביותר בהיסטוריה של ביטקוין. היסטורית אזור קנייה לטווח ארוך מאוד, גם אם התחתית המדויקת לא ידועה.' : p < rp ? 'המחיר בין המחיר המאוזן למחיר הממומש: בדיוק "תהליך התחתית" שבו נקבעו שפלי 2015, 2018 ו-2022. שבירה מתחת ל-' + u(bal) + ' תהיה כניעה סופית; חזרה מעל ' + u(rp) + ' תהיה סימן ראשון להתאוששות.' : p < last(F.tmm) ? 'המחיר מעל הממומש אבל מתחת לממוצע השוק: התאוששות מוקדמת, עדיין לא מגמה עולה מאושרת.' : 'המחיר מעל ממוצע השוק האמיתי: מגמה בריאה. ככל שמתקרבים למחיר הטרמינלי, הסיכון גדל.') : (p < bal ? 'Price is below the balanced price: the deepest bottom zone in bitcoin\'s history. Historically a very long-term buying zone, even if the exact low is unknown.' : p < rp ? 'Price is between the balanced and realized prices: exactly the "bottoming process" where the 2015, 2018 and 2022 lows formed. A break below ' + u(bal) + ' would be final capitulation; reclaiming ' + u(rp) + ' the first sign of recovery.' : p < last(F.tmm) ? 'Price is above realized but below the market mean: an early recovery, not yet a confirmed uptrend.' : 'Price is above the True Market Mean: a healthy trend. The closer to the terminal price, the higher the risk.')),
          '~' + (H ? 'מקור: BGeometrics (מחיר טרמינלי, משקיעים, ממוצע שוק; 4 שנים אחרונות), CoinMetrics (מחיר ממומש). מחיר העברה = טרמינלי ÷ 21; מחיר מאוזן = ממומש − העברה (שיטת David Puell). מתעדכן פעם ביום.' : 'Source: BGeometrics (terminal, investor, market mean; last 4 years), CoinMetrics (realized). Transfer price = terminal ÷ 21; balanced = realized − transfer (David Puell\'s method). Updated daily.')]);
      }, { noAsset: true });

      // 8) realized loss (BGeometrics free): USD lost by coins sold below their cost, per day — capitulation spikes
      const rlS = () => { const s = ocS('rl', (v) => (fin(v) ? Math.abs(v) : NaN)); /* BGeometrics gives losses as negative numbers */ if (!s.x.length) return null; const m7 = ocMA(s, 7); return { x: s.x, y: s.y, m7: m7.y || m7 }; };
      window.__ocFn = { floorS, rlS, ocS }; // the home-page cards (floors / realized loss / ETF flows) read the same series as the charts
      add('onchain', 'rloss', null);
      withBox('rloss', () => {
        const R = rlS(); if (!R) return null; const X = R.x.map((t) => new Date(t * 1000));
        return { traces: [
          { type: 'bar', name: nm('הפסד ממומש ביום', 'Realized loss per day'), x: X, y: R.y, marker: { color: 'rgba(220,38,38,.35)' }, hovertemplate: '$%{y:,.0f}<extra></extra>' },
          { type: 'scatter', mode: 'lines', name: nm('ממוצע 7 ימים', '7-day average'), x: X, y: R.m7, line: { color: '#dc2626', width: 1.8 }, hovertemplate: '$%{y:,.0f}<extra></extra>' },
          Object.assign(ln(nm('מחיר ביטקוין', 'Bitcoin price'), { x: R.x, y: R.x.map((t) => at(BTCP, t)) }, '#111827', { w: 1.2, ht: '$%{y:,.0f}' }), { yaxis: 'y2' })],
          layout: { legend: legendBelow, bargap: 0, xaxis: xDate(), yaxis: { type: 'log', title: { text: nm('דולר ביום', 'USD per day') }, tickformat: '$.2s' }, yaxis2: { type: 'log', overlaying: 'y', side: 'right', tickformat: '$,.0f', showgrid: false } } };
      }, () => {
        const R = rlS(); if (!R) return ''; const H = he(), n = R.x.length, v7 = R.m7[n - 1], yr = R.m7.slice(Math.max(0, n - 365), n - 1).filter(fin).sort((a, b) => a - b), med = yr[yr.length >> 1], mult = v7 / med;
        let s30 = 0; for (let i = Math.max(0, n - 30); i < n; i++) if (fin(R.y[i])) s30 += R.y[i];
        const pk = R.m7.reduce((b, v, i) => (fin(v) && (b < 0 || v > R.m7[b]) ? i : b), -1), big = (v) => (v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + 'B' : '$' + Math.round(v / 1e6) + 'M');
        const z = mult >= 3 ? ['כניעה: הפסדים חריגים', 'capitulation: extreme losses', '#dc2626'] : mult >= 1.5 ? ['הפסדים גבוהים', 'elevated losses', '#f97316'] : mult < 0.7 ? ['הפסדים נמוכים', 'low losses', '#16a34a'] : ['הפסדים רגילים', 'normal losses', '#ca8a04'];
        return cyBox(z[2], '×' + mult.toFixed(1), z[H ? 0 : 1], nm('הפסד ממומש', 'Realized loss'), [
          H ? 'בשבוע האחרון מוכרים מימשו בממוצע ' + big(v7) + ' הפסד ביום: פי ' + mult.toFixed(1) + ' מהחציון של השנה. ב-30 הימים האחרונים: ' + big(s30) + '. השיא ב-4 השנים האחרונות: ' + big(R.m7[pk]) + ' ביום (' + new Date(R.x[pk] * 1000).toISOString().slice(0, 10) + ').'
            : 'Over the last week sellers locked in ' + big(v7) + ' of losses a day on average: ' + mult.toFixed(1) + '× the 1-year median. Last 30 days: ' + big(s30) + '. The 4-year peak: ' + big(R.m7[pk]) + ' a day (' + new Date(R.x[pk] * 1000).toISOString().slice(0, 10) + ').',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (mult >= 3 ? 'גל של מכירות בהפסד: מחזיקים נשברים ומוכרים מתחת למחיר שקנו. לפי כהן, תחתיות נבנות סביב גלי כניעה כאלה, אבל לרוב אחרי כמה גלים ולא אחרי הראשון.' : mult >= 1.5 ? 'ההפסדים גבוהים מהרגיל: לחץ מכירה, אבל עוד לא כניעה מלאה.' : 'אין גל מכירות בהפסד כרגע.')
            : (mult >= 3 ? 'A wave of selling at a loss: holders are breaking and selling below their cost. Per Cowen, lows form around such capitulation waves, but usually after several, not the first.' : mult >= 1.5 ? 'Losses are above normal: selling pressure, but not full capitulation yet.' : 'No wave of loss-selling right now.')),
          '~' + (H ? 'מקור: BGeometrics (הפסד ממומש, 4 שנים אחרונות), מתעדכן פעם ביום. השוואה לחציון השנתי של ממוצע 7 ימים.' : 'Source: BGeometrics (realized loss, last 4 years), daily. Compared with the 1-year median of the 7-day average.')]);
      }, { noAsset: true });

      // 9) spot bitcoin ETF flows (BGeometrics free): daily net flow and total BTC held by all US spot ETFs
      add('etf', 'etfflow', null);
      withBox('etfflow', () => {
        const f = ocS('etff'), tot = ocS('etft'); if (!f.x.length) return null;
        return { traces: [
          { type: 'bar', name: nm('זרימה יומית (BTC)', 'Daily flow (BTC)'), x: f.x.map((t) => new Date(t * 1000)), y: f.y, marker: { color: f.y.map((v) => (v >= 0 ? '#16a34a' : '#dc2626')) }, hovertemplate: '%{y:,.0f} BTC<extra></extra>' },
          Object.assign(ln(nm('סך הביטקוין בקרנות', 'Total BTC held'), tot, '#2563eb', { w: 1.8, ht: '%{y:,.0f} BTC' }), { yaxis: 'y2' })],
          layout: { legend: legendBelow, bargap: 0, xaxis: xDate(), yaxis: { title: { text: 'BTC' } }, yaxis2: { overlaying: 'y', side: 'right', showgrid: false, tickformat: ',.0f' } } };
      }, () => {
        const f = ocS('etff'), tot = ocS('etft'); if (!f.x.length) return ''; const H = he(), n = f.y.length, sum = (k) => f.y.slice(Math.max(0, n - k)).reduce((a, b) => a + b, 0);
        const d1 = f.y[n - 1], w = sum(5), m = sum(21), p = at(BTCP, f.x[n - 1]), T = tot.y[tot.y.length - 1];
        let streak = 0; for (let i = n - 1; i >= 0 && Math.sign(f.y[i]) === Math.sign(d1); i--) streak++;
        const b = (v) => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('en-US') + ' BTC', u = (v) => { if (!fin(p)) return ''; const a = Math.abs(v * p); return ' (' + (v >= 0 ? '+' : '−') + '$' + (a >= 1e9 ? (a / 1e9).toFixed(2) + 'B' : (a / 1e6).toFixed(0) + 'M') + ')'; };
        const col = m >= 0 ? '#16a34a' : '#dc2626';
        return cyBox(col, b(m), nm('זרימה בחודש האחרון', 'flow over the last month'), nm('תנועות כסף בקרנות ה-ETF', 'Spot ETF flows'), [
          H ? 'יום המסחר האחרון (' + new Date(f.x[n - 1] * 1000).toISOString().slice(0, 10) + '): ' + b(d1) + u(d1) + ', ' + streak + ' ימים ברצף של ' + (d1 >= 0 ? 'כניסות' : 'יציאות') + '. שבוע אחרון: ' + b(w) + u(w) + '. חודש אחרון: ' + b(m) + u(m) + '. סך הכל בקרנות: ' + (fin(T) ? Math.round(T).toLocaleString('en-US') + ' BTC' : '—') + '.'
            : 'Last trading day (' + new Date(f.x[n - 1] * 1000).toISOString().slice(0, 10) + '): ' + b(d1) + u(d1) + ', ' + streak + ' days in a row of ' + (d1 >= 0 ? 'inflows' : 'outflows') + '. Last week: ' + b(w) + u(w) + '. Last month: ' + b(m) + u(m) + '. Total held: ' + (fin(T) ? Math.round(T).toLocaleString('en-US') + ' BTC' : '—') + '.',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (m < 0 ? 'המוסדיים מוציאים כסף מהקרנות: לחץ מכירה. כהן מציין שיציאות מהקרנות בזמן ירידות מאריכות את התיקון; סימן לשיפור יהיה מעבר עקבי לכניסות.' : 'המוסדיים מכניסים כסף לקרנות: ביקוש שתומך במחיר.') : (m < 0 ? 'Institutions are taking money out of the funds: selling pressure. Cowen notes ETF outflows during declines extend the correction; a steady switch to inflows would be a sign of improvement.' : 'Institutions are putting money into the funds: demand that supports the price.')),
          '~' + (H ? 'מקור: BGeometrics (סך כל קרנות ה-ETF הספוט בארה"ב, בביטקוין), מתעדכן פעם ביום. "שבוע" = 5 ימי מסחר, "חודש" = 21.' : 'Source: BGeometrics (all US spot ETFs combined, in BTC), daily. "Week" = 5 trading days, "month" = 21.')]);
      }, { noAsset: true });

      // ---- on-chain asset switch (2026-12-02): BTC / ETH / SOL / BNB on every on-chain chart.
      // ETH: CoinMetrics community (eth_mvrv, eth_aa, eth_tx, eth_fee, eth_sply; realized price = price / MVRV).
      // All four: chain activity from DefiLlama (data/oc_chains.json: TVL, chain fees, DEX volume, stablecoins).
      // SOL and BNB have no free MVRV / realized-price / address data, so those charts show a note instead.
      if (!window.__ocChP) window.__ocChP = (async () => { for (const b of bases()) { try { const j = await window.BTC_BOOT.getJSON(b + 'oc_chains.json'); if (j && j.chains) return j; } catch (_) { /* next */ } } return null; })().then((j) => { window.__ocCh = j; if (j && /^#(c-chain|cat-onchain)/.test(location.hash)) route(); return j; });
      // (a chart opened before oc_chains.json arrives is redrawn by the route() above)
      const chS = (a, k) => { const c = window.__ocCh && window.__ocCh.chains && window.__ocCh.chains[a]; const r = c && c[k]; return r && r.length ? { x: r.map((p) => p[0]), y: r.map((p) => p[1]) } : { x: [], y: [] }; };
      const sE = (c) => (c ? ser(c, c.v, toT('2015-08-01')) : { x: [], y: [] });
      const ethPx = () => mkC(state.raw && state.raw.px_eth);
      const ethMV = () => d.c.eth_mvrv;
      const ethRP = () => { const m = ethMV(), p = ethPx(); if (!m || !p) return { x: [], y: [] }; return mapS(sE(m), (v, tm) => { const px = at(p, tm); return v > 0 && px > 0 ? px / v : NaN; }); };
      const ma = (s, n) => ({ x: s.x, y: sma(s.y, n) });
      const pxOf = (a, s) => { const c = a === 'BTC' ? BTCP : mkC(state.raw && state.raw[ASSETS[a].key]); return { x: s.x, y: s.x.map((tm) => at(c, tm)) }; };
      const pxT = (a, s) => ln(nm('מחיר ', 'Price of ') + a + nm(' (ציר ימני)', ' (right axis)'), pxOf(a, s), '#9ca3af', { w: 1.2, y2: true, ht: '$%{y:,.2f}' });
      const pxAx2 = () => y2({ type: 'log', title: { text: '' }, tickformat: '$,.0f' });
      const pctl = (arr, v) => { const a0 = arr.filter(fin); return a0.length ? a0.filter((x) => x <= v).length / a0.length : NaN; };
      const back = (s, days) => { const i = s.x.length - 1; if (i < 0) return NaN; const tm = s.x[i] - days * DAY; let j = i; while (j > 0 && s.x[j] > tm) j--; return s.y[j]; };
      const fmtBig = (v, usdP) => (!fin(v) ? '—' : (usdP ? '$' : '') + (Math.abs(v) >= 1e12 ? (v / 1e12).toFixed(2) + 'T' : Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v.toFixed(v < 10 ? 2 : 0)));
      // generic live box for an activity / valuation series: value, change, where it sits in its own history
      const ocBox = (a, title, s, o) => { if (!s.y.length) return ''; const H = he(), v = s.y[s.y.length - 1], v30 = back(s, 30), v365 = back(s, 365), p = pctl(s.y, v), mx = Math.max(...s.y.filter(fin));
        const z = p >= 0.85 ? ['גבוה מאוד', 'very high', '#dc2626'] : p >= 0.6 ? ['גבוה', 'high', '#f97316'] : p > 0.4 ? ['ביניים', 'middle', '#ca8a04'] : p > 0.15 ? ['נמוך', 'low', '#16a34a'] : ['נמוך מאוד', 'very low', '#2563eb'];
        const val = o.fmt ? o.fmt(v) : fmtBig(v, o.usd);
        return cyBox(z[2], val, z[H ? 0 : 1], title, [
          H ? 'היום: ' + val + '. לפני חודש: ' + (o.fmt ? o.fmt(v30) : fmtBig(v30, o.usd) + ' (' + pcS(v / v30 - 1) + ')') + ', לפני שנה: ' + (o.fmt ? o.fmt(v365) : fmtBig(v365, o.usd) + ' (' + pcS(v / v365 - 1) + ')') + '. הערך של היום גבוה מ-' + Math.round(p * 100) + '% מהימים מאז תחילת הנתונים' + (o.fmt ? ' (השיא: ' + o.fmt(mx) + ').' : ', והוא ' + pcS(v / mx - 1) + ' מהשיא.')
            : 'Today: ' + val + '. A month ago: ' + (o.fmt ? o.fmt(v30) : fmtBig(v30, o.usd) + ' (' + pcS(v / v30 - 1) + ')') + ', a year ago: ' + (o.fmt ? o.fmt(v365) : fmtBig(v365, o.usd) + ' (' + pcS(v / v365 - 1) + ')') + '. Today is higher than ' + Math.round(p * 100) + '% of days since the data starts' + (o.fmt ? ' (peak: ' + o.fmt(mx) + ').' : ', and ' + pcS(v / mx - 1) + ' from the peak.'),
          o.read ? (H ? o.read[0] : o.read[1]) : '',
          '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (o.concl ? o.concl(p, v / v365 - 1, H) : ''),
          '~' + (H ? 'מקור: ' + o.src + '. מתעדכן פעם ביום.' : 'Source: ' + o.src + '. Updated daily.')]); };
      const growthConcl = (what) => (p, yy, H) => H ? (yy > 0.25 ? what[0] + ' צומח בקצב מהיר (' + pcS(yy) + ' בשנה): יותר שימוש ויותר כסף ברשת, וזה תומך במחיר לאורך זמן.' : yy < -0.25 ? what[0] + ' מתכווץ (' + pcS(yy) + ' בשנה): פחות פעילות ופחות כסף ברשת. זה אופייני לשוק דובי, ולא תומך במחיר.' : what[0] + ' יציב יחסית לשנה שעברה (' + pcS(yy) + '). אין כאן איתות חזק לשום כיוון.')
        : (yy > 0.25 ? what[1] + ' is growing fast (' + pcS(yy) + ' a year): more use and more money on the network, supportive for price over time.' : yy < -0.25 ? what[1] + ' is shrinking (' + pcS(yy) + ' a year): less activity and less money on the network. Typical of a bear market and not supportive.' : what[1] + ' is roughly flat versus last year (' + pcS(yy) + '). No strong signal either way.');
      const LL = 'DefiLlama';
      // new chain-activity charts, for all four assets
      const CH = [
        ['chaintvl', 'tvl', ['כסף נעול ב-DeFi (TVL)', 'Value locked in DeFi (TVL)'], '#7c3aed', ['איך קוראים: TVL הוא סך הכסף שמופקד באפליקציות DeFi שרצות על הרשת (הלוואות, בורסות מבוזרות, סטייקינג). הוא עולה כשנכנס כסף חדש וגם כשמחיר המטבע עולה, ולכן הוא זז הרבה יחד עם המחיר.', 'How to read it: TVL is the total deposited in DeFi apps running on the network (lending, decentralised exchanges, staking). It rises with new money and also when the coin\'s price rises, so it moves a lot with price.'], ['הכסף ב-DeFi', 'DeFi money']],
        ['chainfees', 'fees', ['עמלות שהרשת גובה ביום', 'Fees paid to the network per day'], '#dc2626', ['איך קוראים: כמה דולרים המשתמשים שילמו ביום לרשת עצמה כדי לבצע פעולות. זה מדד ל"ביקוש אמיתי" לשטח בבלוקים: כשהרשת עמוסה ומבוקשת, העמלות קופצות. הקו הכהה הוא ממוצע 30 יום.', 'How to read it: how many dollars users paid per day to the network itself to get transactions done. It measures real demand for block space: when the network is busy and in demand, fees jump. The dark line is the 30-day average.'], ['הביקוש לרשת (עמלות)', 'Network demand (fees)'], 30],
        ['chaindex', 'dex', ['נפח מסחר בבורסות מבוזרות (DEX)', 'Decentralised exchange (DEX) volume'], '#0891b2', ['איך קוראים: כמה דולרים נסחרו ביום בבורסות מבוזרות שרצות על הרשת. נפח גבוה = פעילות ספקולטיבית ערה (לרוב בשלבים חמים של השוק). הקו הכהה הוא ממוצע 30 יום.', 'How to read it: how many dollars traded per day on decentralised exchanges running on the network. High volume = lively speculative activity (usually in hot market phases). The dark line is the 30-day average.'], ['המסחר ברשת', 'On-chain trading'], 30],
        ['chainstables', 'stables', ['סטייבלקוינים על הרשת', 'Stablecoins on the network'], '#16a34a', ['איך קוראים: כמה דולרים דיגיטליים (USDT, USDC ודומיהם) יושבים על הרשת. זה "כסף מזומן" שמוכן להיכנס לקריפטו: כשהוא גדל, יש יותר כוח קנייה זמין.', 'How to read it: how many digital dollars (USDT, USDC and the like) sit on the network. It is "cash" ready to enter crypto: when it grows, more buying power is available.'], ['כוח הקנייה הזמין (סטייבלקוינים)', 'Available buying power (stablecoins)']]];
      CH.forEach(([id, k, t, col, read, what, maN]) => {
        add('onchain', id, null);
        withBox(id, () => { const a = A(), s = chS(a, k); if (!s.x.length) return k === 'stables' && a === 'BTC' && window.__ocCh ? { traces: [{ type: 'scatter', mode: 'markers', x: [0], y: [0], marker: { opacity: 0 }, hoverinfo: 'skip', showlegend: false }], layout: { xaxis: { visible: false }, yaxis: { visible: false }, annotations: [{ xref: 'paper', yref: 'paper', x: 0.5, y: 0.5, showarrow: false, font: { size: 15, color: '#475569' }, text: nm('על רשת ביטקוין עצמה כמעט אין סטייבלקוינים, ולכן אין גרף ל-BTC.<br>בחרו ETH, SOL או BNB למעלה.', 'Bitcoin\'s own network holds almost no stablecoins, so there is no BTC chart.<br>Pick ETH, SOL or BNB above.') }] } } : null;
          const tr = maN ? [ln(t[he() ? 0 : 1] + nm(' (יומי)', ' (daily)'), s, col + '55', { w: 1, ht: '$%{y:,.3s}' }), ln(nm('ממוצע 30 יום', '30-day average'), ma(s, maN), col, { w: 2.2, ht: '$%{y:,.3s}' })] : [ln(t[he() ? 0 : 1], s, col, { w: 2, ht: '$%{y:,.3s}' })];
          return { traces: tr.concat([pxT(a, s)]), layout: { legend: legendBelow, yaxis: logAx('', { tickformat: '$.2s' }), yaxis2: pxAx2(), xaxis: xDate() } };
        }, () => { const a = A(), s0 = chS(a, k); if (!s0.x.length) return window.__ocCh ? '<div class="rk-now"><p class="muted">' + (he() ? 'ל-' + a + ' אין את הנתון הזה ב-DefiLlama' + (k === 'stables' && a === 'BTC' ? ': על רשת ביטקוין עצמה כמעט אין סטייבלקוינים (הם יושבים בעיקר על את\'ריום, טרון וסולנה).' : '.') : 'DefiLlama has no such data for ' + a + (k === 'stables' && a === 'BTC' ? ': bitcoin\'s own network holds almost no stablecoins (they live mainly on Ethereum, Tron and Solana).' : '.')) + '</p></div>' : ''; const s = maN ? { x: s0.x, y: sma(s0.y, maN) } : s0;
          return ocBox(a, t[he() ? 0 : 1] + (maN ? nm(' (ממוצע 30 יום)', ' (30-day average)') : ''), s, { usd: true, read, concl: growthConcl(what), src: LL }); });
      });

      // ETH versions of the existing bitcoin on-chain charts
      const CMS = 'CoinMetrics (community)';
      const ethOnly = (f) => (a) => (a === 'ETH' ? f() : null);
      const OCA = {
        realized: { fig: ethOnly(() => { const p = sE(ethPx()), rp = ethRP(); return { traces: [ln(nm('מחיר את\'ריום', 'Ethereum price'), p, '#111827', { w: 1.5, ht: '$%{y:,.0f}' }), ln('Realized Price', rp, '#0d9488', { w: 2.2, ht: '$%{y:,.0f}' })], layout: { legend: legendBelow, yaxis: logAx('', { tickformat: '$,.0f' }), xaxis: xDate() } }; }),
          box: () => { const rp = ethRP(); if (!rp.y.length) return ''; const H = he(), p = at(ethPx(), rp.x[rp.x.length - 1]), r = rp.y[rp.y.length - 1], q = p / r; const z = q < 1 ? ['מתחת לעלות', 'below cost', '#16a34a'] : q < 1.5 ? ['קרוב לעלות', 'near cost', '#ca8a04'] : q < 2.5 ? ['מעל העלות', 'above cost', '#f97316'] : ['רחוק מעל העלות', 'far above cost', '#dc2626'];
            return cyBox(z[2], '$' + Math.round(r).toLocaleString('en-US'), z[H ? 0 : 1], 'Realized Price (ETH)', [H ? 'ה-Realized Price הוא מחיר העלות הממוצע של כל האת\'ריום: המחיר שבו כל מטבע זז לאחרונה. היום הוא $' + Math.round(r).toLocaleString('en-US') + ', והמחיר ($' + Math.round(p).toLocaleString('en-US') + ') פי ' + fx(q, 2) + ' ממנו.' : 'Realized Price is the average cost basis of all ether: the price at which each coin last moved. Today it is $' + Math.round(r).toLocaleString('en-US') + ', and price ($' + Math.round(p).toLocaleString('en-US') + ') is ' + fx(q, 2) + 'x it.',
              '<b>' + (H ? 'מסקנה להמשך: ' : 'Conclusion: ') + '</b>' + (H ? (q < 1 ? 'המחיר מתחת לעלות הממוצעת של המחזיקים: רוב השוק בהפסד. היסטורית (2018, 2022) זה היה אזור תחתיות של את\'ריום.' : q < 1.5 ? 'המחיר קרוב לעלות הממוצעת: אזור זול יחסית בהיסטוריה של את\'ריום.' : 'המחיר גבוה משמעותית מהעלות הממוצעת: רוב המחזיקים ברווח, והסיכון למימוש גדל ככל שהפער גדל.') : (q < 1 ? 'Price is below holders\' average cost: most of the market is at a loss. Historically (2018, 2022) that was ether\'s bottom zone.' : q < 1.5 ? 'Price is near the average cost: a relatively cheap zone in ether\'s history.' : 'Price is well above the average cost: most holders are in profit, and profit-taking risk grows with the gap.')),
              '~' + (H ? 'מקור: ' + CMS + ' (MVRV), Realized Price = מחיר חלקי MVRV. מתעדכן פעם ביום.' : 'Source: ' + CMS + ' (MVRV); Realized Price = price / MVRV. Updated daily.')]); } },
        rcap: { fig: ethOnly(() => { const mc = sE(d.c.eth_cap), m = ethMV(); const rc = mapS(mc, (v, tm) => { const x = at(m, tm); return x > 0 ? v / x : NaN; }); return { traces: [ln(nm('שווי שוק', 'Market cap'), mc, '#111827', { w: 1.5, ht: '$%{y:,.3s}' }), ln(nm('שווי ממומש', 'Realized cap'), rc, '#0d9488', { w: 2.2, ht: '$%{y:,.3s}' })], layout: { legend: legendBelow, yaxis: logAx('', { tickformat: '$.2s' }), xaxis: xDate() } }; }),
          box: () => { const mc = sE(d.c.eth_cap), m = ethMV(); const rc = mapS(mc, (v, tm) => { const x = at(m, tm); return x > 0 ? v / x : NaN; }); return ocBox('ETH', nm('שווי ממומש של את\'ריום', 'Ethereum realized cap'), rc, { usd: true, read: ['איך קוראים: השווי הממומש הוא סך הכסף ש"נכנס" לאת\'ריום בפועל, לפי המחיר שבו כל מטבע זז לאחרונה. הוא זז לאט יותר משווי השוק. כששווי השוק מתחת לשווי הממומש, השוק כולו בהפסד.', 'How to read it: realized cap is the money that actually "entered" ether, by the price at which each coin last moved. It moves slower than market cap. When market cap is below realized cap, the whole market is at a loss.'], concl: growthConcl(['הכסף שהושקע באת\'ריום', 'Money invested in ether']), src: CMS }); } },
        mvrv: { fig: ethOnly(() => ({ traces: [ln('MVRV (ETH)', sE(ethMV()), '#7c3aed', { w: 2, ht: '%{y:.2f}' })], layout: { legend: legendBelow, yaxis: linAx(''), xaxis: xDate(), shapes: [hline(1, '#16a34a', 'dash'), hline(3, '#dc2626', 'dash')] } })),
          box: () => { const s = sE(ethMV()); return ocBox('ETH', 'MVRV (ETH)', s, { fmt: (v) => fx(v, 2), read: ['איך קוראים: MVRV = שווי השוק חלקי השווי הממומש. מתחת ל-1 (קו ירוק) = המחיר מתחת לעלות הממוצעת, שם היו התחתיות של את\'ריום. מעל 3 (קו אדום) = רוב המחזיקים ברווח גדול, שם היו שיאים (2017, 2021).', 'How to read it: MVRV = market cap / realized cap. Below 1 (green line) = price below the average cost, where ether\'s lows were. Above 3 (red line) = most holders in big profit, where tops were (2017, 2021).'], concl: (p, yy, H) => { const v = s.y[s.y.length - 1]; return H ? (v < 1 ? 'מתחת ל-1: אזור התחתיות ההיסטורי של את\'ריום.' : v < 1.5 ? 'קרוב ל-1: זול יחסית להיסטוריה.' : v < 3 ? 'באמצע: לא זול ולא קיצון.' : 'מעל 3: אזור של שיאים. זהירות.') : (v < 1 ? 'Below 1: ether\'s historical bottom zone.' : v < 1.5 ? 'Near 1: relatively cheap versus history.' : v < 3 ? 'Middle: neither cheap nor extreme.' : 'Above 3: top zone. Caution.'); }, src: CMS }); } },
        mvrvz: { fig: ethOnly(() => { const z = ethZ(); return { traces: [ln('MVRV Z-Score (ETH)', z, '#7c3aed', { w: 2, ht: '%{y:.2f}' })], layout: { legend: legendBelow, yaxis: linAx(''), xaxis: xDate(), shapes: [hline(0, '#16a34a', 'dash'), hline(5, '#dc2626', 'dash')] } }; }),
          box: () => { const z = ethZ(); return ocBox('ETH', 'MVRV Z-Score (ETH)', z, { fmt: (v) => fx(v, 2), read: ['איך קוראים: כמה סטיות תקן שווי השוק רחוק מהשווי הממומש. מתחת ל-0 (ירוק) = זול מאוד, אזור תחתיות. מעל 5 (אדום) = מחומם מאוד, אזור שיאים. הספים של את\'ריום נמוכים מאלה של ביטקוין (שם 7).', 'How to read it: how many standard deviations market cap is from realized cap. Below 0 (green) = very cheap, bottom zone. Above 5 (red) = very hot, top zone. Ether\'s thresholds are lower than bitcoin\'s (7 there).'], concl: (p, yy, H) => { const v = z.y[z.y.length - 1]; return H ? (v < 0 ? 'מתחת ל-0: אזור התחתיות ההיסטורי.' : v < 2 ? 'נמוך: לא מחומם.' : v < 5 ? 'מתחמם.' : 'מחומם מאוד: אזור של שיאים.') : (v < 0 ? 'Below 0: the historical bottom zone.' : v < 2 ? 'Low: not heated.' : v < 5 ? 'Warming.' : 'Very hot: top zone.'); }, src: CMS }); } },
        nupl: { fig: ethOnly(() => { const s = mapS(sE(ethMV()), (v) => (v > 0 ? 1 - 1 / v : NaN)); return { traces: [ln('NUPL (ETH)', s, '#111827', { w: 2, ht: '%{y:.2f}' })], layout: { legend: legendBelow, yaxis: linAx(''), xaxis: xDate(), shapes: [0, 0.25, 0.5, 0.75].map((y) => hline(y, '#94a3b8', 'dot')) } }; }),
          box: () => { const s = mapS(sE(ethMV()), (v) => (v > 0 ? 1 - 1 / v : NaN)); return ocBox('ETH', 'NUPL (ETH)', s, { fmt: (v) => fx(v, 2), read: ['איך קוראים: NUPL = החלק משווי השוק שהוא רווח לא ממומש. מתחת ל-0 = כניעה (השוק בהפסד), 0–0.25 = תקווה/פחד, 0.25–0.5 = אופטימיות, 0.5–0.75 = אמונה, מעל 0.75 = אופוריה.', 'How to read it: NUPL = the share of market cap that is unrealized profit. Below 0 = capitulation (market at a loss), 0–0.25 = hope/fear, 0.25–0.5 = optimism, 0.5–0.75 = belief, above 0.75 = euphoria.'], concl: (p, yy, H) => { const v = s.y[s.y.length - 1]; return H ? (v < 0 ? 'כניעה: רוב השוק בהפסד. היסטורית אזור קנייה של את\'ריום.' : v < 0.25 ? 'תקווה/פחד: זול יחסית.' : v < 0.5 ? 'אופטימיות.' : v < 0.75 ? 'אמונה: שוק שורי מתקדם.' : 'אופוריה: אזור שיאים.') : (v < 0 ? 'Capitulation: most of the market at a loss. Historically a buying zone for ether.' : v < 0.25 ? 'Hope/fear: relatively cheap.' : v < 0.5 ? 'Optimism.' : v < 0.75 ? 'Belief: a mature bull market.' : 'Euphoria: top zone.'); }, src: CMS }); } },
        mvrvbands: { fig: ethOnly(() => { const rp = ethRP(); return { traces: [ln(nm('מחיר את\'ריום', 'Ethereum price'), sE(ethPx()), '#111827', { w: 1.5, ht: '$%{y:,.0f}' })].concat([[1, '#16a34a', 'RP ×1'], [2, '#ca8a04', 'RP ×2'], [3, '#dc2626', 'RP ×3']].map(([k, c, n]) => ln(n, { x: rp.x, y: rp.y.map((v) => v * k) }, c, { w: 1.6, dash: k === 1 ? null : 'dash', ht: '$%{y:,.0f}' }))), layout: { legend: legendBelow, yaxis: logAx('', { tickformat: '$,.0f' }), xaxis: xDate() } }; }),
          box: () => OCA.realized.box() },
        ntx: { fig: ethOnly(() => { const s = sE(d.c.eth_tx); return { traces: [ln(nm('טרנזקציות ביום', 'Transactions / day'), s, '#2563eb55', { w: 1 }), ln(nm('ממוצע 30 יום', '30-day average'), ma(s, 30), '#1d4ed8', { w: 2.2 }), pxT('ETH', s)], layout: { legend: legendBelow, yaxis: linAx('', { tickformat: '.2s' }), yaxis2: pxAx2(), xaxis: xDate() } }; }),
          box: () => { const s = sE(d.c.eth_tx); return ocBox('ETH', nm('טרנזקציות ביום (ממוצע 30 יום)', 'Transactions per day (30-day average)'), { x: s.x, y: sma(s.y, 30) }, { read: ['איך קוראים: כמה טרנזקציות נרשמות ברשת את\'ריום ביום. יותר טרנזקציות = יותר שימוש. שימו לב: הרבה מהפעילות עברה לרשתות שכבה 2 (Arbitrum, Base ועוד), ולכן המספר ברשת הראשית לא מספר את כל הסיפור.', 'How to read it: how many transactions the Ethereum network records per day. More transactions = more use. Note: much activity moved to layer-2 networks (Arbitrum, Base and others), so the main-chain count does not tell the whole story.'], concl: growthConcl(['השימוש ברשת', 'Network use']), src: CMS }); } },
        addresses: { fig: ethOnly(() => { const s = sE(d.c.eth_aa); return { traces: [ln(nm('כתובות פעילות', 'Active addresses'), s, '#0d948855', { w: 1 }), ln(nm('ממוצע 30 יום', '30-day average'), ma(s, 30), '#0f766e', { w: 2.2 }), pxT('ETH', s)], layout: { legend: legendBelow, yaxis: linAx('', { tickformat: '.2s' }), yaxis2: pxAx2(), xaxis: xDate() } }; }),
          box: () => { const s = sE(d.c.eth_aa); return ocBox('ETH', nm('כתובות פעילות (ממוצע 30 יום)', 'Active addresses (30-day average)'), { x: s.x, y: sma(s.y, 30) }, { read: ['איך קוראים: כמה כתובות שונות שלחו או קיבלו את\'ריום ביום. זה קירוב למספר המשתמשים הפעילים. עלייה מתמשכת = הרשת צומחת.', 'How to read it: how many different addresses sent or received ether per day. An approximation of active users. A sustained rise = the network is growing.'], concl: growthConcl(['מספר המשתמשים', 'The user count']), src: CMS }); } },
        costtx: { fig: ethOnly(() => { const s = ethFeeUsd(); return { traces: [ln(nm('עמלות ביום (דולר)', 'Fees per day (USD)'), s, '#dc262655', { w: 1, ht: '$%{y:,.3s}' }), ln(nm('ממוצע 30 יום', '30-day average'), ma(s, 30), '#b91c1c', { w: 2.2, ht: '$%{y:,.3s}' }), pxT('ETH', s)], layout: { legend: legendBelow, yaxis: logAx('', { tickformat: '$.2s' }), yaxis2: pxAx2(), xaxis: xDate() } }; }),
          box: () => { const s = ethFeeUsd(); return ocBox('ETH', nm('עמלות ביום (ממוצע 30 יום)', 'Fees per day (30-day average)'), { x: s.x, y: sma(s.y, 30) }, { usd: true, read: ['איך קוראים: כמה דולרים שילמו המשתמשים ביום כעמלות לרשת את\'ריום. בגרסת את\'ריום הגרף מציג את סך העמלות ביום (ולא עלות לטרנזקציה). חלק מהעמלות נשרף, ולכן עמלות גבוהות מקטינות את ההיצע.', 'How to read it: how many dollars users paid per day in fees to the Ethereum network. For ether the chart shows total daily fees (not cost per transaction). Part of the fees is burned, so high fees shrink supply.'], concl: growthConcl(['הביקוש לרשת (עמלות)', 'Network demand (fees)']), src: CMS }); } },
      };
      const ethZ = () => { const mc = sE(d.c.eth_cap), m = ethMV(); const x = [], y = []; let n = 0, s1 = 0, s2 = 0; mc.x.forEach((tm, i) => { const v = mc.y[i], k = at(m, tm); n++; s1 += v; s2 += v * v; if (k > 0 && n > 30) { const sd = Math.sqrt(Math.max(0, s2 / n - (s1 / n) ** 2)); if (sd > 0) { x.push(tm); y.push((v - v / k) / sd); } } }); return { x, y }; };
      const ethFeeUsd = () => { const f = d.c.eth_fee, p = ethPx(); if (!f || !p) return { x: [], y: [] }; return mapS(sE(f), (v, tm) => { const px = at(p, tm); return v > 0 && px > 0 ? v * px : NaN; }); };
      const CH_IDS = CH.map((c) => c[0]);
      const ocAlt = (id, a) => a === 'BTC' || CH_IDS.includes(id) || (a === 'ETH' && OCA[id]);
      window.__ocAltTitle = (id) => { if (!L.find((x) => x.id === id && x.cat === 'onchain')) return null; const a = A(); return a !== 'BTC' && ocAlt(id, a) ? a : null; };
      const availList = (a) => L.filter((x) => x.cat === 'onchain' && ocAlt(x.id, a)).map((x) => '<a href="#c-' + x.id + '">' + rkE(pick((TX[x.id] || {}).t) || x.id) + '</a>').join(' · ');
      const rkE = (s0) => String(s0).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      L.filter((x) => x.cat === 'onchain').forEach((s) => {
        if (s.__ocW) return; s.__ocW = true;
        if (CH_IDS.includes(s.id)) return; // chain-activity charts already follow the asset switch (withBox)
        const isBox = ['supplyprofit', 'cddoc', 'rhodl', 'hodlwaves', 'sopr', 'sthrp', 'floors', 'rloss'].includes(s.id);
        const altFig = OCA[s.id] ? figure(() => OCA[s.id].fig(A())) : null;
        const orig = s.build;
        s.build = (box, ...rest) => {
          if (state.thumbMode) return orig(box, ...rest);
          const a = A(), head = el('div', 'oc-head'); head.dir = he() ? 'rtl' : 'ltr'; head.innerHTML = chips(s.id).replace(/<span class="muted">[^<]*<\/span>/, '');
          if (a === 'BTC') { const r = orig(box, ...rest); let n = 0; const put = () => { if (box.parentElement) { if (!box.parentElement.querySelector(':scope > .oc-head')) box.parentElement.insertBefore(head, box); } else if (n++ < 60) requestAnimationFrame(put); }; put(); return r; }
          if (a === 'ETH' && altFig) { const top = el('div', 'rk-wrap'); let h = ''; try { h = OCA[s.id].box(); } catch (_) { h = ''; } top.innerHTML = head.outerHTML + h; box.append(top); const plot = el('div', 'ef-plot'); box.append(plot); return altFig(plot) || { html: true }; }
          const H = he(), msg = el('div', 'rk-wrap');
          msg.innerHTML = head.outerHTML + '<div class="rk-now" dir="' + (H ? 'rtl' : 'ltr') + '"><div class="rk-t"><h4>' + (H ? 'המדד הזה לא זמין ל-' + a : 'This metric is not available for ' + a) + '</h4><p>' + (H ? (a === 'ETH' ? 'זה מדד שנבנה במיוחד לרשת של ביטקוין (למשל לפי גיל המטבעות, הכורים או מבנה ה-UTXO), ואין לו מקבילה חינמית לאת\'ריום.' : 'ל-' + a + ' אין מקור חינמי לנתוני און-צ\'יין כמו MVRV, Realized Price או כתובות פעילות (CoinMetrics החינמי לא מכסה אותו). יש לו כן נתוני פעילות של הרשת מ-DefiLlama.') : (a === 'ETH' ? 'This metric is built specifically for bitcoin\'s network (e.g. coin age, miners or the UTXO model) and has no free equivalent for Ethereum.' : a + ' has no free source for on-chain data such as MVRV, realized price or active addresses (the free CoinMetrics tier does not cover it). It does have network-activity data from DefiLlama.')) + '</p><p><b>' + (H ? 'גרפים שזמינים ל-' + a + ': ' : 'Charts available for ' + a + ': ') + '</b>' + availList(a) + '</p><p class="muted">' + (H ? 'בחרו BTC למעלה כדי לראות את הגרף הזה לביטקוין.' : 'Pick BTC above to see this chart for bitcoin.') + '</p></div></div>';
          box.append(msg); return { html: true };
        };
        if (isBox) { /* withBox charts draw their own box; the head above them carries the chips */ }
      });
      // 5) correlation with bitcoin: daily-return correlation and beta of bitcoin against other assets over 30 / 90 / 365 days
      const CORR = [['spx', 'S&P 500', ['מדד S&P 500', 'S&P 500'], ['מדד 500 החברות הגדולות בארה"ב', 'the 500 largest US companies']], ['ndx', 'Nasdaq 100', ['נאסד"ק 100', 'Nasdaq 100'], ['מניות הטכנולוגיה הגדולות', 'the big tech stocks']],
        ['gold', 'Gold', ['זהב', 'Gold'], ['הנכס המסורתי של "מקלט"', 'the traditional safe haven']], ['dxy', 'DXY', ['מדד הדולר', 'US dollar index'], ['חוזק הדולר מול מטבעות אחרים', 'the dollar\'s strength against other currencies']],
        ['tnx', 'US 10Y yield', ['תשואת אג"ח 10 שנים', '10Y Treasury yield'], ['הריבית בשוק על הלוואה לממשלת ארה"ב ל-10 שנים', 'the market rate on 10-year US government debt']], ['oil', 'WTI Oil', ['נפט', 'Oil'], ['מחיר חבית נפט', 'the price of a barrel of oil']],
        ['vix', 'VIX', ['מדד הפחד VIX', 'VIX fear index'], ['הפחד בוול סטריט (תנודתיות צפויה של המניות)', 'fear on Wall Street (expected stock volatility)']], ['eth_cap', 'Ethereum', ['את\'ריום', 'Ethereum'], ['המטבע השני בגודלו', 'the second-largest coin']]];
      const corrNow = (key, W, endT) => {
        const c = key === 'btc' ? BTCP : d.c[key]; if (!c) return { r: NaN, beta: NaN }; const a = [], b = []; let tm = endT, n = 0, guard = 0;
        while (n < W && guard < W * 2) { guard++; const t1 = tm, t0 = tm - DAY; tm -= DAY; const x1 = at(c, t1), x0 = at(c, t0), p1 = at(PA, t1), p0 = at(PA, t0);
          if (fin(x1) && fin(x0) && fin(p1) && fin(p0) && x0 > 0 && p0 > 0 && x1 !== x0) { a.push(Math.log(x1 / x0)); b.push(Math.log(p1 / p0)); n++; } }
        if (n < W * 0.6) return { r: NaN, beta: NaN }; const ma = a.reduce((s0, v) => s0 + v, 0) / n, mb = b.reduce((s0, v) => s0 + v, 0) / n;
        let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
        return { r: sab / Math.sqrt(saa * sbb), beta: sab / saa };
      };
      // wording always says "with bitcoin" / "opposite to bitcoin"
      const cWord = (r, H) => (!fin(r) ? '—' : Math.abs(r) < 0.15 ? (H ? 'לא קשור לביטקוין' : 'unrelated to bitcoin')
        : (H ? (r > 0 ? 'זז יחד עם ביטקוין' : 'זז הפוך לביטקוין') : (r > 0 ? 'moves with bitcoin' : 'moves opposite to bitcoin')) + ' (' + (Math.abs(r) < 0.35 ? (H ? 'חלש' : 'weak') : Math.abs(r) < 0.6 ? (H ? 'בינוני' : 'moderate') : (H ? 'חזק' : 'strong')) + ')');
      const cCol = (r) => (!fin(r) ? '#94a3b8' : r >= 0.6 ? '#15803d' : r >= 0.35 ? '#16a34a' : r >= 0.15 ? '#84cc16' : r > -0.15 ? '#94a3b8' : r > -0.35 ? '#f97316' : '#dc2626');
      const betaTxt = (r, H) => { if (!fin(r.beta) || Math.abs(r.r90) < 0.15) return H ? 'אין דפוס קבוע' : 'no steady pattern';
        const up = r.beta > 0; return (H ? 'כש' + r.n + ' עולה 1%, ביטקוין ' + (up ? 'עלה' : 'ירד') + ' בממוצע ' + Math.abs(r.beta).toFixed(2) + '%' : 'When ' + r.n + ' rises 1%, bitcoin ' + (up ? 'rose' : 'fell') + ' ' + Math.abs(r.beta).toFixed(2) + '% on average'); };
      const corrRows = () => { const H = he(), eT = tAt(PA, lastI());
        const list = A() === 'BTC' ? CORR : CORR.filter((r) => !(A() === 'ETH' && r[0] === 'eth_cap')).concat([['btc', 'BTC', ['BTC', 'BTC'], ['המטבע הגדול בשוק', 'the largest coin']]]);
        return list.map(([k, en, nmx, what]) => { const a = corrNow(k, 30, eT), b = corrNow(k, 90, eT), c3 = corrNow(k, 365, eT), p = corrNow(k, 90, eT - 90 * DAY);
          return { k, en, n: nmx[H ? 0 : 1], what: what[H ? 0 : 1], r30: a.r, r90: b.r, r365: c3.r, r90p: p.r, beta: b.beta }; }).filter((r) => fin(r.r90)); };
      add('cycles', 'corrtable', null);
      {
        const s = L.find((x) => x.id === 'corrtable');
        if (s) { delete s.html;
          const swapFig = (f) => { if (!f) return f; (f.traces || []).forEach((tr) => { tr.name = swapN(tr.name); if (tr.customdata) tr.customdata = tr.customdata.map((x) => (typeof x === 'string' ? swapN(x) : x)); }); ((f.layout || {}).annotations || []).forEach((a) => { a.text = swapN(a.text); }); return f; };
          const chart = figure(() => swapFig((() => { useA(); const rows = corrRows().slice().sort((a, b) => a.r90 - b.r90), H = he();
            return { xNum: true, traces: [
              { type: 'bar', orientation: 'h', name: nm('קשר לביטקוין, 90 יום', 'Link to bitcoin, 90 days'), y: rows.map((r) => r.n + '  ' + (r.r90 >= 0 ? '+' : '') + r.r90.toFixed(2)), x: rows.map((r) => r.r90), marker: { color: rows.map((r) => cCol(r.r90)) },
                customdata: rows.map((r) => cWord(r.r90, H)), hovertemplate: '%{y}: %{x:.2f}<br>%{customdata}<extra></extra>' },
              { type: 'scatter', mode: 'markers', name: nm('30 יום', '30 days'), y: rows.map((r) => r.n + '  ' + (r.r90 >= 0 ? '+' : '') + r.r90.toFixed(2)), x: rows.map((r) => r.r30), marker: { symbol: 'diamond', size: 9, color: '#111827' }, hovertemplate: '30d: %{x:.2f}<extra></extra>' },
              { type: 'scatter', mode: 'markers', name: nm('365 יום', '365 days'), y: rows.map((r) => r.n + '  ' + (r.r90 >= 0 ? '+' : '') + r.r90.toFixed(2)), x: rows.map((r) => r.r365), marker: { symbol: 'circle-open', size: 10, color: '#475569', line: { width: 2 } }, hovertemplate: '365d: %{x:.2f}<extra></extra>' }],
              margin: { l: 175, r: 30, b: 90 }, layout: { legend: Object.assign({}, legendBelow, { y: -0.2 }), xaxis: { type: 'linear', range: [-1.05, 1.05], zeroline: true, zerolinewidth: 2, zerolinecolor: '#334155', tickvals: [-1, -0.6, -0.35, 0, 0.35, 0.6, 1] }, yaxis: { type: 'category', automargin: true }, bargap: 0.35,
                annotations: [{ xref: 'paper', yref: 'paper', x: 0, y: -0.1, xanchor: 'left', showarrow: false, text: '<b>' + nm('← זז הפוך לביטקוין', '← moves opposite to bitcoin') + '</b>', font: { color: '#dc2626', size: 12 } },
                  { xref: 'paper', yref: 'paper', x: 1, y: -0.1, xanchor: 'right', showarrow: false, text: '<b>' + nm('זז יחד עם ביטקוין →', 'moves with bitcoin →') + '</b>', font: { color: '#15803d', size: 12 } }] } }; })()));
          s.build = (box) => {
            useA(); const H = he(), rows = corrRows();
            if (state.thumbMode) { box.innerHTML = '<div class="rk-mini">' + rows.map((r) => '<span style="background:' + cCol(r.r90) + '">' + cE(r.en) + ' ' + fx(r.r90, 2) + '</span>').join('') + '</div>'; return { html: true }; }
            const out = rows.filter((r) => r.k !== 'eth_cap' && r.k !== 'btc'), top = out.slice().sort((a, b) => Math.abs(b.r90) - Math.abs(a.r90))[0], ethR = rows.find((r) => r.k === 'eth_cap' || r.k === 'btc');
            const withB = out.filter((r) => r.r90 >= 0.35).map((r) => r.n), oppB = out.filter((r) => r.r90 <= -0.35).map((r) => r.n), none = out.filter((r) => Math.abs(r.r90) < 0.15).map((r) => r.n);
            const chg = out.filter((r) => Math.abs(r.r30 - r.r90) >= 0.2).map((r) => H ? r.n + ': ב-30 הימים האחרונים ' + fx(r.r30, 2) + ' מול ' + fx(r.r90, 2) + ' ב-90 יום (' + (Math.abs(r.r30) > Math.abs(r.r90) ? 'הקשר מתחזק' : 'הקשר נחלש') + ')' : r.n + ': last 30 days ' + fx(r.r30, 2) + ' vs ' + fx(r.r90, 2) + ' over 90 days (' + (Math.abs(r.r30) > Math.abs(r.r90) ? 'strengthening' : 'weakening') + ')');
            let html = cyBox(cCol(top ? top.r90 : NaN), top ? fx(top.r90, 2) : '—', top ? top.n : '', nm('הקשר של נכסים אחרים לביטקוין', 'How other assets move with bitcoin'), [
              H ? 'הטבלה והגרף עונים על שאלה אחת: <b>כשנכס X עולה או יורד ביום מסוים, מה ביטקוין נוטה לעשות באותו יום?</b> מספר חיובי = הם זזים באותו כיוון. מספר שלילי = הם זזים בכיוונים הפוכים. קרוב ל-0 = אין קשר.'
                : 'The table and chart answer one question: <b>when asset X rises or falls on a day, what does bitcoin tend to do that day?</b> Positive = same direction. Negative = opposite directions. Near 0 = no link.',
              H ? '<b>עכשיו (90 יום):</b> ' + (withB.length ? 'זזים יחד עם ביטקוין: ' + withB.join(', ') + '. ' : '') + (oppB.length ? 'זזים הפוך לביטקוין: ' + oppB.join(', ') + '. ' : '') + (none.length ? 'כמעט לא קשורים: ' + none.join(', ') + '. ' : '') + (top ? 'הקשר החזק ביותר מחוץ לקריפטו: ' + top.n + ' (' + fx(top.r90, 2) + '). ' + betaTxt(top, true) + '.' : '') + (ethR ? ' ' + (ethR.k === 'btc' ? 'BTC' : 'את\'ריום') + ' זז כמעט צמוד לביטקוין (' + fx(ethR.r90, 2) + '), כרגיל.' : '')
                : '<b>Now (90 days):</b> ' + (withB.length ? 'Moving with bitcoin: ' + withB.join(', ') + '. ' : '') + (oppB.length ? 'Moving opposite to bitcoin: ' + oppB.join(', ') + '. ' : '') + (none.length ? 'Barely related: ' + none.join(', ') + '. ' : '') + (top ? 'Strongest link outside crypto: ' + top.n + ' (' + fx(top.r90, 2) + '). ' + betaTxt(top, false) + '.' : '') + (ethR ? ' ' + (ethR.k === 'btc' ? 'BTC' : 'Ethereum') + ' moves almost in lockstep (' + fx(ethR.r90, 2) + '), as usual.' : ''),
              chg.length ? (H ? '<b>מה השתנה לאחרונה:</b> ' : '<b>Recent change:</b> ') + chg.join('; ') + '.' : '',
              '<b>' + (H ? 'מה זה אומר בפועל: ' : 'What it means in practice: ') + '</b>' + (H ? 'אם ביטקוין זז יחד עם המניות, ירידה חדה בוול סטריט או דו"ח מאקרו רע צפויים לגרור גם אותו. אם הוא זז הפוך ל-VIX, יום של פחד בשווקים הוא יום רע לביטקוין. אם הוא זז יחד עם זהב, הוא מתנהג כ"מקלט". קשר שמתחזק בחודש האחרון חשוב יותר מהממוצע השנתי.'
                : 'If bitcoin moves with stocks, a Wall Street sell-off or a bad macro report is likely to drag it too. If it moves opposite to VIX, a fearful day in markets is a bad day for bitcoin. If it moves with gold, it acts as a "safe haven". A link that strengthened over the last month matters more than the yearly average.')]);
            html += '<div class="ef-plot cr-plot"></div>';
            html += '<div class="rk-table" dir="' + (H ? 'rtl' : 'ltr') + '"><table><thead><tr><th>' + (H ? 'נכס' : 'Asset') + '</th><th>' + (H ? 'קשר לביטקוין<br>30 יום' : 'Link to bitcoin<br>30 days') + '</th><th>' + (H ? 'קשר לביטקוין<br>90 יום' : 'Link to bitcoin<br>90 days') + '</th><th>' + (H ? 'קשר לביטקוין<br>שנה' : 'Link to bitcoin<br>1 year') + '</th><th>' + (H ? '90 יום,<br>לפני 3 חודשים' : '90 days,<br>3 months ago') + '</th><th>' + (H ? 'פירוש' : 'Reading') + '</th><th>' + (H ? 'בפועל (90 יום)' : 'In practice (90 days)') + '</th></tr></thead><tbody>';
            const pill = (r) => '<span class="rk-pill" style="background:' + cCol(r) + '"><bdi dir="ltr">' + fx(r, 2) + '</bdi></span>';
            rows.forEach((r) => {
              const tp = '<h5>' + cE(r.n) + (H ? ' · <span dir="ltr">' + cE(r.en) + '</span>' : '') + '</h5><p class="muted">' + cE(r.what) + '</p><p><b>' + cWord(r.r90, H) + '</b> ' + (H ? 'ב-90 הימים האחרונים (' + fx(r.r90, 2) + ').' : 'over the last 90 days (' + fx(r.r90, 2) + ').') + '</p><p>' +
                (H ? (r.r90 >= 0.15 ? 'בימים ש' + r.n + ' עלה, ביטקוין נטה לעלות גם; בימים שירד, ביטקוין נטה לרדת גם.' : r.r90 <= -0.15 ? 'בימים ש' + r.n + ' עלה, ביטקוין נטה לרדת; בימים שירד, ביטקוין נטה לעלות.' : 'התנועות היומיות של ' + r.n + ' לא אומרות כמעט כלום על ביטקוין כרגע.')
                  : (r.r90 >= 0.15 ? 'On days ' + r.n + ' rose, bitcoin tended to rise too; on days it fell, bitcoin tended to fall too.' : r.r90 <= -0.15 ? 'On days ' + r.n + ' rose, bitcoin tended to fall; on days it fell, bitcoin tended to rise.' : 'Daily moves of ' + r.n + ' say almost nothing about bitcoin right now.')) + ' ' + betaTxt(r, H) + '.</p><p class="muted">' +
                (H ? '30 יום ' + fx(r.r30, 2) + ' · שנה ' + fx(r.r365, 2) + ' · לפני 3 חודשים ' + fx(r.r90p, 2) : '30d ' + fx(r.r30, 2) + ' · 1y ' + fx(r.r365, 2) + ' · 3 months ago ' + fx(r.r90p, 2)) + '</p>';
              html += '<tr' + window.__tipAttr(tp) + '><td><b>' + cE(r.n) + '</b>' + (H ? '<small class="mx-en" dir="ltr">' + cE(r.en) + '</small>' : '') + '</td><td>' + pill(r.r30) + '</td><td>' + pill(r.r90) + '</td><td>' + pill(r.r365) + '</td><td><bdi dir="ltr">' + fx(r.r90p, 2) + '</bdi></td><td>' + cWord(r.r90, H) + '</td><td class="muted">' + betaTxt(r, H) + '</td></tr>';
            });
            html += '</tbody></table></div><div class="rk-legend" dir="' + (H ? 'rtl' : 'ltr') + '"><b>' + (H ? 'מקרא: ' : 'Legend: ') + '</b>' +
              (H ? '<span>כל מספר = עד כמה הנכס זז יחד עם ביטקוין, מ-‎-1 (תמיד הפוך) דרך 0 (אין קשר) עד ‎+1 (תמיד יחד). מחושב מהשינויים היומיים.</span><span><i style="background:#15803d"></i>יחד, חזק (0.6+) <i style="background:#16a34a"></i>יחד, בינוני <i style="background:#84cc16"></i>יחד, חלש <i style="background:#94a3b8"></i>לא קשור <i style="background:#f97316"></i>הפוך, חלש <i style="background:#dc2626"></i>הפוך, בינוני-חזק</span><span>"בפועל" = כמה ביטקוין זז בממוצע כשהנכס זז 1% (בטא)</span><span class="muted">בגרף: עמודה = 90 יום, יהלום שחור = 30 יום, עיגול = שנה. העבירו את העכבר על שורה להסבר.</span>'
                : '<span>Each number = how much the asset moves with bitcoin, from -1 (always opposite) through 0 (no link) to +1 (always together). From daily changes.</span><span><i style="background:#15803d"></i>with, strong (0.6+) <i style="background:#16a34a"></i>with, moderate <i style="background:#84cc16"></i>with, weak <i style="background:#94a3b8"></i>unrelated <i style="background:#f97316"></i>opposite, weak <i style="background:#dc2626"></i>opposite, moderate-strong</span><span>"In practice" = how much bitcoin moved on average when the asset moved 1% (beta)</span><span class="muted">In the chart: bar = 90 days, black diamond = 30 days, ring = 1 year. Hover a row for an explanation.</span>') + '</div>';
            box.innerHTML = chips('corrtable') + swapN(html); window.__rowTips(box);
            return chart(box.querySelector('.cr-plot'));
          }; }
      }
    }
    ov('halvingprog', () => {
      const H4 = HALVINGS[3], base4 = at(P, H4); if (!(base4 > 0)) return null;
      const cols = ['#c084fc', '#00F294', '#00BFFF', 'orange'];
      const tr = HALVINGS.map((h, j) => {
        const b = at(P, h); const x = [], y = [], cd = [];
        for (let k = 1; k <= 1402; k++) { const tm = h + k * DAY; if (tm > end) break; const v = at(P, tm); if (fin(v)) { x.push(k); y.push(v / b * base4); cd.push([isoD(tm), usdFull(v)]); } }
        const yr = new Date(h * 1000).getUTCFullYear();
        return { type: 'scatter', mode: 'lines', name: nm('מחזור ', 'Cycle ') + yr, x, y, customdata: cd, line: { color: cols[j] },
          hovertemplate: nm('מחזור ', 'Cycle ') + yr + ' · %{customdata[0]}<br>' + nm('יום ', 'Day ') + '%{x} · ' + nm('מנורמל ', 'scaled ') + '$%{y:,.0f} · ' + nm('בפועל ', 'actual ') + '%{customdata[1]}<extra></extra>' };
      });
      return { xNum: true, xTitle: nm('ימים אחרי ההאלווינג', 'Days After Halving'), traces: tr,
        layout: { legend: { x: 0.98, y: 0.1 }, yaxis: { type: 'log', title: { text: nm('מחיר (מנורמל להאלווינג 2024)', 'Price (Scaled to 2024 Halving)') }, tickformat: ',.0f', dtick: 'D2', side: 'right', showgrid: false, zeroline: false },
          xaxis: { type: 'linear', title: { text: nm('ימים אחרי ההאלווינג', 'Days After Halving') }, nticks: 16, showgrid: false, zeroline: false } } };
    });

    // ----- priced in BTC / macro -----
    ov('btcgold', () => {
      const G = d.c.gold; if (!G) return null;
      const oz = mapS(sp(P), (p, tm) => p / at(G, tm));
      return { traces: [ln(nm('מחיר ביטקוין באונקיות זהב', 'BTC Price in Ounces of Gold'), oz, '#f2a900', { w: 2, ht: '%{y:,.2f} oz' }),
        ln(nm('מחיר ביטקוין בגרמי זהב', 'BTC Price in Grams of Gold'), mapS(oz, (v) => v * 31.1035), '#ffffff', { w: 2, y2: true, hide: true, ht: '%{y:,.2f} g' })],
      layout: { legend: { x: 0.98, y: 0.1 }, yaxis: { type: 'log', side: 'right', title: { text: nm('ביטקוין באונקיות זהב', 'Bitcoin Price in Gold (Ounces)') }, tickformat: ',.2f', dtick: 1 },
        yaxis2: { type: 'log', side: 'left', overlaying: 'y', showgrid: false, title: { text: nm('ביטקוין בגרמי זהב', 'BTC Price in Grams of Gold') }, tickformat: ',.2f', dtick: 1 }, xaxis: xDate() }, margin: { l: 90, r: 90 } };
    });
    ov('spxbtc', () => {
      const S5 = d.c.spx; if (!S5) return null;
      const s = rawS('spx', toT('2011-01-03'));
      return { traces: [ln(nm('S&P 500 בביטקוין', 'S&P 500 Priced in BTC'), mapS(s, (v, tm) => v / at(P, tm)), '#00F294', { w: 2, ht: '%{y:.6f} BTC' }),
        ln(nm('S&P 500 סגירה', 'S&P 500 Close'), s, '#FFD700', { w: 2, y2: true, hide: true, ht: '$%{y:,.2f} USD' }),
        ln(nm('ביטקוין סגירה', 'BTC Close'), mapS(s, (v, tm) => at(P, tm)), '#f2a900', { w: 2, y2: true, ht: '$%{y:,.2f} USD' })],
      layout: { legend: { x: 0.98, y: 0.5 }, yaxis: logAx('S&P 500/BTC', { tickformat: ',.3f', nticks: 5 }), yaxis2: y2({ type: 'log', title: { text: nm('שווי בדולר', 'USD Value') }, tickformat: ',.0f' }),
        xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('mstrbtc', () => {
      const MS = d.c.mstr; if (!MS) return null;
      const from = toT('2020-01-02'), s = rawS('mstr', from);
      return { traces: [ln(nm('צמד MSTR/BTC', 'MSTR/BTC Pair'), mapS(s, (v, tm) => v / at(P, tm)), '#00F294', { w: 2, ht: '%{y:.6f} BTC' }),
        ln(nm('MSTR סגירה', 'MSTR Close'), s, '#FFD700', { w: 2, y2: true, hide: true, ht: '$%{y:,.2f} USD' }),
        ln(nm('ביטקוין סגירה', 'BTC Close'), mapS(s, (v, tm) => at(P, tm)), '#f2a900', { w: 2, y2: true, hide: true, ht: '$%{y:,.2f} USD' })],
      layout: { legend: { x: 0.98, y: 0.08 }, yaxis: linAx('MSTR/BTC', { tickformat: ',.4f', nticks: 5 }), yaxis2: y2({ type: 'log', title: { text: nm('שווי בדולר', 'USD Value') }, tickformat: ',.0f' }),
        xaxis: xDate({ title: { text: nm('יום', 'Day') } }), shapes: [vline(toT('2020-07-28'), 'rgba(255,0,0,0.5)', 'solid', 2)],
        annotations: [{ x: '2020-07-28', y: 0.8, xref: 'x', yref: 'paper', text: nm('רכישת הביטקוין הראשונה: 2020-07-28', 'First bitcoin purchase: 2020-07-28'), xanchor: 'left' }] } };
    });
    ov('dxy', () => {
      const X = d.c.dxy; if (!X) return null;
      const xs = rawS('dxy', F12);
      return { traces: [ln('BTC', mapS(xs, (v, tm) => at(P, tm)), '#f2a900', { y2: true, ht: priceHT }), ln('DXY', xs, '#00F294', { ht: '%{y:,.2f}' })],
        layout: { legend: { x: 0.98, y: 0.08 }, yaxis: { type: 'log', title: { text: nm('DXY סגירה', 'DXY Close') }, tickformat: ',.0f', nticks: 5 },
          yaxis2: y2({ type: 'log', title: { text: nm('ביטקוין סגירה', 'BTC Close') }, tickformat: ',.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    }, { defRange: null });
    ov('corrspx', () => {
      const S5 = d.c.spx; if (!S5) return null;
      const from = toT('2011-03-15');
      const sx = rawS('spx', from);
      return { traces: [ln(nm('מחיר ביטקוין', 'BTC Price'), mapS(sx, (v, tm) => at(P, tm)), '#f2a900', { w: 2, ht: priceHT }), ln('S&P 500', sx, '#00B4D8', { w: 2, y2: true, ht: '%{y:,.0f}' }),
        ln(nm('מתאם 50 יום', '50d Correlation'), corrSeries('spx', 50), '#00F294', { y3: true, ht: '%{y:.2f}' }), ln(nm('מתאם 200 יום', '200d Correlation'), corrSeries('spx', 200), '#89CFF0', { w: 2, y3: true, hide: true, ht: '%{y:.2f}' })],
      layout: { hoversubplots: 'axis', legend: Object.assign({}, legendBelow, { y: -0.08 }),
        yaxis: { type: 'log', tickformat: ',.0f', nticks: 8, showgrid: false, domain: [0.3, 1] },
        yaxis2: { type: 'log', tickformat: ',.0f', nticks: 6, showgrid: false, side: 'right', overlaying: 'y', domain: [0.3, 1] },
        yaxis3: { range: [-1.2, 1.2], tickvals: [-1, -0.5, 0, 0.5, 1], showgrid: false, zeroline: true, zerolinewidth: 1, domain: [0, 0.22], type: 'linear' },
        xaxis: xDate({ showgrid: false, anchor: 'y3' }), shapes: [hline(0, '#ffffff', 'dot', 'y3')] } };
    });
    ov('tnx', () => {
      const T = d.c.tnx; if (!T) return null;
      const ts = rawS('tnx', F11), r4 = mapS(ts, (v, tm) => { const p0 = at(P, tm - 1461 * DAY), p1 = at(P, tm); return p0 > 0 && p1 > 0 ? (Math.pow(p1 / p0, 1 / 4) - 1) * 100 : NaN; });
      return { traces: [ln(nm('תשואת אג"ח 10 שנים (%)', 'Bonds Return (10yr) (%)'), ts, '#00F294', { w: 2, ht: '%{y:,.2f} %' }), ln(nm('מחיר ביטקוין', 'Bitcoin Price'), mapS(ts, (v, tm) => at(P, tm)), '#FFD700', { w: 2, y2: true, ht: '$%{y:,.2f} USD' }),
        ln(nm('תשואה שנתית 4 שנים (%, ביטקוין)', '4yr Return (%, BTC)'), r4, '#f2a900', { w: 2, hide: true, ht: '%{y:,.1f} %' })],
        layout: { legend: { x: 0.95, y: 0.05 }, yaxis: { type: 'log', title: { text: nm('תשואת אג"ח ממשלתי ארה"ב 10 שנים (%)', 'Yield on US Treasury Bonds (10yr) (%)') }, tickformat: '.1f', nticks: 11 },
          yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f', nticks: 11 }), xaxis: xDate({ title: { text: nm('שנה', 'Year') }, tickformat: '%Y', dtick: 'M12' }) } };
    }, { defRange: null });
    ov('vix', () => {
      const V = d.c.vix; if (!V) return null;
      const vs = rawS('vix', F11);
      return { traces: [ln('VIX', vs, '#00F294', { w: 2, ht: '%{y:,.2f}' }), ln(nm('מחיר ביטקוין', 'Bitcoin Price'), mapS(vs, (v, tm) => at(P, tm)), '#f2a900', { w: 2, y2: true, ht: '$%{y:,.2f} USD' })],
        layout: { legend: { x: 0.95, y: 0.45 }, yaxis: linAx('VIX', { tickformat: ',.0f', nticks: 11 }), yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f', nticks: 11 }), xaxis: xDate() } };
    }, { defRange: null });

    // ===== Bitbo audit 2026-12-01: charts rebuilt to Bitbo's layout and formulas =====
    ov('powerlaw', () => {
      // charts.bitbo.io/long-term-power-law: log-log, x = days since 2009-01-01, lines to 2040
      const x0 = 731, x1 = Math.round(ltplDay(toT('2040-01-01'))), xs = [];
      for (let x = x0; x <= x1; x++) xs.push(x);
      const tAtDay = (x) => Date.UTC(2009, 0, 1) / 1000 + (x - 1) * DAY;
      const pr = sp(P, F11), line = (k) => xs.map((x) => ltpl(k, tAtDay(x)));
      const years = [2011, 2012, 2013, 2014, 2015, 2016, 2018, 2020, 2022, 2025, 2030, 2035, 2040];
      const cd = xs.map((x) => isoD(tAtDay(x)));
      const L2 = (name, y, c) => ({ type: 'scatter', mode: 'lines', name, x: xs, y, customdata: cd, line: { color: c, width: 2 }, hovertemplate: '%{customdata}: $%{y:,.2f}<extra>' + name + '</extra>' });
      return { xNum: true, traces: [
        { type: 'scatter', mode: 'lines', name: nm('מחיר סוף יום', 'Price end of day'), x: pr.x.map(ltplDay), y: pr.y, customdata: pr.x.map(isoD), line: { color: 'orange', width: 1.6 }, hovertemplate: '%{customdata}: $%{y:,.2f}<extra></extra>' },
        L2(nm('התנגדות', 'Resistance'), line('res'), 'purple'), L2(nm('קו רגרסיה', 'Linear regression fit'), line('fit'), 'green'), L2(nm('תמיכה', 'Support'), line('sup'), 'red')],
      layout: { legend: { x: 0.02, y: 0.98 }, yaxis: { type: 'log', title: { text: USD_T }, tickformat: ',.0f', range: [-1.151, 7.452] },
        xaxis: { type: 'log', title: { text: nm('שנה', 'Year') }, range: [Math.log10(731), Math.log10(x1)], tickvals: years.map((y) => ltplDay(toT(y + '-01-01'))), ticktext: years.map(String) } } };
    });
    ov('ndx', () => {
      // charts.bitbo.io/nasdaq-btc: NASDAQ Composite priced in BTC, trading days only
      const s = rawS('ndx', toT('2011-01-03')); if (!s.x.length) return null;
      const btc = mapS(s, (v, tm) => at(P, tm));
      return { traces: [ln(nm('נאסד"ק COMP בביטקוין', 'NASDAQ COMP Priced in BTC'), mapS(s, (v, tm) => v / at(P, tm)), '#00F294', { w: 2, ht: '%{y:,.4f} BTC' }),
        ln(nm('נאסד"ק COMP סגירה', 'NASDAQ COMP Close'), s, '#FFD700', { w: 2, y2: true, hide: true, ht: '$%{y:,.2f} USD' }),
        ln(nm('ביטקוין סגירה', 'BTC Close'), btc, '#f2a900', { w: 2, y2: true, ht: '$%{y:,.2f} USD' })],
      layout: { legend: { x: 0.98, y: 0.5 }, yaxis: logAx('COMP/BTC', { tickformat: ',.3f', nticks: 5 }), yaxis2: y2({ type: 'log', title: { text: nm('שווי בדולר', 'USD Value') }, tickformat: ',.0f' }),
        xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });
    ov('difficulty', () => {
      // charts.bitbo.io/mining-difficulty: % change per adjustment (bars), difficulty line, price (hidden); ~4-year window
      const r = rawS('difficulty', toT('2011-01-01')); if (r.x.length < 3) return null;
      const ex = [], ey = [], ch = [];
      r.y.forEach((v, i) => { if (!i || Math.abs(v / ey[ey.length - 1] - 1) > 0.001) { ex.push(r.x[i]); ey.push(v); ch.push(ey.length > 1 ? v / ey[ey.length - 2] - 1 : 0); } }); // one point per adjustment (daily data has tiny float noise)
      return { traces: [
        { type: 'bar', name: nm('שינוי בקושי %', 'Difficulty % change'), x: ex, y: ch, marker: { color: ch.map((v) => (v >= 0 ? '#00c853' : '#ff3d3d')) }, hovertemplate: '%{y:.2%}<extra></extra>' },
        ln(nm('קושי', 'Difficulty'), { x: ex, y: ey }, '#f2a900', { w: 2, y2: true, ht: '%{y:,.4s}', extra: { line: { color: '#f2a900', width: 2, shape: 'hv' } } }),
        ln(nm('מחיר', 'Price'), sp(P, toT('2011-01-01')), '#00F294', { hide: true, ht: priceHT, extra: { yaxis: 'y3' } })],
      layout: { bargap: 0.1, legend: { x: 0.02, y: 0.98 },
        yaxis: { type: 'linear', domain: [0, 0.2], tickformat: '.0%', title: { text: nm('שינוי בקושי', 'Difficulty change') }, zeroline: true },
        yaxis2: { type: 'linear', domain: [0.3, 1], side: 'right', anchor: 'x', tickformat: ',.3s', title: { text: nm('קושי', 'Difficulty') } },
        yaxis3: { type: 'log', domain: [0.3, 1], overlaying: 'y2', side: 'left', showgrid: false, tickformat: ',.0f', title: { text: PRICE_T } },
        xaxis: xDate() } };
    }, { defRange: '4Y' });
    ov('revenue', () => {
      // charts.bitbo.io/miner-monthly-revenue: monthly miner revenue (USD millions) and BTC mined that month
      const R = d.c.miners_revenue, S = d.c.supply; if (!R || !S) return null;
      const mx = [], rv = [], mined = [];
      for (let y = 2011, m = 0; ; m++) {
        if (m === 12) { m = 0; y++; } const a = Date.UTC(y, m, 1) / 1000, b = Date.UTC(y, m + 1, 1) / 1000; if (a > end) break;
        let s = 0; for (let tm = a; tm < b && tm <= end; tm += DAY) { const x = at(R, tm); if (fin(x)) s += x; }
        if (s > 0) { mx.push(a); rv.push(s / 1e6); mined.push(at(S, Math.min(b - DAY, lastT(S))) - at(S, a - DAY)); }
      }
      return { traces: [ln(nm('הכנסות (מיליוני דולר)', 'Million Revenue (USD)'), { x: mx, y: rv }, '#dda304', { w: 2, ht: '$%{y:,.2f}M' }),
        ln(nm('ביטקוין שנכרו', 'Mined BTC'), { x: mx, y: mined }, '#0ffcf0', { w: 2, y2: true, ht: '%{y:,.0f} BTC' })],
      layout: { legend: { x: 0.02, y: 0.98 }, yaxis: logAx(nm('הכנסות (מיליוני דולר)', 'Million Revenue (USD)'), { tickformat: ',.2f' }),
        yaxis2: y2({ type: 'linear', title: { text: nm('ביטקוין שנכרו', 'Mined BTC') }, tickformat: ',.0f' }), xaxis: xDate({ title: { text: nm('יום', 'Day') } }) } };
    });

    // ===== Look Into Bitcoin set (2026-12-01): indicators that site has and we did not =====
    const JET = [[0, 'rgb(150,0,90)'], [0.125, 'rgb(0,0,200)'], [0.25, 'rgb(0,25,255)'], [0.375, 'rgb(0,152,255)'], [0.5, 'rgb(44,255,150)'], [0.625, 'rgb(151,255,0)'], [0.75, 'rgb(255,234,0)'], [0.875, 'rgb(255,111,0)'], [1, 'rgb(255,0,0)']];
    add('ma', 'heat200', null);
    ov('heat200', () => {
      // lookintobitcoin.com/charts/200-week-moving-average-heatmap: weekly price dots coloured by the % monthly increase of the 200-week MA
      const w = expAvg(1400), x = [], y = [], c = [];
      for (let i = 30; i < P.v.length; i += 7) { const tm = tAt(P, i); if (tm < F12) continue; const g = (w[i] / w[i - 30] - 1) * 100; if (fin(g)) { x.push(tm); y.push(P.v[i]); c.push(g); } }
      return { traces: [
        { type: 'scatter', mode: 'markers', name: nm('מחיר', 'Price'), x, y, customdata: c, hovertemplate: '$%{y:,.0f} · ' + nm('גידול חודשי בממוצע 200 שבועות: ', '200WMA monthly increase: ') + '%{customdata:.1f}%<extra></extra>',
          marker: { size: 6, color: c, colorscale: JET, cmin: 0, cmax: 16, colorbar: { title: { text: nm('% גידול חודשי בממוצע 200 שבועות', '% Monthly Increase of 200WMA'), side: 'right' }, thickness: 14 } } },
        ln(nm('ממוצע 200 שבועות', '200 Week Moving Average'), ser(P, w, F12), '#6a1b9a', { w: 2, ht: priceHT })],
      layout: { legend: legendBelow, yaxis: logAx(USD_T, { tickformat: ',.0f' }), xaxis: xDate() } };
    });
    add('ma', 'pitopbottom', null);
    ov('pitopbottom', () => {
      // lookintobitcoin.com/charts/pi-cycle-top-bottom-indicator: both Pi Cycle pairs on one chart
      const s111 = d.sma111, s350 = d.sma350.map((x) => x * 2), e150 = d.ema150 = d.ema150 || ema(P.v, 150), s471 = (d.sma471 = d.sma471 || sma(P.v, 471)).map((x) => x * 0.745);
      const tops = [], bots = [];
      for (let i = 1; i < P.v.length; i++) { if (tAt(P, i) < F12) continue; if (s111[i - 1] < s350[i - 1] && s111[i] >= s350[i]) tops.push(i); if (e150[i - 1] > s471[i - 1] && e150[i] <= s471[i]) bots.push(i); }
      const mk = (idx, name, color, sym) => ({ type: 'scatter', mode: 'markers', name, x: idx.map((i) => tAt(P, i)), y: idx.map((i) => P.v[i]), marker: { color, size: 12, symbol: sym, line: { color: '#000', width: 1 } }, hovertemplate: name + ' %{x|%Y-%m-%d} $%{y:,.0f}<extra></extra>' });
      return { traces: [ln(PRICE_T, sp(P, F12), '#000000', { w: 1.4, ht: priceHT }), ln('111DMA', ser(P, s111, F12), '#f2a900', { ht: priceHT }), ln('350DMA x2', ser(P, s350, F12), '#228B22', { ht: priceHT }),
        ln('150EMA', ser(P, e150, F12), '#00BFFF', { ht: priceHT }), ln('471DMA x0.745', ser(P, s471, F12), '#F43030', { ht: priceHT }),
        mk(tops, 'Pi Top', '#F43030', 'triangle-down'), mk(bots, 'Pi Bottom', '#228B22', 'triangle-up')],
      layout: { legend: legendBelow, yaxis: logAx(PRICE_T, { tickformat: ',.0f' }), xaxis: xDate() } };
    });
    add('price', 'yearhl', null);
    ov('yearhl', () => {
      // lookintobitcoin.com/charts/bitcoin-yearly-highs-lows: the highest and lowest daily close of every year
      const hi = { x: [], y: [] }, lo = { x: [], y: [] };
      for (let yr = 2011; yr <= new Date(end * 1000).getUTCFullYear(); yr++) {
        let bh = -1, bl = Infinity, th = 0, tl = 0;
        for (let tm = Date.UTC(yr, 0, 1) / 1000; tm < Date.UTC(yr + 1, 0, 1) / 1000 && tm <= end; tm += DAY) { const v = at(P, tm); if (v > bh) { bh = v; th = tm; } if (v > 0 && v < bl) { bl = v; tl = tm; } }
        if (bh > 0) { hi.x.push(th); hi.y.push(bh); lo.x.push(tl); lo.y.push(bl); }
      }
      const mk = (s, name, color, sym, pos) => ({ type: 'scatter', mode: 'markers+text', name, x: s.x, y: s.y, text: s.y.map((v) => '$' + (v >= 1000 ? (v / 1000).toFixed(v >= 1e4 ? 0 : 1) + 'k' : v.toFixed(v < 10 ? 2 : 0))), textposition: pos, textfont: { size: 11, color },
        marker: { color, size: 9, symbol: sym }, hovertemplate: name + ' %{x|%Y-%m-%d}: $%{y:,.2f}<extra></extra>' });
      return { traces: [ln(PRICE_T, sp(P, F11), '#7d7d7d', { w: 1.2, ht: priceHT }), mk(hi, nm('שיא שנתי', 'Yearly high'), '#F43030', 'triangle-down', 'top center'), mk(lo, nm('שפל שנתי', 'Yearly low'), '#228B22', 'triangle-up', 'bottom center'),
        ln(nm('קו השפלים', 'Lows line'), lo, '#228B22', { w: 1, dash: 'dot', ht: priceHT })],
      layout: { legend: legendBelow, yaxis: logAx(USD_T, { tickformat: ',.0f' }), xaxis: xDate() } };
    });
    add('price', 'profdays', null);
    ov('profdays', () => {
      // lookintobitcoin.com/charts/bitcoin-profitable-days: share of all earlier days whose close was below that day's price
      const v = P.v, out = new Array(v.length).fill(NaN), sorted = [];
      for (let i = 0; i < v.length; i++) { const x = v[i]; if (!(x > 0)) continue; let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] < x) lo = m + 1; else hi = m; } if (sorted.length > 30) out[i] = lo / sorted.length * 100; sorted.splice(lo, 0, x); }
      const pr = ser(P, out, F11), now = out[out.length - 1];
      return { traces: [ln(nm('ימים רווחיים %', 'Profitable days %'), pr, '#228B22', { w: 2, ht: '%{y:.1f}%' }), ln(PRICE_T, sp(P, F11), '#000000', { w: 1.2, y2: true, ht: priceHT })],
        layout: { legend: legendBelow, yaxis: linAx(nm('ימים רווחיים (%)', 'Profitable days (%)'), { range: [0, 100], ticksuffix: '%' }), yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f' }), xaxis: xDate(),
          annotations: [{ x: 0.02, y: 0.06, xref: 'paper', yref: 'paper', xanchor: 'left', text: '<b>' + (fin(now) ? now.toFixed(1) : '—') + '%</b> ' + nm('מימי ההיסטוריה היה רווחי לקנות', 'of all days were profitable to buy'), font: { size: 15 } }] } };
    });
    add('macro', 'gliq', null);
    ov('gliq', () => {
      // lookintobitcoin.com/charts/global-liquidity: broad money of the US, euro area, China, Japan and the UK in USD (FRED / OECD)
      const C = d.c, US = C.us_m2; if (!US) return null;
      const units = (c) => (c && c.v.some((x) => x > 1e7) ? 1 : 1e9);
      const comp = [['US', US, 1e9, () => 1, '#1f77b4'], [nm('גוש האירו', 'Euro area'), C.m2_ez, units(C.m2_ez), (tm) => at(C.fx_usd_eur, tm), '#2ca02c'],
        [nm('סין', 'China'), C.m2_cn, units(C.m2_cn), (tm) => 1 / at(C.fx_cny_usd, tm), '#d62728'], [nm('יפן', 'Japan'), C.m2_jp, units(C.m2_jp), (tm) => 1 / at(C.fx_jpy_usd, tm), '#9467bd'],
        [nm('בריטניה', 'UK'), C.m2_gb, units(C.m2_gb), (tm) => at(C.fx_usd_gbp, tm), '#8c564b']].filter((c) => c[1]);
      const x = [], last = lastT(US); for (let yr = 2011, m = 0; ; m++) { if (m === 12) { m = 0; yr++; } const tm = Date.UTC(yr, m, 1) / 1000; if (tm > end || tm > last) break; x.push(tm); } // through the latest published US month
      const parts = comp.map(([name, c, u, fx, col]) => ({ name, col, y: x.map((tm) => { const v = at(c, Math.min(tm, lastT(c))), f = fx(tm); return fin(v) && fin(f) ? v * u * f / 1e12 : NaN; }) }));
      const tot = x.map((_, i) => parts.reduce((a, p) => a + (fin(p.y[i]) ? p.y[i] : 0), 0));
      return { traces: [ln(nm('נזילות גלובלית (M2, טריליון $)', 'Global M2 (USD trillions)'), { x, y: tot }, '#000000', { w: 2.2, ht: '$%{y:,.1f}T' })]
        .concat(parts.map((p) => ln(p.name, { x, y: p.y }, p.col, { hide: true, ht: '$%{y:,.2f}T' })), [ln(PRICE_T, sp(P, F11), '#f2a900', { y2: true, ht: priceHT })]),
      layout: { legend: legendBelow, yaxis: linAx(nm('טריליון דולר', 'USD trillions'), { tickprefix: '$', ticksuffix: 'T', tickformat: ',.0f' }), yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f' }), xaxis: xDate() } };
    });
    add('mining', 'blocksday', null);
    ov('blocksday', () => {
      // lookintobitcoin.com/charts/bitcoin-blocks-mined: blocks found per day (new coins / block subsidy of that day)
      const S = d.c.supply; if (!S) return null;
      const b = S.v.map((x, i) => { if (!i) return NaN; const tm = tAt(S, i), era = HALV_ALL.filter((h) => h <= tm).length, sub = 50 / Math.pow(2, era); const n = (x - S.v[i - 1]) / sub; return n > 0 && n < 400 ? n : NaN; });
      return { traces: [ln(nm('בלוקים ביום', 'Blocks per day'), ser(S, b, F11), 'rgba(242,169,0,0.45)', { w: 1, ht: '%{y:.0f}' }), ln(nm('ממוצע 30 יום', '30-day average'), ser(S, sma(b, 30), F11), '#f2a900', { w: 2, ht: '%{y:.1f}' })],
        layout: { legend: legendBelow, yaxis: linAx(nm('בלוקים', 'Blocks'), { tickformat: ',.0f' }), xaxis: xDate(), shapes: [hline(144, '#555', 'dot')] } };
    });
    add('mining', 'hpvol', null);
    ov('hpvol', () => {
      // lookintobitcoin.com/charts/bitcoin-hash-price-volatility: 30-day annualised volatility of hash price
      const R = d.c.miners_revenue, H = d.c.hash_rate; if (!R || !H) return null;
      const hp = R.v.map((x, i) => { const h = at(H, tAt(R, i)); return h > 0 ? x / (h / 1000) : NaN; });
      const lr = hp.map((x, i) => (i && x > 0 && hp[i - 1] > 0 ? Math.log(x / hp[i - 1]) : NaN)), vol = rollStd(lr, 30).map((x) => x * Math.sqrt(365) * 100);
      return { traces: [ln(nm('תנודתיות Hash Price (30 יום, שנתי)', 'Hash price volatility (30d, annualised)'), ser(R, vol, F12), '#F43030', { w: 1.6, ht: '%{y:.0f}%' }),
        ln('Hash price', ser(R, hp, F12), '#228B22', { hide: true, y2: true, ht: '$%{y:,.2f}' })],
      layout: { legend: legendBelow, yaxis: linAx(nm('תנודתיות (%)', 'Volatility (%)'), { ticksuffix: '%', tickformat: ',.0f' }), yaxis2: y2({ type: 'log', title: { text: '$/PH/s' }, tickformat: ',.2f' }), xaxis: xDate() } };
    });
    add('onchain', 'adrbal', null);
    ov('adrbal', () => {
      const A = d.c.adr_bal; if (!A) return null;
      return { traces: [ln(nm('כתובות עם יתרה', 'Addresses with balance'), sp(A, F11), '#1f77b4', { w: 2, ht: '%{y:,.0f}' }), ln(PRICE_T, sp(P, F11), '#f2a900', { y2: true, ht: priceHT })],
        layout: { legend: legendBelow, yaxis: linAx(nm('כתובות', 'Addresses'), { tickformat: ',.3s' }), yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: ',.0f' }), xaxis: xDate() } };
    });

    // ===== Glassnode-style set (2026-12-01): exchange balance and market cap / thermocap =====
    add('onchain', 'exbal', null);
    ov('exbal', () => {
      const E = d.c.ex_bal; if (!E) return null; const from = Math.max(E.t0, F11);
      return { traces: [ln(nm('יתרה בבורסות (BTC)', 'Balance on Exchanges [BTC]'), sp(E, from), '#f7931a', { w: 2, ht: '%{y:,.0f} BTC' }), ln(nm('מחיר [USD]', 'Price [USD]'), sp(P, from), '#7a7a7a', { w: 1.2, y2: true, ht: priceHT })],
        layout: { legend: { x: 0.99, xanchor: 'right', y: 1.06, orientation: 'h' }, yaxis: linAx('BTC', { tickformat: ',.3s', side: 'left' }), yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: '$,.0f' }), xaxis: xDate() } };
    });
    add('onchain', 'mcapthermo', null);
    ov('mcapthermo', () => {
      // Glassnode "Market Cap to Thermocap Ratio": market cap / cumulative miner revenue (thermocap)
      if (!d.thermo || !d.c.market_cap) return null; const R = d.c.miners_revenue;
      const r = d.thermo.map((th, i) => at(d.c.market_cap, tAt(R, i)) / th);
      return { traces: [ln(nm('שווי שוק / תרמוקאפ', 'Market Cap to Thermocap Ratio'), ser(R, r, F11), '#f7931a', { w: 2, ht: '%{y:.2f}' }), ln(nm('מחיר [USD]', 'Price [USD]'), sp(P, F11), '#7a7a7a', { w: 1.2, y2: true, ht: priceHT })],
        layout: { legend: { x: 0.99, xanchor: 'right', y: 1.06, orientation: 'h' }, yaxis: logAx(nm('יחס', 'Ratio'), { side: 'left', tickformat: ',.1f' }), yaxis2: y2({ type: 'log', title: { text: PRICE_T }, tickformat: '$,.0f' }), xaxis: xDate() } };
    });

    // ----- live "what it says now" boxes for the projection models (2026-12-02, ITC-style item 1) -----
    // Wraps each existing chart: a box above it (value today, where price sits in the model, the same reading at past cycle
    // tops / lows, conclusion). The chart itself is unchanged. Boxes repaint with the live price (.rk-wrap __rk).
    {
      const H = () => I.lang === 'he';
      const fx = (v, n = 2) => (fin(v) ? v.toFixed(n) : '—');
      const pcS = (v) => (fin(v) ? (v >= 0 ? '+' : '') + Math.round(v * 100) + '%' : '—');
      const usdS = (v) => (fin(v) ? '$' + Math.round(v).toLocaleString('en-US') : '—');
      const yr = (s0) => s0.slice(0, 4);
      const TOPS = ['2013-12-04', '2017-12-17', '2021-11-08', '2025-10-06'], LOWS = ['2015-01-14', '2018-12-15', '2022-11-21'];
      const pNow = () => { let i = P.v.length - 1; while (i > 0 && !fin(P.v[i])) i--; return { p: P.v[i], t: tAt(P, i) }; };
      const hist = (f, dp = 2, suf = '') => {
        const one = (s0) => { const v = f(toT(s0), at(P, toT(s0))); return yr(s0) + ' ' + (fin(v) ? v.toFixed(dp) + suf : '—'); };
        return (H() ? 'בשיאים: ' : 'At tops: ') + TOPS.map(one).join(', ') + (H() ? '. בתחתיות: ' : '. At lows: ') + LOWS.map(one).join(', ') + '.';
      };
      const pBox = (col, val, label, title, parts) => '<div class="rk-now" dir="' + (H() ? 'rtl' : 'ltr') + '"><div class="rk-v" style="border-color:' + col + '"><b style="color:' + col + '">' + val + '</b><span>' + label + '</span></div><div class="rk-t"><h4>' + title + (H() ? ' · מה זה אומר עכשיו' : ' · what it says now') + '</h4>' +
        parts.filter(Boolean).map((p) => (p.startsWith('<div') ? p : '<p' + (p.startsWith('~') ? ' class="muted"' : '') + '>' + p.replace(/^~/, '') + '</p>')).join('') +
        '<p class="rk-dis">' + (H() ? 'מחושב מהמחיר החי. תיאור של מודל ושל העבר, לא תחזית ולא ייעוץ השקעות.' : 'Computed from the live price. A description of a model and of the past, not a forecast or investment advice.') + '</p></div></div>';
      const zoneCol = (r) => (r < 0.2 ? '#2563eb' : r < 0.4 ? '#16a34a' : r < 0.6 ? '#ca8a04' : r < 0.8 ? '#ea580c' : '#dc2626');
      const zoneTxt = (r) => (H() ? (r < 0.2 ? 'זול מאוד' : r < 0.4 ? 'זול' : r < 0.6 ? 'הוגן' : r < 0.8 ? 'יקר' : 'יקר מאוד') : (r < 0.2 ? 'very cheap' : r < 0.4 ? 'cheap' : r < 0.6 ? 'fair' : r < 0.8 ? 'expensive' : 'very expensive'));
      const wrapBox = (id, boxFn, plain) => {
        const s = L.find((x) => x.id === id); if (!s || !s.build) return;
        const orig = s.build;
        s.build = (box, lg, ...rest) => {
          if (state.thumbMode) return orig(box, lg, ...rest);
          const top = el('div', 'rk-wrap'); let h = ''; try { h = boxFn(); } catch (e) { h = ''; }
          top.innerHTML = h; top.__rk = () => { try { keepOpenHTML(top, boxFn()); } catch (_) { /* ignore */ } };
          const plot = el('div', plain ? 'pj-plain' : 'ef-plot'); box.append(top, plot);
          return orig(plot, lg, ...rest);
        };
        delete s.html;
      };
      // position of price between two lines in log space (0 = lower line, 1 = upper line)
      const pos = (p, lo, hi) => Math.log(p / lo) / Math.log(hi / lo);

      // 1) long-term power law (Bitbo LTPL): support / fit / resistance
      wrapBox('powerlaw', () => {
        const { p, t } = pNow(), sup = ltpl('sup', t), fit = ltpl('fit', t), res = ltpl('res', t), r = pos(p, sup, res);
        const ps = (tm, pp) => pos(pp, ltpl('sup', tm), ltpl('res', tm));
        return pBox(zoneCol(r), fx(r, 2), (r < 0 ? (H() ? 'מתחת לתמיכה' : 'below support') : zoneTxt(r)) + '<br>' + (H() ? 'מיקום ברצועה' : 'position in band'), nm('חוק החזקה לטווח ארוך', 'Long-term power law'), [
          H() ? '<b>מה המספר בריבוע:</b> איפה המחיר נמצא ברצועה של חוק החזקה. 0 = בדיוק על קו התמיכה (הקו התחתון), 1 = בדיוק על קו ההתנגדות (העליון), 0.5 = באמצע. מספר שלילי = המחיר <b>מתחת</b> לתמיכה. (בלוח המודלים מופיע מספר אחר, "ציון 0–1", שמשווה להיסטוריה ולא לרצועה.)' : '<b>The number in the box:</b> where price sits in the power-law band. 0 = exactly on the support (lower) line, 1 = exactly on the resistance (upper) line, 0.5 = the middle. A negative number = price is <b>below</b> support. (The model board shows a different number, the "0–1 score", which compares to history rather than to the band.)',
          H() ? 'היום: תמיכה ' + usdS(sup) + ' · קו ההוגן ' + usdS(fit) + ' · התנגדות ' + usdS(res) + '. המחיר ' + usdS(p) + ' הוא ' + pcS(p / fit - 1) + ' מהקו ההוגן, ובמיקום ' + fx(r, 2) + ' בין התמיכה (0) להתנגדות (1).'
            : 'Today: support ' + usdS(sup) + ' · fair line ' + usdS(fit) + ' · resistance ' + usdS(res) + '. Price ' + usdS(p) + ' is ' + pcS(p / fit - 1) + ' from the fair line, at position ' + fx(r, 2) + ' between support (0) and resistance (1).',
          (H() ? 'אותו מיקום בעבר. ' : 'The same position in the past. ') + hist(ps),
          '<b>' + (H() ? 'מסקנה: ' : 'Conclusion: ') + '</b>' + (H() ? (r < 0.25 ? 'המחיר קרוב לתמיכה של חוק החזקה. היסטורית זה אזור של תחתיות מחזור וצבירה; שבירה מתחת לתמיכה קרתה רק לזמן קצר.' : r > 0.75 ? 'המחיר קרוב להתנגדות, אזור של שיאי מחזור. שימו לב שהשיאים מגיעים כל פעם נמוך יותר ברצועה.' : 'המחיר באמצע הרצועה, בלי קיצון.') + ' הקו ההוגן עצמו עולה עם הזמן: בעוד שנה ' + usdS(ltpl('fit', t + 365 * DAY)) + '.'
            : (r < 0.25 ? 'Price is near the power-law support. Historically the zone of cycle lows and accumulation; breaks below support were brief.' : r > 0.75 ? 'Price is near resistance, the zone of cycle tops. Note that tops reach lower in the band each time.' : 'Price is mid-band, no extreme.') + ' The fair line itself rises over time: in a year ' + usdS(ltpl('fit', t + 365 * DAY)) + '.')]);
      });

      // 2) power-law oscillator (log10 deviation from a fit of all history to date)
      const oscNow = () => { const v = P.v; let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0, last = NaN; const out = new Map();
        for (let i = 0; i < v.length; i++) { if (!(v[i] > 0)) continue; const x = Math.log10((tAt(P, i) - GENESIS) / DAY), y = Math.log10(v[i]); n++; sx += x; sy += y; sxx += x * x; sxy += x * y;
          if (n > 30) { const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n; last = y - (a + b * x); out.set(tAt(P, i), last); } }
        return { last, at: (tm) => out.get(tm) }; };
      wrapBox('plosc', () => {
        const O = oscNow(), v = O.last, col = v > 0.6 ? '#dc2626' : v > 0.3 ? '#ea580c' : v > -0.2 ? '#ca8a04' : v > -0.5 ? '#16a34a' : '#2563eb';
        return pBox(col, fx(v, 2), H() ? (v > 0.6 ? 'אזור שיא' : v < -0.2 ? 'מתחת לקו' : 'סביב הקו') : (v > 0.6 ? 'top zone' : v < -0.2 ? 'below the line' : 'around the line'), nm('מתנד חוק החזקה', 'Power-law oscillator'), [
          H() ? 'המתנד = כמה המחיר רחוק מקו חוק החזקה, בסולם לוגריתמי (0 = על הקו, 0.3 = פי 2 מעליו, ‎-0.3 = חצי ממנו). היום ' + fx(v, 2) + ', כלומר המחיר פי ' + fx(10 ** v, 2) + ' מהקו.'
            : 'The oscillator = how far price is from the power-law line, on a log scale (0 = on the line, 0.3 = 2x above, -0.3 = half). Today ' + fx(v, 2) + ', i.e. price is ' + fx(10 ** v, 2) + 'x the line.',
          (H() ? 'בעבר: ' : 'In the past: ') + hist((tm) => O.at(Math.floor(tm / DAY) * DAY)),
          '<b>' + (H() ? 'מסקנה: ' : 'Conclusion: ') + '</b>' + (H() ? (v < -0.2 ? 'המחיר מתחת לקו חוק החזקה, כמו בתחתיות 2015, 2018–2019 ו-2022. היסטורית אזור קנייה ארוך טווח.' : v > 0.6 ? 'המתנד גבוה, כמו בשיאים. אזור של זהירות.' : 'המחיר קרוב לקו. שימו לב שהשיאים במתנד יורדים בכל מחזור (תשואה פוחתת), אז "שיא" הבא כנראה יהיה נמוך מהקודם.')
            : (v < -0.2 ? 'Price is below the power-law line, as at the 2015, 2018–2019 and 2022 lows. Historically a long-term buying zone.' : v > 0.6 ? 'The oscillator is high, as at tops. A zone for caution.' : 'Price is near the line. Oscillator tops fall each cycle (diminishing returns), so the next "top" will likely be lower than the last.'))]);
      });

      // 3) rainbow (Bitbo power-law rainbow bands)
      const RB = [['Low', 'תחתית', -42.7344051, 18.8848209, -1.665895418], ['Purple', 'סגול', -24.55880112, 9.670401613, -0.4892625052], ['Blue', 'כחול', -10.40825994, 2.511421063, 0.4247153653],
        ['Green', 'ירוק', -1.720462935, -1.731389223, 0.9491455467], ['Yellow', 'צהוב', 3.694966781, -4.242473845, 1.24401693], ['Orange', 'כתום', 7.286244485, -5.806633671, 1.415596372], ['Red', 'אדום', 9.76577013, -6.805647993, 1.515049347]];
      const RBM = [['מכירת חיסול: כמעט אף פעם לא היה זול יותר', 'Fire sale: almost never cheaper'], ['זול מאוד, אזור צבירה', 'Very cheap, accumulation zone'], ['זול', 'Cheap'], ['הוגן', 'Fair'], ['מתחמם', 'Heating up'], ['יקר, אזור מימוש', 'Expensive, profit-taking zone'], ['בועה', 'Bubble']];
      const rbBand = (tm, p) => { const x = Math.log10((tm - GENESIS) / DAY), lv = RB.map((b) => 10 ** (b[2] + b[3] * x + b[4] * x * x)); let k = -1; for (let i = 0; i < lv.length; i++) if (p >= lv[i]) k = i; return { k, lv }; };
      // Rainbow x risk model (2026-12-02, item 6): for every band, the typical summary-risk score on those days and what price did a year later
      const rbRisk = () => { if (rbRisk.c && rbRisk.c.n === P.v.length) return rbRisk.c; const RS = d.c.risk_sum, out = RB.map(() => ({ days: 0, risk: [], r365: [] }));
        let n = 0; for (let i = 0; i < P.v.length; i++) { const tm = tAt(P, i), p = P.v[i]; if (!fin(p) || tm < toT('2011-01-01')) continue; const b = rbBand(tm, p).k; if (b < 0) continue; n++; const o = out[b]; o.days++; const r = RS ? at(RS, tm) : NaN; if (fin(r)) o.risk.push(r); const p1 = at(P, tm + 365 * DAY); if (fin(p1) && tm + 365 * DAY <= tAt(P, P.v.length - 1)) o.r365.push(p1 / p - 1); }
        const med = (a) => { const s0 = a.slice().sort((x, y) => x - y); return s0.length ? s0[Math.floor(s0.length / 2)] : NaN; };
        rbRisk.c = { n: P.v.length, rows: out.map((o) => ({ days: o.days, share: o.days / Math.max(1, n), risk: med(o.risk), r365: med(o.r365), up: o.r365.length ? o.r365.filter((x) => x > 0).length / o.r365.length : NaN })) }; return rbRisk.c; };
      const rbRiskTable = (cur) => { const T0 = rbRisk(), he0 = H(); return '<div class="rk-table" dir="' + (he0 ? 'rtl' : 'ltr') + '"><table><thead><tr><th>' + (he0 ? 'פס' : 'Band') + '</th><th>' + (he0 ? '% מהזמן' : '% of time') + '</th><th>' + (he0 ? 'ציון סיכון טיפוסי<br>באותם ימים' : 'Typical risk score<br>on those days') + '</th><th>' + (he0 ? 'המחיר שנה אחרי<br>(חציון)' : 'Price a year later<br>(median)') + '</th><th>' + (he0 ? 'עלה שנה אחרי' : 'Up a year later') + '</th></tr></thead><tbody>' +
        T0.rows.map((r, i) => '<tr' + (i === cur ? ' class="cy-open"' : '') + '><td><b>' + (he0 ? RB[i][1] : RB[i][0]) + '</b>' + (i === cur ? '<small class="mb-sub" style="color:#b45309">' + (he0 ? '◀ היום' : '◀ today') + '</small>' : '') + '</td><td>' + Math.round(r.share * 100) + '%</td><td><span class="rk-pill" style="background:' + zoneCol(r.risk) + '">' + fx(r.risk, 2) + '</span></td><td><bdi dir="ltr">' + pcS(r.r365) + '</bdi></td><td>' + (fin(r.up) ? Math.round(r.up * 100) + '%' : '—') + '</td></tr>').join('') + '</tbody></table></div>'; };
      const rbVerdict = (cur) => { const T0 = rbRisk(), r0 = T0.rows[cur], m0 = window.__riskMeta, rk = fin(state.riskNow) ? state.riskNow : (m0 && m0.current ? m0.current.sum : NaN), he0 = H(); if (!r0 || !fin(rk)) return he0 ? 'מודל הסיכון עוד נטען.' : 'The risk model is still loading.';
        const agree = Math.abs(r0.risk - rk) < 0.2;
        return he0 ? 'בימים שבהם המחיר היה בפס הזה, ציון הסיכון המסכם היה בדרך כלל ' + fx(r0.risk, 2) + ', וציון הסיכון היום הוא ' + fx(rk, 2) + '. ' + (agree ? 'שני המודלים <b>מסכימים</b>, ולכן האות חזק יותר.' : 'שני המודלים <b>לא מסכימים</b>: ' + (rk < r0.risk ? 'מודל הסיכון רואה את המחיר זול יותר ממה שהצבע של ה-Rainbow מרמז' : 'מודל הסיכון רואה את המחיר יקר יותר ממה שהצבע של ה-Rainbow מרמז') + '. במצב כזה עדיף לסמוך על מודל הסיכון, כי ה-Rainbow כויל בדיעבד ושונה כמה פעמים.') + ' היסטורית, שנה אחרי ימים בפס הזה המחיר השתנה בחציון ' + pcS(r0.r365) + '.'
          : 'On days when price was in this band, the summary risk score was usually ' + fx(r0.risk, 2) + ', and today\'s risk score is ' + fx(rk, 2) + '. ' + (agree ? 'The two models <b>agree</b>, so the signal is stronger.' : 'The two models <b>disagree</b>: ' + (rk < r0.risk ? 'the risk model sees price as cheaper than the Rainbow colour suggests' : 'the risk model sees price as dearer than the Rainbow colour suggests') + '. In that case prefer the risk model, since the Rainbow was fitted in hindsight and changed several times.') + ' Historically, a year after days in this band price changed ' + pcS(r0.r365) + ' (median).'; };
      wrapBox('rainbow', () => {
        const { p, t } = pNow(), B = rbBand(t, p), k = Math.max(0, B.k), name = B.k < 0 ? (H() ? 'מתחת לתחתית' : 'below the lowest band') : (H() ? RB[k][1] : RB[k][0]);
        const cols = ['#b868f5', '#b868f5', '#2563eb', '#16a34a', '#ca8a04', '#ea580c', '#dc2626'];
        const nxt = B.k + 1 < RB.length ? B.lv[B.k + 1] : NaN;
        return pBox(cols[k], '<span style="font-size:19px;line-height:1.2">' + name + '</span>', H() ? 'הפס של היום' : 'today\'s band', nm('Rainbow (קשת)', 'Rainbow chart'), [
          H() ? 'המחיר ' + usdS(p) + ' נמצא בפס "' + name + '": ' + RBM[k][0] + '. גבול הפס: ' + usdS(B.lv[k]) + (fin(nxt) ? ', הפס הבא מתחיל ב-' + usdS(nxt) : '') + '.'
            : 'Price ' + usdS(p) + ' is in the "' + name + '" band: ' + RBM[k][1] + '. Band floor: ' + usdS(B.lv[k]) + (fin(nxt) ? ', the next band starts at ' + usdS(nxt) : '') + '.',
          (H() ? 'הפס בעבר: ' : 'The band in the past: ') + (H() ? 'בשיאים: ' : 'tops: ') + TOPS.map((s0) => yr(s0) + ' ' + ((x) => (x < 0 ? '—' : H() ? RB[x][1] : RB[x][0]))(rbBand(toT(s0), at(P, toT(s0))).k)).join(', ') + (H() ? '. בתחתיות: ' : '. lows: ') + LOWS.map((s0) => yr(s0) + ' ' + ((x) => (x < 0 ? '—' : H() ? RB[x][1] : RB[x][0]))(rbBand(toT(s0), at(P, toT(s0))).k)).join(', ') + '.',
          rbRiskTable(k),
          '<b>' + (H() ? 'מסקנה: ' : 'Conclusion: ') + '</b>' + rbVerdict(k)]);
      });

      // 4) stock-to-flow and its deflection (multiple)
      const s2fAt = (tm, src) => at({ t0: supX.t0, v: src || s2f463 }, tm);
      const s2fBox = (title) => () => {
        if (!s2f463) return '';
        const { p, t } = pNow(), m = s2fAt(t), mult = p / m, m10 = p / s2fAt(t, s2f10);
        let below = 0, n = 0; for (let tm = toT('2022-01-01'); tm <= t; tm += DAY) { const pp = at(P, tm), mm = s2fAt(tm); if (fin(pp) && fin(mm)) { n++; if (pp < mm) below++; } }
        return pBox(mult < 1 ? '#2563eb' : '#dc2626', fx(mult, 2) + 'x', H() ? 'המחיר / המודל' : 'price / model', title, [
          H() ? 'מחיר המודל (S2F, 463 יום) היום: ' + usdS(m) + '. המחיר ' + usdS(p) + ' הוא פי ' + fx(mult, 2) + ' ממנו (' + pcS(mult - 1) + '). לפי S2F של 10 ימים: פי ' + fx(m10, 2) + '.'
            : 'The model price (S2F, 463 days) today: ' + usdS(m) + '. Price ' + usdS(p) + ' is ' + fx(mult, 2) + 'x it (' + pcS(mult - 1) + '). By the 10-day S2F: ' + fx(m10, 2) + 'x.',
          (H() ? 'המכפיל בעבר: ' : 'The multiple in the past: ') + hist((tm, pp) => pp / s2fAt(tm), 2, 'x'),
          '<b>' + (H() ? 'חשוב לדעת: ' : 'Important: ') + '</b>' + (H() ? 'המודל הזה נשבר. הוא צפה מחיר של ‎$100K+ כבר ב-2021–2022, ומאז 2022 המחיר היה מתחת למודל ב-' + Math.round(below / Math.max(1, n) * 100) + '% מהימים. ITC ורוב האנליסטים כבר לא משתמשים בו לתחזית. אנחנו משאירים אותו להיסטוריה ולהשוואה בלבד.'
            : 'This model has broken. It called for $100K+ back in 2021–2022, and since 2022 price was below the model on ' + Math.round(below / Math.max(1, n) * 100) + '% of days. ITC and most analysts no longer use it for forecasts. We keep it for history and comparison only.')]);
      };
      wrapBox('s2f', s2fBox(nm('מודל Stock-to-Flow', 'Stock-to-Flow model')));
      wrapBox('s2fratio', s2fBox(nm('מחיר חלקי מודל S2F', 'Price over the S2F model')));

      // 5) cycle repeat (2016/2020 and 2012): read the projection's top / bottom from the figure
      const cyBoxP = (k, title) => () => {
        const f = cycleFig(k)(); if (!f) return ''; const a = f.layout.annotations, bt = a[2], tp = a[3], bd = a[4], td = a[5], { p } = pNow();
        const num = (txt) => +String(txt).split('<br>')[1].replace(/[^0-9.]/g, '');
        const bP = num(bt.text), tP = num(tp.text), bDP = num(bd.text), tDP = num(td.text), D0 = (cycleFig.damp || {})[k] || {};
        return pBox('#7c3aed', '$' + Math.round(tDP / 1000) + 'K', H() ? 'השיא בהקרנה המתוקנת' : 'adjusted projected top', title, [
          '<b>' + (H() ? 'ההקרנה המתוקנת (הקו הסגול המקווקו): ' : 'The adjusted projection (purple dashed line): ') + '</b>' + (H() ? 'כל תנועה של המחזור הישן מוקטנת לפי היחס בין המחזורים. מההאלווינג לשיא, המחזור הישן עלה פי ' + fx(D0.mRef, 1) + ' והמחזור הנוכחי רק פי ' + fx(D0.mCur, 2) + ', ולכן התנועות מוקטנות (מקדם ' + fx(D0.f, 2) + ' בסולם הלוגריתמי). לפיה: תחתית ' + usdS(bDP) + ' ב-' + bd.x + ' (' + pcS(bDP / p - 1) + '), ואחריה שיא ' + usdS(tDP) + ' ב-' + td.x + ' (' + pcS(tDP / p - 1) + ').'
            : 'Every move of the old cycle is shrunk by the ratio between the cycles. From halving to top the old cycle rose ' + fx(D0.mRef, 1) + 'x and the current one only ' + fx(D0.mCur, 2) + 'x, so the moves are scaled down (factor ' + fx(D0.f, 2) + ' on the log scale). By it: a low of ' + usdS(bDP) + ' on ' + bd.x + ' (' + pcS(bDP / p - 1) + '), then a top of ' + usdS(tDP) + ' on ' + td.x + ' (' + pcS(tDP / p - 1) + ').'),
          H() ? '<b>ההקרנה המקורית (המשך הקו הכתום):</b> מעתיקה את האחוזים של מחזור ' + (k === 0 ? '2012' : '2016 ו-2020') + ' כמו שהם, מאותה נקודה אחרי ההאלווינג. לפיה: תחתית ' + usdS(bP) + ' ב-' + bt.x + ' (' + pcS(bP / p - 1) + ' מהיום), ואחריה שיא ' + usdS(tP) + ' ב-' + tp.x + ' (' + pcS(tP / p - 1) + ').'
            : '<b>The original projection (the orange line continued):</b> copies the percentage moves of the ' + (k === 0 ? '2012' : '2016 and 2020') + ' cycle from the same point after the halving. By it: a low of ' + usdS(bP) + ' on ' + bt.x + ' (' + pcS(bP / p - 1) + ' from today), then a top of ' + usdS(tP) + ' on ' + tp.x + ' (' + pcS(tP / p - 1) + ').',
          '<b>' + (H() ? 'זהירות: ' : 'Caution: ') + '</b>' + (H() ? 'כל מחזור הניב פחות מהקודם (תשואה פוחתת), ולכן העתקה של האחוזים של מחזור ישן מנפחת את השיא. ' + (k === 0 ? 'מחזור 2012 היה החזק ביותר אי פעם, אז ההקרנה הזו היא הקצה האופטימי ביותר.' : '') + ' לתרחיש מאוזן יותר ראו "תרחישי תשואה למחזור" בקטגוריית מחזורים.'
            : 'Each cycle returned less than the one before (diminishing returns), so copying an old cycle\'s percentages inflates the top. ' + (k === 0 ? 'The 2012 cycle was the strongest ever, so this projection is the most optimistic edge.' : '') + ' For a more balanced scenario see "Cycle return scenarios" in the Cycles category.')]);
      };
      wrapBox('cycle', cyBoxP(2, nm('חזרת מחזור', 'Cycle repeat')));
      wrapBox('cycle2012', cyBoxP(0, nm('חזרת מחזור 2012', 'Cycle 2012 repeat')));

      // 6) model comparison: every model's price today and the distance from it
      wrapBox('models', () => {
        const { p, t } = pNow(), rm = window.__riskMeta && window.__riskMeta.live;
        const list = [[nm('חוק החזקה (Bitbo LTPL)', 'Power law (Bitbo LTPL)'), ltpl('fit', t)], ['Rainbow HPR', 10 ** (-18.138 + 6.1005 * Math.log10((t - GENESIS) / DAY))],
          [nm('חוק החזקה (קו הוגן שלנו)', 'Power law (our fair line)'), d.plFit(t)], ['Stock-to-Flow', s2f463 ? s2fAt(t) : NaN],
          [nm('רגרסיה לוגריתמית (מודל הסיכון)', 'Log regression (risk model)'), rm ? 10 ** (rm.a + rm.b * Math.log10(Math.max((t - GENESIS) / DAY, 1))) : NaN]].filter((x) => fin(x[1]));
        const rows = list.map(([n, v]) => '<tr><td>' + n + '</td><td><bdi dir="ltr">' + usdS(v) + '</bdi></td><td><bdi dir="ltr">' + pcS(p / v - 1) + '</bdi></td></tr>').join('');
        const under = list.filter((x) => p < x[1]).length;
        return pBox(under === list.length ? '#2563eb' : under ? '#ca8a04' : '#dc2626', under + '/' + list.length, H() ? 'מודלים מעל המחיר' : 'models above price', nm('השוואת מודלים', 'Model comparison'), [
          '<div class="rk-table" dir="' + (H() ? 'rtl' : 'ltr') + '"><table><thead><tr><th>' + (H() ? 'מודל' : 'Model') + '</th><th>' + (H() ? 'מחיר המודל היום' : 'Model price today') + '</th><th>' + (H() ? 'המחיר ממנו' : 'Price vs model') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>',
          '<b>' + (H() ? 'מסקנה: ' : 'Conclusion: ') + '</b>' + (H() ? 'המחיר ' + usdS(p) + ' נמצא מתחת ל-' + under + ' מתוך ' + list.length + ' מודלים. ' + (under === list.length ? 'כל המודלים מעל המחיר, כלומר לפי כולם ביטקוין זול ביחס לטווח הארוך. זה היה המצב בכל תחתיות המחזור.' : under === 0 ? 'המחיר מעל כל המודלים, מצב של שוק חם.' : 'המודלים חלוקים.') + ' לא כל המודלים אמינים באותה מידה: S2F נשבר, ו-Rainbow כויל מחדש. מודל הסיכון והרגרסיה עקביים יותר.'
            : 'Price ' + usdS(p) + ' is below ' + under + ' of ' + list.length + ' models. ' + (under === list.length ? 'All models are above price, i.e. by all of them bitcoin is cheap versus the long term. That was the case at every cycle low.' : under === 0 ? 'Price is above every model, a hot market.' : 'The models disagree.') + ' Not every model is equally reliable: S2F broke and Rainbow was recalibrated. The risk model and the regression are more consistent.')]);
      });

      // 7) power-law table: today's place and the fair value at the next few New Years
      wrapBox('pltable', () => {
        const { p, t } = pNow(), f = d.plFit(t), lo = f * 10 ** d.plMin, hi = f * 10 ** d.plMax, r = pos(p, lo, hi);
        return pBox(zoneCol(r), fx(r, 2), zoneTxt(r), nm('טבלת תחזית חוק החזקה', 'Power-law projection table'), [
          H() ? 'היום: תמיכה ' + usdS(lo) + ' · הוגן ' + usdS(f) + ' · התנגדות ' + usdS(hi) + '. המחיר ' + pcS(p / f - 1) + ' מהקו ההוגן, במיקום ' + fx(r, 2) + ' ברצועה.' : 'Today: support ' + usdS(lo) + ' · fair ' + usdS(f) + ' · resistance ' + usdS(hi) + '. Price is ' + pcS(p / f - 1) + ' from the fair line, at ' + fx(r, 2) + ' in the band.',
          H() ? 'הטבלה מתחת מראה את שלושת הקווים ב-1 בינואר של כל שנה עד 10 שנים קדימה. "הוגן" הוא הקו שהמחיר חוזר אליו לאורך זמן; "תמיכה" ו"התנגדות" הם הקצוות ההיסטוריים.' : 'The table below shows the three lines on January 1 of each year for 10 years ahead. "Fair" is the line price returns to over time; "support" and "resistance" are the historical extremes.',
          '<b>' + (H() ? 'מסקנה: ' : 'Conclusion: ') + '</b>' + (H() ? 'אם המחיר יחזור לקו ההוגן בעוד שנה, זה ' + usdS(d.plFit(t + 365 * DAY)) + ' (' + pcS(d.plFit(t + 365 * DAY) / p - 1) + ' מהיום). זו לא תחזית לזמן, רק המקום שאליו המחיר נמשך היסטורית.' : 'If price returns to the fair line in a year, that is ' + usdS(d.plFit(t + 365 * DAY)) + ' (' + pcS(d.plFit(t + 365 * DAY) / p - 1) + ' from today). Not a timing forecast, only where price was pulled historically.')]);
      }, true);
    }
    // ----- model board (2026-12-02, ITC-style items 2+3): every projection model in one table with a uniform 0-1 risk
    // (percentile of today's log(price / model) within that model's own history since 2012), the typical miss over all
    // history and since 2022 (reliability), consensus fair value today and in a year. First chart of the Projections category.
    {
      const H = () => I.lang === 'he';
      const fx = (v, n = 2) => (fin(v) ? v.toFixed(n) : '—');
      const pcS = (v) => (fin(v) ? (v >= 0 ? '+' : '') + Math.round(v * 100) + '%' : '—');
      const usdS = (v) => (fin(v) ? '$' + Math.round(v).toLocaleString('en-US') : '—');
      const zc = (r) => (r < 0.2 ? '#2563eb' : r < 0.4 ? '#16a34a' : r < 0.6 ? '#ca8a04' : r < 0.8 ? '#ea580c' : '#dc2626');
      const zt = (r) => (H() ? (r < 0.2 ? 'זול מאוד' : r < 0.4 ? 'זול' : r < 0.6 ? 'הוגן' : r < 0.8 ? 'יקר' : 'יקר מאוד') : (r < 0.2 ? 'very cheap' : r < 0.4 ? 'cheap' : r < 0.6 ? 'fair' : r < 0.8 ? 'expensive' : 'very expensive'));
      const lgD = (tm) => Math.log10(Math.max((tm - GENESIS) / DAY, 1));
      const MODELS = () => {
        const rm = window.__riskMeta && window.__riskMeta.live, mv = d.c.mvrv;
        return [
          { k: 'ltpl', n: ['חוק החזקה (Bitbo)', 'Power law (Bitbo)'], f: (tm) => ltpl('fit', tm), go: 'powerlaw', fam: 'pl' },
          { k: 'pl', n: ['חוק החזקה (הקו שלנו)', 'Power law (our line)'], f: (tm) => d.plFit(tm), go: 'pltable', fam: 'pl' },
          { k: 'hpr', n: ['Rainbow HPR', 'Rainbow HPR'], f: (tm) => 10 ** (-18.138 + 6.1005 * lgD(tm)), go: 'rainbow', fam: 'pl' },
          { k: 'logreg', n: ['רגרסיה לוגריתמית', 'Log regression'], f: (tm) => (rm ? 10 ** (rm.a + rm.b * lgD(tm)) : NaN), go: 'logreg', fam: 'reg' },
          { k: 's2f', n: ['Stock-to-Flow', 'Stock-to-Flow'], f: (tm) => (s2f463 ? at({ t0: supX.t0, v: s2f463 }, tm) : NaN), go: 's2f', fam: 's2f' },
          { k: 'rp', n: ['Realized Price (און-צ\'יין)', 'Realized Price (on-chain)'], f: (tm) => { const m = at(mv, tm), p = at(P, tm); return fin(m) && m > 0 ? p / m : NaN; }, go: 'realized', fam: 'chain', floor: true }];
      };
      const evalM = (M) => {
        let i = P.v.length - 1; while (i > 0 && !fin(P.v[i])) i--; const t = tAt(P, i), p = P.v[i];
        let mNow = M.f(t); if (M.k === 'rp' && !fin(mNow)) { const mv0 = d.c.mvrv; let j = mv0 ? mv0.v.length - 1 : -1; while (j > 0 && !fin(mv0.v[j])) j--; if (j > 0) mNow = at(P, tAt(mv0, j)) / mv0.v[j]; }
        if (M.k === 'rp' && !fin(mNow)) { const rm = window.__riskMeta && window.__riskMeta.live; mNow = rm ? rm.real_price : NaN; }
        const rs = [], all = [], since = [];
        for (let tm = toT('2012-01-01'); tm < t; tm += 7 * DAY) { const pp = at(P, tm), mm = M.f(tm); if (fin(pp) && fin(mm) && mm > 0) { const r = Math.log10(pp / mm); rs.push(r); all.push(Math.abs(r)); if (tm >= toT('2022-01-01')) since.push(Math.abs(r)); } }
        const rNow = Math.log10(p / mNow), sorted = rs.slice().sort((a, b) => a - b);
        let below = 0; for (const x of sorted) if (x < rNow) below++;
        const med = (a) => { const s0 = a.slice().sort((x, y) => x - y); return s0.length ? s0[Math.floor(s0.length / 2)] : NaN; };
        const missAll = 10 ** med(all) - 1, missNew = 10 ** med(since) - 1;
        return { M, t, p, mNow, ratio: p / mNow, risk: sorted.length ? below / sorted.length : NaN, missAll, missNew, next: M.f(t + 365 * DAY) };
      };
      const stars = (miss) => (miss < 0.35 ? 3 : miss < 0.7 ? 2 : 1);
      add('projection', 'modelboard', null);
      {
        const s = L.find((x) => x.id === 'modelboard');
        if (s) {
          delete s.html;
          const chart = figure(() => { const E = MODELS().map(evalM).filter((e) => fin(e.risk)).sort((a, b) => a.risk - b.risk);
            return { xNum: true, margin: { l: 190, r: 30, b: 50 }, traces: [{ type: 'bar', orientation: 'h', y: E.map((e) => e.M.n[H() ? 0 : 1] + '  ' + fx(e.risk, 2)), x: E.map((e) => e.risk), marker: { color: E.map((e) => zc(e.risk)) }, hovertemplate: '%{x:.2f}<extra></extra>', name: nm('ציון 0–1', '0–1 score') }],
              layout: { showlegend: false, xaxis: { type: 'linear', range: [0, 1], dtick: 0.2, title: { text: nm('0 = הכי זול בהיסטוריה של המודל · 1 = הכי יקר', '0 = cheapest in the model\'s history · 1 = most expensive') } }, yaxis: { type: 'category', automargin: true },
                shapes: [0.2, 0.4, 0.6, 0.8].map((x) => ({ type: 'line', xref: 'x', yref: 'paper', x0: x, x1: x, y0: 0, y1: 1, line: { color: '#cbd5e1', dash: 'dot', width: 1 } })) } }; });
          s.build = (box) => {
            const E = MODELS().map(evalM).filter((e) => fin(e.mNow)), he = H();
            if (state.thumbMode) { box.innerHTML = '<div class="rk-mini">' + E.map((e) => '<span style="background:' + zc(e.risk) + '">' + e.M.k.toUpperCase() + ' ' + fx(e.risk, 2) + '</span>').join('') + '</div>'; return { html: true }; }
            const rel = E.filter((e) => e.M.k !== 's2f' && !e.M.floor), p = E[0].p;
            const medV = (a) => { const s0 = a.filter(fin).sort((x, y) => x - y); return s0.length ? (s0.length % 2 ? s0[(s0.length - 1) / 2] : (s0[s0.length / 2 - 1] + s0[s0.length / 2]) / 2) : NaN; };
            const consNow = medV(rel.map((e) => e.mNow)), consNext = medV(rel.map((e) => e.next)), consRisk = medV(rel.map((e) => e.risk));
            const rp = E.find((e) => e.M.k === 'rp');
            let html = '<div class="rk-now" dir="' + (he ? 'rtl' : 'ltr') + '"><div class="rk-v" style="border-color:' + zc(consRisk) + '"><b style="color:' + zc(consRisk) + '">' + fx(consRisk, 2) + '</b><span>' + zt(consRisk) + '</span></div><div class="rk-t"><h4>' + (he ? 'לוח מודלים · מה זה אומר עכשיו' : 'Model board · what it says now') + '</h4>' +
              '<p>' + (he ? 'כל מודלי המחיר במקום אחד. לכל מודל: מחיר המודל היום, כמה המחיר רחוק ממנו, <b>ציון 0–1 אחיד</b> (איפה היחס בין המחיר למודל נמצא היום ביחס לכל ההיסטוריה של אותו מודל: 0 = הכי זול שהיה, 1 = הכי יקר), ו<b>מדד אמינות</b> (בכמה המודל מפספס בדרך כלל).'
                : 'Every price model in one place. For each: the model price today, how far price is from it, a <b>uniform 0–1 score</b> (where price/model sits today versus that model\'s whole history: 0 = cheapest ever, 1 = most expensive), and a <b>reliability</b> measure (how much the model usually misses).') + '</p>' +
              '<p><b>' + (he ? 'הקונצנזוס היום: ' : 'Consensus today: ') + '</b>' + (he ? 'כדי לא להסתמך על מודל אחד, לוקחים את 4 המודלים האמינים (בלי S2F שנשבר ובלי ה-Realized Price שהוא רצפה), מסדרים את השווי ההוגן שלהם מהנמוך לגבוה ולוקחים את <b>הערך האמצעי (חציון)</b>. חציון ולא ממוצע, כדי שמודל אחד קיצוני לא יזיז את התוצאה. השווי ההוגן המשותף היום הוא ' + usdS(consNow) + '. המחיר ' + usdS(p) + ' הוא ' + pcS(p / consNow - 1) + ' ממנו, וציון הקונצנזוס ' + fx(consRisk, 2) + ' (' + zt(consRisk) + '). בעוד שנה הקו המשותף יעמוד על כ-' + usdS(consNext) + ' (הקווים של המודלים עולים עם הזמן; זה איפה הקו יהיה, לא תחזית שהמחיר יגיע לשם).' + (rp ? ' רצפת האון-צ\'יין (Realized Price, מחיר הקנייה הממוצע של כל המחזיקים): ' + usdS(rp.mNow) + ' (' + pcS(p / rp.mNow - 1) + ').' : '')
                : 'To avoid relying on one model, take the 4 reliable models (without the broken S2F and without the Realized Price floor), sort their fair values from low to high and take the <b>middle value (median)</b>. Median rather than average, so one extreme model does not move the result. The shared fair value today is ' + usdS(consNow) + '. Price ' + usdS(p) + ' is ' + pcS(p / consNow - 1) + ' from it, consensus score ' + fx(consRisk, 2) + ' (' + zt(consRisk) + '). In a year the shared line will be about ' + usdS(consNext) + ' (the models\' lines rise over time; this is where the line will be, not a forecast that price gets there).' + (rp ? ' The on-chain floor (Realized Price, average cost of all holders): ' + usdS(rp.mNow) + ' (' + pcS(p / rp.mNow - 1) + ').' : '')) + '</p>' +
              '<p><b>' + (he ? 'מסקנה: ' : 'Conclusion: ') + '</b>' + (he ? (consRisk < 0.2 ? 'כמעט כל המודלים אומרים שביטקוין זול מאוד ביחס להיסטוריה שלהם. זה מה שהם הראו בכל תחתיות המחזור. זה לא אומר שהמחיר לא ירד עוד, אבל לטווח ארוך הנקודה אטרקטיבית.' : consRisk > 0.8 ? 'המודלים מראים מחיר יקר מאוד ביחס להיסטוריה, כמו בשיאי מחזור.' : 'המודלים מראים מחיר באזור ביניים.') + (consRisk < 0.03 ? ' <b>שימו לב:</b> המחיר נמצא היום ביחס הנמוך ביותר אי פעם לרוב המודלים. זה לא רק "זול": זה גם סימן שהמודלים עצמם, שנבנו על הצמיחה המהירה של השנים הראשונות, כנראה מעריכים יתר על המידה את הקו ההוגן כי התשואות פוחתות. לכן הקונצנזוס הוא תקרה אופטימית, ולא מחיר שהשוק "חייב" לחזור אליו.' : '') + ' לתרחישי השיא והתחתית של המחזור, ראו "תרחישי תשואה למחזור".'
                : (consRisk < 0.2 ? 'Almost every model says bitcoin is very cheap versus its history. That is what they showed at every cycle low. It does not mean price cannot fall further, but long term the level is attractive.' : consRisk > 0.8 ? 'The models show a very expensive price versus history, as at cycle tops.' : 'The models show a middle zone.') + (consRisk < 0.03 ? ' <b>Note:</b> price is at its lowest ratio ever to most models. That is not only "cheap": it also suggests the models, built on the fast growth of the early years, probably overstate the fair line as returns diminish. So the consensus is an optimistic ceiling, not a price the market "must" return to.' : '') + ' For cycle peak and low scenarios see "Cycle return scenarios".') + ' <a href="#c-cycscen">' + (he ? '← לתרחישי תשואה למחזור' : '→ Cycle return scenarios') + '</a></p>' +
              '<p class="rk-dis">' + (he ? 'הציון האחיד מחליף את הסולמות השונים של כל גרף (סטיות, צבעים, יחסים) בסולם אחד, כמו ב-Into The Cryptoverse. מחושב מהמחיר החי. לא ייעוץ השקעות.' : 'The uniform score replaces each chart\'s own scale (deviations, colours, ratios) with one scale, as Into The Cryptoverse does. Computed from the live price. Not investment advice.') + '</p></div></div>';
            html += '<div class="ef-plot mb-plot"></div>';
            const ex = E[0];
            html += '<div class="mb-how" dir="' + (he ? 'rtl' : 'ltr') + '"><b>' + (he ? 'איך לקרוא את הטבלה, עם דוגמה: ' : 'How to read the table, with an example: ') + '</b>' + (he
              ? 'לכל מודל יש קו מגמה ארוך טווח (שמצויר בגרף שלו). <b>"השווי ההוגן היום"</b> הוא הנקודה שבה הקו הזה עובר <b>היום</b>, כלומר המחיר שהמודל חושב שמתאים לביטקוין בגיל הנוכחי של הרשת. זה <b>לא</b> תחזית לעתיד ו<b>לא</b> מחיר השיא: המחיר בפועל מתנדנד מעל ומתחת לקו הזה, ובטווח הארוך נמשך אליו. לפי <b>' + ex.M.n[0] + '</b>, ביטקוין אמור להיות היום <b>' + usdS(ex.mNow) + '</b>. המחיר בפועל הוא <b>' + usdS(p) + '</b>, כלומר <b>' + Math.abs(Math.round((ex.ratio - 1) * 100)) + '% ' + (ex.ratio < 1 ? 'מתחת' : 'מעל') + '</b> למה שהמודל אומר. מינוס = ביטקוין זול יותר ממה שהמודל אומר; פלוס = יקר יותר. שורת ה-Realized Price שונה: היא לא "מחיר הוגן" אלא רצפה (מחיר הקנייה הממוצע של כל המחזיקים), ופלוס שם אומר שהמחיר עדיין מעל הרצפה.'
              : 'Each model has a long-term trend line (drawn on its chart). <b>"Fair value today"</b> is where that line passes <b>today</b>, i.e. the price the model considers right for bitcoin at the network\'s current age. It is <b>not</b> a forecast and <b>not</b> the peak price: the actual price swings above and below this line and is pulled to it over the long run. By <b>' + ex.M.n[1] + '</b>, bitcoin should be <b>' + usdS(ex.mNow) + '</b> today. The actual price is <b>' + usdS(p) + '</b>, i.e. <b>' + Math.abs(Math.round((ex.ratio - 1) * 100)) + '% ' + (ex.ratio < 1 ? 'below' : 'above') + '</b> what the model says. Minus = bitcoin is cheaper than the model says; plus = more expensive. The Realized Price row is different: it is not a "fair price" but a floor (the average cost of all holders), and a plus there means price is still above the floor.') + '</div>';
            html += '<div class="rk-table" dir="' + (he ? 'rtl' : 'ltr') + '"><table><thead><tr><th>' + (he ? 'מודל' : 'Model') + '</th><th>' + (he ? 'השווי ההוגן היום<br>לפי המודל' : 'Fair value today<br>by the model') + '</th><th>' + (he ? 'המחיר בפועל (' + usdS(p) + ')<br>לעומת המודל' : 'Actual price (' + usdS(p) + ')<br>versus the model') + '</th><th>' + (he ? 'ציון 0–1' : '0–1 score') + '</th><th>' + (he ? 'החטאה רגילה<br>מאז 2012' : 'Typical miss<br>since 2012') + '</th><th>' + (he ? 'החטאה רגילה<br>מאז 2022' : 'Typical miss<br>since 2022') + '</th><th>' + (he ? 'אמינות' : 'Reliability') + '</th><th>' + (he ? 'השווי ההוגן<br>בעוד שנה' : 'Fair value<br>in a year') + '</th></tr></thead><tbody>';
            E.forEach((e) => {
              const st = stars(e.missNew), broke = e.M.k === 's2f' || (e.missNew > 1.5 * e.missAll && e.missNew > 0.5);
              const tp = '<h5>' + e.M.n[he ? 0 : 1] + '</h5><p>' + (he ? 'מחיר המודל היום ' + usdS(e.mNow) + '; המחיר ' + pcS(e.ratio - 1) + ' ממנו. הציון ' + fx(e.risk, 2) + ' אומר שרק ב-' + Math.round(e.risk * 100) + '% מהשבועות מאז 2012 המחיר היה נמוך יותר ביחס למודל הזה.' : 'Model price today ' + usdS(e.mNow) + '; price is ' + pcS(e.ratio - 1) + ' from it. Score ' + fx(e.risk, 2) + ' means price was lower versus this model in only ' + Math.round(e.risk * 100) + '% of weeks since 2012.') + '</p><p>' +
                (he ? 'בדרך כלל המחיר היה ' + Math.round(e.missAll * 100) + '% מהמודל (לכל כיוון) מאז 2012, ו-' + Math.round(e.missNew * 100) + '% מאז 2022.' + (broke ? ' <b>המודל סוטה הרבה יותר בשנים האחרונות: הוא מאבד אמינות.</b>' : '') + (e.M.floor ? ' זו רצפה, לא שווי הוגן: בתחתיות המחיר ירד אליה או מתחתיה.' : '')
                  : 'Price was usually ' + Math.round(e.missAll * 100) + '% from the model (either way) since 2012, and ' + Math.round(e.missNew * 100) + '% since 2022.' + (broke ? ' <b>The model misses much more in recent years: it is losing reliability.</b>' : '') + (e.M.floor ? ' This is a floor, not a fair value: at lows price fell to it or below.' : '')) + '</p>';
              html += '<tr class="mx-row" data-go="' + e.M.go + '"' + window.__tipAttr(tp) + '><td><b>' + e.M.n[he ? 0 : 1] + '</b>' + (e.M.floor ? '<small class="mx-en">' + (he ? 'רצפה' : 'floor') + '</small>' : '') + '</td><td><bdi dir="ltr">' + usdS(e.mNow) + '</bdi></td><td><b><bdi dir="ltr">' + pcS(e.ratio - 1) + '</bdi></b><small class="mb-sub">' + (he ? (e.M.floor ? (e.ratio >= 1 ? 'מעל הרצפה' : 'מתחת לרצפה') : (e.ratio < 1 ? 'זול מהמודל' : 'יקר מהמודל')) : (e.M.floor ? (e.ratio >= 1 ? 'above the floor' : 'below the floor') : (e.ratio < 1 ? 'cheaper than the model' : 'dearer than the model'))) + '</small></td><td><span class="rk-pill" style="background:' + zc(e.risk) + '">' + fx(e.risk, 2) + '</span></td><td>±' + Math.round(e.missAll * 100) + '%</td><td>±' + Math.round(e.missNew * 100) + '%</td><td title="' + st + '/3">' + '★'.repeat(st) + '<span class="muted">' + '★'.repeat(3 - st) + '</span>' + (broke ? ' <small style="color:#dc2626">' + (he ? 'נשבר' : 'broken') + '</small>' : '') + '</td><td><bdi dir="ltr">' + (e.M.floor ? '—' : usdS(e.next)) + '</bdi></td></tr>';
            });
            html += '<tr class="sc-cons"><td><b>' + (he ? 'קונצנזוס' : 'Consensus') + '</b><small class="mx-en">' + (he ? 'הערך האמצעי של 4 המודלים האמינים' : 'the middle value of the 4 reliable models') + '</small></td><td><b><bdi dir="ltr">' + usdS(consNow) + '</bdi></b></td><td><b><bdi dir="ltr">' + pcS(p / consNow - 1) + '</bdi></b><small class="mb-sub">' + (he ? (p < consNow ? 'זול מהקונצנזוס' : 'יקר מהקונצנזוס') : (p < consNow ? 'cheaper than consensus' : 'dearer than consensus')) + '</small></td><td><span class="rk-pill" style="background:' + zc(consRisk) + '">' + fx(consRisk, 2) + '</span></td><td></td><td></td><td></td><td><bdi dir="ltr">' + usdS(consNext) + '</bdi></td></tr>';
            html += '</tbody></table></div><div class="rk-legend" dir="' + (he ? 'rtl' : 'ltr') + '"><b>' + (he ? 'מקרא: ' : 'Legend: ') + '</b>' + (he
              ? '<span>"השווי ההוגן היום" = איפה קו המגמה של המודל עובר היום (לא תחזית, לא שיא). "המחיר בפועל לעומת המודל" = כמה המחיר האמיתי רחוק ממנו (מינוס = זול מהמודל)</span><span>"ציון 0–1" = איפה היחס בין המחיר למודל נמצא היום ביחס לכל ההיסטוריה של אותו מודל מאז 2012: <i style="background:#2563eb"></i>זול מאוד <i style="background:#16a34a"></i>זול <i style="background:#ca8a04"></i>הוגן <i style="background:#ea580c"></i>יקר <i style="background:#dc2626"></i>יקר מאוד</span><span>"החטאה רגילה" = כמה רחוק היה המחיר מהמודל בשבוע טיפוסי (חציון). קטן יותר = המודל עוקב טוב יותר אחרי המחיר</span><span>אמינות: ★★★ החטאה עד 35% מאז 2022 · ★★ עד 70% · ★ יותר. "נשבר" = מאז 2022 המודל מחטיא הרבה יותר מבעבר</span><span class="muted">לחיצה על שורה פותחת את הגרף של המודל. העבירו את העכבר להסבר.</span>'
              : '<span>"Fair value today" = where the model\'s trend line passes today (not a forecast, not a peak). "Actual price versus the model" = how far the real price is from it (minus = cheaper than the model)</span><span>"0–1 score" = where price/model sits today versus that model\'s whole history since 2012: <i style="background:#2563eb"></i>very cheap <i style="background:#16a34a"></i>cheap <i style="background:#ca8a04"></i>fair <i style="background:#ea580c"></i>expensive <i style="background:#dc2626"></i>very expensive</span><span>"Typical miss" = how far price was from the model in a typical week (median). Smaller = the model tracks price better</span><span>Reliability: ★★★ miss up to 35% since 2022 · ★★ up to 70% · ★ more. "Broken" = since 2022 the model misses much more than before</span><span class="muted">Click a row to open the model\'s chart. Hover for an explanation.</span>') + '</div>';
            box.innerHTML = html; window.__rowTips(box);
            box.querySelectorAll('.mx-row').forEach((tr) => tr.addEventListener('click', () => { if (!matchMedia('(hover: none)').matches) location.hash = '#c-' + tr.dataset.go; }));
            return chart(box.querySelector('.mb-plot'));
          };
        }
        // the board opens the Projections category
        const i0 = L.findIndex((x) => x.cat === 'projection'), ib = L.findIndex((x) => x.id === 'modelboard');
        if (i0 >= 0 && ib > i0) L.splice(i0, 0, L.splice(ib, 1)[0]);
      }
    }
    return L;
  }

  // ---------- html widgets ----------
  function barList(rows, fmt, scale) {
    const wrap = el('div', 'bars');
    const mx = scale || Math.max(...rows.map((r) => Math.abs(r[1]) || 0)) || 1;
    rows.forEach(([lbl, x]) => {
      const r = el('div', 'row'); const tr = el('div', 'track'); const f = el('div', 'fill'); tr.append(el('div', 'mid'), f);
      const w = Math.min(Math.abs(x) / mx, 1) * 50;
      f.style.width = w + '%'; f.style.left = x >= 0 ? '50%' : (50 - w) + '%'; f.style.background = x >= 0 ? 'var(--ok)' : 'var(--bad)';
      const v = el('div', 'val', fin(x) ? fmt(x) : '—'); v.style.color = x >= 0 ? 'var(--ok)' : 'var(--bad)';
      r.append(el('div', null, lbl), tr, v); wrap.append(r);
    });
    return wrap;
  }
  // every title names its coin (the whole Bitcoin page is about BTC; the returns table can switch coins)
  function titleOf(id) {
    const base = pick((TX[id] || {}).t) || id;
    if (id === 'returns' && state.retCoin && state.retCoin !== 'BTC') return base + ' · ' + coinName(state.retCoin);
    if (['roibottom', 'cycleyears', 'dayssince', 'corrtable', 'risk', 'riskprice', 'riskbands', 'stbr'].includes(id) && window.__cyA && window.__cyA() !== 'BTC') return base + ' · ' + coinName(window.__cyA());
    const ocA = window.__ocAltTitle && window.__ocAltTitle(id); if (ocA) return base.replace(/\s*\((BTC|ביטקוין)\)|\s*·\s*ביטקוין/g, '') + ' · ' + coinName(ocA);
    if (/ביטקוין|bitcoin|\bBTC\b|₿/i.test(base)) return base;
    return base + ' · ' + coinName('BTC');
  }
  function coinName(sym) { const c = RET_COINS.find((x) => x[0] === sym); return (c ? pick(c[1]) : sym) + ' (' + sym + ')'; }
  const RET_COINS = [['BTC', ['ביטקוין', 'Bitcoin']], ['ETH', ['אתריום', 'Ethereum']], ['SOL', ['סולנה', 'Solana']], ['BNB', ['BNB', 'BNB']], ['XRP', ['XRP', 'XRP']],
    ['DOGE', ['דוג׳קוין', 'Dogecoin']], ['ADA', ['קרדנו', 'Cardano']], ['AVAX', ['אבלאנץ׳', 'Avalanche']], ['LINK', ['צ׳יינלינק', 'Chainlink']], ['DOT', ['פולקדוט', 'Polkadot']],
    ['LTC', ['לייטקוין', 'Litecoin']], ['TRX', ['טרון', 'Tron']], ['SUI', ['סוי', 'Sui']], ['TON', ['טון', 'Toncoin']], ['HYPE', ['הייפרליקוויד', 'Hyperliquid']]];
  function monthlyHeat(d) {
    const months = {};
    for (let i = 0; i < d.P.v.length; i++) { const dt = new Date(tAt(d.P, i) * 1000); months[dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0')] = d.P.v[i]; }
    return heatTable(months, 2011);
  }
  // coin selector + table; BTC from our data (since 2010), other coins from Binance monthly candles
  function returnsView(box, d) {
    const bar = el('div', 'ret-bar'); const lab = el('label', null, I.lang === 'he' ? 'מטבע: ' : 'Coin: ');
    const sel = el('select', 'cp-range'); RET_COINS.forEach(([s, n]) => sel.append(new Option(pick(n) + ' (' + s + ')', s)));
    sel.value = state.retCoin || 'BTC'; lab.append(sel); bar.append(lab);
    const out = el('div'); box.replaceChildren(bar, out);
    const paintTitle = () => { const h = document.querySelector('.cp-top h1'); if (h) h.textContent = titleOf('returns'); document.title = titleOf('returns') + ' · ' + t('siteTitle'); };
    async function show() {
      state.retCoin = sel.value; paintTitle();
      if (sel.value === 'BTC') { out.replaceChildren(monthlyHeat(d)); return; }
      out.replaceChildren(el('div', 'empty', I.lang === 'he' ? 'טוען…' : 'Loading…'));
      try {
        const sym = sel.value + 'USDT';
        let k = [];
        for (const base of ['https://data-api.binance.vision', 'https://api.binance.com']) { try { k = await fetchJSON(base + '/api/v3/klines?symbol=' + sym + '&interval=1M&limit=1000'); break; } catch (_) { /* next */ } }
        if (!k.length) throw new Error('no data');
        const months = {}; k.forEach((r) => { const dt = new Date(r[0]); months[dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0')] = +r[4]; });
        const first = Object.keys(months).sort()[0];
        out.replaceChildren(heatTable(months, +first.slice(0, 4)), el('p', 'cp-hint', (I.lang === 'he' ? 'מקור: Binance (' + sym + '), מחודש המסחר הראשון שם: ' : 'Source: Binance (' + sym + '), from its first trading month: ') + first));
      } catch (e) { out.replaceChildren(el('div', 'empty', t('noData'))); }
    }
    sel.addEventListener('change', show);
    show();
  }
  function heatTable(months, fromYear) {
    const keys = Object.keys(months).sort(); const ret = {};
    for (let i = 1; i < keys.length; i++) ret[keys[i]] = months[keys[i]] / months[keys[i - 1]] - 1;
    const years = [...new Set(keys.map((k) => +k.slice(0, 4)))].filter((y) => y >= fromYear).sort((a, b) => b - a);
    const tbl = el('table', 'heat'); const hr = tbl.createTHead().insertRow();
    hr.append(el('th', null, '')); pick(I.UI.months).forEach((m) => hr.append(el('th', null, m))); hr.append(el('th', null, t('year')));
    const tb = tbl.createTBody();
    const color = (r) => { if (!fin(r)) return 'transparent'; const a = Math.min(Math.abs(r) / 0.6, 1) * 0.75 + 0.08; return r >= 0 ? `rgba(47,125,79,${a})` : `rgba(168,50,45,${a})`; };
    const sums = new Array(12).fill(0), cnts = new Array(12).fill(0);
    years.forEach((y) => {
      const tr = tb.insertRow(); tr.append(el('td', 'y', String(y)));
      for (let m = 1; m <= 12; m++) {
        const r = ret[y + '-' + String(m).padStart(2, '0')]; const td = el('td', null, fin(r) ? pctFmt(r, 0) : '');
        td.style.background = color(r); if (fin(r) && Math.abs(r) > 0.35) td.style.color = '#fff'; tr.append(td);
        if (fin(r)) { sums[m - 1] += r; cnts[m - 1]++; }
      }
      const endK = keys.filter((k) => k.startsWith(y + '-')).pop(), startK = keys.filter((k) => k < y + '-01').pop();
      const yr = startK && endK ? months[endK] / months[startK] - 1 : NaN;
      const td = el('td', 'y', fin(yr) ? pctFmt(yr, 0) : ''); td.style.background = color(yr / 3); tr.append(td);
    });
    const avg = tb.insertRow(); avg.append(el('td', 'y', t('average')));
    for (let m = 0; m < 12; m++) { const r = cnts[m] ? sums[m] / cnts[m] : NaN; const td = el('td', 'y', fin(r) ? pctFmt(r, 1) : ''); td.style.background = color(r); avg.append(td); }
    avg.append(el('td'));
    const w = el('div', 'heat-wrap'); w.append(tbl); return w;
  }
  function field(form, label, input) { const l = el('label', null, label); l.append(input); form.append(l); return input; }
  function outCells(keys) { const out = el('div', 'calc-out'); const cells = {}; keys.forEach(([k, lbl]) => { const dv = el('div'); cells[k] = el('b', null, '—'); dv.append(cells[k], el('span', null, lbl)); out.append(dv); }); return [out, cells]; }
  function dcaCalc(box, d) {
    const form = el('div', 'calc');
    const amt = field(form, t('amount'), Object.assign(el('input'), { type: 'number', min: '1', step: '1', value: '100' }));
    const freq = el('select'); [['7', t('weekly')], ['30', t('monthly')], ['1', t('everyDay')]].forEach(([v, x]) => freq.append(new Option(x, v))); field(form, t('freq'), freq);
    const start = field(form, t('startDate'), Object.assign(el('input'), { type: 'date', value: '2020-01-01', min: '2011-01-01' }));
    const [out, cells] = outCells([['inv', t('totInv')], ['btc', t('btcAcc')], ['val', t('valNow')], ['pnl', t('pnl')], ['avg', t('avgCost')]]);
    const lg = el('div', 'legend'), chBox = el('div', 'chart short');
    box.replaceChildren(form, out, lg, chBox);
    const c = makeChart(chBox, {}); const sVal = line(c, [], COL.gold, { w: 2 }), sInv = line(c, [], COL.grey, { w: 1.5, dash: true });
    const render = legend(c, lg, [{ s: sVal, name: t('value'), color: COL.gold }, { s: sInv, name: t('invested'), color: COL.grey }]);
    function run() {
      const a = Math.max(0, +amt.value || 0), step = +freq.value || 7; let tm0 = toT(start.value || '2020-01-01'); if (!fin(tm0)) return;
      tm0 = Math.max(tm0, d.P.t0); let btc = 0, inv = 0, next = tm0; const vals = [], invs = [];
      for (let tm = tm0; tm <= d.end; tm += DAY) { const p = at(d.P, tm); if (tm >= next && p > 0) { btc += a / p; inv += a; next = tm + step * DAY; } if (p > 0) { vals.push({ time: tm, value: btc * p }); invs.push({ time: tm, value: inv }); } }
      const val = btc * d.P.v[d.P.v.length - 1], pnl = inv ? val / inv - 1 : NaN;
      cells.inv.textContent = usdFull(inv); cells.btc.textContent = btc ? btc.toFixed(btc < 1 ? 6 : 4) + ' ₿' : '—'; cells.val.textContent = usdFull(val);
      cells.pnl.textContent = pctFmt(pnl, 1); cells.pnl.style.color = pnl >= 0 ? 'var(--ok)' : 'var(--bad)'; cells.avg.textContent = btc ? usdFull(inv / btc) : '—';
      sVal.setData(vals); sInv.setData(invs); c.timeScale().fitContent(); render(null); c.render();
    }
    [amt, freq, start].forEach((i) => i.addEventListener('input', run)); run();
    return { html: true };
  }
  function roiCalc(box, d) {
    const form = el('div', 'calc');
    const date = field(form, t('buyDate'), Object.assign(el('input'), { type: 'date', value: '2017-12-17', min: '2010-07-18' }));
    const amt = field(form, t('buyAmount'), Object.assign(el('input'), { type: 'number', min: '1', value: '1000' }));
    const [out, cells] = outCells([['p0', t('buyPrice')], ['val', t('valNow')], ['mult', t('multiple')], ['cagr', t('cagr')]]);
    box.replaceChildren(form, out);
    function run() {
      const tm = toT(date.value), p0 = at(d.P, tm), now = d.P.v[d.P.v.length - 1], a = +amt.value || 0;
      if (!(p0 > 0)) { Object.values(cells).forEach((c) => { c.textContent = '—'; }); return; }
      const m = now / p0, yrs = (d.end - tm) / DAY / 365.25;
      cells.p0.textContent = usdFull(p0); cells.val.textContent = usdFull(a * m); cells.mult.textContent = '×' + m.toFixed(2);
      const cg = yrs > 0 ? Math.pow(m, 1 / yrs) - 1 : NaN; cells.cagr.textContent = pctFmt(cg, 1); cells.cagr.style.color = cg >= 0 ? 'var(--ok)' : 'var(--bad)';
    }
    [date, amt].forEach((i) => i.addEventListener('input', run)); run(); return { html: true };
  }
  function plCalc(box, d) {
    const form = el('div', 'calc'); const y = new Date(d.end * 1000).getUTCFullYear() + 2;
    const date = field(form, t('targetDate'), Object.assign(el('input'), { type: 'date', value: y + '-01-01', min: '2011-01-01', max: '2060-12-31' }));
    const [out, cells] = outCells([['sup', t('plSup')], ['fair', t('plFair')], ['res', t('plRes')], ['vs', t('plFair') + ' ' + t('vsToday')]]);
    box.replaceChildren(form, out);
    function run() {
      const tm = toT(date.value); if (!fin(tm)) return; const f = d.plFit(tm), now = d.P.v[d.P.v.length - 1];
      cells.sup.textContent = usdFull(f * Math.pow(10, d.plMin)); cells.fair.textContent = usdFull(f); cells.res.textContent = usdFull(f * Math.pow(10, d.plMax));
      cells.vs.textContent = pctFmt(f / now - 1, 0);
    }
    date.addEventListener('input', run); run(); return { html: true };
  }

  // ---------- exact matching pages on the reference site (from its sitemap) ----------
  const BITBO = 'https://charts.bitbo.io/';
  const SRC = { efloor: 'electric-floor',
    powerlaw: 'long-term-power-law', plosc: 'power-law-oscillator', rainbow: 'power-law-rainbow', s2f: 'stock-to-flow', s2fratio: 'sf-multiple',
    cycle: 'cycle-repeat', cycle2012: 'cycle-repeat', models: 'price-prediction',
    wma200: 'ma-200w', mayer: 'mayer-multiple', mayerbands: 'mayer-bands', pi: 'pi-cycle-top-estimate', golden: 'golden-ratio', goldencross: '50-200-day-ma', ma4y: '4y-multiple',
    rsid: 'daily-rsi', rsim: 'monthly-rsi', macdw: 'macd', sharpe: 'sharpe-ratio', roi1y: 'price-year-over-year', cagr4y: 'cagr',
    beam: 'beam', cyclelow: 'cycle-low-multiple', realized: 'realized-price', mvrv: 'mvrv', nupl: 'net-unrealized-profit-loss', mvrvbands: 'mvrv-bands', thermomult: 'thermocap-multiple', nvt: 'nvt', ntx: 'tx-per-day', utxo: 'unspent-outputs',
    hash: 'hash-ribbons', puell: 'puell-multiple', hashprice: 'hash-price', fees: 'fees-per-day', feeshare: 'fees-percent-of-reward',
    history: 'price-history', drawdown: 'price-drawdown-from-all-time-high', daysath: 'days-since-all-time-high', returns: 'monthly-performance', yearly: 'yearly-roi',
    supply: 'inflation', halvingprog: 'price-after-halving', halvingtable: 'halving-dates',
    btcgold: 'btc-gold', spxbtc: 'sp500-btc', mstrbtc: 'mstr-btc',
    dxy: 'dxy', assets: 'sp500-usd-gold-btc', corrspx: 'equities-correlation', tnx: '10yr-treasury', vix: 'vix',
    ibit: 'ibit-holdings', fbtc: 'fbtc-holdings', gbtc: 'gbtc-holdings', arkb: 'arkb-holdings',
    dca: 'dca', roicalc: 'cagr-calculator',
    mvrvz: 'mvrv-z-score', boll: 'bollinger-bands', difficulty: 'mining-difficulty', revenue: 'miner-monthly-revenue', ndx: 'nasdaq-btc',
    pitop: 'pi-cycle-top', pibottom: 'pi-cycle-bottom', wma50: '50w-ma', wma300: '300w-ma', mult90: '90-days-multiple',
    temperature: 'bitcoin-price-temperature', fng: 'fear-greed', fng100: 'fear-greed-100-day-ma', funding: 'funding-rate',
    nlb: 'never-look-back-price', bearmarkets: 'bear-markets', roipeaks: 'roi-from-peaks', dayshigher: 'days-higher-than-current',
    dominance: 'bitcoin-dominance', flippening: 'flippening', comparebull: 'compare-bull-markets', retarget: 'difficulty-retarget', blocktime: 'avg-block-time',
    usm2: 'us-m2', usm1: 'us-m1', fedbs: 'fed-balance-sheet', fedfunds: 'fed-funds', cpi: 'cpi', mortgage: 'us-mortgage-rate',
    tetheryoy: 'tether-mkt-cap-yoy', tethermom: 'tether-mkt-cap-mom'
  };
  // Look Into Bitcoin page for each chart that exists there (second source button)
  const LIB = 'https://www.lookintobitcoin.com/charts/', LIBM = 'https://www.lookintobitcoin.com/bitcoin-macro/';
  const LIB_SRC = {
    powerlaw: LIB + 'bitcoin-power-law/', rainbow: LIB + 'bitcoin-rainbow-chart/', s2f: LIB + 'stock-to-flow-model/', models: LIB + 'bitcoin-price-prediction/',
    pi: LIB + 'pi-cycle-top-prediction/', pitop: LIB + 'pi-cycle-top-indicator/', pibottom: LIB + 'pi-cycle-top-bottom-indicator/', pitopbottom: LIB + 'pi-cycle-top-bottom-indicator/',
    golden: LIB + 'golden-ratio-multiplier/', ma2y: LIB + 'bitcoin-investor-tool/', wma200: LIB + '200-week-moving-average-heatmap/', heat200: LIB + '200-week-moving-average-heatmap/',
    wma50: LIB + 'bitcoin-50-week-moving-average/', wma100: LIB + 'bitcoin-100-week-moving-average/', ma1y: LIB + 'bitcoin-365-day-moving-average/', goldencross: LIB + 'bitcoin-key-moving-averages/',
    history: LIB + 'price-history/', yearhl: LIB + 'bitcoin-yearly-highs-lows/', profdays: LIB + 'bitcoin-profitable-days/',
    mvrvz: LIB + 'mvrv-zscore/', realized: LIB + 'realized-price/', deltatop: LIB + 'delta-top/', nupl: LIB + 'relative-unrealized-profit--loss/', puell: LIB + 'puell-multiple/',
    hash: LIB + 'hash-ribbons/', difficulty: LIB + 'bitcoin-miner-difficulty/', revenue: LIB + 'bitcoin-miner-revenue-total/', fees: LIB + 'bitcoin-miner-revenue-fees/',
    feeshare: LIB + 'bitcoin-miner-revenue-fees-vs-rewards/', hashprice: LIB + 'bitcoin-hashprice/', hpvol: LIB + 'bitcoin-hash-price-volatility/', blocksday: LIB + 'bitcoin-blocks-mined/',
    fng: LIB + 'bitcoin-fear-and-greed-index/', funding: LIB + 'bitcoin-funding-rates/', addresses: LIB + 'bitcoin-active-addresses/', adrbal: LIB + 'addresses-non-zero-balance/',
    supply: LIB + 'bitcoin-circulating-supply/', treasuries: LIB + 'bitcoin-treasury-tracker/',
    gliq: LIB + 'global-liquidity/', usm2: LIBM + 'm2-vs-btc/', usm1: LIBM + 'm1-vs-btc/', fedbs: LIBM + 'fed-balance-sheet-vs-btc/', fedfunds: LIBM + 'federal-funds-target-range/',
    cpi: LIBM + 'cpi-vs-btc-yoy/', tnx: LIBM + 'us-treasury-yields-vs-btc/', comparebull: LIBM + 'bull-market-comparison/'
  };
  const EXT_SRC = { risk: 'https://www.intothecryptoverse.com/', riskprice: 'https://www.intothecryptoverse.com/', riskonchain: 'https://www.intothecryptoverse.com/', riskbands: 'https://www.intothecryptoverse.com/', logreg: 'https://www.intothecryptoverse.com/', stbr: 'https://www.intothecryptoverse.com/', risktable: 'https://www.intothecryptoverse.com/', treasuries: 'https://coinmarketcap.com/charts/bitcoin-treasuries/', liqheat: 'https://coinank.com/chart/derivatives/liq-heat-map', cbprem: 'https://cryptoquant.com/asset/btc/chart/market-data/coinbase-premium-index', leverage: 'https://cryptoquant.com/asset/btc/chart/market-indicator/estimated-leverage-ratio' };
  const srcUrl = (id) => { if (EXT_SRC[id]) return EXT_SRC[id]; const sp = state.specById && state.specById[id]; const v = sp && sp.variants && curVariant(sp); return v ? v.url : (SRC[id] ? BITBO + SRC[id] + '/' : null); };
  // charts with several source versions (e.g. Rainbow: Bitbo / CoinCodex) remember the choice per chart
  function curVariant(spec) { let k = null; try { k = localStorage.getItem('btc-charts-var-' + spec.id); } catch (_) { /* ignore */ } return spec.variants.find((v) => v.key === k) || spec.variants[0]; }

  const ICON = {
    star: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 17.3l-6.2 3.7 1.6-7L2 9.2l7.1-.6L12 2l2.9 6.6 7.1.6-5.4 4.8 1.6 7z"/></svg>',
    starO: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M12 17.3l-6.2 3.7 1.6-7L2 9.2l7.1-.6L12 2l2.9 6.6 7.1.6-5.4 4.8 1.6 7z"/></svg>',
    cam: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M9 3L7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9zm3 5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>',
    full: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 3h7v2H5v5H3V3zm11 0h7v7h-2V5h-5V3zM3 14h2v5h5v2H3v-7zm16 0h2v7h-7v-2h5v-5z"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>',
    dl: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16 6.3 10.3l1.4-1.4 3.3 3.3V3zM4 18h16v2H4z"/></svg>'
  };
  const DEF_DAYS = { '1M': 30, '6M': 182, '1Y': 365, '2Y': 730, '4Y': 1460 };
  const RANGES = [[0, 'rAll'], [3650, 'r10y'], [2920, 'r8y'], [1460, 'r4y'], [730, 'r2y'], [365, 'r1y'], [182, 'r6m'], [91, 'r3m']];
  function favs() { try { return JSON.parse(localStorage.getItem('btc-charts-favs') || '[]'); } catch (_) { return []; } }
  function setFavs(a) { try { localStorage.setItem('btc-charts-favs', JSON.stringify(a)); } catch (_) { /* ignore */ } }

  function purgeView() {
    state.charts.forEach((c) => { try { c.remove(); } catch (_) { /* ignore */ } });
    (state.thumbs || []).forEach((c) => { try { c.remove(); } catch (_) { /* ignore */ } });
    state.charts = []; state.thumbs = []; state.liveSeries = []; state.candleSeries = null; state.current = null;
    if (state.thumbIO) state.thumbIO.disconnect();
    clearInterval(state.statusTimer);
  }

  // build one spec into a box; returns the built object (chart rendered)
  window.__liveCtx = () => ({ d: state.d, at, DAY, fin, lang: I.lang, livePrice: state.live && state.live.price, pick, TX });
  function buildSpec(spec, box, thumb) {
    state.thumbMode = !!thumb;
    let built = null;
    try {
      if (spec.need && spec.need.some((k) => !(state.d[k] || state.d.c[k]))) built = null;
      else built = spec.build(box, el('div'), state.d);
    } catch (e) { console.error(spec.id, e); built = null; }
    state.thumbMode = false;
    if (built && built.chart) {
      if (thumb) state.thumbs.push(built.chart);
      else if (!thumb && spec.defRange) built.chart.range = [built.end - (DEF_DAYS[spec.defRange] || 365) * DAY, built.end + 10 * DAY];
      built.chart.render();
    }
    return built;
  }

  // ---------- views ----------
  function thumbCard(spec) {
    const tx = TX[spec.id] || {};
    const a = el('a', 'tcard'); a.href = '#c-' + spec.id;
    const th = el('div', 'tthumb' + (spec.html ? ' tthumb-html' : ''));
    if (spec.html) th.append(el('span', 'tthumb-ico', spec.cat === 'calc' ? '⌗' : '▦'));
    th.dataset.id = spec.id;
    const body = el('div', 'tbody');
    body.append(el('h3', null, titleOf(spec.id)), el('p', null, pick(tx.d) || ''));
    a.append(th, body);
    if (!spec.html) state.thumbIO.observe(th);
    return a;
  }
  function catSection(cat, list, withHead) {
    const [title, desc] = pick(I.CATS[cat]);
    const sec = el('section', 'sec'); sec.id = 'sec-' + cat;
    if (withHead) { const h = el('h2'); const a = el('a', null, title); a.href = '#cat-' + cat; h.append(a); sec.append(h, el('p', 'sec-desc', desc)); }
    const grid = el('div', 'tgrid');
    list.filter((s) => s.cat === cat).forEach((s) => grid.append(thumbCard(s)));
    sec.append(grid);
    return sec;
  }
  function newThumbIO() {
    state.thumbIO = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      state.thumbIO.unobserve(en.target);
      const spec = state.specById[en.target.dataset.id];
      if (spec) window.needPlotly().then(() => setTimeout(() => { if (en.target.isConnected) buildSpec(spec, en.target, true); }, 0));
    }), { rootMargin: '300px 0px' });
  }
  function showHome() {
    purgeView(); newThumbIO();
    document.getElementById('cards').hidden = false; document.getElementById('mkt').hidden = false;
    const wrap = document.getElementById('sections'); wrap.replaceChildren();
    const f = favs().filter((id) => state.specById[id]);
    if (f.length) { const sec = el('section', 'sec'); sec.append(el('h2', null, t('favorites'))); const g = el('div', 'tgrid'); f.forEach((id) => g.append(thumbCard(state.specById[id]))); sec.append(g); wrap.append(sec); }
    CAT_ORDER.forEach((cat) => { if (state.specs.some((s) => s.cat === cat)) wrap.append(catSection(cat, state.specs, true)); });
    document.title = t('siteTitle');
  }
  function showCategory(cat) {
    purgeView(); newThumbIO();
    document.getElementById('cards').hidden = true; document.getElementById('mkt').hidden = true;
    const wrap = document.getElementById('sections'); wrap.replaceChildren();
    const [title, desc] = pick(I.CATS[cat]);
    const head = el('div', 'cat-head'); head.append(el('h1', null, title), el('p', 'sec-desc', desc));
    wrap.append(head, catSection(cat, state.specs, false));
    document.title = title + ' · ' + t('siteTitle');
    window.scrollTo(0, 0);
  }
  function explainNodes(x) {
    const frag = document.createDocumentFragment();
    String(x || '').split(/\n\n+/).forEach((para) => {
      const m = para.match(/^([^:\n]{2,40}):\s+([\s\S]+)$/);
      if (m) { frag.append(el('h2', null, m[1].trim()), el('p', null, m[2].trim())); }
      else frag.append(el('p', null, para));
    });
    return frag;
  }
  function download(name, mime, data) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: mime })); a.download = name;
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function showChart(id, libTried) {
    const spec = state.specById[id]; if (!spec) { showHome(); return; }
    loadHealth();
    purgeView();
    document.getElementById('cards').hidden = true; document.getElementById('mkt').hidden = true;
    const tx = TX[id] || {};
    const wrap = document.getElementById('sections'); wrap.replaceChildren();
    if (!window.Plotly && !libTried) { // the chart library is still on its way (assets/boot.js): draw the page once it is here
      wrap.append(el('p', 'sec-desc', I.lang === 'he' ? 'הגרף נטען…' : 'Loading the chart…'));
      const my = state.libWait = {};
      window.needPlotly().then(() => { if (state.libWait === my && location.hash === '#c-' + id) showChart(id, true); });
      return;
    }
    state.libWait = null;
    const page = el('section', 'cp'); page.id = 'c-' + id;
    const top = el('div', 'cp-top');
    const h = el('h1', null, titleOf(id));
    const status = el('div', 'cp-status');
    top.append(h, status);
    const bar = el('div', 'cp-bar');
    const range = el('select', 'cp-range'); range.setAttribute('aria-label', t('range'));
    RANGES.forEach(([d, k]) => range.append(new Option(t(k), String(d))));
    const actions = el('div', 'cp-actions');
    const url = srcUrl(id);
    if (url) { const a = el('a', 'cp-btn cp-src'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.title = t('viewSourceTitle'); a.innerHTML = ICON.ext; a.append(document.createTextNode(' ' + (/bitbo\.io/.test(url) ? t('viewSource') : (I.lang === 'he' ? 'ב-' : 'On ') + ({ 'coinmarketcap.com': 'CoinMarketCap', 'coinank.com': 'CoinAnk', 'coincodex.com': 'CoinCodex', 'cryptoquant.com': 'CryptoQuant' }[new URL(url).hostname.replace('www.', '')] || new URL(url).hostname)))); actions.append(a); }
    if (LIB_SRC[id]) { const a = el('a', 'cp-btn cp-src cp-src-lib'); a.href = LIB_SRC[id]; a.target = '_blank'; a.rel = 'noopener'; a.title = I.lang === 'he' ? 'הדף המקביל ב-Look Into Bitcoin' : 'The same chart on Look Into Bitcoin'; a.innerHTML = ICON.ext; a.append(document.createTextNode(' ' + (I.lang === 'he' ? 'ב-Look Into Bitcoin' : 'On Look Into Bitcoin'))); actions.append(a); }
    const fav = el('button', 'cp-btn'); fav.type = 'button';
    const paintFav = () => { const on = favs().includes(id); fav.innerHTML = on ? ICON.star : ICON.starO; fav.append(document.createTextNode(' ' + t(on ? 'favOn' : 'fav'))); fav.classList.toggle('on', on); };
    fav.addEventListener('click', () => { const f = favs(); const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); setFavs(f); paintFav(); buildNav(); });
    paintFav();
    const cam = el('button', 'cp-btn cp-ico'); cam.type = 'button'; cam.title = t('screenshot'); cam.innerHTML = ICON.cam;
    const full = el('button', 'cp-btn cp-ico'); full.type = 'button'; full.title = t('fullscreen'); full.innerHTML = ICON.full;
    actions.append(fav, cam, full);
    if (!spec.html) bar.append(range);
    if (spec.variants) {
      const vs = el('select', 'cp-range cp-variant'); vs.setAttribute('aria-label', I.lang === 'he' ? 'מקור התצוגה' : 'Version');
      spec.variants.forEach((v) => vs.append(new Option((I.lang === 'he' ? 'תצוגת ' : 'View: ') + v.label, v.key)));
      const cv = curVariant(spec); vs.value = cv.key;
      vs.addEventListener('change', () => { try { localStorage.setItem('btc-charts-var-' + id, vs.value); } catch (_) { /* ignore */ } showChart(id); });
      bar.append(vs);
      const sl = el('div', 'cp-srcline'); sl.append(document.createTextNode((I.lang === 'he' ? 'מקור המודל: ' : 'Model source: ') + cv.label + ' · '));
      const la = el('a', null, cv.url.replace('https://', '')); la.href = cv.url; la.target = '_blank'; la.rel = 'noopener'; sl.append(la);
      top.append(sl);
    }
    bar.append(actions);
    const box = el('div', spec.html ? 'cp-html' : 'cp-chart');
    const frame = el('div', 'cp-frame'); frame.append(box);
    const dl = el('div', 'cp-dl');
    page.append(top, bar, frame, dl);
    const art = el('article', 'cp-explain');
    art.append(el('p', 'cp-lead', pick(tx.d) || ''), explainNodes(pick(tx.x)));
    page.append(art);
    // more in this category
    const more = el('div', 'cp-more'); more.append(el('h2', null, t('moreIn') + ' ' + pick(I.CATS[spec.cat])[0]));
    const ml = el('div', 'cp-more-list');
    state.specs.filter((s) => s.cat === spec.cat && s.id !== id).forEach((s) => { const a = el('a', null, pick((TX[s.id] || {}).t) || s.id); a.href = '#c-' + s.id; ml.append(a); });
    more.append(ml); page.append(more);
    wrap.append(page);
    window.scrollTo(0, 0);
    document.title = titleOf(id) + ' · ' + t('siteTitle');

    state.__liveInfo = null;
    const built = buildSpec(spec, box, false);
    if (!built) box.replaceChildren(el('div', 'empty', t('noData')));
    else if (built.chart && !window.Plotly) box.replaceChildren(el('div', 'empty', I.lang === 'he' ? 'ספריית הגרפים לא נטענה. בדקו את החיבור לאינטרנט ורעננו את הדף.' : 'The chart library did not load. Check your connection and reload the page.'));
    // live "what it says now" box (assets/live.js) for charts that do not draw their own
    const liveEl = el('div', 'cp-live'); page.insertBefore(liveEl, frame);
    const liveInfo = state.__liveInfo;
    const paintLive = () => { try { if (!window.LiveBox || !built || frame.querySelector('.rk-now, .mx-box, .cy-box')) { liveEl.innerHTML = ''; return; } liveEl.innerHTML = window.LiveBox.html(id, spec.cat, liveInfo, box) || ''; } catch (e) { console.error('live box', id, e); liveEl.innerHTML = ''; } };
    paintLive(); [1500, 4000, 8000].forEach((ms) => setTimeout(paintLive, ms)); clearInterval(state.liveBoxTimer); state.liveBoxTimer = setInterval(() => { if (state.current && state.current.spec === spec) paintLive(); else clearInterval(state.liveBoxTimer); }, 15000);
    state.current = { spec, built };
    if (built && built.chart) {
      const ch = built.chart;
      const def = DEF_DAYS[spec.defRange] || 0;
      range.value = String(def);
      range.addEventListener('change', () => { const dd = +range.value; if (!dd || !built.end) ch.timeScale().fitContent(); else ch.timeScale().setVisibleRange({ from: built.end - dd * DAY, to: built.end + 10 * DAY }); });
      if (!built.end) range.disabled = true;
      // Log / Linear switch for charts whose main axis is a price-style log or linear axis (as on Look Into Bitcoin)
      const yt = box.layout && box.layout.yaxis && box.layout.yaxis.type;
      if ((yt === 'log' || yt === 'linear') && !(box.layout.yaxis.domain && box.layout.yaxis.domain[0] > 0.05) && box.layout.xaxis && box.layout.xaxis.type !== 'category') {
        const seg = el('div', 'cp-seg'); const mk = (k, lbl) => { const b = el('button', 'cp-seg-btn' + (yt === k ? ' on' : ''), lbl); b.type = 'button'; b.addEventListener('click', () => { if (b.classList.contains('on')) return; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); ch.yType = k; ch.render(); }); return b; };
        seg.append(mk('log', I.lang === 'he' ? 'לוגריתמי' : 'Log'), mk('linear', I.lang === 'he' ? 'לינארי' : 'Linear'));
        bar.insertBefore(seg, actions);
      }
      { // chart style switch (Bitbo / Look Into Bitcoin) lives in each chart's toolbar; the choice applies to every chart and is remembered
        const cur = window.LW_PX && window.LW_PX.chartStyle() === 'lib' ? 'lib' : 'bitbo';
        const sseg = el('div', 'cp-seg cp-style'); sseg.title = I.lang === 'he' ? 'סגנון תצוגה של הגרפים' : 'Chart style';
        sseg.append(el('span', 'cp-seg-lbl', I.lang === 'he' ? 'סגנון' : 'Style'));
        [['bitbo', 'Bitbo'], ['lib', 'Look Into Bitcoin']].forEach(([k, lbl]) => { const b = el('button', 'cp-seg-btn' + (cur === k ? ' on' : ''), lbl); b.type = 'button';
          b.addEventListener('click', () => { if (b.classList.contains('on')) return; try { localStorage.setItem('btc-charts-style', k); } catch (_) { /* ignore */ } paintStyle(); route(); }); sseg.append(b); });
        bar.insertBefore(sseg, actions);
      }
      cam.addEventListener('click', () => window.Plotly && window.Plotly.downloadImage(box, { format: 'png', width: 1600, height: 900, filename: 'btc-charts-' + id }));
      dl.append(el('span', 'cp-hint', t('zoomHint')));
      const xmsg = el('span', 'cp-hint'); xmsg.setAttribute('role', 'status'); xmsg.hidden = true; dl.append(xmsg);
      [['CSV', 'csv'], ['XLSX', 'xlsx'], ['JSON', 'json']].forEach(([lbl, kind]) => {
        const b = el('button', 'cp-dl-btn'); b.type = 'button'; b.innerHTML = ICON.dl; b.append(document.createTextNode(' ' + lbl));
        b.addEventListener('click', () => {
          const { head, rows } = ch.exportRows();
          if (kind === 'csv') download(id + '.csv', 'text/csv;charset=utf-8', '﻿' + [head].concat(rows).map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v)).join(',')).join('\n'));
          else if (kind === 'json') download(id + '.json', 'application/json', JSON.stringify(rows.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])))));
          else {
            b.disabled = true; xmsg.hidden = false; xmsg.textContent = window.XLSX ? '' : I.lang === 'he' ? 'מכין קובץ אקסל…' : 'Preparing the Excel file…';
            window.needXLSX().then((ok) => {
              if (!ok) throw new Error('xlsx library not loaded');
              const ws = window.XLSX.utils.aoa_to_sheet([head].concat(rows)); const wb = window.XLSX.utils.book_new(); window.XLSX.utils.book_append_sheet(wb, ws, 'data'); window.XLSX.writeFile(wb, id + '.xlsx');
              xmsg.hidden = true;
            }).catch((e) => { console.warn(e); xmsg.textContent = I.lang === 'he' ? 'קובץ האקסל לא נוצר. בדקו את החיבור לאינטרנט ולחצו שוב, או הורידו CSV.' : 'The Excel file was not created. Check your connection and click again, or download the CSV.'; })
              .finally(() => { b.disabled = false; });
          }
        });
        dl.append(b);
      });
    } else { cam.disabled = true; }
    full.addEventListener('click', () => { const tgt = frame; if (document.fullscreenElement) document.exitFullscreen(); else if (tgt.requestFullscreen) tgt.requestFullscreen(); });
    // status line: "price updated Xs ago · data Y min ago"
    const paintStatus = () => {
      const parts = [];
      if (state.live.at) parts.push(t('priceUpdated', { n: Math.max(0, Math.round((Date.now() - state.live.at) / 1000)) }));
      const m = state.meta || {};
      if (m.updated && !m.preview) parts.push(t('dataUpdated', { n: Math.max(0, Math.round((Date.now() - Date.parse(m.updated)) / 60000)) }));
      if (m.preview) parts.push(I.lang === 'he' ? 'נתוני דמה' : 'sample data');
      if (LAGGED[id]) parts.push(I.lang === 'he' ? LAGGED[id][0] : LAGGED[id][1]);
      const loopMin = m.updated && !m.preview ? (Date.now() - Date.parse(m.updated)) / 60000 : 0;
      status.textContent = parts.join(' · ');
      if (loopMin > 60) { const w = el('div', 'cp-fresh warn'); w.textContent = I.lang === 'he' ? '⚠ לולאת עדכון הנתונים לא רצה כבר ' + Math.round(loopMin / 60) + ' שעות. הגרף מציג את הנתונים האחרונים שנאספו.' : '⚠ The data update loop has not run for ' + Math.round(loopMin / 60) + ' hours. The chart shows the last data collected.'; status.append(w); }
      const fr = freshText(id, spec && spec.cat); if (fr) { const w = el('div', 'cp-fresh' + (fr.warn ? ' warn' : '')); w.textContent = fr.text; status.append(w); }
    };
    paintStatus(); state.statusTimer = setInterval(paintStatus, 1000);
  }

  // ---------- data freshness per chart (2026-12-02): data/health.json is written by scripts/check_health.py after every fetch ----------
  const HEALTH = { j: null, at: 0 };
  const loadHealth = async () => { if (Date.now() - HEALTH.at < 5 * 60000) return; HEALTH.at = Date.now(); for (const b of bases()) { try { const r = await fetch(b + 'health.json?t=' + Math.floor(Date.now() / 300000), { cache: 'no-store' }); if (r.ok) { HEALTH.j = await r.json(); return; } } catch (_) { /* next */ } } };
  const FRESH_ID = { realized: ['mvrv'], rcap: ['mvrv'], mvrv: ['mvrv'], mvrvz: ['mvrv'], nupl: ['mvrv'], mvrvbands: ['mvrv'], deltatop: ['mvrv'],
    thermocap: ['miners_revenue'], thermomult: ['miners_revenue'], mcapthermo: ['miners_revenue'], nvt: ['tx_volume_usd'], nvts: ['tx_volume_usd'], txvol: ['tx_volume_usd'], avgtx: ['tx_volume_usd', 'n_tx'],
    ntx: ['n_tx'], addresses: ['addresses'], costtx: ['cost_per_tx'], utxo: ['utxo'], blocksize: ['block_size'], metcalfe: ['addresses'], tradevol: ['trade_volume'], capvol: ['trade_volume'], feesrisk: ['fees_usd'], breadth: ['breadth'],
    supplyprofit: ['oc_bg'], cddoc: ['oc_bg'], rhodl: ['oc_bg'], hodlwaves: ['oc_bg'], sopr: ['oc_bg'], sthrp: ['oc_bg'], floors: ['oc_bg', 'mvrv'], rloss: ['oc_bg'], etfflow: ['oc_bg'], adrbal: ['adr_bal'], exbal: ['ex_bal'],
    chaintvl: ['oc_chains'], chainfees: ['oc_chains'], chaindex: ['oc_chains'], chainstables: ['oc_chains'], macroboard: ['mx_unrate', 'mx_corecpi', 'mx_t10y2y'], usm2: ['us_m2'], usm1: ['us_m1'], cpi: ['cpi'], gliq: ['us_m2', 'm2_ez', 'm2_cn', 'm2_jp'] };
  const FRESH_ETH = { realized: ['eth_mvrv'], rcap: ['eth_mvrv', 'eth_cap'], mvrv: ['eth_mvrv'], mvrvz: ['eth_mvrv', 'eth_cap'], nupl: ['eth_mvrv'], mvrvbands: ['eth_mvrv'], ntx: ['eth_tx'], addresses: ['eth_aa'], costtx: ['eth_fee'] };
  const FRESH_CAT = { mining: ['hash_rate', 'difficulty', 'miners_revenue'], etf: ['ibit', 'fbtc', 'gbtc'], risk: ['risk', 'price'], macro: ['us_m2'], onchain: ['price'] };
  const LIVE_CATS = ['risk', 'cycles', 'projection', 'ma', 'indicators', 'price', 'halving', 'pricedbtc', 'calc'];
  const freshKeys = (id, cat) => { const a = window.__cyA ? window.__cyA() : 'BTC';
    if (a === 'ETH' && FRESH_ETH[id] && window.__ocAltTitle && window.__ocAltTitle(id)) return FRESH_ETH[id];
    if (FRESH_ID[id]) return FRESH_ID[id];
    if (/^mx/.test(id)) return ['mx_' + id.slice(2)];
    return FRESH_CAT[cat] || ['price']; };
  const freshText = (id, cat) => {
    const H = I.lang === 'he', h = HEALTH.j; if (!h || !h.keys) return null;
    const ks = freshKeys(id, cat).map((k) => [k, h.keys[k]]).filter((x) => x[1]); if (!ks.length) return null;
    const bad = ks.filter((x) => !x[1].ok), k0 = (bad[0] || ks[0])[1];
    const dt = k0.last ? new Date(k0.last * 1000).toLocaleDateString(H ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '';
    const live = LIVE_CATS.includes(cat) ? (H ? 'מחיר חי כל כמה שניות · ' : 'live price every few seconds · ') : '';
    const e0 = ks.map((x) => x[1].est_from).find(Boolean), ed = e0 ? new Date(e0 * 1000).toLocaleDateString(H ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '';
    const est = e0 ? (H ? ' · נפח ההעברות מ-' + ed + ' והלאה הוא הערכה שלנו, כי blockchain.com הפסיק לפרסם אותו. הוא יוחלף בנתון המקורי כשיתפרסם' : ' · transfer volume from ' + ed + ' on is our estimate, because blockchain.com stopped publishing it. It will be replaced when the original is published') : '';
    const base = (H ? 'מתעדכן: ' : 'Updates: ') + live + (H ? 'נבדק ' : 'checked ') + k0.fetch[H ? 0 : 1] + ' · ' + (H ? 'נתון ' : 'data ') + k0.data[H ? 0 : 1] + (dt ? (H ? ' · הנתון האחרון: ' : ' · latest point: ') + dt : '') + est;
    if (bad.length) return { warn: true, text: '⚠ ' + base + (H ? ' · באיחור! (בדרך כלל לא יותר מ-' + Math.round(k0.max_days) + ' ימים).' : ' · LATE! (normally at most ' + Math.round(k0.max_days) + ' days).') };
    return { warn: false, text: '✓ ' + base };
  };
  // charts built on data that is published late: a note next to the "updated" line
  const M2_NOTE = ['נתון M2 חודשי, מתפרסם באיחור של חודש-חודשיים', 'M2 is monthly data, published 1-2 months late'];
  const LAGGED = { usm2: M2_NOTE, usm1: ['נתון M1 חודשי, מתפרסם באיחור של חודש-חודשיים', 'M1 is monthly data, published 1-2 months late'], gliq: M2_NOTE, cpi: ['נתון חודשי, מתפרסם באיחור של כחודש', 'Monthly data, published about a month late'] };

  // ---------- hover preview in the side menu (like Look Into Bitcoin) ----------
  const PREV = { cache: {}, el: null, timer: null, cur: null };
  function previewEl() {
    if (PREV.el) return PREV.el;
    const p = el('div', 'nav-prev'); p.setAttribute('role', 'tooltip'); p.hidden = true;
    p.innerHTML = '<div class="nav-prev-img"></div><div class="nav-prev-cat"></div><div class="nav-prev-t"></div><div class="nav-prev-d"></div>';
    document.body.append(p); PREV.el = p; return p;
  }
  function hidePreview() { clearTimeout(PREV.timer); PREV.cur = null; if (PREV.el) PREV.el.hidden = true; }
  function showPreview(a, id) {
    const spec = state.specById[id]; if (!spec || window.innerWidth <= 900) return;
    const p = previewEl(), tx = TX[id] || {};
    PREV.cur = id;
    if (!window.Plotly) { window.needPlotly().then((ok) => { if (ok && PREV.cur === id) showPreview(a, id); }); return; }
    p.querySelector('.nav-prev-cat').textContent = pick(I.CATS[spec.cat])[0];
    p.querySelector('.nav-prev-t').textContent = pick(tx.t) || id;
    p.querySelector('.nav-prev-d').textContent = pick(tx.d) || '';
    const imgBox = p.querySelector('.nav-prev-img'), key = id + '|' + (window.LW_PX ? window.LW_PX.chartStyle() : '');
    imgBox.replaceChildren();
    if (PREV.cache[key]) { const im = new Image(); im.src = PREV.cache[key]; im.alt = ''; imgBox.append(im); }
    else if (spec.html) imgBox.append(el('div', 'nav-prev-none', I.lang === 'he' ? 'כלי אינטראקטיבי' : 'Interactive tool'));
    else {
      // draw a thumbnail off-screen once, keep it as an image, then free the chart
      const box = el('div', 'nav-prev-plot'); document.body.append(box);
      const built = buildSpec(spec, box, true);
      if (built && built.chart && window.Plotly) {
        state.thumbs = (state.thumbs || []).filter((c) => c !== built.chart);
        window.Plotly.toImage(box, { format: 'png', width: 520, height: 300 }).then((url) => {
          PREV.cache[key] = url; try { built.chart.remove(); } catch (_) { /* ignore */ } box.remove();
          if (PREV.cur === id) { const im = new Image(); im.src = url; im.alt = ''; imgBox.replaceChildren(im); }
        }).catch(() => box.remove());
        imgBox.append(el('div', 'nav-prev-none', '…'));
      } else { box.remove(); imgBox.append(el('div', 'nav-prev-none', t('noData'))); }
    }
    const r = a.getBoundingClientRect(), W = 300, H = p.offsetHeight || 290;
    let left = document.dir === 'rtl' || document.documentElement.dir === 'rtl' ? r.left - W - 12 : r.right + 12;
    if (left < 8) left = r.right + 12; if (left + W > window.innerWidth - 8) left = r.left - W - 12;
    p.style.left = Math.max(8, left) + 'px';
    p.style.top = Math.max(8, Math.min(r.top - 20, window.innerHeight - H - 8)) + 'px';
    p.hidden = false;
  }
  function hookPreview(a, id) {
    a.addEventListener('mouseenter', () => { clearTimeout(PREV.timer); PREV.timer = setTimeout(() => showPreview(a, id), 160); });
    a.addEventListener('mouseleave', hidePreview);
    a.addEventListener('click', hidePreview);
  }
  window.addEventListener('scroll', hidePreview, { passive: true });

  function buildNav() {
    const nav = document.getElementById('index-nav'); nav.replaceChildren();
    const q = (state.navQ || '').trim().toLowerCase();
    if (q) {
      const hits = state.specs.filter((s) => { const tt = (TX[s.id] || {}).t || []; return (tt.join(' ') + ' ' + s.id).toLowerCase().includes(q); });
      hits.forEach((s) => { const b = el('a', 'sub'); b.append(el('bdi', null, pick((TX[s.id] || {}).t) || s.id)); b.href = '#c-' + s.id; nav.append(b); });
      if (!hits.length) nav.append(el('span', 'soon', I.lang === 'he' ? 'לא נמצאו גרפים' : 'No charts found'));
      nav.querySelectorAll('a.sub').forEach((a) => hookPreview(a, a.getAttribute('href').replace('#c-', '')));
      nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { document.querySelector('.index').classList.remove('open'); }));
      return;
    }
    const cur = decodeURIComponent(location.hash.slice(1));
    const curSpec = cur.startsWith('c-') ? state.specById[cur.slice(2)] : null;
    const curCat = curSpec ? curSpec.cat : cur.startsWith('cat-') ? cur.slice(4) : null;
    const home = el('a', 'cat' + (!cur ? ' on' : ''), t('home')); home.href = '#'; nav.append(home);
    const f = favs().filter((id) => state.specById[id]);
    if (f.length) {
      nav.append(el('span', 'cat cat-static', t('favorites')));
      f.forEach((id) => { const b = el('a', 'sub' + (cur === 'c-' + id ? ' on' : '')); b.append(el('bdi', null, pick((TX[id] || {}).t) || id)); b.href = '#c-' + id; nav.append(b); });
    }
    CAT_ORDER.forEach((cat) => {
      const items = state.specs.filter((s) => s.cat === cat); if (!items.length) return;
      const open = curCat === cat && state.navFold !== cat;
      const a = el('a', 'cat' + (curCat === cat ? ' on' : ''), pick(I.CATS[cat])[0]); a.href = '#cat-' + cat; nav.append(a);
      if (curCat === cat) { // clicking the open category folds / unfolds its list without leaving the page
        a.append(el('span', 'cat-fold', open ? '▾' : '◂'));
        a.addEventListener('click', (e) => { e.preventDefault(); e.stopImmediatePropagation(); state.navFold = open ? cat : null; buildNav(); });
      }
      if (open) {
        items.forEach((s) => { const b = el('a', 'sub' + (cur === 'c-' + s.id ? ' on' : '')); b.append(el('bdi', null, pick((TX[s.id] || {}).t) || s.id)); b.href = '#c-' + s.id; nav.append(b); });
        (UNAVAILABLE[cat] || []).forEach((x) => nav.append(el('span', 'soon', x + ' ' + t('unavailable'))));
      }
    });
    const altsA = el('a', 'cat'); altsA.href = 'alts.html'; altsA.textContent = t('navAlts'); nav.append(altsA);
    nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { document.querySelector('.index').classList.remove('open'); }));
    nav.querySelectorAll('a.sub').forEach((a) => { const id = (a.getAttribute('href') || '').replace('#c-', ''); if (state.specById[id]) hookPreview(a, id); });
    const on = nav.querySelector('a.sub.on'); if (on && window.innerWidth > 900) on.scrollIntoView({ block: 'nearest' });
  }
  function route() {
    if (!state.d) return;
    state.navFold = null; // a new page always shows its category list open
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith('c-') && state.specById[h.slice(2)]) showChart(h.slice(2));
    else if (h.startsWith('cat-') && I.CATS[h.slice(4)]) showCategory(h.slice(4));
    else showHome();
    buildNav();
  }
  function buildAll() {
    const pm = (n) => { if (performance.mark) performance.mark(n); };
    pm('btc-derive0'); state.d = derive(state.raw); pm('btc-derive1');
    loadFunding(); // Binance funding history for the Funding Rate chart, loaded in the background
    state.rawMap = {}; Object.keys(state.raw).forEach((k) => { if (state.raw[k]) state.rawMap[k] = new Map(state.raw[k].map(([a, b]) => [Math.floor(a / DAY) * DAY, b])); });
    if (fin(state.live.price)) applyLiveToData(state.live.price);
    state.specs = specs(state.d);
    state.specById = Object.fromEntries(state.specs.map((s) => [s.id, s])); pm('btc-specs');
    route(); pm('btc-route');
    updateCards(); renderMeta(); pm('btc-cards');
  }

  // ---------- metric cards ----------
  // ---------- visual metric cards (gauge / progress bar + 1-year sparkline) ----------
  const SVGNS = 'http://www.w3.org/2000/svg';
  const ZC = { g: '#16a34a', lg: '#84cc16', y: '#eab308', o: '#f97316', r: '#dc2626' };
  // semicircle gauge: bands = [[upTo, color], ...] over [min, max]; value drawn as a needle
  function gaugeSVG(v, min, max, bands, w = 120) {
    const h = w * 0.58, cx = w / 2, cy = w * 0.52, R = w * 0.42, sw = w * 0.1;
    const ang = (x) => Math.PI * (1 - (Math.min(max, Math.max(min, x)) - min) / (max - min));
    const pt = (a, r) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
    let from = min, out = '';
    bands.forEach(([to, col]) => {
      const a0 = ang(from), a1 = ang(Math.min(to, max)); const [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R);
      out += '<path d="M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A' + R + ' ' + R + ' 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + '" stroke="' + col + '" stroke-width="' + sw + '" fill="none"/>';
      from = to;
    });
    if (fin(v)) { const [nx, ny] = pt(ang(v), R - sw * 0.2); out += '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="#1f2430" stroke-width="2.5" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (sw * 0.45) + '" fill="#1f2430"/>'; }
    return '<svg class="gauge" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + out + '</svg>';
  }
  function sparkSVG(vals, color, w = 120, h = 30) {
    const v = (vals || []).filter(fin); if (v.length < 2) return '';
    const lo = Math.min(...v), hi = Math.max(...v), k = (hi - lo) || 1;
    const pts = v.map((x, i) => (i / (v.length - 1) * w).toFixed(1) + ',' + (h - 2 - (x - lo) / k * (h - 4)).toFixed(1)).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" width="100%" height="' + h + '" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  }
  function barHTML(frac, color) { return '<div class="pbar"><span style="width:' + Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%;background:' + color + '"></span></div>'; }
  const last365 = (c, arr) => { if (!arr) return []; const n = arr.length, out = []; for (let i = Math.max(0, n - 365); i < n; i += 3) out.push(arr[i]); return out; };
  // o = { value, text, zone: 'ok'|'bad'|'', gauge: [v,min,max,bands], bar: [frac,color], spark: [] }
  const ETH_OWNED = new Set(['mvrvz', 'nupl', 'wma', 'mayer', 'rsiw']);
  function setCard(key, o) {
    const c = document.querySelector('[data-card="' + key + '"]'); if (!c) return;
    if (window.__cardAsset === 'ETH' && ETH_OWNED.has(key)) return; // these cards show ETH values (assets/snapshot.js) while ETH is selected
    if (typeof o !== 'object') o = { value: o };
    c.querySelector('.v').textContent = o.value;
    const z = c.querySelector('.z'); z.textContent = o.text || '';
    z.className = 'z ' + (o.zone === 'ok' ? 'zok' : o.zone === 'bad' ? 'zbad' : 'zneu');
    let vis = c.querySelector('.vis'); if (!vis) { vis = el('div', 'vis'); c.insertBefore(vis, z); }
    let html = '';
    if (o.gauge) html += gaugeSVG.apply(null, o.gauge);
    if (o.bar) html += barHTML(o.bar[0], o.bar[1]);
    vis.innerHTML = html;
    let sp = c.querySelector('.sp'); if (!sp) { sp = el('div', 'sp'); c.append(sp); }
    sp.innerHTML = o.spark ? sparkSVG(o.spark, o.zone === 'ok' ? ZC.g : o.zone === 'bad' ? ZC.r : '#f7931a') : '';
    c.classList.toggle('c-ok', o.zone === 'ok'); c.classList.toggle('c-bad', o.zone === 'bad');
    if (!c.dataset.linked) { c.dataset.linked = '1'; const id = { mayer: 'mayer', mvrv: 'mvrv', mvrvz: 'mvrvz', nupl: 'nupl', puell: 'puell', pl: 'powerlaw', pi: 'pi', wma: 'wma200', rsiw: 'rsiw', halving: 'halvingprog', exbal: 'exbal', thermo: 'mcapthermo', s2fdef: 's2fratio', heat200: 'heat200', s2f: 's2f', hashrate: 'hash', adrbal: 'adrbal', efloor: 'efloor', risk: 'risk', macro: 'macroboard', breadth: 'breadth', floors: 'floors', rloss: 'rloss', etfflow: 'etfflow' }[key]; if (id) { c.dataset.tipId = id; c.tabIndex = 0; const go = () => { if (window.__cardAsset === 'ETH' && ETH_OWNED.has(key)) location.href = 'snapshot.html?a=ETH#tf-w1'; else location.hash = '#c-' + id; }; c.addEventListener('click', go); c.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); } }
  }
  // market breadth card (2026-12-08, Moshe): % of ~60 large coins above their 200-day average + the coins that qualify; click → the breadth chart with the full list
  function breadthCard() {
    const he = I.lang === 'he', B = window.__br;
    if (!B || !B.series || !B.series.length) { if (window.__brP && !window.__brWait) { window.__brWait = 1; window.__brP.then(() => breadthCard()); } setCard('breadth', '…'); return; }
    const S = B.series, v = S[S.length - 1][1], C = B.coins || [], up = C.filter((c) => c.d200 > 0), near = C.filter((c) => c.d200 <= 0).slice(0, 3);
    const zone = v <= 20 ? 'ok' : v >= 80 ? 'bad' : '';
    const list = up.length ? (he ? 'מעל: ' : 'Above: ') + up.slice(0, 5).map((c) => c.s).join(', ') + (up.length > 5 ? ' +' + (up.length - 5) : '') : (he ? 'אף מטבע מעל הממוצע' : 'No coin above the average');
    const nr = near.length ? (he ? ' · הכי קרובים: ' : ' · closest: ') + near.map((c) => c.s).join(', ') : '';
    setCard('breadth', { value: Math.round(v) + '%', text: (v <= 20 ? (he ? 'מכירת יתר רחבה. ' : 'Broad oversold. ') : v >= 80 ? (he ? 'שוק מתוח. ' : 'Stretched market. ') : '') + list + nr, zone,
      gauge: [v, 0, 100, [[20, ZC.g], [40, ZC.lg], [60, ZC.y], [80, ZC.o], [100, ZC.r]]], spark: S.slice(-365).map((r) => r[1]) });
  }
  // upcoming macro events (data/macro_calendar.json: official Fed and BLS dates) — also on the snapshot page
  function macroCalFill(slot, he) {
    if (!window.__mcP) window.__mcP = (async () => { for (const b of bases()) { try { const j = await window.BTC_BOOT.getJSON(b + 'macro_calendar.json'); if (j && j.events) return j; } catch (_) { /* next */ } } return null; })();
    window.__mcP.then((j) => {
      if (!j) return; const now = Date.now(), up = j.events.filter((e) => Date.parse(e.at) > now - 3 * 3600e3).slice(0, 6); if (!up.length) return;
      const NM = { fomc: he ? 'החלטת הריבית של הפד (FOMC)' : 'Fed rate decision (FOMC)', cpi: he ? 'מדד המחירים לצרכן (CPI)' : 'US CPI', jobs: he ? 'דוח התעסוקה בארה"ב' : 'US jobs report', optexp: he ? 'פקיעת אופציות רבעונית (Deribit)' : 'Quarterly options expiry (Deribit)' };
      const SR = { fomc: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm', cpi: 'https://www.bls.gov/schedule/news_release/cpi.htm', jobs: 'https://www.bls.gov/schedule/news_release/empsit.htm', optexp: 'liq.html#options' };
      const fmt = (t) => new Date(t).toLocaleString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      const inD = (t) => { const d0 = Math.round((Date.parse(t) - now) / 86400e3); return d0 <= 0 ? (he ? 'היום' : 'today') : d0 === 1 ? (he ? 'מחר' : 'tomorrow') : (he ? 'בעוד ' + d0 + ' ימים' : 'in ' + d0 + ' days'); };
      slot.innerHTML = '<div class="mx-watch"><b>📅 ' + (he ? 'אירועי מאקרו קרובים (שעון ישראל)' : 'Upcoming macro events (Israel time)') + '</b> <span class="muted" style="font-size:12.5px">' + (he ? '· יום לפני כל אירוע מגיעה התראה בפעמון 🔔' : '· an alert comes in the bell 🔔 the day before') + '</span>' +
        '<table class="heat mx-cal" style="margin-top:6px"><tbody>' + up.map((e) => '<tr><td><b>' + NM[e.type] + '</b>' + (e.ref ? ' <span class="muted">(' + (he ? 'עבור ' : 'for ') + e.ref + ')</span>' : '') + (e.tentative ? ' <span class="muted">' + (he ? '· מועד זמני' : '· tentative') + '</span>' : '') + '</td><td>' + fmt(e.at) + '</td><td>' + inD(e.at) + '</td><td><a href="' + SR[e.type] + '" target="_blank" rel="noopener">' + (e.type === 'fomc' ? 'Federal Reserve' : e.type === 'optexp' ? 'Deribit' : 'BLS') + ' ↗</a></td></tr>').join('') + '</tbody></table></div>';
    });
  }
  // repaint a live box without closing what the reader opened (<details>) and without touching it when nothing changed (2026-12-08)
  function keepOpenHTML(node, h) {
    if (!h || node.__lastH === h) return; const open = [...node.querySelectorAll('details')].map((d) => d.open);
    node.innerHTML = h; node.__lastH = h; node.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; });
  }
  // on-chain cards (2026-12-08, Moshe approved items 6–8 of the dashboard research): price floors, realized loss, ETF flows — data/oc_bg.json
  function ocCards(price) {
    const F = window.__ocFn, he = I.lang === 'he';
    if (!F || !window.__ocBg) { ['floors', 'rloss', 'etfflow'].forEach((k) => setCard(k, '…')); if (window.__ocBgP && !window.__ocWait) { window.__ocWait = 1; window.__ocBgP.then(() => updateCards()); } return; }
    const u = (v) => (fin(v) ? '$' + (v >= 1e4 ? (v / 1e3).toFixed(1) + 'K' : Math.round(v).toLocaleString('en-US')) : '—'), last = (q) => (q && q.y && q.y.length ? q.y[q.y.length - 1] : NaN);
    // floors: price against realized price, with balanced (deepest floor), short-term holder cost basis and True Market Mean
    try {
      const X = F.floorS(), rp = last(X.rp), bal = last(X.bal), tmm = last(X.tmm), sth = last(F.ocS('sthrp')), r = price / rp;
      if (fin(r)) {
        const pos = price < bal ? (he ? 'מתחת לרצפה המאוזנת: אזור התחתיות העמוק ביותר' : 'below the balanced floor: the deepest bottom zone')
          : price < rp ? (he ? 'מתחת לממומש: "תהליך התחתית"' : 'below realized: the "bottoming process"')
          : fin(sth) && price < sth ? (he ? 'מעל הממומש, מתחת לעלות הקונים האחרונים' : 'above realized, below recent buyers\' cost')
          : price < tmm ? (he ? 'מעל עלות הקונים האחרונים' : 'above recent buyers\' cost') : (he ? 'מעל ממוצע השוק: מגמה בריאה' : 'above the market mean: healthy trend');
        const lv = (he ? 'ממומש ' : 'realized ') + u(rp) + (he ? ' · מאוזן ' : ' · balanced ') + u(bal) + (fin(sth) ? ' · STH ' + u(sth) : '') + (he ? ' · ממוצע שוק ' : ' · mean ') + u(tmm) + (fin(state.efNow) ? (he ? ' · עלות כרייה ' : ' · mining cost ') + u(state.efNow) : '');
        const sp = X.rp.x.slice(-365).map((t, i, a) => at(state.d.P, t) / X.rp.y[X.rp.y.length - a.length + i]);
        setCard('floors', { value: (r >= 1 ? '+' : '−') + Math.abs((r - 1) * 100).toFixed(0) + '%', text: pos + ' · ' + lv,
          zone: price < rp ? 'ok' : fin(tmm) && price > tmm * 1.5 ? 'bad' : '', gauge: [r, 0.5, 2.5, [[fin(bal) ? Math.max(0.55, bal / rp) : 0.75, '#2563eb'], [1, ZC.g], [1.5, ZC.y], [2, ZC.o], [2.5, ZC.r]]], spark: sp });
      } else setCard('floors', '—');
    } catch (e) { console.warn(e); setCard('floors', '—'); }
    // realized loss: 7-day average vs its 1-year median (3× and more = capitulation)
    try {
      const R = F.rlS(); if (!R) throw new Error('no rl');
      const n = R.x.length, v7 = R.m7[n - 1], yr = R.m7.slice(Math.max(0, n - 365), n - 1).filter(fin).sort((a, b) => a - b), med = yr[yr.length >> 1], m = v7 / med;
      const l30 = R.m7.slice(-30).filter(fin), pk = l30.length ? Math.max(...l30) / med : NaN, big = (v) => (v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + 'B' : '$' + Math.round(v / 1e6) + 'M');
      const ph = m >= 3 ? (he ? 'כניעה: מחזיקים מוכרים בהפסד חריג' : 'capitulation: holders selling at an extreme loss') : m >= 1.5 ? (he ? 'הפסדים גבוהים מהרגיל' : 'losses above normal') : (he ? 'אין גל מכירות בהפסד' : 'no loss-selling wave');
      setCard('rloss', { value: '×' + m.toFixed(1), text: ph + ' · ' + big(v7) + (he ? ' ביום (ממוצע שבוע)' : ' a day (weekly avg)') + (fin(pk) && pk >= 3 && m < 3 ? (he ? ' · שיא החודש פי ' : ' · month peak ×') + pk.toFixed(1) : ''),
        zone: m >= 3 ? 'ok' : '', gauge: [Math.min(m, 6), 0, 6, [[0.7, ZC.lg], [1.5, ZC.y], [3, ZC.o], [6, ZC.g]]], spark: R.m7.slice(-365).filter(fin) });
    } catch (e) { setCard('rloss', '—'); }
    // spot ETF flows: last 21 trading days (BTC), last week and the current streak
    try {
      const f = F.ocS('etff'); if (!f.y.length) throw new Error('no etf'); const n = f.y.length, sum = (k) => f.y.slice(Math.max(0, n - k)).reduce((a, b) => a + b, 0), d1 = f.y[n - 1], w = sum(5), m = sum(21);
      let st = 0; for (let i = n - 1; i >= 0 && Math.sign(f.y[i]) === Math.sign(d1); i--) st++;
      const b = (v) => (v >= 0 ? '+' : '−') + Math.abs(Math.round(v)).toLocaleString('en-US');
      let cum = 0; const sp = f.y.slice(-120).map((v) => (cum += v));
      setCard('etfflow', { value: b(m) + ' BTC', text: (m >= 0 ? (he ? 'המוסדיים קונים' : 'institutions buying') : (he ? 'המוסדיים מוכרים' : 'institutions selling')) + (he ? ' · שבוע ' : ' · week ') + b(w) + ' · ' + st + (he ? (d1 >= 0 ? ' ימי כניסות ברצף' : ' ימי יציאות ברצף') : (d1 >= 0 ? ' days of inflows in a row' : ' days of outflows in a row')),
        zone: m > 0 ? 'ok' : m < 0 ? 'bad' : '', spark: sp });
    } catch (e) { setCard('etfflow', '—'); }
  }
  function lastFin(arr) { if (!arr) return NaN; for (let i = arr.length - 1; i >= 0; i--) if (fin(arr[i])) return arr[i]; return NaN; }
  function updateCards() {
    const d = state.d; if (!d) return;
    try { breadthCard(); } catch (e) { console.warn(e); }
    const price = fin(state.live.price) ? state.live.price : d.P.v[d.P.v.length - 1];
    const tt = todayT();
    const GRY = [[1, ZC.g], [2, ZC.y], [99, ZC.r]];
    const mayer = price / lastFin(d.sma200);
    setCard('mayer', { value: mayer.toFixed(2), text: mayer < 0.8 ? t('zCheap') : mayer > 2.4 ? t('zExp') : t('zNeutral'), zone: mayer < 0.8 ? 'ok' : mayer > 2.4 ? 'bad' : '',
      gauge: [mayer, 0, 3, [[0.8, ZC.g], [1.6, ZC.lg], [2.4, ZC.y], [3, ZC.r]]], spark: last365(d.P, d.mayer) });
    const w = price / lastFin(d.sma1400) - 1;
    setCard('wma', { value: pctFmt(w, 0), text: w < 0 ? t('zBelowWma') : t('avg') + ': ' + usd(lastFin(d.sma1400)), zone: w < 0 ? 'ok' : w > 3 ? 'bad' : '',
      gauge: [w, -0.5, 4, [[0, ZC.g], [1, ZC.lg], [2.5, ZC.y], [4, ZC.r]]], spark: last365(d.P, d.P.v.map((x, i) => x / d.sma1400[i] - 1)) });
    if (d.RP) {
      const rp = lastFin(d.RP), mv = price / rp;
      setCard('mvrv', { value: mv.toFixed(2), text: mv < 1 ? t('zBelowCost') : mv > 3.5 ? t('zTop') : 'Realized: ' + usd(rp), zone: mv < 1 ? 'ok' : mv > 3.5 ? 'bad' : '',
        gauge: [mv, 0, 4, [[1, ZC.g], [2, ZC.lg], [3, ZC.y], [4, ZC.r]]], spark: last365(d.c.mvrv, d.c.mvrv.v) });
      const nu = 1 - 1 / mv; const zones = pick(I.UI.nuplZones); const zi = nu < 0 ? 0 : nu < 0.25 ? 1 : nu < 0.5 ? 2 : nu < 0.75 ? 3 : 4;
      setCard('nupl', { value: nu.toFixed(2), text: zones[zi], zone: zi <= 1 ? 'ok' : zi === 4 ? 'bad' : '',
        gauge: [nu, -0.25, 1, [[0, ZC.g], [0.25, ZC.lg], [0.5, ZC.y], [0.75, ZC.o], [1, ZC.r]]], spark: last365(d.c.mvrv, d.nupl) });
    } else { setCard('mvrv', '—'); setCard('nupl', '—'); }
    if (d.Z && d.c.supply && d.c.mvrv) {
      const z = (price * lastFin(d.c.supply.v) - lastFin(d.c.market_cap.v) / lastFin(d.c.mvrv.v)) / d.mcSd;
      setCard('mvrvz', { value: z.toFixed(2), text: z < 0 ? t('zBottom') : z > 7 ? t('zTop') : t('zNeutral'), zone: z < 0 ? 'ok' : z > 7 ? 'bad' : '',
        gauge: [z, -1, 9, [[0, ZC.g], [3, ZC.lg], [5, ZC.y], [7, ZC.o], [9, ZC.r]]], spark: last365(d.c.market_cap, d.Z) });
    } else setCard('mvrvz', '—');
    if (d.puell) { const p = lastFin(d.puell); setCard('puell', { value: p.toFixed(2), text: p < 0.5 ? t('zCheap') : p > 4 ? t('zExp') : t('zNeutral'), zone: p < 0.5 ? 'ok' : p > 4 ? 'bad' : '',
      gauge: [p, 0, 5, [[0.5, ZC.g], [1.5, ZC.lg], [3, ZC.y], [4, ZC.o], [5, ZC.r]]], spark: last365(d.c.miners_revenue, d.puell) }); }
    else setCard('puell', '—');
    const fit = d.plFit(tt), pos = (Math.log10(price) - Math.log10(fit) - d.plMin) / (d.plMax - d.plMin);
    setCard('pl', { value: pctFmt(price / fit - 1, 0), text: t('model') + ': ' + usd(fit) + ' · ' + Math.round(pos * 100) + '% ' + t('ofRange'), zone: pos < 0.2 ? 'ok' : pos > 0.8 ? 'bad' : '',
      gauge: [pos, 0, 1, [[0.2, ZC.g], [0.4, ZC.lg], [0.6, ZC.y], [0.8, ZC.o], [1, ZC.r]]], spark: last365(d.P, d.plRes.map((r) => (r - d.plMin) / (d.plMax - d.plMin))) });
    const pi = lastFin(d.sma111) / (2 * lastFin(d.sma350));
    setCard('pi', { value: Math.round(pi * 100) + '%', text: pi >= 0.98 ? t('zNearPi') : t('zFarPi'), zone: pi >= 0.98 ? 'bad' : '',
      bar: [pi, pi >= 0.9 ? ZC.r : pi >= 0.75 ? ZC.y : ZC.g], spark: last365(d.P, d.sma111.map((x, i) => x / (2 * d.sma350[i]))) });
    const wv = d.weekly.v.slice(); wv[wv.length - 1] = price; const rwArr = rsiArr(wv); const rw = lastFin(rwArr);
    setCard('rsiw', { value: rw.toFixed(1), text: rw >= 70 ? t('rsiHigh') : rw <= 30 ? t('rsiLow') : t('zNeutral'), zone: rw >= 70 ? 'bad' : rw <= 30 ? 'ok' : '',
      gauge: [rw, 0, 100, [[30, ZC.g], [45, ZC.lg], [55, ZC.y], [70, ZC.o], [100, ZC.r]]], spark: rwArr.slice(-52) });
    const H = HALVINGS[HALVINGS.length - 1], toNext = Math.round((NEXT_HALVING_EST - tt) / DAY), since = Math.round((tt - H) / DAY), frac = since / ((NEXT_HALVING_EST - H) / DAY);
    const mo = since / 30.44, he = I.lang === 'he'; // historical phases: bottoms came 26-30 months after the halving, tops 16-18
    const phase = mo < 12 ? (he ? 'התרחבות' : 'expansion') : mo < 16 ? (he ? 'שוק שורי מאוחר' : 'late bull') : mo < 20 ? (he ? 'אזור שיאים היסטורי' : 'historical top zone') : mo < 26 ? (he ? 'שוק דובי' : 'bear market') : mo < 34 ? (he ? 'אזור תחתית היסטורי' : 'historical bottom zone') : (he ? 'צבירה' : 'accumulation');
    setCard('halving', { value: since.toLocaleString('en-US'), text: phase + (toNext > 0 ? ' · ' + t('nextHalving', { n: toNext.toLocaleString('en-US') }) : ''), zone: mo >= 26 || mo < 16 ? 'ok' : 'bad', bar: [frac, '#f7931a'] });
    const hc = document.querySelector('[data-card="halving"] .vis'); if (hc) hc.insertAdjacentHTML('beforeend', '<div class="pcap">' + t('cycleProg', { n: Math.round(frac * 100) }) + '</div>');
    // glassnode-style cards
    const chg30 = (c) => { const v = c.v, a = lastFin(v); let b = NaN; for (let i = v.length - 31; i >= 0; i--) if (fin(v[i])) { b = v[i]; break; } return [a, a - b, a / b - 1]; };
    const big = (x) => (x >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(1) + 'k' : x.toFixed(0));
    const sg = (x) => (x >= 0 ? '+' : '−') + big(Math.abs(x));
    const L30 = I.lang === 'he' ? '30 יום: ' : '30d: ';
    if (d.c.ex_bal) { const [a, dd, pc] = chg30(d.c.ex_bal);
      setCard('exbal', { value: big(a) + ' BTC', text: L30 + sg(dd) + ' (' + pctFmt(pc, 1) + ')', zone: dd < 0 ? 'ok' : dd > 0 ? 'bad' : '', spark: last365(d.c.ex_bal, d.c.ex_bal.v) }); } else setCard('exbal', '—');
    if (d.thermo && d.c.market_cap) { const R = d.c.miners_revenue, r = d.thermo.map((th, i) => at(d.c.market_cap, tAt(R, i)) / th), v = lastFin(r);
      setCard('thermo', { value: v.toFixed(1), text: v < 6 ? t('zCheap') : v > 25 ? t('zExp') : t('zNeutral'), zone: v < 6 ? 'ok' : v > 25 ? 'bad' : '', gauge: [v, 0, 40, [[6, ZC.g], [12, ZC.lg], [25, ZC.y], [32, ZC.o], [40, ZC.r]]], spark: last365(R, r) }); } else setCard('thermo', '—');
    if (d.s2f463 && d.supX) { const S = { t0: d.supX.t0, v: d.s2f463 }, m = at(S, tt), v = price / m;
      setCard('s2fdef', { value: v.toFixed(2), text: (I.lang === 'he' ? 'מודל: ' : 'Model: ') + usd(m), zone: v < 1 ? 'ok' : v > 3 ? 'bad' : '', gauge: [v, 0, 4, [[1, ZC.g], [2, ZC.lg], [3, ZC.y], [4, ZC.r]]], spark: last365(d.P, d.P.v.map((x, i) => x / at(S, tAt(d.P, i)))) }); } else setCard('s2fdef', '—');
    { // 200-week MA heatmap: monthly % increase of the 200WMA (colour scale 0-16% like Look Into Bitcoin)
      const w = d.sma1400, i = w.length - 1, g = (w[i] / w[i - 30] - 1) * 100;
      const col = g < 2 ? '#1e40af' : g < 4 ? '#0098ff' : g < 7 ? '#2cc98a' : g < 10 ? '#e6d200' : g < 13 ? '#ff6f00' : '#e11d1d';
      setCard('heat200', { value: (g >= 0 ? '+' : '') + g.toFixed(2) + '%', text: (I.lang === 'he' ? 'גידול חודשי · ממוצע: ' : 'Monthly rise · MA: ') + usd(w[i]), zone: g < 4 ? 'ok' : g > 10 ? 'bad' : '',
        gauge: [Math.max(0, g), 0, 16, [[2, '#6a1b9a'], [4, '#1e40af'], [7, '#2cc98a'], [10, '#e6d200'], [13, '#ff6f00'], [16, '#e11d1d']]], spark: last365(d.P, w.map((x, k) => (k >= 30 ? (x / w[k - 30] - 1) * 100 : NaN))) });
      const hc = document.querySelector('[data-card="heat200"] .v'); if (hc) hc.style.color = col;
    }
    if (d.s2f463 && d.supX) { const S = { t0: d.supX.t0, v: d.s2f463 }, m = at(S, tt);
      setCard('s2f', { value: usd(m), text: (I.lang === 'he' ? 'מחיר מול המודל: ×' : 'Price vs model: ×') + (price / m).toFixed(2), zone: price < m ? 'ok' : price > 3 * m ? 'bad' : '', spark: last365(d.P, d.P.v.map((x, k) => at(S, tAt(d.P, k)))) }); } else setCard('s2f', '—');
    if (d.c.hash_rate) { const [a, , pc] = chg30({ v: sma(d.c.hash_rate.v, 7) }); // 7-day average: the daily estimate is noisy
      setCard('hashrate', { value: (a / 1e6).toFixed(0) + ' EH/s', text: L30 + pctFmt(pc, 1), zone: pc > 0 ? 'ok' : pc < -0.1 ? 'bad' : '', spark: last365(d.c.hash_rate, sma(d.c.hash_rate.v, 7)) }); } else setCard('hashrate', '—');
    if (d.c.adr_bal) { const [a, dd, pc] = chg30(d.c.adr_bal);
      setCard('adrbal', { value: big(a), text: L30 + sg(dd) + ' (' + pctFmt(pc, 1) + ')', zone: dd > 0 ? 'ok' : '', spark: last365(d.c.adr_bal, d.c.adr_bal.v) }); } else setCard('adrbal', '—');
    // electric floor (Bitbo method): what it costs miners in electricity to make 1 BTC; price under it = miners lose money on power
    { const ef = efloor(d.c.difficulty, EF_KWH);
      if (ef) { const fl = lastFin(ef.v), r = price / fl, he = I.lang === 'he';
        state.efNow = fl;
        setCard('efloor', { value: usd(fl), text: (r >= 1 ? (he ? 'המחיר ' + pctFmt(r - 1, 1) + ' מעל העלות' : 'Price ' + pctFmt(r - 1, 1) + ' above the cost') : (he ? 'המחיר ' + pctFmt(1 - r, 1).replace('+', '') + ' מתחת לעלות: כורים מפסידים' : 'Price ' + pctFmt(1 - r, 1).replace('+', '') + ' below the cost: miners lose')),
          zone: r < 1.15 ? 'ok' : r > 3 ? 'bad' : '', gauge: [r, 0, 4, [[1, ZC.g], [1.5, ZC.lg], [2.5, ZC.y], [3, ZC.o], [4, ZC.r]]],
          spark: last365(d.c.difficulty, d.c.difficulty.v.map((_, i) => at(d.P, tAt(d.c.difficulty, i)) / ef.v[i])) }); } else setCard('efloor', '—'); }
    try { ocCards(price); } catch (e) { console.warn(e); } // after the electricity floor: the floors card shows it too
    // risk model card (data/risk_sum.json + risk_meta.json)
    { const R = d.c.risk_sum, v = R ? lastFin(R.v) : NaN, m = window.__riskMeta;
      if (fin(v)) { const he = I.lang === 'he', b = v < 0.2 ? 0 : v < 0.4 ? 1 : v < 0.6 ? 2 : v < 0.8 ? 3 : 4;
        const nmB = [['נמוך מאוד: אזור צבירה', 'very low: accumulation zone'], ['נמוך', 'low'], ['בינוני', 'medium'], ['גבוה: לתכנן מימוש', 'high: plan profit-taking'], ['גבוה מאוד: אזור שיאים', 'very high: top zone']][b][he ? 0 : 1];
        const d30 = m && m.hist && m.hist.sum ? m.hist.sum.d30 : NaN;
        state.riskNow = v;
        setCard('risk', { value: v.toFixed(2), text: (he ? 'סיכון ' : 'Risk ') + nmB + (fin(d30) ? (he ? ' · לפני חודש ' : ' · 1M ago ') + d30.toFixed(2) : ''),
          zone: b <= 1 ? 'ok' : b >= 3 ? 'bad' : '', gauge: [v, 0, 1, [[0.2, '#2563eb'], [0.4, ZC.g], [0.6, ZC.y], [0.8, ZC.o], [1, ZC.r]]], spark: last365(R, R.v) }); } else setCard('risk', '—'); }
    // macro board card: supportive minus weighing FRED indicators (window.__macroScore, built with the charts)
    { const sc = window.__macroScore ? window.__macroScore() : null;
      if (sc) { const he = I.lang === 'he', w = sc.score >= 3 ? (he ? 'רוח גבית' : 'tailwind') : sc.score <= -3 ? (he ? 'רוח נגדית' : 'headwind') : (he ? 'מעורב' : 'mixed');
        setCard('macro', { value: (sc.score > 0 ? '+' : '') + sc.score, text: w + ' · ' + sc.up + (he ? ' תומכים, ' : ' supportive, ') + sc.dn + (he ? ' מכבידים' : ' weighing'),
          zone: sc.score >= 3 ? 'ok' : sc.score <= -3 ? 'bad' : '', gauge: [sc.score, -sc.n, sc.n, [[-3, ZC.r], [-1, ZC.o], [1, ZC.y], [3, ZC.lg], [sc.n, ZC.g]]] }); } else setCard('macro', '—'); }
    updateSentiment(price);
    // cycle alerts (assets/snapshot.js → SiteAlerts.cycle): the values behind the Look Into Bitcoin-style alerts, at most once a minute
    if (window.SiteAlerts && Date.now() - (state.lastCycleAlert || 0) > 60000) {
      state.lastCycleAlert = Date.now();
      try {
        const i = d.P.v.length - 1, w200 = lastFin(d.sma1400), g200 = (d.sma1400[i] / d.sma1400[i - 30] - 1) * 100;
        const ma2 = lastFin(d.sma730), pi = lastFin(d.sma111) / (2 * lastFin(d.sma350)), pu = d.puell ? lastFin(d.puell) : NaN;
        const mv = d.c.mvrv ? lastFin(d.c.mvrv.v) : NaN, nu = 1 - 1 / mv, fg = d.c.fng_hist ? lastFin(d.c.fng_hist.v) : NaN;
        const hr = d.hr30 && d.hr60 ? [d.hr30[d.hr30.length - 2] > d.hr60[d.hr60.length - 2], lastFin(d.hr30) > lastFin(d.hr60)] : null;
        const x = Math.log10((tt - toT('2009-01-03')) / DAY), Q = [['Low', -42.7344051, 18.8848209, -1.665895418], ['Purple', -24.55880112, 9.670401613, -0.4892625052], ['Blue', -10.40825994, 2.511421063, 0.4247153653],
          ['Green', -1.720462935, -1.731389223, 0.9491455467], ['Yellow', 3.694966781, -4.242473845, 1.24401693], ['Orange', 7.286244485, -5.806633671, 1.415596372], ['Red', 9.76577013, -6.805647993, 1.515049347]];
        let band = 'Below'; Q.forEach(([nm0, a, b, c]) => { if (price >= Math.pow(10, a + b * x + c * x * x)) band = nm0; });
        window.SiteAlerts.cycle({ price, w200, g200, ma2, pi, pu, nu, fg, hr, band, z: d.Z ? lastFin(d.Z) : NaN, efl: state.efNow || NaN, risk: fin(state.riskNow) ? state.riskNow : NaN });
      } catch (e) { console.warn(e); }
    }
  }


  // ---------- hover popups: what each tile / card means ----------
  (function hoverTips() {
    const box = el('div', 'tipbox'); box.setAttribute('role', 'tooltip'); document.body.append(box);
    const MT = { tr: 'tipTr', cap: 'tipCap', vol: 'tipVol', fng: 'tipFng', dom: 'tipDom', sent: 'tipSent', movers: 'tipMovers', alt: 'tipAlt', trend: 'tipTrend', deriv: 'tipDeriv' };
    const textFor = (n) => {
      if (n.dataset.m) return t(MT[n.dataset.m]) + (n.dataset.m === 'sent' && state.sentList ? '\n\n' + state.sentList : '');
      if (n.dataset.tipId) { const tx = TX[n.dataset.tipId] || {}; return (pick(tx.d) || '') + '\n' + t('tipClick'); }
      return '';
    };
    let cur = null;
    const show = (n) => {
      const txt = textFor(n); if (!txt) return; cur = n;
      box.textContent = txt; box.classList.add('on');
      const r = n.getBoundingClientRect(), bw = Math.min(320, window.innerWidth - 16);
      box.style.maxWidth = bw + 'px';
      const left = Math.max(8, Math.min(window.innerWidth - bw - 8, r.left + r.width / 2 - bw / 2));
      box.style.left = left + 'px';
      const below = r.bottom + 8 + box.offsetHeight < window.innerHeight;
      box.style.top = (below ? r.bottom + 8 : r.top - box.offsetHeight - 8) + window.scrollY + 'px';
    };
    const hide = () => { cur = null; box.classList.remove('on'); };
    const pickNode = (e) => e.target.closest && e.target.closest('#mkt [data-m], #trs [data-m], .cards .card[data-tip-id]');
    document.addEventListener('mouseover', (e) => { const n = pickNode(e); if (n && n !== cur) show(n); else if (!n && cur) hide(); });
    document.addEventListener('focusin', (e) => { const n = pickNode(e); if (n) show(n); });
    document.addEventListener('focusout', hide);
    window.addEventListener('scroll', hide, { passive: true });
    window.addEventListener('hashchange', hide);
  })();

  // ---------- market strip (CoinGecko global + top-100, alternative.me Fear & Greed, own BTC sentiment) ----------

  // ---------- public companies bitcoin treasuries (CoinGecko, every 30 min; double-click → CoinMarketCap) ----------
  const TR_URL = 'https://coinmarketcap.com/charts/bitcoin-treasuries/';
  const TR_COLORS = ['#f7931a', '#3b5bdb', '#12b886', '#fab005', '#ff6b6b', '#15aabf', '#7950f2', '#4c6ef5', '#20c997', '#f783ac'];
  async function loadTreasuries(root) {
    if (!root || !document.body.contains(root)) return;
    let j; try { j = await cgSnap('treasuries', 'https://api.coingecko.com/api/v3/companies/public_treasury/bitcoin'); if (!j || !j.companies) throw new Error('none'); } catch (e) { if (!root.children.length) root.hidden = true; return; }
    const cos = (j.companies || []).filter((c) => c.total_holdings > 0).sort((a, b) => b.total_holdings - a.total_holdings);
    const tot = cos.reduce((s, c) => s + c.total_holdings, 0) || j.total_holdings;
    const fmtN = (v) => Math.round(v).toLocaleString('en-US');
    const short = (v) => (v >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : (v / 1e3).toFixed(0) + 'K');
    const byC = {}; cos.forEach((c) => { const k = c.country || '—'; byC[k] = (byC[k] || 0) + c.total_holdings; });
    const ctry = Object.entries(byC).sort((a, b) => b[1] - a[1]); const top4 = ctry.slice(0, 4), rest = ctry.slice(4).reduce((s, x) => s + x[1], 0);
    const rows = top4.concat(rest > 0 ? [[t('trOthers'), rest]] : []);
    const maxC = rows[0][1];
    const cCols = ['#f7931a', '#3b5bdb', '#15aabf', '#12b886', '#adb5bd'];
    root.innerHTML =       '<div class="tr-grid" title="' + (I.lang === 'he' ? 'לחיצה כפולה: פתיחה ב-CoinMarketCap' : 'Double-click: open on CoinMarketCap') + '">' +
        '<div class="tr-left"><div class="cpanel tr-total"><h4>' + t('trTotal') + '</h4><div class="tr-big">' + short(tot) + ' / 21.0M</div><div class="lbl">' +
          t('trOfSupply', { n: (tot / 21e6 * 100).toFixed(2), c: cos.length, v: '$' + (j.total_value_usd / 1e9).toFixed(1) + 'B' }) + '</div></div>' +
        '<div class="cpanel"><h4>' + t('trCountries') + '</h4><div class="tr-ctry">' + rows.map(([k, v], i) =>
          '<div class="tr-crow"><span class="tr-ck">' + k + '</span><span class="tr-cbar"><i style="width:' + (v / maxC * 100).toFixed(1) + '%;background:' + cCols[i] + '"></i></span><b>' + (v / tot * 100).toFixed(1) + '%</b></div>').join('') + '</div></div></div>' +
        '<div class="cpanel tr-pie"><h4>' + t('trByCo') + '</h4><div class="tr-donut"></div></div>' +
      '</div>';
    const top = cos.slice(0, 10), others = tot - top.reduce((s, c) => s + c.total_holdings, 0);
    const labels = top.map((c) => c.name).concat([t('trOthers')]), vals = top.map((c) => c.total_holdings).concat([others]);
    const P = window.Plotly;
    if (P) P.newPlot(root.querySelector('.tr-donut'), [{ type: 'pie', hole: 0.62, labels, values: vals, sort: false, direction: 'clockwise', rotation: 0,
      marker: { colors: TR_COLORS.concat(['#495057']), line: { color: '#fff', width: 2 } }, textinfo: 'label+percent', textposition: 'outside', automargin: true,
      texttemplate: '%{label} <b>%{percent:.2%}</b>', customdata: vals.map(fmtN), hovertemplate: '%{label}<br>%{customdata} BTC · %{percent:.2%}<extra></extra>', showlegend: false }],
      { margin: { l: 10, r: 10, t: 10, b: 10 }, height: 400, paper_bgcolor: '#fff', font: { family: '"Open Sans", Arial, sans-serif', size: 12, color: '#1f2430' },
        annotations: [{ text: t('trCenter'), showarrow: false, x: 0.5, y: 0.57, xref: 'paper', yref: 'paper', font: { size: 13, color: '#6b7385' } }, { text: '<b>' + fmtN(tot) + '</b>', showarrow: false, x: 0.5, y: 0.47, xref: 'paper', yref: 'paper', font: { size: 24, color: '#1f2430' } }] },
      { displayModeBar: false, responsive: true });
    const grid = root.querySelector('.tr-grid');
    grid.addEventListener('dblclick', () => window.open(TR_URL, '_blank', 'noopener'));
  }

  // ---------- CoinMarketCap-style market panels ----------
  const STABLES = new Set(['USDT', 'USDC', 'DAI', 'FDUSD', 'TUSD', 'USDE', 'USDS', 'PYUSD', 'USDD', 'BUSD', 'USD1', 'RLUSD', 'USDT0', 'BSC-USD', 'WBTC', 'WETH', 'STETH', 'WSTETH', 'WEETH', 'CBBTC', 'XAUT', 'PAXG', 'SUSDE', 'USDTB', 'BUIDL']);
  function buildMarketPanels() {
    const root = document.getElementById('mkt'); if (!root || root.dataset.built === I.lang) return;
    root.dataset.built = I.lang;
    root.innerHTML =
      '<div class="cpanel"><h4>' + t('pStatus') + ' ›</h4><div class="ms-grid">' +
        '<div class="cell tall" data-m="fng"><span class="lbl">' + t('mFng') + '</span><div class="fng"></div></div>' +
        '<div class="cell" data-m="cap"><span class="lbl">' + t('mCap') + '</span><div><b class="val">—</b> <span class="chg"></span></div></div>' +
        '<div class="cell" data-m="vol"><span class="lbl">' + t('mVol') + '</span><div><b class="val">—</b> <span class="chg"></span></div></div>' +
        '<div class="cell" data-m="alt"><span class="lbl">' + t('mAlt') + '</span><div class="alt-row"><b class="val">—</b><div class="alt-bar"><i></i></div></div><div class="alt-ends"><span>' + t('mAltBtc') + '</span><span>' + t('mAltAlt') + '</span></div></div>' +
        '<div class="cell" data-m="dom"><span class="lbl">' + t('mDom') + '</span><div><b class="val">—</b> <span class="chg"></span></div></div>' +
      '</div></div>' +
      '<div class="cpanel" data-m="trend"><h4>' + t('pTrend') + ' ›</h4><ol class="tlist"><li class="muted">…</li></ol></div>' +
      '<div class="cpanel" data-m="deriv"><h4>' + t('pDeriv') + ' ›</h4>' +
        '<div class="dv-top"><div><span class="lbl">' + t('mOI') + '</span><b class="val oi">—</b></div><div><span class="lbl">' + t('mFund') + '</span><b class="val fund">—</b></div><div><span class="lbl">' + t('mLS') + '</span><b class="val ls">—</b><div class="lsbar"><i class="l"></i><i class="s"></i></div></div></div>' +
        '<div class="oibars"></div><div class="lbl mini">' + t('mOIchg') + '</div>' +
        '<div class="dv-bot"><div class="cell"><span class="lbl">' + t('mFutVol') + '</span><b class="val fv">—</b></div><div class="cell"><span class="lbl">' + t('mFundY') + '</span><b class="val fya">—</b></div></div></div>' +
      '<div class="cpanel"><h4>' + t('pSent') + ' ›</h4><div class="ms-grid two">' +
        '<div class="cell" data-m="sent"><span class="lbl">' + t('mSent') + '</span><div class="sentg"></div><div class="lbl mini sfoot"></div></div>' +
        '<div class="cell" data-m="movers"><span class="lbl">' + t('mMovers') + '</span><b class="val">—</b><div class="pbar dual mv"></div><div class="lbl mini mfoot2"></div></div>' +
      '</div></div>';
  }
  const q = (sel) => document.querySelector('#mkt ' + sel);
  const setTxt = (sel, txt, color) => { const n = q(sel); if (n) { n.textContent = txt; if (color) n.style.color = color; } };
  const setHTML = (sel, html) => { const n = q(sel); if (n) n.innerHTML = html; };
  const chip = (x, d = 2) => (fin(x) ? '<span class="chg ' + (x >= 0 ? 'up' : 'dn') + '">' + (x >= 0 ? '▲ ' : '▼ ') + Math.abs(x).toFixed(d) + '%</span>' : '');
  const bigUsd = (v) => (fin(v) ? '$' + (v >= 1e12 ? (v / 1e12).toFixed(2) + 'T' : v >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : (v / 1e6).toFixed(1) + 'M') : '—');
  const FNG_BANDS = [[25, ZC.r], [45, ZC.o], [55, ZC.y], [75, ZC.lg], [100, ZC.g]];
  const scoreWord = (words, s) => words[s < 20 ? 0 : s < 40 ? 1 : s <= 60 ? 2 : s <= 80 ? 3 : 4];
  const scoreColor = (s) => (s < 25 ? ZC.r : s < 45 ? ZC.o : s <= 55 ? '#a16207' : s <= 75 ? '#65a30d' : ZC.g);
  const gaugeBlock = (v, words) => '<div class="gwrap">' + gaugeSVG(v, 0, 100, FNG_BANDS, 118) + '<b class="gnum">' + v + '</b></div><span class="pill" style="background:' + scoreColor(v) + '">' + scoreWord(words, v) + '</span>';
  function updateSentiment(price) {
    const d = state.d; if (!d) return; buildMarketPanels();
    const i = d.P.v.length - 1, wv = d.weekly.v.slice(); wv[wv.length - 1] = price;
    const e12 = ema(wv, 12), e26 = ema(wv, 26), macd = wv.map((_, k) => e12[k] - e26[k]), sig = ema(macd.map((x) => (fin(x) ? x : NaN)), 9);
    const rd = rsiArr(d.P.v), rw = rsiArr(wv);
    const votes = [price > d.sma20[i], price > d.sma50[i], price > d.sma200[i], d.sma50[i] > d.sma200[i], price > d.sma1400[i],
      lastFin(rd) > 50, lastFin(rw) > 50, macd[macd.length - 1] > sig[sig.length - 1], price / d.sma200[i] > 1];
    const up = votes.filter(Boolean).length, s = Math.round(up / votes.length * 100);
    { // the 9 signals with ✓/✗, shown in the hover popup of this tile (hoverTips, data-m="sent")
      const he = I.lang === 'he', u = (x) => '$' + Math.round(x).toLocaleString('en-US'), pr = u(price);
      const lbl = he ? [`מחיר מעל ממוצע 20 יום (${u(d.sma20[i])})`, `מחיר מעל ממוצע 50 יום (${u(d.sma50[i])})`, `מחיר מעל ממוצע 200 יום (${u(d.sma200[i])})`, `ממוצע 50 יום מעל ממוצע 200 יום`, `מחיר מעל ממוצע 200 שבועות (${u(d.sma1400[i])})`,
        `RSI יומי מעל 50 (עכשיו ${lastFin(rd).toFixed(0)})`, `RSI שבועי מעל 50 (עכשיו ${lastFin(rw).toFixed(0)})`, `MACD שבועי מעל קו הסיגנל`, `Mayer Multiple מעל 1 (עכשיו ${(price / d.sma200[i]).toFixed(2)})`]
        : [`Price above the 20-day MA (${u(d.sma20[i])})`, `Price above the 50-day MA (${u(d.sma50[i])})`, `Price above the 200-day MA (${u(d.sma200[i])})`, `50-day MA above the 200-day MA`, `Price above the 200-week MA (${u(d.sma1400[i])})`,
          `Daily RSI above 50 (now ${lastFin(rd).toFixed(0)})`, `Weekly RSI above 50 (now ${lastFin(rw).toFixed(0)})`, `Weekly MACD above its signal line`, `Mayer Multiple above 1 (now ${(price / d.sma200[i]).toFixed(2)})`];
      state.sentList = (he ? `הסימנים עכשיו (מחיר ${pr}):` : `Signals now (price ${pr}):`) + '\n' + lbl.map((x, k) => (votes[k] ? '✓ ' : '✗ ') + x).join('\n');
    }
    setHTML('.sentg', gaugeBlock(s, pick(I.UI.sentWords))); setTxt('.sfoot', t('mSignals', { u: up, n: votes.length }));
  }
  // CoinGecko snapshot saved by GitHub Actions (data/<name>.json); falls back to the live CoinGecko URL
  async function cgSnap(name, liveUrl) {
    for (const b of bases()) { try { const j = await fetchJSON(b + name + '.json?t=' + Math.floor(Date.now() / 60000)); if (j) return j; } catch (_) { /* next */ } }
    return liveUrl ? fetchJSON(liveUrl) : null;
  }
  // CoinMarketCap indices saved by GitHub Actions (data/cmc.json); null when missing or older than 3 hours
  async function loadCmc() {
    for (const b of bases()) {
      try {
        const j = await fetchJSON(b + 'cmc.json?t=' + Math.floor(Date.now() / 60000));
        if (j && j.data && Date.now() / 1000 - j.fetched < 3 * 3600) return j.data;
      } catch (_) { /* next */ }
    }
    return null;
  }
  const num0 = (o, keys) => { if (!o) return NaN; for (const k of keys) { const v = o[k]; if (v != null && fin(+v)) return +v; } return NaN; };
  async function loadMarket() {
    buildMarketPanels();
    const jobs = [];
    const cmc = await loadCmc();
    state.cmc = cmc;
    const srcTag = (on) => { const h = q('.cpanel h4'); if (h) h.dataset.src = on ? 'CoinMarketCap' : 'CoinGecko · alternative.me'; };
    srcTag(!!cmc);
    const G = cmc && cmc.global, U = G && G.quote && G.quote.USD;
    if (U) {
      setTxt('[data-m="cap"] .val', bigUsd(+U.total_market_cap)); setHTML('[data-m="cap"] .chg', chip(+U.total_market_cap_yesterday_percentage_change));
      setTxt('[data-m="vol"] .val', bigUsd(+U.total_volume_24h)); setHTML('[data-m="vol"] .chg', chip(+U.total_volume_24h_yesterday_percentage_change));
      setTxt('[data-m="dom"] .val', (+G.btc_dominance).toFixed(1) + '%'); setHTML('[data-m="dom"] .chg', chip(+G.btc_dominance_24h_percentage_change));
    }
    const fngV = cmc && num0(cmc.fng, ['value']);
    if (fin(fngV)) setHTML('.fng', gaugeBlock(Math.round(fngV), pick(I.UI.fngWords)));
    const altV = cmc && num0(cmc.alt, ['altcoin_index', 'value', 'index', 'altcoin_season_index']);
    if (fin(altV)) { state.altSeason = { v: Math.round(altV), at: Date.now(), cmc: true }; paintAlt(Math.round(altV)); }
    if (!U) jobs.push((async () => {
      const g = (await fetchJSON('https://api.coingecko.com/api/v3/global')).data;
      const cap = g.total_market_cap.usd, vol = g.total_volume.usd;
      setTxt('[data-m="cap"] .val', bigUsd(cap)); setHTML('[data-m="cap"] .chg', chip(g.market_cap_change_percentage_24h_usd));
      setTxt('[data-m="vol"] .val', bigUsd(vol)); setHTML('[data-m="vol"] .chg', '<span class="chg neu">' + t('mOfCap', { n: (vol / cap * 100).toFixed(1) }) + '</span>');
      setTxt('[data-m="dom"] .val', g.market_cap_percentage.btc.toFixed(1) + '%'); setHTML('[data-m="dom"] .chg', '<span class="chg neu">' + t('mEth', { n: g.market_cap_percentage.eth.toFixed(1) }) + '</span>');
    })().catch(() => setTxt('[data-m="cap"] .val', '—')));
    if (!fin(fngV)) jobs.push((async () => {
      const f = (await fetchJSON('https://api.alternative.me/fng/?limit=1')).data;
      setHTML('.fng', gaugeBlock(+f[0].value, pick(I.UI.fngWords)));
    })().catch(() => setHTML('.fng', '<span class="muted">' + t('mUnavailable') + '</span>')));
    jobs.push((async () => {
      const tr = (await fetchJSON('https://api.coingecko.com/api/v3/search/trending')).coins.slice(0, 5);
      setHTML('.tlist', tr.map((c, k) => {
        const it = c.item, dt = it.data || {}, ch = dt.price_change_percentage_24h && dt.price_change_percentage_24h.usd;
        return '<li><a href="https://www.coingecko.com/en/coins/' + encodeURIComponent(it.id) + '" target="_blank" rel="noopener"><span class="rk">' + (k + 1) + '</span><img src="' + it.small + '" alt="" loading="lazy"><b>' + it.symbol + '</b><span class="pr">' + (dt.price ? usdFull(+dt.price) : '') + '</span>' + chip(ch) + '</a></li>';
      }).join(''));
    })().catch(() => setHTML('.tlist', '<li class="muted">' + t('mUnavailable') + '</li>')));
    jobs.push((async () => {
      const F = 'https://fapi.binance.com';
      const [oi, prem, ls, tk, hist] = await Promise.all([fetchJSON(F + '/fapi/v1/openInterest?symbol=BTCUSDT'), fetchJSON(F + '/fapi/v1/premiumIndex?symbol=BTCUSDT'),
        fetchJSON(F + '/futures/data/globalLongShortAccountRatio?symbol=BTCUSDT&period=1h&limit=1'), fetchJSON(F + '/fapi/v1/ticker/24hr?symbol=BTCUSDT'),
        fetchJSON(F + '/futures/data/openInterestHist?symbol=BTCUSDT&period=1h&limit=25')]);
      const mark = +prem.markPrice, fr = +prem.lastFundingRate * 100, oiv = +oi.openInterest * mark;
      const h = hist.map((x) => +x.sumOpenInterestValue), first = h[0], last = h[h.length - 1];
      setHTML('.oi', bigUsd(oiv) + ' ' + chip(first ? (last / first - 1) * 100 : NaN));
      setTxt('.fund', (fr >= 0 ? '+' : '') + fr.toFixed(4) + '%', fr >= 0 ? '#15803d' : '#b91c1c');
      const L = +ls[0].longAccount, S = +ls[0].shortAccount;
      setHTML('.ls', '<span style="color:#15803d">' + Math.round(L * 100) + '%</span> / <span style="color:#b91c1c">' + Math.round(S * 100) + '%</span>');
      const lb = q('.lsbar'); if (lb) { lb.querySelector('.l').style.width = (L * 100) + '%'; lb.querySelector('.s').style.width = (S * 100) + '%'; }
      setTxt('.fv', bigUsd(+tk.quoteVolume));
      const ch = h.slice(1).map((v, k) => v - h[k]), mx = Math.max(...ch.map(Math.abs)) || 1;
      setHTML('.oibars', ch.map((c) => { const hgt = Math.max(6, Math.abs(c) / mx * 100).toFixed(0) + '%'; return '<div class="ob"><div class="top">' + (c >= 0 ? '<i class="up" style="height:' + hgt + '"></i>' : '') + '</div><div class="bot">' + (c < 0 ? '<i class="dn" style="height:' + hgt + '"></i>' : '') + '</div></div>'; }).join(''));
      setTxt('.fya', (fr * 3 * 365 >= 0 ? '+' : '') + (fr * 3 * 365).toFixed(1) + '%', fr >= 0 ? '#15803d' : '#b91c1c');
    })().catch(() => setTxt('.oi', t('mUnavailable'))));
    jobs.push((async () => {
      const snap = await cgSnap('markets', null);
      const m = snap && snap.coins ? snap.coins.slice(0, 100).map((c) => ({ symbol: c.symbol, price_change_percentage_24h: c.ch24 }))
        : await fetchJSON('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&price_change_percentage=24h');
      const ch = m.map((x) => x.price_change_percentage_24h).filter(fin); const g = ch.filter((x) => x > 0).length, frac = g / ch.length;
      const best = m.filter((x) => fin(x.price_change_percentage_24h)).sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
      setTxt('[data-m="movers"] .val', t('mGainers') + ' ' + Math.round(frac * 100) + '%', frac >= 0.5 ? ZC.g : ZC.r);
      setHTML('.mv', '<span style="width:' + (frac * 100).toFixed(1) + '%;background:#16a34a"></span><span style="width:' + ((1 - frac) * 100).toFixed(1) + '%;background:#dc2626"></span>');
      setHTML('.mfoot2', '▲ ' + best[0].symbol.toUpperCase() + ' ' + chip(best[0].price_change_percentage_24h) + ' &nbsp; ▼ ' + best[best.length - 1].symbol.toUpperCase() + ' ' + chip(best[best.length - 1].price_change_percentage_24h));
      loadAltSeason(m);
    })().catch(() => setTxt('[data-m="movers"] .val', t('mUnavailable'))));
    await Promise.allSettled(jobs);
  }
  // altcoin season: top-50 non-stable altcoins that beat BTC over 90 days (Binance daily closes), cached 30 min
  async function loadAltSeason(markets) {
    if (state.altSeason && (state.altSeason.cmc || Date.now() - state.altSeason.at < 30 * 60 * 1000)) return paintAlt(state.altSeason.v);
    const alts = markets.map((x) => x.symbol.toUpperCase()).filter((s) => s !== 'BTC' && !STABLES.has(s)).slice(0, 60);
    const get = async (s) => { try { const k = await fetchJSON('https://data-api.binance.vision/api/v3/klines?symbol=' + s + 'USDT&interval=1d&limit=91'); return k.length >= 91 ? +k[k.length - 1][4] / +k[0][4] - 1 : NaN; } catch (_) { return NaN; } };
    const rb = await get('BTC'); if (!fin(rb)) return;
    const res = [];
    for (let i = 0; i < alts.length && res.filter(fin).length < 50; i += 10) res.push(...(await Promise.all(alts.slice(i, i + 10).map(get))));
    const ok = res.filter(fin).slice(0, 50); if (ok.length < 20) return;
    const v = Math.round(ok.filter((r) => r > rb).length / ok.length * 100);
    state.altSeason = { v, at: Date.now() }; paintAlt(v);
  }
  function paintAlt(v) { setTxt('[data-m="alt"] .val', v + '/100'); const b = q('.alt-bar i'); if (b) b.style.insetInlineStart = 'calc(' + v + '% - 6px)'; }


  // ---------- live price ----------
  function applyLiveToData(price) {
    const d = state.d; if (!d) return; const tt = todayT();
    while (lastT(d.P) < tt) d.P.v.push(d.P.v[d.P.v.length - 1]);
    d.P.v[d.P.v.length - 1] = price;
    if (window.__riskLive) window.__riskLive(price);
  }
  function onLive(price, change, src) {
    if (!fin(price)) return;
    state.live = { price, change, src, at: Date.now() };
    document.getElementById('live-price').textContent = usdFull(price);
    const ch = document.getElementById('live-change');
    ch.textContent = fin(change) ? pctFmt(change / 100, 2) + ' (24h)' : ''; ch.className = 'live-change num ' + (change >= 0 ? 'up' : 'down');
    document.getElementById('live-src').textContent = src ? '· ' + src : '';
    document.getElementById('live-dot').classList.add('on');
    if (!state.d) return;
    applyLiveToData(price);
    const now = Date.now();
    if (now - state.lastLiveChartUpdate >= LIVE_CHART_THROTTLE_MS) {
      state.lastLiveChartUpdate = now; const tt = todayT();
      state.liveSeries.forEach((s) => { try { s.update({ time: tt, value: price }); } catch (_) { /* ignore */ } });
      if (state.candleSeries && state.candleSeries.last) { const c = state.candleSeries.last; c.close = price; c.high = Math.max(c.high, price); c.low = Math.min(c.low, price); try { state.candleSeries.s.update(c); } catch (_) { /* ignore */ } }
      state.legendRenders.forEach((r) => { try { r(null); } catch (_) { /* ignore */ } });
      if (now - (state.lastFigRebuild || 0) >= LIVE_FIG_MS) { state.lastFigRebuild = now; state.charts.forEach((c) => { if (c.rebuild && c.rendered) c.rebuild(); }); }
      updateCards();
    }
  }
  let pollTimer = null, wsFails = 0;
  function startLive() {
    if (window.EMBEDDED_DATA && window.EMBEDDED_DATA.preview) return;
    try {
      const ws = new WebSocket('wss://data-stream.binance.vision/ws/btcusdt@ticker');
      ws.onmessage = (ev) => { try { const m = JSON.parse(ev.data); onLive(+m.c, +m.P, 'Binance'); wsFails = 0; } catch (_) { /* ignore */ } };
      ws.onclose = () => { document.getElementById('live-dot').classList.remove('on'); wsFails++; if (wsFails >= 3) startPolling(); else setTimeout(startLive, 3000 * wsFails); };
      ws.onerror = () => { try { ws.close(); } catch (_) { /* ignore */ } };
    } catch (_) { startPolling(); }
  }
  async function pollOnce() {
    try { const j = await fetchJSON('https://data-api.binance.vision/api/v3/ticker/24hr?symbol=BTCUSDT'); onLive(+j.lastPrice, +j.priceChangePercent, 'Binance'); return; } catch (_) { /* next */ }
    try { const j = await fetchJSON('https://api.coinbase.com/v2/prices/BTC-USD/spot'); onLive(+j.data.amount, NaN, 'Coinbase'); } catch (e) { console.warn('live price failed', e); }
  }
  function startPolling() {
    if (pollTimer) return; pollOnce(); pollTimer = setInterval(pollOnce, 15000);
    setTimeout(() => { wsFails = 0; startLive(); }, 5 * 60 * 1000);
  }

  // ---------- status ----------
  function renderMeta() {
    const m = state.meta || {}; const st = document.getElementById('status'); let txt = '';
    if (m.preview) txt = I.lang === 'he' ? 'תצוגה מקדימה עם נתוני דמה. באתר האמיתי יוצגו הנתונים האמיתיים.' : 'Preview with sample data. The live site shows real data.';
    else if (m.updated) {
      const mins = Math.round((Date.now() - Date.parse(m.updated)) / 60000);
      txt = mins < 1 ? t('updatedNow') : mins === 1 ? t('updatedMin1') : mins < 60 ? t('updatedMins', { n: mins }) : mins < 90 ? t('updatedHour') : t('updatedHours', { n: Math.round(mins / 60) });
      const failed = Object.entries(m.sources || {}).filter(([, v]) => v && v.ok === false).map(([k]) => k);
      if (failed.length) txt += t('staleSources', { list: failed.join(', ') });
    }
    st.textContent = txt; st.classList.toggle('err', false);
    const ml = document.getElementById('meta-line');
    if (ml && m.updated && !m.preview) ml.textContent = t('lastUpdate', { t: new Date(m.updated).toLocaleString(I.lang === 'he' ? 'he-IL' : 'en-GB') });
  }
  async function refreshData(first) {
    try {
      const { raw, meta } = await loadData();
      const stamp = (meta && meta.updated) || JSON.stringify(raw.price && raw.price[raw.price.length - 1]);
      if (!first && stamp === state.builtFor) { state.meta = meta; renderMeta(); return; }
      state.raw = raw; state.meta = meta; state.builtFor = stamp;
      buildAll();
      if (first && performance.mark) performance.mark('btc-built');
    } catch (e) {
      console.error(e);
      if (first) { const st = document.getElementById('status'); st.textContent = t('loadFail'); st.classList.add('err'); }
    }
  }

  // ---------- init ----------
  I.apply();
  document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { I.set(I.lang === 'he' ? 'en' : 'he'); if (state.raw) buildAll(); loadMarket(); paintStyle(); }));
  // chart style switch: Bitbo (default) or Look Into Bitcoin
  function paintStyle() {
    const lib = window.LW_PX && window.LW_PX.chartStyle() === 'lib';
    document.documentElement.dataset.style = lib ? 'lib' : 'bitbo';
    document.querySelectorAll('.style-btn').forEach((b) => { b.textContent = (I.lang === 'he' ? 'סגנון: ' : 'Style: ') + (lib ? 'Look Into Bitcoin' : 'Bitbo'); b.title = I.lang === 'he' ? 'החלפת סגנון התצוגה של הגרפים' : 'Switch the chart style'; });
  }
  document.querySelectorAll('.style-btn').forEach((b) => b.addEventListener('click', () => {
    try { localStorage.setItem('btc-charts-style', window.LW_PX.chartStyle() === 'lib' ? 'bitbo' : 'lib'); } catch (_) { /* ignore */ }
    paintStyle(); if (state.d) route();
  }));
  paintStyle();
  const navSearch = document.getElementById('nav-search');
  if (navSearch) {
    const ph = () => { navSearch.placeholder = I.lang === 'he' ? 'חיפוש גרף…' : 'Search charts…'; };
    ph(); navSearch.addEventListener('input', () => { state.navQ = navSearch.value; buildNav(); });
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', ph));
  }
  window.addEventListener('hashchange', route);
  document.querySelector('.index-toggle').addEventListener('click', (e) => {
    const box = document.querySelector('.index'); const open = !box.classList.contains('open');
    box.classList.toggle('open', open); e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  refreshData(true);
  setInterval(() => refreshData(false), DATA_REFRESH_MS);
  loadMarket(); setInterval(loadMarket, 5 * 60 * 1000);
  startLive();
  setTimeout(() => { if (!fin(state.live.price)) startPolling(); }, 8000);
})();
