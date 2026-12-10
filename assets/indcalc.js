/* indcalc.js — shared formulas of the extra TradingView-style indicators (2026-12-10): OBV + CMF, ADX / DMI, TTM Squeeze,
 * Supertrend, Ichimoku, market structure (BOS / CHoCH). Used by flowind.js (flow.html) and snapshot.js (snapshot, daily and
 * weekly summaries). Pure functions on candles {t, o, h, l, c, v}. Python twin for the back-test: tools/backtest_ind.py.
 */
(function () {
  'use strict';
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

  window.IndCalc = { calcOBV, calcADX, calcSQZ, calcST, ichi, structure };
})();
