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
  const KEYS = ['price', 'market_cap', 'mvrv', 'hash_rate', 'miners_revenue', 'supply', 'difficulty', 'fees_usd', 'fees_btc',
    'n_tx', 'addresses', 'tx_volume_usd', 'block_size', 'cost_per_tx', 'utxo', 'nvt', 'nvts', 'trade_volume',
    'dxy', 'spx', 'gold', 'mstr', 'ndx', 'dji', 'rut', 'silver', 'oil', 'copper', 'tnx', 'vix', 'eurusd', 'tlt',
    'aapl', 'tsla', 'nvda', 'msft', 'amzn', 'googl', 'meta_stock', 'coin', 'mara', 'riot', 'ibit', 'fbtc', 'gbtc', 'arkb',
    'ibit_vol', 'fbtc_vol', 'gbtc_vol', 'arkb_vol'];
  const DATA_REFRESH_MS = 5 * 60 * 1000;
  const LIVE_CHART_THROTTLE_MS = 5000;
  const CAT_ORDER = ['projection', 'ma', 'indicators', 'onchain', 'mining', 'price', 'halving', 'pricedbtc', 'macro', 'etf', 'calc'];
  const UNAVAILABLE = { onchain: ['HODL Waves', 'SOPR', 'Reserve Risk', 'STH Realized Price'], etf: ['ETF Flows'] };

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
    const bust = Math.floor(Date.now() / 60000);
    let lastErr;
    for (const b of bases()) {
      try {
        const meta = await fetchJSON(b + 'meta.json?t=' + bust).catch(() => ({}));
        const res = await Promise.all(KEYS.map((k) => fetchJSON(b + k + '.json?t=' + bust).then((j) => j.series).catch(() => null)));
        if (!res[0]) throw new Error('price data missing at ' + b);
        const raw = {}; KEYS.forEach((k, i) => { raw[k] = res[i]; });
        return { raw, meta };
      } catch (e) { lastErr = e; console.warn(e); }
    }
    throw lastErr || new Error('no data');
  }

  // ---------- derived metrics ----------
  function derive(raw) {
    const d = { c: {} };
    KEYS.forEach((k) => { d.c[k] = contiguous(raw[k]); });
    d.P = d.c.price;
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
      (cfg.lines ? cfg.lines(d) : []).forEach((L) => {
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
    add('price', 'returns', (box) => { box.replaceChildren(monthlyHeat(d)); return { html: true }; }, { wide: true, html: true });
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
    [['ibit', 'IBIT (BlackRock)'], ['fbtc', 'FBTC (Fidelity)'], ['gbtc', 'GBTC (Grayscale)'], ['arkb', 'ARKB (ARK 21Shares)']].forEach(([k, n]) => add('etf', k, etf(k, n)));

    // ===== calculators =====
    add('calc', 'dca', (box) => dcaCalc(box, d), { wide: true, html: true });
    add('calc', 'roicalc', (box) => roiCalc(box, d), { html: true });
    add('calc', 'plcalc', (box) => plCalc(box, d), { html: true });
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
  function monthlyHeat(d) {
    const months = {};
    for (let i = 0; i < d.P.v.length; i++) { const dt = new Date(tAt(d.P, i) * 1000); months[dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0')] = d.P.v[i]; }
    const keys = Object.keys(months).sort(); const ret = {};
    for (let i = 1; i < keys.length; i++) ret[keys[i]] = months[keys[i]] / months[keys[i - 1]] - 1;
    const years = [...new Set(keys.map((k) => +k.slice(0, 4)))].filter((y) => y >= 2011).sort((a, b) => b - a);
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
  const SRC = {
    powerlaw: 'long-term-power-law', plosc: 'power-law-oscillator', rainbow: 'power-law-rainbow', s2f: 'stock-to-flow', s2fratio: 'sf-multiple',
    cycle: 'cycle-repeat', cycle2012: 'cycle-repeat', models: 'price-prediction',
    wma200: 'ma-200w', mayer: 'mayer-multiple', mayerbands: 'mayer-bands', pi: 'pi-cycle-top-estimate', golden: 'golden-ratio', goldencross: '50-200-day-ma', ma4y: '4y-multiple',
    rsid: 'daily-rsi', rsim: 'monthly-rsi', macdw: 'macd', sharpe: 'sharpe-ratio', roi1y: 'price-year-over-year', cagr4y: 'cagr',
    realized: 'realized-price', mvrv: 'mvrv', nupl: 'net-unrealized-profit-loss', mvrvbands: 'mvrv-bands', thermomult: 'thermocap-multiple', nvt: 'nvt', ntx: 'tx-per-day', utxo: 'unspent-outputs',
    hash: 'hash-ribbons', puell: 'puell-multiple', hashprice: 'hash-price', fees: 'fees-per-day', feeshare: 'fees-percent-of-reward',
    history: 'price-history', drawdown: 'price-drawdown-from-all-time-high', daysath: 'days-since-all-time-high', returns: 'monthly-performance', yearly: 'yearly-roi',
    supply: 'inflation', halvingprog: 'price-after-halving', halvingtable: 'halving-dates',
    btcgold: 'btc-gold', spxbtc: 'sp500-btc', mstrbtc: 'mstr-btc',
    dxy: 'dxy', assets: 'sp500-usd-gold-btc', corrspx: 'equities-correlation', tnx: '10yr-treasury', vix: 'vix',
    ibit: 'ibit-holdings', fbtc: 'fbtc-holdings', gbtc: 'gbtc-holdings', arkb: 'arkb-holdings',
    dca: 'dca', roicalc: 'cagr-calculator'
  };
  const srcUrl = (id) => (SRC[id] ? BITBO + SRC[id] + '/' : null);

  const ICON = {
    star: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 17.3l-6.2 3.7 1.6-7L2 9.2l7.1-.6L12 2l2.9 6.6 7.1.6-5.4 4.8 1.6 7z"/></svg>',
    starO: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="M12 17.3l-6.2 3.7 1.6-7L2 9.2l7.1-.6L12 2l2.9 6.6 7.1.6-5.4 4.8 1.6 7z"/></svg>',
    cam: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M9 3L7.2 5H4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9zm3 5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"/></svg>',
    full: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 3h7v2H5v5H3V3zm11 0h7v7h-2V5h-5V3zM3 14h2v5h5v2H3v-7zm16 0h2v7h-7v-2h5v-5z"/></svg>',
    ext: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3zM5 5h6v2H5v12h12v-6h2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"/></svg>',
    dl: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16 6.3 10.3l1.4-1.4 3.3 3.3V3zM4 18h16v2H4z"/></svg>'
  };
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
      else if (!thumb && spec.defRange) built.chart.range = [built.end - (spec.defRange === '4Y' ? 4 : 1) * 365 * DAY, built.end + 20 * DAY];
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
    body.append(el('h3', null, pick(tx.t) || spec.id), el('p', null, pick(tx.d) || ''));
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
      if (spec) setTimeout(() => buildSpec(spec, en.target, true), 0);
    }), { rootMargin: '300px 0px' });
  }
  function showHome() {
    purgeView(); newThumbIO();
    document.getElementById('cards').hidden = false;
    const wrap = document.getElementById('sections'); wrap.replaceChildren();
    const f = favs().filter((id) => state.specById[id]);
    if (f.length) { const sec = el('section', 'sec'); sec.append(el('h2', null, t('favorites'))); const g = el('div', 'tgrid'); f.forEach((id) => g.append(thumbCard(state.specById[id]))); sec.append(g); wrap.append(sec); }
    CAT_ORDER.forEach((cat) => { if (state.specs.some((s) => s.cat === cat)) wrap.append(catSection(cat, state.specs, true)); });
    document.title = t('siteTitle');
  }
  function showCategory(cat) {
    purgeView(); newThumbIO();
    document.getElementById('cards').hidden = true;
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
  function showChart(id) {
    const spec = state.specById[id]; if (!spec) { showHome(); return; }
    purgeView();
    document.getElementById('cards').hidden = true;
    const tx = TX[id] || {};
    const wrap = document.getElementById('sections'); wrap.replaceChildren();
    const page = el('section', 'cp'); page.id = 'c-' + id;
    const top = el('div', 'cp-top');
    const h = el('h1', null, pick(tx.t) || id);
    const status = el('div', 'cp-status');
    top.append(h, status);
    const bar = el('div', 'cp-bar');
    const range = el('select', 'cp-range'); range.setAttribute('aria-label', t('range'));
    RANGES.forEach(([d, k]) => range.append(new Option(t(k), String(d))));
    const actions = el('div', 'cp-actions');
    const url = srcUrl(id);
    if (url) { const a = el('a', 'cp-btn cp-src'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.title = t('viewSourceTitle'); a.innerHTML = ICON.ext; a.append(document.createTextNode(' ' + t('viewSource'))); actions.append(a); }
    const fav = el('button', 'cp-btn'); fav.type = 'button';
    const paintFav = () => { const on = favs().includes(id); fav.innerHTML = on ? ICON.star : ICON.starO; fav.append(document.createTextNode(' ' + t(on ? 'favOn' : 'fav'))); fav.classList.toggle('on', on); };
    fav.addEventListener('click', () => { const f = favs(); const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); setFavs(f); paintFav(); buildNav(); });
    paintFav();
    const cam = el('button', 'cp-btn cp-ico'); cam.type = 'button'; cam.title = t('screenshot'); cam.innerHTML = ICON.cam;
    const full = el('button', 'cp-btn cp-ico'); full.type = 'button'; full.title = t('fullscreen'); full.innerHTML = ICON.full;
    actions.append(fav, cam, full);
    if (!spec.html) bar.append(range);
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
    document.title = (pick(tx.t) || id) + ' · ' + t('siteTitle');

    const built = buildSpec(spec, box, false);
    if (!built) box.replaceChildren(el('div', 'empty', t('noData')));
    state.current = { spec, built };
    if (built && built.chart) {
      const ch = built.chart;
      const def = spec.defRange === '4Y' ? 1460 : spec.defRange === '1Y' ? 365 : 0;
      range.value = String(def);
      range.addEventListener('change', () => { const dd = +range.value; if (!dd || !built.end) ch.timeScale().fitContent(); else ch.timeScale().setVisibleRange({ from: built.end - dd * DAY, to: built.end + 10 * DAY }); });
      if (!built.end) range.disabled = true;
      cam.addEventListener('click', () => window.Plotly.downloadImage(box, { format: 'png', width: 1600, height: 900, filename: 'btc-charts-' + id }));
      dl.append(el('span', 'cp-hint', t('zoomHint')));
      [['CSV', 'csv'], ['XLSX', 'xlsx'], ['JSON', 'json']].forEach(([lbl, kind]) => {
        const b = el('button', 'cp-dl-btn'); b.type = 'button'; b.innerHTML = ICON.dl; b.append(document.createTextNode(' ' + lbl));
        b.addEventListener('click', () => {
          const { head, rows } = ch.exportRows();
          if (kind === 'csv') download(id + '.csv', 'text/csv;charset=utf-8', '﻿' + [head].concat(rows).map((r) => r.map((v) => (/[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v)).join(',')).join('\n'));
          else if (kind === 'json') download(id + '.json', 'application/json', JSON.stringify(rows.map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])))));
          else if (window.XLSX) { const ws = window.XLSX.utils.aoa_to_sheet([head].concat(rows)); const wb = window.XLSX.utils.book_new(); window.XLSX.utils.book_append_sheet(wb, ws, 'data'); window.XLSX.writeFile(wb, id + '.xlsx'); }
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
      status.textContent = parts.join(' · ');
    };
    paintStatus(); state.statusTimer = setInterval(paintStatus, 1000);
  }

  function buildNav() {
    const nav = document.getElementById('index-nav'); nav.replaceChildren();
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
      const a = el('a', 'cat' + (curCat === cat ? ' on' : ''), pick(I.CATS[cat])[0]); a.href = '#cat-' + cat; nav.append(a);
      if (curCat === cat) {
        items.forEach((s) => { const b = el('a', 'sub' + (cur === 'c-' + s.id ? ' on' : '')); b.append(el('bdi', null, pick((TX[s.id] || {}).t) || s.id)); b.href = '#c-' + s.id; nav.append(b); });
        (UNAVAILABLE[cat] || []).forEach((x) => nav.append(el('span', 'soon', x + ' ' + t('unavailable'))));
      }
    });
    const altsA = el('a', 'cat'); altsA.href = 'alts.html'; altsA.textContent = t('navAlts'); nav.append(altsA);
    nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => { document.querySelector('.index').classList.remove('open'); }));
    const on = nav.querySelector('a.sub.on'); if (on && window.innerWidth > 900) on.scrollIntoView({ block: 'nearest' });
  }
  function route() {
    if (!state.d) return;
    const h = decodeURIComponent(location.hash.slice(1));
    if (h.startsWith('c-') && state.specById[h.slice(2)]) showChart(h.slice(2));
    else if (h.startsWith('cat-') && I.CATS[h.slice(4)]) showCategory(h.slice(4));
    else showHome();
    buildNav();
  }
  function buildAll() {
    state.d = derive(state.raw);
    state.rawMap = {}; Object.keys(state.raw).forEach((k) => { if (state.raw[k]) state.rawMap[k] = new Map(state.raw[k].map(([a, b]) => [Math.floor(a / DAY) * DAY, b])); });
    if (fin(state.live.price)) applyLiveToData(state.live.price);
    state.specs = specs(state.d);
    state.specById = Object.fromEntries(state.specs.map((s) => [s.id, s]));
    route();
    updateCards(); renderMeta();
  }

  // ---------- metric cards ----------
  function setCard(key, value, zoneText, zone) {
    const c = document.querySelector('[data-card="' + key + '"]'); if (!c) return;
    c.querySelector('.v').textContent = value;
    const z = c.querySelector('.z'); z.textContent = zoneText || '';
    z.style.color = zone === 'ok' ? 'var(--ok)' : zone === 'bad' ? 'var(--bad)' : 'var(--muted)';
  }
  function lastFin(arr) { if (!arr) return NaN; for (let i = arr.length - 1; i >= 0; i--) if (fin(arr[i])) return arr[i]; return NaN; }
  function updateCards() {
    const d = state.d; if (!d) return;
    const price = fin(state.live.price) ? state.live.price : d.P.v[d.P.v.length - 1];
    const tt = todayT();
    const mayer = price / lastFin(d.sma200);
    setCard('mayer', mayer.toFixed(2), mayer < 0.8 ? t('zCheap') : mayer > 2.4 ? t('zExp') : t('zNeutral'), mayer < 0.8 ? 'ok' : mayer > 2.4 ? 'bad' : '');
    const w = price / lastFin(d.sma1400) - 1;
    setCard('wma', pctFmt(w, 0), w < 0 ? t('zBelowWma') : t('avg') + ': ' + usd(lastFin(d.sma1400)), w < 0 ? 'ok' : '');
    if (d.RP) {
      const rp = lastFin(d.RP), mv = price / rp;
      setCard('mvrv', mv.toFixed(2), mv < 1 ? t('zBelowCost') : mv > 3.5 ? t('zTop') : 'Realized: ' + usd(rp), mv < 1 ? 'ok' : mv > 3.5 ? 'bad' : '');
      const nu = 1 - 1 / mv; const zones = pick(I.UI.nuplZones); const zi = nu < 0 ? 0 : nu < 0.25 ? 1 : nu < 0.5 ? 2 : nu < 0.75 ? 3 : 4;
      setCard('nupl', nu.toFixed(2), zones[zi], zi <= 1 ? 'ok' : zi === 4 ? 'bad' : '');
    } else { setCard('mvrv', '—', ''); setCard('nupl', '—', ''); }
    if (d.Z && d.c.supply && d.c.mvrv) {
      const z = (price * lastFin(d.c.supply.v) - lastFin(d.c.market_cap.v) / lastFin(d.c.mvrv.v)) / d.mcSd;
      setCard('mvrvz', z.toFixed(2), z < 0 ? t('zBottom') : z > 7 ? t('zTop') : t('zNeutral'), z < 0 ? 'ok' : z > 7 ? 'bad' : '');
    } else setCard('mvrvz', '—', '');
    if (d.puell) { const p = lastFin(d.puell); setCard('puell', p.toFixed(2), p < 0.5 ? t('zCheap') : p > 4 ? t('zExp') : t('zNeutral'), p < 0.5 ? 'ok' : p > 4 ? 'bad' : ''); }
    else setCard('puell', '—', '');
    const fit = d.plFit(tt), pos = (Math.log10(price) - Math.log10(fit) - d.plMin) / (d.plMax - d.plMin);
    setCard('pl', pctFmt(price / fit - 1, 0), t('model') + ': ' + usd(fit) + ' · ' + Math.round(pos * 100) + '% ' + t('ofRange'), pos < 0.2 ? 'ok' : pos > 0.8 ? 'bad' : '');
    const pi = lastFin(d.sma111) / (2 * lastFin(d.sma350));
    setCard('pi', Math.round(pi * 100) + '%', pi >= 0.98 ? t('zNearPi') : t('zFarPi'), pi >= 0.98 ? 'bad' : '');
    const wv = d.weekly.v.slice(); wv[wv.length - 1] = price; const rw = lastFin(rsiArr(wv));
    setCard('rsiw', rw.toFixed(1), rw >= 70 ? t('rsiHigh') : rw <= 30 ? t('rsiLow') : t('zNeutral'), rw >= 70 ? 'bad' : rw <= 30 ? 'ok' : '');
    const H = HALVINGS[HALVINGS.length - 1], toNext = Math.round((NEXT_HALVING_EST - tt) / DAY);
    setCard('halving', Math.round((tt - H) / DAY).toLocaleString('en-US'), toNext > 0 ? t('nextHalving', { n: toNext.toLocaleString('en-US') }) : '');
  }

  // ---------- live price ----------
  function applyLiveToData(price) {
    const d = state.d; if (!d) return; const tt = todayT();
    while (lastT(d.P) < tt) d.P.v.push(d.P.v[d.P.v.length - 1]);
    d.P.v[d.P.v.length - 1] = price;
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
    } catch (e) {
      console.error(e);
      if (first) { const st = document.getElementById('status'); st.textContent = t('loadFail'); st.classList.add('err'); }
    }
  }

  // ---------- init ----------
  I.apply();
  document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { I.set(I.lang === 'he' ? 'en' : 'he'); if (state.raw) buildAll(); }));
  window.addEventListener('hashchange', route);
  document.querySelector('.index-toggle').addEventListener('click', (e) => {
    const box = document.querySelector('.index'); const open = !box.classList.contains('open');
    box.classList.toggle('open', open); e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  refreshData(true);
  setInterval(() => refreshData(false), DATA_REFRESH_MS);
  startLive();
  setTimeout(() => { if (!fin(state.live.price)) startPolling(); }, 8000);
})();
