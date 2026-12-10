/* liq.js — "חיסולים ומינוף" page (liq.html), v1 (2026-12-08, Moshe).
 * Opened from the heatmap's "מינוף פתוח" / "חיסולים" quick views, because TradingView's heatmap shows only one number per coin
 * (open interest in $, liquidation volume in $) — not where, at what price, or how leveraged.
 *
 * 1) Live liquidation feed — Binance USDⓈ-M futures WebSocket "/market/ws/!forceOrder@arr" (the old /ws/ path connects but sends nothing since Binance's 2026 split) (free, no key): every liquidation order with coin,
 *    side (SELL = a LONG was liquidated, BUY = a SHORT was liquidated), price and size. Binance pushes at most the latest liquidation
 *    per coin per second, so totals are a lower bound. Events are kept 24 h in localStorage ('liq-feed-v1', max 6000) so the summary
 *    survives a reload. Per-coin summary: longs/shorts liquidated in $, their volume-weighted average price, and the price band
 *    (0.25% wide) where the most $ was liquidated.
 * 2) Leverage per coin — top 40 USDT perpetuals by 24 h volume: price, 24 h change, open interest $ (openInterest × mark price),
 *    OI change 24 h (openInterestHist 1h), OI / market cap (CoinGecko), OI / 24 h volume, funding (premiumIndex, per 8 h + yearly),
 *    long/short account ratio (globalLongShortAccountRatio 5m). Refresh every 2 min. Sortable columns, hover explanations.
 * Everything runs in the visitor's browser straight from the source; nothing passes through our servers.
 */
(function () {
  'use strict';
  const I = window.I18N;
  Object.assign(I.UI, {
    lqTitle: ['חיסולים ומינוף', 'Liquidations & leverage'],
    lqTagline: ['איפה ובאיזה מחיר נסגרות פוזיציות ממונפות, וכמה מינוף יש על כל מטבע. נתונים חיים מ-Binance Futures.', 'Where and at what price leveraged positions get closed, and how much leverage sits on each coin. Live data from Binance Futures.'],
    lqSrc: ['מקור הנתונים: ', 'Data: '],
  });
  const he = () => I.lang === 'he', W = (a, b) => (he() ? a : b);
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const F = 'https://fapi.binance.com';
  const base = (s) => s.replace(/USDT$/, '');
  const coin = (s) => base(s).replace(/^1000000|^1000/, '');
  const usd = (v) => { const a = Math.abs(v); const s = a >= 1e9 ? (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e3 ? (a / 1e3).toFixed(1) + 'K' : a.toFixed(0); return (v < 0 ? '-' : '') + '$' + s; };
  const px = (v) => { if (!isFinite(v)) return '—'; const d = v >= 1000 ? 1 : v >= 10 ? 2 : v >= 1 ? 3 : v >= 0.01 ? 5 : 8; return '$' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  const pct = (v, d = 2) => (isFinite(v) ? (v > 0 ? '+' : '') + v.toFixed(d) + '%' : '—');
  const hhmmss = (t) => new Date(t).toLocaleTimeString('he-IL', { hour12: false });
  const ago = (t) => { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? W(s + ' שנ׳', s + 's') : s < 3600 ? W(Math.round(s / 60) + ' דק׳', Math.round(s / 60) + 'm') : W(Math.round(s / 3600) + ' שע׳', Math.round(s / 3600) + 'h'); };
  const chartLink = (s) => 'chart.html?tvwidgetsymbol=' + encodeURIComponent('BINANCE:' + s + '.P');

  // ---------- hover pop-ups ----------
  const tipBox = el('div', 'hm-tip'); tipBox.hidden = true; document.body.append(tipBox);
  function tip(node, title, text) {
    node.addEventListener('mouseenter', () => { tipBox.innerHTML = (title ? '<b>' + title + '</b>' : '') + '<span>' + text + '</span>'; tipBox.hidden = false; const r = node.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 16);
      tipBox.style.width = w + 'px'; let left = he() ? r.right - w : r.left; left = Math.max(8, Math.min(left, window.innerWidth - w - 8)); tipBox.style.left = left + 'px'; tipBox.style.top = (r.bottom + 6 + window.scrollY) + 'px'; });
    node.addEventListener('mouseleave', () => { tipBox.hidden = true; });
  }

  // =====================================================================================
  // 1) LIVE LIQUIDATION FEED
  // =====================================================================================
  const KEY = 'liq-feed-v1', DAY = 864e5, MAXEV = 6000;
  let events = []; try { events = JSON.parse(localStorage.getItem(KEY) || '[]').filter((e) => Date.now() - e.t < DAY).sort((a, b) => a.t - b.t); } catch (_) { events = []; }
  const st = { coin: '', min: 0, win: 'all', paused: false, ws: null, live: false, since: events.length ? events[0].t : Date.now(), retry: 0 };
  let saveT = 0, drawT = 0;
  const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(events.slice(-MAXEV))); } catch (_) { /* full */ } }, 1500); };

  function connect() {
    try { st.ws = new WebSocket('wss://fstream.binance.com/market/ws/!forceOrder@arr'); } catch (_) { status(); return; }
    st.ws.onopen = () => { st.live = true; st.retry = 0; status(); };
    st.ws.onclose = () => { st.live = false; status(); const d = Math.min(30, 2 ** st.retry++) * 1000; setTimeout(connect, d); };
    st.ws.onerror = () => { try { st.ws.close(); } catch (_) { /* ignore */ } };
    st.ws.onmessage = (m) => {
      let d; try { d = JSON.parse(m.data); } catch (_) { return; }
      const o = d && d.o; if (!o || !/USDT$/.test(o.s)) return;
      const p = +o.ap || +o.p, q = +o.z || +o.q; if (!(p > 0 && q > 0)) return;
      // side of the liquidation ORDER: SELL closes a long, BUY closes a short
      events.push({ t: +o.T || Date.now(), s: o.s, L: o.S === 'SELL' ? 1 : 0, p, v: p * q });
      if (events.length > MAXEV * 1.2) events = events.slice(-MAXEV);
      persist(); if (!st.paused) scheduleDraw();
    };
  }
  function status() {
    const s = $('lq-status'); if (!s) return;
    s.className = 'lq-status ' + (st.live ? 'on' : 'off');
    s.textContent = st.live ? W('● מחובר בזמן אמת', '● Live') : W('○ מתחבר מחדש…', '○ Reconnecting…');
  }
  const scheduleDraw = () => { if (drawT) return; drawT = setTimeout(() => { drawT = 0; drawFeed(); }, 700); };
  const inWin = (e) => { const W0 = { '5m': 3e5, '1h': 36e5, '4h': 144e5, '24h': DAY }[st.win]; return !W0 || Date.now() - e.t <= W0; };

  function controls() {
    const c = $('lq-ctl'); c.replaceChildren();
    const sel = (lbl, tipT, opts, cur, on) => { const w = el('label', 'lq-sel'); w.append(el('span', '', lbl)); const s = el('select'); opts.forEach(([v, t]) => s.append(new Option(t, v, false, v === cur))); s.value = cur; s.addEventListener('change', () => on(s.value)); w.append(s); tip(w, lbl, tipT); return w; };
    const coins = [...new Set(events.map((e) => e.s))].sort((a, b) => coin(a).localeCompare(coin(b)));
    c.append(sel(W('מטבע', 'Coin'), W('הצג רק חיסולים של מטבע אחד. אפשר גם ללחוץ על שורה בטבלת הסיכום.', 'Show only one coin. You can also click a row in the summary table.'),
      [['', W('כל המטבעות', 'All coins')]].concat(coins.map((s) => [s, coin(s)])), st.coin, (v) => { st.coin = v; drawFeed(); }));
    c.append(sel(W('גודל מינימלי', 'Min size'), W('מסתיר חיסולים קטנים, כדי לראות רק את הגדולים שמזיזים מחיר.', 'Hide small liquidations to see only the big ones that move price.'),
      [['0', W('הכול', 'All')], ['1000', '$1K+'], ['10000', '$10K+'], ['50000', '$50K+'], ['100000', '$100K+'], ['1000000', '$1M+']], String(st.min), (v) => { st.min = +v; drawFeed(); }));
    c.append(sel(W('טווח זמן', 'Window'), W('על איזה פרק זמן לחשב את הסיכומים. "מאז שנפתח" = כל מה שנאסף ב-24 השעות האחרונות.', 'Which period the totals cover. "Since opened" = everything collected in the last 24 hours.'),
      [['5m', W('5 דקות', '5 min')], ['1h', W('שעה', '1 hour')], ['4h', W('4 שעות', '4 hours')], ['all', W('מאז שנפתח (עד 24 שעות)', 'Since opened (up to 24h)')]], st.win, (v) => { st.win = v; drawFeed(); }));
    const pz = el('button', 'seg' + (st.paused ? ' on' : ''), st.paused ? W('▶ המשך', '▶ Resume') : W('⏸ השהיה', '⏸ Pause')); pz.type = 'button';
    tip(pz, W('השהיה', 'Pause'), W('עוצר את הגלילה של הרשימה כדי לקרוא בנחת. החיסולים ממשיכים להיאסף ברקע.', 'Freezes the list so you can read it. Liquidations keep being collected in the background.'));
    pz.addEventListener('click', () => { st.paused = !st.paused; controls(); if (!st.paused) drawFeed(); }); c.append(pz);
    const clr = el('button', 'seg', W('🗑 איפוס', '🗑 Reset')); clr.type = 'button'; tip(clr, W('איפוס', 'Reset'), W('מוחק את כל מה שנאסף ומתחיל לספור מעכשיו.', 'Deletes everything collected and starts counting from now.'));
    clr.addEventListener('click', () => { events = []; st.since = Date.now(); persist(); drawFeed(); }); c.append(clr);
  }

  function summarize(list) {
    const by = {};
    list.forEach((e) => { const b = by[e.s] || (by[e.s] = { s: e.s, lv: 0, sv: 0, lpv: 0, spv: 0, n: 0, last: 0, bins: {} });
      b.n++; b.last = Math.max(b.last, e.t); if (e.L) { b.lv += e.v; b.lpv += e.p * e.v; } else { b.sv += e.v; b.spv += e.p * e.v; }
      const step = e.p * 0.0025, k = Math.round(e.p / step) * step; const key = (+k.toPrecision(5)) + '|' + e.L; b.bins[key] = (b.bins[key] || 0) + e.v; });
    return Object.values(by).map((b) => { let best = null; Object.entries(b.bins).forEach(([k, v]) => { if (!best || v > best.v) { const [p, L] = k.split('|'); best = { p: +p, L: +L, v }; } }); b.top = best; return b; })
      .sort((a, b) => (b.lv + b.sv) - (a.lv + a.sv));
  }

  function drawFeed() {
    const now = Date.now(); events = events.filter((e) => now - e.t < DAY);
    const win = events.filter(inWin), list = win.filter((e) => (!st.coin || e.s === st.coin) && e.v >= st.min);
    // totals
    const L = list.filter((e) => e.L), S = list.filter((e) => !e.L), sum = (a) => a.reduce((x, e) => x + e.v, 0);
    const big = list.reduce((m, e) => (!m || e.v > m.v ? e : m), null), lv = sum(L), sv = sum(S);
    const T = $('lq-totals'); T.replaceChildren();
    const box = (cls, h, v, sub, tipT) => { const b = el('div', 'lq-tot ' + cls, '<span>' + h + '</span><b>' + v + '</b><em>' + sub + '</em>'); tip(b, h, tipT); T.append(b); };
    box('dn', W('לונגים חוסלו', 'Longs liquidated'), usd(lv), L.length + W(' חיסולים', ' orders'), W('קונים ממונפים שהפוזיציה שלהם נסגרה בכוח כי המחיר ירד. הבורסה מוכרת בשבילם, וזה מוסיף לחץ מכירה.', 'Leveraged buyers force-closed because price fell. The exchange sells for them, adding selling pressure.'));
    box('up', W('שורטים חוסלו', 'Shorts liquidated'), usd(sv), S.length + W(' חיסולים', ' orders'), W('מוכרים בחסר ממונפים שנסגרו בכוח כי המחיר עלה. הבורסה קונה בשבילם, וזה מוסיף לחץ קנייה (Short squeeze).', 'Leveraged short sellers force-closed because price rose. The exchange buys for them, adding buying pressure (short squeeze).'));
    const ratio = lv + sv ? lv / (lv + sv) * 100 : 0;
    box(ratio > 60 ? 'dn' : ratio < 40 ? 'up' : '', W('מי נפגע יותר', 'Who got hit more'), lv + sv ? (ratio >= 50 ? W(ratio.toFixed(0) + '% לונגים', ratio.toFixed(0) + '% longs') : W((100 - ratio).toFixed(0) + '% שורטים', (100 - ratio).toFixed(0) + '% shorts')) : '—',
      W('מתוך הסכום שחוסל', 'of the $ liquidated'), W('רוב לונגים = השוק "ניקה" קונים ממונפים בירידה. רוב שורטים = ניקה מוכרים בעלייה. ניקוי חד של צד אחד מסמן הרבה פעמים קרקע או תקרה זמנית.', 'Mostly longs = the market flushed leveraged buyers on a drop. Mostly shorts = it flushed sellers on a rise. A sharp one-sided flush often marks a short-term bottom or top.'));
    box('', W('החיסול הגדול ביותר', 'Biggest single'), big ? usd(big.v) : '—', big ? coin(big.s) + ' · ' + (big.L ? W('לונג', 'long') : W('שורט', 'short')) + ' @ ' + px(big.p) : '', W('הפוזיציה הגדולה ביותר שנסגרה בכוח בטווח הזמן שבחרת, באיזה מטבע ובאיזה מחיר.', 'The largest position force-closed in the chosen window: which coin and at what price.'));
    box('', W('נאסף מאז', 'Collecting since'), hhmmss(Math.max(st.since, now - DAY)), ago(Math.max(st.since, now - DAY)), W('החיסולים נאספים מהרגע שהעמוד נפתח לראשונה (ונשמרים 24 שעות). Binance לא מספקים היסטוריה של חיסולים בחינם.', 'Liquidations are collected from the moment the page was first opened (kept 24 hours). Binance offers no free liquidation history.'));
    // summary per coin
    const tb = $('lq-sum'); tb.replaceChildren();
    const hd = el('tr'); [[W('מטבע', 'Coin'), ''], [W('לונגים חוסלו $', 'Longs $'), W('סכום הלונגים שנסגרו בכוח.', 'Total longs force-closed.')], [W('מחיר ממוצע (לונגים)', 'Avg price (longs)'), W('המחיר הממוצע, משוקלל לפי גודל, שבו חוסלו הלונגים.', 'Size-weighted average price at which longs were liquidated.')],
      [W('שורטים חוסלו $', 'Shorts $'), W('סכום השורטים שנסגרו בכוח.', 'Total shorts force-closed.')], [W('מחיר ממוצע (שורטים)', 'Avg price (shorts)'), W('המחיר הממוצע שבו חוסלו השורטים.', 'Average price at which shorts were liquidated.')],
      [W('הריכוז הגדול', 'Biggest cluster'), W('רצועת המחיר (ברוחב 0.25%) שבה חוסל הכי הרבה כסף. אזורים כאלה הופכים לעיתים קרובות לתמיכה או התנגדות קצרת טווח.', 'The price band (0.25% wide) where the most $ was liquidated. Such areas often become short-term support or resistance.')],
      [W('אחרון', 'Last'), ''], ['', '']].forEach(([h, t]) => { const th = el('th', '', h); if (t) tip(th, h, t); hd.append(th); });
    const thead = el('thead'); thead.append(hd); tb.append(thead);
    const body = el('tbody'); const S1 = summarize(win.filter((e) => e.v >= st.min)).slice(0, 25);
    if (!S1.length) body.append(el('tr', '', '<td colspan="8" class="muted">' + W('ממתין לחיסולים… (בשוק רגוע יכולות לעבור כמה שניות עד דקות)', 'Waiting for liquidations… (in a calm market this can take seconds to minutes)') + '</td>'));
    S1.forEach((b) => { const tr = el('tr', st.coin === b.s ? 'on' : '');
      tr.innerHTML = '<td><b>' + coin(b.s) + '</b></td><td class="dn">' + (b.lv ? usd(b.lv) : '—') + '</td><td>' + (b.lv ? px(b.lpv / b.lv) : '—') + '</td><td class="up">' + (b.sv ? usd(b.sv) : '—') + '</td><td>' + (b.sv ? px(b.spv / b.sv) : '—') + '</td>' +
        '<td class="' + (b.top.L ? 'dn' : 'up') + '">' + px(b.top.p) + ' <small>(' + usd(b.top.v) + ' ' + (b.top.L ? W('לונגים', 'longs') : W('שורטים', 'shorts')) + ')</small></td><td class="muted">' + ago(b.last) + '</td>' +
        '<td><a href="' + chartLink(b.s) + '" title="' + W('גרף נרות', 'Candlestick chart') + '">📈</a></td>';
      tr.addEventListener('click', (e) => { if (e.target.closest('a')) return; st.coin = st.coin === b.s ? '' : b.s; controls(); drawFeed(); });
      body.append(tr); });
    tb.append(body);
    // live list
    const tl = $('lq-list'); tl.replaceChildren();
    const h2 = el('tr'); [W('שעה', 'Time'), W('מטבע', 'Coin'), W('מה חוסל', 'Liquidated'), W('מחיר', 'Price'), W('גודל', 'Size')].forEach((h) => h2.append(el('th', '', h)));
    const th2 = el('thead'); th2.append(h2); tl.append(th2);
    const b2 = el('tbody');
    list.slice(-150).reverse().forEach((e) => { b2.append(el('tr', (e.L ? 'L' : 'S') + (e.v >= 100000 ? ' big' : ''),
      '<td class="muted">' + hhmmss(e.t) + '</td><td><b>' + coin(e.s) + '</b></td><td class="' + (e.L ? 'dn' : 'up') + '">' + (e.L ? W('▼ לונג חוסל', '▼ Long liquidated') : W('▲ שורט חוסל', '▲ Short liquidated')) + '</td><td>' + px(e.p) + '</td><td><b>' + usd(e.v) + '</b></td>')); });
    if (!list.length) b2.append(el('tr', '', '<td colspan="5" class="muted">' + W('אין עדיין חיסולים שמתאימים לסינון.', 'No liquidations match the filter yet.') + '</td>'));
    tl.append(b2);
  }

  // =====================================================================================
  // 2) LEVERAGE PER COIN
  // =====================================================================================
  const lev = { rows: [], sort: 'oi', dir: -1, mcap: {}, t: 0, mt: 0 };
  const j = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (_) { out[k] = null; } } })); return out; }

  async function loadMcap() {
    if (Date.now() - lev.mt < 30 * 6e4) return;
    try { const a = await j('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=1');
      const m = {}; a.forEach((c) => { const k = c.symbol.toUpperCase(); if (!m[k] && c.market_cap) m[k] = c.market_cap; }); lev.mcap = m; lev.mt = Date.now(); } catch (_) { /* keep old */ }
  }
  async function loadLev() {
    const s = $('lq-lev-status'); s.textContent = W('מעדכן…', 'Updating…');
    try {
      const [tick, prem, , info] = await Promise.all([j(F + '/fapi/v1/ticker/24hr'), j(F + '/fapi/v1/premiumIndex'), loadMcap(), lev.info ? Promise.resolve(lev.info) : j(F + '/fapi/v1/exchangeInfo').catch(() => null)]);
      // crypto coins only: Binance also lists stock / metal / oil perpetuals (NVDA, TSLA, XAG, CL…)
      if (info && info.symbols) { lev.info = info; lev.coinSet = new Set(info.symbols.filter((x) => x.contractType === 'PERPETUAL' && x.quoteAsset === 'USDT' && (!x.underlyingType || x.underlyingType === 'COIN')).map((x) => x.symbol)); }
      const pm = {}; prem.forEach((p) => { pm[p.symbol] = p; });
      const top = tick.filter((t) => /USDT$/.test(t.symbol) && pm[t.symbol] && (!lev.coinSet || lev.coinSet.has(t.symbol)) && !/^(USDC|FDUSD|TUSD|BUSD|DAI)USDT$/.test(t.symbol)).sort((a, b) => b.quoteVolume - a.quoteVolume).slice(0, 40);
      const rows = await pool(top, 8, async (t) => {
        const sym = t.symbol, mark = +pm[sym].markPrice;
        const [oi, hist, ls] = await Promise.all([j(F + '/fapi/v1/openInterest?symbol=' + sym), j(F + '/futures/data/openInterestHist?symbol=' + sym + '&period=1h&limit=25').catch(() => []), j(F + '/futures/data/globalLongShortAccountRatio?symbol=' + sym + '&period=5m&limit=1').catch(() => [])]);
        const oiUsd = +oi.openInterest * mark, old = hist && hist.length ? +hist[0].sumOpenInterestValue : NaN;
        const mc = lev.mcap[coin(sym)] || NaN;
        return { s: sym, price: +t.lastPrice, chg: +t.priceChangePercent, oi: oiUsd, oiChg: old ? (oiUsd / old - 1) * 100 : NaN, mc, oiMc: mc ? oiUsd / mc * 100 : NaN, oiVol: +t.quoteVolume ? oiUsd / +t.quoteVolume : NaN,
          fund: +pm[sym].lastFundingRate * 100, longPct: ls && ls[0] ? +ls[0].longAccount * 100 : NaN };
      });
      lev.rows = rows.filter(Boolean); lev.t = Date.now(); drawLev();
    } catch (e) { s.textContent = W('לא ניתן לטעון מ-Binance כרגע. ננסה שוב בעוד 2 דקות.', 'Could not load from Binance right now. Retrying in 2 minutes.'); }
  }
  const levLevel = (r) => { const x = r.oiMc; if (!isFinite(x)) return ['', '—']; return x >= 8 ? ['dn', W('מינוף קיצוני', 'Extreme')] : x >= 4 ? ['warn', W('מינוף גבוה', 'High')] : x >= 2 ? ['', W('בינוני', 'Medium')] : ['up', W('נמוך', 'Low')]; };
  const COLS = [
    ['s', ['מטבע', 'Coin'], ['', '']],
    ['price', ['מחיר', 'Price'], ['מחיר המסחר האחרון בחוזה העתידי.', 'Last traded price of the perpetual.']],
    ['chg', ['שינוי 24h', '24h change'], ['השינוי במחיר ב-24 השעות האחרונות.', 'Price change over the last 24 hours.']],
    ['oi', ['עסקאות פתוחות $', 'Open interest $'], ['השווי בדולרים של כל החוזים העתידיים הפתוחים על המטבע ב-Binance (כמות × מחיר). זה הכסף הממונף שיושב על המטבע עכשיו.', 'Dollar value of all open futures contracts on the coin at Binance (amount × price). The leveraged money sitting on the coin now.']],
    ['oiChg', ['שינוי OI ב-24h', 'OI change 24h'], ['כמה העסקאות הפתוחות גדלו או קטנו ביממה. עלייה במחיר + עלייה ב-OI = כסף ממונף חדש נכנס. ירידה חדה ב-OI = פוזיציות נסגרו (לעיתים בחיסולים).', 'How much open interest grew or shrank in a day. Price up + OI up = new leveraged money entering. A sharp OI drop = positions closed (often by liquidation).']],
    ['oiMc', ['OI / שווי שוק', 'OI / market cap'], ['העסקאות הפתוחות כאחוז משווי השוק של המטבע. זה מדד המינוף העיקרי בטבלה: ככל שהאחוז גבוה יותר, יותר מהמטבע "נסחר בהלוואה", והסיכוי לתנועה חדה ולמפל חיסולים גדל. מתחת ל-2% נמוך, 2–4% בינוני, 4–8% גבוה, מעל 8% קיצוני.', 'Open interest as a percent of the coin\'s market cap. The main leverage gauge here: the higher it is, the more of the coin is traded on borrowed money, and the bigger the risk of a sharp move and a liquidation cascade. Below 2% low, 2–4% medium, 4–8% high, above 8% extreme.']],
    ['oiVol', ['OI / נפח יומי', 'OI / daily volume'], ['העסקאות הפתוחות לעומת הנפח היומי. גבוה = הרבה פוזיציות שיושבות ומחכות ביחס למסחר בפועל.', 'Open interest relative to daily volume. High = many positions sitting and waiting relative to actual trading.']],
    ['fund', ['מימון (8 שעות)', 'Funding (8h)'], ['התשלום התקופתי בין לונגים לשורטים. חיובי = הלונגים משלמים לשורטים, כלומר יותר אנשים בלונג ממונף. מעל 0.03% לשמונה שעות נחשב חם, ושלילי מסמן עודף שורטים.', 'The periodic payment between longs and shorts. Positive = longs pay shorts, meaning more people are leveraged long. Above 0.03% per 8h is hot; negative signals excess shorts.']],
    ['longPct', ['לונג / שורט (חשבונות)', 'Long / short (accounts)'], ['איזה אחוז מהחשבונות ב-Binance מחזיקים לונג במטבע. מעל 70% לונג = הקהל צפוף בצד אחד, וזה הצד שבדרך כלל מחוסל בתנועה הבאה.', 'What percent of Binance accounts are long the coin. Above 70% long = the crowd is packed on one side, the side that usually gets liquidated on the next move.']],
    ['lvl', ['רמת מינוף', 'Leverage level'], ['סיכום לפי OI ביחס לשווי השוק.', 'Summary from OI relative to market cap.']],
  ];
  function drawLev() {
    const s = $('lq-lev-status'); s.textContent = W('עודכן ', 'Updated ') + hhmmss(lev.t) + W(' · מתעדכן כל 2 דקות', ' · refreshes every 2 min');
    const rows = lev.rows.slice().sort((a, b) => { const k = lev.sort; if (k === 's') return lev.dir * coin(a.s).localeCompare(coin(b.s)); const x = k === 'lvl' ? a.oiMc : a[k], y = k === 'lvl' ? b.oiMc : b[k];
      return lev.dir * ((isFinite(x) ? x : -Infinity) - (isFinite(y) ? y : -Infinity)); });
    const tb = $('lq-lev'); tb.replaceChildren();
    const hr = el('tr'); COLS.forEach(([k, h, t]) => { const th = el('th', 'sort' + (lev.sort === k ? ' on' : ''), W(h[0], h[1]) + (lev.sort === k ? (lev.dir < 0 ? ' ▼' : ' ▲') : '')); if (t[0]) tip(th, W(h[0], h[1]), W(t[0], t[1]) + W(' לחיצה ממיינת.', ' Click to sort.'));
      th.addEventListener('click', () => { if (lev.sort === k) lev.dir *= -1; else { lev.sort = k; lev.dir = -1; } tipBox.hidden = true; drawLev(); }); hr.append(th); });
    const th = el('thead'); th.append(hr); tb.append(th);
    const body = el('tbody');
    rows.forEach((r) => { const [cls, lbl] = levLevel(r), fundCls = r.fund > 0.03 ? 'dn' : r.fund < 0 ? 'up' : '', lpCls = r.longPct > 70 ? 'dn' : r.longPct < 40 ? 'up' : '';
      body.append(el('tr', '', '<td><a href="' + chartLink(r.s) + '"><b>' + coin(r.s) + '</b></a></td><td>' + px(r.price) + '</td><td class="' + (r.chg >= 0 ? 'up' : 'dn') + '">' + pct(r.chg) + '</td><td><b>' + usd(r.oi) + '</b></td>' +
        '<td class="' + (r.oiChg >= 0 ? 'up' : 'dn') + '">' + pct(r.oiChg, 1) + '</td><td class="' + cls + '"><b>' + (isFinite(r.oiMc) ? r.oiMc.toFixed(2) + '%' : '—') + '</b></td><td>' + (isFinite(r.oiVol) ? r.oiVol.toFixed(2) + '×' : '—') + '</td>' +
        '<td class="' + fundCls + '">' + (isFinite(r.fund) ? r.fund.toFixed(4) + '%' : '—') + ' <small class="muted">(' + (isFinite(r.fund) ? (r.fund * 3 * 365).toFixed(0) + W('% לשנה', '%/yr') : '') + ')</small></td>' +
        '<td class="' + lpCls + '">' + (isFinite(r.longPct) ? r.longPct.toFixed(0) + '% / ' + (100 - r.longPct).toFixed(0) + '%' : '—') + '</td><td class="' + cls + '">' + lbl + '</td>')); });
    tb.append(body);
    // top summary
    const T = $('lq-lev-top'); T.replaceChildren();
    const withMc = lev.rows.filter((r) => isFinite(r.oiMc)), hot = withMc.slice().sort((a, b) => b.oiMc - a.oiMc).slice(0, 5), totOi = lev.rows.reduce((x, r) => x + r.oi, 0);
    const crowded = lev.rows.filter((r) => r.longPct > 70).map((r) => coin(r.s)), hotFund = lev.rows.filter((r) => r.fund > 0.03).map((r) => coin(r.s));
    const card = (h, v, t) => { const b = el('div', 'lq-tot', '<span>' + h + '</span><b>' + v + '</b>'); tip(b, h, t); T.append(b); };
    card(W('סך העסקאות הפתוחות (40 המטבעות)', 'Total open interest (40 coins)'), usd(totOi), W('סכום ה-OI של כל המטבעות בטבלה ב-Binance.', 'Sum of open interest of every coin in the table at Binance.'));
    card(W('הכי ממונפים (OI / שווי שוק)', 'Most leveraged (OI / mcap)'), hot.map((r) => coin(r.s) + ' ' + r.oiMc.toFixed(1) + '%').join(' · ') || '—', W('המטבעות שבהם העסקאות הפתוחות הן החלק הגדול ביותר משווי השוק: שם הסיכון הגבוה ביותר לתנועה חדה ולמפל חיסולים.', 'Coins where open interest is the largest share of market cap: the highest risk of a sharp move and a liquidation cascade.'));
    card(W('צפיפות לונגים (מעל 70%)', 'Crowded longs (>70%)'), crowded.join(' · ') || W('אין', 'None'), W('מטבעות שרוב החשבונות בהם בלונג. כשהמחיר יורד, הלונגים האלה הם הדלק למפל חיסולים.', 'Coins where most accounts are long. When price drops, these longs are the fuel for a liquidation cascade.'));
    card(W('מימון חם (מעל 0.03%)', 'Hot funding (>0.03%)'), hotFund.join(' · ') || W('אין', 'None'), W('מטבעות שבהם הלונגים משלמים מימון גבוה: התלהבות ממונפת שבדרך כלל לא מחזיקה לאורך זמן.', 'Coins where longs pay high funding: leveraged enthusiasm that usually doesn\'t last.'));
  }

  // =====================================================================================
  function texts() {
    $('lq-jump').innerHTML = '<a href="#map">🗺 ' + W('מפת חיסולים', 'Liquidation map') + '</a><a href="#options">🎯 ' + W('אופציות ופקיעות', 'Options & expiries') + '</a><a href="#funding">🐋 ' + W('סוחרים גדולים ומימון', 'Top traders & funding') + '</a><a href="#feed">💥 ' + W('פיד חיסולים חי', 'Live liquidation feed') + '</a><a href="#lev">🎯 ' + W('מינוף לכל מטבע', 'Leverage per coin') + '</a><a href="index.html#c-liqheat">🗺 ' + W('מפת אזורי חיסול (איפה צפויים חיסולים)', 'Liquidation zones map (where liquidations are expected)') + '</a><a href="heatmap.html">🟩 ' + W('חזרה למפת החום', 'Back to the heatmap') + '</a>';
    $('lq-feed-h').textContent = W('💥 פיד חיסולים חי', '💥 Live liquidation feed');
    $('lq-sum-h').textContent = W('סיכום לפי מטבע: כמה חוסל, באיזה מחיר, ואיפה הריכוז', 'Per coin: how much was liquidated, at what price, and where it clustered');
    $('lq-list-h').textContent = W('כל חיסול ברגע שהוא קורה', 'Every liquidation as it happens');
    $('lq-feed-note').textContent = W('מקור: פקודות החיסול של Binance Futures בזמן אמת (WebSocket). Binance שולחים לכל היותר חיסול אחד לכל מטבע בכל שנייה, ולכן הסכומים כאן הם הערכה מינימלית, והם מכסים רק את Binance (בערך שליש עד חצי מהשוק). חיסולים מעל $100K מודגשים.', 'Source: Binance Futures liquidation orders in real time (WebSocket). Binance sends at most one liquidation per coin per second, so the totals here are a lower bound and cover Binance only (roughly a third to half of the market). Liquidations above $100K are highlighted.');
    $('lq-lev-h').textContent = W('🎯 מינוף לכל מטבע', '🎯 Leverage per coin');
    $('lq-lev-note').textContent = W('40 החוזים העתידיים הנסחרים ביותר ב-Binance (USDT). שווי השוק מ-CoinGecko. לחיצה על כותרת ממיינת, לחיצה על מטבע פותחת גרף נרות.', 'The 40 most traded USDT perpetuals at Binance. Market cap from CoinGecko. Click a header to sort, a coin for its candlestick chart.');
    const P = (t) => '<p>' + t + '</p>';
    $('lq-help').innerHTML = he()
      ? P('<b>מה זה חיסול:</b> סוחר שפתח פוזיציה בהלוואה (מינוף) וההפסד שלו הגיע לגובה הביטחון שהפקיד. הבורסה סוגרת לו את הפוזיציה בכוח, במחיר השוק. לונג שמחוסל = מכירה כפויה (המחיר יורד עוד), שורט שמחוסל = קנייה כפויה (המחיר עולה עוד). כך נוצרים "מפלי חיסולים": חיסול אחד מזיז את המחיר ומפעיל את הבא.') +
        P('<b>איך לקרוא את הפיד:</b> הסיכום לפי מטבע מראה כמה כסף חוסל בכל צד, באיזה מחיר ממוצע, ובאיזו רצועת מחיר היה הריכוז הגדול. גל גדול של חיסולי לונגים במחיר מסוים מסמן הרבה פעמים "ניקוי": המוכרים הכפויים יצאו, ולעיתים המחיר מתייצב שם. אותו דבר הפוך לשורטים.') +
        P('<b>איך לקרוא את טבלת המינוף:</b> העמודה החשובה היא "OI / שווי שוק": כמה מהמטבע נסחר בכסף מושאל. כשהיא גבוהה, והמימון חיובי, ורוב החשבונות בלונג, זה מטבע שהקהל נכנס אליו במינוף בצד אחד, והוא רגיש במיוחד לירידה חדה. מינוף נמוך עם מימון שלילי ועודף שורטים הוא המצב ההפוך, ונוח לזינוק (Short squeeze).') +
        P('<b>איפה ייסגרו הפוזיציות בעתיד:</b> את זה מראה מפת אזורי החיסול שבעמוד הראשי (קישור למעלה). היא הערכה של מודל, לפי העסקאות הפתוחות ורמות מינוף מקובלות, ולא חיסולים שקרו בפועל.') +
        P('<b>מגבלות:</b> הנתונים הם של Binance בלבד, הבורסה הגדולה בחוזים עתידיים אבל לא כל השוק. הפיד מתחיל לאסוף מהרגע שהעמוד נפתח. אינו ייעוץ השקעות.')
      : P('<b>What a liquidation is:</b> a trader opened a position with borrowed money (leverage) and the loss reached the collateral. The exchange force-closes the position at market. A liquidated long = a forced sale (price drops further); a liquidated short = a forced buy (price rises further). That is how liquidation cascades happen: one liquidation moves price and triggers the next.') +
        P('<b>Reading the feed:</b> the per-coin summary shows how much was liquidated on each side, at what average price, and in which price band the biggest cluster was. A big wave of long liquidations at one price often marks a flush: the forced sellers are out and price sometimes stabilises there. The same in reverse for shorts.') +
        P('<b>Reading the leverage table:</b> the key column is "OI / market cap": how much of the coin trades on borrowed money. When it is high, funding is positive and most accounts are long, the crowd is leveraged on one side and the coin is especially vulnerable to a sharp drop. Low leverage with negative funding and excess shorts is the opposite, and favours a squeeze up.') +
        P('<b>Where positions will close in future:</b> see the liquidation zones map on the home page (link above). It is a model estimate from open interest and common leverage levels, not realised liquidations.') +
        P('<b>Limits:</b> Binance data only — the largest futures exchange, but not the whole market. The feed collects from the moment the page is opened. Not investment advice.');
  }

  function start() {
    I.apply(); texts(); controls(); status(); drawFeed(); connect(); loadLev();
    // menus stay on screen (Moshe 2026-12-10): the header sticks under the price ticker, the page menu under the header;
    // when scrolled the title is hidden so they take less room; the section in view is highlighted in the page menu
    document.body.classList.add('sticky-nav');
    const top = document.querySelector('header.top'), jump = $('lq-jump');
    const fit = () => { document.body.style.setProperty('--hdr', (30 + (top ? top.offsetHeight : 70)) + 'px'); };
    const onScroll = () => {
      document.body.classList.toggle('scrolled', window.scrollY > 120); fit();
      const links = [...jump.querySelectorAll('a[href^="#"]')], y = 30 + (top ? top.offsetHeight : 70) + jump.offsetHeight + 90;
      let cur = null; links.forEach((a) => { const s = document.querySelector(a.getAttribute('href')); if (s && s.getBoundingClientRect().top <= y) cur = a; });
      links.forEach((a) => a.classList.toggle('on', a === cur));
    };
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', fit); fit(); onScroll();
    setInterval(loadLev, 120000); setInterval(() => { if (!st.paused) drawFeed(); }, 15000);
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { I.set(I.lang === 'he' ? 'en' : 'he'); I.apply(); texts(); controls(); status(); drawFeed(); if (lev.rows.length) drawLev(); }));
    if (location.hash) setTimeout(() => { const t = document.querySelector(location.hash); if (t) t.scrollIntoView(); }, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
