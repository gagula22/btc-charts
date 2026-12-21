/* stockscan.js — button "מניות אחרי סריקה" + folded report in the strip "בוקר טוב, מניות חמות" (asked by Moshe 2026-12-21).
 * Report: data/stockscan.json from scripts/stock_scan.py. Charts: TradingView's free Advanced Chart widget (their live chart, embedded the
 * way they offer it, with their attribution line) — each is loaded only when the panel is open and the card is on screen.
 */
(function () {
  'use strict';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : document.documentElement.lang !== 'en');
  const W = (a, b) => (he() ? a : b);
  const ISO = (x) => '<bdi dir="ltr">' + x + '</bdi>';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const day = (d) => { const p = d.split('-'); return ISO(p[2] + '.' + p[1] + '.' + p[0].slice(2)); };
  const usd = (x) => ISO('$' + Number(x).toFixed(2));
  // key: [passed, not passed] in Hebrew, then English
  const T = {
    shake: ['היה ניעור (סעודה אחרונה)', 'אין ניעור בחודשים האחרונים', 'Shakeout found', 'No recent shakeout'],
    buyers: ['אחרי הניעור קונים עברו את הגבוה הקודם', 'הקונים לא עברו את הגבוה שלפני הניעור', 'Buyers took out the high before the shakeout', 'High before the shakeout not taken out'],
    first: ['LPS ראשון אחרי הניעור', 'זה לא ה-LPS הראשון אחרי הניעור', 'First LPS after the shakeout', 'Not the first LPS after the shakeout'],
    bars: ['הנסיגה נמשכת 2 עד 5 נרות', 'אורך הנסיגה לא מתאים (צריך 2 עד 5 נרות)', 'Pullback of 2–5 candles', 'Pullback length is not 2–5 candles'],
    smaller: ['הנסיגה קטנה מהירידה הקודמת', 'הנסיגה לא קטנה מהירידה הקודמת', 'Pullback smaller than the last decline', 'Pullback not smaller than the last decline'],
    half: ['הנסיגה קטנה מחצי מהעלייה האחרונה', 'הנסיגה גדולה מחצי מהעלייה האחרונה', 'Pullback under half of the last rise', 'Pullback over half of the last rise'],
    narrow: ['נרות הנסיגה צרים', 'נרות הנסיגה לא צרים', 'Narrow pullback candles', 'Pullback candles are not narrow'],
    seller: ['אין נר מוכרים גדול בנסיגה', 'יש נר מוכרים גדול בנסיגה', 'No big seller candle', 'Big seller candle in the pullback'],
    range: ['הטווח של החודשיים האחרונים לא רחב מדי', 'הטווח של החודשיים האחרונים רחב מדי', 'Two-month range not too wide', 'Two-month range too wide'],
    stretch: ['לא מתוחה מעל ממוצע 50', 'מתוחה מעל ממוצע 50', 'Not stretched above SMA50', 'Stretched above SMA50'],
    weekly: ['מגמה עולה בשבועי', 'השבועי לא במגמה עולה', 'Weekly up trend', 'No weekly up trend'],
    monthly: ['חודשי עולה ולא מתוח', 'החודשי חלש או מתוח', 'Monthly up, not stretched', 'Monthly weak or stretched'],
    earn: ['אין דוח בשבוע הקרוב', 'יש דוח בשבוע הקרוב', 'No earnings within a week', 'Earnings within a week'],
  };
  const KEYS = Object.keys(T);
  const say = (k, ok) => T[k][(he() ? 0 : 2) + (ok ? 0 : 1)];

  // the date next to each test; "as of" tests are a state on the closing day, not an event
  const STATE = { stretch: 1, weekly: 1, monthly: 1 };
  function when(r, k) {
    const w = (r.when || {})[k];
    if (!w) return '';
    const pre = k === 'earn' ? W('דוח צפוי: ', 'expected: ') : STATE[k] ? W('נכון ל-', 'as of ') : '';
    return '<span class="ss-when">' + pre + day(w[0]) + (w[1] && w[1] !== w[0] ? W(' עד ', ' to ') + day(w[1]) : '') + '</span>';
  }
  const item = (r, k, ok) => '<li' + (ok ? '' : ' class="bad"') + '><span>' + (ok ? '✓ ' : '✗ ') + say(k, ok) + '</span>' + when(r, k) + '</li>';

  function card(r) {
    const pass = r.grade === 'pass', t = r.tests;
    const bad = KEYS.filter((k) => t[k] === false), good = KEYS.filter((k) => t[k] === true);
    const facts = [];
    if (r.shakeout) facts.push(W('ניעור ב-', 'Shakeout ') + day(r.shakeout[0]) + W(' לשפל של ', ' to ') + usd(r.shakeout[1]));
    facts.push(W('שיא אחרון ב-', 'Last top ') + day(r.top[0]) + W(' במחיר ', ' at ') + usd(r.top[1]));
    facts.push(r.bars_n ? (r.bars_n === 1 ? W('נר נסיגה אחד מאז', 'one pullback candle since') : ISO(r.bars_n) + W(' נרות נסיגה מאז', ' pullback candles since')) : W('עדיין אין נסיגה', 'no pullback yet'));
    facts.push(ISO(r.off_high + '%') + W(' מתחת לשיא השנתי', ' below the 52-week high'));
    const li = bad.map((k) => item(r, k, false)).join('') +
      (t.earn === null ? '<li class="unk">? ' + W('תאריך הדוח לא ידוע, צריך לבדוק', 'Earnings date unknown, check it') + '</li>' : '');
    const plan = pass ? '<p class="ss-p"><b>' + W('לפי הספר: ', 'By the book: ') + '</b>' + W('כניסה מעל הנר האחרון ב-', 'entry above the last candle ') + usd(r.entry) + W(', סטופ ב-', ', stop ') + usd(r.stop) +
      W(' (מרחק ', ' (distance ') + ISO(((r.entry - r.stop) / r.entry * 100).toFixed(1) + '%') + ').</p>' : '';
    return '<article class="ss-card' + (pass ? ' pass' : '') + '"><div class="ss-top"><span class="ss-sym">' + ISO(esc(r.sym)) + '</span><span>' + ISO(esc(r.name)) + '</span><span>' + usd(r.close) + '</span><span class="ss-tag">' +
      (pass ? W('עומדת בכל המבחנים', 'Passes every test') : W('למעקב', 'Watch')) + '</span></div><p class="ss-p">' + facts.join(' · ') + '</p>' + plan +
      '<div class="ss-grid"><div class="ss-chart" data-tv="' + esc(r.tv) + '"></div><div>' +
      (li ? '<b>' + W('מה חסר', 'Missing') + '</b><ul class="ss-tests">' + li + '</ul>' : '') +
      '<details' + (pass ? ' open' : '') + '><summary>' + W('מה עבר (', 'Passed (') + ISO(good.length) + ')</summary><ul class="ss-tests">' + good.map((k) => item(r, k, true)).join('') + '</ul></details></div></div></article>';
  }

  function report(d) {
    const n = d.pass.length, m = d.market;
    let h = '<h3>' + (n ? W('עומדות בכל המבחנים: ', 'Pass every test: ') + ISO(n) : W('אין היום מניה שעומדת בכל המבחנים', 'No stock passes every test today')) + '</h3>';
    h += '<p class="ss-p">' + W('נתוני סגירה של ', 'Closing data of ') + day(d.date) + ' · ' + ISO(d.screened) + W(' מניות אחרי הסינון', ' stocks after the screen') + ' · ' + ISO(d.cand) + W(' קרובות לשיא השנתי ורחוקות מהשפל', ' near the high and far from the low') + ' · ' + ISO(d.checked) + W(' נבדקו נר אחר נר', ' checked candle by candle') + '</p>';
    if (m) h += '<p class="ss-p">' + W('מצב השוק (SPY): ', 'Market (SPY): ') + ISO((m.d3 > 0 ? '+' : '') + m.d3 + '%') + W(' בשלושה ימי מסחר. ', ' in three sessions. ') + (m.lps ? W('השוק נמצא בנסיגה מסודרת בעצמו.', 'The market itself is in an orderly pullback.') : W('השוק לא בנקודת LPS, ולכן לפי הצ\'קליסט גם מניה מושלמת מקבלת רבע סיכון.', 'The market is not at an LPS, so by the checklist even a perfect stock gets quarter risk.')) + '</p>';
    h += d.pass.map(card).join('');
    if (d.watch.length) h += '<h3>' + W('למעקב: ', 'Watch list: ') + ISO(d.watch.length) + (d.watch_total > d.watch.length ? W(' הקרובות ביותר מתוך ', ' closest of ') + ISO(d.watch_total) : '') + '</h3>' + d.watch.map(card).join('');
    if ((d.deals || []).length) h += '<p class="ss-p ss-mut">' + W('הוצאו מהרשימה, כי הן מתנהגות כמו מניות בהליך רכישה (קפיצה חדה ואחריה נרות זעירים): ', 'Left out, they trade like takeover targets (a jump, then tiny candles): ') + ISO(esc(d.deals.join(', '))) + '</p>';
    if (d.missing.length) h += '<p class="ss-p ss-mut">' + W('לא נבדקו (היסטוריה קצרה או נתונים חסרים): ', 'Not checked (short history or no data): ') + ISO(esc(d.missing.join(', '))) + '</p>';
    h += '<details class="ss-how"><summary>📖 ' + W('איך קוראים', 'How to read') + '</summary><p class="ss-p">' +
      W('הסינון: שווי מעל 300 מיליון דולר, עלייה של יותר מ-30% בשנה, מחיר מעל 3 דולר ומעל ממוצעי 50 ו-200, נפח ממוצע מעל 100 אלף. אחר כך כל מניה נבדקת מול כללי הספר. "למעקב" = היה ניעור והקונים חזרו, אבל עד שלושה מבחנים עוד לא עברו. המבחנים הם קירוב אוטומטי, ולכן תמיד מסתכלים בגרף לפני החלטה.',
        'Screen: cap over $300M, up more than 30% in a year, price over $3 and above SMA50/200, average volume over 100K. Each stock is then checked against the course rules. "Watch" = shakeout and buyers are there, up to three tests still fail. The tests are an automatic approximation: always look at the chart.') + '</p></details>';
    return h + '<p class="ss-p ss-mut">' + W('סריקה: Yahoo Finance, ', 'Scan: Yahoo Finance, ') + ISO(new Date(d.ts).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })) + W(' · גרפים: TradingView · לא ייעוץ השקעות.', ' · Charts: TradingView · Not investment advice.') + '</p>';
  }

  function chart(el) {
    if (el.firstChild) return;
    const sym = el.dataset.tv, c = document.createElement('div');
    c.className = 'tradingview-widget-container';
    c.innerHTML = '<div class="tradingview-widget-container__widget"></div><div class="tradingview-widget-copyright"><a href="https://www.tradingview.com/symbols/' + sym.replace(':', '-') + '/" rel="noopener nofollow" target="_blank">' + sym + ' chart</a> by TradingView</div>';
    const s = document.createElement('script');
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    s.async = true;
    s.text = JSON.stringify({ autosize: true, symbol: sym, interval: 'D', timezone: 'America/New_York', theme: 'light', style: '1', locale: he() ? 'he_IL' : 'en', allow_symbol_change: false, hide_side_toolbar: true, hide_volume: false, support_host: 'https://www.tradingview.com' });
    c.appendChild(s);
    el.appendChild(c);
  }

  let open = false, html = null;
  async function show(panel) {
    if (html === null) {
      panel.innerHTML = '<p class="ss-p">' + W('טוען…', 'Loading…') + '</p>';
      try {
        const r = await fetch('data/stockscan.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' });
        if (!r.ok) throw new Error(r.status);
        html = report(await r.json());
      } catch (_) { panel.innerHTML = '<p class="ss-p">' + W('הדוח לא נטען. נסה לרענן את הדף.', 'The report did not load. Try refreshing.') + '</p>'; return; }
    }
    panel.innerHTML = html;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); chart(e.target); } }), { rootMargin: '200px' });
    panel.querySelectorAll('.ss-chart').forEach((x) => io.observe(x));
  }
  function bind() {
    const btn = document.querySelector('#morning .mn-scan'), panel = document.getElementById('stockscan');
    if (!btn || !panel) return;
    const paint = () => { btn.textContent = W('מניות אחרי סריקה', 'Stocks after scan') + (open ? ' ▲' : ' ▼'); btn.setAttribute('aria-expanded', open); panel.hidden = !open; };
    btn.onclick = () => { open = !open; paint(); if (open) show(panel); };
    paint();
    if (open) show(panel);
  }
  document.addEventListener('morning:drawn', bind);
  bind();
})();
