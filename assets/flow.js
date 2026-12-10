/* flow.js — "נפח וזרימה" page (flow.html), v1 (2026-12-09, Moshe).
 * A TradingView-style candlestick chart (Lightweight Charts) with three order-flow tools, computed in the browser from
 * Binance spot klines (free, no key; every kline carries its volume AND the taker-buy volume):
 *   1) Volume Profile, Visible Range (like TradingView's VPVR): DOLLAR volume per price row for the candles on screen, split into
 *      buy / sell (taker-buy share), drawn from the right edge — blue = buy, yellow = sell, darker inside the 70% Value Area,
 *      red POC line, dashed VAH / VAL. Rows are filled from a LOWER timeframe (1h chart → 5m, 4h → 15m, 1d → 1h …), each
 *      lower candle's volume spread evenly over its high–low range (TradingView does the same with intrabar data).
 *   2) Anchored VWAP (like TradingView's Anchored VWAP tool): click a candle to anchor, or pick a preset anchor (range high /
 *      low, start of week / month / quarter / year, all-time high, cycle low, spot-ETF launch, halving). VWAP = Σ(hlc3·vol) /
 *      Σ(vol) from the anchor; bands = VWAP ± k·σ, σ = √(Σ(vol·hlc3²)/Σ(vol) − VWAP²) (volume-weighted standard deviation).
 *      Anchors older than the loaded candles get their running sums from daily candles first, then continue on the chart's
 *      timeframe. Stored per symbol in localStorage 'flow-anchors-v1'.
 *   3) CVD (Cumulative Volume Delta): delta per candle = taker-buy volume − taker-sell volume (exact, from the kline);
 *      shown as CVD candles (open = running total before the bar, close = after) in a synced pane, reset each day / week /
 *      month like TradingView's "anchor period".
 * Plus: "what it says now" readouts (price vs value area, distance to every AVWAP in σ, CVD vs price divergence) and a long
 * Hebrew / English explanation. Live: the last candle refreshes every 10 s.
 */
(function () {
  'use strict';
  const I = window.I18N, LW = window.LightweightCharts;
  Object.assign(I.UI, {
    flTitle: ['נפח וזרימה', 'Volume & flow'],
    flTagline: ['פרופיל נפח, VWAP מעוגן ו-CVD על גרף נרות חי, בסגנון TradingView. איפה נסחר הכסף, באיזה מחיר ממוצע הקונים נכנסו, ומי אגרסיבי יותר: קונים או מוכרים.', 'Volume profile, anchored VWAP and CVD on a live candlestick chart, TradingView-style. Where the money traded, at what average price buyers got in, and who is more aggressive: buyers or sellers.'],
    flSrc: ['מקור הנתונים: ', 'Data: '],
  });
  const he = () => I.lang === 'he', W = (a, b) => (he() ? a : b);
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const fin = Number.isFinite;
  const HOSTS = ['https://api.binance.com', 'https://data-api.binance.vision'];
  const TF = { '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };
  const LOWER = { '15m': '1m', '1h': '5m', '4h': '15m', '1d': '1h', '1w': '4h' };
  const COL = { up: '#089981', dn: '#F23645', vUp: 'rgba(8,153,129,0.45)', vDn: 'rgba(242,54,69,0.45)', vpBuy: 'rgba(41,98,255,', vpSell: 'rgba(251,192,45,', poc: '#FF0000' };
  const AVC = ['#2962FF', '#E040FB', '#FF6D00', '#00897B', '#6D4C41', '#C2185B', '#3949AB', '#7CB342'];
  const fmtP = (v) => { if (!fin(v)) return '—'; const d = v >= 1000 ? 1 : v >= 10 ? 2 : v >= 1 ? 3 : v >= 0.01 ? 5 : 8; return '$' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  const fmtV = (v) => { const a = Math.abs(v); const s = a >= 1e9 ? (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (a / 1e3).toFixed(1) + 'K' : a.toFixed(a >= 10 ? 0 : 2); return (v < 0 ? '−' : '') + s; };
  const pct = (v, d = 2) => (fin(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d) + '%' : '—');
  const dstr = (t) => { const d = new Date(t * 1000); return d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: '2-digit' }) + (S.tf === '1d' || S.tf === '1w' ? '' : ' ' + d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false })); };
  const ltr = (s) => '<span dir="ltr">' + s + '</span>';

  // ---------- state ----------
  const SKEY = 'flow-cfg-v1', AKEY = 'flow-anchors-v1';
  const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || '{}')); } catch (_) { return d; } };
  const S = load(SKEY, { sym: 'BTCUSDT', tf: '4h', vp: false, av: false, cvd: false, vol: true, rows: 70, va: 70, bands: 1, cvdReset: 'auto' });
  // Moshe 2026-12-10: by default only "volume" is on; one-time reset of the tool toggles saved before this change
  if (!S.def2) { S.vp = S.av = S.cvd = false; S.vol = true; S.def2 = 1; try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (_) { /* ignore */ } }
  let ANCH = load(AKEY, {});
  const save = () => { try { localStorage.setItem(SKEY, JSON.stringify(S)); localStorage.setItem(AKEY, JSON.stringify(ANCH)); } catch (_) { /* ignore */ } };
  const anchors = () => (ANCH[S.sym] || (ANCH[S.sym] = [{ k: 'lo', id: 1 }, { k: 'hi', id: 2 }]));
  let bars = [], lower = { tf: '', bars: [], from: 0, to: 0 }, pickMode = false, seq = 0, liveT = 0, pref = {};

  // ---------- data ----------
  async function kl(sym, iv, q) {
    let err;
    for (const h of HOSTS) {
      try {
        const r = await fetch(h + '/api/v3/klines?symbol=' + sym + '&interval=' + iv + (/limit=/.test(q || '') ? '' : '&limit=1000') + (q || ''));
        if (!r.ok) throw new Error(r.status);
        return (await r.json()).map((x) => ({ t: x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[5], tb: +x[9], q: +x[7], tq: +x[10] }));
      } catch (e) { err = e; }
    }
    throw err;
  }
  async function history(sym, iv, pages) { // newest 1000 × pages candles
    let out = await kl(sym, iv, '');
    for (let p = 1; p < pages && out.length; p++) { const older = await kl(sym, iv, '&endTime=' + (out[0].t * 1000 - 1)); if (!older.length) break; out = older.concat(out); if (older.length < 1000) break; }
    return out;
  }
  async function range(sym, iv, fromT, toT, maxReq) { // candles in [fromT, toT], oldest first
    const out = []; let start = fromT * 1000;
    for (let i = 0; i < (maxReq || 30); i++) { const k = await kl(sym, iv, '&startTime=' + start + '&endTime=' + (toT * 1000)); if (!k.length) break; out.push(...k); if (k.length < 1000) break; start = k[k.length - 1].t * 1000 + 1; }
    return out;
  }

  // ---------- charts ----------
  const mainEl = $('fl-main'), cvdEl = $('fl-cvd'), cv = $('fl-vp');
  const base = (h) => ({ height: h, layout: { background: { color: '#ffffff' }, textColor: '#131722', fontFamily: '-apple-system, "Trebuchet MS", Roboto, Ubuntu, sans-serif', fontSize: 12 },
    grid: { vertLines: { color: '#f0f3fa' }, horzLines: { color: '#f0f3fa' } }, rightPriceScale: { borderColor: '#e0e3eb', minimumWidth: 84 }, timeScale: { borderColor: '#e0e3eb', timeVisible: true, secondsVisible: false, rightOffset: 6 },
    crosshair: { mode: 0 }, localization: { priceFormatter: (p) => fmtP(p).replace('$', '') } });
  const chart = LW.createChart(mainEl, base(520));
  const candles = chart.addCandlestickSeries({ upColor: COL.up, downColor: COL.dn, borderUpColor: COL.up, borderDownColor: COL.dn, wickUpColor: COL.up, wickDownColor: COL.dn });
  const volS = chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
  chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 }, visible: false });
  const cvdChart = LW.createChart(cvdEl, Object.assign(base(190), { localization: { priceFormatter: (p) => fmtV(p) } }));
  const cvdS = cvdChart.addCandlestickSeries({ upColor: COL.up, downColor: COL.dn, borderUpColor: COL.up, borderDownColor: COL.dn, wickUpColor: COL.up, wickDownColor: COL.dn, priceFormat: { type: 'volume' } });
  let avLines = [];
  // keep both panes on the same time window
  let syncing = false;
  const sync = (a, b) => a.timeScale().subscribeVisibleLogicalRangeChange((r) => { if (syncing || !r) return; syncing = true; b.timeScale().setVisibleLogicalRange(r); syncing = false; scheduleVP(); });
  sync(chart, cvdChart); sync(cvdChart, chart);
  const resize = () => { const w = mainEl.clientWidth; chart.applyOptions({ width: w }); cvdChart.applyOptions({ width: cvdEl.clientWidth }); cv.width = w * devicePixelRatio; cv.height = 520 * devicePixelRatio; cv.style.width = w + 'px'; cv.style.height = '520px'; scheduleVP(); };
  window.addEventListener('resize', resize);

  // ---------- CVD ----------
  function cvdData() {
    const mode = S.cvdReset === 'auto' ? { '15m': 'D', '1h': 'D', '4h': 'W', '1d': 'M', '1w': 'N' }[S.tf] : S.cvdReset;
    const key = (t) => { const d = new Date(t * 1000); if (mode === 'D') return d.toISOString().slice(0, 10); if (mode === 'W') { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7))); return x.toISOString().slice(0, 10); } if (mode === 'M') return d.toISOString().slice(0, 7); return 'all'; };
    let cum = 0, k0 = null; const out = [];
    bars.forEach((b) => { const k = key(b.t); if (k !== k0) { cum = 0; k0 = k; } const dlt = 2 * b.tb - b.v, o = cum; cum += dlt; out.push({ time: b.t, open: o, close: cum, high: Math.max(o, cum), low: Math.min(o, cum), d: dlt }); });
    return { mode, data: out };
  }

  // ---------- Anchored VWAP ----------
  const PRE = {
    hi: ['שיא בטווח הנראה', 'Visible-range high'], lo: ['שפל בטווח הנראה', 'Visible-range low'], wk: ['תחילת השבוע', 'Start of week'], mo: ['תחילת החודש', 'Start of month'],
    qt: ['תחילת הרבעון', 'Start of quarter'], yr: ['תחילת השנה', 'Start of year'], ath: ['שיא כל הזמנים', 'All-time high'], cyl: ['שפל המחזור (4 שנים)', 'Cycle low (4 years)'],
    etf: ['השקת קרנות ה-ETF (11.1.2024)', 'Spot-ETF launch (11 Jan 2024)'], halv: ['ההלווינג (20.4.2024)', 'Halving (20 Apr 2024)'], t: ['עוגן ידני', 'Manual anchor'],
  };
  let weekly = { sym: '', bars: [] };
  async function weeklyBars() { if (weekly.sym !== S.sym) weekly = { sym: S.sym, bars: await range(S.sym, '1w', 1483228800, Math.floor(Date.now() / 1000), 3).catch(() => []) }; return weekly.bars; }
  function visRange() { const r = chart.timeScale().getVisibleLogicalRange(); if (!r || !bars.length) return [0, bars.length - 1]; return [Math.max(0, Math.ceil(r.from)), Math.min(bars.length - 1, Math.floor(r.to))]; }
  async function anchorTime(a) {
    const now = new Date(); const [i0, i1] = visRange(); const vis = bars.slice(i0, i1 + 1);
    switch (a.k) {
      case 't': return a.t;
      case 'hi': return vis.length ? vis.reduce((m, b) => (b.h > m.h ? b : m)).t : null;
      case 'lo': return vis.length ? vis.reduce((m, b) => (b.l < m.l ? b : m)).t : null;
      case 'wk': return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)) / 1000;
      case 'mo': return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) / 1000;
      case 'qt': return Date.UTC(now.getUTCFullYear(), Math.floor(now.getUTCMonth() / 3) * 3, 1) / 1000;
      case 'yr': return Date.UTC(now.getUTCFullYear(), 0, 1) / 1000;
      case 'etf': return Date.UTC(2024, 0, 11) / 1000;
      case 'halv': return Date.UTC(2024, 3, 20) / 1000;
      case 'ath': { const w = await weeklyBars(); if (!w.length) return null; const m = w.reduce((x, b) => (b.h > x.h ? b : x)); return await refine(m.t, 'h'); }
      case 'cyl': { const w = (await weeklyBars()).filter((b) => b.t > Date.now() / 1000 - 1460 * 86400); if (!w.length) return null; const m = w.reduce((x, b) => (b.l < x.l ? b : x)); return await refine(m.t, 'l'); }
    }
    return null;
  }
  async function refine(weekT, f) { // the exact day of a weekly high / low
    const d = await range(S.sym, '1d', weekT, weekT + 7 * 86400, 1).catch(() => []); if (!d.length) return weekT;
    return d.reduce((x, b) => ((f === 'h' ? b.h > x.h : b.l < x.l) ? b : x)).t;
  }
  async function prefix(at) { // running sums from an anchor that is older than the loaded candles, from daily candles
    const first = bars[0].t, key = S.sym + '|' + at + '|' + first; if (pref[key]) return pref[key];
    const d = (await range(S.sym, '1d', at, first - 1, 6).catch(() => [])).filter((b) => b.t >= at - 86400 && b.t < first);
    const s = { v: 0, pv: 0, p2v: 0, partial: !d.length || d[0].t > at + 2 * 86400 };
    d.forEach((b) => { const p = (b.h + b.l + b.c) / 3; s.v += b.v; s.pv += p * b.v; s.p2v += p * p * b.v; });
    return (pref[key] = s);
  }
  async function avwap(a) {
    const at = await anchorTime(a); if (!fin(at)) return null;
    let s = { v: 0, pv: 0, p2v: 0 }, i = bars.findIndex((b) => b.t + TF[S.tf] > at), approx = false;
    if (at < bars[0].t) { s = Object.assign({}, await prefix(at)); approx = s.partial; i = 0; }
    if (i < 0) return null;
    const vw = [], up = [[], [], []], dn = [[], [], []];
    for (let j = i; j < bars.length; j++) {
      const b = bars[j], p = (b.h + b.l + b.c) / 3; s.v += b.v; s.pv += p * b.v; s.p2v += p * p * b.v; if (!s.v) continue;
      const m = s.pv / s.v, sd = Math.sqrt(Math.max(0, s.p2v / s.v - m * m));
      vw.push({ time: b.t, value: m }); for (let k = 0; k < 3; k++) { up[k].push({ time: b.t, value: m + (k + 1) * sd }); dn[k].push({ time: b.t, value: m - (k + 1) * sd }); }
    }
    if (!vw.length) return null;
    const last = vw[vw.length - 1].value, sd = up[0][up[0].length - 1].value - last;
    return { a, at, vw, up, dn, last, sd, approx, slope: vw.length > 10 ? last / vw[vw.length - 11].value - 1 : NaN };
  }
  let AV = [], selA = null; // sel = the anchor selected on the chart (TradingView-style: click a line, then Delete)
  const clean = (d) => { const o = []; let last = -Infinity; d.forEach((x) => { if (fin(x.value) && x.time > last) { o.push(x); last = x.time; } }); return o; };
  let avMarkers = [];
  // anchor markers + markers of the extra indicators (flowind.js: market structure BOS / CHoCH)
  function applyMarkers() { try { candles.setMarkers(avMarkers.concat(window.FlowExt ? window.FlowExt.markers() : []).sort((x, y) => x.time - y.time)); } catch (_) { /* ignore */ } }
  function clearAV() { avLines.forEach((l) => { try { chart.removeSeries(l.s || l); } catch (_) { /* already gone */ } }); avLines = []; }
  async function drawAV() {
    const my = ++seq;
    if (!S.av || !bars.length) { clearAV(); AV = []; avMarkers = []; applyMarkers(); anchorList(); readouts(); return; }
    const res = await Promise.all(anchors().map((a) => avwap(a).catch(() => null)));
    if (my !== seq) return; // a newer redraw started meanwhile: only the newest one draws
    clearAV(); AV = [];
    const markers = [];
    res.forEach((r, n) => {
      if (!r) return; AV.push(r); const c = AVC[n % AVC.length], on = selA === r.a;
      const add = (opt, data) => { const l = chart.addLineSeries(Object.assign({ color: c, priceLineVisible: false, crosshairMarkerVisible: false }, opt)); avLines.push({ s: l, a: r.a }); try { l.setData(clean(data)); } catch (e) { console.warn('avwap', e); } return l; };
      add({ lineWidth: on ? 4 : 2, lastValueVisible: true, title: 'AVWAP ' + (n + 1) }, r.vw);
      for (let k = 0; k < S.bands; k++) { add({ lineWidth: on ? 2 : 1, lineStyle: 2, lastValueVisible: false }, r.up[k]); add({ lineWidth: on ? 2 : 1, lineStyle: 2, lastValueVisible: false }, r.dn[k]); }
      const mb = bars.find((b) => b.t + TF[S.tf] > r.at);
      if (mb && r.at >= bars[0].t) markers.push({ time: mb.t, position: 'belowBar', color: c, shape: 'arrowUp', text: '⚓' + (n + 1) });
    });
    avMarkers = markers; applyMarkers();
    anchorList(); readouts(); selBox();
  }
  function removeAnchor(a) { ANCH[S.sym] = anchors().filter((y) => y !== a); if (selA === a) selA = null; save(); drawAV(); }
  // a small TradingView-like box for the selected anchor: name + remove
  const selEl = el('div', 'fl-sel'); selEl.hidden = true; mainEl.append(selEl);
  function selBox() {
    if (!selA || !anchors().includes(selA)) { selA = null; selEl.hidden = true; return; }
    const n = anchors().indexOf(selA), r = AV.find((x) => x.a === selA);
    selEl.innerHTML = '<i style="background:' + AVC[n % AVC.length] + '"></i><b>⚓' + (n + 1) + '</b> ' + W(PRE[selA.k][0], PRE[selA.k][1]) + (r ? ' · ' + ltr(fmtP(r.last)) : '') + ' ';
    const del = el('button', 'fl-del', '🗑 ' + W('הסר', 'Remove')); del.type = 'button'; del.addEventListener('click', (e) => { e.stopPropagation(); removeAnchor(selA); });
    const x = el('button', 'fl-x', '✕'); x.type = 'button'; x.title = W('בטל בחירה', 'Deselect'); x.addEventListener('click', (e) => { e.stopPropagation(); selA = null; drawAV(); });
    selEl.append(del, x); selEl.hidden = false;
  }
  // ---------- Volume Profile (visible range) ----------
  let vpT = 0, VP = null;
  const scheduleVP = () => { clearTimeout(vpT); vpT = setTimeout(computeVP, 120); };
  async function lowerBars(from, to) {
    const lt = LOWER[S.tf]; if (!lt) return null;
    if (lower.tf === lt && lower.sym === S.sym && lower.from <= from && lower.to >= Math.min(to, Date.now() / 1000 - TF[S.tf])) return lower.bars;
    const n = (to - from) / ({ '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400 }[lt]);
    if (n > 20000) return null; // too many requests: fall back to the chart's own candles
    const b = await range(S.sym, lt, Math.floor(from), Math.floor(to + TF[S.tf]), 20).catch(() => null); if (!b) return null;
    lower = { sym: S.sym, tf: lt, bars: b, from, to }; return b;
  }
  async function computeVP() {
    if (!S.vp || !bars.length) { VP = null; drawVP(); readouts(); return; }
    const [i0, i1] = visRange(); const vis = bars.slice(i0, i1 + 1); if (vis.length < 2) return;
    const from = vis[0].t, to = vis[vis.length - 1].t, my = ++vpSeq;
    let src = vis, fine = false; const lb = await lowerBars(from, to);
    if (my !== vpSeq) return;
    if (lb && lb.length) { src = lb.filter((b) => b.t >= from && b.t < to + TF[S.tf]); fine = true; }
    let lo = Infinity, hi = -Infinity; vis.forEach((b) => { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); });
    const R = S.rows, step = (hi - lo) / R || 1, buy = new Array(R).fill(0), sell = new Array(R).fill(0);
    src.forEach((b) => { const a = Math.max(0, Math.min(R - 1, Math.floor((b.l - lo) / step))), z = Math.max(0, Math.min(R - 1, Math.floor((b.h - lo) / step))), n = z - a + 1, bv = b.tq / n, sv = (b.q - b.tq) / n; /* dollar volume: coin volume lets cheap years dwarf everything on long ranges */ for (let r = a; r <= z; r++) { buy[r] += bv; sell[r] += sv; } });
    const tot = buy.map((x, i) => x + sell[i]); let poc = 0; tot.forEach((v, i) => { if (v > tot[poc]) poc = i; });
    // value area: grow from the POC toward the bigger neighbour until VA% of the volume is inside (TradingView's method)
    const all = tot.reduce((x, y) => x + y, 0); let a = poc, z = poc, inside = tot[poc];
    while (inside < all * S.va / 100 && (a > 0 || z < R - 1)) { const dn = a > 0 ? tot[a - 1] : -1, upv = z < R - 1 ? tot[z + 1] : -1; if (upv >= dn) { z++; inside += tot[z]; } else { a--; inside += tot[a]; } }
    VP = { lo, step, R, buy, sell, tot, poc, a, z, pocP: lo + (poc + 0.5) * step, vah: lo + (z + 1) * step, val: lo + a * step, fine, total: all, buyT: buy.reduce((x, y) => x + y, 0) };
    drawVP(); readouts();
  }
  let vpSeq = 0;
  function drawVP() {
    const g = cv.getContext('2d'), r = devicePixelRatio;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(r, 0, 0, r, 0, 0);
    if (!VP || !S.vp) return;
    // draw only inside the price pane: never over the price axis or the time axis (rows outside the visible prices are skipped)
    const plotW = chart.timeScale().width(), paneH = (mainEl.clientHeight || 520) - chart.timeScale().height(), maxW = plotW * 0.25;
    if (!(plotW > 50) || !(paneH > 50)) return;
    g.save(); g.beginPath(); g.rect(0, 0, plotW, paneH); g.clip();
    const rows = [];
    for (let i = 0; i < VP.R; i++) { const yTop = candles.priceToCoordinate(VP.lo + (i + 1) * VP.step), yBot = candles.priceToCoordinate(VP.lo + i * VP.step); if (yTop == null || yBot == null || yBot < 0 || yTop > paneH) continue; rows.push([i, yTop, yBot]); }
    const mx = Math.max(1e-9, ...rows.map(([i]) => VP.tot[i])); // widths scaled to the rows you can see
    rows.forEach(([i, yTop, yBot]) => {
      const h = Math.max(1, yBot - yTop - 1), inVA = i >= VP.a && i <= VP.z, wB = VP.buy[i] / mx * maxW, wS = VP.sell[i] / mx * maxW;
      g.fillStyle = COL.vpBuy + (inVA ? '0.45)' : '0.18)'); g.fillRect(plotW - wB - wS, yTop, wB, h);
      g.fillStyle = COL.vpSell + (inVA ? '0.5)' : '0.2)'); g.fillRect(plotW - wS, yTop, wS, h);
    });
    const x0 = Math.max(0, plotW - maxW - 40); // like TradingView: the POC / VA lines span the profile, not the whole chart
    const line = (p, c, dash, lw) => { const y = candles.priceToCoordinate(p); if (y == null || y < 0 || y > paneH) return null; g.strokeStyle = c; g.lineWidth = lw; g.setLineDash(dash); g.beginPath(); g.moveTo(x0, y); g.lineTo(plotW, y); g.stroke(); g.setLineDash([]); return y; };
    const yp = line(VP.pocP, COL.poc, [], 1.5), ya = line(VP.vah, 'rgba(41,98,255,0.9)', [4, 4], 1), yl = line(VP.val, 'rgba(41,98,255,0.9)', [4, 4], 1);
    g.font = 'bold 11px sans-serif'; g.fillStyle = COL.poc; if (yp != null) g.fillText('POC', x0 + 2, yp - 4);
    g.fillStyle = 'rgba(41,98,255,0.95)'; if (ya != null) g.fillText('VAH', x0 + 2, ya - 4); if (yl != null) g.fillText('VAL', x0 + 2, yl + 12);
    g.restore();
  }
  // the price axis rescales without an event: repaint the profile a few times a second while the page is visible
  setInterval(() => { if (!document.hidden) drawVP(); }, 400);

  // ---------- loading ----------
  async function loadAll() {
    const my = ++loadSeq; $('fl-load').textContent = W('טוען נתונים…', 'Loading…'); $('fl-load').hidden = false;
    try {
      const b = await history(S.sym, S.tf, S.tf === '1w' ? 1 : 2); if (my !== loadSeq) return;
      bars = b; lower = { tf: '', bars: [] }; selA = null;
      if (window.__fpSym !== S.sym) { window.__fpSym = S.sym; window.dispatchEvent(new Event('flowsym')); } // the footprint section follows the symbol
      candles.setData(bars.map((x) => ({ time: x.t, open: x.o, high: x.h, low: x.l, close: x.c })));
      window.dispatchEvent(new Event('flowdata')); // flowind.js recomputes its indicators (sync) before the readouts
      volS.setData(S.vol ? bars.map((x) => ({ time: x.t, value: x.v, color: x.c >= x.o ? COL.vUp : COL.vDn })) : []);
      const C = cvdData(); cvdS.setData(C.data.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })));
      $('fl-cvd-h').innerHTML = '<b>CVD</b> · ' + W('נפח מצטבר נטו (קונים אגרסיביים פחות מוכרים אגרסיביים)', 'cumulative volume delta (aggressive buyers minus aggressive sellers)') + ' · ' + W('איפוס: ', 'reset: ') + { D: W('כל יום', 'daily'), W: W('כל שבוע', 'weekly'), M: W('כל חודש', 'monthly'), N: W('ללא', 'none') }[C.mode];
      $('fl-cvd-h').hidden = cvdEl.hidden = !S.cvd; if ($('ind-cvd')) $('ind-cvd').hidden = !S.cvd; if (S.cvd) setTimeout(() => cvdChart.applyOptions({ width: cvdEl.clientWidth }), 0);
      const n = bars.length, show = { '15m': 200, '1h': 240, '4h': 220, '1d': 300, '1w': 260 }[S.tf];
      chart.timeScale().setVisibleLogicalRange({ from: n - show, to: n + 5 });
      $('fl-load').hidden = true;
      await drawAV(); scheduleVP();
    } catch (e) { $('fl-load').textContent = W('לא ניתן לטעון מ-Binance כרגע (' + e.message + '). ננסה שוב בעוד 30 שניות.', 'Could not load from Binance (' + e.message + '). Retrying in 30 s.'); setTimeout(loadAll, 30000); }
  }
  let loadSeq = 0;
  async function live() { // refresh the last two candles
    if (!bars.length || document.hidden) return;
    try {
      const sym0 = S.sym, tf0 = S.tf, n0 = loadSeq; const k = await kl(sym0, tf0, '&limit=2'); if (sym0 !== S.sym || tf0 !== S.tf || n0 !== loadSeq) return; let grew = false;
      k.forEach((x) => { const i = bars.findIndex((b) => b.t === x.t); if (i >= 0) bars[i] = x; else if (x.t > bars[bars.length - 1].t) { bars.push(x); grew = true; } });
      const L = bars[bars.length - 1]; candles.update({ time: L.t, open: L.o, high: L.h, low: L.l, close: L.c }); if (S.vol) volS.update({ time: L.t, value: L.v, color: L.c >= L.o ? COL.vUp : COL.vDn });
      const C = cvdData().data; const c = C[C.length - 1]; cvdS.update({ time: c.time, open: c.open, high: c.high, low: c.low, close: c.close });
      window.dispatchEvent(new CustomEvent('flowdata', { detail: { live: true, grew } }));
      if (grew || Date.now() - liveT > 60000) { liveT = Date.now(); await drawAV(); scheduleVP(); } else readouts();
    } catch (_) { /* next time */ }
  }

  // ---------- UI ----------
  const tipBox = el('div', 'hm-tip'); tipBox.hidden = true; document.body.append(tipBox);
  function tip(node, title, text) {
    node.addEventListener('mouseenter', () => { tipBox.innerHTML = (title ? '<b>' + title + '</b>' : '') + '<span>' + text + '</span>'; tipBox.hidden = false; const r = node.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 16);
      tipBox.style.width = w + 'px'; let left = he() ? r.right - w : r.left; left = Math.max(8, Math.min(left, window.innerWidth - w - 8)); tipBox.style.left = left + 'px'; tipBox.style.top = (r.bottom + 6 + window.scrollY) + 'px'; });
    node.addEventListener('mouseleave', () => { tipBox.hidden = true; });
  }
  const btn = (txt, on, cls, t, fn) => { const b = el('button', 'seg' + (on ? ' on' : '') + (cls ? ' ' + cls : ''), txt); b.type = 'button'; if (t) tip(b, t[0], t[1]); b.addEventListener('click', () => { tipBox.hidden = true; fn(); }); return b; };
  const sel = (lbl, t, opts, cur, fn) => { const w = el('label', 'lq-sel'); w.append(el('span', '', lbl)); const s = el('select'); opts.forEach(([v, x]) => s.append(new Option(x, v))); s.value = String(cur); s.addEventListener('change', () => fn(s.value)); w.append(s); if (t) tip(w, lbl, t); return w; };
  const SYMS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'SUIUSDT', 'TONUSDT', 'TRXUSDT', 'LTCUSDT', 'DOTUSDT', 'NEARUSDT', 'PEPEUSDT', 'ETHBTC'];
  function bar() {
    const B = $('fl-bar'); B.replaceChildren();
    const s = sel(W('מטבע', 'Symbol'), W('בחר זוג מסחר מ-Binance. אפשר גם להקליד זוג אחר בתיבה שליד.', 'Pick a Binance pair. You can also type another pair in the box next to it.'), SYMS.map((x) => [x, x.replace('USDT', '/USDT').replace('ETHBTC', 'ETH/BTC')]), SYMS.includes(S.sym) ? S.sym : 'BTCUSDT', (v) => { S.sym = v; save(); bar(); loadAll(); });
    B.append(s);
    const inp = el('input', 'fl-sym'); inp.placeholder = W('זוג אחר, למשל ARBUSDT', 'Other pair, e.g. ARBUSDT'); inp.value = SYMS.includes(S.sym) ? '' : S.sym;
    inp.addEventListener('change', () => { const v = inp.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.length >= 5) { S.sym = v; save(); bar(); loadAll(); } }); B.append(inp);
    const tfs = el('div', 'seg-row');
    [['15m', '15 דק׳', '15m'], ['1h', 'שעה', '1h'], ['4h', '4 שעות', '4h'], ['1d', 'יום', '1D'], ['1w', 'שבוע', '1W']].forEach(([k, h, e]) => tfs.append(btn(W(h, e), S.tf === k, k === '1h' || k === '4h' || k === '1d' ? 'fl-main-tf' : '', [W('טווח זמן', 'Timeframe'), W('כל נר = ' + h + '.', 'Each candle = ' + e + '.')], () => { S.tf = k; save(); bar(); loadAll(); })));
    B.append(tfs);
    const B2 = $('fl-bar2'); B2.replaceChildren();
    B2.append(btn('▤ ' + W('פרופיל נפח', 'Volume profile'), S.vp, '', [W('פרופיל נפח (VPVR)', 'Volume profile (VPVR)'), W('כמה כסף (בדולרים) נסחר בכל רמת מחיר, לנרות שעל המסך. כחול = קנייה, צהוב = מכירה. הקו האדום (POC) = המחיר עם הכי הרבה מסחר. בין הקווים המקווקווים (VAH ו-VAL) נסחר 70% מהנפח: "אזור הערך".', 'How much money (in dollars) traded at each price, for the candles on screen. Blue = buying, yellow = selling. The red line (POC) = the price with the most trading. Between the dashed lines (VAH, VAL) 70% of the volume traded: the "value area".')], () => { S.vp = !S.vp; save(); bar(); scheduleVP(); }));
    B2.append(btn('⚓ ' + W('VWAP מעוגן', 'Anchored VWAP'), S.av, '', [W('VWAP מעוגן', 'Anchored VWAP'), W('המחיר הממוצע (משוקלל לפי נפח) שבו נסחר כל מי שקנה מאז נקודת העוגן. רצועות = סטיות תקן.', 'The average (volume-weighted) price everyone paid since the anchor point. Bands = standard deviations.')], () => { S.av = !S.av; save(); bar(); drawAV(); }));
    B2.append(btn('📍 ' + W('עיגון בלחיצה', 'Click to anchor'), pickMode, 'fl-pick', [W('עיגון בלחיצה', 'Click to anchor'), W('לחץ ואז לחץ על נר בגרף: VWAP חדש יתחיל ממנו, בדיוק כמו בכלי Anchored VWAP של TradingView.', 'Press, then click a candle: a new VWAP starts from it, just like TradingView\'s Anchored VWAP tool.')], () => { pickMode = !pickMode; S.av = true; bar(); hint(); }));
    B2.append(sel(W('עוגן מוכן', 'Preset anchor'), W('מוסיף VWAP מעוגן מנקודה חשובה.', 'Adds an anchored VWAP from a key point.'), [['', W('+ הוסף…', '+ add…')]].concat(Object.keys(PRE).filter((k) => k !== 't').map((k) => [k, W(PRE[k][0], PRE[k][1])])), '', (v) => { if (v) { anchors().push({ k: v, id: Date.now() }); save(); bar(); drawAV(); } }));
    B2.append(sel(W('רצועות', 'Bands'), W('קווי סטיית תקן סביב ה-VWAP. בערך 68% מהמסחר נמצא בתוך ±1σ ו-95% בתוך ±2σ (בהנחה של התפלגות רגילה).', 'Standard-deviation lines around the VWAP. About 68% of trading sits within ±1σ and 95% within ±2σ (assuming a normal distribution).'), [['0', W('ללא', 'None')], ['1', '±1σ'], ['2', '±1σ ±2σ'], ['3', '±1σ ±2σ ±3σ']], S.bands, (v) => { S.bands = +v; save(); drawAV(); }));
    B2.append(btn('〽 CVD', S.cvd, '', [W('CVD', 'CVD'), W('נפח מצטבר נטו: כמה קנו "בשוק" (אגרסיבית) פחות כמה מכרו בשוק. עולה = הקונים דוחפים. יורד = המוכרים דוחפים.', 'Cumulative volume delta: aggressive market buys minus aggressive market sells. Rising = buyers push; falling = sellers push.')], () => { S.cvd = !S.cvd; save(); bar(); loadAll(); }));
    B2.append(sel(W('איפוס CVD', 'CVD reset'), W('כל כמה זמן ה-CVD מתחיל מאפס, כמו "Anchor period" ב-TradingView. אוטומטי: יום בגרף שעתי, שבוע בגרף 4 שעות, חודש בגרף יומי.', 'How often CVD restarts from zero, like TradingView\'s "Anchor period". Auto: day on 1h, week on 4h, month on 1D.'), [['auto', W('אוטומטי', 'Auto')], ['D', W('יום', 'Day')], ['W', W('שבוע', 'Week')], ['M', W('חודש', 'Month')], ['N', W('ללא', 'None')]], S.cvdReset, (v) => { S.cvdReset = v; save(); loadAll(); }));
    B2.append(sel(W('שורות בפרופיל', 'Profile rows'), W('לכמה רצועות מחיר לחלק את הפרופיל. יותר שורות = יותר פירוט.', 'How many price rows in the profile. More rows = more detail.'), [['24', '24'], ['50', '50'], ['70', '70'], ['100', '100'], ['150', '150']], S.rows, (v) => { S.rows = +v; save(); scheduleVP(); }));
    if (window.FlowExt) window.FlowExt.buttons(B2, btn, () => { bar(); readouts(); });
    B2.append(btn('▮ ' + W('נפח', 'Volume'), S.vol, '', [W('עמודות נפח', 'Volume bars'), W('הנפח של כל נר בתחתית הגרף.', 'Each candle\'s volume at the bottom.')], () => { S.vol = !S.vol; save(); bar(); loadAll(); }));
    $('fl-legend').innerHTML = '<span><i style="background:rgba(41,98,255,.55)"></i>' + W('קנייה', 'Buy') + '</span><span><i style="background:rgba(251,192,45,.6)"></i>' + W('מכירה', 'Sell') + '</span><span><i style="background:#f00;height:2px"></i>POC</span><span><i class="dash"></i>VAH / VAL</span><span>⚓ ' + W('עוגני VWAP', 'VWAP anchors') + '</span><span class="fl-lg-x">' + W('<b>הפסים הכחולים-צהובים בצד ימין</b> = פרופיל נפח: כמה כסף נסחר בכל <b>מחיר</b> (שם נמצאות התמיכה וההתנגדות של הנפח). <b>העמודות בתחתית</b> = נפח רגיל: כמה נסחר בכל <b>נר</b> (האם יש פעילות חריגה עכשיו). שני דברים שונים; אפשר לכבות כל אחד בכפתור שלו למעלה.', '<b>The blue-yellow bars on the right</b> = volume profile: how much money traded at each <b>price</b> (volume support / resistance). <b>The bars at the bottom</b> = regular volume: how much traded in each <b>candle</b> (is activity unusual now). Two different things; turn either off with its button above.') + '</span>';
  }
  function hint() { const h = $('fl-hint'); h.hidden = !pickMode; h.textContent = W('📍 לחץ על נר כדי לעגן VWAP חדש (Esc לביטול)', '📍 Click a candle to anchor a new VWAP (Esc to cancel)'); mainEl.classList.toggle('picking', pickMode); }
  chart.subscribeClick((p) => {
    if (!p || p.time == null) return;
    if (pickMode) { if (!anchors().some((a) => a.k === 't' && a.t === p.time)) anchors().push({ k: 't', t: p.time, id: Date.now() }); pickMode = false; S.av = true; save(); bar(); hint(); drawAV(); return; }
    const hit = p.hoveredSeries && avLines.find((l) => l.s === p.hoveredSeries);
    const nsel = hit ? hit.a : null; if (nsel !== selA) { selA = nsel; drawAV(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (pickMode) { pickMode = false; bar(); hint(); } else if (selA) { selA = null; drawAV(); } }
    if ((e.key === 'Delete' || e.key === 'Backspace') && selA && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); removeAnchor(selA); }
  });

  function anchorList() {
    const box = $('fl-anchors'); box.replaceChildren(); if (!S.av) return;
    box.append(el('b', '', W('עוגני VWAP:', 'VWAP anchors:')));
    anchors().forEach((a, n) => {
      const r = AV.find((x) => x.a === a), c = AVC[n % AVC.length];
      const chip = el('span', 'fl-chip' + (selA === a ? ' on' : ''), '<i style="background:' + c + '"></i>⚓' + (n + 1) + ' ' + W(PRE[a.k][0], PRE[a.k][1]) + (r ? ' · ' + ltr(dstr(r.at)) + ' · ' + ltr(fmtP(r.last)) : ' · ' + W('אין נתונים', 'no data')));
      chip.title = W('לחיצה: בחירת הקו בגרף', 'Click: select the line on the chart'); chip.addEventListener('click', () => { selA = selA === a ? null : a; drawAV(); });
      const x = el('button', 'fl-x', '🗑'); x.type = 'button'; x.title = W('הסר את העוגן', 'Remove the anchor'); x.addEventListener('click', (e) => { e.stopPropagation(); removeAnchor(a); });
      chip.append(x); box.append(chip);
    });
    if (anchors().length) { const all = el('button', 'seg fl-clear', '🗑 ' + W('הסר את כל העוגנים', 'Remove all anchors')); all.type = 'button'; all.addEventListener('click', () => { ANCH[S.sym] = []; selA = null; save(); drawAV(); }); box.append(all); }
    box.append(el('span', 'muted fl-tipline', W('טיפ: לחיצה על קו VWAP בגרף בוחרת אותו, ואז Delete או 🗑 מוחקים — כמו ב-TradingView.', 'Tip: click a VWAP line on the chart to select it, then press Delete or 🗑 — like TradingView.')));
  }

  // ---------- the bottom line: what all of it says right now, and the likely direction (Moshe: "what does it tell me NOW") ----------
  let VT = null;
  const dirOf = (v) => (v >= 1.5 ? [W('שורי', 'bullish'), 'up', '▲'] : v > 0 ? [W('נוטה לשורי', 'leaning bullish'), 'up', '↗'] : v <= -1.5 ? [W('דובי', 'bearish'), 'dn', '▼'] : v < 0 ? [W('נוטה לדובי', 'leaning bearish'), 'dn', '↘'] : [W('ניטרלי', 'neutral'), '', '↔']);
  function cvdNote(howOnly) {
    const C = cvdData(), n = Math.min(30, bars.length - 1); if (n < 5) return ''; let d = 0, v = 0; for (let i = bars.length - n; i < bars.length; i++) { d += 2 * bars[i].tb - bars[i].v; v += bars[i].v; }
    const p = bars[bars.length - 1].c, pc = (p / bars[bars.length - 1 - n].c - 1) * 100, sh = v ? d / v * 100 : 0, last = C.data[C.data.length - 1];
    const msg = pc > 0.5 && sh < -2 ? ['dn', W('סטייה דובית — המחיר עלה בלי קונים אגרסיביים. אזהרה.', 'Bearish divergence — price rose without aggressive buyers. A warning.')] : pc < -0.5 && sh > 2 ? ['up', W('ספיגה — המחיר ירד אבל הקונים האגרסיביים חזקים יותר. סימן צבירה אם המחיר מפסיק לרדת.', 'Absorption — price fell but aggressive buyers are stronger. An accumulation sign if price stops falling.')] : sh >= 0 ? ['up', W('הקונים האגרסיביים מובילים ותומכים בתנועה.', 'Aggressive buyers lead and support the move.')] : ['dn', W('המוכרים האגרסיביים מובילים ותומכים בתנועה.', 'Aggressive sellers lead and support the move.')];
    return (howOnly ? '' : '<p><b>〽 ' + W('מה ה-CVD אומר עכשיו: ', 'What CVD says now: ') + '</b><span class="' + msg[0] + '">' + msg[1] + '</span> ' + W(`ב-${n} הנרות האחרונים המחיר ${pct(pc)} והדלתא נטו ${pct(sh, 1)} מהנפח; הנר הנוכחי ${last.close >= last.open ? 'ירוק (קונים)' : 'אדום (מוכרים)'}.`, `Over the last ${n} candles price ${pct(pc)}, net delta ${pct(sh, 1)} of volume; the current candle is ${last.close >= last.open ? 'green (buyers)' : 'red (sellers)'}.`) + '</p>') +
      '<p class="muted">' + W('<b>איך לקרוא:</b> כל נר בחלונית = כמה קנו בשוק פחות כמה מכרו בשוק באותו נר (ירוק = קונים חזקים יותר, אדום = מוכרים). הקו מתאפס בתחילת כל ' + { D: 'יום', W: 'שבוע', M: 'חודש', N: '—' }[C.mode] + '. מחיר ו-CVD באותו כיוון = תנועה בריאה; בכיוונים הפוכים = סטייה (אזהרה) או ספיגה (צבירה). הסבר מלא למטה, בחלק "CVD — נפח מצטבר נטו".', '<b>How to read:</b> each candle in the pane = market buys minus market sells in that candle (green = buyers stronger, red = sellers). It resets at the start of every ' + { D: 'day', W: 'week', M: 'month', N: '—' }[C.mode] + '. Price and CVD in the same direction = a healthy move; opposite = divergence (warning) or absorption (accumulation). Full explanation below, under "CVD".') + '</p>';
  }
  function verdict() {
    if (bars.length < 30) return '';
    const L = bars[bars.length - 1], p = L.c, lv = [], tools = []; let sc = 0;
    const tfName = { '15m': W('15 הדקות', '15-minute'), '1h': W('השעתי', '1-hour'), '4h': W('4 השעות', '4-hour'), '1d': W('היומי', 'daily'), '1w': W('השבועי', 'weekly') }[S.tf];
    const [i0, i1] = visRange(), vis = bars.slice(i0, i1 + 1);
    if (vis.length) { lv.push([Math.min(...vis.map((b) => b.l)), W('השפל בטווח שעל המסך', 'range low on screen')], [Math.max(...vis.map((b) => b.h)), W('השיא בטווח שעל המסך', 'range high on screen')]); }
    // each active tool: its own reading now (score sign) in one plain sentence
    if (VP && S.vp) {
      lv.push([VP.pocP, 'POC'], [VP.vah, 'VAH'], [VP.val, 'VAL']); let s0, t;
      if (p > VP.vah) { s0 = 1; t = W('המחיר מעל אזור הערך: השוק מקבל מחירים גבוהים יותר — חוזק.', 'price is above the value area: the market accepts higher prices — strength.'); }
      else if (p < VP.val) { s0 = -1; t = W('המחיר מתחת לאזור הערך: חולשה; חזרה מהירה מעל VAL תהיה Spring.', 'price is below the value area: weakness; a quick return above VAL would be a Spring.'); }
      else if (p >= VP.pocP) { s0 = 0.5; t = W('המחיר בתוך אזור הערך ומעל ה-POC: יתרון קל לקונים, בתוך טווח.', 'price is inside the value area, above the POC: a slight buyer edge within a range.'); }
      else { s0 = -0.5; t = W('המחיר בתוך אזור הערך ומתחת ל-POC: יתרון קל למוכרים, בתוך טווח.', 'price is inside the value area, below the POC: a slight seller edge within a range.'); }
      sc += s0; tools.push(['▤', W('פרופיל נפח', 'Volume profile'), s0, t, 'vp']);
    }
    if (AV.length && S.av) {
      let up = 0, dn = 0, ext = 0;
      AV.forEach((r) => { const n = anchors().indexOf(r.a) + 1; lv.push([r.last, '⚓' + n + ' VWAP']); const z = r.sd ? (p - r.last) / r.sd : 0; if (p > r.last) up++; else dn++; if (z > 2) ext++; if (z < -2) ext--; });
      let s0 = Math.max(-1.5, Math.min(1.5, (up - dn) * 0.5)), t = up && !dn ? W(`המחיר מעל ${AV.length > 1 ? 'כל ' + AV.length + ' קווי' : 'קו'} ה-VWAP: מי שקנה מהעוגן ברווח בממוצע, והקו תומך.`, `price is above ${AV.length > 1 ? 'all ' + AV.length + ' VWAPs' : 'the VWAP'}: buyers since the anchor are in profit on average; the line supports.`)
        : dn && !up ? W(`המחיר מתחת ל${AV.length > 1 ? 'כל ' + AV.length + ' קווי' : 'קו'} ה-VWAP: מי שקנה מהעוגן בהפסד בממוצע, והקו הוא התנגדות.`, `price is below ${AV.length > 1 ? 'all ' + AV.length + ' VWAPs' : 'the VWAP'}: buyers since the anchor are at a loss on average; the line is resistance.`)
          : W(`המחיר מעל ${up} ומתחת ל-${dn} מקווי ה-VWAP: מצב מעורב, בין מחירי העלות.`, `price is above ${up} and below ${dn} of the VWAPs: mixed, between cost levels.`);
      if (ext > 0) { s0 -= 0.5; t += W(' המחיר מתוח מעל +2σ — מקום למימוש, לא לרדיפה.', ' Price is stretched above +2σ — a place to take profit, not chase.'); }
      if (ext < 0) { s0 += 0.5; t += W(' המחיר מתוח מתחת ל-2σ− — קיצון של מכירה, לרוב יש קפיצה חזרה.', ' Price is stretched below −2σ — a selling extreme, usually followed by a bounce.'); }
      sc += s0; tools.push(['⚓', W('VWAP מעוגן', 'Anchored VWAP'), s0, t, 'av']);
    }
    let cvdS = 0;
    if (S.cvd) {
      const n = Math.min(30, bars.length - 1); let d = 0, v = 0; for (let i = bars.length - n; i < bars.length; i++) { d += 2 * bars[i].tb - bars[i].v; v += bars[i].v; }
      const sh = v ? d / v : 0, pc = p / bars[bars.length - 1 - n].c - 1; let t;
      if (pc > 0.005 && sh < -0.02) { cvdS = -1; t = W('סטייה דובית: המחיר עלה, אבל המוכרים האגרסיביים היו חזקים יותר — עלייה בלי קונים אמיתיים.', 'bearish divergence: price rose but aggressive sellers were stronger — a rise without real buyers.'); }
      else if (pc < -0.005 && sh > 0.02) { cvdS = 1; t = W('ספיגה: המחיר ירד, אבל הקונים האגרסיביים היו חזקים יותר — מישהו גדול קונה בשקט.', 'absorption: price fell but aggressive buyers were stronger — someone large is quietly buying.'); }
      else if (sh > 0.03) { cvdS = 0.5; t = W('הקונים האגרסיביים שולטים: ה-CVD עולה.', 'aggressive buyers in control: CVD is rising.'); }
      else if (sh < -0.03) { cvdS = -0.5; t = W('המוכרים האגרסיביים שולטים: ה-CVD יורד.', 'aggressive sellers in control: CVD is falling.'); }
      else t = W('אין צד אגרסיבי שולט: ה-CVD שטוח.', 'no aggressive side in control: CVD is flat.');
      sc += cvdS; tools.push(['〽', 'CVD', cvdS, t + W(` (${n} הנרות האחרונים: מחיר ${pct(pc * 100)}, דלתא ${pct(sh * 100, 1)} מהנפח)`, ` (last ${n} candles: price ${pct(pc * 100)}, delta ${pct(sh * 100, 1)} of volume)`), 'cvd']);
    }
    if (window.FlowExt) window.FlowExt.tools(p).forEach((t) => { sc += t[2]; tools.push(t.slice(0, 5)); (t[5] || []).forEach((x) => lv.push(x)); }); // OBV/CMF, ADX, Squeeze, Supertrend, Ichimoku, structure
    const c50 = bars.slice(-50).reduce((x, b) => x + b.c, 0) / Math.min(50, bars.length), ts = p > c50 * 1.002 ? 0.5 : p < c50 * 0.998 ? -0.5 : 0;
    sc += ts; tools.push(['📈', W('מגמה (ממוצע 50 נרות)', 'Trend (50-candle average)'), ts, (ts > 0 ? W('המחיר מעל הממוצע: המגמה הקצרה למעלה.', 'price is above the average: the short trend is up.') : ts < 0 ? W('המחיר מתחת לממוצע: המגמה הקצרה למטה.', 'price is below the average: the short trend is down.') : W('המחיר על הממוצע: אין מגמה קצרה ברורה.', 'price is on the average: no clear short trend.'))
      + W(` (מחיר עכשיו ${ltr(fmtP(p))}, ממוצע הסגירות של 50 הנרות האחרונים ${ltr(fmtP(c50))}, הפרש ${ltr(pct((p / c50 - 1) * 100, 2))}. מעל +0.2% = למעלה, מתחת ל-−0.2% = למטה, ביניהם = ניטרלי.)`, ` (price now ${fmtP(p)}, average close of the last 50 candles ${fmtP(c50)}, gap ${pct((p / c50 - 1) * 100, 2)}. Above +0.2% = up, below −0.2% = down, between = neutral.)`), 'tr']);
    // thresholds grow with the number of active tools (flowind.js adds up to six), so more tools do not make the verdict more extreme by themselves
    const nT = tools.length, T2 = Math.max(2, 0.4 * nT), T1 = Math.max(0.75, 0.15 * nT);
    const dir = sc >= T2 ? [W('שורי', 'Bullish'), 'up', '▲'] : sc >= T1 ? [W('נוטה לשורי', 'Leaning bullish'), 'up', '↗'] : sc <= -T2 ? [W('דובי', 'Bearish'), 'dn', '▼'] : sc <= -T1 ? [W('נוטה לדובי', 'Leaning bearish'), 'dn', '↘'] : [W('ניטרלי / דשדוש', 'Neutral / range'), '', '↔'];
    lv.sort((a, b) => a[0] - b[0]);
    const below = lv.filter((x) => x[0] < p * 0.999).pop(), above = lv.find((x) => x[0] > p * 1.001);
    const lvS = (x) => x ? '<b>' + ltr(fmtP(x[0])) + '</b> (' + x[1] + ')' : W('אין רמה בטווח שעל המסך', 'no level in the range on screen');
    const act = dir[1] === 'up' ? W(`כל עוד המחיר מחזיק מעל ${lvS(below)}, לקונים יש יתרון, והיעד הקרוב הוא ${lvS(above)}. נר שנסגר מתחת ל-${lvS(below)} מבטל את התמונה השורית.`, `While price holds above ${lvS(below)}, buyers have the edge and the next target is ${lvS(above)}. A candle closing below ${lvS(below)} cancels the bullish picture.`)
      : dir[1] === 'dn' ? W(`כל עוד המחיר נשאר מתחת ל-${lvS(above)}, למוכרים יש יתרון, והיעד הקרוב למטה הוא ${lvS(below)}. נר שנסגר מעל ${lvS(above)} מבטל את התמונה הדובית.`, `While price stays below ${lvS(above)}, sellers have the edge and the next target down is ${lvS(below)}. A candle closing above ${lvS(above)} cancels the bearish picture.`)
        : W(`אין יתרון ברור: המחיר בין התמיכה ${lvS(below)} להתנגדות ${lvS(above)}. עדיף לחכות לשבירה של אחת מהן, עם CVD באותו כיוון.`, `No clear edge: price sits between support ${lvS(below)} and resistance ${lvS(above)}. Better to wait for a break of one, with CVD in the same direction.`);
    // what the COMBINATION of the selected tools means (agree / conflict), in plain words
    const act0 = tools.filter((x) => x[0] !== '📈'), pos = act0.filter((x) => x[2] > 0).length, neg = act0.filter((x) => x[2] < 0).length;
    const names = act0.map((x) => x[1]).join(W(' + ', ' + '));
    let combo = '';
    if (act0.length >= 2) {
      combo = pos === act0.length ? W(`כל הכלים שבחרת (${names}) מצביעים למעלה: מחיר העלות, הנפח והזרימה מסכימים — זו התמונה החזקה ביותר, כי כל כלי מודד משהו אחר.`, `All the tools you chose (${names}) point up: cost, volume and flow agree — the strongest picture, because each measures something different.`)
        : neg === act0.length ? W(`כל הכלים שבחרת (${names}) מצביעים למטה: מחיר העלות, הנפח והזרימה מסכימים — תמונה דובית חזקה.`, `All the tools you chose (${names}) point down: cost, volume and flow agree — a strong bearish picture.`)
          : W(`הכלים שבחרת (${names}) לא מסכימים: ${pos} מצביעים למעלה ו-${neg} למטה. כשיש סתירה, הכלי שמודד <b>זרימה</b> (CVD) מראה מה קורה עכשיו, והכלים שמודדים <b>מחיר עלות</b> (VWAP) ו<b>אזורי נפח</b> (פרופיל) מראים איפה המחיר צפוי להיעצר. לכן: פעל רק כשהזרימה תשבור את הרמה בכיוון שלה.`, `The tools you chose (${names}) disagree: ${pos} point up and ${neg} down. On a conflict, the <b>flow</b> tool (CVD) shows what is happening now, while <b>cost</b> (VWAP) and <b>volume zones</b> (profile) show where price is likely to stop. So act only when flow breaks a level in its own direction.`);
      if (S.av && S.cvd && act0.length === 2) combo += W(' <b>VWAP + CVD יחד:</b> ה-VWAP אומר איפה מחיר העלות של הקונים (תמיכה/התנגדות), ה-CVD אומר אם יש קונים או מוכרים אגרסיביים שדוחפים עכשיו. שבירה של קו VWAP עם CVD באותו כיוון = תנועה אמיתית; שבירה בלי CVD = לרוב מלכודת.', ' <b>VWAP + CVD together:</b> VWAP says where buyers\' cost is (support/resistance); CVD says whether aggressive buyers or sellers push now. A VWAP break with CVD in the same direction = a real move; a break without CVD = usually a trap.');
      if (S.vp && S.av && !S.cvd) combo += W(' <b>פרופיל + VWAP יחד:</b> כשקו VWAP נמצא ליד ה-POC או ליד קצה אזור הערך, נוצרת רמה כפולה וחזקה במיוחד.', ' <b>Profile + VWAP together:</b> when a VWAP sits near the POC or a value-area edge, the level is doubly strong.');
      if (S.vp && S.cvd && !S.av) combo += W(' <b>פרופיל + CVD יחד:</b> הפרופיל מראה את הקצוות של הטווח (VAH/VAL), וה-CVD מראה אם פריצה שלהם אמיתית (יש זרימה) או שתיכשל.', ' <b>Profile + CVD together:</b> the profile marks the range edges (VAH/VAL) and CVD shows whether a break of them is real (flow behind it) or will fail.');
    } else if (act0.length === 1) combo = W(`בחרת כלי אחד (${names}) + המגמה. להחלטה טובה יותר הוסף עוד כלי למעלה: כל כלי מודד משהו אחר, וההסכמה ביניהם היא מה שנותן ביטחון.`, `You chose one tool (${names}) + trend. For a better decision add another tool above: each measures something different, and their agreement is what gives confidence.`);
    else combo = W('לא נבחר אף כלי. הסיכום מבוסס רק על המגמה; הפעל את פרופיל הנפח, VWAP מעוגן או CVD למעלה.', 'No tool is selected. The summary uses the trend only; turn on the volume profile, anchored VWAP or CVD above.');
    const rows = tools.map((x) => '<li class="' + (x[2] > 0 ? 'up' : x[2] < 0 ? 'dn' : '') + '"><b>' + x[0] + ' ' + x[1] + ' ' + (x[2] > 0 ? '▲' : x[2] < 0 ? '▼' : '•') + '</b> ' + x[3] + '</li>').join('');
    VT = { tools, sc, tfName };
    const sup = lv.filter((x) => x[0] < p * 0.999).slice(-3).reverse(), res = lv.filter((x) => x[0] > p * 1.001).slice(0, 3);
    const lvl = '<div class="fl-lv"><div><b>' + W('🟢 תמיכות מתחת למחיר', '🟢 Supports below') + '</b>' + (sup.map((x) => '<span>' + ltr(fmtP(x[0])) + ' · ' + x[1] + ' · ' + ltr(pct((x[0] / p - 1) * 100)) + '</span>').join('') || '<span>—</span>') + '</div><div><b>' + W('🔴 התנגדויות מעל המחיר', '🔴 Resistances above') + '</b>' + (res.map((x) => '<span>' + ltr(fmtP(x[0])) + ' · ' + x[1] + ' · ' + ltr(pct((x[0] / p - 1) * 100)) + '</span>').join('') || '<span>—</span>') + '</div></div>';
    const scen = '<div class="fl-scen"><p><b>' + W('📈 תרחיש עלייה: ', '📈 Up scenario: ') + '</b>' + W(`נר שנסגר מעל ${lvS(above)}${S.cvd ? ' עם CVD עולה' : ''} פותח את הדרך ל-${lvS(res[1] || res[0])}.`, `a candle closing above ${lvS(above)}${S.cvd ? ' with rising CVD' : ''} opens the way to ${lvS(res[1] || res[0])}.`) + '</p><p><b>' + W('📉 תרחיש ירידה: ', '📉 Down scenario: ') + '</b>' + W(`נר שנסגר מתחת ל-${lvS(below)}${S.cvd ? ' עם CVD יורד' : ''} פותח את הדרך ל-${lvS(sup[1] || sup[0])}.`, `a candle closing below ${lvS(below)}${S.cvd ? ' with falling CVD' : ''} opens the way to ${lvS(sup[1] || sup[0])}.`) + '</p></div>';
    return '<div class="fl-verdict ' + dir[1] + '"><div class="fl-vt">🧭 ' + W('המסקנה הסופית', 'The bottom line') + '</div><div class="fl-vh"><span class="fl-vd">' + dir[2] + ' ' + dir[0] + '</span><span>' + W('בגרף ', 'On the ') + tfName + W(' של ', ' chart of ') + S.sym + W(' · מחיר עכשיו ', ' · price now ') + ltr(fmtP(p)) + W(' · ציון ', ' · score ') + ltr((sc >= 0 ? '+' : '') + sc.toFixed(1)) + '</span></div>' +
      (act0.length ? '<p class="fl-based"><b>' + W('מבוסס על הכלים שבחרת למעלה: ', 'Based on the tools selected above: ') + '</b>' + (tools.map((x) => x[0] + ' ' + x[1]).join(' · ')) + '</p>'
        : '<p class="fl-noind"><b>' + W('⚠ לא סימנת אף אינדיקטור — אז על סמך מה המסקנה?', '⚠ No indicator is selected — so what is this based on?') + '</b> ' + W(`רק על בדיקה אחת ופשוטה: <b>המגמה הקצרה</b>. לוקחים את מחירי הסגירה של 50 הנרות האחרונים בגרף (${tfName}), מחשבים את הממוצע שלהם (${ltr(fmtP(c50))}) ומשווים למחיר עכשיו (${ltr(fmtP(p))}). המחיר ${ts > 0 ? 'מעל הממוצע ביותר מ-0.2% → חצי נקודה לטובת עלייה' : ts < 0 ? 'מתחת לממוצע ביותר מ-0.2% → חצי נקודה לטובת ירידה' : 'קרוב לממוצע (פחות מ-0.2% ממנו) → 0 נקודות'}. כדי שהמסקנה תהיה "נוטה לשורי/לדובי" צריך לפחות 0.75 נקודות, והמגמה לבד נותנת לכל היותר חצי — לכן בלי אינדיקטורים המסקנה <b>תמיד</b> תצא "ניטרלי / דשדוש". זה לא אומר שהשוק באמת בדשדוש, אלא שאין מספיק מידע כדי לקבוע. <b>כדי לקבל מסקנה אמיתית סמן למעלה לפחות כלי אחד</b> — פרופיל נפח, VWAP מעוגן, CVD, OBV, ADX, סחיטה, Supertrend, איצ'ימוקו או מבנה שוק — והמסקנה תשקלל אותם.`, `Only on one simple check: the <b>short trend</b>. Take the closes of the last 50 candles (${tfName}), average them (${fmtP(c50)}) and compare with the price now (${fmtP(p)}). Price is ${ts > 0 ? 'above the average by more than 0.2% → half a point for up' : ts < 0 ? 'below the average by more than 0.2% → half a point for down' : 'near the average (within 0.2%) → 0 points'}. "Leaning bullish/bearish" needs at least 0.75 points and the trend alone gives at most half, so with no indicators the conclusion is <b>always</b> "neutral / range". That does not mean the market is ranging, only that there is not enough information to decide. <b>For a real conclusion select at least one tool above</b> — volume profile, anchored VWAP or CVD — and the conclusion will weigh them.`) + '</p>') +
      '<p><b>' + W('מה זה אומר לך עכשיו: ', 'What it means for you now: ') + '</b>' + act + '</p>' +
      '<ul class="fl-tools">' + rows + '</ul>' +
      '<p class="fl-combo"><b>' + W('מה המשמעות של השילוב: ', 'What the combination means: ') + '</b>' + combo + '</p>' + lvl + scen +
      '<p class="muted">' + W('מתעדכן בזמן אמת. כל טווח זמן (שעה / 4 שעות / יום) נותן תמונה אחרת — החלף טווח למעלה. לא ייעוץ השקעות.', 'Updates live. Each timeframe (1h / 4h / 1D) gives a different picture — switch above. Not investment advice.') + '</p></div>';
  }

  // ---------- "what it says now" ----------
  // the aggressive-buyer share of the profile's volume, explained in plain words with the dollar amounts
  function buyShare(bs) {
    const usd = (v) => '$' + fmtV(v), B = VP.buyT, Sx = VP.total - VP.buyT, tf = LOWER[S.tf], [i0, i1] = visRange(), n = i1 - i0 + 1;
    const lvl = bs >= 55 ? ['up', W('הקונים היו הצד האגרסיבי והדומיננטי בטווח: יותר כסף נכנס בקניות "בשוק" מאשר במכירות. זה תומך בעלייה.', 'Buyers were the aggressive, dominant side: more money came in through market buys than market sells. Supports upside.')]
      : bs >= 51.5 ? ['up', W('יתרון קל לקונים האגרסיביים — לא מספיק כדי לקבוע כיוון לבד.', 'A slight edge for aggressive buyers — not enough to set direction on its own.')]
        : bs > 48.5 ? ['', W('כמעט חצי-חצי: אף צד לא דחף יותר מהשני. זה מצב של <b>שיווי משקל</b> — השוק "מתווכח" על המחיר, ולרוב זה קורה בטווח דשדוש. הכיוון ייקבע כשאחד הצדדים ישתלט.', 'Almost 50/50: neither side pushed more. A state of <b>balance</b> — the market is "arguing" about price, usually in a range. Direction will be set when one side takes over.')]
          : bs > 45 ? ['dn', W('יתרון קל למוכרים האגרסיביים — לא מספיק כדי לקבוע כיוון לבד.', 'A slight edge for aggressive sellers — not enough to set direction on its own.')]
            : ['dn', W('המוכרים היו הצד האגרסיבי והדומיננטי: יותר כסף יצא במכירות "בשוק" מאשר נכנס בקניות. זה תומך בירידה.', 'Sellers were the aggressive, dominant side: more money went out through market sells than came in through market buys. Supports downside.')];
    return '<div class="fl-bs"><p><b>' + W('חלק הקונים האגרסיביים בנפח: ', 'Aggressive buyers\' share of volume: ') + ltr(bs.toFixed(1) + '%') + '</b> ' + W(`(נקנה בשוק ${ltr(usd(B))} מול נמכר בשוק ${ltr(usd(Sx))}, ב-${n} הנרות שעל המסך).`, `(${usd(B)} bought at market vs ${usd(Sx)} sold at market, over the ${n} candles on screen).`) + '</p>' +
      '<p class="' + lvl[0] + '">' + lvl[1] + '</p>' +
      '<p class="muted">' + W(`<b>מה זה המספר:</b> בכל עסקה יש קונה ומוכר, אבל רק אחד מהם "אגרסיבי" — זה שלחץ "קנה עכשיו" או "מכור עכשיו" ושילם את המחיר שחיכה בספר הפקודות. Binance מסמנים לכל עסקה מי היה האגרסיבי. המספר הוא כמה אחוז מכל הכסף שנסחר בטווח שעל המסך היה קניות אגרסיביות. 50% = שוויון. מעל 55% = הקונים דוחפים, מתחת ל-45% = המוכרים דוחפים. <b>מחושב מנרות של ${tf || S.tf}</b>: כדי לדעת באיזה מחיר בדיוק נסחר כל כסף, כל נר בגרף מתפרק לנרות קטנים יותר (${tf || S.tf}), ולכל אחד מהם יש את נתון הקונים האגרסיביים שלו.`, `<b>What the number is:</b> every trade has a buyer and a seller, but only one is "aggressive" — the one who hit "buy now" or "sell now" and paid the price waiting in the order book. Binance marks who was aggressive in each trade. The number is the percentage of all money traded on screen that was aggressive buying. 50% = even. Above 55% = buyers push; below 45% = sellers push. <b>Computed from ${tf || S.tf} candles</b>: to know exactly at which price the money traded, each chart candle is split into smaller ${tf || S.tf} candles, each with its own aggressive-buy figure.`) + '</p></div>';
  }
  function readouts() {
    if (!bars.length) return; const L = bars[bars.length - 1], p = L.c; const parts = {};
    const top = $('fl-verdict-top'); if (top) top.innerHTML = verdict(); // first: the bottom line above the chart (also fills VT)
    if (VP && S.vp) {
      const where = p > VP.vah ? ['up', W('מעל אזור הערך', 'above the value area'), W('השוק "קיבל" מחירים גבוהים יותר מהאזור שבו נסחר רוב הנפח. אם המחיר נשאר מעל VAH, זה סימן לחוזק ולהמשך; חזרה פנימה מתחת ל-VAH היא לרוב סימן לפריצה שנכשלה (במונחי וויקוף: UT / UTAD), ואז היעד הטבעי הוא ה-POC.', 'The market accepted prices above where most volume traded. Holding above VAH signals strength; a move back inside often marks a failed breakout (Wyckoff: UT / UTAD), and the natural target is the POC.')]
        : p < VP.val ? ['dn', W('מתחת לאזור הערך', 'below the value area'), W('המחיר מתחת לאזור שבו נסחר רוב הנפח. אם הוא נשאר שם, זו חולשה; חזרה מהירה מעל VAL היא לרוב "Spring" (שבירה שנכשלה) ואז היעד הוא ה-POC ואחריו VAH.', 'Price is below where most volume traded. Staying there is weakness; a quick return above VAL is often a Spring (failed breakdown), with the POC and then VAH as targets.')]
          : ['', W('בתוך אזור הערך', 'inside the value area'), W('המחיר בתוך האזור שבו נסחר 70% מהנפח: שיווי משקל ודשדוש. הקצוות (VAH למעלה ו-VAL למטה) הם התמיכה וההתנגדות של הטווח, וה-POC הוא "מגנט" שהמחיר חוזר אליו.', 'Price is inside the area where 70% of the volume traded: balance and range trading. The edges (VAH above, VAL below) are the range\'s support and resistance, and the POC is a magnet price returns to.')];
      const bs = VP.total ? VP.buyT / VP.total * 100 : NaN;
      parts.vp = ('<div class="fl-r"><p><b>POC</b> ' + ltr(fmtP(VP.pocP)) + ' · <b>VAH</b> ' + ltr(fmtP(VP.vah)) + ' · <b>VAL</b> ' + ltr(fmtP(VP.val)) + ' · ' + W('מחיר', 'price') + ' ' + ltr(fmtP(p)) + ' (' + ltr(pct((p / VP.pocP - 1) * 100)) + W(' מה-POC', ' from the POC') + ')</p><p class="' + where[0] + '"><b>' + where[1] + '.</b> ' + where[2] + '</p>' + buyShare(bs) + '</div>');
    }
    if (AV.length && S.av) {
      const rows = AV.map((r) => { const n = anchors().indexOf(r.a), z = r.sd ? (p - r.last) / r.sd : NaN;
        const st = z > 2 ? W('מתוח מאוד למעלה (מעל +2σ): המחיר רחוק מאוד מהמחיר הממוצע של הקונים; היסטורית אזור של מימוש רווחים', 'very stretched up (above +2σ): far above the buyers\' average; historically a profit-taking zone') : z > 1 ? W('מעל +1σ: מגמה חזקה, הקונים מהעוגן ברווח יפה', 'above +1σ: a strong trend, buyers since the anchor are well in profit') : z > 0 ? W('מעל ה-VWAP: מי שקנה מאז העוגן ברווח בממוצע — הקו הוא תמיכה', 'above the VWAP: buyers since the anchor are in profit on average — the line is support') : z > -1 ? W('מתחת ל-VWAP: מי שקנה מאז העוגן בהפסד בממוצע — הקו הוא התנגדות', 'below the VWAP: buyers since the anchor are at a loss on average — the line is resistance') : z > -2 ? W('מתחת ל-1σ−: מגמת ירידה חזקה', 'below −1σ: a strong down trend') : W('מתוח מאוד למטה (מתחת ל-2σ−): קיצון של מכירה; היסטורית אזור של ריבאונד', 'very stretched down (below −2σ): selling extreme; historically a bounce zone');
        return '<tr><td><i class="fl-dot" style="background:' + AVC[n % AVC.length] + '"></i>⚓' + (n + 1) + ' ' + W(PRE[r.a.k][0], PRE[r.a.k][1]) + '</td><td>' + ltr(dstr(r.at)) + (r.approx ? ' *' : '') + '</td><td><b>' + ltr(fmtP(r.last)) + '</b></td><td class="' + (p >= r.last ? 'up' : 'dn') + '">' + ltr(pct((p / r.last - 1) * 100)) + '</td><td>' + ltr((fin(z) ? (z >= 0 ? '+' : '') + z.toFixed(2) : '—') + 'σ') + '</td><td class="' + (r.slope >= 0 ? 'up' : 'dn') + '">' + (fin(r.slope) ? (r.slope >= 0 ? W('עולה', 'rising') : W('יורד', 'falling')) : '—') + '</td><td class="fl-st">' + st + '</td></tr>'; }).join('');
      parts.av = ('<div class="fl-r"><div class="lq-scroll"><table class="lq-table"><thead><tr><th>' + W('עוגן', 'Anchor') + '</th><th>' + W('מתאריך', 'Since') + '</th><th>VWAP</th><th>' + W('מרחק המחיר', 'Price distance') + '</th><th>' + W('בסטיות תקן', 'In σ') + '</th><th>' + W('כיוון הקו', 'Slope') + '</th><th>' + W('מה זה אומר', 'What it means') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        (AV.some((r) => r.approx) ? '<p class="muted">* ' + W('העוגן ישן מהנתונים היומיים הזמינים: הערך מקורב.', 'The anchor is older than the available daily data: the value is approximate.') + '</p>' : '') + '</div>');
    }
    if (S.cvd) {
      const C = cvdData().data, n = Math.min(30, bars.length - 1), b0 = bars[bars.length - 1 - n];
      let dsum = 0; for (let i = bars.length - n; i < bars.length; i++) dsum += 2 * bars[i].tb - bars[i].v;
      const pc = (p / b0.c - 1) * 100, vsum = bars.slice(-n).reduce((x, b) => x + b.v, 0), share = vsum ? dsum / vsum * 100 : 0;
      const msg = pc > 0.5 && share < -2 ? ['dn', W('סטייה דובית: המחיר עלה אבל המוכרים האגרסיביים היו חזקים יותר. העלייה נעשתה בלי קונים אמיתיים (לרוב סגירת שורטים או היצע שנספג). סימן אזהרה.', 'Bearish divergence: price rose but aggressive sellers were stronger. The rise lacked real buyers (often short covering or passive buying). A warning sign.')]
        : pc < -0.5 && share > 2 ? ['up', W('סטייה שורית / ספיגה: המחיר ירד למרות שהקונים האגרסיביים היו חזקים יותר. מישהו גדול מוכר בפקודות ממתינות ואת המכירה "בולעים". אם המחיר מפסיק לרדת, זה סימן לצבירה (וויקוף).', 'Bullish divergence / absorption: price fell although aggressive buyers were stronger. Someone large sells with resting orders and the selling is absorbed. If price stops falling, it signals accumulation (Wyckoff).')]
          : share >= 0 ? ['up', W('הקונים האגרסיביים שולטים ותומכים בתנועה.', 'Aggressive buyers are in control and support the move.')] : ['dn', W('המוכרים האגרסיביים שולטים ותומכים בתנועה.', 'Aggressive sellers are in control and support the move.')];
      parts.cvd = ('<div class="fl-r"><p>' + W('ב-' + n + ' הנרות האחרונים: מחיר ', 'Last ' + n + ' candles: price ') + ltr(pct(pc)) + W(' · דלתא נטו ', ' · net delta ') + ltr(fmtV(dsum)) + ' ' + S.sym.replace(/USDT$|BTC$/, '') + ' (' + ltr(pct(share, 1)) + W(' מהנפח', ' of volume') + ')' + W(' · CVD עכשיו ', ' · CVD now ') + ltr(fmtV(C[C.length - 1].close)) + '</p><p class="' + msg[0] + '"><b>' + msg[1] + '</b></p>' + cvdNote(true) + '</div>');
    }
    // headings start with the indicator's name, then the timeframe and what it says (Moshe's request)
    [['vp', '▤', W('פרופיל נפח', 'Volume profile'), S.vp], ['av', '⚓', W('VWAP מעוגן', 'Anchored VWAP'), S.av], ['cvd', '〽', 'CVD', S.cvd]].forEach(([k, ic, nm, on]) => {
      const sec = $('ind-' + k); if (!sec) return; sec.hidden = !on; if (!on) return;
      const t = VT && VT.tools.find((x) => x[4] === k), d = dirOf(t ? t[2] : 0);
      $('ind-' + k + '-h').innerHTML = ic + ' ' + nm + W(' בגרף ', ' on the ') + (VT ? VT.tfName : '') + W(' של ', ' chart of ') + S.sym + ': <span class="fl-ind-d ' + d[1] + '">' + d[2] + ' ' + d[0] + '</span>';
      $('ind-' + k + '-now').innerHTML = (t ? '<p class="fl-ind-s ' + d[1] + '"><b>' + W('מה הוא אומר עכשיו: ', 'What it says now: ') + '</b>' + t[3] + '</p>' : '') + (parts[k] || (k === 'cvd' ? cvdNote() : '<p class="muted">' + W('מחשב…', 'Computing…') + '</p>'));
    });
    if (window.FlowExt) window.FlowExt.cards(VT, dirOf);
    $('fl-note').textContent = W('כל הכלים בעמוד מחושבים אצלך בדפדפן מנתוני Binance, לפי הנוסחאות המקובלות והפומביות, ומוצגים בסגנון TradingView (זה לא הקוד של TradingView). לא ייעוץ השקעות.', 'Every tool here is computed in your browser from Binance data with the standard public formulas, shown TradingView-style (not TradingView\'s code). Not investment advice.');
  }

  // ---------- explanation ----------
  function help() {
    const P = (t) => '<p>' + t + '</p>', H = (t) => '<h3>' + t + '</h3>', L = (a) => '<ul>' + a.map((x) => '<li>' + x + '</li>').join('') + '</ul>';
    const HE = he() ? [
      H('⚓ VWAP מעוגן (Anchored VWAP) — המדריך המלא'),
      P('<b>מה זה:</b> VWAP הוא "המחיר הממוצע המשוקלל לפי נפח". כלומר, המחיר הממוצע שבו נסחרו כל המטבעות מאז נקודת התחלה מסוימת, כשכל עסקה נספרת לפי הגודל שלה. "מעוגן" אומר שאתה בוחר את נקודת ההתחלה: שפל, שיא, יום של חדשות, תחילת שבוע. מאותו נר ואילך הקו מראה את המחיר הממוצע של <b>כל מי שקנה מאז</b>.'),
      P('<b>הנוסחה:</b> VWAP = סכום(מחיר × נפח) ÷ סכום(נפח), מנקודת העוגן ועד הנר הנוכחי. המחיר של כל נר הוא (גבוה + נמוך + סגירה) ÷ 3, כמו ב-TradingView. הרצועות הן סטיית התקן המשוקללת לפי נפח: σ = √(סכום(נפח × מחיר²) ÷ סכום(נפח) − VWAP²), והקווים הם VWAP ± 1σ, ± 2σ, ± 3σ.'),
      P('<b>למה זה עובד:</b> זה לא קו טכני שמישהו המציא. זה <b>מחיר העלות הממוצע של הקונים</b>. כשהמחיר מעל הקו, מי שקנה מאז העוגן מרוויח בממוצע: הוא רגוע, לא ממהר למכור, ולעיתים מוסיף כשהמחיר חוזר לקו. לכן הקו הופך לתמיכה. כשהמחיר מתחת לקו, רוב הקונים בהפסד, וכשהמחיר חוזר אליו הרבה מהם שמחים "לצאת באפס". לכן הקו הופך להתנגדות. מוסדות וסוחרים גדולים משתמשים ב-VWAP כמדד לביצוע: "קניתי טוב" = מתחת ל-VWAP.'),
      P('<b>איפה לעגן — העוגנים החשובים:</b>'),
      L(['<b>שפל משמעותי</b> (תחתית מחזור, Selling Climax): הקו מראה את מחיר העלות של כל מי שקנה מהתחתית. כל עוד המחיר מעליו, מגמת העלייה בריאה. שבירה ברורה מתחתיו = הקונים מהתחתית בהפסד, ושוק עלול להיכנס לשלב חלוקה.',
        '<b>שיא משמעותי</b> (שיא כל הזמנים, Buying Climax): מחיר העלות של מי שקנה בשיא ואחריו. בשוק דובי הקו הזה הוא ההתנגדות המרכזית, ופריצה מעליו היא אחד הסימנים החזקים שהירידה הסתיימה.',
        '<b>אירוע חדשות או נר עם נפח חריג</b> (השקת ETF, החלטת ריבית, הלווינג): מראה אם הכסף שנכנס סביב האירוע מרוויח או מפסיד.',
        '<b>תחילת שבוע / חודש / רבעון / שנה:</b> המחיר הממוצע של התקופה. סוחרים יומיים ושבועיים בודקים אם המחיר מעל או מתחת ל-VWAP של השבוע כדי לדעת מי שולט.',
        '<b>בשיטת וויקוף:</b> עגן ב-SC (Selling Climax) או ב-AR (Automatic Rally) כדי לראות את מחיר העלות בתוך הטווח. ב-Spring, המחיר יורד לרגע מתחת ל-VWAP מה-SC ומיד חוזר מעליו: אישור שהקונים הגדולים מגנים על העלות שלהם. ב-LPS המחיר נשען על ה-VWAP מהשפל. בחלוקה זה הפוך: עגן ב-BC, וה-UTAD נכשל מעל ה-VWAP ונופל חזרה.']),
      P('<b>איך לקרוא את הרצועות:</b>'),
      L(['<b>בין VWAP ל-±1σ:</b> מסחר רגיל סביב מחיר העלות.', '<b>מעל +1σ ומחזיק:</b> מגמה חזקה. במגמת עלייה, ירידות ל-VWAP או ל-+1σ הן נקודות כניסה קלאסיות.', '<b>מעל +2σ:</b> מתיחה. המחיר רחוק מעלות הקונים, ומימוש רווחים נפוץ שם. לא מקום טוב לרדוף אחרי המחיר.', '<b>מתחת ל-2σ−:</b> קיצון של מכירה, ולעיתים קרובות קפיצה חזרה לכיוון ה-VWAP.', '<b>כיוון הקו:</b> VWAP עולה = הקונים החדשים מוכנים לשלם יותר ויותר. VWAP שמשתטח אחרי עלייה = המומנטום נחלש.']),
      P('<b>כמה VWAP-ים יחד:</b> כשכמה קווים מעוגנים מצטופפים באותו אזור (למשל VWAP מהשפל, מתחילת השנה ומהשקת ה-ETF), נוצר אזור תמיכה או התנגדות חזק במיוחד, כי שם מחיר העלות של כמה קבוצות קונים שונות. פריצה של אזור כזה היא אירוע חשוב.'),
      P('<b>מגבלות:</b> ה-VWAP כאן מחושב מנפח Binance בלבד (הבורסה הגדולה, אבל לא כל השוק), ולכן יכול להיות הבדל קטן מגרף של בורסה אחרת. עוגן ישן מאוד מחושב מנרות יומיים ולכן מקורב (מסומן ב-*). זה לא כלי לבד: הוא מראה איפה נמצא מחיר העלות, לא לאן המחיר ילך.'),
      H('▤ פרופיל נפח (Volume Profile, טווח נראה)'),
      P('<b>מה זה:</b> במקום נפח לפי זמן (העמודות למטה), הפרופיל מראה נפח לפי <b>מחיר</b>: באילו מחירים נסחר הכי הרבה, עבור כל הנרות שעל המסך. זה מתעדכן כשמזיזים או מגדילים את הגרף, כמו VPVR ב-TradingView. כחול = נפח של קונים אגרסיביים, צהוב = נפח של מוכרים אגרסיביים. הפס כהה יותר בתוך אזור הערך.'),
      L(['<b>POC (קו אדום):</b> המחיר שבו נסחר הכי הרבה. שם השוק "הסכים" על המחיר, והמחיר חוזר אליו שוב ושוב כמו מגנט.', '<b>אזור הערך (VAH–VAL):</b> הטווח שבו נסחר 70% מהנפח. מחושב כמו ב-TradingView: מתחילים מה-POC ומוסיפים כל פעם את השורה הסמוכה הגדולה יותר, עד שמגיעים ל-70%.', '<b>צמתים עבים (HVN):</b> מחירים עם הרבה נפח, שבהם המחיר נוטה לעצור ולדשדש. <b>צמתים דקים (LVN):</b> מחירים עם מעט נפח, שהמחיר עובר דרכם מהר. יעד טבעי אחרי פריצה הוא הצומת העבה הבא.', '<b>בשיטת וויקוף:</b> טווח צבירה או חלוקה נראה בפרופיל כ"פעמון" עבה. ה-POC שלו הוא מרכז הטווח. Spring מתחת ל-VAL וחזרה מהירה פנימה היא כניסה קלאסית, ופריצה עם קבלה מעל VAH היא SOS.']),
      P('<b>בדולרים:</b> הנפח נמדד בדולרים ולא במספר המטבעות. בטווחים ארוכים זה חשוב: כשביטקוין עלה 5,000 דולר נסחרו הרבה יותר מטבעות, ובמספר מטבעות השנים הזולות היו "מנפחות" את הפרופיל ומעלימות את השאר.') + P('<b>איך מחושב:</b> כל נר מתפצל לנרות קטנים יותר (בגרף של 4 שעות, נרות של 15 דקות), והנפח של כל נר קטן מתחלק שווה בשווה בין הגבוה לנמוך שלו. חלק הקונים נלקח מ"נפח הקונים האגרסיביים" ש-Binance מדווחים לכל נר.'),
      H('〽 CVD — נפח מצטבר נטו'),
      P('<b>מה זה:</b> בכל עסקה יש קונה ומוכר, אבל רק אחד מהם "אגרסיבי": מי שלוחץ על "קנה בשוק" או "מכור בשוק" ולוקח את ההצעה שחיכתה בספר. הדלתא של נר = כמה נקנה בשוק פחות כמה נמכר בשוק. ה-CVD הוא הסכום המצטבר של הדלתא, ומתאפס כל יום, שבוע או חודש כמו ב-TradingView. כל נר בחלונית הוא תנועת ה-CVD באותו נר: ירוק = קונים חזקים יותר, אדום = מוכרים חזקים יותר.'),
      L(['<b>מחיר ו-CVD עולים יחד:</b> עלייה בריאה, הקונים דוחפים באמת.', '<b>מחיר עולה, CVD יורד:</b> סטייה דובית. העלייה בלי קונים אגרסיביים, ולרוב לא מחזיקה.', '<b>מחיר יורד, CVD עולה או לא יורד:</b> ספיגה. קונה גדול סופג את המכירות בפקודות ממתינות. זו בדיוק "ספיגה" של וויקוף בתחתית טווח צבירה.', '<b>קפיצה חדה ב-CVD בלי תזוזת מחיר:</b> מישהו גדול עומד מול הלחץ, למשל קיר מכירה. שווה לבדוק אם הוא נשבר.']),
      P('<b>מקור הנתונים:</b> הדלתא מדויקת: Binance מדווחים לכל נר את נפח הקונים האגרסיביים (taker buy), והמוכרים הם השאר. בגלל זה זה CVD של Binance בלבד, לא של כל הבורסות.'),
      P('<b>הערה:</b> הכלים בעמוד הזה מחושבים אצלך בדפדפן לפי הנוסחאות המקובלות והפומביות, ומוצגים בסגנון של TradingView. זה לא הקוד של TradingView. לא ייעוץ השקעות.'),
    ] : [
      H('⚓ Anchored VWAP — the full guide'),
      P('<b>What it is:</b> VWAP is the volume-weighted average price: the average price at which everything traded since a starting point, each trade counted by its size. "Anchored" means you choose the start: a low, a high, a news day, the start of a week. From that candle on, the line shows the average cost of <b>everyone who bought since</b>.'),
      P('<b>Formula:</b> VWAP = Σ(price × volume) ÷ Σ(volume) from the anchor to the current candle, with each candle\'s price = (high + low + close) ÷ 3, as on TradingView. Bands use the volume-weighted standard deviation: σ = √(Σ(volume × price²) ÷ Σ(volume) − VWAP²); lines at VWAP ± 1σ, 2σ, 3σ.'),
      P('<b>Why it works:</b> it is not an invented technical line, it is <b>the buyers\' average cost</b>. Above it, buyers since the anchor are in profit on average: they are calm and often add when price returns to the line, so it acts as support. Below it, most are at a loss, and many are happy to get out at breakeven when price comes back, so it acts as resistance. Institutions use VWAP as an execution benchmark: "a good fill" = below VWAP.'),
      P('<b>Where to anchor:</b>'),
      L(['<b>A major low</b> (cycle bottom, Selling Climax): the cost of everyone who bought from the bottom. While price holds above, the up-trend is healthy; a clear break below = bottom buyers are under water and distribution may begin.', '<b>A major high</b> (all-time high, Buying Climax): the cost of those who bought at and after the top. In a bear market this is the key resistance, and reclaiming it is one of the strongest signs the decline is over.', '<b>A news event or abnormal-volume candle</b> (ETF launch, rate decision, halving): shows whether money that came in around the event is winning or losing.', '<b>Start of week / month / quarter / year:</b> the period\'s average price; short-term traders check whether price is above or below the weekly VWAP to see who controls.', '<b>Wyckoff:</b> anchor at the SC or AR to see the cost inside the range. In a Spring price dips below the VWAP from the SC and immediately reclaims it: confirmation that large buyers defend their cost. In an LPS price leans on the VWAP from the low. In distribution it is reversed: anchor at the BC, and the UTAD fails above the VWAP and falls back.']),
      P('<b>Reading the bands:</b>'),
      L(['<b>Between VWAP and ±1σ:</b> normal trading around cost.', '<b>Holding above +1σ:</b> a strong trend; pullbacks to VWAP or +1σ are classic entries.', '<b>Above +2σ:</b> stretched, far from buyers\' cost; profit-taking is common there. Not a place to chase.', '<b>Below −2σ:</b> a selling extreme, often followed by a bounce toward VWAP.', '<b>Slope:</b> a rising VWAP = new buyers keep paying more; flattening after a rise = momentum fading.']),
      P('<b>Several VWAPs together:</b> when anchored lines from different points cluster (e.g. from the low, the start of the year and the ETF launch) they form an especially strong support / resistance zone, the cost of several buyer groups. A break of such a zone is a major event.'),
      P('<b>Limits:</b> computed from Binance volume only (the largest exchange, not the whole market), so it may differ slightly from another exchange\'s chart. Very old anchors are computed from daily candles and are approximate (marked *). It shows where cost is, not where price will go.'),
      H('▤ Volume profile (visible range)'),
      P('<b>What it is:</b> instead of volume by time (the bars below), the profile shows volume by <b>price</b> for all candles on screen, updating as you scroll or zoom, like TradingView\'s VPVR. Blue = aggressive buy volume, yellow = aggressive sell volume; darker inside the value area.'),
      L(['<b>POC (red):</b> the price with the most trading — where the market agreed on price; price returns to it like a magnet.', '<b>Value area (VAH–VAL):</b> where 70% of the volume traded. Computed as on TradingView: start at the POC and keep adding the larger adjacent row until 70% is reached.', '<b>High-volume nodes:</b> prices where price tends to stall and range. <b>Low-volume nodes:</b> prices it moves through fast. After a breakout, the next high-volume node is a natural target.', '<b>Wyckoff:</b> an accumulation or distribution range shows as a thick "bell"; its POC is the range centre. A Spring below VAL with a quick return inside is a classic entry; a breakout with acceptance above VAH is the SOS.']),
      P('<b>In dollars:</b> volume is measured in dollars, not coins. On long ranges this matters: when bitcoin cost $5,000 far more coins traded, so a coin-count profile would let the cheap years dwarf everything else.') + P('<b>How it is computed:</b> each candle is split into smaller candles (15-minute candles on a 4h chart), and each small candle\'s volume is spread evenly between its high and low. The buy share comes from the aggressive-buyer volume Binance reports for every candle.'),
      H('〽 CVD — cumulative volume delta'),
      P('<b>What it is:</b> every trade has a buyer and a seller, but only one is aggressive — the one hitting "market buy" or "market sell" against a resting order. A candle\'s delta = market buys minus market sells. CVD is the running total, reset each day / week / month like TradingView. Each candle in the pane is the CVD move in that candle: green = buyers stronger, red = sellers stronger.'),
      L(['<b>Price and CVD rise together:</b> a healthy rise, buyers really push.', '<b>Price up, CVD down:</b> bearish divergence — the rise lacks aggressive buyers and often fails.', '<b>Price down, CVD up or flat:</b> absorption — a large buyer soaks up selling with resting orders; exactly Wyckoff\'s absorption at the bottom of an accumulation range.', '<b>A CVD spike with no price move:</b> someone large is standing against the pressure (e.g. a sell wall); watch whether it breaks.']),
      P('<b>Data:</b> the delta is exact: Binance reports each candle\'s taker-buy volume, and sellers are the rest. Binance only, not all exchanges.'),
      P('<b>Note:</b> the tools here are computed in your browser from the standard public formulas and shown in TradingView\'s style; this is not TradingView\'s code. Not investment advice.'),
    ];
    // split the guide by tool: each card gets its own part (the h3 headings are the split points)
    const parts = { av: [], vp: [], cvd: [] }; let cur = 'av';
    HE.forEach((x) => { if (/^<h3>⚓/.test(x)) cur = 'av'; else if (/^<h3>▤/.test(x)) cur = 'vp'; else if (/^<h3>〽/.test(x)) cur = 'cvd'; if (/<b>(הערה|Note):<\/b>/.test(x)) return; if (!/^<h3>/.test(x)) parts[cur].push(x); });
    ['vp', 'av', 'cvd'].forEach((k) => { const e = $('ind-' + k + '-help'); if (e) e.innerHTML = parts[k].join(''); });
  }

  window.__flowSym = () => S.sym;
  // shared with flowind.js (the extra TradingView-style indicators)
  window.__flow = { chart, candles, get bars() { return bars; }, S, W, he, fmtP, fmtV, pct, ltr, el, fin, kl, base, COL, applyMarkers, readouts,
    link: (ch) => { sync(chart, ch); sync(ch, chart); const r = chart.timeScale().getVisibleLogicalRange(); if (r) ch.timeScale().setVisibleLogicalRange(r); } };
  function start() {
    const q = new URLSearchParams(location.search); // links from the snapshot / alerts: flow.html?s=BTCUSDT&tf=1d
    if (/^[A-Z0-9]{5,20}$/.test(q.get('s') || '')) S.sym = q.get('s'); if (TF[q.get('tf')]) S.tf = q.get('tf');
    I.apply(); bar(); help(); resize(); hint(); loadAll();
    setInterval(live, 10000);
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { I.set(I.lang === 'he' ? 'en' : 'he'); I.apply(); bar(); help(); anchorList(); readouts(); }));
    new ResizeObserver(resize).observe(mainEl);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
