/* Chart texts, Group 1 (2026-12-01): Pi Cycle, long MAs, temperature, Fear & Greed, funding, dominance, cycles, mining, macro. [Hebrew, English] */
window.TX = window.TX || {};
(function (TX) {
  'use strict';
  const E = (id, t, d, x) => { TX[id] = { t, d, x }; };

  // ===== moving averages =====
  E('pitop', ['Pi Cycle Top (קלאסי)', 'Pi Cycle Top Indicator'],
    ['ממוצע 111 יום מול פעמיים ממוצע 350 יום. כשהקצר חוצה מעל, היסטורית זה סימן את שיא המחזור בטווח של כמה ימים.', 'The 111-day average against 2× the 350-day average. When the short one crosses above, it has historically marked the cycle top within days.'],
    [`מה זה: מדד של פיליפ סוויפט. הוא משווה בין ממוצע נע של 111 יום לבין פעמיים ממוצע נע של 350 יום. היחס 350/111 קרוב ל-π, ומכאן השם.

איך לקרוא: כל עוד הקו הכחול (111) מתחת לקו הוורוד (350×2), השוק לא "רותח". חצייה של הכחול מעל הוורוד מסומנת בקו "Pi Top". ב-2013, 2017 וב-2021 (אפריל) החצייה הופיעה בטווח של ימים מהשיא.

מגבלות: במחזור 2021 השיא השני (נובמבר) הגיע בלי חצייה נוספת, ובמחזור 2025 לא הייתה חצייה בכלל. זה מדד לזיהוי שיא חם, לא התחייבות שיהיה כזה.`,
    `What it is: an indicator by Philip Swift comparing the 111-day moving average with 2× the 350-day moving average. 350/111 is close to π, hence the name.

How to read it: while the blue line (111) is below the pink one (350×2) the market is not overheated. A cross of blue above pink is marked "Pi Top". In 2013, 2017 and April 2021 the cross came within days of the top.

Limits: the second 2021 top (November) came without another cross, and the 2025 cycle had no cross at all. It flags overheated tops; it does not promise one.`]);
  E('pibottom', ['Pi Cycle Bottom', 'Pi Cycle Bottom Indicator'],
    ['ממוצע מעריכי 150 יום מול ממוצע 471 יום ×0.745. כשהמעריכי יורד מתחת, היסטורית זה היה אזור התחתית.', 'The 150-day EMA against the 471-day SMA ×0.745. When the EMA drops below, it has historically been the bottom zone.'],
    [`מה זה: אחיו של Pi Cycle Top, לזיהוי תחתיות. משווה ממוצע נע מעריכי של 150 יום לממוצע נע פשוט של 471 יום כפול 0.745.

איך לקרוא: כשהקו הכחול (EMA150) חוצה מתחת לוורוד (SMA471×0.745) מסומן "Pi Bottom". ב-2015, 2018–2019 ו-2022 החצייה הופיעה סמוך לתחתית המחזור.

מגבלות: התחתית לא חייבת להיות ביום החצייה, לפעמים המחיר ממשיך לרדת עוד כמה שבועות.`,
    `What it is: the bottom-finding sibling of the Pi Cycle Top. It compares the 150-day exponential moving average with the 471-day simple moving average × 0.745.

How to read it: when the blue line (EMA150) crosses below the pink one (SMA471×0.745) it is marked "Pi Bottom". In 2015, 2018–2019 and 2022 the cross came near the cycle low.

Limits: the low is not necessarily on the day of the cross; price sometimes keeps falling for weeks.`]);
  E('wma50', ['ממוצע 50 שבועות', '50 Week Moving Average'],
    ['המחיר מול הממוצע הנע של 50 שבועות (350 ימים), קו המגמה הבינונית של המחזור.', 'Price against its 50-week (350-day) moving average, the cycle\'s medium-term trend line.'],
    [`מה זה: ממוצע המחיר בשנה האחרונה בערך (350 ימים).

איך לקרוא: בשווקים שוריים המחיר נוטה להישאר מעל הקו וחוזר אליו בתיקונים. שבירה ממושכת מתחת לו סימנה היסטורית מעבר לשוק דובי. בתחילת ההיסטוריה, לפני שיש 350 ימים, הממוצע מחושב על כל הימים שהיו.`,
    `What it is: the average price of roughly the last year (350 days).

How to read it: in bull markets price tends to stay above it and returns to it in corrections. A lasting break below has historically marked the move into a bear market. Early in the history, before 350 days exist, the average uses all days so far.`]);
  E('wma300', ['ממוצע 300 שבועות', '300 Week Moving Average'],
    ['ממוצע של כ-6 שנים (2,100 ימים). היסטורית המחיר כמעט לא ירד מתחתיו, ולכן הוא נחשב "רצפה" ארוכת טווח.', 'A roughly 6-year (2,100-day) average. Price has rarely traded below it, so it is seen as a long-term floor.'],
    [`מה זה: ממוצע נע של 300 שבועות. ארוך עוד יותר מממוצע 200 השבועות המוכר.

איך לקרוא: נגיעה בקו או התקרבות אליו היו היסטורית אזורי קנייה נדירים. בתחילת ההיסטוריה הממוצע מחושב על כל הימים שהיו עד אז.`,
    `What it is: a 300-week moving average, even longer than the well-known 200-week one.

How to read it: touching or approaching the line has historically been a rare buying zone. Early in the history the average uses all days so far.`]);
  E('mult90', ['מכפיל 90 יום', '90 Day Multiple'],
    ['המחיר חלקי הממוצע של 90 הימים האחרונים. מעל 1 המחיר מעל הממוצע הרבעוני, מתחת ל-1 מתחתיו.', 'Price divided by the average of the last 90 days. Above 1 price is above its quarterly average, below 1 under it.'],
    [`מה זה: יחס בין המחיר היום לממוצע של 90 הימים האחרונים, מעין "מכפיל מאייר" לטווח קצר.

איך לקרוא: ערכים גבוהים מאוד (מעל 2) הופיעו בריצות פרבוליות ולרוב לפני תיקון. ערכים נמוכים מ-0.7 הופיעו בהתרסקויות חדות.`,
    `What it is: the ratio of today's price to the average of the last 90 days, a short-term cousin of the Mayer Multiple.

How to read it: very high values (above 2) appeared in parabolic runs and usually before a correction. Values below 0.7 appeared in sharp crashes.`]);

  // ===== indicators =====
  E('temperature', ['טמפרטורת מחיר ביטקוין', 'Bitcoin Price Temperature'],
    ['כמה סטיות תקן המחיר רחוק מהממוצע של 4 השנים האחרונות.', 'How many standard deviations price is from its 4-year average.'],
    [`מה זה: Bitcoin Price Temperature (BPT). מחשבים את ההפרש בין המחיר לממוצע הנע של 4 שנים (1,460 ימים), ומחלקים בסטיית התקן של אותו חלון. בארבע השנים הראשונות משתמשים בכל הנתונים שהיו.

איך לקרוא: סביב 0 המחיר קרוב לממוצע. ערכים גבוהים (6 ומעלה) הופיעו בשיאי 2013 ו-2017. ערכים שליליים הם תקופות של מחיר מתחת לממוצע ארוך הטווח.

מגבלות: עם הזמן התנודתיות קטנה והשיאים נמוכים יותר, לכן ספים קבועים פחות שימושיים.`,
    `What it is: Bitcoin Price Temperature (BPT). The difference between price and its 4-year (1,460-day) moving average, divided by the standard deviation of that window. The first four years use all data available.

How to read it: around 0 price is near the average. High values (6 and above) appeared at the 2013 and 2017 tops. Negative values are periods below the long-term average.

Limits: volatility shrinks over time and tops get lower, so fixed thresholds are less useful.`]);
  E('fng', ['מדד פחד ותאוות בצע (היסטוריה)', 'Fear & Greed Index'],
    ['מחיר הביטקוין צבוע לפי מדד הפחד ותאוות הבצע של אותו יום: אדום פחד, ירוק תאוות בצע.', 'Bitcoin price coloured by that day\'s Fear & Greed reading: red is fear, green is greed.'],
    [`מה זה: מדד של alternative.me (0–100) שמשלב תנודתיות, נפח, רשתות חברתיות, דומיננטיות וטרנדים. ההיסטוריה היומית מתחילה ב-2018.

איך לקרוא: כל נקודה היא יום, הצבע הוא ערך המדד. אזורי פחד קיצוני (אדום) חפפו היסטורית לתחתיות, ותאוות בצע קיצונית (ירוק) לשיאים מקומיים. ממוצע 30 יום וערך המדד עצמו זמינים במקרא.

שימו לב: המדד של CoinMarketCap שבלוח הבית מחושב אחרת ולכן יכול להיות שונה ממנו.`,
    `What it is: the alternative.me index (0–100), combining volatility, volume, social media, dominance and trends. Daily history starts in 2018.

How to read it: each dot is a day, coloured by the index value. Extreme fear (red) has historically overlapped with bottoms and extreme greed (green) with local tops. The 30-day average and the raw index are available in the legend.

Note: the CoinMarketCap index on the home page is calculated differently and can differ.`]);
  E('fng100', ['פחד ותאוות בצע, ממוצע 100 יום', 'Fear and Greed 100 Day MA'],
    ['ממוצע 100 יום של מדד הפחד ותאוות הבצע, מול המחיר. מחליק את הרעש ומראה את מצב הרוח של המחזור.', 'The 100-day average of the Fear & Greed Index against price. It smooths the noise to show the cycle\'s mood.'],
    [`מה זה: הממוצע הנע של 100 יום של מדד alternative.me.

איך לקרוא: ירידה של הממוצע לאזור 20–30 סימנה היסטורית תחתיות מחזור (2018, 2022). עלייה מעל 70 ליוותה שלבים חמים של שוק שורי.`,
    `What it is: the 100-day moving average of the alternative.me index.

How to read it: the average falling to 20–30 has historically marked cycle lows (2018, 2022). Readings above 70 came with hot phases of bull markets.`]);
  E('funding', ['מימון חוזים עתידיים (Funding Rate)', 'Funding Rate'],
    ['ממוצע יומי של שיעור המימון של החוזה הצמית BTCUSDT בבינאנס, מאז 2022.', 'Daily average of the Binance BTCUSDT perpetual funding rate since 2022.'],
    [`מה זה: בחוזים צמיתים (perpetual) הלונגים והשורטים משלמים זה לזה כל 8 שעות כדי להצמיד את מחיר החוזה למחיר הספוט. הערך כאן הוא ממוצע שלושת התשלומים של כל יום, באחוזים. המקור: Binance, נטען ישירות בדפדפן.

איך לקרוא: מימון חיובי (ירוק) אומר שהלונגים משלמים, כלומר יש יותר ביקוש ללונג וממונף. מימון גבוה לאורך זמן מעיד על שוק חם ומסוכן לנזילות לונגים. מימון שלילי (אדום) מעיד על עודף שורטים, ולעתים קרובות הופיע סמוך לתחתיות.

הערה: Bitbo מציג נתון ממקור מעט שונה, ולכן ייתכנו הבדלים קטנים.`,
    `What it is: in perpetual futures longs and shorts pay each other every 8 hours to keep the contract near spot. The value here is the average of each day's three payments, in percent. Source: Binance, loaded directly in the browser.

How to read it: positive funding (green) means longs pay, i.e. leveraged long demand dominates. Persistently high funding signals a hot market at risk of long liquidations. Negative funding (red) means crowded shorts and has often appeared near bottoms.

Note: Bitbo uses a slightly different source, so small differences are possible.`]);

  // ===== price =====
  E('nlb', ['מחיר שלא חוזרים אליו (NLB)', 'Never Look Back Price'],
    ['לכל יום: המחיר הנמוך ביותר שהיה מאז ועד היום. מראה את ה"רצפה" שהמחיר לא חזר אליה מעולם.', 'For each day: the lowest price from then until today, the floor price never revisited.'],
    [`מה זה: Never Look Back Price. לכל תאריך מחשבים את המחיר הנמוך ביותר מאותו יום ועד היום. אחרי שהמחיר עזב את הרמה הזו, הוא לא חזר אליה.

איך לקרוא: הקו תמיד עולה או שטוח. קפיצה בקו אומרת שרמה ישנה הפכה לרצפה שלא נשברה מאז. ירידות חדות של היום יכולות להוריד את הקו של התקופה האחרונה, כי הוא מחושב עד היום.`,
    `What it is: the Never Look Back Price. For each date, the lowest price from that day until today. Once price left that level it never came back.

How to read it: the line only rises or stays flat. A jump means an old level became a floor that has held since. Sharp drops today can lower the recent part of the line, because it is computed up to today.`]);
  E('bearmarkets', ['שווקים דוביים', 'Bitcoin Bear Markets'],
    ['כל ירידה משיא מחזור לשפל שאחריו מסומנת באדום, עם אחוז הירידה.', 'Each fall from a cycle top to the following low is shown in red, with the drawdown percentage.'],
    [`מה זה: מפת מעברי המחזור. כתום: עליות ותקופות התאוששות. אדום: התקופה שבין שיא המחזור לשפל שאחריו. ליד כל שפל מופיע אחוז הירידה מהשיא.

איך מחשבים: השיאים הם שיאי המחזורים המוכרים (2011, 2013, 2017, 2021, 2025), והשפל הוא המחיר הנמוך ביותר עד השיא הבא. במחזור הנוכחי השפל הוא הנמוך ביותר עד היום, והוא יכול עוד להשתנות.`,
    `What it is: a map of cycle transitions. Orange: rises and recoveries. Red: the stretch from a cycle top to the following low, with the drawdown from the top next to each low.

How it is calculated: the tops are the known cycle tops (2011, 2013, 2017, 2021, 2025); each low is the lowest price before the next top. In the current cycle the low is the lowest so far and can still change.`]);
  E('roipeaks', ['תשואה משיאי מחזור', 'ROI From Cycle Peaks'],
    ['המחיר ביחס לשיא כל מחזור, לפי ימים מאז השיא. משווה כמה עמוק כל מחזור ירד וכמה מהר התאושש.', 'Price relative to each cycle peak by days since the peak, comparing how deep each cycle fell and how fast it recovered.'],
    [`מה זה: לכל מחזור מחלקים את המחיר במחיר השיא של אותו מחזור. 1 = מחיר השיא (קו מקווקו). הציר האופקי הוא מספר הימים מאז השיא.

איך לקרוא: הקו התכלת הוא המחזור הנוכחי מאז שיא 2025. אפשר לראות אם הוא יורד עמוק יותר או רדוד יותר ממחזורים קודמים, ומתי הם חזרו מעל 1.`,
    `What it is: for each cycle, price divided by that cycle's peak price. 1 = the peak price (dashed line). The horizontal axis is days since the peak.

How to read it: the light-blue line is the current cycle since the 2025 peak. You can see whether it is falling deeper or shallower than past cycles, and when they got back above 1.`]);
  E('dayshigher', ['ימים שנסגרו גבוה יותר', 'Days Higher Than Current Price'],
    ['כל נקודה היא יום, והצבע אומר בכמה ימים בהיסטוריה המחיר נסגר גבוה יותר.', 'Each dot is a day, coloured by how many days in history closed higher.'],
    [`מה זה: לכל יום סופרים כמה ימי מסחר בכל ההיסטוריה (כולל אחריו) נסגרו במחיר גבוה יותר.

איך לקרוא: כחול = מעט מאוד ימים גבוהים יותר (קרוב לשיא כל הזמנים). אדום = 500 ימים ויותר. מעבירים את העכבר על נקודה כדי לראות את המספר המדויק.`,
    `What it is: for each day, the number of days in all of history (before or after) that closed higher.

How to read it: blue = very few higher days (near the all-time high). Red = 500 days or more. Hover a dot for the exact count.`]);
  E('dominance', ['דומיננטיות ביטקוין', 'Bitcoin Dominance'],
    ['החלק של ביטקוין מכל שוק הקריפטו, עם ETH, מטבעות יציבים ושאר המטבעות במקרא.', 'Bitcoin\'s share of the whole crypto market, with ETH, stablecoins and others in the legend.'],
    [`מה זה: שווי השוק של ביטקוין חלקי שווי השוק של כל הקריפטו.

מקורות: היסטוריה שבועית מ-TradingView (CRYPTOCAP:BTC.D), ומעכשיו נקודה יומית מ-CoinMarketCap שמתעדכנת אוטומטית. החלק של ETH ושל המטבעות היציבים (USDT+USDC) מחושב מנתוני שווי של CoinMetrics חלקי השווי הכולל. "אחרים" הוא היתרה.

איך לקרוא: דומיננטיות עולה מאפיינת שלבי פחד ותחילת שוק שורי. ירידה חדה בדומיננטיות ליוותה היסטורית "עונת אלטים".`,
    `What it is: bitcoin's market cap divided by the market cap of all crypto.

Sources: weekly history from TradingView (CRYPTOCAP:BTC.D), plus a daily point from CoinMarketCap from now on, updated automatically. The ETH and stablecoin (USDT+USDC) shares use CoinMetrics caps divided by the total. "Others" is the remainder.

How to read it: rising dominance is typical of fear and early bull phases. A sharp fall in dominance has historically come with "alt season".`]);
  E('flippening', ['הפליפנינג (ETH מול BTC)', 'The Flippening'],
    ['שווי השוק של את\'ריום כאחוז משווי השוק של ביטקוין. 100% = את\'ריום עוקף את ביטקוין.', 'Ethereum\'s market cap as a percentage of Bitcoin\'s. 100% would mean Ethereum overtakes Bitcoin.'],
    [`מה זה: "הפליפנינג" הוא הרגע ההיפותטי שבו שווי השוק של את'ריום יעבור את זה של ביטקוין. הקו מראה כמה קרוב זה: שווי ETH חלקי שווי BTC. השיא היה ב-2017 (כ-80%).

מקורות: שווי ETH מ-CoinMetrics, שווי BTC מ-blockchain.com. שני קווי השווי זמינים במקרא.`,
    `What it is: "the flippening" is the hypothetical moment Ethereum's market cap passes Bitcoin's. The line shows how close it is: ETH cap divided by BTC cap. The peak was in 2017 (about 80%).

Sources: ETH cap from CoinMetrics, BTC cap from blockchain.com. Both caps are available in the legend.`]);

  // ===== halving =====
  E('comparebull', ['השוואת שווקים שוריים (ימים מהפריצה)', 'Compare Bull Markets (Days Since Price Breakout)'],
    ['כל עידן מתחיל ביום שבו המחיר נסגר מעל שיא המחזור הקודם, מנורמל למחיר הפריצה של העידן הנוכחי.', 'Each era starts on the day price closed above the previous cycle top, scaled to the current era\'s breakout price.'],
    [`מה זה: עידן = תקופה של תגמול בלוק אחד (עידן 2 = 25 BTC, עידן 3 = 12.5, עידן 4 = 6.25, עידן 5 = 3.125, העידן הנוכחי). לכל עידן מוצאים את יום ה"פריצה": הסגירה הראשונה מעל שיא המחזור הקודם.

איך מחשבים: הציר האופקי הוא ימים מאז הפריצה. המחיר של כל עידן מוכפל כך שביום הפריצה הוא שווה למחיר הפריצה של העידן הנוכחי. כך רואים איך תנועה דומה הייתה נראית היום. הקו המנוקד מסמן את יום השיא של העידן הנוכחי.

הערה: Bitbo מסיים כל עידן מוקדם יותר; כאן כל עידן נמשך עד הפריצה הבאה (עד 1,242 ימים).`,
    `What it is: an era is one block-reward period (era 2 = 25 BTC, era 3 = 12.5, era 4 = 6.25, era 5 = 3.125, the current one). For each era we find the "breakout" day: the first close above the previous cycle top.

How it is calculated: the horizontal axis is days since the breakout. Each era's price is scaled so that on its breakout day it equals the current era's breakout price, showing what a similar move would look like today. The dotted line marks the current era's peak day.

Note: Bitbo ends each era a little earlier; here each era runs until the next breakout (up to 1,242 days).`]);

  // ===== mining =====
  E('retarget', ['זמן עד התאמת הקושי', 'Bitcoin Difficulty Retarget'],
    ['כמה ימים משוער נשארו עד התאמת הקושי הבאה (כל 2,016 בלוקים), ב-30 הימים האחרונים.', 'Estimated days left until the next difficulty adjustment (every 2,016 blocks), over the last 30 days.'],
    [`מה זה: קושי הכרייה מתעדכן כל 2,016 בלוקים, בערך כל 14 ימים. הקו מראה את ההערכה כמה ימים נשארו עד העדכון הבא.

מקור: mempool.space, נקודה חדשה בכל עדכון של האתר (כל 15 דקות). ההיסטוריה של 30 הימים הראשונים שוחזרה מגובה הבלוקים: בלוקים שנותרו × זמן בלוק ממוצע מתחילת התקופה.

איך לקרוא: הקו יורד לאפס ואז קופץ חזרה לכ-14 עם תחילת תקופה חדשה. ירידה מהירה מהרגיל אומרת שהבלוקים נמצאים מהר, כלומר כוח החישוב עלה.`,
    `What it is: mining difficulty adjusts every 2,016 blocks, roughly every 14 days. The line shows the estimated days left until the next adjustment.

Source: mempool.space, a new point with every site update (every 15 minutes). The first 30 days were rebuilt from block heights: blocks remaining × average block time since the epoch began.

How to read it: the line falls to zero, then jumps back to about 14 as a new epoch starts. Falling faster than usual means blocks come quickly, i.e. hash rate went up.`]);
  E('blocktime', ['זמן בלוק ממוצע', 'Average Block Time'],
    ['כמה דקות לוקח בממוצע למצוא בלוק. היעד של הפרוטוקול הוא 10 דקות.', 'Average minutes to find a block. The protocol target is 10 minutes.'],
    [`מה זה: זמן הבלוק הממוצע מחושב מהקושי ומכוח החישוב: קושי × 2³² ÷ hash rate, בדקות. היעד הוא 10 דקות (קו מנוקד).

איך לקרוא: מעל 10 דקות = כוח החישוב ירד מאז התאמת הקושי האחרונה (למשל כורים שכיבו מכונות). מתחת ל-10 = כוח החישוב עולה. הקו הגולמי וממוצע 30 יום זמינים במקרא.

מגבלות: ה-hash rate היומי הוא הערכה, ולכן הנתון הגולמי רועש.`,
    `What it is: average block time computed from difficulty and hash rate: difficulty × 2³² ÷ hash rate, in minutes. The target is 10 minutes (dotted line).

How to read it: above 10 minutes = hash rate fell since the last adjustment (e.g. miners switching off). Below 10 = hash rate rising. The raw line and the 30-day average are in the legend.

Limits: daily hash rate is an estimate, so the raw value is noisy.`]);

  // ===== macro =====
  const macroX = (he, en) => [he + `

מקור: FRED (הבנק הפדרלי של סנט לואיס), מתעדכן אוטומטית. הנתון מתפרסם חודשית או שבועית, ולכן הקו מתקדם במדרגות.`, en + `

Source: FRED (Federal Reserve Bank of St. Louis), updated automatically. The data is published monthly or weekly, so the line moves in steps.`];
  E('usm2', ['היצע הכסף M2 בארה"ב', 'US M2 Money Supply'],
    ['M2 בארה"ב, שינוי שנתי באחוזים (עמודות), ומחיר הביטקוין.', 'US M2, its year-over-year change (bars) and the bitcoin price.'],
    macroX(`מה זה: M2 כולל מזומן, פיקדונות עו"ש, חיסכון וקרנות כספיות. הוא מדד מקובל לנזילות בכלכלה.

איך לקרוא: עמודות ירוקות = הכסף מתרחב, אדומות = מתכווץ (2022–2023). היסטורית, הרחבת נזילות תמכה בנכסי סיכון כמו ביטקוין, אבל הקשר לא מיידי.`,
      `What it is: M2 includes cash, checking and savings deposits and money-market funds, a common measure of liquidity.

How to read it: green bars = money expanding, red = contracting (2022–2023). Historically expanding liquidity has supported risk assets like bitcoin, but the link is not immediate.`));
  E('usm1', ['היצע הכסף M1 בארה"ב', 'US M1 Money Supply'],
    ['M1 בארה"ב, שינוי שנתי באחוזים (עמודות), ומחיר הביטקוין.', 'US M1, its year-over-year change (bars) and the bitcoin price.'],
    macroX(`מה זה: M1 הוא הכסף הנזיל ביותר: מזומן ופיקדונות זמינים. במאי 2020 שונתה ההגדרה והפיקדונות בחיסכון נכנסו ל-M1, ולכן יש קפיצה חדה באותו חודש.`,
      `What it is: M1 is the most liquid money: cash and on-demand deposits. In May 2020 the definition changed to include savings deposits, hence the sharp jump that month.`));
  E('fedbs', ['מאזן הפדרל ריזרב', 'Fed Balance Sheet'],
    ['סך הנכסים במאזן הבנק המרכזי של ארה"ב, מול מחיר הביטקוין.', 'Total assets on the US Federal Reserve balance sheet against the bitcoin price.'],
    macroX(`מה זה: כשהפד קונה אג"ח (הרחבה כמותית, QE) המאזן גדל ונזילות נכנסת לשווקים. כשהוא מצמצם (QT) המאזן קטן.

איך לקרוא: ההרחבה הגדולה של 2020–2021 חפפה לשוק השורי של ביטקוין, והצמצום מ-2022 לשוק הדובי.`,
      `What it is: when the Fed buys bonds (quantitative easing, QE) its balance sheet grows and liquidity enters markets. When it shrinks it (QT) the balance sheet contracts.

How to read it: the big 2020–2021 expansion overlapped with bitcoin's bull market, and the shrinking from 2022 with the bear market.`));
  E('fedfunds', ['ריבית הפד', 'Fed Funds Rate'],
    ['הריבית האפקטיבית של הבנק המרכזי של ארה"ב, מול מחיר הביטקוין.', 'The effective US Federal Funds rate against the bitcoin price.'],
    macroX(`מה זה: הריבית שבה בנקים מלווים זה לזה ללילה, והכלי המרכזי של הפד.

איך לקרוא: ריבית נמוכה מוזילה כסף ותומכת בנכסי סיכון. עליית הריבית החדה ב-2022 ליוותה את הירידות בשווקים.`,
      `What it is: the overnight rate at which banks lend to each other, the Fed's main tool.

How to read it: low rates make money cheap and support risk assets. The sharp hikes of 2022 came with falling markets.`));
  E('cpi', ['אינפלציה בארה"ב (CPI)', 'US Consumer Price Index (CPI)'],
    ['קצב האינפלציה השנתי בארה"ב (עמודות) ומחיר הביטקוין. רמת המדד זמינה במקרא.', 'US annual inflation (bars) and the bitcoin price. The index level is in the legend.'],
    macroX(`מה זה: מדד המחירים לצרכן. העמודות הן השינוי באחוזים לעומת אותו חודש בשנה הקודמת.

איך לקרוא: אינפלציה גבוהה (2021–2022, עד כ-9%) הובילה להעלאות ריבית חדות.`,
      `What it is: the Consumer Price Index. The bars are the change versus the same month a year earlier.

How to read it: high inflation (2021–2022, up to about 9%) led to sharp rate hikes.`));
  E('mortgage', ['ריבית משכנתא ל-30 שנה בארה"ב', 'US 30-Year Mortgage Rate'],
    ['השינוי השנתי בריבית המשכנתא (עמודות) ומחיר הביטקוין. הריבית עצמה זמינה במקרא.', 'Year-over-year change in the mortgage rate (bars) and the bitcoin price. The rate itself is in the legend.'],
    macroX(`מה זה: הריבית הממוצעת למשכנתא קבועה ל-30 שנה (Freddie Mac), מתפרסמת שבועית. העמודות הן השינוי באחוזים בריבית לעומת שנה קודם.`,
      `What it is: the average 30-year fixed mortgage rate (Freddie Mac), published weekly. The bars are the percentage change of the rate versus a year earlier.`));
  E('tetheryoy', ['שווי Tether, שינוי שנתי', 'Tether Market Cap YoY'],
    ['היצע USDT, השינוי השנתי שלו (עמודות), ומחיר הביטקוין.', 'USDT supply, its year-over-year change (bars) and the bitcoin price.'],
    [`מה זה: שווי השוק של Tether (USDT), המטבע היציב הגדול. גידול בהיצע אומר שנכנס כסף חדש לשוק הקריפטו ומחכה לקנייה.

מקור: CoinMetrics, מתעדכן אוטומטית. העמודות הן השינוי לעומת שנה קודם, נקודה לכל חודש.`,
    `What it is: the market cap of Tether (USDT), the largest stablecoin. Growing supply means new money entering crypto, waiting to buy.

Source: CoinMetrics, updated automatically. The bars are the change versus a year earlier, one per month.`]);
  E('tethermom', ['שווי Tether, שינוי חודשי', 'Tether Market Cap MoM'],
    ['היצע USDT, השינוי ב-30 יום (עמודות), ומחיר הביטקוין.', 'USDT supply, its 30-day change (bars) and the bitcoin price.'],
    [`מה זה: כמו הגרף השנתי, אבל השינוי הוא לעומת 30 יום קודם. מראה מהר יותר האטה או האצה בכניסת כסף חדש.

מקור: CoinMetrics, מתעדכן אוטומטית.`,
    `What it is: like the yearly chart, but the change is versus 30 days earlier, showing slowdowns or accelerations of new money sooner.

Source: CoinMetrics, updated automatically.`]);

  // ===== Bitbo audit 2026-12-01: charts rebuilt to Bitbo's formulas — texts updated to match =====
  E('powerlaw', ['חוק החזקה לטווח ארוך (Power Law)', 'Long Term Power Law'],
    ['תעלת הצמיחה של ביטקוין על צירים לוגריתמיים: קו מגמה, תמיכה והתנגדות עד 2040.', "Bitcoin's long-term growth corridor on log-log axes: trend, support and resistance to 2040."],
    [`מה זה: מודל Power Law (ג'ובאני סנטוסטסי). על ציר זמן לוגריתמי (ימים מ-1 בינואר 2009) המחיר נע בתוך תעלה ישרה. הקו הירוק הוא קו הרגרסיה, האדום תמיכה והסגול התנגדות. הנוסחאות זהות לאלה של Bitbo.

איך לקרוא: מחיר ליד התמיכה היה היסטורית אזור קנייה, וליד ההתנגדות אזור שיא. הקווים ממשיכים עד 2040 ומראים את הטווח שהמודל צופה.`,
    `What it is: the Power Law model (Giovanni Santostasi). On a logarithmic time axis (days since 1 January 2009) price moves inside a straight corridor. Green is the regression line, red support and purple resistance. The formulas are the same as Bitbo's.

How to read it: price near support has historically been a buying zone, near resistance a top zone. The lines run to 2040 and show the range the model expects.`]);
  E('ma4y', ['מכפיל 4 שנים', '4 Years Multiple'],
    ['המחיר היום חלקי המחיר לפני 4 שנים בדיוק: פי כמה הוא עלה במחזור אחד.', 'Today\'s price divided by the price exactly 4 years earlier: how many times it grew over one cycle.'],
    [`מה זה: יחס בין המחיר היום למחיר ביום המקביל לפני 4 שנים (מחזור האלווינג אחד).

איך לקרוא: היסטורית המכפיל ירד מחזור אחרי מחזור (עשרות ואף מאות פעמים בתחילת הדרך, ובודדים בשנים האחרונות). ערך מתחת ל-1 אומר שהמחיר נמוך ממה שהיה לפני 4 שנים, מצב נדיר שהופיע רק בתחתיות עמוקות.`,
    `What it is: the ratio of today's price to the price on the same day 4 years earlier (one halving cycle).

How to read it: historically the multiple has fallen cycle after cycle (tens or even hundreds of times early on, single digits in recent years). Below 1 means price is lower than 4 years ago, a rare state seen only at deep bottoms.`]);
  E('macdw', ['MACD יומי', 'MACD'],
    ['ממוצע מעריכי 12 יום פחות 26 יום, קו סיגנל של 9 ימים והיסטוגרמה. תצוגת ברירת מחדל: שנה.', '12-day EMA minus 26-day EMA, a 9-day signal line and the histogram. Default view: one year.'],
    [`מה זה: MACD על נרות יומיים, כמו ב-Bitbo. קו MACD = ממוצע מעריכי 12 יום פחות ממוצע מעריכי 26 יום. קו הסיגנל = ממוצע מעריכי 9 יום של קו ה-MACD. ההיסטוגרמה היא ההפרש ביניהם.

איך לקרוא: חציית MACD מעל הסיגנל (היסטוגרמה ירוקה) היא סימן למומנטום עולה, וחצייה מתחת (אדומה) למומנטום יורד. כדאי לשלב עם מגמה בטווח ארוך יותר.`,
    `What it is: MACD on daily candles, as on Bitbo. MACD line = 12-day EMA minus 26-day EMA. Signal = 9-day EMA of the MACD line. The histogram is the difference.

How to read it: MACD crossing above the signal (green histogram) signals rising momentum, below it (red) falling momentum. Best combined with the longer-term trend.`]);
  E('thermomult', ['Thermocap Multiple', 'Thermocap Multiple'],
    ['המחיר חלקי סך כל ההכנסות שהכורים קיבלו אי פעם (Thermocap), ביחידות של 1e-8, כמו ב-Bitbo.', 'Price divided by everything miners have ever earned (Thermocap), in units of 1e-8, as on Bitbo.'],
    [`מה זה: Thermocap הוא סך ההכנסה המצטברת של הכורים בדולרים, מעין "כמה עלה לאבטח את הרשת". הגרף מציג מחיר ÷ Thermocap × 10⁸, כמו Bitbo.

איך לקרוא: ערכים גבוהים אומרים שהמחיר רחוק מאוד מעלות האבטחה ההיסטורית, אזור של שוק חם. ערכים נמוכים הופיעו בתחתיות.`,
    `What it is: Thermocap is miners' cumulative revenue in dollars, roughly "what it has cost to secure the network". The chart shows price ÷ Thermocap × 10⁸, as Bitbo does.

How to read it: high values mean price is far above the historical security spend, a hot market. Low values appeared at bottoms.`]);
  E('revenue', ['הכנסות כורים חודשיות', 'Miner Monthly Revenue'],
    ['סך הכנסות הכורים בכל חודש (מיליוני דולר) וכמה ביטקוין נכרו באותו חודש.', 'Total miner revenue per month (USD millions) and how many bitcoin were mined that month.'],
    [`מה זה: לכל חודש: סכום ההכנסות היומיות של הכורים (תגמול בלוק + עמלות) במיליוני דולרים, ולצידו כמות הביטקוין החדשים שנכרו. כל האלווינג חוצה את הכמות החודשית בחצי (כ-13,500 BTC בחודש מאז 2024).

שימו לב: החודש הנוכחי עדיין חלקי ולכן נמוך יותר.`,
    `What it is: for each month, the sum of miners' daily revenue (block reward + fees) in USD millions, next to the number of new bitcoin mined. Each halving cuts the monthly amount in half (about 13,500 BTC a month since 2024).

Note: the current month is still partial, so it is lower.`]);
  E('difficulty', ['קושי כרייה', 'Mining Difficulty'],
    ['הקושי ההיסטורי, והשינוי באחוזים בכל התאמה (ירוק עלייה, אדום ירידה), כמו ב-Bitbo.', 'Historical difficulty and the percentage change at each adjustment (green up, red down), as on Bitbo.'],
    [`מה זה: הרשת מתאימה את קושי הכרייה כל 2,016 בלוקים (כשבועיים) כדי לשמור על בלוק כל 10 דקות. החלון העליון מציג את הקושי, התחתון את השינוי בכל התאמה.

איך לקרוא: רצף של עליות אומר שכורים מוסיפים כוח חישוב ומשקיעים ברשת. ירידות חדות הופיעו אחרי קריסות מחיר או אירועים כמו האיסור בסין ב-2021. מחיר הביטקוין זמין במקרא.`,
    `What it is: the network adjusts mining difficulty every 2,016 blocks (about two weeks) to keep one block every 10 minutes. The top panel shows difficulty, the bottom one the change at each adjustment.

How to read it: a run of increases means miners keep adding hash power. Sharp drops followed price crashes or events like China's 2021 ban. The bitcoin price is available in the legend.`]);
  E('ndx', ['נאסד"ק בביטקוין', 'NASDAQ Priced in BTC'],
    ['מדד הנאסד"ק המורכב (COMP) מתומחר בביטקוין: כמה ביטקוין עולה "סל" הנאסד"ק.', 'The NASDAQ Composite priced in bitcoin: how many BTC one unit of the index costs.'],
    [`מה זה: ערך מדד הנאסד"ק המורכב חלקי מחיר הביטקוין, רק בימי מסחר, כמו ב-Bitbo. קו יורד אומר שביטקוין עולה מהר יותר מהנאסד"ק.

איך לקרוא: מאז 2011 הקו ירד בכמה סדרי גודל. תקופות שבהן הקו עולה הן תקופות שבהן ביטקוין חלש ממניות הטכנולוגיה. מחיר הנאסד"ק בדולרים זמין במקרא.`,
    `What it is: the NASDAQ Composite divided by the bitcoin price, on trading days only, as on Bitbo. A falling line means bitcoin is outpacing the Nasdaq.

How to read it: since 2011 the line has fallen by several orders of magnitude. Periods when it rises are periods of bitcoin weakness against tech stocks. The Nasdaq in dollars is in the legend.`]);

  // ===== Look Into Bitcoin set (2026-12-01) =====
  E('heat200', ['מפת חום של ממוצע 200 שבועות', '200 Week Moving Average Heatmap'],
    ['המחיר (נקודה לכל שבוע) צבוע לפי קצב העלייה החודשי של ממוצע 200 השבועות.', 'Price (one dot a week) coloured by the monthly rate of increase of the 200-week moving average.'],
    [`מה זה: גרף מוכר של Look Into Bitcoin. הקו הסגול הוא ממוצע 200 שבועות. כל נקודה היא מחיר של שבוע, והצבע הוא כמה אחוזים עלה הממוצע בחודש האחרון.

איך לקרוא: סגול וכחול = הממוצע עולה לאט, השוק רגוע או בתחתית. אדום וכתום = הממוצע עולה מהר, השוק חם. היסטורית המחיר כמעט לא שהה מתחת לקו הסגול, ונקודות אדומות הופיעו סביב שיאי מחזור.`,
    `What it is: a well-known Look Into Bitcoin chart. The purple line is the 200-week moving average. Each dot is a week's price, coloured by how much the average rose over the last month.

How to read it: purple and blue = the average is rising slowly, a calm market or a bottom. Red and orange = it is rising fast, a hot market. Price has rarely stayed below the purple line, and red dots appeared around cycle tops.`]);
  E('pitopbottom', ['Pi Cycle Top & Bottom', 'Pi Cycle Top & Bottom Indicator'],
    ['שני זוגות ה-Pi Cycle בגרף אחד: חציות של שיא (משולש אדום) ושל תחתית (משולש ירוק).', 'Both Pi Cycle pairs on one chart: top crosses (red triangles) and bottom crosses (green triangles).'],
    [`מה זה: שילוב של Pi Cycle Top (ממוצע 111 יום מול פעמיים ממוצע 350 יום) ו-Pi Cycle Bottom (ממוצע מעריכי 150 יום מול ממוצע 471 יום ×0.745), כמו ב-Look Into Bitcoin.

איך לקרוא: משולש אדום = חציית שיא (111 מעל 350×2). משולש ירוק = חציית תחתית (150EMA מתחת ל-471×0.745). שניהם תפסו היסטורית את קצוות המחזור בטווח של ימים עד שבועות.`,
    `What it is: Pi Cycle Top (111-day average vs 2× the 350-day average) and Pi Cycle Bottom (150-day EMA vs 471-day average ×0.745) together, as on Look Into Bitcoin.

How to read it: red triangle = top cross (111 above 350×2). Green triangle = bottom cross (150 EMA below 471×0.745). Both have historically caught the cycle extremes within days to weeks.`]);
  E('yearhl', ['שיאים ושפלים שנתיים', 'Bitcoin Yearly Highs & Lows'],
    ['מחיר הסגירה הגבוה והנמוך ביותר בכל שנה, עם המחיר.', 'The highest and the lowest daily close of each year, with the price.'],
    [`מה זה: לכל שנה מסומנים מחיר הסגירה הגבוה ביותר (משולש אדום) והנמוך ביותר (משולש ירוק). הקו המנוקד מחבר את השפלים השנתיים.

איך לקרוא: השפלים השנתיים של ביטקוין עלו כמעט בכל מחזור, מה שמראה את מגמת העלייה ארוכת הטווח. שנה שבה השפל נמוך מהשפל של השנה הקודמת היא בדרך כלל שנת שוק דובי.`,
    `What it is: for each year, the highest daily close (red triangle) and the lowest (green triangle). The dotted line connects the yearly lows.

How to read it: bitcoin's yearly lows have risen almost every cycle, showing the long-term uptrend. A year whose low is below the previous year's low is usually a bear-market year.`]);
  E('profdays', ['ימים רווחיים', 'Bitcoin Profitable Days'],
    ['איזה אחוז מכל הימים בהיסטוריה היה רווחי לקנות בהם ביטקוין, נכון לכל יום.', 'What share of all days in history it was profitable to have bought bitcoin, as of each day.'],
    [`מה זה: לכל יום מחשבים כמה אחוזים מכל הימים שלפניו נסגרו במחיר נמוך יותר. זה אחוז הימים שבהם קנייה הייתה מניבה רווח באותו יום.

איך לקרוא: ערך גבוה (מעל 95%) אומר שכמעט כל מי שקנה אי פעם ברווח, מצב שמאפיין שיאים. ירידה חדה בערך מאפיינת שווקים דוביים. המספר בפינה הוא הערך של היום.`,
    `What it is: for each day, the share of all earlier days that closed lower. That is the share of days on which buying would be in profit on that day.

How to read it: high values (above 95%) mean almost everyone who ever bought is in profit, typical of tops. Sharp falls mark bear markets. The number in the corner is today's value.`]);
  E('gliq', ['נזילות גלובלית (M2 עולמי)', 'Global Liquidity (Global M2)'],
    ['סך היצע הכסף M2 של ארה"ב, גוש האירו, סין, יפן ובריטניה בדולרים, מול מחיר הביטקוין.', 'Combined M2 money supply of the US, euro area, China, Japan and the UK in dollars, against the bitcoin price.'],
    [`מה זה: מדד הנזילות העולמי שבו משתמש Look Into Bitcoin. מחברים את היצע הכסף הרחב של חמש הכלכלות הגדולות, מומר לדולרים לפי שער החליפין של כל חודש. כל רכיב זמין במקרא.

מקורות: FRED (Fed סנט לואיס) לארה"ב, ונתוני OECD ושערי חליפין דרך FRED לשאר המדינות. הנתונים חודשיים ומתפרסמים באיחור, ולכן החודשים האחרונים ממשיכים את הערך האחרון הידוע.

איך לקרוא: הרחבה של הנזילות העולמית ליוותה היסטורית שווקים שוריים בביטקוין, לעתים בפיגור של כמה חודשים.`,
    `What it is: the global liquidity measure Look Into Bitcoin uses. Broad money of the five largest economies is added up, converted to dollars at each month's exchange rate. Each component is in the legend.

Sources: FRED (St. Louis Fed) for the US, and OECD data and FX rates through FRED for the others. The data is monthly and published with a lag, so recent months carry the last known value.

How to read it: expanding global liquidity has historically accompanied bitcoin bull markets, sometimes with a lag of a few months.`]);
  E('blocksday', ['בלוקים ביום', 'Bitcoin Blocks Mined'],
    ['כמה בלוקים נמצאו בכל יום. היעד הוא 144 (בלוק כל 10 דקות).', 'How many blocks were found each day. The target is 144 (one every 10 minutes).'],
    [`מה זה: מספר הבלוקים ביום מחושב מכמות המטבעות החדשים ביום חלקי תגמול הבלוק של אותה תקופה. הקו הכהה הוא ממוצע 30 יום, והמנוקד הוא היעד של 144.

איך לקרוא: מעל 144 = כוח החישוב עלה מאז התאמת הקושי האחרונה. מתחת = ירד. הקושי מתעדכן כל 2,016 בלוקים ומחזיר את הקצב ליעד.`,
    `What it is: blocks per day, computed as the new coins of each day divided by that period's block subsidy. The dark line is a 30-day average, the dotted line the 144 target.

How to read it: above 144 = hash rate rose since the last difficulty adjustment. Below = it fell. Difficulty adjusts every 2,016 blocks and brings the pace back to target.`]);
  E('hpvol', ['תנודתיות Hash Price', 'Bitcoin Hash Price Volatility'],
    ['התנודתיות השנתית (30 יום) של ההכנסה לכורים לכל יחידת כוח חישוב.', 'The 30-day annualised volatility of miner revenue per unit of hash power.'],
    [`מה זה: Hash price היא ההכנסה היומית של כורים לכל PH/s. הגרף מציג את סטיית התקן של השינויים היומיים בה ב-30 הימים האחרונים, בערך שנתי. ה-Hash price עצמו זמין במקרא.

איך לקרוא: תנודתיות גבוהה = הכנסות הכורים לא יציבות, בדרך כלל בזמן תנודות חדות במחיר או אחרי האלווינג.`,
    `What it is: hash price is miners' daily revenue per PH/s. The chart shows the standard deviation of its daily changes over the last 30 days, annualised. Hash price itself is in the legend.

How to read it: high volatility = unstable miner revenue, usually during sharp price moves or after a halving.`]);
  E('adrbal', ['כתובות עם יתרה', 'Addresses with Non-Zero Balance'],
    ['מספר כתובות הביטקוין שיש בהן יתרה כלשהי, מול המחיר.', 'The number of bitcoin addresses holding any balance, against the price.'],
    [`מה זה: כמה כתובות ברשת מחזיקות יתרה גדולה מאפס. מדד גס לאימוץ. אדם אחד יכול להחזיק כתובות רבות, והבורסות מחזיקות מיליוני משתמשים בכתובות מעטות.

מקור: CoinMetrics (הגרסה החינמית), מתעדכן אוטומטית.`,
    `What it is: how many addresses hold a balance above zero. A rough adoption measure: one person can hold many addresses, and exchanges hold millions of users in few addresses.

Source: CoinMetrics (community tier), updated automatically.`]);

  // ===== Glassnode-style set (2026-12-01) =====
  E('exbal', ['יתרה בבורסות', 'Exchange Balance'],
    ['כמה ביטקוין מוחזקים בכתובות של בורסות, מול המחיר.', 'How much bitcoin sits in exchange addresses, against the price.'],
    [`מה זה: סך הביטקוין בארנקים המזוהים של בורסות מרכזיות. ב-Glassnode זה מדד בתשלום; כאן הנתון מגיע מ-CoinMetrics (הגרסה החינמית), ולכן הערכים עשויים להיות שונים מעט, כי כל ספק מזהה ארנקי בורסות אחרת.

איך לקרוא: ירידה ביתרה = מטבעות יוצאים לארנקים פרטיים, לרוב סימן להחזקה ארוכת טווח ולמחסור בהיצע למכירה. עלייה = מטבעות נכנסים לבורסות, לעתים קרובות לפני מכירה.`,
    `What it is: the total bitcoin in identified wallets of major exchanges. On Glassnode this is a paid metric; here the data comes from CoinMetrics (community tier), so values can differ somewhat because each provider identifies exchange wallets differently.

How to read it: a falling balance = coins leaving to private wallets, usually a sign of long-term holding and less supply for sale. Rising = coins moving to exchanges, often before selling.`]);
  E('mcapthermo', ['שווי שוק / Thermocap', 'Market Cap to Thermocap Ratio'],
    ['שווי השוק חלקי סך ההכנסות המצטברות של הכורים (Thermocap).', 'Market cap divided by miners\' cumulative revenue (Thermocap).'],
    [`מה זה: היחס של Glassnode בין שווי השוק של ביטקוין ל-Thermocap, כל מה שהכורים הרוויחו אי פעם. מראה כמה השוק משלם מעבר ל"עלות האבטחה" ההיסטורית.

איך לקרוא: ערכים נמוכים (מתחת ל-6 בערך) הופיעו בתחתיות, ערכים גבוהים מאוד בשיאים. השיאים נמוכים יותר בכל מחזור.`,
    `What it is: Glassnode's ratio of bitcoin's market cap to Thermocap, everything miners have ever earned. It shows how much the market pays above the historical "security spend".

How to read it: low values (below about 6) appeared at bottoms, very high values at tops. Tops get lower each cycle.`]);
  E('cbprem', ['Coinbase Premium · פרמיית קוינבייס', 'Coinbase Premium'],
    ['ההפרש באחוזים בין מחיר הביטקוין ב-Coinbase (קונים אמריקאים ומוסדיים, בדולר) לבין המחיר ב-Binance (שוק גלובלי, ב-USDT). חיובי = האמריקאים קונים, שלילי = מוכרים.', 'The % gap between the bitcoin price on Coinbase (US and institutional buyers, in USD) and on Binance (global market, in USDT). Positive = Americans are buying, negative = selling.'],
    [`מה זה: Coinbase היא הבורסה של המשקיעים האמריקאים, ושם קונות גם קרנות ה-ETF. Binance משקפת את השוק הגלובלי. כשהמחיר ב-Coinbase גבוה מהמחיר ב-Binance, יש ביקוש אמריקאי חזק שמושך את המחיר למעלה.

איך מחשבים: מחיר הסגירה של כל שעה (או יום) ב-Coinbase BTC-USD, חלקי מחיר הסגירה באותה שעה ב-Binance BTCUSDT, פחות 1. הנתונים נמשכים חי מהבורסות, והגרף נבנה על ידינו.

איך לקרוא: עמודות ירוקות לאורך זמן (פרמיה חיובית) הופיעו לרוב בעליות חזקות, בעיקר בשעות המסחר בארה"ב. עמודות אדומות (פרמיה שלילית) מראות לחץ מכירה של אמריקאים ומוסדיים. סטייה של פחות מ-0.05% היא רעש.

מגבלות: USDT לא תמיד שווה בדיוק דולר אחד, כך שחלק קטן מההפרש הוא שער ה-USDT. הנתון מראה כוונה של צד אחד בשוק, לא כיוון מובטח.`,
    `What it is: Coinbase is where US investors trade, and where the ETFs buy. Binance reflects the global market. When Coinbase trades above Binance, strong US demand is pulling the price up.

How it is calculated: the hourly (or daily) close on Coinbase BTC-USD divided by the same close on Binance BTCUSDT, minus 1. Data is pulled live from the exchanges; the chart is built by us.

How to read it: lasting green bars (positive premium) usually came with strong rallies, mostly in US trading hours. Red bars (negative premium) show US and institutional selling. Gaps under 0.05% are noise.

Limits: USDT is not always worth exactly one dollar, so a small part of the gap is the USDT rate. It shows one side's intent, not a guaranteed direction.`]);

  E('leverage', ['מינוף בשוק · יחס מינוף ועומס לונג/שורט', 'Market leverage · leverage ratio and long/short crowding'],
    ['כמה מינוף יש בשוק ביחס לביטקוין בבורסות, Open Interest ב-Binance, Bybit ו-OKX, ולאיזה צד נוטים הסוחרים הממונפים (לונג או שורט).', 'How much leverage there is relative to the bitcoin on exchanges, open interest on Binance, Bybit and OKX, and which side leveraged traders lean to (long or short).'],
    [`מה זה: שלושה מדדים שעונים על השאלה "כמה מסוכן המינוף עכשיו".

יחס מינוף (הגרף העליון): סך החוזים הפתוחים (Open Interest) בשלוש הבורסות, חלקי כמות הביטקוין שיושבת בבורסות (CoinMetrics). כמו ה-Estimated Leverage Ratio של CryptoQuant. ערך גבוה לעומת 90 הימים האחרונים = הרבה הימורים ממונפים על כל מטבע, ולכן מספיקה תנועה קטנה כדי לגרום לגל חיסולים ולתנועה חדה. הוא לא אומר לאיזה כיוון.

Open Interest (הגרף השני): כמה ביטקוין פתוח בחוזים בכל בורסה. עלייה יחד עם המחיר = כסף חדש נכנס ללונגים. עלייה כשהמחיר יורד = נכנסים שורטים. ירידה = פוזיציות נסגרות.

עומס לונג/שורט (שני הגרפים התחתונים והמחוג בכרטיס): משלב את ה-Funding (כמה הלונגים משלמים לשורטים), את יחס החשבונות ב-Binance ואת יחס הסוחרים הגדולים, כל אחד ביחס לרגיל שלו בחודש האחרון. "עומס לונגים" = כולם בלונג, והשוק נוטה לנקות את הצד העמוס בירידה חדה. "עומס שורטים" = סיכוי לזינוק (סחיטת שורטים).

מגבלות: Binance נותנת היסטוריה של 30 יום ו-OKX לא מאפשרת למשוך היסטוריה מהדפדפן, ולכן החלק הישן שלהן מוערך לפי Bybit. הגרף נבנה על ידינו מנתונים חיים של הבורסות.`,
    `What it is: three measures that answer "how dangerous is leverage right now".

Leverage ratio (top panel): total open interest on the three exchanges divided by the bitcoin held on exchanges (CoinMetrics), like CryptoQuant's Estimated Leverage Ratio. High versus the last 90 days = lots of leveraged bets per coin, so a small move can trigger a wave of liquidations and a sharp move. It does not say which way.

Open interest (second panel): how much bitcoin is open in futures on each exchange. Rising with price = new money into longs. Rising while price falls = shorts entering. Falling = positions closing.

Long/short crowding (bottom panels and the card's needle): combines funding (what longs pay shorts), the Binance account ratio and the top-trader ratio, each against its own last month. "Crowded longs" = everyone is long and the market tends to flush the crowded side with a sharp drop. "Crowded shorts" = squeeze risk upward.

Limits: Binance gives 30 days of history and OKX history cannot be pulled from the browser, so their older part is estimated from Bybit. Built by us from live exchange data.`]);

  E('efloor', ['רצפת עלות החשמל (Electric Floor Cost)', 'Electric Floor Cost'],
    ['כמה עולה לכורים בחשמל בלבד לייצר ביטקוין אחד, מול המחיר. מתחת לקו הכחול הכרייה מפסידה כסף.', 'What it costs miners in electricity alone to produce one bitcoin, against the price. Below the blue line mining loses money.'],
    [`מה זה: הערכה של עלות החשמל שהכורים משלמים כדי לייצר ביטקוין אחד. בלי מכונות, בלי שכירות ובלי משכורות: רק חשמל. לכן זו "רצפה": מתחת לה רוב הכורים מוציאים על חשמל יותר ממה שהם מרוויחים.

איך מחשבים: קושי הכרייה (ממוצע 7 ימים) × 2³² נותן כמה חישובים צריך בממוצע לבלוק. כופלים ביעילות המכונות (ג'אול לכל טרה-האש, J/TH) ובמחיר החשמל ($0.05 לקוט"ש), ומחלקים בתגמול הבלוק (היום 3.125 BTC). עמלות לא נכללות. היעילות לאורך השנים עוקבת אחרי דורות המכונות (CPU ו-GPU, ואחריהם ASIC: S9, S17, S19, S21), והיום היא 21.55 J/TH.

הפסים: הפס התחתון מחושב עם חשמל זול ($0.02) והעליון עם חשמל יקר ($0.15). כל כורה נמצא איפשהו ביניהם.

איך לקרוא: המחיר כמעט תמיד מעל הקו הכחול. הוא ירד מתחתיו רק בתחתיות עמוקות (2015, סוף 2018, 2022): כורים חלשים נסגרים, מוכרים פחות, ולחץ המכירה נגמר. ככל שהמחיר קרוב יותר לקו, כך האזור זול יותר היסטורית. כל האלווינג חותך את התגמול בחצי, ולכן הקו קופץ פי 2 בבת אחת (הקווים המקווקווים).

עלות מותאמת: מעל הגרף אפשר להזין J/TH ומחיר חשמל משלך (למשל של המכונה שלך) ולקבל קו נוסף.

מגבלות: היעילות ומחיר החשמל הם ממוצעים משוערים, והעלות האמיתית שונה מכורה לכורה. זה אזור, לא מספר מדויק. החישוב שלנו, לפי השיטה ש-Bitbo פרסמו (charts.bitbo.io/electric-floor), ומכויל מול הגרף שלהם (הפרש של כ-1–2%).`,
    `What it is: an estimate of the electricity miners pay to produce one bitcoin. No machines, no rent, no salaries: power only. That is why it is a "floor": below it most miners spend more on power than they earn.

How it is calculated: mining difficulty (7-day average) × 2³² gives the average number of hashes per block. Multiply by machine efficiency (joules per terahash, J/TH) and the power price ($0.05/kWh), and divide by the block subsidy (3.125 BTC today). Fees are excluded. Efficiency over the years follows the machine generations (CPU and GPU, then ASICs: S9, S17, S19, S21) and is 21.55 J/TH today.

The bands: the lower band uses cheap power ($0.02) and the upper band expensive power ($0.15). Every miner sits somewhere in between.

How to read it: price is almost always above the blue line. It fell below only at deep bottoms (2015, late 2018, 2022): weak miners shut down, sell less, and the selling pressure ends. The closer price is to the line, the cheaper the zone historically. Every halving cuts the subsidy in half, so the line jumps 2× at once (the dotted lines).

Custom cost: above the chart you can enter your own J/TH and power price (for example your own machine's) to get an extra line.

Limits: efficiency and power price are estimated averages, and the real cost differs between miners. It is a zone, not an exact number. Calculated by us with the method Bitbo published (charts.bitbo.io/electric-floor) and calibrated against their chart (about 1–2% apart).`]);

  E('risk', ['סיכון מסכם (0–1) · המדד הראשי', 'Summary Risk (0–1) · the main measure'],
    ['ציון אחד בין 0 ל-1 שאומר איפה ביטקוין נמצא במחזור: 0 = זול היסטורית, 1 = יקר היסטורית. המחיר בגרף צבוע לפי הציון.', 'One score from 0 to 1 that says where bitcoin is in its cycle: 0 = historically cheap, 1 = historically expensive. The price is coloured by the score.'],
    [`מה זה: המדד המרכזי של Into The Cryptoverse (בן קאוון) הוא "Risk Metric": מספר בין 0 ל-1 שמסכם אם המחיר זול או יקר ביחס להיסטוריה שלו. בנינו גרסה משלנו, כי הנוסחה שלו לא פורסמה. אצלנו הסיכון המסכם הוא הממוצע של שני חלקים: סיכון מחיר (כמה המחיר רחוק מהקו ההוגן ארוך הטווח וכמה הוא מתוח) וסיכון און-צ'יין (כמה רווח לא ממומש יש למחזיקים).

איך קוראים: כחול-ירוק (0–0.4) = אזור זול, בו נבנו רוב התחתיות. צהוב (0.4–0.6) = אמצע. כתום-אדום (0.6–1) = אזור יקר, בו נבנו כל שיאי המחזורים. הקווים המקווקווים מסמנים 0.2, 0.4, 0.6 ו-0.8.

מה זה אומר בזמן אמת: בתיבה שמעל הגרף מופיעים הערך של היום, לאן הוא זז בשבוע, בחודש ובשנה, ומה קרה היסטורית למחיר אחרי ימים באותו תחום (חציון אחרי 90 יום ואחרי שנה, אחוז הפעמים שהמחיר עלה, והמקרה הרע).

איך משתמשים (הדרך של קאוון): קונים בהדרגה כשהסיכון נמוך (DCA גדל ככל שהסיכון יורד), ומממשים בהדרגה כשהוא גבוה. לא מחכים לנקודה המדויקת.

מגבלות: הקווים מותאמים לכל ההיסטוריה, אז הערכים הישנים הם תיאור של העבר, לא אות שהיה ידוע בזמן אמת. המודל יכול להישבר אם המחזורים ישתנו. זה לא ייעוץ השקעות.`,
     `What it is: the flagship of Into The Cryptoverse (Benjamin Cowen) is the "Risk Metric": a number from 0 to 1 that says whether price is cheap or expensive versus its own history. We built our own version, because his formula is not public. Ours is the average of two parts: price risk (how far price is from the long-term fair value and how stretched it is) and on-chain risk (how much unrealised profit holders have).

How to read it: blue-green (0–0.4) = cheap zone, where most bottoms formed. Yellow (0.4–0.6) = middle. Orange-red (0.6–1) = expensive zone, where every cycle top formed. Dotted lines mark 0.2, 0.4, 0.6 and 0.8.

What it says live: the box above the chart shows today's value, how it moved over a week, a month and a year, and what price did historically after days in the same band (median after 90 days and after a year, how often it rose, and the bad case).

How to use it (Cowen's way): buy gradually when risk is low (bigger DCA the lower it is) and take profit gradually when it is high. Don't wait for the exact point.

Limits: the lines are fitted to the whole history, so old values describe the past, not a signal that was known at the time. The model can break if cycles change. Not investment advice.`]);
  E('riskprice', ['סיכון מחיר (0–1)', 'Price Risk (0–1)'],
    ['החלק של המחיר במודל הסיכון: איפה המחיר בין רצועות הרגרסיה הלוגריתמית (עם תשואות פוחתות) וכמה הוא מתוח מעל ממוצע 200 יום.', 'The price part of the risk model: where price sits between the log-regression bands (with diminishing returns) and how stretched it is above the 200-day average.'],
    [`מה זה: סיכון שמבוסס רק על המחיר. 65% ממנו הוא המיקום של המחיר בין "רצפה" ל"תקרה" של הרגרסיה הלוגריתמית, ו-35% הוא כמה המחיר מתוח מעל ממוצע 200 יום (באחוזון מתוך כל ההיסטוריה עד אותו יום).

תשואות פוחתות: את התקרה והרצפה אנחנו מותחים דרך השיא והשפל של כל מחזור האלווינג שהסתיים. כל מחזור עלה פחות מהקודם, ולכן התקרה יורדת עם הזמן: כדי להגיע לסיכון גבוה, היום צריך עלייה קטנה יותר ממה שהיה צריך ב-2013.

איך קוראים: הקו הסגול הוא הסיכון (ציר ימין). המחיר צבוע לפי הסיכון. בלחיצה במקרא אפשר להציג את שני הרכיבים (מקווקווים).

מה זה אומר בזמן אמת: בתיבה למעלה מופיע הערך היום, התנועה שלו, ומה קרה היסטורית אחרי ימים באותו תחום של סיכון מחיר.

מגבלות: מבוסס על מחיר בלבד, בלי און-צ'יין ובלי סנטימנט. מותאם לכל ההיסטוריה.`,
     `What it is: risk based on price alone. 65% is where price sits between the "floor" and the "ceiling" of the logarithmic regression, and 35% is how stretched price is above the 200-day average (as a percentile of all history up to that day).

Diminishing returns: the ceiling and floor are drawn through the top and bottom of every completed halving cycle. Each cycle rose less than the one before, so the ceiling falls over time: reaching high risk today takes a smaller rally than it did in 2013.

How to read it: the purple line is the risk (right axis). Price is coloured by risk. Click the legend to show the two components (dotted).

What it says live: the box above shows today's value, its movement, and what happened after days in the same price-risk band.

Limits: price only, no on-chain or sentiment. Fitted to the whole history.`]);
  E('riskonchain', ['סיכון און-צ\'יין (0–1)', 'On-chain Risk (0–1)'],
    ['החלק של הבלוקצ\'יין במודל: כמה רווח לא ממומש יש בשוק (MVRV) וכמה שווי השוק גבוה ביחס לכל מה שהכורים הרוויחו אי פעם (Thermocap).', 'The blockchain part of the model: how much unrealised profit is in the market (MVRV) and how high market cap is versus everything miners ever earned (Thermocap).'],
    [`מה זה: אצל Into The Cryptoverse יש "סיכון און-צ'יין" שמשלב כמה מדדים מהבלוקצ'יין, כל אחד מנורמל ל-0 עד 1 (לפי תיאור הסרטון שלהם, הנתונים מ-Coin Metrics, כמו אצלנו). אצלנו יש שני רכיבים:
1. MVRV: שווי השוק חלקי השווי הממומש (המחיר הממוצע שבו כל מטבע זז בפעם האחרונה). גבוה = למחזיקים יש רווח גדול שעלול להימכר.
2. שווי שוק / Thermocap: שווי השוק חלקי סך כל הכנסות הכורים מאז 2009. גבוה = המחיר רחוק מאוד מהעלות שהושקעה באבטחת הרשת.

כל רכיב מנורמל בין רצפה ותקרה שיורדות ממחזור למחזור (תשואות פוחתות), והסיכון הוא הממוצע.

איך קוראים: הקו הכחול הוא הסיכון (ציר ימין). אפשר להציג את שני הרכיבים מהמקרא.

מה זה אומר בזמן אמת: התיבה למעלה מראה את הערך, את שני הרכיבים היום ואת התנועה. כשהאון-צ'יין גבוה מהמחיר, הרווח הלא ממומש גדול ביחס למחיר, וזה סימן מוקדם לשיא.

מגבלות: מדד MVRV מושפע ממטבעות אבודים ומ-ETF. אין לנו את כל רכיבי האון-צ'יין של ITC (למשל HODL Waves, שממתין לנתוני BigQuery).`,
     `What it is: Into The Cryptoverse has an "on-chain risk" that combines several blockchain metrics, each scaled 0 to 1 (their video says the data is from Coin Metrics, like ours). Ours has two parts:
1. MVRV: market cap divided by realised cap (the average price at which each coin last moved). High = holders sit on large profits that may be sold.
2. Market cap / Thermocap: market cap divided by all miner revenue since 2009. High = price is far above what was spent securing the network.

Each part is scaled between a floor and a ceiling that fall from cycle to cycle (diminishing returns), and the risk is their average.

How to read it: the blue line is the risk (right axis). Show the two components from the legend.

What it says live: the box above shows the value, both components today, and the movement. When on-chain is above price risk, unrealised profit is large for the price, an early sign of a top.

Limits: MVRV is affected by lost coins and ETFs. We don't have all of ITC's on-chain parts (e.g. HODL Waves, waiting for BigQuery data).`]);
  E('riskbands', ['זמן בכל תחום סיכון ומה קרה אחרי', 'Time in Risk Bands and What Came Next'],
    ['כמה זמן ביטקוין בילה בכל תחום של הסיכון המסכם, ומה המחיר עשה 90 יום ושנה אחרי ימים בכל תחום.', 'How long bitcoin spent in each summary-risk band, and what price did 90 days and a year after days in each band.'],
    [`מה זה: אצל ITC יש "Time in Risk Bands". הרחבנו אותו כדי שיענה על השאלה המעשית: "אם הסיכון היום X, מה קרה בעבר מכאן?"

איך קוראים:
• העמודות: אחוז הימים מאז 2010 שבהם הסיכון היה בכל תחום (0–0.1, 0.1–0.2 וכו'). העמודה הכהה היא התחום של היום.
• הקו הירוק: חציון התשואה שנה אחרי יום בתחום הזה.
• הקו הכחול המקווקו: חציון התשואה אחרי 90 יום.
• הקו האדום: המקרה הרע (10% מהמקרים היו גרועים ממנו).

מה זה אומר בזמן אמת: התיבה למעלה כותבת במילים את הנתונים של התחום הנוכחי.

מגבלות: מעט מחזורים (ארבעה), אז הסטטיסטיקה של התחומים הגבוהים נשענת על מעט ימים. ימים צמודים זה לזה אינם מקרים בלתי תלויים. עבר אינו מבטיח עתיד.`,
     `What it is: ITC has "Time in Risk Bands". We extended it to answer the practical question: "if risk is X today, what happened from here in the past?"

How to read it:
• Bars: share of days since 2010 with risk in each band (0–0.1, 0.1–0.2, etc.). The dark bar is today's band.
• Green line: median return one year after a day in that band.
• Dotted blue line: median return after 90 days.
• Red line: the bad case (10% of cases were worse).

What it says live: the box above spells out the numbers of today's band.

Limits: few cycles (four), so the high bands rest on few days. Neighbouring days are not independent cases. The past does not guarantee the future.`]);
  E('logreg', ['רגרסיה לוגריתמית ורצועות שווי הוגן', 'Logarithmic Regression and Fair-Value Bands'],
    ['קו "שווי הוגן" ארוך טווח של ביטקוין, עם תקרה ורצפה שמתקרבות זו לזו כי כל מחזור מביא תשואה קטנה יותר. כולל המשך צפוי לשנה.', 'Bitcoin\'s long-term "fair value" line, with a ceiling and floor that converge because each cycle returns less. Includes a one-year projection.'],
    [`מה זה: הכלי הכי מזוהה עם בן קאוון. מעבירים קו ישר דרך כל ההיסטוריה כששני הצירים לוגריתמיים (לוג המחיר מול לוג הזמן מאז 2009). זה הקו השחור, "השווי ההוגן". ביטקוין חוצה אותו שוב ושוב: מעליו בשווקים שוריים, מתחתיו בדוביים.

הרצועות: התקרה האדומה עוברת דרך שיאי המחזורים, והרצפה הכחולה דרך השפלים. מכיוון שכל שיא היה נמוך יותר יחסית לקו, התקרה יורדת לעבר הקו (תשואות פוחתות). הקווים הכתום והירוק המקווקווים הם רמות סיכון 0.8 ו-0.2 במחיר.

ההמשך המנוקד: לאן הקווים צפויים להגיע בשנה הקרובה, אם המודל ימשיך להחזיק.

מה זה אומר בזמן אמת: בתיבה למעלה מופיעים המחיר מול השווי ההוגן (באחוזים), טווח המחירים של סיכון 0.2–0.8 היום, ואיפה יהיה הקו ההוגן בעוד שנה.

מגבלות: ההתאמה לכל ההיסטוריה משנה מעט את הקווים כשנוספים נתונים. שלושה-ארבעה מחזורים זה מעט נקודות. אין הבטחה שהמחזור הבא יכבד את הרצועות.`,
     `What it is: the tool most associated with Benjamin Cowen. A straight line is fitted through all history with both axes logarithmic (log price vs log time since 2009). That's the black "fair value" line. Bitcoin crosses it again and again: above in bull markets, below in bear markets.

The bands: the red ceiling runs through the cycle tops and the blue floor through the bottoms. Each top was lower relative to the line, so the ceiling falls towards it (diminishing returns). The dashed orange and green lines are risk levels 0.8 and 0.2 in price.

The dotted continuation: where the lines are expected to be over the next year if the model holds.

What it says live: the box above shows price versus fair value (in %), today's price range for risk 0.2–0.8, and where fair value will be in a year.

Limits: refitting to new data moves the lines slightly. Three or four cycles are few points. There is no guarantee the next cycle respects the bands.`]);
  E('stbr', ['סיכון בועה קצר טווח (מחיר / ממוצע 20 שבועות)', 'Short-term Bubble Risk (Price / 20-week SMA)'],
    ['כמה המחיר רחוק מהממוצע של 20 השבועות האחרונים. מעל פי 2 זה קרה רק בשיאי בועות; מתחת ל-1 זה מומנטום שלילי.', 'How far price is from its 20-week average. Above 2x it only happened at bubble peaks; below 1 is negative momentum.'],
    [`מה זה: אצל ITC זה "Short Term Bubble Risk". המחיר חלקי הממוצע הפשוט של 20 שבועות (140 יום). הממוצע הזה הוא חלק מ"רצועת התמיכה של שוק שורי".

איך קוראים (ציר שמאל, לוגריתמי):
• מעל 2: המחיר כפול מהממוצע. קרה רק בשיאי 2011, 2013, 2017 ו-2021, ותמיד הגיע אחריו תיקון חד.
• 1.5–2: מתיחה גבוהה, עלייה מהירה מדי לטווח הקצר.
• 1–1.5: מגמה עולה בריאה.
• סביב 1: המחיר צמוד לממוצע. בשוק שורי זו תמיכה, בדובי התנגדות.
• מתחת ל-1: מומנטום שלילי, אופייני לתיקונים ולשווקים דוביים.

מה זה אומר בזמן אמת: בתיבה למעלה מופיעים היחס היום ומה הוא אומר.

מגבלות: מדד לטווח קצר. הוא לא אומר איפה אנחנו במחזור הגדול; לשם כך יש את הסיכון המסכם.`,
     `What it is: ITC calls it "Short Term Bubble Risk". Price divided by the 20-week simple average (140 days). That average is part of the Bull Market Support Band.

How to read it (left axis, log):
• Above 2: price is double the average. Only at the 2011, 2013, 2017 and 2021 peaks, always followed by a sharp correction.
• 1.5–2: high stretch, too fast for the short term.
• 1–1.5: a healthy uptrend.
• Around 1: price hugs the average. Support in bull markets, resistance in bear markets.
• Below 1: negative momentum, typical of corrections and bear markets.

What it says live: the box above shows today's ratio and its meaning.

Limits: a short-term gauge. It doesn't say where we are in the big cycle; the summary risk does.`]);
  E('risktable', ['טבלת סיכון לכל הנכסים', 'Risk Table for All Assets'],
    ['ציון סיכון 0–1 לביטקוין, 17 מטבעות, מדדי מניות, הדולר, מתכות ומניות, עם השינוי בחודש וב-3 חודשים וציון ביטחון.', 'A 0–1 risk score for bitcoin, 17 coins, stock indices, the dollar, metals and stocks, with the change over 1 and 3 months and a confidence score.'],
    [`מה זה: הלוח המרכזי של Into The Cryptoverse הוא טבלת סיכון לעשרות נכסים, עם "ציון ביטחון" ליד כל אחד. בנינו טבלה דומה.

איך מחושב:
• ביטקוין: המודל המלא (סיכון מחיר + סיכון און-צ'יין).
• שאר הנכסים: מודל כללי, כי אין להם מחזורי האלווינג: 50% מיקום המחיר בין השפל לשיא של 4 השנים האחרונות, ו-50% כמה הוא מתוח מעל ממוצע 200 יום (באחוזון מכל ההיסטוריה).
• ציון ביטחון 1–9: עולה עם מספר שנות הנתונים. ל-ITC יש גם רכיב של שיקול דעת; אצלנו זה רק אורך ההיסטוריה.

איך קוראים: הצבע לפי התחום (כחול נמוך מאוד, ירוק נמוך, צהוב בינוני, כתום גבוה, אדום גבוה מאוד). חץ אדום = הסיכון עלה בחודש האחרון, ירוק = ירד. הגרף הקטן = הסיכון בשנה האחרונה.

מקורות: מטבעות מ-Coin Metrics (או Binance כשאין), מדדים, מתכות ומניות מ-Yahoo Finance. מתעדכן כל 15 דקות.

מגבלות: נכס עם מעט שנים מקבל ציון פחות אמין. המודל הכללי לא מכיר את המאפיינים המיוחדים של כל נכס.`,
     `What it is: Into The Cryptoverse's main board is a risk table for dozens of assets, with a "confidence" next to each. We built a similar table.

How it's computed:
• Bitcoin: the full model (price risk + on-chain risk).
• Other assets: a generic model, since they have no halving cycles: 50% price position between the 4-year low and high, 50% stretch above the 200-day average (percentile of all history).
• Confidence 1–9: grows with years of data. ITC also adds judgement; ours is history length only.

How to read it: colour by band (blue very low, green low, yellow medium, orange high, red very high). A red arrow = risk rose over the last month, green = fell. The small chart = risk over the last year.

Sources: coins from Coin Metrics (or Binance), indices, metals and stocks from Yahoo Finance. Updated every 15 minutes.

Limits: an asset with few years gets a less reliable score. The generic model doesn't know each asset's quirks.`]);
  // ----- macro indicators (2026-12-02): every chart has a live "what it says now" box above it -----
  const MXL = ['\n\nמה זה אומר בזמן אמת: בתיבה שמעל הגרף מופיעים הנתון האחרון ותאריכו, השינוי ב-3 חודשים ובשנה, המצב, האם זה רוח גבית או נגדית לביטקוין ולמה, ומה לחפש בהמשך. אזורים אפורים בגרף = מיתונים בארה"ב.',
    '\n\nWhat it says live: the box above the chart shows the latest value and its date, the change over 3 months and a year, the state, whether it is a tailwind or headwind for bitcoin and why, and what to watch next. Grey areas = US recessions.'];
  const MXE = (id, t, d, he, en) => E(id, t, d, macroX(he + MXL[0], en + MXL[1]));
  MXE('macroboard', ['לוח מאקרו: כל האינדיקטורים במבט אחד', 'Macro board: all indicators at a glance'],
    ['18 אינדיקטורים כלכליים של ארה"ב בטבלה אחת: מה המצב, ואם הם תומכים או מכבידים על נכסי סיכון כמו ביטקוין.', '18 US economic indicators in one table: their state, and whether they support or weigh on risk assets like bitcoin.'],
    `מה זה: מבט על כל הכלכלה בבת אחת, כמו לוח המאקרו של Into The Cryptoverse. שש קבוצות: שוק העבודה, אינפלציה, ריבית ועקום, נזילות ואשראי, צמיחה ואמון, דיור וצרכנות.

איך קוראים: כל שורה מקבלת מצב (צבע) ואיתות לביטקוין: ▲ תומך, ● ניטרלי, ▼ מכביד. הציון = מספר התומכים פחות המכבידים. +3 ומעלה = רוח גבית; ‎-3 ומטה = רוח נגדית; באמצע = מעורב. לחיצה על שורה פותחת את הגרף שלה.

למה זה חשוב: ביטקוין הוא נכס סיכון שרגיש לנזילות ולריבית. מאקרו רע יכול לדחות עליות גם כשהמודלים של ביטקוין זולים (2022), ומאקרו טוב מאיץ אותן (2020–2021).

מגבלות: הכללים פשוטים ושקופים, לא מודל חיזוי. נתונים כלכליים מתפרסמים באיחור ולפעמים מתוקנים.`,
    `What it is: a view of the whole economy at once, like Into The Cryptoverse's macro board. Six groups: jobs, inflation, rates and curve, liquidity and credit, growth and confidence, housing and consumer.

How to read it: each row gets a state (colour) and a signal for bitcoin: ▲ supportive, ● neutral, ▼ weighing. Score = supportive minus weighing. +3 or more = tailwind; -3 or less = headwind; in between = mixed. Click a row to open its chart.

Why it matters: bitcoin is a risk asset sensitive to liquidity and rates. Bad macro can delay rallies even when bitcoin models look cheap (2022); good macro speeds them up (2020–2021).

Limits: the rules are simple and transparent, not a forecasting model. Economic data is published late and is sometimes revised.`);
  MXE('mxunrate', ['שיעור האבטלה בארה"ב', 'US Unemployment Rate'], ['אחוז המובטלים מכוח העבודה, מול מחיר הביטקוין.', 'The share of the labour force without a job, against the bitcoin price.'],
    `מה זה: אחוז האנשים שמחפשים עבודה ולא מוצאים. מתפרסם ביום שישי הראשון של כל חודש.

איך קוראים: הרמה פחות חשובה מהכיוון. עלייה מהירה (חצי אחוז ויותר בשנה) הופיעה כמעט תמיד לפני מיתון או בתוכו.

למה זה חשוב לביטקוין: מיתון מוריד את תיאבון הסיכון, ובשלב הראשון ביטקוין נוטה לרדת יחד עם המניות. רק אחר כך הורדות הריבית מוסיפות נזילות.

מגבלות: נתון מאוחר יחסית. שוק העבודה מגיב אחרון.`,
    `What it is: the share of people looking for work who can't find it. Published on the first Friday of each month.

How to read it: direction matters more than level. A fast rise (0.5 pp or more in a year) almost always came before or during a recession.

Why it matters for bitcoin: recessions cut risk appetite, and at first bitcoin tends to fall with stocks. Only later do rate cuts add liquidity.

Limits: a lagging number. The labour market reacts last.`);
  MXE('mxsahm', ['חוק סאם: אזהרת מיתון', 'Sahm Rule Recession Indicator'], ['כמה ממוצע האבטלה של 3 חודשים עלה מעל השפל של השנה. מעל 0.5 = טריגר מיתון.', 'How far the 3-month average unemployment rose above its 12-month low. Above 0.5 = recession trigger.'],
    `מה זה: כלל שפיתחה הכלכלנית קלאודיה סאם. לוקחים את ממוצע האבטלה של 3 החודשים האחרונים ומשווים לשפל של 12 החודשים הקודמים.

איך קוראים: מתחת ל-0.3 רגוע; 0.3–0.5 אזהרה; מעל 0.5 = הטריגר. מאז 1970 כל חציה כזו הגיעה בתחילת מיתון, עם החטאה אחת ב-2024.

למה זה חשוב לביטקוין: טריגר מיתון הוא אחד הסימנים החזקים ל"רוח נגדית" לנכסי סיכון בחודשים שאחריו.

מגבלות: הכלל מזהה מיתון כשהוא כבר מתחיל, לא חודשים קודם.`,
    `What it is: a rule by economist Claudia Sahm. Take the last 3 months' average unemployment and compare it with the low of the previous 12 months.

How to read it: below 0.3 calm; 0.3–0.5 warning; above 0.5 = the trigger. Since 1970 every such cross came at the start of a recession, with one miss in 2024.

Why it matters for bitcoin: a recession trigger is one of the strongest "headwind" signs for risk assets in the months after.

Limits: it spots a recession as it starts, not months ahead.`);
  MXE('mxpayems', ['תוספת משרות חודשית (NFP)', 'Monthly Job Gains (NFP)'], ['כמה משרות נוספו או אבדו בכל חודש (Non-Farm Payrolls).', 'How many jobs were added or lost each month (Non-Farm Payrolls).'],
    `מה זה: השינוי החודשי במספר המועסקים מחוץ לחקלאות. הדו"ח הכלכלי שהשווקים הכי מחכים לו.

איך קוראים: עמודה ירוקה = צמיחה בריאה (100–250 אלף), צהובה = האטה, אדומה = איבוד משרות, כתומה = שוק חם מאוד. מסתכלים על ממוצע 3 חודשים, לא על חודש בודד. ציר ה-Y חתוך כדי שקריסת 2020 (‎-20 מיליון) לא תסתיר את השאר.

למה זה חשוב לביטקוין: שוק עבודה חזק מדי משאיר ריבית גבוהה; חלש מדי מאותת מיתון. האזור הטוב הוא באמצע.

מגבלות: החודשים האחרונים מתוקנים לעיתים קרובות ובחדות.`,
    `What it is: the monthly change in non-farm employment. The economic report markets wait for most.

How to read it: green bar = healthy growth (100–250K), yellow = slowing, red = jobs lost, orange = very hot. Look at the 3-month average, not one month. The Y axis is clipped so the 2020 collapse (-20 million) doesn't hide the rest.

Why it matters for bitcoin: too strong keeps rates high; too weak signals recession. The sweet spot is in between.

Limits: recent months are often revised, sometimes sharply.`);
  MXE('mxclaims', ['תביעות אבטלה ראשוניות', 'Initial Jobless Claims'], ['כמה אנשים הגישו תביעת אבטלה חדשה בכל שבוע.', 'How many people filed a new jobless claim each week.'],
    `מה זה: מספר התביעות החדשות לדמי אבטלה. מתפרסם כל יום חמישי, ולכן הנתון המהיר ביותר על פיטורים.

איך קוראים: מתחת ל-250 אלף פיטורים מעטים; 250–300 אלף עלייה; מעל 300 אלף לאורך כמה שבועות = האטה חדה.

למה זה חשוב לביטקוין: גל פיטורים מקדים לרוב את עליית האבטלה ואת הירידה בתיאבון הסיכון.

מגבלות: רועש משבוע לשבוע (חגים, סופות). מסתכלים על המגמה.`,
    `What it is: the number of new unemployment claims. Published every Thursday, so the fastest data on layoffs.

How to read it: below 250K few layoffs; 250–300K rising; above 300K for several weeks = a sharp slowdown.

Why it matters for bitcoin: a layoff wave usually comes before rising unemployment and falling risk appetite.

Limits: noisy week to week (holidays, storms). Watch the trend.`);
  MXE('mxcorecpi', ['אינפלציית ליבה (CPI)', 'Core CPI Inflation'], ['קצב עליית המחירים השנתי בלי מזון ואנרגיה.', 'The yearly rate of price rises excluding food and energy.'],
    `מה זה: מדד המחירים לצרכן בלי מזון ואנרגיה, שתנודתיים מאוד. מראה את האינפלציה ה"דביקה".

איך קוראים: מתחת ל-2.5% קרוב ליעד; 2.5–3.5% מעל היעד; מעל 3.5% גבוהה. הכיוון חשוב: ירידה מאפשרת לפד להוריד ריבית.

למה זה חשוב לביטקוין: אינפלציה גבוהה = ריבית גבוהה = כסף יקר. ב-2022 אינפלציה של 6% בליבה הביאה להעלאות ריבית חדות ולשוק דובי בקריפטו.

מגבלות: הפד עצמו מעדיף את PCE (בגרף הבא).`,
    `What it is: the consumer price index without food and energy, which swing a lot. It shows "sticky" inflation.

How to read it: below 2.5% near target; 2.5–3.5% above target; above 3.5% high. Direction matters: a decline lets the Fed cut.

Why it matters for bitcoin: high inflation = high rates = expensive money. In 2022, 6% core inflation brought sharp hikes and a crypto bear market.

Limits: the Fed itself prefers PCE (next chart).`);
  MXE('mxcorepce', ['אינפלציית PCE ליבה', 'Core PCE Inflation'], ['מדד האינפלציה שהפד מכוון אליו את יעד ה-2%.', 'The inflation gauge the Fed aims at its 2% target.'],
    `מה זה: מדד ההוצאות על צריכה פרטית בלי מזון ואנרגיה. זה המדד הרשמי ליעד ה-2% של הפד.

איך קוראים: מתחת ל-2.3% ביעד; 2.3–3% מעט מעל; מעל 3% רחוק מהיעד.

למה זה חשוב לביטקוין: כשה-PCE ביעד, לפד יש מרחב להוריד ריבית ולהוסיף נזילות.

מגבלות: מתפרסם בסוף החודש, אחרי ה-CPI.`,
    `What it is: personal consumption expenditures prices without food and energy. The official gauge for the Fed's 2% target.

How to read it: below 2.3% on target; 2.3–3% slightly above; above 3% far from target.

Why it matters for bitcoin: when PCE is on target, the Fed has room to cut and add liquidity.

Limits: published at month end, after CPI.`);
  MXE('mxt10y2y', ['עקום התשואות 10Y-2Y', 'Yield Curve 10Y-2Y'], ['הפער בין ריבית אג"ח ל-10 שנים לריבית לשנתיים. מתחת לאפס = עקום הפוך.', 'The gap between the 10-year and 2-year Treasury yields. Below zero = inverted.'],
    `מה זה: בדרך כלל הלוואה ארוכה מקבלת ריבית גבוהה יותר. כשהריבית לשנתיים עוברת את זו של 10 שנים, העקום "הפוך": השוק מצפה להאטה.

איך קוראים: מתחת לאפס = הפוך. היפוך קדם לכל מיתון מאז שנות ה-70. אבל שימו לב: המיתון ונפילות השוק הגיעו לרוב דווקא אחרי שהעקום חזר לחיובי ("התיישרות").

למה זה חשוב לביטקוין: השלב של התיישרות אחרי היפוך היה היסטורית תקופה מסוכנת לנכסי סיכון.

מגבלות: הזמן מהיפוך למיתון משתנה מאוד (6–24 חודשים, ולפעמים יותר).`,
    `What it is: normally lending long pays more. When the 2-year yield passes the 10-year, the curve is "inverted": markets expect a slowdown.

How to read it: below zero = inverted. Inversions preceded every recession since the 1970s. But note: the recession and market drops usually came after the curve turned positive again (re-steepening).

Why it matters for bitcoin: re-steepening after an inversion has historically been a dangerous period for risk assets.

Limits: the lag from inversion to recession varies a lot (6–24 months, sometimes more).`);
  MXE('mxt10y3m', ['עקום התשואות 10Y-3M', 'Yield Curve 10Y-3M'], ['הפער בין ריבית ל-10 שנים לריבית ל-3 חודשים. המדד של הפד של ניו יורק לסיכוי מיתון.', 'The gap between the 10-year and 3-month yields. The New York Fed\'s recession-odds measure.'],
    `מה זה: כמו 10Y-2Y, אבל מול ריבית קצרה מאוד שקרובה לריבית הפד. הפד של ניו יורק בונה ממנו את מודל סיכויי המיתון שלו.

איך קוראים: מתחת לאפס = הפוך; חזרה לחיובי אחרי היפוך = שלב ההתיישרות שבו מיתונים התחילו היסטורית.

למה זה חשוב לביטקוין: כמו בעקום 10Y-2Y.

מגבלות: מושפע ישירות מהחלטות הריבית של הפד.`,
    `What it is: like 10Y-2Y, but against a very short rate close to the Fed's rate. The New York Fed builds its recession-odds model on it.

How to read it: below zero = inverted; turning positive after an inversion = the re-steepening phase when recessions historically began.

Why it matters for bitcoin: same as the 10Y-2Y curve.

Limits: directly moved by the Fed's rate decisions.`);
  MXE('mxreal10', ['ריבית ריאלית ל-10 שנים', '10-Year Real Yield'], ['תשואת אג"ח ממשלתי צמוד מדד (TIPS): הריבית אחרי אינפלציה.', 'The yield on inflation-protected Treasuries (TIPS): the rate after inflation.'],
    `מה זה: כמה מרוויחים על אג"ח ממשלתי בטוח אחרי ניכוי אינפלציה. זה "המחיר האמיתי של הכסף".

איך קוראים: מתחת לאפס, להחזיק מזומן ואג"ח מפסיד ולכן כסף זורם לנכסים כמו ביטקוין וזהב (2020–2021). מעל 1.5% כסף יקר, ואג"ח בטוח מתחרה בנכסי סיכון.

למה זה חשוב לביטקוין: ביטקוין לא נותן תשואה. כשהחלופה הבטוחה משלמת הרבה, הוא פחות אטרקטיבי. ירידה בריבית הריאלית היא רוח גבית.

מגבלות: הקשר לא קבוע; לפעמים ביטקוין עלה גם בריבית ריאלית גבוהה.`,
    `What it is: what a safe government bond earns after inflation. The "real price of money".

How to read it: below zero, holding cash and bonds loses, so money flows to assets like bitcoin and gold (2020–2021). Above 1.5% money is expensive and safe bonds compete with risk assets.

Why it matters for bitcoin: bitcoin pays no yield. When the safe alternative pays a lot, it is less attractive. Falling real yields are a tailwind.

Limits: the link isn't constant; bitcoin has sometimes risen even with high real yields.`);
  MXE('mxrrp', ['ריפו הפוך של הפד (ONRRP)', 'Fed Overnight Reverse Repo'], ['כמה כסף קרנות כספיות "מחנות" בפד בכל לילה.', 'How much money funds park at the Fed each night.'],
    `מה זה: מקום שבו קרנות כספיות מפקידות מזומן בפד לילה אחד בריבית. זה כסף שיושב בצד ולא בשווקים.

איך קוראים: הגיע לשיא של כ-2.5 טריליון ב-2022. ב-2023–2024 הכסף יצא משם וחזר לשווקים, וזה הוסיף נזילות וליווה את העליות. כשהיתרה קרובה לאפס, מקור הנזילות הזה מוצה.

למה זה חשוב לביטקוין: ירידה ביתרה = כסף חוזר לשווקים. עלייה = כסף נשאב החוצה. זינוק פתאומי יכול לאותת על לחץ במערכת.

מגבלות: רק חלק אחד מתמונת הנזילות (גם מאזן הפד וחשבון האוצר משפיעים).`,
    `What it is: where money market funds deposit cash at the Fed overnight for interest. Money sitting on the side, not in markets.

How to read it: it peaked at about $2.5 trillion in 2022. In 2023–2024 the money left and returned to markets, adding liquidity and accompanying the rally. When the balance is near zero, this liquidity source is used up.

Why it matters for bitcoin: a falling balance = money returning to markets. A rising one = money being pulled out. A sudden jump can signal system stress.

Limits: only one part of the liquidity picture (the Fed balance sheet and Treasury account matter too).`);
  MXE('mxnfci', ['מדד תנאים פיננסיים (NFCI)', 'Financial Conditions Index (NFCI)'], ['כמה קל או קשה לגייס כסף בארה"ב, לפי 105 מדדים של שוקי כסף, אשראי ומניות.', 'How easy or hard it is to raise money in the US, from 105 money, credit and equity measures.'],
    `מה זה: מדד שבועי של הפד של שיקגו. אפס = ממוצע היסטורי.

איך קוראים: מתחת לאפס תנאים רופפים מהממוצע (קל ללוות); מעל אפס הדוקים; מעל 0.5 לחץ פיננסי (2008, מרץ 2020).

למה זה חשוב לביטקוין: נכסי סיכון משגשגים כשהכסף זמין. מעבר מרופף להדוק היה היסטורית רוח נגדית.

מגבלות: ברוב הזמן משתנה לאט; זינוקים מגיעים בזמן משבר, לא לפניו.`,
    `What it is: a weekly index from the Chicago Fed. Zero = historical average.

How to read it: below zero conditions are looser than average (easy to borrow); above zero tighter; above 0.5 financial stress (2008, March 2020).

Why it matters for bitcoin: risk assets thrive when money is available. Moving from loose to tight has historically been a headwind.

Limits: it usually moves slowly; spikes come during a crisis, not before it.`);
  MXE('mxhy', ['פער אג"ח זבל (High Yield)', 'High-Yield Credit Spread'], ['כמה ריבית נוספת דורשים מחברות חלשות מעל אג"ח ממשלתי.', 'How much extra yield weak companies pay over government bonds.'],
    `מה זה: הפער בין תשואת אג"ח של חברות בדירוג נמוך לתשואת אג"ח ממשלתי. מד הפחד של שוק האשראי.

איך קוראים: מתחת ל-3.5% אופטימיות; 3.5–5% רגיל; 5–7% פחד; מעל 7% פאניקה (2008 הגיע ל-20%, 2020 ל-11%).

למה זה חשוב לביטקוין: התרחבות מהירה של הפער הגיעה כמעט תמיד יחד עם ירידות חדות בנכסי סיכון.

מגבלות: פער צר מאוד יכול גם להעיד על שאננות לפני תיקון.`,
    `What it is: the gap between low-rated corporate bond yields and government bond yields. Credit markets' fear gauge.

How to read it: below 3.5% optimism; 3.5–5% normal; 5–7% fear; above 7% panic (2008 reached 20%, 2020 11%).

Why it matters for bitcoin: a fast widening almost always came with sharp drops in risk assets.

Limits: a very tight spread can also mean complacency before a pullback.`);
  MXE('mxgdp', ['צמיחת התמ"ג הריאלי', 'Real GDP Growth'], ['השינוי השנתי בתוצר של ארה"ב אחרי אינפלציה.', 'The yearly change in US output after inflation.'],
    `מה זה: כמה הכלכלה כולה גדלה לעומת שנה קודם, במחירים קבועים. מתפרסם פעם ברבעון.

איך קוראים: מתחת לאפס מיתון; 0–1.5% האטה; 1.5–3.5% צמיחה בריאה; מעל 3.5% חזקה. ציר ה-Y חתוך בגלל 2020.

למה זה חשוב לביטקוין: צמיחה תומכת ברווחים ובתיאבון סיכון.

מגבלות: נתון מאוחר מאוד (רבעוני) ומתוקן פעמיים. מתאר מה כבר קרה.`,
    `What it is: how much the whole economy grew versus a year earlier, at constant prices. Published quarterly.

How to read it: below zero contraction; 0–1.5% slow; 1.5–3.5% healthy; above 3.5% strong. The Y axis is clipped because of 2020.

Why it matters for bitcoin: growth supports earnings and risk appetite.

Limits: very late (quarterly) and revised twice. It describes what already happened.`);
  MXE('mxdebt', ['חוב ממשלתי ביחס לתמ"ג', 'Federal Debt to GDP'], ['גודל החוב של ממשלת ארה"ב ביחס לכלכלה כולה.', 'The size of the US government\'s debt relative to the whole economy.'],
    `מה זה: החוב הפדרלי כאחוז מהתוצר.

איך קוראים: עבר את 100% ב-2013 וקפץ לכ-130% ב-2020. רמה כזו מגבילה את היכולת להעלות ריבית לאורך זמן ומעודדת הדפסת כסף.

למה זה חשוב לביטקוין: זה לב "תזת ביטקוין": מטבע עם היצע קבוע מול דולר שנשחק בגלל חוב שגדל. זה נתון מבני, לא כלי תזמון.

מגבלות: רבעוני ומאוחר; לא אומר מה יקרה בחודשים הקרובים.`,
    `What it is: federal debt as a percentage of GDP.

How to read it: it passed 100% in 2013 and jumped to about 130% in 2020. Levels like this limit how long rates can stay high and encourage money printing.

Why it matters for bitcoin: this is the core of the "bitcoin thesis": a fixed-supply currency versus a dollar debased by growing debt. A structural number, not a timing tool.

Limits: quarterly and late; says nothing about the next few months.`);
  MXE('mxumich', ['אמון הצרכנים (מישיגן)', 'Consumer Sentiment (Michigan)'], ['איך האמריקאים מרגישים לגבי מצבם הכלכלי והעתיד.', 'How Americans feel about their finances and the future.'],
    `מה זה: סקר חודשי של אוניברסיטת מישיגן.

איך קוראים: מעל 90 אופטימיות; 75–90 בינוני; 60–75 חלש; מתחת ל-60 פסימיות עמוקה. מעניין: השפלים הנמוכים ביותר (2008, יוני 2022) הגיעו קרוב לתחתיות בשוק, כך שזה גם מדד נגדי.

למה זה חשוב לביטקוין: פנייה כלפי מעלה מאזור שפל היא לרוב סימן טוב.

מגבלות: מושפע מאוד ממחירי דלק ומפוליטיקה.`,
    `What it is: a monthly survey by the University of Michigan.

How to read it: above 90 optimism; 75–90 fair; 60–75 weak; below 60 deep pessimism. Interestingly, the lowest readings (2008, June 2022) came near market bottoms, so it is also a contrarian gauge.

Why it matters for bitcoin: a turn up from a low is usually a good sign.

Limits: strongly moved by fuel prices and politics.`);
  MXE('mxhouse', ['מחירי הדיור (Case-Shiller)', 'Home Prices (Case-Shiller)'], ['השינוי השנתי במחירי הבתים בארה"ב.', 'The yearly change in US home prices.'],
    `מה זה: מדד Case-Shiller הלאומי למחירי בתים.

איך קוראים: ירידה (מתחת לאפס) פוגעת בעושר של משקי הבית ובצריכה, כמו ב-2007–2011. עלייה מעל 8% = שוק לוהט (2021–2022).

למה זה חשוב לביטקוין: עושר דיור מרגיש = צריכה ותיאבון סיכון. ירידת מחירים היא רוח נגדית.

מגבלות: מתפרסם באיחור של כחודשיים.`,
    `What it is: the national Case-Shiller home price index.

How to read it: a decline (below zero) hurts household wealth and spending, as in 2007–2011. Above 8% = a red-hot market (2021–2022).

Why it matters for bitcoin: felt housing wealth = spending and risk appetite. Falling prices are a headwind.

Limits: published about two months late.`);
  MXE('mxhoust', ['התחלות בנייה', 'Housing Starts'], ['כמה בתים חדשים מתחילים לבנות (קצב שנתי).', 'How many new homes start construction (annual rate).'],
    `מה זה: מספר הבתים שהבנייה שלהם התחילה בחודש, בקצב שנתי.

איך קוראים: אינדיקטור מקדים. קבלנים מפסיקים להתחיל פרויקטים כשהם רואים האטה. ירידה של יותר מ-12% בשנה קדמה להאטות. מתחת למיליון = נמוך.

למה זה חשוב לביטקוין: התחלות בנייה נמוכות מאותתות על האטה כלכלית חודשים קדימה.

מגבלות: רגיש לריבית המשכנתאות ולמזג אוויר.`,
    `What it is: the number of homes started in a month, at an annual rate.

How to read it: a leading indicator. Builders stop starting projects when they see a slowdown. Drops of more than 12% in a year preceded slowdowns. Below 1 million = low.

Why it matters for bitcoin: low starts signal an economic slowdown months ahead.

Limits: sensitive to mortgage rates and weather.`);
  MXE('mxcredit', ['אשראי צרכני', 'Consumer Credit'], ['השינוי השנתי בהלוואות של הצרכנים (כרטיסי אשראי, רכב, סטודנטים).', 'The yearly change in consumer loans (credit cards, cars, student loans).'],
    `מה זה: סך האשראי הצרכני בארה"ב.

איך קוראים: 3–8% בשנה צמיחה בריאה; מתחת לאפס התכווצות (2009–2010, 2020) שמסמנת צריכה חלשה; מעל 8% מינוף מהיר.

למה זה חשוב לביטקוין: אשראי זמין = צריכה ונזילות. התכווצות היא רוח נגדית.

מגבלות: מתפרסם באיחור של כחודש וחצי.`,
    `What it is: total US consumer credit.

How to read it: 3–8% a year is healthy growth; below zero is contraction (2009–2010, 2020) signalling weak spending; above 8% fast leverage.

Why it matters for bitcoin: available credit = spending and liquidity. Contraction is a headwind.

Limits: published about six weeks late.`);
  // ----- cycles (2026-12-02) -----
  const CYL = ['\n\nמה זה אומר בזמן אמת: בתיבה שמעל הגרף מופיעים המצב היום, השוואה למחזורים קודמים ומסקנה להמשך. מתעדכן לבד עם המחיר.', '\n\nWhat it says live: the box above the chart shows today\'s state, a comparison with past cycles and a conclusion. Updates by itself with the price.'];
  const CYE = (id, t, d, he, en) => E(id, t, d, [he + CYL[0], en + CYL[1]]);
  CYE('roibottom', ['תשואה מתחתית המחזור', 'ROI from the Cycle Low'], ['פי כמה עלה המחיר מתחתית כל שוק דובי, לפי מספר הימים מהתחתית. כל המחזורים זה על זה.', 'How many times price rose from each bear-market low, by days since the low. All cycles overlaid.'],
    `מה זה: לכל מחזור לוקחים את מחיר הסגירה הנמוך ביותר של השוק הדובי (2011, 2015, 2018, 2022) ובודקים פי כמה המחיר עלה ממנו בכל יום אחרי. הקו העבה הוא המחזור הנוכחי.

איך קוראים: ציר X = ימים מהתחתית, ציר Y = פי כמה מהתחתית (לוגריתמי). רואים שכל מחזור עלה פחות מהקודם (תשואה פוחתת), אבל הזמנים דומים: השיא הגיע בערך שנה וחצי עד שלוש שנים אחרי התחתית, והתחתית הבאה כ-4 שנים אחרי.

למה זה חשוב: עוזר לדעת "באיזה יום" של המחזור אנחנו ומה קרה בעבר באותו שלב.

מגבלות: רק 3 מחזורים מלאים להשוואה. אין התחייבות שהעתיד יחזור.`,
    `What it is: for each cycle take the lowest bear-market close (2011, 2015, 2018, 2022) and measure how many times price rose from it on every day after. The thick line is the current cycle.

How to read it: X = days since the low, Y = multiple of the low (log). Each cycle rose less than the one before (diminishing returns), but the timing is similar: the peak came about 1.5–3 years after the low, and the next low about 4 years after.

Why it matters: it shows which "day" of the cycle we are on and what happened at the same stage before.

Limits: only 3 complete cycles to compare. No promise the future repeats.`);
  CYE('cycleyears', ['שנות המחזור של 4 שנים', 'The 4-Year Cycle by Year'], ['התשואה השנתית של ביטקוין, צבועה לפי סוג השנה במחזור: שנת האלווינג, שנת שיא, שנה דובית ושנת התאוששות.', 'Bitcoin\'s yearly return, coloured by the year\'s place in the cycle: halving year, peak year, bear year and recovery year.'],
    `מה זה: ההאלווינג קורה כל 4 שנים (2012, 2016, 2020, 2024), ולכן כל שנה קלנדרית שייכת לאחד מארבעה סוגים:
• שנת האלווינג (2012, 2016, 2020, 2024): עליות מתונות עד חזקות.
• שנת השיא (2013, 2017, 2021, 2025): השנה שבה הגיעו שיאי המחזור.
• שנה דובית (2014, 2018, 2022, 2026): ירידות של 55%–75%.
• שנת התאוששות (2015, 2019, 2023): השנה שלפני ההאלווינג, חיובית בכל המחזורים.

איך קוראים: עמודות באותו צבע = שנים מאותו סוג. הכוכבית מסמנת את השנה הנוכחית עד היום.

מגבלות: רק 3–4 דוגמאות לכל סוג. כניסת קרנות ה-ETF ומוסדיים יכולה לשנות את הדפוס.`,
    `What it is: the halving happens every 4 years (2012, 2016, 2020, 2024), so every calendar year is one of four types:
• Halving year (2012, 2016, 2020, 2024): moderate to strong gains.
• Peak year (2013, 2017, 2021, 2025): when cycle tops came.
• Bear year (2014, 2018, 2022, 2026): falls of 55%–75%.
• Recovery year (2015, 2019, 2023): the year before the halving, positive in every cycle.

How to read it: bars of the same colour = years of the same type. The asterisk marks the current year to date.

Limits: only 3–4 examples per type. ETFs and institutions may change the pattern.`);
  CYE('dayssince', ['ימים מאז ירידה של 30%', 'Days Since a 30% Fall'], ['כמה ימים עברו מאז שהמחיר היה 30% ויותר מתחת לשיא של השנה האחרונה.', 'How many days have passed since price was 30% or more below its 1-year high.'],
    `מה זה: בכל יום בודקים את השיא של 365 הימים האחרונים. אם המחיר נמוך ממנו ב-30% ויותר, המונה מתאפס. אחרת הוא סופר עוד יום. קו נוסף (מוסתר, אפשר להדליק במקרא): ימים מאז שהמחיר פרץ 25% מעל השפל של השנה.

איך קוראים: בשווקים שוריים חזקים המונה מגיע למאות ימים. איפוס אחרי רצף ארוך סימן בעבר את סוף השוק השורי. בשוק דובי המונה תקוע קרוב לאפס.

למה זה חשוב: מראה בפשטות אם אנחנו במגמה בריאה או בתוך תיקון עמוק.

מגבלות: 30% הוא סף שרירותי. גם בשוקי שור היו תיקונים של 30% (2017, 2021) שלא סיימו את המחזור.`,
    `What it is: each day take the highest close of the last 365 days. If price is 30% or more below it, the counter resets; otherwise it adds a day. An extra line (hidden, switch it on in the legend): days since price broke 25% above the 1-year low.

How to read it: in strong bull markets the counter reaches hundreds of days. A reset after a long streak marked the end of past bull markets. In bear markets it stays near zero.

Why it matters: it shows simply whether we are in a healthy trend or inside a deep correction.

Limits: 30% is an arbitrary threshold. Bull markets also had 30% corrections (2017, 2021) that did not end the cycle.`);
  CYE('totalcap', ['שווי שוק הקריפטו הכולל מול המגמה', 'Total Crypto Market Cap vs Trend'], ['שווי כל שוק הקריפטו, מול קו מגמה לוגריתמי ורצועות של סטיות תקן.', 'The value of the whole crypto market against a logarithmic trend line and standard-deviation bands.'],
    `מה זה: שווי השוק של כל המטבעות יחד (Total Market Cap). מעליו קו מגמה שמותאם לכל ההיסטוריה מאז 2015 (רגרסיה בלוג-לוג, כמו מודל חוק החזקה), ורצועות של ±1 ו-±2 סטיות תקן.

איך קוראים: שיאי 2017 ו-2021 נגעו בערך ב-‎+2 סטיות. התחתיות של 2018–2019 ו-2022 היו בין ‎-1 ל-‎-2. המספר בתיבה = כמה סטיות תקן השוק נמצא מהקו היום.

למה זה חשוב: מראה אם כל השוק (לא רק ביטקוין) זול או יקר ביחס למגמה ארוכת הטווח.

מגבלות: השווי הכולל מחושב משווי ביטקוין חלקי הדומיננטיות שלו. קו המגמה מחושב מחדש עם כל נתון חדש, כך שהוא זז מעט עם הזמן.`,
    `What it is: the value of all coins together (Total Market Cap), with a trend line fitted to all history since 2015 (log-log regression, like the power-law model) and bands at ±1 and ±2 standard deviations.

How to read it: the 2017 and 2021 tops touched about +2 SD. The 2018–2019 and 2022 lows were between -1 and -2. The number in the box = how many standard deviations the market is from the line today.

Why it matters: it shows whether the whole market (not just bitcoin) is cheap or expensive versus its long-term trend.

Limits: total cap is bitcoin's cap divided by its dominance. The trend is refitted with each new data point, so it shifts a little over time.`);
  CYE('corrtable', ['טבלת קורלציות', 'Correlation Table'], ['עד כמה ביטקוין זז יחד עם מניות, זהב, הדולר, אג"ח, נפט, VIX ואת\'ריום, ב-30, 90 ו-365 יום.', 'How closely bitcoin moves with stocks, gold, the dollar, bonds, oil, VIX and Ethereum, over 30, 90 and 365 days.'],
    `מה זה: מתאם פירסון בין התשואות היומיות של ביטקוין לתשואות של כל נכס, בשלושה חלונות זמן. לא בין המחירים עצמם, כי מחירים שעולים לאורך זמן נראים "קשורים" גם בלי קשר אמיתי.

איך קוראים: ‎+1 = זזים יחד לגמרי, 0 = אין קשר, ‎-1 = זזים הפוך. מעל 0.6 קשר חזק, 0.35–0.6 בינוני, מתחת ל-0.15 אין קשר. העמודה "לפני 3 חודשים" מראה אם הקשר התחזק או נחלש.

למה זה חשוב: כשהקשר למניות חזק, דו"חות מאקרו ונפילות בוול סטריט מגיעים ישר לביטקוין. קשר הפוך לדולר = דולר חזק מכביד.

מגבלות: מתאם משתנה מהר ולא אומר מה גורם למה. ימים שבהם אין מסחר במניות (סופי שבוע, חגים) לא נספרים.`,
    `What it is: the Pearson correlation between bitcoin's daily returns and each asset's daily returns, over three windows. Not between prices themselves, because prices that rise over time look "related" even without a real link.

How to read it: +1 = move together fully, 0 = no link, -1 = move opposite. Above 0.6 strong, 0.35–0.6 moderate, below 0.15 none. The "3 months ago" column shows whether the link strengthened or weakened.

Why it matters: when the stock link is strong, macro reports and Wall Street sell-offs hit bitcoin directly. An inverse dollar link = a strong dollar weighs.

Limits: correlation changes quickly and says nothing about cause. Days without stock trading (weekends, holidays) are not counted.`);
  CYE('cycscen', ['תרחישי תשואה למחזור', 'Cycle Return Scenarios'], ['איפה יכולים להיות התחתית והשיא של המחזור הבא לפי 4 מודלים (מחיר, מודל סיכון, רגרסיה ואון-צ\'יין), ומה זה אומר על 20 המטבעות הגדולים. תרחיש, לא תחזית.', 'Where the next cycle low and peak could be by 4 models (price, risk model, regression and on-chain), and what that means for the top 20 coins. A scenario, not a forecast.'],
    `מה זה: אין אינדיקטור שיודע לחזות את העתיד. מה שאפשר לעשות הוא לקחת כמה דפוסים שחזרו בכל המחזורים הקודמים ולהמשיך אותם קדימה, כל אחד מנתון אחר:
• תשואה פוחתת: כל שיא היה קטן יותר (במכפיל מהתחתית) מהקודם.
• רמת השיא במודל הסיכון: כל שיא הגיע לרמת סיכון נמוכה יותר (0.98, 0.98, 0.80, 0.48).
• שווי הוגן: קו הרגרסיה הלוגריתמית בחלון הזמן של השיא הבא.
• און-צ'יין: ה-MVRV (המחיר חלקי מחיר הקנייה הממוצע של כל המחזיקים) בשיאים יורד, וה-Realized Price גדל בין תחתית לשיא.

איך קוראים: בגרף, המלבנים הצבעוניים מימין הם טווח השיא של כל מודל בחלון הזמן הצפוי (אחרי ההאלווינג של 2028). המלבן הכחול הוא אזור התחתית האפשרי. הקו הירוק הוא ה-Realized Price: בכל התחתיות הגדולות המחיר ירד אליו או מתחתיו.

20 המטבעות: לכל מטבע רואים פי כמה עלה במחזור האחרון לעומת ביטקוין, כמה הוא רחוק מהשיא, ובטא (כמה הוא זז כשביטקוין זז 1%). מזה מתורגם כל תרחיש של ביטקוין למחיר המטבע.

מגבלות: רק 3–4 מחזורים קודמים לביטקוין, ולרוב האלטקוינים מחזור אחד. הבטא משתנה, ואלטקוינים לפעמים "מתעוררים" מאוחר במחזור. השוק יכול לשבור כל דפוס.`,
    `What it is: no indicator can predict the future. What we can do is take a few patterns that repeated in every past cycle and extend them, each from different data:
• Diminishing returns: each peak was smaller (as a multiple of the low) than the one before.
• Peak level in the risk model: each peak reached a lower risk level (0.98, 0.98, 0.80, 0.48).
• Fair value: the log-regression line in the time window of the next peak.
• On-chain: MVRV (price divided by the average cost of all holders) at peaks is falling, and the Realized Price grows between low and peak.

How to read it: on the chart, the coloured boxes on the right are each model's peak range in the expected window (after the 2028 halving). The blue box is the possible low zone. The green line is the Realized Price: at every major low price fell to it or below.

The 20 coins: for each coin you see how many times it rose in the last cycle versus bitcoin, how far it is from its peak, and its beta (how much it moves when bitcoin moves 1%). Each bitcoin scenario is translated into the coin's price from that.

Limits: only 3–4 past cycles for bitcoin, and one for most altcoins. Beta changes, and altcoins sometimes "wake up" late in a cycle. The market can break any pattern.`);
  E('modelboard', ['לוח מודלים: כל מודלי המחיר במבט אחד', 'Model Board: Every Price Model at a Glance'], ['כל מודלי המחיר בטבלה אחת: מחיר המודל היום, ציון 0–1 אחיד, כמה כל מודל אמין, וקונצנזוס.', 'Every price model in one table: the model price today, a uniform 0–1 score, how reliable each model is, and a consensus.'],
    [`מה זה: לכל מודל מחיר באתר יש סולם משלו: סטיות, צבעים, יחסים. כאן כולם מתורגמים לסולם אחד, כמו ב-Into The Cryptoverse: ציון 0–1 שאומר איפה היחס בין המחיר למודל נמצא היום ביחס לכל ההיסטוריה של אותו מודל מאז 2012. 0 = הכי זול שהיה, 1 = הכי יקר.

המודלים: חוק החזקה (שתי גרסאות), Rainbow HPR, רגרסיה לוגריתמית, Stock-to-Flow, ו-Realized Price (און-צ'יין, משמש כרצפה).

איך יודעים אם מודל טוב (קריטריונים להצלחה): לכל מודל מחושבת "החטאה רגילה": כמה רחוק היה המחיר מהמודל בשבוע טיפוסי, מאז 2012 ומאז 2022. מודל טוב מחטיא מעט ובאופן יציב. אם ההחטאה מאז 2022 גדולה בהרבה מבעבר, המודל מסומן "נשבר" (כך קרה ל-S2F). הכוכבים: ★★★ החטאה עד 35%, ★★ עד 70%, ★ יותר.

קונצנזוס: החציון של המודלים האמינים (בלי S2F ובלי הרצפה). זה השווי ההוגן המשוקלל של היום ובעוד שנה.

מה זה אומר בזמן אמת: בתיבה למעלה מופיעים הקונצנזוס, הציון והמסקנה, ומתעדכנים עם המחיר.

מגבלות: כל המודלים נבנו בדיעבד על אותה היסטוריה, ולכן הם לא בלתי תלויים לגמרי. ציון נמוך אומר "זול ביחס לעבר", לא "המחיר לא ירד".`,
     `What it is: every price model on the site has its own scale: deviations, colours, ratios. Here they are all translated to one scale, as Into The Cryptoverse does: a 0–1 score of where price/model sits today versus that model's whole history since 2012. 0 = cheapest ever, 1 = most expensive.

The models: power law (two versions), Rainbow HPR, log regression, Stock-to-Flow, and Realized Price (on-chain, used as a floor).

How to tell a good model (success criteria): each model gets a "typical miss": how far price was from it in a typical week, since 2012 and since 2022. A good model misses little and steadily. If the miss since 2022 is much larger than before, the model is marked "broken" (as happened to S2F). Stars: ★★★ miss up to 35%, ★★ up to 70%, ★ more.

Consensus: the median of the reliable models (no S2F, no floor). That is today's combined fair value and in a year.

What it says live: the box above shows the consensus, the score and a conclusion, updating with the price.

Limits: all models were built in hindsight on the same history, so they are not fully independent. A low score means "cheap versus the past", not "price cannot fall".`]);
  // ----- risk: plain "what it says" + success criteria (2026-12-02), appended to the existing explanations -----
  const ADD = (id, he, en) => { if (TX[id] && TX[id].x) TX[id].x = [TX[id].x[0] + '\n\n' + he, TX[id].x[1] + '\n\n' + en]; };
  ADD('risk', `מה האינדיקטור אומר, בפשטות: מספר אחד בין 0 ל-1 שעונה על השאלה "כמה ביטקוין יקר עכשיו ביחס למחזור שלו?". 0 = הכי זול שהיה, 1 = הכי יקר. הוא משלב שני דברים: איפה המחיר ביחס למגמה ארוכת הטווח (סיכון מחיר), וכמה רווח לא ממומש יש למחזיקים (סיכון און-צ'יין).

קריטריונים להצלחה (איך בודקים שהוא עובד):
• כשהציון היה מתחת ל-0.2 (כ-970 ימים מאז 2010): שנה אחרי, המחיר היה גבוה יותר ב-100% מהמקרים, בחציון +118% עד +133%, ואפילו במקרה הרע (10% התחתונים) +37%.
• כשהציון היה מעל 0.8 (כ-210 ימים): שנה אחרי, המחיר היה נמוך יותר ב-91%–98% מהמקרים, בחציון ‎-32% עד ‎-72%.
• בכל שיאי המחזור הציון היה גבוה (2013: 0.97, 2017: 0.98, 2021: 0.80) ובכל התחתיות נמוך (2015: 0.06, 2018: 0.06, 2022: 0.02).
• נקודה לתשומת לב: בשיא של אוקטובר 2025 הציון הגיע רק ל-0.57. כלומר בשיא האחרון המודל לא סימן "יקר מאוד". זה מתאים לתשואה הפוחתת, ומלמד שבמחזורים הבאים לא כדאי לחכות ל-0.8+ כדי להיזהר.

מתי לחשוד שהמודל הפסיק לעבוד: אם קנייה מתחת ל-0.2 תהיה בהפסד שנה אחרי, או אם עוד שיא יגיע בלי שהציון יעבור 0.5.`,
    `What the indicator says, simply: one number between 0 and 1 answering "how expensive is bitcoin now within its cycle?". 0 = cheapest ever, 1 = most expensive. It combines two things: where price is versus the long-term trend (price risk), and how much unrealised profit holders have (on-chain risk).

Success criteria (how to check it works):
• When the score was below 0.2 (about 970 days since 2010): a year later price was higher in 100% of cases, median +118% to +133%, and even the bad case (bottom 10%) +37%.
• When the score was above 0.8 (about 210 days): a year later price was lower in 91%–98% of cases, median -32% to -72%.
• At every cycle top the score was high (2013: 0.97, 2017: 0.98, 2021: 0.80) and at every low it was low (2015: 0.06, 2018: 0.06, 2022: 0.02).
• Worth noting: at the October 2025 top the score only reached 0.57. So at the last top the model did not flag "very expensive". That fits diminishing returns, and teaches that in future cycles you should not wait for 0.8+ to be careful.

When to suspect the model stopped working: if buying below 0.2 is at a loss a year later, or if another top arrives without the score passing 0.5.`);
  ADD('riskprice', `מה האינדיקטור אומר, בפשטות: רק החלק של המחיר: עד כמה ביטקוין רחוק מקו הצמיחה ארוך הטווח שלו (65%), ועד כמה הוא מתוח מעל ממוצע 200 יום (35%). בלי נתוני בלוקצ'יין.

קריטריונים להצלחה:
• מתחת ל-0.2: שנה אחרי, המחיר עלה ב-99%–100% מהמקרים, בחציון +143% עד +155%.
• מעל 0.8: שנה אחרי, המחיר ירד ב-96%–100% מהמקרים, בחציון ‎-46% עד ‎-72%.
• בשיאים: 2013 ו-2017 קרוב ל-1, 2021: 0.80, 2025: 0.48. גם כאן כל שיא נמוך מהקודם.

ל-ETH, SOL ו-BNB: אפשר לבחור למעלה. אצלם המודל הוא "כללי" (מיקום בטווח של 4 שנים + מתיחה מעל ממוצע 200 יום), כי אין להם היסטוריה ארוכה מספיק לרגרסיה. התיבה מראה מה קרה אחרי כל רמת סיכון בהיסטוריה של אותו מטבע.`,
    `What the indicator says, simply: only the price part: how far bitcoin is from its long-term growth line (65%), and how stretched it is above the 200-day average (35%). No blockchain data.

Success criteria:
• Below 0.2: a year later price rose in 99%–100% of cases, median +143% to +155%.
• Above 0.8: a year later price fell in 96%–100% of cases, median -46% to -72%.
• At tops: 2013 and 2017 near 1, 2021: 0.80, 2025: 0.48. Here too every top is lower than the last.

For ETH, SOL and BNB: choose above. For them the model is "generic" (position in the 4-year range + stretch above the 200-day average), because they lack the long history for a regression. The box shows what happened after each risk level in that coin's own history.`);
  ADD('riskonchain', `מה האינדיקטור אומר, בפשטות: מה קורה "בתוך" הרשת: האם המחזיקים יושבים על רווח ענק (סיכון גבוה, כי יש להם תמריץ למכור) או על הפסד (סיכון נמוך, המוכרים כבר יצאו). מבוסס על MVRV (המחיר חלקי מחיר הקנייה הממוצע של כל המחזיקים) ועל שווי השוק חלקי סך ההכנסות של הכורים.

קריטריונים להצלחה:
• בתחתיות: 2015: 0.01, 2018: 0.03, 2022: 0.00. כלומר בכל תחתית גדולה הוא היה קרוב ל-0.
• בשיאים: 2013: 0.96, 2017: 0.98, 2021: 0.80, 2025: 0.66. כל שיא נמוך מהקודם, אבל תמיד מעל 0.6.
• האינדיקטור עובד אם הוא ממשיך לרדת קרוב ל-0 בתחתיות ולעלות מעל 0.6 בשיאים.

זמין לביטקוין בלבד (אין נתוני און-צ'יין מקבילים לאלטקוינים).`,
    `What the indicator says, simply: what happens "inside" the network: are holders sitting on huge profit (high risk, they have a reason to sell) or on a loss (low risk, sellers have already left). Based on MVRV (price divided by the average cost of all holders) and market cap divided by total miner revenue.

Success criteria:
• At lows: 2015: 0.01, 2018: 0.03, 2022: 0.00. So at every major low it was near 0.
• At tops: 2013: 0.96, 2017: 0.98, 2021: 0.80, 2025: 0.66. Each top lower than the last, but always above 0.6.
• The indicator works if it keeps dropping near 0 at lows and rising above 0.6 at tops.

Bitcoin only (no equivalent on-chain data for altcoins).`);
  ADD('riskbands', `מה האינדיקטור אומר, בפשטות: זה "דו"ח הביצועים" של מודל הסיכון. לכל רמת סיכון רואים כמה זמן ביטקוין בילה בה, ומה קרה למחיר 90 יום ושנה אחר כך. העמודה הכהה היא הרמה של היום.

קריטריון ההצלחה של המודל כולו מופיע כאן: קו התשואה הירוק צריך לרדת משמאל לימין (סיכון נמוך = תשואה גבוהה אחר כך, סיכון גבוה = ירידות). אצל ביטקוין הוא יורד בצורה עקבית: מ-+118% עד +247% בחציון בתחומים הנמוכים, ל-‎-32% עד ‎-72% בתחומים הגבוהים. כל עוד זה נשאר כך, למודל יש ערך. אפשר לבחור ETH, SOL או BNB ולבדוק אם הדפוס מחזיק גם אצלם.`,
    `What the indicator says, simply: this is the risk model's "performance report". For each risk level you see how long bitcoin spent there and what price did 90 days and a year later. The dark bar is today's level.

The success criterion of the whole model is here: the green return line should fall from left to right (low risk = high returns after, high risk = falls). For bitcoin it falls consistently: from +118% to +247% median in the low bands to -32% to -72% in the high bands. As long as that holds, the model has value. You can pick ETH, SOL or BNB to check whether the pattern holds for them too.`);
  ADD('stbr', `מה האינדיקטור אומר, בפשטות: כמה המחיר "קפץ" מעל הממוצע של 20 השבועות האחרונים. זה מד קצר טווח: הוא אומר אם יש עכשיו בועה או מומנטום שלילי, לא איפה אנחנו במחזור הגדול.

קריטריונים להצלחה:
• בשיאים: 2013: 4.7, 2017: 3.0, 2021: 1.46, 2025: 1.11. שוב, כל שיא נמוך מהקודם, ולכן הקו של 2 כבר לא רלוונטי לבדו; היום מתיחה מעל 1.3–1.5 היא כבר חריגה.
• בתחתיות: 2015: 0.47, 2018: 0.53, 2022: 0.77. מתחת ל-0.8 היה אזור תחתית.
• חזרה מעל 1 אחרי תקופה ארוכה מתחת סימנה בעבר את סוף השוק הדובי.

אפשר לבחור ETH, SOL או BNB: אצל אלטקוינים התנודות גדולות יותר, ולכן הקיצונים גבוהים ונמוכים יותר.`,
    `What the indicator says, simply: how far price "jumped" above its 20-week average. A short-term gauge: it says whether there is a bubble or negative momentum now, not where we are in the big cycle.

Success criteria:
• At tops: 2013: 4.7, 2017: 3.0, 2021: 1.46, 2025: 1.11. Again each top is lower than the last, so the 2 line alone is no longer relevant; today a stretch above 1.3–1.5 is already unusual.
• At lows: 2015: 0.47, 2018: 0.53, 2022: 0.77. Below 0.8 was the low zone.
• A move back above 1 after a long time below marked the end of past bear markets.

You can pick ETH, SOL or BNB: altcoins swing more, so their extremes are higher and lower.`);
  // ----- "purpose" + "what you see" at the top of every Risk / Cycles / Projections explanation (2026-12-02) -----
  const PRE = (id, he, en) => { if (TX[id] && TX[id].x) TX[id].x = [he + '\n\n' + TX[id].x[0], en + '\n\n' + TX[id].x[1]]; };
  const DIFF = [`ההבדל בין 3 מדדי הסיכון: "סיכון מחיר" מסתכל רק על גרף המחיר (כמה המחיר רחוק מקו הצמיחה שלו ומהממוצע). "סיכון און-צ'יין" מסתכל רק על מה שקורה בבלוקצ'יין (כמה רווח יש למחזיקים, ביחס למחיר שבו קנו). "סיכון מסכם" הוא הממוצע של השניים, והוא המדד הראשי: כששניהם מסכימים, האות חזק יותר. בכל אחד משלושת הגרפים, הצבעים על קו המחיר מגיעים מהמדד של אותו גרף.`,
    `The difference between the 3 risk measures: "Price risk" looks only at the price chart (how far price is from its growth line and from the average). "On-chain risk" looks only at what happens on the blockchain (how much profit holders have versus what they paid). "Summary risk" is the average of the two and is the main measure: when both agree, the signal is stronger. On each of the three charts, the colours on the price line come from that chart's own measure.`];
  PRE('risk', `המטרה: לתת מספר אחד, בין 0 ל-1, שאומר עד כמה עכשיו זמן טוב או מסוכן להחזיק ביטקוין ביחס למחזור. 0 = הכי זול שהיה (היסטורית זמן טוב לקנות), 1 = הכי יקר (היסטורית זמן לממש).

מה רואים בגרף: קו המחיר של ביטקוין, צבוע לפי רמת הסיכון בכל יום (כחול וירוק = נמוך, צהוב = בינוני, כתום ואדום = גבוה), ומעליו הקו השחור של הסיכון המסכם עצמו (הציר הימני, 0 עד 1). אפשר לבחור למעלה רמת סיכון, ואז רק הימים ברמה הזאת נצבעים, ובתיבה מופיע מה קרה למחיר 30 יום, 90 יום ושנה אחריהם.

${DIFF[0]}`, `Purpose: one number, 0 to 1, saying how good or risky a time it is to hold bitcoin within its cycle. 0 = cheapest ever (historically a good time to buy), 1 = most expensive (historically a time to take profit).

What you see: bitcoin's price line, coloured by the risk level on each day (blue and green = low, yellow = medium, orange and red = high), and over it the black line of the summary risk itself (right axis, 0 to 1). You can pick a risk level above: only days at that level are coloured, and the box shows what price did 30 days, 90 days and a year after them.

${DIFF[1]}`);
  PRE('riskprice', `המטרה: לבדוק אם ביטקוין יקר או זול רק לפי המחיר, בלי נתוני בלוקצ'יין. שימושי כדי לראות אם המחיר "ברח" מהמגמה ארוכת הטווח.

מה רואים בגרף: קו המחיר צבוע לפי סיכון המחיר, הקו הסגול הוא סיכון המחיר (ציר ימני), ושני קווים דקים: המיקום בין רצועות הרגרסיה, וכמה המחיר מתוח מעל ממוצע 200 יום. סיכון המחיר הוא שילוב של שניהם (65% / 35%).

${DIFF[0]}`, `Purpose: check whether bitcoin is expensive or cheap from price alone, without blockchain data. Useful to see whether price has "run away" from the long-term trend.

What you see: the price line coloured by price risk, the purple line is price risk (right axis), and two thin lines: the position between the regression bands, and how stretched price is above the 200-day average. Price risk combines them (65% / 35%).

${DIFF[1]}`);
  PRE('riskonchain', `המטרה: לבדוק אם המחזיקים יושבים על רווח גדול (ויש להם סיבה למכור) או על הפסד (המוכרים כבר יצאו). זו נקודת מבט שונה לגמרי מהמחיר, כי היא מסתכלת על "מחיר הקנייה" של כולם.

מה רואים בגרף: קו המחיר צבוע לפי סיכון האון-צ'יין, הקו הטורקיז הוא סיכון האון-צ'יין (ציר ימני), ושני קווים דקים: MVRV (המחיר חלקי מחיר הקנייה הממוצע של כל המחזיקים) ושווי השוק חלקי סך ההכנסות של הכורים מאז ומעולם.

${DIFF[0]}`, `Purpose: check whether holders sit on a big profit (and have a reason to sell) or on a loss (sellers have already left). A completely different view from price, because it looks at everyone's "purchase price".

What you see: the price line coloured by on-chain risk, the teal line is on-chain risk (right axis), and two thin lines: MVRV (price divided by the average cost of all holders) and market cap divided by all miner revenue ever.

${DIFF[1]}`);
  PRE('riskbands', `המטרה: לבדוק אם מודל הסיכון באמת עובד, ולענות על השאלה "אם הסיכון היה ברמה הזאת, מה קרה למחיר אחר כך ותוך כמה זמן?".

מה רואים בגרף: כל עמודה היא רמת סיכון (0.0–0.1, 0.1–0.2 וכו'). גובה העמודה = התשואה האמצעית (חציון) של ביטקוין אחרי התקופה שבוחרים למעלה (30 יום, 90 יום או שנה), אם היא התחילה ברמה הזאת. ירוק = עלייה, אדום = ירידה. על כל עמודה כתוב גם באיזה אחוז מהמקרים המחיר עלה. העמודה הכהה עם המסגרת = הרמה של היום. הקו האפור המקווקו = כמה מהזמן ביטקוין בילה בכל רמה. מתחת לגרף יש טבלה עם כל המספרים לכל האופקים. אפשר לבחור למעלה סיכון מסכם או סיכון מחיר, ומטבע אחר.`,
    `Purpose: check whether the risk model really works, answering "if risk was at this level, what did price do next, and over what time?".

What you see: each bar is a risk level (0.0–0.1, 0.1–0.2 etc.). Bar height = bitcoin's middle (median) return over the period you pick above (30 days, 90 days or a year), starting at that level. Green = up, red = down. Each bar also says in what share of cases price rose. The dark framed bar = today's level. The grey dotted line = how much of the time bitcoin spent at each level. Under the chart is a table with every number for every horizon. You can pick summary or price risk above, and another coin.`);
  PRE('logreg', `המטרה: להראות את "קו השווי ההוגן" של ביטקוין לפי הצמיחה שלו מאז 2009, ואת הגבולות שבהם המחיר נע. זה הבסיס של סיכון המחיר.

מה רואים בגרף: קו שחור = שווי הוגן; קו אדום = תקרה (סיכון 1); קו כחול = רצפה (סיכון 0); קווים מקווקווים = סיכון 0.8 ו-0.2. הקו הצהוב הוא המחיר. מימין, הקווים ממשיכים שנה קדימה (מנוקד). הרצועה מצטמצמת עם הזמן, כי התנודות של ביטקוין קטנות בכל מחזור.`,
    `Purpose: show bitcoin's "fair value line" from its growth since 2009, and the limits price moves within. The basis of price risk.

What you see: black line = fair value; red line = ceiling (risk 1); blue line = floor (risk 0); dashed lines = risk 0.8 and 0.2. The yellow line is price. On the right, the lines continue a year ahead (dotted). The band narrows over time because bitcoin's swings shrink every cycle.`);
  PRE('stbr', `המטרה: מד קצר טווח שמזהה בועה או פאניקה. הוא לא אומר איפה אנחנו במחזור הגדול, אלא אם המחיר קפץ מהר מדי או צנח מהר מדי ביחס לחודשים האחרונים.

מה רואים בגרף: הקו הסגול = המחיר חלקי הממוצע של 20 השבועות האחרונים. 1 = בדיוק על הממוצע. מעל 1.5–2 = מתיחה חריגה (בועה), מתחת ל-0.8 = מכירת יתר. הקו הצהוב הוא המחיר.`,
    `Purpose: a short-term gauge that spots a bubble or a panic. It does not say where we are in the big cycle, only whether price jumped or dropped too fast versus recent months.

What you see: the purple line = price divided by the average of the last 20 weeks. 1 = exactly on the average. Above 1.5–2 = unusual stretch (bubble), below 0.8 = oversold. The yellow line is price.`);
  PRE('risktable', `המטרה: להשוות במבט אחד את רמת הסיכון של הרבה נכסים: קריפטו, מדדי מניות, מתכות ומניות, כדי לראות מה זול ומה יקר עכשיו.

מה רואים בטבלה: לכל נכס הציון שלו מ-0 עד 1, החץ (עלה או ירד בחודש), הציון לפני חודש ו-3 חודשים, גרף קטן של השנה האחרונה, וכמה ביטחון יש בציון (לפי כמה שנים של היסטוריה יש).`,
    `Purpose: compare at a glance the risk level of many assets: crypto, stock indices, metals and stocks, to see what is cheap and what is expensive now.

What you see in the table: each asset's 0 to 1 score, the arrow (up or down over the month), the score a month and 3 months ago, a small chart of the last year, and how much confidence the score has (by years of history).`);
  // cycles
  PRE('roibottom', `המטרה: לראות באיזה "יום" של המחזור אנחנו ולהשוות למה שקרה באותו יום במחזורים הקודמים, כדי להבין אם השיא או התחתית כבר מאחורינו.

מה רואים בגרף: כל קו הוא מחזור אחד, מהתחתית של השוק הדובי (יום 0) והלאה. הגובה = פי כמה המחיר עלה מאותה תחתית. הקו האדום העבה הוא המחזור הנוכחי.`,
    `Purpose: see which "day" of the cycle we are on and compare with that day in past cycles, to understand whether the top or the low is already behind us.

What you see: each line is one cycle, from the bear-market low (day 0) onward. Height = how many times price rose from that low. The thick red line is the current cycle.`);
  PRE('cycscen', `המטרה: לתת טווח סביר למחיר השיא ולמחיר התחתית של המחזור הבא, מכמה זוויות שונות, במקום ניחוש אחד. וגם לתרגם את זה ל-20 המטבעות הגדולים.

מה רואים בגרף: המחיר מ-2018, קו השווי ההוגן ממשיך עד 2030, הקו הירוק הוא מחיר הקנייה הממוצע של כל המחזיקים (Realized Price). המלבנים הצבעוניים מימין = טווח השיא של כל מודל בחלון הזמן הצפוי; המלבן הכחול = אזור התחתית האפשרי.`,
    `Purpose: give a reasonable range for the next cycle's peak and low from several angles, instead of one guess, and translate it to the top 20 coins.

What you see: price since 2018, the fair-value line extended to 2030, the green line is the average cost of all holders (Realized Price). The coloured boxes on the right = each model's peak range in the expected window; the blue box = the possible low zone.`);
  PRE('cycleyears', `המטרה: לבדוק אם ביטקוין מתנהג לפי "שעון" של 4 שנים, ומה השנה הבאה צפויה להיות לפי הדפוס.

מה רואים בגרף: עמודה לכל שנה = התשואה של ביטקוין באותה שנה. הצבע = סוג השנה במחזור (האלווינג, שיא, דובית, התאוששות). כוכבית = השנה הנוכחית עד היום.`,
    `Purpose: check whether bitcoin follows a 4-year "clock", and what next year should look like by the pattern.

What you see: a bar per year = bitcoin's return that year. Colour = the year's type in the cycle (halving, peak, bear, recovery). Asterisk = the current year to date.`);
  CYE('quarters', ['תשואות רבעוניות לפי שנת המחזור', 'Quarterly returns by cycle year'], ['טבלת התשואה של ביטקוין בכל רבעון מאז 2011, עם סוג השנה במחזור וחציון לכל סוג.', 'Bitcoin\'s return in every quarter since 2011, with the year\'s type in the cycle and a median per type.'],
    `מה זה: כל שורה היא שנה, וכל עמודה היא רבעון (Q1 = ינואר–מרץ, Q2 = אפריל–יוני, Q3 = יולי–ספטמבר, Q4 = אוקטובר–דצמבר). הצבע הירוק או האדום מראה עלייה או ירידה, וככל שהצבע חזק יותר התנועה גדולה יותר. בתחתית יש חציון לכל סוג שנה במחזור של 4 שנים.

איך קוראים: בנג'מין כהן משתמש בטבלה כזו כדי להראות ש"השנה הדובית" (שהיא גם שנת הבחירות האמצעיות בארה"ב: 2014, 2018, 2022, 2026) חלשה בדרך כלל עד הרבעון הרביעי, שבו נקבעה התחתית, והרבעון הראשון של השנה שאחריה היה חיובי.

קריטריונים להצלחה: הדפוס "עובד" אם גם ב-2026 התחתית תיקבע עד סוף השנה ו-Q1 2027 יהיה חיובי.

מגבלות: רק 3–4 דוגמאות לכל רבעון ולכל סוג שנה. זה דפוס סטטיסטי, לא חוק, והוא יכול להשתנות בגלל קרנות ה-ETF והמוסדיים.`,
    `What it is: each row is a year and each column a quarter (Q1 = Jan–Mar, Q2 = Apr–Jun, Q3 = Jul–Sep, Q4 = Oct–Dec). Green or red shows a rise or a fall; the stronger the colour, the bigger the move. At the bottom is a median for each type of year in the 4-year cycle.

How to read it: Benjamin Cowen uses a table like this to show that the "bear year" (also the US midterm election year: 2014, 2018, 2022, 2026) is usually weak until Q4, when the low formed, and Q1 of the following year was positive.

Success criteria: the pattern "works" if in 2026 too the low forms by year end and Q1 2027 is positive.

Limits: only 3–4 examples per quarter and year type. A statistical pattern, not a law, and ETFs and institutions can change it.`);
  PRE('quarters', `המטרה: לראות מה קרה היסטורית בכל רבעון, ובמיוחד ברבעון הנוכחי וברבעון הבא, לפי סוג השנה במחזור.

מה רואים: טבלה של תשואות רבעוניות. כוכבית (*) = רבעון שעוד לא הסתיים. השורות "חציון" בתחתית מסכמות כל סוג שנה.`,
    `Purpose: see what happened historically in each quarter, especially this quarter and the next, by the year's type in the cycle.

What you see: a table of quarterly returns. An asterisk (*) = a quarter not finished yet. The "Median" rows at the bottom sum up each year type.`);
  CYE('capvol', ['נפח כניעה (Capitulation Volume)', 'Capitulation volume'], ['נפח המסחר השבועי בבורסות ביחס לחציון של השנה האחרונה, עם סימון של שבועות כניעה.', 'Weekly exchange volume relative to its 1-year median, with capitulation weeks marked.'],
    `מה זה: לכל יום מחשבים את נפח המסחר בבורסות ב-7 הימים האחרונים ומחלקים בחציון של השנה האחרונה. 1 = נפח רגיל, 2 = כפול מהרגיל.

איך קוראים: בנג'מין כהן מחפש "כניעה בנפח גבוה" (High-Volume Capitulation): שבוע של ירידה חדה עם נפח פי 2 ומעלה, כשהמוכרים האחרונים נשברים. עמודה אדומה = שבוע כזה. עמודה ירוקה = נפח גבוה בשבוע עולה. נפח נמוך לאורך זמן = אדישות, שאופיינית לבסיס שאחרי תחתית.

קריטריונים להצלחה: המדד "עובד" אם תחתיות מקומיות נוצרות סמוך לעמודות האדומות. בנתונים האלה זה לא תמיד קרה (למשל במרץ 2020 ובשפל של 2022 הנפח לא עבר פי 2), ולכן כדאי להשתמש בו רק יחד עם מדדים אחרים.

מגבלות: הנפח מגיע מ-blockchain.com ומכסה רק חלק מהבורסות. כניעה אחת לא מבטיחה תחתית: לרוב היו כמה לפני שהשוק התייצב.`,
    `What it is: each day we take exchange volume over the last 7 days and divide by its median over the past year. 1 = normal volume, 2 = double the usual.

How to read it: Benjamin Cowen looks for "high-volume capitulation": a week of sharp falls on 2× volume or more, when the last sellers break. Red bar = such a week. Green bar = high volume in a rising week. Long stretches of low volume = apathy, typical of the base after a low.

Success criteria: it "works" if local lows form near the red bars. In this data that did not always happen (in March 2020 and at the 2022 low volume stayed under 2×), so use it only together with other indicators.

Limits: volume comes from blockchain.com and covers only some exchanges. One capitulation does not guarantee a low: usually there were several before the market settled.`);
  PRE('capvol', `המטרה: לזהות שבועות של כניעה בנפח גבוה, שבהם היסטורית נוצרו תחתיות מקומיות.

מה רואים בגרף: עמודות = נפח שבועי ביחס לחציון השנתי (ציר שמאלי). קו אדום מנוקד = פי 2. קו שחור = מחיר ביטקוין (ציר ימני, לוגריתמי).`,
    `Purpose: spot high-volume capitulation weeks, where local lows formed historically.

What you see: bars = weekly volume relative to the 1-year median (left axis). Red dotted line = 2×. Black line = bitcoin's price (right axis, log).`);
  CYE('feesrisk', ['סיכון עמלות (Transaction Fees Risk)', 'Transaction fees risk'], ['כמה גבוהות העמלות ברשת ביטקוין ביחס לקו המגמה ארוך הטווח שלהן, בסקלה של 0 עד 1, ומחיר ביטקוין צבוע לפיו.', 'How high bitcoin network fees are against their long-term trend, on a 0–1 scale, with the price coloured by it.'],
    `מה זה: כשהרבה אנשים רוצים לשלוח ביטקוין באותו זמן, הם מתחרים על מקום בבלוק והעמלות קופצות. בנג'מין כהן משתמש בעמלות כמדד להתלהבות: עמלות קיצוניות = עומס והתלהבות, עמלות נמוכות = אדישות. אצלנו לוקחים את סך העמלות בדולרים (ממוצע 30 יום), משווים לקו מגמה לוגריתמי ארוך טווח, וממירים לסקלה של 0 עד 1.

איך קוראים: מתחת ל-0.4 = אין התלהבות ברשת (מתאים לשוק דובי ולבסיס). מעל 0.7 = עומס חריג, שהיסטורית הופיע ליד שיאים מקומיים (סוף 2017, אפריל 2021, אפריל 2024).

קריטריונים להצלחה: המדד "עובד" אם קפיצות לסיכון גבוה מופיעות סמוך לשיאים, וסיכון נמוך מאפיין תקופות של בסיס ותחתיות.

מגבלות: בשיא נובמבר 2021 העמלות לא היו גבוהות, כי חלק מהפעילות עבר לרשתות אחרות. לכן זה מדד משלים, לא אות שיא בפני עצמו. המודל שלנו בהשראת כהן, לא הנוסחה שלו.`,
    `What it is: when many people want to send bitcoin at once, they compete for block space and fees jump. Benjamin Cowen uses fees as an excitement gauge: extreme fees = congestion and euphoria, low fees = apathy. We take total fees in USD (30-day average), compare them with a long-term logarithmic trend, and convert to a 0–1 scale.

How to read it: below 0.4 = no excitement on the network (fits bear markets and bases). Above 0.7 = unusual congestion, which historically came near local tops (late 2017, April 2021, April 2024).

Success criteria: it "works" if jumps to high risk come near tops, and low risk marks bases and bottoms.

Limits: at the November 2021 top fees were not high, as some activity had moved to other networks. So it is a supporting gauge, not a top signal on its own. Our model is inspired by Cowen, not his formula.`);
  PRE('feesrisk', `המטרה: לראות אם יש התלהבות או אדישות ברשת ביטקוין עצמה, לפי העמלות.

מה רואים בגרף: למעלה, מחיר ביטקוין (לוגריתמי) כשכל נקודה צבועה לפי סיכון העמלות: כחול = נמוך מאוד, ירוק = נמוך, צהוב = רגיל, כתום = גבוה, אדום = קיצוני. למטה, קו סיכון העמלות עצמו (0 עד 1).`,
    `Purpose: see whether there is excitement or apathy on the bitcoin network itself, from fees.

What you see: top, bitcoin's price (log) with each point coloured by fees risk: blue = very low, green = low, yellow = normal, orange = high, red = extreme. Bottom, the fees-risk line itself (0 to 1).`);
  CYE('breadth', ['רוחב שוק (Market Breadth)', 'Market breadth'], ['כמה אחוזים מכ-65 המטבעות הגדולים נסחרים מעל הממוצע הנע של 200 יום שלהם, מול מחיר ביטקוין.', 'What share of ~65 large coins trade above their own 200-day moving average, against bitcoin\'s price.'],
    `מה זה: לכל מטבע מבין כ-65 המטבעות הגדולים בודקים אם המחיר שלו מעל הממוצע של 200 הימים האחרונים שלו, כלומר אם הוא במגמת עלייה ארוכה. הקו מראה את האחוז מהמטבעות שבמגמת עלייה. אפשר להציג גם את הגרסה הקצרה (ממוצע 50 יום) בלחיצה על המקרא.

איך קוראים: בנג'מין כהן בודק אם עלייה היא "רחבה" (רוב השוק משתתף) או "צרה" (רק כמה מטבעות). מתחת ל-20% = כמעט כל השוק בירידה, מכירות יתר. מעל 80% = כמעט הכל עולה, שוק מתוח.

קריטריונים להצלחה: המדד "עובד" אם תחתיות נבנות כשהרוחב נמוך מאוד ומתחיל לעלות, ושיאים מקומיים מגיעים ברוחב קיצוני.

מגבלות: רק מטבעות שעדיין קיימים היום, ולכן יש הטיית שורדים. רוחב נמוך יכול להימשך חודשים בשוק דובי.`,
    `What it is: for each of ~65 large coins we check whether its price is above its own 200-day average, i.e. in a long uptrend. The line shows the share of coins in an uptrend. The short version (50-day average) can be shown by clicking the legend.

How to read it: Benjamin Cowen checks whether a rally is "broad" (most of the market joins) or "narrow" (only a few coins). Below 20% = almost the whole market falling, oversold. Above 80% = almost everything rising, a stretched market.

Success criteria: it "works" if lows form when breadth is very low and starts rising, and local tops come at extreme breadth.

Limits: only coins that still exist today, so there is survivorship bias. Low breadth can last months in a bear market.`);
  PRE('breadth', `המטרה: לדעת אם השוק כולו במגמת עלייה או ירידה, ולא רק ביטקוין.

מה רואים בגרף: הקו הסגול = אחוז המטבעות מעל הממוצע של 200 יום (ציר שמאלי). קווים מנוקדים ב-20% (ירוק) וב-80% (אדום). הקו השחור = מחיר ביטקוין (ציר ימני, לוגריתמי).`,
    `Purpose: know whether the whole market is in an uptrend or a downtrend, not just bitcoin.

What you see: purple line = share of coins above their 200-day average (left axis). Dotted lines at 20% (green) and 80% (red). Black line = bitcoin's price (right axis, log).`);
  CYE('etfflow', ['תנועות כסף בקרנות ה-ETF על ביטקוין (Spot ETF Flows)', 'Spot bitcoin ETF flows'], ['הכניסות והיציאות היומיות של כל קרנות ה-ETF הספוט על ביטקוין בארה"ב, וכמה ביטקוין הן מחזיקות יחד.', 'Daily inflows and outflows of all US spot bitcoin ETFs, and how much bitcoin they hold together.'],
    `מה זה: מאז ינואר 2024 קרנות ETF בארה"ב (BlackRock, Fidelity ועוד) קונות ביטקוין אמיתי עבור המשקיעים שלהן. כשמשקיעים מכניסים כסף, הקרן קונה ביטקוין (כניסה, עמודה ירוקה). כשהם מוציאים, היא מוכרת (יציאה, עמודה אדומה). הקו הכחול = כמה ביטקוין כל הקרנות מחזיקות יחד.

איך קוראים: בנג'מין כהן עוקב אחרי יציאות מהקרנות בזמן ירידות. רצף של יציאות = מוסדיים מקטינים חשיפה, וזה מאריך תיקונים. מעבר עקבי לכניסות = חזרה של הביקוש.

קריטריונים להצלחה: המדד "עובד" אם רצפי כניסות גדולים מלווים עליות, ורצפי יציאות מלווים ירידות.

מגבלות: רק קרנות ספוט בארה"ב. הנתון מתפרסם פעם ביום, אחרי סגירת המסחר בארה"ב, ואין נתון בסופי שבוע ובחגים.`,
    `What it is: since January 2024 US ETFs (BlackRock, Fidelity and others) buy real bitcoin for their investors. When investors put money in, the fund buys bitcoin (inflow, green bar). When they take money out, it sells (outflow, red bar). The blue line = how much bitcoin all the funds hold together.

How to read it: Benjamin Cowen watches ETF outflows during declines. A streak of outflows = institutions cutting exposure, which extends corrections. A steady switch to inflows = demand returning.

Success criteria: it "works" if big inflow streaks accompany rallies and outflow streaks accompany declines.

Limits: US spot funds only. Published once a day after the US close; no data on weekends and holidays.`);
  PRE('etfflow', `המטרה: לראות אם המוסדיים קונים או מוכרים ביטקוין דרך הקרנות.

מה רואים בגרף: עמודות = זרימה יומית בביטקוין (ירוק = כניסה, אדום = יציאה, ציר שמאלי). קו כחול = סך הביטקוין בכל הקרנות (ציר ימני).`,
    `Purpose: see whether institutions are buying or selling bitcoin through the funds.

What you see: bars = daily flow in BTC (green = inflow, red = outflow, left axis). Blue line = total BTC in all funds (right axis).`);
  PRE('dayssince', `המטרה: לזהות מתי השוק נכנס לתיקון עמוק או לשוק דובי (ירידה של 30% ומעלה מהשיא השנתי), כמה זמן זה נמשך בעבר, ומתי יוצאים מזה.

מה רואים בגרף: למעלה, המחיר עם רקע אדום בכל תקופה שבה הוא היה 30% ויותר מתחת לשיא של השנה. למטה, כמה המחיר מתחת לשיא השנתי בכל יום. מתחת לגרף יש טבלה של כל התקופות האלה: מתי התחילו, כמה נמשכו וכמה עמוק ירדו.`,
    `Purpose: spot when the market entered a deep correction or bear market (a 30%+ fall from the yearly high), how long it lasted before, and when it ends.

What you see: on top, price with a red background whenever it was 30%+ below its yearly high. Below, how far price is under the yearly high each day. Under the chart is a table of every such period: when it started, how long it lasted and how deep it went.`);
  PRE('totalcap', `המטרה: לבדוק אם כל שוק הקריפטו (לא רק ביטקוין) זול או יקר ביחס למגמה ארוכת הטווח שלו.

מה רואים בגרף: הקו הסגול = שווי כל שוק הקריפטו. הקו השחור = קו המגמה, ומעליו ומתחתיו רצועות: אדום (‎+2) = בועה, כחול (‎-2) = זול מאוד.`,
    `Purpose: check whether the whole crypto market (not just bitcoin) is cheap or expensive versus its long-term trend.

What you see: the purple line = the value of the whole crypto market. The black line = the trend, with bands above and below: red (+2) = bubble, blue (-2) = very cheap.`);
  PRE('corrtable', `המטרה: להבין "עם מי" ביטקוין זז עכשיו: האם הוא מתנהג כמו מניות טכנולוגיה, כמו זהב, או בניגוד לדולר. זה עוזר לדעת אילו חדשות מחוץ לקריפטו ישפיעו עליו.

מה רואים בגרף: עמודה לכל נכס. ימינה (ירוק) = זז יחד עם ביטקוין, שמאלה (אדום) = זז הפוך. העמודה = 90 יום, יהלום = 30 יום, עיגול = שנה.`,
    `Purpose: understand "who" bitcoin moves with right now: like tech stocks, like gold, or against the dollar. It helps to know which non-crypto news will affect it.

What you see: a bar per asset. Right (green) = moves with bitcoin, left (red) = moves opposite. Bar = 90 days, diamond = 30 days, ring = 1 year.`);
  // projections
  PRE('modelboard', `המטרה: לרכז את כל מודלי המחיר במקום אחד, לראות מה כל אחד אומר היום, ובאיזה מהם אפשר לסמוך.

מה רואים בגרף: עמודה לכל מודל = הציון שלו מ-0 עד 1 (0 = ביטקוין הכי זול אי פעם ביחס למודל הזה). מתחת, טבלה: השווי ההוגן שכל מודל נותן להיום (איפה קו המגמה שלו עובר היום, לא תחזית ולא שיא), כמה המחיר בפועל רחוק ממנו, ועד כמה המודל אמין.`,
    `Purpose: bring every price model into one place, see what each says today, and which can be trusted.

What you see: a bar per model = its 0 to 1 score (0 = bitcoin is the cheapest ever versus this model). Below, a table: the fair value each model gives for today (where its trend line passes today, not a forecast and not a peak), how far the actual price is from it, and how reliable the model is.`);
  PRE('powerlaw', `המטרה: להראות את "חוק החזקה": הרעיון שביטקוין צומח בקצב שמאט עם הזמן, אבל יציב לאורך כל ההיסטוריה, ולתת רצפה, קו הוגן ותקרה לכל תאריך.

מה רואים בגרף: שלושה קווים: תמיכה (התחתון, המחיר כמעט אף פעם לא ירד מתחתיו), קו הוגן (האמצעי) והתנגדות (העליון, אזור השיאים). המחיר נע ביניהם. הקווים ממשיכים לעתיד.`,
    `Purpose: show the "power law": the idea that bitcoin grows at a pace that slows over time but has been steady through all its history, giving a floor, a fair line and a ceiling for every date.

What you see: three lines: support (bottom, price almost never fell below it), fair line (middle) and resistance (top, the zone of tops). Price moves between them. The lines extend into the future.`);
  PRE('plosc', `המטרה: להפוך את חוק החזקה למד פשוט: כמה המחיר רחוק מהקו ההוגן, כך שקל לראות שיאים ותחתיות.

מה רואים בגרף: קו אחד שמתנדנד סביב 0. 0 = המחיר על הקו ההוגן. מעל 0 = יקר מהקו (השיאים היו למעלה), מתחת ל-0 = זול (התחתיות היו למטה).`,
    `Purpose: turn the power law into a simple gauge: how far price is from the fair line, so tops and lows are easy to see.

What you see: one line swinging around 0. 0 = price on the fair line. Above 0 = dearer than the line (tops were up there), below 0 = cheaper (lows were down there).`);
  PRE('rainbow', `המטרה: דרך ויזואלית ופשוטה לראות אם ביטקוין "זול" או "יקר" ביחס לצמיחה ארוכת הטווח, בצבעים.

מה רואים בגרף: פסים צבעוניים שעולים עם הזמן, מכחול-סגול (זול מאוד, "מכירת חיסול") ועד אדום (בועה). הקו של המחיר עובר דרכם, והפס שבו הוא נמצא היום אומר את המצב.`,
    `Purpose: a simple visual way to see whether bitcoin is "cheap" or "expensive" versus long-term growth, in colours.

What you see: coloured bands rising over time, from blue-purple (very cheap, "fire sale") to red (bubble). The price line runs through them, and the band it sits in today tells the state.`);
  PRE('s2f', `המטרה: מודל מפורסם מ-2019 שקשר את מחיר ביטקוין למחסור שלו (כמה ביטקוין קיים לעומת כמה נכרה בשנה), וחזה קפיצה אחרי כל האלווינג.

מה רואים בגרף: קו המודל (שקופץ אחרי כל האלווינג) והמחיר. עד 2021 המחיר עקב אחריו, ומאז הוא רחוק מתחתיו. אנחנו מציגים אותו להיסטוריה, כי הוא נשבר.`,
    `Purpose: a famous 2019 model that tied bitcoin's price to its scarcity (how much exists versus how much is mined a year) and predicted a jump after every halving.

What you see: the model line (jumping after each halving) and price. Until 2021 price followed it; since then it is far below. We show it for history, because it broke.`);
  PRE('s2fratio', `המטרה: לראות במספר אחד כמה המחיר רחוק ממודל ה-S2F.

מה רואים בגרף: היחס בין המחיר למודל. 1 = המחיר בדיוק על המודל, 0.5 = חצי ממנו. מאז 2022 היחס נמוך מ-1 כמעט כל הזמן, וזו הסיבה שהמודל נחשב שבור.`,
    `Purpose: see in one number how far price is from the S2F model.

What you see: the ratio of price to the model. 1 = price exactly on the model, 0.5 = half of it. Since 2022 the ratio has been below 1 almost all the time, which is why the model is considered broken.`);
  PRE('cycle', `המטרה: לשאול "מה אם המחזור הנוכחי יתנהג כמו הקודמים?" ולצייר את המסלול שיוצא מזה קדימה.

מה רואים בגרף: המחיר בפועל, ומימין הקרנה: אותם אחוזי עלייה וירידה של מחזורי 2016 ו-2020, מאותה נקודה אחרי ההאלווינג. מסומנים התחתית והשיא שיוצאים מההקרנה.`,
    `Purpose: ask "what if the current cycle behaves like the previous ones?" and draw the path that comes out of it.

What you see: the actual price and, on the right, a projection: the same percentage rises and falls of the 2016 and 2020 cycles, from the same point after the halving. The projected low and top are marked.`);
  PRE('cycle2012', `המטרה: כמו "חזרת מחזור", אבל לפי מחזור 2012 בלבד, שהיה החזק ביותר. מראה את התרחיש האופטימי ביותר.

מה רואים בגרף: המחיר וההקרנה לפי האחוזים של 2012–2016, עם התחתית והשיא המסומנים.`,
    `Purpose: like "Cycle repeat", but by the 2012 cycle alone, the strongest ever. It shows the most optimistic scenario.

What you see: price and the projection by the 2012–2016 percentages, with the low and top marked.`);
  PRE('models', `המטרה: לראות את כל המודלים על אותו גרף, כדי לראות איפה הם מסכימים ואיפה רחוקים זה מזה.

מה רואים בגרף: כמה קווים, כל אחד מודל אחר (חוק החזקה, Rainbow, S2F ועוד), והמחיר. בתיבה למעלה, טבלה עם המחיר שכל מודל נותן להיום.`,
    `Purpose: see all models on one chart, to see where they agree and where they are far apart.

What you see: several lines, each a different model (power law, Rainbow, S2F and more), and price. The box above has a table with the price each model gives for today.`);
  PRE('pltable', `המטרה: לתת מספרים מוחשיים: איפה יעברו קווי חוק החזקה בשנים הבאות.

מה רואים בטבלה: לכל 1 בינואר בעשר השנים הבאות: התמיכה (רצפה), הקו ההוגן וההתנגדות (תקרה). זה לא אומר מתי המחיר יגיע לשם, רק איפה הקווים יעברו.`,
    `Purpose: give concrete numbers: where the power-law lines will pass in the coming years.

What you see in the table: for each January 1 of the next ten years: support (floor), the fair line and resistance (ceiling). It does not say when price will get there, only where the lines will pass.`);
  // ----- "המטרה" + "מה רואים בגרף" for every remaining chart (2026-12-02). [purpose he, what-you-see he, purpose en, what-you-see en]
  const PU = {
    wma200: ['למצוא את "הרצפה" ההיסטורית של ביטקוין: הקו שהמחיר כמעט אף פעם לא ירד מתחתיו בשווקים דוביים.', 'המחיר והקו של הממוצע של 200 שבועות. כשהמחיר נוגע בקו או יורד מתחתיו, היסטורית זה היה אזור תחתית.', 'Find bitcoin\'s historical "floor": the line price almost never fell below in bear markets.', 'Price and the 200-week average line. When price touches or dips below it, historically that was a bottom zone.'],
    wmagrowth: ['לראות כמה מהר עולה הרצפה ארוכת הטווח (ממוצע 200 שבועות). קפיצה חדה בקצב שלה הופיעה קרוב לשיאים.', 'קצב השינוי החודשי של ממוצע 200 השבועות באחוזים, מול המחיר.', 'See how fast the long-term floor (200-week average) is rising. A sharp jump in its pace appeared near tops.', 'The monthly % change of the 200-week average, against price.'],
    mayer: ['לדעת אם המחיר יקר או זול ביחס לממוצע של 200 הימים האחרונים, במספר אחד.', 'קו אחד: המחיר חלקי הממוצע של 200 יום. 1 = על הממוצע, מתחת ל-0.8 = זול, מעל 2.4 = יקר.', 'Tell in one number whether price is expensive or cheap versus the last 200 days\' average.', 'One line: price divided by the 200-day average. 1 = on the average, below 0.8 = cheap, above 2.4 = expensive.'],
    mayerbands: ['לראות את רמות ה-Mayer Multiple כמחירים בדולרים, ולא כיחס.', 'המחיר, הממוצע של 200 יום, וקווים של פי 0.8 (זול) ופי 2.4 (יקר) ממנו.', 'See the Mayer Multiple levels as dollar prices rather than a ratio.', 'Price, the 200-day average, and lines at 0.8x (cheap) and 2.4x (expensive) of it.'],
    pi: ['לזהות את שיא המחזור בזמן אמת, לפי חצייה בין שני ממוצעים.', 'שני ממוצעים: של 111 יום ופי 2 מהממוצע של 350 יום. כשהראשון חוצה את השני מלמטה למעלה, זה סימן שיא.', 'Spot the cycle top in real time from a crossing of two averages.', 'Two averages: the 111-day and 2x the 350-day. When the first crosses above the second, it marks a top.'],
    ma2y: ['לתת אזור קנייה ואזור מכירה פשוטים לטווח ארוך.', 'המחיר, הממוצע של שנתיים (ירוק) ופי 5 ממנו (אדום). מתחת לירוק = אזור קנייה, מעל לאדום = אזור מכירה.', 'Give simple long-term buy and sell zones.', 'Price, the 2-year average (green) and 5x it (red). Below green = buy zone, above red = sell zone.'],
    golden: ['לנבא איפה שיאי מחזור עלולים להיעצר, לפי מכפילים של ממוצע 350 יום.', 'המחיר וקווים של ממוצע 350 יום כפול 1.6, 2, 3 ו-5. כל שיא נעצר ליד קו נמוך יותר מהקודם.', 'Anticipate where cycle tops may stop, from multiples of the 350-day average.', 'Price and lines of the 350-day average times 1.6, 2, 3 and 5. Each top stopped near a lower line than the last.'],
    bmsb: ['לדעת אם השוק השורי בריא: בשוק שורי המחיר נשען על הרצועה הזאת, ושבירה שלה מאותתת חולשה.', 'המחיר ורצועה בין ממוצע 20 שבועות לממוצע אקספוננציאלי 21 שבועות. מעל הרצועה = שורי, מתחת = חולשה.', 'Tell whether a bull market is healthy: in bull markets price leans on this band, and breaking it signals weakness.', 'Price and a band between the 20-week average and the 21-week exponential average. Above = bullish, below = weakness.'],
    goldencross: ['לזהות שינוי מגמה בינוני לפי חציות בין ממוצע 50 ל-200 יום.', 'המחיר, ממוצע 50 ו-200 יום, וסימונים: GC (חצייה כלפי מעלה, חיובי) ו-DC (חצייה כלפי מטה, שלילי).', 'Spot a medium-term trend change from crossings of the 50- and 200-day averages.', 'Price, the 50- and 200-day averages, and marks: GC (cross up, positive) and DC (cross down, negative).'],
    wma100: ['לראות את המגמה הבינונית-ארוכה לצד הרצפה של 200 שבועות.', 'המחיר, ממוצע 100 שבועות וממוצע 200 שבועות.', 'See the medium-long trend next to the 200-week floor.', 'Price, the 100-week and the 200-week averages.'],
    ma1y: ['לבדוק אם המחיר מעל או מתחת לממוצע של השנה האחרונה, סימן פשוט למגמה.', 'המחיר וממוצע 365 יום. מעל = מגמה עולה, מתחת = יורדת.', 'Check whether price is above or below the last year\'s average, a simple trend sign.', 'Price and the 365-day average. Above = uptrend, below = downtrend.'],
    ma4y: ['למדוד כמה ביטקוין הניב במחזור אחד שלם (4 שנים).', 'קו אחד: המחיר היום חלקי המחיר לפני 4 שנים. מעל 1 = מי שקנה לפני 4 שנים ברווח.', 'Measure what bitcoin returned over one full cycle (4 years).', 'One line: today\'s price divided by the price 4 years earlier. Above 1 = a 4-year-old purchase is in profit.'],
    emaribbon: ['לראות במבט אחד את עוצמת המגמה: כשכל הממוצעים מסודרים ומתרחקים, המגמה חזקה.', 'המחיר ושמונה ממוצעים אקספוננציאליים מ-20 עד 200 יום, ב"סרט" צבעוני.', 'See trend strength at a glance: when all averages line up and spread, the trend is strong.', 'Price and eight exponential averages from 20 to 200 days, as a coloured ribbon.'],
    madist: ['לדעת כמה המחיר "מתוח" מעל או מתחת לממוצעים, כדי לזהות קיצון.', 'שני קווים: המרחק באחוזים מממוצע 50 יום ומממוצע 200 יום.', 'Know how "stretched" price is above or below its averages, to spot extremes.', 'Two lines: the % distance from the 50-day and the 200-day averages.'],
    rsid: ['לזהות קנייה או מכירה מוגזמת בטווח הקצר (ימים).', 'קו RSI בין 0 ל-100. מעל 70 = קנייה מוגזמת, מתחת ל-30 = מכירה מוגזמת.', 'Spot short-term (days) overbought or oversold conditions.', 'An RSI line from 0 to 100. Above 70 = overbought, below 30 = oversold.'],
    rsiw: ['אותו רעיון של RSI, לטווח של שבועות.', 'RSI על נרות שבועיים, 0 עד 100. בשיאי מחזור הוא היה מעל 80–90.', 'The same RSI idea, over weeks.', 'RSI on weekly candles, 0 to 100. At cycle tops it was above 80–90.'],
    rsim: ['RSI לתמונה הגדולה של המחזור, בנרות חודשיים.', 'RSI חודשי, 0 עד 100. שיאי מחזור היו מעל 90, תחתיות סביב 30–40.', 'RSI for the big cycle picture, on monthly candles.', 'Monthly RSI, 0 to 100. Cycle tops were above 90, lows around 30–40.'],
    macdw: ['לזהות שינוי מומנטום (תאוצה) של המחיר.', 'קו MACD, קו סיגנל, והיסטוגרמה (עמודות). חציית הקווים כלפי מעלה = מומנטום חיובי.', 'Spot a change in price momentum.', 'The MACD line, the signal line and a histogram (bars). The lines crossing up = positive momentum.'],
    stochrsi: ['גרסה רגישה של RSI לטווח הקצר מאוד.', 'קו בין 0 ל-1: איפה ה-RSI נמצא בטווח של 14 הימים האחרונים. מעל 0.8 = חם, מתחת ל-0.2 = קר.', 'A sensitive RSI version for the very short term.', 'A line from 0 to 1: where RSI sits in its last 14-day range. Above 0.8 = hot, below 0.2 = cold.'],
    boll: ['לזהות מתי המחיר חרג מהטווח הרגיל שלו, ומתי צפויה תנועה גדולה.', 'המחיר, ממוצע 20 יום, ושתי רצועות (2 סטיות תקן). נגיעה ברצועה = מתיחה; רצועות צרות = שקט לפני תנועה.', 'Spot when price left its normal range, and when a big move may come.', 'Price, the 20-day average and two bands (2 standard deviations). Touching a band = stretch; narrow bands = calm before a move.'],
    bbw: ['למדוד את התנודתיות בפשטות, כדי לזהות "שקט לפני סערה".', 'רוחב רצועות בולינג\'ר באחוזים. ערך נמוך מאוד הקדים לעיתים קרובות תנועה חדה.', 'Measure volatility simply, to spot the "calm before the storm".', 'Bollinger band width in %. Very low values often came before a sharp move.'],
    vol30: ['לדעת כמה ביטקוין "קופצני" עכשיו, בחודש האחרון.', 'התנודתיות השנתית מחושבת מ-30 הימים האחרונים, באחוזים.', 'Know how "jumpy" bitcoin is now, over the last month.', 'Annualised volatility from the last 30 days, in %.'],
    vol365: ['לראות את מגמת התנודתיות לאורך שנים: ביטקוין נעשה רגוע יותר עם הזמן.', 'התנודתיות השנתית מחושבת משנה שלמה, באחוזים.', 'See the volatility trend over years: bitcoin has calmed down over time.', 'Annualised volatility from a full year, in %.'],
    sharpe: ['לבדוק כמה תשואה ביטקוין נתן על כל יחידת סיכון.', 'קו Sharpe שנתי. מעל 1 = תשואה טובה ביחס לתנודתיות, מתחת ל-0 = הפסד.', 'Check how much return bitcoin gave per unit of risk.', 'The annual Sharpe line. Above 1 = good return for the volatility, below 0 = loss.'],
    sortino: ['כמו Sharpe, אבל סופר רק תנודות כלפי מטה, שהן הסיכון האמיתי למשקיע.', 'קו Sortino שנתי. גבוה יותר = תשואה טובה יותר ביחס לירידות.', 'Like Sharpe, but counts only downside swings, the real risk to an investor.', 'The annual Sortino line. Higher = better return relative to falls.'],
    roi1y: ['לראות אם מי שקנה לפני שנה בדיוק מרוויח או מפסיד, בכל יום בהיסטוריה.', 'קו התשואה של שנה באחוזים. מעל 0 = רווח, מתחת = הפסד. בשיאים הוא היה מאות אחוזים.', 'See whether someone who bought exactly a year earlier is in profit or loss, on every day in history.', 'The 1-year return line in %. Above 0 = profit, below = loss. At tops it reached hundreds of %.'],
    cagr4y: ['למדוד את התשואה השנתית "האמיתית" לטווח ארוך, אחרי מחזור שלם.', 'התשואה השנתית הממוצעת של מי שהחזיק 4 שנים. רואים שהיא יורדת עם השנים.', 'Measure the "real" long-term yearly return after a full cycle.', 'The average yearly return of a 4-year holder. It falls over the years.'],
    zprice: ['לדעת כמה המחיר חריג ביחס לשנה האחרונה.', 'קו Z: 0 = על הממוצע השנתי, מעל 2 = חריג כלפי מעלה, מתחת ל-2- = חריג כלפי מטה.', 'Know how unusual price is versus the last year.', 'A Z line: 0 = on the yearly average, above 2 = unusually high, below -2 = unusually low.'],
    realized: ['לדעת מה מחיר הקנייה הממוצע של כל מי שמחזיק ביטקוין, רצפה טבעית בשוק.', 'המחיר וה-Realized Price. מתחת לקו = רוב המחזיקים בהפסד, וזה היה אזור התחתיות.', 'Know the average purchase price of everyone holding bitcoin, a natural floor.', 'Price and the Realized Price. Below the line = most holders at a loss, which was the zone of lows.'],
    rcap: ['להשוות את שווי ביטקוין לפי המחיר היום לשווי לפי המחיר שבו כל מטבע נקנה.', 'שני קווים: שווי שוק (לפי מחיר היום) ושווי ממומש (לפי מחיר הקנייה). הפער ביניהם = הרווח של השוק.', 'Compare bitcoin\'s value at today\'s price with its value at each coin\'s purchase price.', 'Two lines: market cap (today\'s price) and realized cap (purchase price). The gap = the market\'s profit.'],
    mvrv: ['לדעת אם המחזיקים בממוצע ברווח גדול (סכנת מכירה) או בהפסד (תחתית).', 'קו MVRV. 1 = המחיר שווה למחיר הקנייה הממוצע. מתחת ל-1 = תחתיות, מעל 3.5 = שיאים.', 'Tell whether holders are on average at a big profit (selling risk) or a loss (bottom).', 'The MVRV line. 1 = price equals the average cost. Below 1 = lows, above 3.5 = tops.'],
    mvrvz: ['גרסה מנורמלת של MVRV שמסמנת שיאים ותחתיות בצורה חדה יותר.', 'קו Z. מתחת ל-0 = אזור תחתיות, מעל 7 = אזור שיאים (השיאים האחרונים נמוכים יותר).', 'A normalised MVRV that marks tops and lows more sharply.', 'A Z line. Below 0 = zone of lows, above 7 = zone of tops (recent tops lower).'],
    nupl: ['לראות איזה חלק משווי השוק הוא רווח על הנייר, וכך את "מצב הרוח" של המחזיקים.', 'קו בין -1 ל-1 בצבעים: כניעה (אדום, הפסד), תקווה, אופטימיות, אמונה, אופוריה (רווח ענק).', 'See what share of market value is paper profit, and so holders\' "mood".', 'A line from -1 to 1 in colours: capitulation (loss), hope, optimism, belief, euphoria (huge profit).'],
    mvrvbands: ['להפוך את רמות ה-MVRV למחירים בדולרים.', 'המחיר וה-Realized Price כפול 1, 2 ו-3.5: רצפה, אמצע ואזור שיא.', 'Turn the MVRV levels into dollar prices.', 'Price and the Realized Price times 1, 2 and 3.5: floor, middle and top zone.'],
    deltatop: ['לתת רמות מחיר לתחתית ולשיא לפי נתוני בלוקצ\'יין.', 'המחיר, קו Delta (תחתית היסטורית) וקו Top (שיא היסטורי).', 'Give price levels for the low and the top from blockchain data.', 'Price, the Delta line (historical low) and the Top line (historical top).'],
    thermocap: ['להשוות את שווי ביטקוין לכל מה שהושקע באבטחת הרשת (הכנסות הכורים).', 'שני קווים: שווי השוק ו-Thermocap (סך כל ההכנסות של הכורים אי פעם).', 'Compare bitcoin\'s value with everything spent securing the network (miner revenue).', 'Two lines: market cap and Thermocap (all miner revenue ever).'],
    thermomult: ['לראות אם המחיר יקר ביחס להשקעה המצטברת של הכורים.', 'קו אחד: המחיר חלקי Thermocap. ערכים גבוהים היו בשיאים.', 'See whether price is expensive versus the miners\' cumulative investment.', 'One line: price divided by Thermocap. High values came at tops.'],
    nvt: ['לבדוק אם שווי הרשת מוצדק לפי השימוש בה, כמו מכפיל רווח במניות.', 'קו NVT: שווי השוק חלקי נפח הטרנזקציות. גבוה = שווי גבוה ביחס לשימוש.', 'Check whether network value is justified by its use, like a P/E ratio for stocks.', 'The NVT line: market cap divided by transaction volume. High = value high versus use.'],
    nvts: ['גרסה יציבה יותר של NVT, שמתאימה יותר לזיהוי קיצונים.', 'קו NVT Signal (עם ממוצע 90 יום לנפח). ערכים גבוהים הופיעו לפני ירידות.', 'A steadier NVT, better for spotting extremes.', 'The NVT Signal line (90-day average volume). High values came before falls.'],
    ntx: ['לראות כמה משתמשים ברשת בפועל.', 'מספר הטרנזקציות ביום וממוצע של 30 יום.', 'See how much the network is actually used.', 'Daily transactions and a 30-day average.'],
    addresses: ['למדוד את הפעילות ברשת לפי מספר המשתתפים.', 'מספר הכתובות הפעילות בכל יום.', 'Measure network activity by the number of participants.', 'The number of active addresses each day.'],
    txvol: ['לראות כמה כסף עובר ברשת בכל יום.', 'נפח הטרנזקציות היומי בדולרים.', 'See how much money moves through the network each day.', 'Daily transaction volume in dollars.'],
    avgtx: ['לזהות אם הרשת משמשת יותר להעברות גדולות (מוסדיים) או קטנות.', 'הערך הממוצע של טרנזקציה בדולרים.', 'Tell whether the network is used more for large (institutional) or small transfers.', 'The average transaction value in dollars.'],
    costtx: ['לראות כמה עולה לרשת לאבטח כל טרנזקציה.', 'הכנסות הכורים חלקי מספר הטרנזקציות, בדולרים.', 'See what it costs the network to secure each transaction.', 'Miner revenue divided by transaction count, in dollars.'],
    utxo: ['למדוד את הגדילה של בסיס המשתמשים והמטבעות ברשת.', 'מספר ה-UTXO (מטבעות שעוד לא הוצאו) לאורך זמן.', 'Measure the growth of the network\'s user and coin base.', 'The number of UTXOs (unspent coins) over time.'],
    blocksize: ['לראות כמה מלאים הבלוקים, סימן לביקוש לשטח ברשת.', 'הגודל הממוצע של בלוק ב-MB.', 'See how full blocks are, a sign of demand for block space.', 'The average block size in MB.'],
    metcalfe: ['לבדוק אם השווי מוצדק לפי גודל הרשת (ככל שיותר משתמשים, הרשת שווה יותר).', 'שווי השוק מול מודל מטקאלף (ריבוע הכתובות הפעילות).', 'Check whether value is justified by network size (more users, more value).', 'Market cap against the Metcalfe model (active addresses squared).'],
    tradevol: ['לראות כמה מסחר יש בבורסות, סימן לעניין ולנזילות.', 'נפח המסחר היומי בדולרים וממוצע של 30 יום.', 'See how much trading happens on exchanges, a sign of interest and liquidity.', 'Daily trading volume in dollars and a 30-day average.'],
    hash: ['למדוד את כוח האבטחה של הרשת ולזהות כניעה של כורים.', 'כוח החישוב, ממוצעים של 30 ו-60 יום, חץ ירוק כשהכניעה מסתיימת, ו"קנייה" כשאחרי זה גם המומנטום של המחיר מתהפך למעלה (ממוצע 10 ימים חוצה מעל ממוצע 20 ימים) — האיתות המלא של Hash Ribbons.', 'Measure the network\'s security power and spot miner capitulation.', 'Hash rate, 30- and 60-day averages, a green arrow when capitulation ends, and "Buy" when price momentum then turns up too (10-day average crosses above the 20-day) — the full Hash Ribbons signal.'],
    puell: ['לדעת אם הכורים מרוויחים הרבה (לחץ מכירה) או מעט (תחתית).', 'קו Puell: ההכנסה היומית חלקי הממוצע השנתי. מתחת ל-0.5 = זול, מעל 4 = יקר.', 'Tell whether miners earn a lot (selling pressure) or little (bottom).', 'The Puell line: daily revenue divided by the yearly average. Below 0.5 = cheap, above 4 = expensive.'],
    revenue: ['לראות את ההכנסות של הכורים לאורך זמן.', 'עמודות של הכנסה חודשית בדולרים, וכמה ביטקוין נכרו.', 'See miner revenue over time.', 'Bars of monthly dollar revenue, and how many bitcoin were mined.'],
    revbtc: ['לראות את ההכנסה של הכורים במונחי ביטקוין, שיורדת בכל האלווינג.', 'ההכנסה היומית של הכורים ב-BTC.', 'See miner revenue in bitcoin terms, which drops at every halving.', 'Daily miner revenue in BTC.'],
    difficulty: ['לראות כמה קשה לכרות, וכמה תחרות יש בין הכורים.', 'קו הקושי ועמודות של השינוי בכל התאמה (ירוק עלייה, אדום ירידה).', 'See how hard mining is, and how much competition there is.', 'The difficulty line and bars of the change at each adjustment (green up, red down).'],
    diffribbon: ['לזהות כניעה של כורים לפי "הסרט" של הקושי.', 'שמונה ממוצעים של הקושי. כשהם מתכווצים או מתהפכים = כניעה, היסטורית אזור קנייה.', 'Spot miner capitulation from the difficulty "ribbon".', 'Eight difficulty averages. When they compress or flip = capitulation, historically a buy zone.'],
    hashprice: ['לדעת כמה רווחית הכרייה עכשיו.', 'כמה דולרים מרוויחים ביום על כל PH/s של כוח חישוב.', 'Know how profitable mining is now.', 'Dollars earned per day per PH/s of hash power.'],
    fees: ['למדוד את הביקוש לשימוש ברשת לפי העמלות.', 'סך העמלות היומי בדולרים.', 'Measure demand for using the network by fees.', 'Total daily fees in dollars.'],
    feeshare: ['לבדוק אם הכורים יוכלו להתקיים מעמלות כשגמול הבלוק ימשיך לרדת.', 'אחוז ההכנסה של הכורים שמגיע מעמלות.', 'Check whether miners can live on fees as the block reward keeps falling.', 'The share of miner revenue that comes from fees.'],
    feepertx: ['לראות כמה עולה לשלוח טרנזקציה.', 'העמלה הממוצעת לטרנזקציה בדולרים.', 'See what it costs to send a transaction.', 'The average fee per transaction in dollars.'],
    security: ['לבדוק כמה משקיעים באבטחת הרשת ביחס לשווי שלה.', 'ההכנסה השנתית של הכורים כאחוז משווי השוק.', 'Check how much is spent on securing the network relative to its value.', 'Miners\' yearly revenue as a % of market cap.'],
    history: ['לראות את כל ההיסטוריה של מחיר ביטקוין במבט אחד.', 'המחיר היומי מאז 2010 בסקאלה לוגריתמית, קו השיא וסימון ההאלווינגים.', 'See bitcoin\'s whole price history at a glance.', 'The daily price since 2010 on a log scale, the all-time-high line and the halvings.'],
    candles: ['לראות את תנועת המחיר בנרות שבועיים, כמו בפלטפורמות מסחר.', 'נרות יפניים שבועיים: ירוק = שבוע עולה, אדום = יורד.', 'See price action in weekly candles, as on trading platforms.', 'Weekly Japanese candles: green = up week, red = down week.'],
  };
  Object.assign(PU, {
    drawdown: ['לראות כמה עמוק ביטקוין נמצא מתחת לשיא הקודם, ולהשוות לירידות של העבר.', 'קו באחוזים מתחת לשיא. 0 = בשיא. הירידות בשווקים דוביים הגיעו ל-‎-77% עד ‎-86%.', 'See how deep bitcoin is below its previous high, and compare with past falls.', 'A line in % below the high. 0 = at the high. Bear-market falls reached -77% to -86%.'],
    daysath: ['לדעת כמה זמן עבר מאז השיא האחרון.', 'מספר הימים מאז השיא בכל נקודה. אפס = שיא חדש.', 'Know how long it has been since the last high.', 'Days since the high at every point. Zero = a new high.'],
    returns: ['לראות בכל חודש ובכל שנה כמה ביטקוין עלה או ירד, ואילו חודשים חזקים יותר היסטורית.', 'טבלה: שורה לכל שנה, עמודה לכל חודש. ירוק = עלייה, אדום = ירידה. בתחתית הממוצע לכל חודש.', 'See how much bitcoin rose or fell in every month and year, and which months were historically stronger.', 'A table: a row per year, a column per month. Green = up, red = down. Averages per month at the bottom.'],
    yearly: ['להשוות את התשואה של כל שנה.', 'עמודה לכל שנה קלנדרית: גובה = התשואה באחוזים.', 'Compare every year\'s return.', 'A bar per calendar year: height = return in %.'],
    weekday: ['לבדוק אם יש ימים בשבוע שבהם ביטקוין חזק יותר.', 'עמודה לכל יום: התשואה היומית הממוצעת מאז 2015.', 'Check whether bitcoin is stronger on some weekdays.', 'A bar per day: the average daily return since 2015.'],
    perf: ['לראות במבט אחד את הביצועים מ-24 שעות ועד 10 שנים.', 'טבלה של שינוי המחיר לכל תקופה, עם המחיר החי.', 'See performance from 24 hours to 10 years at a glance.', 'A table of the price change for each period, with the live price.'],
    supply: ['לראות כמה ביטקוין קיימים ואיך האינפלציה שלו יורדת עם כל האלווינג.', 'ההיצע במחזור (שמאל) וקצב ההנפקה השנתי באחוזים (ימין), שיורד במדרגות.', 'See how many bitcoin exist and how inflation falls at each halving.', 'Supply in circulation (left) and the yearly issuance rate in % (right), falling in steps.'],
    halvingprog: ['להשוות כמה המחיר עלה אחרי כל האלווינג, באותו מספר ימים.', 'קו לכל מחזור: פי כמה עלה המחיר מיום ההאלווינג, לפי מספר הימים שעברו.', 'Compare how much price rose after each halving, over the same number of days.', 'A line per cycle: how many times price rose from halving day, by days elapsed.'],
    halvingtable: ['לרכז את הנתונים של כל האלווינג בטבלה אחת.', 'טבלה: תאריך, הגמול החדש, המחיר ביום ההאלווינג, שיא המחזור, הזמן עד השיא והשפל שאחריו.', 'Gather every halving\'s data in one table.', 'A table: date, new reward, price on the day, cycle top, time to the top and the low after it.'],
    issuance: ['לראות כמה ביטקוין חדשים נוצרים בכל יום, לחץ המכירה של הכורים.', 'מספר המטבעות החדשים ביום (ממוצע 30 יום), שיורד בחצי בכל האלווינג.', 'See how many new bitcoin are created daily, the miners\' selling pressure.', 'New coins per day (30-day average), halving at each halving.'],
    sfratio: ['למדוד את המחסור של ביטקוין: כמה שנים של הנפקה צריך כדי לייצר את כל מה שקיים.', 'יחס ההיצע הקיים להנפקה השנתית. קופץ בכל האלווינג.', 'Measure bitcoin\'s scarcity: how many years of issuance it would take to make all that exists.', 'The ratio of existing supply to yearly issuance. Jumps at every halving.'],
    schedule: ['להראות את כל לוח ההנפקה של ביטקוין עד 2140.', 'ההיצע הצפוי עד הבלוק האחרון, שמתקרב ל-21 מיליון.', 'Show bitcoin\'s whole issuance schedule to 2140.', 'Expected supply until the last block, approaching 21 million.'],
    btcgold: ['למדוד את ביטקוין מול "הזהב הישן", בלי הדולר באמצע.', 'כמה אונקיות זהב שווה ביטקוין אחד. עולה = ביטקוין חזק מזהב.', 'Measure bitcoin against "old gold", without the dollar in between.', 'How many ounces of gold one bitcoin is worth. Rising = bitcoin stronger than gold.'],
    dxy: ['לבדוק את הקשר בין חוזק הדולר לביטקוין: לרוב דולר חזק מכביד על ביטקוין.', 'שני קווים: ביטקוין (ימין, לוגריתמי) ומדד הדולר (שמאל).', 'Check the link between the dollar\'s strength and bitcoin: usually a strong dollar weighs on bitcoin.', 'Two lines: bitcoin (right, log) and the dollar index (left).'],
    assets: ['להשוות את ביטקוין לנכסים המסורתיים מאותה נקודת התחלה.', 'ביצועים מתחילת 2015, כש-100 הוא נקודת ההתחלה: ביטקוין, S&P 500, נאסד"ק וזהב.', 'Compare bitcoin with traditional assets from the same start.', 'Performance since early 2015, 100 = the start: bitcoin, S&P 500, Nasdaq and gold.'],
    corrspx: ['לראות עד כמה ביטקוין זז יחד עם שוק המניות לאורך זמן.', 'שני קווים של מתאם מתגלגל (50 ו-200 יום) בין ביטקוין ל-S&P 500, מ-1- (הפוך) עד 1 (יחד).', 'See how much bitcoin moves with the stock market over time.', 'Two rolling-correlation lines (50 and 200 days) between bitcoin and the S&P 500, from -1 (opposite) to 1 (together).'],
    corrndx: ['לראות עד כמה ביטקוין זז יחד עם מניות הטכנולוגיה.', 'קו מתאם מתגלגל (90 יום) בין ביטקוין לנאסד"ק.', 'See how much bitcoin moves with tech stocks.', 'A rolling-correlation line (90 days) between bitcoin and the Nasdaq.'],
    corrgold: ['לבדוק אם ביטקוין מתנהג כמו זהב ("מקלט").', 'קו מתאם מתגלגל (90 יום) בין ביטקוין לזהב.', 'Check whether bitcoin behaves like gold (a "haven").', 'A rolling-correlation line (90 days) between bitcoin and gold.'],
    ndx: ['לראות את נאסד"ק כשמתמחרים אותו בביטקוין: יורד = ביטקוין מנצח את המניות.', 'מחיר סל הנאסד"ק במונחי ביטקוין.', 'See the Nasdaq priced in bitcoin: falling = bitcoin beats stocks.', 'The Nasdaq basket priced in bitcoin.'],
    tnx: ['לבדוק את הקשר בין הריבית בשוק לביטקוין.', 'שני קווים: ביטקוין (ימין) ותשואת אג"ח 10 שנים (שמאל).', 'Check the link between market rates and bitcoin.', 'Two lines: bitcoin (right) and the 10-year Treasury yield (left).'],
    vix: ['לבדוק איך ביטקוין מגיב לפחד בוול סטריט.', 'שני קווים: ביטקוין (ימין) ומדד הפחד VIX (שמאל). קפיצות ב-VIX הגיעו לרוב עם ירידות בביטקוין.', 'Check how bitcoin reacts to fear on Wall Street.', 'Two lines: bitcoin (right) and the VIX fear index (left). VIX spikes usually came with bitcoin falls.'],
    oil: ['לבדוק את הקשר בין מחיר הנפט (אינפלציה ופעילות) לביטקוין.', 'שני קווים: ביטקוין (ימין) ונפט (שמאל).', 'Check the link between oil (inflation and activity) and bitcoin.', 'Two lines: bitcoin (right) and oil (left).'],
    eurusd: ['לבדוק את הקשר בין האירו מול הדולר לביטקוין (אירו חזק = דולר חלש).', 'שני קווים: ביטקוין (ימין) ו-EUR/USD (שמאל).', 'Check the link between the euro-dollar rate and bitcoin (strong euro = weak dollar).', 'Two lines: bitcoin (right) and EUR/USD (left).'],
    rut: ['לבדוק את הקשר בין המניות הקטנות (תיאבון סיכון) לביטקוין.', 'שני קווים: ביטקוין (ימין) ו-Russell 2000 (שמאל).', 'Check the link between small caps (risk appetite) and bitcoin.', 'Two lines: bitcoin (right) and the Russell 2000 (left).'],
    tlt: ['לבדוק את הקשר בין אג"ח ארוכות (ריבית יורדת = TLT עולה) לביטקוין.', 'שני קווים: ביטקוין (ימין) ו-TLT (שמאל).', 'Check the link between long bonds (falling rates = TLT up) and bitcoin.', 'Two lines: bitcoin (right) and TLT (left).'],
    coppergold: ['למדוד את מצב הכלכלה העולמית (נחושת = צמיחה, זהב = פחד) ולהשוות לביטקוין.', 'היחס נחושת/זהב מול ביטקוין. עולה = אופטימיות כלכלית.', 'Gauge the world economy (copper = growth, gold = fear) and compare with bitcoin.', 'The copper/gold ratio against bitcoin. Rising = economic optimism.'],
    etfvolume: ['למדוד את העניין של המשקיעים המוסדיים והאמריקאים דרך קרנות ה-ETF.', 'עמודות של נפח המסחר היומי בכל הקרנות יחד, וממוצע 20 יום.', 'Measure US and institutional interest through the ETFs.', 'Bars of total daily trading volume across the ETFs, and a 20-day average.'],
    dca: ['לבדוק כמה היית מרוויח אם היית קונה סכום קבוע באופן קבוע.', 'מחשבון: בוחרים סכום, תדירות ותאריך, ורואים כמה הושקע וכמה זה שווה היום.', 'Check what you would have made buying a fixed amount regularly.', 'A calculator: choose amount, frequency and date, and see what was invested and what it is worth today.'],
    roicalc: ['לבדוק כמה שווה היום השקעה חד-פעמית מתאריך מסוים.', 'מחשבון: בוחרים סכום ותאריך, ורואים את השווי היום ואת התשואה.', 'Check what a one-off investment from a given date is worth today.', 'A calculator: choose amount and date, see today\'s value and the return.'],
    plcalc: ['לקבל את מחירי חוק החזקה לכל תאריך שבוחרים.', 'מחשבון: בוחרים תאריך, ורואים את מחיר המודל, התמיכה וההתנגדות.', 'Get the power-law prices for any date you choose.', 'A calculator: choose a date and see the model price, support and resistance.'],
    beam: ['למדוד במספר אחד כמה המחיר רחוק מרצפת 200 השבועות, ולתת אזורי קנייה ומכירה.', 'קו BEAM. מתחת ל-0.07 = אזור קנייה, מעל 0.96 = אזור מכירה.', 'Measure in one number how far price is from the 200-week floor, giving buy and sell zones.', 'The BEAM line. Below 0.07 = buy zone, above 0.96 = sell zone.'],
    cyclelow: ['להשוות את המחזורים לפי כמה המחיר רחוק מהשפל של אותו מחזור.', 'קו לכל מחזור: פי כמה המחיר מעל השפל שלו.', 'Compare cycles by how far price is from that cycle\'s low.', 'A line per cycle: how many times price is above its low.'],
    liqheat: ['לראות איפה נמצאות רמות חיסול גדולות של לונגים ושורטים, שהמחיר נוטה "לצוד".', 'נרות עם רצועות צבע: צבע חזק = הרבה פוזיציות ממונפות שיחוסלו אם המחיר יגיע לשם.', 'See where big long and short liquidation levels sit, which price tends to "hunt".', 'Candles with colour bands: strong colour = many leveraged positions that get liquidated if price gets there.'],
    treasuries: ['לראות כמה ביטקוין מחזיקות חברות ציבוריות, סימן לאימוץ מוסדי.', 'הכמות הכוללת לאורך זמן, המחזיקות הגדולות והחלוקה לפי מדינות.', 'See how much bitcoin public companies hold, a sign of institutional adoption.', 'The total over time, the largest holders and the split by country.'],
    pitop: ['הגרסה הקלאסית של Pi Cycle לזיהוי שיא המחזור.', 'ממוצע 111 יום ופעמיים ממוצע 350 יום. חצייה כלפי מעלה = סימן שיא.', 'The classic Pi Cycle for spotting the cycle top.', 'The 111-day average and 2x the 350-day. A cross up = a top signal.'],
    pibottom: ['לזהות את אזור התחתית של המחזור לפי חצייה בין ממוצעים.', 'ממוצע מעריכי 150 יום וממוצע 471 יום ×0.745. חצייה כלפי מטה = אזור תחתית.', 'Spot the cycle-bottom zone from a crossing of averages.', 'The 150-day exponential average and the 471-day average ×0.745. A cross down = bottom zone.'],
    wma50: ['לראות את קו המגמה הבינוני של המחזור.', 'המחיר וממוצע 50 שבועות. בשוק שורי המחיר מעליו, בדובי מתחתיו.', 'See the cycle\'s medium trend line.', 'Price and the 50-week average. In bull markets price is above it, in bear markets below.'],
    wma300: ['לתת "רצפה" ארוכת טווח עמוקה עוד יותר מ-200 שבועות.', 'המחיר וממוצע 300 שבועות. המחיר כמעט לא ירד מתחתיו.', 'Give an even deeper long-term "floor" than 200 weeks.', 'Price and the 300-week average. Price almost never fell below it.'],
    mult90: ['לדעת אם המחיר מעל או מתחת לממוצע הרבעוני.', 'קו: המחיר חלקי ממוצע 90 יום. מעל 1 = מעל הממוצע.', 'Know whether price is above or below its quarterly average.', 'A line: price divided by the 90-day average. Above 1 = above the average.'],
    temperature: ['למדוד כמה "חם" או "קר" השוק ביחס ל-4 השנים האחרונות.', 'קו בסטיות תקן מהממוצע של 4 שנים. גבוה = חם (שיאים), נמוך = קר (תחתיות).', 'Measure how "hot" or "cold" the market is versus the last 4 years.', 'A line in standard deviations from the 4-year average. High = hot (tops), low = cold (lows).'],
    fng: ['לראות את מצב הרוח של השוק לאורך זמן מול המחיר.', 'המחיר צבוע לפי מדד הפחד ותאוות הבצע: אדום = פחד, ירוק = תאוות בצע.', 'See the market\'s mood over time against price.', 'Price coloured by the fear and greed index: red = fear, green = greed.'],
    fng100: ['להחליק את מדד הפחד כדי לראות את מצב הרוח של כל המחזור, בלי הרעש היומי.', 'ממוצע 100 יום של מדד הפחד ותאוות הבצע, מול המחיר.', 'Smooth the fear index to see the whole cycle\'s mood without daily noise.', 'The 100-day average of fear and greed, against price.'],
    funding: ['למדוד את המינוף והאופטימיות בשוק החוזים: מימון גבוה = יותר מדי לונגים.', 'עמודות של שיעור המימון היומי. חיובי גבוה = חם מדי, שלילי = פחד.', 'Measure leverage and optimism in futures: high funding = too many longs.', 'Bars of the daily funding rate. High positive = overheated, negative = fear.'],
    nlb: ['להראות את הרצפה שהמחיר מעולם לא חזר אליה.', 'קו: המחיר הנמוך ביותר מאותו יום ועד היום. עולה במדרגות.', 'Show the floor price never returned to.', 'A line: the lowest price from that day to today. It rises in steps.'],
    bearmarkets: ['להשוות את כל השווקים הדוביים: כמה עמוק ירדו וכמה זמן נמשכו.', 'המחיר עם סימון אדום לכל ירידה משיא לשפל, ואחוז הירידה.', 'Compare every bear market: how deep and how long.', 'Price with a red mark for every fall from top to low, and the % fall.'],
    roipeaks: ['להשוות את המחזורים מנקודת השיא: כמה עמוק ירדו וכמה מהר התאוששו.', 'קו לכל מחזור: המחיר ביחס לשיא, לפי ימים מאז השיא.', 'Compare cycles from their tops: how deep they fell and how fast they recovered.', 'A line per cycle: price versus its top, by days since the top.'],
    dayshigher: ['לראות בכל יום כמה ימים בהיסטוריה נסגרו גבוה יותר, כמה "יקר" היום היה.', 'נקודה לכל יום, צבועה לפי מספר הימים שנסגרו מעליו.', 'See for every day how many days in history closed higher, i.e. how "expensive" that day was.', 'A dot per day, coloured by how many days closed above it.'],
    dominance: ['לראות כמה מהשוק כולו הוא ביטקוין, ולזהות "עונת אלטים".', 'אחוז השוק של ביטקוין, ETH, מטבעות יציבים ושאר המטבעות.', 'See how much of the whole market is bitcoin, and spot "altseason".', 'The market share of bitcoin, ETH, stablecoins and the rest.'],
    flippening: ['לראות כמה את\'ריום קרוב לעקוף את ביטקוין בשווי.', 'שווי ETH כאחוז משווי BTC. 100% = עקיפה.', 'See how close Ethereum is to overtaking bitcoin in value.', 'ETH\'s value as a % of BTC\'s. 100% = overtaken.'],
    comparebull: ['להשוות את השווקים השוריים מיום הפריצה מעל השיא הקודם.', 'קו לכל עידן: המחיר מיום הפריצה, מנורמל למחיר הפריצה של היום.', 'Compare bull markets from the day of breaking the previous high.', 'A line per era: price from the breakout day, normalised to today\'s breakout price.'],
    retarget: ['לדעת מתי תהיה התאמת הקושי הבאה ואם צפויה עלייה או ירידה.', 'מספר הימים המשוער עד ההתאמה הבאה.', 'Know when the next difficulty adjustment is and whether it should rise or fall.', 'The estimated days until the next adjustment.'],
    blocktime: ['לבדוק אם בלוקים נמצאים מהר או לאט מהיעד של 10 דקות.', 'זמן הבלוק הממוצע בדקות. מתחת ל-10 = כורים מצטרפים.', 'Check whether blocks are found faster or slower than the 10-minute target.', 'The average block time in minutes. Below 10 = miners joining.'],
    usm2: ['לבדוק אם הדפסת הכסף בארה"ב מתרחבת, דלק לנכסי סיכון.', 'עמודות של השינוי השנתי ב-M2 ומחיר ביטקוין.', 'Check whether US money printing is expanding, fuel for risk assets.', 'Bars of the yearly change in M2 and bitcoin\'s price.'],
    usm1: ['לראות את הכסף הנזיל ביותר בכלכלה ואת השינוי בו.', 'עמודות של השינוי השנתי ב-M1 ומחיר ביטקוין.', 'See the most liquid money in the economy and its change.', 'Bars of the yearly change in M1 and bitcoin\'s price.'],
    fedbs: ['לראות אם הפד מזרים כסף (מאזן עולה) או מושך (יורד).', 'סך מאזן הפד מול מחיר ביטקוין.', 'See whether the Fed is pumping money (balance sheet up) or draining it (down).', 'The Fed\'s total balance sheet against bitcoin\'s price.'],
    fedfunds: ['לראות את ריבית הבסיס בארה"ב, שקובעת כמה הכסף יקר.', 'ריבית הפד מול מחיר ביטקוין.', 'See the US base rate, which sets how expensive money is.', 'The Fed rate against bitcoin\'s price.'],
    cpi: ['לראות את האינפלציה בארה"ב, שמשפיעה על הריבית.', 'עמודות של האינפלציה השנתית ומחיר ביטקוין.', 'See US inflation, which drives rates.', 'Bars of yearly inflation and bitcoin\'s price.'],
    mortgage: ['לראות את מחיר הכסף לצרכן הממוצע.', 'עמודות של השינוי השנתי בריבית המשכנתא ומחיר ביטקוין.', 'See the cost of money for the average consumer.', 'Bars of the yearly change in mortgage rates and bitcoin\'s price.'],
    tetheryoy: ['למדוד כמה כסף חדש נכנס לקריפטו דרך המטבע היציב הגדול.', 'עמודות של השינוי השנתי בהיצע USDT ומחיר ביטקוין.', 'Measure new money entering crypto through the largest stablecoin.', 'Bars of the yearly change in USDT supply and bitcoin\'s price.'],
    tethermom: ['אותו מדד, לטווח הקצר (חודש).', 'עמודות של השינוי ב-30 יום בהיצע USDT ומחיר ביטקוין.', 'The same gauge over the short term (a month).', 'Bars of the 30-day change in USDT supply and bitcoin\'s price.'],
    heat200: ['לזהות שוק "חם מדי" לפי קצב העלייה של רצפת 200 השבועות.', 'נקודה לכל שבוע, צבועה לפי הקצב: כחול = רגוע, אדום = חם מאוד (קרוב לשיאים).', 'Spot an "overheated" market from how fast the 200-week floor rises.', 'A dot per week, coloured by the pace: blue = calm, red = very hot (near tops).'],
    pitopbottom: ['לראות את סימני השיא ואת סימני התחתית של Pi Cycle יחד.', 'משולש אדום = חציית שיא, משולש ירוק = חציית תחתית, על גרף המחיר.', 'See Pi Cycle top and bottom signals together.', 'Red triangle = top cross, green triangle = bottom cross, on the price chart.'],
    yearhl: ['להשוות את הטווח של כל שנה: הכי גבוה והכי נמוך.', 'המחיר, ובכל שנה מחיר הסגירה הגבוה והנמוך ביותר.', 'Compare each year\'s range: the highest and lowest.', 'Price, and each year\'s highest and lowest close.'],
    profdays: ['לדעת באיזה אחוז מהימים בהיסטוריה קנייה הייתה ברווח היום.', 'קו של אחוז הימים הרווחיים לכל יום.', 'Know in what share of days in history a purchase is in profit today.', 'A line of the share of profitable days for each day.'],
    gliq: ['למדוד את הכסף בכל העולם, שהקשר שלו לביטקוין חזק.', 'סך M2 של 5 הכלכלות הגדולות בדולרים, מול מחיר ביטקוין.', 'Measure money worldwide, which is closely tied to bitcoin.', 'Total M2 of the 5 largest economies in dollars, against bitcoin\'s price.'],
    blocksday: ['לבדוק אם הרשת מוצאת יותר או פחות בלוקים מהיעד.', 'מספר הבלוקים ביום. היעד הוא 144.', 'Check whether the network finds more or fewer blocks than the target.', 'Blocks per day. The target is 144.'],
    hpvol: ['למדוד כמה לא יציבה ההכנסה של הכורים.', 'התנודתיות של Hash Price באחוזים.', 'Measure how unstable miner income is.', 'The volatility of Hash Price in %.'],
    adrbal: ['למדוד את גידול בסיס המחזיקים.', 'מספר הכתובות עם יתרה, מול המחיר.', 'Measure the growth of the holder base.', 'Addresses with a balance, against price.'],
    exbal: ['לראות אם ביטקוין יוצא מהבורסות (החזקה, חיובי) או נכנס (מכירה אפשרית).', 'כמה ביטקוין בבורסות, מול המחיר. יורד = יותר החזקה עצמית.', 'See whether bitcoin leaves exchanges (holding, positive) or enters them (possible selling).', 'Bitcoin held on exchanges, against price. Falling = more self-custody.'],
    mcapthermo: ['לבדוק אם השווי יקר ביחס לכל ההשקעה של הכורים.', 'שווי השוק חלקי Thermocap. גבוה = יקר (שיאים).', 'Check whether value is expensive versus all the miners\' spending.', 'Market cap divided by Thermocap. High = expensive (tops).'],
    cbprem: ['לבדוק אם הקונים האמריקאים והמוסדיים לוחצים קנייה יותר משאר העולם.', 'ההפרש באחוזים בין Coinbase ל-Binance. חיובי = ביקוש אמריקאי חזק.', 'Check whether US and institutional buyers are buying harder than the rest of the world.', 'The % difference between Coinbase and Binance. Positive = strong US demand.'],
    leverage: ['למדוד כמה מינוף יש בשוק ולאיזה צד הסוחרים נוטים.', 'יחס המינוף, Open Interest בבורסות הגדולות, ויחס לונג/שורט.', 'Measure how much leverage is in the market and which side traders lean to.', 'The leverage ratio, Open Interest on the big exchanges, and the long/short ratio.'],
    efloor: ['לדעת כמה עולה לכורים לייצר ביטקוין, רצפה כלכלית למחיר.', 'המחיר ועלות החשמל לביטקוין (כחול). מתחת לקו הכרייה מפסידה, וזה היה אזור תחתיות.', 'Know what it costs miners to produce a bitcoin, an economic floor for price.', 'Price and the electricity cost per bitcoin (blue). Below the line mining loses money, which was a zone of lows.'],
  });
  // assets priced in bitcoin (X/BTC)
  ['silverbtc', 'spxbtc', 'ndxbtc', 'djibtc', 'aaplbtc', 'tslabtc', 'nvdabtc', 'msftbtc', 'amznbtc', 'googlbtc', 'meta_stockbtc', 'mstrbtc', 'coinbtc', 'marabtc', 'riotbtc', 'oilbtc'].forEach((id) => {
    if (!TX[id] || PU[id]) return; const n = TX[id].t[0].replace(' במונחי ביטקוין', ''), e = TX[id].t[1].replace(' in Bitcoin', '').replace(' priced in bitcoin', '');
    PU[id] = ['לבדוק מי מנצח: ' + n + ' או ביטקוין. כשהקו יורד, ביטקוין עלה יותר (או ירד פחות) מ-' + n + '.', 'קו אחד: המחיר של ' + n + ' חלקי מחיר הביטקוין, כלומר כמה ביטקוין עולה יחידה של ' + n + '.', 'See who wins: ' + e + ' or bitcoin. When the line falls, bitcoin rose more (or fell less) than ' + e + '.', 'One line: the price of ' + e + ' divided by bitcoin\'s price, i.e. how much bitcoin one unit of ' + e + ' costs.'];
  });
  // spot bitcoin ETFs
  ['ibit', 'fbtc', 'gbtc', 'arkb'].forEach((id) => {
    if (!TX[id]) return; const n = TX[id].t[0];
    PU[id] = ['לעקוב אחרי הביקוש לביטקוין דרך קרן ה-ETF ' + n + ', שמשקפת כסף מוסדי ואמריקאי.', 'מחיר הקרן ועמודות של נפח המסחר היומי בדולרים. נפח חריג = עניין חריג.', 'Track demand for bitcoin through the ' + n + ' ETF, which reflects institutional and US money.', 'The fund\'s price and bars of daily dollar trading volume. Unusual volume = unusual interest.'];
  });
  // macro indicators: purpose = what part of the economy it watches and why it matters for bitcoin
  const MXP = { macroboard: ['לסכם במבט אחד אם הכלכלה של ארה"ב עכשיו רוח גבית או נגדית לביטקוין.', 'מבחן מהיר למצב הכלכלה'], mxunrate: ['לבדוק אם שוק העבודה מתחיל להיחלש, סימן מוקדם למיתון.', 'אבטלה'], mxsahm: ['לקבל אזהרת מיתון מוקדמת ומדויקת משוק העבודה.', 'אזהרת מיתון'], mxpayems: ['לבדוק אם המשק מייצר משרות, כלומר אם הכלכלה צומחת.', 'משרות'],
    mxclaims: ['לקבל את האות המהיר ביותר על פיטורים (כל שבוע).', 'פיטורים'], mxcorecpi: ['לבדוק אם האינפלציה יורדת, מה שמאפשר לפד להוריד ריבית.', 'אינפלציה'], mxcorepce: ['לבדוק את האינפלציה לפי המדד שהפד עצמו מכוון אליו.', 'אינפלציה'], mxt10y2y: ['לקבל אזהרת מיתון מאג"ח: עקום הפוך קדם לכל המיתונים.', 'עקום'],
    mxt10y3m: ['אותה אזהרת עקום, לפי המדד של הפד של ניו יורק.', 'עקום'], mxreal10: ['לדעת כמה "יקר" הכסף אחרי אינפלציה: ריבית ריאלית גבוהה מכבידה על ביטקוין.', 'ריבית'], mxrrp: ['לראות אם כסף חונה בפד או חוזר לשווקים (נזילות).', 'נזילות'], mxnfci: ['לבדוק אם קל או קשה לגייס כסף בארה"ב.', 'תנאים פיננסיים'],
    mxhy: ['למדוד את הפחד בשוק האשראי, שמקדים לעיתים ירידות במניות ובקריפטו.', 'אשראי'], mxgdp: ['לבדוק אם הכלכלה כולה צומחת או מתכווצת.', 'צמיחה'], mxdebt: ['לעקוב אחרי החוב הממשלתי, חלק מתזת ביטקוין כהגנה מפני שחיקת הדולר.', 'חוב'], mxumich: ['לראות את מצב הרוח של הצרכנים, שמשפיע על הצריכה.', 'אמון'],
    mxhouse: ['לבדוק אם מחירי הבתים עולים או יורדים, כלומר את העושר של משקי הבית.', 'דיור'], mxhoust: ['לקבל אות מקדים על הכלכלה מכמות הבנייה החדשה.', 'בנייה'], mxcredit: ['לבדוק אם הצרכנים לווים ומוציאים יותר או פחות.', 'אשראי צרכני'] };
  const MXE_ = { macroboard: ['Summarise at a glance whether the US economy is a tailwind or a headwind for bitcoin now.'], mxunrate: ['Check whether the labour market is starting to weaken, an early recession sign.'], mxsahm: ['Get an early, precise recession warning from the labour market.'], mxpayems: ['Check whether the economy is creating jobs, i.e. growing.'],
    mxclaims: ['Get the fastest signal on layoffs (weekly).'], mxcorecpi: ['Check whether inflation is falling, which lets the Fed cut rates.'], mxcorepce: ['Check inflation by the measure the Fed itself targets.'], mxt10y2y: ['Get a recession warning from bonds: an inverted curve preceded every recession.'],
    mxt10y3m: ['The same curve warning, by the New York Fed\'s measure.'], mxreal10: ['Know how "expensive" money is after inflation: high real rates weigh on bitcoin.'], mxrrp: ['See whether money is parked at the Fed or returning to markets (liquidity).'], mxnfci: ['Check whether it is easy or hard to raise money in the US.'],
    mxhy: ['Measure fear in credit markets, which often comes before falls in stocks and crypto.'], mxgdp: ['Check whether the whole economy is growing or shrinking.'], mxdebt: ['Track government debt, part of the bitcoin-as-a-hedge thesis.'], mxumich: ['See consumers\' mood, which drives spending.'],
    mxhouse: ['Check whether home prices rise or fall, i.e. household wealth.'], mxhoust: ['Get a leading signal on the economy from new construction.'], mxcredit: ['Check whether consumers borrow and spend more or less.'] };
  Object.keys(MXP).forEach((id) => { if (!TX[id]) return;
    PU[id] = [MXP[id][0], id === 'macroboard' ? 'טבלה של 18 אינדיקטורים, מחולקת לקבוצות. לכל אחד: הערך היום, לפני 3 חודשים ולפני שנה, מצב בצבע, והאם הוא תומך (▲) או מכביד (▼) על ביטקוין. למעלה, הציון הכולל ורשימת המעקב.' : 'הקו הכחול (או העמודות) = האינדיקטור, הקו הכתום = מחיר ביטקוין (ציר ימני), אזורים אפורים = מיתונים בארה"ב, קווים מקווקווים = גבולות האזורים (בריא / גבולי / מסוכן). בתיבה למעלה: הערך האחרון, המצב, ההשפעה על ביטקוין ומתי הדוח הבא.',
      MXE_[id][0], id === 'macroboard' ? 'A table of 18 indicators in groups. For each: today\'s value, 3 months and a year ago, a coloured state, and whether it supports (▲) or weighs (▼) on bitcoin. On top, the total score and the watch list.' : 'The blue line (or bars) = the indicator, the orange line = bitcoin\'s price (right axis), grey areas = US recessions, dashed lines = zone limits (healthy / borderline / danger). The box above: the latest value, the state, the effect on bitcoin and the next report date.']; });
  Object.keys(PU).forEach((id) => { const u = PU[id]; PRE(id, 'המטרה: ' + u[0] + '\n\nמה רואים בגרף: ' + u[1], 'Purpose: ' + u[2] + '\n\nWhat you see: ' + u[3]); });
  // ----- on-chain cohorts (2026-12-02): BGeometrics free data, daily -----
  const OCL = ['\n\nמקור ומגבלת היסטוריה: BGeometrics (bitcoin-data.com), תוכנית חינמית בלי מפתח, מתעדכן פעם ביום בריצת הנתונים. בחינם יש רק 4 שנים אחרונות (מסוף 2022), ולכן רואים מחזור אחד. האתר שומר כל יום שנאסף, כך שההיסטוריה מתארכת מעצמה. היסטוריה מלאה מ-2010 תדרוש נתוני בלוקצ\'יין גולמיים (BigQuery).', '\n\nSource and history limit: BGeometrics (bitcoin-data.com), free plan with no key, refreshed once a day by the data run. The free plan has only the last 4 years (since late 2022), so one cycle is visible. The site keeps every day it collects, so history grows by itself. Full history since 2010 would need raw blockchain data (BigQuery).'];
  const OCE = (id, t, d, h, e) => { CYE(id, t, d, h + OCL[0], e + OCL[1]); };
  OCE('supplyprofit', ['היצע ברווח (%)', 'Supply in Profit (%)'], ['איזה אחוז מכל הביטקוינים נמצא היום ברווח, לפי המחיר שבו כל מטבע זז לאחרונה.', 'What share of all bitcoins is in profit today, based on the price at which each coin last moved.'],
    `מה זה: לכל ביטקוין יש "מחיר קנייה" משוער: המחיר ביום שבו הוא זז לאחרונה בבלוקצ'יין. אם המחיר היום גבוה ממנו, המטבע ברווח. המדד = אחוז המטבעות ברווח מכל ההיצע.

איך קוראים: מעל 95% = כמעט כולם ברווח, ושם היסטורית נוצרו שיאים (יש הרבה מי שמממש). מתחת ל-50% = רוב ההיצע בהפסד, ושם היסטורית נוצרו תחתיות (2015, 2018, 2022).

קריטריונים להצלחה: המדד "עובד" אם הירידה מתחת ל-50% מופיעה קרוב לתחתית המחזור, ואם העלייה מעל 95% מופיעה בחודשים שלפני שיא. בדיקה: בתחילת הנתונים, דצמבר 2022, ליד התחתית של ‎$15.5K, המדד היה כ-54%. במרץ 2024, בדצמבר 2024 וביולי 2025, ליד שיאים, הוא עבר 95% (שיא של כמעט 100% בדצמבר 2024).

מגבלות: "מחיר הקנייה" הוא המחיר שבו המטבע זז לאחרונה, לא בהכרח המחיר שבו בעליו קנה. מטבעות שעוברים בין ארנקים של אותו אדם משנים את הנתון.`,
    `What it is: every bitcoin has an estimated "purchase price": the price on the day it last moved on-chain. If today's price is above it, the coin is in profit. The metric = the share of all supply in profit.

How to read it: above 95% = almost everyone in profit, where tops formed historically (many are taking profit). Below 50% = most supply at a loss, where lows formed historically (2015, 2018, 2022).

Success criteria: the metric "works" if the drop below 50% shows up near the cycle low, and the rise above 95% shows up in the months before a top. Check: at the start of the data, December 2022, near the $15.5K low, it was about 54%. In March 2024, December 2024 and July 2025, near tops, it passed 95% (a peak of almost 100% in December 2024).

Limits: the "purchase price" is the price at which the coin last moved, not necessarily what its owner paid. Coins moving between one person's own wallets change the number.`);
  OCE('cddoc', ['ימי-מטבע שנהרסו (CDD)', 'Coin Days Destroyed (CDD)'], ['כמה "גיל" של מטבעות ותיקים זז בכל יום: מראה מתי מחזיקים ארוכי טווח מוכרים.', 'How much coin "age" moves each day: shows when long-term holders sell.'],
    `מה זה: כל ביטקוין צובר יום-מטבע אחד על כל יום שהוא לא זז. כשהוא זז, כל הימים שצבר "נהרסים". מטבע ששכב 5 שנים וזז היום מוסיף כ-1,800 ימי-מטבע, מטבע שזז אתמול מוסיף 1. לכן CDD רגיש במיוחד לתנועה של מחזיקים ותיקים.

איך קוראים: הקו הכחול (ממוצע 30 יום) מעל הכתום (90 יום) ובקפיצות חדות = מחזיקים ותיקים מזיזים הרבה מטבעות, לרוב כדי למכור. בתיבה: היחס בין הממוצע של 30 יום לחציון של השנה. מעל פי 2 = חריג.

קריטריונים להצלחה: המדד "עובד" אם קפיצות גדולות מופיעות ליד שיאים (חלוקה של ותיקים לקונים חדשים) או בכניעה אחרי ירידה חדה, ואם בתקופות צבירה הוא נמוך ושקט.

מגבלות: העברות פנימיות של בורסות ושל ארנקים גדולים (למשל ארגון מחדש של ארנק קר) יוצרות קפיצות שאינן מכירה. לכן עדיף להסתכל על הממוצעים ולא על יום בודד.`,
    `What it is: every bitcoin earns one coin-day for each day it does not move. When it moves, all the days it earned are "destroyed". A coin that sat 5 years and moves today adds about 1,800 coin-days; a coin that moved yesterday adds 1. So CDD is especially sensitive to long-term holders moving.

How to read it: the blue line (30-day average) above the orange (90-day) and sharp spikes = long-term holders moving many coins, usually to sell. In the box: the 30-day average divided by the median of the last year. Above 2x = unusual.

Success criteria: the metric "works" if big spikes appear near tops (holders distributing to new buyers) or in capitulation after a sharp fall, and if it is low and quiet during accumulation.

Limits: internal transfers by exchanges and large wallets (e.g. a cold-wallet reshuffle) create spikes that are not selling. Prefer the averages over a single day.`);
  OCE('rhodl', ['כסף חם מול מחזיקים (בהשראת RHODL)', 'Hot Money vs Holders (RHODL-inspired)'], ['מטבעות שזזו בשבוע האחרון מול מטבעות שלא זזו שנה עד שנתיים: מדד לחימום השוק.', 'Coins moved in the last week versus coins unmoved for one to two years: a market heat gauge.'],
    `מה זה: מחלקים את כמות הביטקוינים שזזו בשבוע האחרון (כסף חם: סוחרים וקונים חדשים) בכמות הביטקוינים שלא זזו שנה עד שנתיים (מחזיקים). מודל שלנו בהשראת RHODL Ratio של Philip Swift. המקורי משתמש ב"שווי ממומש" לפי גיל; בנתונים החינמיים הנתון הזה זהה לכמות, ולכן אנחנו עובדים עם כמות.

איך קוראים: יחס גבוה = הרבה כסף חם זז לעומת המחזיקים, השוק מחומם. יחס נמוך = השוק בידי מחזיקים סבלניים. מכיוון שהנתונים מכסים רק 4 שנים, הקווים המקווקווים הם 10% העליונים ו-10% התחתונים של טווח הנתונים, והמספר בתיבה הוא אחוזון (0% = הכי קר בטווח, 100% = הכי חם).

קריטריונים להצלחה: המדד "עובד" אם ערכים ב-10% העליונים מופיעים בשלבים חמים של השוק, וערכים ב-10% התחתונים ליד תחתיות. בדיקה: הערכים הנמוכים ביותר בטווח היו בדצמבר 2022, ליד תחתית המחזור. הגבוהים ביותר היו בנובמבר–דצמבר 2024 (ריצה מעל ‎$100K) ובנובמבר 2025 (מכירה חדה אחרי השיא). כלומר ערך גבוה מסמן שוק חם ותנודתי, בשני הכיוונים.

מגבלות: בלי שווי ממומש, בלי מקדם גיל השוק של המקורי ובלי היסטוריה מלאה, אי אפשר להשוות לרמות של שיאי 2013, 2017 ו-2021. זו השוואה בתוך המחזור הנוכחי בלבד.`,
    `What it is: divide the bitcoins that moved in the last week (hot money: traders and new buyers) by the bitcoins unmoved for one to two years (holders). Our model inspired by Philip Swift's RHODL Ratio. The original uses "realized value" by age; in the free data that equals the coin counts, so we work with counts.

How to read it: a high ratio = a lot of hot money moving versus holders, the market is heated. A low ratio = the market is in patient hands. Since the data covers only 4 years, the dashed lines are the top 10% and bottom 10% of the data range, and the number in the box is a percentile (0% = coldest in range, 100% = hottest).

Success criteria: the metric "works" if top-10% values appear in hot phases and bottom-10% values near lows. Check: the lowest values in range were in December 2022, near the cycle low. The highest were in November–December 2024 (the run above $100K) and November 2025 (sharp selling after the top). So a high value marks a hot, volatile market in either direction.

Limits: without realized value, the original's market-age factor and full history, it cannot be compared with the levels of the 2013, 2017 and 2021 tops. This compares within the current cycle only.`);
  OCE('hodlwaves', ['גלי HODL', 'HODL Waves'], ['איזה חלק מההיצע לא זז חודש, שנה, חמש שנים ויותר: מי מחזיק את הביטקוין.', 'What share of supply has not moved for a month, a year, five years or more: who holds the bitcoin.'],
    `מה זה: מחלקים את כל הביטקוינים לפי הזמן שעבר מאז שזזו לאחרונה: פחות מחודש, 1–6 חודשים, 6–12 חודשים, 1–2 שנים, 2–5 שנים ומעל 5 שנים. כל צבע הוא קבוצה, והגובה הוא החלק שלה מההיצע.

איך קוראים: כשהחלק של מטבעות מעל שנה (ירוק וכחול) גדל, מטבעות עוברים לידיים סבלניות. זה אופייני לשוק דובי ולצבירה. כשהחלק של המטבעות הצעירים (אדום וכתום) מתנפח, ותיקים מוכרים לקונים חדשים. זה אופייני לשלבים מאוחרים של שוק שורי. בתיבה: אחוז ההיצע שלא זז מעל שנה, והשינוי בחודש האחרון.

קריטריונים להצלחה: המדד "עובד" אם החלק של הוותיקים גדל בתקופת צבירה ויורד בזמן העלייה לשיא. בדיקה: החלק של מטבעות מעל שנה הגיע לשיא של כ-71% בדצמבר 2023, לפני העלייה הגדולה, וירד לשפל של כ-58% בנובמבר 2025, אחרי השיא.

מגבלות: מטבעות אבודים (כמו של סאטושי) נספרים כמחזיקים ותיקים לתמיד. העברות פנימיות של בורסות "מצעירות" מטבעות בלי שבאמת נמכרו.`,
    `What it is: split all bitcoins by how long since they last moved: under a month, 1–6 months, 6–12 months, 1–2 years, 2–5 years and over 5 years. Each colour is a group, and its height is its share of supply.

How to read it: when the share of coins older than a year (green and blue) grows, coins are moving into patient hands. Typical of bear markets and accumulation. When the share of young coins (red and orange) swells, holders are selling to new buyers. Typical of late bull-market phases. In the box: the share of supply unmoved for over a year, and the change over the last month.

Success criteria: the metric "works" if the holder share grows during accumulation and falls during the run to the top. Check: the share of coins older than a year peaked at about 71% in December 2023, before the big rise, and bottomed at about 58% in November 2025, after the top.

Limits: lost coins (like Satoshi's) count as long-term holders forever. Internal exchange transfers make coins "younger" without a real sale.`);
  PRE('supplyprofit', `המטרה: לדעת אם רוב המחזיקים יושבים על רווח (סכנת מימוש, אזור של שיאים) או על הפסד (המוכרים החלשים כבר יצאו, אזור של תחתיות).

מה רואים בגרף: הקו הירוק = אחוז ההיצע ברווח (ציר שמאלי, 0–100%). הקו המנוקד = ממוצע 30 יום. הקו האפור = מחיר ביטקוין (ציר ימני). הרצועה האדומה למעלה = מעל 95%, הרצועה הירוקה למטה = מתחת ל-50%.`,
    `Purpose: know whether most holders sit on a profit (profit-taking risk, top zone) or on a loss (weak sellers already out, bottom zone).

What you see: the green line = % of supply in profit (left axis, 0–100%). The dotted line = 30-day average. The grey line = bitcoin's price (right axis). The red band at the top = above 95%, the green band at the bottom = below 50%.`);
  PRE('cddoc', `המטרה: לזהות מתי מחזיקים ותיקים מתחילים למכור, וזה קורה לרוב ליד שיאים או בכניעה.

מה רואים בגרף: הקו הכחול הבהיר = CDD יומי. הכחול הכהה = ממוצע 30 יום, הכתום = ממוצע 90 יום (ציר שמאלי, לוגריתמי). הקו האפור = מחיר ביטקוין (ציר ימני).`,
    `Purpose: spot when long-term holders start selling, which usually happens near tops or in capitulation.

What you see: the light blue line = daily CDD. Dark blue = 30-day average, orange = 90-day average (left axis, log). The grey line = bitcoin's price (right axis).`);
  PRE('rhodl', `המטרה: למדוד כמה השוק מחומם: האם כסף חדש וחם שולט (סכנה), או שהשוק בידי מחזיקים סבלניים (הזדמנות).

מה רואים בגרף: הקו הסגול הבהיר = היחס היומי, הסגול הכהה = ממוצע 30 יום (ציר שמאלי, לוגריתמי). קו מקווקו אדום = 10% העליונים בטווח הנתונים, ירוק = 10% התחתונים. הקו האפור = מחיר (ציר ימני).`,
    `Purpose: measure how heated the market is: whether hot new money dominates (danger) or patient holders hold it (opportunity).

What you see: the purple line = the daily ratio, dark purple = 30-day average (left axis, log). Red dashed line = top 10% of the data range, green = bottom 10%. The grey line = price (right axis).`);
  PRE('hodlwaves', `המטרה: לראות מי מחזיק את הביטקוין: מחזיקים ארוכי טווח או סוחרים וקונים חדשים, ולאן ההיצע זורם.

מה רואים בגרף: שכבות צבעוניות שמסתכמות ל-100% מההיצע. אדום = זז בחודש האחרון, כתום = 1–6 חודשים, צהוב = 6–12 חודשים, ירוק בהיר = 1–2 שנים, ירוק = 2–5 שנים, כחול כהה = מעל 5 שנים. הקו האפור = מחיר (ציר ימני).`,
    `Purpose: see who holds the bitcoin: long-term holders or traders and new buyers, and where supply is flowing.

What you see: coloured layers that add up to 100% of supply. Red = moved in the last month, orange = 1–6 months, yellow = 6–12 months, light green = 1–2 years, green = 2–5 years, dark blue = over 5 years. The grey line = price (right axis).`);
  OCE('sopr', ['SOPR ו-STH-SOPR (רווח או הפסד במכירה)', 'SOPR and STH-SOPR (profit or loss on sale)'], ['האם המטבעות שזזים היום נמכרים ברווח או בהפסד, לכל השוק ולמחזיקים קצרי טווח.', 'Whether coins moving today are sold at a profit or a loss, for the whole market and for short-term holders.'],
    `מה זה: SOPR (Spent Output Profit Ratio) = מחיר המכירה של מטבע חלקי המחיר שבו הוא נקנה, בממוצע לכל המטבעות שזזו ביום. STH-SOPR = אותו חישוב רק למטבעות שהוחזקו פחות מ-155 יום.

איך קוראים: הקו המקווקו הוא 1. מעל 1 = בממוצע מוכרים ברווח. מתחת ל-1 = מוכרים בהפסד. בשוק שורי, ירידה קצרה מתחת ל-1 מסמנת שהפוחדים כבר מכרו, וזה היה זמן טוב לקנות. בשוק דובי, 1 משמש תקרה: מי שחוזר לנקודת האיזון מוכר.

קריטריונים להצלחה: המדד "עובד" אם ירידות של STH-SOPR מתחת ל-1 בשוק שורי מופיעות ליד תחתיות של תיקונים, ואם בשוק דובי המדד נדחה מ-1 שוב ושוב עד ששוק משנה כיוון.

מגבלות: העברות בין ארנקים של אותו אדם נספרות כ"מכירה". המדד רועש מיום ליום, ולכן בגרף מוצג ממוצע 7 ימים.`,
    `What it is: SOPR (Spent Output Profit Ratio) = a coin's sale price divided by the price it was bought at, averaged over all coins moved that day. STH-SOPR = the same for coins held under 155 days.

How to read it: the dashed line is 1. Above 1 = selling at a profit on average. Below 1 = selling at a loss. In a bull market a brief dip below 1 shows the fearful have sold, which was a good time to buy. In a bear market 1 acts as a ceiling: those back at break-even sell.

Success criteria: it "works" if STH-SOPR dips below 1 in a bull market line up with correction lows, and if in a bear market it is rejected at 1 again and again until the trend turns.

Limits: transfers between one person's own wallets count as "sales". The metric is noisy day to day, so the chart shows a 7-day average.`);
  PRE('sopr', `המטרה: לדעת אם המוכרים בשוק מממשים רווחים או נכנעים בהפסד, וזה עוזר לזהות סוף של תיקון או התחלה של כניעה.

מה רואים בגרף: הקו הכחול = SOPR של כל השוק, הקו הכתום = STH-SOPR של המחזיקים קצרי הטווח (שניהם ממוצע 7 יום, ציר שמאלי). הקו המקווקו השחור = 1, נקודת האיזון. הקו האפור = מחיר ביטקוין (ציר ימני).`,
    `Purpose: know whether sellers are taking profit or capitulating at a loss, which helps spot the end of a correction or the start of capitulation.

What you see: the blue line = SOPR of the whole market, the orange line = STH-SOPR of short-term holders (both 7-day averages, left axis). The black dashed line = 1, break-even. The grey line = bitcoin's price (right axis).`);
  OCE('sthrp', ['עלות ממוצעת של מחזיקים קצרי וארוכי טווח (STH / LTH Realized Price)', 'Short- and Long-Term Holder Realized Price (STH / LTH)'], ['מחיר הקנייה הממוצע של הקונים החדשים ושל המחזיקים הוותיקים, מול מחיר ביטקוין.', 'The average purchase price of new buyers and of veteran holders, against bitcoin\'s price.'],
    `מה זה: STH Realized Price = המחיר הממוצע שבו נקנו המטבעות שמוחזקים פחות מ-155 יום. LTH Realized Price = אותו דבר למטבעות שמוחזקים יותר מ-155 יום.

איך קוראים: הקו הכתום (קונים חדשים) הוא קו המגמה של השוק. מעליו = שוק שורי, והקו תומך בתיקונים. מתחתיו = שוק דובי, והקו הופך להתנגדות. הקו הירוק (ותיקים) הוא רצפה עמוקה: המחיר ירד עד אליו רק בתחתיות של מחזורים.

קריטריונים להצלחה: המדד "עובד" אם תיקונים בשוק שורי נעצרים סביב הקו הכתום, ואם מעבר חד ומתמשך מתחתיו מסמן תחילת שוק דובי (כך היה באמצע 2022 ובסוף 2025).

מגבלות: ההיסטוריה החינמית מתחילה בסוף 2022, ולכן רואים בעיקר את המחזור הנוכחי. סף 155 הימים הוא מוסכמה של התעשייה, לא חוק טבע.`,
    `What it is: STH Realized Price = the average price at which coins held under 155 days were bought. LTH Realized Price = the same for coins held over 155 days.

How to read it: the orange line (new buyers) is the market's trend line. Above it = a bull market, with the line supporting corrections. Below it = a bear market, with the line turning into resistance. The green line (veterans) is a deep floor: price fell to it only at cycle lows.

Success criteria: it "works" if bull-market corrections stop around the orange line, and a sharp, lasting break below it marks the start of a bear market (as in mid-2022 and late 2025).

Limits: free history starts in late 2022, so mainly the current cycle is visible. The 155-day threshold is an industry convention, not a law of nature.`);
  PRE('sthrp', `המטרה: לדעת באיזה צד של העלות של הקונים החדשים המחיר נמצא: זה אחד המדדים הפשוטים והאמינים לזיהוי שוק שורי או דובי.

מה רואים בגרף: הקו השחור = מחיר ביטקוין. הקו הכתום = העלות הממוצעת של מחזיקים קצרי טווח (STH). הקו הירוק = העלות הממוצעת של מחזיקים ארוכי טווח (LTH). ציר לוגריתמי.`,
    `Purpose: know which side of new buyers' cost price is on: one of the simplest, most reliable gauges of a bull or bear market.

What you see: the black line = bitcoin's price. The orange line = the average cost of short-term holders (STH). The green line = the average cost of long-term holders (LTH). Log axis.`);
  OCE('rloss', ['הפסד ממומש (Realized Loss)', 'Realized loss'], ['כמה דולרים הפסידו ביום מי שמכרו ביטקוין מתחת למחיר שבו קנו, מול מחיר ביטקוין.', 'How many dollars were lost per day by those who sold bitcoin below the price they paid, against bitcoin\'s price.'],
    `מה זה: כל פעם שמטבע זז ברשת, אפשר לדעת באיזה מחיר הוא זז בפעם הקודמת. אם הוא נמכר עכשיו בפחות, ההפרש הוא "הפסד ממומש". הגרף מסכם את ההפסדים האלה בכל יום, בדולרים.

איך קוראים: בנג'מין כהן מחפש גלים של הפסד ממומש: ימים שבהם הרבה מחזיקים נשברים ומוכרים בהפסד, כלומר כניעה. התיבה למעלה משווה את הממוצע של השבוע האחרון לחציון של השנה: פי 3 ומעלה = כניעה.

קריטריונים להצלחה: המדד "עובד" אם תחתיות מקומיות נוצרות סמוך לגלי הפסד גדולים (כמו ביוני ובנובמבר 2022).

מגבלות: הנתונים החינמיים מכסים רק 4 שנים. מטבעות שעוברים בין ארנקים של אותו בעלים (למשל בבורסות) יכולים לנפח את המספרים.`,
    `What it is: whenever a coin moves on chain, we know the price at which it last moved. If it is sold now for less, the difference is a "realized loss". The chart sums those losses each day, in dollars.

How to read it: Benjamin Cowen looks for waves of realized loss: days when many holders break and sell at a loss, i.e. capitulation. The box above compares the last week's average with the 1-year median: 3× or more = capitulation.

Success criteria: it "works" if local lows form near big loss waves (as in June and November 2022).

Limits: free data covers only 4 years. Coins moving between wallets of the same owner (e.g. at exchanges) can inflate the numbers.`);
  PRE('rloss', `המטרה: לזהות כניעה, כשהרבה מחזיקים מוכרים בהפסד.

מה רואים בגרף: עמודות אדומות בהירות = הפסד ממומש בכל יום. קו אדום = ממוצע 7 ימים (ציר שמאלי, לוגריתמי). קו שחור = מחיר ביטקוין (ציר ימני).`,
    `Purpose: spot capitulation, when many holders sell at a loss.

What you see: light red bars = realized loss each day. Red line = 7-day average (left axis, log). Black line = bitcoin's price (right axis).`);
  OCE('floors', ['רצפות ותקרות מחיר (מאוזן, ממומש, טרמינלי)', 'Price floors and ceilings (balanced, realized, terminal)'], ['חמש רמות מחיר מבוססות-שרשרת שמסמנות היסטורית תחתיות, קו אמצע ושיאים, מול מחיר ביטקוין.', 'Five on-chain price levels that historically marked bottoms, the midline and tops, against bitcoin\'s price.'],
    `מה זה: חמש רמות מחיר שמחושבות מהנתונים על השרשרת. המחיר הממומש (Realized) = המחיר הממוצע שבו כל מטבע זז בפעם האחרונה. המחיר המאוזן (Balanced) = המחיר הממומש פחות "מחיר ההעברה" (Transfer, המחיר הטרמינלי חלקי 21), והוא רצפה עמוקה עוד יותר. המחיר הטרמינלי (Terminal) = תקרה שמחושבת מגיל המטבעות שזזו. המחיר של המשקיעים (Investor) והממוצע האמיתי של השוק (True Market Mean) = העלות הממוצעת של מי שקנה בשוק עצמו, בלי מטבעות של כורים ובלי מטבעות שאבדו.

איך קוראים: בכל שוק דובי עד היום (2015, 2018, 2022) התחתית נקבעה אחרי שהמחיר ירד מתחת לממומש ונגע במאוזן או קרוב אליו. בנג'מין כהן מכנה את האזור בין המאוזן לממומש "תהליך התחתית". מעל הממוצע האמיתי של השוק המגמה בריאה; התקרבות לטרמינלי סימנה שיאי מחזור.

קריטריונים להצלחה: המדד "עובד" אם התחתיות הבאות ייבנו שוב בטווח בין המאוזן לממומש, ואם שיאים יופיעו כשהמחיר מתקרב לטרמינלי.

מגבלות: ההיסטוריה החינמית של הטרמינלי, המשקיעים והממוצע האמיתי מתחילה לפני 4 שנים בלבד (BGeometrics), ולכן הגרף מציג בעיקר את המחזור הנוכחי. המחיר המאוזן מחושב אצלנו לפי השיטה הציבורית של David Puell ועשוי להיות שונה מעט מאתרים אחרים.`,
    `What it is: five price levels computed from on-chain data. The realized price = the average price at which every coin last moved. The balanced price = realized price minus the "transfer price" (terminal price ÷ 21), an even deeper floor. The terminal price = a ceiling computed from the age of coins that moved. The investor price and the True Market Mean = the average cost of those who bought in the market itself, without miners' coins or lost coins.

How to read it: in every bear market so far (2015, 2018, 2022) the bottom formed after price fell below realized and touched, or came near, balanced. Benjamin Cowen calls the zone between balanced and realized the "bottoming process". Above the True Market Mean the trend is healthy; approaching the terminal price marked cycle tops.

Success criteria: it "works" if the next lows again form between balanced and realized, and tops appear as price nears the terminal price.

Limits: free history for terminal, investor and the market mean starts only 4 years ago (BGeometrics), so the chart mainly shows the current cycle. We compute the balanced price with David Puell's public method; it may differ slightly from other sites.`);
  PRE('floors', `המטרה: לראות במבט אחד היכן המחיר נמצא ביחס לרצפות ולתקרות ההיסטוריות של ביטקוין, ובמיוחד אם נכנסנו ל"תהליך התחתית".

מה רואים בגרף: הקו השחור = מחיר ביטקוין. ירוק = מחיר מאוזן (רצפה). טורקיז = מחיר ממומש. סגול מנוקד = מחיר המשקיעים. כתום = הממוצע האמיתי של השוק. אדום = מחיר טרמינלי (תקרה). ציר לוגריתמי.`,
    `Purpose: see at a glance where price stands against bitcoin's historical floors and ceilings, and especially whether we are in the "bottoming process".

What you see: the black line = bitcoin's price. Green = balanced price (floor). Teal = realized price. Dotted purple = investor price. Orange = True Market Mean. Red = terminal price (ceiling). Log scale.`);
  // ----- chain activity for BTC / ETH / SOL / BNB (2026-12-02): DefiLlama -----
  const CHL = ['\n\nמקור: DefiLlama (חינמי, בלי מפתח), מתעדכן כל 6 שעות. בגרף יש בחירה בין BTC, ETH, SOL ו-BNB.', '\n\nSource: DefiLlama (free, no key), refreshed every 6 hours. The chart lets you pick BTC, ETH, SOL or BNB.'];
  const CHE = (id, t, d, h, e, ph, pe) => { CYE(id, t, d, h + CHL[0], e + CHL[1]); PRE(id, ph, pe); };
  CHE('chaintvl', ['כסף נעול ב-DeFi (TVL) לפי רשת', 'DeFi Value Locked (TVL) by Network'], ['כמה דולרים מופקדים באפליקציות DeFi על הרשת: BTC, ETH, SOL או BNB.', 'How many dollars are deposited in DeFi apps on the network: BTC, ETH, SOL or BNB.'],
    `מה זה: סך הכסף שמשתמשים הפקידו בחוזים חכמים על הרשת: הלוואות, בורסות מבוזרות, סטייקינג נזיל ועוד.

איך קוראים: עלייה מתמשכת = כסף חדש נכנס לאקוסיסטם. שימו לב שה-TVL נמדד בדולרים, ולכן הוא עולה גם כשהמטבע עצמו מתייקר בלי שנכנס כסף חדש.

קריטריונים להצלחה: המדד "עובד" כמדד לבריאות הרשת אם הוא מקדים או מאשר את מגמת המחיר: TVL שממשיך לעלות בזמן שהמחיר יורד מצביע על אמון בסיסי ברשת.

מגבלות: ספירה כפולה אפשרית (אותו כסף בכמה פרוטוקולים). ב-BTC ה-TVL קטן יחסית, כי רוב ה-DeFi לא רץ על רשת ביטקוין עצמה.`,
    `What it is: the total users have deposited in smart contracts on the network: lending, decentralised exchanges, liquid staking and more.

How to read it: a sustained rise = new money entering the ecosystem. Note that TVL is measured in dollars, so it also rises when the coin itself gets more expensive without new money.

Success criteria: it "works" as a network-health gauge if it leads or confirms the price trend: TVL that keeps rising while price falls points to underlying confidence in the network.

Limits: possible double counting (the same money in several protocols). For BTC TVL is relatively small, since most DeFi does not run on bitcoin's own network.`,
    `המטרה: למדוד כמה כסף "עובד" ברשת: כמה המשתמשים סומכים עליה מספיק כדי להפקיד בה.

מה רואים בגרף: הקו הצבעוני = TVL בדולרים (ציר שמאלי, לוגריתמי). הקו האפור = מחיר המטבע (ציר ימני).`,
    `Purpose: measure how much money "works" on the network: how far users trust it enough to deposit.

What you see: the coloured line = TVL in dollars (left axis, log). The grey line = the coin's price (right axis).`);
  CHE('chainfees', ['עמלות הרשת ביום', 'Network Fees per Day'], ['כמה דולרים המשתמשים שילמו ביום לרשת עצמה: BTC, ETH, SOL או BNB.', 'How many dollars users paid per day to the network itself: BTC, ETH, SOL or BNB.'],
    `מה זה: סך העמלות שהמשתמשים שילמו לרשת (לכורים או למאמתים) כדי שהטרנזקציות שלהם ייכנסו לבלוק.

איך קוראים: עמלות הן מדד לביקוש אמיתי: אנשים משלמים רק כשהם באמת צריכים את הרשת. קפיצות בעמלות מופיעות בתקופות של עומס וספקולציה. הקו הכהה = ממוצע 30 יום.

קריטריונים להצלחה: המדד "עובד" אם עלייה מתמשכת בממוצע מלווה תקופות של צמיחה ברשת, וירידה מתמשכת מלווה תקופות של חוסר עניין.

מגבלות: בחלק מהרשתות (למשל ETH) חלק מהעמלה נשרף, ולכן זו לא בדיוק הכנסה של המאמתים. רשתות זולות (SOL, BNB) יכולות להיות עמוסות מאוד עם עמלות נמוכות.`,
    `What it is: the total fees users paid to the network (miners or validators) to get their transactions into a block.

How to read it: fees measure real demand: people pay only when they really need the network. Fee spikes come in busy, speculative periods. The dark line = 30-day average.

Success criteria: it "works" if a sustained rise in the average accompanies network growth, and a sustained decline accompanies loss of interest.

Limits: on some networks (e.g. ETH) part of the fee is burned, so it is not exactly validator income. Cheap networks (SOL, BNB) can be very busy with low fees.`,
    `המטרה: לראות כמה ביקוש אמיתי יש לרשת: כמה כסף אנשים מוכנים לשלם כדי להשתמש בה.

מה רואים בגרף: הקו הבהיר = עמלות יומיות בדולרים, הקו הכהה = ממוצע 30 יום (ציר שמאלי, לוגריתמי). הקו האפור = מחיר המטבע (ציר ימני).`,
    `Purpose: see how much real demand the network has: how much money people are willing to pay to use it.

What you see: the light line = daily fees in dollars, the dark line = 30-day average (left axis, log). The grey line = the coin's price (right axis).`);
  CHE('chaindex', ['נפח מסחר ב-DEX לפי רשת', 'DEX Volume by Network'], ['כמה דולרים נסחרו ביום בבורסות מבוזרות על הרשת: BTC, ETH, SOL או BNB.', 'How many dollars traded per day on decentralised exchanges on the network: BTC, ETH, SOL or BNB.'],
    `מה זה: סך המסחר היומי בבורסות מבוזרות (Uniswap, Raydium, PancakeSwap ודומיהן) שרצות על הרשת.

איך קוראים: נפח גבוה = הרבה פעילות ספקולטיבית, לרוב בשלבים חמים של השוק ובגלי מטבעות חדשים (מימקוינים). ירידה מתמשכת = השוק נרגע. הקו הכהה = ממוצע 30 יום.

קריטריונים להצלחה: המדד "עובד" אם שיאי נפח מופיעים סמוך לשיאי ספקולציה, ונפח נמוך מופיע בתקופות שקטות שבהן היו תחתיות.

מגבלות: חלק מהנפח הוא מסחר של בוטים וארביטראז'. ב-BTC הנפח זניח, כי אין כמעט DEX על רשת ביטקוין עצמה.`,
    `What it is: total daily trading on decentralised exchanges (Uniswap, Raydium, PancakeSwap and the like) running on the network.

How to read it: high volume = a lot of speculative activity, usually in hot market phases and new-coin (memecoin) waves. A sustained decline = the market cooling. The dark line = 30-day average.

Success criteria: it "works" if volume peaks appear near speculative peaks, and low volume appears in quiet periods where lows formed.

Limits: part of the volume is bot and arbitrage trading. For BTC volume is negligible, since there are hardly any DEXs on bitcoin's own network.`,
    `המטרה: למדוד כמה ספקולציה ומסחר יש ברשת: מדחום של "החום" באקוסיסטם.

מה רואים בגרף: הקו הבהיר = נפח יומי בדולרים, הקו הכהה = ממוצע 30 יום (ציר שמאלי, לוגריתמי). הקו האפור = מחיר המטבע (ציר ימני).`,
    `Purpose: measure how much speculation and trading the network has: a thermometer of the ecosystem's "heat".

What you see: the light line = daily volume in dollars, the dark line = 30-day average (left axis, log). The grey line = the coin's price (right axis).`);
  CHE('chainstables', ['סטייבלקוינים על הרשת', 'Stablecoins on the Network'], ['כמה דולרים דיגיטליים (USDT, USDC ועוד) יושבים על הרשת: ETH, SOL או BNB.', 'How many digital dollars (USDT, USDC and more) sit on the network: ETH, SOL or BNB.'],
    `מה זה: השווי הכולל של הסטייבלקוינים שקיימים על הרשת.

איך קוראים: סטייבלקוינים הם "מזומן" בתוך עולם הקריפטו. כשהכמות גדלה, יש יותר כוח קנייה שמוכן להיכנס למטבעות, וזה נחשב רוח גבית למחיר. כשהיא מתכווצת, כסף יוצא מהאקוסיסטם.

קריטריונים להצלחה: המדד "עובד" אם צמיחה בסטייבלקוינים מקדימה או מלווה עליות מחיר, ויציאת סטייבלקוינים מלווה ירידות.

מגבלות: על רשת ביטקוין עצמה כמעט אין סטייבלקוינים, ולכן ל-BTC אין נתון. חלק מהסטייבלקוינים יושבים בבורסות ולא בשימוש פעיל.`,
    `What it is: the total value of stablecoins existing on the network.

How to read it: stablecoins are "cash" inside crypto. When the amount grows, more buying power is ready to enter coins, seen as a tailwind for price. When it shrinks, money is leaving the ecosystem.

Success criteria: it "works" if stablecoin growth leads or accompanies price rises, and stablecoin outflows accompany declines.

Limits: bitcoin's own network holds almost no stablecoins, so BTC has no data. Some stablecoins sit on exchanges rather than in active use.`,
    `המטרה: לדעת כמה כוח קנייה זמין יש ברשת: כמה "מזומן" מחכה בצד.

מה רואים בגרף: הקו הירוק = שווי הסטייבלקוינים בדולרים (ציר שמאלי, לוגריתמי). הקו האפור = מחיר המטבע (ציר ימני).`,
    `Purpose: know how much buying power the network has: how much "cash" is waiting on the side.

What you see: the green line = stablecoin value in dollars (left axis, log). The grey line = the coin's price (right axis).`);
  // ----- tools (2026-12-07): DCA by risk level, exit planner -----
  CYE('riskdca', ['DCA לפי רמת סיכון', 'DCA by Risk Level'], ['קנייה קבועה שמשתנה לפי רמת הסיכון: יותר כשזול, פחות או בכלל לא כשיקר. כולל השוואה ל-DCA רגיל.', 'A regular buy that scales with the risk level: more when cheap, less or nothing when expensive. Compared with plain DCA.'],
    `מה זה: במקום לקנות את אותו סכום בכל פעם (DCA רגיל), קונים לפי רמת הסיכון של אותו יום. ברירת המחדל: פי 3 מהסכום כשהסיכון 0–0.2, פי 2 ב-0.2–0.4, פי 1 ב-0.4–0.6, חצי ב-0.6–0.8, ולא קונים בכלל מעל 0.8. אפשר לשנות כל מכפיל, ולהוסיף מכירה חלקית כשהסיכון מעל 0.8.

איך משתמשים: בוחרים נכס, סכום בסיס, תדירות ותאריך התחלה. המחשבון מריץ את האסטרטגיה על ההיסטוריה ומשווה אותה ל-DCA רגיל באותם מועדים. בתיבה הצהובה כתוב כמה לקנות בקנייה הבאה לפי הסיכון של היום.

קריטריונים להצלחה: האסטרטגיה "עובדת" אם המחיר הממוצע שלה נמוך מזה של DCA רגיל והתשואה שלה גבוהה יותר, ברוב תקופות ההתחלה, ולא רק בתקופה אחת שנבחרה.

מגבלות: מודל הסיכון של היום "מכיר" את כל ההיסטוריה, ולכן הבדיקה על העבר אופטימית. סכום ההשקעה הכולל משתנה (בתקופות זולות משקיעים יותר), ולכן משווים תשואה באחוזים ומחיר ממוצע, לא רק סכומים. זה לא ייעוץ השקעות.`,
    `What it is: instead of buying the same amount each time (plain DCA), buy according to that day's risk level. Default: 3x the amount at risk 0–0.2, 2x at 0.2–0.4, 1x at 0.4–0.6, half at 0.6–0.8, and nothing above 0.8. Every multiplier can be changed, and partial selling above 0.8 can be added.

How to use it: pick an asset, base amount, frequency and start date. The calculator runs the strategy over history and compares it with plain DCA on the same dates. The yellow box says how much to buy on the next buy at today's risk.

Success criteria: the strategy "works" if its average cost is lower than plain DCA and its return higher, for most start dates, not just one chosen period.

Limits: today's risk model "knows" all of history, so the backtest is optimistic. Total invested differs (more is invested in cheap periods), so compare percentage return and average cost, not just amounts. Not investment advice.`);
  PRE('riskdca', `המטרה: להפוך את רמת הסיכון לתוכנית קנייה ממושמעת: לקנות יותר כשזול ופחות כשיקר, בלי לנחש.

מה רואים: טופס הגדרות, טבלת מכפילים לכל רמת סיכון, תיבה צהובה עם "מה לקנות היום", שש תוצאות (שלוש לאסטרטגיה ושלוש ל-DCA רגיל), וגרף: קו זהב = שווי התיק לפי סיכון, קו כחול = שווי ב-DCA רגיל. הקווים המקווקווים = כמה הושקע.`,
    `Purpose: turn the risk level into a disciplined buying plan: buy more when cheap and less when expensive, without guessing.

What you see: a settings form, a multiplier table per risk level, a yellow "what to buy today" box, six results (three for the strategy, three for plain DCA) and a chart: gold line = portfolio value, risk-based; blue line = value with plain DCA. Dashed lines = amount invested.`);
  CYE('exitplan', ['מתכנן יציאה לפי רמת סיכון', 'Exit Planner by Risk Level'], ['תוכנית מכירה הדרגתית: כמה ביטקוין למכור בכל רמת סיכון, ובאיזה מחיר היום כל רמה תגיע.', 'A gradual selling plan: how much bitcoin to sell at each risk level, and at what price each level would be reached today.'],
    `מה זה: מזינים כמה ביטקוין יש לכם, מחיר קנייה ממוצע, וכמה אחוז למכור בכל רמת סיכון (0.6, 0.7, 0.8, 0.9, 0.95). המחשבון מוצא לכל רמה את המחיר שבו הסיכון המסכם של ביטקוין יגיע אליה היום, לפי מודל הסיכון החי, ומחשב כמה תמכרו, כמה תקבלו ומה הרווח מול מחיר הקנייה.

איך משתמשים: קובעים מראש "סולם יציאה", ובכל פעם שהסיכון מגיע לרמה מוכרים את החלק שהוגדר. כך לא צריך לנחש את השיא, והרגש לא מנהל את ההחלטה. המחירים בטבלה עולים מעצמם עם הזמן, כי קווי המודל עולים, ולכן כדאי לחזור לכלי מדי חודש.

קריטריונים להצלחה: התוכנית "עובדת" אם רוב המכירות קורות ברמות סיכון גבוהות (0.8 ומעלה), כלומר באזורים שבהם היסטורית היו שיאים, ולא בפאניקה בזמן ירידות.

מגבלות: המחיר לכל רמה נכון להיום. בפועל הרמה תגיע בעתיד, כשקווי המודל יהיו גבוהים יותר. מודל הסיכון יכול לטעות, ובמחזור עם תשואה פוחתת הסיכון אולי לא יגיע ל-0.95 בכלל. זה לא ייעוץ השקעות.`,
    `What it is: enter how much bitcoin you hold, your average cost and what % to sell at each risk level (0.6, 0.7, 0.8, 0.9, 0.95). For each level the calculator finds the price at which bitcoin's summary risk would reach it today, using the live risk model, and computes how much you sell, what you receive and the gain versus your cost.

How to use it: set an "exit ladder" in advance, and each time risk reaches a level sell the set part. That way you do not need to guess the top, and emotion does not run the decision. Prices in the table rise by themselves over time, since the model lines rise, so revisit monthly.

Success criteria: the plan "works" if most sales happen at high risk levels (0.8 and up), the zones where tops formed historically, and not in panic during declines.

Limits: the price per level is as of today. In practice the level will come in the future, when the model lines are higher. The risk model can be wrong, and with diminishing returns risk may never reach 0.95. Not investment advice.`);
  PRE('exitplan', `המטרה: לתכנן מראש מתי ובאיזה קצב לממש רווחים, לפי רמות סיכון ולא לפי תחושות.

מה רואים: טופס (כמות, מחיר קנייה ואחוזי מכירה לכל רמה), תיבה צהובה עם סיכום (סך התמורה וכמה ביטקוין יישארו), וטבלה: לכל רמת סיכון, המחיר שבו מגיעים אליה היום, המרחק מהמחיר הנוכחי, כמה למכור, התמורה והרווח מול מחיר הקנייה.`,
    `Purpose: plan in advance when and how fast to take profit, by risk levels rather than feelings.

What you see: a form (amount, cost and sell % per level), a yellow summary box (total proceeds and how much bitcoin remains) and a table: for each risk level, the price that reaches it today, the distance from price now, how much to sell, the proceeds and the gain versus your cost.`);
})(window.TX);
