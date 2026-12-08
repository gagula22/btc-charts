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
  // "what it says now" box (same look as the Bitcoin page, .rk-now) — placed right under the card's description (2026-12-08)
  function nowBox(cardId, col, val, label, title, parts) {
    const card = $(cardId); if (!card) return; const he = I.lang === 'he';
    let b = card.querySelector(':scope > .rk-now'); if (!b) { b = el('div', 'rk-now'); const d = card.querySelector(':scope > .desc') || card.querySelector(':scope > h2, :scope > .chart-head'); if (d) d.after(b); else card.prepend(b); }
    b.dir = he ? 'rtl' : 'ltr';
    b.innerHTML = '<div class="rk-v" style="border-color:' + col + '"><b style="color:' + col + '">' + val + '</b><span>' + label + '</span></div><div class="rk-t"><h4>' + title + (he ? ' · מה זה אומר עכשיו' : ' · what it says now') + '</h4>' +
      parts.filter(Boolean).map((x) => '<p' + (x.startsWith('~') ? ' class="muted"' : '') + '>' + x.replace(/^~/, '') + '</p>').join('') +
      '<p class="rk-dis">' + (he ? 'מחושב מנתונים חיים וציבוריים. תיאור של המצב, לא תחזית ולא ייעוץ השקעות.' : 'Computed from live public data. A description of the state, not a forecast or investment advice.') + '</p></div>';
  }
  const G = 'var(--ok)', R = 'var(--bad)', Y = '#ca8a04';
  const siteCache = {};
  function siteJSON(name) { // data/<name>.json from the repo (raw.githubusercontent first, then the page's own copy)
    if (!siteCache[name]) siteCache[name] = (async () => { for (const u of dataBases()) { try { const r = await fetch(u + name + '.json?t=' + Math.floor(Date.now() / 600000), { cache: 'no-store' }); if (r.ok) return await r.json(); } catch (_) { /* next */ } } return null; })();
    return siteCache[name];
  }
  // returns over N days for the coins of the altseason basket (st.altMaps, daily closes from Binance)
  function windowStats(n) {
    const M = st.altMaps; if (!M || !M.BTC) return null; const days = [...M.BTC.keys()].sort((a, b) => a - b); if (days.length <= n) return null;
    const t1 = days[days.length - 1], t0 = days[days.length - 1 - n], rb = M.BTC.get(t1) / M.BTC.get(t0) - 1, rows = [];
    Object.keys(M).forEach((b) => { if (b === 'BTC') return; const a0 = M[b].get(t0), a1 = M[b].get(t1); if (a0 > 0 && a1 > 0) rows.push({ base: b, r: (a1 / a0 - 1) * 100, last: a1 }); });
    if (rows.length < 20) return null;
    return { n, rb: rb * 100, rows, up: rows.filter((x) => x.r > 0).length, beat: rows.filter((x) => x.r > rb * 100).length };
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

    // 7 / 30-day breadth: share of the top-50 basket that rose, and that beat bitcoin (2026-12-08, Moshe item 1)
    const he = I.lang === 'he', bw = $('breadth-win'); bw.replaceChildren();
    [7, 30].forEach((n) => { const w = windowStats(n); if (!w) return; const pu0 = w.up / w.rows.length * 100, pb = w.beat / w.rows.length * 100;
      cellBox(bw, pu0.toFixed(0) + '%', (he ? 'עלו ב-' + n + ' ימים' : 'rose over ' + n + ' days') + ' (' + w.up + '/' + w.rows.length + ')', pu0 >= 50 ? G : R);
      cellBox(bw, pb.toFixed(0) + '%', (he ? 'ניצחו את BTC ב-' + n + ' ימים' : 'beat BTC over ' + n + ' days') + ' (BTC ' + pct(w.rb, 1) + ')', pb >= 50 ? G : R); });
    if (!bw.children.length) bw.append(el('span', 'muted', he ? 'חלונות 7 ו-30 יום נטענים…' : '7- and 30-day windows loading…'));
    { const w7 = windowStats(7), w30 = windowStats(30), p24 = pu;
      if (w7 && w30) { const b7 = w7.beat / w7.rows.length * 100, b30 = w30.beat / w30.rows.length * 100, col = b30 >= 60 ? G : b30 <= 35 ? R : Y;
        nowBox('c-breadth', col, b30.toFixed(0) + '%', he ? 'ניצחו את BTC ב-30 יום' : 'beat BTC over 30 days', he ? 'רוחב שוק' : 'Market breadth', [
          he ? `ב-24 השעות האחרונות ${p24.toFixed(0)}% מהמטבעות עלו. בשבוע האחרון ${b7.toFixed(0)}% מ-50 הגדולים עשו יותר מביטקוין, ובחודש האחרון ${b30.toFixed(0)}%.`
            : `Over the last 24 hours ${p24.toFixed(0)}% of coins rose. Over the last week ${b7.toFixed(0)}% of the top 50 beat bitcoin, and over the last month ${b30.toFixed(0)}%.`,
          (w30.rb < -10 && w30.up / w30.rows.length < 0.4) ? '' : '<b>' + (he ? 'מה צפוי: ' : 'What to expect: ') + '</b>' + (he ? (b30 >= 60 ? (b7 >= b30 ? 'רוב השוק מנצח את ביטקוין והשבוע אפילו יותר: הרוטציה לאלטים מתחזקת.' : 'רוב השוק מנצח את ביטקוין, אבל השבוע פחות: לבדוק אם הרוטציה נחלשת.') : b30 <= 35 ? (b7 > b30 + 10 ? 'ביטקוין מוביל בחודש, אבל השבוע יותר מטבעות מצליחים לנצח אותו: סימן ראשון לשיפור.' : 'ביטקוין מוביל ורוב האלטים מפגרים: עדיין "עונת ביטקוין", מעדיפים ביטקוין.') : 'השוק מחולק: אין מגמה ברורה בין ביטקוין לאלטים.')
            : (b30 >= 60 ? (b7 >= b30 ? 'Most of the market beats bitcoin and even more this week: the rotation to alts is strengthening.' : 'Most of the market beats bitcoin, but less this week: check whether the rotation is fading.') : b30 <= 35 ? (b7 > b30 + 10 ? 'Bitcoin leads for the month, but more coins beat it this week: a first sign of improvement.' : 'Bitcoin leads and most alts lag: still "bitcoin season", bitcoin is preferred.') : 'The market is split: no clear trend between bitcoin and alts.')),
          (w30.rb < -10 && w30.up / w30.rows.length < 0.4 ? '<b>' + (he ? 'מה צפוי: ' : 'What to expect: ') + '</b>' + (he ? `ביטקוין ירד ${Math.abs(w30.rb).toFixed(1)}% בחודש ורוב המטבעות ירדו גם הם. "ניצחו את ביטקוין" כאן אומר שהם ירדו פחות ממנו, לא שהכסף עובר לאלטים. זו ירידה שביטקוין מוביל, לא עונת אלטים.` : `Bitcoin fell ${Math.abs(w30.rb).toFixed(1)}% this month and most coins fell too. "Beat bitcoin" here means they fell less than it, not that money is moving to alts. This is a bitcoin-led decline, not an altseason.`) : ''),
          '~' + (he ? 'החלונות של 7 ו-30 יום מחושבים מ-50 המטבעות הגדולים (סגירות יומיות של Binance), כולל היום.' : 'The 7- and 30-day windows use the top 50 coins (Binance daily closes), including today.')]); } }
    const top = st.tickers.filter((r) => st.top100.includes(r.base));
    // movers: 24 hours (all top 100) or 7 / 30 days (top 50 basket) — item 2
    const seg = $('movers-seg'); if (seg && !seg.children.length) { [['24h', '24h'], ['7', he ? '7 ימים' : '7 days'], ['30', he ? '30 יום' : '30 days']].forEach(([v, l]) => { const b0 = el('button', 'seg' + (v === (st.mvWin || '24h') ? ' on' : ''), l); b0.type = 'button'; b0.addEventListener('click', () => { st.mvWin = v; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b0)); renderBreadth(); }); seg.append(b0); }); }
    const mw = st.mvWin || '24h', ww = mw === '24h' ? null : windowStats(+mw);
    const list = ww ? ww.rows.map((x) => ({ base: x.base, last: (st.bySym.get(x.base) || {}).last || x.last, chg: x.r })) : top;
    const byChg = [...list].sort((a, b) => b.chg - a.chg);
    const cols = [{ h: t('coinCol'), v: (r) => r.base }, { h: t('priceCol'), v: (r) => price(r.last), n: true }, { h: ww ? (he ? mw + ' ימים' : mw + 'd') : '24h', v: (r) => pct(r.chg), n: true, color: (r) => (r.chg >= 0 ? 'var(--ok)' : 'var(--bad)') }];
    if (ww) cols.push({ h: he ? 'מול BTC' : 'vs BTC', v: (r) => pct(r.chg - ww.rb, 1), n: true, color: (r) => (r.chg >= ww.rb ? 'var(--ok)' : 'var(--bad)') });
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
    coinDeriv(base);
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
    // item 7: where the coin sits in its BTC range (Cowen: ALT/BTC pairs are oscillators; alt runs start from range lows)
    { const he = I.lang === 'he', vals = ratio.map((p) => p.value), v = vals[vals.length - 1], lo = Math.min(...vals), hi = Math.max(...vals), pos = (v - lo) / (hi - lo || 1), fromLo = v / lo - 1, toHi = hi / v - 1, m = r50[r50.length - 1];
      const span = tf === '1d' ? (he ? Math.round(vals.length / 30) + ' חודשים' : Math.round(vals.length / 30) + ' months') : tf === '1w' ? (he ? Math.round(vals.length / 52) + ' שנים' : Math.round(vals.length / 52) + ' years') : (he ? Math.round(vals.length / 6) + ' ימים' : Math.round(vals.length / 6) + ' days');
      const col = pos <= 0.2 ? G : pos >= 0.8 ? R : Y;
      nowBox('c-coinbtc', col, Math.round(pos * 100) + '%', he ? 'מיקום בטווח מול BTC' : 'position in its BTC range', base + '/BTC', [
        he ? `${base} נמצא ב-${Math.round(pos * 100)}% מהטווח שלו מול ביטקוין ב-${span} האחרונים: ${pct(fromLo * 100, 0)} מעל השפל ו-${Math.round((1 - v / hi) * 100)}% מתחת לשיא. ${v > m ? 'מעל ל' : 'מתחת ל'}ממוצע 50 במונחי ביטקוין.`
          : `${base} sits at ${Math.round(pos * 100)}% of its range against bitcoin over the last ${span}: ${pct(fromLo * 100, 0)} above the low and ${Math.round((1 - v / hi) * 100)}% below the high. ${v > m ? 'Above' : 'Below'} its 50-period average in BTC terms.`,
        '<b>' + (he ? 'מה צפוי: ' : 'What to expect: ') + '</b>' + (he ? (pos <= 0.2 ? (v > m ? 'ליד שפל הטווח ומתחיל לעלות מעל הממוצע: לפי כהן כך מתחילות ריצות של אלטים מול ביטקוין, בתנאי שהנזילות משתפרת.' : 'ליד שפל הטווח, אבל עוד יורד מול ביטקוין: אזור מעניין לצבירה הדרגתית, בלי אישור למגמה.') : pos >= 0.8 ? 'קרוב לשיא הטווח מול ביטקוין: חלק גדול מהביצועים העודפים כבר קרה, הסיכון לחזרה לממוצע גבוה.' : (v > m ? 'באמצע הטווח ומתחזק מול ביטקוין.' : 'באמצע הטווח ונחלש מול ביטקוין.'))
          : (pos <= 0.2 ? (v > m ? 'Near the range low and turning up above its average: per Cowen this is how alt runs against bitcoin begin, provided liquidity improves.' : 'Near the range low but still falling against bitcoin: an interesting zone for gradual accumulation, with no trend confirmation.') : pos >= 0.8 ? 'Near the top of its BTC range: much of the outperformance has happened, the risk of mean reversion is high.' : (v > m ? 'Mid-range and strengthening against bitcoin.' : 'Mid-range and weakening against bitcoin.')))]); }
  }
  // item 6: the coin's futures (Binance USDⓈ-M): funding, open interest change, long/short ratio, and a link to its liquidation map
  async function coinDeriv(base) {
    const box = $('coin-deriv'); if (!box) return; box.replaceChildren(); const he = I.lang === 'he', F = 'https://fapi.binance.com', sym = base + 'USDT';
    try {
      const [pi, oi, ls] = await Promise.all([getJSON(F + '/fapi/v1/premiumIndex?symbol=' + sym), getJSON(F + '/futures/data/openInterestHist?symbol=' + sym + '&period=1d&limit=31').catch(() => []), getJSON(F + '/futures/data/globalLongShortAccountRatio?symbol=' + sym + '&period=1h&limit=1').catch(() => [])]);
      if (base !== st.coin) return;
      const fr = +pi.lastFundingRate * 100, ann = fr * 3 * 365;
      cellBox(box, (fr >= 0 ? '+' : '') + fr.toFixed(4) + '%', (he ? 'מימון (8 שעות) · שנתי ' : 'Funding (8h) · yearly ') + ann.toFixed(1) + '%', fr > 0.03 ? R : fr < 0 ? G : '');
      if (oi.length > 1) { const a = +oi[oi.length - 1].sumOpenInterestValue, b0 = +oi[0].sumOpenInterestValue, b7 = +oi[Math.max(0, oi.length - 8)].sumOpenInterestValue;
        cellBox(box, usdShort(a), 'Open Interest'); cellBox(box, pct((a / b7 - 1) * 100, 1), he ? 'שינוי OI ב-7 ימים' : 'OI change 7 days', a > b7 * 1.2 ? R : ''); cellBox(box, pct((a / b0 - 1) * 100, 1), he ? 'שינוי OI ב-30 יום' : 'OI change 30 days'); }
      if (ls.length) { const r = +ls[0].longShortRatio; cellBox(box, r.toFixed(2), he ? 'יחס חשבונות לונג/שורט' : 'Long/short account ratio', r > 2.5 ? R : r < 0.9 ? G : ''); }
      const LH = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'HYPE', 'ADA', 'LINK', 'SUI'];
      if (LH.includes(base)) { const a = el('a', 'cp-btn', (he ? 'מפת חיסולים של ' : 'Liquidation map of ') + base + ' ↗'); a.href = 'index.html#c-liqheat'; a.addEventListener('click', () => { try { localStorage.setItem('liq-sym', sym); } catch (_) { /* ignore */ } }); box.append(a); }
    } catch (_) { if (base === st.coin) box.append(el('span', 'muted', he ? 'אין חוזים עתידיים ב-Binance למטבע הזה.' : 'No Binance futures for this coin.')); }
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
    const cl = k.map((x) => x.close), m50 = sma(cl, 50);
    const s3 = c.addLineSeries({ color: COL.blue, lineWidth: 1.2, priceLineVisible: false, lastValueVisible: false, priceFormat: { type: 'custom', formatter: fB, minMove: 1e-6 } });
    s3.setData(k.map((x, i) => ({ time: x.time, value: m50[i] })).filter((p) => fin(p.value)));
    legend(c, $('lg-ethbtc'), [{ s, name: 'ETH/BTC', color: COL.purple, fmt: fB }, { s: s3, name: 'MA50', color: COL.blue, fmt: fB }, { s: s2, name: 'MA200', color: COL.gold, fmt: fB }]);
    fitLater(c);
    // item 5: the 50-day signal (also used by the snapshot and the rotation board) + where it sits in its 2-year range
    const n = cl.length - 1, v = cl[n], a50 = m50[n], a200 = m[n], c30 = n > 30 ? v / cl[n - 30] - 1 : NaN, yr2 = cl.slice(-730), lo = Math.min(...yr2), hi = Math.max(...yr2), pos = (v - lo) / (hi - lo || 1);
    let cross = 0; for (let i = n; i > n - 60 && i > 0; i--) { if ((cl[i] > m50[i]) !== (cl[i - 1] > m50[i - 1])) { cross = n - i; break; } }
    st.ethbtc = { v, a50, a200, above50: v > a50 };
    const he = I.lang === 'he', up = v > a50, col = up && v > a200 ? G : !up && v < a200 ? R : Y;
    nowBox('c-ethbtc', col, v.toFixed(5), up ? (he ? 'מעל ממוצע 50' : 'above the 50-day') : (he ? 'מתחת לממוצע 50' : 'below the 50-day'), 'ETH/BTC', [
      he ? `ETH/BTC ${v.toFixed(5)}: ${pct((v / a50 - 1) * 100, 1)} מממוצע 50 יום ו-${pct((v / a200 - 1) * 100, 1)} מממוצע 200. בחודש האחרון ${pct(c30 * 100, 1)}.${cross ? ' חצה את ממוצע 50 ' + (cross === 1 ? 'אתמול' : 'לפני ' + cross + ' ימים') + '.' : ''} בטווח של שנתיים הוא ב-${Math.round(pos * 100)}% (שפל ${lo.toFixed(5)}, שיא ${hi.toFixed(5)}).`
        : `ETH/BTC ${v.toFixed(5)}: ${pct((v / a50 - 1) * 100, 1)} vs the 50-day and ${pct((v / a200 - 1) * 100, 1)} vs the 200-day. Last month ${pct(c30 * 100, 1)}.${cross ? ' Crossed the 50-day ' + cross + ' days ago.' : ''} In its 2-year range it sits at ${Math.round(pos * 100)}% (low ${lo.toFixed(5)}, high ${hi.toFixed(5)}).`,
      '<b>' + (he ? 'מה צפוי: ' : 'What to expect: ') + '</b>' + (he ? (up && v > a200 ? 'את\'ריום מנצח את ביטקוין בשני הטווחים: תנאי מוביל לרוטציה לאלטים.' : up ? 'את\'ריום חזר מעל ממוצע 50 אבל עדיין מתחת ל-200: התאוששות מוקדמת. אישור יהיה מעבר מעל ממוצע 200.' : v > a200 ? 'את\'ריום ירד מתחת לממוצע 50 בתוך מגמה חיובית: היחלשות לטווח קצר.' : 'את\'ריום מפגר אחרי ביטקוין בשני הטווחים: אין עדיין תנאי לעונת אלטים. סימן ראשון לשינוי יהיה סגירה מעל ממוצע 50 (' + a50.toFixed(5) + ').')
        : (up && v > a200 ? 'Ethereum beats bitcoin on both horizons: a leading condition for an altcoin rotation.' : up ? 'Ethereum is back above the 50-day but still below the 200-day: an early recovery. Confirmation would be a move above the 200-day.' : v > a200 ? 'Ethereum fell below the 50-day inside a positive trend: short-term weakness.' : 'Ethereum lags bitcoin on both horizons: no altseason condition yet. A first sign of change would be a close above the 50-day (' + a50.toFixed(5) + ').'))]);
    try { renderRotation(); } catch (_) { /* ignore */ }
  }

  // ---------- altseason ----------
  function dataBases() { const h = location.hostname, out = []; if (h.endsWith('.github.io')) out.push('https://raw.githubusercontent.com/' + h.split('.')[0] + '/' + location.pathname.split('/').filter(Boolean)[0] + '/main/data/'); out.push('data/'); return out; }
  // 2026-12-08 (Moshe: "takes a long time to load"): draw at once from data/altseason.json (full history, refreshed by GitHub Actions every 6 h)
  // and CoinMarketCap's value; the live recomputation (50 coins from Binance) runs in the background and only adds the newest days.
  async function altLive() {
    if (st.altBusy) return; st.altBusy = true;
    try {
      const list = st.top100.filter((b) => b !== 'BTC').slice(0, 50), maps = {}, all = ['BTC'].concat(list);
      const hasHist = st.altHist && st.altHist !== 'none', lim = hasHist ? 125 : 1000; // with the history file only the last ~10 days are new: 100 candles are enough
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
      st.altCache = series; st.altMaps = maps;
    } finally { st.altBusy = false; }
    renderAltseason(false); try { renderBreadth(); } catch (_) { /* ignore */ } try { renderRotation(); } catch (e) { console.warn(e); }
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
    for (const u of dataBases()) { try { const r = await fetch(u + 'cmc.json?t=' + Math.floor(Date.now() / 600000), { cache: 'no-store' }); if (r.ok) { const j = await r.json(); const v = j && j.data && j.data.alt && (j.data.alt.altcoin_index ?? j.data.alt.value); if (v != null) { cmcAlt = +v; st.cmcAlt = j.data.alt; } break; } } catch (_) { /* next */ } }
    const now = series.length ? series[series.length - 1].value : NaN;
    const head = fin(cmcAlt) ? cmcAlt : now;
    const season = head >= 75 ? t('altSeason') : head <= 25 ? t('btcSeason') : t('neutralSeason');
    { // item 4: now + what to expect (the index confirms a rotation, it does not lead it)
      const v30 = series.length > 31 ? series[series.length - 31].value : NaN, d30 = now - v30, he0 = I.lang === 'he', col = head >= 75 ? G : head <= 25 ? R : Y;
      const yh = (st.cmcAlt && st.cmcAlt.yearly_high) || NaN, yl = (st.cmcAlt && st.cmcAlt.yearly_low) || NaN;
      nowBox('c-altseason', col, fin(head) ? String(Math.round(head)) : '—', head >= 75 ? t('altSeason') : head <= 25 ? t('btcSeason') : t('neutralSeason'), t('xAltseason'), [
        he0 ? `המדד ${fin(head) ? Math.round(head) : '—'}${fin(cmcAlt) ? ' (CoinMarketCap)' : ''}. בחישוב שלנו ${fin(now) ? Math.round(now) : '—'}% מ-50 הגדולים עשו יותר מביטקוין ב-90 יום${fin(d30) ? `, ${d30 >= 0 ? 'עלייה' : 'ירידה'} של ${Math.abs(Math.round(d30))} נקודות מלפני חודש` : ''}.${fin(yh) ? ` טווח השנה: ${yl}–${yh}.` : ''}`
          : `The index is ${fin(head) ? Math.round(head) : '—'}${fin(cmcAlt) ? ' (CoinMarketCap)' : ''}. In our calculation ${fin(now) ? Math.round(now) : '—'}% of the top 50 beat bitcoin over 90 days${fin(d30) ? `, ${d30 >= 0 ? 'up' : 'down'} ${Math.abs(Math.round(d30))} points from a month ago` : ''}.${fin(yh) ? ` 1-year range: ${yl}–${yh}.` : ''}`,
        '<b>' + (he0 ? 'מה צפוי: ' : 'What to expect: ') + '</b>' + (he0 ? (head >= 75 ? 'עונת אלטים מאושרת. היסטורית זה השלב המאוחר של הרוטציה: כדאי לנהל סיכון ולממש בהדרגה, לא להיכנס באיחור.' : head <= 25 ? 'עונת ביטקוין: רוב האלטים מפגרים. עונת אלטים מתחילה בדרך כלל מכאן, אבל רק כשדומיננטיות ביטקוין יורדת וה-ETH/BTC מתחזק (ראה לוח הרוטציה).' : (d30 >= 10 ? 'המדד עולה מהר: יותר מטבעות מנצחים את ביטקוין. מעבר של 75 יאשר עונת אלטים.' : d30 <= -10 ? 'המדד יורד: ביטקוין חוזר להוביל.' : 'אזור ניטרלי בלי כיוון ברור.')) + ' חשוב: המדד מאשר רוטציה אחרי שהתחילה, הוא לא מקדים אותה.'
          : (head >= 75 ? 'Altseason confirmed. Historically the late stage of the rotation: manage risk and take profits gradually rather than entering late.' : head <= 25 ? 'Bitcoin season: most alts lag. Altseasons usually start from here, but only when bitcoin dominance falls and ETH/BTC strengthens (see the rotation board).' : (d30 >= 10 ? 'The index is rising fast: more coins beat bitcoin. Crossing 75 would confirm altseason.' : d30 <= -10 ? 'The index is falling: bitcoin is leading again.' : 'A neutral zone with no clear direction.')) + ' Note: the index confirms a rotation after it starts; it does not lead it.')]);
    }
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
    const dd = await siteJSON('dom_daily'), cm = dd && dd.series ? dd.series.filter((r) => r[4] != null) : []; // CoinMarketCap's own index, stored daily since 2026-12-08
    const tr2 = cm.length ? [{ type: 'scatter', mode: 'lines+markers', x: cm.map((r) => new Date(r[0] * 1000).toISOString().slice(0, 10)), y: cm.map((r) => r[4]), line: { color: '#b91c1c', width: 1.4, dash: 'dot' }, marker: { size: 4 }, name: 'CoinMarketCap', hovertemplate: '%{x}<br>CoinMarketCap: %{y:.0f}<extra></extra>' }] : [];
    P.react(holder, [{ type: 'scatter', mode: 'lines', x, y, line: { color: '#1f2430', width: 1.4 }, name: t('altIndex'), hovertemplate: '%{x}<br>' + t('altIndex') + ': %{y:.0f}<extra></extra>' }].concat(tr2),
      { paper_bgcolor: '#fff', plot_bgcolor: '#fff', height: 420, margin: { l: 10, r: 46, t: 34, b: 30 }, shapes, annotations: ann, showlegend: false, dragmode: 'zoom', hovermode: 'x', uirevision: 'alt',
        font: { family: '"Open Sans", Arial, sans-serif', size: 12, color: '#1f2430' },
        xaxis: { type: 'date', showgrid: false, rangeselector: { x: 0, y: 1.08, buttons: [{ count: 1, step: 'year', label: '1Y' }, { count: 3, step: 'year', label: '3Y' }, { count: 5, step: 'year', label: '5Y' }, { step: 'all', label: he ? 'הכול' : 'All' }] } },
        yaxis: { side: 'right', range: [0, 100], dtick: 10, showgrid: false, fixedrange: false } },
      { responsive: true, displaylogo: false, modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d'] });
  }



  // ---------- rotation & cycle (2026-12-08, Moshe items 13–15) ----------
  // daily market-cap history: BTC dominance (TradingView weekly seed + daily CoinMarketCap), BTC / ETH caps (CoinMetrics), USDT + USDC caps
  const atS = (a, t0) => { let lo = 0, hi = a.length - 1, r = NaN; while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m][0] <= t0) { r = a[m][1]; lo = m + 1; } else hi = m - 1; } return r; };
  function capHist() {
    if (!st.capP) st.capP = (async () => {
      const [seed, dd, mc, ec, ut, uc] = await Promise.all(['btc_dom_seed', 'dom_daily', 'market_cap', 'eth_cap', 'usdt_cap', 'usdc_cap'].map(siteJSON));
      if (!seed || !mc || !ec) return null;
      const S = seed.series, D = new Map((dd && dd.series || []).map((r) => [Math.floor(r[0] / 86400) * 86400, r])), out = [];
      const t0 = Date.UTC(2018, 0, 1) / 1000 /* the dominance seed is too coarse before 2018 */, tEnd = mc.series[mc.series.length - 1][0]; let j = 0;
      for (let t1 = t0; t1 <= tEnd; t1 += 86400) {
        const r = D.get(t1); let bd;
        if (r) bd = r[1]; else { while (j + 1 < S.length && S[j + 1][0] <= t1) j++; const a = S[j], b = S[j + 1]; bd = b ? a[1] + (b[1] - a[1]) * (t1 - a[0]) / (b[0] - a[0]) : a[1]; }
        const btc = atS(mc.series, t1), tot = btc / (bd / 100); if (!(tot > 0)) continue;
        const eth = r && r[2] ? tot * r[2] / 100 : atS(ec.series, t1), stab = r && r[3] ? tot * r[3] / 100 : ((ut ? atS(ut.series, t1) : 0) || 0) + ((uc ? atS(uc.series, t1) : 0) || 0);
        const alt = tot - btc - stab, oth = alt - eth;
        if (!(oth > 0)) continue;
        out.push({ t: t1, d: new Date(t1 * 1000).toISOString().slice(0, 10), bd, btc, tot, eth, stab, sd: stab / tot * 100, altbtc: alt / btc, othbtc: oth / btc, t3: tot - btc - eth, od: oth / tot * 100 });
      }
      return out;
    })();
    return st.capP;
  }
  const plotBase = (he, extra) => Object.assign({ paper_bgcolor: '#fff', plot_bgcolor: '#fff', height: 420, margin: { l: 10, r: 56, t: 34, b: 30 }, dragmode: 'zoom', hovermode: 'x unified', font: { family: '"Open Sans", Arial, sans-serif', size: 12, color: '#1f2430' },
    legend: { orientation: 'h', y: -0.12 }, xaxis: { type: 'date', showgrid: false, rangeselector: { x: 0, y: 1.08, buttons: [{ count: 1, step: 'year', label: '1Y' }, { count: 3, step: 'year', label: '3Y' }, { step: 'all', label: he ? 'הכול' : 'All' }] } } }, extra);
  const PCFG = { responsive: true, displaylogo: false, modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d'] };
  async function renderAltBtc() {
    const H = await capHist(), P = window.Plotly, he = I.lang === 'he'; if (!H || !P || H.length < 400) { $('ch-altbtc').replaceChildren(el('div', 'empty', t('binanceFail'))); return; }
    const x = H.map((r) => r.d), a = H.map((r) => r.altbtc), o = H.map((r) => r.othbtc);
    const last = H[H.length - 1], w4 = H.slice(-4 * 365), lo4 = w4.reduce((m, r) => (r.altbtc < m.altbtc ? r : m)), hi4 = w4.reduce((m, r) => (r.altbtc > m.altbtc ? r : m)), lo4o = Math.min(...w4.map((r) => r.othbtc));
    const ago = (n) => H[Math.max(0, H.length - 1 - n)], c30 = last.altbtc / ago(30).altbtc - 1, c90 = last.altbtc / ago(90).altbtc - 1, pos = (last.altbtc - lo4.altbtc) / (hi4.altbtc - lo4.altbtc || 1);
    P.react($('ch-altbtc'), [
      { type: 'scatter', mode: 'lines', x, y: a, name: he ? 'אלטים ÷ ביטקוין (בלי מטבעות יציבים)' : 'Alts ÷ bitcoin (ex stablecoins)', line: { color: '#7c3aed', width: 1.8 }, hovertemplate: '%{y:.3f}<extra></extra>' },
      { type: 'scatter', mode: 'lines', x, y: o, name: he ? 'אלטים בלי ETH ÷ ביטקוין' : 'Alts ex ETH ÷ bitcoin', line: { color: '#0d9488', width: 1.3 }, hovertemplate: '%{y:.3f}<extra></extra>' }],
      plotBase(he, { yaxis: { side: 'right', tickformat: '.2f', showgrid: true, gridcolor: '#f1f5f9' }, shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: lo4.altbtc, y1: lo4.altbtc, line: { color: '#16a34a', width: 1, dash: 'dash' } }],
        annotations: [{ xref: 'paper', x: 0.005, xanchor: 'left', y: lo4.altbtc, yanchor: 'bottom', text: (he ? 'שפל 4 שנים ' : '4-year low ') + lo4.altbtc.toFixed(3) + ' (' + lo4.d + ')', showarrow: false, font: { size: 11, color: '#16a34a' } }] }), PCFG);
    const col = pos <= 0.15 ? G : pos >= 0.7 ? R : Y;
    nowBox('c-altbtc', col, last.altbtc.toFixed(3), he ? 'שווי האלטים לכל דולר בביטקוין' : 'alt value per dollar of bitcoin', 'ALT/BTC', [
      he ? `כל האלטים יחד (בלי מטבעות יציבים) שווים ${(last.altbtc * 100).toFixed(0)}% משווי ביטקוין. בלי ETH: ${(last.othbtc * 100).toFixed(0)}%. בחודש האחרון ${pct(c30 * 100, 1)}, ב-3 חודשים ${pct(c90 * 100, 1)}. שפל 4 השנים: ${lo4.altbtc.toFixed(3)} (${lo4.d}), שיא: ${hi4.altbtc.toFixed(3)} (${hi4.d}). היום ${Math.round(pos * 100)}% מהטווח, ${pct((last.altbtc / lo4.altbtc - 1) * 100, 0)} מעל השפל.`
        : `All alts together (ex stablecoins) are worth ${(last.altbtc * 100).toFixed(0)}% of bitcoin. Without ETH: ${(last.othbtc * 100).toFixed(0)}%. Last month ${pct(c30 * 100, 1)}, 3 months ${pct(c90 * 100, 1)}. 4-year low: ${lo4.altbtc.toFixed(3)} (${lo4.d}), high: ${hi4.altbtc.toFixed(3)} (${hi4.d}). Today ${Math.round(pos * 100)}% of the range, ${pct((last.altbtc / lo4.altbtc - 1) * 100, 0)} above the low.`,
      '<b>' + (he ? 'מה צפוי: ' : 'What to expect: ') + '</b>' + (he ? (pos <= 0.15 ? 'היחס ליד שפל הטווח: לפי כהן מכאן התחילו עונות האלטים הקודמות, אבל רק כשהמדיניות המוניטרית התחילה להקל. בלי זה היחס יכול להישאר נמוך הרבה זמן.' : pos >= 0.7 ? 'היחס גבוה: האלטים כבר ביצעו ביצועי יתר גדולים. היסטורית אזור שבו עונות אלטים הסתיימו.' : (c90 > 0 ? 'היחס באמצע הטווח ועולה: האלטים מתחזקים מול ביטקוין.' : 'היחס באמצע הטווח ויורד: ביטקוין מתחזק מול האלטים. לפי כהן, עונת אלטים אמיתית מתחילה רק אחרי שהיחס יורד לשפל הטווח.'))
        : (pos <= 0.15 ? 'The ratio is near its range low: per Cowen past altseasons started from here, but only once monetary policy began easing. Without that it can stay low for a long time.' : pos >= 0.7 ? 'The ratio is high: alts have already outperformed a lot. Historically the zone where altseasons ended.' : (c90 > 0 ? 'Mid-range and rising: alts are gaining on bitcoin.' : 'Mid-range and falling: bitcoin is gaining on alts. Per Cowen, a real altseason starts only after the ratio reaches its range low.'))),
      '~' + (he ? 'חישוב: (שווי כל השוק − ביטקוין − USDT ו-USDC) ÷ שווי ביטקוין. שווי השוק נגזר מדומיננטיות ביטקוין (TradingView/CoinMarketCap) ומשווי ביטקוין (CoinMetrics). השפל והשיא מחושבים מהנתונים שלנו, לא ספים קבועים.' : 'Calculation: (total market cap − bitcoin − USDT and USDC) ÷ bitcoin cap. Total cap is derived from bitcoin dominance (TradingView/CoinMarketCap) and bitcoin\'s cap (CoinMetrics). Lows and highs come from our data, not fixed thresholds.')]);
    st.altbtcNow = { pos, c90 };
    try { renderRotation(); } catch (_) { /* ignore */ }
  }
  async function renderTotal3() {
    const H = await capHist(), P = window.Plotly, he = I.lang === 'he'; if (!H || !P || H.length < 400) { $('ch-total3').replaceChildren(el('div', 'empty', t('binanceFail'))); return; }
    const x = H.map((r) => r.d), last = H[H.length - 1], ago = (n) => H[Math.max(0, H.length - 1 - n)], w4 = H.slice(-4 * 365), ath = w4.reduce((m, r) => (r.t3 > m.t3 ? r : m));
    P.react($('ch-total3'), [
      { type: 'scatter', mode: 'lines', x, y: H.map((r) => r.t3), name: 'TOTAL3 ($)', line: { color: '#1f2430', width: 1.7 }, hovertemplate: '$%{y:,.3s}<extra></extra>' },
      { type: 'scatter', mode: 'lines', x, y: H.map((r) => r.od), name: he ? 'דומיננטיות האלטים בלי ETH ומטבעות יציבים (%)' : 'Alt dominance ex ETH and stablecoins (%)', yaxis: 'y2', line: { color: '#f97316', width: 1.3 }, hovertemplate: '%{y:.2f}%<extra></extra>' },
      { type: 'scatter', mode: 'lines', x, y: H.map((r) => r.sd), name: he ? 'דומיננטיות המטבעות היציבים (%)' : 'Stablecoin dominance (%)', yaxis: 'y2', line: { color: '#16a34a', width: 1.1, dash: 'dot' }, hovertemplate: '%{y:.2f}%<extra></extra>' }],
      plotBase(he, { yaxis: { type: 'log', side: 'right', tickformat: '$.2s', showgrid: true, gridcolor: '#f1f5f9' }, yaxis2: { overlaying: 'y', side: 'left', ticksuffix: '%', showgrid: false } }), PCFG);
    const c30 = last.t3 / ago(30).t3 - 1, od30 = last.od - ago(30).od, sd30 = last.sd - ago(30).sd, b30 = last.bd - ago(30).bd;
    const good = (b30 < 0 ? 1 : 0) + (c30 > 0 ? 1 : 0) + (sd30 < 0 ? 1 : 0), col = good === 3 ? G : good === 0 ? R : Y;
    nowBox('c-total3', col, '$' + (last.t3 / 1e9).toFixed(0) + 'B', 'TOTAL3', 'TOTAL3 / OTHERS', [
      he ? `שווי השוק בלי ביטקוין ו-ETH: ${usdShort(last.t3)} (${pct(c30 * 100, 1)} בחודש, ${pct((last.t3 / ath.t3 - 1) * 100, 0)} מהשיא של 4 השנים ב-${ath.d}). דומיננטיות האלטים בלי ETH ומטבעות יציבים: ${last.od.toFixed(1)}% (${od30 >= 0 ? '+' : ''}${od30.toFixed(1)} בחודש). מטבעות יציבים: ${last.sd.toFixed(1)}% (${sd30 >= 0 ? '+' : ''}${sd30.toFixed(1)}). ביטקוין: ${last.bd.toFixed(1)}% (${b30 >= 0 ? '+' : ''}${b30.toFixed(1)}).`
        : `Market cap without bitcoin and ETH: ${usdShort(last.t3)} (${pct(c30 * 100, 1)} this month, ${pct((last.t3 / ath.t3 - 1) * 100, 0)} from the 4-year high on ${ath.d}). Alt dominance ex ETH and stablecoins: ${last.od.toFixed(1)}% (${od30 >= 0 ? '+' : ''}${od30.toFixed(1)} this month). Stablecoins: ${last.sd.toFixed(1)}% (${sd30 >= 0 ? '+' : ''}${sd30.toFixed(1)}). Bitcoin: ${last.bd.toFixed(1)}% (${b30 >= 0 ? '+' : ''}${b30.toFixed(1)}).`,
      '<b>' + (he ? 'מה צפוי: ' : 'What to expect: ') + '</b>' + (he ? (good === 3 ? 'השילוב הקלאסי של עונת אלטים: דומיננטיות ביטקוין יורדת, TOTAL3 עולה והמטבעות היציבים יורדים (הכסף נכנס לשוק).' : good === 0 ? 'ההפך מעונת אלטים: TOTAL3 יורד, ביטקוין מחזק את הדומיננטיות והכסף בורח למטבעות יציבים.' : (sd30 > 0 ? 'חלק מהתנאים מתקיימים, אבל הדומיננטיות של המטבעות היציבים עולה: הכסף עדיין מחכה בצד, ועליות של אלטים נוטות להיות חלשות.' : 'תמונה מעורבת: חלק מהתנאים לעונת אלטים מתקיימים וחלק לא.'))
        : (good === 3 ? 'The classic altseason mix: bitcoin dominance falling, TOTAL3 rising and stablecoins falling (money entering the market).' : good === 0 ? 'The opposite of altseason: TOTAL3 falling, bitcoin dominance rising and money fleeing to stablecoins.' : (sd30 > 0 ? 'Some conditions hold, but stablecoin dominance is rising: money is still waiting on the side, and alt rallies tend to be weak.' : 'A mixed picture: some altseason conditions hold, some do not.'))),
      '~' + (he ? 'TOTAL3 כאן כולל מטבעות יציבים, כמו ב-TradingView. הדומיננטיות של המטבעות היציבים מחושבת מ-USDT ו-USDC (ובימים האחרונים מכל המטבעות היציבים לפי CoinMarketCap).' : 'TOTAL3 here includes stablecoins, as on TradingView. Stablecoin dominance uses USDT and USDC (and, for recent days, all stablecoins per CoinMarketCap).')]);
    st.capNow = { b30, sd30, c30 };
    try { renderRotation(); } catch (_) { /* ignore */ }
  }
  // item 15: the rotation board — six conditions that historically came together at the start of altseasons
  async function renderRotation() {
    const box = $('rot-board'); if (!box) return; const he = I.lang === 'he', W = (a, b) => (he ? a : b);
    const H = await capHist(), [ff, fb] = await Promise.all([siteJSON('fed_funds'), siteJSON('fed_bs')]);
    const rows = [];
    if (H && H.length > 40) { const l = H[H.length - 1], a = H[H.length - 31];
      rows.push({ ok: l.bd < a.bd, n: W('דומיננטיות ביטקוין יורדת (30 יום)', 'Bitcoin dominance falling (30 days)'), v: l.bd.toFixed(1) + '% (' + (l.bd - a.bd >= 0 ? '+' : '') + (l.bd - a.bd).toFixed(1) + ')', w: W('הכסף עובר מביטקוין לאלטים.', 'Money moving from bitcoin to alts.') });
      rows.push({ ok: l.sd < a.sd, n: W('דומיננטיות המטבעות היציבים יורדת (30 יום)', 'Stablecoin dominance falling (30 days)'), v: l.sd.toFixed(1) + '% (' + (l.sd - a.sd >= 0 ? '+' : '') + (l.sd - a.sd).toFixed(1) + ')', w: W('כסף שחיכה בצד נכנס לשוק.', 'Money that waited on the side is entering.') }); }
    if (st.ethbtc) rows.push({ ok: st.ethbtc.above50, n: W('ETH/BTC מעל ממוצע 50 יום', 'ETH/BTC above its 50-day'), v: st.ethbtc.v.toFixed(5) + ' / ' + st.ethbtc.a50.toFixed(5), w: W('את\'ריום, המוביל של האלטים, מתחזק מול ביטקוין.', 'Ethereum, the alt leader, gains on bitcoin.') });
    const w30 = windowStats(30); if (w30) { const f = w30.beat / w30.rows.length; rows.push({ ok: f > 0.5, n: W('רוב 50 הגדולים מנצחים את ביטקוין (30 יום)', 'Most of the top 50 beat bitcoin (30 days)'), v: Math.round(f * 100) + '%', w: W('הרוטציה רחבה ולא של מטבע אחד.', 'The rotation is broad, not one coin.') }); }
    const ser = st.altCache && st.altCache.length > 31 ? st.altCache : null; const ah = st.altHist && st.altHist !== 'none' ? st.altHist.series : null;
    const asNow = ser ? ser[ser.length - 1].value : ah ? ah[ah.length - 1][1] : NaN, as30 = ah && ah.length > 31 ? atS(ah, ah[ah.length - 1][0] - 30 * 86400) : ser ? ser[ser.length - 31].value : NaN;
    if (fin(asNow)) rows.push({ ok: asNow >= 50 && asNow > as30, n: W('מדד Altseason מעל 50 ועולה', 'Altseason index above 50 and rising'), v: Math.round(asNow) + (fin(as30) ? ' (' + W('לפני חודש ', '1M ago ') + Math.round(as30) + ')' : ''), w: W('אישור: יותר ממחצית המטבעות מנצחים את ביטקוין.', 'Confirmation: over half the coins beat bitcoin.') });
    if (ff && ff.series && fb && fb.series) { const F = ff.series, B = fb.series, fn = F[F.length - 1][1], f6 = atS(F, F[F.length - 1][0] - 182 * 86400), bn = B[B.length - 1][1], b13 = atS(B, B[B.length - 1][0] - 91 * 86400);
      const ease = fn < f6 - 0.2 || bn > b13 * 1.01; rows.push({ ok: ease, n: W('נזילות: הפד מקל (ריבית יורדת או מאזן גדל)', 'Liquidity: the Fed is easing (lower rates or a growing balance sheet)'), v: W('ריבית ', 'rate ') + fn.toFixed(2) + '% (' + W('לפני חצי שנה ', '6M ago ') + f6.toFixed(2) + ') · ' + W('מאזן ', 'balance sheet ') + pct((bn / b13 - 1) * 100, 1), w: W('לפי כהן, עונות אלטים קרו רק כשהמדיניות המוניטרית הקלה.', 'Per Cowen, altseasons only happened when monetary policy eased.') }); }
    if (!rows.length) return;
    const ok = rows.filter((r) => r.ok).length, n = rows.length, col = ok >= n - 1 ? G : ok <= 1 ? R : Y;
    box.innerHTML = '<table class="heat rot-t"><tbody>' + rows.map((r) => '<tr><td>' + (r.ok ? '✅' : '❌') + '</td><td><b>' + r.n + '</b><br><span class="muted">' + r.w + '</span></td><td class="num" dir="ltr">' + r.v + '</td></tr>').join('') + '</tbody></table>';
    const miss = rows.filter((r) => !r.ok).map((r) => r.n);
    const ab = st.altbtcNow;
    nowBox('c-rotboard', col, ok + '/' + n, W('תנאים לעונת אלטים', 'altseason conditions'), W('לוח הרוטציה', 'Rotation board'), [
      W(`${ok} מתוך ${n} התנאים מתקיימים עכשיו.`, `${ok} of ${n} conditions hold now.`) + (miss.length ? W(' חסרים: ', ' Missing: ') + miss.join('; ') + '.' : ''),
      '<b>' + W('מה צפוי: ', 'What to expect: ') + '</b>' + (ok >= n - 1 ? W('כמעט כל התנאים מתקיימים: זה המצב שבו התחילו עונות אלטים בעבר. שווה לעקוב שזה מחזיק כמה שבועות.', 'Almost every condition holds: the state in which past altseasons began. Watch that it holds for a few weeks.') : ok <= 1 ? W('כמעט אף תנאי לא מתקיים: עונת ביטקוין. אלטים נוטים לפגר, ולכן ההעדפה היא ביטקוין עד שהתמונה תשתנה.', 'Almost no condition holds: bitcoin season. Alts tend to lag, so bitcoin is preferred until the picture changes.') : W('חלק מהתנאים מתקיימים: מעבר אפשרי, עדיין לא רוטציה מאושרת. התנאי של הנזילות הוא בדרך כלל האחרון והחשוב ביותר.', 'Some conditions hold: a possible transition, not yet a confirmed rotation. The liquidity condition is usually the last and most important.')) +
        (ab ? ' ' + (ab.pos <= 0.15 ? W('יחס ALT/BTC קרוב לשפל הטווח, כך שהבסיס לריצה קיים.', 'ALT/BTC is near its range low, so the base for a run exists.') : ab.pos >= 0.7 ? W('יחס ALT/BTC כבר גבוה: חלק מהריצה כבר קרה.', 'ALT/BTC is already high: part of the run has happened.') : '') : ''),
      (w30 && w30.rb < -15 ? '<b>' + W('שים לב: ', 'Note: ') + '</b>' + W(`ביטקוין ירד ${Math.abs(w30.rb).toFixed(1)}% בחודש. חלק מהתנאים (דומיננטיות ביטקוין יורדת, רוב המטבעות "מנצחים" אותו) יכולים להתקיים רק כי ביטקוין יורד מהר יותר מהאלטים, ולא כי כסף עובר לאלטים. זו לא רוטציה אמיתית עד שהמחירים עצמם מתחילים לעלות.`, `Bitcoin fell ${Math.abs(w30.rb).toFixed(1)}% this month. Some conditions (falling bitcoin dominance, most coins "beating" it) can hold only because bitcoin falls faster than alts, not because money moves to alts. It is not a real rotation until prices themselves start rising.`) : ''),
      '~' + W('התנאים נבחרו לפי המחקר: דומיננטיות ביטקוין יורדת, ETH/BTC מתחזק, רוחב מתרחב, מטבעות יציבים יורדים, מדד Altseason כאישור, ונזילות מהפד (כהן). כל תנאי שווה נקודה אחת.', 'Conditions chosen from the research: falling bitcoin dominance, a stronger ETH/BTC, widening breadth, falling stablecoins, the altseason index as confirmation, and Fed liquidity (Cowen). Each condition is one point.')]);
  }

  // ---------- altcoin derivatives (items 16–17): Binance USDⓈ-M futures, live from the browser ----------
  const FAPI = 'https://fapi.binance.com';
  async function renderAltDeriv() {
    const he = I.lang === 'he', W = (a, b) => (he ? a : b);
    let tk, pi; try { [tk, pi] = await Promise.all([getJSON(FAPI + '/fapi/v1/ticker/24hr'), getJSON(FAPI + '/fapi/v1/premiumIndex')]); } catch (_) { $('altoi-stats').replaceChildren(el('span', 'muted', W('לא ניתן לטעון נתוני חוזים מ-Binance כרגע.', 'Could not load futures data from Binance right now.'))); return; }
    const isB = (sy) => sy === 'BTCUSDT', isE = (sy) => sy === 'ETHUSDT';
    const usdt = tk.filter((x) => x.symbol.endsWith('USDT') && !/_/.test(x.symbol)).map((x) => ({ sy: x.symbol, qv: +x.quoteVolume, p: +x.lastPrice }));
    const vB = usdt.filter((x) => isB(x.sy)).reduce((a, x) => a + x.qv, 0), vE = usdt.filter((x) => isE(x.sy)).reduce((a, x) => a + x.qv, 0), vA = usdt.filter((x) => !isB(x.sy) && !isE(x.sy)).reduce((a, x) => a + x.qv, 0), vT = vB + vE + vA;
    // open interest: the 30 most traded perpetuals (BTC, ETH and 28 alts) — 30 days of daily history each
    const top = usdt.sort((a, b) => b.qv - a.qv).slice(0, 30);
    const hist = await Promise.all(top.map((x) => getJSON(FAPI + '/futures/data/openInterestHist?symbol=' + x.sy + '&period=1d&limit=30').then((h) => ({ sy: x.sy, h })).catch(() => ({ sy: x.sy, h: [] }))));
    const days = new Map(); hist.forEach(({ sy, h }) => h.forEach((r) => { const d0 = days.get(r.timestamp) || { B: 0, E: 0, A: 0 }; const v = +r.sumOpenInterestValue; if (isB(sy)) d0.B += v; else if (isE(sy)) d0.E += v; else d0.A += v; days.set(r.timestamp, d0); }));
    const ts = [...days.keys()].sort((a, b) => a - b).filter((x) => { const d0 = days.get(x); return d0.B > 0 && d0.E > 0; });
    const share = ts.map((x) => { const d0 = days.get(x); return d0.A / (d0.A + d0.B + d0.E) * 100; });
    const sNow = share[share.length - 1], s30 = share[0], oiNow = ts.length ? days.get(ts[ts.length - 1]) : null;
    const bx = $('altoi-stats'); bx.replaceChildren();
    cellBox(bx, (vA / vT * 100).toFixed(0) + '%', W('חלק האלטים בנפח החוזים (24 שעות)', 'Alt share of futures volume (24h)'), vA / vT > 0.7 ? R : vB > vA ? G : '');
    cellBox(bx, (vB / vT * 100).toFixed(0) + '%', W('חלק ביטקוין בנפח', 'Bitcoin share of volume'));
    if (fin(sNow)) { cellBox(bx, sNow.toFixed(0) + '%', W('חלק האלטים ב-OI (28 הגדולים)', 'Alt share of OI (top 28)'), sNow >= 41 ? R : sNow <= 25 ? G : ''); cellBox(bx, usdShort(oiNow.A), W('OI של האלטים', 'Alt OI')); }
    const P = window.Plotly;
    if (P && ts.length > 3) P.react($('ch-altoi'), [{ type: 'scatter', mode: 'lines+markers', x: ts.map((x) => new Date(x).toISOString().slice(0, 10)), y: share, name: W('חלק האלטים ב-OI (%)', 'Alt share of OI (%)'), line: { color: '#7c3aed', width: 1.8 }, hovertemplate: '%{y:.1f}%<extra></extra>' }],
      plotBase(he, { height: 300, xaxis: { type: 'date', showgrid: false }, yaxis: { side: 'right', ticksuffix: '%', showgrid: true, gridcolor: '#f1f5f9' }, shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 41, y1: 41, line: { color: '#dc2626', width: 1, dash: 'dash' } }] }), PCFG);
    const hot = sNow >= 41 || vA / vT > 0.7, cold = vB > vA;
    nowBox('c-altoi', hot ? R : cold ? G : Y, fin(sNow) ? sNow.toFixed(0) + '%' : (vA / vT * 100).toFixed(0) + '%', W('חלק האלטים ב-OI', 'alt share of OI'), W('ספקולציה באלטים', 'Alt speculation'), [
      W(`בנפח המסחר בחוזים ב-24 השעות האחרונות: אלטים ${(vA / vT * 100).toFixed(0)}%, ביטקוין ${(vB / vT * 100).toFixed(0)}%, ETH ${(vE / vT * 100).toFixed(0)}%.`, `Futures volume over the last 24 hours: alts ${(vA / vT * 100).toFixed(0)}%, bitcoin ${(vB / vT * 100).toFixed(0)}%, ETH ${(vE / vT * 100).toFixed(0)}%.`) +
        (fin(sNow) ? W(` מתוך ה-OI של 30 החוזים הגדולים, האלטים מחזיקים ${sNow.toFixed(1)}% (לפני 30 יום ${s30.toFixed(1)}%).`, ` Of the open interest in the 30 largest contracts, alts hold ${sNow.toFixed(1)}% (30 days ago ${s30.toFixed(1)}%).`) : ''),
      '<b>' + W('מה צפוי: ', 'What to expect: ') + '</b>' + (hot ? W('הספקולציה באלטים גבוהה. בעבר, כשחלק האלטים ב-OI הגיע ל-41%, הגיע תיקון בביטקוין. זה זמן לזהירות ולא להגדלת מינוף.', 'Alt speculation is high. In the past, when the alt share of OI reached 41%, a bitcoin correction followed. A time for caution, not for more leverage.') : cold ? W('ביטקוין נסחר יותר מהאלטים: הספקולציה באלטים נמוכה. בעבר מצב כזה הופיע ליד תחתיות, אבל גם בתקופות ארוכות של דשדוש.', 'Bitcoin trades more than alts: alt speculation is low. In the past this appeared near bottoms, but also during long sideways periods.') : W('ספקולציה בינונית באלטים: אין קיצון.', 'Moderate alt speculation: no extreme.')),
      '~' + W('מקור: Binance Futures בלבד (הבורסה הגדולה). ה-41% נמדד במחקר על כל הבורסות (Coinalyze), ולכן הסף כאן הוא קירוב. ה-OI מחושב מ-30 החוזים הנסחרים ביותר.', 'Source: Binance Futures only (the largest exchange). The 41% was measured across all exchanges (Coinalyze), so the threshold here is an approximation. OI uses the 30 most traded contracts.')]);
    // funding (item 17): OI-weighted average of the 28 alts vs bitcoin
    const fr = new Map(pi.map((x) => [x.symbol, +x.lastFundingRate * 100])), lastOi = new Map(hist.map(({ sy, h }) => [sy, h.length ? +h[h.length - 1].sumOpenInterestValue : 0]));
    let sw = 0, sv = 0; const alts = top.filter((x) => !isB(x.sy) && !isE(x.sy) && fr.has(x.sy));
    alts.forEach((x) => { const w = lastOi.get(x.sy) || 0; sw += w; sv += w * fr.get(x.sy); });
    const fa = sw ? sv / sw : NaN, fbtc = fr.get('BTCUSDT'), feth = fr.get('ETHUSDT'), ann = (v) => (v * 3 * 365).toFixed(1) + '%';
    const fx = $('altfund-stats'); fx.replaceChildren();
    cellBox(fx, (fa >= 0 ? '+' : '') + fa.toFixed(4) + '%', W('מימון ממוצע של האלטים (8 שעות) · שנתי ', 'Avg alt funding (8h) · yearly ') + ann(fa), fa > 0.03 ? R : fa < 0 ? G : '');
    cellBox(fx, (fbtc >= 0 ? '+' : '') + fbtc.toFixed(4) + '%', 'BTC · ' + ann(fbtc)); cellBox(fx, (feth >= 0 ? '+' : '') + feth.toFixed(4) + '%', 'ETH · ' + ann(feth));
    const neg = alts.filter((x) => fr.get(x.sy) < 0).length; cellBox(fx, neg + '/' + alts.length, W('אלטים עם מימון שלילי', 'Alts with negative funding'), neg > alts.length / 2 ? G : '');
    const rowsF = alts.map((x) => ({ base: x.sy.replace(/USDT$/, ''), f: fr.get(x.sy) })).sort((a, b) => b.f - a.f), colsF = [{ h: t('coinCol'), v: (r) => r.base }, { h: W('מימון', 'Funding'), v: (r) => (r.f >= 0 ? '+' : '') + r.f.toFixed(4) + '%', n: true, color: (r) => (r.f > 0.03 ? 'var(--bad)' : r.f < 0 ? 'var(--ok)' : '') }];
    miniTable('t-fund-hi', rowsF.slice(0, 6), W('המימון הגבוה ביותר (לונגים משלמים)', 'Highest funding (longs pay)'), colsF);
    miniTable('t-fund-lo', rowsF.slice(-6).reverse(), W('המימון הנמוך ביותר (שורטים משלמים)', 'Lowest funding (shorts pay)'), colsF);
    nowBox('c-altfund', fa > 0.03 ? R : fa < 0 ? G : Y, (fa >= 0 ? '+' : '') + fa.toFixed(4) + '%', W('מימון ממוצע (8 שעות)', 'avg funding (8h)'), W('מימון האלטים', 'Alt funding'), [
      W(`המימון הממוצע של 28 האלטים הגדולים (משוקלל לפי OI) הוא ${fa.toFixed(4)}% לכל 8 שעות, כ-${ann(fa)} בשנה. ביטקוין ${fbtc.toFixed(4)}%, ETH ${feth.toFixed(4)}%. ל-${neg} מתוך ${alts.length} אלטים יש מימון שלילי.`, `The average funding of the 28 largest alts (OI-weighted) is ${fa.toFixed(4)}% per 8 hours, about ${ann(fa)} a year. Bitcoin ${fbtc.toFixed(4)}%, ETH ${feth.toFixed(4)}%. ${neg} of ${alts.length} alts have negative funding.`),
      '<b>' + W('מה צפוי: ', 'What to expect: ') + '</b>' + (fa > 0.03 ? W('המימון גבוה: הרבה לונגים ממונפים באלטים. במצב כזה ירידה קטנה יכולה להפעיל שרשרת חיסולים.', 'Funding is high: many leveraged longs in alts. A small drop can trigger a liquidation cascade.') : fa < 0 ? W('המימון שלילי: השורטים משלמים. הרבה מוכרים בחסר, ועלייה יכולה לגרום ל"סקוויז" של שורטים. היסטורית מצב כזה הופיע קרוב לתחתיות מקומיות.', 'Funding is negative: shorts pay. Many short sellers, and a rise can cause a short squeeze. Historically this appeared near local bottoms.') : W('מימון רגיל: אין עומס ממונף מיוחד לשום צד.', 'Normal funding: no special leveraged crowding on either side.')),
      '~' + W('רמת הבסיס של Binance היא 0.01% לכל 8 שעות. מעל 0.03% נחשב חם, ומתחת לאפס נחשב שלילי.', 'Binance\'s base rate is 0.01% per 8 hours. Above 0.03% is hot; below zero is negative.')]);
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
    const bt = st.bySym.get('BTC'), bch = bt ? bt.chg : NaN; // item 8: each sector against bitcoin's 24h change
    const head = he ? ['#', 'מגזר', 'שינוי 24ש׳', 'מול BTC', 'המטבעות המובילים', 'שווי שוק', 'דומיננטיות', 'נפח 24ש׳'] : ['#', 'Sector', '24h change', 'vs BTC', 'Top coins', 'Market cap', 'Dominance', '24h volume'];
    tbl.innerHTML = '<thead><tr>' + head.map((h) => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + list.map((c, i) => {
      const ch = c.market_cap_change_24h, up = ch >= 0;
      const dom = total ? (c.market_cap / total * 100) : (c.market_cap / capSum * 100);
      return '<tr><td class="muted">' + (i + 1) + '</td><td><a href="https://www.coingecko.com/en/categories/' + encodeURIComponent(c.id) + '" target="_blank" rel="noopener"><b>' + c.name + '</b></a></td>' +
        '<td class="num ' + (up ? 'up' : 'down') + '">' + (ch == null ? '—' : (up ? '▲ ' : '▼ ') + Math.abs(ch).toFixed(2) + '%') + '</td>' +
        '<td class="num ' + (fin(bch) && ch != null ? (ch >= bch ? 'up' : 'down') : '') + '">' + (fin(bch) && ch != null ? pct(ch - bch, 2) : '—') + '</td>' +
        '<td class="tops">' + (c.top_3_coins || []).map((u) => '<img src="' + u + '" alt="" loading="lazy" width="22" height="22">').join('') + '</td>' +
        '<td class="num">' + big(c.market_cap) + '</td><td class="num">' + dom.toFixed(2) + '%</td><td class="num">' + (c.volume_24h ? big(c.volume_24h) : '—') + '</td></tr>';
    }).join('') + '</tbody>';
    if (fin(bch)) { const big0 = cats.filter((c) => c.market_cap > 1e9 && c.market_cap_change_24h != null && Math.abs(c.market_cap_change_24h) < 300 && !/wrapped|bridged/i.test(c.name)), beat = big0.filter((c) => c.market_cap_change_24h > bch), f = big0.length ? beat.length / big0.length : NaN;
      const best = [...big0].sort((a, b) => b.market_cap_change_24h - a.market_cap_change_24h).slice(0, 3).map((c) => c.name).join(', ');
      nowBox('c-sectors', f >= 0.6 ? G : f <= 0.35 ? R : Y, fin(f) ? Math.round(f * 100) + '%' : '—', he ? 'מהמגזרים ניצחו את BTC היום' : 'of sectors beat BTC today', he ? 'מגזרים' : 'Sectors', [
        he ? `מתוך ${big0.length} מגזרים בשווי של מעל מיליארד דולר, ${beat.length} עשו היום יותר מביטקוין (${pct(bch, 2)}). המובילים: ${best}.` : `Of ${big0.length} sectors worth over $1B, ${beat.length} did better than bitcoin today (${pct(bch, 2)}). Leaders: ${best}.`,
        '<b>' + (he ? 'מה צפוי: ' : 'What to expect: ') + '</b>' + (he ? (f >= 0.6 ? 'רוב המגזרים מנצחים את ביטקוין: הכסף מתפזר לאלטים. אם זה נמשך כמה ימים, זה חלק מרוטציה.' : f <= 0.35 ? 'רוב המגזרים מפגרים אחרי ביטקוין: הכסף מתרכז בביטקוין.' : 'אין העדפה ברורה: הכסף זז בין מגזרים בלי כיוון.') + ' זה נתון של יום אחד: הוא מראה איפה הכסף זורם עכשיו, לא מגמה.'
          : (f >= 0.6 ? 'Most sectors beat bitcoin: money is spreading into alts. If it lasts several days, it is part of a rotation.' : f <= 0.35 ? 'Most sectors lag bitcoin: money concentrates in bitcoin.' : 'No clear preference: money moves between sectors with no direction.') + ' This is one day of data: it shows where money flows now, not a trend.')]); }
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
    if (st.tickers.length) { renderBreadth(); renderQuote(); renderCoin(); renderCorr(); if (st.altCache) renderAltseason(false); renderEthBtc(); renderAltBtc(); renderTotal3(); renderRotation(); renderAltDeriv(); renderSectors(); }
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
    renderAltBtc(); renderTotal3(); renderRotation(); renderAltDeriv(); setInterval(renderAltDeriv, 5 * 60 * 1000);
    renderSectors(); setInterval(renderSectors, 15 * 60 * 1000);
    setInterval(refreshTickers, 60 * 1000);
    setInterval(() => { st.kl = {}; renderCorr(); }, 15 * 60 * 1000);
    setInterval(() => { renderAltseason(true); renderEthBtc(); }, 30 * 60 * 1000);
    if (location.hash) { const tg = document.getElementById(location.hash.slice(1)); if (tg) tg.scrollIntoView(); }
  }
  init();
})();
