/* heatmap.js — מפת חום (heatmap.html), v4 (2026-12-08, Moshe): the official free TradingView heatmap widgets for stocks, ETFs and crypto,
 * with a control bar built like TradingView's own page: a title menu to switch map, then Source / Size / Colour / Grouping menus,
 * "Open in screener", full screen, settings and "open on TradingView". Every button and every menu item has a hover pop-up that
 * explains what it means. Choices are saved (localStorage 'hm-cfg-v2'). Option ids were checked one by one against the live widget
 * (an invalid id silently falls back to the widget default, which shows in the widget's own top bar).
 * The widget's container must be a ".tradingview-widget-container" inside a parent with a fixed height (otherwise it stays blank).
 */
(function () {
  'use strict';
  const I = window.I18N;
  Object.assign(I.UI, {
    navHeat: ['מפת חום', 'Heatmap'],
    hmTitle: ['מפת חום', 'Heatmap'],
    hmTagline: ['כל השוק במבט אחד: ריבוע לכל מניה, קרן או מטבע, גודל לפי שווי או נפח, צבע לפי השינוי. נתונים חיים מ-TradingView.', 'The whole market at a glance: a block per stock, fund or coin, sized by value or volume, coloured by change. Live data from TradingView.'],
    hmSrc: ['מקור הנתונים והמפה: ווידג\'ט רשמי וחינמי של', 'Data and map: the official free widget of'],
  });
  const he = () => I.lang === 'he', W = (a, b) => (he() ? a : b);
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  // [id, Hebrew label, English label, Hebrew tip, English tip]
  const PERF = [
    ['Perf.W', 'ביצועים שבוע, %', 'Performance 1W, %', 'כמה המחיר השתנה בשבוע האחרון. מראה את המגמה הקצרה, בלי הרעש של יום אחד.', 'Price change over the last week. Shows the short trend without one day\'s noise.'],
    ['Perf.1M', 'ביצועים חודש, %', 'Performance 1M, %', 'השינוי בחודש האחרון: מי מוביל ומי מפגר בטווח הבינוני.', 'Change over the last month: who leads and who lags in the medium term.'],
    ['Perf.3M', 'ביצועים 3 חודשים, %', 'Performance 3M, %', 'השינוי ברבעון האחרון. טוב לזיהוי רוטציה בין סקטורים או מטבעות.', 'Change over the last quarter. Good for spotting rotation between sectors or coins.'],
    ['Perf.6M', 'ביצועים 6 חודשים, %', 'Performance 6M, %', 'השינוי בחצי השנה האחרונה: המגמה הארוכה.', 'Change over the last six months: the longer trend.'],
    ['Perf.YTD', 'ביצועים מתחילת השנה, %', 'Performance YTD, %', 'השינוי מאז 1 בינואר. כך משווים "מי ניצח השנה".', 'Change since 1 January: "who is winning this year".'],
    ['Perf.Y', 'ביצועים שנה, %', 'Performance 1Y, %', 'השינוי ב-12 החודשים האחרונים.', 'Change over the last 12 months.'],
  ];
  // ---- stock sources: every country and index of TradingView's own "Source" menu (ids read from TradingView's widget code) ----
  const STOCK_GROUPS = [["Israel", "ישראל", "Israel", "🇮🇱", ["TA35", "TA125", "AllIL"]], ["USA", "ארה\"ב", "USA", "🇺🇸", ["NASDAQ100", "NASDAQCOMPOSITE", "DJCA", "DJDJI", "DJDJT", "DJDJU", "NASDAQBKX", "TVCRUI", "TVCRUT", "TVCRUA", "SPX500", "AllUSA"]], ["Australia", "אוסטרליה", "Australia", "🇦🇺", ["ASX200", "AllAU"]], ["UAE", "איחוד האמירויות", "UAE", "🇦🇪", ["ADXFADX15"]], ["Italy", "איטליה", "Italy", "🇮🇹", ["FTSEMIB", "AllIT"]], ["Indonesia", "אינדונזיה", "Indonesia", "🇮🇩", ["IDX30", "IDXBUMN20", "SRIKEHATI", "IDXHIDIV20", "AllID"]], ["Iceland", "איסלנד", "Iceland", "🇮🇸", ["OMXICEOMXI15", "AllIS"]], ["Estonia", "אסטוניה", "Estonia", "🇪🇪", ["OMXTSEOMXTGI", "AllEE"]], ["Argentina", "ארגנטינה", "Argentina", "🇦🇷", ["BCBAIMV", "AllAR"]], ["Brazil", "ברזיל", "Brazil", "🇧🇷", ["IBOV", "IBXL", "AllBR"]], ["Germany", "גרמניה", "Germany", "🇩🇪", ["DAX", "MDAX", "SDAX", "TECDAX", "AllDE"]], ["Denmark", "דנמרק", "Denmark", "🇩🇰", ["OMXCOPOMXC25", "AllDK"]], ["SouthKorea", "דרום קוריאה", "South Korea", "🇰🇷", ["KOSPI", "KOSPI200", "KOSDAQ", "KOSDAQ150", "AllKR"]], ["India", "הודו", "India", "🇮🇳", ["SENSEX"]], ["HongKong", "הונג קונג", "Hong Kong", "🇭🇰", ["HSTECH", "HSCEI"]], ["Hungary", "הונגריה", "Hungary", "🇭🇺", ["BETBUX", "AllHU"]], ["Venezuela", "ונצואלה", "Venezuela", "🇻🇪", ["BVCVIBC", "BVCVIFINANCIE", "BVCVIINDUSTR", "AllVE"]], ["Greece", "יוון", "Greece", "🇬🇷", ["ATHEXGD", "ATHEXFTSEA", "ATHEXFTSEM", "ATHEXFTSE", "AllGRC"]], ["Kuwait", "כווית", "Kuwait", "🇰🇼", ["KSEBKA", "KSEBKM50", "KSEBKM", "KSEBKP", "AllKW"]], ["Latvia", "לטביה", "Latvia", "🇱🇻", ["OMXRSEOMXRGI", "AllLV"]], ["Lithuania", "ליטא", "Lithuania", "🇱🇹", ["OMXVSEOMXVGI", "AllLT"]], ["Egypt", "מצרים", "Egypt", "🇪🇬", ["EGXEGX30", "AllEG"]], ["Mexico", "מקסיקו", "Mexico", "🇲🇽", ["F4GBIVA", "FTBIVA"]], ["Morocco", "מרוקו", "Morocco", "🇲🇦", ["CSEMAMASI", "AllMA"]], ["Nigeria", "ניגריה", "Nigeria", "🇳🇬", ["NSENGNGX30", "AllNGA"]], ["Spain", "ספרד", "Spain", "🇪🇸", ["IBEX35", "BMEIS", "BMEICC", "BMEINDGRO15", "BMEINDGROAS", "AllES"]], ["Poland", "פולין", "Poland", "🇵🇱", ["GPWWIG20", "AllPO"]], ["Finland", "פינלנד", "Finland", "🇫🇮", ["HELSINKI25", "AllFI"]], ["Pakistan", "פקיסטן", "Pakistan", "🇵🇰", ["PSXBKTI", "PSXJSMFI", "PSXKMI30", "PSXKMIALLSHR", "PSXKSE30", "PSXKSE100", "PSXALLSHR", "PSXMZNPI", "PSXNBPPGI", "PSXNITPGI", "PSXOGTI", "PSXUPP9", "AllPK"]], ["Chile", "צ'ילה", "Chile", "🇨🇱", ["AllCL"]], ["Colombia", "קולומביה", "Colombia", "🇨🇴", ["BVCICAP", "AllCO"]], ["Canada", "קנדה", "Canada", "🇨🇦", ["AllCA"]], ["Cyprus", "קפריסין", "Cyprus", "🇨🇾", ["CSECYALTE", "CSECYMAIN", "CSECYGEN", "CSECYHOTEL", "CSECYFTSE20", "AllCY"]], ["Romania", "רומניה", "Romania", "🇷🇴", ["BVBBET", "AllRO"]], ["Sweden", "שוודיה", "Sweden", "🇸🇪", ["OMXS30", "AllSWE"]], ["Switzerland", "שווייץ", "Switzerland", "🇨🇭", ["SIXSMI", "AllCHE"]]];
  const IDX_EN = {"BCBAIMV": "S&P MERVAL Index", "ASX200": "S&P/ASX 200 Index", "IBOV": "Bovespa Index", "IBXL": "Brazil 50 Index", "BVCICAP": "MSCI COLCAP Index", "CSECYALTE": "CSE Alternative Market Index", "CSECYGEN": "CSE General Index", "CSECYHOTEL": "CSE Hotels Index", "CSECYFTSE20": "FTSE/CySE 20 Index", "OMXCOPOMXC25": "OMX Copenhagen 25 Index", "EGXEGX30": "EGX 30 Index", "OMXTSEOMXTGI": "OMX Tallinn Gross Index", "HELSINKI25": "OMX Helsinki 25 Index", "DAX": "DAX Index", "MDAX": "MDAX Index", "SDAX": "SDAX Index", "TECDAX": "TecDAX Index", "ATHEXGD": "ATHEX Composite Index", "ATHEXFTSEA": "FTSE/ATHEX Market Index", "ATHEXFTSEM": "FTSE/ATHEX Mid Cap Index", "ATHEXFTSE": "FTSE/ATHEX Large Cap Index", "HSTECH": "Hang Seng Tech Index", "HSCEI": "Hang Seng China Enterprises Index", "BETBUX": "Budapest Stock Exchange Index", "OMXICEOMXI15": "OMX Iceland 15 Index", "SENSEX": "S&P BSE SENSEX Index", "IDX30": "IDX 30 Index", "IDXBUMN20": "IDX BUMN20 Index", "SRIKEHATI": "SRI-KEHATI", "IDXHIDIV20": "IDX High Dividend 20 Index", "TA35": "TA-35 Index", "TA125": "TA-125 Index", "FTSEMIB": "FTSE MIB Index", "KSEBKA": "Boursa Kuwait All Share Index", "KSEBKM50": "Boursa Kuwait Main Market 50 Index", "KSEBKM": "Boursa Kuwait Main Market Index", "KSEBKP": "Boursa Kuwait Premier Market Index", "OMXRSEOMXRGI": "OMX Riga Gross Index", "OMXVSEOMXVGI": "OMX Vilnius Gross Index", "F4GBIVA": "FTSE4Good BIVA Index", "FTBIVA": "FTSE BIVA Index", "NSENGNGX30": "NGX 30 Index", "PSXBKTI": "PSX Banking Sector Tradable Index", "PSXJSMFI": "JS Momentum Factor Index", "PSXKMI30": "KMI 30 Index", "PSXKMIALLSHR": "PSX-KMI All Share Index", "PSXKSE30": "KSE 30 Index", "PSXKSE100": "KSE 100 Index", "PSXALLSHR": "KSE All Share Index", "PSXMZNPI": "Meezan Pakistan Index", "PSXNBPPGI": "NBP Pakistan Growth Index", "PSXNITPGI": "NIT Pakistan Gateway Index", "PSXOGTI": "PSX Oil & Gas Tradable Sector Index", "PSXUPP9": "UBL Pakistan Enterprise Index", "GPWWIG20": "WIG20 Index", "BVBBET": "Bucharest Exchange Trading Index", "KOSPI": "KOSPI Composite Index", "KOSPI200": "KOSPI 200 Index", "KOSDAQ": "KOSDAQ Composite Index", "KOSDAQ150": "KOSDAQ 150 Index", "IBEX35": "IBEX 35 Index", "BMEIS": "IBEX Small Cap Index", "BMEICC": "IBEX Medium Cap Index", "BMEINDGRO15": "IBEX Growth Market 15 Index", "BMEINDGROAS": "IBEX Growth Market All Share Index", "OMXS30": "OMX Stockholm 30 Index", "SIXSMI": "Swiss Market Index", "ADXFADX15": "FTSE ADX 15 Index", "SPX500": "S&P 500 Index", "NASDAQ100": "NASDAQ 100 Index", "NASDAQCOMPOSITE": "NASDAQ Composite Index", "DJCA": "Dow Jones Composite Average Index", "DJDJI": "Dow Jones Industrial Average Index", "DJDJT": "Dow Jones Transportation Average Index", "DJDJU": "Dow Jones Utility Average Index", "NASDAQBKX": "KBW NASDAQ Bank Index", "TVCRUI": "Russell 1000 Index", "TVCRUT": "Russell 2000 Index", "TVCRUA": "Russell 3000 Index", "BVCVIFINANCIE": "Financial Index", "BVCVIBC": "IBC index", "BVCVIINDUSTR": "Industrial Index", "CSEMAMASI": "MASI Index"};
  IDX_EN.CSECYMAIN = 'CSE Main Market Index';
  const US_ITEMS = [
          ['SPX500', 'מדד S&P 500', 'S&P 500 Index', '500 החברות הגדולות בארה"ב. המדד המרכזי של השוק האמריקאי.', 'The 500 largest US companies. The main US market index.'],
          ['NASDAQ100', 'מדד נאסד"ק 100', 'Nasdaq-100 Index', '100 החברות הגדולות בנאסד"ק, בעיקר טכנולוגיה. ביטקוין זז הרבה פעמים יחד איתו.', 'The 100 largest Nasdaq companies, mostly tech. Bitcoin often moves with it.'],
          ['NASDAQCOMPOSITE', 'מדד נאסד"ק המורכב', 'Nasdaq Composite Index', 'כל המניות בנאסד"ק, כולל חברות קטנות.', 'Every Nasdaq-listed stock, including small companies.'],
          ['DJDJI', 'דאו ג\'ונס תעשייתי', 'Dow Jones Industrial Average', '30 חברות ענק ותיקות. מדד "השוק הישן".', '30 large, established companies. The "old economy" index.'],
          ['DJCA', 'דאו ג\'ונס המורכב', 'Dow Jones Composite Average', 'שילוב של דאו התעשייתי, התחבורה והתשתיות.', 'The industrial, transport and utility Dow averages combined.'],
          ['DJDJT', 'דאו ג\'ונס תחבורה', 'Dow Jones Transportation Average', 'חברות תחבורה ומשלוחים. נחשב סמן מוקדם לכלכלה.', 'Transport and shipping companies. Seen as an early economic signal.'],
          ['DJDJU', 'דאו ג\'ונס תשתיות', 'Dow Jones Utility Average', 'חברות חשמל, גז ומים. סקטור הגנתי שעולה כשהשוק פוחד.', 'Power, gas and water companies. A defensive sector that rises when the market is afraid.'],
          ['NASDAQBKX', 'KBW נאסד"ק בנקים', 'KBW NASDAQ Bank Index', 'הבנקים הגדולים בארה"ב. לחץ כאן מסמן לחץ במערכת הפיננסית.', 'The big US banks. Stress here signals stress in the financial system.'],
          ['TVCRUI', 'ראסל 1000', 'Russell 1000 Index', '1,000 החברות הגדולות בארה"ב.', 'The 1,000 largest US companies.'],
          ['TVCRUT', 'ראסל 2000', 'Russell 2000 Index', '2,000 חברות קטנות. רגיש לריבית ולנזילות, כמו הקריפטו.', '2,000 small companies. Sensitive to rates and liquidity, like crypto.'],
          ['TVCRUA', 'ראסל 3000', 'Russell 3000 Index', 'כמעט כל השוק האמריקאי.', 'Almost the whole US market.'],
          ['AllUSA', 'כל החברות בארה"ב', 'All US companies', 'כל המניות הנסחרות בארה"ב. מפה גדולה מאוד.', 'Every US-listed stock. A very large map.'],
  ];
  const IDX_HE = { TA35: 'מדד ת"א 35', TA125: 'מדד ת"א 125' };
  function stockSources() {
    const out = [];
    STOCK_GROUPS.forEach(([, cHe, cEn, flag, ids]) => {
      out.push(['#h', flag + ' ' + cHe, flag + ' ' + cEn]);
      ids.forEach((id) => {
        const us = US_ITEMS.find((x) => x[0] === id); if (us) { out.push(us.concat([flag])); return; }
        if (/^All/.test(id)) { out.push([id, 'כל החברות ב' + cHe, 'All ' + cEn + ' companies', 'כל המניות שנסחרות ב' + cHe + '. מפה גדולה.', 'Every stock listed in ' + cEn + '. A large map.', flag]); return; }
        const en = IDX_EN[id] || id;
        out.push([id, IDX_HE[id] || en, en, 'מניות המדד ' + (IDX_HE[id] || en) + ' (' + cHe + ').', 'The stocks of the ' + en + ' (' + cEn + ').', flag]);
      });
    });
    return out;
  }
  // ---- ETF sources: every country of TradingView's ETF heatmap ----
  const ETF_C = [['AllILEtf', 'ישראל', 'Israel', '🇮🇱'], ['AllUSEtf', 'ארה"ב', 'USA', '🇺🇸'], ['AllAUEtf', 'אוסטרליה', 'Australia', '🇦🇺'], ['AllAREEtf', 'איחוד האמירויות', 'UAE', '🇦🇪'], ['AllITEtf', 'איטליה', 'Italy', '🇮🇹'],
    ['AllUKEtf', 'בריטניה', 'United Kingdom', '🇬🇧'], ['AllDEEtf', 'גרמניה', 'Germany', '🇩🇪'], ['AllHKEtf', 'הונג קונג', 'Hong Kong', '🇭🇰'], ['AllINEtf', 'הודו', 'India', '🇮🇳'], ['AllNLEtf', 'הולנד', 'Netherlands', '🇳🇱'], ['AllVNEtf', 'וייטנאם', 'Vietnam', '🇻🇳'],
    ['AllTWEtf', 'טאיוואן', 'Taiwan', '🇹🇼'], ['AllJPEtf', 'יפן', 'Japan', '🇯🇵'], ['AllLUEtf', 'לוקסמבורג', 'Luxembourg', '🇱🇺'], ['AllMYEtf', 'מלזיה', 'Malaysia', '🇲🇾'], ['AllNZEtf', 'ניו זילנד', 'New Zealand', '🇳🇿'], ['AllSGPEtf', 'סינגפור', 'Singapore', '🇸🇬'],
    ['AllESEtf', 'ספרד', 'Spain', '🇪🇸'], ['AllFREtf', 'צרפת', 'France', '🇫🇷'], ['AllCAEtf', 'קנדה', 'Canada', '🇨🇦'], ['AllROEtf', 'רומניה', 'Romania', '🇷🇴'], ['AllCHEEtf', 'שווייץ', 'Switzerland', '🇨🇭'], ['AllTHEtf', 'תאילנד', 'Thailand', '🇹🇭']]
    .map(([id, h, e, f]) => [id, h, e, 'כל קרנות הסל שנסחרות ב' + h + '.', 'Every ETF listed in ' + e + '.', f]);
  const VOLS = (what, whatEn) => [
    ['volume', 'נפח 1D', 'Volume 1D', 'גודל לפי מספר היחידות שנסחרו היום: איפה יש הכי הרבה פעילות.', 'Size by units traded today: where the activity is.'],
    ['volume|1W', 'נפח 1W', 'Volume 1W', 'גודל לפי הנפח בשבוע האחרון: פעילות יציבה יותר, פחות תלויה ביום אחד.', 'Size by last week\'s volume: steadier, less tied to one day.'],
    ['volume|1M', 'נפח 1M', 'Volume 1M', 'גודל לפי הנפח בחודש האחרון.', 'Size by last month\'s volume.'],
    ['Value.Traded', 'מחיר * נפח (מחזור) 1D', 'Price * Volume (Turnover) 1D', 'גודל לפי סכום הכסף שנסחר היום. מראה איפה הכסף הגדול פעיל.', 'Size by the money traded today. Shows where big money is active.'],
    ['Value.Traded|1W', 'מחיר * נפח (מחזור) 1W', 'Price * Volume (Turnover) 1W', 'סכום הכסף שנסחר בשבוע האחרון.', 'Money traded over the last week.'],
    ['Value.Traded|1M', 'מחיר * נפח (מחזור) 1M', 'Price * Volume (Turnover) 1M', 'סכום הכסף שנסחר בחודש האחרון.', 'Money traded over the last month.'],
    ['mono', 'גודל אחיד', 'Mono size', 'כל ' + what + ' באותו גודל, כדי לראות את הצבע של כולם, גם הקטנים.', 'Every ' + whatEn + ' the same size, to see everyone\'s colour, small ones too.'],
  ];
  const VOLA = ['Volatility.D', 'תנודתיות 1D, %', 'Volatility 1D, %', 'כמה המחיר קפץ ביום בין הגבוה לנמוך. כחול חזק = תנודתי מאוד.', 'How far the price swung in a day between high and low. Strong blue = very volatile.'];
  const GAP = ['gap', 'גאפ, %', 'Gap, %', 'הפער בין מחיר הפתיחה היום לסגירה של אתמול. גאפ גדול = חדשות שהגיעו בלילה.', 'The gap between today\'s open and yesterday\'s close. A big gap = overnight news.'];
  const SHORT = [
    ['change|60', 'שינוי 1h, %', 'Change 1h, %', 'השינוי בשעה האחרונה. מראה תנועות חדות בזמן אמת.', 'Change over the last hour. Shows sharp moves in real time.'],
    ['change|240', 'שינוי 4h, %', 'Change 4h, %', 'השינוי ב-4 השעות האחרונות.', 'Change over the last 4 hours.'],
  ];
  const MAPS = {
    stocks: {
      title: ['מפת חום של הבורסה', 'Stock heatmap'], tip: ['מניות לפי מדד ומדינה, מקובצות לפי סקטור. מראה לאן הכסף זורם בשוק המניות, וכמה "סיכון פתוח" יש בשוק, שמשפיע גם על ביטקוין.', 'Stocks by index and country, grouped by sector. Shows where money flows in equities and how risk-on the market is, which also affects bitcoin.'],
      script: 'embed-widget-stock-heatmap.js', screener: 'https://www.tradingview.com/screener/', tvPage: 'https://www.tradingview.com/heatmap/stock/',
      def: { dataSource: 'SPX500', blockSize: 'market_cap_basic', blockColor: 'change', grouping: 'sector' },
      menus: {
        dataSource: stockSources(),
        blockSize: [['market_cap_basic', 'שווי שוק', 'Market cap', 'גודל הריבוע = שווי החברה. החברות הגדולות מקבלות את רוב המקום.', 'Block size = company value. The big companies take most of the space.']].concat(VOLS('מניה', 'stock')),
        blockColor: SHORT.concat([['change', 'שינוי 1D, %', 'Change 1D, %', 'השינוי היום לעומת הסגירה של אתמול. ברירת המחדל.', 'Today\'s change versus yesterday\'s close. The default.']], PERF, [
          ['premarket_change', 'שינוי טרום מסחר, %', 'Pre-market change, %', 'השינוי במסחר שלפני הפתיחה. מראה איך השוק צפוי להיפתח.', 'Change in pre-market trading. Shows how the market is likely to open.'],
          ['postmarket_change', 'שינוי אחרי המסחר, %', 'Post-market change, %', 'השינוי במסחר שאחרי הסגירה, למשל אחרי דוחות.', 'Change in after-hours trading, for example after earnings.'],
          ['relative_volume_10d_calc', 'נפח יחסי', 'Relative volume', 'הנפח היום לעומת הממוצע של 10 הימים האחרונים. כחול חזק = פי 2–3 מהרגיל: יש חדשות או עניין חריג.', 'Today\'s volume versus the 10-day average. Strong blue = 2–3× normal: news or unusual interest.'],
          VOLA, GAP]),
        grouping: [
          ['sector', 'סקטור', 'Sector', 'המניות מקובצות לפי ענף: טכנולוגיה, פיננסים, אנרגיה ועוד. רואים איזה ענף מוביל.', 'Stocks grouped by industry: tech, finance, energy and more. See which sector leads.'],
          ['no_group', 'ללא קיבוץ', 'No grouping', 'כל המניות ברמה אחת, בלי חלוקה לענפים.', 'All stocks on one level, without sectors.'],
        ],
      },
    },
    etf: {
      title: ['מפת ETF', 'ETF heatmap'], tip: ['קרנות סל לפי מדינה, מקובצות לפי סוג נכס: מניות, אג"ח, סחורות, קריפטו ועוד. מראה לאן זורם הכסף הגדול.', 'Exchange-traded funds by country, grouped by asset class: stocks, bonds, commodities, crypto and more. Shows where big money flows.'],
      script: 'embed-widget-etf-heatmap.js', screener: 'https://www.tradingview.com/etf-screener/', tvPage: 'https://www.tradingview.com/heatmap/etf/',
      def: { dataSource: 'AllUSEtf', blockSize: 'volume', blockColor: 'change', grouping: 'asset_class' },
      menus: {
        dataSource: ETF_C,
        blockSize: VOLS('קרן', 'fund'),
        blockColor: [['change', 'שינוי 1D, %', 'Change 1D, %', 'השינוי היום לעומת הסגירה של אתמול.', 'Today\'s change versus yesterday\'s close.']].concat(PERF, [
          ['nav_total_return.1M', 'תשואה כוללת לפי NAV 1M, %', 'NAV total return 1M, %', 'התשואה של הנכסים שהקרן מחזיקה בחודש האחרון, כולל דיבידנדים. מודד את הקרן עצמה, לא רק את המחיר בבורסה.', 'The return of the fund\'s holdings over the last month, dividends included. Measures the fund itself, not just its market price.'],
          ['nav_total_return.3M', 'תשואה כוללת לפי NAV 3M, %', 'NAV total return 3M, %', 'אותה תשואה כוללת, ל-3 חודשים.', 'The same total return over 3 months.'],
          ['nav_total_return.YTD', 'תשואה כוללת לפי NAV מתחילת השנה, %', 'NAV total return YTD, %', 'התשואה הכוללת מאז 1 בינואר.', 'Total return since 1 January.'],
          ['nav_total_return.1Y', 'תשואה כוללת לפי NAV שנה, %', 'NAV total return 1Y, %', 'התשואה הכוללת ב-12 החודשים האחרונים.', 'Total return over the last 12 months.'],
          ['nav_total_return.3Y', 'תשואה כוללת לפי NAV 3 שנים, %', 'NAV total return 3Y, %', 'התשואה הכוללת ב-3 השנים האחרונות.', 'Total return over the last 3 years.'],
          ['weight_top_10', 'משקל 10 האחזקות הגדולות', 'Top 10 holdings weight', 'כמה אחוז מהקרן נמצא ב-10 האחזקות הגדולות שלה. גבוה = קרן מרוכזת, פחות מפוזרת.', 'What share of the fund sits in its 10 largest holdings. High = concentrated, less diversified.'],
          ['weight_top_25', 'משקל 25 האחזקות הגדולות', 'Top 25 holdings weight', 'אותו מדד ל-25 האחזקות הגדולות.', 'The same for the 25 largest holdings.'],
          VOLA,
          ['Volatility.M', 'תנודתיות 1M, %', 'Volatility 1M, %', 'התנודתיות הממוצעת בחודש האחרון.', 'Average volatility over the last month.'],
          ['beta_1_year', 'בטא שנה', 'Beta 1Y', 'כמה הקרן זזה ביחס לשוק כולו. 1 = כמו השוק, מעל 1 = זזה חזק יותר, מתחת ל-1 = רגועה יותר. מחושב על השנה האחרונה.', 'How much the fund moves relative to the whole market. 1 = like the market, above 1 = moves more, below 1 = calmer. Over the last year.'],
          ['beta_3_year', 'בטא 3 שנים', 'Beta 3Y', 'אותה בטא, מחושבת על 3 שנים.', 'The same beta, over 3 years.'],
          ['beta_5_year', 'בטא 5 שנים', 'Beta 5Y', 'אותה בטא, מחושבת על 5 שנים.', 'The same beta, over 5 years.'],
        ]),
        grouping: [
          ['asset_class', 'סוג נכסים', 'Asset class', 'הקרנות מקובצות לפי מה שהן מחזיקות: מניות, אג"ח, סחורות, מטבעות, קריפטו.', 'Funds grouped by what they hold: stocks, bonds, commodities, currencies, crypto.'],
          ['no_group', 'ללא קיבוץ', 'No grouping', 'כל הקרנות ברמה אחת.', 'All funds on one level.'],
        ],
      },
    },
    crypto: {
      title: ['מפת חום של מטבעות קריפטו', 'Crypto coins heatmap'], tip: ['כל מטבעות הקריפטו לפי שווי, בצבע של השינוי. בלי קיבוץ, כמו ב-TradingView.', 'All crypto coins by value, coloured by change. No grouping, as on TradingView.'],
      script: 'embed-widget-crypto-coins-heatmap.js', screener: 'https://www.tradingview.com/crypto-coins-screener/', tvPage: 'https://www.tradingview.com/heatmap/crypto/',
      def: { dataSource: 'Crypto', blockSize: 'market_cap_calc', blockColor: '24h_close_change|5' },
      menus: {
        dataSource: [
          ['Crypto', 'מטבעות קריפטו', 'Crypto coins', 'כל המטבעות. ביטקוין תופס את רוב המפה.', 'All coins. Bitcoin takes most of the map.'],
          ['CryptoWithoutBTC', 'מטבעות קריפטו (ללא ביטקוין)', 'Crypto coins (excluding Bitcoin)', 'בלי ביטקוין, כדי לראות את האלטים בגדול ומי מוביל ביניהם.', 'Without bitcoin, to see the alts large and who leads them.'],
          ['CryptoWithoutStable', 'מטבעות קריפטו (ללא מטבעות יציבים)', 'Crypto coins (excluding stablecoins)', 'בלי USDT, USDC ודומיהם, שלא זזים ותופסים מקום.', 'Without USDT, USDC and similar, which do not move and take space.'],
          ['#h', 'קטגוריות', 'Categories'],
          ['CryptoDeFi', 'DeFi', 'DeFi', 'מימון מבוזר: בורסות מבוזרות, הלוואות, נזילות.', 'Decentralised finance: DEXs, lending, liquidity.'],
          ['CryptoLayer1', 'שכבה 1 (Layer 1)', 'Layer 1', 'הרשתות הבסיסיות עצמן: ביטקוין, את\'ריום, סולנה ודומיהן.', 'The base networks themselves: bitcoin, ethereum, solana and similar.'],
          ['CryptoSmartContract', 'פלטפורמות חוזים חכמים', 'Smart contract platforms', 'רשתות שאפשר לבנות עליהן אפליקציות (חוזים חכמים).', 'Networks that run applications (smart contracts).'],
          ['CryptoAI', 'בינה מלאכותית (AI)', 'AI', 'מטבעות של פרויקטים בתחום הבינה המלאכותית.', 'Coins of artificial-intelligence projects.'],
          ['CryptoCEX', 'מטבעות בורסה מרכזית (CEX)', 'Centralized exchange tokens', 'המטבעות של הבורסות הגדולות, כמו BNB.', 'The tokens of the big exchanges, such as BNB.'],
          ['CryptoDEX', 'בורסות מבוזרות (DEX)', 'Decentralized exchanges', 'המטבעות של בורסות מבוזרות, כמו Uniswap.', 'Tokens of decentralised exchanges, such as Uniswap.'],
          ['CryptoGaming', 'גיימינג', 'Gaming', 'מטבעות של משחקים ועולמות וירטואליים.', 'Coins of games and virtual worlds.'],
          ['CryptoMeme', 'מטבעות מם', 'Meme coins', 'דוג\'קוין, שיבה ודומיהם. הכי ספקולטיביים: מראים כמה תיאבון לסיכון יש בשוק.', 'Dogecoin, Shiba and similar. The most speculative: show the market\'s risk appetite.'],
          ['CryptoRWA', 'נכסים מהעולם האמיתי (RWA)', 'Real-world assets', 'מטבעות שמייצגים נכסים אמיתיים: אג"ח, נדל"ן, סחורות.', 'Tokens that represent real assets: bonds, real estate, commodities.'],
          ['CryptoDePIN', 'תשתיות פיזיות מבוזרות (DePIN)', 'DePIN', 'רשתות של חומרה אמיתית (אחסון, תקשורת, מחשוב) שמתוגמלות במטבע.', 'Networks of real hardware (storage, connectivity, compute) rewarded with a token.'],
        ],
        blockSize: [
          ['market_cap_calc', 'שווי שוק', 'Market cap', 'גודל = כמה המטבע שווה היום (מחיר כפול כמות המטבעות במחזור).', 'Size = what the coin is worth today (price × circulating supply).'],
          ['market_cap_diluted_calc', 'שווי שוק מדולל (FD)', 'FD market cap', 'השווי אם כל המטבעות שעוד לא שוחררו היו בשוק. פער גדול מהשווי הרגיל = הרבה היצע עתידי שעלול ללחוץ על המחיר.', 'Value if every unreleased coin were on the market. A big gap = lots of future supply that may weigh on price.'],
          ['24h_vol|5', 'נפח 24h בדולרים', 'Volume 24h in USD', 'גודל לפי המסחר ב-24 השעות האחרונות: איפה הפעילות הכי חזקה עכשיו.', 'Size by trading over 24 hours: where activity is strongest now.'],
          ['mono', 'גודל אחיד', 'Mono size', 'כל מטבע באותו גודל, כדי לראות את רוחב השוק: האם רוב המפה ירוקה או אדומה.', 'Every coin the same size, to see market breadth: is most of the map green or red.'],
        ],
        blockColor: SHORT.concat([['24h_close_change|5', 'שינוי 24h, %', 'Change 24h, %', 'השינוי ב-24 השעות האחרונות. ברירת המחדל.', 'Change over the last 24 hours. The default.']], PERF, [
          ['24h_vol_change|5', 'שינוי בנפח 24h, %', 'Volume change 24h, %', 'כמה הנפח גדל או קטן לעומת אתמול. קפיצה בנפח מסמנת עניין חדש במטבע.', 'How much volume grew or shrank versus yesterday. A jump marks new interest in the coin.'],
          ['24h_vol|5', 'נפח 24h בדולרים', 'Volume 24h in USD', 'צבע לפי גודל המסחר ב-24 שעות: כחול חזק = נסחר הרבה.', 'Colour by 24-hour trading: strong blue = heavily traded.'],
          VOLA, GAP,
          ['open_interest', 'עסקאות פתוחות (Open Interest)', 'Open interest', 'שווי החוזים העתידיים הפתוחים על המטבע. גבוה = הרבה מינוף בשוק, וסכנה לתנועה חדה כשהם נסגרים.', 'Value of open futures contracts on the coin. High = lots of leverage, and risk of a sharp move when they close.'],
          ['liquidations_volume_24h', 'נפח חיסולים 24h', 'Liquidations volume 24h', 'כמה פוזיציות ממונפות נסגרו בכוח ב-24 שעות. גבוה = היה כאן "ניקוי" חד של לונגים או שורטים.', 'How many leveraged positions were force-closed in 24 hours. High = a sharp flush of longs or shorts.'],
        ]),
      },
    },
  };
  // older saved ids → the official ones
  const ALIAS = { '24h_vol_cmc': '24h_vol|5', '24h_vol_change_cmc': '24h_vol_change|5' };
  const MENU_NAME = {
    dataSource: ['מקור', 'Source', 'מאיזה מדד או קבוצה לקחת את הנכסים שבמפה.', 'Which index or group the map\'s assets come from.'],
    blockSize: ['גודל', 'Size', 'מה קובע את גודל כל ריבוע.', 'What sets each block\'s size.'],
    blockColor: ['צבע', 'Colour', 'מה קובע את הצבע: ירוק = עלייה, אדום = ירידה (בנפח יחסי ובתנודתיות: כחול חזק = גבוה).', 'What sets the colour: green = up, red = down (for relative volume and volatility: strong blue = high).'],
    grouping: ['קיבוץ', 'Grouping', 'איך הנכסים מחולקים לקבוצות במפה.', 'How the assets are grouped on the map.'],
  };
  const PRESETS = {
    stocks: [
      [['📅 S&P 500 היום', '📅 S&P 500 today'], { dataSource: 'SPX500', blockSize: 'market_cap_basic', blockColor: 'change', grouping: 'sector' }, ['כל השוק האמריקאי היום, לפי סקטורים.', 'The whole US market today, by sector.']],
      [['💻 נאסד"ק 100 היום', '💻 Nasdaq 100 today'], { dataSource: 'NASDAQ100', blockSize: 'market_cap_basic', blockColor: 'change', grouping: 'sector' }, ['מניות הטכנולוגיה, שביטקוין זז הרבה פעמים יחד איתן.', 'The tech stocks bitcoin often moves with.']],
      [['🔥 נפח חריג', '🔥 Unusual volume'], { dataSource: 'SPX500', blockSize: 'market_cap_basic', blockColor: 'relative_volume_10d_calc', grouping: 'sector' }, ['איפה הנפח היום גבוה מהרגיל: חדשות ועניין חריג.', 'Where today\'s volume is above normal: news and unusual interest.']],
      [['🌅 טרום מסחר', '🌅 Pre-market'], { dataSource: 'SPX500', blockSize: 'market_cap_basic', blockColor: 'premarket_change', grouping: 'sector' }, ['איך השוק צפוי להיפתח.', 'How the market is likely to open.']],
      [['🗓 שבוע', '🗓 Week'], { blockColor: 'Perf.W' }, ['המגמה של השבוע האחרון.', 'The trend of the last week.']],
      [['📈 מתחילת השנה', '📈 Year to date'], { blockColor: 'Perf.YTD' }, ['מי ניצח השנה.', 'Who is winning this year.']],
      [['🇮🇱 ת"א 125', '🇮🇱 TA-125'], { dataSource: 'TA125', blockSize: 'market_cap_basic', blockColor: 'change', grouping: 'sector' }, ['הבורסה בתל אביב, לפי סקטורים.', 'The Tel Aviv Stock Exchange, by sector.']],
      [['🐣 חברות קטנות', '🐣 Small caps'], { dataSource: 'TVCRUT', blockSize: 'market_cap_basic', blockColor: 'change', grouping: 'sector' }, ['ראסל 2000: רגיש לריבית ולנזילות, כמו הקריפטו.', 'Russell 2000: sensitive to rates and liquidity, like crypto.']],
    ],
    etf: [
      [['📅 היום', '📅 Today'], { blockColor: 'change', grouping: 'asset_class', blockSize: 'volume' }, ['לאן זורם הכסף היום, לפי סוג נכס.', 'Where money flows today, by asset class.']],
      [['🗓 שבוע', '🗓 Week'], { blockColor: 'Perf.W' }, ['המגמה של השבוע.', 'The week\'s trend.']],
      [['📆 חודש', '📆 Month'], { blockColor: 'Perf.1M' }, ['המגמה של החודש.', 'The month\'s trend.']],
      [['📈 מתחילת השנה', '📈 Year to date'], { blockColor: 'Perf.YTD' }, ['מי ניצח השנה.', 'Who is winning this year.']],
      [['💰 איפה הכסף הגדול', '💰 Where big money trades'], { blockSize: 'Value.Traded', blockColor: 'change' }, ['גודל לפי סכום הכסף שנסחר היום.', 'Size by the money traded today.']],
      [['⚖ בטא', '⚖ Beta'], { blockColor: 'beta_1_year' }, ['אילו קרנות זזות חזק יותר מהשוק.', 'Which funds move more than the market.']],
    ],
    crypto: [
      [['📅 היום', '📅 Today'], { dataSource: 'Crypto', blockSize: 'market_cap_calc', blockColor: '24h_close_change|5' }, ['כל השוק ב-24 השעות האחרונות.', 'The whole market over 24 hours.']],
      [['⚡ השעה האחרונה', '⚡ Last hour'], { dataSource: 'Crypto', blockColor: 'change|60' }, ['תנועות חדות בזמן אמת.', 'Sharp moves in real time.']],
      [['🗓 שבוע', '🗓 Week'], { blockColor: 'Perf.W' }, ['המגמה של השבוע.', 'The week\'s trend.']],
      [['🪙 אלטים בלבד', '🪙 Alts only'], { dataSource: 'CryptoWithoutBTC', blockSize: 'market_cap_calc', blockColor: '24h_close_change|5' }, ['מי מוביל בין האלטים.', 'Who leads among the alts.']],
      [['📊 שינוי בפעילות המסחר', '📊 Change in trading activity'], { dataSource: 'CryptoWithoutStable', blockSize: '24h_vol|5', blockColor: '24h_vol_change|5' }, ['גודל הריבוע = כמה דולרים נסחרו במטבע ב-24 השעות האחרונות. הצבע והמספר = בכמה אחוז המסחר הזה גדל או קטן לעומת 24 השעות שלפני כן. זה לא כסף שנכנס או יוצא מהמטבע ולא שינוי במחיר: מינוס 32% בביטקוין אומר שהיום סחרו בו בשליש פחות מאתמול.', 'Block size = dollars traded in the coin over the last 24 hours. Colour and number = how much that trading grew or shrank versus the 24 hours before. Not money entering or leaving and not a price change: −32% on bitcoin means it traded a third less than the day before.']],
      [['🌪 תנודתיות', '🌪 Volatility'], { dataSource: 'CryptoWithoutStable', blockSize: 'market_cap_calc', blockColor: 'Volatility.D' }, ['מי זז הכי חזק היום.', 'Who moves the most today.']],
      [['🎯 מינוף פתוח', '🎯 Open leverage'], { href: 'liq.html#lev' }, ['עובר לעמוד "חיסולים ומינוף": כמה מינוף יש על כל מטבע (עסקאות פתוחות, יחס לשווי השוק, מימון, לונג/שורט).', 'Opens the "Liquidations & leverage" page: how much leverage sits on each coin (open interest, ratio to market cap, funding, long/short).']],
      [['💥 חיסולים', '💥 Liquidations'], { href: 'liq.html#feed' }, ['עובר לעמוד "חיסולים ומינוף": כל חיסול בזמן אמת, באיזה מטבע, לונג או שורט, באיזה מחיר ובאיזה גודל.', 'Opens the "Liquidations & leverage" page: every liquidation live, which coin, long or short, at what price and size.']],
      [['🐸 מטבעות מם', '🐸 Meme coins'], { dataSource: 'CryptoMeme', blockSize: 'market_cap_calc', blockColor: '24h_close_change|5' }, ['מדד התיאבון לסיכון: כשהמם רצים, השוק חמדן.', 'A risk-appetite gauge: when memes run, the market is greedy.']],
      [['🔲 כל מטבע שווה', '🔲 Every coin equal'], { dataSource: 'CryptoWithoutStable', blockSize: 'mono', blockColor: '24h_close_change|5' }, ['רוחב השוק: האם רוב המפה ירוקה או אדומה.', 'Market breadth: is most of the map green or red.']],
    ],
  };

  const KEY = 'hm-cfg-v2';
  let cfg; try { cfg = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { cfg = null; }
  if (!cfg) { let old = null; try { old = JSON.parse(localStorage.getItem('hm-cfg-v1') || 'null'); } catch (_) { /* ignore */ } cfg = { market: old && old.market && MAPS[old.market] ? old.market : 'crypto', theme: old && old.theme || 'light', tall: !!(old && old.tall) }; }
  Object.keys(MAPS).forEach((k) => { cfg[k] = Object.assign({}, MAPS[k].def, cfg[k]); ['blockSize', 'blockColor'].forEach((f) => { if (ALIAS[cfg[k][f]]) cfg[k][f] = ALIAS[cfg[k][f]]; }); });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) { /* ignore */ } };

  // ---------- hover pop-ups ----------
  const tipBox = el('div', 'hm-tip'); tipBox.hidden = true; document.body.append(tipBox);
  function tip(node, title, text) {
    node.addEventListener('mouseenter', () => { tipBox.innerHTML = (title ? '<b>' + title + '</b>' : '') + '<span>' + text + '</span>'; tipBox.hidden = false; const r = node.getBoundingClientRect(), w = Math.min(320, window.innerWidth - 16);
      tipBox.style.width = w + 'px'; let left = he() ? r.right - w : r.left; left = Math.max(8, Math.min(left, window.innerWidth - w - 8)); tipBox.style.left = left + 'px'; tipBox.style.top = (r.bottom + 6 + window.scrollY) + 'px'; });
    node.addEventListener('mouseleave', () => { tipBox.hidden = true; });
  }
  let openMenu = null;
  document.addEventListener('click', (e) => { if (openMenu && !openMenu.contains(e.target)) { openMenu.classList.remove('open'); openMenu = null; } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openMenu) { openMenu.classList.remove('open'); openMenu = null; } });

  // a TradingView-style dropdown: [icon] label ▾, list of items with check mark, group headings ('#h'), a search box for long lists,
  // and a hover tip on the button and on every item
  function dropdown(icon, label, head, items, current, onPick, cls) {
    const wrap = el('div', 'hm-dd' + (cls ? ' ' + cls : ''));
    const btn = el('button', 'hm-dd-btn'); btn.type = 'button'; btn.innerHTML = (icon ? '<i>' + icon + '</i>' : '') + '<span>' + label + '</span><em>▾</em>';
    if (head) tip(btn, head[0], head[1]);
    const list = el('div', 'hm-dd-list');
    if (head && head[2]) list.append(el('div', 'hm-dd-h', head[2]));
    const rows = [];
    let search = null;
    if (items.filter((x) => x[0][0] !== '#').length > 14) {
      search = el('input', 'hm-dd-search'); search.type = 'search'; search.placeholder = W('חיפוש: מדינה, מדד, קטגוריה…', 'Search: country, index, category…');
      search.addEventListener('click', (e) => e.stopPropagation());
      search.addEventListener('input', () => { const q = search.value.trim().toLowerCase(); let H = null, h = null;
        rows.forEach((r) => { if (r.lvl === 1) { H = r; r.any = false; h = null; } else if (r.lvl === 2) { h = r; r.any = false; } });
        H = null; h = null;
        rows.forEach((r) => { if (r.lvl === 1) { H = r; h = null; return; } if (r.lvl === 2) { h = r; return; }
          const hit = !q || r.txt.includes(q) || (h && h.txt.includes(q)) || (H && H.txt.includes(q)); r.node.hidden = !hit; if (hit) { if (h) h.any = true; if (H) H.any = true; } });
        rows.forEach((r) => { if (r.lvl) r.node.hidden = !!q && !r.any; }); });
      list.append(search);
    }
    items.forEach((it) => {
      if (it[0] === '#h' || it[0] === '#H') { const h = el('div', it[0] === '#H' ? 'hm-dd-g hm-dd-G' : 'hm-dd-g', he() ? it[1] : it[2]); rows.push({ lvl: it[0] === '#H' ? 1 : 2, node: h, txt: (it[1] + ' ' + it[2]).toLowerCase() }); list.append(h); return; }
      const b = el('button', 'hm-dd-item' + (it[0] === current ? ' on' : '')); b.type = 'button'; b.textContent = he() ? it[1] : it[2]; if (it[3]) tip(b, he() ? it[1] : it[2], he() ? it[3] : it[4]);
      b.addEventListener('click', (e) => { e.stopPropagation(); wrap.classList.remove('open'); openMenu = null; tipBox.hidden = true; onPick(it[0]); });
      rows.push({ node: b, txt: (it[0] + ' ' + it[1] + ' ' + it[2]).toLowerCase() }); list.append(b); });
    btn.addEventListener('click', (e) => { e.stopPropagation(); tipBox.hidden = true; const was = wrap.classList.contains('open'); if (openMenu) openMenu.classList.remove('open');
      if (!was) { wrap.classList.add('open'); openMenu = wrap; const on = list.querySelector('.hm-dd-item.on'); if (on) on.scrollIntoView({ block: 'nearest' }); if (search) search.focus({ preventScroll: true }); if (on) on.scrollIntoView({ block: 'center' }); } else openMenu = null; });
    wrap.append(btn, list); return wrap;
  }
  const label = (list, v) => { const o = list.find((x) => x[0] === v); return o ? (he() ? o[1] : o[2]) : v; };
  const iconBtn = (txt, t1, t2, fn, href) => { const b = el(href ? 'a' : 'button', 'hm-ic', txt); if (href) { b.href = href; b.target = '_blank'; b.rel = 'noopener'; } else b.type = 'button'; tip(b, t1, t2); if (fn) b.addEventListener('click', fn); return b; };

  function build() {
    const m = cfg.market, M = MAPS[m], c = cfg[m], bar = $('hm-groups'), pre = $('hm-presets');
    bar.replaceChildren(); pre.replaceChildren();
    // row 1: title menu (switch map) + icons, like TradingView
    const r1 = el('div', 'hm-row hm-head');
    r1.append(dropdown('', '<b class="hm-cap">' + W('מקור', 'Source') + ':</b> ' + W(M.title[0], M.title[1]), [W('מקור', 'Source'), W('בחירת השוק: בורסה (מניות), קרנות סל (ETF) או קריפטו.', 'Choose the market: stocks, ETFs or crypto.'), W('מקור', 'Source')],
      ['stocks', 'etf', 'crypto'].map((k) => [k, MAPS[k].title[0], MAPS[k].title[1], MAPS[k].tip[0], MAPS[k].tip[1]]), m, (v) => { cfg.market = v; save(); build(); widget(); }, 'hm-title-dd'));
    // the three maps also as always-visible tabs
    const tabs = el('div', 'seg-row hm-tabs');
    [['crypto', '🪙'], ['stocks', '🏢'], ['etf', '📊']].forEach(([k, ic]) => { const b = el('button', 'seg' + (k === m ? ' on' : ''), ic + ' ' + W(MAPS[k].title[0], MAPS[k].title[1])); b.type = 'button';
      tip(b, W(MAPS[k].title[0], MAPS[k].title[1]), W(MAPS[k].tip[0], MAPS[k].tip[1])); b.addEventListener('click', () => { tipBox.hidden = true; cfg.market = k; save(); build(); widget(); }); tabs.append(b); });
    r1.append(tabs, el('span', 'hm-grow'));
    const fs = () => { const f = $('hm-frame'); if (document.fullscreenElement) document.exitFullscreen(); else if (f.requestFullscreen) f.requestFullscreen(); };
    const settings = dropdown('⚙', '', [W('הגדרות תצוגה', 'Display settings'), W('ערכת צבעים, גובה המפה, וחזרה לברירת המחדל.', 'Colour theme, map height, and back to defaults.')],
      [['theme', cfg.theme === 'dark' ? '☀️ ערכה בהירה' : '🌙 ערכה כהה', cfg.theme === 'dark' ? '☀️ Light theme' : '🌙 Dark theme', 'החלפה בין רקע בהיר לכהה.', 'Switch between a light and a dark background.'],
        ['tall', cfg.tall ? '↕ גובה רגיל' : '↕ מפה גבוהה', cfg.tall ? '↕ Normal height' : '↕ Tall map', 'מפה גבוהה מראה יותר ריבועים קטנים בבירור.', 'A tall map shows more small blocks clearly.'],
        ['reset', '↺ ברירת מחדל למפה הזו', '↺ Defaults for this map', 'מחזיר את המקור, הגודל, הצבע והקיבוץ להגדרות ההתחלתיות.', 'Resets source, size, colour and grouping to the starting settings.']], '',
      (v) => { if (v === 'theme') cfg.theme = cfg.theme === 'dark' ? 'light' : 'dark'; else if (v === 'tall') cfg.tall = !cfg.tall; else cfg[m] = Object.assign({}, M.def); save(); build(); widget(); }, 'hm-ic-dd');
    r1.append(iconBtn('⛶', W('מסך מלא', 'Full screen'), W('המפה על כל המסך. Esc ליציאה.', 'The map on the whole screen. Esc to exit.'), fs), settings,
      iconBtn('↗', W('פתיחה ב-TradingView', 'Open on TradingView'), W('אותה מפה באתר של TradingView, עם צילום מסך, שיתוף וכל הכלים שלהם.', 'The same map on TradingView\'s site, with screenshots, sharing and all their tools.'), null, M.tvPage));
    bar.append(r1);
    // row 2: Source / Size / Colour / Grouping menus + "Open in screener"
    const r2 = el('div', 'hm-row hm-tools'), Mn = M.menus;
    const add = (key, icon) => { if (!Mn[key]) return; const cur = key === 'blockSize' && c.blockSize === 'mono' ? 'mono' : c[key];
      r2.append(dropdown(icon, '<b class="hm-cap">' + W(MENU_NAME[key][0], MENU_NAME[key][1]) + ':</b> ' + label(Mn[key], cur), [W(MENU_NAME[key][0], MENU_NAME[key][1]), W(MENU_NAME[key][2], MENU_NAME[key][3]), W(MENU_NAME[key][0] + ' לפי', MENU_NAME[key][1] + ' by')], Mn[key], cur, (v) => { c[key] = v; save(); build(); widget(); })); };
    // Source menu covers all three maps: crypto categories, every stock exchange/index, every ETF country. Picking from another map switches to it.
    const srcIt = Mn.dataSource.find((x) => x[0] === c.dataSource), allSrc = [];
    [['crypto', '🪙'], ['stocks', '🏢'], ['etf', '📊']].forEach(([k, ic]) => { allSrc.push(['#H', ic + ' ' + MAPS[k].title[0], ic + ' ' + MAPS[k].title[1]]);
      MAPS[k].menus.dataSource.forEach((it) => allSrc.push(it[0] === '#h' ? it : [k + ':' + it[0]].concat(it.slice(1)))); });
    r2.append(dropdown(m === 'crypto' ? '🪙' : (srcIt && srcIt[5]) || '🌐', label(Mn.dataSource, c.dataSource),
      [W('מדד / קבוצה', 'Index / group'), W('מאיזה שוק, מדד או קבוצה לקחת את הנכסים שבמפה: קריפטו, כל הבורסות בעולם, או קרנות סל לפי מדינה. בחירה משוק אחר מחליפה את המפה.', 'Which market, index or group the assets come from: crypto, every stock exchange, or ETFs by country. Picking another market switches the map.'), W('מקור לפי', 'Source by')],
      allSrc, m + ':' + c.dataSource, (v) => { const i = v.indexOf(':'), k = v.slice(0, i); cfg.market = k; cfg[k].dataSource = v.slice(i + 1); save(); build(); widget(); })); add('blockSize', '⤢'); add('blockColor', '🟩'); add('grouping', '◎');
    r2.append(el('span', 'hm-grow'));
    const sc = el('a', 'hm-scr', W('◎ פתח בסורק', '◎ Open in screener')); sc.href = M.screener; sc.target = '_blank'; sc.rel = 'noopener';
    tip(sc, W('פתח בסורק', 'Open in screener'), W('הסורק של TradingView: טבלה של כל הנכסים במפה, עם סינון ומיון לפי עשרות נתונים.', 'TradingView\'s screener: a table of every asset on the map, filterable and sortable by dozens of fields.'));
    r2.append(sc); bar.append(r2);
    // quick views
    pre.append(el('span', 'hm-lbl', W('תצוגות מהירות', 'Quick views')));
    const ps = el('div', 'seg-row');
    PRESETS[m].forEach(([n, set, t0]) => { if (set.href) { const a = el('a', 'seg', (he() ? n[0] : n[1]) + ' ↗'); a.href = set.href; tip(a, he() ? n[0] : n[1], he() ? t0[0] : t0[1]); ps.append(a); return; } const same = Object.keys(set).every((k) => c[k] === set[k]); const b = el('button', 'seg' + (same ? ' on' : ''), he() ? n[0] : n[1]); b.type = 'button'; tip(b, he() ? n[0] : n[1], he() ? t0[0] : t0[1]);
      b.addEventListener('click', () => { Object.assign(c, set); save(); build(); widget(); }); ps.append(b); });
    pre.append(ps);
    help();
  }


  // deeper explanation of what the numbers on the blocks mean, shown under the bar for the chosen colour
  const DEEP = {
    '24h_vol_change|5': ['<b>מה המספרים אומרים:</b> בכמה אחוז השתנה <b>נפח המסחר</b> (כמה דולרים נקנו ונמכרו במטבע) ב-24 השעות האחרונות, לעומת 24 השעות שלפני כן. זה <b>לא</b> שינוי במחיר ו<b>לא</b> כסף שנכנס או יוצא מהמטבע: בכל עסקה יש קונה ומוכר, והכסף רק מחליף ידיים. למשל, <span dir="ltr">−32%</span> בביטקוין = היום סחרו בביטקוין בערך שליש פחות מאתמול. הכסף לא "הלך" למטבע אחר; פשוט פחות אנשים סוחרים. <b>איך משתמשים בזה:</b> כשכל המפה אדומה (כמו אחרי יום סוער או בסוף שבוע) השוק נרגע. מטבע בודד בירוק חזק (למשל <span dir="ltr">+200%</span>) = פתאום יש בו הרבה יותר מסחר מהרגיל: חדשות, רישום בבורסה או פאמפ. שווה לבדוק מה קרה, ולראות אם המחיר עולה או יורד יחד עם הנפח. עלייה במחיר עם עלייה בנפח = תנועה חזקה. עלייה במחיר עם נפח שיורד = תנועה חלשה.',
      '<b>What the numbers say:</b> how much <b>trading volume</b> (dollars bought and sold in the coin) changed over the last 24 hours versus the 24 hours before. It is <b>not</b> a price change and <b>not</b> money entering or leaving the coin: every trade has a buyer and a seller, money only changes hands. E.g. −32% on bitcoin = bitcoin traded about a third less than the day before. The money did not "go" to another coin; fewer people are trading. <b>How to use it:</b> an all-red map (after a stormy day or on weekends) = the market is calming down. A single coin in strong green (e.g. +200%) = suddenly much more trading than usual: news, a listing or a pump. Check what happened and whether price moves with the volume. Price up with volume up = a strong move; price up with falling volume = a weak move.'],
    '24h_vol|5': ['<b>מה המספרים אומרים:</b> כמה דולרים נסחרו במטבע ב-24 השעות האחרונות (קניות ומכירות). זה מראה איפה הפעילות, לא לאן הכסף זורם.', '<b>What the numbers say:</b> dollars traded in the coin over the last 24 hours (buys and sells). Shows where the activity is, not where money flows.'],
    open_interest: ['<b>מה המספרים אומרים:</b> השווי בדולרים של כל החוזים העתידיים הפתוחים על המטבע. זה מספר אחד לכל מטבע, בלי רמת המינוף ובלי מחירי החיסול. את הפירוט לכל מטבע (יחס לשווי השוק, מימון, לונג/שורט) יש בעמוד <a href="liq.html#lev">חיסולים ומינוף</a>.', '<b>What the numbers say:</b> dollar value of all open futures contracts on the coin. One number per coin, without leverage levels or liquidation prices. The per-coin detail (ratio to market cap, funding, long/short) is on the <a href="liq.html#lev">Liquidations & leverage</a> page.'],
    liquidations_volume_24h: ['<b>מה המספרים אומרים:</b> כמה דולרים של פוזיציות ממונפות נסגרו בכוח ב-24 השעות האחרונות, לונגים ושורטים יחד, בלי מחיר. מי חוסל ובאיזה מחיר, בזמן אמת: בעמוד <a href="liq.html#feed">חיסולים ומינוף</a>.', '<b>What the numbers say:</b> dollars of leveraged positions force-closed over the last 24 hours, longs and shorts together, without prices. Who was liquidated and at what price, live: on the <a href="liq.html#feed">Liquidations & leverage</a> page.'],
    relative_volume_10d_calc: ['<b>מה המספרים אומרים:</b> הנפח היום חלקי הנפח הממוצע של 10 הימים האחרונים. 1 = יום רגיל, 2 = פי שניים מהרגיל (יש עניין חריג), 0.5 = חצי מהרגיל.', '<b>What the numbers say:</b> today\'s volume divided by the 10-day average. 1 = a normal day, 2 = twice normal (unusual interest), 0.5 = half of normal.'],
  };

  function widget() {
    const m = cfg.market, M = MAPS[m], c = cfg[m], box = $('hm-box');
    box.innerHTML = '<div class="tradingview-widget-container__widget"></div>';
    $('hm-frame').classList.toggle('tall', !!cfg.tall); $('hm-frame').classList.toggle('dark', cfg.theme === 'dark');
    const conf = { locale: he() ? 'he_IL' : 'en', symbolUrl: new URL('chart.html', location.href).href /* a click opens our candlestick page */, colorTheme: cfg.theme,
      hasTopBar: false, isDataSetEnabled: false, isZoomEnabled: true, hasSymbolTooltip: true, isMonoSize: c.blockSize === 'mono', width: '100%', height: '100%',
      dataSource: c.dataSource, blockColor: c.blockColor };
    if (c.blockSize !== 'mono') conf.blockSize = c.blockSize; else conf.blockSize = M.def.blockSize;
    if (m === 'stocks') conf.exchanges = [];
    if (M.menus.grouping) conf.grouping = c.grouping;
    const s = document.createElement('script'); s.src = 'https://s3.tradingview.com/external-embedding/' + M.script; s.async = true; s.text = JSON.stringify(conf); box.appendChild(s);
    const ld = $('hm-loading'); ld.textContent = W('טוען את המפה מ-TradingView…', 'Loading the map from TradingView…'); ld.hidden = false; setTimeout(() => { ld.hidden = true; }, 3500);
    const Mn = M.menus, parts = [W(M.title[0], M.title[1]), label(Mn.dataSource, c.dataSource), W('גודל: ', 'size: ') + label(Mn.blockSize, c.blockSize), W('צבע: ', 'colour: ') + label(Mn.blockColor, c.blockColor)].concat(Mn.grouping ? [W('קיבוץ: ', 'grouping: ') + label(Mn.grouping, c.grouping)] : []);
    const it = Mn.blockColor.find((x) => x[0] === c.blockColor), dp = DEEP[c.blockColor], meaning = dp ? W(dp[0], dp[1]) : it ? '<b>' + W('מה המספרים אומרים: ', 'What the numbers say: ') + '</b>' + W(it[3], it[4]) : '';
    $('hm-now').innerHTML = W('מוצג עכשיו: ', 'Showing: ') + parts.join(' · ') + W('. מעבר עם העכבר על ריבוע מציג את הנתונים שלו, ולחיצה פותחת גרף נרות. הבחירות שלך נשמרות.', '. Hover a block for its data; click it for a candlestick chart. Your choices are saved.') + (meaning ? '<span class="hm-mean">' + meaning + '</span>' : '');
  }

  function help() {
    const h = $('hm-help'), P = (t) => '<p>' + t + '</p>';
    h.innerHTML = cfg.market === 'crypto' ? (he()
      ? P('<b>מה רואים:</b> כל ריבוע הוא מטבע. הגודל לפי מה שבחרת בשורה "גודל הריבוע" (ברירת מחדל: שווי שוק, ולכן ביטקוין הוא הריבוע הגדול). הצבע הוא השינוי במחיר בטווח שבחרת: ירוק עלייה, אדום ירידה, וככל שהצבע חזק יותר השינוי גדול יותר. הסולם בתחתית המפה מראה כמה אחוז כל צבע.') +
        P('<b>סינון:</b> "בלי ביטקוין" מגדיל את כל האלטים ומראה מי מוביל ביניהם. "בלי מטבעות יציבים" מוריד את USDT ו-USDC, שלא זזים ותופסים מקום. בנוסף יש 10 קטגוריות: DeFi, שכבה 1, חוזים חכמים, AI, מטבעות בורסה, בורסות מבוזרות, גיימינג, מם, נכסים מהעולם האמיתי ו-DePIN. בצבע אפשר גם לבחור עסקאות פתוחות (Open Interest) ונפח חיסולים.') +
        P('<b>גודל:</b> שווי שוק = כמה המטבע שווה היום. שווי מדולל = כמה הוא היה שווה אם כל המטבעות שעוד לא שוחררו היו בשוק (פער גדול מהשווי הרגיל = הרבה היצע עתידי). נפח 24 שעות = איפה המסחר הכי פעיל. גודל אחיד = כל מטבע אותו גודל, כדי לראות את הצבעים של המטבעות הקטנים.') +
        P('<b>צבע:</b> שעה, 4 שעות ו-24 שעות לטווח הקצר; שבוע עד שנה למגמה. "שינוי בנפח" = כמה הנפח גדל או קטן לעומת אתמול (קפיצה בנפח מסמנת עניין חדש). "תנודתיות" = כמה המחיר קפץ ביום. "גאפ" = הפער בין המחיר בפתיחת היום למחיר בסגירה של אתמול.') +
        P('<b>שימושים:</b> "אלטים בלבד" ו"שבוע" מראים רוטציה בין מטבעות. "שינוי בפעילות המסחר" מראה באילו מטבעות סוחרים היום יותר או פחות מאתמול (זה לא כסף שנכנס או יוצא). "כל מטבע שווה" מראה את רוחב השוק: האם רוב המפה ירוקה או אדומה.') +
        P('<b>בתוך המפה:</b> מעבר עם העכבר מציג פרטים, לחיצה על ריבוע מקרבת אליו, וגלגלת העכבר מגדילה ומקטינה. כל האפשרויות נמצאות בכפתורים שמעל המפה, והבחירות נשמרות.')
      : P('<b>What you see:</b> every block is a coin. Size follows the "Block size" row (default: market cap, so bitcoin is the big block). Colour is the price change over the chosen period: green up, red down, stronger colour = bigger move. The scale under the map shows the percent per colour.') +
        P('<b>Filter:</b> "Without bitcoin" enlarges all alts and shows who leads among them. "Without stablecoins" removes USDT and USDC, which do not move and take up space. "DeFi" shows decentralised-finance coins only.') +
        P('<b>Size:</b> market cap = what the coin is worth today. Fully diluted = what it would be worth with every unreleased coin on the market (a big gap = lots of future supply). 24h volume = where trading is most active. Equal size = every coin the same size, to see the colours of small coins.') +
        P('<b>Colour:</b> 1 hour, 4 hours and 24 hours for the short term; a week to a year for the trend. "Volume change" = how much volume grew or shrank versus yesterday (a jump marks new interest). "Volatility" = how much the price swung in a day. "Gap" = the difference between today\'s open and yesterday\'s close.') +
        P('<b>Uses:</b> "Alts only" and "Week" show rotation between coins. "Change in trading activity" shows which coins trade more or less than yesterday (not money entering or leaving). "Every coin equal" shows market breadth: is most of the map green or red.') +
        P('<b>Inside the map:</b> hover for details, click a block to zoom in, and use the mouse wheel to zoom. Every option is in the buttons above the map, and your choices are saved.'))
      : cfg.market === 'stocks' ? (he()
        ? P('<b>מה רואים:</b> כל ריבוע הוא מניה. בברירת המחדל: מניות ה-S&P 500, מקובצות לפי סקטור (טכנולוגיה, פיננסים, אנרגיה, בריאות ועוד), והגודל לפי שווי השוק, ולכן אפל, מיקרוסופט ואנבידיה הן הריבועים הגדולים. הצבע הוא השינוי במחיר בטווח שבחרת: ירוק עלייה, אדום ירידה.') +
          P('<b>למה זה מעניין לקריפטו:</b> ביטקוין נסחר הרבה פעמים כמו מניות טכנולוגיה, ובעיקר כמו הנאסד"ק. כשכל המפה ירוקה והטכנולוגיה מובילה, זה מצב "סיכון פתוח" (Risk-on) שבדרך כלל תומך גם בקריפטו. כשהכסף בורח לסקטורים הגנתיים (תשתיות, צריכה בסיסית, בריאות) והטכנולוגיה אדומה, זה מצב "סיכון סגור". בנוסף אפשר לראות מניות שקשורות לקריפטו, כמו MSTR, COIN ומניות הכרייה.') +
          P('<b>מדדים ובחירות:</b> בתפריט "מקור" יש את כל הבורסות והמדדים של TradingView: 36 מדינות ו-116 אפשרויות, כולל ישראל (ת"א 35, ת"א 125 וכל החברות), עם תיבת חיפוש. גודל לפי שווי שוק, נפח או מחזור (יום, שבוע, חודש), וצבע לפי שינוי מחיר, נפח יחסי, תנודתיות, גאפ ושינוי במסחר שלפני הפתיחה או אחרי הסגירה. מעבר עם העכבר על כל כפתור ועל כל אפשרות מסביר מה היא עושה. לחיצה על מניה פותחת את גרף הנרות שלה.')
        : P('<b>What you see:</b> every block is a stock. By default: the S&P 500, grouped by sector (technology, finance, energy, health and more) and sized by market cap, so Apple, Microsoft and Nvidia are the big blocks. Colour is the price change over the chosen period: green up, red down.') +
          P('<b>Why it matters for crypto:</b> bitcoin often trades like tech stocks, especially the Nasdaq. When the whole map is green and tech leads, the market is risk-on, which usually supports crypto too. When money flees to defensive sectors (utilities, staples, health) and tech is red, the market is risk-off. You can also spot crypto-related stocks such as MSTR, COIN and the miners.') +
          P('<b>Indexes and choices:</b> the "Source" menu has every exchange and index TradingView offers: 36 countries and 116 options, with a search box. Size by market cap, volume or turnover (day, week, month), colour by price change, relative volume, volatility, gap and pre- or post-market change. Hover any button or option to see what it does. Clicking a stock opens its candlestick chart.'))
      : (he()
        ? P('<b>מה רואים:</b> כל ריבוע הוא קרן סל (ETF) שנסחרת בארה"ב. בברירת המחדל הקרנות מקובצות לפי סוג הנכס (מניות, אג"ח, סחורות, מטבעות, קריפטו ועוד), והגודל לפי נפח המסחר. הצבע הוא השינוי במחיר בטווח שבחרת: ירוק עלייה, אדום ירידה.') +
          P('<b>למה זה מעניין לקריפטו:</b> רואים במבט אחד לאן הכסף הגדול זורם היום: למניות, לאג"ח, לזהב, או לקרנות הביטקוין והאת\'ריום (כמו IBIT). כשהקרנות של הקריפטו ירוקות והאג"ח אדומות, זה מצב "סיכון פתוח" (Risk-on).') +
          P('<b>כל האפשרויות:</b> 23 מדינות (כולל ישראל), גודל לפי נפח או מחזור ליום, שבוע או חודש, וצבע לפי שינוי מחיר, תשואה כוללת לפי NAV, משקל 10 או 25 האחזקות הגדולות, תנודתיות ובטא (כמה הקרן זזה ביחס לשוק). מעבר עם העכבר על כל אפשרות מסביר אותה.')
        : P('<b>What you see:</b> every block is a US-listed exchange-traded fund. By default the funds are grouped by asset class (stocks, bonds, commodities, currencies, crypto and more) and sized by trading volume. Colour is the price change over the chosen period: green up, red down.') +
          P('<b>Why it matters for crypto:</b> you see at a glance where big money flows today: stocks, bonds, gold, or the bitcoin and ether funds (such as IBIT). When crypto funds are green and bonds red, the market is risk-on.') +
          P('<b>All options:</b> 23 countries, size by volume or turnover per day, week or month, and colour by price change, NAV total return, top 10 or 25 holdings weight, volatility and beta (how much the fund moves versus the market). Hover any option for an explanation.'));
  }

  function start() {
    I.apply(); build(); widget();
    document.querySelectorAll('.lang-btn').forEach((b) => b.addEventListener('click', () => { I.set(I.lang === 'he' ? 'en' : 'he'); I.apply(); build(); widget(); }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
