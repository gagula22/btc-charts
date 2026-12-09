/* Live "what it says now" box for every chart that does not draw its own (2026-12-07).
 *
 * app.js calls window.LiveBox.html(id, cat, info, box) on each chart page and repaints every 15 s.
 *   info: { lines: [{name, data:[{time,value}], fmt}], levels, price } recorded by chart() (lightweight charts)
 *   box:  the chart element; for Plotly charts its .data traces are read instead.
 * For each indicator the box says: the value now and its change (week / month / year), the zone it is in and
 * where that sits in the indicator's own history, what it means for a trader, what to watch (next threshold),
 * and what happened to bitcoin's price after similar readings in the past (30 / 90 / 365 days: median and how
 * often price was higher). The forward numbers are computed from the site's own data on every visit, so they
 * always reflect the latest data; they describe history, not a promise.
 *
 * CFG[id]: a = archetype, plus optional
 *   m    which line is the indicator (index into info.lines, default 0)
 *   z    zones [[upper bound, he, en, colour, meaning he, meaning en], ...] (last bound = Infinity)
 *   hot  'hi' high values = expensive/overheated, 'lo' low values = expensive, 0 = neither
 *   f    [he, en] what to focus on for this indicator
 *   u    unit suffix for numbers ('%')
 * Archetypes: osc (bounded oscillator), val (valuation ratio), ma (price vs a moving average line: the box uses
 * price / line), act (network / market activity: trend matters, not the level), px (price-based tables),
 * rel (a relation with another market), none (calculators: no box).
 */
(function () {
  'use strict';
  const INF = Infinity;
  const G = '#16a34a', B = '#2563eb', Y = '#ca8a04', O = '#f97316', R = '#dc2626', S = '#64748b';
  // zones helper: z(bound, color, he, en, meaningHe, meaningEn)
  const z = (b, c, he, en, mh, me) => [b, he, en, c, mh || '', me || ''];

  // ---- common zone sets ----
  const RSI = [z(30, G, 'מכירת יתר', 'oversold', 'המומנטום נשבר כלפי מטה בחדות. היסטורית אזור של היפוכים כלפי מעלה, אבל בשוק דובי RSI יכול להישאר כאן שבועות.', 'Momentum has broken down sharply. Historically a reversal zone, but in a bear market RSI can stay here for weeks.'),
    z(45, B, 'חלש', 'weak', 'המומנטום שלילי: המוכרים שולטים, אבל בלי קיצון.', 'Momentum is negative: sellers lead, without an extreme.'),
    z(55, Y, 'ניטרלי', 'neutral', 'אין יתרון ברור לקונים או למוכרים.', 'No clear edge for buyers or sellers.'),
    z(70, O, 'חזק', 'strong', 'המומנטום חיובי: הקונים שולטים. זה מצב בריא של מגמה עולה.', 'Momentum is positive: buyers lead. A healthy uptrend state.'),
    z(INF, R, 'קניית יתר', 'overbought', 'המחיר עלה מהר מאוד. במגמה חזקה זה יכול להימשך, אבל הסיכון לתיקון קצר גבוה.', 'Price rose very fast. In a strong trend it can persist, but the risk of a short pullback is high.')];
  const MAZ = (lo, hi) => [z(lo, G, 'הרבה מתחת לממוצע', 'far below the average', 'המחיר רחוק מתחת לממוצע: היסטורית אזור זול ביחס למגמה, לרוב בשלבי פאניקה או סוף שוק דובי.', 'Price is far below the average: historically cheap versus the trend, usually in panic or late bear phases.'),
    z(1, B, 'מתחת לממוצע', 'below the average', 'המחיר מתחת לממוצע: המגמה לפי הממוצע הזה שלילית, והממוצע משמש התנגדות עד שיחזור מעליו.', 'Price is below the average: the trend by this average is negative, and the average acts as resistance until reclaimed.'),
    z(hi, Y, 'מעל הממוצע', 'above the average', 'המחיר מעל הממוצע: מגמה חיובית, והממוצע משמש תמיכה.', 'Price is above the average: a positive trend, with the average as support.'),
    z(INF, R, 'הרבה מעל הממוצע', 'far above the average', 'המחיר מתוח הרבה מעל הממוצע: היסטורית אזור של חום יתר, שבו תיקונים חוזרים לכיוון הממוצע.', 'Price is stretched far above the average: historically overheated, where corrections pull back toward it.')];

  const CFG = {
    // ---- moving averages ----
    wma200: { a: 'ma', z: MAZ(0.85, 2.5), f: ['ממוצע 200 שבועות הוא רצפת המחזור ההיסטורית: מעט מאוד ימים נסגרו מתחתיו. שימו לב למרחק ממנו ולשיפוע שלו.', 'The 200-week average is the historical cycle floor: very few days closed below it. Watch the distance from it and its slope.'] },
    wma100: { a: 'ma', z: MAZ(0.95, 2) }, wma50: { a: 'ma', z: MAZ(0.95, 1.6) }, wma300: { a: 'ma', z: MAZ(0.9, 3) },
    ma1y: { a: 'ma', z: MAZ(0.85, 1.8) }, ma2y: { a: 'ma', z: MAZ(0.85, 2.5), f: ['מכפיל ממוצע שנתיים: מתחת לקו הממוצע = אזור צבירה היסטורי, מעל פי 5 מהממוצע = אזור שיאים.', 'The 2-year MA multiplier: below the average = historical accumulation zone, above 5x = top zone.'] },
    ma4y: { a: 'val', n: /מכפיל|multiple/i, z: [z(1, G, 'מתחת למחיר לפני 4 שנים', 'below the price 4 years ago', 'המחיר נמוך ממה שהיה לפני 4 שנים: לא קרה אף פעם בהיסטוריה של ביטקוין.', 'Price is below where it was 4 years ago: has never happened in bitcoin\'s history.'), z(4, G, 'נמוך היסטורית', 'historically low', 'המכפיל (המחיר היום חלקי המחיר לפני 4 שנים) נמצא באזור הנמוך ביותר שלו. בתחתיות של 2015, 2018–2019 ו-2022 הוא ירד לאזור של פי 1 עד פי 4.', 'The multiple (price today divided by the price 4 years ago) is in its lowest zone. At the 2015, 2018–19 and 2022 lows it fell to about 1x–4x.'), z(10, Y, 'רגיל', 'normal'), z(INF, R, 'מתוח', 'stretched', 'המחיר גבוה פי 10 ויותר ממה שהיה לפני 4 שנים: היה קורה בעבר ליד שיאי מחזור.', 'Price is 10x or more above 4 years ago: happened near past cycle tops.')], hot: 'hi' },
    golden: { a: 'ma', z: MAZ(0.9, 1.6) }, bmsb: { a: 'ma', z: MAZ(0.95, 1.25), f: ['רצועת התמיכה של שוק שורי (ממוצעי 20-21 שבועות): בשוק שורי המחיר נשען עליה; איבוד שלה לכמה שבועות סימן בעבר מעבר לשוק דובי.', 'The bull market support band (20-21 week averages): in bull markets price leans on it; losing it for several weeks marked a turn to a bear market.'] },
    goldencross: { a: 'ma', m: 1, z: MAZ(0.9, 1.3), f: ['כאן הממוצע הנבחר הוא 200 יום. החיתוך של 50 מעל 200 ("צלב הזהב") ומתחת ("צלב המוות") מאשר מגמה, אבל מאחר.', 'The average used here is the 200-day. 50 crossing above 200 ("golden cross") or below ("death cross") confirms a trend, but late.'] },
    pi: { a: 'ma', m: 0, z: MAZ(0.8, 0.97), f: ['Pi Cycle Top: כשהממוצע הקצר (111 יום) חוצה מעל פי 2 מממוצע 350 יום, זה סימן בעבר את שיאי המחזור בטווח של ימים.', 'Pi Cycle Top: when the short average (111-day) crosses above 2x the 350-day average, it marked cycle tops within days in the past.'] },
    emaribbon: { a: 'ma', z: MAZ(0.9, 1.3) }, madist: { a: 'osc', z: [z(-20, G, 'הרבה מתחת', 'far below'), z(0, B, 'מתחת', 'below'), z(40, Y, 'מעל', 'above'), z(INF, R, 'הרבה מעל', 'far above')], hot: 'hi', u: '%' },
    wmagrowth: { a: 'act', f: ['קצב העלייה החודשי של ממוצע 200 שבועות: האצה חדה סימנה בעבר שלב מאוחר של שוק שורי.', 'The monthly growth of the 200-week average: sharp acceleration marked late bull phases in the past.'] },
    mayer: { a: 'val', n: /מאייר|mayer/i, z: [z(0.8, G, 'זול מאוד', 'very cheap', 'המחיר נמוך ב-20% ויותר מממוצע 200 יום: היסטורית אזור קנייה מצוין לטווח ארוך.', 'Price is 20%+ below the 200-day average: historically an excellent long-term buying zone.'), z(1, B, 'מתחת לממוצע', 'below average', 'המחיר מתחת לממוצע 200 יום: שוק חלש, אבל לא קיצוני.', 'Price is below the 200-day average: a weak market, not extreme.'), z(1.5, Y, 'רגיל', 'normal', 'המחיר מעל הממוצע בטווח הרגיל של שוק בריא.', 'Price is above the average within the normal range of a healthy market.'), z(2.4, O, 'מתוח', 'stretched', 'המחיר מתוח מעל הממוצע. לא קיצון, אבל זהירות.', 'Price is stretched above the average. Not extreme, but caution.'), z(INF, R, 'חום יתר', 'overheated', 'מעל 2.4: אזור השיאים ההיסטורי של ביטקוין.', 'Above 2.4: bitcoin\'s historical top zone.')], hot: 'hi' },
    mayerbands: { a: 'ma', z: MAZ(0.8, 2.4) }, mult90: { a: 'val', n: /מכפיל|multiple/i, z: [z(0.85, G, 'זול', 'cheap'), z(1.15, Y, 'רגיל', 'normal'), z(INF, R, 'מתוח', 'stretched')], hot: 'hi' }, heat200: { a: 'act', f: ['צבע המפה הוא קצב השינוי החודשי של ממוצע 200 שבועות. אדום = עלייה מהירה (מחומם).', 'The heatmap colour is the monthly change of the 200-week average. Red = fast rise (hot).'] },
    pitop: { a: 'ma', z: MAZ(0.8, 0.97) }, pibottom: { a: 'ma', z: MAZ(0.9, 2) }, pitopbottom: { a: 'ma', z: MAZ(0.8, 1.6) },
    // ---- indicators ----
    rsid: { a: 'osc', z: RSI, hot: 'hi', f: ['RSI יומי מגיב מהר ומתאים לטווח של ימים עד שבועות. איתות חזק = דיברגנס: מחיר עושה שפל חדש ו-RSI לא.', 'Daily RSI reacts fast and suits a horizon of days to weeks. A strong signal = divergence: price makes a new low and RSI does not.'] },
    rsiw: { a: 'osc', z: RSI, hot: 'hi', f: ['RSI שבועי מתאים למגמה של חודשים. מתחת ל-30 שבועי קרה רק בתחתיות של מחזורים.', 'Weekly RSI suits a trend of months. Below 30 weekly happened only at cycle lows.'] },
    rsim: { a: 'osc', z: RSI, hot: 'hi', f: ['RSI חודשי: מעל 90 סימן בעבר שיאי מחזור, מתחת ל-45 אזורי צבירה.', 'Monthly RSI: above 90 marked cycle tops, below 45 accumulation zones.'] },
    macdw: { a: 'osc', z: [z(0, B, 'שלילי', 'negative', 'קו ה-MACD מתחת לאפס: מגמה שבועית שלילית.', 'MACD below zero: a negative weekly trend.'), z(INF, G, 'חיובי', 'positive', 'קו ה-MACD מעל אפס: מגמה שבועית חיובית.', 'MACD above zero: a positive weekly trend.')], hot: 0, f: ['החיתוך של קו ה-MACD עם קו האות הוא הטריגר; החיתוך באזור שלילי עמוק היה חזק יותר בעבר.', 'The MACD crossing its signal line is the trigger; crosses deep in negative territory were stronger in the past.'] },
    stochrsi: { a: 'osc', z: [z(20, G, 'מכירת יתר', 'oversold', 'מתחת ל-20: לחץ מכירה מוגזם בטווח הקצר; לרוב מקדים ריבאונד של ימים.', 'Below 20: short-term selling overdone; usually precedes a bounce of days.'), z(80, Y, 'ניטרלי', 'neutral'), z(INF, R, 'קניית יתר', 'overbought', 'מעל 80: התלהבות קצרת טווח; לרוב מקדים עצירה או תיקון קטן.', 'Above 80: short-term excitement; usually precedes a pause or small pullback.')], hot: 'hi' },
    boll: { a: 'ma', m: 0, z: MAZ(0.93, 1.07), f: ['רצועות בולינג\'ר: נגיעה ברצועה העליונה במגמה עולה היא כוח, לא בהכרח מכירה. חזרה אל הממוצע האמצעי היא הבדיקה.', 'Bollinger bands: touching the upper band in an uptrend is strength, not necessarily a sell. The return to the middle average is the test.'] },
    bbw: { a: 'osc', z: [z(8, B, 'דחוס מאוד', 'very tight', 'הרצועות צרות מאוד: שקט לפני תנועה גדולה. הכיוון לא ידוע, אבל התנודתיות עומדת לחזור.', 'Bands very tight: the calm before a big move. Direction is unknown, but volatility is about to return.'), z(20, Y, 'רגיל', 'normal'), z(INF, R, 'רחב', 'wide', 'תנודתיות גבוהה: התנועה הגדולה כבר קורית.', 'High volatility: the big move is already happening.')], hot: 0, u: '%' },
    vol30: { a: 'osc', z: [z(35, B, 'שקט', 'calm', 'תנודתיות נמוכה: שקט יחסי, שבעבר הקדים תנועה חדה.', 'Low volatility: relative calm, which preceded sharp moves.'), z(70, Y, 'רגיל', 'normal'), z(INF, R, 'סוער', 'stormy', 'תנודתיות גבוהה: שוק פאניקה או אופוריה.', 'High volatility: panic or euphoria.')], hot: 0, u: '%' },
    vol365: { a: 'osc', z: [z(45, B, 'נמוכה', 'low'), z(75, Y, 'רגילה', 'normal'), z(INF, R, 'גבוהה', 'high')], hot: 0, u: '%', f: ['התנודתיות השנתית של ביטקוין יורדת לאורך השנים: הנכס מתבגר.', 'Bitcoin\'s yearly volatility trends down over the years: the asset is maturing.'] },
    sharpe: { a: 'osc', z: [z(0, B, 'שלילי', 'negative', 'בשנה האחרונה התשואה לא פיצתה על הסיכון.', 'Over the last year the return did not pay for the risk.'), z(1, Y, 'בינוני', 'moderate'), z(2.5, G, 'טוב', 'good'), z(INF, R, 'קיצוני', 'extreme', 'תשואה מותאמת סיכון קיצונית: מופיע בשלבים חמים של שוק שורי.', 'Extreme risk-adjusted return: appears in hot bull phases.')], hot: 'hi' },
    sortino: { a: 'osc', z: [z(0, B, 'שלילי', 'negative'), z(1.5, Y, 'בינוני', 'moderate'), z(4, G, 'טוב', 'good'), z(INF, R, 'קיצוני', 'extreme')], hot: 'hi' },
    roi1y: { a: 'osc', n: /ROI|תשואה/i, z: [z(-50, G, 'ירידה עמוקה', 'deep loss', 'ירידה של מעל 50% בשנה: אזור תחתיות מחזור בעבר.', 'A fall of over 50% in a year: cycle-low territory in the past.'), z(0, B, 'שלילי', 'negative'), z(150, Y, 'חיובי', 'positive'), z(INF, R, 'קיצוני', 'extreme', 'עלייה של מעל 150% בשנה: אופוריה של שוק שורי.', 'A rise of over 150% in a year: bull-market euphoria.')], hot: 'hi', u: '%' },
    cagr4y: { a: 'osc', z: [z(20, G, 'נמוך', 'low'), z(60, Y, 'בינוני', 'moderate'), z(INF, R, 'גבוה', 'high')], hot: 'hi', u: '%', f: ['התשואה השנתית הממוצעת ב-4 שנים יורדת ממחזור למחזור: תשואה פוחתת.', 'The 4-year average annual return falls from cycle to cycle: diminishing returns.'] },
    zprice: { a: 'osc', z: [z(-1, G, 'זול', 'cheap', 'המחיר נמוך מהממוצע השנתי ביותר מסטיית תקן.', 'Price is more than one standard deviation below the yearly average.'), z(1, Y, 'רגיל', 'normal'), z(2, O, 'גבוה', 'high'), z(INF, R, 'קיצוני', 'extreme')], hot: 'hi' },
    beam: { a: 'val', z: [z(0.4, G, 'זול', 'cheap'), z(0.8, Y, 'רגיל', 'normal'), z(INF, R, 'יקר', 'expensive')], hot: 'hi' },
    temperature: { a: 'val', z: [z(1, G, 'קר', 'cold'), z(4, Y, 'פושר', 'mild'), z(6, O, 'חם', 'warm'), z(INF, R, 'רותח', 'hot')], hot: 'hi' },
    fng: { a: 'osc', n: /מדד F&G|F&G Index|Fear & Greed Index/i, z: [z(25, G, 'פחד קיצוני', 'extreme fear', 'השוק בפחד קיצוני: היסטורית קנייה בפחד קיצוני הניבה תשואות טובות לטווח של חודשים.', 'Extreme fear: historically, buying in extreme fear paid well over months.'), z(45, B, 'פחד', 'fear'), z(55, Y, 'ניטרלי', 'neutral'), z(75, O, 'חמדנות', 'greed'), z(INF, R, 'חמדנות קיצונית', 'extreme greed', 'חמדנות קיצונית: היסטורית זמן לזהירות ולמימוש חלקי.', 'Extreme greed: historically a time for caution and partial profit-taking.')], hot: 'hi' },
    fng100: { a: 'osc', z: [z(25, G, 'פחד קיצוני', 'extreme fear'), z(45, B, 'פחד', 'fear'), z(55, Y, 'ניטרלי', 'neutral'), z(75, O, 'חמדנות', 'greed'), z(INF, R, 'חמדנות קיצונית', 'extreme greed')], hot: 'hi' },
    funding: { a: 'osc', z: [z(-0.005, G, 'שלילי', 'negative', 'השורטים משלמים ללונגים: השוק ממונף לירידה. סחיטת שורטים (קפיצה חדה) אפשרית.', 'Shorts pay longs: the market is leveraged short. A short squeeze (sharp jump) is possible.'), z(0.012, Y, 'רגיל', 'normal', 'מימון רגיל: אין עודף מינוף לאחד הצדדים.', 'Normal funding: no excess leverage on either side.'), z(0.03, O, 'גבוה', 'high', 'הלונגים משלמים הרבה: יש עודף מינוף ללונג.', 'Longs pay a lot: excess long leverage.'), z(INF, R, 'קיצוני', 'extreme', 'מימון קיצוני: עודף לונגים ממונפים. בעבר הקדים "ניקוי" חד של לונגים.', 'Extreme funding: crowded leveraged longs. In the past it preceded a sharp long flush.')], hot: 'hi', u: '%' },
    // ---- on-chain (BTC) ----
    realized: { a: 'ma', n: /מחיר ממומש|Realized Price|^Realized$/i, z: MAZ(0.85, 2.5), f: ['Realized Price הוא העלות הממוצעת של כל המחזיקים. מתחתיו השוק כולו בהפסד, שם היו תחתיות 2015, 2018, 2022.', 'Realized price is the average cost of all holders. Below it the whole market is at a loss: the 2015, 2018 and 2022 lows.'] },
    deltatop: { a: 'ma', m: 0, n: /Delta/i, z: MAZ(0.85, 2.5), f: ['Delta Price היה רצפת התחתיות של מחזורים קודמים; Top Price סימן את השיאים.', 'Delta Price was the floor of past cycle lows; Top Price marked the tops.'] },
    mvrv: { a: 'val', pos: true, n: /^MVRV$/i, z: [z(1, G, 'מתחת לעלות', 'below cost', 'השוק מתחת לעלות הממוצעת של המחזיקים: אזור התחתיות ההיסטורי.', 'The market is below holders\' average cost: the historical bottom zone.'), z(1.5, B, 'זול', 'cheap'), z(2.4, Y, 'רגיל', 'normal'), z(3.2, O, 'מתוח', 'stretched'), z(INF, R, 'חום יתר', 'overheated', 'מעל 3.2: אזור שיאי המחזור.', 'Above 3.2: the cycle-top zone.')], hot: 'hi' },
    mvrvbands: { a: 'val', pos: true, n: /^MVRV$/i, z: [z(1, G, 'מתחת לעלות', 'below cost'), z(1.5, B, 'זול', 'cheap'), z(2.4, Y, 'רגיל', 'normal'), z(3.2, O, 'מתוח', 'stretched'), z(INF, R, 'חום יתר', 'overheated')], hot: 'hi' },
    mvrvz: { a: 'val', z: [z(0, G, 'זול מאוד', 'very cheap', 'מתחת ל-0: שווי השוק מתחת לשווי הממומש. בכל המחזורים זה היה אזור קנייה.', 'Below 0: market cap below realized cap. In every cycle a buying zone.'), z(2, B, 'זול', 'cheap'), z(5, Y, 'ביניים', 'middle'), z(7, O, 'מתחמם', 'warming'), z(INF, R, 'חום יתר', 'overheated', 'מעל 7: אזור השיאים ההיסטורי.', 'Above 7: the historical top zone.')], hot: 'hi' },
    nupl: { a: 'val', z: [z(0, G, 'כניעה', 'capitulation', 'רוב השוק בהפסד: אזור תחתיות.', 'Most of the market at a loss: bottom zone.'), z(0.25, B, 'תקווה/פחד', 'hope/fear'), z(0.5, Y, 'אופטימיות', 'optimism'), z(0.75, O, 'אמונה', 'belief'), z(INF, R, 'אופוריה', 'euphoria', 'רוב שווי השוק הוא רווח לא ממומש: אזור שיאים.', 'Most of market cap is unrealized profit: top zone.')], hot: 'hi' },
    rcap: { a: 'act', n: /שווי ממומש|Realized Cap/i, f: ['השווי הממומש הוא הכסף שהושקע בביטקוין בפועל. כשהוא עולה, כסף חדש נכנס.', 'Realized cap is the money actually invested in bitcoin. When it rises, new money is coming in.'] }, thermocap: { a: 'act', n: /Thermocap/i }, mcapthermo: { a: 'val', z: [z(4, G, 'זול', 'cheap'), z(12, Y, 'רגיל', 'normal'), z(25, O, 'מתוח', 'stretched'), z(INF, R, 'חום יתר', 'overheated')], hot: 'hi' },
    thermomult: { a: 'val', z: [z(4, G, 'זול', 'cheap'), z(12, Y, 'רגיל', 'normal'), z(25, O, 'מתוח', 'stretched'), z(INF, R, 'חום יתר', 'overheated')], hot: 'hi' },
    nvt: { a: 'val', n: /^NVT$/i, z: [z(40, G, 'זול ביחס לשימוש', 'cheap vs usage'), z(90, Y, 'רגיל', 'normal'), z(INF, R, 'יקר ביחס לשימוש', 'expensive vs usage')], hot: 'hi' },
    nvts: { a: 'val', z: [z(45, G, 'זול ביחס לשימוש', 'cheap vs usage'), z(120, Y, 'רגיל', 'normal'), z(INF, R, 'יקר ביחס לשימוש', 'expensive vs usage')], hot: 'hi' },
    ntx: { a: 'act' }, addresses: { a: 'act' }, txvol: { a: 'act' }, avgtx: { a: 'act' }, costtx: { a: 'act' }, utxo: { a: 'act' }, blocksize: { a: 'act' }, tradevol: { a: 'act' },
    metcalfe: { a: 'act', n: /Metcalfe/i, f: ['ערך מטקאלף מחושב ממספר המשתמשים. כששווי השוק רחוק מעליו, המחיר מקדים את השימוש ברשת.', 'Metcalfe value comes from the number of users. When market cap is far above it, price runs ahead of network use.'] }, adrbal: { a: 'act' }, exbal: { a: 'act', inv: true, f: ['ירידה ביתרות בבורסות = מטבעות יוצאים לארנקים פרטיים (פחות היצע זמין למכירה). עלייה = מטבעות נכנסים לבורסות, לרוב כדי למכור.', 'Falling exchange balances = coins leaving to private wallets (less supply for sale). Rising = coins moving to exchanges, usually to sell.'] },
    // ---- mining ----
    hash: { a: 'act' }, revenue: { a: 'act' }, revbtc: { a: 'act' }, difficulty: { a: 'act', n: /^קושי$|^Difficulty$/i }, hashprice: { a: 'act' }, fees: { a: 'act' }, feeshare: { a: 'act' }, feepertx: { a: 'act' }, security: { a: 'act' }, blocksday: { a: 'act', n: /ממוצע 30|30-day/i }, hpvol: { a: 'act' },
    puell: { a: 'val', z: [z(0.5, G, 'זול', 'cheap', 'הכנסות הכורים נמוכות מאוד ביחס לשנה: כניעת כורים, אזור תחתיות.', 'Miner revenue very low versus the year: miner capitulation, bottom zone.'), z(1.2, B, 'נמוך', 'low'), z(2.5, Y, 'רגיל', 'normal'), z(4, O, 'גבוה', 'high'), z(INF, R, 'חום יתר', 'overheated')], hot: 'hi' },
    diffribbon: { a: 'act', f: ['כשהממוצעים של הקושי מתכווצים ומתהפכים, כורים נכנעים. ההתרחבות מחדש סימנה בעבר תחתיות.', 'When the difficulty averages compress and invert, miners capitulate. Re-expansion marked lows in the past.'] },
    retarget: { a: 'act' }, blocktime: { a: 'osc', z: [z(9.5, G, 'מהיר', 'fast'), z(10.5, Y, 'רגיל', 'normal'), z(INF, R, 'איטי', 'slow')], hot: 0 },
    efloor: { a: 'ma', z: MAZ(0.9, 2) },
    // ---- price ----
    history: { a: 'px' }, candles: { a: 'px' }, returns: { a: 'px' }, yearly: { a: 'px' }, weekday: { a: 'px' }, perf: { a: 'px' }, nlb: { a: 'px' }, bearmarkets: { a: 'px' }, roipeaks: { a: 'px' }, dayshigher: { a: 'px' }, yearhl: { a: 'px' }, profdays: { a: 'px' },
    drawdown: { a: 'osc', z: [z(-75, G, 'ירידה קיצונית', 'extreme drawdown', 'ירידה של 75% ויותר מהשיא: עומק התחתיות של מחזורים קודמים.', 'A drop of 75% or more from the high: the depth of past cycle lows.'), z(-50, B, 'שוק דובי', 'bear market', 'ירידה של 50%–75%: שוק דובי מובהק.', 'A 50-75% drop: a clear bear market.'), z(-20, Y, 'תיקון', 'correction'), z(INF, O, 'קרוב לשיא', 'near the high')], hot: 0, u: '%' },
    daysath: { a: 'act', f: ['ימים מאז שיא כל הזמנים: בשווקים דוביים קודמים עברו בערך 1,000–1,100 ימים עד שיא חדש.', 'Days since the all-time high: in past bear markets it took about 1,000-1,100 days to a new high.'] },
    dominance: { a: 'rel', f: ['דומיננטיות עולה = כסף זורם לביטקוין על חשבון האלטים (אופייני לשוק דובי ולתחילת שוק שורי). ירידה חדה = "עונת אלטים".', 'Rising dominance = money flows into bitcoin over alts (typical of bear markets and early bull markets). A sharp fall = "alt season".'] },
    flippening: { a: 'rel' }, btcgold: { a: 'rel', f: ['מחיר ביטקוין בזהב: עלייה = ביטקוין חזק מהזהב.', 'Bitcoin priced in gold: rising = bitcoin beats gold.'] }, supply: { a: 'act', mul: 100, u: '%' }, halvingprog: { a: 'px' }, halvingtable: { a: 'px' }, issuance: { a: 'act' }, sfratio: { a: 'act' }, schedule: { a: 'act' }, cyclelow: { a: 'px' }, comparebull: { a: 'px' },
    // ---- markets / macro / etf ----
    dxy: { a: 'rel', inv: true, f: ['דולר חזק (DXY עולה) הוא היסטורית רוח נגדית לביטקוין; דולר נחלש הוא רוח גבית.', 'A strong dollar (DXY rising) has been a headwind for bitcoin; a weakening dollar a tailwind.'] },
    vix: { a: 'rel', inv: true, f: ['VIX = מדד הפחד של וול סטריט. קפיצות חדות לוו לרוב גם בירידות בביטקוין בטווח הקצר.', 'VIX = Wall Street\'s fear gauge. Sharp spikes usually came with short-term bitcoin falls too.'] },
    tnx: { a: 'rel', inv: true }, assets: { a: 'px' }, oil: { a: 'rel' }, eurusd: { a: 'rel' }, rut: { a: 'rel' }, tlt: { a: 'rel' }, coppergold: { a: 'rel' }, ndx: { a: 'rel' },
    corrspx: { a: 'osc', n: /מתאם 50|50.?d(ay)? corr/i, z: [z(0, G, 'הפוך', 'inverse'), z(0.3, Y, 'חלש', 'weak'), z(0.6, O, 'בינוני', 'moderate'), z(INF, R, 'חזק', 'strong', 'ביטקוין זז יחד עם המניות: אירועי מאקרו (ריבית, אינפלציה) משפיעים עליו ישירות.', 'Bitcoin moves with stocks: macro events (rates, inflation) hit it directly.')], hot: 0 },
    corrndx: { a: 'osc', z: [z(0, G, 'הפוך', 'inverse'), z(0.3, Y, 'חלש', 'weak'), z(0.6, O, 'בינוני', 'moderate'), z(INF, R, 'חזק', 'strong')], hot: 0 },
    corrgold: { a: 'osc', z: [z(0, B, 'הפוך', 'inverse'), z(0.3, Y, 'חלש', 'weak'), z(0.6, O, 'בינוני', 'moderate'), z(INF, G, 'חזק', 'strong')], hot: 0 },
    usm2: { a: 'act', f: ['צמיחה בכמות הכסף (M2) היא רוח גבית לנכסי סיכון. ביטקוין הגיב בעבר לשינוי במגמת M2 בפיגור של חודשים.', 'Money-supply growth (M2) is a tailwind for risk assets. Bitcoin reacted to M2 trend changes with a lag of months.'] },
    usm1: { a: 'act' }, fedbs: { a: 'act' }, gliq: { a: 'act' }, tetheryoy: { a: 'act' }, tethermom: { a: 'act' },
    fedfunds: { a: 'rel', inv: true, f: ['ריבית גבוהה מייקרת כסף ופוגעת בנכסי סיכון; תחילת מחזור הורדות ריבית הייתה היסטורית רוח גבית (בפיגור).', 'High rates make money expensive and hurt risk assets; the start of a cutting cycle was historically a tailwind (with a lag).'] },
    cpi: { a: 'act', inv: true }, mortgage: { a: 'rel', inv: true },
    etfvolume: { a: 'act' }, ibit: { a: 'act' }, fbtc: { a: 'act' }, gbtc: { a: 'act' }, arkb: { a: 'act' }, treasuries: { a: 'act' },
    liqheat: { a: 'none' }, cbprem: { a: 'osc', n: /פרמי|premium/i, z: [z(-0.05, R, 'פרמיה שלילית', 'negative premium', 'בקוינבייס (קונים אמריקאים ומוסדיים) משלמים פחות מבבייננס: לחץ מכירה אמריקאי.', 'Coinbase (US and institutional buyers) pays less than Binance: US selling pressure.'), z(0.05, Y, 'ניטרלי', 'neutral'), z(INF, G, 'פרמיה חיובית', 'positive premium', 'הקונים האמריקאים משלמים יותר: ביקוש אמריקאי חזק, שתמך בעליות בעבר.', 'US buyers pay more: strong US demand, which supported rallies in the past.')], hot: 0, u: '%' }, dca: { a: 'none' }, roicalc: { a: 'none' }, plcalc: { a: 'none' }, riskdca: { a: 'none' }, exitplan: { a: 'none' },
  };
  const CAT_DEFAULT = { pricedbtc: 'rel', macro: 'rel', etf: 'act', mining: 'act', onchain: 'act', price: 'px', halving: 'px', ma: 'ma', indicators: 'osc' };
  // assets priced in bitcoin: the line rising = bitcoin weaker than that asset
  const CAT_CFG = { pricedbtc: { a: 'rel', inv: true, f: ['הקו מראה כמה ביטקוין עולה הנכס הזה. עלייה = הנכס חזק מביטקוין (ביטקוין מפגר); ירידה = ביטקוין מוביל.', 'The line shows the asset priced in bitcoin. Rising = the asset beats bitcoin (bitcoin lags); falling = bitcoin leads.'] } };

  // ---------- helpers ----------
  const he = () => (window.__liveCtx ? window.__liveCtx().lang === 'he' : true);
  const T = (h, e) => (he() ? h : e);
  const fin = (v) => typeof v === 'number' && isFinite(v);
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const toSec = (x) => (typeof x === 'number' ? (x > 1e11 ? x / 1000 : x < 3000 && x > 1900 ? Date.UTC(x, 6, 1) / 1000 : x) : typeof x === 'string' ? Date.parse(x.length <= 10 ? x + 'T00:00:00Z' : x) / 1000 : x instanceof Date ? x.getTime() / 1000 : NaN);
  const fmtNum = (v, u) => {
    if (!fin(v)) return '—';
    const a = Math.abs(v);
    const s = a >= 1e12 ? (v / 1e12).toFixed(2) + 'T' : a >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : a >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : a >= 1e4 ? Math.round(v).toLocaleString('en-US') : a >= 100 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : a >= 0.01 ? v.toFixed(3) : v.toPrecision(2);
    return s + (u || '');
  };
  const pc = (v) => (fin(v) ? (v >= 0 ? '+' : '') + (Math.abs(v) >= 10 ? Math.round(v * 100) : (v * 100).toFixed(1)) + '%' : '—');
  const bd = (s) => '<bdi dir="ltr">' + s + '</bdi>';
  const dstr = (t) => new Date(t * 1000).toLocaleDateString(he() ? 'he-IL' : 'en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

  function clean(x, y) { const X = [], Y = []; for (let i = 0; i < x.length; i++) { const t = toSec(x[i]), v = y[i]; if (fin(t) && fin(v)) { X.push(t); Y.push(v); } } return { x: X, y: Y }; }
  function priceLike(y) {
    const c = window.__liveCtx && window.__liveCtx(); if (!c || !c.d || !c.d.P) return false;
    const P = c.d.P.v[c.d.P.v.length - 1], v = y[y.length - 1];
    return fin(v) && v > 0 && Math.abs(v / P - 1) < 0.25;
  }
  function fromInfo(info, m, nre) {
    if (!info || !info.lines || !info.lines.length) return null;
    let L = info.lines[Math.min(m || 0, info.lines.length - 1)];
    if (nre) { const hit = info.lines.find((x) => nre.test(x.name || '')); if (!hit) return null; L = hit; }
    return Object.assign(clean(L.data.map((p) => p.time), L.data.map((p) => p.value)), { name: L.name });
  }
  const PRICE_RE = /price|מחיר|BTC\/USD|ביטקוין \(|bitcoin \(/i;
  function fromPlotly(box, m, title, nre) {
    const pl = box && (box.data ? box : box.querySelector && box.querySelector('.js-plotly-plot'));
    const tr = (pl && pl.data) || []; const ok = [];
    // the indicator is on the main axis; the bitcoin price overlay sits on y2
    // hidden (legend-only) traces count too: some charts colour the price by the indicator and keep the indicator line hidden
    const all = tr.filter((t) => t && t.y && t.x && t.y.length >= 8);
    all.forEach((t) => { if (!(nre && nre.test(t.name || '')) && PRICE_RE.test(t.name || '') && priceLike(Array.from(t.y).filter(fin))) return; ok.push(t); });
    // pick the trace that is the indicator: named like the chart (or the config's regex), not the price or a helper line
    const words = String(title || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);
    const score = (t) => { const n = String(t.name || '').toLowerCase(); let k = 0; if (nre && nre.test(t.name || '')) k += 10; words.forEach((w) => { if (n.includes(w)) k += 2; }); if (priceLike(Array.from(t.y).filter(fin))) k -= 5; if (t.visible === 'legendonly') k -= 1; return k; };
    let t = null;
    if (m != null && ok[m]) t = ok[m];
    else { let best = -1e9; ok.forEach((x) => { const k = score(x); if (k > best) { best = k; t = x; } }); }
    t = t || all[0]; if (!t) return null;
    return Object.assign(clean(Array.from(t.x), Array.from(t.y)), { name: t.name || '' });
  }
  function priceAt(ctx, t) { const p = ctx.at(ctx.d.P, t); return fin(p) && p > 0 ? p : NaN; }
  function back(s, days) { const n = s.x.length; if (!n) return NaN; const tt = s.x[n - 1] - days * 86400; let lo = 0, hi = n - 1; while (lo < hi) { const md = (lo + hi + 1) >> 1; if (s.x[md] <= tt) lo = md; else hi = md - 1; } return s.x[lo] <= tt ? s.y[lo] : NaN; }
  function pctl(arr, v) { let n = 0, k = 0; for (const a of arr) { if (!fin(a)) continue; n++; if (a <= v) k++; } return n ? k / n : NaN; }
  function zoneOf(Z, v) { if (!Z) return -1; for (let i = 0; i < Z.length; i++) if (v < Z[i][0]) return i; return Z.length - 1; }
  const median = (a) => { if (!a.length) return NaN; const s = a.slice().sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // what bitcoin did after readings like today's (same zone, or a percentile band ±7.5 when there are no zones)
  function analog(ctx, s, test) {
    const out = {}; const lastP = ctx.d.P.t0 + (ctx.d.P.v.length - 1) * 86400; let lastT = -1e18;
    [30, 90, 365].forEach((h) => {
      const r = []; lastT = -1e18;
      for (let i = 0; i < s.x.length; i++) {
        const t = s.x[i]; if (t - lastT < 5 * 86400) continue; // at most one sample every 5 days
        if (!test(s.y[i], i) || t + h * 86400 > lastP) continue;
        const p0 = priceAt(ctx, t), p1 = priceAt(ctx, t + h * 86400); if (!fin(p0) || !fin(p1)) continue;
        r.push(p1 / p0 - 1); lastT = t;
      }
      out[h] = r.length >= 8 ? { med: median(r), up: r.filter((v) => v > 0).length / r.length, n: r.length } : null;
    });
    return out;
  }
  function analogTxt(a) {
    const cell = (h, lbl) => (a[h] ? '<li><b>' + lbl + ':</b> ' + T('בחציון ', 'median ') + bd(pc(a[h].med)) + T(', והמחיר היה גבוה יותר ב-', ', price higher in ') + Math.round(a[h].up * 100) + T('% מהמקרים', '% of cases') + ' <span class="muted">(' + a[h].n + T(' מקרים)', ' cases)') + '</span></li>' : '<li><b>' + lbl + ':</b> ' + T('אין מספיק מקרים דומים בהיסטוריה.', 'not enough similar cases in history.') + '</li>');
    return '<ul class="lv-an">' + cell(30, T('טווח קצר (30 יום)', 'Short term (30 days)')) + cell(90, T('טווח בינוני (90 יום)', 'Medium term (90 days)')) + cell(365, T('טווח ארוך (שנה)', 'Long term (a year)')) + '</ul>';
  }
  function trendWord(s) {
    const v = s.y[s.y.length - 1], v14 = back(s, 14), v60 = back(s, 60);
    if (!fin(v14) || !fin(v60)) return '';
    const up14 = v > v14, up60 = v > v60;
    return up14 && up60 ? T('עולה בשבועיים ובחודשיים האחרונים', 'rising over both the last two weeks and two months') : !up14 && !up60 ? T('יורד בשבועיים ובחודשיים האחרונים', 'falling over both the last two weeks and two months') : up14 ? T('עלה בשבועיים האחרונים אחרי ירידה בחודשיים', 'up over the last two weeks after a two-month decline') : T('ירד בשבועיים האחרונים אחרי עלייה בחודשיים', 'down over the last two weeks after a two-month rise');
  }
  function nextLevel(Z, i, v, u) {
    if (!Z || i < 0) return '';
    const parts = [];
    if (i > 0) parts.push(T('הסף התחתון של האזור: ', 'lower edge of the zone: ') + bd(fmtNum(Z[i - 1][0], u)) + ' (' + T(Z[i - 1][1], Z[i - 1][2]) + T(' מתחתיו)', ' below it)'));
    if (i < Z.length - 1) parts.push(T('הסף העליון: ', 'upper edge: ') + bd(fmtNum(Z[i][0], u)) + ' (' + T(Z[i + 1][1], Z[i + 1][2]) + T(' מעליו)', ' above it)'));
    return parts.join(' · ');
  }
  function box(color, val, zoneLbl, title, paras) {
    return '<div class="rk-wrap lv-wrap"><div class="rk-now lv-now" dir="' + (he() ? 'rtl' : 'ltr') + '"><div class="rk-v" style="border-color:' + color + '"><b style="color:' + color + '">' + val + '</b><span>' + esc(zoneLbl) + '</span></div><div class="rk-t"><h4>' + esc(title) + T(' · מה זה אומר עכשיו', ' · what it says now') + '</h4>' + paras.filter(Boolean).map((p) => '<div class="lv-p">' + p + '</div>').join('') + '<p class="muted lv-note">' + T('הערכים מתעדכנים עם הנתונים והמחיר החי. "מה צפוי" מבוסס על מה שקרה לביטקוין בעבר אחרי קריאות דומות, לא הבטחה ולא ייעוץ השקעות.', 'Values update with the data and live price. "What to expect" is based on what bitcoin did after similar readings in the past, not a promise or investment advice.') + '</p></div></div></div>';
  }

  // ---------- archetypes ----------
  function zoned(ctx, c, s, title, opt) {
    const v = s.y[s.y.length - 1], Z = c.z, i = zoneOf(Z, v), zn = Z ? Z[i] : null, P = pctl(s.y, v);
    const col = zn ? zn[3] : S, lbl = zn ? T(zn[1], zn[2]) : '';
    const u = c.u || '', since = dstr(s.x[0]);
    const pts = c.a === 'osc' || u === '%' || (v <= 0 || back(s, 365) <= 0);
    const chg = (d) => { const b = back(s, d); return fin(b) ? (pts ? bd((v - b >= 0 ? '+' : '') + fmtNum(v - b)) + (u === '%' ? T(' נק\' אחוז', ' pp') : '') : bd(pc(v / b - 1))) : '—'; };
    const a = analog(ctx, s, zn ? (x) => zoneOf(Z, x) === i : (x) => Math.abs(pctl(s.y, x) - P) <= 0.075);
    const meaning = zn && (zn[4] || zn[5]) ? T(zn[4], zn[5]) : (c.hot === 'hi' ? (P > 0.8 ? T('הערך גבוה ביחס להיסטוריה של האינדיקטור: אזור של חום יתר.', 'High versus its own history: an overheated zone.') : P < 0.2 ? T('הערך נמוך ביחס להיסטוריה: אזור זול.', 'Low versus its history: a cheap zone.') : T('הערך בטווח הביניים של ההיסטוריה שלו.', 'In the middle of its historical range.')) : T('הערך באזור "' + lbl + '".', 'The value is in the "' + lbl + '" zone.'));
    return box(col, bd(fmtNum(v, u)), lbl, title, [
      '<b>' + T('עכשיו: ', 'Now: ') + '</b>' + bd(fmtNum(v, u)) + T(' · שינוי בשבוע: ', ' · week: ') + chg(7) + T(' · בחודש: ', ' · month: ') + chg(30) + T(' · בשנה: ', ' · year: ') + chg(365) + '. ' + T('גבוה מ-', 'Higher than ') + Math.round(P * 100) + T('% מהימים מאז ', '% of days since ') + since + '. ' + (trendWord(s) ? T('הכיוון: ', 'Direction: ') + trendWord(s) + '.' : ''),
      '<b>' + T('מה זה אומר לסוחר: ', 'What it means for a trader: ') + '</b>' + meaning,
      '<b>' + T('על מה לשים דגש: ', 'What to watch: ') + '</b>' + [c.f ? T(c.f[0], c.f[1]) : '', nextLevel(Z, i, v, u)].filter(Boolean).join(' '),
      '<b>' + T('מה צפוי, לפי מה שקרה בעבר אחרי קריאה דומה (' + (zn ? 'אזור "' + lbl + '"' : 'אותו אחוזון בערך') + '):', 'What to expect, by what happened after a similar reading (' + (zn ? '"' + lbl + '" zone' : 'about the same percentile') + '):') + '</b>' + analogTxt(a) + (opt && opt.extra ? opt.extra : ''),
    ]);
  }
  function maArch(ctx, c, s, title) {
    // s = the moving-average line; the indicator is price / line
    const r = { x: [], y: [] };
    s.x.forEach((t, i) => { const p = priceAt(ctx, t); if (fin(p) && s.y[i] > 0) { r.x.push(t); r.y.push(p / s.y[i]); } });
    if (r.x.length < 30) return '';
    const live = window.__liveCtx().livePrice; if (fin(live)) r.y[r.y.length - 1] = live / s.y[s.y.length - 1];
    const lineNow = s.y[s.y.length - 1], line30 = back(s, 30), slope = fin(line30) ? lineNow / line30 - 1 : NaN;
    const extra = '<p><b>' + T('הקו עצמו: ', 'The line itself: ') + '</b>' + bd('$' + Math.round(lineNow).toLocaleString('en-US')) + T(', בחודש האחרון ', ', over the last month ') + bd(pc(slope)) + (fin(slope) ? (slope > 0.005 ? T(' (עולה: מגמה ארוכה חיובית).', ' (rising: positive long trend).') : slope < -0.005 ? T(' (יורד: מגמה ארוכה שלילית).', ' (falling: negative long trend).') : T(' (שטוח).', ' (flat).')) : '') + ' ' + T('המחיר עכשיו ', 'Price now is ') + bd(pc(r.y[r.y.length - 1] - 1)) + T(' ממנו.', ' from it.') + '</p>';
    return zoned(ctx, Object.assign({}, c, { u: '', z: c.z }), r, title + ' (' + T('מחיר חלקי הקו', 'price / line') + ')', { extra });
  }
  function actArch(ctx, c, s, title) {
    const v = s.y[s.y.length - 1], m30 = avg(s, 30), m365 = avg(s, 365), prev = avgAt(s, 365, 365), yy = fin(prev) && prev ? m30 / prev - 1 : NaN, vs = fin(m365) && m365 ? m30 / m365 - 1 : NaN;
    const P = pctl(s.y, v), inv = !!c.inv;
    const good = fin(yy) ? (inv ? yy < -0.1 : yy > 0.1) : null, bad = fin(yy) ? (inv ? yy > 0.1 : yy < -0.1) : null;
    const col = good ? G : bad ? R : Y, lbl = good ? T('צומח/חיובי', 'growing / positive') : bad ? T('מתכווץ/שלילי', 'shrinking / negative') : T('יציב', 'stable');
    const a = analog(ctx, s, (x, i) => { const y0 = s.y[i - Math.min(i, 52)]; return true; });
    return box(col, bd(fmtNum(v, c.u)), lbl, title, [
      '<b>' + T('עכשיו: ', 'Now: ') + '</b>' + bd(fmtNum(v, c.u)) + T('. ממוצע החודש האחרון ', '. The last month\'s average is ') + bd(pc(vs)) + T(' מהממוצע השנתי, ו-', ' vs the yearly average, and ') + bd(pc(yy)) + T(' לעומת אותו חודש לפני שנה.', ' vs the same month a year ago.') + ' ' + T('הערך גבוה מ-', 'Higher than ') + Math.round(P * 100) + T('% מהימים מאז ', '% of days since ') + dstr(s.x[0]) + '. ' + (trendWord(s) ? T('הכיוון: ', 'Direction: ') + trendWord(s) + '.' : ''),
      '<b>' + T('מה זה אומר לסוחר: ', 'What it means for a trader: ') + '</b>' + (c.f ? T(c.f[0], c.f[1]) + ' ' : '') + T('זה מדד של פעילות ובריאות, לא איתות קנייה או מכירה ישיר. מה שחשוב הוא הכיוון לאורך חודשים: ', 'This measures activity and health, not a direct buy or sell signal. What matters is the direction over months: ') + (good ? T('הוא משתפר, וזה תומך במחיר לאורך זמן.', 'it is improving, which supports price over time.') : bad ? T('הוא נחלש, וזה לא תומך במחיר.', 'it is weakening, which does not support price.') : T('הוא יציב, בלי איתות חזק לשום כיוון.', 'it is stable, with no strong signal.')),
      '<b>' + T('על מה לשים דגש: ', 'What to watch: ') + '</b>' + T('שינוי כיוון של ממוצע החודש מול ממוצע השנה (חצייה למעלה או למטה), וסטייה בין המדד למחיר: מחיר שעולה בזמן שהפעילות יורדת הוא עלייה פחות בריאה, ולהפך.', 'A change in direction of the monthly average versus the yearly one (crossing up or down), and divergence between the metric and price: price rising while activity falls is a less healthy rise, and vice versa.'),
      '<b>' + T('מה צפוי: ', 'What to expect: ') + '</b>' + T('המדד הזה לא מנבא את המחיר בטווח הקצר. בטווח הבינוני והארוך: ', 'This metric does not predict price in the short term. Medium and long term: ') + (good ? T('צמיחה מתמשכת ברשת או בשוק לוותה בעבר במחירים גבוהים יותר בהמשך.', 'sustained growth was followed by higher prices later in the past.') : bad ? T('כל עוד ההתכווצות נמשכת, אין רוח גבית מהכיוון הזה.', 'as long as the decline continues, there is no tailwind from here.') : T('אין כרגע השפעה ברורה לכאן או לכאן.', 'no clear effect either way right now.')),
    ]);
  }
  const avg = (s, days) => { const tt = s.x[s.x.length - 1] - days * 86400; let k = 0, sum = 0; for (let i = s.x.length - 1; i >= 0 && s.x[i] >= tt; i--) { if (fin(s.y[i])) { sum += s.y[i]; k++; } } return k ? sum / k : NaN; };
  const avgAt = (s, offDays, days) => { const end = s.x[s.x.length - 1] - offDays * 86400, st = end - 30 * 86400; let k = 0, sum = 0; for (let i = 0; i < s.x.length; i++) if (s.x[i] >= st && s.x[i] <= end && fin(s.y[i])) { sum += s.y[i]; k++; } return k ? sum / k : NaN; };
  function relArch(ctx, c, s, title) {
    const v = s.y[s.y.length - 1], v30 = back(s, 30), v365 = back(s, 365), P = pctl(s.y, v);
    // correlation of the series' 30-day change with bitcoin's next 90 days, sign only, from history
    const a = analog(ctx, s, (x) => Math.abs(pctl(s.y, x) - P) <= 0.1);
    const ch30 = fin(v30) ? v / v30 - 1 : NaN, inv = !!c.inv;
    const tail = fin(ch30) ? (inv ? (ch30 < -0.02 ? 1 : ch30 > 0.02 ? -1 : 0) : (ch30 > 0.02 ? 1 : ch30 < -0.02 ? -1 : 0)) : 0;
    const col = tail > 0 ? G : tail < 0 ? R : Y;
    return box(col, bd(fmtNum(v)), tail > 0 ? T('רוח גבית', 'tailwind') : tail < 0 ? T('רוח נגדית', 'headwind') : T('ניטרלי', 'neutral'), title, [
      '<b>' + T('עכשיו: ', 'Now: ') + '</b>' + bd(fmtNum(v)) + T('. בחודש: ', '. Month: ') + bd(pc(ch30)) + T(', בשנה: ', ', year: ') + bd(pc(fin(v365) ? v / v365 - 1 : NaN)) + '. ' + T('גבוה מ-', 'Higher than ') + Math.round(P * 100) + T('% מהימים מאז ', '% of days since ') + dstr(s.x[0]) + '.',
      '<b>' + T('מה זה אומר לסוחר: ', 'What it means for a trader: ') + '</b>' + (c.f ? T(c.f[0], c.f[1]) + ' ' : '') + (tail > 0 ? T('התנועה בחודש האחרון בכיוון שהיסטורית תמך בביטקוין.', 'the last month\'s move is in the direction that historically supported bitcoin.') : tail < 0 ? T('התנועה בחודש האחרון בכיוון שהיסטורית הכביד על ביטקוין.', 'the last month\'s move is in the direction that historically weighed on bitcoin.') : T('אין תנועה משמעותית בחודש האחרון.', 'no significant move over the last month.')),
      '<b>' + T('על מה לשים דגש: ', 'What to watch: ') + '</b>' + T('הקשר בין השוק הזה לביטקוין משתנה עם הזמן; הוא חזק בעיקר בתקופות של לחץ מאקרו. שווה לעקוב אחרי שבירה של שיא או שפל של כמה חודשים.', 'The link between this market and bitcoin changes over time; it is strongest in macro-stress periods. Watch breaks of multi-month highs or lows.'),
      '<b>' + T('מה צפוי, לפי מה שקרה לביטקוין כשהמדד היה ברמה דומה:', 'What to expect, by what bitcoin did when this was at a similar level:') + '</b>' + analogTxt(a),
    ]);
  }
  function pxArch(ctx, title) {
    const d = ctx.d, P = d.P, n = P.v.length, p = fin(ctx.livePrice) ? ctx.livePrice : P.v[n - 1], tNow = P.t0 + (n - 1) * 86400;
    const s = { x: [], y: [] }; for (let i = 0; i < n; i++) { s.x.push(P.t0 + i * 86400); s.y.push(P.v[i]); }
    const ath = Math.max(...P.v.slice(-2000)), dd = p / ath - 1, y1 = back(s, 365), m1 = back(s, 30), w1 = back(s, 7);
    const s200 = d.sma200 && d.sma200[n - 1], s1400 = d.sma1400 && d.sma1400[n - 1];
    const ddS = { x: s.x, y: s.y.map((v, i) => v / Math.max(...P.v.slice(Math.max(0, i - 1500), i + 1)) - 1) };
    const Z = [z(-0.75, G, 'ירידה קיצונית', 'extreme drawdown'), z(-0.5, B, 'שוק דובי', 'bear market'), z(-0.2, Y, 'תיקון', 'correction'), z(INF, O, 'קרוב לשיא', 'near the high')];
    const i = zoneOf(Z, dd), a = analog(ctx, ddS, (x) => zoneOf(Z, x) === i);
    const trend = fin(s200) ? (p > s200 ? T('מעל ממוצע 200 יום (מגמה בינונית חיובית)', 'above the 200-day average (positive medium trend)') : T('מתחת לממוצע 200 יום (מגמה בינונית שלילית)', 'below the 200-day average (negative medium trend)')) : '';
    return box(Z[i][3], bd(pc(dd)), T(Z[i][1], Z[i][2]), title, [
      '<b>' + T('עכשיו: ', 'Now: ') + '</b>' + T('מחיר ', 'Price ') + bd('$' + Math.round(p).toLocaleString('en-US')) + T(' · שבוע: ', ' · week: ') + bd(pc(p / w1 - 1)) + T(' · חודש: ', ' · month: ') + bd(pc(p / m1 - 1)) + T(' · שנה: ', ' · year: ') + bd(pc(p / y1 - 1)) + T(' · מהשיא: ', ' · from the high: ') + bd(pc(dd)) + '.',
      '<b>' + T('מה זה אומר לסוחר: ', 'What it means for a trader: ') + '</b>' + T('המחיר ', 'Price is ') + trend + (fin(s1400) ? T(', וב-', ', and ') + bd(pc(p / s1400 - 1)) + T(' מממוצע 200 שבועות (רצפת המחזור ההיסטורית).', ' from the 200-week average (the historical cycle floor).') : '.'),
      '<b>' + T('על מה לשים דגש: ', 'What to watch: ') + '</b>' + T('חזרה מעל ממוצע 200 יום תסמן שיפור במגמה הבינונית; שבירה של השפל האחרון תסמן המשך ירידה. בטבלאות של הדף הזה אפשר לראות איך התנהגו תקופות דומות בעבר.', 'Reclaiming the 200-day average would mark an improving medium trend; breaking the last low would mark further decline. The tables on this page show how similar periods behaved.'),
      '<b>' + T('מה צפוי, לפי מה שקרה כשהמחיר היה במרחק דומה מהשיא:', 'What to expect, by what happened at a similar distance from the high:') + '</b>' + analogTxt(a),
    ]);
  }

  const LEV = { x: null, at: 0, busy: false };
  function levBox() {
    if (!window.Snap || !window.Snap.levData) return '';
    if ((!LEV.x || Date.now() - LEV.at > 300000) && !LEV.busy) { LEV.busy = true; window.Snap.levData('BTC').then((x) => { LEV.x = x; LEV.at = Date.now(); }).catch(() => {}).finally(() => { LEV.busy = false; }); }
    const X = LEV.x; if (!X) return '<div class="rk-wrap lv-wrap"><div class="rk-now lv-now"><div class="rk-t"><p class="muted">' + T('טוען נתוני מינוף מהבורסות…', 'Loading leverage data from the exchanges…') + '</p></div></div></div>';
    const p = X.pctl, cr = X.crowd, f = X.f, high = p >= 0.8, low = p <= 0.2;
    const lvl = high ? [R, T('מינוף גבוה', 'high leverage')] : low ? [G, T('מינוף נמוך', 'low leverage')] : [Y, T('מינוף בינוני', 'medium leverage')];
    const side = cr > 33 ? T('עומס לונגים', 'crowded longs') : cr < -33 ? T('עומס שורטים', 'crowded shorts') : T('מאוזן', 'balanced');
    const R0 = X.rows, t7 = R0.length > 7 ? R0[R0.length - 8].tot : NaN, oi7 = fin(t7) ? X.total / t7 - 1 : NaN;
    const accNow = X.acc.length ? +X.acc[X.acc.length - 1].longAccount : NaN;
    const meaning = high && cr > 33 ? T('מינוף גבוה ועומס לונגים: הסיכון הגדול הוא ירידה חדה שתחסל לונגים ממונפים ("long squeeze"). זה לא הזמן לפתוח לונג ממונף.', 'High leverage with crowded longs: the big risk is a sharp drop that liquidates leveraged longs. Not the time for a leveraged long.')
      : high && cr < -33 ? T('מינוף גבוה ועומס שורטים: יש "דלק" לזינוק חד כלפי מעלה (סחיטת שורטים). שורט ממונף מסוכן כאן.', 'High leverage with crowded shorts: fuel for a sharp squeeze up. A leveraged short is risky here.')
      : high ? T('הרבה מינוף בשוק אבל בלי צד דומיננטי: צפויה תנועה חדה, הכיוון לא ברור. עדיף לחכות לשבירה מאשר לנחש.', 'Lots of leverage without a dominant side: a sharp move is likely, direction unclear. Better wait for the break than guess.')
      : cr > 33 ? T('עומס לונגים במינוף רגיל: כדאי להיזהר מניקוי לונגים קצר.', 'Crowded longs at normal leverage: beware a short long-flush.')
      : cr < -33 ? T('עומס שורטים במינוף רגיל: יש דלק לעלייה.', 'Crowded shorts at normal leverage: fuel for a rally.')
      : low ? T('מעט מינוף ושוק מאוזן: התנועות "נקיות" יותר ופחות מונעות מחיסולים. מצב בריא, שבעבר תמך בתנועות מגמה יציבות.', 'Little leverage and a balanced market: cleaner moves, fewer liquidation-driven swings. A healthy state that supported steadier trends.')
      : T('מינוף בינוני ושוק מאוזן: אין סיכון מיוחד מצד המינוף כרגע.', 'Medium leverage and a balanced market: no special leverage risk right now.');
    const fw = f > 0.03 ? T('לונגים משלמים ביוקר', 'longs pay a lot') : f > 0.005 ? T('רגיל, לונגים משלמים מעט', 'normal, longs pay a little') : f < -0.005 ? T('שורטים משלמים ללונגים', 'shorts pay longs') : T('כמעט אפס', 'near zero');
    return box(lvl[0], bd(X.elr.toFixed(3)), lvl[1] + ' · ' + side, T('מינוף בשוק', 'Market leverage'), [
      '<b>' + T('עכשיו: ', 'Now: ') + '</b>' + T('יחס מינוף ', 'leverage ratio ') + bd(X.elr.toFixed(3)) + T(' (גבוה מ-', ' (higher than ') + Math.round(p * 100) + T('% מ-90 הימים האחרונים). כסף פתוח בחוזים: ', '% of the last 90 days). Open interest: ') + bd(fmtNum(X.total) + ' BTC') + T(', שינוי ב-7 ימים: ', ', 7-day change: ') + bd(pc(oi7)) + '. Funding: ' + bd(f.toFixed(4) + '%') + ' (' + fw + '). ' + T('חשבונות בלונג: ', 'Accounts long: ') + bd(Math.round(accNow * 100) + '%') + '.',
      '<b>' + T('מה זה אומר לסוחר: ', 'What it means for a trader: ') + '</b>' + meaning,
      '<b>' + T('על מה לשים דגש: ', 'What to watch: ') + '</b>' + T('עלייה מהירה בכסף הפתוח (OI) יחד עם עלייה במחיר = עלייה שנשענת על מינוף ופגיעה יותר. ירידה חדה ב-OI = חיסולים ("ניקוי"), שלרוב מסמן סוף של תנועה. Funding מעל 0.03% או מתחת ל-0 הם הקצוות.', 'A fast rise in open interest together with price = a rally built on leverage, more fragile. A sharp OI drop = liquidations (a "flush"), which often marks the end of a move. Funding above 0.03% or below 0 are the extremes.'),
      '<b>' + T('מה צפוי: ', 'What to expect: ') + '</b>' + T('המדד הזה רלוונטי בעיקר לטווח הקצר (ימים עד שבועות): הוא מראה איפה "הדלק" לתנועה חדה, לא את הכיוון לטווח הארוך. ', 'This mainly matters short term (days to weeks): it shows where the "fuel" for a sharp move is, not the long-term direction. ') + (high ? T('בטווח הקצר: סבירות גבוהה לתנודה חדה.', 'Short term: high odds of a sharp swing.') : T('בטווח הקצר: אין סימן לתנודה חריגה מצד המינוף.', 'Short term: no sign of an unusual swing from leverage.')),
    ]);
  }

  const LB_LAST = { series: '' };
  window.LiveBox = {
    last: LB_LAST,
    html(id, cat, info, chartBox) {
      LB_LAST.series = '';
      if (id === 'leverage') return levBox();
      const ctx = window.__liveCtx && window.__liveCtx(); if (!ctx || !ctx.d || !ctx.d.P) return '';
      const c = CFG[id] || CAT_CFG[cat] || { a: CAT_DEFAULT[cat] || 'act' };
      if (c.a === 'none') return '';
      const title = (ctx.TX[id] && ctx.pick(ctx.TX[id].t)) || id;
      if (c.a === 'px') return pxArch(ctx, title);
      // a chart drawn with Plotly (the default view) is read from its traces first; lightweight charts from chart()'s record
      const isPl = !!(chartBox && (chartBox.data || (chartBox.querySelector && chartBox.querySelector('.js-plotly-plot'))));
      let s = isPl ? null : fromInfo(info, c.m, c.n); if (!s || s.x.length < 30) s = fromPlotly(chartBox, c.m, title + ' ' + ((ctx.TX[id] && ctx.TX[id].t && ctx.TX[id].t[1]) || ''), c.n);
      if (!s || s.x.length < 8) return c.a === 'rel' || c.a === 'act' ? '' : pxArch(ctx, title);
      if (c.pos && Math.min(...s.y.slice(-400)) < 0) s = Object.assign({}, s, { y: s.y.map((v) => v + 1) });
      { const now = Date.now() / 1000 + 86400, k = s.x.findIndex((x) => x > now); if (k > 8) s = Object.assign({}, s, { x: s.x.slice(0, k), y: s.y.slice(0, k) }); } // 'now' = today, not a projected future point (e.g. supply / inflation to 2040)
      if (c.mul) s = Object.assign({}, s, { y: s.y.map((v) => v * c.mul) }); // e.g. a fraction shown as a percent
      LB_LAST.series = s.name;
      if (c.a === 'ma') return maArch(ctx, c, s, title);
      if (c.a === 'act') return actArch(ctx, c, s, title);
      if (c.a === 'rel') return relArch(ctx, c, s, title);
      return zoned(ctx, c, s, title);
    },
  };
})();
