/* paper.js — "🤖 בוט דמה" page (paper.html). Built 2026-12-15 (Moshe: a paper-trading bot, 100$ start, 2% risk per trade).
 * Only DISPLAYS data/paper/<account>.json, which scripts/paper_bot.py writes (swing: hourly from the alerts run; day accounts: every
 * 15 minutes from the data loop). No trading happens in the browser, no keys, no real money. Four accounts, four tabs:
 *   sos = 4-hour range breakouts on 55 coins (scripts/paper_sos.py; drawn by assets/papersos.js, 2026-12-28) ·
 *   btc = 4-hour swing (the engine's GO plan) · btc-m30 / btc-m15 = day trading on the Wyckoff events of 30m / 15m (scripts/intraday_wy.py).
 * Hebrew bidi: every number inside a sentence is wrapped in ISO(). Exposes window.PaperBot.card(acct) for the home card.
 */
(function () {
  'use strict';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : document.documentElement.lang !== 'en');
  const W = (a, b) => (he() ? a : b);
  const ISO = (x) => '⁦' + x + '⁩';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ACCTS = [
    { id: 'sos', he: '🚀 פריצות מטווח בגרף 4 שעות, 55 מטבעות', en: '🚀 4H range breakouts, 55 coins' },
    { id: 'btc', he: '🏔 סווינג 4 שעות', en: '🏔 4H swing' },
    { id: 'btc-m30', he: '⚡ יומי 30 דקות', en: '⚡ Day 30m' },
    { id: 'btc-m15', he: '⚡ יומי 15 דקות', en: '⚡ Day 15m' },
  ];
  const EV = { spring: 'Spring', sos: 'SOS', lps: 'LPS', ut: 'UT', sow: 'SOW', lpsy: 'LPSY' };
  const money = (x, d = 2) => (x == null || !isFinite(x) ? '—' : (x < 0 ? '−' : '') + '$' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const smoney = (x, d = 2) => (x == null || !isFinite(x) ? '—' : (x < 0 ? '−' : '+') + '$' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const pc = (x, d = 1) => (x == null || !isFinite(x) ? '—' : (x < 0 ? '−' : '+') + Math.abs(x * 100).toFixed(d) + '%');
  const pcp = (x, d = 0) => (x == null || !isFinite(x) ? '—' : (x * 100).toFixed(d) + '%');
  const R = (x) => (x == null || !isFinite(x) ? '—' : (x < 0 ? '−' : '+') + Math.abs(x).toFixed(2) + 'R');
  const px = (x) => (x == null ? '—' : '$' + Math.round(x).toLocaleString('en-US'));
  const cls = (x) => (x > 0 ? 'up' : x < 0 ? 'dn' : '');
  const dt = (t) => ISO(new Date(t).toLocaleString(he() ? 'he-IL' : 'en-GB', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }));
  const dtf = (t) => ISO(new Date(t).toLocaleString(he() ? 'he-IL' : 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }));
  const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 6e4)); return m < 90 ? ISO(m) + W(' דקות', ' min') : m < 2880 ? ISO((m / 60).toFixed(1)) + W(' שעות', ' h') : ISO((m / 1440).toFixed(1)) + W(' ימים', ' days'); };
  const evName = (e, ph) => EV[e] || (ph ? W('שלב ', 'phase ') + ph : '—');
  const reasonName = (r) => ({ target: W('יעד', 'target'), stop: W('סטופ', 'stop'), time: W('זמן', 'time'), be: W('סטופ בכניסה אחרי יעד 1', 'breakeven after target 1'), tp1: W('יעד 1', 'target 1') }[r] || r);
  const img = (f, alt) => (f ? '<a href="data/paper/' + f + '" target="_blank" rel="noopener"><img class="pp-img" loading="lazy" src="data/paper/' + f + '" alt="' + esc(alt) + '"></a>' : '');
  let cur = 'sos', cache = {};

  async function get(acct, force) {
    if (!force && cache[acct] && Date.now() - cache[acct].at < 60e3) return cache[acct].st;
    let st = null;
    try { const r = await fetch('data/paper/' + acct + '.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }); if (r.ok) st = await r.json(); } catch (_) { st = null; }
    cache[acct] = { at: Date.now(), st };
    return st;
  }

  function chart(st) {
    const c = st.curve || [];
    if (c.length < 2) return '<p class="pp-note">' + W('העקומה תתמלא אחרי כמה הרצות.', 'The curve fills in after a few runs.') + '</p>';
    const w = 760, h = 250, L = 52, Rr = 12, T = 12, B = 26, p0 = st.price0 || c[0][2], t0 = c[0][0], t1 = c[c.length - 1][0] || t0 + 1;
    const eq = c.map((q) => q[1]), bh = c.map((q) => 100 * q[2] / p0), all = eq.concat(bh);
    let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * 0.1 || 2; lo -= pad; hi += pad;
    const X = (t) => L + (t - t0) / (t1 - t0 || 1) * (w - L - Rr), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (h - T - B);
    const line = (vals, col, wd) => '<polyline fill="none" stroke="' + col + '" stroke-width="' + wd + '" stroke-linejoin="round" points="' + c.map((q, i) => X(q[0]).toFixed(1) + ',' + Y(vals[i]).toFixed(1)).join(' ') + '"/>';
    let g = ''; for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4; g += '<line x1="' + L + '" x2="' + (w - Rr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="#e5e7eb"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end" font-size="11" fill="#787b86">$' + v.toFixed(0) + '</text>'; }
    const base = Y(100);
    return '<svg class="pp-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="equity curve" style="background:#fff">' + g +
      '<line x1="' + L + '" x2="' + (w - Rr) + '" y1="' + base.toFixed(1) + '" y2="' + base.toFixed(1) + '" stroke="#9ca3af" stroke-dasharray="4 4"/>' +
      line(bh, '#9ca3af', 1.6) + line(eq, '#2962ff', 2.2) +
      ((t1 - t0) < 6e5 ? [0] : [0, 1, 2, 3, 4]).map((i) => { const tt = t0 + (t1 - t0) * i / 4; return '<line x1="' + X(tt).toFixed(1) + '" x2="' + X(tt).toFixed(1) + '" y1="' + T + '" y2="' + (h - B) + '" stroke="#f3f4f6"/><text x="' + X(tt).toFixed(1) + '" y="' + (h - 8) + '" text-anchor="' + (i === 0 ? 'start' : i === 4 ? 'end' : 'middle') + '" font-size="11" fill="#787b86">' + dt(tt) + '</text>'; }).join('') +
      '<circle cx="' + X(t0).toFixed(1) + '" cy="' + Y(eq[0]).toFixed(1) + '" r="4" fill="#2962ff"/><text x="' + (X(t0) + 7).toFixed(1) + '" y="' + (Y(eq[0]) - 8).toFixed(1) + '" font-size="11" font-weight="700" fill="#2962ff">' + W('התחלה', 'Start') + '</text>' +
      (st.trades || []).filter((t) => t.t_in >= t0 && t.t_in <= t1).map((t) => { const i = c.findIndex((q) => q[0] >= t.t_in), y = Y(eq[i < 0 ? eq.length - 1 : i]); return '<path d="M' + X(t.t_in).toFixed(1) + ' ' + (y - 6).toFixed(1) + ' l-5 10 h10 z" fill="' + (t.pnl >= 0 ? '#0ecb81' : '#f6465d') + '"><title>#' + t.i + ' ' + dtf(t.t_in) + '</title></path>'; }).join('') + '</svg>' +
      '<div class="pp-leg"><span><i style="background:#2962ff"></i>' + W('החשבון של הבוט', 'Bot account') + '</span><span><i style="background:#9ca3af"></i>' + W('קנה והחזק ביטקוין (מנורמל ל-$100)', 'Buy & hold BTC (scaled to $100)') + '</span></div>';
  }

  const whyBox = (w) => (w && w.length ? '<div class="pp-why"><b>' + W('למה נכנסתי לעסקה', 'Why I entered') + '</b><ul>' + w.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' : '');
  async function reviews(st) {
    let doc = null;
    try { const r = await fetch('data/paper/reviews.json?t=' + Math.floor(Date.now() / 6e4), { cache: 'no-store' }); if (r.ok) doc = await r.json(); } catch (_) { doc = null; }
    const list = ((doc && doc.reviews) || []).slice().sort((a, b) => b.ts - a.ts);
    let h = '<h2 class="pp-h2">' + W('ניתוח 10 עסקאות אחרונות', 'Review of the last 10 trades') + '</h2>';
    const n = (st && st.trades ? st.trades.length : 0), left = 10 - (n % 10);
    h += '<p class="pp-note">' + W('בכל פעם שנסגרות עוד ' + ISO(10) + ' עסקאות בחשבון, הבוט בודק אם הכול היה לפי התוכנית, מה הצליח, מה לא ולמה, ומה להציע לפעם הבאה. ההצעות הן הצעות בלבד: שום כלל ביצוע לא משתנה בלי אישור של משה. בחשבון הזה סגורות ' + ISO(n) + ' עסקאות, והניתוח הבא אחרי עוד ' + ISO(left) + '.', 'After every 10 closed trades the bot checks that everything followed the plan, what worked, what did not and why, and what to try next. Suggestions are only suggestions: no execution rule changes without Moshe. This account has ' + n + ' closed trades; the next review comes after ' + left + ' more.') + '</p>';
    if (!list.length) return h + '<p class="pp-note">' + W('עדיין אין ניתוחים.', 'No reviews yet.') + '</p>';
    return h + list.map((v) => '<details class="pp-card pp-rev"' + (v === list[0] ? ' open' : '') + '><summary>' + dtf(v.ts) + ' · ' + esc(v.name) + ' · ' + W('עסקאות ', 'trades ') + ISO('#' + v.first + '–#' + v.last) + ' · <span class="' + cls(v.pnl) + '" dir="ltr">' + smoney(v.pnl) + '</span> · ' + W('הצלחה ', 'win ') + ISO(pcp(v.win_rate)) + '</summary>' +
      '<div class="pp-strip">' + [[W('ממוצע לעסקה', 'Avg trade'), R(v.avg_r)], [W('הגיעו ליעד 1', 'Reached TP1'), pcp(v.tp1_rate)], [W('עמלות', 'Fees'), money(v.fees)], [W('חריגות מהתוכנית', 'Plan violations'), String(v.plan_violations)]].map((x) => '<div class="pp-k"><span>' + x[0] + '</span><b dir="ltr">' + x[1] + '</b></div>').join('') + '</div>' +
      '<div class="lq-scroll"><table class="pp-t"><thead><tr><th>#</th><th>' + W('צד', 'Side') + '</th><th>' + W('אירוע', 'Event') + '</th><th>R</th><th>' + W('לפי התוכנית?', 'On plan?') + '</th><th>' + W('תוצאה', 'Result') + '</th><th>' + W('למה', 'Why') + '</th></tr></thead><tbody>' +
      v.rows.map((x) => '<tr><td>' + x.i + '</td><td>' + (x.side > 0 ? W('לונג', 'Long') : W('שורט', 'Short')) + '</td><td>' + esc(EV[x.ev] || x.ev || '—') + '</td><td class="' + cls(x.r) + '" dir="ltr">' + R(x.r) + '</td><td>' + (x.plan_ok ? '✓' : '✗ ' + esc(x.violations.join('; '))) + '</td><td>' + esc(x.verdict) + '</td><td>' + esc(x.why) + (x.notes.length ? ' ' + esc(x.notes.join('; ')) : '') + '</td></tr>').join('') + '</tbody></table></div>' +
      '<h4>' + W('לקחים', 'Lessons') + '</h4><ul class="pp-ul">' + v.lessons.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '<h4>' + W('איך משפרים לפעם הבאה (הצעות, מחכות להחלטה של משה)', 'How to improve next time (suggestions awaiting Moshe)') + '</h4><ul class="pp-ul">' + v.recs.map((x) => '<li>' + esc(x.text) + ' <em>[' + esc(x.status) + ']</em></li>').join('') + '</ul></details>').join('');
  }

  function strip(st) {
    const s = st.stats || {}, k = (a, b, c) => '<div class="pp-k"><span>' + a + '</span><b dir="ltr">' + b + '</b>' + (c ? '<em>' + c + '</em>' : '') + '</div>';
    const last = (st.trades || []).slice(-1)[0], cur2 = st.pos ? W('עסקה פתוחה', 'trade open') : st.order ? W('פקודה ממתינה', 'order pending') : W('מחכה לאות', 'waiting for a signal');
    return '<div class="pp-strip">' + k(W('תחילת הבדיקה', 'Test started'), dtf(st.start_ts), W('רצה ', 'running ') + ago(st.start_ts)) + k(W('סריקה אחרונה', 'Last scan'), dtf(st.updated), W('לפני ', '') + ago(st.updated) + W('', ' ago')) +
      k(W('מצב עכשיו', 'Now'), cur2, W('נסרק כל ', 'scanned every ') + ISO('15') + W(' דקות', ' min')) + k(W('עסקה אחרונה', 'Last trade'), last ? dtf(last.t_in) : '—', last ? W('נסגרה ', 'closed ') + dtf(last.t_out) : W('עדיין אין', 'none yet')) + '</div>';
  }

  function cards(st) {
    const s = st.stats || {}, mk = (lab, val, sub, c) => '<div class="pp-c ' + (c || '') + '"><span>' + lab + '</span><b dir="ltr">' + val + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>';
    return '<div class="pp-cards">' +
      mk(W('יתרה (כולל רווח צף)', 'Balance (incl. floating)'), money(s.equity), W('התחלה ', 'start ') + ISO(money(st.start_equity, 0)), cls(s.ret)) +
      mk(W('תשואה', 'Return'), pc(s.ret), W('קנה והחזק: ', 'Buy & hold: ') + ISO(pc(s.bh_ret)), cls(s.ret)) +
      mk(W('עסקאות סגורות', 'Closed trades'), String(s.n || 0), W('אחוז הצלחה ', 'win rate ') + ISO(pcp(s.win_rate))) +
      mk(W('ממוצע לעסקה', 'Average trade'), R(s.expectancy_r), W('ברווח ', 'avg win ') + ISO(R(s.avg_win_r)) + W(' · בהפסד ', ' · loss ') + ISO(R(s.avg_loss_r)), cls(s.expectancy_r)) +
      mk('Profit factor', s.profit_factor == null ? '—' : s.profit_factor.toFixed(2), W('מעל 1 = רווח', 'above 1 = profit')) +
      mk(W('ירידה מקסימלית', 'Max drawdown'), s.max_dd == null ? '—' : '−' + (s.max_dd * 100).toFixed(1) + '%', W('הרצף המפסיד הארוך: ', 'longest losing streak: ') + ISO(s.max_losing_streak || 0), 'dn') +
      mk(W('עמלות והחלקה', 'Fees & slippage'), money(s.fees), W('כבר מנוכות מהרווח', 'already deducted')) + '</div>';
  }

  function live(st) {
    const p = st.pos, o = st.order, mkp = (st.mark || {}).p, sd = (x) => (x > 0 ? W('לונג', 'Long') : W('שורט', 'Short'));
    let h = '<h3>' + W('מה הבוט עושה עכשיו', 'What the bot is doing now') + '</h3>';
    const row = (a, b) => '<div class="pp-r"><span>' + a + '</span><b dir="ltr">' + b + '</b></div>';
    if (p) {
      const fl = p.side * (mkp - p.entry) * p.qty, rr = p.qty * Math.abs(p.entry - p.stop);
      h += '<div class="pp-live ' + (fl >= 0 ? 'up' : 'dn') + '"><div class="pp-lt">' + sd(p.side) + ' · ' + W('עסקה פתוחה', 'open trade') + ' · ' + esc(evName(p.ev, p.phase)) + '</div>' +
        row(W('כניסה', 'Entry'), px(p.entry) + ' · ' + dt(p.t_fill)) + row(W('סטופ', 'Stop'), px(p.stop) + (p.tp1_hit ? W(' (הועבר לכניסה)', ' (moved to entry)') : '')) + (p.tp1 ? row(W('יעד 1 (סוגר חצי)', 'Target 1 (closes half)'), px(p.tp1) + (p.tp1_hit ? ' ✓' : '')) : '') + row(W('יעד 2 (הסוף)', 'Target 2 (final)'), px(p.tgt)) + row(W('מחיר עכשיו', 'Price now'), px(mkp)) +
        row(W('גודל', 'Size'), p.qty.toFixed(5) + ' BTC (' + money(p.qty * p.entry, 0) + (p.capped ? W(', מוגבל במינוף', ', leverage-capped') : '') + ')') +
        row(W('רווח / הפסד צף', 'Floating P&L'), smoney(fl) + ' (' + R(fl / rr) + ')') + row(W('סגירה בזמן עד', 'Time exit by'), dt(p.deadline)) + '</div>' + whyBox(p.why) + img(p.chart, 'plan');
    } else if (o) {
      h += '<div class="pp-live"><div class="pp-lt">' + sd(o.side) + ' · ' + W('פקודת כניסה ממתינה', 'pending entry order') + ' · ' + esc(evName(o.ev, null)) + '</div>' +
        row(W('כניסה (פקודה מוגבלת)', 'Entry (limit)'), px(o.entry)) + row(W('סטופ', 'Stop'), px(o.stop)) + (o.tp1 ? row(W('יעד 1 (סוגר חצי)', 'Target 1 (closes half)'), px(o.tp1)) : '') + row(W('יעד 2 (הסוף)', 'Target 2 (final)'), px(o.tgt)) + row(W('מחיר עכשיו', 'Price now'), px(mkp)) +
        row(W('הפקודה פגה ב', 'Order expires '), dt(o.exp)) + '</div>' + whyBox(o.why) + img(o.chart, 'plan');
    } else {
      const sg = st.signal || {};
      h += '<p class="pp-note">' + W('אין עסקה פתוחה ואין פקודה ממתינה. ', 'No open trade and no pending order. ') + (sg.verdict ? W('הפסיקה האחרונה של המנוע: ', 'The latest verdict: ') + '<b>' + esc(sg.verdict) + '</b>. ' : '') +
        (st.halted ? W('החשבון נעצר (היתרה ירדה מתחת ל-$10).', 'Account halted (below $10).') : W('הבוט מחכה לפסיקת GO עם תוכנית כניסה.', 'The bot waits for a GO verdict with a plan.')) + '</p>';
    }
    return h;
  }

  function split(st) {
    const s = st.stats || {}, tb = (title, obj, lab) => {
      const k = Object.keys(obj || {}); if (!k.length) return '';
      return '<div><h3>' + title + '</h3><table class="pp-t"><thead><tr><th>' + W('קבוצה', 'Group') + '</th><th>' + W('עסקאות', 'Trades') + '</th><th>' + W('הצלחה', 'Win') + '</th><th>R</th><th>$</th></tr></thead><tbody>' +
        k.map((x) => { const b = obj[x]; return '<tr><td>' + esc(lab(x)) + '</td><td>' + b.n + '</td><td>' + pcp(b.wins / b.n) + '</td><td class="' + cls(b.r) + '" dir="ltr">' + R(b.r) + '</td><td class="' + cls(b.pnl) + '" dir="ltr">' + smoney(b.pnl) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    };
    return '<div class="pp-split">' + tb(W('לונג מול שורט', 'Long vs short'), s.by_side, (x) => (x === 'long' ? W('לונג', 'Long') : W('שורט', 'Short'))) + tb(W('לפי אירוע וויקוף', 'By Wyckoff event'), s.by_ev, (x) => x) + tb(W('לפי סיבת יציאה', 'By exit reason'), s.by_reason, reasonName) + '</div>';
  }

  function trades(st) {
    const T = (st.trades || []).slice().reverse();
    if (!T.length) return '<p class="pp-note">' + W('עדיין אין עסקאות סגורות. עסקאות GO נדירות, ולכן הסטטיסטיקה תיבנה לאט.', 'No closed trades yet. GO trades are rare, so statistics build slowly.') + '</p>';
    return '<div class="lq-scroll"><table class="pp-t pp-trades"><thead><tr><th>#</th><th>' + W('צד', 'Side') + '</th><th>' + W('אירוע', 'Event') + '</th><th>' + W('כניסה', 'In') + '</th><th>' + W('יציאה', 'Out') + '</th><th>' + W('מחיר כניסה', 'Entry') + '</th><th>' + W('סטופ', 'Stop') + '</th><th>' + W('יעד 1', 'TP1') + '</th><th>' + W('יעד 2', 'TP2') + '</th><th>' + W('מחיר יציאה', 'Exit') + '</th><th>' + W('מינוף', 'Lev') + '</th><th>$</th><th>R</th><th>' + W('סיבה', 'Why') + '</th></tr></thead><tbody>' +
      T.map((t) => '<tr><td>' + t.i + '</td><td>' + (t.side > 0 ? W('לונג', 'Long') : W('שורט', 'Short')) + '</td><td>' + esc(evName(t.ev, t.phase)) + '</td><td dir="ltr">' + dt(t.t_in) + '</td><td dir="ltr">' + dt(t.t_out) + '</td><td dir="ltr">' + px(t.entry) + '</td><td dir="ltr">' + px(t.stop) + '</td><td dir="ltr">' + (t.tp1 ? px(t.tp1) : '—') + '</td><td dir="ltr">' + px(t.tgt) + '</td><td dir="ltr">' + px(t.exit) + '</td><td dir="ltr">' + t.lev.toFixed(1) + 'x' + (t.capped ? '*' : '') + '</td><td class="' + cls(t.pnl) + '" dir="ltr">' + smoney(t.pnl) + '</td><td class="' + cls(t.r) + '" dir="ltr">' + R(t.r) + '</td><td>' + reasonName(t.reason) + '</td></tr>').join('') + '</tbody></table></div>' +
      '<p class="pp-note">' + W('* המינוף הוגבל, ולכן הסיכון בעסקה היה קטן מ-2%.', '* leverage was capped, so the risk was below 2%.') + '</p>';
  }

  function cards2(st) {
    const T = (st.trades || []).slice().reverse().slice(0, 12);
    if (!T.length) return '';
    const g = (a, b) => '<div class="pp-r"><span>' + a + '</span><b dir="ltr">' + b + '</b></div>';
    return '<h3>' + W('כרטיס לכל עסקה', 'A card for every trade') + '</h3>' + T.map((t) =>
      '<details class="pp-card"><summary>#' + t.i + ' · ' + (t.side > 0 ? W('לונג', 'Long') : W('שורט', 'Short')) + ' · ' + esc(evName(t.ev, t.phase)) + ' · <span class="' + cls(t.pnl) + '" dir="ltr">' + smoney(t.pnl) + ' (' + R(t.r) + ')</span> · ' + reasonName(t.reason) + '</summary>' +
      '<div class="pp-grid2">' + g(W('כניסה', 'Entry'), px(t.entry) + ' · ' + dt(t.t_in)) + g(W('סטופ', 'Stop'), px(t.stop)) + g(W('יעד 1', 'Target 1'), t.tp1 ? px(t.tp1) : '—') + g(W('יעד 2', 'Target 2'), px(t.tgt)) +
      g(W('יציאה', 'Exit'), px(t.exit) + ' · ' + dt(t.t_out)) + g(W('גודל', 'Size'), t.qty.toFixed(5) + ' BTC') + g(W('עמלות', 'Fees'), money(t.fees)) + g(W('החזקה', 'Held'), ISO(t.hold_h.toFixed(1)) + W(' שעות', ' h')) + '</div>' +
      whyBox(t.why) + (t.legs || []).map((l) => '<div class="pp-r"><span>' + reasonName(l.why) + '</span><b dir="ltr">' + px(l.px) + ' · ' + dt(l.t) + '</b></div>').join('') +
      '<div class="pp-imgs"><div><div class="pp-cap">' + W('בזמן הצבת הפקודה (התכנון)', 'When the order was placed (the plan)') + '</div>' + img(t.chart_plan, 'plan') + '</div><div><div class="pp-cap">' + W('בסוף העסקה', 'When the trade closed') + '</div>' + img(t.chart_out, 'result') + '</div></div></details>').join('') +
      '<p class="pp-note">' + W('הגרפים נבנים מנרות אמיתיים של בינאנס (המחירים זהים). העיצוב דומה לבינאנס אך אינו צילום מסך של האתר.', 'Charts are drawn from real Binance candles (prices are identical). The look imitates Binance; it is not a screenshot of the site.') + '</p>';
  }

  const HELP = {
    sos: () => window.PaperSos.intro(W, ISO),
    btc: () => W('סווינג של כמה ימים. הבוט נכנס רק כשהמנוע נותן <b>GO</b> ב-4 השעות: הכיוון של 4 השעות מסכים עם היומי ויש אירוע וויקוף (Spring / LPS לקנייה, UT / LPSY למכירה). הכניסה היא פקודה מוגבלת ברמת התוכנית, בתוקף ' + ISO('24') + ' שעות; היציאה בסטופ או ביעד של המנוע, או אחרי ' + ISO('10') + ' ימים בלי תוצאה.',
      'A multi-day swing. The bot enters only when the engine gives <b>GO</b> on 4H: it agrees with the daily and there is a Wyckoff event. Entry is a limit order at the plan level, valid 24 hours; exit at the engine\'s stop or target, or after 10 days.'),
    'btc-m30': () => W('מסחר יומי על גרף 30 דקות. נכנסים רק באירוע וויקוף של 30 דקות (Spring, SOS, LPS לקנייה; UT, SOW, LPSY למכירה) <b>שמסכים עם הכיוון של היומי, של 4 השעות ושל השעתי, כולם יחד</b>. פקודה בתוקף ' + ISO('6') + ' שעות, סגירה בזמן אחרי ' + ISO('24') + ' שעות, יחס סיכוי-סיכון של לפחות ' + ISO('1.5') + ', מינוף עד ' + ISO('10x') + '.',
      'Day trading on the 30-minute chart: only Wyckoff events on 30m that agree with the daily, 4H and 1H direction together. Order valid 6 hours, time exit after 24 hours, reward/risk at least 1.5, leverage up to 10x.'),
    'btc-m15': () => W('מסחר יומי מהיר על גרף 15 דקות, באותם כללים. פקודה בתוקף ' + ISO('3') + ' שעות, סגירה בזמן אחרי ' + ISO('12') + ' שעות. הסטופים קרובים, ולכן העמלות הן חלק גדול יותר מהתוצאה.',
      'Fast day trading on the 15-minute chart, same rules. Order valid 3 hours, time exit after 12 hours. Stops are close, so fees are a bigger part of the result.'),
  };

  function help() {
    return '<details class="explain lm-help"><summary>' + W('📖 איך קוראים את הדף', 'How to read this page') + '</summary><ul>' +
      '<li><b>' + W('מה זה', 'What it is') + ':</b> ' + W('חשבון דמה של $100 שמשחק את פסיקות ה-GO של המנוע, כדי לראות בכנות אם יש יתרון אחרי עמלות. אין כסף אמיתי, אין חיבור לבורסה, ואין ייעוץ השקעות.', 'A $100 paper account that plays the engine\'s GO verdicts to see honestly whether there is an edge after costs. No real money, no exchange connection, not investment advice.') + '</li>' +
      '<li><b>' + W('גודל עסקה', 'Position size') + ':</b> ' + W('הסיכון בכל עסקה הוא ' + ISO('2%') + ' מהיתרה: הגודל = הסיכון חלקי המרחק לסטופ. בסווינג המינוף מוגבל ל-' + ISO('3x') + ', ביומי ל-' + ISO('10x') + '.', 'Risk per trade is 2% of the balance: size = risk / distance to the stop. Leverage is capped (3x swing, 10x day).') + '</li>' +
      '<li><b>R:</b> ' + W('יחידת הסיכון. ' + ISO('+2R') + ' = רווח כפול ממה שהסיכון בעסקה; ' + ISO('−1R') + ' = הפסד מלא של הסיכון. "ממוצע לעסקה" חיובי = יתרון.', 'The risk unit. +2R = twice what was risked; −1R = the full risk lost. A positive average per trade = an edge.') + '</li>' +
      '<li><b>' + W('כללי הביצוע', 'Execution rules') + ':</b> ' + W('נרות של ' + ISO('15') + ' דקות אמיתיים מ-Binance. נר שנוגע גם בסטופ וגם ביעד נחשב סטופ. עמלה ' + ISO('0.05%') + ' לכל צד והחלקה ' + ISO('0.03%') + ' בכניסה בשוק, בסטופ וביציאת זמן. תשלומי מימון (Funding) לא נכללים.', 'Real 15-minute Binance candles. A candle that touches both stop and target counts as a stop. Fee 0.05% per side and 0.03% slippage on market-type fills. Funding is ignored.') + '</li>' +
      '<li><b>' + W('אזהרה חשובה', 'Important') + ':</b> ' + W('עד ' + ISO('30') + ' עסקאות הספירה היא בעיקר מזל. פסיקות GO נדירות, ויומי בודק את האות פעם ב-' + ISO('15') + ' דקות, לכן חלק מההזדמנויות יוחמצו. שום תוצאה כאן אינה הבטחה לתוצאה אמיתית.', 'Under 30 trades the result is mostly luck. GO verdicts are rare, the day accounts check every 15 minutes so some setups are missed, and nothing here promises a real result.') + '</li></ul></details>';
  }

  async function draw(force) {
    const root = document.getElementById('pp-root'); if (!root) return;
    const tabs = '<div class="pp-tabs">' + ACCTS.map((a) => '<button type="button" data-a="' + a.id + '" class="' + (a.id === cur ? 'on' : '') + '">' + W(a.he, a.en) + '</button>').join('') + '</div>';
    const st = await get(cur, force);
    let h = tabs + '<div class="pp-intro">' + HELP[cur]() + '</div>';
    if (!st) h += '<p class="pp-note">' + W('הבוט יתחיל בהרצה הקרובה של המערכת (בדרך כלל תוך שעה). הדף יתמלא אז.', 'The bot starts on the next system run (usually within an hour). The page fills in then.') + '</p>';
    else if (cur === 'sos') h += '<div class="ps-tab">' + window.PaperSos.view(st, { W, I: ISO, esc, money, smoney, R, cls, dt, dtf, ago, chart, img, whyBox }) + '</div>' + (await reviews(st));
    else {
      const n = (st.stats || {}).n || 0;
      if (n < 30) h += '<div class="pp-warn">⚠️ ' + W('יש רק ' + ISO(n) + ' עסקאות סגורות. מתחת ל-' + ISO(30) + ' עסקאות אי אפשר להסיק כלום: התוצאה היא בעיקר מזל. הדף מראה את המצב, לא מוכיח יתרון.', 'Only ' + n + ' closed trades. Under 30 nothing can be concluded; it is mostly luck.') + '</div>';
      h += strip(st) + cards(st) + '<h3>' + W('עקומת ההון', 'Equity curve') + '</h3>' + chart(st) + live(st) + split(st) + '<h3>' + W('כל העסקאות', 'All trades') + '</h3>' + trades(st) + cards2(st) + (await reviews(st)) +
        '<p class="pp-note">' + W('התחיל ב-', 'Started ') + dt(st.start_ts) + W(' · עודכן ', ' · updated ') + dt(st.updated) + W(' · פקודות שפגו: ', ' · expired orders: ') + ISO(st.canceled || 0) + W(' · תוכניות שנדחו: ', ' · rejected plans: ') + ISO(st.skipped || 0) + '</p>';
    }
    root.innerHTML = h + (cur === 'sos' ? window.PaperSos.help(W, ISO) : help());
    root.querySelectorAll('.pp-tabs button').forEach((b) => b.addEventListener('click', () => { cur = b.dataset.a; draw(false); }));
  }

  async function card(acct) { const st = await get(acct || 'btc', false); return st; }

  function start() {
    const root = document.getElementById('pp-root'); if (!root) return;
    const I = window.I18N;
    if (I) {
      Object.assign(I.UI, { ppTitle: ['🤖 בוט דמה', '🤖 Paper-trading bot'], ppTagline: ['חשבונות של ⁦$100⁩ שסוחרים לפי תוכנית וויקוף. סימולציה בלבד.', '$100 paper accounts that trade a Wyckoff plan. Simulation only.'] });
      I.apply();
      document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { I.set(I.lang === 'he' ? 'en' : 'he'); draw(false); }));
    }
    draw(true);
    setInterval(() => { if (!document.hidden) draw(true); }, 300000);
  }
  window.PaperBot = { card, ACCTS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
