/* אלטקוינים / Altcoins — alts.js
 * Market breadth, altseason index, ETH/BTC, coin chart (candles + MAs + RSI), coin priced in BTC,
 * "Bitcoin law" (correlation + beta vs BTC), top/bottom-5 correlations, top-20 correlation heatmap.
 * Live data in the browser from Binance's public API; market-cap ranking + dominance from CoinGecko.
 */
(function () {
  'use strict';
  const LW = window.LightweightCharts;
  const I = window.I18N;
  const t = (k, v) => I.t(k, v);
  const API = 'https://data-api.binance.vision/api/v3/';
  const CG = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=200&page=1&sparkline=false';
  const CG_GLOBAL = 'https://api.coingecko.com/api/v3/global';
  const STABLES = new Set(['USDC', 'FDUSD', 'TUSD', 'USDP', 'DAI', 'BUSD', 'EUR', 'AEUR', 'EURI', 'USDE', 'PYUSD', 'XUSD', 'USD1', 'BFUSD', 'RLUSD', 'USDS', 'GBP', 'TRY', 'BRL', 'PAXG', 'XAUT', 'WBTC', 'WBETH', 'BNSOL', 'STETH', 'WSTETH', 'WEETH', 'CBBTC', 'UST', 'USTC', 'SUSD', 'GUSD', 'FRAX', 'LUSD', 'USDT', 'USDD', 'USDJ', 'ZUSD', 'IDRT', 'BIDR', 'UAH', 'ARS', 'MXN', 'COP', 'JPY', 'PLN', 'RON', 'CZK', 'ZAR']);
  const MIN_VOL = 1e6;
  const WIN = { 7: { interval: '1h', limit: 169 }, 30: { interval: '4h', limit: 181 }, 90: { interval: '1d', limit: 91 } };
  const COL = { ink: '#2B2116', gold: '#B8762A', blue: '#2D5D8A', green: '#2F7D4F', red: '#A8322D', purple: '#6B4C9A', teal: '#2A7F7A', orange: '#D9822B', grey: '#A89A84' };

  const st = {
    tickers: [], bySym: new Map(), symbols: [], top100: [], top10: [], top20: [], rankSource: '', cgOk: false, global: null,
    coin: 'ETH', tf: '1d', win: 7, kl: {}, charts: {}, loadingCorr: 0, altCache: null
  };

  // ---------- utils ----------
  const $ = (id) => document.getElementById(id);
  const fin = (x) => typeof x === 'number' && isFinite(x);
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function pct(x, d = 2) { return fin(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) + '%' : '—'; }
  function price(v) {
    if (!fin(v)) return '—';
    if (v >= 1000) return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 0 });
    if (v >= 1) return '$' + v.toFixed(2);
    if (v >= 0.01) return '$' + v.toFixed(4);
    return '$' + v.toPrecision(3);
  }
  function usdShort(v) {
    if (!fin(v)) return '—';
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(1) + 'M';
    if (v >= 1e3) return '$' + (v / 1e3).toFixed(0) + 'K';
    return '$' + v.toFixed(0);
  }
  async function getJSON(url) { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); }
  function setStatus(txt, err) { const s = $('status'); s.textContent = txt || ''; s.classList.toggle('err', !!err); }
  function sma(v, w) { const o = new Array(v.length).fill(NaN); let s = 0; for (let i = 0; i < v.length; i++) { s += v[i]; if (i >= w) s -= v[i - w]; if (i >= w - 1) o[i] = s / w; } return o; }
  function rsi(v, n = 14) {
    const o = new Array(v.length).fill(NaN); let g = 0, l = 0;
    for (let i = 1; i < v.length; i++) {
      const ch = v[i] - v[i - 1], up = Math.max(ch, 0), dn = Math.max(-ch, 0);
      if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; o[i] = 100 - 100 / (1 + g / (l || 1e-12)); } }
      else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = 100 - 100 / (1 + g / (l || 1e-12)); }
    }
    return o;
  }
  function corr(a, b) {
    const n = Math.min(a.length, b.length); if (n < 5) return NaN;
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
    for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; }
    return (sab - sa * sb / n) / Math.sqrt((saa - sa * sa / n) * (sbb - sb * sb / n));
  }
  function beta(a, b) {
    const n = Math.min(a.length, b.length); if (n < 5) return NaN;
    let sa = 0, sb = 0, sbb = 0, sab = 0;
    for (let i = 0; i < n; i++) { sa += a[i]; sb += b[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; }
    return (sab - sa * sb / n) / (sbb - sb * sb / n);
  }
  function alignedReturns(ma, mb) {
    const times = [...ma.keys()].filter((x) => mb.has(x)).sort((x, y) => x - y);
    const ra = [], rb = [];
    for (let i = 1; i < times.length; i++) {
      const a0 = ma.get(times[i - 1]), a1 = ma.get(times[i]), b0 = mb.get(times[i - 1]), b1 = mb.get(times[i]);
      if (a0 > 0 && a1 > 0 && b0 > 0 && b1 > 0) { ra.push(Math.log(a1 / a0)); rb.push(Math.log(b1 / b0)); }
    }
    return [ra, rb];
  }
  function basketMap(maps) {
    const times = new Map();
    maps.forEach((m) => {
      const ts = [...m.keys()].sort((x, y) => x - y);
      for (let i = 1; i < ts.length; i++) { const r = Math.log(m.get(ts[i]) / m.get(ts[i - 1])); if (!fin(r)) continue; const e = times.get(ts[i]) || [0, 0]; e[0] += r; e[1]++; times.set(ts[i], e); }
    });
    const ts = [...times.keys()].sort((x, y) => x - y);
    const out = new Map(); let lvl = 100;
    if (ts.length) out.set(ts[0] - 1, lvl);
    ts.forEach((x) => { const [s, c] = times.get(x); if (c >= Math.max(3, maps.length * 0.5)) { lvl *= Math.exp(s / c); out.set(x, lvl); } });
    return out;
  }
  const isLev = (b) => /(UP|DOWN|BULL|BEAR)$/.test(b) && b.length > 4;

  // ---------- universe ----------
  async function loadTickers() {
    const all = await getJSON(API + 'ticker/24hr');
    // only pairs still trading: a delisted pair (e.g. XMR, Feb 2024) keeps an old closeTime and candles that stop years ago
    const live = Date.now() - 2 * 86400000;
    const rows = all.filter((x) => x.symbol.endsWith('USDT') && +x.closeTime > live).map((x) => ({
      sym: x.symbol, base: x.symbol.slice(0, -4), last: +x.lastPrice, chg: +x.priceChangePercent,
      open: +x.openPrice, high: +x.highPrice, low: +x.lowPrice, qv: +x.quoteVolume
    })).filter((r) => r.base && !STABLES.has(r.base) && !isLev(r.base) && r.last > 0);
    st.tickers = rows;
    st.bySym = new Map(rows.map((r) => [r.base, r]));
    st.symbols = rows.filter((r) => r.qv >= 50000).map((r) => r.base).sort();
  }
  async function loadRanking() {
    const byVol = st.tickers.filter((r) => r.qv >= MIN_VOL).sort((a, b) => b.qv - a.qv).map((r) => r.base);
    let order = null;
    try {
      const cg = await getJSON(CG); const seen = new Set();
      st.cgId = {}; cg.forEach((c) => { const sy = String(c.symbol || '').toUpperCase(); if (!st.cgId[sy] && c.id) st.cgId[sy] = c.id; });
      order = cg.map((c) => String(c.symbol || '').toUpperCase()).filter((s) => { if (seen.has(s) || !st.bySym.has(s) || STABLES.has(s)) return false; seen.add(s); return true; });
      if (order.length < 50) order = null;
    } catch (_) { order = null; }
    st.cgOk = !!order;
    const base = order || byVol;
    st.top100 = base.slice(0, 100);
    if (!st.top100.includes('BTC')) st.top100.unshift('BTC');
    st.top10 = st.top100.slice(0, 10); st.top20 = st.top100.slice(0, 20);
    try { const g = await getJSON(CG_GLOBAL); st.global = g && g.data ? Object.assign({}, g.data.market_cap_percentage, { cap: g.data.total_market_cap && g.data.total_market_cap.usd }) : null; } catch (_) { st.global = null; }
  }

  // ---------- explanations ----------
  function renderExplanations() {
    document.querySelectorAll('[data-x]').forEach((card) => {
      const old = card.querySelector('.explain'); if (old) old.remove();
      const x = I.pick((window.TXA || {})[card.dataset.x]); if (!x) return;
      const det = el('details', 'explain'); det.open = true; det.append(el('summary', null, t('explain')));
      String(x).split(/\n\n+/).forEach((p) => det.append(el('p', null, p)));
      card.append(det);
    });
  }

  // ---------- breadth ----------
  function cellBox(box, v, label, color) { const d = el('div'); const b = el('b', null, v); if (color) b.style.color = color; d.append(b, el('span', null, label)); box.append(d); }
  function miniTable(id, list, caption, cols) {
    const tb = $(id); tb.replaceChildren(); tb.append(el('caption', null, caption));
    const h = tb.insertRow(); cols.forEach((c) => h.append(el('th', null, c.h)));
    list.forEach((r) => {
      const tr = tb.insertRow(); tr.className = 'click'; tr.title = t('openCoin', { c: r.base || r.x });
      cols.forEach((c) => { const td = el('td', c.n ? 'n' : null, c.v(r)); if (c.color) td.style.color = c.color(r); tr.append(td); });
      tr.addEventListener('click', () => selectCoin(r.base || r.x, true));
    });
  }
  function renderBreadth() {
    const rows = st.tickers.filter((r) => r.qv >= MIN_VOL);
    const up = rows.filter((r) => r.chg > 0).length, down = rows.filter((r) => r.chg < 0).length, n = rows.length;
    const pu = n ? up / n * 100 : 0;
    const bar = $('breadth-bar');
    bar.querySelector('.b-up').style.width = pu + '%';
    bar.querySelector('.b-down').style.width = (n ? down / n * 100 : 0) + '%';
    const chg = rows.map((r) => r.chg).sort((a, b) => a - b);
    const med = chg.length ? chg[Math.floor(chg.length / 2)] : NaN, avg = chg.length ? chg.reduce((a, b) => a + b, 0) / chg.length : NaN;
    const box = $('breadth-stats'); box.replaceChildren();
    cellBox(box, pu.toFixed(0) + '%', t('up') + ' (' + t('ofN', { a: up, n }) + ')', pu >= 50 ? 'var(--ok)' : 'var(--bad)');
    cellBox(box, pct(med), t('median')); cellBox(box, pct(avg), t('mean'));
    cellBox(box, String(rows.filter((r) => r.chg >= 5).length), t('up5'), 'var(--ok)');
    cellBox(box, String(rows.filter((r) => r.chg <= -5).length), t('down5'), 'var(--bad)');
    const btc = st.bySym.get('BTC');
    const word = pu >= 70 ? t('bWide') : pu >= 55 ? t('bPos') : pu > 45 ? t('bMixed') : pu > 30 ? t('bNeg') : t('bDown');
    $('breadth-note').textContent = word + (btc ? '. BTC: ' + pct(btc.chg) + '.' : '.') + (btc && btc.chg > 0 && pu < 45 ? t('bNarrow') : '');

    const top = st.tickers.filter((r) => st.top100.includes(r.base));
    const byChg = [...top].sort((a, b) => b.chg - a.chg);
    const cols = [{ h: t('coinCol'), v: (r) => r.base }, { h: t('priceCol'), v: (r) => price(r.last), n: true }, { h: '24h', v: (r) => pct(r.chg), n: true, color: (r) => (r.chg >= 0 ? 'var(--ok)' : 'var(--bad)') }];
    miniTable('t-gainers', byChg.slice(0, 8), t('gainers'), cols);
    miniTable('t-losers', byChg.slice(-8).reverse(), t('losers'), cols);
    const vol = top.map((r) => ({ ...r, range: (r.high - r.low) / r.open * 100 })).sort((a, b) => b.range - a.range).slice(0, 10);
    miniTable('t-volatile', vol, '', [cols[0], cols[1], { h: t('rangeCol'), v: (r) => r.range.toFixed(1) + '%', n: true }]);
    const dl = $('coin-list'); if (!dl.children.length) st.symbols.forEach((s) => dl.append(new Option(s)));
  }

  // ---------- charts ----------
  function makeChart(container, o = {}) {
    if (st.charts[container.id]) { try { st.charts[container.id].remove(); } catch (_) { /* ignore */ } }
    container.replaceChildren();
    const c = LW.createChart(container, {
      autoSize: true,
      layout: { background: { type: 'solid', color: 'transparent' }, textColor: '#5E503F', fontFamily: 'Crimson Pro, Georgia, serif', fontSize: 12 },
      grid: { vertLines: { color: 'rgba(120,100,70,.07)' }, horzLines: { color: 'rgba(120,100,70,.10)' } },
      timeScale: { borderColor: '#E4D6BC', timeVisible: !!o.intraday, secondsVisible: false, rightOffset: 4, fixLeftEdge: true, fixRightEdge: true, lockVisibleTimeRangeOnResize: true },
      rightPriceScale: { borderColor: '#E4D6BC', autoScale: true, mode: o.log ? LW.PriceScaleMode.Logarithmic : LW.PriceScaleMode.Normal },
      crosshair: { mode: LW.CrosshairMode.Normal }, localization: { locale: 'en-US' }
    });
    st.charts[container.id] = c;
    return c;
  }
  // fit the whole history once the chart has its real size (autoSize measures after the first frame)
  function fitLater(c) { const go = () => { try { c.timeScale().fitContent(); } catch (_) { /* removed */ } }; go(); requestAnimationFrame(go); setTimeout(go, 250); }
  const fmtP = { type: 'custom', formatter: price, minMove: 1e-8 };
  function legend(chart, lg, items) {
    const render = (p) => {
      lg.replaceChildren();
      items.forEach((it) => {
        let v = p && p.seriesData ? p.seriesData.get(it.s) : null;
        if (!v) { const d = it.s.data(); v = d.length ? d[d.length - 1] : null; }
        const val = v ? (v.close != null ? v.close : v.value) : NaN;
        const sp = el('span'); const sw = el('i'); sw.style.background = it.color;
        sp.append(sw, document.createTextNode(it.name + ': ' + (it.fmt || price)(val))); lg.append(sp);
      });
    };
    chart.subscribeCrosshairMove(render); render(null);
  }
  async function klines(sym, interval, limit) {
    const k = await getJSON(API + 'klines?symbol=' + sym + '&interval=' + interval + '&limit=' + limit);
    return k.map((x) => ({ time: Math.floor(x[0] / 1000), open: +x[1], high: +x[2], low: +x[3], close: +x[4], vol: +x[7] }));
  }
  async function renderCoin() {
    const base = st.coin, tf = st.tf, intraday = tf === '4h';
    $('coin-title').textContent = base + '/USDT';
    $('coinbtc-title').textContent = t('inBtcTitle', { c: base });
    let k, kb;
    try { [k, kb] = await Promise.all([klines(base + 'USDT', tf, 600), base === 'BTC' ? null : klines('BTCUSDT', tf, 600)]); }
    catch (e) { $('ch-coin').replaceChildren(el('div', 'empty', t('coinLoadFail', { c: base }))); return; }
    if (base !== st.coin || tf !== st.tf) return;
    const closes = k.map((x) => x.close);
    const c = makeChart($('ch-coin'), { intraday });
    const cs = c.addCandlestickSeries({ upColor: COL.green, downColor: COL.red, borderUpColor: COL.green, borderDownColor: COL.red, wickUpColor: COL.green, wickDownColor: COL.red, priceFormat: fmtP });
    cs.setData(k.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })));
    const vs = c.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'custom', formatter: usdShort }, lastValueVisible: false, priceLineVisible: false });
    c.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
    vs.setData(k.map((x) => ({ time: x.time, value: x.vol, color: x.close >= x.open ? 'rgba(47,125,79,.35)' : 'rgba(168,50,45,.35)' })));
    const ma = (w, col) => { const s = c.addLineSeries({ color: col, lineWidth: 1.4, priceLineVisible: false, lastValueVisible: false, priceFormat: fmtP }); const m = sma(closes, w); s.setData(k.map((x, i) => ({ time: x.time, value: m[i] })).filter((p) => fin(p.value))); return s; };
    const m20 = ma(20, COL.gold), m50 = ma(50, COL.blue), m200 = ma(200, COL.purple);
    legend(c, $('lg-coin'), [{ s: cs, name: base, color: COL.ink }, { s: m20, name: 'MA20', color: COL.gold }, { s: m50, name: 'MA50', color: COL.blue }, { s: m200, name: 'MA200', color: COL.purple }]);
    const r = rsi(closes);
    const rc = makeChart($('ch-rsi'), { intraday });
    const rs = rc.addLineSeries({ color: COL.teal, lineWidth: 1.5, priceLineVisible: false, priceFormat: { type: 'custom', formatter: (v) => v.toFixed(1) } });
    rs.setData(k.map((x, i) => ({ time: x.time, value: r[i] })).filter((p) => fin(p.value)));
    [70, 30].forEach((lv) => rs.createPriceLine({ price: lv, color: lv === 70 ? COL.red : COL.green, lineWidth: 1, lineStyle: LW.LineStyle.Dashed, axisLabelVisible: true, title: '' }));
    legend(rc, $('lg-rsi'), [{ s: rs, name: 'RSI 14', color: COL.teal, fmt: (v) => (fin(v) ? v.toFixed(1) : '—') }]);
    let syncing = false;
    const sync = (a, b) => a.timeScale().subscribeVisibleLogicalRangeChange((rg) => { if (syncing || !rg) return; syncing = true; b.timeScale().setVisibleLogicalRange(rg); syncing = false; });
    sync(c, rc); sync(rc, c);
    c.timeScale().setVisibleLogicalRange({ from: Math.max(0, k.length - 220), to: k.length + 4 });
    // indicator cells
    const last = closes[closes.length - 1], mAt = (w) => sma(closes, w)[closes.length - 1];
    const back = (n) => (closes.length > n ? (last / closes[closes.length - 1 - n] - 1) * 100 : NaN);
    const step = { '1d': 1, '4h': 6, '1w': 1 / 7 }[tf];
    const rets = []; for (let i = Math.max(1, Math.round(closes.length - 31 * step)); i < closes.length; i++) rets.push(Math.log(closes[i] / closes[i - 1]));
    const mean = rets.reduce((a, b) => a + b, 0) / Math.max(1, rets.length);
    const sd = Math.sqrt(rets.reduce((a, b) => a + (b - mean) * (b - mean), 0) / Math.max(1, rets.length - 1));
    const annVol = sd * Math.sqrt({ '1d': 365, '4h': 365 * 6, '1w': 52 }[tf]) * 100;
    const box = $('coin-ind'); box.replaceChildren();
    const rl = r[r.length - 1];
    cellBox(box, fin(rl) ? rl.toFixed(1) : '—', 'RSI 14' + (rl >= 70 ? ' · ' + t('rsiHigh') : rl <= 30 ? ' · ' + t('rsiLow') : ''), rl >= 70 ? 'var(--bad)' : rl <= 30 ? 'var(--ok)' : '');
    [20, 50, 200].forEach((w) => { if (closes.length < w) return; const v = (last / mAt(w) - 1) * 100; cellBox(box, pct(v, 1), t('vsMa', { m: 'MA' + w }), v >= 0 ? 'var(--ok)' : 'var(--bad)'); });
    if (tf === '1d') { [[7, 'chg7'], [30, 'chg30']].forEach(([n, key]) => { const v = back(n); cellBox(box, pct(v, 1), t(key), v >= 0 ? 'var(--ok)' : 'var(--bad)'); }); }
    cellBox(box, fin(annVol) ? annVol.toFixed(0) + '%' : '—', t('annVol'));
    // coin priced in BTC
    const holder = $('ch-coinbtc');
    if (!kb) { if (st.charts['ch-coinbtc']) { st.charts['ch-coinbtc'].remove(); delete st.charts['ch-coinbtc']; } holder.replaceChildren(el('div', 'empty', t('isBtc'))); $('lg-coinbtc').replaceChildren(); return; }
    const bm = new Map(kb.map((x) => [x.time, x.close]));
    const ratio = k.filter((x) => bm.has(x.time)).map((x) => ({ time: x.time, value: x.close / bm.get(x.time) }));
    const fB = (v) => (fin(v) ? (v >= 0.01 ? v.toFixed(5) : v.toExponential(3)) + ' ₿' : '—');
    const bc = makeChart(holder, { intraday });
    const s1 = bc.addLineSeries({ color: COL.orange, lineWidth: 1.8, priceLineVisible: false, priceFormat: { type: 'custom', formatter: fB, minMove: 1e-10 } }); s1.setData(ratio);
    const r50 = sma(ratio.map((p) => p.value), 50);
    const s2 = bc.addLineSeries({ color: COL.blue, lineWidth: 1.3, priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'custom', formatter: fB, minMove: 1e-10 } });
    s2.setData(ratio.map((p, i) => ({ time: p.time, value: r50[i] })).filter((p) => fin(p.value)));
    legend(bc, $('lg-coinbtc'), [{ s: s1, name: base + '/BTC', color: COL.orange, fmt: fB }, { s: s2, name: 'MA50', color: COL.blue, fmt: fB }]);
    bc.timeScale().setVisibleLogicalRange({ from: Math.max(0, ratio.length - 220), to: ratio.length + 4 });
  }
  function renderQuote() {
    const r = st.bySym.get(st.coin);
    $('coin-price').textContent = r ? price(r.last) : '—';
    const c = $('coin-chg'); c.textContent = r ? pct(r.chg) + ' (24h)' : ''; c.className = 'num ' + (r && r.chg >= 0 ? 'up' : 'down');
  }

  // ---------- ETH/BTC ----------
  async function renderEthBtc() {
    let k; try { k = await klines('ETHBTC', '1d', 1000); } catch (_) { $('ch-ethbtc').replaceChildren(el('div', 'empty', t('binanceFail'))); return; }
    const fB = (v) => (fin(v) ? v.toFixed(5) + ' ₿' : '—');
    const c = makeChart($('ch-ethbtc'), {});
    const s = c.addLineSeries({ color: COL.purple, lineWidth: 1.8, priceLineVisible: false, priceFormat: { type: 'custom', formatter: fB, minMove: 1e-6 } });
    s.setData(k.map((x) => ({ time: x.time, value: x.close })));
    const m = sma(k.map((x) => x.close), 200);
    const s2 = c.addLineSeries({ color: COL.gold, lineWidth: 1.3, priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'custom', formatter: fB, minMove: 1e-6 } });
    s2.setData(k.map((x, i) => ({ time: x.time, value: m[i] })).filter((p) => fin(p.value)));
    legend(c, $('lg-ethbtc'), [{ s, name: 'ETH/BTC', color: COL.purple, fmt: fB }, { s: s2, name: 'MA200', color: COL.gold, fmt: fB }]);
    fitLater(c);
  }

  // ---------- altseason ----------
  function dataBases() { const h = location.hostname, out = []; if (h.endsWith('.github.io')) out.push('https://raw.githubusercontent.com/' + h.split('.')[0] + '/' + location.pathname.split('/').filter(Boolean)[0] + '/main/data/'); out.push('data/'); return out; }
  // 2026-12-08 (Moshe: "takes a long time to load"): draw at once from data/altseason.json (full history, refreshed by GitHub Actions every 6 h)
  // and CoinMarketCap's value; the live recomputation (50 coins from Binance) runs in the background and only adds the newest days.
  async function altLive() {
    if (st.altBusy) return; st.altBusy = true;
    try {
      const list = st.top100.filter((b) => b !== 'BTC').slice(0, 50), maps = {}, all = ['BTC'].concat(list);
      const hasHist = st.altHist && st.altHist !== 'none', lim = hasHist ? 100 : 1000; // with the history file only the last ~10 days are new: 100 candles are enough
      for (let i = 0; i < all.length; i += 10) {
        await Promise.all(all.slice(i, i + 10).map(async (b) => { try { const k = await klines(b + 'USDT', '1d', lim); maps[b] = new Map(k.map((x) => [x.time, x.close])); } catch (_) { maps[b] = new Map(); } }));
      }
      const btc = maps.BTC; const days = [...btc.keys()].sort((a, b) => a - b), series = [];
      for (let i = 90; i < days.length; i++) {
        const t1 = days[i], t0 = days[i - 90]; const rb = btc.get(t1) / btc.get(t0) - 1;
        let n = 0, beat = 0;
        list.forEach((b) => { const m = maps[b]; const a0 = m.get(t0), a1 = m.get(t1); if (a0 > 0 && a1 > 0) { n++; if (a1 / a0 - 1 > rb) beat++; } });
        if (n >= 20) series.push({ time: t1, value: beat / n * 100 });
      }
      st.altCache = series;
    } finally { st.altBusy = false; }
    renderAltseason(false);
  }
  async function renderAltseason(force) {
    const box = $('altseason-stats');
    if (!st.altHist) {
      st.altHist = 'none';
      for (const u of dataBases()) { try { const r = await fetch(u + 'altseason.json?t=' + Math.floor(Date.now() / 600000), { cache: 'no-store' }); if (r.ok) { const j = await r.json(); if (j.series && j.series.length > 200) { st.altHist = j; break; } } } catch (_) { /* next */ } }
    }
    if ((!st.altCache || force) && st.top100.length) altLive(); // background, redraws when done
    if (!st.altCache && (!st.altHist || st.altHist === 'none')) { box.replaceChildren(el('span', 'muted', t('loadingAlt'))); return; }
    let series = st.altCache || [];
    // full history (back to 2014 where available) computed every 6 h by GitHub Actions; today's live value is appended
    if (st.altHist && st.altHist !== 'none') {
      const hist = st.altHist.series.map(([tm, v]) => ({ time: tm, value: v }));
      const lastT = hist[hist.length - 1].time;
      series = hist.concat(series.filter((p) => p.time > lastT));
    }
    box.replaceChildren();
    const he = I.lang === 'he';
    // CoinMarketCap's own Altcoin Season Index (saved by GitHub Actions in data/cmc.json) when available
    let cmcAlt = NaN;
    for (const u of dataBases()) { try { const r = await fetch(u + 'cmc.json?t=' + Math.floor(Date.now() / 600000), { cache: 'no-store' }); if (r.ok) { const j = await r.json(); const v = j && j.data && j.data.alt && (j.data.alt.altcoin_index ?? j.data.alt.value); if (v != null) cmcAlt = +v; break; } } catch (_) { /* next */ } }
    const now = series.length ? series[series.length - 1].value : NaN;
    const head = fin(cmcAlt) ? cmcAlt : now;
    const season = head >= 75 ? t('altSeason') : head <= 25 ? t('btcSeason') : t('neutralSeason');
    // CoinGlass-style bar: Bitcoin Season ← → Altcoin Season with a marker
    $('as-gauge').innerHTML = '<div class="asg-num">' + (fin(head) ? Math.round(head) : '—') + '</div>' +
      '<div class="asg-bar"><span class="l">' + (he ? 'עונת ביטקוין' : 'Bitcoin Season') + '</span><span class="r">' + (he ? 'עונת אלטקוינים' : 'Altcoin Season') + '</span>' +
      '<i style="left:' + (fin(head) ? head : 50) + '%"></i><b class="t25"></b><b class="t75"></b></div>' +
      '<div class="asg-cap">' + season + (fin(cmcAlt) ? ' · CoinMarketCap' : '') + '</div>';
    cellBox(box, fin(now) ? now.toFixed(0) : '—', t('altNow') + ' · ' + (he ? 'חישוב האתר' : 'site calculation'), now >= 75 ? 'var(--ok)' : now <= 25 ? 'var(--bad)' : '');
    if (fin(cmcAlt)) cellBox(box, cmcAlt.toFixed(0), 'CoinMarketCap Altcoin Season Index');
    if (st.global) {
      if (fin(st.global.btc)) cellBox(box, st.global.btc.toFixed(1) + '%', t('btcDom'));
      if (fin(st.global.eth)) cellBox(box, st.global.eth.toFixed(1) + '%', t('ethDom'));
    }
    $('as-src').innerHTML = (he ? 'אותו מדד במקורות החינמיים: ' : 'The same index on free sources: ') +
      ['https://www.blockchaincenter.net/altcoin-season-index/|Blockchain Center', 'https://www.coinglass.com/pro/i/alt-coin-season|CoinGlass', 'https://coinmarketcap.com/charts/altcoin-season-index/|CoinMarketCap']
        .map((x) => { const [u, n] = x.split('|'); return '<a href="' + u + '" target="_blank" rel="noopener">' + n + ' ↗</a>'; }).join(' · ');
    // Blockchain Center-style chart: red (altcoin season) → yellow → blue (bitcoin season) background
    const holder = $('ch-alt');
    if (st.charts['ch-alt']) { try { st.charts['ch-alt'].remove(); } catch (_) { /* ignore */ } delete st.charts['ch-alt']; }
    const P = window.Plotly; if (!P) return;
    const x = series.map((p) => new Date(p.time * 1000).toISOString().slice(0, 10)), y = series.map((p) => p.value);
    const stops = [[0, [61, 110, 185]], [25, [92, 177, 196]], [45, [135, 196, 140]], [55, [240, 215, 100]], [75, [245, 160, 80]], [100, [220, 60, 60]]];
    const colAt = (v) => { for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) { const [a0, c0] = stops[i - 1], [a1, c1] = stops[i], f = (v - a0) / (a1 - a0); return 'rgba(' + c0.map((c, k) => Math.round(c + (c1[k] - c) * f)).join(',') + ',0.55)'; } return 'rgba(220,60,60,0.55)'; };
    const shapes = [];
    for (let v = 0; v < 100; v += 2) shapes.push({ type: 'rect', xref: 'paper', yref: 'y', x0: 0, x1: 1, y0: v, y1: v + 2, fillcolor: colAt(v + 1), line: { width: 0 }, layer: 'below' });
    [[75, he ? '▲ עונת אלטקוינים · 75' : '▲ Altcoin Season · 75'], [25, he ? '▼ עונת ביטקוין · 25' : '▼ Bitcoin Season · 25']].forEach(([v]) => shapes.push({ type: 'line', xref: 'paper', yref: 'y', x0: 0, x1: 1, y0: v, y1: v, line: { color: '#2d4a8a', width: 1.2 } }));
    const ann = [[75, he ? '▲ עונת אלטקוינים · 75' : '▲ Altcoin Season · 75'], [25, he ? '▼ עונת ביטקוין · 25' : '▼ Bitcoin Season · 25']]
      .map(([v, txt]) => ({ xref: 'paper', x: 0.995, xanchor: 'right', yref: 'y', y: v, yanchor: 'bottom', text: txt, showarrow: false, bgcolor: '#2d4a8a', font: { color: 'rgb(255,255,255)', size: 11 } }));
    P.react(holder, [{ type: 'scatter', mode: 'lines', x, y, line: { color: '#1f2430', width: 1.4 }, name: t('altIndex'), hovertemplate: '%{x}<br>' + t('altIndex') + ': %{y:.0f}<extra></extra>' }],
      { paper_bgcolor: '#fff', plot_bgcolor: '#fff', height: 420, margin: { l: 10, r: 46, t: 34, b: 30 }, shapes, annotations: ann, showlegend: false, dragmode: 'zoom', hovermode: 'x', uirevision: 'alt',
        font: { family: '"Open Sans", Arial, sans-serif', size: 12, color: '#1f2430' },
        xaxis: { type: 'date', showgrid: false, rangeselector: { x: 0, y: 1.08, buttons: [{ count: 1, step: 'year', label: '1Y' }, { count: 3, step: 'year', label: '3Y' }, { count: 5, step: 'year', label: '5Y' }, { step: 'all', label: he ? 'הכול' : 'All' }] } },
        yaxis: { side: 'right', range: [0, 100], dtick: 10, showgrid: false, fixedrange: false } },
      { responsive: true, displaylogo: false, modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d'] });
  }



  // ---------- sectors (CoinGecko categories, saved by GitHub Actions every 15 min) ----------
  async function renderSectors() {
    const tbl = $('sec-table'); if (!tbl) return;
    let cats = null;
    for (const u of dataBases()) { try { const r = await fetch(u + 'categories.json?t=' + Math.floor(Date.now() / 600000), { cache: 'no-store' }); if (r.ok) { cats = (await r.json()).categories; break; } } catch (_) { /* next */ } }
    if (!cats) { try { cats = await (await fetch('https://api.coingecko.com/api/v3/coins/categories')).json(); } catch (_) { tbl.innerHTML = '<tr><td class="muted">—</td></tr>'; return; } }
    const he = I.lang === 'he';
    const total = st.global && st.global.cap ? st.global.cap : null;
    const q = $('sec-q'), sortSel = $('sec-sort');
    if (!sortSel.options.length) {
      [['chg', he ? 'מיון: שינוי 24ש׳' : 'Sort: 24h change'], ['cap', he ? 'מיון: שווי שוק' : 'Sort: market cap'], ['vol', he ? 'מיון: נפח' : 'Sort: volume']].forEach(([v, l]) => sortSel.append(new Option(l, v)));
      q.placeholder = he ? 'חיפוש מגזר…' : 'Search sector…';
      q.addEventListener('input', () => renderSectors()); sortSel.addEventListener('change', () => renderSectors());
    }
    const term = q.value.trim().toLowerCase(), key = sortSel.value || 'chg';
    const big = (v) => (v >= 1e12 ? '$' + (v / 1e12).toFixed(2) + 'T' : v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + 'B' : '$' + (v / 1e6).toFixed(1) + 'M');
    const capSum = cats.reduce((s, c) => Math.max(s, c.market_cap || 0), 0);
    const list = cats.filter((c) => c.market_cap > 5e7 && Math.abs(c.market_cap_change_24h || 0) < 300 && !/wrapped|bridged/i.test(c.name) && (!term || c.name.toLowerCase().includes(term)))
      .sort((a, b) => (key === 'cap' ? b.market_cap - a.market_cap : key === 'vol' ? (b.volume_24h || 0) - (a.volume_24h || 0) : (b.market_cap_change_24h || 0) - (a.market_cap_change_24h || 0))).slice(0, 100);
    const head = he ? ['#', 'מגזר', 'שינוי 24ש׳', 'המטבעות המובילים', 'שווי שוק', 'דומיננטיות', 'נפח 24ש׳'] : ['#', 'Sector', '24h change', 'Top coins', 'Market cap', 'Dominance', '24h volume'];
    tbl.innerHTML = '<thead><tr>' + head.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + list.map((c, i) => {
      const ch = c.market_cap_change_24h, up = ch >= 0;
      const dom = total ? (c.market_cap / total * 100) : (c.market_cap / capSum * 100);
      return '<tr><td class="muted">' + (i + 1) + '</td><td><a href="https://www.coingecko.com/en/categories/' + encodeURIComponent(c.id) + '" target="_blank" rel="noopener"><b>' + c.name + '</b></a></td>' +
        '<td class="num ' + (up ? 'up' : 'down') + '">' + (ch == null ? '—' : (up ? '▲ ' : '▼ ') + Math.abs(ch).toFixed(2) + '%') + '</td>' +
        '<td class="tops">' + (c.top_3_coins || []).map((u) => '<img src="' + u + '" alt="" loading="lazy" width="22" height="22">').join('') + '</td>' +
        '<td class="num">' + big(c.market_cap) + '</td><td class="num">' + dom.toFixed(2) + '%</td><td class="num">' + (c.volume_24h ? big(c.volume_24h) : '—') + '</td></tr>';
    }).join('') + '</tbody>';
  }

  // ---------- correlations ----------
  async function ensureKlines(win, list) {
    const { interval, limit } = WIN[win];
    st.kl[win] = st.kl[win] || {};
    const todo = list.filter((b) => !st.kl[win][b]);
    let done = list.length - todo.length;
    const prog = $('corr-progress'); const token = ++st.loadingCorr;
    for (let i = 0; i < todo.length; i += 8) {
      await Promise.all(todo.slice(i, i + 8).map(async (b) => {
        try { const k = await klines(b + 'USDT', interval, limit); st.kl[win][b] = new Map(k.map((x) => [x.time, x.close])); } catch (_) { st.kl[win][b] = new Map(); }
        done++;
      }));
      if (token === st.loadingCorr) prog.textContent = t('loadingCorr', { a: done, n: list.length });
    }
    if (token === st.loadingCorr) prog.textContent = t('rankBy', { s: t(st.cgOk ? 'rankCap' : 'rankVol') });
  }
  async function renderCorr() {
    const win = st.win, base = st.coin;
    const list = [...new Set(st.top100.concat([base, 'BTC', 'ETH']))].filter((b) => st.bySym.has(b));
    await ensureKlines(win, list);
    if (win !== st.win || base !== st.coin) return;
    const K = st.kl[win], me = K[base];
    $('btclaw-title').textContent = t('lawTitle', { c: base });
    $('topcorr-title').textContent = t('topTitle', { c: base });
    const box = $('btclaw'); box.replaceChildren();
    const verdict = $('btclaw-verdict');
    const fmt = (x) => (fin(x) ? x.toFixed(3) : '—');
    const cc = (x) => (x >= 0.7 ? 'var(--bad)' : x <= 0.4 ? 'var(--ok)' : '');
    if (!me || me.size < 6) { verdict.textContent = t('noCoinData', { c: base }); }
    else {
      const [a, b] = base === 'BTC' ? [[], []] : alignedReturns(me, K.BTC || new Map());
      const cBtc = corr(a, b), bBtc = beta(a, b);
      const cEth = base === 'ETH' ? NaN : corr(...alignedReturns(me, K.ETH || new Map()));
      const b10 = basketMap(st.top10.filter((x) => x !== base).map((x) => K[x]).filter((m) => m && m.size));
      const b100 = basketMap(st.top100.filter((x) => x !== base).map((x) => K[x]).filter((m) => m && m.size));
      const c10 = corr(...alignedReturns(me, b10)), c100 = corr(...alignedReturns(me, b100));
      if (base !== 'BTC') { cellBox(box, fmt(cBtc), t('corrBtc'), cc(cBtc)); cellBox(box, fin(bBtc) ? bBtc.toFixed(2) : '—', t('betaBtc')); }
      if (base !== 'ETH') cellBox(box, fmt(cEth), t('corrEth'));
      cellBox(box, fmt(c10), t('corr10')); cellBox(box, fmt(c100), t('corr100'));
      const vars = { c: base, r: fin(cBtc) ? cBtc.toFixed(2) : '—', b: fin(bBtc) ? bBtc.toFixed(1) : '—' };
      verdict.textContent = base === 'BTC' ? t('lawBtc') : !fin(cBtc) ? '' : cBtc >= 0.7 ? t('lawHigh', vars) : cBtc >= 0.4 ? t('lawMid', vars) : t('lawLow', vars);
      const scores = st.top100.filter((x) => x !== base && K[x] && K[x].size > 5).map((x) => ({ x, c: corr(...alignedReturns(me, K[x])) })).filter((o) => fin(o.c)).sort((p, q) => q.c - p.c);
      const cols = [{ h: t('coinCol'), v: (o) => o.x }, { h: t('corrCol'), v: (o) => o.c.toFixed(3), n: true }];
      miniTable('t-pos', scores.slice(0, 5), t('mostCorr'), cols);
      miniTable('t-neg', scores.slice(-5).reverse(), t('leastCorr'), cols);
    }
    const top = st.top20.filter((x) => K[x] && K[x].size > 5);
    const tb = $('t-heat'); tb.replaceChildren();
    const h = tb.insertRow(); h.append(el('th'));
    top.forEach((x) => h.append(el('th', null, x)));
    top.forEach((y) => {
      const tr = tb.insertRow(); tr.append(el('th', null, y));
      top.forEach((x) => {
        const v = x === y ? 1 : corr(...alignedReturns(K[y], K[x]));
        const td = el('td', null, fin(v) ? v.toFixed(2) : ''); const a = fin(v) ? Math.min(Math.abs(v), 1) : 0;
        td.style.background = v >= 0 ? `rgba(184,118,42,${a * 0.85})` : `rgba(45,93,138,${a * 0.85})`;
        if (a > 0.6) td.style.color = '#fff'; td.title = y + ' / ' + x; tr.append(td);
      });
    });
  }

  // ---------- selection / index ----------
  async function selectCoin(base, scroll) {
    base = String(base || '').trim().toUpperCase().replace(/USDT$/, '');
    if (!st.bySym.has(base)) { setStatus(t('notFound', { c: base }), true); return; }
    setStatus(''); st.coin = base; $('coin-input').value = base;
    try { history.replaceState(null, '', '?coin=' + base + location.hash); } catch (_) { /* ignore */ }
    if (scroll) $('coin').scrollIntoView({ behavior: 'smooth' });
    const cc = $('cc-link');
    if (cc) { const id = st.cgId && st.cgId[base]; cc.hidden = !id; if (id) cc.href = 'https://coincodex.com/crypto/' + encodeURIComponent(id) + '/price-prediction/'; }
    renderQuote(); await renderCoin(); renderCorr();
  }
  function initIndex() {
    const nav = $('index-nav');
    // same sidebar as the Bitcoin page: Home + every Bitcoin category (links back), then the Altcoins section expanded
    const P = (x) => I.pick(x);
    const top = document.createDocumentFragment();
    const mk = (cls, href, text) => { const a = document.createElement('a'); a.className = cls; a.href = href; a.textContent = text; return a; };
    top.append(mk('cat ext', 'index.html#', P(I.UI.home)));
    ['risk', 'cycles', 'projection', 'ma', 'indicators', 'onchain', 'mining', 'price', 'halving', 'pricedbtc', 'macro', 'etf', 'calc']
      .forEach((k) => { if (I.CATS[k]) top.append(mk('cat ext', 'index.html#cat-' + k, P(I.CATS[k])[0])); });
    const head = mk('cat on alts-head', '#', I.lang === 'he' ? 'אלטקוינים' : 'Altcoins');
    const fold = document.createElement('span'); fold.className = 'cat-fold'; fold.textContent = '▾'; head.append(fold);
    top.append(head);
    nav.querySelectorAll('a.cat:not(.ext)').forEach((a) => a.classList.add('cat2'));
    const subs = Array.from(nav.children); // the Altcoins list (group titles + links), folded / unfolded by the head
    nav.prepend(top);
    // clicking the open Altcoins category folds / unfolds its list, like the categories on the Bitcoin page
    head.addEventListener('click', (e) => { e.preventDefault(); const closed = fold.textContent === '▾';
      subs.forEach((x) => { x.hidden = closed; }); fold.textContent = closed ? '◂' : '▾'; });
    nav.querySelectorAll('a[data-target]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); const tg = $(a.dataset.target); if (tg) tg.scrollIntoView({ behavior: 'smooth', block: 'start' });
      document.querySelector('.index').classList.remove('open');
    }));
    document.querySelector('.index-toggle').addEventListener('click', (e) => {
      const box = document.querySelector('.index'); const open = !box.classList.contains('open');
      box.classList.toggle('open', open); e.currentTarget.setAttribute('aria-expanded', String(open));
    });
    const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) nav.querySelectorAll('a[data-target]').forEach((a) => a.classList.toggle('on', a.dataset.target === en.target.id)); }), { rootMargin: '-15% 0px -70% 0px' });
    document.querySelectorAll('.chart-card').forEach((c) => io.observe(c));
  }
  function rerenderTexts() {
    I.apply(); renderExplanations();
    if (st.tickers.length) { renderBreadth(); renderQuote(); renderCoin(); renderCorr(); if (st.altCache) renderAltseason(false); renderEthBtc(); }
  }

  // ---------- init ----------
  async function refreshTickers() { try { await loadTickers(); renderBreadth(); renderQuote(); } catch (e) { console.error(e); } }
  async function init() {
    I.apply(); renderExplanations(); initIndex();
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { I.set(I.lang === 'he' ? 'en' : 'he'); rerenderTexts(); }));
    $('coin-input').addEventListener('change', (e) => selectCoin(e.target.value));
    $('coin-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') selectCoin(e.target.value); });
    $('tf').addEventListener('change', (e) => { st.tf = e.target.value; renderCoin(); });
    $('win').addEventListener('change', (e) => { st.win = +e.target.value; renderCorr(); });
    setStatus(t('loading'));
    try { await loadTickers(); } catch (e) { setStatus(t('binanceFail'), true); console.error(e); return; }
    await loadRanking();
    setStatus('');
    renderBreadth();
    renderAltseason(true); // draws from the history file at once, live days follow in the background
    const q = new URLSearchParams(location.search).get('coin');
    await selectCoin(q && st.bySym.has(q.toUpperCase()) ? q : 'ETH');
    renderEthBtc();
    renderSectors(); setInterval(renderSectors, 15 * 60 * 1000);
    setInterval(refreshTickers, 60 * 1000);
    setInterval(() => { st.kl = {}; renderCorr(); }, 15 * 60 * 1000);
    setInterval(() => { renderAltseason(true); renderEthBtc(); }, 30 * 60 * 1000);
    if (location.hash) { const tg = document.getElementById(location.hash.slice(1)); if (tg) tg.scrollIntoView(); }
  }
  init();
})();
