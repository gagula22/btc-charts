/* stocks.js — stocks.html, "מניות לפי סקטורים" (asked by Moshe 2026-12-22; he chose the version with TradingView's prices).
 * Lists: data/stocksectors.json (scripts/stock_sectors.py). Prices: TradingView's free Market Data widget, charts: its Advanced Chart widget,
 * both embedded with their attribution line; no prices are stored on this site. ⭐ = also in data/stockscan.json ("מניות אחרי סינון").
 */
(function () {
  'use strict';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : true), W = (a, b) => (he() ? a : b), $ = (s, r) => (r || document).querySelector(s);
  const HE = { Technology: 'טכנולוגיה', Healthcare: 'בריאות', 'Financial Services': 'פיננסים', Energy: 'אנרגיה', Industrials: 'תעשייה', 'Communication Services': 'תקשורת', 'Consumer Cyclical': 'צריכה מחזורית', 'Consumer Defensive': 'צריכה בסיסית', 'Basic Materials': 'חומרי גלם', 'Real Estate': 'נדל"ן', Utilities: 'תשתיות' };
  const PER = [['יום אחרון', 'Last day'], ['שבוע', 'Week'], ['חודש', 'Month'], ['3 חודשים', '3 months']], PAGE = 30;
  // the widget's columns, left to right: its heading, Hebrew name, explanation (Hebrew, English)
  const HELP = [
    ['Value', 'מחיר', 'המחיר האחרון של המניה, בדולרים. האות D לידו אומרת שהנתון מתעדכן באיחור.', 'Last price in dollars. The small D means delayed data.'],
    ['Change', 'שינוי בדולרים', 'בכמה דולרים המניה עלתה או ירדה לעומת הסגירה של יום המסחר הקודם.', 'Change in dollars from the previous close.'],
    ['Chg%', 'שינוי באחוזים', 'אותו שינוי, באחוזים. זה המספר הנוח להשוואה בין מניות במחירים שונים.', 'The same change in percent. Best for comparing stocks.'],
    ['Open', 'פתיחה', 'המחיר בתחילת יום המסחר. מחיר נוכחי מעל הפתיחה אומר שהקונים היו חזקים יותר במהלך היום.', 'Price at the start of the session.'],
    ['High', 'גבוה', 'המחיר הגבוה ביותר באותו יום מסחר. זה הגבוה היומי, לא השנתי.', 'Highest price of the session (not of the year).'],
    ['Low', 'נמוך', 'המחיר הנמוך ביותר באותו יום מסחר. זה הנמוך היומי, לא השנתי.', 'Lowest price of the session (not of the year).'],
    ['Prev', 'סגירה קודמת', 'מחיר הסגירה של יום המסחר הקודם. ממנו מחשבים את השינוי.', 'Previous close; the change is measured from it.'],
    ['52W', 'מול השיא השנתי', 'איפה הסגירה האחרונה נמצאת ביחס למחיר הגבוה ביותר בשנה שלפניה. מינוס: כמה אחוזים מתחת לשיא. פלוס: המניה פרצה את השיא, ובכמה אחוזים היא מעליו. מתעדכן פעם ביום, אחרי הסגירה.', 'The last close against the highest price of the year before it. Minus: percent below that high. Plus: it broke out, percent above. Updated once a day.'],
    ['Name', 'שם המניה', 'הסימול והשם של החברה.', 'Symbol and company name.'],
  ];
  // headings that sort (shown in red): HELP index -> the orders a click goes through; the last click returns to the default order
  const SORT = { 1: ['up', 'down'], 2: ['up', 'down'], 7: ['high'], 8: ['abc'] };
  const turn = (k) => k[k.indexOf(order) + 1] || 'cap', arrow = (k) => (order === k[0] ? ' ▼' : order === k[1] ? ' ▲' : '');
  // order of the list: label, then compare; r[3], r[4], r[5] = the stock's place in the sector by day change, year change, distance from the high; r[6] = percent from the high
  const ORDER = {
    cap: ['שווי שוק: מהגדולה לקטנה', 'Market value: biggest first', null],
    up: ['העולות ביותר ביום האחרון, באחוזים', 'Top gainers, last session (%)', (a, b) => a[3] - b[3]],
    down: ['היורדות ביותר ביום האחרון, באחוזים', 'Top losers, last session (%)', (a, b) => b[3] - a[3]],
    year: ['החזקות ביותר בשנה', 'Strongest over a year', (a, b) => a[4] - b[4]],
    high: ['הקרובות ביותר לשיא השנתי', 'Closest to the 52-week high', (a, b) => a[5] - b[5]],
    abc: ['לפי סימול, A עד Z', 'By symbol, A to Z', (a, b) => a[0].localeCompare(b[0])],
  };
  const ISO = (x) => '<bdi dir="ltr">' + x + '</bdi>', esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pc = (x) => '<span class="' + (x > 0 ? 'g' : x < 0 ? 'r' : '') + '">' + ISO((x > 0 ? '+' : '') + x.toFixed(1) + '%') + '</span>';
  const vs = (r) => (r[6] == null ? '—' : (r[6] > 0 ? '+' : r[6] < 0 ? '−' : '') + Math.abs(r[6]).toFixed(1) + '%');
  const label = (s) => W(HE[s] || s, s), tv = (r) => r[1] + ':' + r[0].replace('-', '.');
  let D = null, STAR = new Set(), per = 2, open = null, page = 0, only = false, order = 'cap', sym = null, q = '', timer = 0, EX = null, rank = 'ch'; // EX: the additions of assets/stockmarket.js; rank: 'ch' (default) or 'watch'

  function tiles() {
    const g = $('#sx-grid');
    g.innerHTML = D.sectors.slice().sort((a, b) => (rank === 'watch' && EX ? EX.count(b.name) - EX.count(a.name) || EX.near(b.name) - EX.near(a.name) : b.ch[per] - a.ch[per])).map((s) => {
      const d = s.ch[per] - D.spy[per];
      return '<button type="button" class="sx-tile" data-s="' + esc(s.name) + '" aria-expanded="' + (open === s.name) + '"><span class="sx-h"><b>' + label(s.name) + '</b><span>' + ISO(s.stocks.length) + W(' מניות', ' stocks') + '</span></span><div class="sx-big">' + pc(s.ch[per]) + '</div><div class="sx-vs">' +
        (Math.abs(d) < 0.05 ? W('כמו SPY', 'Same as SPY') : '<b class="' + (d > 0 ? 'g">' + W('חזק', 'Stronger') : 'r">' + W('חלש', 'Weaker')) + '</b>' + W(' מ-SPY ב-', ' than SPY by ') + ISO(Math.abs(d).toFixed(1) + '%')) + '</div>' + (EX ? EX.tile(s.name) : '') + '</button>';
    }).join('') + (EX && EX.comTile ? EX.comTile(per, open === '@com') : '');
    g.querySelectorAll('.sx-tile').forEach((t) => { t.onclick = () => { open = open === t.dataset.s ? null : t.dataset.s; reset(); q = ''; $('#sx-q').value = ''; tiles(); if (open) $('[data-s="' + open + '"]').scrollIntoView({ block: 'nearest' }); }; });
    panel();
  }
  const reset = () => { page = 0; only = false; sym = null; };

  function panel() {
    const g = $('#sx-grid'), old = $('.sx-panel', g); if (old) old.remove(); hide();
    if (!open && !q) return;
    const p = document.createElement('section'); p.className = 'sx-panel';
    if (q) g.prepend(p);
    else { // right under the row of the chosen sector
      const all = [...g.querySelectorAll('.sx-tile')], t = all.find((x) => x.dataset.s === open), row = all.filter((x) => x.offsetTop === t.offsetTop);
      row[row.length - 1].after(p);
    }
    draw(p);
  }

  function draw(p) {
    if (open === '@com' && !q) { EX.comPanel(p, () => { open = null; tiles(); }); return; }
    let L = q ? D.sectors.flatMap((x) => x.stocks) : D.sectors.find((x) => x.name === open).stocks;
    if (q) { const k = q.toLowerCase(); L = L.filter((r) => r[0].toLowerCase().startsWith(k) || r[2].toLowerCase().includes(k)).sort((a, b) => (b[0].toLowerCase() === k) - (a[0].toLowerCase() === k)); }
    const stars = L.filter((r) => STAR.has(r[0])).length;
    if (only) L = L.filter((r) => STAR.has(r[0]));
    if (!q && ORDER[order][2]) L = L.slice().sort(ORDER[order][2]);
    const pages = Math.ceil(L.length / PAGE), now = L.slice(page * PAGE, page * PAGE + PAGE);
    p.innerHTML = '<div class="sx-ph"><h2>' + (q ? W('תוצאות חיפוש: ', 'Search results: ') + ISO(L.length) : label(open) + ' · ' + ISO(L.length) + W(' מניות', ' stocks')) + '</h2>' +
      (q ? '' : '<label class="sx-order">' + W('סדר: ', 'Order: ') + '<select id="sx-order">' + Object.keys(ORDER).map((k) => '<option value="' + k + '"' + (k === order ? ' selected' : '') + '>' + W(ORDER[k][0], ORDER[k][1]) + '</option>').join('') + '</select> <button type="button" class="sx-x" id="sx-def"' + (order === 'cap' ? ' disabled' : '') + '>↺ ' + W('ברירת מחדל', 'Default order') + '</button></label>') +
      (stars ? '<label><input type="checkbox" id="sx-only"' + (only ? ' checked' : '') + '> ' + W('רק ⭐ מניות אחרי סינון (', 'Only ⭐ stocks after screening (') + ISO(stars) + ')</label>' : '') + '<button type="button" class="sx-x sx-close">' + W('סגירה', 'Close') + ' ✕</button></div>' +
      (EX && !q ? EX.list(open) : '') + (now.length ? '<div class="sx-pick"><b>' + W('פתיחת גרף כאן בעמוד:', 'Open a chart here:') + '</b> ' + now.map((r) => '<button type="button" data-y="' + esc(r[0]) + '" title="' + esc(r[2]) + '" aria-expanded="false">' + ISO(esc(r[0])) + (STAR.has(r[0]) ? ' ⭐' : '') + '</button>').join('') + '</div><div class="sx-here"></div>' +
        '<div class="sx-help">' + W('מה אומרת כל עמודה:', 'What each column means:') + '<span class="sx-red">' + (q ? '' : W('כותרת אדומה = אפשר למיין', 'red heading = sortable')) + '</span>' + ' <span class="sx-small">' + W('(בסוגריים ליד הסימול: מול השיא השנתי) ', '(in brackets: vs the 52-week high) ') + '</span>' + HELP.map((c, i) => '<button type="button" data-h="' + i + '">' + (he() ? c[1] + ' ' + ISO('(' + c[0] + ')') : c[0]) + '</button>').join('') + '</div>' +
        '<div class="sx-table"><div class="sx-quotes" style="height:' + (now.length * 36 + 84) + 'px"></div>' +
        // our own column beside the widget: same heights (54px heading, 36px rows); each cell repeats the symbol so a row can never be misread
        '<div class="sx-col"><button type="button" class="sx-colh' + (q ? '' : ' sx-sort') + '" data-h="7">' + W('מול השיא השנתי', 'vs 52-week high') + (q ? '' : arrow(SORT[7])) + '</button>' + now.map((r) => '<div><b>' + esc(r[0]) + '</b><span class="' + (r[6] > 0 ? 'g' : r[6] < 0 ? 'r' : '') + '">' + vs(r) + '</span></div>').join('') + '</div></div>' : '<p class="sx-pick">' + W('לא נמצאה מניה כזאת ברשימה.', 'No such stock in the list.') + '</p>') +
      (pages > 1 ? '<div class="sx-pages"><button type="button" class="sx-x2" data-d="-1"' + (page ? '' : ' disabled') + '>' + W('הקודמות', 'Previous') + '</button><span>' + ISO((page * PAGE + 1) + '–' + (page * PAGE + now.length)) + W(' מתוך ', ' of ') + ISO(L.length) + '</span><button type="button" class="sx-x2" data-d="1"' + (page < pages - 1 ? '' : ' disabled') + '>' + W('הבאות', 'Next') + '</button></div>' : '');
    $('.sx-close', p).onclick = () => { open = null; q = ''; $('#sx-q').value = ''; tiles(); };
    const o = $('#sx-only', p); if (o) o.onchange = () => { only = o.checked; page = 0; sym = null; draw(p); };
    const by = (k) => { order = k; page = 0; sym = null; hide(); draw(p); };
    const sel = $('#sx-order', p); if (sel) { sel.onchange = () => by(sel.value); $('#sx-def', p).onclick = (e) => { e.preventDefault(); by('cap'); }; }
    p.querySelectorAll('.sx-x2').forEach((b) => { b.onclick = () => { page += +b.dataset.d; sym = null; draw(p); p.scrollIntoView({ block: 'start' }); }; });
    p.querySelectorAll('.sx-pick button, .sx-go').forEach((b) => { b.onclick = () => {
      const was = sym, here = $('.sx-here', p); if (!here) return; here.innerHTML = ''; p.querySelectorAll('.sx-pick button').forEach((x) => x.setAttribute('aria-expanded', 'false'));
      if (was === b.dataset.y) { sym = null; return; }
      sym = b.dataset.y; b.setAttribute('aria-expanded', 'true'); here.innerHTML = '<div class="sx-chart"></div>';
      const r = L.find((x) => x[0] === sym) || EX.find(open, sym);
      if (b.classList.contains('sx-go')) here.scrollIntoView({ block: 'start', behavior: 'smooth' });
      chart($('.sx-chart', here), tv(r)); if (EX && EX.card) EX.card(here, tv(r));
    }; });
    p.querySelectorAll('.sx-help button').forEach(help);
    const ch = $('.sx-colh', p); if (ch) { help(ch); if (!q) ch.addEventListener('click', () => by(turn(SORT[7]))); }
    const box = $('.sx-quotes', p); clearTimeout(timer);
    if (box) timer = setTimeout(() => { // while typing in the search box, wait for a pause
      embed(box, 'market-quotes', { width: '100%', height: '100%', symbolsGroups: [{ name: q ? 'Search' : open, symbols: now.map((r) => ({ name: tv(r), displayName: matchMedia('(max-width:1000px)').matches ? r[0] + ' (' + vs(r) + ')' : r[0] + ' · ' + r[2].slice(0, 28) })) }], showSymbolLogo: true, isTransparent: false, colorTheme: 'light', locale: 'en', largeChartUrl: new URL('chart.html', location.href).href }, 'https://www.tradingview.com/markets/stocks-usa/', 'Stock quotes');
      // the widget is a foreign frame, so the help sits in clear spots over its headings (columns of 75px from the right edge)
      HELP.slice(0, 7).forEach((c, i) => spot(i, c[0], ((6 - i) * 75 + 5) + 'px'));
      spot(8, 'Name', null);
      function spot(i, text, right) {
        const s = document.createElement('button'), k = !q && SORT[i]; s.type = 'button'; s.dataset.h = i; s.setAttribute('aria-label', text);
        s.className = 'sx-spot' + (k ? ' sx-sort' : '') + (right === null ? ' sx-first' : ''); if (right) s.style.right = right;
        if (k) { s.textContent = text + arrow(k); s.addEventListener('click', () => by(turn(k))); } else s.tabIndex = -1; // red = can be sorted
        if (i !== 8 || k) box.appendChild(s);
        help(s);
      }
    }, q ? 500 : 0);
  }

  const chart = (box, s) => embed(box, 'advanced-chart', { autosize: true, symbol: s, interval: 'D', timezone: 'America/New_York', theme: 'light', style: '1', locale: 'en', allow_symbol_change: false, hide_side_toolbar: false, hide_volume: false, support_host: 'https://www.tradingview.com' }, 'https://www.tradingview.com/symbols/' + s.replace(':', '-') + '/', s + ' chart');

  function embed(box, name, conf, url, text) {
    box.innerHTML = '<div class="sx-fall">' + W('טוען מ-TradingView…', 'Loading from TradingView…') + '</div><div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div><div class="tradingview-widget-copyright"><a href="' + url + '" rel="noopener nofollow" target="_blank">' + esc(text) + '</a> by TradingView</div></div>';
    const s = document.createElement('script'); s.src = 'https://s3.tradingview.com/external-embedding/embed-widget-' + name + '.js'; s.async = true; s.text = JSON.stringify(conf);
    s.onload = () => { const f = $('.sx-fall', box); if (f) f.remove(); };
    s.onerror = () => { $('.sx-fall', box).textContent = W('TradingView לא נטען. בדוק אם חוסם פרסומות חוסם אותו, ורענן את הדף.', 'TradingView did not load. Check your ad blocker and refresh.'); };
    $('.tradingview-widget-container', box).appendChild(s);
  }

  // ---- the explanation bubble: mouse, keyboard focus or a tap ----
  let tip = null;
  function hide() { if (tip) { tip.remove(); tip = null; } }
  function help(b) {
    const show = () => {
      hide(); const c = HELP[+b.dataset.h], r = b.getBoundingClientRect();
      tip = document.createElement('div'); tip.className = 'sx-tip'; tip.setAttribute('role', 'tooltip'); tip.dir = he() ? 'rtl' : 'ltr';
      tip.innerHTML = '<b>' + (he() ? c[1] + ' ' + ISO('(' + c[0] + ')') : c[0]) + '</b>' + W(c[2], c[3]) + (b.classList.contains('sx-sort') ? '<i>' + ({ 7: W('לחיצה ממיינת: הקרובות לשיא קודם. לחיצה נוספת מחזירה לברירת המחדל.', 'Click: closest to the high first. Click again: default order.'), 8: W('לחיצה ממיינת לפי סימול, A עד Z. לחיצה נוספת מחזירה לברירת המחדל.', 'Click: A to Z. Click again: default order.') }[b.dataset.h] || W('לחיצה ממיינת לפי אחוז השינוי: העולות קודם. לחיצה שנייה: היורדות קודם. שלישית: חזרה לברירת המחדל.', 'Click: gainers first. Second click: losers first. Third: default order.')) + '</i>' : '');
      document.body.appendChild(tip);
      const w = tip.offsetWidth, vw = document.documentElement.clientWidth;
      tip.style.left = Math.max(12, Math.min(vw - w - 12, r.left + r.width / 2 - w / 2)) + window.scrollX + 'px';
      tip.style.top = (r.top > tip.offsetHeight + 12 ? r.top - tip.offsetHeight - 8 : r.bottom + 8) + window.scrollY + 'px';
    };
    b.addEventListener('mouseenter', show); b.addEventListener('focus', show); b.addEventListener('click', show); b.addEventListener('mouseleave', hide); b.addEventListener('blur', hide);
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });

  function texts() {
    const seg = $('#sx-per'), f = $('#sx-q'), p = D.date.split('-');
    seg.setAttribute('aria-label', W('תקופה', 'Period')); f.placeholder = W('חיפוש מניה בכל הסקטורים, למשל NVDA', 'Find a stock in any sector, e.g. NVDA'); f.setAttribute('aria-label', f.placeholder);
    seg.innerHTML = PER.map((t, i) => '<button type="button" data-i="' + i + '" aria-pressed="' + (i === per) + '">' + W(t[0], t[1]) + '</button>').join('');
    seg.querySelectorAll('button').forEach((b) => { b.onclick = () => { per = +b.dataset.i; texts(); tiles(); }; });
    $('#sx-lper').textContent = W('שינוי המחיר לפי:', 'Price change over:');
    const rk = $('#sx-rank'), lb = $('#sx-lrank'); lb.parentNode.hidden = !EX; lb.textContent = W('איזה סקטור יופיע ראשון:', 'Which sector comes first:'); rk.setAttribute('aria-label', lb.textContent);
    rk.innerHTML = [['ch', 'המחיר עלה הכי הרבה', 'Price rose most'], ['watch', 'הכי הרבה מניות במעקב', 'Most stocks on the watch list']].map((t) => '<button type="button" data-r="' + t[0] + '" aria-pressed="' + (rank === t[0]) + '">' + W(t[1], t[2]) + '</button>').join('');
    rk.querySelectorAll('button').forEach((b) => { b.onclick = () => { rank = b.dataset.r; texts(); tiles(); }; });
    $('#sx-note').innerHTML = (rank === 'watch' ? W('ראשון מופיע הסקטור שיש בו הכי הרבה מניות במעקב מהסינון היומי (מקבץ = ' + ISO(3) + ' ומעלה)', 'First: the sector with most stocks on the watch list of the daily screen (cluster = 3 or more)')
      : W('ראשון מופיע הסקטור שהמחיר שלו עלה הכי הרבה ' + ['ביום המסחר האחרון', 'בשבוע האחרון', 'בחודש האחרון', 'ב-' + ISO(3) + ' החודשים האחרונים'][per] + ', ואחרון זה שירד הכי הרבה', 'First: the sector whose price rose most in the period; last: the one that fell most')) + W(' · לשם השוואה, המחיר של ' + ISO('SPY') + ' השתנה באותו זמן: ', ' · for comparison, SPY changed: ') + pc(D.spy[per]) + W(' · נתוני סגירה של ', ' · closing data of ') + ISO(p[2] + '.' + p[1] + '.' + p[0].slice(2)) + W(' · ביצועי הסקטור לפי תעודת הסל שלו (למשל ' + ISO('XLK') + ' לטכנולוגיה)', ' · sector performance by its ETF (e.g. XLK for technology)');
    $('#sx-foot').innerHTML = W('מניות ששוויין מעל 2 מיליארד דולר ונסחרות בבורסות ארה"ב · ⭐ = מופיעה גם ב"מניות אחרי סינון" · מחירים וגרפים: TradingView (באיחור) · רשימות וביצועי סקטורים: Yahoo Finance · לא ייעוץ השקעות.', 'US-listed stocks worth over $2B · ⭐ = also in "Stocks after screening" · prices and charts: TradingView (delayed) · lists and sector performance: Yahoo Finance · not investment advice.');
  }

  // for assets/stockmarket.js, which only adds to this page
  window.SX = { he, W, $, ISO, esc, pc, label, embed, chart, add: (x) => { EX = x; if (D) { texts(); tiles(); } } };
  if (window.I18N) window.I18N.apply();
  const get = (f) => fetch(f + '?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  Promise.all([get('data/stocksectors.json'), get('data/stockscan.json').catch(() => null)]).then(([d, s]) => {
    D = d; if (s) STAR = new Set(s.pass.concat(s.watch).map((r) => r.sym));
    $('#sx-q').oninput = (e) => { q = e.target.value.trim(); open = null; reset(); tiles(); };
    const cols = () => getComputedStyle($('#sx-grid')).gridTemplateColumns.split(' ').length; let n = cols();
    window.addEventListener('resize', () => { hide(); if (cols() !== n) { n = cols(); sym = null; panel(); } });
    document.querySelectorAll('.lang-btn').forEach((b) => { b.onclick = () => { window.I18N.set(he() ? 'en' : 'he'); sym = null; texts(); tiles(); }; });
    texts(); tiles();
  }).catch(() => { $('#sx-note').textContent = W('הנתונים לא נטענו. נסה לרענן את הדף.', 'The data did not load. Try refreshing.'); });
})();
