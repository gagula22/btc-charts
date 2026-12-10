/* options.js — "🎯 אופציות ופקיעות" on liq.html: Deribit options (BTC / ETH) in the spirit of the post Moshe sent
 * ("$9.7B in options expire on 25.12; the big put bets sit at $45K and $35K"). Built 2026-12-10.
 *
 * Data: Deribit public API (free, no key, answers the browser with CORS):
 *   get_book_summary_by_currency?kind=option → every option: name BTC-25DEC26-45000-P, open_interest (in coins), mark_iv;
 *   get_index_price → the index (spot) price;  get_volatility_index_data → DVOL (the "fear gauge", like the VIX).
 * Computed here:
 *   • open interest per expiry and strike, calls vs puts, in dollars (coins × index price, as Deribit shows "notional");
 *   • Max Pain per expiry = the settlement price at which option holders collect the least:
 *       pain(K) = Σ calls OI × max(0, K − strike) + Σ puts OI × max(0, strike − K), minimised over the strikes;
 *   • put/call ratio (by open interest), the biggest call and put "walls", days to expiry (08:00 UTC = 10:00 in Israel
 *     in winter), and the daily move the options price in (DVOL / √365).
 * Panels: strike chart (calls up green / puts red, price and Max Pain lines, the pain curve), expiries chart (click a bar
 * to pick it), DVOL 30 days; Hebrew pop-ups on hover, "how to read" under each, and a closing summary.
 * Hebrew bidi: numbers go through ISO() (left-to-right isolate) and Plotly SVG labels through rtl(), as in liqmap.js.
 * Exposes window.OptData.load(cur) for the home dashboard card. Refreshes every 5 minutes. Not investment advice.
 */
(function () {
  'use strict';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : document.documentElement.lang !== 'en');
  const W = (a, b) => (he() ? a : b);
  const ISO = (x) => '⁦' + x + '⁩';
  const rtl = (t) => (he() ? String(t).split('<br>').map((l) => '⁧' + l + '⁩').join('<br>') : t);
  const usd = (v) => ISO(v >= 1e9 ? '$' + (v / 1e9).toFixed(v >= 1e10 ? 1 : 2) + 'B' : v >= 1e6 ? '$' + (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + 'M' : '$' + Math.round(v / 1e3) + 'K');
  const px = (v) => ISO('$' + Math.round(v).toLocaleString('en-US'));
  const pcs = (a, b) => { const v = (a / b - 1) * 100; return ISO((v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%'); };
  const num = (v, d) => ISO(v.toFixed(d));
  const API = 'https://www.deribit.com/api/v2/public/';
  const MON = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
  const dday = (t) => ISO(new Date(t).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'Asia/Jerusalem' }));
  const dhour = (t) => ISO(new Date(t).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' }));
  const left = (t) => { const h = (t - Date.now()) / 36e5; return h < 48 ? W('בעוד ' + ISO(Math.max(0, Math.round(h))) + ' שעות', 'in ' + Math.round(h) + ' h') : W('בעוד ' + ISO(Math.round(h / 24)) + ' ימים', 'in ' + Math.round(h / 24) + ' days'); };
  const get = async (path) => { const r = await fetch(API + path, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j.result; };

  function parse(name) { // BTC-25DEC26-45000-P
    const m = /^([A-Z]+)-(\d{1,2})([A-Z]{3})(\d{2})-(\d+(?:d\d+)?)-([CP])$/.exec(name); if (!m) return null;
    return { exp: Date.UTC(2000 + +m[4], MON[m[3]], +m[2], 8), strike: +m[5].replace('d', '.'), cp: m[6] };
  }

  function maxPain(rows) {
    const ks = [...new Set(rows.map((r) => r.strike))].sort((a, b) => a - b);
    const pain = ks.map((K) => rows.reduce((s, r) => s + r.oi * (r.cp === 'C' ? Math.max(0, K - r.strike) : Math.max(0, r.strike - K)), 0));
    let i = 0; pain.forEach((v, k) => { if (v < pain[i]) i = k; });
    return { ks, pain, mp: ks[i] };
  }

  async function load(cur) {
    const [book, idx] = await Promise.all([get('get_book_summary_by_currency?currency=' + cur + '&kind=option'), get('get_index_price?index_name=' + cur.toLowerCase() + '_usd')]);
    const price = idx.index_price, by = new Map();
    book.forEach((o) => {
      const p = parse(o.instrument_name); if (!p || !(o.open_interest > 0)) return;
      if (!by.has(p.exp)) by.set(p.exp, []);
      by.get(p.exp).push({ strike: p.strike, cp: p.cp, oi: o.open_interest, iv: o.mark_iv, vol: o.volume || 0 });
    });
    const exps = [...by.keys()].filter((t) => t > Date.now() - 36e5).sort((a, b) => a - b).map((t) => {
      const rows = by.get(t), c = rows.filter((r) => r.cp === 'C').reduce((s, r) => s + r.oi, 0), p = rows.filter((r) => r.cp === 'P').reduce((s, r) => s + r.oi, 0), M = maxPain(rows);
      return { t, rows, callOI: c, putOI: p, callUsd: c * price, putUsd: p * price, usd: (c + p) * price, pc: c ? p / c : 0, mp: M.mp, painK: M.ks, pain: M.pain };
    });
    const total = exps.reduce((s, e) => s + e.usd, 0), tc = exps.reduce((s, e) => s + e.callOI, 0), tp = exps.reduce((s, e) => s + e.putOI, 0);
    const biggest = exps.reduce((m, e) => (!m || e.usd > m.usd ? e : m), null);
    return { cur, price, exps, total, pc: tc ? tp / tc : 0, next: exps[0], biggest, at: Date.now() };
  }
  async function dvol(cur) {
    const now = Date.now(), r = await get('get_volatility_index_data?currency=' + cur + '&resolution=3600&start_timestamp=' + (now - 30 * 864e5) + '&end_timestamp=' + now);
    return (r.data || []).map((x) => ({ t: x[0], v: x[4] })).sort((a, b) => a.t - b.t);
  }
  function strikesOf(e, all) { // per strike: calls/puts in coins, for one expiry or all of them
    const m = new Map(); (all || [e]).forEach((x) => x.rows.forEach((r) => { const k = m.get(r.strike) || { k: r.strike, c: 0, p: 0 }; if (r.cp === 'C') k.c += r.oi; else k.p += r.oi; m.set(r.strike, k); }));
    return [...m.values()].sort((a, b) => a.k - b.k);
  }
  const walls = (S, price) => {
    const calls = S.filter((s) => s.k >= price && s.c > 0).sort((a, b) => b.c - a.c), puts = S.filter((s) => s.k <= price && s.p > 0).sort((a, b) => b.p - a.p);
    return { call: calls[0] || null, put: puts[0] || null, calls: calls.slice(0, 2), puts: puts.slice(0, 2) };
  };
  const near35 = (S, price) => S.filter((s) => s.k >= price * 0.65 && s.k <= price * 1.35);

  const HELP_STRIKE = ['<details class="explain lm-help" open><summary>📖 איך קוראים את גרף האופציות לפי מחיר מימוש — ועל מה לשים לב</summary>'
    + '<p><b>מה זו אופציה:</b> חוזה שנותן <b>זכות</b> (לא חובה) לקנות או למכור ביטקוין במחיר קבוע — "מחיר המימוש" (Strike) — עד תאריך מסוים ("פקיעה"). <b>Call</b> = זכות לקנות, כלומר הימור על עלייה. <b>Put</b> = זכות למכור, כלומר הימור על ירידה או ביטוח לתיק. Deribit היא בורסת האופציות הגדולה בעולם על ביטקוין ואתריום.</p>'
    + '<p><b>מה רואים בגרף:</b></p><ul>'
    + '<li><b>ציר X</b> — מחיר המימוש. <b>עמודה ירוקה</b> — כמה כסף ב-Call פתוחים במחיר הזה; <b>עמודה אדומה</b> — כמה כסף ב-Put. הסכום הוא כמות האופציות הפתוחות (Open Interest) כפול מחיר הביטקוין.</li>'
    + '<li><b>הקו המקווקו השחור</b> — המחיר עכשיו. <b>הקו הסגול</b> — ה-Max Pain של הפקיעה שנבחרה.</li>'
    + '<li><b>הקו הסגול הדק (הציר הימני)</b> — "כמה ישלמו מוכרי האופציות" אם המחיר ייסגר במחיר הזה ביום הפקיעה. הנקודה הנמוכה ביותר שלו היא ה-Max Pain.</li></ul>'
    + '<p><b>על מה לשים לב:</b></p><ul>'
    + '<li><b>"קירות":</b> מחיר מימוש עם הרבה כסף. Put גדול <b>מתחת</b> למחיר = הרבה הגנות והימורים על ירידה עד לשם; Call גדול <b>מעל</b> = הרבה הימורים על עלייה עד לשם. סביב הקירות האלה מוכרי האופציות קונים ומוכרים ביטקוין כדי לגדר את עצמם, וזה נוטה לבלום את המחיר לפני הפקיעה.</li>'
    + '<li><b>Max Pain:</b> המחיר שבו קוני האופציות מפסידים הכי הרבה (ומוכרים — בעיקר גופים גדולים — מרוויחים הכי הרבה). יש נטייה, לא חוק, שבימים שלפני פקיעה <b>גדולה</b> המחיר נמשך לכיוונו. ככל שהפקיעה גדולה יותר וקרובה יותר — הנטייה חזקה יותר. אחרי הפקיעה המשיכה נעלמת, ולעיתים מגיעה תנועה חדה.</li>'
    + '<li><b>יחס Put/Call:</b> מתחת ל-' + ISO('0.6') + ' — הרבה יותר הימורים על עלייה; ' + ISO('0.6–0.9') + ' — רגיל ב-Deribit; מעל ' + ISO('1') + ' — יותר הגנות והימורים על ירידה. זה הכסף המקצועי והגדול, בשונה מהלונג/שורט לפי חשבונות שמודד את הקהל.</li>'
    + '<li><b>"כל הפקיעות":</b> מראה את כל ההימורים הפתוחים יחד — טוב לראות איפה הקירות הגדולים לטווח ארוך. Max Pain נכון רק לפקיעה אחת, לכן הוא מוצג רק כשבוחרים פקיעה.</li></ul>'
    + '<p class="muted"><b>מגבלות:</b> לא יודעים מי קנה ומי מכר כל אופציה — Put גדול יכול להיות הימור על ירידה או סתם ביטוח של מחזיק ביטקוין. רק Deribit (רוב השוק, אבל לא הכול: יש גם CME ו-OKX). לא ייעוץ השקעות.</p></details>',
  '<details class="explain lm-help"><summary>📖 How to read the options chart</summary><p>Green = calls (bets on a rise), red = puts (bets on a drop or insurance) open at each strike, in dollars. Max Pain = the settlement price at which option buyers lose the most; price tends (not always) to drift toward it before a big expiry. Big strikes act as walls. Put/call under 0.6 = call-heavy, over 1 = put-heavy. Deribit only. Not investment advice.</p></details>'];
  const HELP_EXP = ['<details class="explain lm-help"><summary>📖 איך קוראים את לוח הפקיעות</summary><ul>'
    + '<li>כל עמודה היא תאריך פקיעה: <b>ירוק</b> = Call, <b>אדום</b> = Put, בדולרים. לחיצה על עמודה בוחרת אותה בגרף שלמעלה.</li>'
    + '<li>פקיעה יש כל יום (יומיות), כל יום שישי (שבועיות), בסוף כל חודש ובסוף כל רבעון. <b>הרבעוניות</b> (סוף מרץ, יוני, ספטמבר, דצמבר) הן הגדולות, ובמיוחד של סוף דצמבר.</li>'
    + '<li>הפקיעה ב-' + ISO('08:00') + ' UTC — ' + ISO('10:00') + ' שעון ישראל בחורף, ' + ISO('11:00') + ' בקיץ.</li>'
    + '<li><b>על מה לשים לב:</b> בשבוע שלפני פקיעה גדולה המחיר נוטה להיות "דביק" סביב ה-Max Pain והקירות; אחרי שהיא עוברת, הרבה גידורים נסגרים — ולכן לעיתים קרובות מגיעה תנועה חדה לאחד הכיוונים.</li></ul></details>',
  '<details class="explain lm-help"><summary>📖 How to read the expiries</summary><p>Each bar is an expiry date (green calls, red puts, in dollars); click to select it above. Quarterly expiries are the biggest. Expiry is at 08:00 UTC. Price is often sticky around Max Pain before a big expiry and moves sharply after it.</p></details>'];
  const HELP_DVOL = ['<details class="explain lm-help"><summary>📖 איך קוראים את DVOL — "מדד הפחד" של הביטקוין</summary><ul>'
    + '<li><b>מה זה:</b> כמה תנודתיות השוק מצפה לה ב-30 הימים הבאים, לפי מחירי האופציות ב-Deribit — כמו מדד ה-VIX בשוק המניות. המספר הוא אחוז שנתי.</li>'
    + '<li><b>תרגום לתנועה יומית:</b> מחלקים בשורש של ' + ISO('365') + ' (בערך ב-' + ISO('19') + '). DVOL של ' + ISO('50') + ' = השוק מתמחר תנועה יומית רגילה של כ-' + ISO('2.6%') + '.</li>'
    + '<li><b>על מה לשים לב:</b> DVOL <b>נמוך</b> ושקט לאורך זמן = אף אחד לא מבוטח, ולרוב אחריו מגיעה תנועה גדולה (השקט שלפני הסערה). DVOL <b>שקופץ</b> = פחד ומרוץ לביטוח, בדרך כלל בזמן ירידה חדה; שיאי פחד הם לעיתים קרובות אזורי תחתית.</li>'
    + '<li>DVOL לא אומר <b>לאיזה כיוון</b> — רק כמה גדולה התנועה הצפויה. את הכיוון קוראים עם הקירות, Max Pain והמימון.</li></ul></details>',
  '<details class="explain lm-help"><summary>📖 How to read DVOL</summary><p>Expected 30-day volatility from option prices, like the VIX (annual %). Divide by ~19 for the daily move. Low and quiet often precedes a big move; spikes mean fear and often mark bottoms. It gives size, not direction.</p></details>'];

  function mount(box) {
    let cur = 'BTC', sel = null, span = 0.35, D = null, V = null, seq = 0, lastS = null, lastE = null;
    try { cur = localStorage.getItem('op-cur') || cur; span = +localStorage.getItem('op-span') || span; } catch (_) { /* ignore */ }
    const hi = he() ? 0 : 1;
    box.innerHTML = '<div class="lm-bar op-bar"></div><div class="op-stats"></div>'
      + '<h3 class="lm-h3 op-h1"></h3><div class="lm-wrap"><div class="op-plot1"></div><div class="lm-tt" hidden></div></div><div class="lm-read op-read1"></div>' + HELP_STRIKE[hi]
      + '<h3 class="lm-h3 op-h2"></h3><div class="lm-wrap"><div class="op-plot2"></div><div class="lm-tt" hidden></div></div><div class="lm-read op-read2"></div>' + HELP_EXP[hi]
      + '<h3 class="lm-h3 op-h3"></h3><div class="lm-wrap"><div class="op-plot3"></div><div class="lm-tt" hidden></div></div><div class="lm-read op-read3"></div>' + HELP_DVOL[hi]
      + '<div class="lm-final op-final"></div><p class="muted lq-note op-note"></p>';
    const $ = (c) => box.querySelector(c), tts = box.querySelectorAll('.lm-tt'), st = document.createElement('span'); st.className = 'lq-status';
    const mk = (opts, v, f) => { const s = document.createElement('select'); s.className = 'cp-range'; opts.forEach(([k, n]) => { const o = document.createElement('option'); o.value = k; o.innerHTML = n; s.append(o); }); s.value = String(v); s.onchange = () => f(s.value); return s; };
    const lab = (t, el) => { const l = document.createElement('label'); l.className = 'lm-lab'; l.append(t + ' ', el); return l; };
    const expSel = mk([], '', (v) => { sel = v === 'all' ? 'all' : +v; render(); });
    $('.op-bar').append(lab(W('מטבע', 'Coin'), mk([['BTC', 'BTC'], ['ETH', 'ETH']], cur, (v) => { cur = v; sel = null; save(); refresh(); })), lab(W('פקיעה', 'Expiry'), expSel),
      lab(W('טווח מחירי מימוש', 'Strike span'), mk([['0.15', '±15%'], ['0.25', '±25%'], ['0.35', '±35%'], ['0.5', '±50%'], ['9', W('הכול', 'All')]], span, (v) => { span = +v; save(); render(); })), st);
    $('.op-h1').textContent = W('🎯 איפה ההימורים: Call מול Put לפי מחיר מימוש', '🎯 Where the bets are: calls vs puts by strike');
    $('.op-h2').textContent = W('📅 לוח הפקיעות — כמה כסף פוקע בכל תאריך', '📅 Expiries — how much expires on each date');
    $('.op-h3').textContent = W('🌡 DVOL — "מדד הפחד": כמה תנודתיות האופציות מתמחרות (30 יום)', '🌡 DVOL — the options "fear gauge" (30 days)');
    function save() { try { localStorage.setItem('op-cur', cur); localStorage.setItem('op-span', span); } catch (_) { /* ignore */ } }
    const showTip = (tt, ev, html) => {
      tt.innerHTML = html; tt.hidden = false; const host = tt.parentNode.getBoundingClientRect(), w = Math.min(360, host.width - 16);
      tt.style.width = w + 'px'; let x = ev.clientX - host.left + 14; if (x + w > host.width) x = ev.clientX - host.left - w - 14; tt.style.left = Math.max(4, x) + 'px'; const h = tt.offsetHeight; let y = ev.clientY - host.top - 20; if (y + h > host.height) y = Math.max(4, host.height - h - 4); tt.style.top = Math.max(4, y) + 'px';
    };
    const expName = (e) => dday(e.t) + ' (' + left(e.t) + ')';

    async function refresh() {
      const my = ++seq; st.textContent = W('טוען…', 'Loading…');
      try {
        const [d, v] = await Promise.all([load(cur), dvol(cur).catch(() => null)]); if (my !== seq) return; D = d; V = v;
        if (sel == null || (sel !== 'all' && !D.exps.some((e) => e.t === sel))) sel = D.biggest && D.biggest.t - Date.now() < 45 * 864e5 ? D.biggest.t : D.next.t;
        expSel.innerHTML = '<option value="all">' + W('כל הפקיעות יחד', 'All expiries') + '</option>' + D.exps.map((e) => '<option value="' + e.t + '">' + dday(e.t) + ' · ' + usd(e.usd) + (e === D.biggest ? W(' · הגדולה', ' · biggest') : '') + '</option>').join('');
        expSel.value = String(sel);
        st.textContent = W('עודכן ', 'Updated ') + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + ' · Deribit';
        render();
      } catch (e) { if (my === seq) st.textContent = W('לא ניתן לטעון את נתוני Deribit כרגע', 'Could not load Deribit data right now'); console.warn('options', e); }
    }

    function render() {
      if (!D) return; const P = D.price, E = sel === 'all' ? null : D.exps.find((e) => e.t === sel) || D.next;
      const S0 = strikesOf(E, E ? null : D.exps), lo = Math.min(P * (1 - span), E ? E.mp * 0.96 : Infinity), hi = Math.max(P * (1 + span), E ? E.mp * 1.04 : 0);
      const S = span > 5 ? S0 : S0.filter((s) => s.k >= lo && s.k <= hi); lastS = S; lastE = E;
      const Wl = walls(S, P), nx = D.next, bg = D.biggest;
      // stats boxes
      $('.op-stats').innerHTML = '<div class="op-stat"><span>' + W('סך האופציות הפתוחות', 'Total open options') + '</span><b>' + usd(D.total) + '</b><small>' + W('כל הפקיעות · Put/Call ', 'all expiries · put/call ') + num(D.pc, 2) + '</small></div>'
        + '<div class="op-stat"><span>' + W('הפקיעה הקרובה', 'Next expiry') + '</span><b>' + dday(nx.t) + '</b><small>' + left(nx.t) + ' · ' + usd(nx.usd) + ' · Max Pain ' + px(nx.mp) + '</small></div>'
        + '<div class="op-stat big"><span>' + W('הפקיעה הגדולה', 'Biggest expiry') + '</span><b>' + dday(bg.t) + ' · ' + usd(bg.usd) + '</b><small>' + left(bg.t) + ' · Max Pain ' + px(bg.mp) + ' (' + pcs(bg.mp, P) + ') · Put/Call ' + num(bg.pc, 2) + '</small></div>'
        + '<div class="op-stat"><span>' + W('מחיר עכשיו', 'Price now') + '</span><b>' + px(P) + '</b><small>' + (V && V.length ? 'DVOL ' + num(V[V.length - 1].v, 1) + W(' · תנועה יומית צפויה כ-', ' · expected daily move ~') + ISO((V[V.length - 1].v / Math.sqrt(365)).toFixed(1) + '%') : '') + '</small></div>';
      // chart 1: strikes
      const x = S.map((s) => s.k), tr = [
        { type: 'bar', x, y: S.map((s) => s.c * P), name: rtl(W('Call — הימור על עלייה', 'Calls')), marker: { color: '#089981' }, hoverinfo: 'none' },
        { type: 'bar', x, y: S.map((s) => s.p * P), name: rtl(W('Put — הימור על ירידה / ביטוח', 'Puts')), marker: { color: '#F23645' }, hoverinfo: 'none' }];
      const shapes = [{ type: 'line', x0: P, x1: P, yref: 'paper', y0: 0, y1: 1, line: { color: '#131722', width: 1.5, dash: 'dot' } }];
      const ann = [{ x: P, yref: 'paper', y: 1.01, yanchor: 'bottom', showarrow: false, text: rtl(W('מחיר עכשיו: ', 'Now: ') + px(P)), font: { size: 11 } }];
      if (E) {
        const pk = E.painK.map((k, i) => [k, E.pain[i]]).filter(([k]) => span > 5 || (k >= lo && k <= hi));
        tr.push({ type: 'scatter', mode: 'lines', x: pk.map((a) => a[0]), y: pk.map((a) => a[1]), yaxis: 'y2', name: rtl(W('כמה ישלמו מוכרי האופציות (ימין)', 'Payout to option holders (right)')), line: { color: '#7c3aed', width: 1.5 }, hoverinfo: 'none' });
        shapes.push({ type: 'line', x0: E.mp, x1: E.mp, yref: 'paper', y0: 0, y1: 1, line: { color: '#7c3aed', width: 2, dash: 'dash' } });
        ann.push({ x: E.mp, yref: 'paper', y: 0.55, text: rtl('<b>Max Pain ' + px(E.mp) + '</b><br>' + W('(' + pcs(E.mp, P) + ' מהמחיר)', '(' + pcs(E.mp, P) + ')')), showarrow: true, arrowhead: 2, arrowcolor: '#7c3aed', bordercolor: '#7c3aed', borderwidth: 2, bgcolor: 'rgba(255,255,255,.93)', ax: E.mp > P ? -95 : 95, ay: 0, font: { size: 12 } });
      }
      const Ws = Wl;
      if (Ws.put && Ws.put.p > 0) ann.push({ x: Ws.put.k, y: Ws.put.p * P, text: rtl(W('<b>קיר ה-Put הגדול</b><br>', '<b>Biggest put</b><br>') + px(Ws.put.k) + ': ' + usd(Ws.put.p * P)), showarrow: true, arrowhead: 2, arrowcolor: '#F23645', bordercolor: '#F23645', borderwidth: 2, bgcolor: 'rgba(255,255,255,.93)', ax: -60, ay: -45, font: { size: 11 } });
      if (Ws.call && Ws.call.c > 0) ann.push({ x: Ws.call.k, y: Ws.call.c * P, text: rtl(W('<b>קיר ה-Call הגדול</b><br>', '<b>Biggest call</b><br>') + px(Ws.call.k) + ': ' + usd(Ws.call.c * P)), showarrow: true, arrowhead: 2, arrowcolor: '#089981', bordercolor: '#089981', borderwidth: 2, bgcolor: 'rgba(255,255,255,.93)', ax: 60, ay: -45, font: { size: 11 } });
      const p1 = $('.op-plot1');
      window.Plotly.react(p1, tr, {
        height: 440, margin: { l: 60, r: 64, t: 34, b: 50 }, barmode: 'group', bargap: 0.15, paper_bgcolor: '#fff', plot_bgcolor: '#fff', hovermode: 'x', legend: { orientation: 'h', y: 1.13, x: 0 },
        xaxis: { tickformat: '$,.0f', title: W('מחיר מימוש (Strike)', 'Strike') }, yaxis: { tickformat: '$,.2s', title: W('כסף פתוח באופציות', 'Open interest ($)'), gridcolor: '#eef0f4' },
        yaxis2: { overlaying: 'y', side: 'right', tickformat: '$,.2s', showgrid: false, rangemode: 'tozero' }, shapes, annotations: ann,
      }, { displaylogo: false, responsive: true });
      if (!p1.dataset.bound) {
        p1.dataset.bound = '1';
        p1.on('plotly_hover', (e) => { const pt = e.points && e.points[0]; if (!pt || !lastS) return; const s = lastS.find((q) => q.k === pt.x); if (s) showTip(tts[0], e.event, tipStrike(s)); });
        p1.on('plotly_unhover', () => { tts[0].hidden = true; });
      }
      const tc = S0.reduce((a, s) => a + s.c, 0), tp = S0.reduce((a, s) => a + s.p, 0), pcr = tc ? tp / tc : 0;
      $('.op-read1').innerHTML = '<p><b>' + W('מה זה אומר עכשיו: ', 'What it says now: ') + '</b>'
        + (E ? W(`בפקיעה של ${dday(E.t)} (${left(E.t)}) פתוחות אופציות בשווי ${usd(E.usd)}: ${usd(E.callUsd)} ב-Call ו-${usd(E.putUsd)} ב-Put (יחס Put/Call ${num(E.pc, 2)}). ה-Max Pain ב-<b>${px(E.mp)}</b>, ${pcs(E.mp, P)} מהמחיר עכשיו. `, `Expiry ${dday(E.t)}: ${usd(E.usd)} open, Max Pain ${px(E.mp)}. `)
          : W(`בכל הפקיעות יחד פתוחות אופציות בשווי ${usd(D.total)} (יחס Put/Call ${num(pcr, 2)}). `, `All expiries: ${usd(D.total)} open. `))
        + (Wl.put ? W(`בטווח המוצג, ההימורים הגדולים על ירידה (Put) מתחת למחיר: ${Wl.puts.map((w) => '<b>' + px(w.k) + '</b> (' + usd(w.p * P) + ')').join(' ו-')}. `, `Biggest put below: ${px(Wl.put.k)}. `) : '')
        + (Wl.call ? W(`ההימורים הגדולים על עלייה (Call) מעל: ${Wl.calls.map((w) => '<b>' + px(w.k) + '</b> (' + usd(w.c * P) + ')').join(' ו-')}. `, `Biggest call above: ${px(Wl.call.k)}. `) : '')
        + W(pcr > 1 ? 'יש יותר Put מ-Call — הרבה הגנות והימורים על ירידה.' : pcr < 0.6 ? 'הרבה יותר Call מ-Put — הכסף מהמר בעיקר על עלייה.' : 'היחס בין Call ל-Put רגיל.', '')
        + W(' <span class="muted">העבר את העכבר על כל עמודה כדי לראות מה יש בה.</span>', ' <span class="muted">Hover a bar for details.</span>') + '</p>';
      renderExp(); renderDvol(); final();
    }

    function tipStrike(s) {
      const P = D.price, E = lastE, L = [];
      L.push('<b class="lm-tt-h">' + W('מחיר מימוש ', 'Strike ') + px(s.k) + ' <span class="' + (s.k >= P ? 'up' : 'dn') + '">(' + pcs(s.k, P) + W(' מהמחיר עכשיו', ' from now') + ')</span></b>');
      L.push(W('תאריך: ', 'Expiry: ') + (E ? expName(E) : W('כל הפקיעות יחד', 'all expiries')));
      L.push('🟩 ' + W('Call (הימור על עלייה): ', 'Calls: ') + '<b>' + usd(s.c * P) + '</b> (' + ISO(s.c.toLocaleString('en-US', { maximumFractionDigits: 1 })) + ' ' + D.cur + ')');
      L.push('🟥 ' + W('Put (הימור על ירידה / ביטוח): ', 'Puts: ') + '<b>' + usd(s.p * P) + '</b> (' + ISO(s.p.toLocaleString('en-US', { maximumFractionDigits: 1 })) + ' ' + D.cur + ')');
      if (s.c && s.p) L.push(W('יחס Put/Call במחיר הזה: ', 'Put/call here: ') + '<b>' + num(s.p / s.c, 2) + '</b>');
      L.push(s.k >= P ? W('📌 מעל המחיר: ה-Call כאן ירוויחו רק אם המחיר יעלה מעל ' + px(s.k) + ' עד הפקיעה. הרבה Call במחיר אחד = "קיר" שהמחיר נוטה להיבלם לפניו.', 'Above price: these calls pay only if price ends above the strike.')
        : W('📌 מתחת למחיר: ה-Put כאן ירוויחו רק אם המחיר ירד מתחת ל-' + px(s.k) + ' עד הפקיעה. הרבה Put במחיר אחד = מקום שבו הרבה מגינים על עצמם; שם המחיר נוטה למצוא תמיכה לפני הפקיעה.', 'Below price: these puts pay only if price ends below the strike.'));
      if (E) { const i = E.painK.indexOf(s.k); if (i >= 0) L.push('💜 ' + W('אם המחיר ייסגר כאן ביום הפקיעה, מוכרי האופציות ישלמו בסך הכול <b>' + usd(E.pain[i]) + '</b>' + (s.k === E.mp ? ' — <b>הסכום הנמוך ביותר: זה ה-Max Pain.</b>' : '.'), 'If it settles here, option holders collect ' + usd(E.pain[i]) + '.')); }
      return L.join('<br>');
    }

    function renderExp() {
      const P = D.price, ex = D.exps.filter((e) => e.t - Date.now() < 400 * 864e5), x = ex.map((e) => new Date(e.t).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: '2-digit' }));
      const p2 = $('.op-plot2'); lastX = ex;
      window.Plotly.react(p2, [
        { type: 'bar', x, y: ex.map((e) => e.callUsd), name: rtl('Call'), marker: { color: ex.map((e) => (e.t === sel ? '#056b5a' : '#089981')) }, hoverinfo: 'none' },
        { type: 'bar', x, y: ex.map((e) => e.putUsd), name: rtl('Put'), marker: { color: ex.map((e) => (e.t === sel ? '#a3121f' : '#F23645')) }, hoverinfo: 'none' }], {
        height: 300, margin: { l: 60, r: 20, t: 20, b: 60 }, barmode: 'stack', paper_bgcolor: '#fff', plot_bgcolor: '#fff', hovermode: 'x', legend: { orientation: 'h', y: 1.15, x: 0 },
        xaxis: { type: 'category', tickangle: -45 }, yaxis: { tickformat: '$,.2s', gridcolor: '#eef0f4' },
        annotations: D.biggest ? [{ x: ex.indexOf(D.biggest), y: D.biggest.usd, text: rtl(W('<b>הגדולה</b>: ', '<b>Biggest</b>: ') + usd(D.biggest.usd)), showarrow: true, arrowhead: 2, ax: 0, ay: -28, bgcolor: 'rgba(255,255,255,.93)', bordercolor: '#b45309', borderwidth: 2, font: { size: 11 } }] : [],
      }, { displaylogo: false, responsive: true });
      if (!p2.dataset.bound) {
        p2.dataset.bound = '1';
        p2.on('plotly_hover', (e) => { const i = e.points && e.points[0] ? e.points[0].pointIndex : -1, q = lastX && lastX[i]; if (!q) return;
          showTip(tts[1], e.event, '<b class="lm-tt-h">' + W('פקיעה ', 'Expiry ') + dday(q.t) + ' · ' + dhour(q.t) + '</b><br>' + left(q.t) + '<br>' + W('סך הכול: ', 'Total: ') + '<b>' + usd(q.usd) + '</b><br>🟩 Call: <b>' + usd(q.callUsd) + '</b> · 🟥 Put: <b>' + usd(q.putUsd) + '</b><br>' + W('יחס Put/Call: ', 'Put/call: ') + '<b>' + num(q.pc, 2) + '</b><br>💜 Max Pain: <b>' + px(q.mp) + '</b> (' + pcs(q.mp, D.price) + ')<br><span class="muted">' + W('לחץ על העמודה כדי לראות אותה בגרף שלמעלה.', 'Click to show it above.') + '</span>'); });
        p2.on('plotly_unhover', () => { tts[1].hidden = true; });
        p2.on('plotly_click', (e) => { const i = e.points && e.points[0] ? e.points[0].pointIndex : -1, q = lastX && lastX[i]; if (q) { sel = q.t; expSel.value = String(sel); render(); $('.op-h1').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
      }
      const top = [...D.exps].sort((a, b) => b.usd - a.usd).slice(0, 3);
      $('.op-read2').innerHTML = '<p><b>' + W('מה זה אומר עכשיו: ', 'What it says now: ') + '</b>' + W('הפקיעות הגדולות: ', 'Biggest expiries: ')
        + top.map((e) => dday(e.t) + ' — ' + usd(e.usd) + ' (Max Pain ' + px(e.mp) + ')').join('; ') + '. '
        + W(`הפקיעה הקרובה: ${dday(D.next.t)} ב-${dhour(D.next.t)}, ${left(D.next.t)}, ${usd(D.next.usd)}.`, `Next: ${dday(D.next.t)}, ${usd(D.next.usd)}.`) + '</p>';
      void P;
    }
    let lastX = null;

    function renderDvol() {
      const p3 = $('.op-plot3');
      if (!V || !V.length) { $('.op-read3').innerHTML = '<p class="muted">' + W('נתוני DVOL לא זמינים כרגע.', 'DVOL unavailable.') + '</p>'; return; }
      const now = V[V.length - 1], mn = V.reduce((m, x) => (x.v < m.v ? x : m), V[0]), mx = V.reduce((m, x) => (x.v > m.v ? x : m), V[0]), avg = V.reduce((s, x) => s + x.v, 0) / V.length;
      const ann = [[mx, W('שיא פחד: ', 'High: ') + num(mx.v, 1), '#F23645', -40], [mn, W('הכי רגוע: ', 'Low: ') + num(mn.v, 1), '#089981', 40]].filter(([p]) => p !== now)
        .map(([p, t, c, ay]) => ({ x: new Date(p.t), y: p.v, text: rtl('<b>' + dday(p.t) + '</b><br>' + t), showarrow: true, arrowhead: 2, arrowcolor: c, bordercolor: c, borderwidth: 2, bgcolor: 'rgba(255,255,255,.93)', ax: 0, ay, font: { size: 11 } }));
      ann.push({ x: new Date(now.t), y: now.v, text: rtl('<b>' + W('עכשיו', 'Now') + '</b>: ' + num(now.v, 1)), showarrow: true, arrowhead: 2, arrowcolor: '#2962ff', bordercolor: '#2962ff', borderwidth: 2, bgcolor: 'rgba(255,255,255,.93)', ax: -70, ay: -30, font: { size: 11 } });
      window.Plotly.react(p3, [{ type: 'scatter', mode: 'lines', x: V.map((a) => new Date(a.t)), y: V.map((a) => a.v), name: 'DVOL', line: { color: '#2962ff', width: 2 }, fill: 'tozeroy', fillcolor: 'rgba(41,98,255,.07)', hoverinfo: 'none' }], {
        height: 280, margin: { l: 50, r: 20, t: 20, b: 40 }, paper_bgcolor: '#fff', plot_bgcolor: '#fff', hovermode: 'x', showlegend: false, xaxis: { showspikes: true, spikemode: 'across', spikecolor: '#9598a1', spikethickness: 1 },
        yaxis: { gridcolor: '#eef0f4', range: [Math.max(0, mn.v - 8), mx.v + 10] }, shapes: [{ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: avg, y1: avg, line: { color: '#9598a1', width: 1, dash: 'dot' } }], annotations: ann,
      }, { displaylogo: false, responsive: true });
      if (!p3.dataset.bound) {
        p3.dataset.bound = '1';
        p3.on('plotly_hover', (e) => { const i = e.points && e.points[0] ? e.points[0].pointIndex : -1, q = V && V[i]; if (!q) return;
          showTip(tts[2], e.event, '<b class="lm-tt-h">' + ISO(new Date(q.t).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) + '</b><br>DVOL: <b>' + num(q.v, 1) + '</b><br>' + W('תנועה יומית צפויה: כ-', 'Expected daily move: ~') + '<b>' + ISO((q.v / Math.sqrt(365)).toFixed(1) + '%') + '</b><br>' + W('תנועה צפויה בחודש: כ-', 'Expected monthly move: ~') + '<b>' + ISO((q.v / Math.sqrt(12)).toFixed(0) + '%') + '</b>'); });
        p3.on('plotly_unhover', () => { tts[2].hidden = true; });
      }
      const rel = now.v / avg;
      $('.op-read3').innerHTML = '<p><b>' + W('מה זה אומר עכשיו: ', 'What it says now: ') + '</b>' + W(`DVOL עומד על ${num(now.v, 1)} — השוק מתמחר תנועה יומית רגילה של כ-${ISO((now.v / Math.sqrt(365)).toFixed(1) + '%')} (כ-${px(D.price * now.v / Math.sqrt(365) / 100)}). הממוצע ב-30 הימים: ${num(avg, 1)}; הטווח: ${num(mn.v, 1)} עד ${num(mx.v, 1)}. `, `DVOL ${now.v.toFixed(1)} (30-day avg ${avg.toFixed(1)}). `)
        + W(rel > 1.15 ? 'הפחד גבוה מהרגיל: האופציות יקרות והשוק מבטח את עצמו — בדרך כלל קורה בזמן ירידה חדה, ושיאי פחד הם לעיתים קרובות קרובים לתחתית.' : rel < 0.87 ? 'השוק רגוע מהרגיל: האופציות זולות ומעטים מבוטחים — מצב שלעיתים קרובות מקדים תנועה גדולה.' : 'רמת הפחד קרובה לרגיל של החודש האחרון.', '') + '</p>';
    }

    function final() {
      const P = D.price, bg = D.biggest, nx = D.next, Wb = walls(near35(strikesOf(bg), P), P), dv = V && V.length ? V[V.length - 1].v : null;
      const days = (bg.t - Date.now()) / 864e5, near = days <= 10;
      $('.op-final').innerHTML = '<h3>' + W('🧾 הסיכום — מה האופציות אומרות עכשיו', '🧾 Summary — what the options say now') + '</h3>'
        + '<p class="lm-final-src">' + W(`<b>על מה הוא מבוסס:</b> כל האופציות הפתוחות על ${D.cur} ב-Deribit, ברגע זה (מתעדכן כל 5 דקות). <b>למה הוא לא מתייחס:</b> הוא לא אומר לאיזה כיוון המחיר ילך — הוא מראה איפה יושבים ההימורים הגדולים, לאיזה מחיר "נוח" לגופים הגדולים שהמחיר ייסגר בפקיעה, וכמה תנועה השוק מצפה לה. החשיבות שלו עולה ככל שפקיעה גדולה מתקרבת.`, `Based on all open ${D.cur} options on Deribit right now. It shows where the big bets sit, not where price will go.`) + '</p><ul>'
        + '<li>📅 ' + W(`<b>הפקיעה הגדולה:</b> ${dday(bg.t)} (${left(bg.t)}) — ${usd(bg.usd)}, שהם ${ISO(Math.round(bg.usd / D.total * 100) + '%')} מכל האופציות הפתוחות.`, `Biggest expiry ${dday(bg.t)}: ${usd(bg.usd)}.`) + '</li>'
        + '<li>💜 ' + W(`<b>Max Pain שלה:</b> ${px(bg.mp)} (${pcs(bg.mp, P)} מהמחיר עכשיו). `, `Its Max Pain: ${px(bg.mp)}. `) + W(near ? 'הפקיעה קרובה — הנטייה של המחיר להימשך לכיוונו בימים האחרונים לפניה חזקה יותר.' : 'הפקיעה עדיין רחוקה — המשיכה לכיוונו מתחזקת בדרך כלל רק בשבוע-שבועיים האחרונים.', '') + '</li>'
        + '<li>🧱 ' + W(`<b>הקירות שלה</b> (עד ${ISO('35%')} מהמחיר): ההימורים הגדולים על ירידה ב-${Wb.puts.map((w) => px(w.k) + ' (' + usd(w.p * P) + ')').join(' וב-') || '—'}; על עלייה ב-${Wb.calls.map((w) => px(w.k) + ' (' + usd(w.c * P) + ')').join(' וב-') || '—'}.`, 'Walls: put ' + (Wb.put ? px(Wb.put.k) : '—') + ', call ' + (Wb.call ? px(Wb.call.k) : '—') + '.') + '</li>'
        + '<li>⚖ ' + W(`<b>יחס Put/Call:</b> ${num(bg.pc, 2)} בפקיעה הגדולה, ${num(D.pc, 2)} בכל הפקיעות — ${D.pc > 1 ? 'הרבה הגנות והימורים על ירידה' : D.pc < 0.6 ? 'הכסף מהמר בעיקר על עלייה' : 'רגיל'}.`, `Put/call ${bg.pc.toFixed(2)} / ${D.pc.toFixed(2)}.`) + '</li>'
        + (nx !== bg ? '<li>⏱ ' + W(`<b>הפקיעה הקרובה:</b> ${dday(nx.t)} (${left(nx.t)}), ${usd(nx.usd)}, Max Pain ${px(nx.mp)}.`, `Next: ${dday(nx.t)}, ${usd(nx.usd)}.`) + '</li>' : '')
        + (dv ? '<li>🌡 ' + W(`<b>DVOL:</b> ${num(dv, 1)} — תנועה יומית צפויה של כ-${ISO((dv / Math.sqrt(365)).toFixed(1) + '%')}.`, `DVOL ${dv.toFixed(1)}.`) + '</li>' : '')
        + '<li>🧭 <b>' + W('המשמעות: ', 'Meaning: ') + '</b>' + W(near
          ? `לקראת ${dday(bg.t)} סביר שהמחיר יהיה "דביק" בין ${Wb.put ? px(Wb.put.k) : 'קיר ה-Put'} ל-${Wb.call ? px(Wb.call.k) : 'קיר ה-Call'}, עם משיכה לכיוון ${px(bg.mp)}. אחרי הפקיעה הגידורים נסגרים — צפו לתנועה חדה יותר. זו נטייה, לא הבטחה.`
          : `עד שהפקיעה הגדולה תתקרב, האופציות משמשות בעיקר כמפה של רמות: ${Wb.put ? px(Wb.put.k) : '—'} כתמיכה אפשרית ו-${Wb.call ? px(Wb.call.k) : '—'} כהתנגדות אפשרית. Max Pain יהפוך רלוונטי יותר בשבוע שלפניה.`, 'A tendency, not a promise.') + '</li></ul>';
    }

    $('.op-note').textContent = W('מקור: Deribit (נתונים ציבוריים בחינם). הסכומים = כמות האופציות הפתוחות כפול מחיר המדד. Max Pain מחושב כאן מכל האופציות של אותה פקיעה. רק Deribit — רוב השוק, לא כולו. לא ייעוץ השקעות.',
      'Source: Deribit public data. Amounts = open interest × index price. Max Pain computed here from all options of that expiry. Deribit only. Not investment advice.');
    box.addEventListener('mouseleave', () => tts.forEach((t) => { t.hidden = true; }));
    refresh();
    setInterval(() => { if (!document.hidden) refresh(); }, 300000);
  }

  window.OptData = { load };
  window.OptMap = { mount };
  const start = () => { const b = document.getElementById('lq-opt'); if (b && window.Plotly) mount(b); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
