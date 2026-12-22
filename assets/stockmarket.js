/* stockmarket.js — additions to stocks.html (approved by Moshe 2026-12-22): the market line, what our screen found in each sector, and
 * "does our screen really find good stocks". Data: data/stockmarket.json (scripts/stock_market.py, once a day) + data/stockscan.json.
 * It only adds to stocks.js through window.SX; when the data is missing the page looks as it did before. Every sentence says what moved,
 * how much and between which dates: Moshe asked for wording that anyone who reads it understands.
 */
(function () {
  'use strict';
  const X = window.SX; if (!X) return;
  const { he, W, $, ISO, esc, pc, label } = X, day = (d) => ISO(d.slice(8) + '.' + d.slice(5, 7) + '.' + d.slice(2, 4)), nums = (s) => s.replace(/(\d+[–-]\d+|\d+%?|LPS|SPY)/g, (z) => ISO(z));
  const sg = (n) => ISO(Number(n).toLocaleString('en'));
  let M = null, RIPE = {}, UP = null, up = null, uf = null, af = { g: 'all', s: 'all', n: 15, k: 'day' };
  const TN = {
    shake: ['סעודה אחרונה', 'last meal'], buyers: ['חזרה לגבוה', 'return to the high'], first: ['LPS ראשון', 'first LPS'], bars: ['נסיגה של 2–5 ימים', 'pullback of 2–5 days'], smaller: ['נסיגה קטנה מהקודמת', 'pullback smaller than the last one'],
    half: ['נסיגה עד חצי מהעלייה', 'pullback under half of the rise'], narrow: ['נרות צרים', 'narrow candles'], seller: ['בלי נר מוכרים גדול', 'no big seller candle'], decay: ['ירידה דועכת', 'fading decline'], month: ['דשדוש של חודש', 'range of a month'],
    range: ['דשדוש צר מהקודם', 'range narrower than the last'], near: ['קרובה לדשדוש', 'near the range'], high: ['עד 20% מהשיא', 'within 20% of the high'], big: ['שבועי וחודשי בתחילת עלייה', 'weekly and monthly starting up'], earn: ['אין דוח השבוע', 'no earnings this week'],
  };
  const tn = (k) => nums(W(TN[k][0], TN[k][1]));

  // ---- in each sector tile, and at the top of an open sector ----
  function tile(n) {
    const r = RIPE[n] || [], m = M.sectors[n]; if (!m) return '';
    return '<div class="sx-ripe"><div class="sx-r1"><span class="sx-n' + (r.length ? '' : ' z') + '">' + ISO(r.length) + '</span><span>' + W('מניות במעקב', 'on the watch list') + '</span>' + (r.length >= 3 ? '<em>' + W('מקבץ', 'cluster') + '</em>' : '') + '</div>' +
      '<div class="sx-r2"><span>' + W('עד 5% מהשיא השנתי', 'within 5% of the yearly high').replace('5%', ISO('5%')) + '</span><b>' + ISO(m.near + '%') + '</b></div><div class="sx-r2"><span>' + W('מעל ממוצע ', 'above average ') + ISO('50 / 150 / 200') + '</span><b>' + ISO(m.above.map((x) => x + '%').join(' / ')) + '</b></div></div>';
  }
  function list(n) {
    const r = RIPE[n] || [];
    if (!r.length) return '<div class="sx-rl"><b>' + W('מניות במעקב מהסינון היומי:', 'Watch list of the daily screen:') + '</b> ' + W('אין היום בסקטור הזה.', 'none in this sector today.') + '</div>';
    return '<div class="sx-rl"><b>' + ISO(r.length) + W(' מניות במעקב מהסינון היומי', ' on the watch list of the daily screen') + '</b> <span class="sx-nm">' + W('לחיצה על סימול פותחת גרף.', 'Click a symbol for its chart.') + '</span><table><tr><th>' + [W('מניה', 'Stock'), W('כמה מבחנים עברה', 'Tests passed'), W('איזה מבחן חסר לה', 'Missing test'), W('מתחת לשיא השנתי ב-', 'Below the yearly high by'), W('לעומת SPY', 'Against SPY')].join('</th><th>') + '</th></tr>' +
      r.map((x) => { const no = Object.keys(x.tests).filter((k) => x.tests[k] === false);
        return '<tr><td><button type="button" class="sx-go" data-y="' + esc(x.sym) + '">' + ISO(esc(x.sym)) + '</button> <span class="sx-nm">' + ISO(esc(x.name)) + '</span></td><td>' + ISO((15 - no.length) + '/15') + '</td><td>' + (no.length ? no.map(tn).join(' · ') : W('לא חסר כלום', 'nothing')) + '</td><td>' + ISO(x.off_high.toFixed(1) + '%') + '</td><td>' + (x.rs ? { strong: '<span class="g">' + W('חזקה', 'Stronger') + '</span>', weak: '<span class="r">' + W('חלשה', 'Weaker') + '</span>', mixed: W('מעורב', 'Mixed') }[x.rs.say] : '—') + '</td></tr>'; }).join('') + '</table></div>';
  }
  const find = (n, sym) => { const f = (RIPE[n] || []).find((x) => x.sym === sym); return f && [f.sym, f.tv.split(':')[0], f.name]; };

  // ---- the market line ----
  const ST = {
    stretched: ['מתוח', 'Stretched', 'o', 'המחיר קרוב לשיא ורחוק מאוד מעל ממוצע 50.', 'The price is near its high and far above the 50-day average.'],
    down: ['חלש', 'Weak', 'r', 'המחיר מתחת לממוצע 50 וגם מתחת לממוצע 200.', 'The price is below both the 50 and the 200-day averages.'],
    pullback: ['בתיקון', 'Pullback', 'o', 'המחיר מתחת לממוצע 50, אבל מעל ממוצע 200.', 'The price is below the 50-day average but above the 200-day one.'],
    range: ['דשדוש', 'Range', '', 'המחיר זז הצידה, קרוב לממוצע 50.', 'The price moves sideways near its 50-day average.'],
    up: ['מעל ממוצע 50', 'Above 50-day', 'g', 'המחיר מעל ממוצע 50.', 'The price is above its 50-day average.'],
  };
  const LN = [[50, '#1d4ed8'], [150, '#c2410c'], [200, '#4b5563']], ma = (i) => W('ממוצע ', 'Average ') + ISO(LN[i][0]);
  function run(k, s) {
    const n = Math.abs(k), b = M.breadth, to = day(M.date), up = k > 0;
    if (n === 1) return W('ביום המסחר האחרון (' + to + ') המחיר של ' + ISO(s) + ' נסגר ' + (up ? 'גבוה' : 'נמוך') + ' יותר מהיום שלפניו.', 'In the last session (' + to + ') ' + s + ' closed ' + (up ? 'higher' : 'lower') + ' than the day before.');
    const from = day(b[b.length - n][0]);
    return W('המחיר של ' + ISO(s) + (up ? ' עלה ' : ' ירד ') + ISO(n) + ' ימי מסחר ברצף, מ-' + from + ' עד ' + to + ': בכל יום הוא נסגר ' + (up ? 'גבוה' : 'נמוך') + ' יותר מהיום שלפניו.', s + (up ? ' rose ' : ' fell ') + n + ' sessions in a row, ' + from + ' to ' + to + ': each day closed ' + (up ? 'higher' : 'lower') + ' than the one before.');
  }
  function verdict() {
    const L = M.breadth[M.breadth.length - 1], mid = (L[1] + L[2] + L[3]) / 3, all = Object.values(M.idx), k = all.filter((m) => m.gap[1] > 0).length, s = M.idx.SPY.state;
    const a = mid < 40 ? ['רוב המניות נמצאות מתחת לממוצעים שלהן.', 'Most stocks are below their averages.'] : mid < 50 ? ['פחות מחצי מהמניות נמצאות מעל הממוצעים שלהן.', 'Fewer than half of the stocks are above their averages.'] : mid < 60 ? ['קצת יותר מחצי מהמניות נמצאות מעל הממוצעים שלהן.', 'Slightly more than half of the stocks are above their averages.'] : ['רוב המניות נמצאות מעל הממוצעים שלהן.', 'Most stocks are above their averages.'];
    const c = k === 0 ? ['כל ארבעת המדדים מתחת לממוצע 150.', 'All four indexes are below their 150-day average.'] : k === 4 ? ['כל ארבעת המדדים מעל ממוצע 150.', 'All four indexes are above their 150-day average.'] : [k + ' מתוך 4 המדדים מעל ממוצע 150.', k + ' of the 4 indexes are above their 150-day average.'];
    const e = s === 'stretched' ? ['השוק מתוח, ולפי הספר צריך עכשיו מניה מדויקת במיוחד.', 'The market is stretched: by the book, only a very precise stock will do.'] : mid < 50 || s === 'down' || s === 'pullback' ? ['השוק עדיין לא חזק. לפי הספר, במצב כזה בוחרים רק את המניות המדויקות ביותר, ואם אין כאלה לא מחפשים בכוח.', 'The market is not strong yet. By the book, take only the most precise stocks, and do not force a trade.'] : ['השוק תומך בעליות.', 'The market supports rising stocks.'];
    return [a, c, e].map((x) => nums(W(x[0], x[1]))).join(' ') + ' ' + W('זה מידע בלבד: השוק לא פוסל מניה.', 'Information only: the market does not reject a stock.');
  }
  // the two weeks, cut by sessions since the stock passed its high: the last 3 sessions, the 3 before them, the rest
  const part = (n) => (n < 3 ? 0 : n < 6 ? 1 : 2);
  function parts() {
    const from = new Date(Date.parse(M.date) - 13 * 864e5).toISOString().slice(0, 10), d = M.breadth.map((r) => r[0]).filter((x) => x >= from);
    return [d.slice(-3), d.slice(-6, -3), d.slice(0, -6)].map((x) => [x[0], x[x.length - 1]]);
  }
  const between = (p) => W('עברו בין ' + day(p[0]) + ' ל-' + day(p[1]), 'Passed ' + day(p[0]) + ' to ' + day(p[1]));
  const gone = (p) => { const a = Math.round((Date.parse(M.date) - Date.parse(p[1])) / 864e5), z = Math.round((Date.parse(M.date) - Date.parse(p[0])) / 864e5);
    return a ? W('לפני ' + ISO(a) + ' עד ' + ISO(z) + ' ימים', a + ' to ' + z + ' days ago') : W('ב-' + ISO(z + 1) + ' הימים האחרונים', 'in the last ' + (z + 1) + ' days'); };
  function twoWeeks() {
    if (!M.held || !M.held[2]) return '<div></div>';
    const [n, all, g] = M.held, p = parts(), col = ['#15803d', '#0f766e', '#4d7c0f'];
    return '<div class="mk-two"><h3>' + W('אילו מניות עברו את השיא השנתי ונשארו מעליו?', 'Which stocks passed their yearly high and stayed above it?') + '</h3><p class="sx-note">' +
      W(ISO(all) + ' מניות עברו בשבועיים האחרונים את המחיר הכי גבוה שלהן בשנה. ' + ISO(n) + ' מהן עדיין מעליו, והשאר חזרו לרדת מתחתיו. הפס מראה מתי ' + ISO(n) + ' המניות האלה עברו את השיא.', all + ' stocks passed their highest price of the year in the last two weeks. ' + n + ' are still above it, the rest fell back below. The bars show when those ' + n + ' passed it.') + ' <b>' + W('לחיצה על שורה פותחת את רשימת המניות.', 'Click a row for its stocks.') + '</b></p>' +
      p.map((x, i) => '<div class="mk-row"><button type="button" class="mk-a" data-i="held' + i + '" aria-expanded="' + (up === 'held' + i) + '"><i style="background:' + col[i] + '"></i><u>' + between(x) + '</u><small>' + gone(x) + '</small></button><div class="mk-bar"><i style="width:' + Math.round(100 * g[i] / Math.max(1, n)) + '%;background:' + col[i] + '"></i></div><b>' + ISO(g[i]) + '</b><small>' + W('מתוך ', 'of ') + ISO(n) + '</small></div>').join('') +
      '<div class="mk-hl"><p><b class="g">' + ISO(n) + '</b> ' + W('מניות עברו את השיא השנתי בשבועיים האחרונים ועדיין מעליו.', 'stocks passed the yearly high in the last two weeks and are still above it.') + ' <button type="button" class="mk-a" data-i="held" aria-expanded="' + (up === 'held') + '"><u>' + W('הצגת כל הרשימה', 'Show the whole list') + '</u></button></p><p class="sx-nm">' + W('נבדק לפי מחיר הסגירה של ', 'By the close of ') + day(M.date) + '.</p></div></div>';
  }
  function market() {
    const b = M.breadth, L = b[b.length - 1], was = b[Math.max(0, b.length - 22)];
    const card = ([s, name]) => { const m = M.idx[s], t = ST[m.state];
      return '<div class="mk-c"><div class="mk-h"><b>' + ISO(s) + '</b><span>' + name + '</span><em class="' + t[2] + '">' + nums(W(t[0], t[1])) + '</em></div><p class="mk-p">' + nums(W(t[3], t[4])) + '</p><p class="mk-p">' +
        (m.off < -0.05 ? '<b class="r">' + ISO(Math.abs(m.off).toFixed(1) + '%') + W(' מתחת', ' below') + '</b> ' + W('למחיר הכי גבוה שלו בשנה האחרונה.', 'its highest price of the last year.') : '<b class="g">' + W('במחיר הכי גבוה', 'At the highest price') + '</b> ' + W('שלו בשנה האחרונה.', 'of the last year.')) + '</p><p class="mk-p">' + run(m.run, s) + '</p><table><tr><th colspan="3">' + W('המחיר לעומת הממוצע שלו:', 'The price against its average:') + '</th></tr>' +
        LN.map((l, i) => '<tr><td>' + ma(i) + '</td><td>' + (m.gap[i] >= 0 ? '<span class="g">' + W('מעל', 'above') + '</span>' : '<span class="r">' + W('מתחת', 'below') + '</span>') + '</td><td>' + pc(m.gap[i]) + '</td></tr>').join('') + '</table></div>'; };
    $('#mk').innerHTML = '<h2 class="sx-t">' + W('מצב השוק: האם הבורסה חזקה או חלשה עכשיו?', 'The market: strong or weak right now?') + '</h2><p class="sx-note">' + W('ארבעה מדדים שמייצגים את הבורסה בארה"ב. כל המספרים לפי הגרף היומי, נכון לסגירה של ', 'Four indexes of the US market. Daily chart, as of the close of ') + day(M.date) + '.</p><div class="mk-g">' +
      [['SPY', ISO('S&amp;P 500')], ['QQQ', W('נאסד"ק ', 'Nasdaq ') + ISO(100)], ['DIA', W('דאו ג\'ונס', 'Dow Jones')], ['IWM', W('ראסל ', 'Russell ') + ISO(2000)]].map(card).join('') + '</div><div class="mk-b"><div><h3>' + W('כמה מהמניות בבורסה חזקות עכשיו?', 'How many stocks are strong right now?') + '</h3><p class="sx-note">' +
      W(sg(M.n) + ' מניות גדולות (שווי מעל ' + ISO(2) + ' מיליארד דולר). הפס מראה לכמה מהן יש מחיר גבוה מהממוצע שלהן.', sg(M.n) + ' large stocks (over $2B). The bar shows how many trade above their own average.') + ' <b>' + W('לחיצה על ממוצע פותחת את רשימת המניות שמעליו.', 'Click an average for the list of stocks above it.') + '</b></p>' +
      LN.map((l, i) => '<div class="mk-row"><button type="button" class="mk-a" data-i="' + i + '" aria-expanded="' + (up === i) + '"><i style="background:' + l[1] + '"></i><u>' + ma(i) + '</u></button><div class="mk-bar"><i style="width:' + L[i + 1] + '%;background:' + l[1] + '"></i></div><b>' + ISO(L[i + 1] + '%') + '</b><small>' + W('לפני חודש: ', 'a month ago: ') + ISO(was[i + 1] + '%') + '</small>' + (M.days ? '<p class="mk-d">' + W('חצי מהמניות שמעליו נמצאות שם כבר ' + ISO(M.days[i]) + ' ימי מסחר ברצף או יותר.', 'Half of the stocks above it have been there for ' + M.days[i] + ' sessions in a row or more.') + '</p>' : '') + '</div>').join('') +
      '<div class="mk-hl">' + [['high', M.nh, 'g', 'מניות עברו את המחיר הכי גבוה שלהן בשנה האחרונה (שיא שנתי חדש)', 'stocks passed their highest price of the last year (new yearly high)'], ['low', M.nl, 'r', 'מניות ירדו מתחת למחיר הכי נמוך שלהן בשנה האחרונה (שפל שנתי חדש)', 'stocks fell below their lowest price of the last year (new yearly low)']].map((t) =>
        '<p><b class="' + t[2] + '">' + ISO(t[1]) + '</b> ' + W(t[3], t[4]) + '. <button type="button" class="mk-a" data-i="' + t[0] + '" aria-expanded="' + (up === t[0]) + '"><u>' + W('הצגת הרשימה', 'Show the list') + '</u></button></p>').join('') + '<p class="sx-nm">' + W('שני המספרים הם על יום המסחר האחרון, ', 'Both numbers are about the last session, ') + day(M.date) + '.</p></div></div>' + twoWeeks() + '</div><div id="mk-up"></div>' +
      '<div class="sx-now"><b>' + W('מה זה אומר עכשיו:', 'What it means now:') + '</b> ' + verdict() + '</div><details class="sx-how"><summary>📖 ' + W('איך קוראים', 'How to read') + '</summary><ul>' + [
        ['<b>הממוצעים</b> מחושבים לפי הגרף היומי: ממוצע של מחירי הסגירה ב-50, 150 ו-200 ימי המסחר האחרונים.', '<b>The averages</b> are of the daily closes of the last 50, 150 and 200 sessions.'],
        ['<b>דוגמה:</b> אם ליד ממוצע 50 כתוב "מתחת" ו-1.3%, המחיר היום נמוך ב-1.3% מהמחיר הממוצע של 50 הימים האחרונים.', '<b>Example:</b> "below" and 1.3% next to Average 50: today\'s price is 1.3% under the average price of the last 50 days.'],
        ['<b>מתוח</b>: עד 3% מהשיא ורחוק מאוד מעל ממוצע 50. <b>דשדוש</b>: תנועה צרה סביב ממוצע 50. <b>בתיקון</b>: מתחת לממוצע 50 ומעל 200. <b>חלש</b>: מתחת לשניהם.', '<b>Stretched</b>: within 3% of the high and far above Average 50. <b>Range</b>: narrow moves around it. <b>Pullback</b>: below 50, above 200. <b>Weak</b>: below both.'],
        ['<b>אחוז המניות מעל הממוצע</b> מראה אם כל השוק עולה או רק כמה מניות גדולות.', '<b>Percent of stocks above the average</b> shows whether the whole market rises or only a few large stocks.'],
        ['הסינון היומי משתמש בממוצעים 50 ו-200, כמו בספר. ממוצע 150 מוצג כמידע נוסף ולא מסנן מניות.', 'The daily screen uses the 50 and 200-day averages. The 150-day one is extra information and filters nothing.'],
      ].map((t) => '<li>' + W(t[0], t[1]).replace(/(\d+(?:\.\d+)?%?)/g, (z) => ISO(z)) + '</li>').join('') + '</ul></details>';
    $('#mk').querySelectorAll('.mk-a').forEach((a) => { a.onclick = () => {
      const v = isNaN(a.dataset.i) ? a.dataset.i : +a.dataset.i; up = up === v ? null : v; uf = { s: 'all', q: '', k: String(up).startsWith('held') ? 'new' : 'far', n: 30 };
      $('#mk').querySelectorAll('.mk-a').forEach((z) => z.setAttribute('aria-expanded', z.dataset.i === String(up))); above();
    }; });
    above();
  }

  // ---- the stocks above one average: data/stockabove.json, loaded on the first click. Row: [exchange:symbol, name, sector, % from 50, 150, 200, 1 / -1 = passed the
  // yearly high / low in the last session, close against that old price in %, and for stocks
  // that passed the yearly high in the last two weeks and stayed above it: [day it passed, sessions since, close against that high in %, sessions
  // that closed above it], and last: sessions in a row above the 50, 150, 200-day average] ----
  function above() {
    const box = $('#mk-up'); if (up === null) { box.innerHTML = ''; return; }
    if (!UP) {
      box.innerHTML = '<div class="sx-now">' + W('טוען את הרשימה…', 'Loading the list…') + '</div>';
      get('data/stockabove.json').then((d) => { UP = d; above(); }).catch(() => { if (up !== null) box.innerHTML = '<div class="sx-now">' + W('הרשימה לא נטענה. נסה לרענן את הדף.', 'The list did not load. Try refreshing.') + '</div>'; });
      return;
    }
    const hi = up === 'high', lo = up === 'low', two = String(up).startsWith('held'), grp = two && up.length > 4 ? +up[4] : null, c = hi || lo ? 7 : two ? 10 : 3 + up, av = !hi && !lo && !two, all = UP.rows.filter((r) => (two ? r[8] && (grp === null || part(r[8][1]) === grp) : hi ? r[6] === 1 : lo ? r[6] === -1 : r[c] > 0)).map((r) => (two ? r.concat(r[8][2]) : r)), sy = (r) => r[0].split(':')[1], stars = new Set(Object.values(RIPE).flat().map((x) => x.tv));
    const since = (r) => { const n = Math.round((Date.parse(UP.date) - Date.parse(r[8][0])) / 864e5); return n === 0 ? W('עברה ביום המסחר האחרון', 'the last session') : n === 1 ? W('יום אחד', '1 day') : W(ISO(n) + ' ימים', n + ' days'); };
    const opt = (v, t, k) => '<option value="' + esc(v) + '"' + (v === k ? ' selected' : '') + '>' + t + '</option>';
    box.innerHTML = '<section class="mk-list"><div class="sx-ph"><h3>' + (two ? W(sg(all.length) + (grp === null ? ' מניות שעברו את השיא השנתי שלהן בשבועיים האחרונים ועדיין נמצאות מעליו' : ' מניות שעברו את השיא השנתי שלהן בין ' + day(parts()[grp][0]) + ' ל-' + day(parts()[grp][1]) + ' ועדיין נמצאות מעליו'), sg(all.length) + (grp === null ? ' stocks that passed their yearly high in the last two weeks and are still above it' : ' stocks that passed their yearly high ' + day(parts()[grp][0]) + ' to ' + day(parts()[grp][1]) + ' and are still above it')) : hi ? W(sg(all.length) + ' מניות שעברו את השיא השנתי שלהן ב-' + day(UP.date), sg(all.length) + ' stocks that passed their yearly high on ' + day(UP.date)) : lo ? W(sg(all.length) + ' מניות שירדו מתחת לשפל השנתי שלהן ב-' + day(UP.date), sg(all.length) + ' stocks that fell below their yearly low on ' + day(UP.date)) : W(sg(all.length) + ' מניות שהמחיר שלהן מעל ' + ma(up), sg(all.length) + ' stocks above ' + ma(up))) + '</h3><button type="button" class="sx-x">' + W('סגירה', 'Close') + ' ✕</button></div>' +
      '<div class="ar-f"><label>' + W('סקטור: ', 'Sector: ') + '<select data-u="s">' + opt('all', W('כל הסקטורים', 'All sectors'), uf.s) + Object.keys(M.sectors).map((s) => opt(s, label(s) + ' (' + all.filter((r) => r[2] === s).length + ')', uf.s)).join('') + '</select></label><label>' + W('סדר: ', 'Order: ') + '<select data-u="k">' + (two ? opt('new', W('עברו את השיא לאחרונה', 'Passed the high most recently'), uf.k) + opt('old', W('נסגרו מעל השיא הכי הרבה ימים', 'Most days closed above the high'), uf.k) : '') + (av ? opt('long', W('הכי הרבה ימים מעל הממוצע', 'Most days above the average'), uf.k) + opt('fresh', W('עלו מעל הממוצע לאחרונה', 'Rose above the average most recently'), uf.k) : '') + opt('far', hi || two ? W('עברו את השיא הכי הרבה', 'Farthest above the old high') : lo ? W('ירדו מתחת לשפל הכי הרבה', 'Farthest below the old low') : W('הכי רחוקות מעל הממוצע', 'Farthest above the average'), uf.k) + opt('near', hi || two ? W('הכי קרובות לשיא הקודם', 'Closest to the old high') : lo ? W('הכי קרובות לשפל הקודם', 'Closest to the old low') : W('הכי קרובות לממוצע', 'Closest to the average'), uf.k) + opt('abc', W('לפי סימול, A עד Z', 'By symbol, A to Z'), uf.k) + '</select></label>' +
      '<input class="sx-find" type="search" placeholder="' + W('חיפוש מניה ברשימה', 'Find a stock in the list') + '" aria-label="' + W('חיפוש מניה ברשימה', 'Find a stock in the list') + '"></div><div class="mk-rows"></div></section>';
    const rows = () => {
      const q = uf.q.toLowerCase(), L = all.filter((r) => (uf.s === 'all' || r[2] === uf.s) && (!q || sy(r).toLowerCase().startsWith(q) || r[1].toLowerCase().includes(q)));
      L.sort(uf.k === 'long' ? (a, b) => b[9][up] - a[9][up] || b[c] - a[c] : uf.k === 'fresh' ? (a, b) => a[9][up] - b[9][up] || b[c] - a[c] : uf.k === 'new' ? (a, b) => a[8][1] - b[8][1] || b[c] - a[c] : uf.k === 'old' ? (a, b) => b[8][3] - a[8][3] || b[c] - a[c] : uf.k === 'abc' ? (a, b) => sy(a).localeCompare(sy(b)) : (uf.k === 'near') !== lo ? (a, b) => a[c] - b[c] : (a, b) => b[c] - a[c]);
      const el = $('.mk-rows', box);
      el.innerHTML = L.length ? '<div class="ar-w"><table class="ar-t"><tr><th>' + W('מניה (לחיצה פותחת גרף)', 'Stock (click for its chart)') + '</th><th>' + W('סקטור', 'Sector') + '</th>' + (av ? '<th class="on">' + W('כמה ימי מסחר ברצף המחיר מעל ', 'Sessions in a row above ') + ma(up) + '</th>' : '') + (two ? '<th class="on">' + W('באיזה יום עברה את השיא', 'Day it passed the high') + '</th><th class="on">' + W('כמה ימים עברו מאז', 'Time since then') + '</th><th class="on">' + W('כמה ימים נסגרה מעל השיא', 'Days it closed above the high') + '</th><th>' + W('מחיר הסגירה לעומת השיא', 'Close against the high') + '</th>' : hi || lo ? '<th class="on">' + (hi ? W('מחיר הסגירה לעומת השיא הקודם', 'Close against the old high') : W('מחיר הסגירה לעומת השפל הקודם', 'Close against the old low')) + '</th>' : '') + LN.map((l, i) => '<th' + (i === up ? ' class="on"' : '') + '>' + W('המחיר לעומת ', 'Price against ') + ma(i) + '</th>').join('') + '</tr>' +
        L.slice(0, uf.n).map((r) => '<tr><td><button type="button" class="sx-go" data-tv="' + esc(r[0]) + '">' + ISO(esc(sy(r))) + '</button> <span class="sx-nm">' + ISO(esc(r[1])) + '</span>' + (stars.has(r[0]) ? ' ⭐' : '') + '</td><td>' + label(r[2]) + '</td>' + (av ? '<td class="on">' + (r[9][up] >= 500 ? W('יותר מ-' + ISO(500), 'over 500') : ISO(r[9][up])) + '</td>' : '') + (two ? '<td class="on">' + day(r[8][0]) + '</td><td class="on">' + since(r) + '</td><td class="on">' + W(ISO(r[8][3]) + ' מתוך ' + ISO(r[8][1] + 1) + ' ימי מסחר', r[8][3] + ' of ' + (r[8][1] + 1) + ' sessions') + '</td>' : '') + (two ? [10, 3, 4, 5] : hi || lo ? [7, 3, 4, 5] : [3, 4, 5]).map((k) => '<td' + (k === c && !two ? ' class="on"' : '') + '>' + (r[k] == null ? '—' : pc(r[k])) + '</td>').join('') + '</tr>').join('') + '</table></div>' +
        '<p class="sx-note">' + (av ? W('ימי מסחר ברצף: כמה ימים אחד אחרי השני מחיר הסגירה היה מעל הממוצע, עד ' + day(UP.date) + '. אם המניה נסגרת יום אחד מתחתיו, הספירה מתחילה מחדש. ', 'Sessions in a row: how many days one after the other closed above the average, up to ' + day(UP.date) + '. One close below it restarts the count. ') : two ? W('השיא כאן הוא המחיר הכי גבוה בשנה שלפני השבועיים האלה. היום שבו המניה עברה אותו הוא היום הראשון שבו המחיר היה מעליו, גם אם רק במהלך היום. "עדיין מעליו" נבדק לפי מחיר הסגירה האחרון. הימים שעברו נספרים עד ' + day(UP.date) + '. דוגמה: ' + ISO('2') + ' מתוך ' + ISO('10') + ' אומר שמאז שהמניה עברה את השיא היו ' + ISO('10') + ' ימי מסחר, ורק ב-' + ISO('2') + ' מהם מחיר הסגירה היה מעליו. ', 'The high is the highest price of the year before these two weeks. The day a stock passed it is the first day its price was above it, even only during the day. "Still above" is checked by the last close. Days are counted up to ' + day(UP.date) + '. Example: 2 of 10 means that in the 10 sessions since it passed the high, only 2 closed above it. ') : hi ? W('השיא נבדק לפי המחיר הגבוה ביותר במהלך היום. מינוס אומר שהמניה עברה את השיא במהלך היום, אבל נסגרה מתחתיו. ', 'Checked by the highest price of the day. A minus means the stock passed the old high during the day but closed below it. ') : lo ? W('השפל נבדק לפי המחיר הנמוך ביותר במהלך היום. פלוס אומר שהמניה ירדה מתחת לשפל במהלך היום, אבל נסגרה מעליו. ', 'Checked by the lowest price of the day. A plus means the stock fell under the old low during the day but closed above it. ') : '') + W('מוצגות ' + sg(Math.min(uf.n, L.length)) + ' מתוך ' + sg(L.length) + ' · בעמודות הממוצעים: פלוס = המחיר מעל הממוצע, מינוס = מתחתיו · ⭐ = גם ברשימת "מניות אחרי סינון" · לפי הסגירה של ', 'Showing ' + Math.min(uf.n, L.length) + ' of ' + L.length + ' · plus = above the average, minus = below it · ⭐ = also in "Stocks after screening" · close of ') + day(UP.date) + '</p>' + (L.length > uf.n ? '<p class="ar-m"><button type="button" class="sx-x mk-more">' + W('עוד ' + ISO(50) + ' מניות', '50 more') + '</button></p>' : '') : '<p class="sx-note">' + W('לא נמצאה מניה כזאת ברשימה.', 'No such stock in the list.') + '</p>';
      el.querySelectorAll('.sx-go').forEach((g) => { g.onclick = () => toggle(el, g, two ? 9 : 6); });
      const m = $('.mk-more', el); if (m) m.onclick = () => { uf.n += 50; rows(); };
    };
    box.querySelectorAll('select').forEach((s) => { s.onchange = () => { uf[s.dataset.u] = s.value; uf.n = 30; rows(); }; });
    const f = $('.sx-find', box); f.value = uf.q; f.oninput = () => { uf.q = f.value.trim(); uf.n = 30; rows(); };
    $('.sx-ph .sx-x', box).onclick = () => $('#mk').querySelector('.mk-a[aria-expanded=true]').click();
    rows();
  }
  function toggle(box, g, span) { // the chart opens in the table, right under the stock
    const tr = g.closest('tr'), was = tr.nextElementSibling && tr.nextElementSibling.classList.contains('ar-ch'); box.querySelectorAll('.ar-ch').forEach((z) => z.remove()); if (was) return;
    const n = document.createElement('tr'); n.className = 'ar-ch'; n.innerHTML = '<td colspan="' + span + '"><div class="sx-chart"></div></td>'; tr.after(n); X.chart($('.sx-chart', n), g.dataset.tv);
  }

  // ---- does our screen really find good stocks ----
  const HOW = { '3R': ['הצליחה: רווח של פי 3 מהסיכון', 'Worked: gained 3 times the risk', 'g'], stop: ['הפסידה: ירדה עד הסטופ', 'Lost: fell to the stop', 'r'], none: ['לא קונים: המחיר לא הגיע לנקודת הכניסה', 'No trade: the entry price was not reached', ''], open: ['נשארה פתוחה אחרי חודש', 'Still open after a month', ''] };
  const rate = (s) => (s.r3 + s.stop ? Math.round(100 * s.r3 / (s.r3 + s.stop)) : null);
  function archive() {
    const S = M.sum, w = rate(S.watch), r0 = rate(S.rest), ex = M.archive.filter((r) => r.how === '3R' && r.now > 0).pop(), num = (n) => ISO(n);
    const row = (t, s, c) => { const k = s.r3 + s.stop, p = rate(s); return '<tr' + (c ? ' class="' + c + '"' : '') + '><td>' + t + '</td><td>' + sg(s.n) + '</td><td>' + sg(k) + '</td><td>' + sg(s.r3) + (k ? ' (' + ISO(p + '%') + ')' : '') + '</td><td>' + sg(s.stop) + (k ? ' (' + ISO((100 - p) + '%') + ')' : '') + '</td></tr>'; };
    const better = w - r0 >= 3, enough = w >= 25;
    const head = better && enough ? ['התשובה כרגע: כן, בתקופה הזאת.', 'The answer right now: yes, in this period.'] : better ? ['התשובה כרגע: רק חלקית.', 'The answer right now: only partly.'] : ['התשובה כרגע: עדיין לא.', 'The answer right now: not yet.'];
    const tail = better ? ['כלומר הסינון בחר טוב יותר' + (enough ? '.' : ', אבל עוד לא מספיק כדי להרוויח.'), 'so the screen picked better' + (enough ? '.' : ', but not enough to profit.')] : ['כלומר הסינון לא בחר טוב יותר.', 'so the screen did not pick better.'];
    let A = M.archive.filter((r) => (af.g === 'all' || r.g === af.g) && (af.s === 'all' || r.sector === af.s));
    A = A.slice().sort(af.k === 'max' ? (a, b) => b.max30 - a.max30 : af.k === 'now' ? (a, b) => b.now - a.now : (a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.max30 - a.max30));
    const opt = (v, t, c) => '<option value="' + esc(v) + '"' + (v === c ? ' selected' : '') + '>' + t + '</option>', hd = (k, t) => '<th><button type="button" class="ar-s" data-k="' + k + '">' + t + (af.k === k ? ' ▼' : '') + '</button></th>', th = (l) => l.map((t) => '<th>' + t + '</th>').join('');
    $('#ar').innerHTML = '<h2 class="sx-t">' + W('האם הסינון שלנו באמת מוצא מניות טובות?', 'Does our screen really find good stocks?') + '</h2><div class="sx-now" style="margin-top:0"><b>' + W('מה המטרה של החלק הזה:', 'What this part is for:') + '</b> ' + W('כל יום הסינון "מניות אחרי סינון" מוצא מניות. כאן בודקים אם אחרי שהוא מצא אותן, המחיר שלהן באמת עלה. כך יודעים אם אפשר לסמוך עליו.', 'Every day the screen finds stocks. Here we check whether their price really rose afterwards, to know if it can be trusted.') +
      '<br><b>' + W('איך בדקנו:', 'How we checked:') + '</b> ' + W('הרצנו את אותו סינון על כל יום מסחר בחצי השנה האחרונה (' + day(M.from) + ' עד ' + day(M.to) + '), ובדקנו מה קרה לכל מניה בחודש שאחרי.', 'We ran the same screen on every session of the last six months (' + day(M.from) + ' to ' + day(M.to) + ') and followed each stock for a month.') +
      (ex ? '<br><b>' + W('דוגמה:', 'Example:') + '</b> ' + W('ב-' + day(ex.day) + ' הסינון מצא את ' + ISO(esc(ex.sym)) + '. מאז המחיר שלה עלה ב-' + ISO(ex.now.toFixed(1) + '%') + '. זו מניה שהצליחה.', 'On ' + day(ex.day) + ' the screen found ' + ISO(esc(ex.sym)) + '. Its price has risen ' + ISO(ex.now.toFixed(1) + '%') + ' since. That one worked.') : '') + '</div>' +
      '<div class="sx-now ar-c"><b>' + W(head[0], head[1]) + '</b> ' + W('מתוך כל ' + num(100) + ' עסקאות במניות שהסינון שם "במעקב", ' + num(w) + ' הצליחו ו-' + num(100 - w) + ' הפסידו. במניות שנפלו במבחנים הצליחו ' + num(r0) + ' מתוך ' + num(100) + ', ' + tail[0], 'Of every 100 trades in stocks on the watch list, ' + w + ' worked and ' + (100 - w) + ' lost. Among stocks that failed the tests ' + r0 + ' of 100 worked, ' + tail[1]) + ' <b>' + W('מה לעשות עם זה:', 'What to do with it:') + '</b> ' + W('לא לקנות מניה רק כי היא ברשימת המעקב. קודם לבדוק את הגרף שלה.', 'do not buy a stock only because it is on the watch list. Check its chart first.') + '</div>' +
      '<h3 class="ar-h">' + W('התוצאות לפי קבוצות', 'Results by group') + '</h3><div class="ar-w"><table class="ar-t"><tr>' + th([W('איזו קבוצה של מניות', 'Group of stocks'), W('כמה מניות נמצאו', 'Stocks found'), W('כמה עסקאות הסתיימו', 'Trades finished'), W('הצליחו: הרווח הגיע לפי ' + ISO(3) + ' מהסיכון', 'Worked: gained 3 times the risk'), W('הפסידו: המחיר ירד עד הסטופ', 'Lost: fell to the stop')]) + '</tr>' +
      row(W('עברו את כל המבחנים של הספר', 'Passed every test'), S.pass) + row(W('במעקב: חסר להן מבחן אחד או שניים', 'Watch list: one or two tests missing'), S.watch) + row(W('לא התאימו: נפלו ביותר מבחנים', 'Did not fit: failed more tests'), S.rest, 'mu') + '</table></div><p class="sx-note">' +
      (S.pass.r3 + S.pass.stop < 30 ? W('רק ' + sg(S.pass.n) + ' מניות עברו את כל המבחנים, וזה מעט מדי כדי לדעת אם הן טובות יותר. ', 'Only ' + S.pass.n + ' stocks passed every test, too few to know if they do better. ') : '') + W('כשהרווח הוא פי ' + num(3) + ' מהסיכון, צריך להצליח לפחות ב-' + num(25) + ' מתוך ' + num(100) + ' עסקאות כדי לא להפסיד כסף.', 'With a gain of 3 times the risk, at least 25 of 100 trades must work to avoid losing money.') + '</p>' +
      '<h3 class="ar-h">' + W('כל המניות שהסינון היה מוצא, אחת אחת', 'Every stock the screen would have found') + '</h3><p class="sx-note">' + W('כל שורה היא מניה אחת ביום שבו הסינון מצא אותה. לחיצה על הסימול פותחת את הגרף שלה. האחוזים מראים מה קרה למחיר שלה מאותו יום.', 'Each row is one stock on the day the screen found it. Click the symbol for its chart. The percentages show what its price did from that day.') + '</p>' +
      '<div class="ar-f"><label>' + W('רשימה: ', 'List: ') + '<select data-f="g">' + opt('all', W('הכול', 'All'), af.g) + opt('pass', W('עברו את כל המבחנים', 'Passed every test'), af.g) + opt('watch', W('במעקב', 'Watch list'), af.g) + '</select></label><label>' + W('סקטור: ', 'Sector: ') + '<select data-f="s">' + opt('all', W('כל הסקטורים', 'All sectors'), af.s) + Object.keys(M.sectors).map((s) => opt(s, label(s), af.s)).join('') + '</select></label><span>' + sg(A.length) + W(' שורות (מניה יכולה להופיע שוב אחרי חודש)', ' rows (a stock can appear again after a month)') + '</span></div>' +
      '<div class="ar-w"><table class="ar-t ar-l"><tr>' + hd('day', W('באיזה יום נמצאה', 'Found on')) + th([W('איזו מניה', 'Stock'), W('סקטור', 'Sector'), W('איזה מבחן חסר לה', 'Missing test')]) + hd('max', W('הכי הרבה שעלתה בחודש שאחרי', 'Highest rise in the next month')) + th([W('הכי הרבה שירדה בחודש שאחרי', 'Deepest fall in the next month')]) + hd('now', W('המחיר היום לעומת אותו יום', 'Price today against that day')) + th([W('איך הייתה נגמרת עסקה', 'How a trade would have ended')]) + '</tr>' +
      A.slice(0, af.n).map((r) => { const o = HOW[r.how]; return '<tr><td>' + day(r.day) + '</td><td><button type="button" class="sx-go ar-g" data-tv="' + esc(r.tv) + '">' + ISO(esc(r.sym)) + '</button><br><span class="sx-nm">' + ISO(esc(r.name)) + '</span></td><td>' + label(r.sector) + '</td><td>' + (r.bad.length ? r.bad.map(tn).join(' · ') : '<b>' + W('לא חסר כלום', 'nothing') + '</b>') + '</td><td>' + (r.max30 > 0 ? pc(r.max30) : W('לא עלתה', 'did not rise')) + '</td><td>' + (r.min30 < 0 ? pc(r.min30) : W('לא ירדה', 'did not fall')) + '</td><td>' + pc(r.now) + '</td><td>' +
        (r.full || r.how === '3R' || r.how === 'stop' ? '<span class="' + o[2] + '">' + nums(W(o[0], o[1])) + '</span>' : W('עוד מוקדם לדעת: לא עבר חודש', 'Too early: a month has not passed')) + '</td></tr>'; }).join('') + '</table></div>' + (A.length > af.n ? '<p class="ar-m"><button type="button" class="sx-x" id="ar-more">' + W('עוד ' + num(30) + ' מניות', '30 more') + '</button></p>' : '') +
      '<details class="sx-how"><summary>📖 ' + W('איך קוראים', 'How to read') + '</summary><ul>' + [
        ['<b>איך מחשבים עסקה:</b> קונים כשהמחיר עובר את הגבוה של הנר האחרון, ויוצאים בהפסד אם הוא יורד מתחת לנסיגה (הסטופ). הסיכון הוא ההפרש ביניהם. דוגמה: קנייה ב-$10 וסטופ ב-$9, הסיכון הוא $1, והעסקה מצליחה כשהמחיר מגיע ל-$13.', '<b>A trade:</b> buy when the price passes the high of the last candle, leave with a loss if it falls under the pullback (the stop). The risk is the distance between them. Example: buy at $10, stop at $9: the risk is $1, and the trade works at $13.'],
        ['אם המחיר נגע בסטופ וביעד באותו יום, ספרנו הפסד.', 'If a day touched both the stop and the target, we counted a loss.'], ['אם הסינון מצא אותה מניה כמה ימים ברצף, היא נספרת פעם אחת ב-30 יום.', 'A stock found on several days is counted once in 30 days.'], ['הבדיקה מחושבת מחדש פעם ביום, אחרי הסינון.', 'Recalculated once a day, after the screen.'],
        ['<b>מה הבדיקה לא יודעת:</b> אין בה חברות שנמחקו מהבורסה, ואין בה תאריכי דוחות ישנים. לכן נבדקו 14 מבחנים ולא 15.', '<b>What it cannot know:</b> delisted companies and old earnings dates are missing, so 14 tests were checked, not 15.'],
      ].map((t) => '<li>' + W(t[0], t[1]).replace(/(\$?\d+)/g, (z) => ISO(z)) + '</li>').join('') + '</ul></details>';
    const box = $('#ar');
    box.querySelectorAll('select').forEach((s) => { s.onchange = () => { af[s.dataset.f] = s.value; af.n = 15; archive(); }; });
    box.querySelectorAll('.ar-s').forEach((s) => { s.onclick = () => { af.k = s.dataset.k; af.n = 15; archive(); }; });
    box.querySelectorAll('.ar-g').forEach((g) => { g.onclick = () => toggle(box, g, 8); });
    const m = $('#ar-more'); if (m) m.onclick = () => { af.n += 30; archive(); };
  }

  function get(f) { return fetch(f + '?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  const draw = () => { market(); archive(); };
  Promise.all([get('data/stockmarket.json'), get('data/stockscan.json').catch(() => null)]).then(([m, s]) => {
    M = m; if (s) s.pass.concat(s.watch).forEach((r) => { (RIPE[r.sector] = RIPE[r.sector] || []).push(r); });
    draw(); X.add({ tile, list, find, count: (n) => (RIPE[n] || []).length, near: (n) => (M.sectors[n] || {}).near || 0 });
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => setTimeout(draw, 0)));
  }).catch((e) => { console.warn('stockmarket:', e); });
})();
