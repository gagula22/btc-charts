/* bubbles.js — market bubbles page (bubbles.html).
 *
 * Crypto: CoinGecko public API from the browser (markets incl. 1H/1D/1W/1M/1Y change, categories, trending, search,
 *         coin details, exchange tickers, chart history) + Binance (live prices over WebSocket, rolling windows
 *         1m/5m/15m/4H, candles for the popup chart). Prices are always fetched in USD and converted for display.
 * Stocks: data/stocks.json + data/stocks-hist.json, written every 15 minutes by scripts/fetch_bubbles.py
 *         (Nasdaq screener for the top 200 by market cap, Yahoo Finance for prices and history).
 * News:   data/news.json (RSS headlines from public feeds, same script).
 *
 * Browser state (localStorage): bub-settings-v1, bub-views-v1, bub-watch-v1, bub-state-v1, btc-charts-lang.
 * Nothing here is investment advice; every source is named in the help panel.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------- helpers
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const fin = (x) => typeof x === 'number' && isFinite(x);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ls = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* full or blocked */ } }
  };
  const CG = 'https://api.coingecko.com/api/v3';
  const BN = 'https://api.binance.com/api/v3';
  const BY = 'https://api.bybit.com/v5/market';
  const STABLE = new Set(['usdt', 'usdc', 'dai', 'fdusd', 'tusd', 'usde', 'usds', 'pyusd', 'usdd', 'busd', 'usd1', 'rlusd', 'gusd', 'usdp', 'frax', 'lusd', 'susde', 'usdtb', 'usd0', 'eurc', 'eurt', 'bfusd', 'usdg', 'usdf']);

  function dataBases() {
    const h = location.hostname, out = [];
    if (h.endsWith('.github.io')) out.push('https://raw.githubusercontent.com/' + h.split('.')[0] + '/' + (location.pathname.split('/').filter(Boolean)[0] || '') + '/main/data/');
    out.push('data/');
    return out;
  }
  async function siteData(name) {
    for (const b of dataBases()) {
      try { const r = await fetch(b + name + '?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' }); if (r.ok) return await r.json(); } catch (_) { /* next */ }
    }
    throw new Error(name + ' not available');
  }

  // CoinGecko calls are cached and spaced out: the free API allows only a few calls a minute
  const cache = new Map();
  let cgBusyUntil = 0;
  async function getJSON(url, ttl) {
    const c = cache.get(url);
    if (c && Date.now() - c.t < (ttl || 60000)) return c.v;
    if (url.startsWith(CG) && Date.now() < cgBusyUntil) { if (c) return c.v; throw new Error('rate'); }
    try {
      const r = await fetch(url);
      if (r.status === 429) { cgBusyUntil = Date.now() + 45000; if (c) return c.v; throw new Error('rate'); }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const v = await r.json();
      cache.set(url, { t: Date.now(), v });
      return v;
    } catch (e) { if (c) return c.v; throw e; }
  }

  // ---------------------------------------------------------------- texts
  const T = {
    navBtc: ['ביטקוין', 'Bitcoin'], navSnap: ['תמונת מצב', 'Snapshot'], navAlts: ['אלטקוינים', 'Altcoins'],
    filter: ['סינון', 'Filter'], ranking: ['דירוג', 'Ranking'], myWatch: ['רשימות המעקב שלי', 'My watchlists'], eco: ['אקוסיסטמים', 'Ecosystems'], narr: ['נרטיבים', 'Narratives'], sectors: ['סקטורים', 'Sectors'],
    compareAll: ['השווה הכל', 'Compare all'], watchlists: ['רשימות מעקב', 'Watchlists'], create: ['צור', 'Create'], createNew: ['רשימה חדשה', 'Create new'],
    newsroom: ['חדשות', 'Newsroom'], listView: ['תצוגת רשימה', 'List view'], trending: ['טרנדי', 'Trending'], popTool: ['כלי פיצוץ', 'Pop tool'], refresh: ['רענון', 'Refresh'], settings: ['הגדרות', 'Settings'], help: ['עזרה ומקורות', 'Help & sources'],
    loading: ['טוען נתונים…', 'Loading data…'], rate: ['CoinGecko מגביל קריאות. מנסה שוב בעוד רגע…', 'CoinGecko is rate-limiting. Retrying shortly…'], failed: ['הטעינה נכשלה. נסה רענון.', 'Loading failed. Try refresh.'],
    rank: ['דירוג', 'Rank'], coin: ['מטבע', 'Coin'], stock: ['מניה', 'Stock'], price: ['מחיר', 'Price'], mcap: ['שווי שוק', 'Market cap'], vol24: ['מחזור 24 שעות', '24h volume'], volDay: ['מחזור היום', 'Volume today'], perf: ['ביצועים', 'Performance'], tradeOn: ['מסחר ב-', 'Trade on'], week: ['7 ימים', '7 days'],
    chart: ['גרף', 'Chart'], news: ['חדשות', 'News'], markets: ['בורסות', 'Markets'], similar: ['דומים', 'Similar'], about: ['אודות', 'About'],
    fdv: ['שווי מדולל מלא', 'Fully diluted value'], circ: ['היצע במחזור', 'Circulating supply'], total: ['היצע כולל', 'Total supply'], max: ['היצע מקסימלי', 'Max supply'], ath: ['שיא כל הזמנים', 'All-time high'], fromAth: ['מהשיא', 'from ATH'], atl: ['שפל כל הזמנים', 'All-time low'],
    sector: ['סקטור', 'Sector'], industry: ['תעשייה', 'Industry'], country: ['מדינה', 'Country'], exchange: ['בורסה', 'Exchange'],
    noNews: ['אין כותרות אחרונות על הנכס הזה.', 'No recent headlines about this asset.'], searchNews: ['חפש בגוגל ניוז', 'Search Google News'],
    pair: ['צמד', 'Pair'], volume: ['מחזור', 'Volume'], trust: ['אמינות', 'Trust'],
    similarBy: ['דומים לפי', 'Similar by'], ourCharts: ['אצלנו באתר', 'On our site'], links: ['קישורים', 'Links'],
    copied: ['הקישור הועתק', 'Link copied'], share: ['העתק קישור', 'Copy link'], hide: ['הסתר מטבע', 'Hide token'], star: ['רשימות מעקב', 'Watchlists'],
    timeframe: ['טווח זמן', 'Timeframe'], content: ['תוכן הבועה', 'Bubble content'], createView: ['צור תצוגה', 'Create view'],
    cPerf: ['ביצועים', 'Performance'], cPrice: ['מחיר', 'Price'], cCap: ['שווי שוק', 'Market cap'], cVol: ['מחזור', 'Volume'],
    results: ['תוצאות', 'Results'], view: ['הצג', 'View'], searchPh: ['חפש מטבע או מניה…', 'Search a coin or stock…'],
    language: ['שפה', 'Language'], langD: ['שפת האתר', 'Site language'], currency: ['מטבע תצוגה', 'Currency'], currencyD: ['המחירים מומרים מדולר', 'Prices are converted from USD'],
    tickerS: ['פס חדשות', 'News ticker'], tickerD: ['כותרות רצות בראש העמוד', 'Live headlines at the top'],
    hlS: ['הדגש מטבעות ב-Binance', 'Highlight Binance coins'], hlD: ['טבעת כחולה על מטבעות שנסחרים ב-Binance מול USDT', 'Blue ring on coins traded on Binance vs USDT'],
    logoS: ['לוגואים בבועות', 'Logos in bubbles'], logoD: ['הצג סמל בתוך כל בועה', 'Show the logo inside each bubble'],
    hiddenS: ['מטבעות מוסתרים', 'Hidden tokens'], hiddenD: ['לחץ ✕ כדי להחזיר', 'Press ✕ to show again'], none: ['אין', 'None'],
    resetS: ['איפוס', 'Reset'], resetD: ['מוחק רשימות, תצוגות והגדרות של העמוד', 'Deletes this page\'s lists, views and settings'], sure: ['בטוח? לחץ שוב', 'Sure? Click again'],
    disclaimer: ['לא ייעוץ השקעות. הנתונים מגיעים ממקורות ציבוריים ועלולים להתעכב או לטעות.', 'Not investment advice. Data comes from public sources and may be delayed or wrong.'],
    popped: ['בועות שפוצצו: ', 'Popped: '], popHint: ['כלי הפיצוץ פעיל: לחיצה על בועה מפוצצת אותה. רענון מחזיר הכל.', 'Pop tool on: click a bubble to pop it. Refresh brings them back.'],
    onlyBn: [' מטבעות שלא נסחרים ב-Binance או ב-Bybit לא מוצגים בטווח הזה.', ' coins not traded on Binance or Bybit are not shown on this timeframe.'],
    catNote: ['בהשוואת קטגוריות יש רק שינוי של 24 שעות (שווי השוק של הקטגוריה).', 'Category comparison has the 24h change only (category market cap).'],
    stocksAge: ['מניות: עדכון כל 15 דקות · ', 'Stocks: updated every 15 min · '], ago: ['לפני ', ''], agoE: ['', ' ago'], min: [' דק\'', ' min'], hr: [' שע\'', ' h'],
    rename: ['שנה שם', 'Rename'], del: ['מחק', 'Delete'], open: ['הצג כבועות', 'Show as bubbles'], save: ['שמור', 'Save'], name: ['שם', 'Name'], favs: ['מועדפים', 'Favourites'],
    addTo: ['הוסף לרשימה', 'Add to list'], emptyList: ['הרשימה ריקה. הוסף נכסים עם ☆ בחלון של כל נכס או בתצוגת הרשימה.', 'The list is empty. Add assets with ☆ in an asset window or the list view.'],
    otherMode: ['ברשימה יש גם נכסים מהלשונית השנייה (קריפטו / מניות).', 'This list also has assets from the other tab (crypto / stocks).'],
    allNews: ['הכל', 'All'], cryptoNews: ['קריפטו', 'Crypto'], stockNews: ['מניות', 'Stocks'], watchNews: ['שלי', 'Mine'],
    noData: ['אין נתונים', 'No data'], edit: ['עריכה', 'Edit'], hiddenD2: ['הסתר מטבעות או מניות מהבועות', 'Hide coins or stocks from the bubbles'], discS: ['הסבר ומקורות', 'Disclaimer & sources'], discD: ['לא ייעוץ השקעות; מאיפה הנתונים', 'Not investment advice; where the data comes from'], langNote: ['האתר כולו זמין בעברית ובאנגלית.', 'The site is available in Hebrew and English.'], whySearch: ['מהמטבעות הכי מחופשים עכשיו (CoinGecko)', 'Among the most searched coins now (CoinGecko)'], whyActive: ['מסחר ותנועה חריגים יחסית לגודל שלו', 'Unusual trading and movement for its size'], trendNote: ['טרנדי: 100 הנכסים שמושכים הכי הרבה תשומת לב עכשיו, מכל הדירוגים. אותה קבוצה בכל טווח זמן.', 'Trending: the 100 assets drawing the most attention now, from every rank. The same set on every timeframe.'], addAssets: ['הוסף נכסים', 'Add assets'], pickCoin: ['חפש מטבע (שם או סימול)…', 'Search a coin (name or symbol)…'], pickStock: ['חפש מניה (שם או סימול)…', 'Search a stock (name or symbol)…'],
    inList: ['ברשימה', 'in the list'], allStocks: ['כל 1,000 המניות מהגדולה לקטנה', 'all 1,000 stocks, largest first'], topCoins: ['250 המטבעות הגדולים; לכל השאר חפש בשם', 'top 250 coins; search by name for any other'],
    newCryptoList: ['רשימה שנוצרת כאן היא של מטבעות קריפטו בלבד. ללשונית STOCKS יש רשימות משלה.', 'A list created here holds crypto only. The STOCKS tab has its own lists.'],
    newStockList: ['רשימה שנוצרת כאן היא של מניות בלבד. ללשונית CRYPTO יש רשימות משלה.', 'A list created here holds stocks only. The CRYPTO tab has its own lists.'], industries: ['תעשיות', 'Industries'], noIntra: ['למניה הזאת אין נתונים תוך-יומיים, מוצגים 5 ימי מסחר', 'No intraday data for this stock, showing 5 sessions'], stocksNoH: [' מניות בלי נתון לטווח הזה (שעה ו-4 שעות זמינים לטופ 200).', ' stocks have no value on this timeframe (1H and 4H cover the top 200).'], chartSrc: ['מקור הגרף', 'Chart source'], priceSrc: ['מחיר חי', 'Live price'], tvBtn: ['TradingView', 'TradingView'], ourChart: ['הגרף שלנו', 'Our chart'],
    helpTitle: ['איך משתמשים', 'How to use'],
    helpBody: [
      'גודל הבועה = גודל השינוי בטווח שבחרת (או שווי שוק / מחזור, לפי התצוגה). ירוק עלה, אדום ירד.\n• לחיצה על בועה פותחת חלון עם גרף, נתונים, חדשות, בורסות, מטבעות דומים ותיאור.\n• אפשר לגרור בועות.\n• ＋ למעלה יוצר תצוגה משלך: טווח (מדקה עד שנה) ותוכן הבועה.\n• סינון (משפך): דירוג 1–1,200, אקוסיסטמים, נרטיבים, רשימות מעקב, או "השווה הכל" לקטגוריות.\n• רשימות מעקב נשמרות בדפדפן שלך בלבד.\n• כלי הפיצוץ מוציא בועות מהמסך; רענון מחזיר אותן.',
      'Bubble size = the size of the move on the chosen timeframe (or market cap / volume, per the view). Green rose, red fell.\n• Click a bubble for a window with a chart, stats, news, exchanges, similar coins and a description.\n• Bubbles can be dragged.\n• ＋ at the top creates your own view: timeframe (1 minute to 1 year) and bubble content.\n• Filter (funnel): rank 1–1,200, ecosystems, narratives, watchlists, or "Compare all" for categories.\n• Watchlists are saved in your browser only.\n• The pop tool removes bubbles; refresh brings them back.'],
    sources: ['מקורות', 'Sources'],
    sourcesBody: ['קריפטו: CoinGecko (מחירים, שינויים, קטגוריות, טרנדים, תיאורים) ו-Binance (מחיר חי, טווחי דקות, נרות). מניות: Nasdaq ו-Yahoo Finance, מתעדכן כל 15 דקות. חדשות: כותרות מפידים ציבוריים (CoinDesk, Cointelegraph, Decrypt, The Block, CNBC, MarketWatch, Yahoo Finance ועוד) עם קישור למקור.',
      'Crypto: CoinGecko (prices, changes, categories, trending, descriptions) and Binance (live price, minute windows, candles). Stocks: Nasdaq and Yahoo Finance, updated every 15 minutes. News: headlines from public feeds (CoinDesk, Cointelegraph, Decrypt, The Block, CNBC, MarketWatch, Yahoo Finance and more) linking to the source.']
  };
  let lang = ls.get('btc-charts-lang', null) || 'he';
  if (typeof lang !== 'string') lang = 'he';
  lang = String(lang).replace(/"/g, '') === 'en' ? 'en' : 'he';
  const t = (k) => (T[k] ? T[k][lang === 'he' ? 0 : 1] : k);
  const dirAttr = () => (lang === 'he' ? 'rtl' : 'ltr');

  // ---------------------------------------------------------------- state
  const TF = {
    m1: { l: '1m', bn: '1m' }, m5: { l: '5m', bn: '5m' }, m15: { l: '15m', bn: '15m' }, h: { l: '1H', cg: '1h', st: 'h' }, h4: { l: '4H', bn: '4h', st: 'h4' },
    d: { l: '1D', cg: '24h', st: 'd' }, w: { l: '1W', cg: '7d', st: 'w' }, m: { l: '1M', cg: '30d', st: 'm' }, y: { l: '1Y', cg: '1y', st: 'y' }
  };
  const TF_ORDER = ['m1', 'm5', 'm15', 'h', 'h4', 'd', 'w', 'm', 'y'];
  const DEF_VIEWS = [{ tf: 'h', c: 'perf' }, { tf: 'd', c: 'perf' }, { tf: 'w', c: 'perf' }, { tf: 'm', c: 'perf' }, { tf: 'y', c: 'perf' }];
  const ECOS = [['ethereum-ecosystem', 'Ethereum'], ['solana-ecosystem', 'Solana'], ['binance-smart-chain', 'BNB Chain'], ['base-ecosystem', 'Base'], ['cosmos-ecosystem', 'Cosmos'], ['polygon-ecosystem', 'Polygon'],
    ['avalanche-ecosystem', 'Avalanche'], ['aptos-ecosystem', 'Aptos'], ['dot-ecosystem', 'Polkadot'], ['arbitrum-ecosystem', 'Arbitrum'], ['cardano-ecosystem', 'Cardano'], ['sui-ecosystem', 'Sui']];
  const NARR = [['meme-token', 'Meme'], ['nft-marketplace', 'NFT Marketplace'], ['artificial-intelligence', 'Artificial Intelligence (AI)'], ['smart-contract-platform', 'Smart Contract Platform'], ['layer-1', 'Layer 1 (L1)'],
    ['proof-of-work-pow', 'Proof of Work (PoW)'], ['decentralized-finance-defi', 'Decentralized Finance (DeFi)'], ['ai-agents', 'AI Agents'], ['decentralized-exchange', 'Decentralized Exchange (DEX)'], ['gaming', 'Gaming (GameFi)'],
    ['layer-2', 'Layer 2 (L2)'], ['zero-knowledge-zk', 'Zero Knowledge (ZK)'], ['proof-of-stake-pos', 'Proof of Stake (PoS)'], ['depin', 'DePIN'], ['lending-borrowing', 'Lending/Borrowing Protocols'],
    ['real-world-assets-rwa', 'Real World Assets (RWA)'], ['centralized-exchange-token-cex', 'Centralized Exchange (CEX)'], ['made-in-usa', 'Made in USA'], ['restaking', 'Restaking'], ['storage', 'Storage'], ['oracle', 'Oracle'],
    ['exchange-based-tokens', 'Exchange-based Tokens']];

  const set0 = { cur: 'usd', ticker: true, hl: false, logos: true, hidden: [] };
  const S = {
    set: Object.assign({}, set0, ls.get('bub-settings-v1', {})),
    views: ls.get('bub-views-v1', null) || DEF_VIEWS.slice(),
    watch: ls.get('bub-watch-v1', null) || { lists: [{ id: 'fav', name: '', items: [] }] },
    mode: 'crypto', vi: 1, filter: { type: 'rank', range: 0 },
    items: [], popped: new Set(), list: false, pop: false, sort: { k: 'rank', asc: true },
    fx: { usd: 1 }, bnPx: {}, byPx: {}, bnLive: false, bnWin: {}, stocks: null, stocksHist: null, news: null, cats: null, hover: null
  };
  const st0 = ls.get('bub-state-v1', {});
  if (st0.mode === 'stocks') S.mode = 'stocks';
  if (fin(st0.vi) && st0.vi < S.views.length) S.vi = st0.vi;
  if (st0.filter && st0.filter.type === 'rank') S.filter = st0.filter;
  const qs = new URLSearchParams(location.search);
  if (qs.get('mode') === 'stocks' || qs.get('stock')) S.mode = 'stocks';
  if (qs.get('mode') === 'crypto' || qs.get('coin')) S.mode = 'crypto';
  const saveState = () => ls.set('bub-state-v1', { mode: S.mode, vi: S.vi, filter: S.filter.type === 'rank' ? S.filter : { type: 'rank', range: 0 } });
  const saveSet = () => ls.set('bub-settings-v1', S.set);
  const saveViews = () => ls.set('bub-views-v1', S.views);
  const saveWatch = () => ls.set('bub-watch-v1', S.watch);
  const view = () => S.views[S.vi] || DEF_VIEWS[1];
  const listName = (L) => L.name || t('favs');
  // every list belongs to one tab: kind 'c' (crypto) or 's' (stocks); the built-in Favourites exists once per tab
  function modeLists() {
    const k = S.mode === 'stocks' ? 's' : 'c';
    if (!S.watch.lists.some((L) => L.kind === k && L.fav)) {
      const old = S.watch.lists.find((L) => L.id === 'fav');
      if (old && !old.kind) { old.kind = 'c'; old.fav = true; old.items = old.items.filter((x) => x.startsWith('c:')); }
      if (!S.watch.lists.some((L) => L.kind === k && L.fav)) S.watch.lists.unshift({ id: 'fav-' + k, name: '', items: [], kind: k, fav: true });
      saveWatch();
    }
    return S.watch.lists.filter((L) => !L.kind || L.kind === k);
  }

  // ---------------------------------------------------------------- formatting
  // display currencies (as on the original site, plus ILS); rates from CoinGecko (USDC price in each currency)
  const CUR = { usd: '$', eur: '€', ils: '₪', rub: '₽', jpy: '¥', gbp: '£', inr: '₹', aud: 'A$', cad: 'C$', krw: '₩', ngn: '₦', brl: 'R$', aed: 'AED ', vnd: '₫', php: '₱', zar: 'R', btc: '₿', eth: 'Ξ', sol: '◎' };
  const CUR_FLAG = { usd: 'us', eur: 'eu', ils: 'il', rub: 'ru', jpy: 'jp', gbp: 'gb', inr: 'in', aud: 'au', cad: 'ca', krw: 'kr', ngn: 'ng', brl: 'br', aed: 'ae', vnd: 'vn', php: 'ph', zar: 'za' };
  const CUR_COIN = { btc: 'https://coin-images.coingecko.com/coins/images/1/small/bitcoin.png', eth: 'https://coin-images.coingecko.com/coins/images/279/small/ethereum.png', sol: 'https://coin-images.coingecko.com/coins/images/4128/small/solana.png' };
  const curIcon = (c) => '<img src="' + (CUR_COIN[c] || 'https://flagcdn.com/w40/' + CUR_FLAG[c] + '.png') + '" alt="" width="20" height="' + (CUR_COIN[c] ? 20 : 14) + '" style="border-radius:' + (CUR_COIN[c] ? '50%' : '2px') + ';object-fit:cover">';
  const fx = () => S.fx[S.set.cur] || 1;
  // numbers stay left-to-right inside Hebrew text (unicode isolates; removed again for the canvas)
  const LRI = '\u2066', PDI = '\u2069', iso = (x) => LRI + x + PDI, plain = (x) => String(x).replace(/[\u2066\u2069]/g, '');
  function money(v, dec) { return fin(v) ? iso(money0(v, dec)) : '—'; }
  function big(v) { return fin(v) ? iso(big0(v)) : '—'; }
  function pct(v, d) { return fin(v) ? iso(pct0(v, d)) : '—'; }
  function money0(v, dec) {
    if (!fin(v)) return '—';
    v *= fx();
    const c = CUR[S.set.cur] || '$', a = Math.abs(v);
    let s;
    if (S.set.cur === 'btc' || S.set.cur === 'eth' || S.set.cur === 'sol') return c + (a >= 100 ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : a >= 1 ? v.toFixed(4) : v.toPrecision(4));
    if (dec != null) s = v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    else if (a >= 1000) s = v.toLocaleString('en-US', { maximumFractionDigits: a >= 100000 ? 0 : 2 });
    else if (a >= 1) s = v.toFixed(a >= 100 ? 2 : 3).replace(/0$/, '');
    else if (a >= 0.01) s = v.toFixed(4);
    else if (a > 0) s = v.toPrecision(3);
    else s = '0';
    return c + s;
  }
  function big0(v) {
    if (!fin(v)) return '—';
    v *= fx();
    const c = CUR[S.set.cur] || '$', a = Math.abs(v);
    if (a >= 1e12) return c + (v / 1e12).toFixed(3) + 'T';
    if (a >= 1e9) return c + (v / 1e9).toFixed(3) + 'B';
    if (a >= 1e6) return c + (v / 1e6).toFixed(3) + 'M';
    if (a >= 1e3) return c + (v / 1e3).toFixed(1) + 'K';
    return c + v.toFixed(0);
  }
  function pct0(v, d) {
    if (!fin(v)) return '—';
    const dd = d != null ? d : Math.abs(v) >= 1000 ? 0 : Math.abs(v) >= 100 ? 1 : 2;
    return (v >= 0 ? '+' : '') + v.toFixed(dd) + '%';
  }
  const cls = (v) => (fin(v) ? (v >= 0 ? 'bb-up' : 'bb-dn') : 'muted');
  const qty = (v, sym) => (fin(v) ? Math.round(v).toLocaleString('en-US') + ' ' + String(sym || '').toUpperCase() : '—');
  function ago(ts) {
    const m = Math.max(0, Math.round((Date.now() / 1000 - ts) / 60));
    if (m < 60) return t('ago') + m + t('min') + t('agoE');
    const h = Math.round(m / 60);
    if (h < 48) return t('ago') + h + t('hr') + t('agoE');
    return new Date(ts * 1000).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US');
  }

  // ---------------------------------------------------------------- data: crypto
  function cgItem(c) {
    return {
      k: 'c:' + c.id, type: 'c', id: c.id, sym: String(c.symbol || '').toUpperCase(), name: c.name, img: c.image, rank: c.market_cap_rank,
      base: c.current_price, price: c.current_price, cap: c.market_cap, vol: c.total_volume, fdv: c.fully_diluted_valuation,
      circ: c.circulating_supply, tot: c.total_supply, max: c.max_supply, ath: c.ath, athP: c.ath_change_percentage, athD: c.ath_date, atl: c.atl,
      hi: c.high_24h, lo: c.low_24h, spark: c.sparkline_in_7d ? c.sparkline_in_7d.price : null,
      ch0: { h: c.price_change_percentage_1h_in_currency, d: c.price_change_percentage_24h_in_currency, w: c.price_change_percentage_7d_in_currency, m: c.price_change_percentage_30d_in_currency, y: c.price_change_percentage_1y_in_currency },
      ch: {}, bn: null, bnAt: null
    };
  }
  // stablecoins, tokenized gold and treasury / yield tokens barely move and would only clutter the bubbles
  const GOLD = new Set(['paxg', 'xaut', 'kau', 'xaum', 'pmgt']);
  function flat(it) {
    const sy = it.sym.toLowerCase(), c = it.ch0;
    if (STABLE.has(sy) || GOLD.has(sy)) return true;
    const a = (v) => (fin(v) ? Math.abs(v) : 0);
    return a(c.d) < 0.35 && a(c.w) < 0.8 && a(c.m) < 1.8;
  }
  function shortCat(id, name) {
    const own = ECOS.concat(NARR).find((x) => x[0] === id), nm = own ? own[1] : name.replace(/ Ecosystem$/, '');
    const m = nm.match(/\(([^)]+)\)/);
    return m ? m[1] : nm.replace('Lending/Borrowing Protocols', 'Lending').replace('Exchange-based Tokens', 'Exchange tokens').replace('Smart Contract Platform', 'Smart contracts').replace('NFT Marketplace', 'NFT');
  }
  const MK = (q) => CG + '/coins/markets?vs_currency=usd&order=market_cap_desc&sparkline=true&price_change_percentage=1h,24h,7d,30d,1y' + q;

  async function loadBinanceList() {
    if (S.bnList) return S.bnList;
    try {
      const arr = await getJSON(BN + '/ticker/price', 300000);
      const m = {};
      arr.forEach((x) => { if (x.symbol.endsWith('USDT')) m[x.symbol] = +x.price; });
      S.bnList = m;
      Object.keys(m).forEach((k) => { if (!fin(S.bnPx[k])) S.bnPx[k] = m[k]; });
    } catch (_) { S.bnList = {}; }
    return S.bnList;
  }
  // Bybit spot: the second source for coins that have no USDT pair on Binance (live price, minute windows, chart)
  async function loadBybitList() {
    if (S.byList && Date.now() - S.byT < 300000) return S.byList;
    try {
      const j = await getJSON(BY + '/tickers?category=spot', 60000);
      const m = {};
      ((j.result || {}).list || []).forEach((x) => { if (x.symbol.endsWith('USDT')) m[x.symbol] = +x.lastPrice; });
      S.byList = m; S.byT = Date.now();
      Object.keys(m).forEach((k) => { if (!fin(S.byPx[k])) S.byPx[k] = m[k]; });
    } catch (_) { S.byList = S.byList || {}; }
    return S.byList;
  }
  function linkBinance(it) {
    const L = S.bnList || {}, s = it.sym + 'USDT', ok = (px) => fin(px) && fin(it.base) && it.base > 0 && Math.abs(px / it.base - 1) < 0.06;
    it.bn = null; it.by = null;
    if (STABLE.has(it.sym.toLowerCase())) return;
    if (ok(L[s])) { it.bn = s; it.bnAt = S.bnPx[s] || L[s]; it.src = 'Binance'; return; }
    const Y = S.byList || {};
    if (ok(Y[s])) { it.by = s; it.bnAt = S.byPx[s] || Y[s]; it.src = 'Bybit'; }
  }
  const livePx = (it) => (it.bn ? S.bnPx[it.bn] : it.by ? S.byPx[it.by] : NaN);
  const winKey = (it) => (it.bn ? it.bn : it.by ? 'BY:' + it.by : null);

  async function loadCrypto() {
    const f = S.filter;
    let list = [];
    if (f.type === 'rank') {
      const pg = (f.range || 0) + 1;
      list = await getJSON(MK('&per_page=100&page=' + pg), 75000);
      list = list.map((c) => cgItem(c));
    } else if (f.type === 'cat') {
      list = (await getJSON(MK('&per_page=100&page=1&category=' + encodeURIComponent(f.id)), 90000)).map(cgItem);
    } else if (f.type === 'watch') {
      const L = S.watch.lists.find((x) => x.id === f.id);
      const ids = L ? L.items.filter((k) => k.startsWith('c:')).map((k) => k.slice(2)) : [];
      list = ids.length ? (await getJSON(MK('&per_page=250&page=1&ids=' + encodeURIComponent(ids.join(','))), 75000)).map(cgItem) : [];
    } else if (f.type === 'trend') {
      // one set of ~100 coins with the most attention right now (data/trending.json, every 15 min): CoinGecko's
      // trending searches + the most active coins of the top 1,000 (volume vs market cap, and the 24h move).
      // The set does not change with the timeframe; the bubbles show the chosen timeframe's change.
      let ids = [];
      try { const j = await siteData('trending.json'); ids = j.ids || []; S.trendWhy = j.why || {}; } catch (_) { ids = []; }
      if (!ids.length) { const tr = await getJSON(CG + '/search/trending', 300000).catch(() => ({ coins: [] })); ids = (tr.coins || []).map((c) => c.item.id); }
      list = ids.length ? (await getJSON(MK('&per_page=250&page=1&ids=' + encodeURIComponent(ids.join(','))), 90000)).map(cgItem) : [];
    } else if (f.type === 'compare') {
      if (!S.cats) S.cats = await getJSON(CG + '/coins/categories', 600000);
      const want = (f.set === 'eco' ? ECOS : NARR).map((x) => x[0]);
      list = S.cats.filter((c) => want.includes(c.id)).map((c) => ({
        k: 'g:' + c.id, type: 'g', id: c.id, sym: shortCat(c.id, c.name), name: c.name, img: (c.top_3_coins || [])[0], imgs: c.top_3_coins || [],
        cap: c.market_cap, vol: c.volume_24h, ch0: { d: c.market_cap_change_24h }, ch: {}, rank: null, price: null
      }));
    }
    const ex = Promise.all([loadBinanceList(), loadBybitList()]);
    if (S.bnList && S.byList) await ex;
    else ex.then(() => { S.items.forEach((it) => { if (it.type === 'c') { linkBinance(it); refreshLive(it); } }); bubbles.forEach((b) => { b.key = ''; }); });
    list.forEach((it) => { if (it.type === 'c') linkBinance(it); });
    if (f.type !== 'watch') list = list.filter((it) => it.type !== 'c' || !flat(it));
    return list;
  }

  // ---------------------------------------------------------------- data: stocks
  async function loadStocks(force) {
    if (!S.stocks || force || Date.now() - S.stocksT > 120000) {
      S.stocks = await siteData('stocks.json');
      S.stocksT = Date.now();
    }
    const f = S.filter, rows = S.stocks.rows || [];
    const mk = (r) => ({
      k: 's:' + r.s, type: 's', id: r.s, sym: r.s, name: r.n || r.s, img: 'https://financialmodelingprep.com/image-stock/' + encodeURIComponent(r.s) + '.png',
      rank: r.r, base: r.p, price: r.p, cap: r.cap, vol: r.v, sec: r.sec, ind: r.ind, cty: r.cty, ex: r.ex, ch0: Object.assign({}, r.c), ch: {}
    });
    if (f.type === 'rank') return rows.slice((f.range || 0) * 100, (f.range || 0) * 100 + 100).map(mk);
    if (f.type === 'sector') return rows.filter((r) => r.sec === f.id).map(mk);
    if (f.type === 'industry') return rows.filter((r) => r.ind === f.id).map(mk);
    if (f.type === 'watch') { const L = S.watch.lists.find((x) => x.id === f.id); const ids = L ? L.items.filter((k) => k.startsWith('s:')).map((k) => k.slice(2)) : []; return rows.filter((r) => ids.includes(r.s)).map(mk); }
    if (f.type === 'trend') {
      // stocks: the 100 most active today = traded value vs market cap and the size of today's move (same set on every timeframe)
      const c = rows.filter((r) => r.cap > 0 && fin(r.c.d));
      const byT = c.slice().sort((a, b) => (a.v || 0) / a.cap - (b.v || 0) / b.cap), byM = c.slice().sort((a, b) => Math.abs(a.c.d) - Math.abs(b.c.d));
      const pt = new Map(byT.map((r, i) => [r.s, i])), pm = new Map(byM.map((r, i) => [r.s, i]));
      return c.sort((a, b) => (pt.get(b.s) + pm.get(b.s)) - (pt.get(a.s) + pm.get(a.s))).slice(0, 100).map(mk);
    }
    if (f.type === 'compare') {
      const by = {}, fld = f.set === 'ind' ? 'ind' : 'sec';
      rows.forEach((r) => { if (!r[fld]) return; (by[r[fld]] = by[r[fld]] || []).push(r); });
      return Object.keys(by).filter((k) => by[k].length >= (fld === 'ind' ? 3 : 1)).map((sec) => {
        const g = by[sec], cap = g.reduce((a, r) => a + (r.cap || 0), 0), ch = {};
        ['h', 'h4', 'd', 'w', 'm', 'y'].forEach((k) => { let s = 0, w = 0; g.forEach((r) => { if (fin(r.c[k])) { s += r.c[k] * (r.cap || 0); w += r.cap || 0; } }); ch[k] = w ? s / w : null; });
        return { k: 'g:' + sec, type: 'g', id: sec, sym: sec.length > 22 ? sec.slice(0, 20) + '…' : sec, name: sec + ' (' + g.length + ')', img: mk(g[0]).img, cap, vol: g.reduce((a, r) => a + (r.v || 0), 0), ch0: ch, ch: {}, sector: fld === 'sec', industry: fld === 'ind' };
      });
    }
    return rows.slice(0, 100).map(mk);
  }

  // ---------------------------------------------------------------- live values
  // CoinGecko changes are rebased on the live Binance price: change_now = (1 + change) × live / price_at_fetch − 1
  function refreshLive(it) {
    let ratio = 1;
    const lp = livePx(it);
    if (fin(lp) && fin(it.bnAt) && it.bnAt > 0) ratio = lp / it.bnAt;
    if (fin(it.base)) it.price = it.base * ratio;
    ['h', 'd', 'w', 'm', 'y'].forEach((k) => { const v = it.ch0[k]; it.ch[k] = fin(v) ? ((1 + v / 100) * ratio - 1) * 100 : null; });
    if (it.type !== 'c') { it.ch.h4 = fin(it.ch0.h4) ? it.ch0.h4 : null; return; }
    ['m1', 'm5', 'm15', 'h4'].forEach((k) => {
      const wk = winKey(it), w = S.bnWin[k] && wk ? S.bnWin[k][wk] : null;
      it.ch[k] = w && w.o > 0 ? ((fin(lp) ? lp : w.c) / w.o - 1) * 100 : null;
    });
  }
  function valueOf(it, tf) { return it.ch[tf || view().tf]; }

  let ws = null, wsRetry = 0, pollT = null;
  function startLive() {
    if (ws || S.mode !== 'crypto') return;
    try {
      ws = new WebSocket('wss://stream.binance.com:9443/ws/!miniTicker@arr');
      ws.onopen = () => { S.bnLive = true; wsRetry = 0; paintLive(); };
      ws.onmessage = (e) => { try { JSON.parse(e.data).forEach((x) => { S.bnPx[x.s] = +x.c; }); S.liveTick = Date.now(); } catch (_) { /* ignore */ } };
      ws.onclose = () => { ws = null; S.bnLive = false; paintLive(); if (S.mode === 'crypto') setTimeout(startLive, Math.min(30000, 2000 * ++wsRetry)); };
      ws.onerror = () => { try { ws.close(); } catch (_) { /* ignore */ } };
    } catch (_) { ws = null; }
    // REST backup every 20 s in case the socket is blocked
    if (!pollT) pollT = setInterval(async () => { if (S.bnLive || S.mode !== 'crypto' || document.hidden) return; try { (await fetch(BN + '/ticker/price').then((r) => r.json())).forEach((x) => { S.bnPx[x.symbol] = +x.price; }); S.liveTick = Date.now(); } catch (_) { /* ignore */ } }, 20000);
  }
  setInterval(async () => {
    if (document.hidden || S.mode !== 'crypto' || !S.items.some((it) => it.by)) return;
    try { const j = await fetch(BY + '/tickers?category=spot').then((r) => r.json()); ((j.result || {}).list || []).forEach((x) => { S.byPx[x.symbol] = +x.lastPrice; }); } catch (_) { /* ignore */ }
  }, 10000);
  function stopLive() { if (ws) { const w = ws; ws = null; w.onclose = null; try { w.close(); } catch (_) { /* ignore */ } } S.bnLive = false; paintLive(); }
  function paintLive() {
    const el = $('#bb-live');
    if (S.mode === 'stocks') { el.className = 'bb-live off'; el.firstChild.nodeValue = 'PRICE'; return; }
    el.className = 'bb-live' + (S.bnLive ? '' : ' off'); el.firstChild.nodeValue = 'LIVE';
  }
  async function loadWindows(tf, items) {
    const w = TF[tf].bn; if (!w) return;
    const syms = (items || S.items).filter((it) => it.bn && !(S.bnWin[tf] && S.bnWin[tf][it.bn] && Date.now() - S.bnWin[tf][it.bn].t < 25000)).map((it) => it.bn);
    const out = S.bnWin[tf] || {};
    for (let i = 0; i < syms.length; i += 90) {
      const chunk = syms.slice(i, i + 90);
      try {
        const arr = await fetch(BN + '/ticker?type=MINI&windowSize=' + w + '&symbols=' + encodeURIComponent(JSON.stringify(chunk))).then((r) => r.json());
        if (Array.isArray(arr)) arr.forEach((x) => { out[x.symbol] = { o: +x.openPrice, c: +x.lastPrice, t: Date.now() }; });
      } catch (_) { /* ignore */ }
    }
    // Bybit coins: the open price N minutes ago from 1-minute (or 15-minute for 4H) candles
    const BYW = { m1: ['1', 2], m5: ['1', 6], m15: ['1', 16], h4: ['15', 17] }[tf];
    const by = (items || S.items).filter((it) => it.by && !(out['BY:' + it.by] && Date.now() - out['BY:' + it.by].t < 25000));
    for (let i = 0; i < by.length; i += 8) {
      await Promise.all(by.slice(i, i + 8).map(async (it) => {
        try {
          const j = await fetch(BY + '/kline?category=spot&symbol=' + it.by + '&interval=' + BYW[0] + '&limit=' + BYW[1]).then((r) => r.json());
          const L = (j.result || {}).list || [];
          if (L.length) out['BY:' + it.by] = { o: +L[L.length - 1][1], c: +L[0][4], t: Date.now() };
        } catch (_) { /* ignore */ }
      }));
    }
    S.bnWin[tf] = out;
  }

  // ---------------------------------------------------------------- loading
  let loadSeq = 0;
  async function reload(opts) {
    const my = ++loadSeq;
    if (!(opts && opts.quiet)) status(t('loading'));
    try {
      let items = S.mode === 'crypto' ? await loadCrypto() : await loadStocks(opts && opts.force);
      if (my !== loadSeq) return;
      if (S.mode === 'crypto' && TF[view().tf].bn) { if (S.items.length) await loadWindows(view().tf, items); else loadWindows(view().tf, items).then(() => { items.forEach(refreshLive); syncBubbles(); paintNote(); }); }
      if (S.mode === 'crypto' && S.filter.type !== 'compare' && view().tf !== 'h4') loadWindows('h4', items).then(() => items.forEach(refreshLive));
      items.forEach(refreshLive);
      S.items = items;
      saveSnap(items);
      status('');
      syncBubbles();
      paintViews();
      paintIdx();
      if (S.list) paintList();
      paintNote();
    } catch (e) {
      if (my !== loadSeq) return;
      status(String(e.message) === 'rate' ? t('rate') : t('failed'));
      if (String(e.message) === 'rate') setTimeout(() => reload(opts), 20000);
    }
  }
  const snapKey = () => 'bub-snap-' + S.mode + '-' + (S.filter.type === 'rank' ? 'r' + (S.filter.range || 0) : 'x');
  function saveSnap(items) {
    if (S.filter.type !== 'rank') return;
    try { localStorage.setItem(snapKey(), JSON.stringify({ t: Date.now(), items: items.map((it) => Object.assign({}, it, { spark: null })) })); } catch (_) { /* full */ }
  }
  function loadSnap() {
    if (S.filter.type !== 'rank') return false;
    try {
      const j = JSON.parse(localStorage.getItem(snapKey()) || 'null');
      if (!j || Date.now() - j.t > 6 * 3600e3 || !j.items || !j.items.length) return false;
      S.items = j.items; S.items.forEach(refreshLive); syncBubbles(); paintViews(); paintNote();
      return true;
    } catch (_) { return false; }
  }
  function status(s) { $('#bb-status').textContent = s; }
  function paintNote() {
    const n = [];
    const tf = view().tf;
    if (S.mode === 'crypto' && TF[tf].bn && S.filter.type !== 'compare') { const miss = S.items.filter((it) => !fin(it.ch[tf])).length; if (miss) n.push(miss + t('onlyBn')); }
    if (S.filter.type === 'compare' && S.mode === 'crypto') n.push(t('catNote'));
    if (S.mode === 'stocks' && S.filter.type !== 'compare') { const miss = S.items.filter((it) => !fin(it.ch[tf])).length; if (miss) n.push(miss + t('stocksNoH')); }
    if (S.mode === 'stocks' && S.stocks) { const m = (Date.now() - Date.parse(S.stocks.updated)) / 60000; n.push(t('stocksAge') + t('ago') + Math.max(0, Math.round(m)) + t('min') + t('agoE')); }
    if (S.filter.type === 'trend') n.push(t('trendNote'));
    if (S.pop) n.push(t('popHint'));
    if (S.popped.size) n.push(t('popped') + S.popped.size);
    $('#bb-note').textContent = n.join(' · ');
  }
  function visibleItems() {
    const hid = new Set(S.set.hidden || []), tf = view().tf;
    return S.items.filter((it) => !S.popped.has(it.k) && !hid.has(it.k) && (view().c !== 'perf' && view().c !== 'price' ? true : fin(it.ch[tf]) || it.type === 'g'));
  }

  // ---------------------------------------------------------------- bubbles: physics + drawing
  const PHONE = window.matchMedia && window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const cv = $('#bb-canvas'), ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1;
  const bubbles = new Map();
  const imgs = new Map();
  function img(url) {
    if (!url) return null;
    let o = imgs.get(url);
    if (!o) {
      o = { im: new Image(), ok: false, bad: false };
      o.im.crossOrigin = 'anonymous';
      o.im.onload = () => { o.ok = true; bubbles.forEach((b) => { if (b.it.img === url) b.key = ''; }); };
      o.im.onerror = () => { o.bad = true; };
      o.im.src = url;
      imgs.set(url, o);
    }
    return o;
  }
  function resize() {
    const r = $('#bb-main').getBoundingClientRect();
    DPR = Math.min(PHONE ? 1.5 : 2, window.devicePixelRatio || 1);
    W = Math.max(50, r.width); H = Math.max(50, r.height);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    targets();
  }
  function weight(it) {
    const c = view().c;
    if (c === 'cap') return Math.pow(Math.max(it.cap || 0, 1), 0.5);
    if (c === 'vol') return Math.pow(Math.max(it.vol || 0, 1), 0.5);
    const v = valueOf(it);
    return fin(v) ? Math.abs(v) : 0;
  }
  function targets() {
    const arr = Array.from(bubbles.values()).filter((b) => !b.dying);
    if (!arr.length) return;
    let w = arr.map((b) => weight(b.it));
    const mx = Math.max(...w, 1e-9);
    w = w.map((x) => Math.pow(Math.max(x, mx * 0.04), view().c === 'cap' || view().c === 'vol' ? 0.9 : 0.62));
    const sum = w.reduce((a, b) => a + b, 0) || 1;
    const area = W * H * (arr.length < 25 ? 0.5 : 0.8);
    const rMax = Math.min(W, H) * (arr.length < 12 ? 0.3 : 0.17), rMin = Math.max(10, Math.min(W, H) * 0.018);
    let k = Math.sqrt(area / Math.PI / sum);
    for (let pass = 0; pass < 4; pass++) {
      let used = 0;
      w.forEach((x) => { const r = clamp(Math.sqrt(x) * k, rMin, rMax); used += Math.PI * r * r; });
      k *= Math.sqrt(area / Math.max(used, 1));
    }
    arr.forEach((b, i) => { b.tr = clamp(Math.sqrt(w[i]) * k, rMin, rMax); });
  }
  function syncBubbles() {
    const vis = visibleItems(), keys = new Set(vis.map((it) => it.k));
    bubbles.forEach((b, k) => { if (!keys.has(k)) bubbles.delete(k); });
    vis.forEach((it) => {
      let b = bubbles.get(it.k);
      if (!b) {
        b = { it, x: 20 + Math.random() * (W - 40), y: 20 + Math.random() * (H - 40), vx: 0, vy: 0, r: 2, tr: 20, key: '', spr: null };
        bubbles.set(it.k, b);
      }
      b.it = it;
      img(it.img);
    });
    targets();
  }

  function label(it) {
    const c = view().c;
    if (c === 'price') return it.type === 'g' ? big(it.cap) : money(it.price);
    if (c === 'cap') return big(it.cap);
    if (c === 'vol') return big(it.vol);
    return pct(valueOf(it));
  }
  function sprite(b) {
    const it = b.it, v = valueOf(it), up = !fin(v) || v >= 0;
    const r = Math.round(b.r), lab = plain(label(it)), io = S.set.logos ? imgs.get(it.img) : null, hl = S.set.hl && it.bn;
    const key = r + '|' + lab + '|' + up + '|' + (io && io.ok) + '|' + hl + '|' + it.sym + '|' + fx();
    if (key === b.key && b.spr) return b.spr;
    b.key = key;
    const pad = Math.ceil(r * 0.28) + 4, sz = (r + pad) * 2;
    const c = b.spr || document.createElement('canvas');
    c.width = Math.ceil(sz * DPR); c.height = Math.ceil(sz * DPR);
    const g = c.getContext('2d');
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.clearRect(0, 0, sz, sz);
    const cx = sz / 2, cy = sz / 2;
    // look of the original: black inside, a bright neon ring with a glow inside and outside, same brightness for every bubble
    const ring = up ? '57,255,106' : '255,64,64', glow = up ? '24,205,80' : '225,38,38';
    g.fillStyle = '#000';
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    const gr = g.createRadialGradient(cx, cy, r * 0.6, cx, cy, r);
    gr.addColorStop(0, 'rgba(' + glow + ',0)');
    gr.addColorStop(0.55, 'rgba(' + glow + ',0.16)');
    gr.addColorStop(0.85, 'rgba(' + glow + ',0.5)');
    gr.addColorStop(1, 'rgba(' + glow + ',0.85)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.save();
    g.shadowColor = 'rgba(' + ring + ',0.85)';
    g.shadowBlur = PHONE ? Math.max(3, r * 0.1) : Math.max(5, r * 0.22);
    g.lineWidth = Math.max(1.6, r * 0.045);
    g.strokeStyle = 'rgb(' + ring + ')';
    g.beginPath(); g.arc(cx, cy, r - g.lineWidth / 2, 0, Math.PI * 2); g.stroke();
    g.restore();
    if (hl) { g.lineWidth = Math.max(2, r * 0.06); g.strokeStyle = '#3b82f6'; g.beginPath(); g.arc(cx, cy, r + 2, 0, Math.PI * 2); g.stroke(); }
    if (r >= 11) {
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const F = (w, px) => w + ' ' + px + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
      const showLogo = io && io.ok && r >= 22;
      const symTxt = it.sym.length > 9 ? it.sym.slice(0, 8) + '…' : it.sym;
      let fs = r * (showLogo ? 0.44 : 0.5);
      g.font = F(500, fs);
      const wmax = r * 1.72, wm = g.measureText(symTxt).width;
      if (wm > wmax) { fs *= wmax / wm; g.font = F(500, fs); }
      if (showLogo) {
        const ls0 = r * 0.5;
        g.save(); g.beginPath(); g.arc(cx, cy - r * 0.44, ls0 / 2, 0, Math.PI * 2); g.clip();
        try { g.drawImage(io.im, cx - ls0 / 2, cy - r * 0.44 - ls0 / 2, ls0, ls0); } catch (_) { /* ignore */ }
        g.restore();
        g.fillText(symTxt, cx, cy + r * 0.07);
        let f2 = r * 0.25; g.font = F(500, f2);
        const w2 = g.measureText(lab).width; if (w2 > r * 1.55) { f2 *= r * 1.55 / w2; g.font = F(500, f2); }
        g.fillText(lab, cx, cy + r * 0.47);
      } else {
        g.fillText(symTxt, cx, cy - (r >= 16 ? r * 0.13 : 0));
        if (r >= 16) { let f2 = r * 0.28; g.font = F(500, f2); const w2 = g.measureText(lab).width; if (w2 > r * 1.65) { f2 *= r * 1.65 / w2; g.font = F(500, f2); } g.fillText(lab, cx, cy + r * 0.36); }
      }
    }
    b.spr = c; b.half = sz / 2;
    return c;
  }

  const parts = [];
  let drag = null, lastLive = 0;
  function step() {
    const arr = Array.from(bubbles.values());
    const cx = W / 2, cy = H / 2;
    if (Date.now() - lastLive > 1000) {
      lastLive = Date.now();
      S.items.forEach(refreshLive);
      const vals = arr.map((b) => Math.abs(valueOf(b.it) || 0));
      S.maxAbs = vals.length ? Math.max(...vals) : 1;
    }
    for (const b of arr) {
      b.r += (b.tr - b.r) * 0.12;
      if (b === (drag && drag.b)) continue;
      // almost no pull to the centre: the walls hold the pack, so the bubbles spread over the whole area
      b.vx += (cx - b.x) * 0.00002; b.vy += (cy - b.y) * 0.00002;
      // slow wandering (each bubble has its own phase), like the original's gentle float
      b.ph = (b.ph || Math.random() * 6.28) + 0.006;
      b.vx += Math.cos(b.ph) * 0.012; b.vy += Math.sin(b.ph * 1.3) * 0.012;
    }
    for (let it = 0; it < (PHONE ? 2 : 4); it++) {
      for (let i = 0; i < arr.length; i++) {
        const a = arr[i];
        for (let j = i + 1; j < arr.length; j++) {
          const b = arr[j];
          const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r + 1.5;
          if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
          const d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2) || 0.01, ov = (rr - d) / d;
          const ma = a.r * a.r, mb = b.r * b.r, tot = ma + mb;
          let fa = mb / tot, fb = ma / tot;
          if (drag && drag.b === a) { fa = 0; fb = 1; } else if (drag && drag.b === b) { fa = 1; fb = 0; }
          a.x -= dx * ov * fa * 0.8; a.y -= dy * ov * fa * 0.8;
          b.x += dx * ov * fb * 0.8; b.y += dy * ov * fb * 0.8;
          const kv = 0.02;
          a.vx -= dx * ov * fa * kv; a.vy -= dy * ov * fa * kv; b.vx += dx * ov * fb * kv; b.vy += dy * ov * fb * kv;
        }
      }
    }
    for (const b of arr) {
      if (b !== (drag && drag.b)) { b.vx *= 0.9; b.vy *= 0.9; b.x += b.vx; b.y += b.vy; }
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.4; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.4; }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.4; }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy = -Math.abs(b.vy) * 0.4; }
    }
  }
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    bubbles.forEach((b) => {
      const s = sprite(b);
      ctx.drawImage(s, b.x - b.half, b.y - b.half, b.half * 2, b.half * 2);
    });
    if (S.hover && bubbles.has(S.hover.it.k)) {
      const b = S.hover;
      ctx.lineWidth = Math.max(2.5, b.r * 0.05); ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life -= 0.03;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = p.life; ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  function loop() {
    if (!document.hidden && !S.list) { step(); draw(); }
    requestAnimationFrame(loop);
  }

  // pointer: hover, drag, click, pop
  function hit(x, y) {
    let best = null;
    bubbles.forEach((b) => { const dx = x - b.x, dy = y - b.y; if (dx * dx + dy * dy <= b.r * b.r && (!best || b.r < best.r)) best = b; });
    return best;
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => {
    const [x, y] = pos(e), b = hit(x, y);
    if (!b) return;
    drag = { b, ox: x - b.x, oy: y - b.y, sx: x, sy: y, moved: 0, lx: x, ly: y };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = pos(e);
    if (drag) {
      drag.moved = Math.max(drag.moved, Math.hypot(x - drag.sx, y - drag.sy));
      drag.b.vx = x - drag.lx; drag.b.vy = y - drag.ly; drag.lx = x; drag.ly = y;
      drag.b.x = x - drag.ox; drag.b.y = y - drag.oy;
      hideTip();
      return;
    }
    const b = hit(x, y);
    S.hover = b;
    cv.style.cursor = b ? (S.pop ? 'crosshair' : 'pointer') : 'default';
    hideTip();
  });
  cv.addEventListener('pointerleave', () => { S.hover = null; hideTip(); });
  cv.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const b = drag.b, moved = drag.moved;
    drag = null;
    try { cv.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (moved > 6) return;
    if (S.pop) popBubble(b); else if (b.it.type === 'g') openGroup(b.it); else openAsset(b.it);
  });
  function popBubble(b) {
    const v = valueOf(b.it), col = !fin(v) || v >= 0 ? '#22c55e' : '#ef4444';
    for (let i = 0; i < 22; i++) { const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 5; parts.push({ x: b.x + Math.cos(a) * b.r * 0.7, y: b.y + Math.sin(a) * b.r * 0.7, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, r: 2 + Math.random() * 3, c: col, life: 1 }); }
    S.popped.add(b.it.k);
    bubbles.delete(b.it.k);
    S.hover = null; hideTip();
    targets(); paintNote();
  }
  const tip = $('#bb-tip');
  function showTip(b, x, y) {
    const it = b.it, tf = view().tf;
    tip.hidden = false;
    tip.innerHTML = '<b>' + esc(it.name) + '</b>' + (it.rank ? ' <span class="muted">#' + it.rank + '</span>' : '') +
      (it.type !== 'g' ? '<div>' + t('price') + ': ' + money(it.price) + (it.src ? ' <span class="muted">(' + it.src + ')</span>' : '') + '</div>' : '') +
      '<div class="' + cls(it.ch[tf]) + '">' + TF[tf].l + ': ' + pct(it.ch[tf]) + '</div>' +
      '<div class="muted">' + t('mcap') + ': ' + big(it.cap) + '</div>' + (S.filter.type === 'trend' && S.trendWhy && S.trendWhy[it.id] ? '<div style="color:#fb923c">🔥 ' + t(S.trendWhy[it.id] === 'search' ? 'whySearch' : 'whyActive') + '</div>' : '');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.min(window.innerWidth - w - 8, x + 14) + 'px';
    tip.style.top = Math.min(window.innerHeight - h - 8, y + 14) + 'px';
  }
  function hideTip() { tip.hidden = true; }

  // ---------------------------------------------------------------- header
  function paintTexts() {
    document.documentElement.lang = lang;
    $$('[data-s]').forEach((e) => { e.textContent = t(e.dataset.s); });
    $('#bb-lang').textContent = lang === 'he' ? 'English' : 'עברית';
    const tips = { filter: 'filter', watch: 'watchlists', news: 'newsroom', list: 'listView', trend: 'trending', pop: 'popTool', refresh: 'refresh', settings: 'settings', help: 'help' };
    $$('.bb-side button').forEach((b) => { b.dataset.tip = t(tips[b.dataset.tool]); b.setAttribute('aria-label', t(tips[b.dataset.tool])); });
    document.title = (lang === 'he' ? 'בועות שוק' : 'Market Bubbles') + ' · ' + (lang === 'he' ? 'גרפי ביטקוין' : 'Bitcoin Charts');
  }
  function tfAvg(tf) {
    const v = S.items.map((it) => it.ch[tf]).filter(fin);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN;
  }
  function viewsForMode() { return S.views.map((v, i) => [v, i]).filter(([v]) => S.mode === 'crypto' || TF[v.tf].st); }
  function paintViews() {
    const box = $('#bb-views');
    const vs = viewsForMode();
    if (!vs.some(([, i]) => i === S.vi) && vs.length) S.vi = vs[0][1];
    box.innerHTML = vs.map(([v, i]) => {
      const a = tfAvg(v.tf), c = fin(a) ? (a >= 0 ? '#22c55e' : '#ef4444') : '#e8ecf2';
      const custom = !DEF_VIEWS.some((d) => d.tf === v.tf && d.c === v.c) || i >= DEF_VIEWS.length;
      const sub = v.c !== 'perf' ? ' ' + { price: '$', cap: 'MC', vol: 'V' }[v.c] : '';
      return '<button type="button" data-vi="' + i + '" class="' + (i === S.vi ? 'on' : '') + '" style="color:' + c + '">' + TF[v.tf].l + sub + (custom ? '<span class="x" data-del="' + i + '">✕</span>' : '') + '</button>';
    }).join('');
  }
  $('#bb-views').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) { e.stopPropagation(); const i = +del.dataset.del; S.views.splice(i, 1); if (S.vi >= i) S.vi = Math.max(0, S.vi - 1); saveViews(); saveState(); paintViews(); reload({ quiet: true }); return; }
    const b = e.target.closest('[data-vi]'); if (!b) return;
    S.vi = +b.dataset.vi; saveState(); paintViews();
    if (S.mode === 'crypto' && TF[view().tf].bn) loadWindows(view().tf).then(() => { S.items.forEach(refreshLive); syncBubbles(); paintNote(); if (S.list) paintList(); });
    else { syncBubbles(); paintNote(); if (S.list) paintList(); }
    bubbles.forEach((bb) => { bb.key = ''; });
  });
  function rangeLabel() {
    const f = S.filter;
    if (f.type === 'rank') { const a = (f.range || 0) * 100 + 1; return a + ' - ' + (a + 99); }
    if (f.type === 'trend') return t('trending');
    if (f.type === 'watch') { const L = S.watch.lists.find((x) => x.id === f.id); return L ? listName(L) : t('watchlists'); }
    if (f.type === 'compare') return t('compareAll');
    return f.name || f.id;
  }
  function paintRange() { $('#bb-range').textContent = rangeLabel() + ' ⇕'; }
  function paintIdx() {
    const box = $('#bb-idx');
    if (S.mode !== 'stocks' || !S.stocks || !S.stocks.idx) { box.innerHTML = ''; return; }
    const I = S.stocks.idx, nm = { IXIC: 'NASDAQ', SPX: 'S&P 500', DJI: 'DOW' };
    box.innerHTML = Object.keys(I).map((k) => '<span><b>' + nm[k] + '</b><span class="' + cls(I[k].d) + '">' + pct(I[k].d) + '</span></span>').join('');
  }
  function setMode(m) {
    if (S.mode === m) return;
    S.mode = m; S.filter = { type: 'rank', range: 0 }; S.items = []; bubbles.clear(); S.popped.clear();
    $$('.bb-mode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    if (m === 'crypto') startLive(); else stopLive();
    paintLive(); paintRange(); saveState(); closeLeft(); reload();
  }
  $$('.bb-mode button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('#bb-lang').addEventListener('click', () => { lang = lang === 'he' ? 'en' : 'he'; ls.set('btc-charts-lang', lang); paintTexts(); paintTicker(); paintRange(); if (!$('#bb-left').hidden) openLeft(S.leftKind, S.leftTab); if (!$('#bb-right').hidden) openNews(S.newsTab); if (S.list) paintList(); });
  $('#bb-range').addEventListener('click', () => openLeft('filter', 'rank'));
  $('#bb-news-btn').addEventListener('click', () => toggleNews());

  // create view menu
  let menu = null;
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target) && e.target.id !== 'bb-addview') closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenu(); closeModal(); closeSearch(); } });
  $('#bb-addview').addEventListener('click', (e) => {
    if (menu) { closeMenu(); return; }
    const tfs = TF_ORDER.filter((k) => S.mode === 'crypto' || TF[k].st);
    const sel = { tf: 'd', c: 'perf' };
    menu = document.createElement('div'); menu.className = 'bb-menu'; menu.dir = dirAttr();
    const lbl = { m1: ['דקה', '1 Minute'], m5: ['5 דקות', '5 Minute'], m15: ['15 דקות', '15 Minute'], h: ['שעה', 'Hourly'], h4: ['4 שעות', '4 Hourly'], d: ['יומי', 'Daily'], w: ['שבועי', 'Weekly'], m: ['חודשי', 'Monthly'], y: ['שנתי', 'Yearly'] };
    const paint = () => {
      menu.innerHTML = '<h5>' + t('timeframe') + '</h5><div class="bb-chips">' + tfs.map((k) => '<button type="button" class="bb-chip' + (sel.tf === k ? ' on' : '') + '" data-tf="' + k + '">' + lbl[k][lang === 'he' ? 0 : 1] + '</button>').join('') + '</div>' +
        '<h5>' + t('content') + '</h5><div class="bb-chips">' + [['perf', 'cPerf'], ['price', 'cPrice'], ['cap', 'cCap'], ['vol', 'cVol']].map(([k, l]) => '<button type="button" class="bb-chip' + (sel.c === k ? ' on' : '') + '" data-c="' + k + '">' + t(l) + '</button>').join('') + '</div>' +
        '<button type="button" class="bb-btn pri" style="width:100%">' + t('createView') + '</button>';
    };
    paint();
    menu.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-tf]'), c = ev.target.closest('[data-c]');
      if (a) { sel.tf = a.dataset.tf; paint(); return; }
      if (c) { sel.c = c.dataset.c; paint(); return; }
      if (ev.target.closest('.pri')) {
        let i = S.views.findIndex((v) => v.tf === sel.tf && v.c === sel.c);
        if (i < 0) { S.views.push({ tf: sel.tf, c: sel.c }); i = S.views.length - 1; saveViews(); }
        S.vi = i; saveState(); closeMenu(); reload({ quiet: true });
      }
    });
    document.body.append(menu);
    const r = e.currentTarget.getBoundingClientRect();
    menu.style.top = (r.bottom + 6) + 'px'; menu.style.left = Math.min(window.innerWidth - menu.offsetWidth - 8, r.left) + 'px';
  });

  // ---------------------------------------------------------------- left panels
  const left = $('#bb-left');
  function closeLeft() { left.hidden = true; S.leftKind = null; if (S.pick) { S.pick = null; syncWatchView(); } $$('.bb-side button[data-tool="filter"],.bb-side button[data-tool="watch"],.bb-side button[data-tool="settings"],.bb-side button[data-tool="help"]').forEach((b) => b.classList.remove('on')); }
  function openLeft(kind, tab) {
    S.leftKind = kind; S.leftTab = tab;
    $$('.bb-side button[data-tool="filter"],.bb-side button[data-tool="watch"],.bb-side button[data-tool="settings"],.bb-side button[data-tool="help"]').forEach((b) => b.classList.toggle('on', b.dataset.tool === kind));
    left.hidden = false; left.dir = dirAttr();
    if (kind === 'filter') paintFilter(tab || 'rank');
    else if (kind === 'watch') paintWatch();
    else if (kind === 'settings') paintSettings();
    else if (kind === 'help') paintHelp();
  }
  const head = (title) => '<div class="bb-ph"><h2>' + esc(title) + '</h2><button type="button" class="bb-x" data-close>✕</button></div>';
  left.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeLeft(); });

  function applyFilter(f) {
    S.filter = f; S.popped.clear(); bubbles.clear();
    $$('.bb-side button[data-tool="trend"]').forEach((b) => b.classList.toggle('on', f.type === 'trend'));
    paintRange(); saveState(); reload();
  }
  function paintFilter(tab) {
    S.leftTab = tab;
    const crypto = S.mode === 'crypto';
    const tabs = crypto ? [['rank', 'ranking'], ['watch', 'myWatch'], ['eco', 'eco'], ['narr', 'narr']] : [['rank', 'ranking'], ['watch', 'myWatch'], ['sec', 'sectors'], ['ind', 'industries']];
    let body = '';
    const f = S.filter;
    if (tab === 'rank') {
      const n = crypto ? 12 : Math.max(1, Math.min(10, Math.ceil(((S.stocks && S.stocks.rows.length) || 100) / 100)));
      body = '<div class="bb-chips">' + Array.from({ length: n }, (_, i) => '<button type="button" class="bb-chip' + (f.type === 'rank' && (f.range || 0) === i ? ' on' : '') + '" data-range="' + i + '">' + (i * 100 + 1) + ' - ' + (i * 100 + 100) + '</button>').join('') + '</div>';
    } else if (tab === 'watch') {
      body = '<div class="bb-chips">' + modeLists().map((L) => '<button type="button" class="bb-chip' + (f.type === 'watch' && f.id === L.id ? ' on' : '') + '" data-watch="' + esc(L.id) + '">' + esc(listName(L)) + ' (' + L.items.length + ')</button>').join('') +
        '<button type="button" class="bb-chip" data-newlist>＋ ' + t('create') + '</button></div>';
    } else if (tab === 'eco' || tab === 'narr') {
      const L = tab === 'eco' ? ECOS : NARR;
      body = '<div class="bb-chips"><button type="button" class="bb-chip wide' + (f.type === 'compare' && f.set === tab ? ' on' : '') + '" data-compare="' + tab + '">' + t('compareAll') + '</button>' +
        L.map(([id, nm]) => '<button type="button" class="bb-chip' + (f.type === 'cat' && f.id === id ? ' on' : '') + '" data-cat="' + id + '" data-name="' + esc(nm) + '">' + esc(nm) + '</button>').join('') + '</div>';
    } else if (tab === 'ind') {
      const cnt = {};
      ((S.stocks && S.stocks.rows) || []).forEach((r) => { if (r.ind) cnt[r.ind] = (cnt[r.ind] || 0) + 1; });
      const inds = Object.keys(cnt).filter((k) => cnt[k] >= 3).sort((a, b) => cnt[b] - cnt[a]);
      body = '<div class="bb-chips"><button type="button" class="bb-chip wide' + (f.type === 'compare' && f.set === 'ind' ? ' on' : '') + '" data-compare="ind">' + t('compareAll') + '</button>' +
        inds.map((s0) => '<button type="button" class="bb-chip' + (f.type === 'industry' && f.id === s0 ? ' on' : '') + '" data-industry="' + esc(s0) + '">' + esc(s0) + ' (' + cnt[s0] + ')</button>').join('') + '</div>';
    } else if (tab === 'sec') {
      const secs = Array.from(new Set(((S.stocks && S.stocks.rows) || []).map((r) => r.sec).filter(Boolean))).sort();
      body = '<div class="bb-chips"><button type="button" class="bb-chip wide' + (f.type === 'compare' ? ' on' : '') + '" data-compare="sec">' + t('compareAll') + '</button>' +
        secs.map((s) => '<button type="button" class="bb-chip' + (f.type === 'sector' && f.id === s ? ' on' : '') + '" data-sector="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>';
    }
    left.innerHTML = head(t('filter')) + '<div class="bb-tabs">' + tabs.map(([k, l]) => '<button type="button" data-tab="' + k + '" class="' + (k === tab ? 'on' : '') + '">' + t(l) + '</button>').join('') + '</div>' + body;
  }
  left.addEventListener('click', (e) => {
    if (S.leftKind !== 'filter') return;
    const g = (a) => e.target.closest('[' + a + ']');
    let b;
    if ((b = g('data-tab'))) paintFilter(b.dataset.tab);
    else if ((b = g('data-range'))) { applyFilter({ type: 'rank', range: +b.dataset.range }); paintFilter('rank'); }
    else if ((b = g('data-watch'))) { applyFilter({ type: 'watch', id: b.dataset.watch }); paintFilter('watch'); }
    else if (g('data-newlist')) { S.pick = null; openLeft('watch'); setTimeout(() => { const i = $('#bb-newname'); if (i) i.focus(); }, 30); }
    else if ((b = g('data-compare'))) { applyFilter({ type: 'compare', set: b.dataset.compare }); paintFilter(S.leftTab); }
    else if ((b = g('data-cat'))) { applyFilter({ type: 'cat', id: b.dataset.cat, name: b.dataset.name }); paintFilter(S.leftTab); }
    else if ((b = g('data-sector'))) { applyFilter({ type: 'sector', id: b.dataset.sector, name: b.dataset.sector }); paintFilter('sec'); }
    else if ((b = g('data-industry'))) { applyFilter({ type: 'industry', id: b.dataset.industry, name: b.dataset.industry }); paintFilter('ind'); }
  });
  function openGroup(it) {
    if (it.sector) applyFilter({ type: 'sector', id: it.id, name: it.id });
    else if (it.industry) applyFilter({ type: 'industry', id: it.id, name: it.id });
    else applyFilter({ type: 'cat', id: it.id, name: it.name });
  }

  // watchlists
  function wlAvg(L) {
    const v = L.items.map((k) => { const it = S.items.find((x) => x.k === k) || (S.wlCache || {})[k]; return it ? it.ch[view().tf] : null; }).filter(fin);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN;
  }
  async function warmWatch() {
    const ids = Array.from(new Set(S.watch.lists.flatMap((L) => L.items).filter((k) => k.startsWith('c:')).map((k) => k.slice(2)))).slice(0, 250);
    S.wlCache = S.wlCache || {};
    try {
      if (ids.length) (await getJSON(MK('&per_page=250&page=1&ids=' + encodeURIComponent(ids.join(','))), 120000)).forEach((c) => { const it = cgItem(c); linkBinance(it); refreshLive(it); S.wlCache[it.k] = it; });
    } catch (_) { /* ignore */ }
    try { if (!S.stocks) S.stocks = await siteData('stocks.json'); (S.stocks.rows || []).forEach((r) => { S.wlCache['s:' + r.s] = { k: 's:' + r.s, sym: r.s, img: 'https://financialmodelingprep.com/image-stock/' + r.s + '.png', ch: Object.assign({}, r.c) }; }); } catch (_) { /* ignore */ }
  }
  function paintWatch() {
    if (S.pick) return paintPicker();
    const kind = S.mode === 'stocks' ? 's' : 'c';
    let html = head(t('watchlists') + ' · ' + (kind === 's' ? t('stockNews') : t('cryptoNews'))) +
      '<div class="bb-card"><div style="display:flex;gap:8px"><input class="bb-in" id="bb-newname" placeholder="' + t('createNew') + '"><button type="button" class="bb-btn pri" data-mk>＋</button></div>' +
      '<p class="muted" style="font-size:12px;margin:8px 0 0">' + (kind === 's' ? t('newStockList') : t('newCryptoList')) + '</p></div>';
    modeLists().forEach((L) => {
      const a = wlAvg(L), logos = L.items.slice(0, 8).map((k) => { const it = (S.wlCache || {})[k] || S.items.find((x) => x.k === k); return it && it.img ? '<img src="' + esc(it.img) + '" alt="" loading="lazy" onerror="this.remove()">' : ''; }).join('');
      html += '<div class="bb-card" data-l="' + esc(L.id) + '"><h3><span class="nm">' + esc(listName(L)) + ' <small class="muted">(' + L.items.length + ')</small></span><span class="acts"><button type="button" title="' + t('addAssets') + '" data-pick>＋</button><button type="button" title="' + t('rename') + '" data-ren>✎</button><button type="button" title="' + t('open') + '" data-open>⤢</button>' +
        (!L.fav && L.id !== 'fav' ? '<button type="button" title="' + t('del') + '" data-del>🗑</button>' : '') + '</span></h3>' +
        '<div class="row"><span class="' + cls(a) + '">' + (fin(a) ? pct(a) + ' · ' + TF[view().tf].l : '') + '</span><span class="logos">' + logos + (L.items.length > 8 ? ' <small class="muted">(+' + (L.items.length - 8) + ')</small>' : '') + '</span></div>' +
        (!L.items.length ? '<button type="button" class="bb-btn" data-pick style="width:100%;margin-top:10px">＋ ' + t('addAssets') + '</button>' : '') + '</div>';
    });
    left.innerHTML = html;
  }
  // asset picker: coins (top 250 by market cap, and a search over all of CoinGecko) or stocks (all 1-1000), largest first
  async function pickerPool(q) {
    if (S.pick.kind === 's') {
      if (!S.stocks) S.stocks = await siteData('stocks.json');
      const ql = q.toLowerCase();
      return (S.stocks.rows || []).filter((r) => !ql || r.s.toLowerCase().startsWith(ql) || (r.n || '').toLowerCase().includes(ql)).slice(0, ql ? 60 : 1000).map(stockFromRow);
    }
    const top = (await getJSON(MK('&per_page=250&page=1'), 120000).catch(() => [])).map(cgItem).filter((it) => !flat(it));
    top.forEach(refreshLive);
    if (!q) return top;
    const ql = q.toLowerCase();
    const loc = top.filter((it) => it.sym.toLowerCase().startsWith(ql) || it.name.toLowerCase().includes(ql));
    let rem = [];
    try {
      const j = await getJSON(CG + '/search?query=' + encodeURIComponent(q), 300000);
      rem = (j.coins || []).slice(0, 25).filter((c) => !loc.some((x) => x.id === c.id)).map((c) => ({ k: 'c:' + c.id, type: 'c', id: c.id, sym: String(c.symbol).toUpperCase(), name: c.name, img: c.large || c.thumb, rank: c.market_cap_rank, ch: {}, ch0: {} }));
    } catch (_) { rem = []; }
    return loc.concat(rem);
  }
  async function paintPicker() {
    const L = S.watch.lists.find((x) => x.id === S.pick.id);
    if (!L) { S.pick = null; return paintWatch(); }
    if (!left.querySelector('.bb-pick')) {
      left.innerHTML = '<div class="bb-pick"><div class="bb-ph"><h2><button type="button" class="bb-back" data-pback>‹</button> ' + esc(listName(L)) + '</h2><button type="button" class="bb-x" data-close>✕</button></div>' +
        '<input class="bb-in" id="bb-pq" placeholder="' + (S.pick.kind === 's' ? t('pickStock') : t('pickCoin')) + '" autocomplete="off"><p class="muted bb-pn" style="font-size:12px;margin:8px 2px"></p><div class="bb-plist"><p class="bb-empty">' + t('loading') + '</p></div></div>';
      const inp = left.querySelector('#bb-pq'); inp.value = S.pick.q || ''; inp.focus();
      inp.addEventListener('input', () => { clearTimeout(S.pickT); S.pickT = setTimeout(() => { if (S.pick) { S.pick.q = inp.value.trim(); paintPicker(); } }, 250); });
    }
    const q = S.pick.q || '', pid = S.pick.id;
    let pool = [];
    try { pool = await pickerPool(q); } catch (_) { pool = []; }
    if (!S.pick || S.pick.id !== pid || !left.querySelector('.bb-pick')) return;
    S.pick.pool = pool;
    left.querySelector('.bb-pn').textContent = L.items.length + ' ' + t('inList') + (q ? '' : ' · ' + (S.pick.kind === 's' ? t('allStocks') : t('topCoins')));
    left.querySelector('.bb-plist').innerHTML = pool.length ? pool.map((it) => {
      const on = L.items.includes(it.k);
      return '<div class="bb-sr' + (on ? ' on' : '') + '" data-pk="' + esc(it.k) + '"><img src="' + esc(it.img || '') + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'"><div class="nm"><b>' + esc(it.name) + ' <small class="muted">' + esc(it.sym) + '</small>' + (it.rank ? '<span class="rk">#' + it.rank + '</span>' : '') + '</b><small>' + (fin(it.cap) ? t('mcap') + ' ' + big(it.cap) : '') + '</small></div>' +
        '<div class="pr">' + (fin(it.price) ? money(it.price) : '') + (fin(it.ch.d) ? '<div class="' + cls(it.ch.d) + '">' + pct(it.ch.d) + '</div>' : '') + '</div><button type="button" class="bb-add' + (on ? ' on' : '') + '">' + (on ? '✓' : '＋') + '</button></div>';
    }).join('') : '<p class="bb-empty">—</p>';
  }
  left.addEventListener('click', (e) => {
    if (S.leftKind !== 'watch') return;
    if (e.target.closest('[data-mk]')) {
      const nm = ($('#bb-newname').value || '').trim(); if (!nm) { $('#bb-newname').focus(); return; }
      const nl = { id: 'l' + Date.now().toString(36), name: nm, items: [], kind: S.mode === 'stocks' ? 's' : 'c' };
      S.watch.lists.push(nl); saveWatch(); S.pick = { id: nl.id, kind: nl.kind, q: '' }; paintPicker(); return;
    }
    if (e.target.closest('[data-pback]')) { S.pick = null; paintWatch(); syncWatchView(); return; }
    const pr = e.target.closest('[data-pk]');
    if (pr && S.pick) {
      const L0 = S.watch.lists.find((x) => x.id === S.pick.id); if (!L0) return;
      const k = pr.dataset.pk; toggleIn(L0, k);
      const it = (S.pick.pool || []).find((x) => x.k === k); if (it) { S.wlCache = S.wlCache || {}; S.wlCache[k] = it; }
      const on = L0.items.includes(k); pr.classList.toggle('on', on); const b0 = pr.querySelector('.bb-add'); b0.classList.toggle('on', on); b0.textContent = on ? '✓' : '＋';
      left.querySelector('.bb-pn').textContent = L0.items.length + ' ' + t('inList');
      return;
    }
    const card = e.target.closest('[data-l]'); if (!card) return;
    const L = S.watch.lists.find((x) => x.id === card.dataset.l); if (!L) return;
    if (e.target.closest('[data-pick]')) { S.pick = { id: L.id, kind: L.kind || (S.mode === 'stocks' ? 's' : 'c'), q: '' }; paintPicker(); return; }
    if (e.target.closest('[data-open]')) { applyFilter({ type: 'watch', id: L.id }); return; }
    if (e.target.closest('[data-del]')) {
      const b = e.target.closest('[data-del]');
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = t('sure'); return; }
      S.watch.lists = S.watch.lists.filter((x) => x !== L); saveWatch(); if (S.filter.type === 'watch' && S.filter.id === L.id) applyFilter({ type: 'rank', range: 0 }); paintWatch(); return;
    }
    if (e.target.closest('[data-ren]')) {
      const sp = card.querySelector('.nm');
      sp.innerHTML = '<input class="bb-in" value="' + esc(listName(L)) + '" style="padding:4px 8px">';
      const inp = sp.querySelector('input'); inp.focus(); inp.select();
      const done = () => { const v = inp.value.trim(); if (v) { L.name = v; saveWatch(); } paintWatch(); paintRange(); };
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') done(); });
      inp.addEventListener('blur', done);
    }
  });
  left.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'bb-newname') left.querySelector('[data-mk]').click(); });
  // after editing a list that is shown as bubbles, reload it
  function syncWatchView() { if (S.filter.type === 'watch') reload({ quiet: true }); }
  function inList(L, k) { return L.items.includes(k); }
  function toggleIn(L, k) { if (inList(L, k)) L.items = L.items.filter((x) => x !== k); else L.items.push(k); saveWatch(); }
  const starred = (k) => S.watch.lists.some((L) => L.items.includes(k));

  // settings
  function paintSettings() {
    const tg = (k) => '<button type="button" class="bb-tg' + (S.set[k] ? ' on' : '') + '" data-tg="' + k + '" aria-pressed="' + !!S.set[k] + '"></button>';
    const hid = (S.set.hidden || []);
    left.innerHTML = head(t('settings')) +
      '<div class="bb-set"><div><b>' + t('language') + '</b><small>' + t('langD') + '</small></div><button type="button" class="bb-curbtn" data-langpage><img src="https://flagcdn.com/w40/' + (lang === 'he' ? 'il' : 'gb') + '.png" alt="" width="20" height="14" style="border-radius:2px;object-fit:cover"> ' + (lang === 'he' ? 'עברית' : 'English') + ' ›</button></div>' +
      '<div class="bb-set"><div><b>' + t('currency') + '</b><small>' + t('currencyD') + '</small></div><button type="button" class="bb-curbtn" data-curpage>' + curIcon(S.set.cur) + ' ' + S.set.cur.toUpperCase() + ' ›</button></div>' +
      '<div class="bb-set"><div><b>' + t('tickerS') + '</b><small>' + t('tickerD') + '</small></div>' + tg('ticker') + '</div>' +
      '<div class="bb-set"><div><b>' + t('hlS') + '</b><small>' + t('hlD') + '</small></div>' + tg('hl') + '</div>' +
      '<div class="bb-set"><div><b>' + t('logoS') + '</b><small>' + t('logoD') + '</small></div>' + tg('logos') + '</div>' +
      '<div class="bb-set"><div><b>' + t('hiddenS') + '</b><small>' + t('hiddenD2') + (hid.length ? ' · ' + hid.length : '') + '</small></div><button type="button" class="bb-curbtn" data-hidpage>' + t('edit') + ' ›</button></div>' +
      '<div class="bb-set"><div><b>' + t('discS') + '</b><small>' + t('discD') + '</small></div><button type="button" class="bb-btn" data-help>' + t('view') + '</button></div>' +
      '<div class="bb-set"><div><b>' + t('resetS') + '</b><small>' + t('resetD') + '</small></div><button type="button" class="bb-btn danger" data-reset>' + t('resetS') + '</button></div>' +
      '<p class="muted" style="font-size:12px;margin-top:14px">' + t('disclaimer') + '</p>';
  }
  function paintCurrency() {
    left.innerHTML = '<div class="bb-ph"><h2><button type="button" class="bb-back" data-back>‹</button> ' + t('currency') + '</h2><button type="button" class="bb-x" data-close>✕</button></div>' +
      '<div class="bb-curgrid">' + Object.keys(CUR).map((c) => '<button type="button" class="bb-cur' + (S.set.cur === c ? ' on' : '') + '" data-cur="' + c + '">' + curIcon(c) + '<b>' + c.toUpperCase() + '</b></button>').join('') + '</div>' +
      '<p class="muted" style="font-size:12px;margin-top:12px">' + t('currencyD') + ' · CoinGecko</p>';
  }
  left.addEventListener('click', async (e) => {
    if (S.leftKind !== 'settings') return;
    if (e.target.closest('[data-curpage]')) { paintCurrency(); return; }
    if (e.target.closest('[data-back]')) { paintSettings(); return; }
    if (e.target.closest('[data-langpage]')) { paintLangPage(); return; }
    if (e.target.closest('[data-help]')) { openLeft('help'); return; }
    const lb = e.target.closest('[data-lang]');
    if (lb) { lang = lb.dataset.lang; ls.set('btc-charts-lang', lang); paintTexts(); paintRange(); paintTicker(); left.dir = dirAttr(); paintLangPage(); bubbles.forEach((x) => { x.key = ''; }); if (S.list) paintList(); return; }
    if (e.target.closest('[data-hidpage]')) { S.hidQ = ''; paintHidden(); return; }
    const hb = e.target.closest('[data-hid]');
    if (hb) {
      const k = hb.dataset.hid, set0 = new Set(S.set.hidden || []);
      if (set0.has(k)) set0.delete(k); else set0.add(k);
      S.set.hidden = Array.from(set0); saveSet(); syncBubbles(); if (S.list) paintList();
      hb.classList.toggle('on', set0.has(k)); hb.textContent = set0.has(k) ? '⊖' : '⊕';
      return;
    }
    const cb = e.target.closest('[data-cur]');
    if (cb) {
      S.set.cur = cb.dataset.cur; saveSet(); await loadFx();
      bubbles.forEach((b) => { b.key = ''; }); if (S.list) paintList(); if (S.cur && !modal.hidden) { paintTiles(); paintStats(); }
      paintCurrency(); return;
    }
    const b = e.target.closest('[data-tg]');
    if (b) { const k = b.dataset.tg; S.set[k] = !S.set[k]; saveSet(); applySettings(); paintSettings(); return; }
    const u = e.target.closest('[data-unhide]');
    if (u) { S.set.hidden = S.set.hidden.filter((k) => k !== u.dataset.unhide); saveSet(); paintSettings(); syncBubbles(); if (S.list) paintList(); return; }
    const r = e.target.closest('[data-reset]');
    if (r) {
      if (!r.dataset.sure) { r.dataset.sure = '1'; r.textContent = t('sure'); return; }
      ['bub-settings-v1', 'bub-views-v1', 'bub-watch-v1', 'bub-state-v1'].forEach((k) => { try { localStorage.removeItem(k); } catch (_) { /* ignore */ } });
      location.href = 'bubbles.html';
    }
  });
  left.addEventListener('change', async (e) => {
    const s = e.target.closest('[data-sel]'); if (!s) return;
    if (s.dataset.sel === 'lang') { lang = s.value; ls.set('btc-charts-lang', lang); paintTexts(); paintRange(); openLeft('settings'); }
    if (s.dataset.sel === 'cur') { S.set.cur = s.value; saveSet(); await loadFx(); bubbles.forEach((b) => { b.key = ''; }); if (S.list) paintList(); }
  });
  // settings sub-pages, as on the original: language (flags) and hidden tokens (search + list)
  function subHead(title) { return '<div class="bb-ph"><h2><button type="button" class="bb-back" data-back>‹</button> ' + esc(title) + '</h2><button type="button" class="bb-x" data-close>✕</button></div>'; }
  function paintLangPage() {
    left.innerHTML = subHead(t('language')) + '<div class="bb-curgrid" style="grid-template-columns:repeat(2,1fr)">' +
      [['he', 'il', 'עברית'], ['en', 'gb', 'English']].map(([k, f, n]) => '<button type="button" class="bb-cur' + (lang === k ? ' on' : '') + '" data-lang="' + k + '"><img src="https://flagcdn.com/w40/' + f + '.png" alt="" width="22" height="15" style="border-radius:2px;object-fit:cover"><b>' + n + '</b></button>').join('') + '</div>' +
      '<p class="muted" style="font-size:12px;margin-top:12px">' + t('langNote') + '</p>';
  }
  function paintHidden() {
    const hid = new Set(S.set.hidden || []), q = (S.hidQ || '').toLowerCase();
    const pool = S.items.filter((it) => it.type !== 'g').concat(Object.values(S.wlCache || {}).filter((x) => x.name && !S.items.some((y) => y.k === x.k)));
    hid.forEach((k) => { if (!pool.some((x) => x.k === k)) pool.unshift({ k, sym: k.slice(2).toUpperCase(), name: k.slice(2), ch: {} }); });
    const rows = pool.filter((it) => !q || it.sym.toLowerCase().includes(q) || String(it.name).toLowerCase().includes(q)).sort((a, b) => (hid.has(b.k) - hid.has(a.k)) || ((a.rank || 1e9) - (b.rank || 1e9)));
    if (!left.querySelector('.bb-hidp')) {
      left.innerHTML = '<div class="bb-hidp">' + subHead(t('hiddenS')) + '<input class="bb-in" id="bb-hq" placeholder="' + t('searchPh') + '" autocomplete="off"><div class="bb-hl" style="margin-top:8px"></div></div>';
      const inp = left.querySelector('#bb-hq'); inp.value = S.hidQ || '';
      inp.addEventListener('input', () => { S.hidQ = inp.value.trim(); paintHidden(); });
    }
    left.querySelector('.bb-hl').innerHTML = rows.slice(0, 300).map((it) => '<div class="bb-sr"><img src="' + esc(it.img || '') + '" alt="" onerror="this.style.visibility=\'hidden\'"><div class="nm"><b>' + esc(it.name) + ' <small class="muted">' + esc(it.sym) + '</small></b></div><div class="pr ' + cls(it.ch.d) + '">' + pct(it.ch.d) + '</div><button type="button" class="bb-add' + (hid.has(it.k) ? ' on' : '') + '" data-hid="' + esc(it.k) + '">' + (hid.has(it.k) ? '⊖' : '⊕') + '</button></div>').join('');
  }
  async function loadFx() {
    if (S.set.cur === 'usd' || S.fx[S.set.cur]) return;
    try { const j = await getJSON(CG + '/simple/price?ids=usd-coin&vs_currencies=' + Object.keys(CUR).filter((c) => c !== 'usd').join(','), 600000); Object.assign(S.fx, j['usd-coin'] || {}); } catch (_) { /* keep USD */ }
    if (!S.fx[S.set.cur]) { S.set.cur = 'usd'; saveSet(); }
  }
  function applySettings() {
    document.body.classList.toggle('no-ticker', !S.set.ticker);
    bubbles.forEach((b) => { b.key = ''; });
    resize();
  }
  function paintHelp() {
    left.innerHTML = head(t('help')) + '<div class="bb-card"><h3 style="font-size:15px">' + t('helpTitle') + '</h3><div class="bb-about">' + esc(t('helpBody')) + '</div></div>' +
      '<div class="bb-card"><h3 style="font-size:15px">' + t('sources') + '</h3><div class="bb-about">' + esc(t('sourcesBody')) + '</div></div><p class="muted" style="font-size:12px">' + t('disclaimer') + '</p>';
  }

  // sidebar
  $('.bb-side').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const k = b.dataset.tool;
    if (k === 'filter' || k === 'settings' || k === 'help') { if (S.leftKind === k) closeLeft(); else openLeft(k); }
    else if (k === 'watch') { if (S.leftKind === 'watch') closeLeft(); else { S.pick = null; openLeft('watch'); warmWatch().then(() => { if (S.leftKind === 'watch') paintWatch(); }); } }
    else if (k === 'news') toggleNews();
    else if (k === 'list') { S.list = !S.list; b.classList.toggle('on', S.list); $('#bb-list').hidden = !S.list; cv.style.visibility = S.list ? 'hidden' : ''; if (S.list) paintList(); }
    else if (k === 'trend') { if (S.filter.type === 'trend') applyFilter({ type: 'rank', range: 0 }); else applyFilter({ type: 'trend' }); }
    else if (k === 'pop') { S.pop = !S.pop; b.classList.toggle('on', S.pop); $('#bb-main').classList.toggle('pop', S.pop); paintNote(); }
    else if (k === 'refresh') { cache.clear(); S.popped.clear(); S.bnWin = {}; bubbles.clear(); reload({ force: true }); loadNews(true); b.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 600 }); }
  });

  // ---------------------------------------------------------------- list view
  function paintList() {
    const tf = view().tf, rows = visibleItems().slice();
    const k = S.sort.k, dir = S.sort.asc ? 1 : -1;
    const val = (it) => ({ rank: it.rank || 1e9, name: it.name, price: it.price, cap: it.cap, vol: it.vol, perf: it.ch[tf] }[k]);
    rows.sort((a, b) => { const x = val(a), y = val(b); if (typeof x === 'string') return x.localeCompare(y) * dir; return ((fin(x) ? x : -1e18) - (fin(y) ? y : -1e18)) * dir; });
    const th = (key, txt) => '<th data-sort="' + key + '" class="' + (k === key ? 'sorted' + (S.sort.asc ? ' asc' : '') : '') + '">' + txt + '</th>';
    const stocks = S.mode === 'stocks';
    const spark = (arr, up) => { if (!arr || arr.length < 2) return ''; const lo = Math.min(...arr), hi = Math.max(...arr), kk = hi - lo || 1; const step = Math.max(1, Math.floor(arr.length / 60)); const s = arr.filter((_, i) => i % step === 0); return '<svg class="bb-spark" viewBox="0 0 90 26" preserveAspectRatio="none"><polyline fill="none" stroke="' + (up ? '#22c55e' : '#ef4444') + '" stroke-width="1.4" points="' + s.map((v, i) => (i / (s.length - 1) * 90).toFixed(1) + ',' + (24 - (v - lo) / kk * 22).toFixed(1)).join(' ') + '"/></svg>'; };
    $('#bb-list').innerHTML = '<table><thead><tr>' + th('rank', t('rank')) + '<th></th>' + th('name', stocks ? t('stock') : t('coin')) + th('price', t('price')) + th('cap', t('mcap')) + th('vol', stocks ? t('volDay') : t('vol24')) + th('perf', t('perf') + ' ' + TF[tf].l) + (stocks ? '' : '<th>' + t('week') + '</th>') + '<th>' + (stocks ? t('sector') : t('tradeOn')) + '</th></tr></thead><tbody>' +
      rows.map((it) => '<tr data-k="' + esc(it.k) + '"><td>' + (it.rank ? it.rank + '.' : '') + '</td><td>' + (it.type !== 'g' ? '<button type="button" class="star' + (starred(it.k) ? ' on' : '') + '" data-star>' + (starred(it.k) ? '★' : '☆') + '</button>' : '') + '</td>' +
        '<td><span class="coin" data-open><img src="' + esc(it.img || '') + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' + esc(it.name) + ' <small class="muted">' + esc(it.type === 'g' ? '' : it.sym) + '</small></span></td>' +
        '<td class="' + cls(it.ch[tf]) + '">' + (it.type === 'g' ? '' : money(it.price)) + '</td><td>' + big(it.cap) + '</td><td>' + big(it.vol) + '</td><td class="' + cls(it.ch[tf]) + '">' + pct(it.ch[tf]) + '</td>' +
        (stocks ? '' : '<td>' + spark(it.spark, (it.ch.w || 0) >= 0) + '</td>') +
        '<td>' + (stocks ? esc(it.sec || '') : tradeLinks(it)) + '</td></tr>').join('') + '</tbody></table>';
  }
  function tradeLinks(it) {
    if (it.type !== 'c') return '';
    const s = it.sym, out = [];
    if (it.bn) out.push('<a href="https://www.binance.com/en/trade/' + encodeURIComponent(s) + '_USDT" target="_blank" rel="noopener">Binance</a>');
    out.push('<a href="https://www.bybit.com/en/trade/spot/' + encodeURIComponent(s) + '/USDT" target="_blank" rel="noopener">Bybit</a>');
    out.push('<a href="https://www.okx.com/trade-spot/' + encodeURIComponent(s.toLowerCase()) + '-usdt" target="_blank" rel="noopener">OKX</a>');
    return '<span class="bb-trade">' + out.join('') + '</span>';
  }
  $('#bb-list').addEventListener('click', (e) => {
    const th = e.target.closest('[data-sort]');
    if (th) { const k = th.dataset.sort; if (S.sort.k === k) S.sort.asc = !S.sort.asc; else { S.sort.k = k; S.sort.asc = k === 'rank' || k === 'name'; } paintList(); return; }
    const tr = e.target.closest('tr[data-k]'); if (!tr) return;
    const it = S.items.find((x) => x.k === tr.dataset.k); if (!it) return;
    if (e.target.closest('[data-star]')) { toggleIn(modeLists().find((L) => L.fav) || modeLists()[0], it.k); paintList(); return; }
    if (e.target.closest('[data-open]')) { if (it.type === 'g') openGroup(it); else openAsset(it); }
  });

  // ---------------------------------------------------------------- news
  async function loadNews(force) {
    if (S.news && !force && Date.now() - S.newsT < 300000) return S.news;
    try { S.news = await siteData('news.json'); S.newsT = Date.now(); } catch (_) { S.news = S.news || { crypto: [], stocks: [] }; }
    paintTicker();
    if (!$('#bb-right').hidden && !S.rightAsset) openNews(S.newsTab);
    return S.news;
  }
  function allNews() { const N = S.news || {}; return (N.crypto || []).map((x) => Object.assign({ kind: 'c' }, x)).concat((N.stocks || []).map((x) => Object.assign({ kind: 's' }, x))).sort((a, b) => b.ts - a.ts); }
  function paintTicker() {
    const items = allNews().slice(0, 40);
    const tr = $('.bb-ticker-track');
    if (!items.length) { tr.innerHTML = ''; return; }
    tr.innerHTML = items.map((n) => '<a href="' + esc(heLink(n.u)) + '" target="_blank" rel="noopener" dir="' + (heN(n) ? 'rtl' : 'ltr') + '"' + (heN(n) ? ' title="' + esc(n.t) + '"' : '') + '><span>' + esc(n.src) + '</span>' + esc(nT(n)) + '</a>').join('');
    tr.style.animationDuration = Math.max(90, items.length * 9) + 's';
  }
  // which loaded assets does a headline mention (symbols of 3+ letters, or the name)
  function related(n) {
    const txt = ' ' + n.t + ' ', out = [];
    const pool = S.items.filter((it) => it.type !== 'g').concat(Object.values(S.wlCache || {}).filter((x) => x.name));
    for (const it of pool) {
      if (out.length >= 3 || out.some((o) => o.k === it.k)) continue;
      const nm = String(it.name || '').split(/[ .(,]/)[0].replace(/[^A-Za-z0-9]/g, ''), sy = it.sym.replace(/[^A-Z0-9]/gi, '');
      const re1 = sy.length >= 3 ? new RegExp('[^A-Za-z$]\\$?' + sy + '[^A-Za-z]') : null;
      const re2 = nm.length >= 4 ? new RegExp('\\b' + nm + '\\b', 'i') : null;
      if ((re1 && re1.test(txt)) || (re2 && re2.test(txt))) out.push(it);
    }
    return out;
  }
  // headlines in simple Hebrew (th / xh from scripts/fetch_bubbles.py) when the page is in Hebrew; the English original stays in the tooltip
  const heN = (n) => lang === 'he' && n.th;
  // in Hebrew the article opens through Google Translate (the whole page in Hebrew); the original stays one click away
  function heLink(u) {
    if (lang !== 'he') return u;
    try {
      const x = new URL(u);
      return 'https://' + x.hostname.replace(/-/g, '--').replace(/\./g, '-') + '.translate.goog' + x.pathname + (x.search ? x.search + '&' : '?') + '_x_tr_sl=en&_x_tr_tl=iw&_x_tr_hl=iw&_x_tr_pto=wapp' + x.hash;
    } catch (_) { return u; }
  }
  const nT = (n) => (heN(n) ? n.th : n.t);
  const nX = (n) => (heN(n) ? n.xh || '' : n.x || '');
  function miniSpark(arr, up) {
    if (!arr || arr.length < 2) return '';
    const st = Math.max(1, Math.floor(arr.length / 40)), a = arr.filter((_, i) => i % st === 0), lo = Math.min(...a), hi = Math.max(...a), k = hi - lo || 1;
    return '<svg width="56" height="20" viewBox="0 0 56 20"><polyline fill="none" stroke="' + (up ? '#22c55e' : '#ef4444') + '" stroke-width="1.4" points="' + a.map((v, i) => (i / (a.length - 1) * 56).toFixed(1) + ',' + (18 - (v - lo) / k * 16).toFixed(1)).join(' ') + '"/></svg>';
  }
  function newsCard(n) {
    const rel = related(n), he = heN(n);
    return '<div class="bb-ni" dir="' + (he ? 'rtl' : 'ltr') + '"><div class="hd"><b>' + esc(n.src) + '</b><span>' + ago(n.ts) + '</span></div>' +
      '<a class="t" href="' + esc(heLink(n.u)) + '" target="_blank" rel="noopener"' + (he ? ' title="' + esc(n.t) + '"' : '') + '>' + esc(nT(n)) + '</a>' + (nX(n) ? '<p>' + esc(nX(n)) + '</p>' : '') +
      (lang === 'he' ? '<div class="bb-nl"><a href="' + esc(heLink(n.u)) + '" target="_blank" rel="noopener">קרא את הכתבה בעברית (תרגום Google) ↗</a> · <a href="' + esc(n.u) + '" target="_blank" rel="noopener">המקור באנגלית</a></div>' : '') +
      (n.img ? '<a href="' + esc(heLink(n.u)) + '" target="_blank" rel="noopener"><img src="' + esc(n.img) + '" alt="" loading="lazy" onerror="this.remove()"></a>' : '') +
      (rel.length ? '<div class="bb-rel">' + rel.map((it) => '<button type="button" data-asset="' + esc(it.k) + '"><img src="' + esc(it.img || '') + '" alt="" onerror="this.remove()"><span><b>' + esc(it.name) + '</b><br><small class="muted">' + esc(it.sym) + '</small> <span class="' + cls(it.ch.d) + '">' + money(it.price) + ' ' + pct(it.ch.d) + '</span></span>' + miniSpark(it.spark, (it.ch.w || it.ch.d || 0) >= 0) + '</button>').join('') + '</div>' : '') + '</div>';
  }
  const right = $('#bb-right');
  function toggleNews() { if (!right.hidden) { right.hidden = true; $('.bb-side [data-tool="news"]').classList.remove('on'); } else openNews(S.newsTab || (S.mode === 'stocks' ? 's' : 'c')); }
  async function openNews(tab) {
    S.newsTab = tab || 'c';
    right.hidden = false; right.dir = dirAttr();
    $('.bb-side [data-tool="news"]').classList.add('on');
    if (!S.news) { right.innerHTML = '<div class="bb-news">' + head(t('newsroom')) + '<p class="muted">' + t('loading') + '</p></div>'; await loadNews(); }
    let list = allNews();
    if (S.newsTab === 'c') list = list.filter((n) => n.kind === 'c');
    else if (S.newsTab === 's') list = list.filter((n) => n.kind === 's');
    else if (S.newsTab === 'w') { const keys = new Set(S.watch.lists.flatMap((L) => L.items)); list = list.filter((n) => related(n).some((it) => keys.has(it.k))); }
    right.innerHTML = '<div class="bb-news"><div class="bb-ph"><h2>' + t('newsroom') + '</h2><button type="button" class="bb-x" data-close>✕</button>' +
      '<div class="bb-tabs">' + [['c', 'cryptoNews'], ['s', 'stockNews'], ['a', 'allNews'], ['w', 'watchNews']].map(([k, l]) => '<button type="button" data-ntab="' + k + '" class="' + (S.newsTab === k ? 'on' : '') + '">' + t(l) + '</button>').join('') + '</div></div>' +
      (list.length ? list.slice(0, 60).map(newsCard).join('') : '<p class="bb-empty">' + t('noNews') + '</p>') + '</div>';
  }
  right.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { right.hidden = true; $('.bb-side [data-tool="news"]').classList.remove('on'); return; }
    const tb = e.target.closest('[data-ntab]'); if (tb) { openNews(tb.dataset.ntab); return; }
    const a = e.target.closest('[data-asset]'); if (a) { const it = S.items.find((x) => x.k === a.dataset.asset) || (S.wlCache || {})[a.dataset.asset]; if (it) openAsset(it); }
  });

  // ---------------------------------------------------------------- search
  let sbox = null, sT = null;
  function closeSearch() { if (sbox) { sbox.remove(); sbox = null; } }
  $('#bb-search-btn').addEventListener('click', () => {
    if (sbox) { closeSearch(); return; }
    sbox = document.createElement('div'); sbox.className = 'bb-search'; sbox.dir = dirAttr();
    sbox.innerHTML = '<div style="display:flex;gap:8px"><input class="bb-in" placeholder="' + t('searchPh') + '" autocomplete="off"><button type="button" class="bb-x" data-cl>✕</button></div><div class="res"></div>';
    $('#bb-main').append(sbox);
    const inp = sbox.querySelector('input'); inp.focus();
    inp.addEventListener('input', () => { clearTimeout(sT); sT = setTimeout(() => runSearch(inp.value.trim()), 250); });
    sbox.addEventListener('click', async (e) => {
      if (e.target.closest('[data-cl]')) { closeSearch(); return; }
      const r = e.target.closest('[data-sk]'); if (!r) return;
      const k = r.dataset.sk;
      let it = S.items.find((x) => x.k === k);
      if (!it && k.startsWith('c:')) { try { const a = await getJSON(MK('&per_page=1&page=1&ids=' + encodeURIComponent(k.slice(2))), 120000); if (a[0]) { it = cgItem(a[0]); await Promise.all([loadBinanceList(), loadBybitList()]); linkBinance(it); refreshLive(it); } } catch (_) { /* ignore */ } }
      if (!it && k.startsWith('s:') && S.stocks) { const row = S.stocks.rows.find((x) => x.s === k.slice(2)); if (row) it = stockFromRow(row); }
      if (it) { closeSearch(); openAsset(it); }
    });
  });
  function stockFromRow(r) { const it = { k: 's:' + r.s, type: 's', id: r.s, sym: r.s, name: r.n || r.s, img: 'https://financialmodelingprep.com/image-stock/' + encodeURIComponent(r.s) + '.png', rank: r.r, base: r.p, price: r.p, cap: r.cap, vol: r.v, sec: r.sec, ind: r.ind, cty: r.cty, ex: r.ex, ch0: Object.assign({}, r.c), ch: {} }; refreshLive(it); return it; }
  async function runSearch(q) {
    if (!sbox) return;
    const box = sbox.querySelector('.res');
    if (q.length < 1) { box.innerHTML = ''; return; }
    const ql = q.toLowerCase();
    const row = (k, im, nm, sym, rank, sub, price, ch) => '<div class="bb-sr" data-sk="' + esc(k) + '"><img src="' + esc(im || '') + '" alt="" onerror="this.style.visibility=\'hidden\'"><div class="nm"><b>' + esc(nm) + ' <small class="muted">' + esc(sym) + '</small>' + (rank ? '<span class="rk">#' + rank + '</span>' : '') + '</b><small>' + esc(sub || '') + '</small></div><div class="pr">' + (price || '') + (fin(ch) ? '<div class="' + cls(ch) + '">' + pct(ch) + '</div>' : '') + '</div><button type="button" class="bb-btn" style="padding:4px 9px;font-size:12px">' + t('view') + '</button></div>';
    let html = '';
    const stocks = ((S.stocks && S.stocks.rows) || []).filter((r) => r.s.toLowerCase().startsWith(ql) || (r.n || '').toLowerCase().includes(ql)).slice(0, 6);
    let coins = [];
    try { const j = await getJSON(CG + '/search?query=' + encodeURIComponent(q), 300000); coins = (j.coins || []).slice(0, 8); } catch (_) { coins = S.items.filter((it) => it.type === 'c' && (it.sym.toLowerCase().startsWith(ql) || it.name.toLowerCase().includes(ql))).slice(0, 8).map((it) => ({ id: it.id, name: it.name, symbol: it.sym, market_cap_rank: it.rank, large: it.img })); }
    if (!sbox) return;
    const cRows = coins.map((c) => { const it = S.items.find((x) => x.k === 'c:' + c.id); return row('c:' + c.id, c.large || c.thumb, c.name, String(c.symbol).toUpperCase(), c.market_cap_rank, it ? t('mcap') + ' ' + big(it.cap) : '', it ? money(it.price) : '', it ? it.ch.d : NaN); });
    const sRows = stocks.map((r) => row('s:' + r.s, 'https://financialmodelingprep.com/image-stock/' + r.s + '.png', r.n, r.s, r.r, t('mcap') + ' ' + big(r.cap), money(r.p), r.c.d));
    const first = S.mode === 'stocks' ? sRows.concat(cRows) : cRows.concat(sRows);
    html += '<h4>' + t('results').toUpperCase() + '</h4>' + (first.length ? first.join('') : '<p class="muted">—</p>');
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const nw = allNews().filter((n) => re.test(n.t) || re.test(n.th || '')).slice(0, 6);
    if (nw.length) html += '<h4>' + t('news').toUpperCase() + '</h4>' + nw.map(newsCard).join('');
    box.innerHTML = html;
  }

  // ---------------------------------------------------------------- asset popup
  const modal = $('#bb-modal');
  function closeModal() { if (!modal.hidden) { modal.hidden = true; modal.innerHTML = ''; S.cur = null; const u = new URL(location.href); u.searchParams.delete('coin'); u.searchParams.delete('stock'); history.replaceState(null, '', u); } }
  modal.addEventListener('pointerdown', (e) => { if (e.target === modal) closeModal(); });
  function openAsset(it) {
    S.cur = { it, tab: 'chart', ctf: ['h', 'd', 'w', 'm', 'y'].includes(view().tf) ? view().tf : 'd', tv: false, det: null };
    const u = new URL(location.href); u.searchParams.delete('coin'); u.searchParams.delete('stock'); u.searchParams.set(it.type === 's' ? 'stock' : 'coin', it.id); history.replaceState(null, '', u);
    modal.hidden = false; modal.dir = dirAttr();
    paintModal();
    if (it.type === 'c') {
      getJSON(CG + '/coins/' + encodeURIComponent(it.id) + '?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false', 600000)
        .then((d) => { if (S.cur && S.cur.it === it) { S.cur.det = d; if (S.cur.tab !== 'chart') paintTab(); paintLinks(); } }).catch(() => { /* ignore */ });
      if (it.by && !fin(it.ch.h4)) loadWindows('h4', [it]).then(() => { refreshLive(it); if (S.cur && S.cur.it === it) paintTiles(); });
      if (it.bn && !fin(it.ch.h4)) fetch(BN + '/ticker?type=MINI&windowSize=4h&symbol=' + it.bn).then((r) => r.json()).then((x) => { if (x && x.openPrice) { (S.bnWin.h4 = S.bnWin.h4 || {})[it.bn] = { o: +x.openPrice, c: +x.lastPrice }; refreshLive(it); if (S.cur && S.cur.it === it) paintTiles(); } }).catch(() => { /* ignore */ });
    }
  }
  function paintModal() {
    const it = S.cur.it, c = it.type === 'c';
    const tabs = c ? [['chart', 'chart'], ['news', 'news'], ['markets', 'markets'], ['similar', 'similar'], ['about', 'about']] : [['chart', 'chart'], ['news', 'news'], ['similar', 'similar'], ['about', 'about']];
    modal.innerHTML = '<div class="bb-pop" role="dialog" aria-label="' + esc(it.name) + '"><div class="bb-pl">' +
      '<div class="bb-hd"><div class="t"><img src="' + esc(it.img || '') + '" alt="" onerror="this.style.display=\'none\'">' + esc(it.name) + ' <small>' + esc(it.sym) + '</small></div>' +
      '<div class="p"><span id="bb-mp">' + money(it.price) + '</span><span class="' + cls(it.ch.d) + '" id="bb-md">' + pct(it.ch.d) + '</span><span class="grow"></span>' +
      '<button type="button" data-share title="' + t('share') + '">⤴</button><button type="button" data-hide title="' + t('hide') + '">⊘</button><button type="button" data-starm class="' + (starred(it.k) ? 'on' : '') + '" title="' + t('star') + '">' + (starred(it.k) ? '★' : '☆') + '</button></div>' +
      '<div class="bb-tiles" id="bb-tiles"></div></div>' +
      '<div class="bb-tradebox" id="bb-trade"></div>' +
      '<div class="bb-stats" id="bb-stats"></div>' +
      '<div class="bb-tradebox" id="bb-links"></div>' +
      '</div><div class="bb-pr"><div class="bb-tabs">' + tabs.map(([k, l]) => '<button type="button" data-mt="' + k + '" class="' + (S.cur.tab === k ? 'on' : '') + '">' + t(l) + '</button>').join('') + '<span class="sp"></span><button type="button" class="bb-x" data-mclose style="margin:4px">✕</button></div>' +
      '<div class="bb-pbody" id="bb-pbody"></div></div></div>';
    paintTiles(); paintStats(); paintTrade(); paintLinks(); paintTab();
  }
  function paintTiles() {
    const it = S.cur.it;
    const ks = ['h', 'h4', 'd', 'w', 'm', 'y'];
    $('#bb-tiles').innerHTML = ks.map((k) => { const v = it.ch[k]; return '<div class="bb-tile ' + (fin(v) ? (v >= 0 ? 'u' : 'd') : '') + (k === S.cur.ctf ? ' cur' : '') + '" data-ct="' + k + '">' + TF[k].l + '<b>' + pct(v) + '</b></div>'; }).join('');
    $('#bb-mp').textContent = money(it.price);
    const md = $('#bb-md'); md.textContent = pct(it.ch.d); md.className = cls(it.ch.d);
  }
  function paintStats() {
    const it = S.cur.it, rows = [];
    if (it.type === 'c') {
      rows.push([t('rank'), it.rank ? '#' + it.rank : '—'], [t('mcap'), money(it.cap, 0)], [t('fdv'), money(it.fdv, 0)],
        [t('circ'), qty(it.circ, it.sym) + (fin(it.max) && it.max > 0 ? ' · ' + (it.circ / it.max * 100).toFixed(1) + '%' : '')], [t('total'), qty(it.tot, it.sym)], [t('max'), fin(it.max) ? qty(it.max, it.sym) : '∞'],
        [t('vol24'), money(it.vol, 0)], ['24H', money(it.lo) + ' – ' + money(it.hi)], [t('ath'), money(it.ath) + ' <span class="' + cls(it.athP) + '">' + pct(it.athP, 1) + '</span>'], [t('atl'), money(it.atl)]);
    } else {
      rows.push([t('rank'), it.rank ? '#' + it.rank : '—'], [t('mcap'), money(it.cap, 0)], [t('volDay'), money(it.vol, 0)], [t('sector'), esc(it.sec || '—')], [t('industry'), esc(it.ind || '—')], [t('country'), esc(it.cty || '—')], [t('exchange'), esc(it.ex || '—')]);
      const pf = (S.prof || {})[it.sym];
      if (pf && pf.web) rows.push([lang === 'he' ? 'אתר' : 'Website', '<a href="' + esc(/^https?:/.test(pf.web) ? pf.web : 'https://' + pf.web) + '" target="_blank" rel="noopener">' + esc(pf.web.replace(/^https?:\/\/(www\.)?/, '')) + '</a>']);
      if (!S.prof) siteData('stocks-profile.json').then((j) => { S.prof = j; if (S.cur && S.cur.it === it) paintStats(); }).catch(() => { S.prof = {}; });
    }
    $('#bb-stats').innerHTML = rows.map(([a, b]) => '<div><span>' + a + '</span><span>' + b + '</span></div>').join('');
  }
  function paintTrade() {
    const it = S.cur.it, box = $('#bb-trade');
    if (it.type === 'c') box.innerHTML = '<h5>' + t('tradeOn') + '</h5>' + tradeLinks(it);
    else box.innerHTML = '<h5>' + t('links') + '</h5><span class="bb-trade"><a href="https://finance.yahoo.com/quote/' + encodeURIComponent(it.sym) + '" target="_blank" rel="noopener">Yahoo Finance</a><a href="https://www.tradingview.com/symbols/' + encodeURIComponent(it.sym) + '/" target="_blank" rel="noopener">TradingView</a><a href="https://www.nasdaq.com/market-activity/stocks/' + encodeURIComponent(it.sym.toLowerCase()) + '" target="_blank" rel="noopener">Nasdaq</a></span>';
  }
  function paintLinks() {
    if (!S.cur) return;
    const it = S.cur.it, box = $('#bb-links'); if (!box) return;
    const out = [];
    if (it.type === 'c') {
      if (it.sym === 'BTC') out.push(['index.html', lang === 'he' ? '164 גרפי ביטקוין' : 'Bitcoin charts'], ['snapshot.html?a=BTC', lang === 'he' ? 'תמונת מצב BTC' : 'BTC snapshot']);
      else if (it.sym === 'ETH') out.push(['snapshot.html?a=ETH', lang === 'he' ? 'תמונת מצב ETH' : 'ETH snapshot'], ['alts.html?coin=ETH', lang === 'he' ? 'גרפי ETH' : 'ETH charts']);
      else out.push(['alts.html?coin=' + encodeURIComponent(it.sym), lang === 'he' ? 'עמוד האלטקוינים' : 'Altcoins page']);
      out.push(['https://www.coingecko.com/en/coins/' + encodeURIComponent(it.id), 'CoinGecko']);
      if (it.bn || it.by) out.push(['https://www.tradingview.com/chart/?symbol=' + (it.bn ? 'BINANCE:' + it.bn : 'BYBIT:' + it.by), 'TradingView']);
      const d = S.cur.det;
      if (d && d.links) {
        const L = d.links;
        if (L.homepage && L.homepage[0]) out.push([L.homepage[0], lang === 'he' ? 'אתר' : 'Website']);
        if (L.blockchain_site && L.blockchain_site[0]) out.push([L.blockchain_site[0], 'Explorer']);
        if (L.twitter_screen_name) out.push(['https://x.com/' + L.twitter_screen_name, 'X']);
        if (L.subreddit_url) out.push([L.subreddit_url, 'Reddit']);
        if (L.repos_url && L.repos_url.github && L.repos_url.github[0]) out.push([L.repos_url.github[0], 'GitHub']);
      }
    } else {
      out.push(['https://finance.yahoo.com/quote/' + encodeURIComponent(it.sym) + '/news', lang === 'he' ? 'חדשות ב-Yahoo' : 'Yahoo news']);
    }
    box.innerHTML = '<h5>' + t('ourCharts') + ' · ' + t('links') + '</h5><div class="bb-links">' + out.map(([u, l]) => '<a href="' + esc(u) + '"' + (u.startsWith('http') ? ' target="_blank" rel="noopener"' : '') + '>' + esc(l) + '</a>').join('') + '</div>';
  }
  modal.addEventListener('click', async (e) => {
    if (!S.cur) return;
    const it = S.cur.it;
    if (e.target.closest('[data-mclose]')) { closeModal(); return; }
    const mt = e.target.closest('[data-mt]');
    if (mt) { S.cur.tab = mt.dataset.mt; $$('[data-mt]', modal).forEach((b) => b.classList.toggle('on', b === mt)); paintTab(); return; }
    const ct = e.target.closest('[data-ct]');
    if (ct) { S.cur.ctf = ct.dataset.ct; S.cur.tab = 'chart'; $$('[data-mt]', modal).forEach((b) => b.classList.toggle('on', b.dataset.mt === 'chart')); paintTiles(); paintTab(); return; }
    const cs = e.target.closest('[data-cseg]');
    if (cs) { S.cur.ctf = cs.dataset.cseg; paintTiles(); paintTab(); return; }
    if (e.target.closest('[data-tv]')) { S.cur.tv = !S.cur.tv; paintTab(); return; }
    if (e.target.closest('[data-share]')) {
      const u = new URL(location.href); try { await navigator.clipboard.writeText(u.toString()); } catch (_) { /* ignore */ }
      const b = e.target.closest('[data-share]'); b.textContent = '✓'; b.title = t('copied'); setTimeout(() => { b.textContent = '⤴'; }, 1500); return;
    }
    if (e.target.closest('[data-hide]')) { S.set.hidden = Array.from(new Set((S.set.hidden || []).concat(it.k))); saveSet(); closeModal(); syncBubbles(); if (S.list) paintList(); return; }
    if (e.target.closest('[data-starm]')) { starMenu(e.target.closest('[data-starm]')); return; }
    const sim = e.target.closest('[data-simcat]');
    if (sim) { S.cur.simCat = sim.dataset.simcat; paintTab(); return; }
    const row = e.target.closest('[data-openk]');
    if (row) {
      const k = row.dataset.openk;
      let x = (S.cur.simItems || []).find((y) => y.k === k) || S.items.find((y) => y.k === k);
      if (!x && k.startsWith('s:') && S.stocks) { const r = S.stocks.rows.find((y) => y.s === k.slice(2)); if (r) x = stockFromRow(r); }
      if (x) openAsset(x);
      return;
    }
    const as = e.target.closest('[data-asset]'); if (as) { const x = S.items.find((y) => y.k === as.dataset.asset); if (x) openAsset(x); }
  });
  function starMenu(btn) {
    closeMenu();
    const it = S.cur.it;
    menu = document.createElement('div'); menu.className = 'bb-menu'; menu.dir = dirAttr();
    const paint = () => { menu.innerHTML = '<h5>' + t('addTo') + '</h5>' + S.watch.lists.filter((L) => !L.kind || L.kind === (it.type === 's' ? 's' : 'c')).map((L) => '<label style="display:flex;gap:8px;align-items:center;padding:5px 0;cursor:pointer"><input type="checkbox" data-wl="' + esc(L.id) + '"' + (inList(L, it.k) ? ' checked' : '') + '>' + esc(listName(L)) + '</label>').join(''); };
    paint();
    menu.addEventListener('change', (e) => { const L = S.watch.lists.find((x) => x.id === e.target.dataset.wl); if (L) { toggleIn(L, it.k); btn.classList.toggle('on', starred(it.k)); btn.textContent = starred(it.k) ? '★' : '☆'; if (S.leftKind === 'watch') paintWatch(); } });
    document.body.append(menu);
    const r = btn.getBoundingClientRect();
    menu.style.top = (r.bottom + 6) + 'px'; menu.style.left = Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, r.left - 100)) + 'px';
  }

  function paintTab() {
    const box = $('#bb-pbody'); if (!box || !S.cur) return;
    const it = S.cur.it, tab = S.cur.tab;
    if (tab === 'chart') return paintChartTab(box);
    if (tab === 'news') {
      const nm = String(it.name).split(/[ .(,]/)[0].replace(/[^A-Za-z0-9]/g, ''), sy = it.sym.replace(/[^A-Z0-9]/gi, '') || '\u0000';
      const re = new RegExp('(^|[^A-Za-z])(\\$?' + sy + (nm.length >= 4 ? '|' + nm : '') + ')([^A-Za-z]|$)', sy.length >= 3 ? 'i' : '');
      const go = () => { const list = allNews().filter((n) => re.test(n.t) || (nm.length >= 4 && re.test(n.x || ''))).slice(0, 30); box.innerHTML = list.length ? list.map(newsCard).join('') : '<p class="bb-empty">' + t('noNews') + '<br><br><a href="https://news.google.com/search?q=' + encodeURIComponent(it.name + (it.type === 's' ? ' stock' : ' crypto')) + '" target="_blank" rel="noopener">' + t('searchNews') + ' ↗</a></p>'; };
      if (!S.news) { box.innerHTML = '<p class="bb-empty">' + t('loading') + '</p>'; loadNews().then(go); } else go();
      return;
    }
    if (tab === 'markets') {
      box.innerHTML = '<p class="bb-empty">' + t('loading') + '</p>';
      getJSON(CG + '/coins/' + encodeURIComponent(it.id) + '/tickers?order=volume_desc&depth=false', 300000).then((j) => {
        if (!S.cur || S.cur.it !== it || S.cur.tab !== 'markets') return;
        const tk = (j.tickers || []).filter((x) => !x.is_stale && !x.is_anomaly).slice(0, 25);
        box.innerHTML = tk.length ? '<table class="bb-table"><thead><tr><th>' + t('exchange') + '</th><th>' + t('pair') + '</th><th>' + t('price') + '</th><th>' + t('volume') + '</th><th>' + t('trust') + '</th><th></th></tr></thead><tbody>' +
          tk.map((x) => '<tr><td>' + esc(x.market.name) + '</td><td>' + esc(String(x.base).slice(0, 10) + '/' + String(x.target).slice(0, 10)) + '</td><td>' + money(x.converted_last && x.converted_last.usd) + '</td><td>' + big(x.converted_volume && x.converted_volume.usd) + '</td><td><span style="color:' + ({ green: '#22c55e', yellow: '#eab308', red: '#ef4444' }[x.trust_score] || '#8b94a3') + '">●</span></td><td>' + (x.trade_url ? '<a href="' + esc(x.trade_url) + '" target="_blank" rel="noopener">↗</a>' : '') + '</td></tr>').join('') + '</tbody></table>' : '<p class="bb-empty">' + t('noData') + '</p>';
      }).catch(() => { box.innerHTML = '<p class="bb-empty">' + t('rate') + '</p>'; });
      return;
    }
    if (tab === 'similar') return paintSimilar(box);
    if (tab === 'about') {
      if (it.type === 's') {
        if (!S.prof) { box.innerHTML = '<p class="bb-empty">' + t('loading') + '</p>'; siteData('stocks-profile.json').then((j) => { S.prof = j; if (S.cur && S.cur.it === it && S.cur.tab === 'about') paintTab(); }).catch(() => { S.prof = {}; paintTab(); }); return; }
        const pf = S.prof[it.sym] || {};
        box.innerHTML = (pf.desc ? '<div class="bb-about" dir="ltr">' + esc(pf.desc) + '</div><p class="muted" style="font-size:12px">' + (lang === 'he' ? 'תיאור: Nasdaq' : 'Description: Nasdaq') + '</p>' : '') +
          (pf.web ? '<p><a href="' + esc(/^https?:/.test(pf.web) ? pf.web : 'https://' + pf.web) + '" target="_blank" rel="noopener">' + esc(pf.web) + ' ↗</a></p>' : '') +
          '<div class="bb-about"><b>' + esc(it.name) + ' (' + esc(it.sym) + ')</b>\n' + t('sector') + ': ' + esc(it.sec || '—') + '\n' + t('industry') + ': ' + esc(it.ind || '—') + '\n' + t('country') + ': ' + esc(it.cty || '—') + '\n' + t('exchange') + ': ' + esc(it.ex || '—') + '\n\n' +
          '<a href="https://finance.yahoo.com/quote/' + encodeURIComponent(it.sym) + '/profile" target="_blank" rel="noopener">' + (lang === 'he' ? 'פרופיל החברה ב-Yahoo Finance ↗' : 'Company profile on Yahoo Finance ↗') + '</a></div>';
        return;
      }
      const d = S.cur.det;
      if (!d) { box.innerHTML = '<p class="bb-empty">' + t('loading') + '</p>'; return; }
      const txt = String((d.description && (d.description.en || '')) || '').replace(/<[^>]+>/g, '').replace(/\r/g, '').trim();
      box.innerHTML = '<div class="bb-about" dir="ltr">' + (txt ? esc(txt) : t('noData')) + '</div><p class="muted" style="font-size:12px">' + (lang === 'he' ? 'תיאור: CoinGecko' : 'Description: CoinGecko') + (d.genesis_date ? ' · Genesis: ' + esc(d.genesis_date) : '') + (d.hashing_algorithm ? ' · ' + esc(d.hashing_algorithm) : '') + '</p>';
    }
  }
  async function paintSimilar(box) {
    const it = S.cur.it;
    const rowsHTML = (arr) => '<table class="bb-table"><tbody>' + arr.map((x) => '<tr class="click" data-openk="' + esc(x.k) + '"><td><span style="display:inline-flex;gap:8px;align-items:center"><img src="' + esc(x.img || '') + '" alt="" width="20" height="20" style="border-radius:50%" onerror="this.style.visibility=\'hidden\'"><b>' + esc(x.name) + '</b> <small class="muted">' + esc(x.sym) + (x.rank ? ' · #' + x.rank : '') + '</small></span></td><td>' + money(x.price) + '</td><td class="' + cls(x.ch.d) + '">' + pct(x.ch.d) + '</td></tr>').join('') + '</tbody></table>';
    if (it.type === 's') {
      const arr = ((S.stocks && S.stocks.rows) || []).filter((r) => r.sec === it.sec && r.s !== it.sym).slice(0, 25).map(stockFromRow);
      S.cur.simItems = arr;
      box.innerHTML = '<p class="muted">' + t('similarBy') + ' ' + t('sector') + ': ' + esc(it.sec || '—') + '</p>' + (arr.length ? rowsHTML(arr) : '<p class="bb-empty">' + t('noData') + '</p>');
      return;
    }
    const d = S.cur.det;
    if (!d) { box.innerHTML = '<p class="bb-empty">' + t('loading') + '</p>'; return; }
    const names = (d.categories || []).filter(Boolean);
    if (!names.length) { box.innerHTML = '<p class="bb-empty">' + t('noData') + '</p>'; return; }
    let list = [];
    try { list = await getJSON(CG + '/coins/categories/list', 3600000); } catch (_) { list = []; }
    const cats = names.map((n) => { const m = list.find((c) => c.name === n); return m ? [m.category_id, n] : null; }).filter(Boolean);
    if (!cats.length) { box.innerHTML = '<p class="bb-empty">' + t('noData') + '</p>'; return; }
    const cur = S.cur.simCat && cats.some((c) => c[0] === S.cur.simCat) ? S.cur.simCat : cats[0][0];
    S.cur.simCat = cur;
    box.innerHTML = '<p class="muted" style="margin:0 0 6px;font-size:12px">' + t('similarBy') + '</p><div class="bb-chips" style="margin-bottom:10px">' + cats.slice(0, 8).map(([id, n]) => '<button type="button" class="bb-chip' + (id === cur ? ' on' : '') + '" data-simcat="' + esc(id) + '">' + esc(n) + '</button>').join('') + '</div><div id="bb-simrows"><p class="bb-empty">' + t('loading') + '</p></div>';
    try {
      const arr = (await getJSON(MK('&per_page=30&page=1&category=' + encodeURIComponent(cur)), 300000)).map(cgItem).filter((x) => x.id !== it.id);
      await Promise.all([loadBinanceList(), loadBybitList()]); arr.forEach((x) => { linkBinance(x); refreshLive(x); });
      S.cur.simItems = arr;
      const el = $('#bb-simrows'); if (el && S.cur && S.cur.it === it) el.innerHTML = rowsHTML(arr);
    } catch (_) { const el = $('#bb-simrows'); if (el) el.innerHTML = '<p class="bb-empty">' + t('rate') + '</p>'; }
  }

  // chart tab: own line chart (Binance candles or CoinGecko / site history) or the TradingView widget
  function paintChartTab(box) {
    const it = S.cur.it, ks = ['h', 'h4', 'd', 'w', 'm', 'y'];
    const tvSym = it.type === 'c' ? (it.bn ? 'BINANCE:' + it.bn : it.by ? 'BYBIT:' + it.by : it.sym + 'USD') : it.sym;
    const src = S.cur.tv ? 'TradingView (' + tvSym + ')' : it.type === 's' ? 'Yahoo Finance' : it.bn ? 'Binance (' + it.bn + ')' : it.by ? 'Bybit (' + it.by + ')' : 'CoinGecko';
    const srcLine = '<div class="bb-src">' + t('chartSrc') + ': ' + esc(src) + (it.type === 'c' ? ' · ' + t('priceSrc') + ': ' + esc(it.bn ? 'Binance' : it.by ? 'Bybit' : 'CoinGecko') : '') + '</div>';
    box.innerHTML = '<div class="bb-ctl"><div class="bb-seg"><button type="button" data-tv class="' + (S.cur.tv ? '' : 'on') + '">' + t('ourChart') + '</button><button type="button" data-tv class="' + (S.cur.tv ? 'on' : '') + '">TradingView</button></div>' +
      (S.cur.tv ? '' : '<div class="bb-seg">' + ks.map((k) => '<button type="button" data-cseg="' + k + '" class="' + (k === S.cur.ctf ? 'on' : '') + '">' + TF[k].l + '</button>').join('') + '</div>') + '</div>' +
      (S.cur.tv ? '<iframe class="bb-tv" src="https://s.tradingview.com/widgetembed/?symbol=' + encodeURIComponent(tvSym) + '&interval=60&theme=dark&style=1&timezone=Asia%2FJerusalem&locale=' + (lang === 'he' ? 'he_IL' : 'en') + '&hidesidetoolbar=0&saveimage=0&withdateranges=1" title="TradingView" loading="lazy"></iframe>'
        : '<div class="bb-chart" id="bb-chart"><p class="bb-empty">' + t('loading') + '</p></div>') + srcLine;
    S.cur.note = '';
    if (!S.cur.tv) chartData(it, S.cur.ctf).then((pts) => { if (S.cur && S.cur.it === it && !S.cur.tv) { drawChart($('#bb-chart'), pts); if (S.cur.note) { const sl = box.querySelector('.bb-src'); if (sl) sl.textContent += ' · ' + S.cur.note; } } }).catch(() => { const el = $('#bb-chart'); if (el) el.innerHTML = '<p class="bb-empty">' + t('noData') + '</p>'; });
  }
  async function chartData(it, tf) {
    if (it.type === 's') {
      const full = (S.stocks && S.stocks.full) || 200, part = !it.rank || it.rank <= full ? 0 : it.rank <= 600 ? 1 : 2;
      S.stocksHist = S.stocksHist || {};
      if (!S.stocksHist[part]) S.stocksHist[part] = await siteData('stocks-hist-' + part + '.json');
      const h = (S.stocksHist[part].h || {})[it.sym]; if (!h) throw new Error('none');
      if (h.i && h.i.length) {
        if (tf === 'h') return h.i.slice(-13);
        if (tf === 'h4') return h.i.slice(-49);
        if (tf === 'd') { const last = new Date((h.i[h.i.length - 1][0] - 5 * 3600) * 1000).toISOString().slice(0, 10); return h.i.filter((p) => new Date((p[0] - 5 * 3600) * 1000).toISOString().slice(0, 10) === last); }
      } else if (tf === 'h' || tf === 'h4' || tf === 'd') { S.cur.note = t('noIntra'); return h.d.slice(-6); }
      const n = { w: 6, m: 22, y: 400 }[tf];
      return h.d.slice(-n);
    }
    if (it.bn) {
      const [iv, lim] = { h: ['1m', 60], h4: ['5m', 48], d: ['15m', 96], w: ['1h', 168], m: ['4h', 180], y: ['1d', 365] }[tf];
      const k = await getJSON(BN + '/klines?symbol=' + it.bn + '&interval=' + iv + '&limit=' + lim, 30000);
      return k.map((x) => [x[0] / 1000, +x[4]]);
    }
    if (it.by) {
      const [iv, lim] = { h: ['1', 60], h4: ['5', 48], d: ['15', 96], w: ['60', 168], m: ['240', 180], y: ['D', 365] }[tf];
      const j = await getJSON(BY + '/kline?category=spot&symbol=' + it.by + '&interval=' + iv + '&limit=' + lim, 30000);
      return ((j.result || {}).list || []).map((x) => [x[0] / 1000, +x[4]]).reverse();
    }
    const days = { h: 1, h4: 1, d: 1, w: 7, m: 30, y: 365 }[tf];
    const j = await getJSON(CG + '/coins/' + encodeURIComponent(it.id) + '/market_chart?vs_currency=usd&days=' + days, 300000);
    let p = (j.prices || []).map((x) => [x[0] / 1000, x[1]]);
    const cut = Date.now() / 1000 - (tf === 'h' ? 3600 : tf === 'h4' ? 14400 : 0);
    if (tf === 'h' || tf === 'h4') p = p.filter((x) => x[0] >= cut);
    return p;
  }
  function drawChart(el, pts) {
    if (!el) return;
    pts = (pts || []).filter((p) => fin(p[1]));
    if (pts.length < 2) { el.innerHTML = '<p class="bb-empty">' + t('noData') + '</p>'; return; }
    const w = el.clientWidth || 600, h = el.clientHeight || 360, pl = 8, pr = 74, pt = 14, pb = 26;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1] * fx());
    const x0 = xs[0], x1 = xs[xs.length - 1], lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo) * 0.08 || hi * 0.01;
    const yl = lo - pad, yh = hi + pad;
    const X = (x) => pl + (x - x0) / (x1 - x0 || 1) * (w - pl - pr), Y = (y) => pt + (1 - (y - yl) / (yh - yl || 1)) * (h - pt - pb);
    const up = ys[ys.length - 1] >= ys[0], col = up ? '#22c55e' : '#ef4444';
    const line = ys.map((y, i) => (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ',' + Y(y).toFixed(1)).join('');
    const area = line + 'L' + X(x1).toFixed(1) + ',' + (h - pb) + 'L' + X(x0).toFixed(1) + ',' + (h - pb) + 'Z';
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => yl + (yh - yl) * f);
    const span = x1 - x0, fmtT = (s) => { const d = new Date(s * 1000); return span < 2 * 86400 ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'short', year: span > 200 * 86400 ? '2-digit' : undefined }); };
    const cur = CUR[S.set.cur] || '$', fy = (v) => cur + (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v >= 1 ? v.toFixed(2) : v.toPrecision(3));
    el.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + h + '"><defs><linearGradient id="bbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".35"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      ticks.map((v) => '<line x1="' + pl + '" x2="' + (w - pr) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="#1d222b"/><text x="' + (w - pr + 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" fill="#8b94a3" font-size="11">' + fy(v) + '</text>').join('') +
      [0, 0.33, 0.66, 1].map((f) => { const xx = x0 + span * f; return '<text x="' + X(xx).toFixed(1) + '" y="' + (h - 8) + '" fill="#8b94a3" font-size="11" text-anchor="' + (f === 0 ? 'start' : f === 1 ? 'end' : 'middle') + '">' + fmtT(xx) + '</text>'; }).join('') +
      '<path d="' + area + '" fill="url(#bbg)"/><path d="' + line + '" fill="none" stroke="' + col + '" stroke-width="1.8"/>' +
      '<line id="bbch-x" y1="' + pt + '" y2="' + (h - pb) + '" stroke="#8b94a3" stroke-dasharray="3 3" visibility="hidden"/><circle id="bbch-c" r="4" fill="' + col + '" stroke="#fff" stroke-width="1.5" visibility="hidden"/>' +
      '<rect x="' + (X(x1) - 2) + '" y="' + (Y(ys[ys.length - 1]) - 9) + '" width="70" height="18" rx="4" fill="' + col + '"/><text x="' + (X(x1) + 33) + '" y="' + (Y(ys[ys.length - 1]) + 4) + '" fill="#fff" font-size="11" font-weight="700" text-anchor="middle">' + fy(ys[ys.length - 1]) + '</text>' +
      '</svg><div class="hov" hidden></div>';
    const svg = el.querySelector('svg'), hov = el.querySelector('.hov'), lx = el.querySelector('#bbch-x'), cc = el.querySelector('#bbch-c');
    const first = ys[0];
    svg.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width * w;
      let i = Math.round((mx - pl) / (w - pl - pr) * (xs.length - 1)); i = clamp(i, 0, xs.length - 1);
      const px = X(xs[i]), py = Y(ys[i]);
      lx.setAttribute('x1', px); lx.setAttribute('x2', px); lx.setAttribute('visibility', 'visible');
      cc.setAttribute('cx', px); cc.setAttribute('cy', py); cc.setAttribute('visibility', 'visible');
      hov.hidden = false;
      hov.innerHTML = '<b>' + fy(ys[i]) + '</b> <span class="' + cls(ys[i] / first - 1) + '">' + pct((ys[i] / first - 1) * 100) + '</span> · ' + new Date(xs[i] * 1000).toLocaleString(lang === 'he' ? 'he-IL' : 'en-GB', { dateStyle: 'short', timeStyle: span < 400 * 86400 ? 'short' : undefined });
    });
    svg.addEventListener('pointerleave', () => { hov.hidden = true; lx.setAttribute('visibility', 'hidden'); cc.setAttribute('visibility', 'hidden'); });
  }

  // ---------------------------------------------------------------- timers + start
  setInterval(() => {
    if (document.hidden) return;
    if (S.cur && !modal.hidden) paintTiles();
    if (S.list && Date.now() - (S.listT || 0) > 5000) { S.listT = Date.now(); const sc = $('#bb-list').scrollTop; paintList(); $('#bb-list').scrollTop = sc; }
  }, 2000);
  setInterval(() => { if (!document.hidden) reload({ quiet: true }); }, 90000);
  setInterval(() => { if (!document.hidden && S.mode === 'crypto' && TF[view().tf].bn) loadWindows(view().tf); }, 30000);
  setInterval(() => { if (!document.hidden) loadNews(true); }, 300000);
  setInterval(() => { if (!document.hidden && S.mode === 'crypto' && S.filter.type !== 'compare') loadWindows('h4'); }, 120000);

  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => resize()).observe($('#bb-main'));
  window.addEventListener('resize', resize);
  paintTexts();
  $$('.bb-mode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.mode));
  applySettings();
  paintRange(); paintViews(); paintLive();
  loadFx();
  if (S.mode === 'crypto') startLive();
  if (loadSnap()) status('');
  reload({ quiet: S.items.length > 0 }).then(async () => {
    const coin = qs.get('coin'), stock = qs.get('stock');
    if (coin) {
      let it = S.items.find((x) => x.id === coin);
      if (!it) { try { const a = await getJSON(MK('&per_page=1&page=1&ids=' + encodeURIComponent(coin)), 120000); if (a[0]) { it = cgItem(a[0]); linkBinance(it); refreshLive(it); } } catch (_) { /* ignore */ } }
      if (it) openAsset(it);
    } else if (stock && S.stocks) { const r = S.stocks.rows.find((x) => x.s === stock); if (r) openAsset(stockFromRow(r)); }
  });
  loadNews();
  requestAnimationFrame(loop);
})();
