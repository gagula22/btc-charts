/* liqheat.js — Liquidation heatmap (model estimate), CoinAnk-style, from free Binance USDⓈ-M futures data.
 *
 * Model (same family as CoinAnk / Coinglass "model 1"):
 *  - every candle, new positions = increase in open interest (USD) during the candle; where Binance has no OI history
 *    (older than 30 days) 10% of the candle's quote volume is used instead;
 *  - half long, half short, spread over leverage tiers 10x/25x/50x/100x (30/25/25/20%);
 *  - liquidation price ≈ entry × (1 ∓ 1/leverage + maintenance margin 0.5%), entry = typical price of the candle;
 *  - a level stays on the map until a later candle trades through it (it is "liquidated"), then it disappears.
 * Ranges: 4h (1m candles, added 2026-12-08 at Moshe's request), 12h, 1d, 3d, 1w, 2w, 1M, 3M, 6M. Auto-refresh every 60 s.
 * The newest (still open) candle uses Binance's CURRENT open interest, so the map moves in real time.
 */
(function () {
  'use strict';
  const F = 'https://fapi.binance.com';
  const RANGES_ALL = [['1Y', '1d', 365], ['1d', '15m', 96], ['1w', '1h', 168], ['1M', '4h', 180], ['3M', '12h', 180], ['6M', '1d', 180]];
  const RANGES = [
    ['4h', '1m', 240], ['12h', '5m', 144], ['1d', '15m', 96], ['3d', '30m', 144], ['1w', '1h', 168],
    ['2w', '2h', 168], ['1M', '4h', 180], ['3M', '12h', 180], ['6M', '1d', 180]
  ];
  const OI_PERIOD = { '1m': '5m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1h', '2h': '2h', '4h': '4h', '12h': '12h', '1d': '1d' };
  const MS = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '2h': 72e5, '4h': 144e5, '12h': 432e5, '1d': 864e5 };
  const LEV = [[10, 0.30], [25, 0.25], [50, 0.25], [100, 0.20]];
  const MMR = 0.005, BINS = 160;
  const T = {
    he: { sym: 'מטבע', range: 'טווח', auto: 'עדכון אוטומטי', next: 'בעוד {n} שנ׳', upd: 'עודכן', price: 'מחיר', intensity: 'עוצמת חיסולים משוערת',
      note: 'הערכת מודל, לא חיסולים שקרו בפועל ולא פקודות בספר. מבוסס על Open Interest ונרות של Binance Futures (שינוי ה-OI בכל נר, מינוף 10x–100x). מעבר ל-30 יום (3M, 6M) משמש נפח המסחר במקום OI. הנר האחרון (הפתוח) מחושב לפי ה-OI הנוכחי, ולכן המפה מתעדכנת בזמן אמת.',
      src: 'מקור ההשראה: CoinAnk · ', fail: 'לא ניתן לטעון נתונים מ-Binance כרגע', loading: 'טוען…',
      up: 'מעל המחיר', dn: 'מתחת למחיר', top: 'אזורי החיסול החזקים כעת', dist: 'מרחק' },
    en: { sym: 'Pair', range: 'Range', auto: 'Auto update', next: 'in {n}s', upd: 'Updated', price: 'Price', intensity: 'Estimated liquidation intensity',
      note: 'Model estimate, not realized liquidations or resting orders. Built from Binance Futures open interest and candles (OI change per candle, 10x–100x leverage). Beyond 30 days (3M, 6M) trading volume replaces OI. The last (open) candle uses the current OI, so the map updates in real time.',
      src: 'Inspired by: CoinAnk · ', fail: 'Could not load data from Binance right now', loading: 'Loading…',
      up: 'above price', dn: 'below price', top: 'Strongest liquidation zones now', dist: 'distance' }
  };
  let timer = null, tick = null;

  async function getJSON(u) { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); }
  const fmtUsd = (v) => (v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? '$' + (v / 1e6).toFixed(1) + 'M' : '$' + Math.round(v / 1e3) + 'K');
  const fmtP = (v) => (v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : v >= 1 ? v.toFixed(3) : v.toPrecision(4));

  async function load(sym, rangeKey) {
    const [, iv, n] = RANGES.find((r) => r[0] === rangeKey) || RANGES_ALL.find((r) => r[0] === rangeKey);
    const per = OI_PERIOD[iv], ivMs = MS[iv], pMs = MS[per];
    const [kl, oi, cur] = await Promise.all([
      getJSON(F + '/fapi/v1/klines?symbol=' + sym + '&interval=' + iv + '&limit=' + n),
      getJSON(F + '/futures/data/openInterestHist?symbol=' + sym + '&period=' + per + '&limit=' + Math.min(500, Math.ceil(n * ivMs / pMs) + 2)).catch(() => []),
      getJSON(F + '/fapi/v1/openInterest?symbol=' + sym).catch(() => null)]);
    const c = kl.map((k) => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], qv: +k[7], newPos: null }));
    const now = Date.now(), last = c[c.length - 1];
    // OI snapshots (USD), plus the current OI so the open candle counts too (real time)
    const pts = oi.map((x) => ({ ts: +x.timestamp, v: +x.sumOpenInterestValue })).filter((x) => isFinite(x.v)).sort((p, q) => p.ts - q.ts);
    if (cur && +cur.openInterest > 0 && (!pts.length || now > pts[pts.length - 1].ts)) pts.push({ ts: now, v: +cur.openInterest * last.c });
    // each OI rise between two snapshots is shared by the candles that closed in that interval, by their trading volume
    const close = (x) => Math.min(x.t + ivMs, now);
    let j = 0;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], d = Math.max(0, b.v - a.v), grp = [];
      while (j < c.length && close(c[j]) <= a.ts) j++;
      for (let i = j; i < c.length && close(c[i]) <= b.ts; i++) grp.push(c[i]);
      const vol = grp.reduce((s0, x) => s0 + x.qv, 0);
      grp.forEach((x) => { x.newPos = (x.newPos || 0) + (vol > 0 ? d * x.qv / vol : d / grp.length); });
    }
    // candles older than Binance's 30-day OI history (3M, 6M): their volume × the OI-to-volume ratio of the candles that do have OI,
    // so old and new levels are on the same scale (a flat 10% of volume made old levels ~10× too strong); 10% only if no OI at all
    const has = c.filter((x) => x.newPos != null), qa = has.reduce((s0, x) => s0 + x.qv, 0), na = has.reduce((s0, x) => s0 + x.newPos, 0);
    const k = has.length >= 5 && qa > 0 ? na / qa : 0.1;
    c.forEach((x) => { if (x.newPos == null) x.newPos = x.qv * k; });
    return c;
  }

  // Bybit USDT perpetual, same shape as load() (Moshe 2026-12-10: the liquidation map shows Binance + Bybit + OKX like Coinglass).
  // Bybit answers the browser with CORS; its OI history goes back far, 200 points per page.
  const BYK = { '1m': '1', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '2h': '120', '4h': '240', '12h': '720', '1d': 'D' };
  const BYOI = { '1m': '5min', '5m': '5min', '15m': '15min', '30m': '30min', '1h': '1h', '2h': '1h', '4h': '4h', '12h': '4h', '1d': '1d' };
  async function loadBybit(sym, rangeKey) {
    const [, iv, n] = RANGES_ALL.find((r) => r[0] === rangeKey), ivMs = MS[iv], B = 'https://api.bybit.com/v5/market/';
    const kj = await getJSON(B + 'kline?category=linear&symbol=' + sym + '&interval=' + BYK[iv] + '&limit=' + Math.min(1000, n));
    const c = (kj.result.list || []).map((k) => ({ t: +k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], qv: +k[6], newPos: null })).sort((a, b) => a.t - b.t);
    const per = BYOI[iv], from = c[0].t; let pts = [], cur = '';
    for (let page = 0; page < 6; page++) {
      const j = await getJSON(B + 'open-interest?category=linear&symbol=' + sym + '&intervalTime=' + per + '&limit=200' + (cur ? '&cursor=' + encodeURIComponent(cur) : '')).catch(() => null);
      if (!j || !j.result) break;
      const L = j.result.list || []; pts = pts.concat(L.map((x) => ({ ts: +x.timestamp, v: +(x.singleOpenInterest || x.openInterest) })));
      cur = j.result.nextPageCursor; if (!cur || !L.length || +L[L.length - 1].timestamp <= from) break;
    }
    const px = (ts) => { const k = c.find((x) => x.t + ivMs > ts) || c[c.length - 1]; return k.c; };
    pts = pts.filter((x) => isFinite(x.v)).map((x) => ({ ts: x.ts, v: x.v * px(x.ts) })).sort((p, q) => p.ts - q.ts);
    const now = Date.now(), close = (x) => Math.min(x.t + ivMs, now); let j0 = 0;
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], d = Math.max(0, b.v - a.v), grp = [];
      while (j0 < c.length && close(c[j0]) <= a.ts) j0++;
      for (let i = j0; i < c.length && close(c[i]) <= b.ts; i++) grp.push(c[i]);
      const vol = grp.reduce((s0, x) => s0 + x.qv, 0);
      grp.forEach((x) => { x.newPos = (x.newPos || 0) + (vol > 0 ? d * x.qv / vol : d / grp.length); });
    }
    const has = c.filter((x) => x.newPos != null), qa = has.reduce((s0, x) => s0 + x.qv, 0), na = has.reduce((s0, x) => s0 + x.newPos, 0);
    const kk = has.length >= 5 && qa > 0 ? na / qa : 0.1;
    c.forEach((x) => { if (x.newPos == null) x.newPos = x.qv * kk; });
    return c;
  }

  function model(c) {
    let lo = Infinity, hi = 0; c.forEach((x) => { lo = Math.min(lo, x.l); hi = Math.max(hi, x.h); });
    const pad = (hi - lo) * 0.35 + hi * 0.02; const pMin = Math.max(0, lo - pad), pMax = hi + pad, step = (pMax - pMin) / BINS;
    const yb = Array.from({ length: BINS }, (_, b) => pMin + (b + 0.5) * step);
    const z = Array.from({ length: BINS }, () => new Array(c.length).fill(0));
    const levels = []; // {p, amt, long, born, dead}
    c.forEach((x, i) => {
      // candle i first liquidates existing levels it trades through
      levels.forEach((L) => { if (L.dead == null && L.born < i && ((L.long && x.l <= L.p) || (!L.long && x.h >= L.p))) L.dead = i; });
      const entry = (x.h + x.l + x.c) / 3, half = x.newPos / 2;
      LEV.forEach(([lev, w]) => {
        levels.push({ p: entry * (1 - 1 / lev + MMR), amt: half * w, long: true, born: i, dead: null, ent: entry, lev });
        levels.push({ p: entry * (1 + 1 / lev - MMR), amt: half * w, long: false, born: i, dead: null, ent: entry, lev });
      });
    });
    levels.forEach((L) => {
      const b = Math.floor((L.p - pMin) / step); if (b < 0 || b >= BINS) return;
      const end = L.dead == null ? c.length : L.dead;
      for (let i = L.born + 1; i < end; i++) z[b][i] += L.amt;
      if (L.born + 1 >= c.length) z[b][c.length - 1] += L.amt;
    });
    // light vertical smoothing so a level reads as a band, like the reference
    const zs = z.map((row, b) => row.map((v, i) => 0.25 * (z[b - 1] ? z[b - 1][i] : 0) + 0.5 * v + 0.25 * (z[b + 1] ? z[b + 1][i] : 0)));
    const live = levels.filter((L) => L.dead == null);
    return { yb, z: zs, step, live };
  }

  // strongest live clusters above / below price (levels within 0.5% merged)
  function cluster(m, last, n) {
    const groups = [];
    m.live.slice().sort((p, q) => p.p - q.p).forEach((L) => { const g = groups[groups.length - 1]; if (g && Math.abs(L.p / g.p - 1) < 0.005) { g.amt += L.amt; g.p = (g.p * (g.amt - L.amt) + L.p * L.amt) / g.amt; } else groups.push({ p: L.p, amt: L.amt }); });
    return { above: groups.filter((g) => g.p > last).sort((p, q) => q.amt - p.amt).slice(0, n || 3),
      below: groups.filter((g) => g.p < last).sort((p, q) => q.amt - p.amt).slice(0, n || 3) };
  }
  // used by the snapshot page and the home dashboard (assets/snapshot.js)
  async function zones(sym, range) {
    const c = await load(sym, range || '3d'); const last = c[c.length - 1].c;
    return Object.assign({ last }, cluster(model(c), last, 3));
  }

  // opts (home dashboard): { sym, range, height, compact }
  function mount(box, lang, opts) {
    opts = opts || {};
    const t = T[lang] || T.en;
    if (!opts.compact) { if (timer) clearInterval(timer); if (tick) clearInterval(tick); }
    let sym = 'BTCUSDT', range = '3d';
    try { sym = localStorage.getItem('liq-sym') || sym; range = localStorage.getItem('liq-range') || range; } catch (_) { /* ignore */ }
    if (opts.sym) sym = opts.sym; if (opts.range) range = opts.range;
    const gen = String(Math.random()); box.dataset.gen = gen; // a new mount on the same box stops the old timers
    box.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'lh-bar';
    const s1 = document.createElement('select'); s1.className = 'cp-range';
    ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT', 'HYPEUSDT', 'ADAUSDT', 'LINKUSDT', 'SUIUSDT'].forEach((s) => s1.append(new Option(s, s)));
    const s2 = document.createElement('select'); s2.className = 'cp-range';
    RANGES.forEach(([k]) => s2.append(new Option(k, k)));
    s1.value = sym; s2.value = range;
    const status = document.createElement('span'); status.className = 'lh-status';
    const lab = (txt, el) => { const l = document.createElement('label'); l.textContent = txt + ' '; l.append(el); return l; };
    if (opts.compact) bar.append(lab(t.range, s2), status); else bar.append(lab(t.sym, s1), lab(t.range, s2), status);
    const plot = document.createElement('div'); plot.className = 'lh-plot';
    const radar = document.createElement('div'); radar.className = 'lh-radar';
    const note = document.createElement('p'); note.className = 'lh-note';
    note.append(document.createTextNode(t.note + ' ' + t.src));
    const a = document.createElement('a'); a.href = 'https://coinank.com/chart/derivatives/liq-heat-map'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'coinank.com/chart/derivatives/liq-heat-map'; note.append(a);
    box.append(bar, plot, radar, note);
    let countdown = 60, seq = 0; // seq: newest request wins (a range switch during a load used to be ignored)

    async function draw() {
      if (!document.body.contains(box)) { clearInterval(timer); clearInterval(tick); return; }
      const my = ++seq, want = sym + '|' + range;
      if (!plot.dataset.drawn) plot.innerHTML = '<div class="empty">' + t.loading + '</div>';
      try {
        const c = await load(sym, range);
        if (my !== seq || want !== sym + '|' + range) return; // a newer choice is already loading
        const m = model(c);
        const x = c.map((k) => new Date(k.t).toISOString());
        const zmax = Math.max(...m.z.map((r) => Math.max(...r))) || 1;
        const traces = [
          { type: 'heatmap', x, y: m.yb, z: m.z, colorscale: 'Viridis', zmin: 0, zmax: zmax * 0.85, zsmooth: false,
            colorbar: { title: { text: '', side: 'right' }, thickness: 10, tickformat: '~s', tickprefix: '$', len: 0.9 },
            hovertemplate: '%{x|%Y-%m-%d %H:%M}<br>' + t.price + ' %{y:,.0f}<br>' + t.intensity + ' $%{z:,.3~s}<extra></extra>' },
          { type: 'candlestick', x, open: c.map((k) => k.o), high: c.map((k) => k.h), low: c.map((k) => k.l), close: c.map((k) => k.c),
            increasing: { line: { color: '#26a69a', width: 1 }, fillcolor: '#26a69a' }, decreasing: { line: { color: '#ef5350', width: 1 }, fillcolor: '#ef5350' }, name: sym, hoverinfo: 'skip', showlegend: false }
        ];
        const last = c[c.length - 1].c;
        const layout = {
          paper_bgcolor: '#ffffff', plot_bgcolor: '#2b0f4c', margin: { l: 10, r: 70, t: 10, b: 40 }, height: opts.height || 560, uirevision: sym + range,
          font: { family: '"Open Sans", Arial, sans-serif', size: 12, color: '#1f2430' }, dragmode: 'zoom', hovermode: 'closest',
          xaxis: { type: 'date', rangeslider: { visible: false }, showgrid: false, linecolor: '#c9ced8' },
          yaxis: { side: 'right', showgrid: false, tickformat: ',.6~g', linecolor: '#c9ced8', range: [m.yb[0], m.yb[m.yb.length - 1]] },
          shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: last, y1: last, line: { color: '#ffffff', width: 1, dash: 'dot' } }],
          annotations: [{ xref: 'paper', x: 1, xanchor: 'left', y: last, text: fmtP(last), showarrow: false, bgcolor: '#f7931a', font: { color: 'rgb(255,255,255)', size: 11 } }]
        };
        if (!plot.dataset.drawn) plot.innerHTML = '';
        if (!window.Plotly && window.needPlotly) { await window.needPlotly(); if (my !== seq) return; }
        await window.Plotly.react(plot, traces, layout, { responsive: true, displaylogo: false, modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d'] });
        // radar: strongest live clusters above / below price (merge levels within 0.5%)
        const { above, below } = cluster(m, last, 3);
        const row = (g, up) => '<li><b>' + fmtP(g.p) + '</b><span class="' + (up ? 'dn' : 'up') + '">' + (up ? '+' : '') + ((g.p / last - 1) * 100).toFixed(2) + '%</span><span>' + fmtUsd(g.amt) + '</span></li>';
        radar.innerHTML = '<h4>' + t.top + '</h4><div class="lh-cols"><div><h5>▲ ' + t.up + '</h5><ol>' + above.map((g) => row(g, true)).join('') + '</ol></div><div><h5>▼ ' + t.dn + '</h5><ol>' + below.map((g) => row(g, false)).join('') + '</ol></div></div>';
        plot.dataset.drawn = '1';
        status.dataset.upd = new Date().toLocaleTimeString(lang === 'he' ? 'he-IL' : 'en-GB');
      } catch (e) {
        if (my === seq && !plot.dataset.drawn) plot.innerHTML = '<div class="empty">' + t.fail + '</div>';
      }
      if (my === seq) countdown = 60;
    }
    const paint = () => { status.textContent = t.auto + ' · ' + t.next.replace('{n}', countdown) + (status.dataset.upd ? ' · ' + t.upd + ' ' + status.dataset.upd : ''); };
    s1.addEventListener('change', () => { sym = s1.value; try { localStorage.setItem('liq-sym', sym); } catch (_) { /* ignore */ } draw(); });
    s2.addEventListener('change', () => { range = s2.value; if (!opts.compact) try { localStorage.setItem('liq-range', range); } catch (_) { /* ignore */ } draw(); });
    draw();
    const iv = setInterval(draw, 60 * 1000);
    const tk = setInterval(() => { if (!document.body.contains(box) || box.dataset.gen !== gen) { clearInterval(tk); clearInterval(iv); return; } countdown = Math.max(0, countdown - 1); paint(); }, 1000);
    if (!opts.compact) { timer = iv; tick = tk; }
    paint();
  }
  // home-page card: a small heatmap picture (canvas) + the strongest zone above and below price; click opens the full chart
  async function card(el, lang) {
    if (!el) return;
    const he = lang === 'he';
    const draw = async () => {
      if (!document.body.contains(el)) return;
      let c, m;
      try { c = await load(el.dataset.sym || 'BTCUSDT', '3d'); m = model(c); } catch (_) { el.querySelector('.v').textContent = '—'; return; }
      const last = c[c.length - 1].c, z = cluster(m, last, 1);
      const W = 240, H = 90, cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'lh-mini';
      const g = cv.getContext('2d'), rows = m.z.length, cols = m.z[0].length;
      const zmax = Math.max(...m.z.map((r) => Math.max(...r))) * 0.85 || 1;
      const vir = (x) => { const st = [[68, 1, 84], [59, 82, 139], [33, 145, 140], [94, 201, 98], [253, 231, 37]]; const t = Math.min(1, x) * 4, i = Math.min(3, Math.floor(t)), f = t - i, a = st[i], b = st[i + 1]; return 'rgb(' + a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',') + ')'; };
      const cw = W / cols, rh = H / rows;
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { g.fillStyle = vir(m.z[r][k] / zmax); g.fillRect(k * cw, H - (r + 1) * rh, cw + 0.5, rh + 0.5); }
      const y0 = m.yb[0] - m.step / 2, Y = (p) => H - (p - y0) / (m.step * rows) * H;
      g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); c.forEach((x, k) => { const px = k * cw + cw / 2, py = Y(x.c); if (k) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke();
      g.setLineDash([3, 3]); g.strokeStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(0, Y(last)); g.lineTo(W, Y(last)); g.stroke();
      const z3 = cluster(m, last, 3), up = z3.above[0], dn = z3.below[0], pc = (p) => '<span dir="ltr">' + (p >= last ? '+' : '') + ((p / last - 1) * 100).toFixed(1) + '%</span>';
      const A = z3.above.reduce((s0, q) => s0 + q.amt, 0), B = z3.below.reduce((s0, q) => s0 + q.amt, 0), fA = A / ((A + B) || 1);
      el.querySelector('.v').innerHTML = up ? '<span class="dn">▲ ' + fmtP(up.p) + '</span>' : '—';
      const vis = el.querySelector('.vis') || (() => { const d = document.createElement('div'); d.className = 'vis'; el.insertBefore(d, el.querySelector('.z')); return d; })();
      vis.replaceChildren(cv);
      const li = (q) => '<li><b dir="ltr">' + fmtP(q.p) + '</b> ' + pc(q.p) + ' <span class="muted" dir="ltr">' + fmtUsd(q.amt) + '</span></li>';
      const magnet = A > B * 1.3 ? (he ? 'יותר חיסולים מעל המחיר: השוק נוטה להימשך למעלה כדי לחסל שורטים.' : 'More liquidations above: the market tends to be pulled up to liquidate shorts.')
        : B > A * 1.3 ? (he ? 'יותר חיסולים מתחת למחיר: סיכון לירידה שתחסל לונגים.' : 'More liquidations below: risk of a drop that liquidates longs.')
        : (he ? 'החיסולים מאוזנים מעל ומתחת: אין "מגנט" ברור.' : 'Liquidations are balanced above and below: no clear magnet.');
      const zEl = el.querySelector('.z');
      zEl.className = 'z zneu';
      zEl.innerHTML = '<div class="lq-cols"><div><div class="lq-h dn">▲ ' + (he ? 'מעל (שורטים)' : 'Above (shorts)') + '</div><ol>' + z3.above.map(li).join('') + '</ol></div>' +
        '<div><div class="lq-h up">▼ ' + (he ? 'מתחת (לונגים)' : 'Below (longs)') + '</div><ol>' + z3.below.map(li).join('') + '</ol></div></div>' +
        '<div class="st-bar"><i style="inset-inline-start:0;width:' + (100 - fA * 100).toFixed(1) + '%;background:#16a34a"></i><i style="inset-inline-end:0;width:' + (fA * 100).toFixed(1) + '%;background:#dc2626"></i></div>' +
        '<div class="st-ends"><span>' + (he ? 'מתחת ' : 'below ') + fmtUsd(B) + '</span><span>' + (he ? 'מעל ' : 'above ') + fmtUsd(A) + '</span></div>' +
        '<div class="st-what" style="color:#1f2430">' + magnet + '</div>' +
        '<div class="live-stamp">● ' + (he ? 'עודכן ' : 'updated ') + new Date().toLocaleTimeString(he ? 'he-IL' : 'en-GB') + ' · ' + (he ? 'מחיר ' : 'price ') + fmtP(last) + '</div>'
        + '<a class="lh-maplink" href="liq.html#map" onclick="event.stopPropagation()">🗺 ' + (he ? 'מפת חיסולים מלאה: כמה יחוסל עד כל מחיר ›' : 'Full liquidation map: how much is liquidated by each price ›') + '</a>';
    };
    if (!el.dataset.bound) {
      el.dataset.bound = '1'; el.dataset.tipId = 'liqheat'; el.tabIndex = 0; el.style.cursor = 'pointer';
      el.addEventListener('click', () => { location.hash = '#c-liqheat'; });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') location.hash = '#c-liqheat'; });
      setInterval(() => { if (!document.hidden) draw(); }, 60 * 1000);
    }
    draw();
  }
  // the Coinglass-style "exchange liquidation map" (assets/liqmap.js): live (not yet hit) levels by price, longs below and
  // shorts above the price, with the cumulative amount from the price outward (Moshe 2026-12-10)
  // the Coinglass-style "exchange liquidation map" (assets/liqmap.js): live (not yet hit) levels by price per exchange.
  // Binance and Bybit from their own OI history; OKX has no browser-readable OI history, so its levels are Binance's scaled
  // by OKX's current open interest relative to Binance's (said so in the tooltip).
  async function mapData(sym, range) {
    range = range || '1w';
    const lv = (c, ex) => model(c).live.map((L) => ({ p: L.p, amt: L.amt, long: L.long, ent: L.ent, lev: L.lev, t: c[L.born].t, ex }));
    const [bn, by, okNow, bnNow] = await Promise.all([load(sym, range), loadBybit(sym, range).catch(() => null),
      getJSON('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=' + sym.replace('USDT', '-USDT-SWAP')).catch(() => null),
      getJSON(F + '/fapi/v1/openInterest?symbol=' + sym).catch(() => null)]);
    const last = bn[bn.length - 1].c, live = lv(bn, 'Binance');
    const exs = ['Binance'];
    if (by) { live.push(...lv(by, 'Bybit')); exs.push('Bybit'); }
    const okUsd = okNow && okNow.data && okNow.data[0] ? +okNow.data[0].oiUsd : 0, bnUsd = bnNow ? +bnNow.openInterest * last : 0;
    if (okUsd > 0 && bnUsd > 0) { const k = okUsd / bnUsd; lv(bn, 'OKX').forEach((L) => { L.amt *= k; live.push(L); }); exs.push('OKX'); }
    return { last, live, exs, okScale: okUsd && bnUsd ? okUsd / bnUsd : null, candles: bn.map((x) => ({ t: x.t, h: x.h, l: x.l, c: x.c })), from: bn[0].t, to: bn[bn.length - 1].t };
  }
  window.LiqHeat = { mount, zones, card, mapData };
})();
