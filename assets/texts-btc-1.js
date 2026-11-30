/* Chart texts: price projections + moving averages. Each entry: t = title, d = one-line description, x = full explanation. [Hebrew, English] */
window.TX = window.TX || {};
(function (TX) {
  'use strict';
  const E = (id, t, d, x) => { TX[id] = { t, d, x }; };

  // ===== price projections =====
  E('powerlaw', ['Power Law (חוק החזקה)', 'Power Law'],
    ['רגרסיה של לוגריתם המחיר מול לוגריתם מספר הימים מאז בלוק הג\'נסיס, עם קווי התמיכה וההתנגדות ההיסטוריים.', 'A regression of log price against log days since the genesis block, with historical support and resistance lines.'],
    [`מה זה: מודל שמניח שמחיר הביטקוין גדל לאורך זמן כפונקציית חזקה של הגיל של הרשת, ולא אקספוננציאלית. על סקאלה לוגריתמית כפולה, המחיר נע סביב קו ישר.

איך מחשבים: לוקחים את כל המחירים היומיים מאמצע 2010, ומתאימים קו ישר בין log(מחיר) ל-log(ימים מאז 3 בינואר 2009). הקו הזהוב הוא המודל. קו התמיכה הירוק נמצא בסטייה הנמוכה ביותר שנמדדה אי פעם מתחת למודל, וקו ההתנגדות האדום בסטייה הגבוהה ביותר מעליו. כל הקווים ממשיכים שנתיים קדימה.

איך לקרוא: מחיר ליד קו התמיכה היה היסטורית אזור הזדמנות לטווח ארוך. מחיר ליד קו ההתנגדות היה אזור של שיא מחזור. עם השנים השיאים מתקרבים למודל, כלומר התנודתיות ממשיכה לרדת.

מגבלות: זו התאמה סטטיסטית לעבר, לא חוק טבע. הקווים מחושבים מחדש בכל עדכון, ולכן הם זזים קצת כשמגיע מידע חדש.`,
    `What it is: a model that assumes bitcoin's price grows over time as a power function of the network's age, not exponentially. On a log-log scale, price moves around a straight line.

How it is calculated: take every daily price since mid-2010 and fit a straight line between log(price) and log(days since January 3, 2009). The gold line is the model. The green support line sits at the largest deviation ever measured below the model, and the red resistance line at the largest deviation above it. All lines extend two years ahead.

How to read it: price near support has historically been a long-term opportunity zone; price near resistance has marked cycle tops. Over the years the tops come closer to the model, which means volatility keeps falling.

Limits: this is a statistical fit to the past, not a law of nature. The lines are recalculated on every update, so they shift slightly as new data arrives.`]);

  E('plosc', ['מתנד Power Law', 'Power Law oscillator'],
    ['איפה המחיר נמצא בתוך הטווח ההיסטורי של מודל ה-Power Law, בסקאלה מ-‎-1 עד ‎+1.', 'Where price sits within the Power Law model\'s historical range, on a scale from -1 to +1.'],
    [`מה זה: אותו מודל Power Law, אבל במקום להציג מחירים הוא מציג רק את המיקום היחסי של המחיר בין קו התמיכה לקו ההתנגדות.

איך מחשבים: מודדים את הסטייה הלוגריתמית של המחיר מהמודל, ומנרמלים אותה כך ש-‎-1 הוא קו התמיכה, 0 הוא אמצע הטווח ו-‎+1 הוא קו ההתנגדות.

איך לקרוא: ערכים מתחת ל-‎-0.8 הופיעו ליד תחתיות מחזור, וערכים מעל ‎+0.8 ליד שיאים. המתנד נוח להשוואה בין מחזורים, כי הוא מבטל את הצמיחה ארוכת הטווח ומשאיר רק את המחזוריות.

מגבלות: מאחר שהטווח נקבע לפי הקצוות ההיסטוריים, שיא חדש מעל קו ההתנגדות ישנה את כל הסקאלה.`,
    `What it is: the same Power Law model, but instead of prices it shows only where price sits between the support line and the resistance line.

How it is calculated: measure price's logarithmic deviation from the model and normalize it so -1 is the support line, 0 is the middle of the range and +1 is the resistance line.

How to read it: values below -0.8 appeared near cycle bottoms and values above +0.8 near tops. The oscillator is handy for comparing cycles because it removes the long-term growth and leaves only the cyclical part.

Limits: the range is set by historical extremes, so a new extreme beyond either line would rescale the whole chart.`]);

  E('rainbow', ['Rainbow Chart', 'Rainbow Chart'],
    ['תשעה פסי צבע סביב רגרסיית ה-Power Law, מכחול (זול מאוד) ועד אדום כהה (בועה).', 'Nine color bands around the Power Law regression, from blue (fire sale) to dark red (bubble).'],
    [`מה זה: דרך ויזואלית להציג את אותה רגרסיה לוגריתמית: הטווח שבין הסטייה הנמוכה ביותר לגבוהה ביותר מחולק לתשעה פסים שווים בסקאלה לוגריתמית.

איך לקרוא: כל פס מקבל שם, מ"זול מאוד" ועד "בועה". רוב הזמן המחיר נע בפסים האמצעיים. בשיאי מחזור הוא הגיע לפסים האדומים, ובשפלים לפסים הכחולים והירוקים. ככל שעובר הזמן, השיאים מגיעים לפסים נמוכים יותר.

שימוש מעשי: יש מי שמשתמשים בפסים כדי לקבוע כמה לקנות בכל חודש: יותר בפסים הקרים, פחות בפסים החמים.

מגבלות: השמות של הפסים הם קונבנציה, לא תחזית. כמו בכל מודל רגרסיה, ההתאמה מבוססת על העבר.`,
    `What it is: a visual way to show the same logarithmic regression. The range between the lowest and highest deviation is split into nine equal bands on a log scale.

How to read it: each band has a name, from "fire sale" to "bubble". Most of the time price moves through the middle bands. At cycle tops it reached the red bands and at bottoms the blue and green ones. Over time, tops reach lower bands.

Practical use: some investors use the bands to scale their monthly buying: more in the cool bands, less in the hot ones.

Limits: the band names are a convention, not a forecast. Like any regression model, the fit is based on the past.`]);

  E('s2f', ['Stock-to-Flow', 'Stock-to-Flow'],
    ['המודל של PlanB: מחיר "הוגן" לפי היחס בין ההיצע הקיים להנפקה השנתית.', 'PlanB\'s model: a "fair" price based on the ratio between existing supply and yearly issuance.'],
    [`מה זה: מודל שמתייחס לביטקוין כמו לסחורה נדירה, למשל זהב. ככל שהיחס בין המלאי הקיים (Stock) לבין ההנפקה השנתית (Flow) גבוה יותר, הנכס נדיר יותר.

איך מחשבים: SF = היצע ÷ המטבעות שנוצרו ב-365 הימים האחרונים. המודל המקורי של PlanB משנת 2019 קובע ש-ln(שווי שוק) = 3.3 × ln(SF) + 14.6. את שווי השוק מחלקים בהיצע כדי לקבל מחיר. בכל האלווינג ה-SF מוכפל, ולכן קו המודל קופץ.

איך לקרוא: עד 2021 המחיר עקב אחרי המודל באופן מרשים. מאז הוא נמצא הרבה מתחת, והמודל מצביע על מחירים גבוהים בהרבה מהמציאות.

מגבלות: זה אחד המודלים השנויים ביותר במחלוקת. הוא מתעלם מהביקוש לגמרי, ורבים רואים בו דוגמה להתאמת יתר לעבר. כדאי להשתמש בו כהקשר היסטורי, לא כתחזית.`,
    `What it is: a model that treats bitcoin like a scarce commodity such as gold. The higher the ratio between the existing stock and the yearly flow of new coins, the scarcer the asset.

How it is calculated: SF = supply ÷ coins created in the last 365 days. PlanB's original 2019 model says ln(market cap) = 3.3 × ln(SF) + 14.6. Dividing the market cap by supply gives a price. Every halving doubles SF, so the model line jumps.

How to read it: until 2021 price tracked the model remarkably well. Since then it has stayed far below, and the model points to prices much higher than reality.

Limits: this is one of the most disputed models. It ignores demand entirely, and many see it as an example of overfitting the past. Use it as historical context, not as a forecast.`]);

  E('s2fratio', ['מחיר חלקי מודל S2F', 'Price / S2F model'],
    ['היחס בין המחיר בפועל לבין המחיר שמודל Stock-to-Flow מצביע עליו.', 'The ratio between the actual price and the price the Stock-to-Flow model points to.'],
    [`מה זה: במקום להציג שני קווים, הגרף מראה כמה המחיר רחוק מהמודל. 1 אומר שהמחיר שווה למודל, 0.5 אומר שהוא בחצי מהמודל, ו-2 שהוא כפול.

איך לקרוא: עד 2021 היחס נע סביב 1, עם תנודות בין בערך 0.3 ל-3. מאז הוא ירד לערכים נמוכים לאורך זמן, וזו העדות החזקה ביותר לכך שהמודל המקורי כבר לא מתאר את השוק.

למה זה שימושי: הגרף עוזר להעריך את הפער בין "הסיפור" של המודל לבין המציאות, ולזהות מתי מודל מפסיק לעבוד, שזה כלי חשוב בפני עצמו.`,
    `What it is: instead of two lines, the chart shows how far price is from the model. 1 means price equals the model, 0.5 means half of it and 2 means double.

How to read it: until 2021 the ratio moved around 1, swinging roughly between 0.3 and 3. Since then it has stayed low for a long time, which is the strongest evidence that the original model no longer describes the market.

Why it is useful: it measures the gap between the model's story and reality, and shows when a model stops working, which is a useful skill in itself.`]);

  E('cycle', ['חזרת מחזור (Cycle Repeat)', 'Cycle Repeat'],
    ['הקרנה של המחיר מהיום, אם הוא ינוע באחוזים כמו במחזורים של 2016 ו-2020 באותה נקודה אחרי ההאלווינג.', 'A projection from today\'s price if it moves in percentage terms like the 2016 and 2020 cycles did at the same point after the halving.'],
    [`מה זה: תרגיל של "מה אם". הגרף מודד כמה ימים עברו מאז ההאלווינג האחרון, ובודק מה עשה המחיר במחזורים קודמים מאותה נקודה ואילך.

איך מחשבים: נניח שעברו 950 ימים מההאלווינג. לוקחים את התנועה באחוזים של מחזור 2016 מיום 950 ועד סוף המחזור, ומפעילים אותה על המחיר של היום. אותו דבר עושים למחזור 2020. כך מתקבלים שני קווים מקווקווים קדימה.

איך לקרוא: אם המחזורים דומים, הקווים מראים את הכיוון הכללי ואת התזמון של השיא או השפל הבאים. כשהקווים חלוקים, זה סימן שהמחזורים הקודמים היו שונים מאוד בנקודה הזאת.

מגבלות: זו המחשה של דפוס היסטורי, לא תחזית. כל מחזור היה חלש יותר מהקודם, וההנחה שהעתיד יחזור על העבר היא הנחה חזקה.`,
    `What it is: a "what if" exercise. The chart counts the days since the last halving and checks what price did in earlier cycles from that same point onward.

How it is calculated: say 950 days have passed since the halving. Take the percentage path of the 2016 cycle from day 950 to the end of that cycle and apply it to today's price. Do the same for the 2020 cycle. That gives two dashed lines going forward.

How to read it: if cycles rhyme, the lines show the general direction and timing of the next top or bottom. When the lines disagree, the earlier cycles were very different at this point.

Limits: this illustrates a historical pattern; it is not a forecast. Each cycle has been weaker than the one before, and assuming the future repeats the past is a strong assumption.`]);

  E('cycle2012', ['חזרת מחזור 2012', 'Cycle Repeat: 2012'],
    ['אותה הקרנה, לפי המחזור של 2012 בלבד, שהיה החריף מכולם.', 'The same projection using only the 2012 cycle, the most extreme one.'],
    [`מה זה: הגרף מפעיל על המחיר של היום את התנועה של המחזור הראשון, שהתחיל בהאלווינג של נובמבר 2012.

למה בנפרד: המחזור של 2012 היה קיצוני בהרבה מהאחרים, עם עלייה של פי מאות. אם מציגים אותו יחד עם המחזורים המאוחרים, הוא "מוחק" אותם בסקאלה. בנפרד, אפשר לראות את צורת התנועה בלי שהקנה מידה יעוות את התמונה.

איך לקרוא: הגרף שימושי בעיקר כדי להבין את התזמון: כמה זמן אחרי ההאלווינג הגיע השיא, וכמה זמן נמשך שוק הדובים. את הגובה עצמו לא כדאי לקחת ברצינות, כי השוק היום גדול פי אלפים.`,
    `What it is: the chart applies the path of the first cycle, which began at the November 2012 halving, to today's price.

Why separately: the 2012 cycle was far more extreme than the others, rising hundreds of times over. Plotted together with the later cycles, it squashes them on the scale. On its own, you can see the shape of the move without the scale distorting the picture.

How to read it: it is mainly useful for timing: how long after the halving the top came and how long the bear market lasted. Do not take the height seriously; today's market is thousands of times bigger.`]);

  E('models', ['השוואת מודלים', 'Model comparison'],
    ['המחיר מול ארבעה מודלים ארוכי טווח: Power Law, Stock-to-Flow, Realized Price וממוצע 200 שבועות.', 'Price against four long-term models: Power Law, Stock-to-Flow, Realized Price and the 200-week MA.'],
    [`מה זה: כל ארבעת המודלים על גרף אחד, כדי לראות איפה הם מסכימים ואיפה הם חלוקים.

איך לקרוא: Power Law ו-S2F הם מודלים של "שווי הוגן" שמבוססים על זמן ועל נדירות. Realized Price הוא בסיס העלות בפועל של המחזיקים, וממוצע 200 שבועות הוא רצפה היסטורית. כשהמחיר מתחת לרוב הקווים, השוק היה היסטורית בתחתית. כשהוא מעל כולם, השוק היה חם.

למה זה שימושי: מודל אחד יכול לטעות. כשכמה מודלים עם הנחות שונות מצביעים על אותו אזור, הוא יותר משמעותי.`,
    `What it is: all four models on one chart, to see where they agree and where they diverge.

How to read it: Power Law and S2F are "fair value" models based on time and scarcity. Realized Price is the holders' actual cost basis, and the 200-week MA is a historical floor. When price is below most lines the market has historically been near a bottom; when it is above all of them the market has been hot.

Why it is useful: any single model can be wrong. When models with different assumptions point to the same area, that area carries more weight.`]);

  E('pltable', ['טבלת תחזית Power Law', 'Power Law projection table'],
    ['מחיר המודל וקווי התמיכה וההתנגדות ב-1 בינואר של כל אחת מעשר השנים הבאות.', 'The model price and the support and resistance lines on January 1 of each of the next ten years.'],
    [`מה זה: המספרים מאחורי הקווים של גרף ה-Power Law, לעשר שנים קדימה.

איך לקרוא: עמודת "מחיר המודל" היא ה"שווי ההוגן" לפי הרגרסיה. קו התמיכה הוא המחיר הנמוך ביותר שהמודל ראה ביחס לנקודה הזאת בזמן, וקו ההתנגדות הוא הגבוה ביותר. הטווח מראה עד כמה התנודתיות עדיין גדולה.

חשוב לזכור: זו אקסטרפולציה של קו מהעבר, והיא רגישה מאוד לשינויים קטנים בשיפוע. ככל שהשנה רחוקה יותר, המספר פחות אמין.`,
    `What it is: the numbers behind the Power Law lines, ten years ahead.

How to read it: the "model price" column is the regression's "fair value". The support line is the lowest price the model has seen relative to that point in time, and the resistance line the highest. The range shows how large volatility still is.

Keep in mind: this extrapolates a line from the past and is very sensitive to small changes in slope. The further out the year, the less reliable the number.`]);

  // ===== moving averages =====
  E('wma200', ['מחיר מול ממוצע 200 שבועות', 'Price vs 200-week MA'],
    ['הממוצע הנע של 200 שבועות (כ-1,400 ימים) שימש היסטורית כרצפה של שוקי הדובים.', 'The 200-week moving average (about 1,400 days) has historically acted as the floor of bear markets.'],
    [`מה זה: הממוצע של המחיר בארבע השנים האחרונות בערך, כלומר מחזור האלווינג שלם.

איך לקרוא: בכל שוקי הדובים עד היום המחיר ירד לאזור הקו הזה או מעט מתחתיו, ושם נוצרה התחתית. מאחר שהממוצע מכסה מחזור שלם, הוא מסנן את הרעש ומראה את מגמת העומק של השוק. ירידה מתחתיו נדירה וקצרה בדרך כלל.

שימוש מעשי: משקיעים לטווח ארוך רואים בקרבה לקו הזה אזור קנייה. הקו עצמו עולה בהתמדה, כך שהרצפה גבוהה יותר בכל מחזור.

מגבלות: אין ערובה שהדפוס ימשיך. בשוק בוגר יותר, עם יותר הון מוסדי, ההתנהגות עשויה להשתנות.`,
    `What it is: the average price over roughly the last four years, a full halving cycle.

How to read it: in every bear market so far, price fell to around this line or slightly below it, and that is where the bottom formed. Because the average covers a whole cycle, it filters noise and shows the market's deep trend. Dips below it are rare and usually short.

Practical use: long-term investors treat closeness to this line as a buying zone. The line itself rises steadily, so the floor is higher each cycle.

Limits: there is no guarantee the pattern continues. A more mature market with more institutional money may behave differently.`]);

  E('wmagrowth', ['קצב הצמיחה של ממוצע 200 שבועות', '200-week MA growth rate'],
    ['השינוי החודשי באחוזים של ממוצע 200 השבועות.', 'The monthly percentage change of the 200-week moving average.'],
    [`מה זה: הגרף מראה כמה מהר הרצפה ארוכת הטווח עולה. זה הרעיון שמאחורי "מפת החום" של ממוצע 200 שבועות.

איך לקרוא: כשהממוצע מתחיל לעלות מהר מאוד, זה אומר שהמחיר רחוק מאוד מעליו כבר הרבה זמן. היסטורית, צמיחה חודשית חדה של הממוצע הופיעה סמוך לשיאי מחזור. צמיחה איטית או אפסית הופיעה סביב תחתיות.

למה זה שימושי: הגרף מוסיף מימד של קצב למדד שבדרך כלל מסתכלים בו רק על הגובה.`,
    `What it is: the chart shows how fast the long-term floor is rising. This is the idea behind the 200-week MA "heatmap".

How to read it: when the average starts rising very fast, price has been far above it for a long time. Historically, sharp monthly growth in the average appeared near cycle tops, and slow or flat growth around bottoms.

Why it is useful: it adds a speed dimension to an indicator that people usually read only by level.`]);

  E('mayer', ['Mayer Multiple', 'Mayer Multiple'],
    ['המחיר חלקי הממוצע של 200 ימים. מתחת ל-0.8 היה היסטורית זול, ומעל 2.4 יקר.', 'Price divided by the 200-day average. Below 0.8 has historically been cheap; above 2.4 expensive.'],
    [`מה זה: מדד שפיתח טרייס מאייר, שמודד כמה המחיר רחוק מהממוצע הנע של 200 ימים, שהוא אחד הממוצעים הנפוצים בניתוח טכני.

איך מחשבים: Mayer = מחיר ÷ ממוצע 200 ימים. ערך 1 אומר שהמחיר בדיוק על הממוצע.

איך לקרוא: מתחת ל-0.8 המחיר נמוך משמעותית מהמגמה השנתית, והיסטורית זה היה אזור קנייה טוב. מעל 2.4 השוק התחמם מאוד, ובעבר ערכים כאלה הופיעו קרוב לשיאים. מאייר מצא שקנייה כשהמדד מתחת ל-2.4 הניבה לאורך זמן תוצאות טובות יותר מקנייה בכל רגע אחר.

מגבלות: במחזורים האחרונים השיאים הגיעו לערכים נמוכים יותר, כך שהרמה של 2.4 עלולה לא להגיע.`,
    `What it is: an indicator created by Trace Mayer that measures how far price is from the 200-day moving average, one of the most widely used averages in technical analysis.

How it is calculated: Mayer = price ÷ 200-day average. A value of 1 means price is exactly on the average.

How to read it: below 0.8 price is well under its yearly trend, which has historically been a good buying zone. Above 2.4 the market is very hot, and such values appeared near past tops. Mayer found that buying while the multiple was below 2.4 produced better long-run results than buying at any time.

Limits: recent cycles topped at lower values, so the 2.4 level may not be reached again.`]);

  E('mayerbands', ['רצועות Mayer', 'Mayer bands'],
    ['המחיר עם הממוצע של 200 ימים, ×0.8 ו-×2.4 ממנו, כדי לראות את הרמות במחיר עצמו.', 'Price with the 200-day average and its ×0.8 and ×2.4 levels, to see the thresholds in price terms.'],
    [`מה זה: אותו Mayer Multiple, אבל כקווים על גרף המחיר. במקום לשאול "מה היחס", אפשר לראות באיזה מחיר נמצאות הרמות.

איך לקרוא: הקו הירוק (×0.8) הוא הרמה שמתחתיה המחיר נחשב זול לפי המדד, והקו האדום (×2.4) הוא הרמה שמעליה הוא נחשב יקר. הקו הזהוב הוא הממוצע עצמו, שמשמש גם כתמיכה או כהתנגדות דינמית בטווח הבינוני.

שימוש מעשי: נוח לתכנון פקודות: הקווים נותנים מחירים קונקרטיים לאזורי קנייה ומימוש.`,
    `What it is: the same Mayer Multiple drawn as lines on the price chart. Instead of asking "what is the ratio", you see the price at each threshold.

How to read it: the green line (×0.8) is the level below which price counts as cheap on this measure, and the red line (×2.4) the level above which it counts as expensive. The gold line is the average itself, which also acts as dynamic support or resistance in the medium term.

Practical use: handy for planning orders, since the lines give concrete prices for buying and profit-taking zones.`]);

  E('pi', ['Pi Cycle Top', 'Pi Cycle Top'],
    ['כשהממוצע של 111 ימים חוצה מעל פי 2 מהממוצע של 350 ימים, זה סימן היסטורית שיאי מחזור.', 'When the 111-day average crosses above twice the 350-day average, it has historically marked cycle tops.'],
    [`מה זה: אינדיקטור שפיתח פיליפ סוויפט לזיהוי שיאי מחזור. השם מגיע מכך ש-350 חלקי 111 שווה בערך ל-π.

איך מחשבים: משווים בין הממוצע הנע של 111 ימים לבין פי 2 מהממוצע של 350 ימים. חצייה של הקו הכתום מעל הקו הטורקיז מסומנת בחץ אדום.

איך לקרוא: במחזורים של 2013, 2017 ו-2021 החצייה הופיעה בטווח של ימים ספורים מהשיא. הכרטיס "Pi Cycle" למעלה מראה כמה הממוצע הקצר קרוב לחצייה: ככל שהערך קרוב ל-100%, כך השוק קרוב יותר לאיתות.

מגבלות: המדד מכוון לשיאים בלבד, ולא אומר דבר על תחתיות. במחזור שבו השיא חלש, ייתכן שהחצייה לא תתרחש בכלל.`,
    `What it is: an indicator created by Philip Swift to spot cycle tops. The name comes from 350 ÷ 111 being close to π.

How it is calculated: compare the 111-day moving average with twice the 350-day moving average. The orange line crossing above the teal line is marked with a red arrow.

How to read it: in the 2013, 2017 and 2021 cycles the cross appeared within days of the top. The "Pi Cycle" card above shows how close the short average is to crossing: the nearer to 100%, the closer the signal.

Limits: it is built for tops only and says nothing about bottoms. In a cycle with a weak top, the cross may never happen.`]);

  E('ma2y', ['2-Year MA Multiplier', '2-Year MA Multiplier'],
    ['הממוצע של שנתיים ופי 5 ממנו. מתחת לקו הירוק היה אזור קנייה, ומעל לקו האדום אזור מכירה.', 'The 2-year average and five times it. Below the green line has been a buying zone; above the red line a selling zone.'],
    [`מה זה: כלי פשוט להשקעה לטווח ארוך. הממוצע של שנתיים מסנן את רוב התנודות של השוק.

איך מחשבים: קו ירוק = ממוצע נע של 730 ימים. קו אדום = אותו ממוצע כפול 5.

איך לקרוא: היסטורית, קנייה כשהמחיר מתחת לקו הירוק ומכירה כשהוא מעל לקו האדום תפסה את רוב התנועות הגדולות. רוב הזמן המחיר נמצא בין שני הקווים, ואז המדד לא נותן איתות.

מגבלות: במחזורים האחרונים המחיר לא הגיע לקו האדום, כי השיאים נחלשים. כדאי להתייחס לקו העליון כגבול, לא כיעד.`,
    `What it is: a simple long-term investing tool. The 2-year average filters out most market swings.

How it is calculated: green line = 730-day moving average. Red line = the same average × 5.

How to read it: historically, buying below the green line and selling above the red line caught most of the big moves. Most of the time price is between the two lines, and then the tool gives no signal.

Limits: in recent cycles price did not reach the red line because tops are getting weaker. Treat the upper line as a bound, not a target.`]);

  E('golden', ['Golden Ratio Multiplier', 'Golden Ratio Multiplier'],
    ['הממוצע של 350 ימים מוכפל ב-1.6, 2, 3 ו-5. שיאי מחזור נעצרו היסטורית ליד אחד הקווים.', 'The 350-day average multiplied by 1.6, 2, 3 and 5. Cycle tops have historically stalled near one of the lines.'],
    [`מה זה: כלי נוסף של פיליפ סוויפט, שמשלב את הממוצע של 350 ימים עם יחס הזהב (1.6) ומספרי פיבונאצ'י.

איך לקרוא: בכל מחזור, השיא נעצר ליד מכפיל נמוך יותר: בשנים הראשונות ליד ×21 ו-×8, אחר כך ליד ×5 ו-×3, ובמחזורים האחרונים ליד ×2. זה מתאר יפה את הירידה בתשואות ככל שהשוק מתבגר. הקו הירוק (350D) עצמו שימש לא פעם כתמיכה בשוקי שוורים.

שימוש מעשי: הקווים נותנים אזורי מימוש אפשריים, ואם הדפוס ממשיך, אפשר להעריך את המכפיל של השיא הבא.

מגבלות: הבחירה במספרי פיבונאצ'י היא שרירותית במידה מסוימת, וההתאמה לשיאים נבחנה בדיעבד.`,
    `What it is: another tool by Philip Swift that combines the 350-day average with the golden ratio (1.6) and Fibonacci numbers.

How to read it: each cycle's top stalled near a lower multiple: early years near ×21 and ×8, then near ×5 and ×3, and recent cycles near ×2. That nicely captures diminishing returns as the market matures. The green 350D line itself has often acted as support in bull markets.

Practical use: the lines suggest possible profit-taking zones, and if the pattern continues you can estimate the multiple of the next top.

Limits: the choice of Fibonacci numbers is somewhat arbitrary, and the fit to the tops was found in hindsight.`]);

  E('bmsb', ['Bull Market Support Band', 'Bull Market Support Band'],
    ['הרצועה בין הממוצע הפשוט של 20 שבועות לממוצע האקספוננציאלי של 21 שבועות.', 'The band between the 20-week simple average and the 21-week exponential average.'],
    [`מה זה: אחת הרצועות הפופולריות ביותר לזיהוי מגמה בטווח הבינוני.

איך לקרוא: בשוק שורי, המחיר נוטה לחזור לרצועה ולקבל ממנה תמיכה, ומשם להמשיך לעלות. כשהמחיר נסגר מתחת לרצועה כמה שבועות ברציפות, זה סימן אזהרה ראשון לסוף השוק השורי. בשוק דובי היא הופכת להתנגדות, ופריצה חזרה מעליה הופיעה לא פעם בתחילת מחזור חדש.

שימוש מעשי: רבים משתמשים ברצועה כפילטר: מחפשים קניות כשהמחיר מעליה, ונזהרים כשהוא מתחתיה.`,
    `What it is: one of the most popular bands for reading the medium-term trend.

How to read it: in a bull market, price tends to come back to the band, find support and continue higher. Several weekly closes below the band are a first warning that the bull market is ending. In a bear market the band turns into resistance, and reclaiming it has often marked the start of a new cycle.

Practical use: many traders use the band as a filter: look for longs while price is above it and be careful while it is below.`]);

  E('goldencross', ['Golden Cross ו-Death Cross', 'Golden Cross and Death Cross'],
    ['חציות בין הממוצעים של 50 ו-200 ימים. GC מסמן חצייה כלפי מעלה, DC כלפי מטה.', 'Crosses between the 50-day and 200-day averages. GC marks an upward cross, DC a downward one.'],
    [`מה זה: אחד האיתותים הוותיקים בניתוח טכני. כשהממוצע הקצר (50 ימים) חוצה מעל הארוך (200 ימים), זו "חצייה מוזהבת", ולהפך זו "חציית מוות".

איך לקרוא: הגרף מסמן כל חצייה בחץ. בביטקוין, חציות מוזהבות שהגיעו אחרי שוק דובי ארוך היו לא פעם תחילתה של מגמה חזקה. עם זאת, הרבה חציות הן "רעש" בשוק צדדי.

מגבלות: מאחר ששני הקווים הם ממוצעים, האיתות תמיד מאחר. הוא מאשר מגמה שכבר התחילה ולא מנבא אותה.`,
    `What it is: one of the oldest signals in technical analysis. When the short average (50 days) crosses above the long one (200 days) it is a "golden cross"; the opposite is a "death cross".

How to read it: every cross is marked with an arrow. In bitcoin, golden crosses after a long bear market have often marked the start of a strong trend. Many crosses, however, are noise in a sideways market.

Limits: since both lines are averages, the signal always lags. It confirms a trend that has already begun rather than predicting it.`]);

  E('wma100', ['ממוצע 100 שבועות', '100-week MA'],
    ['הממוצע של 100 שבועות לצד ממוצע 200 השבועות.', 'The 100-week average alongside the 200-week average.'],
    [`מה זה: ממוצע של כשנתיים, שמגיב מהר יותר מממוצע 200 השבועות.

איך לקרוא: בשוקי דובים, ממוצע 100 השבועות היה לא פעם התמיכה הראשונה שנשברה, ואחר כך התנגדות. כשהמחיר חוזר מעליו אחרי ירידה ארוכה, זה סימן לשיפור במגמה. הפער בין שני הממוצעים מראה כמה "חם" או "קר" השוק ביחס לשתי הרצפות.

למה זה שימושי: יחד עם ממוצע 200 השבועות, הוא יוצר אזור תמיכה רחב שאפשר לתכנן בו קניות מדורגות.`,
    `What it is: a roughly two-year average that reacts faster than the 200-week MA.

How to read it: in bear markets the 100-week average has often been the first support to break and then turned into resistance. Price reclaiming it after a long decline is a sign of an improving trend. The gap between the two averages shows how hot or cold the market is relative to both floors.

Why it is useful: together with the 200-week MA it forms a wide support zone for staggered buying.`]);

  E('ma1y', ['ממוצע של שנה', '1-year MA'],
    ['הממוצע הנע של 365 ימים מול המחיר.', 'The 365-day moving average against price.'],
    [`מה זה: המחיר הממוצע של השנה האחרונה, כלומר בסיס העלות של מי שקנה בהדרגה במהלך השנה.

איך לקרוא: מעל הקו, מי שקנה בשנה האחרונה נמצא ברווח, והמגמה השנתית חיובית. מתחת לקו, רוב הקונים מהשנה האחרונה בהפסד, ולחץ המכירה גדל. מעברים חדים מעל הקו ומתחתיו מסמנים לעיתים קרובות שינוי מגמה ארוך.

שימוש מעשי: קו נוח לבדיקה מהירה: האם השנה האחרונה הייתה טובה למשקיע ממוצע.`,
    `What it is: the average price over the last year, roughly the cost basis of someone who bought gradually during that year.

How to read it: above the line, last year's buyers are in profit and the yearly trend is positive. Below it, most of them are at a loss and selling pressure grows. Decisive moves across the line often mark a lasting change in trend.

Practical use: a quick check of whether the past year has been good for the average buyer.`]);

  E('ma4y', ['מחיר חלקי ממוצע 4 שנים', 'Price / 4-year MA'],
    ['היחס בין המחיר לממוצע של מחזור שלם (1,460 ימים).', 'The ratio between price and the average of a full cycle (1,460 days).'],
    [`מה זה: כמה המחיר רחוק מהממוצע של מחזור האלווינג שלם.

איך לקרוא: ערכים מתחת ל-1 אומרים שהמחיר מתחת לממוצע של כל המחזור. היסטורית זה קרה רק סביב תחתיות עמוקות. ערכים גבוהים מאוד הופיעו בשיאים, וגם כאן כל שיא היה נמוך מהקודם.

למה זה שימושי: הממוצע של ארבע שנים מנטרל את המחזוריות של ההאלווינג, ולכן היחס אליו מראה את המצב "האמיתי" של השוק בתוך המחזור.`,
    `What it is: how far price is from the average of a full halving cycle.

How to read it: values below 1 mean price is under the average of the whole cycle, which has historically happened only around deep bottoms. Very high values appeared at tops, and here too each top has been lower than the last.

Why it is useful: a four-year average neutralizes the halving cycle, so the ratio shows the market's position within the cycle.`]);

  E('emaribbon', ['סרט ממוצעים אקספוננציאליים', 'EMA ribbon'],
    ['שמונה ממוצעים אקספוננציאליים, מ-20 עד 200 ימים.', 'Eight exponential averages from 20 to 200 days.'],
    [`מה זה: "סרט" של ממוצעים שמראה את המגמה בכמה טווחי זמן בבת אחת.

איך לקרוא: כשהממוצעים מסודרים מהקצר (אדום) לארוך (כחול), מלמעלה למטה, והמחיר מעליהם, המגמה עולה ובריאה. כשהסרט מתכווץ והקווים מתערבבים, השוק מתלבט, ולעיתים קרובות זו התקופה שלפני תנועה גדולה. כשהסדר מתהפך, המגמה יורדת.

שימוש מעשי: רוחב הסרט מראה את עוצמת המגמה, והמגע של המחיר בממוצעים הארוכים מסמן אזורי תמיכה.`,
    `What it is: a "ribbon" of averages that shows the trend over several timeframes at once.

How to read it: when the averages are stacked from short (red) to long (blue), top to bottom, with price above them, the trend is up and healthy. When the ribbon compresses and the lines tangle, the market is undecided, often just before a big move. When the order flips, the trend is down.

Practical use: the ribbon's width shows trend strength, and price touching the longer averages marks support zones.`]);

  E('madist', ['מרחק מהממוצעים', 'Distance from averages'],
    ['כמה אחוזים המחיר רחוק מהממוצעים של 50 ו-200 ימים.', 'How many percent price is from the 50-day and 200-day averages.'],
    [`מה זה: מדד "מתיחות". כשהמחיר רחוק מאוד מהממוצעים שלו, הוא נוטה לחזור אליהם.

איך לקרוא: ערכים חיוביים גבוהים מאוד, למשל מעל 50% מעל ממוצע 200 ימים, הופיעו בתקופות של אופוריה. ערכים שליליים עמוקים הופיעו בפאניקה. המרחק מממוצע 50 ימים מגיב מהר ומתאים לטווח הקצר. המרחק מממוצע 200 ימים מתאים לטווח הבינוני.

מגבלות: מגמה חזקה יכולה להישאר "מתוחה" הרבה זמן, כך שמרחק גדול לבדו אינו סיבה למכור.`,
    `What it is: a "stretch" gauge. When price is very far from its averages it tends to come back toward them.

How to read it: very high positive values, such as more than 50% above the 200-day average, appeared during euphoric periods, and deep negative values during panics. The distance from the 50-day average reacts quickly and suits the short term; the distance from the 200-day suits the medium term.

Limits: a strong trend can stay stretched for a long time, so a large distance alone is not a reason to sell.`]);
})(window.TX);
