/* Shared UI strings (Hebrew / English) for both pages. Chart texts live in assets/texts-*.js */
(function () {
  'use strict';
  const UI = {
    siteTitle: ['גרפי ביטקוין', 'Bitcoin Charts'],
    tagline: ['מודלים, On-chain, כרייה, מאקרו ואלטקוינים. מתעדכן אוטומטית, חינם וללא הגבלה.', 'Models, on-chain, mining, macro and altcoins. Updates itself, free and unlimited.'],
    navBtc: ['ראשי', 'Home'],
    navAlts: ['אלטקוינים', 'Altcoins'], navBubbles: ['בועות', 'Bubbles'], navHeat: ['מפת חום', 'Heatmap'], navStocks: ['📈 מניות', '📈 Stocks'], navLiq: ['💥 חיסולים ומינוף', '💥 Liquidations'], navOdds: ['🎲 סיכויי השוק', '🎲 Market odds'], navPaper: ['🤖 בוט דמה', '🤖 Paper bot'], navFlow: ['נפח וזרימה', 'Volume & flow'], navVideos: ['🎬 סיכומי סרטונים', '🎬 Video summaries'], navAlerts: ['🔔 התראות וסיכום שבועי', '🔔 Alerts & weekly'],
    stTitle: ['מניות לפי סקטורים', 'Stocks by sector'],
    stTagline: ['המניות הגדולות בארה"ב. לחיצה על סקטור פותחת את המניות שלו, ולחיצה על מניה פותחת גרף.', 'Large US stocks. Click a sector for its stocks, click a stock for its chart.'],
    navSnap: ['תמונת מצב', 'Snapshot'],
    snTitle: ['תמונת מצב · BTC ו-ETH', 'Market snapshot · BTC and ETH'],
    snTagline: ['לאן המחיר נוטה ב-4 שעות, ביומי ובשבועי: אינדיקטורים טכניים, נגזרים, On-chain ומאקרו, עם הסבר מלא.', 'Where price leans on the 4-hour, daily and weekly charts: technicals, derivatives, on-chain and macro, fully explained.'],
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
    tipCap: ['השווי הכולל של כל המטבעות הדיגיטליים (מחיר × היצע במחזור, לפי CoinGecko), והשינוי שלו ב-24 השעות האחרונות.', 'Total value of all cryptocurrencies (price × circulating supply, per CoinGecko) and its change over the last 24 hours.'],
    tipVol: ['סכום המסחר בכל המטבעות ב-24 השעות האחרונות. נפח גבוה ביחס לשווי השוק = פעילות ער ועניין גבוה.', 'Total trading volume across all coins in the last 24 hours. High volume relative to market cap = active, engaged market.'],
    tipFng: ['מדד פחד ותאוות בצע של alternative.me (0–100), משקלל תנודתיות, מומנטום, נפח, רשתות חברתיות ודומיננטיות. פחד קיצוני היה היסטורית אזור קנייה, תאוות בצע קיצונית אזור זהירות.', 'alternative.me Fear & Greed index (0–100), combining volatility, momentum, volume, social media and dominance. Extreme fear has historically been a buying zone, extreme greed a caution zone.'],
    tipDom: ['החלק של ביטקוין מסך שווי שוק הקריפטו. עלייה = כסף זורם לביטקוין; ירידה = רוטציה לאלטקוינים.', 'Bitcoin’s share of the total crypto market cap. Rising = money flowing into BTC; falling = rotation into altcoins.'],
    tipSent: ['ציון טכני של האתר לביטקוין: כמה מתוך 9 אותות שוריים (מחיר מעל ממוצעים נעים 20/50/200 יום ו-200 שבועות, חצייה 50/200, RSI יומי ושבועי מעל 50, MACD שבועי, מכפיל מאייר מעל 1).', 'The site’s own technical score for Bitcoin: how many of 9 signals are bullish (price above the 20/50/200-day and 200-week MAs, 50/200 cross, daily and weekly RSI above 50, weekly MACD, Mayer Multiple above 1).'],
    tipMovers: ['אחוז המטבעות מתוך 100 הגדולים שעלו ב-24 השעות האחרונות, והמטבע שעלה/ירד הכי הרבה. מראה עד כמה התנועה רחבה בשוק.', 'Share of the top-100 coins that rose in the last 24 hours, plus the biggest gainer and loser. Shows how broad the move is.'],
    tipClick: ['לחיצה פותחת את הגרף המלא', 'Click to open the full chart'],
    trTitle: ['אוצרות ביטקוין של חברות ציבוריות · ביטקוין (BTC)', 'Public companies Bitcoin treasuries · Bitcoin (BTC)'],
    trDesc: ['כמה ביטקוין מחזיקות חברות ציבוריות, מי המחזיקות הגדולות ומאילו מדינות. מתעדכן כל 30 דקות (CoinGecko). לחיצה כפולה פותחת את העמוד המקורי ב-CoinMarketCap.', 'How much bitcoin public companies hold, the biggest holders and their countries. Updates every 30 minutes (CoinGecko). Double-click opens the original page on CoinMarketCap.'],
    trTotal: ['סך הביטקוין בידי חברות', 'Total bitcoin held'], trOfSupply: ['{n}% מההיצע · {c} חברות · שווי {v}', '{n}% of supply · {c} companies · worth {v}'],
    trCountries: ['פילוח לפי מדינות', 'Countries breakdown'], trByCo: ['אחזקות ביטקוין לפי חברה', 'Bitcoin holdings by company'], trOthers: ['אחרות', 'Others'], trCenter: ['סך הביטקוין המוחזק', 'Total BTC held'],
    tipTr: ['נתוני CoinGecko על חברות בורסאיות שמחזיקות ביטקוין במאזן. כשחברות קונות ביטקוין זה מקטין את ההיצע הזמין בשוק. לחיצה כפולה פותחת את העמוד המקורי ב-CoinMarketCap.', 'CoinGecko data on listed companies holding bitcoin on their balance sheet. Corporate buying shrinks the supply available on the market. Double-click opens the original page on CoinMarketCap.'],
    pStatus: ['מצב השוק', 'Market status'], pTrend: ['מטבעות חמים', 'Trending coins'], pDeriv: ['נגזרים · BTC (Binance Futures)', 'Derivatives · BTC (Binance Futures)'], pSent: ['סנטימנט ורוחב שוק', 'Sentiment & breadth'],
    mAlt: ['עונת אלטקוינים', 'Altcoin season'], mAltBtc: ['ביטקוין', 'Bitcoin'], mAltAlt: ['אלטים', 'Altcoin'], mOI: ['Open Interest', 'Open interest'], mFund: ['מימון (Funding)', 'Funding rate'],
    mLS: ['לונג / שורט (חשבונות)', 'Long / short (accounts)'], mFutVol: ['נפח חוזים 24ש׳', 'Futures volume (24h)'], mFundY: ['מימון שנתי (משוער)', 'Funding, annualized'], mOIchg: ['שינוי OI לפי שעה, 24 שעות', 'Hourly OI change, last 24h'],
    tipAlt: ['כמה מ-50 האלטקוינים הגדולים (בלי מטבעות יציבים) עלו יותר מביטקוין ב-90 הימים האחרונים. מעל 75 = עונת אלטקוינים, מתחת ל-25 = עונת ביטקוין.', 'How many of the top-50 altcoins (no stablecoins) beat Bitcoin over the last 90 days. Above 75 = altcoin season, below 25 = Bitcoin season.'],
    tipTrend: ['המטבעות שהכי מחפשים עכשיו ב-CoinGecko, עם המחיר והשינוי ב-24 שעות. לחיצה פותחת את המטבע.', 'The most searched coins on CoinGecko right now, with price and 24h change. Click to open the coin.'],
    tipDeriv: ['חוזים עתידיים על ביטקוין ב-Binance: Open Interest = שווי כל הפוזיציות הפתוחות; מימון חיובי = הלונגים משלמים לשורטים (שוק ממונף לעלייה); יחס לונג/שורט = חלק החשבונות בכל צד. העמודות: שינוי ה-OI בכל שעה (ירוק = פוזיציות נפתחו, אדום = נסגרו/חוסלו).', 'Bitcoin futures on Binance: open interest = value of all open positions; positive funding = longs pay shorts (market levered long); long/short = share of accounts on each side. Bars: hourly OI change (green = positions opened, red = closed/liquidated).'],
    mCap: ['שווי שוק הקריפטו', 'Crypto market cap'], mVol: ['נפח מסחר 24 שעות', '24h volume'], mFng: ['מדד פחד ותאוות בצע', 'Fear & Greed'],
    mDom: ['דומיננטיות ביטקוין', 'BTC dominance'], mSent: ['סנטימנט ביטקוין', 'BTC sentiment'], mMovers: ['עולים / יורדים (טופ 100)', 'Market movers (top 100)'],
    m24: ['שינוי 24 שעות', '24h change'], mOfCap: ['{n}% משווי השוק', '{n}% of market cap'], mEth: ['אתריום: {n}%', 'ETH: {n}%'],
    mGainers: ['עולים', 'Gainers'], mLosers: ['יורדים', 'Losers'], mSignals: ['{u} מתוך {n} אותות שוריים', '{u} of {n} signals bullish'],
    mFng30: ['30 יום אחרונים', 'Last 30 days'], mUnavailable: ['לא זמין כרגע', 'Unavailable right now'],
    fngWords: [['פחד קיצוני', 'פחד', 'ניטרלי', 'תאוות בצע', 'תאוות בצע קיצונית'], ['Extreme Fear', 'Fear', 'Neutral', 'Greed', 'Extreme Greed']],
    sentWords: [['דובי מאוד', 'דובי', 'ניטרלי', 'שורי', 'שורי מאוד'], ['Very bearish', 'Bearish', 'Neutral', 'Bullish', 'Very bullish']],
    cycleProg: ['{n}% מהמחזור', '{n}% of the cycle'], toCross: ['{n}% מנקודת החצייה', '{n}% of the cross'], last365: ['שנה אחרונה', 'Last year'],
    cMayer: ['Mayer Multiple', 'Mayer Multiple'], cMvrv: ['MVRV', 'MVRV'], cZ: ['MVRV Z-Score', 'MVRV Z-Score'],
    cPuell: ['Puell Multiple', 'Puell Multiple'], cPl: ['סטייה מ-Power Law', 'Power Law deviation'],
    cPi: ['Pi Cycle (קרבה לחצייה)', 'Pi Cycle (proximity)'], cWma: ['מחיר מול ממוצע 200 שבועות', 'Price vs 200-week MA'],
    cHalv: ['מיקום במחזור (ימים מאז ההאלווינג)', 'Cycle position (days since halving)'], cExbal: ['יתרה בבורסות', 'Exchange Balance'], cHeat: ['מפת חום 200 שבועות', '200W MA Heatmap'], cS2f: ['מודל Stock-to-Flow', 'Stock-to-Flow Model'], cThermo: ['שווי שוק / Thermocap', 'Market Cap to Thermocap'], cS2fdef: ['סטיית Stock-to-Flow', 'Stock-to-Flow Deflection'], cHash: ['Hash Rate', 'Hash Rate'], cLiq: ['מפת חום חיסולים (3 ימים)', 'Liquidation heatmap (3d)'], cAdrbal: ['כתובות עם יתרה', 'Addresses with Balance'], cEf: ['רצפת עלות החשמל (כרייה)', 'Electric Floor Cost'], cBreadth: ['רוחב שוק (מעל ממוצע 200 יום)', 'Market breadth (above 200-day)'], cCowen: ['תנאי התחתית של כהן', "Cowen's bottom conditions"], cMapH: ['מפת חום של הקריפטו (TradingView)', 'Crypto heatmap (TradingView)'], cMapNote: ['גודל הריבוע = שווי השוק, הצבע = השינוי ב-24 השעות האחרונות (ירוק עלייה, אדום ירידה). בסרגל העליון של המפה אפשר להחליף גודל, צבע וסינון (בלי ביטקוין, בלי מטבעות יציבים, DeFi), ולחיצה על ריבוע מגדילה אותו. הנתונים חיים מ-TradingView.', 'Block size = market cap, colour = the 24-hour change (green up, red down). The map\'s top bar switches size, colour and filter (without bitcoin, without stablecoins, DeFi), and clicking a block zooms in. Live data from TradingView.'], cFloors: ['רצפות מחיר (עלות המחזיקים)', 'Price floors (holder cost basis)'], cRloss: ['הפסד ממומש (כניעה)', 'Realized loss (capitulation)'], cEtf: ['זרימות ETF (חודש)', 'ETF flows (month)'], cRisk: ['סיכון ביטקוין (0–1)', 'Bitcoin risk (0–1)'], cMacro: ['לוח מאקרו (FRED)', 'Macro board (FRED)'], cNupl: ['NUPL', 'NUPL'], cRsi: ['RSI שבועי', 'Weekly RSI'],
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
    risk: [['סיכון (Risk)', 'מודל סיכון 0–1 בהשראת Into The Cryptoverse: איפה אנחנו במחזור, מה קרה היסטורית מכל רמת סיכון, ורגרסיה לוגריתמית.'], ['Risk', 'A 0–1 risk model inspired by Into The Cryptoverse: where we are in the cycle, what happened from each risk level, and logarithmic regression.']],
    cycles: [['מחזורים', 'איפה אנחנו במחזור של 4 שנים: תשואה מתחתית המחזור, שנות המחזור, ימים מאז ירידה של 30%, שווי שוק הקריפטו מול המגמה וקורלציות.'], ['Cycles', 'Where we are in the 4-year cycle: ROI from the cycle low, cycle years, days since a 30% fall, total crypto market cap vs trend and correlations.']],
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
