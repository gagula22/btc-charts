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
})(window.TX);
