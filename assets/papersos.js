/* papersos.js — first tab of paper.html: the 4-hour breakout account on 55 coins (approved by Moshe 2026-12-28).
 * Only DISPLAYS data/paper/sos.json, written by scripts/paper_sos.py from the 15-minute data loop. Simulation, no keys, no real money.
 * Exposes window.PaperSos.view(st, H) → html; H = helpers of assets/paper.js. Every number inside a Hebrew sentence goes through I().
 */
(function () {
  'use strict';
  const PAST = { long: { n: 601, win: 34, usd: 3.59 }, short: { n: 382, win: 30, usd: -0.17 } }; // the historical study, 5$ risk (docs/BOT-SOS.md)
  function view(st, H) {
    const { W, I, esc, money, smoney, R, cls, dt, dtf, ago, chart, img, whyBox } = H;
    const pf = (p) => { if (p == null || !isFinite(p)) return '—'; const a = Math.abs(p), d = a >= 1000 ? 0 : a >= 1 ? 2 : Math.min(10, 3 - Math.floor(Math.log10(a || 1))); return '$' + p.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
    const P = (p) => I(pf(p)), s = st.stats || {}, T = st.trades || [], pos = st.pos || [], sc = st.scan, cfg = st.cfg, n = T.length;
    const sd = (x) => (x > 0 ? W('לונג', 'Long') : W('שורט', 'Short')), ev = (x) => (x > 0 ? 'SOS' : 'SOW');
    const row = (a, b) => '<div class="pp-r"><span>' + a + '</span><b dir="ltr">' + b + '</b></div>';
    const rowT = (a, b) => '<div class="pp-r"><span>' + a + '</span><b>' + b + '</b></div>';
    const far = W('אחרי ' + I(30) + ' ימים, כי בשורט הזה פי ' + I(20) + ' הוא מתחת לאפס', 'after 30 days (20x would be below zero)');
    const box = (b, t) => '<div><b>' + b + '</b>' + t + '</div>';
    const table = (head, body) => '<div class="lq-scroll"><table class="pp-t"><thead><tr>' + head.map((x) => '<th>' + x + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table></div>';

    // Bitcoin's direction
    function btcBox() {
      if (!sc) return '<p class="pp-note">' + W('הסריקה הראשונה תרוץ בדקות הקרובות.', 'The first scan runs within minutes.') + '</p>';
      const b = sc.btc, up = b.dir > 0, over = b.c > b.sma;
      let t = up
        ? W('הסגירה האחרונה היא ' + P(b.c) + ', מעל ממוצע ' + I(89) + ' הפשוט שנמצא ב-' + P(b.sma) + '. ' + I(5) + ' הסגירות האחרונות בגרף ' + I(4) + ' שעות כולן מעל הממוצע, ולכן לפי הכלל זו מגמת עלייה. אם נר אחד ייסגר מתחת לממוצע, הכיוון יתהפך לשורט בלבד.',
          'The last close is ' + P(b.c) + ', above the simple 89 average (' + P(b.sma) + '). The last 5 four-hour closes are all above it, so this is an uptrend. One close below it turns the account to shorts only.')
        : over ? W('הסגירה האחרונה היא ' + P(b.c) + ', מעל ממוצע ' + I(89) + ' הפשוט שנמצא ב-' + P(b.sma) + ', אבל רק ' + I(b.above) + ' מתוך ' + I(5) + ' הסגירות האחרונות בגרף ' + I(4) + ' שעות היו מעליו. מגמת עלייה מתחילה רק אחרי ' + I(5) + ' סגירות רצופות מעל הממוצע.',
          'The last close is ' + P(b.c) + ', above the simple 89 average (' + P(b.sma) + '), but only ' + b.above + ' of the last 5 four-hour closes were above it. An uptrend needs 5 in a row.')
          : W('הסגירה האחרונה היא ' + P(b.c) + ', מתחת לממוצע ' + I(89) + ' הפשוט שנמצא ב-' + P(b.sma) + ' בגרף ' + I(4) + ' שעות. לפי הכלל זו מגמת ירידה. היא תסתיים אחרי ' + I(5) + ' סגירות רצופות מעל הממוצע.',
            'The last close is ' + P(b.c) + ', below the simple 89 average (' + P(b.sma) + ') on the 4-hour chart: a downtrend, until 5 closes in a row are above it.');
      const warn = up && b.ma50 && b.c < b.ma50 ? '<p class="ps-w2">' + W('לתשומת לב: ביטקוין נמצא מתחת לממוצע ' + I(50) + ' הימים שלו (' + P(b.ma50) + '). בעבר, במצב כזה פריצות למעלה הפסידו בממוצע. הבוט רושם את זה בכל עסקה, אבל לא חוסם כניסה.', 'Note: Bitcoin is below its 50-day average (' + P(b.ma50) + '). In the past upward breakouts lost on average in this state. The bot records it but does not block the entry.') + '</p>' : '';
      return '<div class="ps-btc ' + (up ? 'up' : 'dn') + '"><h3>' + (up ? W('ביטקוין במגמת עלייה: מותר לונג בלבד, שורט חסום', 'Bitcoin is in an uptrend: longs only') : W('ביטקוין במגמת ירידה: מותר שורט בלבד, לונג חסום', 'Bitcoin is in a downtrend: shorts only')) + '</h3><p>' + t + '</p>' + warn + '</div>';
    }

    function cards() {
      const k = (a, b, c, z) => '<div class="pp-c ' + (z || '') + '"><span>' + a + '</span><b dir="ltr">' + b + '</b><em>' + c + '</em></div>';
      return '<div class="pp-cards">' + k(W('יתרה, כולל עסקאות פתוחות', 'Balance incl. open trades'), money(s.equity), W('התחלה ב-', 'started at ') + I('$100'), cls(Math.round((s.ret || 0) * 1e4))) +
        k(W('עסקאות פתוחות עכשיו', 'Open trades now'), pos.length + ' / ' + cfg.slots, W('לכל היותר ' + I(cfg.slots) + ' במקביל', 'at most ' + cfg.slots)) +
        k(W('עסקאות סגורות', 'Closed trades'), String(n), W('אחוז הצלחה: ', 'win rate: ') + (n ? I(Math.round(s.win_rate * 100) + '%') : W('עדיין אין', 'none yet'))) +
        k(W('ממוצע לעסקה', 'Average trade'), n ? smoney(s.realized_avg) : '—', W('על סיכון של ' + I('$5') + ', אחרי עמלות', 'on a $5 risk, after costs'), n ? cls(s.realized_avg) : '') +
        k(W('ירידה מקסימלית מהשיא', 'Max drawdown'), ((s.max_dd || 0) * 100).toFixed(1) + '%', W('בסימולציה על השנתיים האחרונות: ', 'in the 2-year simulation: ') + I('35%')) + '</div>';
    }

    const exits = () => '<h3>' + W('איך הבוט מממש רווחים', 'How profits are taken') + '</h3><div class="ps-steps">' + box(I('50%'), W('נמכרים כשהרווח פי ' + I(3) + ' מהסיכון', 'sold at 3 times the risk')) +
      box(I('50%'), W('הנותרים נמכרים כשהרווח פי ' + I(20) + ' מהסיכון, או אחרי ' + I(30) + ' ימים, מה שבא קודם', 'the rest is sold at 20 times the risk or after 30 days, whichever comes first')) + '</div><p class="pp-note">' +
      W('הסטופ נשאר במקום המקורי מהכניסה ועד הסוף. פי ' + I(20) + ' הוא פי ' + I(20) + ' מהסכום שבסיכון, לא מחיר שעולה פי ' + I(20) + '. זה קורה לעיתים רחוקות: בעבר, בערך ב-' + I(4) + ' מכל ' + I(100) + ' עסקאות לונג.', 'The stop never moves. 20 times refers to the amount at risk, not to the price. It is rare: about 4 of every 100 longs in the past.') + '</p>';

    function open() {
      const h = '<h3>' + W('עסקאות פתוחות עכשיו', 'Open trades') + '</h3>';
      if (st.halted) return h + '<p class="pp-note">' + W('החשבון נעצר כי היתרה ירדה מתחת ל-' + I('$10') + '.', 'Halted: the balance fell below $10.') + '</p>';
      if (!pos.length) return h + '<p class="pp-note">' + W('אין עסקה פתוחה. הבוט מחכה לנר של ' + I(4) + ' שעות שיפרוץ מטווח בנפח גבוה, בכיוון של ביטקוין.', 'No open trade. The bot waits for a high-volume 4-hour breakout in Bitcoin\'s direction.') + '</p>';
      return h + '<div class="ps-open">' + pos.map((p) => {
        const fl = p.side * (p.px - p.entry) * p.qty - p.qty * p.entry * cfg.fee, tot = fl + p.pnl;
        return '<div><div class="pp-live ' + (tot >= 0 ? 'up' : 'dn') + '"><div class="pp-lt">' + esc(p.c) + ' · ' + sd(p.side) + ' · ' + ev(p.side) + '</div>' + row(W('כניסה', 'Entry'), pf(p.entry) + ' · ' + dt(p.t_fill)) + row(W('סטופ, לא זז עד הסוף', 'Stop (never moves)'), pf(p.stop)) +
          row(W('מימוש ראשון: 50%', 'First exit: 50%'), pf(p.tp1) + (p.tp1_hit ? ' ✓' : '')) + (p.tgt > 0 ? row(W('מימוש שני: 50%', 'Second exit: 50%'), pf(p.tgt)) : rowT(W('מימוש שני: 50%', 'Second exit: 50%'), far)) + row(W('המחיר בעדכון האחרון', 'Price at last update'), pf(p.px)) +
          row(W('גודל הפוזיציה', 'Position size'), money(p.notional)) + row(W('רווח או הפסד עד עכשיו', 'Profit or loss so far'), smoney(tot)) + row(W('סגירה לכל המאוחר', 'Closes at the latest'), dtf(p.deadline)) +
          (p.capped ? '<p class="pp-note">' + W('הפוזיציה הוקטנה כי סך כל הפוזיציות מוגבל לפי ' + I(3) + ' מהיתרה.', 'Size reduced: all positions together are limited to 3x the balance.') + '</p>' : '') + '</div>' + whyBox(p.why) + img(p.chart_plan, p.c) + '</div>';
      }).join('') + '</div>';
    }

    function scanner() {
      if (!sc) return '';
      const up = sc.btc.dir > 0, inR = sc.rows.filter((r) => r.days).map((r) => ({ ...r, d: up ? (r.hi / r.p - 1) * 100 : (1 - r.lo / r.p) * 100 })).sort((a, b) => a.d - b.d);
      const out = sc.rows.filter((r) => !r.days).map((r) => r.c), brk = sc.rows.filter((r) => r.brk === sc.btc.dir);
      const state = (r) => (r.d <= 3 ? '<b class="ps-g">' + (up ? W('קרוב לפריצה', 'near a breakout') : W('קרוב לשבירה', 'near a breakdown')) + '</b>' : r.d <= 10 ? W('באמצע הדרך', 'midway') : W('רחוק', 'far'));
      const tr = (r) => '<tr><td><b>' + r.c + '</b></td><td>' + I(r.days) + W(' ימים', ' days') + '</td><td dir="ltr">' + pf(r.lo) + '</td><td dir="ltr">' + pf(r.hi) + '</td><td dir="ltr">' + pf(r.p) + '</td><td>' + (up ? W('צריך לעלות ', 'has to rise ') : W('צריך לרדת ', 'has to fall ')) + I(r.d.toFixed(1) + '%') + '</td><td>' + state(r) + '</td></tr>';
      const head = [W('מטבע', 'Coin'), W('כמה זמן הוא בטווח', 'Time in range'), W('תחתית הטווח', 'Range bottom'), W('תקרת הטווח', 'Range top'), W('מחיר הסגירה האחרונה', 'Last close'), up ? W('המרחק עד הפריצה', 'Distance to breakout') : W('המרחק עד השבירה', 'Distance to breakdown'), W('מצב', 'State')];
      return '<h3>' + W('מה הבוט רואה עכשיו', 'What the bot sees now') + '</h3><p class="pp-note">' + W('נכון לנר של ' + I(4) + ' שעות שנסגר ב-' + dt(sc.bar + 144e5) + '. ' + (up ? 'ביטקוין עולה, ולכן הטבלה מראה כמה חסר לכל מטבע עד פריצה למעלה.' : 'ביטקוין יורד, ולכן הטבלה מראה כמה חסר לכל מטבע עד שבירה למטה.'), 'As of the 4-hour candle that closed at ' + dt(sc.bar + 144e5) + '.') + '</p>' +
        '<div class="ps-steps">' + box(I(sc.rows.length), W('מטבעות נסרקו', 'coins scanned')) + box(I(inR.length), W('נמצאים בטווח מסחר תקין של ' + I(15) + ' עד ' + I(21) + ' ימים', 'are in a proper 15 to 21 day range')) +
        box(I(inR.filter((r) => r.d <= 3).length), up ? W('במרחק של עד ' + I('3%') + ' מתקרת הטווח', 'within 3% of the range top') : W('במרחק של עד ' + I('3%') + ' מתחתית הטווח', 'within 3% of the range bottom')) +
        box(I(brk.length), up ? W('פרצו למעלה בנר האחרון', 'broke out in the last candle') : W('נשברו למטה בנר האחרון', 'broke down in the last candle')) + '</div>' +
        (inR.length ? table(head, inR.slice(0, 8).map(tr).join('')) : '') +
        (inR.length > 8 ? '<details class="pp-card"><summary>' + W('עוד ' + I(inR.length - 8) + ' מטבעות בטווח מסחר', (inR.length - 8) + ' more coins in a range') + '</summary>' + table(head, inR.slice(8).map(tr).join('')) + '</details>' : '') +
        '<p class="pp-note">' + W('מטבעות שלא נמצאים עכשיו בטווח תקין (' + I(out.length) + '): ', 'Coins not in a proper range (' + out.length + '): ') + I(out.join(', ')) + '.' +
        (sc.miss && sc.miss.length ? ' ' + W('לא התקבלו מחירים עבור: ', 'No prices for: ') + I(sc.miss.join(', ')) + '.' : '') + '</p>';
    }

    function signals() {
      const A = st.signals || []; if (!A.length) return '';
      const why = { entered: W('הבוט נכנס לעסקה', 'the bot entered'), against: W('לא נכנס: הכיוון נגד ביטקוין', 'no entry: against Bitcoin'), full: W('לא נכנס: כבר היו 2 עסקאות פתוחות', 'no entry: 2 trades were already open'), same: W('לא נכנס: כבר יש עסקה פתוחה במטבע', 'no entry: a trade in this coin is open'),
        late: W('לא נכנס: האות הגיע באיחור של יותר משעתיים', 'no entry: more than 2 hours late'), levels: W('לא נכנס: המחיר כבר התרחק מדי מהטווח', 'no entry: the price had already moved too far'), halted: W('לא נכנס: החשבון נעצר', 'no entry: halted'), room: W('לא נכנס: סך הפוזיציות הגיע לתקרה', 'no entry: total size limit reached') };
      return '<details class="pp-card"><summary>' + W('הפריצות האחרונות שהבוט מצא, ומה הוא עשה איתן (' + I(A.length) + ')', 'Latest breakouts and what the bot did (' + A.length + ')') + '</summary>' + table([W('הנר נסגר ב', 'Candle closed'), W('מטבע', 'Coin'), W('כיוון', 'Side'), W('מחיר', 'Price'), W('מה הבוט עשה', 'What the bot did')],
        A.map((x) => '<tr><td>' + dtf(x.t) + '</td><td><b>' + x.c + '</b></td><td>' + sd(x.side) + '</td><td dir="ltr">' + pf(x.p) + '</td><td>' + (why[x.act] || x.act) + '</td></tr>').join('')) + '</details>';
    }

    function tradeCards() {
      const h = '<h3>' + W('כרטיס לכל עסקה', 'A card for every trade') + '</h3>';
      if (!n) return h + '<p class="pp-note">' + W('עדיין אין עסקאות סגורות. אחרי כל עסקה יופיע כאן כרטיס עם המחירים, הסיבה לכניסה והגרף.', 'No closed trades yet.') + '</p>';
      return h + T.slice().reverse().slice(0, 30).map((t) => {
        const leg = (w) => (t.legs || []).find((l) => l.why === w), a = leg('tp1'), b = leg('target'), e = leg('stop') || leg('time');
        const step = (nm, p, w, d) => '<tr><td>' + nm + '</td><td dir="ltr">' + pf(p) + '</td><td>' + w + '</td><td>' + d + '</td></tr>', no = W('לא הגיע', 'not reached');
        const res = (t.pnl >= 0 ? W('רווח של ', 'profit ') : W('הפסד של ', 'loss ')) + I(money(Math.abs(t.pnl)));
        return '<details class="pp-card"><summary>#' + t.i + ' · ' + esc(t.c) + ' · ' + sd(t.side) + ' · ' + ev(t.side) + ' · <span class="' + (t.pnl >= 0 ? 'ps-g' : 'ps-r') + '">' + res + '</span></summary><div class="pp-grid2">' + row(W('כניסה', 'Entry'), pf(t.entry) + ' · ' + dtf(t.t_in)) + row(W('סטופ, לא זז עד הסוף', 'Stop (never moves)'), pf(t.stop)) +
          row(W('הסכום בסיכון', 'Amount at risk'), money(t.risk)) + row(W('גודל הפוזיציה', 'Position size'), money(t.notional)) + row(W('עמלות', 'Fees'), money(t.fees)) + rowT(W('זמן החזקה', 'Held'), (t.hold_h < 48 ? I(t.hold_h.toFixed(1)) + W(' שעות', ' hours') : I((t.hold_h / 24).toFixed(1)) + W(' ימים', ' days'))) + '</div>' +
          table([W('שלב', 'Step'), W('מחיר', 'Price'), W('מתי', 'When'), W('תאריך', 'Date')], step(W('מימוש ראשון: ', 'First exit: ') + I('50%'), t.tp1, W('רווח פי ' + I(3) + ' מהסיכון', '3 times the risk'), a ? dtf(a.t) : no) + step(W('מימוש שני: ', 'Second exit: ') + I('50%'), t.tgt > 0 ? t.tgt : null, W('רווח פי ' + I(20) + ' מהסיכון', '20 times the risk'), b ? dtf(b.t) : t.tgt > 0 ? no : far) +
            (e ? step((t.tp1_hit ? W('היתרה: ', 'The rest: ') + I('50%') : W('כל הפוזיציה: ', 'All of it: ') + I('100%')), e.px, e.why === 'stop' ? W('נסגרה בסטופ', 'closed at the stop') : W('נסגרה אחרי ' + I(30) + ' ימים', 'closed after 30 days'), dtf(e.t)) : '')) +
          whyBox(t.why) + (img(t.chart_out, t.c) || img(t.chart_plan, t.c)) + '</details>';
      }).join('');
    }

    function promise() {
      const side = (k) => { const q = T.filter((t) => (t.side > 0) === (k === 'long')), w = q.filter((t) => t.pnl > 0).length; return { n: q.length, win: q.length ? Math.round(w / q.length * 100) : null, usd: q.length ? q.reduce((a, t) => a + t.pnl, 0) / q.length : null }; };
      const usd = (v) => (v == null ? '—' : '<span class="' + (v >= 0 ? 'ps-g' : 'ps-r') + '">' + (v >= 0 ? W('רווח ', 'profit ') : W('הפסד ', 'loss ')) + I(money(Math.abs(v))) + '</span>');
      const tb = (a, b) => '<table class="pp-t"><thead><tr><th></th><th>' + W('לונג כשביטקוין עולה', 'Longs, Bitcoin up') + '</th><th>' + W('שורט כשביטקוין יורד', 'Shorts, Bitcoin down') + '</th></tr></thead><tbody>' +
        [[W('עסקאות', 'Trades'), (x) => I(x.n)], [W('הרוויחו', 'Won'), (x) => (x.win == null ? '—' : I(x.win + '%'))], [W('ממוצע לעסקה, על סיכון של ' + I('$5'), 'Average, $5 risk'), (x) => usd(x.usd)]].map((r) => '<tr><td>' + r[0] + '</td><td>' + r[1](a) + '</td><td>' + r[1](b) + '</td></tr>').join('') + '</tbody></table>';
      const v = s.verdict, txt = !v ? W('אחרי ' + I(30) + ' עסקאות הדף יכתוב כאן אחת משלוש מסקנות: הבוט עומד בציפיות, הבוט חלש מהן, או שעדיין אי אפשר לדעת.', 'After 30 trades one of three conclusions appears here: as expected, weaker, or cannot tell yet.')
        : v.k === 'good' ? W('המסקנה: עד עכשיו הבוט עומד בציפיות. הרווח הממוצע חיובי גם אחרי שמביאים בחשבון מזל.', 'So far as expected: the average is positive even after allowing for luck.')
          : v.k === 'weak' ? W('המסקנה: הבוט חלש ממה שהבדיקה ההיסטורית הבטיחה.', 'Weaker than the historical study promised.') : W('המסקנה: עדיין אי אפשר לדעת. התוצאה יכולה להיות מזל, לטובה או לרעה.', 'Cannot tell yet: the result may still be luck, either way.');
      return '<h2 class="pp-h2">' + W('האם הבוט עומד במה שהבדיקה הבטיחה?', 'Does the bot do what the study promised?') + '</h2><div class="ps-vs"><div><h4>' + W('מה היה בעבר, לפי הבדיקה ההיסטורית', 'The past (historical study)') + '</h4>' + tb(PAST.long, PAST.short) + '<p class="pp-note"><b>' + W('הסתייגות חשובה:', 'Important:') + '</b> ' +
        W('חלק גדול מהרווח הגיע ממעט חודשים חזקים. בלי שני החודשים הטובים ביותר, הרווח הממוצע לעסקת לונג יורד בחצי בערך. השורט לא הרוויח בממוצע בעבר, ולכן הדף מציג לונג ושורט בנפרד.', 'Much of the profit came from a few strong months; without the best two, the average long earns about half. Shorts did not earn on average, so the two are shown separately.') + '</p></div>' +
        '<div><h4>' + W('מה קורה בזמן אמת', 'Live') + '</h4>' + tb(side('long'), side('short')) + '<div class="ps-bar"><i style="width:' + Math.max(1, Math.min(100, n / 30 * 100)) + '%"></i></div>' + rowT(W('עסקאות סגורות', 'Closed trades'), W(I(n) + ' מתוך ' + I(30), n + ' of 30')) + '<p class="pp-note">' + txt + '</p></div></div>';
    }

    function research() {
      const g = (v, c) => '<span class="' + (v >= 0 ? 'ps-g' : 'ps-r') + '">' + (v >= 0 ? W('רווח ', 'profit ') : W('הפסד ', 'loss ')) + I(Math.abs(v).toFixed(2)) + '</span> ' + W('(' + I(c) + ' עסקאות)', '(' + c + ' trades)');
      return '<h3>' + W('מה גילינו במחקר', 'What the research found') + '</h3><p class="pp-note">' + W('הטבלה בודקת רק עסקאות לונג, כלומר פריצות למעלה, והיא חושבה עם יעד אחד, לפני שנקבעו שלבי המימוש. רווח או הפסד ממוצע לעסקה, ביחידות סיכון ואחרי עמלות, ב-' + I(56) + ' מטבעות.', 'Longs only, one target, before the exit steps were chosen. Average result per trade in units of risk after costs, 56 coins.') + '</p>' +
        table([W('כמה זמן נמשך טווח המסחר', 'Length of the range'), W('כשביטקוין במגמת עלייה', 'Bitcoin up'), W('כשביטקוין במגמת ירידה', 'Bitcoin down'), W('המסקנה', 'Conclusion')], [[3, 7, .15, 532, -.10, 406, W('לא נכנסים', 'no entry')], [8, 14, .11, 442, .04, 206, W('לא נכנסים, אין הבדל ברור', 'no entry, no clear difference')], [15, 21, .32, 475, -.24, 121, '<b>' + W('נכנסים ללונג רק כשביטקוין עולה', 'long only when Bitcoin is up') + '</b>']]
          .map((r) => '<tr><td><b>' + W(I(r[0]) + ' עד ' + I(r[1]) + ' ימים', r[0] + ' to ' + r[1] + ' days') + '</b></td><td>' + g(r[2], r[3]) + '</td><td>' + g(r[4], r[5]) + '</td><td>' + r[6] + '</td></tr>').join(''));
    }

    const warn = n < 30 ? '<div class="pp-warn">⚠️ ' + W((n ? 'יש רק ' + I(n) : 'יש ' + I(0)) + ' עסקאות סגורות. מתחת ל-' + I(30) + ' עסקאות אי אפשר להסיק כלום. בקצב של העבר, זה ייקח יותר מחצי שנה, כי מותרות רק ' + I(2) + ' עסקאות במקביל.', n + ' closed trades. Under 30 nothing can be concluded; at the past pace this takes over half a year.') + '</div>' : '';
    s.realized_avg = n ? T.reduce((a, t) => a + t.pnl, 0) / n : null;
    return warn + btcBox() + cards() + exits() + open() + scanner() + signals() + '<h3>' + W('איך השתנתה היתרה', 'Balance over time') + '</h3>' + chart(st) + tradeCards() + promise() + research() +
      '<p class="pp-note">' + W('החשבון התחיל ב-', 'Started ') + dtf(st.start_ts) + W('. עודכן לאחרונה ב-', '. Updated ') + dtf(st.updated) + '.</p>';
  }

  const intro = (W, I) => W('החשבון סורק ' + I(55) + ' מטבעות בכל נר של ' + I(4) + ' שעות ומחפש פריצה בנפח גבוה מתוך טווח מסחר של ' + I(15) + ' עד ' + I(21) + ' ימים. <b>ביטקוין קובע את הכיוון:</b> כשהוא במגמת עלייה הבוט נכנס רק ללונג, וכשהוא במגמת ירידה רק לשורט. הוא אף פעם לא נכנס נגד ביטקוין. הסיכון בכל עסקה הוא ' + I('$5') + '.',
    'Scans 55 coins on every 4-hour candle for a high-volume breakout from a 15 to 21 day range. <b>Bitcoin sets the direction:</b> longs only in its uptrend, shorts only in its downtrend. Every trade risks $5.');
  const help = (W, I) => '<details class="explain lm-help"><summary>' + W('📖 איך קוראים את הדף', 'How to read this page') + '</summary><ul>' + [
    [W('SOS', 'SOS'), W('נר שנסגר מעל תקרת הטווח, בנפח של פי ' + I(2) + ' לפחות מהרגיל לאותה שעה ביממה. זו הכניסה ללונג.', 'a candle that closes above the range on at least twice the usual volume for that hour: the long entry.')],
    [W('SOW', 'SOW'), W('ההפך מ-SOS: נר שנסגר מתחת לתחתית הטווח בנפח גבוה. זו הכניסה לשורט.', 'the opposite: a close below the range on high volume, the short entry.')],
    [W('יחידת סיכון', 'Unit of risk'), W('הסכום שמפסידים אם הסטופ נפגע. רווח של ' + I(2) + ' יחידות הוא פי ' + I(2) + ' מהסכום שהסתכנו בו.', 'the amount lost when the stop is hit.')],
    [W('סטופ', 'Stop'), W('בלונג, מתחת לקו שנפרץ ולשפל של נר ה-SOS. בשורט, מעל הקו שנשבר ומעל השיא של נר ה-SOW. בשניהם יש עוד מרווח קטן.', 'beyond the broken line and the breakout candle, plus a small margin.')],
    [W('רווח פי ' + I(3) + ' מהסיכון', '3 times the risk'), W('המרחק מהכניסה גדול פי ' + I(3) + ' מהמרחק בין הכניסה לסטופ.', 'the distance from the entry is 3 times the distance to the stop.')],
    [W('מתי הבוט נכנס', 'Entry'), W('במחיר השוק, בדרך כלל בתוך כרבע שעה מסגירת הנר. אם כמה מטבעות פורצים יחד, המטבע הגדול יותר קודם.', 'at the market price, usually within about 15 minutes of the close. If several coins break out together, the larger one goes first.')],
    [W('עלויות', 'Costs'), W('עמלה של ' + I('0.05%') + ' לכל צד, והחלקה של ' + I('0.03%') + ' בכניסה, בסטופ וביציאה בזמן. תשלומי מימון (Funding) לא נכללים.', 'fee 0.05% per side, slippage 0.03% on market fills. Funding is not included.')],
    [W('סימולציה בלבד', 'Simulation only'), W('אין כסף אמיתי, אין חיבור לבורסה, וזה אינו ייעוץ השקעות.', 'no real money, no exchange connection, not investment advice.')],
  ].map((x) => '<li><b>' + x[0] + ':</b> ' + x[1] + '</li>').join('') + '</ul></details>';
  window.PaperSos = { view, intro, help };
})();
