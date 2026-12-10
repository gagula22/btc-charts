/* derivs.js — "🐋 הסוחרים הגדולים מול הקהל" + "💰 מימון בכל הבורסות" on liq.html#funding. Built 2026-12-10 (Moshe approved
 * item 2 of the Coinglass comparison: top traders' long/short and funding across exchanges with an OI-weighted average).
 *
 * Panel 1 — Binance, every 4 hours, 30 days: share of LONG among (a) top traders by POSITIONS (the money of the top 20% of
 *   accounts by margin), (b) top traders by ACCOUNTS, (c) all accounts (the crowd); with price. The gap money − crowd is
 *   the signal. Binance is the only exchange that publishes top-trader ratios to the browser (OKX's rubik has no CORS;
 *   Bybit publishes only all accounts).
 * Panel 2 — funding now on Binance, Bybit, OKX, Deribit (BTC/ETH only), Hyperliquid and Gate.io, each normalised to an
 *   8-hour rate (exchanges charge every 1 h / 4 h / 8 h: interval read from each history), with open interest in dollars
 *   and the OI-weighted average; a 30-day chart of daily averages per exchange and of the weighted average (weights = today's
 *   OI). All public endpoints answer the browser with CORS (checked 10.12 in Moshe's browser).
 * Hebrew bidi: ISO() / rtl() as in liqmap.js. Refreshes every 5 minutes. Not investment advice.
 */
(function () {
  'use strict';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : document.documentElement.lang !== 'en');
  const W = (a, b) => (he() ? a : b);
  const ISO = (x) => '⁦' + x + '⁩';
  const rtl = (t) => (he() ? String(t).split('<br>').map((l) => '⁧' + l + '⁩').join('<br>') : t);
  const usd = (v) => ISO(v >= 1e9 ? '$' + (v / 1e9).toFixed(2) + 'B' : v >= 1e6 ? '$' + (v / 1e6).toFixed(0) + 'M' : '$' + Math.round(v / 1e3) + 'K');
  const px = (v) => ISO('$' + Math.round(v).toLocaleString('en-US'));
  const fr = (v, d) => ISO((v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d == null ? 4 : d) + '%'); // funding in % per 8 h
  const pct = (v, d) => ISO(v.toFixed(d == null ? 1 : d) + '%');
  const dd = (t) => ISO(new Date(t).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' }));
  const SYMS = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE'];
  const EXC = { Binance: '#F0B90B', Bybit: '#7EC8E3', OKX: '#131722', Deribit: '#9333ea', Hyperliquid: '#97fce4', 'Gate.io': '#2354e6' };
  const EXL = { Hyperliquid: '#0e9f86' }; // darker line for the pale Hyperliquid colour
  const get = async (u, o) => { const r = await fetch(u, Object.assign({ cache: 'no-store' }, o || {})); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
  const hl = (body) => get('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const D30 = 30 * 864e5;

  // interval in hours from the spacing of a funding history (sorted ascending: [{t, r}]), default 8
  const ivl = (h) => { if (!h || h.length < 3) return 8; const g = []; for (let i = 1; i < h.length; i++) g.push((h[i].t - h[i - 1].t) / 36e5); g.sort((a, b) => a - b); const m = g[Math.floor(g.length / 2)]; return m > 0.5 ? Math.round(m) : 8; };
  const daily = (h, iv) => { const m = new Map(); h.forEach((x) => { const d = Math.floor(x.t / 864e5) * 864e5, a = m.get(d) || [0, 0]; a[0] += x.r * 8 / iv; a[1]++; m.set(d, a); }); return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([t, [s, n]]) => ({ t, v: s / n * 100 })); };

  const SRC = {
    async Binance(c) {
      const s = c + 'USDT', [p, h, oi] = await Promise.all([get('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=' + s), get('https://fapi.binance.com/fapi/v1/fundingRate?symbol=' + s + '&limit=200'), get('https://fapi.binance.com/fapi/v1/openInterest?symbol=' + s)]);
      const H = h.map((x) => ({ t: +x.fundingTime, r: +x.fundingRate })).filter((x) => x.t > Date.now() - D30), iv = ivl(H);
      return { now: +p.lastFundingRate, iv, oi: +oi.openInterest * +p.markPrice, next: +p.nextFundingTime, H };
    },
    async Bybit(c) {
      const s = c + 'USDT', [t, h] = await Promise.all([get('https://api.bybit.com/v5/market/tickers?category=linear&symbol=' + s), get('https://api.bybit.com/v5/market/funding/history?category=linear&symbol=' + s + '&limit=200')]);
      const x = t.result.list[0], H = h.result.list.map((q) => ({ t: +q.fundingRateTimestamp, r: +q.fundingRate })).sort((a, b) => a.t - b.t).filter((q) => q.t > Date.now() - D30);
      return { now: +x.fundingRate, iv: x.fundingIntervalHour ? +x.fundingIntervalHour : ivl(H), oi: +x.openInterestValue, next: +x.nextFundingTime, H };
    },
    async OKX(c) {
      const id = c + '-USDT-SWAP', [f, oi] = await Promise.all([get('https://www.okx.com/api/v5/public/funding-rate?instId=' + id), get('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=' + id)]);
      let H = [], after = '';
      for (let k = 0; k < 2; k++) { const j = await get('https://www.okx.com/api/v5/public/funding-rate-history?instId=' + id + '&limit=100' + (after ? '&after=' + after : '')); if (!j.data.length) break; H = H.concat(j.data.map((q) => ({ t: +q.fundingTime, r: +q.realizedRate || +q.fundingRate }))); after = j.data[j.data.length - 1].fundingTime; if (+after < Date.now() - D30) break; }
      H = H.sort((a, b) => a.t - b.t).filter((q) => q.t > Date.now() - D30); const x = f.data[0];
      const iv = x.nextFundingTime && x.fundingTime ? Math.round((+x.nextFundingTime - +x.fundingTime) / 36e5) || ivl(H) : ivl(H);
      return { now: +x.fundingRate, iv, oi: +oi.data[0].oiUsd, next: +x.fundingTime, H };
    },
    async Deribit(c) {
      if (c !== 'BTC' && c !== 'ETH') return null;
      const id = c + '-PERPETUAL', now = Date.now(), [t, h] = await Promise.all([get('https://www.deribit.com/api/v2/public/ticker?instrument_name=' + id), get('https://www.deribit.com/api/v2/public/get_funding_rate_history?instrument_name=' + id + '&start_timestamp=' + (now - D30) + '&end_timestamp=' + now)]);
      const H = h.result.map((q) => ({ t: q.timestamp, r: q.interest_8h })).sort((a, b) => a.t - b.t); // already an 8-hour rate, sampled hourly
      return { now: t.result.funding_8h, iv: 8, oi: t.result.open_interest * (c === 'BTC' ? 1 : 1), next: null, H, h8: true };
    },
    async Hyperliquid(c) {
      const [m] = await Promise.all([hl({ type: 'metaAndAssetCtxs' })]); const i = m[0].universe.findIndex((u) => u.name === c); if (i < 0) return null; const x = m[1][i];
      let H = [], st = Date.now() - D30;
      for (let k = 0; k < 3; k++) { const j = await hl({ type: 'fundingHistory', coin: c, startTime: st }); if (!j.length) break; H = H.concat(j.map((q) => ({ t: q.time, r: +q.fundingRate }))); st = j[j.length - 1].time + 1; if (j.length < 480) break; }
      const nx = Math.ceil(Date.now() / 36e5) * 36e5;
      return { now: +x.funding, iv: 1, oi: +x.openInterest * +x.markPx, next: nx, H };
    },
    async 'Gate.io'(c) {
      const s = c + '_USDT', [k, h, st] = await Promise.all([get('https://api.gateio.ws/api/v4/futures/usdt/contracts/' + s), get('https://api.gateio.ws/api/v4/futures/usdt/funding_rate?contract=' + s + '&limit=200'), get('https://api.gateio.ws/api/v4/futures/usdt/contract_stats?contract=' + s + '&interval=1h&limit=1')]);
      const H = h.map((q) => ({ t: q.t * 1000, r: +q.r })).sort((a, b) => a.t - b.t).filter((q) => q.t > Date.now() - D30);
      return { now: +(k.funding_rate_indicative || k.funding_rate), iv: k.funding_interval ? k.funding_interval / 3600 : ivl(H), oi: st && st[0] ? +st[0].open_interest_usd : 0, next: k.funding_next_apply ? k.funding_next_apply * 1000 : null, H };
    },
  };
  async function funding(c) {
    const names = Object.keys(SRC), res = await Promise.all(names.map((n) => SRC[n](c).then((v) => v, (e) => { console.warn('funding', n, e); return null; })));
    const rows = names.map((n, i) => (res[i] ? Object.assign({ ex: n }, res[i]) : null)).filter((r) => r && isFinite(r.now));
    rows.forEach((r) => { r.r8 = r.now * 8 / r.iv * 100; r.D = r.h8 ? daily(r.H, 8) : daily(r.H, r.iv); });
    const wsum = rows.reduce((s, r) => s + (r.oi || 0), 0), avg = wsum ? rows.reduce((s, r) => s + r.r8 * (r.oi || 0), 0) / wsum : rows.reduce((s, r) => s + r.r8, 0) / (rows.length || 1);
    const days = [...new Set(rows.flatMap((r) => r.D.map((d) => d.t)))].sort((a, b) => a - b);
    const wD = days.map((t) => { let s = 0, w = 0; rows.forEach((r) => { const d = r.D.find((q) => q.t === t); if (d && r.oi) { s += d.v * r.oi; w += r.oi; } }); return { t, v: w ? s / w : null }; }).filter((d) => d.v != null);
    return { c, rows, avg, oi: wsum, wD, at: Date.now() };
  }
  async function topTraders(c) {
    const s = c + 'USDT', q = '?symbol=' + s + '&period=4h&limit=180', B = 'https://fapi.binance.com/futures/data/';
    const [pos, acc, all, k] = await Promise.all([get(B + 'topLongShortPositionRatio' + q), get(B + 'topLongShortAccountRatio' + q), get(B + 'globalLongShortAccountRatio' + q), get('https://fapi.binance.com/fapi/v1/klines?symbol=' + s + '&interval=4h&limit=180')]);
    const pr = new Map(k.map((x) => [+x[0], +x[4]])), A = new Map(acc.map((x) => [+x.timestamp, +x.longAccount])), G = new Map(all.map((x) => [+x.timestamp, +x.longAccount]));
    return pos.map((x) => ({ t: +x.timestamp, pos: +x.longAccount, acc: A.get(+x.timestamp), all: G.get(+x.timestamp), p: pr.get(+x.timestamp) || pr.get(+x.timestamp - 144e5) })).filter((x) => x.acc != null && x.all != null).sort((a, b) => a.t - b.t);
  }

  const HELP_TOP = ['<details class="explain lm-help" open><summary>📖 איך קוראים את "הסוחרים הגדולים מול הקהל" — ועל מה לשים לב</summary>'
    + '<p><b>מה זה:</b> Binance מפרסמת כל 4 שעות שלושה מדדים של אחוז הלונג (מהמרים על עלייה) בחוזה:</p><ul>'
    + '<li><b>🐋 הסוחרים הגדולים לפי פוזיציות (הקו הסגול העבה)</b> — מתוך <b>הכסף</b> של ' + ISO('20%') + ' החשבונות הגדולים (לפי יתרת ביטחונות): כמה ממנו בלונג. זה המדד החשוב: הוא שוקל כל דולר, ולא כל חשבון.</li>'
    + '<li><b>הסוחרים הגדולים לפי חשבונות (הקו הסגול הדק)</b> — מתוך אותם חשבונות גדולים: כמה <b>חשבונות</b> בלונג, בלי קשר לגודל הפוזיציה.</li>'
    + '<li><b>👥 כל החשבונות — הקהל (הקו האדום)</b> — אותו מדד כמו בפאנל "לונג/שורט לפי חשבונות" למעלה, רק מוצג כאחוז לונג.</li>'
    + '<li><b>הקו השחור</b> — המחיר (הציר הימני).</li></ul>'
    + '<p><b>על מה לשים לב:</b></p><ul>'
    + '<li><b>הפער בין הכסף הגדול לקהל</b> הוא הסימן: הגדולים בלונג יותר מהקהל = הכסף החכם קונה כשהקהל מפחד — לרוב סימן חיובי. הקהל בלונג יותר מהגדולים = הקהל רודף, והגדולים מוכרים לו — סימן אזהרה.</li>'
    + '<li><b>מגמה ולא נקודה:</b> שינוי של כמה נקודות אחוז בכמה ימים חשוב יותר מהמספר עצמו. עלייה בלונג של הגדולים כשהמחיר יורד = צבירה (בשפת וויקוף); ירידה בלונג שלהם כשהמחיר עולה = חלוקה.</li>'
    + '<li><b>הסוחרים הגדולים לא תמיד צודקים:</b> חלק מהם מגדרים (למשל שורט בחוזה מול ביטקוין שהם מחזיקים), ולכן "שורט" שלהם לא תמיד הימור על ירידה.</li></ul>'
    + '<p class="muted"><b>מגבלות:</b> רק Binance (הבורסה היחידה שמפרסמת את זה לדפדפן); הגדרת "סוחר גדול" היא של Binance. לא ייעוץ השקעות.</p></details>',
  '<details class="explain lm-help"><summary>📖 How to read top traders vs the crowd</summary><p>Binance, every 4 h: share long among top traders by positions (their money), by accounts, and among all accounts (the crowd). The gap is the signal: big money more long than the crowd is usually constructive; the crowd more long than big money is a warning. Binance only. Not advice.</p></details>'];
  const HELP_FUND = ['<details class="explain lm-help" open><summary>📖 איך קוראים את המימון (Funding) — ועל מה לשים לב</summary>'
    + '<p><b>מה זה מימון:</b> בחוזה עתידי בלי תאריך פקיעה (Perpetual), כל כמה שעות צד אחד משלם לצד השני כדי שמחיר החוזה יישאר צמוד למחיר הביטקוין. <b>מימון חיובי</b> = הלונגים משלמים לשורטים (יש יותר ביקוש ללונג); <b>מימון שלילי</b> = השורטים משלמים ללונגים (הצפיפות בשורט).</p>'
    + '<p><b>מה רואים:</b></p><ul>'
    + '<li><b>הטבלה</b> — המימון עכשיו בכל בורסה. כל בורסה גובה בתדירות אחרת (Hyperliquid כל שעה, Binance/Bybit/OKX/Gate.io בדרך כלל כל 8 שעות), ולכן הכול מתורגם ל<b>אחוז ל-8 שעות</b> כדי שיהיה אפשר להשוות. ליד זה התשואה השנתית (כמה הייתם משלמים או מקבלים בשנה בקצב הזה) וה-Open Interest — כמה כסף פתוח בחוזה בכל בורסה.</li>'
    + '<li><b>הממוצע המשוקלל</b> — כל בורסה נספרת לפי גודל ה-Open Interest שלה. זה המספר שמייצג את כל השוק.</li>'
    + '<li><b>הגרף</b> — ממוצע יומי של המימון בכל בורסה ב-30 הימים האחרונים, והקו הכחול העבה הוא הממוצע המשוקלל.</li></ul>'
    + '<p><b>על מה לשים לב:</b></p><ul>'
    + '<li><b>' + ISO('+0.01%') + ' ל-8 שעות</b> הוא המצב "הרגיל" (הריבית הבסיסית בחלק מהבורסות). <b>מעל ' + ISO('+0.03%') + '</b> — הלונגים חמים ומשלמים הרבה: שוק "מחומם" שנוטה לניעור לונגים. <b>מתחת ל-0</b> — השורטים צפופים ומשלמים: דלק לסחיטת שורטים, במיוחד אם המחיר לא יורד.</li>'
    + '<li><b>מימון שלילי כשהמחיר עולה</b> — השורטים מתעקשים נגד עלייה: אחד הסימנים החזקים לסחיטה. <b>מימון גבוה כשהמחיר לא מתקדם</b> — לונגים נלכדים.</li>'
    + '<li><b>הבדל גדול בין בורסות</b> — הלחץ מקומי (בורסה אחת); כשכולן באותו כיוון, הלחץ בכל השוק.</li>'
    + '<li><b>יחד עם הפאנלים האחרים:</b> מימון שלילי + הקהל בשורט + הרבה שורטים מעל המחיר במפת החיסולים = תנאים קלאסיים לסחיטה למעלה.</li></ul>'
    + '<p class="muted"><b>מגבלות:</b> המשקל בגרף ההיסטורי לפי ה-Open Interest של היום. Deribit רק ל-BTC ול-ETH. לא ייעוץ השקעות.</p></details>',
  '<details class="explain lm-help"><summary>📖 How to read funding</summary><p>Perpetual swaps charge funding: positive = longs pay shorts, negative = shorts pay longs. All rates normalised to 8 hours; the OI-weighted average represents the market. +0.01% is normal, above +0.03% is hot, below 0 means crowded shorts (squeeze fuel). Not advice.</p></details>'];

  function mount(box) {
    let c = 'BTC', F = null, T = null, seq = 0;
    try { c = localStorage.getItem('dv-coin') || c; } catch (_) { /* ignore */ }
    const hi = he() ? 0 : 1;
    box.innerHTML = '<div class="lm-bar dv-bar"></div>'
      + '<h3 class="lm-h3 dv-h1"></h3><div class="lm-wrap"><div class="dv-plot1"></div><div class="lm-tt" hidden></div></div><div class="lm-read dv-read1"></div>' + HELP_TOP[hi]
      + '<h3 class="lm-h3 dv-h2"></h3><div class="dv-table"></div><div class="lm-wrap"><div class="dv-plot2"></div><div class="lm-tt" hidden></div></div><div class="lm-read dv-read2"></div>' + HELP_FUND[hi]
      + '<div class="lm-final dv-final"></div><p class="muted lq-note dv-note"></p>';
    const $ = (q) => box.querySelector(q), tts = box.querySelectorAll('.lm-tt'), st = document.createElement('span'); st.className = 'lq-status';
    const s = document.createElement('select'); s.className = 'cp-range'; SYMS.forEach((x) => { const o = document.createElement('option'); o.value = x; o.textContent = x; s.append(o); }); s.value = c;
    s.onchange = () => { c = s.value; try { localStorage.setItem('dv-coin', c); } catch (_) { /* ignore */ } refresh(); };
    const l = document.createElement('label'); l.className = 'lm-lab'; l.append(W('מטבע', 'Coin') + ' ', s); $('.dv-bar').append(l, st);
    $('.dv-h1').textContent = W('🐋 הסוחרים הגדולים מול הקהל — אחוז הלונג ב-Binance, כל 4 שעות, 30 יום', '🐋 Top traders vs the crowd — % long on Binance, 4 h, 30 days');
    $('.dv-h2').textContent = W('💰 מימון (Funding) בכל הבורסות — מי משלם למי, ובאיזה לחץ', '💰 Funding across exchanges');
    const showTip = (tt, ev, html) => {
      tt.innerHTML = html; tt.hidden = false; const host = tt.parentNode.getBoundingClientRect(), w = Math.min(360, host.width - 16);
      tt.style.width = w + 'px'; let x = ev.clientX - host.left + 14; if (x + w > host.width) x = ev.clientX - host.left - w - 14; tt.style.left = Math.max(4, x) + 'px'; const h = tt.offsetHeight; let y = ev.clientY - host.top - 20; if (y + h > host.height) y = Math.max(4, host.height - h - 4); tt.style.top = Math.max(4, y) + 'px';
    };

    async function refresh() {
      const my = ++seq; st.textContent = W('טוען…', 'Loading…');
      const [f, t] = await Promise.all([funding(c).catch((e) => { console.warn(e); return null; }), topTraders(c).catch((e) => { console.warn(e); return null; })]);
      if (my !== seq) return; F = f; T = t;
      st.textContent = W('עודכן ', 'Updated ') + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + (F ? ' · ' + F.rows.map((r) => r.ex).join(' · ') : '');
      drawTop(); drawFund(); final();
    }

    function drawTop() {
      const p1 = $('.dv-plot1');
      if (!T || !T.length) { $('.dv-read1').innerHTML = '<p class="muted">' + W('הנתונים של Binance לא זמינים כרגע.', 'Binance data unavailable right now.') + '</p>'; return; }
      const x = T.map((q) => new Date(q.t)), now = T[T.length - 1], ago = T[Math.max(0, T.length - 37)];
      window.Plotly.react(p1, [
        { type: 'scatter', mode: 'lines', x, y: T.map((q) => q.pos * 100), name: rtl(W('🐋 הגדולים — לפי פוזיציות (כסף)', 'Top traders — positions')), line: { color: '#7c3aed', width: 3 }, hoverinfo: 'none' },
        { type: 'scatter', mode: 'lines', x, y: T.map((q) => q.acc * 100), name: rtl(W('הגדולים — לפי חשבונות', 'Top traders — accounts')), line: { color: '#a78bfa', width: 1.5, dash: 'dot' }, hoverinfo: 'none' },
        { type: 'scatter', mode: 'lines', x, y: T.map((q) => q.all * 100), name: rtl(W('👥 הקהל — כל החשבונות', 'Crowd — all accounts')), line: { color: '#F23645', width: 2 }, hoverinfo: 'none' },
        { type: 'scatter', mode: 'lines', x, y: T.map((q) => q.p), yaxis: 'y2', name: rtl(W('מחיר (ימין)', 'Price (right)')), line: { color: '#131722', width: 1.2 }, hoverinfo: 'none' }], {
        height: 360, margin: { l: 55, r: 64, t: 24, b: 40 }, paper_bgcolor: '#fff', plot_bgcolor: '#fff', hovermode: 'x', legend: { orientation: 'h', y: 1.14, x: 0 },
        xaxis: { showspikes: true, spikemode: 'across', spikecolor: '#9598a1', spikethickness: 1 }, yaxis: { title: W('% בלונג', '% long'), ticksuffix: '%', gridcolor: '#eef0f4' }, yaxis2: { overlaying: 'y', side: 'right', tickformat: '$,.0f', showgrid: false },
        shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 50, y1: 50, line: { color: '#9598a1', width: 1, dash: 'dot' } }],
        annotations: [
          { x: new Date(now.t), y: now.pos * 100, text: rtl('<b>' + W('🐋 הגדולים עכשיו', 'Top now') + '</b>: ' + pct(now.pos * 100)), showarrow: true, arrowhead: 2, arrowcolor: '#7c3aed', bordercolor: '#7c3aed', borderwidth: 2, bgcolor: 'rgba(255,255,255,.93)', ax: -90, ay: now.pos >= now.all ? -35 : 35, font: { size: 11 } },
          { x: new Date(now.t), y: now.all * 100, text: rtl('<b>' + W('👥 הקהל עכשיו', 'Crowd now') + '</b>: ' + pct(now.all * 100)), showarrow: true, arrowhead: 2, arrowcolor: '#F23645', bordercolor: '#F23645', borderwidth: 2, bgcolor: 'rgba(255,255,255,.93)', ax: -90, ay: now.pos >= now.all ? 35 : -35, font: { size: 11 } }],
      }, { displaylogo: false, responsive: true });
      if (!p1.dataset.bound) {
        p1.dataset.bound = '1';
        p1.on('plotly_hover', (e) => { const i = e.points && e.points[0] ? e.points[0].pointIndex : -1, q = T && T[i]; if (!q) return; const g = (q.pos - q.all) * 100;
          showTip(tts[0], e.event, '<b class="lm-tt-h">' + ISO(new Date(q.t).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) + '</b><br>' + W('מחיר: ', 'Price: ') + '<b>' + (q.p ? px(q.p) : '—') + '</b><br>'
            + '🐋 ' + W('הגדולים, לפי כסף: ', 'Top, by money: ') + '<b>' + pct(q.pos * 100) + W(' בלונג', ' long') + '</b><br>' + W('הגדולים, לפי חשבונות: ', 'Top, by accounts: ') + '<b>' + pct(q.acc * 100) + '</b><br>👥 ' + W('הקהל: ', 'Crowd: ') + '<b>' + pct(q.all * 100) + W(' בלונג', ' long') + '</b><br>'
            + W('הפער (הגדולים פחות הקהל): ', 'Gap (top − crowd): ') + '<b>' + ISO((g >= 0 ? '+' : '−') + Math.abs(g).toFixed(1)) + W(' נקודות אחוז', ' pts') + '</b><br><span class="muted">' + (g > 3 ? W('הכסף הגדול בלונג יותר מהקהל.', 'Big money more long than the crowd.') : g < -3 ? W('הקהל בלונג יותר מהכסף הגדול.', 'Crowd more long than big money.') : W('הגדולים והקהל דומים.', 'Similar.')) + '</span>'); });
        p1.on('plotly_unhover', () => { tts[0].hidden = true; });
      }
      const g = (now.pos - now.all) * 100, ch = (now.pos - ago.pos) * 100, chP = ago.p && now.p ? (now.p / ago.p - 1) * 100 : 0;
      $('.dv-read1').innerHTML = '<p><b>' + W('מה זה אומר עכשיו: ', 'What it says now: ') + '</b>'
        + W(`מתוך הכסף של הסוחרים הגדולים ב-Binance, ${pct(now.pos * 100)} בלונג; בקהל ${pct(now.all * 100)} מהחשבונות בלונג — פער של ${ISO((g >= 0 ? '+' : '−') + Math.abs(g).toFixed(1))} נקודות אחוז. ב-6 הימים האחרונים הלונג של הגדולים ${ch >= 0 ? 'עלה' : 'ירד'} ב-${ISO(Math.abs(ch).toFixed(1))} נקודות, בזמן שהמחיר ${chP >= 0 ? 'עלה' : 'ירד'} ב-${ISO(Math.abs(chP).toFixed(1) + '%')}. `, `Top traders ${(now.pos * 100).toFixed(1)}% long by money, crowd ${(now.all * 100).toFixed(1)}%. `)
        + W(g > 3 ? 'הכסף הגדול אופטימי יותר מהקהל — בדרך כלל סימן חיובי.' : g < -3 ? 'הקהל אופטימי יותר מהכסף הגדול — סימן אזהרה: הגדולים לא מצטרפים לעלייה.' : 'אין פער משמעותי בין הגדולים לקהל.', '')
        + W(ch > 2 && chP < 0 ? ' הגדולים מוסיפים לונג בזמן ירידה — דפוס של צבירה.' : ch < -2 && chP > 0 ? ' הגדולים מקטינים לונג בזמן עלייה — דפוס של חלוקה.' : '', '') + '</p>';
    }

    function drawFund() {
      const tb = $('.dv-table'), p2 = $('.dv-plot2');
      if (!F || !F.rows.length) { tb.innerHTML = '<p class="muted">' + W('נתוני המימון לא זמינים כרגע.', 'Funding unavailable.') + '</p>'; return; }
      const rows = [...F.rows].sort((a, b) => (b.oi || 0) - (a.oi || 0)), col = (v) => (v > 0.03 ? 'dn' : v < 0 ? 'up' : '');
      const nx = (t) => (t && t > Date.now() ? ISO(new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' })) : '—');
      tb.innerHTML = '<table class="dv-tab"><thead><tr><th>' + W('בורסה', 'Exchange') + '</th><th>' + W('מימון ל-8 שעות', 'Funding / 8h') + '</th><th>' + W('בשנה', 'Annualised') + '</th><th>' + W('תדירות', 'Interval') + '</th><th>' + W('התשלום הבא', 'Next') + '</th><th>Open Interest</th><th>' + W('משקל', 'Weight') + '</th></tr></thead><tbody>'
        + rows.map((r) => '<tr><td><i class="dv-dot" style="background:' + EXC[r.ex] + '"></i><b>' + r.ex + '</b></td><td class="num ' + col(r.r8) + '"><b>' + fr(r.r8) + '</b></td><td class="num">' + fr(r.r8 * 3 * 365, 1) + '</td><td>' + W('כל ' + ISO(r.iv) + (r.iv === 1 ? ' שעה' : ' שעות'), 'every ' + r.iv + ' h') + '</td><td class="num">' + nx(r.next) + '</td><td class="num">' + (r.oi ? usd(r.oi) : '—') + '</td><td class="num">' + (F.oi && r.oi ? pct(r.oi / F.oi * 100, 0) : '—') + '</td></tr>').join('')
        + '<tr class="dv-avg"><td><b>' + W('⚖ ממוצע משוקלל', '⚖ OI-weighted') + '</b></td><td class="num ' + col(F.avg) + '"><b>' + fr(F.avg) + '</b></td><td class="num"><b>' + fr(F.avg * 3 * 365, 1) + '</b></td><td></td><td></td><td class="num"><b>' + usd(F.oi) + '</b></td><td class="num">' + ISO('100%') + '</td></tr></tbody></table>';
      const tr = rows.map((r) => ({ type: 'scatter', mode: 'lines', x: r.D.map((d) => new Date(d.t)), y: r.D.map((d) => d.v), name: r.ex, line: { color: EXL[r.ex] || EXC[r.ex], width: 1.3 }, opacity: 0.85, hoverinfo: 'none' }));
      tr.push({ type: 'scatter', mode: 'lines', x: F.wD.map((d) => new Date(d.t)), y: F.wD.map((d) => d.v), name: rtl(W('⚖ ממוצע משוקלל', '⚖ Weighted')), line: { color: '#2962ff', width: 3.5 }, hoverinfo: 'none' });
      window.Plotly.react(p2, tr, {
        height: 340, margin: { l: 65, r: 20, t: 24, b: 40 }, paper_bgcolor: '#fff', plot_bgcolor: '#fff', hovermode: 'x', legend: { orientation: 'h', y: 1.16, x: 0 },
        xaxis: { showspikes: true, spikemode: 'across', spikecolor: '#9598a1', spikethickness: 1 }, yaxis: { title: W('% ל-8 שעות', '% per 8h'), ticksuffix: '%', tickformat: '.3f', gridcolor: '#eef0f4', zeroline: true, zerolinecolor: '#131722' },
        shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: 0.01, y1: 0.01, line: { color: '#9598a1', width: 1, dash: 'dot' } }],
        annotations: [{ xref: 'paper', x: 0.01, y: 0.01, text: rtl(W('הרגיל: ', 'Normal: ') + ISO('+0.01%')), showarrow: false, yanchor: 'bottom', xanchor: 'left', font: { size: 10, color: '#6b7280' } }],
      }, { displaylogo: false, responsive: true });
      if (!p2.dataset.bound) {
        p2.dataset.bound = '1';
        p2.on('plotly_hover', (e) => { const pt = e.points && e.points[0]; if (!pt || !F) return; const t = +new Date(pt.x), day = Math.floor(t / 864e5) * 864e5;
          const L = ['<b class="lm-tt-h">' + dd(day) + W(' — ממוצע יומי, ל-8 שעות', ' — daily average, per 8h') + '</b>'];
          [...F.rows].sort((a, b) => (b.oi || 0) - (a.oi || 0)).forEach((r) => { const d = r.D.find((q) => q.t === day); if (d) L.push('<i class="dv-dot" style="background:' + EXC[r.ex] + '"></i>' + r.ex + ': <b>' + fr(d.v) + '</b>'); });
          const w = F.wD.find((q) => q.t === day); if (w) L.push('⚖ ' + W('משוקלל: ', 'Weighted: ') + '<b>' + fr(w.v) + '</b> ' + W('(' + fr(w.v * 3 * 365, 1) + ' בשנה)', ''));
          L.push('<span class="muted">' + W(w && w.v < 0 ? 'שלילי: השורטים שילמו ללונגים — צפיפות בשורט.' : w && w.v > 0.03 ? 'גבוה: הלונגים שילמו הרבה — שוק מחומם.' : 'בטווח הרגיל.', '') + '</span>');
          showTip(tts[1], e.event, L.join('<br>')); });
        p2.on('plotly_unhover', () => { tts[1].hidden = true; });
      }
      const hiR = rows.reduce((m, r) => (r.r8 > m.r8 ? r : m), rows[0]), loR = rows.reduce((m, r) => (r.r8 < m.r8 ? r : m), rows[0]), w7 = F.wD.slice(-7), a7 = w7.reduce((s2, d) => s2 + d.v, 0) / (w7.length || 1), neg = rows.filter((r) => r.r8 < 0).length;
      $('.dv-read2').innerHTML = '<p><b>' + W('מה זה אומר עכשיו: ', 'What it says now: ') + '</b>'
        + W(`הממוצע המשוקלל עכשיו ${fr(F.avg)} ל-8 שעות (${fr(F.avg * 3 * 365, 1)} בשנה); הממוצע ב-7 הימים האחרונים ${fr(a7)}. ${neg} מתוך ${rows.length} בורסות במימון שלילי. הגבוה: ${hiR.ex} (${fr(hiR.r8)}); הנמוך: ${loR.ex} (${fr(loR.r8)}). `, `Weighted ${F.avg.toFixed(4)}% per 8h. `)
        + W(F.avg > 0.03 ? 'הלונגים משלמים הרבה — שוק מחומם, סיכון לניעור לונגים.' : F.avg < 0 ? 'השורטים משלמים — הצפיפות בשורט; דלק לסחיטה למעלה אם המחיר מפסיק לרדת.' : F.avg < 0.005 ? 'מימון נמוך מהרגיל — אין התלהבות של לונגים; השוק זהיר.' : 'מימון בטווח הרגיל — אין לחץ חריג לאף צד.', '')
        + W(hiR.r8 - loR.r8 > 0.02 ? ' יש הבדל גדול בין הבורסות — הלחץ מרוכז בחלק מהן.' : '', '') + ' <span class="muted">' + W('העבר את העכבר על הגרף כדי לראות את כל הבורסות באותו יום.', 'Hover to compare exchanges.') + '</span></p>';
    }

    function final() {
      const n = T && T.length ? T[T.length - 1] : null, g = n ? (n.pos - n.all) * 100 : null, a = F ? F.avg : null;
      const big = g == null ? 0 : g > 3 ? 1 : g < -3 ? -1 : 0, fund = a == null ? 0 : a < 0 ? 1 : a > 0.03 ? -1 : 0;
      $('.dv-final').innerHTML = '<h3>' + W('🧾 הסיכום — הכסף הגדול והמימון', '🧾 Summary — big money and funding') + '</h3>'
        + '<p class="lm-final-src">' + W(`<b>על מה הוא מבוסס:</b> (1) הסוחרים הגדולים מול הקהל ב-Binance, הנר האחרון של 4 שעות; (2) המימון עכשיו ב-${F ? F.rows.map((r) => r.ex).join(', ') : '—'}, משוקלל לפי ה-Open Interest. <b>למה הוא לא מתייחס:</b> זו תמונת מצב של הלחץ בשוק החוזים עכשיו — מי ממונף לאיזה צד ומי משלם — ולא תחזית לטווח זמן. כדאי לקרוא אותו יחד עם מפת החיסולים והאופציות שלמעלה.`, 'Based on Binance top traders vs the crowd (last 4h) and funding now across exchanges, OI-weighted. A snapshot of leverage pressure, not a forecast.') + '</p><ul>'
        + (n ? '<li>🐋 ' + W(`<b>הכסף הגדול:</b> ${pct(n.pos * 100)} בלונג, מול ${pct(n.all * 100)} בקהל (פער ${ISO((g >= 0 ? '+' : '−') + Math.abs(g).toFixed(1))} נקודות) — ${big > 0 ? 'הגדולים אופטימיים יותר מהקהל.' : big < 0 ? 'הקהל אופטימי יותר מהגדולים.' : 'דומים.'}`, `Top ${(n.pos * 100).toFixed(1)}% long vs crowd ${(n.all * 100).toFixed(1)}%.`) + '</li>' : '')
        + (F ? '<li>💰 ' + W(`<b>המימון המשוקלל:</b> ${fr(a)} ל-8 שעות (${fr(a * 3 * 365, 1)} בשנה) — ${a < 0 ? 'השורטים משלמים ללונגים.' : a > 0.03 ? 'הלונגים משלמים הרבה.' : 'רגיל.'}`, `Weighted funding ${a.toFixed(4)}%.`) + '</li>' : '')
        + '<li>🧭 <b>' + W('המשמעות: ', 'Meaning: ') + '</b>' + W(big + fund >= 2 ? 'הכסף הגדול בלונג יותר מהקהל, והשורטים משלמים — שילוב שבדרך כלל מקדים עלייה או סחיטת שורטים.'
          : big + fund <= -2 ? 'הקהל בלונג יותר מהגדולים, והלונגים משלמים הרבה — שוק מחומם שנוטה לניעור לונגים.'
            : big > 0 ? 'הכסף הגדול אופטימי יותר מהקהל, אבל המימון לא מראה לחץ חריג — סימן חיובי זהיר.'
              : big < 0 ? 'הכסף הגדול פחות אופטימי מהקהל — לא לרדוף אחרי עליות עד שזה משתנה.'
                : fund > 0 ? 'מימון שלילי — הצפיפות בשורט; אם המחיר מפסיק לרדת, זה דלק לסחיטה.'
                  : fund < 0 ? 'מימון גבוה — הלונגים משלמים הרבה; זהירות מניעור.' : 'אין לחץ חריג בשוק החוזים לאף צד.', 'A read of leverage pressure, not a forecast.') + '</li></ul>';
    }

    $('.dv-note').textContent = W('מקורות: Binance (סוחרים גדולים, מימון), Bybit, OKX, Deribit, Hyperliquid, Gate.io — נתונים ציבוריים, ישירות מהבורסות. המימון מתורגם ל-8 שעות לפי התדירות של כל בורסה. מתעדכן כל 5 דקות. לא ייעוץ השקעות.',
      'Sources: Binance, Bybit, OKX, Deribit, Hyperliquid, Gate.io public data. Funding normalised to 8 h. Updates every 5 minutes. Not investment advice.');
    box.addEventListener('mouseleave', () => tts.forEach((t) => { t.hidden = true; }));
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, 300000);
  }
  window.DerivsMap = { mount, funding, topTraders };
  const start = () => { const b = document.getElementById('lq-fund'); if (b && window.Plotly) mount(b); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
