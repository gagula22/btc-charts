/* New highs on the top-100 coins (Moshe, 2026-12-16).
 * Reads data/newhighs.json (written every 15 minutes by scripts/new_highs.py in update-data.yml) and draws:
 *   - index.html: a "🚀 new highs today" strip at the very top of the page (#nh-strip, created here) — every coin with
 *     ALL the criteria it meets, coloured by its highest one; link to the full table.
 *   - alts.html: the full section #newhighs (today's table + the last 7 days with the Wyckoff close check).
 * The bell alerts themselves live in snapshot.js (checkNewHighs). Numbers inside Hebrew text are wrapped in <bdi dir="ltr">.
 */
(function () {
  'use strict';
  const he = () => (document.documentElement.lang || 'he') !== 'en';
  const W = (a, b) => (he() ? a : b);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bdi = (s) => '<bdi dir="ltr">' + esc(s) + '</bdi>';
  const ORDER = ['ATH', '52W', '6M', '3M', '1M'];
  const NAME = { ATH: ['כל הזמנים', 'All time'], '52W': ['52 שבועות', '52 weeks'], '6M': ['6 חודשים', '6 months'], '3M': ['3 חודשים', '3 months'], '1M': ['חודש', '1 month'] };
  const nm = (c) => W(NAME[c][0], NAME[c][1]);
  const px = (v) => { if (v == null || !isFinite(v)) return '—'; const a = Math.abs(v); return '$' + (a >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : a >= 1 ? v.toFixed(2) : a >= 0.01 ? v.toFixed(4) : v.toPrecision(3)); };
  const pct = (v) => (v == null || !isFinite(v) ? '—' : (v >= 0 ? '+' : '') + v.toFixed(2) + '%');
  const tv = (sym) => 'https://www.tradingview.com/chart/?symbol=BINANCE:' + encodeURIComponent(sym) + 'USDT';
  const ago = (iso) => { const m = Math.round((Date.now() - Date.parse(iso)) / 60000); if (!isFinite(m)) return ''; return m < 1 ? W('עכשיו', 'now') : m < 60 ? W('לפני ' + m + ' דק׳', m + ' min ago') : W('לפני ' + Math.round(m / 60) + ' שע׳', Math.round(m / 60) + ' h ago'); };

  const CSS = `
.nh-strip{background:#fff;border:1px solid #e6d6b8;border-right:5px solid #B8762A;border-radius:12px;padding:12px 16px;margin:12px 0 14px;box-shadow:0 1px 4px rgba(120,90,40,.08)}
html[dir=ltr] .nh-strip{border-right:1px solid #e6d6b8;border-left:5px solid #B8762A}
.nh-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:8px}
.nh-head h2{margin:0;font-size:18px}
.nh-head .nh-meta{color:#7a6a55;font-size:12.5px}
.nh-head a{margin-inline-start:auto;font-weight:700;color:#B8762A;text-decoration:none;font-size:14px}
.nh-chips{display:flex;flex-wrap:wrap;gap:6px}
.nh-chip{display:inline-flex;align-items:center;gap:5px;border:1px solid #e3e3e3;border-radius:999px;padding:3px 10px 3px 6px;background:#fbfaf7;font-size:13px;text-decoration:none;color:#2b2b2b}
.nh-chip b{font-size:13.5px}
.nh-b{display:inline-block;border-radius:6px;padding:0 6px;font-size:11.5px;font-weight:700;color:#fff;line-height:18px}
.nh-ATH{background:#7b3fa8}.nh-52W{background:#B8762A}.nh-6M{background:#2f8a57}.nh-3M{background:#2a7f95}.nh-1M{background:#8a8f98}
.nh-none{color:#7a6a55;font-size:14px}
.nh-legend{margin-top:8px;font-size:12px;color:#7a6a55;display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.nh-tbl{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0 4px}
.nh-tbl th,.nh-tbl td{border:1px solid #ddd;padding:6px 8px;text-align:start;vertical-align:middle}
.nh-tbl th{background:#f6f1e7;font-weight:700}
.nh-tbl td.num{font-variant-numeric:tabular-nums;white-space:nowrap}
.nh-tbl a{color:#2b2b2b;font-weight:700;text-decoration:none}
.nh-ok{color:#1f8a54;font-weight:700}.nh-ut{color:#c4561f;font-weight:700}.nh-wait{color:#7a6a55}
.nh-now{background:#fdf8ec;border:1px solid #ecdcb0;border-radius:9px;padding:9px 12px;margin:8px 0;font-size:14.5px;line-height:1.65}
.nh-wrap{overflow-x:auto}`;
  function style() { if (document.getElementById('nh-css')) return; const s = document.createElement('style'); s.id = 'nh-css'; s.textContent = CSS; document.head.append(s); }
  const badges = (cs) => ORDER.filter((c) => cs.includes(c)).map((c) => '<span class="nh-b nh-' + c + '">' + esc(nm(c)) + '</span>').join('');
  const legend = () => '<div class="nh-legend">' + W('הצבעים:', 'Colours:') + ' ' + ORDER.map((c) => '<span class="nh-b nh-' + c + '">' + esc(nm(c)) + '</span>').join(' ') + '</div>';

  let data = null;
  async function load() {
    try { const r = await fetch('data/newhighs.json?t=' + Math.floor(Date.now() / 120000), { cache: 'no-store' }); if (r.ok) data = await r.json(); } catch (_) { /* offline */ }
    paint();
  }

  // ---------- home page strip ----------
  function strip() {
    const main = document.querySelector('main.wrap'); if (!main || !document.getElementById('cards')) return; // index.html only
    let box = document.getElementById('nh-strip');
    if (!box) { box = document.createElement('section'); box.id = 'nh-strip'; box.className = 'nh-strip'; box.setAttribute('aria-label', 'New highs'); main.prepend(box); }
    if (!data) { box.hidden = true; return; }
    box.hidden = false;
    const rows = data.today || [];
    const head = '<div class="nh-head"><h2>🚀 ' + W('שיאים חדשים היום', 'New highs today') + '</h2><span class="nh-meta">' +
      W('מתוך ' + bdi(data.universe || 100) + ' המטבעות הגדולים · עודכן ' + esc(ago(data.updated)), 'of the ' + esc(data.universe || 100) + ' largest coins · updated ' + esc(ago(data.updated))) +
      '</span><a href="alts.html#newhighs">' + W('לטבלה המלאה ›', 'Full table ›') + '</a></div>';
    const max = 40, chips = rows.slice(0, max).map((r) => '<a class="nh-chip" href="alts.html#newhighs" title="' + esc(r.name) + '"><b>' + esc(r.sym) + '</b>' + badges(r.crit) + '</a>').join('') +
      (rows.length > max ? '<a class="nh-chip" href="alts.html#newhighs">+' + (rows.length - max) + '</a>' : '');
    box.innerHTML = head + (rows.length ? '<div class="nh-chips">' + chips + '</div>' + legend()
      : '<div class="nh-none">' + W('אף מטבע מ-100 הגדולים לא עשה היום שיא חדש (חודש עד כל הזמנים).', 'None of the top-100 coins made a new high today (1 month to all time).') + '</div>');
  }

  // ---------- altcoins page section ----------
  function section() {
    const secs = document.querySelector('.sections'); if (!secs || !document.getElementById('breadth')) return; // alts.html only
    let sec = document.getElementById('newhighs');
    if (!sec) {
      sec = document.createElement('section'); sec.className = 'sec'; sec.id = 'newhighs'; secs.prepend(sec);
      const nav = document.getElementById('index-nav');
      if (nav && !nav.querySelector('[data-target="newhighs"]')) { const a = document.createElement('a'); a.className = 'cat'; a.href = '#newhighs'; a.dataset.target = 'newhighs'; a.id = 'nh-nav'; nav.prepend(a); }
    }
    const navA = document.getElementById('nh-nav'); if (navA) navA.textContent = '🚀 ' + W('שיאים חדשים', 'New highs');
    if (!data) { sec.innerHTML = '<h2>🚀 ' + W('שיאים חדשים ב-100 המטבעות הגדולים', 'New highs on the top-100 coins') + '</h2><p class="sec-desc">' + W('הנתונים עוד לא זמינים.', 'Data not available yet.') + '</p>'; return; }
    const rows = data.today || [];
    const n = (c) => rows.filter((r) => r.crit.includes(c)).length;
    const now = rows.length
      ? W('היום ' + bdi(rows.length) + ' מטבעות מתוך ' + bdi(data.universe) + ' בשיא חדש: ' + ORDER.map((c) => nm(c) + ': ' + bdi(n(c))).join(' · ') + '. ',
        'Today ' + rows.length + ' of ' + data.universe + ' coins are at a new high: ' + ORDER.map((c) => nm(c) + ': ' + n(c)).join(' · ') + '. ') +
        (n('52W') + n('ATH') >= 10 ? W('הרבה שיאים שנתיים ביחד = רוחב שוק חזק, השוק במגמת עלייה רחבה.', 'Many yearly highs together = strong breadth, a broad uptrend.')
          : n('1M') && !n('52W') ? W('השיאים הם בעיקר קצרים (חודש עד 3 חודשים): התאוששות בתוך טווח, לא עדיין יציאה ממנו.', 'The highs are mostly short (1–3 months): a recovery inside a range, not yet a breakout from it.')
            : W('בודקים כל מטבע לגופו: נפח יחסי מעל 1.5 ונר שנסגר מעל השיא תומכים בפריצה.', 'Check each coin on its own: relative volume above 1.5 and a close above the old high support the breakout.'))
      : W('אף מטבע לא עשה היום שיא חדש.', 'No coin made a new high today.');
    const top = (r) => r.crit[0];
    const tbl = rows.length ? '<div class="nh-wrap"><table class="nh-tbl"><thead><tr><th>#</th><th>' + W('מטבע', 'Coin') + '</th><th>' + W('קריטריונים (כולם)', 'Criteria (all)') + '</th><th>' + W('מחיר', 'Price') + '</th><th>' +
      W('השיא הקודם (של הקריטריון הגבוה)', 'Old high (highest criterion)') + '</th><th>' + W('מעל השיא', 'Above it') + '</th><th>' + W('נפח יחסי', 'Rel. volume') + '</th></tr></thead><tbody>' +
      rows.map((r) => { const c = top(r), old = r.old ? r.old[c] : null, ov = r.over ? r.over[c] : null;
        return '<tr><td class="num">' + esc(r.rank || '') + '</td><td><a href="' + tv(r.sym) + '" target="_blank" rel="noopener" title="TradingView">' + esc(r.sym) + '</a> <span class="nh-wait">' + esc(r.name) + '</span></td><td>' + badges(r.crit) +
          '</td><td class="num">' + bdi(px(r.price)) + '</td><td class="num">' + bdi(old ? px(old) : '—') + '</td><td class="num">' + bdi(pct(ov)) + '</td><td class="num">' + bdi(r.rvol == null ? '—' : r.rvol.toFixed(2)) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' : '';
    // the last 7 days: one row per coin and day, with the Wyckoff close check
    const lim = new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10);
    const g = {};
    (data.events || []).filter((e) => e.day >= lim && e.day < data.day).forEach((e) => { const k = e.day + '|' + e.sym; (g[k] = g[k] || { day: e.day, sym: e.sym, name: e.name, crit: [], ev: [] }); g[k].crit.push(e.crit); g[k].ev.push(e); });
    const past = Object.values(g).sort((a, b) => (b.day.localeCompare(a.day)) || (ORDER.indexOf(a.crit.sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y))[0]) - ORDER.indexOf(b.crit.sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y))[0])));
    const stateOf = (x) => { const e = x.ev.slice().sort((a, b) => ORDER.indexOf(a.crit) - ORDER.indexOf(b.crit)).find((y) => y.old) || x.ev[0];
      return e.close_state === 'held' ? '<span class="nh-ok">✅ ' + W('נסגר מעל השיא', 'Closed above') + '</span> ' + bdi(px(e.close))
        : e.close_state === 'failed' ? '<span class="nh-ut">⚠️ ' + W('חזר מתחת (חשד ל-UT)', 'Back below (possible UT)') + '</span> ' + bdi(px(e.close))
          : '<span class="nh-wait">⏳ ' + W('ממתין לסגירה', 'Waiting for the close') + '</span>'; };
    const ptbl = past.length ? '<h3>' + W('7 הימים האחרונים', 'The last 7 days') + '</h3><div class="nh-wrap"><table class="nh-tbl"><thead><tr><th>' + W('יום', 'Day') + '</th><th>' + W('מטבע', 'Coin') + '</th><th>' + W('קריטריונים', 'Criteria') + '</th><th>' + W('סגירת היום מול השיא הקודם', 'Day close vs the old high') + '</th></tr></thead><tbody>' +
      past.slice(0, 120).map((x) => '<tr><td class="num">' + bdi(x.day.slice(8, 10) + '.' + x.day.slice(5, 7)) + '</td><td><a href="' + tv(x.sym) + '" target="_blank" rel="noopener">' + esc(x.sym) + '</a></td><td>' + badges(x.crit) + '</td><td>' + stateOf(x) + '</td></tr>').join('') + '</tbody></table></div>' : '';
    sec.innerHTML = '<h2>🚀 ' + W('שיאים חדשים ב-100 המטבעות הגדולים', 'New highs on the top-100 coins') + '</h2>' +
      '<p class="sec-desc">' + W('כל מטבע מ-100 הגדולים (מול USDT בבינאנס, בלי מטבעות יציבים ועטופים) שהגבוה של היום עבר את הגבוה של חודש, 3 חודשים, 6 חודשים, 52 שבועות או כל הזמנים. מופיעים כל הקריטריונים שהמטבע עומד בהם. מתעדכן כל 15 דקות · עודכן ',
        'Every top-100 coin (against USDT on Binance, no stablecoins or wrapped coins) whose high today passed the 1-month, 3-month, 6-month, 52-week or all-time high. All the criteria a coin meets are listed. Updates every 15 minutes · updated ') + esc(ago(data.updated)) + '.</p>' +
      '<div class="nh-now"><b>' + W('מה זה אומר עכשיו: ', 'What it says now: ') + '</b>' + now + '</div>' + tbl + (rows.length ? legend() : '') + ptbl +
      '<details class="explain"><summary>📖 ' + W('איך קוראים', 'How to read it') + '</summary>' +
      '<p>' + W('<b>קריטריון:</b> הגבוה של הנר היומי של היום (UTC) גבוה מהגבוה של כל הימים בחלון שלפניו (חודש = 30 יום, 3 חודשים = 91, 6 חודשים = 182, 52 שבועות = 365). "כל הזמנים" לפי שיא כל הזמנים של CoinGecko. מטבע שאין לו מספיק היסטוריה לא נבדק בחלון הזה, כך שמטבע חדש לא "יעשה שיא שנתי" אחרי חודש.',
        '<b>Criterion:</b> today\'s daily high (UTC) is above the high of every day in the window before it (1 month = 30 days, 3 months = 91, 6 months = 182, 52 weeks = 365). "All time" uses CoinGecko\'s all-time high. A coin without enough history is not checked in that window, so a new coin never "makes a yearly high" after a month.') + '</p>' +
      '<p>' + W('<b>מעל השיא:</b> כמה המחיר עכשיו מעל השיא הקודם של הקריטריון הגבוה. אם המספר שלילי, המחיר נגע בשיא במהלך היום וירד בחזרה מתחתיו. <b>נפח יחסי:</b> הנפח של היום עד עכשיו לעומת ממוצע 20 הימים, מותאם לשעה ביום. מעל 1.5 = נפח חזק.',
        '<b>Above it:</b> how far the price now is above the old high of the highest criterion. Negative = the price touched the high during the day and fell back below. <b>Relative volume:</b> today\'s volume so far against the 20-day average, adjusted for the time of day. Above 1.5 = strong volume.') + '</p>' +
      '<p>' + W('<b>לפי וויקוף:</b> פריצת שיא שנסגרת מעליו בנפח גבוה תומכת ב-SOS (סימן עוצמה) ביציאה מטווח מסחר. נגיעה בשיא שחוזרת מתחתיו בסגירה, במיוחד בנפח נמוך, היא חשד ל-UT (פריצת שווא) בסוף טווח. לכן בטבלת 7 הימים נבדקת סגירת כל יום. זה לא ייעוץ השקעות.',
        '<b>Wyckoff:</b> a breakout that closes above the old high on high volume supports an SOS (sign of strength) leaving a trading range. A touch that closes back below, especially on low volume, is a possible UT (upthrust, false breakout) at the end of a range. That is why the 7-day table checks each day\'s close. Not investment advice.') + '</p></details>';
  }

  function paint() { style(); try { strip(); } catch (e) { console.warn('newhighs strip', e); } try { section(); } catch (e) { console.warn('newhighs section', e); } }
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  load(); setInterval(load, 5 * 60000);
  if (location.hash === '#newhighs') setTimeout(() => { const s = document.getElementById('newhighs'); if (s) s.scrollIntoView(); }, 1500);
})();
