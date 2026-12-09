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

  function read(F, prevD) {
    const k = F.k, rng = k.h - k.l || 1, cp = (k.c - k.l) / rng, up = k.c >= k.o, dp = F.all ? F.D / F.all : 0, pocP = F.px(F.poc) + F.step / 2, pp = (pocP - k.l) / rng;
    const R = [], sc = { v: 0 }; const add = (s, he0, en0) => { sc.v += s; R.push([s, W(he0, en0)]); };
    if (dp > 0.04) add(up ? 1 : 1.5, `הדלתא חיובית (${pct(dp)} מהנפח): קונים אגרסיביים שלטו בנר` + (up ? '.' : ' — למרות שהנר נסגר אדום. מישהו גדול מכר בפקודות ממתינות ו"ספג" את הקונים; אם המחיר לא ממשיך לרדת, זו ספיגה של קנייה בתחתית.'), `Delta is positive (${pct(dp)} of volume): aggressive buyers controlled the candle` + (up ? '.' : ' — although it closed red. Someone large sold into them with resting orders; if price does not fall further, buyers are absorbing at the low.'));
    else if (dp < -0.04) add(up ? -1.5 : -1, `הדלתא שלילית (${pct(dp)} מהנפח): מוכרים אגרסיביים שלטו בנר` + (up ? ' — למרות שהנר נסגר ירוק. העלייה נעשתה בלי קונים אגרסיביים (סגירת שורטים או קנייה פסיבית): עלייה חלשה.' : '.'), `Delta is negative (${pct(dp)} of volume): aggressive sellers controlled the candle` + (up ? ' — although it closed green. The rise lacked aggressive buyers (short covering or passive buying): a weak rise.' : '.'));
    else add(0, `הדלתא קרובה לאפס (${pct(dp)}): אף צד לא שלט — שיווי משקל.`, `Delta is near zero (${pct(dp)}): no side in control — balance.`);
    if (cp > 0.7) add(0.75, `הנר נסגר בחלק העליון של הטווח שלו (${Math.round(cp * 100)}%): הקונים החזיקו עד הסוף.`, `The candle closed in the upper part of its range (${Math.round(cp * 100)}%): buyers held to the end.`);
    else if (cp < 0.3) add(-0.75, `הנר נסגר בחלק התחתון של הטווח (${Math.round(cp * 100)}%): המוכרים החזיקו עד הסוף.`, `The candle closed in the lower part of its range (${Math.round(cp * 100)}%): sellers held to the end.`);
    if (pp < 0.33) add(up ? 0.5 : 0.25, `ה-POC (המחיר עם הכי הרבה מסחר, ${ltr(fmtP(pocP))}) בשליש התחתון: הכסף הגדול נסחר למטה${up ? ' ומשם המחיר עלה — האזור הזה הוא עכשיו תמיכה' : ''}.`, `The POC (most-traded price, ${fmtP(pocP)}) is in the lower third: the big money traded low${up ? ' and price rose from there — that area is now support' : ''}.`);
    else if (pp > 0.67) add(up ? -0.25 : -0.5, `ה-POC (${ltr(fmtP(pocP))}) בשליש העליון: הכסף הגדול נסחר למעלה${up ? '' : ' ומשם המחיר ירד — האזור הזה הוא עכשיו התנגדות'}.`, `The POC (${fmtP(pocP)}) is in the upper third: the big money traded high${up ? '' : ' and price fell from there — that area is now resistance'}.`);
    else add(0, `ה-POC (${ltr(fmtP(pocP))}) באמצע הנר: מסחר מאוזן סביב המרכז.`, `The POC (${fmtP(pocP)}) is mid-candle: balanced trade around the centre.`);
    F.bStack.forEach(([a, z]) => add(1, `חוסר איזון קונים מוערם (${z - a + 1} רמות ברצף) בין ${ltr(fmtP(F.px(a)))} ל-${ltr(fmtP(F.px(z) + F.step))}: קונים אגרסיביים "דרסו" את המוכרים שם. אזור כזה משמש לרוב תמיכה כשהמחיר חוזר אליו.`, `Stacked buy imbalance (${z - a + 1} levels) between ${fmtP(F.px(a))} and ${fmtP(F.px(z) + F.step)}: aggressive buyers overran sellers there. Such a zone usually acts as support when price returns.`));
    F.sStack.forEach(([a, z]) => add(-1, `חוסר איזון מוכרים מוערם (${z - a + 1} רמות ברצף) בין ${ltr(fmtP(F.px(a)))} ל-${ltr(fmtP(F.px(z) + F.step))}: מוכרים אגרסיביים דחפו בכוח. אזור כזה משמש לרוב התנגדות.`, `Stacked sell imbalance (${z - a + 1} levels) between ${fmtP(F.px(a))} and ${fmtP(F.px(z) + F.step)}: aggressive sellers pushed hard. Such a zone usually acts as resistance.`));
    if (F.ufHi) add(0.25, `מכירה פומבית לא גמורה בשיא (${ltr(fmtP(k.h))}): גם קונים וגם מוכרים פעלו בגבוה ביותר, כלומר השוק לא "סיים" שם. לרוב המחיר חוזר לבדוק את השיא הזה.`, `Unfinished auction at the high (${fmtP(k.h)}): both sides traded at the top, so the market did not "finish" there. Price usually comes back to test that high.`);
    if (F.ufLo) add(-0.25, `מכירה פומבית לא גמורה בשפל (${ltr(fmtP(k.l))}): לרוב המחיר חוזר לבדוק את השפל הזה.`, `Unfinished auction at the low (${fmtP(k.l)}): price usually comes back to test that low.`);
    if (fin(prevD)) { if (F.D > 0 && prevD < 0) add(0.5, 'הדלתא התהפכה מחיובית לשלילית בנר הקודם לחיובית עכשיו: הקונים חזרו.', 'Delta flipped from negative in the previous candle to positive now: buyers returned.'); else if (F.D < 0 && prevD > 0) add(-0.5, 'הדלתא התהפכה מחיובית בנר הקודם לשלילית עכשיו: המוכרים חזרו.', 'Delta flipped from positive in the previous candle to negative now: sellers returned.'); }
    const v = sc.v, dir = v >= 1.5 ? [2, W('שורי', 'Bullish'), 'up'] : v >= 0.5 ? [1, W('נוטה לשורי', 'Leaning bullish'), 'up'] : v <= -1.5 ? [-2, W('דובי', 'Bearish'), 'dn'] : v <= -0.5 ? [-1, W('נוטה לדובי', 'Leaning bearish'), 'dn'] : [0, W('ניטרלי', 'Neutral'), ''];
    const next = dir[0] > 0 ? W(`מה לצפות: המשך עלייה סביר כל עוד המחיר מחזיק מעל ה-POC (${ltr(fmtP(pocP))})${F.bStack.length ? ' ומעל אזור חוסר האיזון של הקונים' : ''}. ירידה מתחת ל-VAL (${ltr(fmtP(F.px(F.a)))}) מבטלת את הקריאה.`, `What to expect: further upside is likely while price holds above the POC (${fmtP(pocP)})${F.bStack.length ? ' and the buy-imbalance zone' : ''}. A drop below VAL (${fmtP(F.px(F.a))}) cancels the read.`)
      : dir[0] < 0 ? W(`מה לצפות: המשך ירידה סביר כל עוד המחיר נשאר מתחת ל-POC (${ltr(fmtP(pocP))})${F.sStack.length ? ' ומתחת לאזור חוסר האיזון של המוכרים' : ''}. חזרה מעל VAH (${ltr(fmtP(F.px(F.z) + F.step))}) מבטלת את הקריאה.`, `What to expect: further downside is likely while price stays below the POC (${fmtP(pocP)})${F.sStack.length ? ' and the sell-imbalance zone' : ''}. A move back above VAH (${fmtP(F.px(F.z) + F.step)}) cancels the read.`)
        : W(`מה לצפות: אין יתרון ברור. הקצוות של אזור הערך (${ltr(fmtP(F.px(F.a)))}–${ltr(fmtP(F.px(F.z) + F.step))}) הם הרמות לשים עליהן עין: שבירה של אחד מהם עם דלתא באותו כיוון תקבע את הכיוון.`, `What to expect: no clear edge. The value-area edges (${fmtP(F.px(F.a))}–${fmtP(F.px(F.z) + F.step)}) are the levels to watch: a break of one with delta in the same direction sets the direction.`);
    return { dir, R, next, pocP, dp };
  }

  function ladder(F) {
    const mx = Math.max(...F.tot) || 1, mb = Math.max(...F.buy, ...F.sell) || 1, k = F.k;
    const rows = [];
    for (let i = F.R - 1; i >= 0; i--) {
      const p = F.px(i), inVA = i >= F.a && i <= F.z, d = F.buy[i] - F.sell[i], body = p + F.step > Math.min(k.o, k.c) && p <= Math.max(k.o, k.c);
      const sA = Math.min(0.85, 0.08 + F.sell[i] / mb * 0.8), bA = Math.min(0.85, 0.08 + F.buy[i] / mb * 0.8);
      rows.push('<tr class="' + (i === F.poc ? 'poc ' : '') + (inVA ? 'va' : '') + '"><td class="fp-p">' + fmtP(p) + '</td><td class="fp-c' + (body ? (k.c >= k.o ? ' bu' : ' bd') : (p + F.step > k.l && p <= k.h ? ' wk' : '')) + '"></td>' +
        '<td class="fp-s' + (F.si[i] ? ' imb' : '') + '" style="background:rgba(242,54,69,' + sA.toFixed(2) + ')">' + fmtV(F.sell[i]) + '</td><td class="fp-x">×</td>' +
        '<td class="fp-b' + (F.bi[i] ? ' imb' : '') + '" style="background:rgba(8,153,129,' + bA.toFixed(2) + ')">' + fmtV(F.buy[i]) + '</td>' +
        '<td class="fp-d ' + (d >= 0 ? 'up' : 'dn') + '">' + fmtV(d) + '</td><td class="fp-bar"><i style="width:' + (F.tot[i] / mx * 100).toFixed(1) + '%"></i></td></tr>');
    }
    return '<table class="fp-t" dir="ltr"><thead><tr><th>' + W('מחיר', 'Price') + '</th><th></th><th>' + W('מכירה', 'Sell') + '</th><th></th><th>' + W('קנייה', 'Buy') + '</th><th>' + W('דלתא', 'Delta') + '</th><th>' + W('נפח', 'Volume') + '</th></tr></thead><tbody>' + rows.join('') + '</tbody></table>';
  }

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
      const Rd = read(F, prevD), k = F.k;
      box.querySelector('.fp-when').innerHTML = (n === 0 ? W('🔴 חי · נר שעוד לא נסגר · ', '🔴 Live · candle still open · ') : n === 1 ? W('האחרון שנסגר · ', 'Last closed · ') : W(n - 1 + ' נרות אחורה · ', n - 1 + ' candles back · ')) + ltr(dt(open, sec) + ' → ' + dt(close, sec));
      box.querySelector('.fp-body').innerHTML =
        '<div class="fp-head"><span class="fp-dir ' + Rd.dir[2] + '">' + Rd.dir[1] + '</span>' +
        '<span>O ' + ltr(fmtP(k.o)) + ' · H ' + ltr(fmtP(k.h)) + ' · L ' + ltr(fmtP(k.l)) + ' · C ' + ltr(fmtP(k.c)) + ' (' + ltr(pct(k.c / k.o - 1)) + ')</span>' +
        '<span>' + W('נפח ', 'Volume ') + ltr(fmtV(F.all)) + ' · ' + W('דלתא ', 'Delta ') + '<b class="' + (F.D >= 0 ? 'up' : 'dn') + '">' + ltr(fmtV(F.D) + ' (' + pct(Rd.dp) + ')') + '</b> · POC ' + ltr(fmtP(Rd.pocP)) + ' · VA ' + ltr(fmtP(F.px(F.a)) + '–' + fmtP(F.px(F.z) + F.step)) + ' · ' + W('שורה = ', 'row = ') + ltr('$' + fmtP(F.step)) + '</span></div>' +
        '<div class="fp-grid"><div class="fp-ladder">' + ladder(F) + '</div><div class="fp-read"><h4>' + W('מה הנר אומר', 'What the candle says') + '</h4><ul>' + Rd.R.map(([sc, t]) => '<li class="' + (sc > 0 ? 'up' : sc < 0 ? 'dn' : '') + '">' + (sc > 0 ? '▲ ' : sc < 0 ? '▼ ' : '• ') + t + '</li>').join('') + '</ul><p class="fp-next">' + Rd.next + '</p>' + (n === 0 ? '<p class="muted">' + W('הנר עוד פתוח: הקריאה משתנה עד שהוא נסגר.', 'The candle is still open: the read changes until it closes.') + '</p>' : '') + '</div></div>';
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
