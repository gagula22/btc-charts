/* stockscan.js — button "מניות אחרי סינון" + folded report in the strip "בוקר טוב, מניות חמות" (asked by Moshe 2026-12-21).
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
  // key: [passed, not passed] in Hebrew, then English. Order and rules: the updated checklist of the book (see scripts/stock_scan.py)
  const T = {
    shake: ['סעודה אחרונה: ניסיון פריצה וירידה חזקה מהקודמות', 'אין סעודה אחרונה בחודשיים האחרונים', 'Last meal found', 'No recent last meal'],
    buyers: ['הקונים החזירו את המחיר לאותו גבוה', 'המחיר לא חזר לגבוה שלפני הסעודה האחרונה', 'Buyers brought price back to the high', 'Price did not return to the high'],
    first: ['LPS ראשון אחרי הסעודה האחרונה', 'זה לא ה-LPS הראשון אחרי הסעודה האחרונה', 'First LPS after the last meal', 'Not the first LPS after the last meal'],
    bars: ['הנסיגה נמשכת 2 עד 5 ימים', 'אורך הנסיגה לא מתאים (צריך 2 עד 5 ימים)', 'Pullback of 2–5 days', 'Pullback length is not 2–5 days'],
    smaller: ['הנסיגה קטנה מהירידה הקודמת', 'הנסיגה לא קטנה מהירידה הקודמת', 'Pullback smaller than the last decline', 'Pullback not smaller than the last decline'],
    half: ['הנסיגה פחות מחצי מהעלייה האחרונה', 'הנסיגה גדולה מחצי מהעלייה האחרונה', 'Pullback under half of the last rise', 'Pullback over half of the last rise'],
    narrow: ['נרות הנסיגה צרים מהממוצע', 'נרות הנסיגה לא צרים', 'Narrow pullback candles', 'Pullback candles are not narrow'],
    seller: ['אין נר מוכרים גדול בנסיגה', 'יש נר מוכרים גדול בנסיגה', 'No big seller candle', 'Big seller candle in the pullback'],
    decay: ['הירידה מנר לנר דועכת', 'הירידה מנר לנר מתחזקת', 'Each step down is weaker', 'Steps down are getting bigger'],
    month: ['הדשדוש נמשך חודש לפחות', 'הדשדוש קצר מחודש', 'Range of a month or more', 'Range shorter than a month'],
    range: ['הדשדוש הנוכחי צר מהקודם', 'הדשדוש הנוכחי לא צר מהקודם', 'Range narrower than the previous one', 'Range not narrower than the previous one'],
    near: ['קרובה לדשדוש האחרון', 'רחוקה מהדשדוש האחרון', 'Near the last range', 'Far from the last range'],
    high: ['עד 20% מהגבוה השנתי', 'רחוקה יותר מ-20% מהגבוה השנתי', 'Within 20% of the 52-week high', 'Over 20% below the 52-week high'],
    big: ['שבועי וחודשי בתחילת תנועה עולה', 'שבועי או חודשי חלש או מתוח', 'Weekly / monthly at the start of an up move', 'Weekly or monthly weak or stretched'],
    earn: ['אין דוח בשבוע הקרוב', 'יש דוח בשבוע הקרוב', 'No earnings within a week', 'Earnings within a week'],
  };
  // quality points: they rank, they never reject
  const Q = {
    third: ['הנסיגה פחות משליש מהעלייה', 'Pullback under a third'], tight: ['הדשדוש צר מ-25%', 'Range under 25%'], low80: ['מעל 80% מהשפל השנתי', 'Over 80% above the yearly low'],
    volume: ['נפח נמוך בנסיגה', 'Low volume pullback'], stop5: ['סטופ עד 5%', 'Stop within 5%'], rs: ['חזקה מ-SPY', 'Stronger than SPY'], peers: ['יש מניות בשלות נוספות בסקטור', 'More ripe stocks in the sector'],
  };
  const SEC = {
    'Basic Materials': 'חומרי גלם', 'Communication Services': 'תקשורת', 'Consumer Cyclical': 'צריכה מחזורית', 'Consumer Defensive': 'צריכה בסיסית', Energy: 'אנרגיה', 'Financial Services': 'פיננסים',
    Healthcare: 'בריאות', Industrials: 'תעשייה', 'Real Estate': 'נדל"ן', Technology: 'טכנולוגיה', Utilities: 'תשתיות',
  };
  const KEYS = Object.keys(T);
  const say = (k, ok) => T[k][(he() ? 0 : 2) + (ok ? 0 : 1)];

  // the date next to each test; "as of" tests are a state on the closing day, not an event
  const STATE = { near: 1, high: 1, big: 1 };
  function when(r, k) {
    const w = (r.when || {})[k];
    if (!w) return '';
    const pre = k === 'earn' ? W('דוח צפוי: ', 'expected: ') : STATE[k] ? W('נכון ל-', 'as of ') : '';
    return '<span class="ss-when">' + pre + day(w[0]) + (w[1] && w[1] !== w[0] ? W(' עד ', ' to ') + day(w[1]) : '') + '</span>';
  }
  const item = (r, k, ok) => '<li' + (ok ? '' : ' class="bad"') + '><span>' + (ok ? '✓ ' : '✗ ') + say(k, ok) + '</span>' + when(r, k) + '</li>';

  const pc = (x) => ISO((x > 0 ? '+' : '') + x + '%');
  function versus(r) {
    const s = r.rs;
    if (!s) return '';
    const name = { strong: W('חזקה מ-SPY', 'Stronger than SPY'), weak: W('חלשה מ-SPY', 'Weaker than SPY'), mixed: W('מעורב מול SPY', 'Mixed against SPY') }[s.say];
    const row = (t, a, b) => '<tr><td>' + t + '</td><td>' + pc(a) + '</td><td>' + pc(b) + '</td></tr>';
    return '<div class="ss-rs ' + s.say + '"><b>' + name + '</b><table><tr><th></th><th>' + ISO(esc(r.sym)) + '</th><th>SPY</th></tr>' + row(W('חודש', '1 month'), s.m1[0], s.m1[1]) + row(W('3 חודשים', '3 months'), s.m3[0], s.m3[1]) +
      row(W('בתיקון האחרון של השוק', 'In the last market dip') + '<br><small>' + day(s.dip[0]) + W(' עד ', ' to ') + day(s.dip[1]) + '</small>', s.dip[2], s.dip[3]) + '</table></div>';
  }

  function card(r) {
    const pass = r.grade === 'pass', t = r.tests;
    const bad = KEYS.filter((k) => t[k] === false), good = KEYS.filter((k) => t[k] === true);
    const facts = [];
    if (r.shakeout) facts.push(W('סעודה אחרונה ב-', 'Last meal ') + day(r.shakeout[0]) + W(' לשפל של ', ' to ') + usd(r.shakeout[1]));
    facts.push(W('שיא אחרון ב-', 'Last top ') + day(r.top[0]) + W(' במחיר ', ' at ') + usd(r.top[1]));
    facts.push(r.bars_n ? (r.bars_n === 1 ? W('נר נסיגה אחד מאז', 'one pullback candle since') : ISO(r.bars_n) + W(' נרות נסיגה מאז', ' pullback candles since')) : W('עדיין אין נסיגה', 'no pullback yet'));
    facts.push(ISO(r.off_high + '%') + W(' מתחת לשיא השנתי', ' below the 52-week high'));
    if (r.range) facts.push(W('דשדוש של ', 'range of ') + ISO(r.range[0]) + W(' ימי מסחר ברוחב ', ' sessions, width ') + ISO(r.range[1] + '%') + W(' (הקודם ', ' (previous ') + ISO(r.range[2] + '%') + ')');
    const li = bad.map((k) => item(r, k, false)).join('') +
      (t.earn === null ? '<li class="unk">? ' + W('תאריך הדוח לא ידוע, צריך לבדוק', 'Earnings date unknown, check it') + '</li>' : '');
    const plan = pass ? '<p class="ss-p"><b>' + W('לפי הספר: ', 'By the book: ') + '</b>' + W('כניסה מעל הנר האחרון ב-', 'entry above the last candle ') + usd(r.entry) + W(', סטופ ב-', ', stop ') + usd(r.stop) +
      W(' (מרחק ', ' (distance ') + ISO(((r.entry - r.stop) / r.entry * 100).toFixed(1) + '%') + W('). יעד ראשון, פי 3: ', '). First target, 3R: ') + usd(r.entry + 3 * (r.entry - r.stop)) +
      W('. נכנסים רק אם המחיר עובר את הכניסה. אם נפתחה בגאפ מעל ', '. Only if price crosses the entry. Skip it if it opens above ') + usd(r.entry + 0.5 * (r.entry - r.stop)) + W(', מוותרים.', '.') + '</p>' : '';
    const q = Object.keys(Q).filter((k) => (r.q || {})[k]);
    return '<article class="ss-card' + (pass ? ' pass' : '') + '"><div class="ss-top"><span class="ss-sym">' + ISO(esc(r.sym)) + '</span><span>' + ISO(esc(r.name)) + '</span><span class="ss-sec">' + (r.sector ? (he() ? SEC[r.sector] || esc(r.sector) : esc(r.sector)) : W('סקטור לא ידוע', 'Sector unknown')) + '</span><span>' + usd(r.close) + '</span><span class="ss-tag">' +
      (pass ? W('עומדת בכל המבחנים', 'Passes every test') : W('למעקב', 'Watch')) + '</span></div><p class="ss-p">' + facts.join(' · ') + '</p>' + plan +
      '<div class="ss-grid"><div class="ss-chart" data-tv="' + esc(r.tv) + '"></div><div>' + versus(r) +
      (li ? '<b>' + W('מה חסר', 'Missing') + '</b><ul class="ss-tests">' + li + '</ul>' : '') +
      '<details' + (pass ? ' open' : '') + '><summary>' + W('מה עבר (', 'Passed (') + ISO(good.length) + ')</summary><ul class="ss-tests">' + good.map((k) => item(r, k, true)).join('') + '</ul></details>' +
      '<p class="ss-p ss-q"><b>' + W('איכות: ', 'Quality: ') + ISO(q.length + '/' + Object.keys(Q).length) + '</b>' + (q.length ? ' · ' + q.map((k) => Q[k][he() ? 0 : 1]).join(' · ') : '') + '</p></div></div></article>';
  }

  // Why there is no report of this morning, or why it is partial (asked by Moshe 2027-01-01). d.state = data/scanstate.json: how the last scan ended.
  const WHY = {
    silent: ['אתר Yahoo, שממנו מגיעים הנתונים, לא ענה לבקשות שלנו', 'Yahoo, the source of the data, did not answer'],
    blocked: ['אתר Yahoo, שממנו מגיעים הנתונים, חסם אותנו לזמן מה בגלל יותר מדי בקשות', 'Yahoo, the source of the data, blocked us for a while (too many requests)'],
    late: ['אתר Yahoo עוד לא פרסם את נתוני הסגירה האחרונה', 'Yahoo has not published the last closing data yet'],
    few: ['אתר Yahoo שלח רק חלק מהנתונים', 'Yahoo sent only a part of the data'],
    error: ['הסריקה נעצרה בגלל תקלה', 'the scan stopped because of a fault'],
    norun: ['הסריקה עוד לא רצה', 'the scan has not run yet'],
  };
  const ilDay = (ts) => new Date(ts).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' }); // 2027-01-01
  // the last morning that should have a report: Tuesday to Saturday, from 07:00 Israel time, or earlier when today's scan already failed
  function lastScanDay(now, failedToday) {
    const hour = Number(new Date(now).toLocaleTimeString('en-GB', { timeZone: 'Asia/Jerusalem', hour: '2-digit' }).slice(0, 2));
    const noon = new Date(ilDay(now) + 'T12:00:00Z');
    if (hour < 7 && !failedToday) noon.setUTCDate(noon.getUTCDate() - 1);
    while (noon.getUTCDay() < 2) noon.setUTCDate(noon.getUTCDate() - 1);
    return noon.toISOString().slice(0, 10);
  }
  function notice(d, now) {
    const s = d.state || {}, failed = s.ok === false, morning = lastScanDay(now, failed && ilDay(s.ts) === ilDay(now));
    const why = (k) => W('כי ', 'because ') + (WHY[k] || WHY.error)[he() ? 0 : 1];
    if (ilDay(d.ts) < morning) {
      const k = failed && ilDay(s.ts) >= morning ? s.why : 'norun';
      return W('זה דוח קודם, לפי הסגירה של ', 'This is an earlier report, closing data of ') + day(d.date) + W('. אין דוח חדש, ', '. There is no new report, ') + why(k) + '.';
    }
    if (d.partial) return W('הדוח הזה חלקי: ', 'This report is partial: ') + ISO(d.partial.none) + W(' מתוך ', ' of ') + ISO(d.partial.of) + W(' מניות לא נבדקו, ', ' stocks were not checked, ') + why(d.partial.why) + W('. הסריקה הבאה תנסה להשלים אותו.', '. The next scan will try to complete it.');
    return '';
  }
  const warn = (d) => { const x = notice(d, Date.now()); return x ? '<span class="ss-warn">⚠️ ' + x + '</span>' : ''; };

  function report(d) {
    const n = d.pass.length, m = d.market;
    let h = '<h3>' + (n ? W('עומדות בכל המבחנים: ', 'Pass every test: ') + ISO(n) : W('אין היום מניה שעומדת בכל המבחנים', 'No stock passes every test today')) + '</h3>';
    h += '<p class="ss-p">' + '<b>' + W('הדוח ', 'Report ') + updated(d) + '</b> · ' + ISO(d.screened) + W(' מניות אחרי הסינון', ' stocks after the screen') + ' · ' + ISO(d.cand) + W(' קרובות לשיא השנתי ורחוקות מהשפל', ' near the high and far from the low') + ' · ' + ISO(d.checked) + W(' נבדקו נר אחר נר', ' checked candle by candle') + '</p>';
    if (m) h += '<p class="ss-p">' + W('מצב השוק (SPY): ', 'Market (SPY): ') + ISO((m.d3 > 0 ? '+' : '') + m.d3 + '%') + W(' בשלושה ימי מסחר. ', ' in three sessions. ') + (m.lps ? W('השוק עצמו בנסיגה מסודרת.', 'The market itself is in an orderly pullback.') : W('השוק עצמו לא ב-LPS. בצ\'קליסט המעודכן זה כבר לא תנאי חובה, אבל לפי כלל גודל הסיכון זה רבע סיכון.', 'The market is not at an LPS. The updated checklist no longer requires it, but the sizing rule says quarter risk.')) + '</p>';
    h += d.pass.map(card).join('');
    const more = d.watch.slice(TOP);
    if (d.watch.length) {
      h += '<h3>' + W('למעקב: ', 'Watch list: ') + ISO(d.watch.length) + '</h3><p class="ss-p">' + W('חסרים להן מבחן אחד או שניים. הסדר: קודם מי שחסר לה פחות, אחר כך ציון האיכות, ואחר כך הקרבה לשיא השנתי.', 'One or two tests are missing. Order: fewer missing first, then quality, then distance from the high.') + '</p>' + d.watch.slice(0, TOP).map(card).join('');
      if (more.length) h += '<details class="ss-more"><summary>' + W('הצג עוד ', 'Show ') + ISO(more.length) + W(' מניות למעקב: ', ' more: ') + ISO(esc(more.map((r) => r.sym).join(', '))) + '</summary>' + more.map(card).join('') + '</details>';
    }
    if ((d.deals || []).length) h += '<p class="ss-p ss-mut">' + W('הוצאו מהרשימה, כי הן מתנהגות כמו מניות בהליך רכישה (קפיצה חדה ואחריה נרות זעירים): ', 'Left out, they trade like takeover targets (a jump, then tiny candles): ') + ISO(esc(d.deals.join(', '))) + '</p>';
    if (d.missing.length) {
      const name = W('לא נבדקו (היסטוריה קצרה או נתונים חסרים): ', 'Not checked (short history or no data): '), list = ISO(esc(d.missing.join(', ')));
      h += d.missing.length > 30 ? '<details class="ss-how"><summary>' + name + ISO(d.missing.length) + W(' מניות', ' stocks') + '</summary><p class="ss-p ss-mut">' + list + '</p></details>' : '<p class="ss-p ss-mut">' + name + list + '</p>';
    }
    h += '<details class="ss-how"><summary>📖 ' + W('איך קוראים', 'How to read') + '</summary><p class="ss-p">' +
      W('הסינון: שווי מעל 300 מיליון דולר, עלייה של יותר מ-30% בשנה, מחיר מעל 3 דולר ומעל ממוצעי 50 ו-200, נפח ממוצע מעל 100 אלף. אחר כך כל מניה נבדקת מול כללי הספר. "למעקב" = הייתה סעודה אחרונה והקונים חזרו לגבוה, אבל חסרים לה מבחן אחד או שניים. נקודות האיכות רק מדרגות ולא פוסלות. המבחנים הם קירוב אוטומטי, ולכן תמיד מסתכלים בגרף לפני החלטה, ובודקים בעין אם זה הדשדוש הראשון או השני במגמה.',
        'Screen: cap over $300M, up more than 30% in a year, price over $3 and above SMA50/200, average volume over 100K. Each stock is then checked against the course rules. "Watch" = shakeout and buyers are there, one or two tests still fail. Quality points only rank. The tests are an automatic approximation: always look at the chart.') + '</p></details>';
    return warn(d) + h + '<p class="ss-p ss-mut">' + W('סריקה: Yahoo Finance, ', 'Scan: Yahoo Finance, ') + ISO(new Date(d.ts).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })) + W(' · גרפים: TradingView · לא ייעוץ השקעות.', ' · Charts: TradingView · Not investment advice.') + '</p>';
  }

  function chart(el) {
    if (el.firstChild) return;
    const sym = el.dataset.tv, c = document.createElement('div');
    c.className = 'tradingview-widget-container';
    c.innerHTML = '<div class="tradingview-widget-container__widget"></div><div class="tradingview-widget-copyright"><a href="https://www.tradingview.com/symbols/' + sym.replace(':', '-') + '/" rel="noopener nofollow" target="_blank">' + sym + ' chart</a> by TradingView</div>';
    const s = document.createElement('script');
    s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
    s.async = true;
    s.text = JSON.stringify({ autosize: true, symbol: sym, interval: 'D', timezone: 'America/New_York', theme: 'light', style: '1', locale: 'en', allow_symbol_change: false, hide_side_toolbar: true, hide_volume: false, support_host: 'https://www.tradingview.com' });
    c.appendChild(s);
    el.appendChild(c);
  }

  const TOP = 8; // open cards; the rest of the watch list is folded under them
  let open = false, html = null, loading = null;
  // one download for both the status line of the strip and the panel; a failed one is tried again on the next click
  function load() {
    const get = (name) => fetch('data/' + name + '.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    loading = loading || Promise.all([get('stockscan'), get('scanstate').catch(() => null)]).then(([d, state]) => ({ ...d, state })).catch((e) => { loading = null; throw e; });
    return loading;
  }
  const updated = (d) => W('עודכן ', 'updated ') + (window.MorningStamp ? window.MorningStamp(d.ts) : ISO(new Date(d.ts).toLocaleString('he-IL'))) + W(' · לפי הסגירה של ', ' · closing data of ') + day(d.date);
  async function status() {
    const el = document.querySelector('#morning .mn-scan-state');
    if (!el) return;
    try {
      const d = await load();
      el.innerHTML = warn(d) + '<b>' + W('מניות אחרי סינון: ', 'Stocks after screening: ') + '</b>' + updated(d) + ' · ' + (d.pass.length ? ISO(d.pass.length) + W(' עומדות בכל המבחנים', ' pass every test') : W('אין מניה שעומדת בכל המבחנים', 'none passes every test')) + ' · ' + ISO(d.watch.length) + W(' למעקב', ' to watch');
    } catch (_) { el.textContent = ''; }
  }
  // always on top of the opened panel, also when the report did not load (asked by Moshe 2026-12-22)
  const own = () => '<p class="ss-p"><a class="mn-btn" href="https://finviz.com/" target="_blank" rel="noopener">' + W('לסינון מניות באופן עצמאי באתר ' + ISO('finviz.com'), 'Screen stocks yourself on finviz.com') + ' ↗</a></p>';
  async function show(panel) {
    if (html === null) {
      panel.innerHTML = '<p class="ss-p">' + W('טוען…', 'Loading…') + '</p>';
      try {
        html = report(await load());
      } catch (_) { panel.innerHTML = own() + '<p class="ss-p">' + W('הדוח לא נטען. נסה לרענן את הדף.', 'The report did not load. Try refreshing.') + '</p>'; return; }
    }
    panel.innerHTML = own() + html;
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); chart(e.target); } }), { rootMargin: '200px' });
    panel.querySelectorAll('.ss-chart').forEach((x) => io.observe(x));
  }
  function bind() {
    const btn = document.querySelector('#morning .mn-scan'), panel = document.getElementById('stockscan');
    if (!btn || !panel) return;
    const paint = () => { btn.textContent = W('מניות אחרי סינון', 'Stocks after screening') + (open ? ' ▲' : ' ▼'); btn.setAttribute('aria-expanded', open); panel.hidden = !open; };
    btn.onclick = () => { open = !open; paint(); if (open) show(panel); };
    paint();
    status();
    if (open) show(panel);
  }
  document.addEventListener('morning:drawn', bind);
  bind();
})();
