/* Shared UI strings (Hebrew / English) for both pages. Chart texts live in assets/texts-*.js */
(function () {
  'use strict';
  const UI = {
    siteTitle: ['גרפי ביטקוין', 'Bitcoin Charts'],
    tagline: ['מודלים, On-chain, כרייה, מאקרו ואלטקוינים. מתעדכן אוטומטית, חינם וללא הגבלה.', 'Models, on-chain, mining, macro and altcoins. Updates itself, free and unlimited.'],
    navBtc: ['ביטקוין', 'Bitcoin'],
    navAlts: ['אלטקוינים', 'Altcoins'],
    langBtn: ['English', 'עברית'],
    index: ['אינדקס הגרפים', 'Chart index'],
    explain: ['הסבר', 'Explanation'],
    noData: ['הנתונים לגרף הזה עוד לא זמינים. הם יופיעו אחרי העדכון האוטומטי הבא.', 'Data for this chart is not available yet. It will appear after the next automatic update.'],
    loadFail: ['לא הצלחתי לטעון את הנתונים. אם האתר חדש, ייתכן שהעדכון האוטומטי הראשון עוד לא רץ (לשונית Actions ב-GitHub).', 'Could not load the data. If the site is new, the first automatic update may not have run yet (Actions tab on GitHub).'],
    updatedNow: ['הנתונים עודכנו עכשיו.', 'Data updated just now.'],
    updatedMin1: ['הנתונים עודכנו לפני דקה.', 'Data updated a minute ago.'],
    updatedMins: ['הנתונים עודכנו לפני {n} דקות.', 'Data updated {n} minutes ago.'],
    updatedHour: ['הנתונים עודכנו לפני שעה.', 'Data updated an hour ago.'],
    updatedHours: ['הנתונים עודכנו לפני {n} שעות.', 'Data updated {n} hours ago.'],
    staleSources: [' בעדכון האחרון לא התקבלו: {list}, ולכן מוצגים הנתונים הקודמים.', ' Not received in the last update: {list}; showing the previous data.'],
    lastUpdate: ['עדכון אחרון: {t}.', 'Last update: {t}.'],
    sourcesTitle: ['מקורות הנתונים ותדירות העדכון', 'Data sources and update frequency'],
    src1: ['<b>מחיר חי:</b> Binance (WebSocket), עם גיבוי של Coinbase. מתעדכן כל כמה שניות.', '<b>Live price:</b> Binance (WebSocket), with Coinbase as a fallback. Updates every few seconds.'],
    src2: ['<b>נתוני On-chain וכרייה:</b> blockchain.com. נמשכים כל 15 דקות דרך GitHub Actions. רוב המדדים האלה מחושבים פעם ביום אצל המקור.', '<b>On-chain and mining data:</b> blockchain.com, pulled every 15 minutes by GitHub Actions. Most of these metrics are computed once a day at the source.'],
    src3: ['<b>מניות, מדדים, סחורות, ETF ומטבעות:</b> Yahoo Finance. נמשכים כל 15 דקות.', '<b>Stocks, indices, commodities, ETFs and FX:</b> Yahoo Finance, pulled every 15 minutes.'],
    src4: ['<b>אלטקוינים:</b> Binance ו-CoinGecko, ישירות בדפדפן.', '<b>Altcoins:</b> Binance and CoinGecko, directly in the browser.'],
    src5: ['הגרפים מבוססים על מודלים סטטיסטיים והם לא ייעוץ השקעות. מודלים כמו Stock-to-Flow ו-Power Law שנויים במחלוקת.', 'The charts are statistical models, not investment advice. Models such as Stock-to-Flow and Power Law are disputed.'],
    builtWith: ['הגרפים נבנו עם', 'Charts built with'],
    notAdvice: ['אינו ייעוץ השקעות.', 'Not investment advice.'],
    unavailable: ['(אין מקור חינמי)', '(no free source)'],
    // cards
    cMayer: ['Mayer Multiple', 'Mayer Multiple'], cMvrv: ['MVRV', 'MVRV'], cZ: ['MVRV Z-Score', 'MVRV Z-Score'],
    cPuell: ['Puell Multiple', 'Puell Multiple'], cPl: ['סטייה מ-Power Law', 'Power Law deviation'],
    cPi: ['Pi Cycle (קרבה לחצייה)', 'Pi Cycle (proximity)'], cWma: ['מחיר מול ממוצע 200 שבועות', 'Price vs 200-week MA'],
    cHalv: ['ימים מאז ההאלווינג', 'Days since halving'], cNupl: ['NUPL', 'NUPL'], cRsi: ['RSI שבועי', 'Weekly RSI'],
    zCheap: ['אזור זול היסטורית', 'Historically cheap zone'], zExp: ['אזור יקר היסטורית', 'Historically expensive zone'],
    zNeutral: ['טווח ניטרלי', 'Neutral range'], zBottom: ['אזור תחתית היסטורי', 'Historical bottom zone'],
    zTop: ['אזור שיא היסטורי', 'Historical top zone'], zBelowCost: ['מתחת לבסיס העלות', 'Below cost basis'],
    zNearPi: ['קרוב לאיתות שיא', 'Close to a top signal'], zFarPi: ['רחוק מאיתות שיא', 'Far from a top signal'],
    zBelowWma: ['מתחת לממוצע: אזור תחתית היסטורי', 'Below the average: historical bottom zone'],
    model: ['מודל', 'Model'], ofRange: ['מהטווח', 'of range'], avg: ['ממוצע', 'Average'],
    nextHalving: ['כ-{n} ימים להאלווינג הבא (הערכה)', '~{n} days to the next halving (estimate)'],
    nuplZones: [['כניעה', 'תקווה / פחד', 'אופטימיות / חרדה', 'אמונה / הכחשה', 'אופוריה / חמדנות'], ['Capitulation', 'Hope / Fear', 'Optimism / Anxiety', 'Belief / Denial', 'Euphoria / Greed']],
    rsiHigh: ['קניית יתר', 'Overbought'], rsiLow: ['מכירת יתר', 'Oversold'],
    // legend words
    support: ['תמיכה', 'Support'], resistance: ['התנגדות', 'Resistance'], daily: ['יומי', 'Daily'],
    supply: ['היצע', 'Supply'], inflation: ['אינפלציה', 'Inflation'], invested: ['הושקע', 'Invested'], value: ['שווי', 'Value'],
    day: ['יום', 'Day'], like: ['כמו', 'Like'], gold: ['זהב', 'Gold'], volume: ['נפח', 'Volume'],
    rainbowNames: [['זול מאוד', 'קנייה', 'הצטברות', 'עדיין זול', 'הוגן', 'מתחמם', 'יקר', 'אופוריה', 'בועה'], ['Fire sale', 'Buy', 'Accumulate', 'Still cheap', 'Fair', 'Heating up', 'Expensive', 'Euphoria', 'Bubble']],
    months: [['ינו', 'פבר', 'מרץ', 'אפר', 'מאי', 'יוני', 'יולי', 'אוג', 'ספט', 'אוק', 'נוב', 'דצמ'], ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']],
    weekdays: [['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'], ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']],
    year: ['שנה', 'Year'], average: ['ממוצע', 'Avg'], period: ['תקופה', 'Period'], change: ['שינוי', 'Change'],
    // calculators
    amount: ['סכום לכל קנייה ($)', 'Amount per buy ($)'], freq: ['תדירות', 'Frequency'], startDate: ['תאריך התחלה', 'Start date'],
    weekly: ['כל שבוע', 'Weekly'], monthly: ['כל חודש', 'Monthly'], everyDay: ['כל יום', 'Daily'],
    totInv: ['סך ההשקעה', 'Total invested'], btcAcc: ['ביטקוין שנצבר', 'BTC accumulated'], valNow: ['שווי היום', 'Value today'],
    pnl: ['רווח / הפסד', 'Profit / loss'], avgCost: ['מחיר קנייה ממוצע', 'Average cost'],
    buyDate: ['תאריך קנייה', 'Buy date'], buyAmount: ['סכום ($)', 'Amount ($)'], buyPrice: ['מחיר בקנייה', 'Price at purchase'],
    multiple: ['מכפיל', 'Multiple'], cagr: ['תשואה שנתית ממוצעת', 'Annualized return'],
    targetDate: ['תאריך יעד', 'Target date'], plFair: ['מחיר המודל', 'Model price'], plSup: ['קו תמיכה', 'Support line'], plRes: ['קו התנגדות', 'Resistance line'],
    vsToday: ['מול המחיר היום', 'vs today'],
    halvingNo: ['האלווינג', 'Halving'], date: ['תאריך', 'Date'], priceAt: ['מחיר בהאלווינג', 'Price at halving'],
    cycleHigh: ['שיא המחזור', 'Cycle high'], daysToHigh: ['ימים עד לשיא', 'Days to high'], cycleLow: ['שפל אחרי השיא', 'Low after high'],
    reward: ['גמול לבלוק', 'Block reward'], estimated: ['(הערכה)', '(estimate)'],
    priceName: ['מחיר', 'Price'], priceUsd: ['מחיר (USD)', 'Price (USD)'],
    range: ['טווח זמן', 'Time range'], rAll: ['ללא הגבלה', 'Unlimited'], r10y: ['10 שנים', '10 years'], r8y: ['8 שנים', '8 years'], r4y: ['4 שנים', '4 years'],
    r2y: ['שנתיים', '2 years'], r1y: ['שנה', '1 year'], r6m: ['6 חודשים', '6 months'], r3m: ['3 חודשים', '3 months'],
    viewSource: ['ב-Bitbo', 'On Bitbo'], viewSourceTitle: ['פתח את הגרף המקביל ב-Bitbo בלשונית חדשה', 'Open the matching chart on Bitbo in a new tab'],
    fav: ['מועדף', 'Favorite'], favOn: ['במועדפים', 'Favorited'], screenshot: ['צילום הגרף (PNG)', 'Save chart image (PNG)'], fullscreen: ['מסך מלא', 'Full screen'],
    moreIn: ['עוד בקטגוריה', 'More in'], priceUpdated: ['המחיר עודכן לפני {n} שנ\'', 'Price updated {n}s ago'], dataUpdated: ['הנתונים עודכנו לפני {n} דק\'', 'Data updated {n}m ago'],
    home: ['ראשי', 'Home'], favorites: ['מועדפים', 'Favorites'],
    zoomHint: ['גרור על הגרף כדי להגדיל אזור. לחיצה כפולה מחזירה לתצוגה המלאה.', 'Drag on the chart to zoom into an area. Double-click to reset.']
  };
  const CATS = {
    projection: [['תחזיות מחיר', 'מודלים ארוכי טווח שמנסים להעריך לאן המחיר נוטה, ואיפה הוא ביחס לטווח ההיסטורי שלו.'], ['Price projections', 'Long-term models that estimate where price tends to go and where it sits within its historical range.']],
    ma: [['ממוצעים נעים', 'ממוצעים נעים ארוכים שסימנו היסטורית תחתיות ושיאים של מחזורים.'], ['Moving averages', 'Long moving averages that historically marked cycle bottoms and tops.']],
    indicators: [['אינדיקטורים', 'מתנדים, תנודתיות ותשואה מותאמת סיכון.'], ['Indicators', 'Oscillators, volatility and risk-adjusted return.']],
    onchain: [['On-chain', 'נתונים מהבלוקצ\'יין: בסיס העלות של השוק, רווח והפסד לא ממומש, ופעילות ברשת.'], ['On-chain', 'Blockchain data: the market\'s cost basis, unrealized profit and loss, and network activity.']],
    mining: [['כרייה', 'כוח החישוב, הקושי, הכנסות הכורים והעמלות.'], ['Mining', 'Hash power, difficulty, miner revenue and fees.']],
    price: [['מחיר', 'היסטוריה, ירידות מהשיא ותשואות.'], ['Price', 'History, drawdowns and returns.']],
    halving: [['האלווינג והיצע', 'חציית הגמול וקצב ההנפקה של מטבעות חדשים.'], ['Halving & supply', 'Reward halvings and the issuance of new coins.']],
    pricedbtc: [['מתומחר בביטקוין', 'נכסים מסורתיים במונחי ביטקוין: קו יורד אומר שביטקוין מנצח את הנכס.'], ['Priced in BTC', 'Traditional assets priced in bitcoin: a falling line means bitcoin is beating the asset.']],
    macro: [['מאקרו', 'ביטקוין מול הדולר, הריבית, מניות וסחורות.'], ['Macro', 'Bitcoin against the dollar, rates, stocks and commodities.']],
    etf: [['קרנות ETF', 'קרנות הביטקוין הנסחרות בארה"ב: מחיר ונפח מסחר.'], ['ETFs', 'US spot bitcoin ETFs: price and trading volume.']],
    calc: [['מחשבונים', 'כלים לחישוב בעצמך.'], ['Calculators', 'Tools to run the numbers yourself.']]
  };
  const KEY = 'btc-charts-lang';
  let lang = 'he';
  try { lang = localStorage.getItem(KEY) || 'he'; } catch (_) { /* ignore */ }
  if (lang !== 'en') lang = 'he';
  const I = {
    UI, CATS,
    get lang() { return lang; },
    set(l) { lang = l === 'en' ? 'en' : 'he'; try { localStorage.setItem(KEY, lang); } catch (_) { /* ignore */ } I.apply(); },
    pick(pair) { return Array.isArray(pair) ? pair[lang === 'he' ? 0 : 1] : pair; },
    t(key, vars) {
      let s = I.pick(UI[key]);
      if (s == null) return key;
      if (vars && typeof s === 'string') Object.keys(vars).forEach((k) => { s = s.split('{' + k + '}').join(String(vars[k])); });
      return s;
    },
    // static page text: elements with data-t (textContent) or data-th (trusted HTML from UI above)
    apply() {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
      document.querySelectorAll('[data-t]').forEach((e) => { e.textContent = I.t(e.dataset.t); });
      document.querySelectorAll('[data-th]').forEach((e) => { e.innerHTML = I.t(e.dataset.th); });
      document.querySelectorAll('.lang-btn').forEach((b) => { b.textContent = I.t('langBtn'); });
    }
  };
  window.I18N = I;
})();
