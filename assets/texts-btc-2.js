/* Chart texts: indicators + on-chain. [Hebrew, English] */
window.TX = window.TX || {};
(function (TX) {
  'use strict';
  const E = (id, t, d, x) => { TX[id] = { t, d, x }; };

  // ===== indicators =====
  E('rsid', ['RSI יומי', 'Daily RSI'],
    ['מדד העוצמה היחסית (14 ימים): קנייה ומכירה מוגזמות בטווח הקצר.', 'Relative Strength Index (14 days): short-term overbought and oversold.'],
    [`מה זה: מתנד שבודק את היחס בין ימי העלייה לימי הירידה בשבועיים האחרונים, בסקאלה מ-0 עד 100.

איך לקרוא: מעל 70 השוק נחשב בקניית יתר, ומתחת ל-30 במכירת יתר. במגמה חזקה RSI יכול להישאר מעל 70 שבועות ארוכים, ולכן עדיף לחפש "סטיות": המחיר עושה שיא חדש וה-RSI לא, או להפך.

בהקשר של וויקוף: ירידה ל-30 ומטה עם נפח גבוה מתאימה לאירוע Selling Climax. RSI שעולה בזמן שהמחיר בודק שוב את השפל יכול לחזק זיהוי של Spring.`,
    `What it is: an oscillator comparing up days with down days over the last two weeks, on a 0–100 scale.

How to read it: above 70 the market is considered overbought, below 30 oversold. In a strong trend RSI can stay above 70 for weeks, so divergences are more useful: price makes a new high and RSI does not, or the reverse.

In Wyckoff terms: a drop to 30 or lower on heavy volume fits a Selling Climax. RSI rising while price retests the low can support a Spring reading.`]);
  E('rsiw', ['RSI שבועי', 'Weekly RSI'],
    ['RSI על נרות שבועיים: מצב השוק בטווח הבינוני.', 'RSI on weekly candles: the market\'s medium-term condition.'],
    [`מה זה: אותו RSI, מחושב על סגירות שבועיות. הוא מסנן את הרעש היומי ומשקף את המחזור.

איך לקרוא: בשיאי מחזור ה-RSI השבועי הגיע ל-85 ומעלה, ובתחתיות ירד לאזור 30. חזרה מעל 50 אחרי שוק דובי ארוך סימנה לא פעם את תחילת המגמה החדשה. הכרטיס "RSI שבועי" למעלה מתעדכן עם המחיר החי.

מגבלות: כל שיא מחזור הגיע לרמה מעט נמוכה יותר, כך שהקווים 70 ו-30 הם קווים מנחים ולא גבולות.`,
    `What it is: the same RSI calculated on weekly closes. It filters daily noise and reflects the cycle.

How to read it: at cycle tops weekly RSI reached 85 or higher, and at bottoms it fell to around 30. Moving back above 50 after a long bear market has often marked the start of a new trend. The "Weekly RSI" card above updates with the live price.

Limits: each cycle top reached a slightly lower level, so 70 and 30 are guides, not limits.`]);
  E('rsim', ['RSI חודשי', 'Monthly RSI'],
    ['RSI על נרות חודשיים: התמונה הגדולה של המחזור.', 'RSI on monthly candles: the cycle\'s big picture.'],
    [`מה זה: RSI על סגירות חודשיות, הטווח הארוך ביותר. כל נקודה מייצגת חודש שלם.

איך לקרוא: שיאי המחזורים הגיעו ל-RSI חודשי של 90 ומעלה, עם מגמה יורדת משיא לשיא. תחתיות מחזור הופיעו סביב 40 עד 50, שבמונחים חודשיים זו רמה "קרה". המעבר מעל 50 אחרי תחתית היה איתות ארוך טווח חיובי.

למה זה שימושי: הגרף מגן מפני "רעש": שבוע רע אחד לא מזיז אותו.`,
    `What it is: RSI on monthly closes, the longest timeframe. Each point is a whole month.

How to read it: cycle tops reached a monthly RSI of 90 or more, with each top lower than the last. Cycle bottoms appeared around 40–50, which is cold in monthly terms. Crossing back above 50 after a bottom has been a positive long-term signal.

Why it is useful: it ignores noise; one bad week does not move it.`]);
  E('macdw', ['MACD שבועי', 'Weekly MACD'],
    ['ההפרש בין ממוצע אקספוננציאלי של 12 שבועות לממוצע של 26, עם קו סיגנל והיסטוגרמה.', 'The difference between 12-week and 26-week exponential averages, with a signal line and histogram.'],
    [`מה זה: מדד מומנטום. קו ה-MACD עולה כשהמגמה הקצרה מאיצה ביחס לארוכה, ויורד כשהיא מאטה.

איך לקרוא: חציית קו ה-MACD מעל קו הסיגנל (ממוצע של 9 תקופות) היא איתות חיובי, ומתחתיו שלילי. ההיסטוגרמה מראה את המרחק ביניהם: עמודות שמתקצרות אומרות שהמומנטום נחלש עוד לפני החצייה. על גרף שבועי האיתותים מעטים יחסית אבל משמעותיים יותר.

מגבלות: MACD מבוסס על ממוצעים, ולכן תמיד מאחר. בשוק צדדי הוא מייצר הרבה איתותים כוזבים.`,
    `What it is: a momentum gauge. The MACD line rises when the short trend accelerates relative to the long one and falls when it slows.

How to read it: the MACD line crossing above the signal line (a 9-period average) is a positive signal; crossing below is negative. The histogram shows the gap between them: shrinking bars mean momentum is fading even before the cross. On a weekly chart the signals are few but more meaningful.

Limits: MACD is built from averages, so it always lags, and in a sideways market it gives many false signals.`]);
  E('stochrsi', ['Stochastic RSI', 'Stochastic RSI'],
    ['איפה ה-RSI היומי נמצא בטווח של 14 הימים האחרונים. רגיש מאוד ומתאים לטווח הקצר.', 'Where the daily RSI sits within its last-14-day range. Very sensitive; suited to the short term.'],
    [`מה זה: "RSI של ה-RSI". במקום למדוד את המחיר, הוא מודד איפה ה-RSI נמצא ביחס לערכים הגבוה והנמוך שלו בשבועיים האחרונים.

איך לקרוא: מעל 80 ה-RSI בקצה העליון של הטווח שלו, ומתחת ל-20 בקצה התחתון. חציית %K מעל %D באזור 20 היא איתות קנייה קצר טווח, וההפך באזור 80.

מגבלות: מדד מהיר מאוד, שמתאים לתזמון כניסות בתוך מגמה שכבר זוהתה, ולא לקביעת המגמה עצמה.`,
    `What it is: "the RSI of the RSI". Instead of price, it measures where RSI sits relative to its own high and low over the last two weeks.

How to read it: above 80 RSI is at the top of its range, below 20 at the bottom. %K crossing above %D near 20 is a short-term buy signal, and the opposite near 80.

Limits: a very fast indicator, suited to timing entries inside a trend you have already identified, not to deciding the trend.`]);
  E('boll', ['רצועות בולינג\'ר', 'Bollinger Bands'],
    ['ממוצע של 20 ימים ושתי סטיות תקן מעליו ומתחתיו.', 'A 20-day average with bands two standard deviations above and below.'],
    [`מה זה: רצועות שמתרחבות כשהשוק תנודתי ומתכווצות כשהוא רגוע.

איך לקרוא: מגע ברצועה העליונה במגמה עולה הוא סימן לכוח, לא בהכרח למכירה. סגירה מחוץ לרצועה ואחריה חזרה פנימה יכולה לסמן מיצוי. התכווצות חזקה של הרצועות ("Squeeze") באה לעיתים קרובות לפני תנועה גדולה, בלי לומר לאיזה כיוון.

בהקשר של וויקוף: התכווצות ממושכת בתוך טווח מסחר מתאימה לשלב B או C, לפני הפריצה.`,
    `What it is: bands that widen when the market is volatile and narrow when it is calm.

How to read it: touching the upper band in an uptrend is a sign of strength, not necessarily a sell. A close outside the band followed by a move back inside can signal exhaustion. A strong contraction (a "squeeze") often comes before a big move, without telling you the direction.

In Wyckoff terms: a long contraction inside a trading range fits Phase B or C, before the breakout.`]);
  E('bbw', ['רוחב רצועות בולינג\'ר', 'Bollinger Band Width'],
    ['רוחב הרצועות באחוזים מהממוצע: מדד פשוט לתנודתיות.', 'Band width as a percent of the average: a simple volatility gauge.'],
    [`מה זה: המרחק בין הרצועה העליונה לתחתונה, באחוזים מהממוצע.

איך לקרוא: ערכים נמוכים היסטורית מסמנים שקט לפני סערה. ככל שהשוק רגוע יותר, כך התנועה שאחריו נוטה להיות חדה יותר. ערכים גבוהים מאוד מופיעים בזמן קריסות או ראליים פראיים, ובדרך כלל לא נמשכים זמן רב.

שימוש מעשי: כשהרוחב בשפל של כמה חודשים, זה זמן טוב להכין תוכנית לשני הכיוונים.`,
    `What it is: the distance between the upper and lower bands as a percent of the average.

How to read it: historically low values mark the calm before a storm: the quieter the market, the sharper the move that tends to follow. Very high values appear during crashes or wild rallies and usually do not last.

Practical use: when the width is at a multi-month low, it is a good time to prepare a plan for both directions.`]);
  E('vol30', ['תנודתיות 30 יום', '30-day volatility'],
    ['סטיית התקן של התשואות היומיות ב-30 הימים האחרונים, בשנתיות.', 'The standard deviation of daily returns over the last 30 days, annualized.'],
    [`מה זה: כמה המחיר "קופץ" בחודש האחרון, בתרגום לשנה. 60% אומר שבשנה טיפוסית המחיר עשוי לזוז כ-60% לכל כיוון.

איך לקרוא: התנודתיות של ביטקוין יורדת לאורך השנים, אבל עדיין גבוהה בהרבה ממניות. תקופות של תנודתיות נמוכה מאוד הסתיימו בדרך כלל בתנועה חדה. קפיצות פתאומיות מופיעות באירועי קריסה.

למה זה שימושי: לקביעת גודל פוזיציה. ככל שהתנודתיות גבוהה יותר, הסטופ צריך להיות רחב יותר והפוזיציה קטנה יותר.`,
    `What it is: how much price has been jumping over the last month, scaled to a year. 60% means price might move about 60% either way in a typical year.

How to read it: bitcoin's volatility has fallen over the years but is still far above stocks. Periods of very low volatility have usually ended with a sharp move, and sudden spikes appear during crashes.

Why it is useful: for position sizing. The higher the volatility, the wider the stop needs to be and the smaller the position.`]);
  E('vol365', ['תנודתיות שנתית', '1-year volatility'],
    ['סטיית התקן של התשואות היומיות בשנה האחרונה, בשנתיות.', 'The standard deviation of daily returns over the last year, annualized.'],
    [`מה זה: אותו חישוב על חלון של שנה, שמראה את מגמת התנודתיות ארוכת הטווח.

איך לקרוא: הקו מראה את ההתבגרות של הנכס: מ-150% ויותר בשנים הראשונות לטווח נמוך בהרבה היום. ירידה מתמשכת בתנודתיות היא אחד הסימנים לכניסת הון מוסדי ולשוק עמוק יותר.

למה זה שימושי: כדי לשים בפרופורציה את התנודות של היום. גם ירידה של 30% היא חלק מהטווח הרגיל של ביטקוין.`,
    `What it is: the same calculation over a one-year window, showing the long-term volatility trend.

How to read it: the line shows the asset maturing, from 150% or more in the early years to much lower levels today. A steady decline in volatility is one of the signs of institutional money and a deeper market.

Why it is useful: it puts today's swings in proportion. Even a 30% drop is within bitcoin's normal range.`]);
  E('sharpe', ['Sharpe Ratio שנתי', '1-year Sharpe ratio'],
    ['התשואה השנתית חלקי התנודתיות: כמה תשואה קיבלת על כל יחידת סיכון.', 'Annual return divided by volatility: return per unit of risk.'],
    [`מה זה: מדד קלאסי לתשואה מותאמת סיכון. כאן מחושב על השנה האחרונה, בלי ריבית חסרת סיכון (הנחה של 0).

איך לקרוא: מעל 1 נחשב טוב, ומעל 2 מצוין. ביטקוין הגיע לערכים גבוהים מאוד בשנים שוריות ולערכים שליליים בשנים דוביות. ערכים קיצוניים כלפי מעלה הופיעו קרוב לשיאים, כי הם אומרים שהשוק עלה הרבה בלי לתקן.

למה זה שימושי: להשוואה בין נכסים. אפשר לשאול אם התשואה של ביטקוין מצדיקה את התנודתיות שלו ביחס למניות או לזהב.`,
    `What it is: a classic risk-adjusted return measure, calculated here over the last year with a zero risk-free rate.

How to read it: above 1 is considered good, above 2 excellent. Bitcoin reached very high values in bull years and negative values in bear years. Extreme highs appeared near tops, because they mean the market rose a lot without correcting.

Why it is useful: for comparing assets. You can ask whether bitcoin's return justifies its volatility compared with stocks or gold.`]);
  E('sortino', ['Sortino Ratio שנתי', '1-year Sortino ratio'],
    ['כמו Sharpe, אבל סופר רק את התנודתיות כלפי מטה.', 'Like Sharpe, but counts only downside volatility.'],
    [`מה זה: גרסה של Sharpe שמענישה רק ירידות. קפיצות חדות כלפי מעלה, שהן אופייניות לביטקוין, לא נחשבות "סיכון".

איך לקרוא: מאחר שלביטקוין יש הרבה תנודתיות כלפי מעלה, Sortino שלו גבוה בדרך כלל מה-Sharpe. פער גדול ביניהם אומר שהתנודתיות הייתה בעיקר בעליות.

למה זה שימושי: הוא מתאר טוב יותר את החוויה של משקיע, שבדרך כלל לא מתלונן על עליות חדות.`,
    `What it is: a version of Sharpe that penalizes only declines. Sharp upward jumps, which are typical of bitcoin, do not count as "risk".

How to read it: because bitcoin has a lot of upside volatility, its Sortino is usually higher than its Sharpe. A big gap between them means volatility came mostly from rallies.

Why it is useful: it better reflects an investor's experience; few people complain about sharp rises.`]);
  E('roi1y', ['תשואה של שנה (ROI)', '1-year ROI'],
    ['כמה הרוויח או הפסיד מי שקנה בדיוק שנה לפני כל יום.', 'What someone who bought exactly one year earlier made or lost on each day.'],
    [`מה זה: התשואה המתגלגלת של שנה: לכל יום, היחס בין המחיר באותו יום למחיר שנה קודם.

איך לקרוא: שיאים של מאות ואלפי אחוזים הופיעו בשיאי מחזור. ערכים שליליים עמוקים הופיעו בשוקי דובים. מעבר מתשואה שלילית לחיובית סימן לא פעם את סוף שוק הדובים.

למה זה שימושי: הוא מראה בבירור את ההחלשות של התשואות הקיצוניות לאורך המחזורים.`,
    `What it is: the rolling one-year return: for each day, price that day relative to price a year earlier.

How to read it: peaks of hundreds or thousands of percent appeared at cycle tops, and deep negative values in bear markets. A switch from negative to positive has often marked the end of a bear market.

Why it is useful: it clearly shows extreme returns fading over the cycles.`]);
  E('cagr4y', ['תשואה שנתית ממוצעת ל-4 שנים', '4-year CAGR'],
    ['התשואה השנתית הממוצעת של מי שקנה ארבע שנים קודם והחזיק.', 'The average annual return for someone who bought four years earlier and held.'],
    [`מה זה: התשואה השנתית המצטברת (CAGR) על פני מחזור שלם. ארבע שנים מבטלות כמעט לגמרי את השאלה "באיזה שלב במחזור קניתי".

איך לקרוא: ההיסטוריה של הקו הזה היא אחת העובדות המרשימות בביטקוין: כמעט בכל נקודה, החזקה של ארבע שנים הניבה תשואה חיובית. עם הזמן הערכים יורדים, אבל עדיין גבוהים משל רוב הנכסים.

מגבלות: ביצועי עבר אינם מבטיחים את העתיד, והקו מושפע מאוד מהשנים הראשונות.`,
    `What it is: the compound annual growth rate (CAGR) over a full cycle. Four years almost removes the question of where in the cycle you bought.

How to read it: this line's history is one of bitcoin's most striking facts: at almost every point, a four-year hold produced a positive return. Values fall over time but remain higher than most assets.

Limits: past performance does not guarantee the future, and the line is heavily influenced by the early years.`]);
  E('zprice', ['ציון Z של המחיר (שנה)', 'Price Z-score (1 year)'],
    ['כמה סטיות תקן המחיר נמצא מהממוצע של השנה האחרונה.', 'How many standard deviations price is from its one-year average.'],
    [`מה זה: מדד סטטיסטי פשוט של "קיצוניות". 0 אומר שהמחיר על הממוצע השנתי, 2 שהוא גבוה מאוד ביחס לשנה, ו-‎-1 שהוא נמוך.

איך לקרוא: ערכים מעל 2 הופיעו בהאצות חדות שנטו להתקרר אחר כך. ערכים מתחת ל-‎-1 הופיעו בירידות חדות. הסטטיסטיקה כאן לא מדויקת, כי המחירים לא מתפלגים נורמלית, אבל היא נותנת מסגרת נוחה.

שימוש מעשי: טוב לזיהוי מהיר של מצבים חריגים בטווח הבינוני.`,
    `What it is: a simple statistical measure of how extreme price is. 0 means price is on its yearly average, 2 means very high relative to the year, -1 means low.

How to read it: values above 2 appeared during sharp accelerations that tended to cool afterward, and values below -1 during sharp drops. The statistics are rough because prices are not normally distributed, but the frame is useful.

Practical use: quick detection of unusual conditions in the medium term.`]);

  // ===== on-chain =====
  E('realized', ['Realized Price', 'Realized Price'],
    ['המחיר הממוצע שבו כל מטבע זז לאחרונה ברשת, כלומר בסיס העלות של השוק.', 'The average price at which each coin last moved on-chain: the market\'s cost basis.'],
    [`מה זה: במקום לתמחר כל מטבע במחיר של היום, מתמחרים אותו במחיר שבו הוא זז בפעם האחרונה. הממוצע של כל המטבעות הוא ה-Realized Price, מעין "מחיר הקנייה הממוצע" של כל המחזיקים.

איך מחשבים: כאן הוא מחושב כמחיר חלקי MVRV, לפי נתוני blockchain.com.

איך לקרוא: כשהמחיר מתחת לקו, המחזיק הממוצע בהפסד. היסטורית אלה היו תקופות של כניעה ותחתית, וזמן טוב להצטברות. כשהמחיר רחוק מעליו, רוב השוק ברווח גדול ויש יותר מוטיבציה למכור.

בהקשר של וויקוף: אזור ה-Realized Price מתאים לאזור שבו "הכסף החכם" צובר בשלבים A עד C.`,
    `What it is: instead of valuing every coin at today's price, value it at the price at which it last moved. The average across all coins is the Realized Price, a kind of average purchase price of all holders.

How it is calculated: here it is price divided by MVRV, from blockchain.com data.

How to read it: when price is below the line, the average holder is at a loss. Historically those were periods of capitulation and bottoming, and a good time to accumulate. When price is far above it, most of the market sits on big profits and has more incentive to sell.

In Wyckoff terms: the Realized Price area fits the zone where "smart money" accumulates during Phases A to C.`]);
  E('rcap', ['שווי ממומש מול שווי שוק', 'Realized cap vs market cap'],
    ['שני השווים של הרשת: לפי המחיר היום, ולפי המחיר שבו כל מטבע זז לאחרונה.', 'The network\'s two valuations: at today\'s price, and at the price each coin last moved.'],
    [`מה זה: שווי השוק (Market Cap) הוא מחיר כפול היצע. השווי הממומש (Realized Cap) הוא סכום השווי של כל מטבע במחיר שבו הוא זז לאחרונה, והוא מתקרב ל"כסף האמיתי" שנכנס לרשת.

איך לקרוא: השווי הממומש עולה בהדרגה ויציב הרבה יותר. כששני הקווים נוגעים או ששווי השוק יורד מתחת, השוק בתחתית. הפער ביניהם הוא הרווח הלא ממומש של השוק כולו.

למה זה שימושי: השווי הממומש עולה כשכסף חדש נכנס, ולכן מגמה עולה שלו מראה ביקוש אמיתי ולא רק תנודות מחיר.`,
    `What it is: market cap is price times supply. Realized cap is the sum of every coin valued at the price it last moved, which approximates the "real money" that has entered the network.

How to read it: realized cap rises gradually and is far more stable. When the two lines touch, or market cap dips below, the market is at a bottom. The gap between them is the whole market's unrealized profit.

Why it is useful: realized cap rises when new money comes in, so its uptrend shows real demand, not just price swings.`]);
  E('mvrv', ['MVRV', 'MVRV'],
    ['שווי השוק חלקי השווי הממומש. מתחת ל-1 השוק בהפסד ממוצע, ומעל 3.5 בדרך כלל קרוב לשיא.', 'Market value divided by realized value. Below 1 the market is at an average loss; above 3.5 it is usually near a top.'],
    [`מה זה: היחס בין שווי השוק לשווי הממומש, כלומר פי כמה המחיר של היום גבוה מבסיס העלות הממוצע.

איך לקרוא: MVRV של 2 אומר שהמחזיק הממוצע ברווח של 100%. מתחת ל-1 המחזיק הממוצע בהפסד, וזה קרה רק בתחתיות עמוקות. מעל 3.5 השוק היה בדרך כלל באופוריה. הכרטיס "MVRV" למעלה מחושב עם המחיר החי.

מגבלות: השיאים של המדד יורדים ממחזור למחזור, כך שהרמה של 3.5 עלולה לא להיות מושגת שוב.`,
    `What it is: the ratio between market cap and realized cap, i.e. how many times today's price is above the average cost basis.

How to read it: an MVRV of 2 means the average holder is up 100%. Below 1 the average holder is at a loss, which has happened only at deep bottoms. Above 3.5 the market has usually been euphoric. The "MVRV" card above uses the live price.

Limits: the indicator's peaks are falling cycle by cycle, so 3.5 may not be reached again.`]);
  E('mvrvz', ['MVRV Z-Score', 'MVRV Z-Score'],
    ['כמה סטיות תקן שווי השוק רחוק מהשווי הממומש. מתחת ל-0 היו תחתיות, ומעל 7 שיאים.', 'How many standard deviations market cap is from realized cap. Below 0 marked bottoms; above 7 tops.'],
    [`מה זה: גרסה מנורמלת של MVRV. במקום יחס, מודדים את הפער בין שווי השוק לשווי הממומש ביחידות של סטיית התקן ההיסטורית של שווי השוק.

איך מחשבים: Z = (שווי שוק − שווי ממומש) ÷ סטיית התקן של שווי השוק מתחילת הנתונים ועד אותו יום.

איך לקרוא: האזור הירוק מתחת ל-0 תפס כמעט כל תחתית מחזור. מעל 7 השוק היה בשיא. זה אחד המדדים המדויקים ביותר היסטורית לזיהוי קצוות.

מגבלות: גם כאן השיאים נחלשים. בנוסף, ככל שעובר הזמן, סטיית התקן גדלה והמדד נעשה פחות רגיש.`,
    `What it is: a normalized MVRV. Instead of a ratio, it measures the gap between market cap and realized cap in units of market cap's historical standard deviation.

How it is calculated: Z = (market cap − realized cap) ÷ the standard deviation of market cap from the start of the data to that day.

How to read it: the green zone below 0 caught almost every cycle bottom; above 7 the market was at a top. Historically it is one of the most accurate tools for spotting extremes.

Limits: here too tops are getting weaker, and as time passes the standard deviation grows and the indicator becomes less sensitive.`]);
  E('nupl', ['NUPL', 'NUPL'],
    ['רווח/הפסד לא ממומש נטו: איזה חלק משווי השוק הוא רווח על הנייר.', 'Net Unrealized Profit/Loss: what share of market cap is paper profit.'],
    [`מה זה: NUPL = 1 − (שווי ממומש ÷ שווי שוק). הוא אומר איזה חלק מהשווי של היום הוא רווח שעוד לא מומש.

איך לקרוא: המדד מחולק לאזורים רגשיים: מתחת ל-0 "כניעה" (השוק כולו בהפסד), 0 עד 0.25 "תקווה ופחד", 0.25 עד 0.5 "אופטימיות", 0.5 עד 0.75 "אמונה", ומעל 0.75 "אופוריה". הכרטיס "NUPL" למעלה מציג את האזור הנוכחי.

בהקשר של וויקוף: אזור הכניעה מתאים ל-Selling Climax ולשלב A של הצטברות. אזור האופוריה מתאים ל-Buying Climax ולהפצה.`,
    `What it is: NUPL = 1 − (realized cap ÷ market cap). It tells you what share of today's value is profit that has not been realized.

How to read it: the indicator is split into emotional zones: below 0 "capitulation" (the whole market at a loss), 0–0.25 "hope and fear", 0.25–0.5 "optimism", 0.5–0.75 "belief", and above 0.75 "euphoria". The "NUPL" card above shows the current zone.

In Wyckoff terms: the capitulation zone fits the Selling Climax and Phase A of accumulation; the euphoria zone fits the Buying Climax and distribution.`]);
  E('mvrvbands', ['רצועות MVRV', 'MVRV bands'],
    ['ה-Realized Price כפול 1, 2 ו-3.5: רמות ה-MVRV כמחירים.', 'Realized Price ×1, ×2 and ×3.5: the MVRV levels as prices.'],
    [`מה זה: במקום להציג את MVRV כמספר, הגרף מתרגם את הרמות החשובות שלו למחירים על הגרף.

איך לקרוא: הקו הירוק הוא בסיס העלות (MVRV = 1). הקו הזהוב הוא המחיר שבו המחזיק הממוצע מכפיל את הכסף (MVRV = 2). הקו האדום הוא רמת האופוריה ההיסטורית (MVRV = 3.5).

שימוש מעשי: נותן מחירים קונקרטיים לתוכנית: אזור הצטברות ליד הקו הירוק, ואזורי מימוש הדרגתי מעל הקו הזהוב.`,
    `What it is: instead of showing MVRV as a number, the chart turns its key levels into prices.

How to read it: the green line is the cost basis (MVRV = 1). The gold line is where the average holder has doubled their money (MVRV = 2). The red line is the historical euphoria level (MVRV = 3.5).

Practical use: gives concrete prices for a plan: accumulate near the green line, take profits gradually above the gold line.`]);
  E('deltatop', ['Delta Price ו-Top Price', 'Delta Price and Top Price'],
    ['שני מודלים מבוססי On-chain לתחתית ולשיא, מהשווי הממומש ומהשווי הממוצע.', 'Two on-chain models for the bottom and the top, from realized cap and average cap.'],
    [`מה זה: שני קווים שפותחו כדי לסמן קצוות של מחזורים.

איך מחשבים: "השווי הממוצע" הוא הממוצע של שווי השוק מאז תחילת הנתונים. Delta Cap = שווי ממומש − שווי ממוצע, ו-Delta Price הוא Delta Cap חלקי ההיצע. Top Cap = שווי ממוצע × 35, ו-Top Price הוא Top Cap חלקי ההיצע.

איך לקרוא: Delta Price סימן בדיוק מפתיע את התחתיות של 2015 ו-2018. Top Price היה קרוב לשיאים המוקדמים, אבל במחזורים האחרונים השיאים היו רחוקים מתחתיו.

מגבלות: ה-Top Price מתאים פחות לשוק בוגר. כדאי להתייחס אליו כתקרה תיאורטית.`,
    `What it is: two lines designed to mark cycle extremes.

How it is calculated: "average cap" is the average market cap since the start of the data. Delta Cap = realized cap − average cap, and Delta Price is Delta Cap divided by supply. Top Cap = average cap × 35, and Top Price is Top Cap divided by supply.

How to read it: Delta Price marked the 2015 and 2018 bottoms surprisingly well. Top Price was close to the early tops, but recent tops have been far below it.

Limits: Top Price fits a mature market less well. Treat it as a theoretical ceiling.`]);
  E('thermocap', ['Thermocap', 'Thermocap'],
    ['כל מה ששולם לכורים אי פעם (בדולרים), מול שווי השוק.', 'Everything ever paid to miners (in dollars), against market cap.'],
    [`מה זה: Thermocap הוא הסכום המצטבר של הכנסות הכורים לאורך כל ההיסטוריה. הוא מייצג את "העלות" שהושקעה באבטחת הרשת.

איך מחשבים: מצטברים את ההכנסה היומית של הכורים בדולרים מתחילת הנתונים. בגרסה המקורית סוכמים רק את גמול הבלוקים, וכאן כלולות גם העמלות, ההבדל קטן.

איך לקרוא: היחס בין שווי השוק ל-Thermocap מראה כמה השוק מעריך את הרשת ביחס למה שהושקע בה. היחס עצמו מופיע בגרף הבא.`,
    `What it is: Thermocap is the cumulative miner revenue over all of history. It represents the "cost" invested in securing the network.

How it is calculated: daily miner revenue in dollars, summed from the start of the data. The original version sums only block rewards; this one includes fees too, a small difference.

How to read it: the ratio between market cap and Thermocap shows how the market values the network relative to what was spent on it. The ratio itself is in the next chart.`]);
  E('thermomult', ['Thermocap Multiple', 'Thermocap Multiple'],
    ['שווי השוק חלקי ה-Thermocap.', 'Market cap divided by Thermocap.'],
    [`מה זה: פי כמה שווי השוק גבוה מכל מה ששולם לכורים אי פעם.

איך לקרוא: ערכים נמוכים, בסביבת 8 ומטה, הופיעו בתחתיות. ערכים גבוהים מאוד, 32 ומעלה, הופיעו בשיאים המוקדמים. כמו ברוב המדדים, השיאים נחלשים עם הזמן, כי ה-Thermocap גדל כל הזמן.

למה זה שימושי: הוא מבוסס על נתון אמיתי של עלות, ולא רק על מחיר, ולכן משלים יפה את המדדים מבוססי המחיר.`,
    `What it is: how many times market cap exceeds everything ever paid to miners.

How to read it: low values, around 8 or below, appeared at bottoms; very high values, 32 and above, at early tops. As with most indicators, tops weaken over time because Thermocap keeps growing.

Why it is useful: it rests on a real cost figure, not just price, so it complements the price-based indicators well.`]);
  E('nvt', ['NVT Ratio', 'NVT Ratio'],
    ['שווי הרשת חלקי נפח הטרנזקציות היומי: "מכפיל הרווח" של ביטקוין.', 'Network value divided by daily transaction volume: bitcoin\'s "P/E ratio".'],
    [`מה זה: מדד שפיתח ווילי וו. הוא משווה את שווי הרשת לשימוש בפועל בה, כמו מכפיל רווח במניות.

איך לקרוא: NVT גבוה אומר שהשווי עולה מהר יותר מהשימוש, כלומר עלול להיות ספקולטיבי. NVT נמוך אומר שהרשת משמשת הרבה ביחס לשווי שלה. הנתונים כאן מ-blockchain.com, עם ממוצע של 30 ימים.

מגבלות: נפח הטרנזקציות ברשת מושפע מהעברות פנימיות של בורסות ומשכבות שניות כמו Lightning, כך שהמדד פחות מדויק משהיה פעם.`,
    `What it is: an indicator created by Willy Woo that compares network value with actual usage, like a P/E ratio for stocks.

How to read it: a high NVT means value is rising faster than usage and may be speculative. A low NVT means the network is heavily used relative to its value. Data here is from blockchain.com, with a 30-day average.

Limits: on-chain volume is affected by exchanges' internal transfers and by second layers such as Lightning, so the indicator is less precise than it once was.`]);
  E('nvts', ['NVT Signal', 'NVT Signal'],
    ['גרסה מוחלקת של NVT, עם ממוצע של 90 ימים לנפח הטרנזקציות.', 'A smoothed NVT, using a 90-day average of transaction volume.'],
    [`מה זה: שיפור של NVT שפיתח דמיטרי קלינאש: נפח הטרנזקציות מוחלק לפני החלוקה, כך שהמדד פחות קופצני ומגיב מהר יותר לשינויים במגמה.

איך לקרוא: עליות חדות של NVT Signal הופיעו לפני שיאים מקומיים, כשהמחיר עלה בלי שהשימוש ברשת עלה איתו. ירידה לרמות נמוכות היסטורית הופיעה בתחתיות.

מגבלות: אותן מגבלות של NVT: נפח On-chain לא מייצג את כל הפעילות הכלכלית.`,
    `What it is: an improved NVT developed by Dmitry Kalichkin: transaction volume is smoothed before dividing, so the indicator is less jumpy and reacts faster to trend changes.

How to read it: sharp NVT Signal rises appeared before local tops, when price rose without network usage keeping up. Drops to historically low levels appeared at bottoms.

Limits: the same as NVT: on-chain volume does not capture all economic activity.`]);
  E('ntx', ['טרנזקציות ביום', 'Transactions per day'],
    ['מספר הטרנזקציות המאושרות ביום, עם ממוצע של 30 ימים.', 'Confirmed transactions per day, with a 30-day average.'],
    [`מה זה: מדד בסיסי לשימוש ברשת: כמה טרנזקציות נכנסות לבלוקים בכל יום.

איך לקרוא: מגמה עולה מראה שימוש גובר. מאז 2023 חלק מהעלייה מגיע מ-Ordinals ו-Runes, כלומר נתונים שנרשמים על הבלוקצ'יין ולא רק תשלומים. התפוקה של הרשת מוגבלת בגודל הבלוק, ולכן המדד לא יכול לגדול בלי סוף.

למה זה שימושי: עלייה בשימוש מלווה בדרך כלל בעלייה בעמלות, וזה חשוב להכנסות הכורים אחרי ההאלווינגים.`,
    `What it is: a basic usage measure: how many transactions make it into blocks each day.

How to read it: an uptrend shows growing use. Since 2023 part of the rise comes from Ordinals and Runes, i.e. data inscribed on-chain rather than only payments. Throughput is capped by block size, so the metric cannot grow without limit.

Why it is useful: rising usage usually comes with rising fees, which matters for miner revenue after halvings.`]);
  E('addresses', ['כתובות פעילות', 'Active addresses'],
    ['מספר הכתובות הייחודיות שהשתתפו בטרנזקציות בכל יום.', 'Unique addresses used in transactions each day.'],
    [`מה זה: קירוב למספר המשתמשים הפעילים ברשת ביום.

איך לקרוא: עלייה במספר הכתובות הפעילות הופיעה בדרך כלל לצד שוקי שוורים, כשמשתמשים חדשים נכנסים. ירידה מתמשכת מראה שהעניין יורד.

מגבלות: כתובת אחת אינה משתמש אחד. בורסות מאחדות משתמשים רבים, ומשתמשים מתקדמים מחליפים כתובות כל הזמן. לכן כדאי להסתכל על המגמה ולא על המספר עצמו.`,
    `What it is: an approximation of the number of active users on the network each day.

How to read it: rising active addresses have usually accompanied bull markets as new users arrive. A lasting decline shows fading interest.

Limits: one address is not one user. Exchanges pool many users, and advanced users rotate addresses constantly. Watch the trend, not the absolute number.`]);
  E('txvol', ['נפח טרנזקציות ב-USD', 'Transaction volume (USD)'],
    ['הערכה של השווי הדולרי שעובר ברשת בכל יום.', 'An estimate of the dollar value moving across the network each day.'],
    [`מה זה: ההערכה של blockchain.com לשווי הכלכלי של הטרנזקציות היומיות, אחרי ניכוי של "עודף" שחוזר לשולח.

איך לקרוא: הנפח עולה עם המחיר ועם השימוש. השוואה שלו לשווי השוק היא הבסיס של מדד NVT. ימים חריגים מופיעים לעיתים קרובות בזמן אירועי שוק גדולים.

מגבלות: זו הערכה. העברות בין ארנקים של אותו גוף נספרות גם הן.

כש-blockchain.com מפסיק לפרסם, אנחנו משלימים את הימים החסרים בהערכה לפי נתוני הרשת של bitview.space. ההערכה ליום בודד יכולה לסטות בעשרות אחוזים, ולכן עדיף להסתכל על הממוצע של 30 יום. כשיש ימים כאלה, זה כתוב ליד הגרף.`,
    `What it is: blockchain.com's estimate of the economic value of each day's transactions, after removing change returned to the sender.

How to read it: volume rises with price and usage. Comparing it with market cap is the basis of NVT. Unusual days often coincide with major market events.

Limits: this is an estimate; transfers between wallets of the same entity are counted too.

When blockchain.com stops publishing, we complete the missing days with an estimate based on the chain data of bitview.space. A single estimated day can be off by tens of percent, so look at the 30-day average. When there are such days, it says so next to the chart.`]);
  E('avgtx', ['ערך טרנזקציה ממוצע', 'Average transaction value'],
    ['נפח הטרנזקציות היומי חלקי מספר הטרנזקציות.', 'Daily transaction volume divided by the number of transactions.'],
    [`מה זה: כמה דולרים עוברים בממוצע בכל טרנזקציה.

איך לקרוא: עלייה בערך הממוצע יכולה להעיד על יותר פעילות של גופים גדולים, ירידה על יותר טרנזקציות קטנות. ב-2023 ו-2024, ה-Ordinals הוסיפו הרבה טרנזקציות בערך נמוך והורידו את הממוצע.

למה זה שימושי: נותן תחושה של "מי" משתמש ברשת: לוויתנים או משתמשים קטנים.`,
    `What it is: how many dollars move, on average, in each transaction.

How to read it: a rising average can point to more activity by large players; a falling one to more small transactions. In 2023 and 2024, Ordinals added many low-value transactions and pulled the average down.

Why it is useful: it gives a sense of who is using the network: whales or small users.`]);
  E('costtx', ['עלות לטרנזקציה', 'Cost per transaction'],
    ['הכנסות הכורים חלקי מספר הטרנזקציות: כמה "עולה" לרשת לאבטח כל טרנזקציה.', 'Miner revenue divided by transactions: what securing each transaction "costs" the network.'],
    [`מה זה: לא העמלה שהמשתמש משלם, אלא כל ההכנסה של הכורים (גמול בלוקים ועמלות) מחולקת במספר הטרנזקציות.

איך לקרוא: הערך עולה כשהמחיר עולה, כי גמול הבלוק שווה יותר בדולרים, ויורד בהאלווינג. עלייה במספר הטרנזקציות מורידה אותו.

למה זה שימושי: הוא מראה עד כמה הרשת מסובסדת על ידי הנפקת מטבעות חדשים, ומה יקרה לכלכלת הכרייה ככל שהגמול יורד.`,
    `What it is: not the fee users pay, but all miner revenue (block rewards plus fees) divided by the number of transactions.

How to read it: it rises with price, because the block reward is worth more in dollars, and drops at halvings. More transactions pull it down.

Why it is useful: it shows how much the network is subsidized by new issuance, and what happens to mining economics as the reward shrinks.`]);
  E('utxo', ['מספר UTXO', 'UTXO count'],
    ['מספר "המטבעות" הנפרדים שעוד לא הוצאו ברשת.', 'The number of separate unspent outputs on the network.'],
    [`מה זה: בביטקוין, יתרה מורכבת מ"פיסות" נפרדות שנקראות UTXO. המספר הכולל שלהן מראה כמה פיסות קיימות.

איך לקרוא: עלייה מתמשכת מראה הפצה של ביטקוין ליותר ידיים ולשימוש רחב יותר. קפיצות חדות הופיעו עם Ordinals ו-Runes, שיצרו הרבה UTXO קטנים. ירידה יכולה להעיד על איחוד יתרות, למשל בזמן עמלות נמוכות.

למה זה שימושי: מדד עקיף לפיזור הבעלות ולשימוש ברשת.

מקור: blockchain.com. ימים שהוא לא פרסם מושלמים מ-bitview.space, שסופר ישירות את הרשת.`,
    `What it is: in bitcoin, a balance is made of separate pieces called UTXOs. The total count shows how many pieces exist.

How to read it: a steady rise points to bitcoin spreading across more hands and broader use. Sharp jumps appeared with Ordinals and Runes, which created many small UTXOs. A decline can signal consolidation of balances, for example when fees are low.

Why it is useful: an indirect gauge of ownership distribution and network use.

Source: blockchain.com. Days it has not published are completed from bitview.space, which counts the chain directly.`]);
  E('blocksize', ['גודל בלוק ממוצע', 'Average block size'],
    ['הגודל הממוצע של בלוק ב-MB.', 'The average block size in MB.'],
    [`מה זה: כמה מידע נכנס בממוצע לכל בלוק.

איך לקרוא: מאז שדרוג SegWit ב-2017 בלוקים יכולים לעבור את 1MB, ומאז Taproot ו-Ordinals הם קרובים יותר לגבול של כ-4MB. בלוקים מלאים לאורך זמן מעידים על ביקוש גבוה לשטח, וזה דוחף את העמלות למעלה.

למה זה שימושי: זה המדד הישיר ביותר ללחץ על הקיבולת של הרשת.`,
    `What it is: how much data goes into each block on average.

How to read it: since the 2017 SegWit upgrade blocks can exceed 1 MB, and since Taproot and Ordinals they sit closer to the roughly 4 MB limit. Persistently full blocks point to high demand for block space, which pushes fees up.

Why it is useful: it is the most direct measure of pressure on the network's capacity.`]);
  E('metcalfe', ['חוק מטקאלף', 'Metcalfe\'s law'],
    ['שווי השוק מול מודל שמבוסס על ריבוע מספר הכתובות הפעילות.', 'Market cap against a model based on the square of active addresses.'],
    [`מה זה: חוק מטקאלף אומר ששווי של רשת גדל לפי ריבוע מספר המשתמשים בה. כאן המודל הוא k × (כתובות פעילות)², כש-k נקבע כך שהמודל יתאים ממוצעת לשווי השוק מאז 2012.

איך לקרוא: כשהמחיר רחוק מעל המודל, השווי מקדים את השימוש. כשהוא מתחתיו, השימוש מקדים את השווי. היסטורית השניים חזרו להיפגש.

מגבלות: כתובות פעילות הן קירוב גס למשתמשים, והקבוע k הוא התאמה לעבר. זה מודל להשוואה, לא לתחזית.`,
    `What it is: Metcalfe's law says a network's value grows with the square of its users. Here the model is k × (active addresses)², with k set so the model matches market cap on average since 2012.

How to read it: when price is far above the model, value is running ahead of usage; below it, usage is ahead of value. Historically the two have come back together.

Limits: active addresses are a rough proxy for users, and the constant k is fitted to the past. Use it for comparison, not forecasting.`]);
  E('tradevol', ['נפח מסחר בבורסות', 'Exchange trading volume'],
    ['נפח המסחר היומי בדולרים בבורסות הגדולות, עם ממוצע של 30 ימים.', 'Daily dollar trading volume on major exchanges, with a 30-day average.'],
    [`מה זה: כמה ביטקוין נסחר בבורסות בכל יום, לפי blockchain.com.

איך לקרוא: נפח גבוה מלווה בדרך כלל תנועות מחיר גדולות. בניתוח וויקוף, הנפח הוא המפתח: עלייה במחיר עם נפח עולה היא בריאה, ועלייה עם נפח יורד חשודה. נפח שיא באירוע ירידה חדה מתאים ל-Selling Climax.

מגבלות: הנתון מכסה חלק מהבורסות בלבד, ולא כולל חוזים עתידיים ו-ETF.`,
    `What it is: how much bitcoin trades on exchanges each day, according to blockchain.com.

How to read it: high volume usually accompanies big price moves. In Wyckoff analysis volume is key: a rise on increasing volume is healthy, a rise on falling volume is suspect. Peak volume during a sharp drop fits a Selling Climax.

Limits: the figure covers only some exchanges and excludes futures and ETFs.`]);
})(window.TX);
