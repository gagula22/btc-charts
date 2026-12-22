/* Chart texts: mining, price, halving & supply, priced in BTC, macro, ETFs, calculators. [Hebrew, English] */
window.TX = window.TX || {};
(function (TX) {
  'use strict';
  const E = (id, t, d, x) => { TX[id] = { t, d, x }; };

  // ===== mining =====
  E('hash', ['Hash Rate ו-Hash Ribbons', 'Hash Rate and Hash Ribbons'],
    ['כוח החישוב של הרשת עם ממוצעים של 30 ו-60 ימים. חץ ירוק מסמן סוף של כניעת כורים.', 'Network hash power with 30- and 60-day averages. A green arrow marks the end of miner capitulation.'],
    [`מה זה: Hash Rate הוא כוח החישוב הכולל של הכורים, כלומר כמה אבטחה הרשת מקבלת. Hash Ribbons, שפיתח צ'ארלס אדוארדס, משווים בין הממוצע של 30 ימים לזה של 60 ימים.

איך לקרוא: כשהממוצע הקצר יורד מתחת לארוך, כורים מכבים מכונות כי הם לא רווחיים. זו "כניעת כורים". כשהממוצע הקצר חוזר מעל הארוך, אחרי לפחות 10 ימים מתחת, הכניעה הסתיימה. היסטורית זו הייתה אחת מנקודות הכניסה הטובות של המחזור, והיא מסומנת בחץ ירוק.

מגבלות: האיתות לא מדויק בתזמון, ולפעמים מגיע כמה שבועות אחרי התחתית.`,
    `What it is: hash rate is the miners' total computing power, i.e. how much security the network gets. Hash Ribbons, created by Charles Edwards, compare the 30-day and 60-day averages.

How to read it: when the short average falls below the long one, miners are switching off unprofitable machines: "miner capitulation". When the short average moves back above the long one after at least 10 days below, capitulation has ended. Historically that has been one of the cycle's better entry points, marked with a green arrow.

Limits: the timing is imprecise; the signal sometimes comes weeks after the bottom.`]);
  E('puell', ['Puell Multiple', 'Puell Multiple'],
    ['ההכנסה היומית של הכורים חלקי הממוצע השנתי שלה. מתחת ל-0.5 היה זול, ומעל 4 יקר.', 'Daily miner revenue divided by its yearly average. Below 0.5 has been cheap; above 4 expensive.'],
    [`מה זה: מדד שפיתח דייוויד פואל. הוא בודק אם הכורים מרוויחים היום הרבה יותר או הרבה פחות מהרגיל.

איך לקרוא: כורים הם מוכרים קבועים, כי הם צריכים לממן חשמל וציוד. כשהמדד נמוך (מתחת ל-0.5), הכנסתם נמוכה מאוד, רבים מוכרים בהפסד, ולחץ המכירה מגיע לשיא. היסטורית זה היה אזור תחתית. כשהמדד גבוה (מעל 4), הכורים מרוויחים בגדול, והשוק היה קרוב לשיא.

מגבלות: אחרי כל האלווינג ההכנסה נחתכת בחצי באופן מכני, והמדד צונח בלי קשר לשוק. כדאי לקחת זאת בחשבון בחודשים שאחרי האלווינג.`,
    `What it is: an indicator created by David Puell that checks whether miners are earning much more or much less than usual.

How to read it: miners are steady sellers because they must pay for power and equipment. When the multiple is low (below 0.5), their income is very weak, many sell at a loss and selling pressure peaks; historically that was a bottom zone. When it is high (above 4), miners earn a lot and the market was near a top.

Limits: after each halving, revenue is mechanically cut in half and the multiple drops regardless of the market. Keep that in mind in the months after a halving.`]);
  E('revenue', ['הכנסות כורים', 'Miner revenue'],
    ['ההכנסה היומית של הכורים בדולרים (גמול בלוק ועמלות), עם ממוצע של 30 ימים.', 'Daily miner revenue in dollars (block reward plus fees), with a 30-day average.'],
    [`מה זה: כמה דולרים מרוויחים כל הכורים יחד ביום.

איך לקרוא: ההכנסה עולה עם המחיר ועם העמלות, ויורדת בחדות בכל האלווינג. שיאים של ההכנסה הופיעו בשיאי מחזור. הכנסה נמוכה לאורך זמן מעמידה בלחץ כורים חלשים, ולעיתים מובילה לכניעה.

למה זה שימושי: זה הבסיס ל-Puell Multiple ול-Thermocap, ומראה את הבריאות הכלכלית של אבטחת הרשת.`,
    `What it is: how many dollars all miners together earn each day.

How to read it: revenue rises with price and fees and drops sharply at every halving. Revenue peaks appeared at cycle tops. Prolonged low revenue squeezes weak miners and sometimes leads to capitulation.

Why it is useful: it is the basis of the Puell Multiple and Thermocap, and shows the economic health of network security.`]);
  E('revbtc', ['הכנסות כורים ב-BTC', 'Miner revenue in BTC'],
    ['הכנסה יומית של הכורים במונחי ביטקוין.', 'Daily miner revenue measured in bitcoin.'],
    [`מה זה: ההכנסה של הכורים בדולרים חלקי המחיר, כלומר כמה ביטקוין הם מקבלים ביום.

איך לקרוא: הקו יורד במדרגות בכל האלווינג, מ-7,200 ביום ב-2009 לסביבת 450 היום. קפיצות מעל המדרגה מגיעות מעמלות. תקופות של עמלות גבוהות, כמו ב-2017, 2021 ו-2024, נראות כאן בבירור.

למה זה שימושי: מראה כמה מטבעות חדשים נכנסים לשוק כל יום, כלומר כמה ביקוש צריך כדי לספוג אותם.`,
    `What it is: miner revenue in dollars divided by price, i.e. how many bitcoin miners receive per day.

How to read it: the line steps down at every halving, from 7,200 a day in 2009 to about 450 today. Spikes above the step come from fees. High-fee periods such as 2017, 2021 and 2024 stand out clearly.

Why it is useful: it shows how many new coins enter the market each day, i.e. how much demand is needed to absorb them.`]);
  E('difficulty', ['קושי כרייה', 'Mining difficulty'],
    ['רמת הקושי של הכרייה, שמתעדכנת כל 2,016 בלוקים (כשבועיים).', 'Mining difficulty, adjusted every 2,016 blocks (about two weeks).'],
    [`מה זה: הרשת משנה את הקושי כך שבלוק ייווצר בממוצע כל 10 דקות. כשמצטרפים כורים, הקושי עולה, וכשהם עוזבים, הוא יורד.

איך לקרוא: עלייה מתמדת בקושי אומרת שכורים ממשיכים להשקיע בציוד, כלומר מאמינים ברשת לטווח ארוך. ירידות חדות בקושי הופיעו אחרי קריסות מחיר ואחרי האיסור על כרייה בסין ב-2021.

למה זה שימושי: הקושי הוא קירוב טוב לעלות הייצור של ביטקוין, והוא נכנס לחישוב של Difficulty Ribbon בגרף הבא.`,
    `What it is: the network adjusts difficulty so a block is found every 10 minutes on average. When miners join, difficulty rises; when they leave, it falls.

How to read it: a steady rise means miners keep investing in equipment, i.e. they believe in the network long term. Sharp drops appeared after price crashes and after China's mining ban in 2021.

Why it is useful: difficulty is a good proxy for bitcoin's production cost, and it feeds the Difficulty Ribbon in the next chart.`]);
  E('diffribbon', ['Difficulty Ribbon', 'Difficulty Ribbon'],
    ['שמונה ממוצעים נעים של הקושי, מ-9 עד 200 ימים.', 'Eight moving averages of difficulty, from 9 to 200 days.'],
    [`מה זה: כלי שפיתח ווילי וו, שמראה מתי הכורים תחת לחץ.

איך לקרוא: כשהקושי עולה בהתמדה, הממוצעים פרושים ומסודרים. כשהסרט "נדחס" והממוצעים מתקרבים ואף מתהפכים, הכורים החלשים יוצאים מהשוק. היסטורית תקופות של דחיסה הופיעו סביב תחתיות, כי הכורים כבר מכרו את מה שהיו צריכים למכור.

מגבלות: הסרט מגיב לאט, וכדאי להשתמש בו יחד עם Hash Ribbons.`,
    `What it is: a tool created by Willy Woo that shows when miners are under stress.

How to read it: when difficulty rises steadily, the averages fan out in order. When the ribbon compresses and the averages converge or even cross, weak miners are leaving. Historically compression appeared around bottoms, because miners had already sold what they had to.

Limits: the ribbon reacts slowly; use it together with Hash Ribbons.`]);
  E('hashprice', ['Hash Price', 'Hash Price'],
    ['כמה דולרים מרוויח כורה ביום על כל PH/s של כוח חישוב.', 'Dollars a miner earns per day for each PH/s of hash power.'],
    [`מה זה: ההכנסה של הכורים חלקי ה-Hash Rate. זו "ההכנסה ליחידת ייצור" של תעשיית הכרייה.

איך לקרוא: המגמה ארוכת הטווח יורדת, כי הקושי עולה מהר מהמחיר, ובכל האלווינג ההכנסה נחתכת בחצי. עליות קצרות מגיעות מקפיצות מחיר או מעמלות. Hash Price נמוך מאוד מעמיד בלחץ כורים עם חשמל יקר או ציוד ישן.

למה זה שימושי: הוא מראה את המרווחים של הכורים, ומתי עלול להגיע גל מכירות מצדם.`,
    `What it is: miner revenue divided by hash rate: the mining industry's "revenue per unit of production".

How to read it: the long-term trend is down, because difficulty grows faster than price and every halving cuts revenue in half. Short rises come from price jumps or fees. A very low hash price squeezes miners with expensive power or old equipment.

Why it is useful: it shows miners' margins and when a wave of miner selling may come.`]);
  E('fees', ['עמלות ביום', 'Fees per day'],
    ['סך העמלות ששולמו לכורים ביום, בדולרים.', 'Total fees paid to miners per day, in dollars.'],
    [`מה זה: כמה משתמשים משלמים כדי להכניס טרנזקציות לבלוקים.

איך לקרוא: העמלות קופצות כשיש ביקוש גבוה לשטח בבלוקים: בשיאי מחזור, בבהלות, או בגלי פעילות כמו Ordinals ו-Runes. ביום של האלווינג 2024 העמלות שברו שיא.

למה זה חשוב: כשגמול הבלוק ממשיך לרדת, העמלות יצטרכו לממן חלק גדל והולך מאבטחת הרשת. זה אחד הדיונים החשובים לטווח הארוך של ביטקוין.`,
    `What it is: how much users pay to get transactions into blocks.

How to read it: fees spike when demand for block space is high: at cycle tops, in panics, or in waves of activity such as Ordinals and Runes. On the day of the 2024 halving, fees hit a record.

Why it matters: as the block reward keeps shrinking, fees will need to fund a growing share of network security, one of the key long-term debates about bitcoin.`]);
  E('feeshare', ['נתח העמלות מההכנסה', 'Fee share of revenue'],
    ['איזה אחוז מהכנסות הכורים מגיע מעמלות ולא מגמול הבלוק.', 'What percentage of miner revenue comes from fees rather than the block reward.'],
    [`מה זה: היחס בין העמלות לבין ההכנסה הכוללת של הכורים.

איך לקרוא: רוב הזמן העמלות הן אחוזים בודדים מההכנסה, והשאר מגיע ממטבעות חדשים. בתקופות של עומס, הנתח קופץ לעשרות אחוזים. עם כל האלווינג, אותו גובה עמלות הופך לנתח גדול יותר.

למה זה שימושי: הוא עוקב אחרי השאלה הכי חשובה של כלכלת הכרייה לטווח ארוך: האם העמלות יספיקו לאבטח את הרשת כשהגמול יתקרב לאפס.`,
    `What it is: the ratio between fees and miners' total revenue.

How to read it: most of the time fees are a few percent of revenue and the rest comes from new coins. In congested periods the share jumps to tens of percent. With every halving, the same fee level becomes a bigger share.

Why it is useful: it tracks the most important long-term question in mining economics: will fees be enough to secure the network as the reward approaches zero.`]);
  E('feepertx', ['עמלה ממוצעת לטרנזקציה', 'Average fee per transaction'],
    ['סך העמלות היומי חלקי מספר הטרנזקציות.', 'Total daily fees divided by the number of transactions.'],
    [`מה זה: כמה משלם משתמש ממוצע על טרנזקציה אחת, בדולרים.

איך לקרוא: העמלה הממוצעת קפצה לעשרות דולרים בשיאי 2017 ו-2021, ובמהלך גלי Ordinals. רוב הזמן היא נמוכה. עמלות גבוהות לאורך זמן דוחפות משתמשים לשכבות שניות כמו Lightning.

למה זה שימושי: מדד ישיר לעומס ברשת ולחוויית המשתמש.`,
    `What it is: what an average user pays for one transaction, in dollars.

How to read it: the average fee jumped to tens of dollars at the 2017 and 2021 peaks and during Ordinals waves; most of the time it is low. Persistently high fees push users to second layers such as Lightning.

Why it is useful: a direct gauge of network congestion and user experience.`]);
  E('security', ['תקציב אבטחה', 'Security budget'],
    ['ההכנסה השנתית של הכורים כאחוז משווי השוק.', 'Miners\' annualized revenue as a percentage of market cap.'],
    [`מה זה: כמה "משלם" השוק כל שנה כדי לאבטח את הרשת, ביחס לשווי שלה. ההכנסה של הכורים היא בעצם תקציב האבטחה של ביטקוין.

איך לקרוא: האחוז יורד לאורך זמן, בעיקר בגלל ההאלווינגים, ונמצא היום הרבה מתחת ל-2%. חלק רואים בזה סימן לבגרות וליעילות, וחלק רואים בזה סיכון לטווח הארוך אם העמלות לא יחליפו את הגמול.

למה זה שימושי: מדד ארוך טווח לבריאות המודל הכלכלי של ביטקוין.`,
    `What it is: how much the market "pays" each year to secure the network, relative to its value. Miner revenue is effectively bitcoin's security budget.

How to read it: the percentage falls over time, mainly because of halvings, and is now well under 2%. Some see this as maturity and efficiency; others as a long-term risk if fees do not replace the reward.

Why it is useful: a long-term gauge of the health of bitcoin's economic model.`]);

  // ===== price =====
  E('history', ['מחיר ביטקוין לאורך כל ההיסטוריה', 'Bitcoin price, full history'],
    ['המחיר היומי מאז 2010 בסקאלה לוגריתמית, עם קו השיא (ATH) וסימון של ההאלווינגים. מתעדכן בזמן אמת.', 'Daily price since 2010 on a log scale, with the all-time-high line and halving markers. Updates in real time.'],
    [`מה זה: כל ההיסטוריה של ביטקוין בגרף אחד. סקאלה לוגריתמית מציגה שינויים באחוזים, כך שעלייה מ-1 ל-10 דולר נראית בגודל של עלייה מ-10,000 ל-100,000.

איך לקרוא: הקו המקווקו הוא השיא הקודם בכל רגע. הנקודות הזהובות מסמנות האלווינגים. רואים בבירור את המחזורים: עלייה חדה בשנה-שנה וחצי שאחרי ההאלווינג, שיא, ירידה של 75% עד 85%, ובנייה מחדש.

שימוש מעשי: הנקודה האחרונה מתעדכנת עם המחיר החי מ-Binance. אפשר לגרור ולהתקרב עם העכבר או בשתי אצבעות.`,
    `What it is: bitcoin's whole history in one chart. A log scale shows percentage changes, so a move from $1 to $10 looks the same size as $10,000 to $100,000.

How to read it: the dashed line is the previous high at every moment, and the gold dots mark halvings. The cycles are clear: a sharp rise in the year to year and a half after the halving, a top, a 75–85% decline, and rebuilding.

Practical use: the last point updates with the live Binance price. Drag and zoom with the mouse or two fingers.`]);
  E('candles', ['נרות שבועיים', 'Weekly candles'],
    ['גרף נרות יפניים שבועי, מחושב מהמחיר היומי.', 'A weekly Japanese-candlestick chart built from daily prices.'],
    [`מה זה: כל נר מייצג שבוע (שני עד ראשון): פתיחה, גבוה, נמוך וסגירה. ירוק אומר שהשבוע נסגר מעל הפתיחה, ואדום מתחת.

איך לקרוא: הגרף השבועי מסנן הרבה רעש ומתאים לזיהוי מבנים: טווחי מסחר, פריצות ובדיקות חוזרות. זה הטווח שבו כדאי לסמן את שלבי וויקוף הגדולים.

שימו לב: הנרות מחושבים ממחירי סגירה יומיים, כך שהגבוה והנמוך הם של הסגירות ולא של התנועה התוך-יומית המלאה. הנר האחרון מתעדכן עם המחיר החי.`,
    `What it is: each candle is one week (Monday to Sunday): open, high, low and close. Green means the week closed above its open, red below.

How to read it: the weekly chart filters a lot of noise and is good for spotting structures: trading ranges, breakouts and retests. It is the timeframe for marking the big Wyckoff phases.

Note: the candles are built from daily closes, so high and low reflect closes rather than the full intraday range. The last candle updates with the live price.`]);
  E('drawdown', ['ירידה מהשיא (Drawdown)', 'Drawdown from ATH'],
    ['כמה אחוזים המחיר נמצא מתחת לשיא הקודם.', 'How far price is below its previous all-time high, in percent.'],
    [`מה זה: לכל יום, המרחק מהשיא הגבוה ביותר עד אותו יום.

איך לקרוא: בשוקי דובים הירידה הגיעה ל-75% עד 85%, ובכל מחזור הירידה המקסימלית הייתה מעט קטנה יותר. בשוקי שוורים, תיקונים של 20% עד 35% הם חלק רגיל מהדרך.

למה זה שימושי: הוא שם בפרופורציה את התיקונים הנוכחיים, ועוזר להבין כמה כאב משקיע לטווח ארוך צריך להיות מוכן לספוג.`,
    `What it is: for each day, the distance from the highest price up to that day.

How to read it: bear markets fell 75–85%, each cycle's maximum drawdown slightly smaller than the last. In bull markets, 20–35% corrections are a normal part of the road.

Why it is useful: it puts current corrections in proportion and shows how much pain a long-term holder must be ready to absorb.`]);
  E('daysath', ['ימים מאז השיא', 'Days since ATH'],
    ['כמה ימים עברו מאז השיא האחרון בכל נקודה.', 'How many days have passed since the last all-time high at each point.'],
    [`מה זה: מונה שמתאפס בכל פעם שנקבע שיא חדש.

איך לקרוא: בשוקי שוורים המונה נשאר קרוב לאפס, כי שיאים חדשים נקבעים כל הזמן. בשוקי דובים הוא מטפס במשך שנה עד שלוש שנים. ההשוואה בין המחזורים מראה כמה זמן לקח בכל פעם לחזור לשיא.

למה זה שימושי: בניתוח מחזורים, הזמן חשוב לא פחות מהמחיר.`,
    `What it is: a counter that resets every time a new high is set.

How to read it: in bull markets it stays near zero because new highs keep coming; in bear markets it climbs for one to three years. Comparing cycles shows how long it took each time to regain the high.

Why it is useful: in cycle analysis, time matters as much as price.`]);
  E('returns', ['תשואות חודשיות', 'Monthly returns'],
    ['שינוי המחיר בכל חודש, הממוצע לכל חודש והשנה המלאה. ירוק לעלייה ואדום לירידה.', 'Price change each month, the average per month and the full year. Green up, red down.'],
    [`מה זה: טבלה של תשואה חודשית לכל שנה, מבוססת על המחיר בסוף כל חודש.

איך לקרוא: כל שורה היא שנה, וכל עמודה חודש. הצבע מראה את העוצמה. השורה התחתונה היא הממוצע של כל חודש לאורך השנים, והעמודה האחרונה היא תשואת השנה כולה.

שימו לב לעונתיות: יש חודשים שהיו חזקים היסטורית, כמו אוקטובר ונובמבר, וחודשים חלשים יותר, כמו ספטמבר. הממוצעים מושפעים מאוד משנים קיצוניות, כך שזו נטייה ולא כלל.`,
    `What it is: a table of monthly returns for each year, based on the month-end price.

How to read it: each row is a year and each column a month, with color showing strength. The bottom row is each month's average across years, and the last column is the full-year return.

Watch for seasonality: some months have historically been strong, such as October and November, and others weaker, such as September. Averages are heavily affected by extreme years, so this is a tendency, not a rule.`]);
  E('yearly', ['תשואה שנתית', 'Yearly returns'],
    ['התשואה של כל שנה קלנדרית.', 'The return of each calendar year.'],
    [`מה זה: השינוי מסוף שנה אחת לסוף השנה הבאה, לכל שנה מ-2011.

איך לקרוא: השנים מתחלקות בבירור לפי המחזור: שנה של האלווינג או שאחריו הייתה בדרך כלל חזקה מאוד, והשנה שאחרי השיא הייתה שלילית. השנה הנוכחית מחושבת עד היום.

למה זה שימושי: נותן תמונה פשוטה של "כמה טוב היה" בכל שנה, ומראה שגם שנים רעות מאוד הוחלפו בשנים טובות.`,
    `What it is: the change from the end of one year to the end of the next, for every year since 2011.

How to read it: years sort clearly by cycle: the halving year or the one after was usually very strong, and the year after the top was negative. The current year is calculated to date.

Why it is useful: a simple picture of how good each year was, showing that even very bad years were followed by good ones.`]);
  E('weekday', ['תשואה ממוצעת לפי יום בשבוע', 'Average return by weekday'],
    ['התשואה היומית הממוצעת לכל יום בשבוע, מאז 2015.', 'The average daily return for each day of the week, since 2015.'],
    [`מה זה: האם יש ימים שבהם ביטקוין נוטה לעלות או לרדת יותר.

איך לקרוא: ההבדלים בין הימים קטנים, אחוזים בודדים של אחוז. מאז כניסת המוסדיים והחוזים העתידיים, ימי חול מתנהגים קצת אחרת מסופי שבוע, שבהם המסחר דליל יותר.

מגבלות: ההבדלים קטנים מאוד ביחס לתנודתיות היומית, ולכן לא כדאי לבנות עליהם אסטרטגיה. הגרף מעניין בעיקר כהקשר.`,
    `What it is: whether bitcoin tends to rise or fall more on certain days.

How to read it: the differences are small, fractions of a percent. Since institutions and futures arrived, weekdays behave a little differently from weekends, when trading is thinner.

Limits: the differences are tiny compared with daily volatility, so do not build a strategy on them; this is context.`]);
  E('perf', ['ביצועים לפי תקופה', 'Performance by period'],
    ['שינוי המחיר מ-24 שעות ועד 10 שנים, עם המחיר החי.', 'Price change from 24 hours to 10 years, using the live price.'],
    [`מה זה: טבלה מהירה של השינוי מהמחיר של היום למחיר לפני כל תקופה.

איך לקרוא: הטווחים הקצרים מראים את הרעש, והארוכים את המגמה. כשהטווחים הקצרים שליליים והארוכים חיוביים מאוד, זה בדרך כלל תיקון בתוך מגמה. כשגם הארוכים שליליים, השוק בשלב דובי.

שימו לב: הטבלה מחושבת מסגירות יומיות, כך שה-24h מתייחס לסגירה של אתמול ולא בדיוק ל-24 שעות.`,
    `What it is: a quick table of the change from today's price to the price at the start of each period.

How to read it: short periods show noise and long ones the trend. When short periods are negative and long ones strongly positive, it is usually a correction within a trend; when the long ones are negative too, the market is in a bear phase.

Note: it uses daily closes, so "24h" refers to yesterday's close rather than exactly 24 hours.`]);

  // ===== halving & supply =====
  E('supply', ['היצע ואינפלציה שנתית', 'Supply and annual inflation'],
    ['כמות הביטקוין במחזור (שמאל) וקצב ההנפקה השנתי באחוזים (ימין).', 'Bitcoin in circulation (left) and the annual issuance rate in percent (right).'],
    [`מה זה: שני הצדדים של מדיניות ההנפקה של ביטקוין: כמה מטבעות קיימים, ובאיזה קצב נוצרים חדשים.

איך לקרוא: ההיצע מתקרב בהדרגה ל-21 מיליון. האינפלציה השנתית נחתכת בחצי בכל האלווינג, והיום היא נמוכה מזו של זהב (כ-1.5% עד 2% בשנה).

למה זה חשוב: זה הבסיס לטיעון של "כסף קשה". בניגוד למטבעות רגילים, המדיניות ידועה מראש ולא תלויה בהחלטות של אף אחד.`,
    `What it is: both sides of bitcoin's issuance policy: how many coins exist and how fast new ones are created.

How to read it: supply approaches 21 million gradually. Annual inflation halves at every halving and is now lower than gold's (about 1.5–2% a year).

Why it matters: this is the basis of the "hard money" argument. Unlike regular currencies, the policy is known in advance and does not depend on anyone's decisions.`]);
  E('halvingprog', ['התקדמות מאז ההאלווינג', 'Progress since halving'],
    ['פי כמה עלה המחיר מאז כל האלווינג, לפי מספר הימים שעברו.', 'How many times price has risen since each halving, by days elapsed.'],
    [`מה זה: כל מחזור מתחיל ביום ההאלווינג שלו עם ערך 1. הציר האופקי הוא מספר הימים מההאלווינג, כך שאפשר להשוות את המחזורים זה מעל זה.

איך לקרוא: הקו העבה הוא המחזור הנוכחי. אם הוא מעל הקווים הקודמים באותו יום, המחזור חזק מהם, ואם מתחת, חלש. השיאים של המחזורים הקודמים הגיעו בערך 370 עד 550 ימים אחרי ההאלווינג.

מגבלות: המכפילים יורדים בכל מחזור, כך שקשה להשוות גובה. התזמון הוא מה שעניין במיוחד.`,
    `What it is: each cycle starts on its halving day at 1. The horizontal axis is days since the halving, so cycles can be compared on top of each other.

How to read it: the thick line is the current cycle. If it is above earlier lines on the same day, this cycle is stronger; if below, weaker. Previous tops came roughly 370–550 days after the halving.

Limits: multiples shrink each cycle, so heights are hard to compare. Timing is the interesting part.`]);
  E('halvingtable', ['טבלת האלווינגים', 'Halving table'],
    ['כל האלווינג: תאריך, הגמול החדש, המחיר באותו יום, שיא המחזור, הזמן עד לשיא והשפל שאחריו.', 'Every halving: date, new reward, price that day, cycle high, time to high and the low after it.'],
    [`מה זה: סיכום מספרי של כל מחזורי ההאלווינג.

איך לקרוא: "שיא המחזור" הוא המחיר הגבוה ביותר בין ההאלווינג להאלווינג הבא, ו"ימים עד לשיא" הוא הזמן שעבר. "שפל אחרי השיא" הוא המחיר הנמוך ביותר מהשיא ועד ההאלווינג הבא. במחזור הנוכחי, הערכים מחושבים עד היום ועשויים להשתנות. ההאלווינג הבא מוצג לפי הערכה.

למה זה שימושי: מראה במספרים את הדפוס החוזר ואת ההחלשות של המכפילים.`,
    `What it is: a numerical summary of every halving cycle.

How to read it: "cycle high" is the highest price between one halving and the next, and "days to high" the time it took. "Low after high" is the lowest price from the top to the next halving. For the current cycle the values run to today and may change. The next halving is shown as an estimate.

Why it is useful: it shows the repeating pattern, and the shrinking multiples, in numbers.`]);
  E('issuance', ['מטבעות חדשים ביום', 'New coins per day'],
    ['כמה ביטקוין חדשים נוצרים ביום, בממוצע של 30 ימים.', 'How many new bitcoin are created per day, as a 30-day average.'],
    [`מה זה: קצב ההנפקה בפועל, מחושב משינוי ההיצע.

איך לקרוא: הקו נמצא סביב 144 בלוקים ביום כפול הגמול לבלוק, וזז מעט כשהבלוקים מהירים או איטיים מהרגיל. בכל האלווינג הוא נחתך בחצי.

למה זה שימושי: זה ההיצע החדש שהשוק צריך לספוג כל יום. אחרי כל האלווינג, אותו ביקוש פוגש חצי מההיצע החדש.`,
    `What it is: the actual issuance rate, calculated from the change in supply.

How to read it: the line sits around 144 blocks a day times the block reward, moving slightly when blocks are faster or slower than usual. It halves at every halving.

Why it is useful: this is the new supply the market must absorb each day. After each halving, the same demand meets half the new supply.`]);
  E('sfratio', ['יחס Stock-to-Flow', 'Stock-to-Flow ratio'],
    ['ההיצע הקיים חלקי ההנפקה של השנה האחרונה.', 'Existing supply divided by the last year\'s issuance.'],
    [`מה זה: המספר שבבסיס מודל S2F: כמה שנים ייקח לייצר את כל ההיצע הקיים בקצב ההנפקה של היום.

איך לקרוא: היחס קופץ פי 2 בכל האלווינג. לזהב יש יחס של כ-60, ולביטקוין יחס גבוה בהרבה מאז האלווינג של 2024. ככל שהיחס גבוה יותר, הנכס נדיר יותר במובן הזה.

מגבלות: נדירות לבדה לא קובעת מחיר. צריך גם ביקוש.`,
    `What it is: the number behind the S2F model: how many years it would take to produce the existing supply at today's issuance rate.

How to read it: the ratio doubles at every halving. Gold's is about 60, and bitcoin's has been much higher since the 2024 halving. The higher the ratio, the scarcer the asset in this sense.

Limits: scarcity alone does not set a price; demand is needed too.`]);
  E('schedule', ['לוח ההנפקה עד 2140', 'Issuance schedule to 2140'],
    ['ההיצע הצפוי של ביטקוין לפי כללי הפרוטוקול, עד הבלוק האחרון.', 'Bitcoin\'s expected supply under protocol rules, up to the last block.'],
    [`מה זה: חישוב של ההיצע לפי הכלל: גמול של 50 ביטקוין לבלוק, שנחתך בחצי כל 210,000 בלוקים, בהנחה של בלוק כל 10 דקות.

איך לקרוא: יותר מ-93% מכל הביטקוין כבר נכרו. העקומה משתטחת מהר, והמטבעות האחרונים ייכרו בסביבת 2140. התאריכים בגרף הם הערכה, כי הבלוקים בפועל מהירים מעט מ-10 דקות.

למה זה חשוב: זה מה שהופך את ביטקוין לנכס עם היצע קבוע וידוע מראש.`,
    `What it is: supply calculated by the rule of a 50-bitcoin block reward halved every 210,000 blocks, assuming one block every 10 minutes.

How to read it: more than 93% of all bitcoin has already been mined. The curve flattens quickly, and the last coins will be mined around 2140. The dates are estimates, since real blocks come slightly faster than every 10 minutes.

Why it matters: this is what makes bitcoin an asset with a fixed supply known in advance.`]);

  // ===== priced in BTC =====
  E('btcgold', ['ביטקוין במונחי זהב', 'Bitcoin priced in gold'],
    ['כמה אונקיות זהב שווה ביטקוין אחד.', 'How many ounces of gold one bitcoin is worth.'],
    [`מה זה: המחיר של ביטקוין חלקי מחיר אונקיית זהב. זה מודד את ביטקוין מול "הכסף הקשה" המסורתי, בלי השפעה של הדולר.

איך לקרוא: עלייה אומרת שביטקוין מנצח את הזהב. אחרי עלייה ענקית בעשור הראשון, היחס נע במחזורים, והוא חשוב למי שרואה בביטקוין "זהב דיגיטלי".

למה זה שימושי: כשגם ביטקוין וגם זהב עולים בגלל היחלשות הדולר, הגרף הזה מראה מי מהם באמת חזק יותר.`,
    `What it is: bitcoin's price divided by the price of an ounce of gold, measuring bitcoin against traditional "hard money" without the dollar's influence.

How to read it: a rise means bitcoin is beating gold. After a huge rise in its first decade, the ratio moves in cycles, and it matters to anyone who sees bitcoin as "digital gold".

Why it is useful: when both rise because the dollar weakens, this chart shows which is really stronger.`]);
  const PB = [['silver', 'כסף', 'Silver', 'מתכת יקרה ותעשייתית', 'a precious and industrial metal'],
    ['spx', 'S&P 500', 'S&P 500', '500 החברות הגדולות בארה"ב', 'the 500 largest US companies'],
    ['ndx', 'Nasdaq', 'Nasdaq', 'מדד מניות הטכנולוגיה', 'the tech-heavy stock index'],
    ['dji', 'Dow Jones', 'Dow Jones', '30 חברות תעשייה מובילות', '30 leading industrial companies'],
    ['aapl', 'Apple', 'Apple', 'מניית אפל', 'Apple stock'], ['tsla', 'Tesla', 'Tesla', 'מניית טסלה', 'Tesla stock'],
    ['nvda', 'Nvidia', 'Nvidia', 'מניית אנבידיה', 'Nvidia stock'], ['msft', 'Microsoft', 'Microsoft', 'מניית מיקרוסופט', 'Microsoft stock'],
    ['amzn', 'Amazon', 'Amazon', 'מניית אמזון', 'Amazon stock'], ['googl', 'Alphabet', 'Alphabet', 'מניית אלפבית (גוגל)', 'Alphabet (Google) stock'],
    ['meta_stock', 'Meta', 'Meta', 'מניית מטא', 'Meta stock'],
    ['mstr', 'MicroStrategy (Strategy)', 'MicroStrategy (Strategy)', 'החברה שמחזיקה הכי הרבה ביטקוין, ולכן נעה כמו ביטקוין ממונף', 'the company holding the most bitcoin, so it moves like leveraged bitcoin'],
    ['coin', 'Coinbase', 'Coinbase', 'הבורסה האמריקאית הגדולה, שההכנסות שלה תלויות בפעילות בשוק', 'the largest US exchange, whose revenue depends on market activity'],
    ['mara', 'MARA', 'MARA', 'מניית כרייה גדולה, שנעה כמו ביטקוין ממונף עם סיכון תפעולי', 'a large miner whose stock moves like leveraged bitcoin plus operating risk'],
    ['riot', 'RIOT', 'RIOT', 'מניית כרייה גדולה', 'a large mining stock'],
    ['oil', 'נפט', 'Oil', 'חבית נפט WTI', 'a barrel of WTI crude oil']];
  PB.forEach(([k, he, en, dHe, dEn]) => E(k + 'btc', [he + ' במונחי ביטקוין', en + ' priced in BTC'],
    ['המחיר של ' + he + ' חלקי מחיר הביטקוין: ' + dHe + '.', en + ' divided by the bitcoin price: ' + dEn + '.'],
    ['מה זה: כמה ביטקוין עולה ' + he + '. במקום למדוד בדולרים, מודדים בביטקוין.\n\nאיך לקרוא: קו יורד אומר שביטקוין מנצח את ' + he + ', וקו עולה שהנכס מנצח את ביטקוין. הסקאלה לוגריתמית, כך שהשיפוע מראה את קצב הפער.\n\nלמה זה שימושי: כך רואים את ביטקוין כ"יחידת מדידה". לאורך זמן, רוב הנכסים המסורתיים איבדו ערך רב במונחי ביטקוין, אבל בשוקי דובים המגמה מתהפכת.',
      'What it is: how much bitcoin ' + en + ' costs. Instead of measuring in dollars, it measures in bitcoin.\n\nHow to read it: a falling line means bitcoin is beating ' + en + '; a rising one means the asset is beating bitcoin. The scale is logarithmic, so the slope shows the pace of the gap.\n\nWhy it is useful: it treats bitcoin as a unit of account. Over time most traditional assets have lost a lot of value in bitcoin terms, but in bear markets the trend reverses.']));

  // ===== macro =====
  E('dxy', ['ביטקוין מול מדד הדולר (DXY)', 'Bitcoin vs the dollar index (DXY)'],
    ['ביטקוין (ימין, לוגריתמי) מול מדד הדולר (שמאל).', 'Bitcoin (right, log) against the dollar index (left).'],
    [`מה זה: DXY מודד את הדולר מול סל של שישה מטבעות מרכזיים. הוא משקף את הנזילות והתיאבון לסיכון בשווקים.

איך לקרוא: היסטורית הקשר בין השניים הפוך: דולר שמתחזק בא בדרך כלל עם לחץ על ביטקוין ועל נכסי סיכון, ודולר שנחלש עם עליות. הקשר לא קבוע, ויש תקופות שבהן הוא נעלם.

למה זה שימושי: מתאים לבדיקת "הרוח הגבית" של המאקרו: שוק שורי בביטקוין קל יותר כשהדולר נחלש.`,
    `What it is: DXY measures the dollar against a basket of six major currencies, reflecting liquidity and risk appetite.

How to read it: historically the relationship is inverse: a strengthening dollar usually pressures bitcoin and risk assets, and a weakening one comes with rallies. The relationship is not constant and sometimes disappears.

Why it is useful: a check on the macro tailwind; bitcoin bull markets are easier when the dollar weakens.`]);
  E('assets', ['ביטקוין מול S&P 500, נאסד"ק וזהב', 'Bitcoin vs S&P 500, Nasdaq and gold'],
    ['ביצועי הנכסים מתחילת 2015, כש-100 הוא נקודת ההתחלה.', 'Performance since early 2015, with 100 as the starting point.'],
    [`מה זה: כל הנכסים מתחילים מ-100 בינואר 2015, כך שאפשר להשוות את התשואה המצטברת שלהם ישירות.

איך לקרוא: בסקאלה לוגריתמית, הפער בין הקווים הוא הפער בתשואה. ביטקוין הוביל בפער עצום, אבל עם ירידות עמוקות בהרבה בדרך. כדאי לבדוק גם את התנודתיות ואת ה-Drawdown בגרפים האחרים.

למה זה שימושי: הקשר: כמה ביטקוין תרם לתיק לעומת השקעות מסורתיות.`,
    `What it is: every asset starts at 100 in January 2015, so their cumulative returns compare directly.

How to read it: on a log scale, the gap between lines is the gap in returns. Bitcoin led by a huge margin, but with much deeper drawdowns along the way; check volatility and drawdown in the other charts too.

Why it is useful: context on how much bitcoin contributed compared with traditional investments.`]);
  const CR = (id, he, en) => E(id, ['קורלציה בין ביטקוין ל-' + he + ' (90 יום)', 'Bitcoin–' + en + ' correlation (90 days)'],
    ['מתאם מתגלגל בין התשואות היומיות של ביטקוין ושל ' + he + '.', 'Rolling correlation between the daily returns of bitcoin and ' + en + '.'],
    ['מה זה: מתאם פירסון בין התשואות היומיות בחלון של 90 ימי מסחר. ‎+1 אומר שהשניים נעים יחד, 0 שאין קשר, ו-‎-1 שהם נעים הפוך.\n\nאיך לקרוא: כשהקורלציה גבוהה, ביטקוין מתנהג כמו ' + he + ' ומושפע מאותם גורמים, למשל ריבית ונזילות. כשהיא קרובה ל-0, ביטקוין "עצמאי". הקורלציה משתנה הרבה עם הזמן.\n\nלמה זה שימושי: לבניית תיק. נכס עם קורלציה נמוכה מוסיף פיזור, ובמשברים הקורלציות נוטות לעלות.',
      'What it is: the Pearson correlation of daily returns over a 90-trading-day window. +1 means they move together, 0 means no relationship, -1 means they move opposite.\n\nHow to read it: when correlation is high, bitcoin behaves like ' + en + ' and responds to the same drivers, such as rates and liquidity. Near 0, bitcoin is "independent". Correlation changes a lot over time.\n\nWhy it is useful: for portfolio building. A low-correlation asset adds diversification, and in crises correlations tend to rise.']);
  CR('corrspx', 'S&P 500', 'S&P 500'); CR('corrndx', 'נאסד"ק', 'Nasdaq'); CR('corrgold', 'זהב', 'gold');
  const VS = (id, he, en, xHe, xEn) => E(id, ['ביטקוין מול ' + he, 'Bitcoin vs ' + en],
    ['ביטקוין (ימין, לוגריתמי) מול ' + he + ' (שמאל).', 'Bitcoin (right, log) against ' + en + ' (left).'],
    [xHe + '\n\nאיך לקרוא: משווים את הכיוון והתזמון של שני הקווים. הסקאלות נפרדות, ולכן לא משווים גובה אלא מגמה.', xEn + '\n\nHow to read it: compare the direction and timing of the two lines. The scales are separate, so compare trends, not heights.']);
  VS('ndx', 'נאסד"ק', 'Nasdaq', 'מה זה: מדד מניות הטכנולוגיה. מאז 2020 ביטקוין נע לא פעם יחד איתו, כחלק מנכסי הסיכון ה"צומחים". פריצה של ביטקוין בזמן שהנאסד"ק חלש היא סימן לכוח עצמאי.', 'What it is: the tech stock index. Since 2020 bitcoin has often moved with it as part of the "growth" risk assets. Bitcoin breaking out while the Nasdaq is weak is a sign of independent strength.');
  VS('tnx', 'תשואת אג"ח 10 שנים', 'the 10-year yield', 'מה זה: התשואה על אג"ח ממשלת ארה"ב ל-10 שנים, המחיר של הכסף בעולם. ריבית עולה מייקרת את ההון ולוחצת על נכסי סיכון. העלייה החדה של 2022 לוותה בשוק הדובים של ביטקוין.', 'What it is: the yield on 10-year US Treasuries, the world\'s price of money. Rising yields make capital more expensive and pressure risk assets; the sharp rise of 2022 accompanied bitcoin\'s bear market.');
  VS('vix', 'VIX (מדד הפחד)', 'VIX (fear index)', 'מה זה: מדד התנודתיות הצפויה של S&P 500, שמכונה "מדד הפחד". קפיצות של VIX מסמנות פאניקה בשוק המניות, וביטקוין נפגע לא פעם באותם ימים. ירידה של VIX אחרי קפיצה מלווה לרוב בהתאוששות של נכסי סיכון.', 'What it is: the expected volatility of the S&P 500, known as the "fear index". VIX spikes mark stock-market panic, and bitcoin has often been hit on the same days. VIX falling back after a spike usually comes with a risk-asset recovery.');
  VS('oil', 'נפט', 'oil', 'מה זה: מחיר חבית נפט WTI, אינדיקטור לאינפלציה ולפעילות כלכלית. נפט יקר מגביר אינפלציה, ויכול לדחוף לריבית גבוהה יותר. הקשר לביטקוין עקיף.', 'What it is: the price of a barrel of WTI crude, a gauge of inflation and economic activity. Expensive oil feeds inflation and can push rates higher; its link to bitcoin is indirect.');
  VS('eurusd', 'EUR/USD', 'EUR/USD', 'מה זה: שער היורו מול הדולר, המטבע הנסחר ביותר בעולם. היחלשות הדולר נראית כאן כעלייה, ולכן לעיתים קרובות זה נע יחד עם ביטקוין.', 'What it is: the euro–dollar exchange rate, the most traded currency pair. A weaker dollar shows up as a rise here, so it often moves with bitcoin.');
  VS('rut', 'Russell 2000', 'Russell 2000', 'מה זה: מדד המניות הקטנות בארה"ב, רגיש במיוחד לריבית ולנזילות. עלייה ב-Russell מסמנת תיאבון רחב לסיכון, שהיה טוב לביטקוין.', 'What it is: the US small-cap index, especially sensitive to rates and liquidity. A rising Russell signals broad risk appetite, which has been good for bitcoin.');
  VS('tlt', 'TLT (אג"ח ארוכות)', 'TLT (long bonds)', 'מה זה: קרן אג"ח ממשלתיות ארוכות של ארה"ב. היא עולה כשהריבית יורדת. התאוששות של TLT, כלומר ריבית יורדת, הייתה היסטורית רוח גבית לנכסי סיכון.', 'What it is: a fund of long-dated US Treasuries that rises when rates fall. A TLT recovery, i.e. falling rates, has historically been a tailwind for risk assets.');
  E('coppergold', ['יחס נחושת/זהב מול ביטקוין', 'Copper/gold ratio vs bitcoin'],
    ['היחס בין נחושת (פעילות כלכלית) לזהב (מקלט בטוח), מול ביטקוין.', 'The ratio of copper (economic activity) to gold (safe haven), against bitcoin.'],
    [`מה זה: נחושת עולה כשהכלכלה צומחת, וזהב עולה כשיש פחד. היחס ביניהם הוא מדד פופולרי לאופטימיות כלכלית.

איך לקרוא: יחס עולה אומר שהשוק אופטימי לגבי צמיחה, ובדרך כלל הוא נע יחד עם תשואות האג"ח ועם נכסי סיכון. ירידה מתמשכת מסמנת חשש מהאטה.

למה זה שימושי: נותן תמונה של "מצב הרוח" של הכלכלה העולמית, שהוא חלק מהרקע לכל מחזור של ביטקוין.`,
    `What it is: copper rises when the economy grows, gold when there is fear. Their ratio is a popular gauge of economic optimism.

How to read it: a rising ratio means the market is optimistic about growth and usually moves with bond yields and risk assets. A sustained decline signals fear of a slowdown.

Why it is useful: it shows the mood of the global economy, part of the backdrop to every bitcoin cycle.`]);

  // ===== ETFs =====
  E('etfvolume', ['נפח מסחר כולל ב-ETF', 'Total ETF trading volume'],
    ['סך נפח המסחר היומי בדולרים של IBIT, FBTC, GBTC ו-TBIT (לשעבר ARKB), עם ממוצע של 20 יום.', 'Total daily dollar volume of IBIT, FBTC, GBTC and TBIT (formerly ARKB), with a 20-day average.'],
    [`מה זה: כמה דולרים נסחרו בכל יום בארבע קרנות הביטקוין הגדולות בארה"ב.

איך לקרוא: נפח גבוה מסמן עניין גדול של משקיעים מסורתיים, גם בקנייה וגם במכירה. קפיצות נפח באות בדרך כלל עם תנועות מחיר גדולות.

שימו לב: זה נפח מסחר, לא "זרימות" (Flows). זרימות הן כסף חדש שנכנס לקרנות או יוצא מהן, ואין להן מקור חינמי ופתוח. נפח גבוה יכול להיות גם יציאה של כסף.`,
    `What it is: how many dollars traded each day in the four largest US bitcoin ETFs.

How to read it: high volume shows strong interest from traditional investors, both buying and selling. Volume spikes usually accompany big price moves.

Note: this is trading volume, not flows. Flows are new money entering or leaving the funds, and there is no free open source for them. High volume can also mean money leaving.`]);
  const ETF = (k, nm, he, en) => E(k, [nm, nm], ['מחיר הקרן ונפח המסחר היומי בדולרים.', 'The fund\'s price and daily dollar trading volume.'],
    [he + '\n\nאיך לקרוא: מחיר הקרן עוקב אחרי ביטקוין. העמודות מראות את נפח המסחר היומי בדולרים. נפח חריג מסמן ימים של פעילות מוסדית גדולה.', en + '\n\nHow to read it: the fund\'s price tracks bitcoin. The bars show daily dollar volume; unusual volume marks days of heavy institutional activity.']);
  ETF('ibit', 'IBIT (BlackRock)', 'מה זה: הקרן של בלקרוק, הגדולה מבין קרנות הביטקוין הנסחרות. היא התחילה להיסחר בינואר 2024 והפכה לאחת ההשקות המצליחות בהיסטוריה של קרנות סל.', 'What it is: BlackRock\'s fund, the largest spot bitcoin ETF. It started trading in January 2024 and became one of the most successful ETF launches ever.');
  ETF('fbtc', 'FBTC (Fidelity)', 'מה זה: הקרן של פידליטי, השנייה בגודלה. פידליטי מחזיקה את הביטקוין בעצמה ולא דרך משמורן חיצוני.', 'What it is: Fidelity\'s fund, the second largest. Fidelity holds the bitcoin itself rather than through an outside custodian.');
  ETF('gbtc', 'GBTC (Grayscale)', 'מה זה: הקרן הוותיקה של גרייסקייל, שהייתה נאמנות סגורה לפני שהוסבה ל-ETF בינואר 2024. בגלל דמי ניהול גבוהים יחסית, היו ממנה יציאות כספים גדולות.', 'What it is: Grayscale\'s veteran fund, a closed-end trust before it converted to an ETF in January 2024. Its relatively high fee led to large outflows.');
  ETF('arkb', 'TBIT (21shares)', 'מה זה: קרן הביטקוין של 21shares. עד 14.12.2026 היא נקראה ARKB והייתה משותפת ל-21shares ול-ARK Invest של קת\'י ווד. מ-15.12.2026 היא נסחרת בסימול TBIT. זו אותה קרן, ולכן הגרף מציג את כל ההיסטוריה שלה ברצף.', 'What it is: the bitcoin fund of 21shares. Until 14 December 2026 it was called ARKB and was run jointly with Cathie Wood\'s ARK Invest. Since 15 December 2026 it trades as TBIT. It is the same fund, so the chart shows its whole history without a break.');

  // ===== calculators =====
  E('dca', ['מחשבון DCA', 'DCA calculator'],
    ['כמה היה שווה היום סכום קבוע שהושקע בביטקוין כל שבוע, חודש או יום מתאריך שתבחר.', 'What a fixed amount invested in bitcoin every week, month or day from a date you choose would be worth today.'],
    [`מה זה: DCA (Dollar Cost Averaging) היא שיטה של קנייה בסכום קבוע במרווחי זמן קבועים, בלי לנסות לתזמן את השוק.

איך משתמשים: בוחרים סכום, תדירות ותאריך התחלה. המחשבון קונה במחיר היומי של כל יום קנייה, ומציג כמה הושקע, כמה ביטקוין נצבר, השווי היום והמחיר הממוצע. הקו הזהוב בגרף הוא שווי ההשקעה, והאפור המקווקו הוא הסכום שהושקע.

שימו לב: החישוב לא כולל עמלות ומסים, ומבוסס על מחירי סגירה יומיים.`,
    `What it is: DCA (Dollar Cost Averaging) means buying a fixed amount at fixed intervals without trying to time the market.

How to use it: choose an amount, frequency and start date. The calculator buys at the daily price on each buy day and shows the total invested, bitcoin accumulated, today's value and the average cost. The gold line is the investment's value and the dashed grey line is the amount invested.

Note: the calculation excludes fees and taxes and uses daily closing prices.`]);
  E('roicalc', ['מחשבון תשואה', 'Return calculator'],
    ['כמה היה שווה היום סכום שהושקע בתאריך מסוים.', 'What an amount invested on a given date would be worth today.'],
    [`מה זה: חישוב פשוט של קנייה חד-פעמית.

איך משתמשים: בוחרים תאריך וסכום. המחשבון מציג את המחיר ביום הקנייה, את השווי היום, את המכפיל ואת התשואה השנתית הממוצעת. ברירת המחדל היא שיא 2017, כדי להראות מה קרה למי שקנה בדיוק בשיא.

שימו לב: לא כולל עמלות ומסים.`,
    `What it is: a simple one-time purchase calculation.

How to use it: choose a date and amount. The calculator shows the price on the purchase day, today's value, the multiple and the annualized return. The default is the 2017 top, to show what happened to someone who bought exactly at the peak.

Note: fees and taxes are not included.`]);
  E('plcalc', ['מחשבון Power Law', 'Power Law calculator'],
    ['מחיר המודל וקווי התמיכה וההתנגדות לכל תאריך שתבחר.', 'The model price and support and resistance lines for any date you choose.'],
    [`מה זה: המודל של גרף ה-Power Law, לכל תאריך עתידי או היסטורי.

איך משתמשים: בוחרים תאריך, והמחשבון מחשב את מחיר המודל, את קו התמיכה ואת קו ההתנגדות באותו יום, ואת הפער בין מחיר המודל למחיר של היום.

שימו לב: זו אקסטרפולציה של קו מהעבר, לא תחזית. ככל שהתאריך רחוק יותר, הטעות האפשרית גדולה יותר.`,
    `What it is: the Power Law chart's model for any future or past date.

How to use it: pick a date and the calculator gives the model price, the support line and the resistance line on that day, plus the gap between the model and today's price.

Note: this extrapolates a line from the past; it is not a forecast. The further the date, the larger the possible error.`]);

  // ===== BEAM (added 2026-12-01) =====
  E('beam', ['BEAM (מכפיל אדפטיבי)', 'BEAM indicator'],
    ['המחיר ביחס לממוצע 1,400 הימים (200 שבועות), בסקאלה לוגריתמית. מתחת ל-0.07 אזור קנייה, מעל 0.96 אזור מכירה.', 'Price relative to its 1,400-day (200-week) average on a log scale. Below 0.07 is the buy zone, above 0.96 the sell zone.'],
    [`מה זה: BEAM הוא ראשי תיבות של Bitcoin Economics Adaptive Multiple, מדד של BitcoinEconomics.io. כמו מכפיל מאייר, הוא משווה את המחיר של היום לממוצע נע של מחירי העבר, אבל לממוצע ארוך מאוד: 1,400 ימים, שהם בערך מחזור האלווינג אחד.

איך מחשבים: BEAM = ln(מחיר ÷ ממוצע 1,400 ימים) ÷ 2.5. בתחילת ההיסטוריה, כשעוד אין 1,400 ימים, הממוצע מחושב על כל הימים שהיו עד אז. החלוקה ב-2.5 מכווצת את הערכים כך ששיאי המחזורים יוצאים סביב 1.

איך לקרוא: אזור ירוק (0.07 ומטה): המחיר קרוב לממוצע ארוך הטווח או מתחתיו. היסטורית אלה היו אזורי קנייה טובים בתחתיות המחזורים. אזור אדום (0.96 ומעלה): המחיר רחוק מאוד מעל הממוצע, כמו בשיאי 2013 ו-2017. צבע הנקודות מראה כמה ימים נשארו להאלווינג הבא.

מגבלות: עם כל מחזור השיאים נמוכים יותר, ובמחזורים האחרונים המדד לא הגיע לאזור האדום. אל תחכה לאות מכירה שאולי לא יגיע.`,
    `What it is: BEAM stands for Bitcoin Economics Adaptive Multiple, an indicator from BitcoinEconomics.io. Like the Mayer Multiple it compares today's price with a moving average of past prices, but a very long one: 1,400 days, roughly one halving cycle.

How it is calculated: BEAM = ln(price ÷ 1,400-day average) ÷ 2.5. Early in the history, before 1,400 days exist, the average uses all days so far. Dividing by 2.5 scales the values so that cycle tops land near 1.

How to read it: green zone (0.07 and below): price is near or below its long-term average — historically good buying areas at cycle bottoms. Red zone (0.96 and above): price is far above the average, as at the 2013 and 2017 tops. Dot colour shows the days left until the next halving.

Limits: each cycle's peak is lower, and in recent cycles the indicator did not reach the red zone. Don't wait for a sell signal that may never come.`]);
  // the S&P correlation chart now shows 50- and 200-day windows (Bitbo layout)
  if (TX.corrspx) TX.corrspx.t = ['קורלציה בין ביטקוין ל-S&P 500 (50 ו-200 יום)', 'Bitcoin–S&P 500 correlation (50 and 200 days)'];

  E('cyclelow', ['מכפיל שפל המחזור (Cycle Low Multiple)', 'Cycle Low Multiple'],
    ['כמה פעמים המחיר גבוה מהמחיר הנמוך ביותר בעידן שלו. כל עידן הוא 730 ימים לפני ואחרי האלווינג, וכך אפשר להשוות בין מחזורים.', 'How many times the price is above the lowest price of its era. Each era spans 730 days before and after a halving, so cycles can be compared.'],
    [`מה זה: מודל של ‎@ChartsBtc שמחלק את היסטוריית המחיר ל"עידנים". כל עידן מתחיל 730 ימים לפני האלווינג ונגמר 730 ימים אחריו. עידן 1 סביב 2012, עידן 2 סביב 2016, עידן 3 סביב 2020, עידן 4 סביב 2024, ועידן 5, הנוכחי, סביב ההאלווינג המשוער של 2028.

איך מחשבים: לוקחים את המחיר בכל יום ומחלקים אותו במחיר הנמוך ביותר שהיה באותו עידן. בעידן הנוכחי, השפל הוא הנמוך ביותר עד היום, ולכן הוא עוד יכול להשתנות.

איך לקרוא: הציר האופקי הוא מספר הימים מההאלווינג, כך שכל המחזורים מיושרים יחד. אפשר לראות, למשל, שביום 100 אחרי האלווינג של 2024 המחיר היה בערך פי 4 מהשפל של העידן. כל מחזור הגיע למכפיל נמוך יותר מהקודם.

מגבלות: רק ארבעה מחזורים מלאים, והתשואות קטנות מעידן לעידן. זה כלי להשוואה, לא תחזית.`,
    `What it is: a model by @ChartsBtc that splits the price history into "eras". Each era starts 730 days before a halving and ends 730 days after it. Era 1 is around 2012, era 2 around 2016, era 3 around 2020, era 4 around 2024, and era 5, the current one, around the estimated 2028 halving.

How it is calculated: take the price on any day and divide it by the lowest price of that era. In the current era the low is the lowest price so far, so it can still change.

How to read it: the horizontal axis is days from the halving, so all cycles are lined up. For example, 100 days after the 2024 halving the price was about 4 times the era low. Each cycle reached a lower multiple than the one before.

Limits: only four full cycles, and returns shrink from era to era. It is a comparison tool, not a forecast.`]);

  E('liqheat', ['מפת חום של חיסולים (Liquidation Heatmap)', 'Liquidation heatmap'],
    ['הערכה איפה מצטברות רמות חיסול של פוזיציות ממונפות בחוזים העתידיים, על גבי גרף נרות, בזמן אמת.', 'An estimate of where leveraged futures positions would be liquidated, drawn over a candlestick chart, live.'],
    [`מה זה: כשסוחר פותח פוזיציה ממונפת, יש מחיר שבו הבורסה סוגרת לו אותה בכוח (חיסול). כשהרבה פוזיציות נפתחות סביב אותו מחיר, נוצרים "אשכולות" של רמות חיסול. המפה מראה איפה האשכולות האלה נמצאים: כל תא הוא זמן ומחיר, וככל שהצבע צהוב יותר, יש שם יותר חיסולים משוערים.

איך מחשבים: לכל נר לוקחים את הגידול ב-Open Interest ב-Binance Futures, כלומר כמה כסף חדש נכנס לפוזיציות. מניחים חצי לונג וחצי שורט, ומפזרים על מינופים של 10x, 25x, 50x ו-100x. מכאן מחשבים את מחיר החיסול של כל קבוצה. רמה נשארת על המפה עד שהמחיר עובר דרכה, ואז היא "מחוסלת" ונעלמת. לטווחים של 3 ו-6 חודשים, שבהם ל-Binance אין היסטוריית OI, המודל משתמש בנפח המסחר במקום.

איך לקרוא: אשכולות חזקים משמשים לעתים "מגנט" למחיר, כי שוק נוטה לחפש נזילות. ירידה חדה לתוך אשכול לונגים יכולה להאיץ מכירות, ועלייה לתוך אשכול שורטים יכולה להאיץ קניות. ברשימה מתחת לגרף מופיעים אזורי החיסול החזקים מעל ומתחת למחיר הנוכחי.

מגבלות: זו הערכת מודל, לא חיסולים שקרו בפועל ולא פקודות שמונחות בספר. היא מבוססת על Binance בלבד, ובהנחות קבועות על מינוף. אזור חזק לא מבטיח שהמחיר יגיע אליו.`,
    `What it is: when a trader opens a leveraged position there is a price at which the exchange force-closes it (liquidation). When many positions open around the same price, liquidation levels cluster. The map shows where those clusters are: each cell is a time and a price, and the more yellow it is, the more estimated liquidations sit there.

How it is calculated: for every candle we take the increase in Binance Futures open interest, i.e. how much new money entered positions. We assume half long and half short, spread over 10x, 25x, 50x and 100x leverage, and compute each group's liquidation price. A level stays on the map until price trades through it, then it is "liquidated" and disappears. For the 3- and 6-month ranges, where Binance has no OI history, the model uses trading volume instead.

How to read it: strong clusters often act as a magnet for price because the market seeks liquidity. A sharp drop into a cluster of longs can accelerate selling; a rise into a cluster of shorts can accelerate buying. The list below the chart shows the strongest zones above and below the current price.

Limits: this is a model estimate, not realized liquidations or resting orders. It uses Binance only and fixed leverage assumptions. A strong zone does not guarantee price will reach it.`]);

  E('treasuries', ['אוצרות ביטקוין של חברות ציבוריות', 'Public companies Bitcoin treasuries'],
    ['כמה ביטקוין מחזיקות חברות ציבוריות, מי המחזיקות הגדולות ומאילו מדינות. לחיצה כפולה על הגרף פותחת את העמוד ב-CoinMarketCap.', 'How much bitcoin public companies hold, the biggest holders and their countries. Double-click the chart to open it on CoinMarketCap.'],
    [`מה זה: רשימת החברות הנסחרות בבורסה שמחזיקות ביטקוין במאזן, כמו Strategy (לשעבר MicroStrategy), Metaplanet ו-MARA. הנתונים מגיעים מ-CoinGecko ומתעדכנים כל 15 דקות.

איך לקרוא: המספר הגדול הוא סך הביטקוין שבידי חברות, מתוך 21 מיליון שיהיו אי פעם. גרף הטבעת מראה את חלקה של כל חברה, והפילוח לפי מדינות מראה איפה הן רשומות.

למה זה חשוב: חברות שקונות ביטקוין לטווח ארוך מוציאות מטבעות מהמחזור ומקטינות את ההיצע הזמין למסחר. ריכוז גבוה אצל חברה אחת הוא גם סיכון: אם היא תיאלץ למכור, ההשפעה על השוק תהיה גדולה.

מגבלות: לא כל החברות מדווחות בזמן, והרשימה של CoinMarketCap שונה מעט, ולכן הסכום שם יכול להיות שונה.`,
    `What it is: the list of listed companies holding bitcoin on their balance sheet, such as Strategy (formerly MicroStrategy), Metaplanet and MARA. Data from CoinGecko, updated every 15 minutes.

How to read it: the big number is the total bitcoin held by companies, out of the 21 million that will ever exist. The donut shows each company's share, and the country breakdown shows where they are listed.

Why it matters: companies buying bitcoin for the long term take coins out of circulation and shrink the supply available for trading. High concentration in one company is also a risk: if it were forced to sell, the market impact would be large.

Limits: not every company reports promptly, and CoinMarketCap's list differs slightly, so its total may differ.`]);
})(window.TX);
