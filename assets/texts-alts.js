/* Altcoins page: UI strings (merged into I18N.UI) and full explanations (window.TXA). [Hebrew, English] */
(function () {
  'use strict';
  Object.assign(window.I18N.UI, {
    aTitle: ['אלטקוינים', 'Altcoins'],
    onCoinCodex: ['ב-CoinCodex', 'On CoinCodex'],
    aTagline: ['רוחב שוק, Altseason, קורלציות וחוק הביטקוין. נתונים חיים מ-Binance, חינם וללא הגבלה.', 'Market breadth, altseason, correlations and the Bitcoin law. Live Binance data, free and unlimited.'],
    sBreadth: ['רוחב שוק', 'Market breadth'],
    sBreadthD: ['האם העלייה או הירידה רחבה, או נשענת על כמה מטבעות בודדים. מבוסס על כל הצמדים מול USDT ב-Binance עם מחזור של לפחות $1M ב-24 שעות, בלי סטייבלקוינים.', 'Is a move broad, or carried by a few coins? Based on every USDT pair on Binance with at least $1M of 24h volume, excluding stablecoins.'],
    xBreadth: ['עולים מול יורדים (24 שעות, 7 ו-30 יום)', 'Advancers vs decliners (24h, 7 and 30 days)'],
    xMovers: ['העולים, היורדים והתנודתיים', 'Gainers, losers and most volatile'],
    moversD: ['24 שעות: מתוך 100 הגדולים. 7 ו-30 יום: מתוך 50 הגדולים, עם הביצוע מול ביטקוין. לחיצה על שורה פותחת את המטבע.', '24 hours: among the top 100. 7 and 30 days: among the top 50, with the performance against bitcoin. Click a row to open the coin.'],
    xVolatile: ['התנודתיים ביותר', 'Most volatile'],
    volatileD: ['טווח המחיר ב-24 השעות האחרונות (גבוה פחות נמוך) ביחס לפתיחה, מתוך 100 הגדולים.', 'The last 24h price range (high minus low) relative to the open, among the top 100.'],
    xAltseason: ['מדד Altseason', 'Altseason index'],
    altseasonD: ['כמה מ-50 האלטקוינים הגדולים עלו יותר מביטקוין ב-90 הימים האחרונים.', 'How many of the 50 largest altcoins outperformed bitcoin over the last 90 days.'],
    xEthbtc: ['ETH/BTC', 'ETH/BTC'],
    ethbtcD: ['מחיר את\'ריום במונחי ביטקוין, עם ממוצעים של 50 ו-200 ימים.', 'Ether priced in bitcoin, with 50- and 200-day averages.'],
    sCoin: ['מטבע', 'Coin'],
    sCoinD: ['בחר מטבע. כל הגרפים והקורלציות מתעדכנים לפיו.', 'Choose a coin. All charts and correlations follow it.'],
    coinLbl: ['מטבע', 'Coin'], tfLbl: ['טווח זמן', 'Timeframe'], tf1d: ['יומי', 'Daily'], tf4h: ['4 שעות', '4 hours'], tf1w: ['שבועי', 'Weekly'],
    xCoin: ['גרף, ממוצעים ו-RSI', 'Chart, averages and RSI'],
    coinD: ['נרות יפניים עם ממוצעים נעים של 20, 50 ו-200, נפח מסחר ו-RSI.', 'Candles with 20, 50 and 200 moving averages, volume and RSI.'],
    xCoinbtc: ['המטבע במונחי ביטקוין', 'Coin priced in bitcoin'],
    coinbtcD: ['מחיר המטבע חלקי מחיר הביטקוין. כשהקו עולה, המטבע חזק מביטקוין.', 'The coin\'s price divided by bitcoin\'s. When the line rises, the coin is stronger than bitcoin.'],
    sCorrel: ['קורלציות', 'Correlations'],
    sSectors: ['מגזרים', 'Sectors'], sSectorsD: ['מדד לכל קטגוריית קריפטו (DeFi, ממים, AI, שכבה 1 ועוד), מדורג לפי השינוי בשווי השוק ב-24 השעות האחרונות. מקור: CoinGecko, מתעדכן כל 15 דקות.', 'An index per crypto category (DeFi, memes, AI, layer 1 and more), ranked by 24h market-cap change. Source: CoinGecko, updated every 15 minutes.'],
    sRot: ['רוטציה ומחזור האלטים', 'Rotation and the altcoin cycle'],
    sRotD: ['האם הכסף עובר מביטקוין לאלטים, ואיפה האלטים עומדים במחזור מול ביטקוין. מבוסס על דומיננטיות, שווי שוק ונזילות.', 'Is money moving from bitcoin to alts, and where do alts stand in their cycle against bitcoin? Based on dominance, market caps and liquidity.'],
    xRotboard: ['לוח הרוטציה: תנאים לעונת אלטים', 'Rotation board: altseason conditions'],
    rotboardD: ['שישה תנאים שהופיעו יחד בתחילת עונות אלטים קודמות. כל תנאי מקבל ✅ או ❌.', 'Six conditions that came together at the start of past altseasons. Each gets a ✅ or ❌.'],
    xAltbtc: ['יחס ALT/BTC (בשיטת כהן)', 'ALT/BTC ratio (Cowen\'s method)'],
    altbtcD: ['שווי כל האלטים (בלי מטבעות יציבים) חלקי שווי ביטקוין, מאז 2018.', 'The value of all alts (ex stablecoins) divided by bitcoin\'s value, since 2018.'],
    xTotal3: ['TOTAL3 ודומיננטיות האלטים', 'TOTAL3 and alt dominance'],
    total3D: ['שווי השוק בלי ביטקוין ו-ETH, ולצדו הדומיננטיות של האלטים ושל המטבעות היציבים.', 'Market cap without bitcoin and ETH, with the dominance of alts and of stablecoins.'],
    sDeriv: ['מינוף ונגזרים באלטים', 'Altcoin leverage and derivatives'],
    sDerivD: ['כמה ספקולציה ומינוף יש באלטים, מנתוני החוזים של Binance בזמן אמת.', 'How much speculation and leverage there is in alts, from live Binance futures data.'],
    xAltoi: ['חלק האלטים ב-OI ובנפח החוזים', 'Alt share of futures OI and volume'],
    altoiD: ['איזה חלק מהפוזיציות ומהמסחר בחוזים הוא באלטים, מול ביטקוין ו-ETH. הגרף: 30 הימים האחרונים.', 'What part of futures positions and trading is in alts, against bitcoin and ETH. Chart: the last 30 days.'],
    xAltfund: ['מימון ממוצע של האלטים', 'Average altcoin funding'],
    altfundD: ['המימון של 28 האלטים הגדולים בחוזים, משוקלל לפי OI, מול ביטקוין ו-ETH.', 'Funding of the 28 largest alt perpetuals, OI-weighted, against bitcoin and ETH.'],
    xSectors: ['מגזרי קריפטו לפי שינוי 24 שעות, ומול ביטקוין', 'Crypto sectors by 24h change, and against bitcoin'],
    sCorrelD: ['מתאם פירסון בין תשואות המחיר: ‎+1 אומר שהמטבעות נעים יחד, 0 שאין קשר, ו-‎-1 שהם נעים הפוך.', 'Pearson correlation of price returns: +1 means the coins move together, 0 means no relationship, -1 means they move opposite.'],
    winLbl: ['חלון', 'Window'], win7: ['7 ימים (נרות של שעה)', '7 days (hourly candles)'], win30: ['30 ימים (נרות של 4 שעות)', '30 days (4-hour candles)'], win90: ['90 ימים (נרות יומיים)', '90 days (daily candles)'],
    xBtclaw: ['חוק הביטקוין', 'The Bitcoin law'],
    btclawD: ['כמה המטבע צמוד לביטקוין, ופי כמה הוא זז ביחס אליו.', 'How tightly the coin follows bitcoin, and how much it moves relative to it.'],
    xTopcorr: ['5 הכי מתואמים והכי הפוכים', 'Top 5 most and least correlated'],
    topcorrD: ['מתוך 100 המטבעות הגדולים. לחיצה על שורה פותחת את המטבע.', 'Among the 100 largest coins. Click a row to open the coin.'],
    xHeat: ['מפת קורלציה: 20 הגדולים', 'Correlation map: top 20'],
    heatD: ['כל משבצת היא המתאם בין שני מטבעות בחלון הנבחר.', 'Each cell is the correlation between two coins in the selected window.'],
    aSrc1: ['<b>מחירים, נרות ומחזורי מסחר:</b> Binance (ממשק ציבורי). נטענים ישירות בדפדפן, ורוחב השוק מתרענן כל דקה.', '<b>Prices, candles and volumes:</b> Binance (public API), loaded directly in the browser; breadth refreshes every minute.'],
    aSrc2: ['<b>דירוג לפי שווי שוק ודומיננטיות:</b> CoinGecko (ממשק ציבורי), עם גיבוי לדירוג לפי מחזור מסחר. הכיסוי כולל רק מטבעות שנסחרים מול USDT ב-Binance.', '<b>Market-cap ranking and dominance:</b> CoinGecko (public API), falling back to volume ranking. Coverage is limited to coins trading against USDT on Binance.'],
    loading: ['טוען נתונים מ-Binance…', 'Loading data from Binance…'],
    binanceFail: ['לא הצלחתי לטעון נתונים מ-Binance. נסה לרענן בעוד רגע.', 'Could not load data from Binance. Try refreshing in a moment.'],
    notFound: ['המטבע {c} לא נמצא מול USDT ב-Binance.', '{c} was not found against USDT on Binance.'],
    up: ['עולים', 'Up'], down: ['יורדים', 'Down'], ofN: ['{a} מתוך {n}', '{a} of {n}'], median: ['שינוי חציוני', 'Median change'], mean: ['שינוי ממוצע', 'Average change'],
    up5: ['עלו 5% ומעלה', 'Up 5% or more'], down5: ['ירדו 5% ומעלה', 'Down 5% or more'],
    bWide: ['עלייה רחבה ובריאה', 'Broad, healthy advance'], bPos: ['נטייה חיובית', 'Positive tilt'], bMixed: ['שוק מעורב', 'Mixed market'], bNeg: ['נטייה שלילית', 'Negative tilt'], bDown: ['ירידה רחבה', 'Broad decline'],
    bNarrow: [' ביטקוין עולה אבל רוב השוק לא מצטרף, כך שהעלייה צרה.', ' Bitcoin is up but most of the market is not joining, so the advance is narrow.'],
    coinCol: ['מטבע', 'Coin'], priceCol: ['מחיר', 'Price'], rangeCol: ['טווח 24h', '24h range'], corrCol: ['קורלציה', 'Correlation'],
    gainers: ['עולים', 'Gainers'], losers: ['יורדים', 'Losers'], mostCorr: ['הכי מתואמים', 'Most correlated'], leastCorr: ['הכי פחות / הפוכים', 'Least / inverse'],
    openCoin: ['פתח את {c}', 'Open {c}'], coinLoadFail: ['לא הצלחתי לטעון את {c} מ-Binance.', 'Could not load {c} from Binance.'],
    isBtc: ['זה ביטקוין עצמו. בחר אלטקוין.', 'This is bitcoin itself. Choose an altcoin.'],
    vsMa: ['מול {m}', 'vs {m}'], chg7: ['שינוי 7 ימים', '7-day change'], chg30: ['שינוי 30 ימים', '30-day change'], annVol: ['תנודתיות שנתית (חודש אחרון)', 'Annualized volatility (last month)'],
    inBtcTitle: ['{c} במונחי ביטקוין ({c}/BTC)', '{c} priced in bitcoin ({c}/BTC)'],
    corrBtc: ['קורלציה עם BTC', 'Correlation with BTC'], betaBtc: ['בטא מול BTC', 'Beta vs BTC'], corrEth: ['קורלציה עם ETH', 'Correlation with ETH'],
    corr10: ['מול סל 10 הגדולים', 'vs top-10 basket'], corr100: ['מול סל 100 הגדולים', 'vs top-100 basket'],
    lawTitle: ['חוק הביטקוין: {c}', 'The Bitcoin law: {c}'], topTitle: ['הכי מתואמים והכי הפוכים ל-{c}', 'Most and least correlated with {c}'],
    noCoinData: ['אין מספיק נתונים ל-{c} בחלון הזה.', 'Not enough data for {c} in this window.'],
    lawBtc: ['זה ביטקוין עצמו. הנתונים מראים כמה הוא מושך את השוק.', 'This is bitcoin itself; the numbers show how much it drives the market.'],
    lawHigh: ['{c} צמוד לביטקוין ({r}). קודם כול בדוק את מבנה הוויקוף של BTC: {c} צפוי להיגרר אחריו, ובממוצע לזוז פי {b} מהתנועה שלו.', '{c} is tied to bitcoin ({r}). Check BTC\'s Wyckoff structure first: {c} is likely to follow it, moving on average {b}× its move.'],
    lawMid: ['{c} מושפע מביטקוין רק חלקית ({r}). כדאי לבדוק את שני המבנים, ולתת משקל לגרף {c}/BTC.', '{c} is only partly driven by bitcoin ({r}). Check both structures and give weight to the {c}/BTC chart.'],
    lawLow: ['{c} מנותק מביטקוין בחלון הזה ({r}). המבנה שלו עומד בפני עצמו, והגרפים של {c} ושל {c}/BTC מכריעים.', '{c} is decoupled from bitcoin in this window ({r}). Its structure stands on its own; the {c} and {c}/BTC charts decide.'],
    loadingCorr: ['טוען נתונים לקורלציות: {a}/{n}', 'Loading correlation data: {a}/{n}'],
    rankBy: ['דירוג לפי {s}.', 'Ranked by {s}.'], rankCap: ['שווי שוק (CoinGecko)', 'market cap (CoinGecko)'], rankVol: ['מחזור מסחר (Binance)', 'trading volume (Binance)'],
    altIndex: ['מדד Altseason', 'Altseason index'], altNow: ['עלו יותר מ-BTC (90 יום)', 'Beat BTC (90 days)'],
    altSeason: ['עונת אלטקוינים', 'Altcoin season'], btcSeason: ['עונת ביטקוין', 'Bitcoin season'], neutralSeason: ['ניטרלי', 'Neutral'],
    btcDom: ['דומיננטיות ביטקוין', 'Bitcoin dominance'], ethDom: ['דומיננטיות את\'ריום', 'Ether dominance'],
    loadingAlt: ['טוען 50 מטבעות לחישוב המדד…', 'Loading 50 coins for the index…']
  });

  const E = (o) => { window.TXA = Object.assign(window.TXA || {}, o); };
  E({
    breadth: [`מה זה: רוחב שוק מודד כמה מטבעות משתתפים בתנועה. מחשבים את אחוז המטבעות שעלו ב-24 השעות האחרונות מתוך כל המטבעות הנסחרים, בלי מטבעות דלילים.

איך לקרוא: עלייה של ביטקוין עם יותר מ-70% עולים היא עלייה רחבה ובריאה. עלייה של ביטקוין כשרוב השוק יורד היא עלייה צרה, והיא נוטה להיות שבירה יותר. השינוי החציוני מראה את המטבע "הטיפוסי", בלי השפעה של כמה זינוקים חריגים.

בהקשר של וויקוף: רוחב חלש בזמן פריצה הוא אזהרה לפריצה כוזבת (Upthrust), ורוחב שמשתפר בזמן שהמחיר עוד בתחתית מתאים לאיתות של הצטברות.`,
      `What it is: breadth measures how many coins take part in a move: the share of liquid coins that rose over the last 24 hours.

How to read it: bitcoin rising with more than 70% of coins up is a broad, healthy advance. Bitcoin rising while most of the market falls is a narrow advance and tends to be more fragile. The median change shows the "typical" coin without the effect of a few outliers.

In Wyckoff terms: weak breadth during a breakout warns of a false breakout (an upthrust), and breadth improving while price is still at the lows fits an accumulation signal.`],
    movers: [`מה זה: המטבעות שעלו וירדו הכי הרבה ב-24 השעות האחרונות, מתוך 100 הגדולים.

איך לקרוא: כשהעולים הגדולים הם מטבעות גדולים ומבוססים, השוק בריא. כשהם בעיקר מטבעות קטנים וספקולטיביים, זה סימן לחום ולסיכון גבוה. לחיצה על שורה פותחת את המטבע בגרף ובקורלציות.`,
      `What it is: the coins that rose and fell the most over the last 24 hours, among the top 100.

How to read it: when the top gainers are large, established coins, the market is healthy. When they are mostly small speculative coins, it signals heat and high risk. Click a row to open the coin in the chart and correlations.`],
    volatile: [`מה זה: המטבעות עם טווח המחיר הרחב ביותר ביממה האחרונה, ביחס למחיר הפתיחה.

איך לקרוא: תנודתיות גבוהה מאוד יכולה לסמן אירוע: חדשות, רשימה בבורסה, או פירוק פוזיציות ממונפות. למסחר זו גם הזדמנות וגם סיכון, וכדאי להקטין פוזיציה בהתאם.`,
      `What it is: the coins with the widest price range over the last day, relative to the opening price.

How to read it: very high volatility can mark an event: news, a listing, or leveraged positions being liquidated. For trading it is both opportunity and risk; size positions down accordingly.`],
    altseason: [`מה זה: מדד שבודק אם השוק נמצא ב"עונת אלטקוינים" או ב"עונת ביטקוין". לוקחים את 50 האלטקוינים הגדולים (בלי סטייבלקוינים ומטבעות עטופים), ובודקים כמה מהם עלו יותר מביטקוין ב-90 הימים האחרונים.

איך לקרוא: מעל 75% זו עונת אלטקוינים: רוב השוק מנצח את ביטקוין. מתחת ל-25% זו עונת ביטקוין: ההון מתרכז בביטקוין. בין לבין, השוק ניטרלי. הגרף מראה איך המדד השתנה בשנה האחרונה. לצידו מוצגת הדומיננטיות של ביטקוין ושל את'ריום מ-CoinGecko.

מגבלות: הרשימה נקבעת לפי הדירוג של היום, ולכן החישוב ההיסטורי מושפע מ"הטיית שורדים": מטבעות שנעלמו מהרשימה לא נספרים.`,
      `What it is: an index of whether the market is in "altcoin season" or "bitcoin season". Take the 50 largest altcoins (excluding stablecoins and wrapped coins) and count how many beat bitcoin over the last 90 days.

How to read it: above 75% is altcoin season: most of the market is beating bitcoin. Below 25% is bitcoin season: capital concentrates in bitcoin. In between, the market is neutral. The chart shows how the index changed over the last year, alongside bitcoin and ether dominance from CoinGecko.

Limits: the list is based on today's ranking, so the history has survivorship bias: coins that dropped out of the list are not counted.`],
    ethbtc: [`מה זה: המחיר של את'ריום במונחי ביטקוין. זה אחד המדדים המרכזיים ל"תיאבון לאלטקוינים".

איך לקרוא: כש-ETH/BTC עולה, הון זורם מביטקוין לאלטקוינים, ובדרך כלל זה קורה בשלב מאוחר של שוק שורי. כשהוא יורד, ביטקוין מוביל. הממוצע של 200 ימים מראה את המגמה, ופריצה שלו כלפי מעלה הקדימה לא פעם עונת אלטקוינים.

בהקשר של וויקוף: על הגרף הזה אפשר לזהות מבני הצטברות והפצה של ETH מול BTC, בנפרד מהמבנה בדולרים.`,
      `What it is: ether priced in bitcoin, one of the key gauges of appetite for altcoins.

How to read it: when ETH/BTC rises, capital is flowing from bitcoin to altcoins, usually in the later stage of a bull market. When it falls, bitcoin leads. The 200-day average shows the trend, and breaking above it has often preceded an altcoin season.

In Wyckoff terms: on this chart you can spot ETH's accumulation and distribution structures against BTC, separately from its dollar structure.`],
    coin: [`מה זה: גרף נרות של המטבע שבחרת מול הדולר (USDT), עם ממוצעים נעים, נפח ו-RSI.

איך לקרוא: הממוצעים של 20, 50 ו-200 מראים את המגמה בטווח הקצר, הבינוני והארוך. מחיר מעל שלושתם, כשהם מסודרים מהקצר לארוך, הוא מגמה עולה חזקה. העמודות בתחתית הן נפח המסחר בדולרים: ירוק לנר עולה ואדום לנר יורד. ה-RSI מתחת לגרף זז יחד איתו כשגוללים.

בהקשר של וויקוף: נפח גבוה בתחתית עם נר בעל זנב ארוך מתאים ל-Selling Climax. בדיקה חוזרת של השפל עם נפח נמוך מתאימה ל-Spring או ל-Test. הכרטיסים מתחת לגרף מראים את המצב הנוכחי במספרים.`,
      `What it is: a candlestick chart of the chosen coin against the dollar (USDT), with moving averages, volume and RSI.

How to read it: the 20, 50 and 200 averages show the short, medium and long trend. Price above all three, with them stacked short to long, is a strong uptrend. The bars at the bottom are dollar volume, green for up candles and red for down. The RSI below scrolls together with the chart.

In Wyckoff terms: high volume at the lows with a long-tailed candle fits a Selling Climax; a retest of the low on low volume fits a Spring or a Test. The cards under the chart summarize the current state in numbers.`],
    coinbtc: [`מה זה: המחיר של המטבע חלקי המחיר של ביטקוין, באותו טווח זמן, עם ממוצע של 50 תקופות.

איך לקרוא: אם הקו עולה, המטבע מנצח את ביטקוין. אם הוא יורד, היה עדיף להחזיק ביטקוין. מטבע שעולה בדולרים אבל יורד מול ביטקוין רק "נגרר" עם השוק.

למה זה חשוב: בניתוח אלטקוין לפי וויקוף, הגרף מול ביטקוין מראה אם יש למטבע כוח עצמאי. מבנה הצטברות שמופיע גם בדולרים וגם מול BTC הוא איתות חזק בהרבה.`,
      `What it is: the coin's price divided by bitcoin's price over the same timeframe, with a 50-period average.

How to read it: if the line rises, the coin is beating bitcoin; if it falls, holding bitcoin would have been better. A coin rising in dollars but falling against bitcoin is just being carried by the market.

Why it matters: in a Wyckoff analysis of an altcoin, the chart against bitcoin shows whether the coin has strength of its own. An accumulation structure visible both in dollars and against BTC is a much stronger signal.`],
    btclaw: [`מה זה: הבדיקה הראשונה לפני ניתוח של כל אלטקוין: עד כמה הוא תלוי בביטקוין.

איך מחשבים: קורלציה של התשואות מול BTC ומול ETH בחלון שבחרת. בטא היא פי כמה המטבע זז בממוצע ביחס לתנועה של ביטקוין: בטא של 1.5 אומרת שכשביטקוין עולה 10%, המטבע עולה בממוצע 15%. הסלים של 10 ו-100 הגדולים הם ממוצע שווה משקל של התשואות שלהם, בלי המטבע עצמו.

איך לקרוא: מעל 0.7 המטבע צמוד לביטקוין, ולכן המבנה של BTC קובע. מתחת ל-0.4 הוא מנותק, והמבנה שלו עומד בפני עצמו. בין לבין צריך לבדוק את שני המבנים. המשפט מתחת לכרטיסים מסכם את המסקנה.`,
      `What it is: the first check before analyzing any altcoin: how dependent it is on bitcoin.

How it is calculated: correlation of returns with BTC and with ETH in the chosen window. Beta is how much the coin moves on average relative to bitcoin's move: a beta of 1.5 means that when bitcoin rises 10%, the coin rises 15% on average. The top-10 and top-100 baskets are equal-weight averages of their returns, excluding the coin itself.

How to read it: above 0.7 the coin is tied to bitcoin, so BTC's structure decides. Below 0.4 it is decoupled and its own structure stands alone. In between, check both. The sentence under the cards sums up the conclusion.`],
    topcorr: [`מה זה: חמשת המטבעות שהכי מתואמים עם המטבע שבחרת, וחמשת הפחות מתואמים, מתוך 100 הגדולים.

איך לקרוא: מטבעות עם קורלציה גבוהה נעים כקבוצה, למשל מטבעות של אותה אקו-סיסטם או אותו נרטיב. מטבעות עם קורלציה נמוכה או שלילית מוסיפים פיזור לתיק.

שימוש מעשי: אם יש לך כמה פוזיציות במטבעות מתואמים מאוד, בפועל זו פוזיציה אחת גדולה.`,
      `What it is: the five coins most correlated with the chosen coin and the five least correlated, among the top 100.

How to read it: highly correlated coins move as a group, such as coins from the same ecosystem or narrative. Coins with low or negative correlation add diversification.

Practical use: several positions in highly correlated coins are effectively one big position.`],
    heat: [`מה זה: מטריצה של הקורלציות בין 20 המטבעות הגדולים בחלון שבחרת.

איך לקרוא: צבע זהוב כהה הוא קורלציה גבוהה, וכחול הוא קורלציה שלילית. ברוב הזמן כל השוק מתואם מאוד, כי ביטקוין מושך את כולם. משבצות בהירות חריגות מראות מטבעות שנעים בדרך משלהם.

שימוש מעשי: נוח לזיהוי מהיר של מטבעות "עצמאיים" ושל קבוצות שנעות יחד.`,
      `What it is: a matrix of correlations among the 20 largest coins in the selected window.

How to read it: deep gold is high correlation and blue is negative. Most of the time the whole market is highly correlated because bitcoin pulls everything. Unusually pale cells show coins moving their own way.

Practical use: a quick way to spot independent coins and groups that move together.`]
  });

  E({
    rotboard: [`מה זה: לוח של שישה תנאים שהמחקר מצא שהופיעו יחד בתחילת עונות אלטים: דומיננטיות ביטקוין יורדת, דומיננטיות המטבעות היציבים יורדת (כסף נכנס לשוק), ETH/BTC מעל ממוצע 50 יום, רוב 50 הגדולים מנצחים את ביטקוין ב-30 יום, מדד Altseason מעל 50 ועולה, והפד מקל (ריבית יורדת או מאזן שגדל).

איך לקרוא: כל תנאי שווה נקודה. 5–6 = המצב שבו התחילו עונות אלטים בעבר. 0–1 = עונת ביטקוין. מדד Altseason לבדו רק מאשר רוטציה אחרי שהתחילה; השילוב של התנאים המקדימים (דומיננטיות, ETH/BTC, רוחב) ממהר יותר.

בהקשר של כהן: לפי בנג'מין כהן, עונות האלטים של 2017 ו-2021 קרו רק כשהמדיניות המוניטרית הייתה מרחיבה. לכן תנאי הנזילות הוא בדרך כלל האחרון שמתקיים והחשוב ביותר.`,
      `What it is: a board of six conditions that the research found came together at the start of altseasons: falling bitcoin dominance, falling stablecoin dominance (money entering), ETH/BTC above its 50-day average, most of the top 50 beating bitcoin over 30 days, the altseason index above 50 and rising, and an easing Fed (lower rates or a growing balance sheet).

How to read it: each condition is one point. 5–6 = the state in which past altseasons began. 0–1 = bitcoin season. The altseason index alone only confirms a rotation after it starts; the leading conditions (dominance, ETH/BTC, breadth) come earlier.

Per Cowen: according to Benjamin Cowen, the 2017 and 2021 altseasons only happened when monetary policy was easy. So the liquidity condition is usually the last one to hold and the most important.`],
    altbtc: [`מה זה: שווי כל האלטקוינים יחד, בלי מטבעות יציבים, חלקי שווי ביטקוין. 0.50 אומר שכל האלטים שווים חצי מביטקוין. הקו השני מוציא גם את ETH.

איך לקרוא: בנג'מין כהן מתייחס ליחס הזה כמתנד: הוא נע בין שפל לשיא של טווח. עונות האלטים הקודמות התחילו אחרי שהיחס ירד לשפל הטווח, ורק כשהנזילות השתפרה. יחס גבוה אומר שהאלטים כבר עשו ביצועי יתר.

איך מחושב: שווי כל השוק נגזר מדומיננטיות ביטקוין (TradingView ו-CoinMarketCap) ומשווי ביטקוין (CoinMetrics); מורידים ממנו את ביטקוין ואת USDT ו-USDC. השפל והשיא מחושבים מהנתונים שלנו ב-4 השנים האחרונות, לא ספים קבועים.`,
      `What it is: the value of all altcoins together, without stablecoins, divided by bitcoin's value. 0.50 means all alts are worth half of bitcoin. The second line also removes ETH.

How to read it: Benjamin Cowen treats this ratio as an oscillator moving between a range low and high. Past altseasons started after the ratio fell to its range low, and only once liquidity improved. A high ratio means alts have already outperformed.

How it is computed: total market cap is derived from bitcoin dominance (TradingView and CoinMarketCap) and bitcoin's cap (CoinMetrics); bitcoin, USDT and USDC are subtracted. The low and high come from our last 4 years of data, not fixed thresholds.`],
    total3: [`מה זה: TOTAL3 הוא שווי השוק של כל הקריפטו בלי ביטקוין ובלי ETH, כמו הסימול CRYPTOCAP:TOTAL3 ב-TradingView. לצדו: הדומיננטיות של האלטים בלי ETH ובלי מטבעות יציבים (בדומה ל-OTHERS.D), והדומיננטיות של המטבעות היציבים.

איך לקרוא: השילוב הקלאסי של עונת אלטים הוא דומיננטיות ביטקוין יורדת, TOTAL3 עולה ודומיננטיות המטבעות היציבים יורדת. אם TOTAL3 עולה אבל המטבעות היציבים עדיין עולים, הכסף מחכה בצד והעלייה של האלטים נוטה להיות חלשה.`,
      `What it is: TOTAL3 is the market cap of all crypto without bitcoin and ETH, like TradingView's CRYPTOCAP:TOTAL3. Alongside it: alt dominance without ETH and stablecoins (similar to OTHERS.D), and stablecoin dominance.

How to read it: the classic altseason mix is falling bitcoin dominance, rising TOTAL3 and falling stablecoin dominance. If TOTAL3 rises while stablecoins also rise, money is waiting on the side and the alt rally tends to be weak.`],
    altoi: [`מה זה: איזה חלק מה-Open Interest (הפוזיציות הפתוחות) ומנפח המסחר בחוזים הוא באלטים, לעומת ביטקוין ו-ETH. הנתונים מ-Binance Futures בזמן אמת; ה-OI מחושב מ-30 החוזים הנסחרים ביותר.

איך לקרוא: חלק גבוה של אלטים אומר ספקולציה רבה. במחקר, כשחלק האלטים ב-OI הגיע ל-41%, זה הקדים תיקון בביטקוין. בכיוון ההפוך, כשנפח המסחר של ביטקוין עבר את נפח האלטים, זה הופיע בעבר ליד תחתיות, אבל גם בתקופות ארוכות של דשדוש.`,
      `What it is: the part of futures open interest (open positions) and trading volume that is in alts, against bitcoin and ETH. Live Binance Futures data; OI uses the 30 most traded contracts.

How to read it: a high alt share means a lot of speculation. In the research, when the alt share of OI reached 41%, a bitcoin correction followed. Conversely, when bitcoin's futures volume overtook alts, it appeared near bottoms in the past, but also during long sideways periods.`],
    altfund: [`מה זה: המימון (Funding) הוא התשלום כל 8 שעות בין הלונגים לשורטים בחוזים הנצחיים. כאן מוצג הממוצע של 28 האלטים הגדולים, משוקלל לפי גודל ה-OI, מול ביטקוין ו-ETH, ושתי רשימות של המימון הגבוה והנמוך ביותר.

איך לקרוא: רמת הבסיס היא 0.01% לכל 8 שעות. מעל 0.03% = הרבה לונגים ממונפים, והשוק רגיש לירידה שמפעילה חיסולים. מימון שלילי = השורטים משלמים; הרבה מוכרים בחסר, ועלייה יכולה לגרום ל"סקוויז". מימון שלילי רחב הופיע בעבר קרוב לתחתיות מקומיות.`,
      `What it is: funding is the payment every 8 hours between longs and shorts on perpetual contracts. Shown here: the average of the 28 largest alts, weighted by open interest, against bitcoin and ETH, plus lists of the highest and lowest funding.

How to read it: the base rate is 0.01% per 8 hours. Above 0.03% = many leveraged longs, and the market is sensitive to a drop that triggers liquidations. Negative funding = shorts pay; many short sellers, and a rise can cause a squeeze. Broad negative funding appeared near local bottoms in the past.`]
  });

  // "המטרה" + "מה רואים בגרף" at the top of every altcoin explanation (2026-12-02)
  const PA = {
    breadth: ['לבדוק אם עלייה או ירידה בשוק רחבה (רוב המטבעות משתתפים) או צרה (כמה מטבעות בודדים).', 'עמודה של כמה מטבעות עלו מול כמה ירדו ב-24 השעות האחרונות, והשינוי החציוני של המטבע הטיפוסי.', 'Check whether a market move is broad (most coins join) or narrow (a few coins).', 'A bar of how many coins rose versus fell over 24 hours, and the median change of the typical coin.'],
    movers: ['לראות מי מוביל ומי מפגר היום מבין 100 המטבעות הגדולים.', 'שתי רשימות: העולים הגדולים והיורדים הגדולים, ב-24 שעות או ב-7 ו-30 יום (עם הביצוע מול ביטקוין), ומתחתן המטבעות התנודתיים ביותר ביממה. לחיצה על שורה פותחת את המטבע.', 'See who leads and who lags today among the top 100 coins.', 'Two lists: the biggest gainers and losers, over 24 hours or 7 and 30 days (with the performance against bitcoin), and below them the most volatile coins of the day. Click a row to open the coin.'],
    volatile: ['למצוא את המטבעות שזזים הכי חזק עכשיו, להזדמנויות או לזהירות.', 'רשימה של המטבעות עם הטווח הגדול ביותר (גבוה מול נמוך) ב-24 השעות האחרונות.', 'Find the coins moving the most right now, for opportunities or caution.', 'A list of the coins with the widest 24-hour range (high versus low).'],
    altseason: ['לדעת אם אנחנו ב"עונת אלטים" (רוב המטבעות מנצחים את ביטקוין) או ב"עונת ביטקוין".', 'מד מ-0 עד 100: כמה מהמטבעות הגדולים עשו יותר מביטקוין ב-90 יום. מעל 75 = עונת אלטים.', 'Know whether it is "altseason" (most coins beat bitcoin) or "bitcoin season".', 'A gauge from 0 to 100: how many of the top coins beat bitcoin over 90 days. Above 75 = altseason.'],
    ethbtc: ['לבדוק אם את\'ריום מתחזק או נחלש מול ביטקוין, סמן מוביל לכל שוק האלטים.', 'קו של מחיר ETH במונחי ביטקוין. עולה = ETH מנצח את ביטקוין.', 'Check whether Ethereum is gaining or losing against bitcoin, a lead signal for all altcoins.', 'A line of ETH priced in bitcoin. Rising = ETH beats bitcoin.'],
    coin: ['לנתח מטבע אחד לעומק: מגמה, ממוצעים ומומנטום.', 'נרות של המטבע, ממוצעים נעים ו-RSI. בוחרים מטבע ברשימה.', 'Analyse one coin in depth: trend, averages and momentum.', 'The coin\'s candles, moving averages and RSI. Pick a coin from the list.'],
    coinbtc: ['לבדוק אם המטבע שבחרת מנצח את ביטקוין או מפגר אחריו.', 'המחיר של המטבע במונחי ביטקוין. עולה = המטבע חזק מביטקוין.', 'Check whether the chosen coin beats bitcoin or lags it.', 'The coin\'s price in bitcoin. Rising = the coin is stronger than bitcoin.'],
    btclaw: ['למדוד כמה כל מטבע תלוי בביטקוין: כמה הוא זז כשביטקוין זז.', 'נקודה לכל מטבע: הקשר לביטקוין (מתאם) והעוצמה (בטא). למעלה מימין = זז חזק יחד עם ביטקוין.', 'Measure how dependent each coin is on bitcoin: how much it moves when bitcoin moves.', 'A dot per coin: its link to bitcoin (correlation) and strength (beta). Top right = moves strongly with bitcoin.'],
    topcorr: ['למצוא מטבעות שזזים הכי צמוד או הכי הפוך למטבע אחר.', 'שתי רשימות: 5 המתואמים ביותר ו-5 ההפוכים ביותר.', 'Find coins moving most closely with, or most opposite to, another coin.', 'Two lists: the 5 most correlated and the 5 most inverse.'],
    heat: ['לראות במבט אחד אילו מטבעות זזים יחד ואילו עצמאיים.', 'מפת חום של המתאם בין 20 המטבעות הגדולים: זהב = זזים יחד, כחול = הפוך, חיוור = עצמאי.', 'See at a glance which coins move together and which move on their own.', 'A heat map of correlations among the top 20 coins: gold = together, blue = opposite, pale = independent.'],
  };
  Object.assign(PA, {
    rotboard: ['לדעת אם מתקיימים התנאים שבהם התחילו עונות אלטים בעבר.', 'טבלה של שישה תנאים עם ✅ או ❌, ציון כולל, ומה צפוי.', 'Know whether the conditions under which past altseasons began are in place.', 'A table of six conditions with ✅ or ❌, a total score, and what to expect.'],
    altbtc: ['לדעת איפה האלטים עומדים מול ביטקוין במחזור: ליד שפל הטווח או ליד השיא.', 'קו של שווי האלטים חלקי שווי ביטקוין מאז 2018, עם שפל 4 השנים.', 'Know where alts stand against bitcoin in the cycle: near the range low or the high.', 'A line of alt value divided by bitcoin\'s value since 2018, with the 4-year low.'],
    total3: ['לראות את שווי שוק האלטים ואת הדומיננטיות שלהם מול המטבעות היציבים.', 'TOTAL3 בדולרים (ציר ימני) ושני קווי דומיננטיות באחוזים (ציר שמאלי).', 'See the alt market cap and alt dominance against stablecoins.', 'TOTAL3 in dollars (right axis) and two dominance lines in percent (left axis).'],
    altoi: ['למדוד כמה ספקולציה יש באלטים לעומת ביטקוין.', 'נתוני נפח ו-OI עכשיו, וקו של חלק האלטים ב-OI ב-30 הימים האחרונים. הקו האדום: 41%.', 'Measure how much speculation is in alts compared with bitcoin.', 'Volume and OI figures now, and a line of the alt share of OI over the last 30 days. Red line: 41%.'],
    altfund: ['לראות אם האלטים עמוסים בלונגים או בשורטים ממונפים.', 'המימון הממוצע, ביטקוין ו-ETH להשוואה, ושתי רשימות: המימון הגבוה והנמוך ביותר.', 'See whether alts are crowded with leveraged longs or shorts.', 'The average funding, bitcoin and ETH for comparison, and two lists: the highest and lowest funding.'],
  });
  Object.keys(PA).forEach((id) => { const T = window.TXA && window.TXA[id], u = PA[id]; if (!T) return; T[0] = 'המטרה: ' + u[0] + '\n\nמה רואים בגרף: ' + u[1] + '\n\n' + T[0]; T[1] = 'Purpose: ' + u[2] + '\n\nWhat you see: ' + u[3] + '\n\n' + T[1]; });
})();
