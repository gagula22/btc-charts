/* odds.js — "🎲 סיכויי השוק (Polymarket)" page (odds.html). Built 2026-12-10 (Moshe approved item 5 of the Coinglass
 * comparison: Polymarket odds, separated into categories — crypto / macro (affects crypto AND stocks) / stocks).
 *
 * Data: Polymarket's public Gamma API (free, read-only, CORS) — gamma-api.polymarket.com/events?tag_slug=…&closed=false.
 *   Every event holds markets with "Yes" prices; a Yes price of 0.36 = the market gives 36%. We show the mid of best bid /
 *   best ask (falls back to the last outcome price), the 24-hour change and the volume. We never trade; we only read.
 * Tabs: 🪙 crypto (tag crypto-prices, coin filter) · 🏛 macro (economic-policy, fed, inflation, economy; filtered to central
 *   banks / inflation / jobs / growth) · 📈 stocks (stocks, sp-500, equities). Each event is a card with bars per outcome,
 *   a Hebrew title (pattern translation; the original English title links to Polymarket) and a "what it says" line:
 *   for price ladders ("↑ 100,000" / "↓ 40,000") the levels with ≥50% and the closest levels; for others the likeliest
 *   outcome. Hebrew bidi: numbers in ISO(). Refreshes every 5 minutes. Not investment advice.
 * Exposes window.Odds.load(cat) for the home card.
 */
(function () {
  'use strict';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : document.documentElement.lang !== 'en');
  const W = (a, b) => (he() ? a : b);
  const ISO = (x) => '⁦' + x + '⁩';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const API = 'https://gamma-api.polymarket.com/events?closed=false&limit=25&order=volume24hr&ascending=false&tag_slug=';
  const CAT = {
    crypto: { tags: ['crypto-prices'], keep: /bitcoin|ethereum|solana|xrp|bnb|dogecoin|btc|eth/i },
    macro: { tags: ['economic-policy', 'fed', 'inflation', 'economy'], keep: /^(?!.*(duty|tariff|aluminum|steel))(?=.*(fed |fed\b|bank of japan|bank of england|ecb|inflation|cpi|pce|recession|gdp|unemploy|jobs report|payroll|10-year treasury|economic state))/i },
    stocks: { tags: ['stocks', 'sp-500', 'equities'], keep: /./ },
  };
  const MON = { January: 'בינואר', February: 'בפברואר', March: 'במרץ', April: 'באפריל', May: 'במאי', June: 'ביוני', July: 'ביולי', August: 'באוגוסט', September: 'בספטמבר', October: 'באוקטובר', November: 'בנובמבר', December: 'בדצמבר' };
  const COIN = { Bitcoin: 'ביטקוין', Ethereum: 'אתריום', Solana: 'סולנה', XRP: 'XRP', BNB: 'BNB', Dogecoin: 'דוג\'קוין' };
  const monHe = (s) => s.replace(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g, (m) => MON[m].slice(1));

  function titleHe(t) {
    let m;
    if ((m = /^What price will (\w+) hit (?:in |on )?(.+?)\?$/.exec(t))) {
      const c = COIN[m[1]] || m[1], p = m[2];
      const per = /^\d{4}$/.test(p) ? 'ב-' + ISO(p) : MON[p] ? MON[p] : /^(\w+) (\d+)-(\d+)$/.test(p) ? p.replace(/^(\w+) (\d+)-(\d+)$/, (_, mo, a, b) => 'בשבוע ' + ISO(a + '–' + b) + ' ב' + MON[mo].slice(1)) : /^(\w+) (\d+)$/.test(p) ? p.replace(/^(\w+) (\d+)$/, (_, mo, d) => 'ב-' + ISO(d) + ' ב' + MON[mo].slice(1)) : monHe(p);
      return 'לאילו מחירים יגיע ' + c + ' ' + per + '?';
    }
    if ((m = /^(\w+) above ___ on (\w+) (\d+)\?$/.exec(t))) return (COIN[m[1]] || m[1]) + ' מעל ___ ב-' + ISO(m[3]) + ' ב' + MON[m[2]].slice(1) + '? (מחיר סגירה)';
    if ((m = /^Fed Decision in (\w+)\?$/i.exec(t))) return 'החלטת הריבית של הפד (FOMC) ' + (MON[m[1]] || m[1]);
    if ((m = /^Fed decisions \(?(.+?)\)?\??$/i.exec(t))) return 'רצף החלטות הפד (' + monHe(m[1]).replace(/ to /, ' עד ').replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, (x) => ({ Jan: 'ינואר', Feb: 'פברואר', Mar: 'מרץ', Apr: 'אפריל', Jun: 'יוני', Jul: 'יולי', Aug: 'אוגוסט', Sep: 'ספטמבר', Oct: 'אוקטובר', Nov: 'נובמבר', Dec: 'דצמבר' }[x])).replace('-', '–') + ')';
    if ((m = /^China Annual Inflation (\d{4})$/.exec(t))) return 'אינפלציה שנתית בסין ב-' + ISO(m[1]);
    if ((m = /^What will (.+?) hit Week of (\w+) (\d+) (\d{4})\?$/.exec(t))) return 'לאילו מחירים תגיע ' + m[1] + ' בשבוע של ' + ISO(m[3]) + ' ב' + (MON[m[2]] ? MON[m[2]].slice(1) : m[2]) + '?';
    if ((m = /^(.+?) Up or Down on (\w+) (\d+)\?$/.exec(t))) return m[1] + ' — עלייה או ירידה ב-' + ISO(m[3]) + ' ב' + (MON[m[2]] ? MON[m[2]].slice(1) : m[2]) + '?';
    if ((m = /^How many Fed rate (cuts|hikes) in (\d{4})\?$/.exec(t))) return 'כמה ' + (m[1] === 'cuts' ? 'הורדות' : 'העלאות') + ' ריבית של הפד ב-' + ISO(m[2]) + '?';
    if ((m = /^Bank of Japan Decision in (\w+)\?$/i.exec(t))) return 'החלטת הריבית של בנק יפן (BOJ) ' + (MON[m[1]] || m[1]);
    if ((m = /^Bank of England decision in (\w+)\?$/i.exec(t))) return 'החלטת הריבית של בנק אנגליה (BoE) ' + (MON[m[1]] || m[1]);
    if ((m = /^ECB Interest Rates: (\w+) (\d{4})$/i.exec(t))) return 'החלטת הריבית של הבנק המרכזי האירופי (ECB) ' + (MON[m[1]] || m[1]) + ' ' + ISO(m[2]);
    if ((m = /^(\w+) Inflation US - Annual$/.exec(t))) return 'אינפלציה שנתית בארה"ב — נתון ' + (MON[m[1]] ? MON[m[1]].slice(1) : m[1]);
    if ((m = /^Core CPI YoY - (\w+) (\d{4})$/.exec(t))) return 'אינפלציית ליבה (Core CPI) שנתית — ' + (MON[m[1]] ? MON[m[1]].slice(1) : m[1]) + ' ' + ISO(m[2]);
    if ((m = /^What will S&P 500 \(SPX\) hit by end of (\w+)\?$/.exec(t))) return 'לאילו רמות יגיע S&P 500 עד סוף ' + (MON[m[1]] ? MON[m[1]].slice(1) : m[1]) + '?';
    if ((m = /^What will S&P 500 \(SPX\) close at end of (\d{4})\?$/.exec(t))) return 'איפה ייסגר S&P 500 בסוף ' + ISO(m[1]) + '?';
    if ((m = /^What will (.+?) hit in (\w+) (\d{4})\?$/.exec(t))) return 'לאילו מחירים תגיע ' + m[1] + ' ' + (MON[m[2]] || m[2]) + ' ' + ISO(m[3]) + '?';
    if ((m = /^(.+?) closes above ___ on (\w+) (\d+)\?$/.exec(t))) return m[1] + ' ייסגר מעל ___ ב-' + ISO(m[3]) + ' ב' + (MON[m[2]] ? MON[m[2]].slice(1) : m[2]) + '?';
    if ((m = /^How high will inflation get in (\d{4})\?$/.exec(t))) return 'לאיזה שיא תגיע האינפלציה בארה"ב ב-' + ISO(m[1]) + '?';
    if (/^US economic state at the end of (\d{4})\?$/.test(t)) return 'מצב הכלכלה האמריקאית בסוף ' + ISO(t.match(/\d{4}/)[0]) + '?';
    return null;
  }
  function labelHe(g) {
    let m;
    if ((m = /^([↑↓])\s*\$?([\d,.]+)([kKmM]?)$/.exec(g))) return m[1] + ' ' + ISO('$' + m[2] + m[3]);
    if ((m = /^(\d+)(\+?) bps (decrease|increase)$/i.exec(g))) return (m[3].toLowerCase() === 'decrease' ? 'הורדה של ' : 'העלאה של ') + ISO((+m[1] / 100).toFixed(2).replace(/0$/, '') + '%') + (m[2] ? ' ומעלה' : '');
    if (/^“(Up|Yes|Down|No)”$/.test(g)) return { '“Up”': 'עלייה', '“Yes”': 'כן', '“Down”': 'ירידה', '“No”': 'לא' }[g];
    if (/^no change$/i.test(g)) return 'ללא שינוי';
    if (/^(hike|pause|cut)(-(hike|pause|cut))+$/i.test(g)) return g.split('-').map((x) => ({ hike: 'העלאה', pause: 'ללא שינוי', cut: 'הורדה' }[x.toLowerCase()])).join(' ← ');
    if ((m = /^(\d+)\s*\(?(\d+)?\)?$/.exec(g))) return ISO(g);
    if (/^\$?[\d,.]+\+?$|^[<>≥≤]/.test(g)) return ISO(g);
    return esc(g);
  }
  const prob = (m) => { const b = +m.bestBid, a = +m.bestAsk; if (isFinite(b) && isFinite(a) && a > 0 && a - b < 0.2) return (a + b) / 2; try { return +JSON.parse(m.outcomePrices)[0]; } catch (_) { return NaN; } };
  const ladderVal = (g) => { const m = /^([↑↓])\s*\$?([\d,.]+)([kKmM]?)$/.exec(g || ''); if (!m) return null; let v = +m[2].replace(/,/g, ''); if (/k/i.test(m[3])) v *= 1e3; if (/m/i.test(m[3])) v *= 1e6; return { up: m[1] === '↑', v }; };
  const aboveVal = (g) => { const m = /^\$?([\d,.]+)([kK]?)$/.exec((g || '').trim()); return m ? +m[1].replace(/,/g, '') * (m[2] ? 1e3 : 1) : null; };

  async function load(cat) {
    const C = CAT[cat], seen = new Map();
    const lists = await Promise.all(C.tags.map((t) => fetch(API + t, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : []), () => [])));
    lists.flat().forEach((e) => { if (!seen.has(e.id)) seen.set(e.id, e); });
    const now = Date.now();
    return [...seen.values()].filter((e) => C.keep.test(e.title) && Date.parse(e.endDate) > now && (e.markets || []).some((m) => m.active && !m.closed)).map((e) => {
      const one = e.markets.filter((m) => m.active && !m.closed).length === 1, oc0 = (m) => { try { return JSON.parse(m.outcomes)[0]; } catch (_) { return 'Yes'; } };
      const ms = e.markets.filter((m) => m.active && !m.closed).map((m) => ({ g: one ? '“' + oc0(m) + '”' : (m.groupItemTitle || m.question), q: m.question, p: prob(m), ch: +m.oneDayPriceChange || 0, vol: +m.volumeNum || 0 })).filter((m) => isFinite(m.p));
      return { id: e.id, slug: e.slug, title: e.title, he: titleHe(e.title), end: Date.parse(e.endDate), vol24: +e.volume24hr || 0, vol: +e.volume || 0, ms };
    }).filter((e) => e.ms.length).sort((a, b) => b.vol24 - a.vol24);
  }

  function read(e) {
    const L = e.ms.map((m) => Object.assign({}, m, ladderVal(m.g))).filter((m) => m.v);
    if (L.length >= 3 && L.length >= e.ms.length * 0.7) { // price ladder: "will it touch X"
      const up = L.filter((m) => m.up).sort((a, b) => a.v - b.v), dn = L.filter((m) => !m.up).sort((a, b) => b.v - a.v);
      const u50 = up.filter((m) => m.p >= 0.5).pop(), d50 = dn.filter((m) => m.p >= 0.5).pop(), u1 = up[0], d1 = dn[0];
      return W('<b>מה זה אומר:</b> ' + (u1 ? 'הסיכוי לגעת ב-' + ISO('$' + u1.v.toLocaleString('en-US')) + ' למעלה: <b>' + ISO(Math.round(u1.p * 100) + '%') + '</b>. ' : '') + (d1 ? 'הסיכוי לרדת ל-' + ISO('$' + d1.v.toLocaleString('en-US')) + ': <b>' + ISO(Math.round(d1.p * 100) + '%') + '</b>. ' : '')
        + (u50 || d50 ? 'לפי השוק, סביר (סיכוי מעל ' + ISO('50%') + ') שעד סוף התקופה המחיר ' + [d50 ? 'ירד עד ' + ISO('$' + d50.v.toLocaleString('en-US')) : '', u50 ? 'יעלה עד ' + ISO('$' + u50.v.toLocaleString('en-US')) : ''].filter(Boolean).join(' וגם ') + ' (לפחות לרגע).' : 'אף רמה לא מקבלת יותר מ-' + ISO('50%') + ' — השוק לא מצפה לתנועה גדולה בתקופה הזו.'), '');
    }
    const A = e.ms.map((m) => ({ v: aboveVal(m.g), p: m.p })).filter((m) => m.v);
    if (A.length >= 3 && A.length === e.ms.length) { // "above X on date": cumulative — the median is where it crosses 50%
      A.sort((a, b) => a.v - b.v); const med = A.filter((m) => m.p >= 0.5).pop();
      return W('<b>מה זה אומר:</b> ' + (med ? 'המחיר שהשוק רואה כ"אמצע" (סיכוי של כ-' + ISO('50%') + ' להיות מעליו): <b>' + ISO('$' + med.v.toLocaleString('en-US')) + '</b>.' : 'כל הרמות מתחת ל-' + ISO('50%') + '.'), '');
    }
    const top = [...e.ms].sort((a, b) => b.p - a.p)[0], mv = [...e.ms].sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch))[0];
    return W('<b>מה זה אומר:</b> התוצאה הסבירה ביותר לפי השוק: <b>' + labelHe(top.g) + '</b> — ' + ISO(Math.round(top.p * 100) + '%') + '.' + (mv && Math.abs(mv.ch) >= 0.03 ? ' השינוי הגדול ב-24 שעות: ' + labelHe(mv.g) + ' ' + ISO((mv.ch >= 0 ? '+' : '−') + Math.abs(Math.round(mv.ch * 100)) + ' נק\'') + '.' : ''), '');
  }

  function card(e) {
    const L = e.ms.map((m) => Object.assign({}, m, ladderVal(m.g)));
    const isLad = L.filter((m) => m.v).length >= e.ms.length * 0.7 && e.ms.length >= 3;
    const rows = isLad ? [...L].sort((a, b) => (b.up === a.up ? (b.up ? b.v - a.v : b.v - a.v) : b.up ? 1 : -1)) : [...e.ms].sort((a, b) => (aboveVal(a.g) && aboveVal(b.g) ? aboveVal(a.g) - aboveVal(b.g) : b.p - a.p));
    const left = Math.round((e.end - Date.now()) / 864e5), endS = left <= 1 ? W('נסגר היום-מחר', 'closes within a day') : W('נסגר בעוד ' + ISO(left) + ' ימים', 'closes in ' + left + ' days');
    return '<article class="od-card"><header><h3>' + (he() && e.he ? e.he : esc(e.title)) + '</h3><div class="od-meta">' + endS + ' · ' + W('מחזור 24 שעות: ', '24h volume: ') + ISO('$' + Math.round(e.vol24).toLocaleString('en-US')) + ' · <a href="https://polymarket.com/event/' + encodeURIComponent(e.slug) + '" target="_blank" rel="noopener" dir="ltr">' + esc(e.title) + ' ↗</a></div></header>'
      + '<div class="od-rows">' + rows.map((m) => { const pc = Math.round(m.p * 1000) / 10, c = m.up === true ? 'up' : m.up === false ? 'dn' : '';
        return '<div class="od-row ' + c + '" title="' + esc(m.q) + '"><span class="od-l">' + labelHe(m.g) + '</span><span class="od-bar"><i style="width:' + Math.max(0.5, Math.min(100, pc)) + '%"></i></span><b class="od-p">' + ISO((pc < 1 && pc > 0 ? '<1' : Math.round(pc)) + '%') + '</b><span class="od-ch ' + (m.ch > 0.005 ? 'up' : m.ch < -0.005 ? 'dn' : '') + '">' + (Math.abs(m.ch) >= 0.005 ? ISO((m.ch > 0 ? '+' : '−') + Math.abs(Math.round(m.ch * 100))) : '') + '</span></div>'; }).join('') + '</div>'
      + '<p class="od-read">' + read(e) + '</p></article>';
  }

  const HELP = {
    crypto: '<details class="explain lm-help"><summary>📖 איך קוראים את הסיכויים לקריפטו</summary><ul><li><b>מה זה Polymarket:</b> שוק שבו אנשים קונים ומוכרים "כן" או "לא" על אירוע עתידי. המחיר של "כן" הוא הסיכוי שהשוק נותן: ' + ISO('$0.36') + ' = ' + ISO('36%') + '. אנחנו רק קוראים את המחירים — לא מהמרים.</li><li><b>"לאילו מחירים יגיע"</b> — כל שורה היא שאלה נפרדת: ' + ISO('↑') + ' = האם המחיר <b>ייגע</b> ברמה הזו (אפילו לרגע) עד סוף התקופה; ' + ISO('↓') + ' = האם <b>ירד</b> אליה. ירוק למעלה, אדום למטה.</li><li><b>"מעל ___ ב-תאריך"</b> — האם מחיר הסגירה באותו יום יהיה מעל כל רמה. הרמה שבה הסיכוי עובר את ' + ISO('50%') + ' היא ה"אמצע" שהשוק רואה.</li><li><b>המספר הקטן משמאל</b> — השינוי ב-24 שעות בנקודות אחוז. קפיצה חדה = השוק שינה דעה.</li><li><b>על מה לשים לב:</b> אלה הימורים של כסף אמיתי, ולכן הם מגיבים מהר לחדשות — אבל גם הם טועים. כדאי להשוות לרמות במפת החיסולים ובאופציות: רמה שגם Polymarket וגם האופציות מסמנים — חשובה יותר.</li></ul></details>',
    macro: '<details class="explain lm-help"><summary>📖 איך קוראים את הסיכויים למאקרו — ולמה זה משנה לקריפטו ולמניות</summary><ul><li><b>החלטות ריבית</b> (הפד, בנק יפן, אירופה, אנגליה) — כל שורה היא תוצאה אפשרית; הסכום של כולן בערך ' + ISO('100%') + '. "הורדה של ' + ISO('0.25%') + '" = הורדת ריבית של רבע אחוז.</li><li><b>למה זה משנה:</b> ריבית נמוכה יותר = כסף זול = טוב לנכסי סיכון (קריפטו ומניות); העלאה = לחץ עליהם. מה שמזיז את השוק הוא <b>ההפתעה</b>: אם השוק נותן ' + ISO('90%') + ' לתוצאה והיא קורית — אין כמעט תגובה; תוצאה של ' + ISO('10%') + ' — תגובה חדה.</li><li><b>בנק יפן (BOJ)</b> — העלאת ריבית ביפן יכולה לסגור עסקאות "Carry Trade" (לווים ין זול וקונים נכסים בעולם), ופעמים רבות זה הוריד את הקריפטו והמניות יחד.</li><li><b>אינפלציה</b> — הימורים על הנתון שיפורסם; אינפלציה גבוהה מהצפוי מרחיקה הורדות ריבית.</li><li>המועדים עצמם מופיעים בלוח האירועים בתמונת המצב.</li></ul></details>',
    stocks: '<details class="explain lm-help"><summary>📖 איך קוראים את הסיכויים למניות</summary><ul><li>אותו עיקרון כמו בקריפטו: כל שורה היא שאלה של כן/לא, והאחוז הוא הסיכוי שהשוק נותן. ' + ISO('↑') + '/' + ISO('↓') + ' = האם המדד או המניה ייגעו ברמה; "ייסגר מעל ___" = מחיר הסגירה באותו יום.</li><li><b>הקשר לקריפטו:</b> ביטקוין נע לעיתים קרובות יחד עם הנאסד"ק ו-S&P 500, במיוחד בתקופות של לחץ. ציפייה לירידה במניות היא לרוב גם רוח נגדית לקריפטו.</li><li>השווקים כאן קטנים יותר מאלה של הקריפטו והמאקרו, ולכן הסיכויים פחות יציבים.</li></ul></details>',
  };

  function mount(box) {
    let cat = 'crypto', coin = 'all', DATA = {}, seq = 0;
    try { cat = localStorage.getItem('od-cat') || cat; } catch (_) { /* ignore */ }
    box.innerHTML = '<div class="od-tabs"></div><div class="od-coins"></div><p class="od-intro muted"></p><div class="od-grid"></div><div class="od-help"></div><p class="muted lq-note od-note"></p>';
    const $ = (q) => box.querySelector(q);
    function tabs() {
      const T = [['crypto', W('🪙 קריפטו', '🪙 Crypto')], ['macro', W('🏛 מאקרו — משפיע על קריפטו ומניות', '🏛 Macro — moves crypto and stocks')], ['stocks', W('📈 מניות', '📈 Stocks')]];
      $('.od-tabs').innerHTML = T.map(([k, n]) => '<button type="button" class="od-tab' + (k === cat ? ' on' : '') + '" data-k="' + k + '">' + n + '</button>').join('');
      $('.od-tabs').querySelectorAll('button').forEach((b) => { b.onclick = () => { cat = b.dataset.k; try { localStorage.setItem('od-cat', cat); } catch (_) { /* ignore */ } tabs(); draw(); }; });
      $('.od-coins').innerHTML = cat === 'crypto' ? [['all', W('הכול', 'All')], ['Bitcoin', 'BTC'], ['Ethereum', 'ETH'], ['Solana', 'SOL'], ['XRP', 'XRP']].map(([k, n]) => '<button type="button" class="od-coin' + (k === coin ? ' on' : '') + '" data-k="' + k + '">' + n + '</button>').join('') : '';
      $('.od-coins').querySelectorAll('button').forEach((b) => { b.onclick = () => { coin = b.dataset.k; tabs(); draw(); }; });
    }
    async function draw(force) {
      const my = ++seq;
      $('.od-intro').innerHTML = { crypto: W('הימורים על מחירי מטבעות: לאן יגיעו עד סוף היום, השבוע, החודש והשנה. ממוין לפי המחזור ב-24 השעות האחרונות.', 'Bets on coin prices by day, week, month and year, sorted by 24h volume.'), macro: W('החלטות ריבית של הבנקים המרכזיים, אינפלציה וכלכלה — אירועים שמזיזים גם את הקריפטו וגם את המניות.', 'Central-bank decisions, inflation and the economy — they move crypto and stocks alike.'), stocks: W('הימורים על המדדים והמניות הגדולות.', 'Bets on indices and big stocks.') }[cat];
      $('.od-help').innerHTML = he() ? HELP[cat] : '';
      if (!DATA[cat] || force) { $('.od-grid').innerHTML = '<p class="muted">' + W('טוען מ-Polymarket…', 'Loading from Polymarket…') + '</p>'; try { DATA[cat] = await load(cat); } catch (e) { console.warn(e); DATA[cat] = []; } }
      if (my !== seq) return;
      const E = DATA[cat].filter((e) => cat !== 'crypto' || coin === 'all' || new RegExp(coin, 'i').test(e.title)).slice(0, 12);
      $('.od-grid').innerHTML = E.length ? E.map(card).join('') : '<p class="muted">' + W('אין כרגע שווקים פתוחים בקטגוריה הזו.', 'No open markets here right now.') + '</p>';
      $('.od-note').textContent = W('מקור: Polymarket (נתונים ציבוריים, קריאה בלבד). האחוז = אמצע בין הקנייה למכירה הטובות ביותר של "כן". עודכן ', 'Source: Polymarket public data (read-only). Updated ') + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + W('; מתעדכן כל 5 דקות. לא ייעוץ השקעות ולא המלצה להמר.', '; every 5 minutes. Not investment advice.');
    }
    tabs(); draw();
    setInterval(() => { if (!document.hidden) draw(true); }, 300000);
    const I = window.I18N;
    if (I && document.getElementById('od-page')) { // own page: page strings + the language button (on other pages the page script owns it)
      Object.assign(I.UI, { odTitle: ['🎲 סיכויי השוק (Polymarket)', '🎲 Market odds (Polymarket)'], odTagline: ['מה הכסף האמיתי מהמר שיקרה: מחירי קריפטו, החלטות ריבית ואינפלציה, ומניות — בשלוש קטגוריות נפרדות.', 'What real money bets will happen: crypto prices, rate decisions and inflation, and stocks.'], odSrc: ['מקור הנתונים: ', 'Data: '] });
      I.apply();
      document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { I.set(I.lang === 'he' ? 'en' : 'he'); tabs(); draw(); }));
    }
  }
  window.Odds = { load, titleHe, labelHe, prob };
  const start = () => { const b = document.getElementById('od-root'); if (b) mount(b); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
