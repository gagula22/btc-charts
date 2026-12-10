/* liqmap.js — "Exchange Liquidation Map" + "Long/Short (accounts)" in the style of the two Coinglass panels in the post Moshe
 * sent (leshka_eth, 10.12.2026: "$1B of shorts wiped by $52.7K", "longs below $47.9K ~$2B", "shorts above $47.9K $18B",
 * "Dec 4 only 19% bet on a drop → Dec 10 40%"). Built 2026-12-10 after studying the video frame by frame.
 *
 * Panel 1 — liquidation map: price on X; stacked bars = estimated liquidation leverage per price and exchange (Binance,
 *   Bybit, OKX); two cumulative curves from the current price outward (shorts going up, longs going down); automatic
 *   call-outs like the post; a pop-up on every price: amount per exchange, the running total if price gets there, the
 *   leverage mix, when and at what price those positions were opened, and when price last traded there.
 * Panel 2 — long/short accounts: the share of accounts long vs short (Binance or Bybit) with price, every 4 hours for
 *   30 days; call-outs for the lowest / highest share of shorts and now; a pop-up with the numbers at each point.
 * Under each panel a "how to read it / what to watch" explanation; at the end a summary of how much would be liquidated
 * on each side and what that implies. Refreshes every 60 s. Model, not real positions (assets/liqheat.js). Not advice.
 */
(function () {
  'use strict';
  const he = () => (window.I18N ? window.I18N.lang === 'he' : document.documentElement.lang !== 'en');
  const W = (a, b) => (he() ? a : b);
  // Hebrew bidi: every number is wrapped in a left-to-right isolate (U+2066 … U+2069) so "$40,489", "−14.9%" or "25x" never
  // jump around inside a right-to-left sentence; SVG call-outs and legend names (Plotly draws them left-to-right) are wrapped
  // line by line in a right-to-left isolate (U+2067 … U+2069) — see rtl().
  const ISO = (x) => '\u2066' + x + '\u2069';
  const usd = (v) => ISO(v >= 1e9 ? '$' + (v / 1e9).toFixed(v >= 1e10 ? 1 : 2) + 'B' : v >= 1e6 ? '$' + (v / 1e6).toFixed(0) + 'M' : '$' + Math.round(v / 1e3) + 'K');
  const px = (v) => ISO('$' + Math.round(v).toLocaleString('en-US'));
  const pc = (a, b) => (a / b - 1) * 100;
  const pcs = (a, b) => { const v = pc(a, b); return ISO((v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%'); };
  const rtl = (t) => (he() ? String(t).split('<br>').map((l) => '\u2067' + l + '\u2069').join('<br>') : t);
  const dd = (t) => ISO(new Date(t).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' }));
  const RANGES = [['1d', () => W('יום', '1 day')], ['1w', () => W('שבוע', '1 week')], ['1M', () => W('חודש', '1 month')], ['3M', () => W('3 חודשים', '3 months')], ['6M', () => W('6 חודשים', '6 months')], ['1Y', () => W('שנה', '1 year')]];
  const SYMS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT'];
  const EXC = { Binance: '#F0B90B', Bybit: '#7EC8E3', OKX: '#F7931A' };
  const ROUND = [5e6, 1e7, 2.5e7, 5e7, 1e8, 2.5e8, 5e8, 1e9, 2e9, 5e9, 1e10, 2e10, 5e10];

  const HELP_MAP = ['<details class="explain lm-help" open><summary>📖 איך קוראים את מפת החיסולים — ועל מה לשים לב</summary>'
    + '<p><b>מה זה חיסול:</b> מי שפותח פוזיציה עם מינוף (למשל לונג במינוף פי 25) מפסיד את כל הביטחונות שלו אם המחיר זז נגדו בערך ⁦4%⁩. בנקודה הזו הבורסה סוגרת לו את הפוזיציה בכוח, בפקודת שוק. חיסול של לונג = מכירה כפויה; חיסול של שורט = קנייה כפויה.</p>'
    + '<p><b>מה רואים בגרף:</b></p><ul>'
    + '<li><b>ציר X (למטה)</b> — המחיר. הקו המקווקו הוא המחיר עכשיו.</li>'
    + '<li><b>העמודות</b> — כמה כסף ממונף משוער יחוסל בדיוק במחיר הזה. כל צבע הוא בורסה (צהוב = Binance, תכלת = Bybit, כתום = OKX), והן נערמות זו על זו. משמאל למחיר הנוכחי אלה <b>לונגים</b> (יחוסלו בירידה), מימין — <b>שורטים</b> (יחוסלו בעלייה).</li>'
    + '<li><b>הקו הירוק</b> — הסכום המצטבר של השורטים מהמחיר הנוכחי והלאה למעלה. <b>הקו האדום</b> — הסכום המצטבר של הלונגים מהמחיר והלאה למטה. כך קוראים "כמה יחוסל אם המחיר יגיע עד X": גובה הקו ב-X, על הציר הימני.</li>'
    + '<li><b>המסגרת הצהובה</b> — לא קבועה: היא מחושבת מחדש בכל עדכון (כל 60 שניות). היא מתחילה במחיר הנוכחי ונגמרת במחיר שבו יחוסל סכום עגול של שורטים (⁦$50M⁩, ⁦$100M⁩, ⁦$250M⁩, ⁦$500M⁩, ⁦$1B⁩ וכן הלאה) — הסכום העגול הגדול ביותר שהוא עד כמחצית (⁦45%⁩) מכל השורטים בטווח שבחרת. לכן הרוחב שלה תלוי ב: <b>המחיר עכשיו</b> (זז — היא זזה), <b>"נתוני"</b> (שבוע/חודש/שנה — כמה פוזיציות נכנסות לחישוב), <b>"טווח מחירים"</b> (⁦±15%⁩ וכו׳ — משנה את סך השורטים ולכן את הסכום העגול), ו<b>איפה יושבים האשכולות</b>.<br>👁 <b>איך לקרוא אותה:</b> <b>מסגרת צרה</b> אומרת שיש הרבה שורטים צפופים קרוב למחיר, כלומר "דלק" קרוב: מספיקה עלייה קטנה כדי לחסל סכום גדול ולהאיץ את המהלך. <b>מסגרת רחבה</b> אומרת שהשורטים מפוזרים ורחוקים: צריך עלייה גדולה כדי לחסל אותם, והדלק פחות זמין.</li>'
    + '<li><b>התיבות על הגרף</b> — כמה לונגים מתחת למחיר וכמה שורטים מעליו בסך הכול, בטווח המחירים שבחרת.</li></ul>'
    + '<p><b>על מה לשים לב:</b></p><ul>'
    + '<li><b>עמודות גבוהות קרובות למחיר</b> הן "מגנטים": המחיר נוטה להימשך לשם, כי החיסולים שם הם פקודות שוק שמאיצות את התנועה (מפל חיסולים).</li>'
    + '<li><b>קו מצטבר שמטפס בחדות</b> — אזור שבו תנועה קטנה במחיר תחסל הרבה כסף; שם לצפות לתנועה מהירה.</li>'
    + '<li><b>איזה צד גדול יותר</b> — הרבה יותר שורטים מעל מאשר לונגים מתחת = סיכון גדול יותר לסחיטת שורטים (קפיצה למעלה), ולהפך.</li>'
    + '<li><b>אחרי שאשכול "נאכל"</b> הוא נעלם מהמפה; לרוב המחיר מאט או מתהפך כשהדלק בצד אחד נגמר.</li>'
    + '<li><b>"נתוני" (הטווח):</b> יום/שבוע = פוזיציות טריות, חשוב למסחר קצר. חודש–שנה = פוזיציות ישנות שעדיין פתוחות, לתמונה הגדולה (הסרטון השתמש בשנה).</li></ul>'
    + '<p><b>חלונית הריחוף:</b> העבר את העכבר על כל מחיר: כמה יחוסל שם בכל בורסה, כמה בסך הכול עד לשם, תמהיל המינוף (פי 100, פי 50, פי 25 או פי 10), מתי נפתחו הפוזיציות ובאיזה מחיר כניסה, ומתי המחיר נסחר שם לאחרונה.</p>'
    + '<p class="muted"><b>מגבלות:</b> הערכת מודל — הבורסות לא מפרסמות איפה כל פוזיציה תחוסל. המודל לוקח את הגידול ב-Open Interest בכל נר ומניח פיזור מינוף מקובל. הסכומים לא מדויקים; מה שחשוב הוא <b>איפה</b> האשכולות ומה <b>היחס</b> בין הצדדים. לא ייעוץ השקעות.</p></details>',
  '<details class="explain lm-help"><summary>📖 How to read the liquidation map</summary><p>Bars = estimated leveraged positions liquidated at each price, stacked by exchange; left of the price are longs (liquidated on a drop), right are shorts (on a rise). The green / red curves add them up from the current price outward: read "how much is liquidated if price reaches X" from the curve height at X. Tall bars near price act as magnets; the bigger side is the bigger squeeze risk. A model estimate, not real positions.</p></details>'];
  const HELP_LS = ['<details class="explain lm-help" open><summary>📖 איך קוראים את הלונג/שורט לפי חשבונות — ועל מה לשים לב</summary>'
    + '<p><b>מה זה:</b> מכל החשבונות שיש להם פוזיציה פתוחה בחוזה של הבורסה — כמה אחוז בלונג (מהמרים על עלייה) וכמה בשורט (מהמרים על ירידה). מתעדכן כל 4 שעות.</p><ul>'
    + '<li><b>הקו האדום</b> — אחוז החשבונות בשורט. <b>הקו השחור</b> — המחיר (הציר הימני).</li>'
    + '<li><b>הסימונים</b> — השפל של אחוז השורטים ב-30 יום ("רק X% הימרו על ירידה"), השיא והמצב עכשיו. כמו בסרטון: ב-4 בדצמבר רק ⁦19%⁩ הימרו על ירידה, וב-10 בדצמבר כבר ⁦40%⁩.</li>'
    + '<li><b>חשוב:</b> זה אחוז <b>החשבונות</b>, לא הכסף. חשבון של ⁦$100⁩ שווה כאן לחשבון של מיליון דולר — לכן זה מודד את <b>הקהל</b>, בעיקר סוחרים קטנים.</li></ul>'
    + '<p><b>על מה לשים לב:</b></p><ul>'
    + '<li><b>זה אינדיקטור הפוך (קונטרריאני):</b> כשהקהל צפוף בצד אחד, הצד הזה הוא הדלק. הרבה שורטים = הרבה קניות כפויות אם המחיר עולה (סחיטת שורטים); הרבה לונגים = מכירות כפויות אם יורד.</li>'
    + '<li><b>עלייה חדה באחוז השורטים כשהמחיר לא יורד</b> — הקהל "מאחר" לשורט; לרוב אחריו בא מהלך נגדו.</li>'
    + '<li><b>עם מפת החיסולים:</b> גם הקהל בשורט וגם הרבה שורטים מעל המחיר במפה = סיכוי גבוה יותר לסחיטה למעלה.</li>'
    + '<li><b>עם המימון (Funding):</b> הרבה שורטים + מימון שלילי = השורטים גם משלמים כדי להחזיק — לחץ נוסף עליהם.</li>'
    + '<li><b>Binance מול Bybit:</b> כששתיהן מראות אותה צפיפות, האות חזק יותר.</li></ul>'
    + '<p class="muted"><b>מגבלות:</b> אין כאן גודל פוזיציות; הסוחרים הגדולים יכולים להיות בצד ההפוך. כלי לקריאת מצב הרוח של הקהל, לא תחזית. לא ייעוץ השקעות.</p></details>',
  '<details class="explain lm-help"><summary>📖 How to read long/short (accounts)</summary><p>The share of accounts long vs short on the exchange, every 4 hours. It counts accounts, not money, so it measures the crowd. It is contrarian: a crowded side is the fuel for a squeeze against it. Combine with the liquidation map and funding.</p></details>'];

  function build(d, spanPct) {
    const last = d.last, lo = last * (1 - spanPct), hi = last * (1 + spanPct), N = 140, step = (hi - lo) / N;
    const bins = Array.from({ length: N }, (_, i) => ({ p: lo + (i + 0.5) * step, a: lo + i * step, b: lo + (i + 1) * step, ex: {}, lev: {}, tot: 0, items: [] }));
    d.live.forEach((x) => {
      const k = Math.floor((x.p - lo) / step); if (k < 0 || k >= N) return;
      const b = bins[k]; b.ex[x.ex] = (b.ex[x.ex] || 0) + x.amt; b.lev[x.lev] = (b.lev[x.lev] || 0) + x.amt; b.tot += x.amt; b.items.push(x);
    });
    let cs = 0; const cumS = bins.map((b) => { if (b.p < last) return null; cs += b.tot; return cs; });
    let cl = 0; const cumL = new Array(N).fill(null); for (let i = N - 1; i >= 0; i--) { if (bins[i].p > last) continue; cl += bins[i].tot; cumL[i] = cl; }
    return { bins, cumS, cumL, last, totS: cs, totL: cl, lo, hi };
  }
  function lastTouch(cs, a, b) { for (let i = cs.length - 1; i >= 0; i--) if (cs[i].l <= b && cs[i].h >= a) return cs[i].t; return null; }

  function tipHtml(M, d, i) {
    const b = M.bins[i], up = b.p > M.last, cum = up ? M.cumS[i] : M.cumL[i], tot = up ? M.totS : M.totL;
    const side = W(up ? 'שורטים' : 'לונגים', up ? 'shorts' : 'longs');
    const exs = d.exs.map((e) => '<span><i style="background:' + EXC[e] + '"></i>' + e + ': <b>' + usd(b.ex[e] || 0) + '</b></span>').join('');
    const levs = [100, 50, 25, 10].filter((l) => b.lev[l]).map((l) => W('פי ' + l + ': ', l + 'x: ') + ISO(Math.round(b.lev[l] / (b.tot || 1) * 100) + '%')).join(' · ');
    let born = '', entry = '';
    if (b.items.length) {
      const ws = b.items.reduce((s, x) => s + x.amt, 0), tAvg = b.items.reduce((s, x) => s + x.t * x.amt, 0) / ws, eAvg = b.items.reduce((s, x) => s + x.ent * x.amt, 0) / ws;
      const ts = b.items.map((x) => x.t).sort((p, q) => p - q), d0 = dd(ts[0]), d1 = dd(ts[ts.length - 1]);
      born = d0 === d1 ? W('ב-', 'on ') + d0 : W('בין ' + d0 + ' ל-' + d1 + ', בעיקר סביב ' + dd(tAvg), d0 + '–' + d1 + ', mostly around ' + dd(tAvg));
      entry = px(eAvg);
    }
    const touch = lastTouch(d.candles, b.a, b.b), L = [];
    L.push('<b class="lm-tt-h">' + W('מחיר: בין ' + px(b.a) + ' ל-' + px(b.b), px(b.a) + '–' + px(b.b)) + ' <span class="' + (up ? 'up' : 'dn') + '">(' + pcs(b.p, M.last) + W(' מהמחיר עכשיו', ' from now') + ')</span></b>');
    if (!b.tot) L.push('<span class="muted">' + W('אין כאן חיסולים משוערים בתקופה שנבחרה.', 'No estimated liquidations here in the chosen data range.') + '</span>');
    else {
      L.push((up ? '🟩 ' : '🟥 ') + W('אם המחיר ' + (up ? 'יעלה' : 'ירד') + ' לרמה הזו, יחוסלו כאן <b>' + side + '</b> בסך <b>' + usd(b.tot) + '</b>.', '<b>' + side + '</b> liquidated here if price reaches this level: <b>' + usd(b.tot) + '</b>'));
      L.push('<div class="lm-tt-ex">' + exs + '</div>');
      L.push('📈 ' + W('<b>המצטבר עד כאן:</b> בדרך לרמה הזו יחוסלו בסך הכול <b>' + usd(cum || 0) + '</b>, שהם ' + ISO(Math.round((cum || 0) / (tot || 1) * 100) + '%') + ' מכל ה' + side + ' בטווח המוצג.', '<b>Running total:</b> <b>' + usd(cum || 0) + '</b> on the way, ' + Math.round((cum || 0) / (tot || 1) * 100) + '% of all ' + side + ' in view.'));
      if (levs) L.push('⚙ ' + W('<b>תמהיל המינוף:</b> ', '<b>Leverage mix:</b> ') + levs + W('. ככל שהמינוף גבוה יותר, הפוזיציות נפתחו קרוב יותר למחיר הזה.', '. The higher the leverage, the closer to this price they were opened.'));
      if (born) L.push('🕒 ' + W('<b>מתי נפתחו:</b> ', '<b>Opened:</b> ') + born + W('. מחיר הכניסה הממוצע: ', '; average entry ') + entry + '.');
    }
    L.push('📍 ' + (touch ? W('<b>מה קרה כאן:</b> המחיר נסחר ברמה הזו לאחרונה ב-', '<b>What happened here:</b> price last traded here on ') + ISO(new Date(touch).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) + (up ? W('. מאז הוא מתחתיה, ולכן השורטים שנפתחו מאז עדיין ממתינים כאן.', '; below it since, so shorts opened since still sit here.') : W('. מאז הוא מעליה, ולכן הלונגים שנפתחו מאז עדיין ממתינים כאן.', '; above it since, so longs opened since still sit here.'))
      : W('<b>מה קרה כאן:</b> המחיר לא הגיע לרמה הזו בכל התקופה שנבחרה.', '<b>What happened here:</b> price did not trade here in the chosen range.')));
    if (d.okScale && b.ex.OKX) L.push('<span class="muted">' + W('הנתון של OKX הוא הערכה: לפי היחס בין ה-OI הנוכחי שלה לזה של Binance (את ההיסטוריה שלה אי אפשר לקרוא מהדפדפן).', 'OKX: estimated from its current OI relative to Binance.') + '</span>');
    return L.join('<br>');
  }

  function callouts(M) {
    const A = [], sh = [];
    if (M.totL > 0) { const i = M.cumL.findIndex((v) => v != null); A.push({ x: M.bins[Math.max(0, i)].p, y: M.totL, yref: 'y2', text: W('לונגים מתחת ל-', 'LONGS BELOW ') + px(M.last) + '<br><b>' + W('בסך כ-', '~') + usd(M.totL) + '</b>', bordercolor: '#F23645', ax: 70, ay: -40 }); }
    M.box = null;
    const target = ROUND.filter((r) => r <= M.totS * 0.45).pop();
    if (target) {
      const i = M.cumS.findIndex((v) => v != null && v >= target);
      if (i >= 0) {
        const p = M.bins[i].b;
        M.box = { p, t: target };
        sh.push({ type: 'rect', x0: M.last, x1: p, yref: 'paper', y0: 0, y1: 1, fillcolor: 'rgba(255,193,7,.14)', line: { color: '#FFC107', width: 1.5 } });
        A.push({ x: p, y: 0.82, yref: 'paper', text: '<b>' + usd(target) + W(' שורטים</b><br>יחוסלו עד ', ' OF SHORTS</b><br>WIPED BY ') + '<b>' + px(p) + '</b> (' + pcs(p, M.last) + ')', bordercolor: '#FFC107', ax: -110, ay: -20 });
      }
    }
    if (M.totS > 0) A.push({ x: M.bins[M.cumS.length - 1].p, y: M.totS, yref: 'y2', text: W('שורטים מעל ', 'SHORTS ABOVE ') + px(M.last) + ': <b>' + usd(M.totS) + '</b>', bordercolor: '#089981', ax: -150, ay: -60 });
    return { A: A.map((a) => Object.assign({}, a, { text: rtl(a.text) })).map((a) => Object.assign({ xref: 'x', showarrow: true, arrowhead: 2, arrowcolor: a.bordercolor, bgcolor: 'rgba(255,255,255,.92)', borderwidth: 2, borderpad: 4, font: { size: 12, color: '#131722' } }, a)), sh };
  }

  async function lsData(sym, ex) {
    const get = async (u) => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return r.json(); };
    if (ex === 'Bybit') {
      const [j, k] = await Promise.all([get('https://api.bybit.com/v5/market/account-ratio?category=linear&symbol=' + sym + '&period=4h&limit=180'), get('https://api.bybit.com/v5/market/kline?category=linear&symbol=' + sym + '&interval=240&limit=180')]);
      const pr = new Map((k.result.list || []).map((x) => [+x[0], +x[4]]));
      return (j.result.list || []).map((x) => ({ t: +x.timestamp, long: +x.buyRatio, short: +x.sellRatio, p: pr.get(+x.timestamp) || pr.get(+x.timestamp - 14400000) })).sort((a, b) => a.t - b.t);
    }
    const [j, k] = await Promise.all([get('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=' + sym + '&period=4h&limit=180'), get('https://fapi.binance.com/fapi/v1/klines?symbol=' + sym + '&interval=4h&limit=180')]);
    const pr = new Map(k.map((x) => [+x[0], +x[4]]));
    return j.map((x) => ({ t: +x.timestamp, long: +x.longAccount, short: +x.shortAccount, p: pr.get(+x.timestamp) || pr.get(+x.timestamp - 14400000) })).sort((a, b) => a.t - b.t);
  }

  function mount(box) {
    let sym = 'BTCUSDT', range = '1w', span = 0.15, lsEx = 'Binance', seq = 0, lastD = null, lastM = null, LS = null;
    try { sym = localStorage.getItem('lm-sym') || sym; range = localStorage.getItem('lm-range') || range; span = +localStorage.getItem('lm-span') || span; lsEx = localStorage.getItem('lm-lsex') || lsEx; } catch (_) { /* ignore */ }
    const hi = he() ? 0 : 1;
    box.innerHTML = '<div class="lm-bar"></div><div class="lm-sum"></div><div class="lm-wrap"><div class="lm-plot"></div><div class="lm-tt" hidden></div></div><div class="lm-read"></div>' + HELP_MAP[hi]
      + '<h3 class="lm-h3"></h3><div class="lm-bar lm-bar2"></div><div class="lm-wrap"><div class="lm-plot2"></div><div class="lm-tt" hidden></div></div><div class="lm-read2"></div>' + HELP_LS[hi]
      + '<div class="lm-final"></div><p class="muted lq-note lm-note"></p>';
    const $ = (c) => box.querySelector(c), bar = $('.lm-bar'), plot = $('.lm-plot'), plot2 = $('.lm-plot2'), tts = box.querySelectorAll('.lm-tt');
    const sel = (opts, v, f) => { const s = document.createElement('select'); s.className = 'cp-range'; opts.forEach(([k, n]) => { const o = document.createElement('option'); o.value = k; o.textContent = typeof n === 'function' ? n() : n; s.append(o); }); s.value = String(v); s.onchange = () => f(s.value); return s; };
    const lab = (t, el) => { const l = document.createElement('label'); l.className = 'lm-lab'; l.append(t + ' ', el); return l; };
    const st = document.createElement('span'); st.className = 'lq-status';
    bar.append(lab(W('מטבע', 'Pair'), sel(SYMS.map((x) => [x, x.replace('USDT', '/USDT')]), sym, (v) => { sym = v; save(); draw(); drawLS(); })),
      lab(W('נתוני', 'Data of'), sel(RANGES, range, (v) => { range = v; save(); draw(); })),
      lab(W('טווח מחירים', 'Price span'), sel([['0.05', '±5%'], ['0.1', '±10%'], ['0.15', '±15%'], ['0.25', '±25%'], ['0.4', '±40%'], ['0.6', '±60%']], span, (v) => { span = +v; save(); draw(); })), st);
    $('.lm-bar2').append(lab(W('בורסה', 'Exchange'), sel([['Binance', 'Binance'], ['Bybit', 'Bybit']], lsEx, (v) => { lsEx = v; save(); drawLS(); })));
    $('.lm-h3').textContent = W('👥 לונג/שורט לפי חשבונות (Long/Short Accounts) — מי מהמר על מה, כל 4 שעות, 30 יום', '👥 Long/Short (accounts) — who bets on what, every 4 hours, 30 days');
    function save() { try { localStorage.setItem('lm-sym', sym); localStorage.setItem('lm-range', range); localStorage.setItem('lm-span', span); localStorage.setItem('lm-lsex', lsEx); } catch (_) { /* ignore */ } }
    const showTip = (tt, ev, html) => {
      tt.innerHTML = html; tt.hidden = false; const host = tt.parentNode.getBoundingClientRect(), w = Math.min(360, host.width - 16);
      tt.style.width = w + 'px'; let x = ev.clientX - host.left + 14; if (x + w > host.width) x = ev.clientX - host.left - w - 14; tt.style.left = Math.max(4, x) + 'px'; const h = tt.offsetHeight; let y = ev.clientY - host.top - 20; if (y + h > host.height) y = Math.max(4, host.height - h - 4); tt.style.top = Math.max(4, y) + 'px';
    };

    async function draw() {
      const my = ++seq; st.textContent = W('טוען…', 'Loading…');
      try {
        const d = await window.LiqHeat.mapData(sym, range); if (my !== seq) return;
        const M = build(d, span), co = callouts(M), x = M.bins.map((b) => b.p); lastD = d; lastM = M;
        const traces = d.exs.map((e) => ({ type: 'bar', x, y: M.bins.map((b) => b.ex[e] || 0), name: e, marker: { color: EXC[e] }, hoverinfo: 'none' }));
        traces.push({ type: 'scatter', mode: 'lines', x, y: M.cumS, yaxis: 'y2', name: rtl(W('מצטבר — שורטים (למעלה)', 'Cumulative shorts (up)')), line: { color: '#089981', width: 2.5 }, fill: 'tozeroy', fillcolor: 'rgba(8,153,129,.07)', hoverinfo: 'none' });
        traces.push({ type: 'scatter', mode: 'lines', x, y: M.cumL, yaxis: 'y2', name: rtl(W('מצטבר — לונגים (למטה)', 'Cumulative longs (down)')), line: { color: '#F23645', width: 2.5 }, fill: 'tozeroy', fillcolor: 'rgba(242,54,69,.07)', hoverinfo: 'none' });
        window.Plotly.react(plot, traces, {
          height: 500, margin: { l: 60, r: 64, t: 30, b: 50 }, bargap: 0.08, barmode: 'stack', paper_bgcolor: '#fff', plot_bgcolor: '#fff', hovermode: 'x', uirevision: sym + range + span,
          legend: { orientation: 'h', y: 1.1, x: 0 }, xaxis: { tickformat: '$,.0f', title: W('מחיר', 'Price'), showspikes: true, spikemode: 'across', spikecolor: '#9598a1', spikethickness: 1 },
          yaxis: { title: W('מינוף לחיסול בכל מחיר', 'Liquidation leverage per price'), tickformat: '$,.2s', gridcolor: '#eef0f4' },
          yaxis2: { overlaying: 'y', side: 'right', tickformat: '$,.2s', title: W('מצטבר', 'Cumulative'), showgrid: false },
          shapes: [{ type: 'line', x0: M.last, x1: M.last, yref: 'paper', y0: 0, y1: 1, line: { color: '#131722', width: 1.5, dash: 'dot' } }].concat(co.sh),
          annotations: [{ x: M.last, yref: 'paper', y: 1.02, text: rtl(W('מחיר עכשיו: ', 'Current price ') + px(M.last)), showarrow: false, yanchor: 'bottom', font: { size: 11 } }].concat(co.A),
        }, { displaylogo: false, responsive: true });
        if (!plot.dataset.bound) {
          plot.dataset.bound = '1';
          plot.on('plotly_hover', (e) => { const i = e.points && e.points[0] ? e.points[0].pointIndex : -1; if (i >= 0 && lastM) showTip(tts[0], e.event, tipHtml(lastM, lastD, i)); });
          plot.on('plotly_unhover', () => { tts[0].hidden = true; });
        }
        const marks = (cum, tot, dir) => [0.25, 0.5, 0.75, 1].map((f) => { const t = tot * f; let i = -1; if (dir > 0) i = cum.findIndex((v) => v != null && v >= t); else for (let k = cum.length - 1; k >= 0; k--) if (cum[k] != null && cum[k] >= t) { i = k; break; } return i >= 0 ? [M.bins[i].p, cum[i]] : null; }).filter(Boolean);
        const row = ([p, v]) => '<div>' + W('עד ', 'by ') + '<b>' + px(p) + '</b> (' + pcs(p, M.last) + '): <b>' + usd(v) + '</b></div>';
        $('.lm-sum').innerHTML = '<div class="lm-box up"><b>' + W('🟩 שורטים שיחוסלו בעלייה', '🟩 Shorts liquidated on a rise') + '</b>' + marks(M.cumS, M.totS, 1).map(row).join('') + '</div>'
          + '<div class="lm-box dn"><b>' + W('🟥 לונגים שיחוסלו בירידה', '🟥 Longs liquidated on a drop') + '</b>' + marks(M.cumL, M.totL, -1).map(row).join('') + '</div>';
        const side = M.totS > M.totL * 1.3 ? 1 : M.totL > M.totS * 1.3 ? -1 : 0;
        const big = (up) => M.bins.filter((b) => (up ? b.p > M.last : b.p < M.last)).sort((a, b) => b.tot - a.tot).slice(0, 3).map((b) => px(b.p) + ' (' + usd(b.tot) + ')').join(', ');
        $('.lm-read').innerHTML = '<p><b>' + W('מה זה אומר עכשיו: ', 'What it says now: ') + '</b>' + (side > 0
          ? W(`יש יותר "דלק" מעל המחיר (${usd(M.totS)} שורטים) מאשר מתחתיו (${usd(M.totL)} לונגים). המחיר נוטה לנוע לכיוון הנזילות, ולכן הסיכון לסחיטת שורטים — קפיצה חדה למעלה — גדול יותר. האשכולות הגדולים למעלה: ${big(true)}.`, `More fuel above (${usd(M.totS)} shorts) than below (${usd(M.totL)} longs): a short squeeze is the bigger risk. Biggest clusters above: ${big(true)}.`)
          : side < 0 ? W(`יש יותר "דלק" מתחת למחיר (${usd(M.totL)} לונגים) מאשר מעליו (${usd(M.totS)} שורטים). הסיכון לניעור לונגים — ירידה חדה — גדול יותר. האשכולות הגדולים למטה: ${big(false)}.`, `More fuel below (${usd(M.totL)} longs) than above (${usd(M.totS)} shorts): a long flush is the bigger risk. Biggest clusters below: ${big(false)}.`)
            : W(`הדלק מאוזן: ${usd(M.totS)} שורטים מעל מול ${usd(M.totL)} לונגים מתחת — שני הצדדים ממונפים, ואפשר לצפות לתנועה חדה לשני הכיוונים. האשכולות הגדולים: למעלה ${big(true)}; למטה ${big(false)}.`, `Balanced: both sides are leveraged. Clusters above ${big(true)}; below ${big(false)}.`))
          + W(' <span class="muted">העבר את העכבר על כל מחיר בגרף כדי לראות מה יש בו.</span>', ' <span class="muted">Hover any price for details.</span>') + '</p>';
        st.textContent = W('עודכן ', 'Updated ') + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' · ' + d.exs.join(' + ');
        final();
      } catch (e) { if (my === seq) st.textContent = W('לא ניתן לטעון נתונים כרגע', 'Could not load data right now'); console.warn('liqmap', e); }
    }

    async function drawLS() {
      try {
        const a = (await lsData(sym, lsEx)).filter((x) => x.short > 0); if (!a.length) return; LS = a;
        const sp = a.map((x) => x.short * 100), mn = a.reduce((m, x) => (x.short < m.short ? x : m), a[0]), mx = a.reduce((m, x) => (x.short > m.short ? x : m), a[0]), now = a[a.length - 1];
        const ann = [[mn, W('רק ', 'ONLY ') + ISO(Math.round(mn.short * 100) + '%') + W(' הימרו על ירידה', '% BET ON A DROP'), '#089981'], [now, W('עכשיו ', 'NOW: ') + ISO(Math.round(now.short * 100) + '%') + W(' מהמרים על ירידה', '% BET ON A DROP'), '#F23645']];
        if (mx !== now && mx !== mn) ann.push([mx, W('שיא: ', 'PEAK: ') + ISO(Math.round(mx.short * 100) + '%') + W(' הימרו על ירידה', '% on a drop'), '#b45309']);
        window.Plotly.react(plot2, [
          { type: 'scatter', mode: 'lines', x: a.map((x) => new Date(x.t)), y: sp, name: rtl(W('אחוז החשבונות בשורט', '% of accounts short')), line: { color: '#F23645', width: 2 }, fill: 'tozeroy', fillcolor: 'rgba(242,54,69,.10)', hoverinfo: 'none' },
          { type: 'scatter', mode: 'lines', x: a.map((x) => new Date(x.t)), y: a.map((x) => x.p), yaxis: 'y2', name: W('מחיר', 'Price'), line: { color: '#131722', width: 1.5 }, hoverinfo: 'none' },
        ], {
          height: 360, margin: { l: 55, r: 64, t: 24, b: 40 }, paper_bgcolor: '#fff', plot_bgcolor: '#fff', hovermode: 'x', legend: { orientation: 'h', y: 1.12, x: 0 },
          xaxis: { showspikes: true, spikemode: 'across', spikecolor: '#9598a1', spikethickness: 1 },
          yaxis: { title: W('% בשורט', '% short'), ticksuffix: '%', gridcolor: '#eef0f4', range: [0, Math.max(...sp) + 14] }, yaxis2: { overlaying: 'y', side: 'right', tickformat: '$,.0f', showgrid: false },
          annotations: ann.map(([p, t, c], k) => ({ x: new Date(p.t), y: p.short * 100, text: rtl('<b>' + dd(p.t) + '</b><br>' + t), showarrow: true, arrowhead: 2, arrowcolor: c, bordercolor: c, borderwidth: 2, bgcolor: 'rgba(255,255,255,.92)', font: { size: 11 }, borderpad: 4, ax: [60, -50, -150][k], ay: [-55, 60, -20][k], xanchor: 'center', yanchor: [ 'bottom', 'top', 'middle'][k] })),
        }, { displaylogo: false, responsive: true });
        if (!plot2.dataset.bound) {
          plot2.dataset.bound = '1';
          plot2.on('plotly_hover', (e) => {
            const i = e.points && e.points[0] ? e.points[0].pointIndex : -1; if (i < 0 || !LS || !LS[i]) return; const x = LS[i], y = LS[Math.max(0, i - 6)];
            showTip(tts[1], e.event, '<b class="lm-tt-h">' + ISO(new Date(x.t).toLocaleString('he-IL', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) + '</b><br>'
              + W('מחיר: ', 'Price: ') + '<b>' + (x.p ? px(x.p) : '—') + '</b><br>' + W('🟩 חשבונות בלונג: ', '🟩 Accounts long: ') + '<b>' + ISO((x.long * 100).toFixed(1) + '%') + '</b> · ' + W('🟥 בשורט: ', '🟥 short: ') + '<b>' + ISO((x.short * 100).toFixed(1) + '%') + '</b><br>'
              + W('יחס לונג/שורט: ', 'Long/short ratio: ') + '<b>' + ISO((x.long / x.short).toFixed(2)) + '</b><br>' + W('שינוי ב-24 שעות: ', '24 h change: ') + ISO(((x.short - y.short) * 100 >= 0 ? '+' : '−') + Math.abs((x.short - y.short) * 100).toFixed(1)) + W(' נקודות אחוז בשורטים', ' pts short')
              + '<br><span class="muted">' + W('זה אחוז החשבונות, לא הכסף: הרבה חשבונות קטנים בשורט = הקהל מהמר על ירידה.', 'Share of accounts, not money: many small accounts short = the crowd bets on a drop.') + '</span>');
          });
          plot2.on('plotly_unhover', () => { tts[1].hidden = true; });
        }
        const ch = (now.short - a[Math.max(0, a.length - 37)].short) * 100;
        $('.lm-read2').innerHTML = '<p><b>' + W('מה זה אומר עכשיו: ', 'What it says now: ') + '</b>' + W(`${ISO(Math.round(now.short * 100) + '%')} מהחשבונות ב-${lsEx} בשורט (${ch >= 0 ? 'עלייה' : 'ירידה'} של ${ISO(Math.abs(ch).toFixed(0))} נקודות אחוז ב-6 הימים האחרונים). השפל ב-30 הימים: ${ISO(Math.round(mn.short * 100) + '%')} ב-${dd(mn.t)}; השיא: ${ISO(Math.round(mx.short * 100) + '%')} ב-${dd(mx.t)}. `, `${Math.round(now.short * 100)}% of ${lsEx} accounts are short (${ch >= 0 ? '+' : ''}${ch.toFixed(0)} pts in 6 days). `)
          + (now.short >= 0.38 ? W('הרבה חשבונות קטנים מהמרים על ירידה — סימן "נגדי": כשהקהל צפוף בשורט, השורטים הם הדלק לסחיטה כלפי מעלה (ראה את מפת החיסולים למעלה).', 'Many small accounts bet on a drop — contrarian: crowded shorts are fuel for a squeeze up.')
            : now.short <= 0.25 ? W('מעט מאוד חשבונות בשורט — הקהל צפוף בלונג. זה הדלק לניעור כלפי מטה.', 'Very few accounts short — the crowd is crowded long: fuel for a flush down.')
              : W('אין צפיפות קיצונית לאף צד.', 'No extreme crowding either way.')) + '</p>';
        final();
      } catch (e) { console.warn('liqmap ls', e); }
    }

    function final() {
      if (!lastM) return; const M = lastM, now = LS && LS[LS.length - 1], ratio = M.totS / (M.totL || 1);
      const rName = (RANGES.find((r) => r[0] === range) || [0, () => range])[1]();
      $('.lm-final').innerHTML = '<h3>' + W('🧾 הסיכום — תמונת מצב של עכשיו, משני הגרפים למעלה', '🧾 Summary — a snapshot of now, from both charts above') + '</h3>'
        + '<p class="lm-final-src">' + W(`<b>על מה הוא מבוסס:</b> (1) <b>מפת החיסולים</b> — פוזיציות ממונפות שנפתחו בתקופה האחרונה של <b>${rName}</b> (לפי "נתוני"), ב-${(lastD && lastD.exs || []).join(' + ')}, בטווח מחירים <b>${ISO('±' + Math.round(span * 100) + '%')}</b> מהמחיר עכשיו (${px(M.last)}); (2) <b>לונג/שורט לפי חשבונות</b> — הנר האחרון של 4 שעות ב-${lsEx}. `
          + '<b>למה הוא לא מתייחס:</b> זו לא תחזית לטווח זמן (לא "מחר" ולא "השבוע"). הוא אומר <b>איפה</b> נמצא הדלק ולאיזה כיוון הסיכון גדול יותר — לא <b>מתי</b> המחיר יגיע לשם. שינוי של "נתוני" או "טווח מחירים" למעלה משנה את המספרים. מתעדכן כל 60 שניות.', `<b>Based on:</b> the liquidation map (positions opened in the last ${rName}, ±${Math.round(span * 100)}%) and the latest 4h long/short accounts on ${lsEx}. Not a time forecast: it says where the fuel is, not when price gets there.`) + '</p><ul>'
        + '<li>📊 ' + W('אם המחיר יעלה עד ', 'If price rises to ') + '<b>' + px(M.hi) + '</b> (' + ISO('+' + Math.round(span * 100) + '%') + '): ' + W('יחוסלו כ-', 'about ') + '<b>' + usd(M.totS) + W('</b> של שורטים.', '</b> of shorts get liquidated.') + '</li>'
        + '<li>📊 ' + W('אם המחיר ירד עד ', 'If price falls to ') + '<b>' + px(M.lo) + '</b> (' + ISO('−' + Math.round(span * 100) + '%') + '): ' + W('יחוסלו כ-', 'about ') + '<b>' + usd(M.totL) + W('</b> של לונגים.', '</b> of longs get liquidated.') + '</li>'
        + '<li>📊 ' + W('היחס: ', 'Ratio: ') + '<b>' + (ratio >= 1 ? ratio.toFixed(1) + W(' דולר שורטים על כל דולר לונגים', ' $ of shorts per $ of longs') : (1 / ratio).toFixed(1) + W(' דולר לונגים על כל דולר שורטים', ' $ of longs per $ of shorts')) + '</b>.</li>'
        + (M.box ? '<li>🟨 ' + W(`המסגרת הצהובה: מ-${px(M.last)} עד <b>${px(M.box.p)}</b> (${pcs(M.box.p, M.last)}) יחוסלו כ-<b>${usd(M.box.t)}</b> שורטים — בערך מחצית מהשורטים בטווח. <b>איך לקרוא:</b> מסגרת צרה = הרבה שורטים צפופים קרוב למחיר, כלומר דלק קרוב שמספיקה תנועה קטנה כדי להצית; מסגרת רחבה = השורטים מפוזרים ורחוקים, וצריך עלייה גדולה כדי לחסל אותם. המסגרת משתנה עם המחיר ועם הבחירות למעלה.`, `Yellow frame: ${usd(M.box.t)} of shorts by ${px(M.box.p)}.`) + '</li>' : '')
        + (now ? '<li>👥 ' + W('הקהל (לונג/שורט חשבונות): ', 'The crowd: ') + ISO(Math.round(now.short * 100) + '%') + W(' מהחשבונות בשורט' + (now.short >= 0.38 ? ' — הרבה, כלומר דלק לסחיטה למעלה.' : now.short <= 0.25 ? ' — מעט, כלומר הקהל צפוף בלונג.' : ' — לא קיצוני.'), '% of accounts short.') + '</li>' : '')
        + '<li>🧭 <b>' + W('המשמעות (שני הגרפים יחד): ', 'Meaning: ') + '</b>' + (ratio > 1.3 && (!now || now.short >= 0.3) ? W('גם המפה וגם הקהל מצביעים על דלק למעלה: מהלך לכיוון אשכולות השורטים סביר יותר לפני ירידה. אחרי ניקוי השורטים, אם לונגים מאוחרים נכנסים — הצד השני הופך לדלק.', 'Map and crowd both point to fuel above: a move into the short clusters is likelier first; once cleared and late longs pile in, the other side becomes the fuel.')
          : ratio < 0.77 ? W('הדלק מתחת למחיר: הסיכון הגדול הוא ניעור לונגים לכיוון האשכולות למטה.', 'The fuel is below: the bigger risk is a flush into the long clusters.')
            : W('שני הצדדים ממונפים במידה דומה: צפויות תנועות חדות לשני הכיוונים; לחכות לשבירה ברורה.', 'Both sides similarly leveraged: expect sharp moves both ways; wait for a clear break.')) + '</li></ul>';
    }

    $('.lm-note').textContent = W('הערכת מודל, לא פוזיציות אמיתיות: מבוסס על ה-Open Interest והנרות של Binance ו-Bybit (OKX — לפי היחס של ה-OI הנוכחי שלה), מינוף בין פי 10 לפי 100; רמה נמחקת כשהמחיר עובר דרכה. הסכומים יכולים להיות שונים מ-Coinglass; מה שחשוב הוא איפה האשכולות. הלונג/שורט הוא אחוז החשבונות (לא הכסף). מתעדכן כל 60 שניות. לא ייעוץ השקעות.',
      'Model estimate, not real positions: Binance and Bybit open interest and candles (OKX scaled by its current OI), 10x–100x; a level disappears once price trades through it. Totals can differ from Coinglass; what matters is where the clusters are. Long/short is the share of accounts, not money. Updates every 60 s. Not investment advice.');
    box.addEventListener('mouseleave', () => tts.forEach((t) => { t.hidden = true; }));
    draw(); drawLS();
    setInterval(() => { if (!document.hidden) { draw(); drawLS(); } }, 60000);
  }
  window.LiqMap = { mount };
  const start = () => { const b = document.getElementById('lq-map'); if (b && window.Plotly && window.LiqHeat) mount(b); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
