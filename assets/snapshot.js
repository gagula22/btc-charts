/* snapshot.js — "תמונת מצב" (market snapshot) for BTC and ETH on three timeframes (4H, daily, weekly),
 * plus the home-page dashboard rows that share the same live data.
 *
 * Everything is computed in the browser from free sources:
 *  - Binance spot klines (4h / 1d / 1w) and USDⓈ-M futures: funding, open interest history, long/short and taker ratios;
 *  - CoinMetrics community API: exchange inflow / outflow / balance, MVRV, market cap (BTC and ETH);
 *  - the site's own data files (data/*.json, refreshed by GitHub Actions): Fear & Greed, stablecoin caps,
 *    BTC dominance, DXY, M2 of the US / euro area / China / Japan / UK with FX, altseason index;
 *  - the liquidation-zone model in assets/liqheat.js (window.LiqHeat.zones).
 *
 * Each signal scores −2..+2 with a weight. Per timeframe: weighted score S in [−1, 1] → bias + confidence,
 * key levels (pivots, moving averages, liquidation clusters), invalidation level, and a written explanation.
 * Not investment advice: a rules-based reading of indicators.
 */
(function () {
  'use strict';
  const I = window.I18N;
  const lang = () => (I ? I.lang : 'he');
  const tr = (pair) => (Array.isArray(pair) ? pair[lang() === 'he' ? 0 : 1] : pair);
  const L = (he, en) => [he, en];
  const fin = Number.isFinite;
  const SPOT = 'https://api.binance.com', FUT = 'https://fapi.binance.com';
  const CM = 'https://community-api.coinmetrics.io/v4/timeseries/asset-metrics';
  const DAY = 86400;

  // ---------- small helpers ----------
  async function getJSON(u) { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }
  function bases() {
    const out = [], h = location.hostname;
    if (h.endsWith('.github.io')) { const user = h.split('.')[0], seg = location.pathname.split('/').filter(Boolean)[0]; const repo = seg && !seg.includes('.') ? seg : h; out.push('https://raw.githubusercontent.com/' + user + '/' + repo + '/main/data/'); }
    out.push('data/'); return out;
  }
  const siteCache = {};
  function siteData(name) {
    if (!siteCache[name]) siteCache[name] = (async () => { for (const b of bases()) { try { const j = await getJSON(b + name + '.json?t=' + Math.floor(Date.now() / 600000)); if (j && j.series) return j.series; } catch (_) { /* next */ } } return null; })();
    return siteCache[name];
  }
  const rawCache = {};
  function siteRaw(name) {
    if (!rawCache[name]) rawCache[name] = (async () => { for (const b of bases()) { try { const j = await getJSON(b + name + '.json?t=' + Math.floor(Date.now() / 600000)); if (j) return j; } catch (_) { /* next */ } } return null; })();
    return rawCache[name];
  }
  const sma = (a, n) => a.map((_, i) => { if (i < n - 1) return NaN; let s = 0; for (let k = i - n + 1; k <= i; k++) s += a[k]; return s / n; });
  function ema(a, n) { const k = 2 / (n + 1), o = []; let e = NaN; a.forEach((x, i) => { if (!fin(x)) { o.push(e); return; } e = fin(e) ? x * k + e * (1 - k) : (i >= n - 1 ? a.slice(i - n + 1, i + 1).reduce((p, q) => p + q, 0) / n : NaN); o.push(e); }); return o; }
  function rsi(a, n = 14) {
    const o = new Array(a.length).fill(NaN); let g = 0, l = 0;
    for (let i = 1; i < a.length; i++) {
      const d = a[i] - a[i - 1], up = Math.max(0, d), dn = Math.max(0, -d);
      if (i <= n) { g += up; l += dn; if (i === n) { g /= n; l /= n; o[i] = 100 - 100 / (1 + g / (l || 1e-12)); } }
      else { g = (g * (n - 1) + up) / n; l = (l * (n - 1) + dn) / n; o[i] = 100 - 100 / (1 + g / (l || 1e-12)); }
    }
    return o;
  }
  function macd(a) { const e12 = ema(a, 12), e26 = ema(a, 26), m = a.map((_, i) => e12[i] - e26[i]), s = ema(m.map((x) => (fin(x) ? x : NaN)), 9); return { m, s, h: m.map((x, i) => x - s[i]) }; }
  function stdev(a) { const v = a.filter(fin); const mu = v.reduce((p, q) => p + q, 0) / v.length; return Math.sqrt(v.reduce((p, q) => p + (q - mu) * (q - mu), 0) / Math.max(1, v.length - 1)); }
  function atr(c, n = 14) { const tr0 = c.map((k, i) => (i ? Math.max(k.h - k.l, Math.abs(k.h - c[i - 1].c), Math.abs(k.l - c[i - 1].c)) : k.h - k.l)); return sma(tr0, n); }
  const lastF = (a) => { for (let i = a.length - 1; i >= 0; i--) if (fin(a[i])) return a[i]; return NaN; };
  const pct = (x, d = 1) => (fin(x) ? (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(d) + '%' : '—');
  const usd = (v) => (fin(v) ? '$' + (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v.toPrecision(4)) : '—');
  const big = (x) => { const a = Math.abs(x); return (x < 0 ? '−' : '') + (a >= 1e9 ? (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (a / 1e3).toFixed(1) + 'K' : a.toFixed(0)); };
  const clampS = (s) => Math.max(-2, Math.min(2, s));
  // pivots: lows/highs that are the extreme of k bars on each side
  function pivots(c, k) { const lo = [], hi = []; for (let i = k; i < c.length - k; i++) { let isL = true, isH = true; for (let j = i - k; j <= i + k; j++) { if (c[j].l < c[i].l) isL = false; if (c[j].h > c[i].h) isH = false; } if (isL) lo.push(c[i].l); if (isH) hi.push(c[i].h); } return { lo, hi }; }

  // ---------- data ----------
  async function klines(sym, iv, n) { const k = await getJSON(SPOT + '/api/v3/klines?symbol=' + sym + '&interval=' + iv + '&limit=' + n); return k.map((x) => ({ t: x[0] / 1000, o: +x[1], h: +x[2], l: +x[3], c: +x[4], v: +x[7], tb: +x[10] })); } // v = quote volume, tb = taker-buy quote volume (for CVD)
  async function cmSeries(asset) {
    const u = CM + '?assets=' + asset + '&metrics=FlowInExNtv,FlowOutExNtv,SplyExNtv,CapMVRVCur,CapMrktCurUSD,PriceUSD&frequency=1d&page_size=10000&start_time=2010-01-01';
    const rows = []; let url = u, pages = 0;
    while (url && pages < 3) { const j = await getJSON(url); (j.data || []).forEach((r) => rows.push(r)); url = j.next_page_url; pages++; }
    const t = [], fin_ = [], fout = [], ex = [], mvrv = [], mc = [], px = [];
    rows.forEach((r) => { t.push(Date.parse(r.time) / 1000); fin_.push(+r.FlowInExNtv); fout.push(+r.FlowOutExNtv); ex.push(+r.SplyExNtv); mvrv.push(+r.CapMVRVCur); mc.push(+r.CapMrktCurUSD); px.push(+r.PriceUSD); });
    return { t, fin: fin_, fout, ex, mvrv, mc, px };
  }
  const safe = (p) => p.catch((e) => { console.warn('snapshot:', e && e.message); return null; });
  const cache = {}, cmCache = {};
  function gather(A, force) {
    const now = Date.now();
    if (!force && cache[A] && now - cache[A].at < 60 * 1000) return cache[A].p;
    const sym = A + 'USDT';
    if (!cmCache[A] || now - cmCache[A].at > 30 * 60 * 1000) cmCache[A] = { at: now, p: safe(cmSeries(A.toLowerCase())) }; // CoinMetrics is daily: refresh every 30 min
    const p = (async () => {
      let [k4, k1, kw, prem, fund, oi1, oi4, lsr, taker, ethbtc, liq, cm, fng, usdt, usdc, dom, domD, dxy, usm2, m2ez, m2cn, m2jp, m2gb, fxeur, fxcny, fxjpy, fxgbp, riskSum, tvol, ocBg, riskOn, gold, breadth, macroCal, cpi, fedFunds, unrate, weekly] = await Promise.all([
        klines(sym, '4h', 500), klines(sym, '1d', 1000), klines(sym, '1w', 1000),
        safe(getJSON(FUT + '/fapi/v1/premiumIndex?symbol=' + sym)), safe(getJSON(FUT + '/fapi/v1/fundingRate?symbol=' + sym + '&limit=100')),
        safe(getJSON(FUT + '/futures/data/openInterestHist?symbol=' + sym + '&period=1h&limit=30')), safe(getJSON(FUT + '/futures/data/openInterestHist?symbol=' + sym + '&period=4h&limit=60')),
        safe(getJSON(FUT + '/futures/data/globalLongShortAccountRatio?symbol=' + sym + '&period=1h&limit=24')), safe(getJSON(FUT + '/futures/data/takerlongshortRatio?symbol=' + sym + '&period=1h&limit=24')),
        safe(klines('ETHBTC', '1d', 200)), safe(window.LiqHeat && window.LiqHeat.zones ? window.LiqHeat.zones(sym, '3d') : Promise.reject(new Error('no liqheat'))),
        cmCache[A].p, siteData('fng_hist'), siteData('usdt_cap'), siteData('usdc_cap'), siteData('btc_dom_seed'), siteData('dom_daily'), siteData('dxy'),
        siteData('us_m2'), siteData('m2_ez'), siteData('m2_cn'), siteData('m2_jp'), siteData('m2_gb'), siteData('fx_usd_eur'), siteData('fx_cny_usd'), siteData('fx_jpy_usd'), siteData('fx_usd_gbp'),
        A === 'BTC' ? siteData('risk_sum') : null, A === 'BTC' ? siteData('trade_volume') : null, A === 'BTC' ? siteRaw('oc_bg') : null,
        A === 'BTC' ? siteData('risk_onchain') : null, A === 'BTC' ? siteData('gold') : null, A === 'BTC' ? siteRaw('breadth') : null,
        A === 'BTC' ? siteRaw('macro_calendar') : null, A === 'BTC' ? siteData('cpi') : null, A === 'BTC' ? siteData('fed_funds') : null, A === 'BTC' ? siteData('mx_unrate') : null, A === 'BTC' ? siteRaw('alerts/weekly') : null]);
      // Binance futures blocked (e.g. the GitHub runner of the daily e-mail): use Gate.io data in the same field names, written by
      // scripts/alerts_run.py to data/alerts/futures.json (Gate.io sends no CORS headers, so the browser cannot read it directly)
      let futSrc = 'Binance';
      if (A === 'BTC' && !prem && !fund) {
        const fx = await safe(siteRaw('alerts/futures'));
        if (fx && fx.at && Date.now() - fx.at < 3 * 3600e3) { prem = fx.prem; fund = fx.fund; oi1 = fx.oi1; oi4 = fx.oi4; lsr = fx.lsr; taker = fx.taker; futSrc = fx.src || 'Gate.io'; }
      }
      if (!cm) delete cmCache[A];
      return { A, sym, futSrc, k4, k1, kw, prem, fund, oi1, oi4, lsr, taker, ethbtc, liq, cm, fng, usdt, usdc, dom, domD, dxy, m2: { usm2, m2ez, m2cn, m2jp, m2gb, fxeur, fxcny, fxjpy, fxgbp }, riskSum, tvol, ocBg, riskOn, gold, breadth, macroCal, cpi, fedFunds, unrate, weekly, at: new Date() };
    })();
    cache[A] = { at: now, p };
    p.catch(() => { delete cache[A]; });
    return p;
  }
  // value of a [t, v] series at (or before) time tm
  function valAt(s, tm) { if (!s || !s.length) return NaN; let lo = 0, hi = s.length - 1; if (tm < s[0][0]) return NaN; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (s[m][0] <= tm) lo = m; else hi = m - 1; } return s[lo][1]; }
  function globalM2(M) {
    if (!M.usm2) return null;
    const last = M.usm2[M.usm2.length - 1][0];
    const tot = (tm) => {
      const fx = (s, tm2) => valAt(s, Math.min(tm2, s ? s[s.length - 1][0] : tm2));
      const cmp = [[M.usm2, 1e9, 1], [M.m2ez, 1, fx(M.fxeur, tm)], [M.m2cn, 1, 1 / fx(M.fxcny, tm)], [M.m2jp, 1, 1 / fx(M.fxjpy, tm)], [M.m2gb, 1, fx(M.fxgbp, tm)]];
      let s = 0; cmp.forEach(([ser, u, f]) => { if (!ser) return; const v = valAt(ser, Math.min(tm, ser[ser.length - 1][0])); if (fin(v) && fin(f)) s += v * u * f; }); return s;
    };
    return { now: tot(last), m3: tot(last - 91 * DAY), y1: tot(last - 365 * DAY), last };
  }

  // ---------- signal builders (each returns {name, val, s, w, txt, spark?, link?, grp}) ----------
  const S = (o) => Object.assign({ s: 0, w: 1, grp: 'off' }, o, { s: clampS(o.s || 0) });
  function sigMaStack(c, ps, tfLbl, w) {
    const cl = c.map((k) => k.c), p = cl[cl.length - 1];
    const ma = ps.map(([kind, n]) => (kind === 'e' ? ema(cl, n) : sma(cl, n)));
    const lv = ma.map(lastF);
    let above = lv.filter((v) => p > v).length; const n = lv.length;
    let s = above === n ? 2 : above === 0 ? -2 : above >= n / 2 ? 1 : -1;
    const nm = ps.map(([kind, k]) => (kind === 'e' ? 'EMA' : 'MA') + k).join('/');
    const det = ps.map(([kind, k], i) => (kind === 'e' ? 'EMA' : 'MA') + k + ' ' + usd(lv[i])).join(', ');
    const txt = s === 2 ? L(`המחיר מעל כל הממוצעים (${det}): מגמה עולה ברורה ב${tfLbl[0]}.`, `Price is above every average (${det}): a clear uptrend on the ${tfLbl[1]} chart.`)
      : s === -2 ? L(`המחיר מתחת לכל הממוצעים (${det}): מגמה יורדת ברורה ב${tfLbl[0]}.`, `Price is below every average (${det}): a clear downtrend on the ${tfLbl[1]} chart.`)
      : s === 1 ? L(`המחיר מעל ${above} מתוך ${n} ממוצעים (${det}): מגמה חיובית אך לא מלאה.`, `Price is above ${above} of ${n} averages (${det}): positive but not a full uptrend.`)
      : L(`המחיר מעל ${above} בלבד מתוך ${n} ממוצעים (${det}): המגמה חלשה.`, `Price is above only ${above} of ${n} averages (${det}): a weak trend.`);
    return S({ id: 'ma', name: L('מגמה: ' + nm, 'Trend: ' + nm), val: above + '/' + n, s, w, txt, spark: cl.slice(-60), lv, ma });
  }
  function sigRsi(c, w, link) {
    const r = rsi(c.map((k) => k.c)), v = lastF(r);
    let s = v >= 55 ? 1 : v <= 45 ? -1 : 0;
    const txt = v >= 70 ? L(`RSI ${v.toFixed(1)}: מומנטום חזק, אבל באזור קניית יתר (מעל 70). ייתכן תיקון קצר.`, `RSI ${v.toFixed(1)}: strong momentum, but overbought (above 70). A short pullback is possible.`)
      : v >= 55 ? L(`RSI ${v.toFixed(1)}: מומנטום חיובי (מעל 55), הקונים שולטים.`, `RSI ${v.toFixed(1)}: positive momentum (above 55), buyers in control.`)
      : v > 45 ? L(`RSI ${v.toFixed(1)}: אזור ניטרלי (45–55), אין מומנטום ברור.`, `RSI ${v.toFixed(1)}: neutral zone (45–55), no clear momentum.`)
      : v > 30 ? L(`RSI ${v.toFixed(1)}: מומנטום שלילי (מתחת ל-45), המוכרים שולטים.`, `RSI ${v.toFixed(1)}: negative momentum (below 45), sellers in control.`)
      : L(`RSI ${v.toFixed(1)}: מכירת יתר (מתחת ל-30). המגמה שלילית אבל ייתכן ריבאונד.`, `RSI ${v.toFixed(1)}: oversold (below 30). The trend is negative but a bounce is possible.`);
    return S({ id: 'rsi', name: L('RSI (14)', 'RSI (14)'), val: v.toFixed(1), s, w, txt, spark: r.slice(-60), sparkRef: [30, 70], link });
  }
  function sigMacd(c, w, link) {
    const { h } = macd(c.map((k) => k.c)), a = h[h.length - 1], b = h[h.length - 2];
    const s = a > 0 && a >= b ? 2 : a > 0 ? 1 : a < 0 && a > b ? -1 : -2;
    const txt = s === 2 ? L('היסטוגרמת MACD חיובית ומתרחבת: המומנטום העולה מתחזק.', 'MACD histogram positive and widening: upward momentum is building.')
      : s === 1 ? L('היסטוגרמת MACD חיובית אך מצטמצמת: העלייה מאבדת תאוצה.', 'MACD histogram positive but shrinking: the rise is losing steam.')
      : s === -1 ? L('היסטוגרמת MACD שלילית אך מצטמצמת: הלחץ היורד נחלש.', 'MACD histogram negative but shrinking: selling pressure is fading.')
      : L('היסטוגרמת MACD שלילית ומתרחבת: המומנטום היורד מתחזק.', 'MACD histogram negative and widening: downward momentum is building.');
    return S({ id: 'macd', name: L('MACD (12,26,9)', 'MACD (12,26,9)'), val: (a >= 0 ? '+' : '') + a.toPrecision(3), s, w, txt, spark: h.slice(-60), sparkRef: [0], link });
  }
  function sigVolume(c, w) {
    const v = c.map((k) => k.v), n = v.length, rec = v.slice(n - 6).reduce((p, q) => p + q, 0) / 6, base = v.slice(n - 56, n - 6).reduce((p, q) => p + q, 0) / 50;
    const vr = rec / base, chg = c[n - 1].c / c[n - 7].c - 1;
    const s = vr > 1.2 ? (chg > 0 ? 1 : -1) : 0;
    const txt = vr > 1.2 ? (chg > 0 ? L(`נפח 24 השעות האחרונות גבוה פי ${vr.toFixed(2)} מהממוצע והמחיר עלה ${pct(chg)}: העלייה מגובה בנפח.`, `Last 24h volume is ${vr.toFixed(2)}× the average and price rose ${pct(chg)}: the rise is backed by volume.`)
      : L(`נפח 24 השעות האחרונות גבוה פי ${vr.toFixed(2)} מהממוצע והמחיר ירד ${pct(chg)}: לחץ מכירה אמיתי.`, `Last 24h volume is ${vr.toFixed(2)}× the average and price fell ${pct(chg)}: real selling pressure.`))
      : L(`נפח 24 השעות האחרונות ×${vr.toFixed(2)} מהממוצע: אין אישור נפח לתנועה (${pct(chg)}).`, `Last 24h volume is ${vr.toFixed(2)}× average: no volume confirmation for the move (${pct(chg)}).`);
    return S({ id: 'vol', name: L('נפח מסחר', 'Volume'), val: '×' + vr.toFixed(2), s, w, txt, spark: v.slice(-60), bars: true });
  }
  function sigBoll(c, w, link) {
    const cl = c.map((k) => k.c), m = sma(cl, 20), sd = cl.map((_, i) => (i < 19 ? NaN : stdev(cl.slice(i - 19, i + 1))));
    const i = cl.length - 1, up = m[i] + 2 * sd[i], lo = m[i] - 2 * sd[i], pb = (cl[i] - lo) / (up - lo);
    const bw = cl.map((_, k) => 4 * sd[k] / m[k]), recent = bw.slice(-120).filter(fin).sort((a, b) => a - b), rank = recent.indexOf(bw[i]) / recent.length;
    const s = pb > 0.5 ? 1 : -1;
    let txt = pb > 1 ? L(`המחיר מעל הרצועה העליונה (%B ${pb.toFixed(2)}): פריצה חזקה אבל מתוחה.`, `Price is above the upper band (%B ${pb.toFixed(2)}): a strong but stretched breakout.`)
      : pb > 0.5 ? L(`המחיר בחצי העליון של הרצועות (%B ${pb.toFixed(2)}): מעל הממוצע של 20 יום.`, `Price is in the upper half of the bands (%B ${pb.toFixed(2)}): above the 20-day average.`)
      : pb >= 0 ? L(`המחיר בחצי התחתון של הרצועות (%B ${pb.toFixed(2)}): מתחת לממוצע של 20 יום.`, `Price is in the lower half of the bands (%B ${pb.toFixed(2)}): below the 20-day average.`)
      : L(`המחיר מתחת לרצועה התחתונה (%B ${pb.toFixed(2)}): ירידה חדה, מתוחה כלפי מטה.`, `Price is below the lower band (%B ${pb.toFixed(2)}): a sharp, stretched drop.`);
    if (rank <= 0.15) txt = [txt[0] + ' הרצועות מכווצות במיוחד: לרוב באה אחרי זה תנועה חדה.', txt[1] + ' The bands are unusually tight: a sharp move often follows.'];
    return S({ id: 'bb', name: L('רצועות בולינג׳ר (20,2)', 'Bollinger Bands (20,2)'), val: '%B ' + pb.toFixed(2), s, w, txt, spark: cl.slice(-60), lv: [up, lo], link });
  }
  function sigFunding(D, mode, w) {
    if (mode === 'now') {
      if (!D.prem) return null;
      const f = +D.prem.lastFundingRate * 100;
      const s = f > 0.05 ? -2 : f > 0.02 ? -1 : f < -0.03 ? 2 : f < -0.005 ? 1 : 0;
      const txt = s < 0 ? L(`Funding ${f.toFixed(4)}% ל-8 שעות: הלונגים משלמים ביוקר, השוק עמוס בלונגים ממונפים. סיכון לניקוי לונגים.`, `Funding ${f.toFixed(4)}% per 8h: longs pay a lot, the market is crowded with leveraged longs. Long-squeeze risk.`)
        : s > 0 ? L(`Funding שלילי (${f.toFixed(4)}%): השורטים משלמים, השוק עמוס בשורטים. סיכון לסחיטת שורטים כלפי מעלה.`, `Negative funding (${f.toFixed(4)}%): shorts are paying, the market is crowded with shorts. Short-squeeze risk to the upside.`)
        : L(`Funding ${f.toFixed(4)}%: רגיל (סביב 0.01%), אין עומס מינוף לאף צד.`, `Funding ${f.toFixed(4)}%: normal (around 0.01%), no leverage crowding on either side.`);
      return S({ id: 'fund', name: L('Funding Rate עכשווי', 'Funding rate now'), val: f.toFixed(4) + '%', s, w, txt, link: 'funding', spark: D.fund ? D.fund.slice(-30).map((x) => +x.fundingRate * 100) : null, sparkRef: [0] });
    }
    if (!D.fund || D.fund.length < 21) return null;
    const r = D.fund.slice(-21).map((x) => +x.fundingRate * 100), f = r.reduce((p, q) => p + q, 0) / r.length;
    const s = f > 0.03 ? -2 : f > 0.015 ? -1 : f < -0.02 ? 2 : f < -0.003 ? 1 : 0;
    const txt = s < 0 ? L(`ממוצע Funding ל-7 ימים ${f.toFixed(4)}%: לונגים ממונפים מצטברים כבר שבוע, וזה הופך את השוק לפגיע לירידה חדה.`, `7-day average funding ${f.toFixed(4)}%: leveraged longs have built up for a week, leaving the market vulnerable to a sharp drop.`)
      : s > 0 ? L(`ממוצע Funding ל-7 ימים שלילי (${f.toFixed(4)}%): השוק מוטה לשורט כבר שבוע. היסטורית זה דלק לעליות.`, `7-day average funding is negative (${f.toFixed(4)}%): the market has leaned short for a week. Historically fuel for rallies.`)
      : L(`ממוצע Funding ל-7 ימים ${f.toFixed(4)}%: מאוזן.`, `7-day average funding ${f.toFixed(4)}%: balanced.`);
    return S({ id: 'fund7', name: L('Funding ממוצע 7 ימים', 'Funding 7-day average'), val: f.toFixed(4) + '%', s, w, txt, link: 'funding', spark: D.fund.slice(-60).map((x) => +x.fundingRate * 100), sparkRef: [0] });
  }
  function sigOI(D, hours, w) {
    const arr = hours <= 24 ? D.oi1 : D.oi4; if (!arr || arr.length < 3) return null;
    const step = hours <= 24 ? 1 : 4, back = Math.min(arr.length - 1, Math.round(hours / step));
    const a = +arr[arr.length - 1].sumOpenInterestValue, b = +arr[arr.length - 1 - back].sumOpenInterestValue, oc = a / b - 1;
    const kl = hours <= 24 ? D.k4 : D.k1, n = kl.length, pc = kl[n - 1].c / kl[n - 1 - (hours <= 24 ? 6 : 7)].c - 1;
    const th = hours <= 24 ? 0.02 : 0.05, lbl = hours <= 24 ? L('24 שעות', '24h') : L('7 ימים', '7 days');
    let s = 0, txt;
    if (oc > th && pc > 0.005) { s = 1; txt = L(`ה-OI עלה ${pct(oc)} ב-${lbl[0]} יחד עם המחיר (${pct(pc)}): לונגים חדשים נכנסים, העלייה מגובה בכסף חדש.`, `OI rose ${pct(oc)} over ${lbl[1]} together with price (${pct(pc)}): new longs are entering, the rise is backed by fresh money.`); }
    else if (oc > th && pc < -0.005) { s = -1; txt = L(`ה-OI עלה ${pct(oc)} ב-${lbl[0]} בזמן שהמחיר ירד (${pct(pc)}): שורטים חדשים נכנסים ודוחפים למטה. אם המחיר יתהפך, עלולה להיות סחיטת שורטים.`, `OI rose ${pct(oc)} over ${lbl[1]} while price fell (${pct(pc)}): new shorts are pushing it down. If price turns, a short squeeze may follow.`); }
    else if (oc < -th && pc > 0.005) { s = 0; txt = L(`ה-OI ירד ${pct(oc)} בזמן שהמחיר עלה (${pct(pc)}): העלייה מגיעה מסגירת שורטים ולא מקונים חדשים, ולכן היא פחות יציבה.`, `OI fell ${pct(oc)} while price rose (${pct(pc)}): the rise comes from shorts closing, not new buyers, so it is less durable.`); }
    else if (oc < -th && pc < -0.005) { s = 0; txt = L(`ה-OI ירד ${pct(oc)} יחד עם המחיר (${pct(pc)}): לונגים נסגרים (ניקוי מינוף). לרוב זה מסמן התשה של לחץ המכירה.`, `OI fell ${pct(oc)} together with price (${pct(pc)}): longs are being flushed (deleveraging). This often marks seller exhaustion.`); }
    else txt = L(`ה-OI השתנה ${pct(oc)} ב-${lbl[0]} והמחיר ${pct(pc)}: אין שינוי משמעותי בפוזיציות.`, `OI changed ${pct(oc)} over ${lbl[1]} and price ${pct(pc)}: no meaningful change in positioning.`);
    return S({ id: 'oi' + hours, name: L('Open Interest מול מחיר (' + lbl[0] + ')', 'Open interest vs price (' + lbl[1] + ')'), val: pct(oc), s, w, txt, spark: arr.map((x) => +x.sumOpenInterestValue), link: 'leverage' });
  }
  function sigTaker(D, w) {
    if (!D.taker || D.taker.length < 6) return null;
    const r = D.taker.slice(-6).map((x) => +x.buySellRatio), v = r.reduce((p, q) => p + q, 0) / r.length;
    const s = v > 1.15 ? 2 : v > 1.04 ? 1 : v < 0.87 ? -2 : v < 0.96 ? -1 : 0;
    const txt = s > 0 ? L(`יחס קונים/מוכרים אגרסיביים (Taker) ב-6 השעות האחרונות ${v.toFixed(2)}: הקונים מכים במחיר השוק יותר מהמוכרים.`, `Aggressive buy/sell (taker) ratio over the last 6h is ${v.toFixed(2)}: buyers are hitting the market harder than sellers.`)
      : s < 0 ? L(`יחס Taker ב-6 השעות האחרונות ${v.toFixed(2)}: המוכרים האגרסיביים שולטים.`, `Taker ratio over the last 6h is ${v.toFixed(2)}: aggressive sellers dominate.`)
      : L(`יחס Taker ${v.toFixed(2)}: מאוזן.`, `Taker ratio ${v.toFixed(2)}: balanced.`);
    return S({ id: 'taker', name: L('יחס Taker (קונים/מוכרים)', 'Taker buy/sell ratio'), val: v.toFixed(2), s, w, txt, spark: D.taker.map((x) => +x.buySellRatio), sparkRef: [1], link: 'leverage' });
  }
  function sigLsr(D, w) {
    if (!D.lsr || !D.lsr.length) return null;
    const v = +D.lsr[D.lsr.length - 1].longShortRatio, la = +D.lsr[D.lsr.length - 1].longAccount;
    const s = v > 2.6 ? -1 : v < 1 ? 1 : 0;
    const txt = s < 0 ? L(`${(la * 100).toFixed(0)}% מהחשבונות ב-Binance בלונג (יחס ${v.toFixed(2)}): ההמון מוטה ללונג, וזה סימן נגדי (קונטרריאני).`, `${(la * 100).toFixed(0)}% of Binance accounts are long (ratio ${v.toFixed(2)}): the crowd leans long, a contrarian warning.`)
      : s > 0 ? L(`רוב החשבונות בשורט (יחס ${v.toFixed(2)}): ההמון מוטה לשורט, סימן נגדי חיובי.`, `Most accounts are short (ratio ${v.toFixed(2)}): the crowd leans short, a contrarian positive.`)
      : L(`יחס לונג/שורט של החשבונות ${v.toFixed(2)} (${(la * 100).toFixed(0)}% לונג): בטווח הרגיל.`, `Account long/short ratio ${v.toFixed(2)} (${(la * 100).toFixed(0)}% long): within the usual range.`);
    return S({ id: 'lsr', name: L('יחס לונג/שורט (חשבונות)', 'Long/short ratio (accounts)'), val: v.toFixed(2), s, w, txt, spark: D.lsr.map((x) => +x.longShortRatio), link: 'leverage' });
  }
  function sigLiq(D, w) {
    const z = D.liq; if (!z || !z.above.length || !z.below.length) return null;
    const A = z.above.reduce((p, q) => p + q.amt, 0), B = z.below.reduce((p, q) => p + q.amt, 0);
    const up = z.above[0], dn = z.below[0];
    const s = A > B * 1.3 ? 1 : B > A * 1.3 ? -1 : 0;
    const lv = L(`האזור החזק מעל: ${usd(up.p)} (${pct(up.p / z.last - 1)}), מתחת: ${usd(dn.p)} (${pct(dn.p / z.last - 1)}).`, `Strongest zone above: ${usd(up.p)} (${pct(up.p / z.last - 1)}), below: ${usd(dn.p)} (${pct(dn.p / z.last - 1)}).`);
    const txt = s > 0 ? L(`יש יותר חיסולים פוטנציאליים מעל המחיר (${'$' + big(A)}) מאשר מתחתיו (${'$' + big(B)}). המחיר נוטה להימשך לאזורים האלה כמו מגנט. ` + lv[0], `More potential liquidations sit above price ($${big(A)}) than below ($${big(B)}). Price tends to be pulled toward them like a magnet. ` + lv[1])
      : s < 0 ? L(`יש יותר חיסולים פוטנציאליים מתחת למחיר (${'$' + big(B)}) מאשר מעליו (${'$' + big(A)}). המחיר עלול להימשך למטה כדי לנקות אותם. ` + lv[0], `More potential liquidations sit below price ($${big(B)}) than above ($${big(A)}). Price may be pulled down to clear them. ` + lv[1])
      : L(`החיסולים הפוטנציאליים מאוזנים מעל ומתחת למחיר. ` + lv[0], `Potential liquidations are balanced above and below price. ` + lv[1]);
    return S({ id: 'liq', name: L('אזורי חיסול (מודל, 3 ימים)', 'Liquidation zones (model, 3d)'), val: (A / (B || 1)).toFixed(2), s, w, txt, link: 'liqheat', zones: z });
  }
  function sigNetflow(D, days, w) {
    const C = D.cm; if (!C) return null;
    const nf = C.fin.map((x, i) => x - C.fout[i]); const n = nf.length;
    let k = n - 1; while (k > 0 && !fin(nf[k])) k--;
    const cur = nf.slice(k - days + 1, k + 1).reduce((p, q) => p + q, 0);
    const hist = []; for (let i = k - 90; i <= k - days; i++) hist.push(nf.slice(i - days + 1, i + 1).reduce((p, q) => p + q, 0));
    const z = cur / (stdev(hist) || 1);
    const s = z > 1.5 ? -2 : z > 0.5 ? -1 : z < -1.5 ? 2 : z < -0.5 ? 1 : 0;
    const u = D.A, d = new Date(C.t[k] * 1000).toISOString().slice(0, 10), lbl = days === 1 ? L('ביום האחרון', 'on the last day') : L(`ב-${days} הימים האחרונים`, `over the last ${days} days`);
    const txt = cur > 0 ? L(`נכנסו לבורסות נטו ${big(cur)} ${u} ${lbl[0]} (${d}). מטבעות שנכנסים לבורסה הם לרוב מטבעות שמיועדים למכירה${s < 0 ? ', והכמות גבוהה מהרגיל' : ''}.`, `A net ${big(cur)} ${u} flowed into exchanges ${lbl[1]} (${d}). Coins moving to exchanges are usually meant for selling${s < 0 ? ', and the amount is above normal' : ''}.`)
      : L(`יצאו מהבורסות נטו ${big(-cur)} ${u} ${lbl[0]} (${d}). מטבעות שיוצאים לארנקים פרטיים הם לרוב החזקה לטווח ארוך${s > 0 ? ', והכמות גבוהה מהרגיל' : ''}.`, `A net ${big(-cur)} ${u} left exchanges ${lbl[1]} (${d}). Coins moving to private wallets usually mean long-term holding${s > 0 ? ', and the amount is above normal' : ''}.`);
    return S({ id: 'nf' + days, grp: 'on', name: L('זרימה נטו לבורסות (' + (days === 1 ? 'יום' : days + ' ימים') + ')', 'Exchange netflow (' + (days === 1 ? '1 day' : days + ' days') + ')'), val: (cur >= 0 ? '+' : '') + big(cur), s, w, txt, spark: nf.slice(k - 59, k + 1), sparkRef: [0], bars: true, link: D.A === 'BTC' ? 'exbal' : null, note: L('נתון יומי של CoinMetrics, באיחור של יום.', 'Daily CoinMetrics figure, one day behind.') });
  }
  function sigExBal(D, w) {
    const C = D.cm; if (!C) return null;
    let k = C.ex.length - 1; while (k > 0 && !fin(C.ex[k])) k--;
    const a = C.ex[k], b = C.ex[k - 30], ch = a / b - 1;
    const s = ch < -0.02 ? 2 : ch < -0.003 ? 1 : ch > 0.02 ? -2 : ch > 0.003 ? -1 : 0;
    const txt = ch < 0 ? L(`היתרה בבורסות ירדה ${pct(ch)} ב-30 יום (ל-${big(a)} ${D.A}): פחות היצע זמין למכירה.`, `Exchange balance fell ${pct(ch)} in 30 days (to ${big(a)} ${D.A}): less supply available to sell.`)
      : L(`היתרה בבורסות עלתה ${pct(ch)} ב-30 יום (ל-${big(a)} ${D.A}): יותר היצע זמין למכירה.`, `Exchange balance rose ${pct(ch)} in 30 days (to ${big(a)} ${D.A}): more supply available to sell.`);
    return S({ id: 'exbal', grp: 'on', name: L('יתרה בבורסות (30 יום)', 'Exchange balance (30 days)'), val: pct(ch), s, w, txt, spark: C.ex.slice(k - 119, k + 1), link: D.A === 'BTC' ? 'exbal' : null });
  }
  function sigFng(D, w) {
    const f = D.fng; if (!f) return null; const v = f[f.length - 1][1];
    const s = v < 20 ? 2 : v < 35 ? 1 : v > 80 ? -2 : v > 65 ? -1 : 0;
    const txt = s > 0 ? L(`מדד פחד ותאוות בצע ${v}: ${v < 20 ? 'פחד קיצוני' : 'פחד'}. היסטורית אזורי פחד היו הזדמנויות קנייה (סימן נגדי).`, `Fear & Greed ${v}: ${v < 20 ? 'extreme fear' : 'fear'}. Historically fear zones were buying opportunities (contrarian).`)
      : s < 0 ? L(`מדד פחד ותאוות בצע ${v}: ${v > 80 ? 'תאוות בצע קיצונית' : 'תאוות בצע'}. אזור שבו כדאי להיזהר.`, `Fear & Greed ${v}: ${v > 80 ? 'extreme greed' : 'greed'}. A zone to be careful in.`)
      : L(`מדד פחד ותאוות בצע ${v}: ניטרלי.`, `Fear & Greed ${v}: neutral.`);
    return S({ id: 'fng', grp: 'on', name: L('פחד ותאוות בצע', 'Fear & Greed'), val: String(v), s, w, txt, spark: f.slice(-60).map((x) => x[1]), sparkRef: [25, 75], link: 'fng' });
  }
  function stableSeries(D) {
    if (!D.usdt || !D.usdc) return null;
    const t = D.usdt.map((x) => x[0]).filter((tm) => tm >= D.usdt[D.usdt.length - 1][0] - 200 * DAY);
    return t.map((tm) => [tm, valAt(D.usdt, tm) + valAt(D.usdc, tm)]);
  }
  function sigStable(D, w) {
    const s0 = stableSeries(D); if (!s0 || s0.length < 40) return null;
    const a = s0[s0.length - 1][1], b = valAt(s0, s0[s0.length - 1][0] - 30 * DAY), ch = a / b - 1;
    const s = ch > 0.03 ? 2 : ch > 0.01 ? 1 : ch < -0.03 ? -2 : ch < -0.005 ? -1 : 0;
    const txt = ch > 0 ? L(`שווי USDT+USDC עלה ${pct(ch)} ב-30 יום (ל-$${big(a)}): נזילות חדשה נכנסת לשוק הקריפטו ויכולה לשמש לקניות.`, `USDT+USDC supply rose ${pct(ch)} in 30 days (to $${big(a)}): new liquidity is entering crypto and can be used to buy.`)
      : L(`שווי USDT+USDC ירד ${pct(ch)} ב-30 יום (ל-$${big(a)}): נזילות יוצאת מהשוק.`, `USDT+USDC supply fell ${pct(ch)} in 30 days (to $${big(a)}): liquidity is leaving the market.`);
    return S({ id: 'stable', grp: 'on', name: L('מטבעות יציבים (30 יום)', 'Stablecoins (30 days)'), val: pct(ch), s, w, txt, spark: s0.slice(-90).map((x) => x[1]), link: 'tetheryoy' });
  }
  function domSeries(D) { if (!D.dom) return null; const s0 = D.dom.slice(); (D.domD || []).forEach((r) => { if (r[0] > s0[s0.length - 1][0]) s0.push([r[0], r[1]]); }); return s0; }
  function sigRotation(D, w) {
    if (D.A === 'ETH') {
      const k = D.ethbtc; if (!k) return null; const cl = k.map((x) => x.c), m = sma(cl, 50), p = cl[cl.length - 1], mm = lastF(m), ch = p / cl[cl.length - 31] - 1;
      const s = p > mm && ch > 0 ? 1 : p < mm && ch < 0 ? -1 : 0;
      const txt = s > 0 ? L(`ETH/BTC ${p.toFixed(5)} מעל הממוצע של 50 יום ועלה ${pct(ch)} בחודש: ETH מנצח את ביטקוין.`, `ETH/BTC ${p.toFixed(5)} is above its 50-day average and up ${pct(ch)} in a month: ETH is beating bitcoin.`)
        : s < 0 ? L(`ETH/BTC ${p.toFixed(5)} מתחת לממוצע של 50 יום וירד ${pct(ch)} בחודש: הכסף מעדיף את ביטקוין.`, `ETH/BTC ${p.toFixed(5)} is below its 50-day average and down ${pct(ch)} in a month: money prefers bitcoin.`)
        : L(`ETH/BTC ${p.toFixed(5)}: אין כיוון ברור מול ביטקוין (${pct(ch)} בחודש).`, `ETH/BTC ${p.toFixed(5)}: no clear direction against bitcoin (${pct(ch)} in a month).`);
      return S({ id: 'rot', grp: 'on', name: L('ETH/BTC מול ממוצע 50', 'ETH/BTC vs 50-day MA'), val: p.toFixed(5), s, w, txt, spark: cl.slice(-90), link: null });
    }
    const s0 = domSeries(D); if (!s0) return null;
    const a = s0[s0.length - 1][1], b = valAt(s0, s0[s0.length - 1][0] - 28 * DAY), ch = a - b;
    const s = ch > 1 ? 1 : ch < -1 ? -1 : 0;
    const txt = s > 0 ? L(`הדומיננטיות של ביטקוין עלתה ${ch.toFixed(1)} נקודות בחודש (${a.toFixed(1)}%): הכסף בשוק מעדיף את ביטקוין.`, `Bitcoin dominance rose ${ch.toFixed(1)} points in a month (${a.toFixed(1)}%): money in the market prefers bitcoin.`)
      : s < 0 ? L(`הדומיננטיות של ביטקוין ירדה ${Math.abs(ch).toFixed(1)} נקודות בחודש (${a.toFixed(1)}%): רוטציה לאלטקוינים.`, `Bitcoin dominance fell ${Math.abs(ch).toFixed(1)} points in a month (${a.toFixed(1)}%): rotation into altcoins.`)
      : L(`הדומיננטיות של ביטקוין יציבה (${a.toFixed(1)}%, ${ch >= 0 ? '+' : ''}${ch.toFixed(1)} בחודש).`, `Bitcoin dominance is stable (${a.toFixed(1)}%, ${ch >= 0 ? '+' : ''}${ch.toFixed(1)} in a month).`);
    return S({ id: 'rot', grp: 'on', name: L('דומיננטיות ביטקוין (חודש)', 'Bitcoin dominance (month)'), val: a.toFixed(1) + '%', s, w, txt, spark: s0.slice(-26).map((x) => x[1]), link: 'dominance' });
  }
  function sigBullBand(c, w) {
    const cl = c.map((k) => k.c), s20 = lastF(sma(cl, 20)), e21 = lastF(ema(cl, 21)), p = cl[cl.length - 1], top = Math.max(s20, e21), bot = Math.min(s20, e21);
    const s = p > top ? 2 : p < bot ? -2 : 0;
    const txt = s > 0 ? L(`המחיר מעל ה-Bull Market Support Band (‏20W SMA ${usd(s20)}, 21W EMA ${usd(e21)}): במחזורים קודמים זו הייתה רצפת השוק השורי.`, `Price is above the Bull Market Support Band (20W SMA ${usd(s20)}, 21W EMA ${usd(e21)}): in past cycles this was the floor of bull markets.`)
      : s < 0 ? L(`המחיר מתחת ל-Bull Market Support Band (‏20W SMA ${usd(s20)}, 21W EMA ${usd(e21)}): כל עוד הוא מתחת, המבנה השבועי דובי.`, `Price is below the Bull Market Support Band (20W SMA ${usd(s20)}, 21W EMA ${usd(e21)}): while below it, the weekly structure is bearish.`)
      : L(`המחיר בתוך ה-Bull Market Support Band (${usd(bot)}–${usd(top)}): אזור הכרעה.`, `Price is inside the Bull Market Support Band (${usd(bot)}–${usd(top)}): a decision zone.`);
    return S({ id: 'bmsb', name: L('Bull Market Support Band', 'Bull Market Support Band'), val: pct(p / top - 1), s, w, txt, lv: [s20, e21], link: 'bmsb' });
  }
  function sigWma(c, n, w, link) {
    const cl = c.map((k) => k.c), m = lastF(sma(cl, n)), p = cl[cl.length - 1];
    if (!fin(m)) return null;
    const r = p / m - 1; let s = p > m ? 1 : -1, txt;
    if (n === 200) txt = p > m ? L(`המחיר ${pct(r, 0)} מעל ממוצע 200 שבועות (${usd(m)}): המגמה ארוכת הטווח חיובית.`, `Price is ${pct(r, 0)} above the 200-week MA (${usd(m)}): the long-term trend is positive.`)
      : L(`המחיר מתחת לממוצע 200 שבועות (${usd(m)}): היסטורית אזור ערך נדיר, אבל המגמה שלילית.`, `Price is below the 200-week MA (${usd(m)}): historically a rare value zone, but the trend is negative.`);
    else txt = p > m ? L(`המחיר מעל ממוצע ${n} שבועות (${usd(m)}).`, `Price is above the ${n}-week MA (${usd(m)}).`) : L(`המחיר מתחת לממוצע ${n} שבועות (${usd(m)}): סימן לשוק דובי.`, `Price is below the ${n}-week MA (${usd(m)}): a bear-market sign.`);
    return S({ id: 'wma' + n, name: L('ממוצע ' + n + ' שבועות', n + '-week MA'), val: pct(r, 0), s, w, txt, lv: [m], link });
  }
  function sigMvrvZ(D, w) {
    const C = D.cm; if (!C) return null;
    let cnt = 0, mean = 0, m2 = 0, z = NaN, zs = [], zt = [];
    for (let i = 0; i < C.mc.length; i++) { const mc = C.mc[i], mv = C.mvrv[i]; if (!(mc > 0)) continue; cnt++; const d = mc - mean; mean += d / cnt; m2 += d * (mc - mean); if (cnt < 365 || !(mv > 0)) continue; z = (mc - mc / mv) / Math.sqrt(m2 / (cnt - 1)); zs.push(z); zt.push(C.t[i]); }
    if (!fin(z)) return null;
    const btc = D.A === 'BTC', s = btc ? (z < 0 ? 2 : z < 1.5 ? 1 : z > 7 ? -2 : z > 5 ? -1 : 0) : (z < 0 ? 2 : z < 1 ? 1 : z > 4 ? -2 : z > 3 ? -1 : 0);
    const txt = s > 0 ? L(`MVRV Z-Score ${z.toFixed(2)}: שווי השוק קרוב לבסיס העלות של המחזיקים${z < 0 ? ' ואף מתחתיו' : ''}. היסטורית אזור צבירה ולא אזור שיא.`, `MVRV Z-Score ${z.toFixed(2)}: market value is close to holders' cost basis${z < 0 ? ', even below it' : ''}. Historically an accumulation zone, not a top.`)
      : s < 0 ? L(`MVRV Z-Score ${z.toFixed(2)}: השוק מתומחר הרבה מעל בסיס העלות. היסטורית אזור שיאים.`, `MVRV Z-Score ${z.toFixed(2)}: the market is priced far above cost basis. Historically a top zone.`)
      : L(`MVRV Z-Score ${z.toFixed(2)}: הערכת שווי באמצע הטווח, לא זולה ולא יקרה.`, `MVRV Z-Score ${z.toFixed(2)}: mid-range valuation, neither cheap nor expensive.`);
    D.zHist = { t: zt, z: zs };
    return S({ id: 'mvrvz', grp: 'on', name: L('MVRV Z-Score', 'MVRV Z-Score'), val: z.toFixed(2), s, w, txt, spark: zs.slice(-365).filter((_, i) => i % 3 === 0), sparkRef: [0], link: btc ? 'mvrvz' : null });
  }
  function sigNupl(D, w) {
    const C = D.cm; if (!C) return null; const mv = lastF(C.mvrv), nu = 1 - 1 / mv;
    const s = nu < 0 ? 2 : nu < 0.25 ? 1 : nu > 0.75 ? -2 : nu > 0.6 ? -1 : 0;
    const zone = nu < 0 ? L('כניעה (Capitulation)', 'capitulation') : nu < 0.25 ? L('תקווה/פחד', 'hope/fear') : nu < 0.5 ? L('אופטימיות', 'optimism') : nu < 0.75 ? L('אמונה', 'belief') : L('אופוריה', 'euphoria');
    const txt = L(`NUPL ${nu.toFixed(2)}: שלב ${zone[0]}. ${nu < 0 ? 'המחזיק הממוצע בהפסד, וזה קרה רק בתחתיות מחזור.' : nu > 0.6 ? 'רוב המחזיקים ברווח גדול, יש תמריץ למימוש.' : 'הרווח הלא ממומש של השוק מתון.'}`, `NUPL ${nu.toFixed(2)}: the ${zone[1]} phase. ${nu < 0 ? 'The average holder is at a loss, which happened only at cycle bottoms.' : nu > 0.6 ? 'Most holders sit on large profits, an incentive to sell.' : 'The market\'s unrealized profit is moderate.'}`);
    return S({ id: 'nupl', grp: 'on', name: L('NUPL (רווח/הפסד לא ממומש)', 'NUPL (net unrealized P/L)'), val: nu.toFixed(2), s, w, txt, spark: C.mvrv.slice(-365).filter((_, i) => i % 3 === 0).map((m) => 1 - 1 / m), sparkRef: [0], link: D.A === 'BTC' ? 'nupl' : null });
  }
  function sigCycle(w) {
    const H = Date.parse('2024-04-20') / 1000, m = (Date.now() / 1000 - H) / (30.44 * DAY);
    let s, ph;
    if (m < 12) { s = 1; ph = L('שנה ראשונה אחרי ההאלווינג: שלב ההתרחבות של המחזור.', 'First year after the halving: the expansion phase of the cycle.'); }
    else if (m < 16) { s = 1; ph = L('שלב מאוחר של שוק שורי.', 'Late bull-market phase.'); }
    else if (m < 20) { s = -1; ph = L('אזור השיאים ההיסטורי (16–18 חודשים אחרי ההאלווינג).', 'The historical top zone (16–18 months after the halving).'); }
    else if (m < 26) { s = -1; ph = L('שלב השוק הדובי ההיסטורי.', 'The historical bear-market phase.'); }
    else if (m < 34) { s = 1; ph = L('אזור התחתיות ההיסטורי: התחתיות של 2015, 2018 ו-2022 היו 26–30 חודשים אחרי ההאלווינג.', 'The historical bottom zone: the 2015, 2018 and 2022 bottoms came 26–30 months after the halving.'); }
    else { s = 1; ph = L('שלב צבירה לקראת ההאלווינג הבא.', 'Accumulation ahead of the next halving.'); }
    return S({ id: 'cycle', grp: 'on', name: L('מיקום במחזור ההאלווינג', 'Halving-cycle position'), val: m.toFixed(1) + (lang() === 'he' ? ' ח׳' : ' mo'), s, w, txt: L(`${m.toFixed(1)} חודשים מההאלווינג של אפריל 2024. ${ph[0]}`, `${m.toFixed(1)} months since the April 2024 halving. ${ph[1]}`), link: 'halvingprog' });
  }
  function sigM2(D, w) {
    const g = globalM2(D.m2); if (!g || !fin(g.now) || !fin(g.m3)) return null;
    const c3 = g.now / g.m3 - 1, cy = g.now / g.y1 - 1, mo = new Date(g.last * 1000).toISOString().slice(0, 7);
    const s = c3 > 0.03 ? 2 : c3 > 0.008 ? 1 : c3 < -0.02 ? -2 : c3 < -0.008 ? -1 : 0;
    const txt = s > 0 ? L(`ה-M2 הגלובלי (ארה״ב, גוש האירו, סין, יפן ובריטניה בדולרים) עלה ${pct(c3)} ב-3 חודשים (${pct(cy)} בשנה, נכון ל-${mo}). נזילות עולה תמכה היסטורית בביטקוין, בפיגור של כמה חודשים.`, `Global M2 (US, euro area, China, Japan and UK in USD) rose ${pct(c3)} in 3 months (${pct(cy)} YoY, as of ${mo}). Rising liquidity has historically supported bitcoin with a lag of a few months.`)
      : s < 0 ? L(`ה-M2 הגלובלי ירד ${pct(c3)} ב-3 חודשים (נכון ל-${mo}): הנזילות מתכווצת, רוח נגדית לנכסי סיכון.`, `Global M2 fell ${pct(c3)} in 3 months (as of ${mo}): liquidity is contracting, a headwind for risk assets.`)
      : L(`ה-M2 הגלובלי כמעט לא השתנה ב-3 חודשים (${pct(c3)}, נכון ל-${mo}).`, `Global M2 barely changed in 3 months (${pct(c3)}, as of ${mo}).`);
    return S({ id: 'm2', grp: 'on', name: L('M2 גלובלי (3 חודשים)', 'Global M2 (3 months)'), val: pct(c3), s, w, txt, link: 'gliq', note: L('נתון חודשי, מתפרסם באיחור של כחודש.', 'Monthly data, published about a month late.') });
  }
  function sigDxy(D, w) {
    const x = D.dxy; if (!x) return null; const a = x[x.length - 1][1], b = valAt(x, x[x.length - 1][0] - 91 * DAY), ch = a / b - 1;
    const s = ch < -0.04 ? 2 : ch < -0.015 ? 1 : ch > 0.04 ? -2 : ch > 0.015 ? -1 : 0;
    const txt = s > 0 ? L(`מדד הדולר (DXY) ירד ${pct(ch)} ב-3 חודשים (${a.toFixed(1)}): דולר חלש היסטורית טוב לביטקוין.`, `The dollar index (DXY) fell ${pct(ch)} in 3 months (${a.toFixed(1)}): a weak dollar has historically been good for bitcoin.`)
      : s < 0 ? L(`מדד הדולר (DXY) עלה ${pct(ch)} ב-3 חודשים (${a.toFixed(1)}): דולר חזק הוא רוח נגדית לקריפטו.`, `The dollar index (DXY) rose ${pct(ch)} in 3 months (${a.toFixed(1)}): a strong dollar is a headwind for crypto.`)
      : L(`מדד הדולר (DXY) ${a.toFixed(1)}, ${pct(ch)} ב-3 חודשים: ללא כיוון חזק.`, `Dollar index (DXY) ${a.toFixed(1)}, ${pct(ch)} in 3 months: no strong direction.`);
    return S({ id: 'dxy', grp: 'on', name: L('מדד הדולר DXY (3 חודשים)', 'Dollar index DXY (3 months)'), val: a.toFixed(1), s, w, txt, spark: x.slice(-90).map((q) => q[1]), link: 'dxy' });
  }

  // ---------- Benjamin Cowen's indicators (2026-12-08): risk metric, on-chain floors, capitulation volume — BTC only ----------
  const usd0 = (v) => '$' + Math.round(v).toLocaleString('en-US');
  function sigRiskSum(D, w) {
    const r = D.riskSum; if (D.A !== 'BTC' || !r || !r.length) return null; const v = r[r.length - 1][1];
    const s = v < 0.2 ? 2 : v < 0.35 ? 1 : v > 0.8 ? -2 : v > 0.65 ? -1 : 0;
    const txt = s > 0 ? L(`מדד הסיכון המשוקלל ${v.toFixed(2)} (סקלה 0–1): אזור סיכון נמוך. בשיטה של בנג'מין כהן זה אזור לקנייה הדרגתית (DCA), לא למכירה.`, `Summary risk ${v.toFixed(2)} (0–1 scale): a low-risk zone. In Benjamin Cowen's approach, a zone for gradual buying (DCA), not selling.`)
      : s < 0 ? L(`מדד הסיכון המשוקלל ${v.toFixed(2)}: אזור סיכון גבוה. בשיטה של כהן זה אזור למכירה הדרגתית.`, `Summary risk ${v.toFixed(2)}: a high-risk zone. In Cowen's approach, a zone for gradual selling.`)
      : L(`מדד הסיכון המשוקלל ${v.toFixed(2)}: אמצע הטווח.`, `Summary risk ${v.toFixed(2)}: mid-range.`);
    return S({ id: 'risksum', grp: 'on', name: L('מדד הסיכון המשוקלל (Summary Risk)', 'Summary risk'), val: v.toFixed(2), s, w, txt, spark: r.slice(-365).filter((_, i) => i % 3 === 0).map((q) => q[1]), sparkRef: [0.35, 0.65], link: 'risk' });
  }
  function sigFloors(D, w) {
    const C = D.cm, O = D.ocBg; if (D.A !== 'BTC' || !C || !O || !O.term) return null;
    const p = D.kw[D.kw.length - 1].c, rp = lastF(C.px) / lastF(C.mvrv), te = lastF(O.term), tmm = lastF(O.tmm || []), bal = rp - te / 21;
    if (!fin(rp) || !fin(te)) return null;
    const s = p < rp ? 2 : fin(tmm) && p < tmm ? 1 : p > te * 0.85 ? -2 : 0;
    const lv = L(`מאוזן ${usd0(bal)}, ממומש ${usd0(rp)}, ממוצע השוק ${fin(tmm) ? usd0(tmm) : '—'}, טרמינלי ${usd0(te)}`, `balanced ${usd0(bal)}, realized ${usd0(rp)}, market mean ${fin(tmm) ? usd0(tmm) : '—'}, terminal ${usd0(te)}`);
    const txt = p < bal ? L(`המחיר (${usd0(p)}) מתחת למחיר המאוזן: אזור התחתיות העמוק ביותר בהיסטוריה (${lv[0]}).`, `Price (${usd0(p)}) is below the balanced price: the deepest bottom zone in history (${lv[1]}).`)
      : p < rp ? L(`המחיר (${usd0(p)}) בין המחיר המאוזן לממומש: "תהליך התחתית" של כהן, שבו נקבעו שפלי 2015, 2018 ו-2022 (${lv[0]}).`, `Price (${usd0(p)}) is between the balanced and realized prices: Cowen's "bottoming process", where the 2015, 2018 and 2022 lows formed (${lv[1]}).`)
      : s === 1 ? L(`המחיר מעל הממומש אבל מתחת לממוצע האמיתי של השוק: התאוששות מוקדמת (${lv[0]}).`, `Price is above realized but below the True Market Mean: an early recovery (${lv[1]}).`)
      : s < 0 ? L(`המחיר קרוב למחיר הטרמינלי, התקרה שסימנה שיאי מחזור (${lv[0]}).`, `Price is near the terminal price, the ceiling that marked cycle tops (${lv[1]}).`)
      : L(`המחיר מעל הממוצע האמיתי של השוק: מגמה בריאה (${lv[0]}).`, `Price is above the True Market Mean: a healthy trend (${lv[1]}).`);
    return S({ id: 'floors', grp: 'on', name: L('רצפות ותקרות מחיר (Balanced / Realized / Terminal)', 'Price floors and ceilings'), val: usd0(rp), s, w, txt, link: 'floors' });
  }
  function sigCapVol(D, w) {
    const v = D.tvol; if (D.A !== 'BTC' || !v || v.length < 400) return null;
    const ws = (end) => { let a = 0; for (let k = end - 6; k <= end; k++) a += v[k][1]; return a; };
    const n = v.length - 1, past = []; for (let j = n - 365; j < n; j += 7) past.push(ws(j)); past.sort((a, b) => a - b);
    const med = past[past.length >> 1], m = ws(n) / med, p0 = D.k1[D.k1.length - 8], p1 = D.k1[D.k1.length - 1], ch = p0 ? p1.c / p0.c - 1 : NaN;
    const cap = m >= 2 && ch < 0, s = cap ? 1 : 0;
    const txt = cap ? L(`נפח המסחר בשבוע האחרון פי ${m.toFixed(1)} מהרגיל ביחד עם ירידה של ${pct(ch)}: כניעה בנפח גבוה. לפי כהן, תחתיות מקומיות נוטות להיווצר סביב קרשנדו כזה של נפח.`, `Volume this week is ${m.toFixed(1)}× normal with a ${pct(ch)} fall: high-volume capitulation. Per Cowen, local lows tend to form around such a volume crescendo.`)
      : m < 0.8 ? L(`נפח המסחר נמוך (פי ${m.toFixed(1)} מהרגיל): אדישות, שאופיינית לבסיס שאחרי תחתית.`, `Volume is low (${m.toFixed(1)}× normal): apathy, typical of the base after a low.`)
      : L(`נפח המסחר בשבוע האחרון פי ${m.toFixed(1)} מהרגיל: אין כניעה.`, `Volume this week is ${m.toFixed(1)}× normal: no capitulation.`);
    return S({ id: 'capvol', grp: 'on', name: L('נפח כניעה (Capitulation Volume)', 'Capitulation volume'), val: '×' + m.toFixed(2), s, w, txt, link: 'capvol' });
  }
  // ---------- Benjamin Cowen's most important indicators (research of his summaries, 2026-12-08) — live board + conclusions for 4H / daily / weekly (BTC) ----------
  // each check: hz = long | mid | short; met: true (his bottom condition holds) / false / null (information only or no data)
  function cowenBoard(D) {
    if (D.A !== 'BTC') return null;
    const he = lang() === 'he', W = (a, b) => (he ? a : b), out = [], add = (o) => out.push(o);
    const p = D.k1[D.k1.length - 1].c, C = D.cm, O = D.ocBg || {}, lastOf = (a) => { if (!a) return NaN; for (let i = a.length - 1; i >= 0; i--) if (fin(a[i])) return a[i]; return NaN; };
    // long term
    const ro = D.riskOn && D.riskOn.length ? D.riskOn[D.riskOn.length - 1][1] : NaN, ro30 = D.riskOn ? Math.min(...D.riskOn.slice(-30).map((q) => q[1])) : NaN;
    add({ hz: 'long', id: 'ronchain', name: W("סיכון און-צ'יין היסטורי", 'On-chain historical risk'), th: W('מתחת ל-0.10 = אזור תחתית מחזור (שהייה של 3–10 חודשים). חזרה מעל 0.10 = סוף תהליך התחתית.', 'Below 0.10 = cycle-bottom zone (3–10 months there). Back above 0.10 = end of the bottoming process.'),
      now: fin(ro) ? ro.toFixed(2) : '—', met: fin(ro) ? ro < 0.1 : null, link: 'riskonchain', extra: fin(ro) && ro >= 0.1 && ro30 < 0.1 ? W('חזר מעל 0.10 בחודש האחרון.', 'Back above 0.10 within the last month.') : '' });
    const rs = D.riskSum && D.riskSum.length ? D.riskSum[D.riskSum.length - 1][1] : NaN;
    const step = !fin(rs) ? '' : rs < 0.2 ? W('מתחת ל-0.20: שלב הקנייה הגדול ביותר בשיטה שלו.', 'Below 0.20: the biggest buying step in his method.') : rs < 0.25 ? W('0.20–0.25: הגדלת קנייה.', '0.20–0.25: larger buys.') : rs < 0.3 ? W('0.25–0.30: הגדלת קנייה.', '0.25–0.30: larger buys.') : rs < 0.4 ? W('0.30–0.40: צבירה רגילה.', '0.30–0.40: regular accumulation.') : rs < 0.5 ? W('0.40–0.50: קנייה קטנה.', '0.40–0.50: small buys.') : rs < 0.6 ? W('0.50–0.60: אזור אפור, לא עושים כלום.', '0.50–0.60: grey zone, do nothing.') : W('מעל 0.60: מכירה הדרגתית.', 'Above 0.60: gradual selling.');
    add({ hz: 'long', id: 'risksum', name: W('מדד הסיכון המשוקלל', 'Summary risk'), th: W('מתחת ל-0.4 = צבירה (DCA), מגדילים ב-0.3, 0.25, 0.20; 0.5–0.6 = אזור אפור; מעל 0.6 = מכירה הדרגתית.', 'Below 0.4 = accumulate (DCA), bigger at 0.3, 0.25, 0.20; 0.5–0.6 = grey zone; above 0.6 = sell gradually.'),
      now: fin(rs) ? rs.toFixed(2) : '—', met: fin(rs) ? rs < 0.4 : null, link: 'risk', extra: step });
    let rp = NaN; if (C && C.px && C.mvrv) rp = lastOf(C.px) / lastOf(C.mvrv);
    const te = lastOf(O.term), bal = fin(rp) && fin(te) ? rp - te / 21 : NaN;
    add({ hz: 'long', id: 'floors', name: W('מחיר ממומש ומחיר מאוזן', 'Realized and balanced price'), th: W('תחתיות 2015, 2018 ו-2022 נקבעו אחרי ירידה מתחת לממומש, בדרך למאוזן.', 'The 2015, 2018 and 2022 lows came after a fall below realized, on the way to balanced.'),
      now: W('מחיר ', 'Price ') + usd(p) + W(' · ממומש ', ' · realized ') + usd(rp) + W(' · מאוזן ', ' · balanced ') + usd(bal), met: fin(rp) ? p < rp : null, link: 'floors', extra: fin(bal) && p < bal ? W('המחיר מתחת למאוזן: אזור התחתיות העמוק ביותר.', 'Price below balanced: the deepest bottom zone.') : '' });
    const dt = new Date(), yr = dt.getUTCFullYear(), q = Math.floor(dt.getUTCMonth() / 3) + 1, mid = yr % 4 === 2;
    add({ hz: 'long', id: 'cycle', name: W('מחזור 4 השנים: הרבעון הרביעי של שנת האמצע', '4-year cycle: Q4 of the midterm year'), th: W('ב-2014, 2018 ו-2022 התחתית נקבעה ברבעון הרביעי של שנת האמצע, והרבעון הראשון אחריו היה חיובי.', 'In 2014, 2018 and 2022 the low came in Q4 of the midterm year, and the next Q1 was positive.'),
      now: 'Q' + q + ' ' + yr + (mid ? W(' (שנת אמצע)', ' (midterm year)') : ''), met: mid && q === 4, link: 'quarters' });
    const g = globalM2(D.m2), c3 = g && fin(g.now) && fin(g.m3) ? g.now / g.m3 - 1 : NaN;
    add({ hz: 'long', id: 'liq', name: W('נזילות גלובלית (M2) והפד', 'Global liquidity (M2) and the Fed'), th: W('שוק שורי חדש צריך שיפור בנזילות. בלי זה, גם אחרי התחתית צפוי בסיס ארוך.', 'A new bull market needs improving liquidity. Without it, even after the low a long base is likely.'),
      now: fin(c3) ? 'M2 ' + pct(c3) + W(' ב-3 חודשים', ' in 3 months') : '—', met: fin(c3) ? c3 > 0.008 : null, link: 'gliq' });
    // medium term
    add({ hz: 'mid', id: 'whale', name: W('מדד פעילות הלווייתנים', 'Whale Activity Score'), th: W('תחתיות מחזור היו כשהמדד הגיע ל-0.85–0.90.', 'Cycle lows came when it reached 0.85–0.90.'), now: W('אין מקור חינמי עדיין (אצל כהן 0.72 ב-5.12)', 'No free source yet (0.72 at Cowen on 5.12)'), met: null, link: '' });
    let capWeek = false, capMax = NaN, capW = -1;
    const v = D.tvol;
    if (v && v.length > 420) { const ws = (e) => { let s = 0; for (let k = e - 6; k <= e; k++) s += v[k][1]; return s; }, n = v.length - 1;
      const past = []; for (let j = n - 365; j < n; j += 7) past.push(ws(j)); past.sort((a, b) => a - b); const med = past[past.length >> 1];
      for (let w = 0; w < 6; w++) { const e = n - w * 7, m = ws(e) / med, c1 = D.k1[D.k1.length - 1 - w * 7], c0 = D.k1[D.k1.length - 8 - w * 7]; if (!fin(capMax) || m > capMax) capMax = m; if (c1 && c0 && m >= 2 && c1.c < c0.c) { capWeek = true; if (capW < 0) capW = w; } } }
    add({ hz: 'mid', id: 'capvol', name: W('כניעה בנפח גבוה', 'High-volume capitulation'), th: W('"תנאי הכרחי" לתחתית: שבוע עם נפח חריג (פי 2 ומעלה) ביחד עם ירידה.', 'A "necessary condition" for a low: a week of unusual volume (2×+) together with a fall.'),
      now: fin(capMax) ? W('שיא 6 שבועות: פי ', '6-week peak: ') + capMax.toFixed(1) + W('', '×') : '—', met: fin(capMax) ? capWeek : null, link: 'capvol' });
    const rl = (O.rl || []).map((x) => (fin(x) ? Math.abs(x) : NaN)), m7 = rl.map((_, i) => { if (i < 6) return NaN; let s = 0, k = 0; for (let j = i - 6; j <= i; j++) if (fin(rl[j])) { s += rl[j]; k++; } return k >= 4 ? s / k : NaN; });
    let rlMult = NaN, rlAgo = -1, rlMed = NaN; if (m7.length > 400) { const yr7 = m7.slice(-365).filter(fin).sort((a, b) => a - b), med = yr7[yr7.length >> 1]; rlMed = med; const l30 = m7.slice(-30); rlMult = Math.max(...l30.filter(fin)) / med; for (let i = l30.length - 1; i >= 0; i--) if (fin(l30[i]) && l30[i] / med >= 3) { rlAgo = l30.length - 1 - i; break; } }
    add({ hz: 'mid', id: 'rloss', name: W('גל הפסד ממומש', 'Realized-loss wave'), th: W('מחזיקים שנשברים ומוכרים בהפסד: פי 3 ומעלה מהרגיל = כניעה.', 'Holders breaking and selling at a loss: 3× normal or more = capitulation.'),
      now: fin(rlMult) ? W('שיא 30 יום: פי ', '30-day peak: ') + rlMult.toFixed(1) + W('', '×') : '—', met: fin(rlMult) ? rlMult >= 3 : null, link: 'rloss' });
    const ef = (O.etff || []).filter(fin), e5 = ef.slice(-5).reduce((a, b) => a + b, 0), e21 = ef.slice(-21).reduce((a, b) => a + b, 0);
    add({ hz: 'mid', id: 'etf', name: W('תנועות כסף בקרנות ה-ETF', 'Spot ETF flows'), th: W('יציאות מתמשכות = המוסדיים מוכרים. מעבר לכניסות = מיצוי המוכרים.', 'Sustained outflows = institutions selling. A switch to inflows = sellers exhausted.'),
      now: ef.length ? W('שבוע ', 'Week ') + Math.round(e5).toLocaleString('en-US') + W(' · חודש ', ' · month ') + Math.round(e21).toLocaleString('en-US') + ' BTC' : '—', met: ef.length ? e5 > 0 : null, link: 'etfflow' });
    const x = D.dxy, dl = x ? x[x.length - 1][1] : NaN, dmax = x ? Math.max(...x.slice(-90).map((r) => r[1])) : NaN;
    add({ hz: 'mid', id: 'dxy', name: W('מדד הדולר (DXY)', 'Dollar index (DXY)'), th: W('התנגדות ב-105–106. היפוך מטה משם (ירידה של 2% מהשיא) = הקלה לביטקוין, כמו ב-2018 וב-2022.', 'Resistance at 105–106. A turn down from there (2% off the high) = relief for bitcoin, as in 2018 and 2022.'),
      now: fin(dl) ? dl.toFixed(1) + W(' · שיא 3 חודשים ', ' · 3-month high ') + dmax.toFixed(1) : '—', met: fin(dl) ? dmax >= 104.5 && dl < dmax * 0.98 : null, link: 'dxy' });
    const st = stableSeries(D); let sc30 = NaN; if (st && st.length > 31) sc30 = st[st.length - 1][1] / st[st.length - 31][1] - 1;
    add({ hz: 'mid', id: 'stables', name: W('שווי הסטייבלקוינים', 'Stablecoin market cap'), th: W('"אבקת שריפה" לקנייה. חזרה לעלייה = נזילות חוזרת לקריפטו.', 'Dry powder for buying. Rising again = liquidity coming back to crypto.'),
      now: fin(sc30) ? pct(sc30) + W(' ב-30 יום', ' in 30 days') : '—', met: fin(sc30) ? sc30 > 0 : null, link: 'tetheryoy' });
    const gold = D.gold && D.gold.length ? D.gold[D.gold.length - 1][1] : NaN, bg = p / gold;
    add({ hz: 'mid', id: 'btcgold', name: W('יחס ביטקוין/זהב', 'BTC/Gold ratio'), th: W('סביב 10 = אזור תחתית לפי כהן. הזהב נוטה לסמן תחתית לפני ביטקוין.', 'Around 10 = bottom zone per Cowen. Gold tends to mark the low before bitcoin.'),
      now: fin(bg) ? bg.toFixed(1) + W(' (10 = ', ' (10 = ') + usd(gold * 10) + ')' : '—', met: fin(bg) ? bg <= 10.5 : null, link: 'btcgold' });
    const br = D.breadth && D.breadth.series ? D.breadth.series[D.breadth.series.length - 1][1] : NaN, dom = domSeries(D), dl0 = dom ? dom[dom.length - 1][1] : NaN;
    add({ hz: 'mid', id: 'dom', name: W('דומיננטיות ורוחב שוק', 'Dominance and market breadth'), th: W('כל עוד הנזילות הדוקה הדומיננטיות עולה ואין עונת אלטים. רוחב מתחת ל-20% = מכירת יתר.', 'While liquidity is tight dominance rises and there is no altseason. Breadth below 20% = oversold.'),
      now: (fin(dl0) ? W('דומיננטיות ', 'Dominance ') + dl0.toFixed(1) + '%' : '') + (fin(br) ? W(' · רוחב ', ' · breadth ') + Math.round(br) + '%' : ''), met: fin(br) ? br <= 20 : null, link: 'breadth' });
    // short term (risk management, information)
    const kw = D.kw.map((k) => k.c), w200 = lastF(sma(kw, 200)), wc = kw[kw.length - 2];
    add({ hz: 'short', id: 'wclose', name: W('סגירות שבועיות מול רמות מפתח', 'Weekly closes vs key levels'), th: W('סגירה מתחת ל-$60K = תרחיש הכניעה. חזרה מעל ממוצע 200 השבועות = אישור ראשון לסיום השוק הדובי.', 'A close below $60K = the capitulation scenario. Back above the 200-week average = first confirmation the bear market is over.'),
      now: W('סגירה אחרונה ', 'Last close ') + usd(wc) + W(' · ממוצע 200 שבועות ', ' · 200-week ') + usd(w200), met: null, link: 'wma200' });
    const fg = D.fng && D.fng.length ? D.fng[D.fng.length - 1][1] : NaN;
    add({ hz: 'short', id: 'fng', name: W('פחד ותאוות בצע', 'Fear & Greed'), th: W('תחתיות נבנות על פחד ואדישות. פחד קיצוני (מתחת ל-25) ביחד עם כניעה = אזור קנייה.', 'Lows form on fear and apathy. Extreme fear (below 25) with capitulation = a buying zone.'), now: fin(fg) ? String(Math.round(fg)) : '—', met: null, link: 'fng' });
    // why each check is "yes" / "not yet", what would flip it, and what the flip would MEAN (stance change + direction) — Moshe 2026-12-08
    // format: three lines — now / what flips it / what the change means (↑ = good for bitcoin, ↓ = bad, ↔ = neutral)
    const dd = (n) => (he ? n + ' ימים' : n + ' days'), P3 = (a, b, c) => a + '\n' + b + '\n' + c, pp = (x) => Math.abs(x * 100).toFixed(1) + '%';
    const NOW = W('עכשיו: ', 'Now: '), FLIP = W('מה יהפוך את זה: ', 'What flips it: '), MEAN = W('מה המשמעות של השינוי: ', 'What the change means: ');
    const WHY = {
      ronchain: () => (ro < 0.1
        ? P3(NOW + W(`כן. הסיכון ${ro.toFixed(2)}, מתחת ל-0.10: אזור תחתית מחזור.`, `Yes. Risk ${ro.toFixed(2)}, below 0.10: a cycle-bottom zone.`), FLIP + W('עלייה מעל 0.10.', 'a rise above 0.10.'),
          MEAN + W('↑ חיובי. השינוי יעביר את העמדה מ"צבירה בתחתית" ל"תחילת התאוששות": המחיר עולה מהר יותר מבסיס העלות של המחזיקים, וזה קרה היסטורית 3–10 חודשים אחרי הכניסה מתחת ל-0.10. הכיוון הצפוי אז: עלייה הדרגתית, אבל ההזדמנות הזולה ביותר נגמרת.', '↑ Positive. The stance moves from "accumulate at the bottom" to "recovery begins": price rises faster than holders\' cost basis, historically 3–10 months after dropping below 0.10. Expected direction then: a gradual rise, but the cheapest opportunity ends.'))
        : P3(NOW + W(`עוד לא. הסיכון ${fin(ro) ? ro.toFixed(2) : '—'}, מעל 0.10.`, `Not yet. Risk ${fin(ro) ? ro.toFixed(2) : '—'}, above 0.10.`), FLIP + W('ירידה מתחת ל-0.10.', 'a fall below 0.10.'),
          MEAN + W('↓ בטווח הקצר, ↑ לטווח ארוך. המחיר יורד לאזור שבו נקבעו כל תחתיות המחזור: העמדה עוברת ל"צבירה הדרגתית".', '↓ short term, ↑ long term. Price falls into the zone where every cycle low formed: the stance becomes "accumulate gradually".'))),
      risksum: () => (rs < 0.4
        ? P3(NOW + W(`כן. מדד הסיכון ${rs.toFixed(2)}, מתחת ל-0.4: אזור צבירה.`, `Yes. Summary risk ${rs.toFixed(2)}, below 0.4: accumulation zone.`), FLIP + W('עלייה מעל 0.4.', 'a rise above 0.4.'),
          MEAN + W('↑ חיובי למי שכבר צבר: המחיר עלה מהאזור הזול. העמדה משתנה מ"לקנות" ל"לקנות פחות" (0.4–0.5), "לא לעשות כלום" (0.5–0.6), ומעל 0.6 "למכור בהדרגה". ירידה נוספת (0.3, 0.25, 0.20) היא ההפך: המחיר זול יותר, וכהן מגדיל קנייה בכל מדרגה.', '↑ Positive for those who accumulated: price rose out of the cheap zone. The stance goes from "buy" to "buy less" (0.4–0.5), "do nothing" (0.5–0.6) and "sell gradually" above 0.6. A further fall (0.3, 0.25, 0.20) is the opposite: cheaper, and Cowen buys more at each step.'))
        : P3(NOW + W(`עוד לא. מדד הסיכון ${fin(rs) ? rs.toFixed(2) : '—'}.`, `Not yet. Summary risk ${fin(rs) ? rs.toFixed(2) : '—'}.`), FLIP + W('ירידה מתחת ל-0.4.', 'a fall below 0.4.'),
          MEAN + W('↓ בטווח הקצר (המחיר יורד), ↑ לטווח ארוך: העמדה עוברת ל"צבירה הדרגתית".', '↓ short term (price falls), ↑ long term: the stance becomes "accumulate gradually".'))),
      floors: () => (p < rp
        ? P3(NOW + W(`כן. המחיר ${usd(p)} מתחת למחיר הממומש ${usd(rp)}: השוק כולו בהפסד ממוצע.`, `Yes. Price ${usd(p)} is below the realized price ${usd(rp)}: the market as a whole is at an average loss.`), FLIP + W(`חזרה מעל ${usd(rp)} (עלייה של ${pp(rp / p - 1)}).`, `getting back above ${usd(rp)} (a ${pp(rp / p - 1)} rise).`),
          MEAN + W(`↑ חיובי. המחזיק הממוצע חוזר לרווח, הלחץ למכור בהפסד נעלם, ו"תהליך התחתית" מסתיים. בשפלי 2015, 2018 ו-2022 החזרה מעל הממומש סימנה את תחילת המגמה העולה. הכיוון: למעלה. לעומת זאת ירידה מתחת למאוזן (${usd(bal)}) היא עוד "כן": כאב נוסף בטווח הקצר, אבל אזור התחתיות העמוק ביותר.`, `↑ Positive. The average holder is back in profit, the pressure to sell at a loss fades, and the "bottoming process" ends. At the 2015, 2018 and 2022 lows, getting back above realized marked the start of the uptrend. Direction: up. A fall below balanced (${usd(bal)}) instead is still "yes": more short-term pain, but the deepest bottom zone.`))
        : P3(NOW + W(`עוד לא. המחיר ${usd(p)} מעל המחיר הממומש ${usd(rp)}.`, `Not yet. Price ${usd(p)} is above realized ${usd(rp)}.`), FLIP + W(`ירידה מתחת ל-${usd(rp)} (${pp(rp / p - 1)}).`, `a fall below ${usd(rp)} (${pp(rp / p - 1)}).`),
          MEAN + W('↓ בטווח הקצר: השוק בהפסד ממוצע ומתחילה כניעה. ↑ לטווח ארוך: זה האזור שבו נקבעו תחתיות המחזור.', '↓ short term: the market at an average loss, capitulation begins. ↑ long term: where cycle lows formed.'))),
      cycle: () => (mid && q === 4
        ? P3(NOW + W(`כן. אנחנו ברבעון הרביעי של שנת האמצע (${yr}).`, `Yes. We are in Q4 of the midterm year (${yr}).`), FLIP + W(`התאריך: 1 בינואר ${yr + 1}.`, `the date: 1 January ${yr + 1}.`),
          MEAN + W('↑ לפי הדפוס חיובי. אחרי Q4 של שנות האמצע 2014, 2018 ו-2022 הרבעון הראשון היה חיובי ומשם התחילה השנה שלפני ההאלווינג. העמדה עוברת מ"חלון התחתית" ל"תחילת התאוששות". אבל אם התחתית לא נקבעה עד אז, ייתכן שהמחזור הנוכחי שונה.', '↑ Positive per the pattern. After Q4 of the 2014, 2018 and 2022 midterm years the next Q1 was positive, starting the pre-halving year. The stance moves from "the bottom window" to "recovery begins". If no low has formed by then, this cycle may differ.'))
        : P3(NOW + W('עוד לא: זה לא הרבעון הרביעי של שנת אמצע.', 'Not yet: this is not Q4 of a midterm year.'), FLIP + W(`אוקטובר ${yr + ((2 - yr % 4) + 4) % 4}.`, `October ${yr + ((2 - yr % 4) + 4) % 4}.`),
          MEAN + W('↔ תזמון בלבד: חלון הזמן שבו היסטורית נקבעה התחתית.', '↔ Timing only: the window when the low historically formed.'))),
      liq: () => (c3 > 0.008
        ? P3(NOW + W(`כן. ה-M2 הגלובלי עלה ${pct(c3)} ב-3 חודשים: נזילות מתרחבת.`, `Yes. Global M2 rose ${pct(c3)} in 3 months: liquidity is expanding.`), FLIP + W('צמיחה מתחת ל-‎+0.8% ב-3 חודשים.', 'growth under +0.8% in 3 months.'),
          MEAN + W('↓ שלילי. נזילות שמפסיקה לגדול היא רוח נגדית לכל נכסי הסיכון. העמדה עוברת מ"יש דלק לעלייה" ל"צפוי בסיס ארוך ודשדוש". שים לב: כהן עצמו כבר רואה נזילות הדוקה (מדד הנזילות שלו כ-0.9), כך שהשורה הזו הכי פחות ודאית. הנתון חודשי ומתעדכן באיחור.', '↓ Negative. Liquidity that stops growing is a headwind for all risk assets. The stance moves from "fuel for a rally" to "a long base and chop likely". Note: Cowen himself already sees tight liquidity (his liquidity risk ~0.9), so this row is the least certain. Monthly data, published late.'))
        : P3(NOW + W(`עוד לא. ה-M2 הגלובלי השתנה ${pct(c3)} ב-3 חודשים.`, `Not yet. Global M2 changed ${pct(c3)} in 3 months.`), FLIP + W('צמיחה מעל ‎+0.8% ב-3 חודשים.', 'growth above +0.8% in 3 months.'),
          MEAN + W('↑ חיובי: לפי כהן בלי שיפור בנזילות אין שוק שורי חדש. שיפור כזה מעביר את העמדה מ"בסיס ארוך" ל"תנאים לעלייה".', '↑ Positive: per Cowen there is no new bull market without improving liquidity. It moves the stance from "a long base" to "conditions for a rally".'))),
      whale: () => P3(NOW + W('אין מקור חינמי (הנתון של CryptoQuant בתשלום), ולכן לא נספר.', 'No free source (CryptoQuant\'s data is paid), so it is not counted.'), FLIP + W('מדד של 0.85–0.90.', 'a score of 0.85–0.90.'),
        MEAN + W('↑ לטווח ארוך: הלווייתנים שולחים לבורסות בכניעה האחרונה, ובתחתיות 2018 ו-2022 זה סימן את סוף הירידה.', '↑ Long term: whales send to exchanges in the final capitulation; at the 2018 and 2022 lows that marked the end of the decline.')),
      capvol: () => (capWeek
        ? P3(NOW + W(`כן. לפני ${capW === 0 ? 'פחות משבוע' : dd(capW * 7)} היה שבוע עם נפח פי 2 ומעלה ביחד עם ירידה.`, `Yes. ${capW === 0 ? 'Less than a week' : dd(capW * 7)} ago there was a week of 2×+ volume with a fall.`), FLIP + W(`אם לא תהיה כניעה נוספת עד ${dd(42 - capW * 7)} מהיום (החלון 6 שבועות).`, `no new capitulation within ${dd(42 - capW * 7)} (6-week window).`),
          MEAN + W('↔ ניטרלי עד חיובי. "עוד לא" אחרי כניעה פירושו שהשוק נרגע והמוכרים בפאניקה כבר יצאו. אם המחיר מחזיק מעל השפל של שבוע הכניעה, זו תחתית מקומית שעובדת. אם המחיר שובר אותו בנפח נמוך, ייתכן שתידרש כניעה נוספת.', '↔ Neutral to positive. "Not yet" after capitulation means the market calmed and the panic sellers are out. If price holds above the capitulation week\'s low, the local low is working; if it breaks it on low volume, another capitulation may be needed.'))
        : P3(NOW + W(`עוד לא. אין שבוע כניעה ב-6 השבועות האחרונים (שיא: פי ${fin(capMax) ? capMax.toFixed(1) : '—'}).`, `Not yet. No capitulation week in the last 6 (peak ${fin(capMax) ? capMax.toFixed(1) : '—'}×).`), FLIP + W('שבוע עם נפח פי 2 ומעלה ביחד עם ירידה.', 'a week of 2×+ volume with a fall.'),
          MEAN + W('↓ בטווח הקצר (ירידה חדה), ↑ לטווח בינוני: לפי כהן זה "תנאי הכרחי" לתחתית קשיחה.', '↓ short term (a sharp fall), ↑ medium term: per Cowen, a "necessary condition" for a hard low.'))),
      rloss: () => (rlMult >= 3
        ? P3(NOW + W(`כן. ${rlAgo === 0 ? 'היום' : 'לפני ' + dd(rlAgo)} ההפסד הממומש היה פי 3 ומעלה מהרגיל (שיא: פי ${rlMult.toFixed(1)}).`, `Yes. ${rlAgo === 0 ? 'Today' : dd(rlAgo) + ' ago'} realized loss was 3×+ normal (peak ${rlMult.toFixed(1)}×).`), FLIP + W(`אם לא יהיה גל נוסף עד ${dd(30 - rlAgo)} מהיום (החלון 30 יום).`, `no new wave within ${dd(30 - rlAgo)} (30-day window).`),
          MEAN + W('↑ חיובי בדרך כלל: מי שרצה למכור בהפסד כבר מכר, וההיצע הלחוץ נגמר. כך נבנות תחתיות. אם המחיר ממשיך לרדת בלי גל הפסדים, הירידה חלשה יותר ופחות מסוכנת.', '↑ Usually positive: those who wanted to sell at a loss already did, and the forced supply is gone. That is how lows form. If price keeps falling without a loss wave, the decline is weaker and less dangerous.'))
        : P3(NOW + W(`עוד לא. השיא ב-30 יום: פי ${fin(rlMult) ? rlMult.toFixed(1) : '—'}.`, `Not yet. The 30-day peak: ${fin(rlMult) ? rlMult.toFixed(1) : '—'}×.`), FLIP + W(`גל של פי 3 ומעלה (ממוצע שבועי של כ-${fin(rlMed) ? '$' + (rlMed * 3 / 1e9).toFixed(2) + 'B' : '—'} ביום).`, `a 3×+ wave (a weekly average near ${fin(rlMed) ? '$' + (rlMed * 3 / 1e9).toFixed(2) + 'B' : '—'} a day).`),
          MEAN + W('↓ בטווח הקצר (מכירות בפאניקה), ↑ לטווח בינוני: כניעה של מחזיקים היא חלק מבניית התחתית.', '↓ short term (panic selling), ↑ medium term: holder capitulation is part of building the low.'))),
      etf: () => (e5 > 0
        ? P3(NOW + W(`כן. בשבוע האחרון נכנסו לקרנות ${Math.round(e5).toLocaleString('en-US')} BTC.`, `Yes. ${Math.round(e5).toLocaleString('en-US')} BTC flowed into the funds over the last week.`), FLIP + W('שבוע (5 ימי מסחר) שמסתכם ביציאות.', 'a week (5 trading days) adding up to outflows.'),
          MEAN + W('↓ שלילי. המוסדיים חוזרים למכור: לחץ מכירה שמאריך את התיקון. העמדה עוברת מ"הביקוש חוזר" ל"זהירות".', '↓ Negative. Institutions sell again: selling pressure that extends the correction. The stance moves from "demand is back" to "caution".'))
        : P3(NOW + W(`עוד לא. בשבוע האחרון יצאו מהקרנות ${Math.abs(Math.round(e5)).toLocaleString('en-US')} BTC.`, `Not yet. ${Math.abs(Math.round(e5)).toLocaleString('en-US')} BTC left the funds over the last week.`), FLIP + W('שבוע (5 ימי מסחר) שמסתכם בכניסות.', 'a week (5 trading days) adding up to inflows.'),
          MEAN + W('↑ חיובי. המוסדיים מפסיקים למכור ומתחילים לקנות: לפי כהן סימן למיצוי המוכרים. העמדה עוברת מ"לחץ מכירה" ל"ביקוש חוזר", והכיוון הצפוי: תמיכה למחיר ועלייה.', '↑ Positive. Institutions stop selling and start buying: per Cowen, a sign sellers are exhausted. The stance moves from "selling pressure" to "demand returning"; expected direction: support and a rise.'))),
      dxy: () => (dmax >= 104.5 && dl < dmax * 0.98
        ? P3(NOW + W(`כן. הדולר התהפך מההתנגדות: ירד מ-${dmax.toFixed(1)} ל-${dl.toFixed(1)}.`, `Yes. The dollar turned from resistance: from ${dmax.toFixed(1)} to ${dl.toFixed(1)}.`), FLIP + W(`חזרה מעל ${(dmax * 0.98).toFixed(1)}.`, `getting back above ${(dmax * 0.98).toFixed(1)}.`),
          MEAN + W('↓ שלילי. דולר שמתחזק מחדש מושך כסף מנכסי סיכון. העמדה עוברת מ"הקלה" ל"רוח נגדית".', '↓ Negative. A dollar strengthening again draws money from risk assets. The stance moves from "relief" to "headwind".'))
        : P3(NOW + W(`עוד לא. הדולר ${fin(dl) ? dl.toFixed(1) : '—'}; השיא ב-3 חודשים ${fin(dmax) ? dmax.toFixed(1) : '—'}${dmax >= 104.5 ? ' (באזור ההתנגדות)' : ''}.`, `Not yet. The dollar is ${fin(dl) ? dl.toFixed(1) : '—'}; 3-month high ${fin(dmax) ? dmax.toFixed(1) : '—'}${dmax >= 104.5 ? ' (at resistance)' : ''}.`), FLIP + (dmax >= 104.5 ? W(`ירידה מתחת ל-${(dmax * 0.98).toFixed(1)}.`, `a fall below ${(dmax * 0.98).toFixed(1)}.`) : W('הגעה לאזור 105–106 והיפוך מטה משם.', 'reaching 105–106 and turning down from there.')),
          MEAN + W('↑ חיובי. דולר שנחלש מההתנגדות היה הקלה לביטקוין בתחתיות 2018 ו-2022: כסף זורם חזרה לנכסי סיכון. העמדה עוברת מ"רוח נגדית" ל"רוח גבית".', '↑ Positive. A dollar weakening from resistance relieved bitcoin at the 2018 and 2022 lows: money flows back to risk assets. The stance moves from "headwind" to "tailwind".'))),
      stables: () => (sc30 > 0
        ? P3(NOW + W(`כן. שווי הסטייבלקוינים עלה ${pp(sc30)} ב-30 יום.`, `Yes. Stablecoin market cap rose ${pp(sc30)} in 30 days.`), FLIP + W('ירידה בשווי ב-30 יום.', 'a 30-day decline.'),
          MEAN + W('↓ שלילי. כסף יוצא מהקריפטו: פחות "אבקת שריפה" לקנייה. העמדה עוברת מ"נזילות חוזרת" ל"נזילות יוצאת".', '↓ Negative. Money leaves crypto: less dry powder for buying. The stance moves from "liquidity returning" to "liquidity leaving".'))
        : P3(NOW + W(`עוד לא. שווי הסטייבלקוינים ירד ${pp(sc30)} ב-30 יום.`, `Not yet. Stablecoin market cap fell ${pp(sc30)} in 30 days.`), FLIP + W('שינוי חיובי ב-30 יום.', 'a positive 30-day change.'),
          MEAN + W('↑ חיובי. כסף חדש נכנס לקריפטו ומחכה לקנות: דלק לעלייה. העמדה עוברת מ"נזילות יוצאת" ל"נזילות חוזרת".', '↑ Positive. New money enters crypto and waits to buy: fuel for a rally. The stance moves from "liquidity leaving" to "liquidity returning".'))),
      btcgold: () => (bg <= 10.5
        ? P3(NOW + W(`כן. היחס ${bg.toFixed(1)}, באזור 10.`, `Yes. The ratio is ${bg.toFixed(1)}, in the ~10 zone.`), FLIP + W(`עלייה מעל 10.5 (ביטקוין מעל ${usd(gold * 10.5)} אם הזהב במקום).`, `a rise above 10.5 (bitcoin above ${usd(gold * 10.5)} if gold stays).`),
          MEAN + W('↑ חיובי. ביטקוין מתחיל להתחזק מול הזהב: לפי כהן הזהב מסמן תחתית קודם, וביטקוין עוקב. העמדה עוברת מ"תחתית מול הזהב" ל"ביטקוין מוביל".', '↑ Positive. Bitcoin starts gaining on gold: per Cowen gold marks the low first and bitcoin follows. The stance moves from "bottom against gold" to "bitcoin leading".'))
        : P3(NOW + W(`עוד לא. היחס ${bg.toFixed(1)}.`, `Not yet. The ratio is ${bg.toFixed(1)}.`), FLIP + W(`יחס של 10.5 ומטה: ביטקוין בכ-${usd(gold * 10.5)} (ירידה של ${pp(gold * 10.5 / p - 1)}) אם הזהב נשאר במקום, או עלייה של הזהב.`, `a ratio of 10.5 or less: bitcoin near ${usd(gold * 10.5)} (${pp(gold * 10.5 / p - 1)} lower) if gold stays, or gold rising.`),
          MEAN + W('↓ בטווח הקצר (ביטקוין חלש מול הזהב), ↑ לטווח ארוך: זה היעד של כהן לתחתית ביטקוין מול הזהב.', '↓ short term (bitcoin weak against gold), ↑ long term: Cowen\'s target for bitcoin\'s low against gold.'))),
      dom: () => (br <= 20
        ? P3(NOW + W(`כן. רק ${Math.round(br)}% מהמטבעות הגדולים מעל הממוצע של 200 יום: מכירת יתר רחבה.`, `Yes. Only ${Math.round(br)}% of large coins are above their 200-day: broad oversold.`), FLIP + W('רוחב מעל 20%.', 'breadth above 20%.'),
          MEAN + W('↑ חיובי. יותר מטבעות חוזרים למגמת עלייה: העלייה מתחילה להתרחב מעבר לכמה מטבעות. העמדה עוברת מ"מכירת יתר" ל"התאוששות רחבה"; מעל 40% זה כבר אישור.', '↑ Positive. More coins return to uptrends: the rally starts broadening. The stance moves from "oversold" to "broad recovery"; above 40% is confirmation.'))
        : P3(NOW + W(`עוד לא. ${Math.round(br)}% מהמטבעות מעל הממוצע של 200 יום.`, `Not yet. ${Math.round(br)}% of coins are above their 200-day.`), FLIP + W('רוחב של 20% ומטה.', 'breadth at 20% or less.'),
          MEAN + W('↓ בטווח הקצר (כמעט הכל יורד), ↑ לטווח בינוני: תחתיות נבנו ברוחב נמוך מאוד.', '↓ short term (almost everything falling), ↑ medium term: lows formed at very low breadth.'))),
      wclose: () => P3(NOW + W(`שורת מידע, לא נספרת. הסגירה השבועית האחרונה ${usd(wc)}, ${wc < w200 ? 'מתחת' : 'מעל'} לממוצע 200 השבועות (${usd(w200)}).`, `Information only, not counted. Last weekly close ${usd(wc)}, ${wc < w200 ? 'below' : 'above'} the 200-week average (${usd(w200)}).`),
        FLIP + (wc < w200 ? W(`סגירה שבועית מעל ${usd(w200)} (עלייה של ${pp(w200 / wc - 1)}).`, `a weekly close above ${usd(w200)} (a ${pp(w200 / wc - 1)} rise).`) : W(`סגירה שבועית מתחת ל-${usd(w200)}.`, `a weekly close below ${usd(w200)}.`)),
        MEAN + (wc < w200 ? W('↑ חיובי מאוד. לפי כהן זה האישור הראשון שהשוק הדובי מאחורינו: העמדה עוברת מ"תהליך תחתית" ל"שוק שורי מתחיל".', '↑ Very positive. Per Cowen, the first confirmation the bear market is over: the stance moves from "bottoming" to "a bull market starting".') : W('↓ שלילי: השוק הדובי חוזר.', '↓ Negative: the bear market returns.'))),
      fng: () => P3(NOW + W(`שורת מידע, לא נספרת. המדד ${fin(fg) ? Math.round(fg) : '—'}${fg < 25 ? ': פחד קיצוני' : ''}.`, `Information only, not counted. The index is ${fin(fg) ? Math.round(fg) : '—'}${fg < 25 ? ': extreme fear' : ''}.`), FLIP + W('יציאה מפחד קיצוני (מעל 25).', 'leaving extreme fear (above 25).'),
        MEAN + W('↑ חיובי בדרך כלל: השוק מתחיל להירגע. אבל תחתיות נבנות על פחד ואדישות, כך שההזדמנות הזולה ביותר נמצאת בזמן הפחד.', '↑ Usually positive: the market starts to calm. But lows form on fear and apathy, so the cheapest opportunity is during the fear.'))
    };
    out.forEach((c) => { try { c.why = WHY[c.id] ? WHY[c.id]() : ''; } catch (_) { c.why = ''; } });
    const longM = out.filter((c) => c.hz === 'long'), midM = out.filter((c) => c.hz === 'mid' && c.met !== null);
    return { list: out, p, rp, bal, te, w200, rs, ro, longMet: longM.filter((c) => c.met).length, longN: longM.length, midMet: midM.filter((c) => c.met).length, midN: midM.length };
  }
  // conclusions: Cowen's framework (long → medium → macro → short) joined with the snapshot's own verdict on each timeframe
  function cowenConclusions(res) {
    const B = res.cowen; if (!B) return '';
    const he = lang() === 'he', W = (a, b) => (he ? a : b), R = {}; res.tfs.forEach((x) => { R[x.tf.key] = x; });
    const met = B.longMet + B.midMet, all = B.longN + B.midN, ratio = met / all;
    const phase = ratio >= 0.75 ? W('תחתית מתקדמת: רוב התנאים של כהן מתקיימים', 'An advanced bottom: most of Cowen\'s conditions hold') : ratio >= 0.4 ? W('"תהליך התחתית": חלק מהתנאים מתקיימים, חלק עוד לא', 'The "bottoming process": some conditions hold, some not yet') : B.longMet >= 3 ? W('אזור זול לטווח ארוך, בלי אישור לתחתית', 'Cheap for the long term, no bottom confirmation') : W('אין אותות תחתית של כהן', 'No Cowen bottom signals');
    const bi = (k) => '<b style="color:' + BCOL[R[k].bias] + '">' + tr(BIAS[R[k].bias]) + '</b> (' + W('ביטחון ', 'confidence ') + tr(CONF[R[k].conf]) + ')';
    const lv = (k) => R[k].lv, sup = (k) => usd(lv(k).sup), res0 = (k) => usd(lv(k).res);
    const midMiss = B.list.filter((c) => c.hz === 'mid' && c.met === false).map((c) => c.name);
    const wk = W(`<p><b>שבועי (טווח ארוך, חודשים עד שנים):</b> תמונת המצב השבועית ${bi('w1')}. לפי כהן הטווח הזה קובע <b>מה עושים</b>: ${B.longMet} מתוך ${B.longN} תנאי הטווח הארוך מתקיימים. ` +
      (fin(B.rs) && B.rs < 0.4 ? `מדד הסיכון ${B.rs.toFixed(2)}: אזור צבירה הדרגתית (DCA), עם הגדלה ב-0.3, 0.25 ו-0.20, לא מכירה. ` : fin(B.rs) && B.rs > 0.6 ? `מדד הסיכון ${B.rs.toFixed(2)}: אזור מימוש הדרגתי. ` : `מדד הסיכון ${fin(B.rs) ? B.rs.toFixed(2) : '—'}: אזור ביניים. `) +
      `המחיר ${B.p < B.rp ? 'מתחת' : 'מעל'} למחיר הממומש (${usd(B.rp)})${fin(B.bal) ? ` והמחיר המאוזן ב-${usd(B.bal)} הוא רצפת היעד` : ''}. האישור הראשון לסיום השוק הדובי: סגירה שבועית מעל ממוצע 200 השבועות (${usd(B.w200)}).</p>`,
      `<p><b>Weekly (long term, months to years):</b> the weekly snapshot is ${bi('w1')}. Per Cowen this horizon decides <b>what to do</b>: ${B.longMet} of ${B.longN} long-term conditions hold. ` +
      (fin(B.rs) && B.rs < 0.4 ? `Summary risk ${B.rs.toFixed(2)}: gradual accumulation (DCA), bigger at 0.3, 0.25 and 0.20, not selling. ` : fin(B.rs) && B.rs > 0.6 ? `Summary risk ${B.rs.toFixed(2)}: gradual profit-taking. ` : `Summary risk ${fin(B.rs) ? B.rs.toFixed(2) : '—'}: in between. `) +
      `Price is ${B.p < B.rp ? 'below' : 'above'} the realized price (${usd(B.rp)})${fin(B.bal) ? ` and the balanced price at ${usd(B.bal)} is the target floor` : ''}. First confirmation the bear market is over: a weekly close above the 200-week average (${usd(B.w200)}).</p>`);
    const dy = W(`<p><b>יומי (טווח בינוני, שבועות עד חודשים):</b> תמונת המצב היומית ${bi('d1')}. כאן כהן בודק <b>האם זו התחתית</b>: ${B.midMet} מתוך ${B.midN} תנאי האישור מתקיימים` + (midMiss.length ? `; עוד חסר: ${midMiss.join(', ')}` : '') + `. ` +
      (R.d1.bias < 0 ? `המגמה היומית עדיין יורדת: לא למהר עם כל הכסף, לפרוס קניות. ` : R.d1.bias > 0 ? `המגמה היומית התהפכה לעלייה: סימן ראשון שהתחתית המקומית מאחורינו. ` : '') + `תמיכה יומית ${sup('d1')}, התנגדות ${res0('d1')}.</p>`,
      `<p><b>Daily (medium term, weeks to months):</b> the daily snapshot is ${bi('d1')}. Here Cowen asks <b>is this the low</b>: ${B.midMet} of ${B.midN} confirmation conditions hold` + (midMiss.length ? `; still missing: ${midMiss.join(', ')}` : '') + `. ` +
      (R.d1.bias < 0 ? `The daily trend is still down: don't rush in with everything, spread the buys. ` : R.d1.bias > 0 ? `The daily trend turned up: a first sign the local low is behind us. ` : '') + `Daily support ${sup('d1')}, resistance ${res0('d1')}.</p>`);
    const h4 = W(`<p><b>4 שעות (טווח קצר, ימים):</b> תמונת המצב של 4 שעות ${bi('h4')}. אצל כהן הטווח הקצר משמש רק <b>לניהול סיכון</b>: בשוק דובי יש זינוקים חדים וזמניים, ולכן בלי מינוף. תמיכה ${sup('h4')}, התנגדות ${res0('h4')}. אירועי מאקרו (החלטת ריבית, CPI) יכולים להזיז את המחיר בחדות בימים שלהם.</p>`,
      `<p><b>4 hours (short term, days):</b> the 4-hour snapshot is ${bi('h4')}. For Cowen the short term is only for <b>risk management</b>: bear markets have sharp, temporary rallies, so no leverage. Support ${sup('h4')}, resistance ${res0('h4')}. Macro events (rate decision, CPI) can move price sharply on their days.</p>`);
    return '<section class="sn-tfbox cw-concl" id="cowen-concl" style="--c:#ea580c"><header><h2>' + W('מסקנות והשלכות: 4 שעות, יומי ושבועי', 'Conclusions and implications: 4H, daily, weekly') + '</h2></header>' +
      '<p class="sn-sum"><b>' + W('השורה התחתונה: ', 'Bottom line: ') + '</b>' + phase + ' (' + met + '/' + all + '). ' + W('המסקנה משלבת את תמונת המצב הטכנית של האתר עם סדר העדיפויות של בנג\'מין כהן: הטווח הארוך קובע מה עושים, הבינוני מאשר תחתית, המאקרו קובע מתי שוק שורי, והקצר רק לניהול סיכון.', 'It joins the site\'s technical snapshot with Benjamin Cowen\'s order of priorities: long term decides what to do, medium confirms a low, macro decides when a bull market starts, short term is only for risk management.') + '</p>' +
      wk + dy + h4 + '<p class="muted" style="font-size:12.5px">' + W('לא ייעוץ השקעות. המודלים באתר הם שלנו בהשראת Into The Cryptoverse, והערכים יכולים להיות שונים מאלה של כהן.', 'Not investment advice. The site\'s models are ours, inspired by Into The Cryptoverse; values can differ from Cowen\'s.') + '</p></section>';
  }
  // upcoming macro events (data/macro_calendar.json: official Fed and BLS dates), shown on the snapshot page
  function macroCalHTML(res) {
    const E0 = res.D.macroCal && res.D.macroCal.events; if (!E0) return ''; const he = lang() === 'he', W = (a, b) => (he ? a : b), now = Date.now();
    const NM = { fomc: W('החלטת הריבית של הפד (FOMC)', 'Fed rate decision (FOMC)'), cpi: W('מדד המחירים לצרכן (CPI)', 'US CPI'), jobs: W('דוח התעסוקה בארה"ב', 'US jobs report'), optexp: W('פקיעת אופציות רבעונית (Deribit)', 'Quarterly options expiry (Deribit)') };
    const SR = { fomc: 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm', cpi: 'https://www.bls.gov/schedule/news_release/cpi.htm', jobs: 'https://www.bls.gov/schedule/news_release/empsit.htm', optexp: 'liq.html#options' };
    const up = E0.filter((e) => Date.parse(e.at) > now - 3 * 3600e3).slice(0, 6); if (!up.length) return '';
    const fmt = (t) => new Date(t).toLocaleString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const inD = (t) => { const d0 = Math.round((Date.parse(t) - now) / 86400e3); return d0 <= 0 ? W('היום', 'today') : d0 === 1 ? W('מחר', 'tomorrow') : W('בעוד ' + d0 + ' ימים', 'in ' + d0 + ' days'); };
    return '<section class="sn-tfbox" id="macro-cal" style="--c:#2563eb"><header><h2>📅 ' + W('אירועי מאקרו קרובים', 'Upcoming macro events') + '</h2></header><p class="sn-sum">' + W('הימים עם התנודות החדות ביותר. יום לפני כל אירוע מגיעה התראה בפעמון (S4), ואחרי הפרסום הערך החדש. השעות בשעון ישראל.', 'The most volatile days. An alert comes in the bell the day before (S4), and the new value after it is published. Times in Israel time.') + '</p>' +
      '<table class="sn-tab"><thead><tr><th>' + W('אירוע', 'Event') + '</th><th>' + W('מתי (שעון ישראל)', 'When (Israel time)') + '</th><th></th><th>' + W('מקור', 'Source') + '</th></tr></thead><tbody>' +
      up.map((e) => '<tr><td><b>' + NM[e.type] + '</b>' + (e.ref ? ' <span class="muted">(' + W('עבור ', 'for ') + e.ref + ')</span>' : '') + (e.tentative ? ' <span class="muted">' + W('· זמני', '· tentative') + '</span>' : '') + '</td><td class="num">' + fmt(e.at) + '</td><td>' + inD(e.at) + '</td><td><a href="' + SR[e.type] + '" target="_blank" rel="noopener">' + (e.type === 'fomc' ? 'Federal Reserve' : e.type === 'optexp' ? 'Deribit' : 'BLS') + ' ↗</a></td></tr>').join('') +
      '</tbody></table></section>';
  }
  function cowenHTML(res) {
    const B = res.cowen, he = lang() === 'he', W = (a, b) => (he ? a : b);
    if (!B) return res.A === 'ETH' ? '<section class="sn-tfbox" style="--c:#ea580c"><p class="muted">' + W('המדדים של בנג\'מין כהן והמסקנות לפיהם מוצגים לביטקוין (BTC).', 'Benjamin Cowen\'s indicators and the conclusions from them are shown for bitcoin (BTC).') + '</p></section>' : '';
    const mk = (c) => '<tr' + (c.why ? ' data-why="' + esc(c.why) + '"' : '') + '><td><b>' + esc(c.name) + '</b></td><td class="muted">' + esc(c.th) + '</td><td class="num">' + esc(c.now) + (c.extra ? '<div class="muted" style="font-size:12px">' + esc(c.extra) + '</div>' : '') + '</td><td>' +
      (c.met === true ? '<span style="color:#15803d;font-weight:700">✔ ' + W('כן', 'yes') + '</span>' : c.met === false ? '<span style="color:#dc2626;font-weight:700">✘ ' + W('עוד לא', 'not yet') + '</span>' : '<span class="muted">—</span>') + '</td>' +
      '<td>' + (c.link ? '<a href="index.html#c-' + c.link + '">' + W('לגרף', 'chart') + ' ›</a>' : '') + '</td></tr>';
    const grp = (hz, t) => '<tr class="sn-grp"><td colspan="5">' + t + '</td></tr>' + B.list.filter((c) => c.hz === hz).map(mk).join('');
    return '<section class="sn-tfbox" id="cowen" style="--c:#ea580c"><header><h2>⭐ ' + W('המדדים החשובים ביותר של בנג\'מין כהן', 'Benjamin Cowen\'s most important indicators') + '</h2><span class="sn-cf">' + W('תנאי תחתית מתקיימים: ', 'Bottom conditions met: ') + (B.longMet + B.midMet) + '/' + (B.longN + B.midN) + '</span></header>' +
      '<p class="sn-sum">' + W('מתוך מחקר של 11 הסרטונים האחרונים שלו: המדדים שהוא חוזר אליהם הכי הרבה, הסף שהוא משתמש בו, והערך שלהם עכשיו לפי הנתונים החיים של האתר. "✔" = התנאי שלו לתחתית מתקיים. <b>הצבעה על שורה (או לחיצה בטלפון) מסבירה למה "כן" או "עוד לא", ומה בדיוק יהפוך את זה.</b>', 'From research of his 11 latest videos: the indicators he returns to most, the threshold he uses, and their value now from the site\'s live data. "✔" = his bottom condition holds. <b>Hover a row (or tap on a phone) to see why it is "yes" or "not yet", and what exactly would flip it.</b>') + '</p>' +
      '<table class="sn-tab cw-tab"><thead><tr><th>' + W('מדד', 'Indicator') + '</th><th>' + W('הסף של כהן', 'Cowen\'s threshold') + '</th><th>' + W('עכשיו', 'Now') + '</th><th>' + W('תנאי תחתית', 'Bottom condition') + '</th><th></th></tr></thead><tbody>' +
      grp('long', W('טווח ארוך: מה עושים (חודשים עד שנים)', 'Long term: what to do (months to years)')) + grp('mid', W('טווח בינוני: האם זו התחתית (שבועות עד חודשים)', 'Medium term: is this the low (weeks to months)')) + grp('short', W('טווח קצר: ניהול סיכון (ימים)', 'Short term: risk management (days)')) +
      '</tbody></table><p class="muted" style="font-size:12.5px">' + W('מדד הלווייתנים עוד לא זמין ממקור חינמי ולכן לא נספר.', 'The whale index has no free source yet, so it is not counted.') + '</p></section>' + cowenConclusions(res) + macroCalHTML(res);
  }

  // ---------- timeframe evaluation ----------
  const TF = {
    h4: { key: 'h4', name: L('4 שעות', '4 hours'), short: L('4ש׳', '4H'), lbl: L('גרף 4 השעות', '4-hour') },
    d1: { key: 'd1', name: L('יומי', 'Daily'), short: L('יומי', '1D'), lbl: L('גרף היומי', 'daily') },
    w1: { key: 'w1', name: L('שבועי', 'Weekly'), short: L('שבועי', '1W'), lbl: L('גרף השבועי', 'weekly') }
  };
  function levelsFor(c, k, extra, look) {
    const p = c[c.length - 1].c, a = lastF(atr(c)), pv = pivots(c.slice(-look), k);
    const cands = pv.lo.concat(pv.hi, extra.filter(fin));
    const below = cands.filter((x) => x < p - 0.5 * a).sort((x, y) => y - x), above = cands.filter((x) => x > p + 0.5 * a).sort((x, y) => x - y);
    // nothing above (fresh highs) or below (fresh lows): project 2 ATR so the view always has an invalidation level
    const sup = fin(below[0]) ? below[0] : p - 2 * a, res = fin(above[0]) ? above[0] : p + 2 * a;
    return { p, atr: a, sup, sup2: below.find((x) => x < sup - a), res, res2: above.find((x) => x > res + a) };
  }
  // ---------- order-flow signals (same math as flow.html) ----------
  // CVD: aggressive buys minus aggressive sells over the last n candles, against the price move
  function sigCvd(k, n, w, tfk, lbl) {
    if (!k || k.length < n + 1 || !k.some((x) => x.tb > 0)) return null;
    const last = k.slice(-n), d = last.reduce((p, x) => p + (2 * x.tb - x.v), 0), vol = last.reduce((p, x) => p + x.v, 0), sh = vol ? d / vol : 0, chg = k[k.length - 1].c / k[k.length - 1 - n].c - 1;
    let s, txt;
    if (chg > 0.005 && sh < -0.02) { s = -1; txt = L(`ב-${n} הנרות האחרונים (${lbl[0]}) המחיר עלה ${pct(chg)} אבל המוכרים האגרסיביים היו חזקים יותר (דלתא ${pct(sh)} מהנפח): סטייה דובית — עלייה בלי קונים אמיתיים.`, `Over the last ${n} candles (${lbl[1]}) price rose ${pct(chg)} but aggressive sellers were stronger (delta ${pct(sh)} of volume): bearish divergence — a rise without real buyers.`); }
    else if (chg < -0.005 && sh > 0.02) { s = 1; txt = L(`המחיר ירד ${pct(chg)} למרות שהקונים האגרסיביים היו חזקים יותר (דלתא ${pct(sh)}): ספיגה — מישהו גדול קונה בפקודות ממתינות. סימן צבירה אם המחיר מפסיק לרדת.`, `Price fell ${pct(chg)} although aggressive buyers were stronger (delta ${pct(sh)}): absorption — a large buyer soaks up selling. An accumulation sign if price stops falling.`); }
    else { s = sh > 0.03 ? 1 : sh < -0.03 ? -1 : 0; txt = L(`דלתא נטו ${pct(sh)} מהנפח ב-${n} הנרות האחרונים, המחיר ${pct(chg)}: ${s > 0 ? 'הקונים האגרסיביים שולטים' : s < 0 ? 'המוכרים האגרסיביים שולטים' : 'אין צד שולט'}.`, `Net delta ${pct(sh)} of volume over ${n} candles, price ${pct(chg)}: ${s > 0 ? 'aggressive buyers in control' : s < 0 ? 'aggressive sellers in control' : 'no side in control'}.`); }
    let cum = 0; const sp = k.slice(-60).map((x) => (cum += 2 * x.tb - x.v));
    return S({ id: 'cvd', name: L('CVD — זרימת קונים/מוכרים', 'CVD — buyer/seller flow'), val: pct(sh), s, w, txt, spark: sp, sparkRef: [0], link: 'flow:' + tfk });
  }
  // Volume profile of the last n candles: is price above, inside or below the 70% value area?
  function vprof(k, rows) {
    let lo = Infinity, hi = -Infinity; k.forEach((b) => { lo = Math.min(lo, b.l); hi = Math.max(hi, b.h); });
    const st = (hi - lo) / rows || 1, t = new Array(rows).fill(0);
    k.forEach((b) => { const a = Math.max(0, Math.min(rows - 1, Math.floor((b.l - lo) / st))), z = Math.max(0, Math.min(rows - 1, Math.floor((b.h - lo) / st))); for (let r = a; r <= z; r++) t[r] += b.v / (z - a + 1); });
    let poc = 0; t.forEach((v, i) => { if (v > t[poc]) poc = i; }); const all = t.reduce((p, q) => p + q, 0); let a = poc, z = poc, ins = t[poc];
    while (ins < all * 0.7 && (a > 0 || z < rows - 1)) { const dn = a > 0 ? t[a - 1] : -1, up = z < rows - 1 ? t[z + 1] : -1; if (up >= dn) ins += t[++z]; else ins += t[--a]; }
    return { poc: lo + (poc + 0.5) * st, vah: lo + (z + 1) * st, val: lo + a * st };
  }
  function sigVProfile(k, n, w, tfk, lbl) {
    if (!k || k.length < n) return null;
    const V = vprof(k.slice(-n), 50), p = k[k.length - 1].c, s = p > V.vah ? 1 : p < V.val ? -1 : 0;
    const txt = s > 0 ? L(`המחיר מעל אזור הערך של ${n} הנרות האחרונים (${lbl[0]}; VAH ${usd0(V.vah)}): השוק מקבל מחירים גבוהים יותר. כל עוד הוא נשאר מעל — חוזק; חזרה מתחת ל-VAH = פריצה שנכשלה, ויעד ה-POC ${usd0(V.poc)}.`, `Price is above the ${n}-candle value area (${lbl[1]}; VAH ${usd0(V.vah)}): the market accepts higher prices. Holding above = strength; back below VAH = failed breakout, POC ${usd0(V.poc)} the target.`)
      : s < 0 ? L(`המחיר מתחת לאזור הערך (VAL ${usd0(V.val)}): חולשה. חזרה מהירה מעל VAL היא לרוב Spring, ויעד ה-POC ${usd0(V.poc)}.`, `Price is below the value area (VAL ${usd0(V.val)}): weakness. A quick reclaim of VAL is often a Spring, with the POC ${usd0(V.poc)} as target.`)
        : L(`המחיר בתוך אזור הערך (${usd0(V.val)}–${usd0(V.vah)}), ה-POC ב-${usd0(V.poc)}: שיווי משקל. הקצוות הם התמיכה וההתנגדות של הטווח.`, `Price is inside the value area (${usd0(V.val)}–${usd0(V.vah)}), POC at ${usd0(V.poc)}: balance. The edges are the range's support and resistance.`);
    return S({ id: 'vprof', name: L('פרופיל נפח: מיקום מול אזור הערך', 'Volume profile: price vs value area'), val: pct(p / V.poc - 1), s, w, txt, lv: [V.poc, V.vah, V.val], link: 'flow:' + tfk });
  }
  // Anchored VWAP from the range low and the range high (the last `look` candles): where is price vs the buyers' average cost?
  function avw(k, i0) { let v = 0, pv = 0, p2 = 0; for (let i = i0; i < k.length; i++) { const p = (k[i].h + k[i].l + k[i].c) / 3; v += k[i].v; pv += p * k[i].v; p2 += p * p * k[i].v; } const m = pv / v; return { m, sd: Math.sqrt(Math.max(0, p2 / v - m * m)) }; }
  function sigAvwap(k, look, w, tfk, lbl) {
    if (!k || k.length < 20) return null;
    const st = Math.max(0, k.length - look); let iL = st, iH = st; for (let i = st; i < k.length; i++) { if (k[i].l < k[iL].l) iL = i; if (k[i].h > k[iH].h) iH = i; }
    const p = k[k.length - 1].c, A = avw(k, iL), B = avw(k, iH), zA = A.sd ? (p - A.m) / A.sd : 0;
    const aboveL = p > A.m, aboveH = p > B.m, s = aboveL && aboveH ? (zA > 2 ? 1 : 2) : aboveL ? 1 : aboveH ? 0 : -2;
    const dL = new Date(k[iL].t * 1000).toLocaleDateString('he-IL'), dH = new Date(k[iH].t * 1000).toLocaleDateString('he-IL');
    const txt = L(`VWAP מהשפל (${dL}) ב-${usd0(A.m)} — המחיר ${aboveL ? 'מעליו' : 'מתחתיו'} (${zA >= 0 ? '+' : ''}${zA.toFixed(1)}σ); VWAP מהשיא (${dH}) ב-${usd0(B.m)} — המחיר ${aboveH ? 'מעליו' : 'מתחתיו'}. ${aboveL && aboveH ? 'גם הקונים מהשפל וגם מהשיא ברווח: השוק חזק' + (zA > 2 ? ', אבל מתוח מעל +2σ.' : '.') : aboveL ? 'הקונים מהשפל ברווח אבל מי שקנה מהשיא עוד בהפסד: VWAP מהשיא הוא ההתנגדות הבאה.' : aboveH ? 'מצב חריג: מתחת ל-VWAP מהשפל.' : 'גם הקונים מהשפל בהפסד: חולשה, ה-VWAP מהשפל הוא התנגדות.'}`,
      `VWAP from the low (${dL}) at ${usd0(A.m)} — price ${aboveL ? 'above' : 'below'} (${zA >= 0 ? '+' : ''}${zA.toFixed(1)}σ); VWAP from the high (${dH}) at ${usd0(B.m)} — price ${aboveH ? 'above' : 'below'}. ${aboveL && aboveH ? 'Buyers from both the low and the high are in profit: strong' + (zA > 2 ? ', but stretched above +2σ.' : '.') : aboveL ? 'Buyers from the low are in profit, those from the high still at a loss: the VWAP from the high is the next resistance.' : aboveH ? 'Unusual: below the VWAP from the low.' : 'Even buyers from the low are under water: weakness; the VWAP from the low is resistance.'}`);
    return S({ id: 'avwap', name: L('VWAP מעוגן (משפל ומשיא הטווח, ' + lbl[0] + ')', 'Anchored VWAP (from range low and high, ' + lbl[1] + ')'), val: pct(p / A.m - 1), s, w, txt, lv: [A.m, B.m], link: 'flow:' + tfk });
  }
  function evaluate(tf, sigs, lv) {
    sigs = sigs.filter(Boolean);
    const W = sigs.reduce((p, x) => p + x.w * 2, 0), sc = sigs.reduce((p, x) => p + x.w * x.s, 0) / (W || 1);
    const sign = sc > 0.05 ? 1 : sc < -0.05 ? -1 : 0;
    const nz = sigs.filter((x) => x.s !== 0), agreeW = nz.filter((x) => Math.sign(x.s) === sign).reduce((p, x) => p + x.w, 0), nzW = nz.reduce((p, x) => p + x.w, 0);
    const agree = nzW ? agreeW / nzW : 0;
    const bias = sc >= 0.4 ? 2 : sc >= 0.15 ? 1 : sc <= -0.4 ? -2 : sc <= -0.15 ? -1 : 0;
    const conf = Math.abs(sc) >= 0.35 && agree >= 0.75 ? 2 : Math.abs(sc) >= 0.15 && agree >= 0.6 ? 1 : 0;
    sigs.forEach((x) => { x.role = x.s === 0 ? 'neu' : bias === 0 ? (x.s > 0 ? 'pos' : 'neg') : Math.sign(x.s) === Math.sign(bias) ? 'for' : 'against'; });
    return { tf, sigs, score: sc, bias, conf, agree, lv, pos: sigs.filter((x) => x.s > 0).length, neg: sigs.filter((x) => x.s < 0).length, neu: sigs.filter((x) => x.s === 0).length };
  }
  const BIAS = { 2: L('שורי', 'Bullish'), 1: L('נוטה לשורי', 'Leaning bullish'), 0: L('ניטרלי', 'Neutral'), '-1': L('נוטה לדובי', 'Leaning bearish'), '-2': L('דובי', 'Bearish') };
  const CONF = { 2: L('גבוה', 'high'), 1: L('בינוני', 'medium'), 0: L('נמוך', 'low') };
  function summary(R, A) {
    const he = lang() === 'he', b = tr(BIAS[R.bias]), c = tr(CONF[R.conf]);
    const fors = R.sigs.filter((x) => x.role === 'for' || (R.bias === 0 && x.s !== 0)).sort((p, q) => Math.abs(q.s * q.w) - Math.abs(p.s * p.w)).slice(0, 3).map((x) => tr(x.name));
    const ag = R.sigs.filter((x) => x.role === 'against').sort((p, q) => Math.abs(q.s * q.w) - Math.abs(p.s * p.w)).slice(0, 3).map((x) => tr(x.name));
    const lv = R.lv, sup = fin(lv.sup) ? usd(lv.sup) : '—', res = fin(lv.res) ? usd(lv.res) : '—';
    const inv = R.bias > 0 ? (fin(lv.sup) ? (he ? `המסקנה מתבטלת בסגירת נר ${tr(R.tf.name)} מתחת ל-${sup}.` : `The view is invalidated by a ${tr(R.tf.name).toLowerCase()} close below ${sup}.`) : '')
      : R.bias < 0 ? (fin(lv.res) ? (he ? `המסקנה מתבטלת בסגירת נר ${tr(R.tf.name)} מעל ${res}.` : `The view is invalidated by a ${tr(R.tf.name).toLowerCase()} close above ${res}.`) : '')
      : (he ? `פריצה וסגירה מעל ${res} תטה את התמונה לשורית, ושבירה מתחת ל-${sup} לדובית.` : `A break and close above ${res} would tilt the picture bullish, a break below ${sup} bearish.`);
    if (he) return `${A} ב${tr(R.tf.name) === 'יומי' ? 'טווח היומי' : tr(R.tf.name) === 'שבועי' ? 'טווח השבועי' : 'טווח של 4 שעות'}: ${b}, ביטחון ${c}. ${R.pos} סימנים תומכים בעלייה, ${R.neg} בירידה ו-${R.neu} ניטרליים (ציון משוקלל ${(R.score * 100).toFixed(0)} מתוך ±100). ` +
      (fors.length ? `הסימנים החזקים${R.bias === 0 ? '' : ' לטובת המסקנה'}: ${fors.join(', ')}. ` : '') + (ag.length ? `מה שסותר: ${ag.join(', ')}. ` : (R.bias !== 0 ? 'אין סימנים משמעותיים שסותרים את המסקנה. ' : '')) +
      `מחיר ${usd(lv.p)}, תמיכה קרובה ${sup}, התנגדות קרובה ${res}. ${inv}`;
    return `${A}, ${tr(R.tf.name).toLowerCase()} timeframe: ${b}, ${c} confidence. ${R.pos} signals point up, ${R.neg} down and ${R.neu} are neutral (weighted score ${(R.score * 100).toFixed(0)} of ±100). ` +
      (fors.length ? `Strongest signals${R.bias === 0 ? '' : ' for the view'}: ${fors.join(', ')}. ` : '') + (ag.length ? `Against it: ${ag.join(', ')}. ` : (R.bias !== 0 ? 'No meaningful signal contradicts the view. ' : '')) +
      `Price ${usd(lv.p)}, nearest support ${sup}, nearest resistance ${res}. ${inv}`;
  }
  // ---------- Wyckoff: trading range + the latest event (Spring / Upthrust-UTAD / SOS / SOW / LPS / LPSY) ----------
  function wyckoff(c, tfLbl) {
    const n = c.length, a = lastF(atr(c)), W = 50, i0 = n - W - 6, i1 = n - 6; if (i0 < 60) return null;
    const rng = c.slice(i0, i1), sup = Math.min(...rng.map((k) => k.l)), res = Math.max(...rng.map((k) => k.h)), mid = (sup + res) / 2;
    const vAvg = c.slice(n - 56, n - 6).reduce((p, k) => p + k.v, 0) / 50, pre = c[i0].c / c[Math.max(0, i0 - 50)].c - 1;
    const kind = pre < -0.08 ? 'acc' : pre > 0.08 ? 'dist' : (c[n - 1].c >= mid ? 'reacc' : 'redist');
    const last = c.slice(n - 6), p = c[n - 1].c; let ev = null;
    last.forEach((k, j) => {
      const big = k.v > 1.4 * vAvg;
      if (k.l < sup && k.l > sup - 2.5 * a && k.c > sup) ev = { e: 'spring', j, k };
      else if (k.h > res && k.h < res + 2.5 * a && k.c < res) ev = { e: 'ut', j, k };
      else if (k.c > res && big) ev = { e: 'sos', j, k };
      else if (k.c < sup && big) ev = { e: 'sow', j, k };
    });
    if (ev && ev.e === 'sos' && p > res && last.slice(ev.j + 1).some((k) => k.l <= res + 0.5 * a)) ev.e = 'lps';
    if (ev && ev.e === 'sow' && p < sup && last.slice(ev.j + 1).some((k) => k.h >= sup - 0.5 * a)) ev.e = 'lpsy';
    const KIND = { acc: L('צבירה (אחרי ירידה)', 'Accumulation (after a decline)'), dist: L('חלוקה (אחרי עלייה)', 'Distribution (after a rise)'), reacc: L('צבירה מחדש / טווח', 'Re-accumulation / range'), redist: L('חלוקה מחדש / טווח', 'Re-distribution / range') };
    const EV = {
      spring: [2, 'Spring', 'C', L('המחיר שבר לרגע את תחתית הטווח וחזר פנימה: ניעור של מחזיקים חלשים. אם יבוא Test בנפח נמוך שלא שובר את השפל, זה סימן חזק לעלייה.', 'Price briefly broke the range low and closed back inside: a shake-out of weak holders. A low-volume test that holds the low is a strong bullish sign.')],
      ut: [-2, 'Upthrust / UTAD', 'C', L('המחיר פרץ לרגע מעל ראש הטווח ונסגר בחזרה מתחתיו: פריצת שווא שמלכדת קונים. סימן חלוקה, סיכון לירידה.', 'Price briefly broke above the range top and closed back below: a false breakout trapping buyers. A distribution sign, risk of a drop.')],
      sos: [2, 'SOS', 'D', L('סגירה מעל ראש הטווח בנפח גבוה (Sign of Strength): הביקוש השתלט. הכניסה הקלאסית היא ב-LPS, בתיקון שמחזיק מעל הפריצה.', 'A close above the range top on high volume (Sign of Strength): demand took control. The classic entry is the LPS, a pullback that holds above the breakout.')],
      sow: [-2, 'SOW', 'D', L('סגירה מתחת לתחתית הטווח בנפח גבוה (Sign of Weakness): ההיצע השתלט. ריבאונד שנכשל מתחת לשבירה (LPSY) הוא נקודת שורט קלאסית.', 'A close below the range low on high volume (Sign of Weakness): supply took control. A failed bounce below the break (LPSY) is the classic short point.')],
      lps: [2, 'LPS', 'D/E', L('אחרי SOS המחיר חזר לבדוק את ראש הטווח והחזיק (Last Point of Support): נקודת כניסה קלאסית בוויקוף.', 'After the SOS price retested the range top and held (Last Point of Support): a classic Wyckoff entry.')],
      lpsy: [-2, 'LPSY', 'D/E', L('אחרי SOW המחיר עלה לבדוק את השבירה ונכשל (Last Point of Supply): סימן להמשך ירידה.', 'After the SOW price rallied into the break and failed (Last Point of Supply): a sign of further decline.')] };
    let s0, name, phase, txt;
    if (ev) { const E = EV[ev.e]; s0 = E[0]; name = E[1]; phase = E[2]; txt = E[3]; }
    else if (p > res) { s0 = 1; name = L('מעל הטווח', 'Above the range')[lang() === 'he' ? 0 : 1]; phase = 'E'; txt = L('המחיר מעל ראש הטווח בלי אירוע חדש: שלב E (מגמה) אם ממשיך להחזיק.', 'Price is above the range top with no new event: phase E (trend) if it keeps holding.'); }
    else if (p < sup) { s0 = -1; name = L('מתחת לטווח', 'Below the range')[lang() === 'he' ? 0 : 1]; phase = 'E'; txt = L('המחיר מתחת לתחתית הטווח בלי אירוע חדש: שלב E של ירידה אם לא חוזר פנימה.', 'Price is below the range low with no new event: a phase E decline unless it gets back inside.'); }
    else { s0 = 0; name = L('בתוך הטווח', 'Inside the range')[lang() === 'he' ? 0 : 1]; phase = 'B'; txt = L('המחיר בתוך טווח המסחר בלי Spring או Upthrust: שלב B, בניית סיבה. מחכים לאירוע בקצוות.', 'Price is inside the trading range with no spring or upthrust: phase B, building cause. Wait for an event at the edges.'); }
    const pos = (p - sup) / ((res - sup) || 1);
    return { s: s0, name, phase, kind: KIND[kind], txt, sup, res, i0, i1, ev, pos };
  }
  // ---------- the six TradingView-style indicators of flow.html (assets/indcalc.js), low weight (Moshe 2026-12-10) ----------
  // their edge is checked by tools/backtest_ind.py (workflow backtest.yml); the weights stay low until it shows one
  function sigInd(k, c, w, tfLbl) {
    const IC = window.IndCalc; if (!IC || !c || c.length < 120) return null;
    try {
      if (k === 'obv') {
        const r = IC.calcOBV(c), s = r.s >= 1 ? 2 : r.s > 0 ? 1 : r.s <= -1 ? -2 : r.s < 0 ? -1 : 0;
        return S({ id: 'obv', name: L('OBV + CMF', 'OBV + CMF'), val: 'CMF ' + r.cmf.toFixed(2), s, w,
          txt: L(`${tfLbl[0]}: ה-OBV ${r.above ? 'מעל' : 'מתחת ל'}ממוצע 20 (הנפח נכנס בנרות ${r.above ? 'עולים' : 'יורדים'}), CMF ${r.cmf.toFixed(2)}${r.div < 0 ? '. ⚠ סטייה דובית: המחיר עלה וה-OBV ירד.' : r.div > 0 ? '. ✅ סטייה שורית: המחיר ירד וה-OBV עלה — צבירה.' : '.'}`,
            `${tfLbl[1]}: OBV ${r.above ? 'above' : 'below'} its 20 EMA, CMF ${r.cmf.toFixed(2)}${r.div < 0 ? '; bearish divergence.' : r.div > 0 ? '; bullish divergence (accumulation).' : '.'}`), link: 'flow:' + tfLbl[2] });
      }
      if (k === 'adx') {
        const r = IC.calcADX(c), s = r.a >= 25 ? (r.bull ? 2 : -2) : r.a >= 20 && r.rising ? (r.bull ? 1 : -1) : 0;
        return S({ id: 'adx', name: L('ADX / DMI (14)', 'ADX / DMI (14)'), val: r.a.toFixed(0), s, w,
          txt: L(r.a >= 25 ? `ADX ${r.a.toFixed(0)}: מגמה חזקה, ${r.bull ? 'הקונים' : 'המוכרים'} מובילים${r.rising ? '' : ' (המגמה מאבדת כוח)'}.` : r.a >= 20 ? `ADX ${r.a.toFixed(0)}: מגמה ${r.rising ? 'מתחילה' : 'חלשה'} לטובת ${r.bull ? 'הקונים' : 'המוכרים'}.` : `ADX ${r.a.toFixed(0)}: אין מגמה — דשדוש. לעבוד לפי קצוות הטווח, לא לפי פריצות.`,
            r.a >= 25 ? `ADX ${r.a.toFixed(0)}: strong trend led by ${r.bull ? 'buyers' : 'sellers'}.` : r.a >= 20 ? `ADX ${r.a.toFixed(0)}: a ${r.rising ? 'forming' : 'weak'} trend.` : `ADX ${r.a.toFixed(0)}: no trend — range.`), adx: r.a, link: 'flow:' + tfLbl[2] });
      }
      if (k === 'sqz') {
        const r = IC.calcSQZ(c), on = r.on[r.on.length - 1], s = on ? 0 : r.fired ? (r.v > 0 ? 2 : -2) : Math.abs(r.s) >= 0.5 ? Math.sign(r.s) : 0;
        return S({ id: 'sqz', name: L('סחיטה (TTM Squeeze)', 'TTM Squeeze'), val: on ? 'ON ' + r.len : r.fired ? 'FIRED' : 'OFF', s, w,
          txt: L(on ? `הסחיטה פעילה כבר ${r.len} נרות: התנודתיות נדחסת, צפויה תנועה חדה. המומנטום ${r.v > 0 ? 'חיובי' : 'שלילי'} בינתיים.` : r.fired ? `הסחיטה השתחררה לפני ${r.since} נרות עם מומנטום ${r.v > 0 ? 'חיובי — כלפי מעלה' : 'שלילי — כלפי מטה'}.` : `אין סחיטה; המומנטום ${r.v > 0 ? 'חיובי' : 'שלילי'} ו${r.rise ? 'עולה' : 'יורד'}.`,
            on ? `Squeeze on for ${r.len} candles: volatility compressing.` : r.fired ? `The squeeze fired ${r.since} candles ago, momentum ${r.v > 0 ? 'up' : 'down'}.` : `No squeeze; momentum ${r.v > 0 ? 'positive' : 'negative'}.`), sqzOn: on, fired: r.fired, mom: r.v, link: 'flow:' + tfLbl[2] });
      }
      if (k === 'st') {
        const r = IC.calcST(c);
        return S({ id: 'st', name: L('Supertrend (10, 3)', 'Supertrend (10, 3)'), val: usd(r.lv), s: r.t, w, lv: [r.lv],
          txt: L(`מגמת ${r.t > 0 ? 'עלייה' : 'ירידה'} כבר ${r.flip} נרות; קו ה-Supertrend ${usd(r.lv)} — סגירה ${r.t > 0 ? 'מתחתיו' : 'מעליו'} תהפוך את המגמה.`, `${r.t > 0 ? 'Up' : 'Down'}trend for ${r.flip} candles; a close ${r.t > 0 ? 'below' : 'above'} ${usd(r.lv)} flips it.`), link: 'flow:' + tfLbl[2] });
      }
      if (k === 'ichi') {
        const r = IC.ichi(c), s = r.s >= 1 ? 2 : r.s > 0 ? 1 : r.s <= -1 ? -2 : r.s < 0 ? -1 : 0;
        const pos = r.pos > 0 ? L('מעל הענן', 'above the cloud') : r.pos < 0 ? L('מתחת לענן', 'below the cloud') : L('בתוך הענן', 'inside the cloud');
        return S({ id: 'ichi', name: L('איצ\'ימוקו', 'Ichimoku'), val: (r.pos > 0 ? '▲' : r.pos < 0 ? '▼' : '•') + ' ☁', s, w, lv: [r.top, r.bot],
          txt: L(`${tfLbl[0]}: המחיר ${pos[0]} (${usd(r.bot)}–${usd(r.top)}), טנקן ${r.tkx > 0 ? 'מעל' : 'מתחת ל'}קיג'ון, הענן העתידי ${r.fut > 0 ? 'ירוק' : 'אדום'}.`, `${tfLbl[1]}: price ${pos[1]}, Tenkan ${r.tkx > 0 ? 'above' : 'below'} Kijun.`), link: 'flow:' + tfLbl[2] });
      }
      if (k === 'ms') {
        const r = IC.structure(c), e = r.last, n = c.length - 1, s = !e ? 0 : e.kind === 'CHoCH' && n - e.i <= 10 ? (e.up ? 2 : -2) : r.trend;
        return S({ id: 'ms', name: L('מבנה שוק (BOS / CHoCH)', 'Market structure'), val: e ? (e.up ? '▲ ' : '▼ ') + e.kind : '—', s, w, lv: [r.lastH && r.lastH.p, r.lastL && r.lastL.p].filter(fin),
          txt: L(!e ? 'אין עדיין שבירת מבנה.' : `${e.kind} ${e.up ? 'לעלייה' : 'לירידה'} לפני ${n - e.i} נרות (שבירה של ${usd(e.p)}). המבנה: ${r.trend > 0 ? 'שיאים ושפלים עולים' : 'שיאים ושפלים יורדים'}${r.lastH && r.lastL ? `; שיא קובע ${usd(r.lastH.p)}, שפל קובע ${usd(r.lastL.p)}` : ''}.`,
            !e ? 'No structure break yet.' : `${e.kind} ${e.up ? 'up' : 'down'} ${n - e.i} candles ago at ${usd(e.p)}.`), ev: e ? e.kind : null, evUp: e ? e.up : null, evAgo: e ? n - e.i : null, link: 'flow:' + tfLbl[2] });
      }
    } catch (err) { console.warn('sigInd', k, err); }
    return null;
  }
  function sigWyckoff(c, tfLbl, w) {
    const W0 = wyckoff(c, tfLbl); if (!W0) return null;
    const txt = L(`${tr(W0.kind)} · שלב ${W0.phase}. טווח: ${usd(W0.sup)}–${usd(W0.res)} (המחיר ב-${Math.round(W0.pos * 100)}% מהטווח). ${W0.txt[0]}`, `${W0.kind[1]} · phase ${W0.phase}. Range: ${usd(W0.sup)}–${usd(W0.res)} (price at ${Math.round(W0.pos * 100)}% of it). ${W0.txt[1]}`);
    return S({ id: 'wyck', name: L('וויקוף: שלב ואירוע אחרון', 'Wyckoff: phase and latest event'), val: W0.name, s: W0.s, w, txt, wy: W0, lv: [W0.sup, W0.res],
      note: L('זיהוי אוטומטי לפי כללים, לא תחליף לקריאה ידנית של הגרף.', 'Automatic rule-based detection, not a substitute for reading the chart yourself.') });
  }

  // ---------- levels map: every level from every source, merged when they are close; strength = how many sources agree ----------
  function levelMap(c, D, tf, R) {
    const p = c[c.length - 1].c, a = lastF(atr(c)), cl = c.map((k) => k.c), src = [];
    const add = (v, nm) => { if (fin(v) && v > 0) src.push({ v, nm }); };
    const pv = pivots(c.slice(-(tf === 'w1' ? 150 : 200)), tf === 'h4' ? 3 : tf === 'd1' ? 5 : 3);
    pv.lo.slice(-6).forEach((v) => add(v, 'Pivot')); pv.hi.slice(-6).forEach((v) => add(v, 'Pivot'));
    const MAS = tf === 'h4' ? [['EMA20', ema(cl, 20)], ['EMA50', ema(cl, 50)], ['EMA200', ema(cl, 200)]] : tf === 'd1' ? [['MA20', sma(cl, 20)], ['MA50', sma(cl, 50)], ['MA200', sma(cl, 200)]] : [['20W', sma(cl, 20)], ['21W EMA', ema(cl, 21)], ['50W', sma(cl, 50)], ['200W', sma(cl, 200)]];
    MAS.forEach(([nm, arr]) => add(lastF(arr), nm));
    if (tf === 'h4' && D.liq) { D.liq.above.forEach((q) => add(q.p, lang() === 'he' ? 'חיסולים' : 'Liquidations')); D.liq.below.forEach((q) => add(q.p, lang() === 'he' ? 'חיסולים' : 'Liquidations')); }
    if (tf === 'd1') { const m = sma(cl, 20), i = cl.length - 1, sd = stdev(cl.slice(i - 19, i + 1)); add(m[i] + 2 * sd, 'BB'); add(m[i] - 2 * sd, 'BB'); }
    const prevW = D.kw[D.kw.length - 2], prevD = D.k1[D.k1.length - 2];
    if (tf !== 'w1') { add(prevD.h, lang() === 'he' ? 'שיא אתמול' : 'Prev. day high'); add(prevD.l, lang() === 'he' ? 'שפל אתמול' : 'Prev. day low'); }
    add(prevW.h, lang() === 'he' ? 'שיא שבוע קודם' : 'Prev. week high'); add(prevW.l, lang() === 'he' ? 'שפל שבוע קודם' : 'Prev. week low');
    const wy = R && R.sigs.find((x) => x.id === 'wyck'); if (wy) { add(wy.wy.sup, lang() === 'he' ? 'תחתית טווח וויקוף' : 'Wyckoff range low'); add(wy.wy.res, lang() === 'he' ? 'ראש טווח וויקוף' : 'Wyckoff range high'); }
    const mag = Math.pow(10, Math.floor(Math.log10(p))) / (p / Math.pow(10, Math.floor(Math.log10(p))) < 3 ? 10 : 2); // round numbers: 1,000 / 5,000 for BTC, 50 / 100 for ETH
    for (let k = -3; k <= 3; k++) add(Math.round(p / mag) * mag + k * mag, lang() === 'he' ? 'מספר עגול' : 'Round number');
    const span = tf === 'w1' ? 0.45 : 0.25, pool = src.filter((q) => Math.abs(q.v / p - 1) < span && Math.abs(q.v - p) > 0.25 * a).sort((x, y) => x.v - y.v), cl2 = [];
    pool.forEach((q) => { const g = cl2[cl2.length - 1]; if (g && q.v - g.hi <= 0.4 * a) { g.items.push(q); g.hi = q.v; } else cl2.push({ lo: q.v, hi: q.v, items: [q] }); });
    cl2.forEach((g) => { g.v = g.items.reduce((s0, q) => s0 + q.v, 0) / g.items.length; g.names = [...new Set(g.items.map((q) => q.nm))]; g.str = g.names.filter((x) => !/מספר עגול|Round/.test(x)).length + (g.names.some((x) => /מספר עגול|Round/.test(x)) ? 0.5 : 0); });
    const above = cl2.filter((g) => g.v > p).sort((x, y) => x.v - y.v).slice(0, 4), below = cl2.filter((g) => g.v < p).sort((x, y) => y.v - x.v).slice(0, 4);
    return { p, above, below };
  }

  // ---------- track record: how the technical part of the snapshot did in the past (same rules, recomputed bar by bar) ----------
  function trackRecord(c, tf) {
    const cl = c.map((k) => k.c), n = cl.length, H = tf === 'h4' ? 6 : tf === 'd1' ? 7 : 4;
    const r = rsi(cl), M = macd(cl), ind = tf === 'h4' ? [ema(cl, 20), ema(cl, 50), ema(cl, 200)] : tf === 'd1' ? [sma(cl, 50), sma(cl, 200)] : [sma(cl, 20), ema(cl, 21), sma(cl, 50), sma(cl, 200)];
    const out = { bull: [0, 0, 0], bear: [0, 0, 0], neu: 0, base: [0, 0], H };
    const start = Math.max(tf === 'w1' ? 210 : 210, n - (tf === 'h4' ? 450 : tf === 'd1' ? 800 : 300));
    for (let i = start; i < n - H; i++) {
      const p = cl[i], lv = ind.map((a) => a[i]); if (lv.some((x) => !fin(x)) || !fin(r[i]) || !fin(M.h[i - 1])) continue;
      const ab = lv.filter((x) => p > x).length, m = lv.length;
      let sMa = ab === m ? 2 : ab === 0 ? -2 : ab >= m / 2 ? 1 : -1;
      const sR = r[i] >= 55 ? 1 : r[i] <= 45 ? -1 : 0, h = M.h[i], hp = M.h[i - 1], sM = h > 0 && h >= hp ? 2 : h > 0 ? 1 : h < 0 && h > hp ? -1 : -2;
      const sc = (sMa * 2 + sR + sM * 1.5) / (2 * (2 + 1 + 1.5));
      const fwd = cl[i + H] / p - 1; out.base[0]++; if (fwd > 0) out.base[1]++;
      if (sc >= 0.15) { out.bull[0]++; if (fwd > 0) out.bull[1]++; out.bull[2] += fwd; } else if (sc <= -0.15) { out.bear[0]++; if (fwd < 0) out.bear[1]++; out.bear[2] += fwd; } else out.neu++;
    }
    return out;
  }
  // live log of verdicts (this browser): checked once the horizon has passed
  const LOGK = 'snap-log-v1';
  function logVerdicts(res) {
    let log = []; try { log = JSON.parse(localStorage.getItem(LOGK) || '[]'); } catch (_) { log = []; }
    const now = Date.now(), H = { h4: 24 * 3600e3, d1: 7 * 86400e3, w1: 28 * 86400e3 };
    res.tfs.forEach((R) => { const lastSame = log.filter((q) => q.A === res.A && q.tf === R.tf.key).pop(); if (lastSame && now - lastSame.t < H[R.tf.key] / 6) return;
      log.push({ A: res.A, tf: R.tf.key, t: now, p: R.lv.p, b: R.bias }); });
    log = log.slice(-600); try { localStorage.setItem(LOGK, JSON.stringify(log)); } catch (_) { /* full */ }
    return { log, H };
  }
  function liveRecord(res, tf) {
    let log = []; try { log = JSON.parse(localStorage.getItem(LOGK) || '[]'); } catch (_) { return null; }
    const H = { h4: 24 * 3600e3, d1: 7 * 86400e3, w1: 28 * 86400e3 }[tf], c = tf === 'h4' ? res.D.k4 : res.D.k1, now = Date.now();
    const priceAt = (t) => { let best = null; for (const k of c) { if (k.t * 1000 <= t) best = k.c; else break; } return best; };
    let n = 0, ok = 0, pend = 0;
    log.filter((q) => q.A === res.A && q.tf === tf && q.b !== 0).forEach((q) => { if (now - q.t < H) { pend++; return; } const p2 = priceAt(q.t + H); if (!fin(p2)) return; n++; if (Math.sign(p2 - q.p) === Math.sign(q.b)) ok++; });
    return { n, ok, pend };
  }

  async function analyze(A, force) {
    const D = await gather(A, force);
    const zx = D.liq ? [D.liq.above[0] && D.liq.above[0].p, D.liq.below[0] && D.liq.below[0].p] : [];
    const m4 = sigMaStack(D.k4, [['e', 20], ['e', 50], ['e', 200]], TF.h4.lbl, 2);
    const h4 = evaluate(TF.h4, [m4, sigRsi(D.k4, 1), sigMacd(D.k4, 1.5), sigVolume(D.k4, 1), sigFunding(D, 'now', 1), sigOI(D, 24, 1.5), sigTaker(D, 1), sigLsr(D, 0.5), sigLiq(D, 0.75), sigNetflow(D, 1, 1), sigWyckoff(D.k4, TF.h4.lbl, 1.5), sigCvd(D.k4, 30, 1, '4h', TF.h4.lbl), sigVProfile(D.k4, 180, 1, '4h', TF.h4.lbl), sigAvwap(D.k4, 180, 1, '4h', TF.h4.lbl), ...['obv', 'adx', 'sqz', 'st', 'ms'].map((k) => sigInd(k, D.k4, 0.5, TF.h4.lbl.concat('4h')))],
      levelsFor(D.k4, 3, m4.lv.concat(zx), 120));
    const md = sigMaStack(D.k1, [['s', 50], ['s', 200]], TF.d1.lbl, 2);
    const cl1 = D.k1.map((k) => k.c), ma50 = sma(cl1, 50), ma200 = sma(cl1, 200), gc = lastF(ma50) > lastF(ma200);
    md.txt = [md.txt[0] + (gc ? ' ממוצע 50 מעל ממוצע 200 (Golden Cross).' : ' ממוצע 50 מתחת לממוצע 200 (Death Cross).'), md.txt[1] + (gc ? ' The 50-day is above the 200-day (golden cross).' : ' The 50-day is below the 200-day (death cross).')];
    if (md.s === 2 && !gc) md.s = 1; if (md.s === -2 && gc) md.s = -1;
    const bb = sigBoll(D.k1, 1, 'boll');
    const d1 = evaluate(TF.d1, [md, sigRsi(D.k1, 1, 'rsid'), sigMacd(D.k1, 1.5, 'macdw'), bb, sigFunding(D, '7d', 1), sigOI(D, 168, 1), sigNetflow(D, 7, 1), sigExBal(D, 1.25), sigFng(D, 1), sigStable(D, 1), sigRotation(D, D.A === 'ETH' ? 1 : 0.5), sigWyckoff(D.k1, TF.d1.lbl, 1.5), sigCvd(D.k1, 30, 1, '1d', TF.d1.lbl), sigVProfile(D.k1, 120, 1, '1d', TF.d1.lbl), sigAvwap(D.k1, 365, 1.25, '1d', TF.d1.lbl), ...['obv', 'adx', 'sqz', 'st', 'ichi', 'ms'].map((k) => sigInd(k, D.k1, 0.5, TF.d1.lbl.concat('1d')))],
      levelsFor(D.k1, 5, md.lv.concat(bb.lv), 200));
    const bm = sigBullBand(D.kw, 2);
    const w50 = sigWma(D.kw, 50, 1, null), w200 = sigWma(D.kw, 200, 1, D.A === 'BTC' ? 'wma200' : null);
    const w1 = evaluate(TF.w1, [bm, w50, w200, sigRsi(D.kw, 1, D.A === 'BTC' ? 'rsiw' : null), sigMvrvZ(D, 1.5), sigNupl(D, 0.5), sigCycle(0.75), sigM2(D, 1), sigDxy(D, 1), sigRiskSum(D, 1.25), sigFloors(D, 1.25), sigCapVol(D, 0.75), sigAvwap(D.kw, 208, 1.25, '1w', TF.w1.lbl), sigInd('ichi', D.kw, 0.75, TF.w1.lbl.concat('1w')), sigInd('adx', D.kw, 0.5, TF.w1.lbl.concat('1w'))],
      levelsFor(D.kw, 3, bm.lv.concat(w50 ? w50.lv : [], w200 ? w200.lv : []), 150));
    const out = { A, D, tfs: [h4, d1, w1], at: D.at };
    try { out.cowen = cowenBoard(D); } catch (e) { console.warn('cowen', e); out.cowen = null; }
    return out;
  }

  // ---------- rendering helpers ----------
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const BCOL = { 2: '#15803d', 1: '#65a30d', 0: '#a16207', '-1': '#ea580c', '-2': '#dc2626' };
  function spark(vals, ref, bars, w = 110, h = 28) {
    const v = (vals || []).filter(fin); if (v.length < 2) return '';
    let lo = Math.min(...v), hi = Math.max(...v); (ref || []).forEach((r) => { lo = Math.min(lo, r); hi = Math.max(hi, r); }); const k = (hi - lo) || 1;
    const Y = (x) => (h - 2 - (x - lo) / k * (h - 4)).toFixed(1);
    let out = (ref || []).map((r) => '<line x1="0" x2="' + w + '" y1="' + Y(r) + '" y2="' + Y(r) + '" stroke="#c9ced8" stroke-dasharray="2 2"/>').join('');
    if (bars) { const bw = w / v.length, z0 = Y(Math.max(lo, Math.min(hi, 0))); out += v.map((x, i) => '<rect x="' + (i * bw).toFixed(1) + '" width="' + Math.max(1, bw - 0.6).toFixed(1) + '" y="' + Math.min(Y(x), z0) + '" height="' + Math.abs(Y(x) - z0).toFixed(1) + '" fill="' + (x >= 0 ? '#94a3b8' : '#f87171') + '"/>').join(''); }
    else out += '<polyline points="' + v.map((x, i) => (i / (v.length - 1) * w).toFixed(1) + ',' + Y(x)).join(' ') + '" fill="none" stroke="#f7931a" stroke-width="1.5"/>';
    return '<svg class="sn-spark" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" preserveAspectRatio="none" aria-hidden="true">' + out + '</svg>';
  }
  const chip = (s) => '<span class="sn-chip" style="background:' + BCOL[String(Math.sign(s) * Math.min(2, Math.ceil(Math.abs(s))))] + '">' + (s > 0 ? '+' : '') + s + '</span>';
  const T = {
    title: L('תמונת מצב', 'Market snapshot'),
    run: L('הרץ תמונת מצב', 'Run snapshot'), running: L('מחשב…', 'Computing…'),
    upd: L('חושב ב-', 'Computed at '), copy: L('העתק סיכום', 'Copy summary'), copied: L('הועתק', 'Copied'),
    sig: L('סימן', 'Signal'), val: L('ערך', 'Value'), score: L('ציון', 'Score'), why: L('מה רואים ולמה', 'What we see and why'),
    lv: L('רמות מפתח', 'Key levels'), sup: L('תמיכה', 'Support'), res: L('התנגדות', 'Resistance'), inv: L('נקודת ביטול', 'Invalidation'),
    against: L('סותר את המסקנה', 'Against the view'), full: L('לתמונת המצב המלאה ›', 'Full snapshot ›'), conf: L('ביטחון', 'Confidence'),
    disc: L('ניתוח אוטומטי מבוסס חוקים של אינדיקטורים ציבוריים. לא המלצת השקעה ולא תחזית מובטחת. כלי שעוזר לך לחשוב, וההחלטה שלך. נתוני On-chain של CoinMetrics הם יומיים ומתעדכנים באיחור של יום; M2 חודשי.',
      'Automatic rules-based reading of public indicators. Not investment advice and not a guaranteed forecast. A tool to help you think; the decision is yours. CoinMetrics on-chain data is daily and one day behind; M2 is monthly.'),
    fail: L('לא הצלחתי לטעון את נתוני השוק כרגע (Binance). נסה שוב בעוד דקה.', 'Could not load market data right now (Binance). Try again in a minute.'),
    method: L('איך זה מחושב', 'How it is computed'),
    methodTxt: L('לכל טווח זמן נבדקים 9–11 סימנים: טכניים ונגזרים (Off-chain), On-chain ומאקרו. כל סימן מקבל ציון בין −2 ל-+2 ומשקל לפי החשיבות שלו בטווח. הציון המשוקלל (−100 עד +100) קובע את הכיוון: מעל 40 שורי, 15–40 נוטה לשורי, בין −15 ל-15 ניטרלי, וכן הלאה כלפי מטה. הביטחון נקבע לפי עוצמת הציון וכמה מהסימנים מסכימים. רמות המפתח נלקחות מנקודות מפנה (Pivots), ממוצעים נעים ואזורי חיסול, במרחק של לפחות חצי ATR מהמחיר.',
      'Each timeframe checks 9–11 signals: technicals and derivatives (off-chain), on-chain and macro. Every signal scores −2 to +2 with a weight by its importance on that timeframe. The weighted score (−100 to +100) sets the direction: above 40 bullish, 15–40 leaning bullish, −15 to 15 neutral, and so on down. Confidence comes from the score\'s strength and how many signals agree. Key levels come from pivots, moving averages and liquidation zones, at least half an ATR away from price.'),
    off: L('Off-chain', 'Off-chain'), on: L('On-chain / מאקרו', 'On-chain / macro')
  };
  function pillHTML(R, link) {
    return '<a class="sn-pill" ' + (link ? 'href="' + link + '"' : '') + ' style="--c:' + BCOL[R.bias] + '"><span class="sn-tf">' + tr(R.tf.name) + '</span><b>' + tr(BIAS[R.bias]) + '</b><span class="sn-cf">' + tr(T.conf) + ' ' + tr(CONF[R.conf]) + '</span><span class="sn-meter"><i style="' + (R.score >= 0 ? 'inset-inline-start:50%' : 'inset-inline-end:50%') + ';width:' + Math.abs(R.score * 50).toFixed(1) + '%"></i></span></a>';
  }
  // the home page loads the chart library after its numbers (assets/boot.js); pages that load it in HTML have no needPlotly
  const needPl = (fn) => { if (window.needPlotly) window.needPlotly().then((ok) => { if (ok) fn(); }); };
  function miniChart(div, R, D) {
    if (!window.Plotly) { needPl(() => { if (div.isConnected) miniChart(div, R, D); }); return; }
    const c = R.tf.key === 'h4' ? D.k4.slice(-120) : R.tf.key === 'd1' ? D.k1.slice(-180) : D.kw.slice(-156);
    const x = c.map((k) => new Date(k.t * 1000).toISOString()), cl = (R.tf.key === 'h4' ? D.k4 : R.tf.key === 'd1' ? D.k1 : D.kw).map((k) => k.c), n = c.length;
    const mas = R.tf.key === 'h4' ? [['EMA20', ema(cl, 20), '#3b82f6'], ['EMA50', ema(cl, 50), '#a855f7'], ['EMA200', ema(cl, 200), '#111827']]
      : R.tf.key === 'd1' ? [['MA50', sma(cl, 50), '#3b82f6'], ['MA200', sma(cl, 200), '#111827']] : [['20W', sma(cl, 20), '#3b82f6'], ['21W EMA', ema(cl, 21), '#22c55e'], ['50W', sma(cl, 50), '#a855f7'], ['200W', sma(cl, 200), '#111827']];
    const traces = [{ type: 'candlestick', x, open: c.map((k) => k.o), high: c.map((k) => k.h), low: c.map((k) => k.l), close: c.map((k) => k.c), increasing: { line: { color: '#26a69a', width: 1 }, fillcolor: '#26a69a' }, decreasing: { line: { color: '#ef5350', width: 1 }, fillcolor: '#ef5350' }, name: D.A, showlegend: false, hoverinfo: 'x+y' }]
      .concat(mas.map(([nm, a, col]) => ({ type: 'scatter', mode: 'lines', x, y: a.slice(-n), name: nm, line: { color: col, width: 1.3 }, hovertemplate: nm + ' %{y:,.0f}<extra></extra>' })));
    const lv = R.lv, shapes = [], ann = [];
    const hl = (y, col, txt, dash) => { if (!fin(y)) return; shapes.push({ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: y, y1: y, line: { color: col, width: 1.2, dash } }); ann.push({ xref: 'paper', x: 0, xanchor: 'left', y, yanchor: 'bottom', text: txt + ' ' + usd(y), showarrow: false, font: { size: 10, color: col } }); };
    hl(lv.sup, '#16a34a', tr(T.sup), 'dash'); hl(lv.res, '#dc2626', tr(T.res), 'dash');
    const lo = Math.min(...c.map((k) => k.l)), hi = Math.max(...c.map((k) => k.h)), pad = (hi - lo) * 0.06;
    const ys = [lo, hi, lv.sup, lv.res].filter(fin);
    window.Plotly.react(div, traces, { height: 300, margin: { l: 8, r: 56, t: 8, b: 28 }, paper_bgcolor: '#fff', plot_bgcolor: '#fff', showlegend: true, legend: { orientation: 'h', y: 1.08, x: 0, font: { size: 10 } },
      font: { family: '"Open Sans", Heebo, Arial, sans-serif', size: 11, color: '#1f2430' }, xaxis: { type: 'date', rangeslider: { visible: false }, showgrid: false }, hovermode: 'x unified',
      yaxis: { side: 'right', type: R.tf.key === 'w1' ? 'log' : 'linear', gridcolor: '#eef0f4', tickformat: ',.0f', range: R.tf.key === 'w1' ? [Math.log10(Math.min(...ys) * 0.95), Math.log10(Math.max(...ys) * 1.05)] : [Math.min(...ys) - pad, Math.max(...ys) + pad] }, shapes, annotations: ann },
    { displayModeBar: false, responsive: true });
  }
  const NEUTRAL = new Set(['fng', 'tetheryoy', 'gliq', 'dxy', 'liqheat', 'dominance', 'halvingprog']); // charts that are not BTC-specific
  function chartLink(id, A) { if (id && id.startsWith('flow:')) return 'flow.html?s=' + A + 'USDT&tf=' + id.slice(5); return id && (A === 'BTC' || NEUTRAL.has(id)) ? 'index.html#c-' + id : ''; }
  function plainSummary(res) {
    const he = lang() === 'he', lines = [(he ? 'תמונת מצב ' : 'Snapshot ') + res.A + ' · ' + res.at.toLocaleString(he ? 'he-IL' : 'en-GB')];
    res.tfs.forEach((R) => { lines.push(''); lines.push('■ ' + tr(R.tf.name) + ': ' + tr(BIAS[R.bias]) + ' (' + tr(T.conf) + ' ' + tr(CONF[R.conf]) + ')'); lines.push(summary(R, res.A)); });
    lines.push(''); lines.push(tr(T.disc)); return lines.join('\n');
  }

  // ---------- hover popup on the snapshot page: the indicator as a chart, half the page wide ----------
  const isoD = (t) => new Date(t * 1000).toISOString();
  function popSpec(sig, R, D) {
    const he = lang() === 'he', c = R.tf.key === 'h4' ? D.k4 : R.tf.key === 'd1' ? D.k1 : D.kw, n = R.tf.key === 'w1' ? 260 : 180;
    const cs = c.slice(-n), x = cs.map((k) => isoD(k.t)), cl = c.map((k) => k.c), tail = (a) => a.slice(-n);
    const line = (name, y, color, o) => Object.assign({ type: 'scatter', mode: 'lines', x, y, name, line: { color, width: 1.6 } }, o || {});
    const candles = { type: 'candlestick', x, open: cs.map((k) => k.o), high: cs.map((k) => k.h), low: cs.map((k) => k.l), close: cs.map((k) => k.c), name: D.A, showlegend: false, increasing: { line: { color: '#26a69a', width: 1 }, fillcolor: '#26a69a' }, decreasing: { line: { color: '#ef5350', width: 1 }, fillcolor: '#ef5350' } };
    const hl = (ys, col) => ys.filter(fin).map((y) => ({ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: y, y1: y, line: { color: col || '#9aa1ad', width: 1, dash: 'dot' } }));
    const daily = (t, v, k) => { const o = { x: [], y: [] }; for (let i = Math.max(0, t.length - k); i < t.length; i++) if (fin(v[i])) { o.x.push(isoD(t[i])); o.y.push(v[i]); } return o; };
    const id = sig.id;
    if (id === 'ma') { const L0 = R.tf.key === 'h4' ? [['EMA20', ema(cl, 20), '#3b82f6'], ['EMA50', ema(cl, 50), '#a855f7'], ['EMA200', ema(cl, 200), '#111827']] : [['MA50', sma(cl, 50), '#3b82f6'], ['MA200', sma(cl, 200), '#111827']];
      return { data: [candles].concat(L0.map(([nm, a, col]) => line(nm, tail(a), col))), log: false }; }
    if (id === 'bmsb') return { data: [candles, line('20W SMA', tail(sma(cl, 20)), '#3b82f6'), line('21W EMA', tail(ema(cl, 21)), '#22c55e')], log: true };
    if (id === 'wma50' || id === 'wma200') { const k = id === 'wma50' ? 50 : 200; return { data: [candles, line(k + 'W', tail(sma(cl, k)), '#111827')], log: true }; }
    if (id === 'bb') { const m = sma(cl, 20), sd = cl.map((_, i) => (i < 19 ? NaN : stdev(cl.slice(i - 19, i + 1)))); return { data: [candles, line(he ? 'עליונה' : 'Upper', tail(m.map((v, i) => v + 2 * sd[i])), '#94a3b8'), line('MA20', tail(m), '#f59e0b'), line(he ? 'תחתונה' : 'Lower', tail(m.map((v, i) => v - 2 * sd[i])), '#94a3b8')] }; }
    if (id === 'rsi') return { data: [line('RSI 14', tail(rsi(cl)), '#7c3aed')], shapes: hl([30, 70], '#ef4444').concat(hl([50])), yr: [0, 100] };
    if (id === 'macd') { const M = macd(cl), h = tail(M.h); return { data: [{ type: 'bar', x, y: h, name: he ? 'היסטוגרמה' : 'Histogram', marker: { color: h.map((v) => (v >= 0 ? '#26a69a' : '#ef5350')) } }, line('MACD', tail(M.m), '#2563eb'), line(he ? 'סיגנל' : 'Signal', tail(M.s), '#f59e0b')] }; }
    if (id === 'vol') { const v = cs.map((k) => k.v); return { data: [{ type: 'bar', x, y: v, name: he ? 'נפח' : 'Volume', marker: { color: cs.map((k) => (k.c >= k.o ? '#26a69a' : '#ef5350')) } }, line(he ? 'ממוצע 50' : '50 avg', tail(sma(c.map((k) => k.v), 50)), '#111827')] }; }
    if (id === 'fund' || id === 'fund7') { const f = D.fund || []; const y = f.map((q) => +q.fundingRate * 100); return { data: [{ type: 'bar', x: f.map((q) => new Date(q.fundingTime).toISOString()), y, name: 'Funding %', marker: { color: y.map((v) => (v >= 0 ? '#26a69a' : '#ef5350')) } }], shapes: hl([0.01], '#9aa1ad'), fmt: '.4f' }; }
    if (id === 'oi24' || id === 'oi168') { const a = id === 'oi24' ? D.oi1 : D.oi4; const xx = a.map((q) => new Date(q.timestamp).toISOString()); const pk = id === 'oi24' ? D.k4.slice(-8) : D.k1.slice(-11);
      return { data: [{ type: 'scatter', mode: 'lines', x: xx, y: a.map((q) => +q.sumOpenInterestValue), name: 'Open Interest $', line: { color: '#7c3aed', width: 1.8 } }, { type: 'scatter', mode: 'lines', x: pk.map((k) => isoD(k.t)), y: pk.map((k) => k.c), name: he ? 'מחיר' : 'Price', yaxis: 'y2', line: { color: '#f7931a', width: 1.6 } }], y2: true }; }
    if (id === 'taker' || id === 'lsr') { const a = id === 'taker' ? D.taker : D.lsr; return { data: [{ type: 'scatter', mode: 'lines+markers', x: a.map((q) => new Date(q.timestamp).toISOString()), y: a.map((q) => +(id === 'taker' ? q.buySellRatio : q.longShortRatio)), name: tr(sig.name), line: { color: '#0891b2', width: 1.8 } }], shapes: hl([1], '#9aa1ad') }; }
    if (id === 'liq' && sig.zones) { const z = sig.zones, all = z.above.map((q) => [q, '#dc2626']).concat(z.below.map((q) => [q, '#16a34a']));
      return { data: [{ type: 'bar', orientation: 'h', y: all.map(([q]) => q.p), x: all.map(([q]) => q.amt), marker: { color: all.map(([, col]) => col) }, name: he ? 'חיסולים משוערים $' : 'Est. liquidations $', width: all.map(() => z.last * 0.004) }], shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: z.last, y1: z.last, line: { color: '#f7931a', width: 2 } }], xnum: true }; }
    if ((id === 'nf1' || id === 'nf7') && D.cm) { const C = D.cm, nf = C.fin.map((v, i) => v - C.fout[i]); const o = daily(C.t, nf, 180); return { data: [{ type: 'bar', x: o.x, y: o.y, name: he ? 'זרימה נטו יומית' : 'Daily netflow', marker: { color: o.y.map((v) => (v >= 0 ? '#ef5350' : '#26a69a')) } }] }; }
    if (id === 'exbal' && D.cm) { const o = daily(D.cm.t, D.cm.ex, 730); return { data: [{ type: 'scatter', mode: 'lines', x: o.x, y: o.y, name: (he ? 'יתרה בבורסות ' : 'Exchange balance ') + D.A, line: { color: '#2563eb', width: 1.8 } }] }; }
    if (id === 'fng' && D.fng) { const f = D.fng.slice(-365); return { data: [{ type: 'scatter', mode: 'lines', x: f.map((q) => isoD(q[0])), y: f.map((q) => q[1]), name: 'Fear & Greed', line: { color: '#f59e0b', width: 1.6 } }], shapes: hl([25], '#ef4444').concat(hl([75], '#16a34a')), yr: [0, 100] }; }
    if (id === 'stable') { const s0 = stableSeries(D); return { data: [{ type: 'scatter', mode: 'lines', x: s0.map((q) => isoD(q[0])), y: s0.map((q) => q[1]), name: 'USDT + USDC $', line: { color: '#16a34a', width: 1.8 } }] }; }
    if (id === 'rot') { if (D.A === 'ETH' && D.ethbtc) { const e = D.ethbtc, ec = e.map((k) => k.c); return { data: [{ type: 'scatter', mode: 'lines', x: e.map((k) => isoD(k.t)), y: ec, name: 'ETH/BTC', line: { color: '#6366f1', width: 1.8 } }, { type: 'scatter', mode: 'lines', x: e.map((k) => isoD(k.t)), y: sma(ec, 50), name: 'MA50', line: { color: '#111827', width: 1.2 } }], fmt: '.5f' }; }
      const s0 = domSeries(D) || []; const o = s0.slice(-104); return { data: [{ type: 'scatter', mode: 'lines', x: o.map((q) => isoD(q[0])), y: o.map((q) => q[1]), name: 'BTC.D %', line: { color: '#f7931a', width: 1.8 } }] }; }
    if (id === 'mvrvz' && D.zHist) { const o = daily(D.zHist.t, D.zHist.z, 365 * 8); return { data: [{ type: 'scatter', mode: 'lines', x: o.x, y: o.y, name: 'MVRV Z-Score', line: { color: '#dc2626', width: 1.5 } }], shapes: hl([0], '#16a34a').concat(hl([D.A === 'BTC' ? 7 : 4], '#ef4444')) }; }
    if (id === 'nupl' && D.cm) { const o = daily(D.cm.t, D.cm.mvrv.map((m) => 1 - 1 / m), 365 * 8); return { data: [{ type: 'scatter', mode: 'lines', x: o.x, y: o.y, name: 'NUPL', line: { color: '#0ea5e9', width: 1.5 } }], shapes: hl([0, 0.25, 0.5, 0.75]) }; }
    if (id === 'cycle') { const w = D.kw; const H = ['2016-07-09', '2020-05-11', '2024-04-20'];
      return { data: [{ type: 'scatter', mode: 'lines', x: w.map((k) => isoD(k.t)), y: w.map((k) => k.c), name: D.A, line: { color: '#f7931a', width: 1.6 } }], log: true,
        shapes: H.map((h) => ({ type: 'line', x0: h, x1: h, yref: 'paper', y0: 0, y1: 1, line: { color: '#6366f1', width: 1, dash: 'dash' } })) }; }
    if (id === 'm2') { const M = D.m2; if (!M.usm2) return null; const last = M.usm2[M.usm2.length - 1][0], xs = [], ys = [];
      for (let k = 72; k >= 0; k--) { const d = new Date(last * 1000); d.setUTCMonth(d.getUTCMonth() - k); const tm = d.getTime() / 1000; const g = globalM2(Object.assign({}, M, { usm2: M.usm2.filter((q) => q[0] <= tm) })); if (g && fin(g.now)) { xs.push(isoD(tm)); ys.push(g.now / 1e12); } }
      return { data: [{ type: 'scatter', mode: 'lines', x: xs, y: ys, name: he ? 'M2 גלובלי (טריליון $)' : 'Global M2 ($T)', line: { color: '#111827', width: 1.8 } }] }; }
    if (id === 'wyck' && sig.wy) { const W0 = sig.wy, off = c.length - n, x0 = isoD(c[Math.max(W0.i0, off)].t), x1 = isoD(c[W0.i1].t);
      const ann = W0.ev ? [{ x: isoD(W0.ev.k.t), y: /spring|sow|lpsy/.test(W0.ev.e) ? W0.ev.k.l : W0.ev.k.h, text: '<b>' + W0.name + '</b>', showarrow: true, arrowhead: 2, ay: /spring|sow|lpsy/.test(W0.ev.e) ? 36 : -36, font: { size: 12, color: '#1f2430' }, bgcolor: '#fff7e6' }] : [];
      return { data: [candles], shapes: [{ type: 'rect', x0, x1, y0: W0.sup, y1: W0.res, fillcolor: 'rgba(247,147,26,.10)', line: { color: '#f7931a', width: 1, dash: 'dot' } }].concat(hl([W0.sup], '#16a34a'), hl([W0.res], '#dc2626')), ann }; }
    if (id === 'dxy' && D.dxy) { const o = D.dxy.slice(-520); return { data: [{ type: 'scatter', mode: 'lines', x: o.map((q) => isoD(q[0])), y: o.map((q) => q[1]), name: 'DXY', line: { color: '#2563eb', width: 1.6 } }] }; }
    return null;
  }
  function bigView(tr0, res) {
    const R = res.tfs.find((q) => q.tf.key === tr0.dataset.tf), sig = R && R.sigs.find((q) => q.id === tr0.dataset.sid); if (!sig) return;
    let sp; try { sp = popSpec(sig, R, res.D); } catch (e) { sp = null; } if (!sp) return; if (!window.Plotly) { needPl(() => bigView(tr0, res)); return; }
    let m = document.getElementById('sn-big');
    if (!m) { m = document.createElement('div'); m.id = 'sn-big'; m.className = 'sn-big'; m.innerHTML = '<div class="sn-big-box"><button type="button" class="sn-close sn-big-x" aria-label="Close">✕</button><div class="sn-pop-h"></div><div class="sn-big-c"></div><div class="sn-pop-t"></div></div>'; document.body.append(m);
      const close = () => { m.classList.remove('on'); }; m.querySelector('.sn-big-x').addEventListener('click', close); m.addEventListener('click', (e) => { if (e.target === m) close(); }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); }); }
    m.querySelector('.sn-pop-h').innerHTML = '<b>' + esc(tr(sig.name)) + '</b> · ' + esc(res.A) + ' · ' + tr(R.tf.name) + ' <span class="num">' + esc(sig.val) + '</span>';
    m.querySelector('.sn-pop-t').textContent = tr(sig.txt);
    m.classList.add('on');
    const H = Math.round(window.innerHeight * 0.68), host = m.querySelector('.sn-big-c'), W = host.clientWidth || Math.round(window.innerWidth * 0.86);
    const lay = { height: H, margin: { l: 10, r: 64, t: 10, b: 36 }, paper_bgcolor: '#fff', plot_bgcolor: '#fff', showlegend: true, legend: { orientation: 'h', y: 1.06, x: 0 },
      font: { family: '"Open Sans", Heebo, Arial, sans-serif', size: 12, color: '#1f2430' }, hovermode: 'x unified', bargap: 0.15,
      xaxis: sp.xnum ? { tickprefix: '$', tickformat: '~s', gridcolor: '#eef0f4' } : { type: 'date', rangeslider: { visible: false }, showgrid: false },
      yaxis: { side: 'right', gridcolor: '#eef0f4', type: sp.log ? 'log' : 'linear', tickformat: sp.fmt || (sp.xnum ? ',.0f' : '~s'), range: sp.yr }, shapes: sp.shapes || [], annotations: sp.ann || [] };
    lay.width = W; if (sp.y2) lay.yaxis2 = { overlaying: 'y', side: 'left', showgrid: false, tickformat: ',.0f' };
    host.style.height = H + 'px';
    // fixed size (no "responsive" resize observer inside the overlay); fresh plot each time
    try { window.Plotly.purge(host); } catch (_) { /* first time */ }
    requestAnimationFrame(() => { window.Plotly.newPlot(host, sp.data, lay, { displaylogo: false, modeBarButtonsToRemove: ['select2d', 'lasso2d'] }); });
  }
  function hookPopups(body, res) {
    let pop = document.getElementById('sn-pop');
    if (!pop) { pop = document.createElement('div'); pop.id = 'sn-pop'; pop.className = 'sn-pop'; pop.innerHTML = '<div class="sn-pop-h"></div><div class="sn-pop-c"></div><div class="sn-pop-t"></div>'; document.body.append(pop); }
    let timer = null, cur = null;
    const hide = () => { clearTimeout(timer); cur = null; pop.classList.remove('on'); };
    const show = (tr0) => {
      const R = res.tfs.find((q) => q.tf.key === tr0.dataset.tf), sig = R && R.sigs.find((q) => q.id === tr0.dataset.sid); if (!sig) return;
      let sp; try { sp = popSpec(sig, R, res.D); } catch (e) { console.warn(e); sp = null; }
      if (!sp) return; if (!window.Plotly) { needPl(() => { if (cur === tr0) show(tr0); }); return; }
      pop.querySelector('.sn-pop-h').innerHTML = '<b>' + esc(tr(sig.name)) + '</b> · ' + esc(res.A) + ' · ' + tr(R.tf.name) + ' <span class="sn-chip" style="background:' + BCOL[String(Math.sign(sig.s) * Math.min(2, Math.ceil(Math.abs(sig.s))))] + '">' + (sig.s > 0 ? '+' : '') + sig.s + '</span> <span class="num">' + esc(sig.val) + '</span>';
      pop.querySelector('.sn-pop-t').textContent = tr(sig.txt);
      const r = tr0.getBoundingClientRect(), H = 380, vw = window.innerWidth, w = Math.max(360, Math.min(vw - 24, vw / 2));
      pop.style.width = w + 'px'; pop.style.left = Math.round((vw - w) / 2) + 'px';
      const below = r.bottom + 10 + H + 70 < window.innerHeight; pop.style.top = (below ? r.bottom + 8 : Math.max(8, r.top - H - 78)) + 'px';
      pop.classList.add('on');
      const lay = { height: H, margin: { l: 10, r: 60, t: 10, b: 30 }, paper_bgcolor: '#fff', plot_bgcolor: '#fff', showlegend: true, legend: { orientation: 'h', y: 1.1, x: 0, font: { size: 11 } },
        font: { family: '"Open Sans", Heebo, Arial, sans-serif', size: 11, color: '#1f2430' }, hovermode: 'x unified', bargap: 0.15,
        xaxis: sp.xnum ? { showgrid: true, gridcolor: '#eef0f4', tickprefix: '$', tickformat: '~s' } : { type: 'date', rangeslider: { visible: false }, showgrid: false },
        yaxis: { side: 'right', gridcolor: '#eef0f4', type: sp.log ? 'log' : 'linear', tickformat: sp.fmt || (sp.xnum ? ',.0f' : '~s'), range: sp.yr },
        shapes: sp.shapes || [], annotations: sp.ann || [] };
      if (sp.y2) lay.yaxis2 = { overlaying: 'y', side: 'left', showgrid: false, tickformat: ',.0f' };
      window.Plotly.react(pop.querySelector('.sn-pop-c'), sp.data, lay, { displayModeBar: false, staticPlot: true });
    };
    // the trigger is the small chart (sparkline) at the end of each row; leaving it closes the popup
    // (2026-12-08, Moshe: hovering anywhere on the row opens it, not only the small chart at its end)
    body.querySelectorAll('tr[data-sid]').forEach((tr0) => {
      tr0.classList.add('sn-hov');
      tr0.addEventListener('mouseenter', () => { cur = tr0; clearTimeout(timer); timer = setTimeout(() => { if (cur === tr0) show(tr0); }, 250); });
      tr0.addEventListener('mouseleave', hide);
      tr0.addEventListener('click', (e) => { if (e.target.closest('a,button,input')) return; if (pop.classList.contains('on') && cur === tr0) hide(); else { cur = tr0; show(tr0); } });
    });
    window.addEventListener('scroll', hide, { passive: true });
  }

  // ---------- alerts: browser notifications while the site is open in a tab (no server, no account) ----------
  const ALK = 'alerts-cfg-v1', ALS = 'alerts-state-v1', ALG = 'alerts-log-v1';
  // ---------- alert set v2 (2026-12-08, Moshe approved "everything"): by horizon, with tier (1 = ⭐ critical, 2 = regular, 3 = info), an explanation and the original data sources ----------
  const SRC = {
    risk: [L('מודל הסיכון שלנו (בהשראת Into The Cryptoverse)', 'Our risk model (inspired by Into The Cryptoverse)'), 'https://app.intothecryptoverse.com/'],
    cm: ['CoinMetrics', 'https://charts.coinmetrics.io/'], bg: ['BGeometrics', 'https://charts.bgeometrics.com/'],
    bc: ['blockchain.com', 'https://www.blockchain.com/explorer/charts'], fred: ['FRED (St. Louis Fed)', 'https://fred.stlouisfed.org/'],
    dxy: ['Yahoo Finance · DXY', 'https://finance.yahoo.com/quote/DX-Y.NYB/'], gold: ['Yahoo Finance · Gold', 'https://finance.yahoo.com/quote/GC=F/'],
    fng: ['alternative.me · Fear & Greed', 'https://alternative.me/crypto/fear-and-greed-index/'], bnf: ['Binance Futures', 'https://www.binance.com/en/futures/funding-history/perpetual/real-time-funding-rate'],
    cb: ['Coinbase', 'https://www.coinbase.com/price/bitcoin'], cmc: ['CoinMarketCap · Dominance', 'https://coinmarketcap.com/charts/bitcoin-dominance/'],
    fomc: ['Federal Reserve · FOMC calendar', 'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'], bls: ['BLS · release schedule', 'https://www.bls.gov/schedule/'],
    llama: ['DefiLlama · Stablecoins', 'https://defillama.com/stablecoins'], yt: ['YouTube · Benjamin Cowen', 'https://www.youtube.com/@benjaminjcowen'],
    bnspot: ['Binance · Spot', 'https://www.binance.com/en/markets/overview'], cgath: ['CoinGecko · ATH', 'https://www.coingecko.com/'],
  };
  const site = (id, he0, en0) => [L(he0, en0), 'index.html#c-' + id];
  const ALMETA = {
    avwap: { t: 2, info: L('המחיר חוצה את ה-VWAP המעוגן משיא 4 השנים או משפל 4 השנים (נרות שבועיים).\nלמה: VWAP מעוגן הוא מחיר העלות הממוצע של כל מי שקנה מאז השיא או השפל. מעליו הקונים האלה ברווח ומגינים עליו (תמיכה), מתחתיו הם בהפסד ומוכרים כשהמחיר חוזר אליו (התנגדות).\nמה זה מסמן: ↑ חזרה מעל ה-VWAP מהשיא = מי שקנה בשיא כבר לא בהפסד, אחד הסימנים החזקים שהשוק הדובי נגמר. ↓ ירידה מתחת ל-VWAP מהשפל = גם הקונים מהתחתית בהפסד: חולשה.', 'Price crosses the anchored VWAP from the 4-year high or the 4-year low (weekly candles).\nWhy: an anchored VWAP is the average cost of everyone who bought since that high or low. Above it those buyers are in profit and defend it (support); below it they are at a loss and sell into it (resistance).\nWhat it signals: ↑ reclaiming the VWAP from the high = top buyers are no longer at a loss, one of the strongest signs a bear market is over. ↓ losing the VWAP from the low = even bottom buyers are under water: weakness.'),
      src: [[L('נפח וזרימה · VWAP מעוגן', 'Volume & flow · anchored VWAP'), 'flow.html?tf=1w'], SRC.bn || ['Binance', 'https://www.binance.com/']] },
    cvdflow: { t: 3, info: L('סטייה בין המחיר ל-CVD היומי (30 ימים): המחיר עלה אבל המוכרים האגרסיביים חזקים יותר, או המחיר ירד אבל הקונים האגרסיביים חזקים יותר.\nלמה: CVD מראה מי באמת דוחף את המחיר. עלייה בלי קונים אגרסיביים נוטה להיכשל; ירידה שהקונים "סופגים" היא ספיגה בסגנון וויקוף.\nמה זה מסמן: ↓ סטייה דובית = אזהרה שהעלייה חלשה. ↑ ספיגה = סימן לצבירה אם המחיר מפסיק לרדת.', 'A divergence between price and the daily CVD (30 days): price rose but aggressive sellers were stronger, or price fell but aggressive buyers were stronger.\nWhy: CVD shows who really pushes price. A rise without aggressive buyers tends to fail; a fall that buyers absorb is Wyckoff-style absorption.\nWhat it signals: ↓ bearish divergence = a warning the rise is weak. ↑ absorption = an accumulation sign if price stops falling.'),
      src: [[L('נפח וזרימה · CVD', 'Volume & flow · CVD'), 'flow.html?tf=1d'], SRC.bn || ['Binance', 'https://www.binance.com/']] },
    stage: { t: 1, info: L('מונה 12 תנאי התחתית של בנג\'מין כהן (סיכון און-צ\'יין, מדד סיכון, ממומש/מאוזן, מחזור, נזילות, כניעה, הפסד ממומש, ETF, דולר, סטייבלקוינים, ביטקוין/זהב, רוחב) עובר שלב: 0–3 / 4–6 / 7–9 / 10–12.\nלמה: זו ההחלטה המרכזית בשיטה שלו, והיא קובעת את גודל הפוזיציה.\nמה זה מסמן: 7–9 = "תהליך תחתית", צבירה הדרגתית. 10–12 = תחתית מתקדמת, ו-12 החודשים שאחרי היו היסטורית חיוביים. ירידה מ-7+ ל-4–6 אחרי עלייה במחיר = ↑ התאוששות.', 'The count of Benjamin Cowen\'s 12 bottom conditions moves stage: 0–3 / 4–6 / 7–9 / 10–12.\nWhy: it is the central decision of his method and sets position size.\nWhat it signals: 7–9 = "bottoming process", accumulate gradually. 10–12 = an advanced bottom; the next 12 months were historically positive. A drop from 7+ to 4–6 after a price rise = ↑ recovery.'),
      src: [[L('תמונת מצב · המדדים של כהן', 'Snapshot · Cowen\'s indicators'), 'snapshot.html#cowen'], SRC.yt] },
    riskstep: { t: 1, info: L('מדד הסיכון המשוקלל חוצה 0.20, 0.25, 0.30, 0.40, 0.50 או 0.60; סיכון און-צ\'יין חוצה 0.10.\nלמה: שיטת ה-DCA הדינמי של כהן מגדירה כמה לקנות בכל מדרגה.\nמה זה מסמן: מתחת ל-0.4 קונים, ובכל מדרגה למטה מגדילים. 0.5–0.6 לא עושים כלום. מעל 0.6 מממשים בהדרגה. סיכון און-צ\'יין מתחת ל-0.10 = אזור תחתית מחזור; חזרה מעליו = סוף תהליך התחתית.', 'Summary risk crosses 0.20, 0.25, 0.30, 0.40, 0.50 or 0.60; on-chain risk crosses 0.10.\nWhy: Cowen\'s dynamic DCA sets how much to buy at each step.\nWhat it signals: below 0.4 buy, more at each lower step; 0.5–0.6 do nothing; above 0.6 sell gradually. On-chain risk below 0.10 = cycle-bottom zone; back above = the bottoming process is over.'),
      src: [site('risk', 'מדד הסיכון', 'Risk metric'), site('riskonchain', 'סיכון און-צ\'יין', 'On-chain risk'), SRC.risk] },
    valx: { t: 2, info: L('כמה מתוך מדדי השווי הקלאסיים נמצאים יחד בקיצון: MVRV Z (מתחת ל-0 / מעל 7), NUPL (מתחת ל-0 / מעל 0.75), Puell (מתחת ל-0.5 / מעל 4), מכפיל ממוצע שנתיים (מתחת לממוצע / מעל פי 5), Rainbow (פסים תחתונים / עליונים), Pi Cycle (חציה = שיא).\nלמה: מדד אחד בקיצון הוא רעש; 4 יחד הופיעו רק בתחתיות ובשיאים של מחזורים.\nמה זה מסמן: 4+ בצד הזול = אזור תחתית היסטורי (↑ לשנה הקרובה). 4+ בצד היקר = אזור שיא (↓), זמן למימוש הדרגתי.', 'How many classic valuation metrics are at an extreme together: MVRV Z (below 0 / above 7), NUPL (below 0 / above 0.75), Puell (below 0.5 / above 4), 2-year MA multiplier, Rainbow, Pi Cycle.\nWhy: one metric at an extreme is noise; 4 together appeared only at cycle bottoms and tops.\nWhat it signals: 4+ cheap = a historical bottom zone (↑ over the next year). 4+ expensive = a top zone (↓), time to take profits gradually.'),
      src: [site('mvrvz', 'MVRV Z-Score', 'MVRV Z-Score'), site('nupl', 'NUPL', 'NUPL'), site('puell', 'Puell Multiple', 'Puell Multiple'), SRC.cm, SRC.bc] },
    floors: { t: 1, info: L('המחיר חוצה את המחיר הממומש, המחיר המאוזן, או מתקרב ל-85% מהמחיר הטרמינלי.\nלמה: ברמות האלה נקבעו תחתיות 2015, 2018 ו-2022, והטרמינלי סימן שיאים.\nמה זה מסמן: מתחת לממומש = תהליך התחתית. מתחת למאוזן = הרצפה העמוקה ביותר. חזרה מעל הממומש = ↑ סוף תהליך התחתית. קרוב לטרמינלי = ↓ סיכון שיא.', 'Price crosses the realized or balanced price, or nears 85% of the terminal price.\nWhy: the 2015, 2018 and 2022 lows formed at these levels; the terminal price marked tops.\nWhat it signals: below realized = bottoming process; below balanced = the deepest floor; back above realized = ↑ end of the bottoming process; near terminal = ↓ top risk.'),
      src: [site('floors', 'רצפות ותקרות מחיר', 'Price floors and ceilings'), SRC.bg, SRC.cm] },
    bull: { t: 1, info: L('סגירה שבועית מעל ממוצע 200 השבועות ומעל רצועת התמיכה של השוק השורי (ממוצע 20 שבועות ו-EMA של 21 שבועות), או חזרה מתחתיהם.\nלמה: לפי כהן זה האישור הראשון שהשוק הדובי נגמר.\nמה זה מסמן: ↑ מעל שניהם = מעבר מ"צבירה" ל"החזקה ורכיבה על המגמה". ↓ מתחת לשניהם = השוק הדובי בתוקף.', 'A weekly close above the 200-week average and the bull market support band (20-week SMA and 21-week EMA), or back below them.\nWhy: per Cowen, the first confirmation the bear market is over.\nWhat it signals: ↑ above both = from "accumulate" to "hold and ride the trend". ↓ below both = the bear market is on.'),
      src: [site('wma200', 'ממוצע 200 שבועות', '200-week MA'), site('bmsb', 'רצועת התמיכה של השוק השורי', 'Bull market support band'), SRC.cm] },
    cycletime: { t: 2, info: L('תזכורת בתחילת הרבעון הרביעי של שנת אמצע, ב-1 בינואר שאחריה, וכחודש לפני ההאלווינג הבא (בערך אפריל 2028).\nלמה: זה התזמון ההיסטורי של תחתית המחזור והתחלת ההתאוששות.\nמה זה מסמן: ↔ תזמון בלבד: "החלון לתחתית נפתח" או "נסגר".', 'A reminder at the start of Q4 of a midterm year, on the following 1 January, and about a month before the next halving (around April 2028).\nWhy: the historical timing of the cycle low and the recovery.\nWhat it signals: ↔ timing only: "the bottom window opens" or "closes".'),
      src: [site('quarters', 'תשואות רבעוניות לפי שנת המחזור', 'Quarterly returns by cycle year'), site('halving', 'האלווינג', 'Halving'), SRC.yt] },
    capit: { t: 1, info: L('2 לפחות מתוך 4 יחד: שבוע בנפח פי 2 ומעלה עם ירידה, גל הפסד ממומש פי 3, Hash Ribbons בכניעת כורים, המחיר מתחת לעלות החשמל של הכרייה.\nלמה: לפי כהן כניעה היא "תנאי הכרחי" לתחתית קשיחה.\nמה זה מסמן: ↓ בימים הקרובים (פאניקה), ↑ לחודשים הבאים. לפרוס קניות, לא בבת אחת.', 'At least 2 of 4 together: a week of 2×+ volume with a fall, a 3× realized-loss wave, Hash Ribbons miner capitulation, price below the mining electricity cost.\nWhy: per Cowen capitulation is a "necessary condition" for a hard low.\nWhat it signals: ↓ in the coming days (panic), ↑ for the months after. Spread buys, not all at once.'),
      src: [site('capvol', 'נפח כניעה', 'Capitulation volume'), site('rloss', 'הפסד ממומש', 'Realized loss'), site('hash', 'Hash Ribbons', 'Hash Ribbons'), SRC.bc, SRC.bg] },
    endcap: { t: 1, info: L('Hash Ribbons נותן סיגנל קנייה (סוף כניעת הכורים), או המחיר חוזר מעל עלות החשמל של הכרייה.\nלמה: הכורים מפסיקים למכור בכוח, והלחץ נחלש.\nמה זה מסמן: ↑ אחד מאותות הקנייה הטובים היסטורית לטווח בינוני: התחתית המקומית מאחורינו.', 'Hash Ribbons gives a buy signal (end of miner capitulation), or price gets back above the mining electricity cost.\nWhy: miners stop forced selling and the pressure eases.\nWhat it signals: ↑ historically one of the better medium-term buy signals: the local low is behind us.'),
      src: [site('hash', 'Hash Ribbons', 'Hash Ribbons'), site('efloor', 'רצפת עלות החשמל', 'Electric floor'), SRC.bc] },
    flows: { t: 2, info: L('שלושה מדדי זרימה: שבוע של כניסות או יציאות בקרנות ה-ETF, שינוי של 30 יום בשווי הסטייבלקוינים, ממוצע 24 שעות של Coinbase Premium. התראה כשרובם (2 מתוך 3) הופכים לחיוביים או לשליליים.\nלמה: מי קונה ומי מוכר בפועל.\nמה זה מסמן: ↑ 2+ חיוביים = הביקוש חוזר. ↓ 2+ שליליים = לחץ מכירה שמאריך את התיקון.', 'Three flow gauges: a week of ETF inflows or outflows, the 30-day change in stablecoin market cap, the 24-hour Coinbase Premium. Alerts when most (2 of 3) turn positive or negative.\nWhy: who is actually buying and selling.\nWhat it signals: ↑ 2+ positive = demand returning. ↓ 2+ negative = selling pressure extending the correction.'),
      src: [site('etfflow', 'תנועות כסף בקרנות ה-ETF', 'Spot ETF flows'), site('cbprem', 'Coinbase Premium', 'Coinbase Premium'), SRC.bg, SRC.llama, SRC.cb] },
    macro: { t: 2, info: L('שלושה מדדי מאקרו: הדולר (התהפך מההתנגדות 105–106 או צמוד אליה), צמיחת M2 הגלובלי ב-3 חודשים (מעל ‎+0.8% או שלילית), יחס ביטקוין/זהב (סביב 10 = זול). התראה כשרובם הופכים לרוח גבית או לרוח נגדית.\nלמה: לפי כהן המאקרו קובע מתי מתחיל שוק שורי.\nמה זה מסמן: ↑ רוח גבית = תנאים לעלייה. ↓ רוח נגדית = צפוי בסיס ארוך.', 'Three macro gauges: the dollar (turned from 105–106 resistance, or pinned there), 3-month global M2 growth (above +0.8% or negative), BTC/gold (around 10 = cheap). Alerts when most turn into a tailwind or headwind.\nWhy: per Cowen macro decides when a bull market starts.\nWhat it signals: ↑ tailwind = conditions for a rally. ↓ headwind = a long base is likely.'),
      src: [site('dxy', 'מדד הדולר', 'Dollar index'), site('gliq', 'נזילות גלובלית', 'Global liquidity'), site('btcgold', 'ביטקוין מול זהב', 'Bitcoin vs gold'), SRC.dxy, SRC.fred, SRC.gold] },
    breadth: { t: 2, info: L('רוחב שוק (אחוז המטבעות מעל ממוצע 200 יום) חוצה 20%, 40% או 80%; דומיננטיות ביטקוין מעל 60% ועולה.\nלמה: האם העלייה רחבה, והאם יש מקום לאלטים.\nמה זה מסמן: חזרה מעל 40% = ↑ התאוששות רחבה. מעל 80% = ↓ שוק מתוח. דומיננטיות עולה מעל 60% = להימנע מאלטים.', 'Market breadth (% of coins above their 200-day) crosses 20%, 40% or 80%; bitcoin dominance above 60% and rising.\nWhy: is the rally broad, and is there room for alts.\nWhat it signals: back above 40% = ↑ broad recovery. Above 80% = ↓ stretched. Dominance rising above 60% = avoid alts.'),
      src: [site('breadth', 'רוחב שוק', 'Market breadth'), site('dominance', 'דומיננטיות', 'Dominance'), SRC.cm, SRC.cmc] },
    biasd: { t: 2, info: L('תמונת המצב היומית או השבועית מחליפה כיוון (שורי / ניטרלי / דובי).\nלמה: 12 אותות טכניים, און-צ\'יין ונגזרים יחד.\nמה זה מסמן: ↑ או ↓ לשבועות הקרובים, עם הרמה שמבטלת את המסקנה.', 'The daily or weekly snapshot changes direction.\nWhy: 12 technical, on-chain and derivatives signals together.\nWhat it signals: ↑ or ↓ for the coming weeks, with the level that invalidates the view.'),
      src: [[L('תמונת מצב', 'Snapshot'), 'snapshot.html'], SRC.bnf, SRC.cm] },
    inv: { t: 1, info: L('המחיר חוצה את רמת הביטול של המסקנה בגרף 4 השעות, היומי או השבועי.\nלמה: זה ה"סטופ" של המסקנה.\nמה זה מסמן: המסקנה כבר לא תקפה: לצאת מהעסקה או לחכות לתמונת מצב חדשה.', 'Price crosses the invalidation level of the 4H, daily or weekly view.\nWhy: it is the view\'s stop.\nWhat it signals: the view is no longer valid: exit the trade or wait for a new snapshot.'),
      src: [[L('תמונת מצב', 'Snapshot'), 'snapshot.html'], SRC.bnf] },
    squeeze: { t: 2, info: L('2 לפחות מתוך 3: Funding קיצוני (מעל 0.05% או מתחת ל-0.03%-), יחס מינוף בשיא של 90 יום, עומס חד-צדדי של לונגים או שורטים.\nלמה: שוק ממונף "מנקה" את הצד העמוס.\nמה זה מסמן: צפויה תנועה חדה נגד הצד העמוס בימים הקרובים. בלי מינוף.', 'At least 2 of 3: extreme funding (above 0.05% or below −0.03%), leverage at a 90-day high, strongly crowded longs or shorts.\nWhy: a leveraged market flushes the crowded side.\nWhat it signals: a sharp move against the crowded side is likely within days. No leverage.'),
      src: [site('leverage', 'מינוף', 'Leverage'), SRC.bnf] },
    fng: { t: 3, info: L('פחד ותאוות בצע מתחת ל-20 או מעל 80.\nלמה: תחתיות נבנות בפחד, שיאים בחמדנות.\nמה זה מסמן: פחד קיצוני = ↑ הזדמנות לטווח בינוני. חמדנות קיצונית = ↓ זהירות.', 'Fear & Greed below 20 or above 80.\nWhy: lows form in fear, tops in greed.\nWhat it signals: extreme fear = ↑ a medium-term opportunity. Extreme greed = ↓ caution.'),
      src: [site('fng', 'פחד ותאוות בצע', 'Fear & Greed'), SRC.fng] },
    macrocal: { t: 2, info: L('תזכורת יום לפני החלטת ריבית של הפד (FOMC), מדד המחירים לצרכן (CPI) ודוח התעסוקה בארה"ב, ואחרי הפרסום הערך החדש כשהוא מגיע.\nלמה: אלה הימים עם התנודות החדות ביותר.\nמה זה מסמן: ↔ "מחר יום תנודתי": להקטין סיכון, לא לפתוח פוזיציה ממונפת.', 'A reminder the day before a Fed rate decision (FOMC), US CPI and the jobs report, and the new value once it is published.\nWhy: these are the most volatile days.\nWhat it signals: ↔ "tomorrow is volatile": reduce risk, no new leveraged positions.'),
      src: [site('macroboard', 'לוח המאקרו', 'Macro board'), SRC.fomc, SRC.bls, SRC.fred] },
    bias4h: { t: 3, info: L('תמונת המצב של 4 שעות מחליפה כיוון.\nלמה: לסוחרים בטווח הקצר.\nמה זה מסמן: ↑ או ↓ לימים הקרובים.', 'The 4-hour snapshot changes direction.\nWhy: for short-term traders.\nWhat it signals: ↑ or ↓ for the coming days.'), src: [[L('תמונת מצב', 'Snapshot'), 'snapshot.html#tf-h4'], SRC.bnf] },
    newhighs: { t: 2, info: L('אחד מ-100 המטבעות הגדולים (שנסחרים מול USDT בבינאנס, בלי מטבעות יציבים ומטבעות עטופים) עשה היום שיא חדש: של חודש, 3 חודשים, 6 חודשים, 52 שבועות או כל הזמנים. כל הקריטריונים שהמטבע עומד בהם מופיעים.\nקריטריון: הגבוה של הנר היומי של היום (UTC) גבוה מהגבוה של כל הימים בחלון שלפניו. מטבע בלי מספיק היסטוריה לא נבדק בחלון הזה.\nחלון, צליל והתראת מערכת קופצים רק על 52 שבועות או כל הזמנים; השאר נרשמים בפעמון בשקט.\nלפי וויקוף: אחרי סגירת היום נבדק אם הנר נסגר מעל השיא הקודם (✅ פריצה שהתקבלה, אפשר SOS) או חזר מתחת (⚠️ חשד ל-UT, פריצת שווא). נפח יחסי גבוה תומך בפריצה.', 'One of the 100 largest coins (trading against USDT on Binance, no stablecoins or wrapped coins) made a new high today: 1 month, 3 months, 6 months, 52 weeks or all time. Every criterion the coin meets is listed.\nCriterion: today\'s daily high (UTC) is above the high of every day in the window before it. A coin without enough history is not checked in that window.\nA pop-up, sound and system notification only for 52 weeks or all time; the rest go into the bell quietly.\nWyckoff: after the day closes it is checked whether the candle closed above the old high (✅ breakout accepted, possible SOS) or fell back below (⚠️ possible UT, false breakout). High relative volume supports the breakout.'), src: [[L('שיאים חדשים בדף האלטקוינים', 'New highs on the altcoins page'), 'alts.html#newhighs'], SRC.bnspot, SRC.cgath] },
    videos: { t: 3, info: L('סיכום חדש של סרטון של בנג\'מין כהן, Crypto Crew University או CryptoHyper.', 'A new video summary from Benjamin Cowen, Crypto Crew University or CryptoHyper.'), src: [[L('סיכומי סרטונים', 'Video summaries'), 'videos/'], SRC.yt] },
    weekly: { t: 3, info: L('סיכום שבועי (ראשון בבוקר): שלב המחזור, אילו תנאים השתנו, ההתראות של השבוע והסרטונים החדשים.', 'A weekly summary (Sunday morning): cycle stage, which conditions changed, the week\'s alerts and new videos.'), src: [[L('הסיכום השבועי', 'Weekly summary'), 'weekly.html']] },
  };
  // ---------- expanded alert explanations (Moshe 2026-12-08: "the explanations should be fuller, not a summary") ----------
  // Every alert now carries four sections: what this indicator is and why it matters (ALMETA.info), the wider picture right
  // now (Cowen's board), what to watch from here (what confirms / what cancels), and what to do in practice.
  const ALNEXT = {
    avwap: [L('מה לעקוב: חצייה שבועית אחת יכולה להיות מלכודת. אישור: שתי סגירות שבועיות ברציפות מעבר לקו, ובדיקה חוזרת שלו מהצד השני (Retest). ככל שהקו משתטח, החצייה משמעותית יותר.', 'What to watch: one weekly cross can be a trap. Confirmation: two weekly closes in a row beyond the line and a retest from the other side. The flatter the line, the more meaningful the cross.'),
      L('בפועל: מעל ה-VWAP מהשיא — אפשר לעבור מצבירה להחזקה, עם הקו כרמת סטופ. מתחת ל-VWAP מהשפל — להקטין סיכון ולחכות לחזרה מעליו. בעמוד "נפח וזרימה" רואים את כל העוגנים והרצועות.', 'In practice: above the VWAP from the high — move from accumulating to holding, with the line as a stop level. Below the VWAP from the low — reduce risk and wait for a reclaim. The "Volume & flow" page shows every anchor and band.')],
    cvdflow: [L('מה לעקוב: האם המחיר מאשר את הסטייה. בסטייה דובית — שבירה של השפל האחרון מאשרת. בספיגה — הפסקת הירידה ושבירה של שיא מקומי מאשרת (במונחי וויקוף: Spring ואז SOS).', 'What to watch: whether price confirms. Bearish divergence — a break of the last low confirms. Absorption — the decline stopping and a local high breaking confirms (Wyckoff: Spring then SOS).'),
      L('בפועל: סטייה היא אזהרה, לא איתות כניסה. להדק סטופים בסטייה דובית; בספיגה לחכות לאישור לפני כניסה.', 'In practice: a divergence is a warning, not an entry. Tighten stops on bearish divergence; on absorption wait for confirmation before entering.')],
    stage: [L('מה לעקוב: אם המונה ממשיך לעלות לכיוון 10–12, התחתית מתבססת ואפשר להגדיל את הצבירה. אם הוא חוזר למטה אחרי עלייה במחיר, זה בדרך כלל אומר שהתחתית כבר מאחורינו והמחיר עלה מעל הרצפות. מה שמבטל את התמונה: שבירה של המחיר המאוזן עם נפח גבוה, שמאריכה את תהליך התחתית.', 'What to watch: if the count keeps rising toward 10–12 the low is setting in and accumulation can grow. If it falls back after a price rise, the low is usually behind us and price has lifted above the floors. What cancels it: a break of the balanced price on heavy volume, which extends the bottoming process.'),
      L('בפועל: 0–3 = לא קונים בכוח. 4–6 = קנייה קטנה והדרגתית. 7–9 = צבירה הדרגתית (DCA) בגודל רגיל. 10–12 = הצבירה הגדולה ביותר בשיטה. אף פעם לא הכל בבת אחת: כהן מחלק את הקנייה לאורך חודשים.', 'In practice: 0–3 = no forced buying. 4–6 = small gradual buys. 7–9 = regular-size gradual accumulation (DCA). 10–12 = the method\'s largest accumulation. Never all at once: Cowen spreads buying over months.')],
    riskstep: [L('מה לעקוב: מדד הסיכון זז לאט, ולכן מעבר מדרגה הוא שינוי אמיתי ולא רעש יומי. כדאי לבדוק שהמדרגה מחזיקה כמה ימים. בכיוון מטה: כל מדרגה נמוכה יותר מגדילה את הקנייה. בכיוון מעלה: מעבר של 0.5 מסיים את שלב הקנייה, ו-0.6 מתחיל את שלב המימוש.', 'What to watch: the risk metric moves slowly, so a step crossing is a real change, not daily noise. Check that the step holds for a few days. Downward: each lower step increases buying. Upward: crossing 0.5 ends the buying phase and 0.6 starts the selling phase.'),
      L('בפועל (DCA דינמי של כהן): מתחת ל-0.4 קונים סכום קבוע כל שבוע, ומגדילים ב-0.3, 0.25 ו-0.20. בין 0.5 ל-0.6 לא עושים כלום. מעל 0.6 מוכרים בהדרגה, וככל שהסיכון עולה מוכרים יותר. סיכון און-צ\'יין מתחת ל-0.10 הוא האזור הזול ביותר במחזור.', 'In practice (Cowen\'s dynamic DCA): below 0.4 buy a fixed amount each week, more at 0.3, 0.25 and 0.20. Between 0.5 and 0.6 do nothing. Above 0.6 sell gradually, more as risk rises. On-chain risk below 0.10 is the cheapest zone of the cycle.')],
    valx: [L('מה לעקוב: כמה מדדים נשארים בקיצון ולכמה זמן. בתחתיות הקודמות המדדים נשארו בצד הזול שבועות עד חודשים. חזרה מהקיצון לא אומרת שהמגמה התהפכה, רק שהמחיר כבר לא זול או יקר בצורה חריגה.', 'What to watch: how many indicators stay extreme and for how long. At past lows they stayed on the cheap side for weeks to months. Leaving the extreme does not mean the trend reversed, only that price is no longer unusually cheap or expensive.'),
      L('בפועל: 4 ומעלה בצד הזול = אזור צבירה ארוך טווח, היסטורית עם תשואה חיובית בשנה שאחרי. 4 ומעלה בצד היקר = זמן לממש בהדרגה ולא להיכנס לפוזיציות חדשות. שימו לב: במחזור האחרון מדדי השיא לא הגיעו לספים שלהם, ולכן בצד היקר כדאי לא לחכות לכל הארבעה.', 'In practice: 4+ on the cheap side = a long-term accumulation zone, historically with a positive following year. 4+ on the expensive side = time to take profits gradually and avoid new positions. Note: in the last cycle the top indicators never reached their thresholds, so on the expensive side do not wait for all four.')],
    floors: [L('מה לעקוב: שלוש רמות. (1) המחיר המאוזן היא הרצפה העמוקה ביותר: שבירה שלו עם נפח גבוה הייתה בעבר הכניעה הסופית. (2) המחיר הממומש הוא העלות הממוצעת של כל המחזיקים: חזרה וסגירה שבועית מעליו סימנה בעבר את סוף תהליך התחתית. (3) ממוצע השוק האמיתי (True Market Mean) מעל הממומש: חזרה מעליו היא אישור למגמה עולה. בדרך כלל המחיר "מתנדנד" בין המאוזן לממומש כמה חודשים לפני שיוצא למעלה.', 'What to watch: three levels. (1) The balanced price is the deepest floor: breaking it on heavy volume was the final capitulation in the past. (2) The realized price is all holders\' average cost: getting back above it with a weekly close marked the end of the bottoming process. (3) The True Market Mean above realized: reclaiming it confirms an uptrend. Price usually swings between balanced and realized for a few months before breaking up.'),
      L('בפועל: בין המאוזן לממומש = אזור הצבירה של תחתיות 2015, 2018 ו-2022, קונים בהדרגה. מתחת למאוזן = הזדמנות נדירה, אבל גם סימן לכאב נוסף בטווח הקצר, ולכן גם שם קונים בחלקים. מעל הממומש = שלב ההתאוששות: ממשיכים לצבור בגודל קטן יותר ומחכים לאישור מעל ממוצע השוק.', 'In practice: between balanced and realized = the accumulation zone of the 2015, 2018 and 2022 lows; buy gradually. Below balanced = a rare opportunity but also more short-term pain, so buy in parts there too. Above realized = the recovery phase: keep accumulating smaller and wait for confirmation above the market mean.')],
    bull: [L('מה לעקוב: אישור צריך סגירה שבועית, לא יומית. חזרה מתחת לרצועה אחרי סגירה מעליה בשבוע הבא מבטלת את האות. האות החזק ביותר הוא כשהרצועה עצמה מתחילה לעלות.', 'What to watch: confirmation needs a weekly close, not a daily one. Falling back below the band the following week cancels it. The strongest signal is when the band itself starts rising.'),
      L('בפועל: מעל שניהם = שוק שורי, מחזיקים ולא ממהרים למכור. מתחת לשניהם = שוק דובי: לא משתמשים במינוף ומצמצמים פוזיציות לטווח קצר. בתחתית, החזרה הראשונה מעל הרצועה הייתה בעבר נקודה טובה לצבירה אחרונה לפני שהמחיר ברח.', 'In practice: above both = a bull market; hold and do not rush to sell. Below both = a bear market: no leverage, smaller short-term positions. At a low, the first reclaim of the band was a good last accumulation point before price ran.')],
    cycletime: [L('מה לעקוב: התזמון הוא מסגרת, לא טריגר. מה שקובע הוא אם המדדים (רצפות, סיכון, כניעה) מתיישרים עם התזמון. כשגם התזמון וגם המדדים אומרים "תחתית", הסיכוי ההיסטורי היה הגבוה ביותר.', 'What to watch: timing is a frame, not a trigger. What matters is whether the indicators (floors, risk, capitulation) line up with it. When both timing and indicators say "low", the historical odds were highest.'),
      L('בפועל: ברבעון הרביעי של שנת האמצע כהן מגביר את הצבירה. בשנה שלפני ההאלווינג הוא ממשיך להחזיק. אחרי ההאלווינג מתחילים לתכנן את שלב המימוש לפי מדד הסיכון.', 'In practice: in Q4 of the midterm year Cowen steps up accumulation. In the year before the halving he keeps holding. After the halving he starts planning the selling phase by the risk metric.')],
    capit: [L('מה לעקוב: כניעה אמיתית מגיעה בגלים. אחרי גל ראשון בדרך כלל יש התאוששות ואז בדיקה חוזרת של השפל. הסימן לסוף הכניעה: שפל חדש עם נפח נמוך יותר והפסדים ממומשים קטנים יותר (המוכרים "נגמרים").', 'What to watch: real capitulation comes in waves. After a first wave there is usually a bounce and then a retest of the low. The sign it is ending: a new low on lower volume and smaller realized losses (sellers "run out").'),
      L('בפועל: בכניעה לא מנסים לתפוס את השפל המדויק. קונים בחלקים לאורך הגל, ושומרים כסף לבדיקה החוזרת. בלי מינוף: בכניעה המחיר יכול לרדת עוד 10–20% בימים ספורים.', 'In practice: do not try to catch the exact low during capitulation. Buy in parts across the wave and keep cash for the retest. No leverage: price can fall another 10–20% in days.')],
    endcap: [L('מה לעקוב: האם האות מחזיק. Hash Ribbons יכול לתת אות קנייה ואז לחזור לכניעה אם המחיר ממשיך לרדת. אישור טוב יותר: המחיר נשאר מעל עלות הכרייה כמה שבועות.', 'What to watch: whether the signal holds. Hash Ribbons can give a buy and then fall back into capitulation if price keeps dropping. Better confirmation: price staying above mining cost for several weeks.'),
      L('בפועל: היסטורית אות קנייה של Hash Ribbons היה מהאותות הטובים לטווח של 6–12 חודשים. זה מקום להגדיל צבירה, לא להיכנס במינוף.', 'In practice: historically a Hash Ribbons buy was one of the better signals for the following 6–12 months. A place to increase accumulation, not to use leverage.')],
    flows: [L('מה לעקוב: עקביות. יום אחד של כניסות או יציאות הוא רעש; שבועיים באותו כיוון הם מגמה. הכי חזק: כניסות לקרנות + פרמיה חיובית בקוינבייס + סטייבלקוינים שגדלים, כולם יחד.', 'What to watch: consistency. One day of inflows or outflows is noise; two weeks in the same direction is a trend. Strongest: ETF inflows + a positive Coinbase premium + growing stablecoins, all together.'),
      L('בפועל: כשהכסף נכנס, ירידות נוטות להיקנות מהר. כשהכסף יוצא, עליות נוטות להימכר. זה מדד לטווח של שבועות, לא להחלטה על כל הפוזיציה.', 'In practice: when money comes in, dips tend to be bought quickly. When money leaves, rallies tend to be sold. A gauge for weeks, not for the whole position.')],
    macro: [L('מה לעקוב: הדולר והנזילות הם הרוח הגבית או הנגדית של כל נכסי הסיכון. היפוך של הדולר מטה מההתנגדות שלו ו-M2 שגדל מחדש הם שני התנאים שקדמו לעליות הגדולות של ביטקוין.', 'What to watch: the dollar and liquidity are the tailwind or headwind for all risk assets. The dollar turning down from resistance and M2 growing again were the two conditions before bitcoin\'s big rallies.'),
      L('בפועל: מאקרו תומך = אפשר להחזיק יותר סיכון. מאקרו מכביד = לצפות לבסיס ארוך גם אחרי התחתית. ראו גם את לוח המאקרו, שמסכם 18 מדדים.', 'In practice: supportive macro = more risk can be held. Weighing macro = expect a long base even after the low. See the macro board, which sums up 18 indicators.')],
    breadth: [L('מה לעקוב: רוחב מתחת ל-20% הוא מכירת יתר רחבה. חזרה מעל 40% אומרת שההתאוששות מתרחבת. מעל 80% השוק מתוח. דומיננטיות ביטקוין שעולה מעל 60% אומרת שהכסף מתרכז בביטקוין.', 'What to watch: breadth below 20% is broad oversold. Back above 40% means the recovery is widening. Above 80% the market is stretched. Bitcoin dominance rising above 60% means money concentrates in bitcoin.'),
      L('בפועל: ברוחב נמוך ודומיננטיות עולה, ביטקוין עדיף על אלטים. עונת אלטים צריכה רוחב שמתרחב ודומיננטיות שיורדת (ראו את לוח הרוטציה בעמוד האלטקוינים).', 'In practice: with low breadth and rising dominance, bitcoin is preferred over alts. An altseason needs widening breadth and falling dominance (see the rotation board on the altcoins page).')],
    biasd: [L('מה לעקוב: האם השינוי מחזיק גם בסגירה הבאה, ואיזה אותות התהפכו. שינוי שנשען על אות אחד חלש פחות משינוי של כמה אותות יחד. כדאי לבדוק את רמת הביטול שמופיעה בתמונת המצב.', 'What to watch: whether the change holds at the next close, and which signals flipped. A change resting on one signal is weaker than several flipping together. Check the invalidation level in the snapshot.'),
      L('בפועל: זה אות לטווח של ימים עד שבועות. לסוחרים: לפעול רק בכיוון של הטווח הארוך יותר, ולשים סטופ ברמת הביטול.', 'In practice: a signal for days to weeks. For traders: act only in the direction of the longer horizon and place the stop at the invalidation level.')],
    inv: [L('מה לעקוב: חציית רמת הביטול אומרת שהמסקנה של הטווח הזה כבר לא תקפה. צריך לחכות לתמונת מצב חדשה לפני כניסה חדשה.', 'What to watch: crossing the invalidation level means this horizon\'s view is no longer valid. Wait for a fresh snapshot before a new entry.'),
      L('בפועל: מי שהיה בעסקה לפי המסקנה יוצא או מקטין. לא "מתווכחים" עם רמת הביטול.', 'In practice: whoever traded the view exits or reduces. Do not argue with the invalidation level.')],
    squeeze: [L('מה לעקוב: איזה צד עמוס. Funding גבוה והרבה לונגים = סכנה לירידה חדה שמחסלת לונגים. Funding שלילי והרבה שורטים = סיכוי לזינוק שמחסל שורטים. מפת החיסולים מראה איפה נמצאים החיסולים הגדולים.', 'What to watch: which side is crowded. High funding and many longs = risk of a sharp drop that liquidates longs. Negative funding and many shorts = a chance of a spike that liquidates shorts. The liquidation map shows where the big liquidations sit.'),
      L('בפועל: במצב כזה מקטינים מינוף ומרחיקים סטופים מאזורי החיסולים, או מחכים שהשוק "ינקה" את הצד העמוס ואז נכנסים.', 'In practice: cut leverage and keep stops away from liquidation zones, or wait for the market to flush the crowded side and then enter.')],
    fng: [L('מה לעקוב: קיצון בפני עצמו לא מספיק. פחד קיצוני יחד עם כניעה ורצפות מחיר הוא שילוב חזק; חמדנות קיצונית יחד עם מינוף גבוה היא סכנה.', 'What to watch: an extreme alone is not enough. Extreme fear together with capitulation and price floors is a strong mix; extreme greed with high leverage is a danger.'),
      L('בפועל: בפחד קיצוני מחפשים הזדמנויות לצבירה. בחמדנות קיצונית לא רודפים אחרי המחיר ושוקלים מימוש חלקי.', 'In practice: in extreme fear look for accumulation chances. In extreme greed do not chase price and consider partial profit-taking.')],
    macrocal: [L('מה לעקוב: הפער בין התוצאה לציפיות, לא התוצאה עצמה. אינפלציה גבוהה מהצפוי או פד נוקשה מהצפוי = לחץ על ביטקוין. ביום הפרסום התנודתיות גבוהה.', 'What to watch: the gap between the result and expectations, not the result itself. Hotter inflation or a more hawkish Fed than expected = pressure on bitcoin. Volatility is high on release day.'),
      L('בפועל: לפני הפרסום מקטינים מינוף ולא פותחים עסקאות גדולות. אחרי הפרסום מחכים שהתגובה הראשונה תירגע.', 'In practice: cut leverage before the release and avoid big new trades. After it, wait for the first reaction to settle.')],
    bias4h: [L('מה לעקוב: זה הטווח הקצר והרועש ביותר. שווה לבדוק אם הכיוון מתיישב עם התמונה היומית.', 'What to watch: the shortest, noisiest horizon. Check whether it agrees with the daily picture.'),
      L('בפועל: לסוחרים יומיים בלבד, עם סטופ צמוד.', 'In practice: for day traders only, with a tight stop.')],
    newhighs: [L('מה לעקוב: האם הנר היומי ייסגר מעל השיא הקודם, ובאיזה נפח. פריצה בנפח נמוך שחוזרת מתחת היא חשד ל-UT.', 'What to watch: whether the daily candle closes above the old high, and on what volume. A low-volume breakout that falls back below is a possible UT.'), L('בפועל: לפתוח את הגרף של המטבע ולבדוק את מבנה הוויקוף (יציאה מטווח מסחר או סוף מגמה) לפני כל החלטה.', 'In practice: open the coin\'s chart and check the Wyckoff structure (leaving a trading range, or the end of a trend) before any decision.')],
    videos: [L('מה לעקוב: המסקנות של כהן בסיכום, ואם הן משנות את תמונת המצב.', 'What to watch: Cowen\'s conclusions in the summary, and whether they change the snapshot.'), L('בפועל: לקרוא את הסיכום ולהשוות למדדים באתר.', 'In practice: read the summary and compare with the site\'s indicators.')],
    weekly: [L('מה לעקוב: אילו תנאים השתנו השבוע.', 'What to watch: which conditions changed this week.'), L('בפועל: לעבור על הסיכום פעם בשבוע ולעדכן את התוכנית.', 'In practice: go through the summary once a week and update the plan.')],
  };
  function alDeep(item) {
    const he = lang() === 'he', W = (a, b) => (he ? a : b), out = [], M = ALMETA[item] || {}, N = ALNEXT[item];
    if (M.info) out.push([W('מה זה המדד ולמה הוא חשוב', 'What this indicator is and why it matters'), tr(M.info).replace(/\n/g, ' ')]);
    const B = lastCowen;
    if (B) { const met = B.longMet + B.midMet, all = B.longN + B.midN, ph = met >= 10 ? W('תחתית מתקדמת', 'an advanced bottom') : met >= 7 ? W('"תהליך התחתית"', 'the "bottoming process"') : met >= 4 ? W('אזור זול בלי אישור לתחתית', 'a cheap zone without bottom confirmation') : W('מעט תנאי תחתית', 'few bottom conditions');
      const pos = fin(B.bal) && B.p < B.bal ? W('מתחת למחיר המאוזן (הרצפה העמוקה)', 'below the balanced price (the deepest floor)') : fin(B.rp) && B.p < B.rp ? W('בין המחיר המאוזן למחיר הממומש', 'between the balanced and realized prices') : W('מעל המחיר הממומש', 'above the realized price');
      out.push([W('התמונה הרחבה עכשיו', 'The wider picture now'), W(`ביטקוין ${usd(B.p)}, ${pos} (ממומש ${usd(B.rp)}, מאוזן ${usd(B.bal)}). ${met} מתוך ${all} תנאי התחתית של כהן מתקיימים: ${ph}. מדד הסיכון המשוקלל ${fin(B.rs) ? B.rs.toFixed(2) : '—'} וסיכון און-צ'יין ${fin(B.ro) ? B.ro.toFixed(2) : '—'} (0 = הכי זול, 1 = הכי יקר).`,
        `Bitcoin ${usd(B.p)}, ${pos} (realized ${usd(B.rp)}, balanced ${usd(B.bal)}). ${met} of ${all} of Cowen's bottom conditions hold: ${ph}. Summary risk ${fin(B.rs) ? B.rs.toFixed(2) : '—'} and on-chain risk ${fin(B.ro) ? B.ro.toFixed(2) : '—'} (0 = cheapest, 1 = most expensive).`)]); }
    if (N) { out.push([W('מה לעקוב אחריו מעכשיו', 'What to watch from here'), tr(N[0]).replace(/^(מה לעקוב|What to watch): /, '')]); out.push([W('מה עושים בפועל', 'What to do in practice'), tr(N[1]).replace(/^(בפועל|In practice)(?: \([^)]*\))?: /, '')]); }
    return out;
  }
  const AL_ITEMS = [
    ['#', L('טווח ארוך (חודשים עד שנים): מה עושים', 'Long term (months to years): what to do')],
    ['stage', L('L1 · שלב המחזור: מונה 12 תנאי התחתית של כהן עובר שלב', 'L1 · Cycle stage: Cowen\'s 12-condition count moves stage')],
    ['riskstep', L('L2 · מדרגות הסיכון: 0.20 / 0.25 / 0.30 / 0.40 / 0.50 / 0.60, וסיכון און-צ\'יין 0.10', 'L2 · Risk steps: 0.20 / 0.25 / 0.30 / 0.40 / 0.50 / 0.60, and on-chain risk 0.10')],
    ['valx', L('L3 · מדדי שווי בקיצון: 4 ומעלה יחד בצד הזול או היקר', 'L3 · Valuation extremes: 4+ together on the cheap or expensive side')],
    ['floors', L('L4 · רצפות ותקרות: ממומש, מאוזן, טרמינלי', 'L4 · Floors and ceilings: realized, balanced, terminal')],
    ['bull', L('L5 · אישור שוק שורי: סגירה שבועית מעל 200 השבועות ו-BMSB', 'L5 · Bull confirmation: weekly close above the 200-week and the BMSB')],
    ['cycletime', L('L6 · חלון זמן במחזור: Q4 של שנת אמצע, 1 בינואר, לפני ההאלווינג', 'L6 · Cycle window: Q4 of a midterm year, 1 January, before the halving')],
    ['#', L('טווח בינוני (שבועות עד חודשים): האם זו התחתית או השיא', 'Medium term (weeks to months): is this the low or the top')],
    ['capit', L('M1 · כניעה: 2 מתוך 4 (נפח, הפסד ממומש, Hash Ribbons, עלות חשמל)', 'M1 · Capitulation: 2 of 4 (volume, realized loss, Hash Ribbons, power cost)')],
    ['endcap', L('M2 · סוף הכניעה: Hash Ribbons קנייה או חזרה מעל עלות החשמל', 'M2 · End of capitulation: Hash Ribbons buy or back above the power cost')],
    ['flows', L('M3 · זרימות כסף: ETF, סטייבלקוינים, Coinbase Premium', 'M3 · Money flows: ETFs, stablecoins, Coinbase Premium')],
    ['macro', L('M4 · רוח מאקרו: דולר, M2 גלובלי, ביטקוין/זהב', 'M4 · Macro wind: dollar, global M2, BTC/gold')],
    ['breadth', L('M5 · רוחב שוק ואלטים: 20% / 40% / 80%, דומיננטיות מעל 60%', 'M5 · Breadth and alts: 20% / 40% / 80%, dominance above 60%')],
    ['biasd', L('M6 · כיוון יומי ושבועי של תמונת המצב', 'M6 · Daily and weekly snapshot direction')],
    ['avwap', L('M7 · VWAP מעוגן: המחיר חוצה את ה-VWAP משיא או משפל 4 השנים', 'M7 · Anchored VWAP: price crosses the VWAP from the 4-year high or low')],
    ['#', L('טווח קצר (ימים): ניהול סיכון', 'Short term (days): risk management')],
    ['inv', L('S1 · שבירת רמת הביטול של המסקנה', 'S1 · Invalidation level broken')],
    ['squeeze', L('S2 · סכנת חיסולים: 2 מתוך 3 (Funding, מינוף, עומס)', 'S2 · Liquidation risk: 2 of 3 (funding, leverage, crowding)')],
    ['fng', L('S3 · קיצון רגשי: פחד ותאוות בצע מתחת ל-20 / מעל 80', 'S3 · Emotional extreme: Fear & Greed below 20 / above 80')],
    ['macrocal', L('S4 · אירועי מאקרו: ריבית, CPI, תעסוקה', 'S4 · Macro events: rates, CPI, jobs')],
    ['bias4h', L('S5 · כיוון 4 שעות של תמונת המצב', 'S5 · 4-hour snapshot direction')],
    ['cvdflow', L('S6 · CVD יומי: סטייה דובית או ספיגה', 'S6 · Daily CVD: bearish divergence or absorption')],
    ['#', L('אחר', 'Other')],
    ['newhighs', L('שיא חדש ב-100 המטבעות הגדולים: חודש, 3 ו-6 חודשים, 52 שבועות, כל הזמנים (קופץ רק על 52 שבועות וכל הזמנים)', 'New high on the top-100 coins: 1, 3 and 6 months, 52 weeks, all time (pops up only for 52 weeks and all time)')],
    ['videos', L('סיכום חדש של סרטון', 'New video summary')],
    ['weekly', L('הסיכום השבועי', 'The weekly summary')]];
  function alCfg() { const def = { on: false, items: {}, sound: true }; AL_ITEMS.forEach(([k]) => { def.items[k] = true; });
    try { const c = JSON.parse(localStorage.getItem(ALK) || 'null'); if (!c) return def; AL_ITEMS.forEach(([k]) => { if (c.items[k] === undefined) c.items[k] = true; }); return c; } catch (_) { return def; } }
  function alSave(c) { try { localStorage.setItem(ALK, JSON.stringify(c)); } catch (_) { /* ignore */ } }
  // the log keeps at most 30 alerts and none older than 14 days, so the list never grows endlessly
  function alLog() { let l = []; try { l = JSON.parse(localStorage.getItem(ALG) || '[]'); } catch (_) { l = []; } const lim = Date.now() - 14 * 86400e3; return l.filter((q) => q.t >= lim).slice(0, 30); }
  function alLogSave(l) { try { localStorage.setItem(ALG, JSON.stringify(l.slice(0, 30))); } catch (_) { /* ignore */ } }
  function beep() { try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.06; o.connect(g); g.connect(a.destination); o.start(); setTimeout(() => { o.stop(); a.close(); }, 220); } catch (_) { /* no audio */ } }
  // an alert's link as a full address that works from every page (also from /videos/) — 2026-12-08: clicking an alert opens its page
  const alHref = (l) => { if (!l) return ''; if (/^https?:/.test(l)) return l; const root = location.origin + location.pathname.replace(/videos\/[^/]*$/, '').replace(/[^/]*$/, ''); return root + l.replace(/^\.?\//, ''); };
  const alGo = (l) => { const u = alHref(l); if (!u) return false; const here = location.href.split('#')[0], to = u.split('#')[0]; if (here === to && u.includes('#')) { location.hash = u.split('#')[1]; } else location.href = u; return true; };
  function toast(title, body, link) {
    let box = document.getElementById('al-toasts'); if (!box) { box = document.createElement('div'); box.id = 'al-toasts'; document.body.append(box); }
    const he = lang() === 'he', t0 = document.createElement('div'); t0.className = 'al-toast'; t0.innerHTML = '<b>🔔 ' + esc(title) + '</b><span>' + esc(body) + '</span>' + (link ? '<em class="al-go">' + (he ? 'לחץ לפתיחת העמוד ›' : 'Click to open the page ›') + '</em>' : '') + '<button type="button" aria-label="Close">✕</button>';
    t0.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); t0.remove(); }); t0.addEventListener('click', () => { t0.remove(); markRead(title); if (!alGo(link)) bellPanel(); }); box.prepend(t0); setTimeout(() => t0.remove(), 60000);
  }
  function markRead(title) { const l = alLog(); const q = l.find((x) => x.title === title && !x.read); if (q) { q.read = true; alLogSave(l); paintHeaderBell(); } }
  // every alert is written to the log (header bell); toast / sound / system notification only when alerts are switched on
  function notify(a, item) {
    const tier = (ALMETA[item] || {}).t || 2;
    let deep = []; try { deep = alDeep(item); } catch (_) { deep = []; }
    const l = alLog(); l.unshift(Object.assign({ t: Date.now(), item, tier, read: false, deep }, a)); alLogSave(l); paintHeaderBell();
    const c = alCfg(); if (!c.on || (item && !c.items[item]) || (c.crit && tier !== 1)) return;
    toast(a.title, a.body, a.link); if (c.sound) beep();
    try { if ('Notification' in window && Notification.permission === 'granted') { const n = new Notification(a.title, { body: a.body, tag: a.title }); n.onclick = () => { try { window.focus(); } catch (_) { /* ignore */ } n.close(); markRead(a.title); if (!alGo(a.link)) bellPanel(); }; } } catch (_) { /* ignore */ }
  }
  // remembers the last value of each condition; fires only when it changes (the first sight is stored silently)
  function alCheck(key, value, item, msg) {
    let st = {}; try { st = JSON.parse(localStorage.getItem(ALS) || '{}'); } catch (_) { st = {}; }
    const prev = st[key]; st[key] = value; try { localStorage.setItem(ALS, JSON.stringify(st)); } catch (_) { /* ignore */ }
    if (prev === undefined || prev === value) return;
    const m = msg(prev, value); if (m) notify(m, item);
  }
  const A_ = (title, body, expl, where, link) => ({ title, body, expl, where, link });
  // bias alert: says exactly what moved (from which view to which), the score against its thresholds, which signals
  // flipped since the previous check, the current balance of signals, the key levels and what the change means in practice
  const ALSIG = 'alerts-sig-v1';
  function biasExplain(R, A, from, to, prevSigs) {
    const he = lang() === 'he', W = (a, b) => (he ? a : b), sc = R.score;
    const lines = [];
    const thr = to === 2 ? W('מעל 0.40 = שורי', 'above 0.40 = bullish') : to === 1 ? W('בין 0.15 ל-0.40 = נוטה לשורי', '0.15 to 0.40 = leaning bullish') : to === 0 ? W('בין 0.15- ל-0.15 = ניטרלי', '−0.15 to 0.15 = neutral') : to === -1 ? W('בין 0.40- ל-0.15- = נוטה לדובי', '−0.40 to −0.15 = leaning bearish') : W('מתחת ל-0.40- = דובי', 'below −0.40 = bearish');
    lines.push(W('הציון המשוקלל של ' + R.sigs.length + ' הסימנים בגרף ' + tr(R.tf.name) + ' הוא עכשיו ' + sc.toFixed(2) + ' (' + thr + '). הציון נע בין 1- ל-1+: כל סימן מקבל ציון מ-2- עד 2+ ומשקל לפי החשיבות שלו.',
      'The weighted score of the ' + R.sigs.length + ' signals on the ' + tr(R.tf.name) + ' chart is now ' + sc.toFixed(2) + ' (' + thr + '). The score runs from −1 to +1: each signal scores −2 to +2 and has a weight by importance.'));
    // which signals flipped
    if (prevSigs) {
      const ch = R.sigs.filter((x) => prevSigs[x.id] !== undefined && prevSigs[x.id] !== x.s).sort((x, y) => Math.abs(y.s - prevSigs[y.id]) * y.w - Math.abs(x.s - prevSigs[x.id]) * x.w).slice(0, 4);
      const dir = (v) => (v > 0 ? W('חיובי', 'bullish') : v < 0 ? W('שלילי', 'bearish') : W('ניטרלי', 'neutral'));
      if (ch.length) lines.push(W('מה התהפך מאז הבדיקה הקודמת: ', 'What flipped since the previous check: ') + ch.map((x) => tr(x.name) + ' ' + W('מ', 'from ') + dir(prevSigs[x.id]) + W(' ל', ' to ') + dir(x.s) + (x.val ? ' (' + x.val + ')' : '')).join('; ') + '.');
    }
    lines.push(W('המאזן עכשיו: ' + R.pos + ' סימנים חיוביים, ' + R.neg + ' שליליים ו-' + R.neu + ' ניטרליים. רמת הביטחון: ' + tr(CONF[R.conf]) + '.',
      'Balance now: ' + R.pos + ' bullish, ' + R.neg + ' bearish and ' + R.neu + ' neutral signals. Confidence: ' + tr(CONF[R.conf]) + '.'));
    const p = R.lv.p, ds = (x) => ((x / p - 1) * 100).toFixed(1) + '%';
    lines.push(W('רמות קרובות: תמיכה ' + usd(R.lv.sup) + ' (' + ds(R.lv.sup) + ') · התנגדות ' + usd(R.lv.res) + ' (+' + ds(R.lv.res).replace('-', '') + ').',
      'Nearby levels: support ' + usd(R.lv.sup) + ' (' + ds(R.lv.sup) + ') · resistance ' + usd(R.lv.res) + ' (+' + ds(R.lv.res).replace('-', '') + ').'));
    // practical meaning, by the kind of move
    const up = to > from, tfn = tr(R.tf.name);
    let m;
    if (from > 0 && to === 0) m = W('הכוח השורי נחלש: הסימנים שתמכו בעלייה כבר לא מספיקים כדי להצדיק כיוון. זה לא אומר שהמחיר יירד, אלא שאין יותר יתרון ברור ללונג בטווח ' + tfn + '. מי שבלונג יכול להדק סטופ מתחת לתמיכה; כניסה חדשה עדיף לחכות לכיוון ברור.',
      'Bullish strength faded: the signals that supported a rise no longer justify a direction. It does not mean price will fall, only that longs no longer have a clear edge on the ' + tfn + ' view. If long, consider tightening the stop under support; for new entries wait for a clear direction.');
    else if (from < 0 && to === 0) m = W('הלחץ הדובי נחלש: הסימנים השליליים איבדו משקל והשוק עבר למצב מאוזן. זה עוד לא אות קנייה, אבל הירידה מאבדת תאוצה. מי שבשורט יכול להדק סטופ מעל ההתנגדות.',
      'Bearish pressure faded: the negative signals lost weight and the market is balanced. Not a buy signal yet, but the decline is losing momentum. If short, consider tightening the stop above resistance.');
    else if (from === 0 && to > 0) m = W('השוק יצא מאיזון לכיוון עלייה: מספיק סימנים הפכו חיוביים כדי לתת יתרון לצד הקונה בטווח ' + tfn + '. אישור טוב יהיה סגירה מעל ההתנגדות ' + usd(R.lv.res) + '; אם המחיר נשבר מתחת ל-' + usd(R.lv.sup) + ' המסקנה מתבטלת.',
      'The market left balance to the upside: enough signals turned positive to give buyers the edge on the ' + tfn + ' view. A close above resistance ' + usd(R.lv.res) + ' would confirm it; a break under ' + usd(R.lv.sup) + ' cancels the view.');
    else if (from === 0 && to < 0) m = W('השוק יצא מאיזון לכיוון ירידה: מספיק סימנים הפכו שליליים כדי לתת יתרון למוכרים בטווח ' + tfn + '. אישור יהיה סגירה מתחת לתמיכה ' + usd(R.lv.sup) + '; חזרה מעל ' + usd(R.lv.res) + ' מבטלת את המסקנה.',
      'The market left balance to the downside: enough signals turned negative to give sellers the edge on the ' + tfn + ' view. A close under support ' + usd(R.lv.sup) + ' would confirm it; a move back above ' + usd(R.lv.res) + ' cancels the view.');
    else if (from === 1 && to === 2) m = W('המגמה השורית התחזקה: רוב הסימנים מסכימים עכשיו על עלייה. זה המצב החזק ביותר במודל, אבל כדאי לבדוק שהמחיר לא רחוק מדי מהתמיכה לפני כניסה (סיכון גדול לסטופ).',
      'The bullish view strengthened: most signals now agree on a rise. This is the strongest state in the model, but check that price is not too far above support before entering (a wide stop).');
    else if (from === 2 && to === 1) m = W('עדיין שורי, אבל פחות: חלק מהסימנים איבדו כוח (לרוב מומנטום או קניית יתר). המגמה בעינה; זה זמן להיזהר מרדיפה אחרי המחיר.',
      'Still bullish, but less: some signals lost strength (often momentum or overbought). The trend holds; this is a time to avoid chasing price.');
    else if (from === -1 && to === -2) m = W('המגמה הדובית התחזקה: רוב הסימנים מסכימים על ירידה. קניות נגד המגמה כאן מסוכנות; עדיף לחכות לסימני היפוך.',
      'The bearish view strengthened: most signals agree on a fall. Buying against the trend here is risky; better to wait for reversal signs.');
    else if (from === -2 && to === -1) m = W('עדיין דובי, אבל פחות: הלחץ השלילי מתמתן. זה עוד לא היפוך, אבל ייתכן שהירידה מתקרבת לסיום.',
      'Still bearish, but less: the negative pressure is easing. Not a reversal yet, but the decline may be nearing its end.');
    else m = up ? W('תפנית חדה למעלה: הסימנים עברו מצד המוכרים לצד הקונים בבת אחת. שינוי כזה קורה לרוב אחרי תנועה חזקה; כדאי לחכות לאישור בסגירת נר.', 'A sharp turn up: the signals jumped from the sellers\' side to the buyers\'. This usually follows a strong move; wait for a candle close to confirm.')
      : W('תפנית חדה למטה: הסימנים עברו מצד הקונים לצד המוכרים בבת אחת. שינוי כזה קורה לרוב אחרי תנועה חזקה; כדאי לחכות לאישור בסגירת נר.', 'A sharp turn down: the signals jumped from the buyers\' side to the sellers\'. This usually follows a strong move; wait for a candle close to confirm.');
    lines.push(m);
    lines.push(W('זה לא אות כניסה לבד ולא ייעוץ השקעות.', 'Not an entry signal on its own and not investment advice.'));
    return lines.join('\n');
  }
  // the line under the title: price (and its move since the previous check), score from → to with the band it is in now, confidence in words
  function biasBody(R, from, to, prevSigs) {
    const he = lang() === 'he', W = (a, b) => (he ? a : b), sc = R.score;
    const band = to === 2 ? W('שורי: מעל 0.40', 'bullish: above 0.40') : to === 1 ? W('נוטה לשורי: 0.15 עד 0.40', 'leaning bullish: 0.15 to 0.40') : to === 0 ? W('ניטרלי: 0.15- עד 0.15', 'neutral: −0.15 to 0.15')
      : to === -1 ? W('נוטה לדובי: 0.40- עד 0.15-', 'leaning bearish: −0.40 to −0.15') : W('דובי: מתחת ל-0.40-', 'bearish: below −0.40');
    const ps = prevSigs && isFinite(prevSigs._sc) ? prevSigs._sc : null, pp = prevSigs && isFinite(prevSigs._p) ? prevSigs._p : null;
    const mv = pp ? ' (' + (R.lv.p >= pp ? '+' : '') + ((R.lv.p / pp - 1) * 100).toFixed(2) + W('% מאז הבדיקה הקודמת)', '% since the previous check)') : '';
    const conf = R.conf === 2 ? W('גבוה: רוב הסימנים מסכימים על הכיוון', 'high: most signals agree on the direction') : R.conf === 1 ? W('בינוני: רוב קטן של הסימנים מסכים', 'medium: a small majority of signals agree')
      : W('נמוך: הסימנים חלוקים או חלשים, אין לשינוי הזה גיבוי רחב', 'low: signals are split or weak, the change has little backing');
    return W('מחיר: ', 'Price: ') + usd(R.lv.p) + mv + '\n' +
      W('ציון: ', 'Score: ') + (ps != null ? ps.toFixed(2) + ' → ' : '') + sc.toFixed(2) + W(' (סולם מ-1- עד 1+; עכשיו בתחום ', ' (scale −1 to +1; now in the band ') + band + ')\n' +
      W('ביטחון ', 'Confidence ') + conf;
  }
  function alertsFromSnapshot(res) {
    const he = lang() === 'he', A = res.A, W = (a, b) => (he ? a : b);
    let sigStore = {}; try { sigStore = JSON.parse(localStorage.getItem(ALSIG) || '{}'); } catch (_) { sigStore = {}; }
    res.tfs.forEach((R) => {
      const sk = A + '-' + R.tf.key, prevSigs = sigStore[sk] || null;
      alCheck(A + '-bias-' + R.tf.key, R.bias, R.tf.key === 'h4' ? 'bias4h' : 'biasd', (a, b) => A_(A + ' · ' + tr(R.tf.name) + ': ' + W('עבר מ"', 'moved from "') + tr(BIAS[a]) + W('" ל"', '" to "') + tr(BIAS[b]) + '"',
        biasBody(R, a, b, prevSigs),
        biasExplain(R, A, a, b, prevSigs),
        W('תמונת מצב · ', 'Snapshot · ') + tr(R.tf.name), 'snapshot.html?a=' + A + '#tf-' + R.tf.key));
      const cur = { _sc: R.score, _p: R.lv.p }; R.sigs.forEach((x) => { cur[x.id] = x.s; }); sigStore[sk] = cur;
      const inv = R.bias > 0 ? R.lv.sup : R.bias < 0 ? R.lv.res : NaN;
      if (fin(inv)) alCheck(A + '-inv-' + R.tf.key, R.bias > 0 ? (R.lv.p < inv ? 'x' : 'ok') : (R.lv.p > inv ? 'x' : 'ok'), 'inv', (a, b) => (b === 'x' ? A_(A + ' · ' + tr(R.tf.name) + W(': המחיר חצה את נקודת הביטול', ': price crossed the invalidation'), usd(R.lv.p) + W(' מול ', ' vs ') + usd(inv),
        W('המחיר עבר את הרמה שבה המסקנה של הטווח הזה כבר לא תקפה. אם היית בעסקה לפי המסקנה, זה המקום לסטופ; אם לא, חכה לתמונת מצב חדשה.', 'Price passed the level where this timeframe\'s view stops being valid. If you traded the view, this is the stop; if not, wait for a new snapshot.'),
        W('תמונת מצב · ', 'Snapshot · ') + tr(R.tf.name), 'snapshot.html?a=' + A + '#tf-' + R.tf.key) : null));
    });
    try { localStorage.setItem(ALSIG, JSON.stringify(sigStore)); } catch (_) { /* ignore */ }
    try { alertsV2(res); } catch (e) { console.warn('alerts v2', e); }
    if (res.D.zHist && res.D.zHist.z.length && A === 'ETH') { const z = res.D.zHist.z[res.D.zHist.z.length - 1]; alCheck('ETH-mvrv', z < 0 ? 'low' : z > 4 ? 'high' : 'n', 'valx', (a, b) => (b !== 'n' ? A_('ETH: MVRV Z-Score ' + z.toFixed(2), b === 'low' ? W('מתחת ל-0', 'below 0') : W('מעל 4', 'above 4'),
      b === 'low' ? W('שווי השוק של איתריום מתחת לבסיס העלות של המחזיקים: היסטורית אזור צבירה.', 'Ethereum\'s market value is below holders\' cost basis: historically an accumulation zone.') : W('איתריום מתומחר הרבה מעל בסיס העלות: היסטורית אזור שיאים.', 'Ethereum is priced far above cost basis: historically a top zone.'), W('תמונת מצב ETH · שבועי', 'ETH snapshot · weekly'), 'snapshot.html?a=ETH#tf-w1') : null)); }
  }
  // ---------- alert engine v2 (2026-12-08): the approved set L1–L6, M1–M6, S1–S5 ----------
  // composites that need the cycle values from the home page (app.js → SiteAlerts.cycle) run only when those are fresh,
  // so the snapshot page and the home page never disagree about a state
  let cycV = null, lastCowen = null, lastBtcRes = null;
  const CBPK = 'btc-charts-cbp-last';
  function alertsV2(res) {
    const B = res.cowen; if (!B) return; lastCowen = B; lastBtcRes = res;
    const he = lang() === 'he', W = (a, b) => (he ? a : b), get = (id) => B.list.find((c) => c.id === id) || {}, u = usd(B.p), D = res.D;
    // L1 stage
    const met = B.longMet + B.midMet, all = B.longN + B.midN, band = met >= 10 ? 3 : met >= 7 ? 2 : met >= 4 ? 1 : 0;
    const BN = [W('מעט תנאי תחתית (0–3)', 'few bottom conditions (0–3)'), W('אזור זול (4–6)', 'cheap zone (4–6)'), W('תהליך התחתית (7–9)', 'bottoming process (7–9)'), W('תחתית מתקדמת (10–12)', 'advanced bottom (10–12)')];
    const BM = [W('מעט מהתנאים של כהן מתקיימים: אין אות תחתית. אם הגענו לכאן אחרי עלייה, זה סימן שהשוק התאושש.', 'Few of Cowen\'s conditions hold: no bottom signal. After a rally, it means the market recovered.'),
      W('אזור זול לטווח ארוך בלי אישור מלא. מתאים לקנייה קטנה והדרגתית.', 'Cheap for the long term without full confirmation. Fits small, gradual buys.'),
      W('"תהליך התחתית" של כהן: זמן לצבירה הדרגתית (DCA), לא לקנות הכל בבת אחת.', 'Cowen\'s "bottoming process": time to accumulate gradually (DCA), not all at once.'),
      W('רוב התנאים מתקיימים: תחתית מתקדמת. היסטורית 12 החודשים שאחרי היו חיוביים.', 'Most conditions hold: an advanced bottom. Historically the next 12 months were positive.')];
    alCheck('L1-stage', band, 'stage', (a, b) => A_((b > a ? '⬆ ' : '⬇ ') + W('שלב המחזור: ', 'Cycle stage: ') + BN[b] + ' · ' + met + '/' + all, W('היה: ', 'was: ') + BN[a] + ' · ' + u, BM[b], W('תמונת מצב · המדדים של כהן', 'Snapshot · Cowen\'s indicators'), 'snapshot.html#cowen'));
    // L2 risk steps + on-chain 0.10
    if (fin(B.rs)) { const st = [0.2, 0.25, 0.3, 0.4, 0.5, 0.6], k = st.filter((x) => B.rs >= x).length;
      const SN = [W('מתחת ל-0.20', 'below 0.20'), '0.20–0.25', '0.25–0.30', '0.30–0.40', '0.40–0.50', W('0.50–0.60 (אזור אפור)', '0.50–0.60 (grey zone)'), W('מעל 0.60', 'above 0.60')];
      const SM = [W('שלב הקנייה הגדול ביותר בשיטת ה-DCA של כהן.', 'The biggest buying step in Cowen\'s DCA method.'), W('להגדיל קנייה.', 'Buy more.'), W('להגדיל קנייה.', 'Buy more.'), W('צבירה רגילה.', 'Regular accumulation.'), W('קנייה קטנה.', 'Small buys.'), W('לא עושים כלום: לא קונים ולא מוכרים.', 'Do nothing: neither buy nor sell.'), W('מימוש הדרגתי.', 'Gradual selling.')];
      alCheck('L2-risk', k, 'riskstep', (a, b) => A_((b < a ? '⬇ ' : '⬆ ') + W('מדד הסיכון: ', 'Summary risk: ') + SN[b], u + W(' · סיכון ', ' · risk ') + B.rs.toFixed(2), SM[b], W('מדד הסיכון', 'Risk metric'), 'index.html#c-risk')); }
    if (fin(B.ro)) alCheck('L2-onchain', B.ro < 0.1 ? 'in' : 'out', 'riskstep', (a, b) => A_(b === 'in' ? W("⬇ סיכון און-צ'יין מתחת ל-0.10", '⬇ On-chain risk below 0.10') : W("⬆ סיכון און-צ'יין חזר מעל 0.10", '⬆ On-chain risk back above 0.10'), B.ro.toFixed(2) + ' · ' + u,
      b === 'in' ? W('האות ההיסטורי לתחילת תהליך התחתית: המחיר שוהה כאן 3–10 חודשים. צבירה הדרגתית.', 'The historical start of the bottoming process: price stays 3–10 months. Accumulate gradually.') : W('↑ תהליך התחתית הסתיים והשוק עובר להתאוששות.', '↑ The bottoming process is over; recovery begins.'), W("סיכון און-צ'יין", 'On-chain risk'), 'index.html#c-riskonchain'));
    // L4 floors and terminal
    if (fin(B.rp) && fin(B.bal)) alCheck('L4-floor', B.p < B.bal ? 'bal' : B.p < B.rp ? 'mid' : 'above', 'floors', (a, b) => A_(b === 'bal' ? W('⬇ המחיר מתחת למחיר המאוזן', '⬇ Price below the balanced price') : b === 'mid' ? (a === 'above' ? W('⬇ המחיר מתחת למחיר הממומש', '⬇ Price below the realized price') : W('⬆ המחיר חזר מעל המחיר המאוזן', '⬆ Price back above the balanced price')) : W('⬆ המחיר חזר מעל המחיר הממומש', '⬆ Price back above the realized price'),
      u + W(' · ממומש ', ' · realized ') + usd(B.rp) + W(' · מאוזן ', ' · balanced ') + usd(B.bal),
      b === 'bal' ? W('הרצפה העמוקה ביותר בהיסטוריה של ביטקוין: כאב בטווח הקצר, אזור צבירה לטווח ארוך.', 'Bitcoin\'s deepest historical floor: short-term pain, a long-term accumulation zone.') : b === 'mid' ? W('"תהליך התחתית": כאן נקבעו שפלי 2015, 2018 ו-2022.', 'The "bottoming process": where the 2015, 2018 and 2022 lows formed.') : W('↑ המחזיק הממוצע חוזר לרווח: סוף תהליך התחתית.', '↑ The average holder is back in profit: the end of the bottoming process.'),
      W('רצפות ותקרות מחיר', 'Price floors and ceilings'), 'index.html#c-floors'));
    if (fin(B.te)) alCheck('L4-term', B.p >= B.te * 0.85 ? 'near' : 'n', 'floors', (a, b) => A_(b === 'near' ? W('⚠ המחיר קרוב למחיר הטרמינלי', '⚠ Price near the terminal price') : W('המחיר התרחק מהמחיר הטרמינלי', 'Price moved away from the terminal price'), u + W(' · טרמינלי ', ' · terminal ') + usd(B.te),
      b === 'near' ? W('↓ המחיר הטרמינלי סימן היסטורית שיאי מחזור: זמן לתכנן מימוש הדרגתי.', '↓ The terminal price historically marked cycle tops: time to plan gradual profit-taking.') : W('הסיכון לשיא ירד.', 'Top risk eased.'), W('רצפות ותקרות מחיר', 'Price floors and ceilings'), 'index.html#c-floors'));
    // L5 bull confirmation: last closed week vs 200W SMA and the BMSB (20W SMA, 21W EMA)
    const kc = D.kw.map((k) => k.c).slice(0, -1);
    if (kc.length > 200) { const wc = kc[kc.length - 1], w200 = kc.slice(-200).reduce((a, b) => a + b, 0) / 200, s20 = kc.slice(-20).reduce((a, b) => a + b, 0) / 20;
      let e21 = kc[0]; const al = 2 / 22; kc.forEach((x) => { e21 = x * al + e21 * (1 - al); });
      const hi = Math.max(s20, e21), lo = Math.min(s20, e21), stB = wc > w200 && wc > hi ? 'bull' : wc < w200 && wc < lo ? 'bear' : 'mix';
      alCheck('L5-bull', stB, 'bull', (a, b) => A_(b === 'bull' ? W('⬆ סגירה שבועית מעל ממוצע 200 השבועות וה-BMSB', '⬆ Weekly close above the 200-week and the BMSB') : b === 'bear' ? W('⬇ סגירה שבועית מתחת לממוצע 200 השבועות וה-BMSB', '⬇ Weekly close below the 200-week and the BMSB') : W('סגירה שבועית בין הרמות', 'Weekly close between the levels'),
        W('סגירה ', 'Close ') + usd(wc) + W(' · 200 שבועות ', ' · 200-week ') + usd(w200) + ' · BMSB ' + usd(lo) + '–' + usd(hi),
        b === 'bull' ? W('↑ לפי כהן, האישור הראשון שהשוק הדובי מאחורינו: מ"צבירה" ל"החזקה ורכיבה על המגמה".', '↑ Per Cowen, the first confirmation the bear market is behind us: from "accumulate" to "hold and ride the trend".') : b === 'bear' ? W('↓ השוק הדובי בתוקף.', '↓ The bear market is on.') : W('↔ אחת הרמות נחצתה והשנייה לא: עוד אין אישור.', '↔ One level crossed, the other not: no confirmation yet.'), W('ממוצע 200 שבועות', '200-week average'), 'index.html#c-wma200')); }
    // L6 cycle window (date based)
    const dt = new Date(), yr = dt.getUTCFullYear(), q = Math.floor(dt.getUTCMonth() / 3) + 1, HALV = Date.UTC(2028, 3, 15);
    const cw = yr % 4 === 2 && q === 4 ? 'q4mid' : yr % 4 === 3 && q === 1 ? 'q1post' : HALV - dt.getTime() < 35 * 86400e3 && HALV > dt.getTime() ? 'halv' : 'n';
    alCheck('L6-time', cw, 'cycletime', (a, b) => (b === 'n' ? null : A_(b === 'q4mid' ? W('⏱ נפתח הרבעון הרביעי של שנת האמצע', '⏱ Q4 of the midterm year has begun') : b === 'q1post' ? W('⏱ נפתח הרבעון הראשון שאחרי שנת האמצע', '⏱ Q1 after the midterm year has begun') : W('⏱ כחודש להאלווינג', '⏱ About a month to the halving'), u,
      b === 'q4mid' ? W('↔ ב-2014, 2018 ו-2022 התחתית נקבעה ברבעון הזה. "חלון התחתית" נפתח.', '↔ In 2014, 2018 and 2022 the low formed in this quarter. The bottom window opens.') : b === 'q1post' ? W('↑ לפי הדפוס הרבעון הזה היה חיובי, ומכאן מתחילה השנה שלפני ההאלווינג.', '↑ Per the pattern this quarter was positive, starting the pre-halving year.') : W('↔ ההאלווינג מקטין את ההנפקה בחצי. היסטורית העליות הגדולות הגיעו 6–18 חודשים אחריו.', '↔ The halving cuts issuance in half. Historically the big rallies came 6–18 months after.'),
      W('תשואות רבעוניות לפי שנת המחזור', 'Quarterly returns by cycle year'), 'index.html#c-quarters')));
    // M3 flows: ETF week, stablecoins 30d, Coinbase premium 24h (2 of 3)
    const sg = (x, eps) => (!fin(x) ? 0 : x > eps ? 1 : x < -eps ? -1 : 0), etf = get('etf'), stb = get('stables');
    let cbp = NaN; try { const c0 = JSON.parse(localStorage.getItem(CBPK) || 'null'); if (c0 && Date.now() - c0.t < 6 * 3600e3) cbp = c0.v; } catch (_) { /* none */ }
    const ef = (D.ocBg && D.ocBg.etff || []).filter(fin), e5 = ef.length ? ef.slice(-5).reduce((a, b) => a + b, 0) : NaN;
    const stl = stableSeries(D), sc30 = stl && stl.length > 31 ? stl[stl.length - 1][1] / stl[stl.length - 31][1] - 1 : NaN;
    const fl = [sg(e5, 0), sg(sc30, 0.002), sg(cbp, 0.03)], fp = fl.filter((x) => x > 0).length, fn = fl.filter((x) => x < 0).length, fs = fp >= 2 ? 'in' : fn >= 2 ? 'out' : 'mix';
    const flTxt = 'ETF ' + (fin(e5) ? Math.round(e5).toLocaleString('en-US') + ' BTC' : '—') + W(' · סטייבלקוינים ', ' · stablecoins ') + (fin(sc30) ? pct(sc30) : '—') + ' · Coinbase ' + (fin(cbp) ? (cbp >= 0 ? '+' : '') + cbp.toFixed(3) + '%' : '—');
    alCheck('M3-flows', fs, 'flows', (a, b) => A_(b === 'in' ? W('⬆ זרימות כסף: הביקוש חוזר', '⬆ Money flows: demand returning') : b === 'out' ? W('⬇ זרימות כסף: לחץ מכירה', '⬇ Money flows: selling pressure') : W('זרימות כסף: מעורב', 'Money flows: mixed'), flTxt,
      b === 'in' ? W('↑ רוב מדדי הזרימה חיוביים: מוסדיים וכסף חדש נכנסים. לפי כהן סימן למיצוי המוכרים.', '↑ Most flow gauges are positive: institutions and new money are coming in. Per Cowen, a sign sellers are exhausted.') : b === 'out' ? W('↓ רוב מדדי הזרימה שליליים: לחץ מכירה שמאריך את התיקון.', '↓ Most flow gauges are negative: selling pressure that extends the correction.') : W('↔ אין כיוון ברור בזרימות.', '↔ No clear direction in flows.'), W('תנועות כסף בקרנות ה-ETF', 'Spot ETF flows'), 'index.html#c-etfflow'));
    // M4 macro wind: DXY, global M2 3m, BTC/gold (2 of 3)
    const dx = get('dxy'), x = D.dxy, dl = x ? x[x.length - 1][1] : NaN, dmax = x ? Math.max(...x.slice(-90).map((r) => r[1])) : NaN;
    const g = globalM2(D.m2), c3 = g && fin(g.now) && fin(g.m3) ? g.now / g.m3 - 1 : NaN, gold = D.gold && D.gold.length ? D.gold[D.gold.length - 1][1] : NaN, bgr = B.p / gold;
    const mw = [dx.met === true ? 1 : fin(dl) && dl >= 104.5 ? -1 : 0, !fin(c3) ? 0 : c3 > 0.008 ? 1 : c3 < 0 ? -1 : 0, !fin(bgr) ? 0 : bgr <= 10.5 ? 1 : 0], mp = mw.filter((v) => v > 0).length, mn = mw.filter((v) => v < 0).length;
    const ms = mp >= 2 ? 'tail' : mn >= 2 ? 'head' : 'mix';
    alCheck('M4-macro', ms, 'macro', (a, b) => A_(b === 'tail' ? W('⬆ רוח מאקרו: רוח גבית', '⬆ Macro wind: tailwind') : b === 'head' ? W('⬇ רוח מאקרו: רוח נגדית', '⬇ Macro wind: headwind') : W('רוח מאקרו: מעורבת', 'Macro wind: mixed'),
      'DXY ' + (fin(dl) ? dl.toFixed(1) : '—') + ' · M2 ' + (fin(c3) ? pct(c3) : '—') + W(' · ביטקוין/זהב ', ' · BTC/gold ') + (fin(bgr) ? bgr.toFixed(1) : '—'),
      b === 'tail' ? W('↑ הדולר, הנזילות והיחס לזהב תומכים: תנאים לעלייה.', '↑ The dollar, liquidity and the gold ratio are supportive: conditions for a rally.') : b === 'head' ? W('↓ דולר חזק ונזילות הדוקה: לפי כהן צפוי בסיס ארוך לפני שוק שורי.', '↓ A strong dollar and tight liquidity: per Cowen a long base is likely before a bull market.') : W('↔ המאקרו לא מכריע לשום כיוון.', '↔ Macro is not decisive either way.'), W('מדד הדולר', 'Dollar index'), 'index.html#c-dxy'));
    // M7 anchored VWAP from the 4-year high / low (weekly candles, same math as flow.html)
    if (D.kw && D.kw.length > 30) { const k = D.kw, st = Math.max(0, k.length - 208); let iL = st, iH = st; for (let i = st; i < k.length; i++) { if (k[i].l < k[iL].l) iL = i; if (k[i].h > k[iH].h) iH = i; }
      const A = avw(k, iL).m, Bh = avw(k, iH).m, pw = k[k.length - 1].c, sa = pw > Bh && pw > A ? 'both' : pw > A ? 'low' : 'below';
      alCheck('M7-avwap', sa, 'avwap', (a, b) => A_(b === 'both' ? W('⬆ המחיר חזר מעל ה-VWAP משיא 4 השנים', '⬆ Price reclaimed the VWAP from the 4-year high') : b === 'below' ? W('⬇ המחיר ירד מתחת ל-VWAP משפל 4 השנים', '⬇ Price fell below the VWAP from the 4-year low') : (a === 'both' ? W('⬇ המחיר ירד מתחת ל-VWAP משיא 4 השנים', '⬇ Price fell below the VWAP from the 4-year high') : W('⬆ המחיר חזר מעל ה-VWAP משפל 4 השנים', '⬆ Price reclaimed the VWAP from the 4-year low')),
        u + W(' · VWAP מהשיא ', ' · VWAP from the high ') + usd(Bh) + W(' · VWAP מהשפל ', ' · VWAP from the low ') + usd(A),
        b === 'both' ? W('↑ גם מי שקנה בשיא כבר לא בהפסד בממוצע: אחד הסימנים החזקים שהשוק הדובי מאחורינו.', '↑ Even top buyers are no longer at a loss on average: one of the strongest signs the bear market is behind us.') : b === 'below' ? W('↓ גם הקונים מהתחתית בהפסד בממוצע: חולשה, ה-VWAP מהשפל הופך להתנגדות.', '↓ Even bottom buyers are under water on average: weakness; the VWAP from the low becomes resistance.') : W('↔ בין שני הקווים: הקונים מהשפל ברווח, מי שקנה בשיא עוד בהפסד. ה-VWAP מהשיא הוא ההתנגדות הבאה.', '↔ Between the lines: bottom buyers in profit, top buyers still at a loss. The VWAP from the high is the next resistance.'),
        W('נפח וזרימה · VWAP מעוגן', 'Volume & flow · anchored VWAP'), 'flow.html?tf=1w')); }
    // S6 daily CVD divergence (30 days)
    if (D.k1 && D.k1.length > 31 && D.k1.some((x) => x.tb > 0)) { const k = D.k1.slice(-30), dd = k.reduce((p, x) => p + (2 * x.tb - x.v), 0), vv = k.reduce((p, x) => p + x.v, 0), sh = vv ? dd / vv : 0, ch = D.k1[D.k1.length - 1].c / D.k1[D.k1.length - 31].c - 1;
      const sc = ch > 0.03 && sh < -0.02 ? 'bear' : ch < -0.03 && sh > 0.02 ? 'abs' : 'n';
      alCheck('S6-cvd', sc, 'cvdflow', (a, b) => (b === 'n' ? null : A_(b === 'bear' ? W('⚠ סטייה דובית ב-CVD היומי', '⚠ Bearish divergence in the daily CVD') : W('⬆ ספיגה: המחיר יורד אבל הקונים האגרסיביים חזקים יותר', '⬆ Absorption: price falls but aggressive buyers are stronger'),
        u + W(' · מחיר 30 יום ', ' · price 30d ') + pct(ch) + W(' · דלתא ', ' · delta ') + pct(sh) + W(' מהנפח', ' of volume'),
        b === 'bear' ? W('↓ העלייה של החודש האחרון נעשתה בלי קונים אגרסיביים: לרוב סגירת שורטים או קנייה פסיבית. אזהרה.', '↓ The last month\'s rise came without aggressive buyers: usually short covering or passive buying. A warning.') : W('↑ מישהו גדול סופג את המכירות. אם המחיר מפסיק לרדת, זה סימן צבירה (וויקוף).', '↑ Someone large absorbs the selling. If price stops falling, it is an accumulation sign (Wyckoff).'),
        W('נפח וזרימה · CVD', 'Volume & flow · CVD'), 'flow.html?tf=1d'))); }
    // M5 breadth + dominance
    const br = D.breadth && D.breadth.series ? D.breadth.series[D.breadth.series.length - 1][1] : NaN;
    if (fin(br)) alCheck('M5-breadth', br <= 20 ? 'lo' : br >= 80 ? 'hi' : br >= 40 ? 'up' : 'n', 'breadth', (a, b) => (b === 'n' && a !== 'lo' ? null : A_((b === 'lo' ? '⬇ ' : '⬆ ') + W('רוחב שוק: ', 'Market breadth: ') + Math.round(br) + '%', b === 'lo' ? W('כמעט כל השוק מתחת לממוצע 200 יום', 'almost the whole market is below its 200-day') : b === 'hi' ? W('כמעט הכל מעל הממוצע', 'almost everything above the average') : b === 'up' ? W('חזרה מעל 40%', 'back above 40%') : W('יציאה ממכירת יתר', 'leaving oversold'),
      b === 'lo' ? W('מכירת יתר רחבה. תחתיות נבנו ברוחב נמוך מאוד, אבל הוא יכול להישאר כך חודשים.', 'Broad oversold. Lows formed at very low breadth, but it can stay there for months.') : b === 'hi' ? W('↓ שוק מתוח: שיאים מקומיים הגיעו ברוחב קיצוני.', '↓ A stretched market: local tops came at extreme breadth.') : W('↑ העלייה מתרחבת: יותר מטבעות חוזרים למגמת עלייה.', '↑ The rally is broadening: more coins back in uptrends.'), W('רוחב שוק', 'Market breadth'), 'index.html#c-breadth')));
    const dom = domSeries(D); if (dom && dom.length > 31) { const d0 = dom[dom.length - 1][1], d30 = dom[dom.length - 31][1];
      alCheck('M5-dom', d0 > 60 && d0 > d30 ? 'avoid' : 'n', 'breadth', (a, b) => A_(b === 'avoid' ? W('⬆ דומיננטיות ביטקוין מעל 60% ועולה', '⬆ Bitcoin dominance above 60% and rising') : W('דומיננטיות ביטקוין הפסיקה לעלות מעל 60%', 'Bitcoin dominance stopped rising above 60%'), d0.toFixed(1) + '%',
        b === 'avoid' ? W('↓ לאלטים: כסף עובר לביטקוין. לפי כהן אין עונת אלטים כשהנזילות הדוקה.', '↓ For alts: money moves to bitcoin. Per Cowen there is no altseason while liquidity is tight.') : W('↑ לאלטים: הלחץ עליהם נחלש.', '↑ For alts: the pressure on them eases.'), W('דומיננטיות', 'Dominance'), 'index.html#c-dominance')); }
    // S4 macro events (data/macro_calendar.json from the Fed and BLS calendars): a reminder ~1 day before, and the new value once published
    const MC = D.macroCal && D.macroCal.events ? D.macroCal.events : [], now = Date.now();
    const EVN = { fomc: W('החלטת הריבית של הפד (FOMC)', 'Fed rate decision (FOMC)'), cpi: W('מדד המחירים לצרכן בארה"ב (CPI)', 'US CPI'), jobs: W('דוח התעסוקה בארה"ב', 'US jobs report'), optexp: W('פקיעת אופציות רבעונית (Deribit)', 'Quarterly options expiry (Deribit)') };
    const ilT = (t) => new Date(t).toLocaleString(he ? 'he-IL' : 'en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'long', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    MC.forEach((e) => {
      const t = Date.parse(e.at); if (!fin(t) || now > t + 10 * 86400e3 || now < t - 36 * 3600e3) return;
      const ser = e.type === 'fomc' ? D.fedFunds : e.type === 'cpi' ? D.cpi : D.unrate, last = ser && ser.length ? ser[ser.length - 1] : null;
      let done = false, val = '';
      if (e.type === 'fomc' && last && last[0] * 1000 >= t - 6 * 3600e3) { done = true; const prev = ser.filter((r) => r[0] * 1000 < t - 86400e3).pop(); val = W('ריבית הפד עכשיו ', 'Fed funds now ') + last[1].toFixed(2) + '%' + (prev ? (last[1] > prev[1] + 0.05 ? W(' (העלאה)', ' (hike)') : last[1] < prev[1] - 0.05 ? W(' (הורדה)', ' (cut)') : W(' (ללא שינוי)', ' (unchanged)')) : ''); }
      if (e.type !== 'fomc' && last && e.ref && new Date(last[0] * 1000).toISOString().slice(0, 7) >= e.ref) { done = true;
        if (e.type === 'cpi') { const yr0 = ser.find((r) => new Date(r[0] * 1000).toISOString().slice(0, 7) === (+e.ref.slice(0, 4) - 1) + e.ref.slice(4)); val = W('אינפלציה שנתית ', 'Annual inflation ') + (yr0 ? pct(last[1] / yr0[1] - 1) : '—'); }
        else { const pr = ser[ser.length - 2]; val = W('שיעור אבטלה ', 'Unemployment ') + last[1].toFixed(1) + '%' + (pr ? ' (' + W('לפני: ', 'was ') + pr[1].toFixed(1) + '%)' : ''); } }
      const stS = done ? 'done' : now < t ? 'soon' : 'wait';
      if (stS === 'soon') { let st0 = {}; try { st0 = JSON.parse(localStorage.getItem(ALS) || '{}'); } catch (_) { /* none */ } if (!(('S4-' + e.id) in st0)) alCheck('S4-' + e.id, 'far', 'macrocal', () => null); } // a reminder must fire even on the first visit
      alCheck('S4-' + e.id, stS, 'macrocal', (a, b) => (b === 'soon' ? A_('📅 ' + W('מחר: ', 'Tomorrow: ') + EVN[e.type], ilT(t) + W(' (שעון ישראל)', ' (Israel time)') + (e.tentative ? W(' · מועד זמני', ' · tentative date') : ''),
        W('↔ יום תנודתי צפוי: להקטין סיכון ולא לפתוח פוזיציה ממונפת לפני הפרסום. ', '↔ A volatile day is likely: reduce risk, no new leveraged positions before the release. ') + (e.type === 'fomc' ? W('לפי כהן הפד והנזילות קובעים מתי יתחיל שוק שורי.', 'Per Cowen the Fed and liquidity decide when a bull market starts.') : e.type === 'cpi' ? W('אינפלציה גבוהה מהצפוי מרחיקה הורדות ריבית (↓ לנכסי סיכון); נמוכה מהצפוי מקרבת אותן (↑).', 'Hotter inflation pushes rate cuts away (↓ for risk assets); cooler brings them closer (↑).') : e.type === 'optexp' ? W('פקיעת האופציות הגדולה של הרבעון: לפניה המחיר נוטה להימשך ל-Max Pain ולקירות; אחריה הגידורים נסגרים ולעיתים מגיעה תנועה חדה. פרטים בעמוד "חיסולים ומינוף" › אופציות.', 'The big quarterly options expiry: price tends to drift toward Max Pain and the walls before it and can move sharply after it.') : W('שוק עבודה שנחלש מקרב הורדות ריבית, אבל גם מסמן סיכון למיתון.', 'A weakening job market brings rate cuts closer, but also signals recession risk.')),
        W('לוח המאקרו', 'Macro board'), 'index.html#c-macroboard')
        : b === 'done' && a !== undefined ? A_('📊 ' + W('התפרסם: ', 'Published: ') + EVN[e.type], val, W('הערך החדש מהמקור הרשמי (FRED). השווה לציפיות בכלי החדשות; ההשפעה על השוק נקבעת לפי ההפתעה מול הציפיות.', 'The new value from the official source (FRED). Compare with expectations; the market reacts to the surprise versus expectations.'), W('לוח המאקרו', 'Macro board'), 'index.html#c-macroboard') : null));
    });
    if (D.weekly && D.weekly.date) alCheck('weekly-page', D.weekly.date, 'weekly', (a, b) => A_(W('📅 הסיכום השבועי מוכן', '📅 The weekly summary is ready'), b + ' · ' + (D.weekly.count || 0) + W(' התראות השבוע', ' alerts this week'),
      W('מה השתנה השבוע: שלב המחזור, התנאים של כהן וכל ההתראות.', 'What changed this week: cycle stage, Cowen\'s conditions and every alert.'), W('הסיכום השבועי', 'Weekly summary'), 'weekly.html'));
    alertsMix();
  }
  // composites that need both the snapshot (Cowen board) and the home-page cycle values (fresh within 30 minutes)
  function alertsMix() {
    const B = lastCowen, v = cycV && Date.now() - cycV.t < 30 * 60e3 ? cycV.v : null; if (!B || !v) return;
    const he = lang() === 'he', W = (a, b) => (he ? a : b), get = (id) => B.list.find((c) => c.id === id) || {}, u = usd(v.price);
    // L3 valuation extremes
    const ord = ['Below', 'Low', 'Purple', 'Blue', 'Green', 'Yellow', 'Orange', 'Red'], bi = ord.indexOf(v.band);
    const cheap = [fin(v.z) && v.z < 0, fin(v.nu) && v.nu < 0, fin(v.pu) && v.pu < 0.5, fin(v.ma2) && v.price < v.ma2, bi >= 0 && bi <= 2].filter(Boolean).length;
    const rich = [fin(v.z) && v.z > 7, fin(v.nu) && v.nu > 0.75, fin(v.pu) && v.pu > 4, fin(v.ma2) && v.price > 5 * v.ma2, fin(v.pi) && v.pi >= 1, bi >= 6].filter(Boolean).length;
    const vs = cheap >= 4 ? 'cheap' : rich >= 4 ? 'rich' : 'n';
    alCheck('L3-valx', vs, 'valx', (a, b) => A_(b === 'cheap' ? W('⬇ מדדי שווי בקיצון זול: ', '⬇ Valuation extremes, cheap: ') + cheap + '/5' : b === 'rich' ? W('⬆ מדדי שווי בקיצון יקר: ', '⬆ Valuation extremes, expensive: ') + rich + '/6' : W('מדדי השווי יצאו מהקיצון', 'Valuation metrics left the extreme'),
      'MVRV Z ' + (fin(v.z) ? v.z.toFixed(2) : '—') + ' · NUPL ' + (fin(v.nu) ? v.nu.toFixed(2) : '—') + ' · Puell ' + (fin(v.pu) ? v.pu.toFixed(2) : '—') + ' · Rainbow ' + (v.band || '—'),
      b === 'cheap' ? W('↑ לטווח ארוך: 4 מדדי שווי ומעלה בקיצון הזול הופיעו רק בתחתיות מחזור. צבירה הדרגתית.', '↑ Long term: 4+ valuation metrics at the cheap extreme appeared only at cycle bottoms. Accumulate gradually.') : b === 'rich' ? W('↓ לטווח ארוך: 4 מדדי שווי ומעלה בקיצון היקר הופיעו רק בשיאי מחזור. מימוש הדרגתי.', '↓ Long term: 4+ at the expensive extreme appeared only at cycle tops. Take profits gradually.') : (a === 'cheap' ? W('↑ השוק התאושש מהאזור הזול ביותר.', '↑ The market recovered from the cheapest zone.') : W('↔ השוק ירד מהאזור היקר.', '↔ The market came down from the expensive zone.')),
      'MVRV Z-Score', 'index.html#c-mvrvz'));
    // M1 capitulation (2 of 4) and M2 end of capitulation
    const capC = [get('capvol').met === true, get('rloss').met === true, v.hr ? !v.hr[1] : false, fin(v.efl) && v.efl > 0 && v.price < v.efl], capN = capC.filter(Boolean).length;
    const CN = [W('נפח כניעה', 'capitulation volume'), W('גל הפסד ממומש', 'realized-loss wave'), W('כניעת כורים (Hash Ribbons)', 'miner capitulation (Hash Ribbons)'), W('מחיר מתחת לעלות החשמל', 'price below power cost')];
    alCheck('M1-capit', capN >= 2 ? 'cap' : 'n', 'capit', (a, b) => A_(b === 'cap' ? W('⬇ כניעה: ', '⬇ Capitulation: ') + capN + '/4' : W('גל הכניעה נרגע', 'The capitulation wave calmed'), CN.filter((_, i) => capC[i]).join(' · ') || u,
      b === 'cap' ? W('↓ בימים הקרובים (פאניקה), ↑ לחודשים הבאים: לפי כהן כניעה היא תנאי הכרחי לתחתית קשיחה. לפרוס קניות, לא בבת אחת.', '↓ in the coming days (panic), ↑ for the months after: per Cowen capitulation is necessary for a hard low. Spread buys, not all at once.') : W('↔ פחות מ-2 מתוך 4 סימני כניעה פעילים. אם המחיר מחזיק מעל שפל הכניעה, התחתית המקומית עובדת.', '↔ Fewer than 2 of 4 capitulation signs active. If price holds above the capitulation low, the local low is working.'),
      W('נפח כניעה', 'Capitulation volume'), 'index.html#c-capvol'));
    if (v.hr) alCheck('M2-ribbons', v.hr[1] ? 'buy' : 'cap', 'endcap', (a, b) => (b === 'buy' ? A_(W('⬆ Hash Ribbons: סיגנל קנייה', '⬆ Hash Ribbons: buy signal'), u, W('↑ סוף כניעת הכורים: היסטורית אחד מאותות הקנייה הטובים לטווח בינוני.', '↑ The end of miner capitulation: historically one of the better medium-term buy signals.'), 'Hash Ribbons', 'index.html#c-hash') : null));
    if (fin(v.efl) && v.efl > 0) alCheck('M2-efloor', v.price < v.efl ? 'below' : 'above', 'endcap', (a, b) => (b === 'above' ? A_(W('⬆ המחיר חזר מעל עלות החשמל של הכרייה', '⬆ Price back above the mining power cost'), u + W(' · עלות חשמל ', ' · power cost ') + usd(v.efl), W('↑ הכרייה חזרה להיות רווחית: בעבר זה סימן את היציאה מאזור התחתית.', '↑ Mining is profitable again: in the past this marked the exit from the bottom zone.'), W('רצפת עלות החשמל', 'Electric floor'), 'index.html#c-efloor') : null));
  }
  function alertsFromLev(A, X) {
    // S2 liquidation risk: at least 2 of 3 (extreme funding, leverage at a 90-day high, strong crowding); the crowded side gives the direction
    const he = lang() === 'he', W = (a, b) => (he ? a : b), link = A === 'BTC' ? 'index.html#c-leverage' : 'snapshot.html?a=ETH#tf-h4';
    const fH = X.f > 0.05, fL = X.f < -0.03, lv = X.pctl >= 0.95, cL = X.crowd > 50, cS = X.crowd < -50, n = [fH || fL, lv, cL || cS].filter(Boolean).length;
    const side = cL || fH ? 'L' : cS || fL ? 'S' : 'L', st = n >= 2 ? side : 'n';
    alCheck(A + '-squeeze', st, 'squeeze', (a, b) => (b === 'n' ? null : A_(A + (b === 'L' ? W(': ⚠ סכנת חיסול לונגים', ': ⚠ long liquidation risk') : W(': ⚠ סכנת חיסול שורטים', ': ⚠ short squeeze risk')),
      'Funding ' + X.f.toFixed(4) + '% · ' + W('מינוף: אחוזון ', 'leverage percentile ') + Math.round(X.pctl * 100) + W(' · עומס ', ' · crowding ') + X.crowd,
      b === 'L' ? W('↓ לימים הקרובים: הרבה סוחרים בלונג ממונף. השוק נוטה "לנקות" את הצד העמוס בירידה חדה. בלי מינוף.', '↓ For the coming days: many leveraged longs. The market tends to flush the crowded side with a sharp drop. No leverage.')
        : W('↑ לימים הקרובים: הרבה סוחרים בשורט ממונף. עלייה קטנה יכולה להפעיל גל סגירת שורטים וזינוק חד. בלי מינוף.', '↑ For the coming days: many leveraged shorts. A small rise can trigger a short squeeze. No leverage.'), W('מינוף', 'Leverage'), link)));
  }
  function alertsFromCbp(A, a24) { // part of M3 flows: keep the latest 24h average
    if (A === 'BTC' && fin(a24)) try { localStorage.setItem(CBPK, JSON.stringify({ t: Date.now(), v: a24 })); } catch (_) { /* ignore */ }
  }
  // cycle alerts (values from app.js updateCards), like Look Into Bitcoin's chart alerts
  function alertsCycle(v) {
    const he = lang() === 'he', W = (a, b) => (he ? a : b), u = usd(v.price);
    cycV = { v, t: Date.now() };
    if (fin(v.fg)) alCheck('fng', v.fg < 20 ? 'fear' : v.fg > 80 ? 'greed' : 'n', 'fng', (a, b) => (b !== 'n' ? A_(W('פחד ותאוות בצע: ', 'Fear & Greed: ') + v.fg, b === 'fear' ? W('פחד קיצוני', 'extreme fear') : W('תאוות בצע קיצונית', 'extreme greed'),
      b === 'fear' ? W('פחד קיצוני הופיע היסטורית ליד תחתיות מקומיות: אחרים מוכרים מתוך פאניקה.', 'Extreme fear historically appeared near local bottoms: others sell in panic.') : W('תאוות בצע קיצונית הופיעה ליד שיאים מקומיים: זמן להיזהר.', 'Extreme greed appeared near local tops: time to be careful.'), W('פחד ותאוות בצע', 'Fear & Greed'), 'index.html#c-fng') : null));
    alertsMix();
  }
  function riskAlert(v, u) {
    if (!fin(v.risk)) return;
    const he = lang() === 'he', W = (a, b) => (he ? a : b);
    const b = v.risk < 0.2 ? 0 : v.risk < 0.4 ? 1 : v.risk < 0.6 ? 2 : v.risk < 0.8 ? 3 : 4;
    const N = [W('נמוך מאוד (0–0.2)', 'very low (0–0.2)'), W('נמוך (0.2–0.4)', 'low (0.2–0.4)'), W('בינוני (0.4–0.6)', 'medium (0.4–0.6)'), W('גבוה (0.6–0.8)', 'high (0.6–0.8)'), W('גבוה מאוד (0.8–1)', 'very high (0.8–1)')];
    const M = [W('היסטורית אזור צבירה: מי שקנה כאן היה לרוב ברווח שנה אחרי. מתאים ל-DCA הדרגתי.', 'Historically an accumulation zone: buyers here were usually in profit a year later. Suits gradual DCA.'),
      W('השוק עדיין זול ביחס למגמה ארוכת הטווח. יחס סיכוי/סיכון טוב לקנייה הדרגתית.', 'Still cheap versus the long-term trend. Good risk/reward for gradual buying.'),
      W('אזור אמצע: ההחלטה תלויה יותר במגמה ובמאקרו.', 'Middle zone: decisions depend more on trend and macro.'),
      W('החלק המאוחר של שוק שורי לפי ההיסטוריה. זמן לתכנן מימוש הדרגתי.', 'Historically the late part of a bull market. Time to plan gradual profit-taking.'),
      W('כמעט כל שיא מחזור היה כאן. קנייה חדשה מסוכנת במיוחד; מימוש הדרגתי.', 'Almost every cycle top was here. New buying is especially risky; sell gradually.')];
    alCheck('risk', b, 'risk', (a, c) => A_(W('סיכון ביטקוין עבר מתחום ', 'Bitcoin risk moved from ') + N[a] + W(' לתחום ', ' to ') + N[c], u + W(' · סיכון ', ' · risk ') + v.risk.toFixed(2),
      (c > a ? W('הסיכון עלה: המחיר מתרחק מהקו ההוגן. ', 'Risk rose: price is moving away from fair value. ') : W('הסיכון ירד: המחיר מתקרב לאזור זול יותר. ', 'Risk fell: price is moving towards a cheaper zone. ')) + M[c],
      W('סיכון (0–1)', 'Risk (0–1)'), 'index.html#c-risk'));
  }
  window.SiteAlerts = { cycle: (v) => { try { alertsCycle(v); } catch (e) { console.warn(e); } } };
  // for the daily e-mail run (scripts/alerts_run.py): a short state summary of the Cowen board
  window.SiteAlertsSummary = () => { const B = lastCowen; if (!B) return null; return { p: B.p, rs: B.rs, ro: B.ro, rp: B.rp, bal: B.bal, met: B.longMet + B.midMet, all: B.longN + B.midN,
    rows: B.list.map((c) => ({ id: c.id, name: c.name, now: c.now, met: c.met })), bias: lastBtcRes ? lastBtcRes.tfs.map((R) => ({ tf: R.tf.key, bias: R.bias, name: tr(BIAS[R.bias]) })) : [],
    // 2026-12-09: the full per-timeframe picture for the analyst engine (scripts/analyst.py): score, confidence, levels, Wyckoff, every signal
    tfx: lastBtcRes ? lastBtcRes.tfs.map((R) => { const wy = (R.sigs.find((x) => x.id === 'wyck') || {}).wy; const he0 = (t) => (Array.isArray(t) ? t[0] : String(t || ''));
      return { tf: R.tf.key, bias: R.bias, conf: R.conf, score: +R.score.toFixed(3), agree: +R.agree.toFixed(2), pos: R.pos, neg: R.neg, neu: R.neu, lv: R.lv,
        sigs: R.sigs.map((x) => ({ id: x.id, name: he0(x.name), s: x.s, w: x.w, val: he0(x.val), txt: he0(x.txt).slice(0, 400), lv: x.lv })),
        wy: wy ? { phase: wy.phase, name: wy.name, kind: he0(wy.kind), ev: wy.ev ? wy.ev.e : null, sup: wy.sup, res: wy.res, pos: wy.pos, s: wy.s, txt: he0(wy.txt) } : null }; }) : [],
    cw: B.list.map((c) => ({ id: c.id, hz: c.hz, met: c.met })) }; };
  const tierMark = (k) => { const t = (ALMETA[k] || {}).t; return t === 1 ? '<span class="al-t1" title="קריטית">⭐</span> ' : t === 3 ? '<span class="al-t3">ℹ</span> ' : ''; };
  // the hover window of an alert: criterion / why / what it signals, plus links to the site chart and the original data source
  function alInfoHTML(k) {
    const M0 = ALMETA[k]; if (!M0) return ''; const he = lang() === 'he';
    const tn = M0.t === 1 ? (he ? '⭐ קריטית' : '⭐ Critical') : M0.t === 3 ? (he ? 'מידע' : 'Info') : (he ? 'רגילה' : 'Regular');
    return '<div class="al-tip-t">' + tn + '</div><div class="al-tip-b">' + esc(tr(M0.info)) + '</div>' + (M0.src && M0.src.length ? '<div class="al-tip-s"><b>' + (he ? 'מקורות: ' : 'Sources: ') + '</b>' +
      M0.src.map(([nm, url]) => '<a href="' + esc(url) + '"' + (/^https?:/.test(url) ? ' target="_blank" rel="noopener"' : '') + '>' + esc(typeof nm === 'string' ? nm : tr(nm)) + (/^https?:/.test(url) ? ' ↗' : ' ›') + '</a>').join(' · ') + '</div>' : '');
  }
  function hookAlInfo(root) {
    let tip = document.getElementById('al-tip'); if (!tip) { tip = document.createElement('div'); tip.id = 'al-tip'; document.body.append(tip); tip.addEventListener('mouseenter', () => clearTimeout(tip.__h)); tip.addEventListener('mouseleave', () => { tip.__h = setTimeout(() => tip.classList.remove('on'), 250); }); }
    const show = (lab) => { clearTimeout(tip.__h); tip.innerHTML = alInfoHTML(lab.dataset.info); if (!tip.innerHTML) return; tip.classList.add('on'); const r = lab.getBoundingClientRect(), w = Math.min(440, window.innerWidth - 20);
      tip.style.width = w + 'px'; tip.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + 'px'; const h = tip.offsetHeight;
      tip.style.top = (r.bottom + h + 8 < window.innerHeight ? r.bottom + 4 : Math.max(6, r.top - h - 4)) + 'px'; };
    const sc0 = root.querySelector('.al-box'); if (sc0) sc0.addEventListener('scroll', () => tip.classList.remove('on'), { passive: true });
    root.querySelectorAll('[data-info]').forEach((lab) => {
      lab.addEventListener('mouseenter', () => show(lab)); lab.addEventListener('mouseleave', () => { tip.__h = setTimeout(() => tip.classList.remove('on'), 250); });
      const ii = lab.querySelector('.al-i'); if (ii) ii.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (tip.classList.contains('on')) tip.classList.remove('on'); else show(lab); });
    });
  }
  // Esc closes the alert dialogs (2026-12-08)
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') ['al-panel', 'al-log'].forEach((id) => { const m = document.getElementById(id); if (m) m.classList.remove('on'); }); });
  function alertsPanel() {
    const he = lang() === 'he', c = alCfg();
    let m = document.getElementById('al-panel');
    if (!m) { m = document.createElement('div'); m.id = 'al-panel'; m.className = 'sn-big'; document.body.append(m); m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('on'); }); }
    const perm = 'Notification' in window ? Notification.permission : 'unsupported';
    m.innerHTML = '<div class="sn-big-box al-box"><button type="button" class="sn-close sn-big-x" aria-label="Close">✕</button><h3>🔔 ' + (he ? 'הגדרות התראות' : 'Alert settings') + '</h3>' +
      '<label class="al-main"><input type="checkbox" data-k="on"' + (c.on ? ' checked' : '') + '> <b>' + (he ? 'הקפץ התראות (חלון, צליל והתראת מערכת)' : 'Pop up alerts (toast, sound and system notification)') + '</b></label>' +
      '<label class="al-main"><input type="checkbox" data-k="crit"' + (c.crit ? ' checked' : '') + '> ' + (he ? 'להקפיץ רק התראות קריטיות (⭐). השאר נרשמות בפעמון בלבד.' : 'Pop up only critical alerts (⭐). The rest are logged in the bell only.') + '</label>' +
      '<div class="al-legend">' + (he
        ? '<b>איך לקרוא את הרשימה:</b><br><b>L</b> = טווח ארוך (חודשים עד שנים): <b>מה עושים</b>, לצבור, להחזיק או לממש. <b>M</b> = טווח בינוני (שבועות עד חודשים): <b>האם זו התחתית או השיא</b>. <b>S</b> = טווח קצר (ימים): <b>ניהול סיכון</b> בלבד.<br>' +
          '<b>⭐ קריטית</b> = שינוי שמשנה את ההחלטה עצמה (לקנות, להחזיק, לממש, או שהמסקנה כבר לא תקפה); מופיעה ראשונה במייל. <b>רגילה</b> (בלי סימן) = מאשרת או מחלישה את התמונה, אבל לבד לא משנה החלטה. <b>ℹ מידע</b> = רקע: סנטימנט, כיוון קצר וסיכומים.<br>' +
          'הצבע על התראה (או לחץ על ⓘ בטלפון) כדי לראות את הקריטריון המדויק, למה היא חשובה, מה היא מסמנת, ומאיפה הנתון מגיע.'
        : '<b>How to read the list:</b><br><b>L</b> = long term (months to years): <b>what to do</b>, accumulate, hold or sell. <b>M</b> = medium term (weeks to months): <b>is this the low or the top</b>. <b>S</b> = short term (days): <b>risk management</b> only.<br>' +
          '<b>⭐ Critical</b> = a change that changes the decision itself (buy, hold, sell, or the view is no longer valid); first in the e-mail. <b>Regular</b> (no mark) = confirms or weakens the picture but does not change a decision alone. <b>ℹ Info</b> = background: sentiment, short direction and summaries.<br>' +
          'Hover an alert (or tap ⓘ on a phone) for the exact criterion, why it matters, what it signals and where the data comes from.') + '</div>' +
      '<div class="al-list">' + AL_ITEMS.map(([k, lb]) => (k === '#' ? '<h4 class="al-grp">' + tr(lb) + '</h4>' : '<label data-info="' + k + '"><input type="checkbox" data-i="' + k + '"' + (c.items[k] ? ' checked' : '') + '> ' + tierMark(k) + tr(lb) + ' <span class="al-i">ⓘ</span></label>')).join('') + '</div>' +
      '<label><input type="checkbox" data-k="sound"' + (c.sound ? ' checked' : '') + '> ' + (he ? 'צליל' : 'Sound') + '</label>' +
      '<p class="al-perm">' + (perm === 'granted' ? (he ? '✓ התראות מערכת מאושרות בדפדפן הזה.' : '✓ System notifications are allowed in this browser.') : perm === 'denied' ? (he ? 'התראות מערכת חסומות בדפדפן. אפשר לאשר בהגדרות האתר (סמל המנעול ליד הכתובת).' : 'System notifications are blocked; allow them in the site settings (lock icon).') : '<button type="button" class="sn-run al-ask">' + (he ? 'אשר התראות מערכת' : 'Allow system notifications') + '</button>') + '</p>' +
      '<p class="muted tr-note">' + (he ? 'כל התראה נרשמת תמיד בפעמון שליד כפתור English, גם כשההקפצה כבויה. הבדיקה רצה כל עוד האתר פתוח בלשונית (גם ברקע). התראה נוצרת רק כשמצב משתנה.' : 'Every alert is always logged in the bell next to the English button, even with pop-ups off. Checks run while the site is open in a tab (also in the background). An alert is created only when a condition changes.') + '</p>' +
      '<button type="button" class="sn-copy al-test">' + (he ? 'שלח התראת בדיקה' : 'Send a test alert') + '</button></div>';
    m.classList.add('on');
    m.querySelector('.sn-big-x').addEventListener('click', () => m.classList.remove('on'));
    m.querySelectorAll('input').forEach((i) => i.addEventListener('change', () => { const c2 = alCfg(); if (i.dataset.k) c2[i.dataset.k] = i.checked; else c2.items[i.dataset.i] = i.checked; alSave(c2); paintBells(); }));
    hookAlInfo(m);
    const ask = m.querySelector('.al-ask'); if (ask) ask.addEventListener('click', async () => { try { await Notification.requestPermission(); } catch (_) { /* ignore */ } alertsPanel(); });
    m.querySelector('.al-test').addEventListener('click', () => { const c2 = alCfg(); const was = c2.on; c2.on = true; alSave(c2);
      notify(A_(he ? 'התראת בדיקה' : 'Test alert', he ? 'ככה תיראה התראה מהאתר.' : 'This is how an alert from the site looks.', he ? 'זו רק בדיקה. התראות אמיתיות יופיעו כאן עם הסבר מה הן אומרות.' : 'Only a test. Real alerts show here with what they mean.', he ? 'הגדרות התראות' : 'Alert settings', null), null); c2.on = was; alSave(c2); });
  }
  // ---------- header bell (next to the English button): the alert log with where and what it means ----------
  function ago(t) { const s0 = Math.round((Date.now() - t) / 1000), he = lang() === 'he'; if (s0 < 60) return he ? 'עכשיו' : 'now'; const m0 = Math.round(s0 / 60); if (m0 < 60) return he ? `לפני ${m0} דק'` : `${m0} min ago`; const h0 = Math.round(m0 / 60); if (h0 < 48) return he ? `לפני ${h0} שע'` : `${h0} h ago`; return he ? `לפני ${Math.round(h0 / 24)} ימים` : `${Math.round(h0 / 24)} days ago`; }
  function paintHeaderBell() {
    const nav = document.querySelector('.sitenav'); if (!nav) return;
    let b = document.querySelector('.hdr-bell');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'hdr-bell'; b.innerHTML = '🔔<span class="hdr-badge"></span>'; const lb = nav.querySelector('.lang-btn'); nav.insertBefore(b, lb ? lb.nextSibling : null); b.addEventListener('click', bellPanel); }
    const l = alLog(), unread = l.filter((q) => !q.read).length;
    b.hidden = !l.length; b.classList.toggle('has', unread > 0);
    b.querySelector('.hdr-badge').textContent = unread ? String(unread) : '';
    b.title = lang() === 'he' ? (unread ? unread + ' התראות חדשות' : 'התראות') : (unread ? unread + ' new alerts' : 'Alerts');
  }
  function bellPanel() {
    const he = lang() === 'he', l = alLog();
    let m = document.getElementById('al-log'); if (!m) { m = document.createElement('div'); m.id = 'al-log'; m.className = 'sn-big'; document.body.append(m); m.addEventListener('click', (e) => { if (e.target === m) { m.classList.remove('on'); return; } const a = e.target.closest('a[href]'); if (a && a.target !== '_blank') { const li = a.closest('li[data-i]'); if (li) { const l0 = alLog(), q0 = l0[+li.dataset.i]; if (q0 && !q0.read) { q0.read = true; alLogSave(l0); paintHeaderBell(); } } m.classList.remove('on'); } }); }
    m.innerHTML = '<div class="sn-big-box al-box al-logbox"><button type="button" class="sn-close sn-big-x" aria-label="Close">✕</button><h3>🔔 ' + (he ? 'התראות' : 'Alerts') + '</h3>' +
      (l.length ? '<label class="al-all"><input type="checkbox" class="al-selall"> ' + (he ? 'סמן הכל' : 'Select all') + '</label><ol class="al-items">' + l.map((q, i) => '<li data-i="' + i + '" class="' + (q.read ? '' : 'new') + '"><div class="al-h"><label class="al-chk"><input type="checkbox" data-i="' + i + '"> ' + tierMark(q.item) + '<b>' + esc(q.title) + '</b></label>' + (q.link ? '<a class="al-open" href="' + esc(alHref(q.link)) + '">' + (he ? 'פתח את העמוד ›' : 'Open the page ›') + '</a>' : '') + '<span class="muted">' + ago(q.t) + '</span><button type="button" class="al-del" data-i="' + i + '" title="' + (he ? 'מחק' : 'Delete') + '">✕</button></div>' +
        '<div class="al-b">' + esc(q.body || '') + '</div>' + (q.expl ? '<div class="al-e"><b>' + (he ? 'הסבר: ' : 'Explanation: ') + '</b>' + esc(q.expl) + '</div>' : '') + (function () { const d = q.deep && q.deep.length ? q.deep : (() => { try { return alDeep(q.item); } catch (_) { return []; } })(); return d.length ? '<details class="al-deep" open><summary>' + (he ? 'הסבר מורחב' : 'Full explanation') + '</summary>' + d.map(([h0, t0]) => '<p><b>' + esc(h0) + ':</b> ' + esc(t0) + '</p>').join('') + '</details>' : ''; })() +
        (ALMETA[q.item] && ALMETA[q.item].src ? '<div class="al-w al-src">' + (he ? 'מקור הנתון: ' : 'Data source: ') + ALMETA[q.item].src.filter(([, url]) => /^https?:/.test(url)).map(([nm, url]) => '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(typeof nm === 'string' ? nm : tr(nm)) + ' ↗</a>').join(' · ') + ' <span class="al-i" data-info="' + q.item + '">ⓘ</span></div>' : '') +
        (q.where ? '<div class="al-w">' + (he ? 'מיקום באתר: ' : 'Where on the site: ') + (q.link ? '<a href="' + esc(alHref(q.link)) + '">' + esc(q.where) + ' ›</a>' : esc(q.where)) + '</div>' : '') + '</li>').join('') + '</ol>'
        : '<p class="muted">' + (he ? 'אין התראות עדיין. התראה נוצרת כשאחד התנאים משתנה.' : 'No alerts yet. An alert is created when a condition changes.') + '</p>') +
      '<div class="al-actions">' + (l.length ? '<button type="button" class="sn-run al-delsel" disabled>' + (he ? 'מחק את המסומנות' : 'Delete selected') + '</button><button type="button" class="sn-copy al-clear">' + (he ? 'נקה הכל' : 'Clear all') + '</button>' : '') + '<button type="button" class="sn-copy al-settings">' + (he ? 'הגדרות התראות' : 'Alert settings') + '</button></div>' +
      '<p class="muted tr-note">' + (he ? 'נשמרות עד 30 התראות, והתראות בנות יותר מ-14 יום נמחקות לבד.' : 'Up to 30 alerts are kept; alerts older than 14 days are removed automatically.') + '</p></div>';
    m.classList.add('on');
    m.querySelector('.sn-big-x').addEventListener('click', () => m.classList.remove('on'));
    m.querySelector('.al-settings').addEventListener('click', () => { m.classList.remove('on'); alertsPanel(); });
    hookAlInfo(m);
    const clr = m.querySelector('.al-clear'); if (clr) clr.addEventListener('click', () => { alLogSave([]); m.classList.remove('on'); paintHeaderBell(); });
    const del = (idx) => { const cur = alLog().filter((_, i) => !idx.includes(i)); alLogSave(cur); if (cur.length) bellPanel(); else { m.classList.remove('on'); paintHeaderBell(); } };
    m.querySelectorAll('.al-del').forEach((b) => b.addEventListener('click', () => del([+b.dataset.i])));
    const boxes = [...m.querySelectorAll('.al-chk input')], ds = m.querySelector('.al-delsel'), sa = m.querySelector('.al-selall');
    const upd = () => { const n = boxes.filter((x) => x.checked).length; if (ds) { ds.disabled = !n; ds.textContent = (he ? 'מחק את המסומנות' : 'Delete selected') + (n ? ' (' + n + ')' : ''); } };
    boxes.forEach((x) => x.addEventListener('change', upd));
    if (sa) sa.addEventListener('change', () => { boxes.forEach((x) => { x.checked = sa.checked; }); upd(); });
    if (ds) ds.addEventListener('click', () => del(boxes.filter((x) => x.checked).map((x) => +x.dataset.i)));
    m.querySelectorAll('.al-w a').forEach((a) => a.addEventListener('click', () => m.classList.remove('on')));
    alLogSave(l.map((q) => Object.assign(q, { read: true }))); paintHeaderBell();
  }
  paintHeaderBell(); setInterval(paintHeaderBell, 60000);
  // ---------- new video summaries (videos/state.json, written every 2 h by .github/workflows/video-digest.yml) ----------
  // the first visit only remembers what exists; every summary that appears after that goes to the bell (and a pop-up when alerts are on)
  const VSK = 'btc-charts-videos-seen-v2'; // v2 (2026-12-08, Moshe): the first visit also puts the existing summaries of the last 7 days in the bell
  async function checkVideos() {
    try {
      const r = await fetch('videos/state.json?t=' + Math.floor(Date.now() / 300000), { cache: 'no-store' }); if (!r.ok) return;
      const st = await r.json(), done = Object.values(st.done || {}).sort((a, b) => String(b.added || b.published).localeCompare(String(a.added || a.published)));
      let seen = null; try { seen = JSON.parse(localStorage.getItem(VSK) || 'null'); } catch (_) { seen = null; }
      let fresh;
      if (!Array.isArray(seen)) { const wk = Date.now() - 7 * 86400000; fresh = done.filter((x) => Date.parse(x.added || x.published || 0) >= wk).slice(0, 15).reverse(); }
      else fresh = done.filter((x) => !seen.includes(x.id)).reverse();
      const he = lang() === 'he';
      const mk = (x) => A_((he ? '🎬 סיכום חדש: ' : '🎬 New summary: ') + x.channel, (x.title_he || x.title) + (x.one_line ? ' · ' + x.one_line : ''), he ? 'סיכום של כ-8 עמודים עם צילומי גרפים ומסקנות, נוצר אוטומטית מהסרטון.' : 'About 8 pages with charts and conclusions, created automatically from the video.', he ? 'סיכומי סרטונים' : 'Video summaries', 'videos/' + x.id + '.html');
      if (!Array.isArray(seen)) { const l = alLog(); fresh.forEach((x) => l.unshift(Object.assign({ t: Date.parse(x.added || x.published) || Date.now(), item: 'videos', read: false }, mk(x)))); l.sort((a, b) => b.t - a.t); alLogSave(l); paintHeaderBell(); } // existing ones: into the bell quietly, no pop-ups
      else fresh.forEach((x) => notify(mk(x), 'videos'));
      if (fresh.length || !Array.isArray(seen)) localStorage.setItem(VSK, JSON.stringify(done.map((x) => x.id)));
    } catch (_) { /* offline: try again later */ }
  }
  checkVideos(); setInterval(checkVideos, 10 * 60000);
  // ---------- new highs on the top-100 coins (data/newhighs.json, every 15 min from update-data.yml; Moshe 2026-12-16) ----------
  // one bell entry per batch of new events, listing every coin with ALL the criteria it met; pop-up only when the batch
  // has a 52-week or all-time high (option A), otherwise into the bell quietly. The first visit only remembers.
  const NHK = 'btc-charts-newhighs-seen-v1';
  const NHL = { ATH: L('כל הזמנים', 'all time'), '52W': L('52 שבועות', '52 weeks'), '6M': L('6 חודשים', '6 months'), '3M': L('3 חודשים', '3 months'), '1M': L('חודש', '1 month') };
  const NHO = ['ATH', '52W', '6M', '3M', '1M'];
  async function checkNewHighs() {
    try {
      const r = await fetch('data/newhighs.json?t=' + Math.floor(Date.now() / 300000), { cache: 'no-store' }); if (!r.ok) return;
      const j = await r.json(), ev = j.events || [];
      let seen = null; try { seen = JSON.parse(localStorage.getItem(NHK) || 'null'); } catch (_) { seen = null; }
      const save = () => { try { localStorage.setItem(NHK, JSON.stringify(ev.map((e) => e.id).slice(-600))); } catch (_) { /* ignore */ } };
      if (!Array.isArray(seen)) { save(); return; }
      const fresh = ev.filter((e) => !seen.includes(e.id)); if (!fresh.length) return;
      const he = lang() === 'he', by = {};
      fresh.forEach((e) => { (by[e.sym] = by[e.sym] || []).push(e.crit); });
      const top = (cs) => NHO.findIndex((c) => cs.includes(c));
      const syms = Object.keys(by).sort((a, b) => top(by[a]) - top(by[b]));
      const big = syms.filter((x) => by[x].includes('ATH') || by[x].includes('52W'));
      const line = (x) => x + ' (' + NHO.filter((c) => by[x].includes(c)).map((c) => tr(NHL[c])).join(', ') + ')';
      const title = (he ? '🚀 שיא חדש: ' : '🚀 New high: ') + (big.length ? big.slice(0, 4).join(', ') + (big.length > 4 ? ' +' + (big.length - 4) : '') + ' · ' + (he ? '52 שבועות / כל הזמנים' : '52 weeks / all time') : syms.slice(0, 4).join(', ') + (syms.length > 4 ? ' +' + (syms.length - 4) : ''));
      const body = syms.map(line).join(' · ');
      const a = A_(title, body, he ? 'השיא של הנר היומי של היום (UTC) עבר את הגבוה של כל החלון שלפניו. אחרי סגירת היום יסומן בדף האלטקוינים אם נסגר מעל השיא (✅) או חזר מתחת (⚠️ חשד ל-UT).' : 'Today\'s daily high (UTC) passed the high of the whole window before it. After the day closes the altcoins page marks whether it closed above (✅) or fell back below (⚠️ possible UT).', he ? 'דף האלטקוינים · שיאים חדשים' : 'Altcoins page · New highs', 'alts.html#newhighs');
      if (big.length) notify(a, 'newhighs');
      else { let deep = []; try { deep = alDeep('newhighs'); } catch (_) { deep = []; } const l = alLog(); l.unshift(Object.assign({ t: Date.now(), item: 'newhighs', tier: 2, read: false, deep }, a)); alLogSave(l); paintHeaderBell(); }
      save();
    } catch (_) { /* offline: try again later */ }
  }
  checkNewHighs(); setInterval(checkNewHighs, 5 * 60000);
  window.addEventListener('storage', (e) => { if (e.key === ALG) paintHeaderBell(); });
  function bellHTML() { return '<button type="button" class="al-bell' + (alCfg().on ? ' on' : '') + '" title="' + (lang() === 'he' ? 'התראות' : 'Alerts') + '">🔔</button>'; }
  function paintBells() { document.querySelectorAll('.al-bell').forEach((b) => b.classList.toggle('on', alCfg().on)); }
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.al-bell')) alertsPanel(); });

  // ---------- extra blocks in each timeframe box: levels map, track record, trade calculator ----------
  function extras(R, res) {
    const he = lang() === 'he', c = R.tf.key === 'h4' ? res.D.k4 : R.tf.key === 'd1' ? res.D.k1 : res.D.kw;
    let out = '';
    try { const M = levelMap(c, res.D, R.tf.key, R), dots = (n) => '●'.repeat(Math.min(4, Math.round(n))) + '○'.repeat(Math.max(0, 4 - Math.round(n)));
      const row = (g, up) => '<tr class="' + (g.str >= 2.5 ? 'lv-strong' : '') + '"><td class="num ' + (up ? 'dn' : 'up') + '"><b>' + usd(g.v) + '</b></td><td class="num" dir="ltr">' + (g.v >= M.p ? '+' : '') + ((g.v / M.p - 1) * 100).toFixed(1) + '%</td><td class="lv-dots" title="' + g.str + '">' + dots(g.str) + '</td><td class="lv-src">' + esc(g.names.join(' · ')) + '</td></tr>';
      out += '<details class="sn-x" open><summary>' + (he ? 'מפת רמות' : 'Levels map') + ' <span class="muted">' + (he ? '(רמה שכמה מקורות מסכימים עליה חזקה יותר)' : '(a level several sources agree on is stronger)') + '</span></summary>' +
        '<table class="lv-tab"><thead><tr><th>' + (he ? 'רמה' : 'Level') + '</th><th>' + (he ? 'מרחק' : 'Distance') + '</th><th>' + (he ? 'חוזק' : 'Strength') + '</th><th>' + (he ? 'מקורות' : 'Sources') + '</th></tr></thead><tbody>' +
        M.above.slice().reverse().map((g) => row(g, true)).join('') + '<tr class="lv-now"><td class="num"><b>' + usd(M.p) + '</b></td><td colspan="3">' + (he ? '◄ מחיר עכשיו' : '◄ price now') + '</td></tr>' + M.below.map((g) => row(g, false)).join('') + '</tbody></table></details>';
    } catch (e) { console.warn(e); }
    try { const T0 = trackRecord(c, R.tf.key), hz = R.tf.key === 'h4' ? (he ? '24 שעות' : '24 hours') : R.tf.key === 'd1' ? (he ? '7 ימים' : '7 days') : (he ? '4 שבועות' : '4 weeks');
      const pc = (a, b) => (b ? Math.round(a / b * 100) + '%' : '—'), avg = (x) => (x[0] ? ((x[2] / x[0]) * 100).toFixed(2) + '%' : '—');
      const LR = liveRecord(res, R.tf.key);
      out += '<details class="sn-x"><summary>' + (he ? 'דיוק היסטורי' : 'Track record') + ' <span class="muted">' + (he ? `(החלק הטכני, ${T0.bull[0] + T0.bear[0] + T0.neu} נרות אחורה)` : `(technical part, ${T0.bull[0] + T0.bear[0] + T0.neu} bars back)`) + '</span></summary><div class="trk-grid">' +
        '<div><b class="up">' + pc(T0.bull[1], T0.bull[0]) + '</b><span>' + (he ? `כשהיה שורי, המחיר עלה תוך ${hz}` : `when bullish, price rose within ${hz}`) + '</span><i>' + T0.bull[0] + (he ? ' מקרים · ממוצע ' : ' cases · avg ') + '<span dir="ltr">' + avg(T0.bull) + '</span></i></div>' +
        '<div><b class="dn">' + pc(T0.bear[1], T0.bear[0]) + '</b><span>' + (he ? `כשהיה דובי, המחיר ירד תוך ${hz}` : `when bearish, price fell within ${hz}`) + '</span><i>' + T0.bear[0] + (he ? ' מקרים · ממוצע ' : ' cases · avg ') + '<span dir="ltr">' + avg(T0.bear) + '</span></i></div>' +
        '<div><b>' + pc(T0.base[1], T0.base[0]) + '</b><span>' + (he ? `בסיס להשוואה: כמה פעמים המחיר עלה תוך ${hz} בכלל` : `baseline: how often price rose within ${hz} at all`) + '</span><i>' + T0.base[0] + (he ? ' נרות' : ' bars') + '</i></div>' +
        '</div><p class="muted tr-note">' + (he ? 'מחושב מחדש על נרות העבר עם אותם כללים של המגמה, RSI ו-MACD (בלי נגזרים ו-On-chain, שאין להם היסטוריה חינמית מספקת). מעל הבסיס = לכלי יש יתרון. ' : 'Recomputed on past bars with the same trend, RSI and MACD rules (no derivatives or on-chain: not enough free history). Above the baseline = the tool has an edge. ') +
        (LR ? (he ? `יומן בדפדפן הזה: ${LR.ok}/${LR.n} תחזיות צדקו${LR.pend ? `, ${LR.pend} עוד ממתינות` : ''}.` : `Log in this browser: ${LR.ok}/${LR.n} calls were right${LR.pend ? `, ${LR.pend} pending` : ''}.`) : '') + '</p></details>';
    } catch (e) { console.warn(e); }
    out += calcHTML(R, res);
    return out;
  }
  function calcHTML(R, res) {
    const he = lang() === 'he', lv = R.lv, long = R.bias >= 0;
    let st = {}; try { st = JSON.parse(localStorage.getItem('snap-calc') || '{}'); } catch (_) { st = {}; }
    const acct = st.acct || 10000, risk = st.risk || 1;
    const stop = long ? lv.sup : lv.res, t1 = long ? lv.res : lv.sup, t2 = long ? lv.res2 : lv.sup2;
    const f = (v) => (fin(v) ? (v >= 100 ? v.toFixed(0) : v.toFixed(2)) : '');
    return '<details class="sn-x sn-calc" data-tf="' + R.tf.key + '"><summary>' + (he ? 'מחשבון עסקה' : 'Trade calculator') + ' <span class="muted">' + (he ? '(גודל פוזיציה לפי סיכון קבוע)' : '(position size for a fixed risk)') + '</span></summary>' +
      '<div class="calc-grid">' +
      '<label>' + (he ? 'כיוון' : 'Side') + '<select data-k="side"><option value="L"' + (long ? ' selected' : '') + '>' + (he ? 'לונג' : 'Long') + '</option><option value="S"' + (!long ? ' selected' : '') + '>' + (he ? 'שורט' : 'Short') + '</option></select></label>' +
      '<label>' + (he ? 'גודל תיק ($)' : 'Account ($)') + '<input data-k="acct" type="number" min="0" step="100" value="' + acct + '"></label>' +
      '<label>' + (he ? 'סיכון לעסקה (%)' : 'Risk per trade (%)') + '<input data-k="risk" type="number" min="0.1" step="0.1" value="' + risk + '"></label>' +
      '<label>' + (he ? 'כניסה' : 'Entry') + '<input data-k="entry" type="number" step="any" value="' + f(lv.p) + '"></label>' +
      '<label>' + (he ? 'סטופ (נקודת הביטול)' : 'Stop (invalidation)') + '<input data-k="stop" type="number" step="any" value="' + f(stop) + '"></label>' +
      '<label>' + (he ? 'יעד 1' : 'Target 1') + '<input data-k="t1" type="number" step="any" value="' + f(t1) + '"></label>' +
      '<label>' + (he ? 'יעד 2' : 'Target 2') + '<input data-k="t2" type="number" step="any" value="' + f(t2) + '"></label>' +
      '</div><div class="calc-out"></div><p class="muted tr-note">' + (he ? 'הסטופ והיעדים ממולאים מרמות המפתח של הטווח הזה. אפשר לשנות כל שדה. לא ייעוץ השקעות.' : 'Stop and targets are filled from this timeframe\'s key levels; every field can be changed. Not investment advice.') + '</p></details>';
  }
  function hookCalcs(body, res) {
    const he = lang() === 'he';
    body.querySelectorAll('.sn-calc').forEach((box) => {
      const v = (k) => { const e = box.querySelector('[data-k="' + k + '"]'); return e.tagName === 'SELECT' ? e.value : parseFloat(e.value); };
      const calc = () => {
        const long = v('side') === 'L', acct = v('acct'), risk = v('risk'), en = v('entry'), sl = v('stop'), t1 = v('t1'), t2 = v('t2');
        try { localStorage.setItem('snap-calc', JSON.stringify({ acct, risk })); } catch (_) { /* ignore */ }
        const out = box.querySelector('.calc-out'), per = long ? en - sl : sl - en;
        if (!(acct > 0 && risk > 0 && en > 0 && per > 0)) { out.innerHTML = '<span class="dn">' + (he ? 'הסטופ צריך להיות ' + (long ? 'מתחת' : 'מעל') + ' לכניסה.' : 'The stop must be ' + (long ? 'below' : 'above') + ' the entry.') + '</span>'; return; }
        const riskUsd = acct * risk / 100, qty = riskUsd / per, pos = qty * en, lev = pos / acct;
        const rr = (t) => (fin(t) && t > 0 ? ((long ? t - en : en - t) / per) : NaN), r1 = rr(t1), r2 = rr(t2);
        const cell = (a, b, cls) => '<div><span>' + a + '</span><b class="num ' + (cls || '') + '" dir="ltr">' + b + '</b></div>';
        out.innerHTML = cell(he ? 'סיכון בדולרים' : 'Risk ($)', '$' + riskUsd.toFixed(0)) + cell(he ? 'גודל פוזיציה' : 'Position size', qty.toFixed(res.A === 'BTC' ? 4 : 3) + ' ' + res.A) + cell(he ? 'שווי פוזיציה' : 'Position value', '$' + Math.round(pos).toLocaleString('en-US')) +
          cell(he ? 'מינוף נדרש' : 'Leverage needed', '×' + lev.toFixed(2), lev > 5 ? 'dn' : '') + cell(he ? 'מרחק לסטופ' : 'Stop distance', (per / en * 100).toFixed(2) + '%') +
          cell(he ? 'יחס סיכוי/סיכון יעד 1' : 'R:R target 1', fin(r1) ? r1.toFixed(2) + 'R' : '—', r1 >= 2 ? 'up' : r1 < 1 ? 'dn' : '') + cell(he ? 'יחס סיכוי/סיכון יעד 2' : 'R:R target 2', fin(r2) ? r2.toFixed(2) + 'R' : '—', r2 >= 2 ? 'up' : r2 < 1 ? 'dn' : '') +
          cell(he ? 'רווח ביעד 1' : 'Profit at target 1', fin(r1) ? '$' + Math.round(r1 * riskUsd).toLocaleString('en-US') : '—');
      };
      box.querySelectorAll('input, select').forEach((e) => e.addEventListener('input', calc)); box.querySelector('select').addEventListener('change', (e) => {
        const R = res.tfs.find((q) => q.tf.key === box.dataset.tf), long = e.target.value === 'L', set = (k, x) => { const el2 = box.querySelector('[data-k="' + k + '"]'); if (fin(x)) el2.value = x >= 100 ? x.toFixed(0) : x.toFixed(2); };
        set('stop', long ? R.lv.sup : R.lv.res); set('t1', long ? R.lv.res : R.lv.sup); set('t2', long ? R.lv.res2 : R.lv.sup2); calc(); });
      calc();
    });
  }

  // ---------- snapshot page ----------
  let pageState = { A: 'BTC', res: null };
  function renderPage(root) {
    try { const q = new URLSearchParams(location.search).get('a'); pageState.A = q === 'ETH' ? 'ETH' : (localStorage.getItem('snap-asset') === 'ETH' ? 'ETH' : 'BTC'); } catch (_) { /* ignore */ }
    root.innerHTML = '<button type="button" class="sn-close" aria-label="Close">✕</button><div class="sn-bar"><button type="button" class="sn-back"></button><div class="sn-seg" role="group"><button type="button" data-a="BTC">BTC</button><button type="button" data-a="ETH">ETH</button></div>' +
      '<button type="button" class="sn-run"></button><button type="button" class="sn-copy"></button>' + bellHTML() + '<span class="sn-at muted"></span></div>' +
      '<div class="sn-pills"></div><div class="sn-body"></div><details class="sn-method"><summary></summary><p></p></details><p class="sn-disc"></p>';
    const run = async (force) => {
      const btn = root.querySelector('.sn-run'); btn.disabled = true; btn.textContent = tr(T.running);
      try { pageState.res = await analyze(pageState.A, force); try { logVerdicts(pageState.res); alertsFromSnapshot(pageState.res); } catch (_) { /* storage */ } paintPage(root); }
      catch (e) { console.warn(e); root.querySelector('.sn-body').innerHTML = '<div class="empty">' + tr(T.fail) + '</div>'; }
      btn.disabled = false; btn.textContent = tr(T.run);
    };
    root.querySelectorAll('.sn-seg button').forEach((b) => b.addEventListener('click', () => { pageState.A = b.dataset.a; try { localStorage.setItem('snap-asset', pageState.A); } catch (_) { /* ignore */ } paintChrome(root); run(false); }));
    root.querySelector('.sn-run').addEventListener('click', () => run(true));
    // back / ✕: a tab opened from the home page ("open in a new window") closes; otherwise go back to the page it came from
    const goBack = () => {
      const ref = document.referrer, same = ref && new URL(ref).origin === location.origin;
      if (history.length <= 1) { window.close(); /* a tab with a single history entry may be closed by script */ setTimeout(() => { location.href = 'index.html'; }, 300); return; }
      if (same && history.length > 1) history.back(); else location.href = 'index.html';
    };
    root.querySelector('.sn-close').addEventListener('click', goBack); root.querySelector('.sn-back').addEventListener('click', goBack);
    root.querySelector('.sn-copy').addEventListener('click', async (e) => { if (!pageState.res) return; try { await navigator.clipboard.writeText(plainSummary(pageState.res)); e.target.textContent = tr(T.copied); setTimeout(() => { e.target.textContent = tr(T.copy); }, 1500); } catch (_) { /* ignore */ } });
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => setTimeout(() => { paintChrome(root); if (pageState.res) paintPage(root); }, 0)));
    paintChrome(root); run(false);
    // live: refresh every 5 minutes (also in a background tab, so alerts keep working)
    setInterval(() => run(true), 5 * 60 * 1000);
  }
  function paintChrome(root) {
    root.querySelectorAll('.sn-seg button').forEach((b) => b.classList.toggle('on', b.dataset.a === pageState.A));
    const r = root.querySelector('.sn-run'); if (!r.disabled) r.textContent = tr(T.run);
    root.querySelector('.sn-copy').textContent = tr(T.copy);
    root.querySelector('.sn-back').textContent = lang() === 'he' ? '→ חזרה' : '← Back';
    root.querySelector('.sn-method summary').textContent = tr(T.method); root.querySelector('.sn-method p').textContent = tr(T.methodTxt);
    root.querySelector('.sn-disc').textContent = tr(T.disc);
  }
  function paintPage(root) {
    const res = pageState.res; if (!res) return; const he = lang() === 'he';
    root.querySelector('.sn-at').textContent = tr(T.upd) + res.at.toLocaleTimeString(he ? 'he-IL' : 'en-GB') + ' · ' + res.A + ' ' + usd(res.tfs[0].lv.p);
    root.querySelector('.sn-pills').innerHTML = res.tfs.map((R) => pillHTML(R, '#tf-' + R.tf.key)).join('');
    const body = root.querySelector('.sn-body');
    const openState = [...body.querySelectorAll('details.sn-x')].map((d) => d.open), scrollY0 = window.scrollY;
    body.innerHTML = res.tfs.map((R) => {
      const rows = (grp) => R.sigs.filter((x) => x.grp === grp).map((x) => '<tr data-tf="' + R.tf.key + '" data-sid="' + x.id + '" class="r-' + x.role + '"' + (chartLink(x.link, res.A) ? ' data-link="' + chartLink(x.link, res.A) + '" tabindex="0"' : '') + '><td class="sn-n" title="' + (lang() === 'he' ? 'לחיצה כפולה: תצוגה מלאה' : 'Double-click: full view') + '">' + esc(tr(x.name)) + (x.role === 'against' ? ' <span class="sn-ag">' + tr(T.against) + '</span>' : '') + '</td><td class="sn-v num">' + esc(x.val) + '</td><td>' + chip(x.s) + '</td><td class="sn-t">' + esc(tr(x.txt)) + (x.note ? ' <span class="muted">' + esc(tr(x.note)) + '</span>' : '') + '</td><td class="sn-s">' + spark(x.spark, x.sparkRef, x.bars) + '</td></tr>').join('');
      const lv = R.lv, inv = R.bias > 0 ? lv.sup : R.bias < 0 ? lv.res : NaN;
      return '<section class="sn-tfbox" id="tf-' + R.tf.key + '" style="--c:' + BCOL[R.bias] + '"><header><h2>' + tr(R.tf.name) + ' · <span style="color:' + BCOL[R.bias] + '">' + tr(BIAS[R.bias]) + '</span></h2><span class="sn-cf">' + tr(T.conf) + ' ' + tr(CONF[R.conf]) + ' · ' + R.pos + '↑ ' + R.neg + '↓ ' + R.neu + '→</span></header>' +
        '<p class="sn-sum">' + esc(summary(R, res.A)) + '</p>' +
        '<div class="sn-grid"><div class="sn-chart" data-tf="' + R.tf.key + '"></div><div class="sn-lv"><h4>' + tr(T.lv) + '</h4><dl>' +
        '<dt>' + tr(T.res) + ' 2</dt><dd class="num">' + usd(lv.res2) + '</dd><dt>' + tr(T.res) + '</dt><dd class="num dn">' + usd(lv.res) + '</dd><dt>' + (he ? 'מחיר' : 'Price') + '</dt><dd class="num"><b>' + usd(lv.p) + '</b></dd><dt>' + tr(T.sup) + '</dt><dd class="num up">' + usd(lv.sup) + '</dd><dt>' + tr(T.sup) + ' 2</dt><dd class="num">' + usd(lv.sup2) + '</dd>' +
        (fin(inv) ? '<dt>' + tr(T.inv) + '</dt><dd class="num"><b>' + usd(inv) + '</b></dd>' : '') + '<dt>ATR</dt><dd class="num">' + usd(lv.atr) + '</dd></dl></div></div>' +
        '<table class="sn-tab"><thead><tr><th>' + tr(T.sig) + '</th><th>' + tr(T.val) + '</th><th>' + tr(T.score) + '</th><th>' + tr(T.why) + '</th><th></th></tr></thead>' +
        '<tbody><tr class="sn-grp"><td colspan="5">' + tr(T.off) + '</td></tr>' + rows('off') + (R.sigs.some((x) => x.grp === 'on') ? '<tr class="sn-grp"><td colspan="5">' + tr(T.on) + '</td></tr>' + rows('on') : '') + '</tbody></table>' + extras(R, res) + '</section>';
    }).join('') + cowenHTML(res);
    body.querySelectorAll('.sn-chart').forEach((div) => miniChart(div, res.tfs.find((R) => R.tf.key === div.dataset.tf), res.D));
    hookPopups(body, res); hookCalcs(body, res);
    // Cowen table: hovering (or tapping) a row explains why it is "yes" / "not yet" and what would flip it
    let tip = document.getElementById('cw-tip'); if (!tip) { tip = document.createElement('div'); tip.id = 'cw-tip'; document.body.append(tip); }
    const showTip = (tr0, e) => { tip.textContent = tr0.dataset.why; tip.classList.add('on'); const r = tr0.getBoundingClientRect(), w = Math.min(460, window.innerWidth - 20);
      tip.style.width = w + 'px'; const x = e && e.clientX ? e.clientX : r.left + r.width / 2; tip.style.left = Math.max(10, Math.min(window.innerWidth - w - 10, x - w / 2)) + 'px';
      const h = tip.offsetHeight; tip.style.top = (r.bottom + h + 8 < window.innerHeight ? r.bottom + 6 : Math.max(6, r.top - h - 6)) + window.scrollY + 'px'; };
    body.querySelectorAll('.cw-tab tr[data-why]').forEach((tr0) => {
      tr0.addEventListener('mouseenter', (e) => showTip(tr0, e)); tr0.addEventListener('mouseleave', () => tip.classList.remove('on'));
      tr0.addEventListener('click', (e) => { if (e.target.closest('a')) return; if (tip.classList.contains('on') && tip.dataset.row === tr0.rowIndex + '') { tip.classList.remove('on'); return; } tip.dataset.row = tr0.rowIndex; showTip(tr0, e); });
    });
    if (!pageState.jumped && /^#(cowen|cowen-concl|tf-)/.test(location.hash)) { pageState.jumped = true; const el = document.querySelector(location.hash); if (el) setTimeout(() => el.scrollIntoView(), 50); } // content is drawn after load, so jump to the anchor ourselves
    if (openState.length) { body.querySelectorAll('details.sn-x').forEach((d, i) => { if (i < openState.length) d.open = openState[i]; }); window.scrollTo(0, scrollY0); }
    // double-click on the indicator's name: its full chart on the site, or (no such chart, e.g. 4H / ETH) a full-screen view of the same chart
    body.querySelectorAll('tr[data-sid]').forEach((tr0) => {
      const go = () => { if (tr0.dataset.link) location.href = tr0.dataset.link; else bigView(tr0, res); };
      // phones (no hover): tapping the small chart opens the full-screen view
      const sc = tr0.querySelector('td.sn-s'); if (sc && window.matchMedia('(hover: none)').matches) sc.addEventListener('click', () => bigView(tr0, res));
      tr0.querySelector('td.sn-n').addEventListener('dblclick', (e) => { e.preventDefault(); window.getSelection && window.getSelection().removeAllRanges(); go(); });
      tr0.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    });
  }

  // ---------- home dashboard (index.html) ----------
  let dashA = 'BTC', dashTimer = null;
  const DT = {
    rowDeriv: L('נגזרים · 4 שעות', 'Derivatives · 4 hours'), rowMom: L('מומנטום ו-On-chain · יומי', 'Momentum & on-chain · daily'), rowCycle: L('מחזור · שבועי (BTC)', 'Cycle · weekly (BTC)'),
    trend: L('מגמה 4H / 1D / 1W', 'Trend 4H / 1D / 1W'), fund: L('Funding Rate', 'Funding rate'), oi: L('Open Interest 24ש׳', 'Open interest 24h'), lsr: L('לונג/שורט · Taker', 'Long/short · taker'),
    liq: L('חיסולים קרובים', 'Nearest liquidations'), nf: L('זרימה נטו לבורסות 7 ימים', 'Exchange netflow 7d'), exb: L('יתרה בבורסות', 'Exchange balance'), stab: L('מטבעות יציבים 30 יום', 'Stablecoins 30d'),
    rsid: L('RSI יומי', 'Daily RSI'), rot: L('דומיננטיות / ETH-BTC', 'Dominance / ETH-BTC'), snap: L('תמונת מצב', 'Snapshot'),
    heat: L('מפת חום חיסולים', 'Liquidation heatmap'), alt: L('מדד עונת האלטקוינים', 'Altcoin season index'),
    btcSeason: L('עונת ביטקוין', 'Bitcoin Season'), altSeason: L('עונת אלטקוינים', 'Altcoin Season'),
    altNote: L('כמה מ-50 האלטקוינים הגדולים עלו יותר מביטקוין ב-90 יום (שיטת Blockchain Center ו-CoinGlass). מעל 75 = עונת אלטים, מתחת ל-25 = עונת ביטקוין. מחושב אצלנו מנתוני CoinMetrics.', 'How many of the 50 largest altcoins beat bitcoin over 90 days (the Blockchain Center / CoinGlass method). Above 75 = altcoin season, below 25 = bitcoin season. Computed by us from CoinMetrics data.'),
    newWin: L('פתח בחלון חדש ↗', 'Open in a new window ↗'),
    rowMore: L('מדדים נוספים', 'More metrics'),
    lev: L('מינוף בשוק', 'Market leverage'), levHi: L('גבוה', 'high'), levMid: L('בינוני', 'medium'), levLo: L('נמוך', 'low'),
    crowdL: L('עומס לונגים', 'Crowded longs'), crowdS: L('עומס שורטים', 'Crowded shorts'), crowdN: L('מאוזן', 'Balanced'),
    levTip: L('יחס מינוף = סך החוזים הפתוחים (Binance, Bybit, OKX) חלקי הביטקוין שיושב בבורסות. גבוה לעומת 90 הימים האחרונים = הרבה מינוף, סיכון לתנועה חדה וחיסולים. המחוג משלב Funding, יחס החשבונות ויחס הסוחרים הגדולים: ימינה = עומס לונגים (סיכון לירידה חדה), שמאלה = עומס שורטים (סיכון לזינוק).',
      'Leverage ratio = total open futures (Binance, Bybit, OKX) divided by the bitcoin held on exchanges. High versus the last 90 days = lots of leverage, risk of a sharp move and liquidations. The needle combines funding, the account ratio and the top-trader ratio: right = crowded longs (risk of a sharp drop), left = crowded shorts (risk of a squeeze up).'), stripH: L('תמונת מצב BTC', 'BTC snapshot'), stripMore: L('כל הפרטים ›', 'All details ›'),
    cbp: L('Coinbase Premium', 'Coinbase Premium'), cbpAvg: L('ממוצע 24 שעות', '24h average'),
    cbpUp: L('ביקוש אמריקאי חזק', 'strong US demand'), cbpDn: L('לחץ מכירה בארה״ב', 'US selling pressure'), cbpNeu: L('מאוזן', 'balanced'),
    cbpTip: L('ההפרש בין המחיר ב-Coinbase (דולר, קונים אמריקאים ומוסדיים) למחיר ב-Binance (USDT, שוק גלובלי). פרמיה חיובית = האמריקאים קונים ודוחפים את המחיר; שלילית = הם מוכרים.', 'The gap between the Coinbase price (USD, US and institutional buyers) and the Binance price (USDT, global market). Positive premium = Americans are buying and pushing price; negative = they are selling.'),
    up: L('מעל', 'above'), dn: L('מתחת', 'below'), loading: L('טוען…', 'Loading…'), nodata: L('אין נתונים כרגע', 'No data right now')
  };
  function dashCard(key, title, val, txt, zone, sparkHTML, link, asset) {
    const c = document.querySelector('[data-sn="' + key + '"]'); if (!c) return;
    c.innerHTML = '<h3 data-asset="' + (asset || dashA) + '">' + esc(title) + '</h3><div class="v num">' + val + '</div><div class="z ' + (zone > 0 ? 'zok' : zone < 0 ? 'zbad' : 'zneu') + '">' + txt + '</div>' + (sparkHTML ? '<div class="sp">' + sparkHTML + '</div>' : '');
    c.classList.toggle('c-ok', zone > 0); c.classList.toggle('c-bad', zone < 0);
    if (link && link.includes('#c-')) c.dataset.tipId = link.split('#c-')[1]; // the site's hover explanation (hoverTips in app.js)
    if (link) { c.tabIndex = 0; const go = () => { if (link.startsWith('index.html#') && document.getElementById('sections')) location.hash = link.slice(10); else location.href = link; }; c.onclick = go; c.onkeydown = (e) => { if (e.key === 'Enter') go(); }; c.style.cursor = 'pointer'; }
  }
  async function paintDash(force) {
    const root = document.getElementById('dash'); if (!root) return;
    const panel = document.getElementById('snap-panel'); if (panel && panel.hidden) return;
    const he = lang() === 'he';
    root.querySelectorAll('[data-dt]').forEach((e) => { e.textContent = tr(DT[e.dataset.dt]); });
    root.querySelectorAll('.sn-seg button').forEach((b) => b.classList.toggle('on', b.dataset.a === dashA));
    const strip = root.querySelector('.dash-snap'); if (strip && !strip.innerHTML) strip.innerHTML = '<span class="muted">' + tr(DT.loading) + '</span>';
    let res; try { res = await analyze(dashA, force); } catch (e) { console.warn(e); if (strip) strip.innerHTML = '<span class="muted">' + tr(T.fail) + '</span>'; return; }
    if (res.A !== dashA) return;
    const D = res.D, [h4, d1, w1] = res.tfs, g = (R, id) => R.sigs.find((x) => x.id === id);
    if (strip) strip.innerHTML = '<span class="dash-snap-h">' + tr(T.title) + ' ' + res.A + '</span>' + res.tfs.map((R) => pillHTML(R, 'snapshot.html?a=' + res.A + '#tf-' + R.tf.key)).join('') + '<a class="sn-full" href="snapshot.html?a=' + res.A + '">' + tr(T.full) + '</a>';
    // row 1: derivatives
    const dots = [[TF.h4, g(h4, 'ma')], [TF.d1, g(d1, 'ma')], [TF.w1, g(w1, 'bmsb')]].map(([tf, x]) => '<span class="tdot"><i style="background:' + BCOL[x ? x.s : 0] + '"></i>' + tr(tf.short) + '</span>').join('');
    const tsum = [g(h4, 'ma'), g(d1, 'ma'), g(w1, 'bmsb')].reduce((p, x) => p + (x ? x.s : 0), 0);
    const nUp = [g(h4, 'ma'), g(d1, 'ma'), g(w1, 'bmsb')].filter((x) => x && x.s > 0).length;
    dashCard('trend', tr(DT.trend), '<span class="tdots">' + dots + '</span>', he ? `${nUp} מתוך 3 טווחים במגמה עולה (ירוק = מעל הממוצעים)` : `${nUp} of 3 timeframes in an uptrend (green = above the averages)`, tsum, '', 'snapshot.html?a=' + res.A);
    const fn = g(h4, 'fund'), f7 = g(d1, 'fund7');
    if (fn) dashCard('fund', tr(DT.fund), fn.val, (he ? 'ממוצע 7 ימים: ' : '7d avg: ') + (f7 ? f7.val : '—'), fn.s + (f7 ? f7.s : 0), spark(fn.spark, [0], false, 120, 30), res.A === 'BTC' ? 'index.html#c-funding' : null);
    const oi = g(h4, 'oi24');
    if (oi) dashCard('oi', tr(DT.oi), oi.val, (he ? 'מחיר 24ש׳: ' : 'Price 24h: ') + pct(D.k4[D.k4.length - 1].c / D.k4[D.k4.length - 7].c - 1) + ' · ' + (oi.s > 0 ? (he ? 'לונגים נכנסים' : 'longs entering') : oi.s < 0 ? (he ? 'שורטים נכנסים' : 'shorts entering') : (he ? 'ללא אישור' : 'no confirmation')), oi.s, spark(oi.spark, null, false, 120, 30), null);
    const ls = g(h4, 'lsr'), tk = g(h4, 'taker');
    if (ls || tk) dashCard('lsr', tr(DT.lsr), (ls ? ls.val : '—') + ' · ' + (tk ? tk.val : '—'), (he ? 'Taker 6ש׳: ' : 'Taker 6h: ') + (tk ? (tk.s > 0 ? (he ? 'קונים שולטים' : 'buyers lead') : tk.s < 0 ? (he ? 'מוכרים שולטים' : 'sellers lead') : (he ? 'מאוזן' : 'balanced')) : '—'), (ls ? ls.s : 0) + (tk ? tk.s : 0), tk ? spark(tk.spark, [1], false, 120, 30) : '', null);
    const lq = g(h4, 'liq');
    if (lq) { const z = lq.zones; dashCard('liq', tr(DT.liq), '<span class="lq"><span class="dn">▲ ' + usd(z.above[0].p) + '</span><span class="up">▼ ' + usd(z.below[0].p) + '</span></span>', '<span dir="ltr">▲ ' + pct(z.above[0].p / z.last - 1) + ' ($' + big(z.above[0].amt) + ') · ▼ ' + pct(z.below[0].p / z.last - 1) + ' ($' + big(z.below[0].amt) + ')</span>', lq.s, '', 'index.html#c-liqheat'); }
    else dashCard('liq', tr(DT.liq), '—', tr(DT.nodata), 0, '', 'index.html#c-liqheat');
    // row 2: momentum / on-chain
    const nf = g(d1, 'nf7'); if (nf) dashCard('nf', tr(DT.nf), nf.val + ' ' + res.A, nf.s > 0 ? (he ? 'יציאה מהבורסות (החזקה)' : 'leaving exchanges (holding)') : nf.s < 0 ? (he ? 'כניסה לבורסות (לחץ מכירה)' : 'entering exchanges (sell pressure)') : (he ? 'בטווח הרגיל' : 'within normal range'), nf.s, spark(nf.spark, [0], true, 120, 30), null); else dashCard('nf', tr(DT.nf), '—', tr(DT.nodata), 0);
    const eb = g(d1, 'exbal'); if (eb) dashCard('exb', tr(DT.exb), big(lastF(D.cm.ex)), (he ? '30 יום: ' : '30d: ') + eb.val, eb.s, spark(eb.spark, null, false, 120, 30), res.A === 'BTC' ? 'index.html#c-exbal' : null); else dashCard('exb', tr(DT.exb), '—', tr(DT.nodata), 0);
    const st = g(d1, 'stable'); if (st) dashCard('stab', tr(DT.stab), st.val, 'USDT + USDC: $' + big(stableSeries(D).slice(-1)[0][1]), st.s, spark(st.spark, null, false, 120, 30), 'index.html#c-tetheryoy');
    const rd = g(d1, 'rsi'); if (rd) dashCard('rsid', tr(DT.rsid), rd.val, tr(rd.txt).split(':')[1].split('.')[0].split('(')[0].trim(), rd.s, spark(rd.spark, [30, 70], false, 120, 30), res.A === 'BTC' ? 'index.html#c-rsid' : null);
    const ro = g(d1, 'rot'); if (ro) dashCard('rot', tr(ro.name), ro.val, tr(ro.txt).split(':').slice(-1)[0].trim().replace(/\.$/, ''), res.A === 'ETH' ? ro.s : 0, spark(ro.spark, null, false, 120, 30), ro.link ? 'index.html#c-' + ro.link : null);
  }
  async function paintAlt() {
    const box = document.getElementById('dash-alt'); if (!box) return;
    const s0 = await siteData('altseason'); if (!s0 || !s0.length) { box.innerHTML = '<div class="empty">' + tr(DT.nodata) + '</div>'; return; }
    const v = s0[s0.length - 1][1], he = lang() === 'he';
    box.innerHTML = '<h3>' + tr(DT.alt) + ' <a class="muted" href="alts.html#c-altseason">›</a></h3><div class="as-top"><span class="as-end">' + tr(DT.btcSeason) + '</span><div class="as-bar"><i style="inset-inline-start:' + v + '%"></i></div><span class="as-end">' + tr(DT.altSeason) + '</span><b class="as-v num">' + Math.round(v) + '</b></div><div class="as-plot"></div><p class="lh-note">' + tr(DT.altNote) + '</p>';
    const pts = s0.slice(-400), x = pts.map((p) => new Date(p[0] * 1000).toISOString().slice(0, 10)), y = pts.map((p) => p[1]);
    if (!window.Plotly) { needPl(() => { if (!box.querySelector('.as-plot .main-svg')) paintAlt(); }); return; }
    window.Plotly.react(box.querySelector('.as-plot'), [{ type: 'scatter', mode: 'lines', x, y, line: { color: '#16a34a', width: 1.6 }, name: he ? 'מדד עונת אלטים' : 'Altseason index', hovertemplate: '%{x}<br>%{y:.0f}<extra></extra>' }],
      { height: 260, margin: { l: 34, r: 10, t: 6, b: 26 }, paper_bgcolor: '#fff', plot_bgcolor: '#fff', showlegend: false, font: { family: '"Open Sans", Heebo, Arial, sans-serif', size: 11, color: '#1f2430' },
        xaxis: { type: 'date', showgrid: false }, yaxis: { range: [0, 100], tickvals: [0, 25, 50, 75, 100], gridcolor: '#eef0f4' },
        shapes: [{ type: 'rect', xref: 'paper', x0: 0, x1: 1, y0: 75, y1: 100, fillcolor: 'rgba(99,102,241,0.14)', line: { width: 0 }, layer: 'below' }, { type: 'rect', xref: 'paper', x0: 0, x1: 1, y0: 0, y1: 25, fillcolor: 'rgba(249,115,22,0.14)', line: { width: 0 }, layer: 'below' }],
        annotations: [{ xref: 'paper', x: 0.01, xanchor: 'left', y: 97, text: tr(DT.altSeason), showarrow: false, font: { size: 10, color: '#4f46e5' } }, { xref: 'paper', x: 0.01, xanchor: 'left', y: 3, text: tr(DT.btcSeason), showarrow: false, font: { size: 10, color: '#c2410c' } }] },
      { displayModeBar: false, responsive: true });
  }
  function mountHeat() {
    const box = document.getElementById('dash-heat'); if (!box || !window.LiqHeat) return;
    box.innerHTML = '<h3>' + tr(DT.heat) + ' · ' + dashA + ' <a class="muted" href="index.html#c-liqheat">›</a></h3><div class="dh-body"></div>';
    window.LiqHeat.mount(box.querySelector('.dh-body'), lang(), { sym: dashA + 'USDT', range: '3d', height: 320, compact: true });
  }
  // ---------- main view asset (BTC / ETH): strip, netflow, leverage, Coinbase premium, liquidation card and the cycle cards ----------
  let mainA = 'BTC';
  try { mainA = localStorage.getItem('main-asset') === 'ETH' ? 'ETH' : 'BTC'; } catch (_) { /* ignore */ }
  function setMainAsset(A) {
    if (A === mainA) return; mainA = A; try { localStorage.setItem('main-asset', A); } catch (_) { /* ignore */ }
    window.__cardAsset = A;
    document.querySelectorAll('.cards-main [data-sn] .v, .cards-main [data-card] .v').forEach((v) => { v.textContent = '…'; });
    const lc = document.querySelector('[data-card="liqcard"]'); if (lc && window.LiqHeat) { lc.dataset.sym = A + 'USDT'; const h = lc.querySelector('h3'); if (h) h.dataset.asset = A; window.LiqHeat.card(lc, lang()); }
    if (A === 'BTC') document.querySelectorAll('.cards-main [data-card] h3').forEach((h) => { delete h.dataset.asset; });
    paintMain(false); paintCbp(); paintLev(); paintOpt(); paintOdds(); paintPaper();
  }
  function gaugeSVG(v, min, max, bands, w = 120) {
    const h = w * 0.58, cx = w / 2, cy = w * 0.52, R = w * 0.42, sw = w * 0.1;
    const ang = (x) => Math.PI * (1 - (Math.min(max, Math.max(min, x)) - min) / (max - min)), pt = (a, r) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
    let from = min, out = '';
    bands.forEach(([to, col]) => { const [x0, y0] = pt(ang(from), R), [x1, y1] = pt(ang(Math.min(to, max)), R); out += '<path d="M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A' + R + ' ' + R + ' 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + '" stroke="' + col + '" stroke-width="' + sw + '" fill="none"/>'; from = to; });
    if (fin(v)) { const [nx, ny] = pt(ang(v), R - sw * 0.2); out += '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="#1f2430" stroke-width="2.5" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="' + (sw * 0.45) + '" fill="#1f2430"/>'; }
    return '<svg class="gauge" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + out + '</svg>';
  }
  const ZC = { g: '#16a34a', lg: '#84cc16', y: '#eab308', o: '#f97316', r: '#dc2626' };
  function ethCard(key, val, text, zone, gauge, sp) {
    const c = document.querySelector('[data-card="' + key + '"]'); if (!c) return;
    const h = c.querySelector('h3'); if (h) h.dataset.asset = 'ETH';
    c.querySelector('.v').textContent = val;
    const z = c.querySelector('.z'); z.textContent = text; z.className = 'z ' + (zone > 0 ? 'zok' : zone < 0 ? 'zbad' : 'zneu');
    let vis = c.querySelector('.vis'); if (!vis) { vis = document.createElement('div'); vis.className = 'vis'; c.insertBefore(vis, z); }
    vis.innerHTML = gauge ? gaugeSVG.apply(null, gauge) : '';
    let spd = c.querySelector('.sp'); if (!spd) { spd = document.createElement('div'); spd.className = 'sp'; c.append(spd); }
    spd.innerHTML = spark(sp, null, false, 120, 30);
    c.classList.toggle('c-ok', zone > 0); c.classList.toggle('c-bad', zone < 0);
  }
  // ETH values for the cycle cards (MVRV Z, NUPL, 200W, Mayer, weekly RSI) while ETH is selected; app.js leaves these cards alone then
  function paintEthCards(res) {
    window.__cardAsset = mainA; if (mainA !== 'ETH') return;
    const D = res.D, he = lang() === 'he', W = (a, b) => (he ? a : b);
    const p = D.k1[D.k1.length - 1].c, cl1 = D.k1.map((k) => k.c), clw = D.kw.map((k) => k.c);
    if (D.zHist && D.zHist.z.length) { const z = D.zHist.z[D.zHist.z.length - 1];
      ethCard('mvrvz', z.toFixed(2), z < 0 ? W('אזור תחתית היסטורי', 'Historical bottom zone') : z > 4 ? W('אזור שיא היסטורי', 'Historical top zone') : W('טווח ניטרלי', 'Neutral range'), z < 0 ? 1 : z > 4 ? -1 : 0, [z, -1, 6, [[0, ZC.g], [1.5, ZC.lg], [3, ZC.y], [4, ZC.o], [6, ZC.r]]], D.zHist.z.slice(-365).filter((_, i) => i % 3 === 0)); }
    if (D.cm) { const nu = 1 - 1 / lastF(D.cm.mvrv), zi = nu < 0 ? 0 : nu < 0.25 ? 1 : nu < 0.5 ? 2 : nu < 0.75 ? 3 : 4;
      ethCard('nupl', nu.toFixed(2), [W('כניעה', 'Capitulation'), W('תקווה / פחד', 'Hope / fear'), W('אופטימיות', 'Optimism'), W('אמונה', 'Belief'), W('אופוריה', 'Euphoria')][zi], zi <= 1 ? 1 : zi === 4 ? -1 : 0, [nu, -0.25, 1, [[0, ZC.g], [0.25, ZC.lg], [0.5, ZC.y], [0.75, ZC.o], [1, ZC.r]]], D.cm.mvrv.slice(-365).filter((_, i) => i % 3 === 0).map((m) => 1 - 1 / m)); }
    const w200 = sma(clw, 200), wv = lastF(w200);
    if (fin(wv)) { const r = p / wv - 1; ethCard('wma', pct(r, 0), r < 0 ? W('מתחת לממוצע: אזור תחתית היסטורי', 'Below the average: historical bottom zone') : W('ממוצע: ', 'Average: ') + usd(wv), r < 0 ? 1 : r > 3 ? -1 : 0, [r, -0.5, 4, [[0, ZC.g], [1, ZC.lg], [2.5, ZC.y], [4, ZC.r]]], clw.slice(-52).map((x, i) => x / w200[w200.length - 52 + i] - 1)); }
    const m200 = sma(cl1, 200), mv = p / lastF(m200);
    ethCard('mayer', mv.toFixed(2), mv < 0.8 ? W('אזור זול היסטורית', 'Historically cheap zone') : mv > 2.4 ? W('אזור יקר היסטורית', 'Historically expensive zone') : W('טווח ניטרלי', 'Neutral range'), mv < 0.8 ? 1 : mv > 2.4 ? -1 : 0, [mv, 0, 3, [[0.8, ZC.g], [1.6, ZC.lg], [2.4, ZC.y], [3, ZC.r]]], cl1.slice(-365).filter((_, i) => i % 3 === 0).map((x, i) => x / m200[m200.length - 365 + i * 3]));
    const rw = rsi(clw), rv = lastF(rw);
    ethCard('rsiw', rv.toFixed(1), rv >= 70 ? W('קניית יתר', 'Overbought') : rv <= 30 ? W('מכירת יתר', 'Oversold') : W('טווח ניטרלי', 'Neutral range'), rv <= 30 ? 1 : rv >= 70 ? -1 : 0, [rv, 0, 100, [[30, ZC.g], [45, ZC.lg], [55, ZC.y], [70, ZC.o], [100, ZC.r]]], rw.slice(-52));
  }

  // ---------- always-visible part of the home dashboard: snapshot strip (BTC) + netflow, stablecoins, Coinbase premium ----------
  let mainTimer = null;
  // home dashboard card (2026-12-08, Moshe approved item 9): how many of Cowen's bottom conditions hold now (5 long-term + 7 medium-term); click → snapshot.html#cowen
  function cowenCard(B) {
    const c = document.querySelector('[data-card="cowen"]'); if (!c) return;
    const he = lang() === 'he', W = (a, b) => (he ? a : b), z = c.querySelector('.z');
    if (!c.dataset.linked) { c.dataset.linked = '1'; c.tabIndex = 0; c.style.cursor = 'pointer'; c.title = W('לחץ ללוח המלא של כהן בתמונת המצב', 'Click for Cowen\'s full board in the snapshot');
      const go = () => { location.href = 'snapshot.html#cowen'; }; c.addEventListener('click', go); c.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); }
    if (!B) { c.querySelector('.v').textContent = '…'; z.textContent = W('נטען (ביטקוין בלבד)', 'Loading (bitcoin only)'); return; }
    const met = B.longMet + B.midMet, all = B.longN + B.midN, f = met / all;
    const ph = met >= 10 ? W('תחתית מתקדמת', 'advanced bottom') : met >= 7 ? W('"תהליך התחתית"', 'the "bottoming process"') : met >= 4 ? W('אזור זול, בלי אישור לתחתית', 'cheap zone, no bottom confirmation') : W('מעט תנאי תחתית', 'few bottom conditions');
    c.querySelector('.v').textContent = met + '/' + all;
    z.textContent = ph + W(' · טווח ארוך ', ' · long term ') + B.longMet + '/' + B.longN + W(' · טווח בינוני ', ' · medium term ') + B.midMet + '/' + B.midN;
    z.className = 'z ' + (met >= 7 ? 'zok' : 'zneu');
    let vis = c.querySelector('.vis'); if (!vis) { vis = document.createElement('div'); vis.className = 'vis'; c.insertBefore(vis, z); }
    vis.innerHTML = '<div class="pbar"><span style="width:' + (f * 100).toFixed(1) + '%;background:' + (met >= 10 ? '#15803d' : met >= 7 ? '#16a34a' : met >= 4 ? '#ca8a04' : '#9ca3af') + '"></span></div>';
    c.classList.toggle('c-ok', met >= 7);
  }
  async function paintMain(force) {
    const strip = document.getElementById('snap-strip'); if (!strip) return;
    const he = lang() === 'he';
    if (!strip.innerHTML) strip.innerHTML = '<span class="muted">' + tr(DT.loading) + '</span>';
    const A = mainA; let res; try { res = await analyze(A, force); } catch (e) { console.warn(e); strip.innerHTML = '<span class="muted">' + tr(T.fail) + '</span>'; return; }
    if (A !== mainA) return; // switched while loading
    strip.innerHTML = '<div class="sn-seg" role="group"><button type="button" data-a="BTC">BTC</button><button type="button" data-a="ETH">ETH</button></div><span class="dash-snap-h">' + tr(T.title) + ' ' + A + '</span>' + res.tfs.map((R) => pillHTML(R, '#snap')).join('') + '<a class="sn-full" href="#snap">' + tr(DT.stripMore) + '</a>' + bellHTML();
    strip.querySelectorAll('a').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); openDash(); }));
    strip.querySelectorAll('.sn-seg button').forEach((bt) => { bt.classList.toggle('on', bt.dataset.a === A); bt.addEventListener('click', () => setMainAsset(bt.dataset.a)); });
    paintEthCards(res);
    try { alertsFromSnapshot(res); } catch (e) { console.warn(e); }
    try { cowenCard(res.cowen || lastCowen); } catch (e) { console.warn(e); }
    const D = res.D, d1 = res.tfs[1], g = (id) => d1.sigs.find((x) => x.id === id);
    const nf = g('nf7');
    if (nf && D.cm) {
      // exchange flows (CoinMetrics, daily): how much came in / went out, per period, against normal, and what it means
      const C = D.cm, net = C.fin.map((v, i) => v - C.fout[i]); let k = net.length - 1; while (k > 0 && !fin(net[k])) k--;
      const sum = (a, n) => a.slice(k - n + 1, k + 1).reduce((p, q) => p + (fin(q) ? q : 0), 0);
      const n1 = net[k], n7 = sum(net, 7), n30 = sum(net, 30), in7 = sum(C.fin, 7), out7 = sum(C.fout, 7);
      const outDays = net.slice(k - 6, k + 1).filter((x) => x < 0).length;
      const hist7 = []; for (let i = k - 90; i <= k - 7; i++) hist7.push(net.slice(i - 6, i + 1).reduce((p, q) => p + q, 0));
      const sd = stdev(hist7) || 1, zz = n7 / sd, px = D.k1[D.k1.length - 1].c;
      const sgB = (x) => '<span dir="ltr" class="' + (x > 0 ? 'dn' : 'up') + '">' + (x >= 0 ? '+' : '−') + big(Math.abs(x)) + ' ' + A + '</span>';
      const norm = Math.abs(zz) < 0.5 ? (he ? 'בטווח הרגיל' : 'within normal') : (he ? (Math.abs(zz) > 1.5 ? 'חריג מאוד' : 'מעל הרגיל') : (Math.abs(zz) > 1.5 ? 'very unusual' : 'above normal'));
      const frac = Math.max(-1, Math.min(1, zz / 2));
      const day = new Date(C.t[k] * 1000).toISOString().slice(0, 10);
      const meaning = n7 > 0 ? (he ? 'מטבעות נכנסים לבורסות, ובדרך כלל זה כדי למכור. ' + (zz > 0.5 ? 'הכמות גבוהה מהרגיל, כלומר לחץ מכירה פוטנציאלי.' : 'הכמות לא חריגה.') : 'Coins are moving to exchanges, usually to sell. ' + (zz > 0.5 ? 'The amount is above normal: potential selling pressure.' : 'The amount is not unusual.'))
        : (he ? 'מטבעות יוצאים מהבורסות לארנקים פרטיים, ובדרך כלל זה להחזקה. ' + (zz < -0.5 ? 'הכמות גבוהה מהרגיל: פחות היצע למכירה.' : 'הכמות לא חריגה.') : 'Coins are leaving exchanges for private wallets, usually to hold. ' + (zz < -0.5 ? 'Above normal: less supply for sale.' : 'The amount is not unusual.'));
      const html = '<div class="st-main">' + (n7 > 0 ? (he ? 'נכנסו לבורסות נטו' : 'Net into exchanges') : (he ? 'יצאו מהבורסות נטו' : 'Net out of exchanges')) + ' <b dir="ltr">$' + big(Math.abs(n7) * px) + '</b> ' + (he ? 'ב-7 ימים' : 'in 7 days') + '</div>' +
        '<div class="st-bar"><i style="' + (frac >= 0 ? 'inset-inline-start:50%;background:#dc2626' : 'inset-inline-end:50%;background:#16a34a') + ';width:' + (Math.abs(frac) * 50).toFixed(1) + '%"></i></div>' +
        '<div class="st-ends"><span>' + (he ? 'יוצא (החזקה)' : 'out (holding)') + '</span><span>' + norm + '</span><span>' + (he ? 'נכנס (מכירה)' : 'in (selling)') + '</span></div>' +
        '<div class="st-row">' + (he ? 'יום אחרון (' : 'Last day (') + day + '): ' + sgB(n1) + '</div>' +
        '<div class="st-row">' + (he ? '30 יום: ' : '30 days: ') + sgB(n30) + '</div>' +
        '<div class="st-row">' + (he ? 'ב-7 ימים: נכנסו ' : '7 days: in ') + '<b dir="ltr">' + big(in7) + '</b>' + (he ? ', יצאו ' : ', out ') + '<b dir="ltr">' + big(out7) + '</b></div>' +
        '<div class="st-row">' + (he ? 'ימים עם יציאה נטו: ' : 'Net-outflow days: ') + '<b>' + outDays + '/7</b></div>' +
        '<div class="st-row">' + (he ? 'יתרה בבורסות: ' : 'Exchange balance: ') + '<b dir="ltr">' + big(lastF(C.ex)) + ' ' + A + '</b></div>' +
        '<div class="st-what ' + (n7 > 0 ? 'dn' : 'up') + '">' + meaning + '</div>' +
        '<div class="live-stamp">' + (he ? 'נתון יומי של CoinMetrics, מתעדכן פעם ביום' : 'Daily CoinMetrics data, updates once a day') + '</div>';
      dashCard('m-nf', tr(DT.nf), nf.val + ' ' + A, html, nf.s, spark(nf.spark, [0], true, 120, 30), A === 'BTC' ? 'index.html#c-exbal' : 'snapshot.html?a=ETH#tf-d1', A);
    }
    else dashCard('m-nf', tr(DT.nf), '—', tr(DT.nodata), 0, '', null, A);
    const st = g('stable');
    if (st) {
      // stablecoins: how much money entered or left, per coin, and what it means
      const ss = stableSeries(D), tN = ss[ss.length - 1][0], ago = (dd) => tN - dd * DAY;
      const tot = (tm) => valAt(D.usdt, tm) + valAt(D.usdc, tm), now = tot(tN), d30 = now - tot(ago(30)), d7 = now - tot(ago(7));
      const dT = valAt(D.usdt, tN) - valAt(D.usdt, ago(30)), dC = valAt(D.usdc, tN) - valAt(D.usdc, ago(30));
      const sg = (x) => (x >= 0 ? '+' : '−') + '$' + big(Math.abs(x));
      const d90 = now - tot(ago(90));
      // SSR: bitcoin market cap / stablecoins; its rank in the last year says whether buying power is high or low
      let ssr = NaN, ssrWord = '';
      const C = D.cm;
      if (C) { const mcAt = (tm) => { let k = C.t.length - 1; while (k > 0 && (C.t[k] > tm || !fin(C.mc[k]))) k--; return C.mc[k]; };
        ssr = mcAt(tN) / now; const yr = []; for (let dd = 365; dd >= 0; dd -= 7) yr.push(mcAt(ago(dd)) / tot(ago(dd)));
        const r = yr.filter((v) => fin(v) && v <= ssr).length / yr.filter(fin).length;
        ssrWord = r <= 0.25 ? (he ? 'גבוה לעומת השנה (חיובי)' : 'high vs the year (positive)') : r >= 0.75 ? (he ? 'נמוך לעומת השנה (שלילי)' : 'low vs the year (negative)') : (he ? 'בינוני לעומת השנה' : 'average for the year'); }
      const inflow = d30 > 0, frac = Math.max(-1, Math.min(1, (d30 / tot(ago(30))) / 0.05));
      const what = inflow ? (he ? 'נכנס כסף חדש לשוק: יש יותר "תחמושת" לקניות' : 'New money is entering: more buying power') : (he ? 'כסף יוצא מהשוק: פחות "תחמושת" לקניות, עליות נחלשות' : 'Money is leaving: less buying power, rallies weaken');
      const html = '<div class="st-main">' + (he ? (inflow ? 'נכנסו ' : 'יצאו ') : (inflow ? 'In: ' : 'Out: ')) + '<b dir="ltr">$' + big(Math.abs(d30)) + '</b>' + (he ? ' ב-30 יום' : ' in 30 days') + '</div>' +
        '<div class="st-bar"><i style="' + (frac >= 0 ? 'inset-inline-start:50%;background:#16a34a' : 'inset-inline-end:50%;background:#dc2626') + ';width:' + (Math.abs(frac) * 50).toFixed(1) + '%"></i></div>' +
        '<div class="st-ends"><span>' + (he ? 'יוצא' : 'out') + '</span><span>' + (he ? 'נכנס' : 'in') + '</span></div>' +
        '<div class="st-row">' + (he ? 'סה״כ: ' : 'Total: ') + '<b dir="ltr">$' + big(tot(ago(30))) + ' → $' + big(now) + '</b></div>' +
        '<div class="st-row">USDT: <span dir="ltr" class="' + (dT >= 0 ? 'up' : 'dn') + '">' + sg(dT) + '</span></div>' +
        '<div class="st-row">USDC: <span dir="ltr" class="' + (dC >= 0 ? 'up' : 'dn') + '">' + sg(dC) + '</span></div>' +
        (fin(d90) ? '<div class="st-row">' + (he ? '90 יום: ' : '90 days: ') + '<span dir="ltr" class="' + (d90 >= 0 ? 'up' : 'dn') + '">' + sg(d90) + '</span></div>' : '') +
        (fin(ssr) ? '<div class="st-row" title="' + (he ? 'SSR = שווי ביטקוין חלקי שווי המטבעות היציבים. נמוך = הרבה כסף יציב ביחס לביטקוין (כוח קנייה גבוה). גבוה = מעט.' : 'SSR = bitcoin market cap / stablecoin supply. Low = lots of stablecoins relative to bitcoin (high buying power).') + '">' + (he ? 'כוח קנייה (SSR): ' : 'Buying power (SSR): ') + '<b dir="ltr">' + ssr.toFixed(2) + '</b> · ' + ssrWord + '</div>' : '') +
        '<div class="st-row">' + (he ? '7 ימים אחרונים: ' : 'Last 7 days: ') + '<span dir="ltr" class="' + (d7 >= 0 ? 'up' : 'dn') + '">' + sg(d7) + '</span>' + (he ? (Math.abs(d7) < Math.abs(d30) * 0.1 ? ' (היציאה נעצרה)' : '') : (Math.abs(d7) < Math.abs(d30) * 0.1 ? ' (flow has paused)' : '')) + '</div>' +
        '<div class="st-what ' + (inflow ? 'up' : 'dn') + '">' + what + '</div>';
      dashCard('m-stab', tr(DT.stab), st.val, html, st.s, spark(st.spark, null, false, 120, 30), 'index.html#c-tetheryoy', 'USDT+USDC');
    }
  }
  const stamp = () => '<div class="live-stamp">● ' + (lang() === 'he' ? 'עודכן ' : 'updated ') + new Date().toLocaleTimeString(lang() === 'he' ? 'he-IL' : 'en-GB') + '</div>';
  async function paintCbp() {
    const c = document.querySelector('[data-sn="cbp"]'); if (!c) return;
    const he = lang() === 'he', A = mainA;
    try {
      const [cb, bn] = await Promise.all([getJSON('https://api.exchange.coinbase.com/products/' + A + '-USD/candles?granularity=3600'), klines(A + 'USDT', '1h', 300)]);
      const cbMap = new Map(cb.map((k) => [k[0], k[4]])); // Coinbase candle: [time, low, high, open, close, volume], newest first
      const rows = bn.map((k) => ({ t: k.t, p: k.c, cb: cbMap.get(k.t) })).filter((r) => fin(r.cb)), prem = rows.map((r) => (r.cb / r.p - 1) * 100);
      let now = prem[prem.length - 1], gap = rows.length ? rows[rows.length - 1].cb - rows[rows.length - 1].p : NaN, cbP = NaN;
      try { const [tk, px] = await Promise.all([getJSON('https://api.exchange.coinbase.com/products/' + A + '-USD/ticker'), getJSON(SPOT + '/api/v3/ticker/price?symbol=' + A + 'USDT')]); const v = (+tk.price / +px.price - 1) * 100; if (fin(v)) { now = v; gap = +tk.price - +px.price; cbP = +tk.price; } } catch (_) { /* hourly value */ }
      const mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
      const a24 = mean(prem.slice(-24)), a7 = mean(prem.slice(-168)), pos24 = prem.slice(-24).filter((x) => x > 0).length;
      const z = a24 > 0.05 ? 1 : a24 < -0.05 ? -1 : 0;
      try { alertsFromCbp(A, a24); } catch (e) { console.warn(e); }
      const f = (x) => '<span dir="ltr">' + (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(3) + '%</span>';
      const col = (x) => (x > 0.02 ? 'up' : x < -0.02 ? 'dn' : '');
      const frac = Math.max(-1, Math.min(1, now / 0.2));
      // US session (NYSE 9:30–16:00 New York) — when the premium matters most
      const nyH = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false }).format(new Date()) % 24, nyM = new Date().getUTCMinutes();
      const usOpen = (nyH > 9 || (nyH === 9 && nyM >= 30)) && nyH < 16 && ![0, 6].includes(new Date().getUTCDay());
      const trend = a24 - a7;
      const meaning = z < 0 ? (he ? 'האמריקאים והמוסדיים מוכרים יותר מהשוק הגלובלי. כל עוד זה נמשך, עליות נוטות להיחלש.' : 'US and institutional players sell more than the global market. While it lasts, rallies tend to fade.')
        : z > 0 ? (he ? 'ביקוש אמריקאי חזק מושך את המחיר למעלה. בעליות חזקות זה הסימן הכי טוב לכך שיש קונים אמיתיים.' : 'Strong US demand is pulling price up; in strong rallies this is the best sign of real buyers.')
        : (he ? 'אין הבדל משמעותי בין ארה״ב לשאר העולם.' : 'No meaningful gap between the US and the rest of the world.');
      const html = '<div class="st-main">' + (he ? 'פער מחיר: ' : 'Price gap: ') + '<b dir="ltr">' + (gap >= 0 ? '+' : '−') + '$' + Math.abs(gap).toFixed(A === 'BTC' ? 0 : 2) + '</b> ' + (he ? 'ל-' + A : 'per ' + A) + '</div>' +
        '<div class="st-bar"><i style="' + (frac >= 0 ? 'inset-inline-start:50%;background:#16a34a' : 'inset-inline-end:50%;background:#dc2626') + ';width:' + (Math.abs(frac) * 50).toFixed(1) + '%"></i></div>' +
        '<div class="st-ends"><span>' + (he ? 'מכירה בארה״ב' : 'US selling') + '</span><span>' + (he ? 'קנייה בארה״ב' : 'US buying') + '</span></div>' +
        '<div class="st-row">' + (he ? 'ממוצע 24 שעות: ' : '24h average: ') + '<b class="' + col(a24) + '">' + f(a24) + '</b></div>' +
        '<div class="st-row">' + (he ? 'ממוצע 7 ימים: ' : '7-day average: ') + '<b class="' + col(a7) + '">' + f(a7) + '</b> · ' + (Math.abs(trend) < 0.02 ? (he ? 'ללא שינוי' : 'unchanged') : trend > 0 ? (he ? 'משתפר' : 'improving') : (he ? 'מחמיר' : 'worsening')) + '</div>' +
        '<div class="st-row">' + (he ? 'שעות חיוביות ב-24 שעות: ' : 'Positive hours in 24h: ') + '<b>' + pos24 + '/24</b></div>' +
        '<div class="st-row">' + (he ? 'מסחר בארה״ב: ' : 'US session: ') + '<b>' + (usOpen ? (he ? 'פתוח עכשיו (הנתון הכי משמעותי)' : 'open now (most meaningful)') : (he ? 'סגור (16:30–23:00 שעון ישראל)' : 'closed (9:30–16:00 New York)')) + '</b></div>' +
        (fin(cbP) ? '<div class="st-row">Coinbase <b dir="ltr">$' + (A === 'BTC' ? Math.round(cbP).toLocaleString('en-US') : cbP.toFixed(2)) + '</b> · Binance <b dir="ltr">$' + (A === 'BTC' ? Math.round(cbP - gap).toLocaleString('en-US') : (cbP - gap).toFixed(2)) + '</b></div>' : '') +
        '<div class="st-what ' + (z > 0 ? 'up' : z < 0 ? 'dn' : '') + '">' + meaning + '</div>' + stamp();
      dashCard('cbp', tr(DT.cbp), f(now), html, z, spark(prem.slice(-72), [0], true, 120, 30), A === 'BTC' ? 'index.html#c-cbprem' : null, A);
    } catch (e) { console.warn(e); dashCard('cbp', tr(DT.cbp), '—', tr(DT.nodata), 0, '', null, A); }
  }
  // ---------- odds card (Polymarket, 2026-12-10): the next Fed decision and bitcoin's monthly range — full page odds.html ----------
  let oddsCache = null;
  async function paintOdds() {
    const c = document.querySelector('[data-sn="odds"]'); if (!c) return;
    const he = lang() === 'he', W = (a, b) => (he ? a : b), I = (x) => '\u2066' + x + '\u2069';
    try {
      if (!oddsCache || Date.now() - oddsCache.at > 300e3) {
        const ev = (t) => getJSON('https://gamma-api.polymarket.com/events?closed=false&limit=25&order=volume24hr&ascending=false&tag_slug=' + t);
        const pr = (m) => { const b = +m.bestBid, a = +m.bestAsk; if (a > 0 && a - b < 0.2) return (a + b) / 2; try { return +JSON.parse(m.outcomePrices)[0]; } catch (_) { return NaN; } };
        const [fed, btc] = await Promise.all([ev('fed'), ev('bitcoin')]), now = Date.now();
        const f = fed.filter((e) => /^Fed Decision in \w+\?$/i.test(e.title) && Date.parse(e.endDate) > now).sort((a, b) => Date.parse(a.endDate) - Date.parse(b.endDate))[0];
        let top = null; if (f) f.markets.filter((m) => m.active && !m.closed).forEach((m) => { const p = pr(m); if (isFinite(p) && (!top || p > top.p)) top = { g: m.groupItemTitle, p }; });
        const b = btc.find((e) => /^What price will Bitcoin hit in (January|February|March|April|May|June|July|August|September|October|November|December)\?$/.test(e.title) && Date.parse(e.endDate) > now);
        let up = null, dn = null; if (b) b.markets.filter((m) => m.active && !m.closed).forEach((m) => { const x = /^([↑↓])\s*\$?([\d,]+)$/.exec(m.groupItemTitle || ''), p = pr(m); if (!x || !(p >= 0.5)) return; const v = +x[2].replace(/,/g, ''); if (x[1] === '↑') up = Math.max(up || 0, v); else dn = Math.min(dn || Infinity, v); });
        oddsCache = { at: now, f, top, up, dn };
      }
      const { f, top, up, dn } = oddsCache, lab = (g) => { const m = /^(\d+)(\+?) bps (decrease|increase)$/i.exec(g || ''); return m ? (m[3].toLowerCase() === 'decrease' ? W('הורדה ', 'cut ') : W('העלאה ', 'hike ')) + I((+m[1] / 100) + '%') + (m[2] ? '+' : '') : /no change/i.test(g || '') ? W('ללא שינוי', 'no change') : (g || '—'); };
      const dt = f ? new Date(Date.parse(f.endDate)).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' }) : '';
      dashCard('odds', W('🎲 סיכויי השוק: הפד הבא', '🎲 Odds: next Fed decision'), top ? lab(top.g) + ' ' + I(Math.round(top.p * 100) + '%') : '—',
        W((f ? 'החלטה ב-' + I(dt) + ' (לפי Polymarket)' : '') + (up || dn ? ' · ביטקוין החודש, סיכוי מעל ' + I('50%') + ': ' + (dn ? 'ירידה עד ' + I('$' + dn.toLocaleString('en-US')) : '') + (up && dn ? ', ' : '') + (up ? 'עלייה עד ' + I('$' + up.toLocaleString('en-US')) : '') : ''),
          (f ? 'Decision ' + dt : '') + (up || dn ? ' · BTC this month ≥50%: ' + (dn ? 'down to $' + dn : '') + (up ? ' up to $' + up : '') : '')), 0, '', 'odds.html');
    } catch (e) { console.warn('odds card', e); dashCard('odds', W('🎲 סיכויי השוק', '🎲 Market odds'), '—', tr(DT.nodata), 0, '', 'odds.html'); }
  }
  // ---------- paper-trading bot card (2026-12-15): the three paper accounts of paper.html, read from data/paper/*.json ----------
  let paperCache = null;
  async function paintPaper() {
    const c = document.querySelector('[data-sn="paper"]'); if (!c) return;
    const he = lang() === 'he', W = (a, b) => (he ? a : b), I = (x) => '\u2066' + x + '\u2069';
    try {
      if (!paperCache || Date.now() - paperCache.at > 120e3) {
        const ids = ['btc', 'btc-m30', 'btc-m15'], got = await Promise.all(ids.map((id) => fetch('data/paper/' + id + '.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
        paperCache = { at: Date.now(), got };
      }
      const got = paperCache.got, nm = [W('סווינג 4ש׳', 'Swing 4H'), W('יומי 30 דק׳', 'Day 30m'), W('יומי 15 דק׳', 'Day 15m')], ok = got.filter((s) => s && s.stats);
      if (!ok.length) { dashCard('paper', W('🤖 בוט דמה', '🤖 Paper bot'), '—', W('הבוט יתחיל בהרצה הקרובה של המערכת', 'The bot starts on the next system run'), 0, '', 'paper.html'); return; }
      const eq = ok.reduce((a, s) => a + s.stats.equity, 0), start = ok.reduce((a, s) => a + s.start_equity, 0), ret = eq / start - 1, n = ok.reduce((a, s) => a + s.stats.n, 0);
      const rows = got.map((s, i) => (s && s.stats ? nm[i] + ': ' + I('$' + s.stats.equity.toFixed(2)) + (s.pos ? W(' · עסקה פתוחה', ' · open trade') : s.order ? W(' · פקודה ממתינה', ' · pending') : '') : '')).filter(Boolean).join(' · ');
      dashCard('paper', W('🤖 בוט דמה (3 חשבונות, $100 כל אחד)', '🤖 Paper bot (3 accounts, $100 each)'), I('$' + eq.toFixed(2)),
        rows + W(' · סה״כ ', ' · total ') + I((ret >= 0 ? '+' : '−') + Math.abs(ret * 100).toFixed(1) + '%') + W(', ' + I(n) + ' עסקאות סגורות' + (n < 30 ? ' (עוד מעט מדי, בעיקר מזל)' : ''), ', ' + n + ' closed trades' + (n < 30 ? ' (too few, mostly luck)' : '')), ret > 0.001 ? 1 : ret < -0.001 ? -1 : 0, '', 'paper.html');
    } catch (e) { console.warn('paper card', e); dashCard('paper', W('🤖 בוט דמה', '🤖 Paper bot'), '—', tr(DT.nodata), 0, '', 'paper.html'); }
  }
  // ---------- options card (Deribit, 2026-12-10): the biggest expiry, its Max Pain and put/call — full view on liq.html#options ----------
  let optCache = null;
  async function paintOpt() {
    const c = document.querySelector('[data-sn="opt"]'); if (!c) return;
    const he = lang() === 'he', A = mainA, W = (a, b) => (he ? a : b), I = (x) => '\u2066' + x + '\u2069';
    if (A !== 'BTC' && A !== 'ETH') { dashCard('opt', W('🎯 אופציות (Deribit)', '🎯 Options (Deribit)'), '—', W('אופציות ב-Deribit יש רק ל-BTC ול-ETH', 'Deribit options: BTC and ETH only'), 0, '', 'liq.html#options', A); return; }
    try {
      if (!optCache || optCache.A !== A || Date.now() - optCache.at > 300e3) {
        const API = 'https://www.deribit.com/api/v2/public/', MON = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
        const [bk, ix] = await Promise.all([getJSON(API + 'get_book_summary_by_currency?currency=' + A + '&kind=option'), getJSON(API + 'get_index_price?index_name=' + A.toLowerCase() + '_usd')]);
        const P = ix.result.index_price, by = new Map();
        bk.result.forEach((o) => { const m = /^[A-Z]+-(\d{1,2})([A-Z]{3})(\d{2})-(\d+(?:d\d+)?)-([CP])$/.exec(o.instrument_name); if (!m || !(o.open_interest > 0)) return; const t = Date.UTC(2000 + +m[3], MON[m[2]], +m[1], 8); if (t < Date.now() - 36e5) return; if (!by.has(t)) by.set(t, []); by.get(t).push([+m[4].replace('d', '.'), m[5], o.open_interest]); });
        const ex = [...by.entries()].map(([t, rows]) => { const ks = [...new Set(rows.map((r) => r[0]))]; let mp = ks[0], best = Infinity; ks.forEach((K) => { const v = rows.reduce((a, r) => a + r[2] * (r[1] === 'C' ? Math.max(0, K - r[0]) : Math.max(0, r[0] - K)), 0); if (v < best) { best = v; mp = K; } });
          const cc = rows.filter((r) => r[1] === 'C').reduce((a, r) => a + r[2], 0), pp = rows.filter((r) => r[1] === 'P').reduce((a, r) => a + r[2], 0); return { t, usd: (cc + pp) * P, pc: cc ? pp / cc : 0, mp }; });
        optCache = { A, at: Date.now(), P, big: ex.reduce((m, e) => (!m || e.usd > m.usd ? e : m), null), tot: ex.reduce((a, e) => a + e.usd, 0) };
      }
      const { P, big: b, tot } = optCache, d = Math.round((b.t - Date.now()) / 864e5), dv = (b.mp / P - 1) * 100;
      const dt = new Date(b.t).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' });
      dashCard('opt', W('🎯 אופציות: Max Pain של הפקיעה הגדולה', '🎯 Options: Max Pain of the biggest expiry'), I('$' + Math.round(b.mp).toLocaleString('en-US')),
        W('פקיעה ' + I(dt) + ' (בעוד ' + I(d) + ' ימים) · ' + I('$' + (b.usd / 1e9).toFixed(2) + 'B') + ' מתוך ' + I('$' + (tot / 1e9).toFixed(1) + 'B') + ' · ' + I((dv >= 0 ? '+' : '−') + Math.abs(dv).toFixed(1) + '%') + ' מהמחיר · Put/Call ' + I(b.pc.toFixed(2)),
          'Expiry ' + dt + ' (in ' + d + ' days) · $' + (b.usd / 1e9).toFixed(2) + 'B · ' + dv.toFixed(1) + '% from price · put/call ' + b.pc.toFixed(2)), 0, '', 'liq.html#options', A);
    } catch (e) { console.warn('opt card', e); dashCard('opt', W('🎯 אופציות (Deribit)', '🎯 Options (Deribit)'), '—', tr(DT.nodata), 0, '', 'liq.html#options', A); }
  }
  // ---------- market leverage card: estimated leverage ratio, open interest on 3 exchanges, long/short crowding needle ----------
  function needle(v, w = 130) { // v in [-100, 100]: left = crowded shorts, right = crowded longs
    const h = w * 0.56, cx = w / 2, cy = w * 0.5, R = w * 0.4, sw = w * 0.09, P = (a, r) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
    const seg = (a0, a1, col) => { const [x0, y0] = P(a0, R), [x1, y1] = P(a1, R); return '<path d="M' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A' + R + ' ' + R + ' 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + '" stroke="' + col + '" stroke-width="' + sw + '" fill="none"/>'; };
    const a = Math.PI * (1 - (Math.max(-100, Math.min(100, v)) + 100) / 200), [nx, ny] = P(a, R - sw * 0.3);
    return '<svg class="gauge" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + seg(Math.PI, Math.PI * 2 / 3, '#2563eb') + seg(Math.PI * 2 / 3, Math.PI / 3, '#a3a3a3') + seg(Math.PI / 3, 0, '#dc2626') +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="#1f2430" stroke-width="2.5" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="4" fill="#1f2430"/></svg>';
  }
  async function levData(A = 'BTC') {
    const SY = A + 'USDT';
    const [bnNow, bnH, by, okx, prem, acc, top, fund, D] = await Promise.all([
      getJSON(FUT + '/fapi/v1/openInterest?symbol=' + SY), getJSON(FUT + '/futures/data/openInterestHist?symbol=' + SY + '&period=1d&limit=30'),
      getJSON('https://api.bybit.com/v5/market/open-interest?category=linear&symbol=' + SY + '&intervalTime=1d&limit=90'), safe(getJSON('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=' + A + '-USDT-SWAP')),
      getJSON(FUT + '/fapi/v1/premiumIndex?symbol=' + SY), getJSON(FUT + '/futures/data/globalLongShortAccountRatio?symbol=' + SY + '&period=4h&limit=180'),
      getJSON(FUT + '/futures/data/topLongShortPositionRatio?symbol=' + SY + '&period=4h&limit=180'), safe(getJSON(FUT + '/fapi/v1/fundingRate?symbol=' + SY + '&limit=100')), gather(A)]);
    // open interest in BTC (one side). Bybit's openInterest counts both sides when singleOpenInterest is given
    const byL = (by.result && by.result.list || []).map((q) => ({ t: Math.floor(+q.timestamp / 86400000) * 86400, v: +(q.singleOpenInterest || q.openInterest) })).sort((p, q) => p.t - q.t);
    const bnL = bnH.map((q) => ({ t: Math.floor(q.timestamp / 86400000) * 86400, v: +q.sumOpenInterest }));
    const okNow = okx && okx.data && okx.data[0] ? +okx.data[0].oiCcy : NaN, bn = +bnNow.openInterest, byNow = byL.length ? byL[byL.length - 1].v : NaN;
    const total = bn + byNow + (fin(okNow) ? okNow : 0);
    // 90-day history: Bybit is known for 90 days, Binance for 30; older Binance and all OKX history are scaled from Bybit (estimate)
    const bnMap = new Map(bnL.map((q) => [q.t, q.v])), first = bnL[0], byAtFirst = first && (byL.find((q) => q.t >= first.t) || {}).v;
    const bnRatio = first && byAtFirst ? first.v / byAtFirst : bn / byNow, okRatio = fin(okNow) ? okNow / byNow : 0;
    const C = D.cm; const exAt = (tm) => { let k = C.t.length - 1; while (k > 0 && (C.t[k] > tm || !fin(C.ex[k]))) k--; return C.ex[k]; };
    const rows = byL.map((q) => { const b = bnMap.has(q.t) ? bnMap.get(q.t) : q.v * bnRatio, o = q.v * okRatio; return { t: q.t, by: q.v, bn: b, ok: o, tot: q.v + b + o, elr: (q.v + b + o) / exAt(q.t), bnEst: !bnMap.has(q.t) }; }).filter((r) => fin(r.elr));
    const hist = rows.map((r) => r.elr);
    const elr = total / exAt(Date.now() / 1000), sorted = hist.slice().sort((x, y) => x - y), pctl = sorted.filter((x) => x <= elr).length / sorted.length;
    const price = +prem.markPrice, oiChg = byL.length > 1 ? (total / (byL[byL.length - 2].v * (1 + bnRatio + okRatio)) - 1) : NaN;
    const f = +prem.lastFundingRate * 100, sF = Math.max(-1, Math.min(1, (f - 0.01) / 0.03));
    const rel = (arr, key) => { const v = arr.map((q) => +q[key]).filter(fin), now = v[v.length - 1], mu = v.reduce((p, q) => p + q, 0) / v.length, sd = stdev(v) || 1; return Math.max(-1, Math.min(1, (now - mu) / (2 * sd))); };
    const sA = rel(acc, 'longShortRatio'), sT = rel(top, 'longShortRatio');
    const crowd = Math.round((sF * 0.4 + sA * 0.3 + sT * 0.3) * 100);
    return { D, rows, hist, elr, pctl, total, price, oiChg, bn, byNow, okNow, f, sF, sA, sT, crowd, acc, top, fund };
  }
  const goLev = () => { if (mainA === 'BTC') location.hash = '#c-leverage'; else location.href = 'snapshot.html?a=ETH#tf-h4'; };
  async function paintLev() {
    const c = document.querySelector('[data-sn="lev"]'); if (!c) return;
    const he = lang() === 'he', A = mainA;
    try {
      const X = await levData(A); if (A !== mainA) return;
      try { alertsFromLev(A, X); } catch (e) { console.warn(e); } const { hist, elr, pctl, total, price, oiChg, f, crowd, acc, top } = X;
      const lvl = pctl >= 0.8 ? DT.levHi : pctl <= 0.2 ? DT.levLo : DT.levMid;
      const cw = crowd > 33 ? DT.crowdL : crowd < -33 ? DT.crowdS : DT.crowdN, ccol = crowd > 33 ? '#dc2626' : crowd < -33 ? '#2563eb' : '#6b7280';
      const accNow = +acc[acc.length - 1].longAccount, topNow = +top[top.length - 1].longAccount;
      const avg = (arr) => arr.reduce((p, q) => p + +q.longAccount, 0) / arr.length, accAvg = avg(acc), topAvg = avg(top);
      const R0 = X.rows, tot7 = R0.length > 7 ? R0[R0.length - 8].tot : NaN, oi7 = fin(tot7) ? total / tot7 - 1 : NaN;
      const sgP = (x) => (fin(x) ? '<span dir="ltr" class="' + (x >= 0 ? 'up' : 'dn') + '">' + pct(x) + '</span>' : '—');
      const vsAvg = (now, a) => { const d = (now - a) * 100; return Math.abs(d) < 2 ? (he ? 'כרגיל' : 'normal') : (d > 0 ? (he ? 'מעל הרגיל' : 'above normal') : (he ? 'מתחת לרגיל' : 'below normal')) + ' (' + (he ? 'ממוצע ' : 'avg ') + Math.round(a * 100) + '%)'; };
      const fWord = f > 0.03 ? (he ? 'לונגים משלמים ביוקר' : 'longs pay a lot') : f > 0.005 ? (he ? 'רגיל, לונגים משלמים מעט' : 'normal, longs pay a little') : f < -0.005 ? (he ? 'שורטים משלמים' : 'shorts are paying') : (he ? 'אפסי' : 'flat');
      const high = lvl === DT.levHi, crowded = Math.abs(crowd) > 33;
      const meaning = high && !crowded ? (he ? 'הרבה מינוף, אבל לא בצד אחד: צפויה תנועה חדה, הכיוון לא ברור. שווה לחכות לשבירה ולא לנחש.' : 'Lots of leverage but no crowded side: a sharp move is likely, direction unclear. Wait for the break rather than guess.')
        : high && crowd > 33 ? (he ? 'מינוף גבוה ועומס לונגים: סיכון גבוה לירידה חדה שתחסל לונגים.' : 'High leverage with crowded longs: high risk of a sharp drop that liquidates longs.')
        : high && crowd < -33 ? (he ? 'מינוף גבוה ועומס שורטים: סיכון לזינוק חד (סחיטת שורטים).' : 'High leverage with crowded shorts: risk of a sharp squeeze up.')
        : crowd > 33 ? (he ? 'עומס לונגים במינוף רגיל: כדאי להיזהר מניקוי לונגים.' : 'Crowded longs at normal leverage: beware a long flush.')
        : crowd < -33 ? (he ? 'עומס שורטים במינוף רגיל: יש דלק לעלייה.' : 'Crowded shorts at normal leverage: fuel for a rally.')
        : lvl === DT.levLo ? (he ? 'מעט מינוף ושוק מאוזן: תנועות "נקיות" יותר, פחות חיסולים.' : 'Little leverage and a balanced market: cleaner moves, fewer liquidations.')
        : (he ? 'מינוף בינוני ושוק מאוזן: אין סיכון מיוחד מצד המינוף.' : 'Medium leverage and a balanced market: no special leverage risk.');
      const ex = (nm, v) => (fin(v) ? '<div class="st-row">' + nm + ': <b dir="ltr">' + big(v) + ' ' + A + '</b> <span class="muted">(' + Math.round(v / total * 100) + '%)</span></div>' : '');
      c.innerHTML = '<h3 data-asset="' + A + '">' + tr(DT.lev) + '</h3>' +
        '<div class="v num">' + elr.toFixed(3) + ' <span class="lev-lvl" style="color:' + (high ? '#dc2626' : lvl === DT.levLo ? '#16a34a' : '#a16207') + '">' + tr(lvl) + '</span></div>' +
        '<div class="lev-sub">' + (he ? 'יחס מינוף: כמה חוזים ממונפים על כל ביטקוין בבורסות' : 'Leverage ratio: leveraged futures per bitcoin on exchanges') + '</div>' +
        '<div class="st-bar lev-pbar"><i style="inset-inline-start:0;width:' + (pctl * 100).toFixed(1) + '%;background:' + (high ? '#dc2626' : lvl === DT.levLo ? '#16a34a' : '#eab308') + '"></i></div>' +
        '<div class="st-ends"><span>' + (he ? 'נמוך' : 'low') + '</span><span>' + Math.round(pctl * 100) + (he ? '% מ-90 יום' : '% of 90 days') + '</span><span>' + (he ? 'גבוה' : 'high') + '</span></div>' +
        '<div class="lev-h">' + (he ? 'כסף פתוח בחוזים (OI)' : 'Open interest (OI)') + '</div>' +
        '<div class="st-row">' + (he ? 'סה״כ: ' : 'Total: ') + '<b dir="ltr">' + big(total) + ' ' + A + '</b> <span dir="ltr">($' + big(total * price) + ')</span></div>' +
        '<div class="st-row">' + (he ? 'יום: ' : '1 day: ') + sgP(oiChg) + ' · ' + (he ? '7 ימים: ' : '7 days: ') + sgP(oi7) + '</div>' +
        ex('Binance', X.bn) + ex('Bybit', X.byNow) + ex('OKX', X.okNow) +
        '<div class="lev-h">' + (he ? 'לאיזה צד נוטים הממונפים' : 'Which side leverage leans to') + '</div>' +
        '<div class="vis">' + needle(crowd) + '</div><div class="lev-crowd"><span class="pill" style="background:' + ccol + '">' + tr(cw) + '</span></div>' +
        '<div class="st-row">Funding: <b dir="ltr">' + f.toFixed(4) + '%</b> · ' + fWord + '</div>' +
        '<div class="st-row">' + (he ? 'חשבונות: ' : 'Accounts: ') + '<b>' + Math.round(accNow * 100) + '% ' + (he ? 'לונג' : 'long') + '</b> · ' + vsAvg(accNow, accAvg) + '</div>' +
        '<div class="st-row">' + (he ? 'סוחרים גדולים: ' : 'Top traders: ') + '<b>' + Math.round(topNow * 100) + '% ' + (he ? 'לונג' : 'long') + '</b> · ' + vsAvg(topNow, topAvg) + '</div>' +
        '<div class="st-what" style="color:' + (high || crowded ? '#b91c1c' : '#15803d') + '">' + meaning + '</div>' +
        stamp() + '<div class="sp">' + spark(hist, null, false, 120, 26) + '</div>';
      c.classList.toggle('c-bad', lvl === DT.levHi || Math.abs(crowd) > 33); c.classList.toggle('c-ok', lvl === DT.levLo && Math.abs(crowd) <= 33);
      c.dataset.tipId = 'leverage';
      if (!c.dataset.linked) { c.dataset.linked = '1'; c.tabIndex = 0; c.style.cursor = 'pointer'; c.addEventListener('click', () => { goLev(); }); c.addEventListener('keydown', (e) => { if (e.key === 'Enter') goLev(); }); }
    } catch (e) { console.warn(e); c.innerHTML = '<h3 data-asset="' + A + '">' + tr(DT.lev) + '</h3><div class="v num">—</div><div class="z zneu">' + tr(DT.nodata) + '</div>'; }
  }
  // ---------- full charts (index.html#c-cbprem, #c-leverage), mounted by app.js ----------
  const baseLay = (h) => ({ height: h, paper_bgcolor: '#fff', plot_bgcolor: '#fff', margin: { l: 10, r: 64, t: 10, b: 36 }, hovermode: 'x unified', bargap: 0.1,
    font: { family: '"Open Sans", Heebo, Arial, sans-serif', size: 12, color: '#1f2430' }, legend: { orientation: 'h', y: -0.12, x: 0 } });
  async function mountCbp(box) {
    const he = lang() === 'he';
    box.innerHTML = '<div class="lh-bar"><label>' + (he ? 'טווח ' : 'Range ') + '<select class="cp-range"><option value="h">' + (he ? 'שעתי · 12 ימים' : 'Hourly · 12 days') + '</option><option value="d">' + (he ? 'יומי · 300 יום' : 'Daily · 300 days') + '</option></select></label></div><div class="cb-plot"><div class="empty">' + tr(DT.loading) + '</div></div>';
    const sel = box.querySelector('select'), plot = box.querySelector('.cb-plot');
    const draw = async () => {
      const daily = sel.value === 'd', g = daily ? 86400 : 3600;
      try {
        const [cb, bn] = await Promise.all([getJSON('https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=' + g), klines('BTCUSDT', daily ? '1d' : '1h', 300)]);
        const m = new Map(cb.map((k) => [k[0], k[4]])), rows = bn.map((k) => ({ t: k.t, p: k.c, cb: m.get(k.t) })).filter((r) => fin(r.cb));
        const x = rows.map((r) => isoD(r.t)), y = rows.map((r) => (r.cb / r.p - 1) * 100), avg = sma(y, daily ? 7 : 24);
        plot.innerHTML = '';
        window.Plotly.react(plot, [
          { type: 'bar', x, y, name: 'Coinbase Premium %', marker: { color: y.map((v) => (v >= 0 ? '#16a34a' : '#dc2626')) }, hovertemplate: '%{y:.3f}%<extra></extra>' },
          { type: 'scatter', mode: 'lines', x, y: avg, name: he ? (daily ? 'ממוצע 7 ימים' : 'ממוצע 24 שעות') : (daily ? '7-day average' : '24h average'), line: { color: '#111827', width: 1.6 }, hovertemplate: '%{y:.3f}%<extra></extra>' },
          { type: 'scatter', mode: 'lines', x, y: rows.map((r) => r.p), name: he ? 'מחיר BTC' : 'BTC price', yaxis: 'y2', line: { color: '#f7931a', width: 1.5 }, hovertemplate: '$%{y:,.0f}<extra></extra>' }],
        Object.assign(baseLay(520), { xaxis: { type: 'date', showgrid: false }, yaxis: { side: 'right', ticksuffix: '%', tickformat: '.2f', gridcolor: '#eef0f4', zeroline: true, zerolinecolor: '#9aa1ad' },
          yaxis2: { overlaying: 'y', side: 'left', showgrid: false, tickprefix: '$', tickformat: ',.0f' } }), { responsive: true, displaylogo: false });
      } catch (e) { console.warn(e); plot.innerHTML = '<div class="empty">' + tr(T.fail) + '</div>'; }
    };
    sel.addEventListener('change', draw); draw();
    return { html: true };
  }
  async function mountLev(box) {
    const he = lang() === 'he';
    box.innerHTML = '<div class="lev-plot"><div class="empty">' + tr(DT.loading) + '</div></div><p class="lh-note"></p>';
    const plot = box.querySelector('.lev-plot');
    try {
      const X = await levData(), R0 = X.rows, x = R0.map((r) => isoD(r.t));
      const P = X.D.k1, pm = new Map(P.map((k) => [k.t, k.c]));
      const ax = (a) => a.map((q) => new Date(q.timestamp).toISOString());
      const rel = (arr) => { const v = arr.map((q) => +q.longShortRatio), mu = v.reduce((p, q) => p + q, 0) / v.length; return v; };
      plot.innerHTML = '';
      window.Plotly.react(plot, [
        { type: 'scatter', mode: 'lines', x, y: R0.map((r) => r.elr), name: he ? 'יחס מינוף (OI ÷ יתרה בבורסות)' : 'Leverage ratio (OI ÷ exchange balance)', line: { color: '#7c3aed', width: 2 }, hovertemplate: '%{y:.4f}<extra></extra>' },
        { type: 'scatter', mode: 'lines', x, y: R0.map((r) => pm.get(r.t)), name: he ? 'מחיר BTC' : 'BTC price', yaxis: 'y2', line: { color: '#f7931a', width: 1.4 }, hovertemplate: '$%{y:,.0f}<extra></extra>' },
        { type: 'bar', x, y: R0.map((r) => r.bn), name: 'Binance', xaxis: 'x', yaxis: 'y3', marker: { color: '#f0b90b' }, hovertemplate: '%{y:,.0f} BTC<extra></extra>' },
        { type: 'bar', x, y: R0.map((r) => r.by), name: 'Bybit', xaxis: 'x', yaxis: 'y3', marker: { color: '#1f2937' }, hovertemplate: '%{y:,.0f} BTC<extra></extra>' },
        { type: 'bar', x, y: R0.map((r) => r.ok), name: he ? 'OKX (הערכה)' : 'OKX (estimate)', xaxis: 'x', yaxis: 'y3', marker: { color: '#9ca3af' }, hovertemplate: '%{y:,.0f} BTC<extra></extra>' },
        { type: 'scatter', mode: 'lines', x: ax(X.acc), y: rel(X.acc), name: he ? 'יחס לונג/שורט · חשבונות' : 'Long/short · accounts', xaxis: 'x', yaxis: 'y4', line: { color: '#0891b2', width: 1.5 } },
        { type: 'scatter', mode: 'lines', x: ax(X.top), y: rel(X.top), name: he ? 'יחס לונג/שורט · סוחרים גדולים' : 'Long/short · top traders', xaxis: 'x', yaxis: 'y4', line: { color: '#db2777', width: 1.5 } },
        { type: 'bar', x: (X.fund || []).map((q) => new Date(q.fundingTime).toISOString()), y: (X.fund || []).map((q) => +q.fundingRate * 100), name: 'Funding %', xaxis: 'x', yaxis: 'y5', marker: { color: (X.fund || []).map((q) => (+q.fundingRate >= 0 ? '#16a34a' : '#dc2626')) }, hovertemplate: '%{y:.4f}%<extra></extra>' }],
      Object.assign(baseLay(860), { barmode: 'stack', legend: { orientation: 'h', y: -0.06, x: 0 },
        xaxis: { type: 'date', showgrid: false, anchor: 'y5' },
        yaxis: { domain: [0.72, 1], side: 'right', gridcolor: '#eef0f4', tickformat: '.3f', title: { text: he ? 'יחס מינוף' : 'Leverage', font: { size: 11 } } }, yaxis2: { overlaying: 'y', side: 'left', showgrid: false, tickprefix: '$', tickformat: ',.0f' },
        yaxis3: { domain: [0.45, 0.68], side: 'right', gridcolor: '#eef0f4', tickformat: '~s', title: { text: 'OI (BTC)', font: { size: 11 } } },
        yaxis4: { domain: [0.22, 0.41], side: 'right', gridcolor: '#eef0f4', title: { text: he ? 'לונג/שורט' : 'Long/short', font: { size: 11 } } },
        yaxis5: { domain: [0, 0.18], side: 'right', gridcolor: '#eef0f4', ticksuffix: '%', tickformat: '.3f', title: { text: 'Funding', font: { size: 11 } } } }), { responsive: true, displaylogo: false });
      const lvl = X.pctl >= 0.8 ? DT.levHi : X.pctl <= 0.2 ? DT.levLo : DT.levMid, cw = X.crowd > 33 ? DT.crowdL : X.crowd < -33 ? DT.crowdS : DT.crowdN;
      box.querySelector('.lh-note').textContent = (he ? `עכשיו: יחס מינוף ${X.elr.toFixed(4)} (${tr(lvl)}, ${Math.round(X.pctl * 100)}% מ-90 יום) · OI ${big(X.total)} BTC · מחוג עומס ${X.crowd} (${tr(cw)}). היסטוריית OKX, ו-Binance לפני 30 יום, מוערכות לפי Bybit.`
        : `Now: leverage ratio ${X.elr.toFixed(4)} (${tr(lvl)}, ${Math.round(X.pctl * 100)}% of 90 days) · OI ${big(X.total)} BTC · crowding ${X.crowd} (${tr(cw)}). OKX history, and Binance before 30 days, are estimated from Bybit.`);
    } catch (e) { console.warn(e); plot.innerHTML = '<div class="empty">' + tr(T.fail) + '</div>'; }
    return { html: true };
  }
  function startMain() {
    // after the page has drawn: the snapshot needs Binance + CoinMetrics (~2 MB), it must not slow the first paint
    window.__cardAsset = mainA;
    const lc = document.querySelector('[data-card="liqcard"]'); if (lc && mainA === 'ETH') { lc.dataset.sym = 'ETHUSDT'; const h = lc.querySelector('h3'); if (h) h.dataset.asset = 'ETH'; }
    const go = () => { paintCbp(); paintMain(false); paintLev(); paintOpt(); paintOdds(); paintPaper(); };
    if (document.readyState === 'complete') setTimeout(go, 800); else window.addEventListener('load', () => setTimeout(go, 800), { once: true });
    if (mainTimer) clearInterval(mainTimer);
    let n = 0; // live cards every minute; the snapshot (Binance candles + CoinMetrics) every 5 minutes
    mainTimer = setInterval(() => { n++; paintCbp(); paintLev(); paintOpt(); paintOdds(); paintPaper(); if (n % 5 === 0) paintMain(true); }, 60 * 1000); // also in a background tab: alerts
  }

  // home page: the snapshot panel stays collapsed until the "תמונת מצב" nav link is clicked (✕ collapses it again)
  let dashBound = false;
  function openDash() {
    const panel = document.getElementById('snap-panel'); if (!panel) return;
    panel.hidden = false; document.getElementById('nav-snap')?.classList.add('on');
    paintDash(false); paintAlt(); mountHeat();
    if (dashTimer) clearInterval(dashTimer);
    dashTimer = setInterval(() => { if (!document.hidden && !panel.hidden) paintDash(true); }, 5 * 60 * 1000);
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function closeDash() {
    const panel = document.getElementById('snap-panel'); if (!panel) return;
    panel.hidden = true; document.getElementById('nav-snap')?.classList.remove('on');
    if (dashTimer) { clearInterval(dashTimer); dashTimer = null; }
    const heat = document.getElementById('dash-heat'); if (heat) heat.innerHTML = ''; // stops the heatmap's auto refresh
    if (location.hash === '#snap') history.replaceState(null, '', location.pathname + location.search);
  }
  function renderDash() {
    const root = document.getElementById('dash'); if (!root || dashBound) return; dashBound = true;
    try { dashA = localStorage.getItem('snap-asset') === 'ETH' ? 'ETH' : 'BTC'; } catch (_) { /* ignore */ }
    const panel = document.getElementById('snap-panel');
    root.querySelectorAll('[data-dt]').forEach((e) => { e.textContent = tr(DT[e.dataset.dt]); });
    root.querySelectorAll('.sn-seg button').forEach((b) => b.addEventListener('click', () => {
      if (dashA === b.dataset.a) return; dashA = b.dataset.a; try { localStorage.setItem('snap-asset', dashA); } catch (_) { /* ignore */ }
      root.querySelectorAll('[data-sn]').forEach((c) => { const v = c.querySelector('.v'); if (v) v.textContent = '…'; });
      const w = root.querySelector('.sp-win'); if (w) w.href = 'snapshot.html?a=' + dashA;
      paintDash(false); mountHeat();
    }));
    const nav = document.getElementById('nav-snap');
    if (nav) nav.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return; // modifier-click still opens the full page
      e.preventDefault(); if (panel.hidden) { if (location.hash && location.hash !== '#snap') location.hash = ''; openDash(); } else closeDash();
    });
    root.querySelector('.sp-x')?.addEventListener('click', closeDash);
    const w = root.querySelector('.sp-win'); if (w) w.href = 'snapshot.html?a=' + dashA;
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => setTimeout(() => {
      root.querySelectorAll('[data-dt]').forEach((e) => { e.textContent = tr(DT[e.dataset.dt]); });
      if (!panel.hidden) { paintDash(false); paintAlt(); mountHeat(); }
    }, 0)));
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => setTimeout(() => { paintMain(false); paintCbp(); paintLev(); paintOpt(); paintOdds(); paintPaper(); }, 0)));
    startMain();
    if (location.hash === '#snap') openDash();
  }

  window.Snap = { analyze, renderPage, renderDash, summary, plainSummary, popSpec, mountCbp, mountLev, levelMap, trackRecord, wyckoff, levData };
})();
