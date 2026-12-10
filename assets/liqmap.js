/* liqmap.js — "Exchange Liquidation Map" in the style Coinglass made popular (Moshe, 2026-12-10, from a post that read it:
 * "$1B in shorts get liquidated by $52,700"). Price on the X axis; bars = estimated liquidation leverage at each price
 * (red = longs below the price, green = shorts above it); lines = the CUMULATIVE amount from the current price outward, so
 * you read "how much gets liquidated if price reaches X". Same model as the liquidation heatmap (assets/liqheat.js:
 * Binance Futures open interest + candles, leverage 10x–100x, a level disappears once price trades through it).
 * Binance only — Coinglass adds OKX and Bybit, so its totals are larger; the SHAPE (where the clusters sit) is what matters.
 * Refreshes every 60 s.
 */
(function () {
  'use strict';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : document.documentElement.lang !== 'en');
  const W = (a, b) => (he() ? a : b);
  const usd = (v) => (v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? '$' + (v / 1e6).toFixed(0) + 'M' : '$' + Math.round(v / 1e3) + 'K');
  const px = (v) => '$' + Math.round(v).toLocaleString('en-US');
  const RANGES = [['1d', () => W('יום', '1 day')], ['1w', () => W('שבוע', '1 week')], ['1M', () => W('חודש', '1 month')], ['3M', () => W('3 חודשים', '3 months')], ['6M', () => W('6 חודשים', '6 months')]];
  const SYMS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT'];

  function build(d, spanPct) {
    const last = d.last, lo = last * (1 - spanPct), hi = last * (1 + spanPct), N = 120, step = (hi - lo) / N;
    const bins = Array.from({ length: N }, (_, i) => ({ p: lo + (i + 0.5) * step, L: 0, S: 0 }));
    d.live.forEach((x) => { const b = Math.floor((x.p - lo) / step); if (b < 0 || b >= N) return; if (x.long) bins[b].L += x.amt; else bins[b].S += x.amt; });
    // cumulative from the price outward: shorts to the right, longs to the left
    let cs = 0; const cumS = bins.map((b) => { if (b.p < last) return null; cs += b.S; return cs; });
    let cl = 0; const cumL = new Array(N).fill(null); for (let i = N - 1; i >= 0; i--) { if (bins[i].p > last) continue; cl += bins[i].L; cumL[i] = cl; }
    return { bins, cumS, cumL, last, totS: cs, totL: cl };
  }
  // "how much is liquidated by price X": the first price where the cumulative amount passes round thresholds
  function marks(M) {
    const out = { up: [], dn: [] }, th = (tot) => [0.25, 0.5, 0.75].map((f) => tot * f);
    th(M.totS).forEach((t) => { const i = M.cumS.findIndex((v) => v != null && v >= t); if (i >= 0) out.up.push([M.bins[i].p, M.cumS[i]]); });
    th(M.totL).forEach((t) => { let i = -1; for (let k = M.cumL.length - 1; k >= 0; k--) if (M.cumL[k] != null && M.cumL[k] >= t) { i = k; break; } if (i >= 0) out.dn.push([M.bins[i].p, M.cumL[i]]); });
    return out;
  }
  // the biggest single clusters (the tall bars) on each side
  function peaks(M) {
    const up = M.bins.filter((b) => b.p > M.last).sort((a, b) => b.S - a.S).slice(0, 3), dn = M.bins.filter((b) => b.p < M.last).sort((a, b) => b.L - a.L).slice(0, 3);
    return { up, dn };
  }

  function mount(box) {
    let sym = 'BTCUSDT', range = '1w', span = 0.15, seq = 0;
    try { sym = localStorage.getItem('lm-sym') || sym; range = localStorage.getItem('lm-range') || range; span = +localStorage.getItem('lm-span') || span; } catch (_) { /* ignore */ }
    box.innerHTML = '<div class="lm-bar"></div><div class="lm-sum"></div><div class="lm-plot"></div><div class="lm-read"></div><p class="muted lq-note lm-note"></p>';
    const bar = box.querySelector('.lm-bar'), sum = box.querySelector('.lm-sum'), plot = box.querySelector('.lm-plot'), read = box.querySelector('.lm-read');
    const sel = (opts, v, f) => { const s = document.createElement('select'); s.className = 'cp-range'; opts.forEach(([k, n]) => { const o = document.createElement('option'); o.value = k; o.textContent = typeof n === 'function' ? n() : n; s.append(o); }); s.value = String(v); s.onchange = () => f(s.value); return s; };
    const lab = (t, el) => { const l = document.createElement('label'); l.className = 'lm-lab'; l.append(t + ' ', el); return l; };
    const st = document.createElement('span'); st.className = 'lq-status';
    bar.append(lab(W('מטבע', 'Pair'), sel(SYMS.map((x) => [x, x.replace('USDT', '/USDT')]), sym, (v) => { sym = v; save(); draw(); })),
      lab(W('נתוני', 'Data of'), sel(RANGES, range, (v) => { range = v; save(); draw(); })),
      lab(W('טווח מחירים', 'Price span'), sel([['0.05', '±5%'], ['0.1', '±10%'], ['0.15', '±15%'], ['0.25', '±25%'], ['0.4', '±40%']], span, (v) => { span = +v; save(); draw(); })), st);
    function save() { try { localStorage.setItem('lm-sym', sym); localStorage.setItem('lm-range', range); localStorage.setItem('lm-span', span); } catch (_) { /* ignore */ } }
    async function draw() {
      const my = ++seq; st.textContent = W('טוען…', 'Loading…');
      try {
        const d = await window.LiqHeat.mapData(sym, range); if (my !== seq) return;
        const M = build(d, span), mk = marks(M), pk = peaks(M);
        const x = M.bins.map((b) => b.p);
        window.Plotly.react(plot, [
          { type: 'bar', x, y: M.bins.map((b) => (b.p < M.last ? b.L : 0)), name: W('לונגים (יחוסלו בירידה)', 'Longs (liquidated on a drop)'), marker: { color: '#F23645' }, hovertemplate: '%{x:$,.0f}<br>' + W('לונגים', 'Longs') + ' %{y:$,.3s}<extra></extra>' },
          { type: 'bar', x, y: M.bins.map((b) => (b.p > M.last ? b.S : 0)), name: W('שורטים (יחוסלו בעלייה)', 'Shorts (liquidated on a rise)'), marker: { color: '#089981' }, hovertemplate: '%{x:$,.0f}<br>' + W('שורטים', 'Shorts') + ' %{y:$,.3s}<extra></extra>' },
          { type: 'scatter', mode: 'lines', x, y: M.cumL, yaxis: 'y2', name: W('מצטבר — לונגים', 'Cumulative longs'), line: { color: '#F23645', width: 2.5 }, fill: 'tozeroy', fillcolor: 'rgba(242,54,69,.08)', hovertemplate: W('עד ', 'down to ') + '%{x:$,.0f}: %{y:$,.3s}<extra></extra>' },
          { type: 'scatter', mode: 'lines', x, y: M.cumS, yaxis: 'y2', name: W('מצטבר — שורטים', 'Cumulative shorts'), line: { color: '#089981', width: 2.5 }, fill: 'tozeroy', fillcolor: 'rgba(8,153,129,.08)', hovertemplate: W('עד ', 'up to ') + '%{x:$,.0f}: %{y:$,.3s}<extra></extra>' },
        ], {
          height: 460, margin: { l: 60, r: 60, t: 20, b: 50 }, bargap: 0.05, barmode: 'overlay', paper_bgcolor: '#fff', plot_bgcolor: '#fff', hovermode: 'x unified', uirevision: sym + range + span,
          legend: { orientation: 'h', y: 1.12, x: 0 }, xaxis: { tickformat: '$,.0f', title: W('מחיר', 'Price') },
          yaxis: { title: W('מינוף לחיסול בכל מחיר', 'Liquidation leverage per price'), tickformat: '$,.2s', gridcolor: '#eef0f4' },
          yaxis2: { overlaying: 'y', side: 'right', tickformat: '$,.2s', title: W('מצטבר', 'Cumulative'), showgrid: false },
          shapes: [{ type: 'line', x0: M.last, x1: M.last, yref: 'paper', y0: 0, y1: 1, line: { color: '#131722', width: 1.5, dash: 'dot' } }],
          annotations: [{ x: M.last, yref: 'paper', y: 1, text: W('מחיר עכשיו ', 'Price now ') + px(M.last), showarrow: false, yanchor: 'bottom', font: { size: 11 } }],
        }, { displaylogo: false, responsive: true });
        sum.innerHTML = '<div class="lm-box up"><b>' + W('🟩 שורטים שיחוסלו בעלייה', '🟩 Shorts liquidated on a rise') + '</b>' + mk.up.map(([p, v]) => '<div>' + W('עד ', 'by ') + '<b>' + px(p) + '</b> (' + ((p / M.last - 1) * 100).toFixed(1) + '%): <b>' + usd(v) + '</b></div>').join('') + '<div class="muted">' + W('סה״כ בטווח המוצג: ', 'Total in view: ') + usd(M.totS) + '</div></div>'
          + '<div class="lm-box dn"><b>' + W('🟥 לונגים שיחוסלו בירידה', '🟥 Longs liquidated on a drop') + '</b>' + mk.dn.map(([p, v]) => '<div>' + W('עד ', 'by ') + '<b>' + px(p) + '</b> (' + ((p / M.last - 1) * 100).toFixed(1) + '%): <b>' + usd(v) + '</b></div>').join('') + '<div class="muted">' + W('סה״כ בטווח המוצג: ', 'Total in view: ') + usd(M.totL) + '</div></div>';
        const side = M.totS > M.totL * 1.3 ? 1 : M.totL > M.totS * 1.3 ? -1 : 0;
        read.innerHTML = '<p><b>' + W('מה זה אומר עכשיו: ', 'What it says now: ') + '</b>' + (side > 0
          ? W(`יש יותר "דלק" מעל המחיר (${usd(M.totS)} שורטים) מאשר מתחתיו (${usd(M.totL)} לונגים). המחיר נוטה לנוע לכיוון הנזילות, ולכן הסיכון לסחיטת שורטים (קפיצה חדה למעלה) גבוה יותר. האזורים הבולטים למעלה: ${pk.up.map((b) => px(b.p)).join(', ')}.`, `More fuel above (${usd(M.totS)} shorts) than below (${usd(M.totL)} longs): a short squeeze is the bigger risk. Clusters above: ${pk.up.map((b) => px(b.p)).join(', ')}.`)
          : side < 0 ? W(`יש יותר "דלק" מתחת למחיר (${usd(M.totL)} לונגים) מאשר מעליו (${usd(M.totS)} שורטים). הסיכון לניעור לונגים (ירידה חדה) גבוה יותר. האזורים הבולטים למטה: ${pk.dn.map((b) => px(b.p)).join(', ')}.`, `More fuel below (${usd(M.totL)} longs) than above (${usd(M.totS)} shorts): a long flush is the bigger risk. Clusters below: ${pk.dn.map((b) => px(b.p)).join(', ')}.`)
            : W(`הדלק מאוזן: ${usd(M.totS)} שורטים מעל מול ${usd(M.totL)} לונגים מתחת — שני הצדדים ממונפים, ואפשר לצפות לתנועה חדה לשני הכיוונים (סחיטה לצד אחד ואז לשני).`, `Balanced: ${usd(M.totS)} shorts above vs ${usd(M.totL)} longs below — both sides are leveraged.`))
          + '</p>';
        box.querySelector('.lm-note').textContent = W('הערכת מודל ולא נתון אמיתי: מבוסס על ה-Open Interest והנרות של Binance Futures בלבד (מינוף 10x–100x; רמה נמחקת כשהמחיר עובר דרכה). Coinglass מוסיפה גם OKX ו-Bybit, ולכן הסכומים שלה גדולים יותר — מה שחשוב הוא איפה נמצאים האשכולות. מתעדכן כל 60 שניות. לא ייעוץ השקעות.',
          'Model estimate, not real data: Binance Futures open interest and candles only (10x–100x; a level disappears once price trades through it). Coinglass adds OKX and Bybit, so its totals are larger — what matters is where the clusters sit. Updates every 60 s. Not investment advice.');
        st.textContent = W('עודכן ', 'Updated ') + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      } catch (e) { if (my === seq) st.textContent = W('לא ניתן לטעון נתונים מ-Binance כרגע', 'Could not load Binance data right now'); console.warn('liqmap', e); }
    }
    draw(); setInterval(() => { if (!document.hidden) draw(); }, 60000);
  }
  window.LiqMap = { mount };
  const start = () => { const b = document.getElementById('lq-map'); if (b && window.Plotly && window.LiqHeat) mount(b); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
