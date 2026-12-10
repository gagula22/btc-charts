/* flowind.js — six more TradingView-style indicators for flow.html (Moshe, 2026-12-10), computed in the browser from the
 * same Binance candles as flow.js (shared through window.__flow):
 *   OBV + CMF (volume flow), ADX / DMI (trend strength), TTM Squeeze (volatility compression → release),
 *   Supertrend (trend + trailing stop, on the chart), Ichimoku (on the chart + a weekly reading), market structure
 *   (swing highs / lows, BOS = break of structure, CHoCH = change of character, as markers on the candles).
 * Each one: a toggle in the tools bar, a card under the chart ("what it says now", numbers, its own pane when it has one,
 * a long Hebrew explanation) and a vote in flow.js's final conclusion (window.FlowExt.tools). Standard public formulas
 * (Granville, Chaikin, Wilder, Carter / LazyBear, Seban, Hosoda, ICT / SMC structure) — not TradingView's code.
 */
(function () {
  'use strict';
  const F = () => window.__flow;
  const EK = 'flow-ext-v1';
  const E = (() => { const d = { obv: false, adx: false, sqz: false, st: false, ichi: false, ms: false, def2: 1 }; try { const x = JSON.parse(localStorage.getItem(EK) || '{}'); return x.def2 ? Object.assign(d, x) : d; } catch (_) { return d; } /* all off by default (Moshe 2026-12-10) */ })();
  const saveE = () => { try { localStorage.setItem(EK, JSON.stringify(E)); } catch (_) { /* ignore */ } };
  const fin = Number.isFinite;

  // ---------- math ----------
  const sma = (a, n) => a.map((_, i) => { if (i < n - 1) return NaN; let s = 0; for (let j = i - n + 1; j <= i; j++) s += a[j]; return s / n; });
  const ema = (a, n) => { const k = 2 / (n + 1); let e = NaN; return a.map((v, i) => { if (!fin(v)) return e; e = fin(e) ? v * k + e * (1 - k) : (i >= n - 1 ? sma(a.slice(i - n + 1, i + 1), n)[n - 1] : NaN); return e; }); };
  const rma = (a, n) => { let r = NaN, s = 0, c = 0; return a.map((v) => { if (!fin(v)) return r; if (!fin(r)) { s += v; c++; if (c === n) r = s / n; return r; } r = (r * (n - 1) + v) / n; return r; }); };
  const hh = (a, n, i) => { let m = -Infinity; for (let j = Math.max(0, i - n + 1); j <= i; j++) m = Math.max(m, a[j]); return m; };
  const ll = (a, n, i) => { let m = Infinity; for (let j = Math.max(0, i - n + 1); j <= i; j++) m = Math.min(m, a[j]); return m; };
  const stdev = (a, n) => a.map((_, i) => { if (i < n - 1) return NaN; let s = 0, q = 0; for (let j = i - n + 1; j <= i; j++) { s += a[j]; q += a[j] * a[j]; } const m = s / n; return Math.sqrt(Math.max(0, q / n - m * m)); });
  const linreg = (a, n) => a.map((_, i) => { if (i < n - 1 || !fin(a[i])) return NaN; let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let k = 0; k < n; k++) { const y = a[i - n + 1 + k]; if (!fin(y)) return NaN; sx += k; sy += y; sxy += k * y; sxx += k * k; } const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), c = (sy - b * sx) / n; return c + b * (n - 1); });
  const trueRange = (B) => B.map((b, i) => (i ? Math.max(b.h - b.l, Math.abs(b.h - B[i - 1].c), Math.abs(b.l - B[i - 1].c)) : b.h - b.l));

  // ---------- indicators ----------
  function calcOBV(B) {
    const obv = []; B.forEach((b, i) => obv.push(i ? obv[i - 1] + (b.c > B[i - 1].c ? b.v : b.c < B[i - 1].c ? -b.v : 0) : 0));
    const oe = ema(obv, 20), n = B.length - 1;
    let mf = 0, vv = 0; for (let i = Math.max(0, n - 19); i <= n; i++) { const b = B[i], r = b.h - b.l; mf += r ? ((b.c - b.l) - (b.h - b.c)) / r * b.v : 0; vv += b.v; }
    const cmf = vv ? mf / vv : 0, k = Math.min(20, n), pc = B[n].c / B[n - k].c - 1, oc = obv[n] - obv[n - k];
    let s = (obv[n] > oe[n] ? 0.5 : -0.5) + (cmf > 0.05 ? 0.5 : cmf < -0.05 ? -0.5 : 0), div = 0;
    if (pc > 0.01 && oc < 0) { div = -1; s -= 0.5; } else if (pc < -0.01 && oc > 0) { div = 1; s += 0.5; }
    return { obv, oe, cmf, pc, oc, div, s: Math.max(-1.5, Math.min(1.5, s)), above: obv[n] > oe[n] };
  }
  function calcADX(B, n = 14) {
    const up = [], dn = [], tr = trueRange(B);
    B.forEach((b, i) => { if (!i) { up.push(0); dn.push(0); return; } const u = b.h - B[i - 1].h, d = B[i - 1].l - b.l; up.push(u > d && u > 0 ? u : 0); dn.push(d > u && d > 0 ? d : 0); });
    const atr = rma(tr, n), pu = rma(up, n), pd = rma(dn, n);
    const pdi = pu.map((v, i) => 100 * v / atr[i]), mdi = pd.map((v, i) => 100 * v / atr[i]);
    const dx = pdi.map((v, i) => { const s = v + mdi[i]; return s ? 100 * Math.abs(v - mdi[i]) / s : 0; });
    const adx = rma(dx, n), i = B.length - 1, a = adx[i], rising = a > adx[i - 3], bull = pdi[i] > mdi[i];
    const s = a >= 25 ? (bull ? 0.75 : -0.75) : a >= 20 && rising ? (bull ? 0.25 : -0.25) : 0;
    return { adx, pdi, mdi, a, rising, bull, s };
  }
  function calcSQZ(B) {
    const c = B.map((b) => b.c), h = B.map((b) => b.h), l = B.map((b) => b.l), m = sma(c, 20), sd = stdev(c, 20), rg = sma(trueRange(B), 20);
    const on = c.map((_, i) => fin(m[i]) && fin(rg[i]) && (m[i] - 2 * sd[i] > m[i] - 1.5 * rg[i]) && (m[i] + 2 * sd[i] < m[i] + 1.5 * rg[i]));
    const src = c.map((v, i) => (i < 19 ? NaN : v - ((hh(h, 20, i) + ll(l, 20, i)) / 2 + m[i]) / 2)), val = linreg(src, 20);
    const i = B.length - 1; let lastOn = -1; for (let j = i; j >= 0; j--) if (on[j]) { lastOn = j; break; }
    let len = 0; for (let j = i; j >= 0 && on[j]; j--) len++;
    const fired = !on[i] && lastOn >= 0 && i - lastOn <= 5, v = val[i], rise = v > val[i - 1];
    const s = on[i] ? 0 : fired ? (v > 0 ? 0.75 : -0.75) : v > 0 ? (rise ? 0.5 : 0.25) : (!rise ? -0.5 : -0.25);
    return { on, val, fired, len, v, rise, s, since: i - lastOn };
  }
  function calcST(B, n = 10, k = 3) {
    const atr = rma(trueRange(B), n), lineU = [], lineD = []; let fu = NaN, fd = NaN, tr = 1; const trend = [];
    B.forEach((b, i) => {
      const hl = (b.h + b.l) / 2, bu = hl - k * atr[i], bd = hl + k * atr[i];
      if (!fin(atr[i])) { trend.push(0); lineU.push(NaN); lineD.push(NaN); return; }
      const pc = i ? B[i - 1].c : b.c;
      fu = fin(fu) && pc > fu ? Math.max(bu, fu) : bu; fd = fin(fd) && pc < fd ? Math.min(bd, fd) : bd;
      if (tr === 1 && b.c < fu) tr = -1; else if (tr === -1 && b.c > fd) tr = 1;
      trend.push(tr); lineU.push(tr === 1 ? fu : NaN); lineD.push(tr === -1 ? fd : NaN);
    });
    const i = B.length - 1; let flip = 0; for (let j = i; j > 0 && trend[j] === trend[i]; j--) flip++;
    return { trend, lineU, lineD, t: trend[i], lv: trend[i] === 1 ? lineU[i] : lineD[i], flip, s: trend[i] === 1 ? 0.75 : -0.75 };
  }
  function ichi(B) {
    const h = B.map((b) => b.h), l = B.map((b) => b.l), mid = (n, i) => (hh(h, n, i) + ll(l, n, i)) / 2;
    const tk = B.map((_, i) => (i >= 8 ? mid(9, i) : NaN)), kj = B.map((_, i) => (i >= 25 ? mid(26, i) : NaN));
    const sa = tk.map((v, i) => (v + kj[i]) / 2), sb = B.map((_, i) => (i >= 51 ? mid(52, i) : NaN)); // plotted 26 bars ahead
    const i = B.length - 1, cA = sa[i - 25], cB = sb[i - 25], top = Math.max(cA, cB), bot = Math.min(cA, cB), p = B[i].c;
    const pos = p > top ? 1 : p < bot ? -1 : 0, tkx = tk[i] > kj[i] ? 1 : tk[i] < kj[i] ? -1 : 0, ch = i >= 26 ? (p > B[i - 26].c ? 1 : -1) : 0;
    const fut = sa[i] > sb[i] ? 1 : -1;
    const s = pos === 1 ? (tkx > 0 ? 1 : 0.5) : pos === -1 ? (tkx < 0 ? -1 : -0.5) : 0;
    return { tk, kj, sa, sb, top, bot, pos, tkx, ch, fut, s };
  }
  function structure(B, w = 5) {
    const piv = []; // confirmed swing points: {i, p, hi}
    for (let i = w; i < B.length - w; i++) {
      let isH = true, isL = true;
      for (let j = i - w; j <= i + w; j++) { if (j === i) continue; if (B[j].h >= B[i].h) isH = false; if (B[j].l <= B[i].l) isL = false; }
      if (isH) piv.push({ i, p: B[i].h, hi: true }); if (isL) piv.push({ i, p: B[i].l, hi: false });
    }
    let lastH = null, lastL = null, trend = 0; const ev = [];
    let pi = 0;
    for (let i = 0; i < B.length; i++) {
      while (pi < piv.length && piv[pi].i + w <= i) { const q = piv[pi++]; if (q.hi) lastH = Object.assign({ broken: false }, q); else lastL = Object.assign({ broken: false }, q); }
      if (lastH && !lastH.broken && B[i].c > lastH.p) { ev.push({ i, up: true, kind: trend === -1 ? 'CHoCH' : 'BOS', p: lastH.p }); trend = 1; lastH.broken = true; }
      if (lastL && !lastL.broken && B[i].c < lastL.p) { ev.push({ i, up: false, kind: trend === 1 ? 'CHoCH' : 'BOS', p: lastL.p }); trend = -1; lastL.broken = true; }
    }
    const last = ev[ev.length - 1], n = B.length - 1;
    const s = !last ? 0 : last.kind === 'CHoCH' && n - last.i <= 10 ? (last.up ? 1 : -1) : trend * 0.75;
    return { ev, trend, last, lastH, lastL, s };
  }

  // ---------- state of the last computation ----------
  let R = {}, wk = { sym: '', at: 0, r: null }, ov = null;
  const panes = {};
  function overlays() {
    if (ov) return ov; const f = F(), c = f.chart, L = (col, w, st) => c.addLineSeries({ color: col, lineWidth: w || 2, lineStyle: st || 0, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    ov = { stU: L('#089981', 2), stD: L('#F23645', 2), tk: L('#2962FF', 1), kj: L('#B71C1C', 1), sa: L('rgba(67,160,71,.9)', 1), sb: L('rgba(244,67,54,.9)', 1), chk: L('rgba(156,39,176,.6)', 1, 2) };
    return ov;
  }
  const ser = (B, a, shift = 0, sec = 0) => { const out = []; const last = B[B.length - 1].t; a.forEach((v, i) => { const j = i + shift, t = j < B.length ? (B[j] || {}).t : last + (j - B.length + 1) * sec; if (t != null) out.push(fin(v) ? { time: t, value: v } : { time: t }); }); return out.filter((x, k, arr) => !k || x.time > arr[k - 1].time); };
  const TFS = { '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400, '1w': 604800 };

  function compute() {
    const f = F(); if (!f) return; const B = f.bars; if (!B || B.length < 80) return;
    R = {};
    try { if (E.obv) R.obv = calcOBV(B); } catch (e) { console.warn('obv', e); }
    try { if (E.adx) R.adx = calcADX(B); } catch (e) { console.warn('adx', e); }
    try { if (E.sqz) R.sqz = calcSQZ(B); } catch (e) { console.warn('sqz', e); }
    try { if (E.st) R.st = calcST(B); } catch (e) { console.warn('st', e); }
    try { if (E.ichi) R.ichi = ichi(B); } catch (e) { console.warn('ichi', e); }
    try { if (E.ms) R.ms = structure(B); } catch (e) { console.warn('ms', e); }
    draw(B);
    if (E.ichi) weekly();
  }
  async function weekly() { // the weekly Ichimoku reading (Moshe asked for it), refreshed every 30 min
    const f = F(), sym = f.S.sym; if (wk.sym === sym && Date.now() - wk.at < 1800e3) return;
    wk = { sym, at: Date.now(), r: wk.sym === sym ? wk.r : null };
    try { const W1 = await f.kl(sym, '1w', '&limit=200'); if (W1.length > 80) { wk.r = ichi(W1); wk.p = W1[W1.length - 1].c; f.readouts(); } } catch (_) { wk.at = 0; }
  }
  function draw(B) {
    const f = F(), o = overlays(), sec = TFS[f.S.tf] || 3600;
    try {
      o.stU.setData(E.st && R.st ? ser(B, R.st.lineU) : []); o.stD.setData(E.st && R.st ? ser(B, R.st.lineD) : []);
      const I = E.ichi && R.ichi;
      o.tk.setData(I ? ser(B, R.ichi.tk) : []); o.kj.setData(I ? ser(B, R.ichi.kj) : []);
      o.sa.setData(I ? ser(B, R.ichi.sa, 25, sec) : []); o.sb.setData(I ? ser(B, R.ichi.sb, 25, sec) : []);
      o.chk.setData(I ? ser(B, B.map((b) => b.c), -25) : []);
    } catch (e) { console.warn('overlays', e); }
    f.applyMarkers();
  }

  // ---------- the cards ----------
  const he = () => F().he(), W = (a, b) => F().W(a, b);
  const IND = [
    ['obv', '📶', () => W('OBV + CMF', 'OBV + CMF'), () => W('זרימת כסף לפי נפח: האם הנפח נכנס בימי עלייה או בימי ירידה.', 'Volume flow: is volume coming in on up candles or down candles?'), true],
    ['adx', '🧭', () => W('ADX / DMI', 'ADX / DMI'), () => W('כמה חזקה המגמה (ADX) ומי מוביל אותה: הקונים (+DI) או המוכרים (−DI).', 'How strong the trend is (ADX) and who leads it: buyers (+DI) or sellers (−DI).'), true],
    ['sqz', '🗜', () => W('סחיטה (TTM Squeeze)', 'TTM Squeeze'), () => W('האם התנודתיות נדחסת לפני תנועה גדולה, ולאיזה כיוון המומנטום.', 'Is volatility compressing before a big move, and which way the momentum points.'), true],
    ['st', '🟩', () => W('Supertrend', 'Supertrend'), () => W('קו מגמה וסטופ נגרר על הגרף: ירוק מתחת למחיר = מגמת עלייה, אדום מעליו = מגמת ירידה.', 'A trend line and trailing stop on the chart: green below price = uptrend, red above = downtrend.'), false],
    ['ichi', '☁', () => W('איצ\'ימוקו', 'Ichimoku'), () => W('ענן, קווי טנקן וקיג\'ון על הגרף, וגם קריאה של הגרף השבועי.', 'Cloud, Tenkan and Kijun on the chart, plus a weekly reading.'), false],
    ['ms', '🏗', () => W('מבנה שוק (BOS / CHoCH)', 'Market structure (BOS / CHoCH)'), () => W('שיאים ושפלים: שבירת מבנה בכיוון המגמה (BOS) או שינוי אופי נגדה (CHoCH), מסומנים על הנרות.', 'Swings: a break of structure with the trend (BOS) or a change of character against it (CHoCH), marked on the candles.'), false],
  ];
  function text(k, p) { // [score, one-line meaning, levels[], numbers html]
    const f = F(), P = f.fmtP, L = f.ltr, r = R[k]; if (!r) return null; const n = f.bars.length - 1;
    if (k === 'obv') {
      const t = (r.above ? W('ה-OBV מעל הממוצע שלו (20): הנפח נכנס בנרות עולים — הקונים מצטברים.', 'OBV is above its 20 EMA: volume comes in on up candles — buyers accumulate.') : W('ה-OBV מתחת לממוצע שלו (20): הנפח נכנס בנרות יורדים — המוכרים מפזרים.', 'OBV is below its 20 EMA: volume comes in on down candles — sellers distribute.'))
        + ' ' + (r.cmf > 0.05 ? W(`CMF ${r.cmf.toFixed(2)}: הנרות נסגרים קרוב לשיא שלהם בנפח גבוה — לחץ קנייה.`, `CMF ${r.cmf.toFixed(2)}: candles close near their highs on volume — buying pressure.`) : r.cmf < -0.05 ? W(`CMF ${r.cmf.toFixed(2)}: הנרות נסגרים קרוב לשפל שלהם בנפח גבוה — לחץ מכירה.`, `CMF ${r.cmf.toFixed(2)}: candles close near their lows on volume — selling pressure.`) : W(`CMF ${r.cmf.toFixed(2)}: ניטרלי.`, `CMF ${r.cmf.toFixed(2)}: neutral.`))
        + (r.div < 0 ? W(' ⚠ סטייה דובית: המחיר עלה ב-20 הנרות האחרונים אבל ה-OBV ירד — העלייה בלי נפח אמיתי.', ' ⚠ Bearish divergence: price rose over 20 candles but OBV fell — the rise lacks real volume.') : r.div > 0 ? W(' ✅ סטייה שורית: המחיר ירד אבל ה-OBV עלה — מישהו קונה בירידות (צבירה לפי וויקוף).', ' ✅ Bullish divergence: price fell but OBV rose — someone buys the dips (Wyckoff accumulation).') : '');
      return [r.s, t, [], `<p>OBV ${L(f.fmtV(r.obv[n]))} · ${W('ממוצע 20', '20 EMA')} ${L(f.fmtV(r.oe[n]))} · CMF(20) <b>${L(r.cmf.toFixed(3))}</b> · ${W('20 נרות: מחיר', '20 candles: price')} ${L(f.pct(r.pc * 100))}, OBV ${L((r.oc >= 0 ? '+' : '') + f.fmtV(r.oc))}</p>`];
    }
    if (k === 'adx') {
      const t = r.a >= 25 ? W(`ADX ${r.a.toFixed(0)}: יש מגמה חזקה, ו${r.bull ? 'הקונים' : 'המוכרים'} מובילים (${r.bull ? '+DI מעל −DI' : '−DI מעל +DI'}). ${r.rising ? 'המגמה מתחזקת.' : 'המגמה מאבדת כוח (ADX יורד) — לרוב לפני דשדוש או תיקון.'}`, `ADX ${r.a.toFixed(0)}: a strong trend, led by ${r.bull ? 'buyers' : 'sellers'}. ${r.rising ? 'It is strengthening.' : 'It is losing force (ADX falling).'}`)
        : r.a >= 20 ? W(`ADX ${r.a.toFixed(0)}: מגמה ${r.rising ? 'מתחילה להיווצר' : 'חלשה'}, ${r.bull ? 'לטובת הקונים' : 'לטובת המוכרים'}.`, `ADX ${r.a.toFixed(0)}: a trend ${r.rising ? 'is forming' : 'is weak'}, favouring ${r.bull ? 'buyers' : 'sellers'}.`)
          : W(`ADX ${r.a.toFixed(0)}: אין מגמה — השוק בדשדוש. כאן עובדים לפי קצוות הטווח (פרופיל נפח, וויקוף), לא לפי פריצות.`, `ADX ${r.a.toFixed(0)}: no trend — the market is ranging. Trade the range edges, not breakouts.`);
      return [r.s, t, [], `<p>ADX(14) <b>${L(r.a.toFixed(1))}</b> · +DI ${L(r.pdi[n].toFixed(1))} · −DI ${L(r.mdi[n].toFixed(1))} · ${W('מעל 25 = מגמה, מתחת ל-20 = דשדוש', 'above 25 = trend, below 20 = range')}</p>`];
    }
    if (k === 'sqz') {
      const t = R.sqz.on[n] ? W(`הסחיטה פעילה כבר ${r.len} נרות: רצועות בולינגר בתוך ערוץ קלטנר — התנודתיות נדחסת, ולרוב אחרי זה באה תנועה חדה. המומנטום כרגע ${r.v > 0 ? 'חיובי' : 'שלילי'}, אבל הכיוון נקבע ברגע השחרור.`, `The squeeze has been on for ${r.len} candles: volatility is compressing; a sharp move usually follows. Momentum is ${r.v > 0 ? 'positive' : 'negative'} for now.`)
        : r.fired ? W(`הסחיטה השתחררה לפני ${r.since} נרות, והמומנטום ${r.v > 0 ? 'חיובי — שחרור כלפי מעלה' : 'שלילי — שחרור כלפי מטה'}. זה האות הקלאסי של השיטה.`, `The squeeze fired ${r.since} candles ago with ${r.v > 0 ? 'positive momentum — an upside release' : 'negative momentum — a downside release'}. This is the classic signal.`)
          : W(`אין סחיטה. המומנטום ${r.v > 0 ? 'חיובי' : 'שלילי'} ו${r.rise ? 'עולה' : 'יורד'}${(r.v > 0) !== r.rise ? ' — התנועה מאבדת כוח' : ''}.`, `No squeeze. Momentum is ${r.v > 0 ? 'positive' : 'negative'} and ${r.rise ? 'rising' : 'falling'}.`);
      return [r.s, t, [], `<p>${W('מומנטום', 'Momentum')} ${L(f.fmtP(r.v).replace('$', ''))} · ${W('סחיטה', 'Squeeze')}: <b>${R.sqz.on[n] ? W('פעילה', 'on') : W('כבויה', 'off')}</b></p>`];
    }
    if (k === 'st') {
      const t = r.t === 1 ? W(`מגמת עלייה: המחיר מעל קו ה-Supertrend (${P(r.lv)}). הקו משמש סטופ נגרר — סגירה מתחתיו תהפוך את המגמה. הכיוון נמשך כבר ${r.flip} נרות.`, `Uptrend: price is above the Supertrend line (${P(r.lv)}); a close below it flips the trend. ${r.flip} candles so far.`)
        : W(`מגמת ירידה: המחיר מתחת לקו ה-Supertrend (${P(r.lv)}). סגירה מעליו תהפוך את המגמה. הכיוון נמשך כבר ${r.flip} נרות.`, `Downtrend: price is below the Supertrend line (${P(r.lv)}); a close above it flips the trend. ${r.flip} candles so far.`);
      return [r.s, t, [[r.lv, 'Supertrend']], `<p>Supertrend(10, 3) <b>${L(P(r.lv))}</b> · ${W('מרחק', 'distance')} ${L(f.pct((p / r.lv - 1) * 100))}</p>`];
    }
    if (k === 'ichi') {
      const pos = r.pos === 1 ? W('מעל הענן', 'above the cloud') : r.pos === -1 ? W('מתחת לענן', 'below the cloud') : W('בתוך הענן', 'inside the cloud');
      let t = W(`המחיר ${pos} (${P(r.bot)}–${P(r.top)}), טנקן ${r.tkx > 0 ? 'מעל' : 'מתחת ל'}קיג'ון, והקו המאחר (Chikou) ${r.ch > 0 ? 'מעל' : 'מתחת ל'}מחיר של לפני 26 נרות. הענן העתידי ${r.fut > 0 ? 'ירוק (תומך בעלייה)' : 'אדום (תומך בירידה)'}.`, `Price is ${pos}, Tenkan ${r.tkx > 0 ? 'above' : 'below'} Kijun, Chikou ${r.ch > 0 ? 'above' : 'below'} price 26 bars ago; the future cloud is ${r.fut > 0 ? 'green' : 'red'}.`);
      let s = r.s;
      if (wk.r) { const w = wk.r; t += ' ' + W(`<b>בגרף השבועי:</b> המחיר ${w.pos === 1 ? 'מעל הענן — מגמה ארוכה עולה' : w.pos === -1 ? 'מתחת לענן — מגמה ארוכה יורדת' : 'בתוך הענן — אין מגמה ארוכה'} (${P(w.bot)}–${P(w.top)}).`, `<b>Weekly:</b> price is ${w.pos === 1 ? 'above' : w.pos === -1 ? 'below' : 'inside'} the cloud.`); s = Math.max(-1.5, Math.min(1.5, s + w.pos * 0.5)); }
      return [s, t, [[r.top, W('ראש הענן', 'cloud top')], [r.bot, W('תחתית הענן', 'cloud bottom')], [r.kj[n], W('קיג\'ון', 'Kijun')]], `<p>${W('טנקן', 'Tenkan')} ${L(P(r.tk[n]))} · ${W('קיג\'ון', 'Kijun')} ${L(P(r.kj[n]))} · ${W('ענן', 'Cloud')} ${L(P(r.bot) + '–' + P(r.top))}</p>`];
    }
    if (k === 'ms') {
      const e = r.last, ago = e ? n - e.i : 0;
      const t = !e ? W('אין עדיין שבירת מבנה בטווח הנתונים.', 'No structure break in the data yet.')
        : (e.kind === 'CHoCH' ? W(`<b>CHoCH ${e.up ? 'לעלייה' : 'לירידה'}</b> לפני ${ago} נרות: המחיר ${e.up ? 'שבר את השיא האחרון' : 'שבר את השפל האחרון'} (${P(e.p)}) נגד המגמה הקודמת — שינוי אופי, הסימן הראשון להיפוך.`, `<b>CHoCH ${e.up ? 'up' : 'down'}</b> ${ago} candles ago: price broke the last swing ${e.up ? 'high' : 'low'} (${P(e.p)}) against the prior trend — the first sign of a reversal.`)
          : W(`<b>BOS ${e.up ? 'לעלייה' : 'לירידה'}</b> לפני ${ago} נרות: שבירה של ${e.up ? 'השיא' : 'השפל'} (${P(e.p)}) בכיוון המגמה — המגמה ${e.up ? 'העולה' : 'היורדת'} נמשכת.`, `<b>BOS ${e.up ? 'up' : 'down'}</b> ${ago} candles ago: the swing ${e.up ? 'high' : 'low'} (${P(e.p)}) broke with the trend — the ${e.up ? 'up' : 'down'}trend continues.`))
        + ' ' + W(`המבנה עכשיו: ${r.trend > 0 ? 'שיאים ושפלים עולים' : r.trend < 0 ? 'שיאים ושפלים יורדים' : 'לא מוגדר'}.`, `Structure now: ${r.trend > 0 ? 'higher highs and lows' : r.trend < 0 ? 'lower highs and lows' : 'undefined'}.`)
        + (r.lastH && r.lastL ? W(` השיא הקובע ${P(r.lastH.p)}, השפל הקובע ${P(r.lastL.p)}.`, ` Key high ${P(r.lastH.p)}, key low ${P(r.lastL.p)}.`) : '');
      const lv = []; if (r.lastH) lv.push([r.lastH.p, W('שיא מבנה', 'swing high')]); if (r.lastL) lv.push([r.lastL.p, W('שפל מבנה', 'swing low')]);
      return [r.s, t, lv, `<p>${W('אירועים אחרונים: ', 'Recent events: ')}${r.ev.slice(-5).map((x) => (x.up ? '▲ ' : '▼ ') + x.kind + ' ' + L(P(x.p))).join(' · ') || '—'}</p>`];
    }
    return null;
  }
  const HELP = {
    obv: ['<p><b>OBV (On-Balance Volume, ג\'ו גרנוויל, 1963):</b> מצטבר של נפח: בנר שנסגר גבוה מהקודם מוסיפים את כל הנפח שלו, בנר שנסגר נמוך מורידים. הרעיון: "הנפח מקדים את המחיר" — כסף גדול נכנס לפני שהמחיר זז.</p><p><b>CMF (Chaikin Money Flow, 20):</b> לכל נר בודקים איפה הוא נסגר בתוך הטווח שלו (קרוב לשיא = לחץ קנייה, קרוב לשפל = לחץ מכירה), מכפילים בנפח ומחלקים בסך הנפח. מעל +0.05 = כסף נכנס, מתחת ל-0.05− = כסף יוצא.</p><ul><li><b>איך קוראים:</b> OBV עולה עם המחיר = מגמה בריאה. OBV שטוח או יורד כשהמחיר עולה = <b>סטייה דובית</b>, עלייה בלי תמיכה. OBV עולה כשהמחיר יורד או מדשדש = <b>צבירה</b> — בדיוק מה שוויקוף מחפש בשלב B ו-C.</li><li><b>עם וויקוף:</b> Spring עם OBV שלא יורד לשפל חדש = Spring איכותי. UT עם OBV שלא עולה לשיא חדש = חלוקה.</li><li><b>מגבלה:</b> OBV סופר את כל הנפח של הנר לצד אחד; CVD (למעלה) מדויק יותר כי הוא סופר קונים ומוכרים בפועל. כששניהם מסכימים — האות חזק.</li></ul>', '<p>OBV adds a candle\'s volume on up closes and subtracts it on down closes; CMF measures where candles close inside their range, weighted by volume. Rising OBV with price = healthy; divergence = warning or accumulation.</p>'],
    adx: ['<p><b>ADX / DMI (וולס ויילדר, 1978):</b> +DI מודד כמה המחיר דוחף לשיאים חדשים, −DI כמה הוא דוחף לשפלים חדשים (שניהם ביחס לטווח הממוצע, ATR). ה-ADX הוא הממוצע של ההפרש ביניהם — <b>כמה חזקה המגמה, בלי קשר לכיוון</b>.</p><ul><li><b>מתחת ל-20:</b> אין מגמה, השוק בטווח. פריצות נכשלות לעיתים קרובות; עובדים לפי קצוות הטווח.</li><li><b>20–25:</b> מגמה מתחילה, במיוחד כשה-ADX עולה.</li><li><b>מעל 25:</b> מגמה אמיתית. הכיוון לפי מי מעל: +DI (קונים) או −DI (מוכרים). מעל 40 — מגמה חזקה מאוד ולעיתים מתוחה.</li><li><b>ADX שמתחיל לרדת מרמה גבוהה</b> = המגמה מתעייפת, לרוב לפני דשדוש או תיקון (אצל וויקוף: סוף שלב E ותחילת טווח חדש).</li><li><b>שימוש נכון:</b> ADX הוא "מסנן": הוא אומר אם להשתמש בכלי מגמה (Supertrend, BOS) או בכלי טווח (פרופיל נפח, VWAP).</li></ul>', '<p>ADX measures trend strength (not direction): below 20 = range, above 25 = trend; +DI vs −DI shows who leads. Use it as a filter for trend vs range tools.</p>'],
    sqz: ['<p><b>TTM Squeeze (ג\'ון קרטר; הגרסה הפופולרית ב-TradingView של LazyBear):</b> כשרצועות בולינגר (סטיית תקן) נכנסות <b>לתוך</b> ערוץ קלטנר (טווח ממוצע), התנודתיות נמוכה בצורה חריגה — "קפיץ נדחס". הסחיטה פעילה כל עוד זה נמשך. כשהרצועות יוצאות החוצה — הסחיטה "יורה".</p><p><b>ההיסטוגרמה:</b> מומנטום — המרחק של המחיר מאמצע הטווח של 20 הנרות האחרונים, מוחלק ברגרסיה. מעל 0 = מומנטום עולה, מתחת = יורד; צבע בהיר = מתחזק, כהה = נחלש.</p><ul><li><b>האות:</b> סחיטה ארוכה ואחריה שחרור, כשהמומנטום באותו כיוון. ככל שהסחיטה ארוכה יותר, התנועה אחריה לרוב גדולה יותר.</li><li><b>עם וויקוף:</b> סחיטה בסוף שלב B או אחרי Test = הטווח "מוכן". השחרור הוא לרוב ה-SOS או ה-SOW.</li><li><b>מגבלה:</b> הסחיטה אומרת <b>שתהיה</b> תנועה, לא לאן. הכיוון — מהמומנטום, מה-CVD ומהמבנה.</li></ul>', '<p>The squeeze is on when Bollinger Bands sit inside the Keltner Channel (unusually low volatility); its release, with momentum direction, often starts a sharp move. It tells you a move is coming, not its direction.</p>'],
    st: ['<p><b>Supertrend (10, 3, אוליבייה סבאן):</b> קו שנמצא 3 פעמים הטווח הממוצע (ATR של 10 נרות) מתחת לאמצע הנר במגמת עלייה, או מעליו במגמת ירידה. הקו זז רק בכיוון המגמה — כמו <b>סטופ נגרר</b>. סגירה מעבר לקו הופכת את המגמה.</p><ul><li><b>ירוק מתחת למחיר:</b> מגמת עלייה; הקו הוא הסטופ ל"לונג".</li><li><b>אדום מעל המחיר:</b> מגמת ירידה; הקו הוא הסטופ ל"שורט".</li><li><b>מתי עובד:</b> במגמות (ADX מעל 25). בדשדוש הוא מתהפך הלוך-חזור ומייצר אותות שווא — לכן כדאי לבדוק את ה-ADX לפניו.</li><li><b>עם וויקוף:</b> היפוך של Supertrend אחרי Spring/SOS הוא אישור מאוחר; הקו עצמו טוב לניהול הסטופ בשלבים D–E.</li></ul>', '<p>A line 3×ATR(10) from the candle midpoint that only moves with the trend — a trailing stop. Green below price = uptrend; red above = downtrend. Works in trends, whipsaws in ranges.</p>'],
    ichi: ['<p><b>איצ\'ימוקו קינקו היו (גואיצ\'י הוסודה):</b> מערכת שלמה בגרף אחד:</p><ul><li><b>טנקן (כחול):</b> אמצע הטווח של 9 נרות — מגמה קצרה.</li><li><b>קיג\'ון (חום):</b> אמצע הטווח של 26 נרות — שיווי המשקל; תמיכה/התנגדות חזקה.</li><li><b>הענן (Senkou A ירוק ו-B אדום):</b> מוזז 26 נרות קדימה. מעל הענן = מגמה עולה, מתחת = יורדת, בתוכו = אין מגמה. ענן עבה = תמיכה/התנגדות חזקה.</li><li><b>Chikou (סגול מקווקו):</b> המחיר מוזז 26 נרות אחורה — אישור: מעל המחיר של אז = חוזק.</li></ul><p><b>האות החזק:</b> מחיר מעל הענן + טנקן מעל קיג\'ון + Chikou מעל המחיר + ענן עתידי ירוק (והפוך לירידה). <b>הגרף השבועי</b> של איצ\'ימוקו הוא אחד הכלים המקובלים לזהות את המגמה הגדולה בביטקוין: מעל הענן השבועי = שוק שורי, מתחת = שוק דובי.</p>', '<p>Tenkan (9), Kijun (26), a cloud shifted 26 bars ahead and the lagging Chikou. Above the cloud with Tenkan over Kijun = uptrend. The weekly cloud is a common big-trend filter for bitcoin.</p>'],
    ms: ['<p><b>מבנה שוק:</b> הבסיס של כל ניתוח מחיר (ודאו, וויקוף, ICT/SMC). שיא מבנה = נר שהשיא שלו גבוה מ-5 הנרות שלפניו ו-5 שאחריו; שפל מבנה — באותו אופן.</p><ul><li><b>BOS (Break of Structure):</b> סגירה מעל שיא המבנה האחרון במגמת עלייה (או מתחת לשפל במגמת ירידה) — המגמה <b>ממשיכה</b>.</li><li><b>CHoCH (Change of Character):</b> סגירה מעבר לשיא/שפל <b>נגד</b> המגמה הקודמת — הסימן הראשון שהמגמה מתהפכת. זה בדיוק ה-SOS (אחרי צבירה) או ה-SOW (אחרי חלוקה) של וויקוף.</li><li><b>השיא והשפל הקובעים:</b> כל עוד הם לא נשברים, המבנה בתוקף. הם מופיעים ברמות של המסקנה הסופית.</li><li><b>מגבלה:</b> שבירה עם פתיל בלבד לא נחשבת (רק סגירה). בטווחים צרים יש הרבה אותות קטנים — עדיף לקרוא אותם בגרף 4 שעות ויומי.</li></ul>', '<p>Swing highs/lows (5 candles each side). BOS = a close beyond the last swing with the trend (continuation); CHoCH = against it (first sign of reversal, Wyckoff\'s SOS / SOW).</p>'],
  };
  function pane(k, host) {
    const f = F(); if (panes[k]) return panes[k];
    const ch = window.LightweightCharts.createChart(host, Object.assign(f.base(160), { localization: { priceFormatter: (x) => (Math.abs(x) >= 1000 ? f.fmtV(x) : x.toFixed(2)) } }));
    const P = { ch };
    if (k === 'obv') { P.a = ch.addLineSeries({ color: '#2962FF', lineWidth: 2, priceLineVisible: false }); P.b = ch.addLineSeries({ color: '#FF6D00', lineWidth: 1, priceLineVisible: false, lastValueVisible: false }); }
    if (k === 'adx') { P.a = ch.addLineSeries({ color: '#131722', lineWidth: 2, priceLineVisible: false }); P.b = ch.addLineSeries({ color: '#089981', lineWidth: 1, priceLineVisible: false }); P.c = ch.addLineSeries({ color: '#F23645', lineWidth: 1, priceLineVisible: false }); P.a.createPriceLine({ price: 25, color: '#9598a1', lineWidth: 1, lineStyle: 2, axisLabelVisible: false }); P.a.createPriceLine({ price: 20, color: '#c9cfdc', lineWidth: 1, lineStyle: 2, axisLabelVisible: false }); }
    if (k === 'sqz') { P.a = ch.addHistogramSeries({ priceLineVisible: false }); }
    f.link(ch); new ResizeObserver(() => ch.applyOptions({ width: host.clientWidth })).observe(host);
    panes[k] = P; return P;
  }
  function fillPane(k, host) {
    const f = F(), B = f.bars, P = pane(k, host), r = R[k]; if (!r) return;
    const s = (a) => ser(B, a);
    if (k === 'obv') { P.a.setData(s(r.obv)); P.b.setData(s(r.oe)); }
    if (k === 'adx') { P.a.setData(s(r.adx)); P.b.setData(s(r.pdi)); P.c.setData(s(r.mdi)); }
    if (k === 'sqz') {
      P.a.setData(B.map((b, i) => { const v = r.val[i]; if (!fin(v)) return { time: b.t }; const up = v > (r.val[i - 1] || 0); return { time: b.t, value: v, color: v >= 0 ? (up ? '#00E676' : '#1B5E20') : (up ? '#B71C1C' : '#FF5252') }; }));
      const m = []; for (let i = Math.max(0, B.length - 400); i < B.length; i++) if (r.on[i]) m.push({ time: B[i].t, position: 'inBar', color: '#131722', shape: 'circle', size: 0.4 });
      try { P.a.setMarkers(m); } catch (_) { /* ignore */ }
    }
  }

  window.FlowExt = {
    buttons(B2, btn, rerender) {
      IND.forEach(([k, ic, nm, tip]) => B2.append(btn(ic + ' ' + nm(), E[k], '', [nm(), tip()], () => { E[k] = !E[k]; saveE(); compute(); rerender(); })));
    },
    tools(p) {
      const out = []; IND.forEach(([k, ic, nm]) => { if (!E[k] || !R[k]) return; const t = text(k, p); if (t) out.push([ic, nm(), t[0], t[1], k, t[2]]); }); return out;
    },
    markers() {
      if (!E.ms || !R.ms) return []; const f = F(), B = f.bars;
      return R.ms.ev.slice(-10).filter((e) => B[e.i]).map((e) => ({ time: B[e.i].t, position: e.up ? 'belowBar' : 'aboveBar', color: e.kind === 'CHoCH' ? '#E040FB' : (e.up ? '#089981' : '#F23645'), shape: e.up ? 'arrowUp' : 'arrowDown', text: e.kind }));
    },
    cards(VT, dirOf) {
      const f = F(); if (!f) return; let host = document.getElementById('fl-ext');
      if (!host) { host = f.el('div', '', ''); host.id = 'fl-ext'; const after = document.getElementById('ind-cvd'); after.parentNode.insertBefore(host, after.nextSibling); }
      IND.forEach(([k, ic, nm]) => {
        let sec = document.getElementById('ind-' + k);
        if (!sec) {
          sec = f.el('section', 'fl-card fl-ind'); sec.id = 'ind-' + k;
          sec.innerHTML = `<h2 class="fl-ind-h" id="ind-${k}-h"></h2><div id="ind-${k}-now"></div>` + (['obv', 'adx', 'sqz'].includes(k) ? `<div class="fl-charts"><div class="fl-ext-pane" id="ind-${k}-pane"></div></div>` : '') + `<details class="explain"><summary id="ind-${k}-sum"></summary><div id="ind-${k}-help"></div></details>`;
          host.append(sec);
        }
        sec.hidden = !E[k] || !R[k]; if (sec.hidden) return;
        const t = VT && VT.tools.find((x) => x[4] === k), d = dirOf(t ? t[2] : 0), tx = text(k, f.bars[f.bars.length - 1].c);
        document.getElementById('ind-' + k + '-h').innerHTML = ic + ' ' + nm() + W(' בגרף ', ' on the ') + (VT ? VT.tfName : '') + W(' של ', ' chart of ') + f.S.sym + ': <span class="fl-ind-d ' + d[1] + '">' + d[2] + ' ' + d[0] + '</span>';
        document.getElementById('ind-' + k + '-now').innerHTML = tx ? '<p class="fl-ind-s ' + d[1] + '"><b>' + W('מה הוא אומר עכשיו: ', 'What it says now: ') + '</b>' + tx[1] + '</p><div class="fl-r">' + tx[3] + '</div>' : '';
        document.getElementById('ind-' + k + '-sum').textContent = '📖 ' + W('מה זה ', 'What is ') + nm() + W(' ואיך קוראים אותו', ' and how to read it');
        document.getElementById('ind-' + k + '-help').innerHTML = HELP[k][he() ? 0 : 1];
        const ph = document.getElementById('ind-' + k + '-pane'); if (ph) fillPane(k, ph);
      });
    },
  };
  window.addEventListener('flowdata', compute);
})();
