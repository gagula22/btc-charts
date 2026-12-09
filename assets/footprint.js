/* footprint.js — volume footprint on flow.html ("נפח וזרימה"), v1 (2026-12-09, Moshe).
 * TradingView's footprint chart type needs a paid plan and cannot be embedded on other sites, so this builds the same thing
 * from Binance spot 1-SECOND klines (free, no key, history of 30+ days; every 1s candle carries its volume and its
 * aggressive-buy "taker" volume). Each second's buy / sell volume goes to the price row(s) it traded in, so the footprint is
 * nearly exact (a second's range is tiny). Cost: 1H candle = 4 requests, 4H = 15, 1D = 87 (cached per candle).
 * For each of the last CLOSED 1D / 4H / 1H candles (arrows step back, "live" shows the forming candle):
 *   - ladder per price row: sell (bid, aggressive sellers) × buy (ask, aggressive buyers), delta, a total-volume bar;
 *   - POC (most volume), 70% value area, diagonal imbalances like TradingView (buy at P ≥ 300% of sell at P−1 row, sell at P ≥
 *     300% of buy at P+1 row), stacked imbalances (3+ in a row), unfinished auctions (both sides traded at the high / low);
 *   - "what the candle says": a plain-language reading and a direction (bullish / bearish / neutral) with the reasons.
 */
(function () {
  'use strict';
  const I = window.I18N, he = () => I.lang === 'he', W = (a, b) => (he() ? a : b);
  const $ = (id) => document.getElementById(id), fin = Number.isFinite;
  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const HOSTS = ['https://api.binance.com', 'https://data-api.binance.vision'];
  const TFS = [['1d', 86400, ['הנר היומי', 'Daily candle']], ['4h', 14400, ['נר 4 שעות', '4-hour candle']], ['1h', 3600, ['הנר השעתי', '1-hour candle']]];
  const RATIO = 3, STACK = 3;
  const cache = {}; const back = { '1d': 1, '4h': 1, '1h': 1 }; // 1 = last closed, 0 = the forming candle, 2.. = older
  const sym = () => (window.__flowSym ? window.__flowSym() : 'BTCUSDT');
  const fmtP = (v) => { const d = v >= 1000 ? 0 : v >= 10 ? 2 : v >= 1 ? 3 : 5; return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  const fmtV = (v) => { const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (a / 1e3).toFixed(1) + 'K' : a >= 100 ? a.toFixed(0) : a >= 1 ? a.toFixed(1) : a.toFixed(3)); };
  const pct = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(1) + '%';
  const ltr = (s) => '<span dir="ltr">' + s + '</span>';
  const dt = (t, sec) => { const d = new Date(t * 1000); return d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' }) + (sec < 86400 ? ' ' + d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false }) : ''); };

  async function kl(q) { let err; for (const h of HOSTS) { try { const r = await fetch(h + '/api/v3/klines?' + q); if (!r.ok) throw new Error(r.status); return await r.json(); } catch (e) { err = e; } } throw err; }
  async function seconds(s, from, to, onProg) { // all 1s candles in [from, to)
    const n = Math.ceil((to - from) / 1000), chunks = []; for (let i = 0; i < n; i++) chunks.push(from + i * 1000);
    const out = new Array(n); let done = 0, k = 0;
    await Promise.all(Array.from({ length: 6 }, async () => { while (k < n) { const i = k++; const st = chunks[i];
      out[i] = await kl('symbol=' + s + '&interval=1s&limit=1000&startTime=' + st * 1000 + '&endTime=' + (Math.min(st + 1000, to) * 1000 - 1)); done++; if (onProg) onProg(done / n); } }));
    return out.flat().map((x) => ({ h: +x[2], l: +x[3], c: +x[4], v: +x[5], b: +x[9] }));
  }
  const nice = (x) => { const p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; };

  function build(sec, k, secs) {
    const hi = k.h, lo = k.l, step = nice((hi - lo) / 34 || k.c * 0.0005), base = Math.floor(lo / step) * step, R = Math.max(1, Math.floor((hi - base) / step) + 1);
    const buy = new Array(R).fill(0), sell = new Array(R).fill(0);
    secs.forEach((x) => { const a = Math.max(0, Math.min(R - 1, Math.floor((x.l - base) / step))), z = Math.max(0, Math.min(R - 1, Math.floor((x.h - base) / step))), n = z - a + 1; for (let r = a; r <= z; r++) { buy[r] += x.b / n; sell[r] += (x.v - x.b) / n; } });
    const tot = buy.map((b, i) => b + sell[i]); let poc = 0; tot.forEach((v, i) => { if (v > tot[poc]) poc = i; });
    const all = tot.reduce((p, q) => p + q, 0); let a = poc, z = poc, ins = tot[poc];
    while (ins < all * 0.7 && (a > 0 || z < R - 1)) { const dn = a > 0 ? tot[a - 1] : -1, up = z < R - 1 ? tot[z + 1] : -1; if (up >= dn) ins += tot[++z]; else ins += tot[--a]; }
    // diagonal imbalances (TradingView): buy at row i vs sell one row below; sell at row i vs buy one row above
    const bi = buy.map((b, i) => i > 0 && b > 0 && b >= RATIO * Math.max(sell[i - 1], 1e-12) && (sell[i - 1] > 0 || b > all / R * 0.2));
    const si = sell.map((s, i) => i < R - 1 && s > 0 && s >= RATIO * Math.max(buy[i + 1], 1e-12) && (buy[i + 1] > 0 || s > all / R * 0.2));
    const stacks = (arr) => { const o = []; let st = -1; for (let i = 0; i <= R; i++) { if (i < R && arr[i]) { if (st < 0) st = i; } else if (st >= 0) { if (i - st >= STACK) o.push([st, i - 1]); st = -1; } } return o; };
    const B = buy.reduce((p, q) => p + q, 0), S = sell.reduce((p, q) => p + q, 0);
    // unfinished auction: real two-sided trade at the extreme row (both sides ≥ 25% of each other and the row is not a thin tail).
    // A thin, one-sided extreme = the auction "finished" there (TradingView marks both-sides-non-zero at the exact tick;
    // our rows are wider than a tick, so a minimum size keeps it meaningful)
    const med = tot.slice().sort((x, y) => x - y)[Math.floor(R / 2)] || 0;
    const uf = (i) => { const mn = Math.min(buy[i], sell[i]), mxx = Math.max(buy[i], sell[i]); return mxx > 0 && mn / mxx >= 0.25 && tot[i] >= 0.3 * med; };
    return { sec, k, step, base, R, buy, sell, tot, poc, a, z, bi, si, bStack: stacks(bi), sStack: stacks(si), B, S, D: B - S, all,
      ufHi: uf(R - 1), ufLo: uf(0), px: (i) => base + i * step };
  }

  function read(F, prevD, tf) {
    const k = F.k, rng = k.h - k.l || 1, cp = (k.c - k.l) / rng, up = k.c >= k.o, dp = F.all ? F.D / F.all : 0, pocP = F.px(F.poc) + F.step / 2, pp = (pocP - k.l) / rng;
    const coin = sym().replace(/USDT$|BTC$/, ''), cv = (v) => ltr(fmtV(v) + ' ' + coin), P = (v) => ltr('$' + fmtP(v)), cpp = Math.round(cp * 100), ppp = Math.round(pp * 100);
    const nm = { '1d': W('הנר היומי', 'the daily candle'), '4h': W('נר 4 השעות', 'the 4-hour candle'), '1h': W('הנר השעתי', 'the 1-hour candle') }[tf] || W('הנר', 'the candle');
    const R = [], sc = { v: 0 }; const add = (s, t) => { sc.v += s; R.push([s, t]); };
    // 1) who controlled the candle: delta = market buys − market sells
    const dTxt = W(`נקנה "בשוק" ${cv(F.B)} ונמכר "בשוק" ${cv(F.S)}. ההפרש (הדלתא) ${cv(F.D)}, כלומר ${ltr(pct(dp))} מכל הנפח של הנר.`, `${fmtV(F.B)} ${coin} was bought at market and ${fmtV(F.S)} ${coin} sold at market. The difference (delta) is ${fmtV(F.D)} ${coin}, ${pct(dp)} of the candle's volume.`);
    if (dp > 0.04) add(up ? 1 : 1.5, W(`<b>הקונים האגרסיביים שלטו ב${nm}.</b> ${dTxt} כשיותר קונים לוחצים "קנה עכשיו" ממוכרים שלוחצים "מכור עכשיו", הקונים הם אלה שמזיזים את המחיר.`, `<b>Aggressive buyers controlled ${nm}.</b> ${dTxt} When more buyers hit "buy now" than sellers hit "sell now", buyers are the ones moving price.`) + (up ? '' : W(` <b>אבל הנר נסגר אדום</b> (נפתח ב-${P(k.o)} ונסגר נמוך יותר, ב-${P(k.c)}): הקונים דחפו, ובכל זאת המחיר ירד. זה אומר שמוכר גדול עמד מולם עם פקודות מכירה ממתינות ו"ספג" את כל הקניות. אם המחיר מפסיק לרדת מכאן — זו ספיגה של קונים בתחתית (סימן חיובי).`, ` <b>But the candle closed red</b> (opened at ${fmtP(k.o)}, closed lower at ${fmtP(k.c)}): buyers pushed and price still fell. A large seller stood against them with resting sell orders and absorbed the buying. If price stops falling here — buyers are absorbing at the low (a positive sign).`)));
    else if (dp < -0.04) add(up ? -1.5 : -1, W(`<b>המוכרים האגרסיביים שלטו ב${nm}.</b> ${dTxt} כשיותר מוכרים לוחצים "מכור עכשיו" מקונים שלוחצים "קנה עכשיו", המוכרים הם אלה שמזיזים את המחיר.`, `<b>Aggressive sellers controlled ${nm}.</b> ${dTxt} When more sellers hit "sell now" than buyers hit "buy now", sellers are the ones moving price.`) + (up ? W(` <b>אבל הנר נסגר ירוק</b> (נפתח ב-${P(k.o)} ונסגר גבוה יותר, ב-${P(k.c)}): המחיר עלה למרות שהמוכרים לחצו יותר. כלומר העלייה לא באה מקונים אגרסיביים אמיתיים, אלא מסגירת שורטים או מקונים פסיביים שחיכו עם פקודות. עלייה כזו נוטה להיות חלשה ולא להחזיק.`, ` <b>But the candle closed green</b> (opened at ${fmtP(k.o)}, closed higher at ${fmtP(k.c)}): price rose although sellers pushed more. The rise did not come from real aggressive buyers but from short covering or passive buyers waiting with orders. Such a rise tends to be weak.`) : ''));
    else add(0, W(`<b>אף צד לא שלט ב${nm}.</b> ${dTxt} הפרש של פחות מ-4% הוא כמעט תיקו: הקונים והמוכרים האגרסיביים היו בערך שווים — שיווי משקל.`, `<b>No side controlled ${nm}.</b> ${dTxt} A difference under 4% is almost a tie: aggressive buyers and sellers were about equal — balance.`));
    // 2) where it closed inside its own range
    const cTxt = W(`הנר נע בין שפל ${P(k.l)} לשיא ${P(k.h)} (טווח של ${P(rng)}) ונסגר ב-${P(k.c)} — כלומר ב-${cpp}% מהטווח (0% = נסגר בשפל, 100% = נסגר בשיא).`, `The candle ranged from a low of ${fmtP(k.l)} to a high of ${fmtP(k.h)} (a ${fmtP(rng)} range) and closed at ${fmtP(k.c)} — ${cpp}% of the range (0% = closed at the low, 100% = at the high).`);
    if (cp > 0.7) add(0.75, W(`<b>הנר נסגר קרוב לשיא שלו.</b> ${cTxt} סגירה בשליש העליון אומרת שעד הרגע האחרון של הנר הקונים החזיקו את המחיר למעלה ולא נתנו לו לרדת — סימן לחוזק.`, `<b>The candle closed near its high.</b> ${cTxt} A close in the top third means buyers held price up to the very end — a sign of strength.`));
    else if (cp < 0.3) add(-0.75, W(`<b>הנר נסגר קרוב לשפל שלו.</b> ${cTxt} סגירה בשליש התחתון אומרת שעד הרגע האחרון המוכרים לחצו את המחיר למטה — סימן לחולשה.`, `<b>The candle closed near its low.</b> ${cTxt} A close in the bottom third means sellers pressed price down to the very end — a sign of weakness.`));
    else add(0, W(`<b>הנר נסגר באמצע הטווח שלו.</b> ${cTxt} סגירה באמצע = אף צד לא ניצח עד הסוף.`, `<b>The candle closed mid-range.</b> ${cTxt} A middle close = neither side won to the end.`));
    // 3) where the big money traded (POC)
    const pTxt = W(`ה-POC — המחיר שבו נסחר הכי הרבה כסף בנר (הפס הצהוב) — הוא ${P(pocP)}, ב-${ppp}% מגובה הנר.`, `The POC — the price where the most money traded in the candle (the yellow bar) — is ${fmtP(pocP)}, at ${ppp}% of the candle's height.`);
    if (pp < 0.33) add(up ? 0.5 : 0.25, W(`<b>הכסף הגדול נסחר בתחתית הנר.</b> ${pTxt} ` + (up ? `הסוחרים הגדולים קנו למטה, ומשם המחיר עלה וסגר ב-${P(k.c)}. מחיר שבו נכנס הרבה כסף הופך לרוב ל<b>תמיכה</b>: אם המחיר יחזור ל-${P(pocP)}, סביר שהקונים האלה יגנו עליו.` : `הרבה כסף נסחר ליד השפל — סימן שקונים התחילו להיכנס שם, גם אם הנר עוד נסגר נמוך.`), `<b>The big money traded at the bottom of the candle.</b> ${pTxt} ` + (up ? `Large traders bought low and price rose from there to close at ${fmtP(k.c)}. A price where a lot of money entered usually becomes <b>support</b>: if price returns to ${fmtP(pocP)}, those buyers are likely to defend it.` : `A lot of money traded near the low — a sign buyers started stepping in there, even if the candle still closed low.`)));
    else if (pp > 0.67) add(up ? -0.25 : -0.5, W(`<b>הכסף הגדול נסחר בראש הנר.</b> ${pTxt} ` + (up ? `הרבה כסף החליף ידיים למעלה — אולי מוכרים גדולים שמימשו שם, גם אם הנר נסגר ירוק.` : `הסוחרים הגדולים נסחרו למעלה, ומשם המחיר ירד וסגר ב-${P(k.c)}. מחיר שבו נסחר הרבה כסף ואז המחיר ירד הופך לרוב ל<b>התנגדות</b>: מי שקנה שם נמצא עכשיו בהפסד, וכשהמחיר יחזור ל-${P(pocP)} רבים מהם ימכרו כדי "לצאת באפס".`), `<b>The big money traded at the top of the candle.</b> ${pTxt} ` + (up ? `A lot of money changed hands high — perhaps large sellers taking profit there, even though the candle closed green.` : `Large traders traded high, then price fell to close at ${fmtP(k.c)}. A price where much money traded before a drop usually becomes <b>resistance</b>: those who bought there are now at a loss, and when price returns to ${fmtP(pocP)} many will sell to get out at breakeven.`)));
    else add(0, W(`<b>הכסף הגדול נסחר באמצע הנר.</b> ${pTxt} מסחר מאוזן סביב המרכז — אין רמז ברור לכיוון מהמיקום שלו.`, `<b>The big money traded mid-candle.</b> ${pTxt} Balanced trade around the centre — no clear directional hint from its location.`));
    // 4) stacked imbalances
    F.bStack.forEach(([a, z]) => add(1, W(`<b>חוסר איזון קונים מוערם בין ${P(F.px(a))} ל-${P(F.px(z) + F.step)}</b> (${z - a + 1} רמות מחיר ברצף, מסומנות במסגרת ירוקה). בכל אחת מהרמות האלה הקונים האגרסיביים קנו פי 3 ויותר ממה שהמוכרים מכרו ברמה שמתחתיה. זה אומר שהקונים "דרסו" את המוכרים בכל הדרך למעלה. אזור כזה הופך לרוב ל<b>תמיכה</b> כשהמחיר חוזר אליו.`, `<b>Stacked buy imbalance between ${fmtP(F.px(a))} and ${fmtP(F.px(z) + F.step)}</b> (${z - a + 1} consecutive price levels, framed green). At each of these levels aggressive buyers bought 3× or more what sellers sold one level below. Buyers overran sellers all the way up. Such a zone usually becomes <b>support</b> when price returns.`)));
    F.sStack.forEach(([a, z]) => add(-1, W(`<b>חוסר איזון מוכרים מוערם בין ${P(F.px(a))} ל-${P(F.px(z) + F.step)}</b> (${z - a + 1} רמות ברצף, מסומנות במסגרת אדומה). בכל רמה המוכרים האגרסיביים מכרו פי 3 ויותר ממה שהקונים קנו ברמה שמעליה — המוכרים דחפו בכוח למטה. אזור כזה הופך לרוב ל<b>התנגדות</b>.`, `<b>Stacked sell imbalance between ${fmtP(F.px(a))} and ${fmtP(F.px(z) + F.step)}</b> (${z - a + 1} consecutive levels, framed red). At each level aggressive sellers sold 3× or more what buyers bought one level above — sellers pushed hard. Such a zone usually becomes <b>resistance</b>.`)));
    const nb = F.bi.filter(Boolean).length, ns = F.si.filter(Boolean).length;
    if (!F.bStack.length && !F.sStack.length && (nb || ns)) add(0, W(`<b>חוסרי איזון בודדים:</b> ${nb} רמות שבהן הקונים גברו פי 3 ו-${ns} שבהן המוכרים גברו פי 3 (מסומנות במסגרת). חוסר איזון בודד הוא רמז חלש; רק 3 ברצף ("מוערם") נחשבים לאות משמעותי.`, `<b>Single imbalances:</b> ${nb} levels where buyers won 3× and ${ns} where sellers won 3× (framed). A single imbalance is a weak hint; only 3 in a row ("stacked") is a meaningful signal.`));
    // 5) unfinished auctions
    if (F.ufHi) add(0.25, W(`<b>"מכירה פומבית לא גמורה" בשיא ${P(k.h)}.</b> בשורת המחיר הגבוהה ביותר נסחרו גם קונים וגם מוכרים בכמויות דומות. בשוק "בריא" השיא נוצר כשהקונים פשוט נגמרים — שם יש קונים ואפס מוכרים. כאן הקרב לא הוכרע, ולכן לרוב המחיר <b>חוזר לבדוק את השיא הזה</b> בהמשך.`, `<b>"Unfinished auction" at the high ${fmtP(k.h)}.</b> At the top price row both buyers and sellers traded in similar amounts. A "clean" high forms when buyers simply run out — buyers and zero sellers. Here the fight was not decided, so price usually <b>comes back to test this high</b>.`));
    if (F.ufLo) add(-0.25, W(`<b>"מכירה פומבית לא גמורה" בשפל ${P(k.l)}.</b> בשורת המחיר הנמוכה ביותר נסחרו גם קונים וגם מוכרים בכמויות דומות — הקרב בשפל לא הוכרע, ולכן לרוב המחיר <b>חוזר לבדוק את השפל הזה</b>.`, `<b>"Unfinished auction" at the low ${fmtP(k.l)}.</b> At the bottom row both buyers and sellers traded in similar amounts — the fight at the low was not decided, so price usually <b>comes back to test this low</b>.`));
    // 6) change from the previous candle
    if (fin(prevD)) { if (F.D > 0 && prevD < 0) add(0.5, W(`<b>הדלתא התהפכה:</b> בנר הקודם המוכרים שלטו (${cv(prevD)}), ובנר הזה הקונים (${cv(F.D)}). הקונים חזרו.`, `<b>Delta flipped:</b> sellers controlled the previous candle (${fmtV(prevD)}), buyers this one (${fmtV(F.D)}). Buyers returned.`)); else if (F.D < 0 && prevD > 0) add(-0.5, W(`<b>הדלתא התהפכה:</b> בנר הקודם הקונים שלטו (${cv(prevD)}), ובנר הזה המוכרים (${cv(F.D)}). המוכרים חזרו.`, `<b>Delta flipped:</b> buyers controlled the previous candle (${fmtV(prevD)}), sellers this one (${fmtV(F.D)}). Sellers returned.`)); }
    const v = sc.v, dir = v >= 1.5 ? [2, W('שורי', 'Bullish'), 'up'] : v >= 0.5 ? [1, W('נוטה לשורי', 'Leaning bullish'), 'up'] : v <= -1.5 ? [-2, W('דובי', 'Bearish'), 'dn'] : v <= -0.5 ? [-1, W('נוטה לדובי', 'Leaning bearish'), 'dn'] : [0, W('ניטרלי', 'Neutral'), ''];
    const vah = F.px(F.z) + F.step, val = F.px(F.a);
    const how = W(`<b>איך הגעתי למסקנה:</b> כל סיבה למעלה קיבלה ניקוד — ▲ לטובת עלייה, ▼ לטובת ירידה (הדלתא ומיקום הסגירה שוקלים הכי הרבה). הסכום כאן ${ltr((v >= 0 ? '+' : '') + v.toFixed(2))}: מעל +1.5 שורי, +0.5 עד +1.5 נוטה לשורי, בין −0.5 ל-+0.5 ניטרלי, −0.5 עד −1.5 נוטה לדובי, מתחת ל-−1.5 דובי.`, `<b>How the conclusion was reached:</b> each reason above was scored — ▲ for up, ▼ for down (delta and close location weigh most). The sum here is ${(v >= 0 ? '+' : '') + v.toFixed(2)}: above +1.5 bullish, +0.5 to +1.5 leaning bullish, −0.5 to +0.5 neutral, −0.5 to −1.5 leaning bearish, below −1.5 bearish.`);
    const next = dir[0] > 0 ? W(`<b>מה לצפות:</b> המשך עלייה סביר כל עוד המחיר מחזיק מעל ה-POC (${P(pocP)}). ירידה מתחת לתחתית אזור הערך של הנר (VAL ${P(val)}) מבטלת את הקריאה.`, `<b>What to expect:</b> further upside is likely while price holds above the POC (${fmtP(pocP)}). A drop below the candle's value-area low (VAL ${fmtP(val)}) cancels the read.`)
      : dir[0] < 0 ? W(`<b>מה לצפות:</b> המשך ירידה סביר כל עוד המחיר נשאר מתחת ל-POC (${P(pocP)}). חזרה מעל ראש אזור הערך של הנר (VAH ${P(vah)}) מבטלת את הקריאה.`, `<b>What to expect:</b> further downside is likely while price stays below the POC (${fmtP(pocP)}). A move back above the candle's value-area high (VAH ${fmtP(vah)}) cancels the read.`)
        : W(`<b>מה לצפות:</b> אין יתרון ברור. הקצוות של אזור הערך של הנר (${P(val)}–${P(vah)}) הם הרמות לשים עליהן עין: שבירה של אחד מהם, עם דלתא באותו כיוון בנר הבא, תקבע את הכיוון.`, `<b>What to expect:</b> no clear edge. The candle's value-area edges (${fmtP(val)}–${fmtP(vah)}) are the levels to watch: a break of one, with delta in the same direction on the next candle, sets the direction.`);
    return { dir, R, next, how, pocP, dp };
  }

  function ladder(F) {
    const mx = Math.max(...F.tot) || 1, mb = Math.max(...F.buy, ...F.sell) || 1, k = F.k;
    const rows = [], ri = (v) => Math.max(0, Math.min(F.R - 1, Math.floor((v - F.base) / F.step))), iO = ri(k.o), iC = ri(k.c);
    const tag = (i) => (i === iC ? '<span class="fp-oc c ' + (k.c >= k.o ? 'up' : 'dn') + '">' + W('סגירה ', 'Close ') + fmtP(k.c) + '</span>' : '') + (i === iO ? '<span class="fp-oc o">' + W('פתיחה ', 'Open ') + fmtP(k.o) + '</span>' : '');
    for (let i = F.R - 1; i >= 0; i--) {
      const p = F.px(i), inVA = i >= F.a && i <= F.z, d = F.buy[i] - F.sell[i], body = p + F.step > Math.min(k.o, k.c) && p <= Math.max(k.o, k.c);
      const sA = Math.min(0.85, 0.08 + F.sell[i] / mb * 0.8), bA = Math.min(0.85, 0.08 + F.buy[i] / mb * 0.8);
      rows.push('<tr data-i="' + i + '" class="' + (i === F.poc ? 'poc ' : '') + (inVA ? 'va' : '') + '"><td class="fp-p">' + tag(i) + fmtP(p) + '</td><td class="fp-c' + (body ? (k.c >= k.o ? ' bu' : ' bd') : (p + F.step > k.l && p <= k.h ? ' wk' : '')) + '"></td>' +
        '<td class="fp-s' + (F.si[i] ? ' imb' : '') + '" style="background:rgba(242,54,69,' + sA.toFixed(2) + ')">' + fmtV(F.sell[i]) + '</td><td class="fp-x">×</td>' +
        '<td class="fp-b' + (F.bi[i] ? ' imb' : '') + '" style="background:rgba(8,153,129,' + bA.toFixed(2) + ')">' + fmtV(F.buy[i]) + '</td>' +
        '<td class="fp-d ' + (d >= 0 ? 'up' : 'dn') + '">' + fmtV(d) + '</td><td class="fp-bar"><i style="width:' + (F.tot[i] / mx * 100).toFixed(1) + '%"></i></td></tr>');
    }
    return '<table class="fp-t" dir="ltr"><thead><tr><th data-k="p">' + W('מחיר', 'Price') + ' ⓘ</th><th data-k="c"></th><th data-k="s">' + W('מכירה', 'Sell') + ' ⓘ</th><th></th><th data-k="b">' + W('קנייה', 'Buy') + ' ⓘ</th><th data-k="d">' + W('דלתא', 'Delta') + ' ⓘ</th><th data-k="v">' + W('נפח', 'Volume') + ' ⓘ</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>';
  }


  // ---------- hover explanations on the footprint (Moshe: point at the footprint and see what it shows) ----------
  const tipBox = el('div', 'hm-tip fp-tip'); tipBox.hidden = true; document.body.append(tipBox);
  const showTip = (ev, html) => { tipBox.innerHTML = html; tipBox.hidden = false; const w = Math.min(360, window.innerWidth - 16); tipBox.style.width = w + 'px';
    let x = ev.clientX + 14, y = ev.clientY + 14; if (x + w > window.innerWidth - 8) x = ev.clientX - w - 14; tipBox.style.left = Math.max(8, x) + 'px'; tipBox.style.top = (y + window.scrollY) + 'px'; };
  const COLTIP = {
    p: [W('מחיר', 'Price'), W('רצועת המחיר של השורה (מהמחיר הזה ועד השורה שמעליה). השורות מסודרות מהגבוה למטה.', 'The row\'s price band (from this price to the row above). Rows run from high to low.')],
    s: [W('מכירה (אדום)', 'Sell (red)'), W('כמה מטבעות נמכרו "בשוק" ברמת המחיר הזו — מוכרים שלחצו "מכור עכשיו". אדום חזק יותר = יותר מכירה. מסגרת = חוסר איזון מוכרים (פי 3 ויותר מהקנייה ברמה שמעליה).', 'How many coins were sold at market at this price — sellers who hit "sell now". Stronger red = more selling. A frame = sell imbalance (3× or more the buying one level above).')],
    b: [W('קנייה (ירוק)', 'Buy (green)'), W('כמה מטבעות נקנו "בשוק" ברמת המחיר הזו — קונים שלחצו "קנה עכשיו". ירוק חזק יותר = יותר קנייה. מסגרת = חוסר איזון קונים (פי 3 ויותר מהמכירה ברמה שמתחתיה).', 'How many coins were bought at market at this price — buyers who hit "buy now". Stronger green = more buying. A frame = buy imbalance (3× or more the selling one level below).')],
    d: [W('דלתא', 'Delta'), W('קנייה פחות מכירה ברמה הזו. חיובי (ירוק) = הקונים גברו כאן, שלילי (אדום) = המוכרים גברו.', 'Buys minus sells at this level. Positive (green) = buyers won here, negative (red) = sellers won.')],
    v: [W('נפח', 'Volume'), W('כל המסחר ברמה הזו (קנייה + מכירה). הפס הצהוב = POC, הרמה עם הכי הרבה מסחר. רקע אפור = אזור הערך (70% מהנפח).', 'All trading at this level (buys + sells). The yellow bar = POC, the most-traded level. Grey background = value area (70% of volume).')],
    c: [W('גוף הנר', 'Candle body'), W('ירוק/אדום = גוף הנר (בין הפתיחה לסגירה). אפור = הפתיל (מחירים שהמחיר נגע בהם ולא נסגר בהם).', 'Green/red = the candle body (between open and close). Grey = the wick (prices touched but not closed at).')],
  };
  document.addEventListener('mousemove', (ev) => {
    const td = ev.target.closest && ev.target.closest('.fp-t td, .fp-t th'); if (!td) { tipBox.hidden = true; return; }
    const panel = td.closest('.fp-panel'), F = panel && panel._F; if (!F) return;
    if (td.tagName === 'TH') { const k = td.dataset.k; if (COLTIP[k]) showTip(ev, '<b>' + COLTIP[k][0] + '</b><span>' + COLTIP[k][1] + '</span>'); return; }
    const tr = td.closest('tr'), i = +tr.dataset.i; if (!fin(i)) return;
    const coin = sym().replace(/USDT$|BTC$/, ''), lo = F.px(i), hi = lo + F.step, b = F.buy[i], s0 = F.sell[i], d = b - s0, k = F.k, pocI = F.poc;
    const out = ['<b>' + W('מחיר ', 'Price ') + ltr(fmtP(lo) + '–' + fmtP(hi)) + '</b>'];
    out.push(W(`<span>נמכר בשוק <b>${ltr(fmtV(s0) + ' ' + coin)}</b>, נקנה בשוק <b>${ltr(fmtV(b) + ' ' + coin)}</b> → דלתא <b class="${d >= 0 ? 'up' : 'dn'}">${ltr(fmtV(d))}</b>: ${Math.abs(d) < (b + s0) * 0.05 ? 'כמעט תיקו ברמה הזו.' : d > 0 ? 'הקונים גברו ברמה הזו.' : 'המוכרים גברו ברמה הזו.'}</span>`, `<span>Sold at market <b>${fmtV(s0)} ${coin}</b>, bought at market <b>${fmtV(b)} ${coin}</b> → delta <b class="${d >= 0 ? 'up' : 'dn'}">${fmtV(d)}</b>: ${Math.abs(d) < (b + s0) * 0.05 ? 'almost a tie at this level.' : d > 0 ? 'buyers won at this level.' : 'sellers won at this level.'}</span>`));
    out.push(W(`<span>זה ${(F.tot[i] / F.all * 100).toFixed(1)}% מכל המסחר של הנר.</span>`, `<span>That is ${(F.tot[i] / F.all * 100).toFixed(1)}% of all the candle's trading.</span>`));
    if (i === pocI) out.push(W('<span>🟨 <b>POC</b> — הרמה שבה נסחר הכי הרבה בנר. "המחיר ההוגן" שעליו השוק הסכים; המחיר נוטה לחזור אליו, והוא משמש תמיכה או התנגדות.</span>', '<span>🟨 <b>POC</b> — the most-traded level of the candle. The "fair price" the market agreed on; price tends to return to it and it acts as support or resistance.</span>'));
    else if (i >= F.a && i <= F.z) out.push(W('<span>▒ בתוך <b>אזור הערך</b> — הרמות שבהן נסחר 70% מהנפח של הנר.</span>', '<span>▒ Inside the <b>value area</b> — the levels holding 70% of the candle\'s volume.</span>'));
    else out.push(W('<span>מחוץ לאזור הערך — מחיר שהשוק "דחה" (נסחר בו מעט).</span>', '<span>Outside the value area — a price the market "rejected" (little traded).</span>'));
    if (F.bi[i]) out.push(W(`<span>🟩 <b>חוסר איזון קונים:</b> הקנייה כאן (${ltr(fmtV(b))}) גדולה פי ${(b / Math.max(F.sell[i - 1], 1e-9)).toFixed(1)} מהמכירה ברמה שמתחת (${ltr(fmtV(F.sell[i - 1]))}). הקונים "דרסו" את המוכרים במחיר הזה.</span>`, `<span>🟩 <b>Buy imbalance:</b> buying here (${fmtV(b)}) is ${(b / Math.max(F.sell[i - 1], 1e-9)).toFixed(1)}× the selling one level below (${fmtV(F.sell[i - 1])}). Buyers overran sellers here.</span>`));
    if (F.si[i]) out.push(W(`<span>🟥 <b>חוסר איזון מוכרים:</b> המכירה כאן (${ltr(fmtV(s0))}) גדולה פי ${(s0 / Math.max(F.buy[i + 1], 1e-9)).toFixed(1)} מהקנייה ברמה שמעל (${ltr(fmtV(F.buy[i + 1]))}). המוכרים "דרסו" את הקונים במחיר הזה.</span>`, `<span>🟥 <b>Sell imbalance:</b> selling here (${fmtV(s0)}) is ${(s0 / Math.max(F.buy[i + 1], 1e-9)).toFixed(1)}× the buying one level above (${fmtV(F.buy[i + 1])}). Sellers overran buyers here.</span>`));
    if (i === F.R - 1) out.push(F.ufHi ? W('<span>⚠ <b>השיא של הנר — מכירה פומבית לא גמורה:</b> גם קונים וגם מוכרים פעלו כאן, הקרב לא הוכרע — לרוב המחיר יחזור לכאן.</span>', '<span>⚠ <b>The candle\'s high — unfinished auction:</b> both sides traded here, the fight was not decided — price usually returns.</span>') : W('<span><b>השיא של הנר — "גמור":</b> המסחר כאן דליל/חד-צדדי — הקונים פשוט נגמרו.</span>', '<span><b>The candle\'s high — "finished":</b> thin, one-sided trade — buyers simply ran out.</span>'));
    if (i === 0) out.push(F.ufLo ? W('<span>⚠ <b>השפל של הנר — מכירה פומבית לא גמורה:</b> הקרב בשפל לא הוכרע — לרוב המחיר יחזור לבדוק אותו.</span>', '<span>⚠ <b>The candle\'s low — unfinished auction:</b> the fight at the low was not decided — price usually returns to test it.</span>') : W('<span><b>השפל של הנר — "גמור":</b> המוכרים פשוט נגמרו כאן.</span>', '<span><b>The candle\'s low — "finished":</b> sellers simply ran out here.</span>'));
    if (k.o >= lo && k.o < hi) out.push(W(`<span>🔹 <b>כאן נפתח הנר:</b> מחיר הפתיחה ${ltr(fmtP(k.o))}.</span>`, `<span>🔹 <b>The candle opened here:</b> open price ${fmtP(k.o)}.</span>`));
    if (k.c >= lo && k.c < hi) out.push(W(`<span>🔸 <b>כאן נסגר הנר:</b> מחיר הסגירה ${ltr(fmtP(k.c))} (${ltr(pct(k.c / k.o - 1))} מהפתיחה).</span>`, `<span>🔸 <b>The candle closed here:</b> close price ${fmtP(k.c)} (${pct(k.c / k.o - 1)} from the open).</span>`));
    const inBody = hi > Math.min(k.o, k.c) && lo <= Math.max(k.o, k.c);
    out.push(inBody ? W(`<span>ברמה הזו נמצא <b>גוף הנר</b> (בין הפתיחה ${ltr(fmtP(k.o))} לסגירה ${ltr(fmtP(k.c))}).</span>`, `<span>This level is in the <b>candle body</b> (between the open ${fmtP(k.o)} and close ${fmtP(k.c)}).</span>`) : W('<span>ברמה הזו רק <b>הפתיל</b> של הנר: המחיר הגיע לכאן אבל לא נשאר.</span>', '<span>Only the candle\'s <b>wick</b> is here: price reached this level but did not stay.</span>'));
    showTip(ev, out.join(''));
  });

  async function panel(tf, sec, name) {
    const box = $('fp-' + tf); const s = sym(); const n = back[tf], now = Date.now() / 1000;
    const open = Math.floor(now / sec) * sec - n * sec, close = open + sec, key = s + '|' + tf + '|' + open;
    box.querySelector('.fp-body').innerHTML = '<p class="muted">' + W('טוען נתוני שנייה-שנייה מ-Binance…', 'Loading second-by-second data from Binance…') + ' <span class="fp-prog"></span></p>';
    try {
      const prog = (f) => { const e = box.querySelector('.fp-prog'); if (e) e.textContent = Math.round(f * 100) + '%'; };
      const get = async (o) => { const kk = s + '|' + tf + '|' + o; if (cache[kk] && o + sec < now) return cache[kk]; const secs = await seconds(s, o, Math.min(o + sec, Math.floor(now)), o === open ? prog : null); if (!secs.length) return null;
        const k = { o: secs[0].c, h: Math.max(...secs.map((x) => x.h)), l: Math.min(...secs.map((x) => x.l)), c: secs[secs.length - 1].c, t: o };
        const ok0 = await kl('symbol=' + s + '&interval=' + tf + '&limit=1&startTime=' + o * 1000).catch(() => null); if (ok0 && ok0[0]) { k.o = +ok0[0][1]; k.h = Math.max(k.h, +ok0[0][2]); k.l = Math.min(k.l, +ok0[0][3]); if (o + sec < now) k.c = +ok0[0][4]; }
        const F = build(sec, k, secs); if (o + sec < now) cache[kk] = F; return F; };
      const F = await get(open); if (!F) throw new Error('no data');
      if (key !== s + '|' + tf + '|' + (Math.floor(Date.now() / 1000 / sec) * sec - back[tf] * sec)) return; // user stepped meanwhile
      let prevD = NaN; const pk = s + '|' + tf + '|' + (open - sec); if (cache[pk]) prevD = cache[pk].D;
      else if (sec <= 14400) { try { const P = await get(open - sec); if (P) prevD = P.D; } catch (_) { /* optional */ } }
      const Rd = read(F, prevD, tf), k = F.k; box._F = F;
      box.querySelector('.fp-when').innerHTML = (n === 0 ? W('🔴 חי · נר שעוד לא נסגר · ', '🔴 Live · candle still open · ') : n === 1 ? W('האחרון שנסגר · ', 'Last closed · ') : W(n - 1 + ' נרות אחורה · ', n - 1 + ' candles back · ')) + ltr(dt(open, sec) + ' → ' + dt(close, sec));
      box.querySelector('.fp-body').innerHTML =
        '<div class="fp-head"><span class="fp-dir ' + Rd.dir[2] + '">' + Rd.dir[1] + '</span>' +
        '<span>' + W('פתיחה ', 'Open ') + '<b>' + ltr(fmtP(k.o)) + '</b> · ' + W('סגירה ', 'Close ') + '<b class="' + (k.c >= k.o ? 'up' : 'dn') + '">' + ltr(fmtP(k.c)) + '</b> (' + ltr(pct(k.c / k.o - 1)) + ') · ' + W('שיא ', 'High ') + ltr(fmtP(k.h)) + ' · ' + W('שפל ', 'Low ') + ltr(fmtP(k.l)) + '</span>' +
        '<span>' + W('נפח ', 'Volume ') + ltr(fmtV(F.all)) + ' · ' + W('דלתא ', 'Delta ') + '<b class="' + (F.D >= 0 ? 'up' : 'dn') + '">' + ltr(fmtV(F.D) + ' (' + pct(Rd.dp) + ')') + '</b> · POC ' + ltr(fmtP(Rd.pocP)) + ' · VA ' + ltr(fmtP(F.px(F.a)) + '–' + fmtP(F.px(F.z) + F.step)) + ' · ' + W('שורה = ', 'row = ') + ltr('$' + fmtP(F.step)) + '</span></div>' +
        '<div class="fp-grid"><div class="fp-ladder">' + ladder(F) + '</div><div class="fp-read"><h4>' + W('מה הנר אומר', 'What the candle says') + '</h4><ul>' + Rd.R.map(([sc, t]) => '<li class="' + (sc > 0 ? 'up' : sc < 0 ? 'dn' : '') + '">' + (sc > 0 ? '▲ ' : sc < 0 ? '▼ ' : '• ') + t + '</li>').join('') + '</ul><p class="fp-how">' + Rd.how + '</p><p class="fp-next">' + Rd.next + '</p>' + (n === 0 ? '<p class="muted">' + W('הנר עוד פתוח: הקריאה משתנה עד שהוא נסגר.', 'The candle is still open: the read changes until it closes.') + '</p>' : '') + '</div></div>';
    } catch (e) { box.querySelector('.fp-body').innerHTML = '<p class="muted">' + W('לא ניתן לטעון כרגע (', 'Could not load right now (') + e.message + W('). ייתכן שלזוג הזה אין נתוני שנייה ב-Binance.', '). This pair may have no 1-second data at Binance.') + '</p>'; }
  }

  function render() {
    const root = $('fp-root'); if (!root) return; root.replaceChildren();
    TFS.forEach(([tf, sec, nm]) => {
      const box = el('div', 'fp-panel'); box.id = 'fp-' + tf;
      const h = el('div', 'fp-top', '<h3>👣 ' + W(nm[0], nm[1]) + ' · ' + sym() + '</h3><span class="fp-when"></span>');
      const nav = el('div', 'fp-nav');
      const b = (txt, t, fn) => { const x = el('button', 'seg', txt); x.type = 'button'; x.title = t; x.addEventListener('click', fn); nav.append(x); };
      b('‹ ' + W('קודם', 'Older'), W('נר אחד אחורה', 'One candle back'), () => { back[tf] = Math.min(back[tf] + 1, tf === '1d' ? 14 : 48); panel(tf, sec, nm); });
      b(W('האחרון שנסגר', 'Last closed'), '', () => { back[tf] = 1; panel(tf, sec, nm); });
      b(W('🔴 נוכחי (חי)', '🔴 Current (live)'), W('הנר שעוד לא נסגר', 'The candle still forming'), () => { back[tf] = 0; panel(tf, sec, nm); });
      b(W('הבא', 'Newer') + ' ›', '', () => { back[tf] = Math.max(0, back[tf] - 1); panel(tf, sec, nm); });
      h.append(nav); box.append(h, el('div', 'fp-body')); root.append(box);
    });
    TFS.forEach(([tf, sec, nm], i) => setTimeout(() => panel(tf, sec, nm), i * 400));
  }
  // refresh: a closed candle is fixed; when a new candle closes (or every 20 s for the live view) reload
  let lastOpen = {};
  setInterval(() => { if (document.hidden) return; TFS.forEach(([tf, sec, nm]) => { const o = Math.floor(Date.now() / 1000 / sec) * sec; if (back[tf] === 0 || lastOpen[tf] !== o) { lastOpen[tf] = o; if (lastOpen.init) panel(tf, sec, nm); } }); lastOpen.init = true; }, 20000);

  function help() {
    const P = (t) => '<p>' + t + '</p>', L = (a) => '<ul>' + a.map((x) => '<li>' + x + '</li>').join('') + '</ul>';
    $('fp-help').innerHTML = he() ? [
      P('<b>מה זה פוטפרינט:</b> "צילום רנטגן" של נר. נר רגיל מראה רק פתיחה, גבוה, נמוך וסגירה. הפוטפרינט מראה מה קרה <b>בתוך</b> הנר: בכל רמת מחיר, כמה נמכר בשוק (משמאל, אדום) וכמה נקנה בשוק (מימין, ירוק). "בשוק" אומר הצד האגרסיבי, מי שלחץ קנה/מכור מיד ולקח את ההצעה שחיכתה.'),
      L(['<b>מכירה × קנייה:</b> כל שורה היא רצועת מחיר. משמאל = נפח המוכרים האגרסיביים, מימין = נפח הקונים האגרסיביים. צבע חזק יותר = יותר נפח.',
        '<b>דלתא:</b> קנייה פחות מכירה. דלתא של הנר כולו = מי שלט בו. דלתא חיובית בנר אדום או שלילית בנר ירוק = <b>ספיגה</b>: צד אחד דחף, וצד גדול אחר עמד מולו בפקודות ממתינות.',
        '<b>POC (מסגרת צהובה):</b> המחיר עם הכי הרבה מסחר בנר — שם נסחר "הכסף הגדול". POC בתחתית של נר עולה = קונים גדולים נכנסו למטה (תמיכה). POC בראש של נר יורד = מוכרים גדולים למעלה (התנגדות).',
        '<b>אזור ערך (רקע אפור):</b> הרמות שבהן נסחר 70% מהנפח של הנר.',
        '<b>חוסר איזון (מספר מודגש ומסגרת):</b> כמו ב-TradingView — קנייה ברמה מסוימת גדולה פי 3 ומעלה מהמכירה ברמה שמתחתיה (באלכסון), או מכירה גדולה פי 3 מהקנייה ברמה שמעליה. זה מראה איפה צד אחד "דרס" את השני.',
        '<b>חוסר איזון מוערם:</b> 3 רמות ומעלה ברצף. אחד הסימנים החזקים בפוטפרינט: אזור כזה הופך לרוב לתמיכה (קונים) או התנגדות (מוכרים) כשהמחיר חוזר אליו.',
        '<b>מכירה פומבית לא גמורה:</b> כשבשיא (או בשפל) של הנר נסחרו גם קונים וגם מוכרים, השוק לא "סיים" את הבדיקה של הרמה. לרוב המחיר חוזר אליה. בשיא "גמור" יש רק קונים ואפס מוכרים (או להפך) — שם המכירה הפומבית נגמרה.',
        '<b>העמודה הצרה ליד המחיר:</b> גוף הנר (ירוק/אדום) והפתיל (אפור), כדי לראות איפה בנר נמצאת כל שורה.']),
      P('<b>איך לקרוא את "מה הנר אומר":</b> הקריאה משלבת את הדלתא, איפה הנר נסגר, איפה ה-POC, חוסרי איזון מוערמים, מכירות פומביות לא גמורות, ושינוי הדלתא מהנר הקודם. כל סיבה מסומנת ▲ (תומכת בעלייה) או ▼ (תומכת בירידה), והכיוון הוא הסיכום שלהן. "מה לצפות" אומר מה מאשר את הקריאה ומה מבטל אותה.'),
      P('<b>בשיטת וויקוף:</b> הפוטפרינט מראה את המאמץ מול התוצאה. Spring טוב = שפל עם הרבה מכירה שנספגה (דלתא חיובית או POC בתחתית) וסגירה גבוהה. UTAD = שיא עם קנייה אגרסיבית שנבלעה (דלתא שלילית או POC למעלה) וסגירה נמוכה. SOS = נר עם חוסר איזון קונים מוערם ודלתא חיובית חזקה.'),
      P('<b>מקור ודיוק:</b> נבנה מנרות של שנייה אחת של Binance (spot), שבכל אחד מהם רשום כמה נקנה בשוק. בתוך שנייה אחת המחיר כמעט לא זז, ולכן החלוקה לרמות מחיר כמעט מדויקת. נר יומי = 86,400 שניות = 87 בקשות, ולכן הוא נטען כמה שניות. הנתונים הם של Binance בלבד, לא של כל הבורסות. לא ייעוץ השקעות.'),
    ].join('') : [
      P('<b>What a footprint is:</b> an X-ray of a candle. A normal candle shows only open, high, low and close; the footprint shows what happened <b>inside</b> it: at each price, how much was sold at market (left, red) and bought at market (right, green). "At market" means the aggressive side that hit buy/sell immediately against a resting order.'),
      L(['<b>Sell × Buy:</b> each row is a price band. Left = aggressive sellers\' volume, right = aggressive buyers\'. Stronger colour = more volume.', '<b>Delta:</b> buys minus sells; the whole candle\'s delta = who controlled it. Positive delta in a red candle or negative in a green one = <b>absorption</b>: one side pushed and a large other side stood against it with resting orders.', '<b>POC (yellow frame):</b> the price with the most trading — where the big money traded. POC at the bottom of an up candle = big buyers came in low (support); at the top of a down candle = big sellers high (resistance).', '<b>Value area (grey background):</b> the rows holding 70% of the candle\'s volume.', '<b>Imbalance (bold, framed):</b> as on TradingView — buys at a level 3×+ the sells one row below (diagonal), or sells 3×+ the buys one row above: where one side overran the other.', '<b>Stacked imbalance:</b> 3+ in a row, one of the strongest footprint signs: the zone usually becomes support (buyers) or resistance (sellers) when price returns.', '<b>Unfinished auction:</b> when both buyers and sellers traded at the candle\'s high (or low), the market did not finish testing it and usually returns. A "finished" high has buyers and zero sellers (or the reverse).', '<b>The narrow column by the price:</b> the candle body (green/red) and wick (grey), to see where in the candle each row is.']),
      P('<b>Reading "what the candle says":</b> it combines delta, where the candle closed, where the POC is, stacked imbalances, unfinished auctions and the delta change from the previous candle. Each reason is marked ▲ (supports up) or ▼ (supports down); the direction is their sum. "What to expect" says what confirms and what cancels the read.'),
      P('<b>Wyckoff:</b> the footprint shows effort versus result. A good Spring = a low with heavy selling absorbed (positive delta or POC at the bottom) and a high close. A UTAD = a high where aggressive buying was swallowed (negative delta or POC on top) and a low close. An SOS = a candle with stacked buy imbalances and strong positive delta.'),
      P('<b>Source and accuracy:</b> built from Binance spot 1-second candles, each recording its market-buy volume; within one second price barely moves, so the split by price is nearly exact. A daily candle = 86,400 seconds = 87 requests, so it takes a few seconds. Binance only, not all exchanges. Not investment advice.'),
    ].join('');
  }

  function start() { if (!$('fp-root')) return; help(); render(); window.addEventListener('flowsym', render); document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => setTimeout(() => { help(); render(); }, 0))); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
