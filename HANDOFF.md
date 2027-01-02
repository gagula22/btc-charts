> **כלל ראשון לכל סוכן: לכתוב למשה רק בעברית — כל תשובה, כל עדכון קצר באמצע עבודה, כל הודעה. אנגלית רק אם הוא מבקש במפורש. הוא ביקש את זה פעמים רבות.**

# btc-charts — project handoff (master document)

> **Read this file first.** It is the single source of truth for the current state of the project.
> Detailed, dated notes of how each piece was built are in [`docs/HISTORY.md`](docs/HISTORY.md); test tools are in [`tools/`](tools/README.md).
> Last updated: **2027-01-02 00:15 Israel time** (stock scan hardened against Yahoo failures, weekly e-mail fixed, verify skill and principle docs). **Start with §00 below.**

---

## 00. ⏩ איפה עצרנו (לילה שבין 1 ל-2.1.2027) — קרא קודם את זה

**במשפט אחד:** האתר חי. מאז 20.12 נוסף לו צד של **מניות**: פס בוקר מגיליון, סינון יומי לפי שיטת הספר, מייל בוקר, ודף "📈 מניות". ב-22.12 הדף הורחב (מצב השוק, רשימות מניות, סחורות, כרטיס מניה עם מחשבון). ב-1.1.27 הסריקה חוזקה מול תקלות Yahoo, המייל השבועי תוקן, וכללי העבודה קוצרו. כל מה שמשה אישר נמצא באתר החי, ואין עבודה חצי גמורה. פרטים טכניים ב-**§15**.

| מה נבנה | איפה רואים | קבצים |
|---|---|---|
| "בוקר טוב, מניות חמות": עותק של גיליון גוגל | פס בראש דף הבית | `sheet_fetch.py`, `morning.js`, `morning-sheet.yml` |
| "מניות אחרי סינון": הסינון gagula1 של משה + 15 מבחני הספר | כפתור באותו פס | `stock_scan.py`, `stockscan.js/.css`, `stock-scan.yml` |
| מייל הבוקר: הגיליון ומתחתיו דוח הסינון | issue עם `@gagula22` | `morning_mail.py`, `stock_mail.py` |
| גיבוי שמפעיל את שניהם כש-GitHub מדלג על cron | לולאת הנתונים | `morning_kick.py` |
| "📈 מניות": 11 סקטורים מול SPY + ריבוע סחורות, מחירים וגרפים של TradingView | `stocks.html` | `stock_sectors.py`, `stocks.js/.css` |
| **22.12:** מצב השוק, שיאים וממוצעים, מעקב לפי סקטור, מניות שהחזיקו כשהשוק ירד, סחורות, ענפים, כרטיס מניה ומחשבון, "האם הסינון מוצא מניות טובות" | באותו דף | `stock_market.py`, `stockmarket.js/.css`, `stock-market.yml` (§15.5) |
| **22.12:** דף הבועות חזר לכ-1,000 מניות (מ-Yahoo) | `bubbles.html` | `fetch_bubbles.py` (§13, שורה 17) |
| **22.12:** מחקר: אילו מ-15 המבחנים באמת עוזרים | לא באתר | `docs/SCREEN-STUDY.md`, `tools/test_study.py` |
| **1.1.27:** הסריקה עמידה לתקלות Yahoo: ניסיונות חוזרים, דוח חלקי, ומשפט בראש הפס שאומר מאיזה תאריך הדוח ולמה אין חדש | הפס בראש דף הבית (רק כשיש תקלה), והמייל | `stock_scan.py`, `stockscan.js`, `data/scanstate.json` (§15.2א) |
| **1.1.27:** המייל השבועי תוקן (נכשל ב-21.12 וב-28.12 כי היה ארוך מהמותר ב-GitHub) | issue בכל יום שני; ניסיון נשלח ב-1.1 (#110) | `fit_alerts()` ו-`weekly_mailed` ב-`alerts_run.py` |
| **2.1.27:** טעינה מהירה יותר, שלב א׳: ספריית הגרפים נטענת בדף הבית אחרי הנתונים ובגרסה מצומצמת, ורכיב האקסל נטען רק בלחיצה. המראה והמספרים לא השתנו. **שלב ב׳ (טעינת פחות היסטוריה): משה אישר ב-2.1 לבנות רק את הצעד הראשון, `scripts/build_bundle.py` שיוצר את `data/bundle/` בכל עדכון. האתר עוד לא קורא את הקבצים האלה. המיזוג, וחיבור האתר אחרי 24 שעות מעקב, מחכים כל אחד לאישור נפרד שלו** | דף הבית, כל דף גרף, אלטים, חיסולים, תמונת מצב | `boot.js` (`needPlotly`, `needXLSX`), `assets/vendor/plotly-btc.min.js` (§3, §8) |
| **1.1.27:** סקיל `verify`, מסמכי עקרונות ו-`CLAUDE.md` קצר | לא באתר | `.claude/skills/verify/`, `docs/PRODUCT.md`, `DESIGN.md`, `SECURITY.md`, `LESSONS.md` |

**28.12.2026, חדש:** חשבון רביעי בבוט הדמה, "פריצות מטווח בגרף 4 שעות, 55 מטבעות" (לשונית ראשונה ב-`paper.html`). כללים, מחקר ובדיקות: `docs/BOT-SOS.md`. נבדק ב-1.1.27: `data/paper/sos.json` מתעדכן ו-`scan.miss` ריק.

**✅ לבדוק בתחילת הסשן הבא (לפי הסדר):**
1. **שבת 2.1, סריקת הבוקר הרגילה הראשונה עם הקוד החדש:** `data/scanstate.json` עם `ok: true`, `data/stockscan.json` שנכתב אחרי 05:00 שעון ישראל, `checked` קרוב ל-`cand`, `missing` קצר, בלי `partial`. ה-`date` נשאר 2026-12-31 (ב-1.1 הבורסה הייתה סגורה). הנתון החדש הראשון: שלישי 5.1, עם `date` = 2027-01-04, ואז גם `data/stockmarket.json` באותו תאריך.
2. **שני 4.1 אחרי 07:00, המייל השבועי הרגיל הראשון אחרי התיקון:** issue חדש "סיכום קריפטו שבועי מאתר שלי" ו-`weekly_mailed` = 2027-01-04 ב-`data/alerts/meta.json`. אם השליחה נכשלת, הגיבוי השעתי מנסה שוב לאורך אותו יום.
3. **בתקלת Yahoo האמיתית הראשונה:** החיזוק נבדק על תקלות מדומות (`tools/stock_scan_test.py`) ועל סריקות אמיתיות שהצליחו, אבל עוד לא על תקלה אמיתית. כשתקרה, לקרוא את הלוג של `stock-scan.yml` ולוודא שהמשפט בראש הפס ובמייל נכון.
4. **`stocks.html` אצל משה (פתוח מ-22.12):** הכותרות האדומות יושבות על הכותרות של TradingView, והסחורות מוצגות עם מחירים. לא תועד צילום שלו אחרי השינויים האלה.
5. שהלולאה חיה (§0, צעד 2), ו-`alert.since` ב-`data/health.json` ריק (ב-1.1 היה ריק, וכל המקורות תקינים).

**⏳ פתוח, מחכה למשה (לא להתחיל בלי שיבקש):**
- **הוצע ב-22.12, עוד לא אושר:** להריץ את הסורק על עסקאות העבר של המרצה (פרק "טבלת העסקאות המושלמות" בספר 1) בתאריכי הכניסה שלהן, ולראות אם הוא מזהה אותן ואיזה מבחן מפיל אותן. בדיקה בלבד, בלי שינוי בסינון. איך: §15.6.
- **⏸ בהמתנה לפי החלטת משה (1.1.27): "את שמות וויקוף להשאיר לבינתיים". לא לגעת בענף `ut-trial` עד שיבקש.** הרקע (24.12): שמות וויקוף מדויקים בטבלת השיאים (`alts.html#newhighs`). במקום "חשד ל-UT" לכל חזרה מתחת לשיא: UT / UTAD / UTA / SOS / לא אירוע, לפי טווח, מגמה שלפניו ובשלות. המסווג, הבדיקה על 100 מטבעות והדוגמה בענף `ut-trial`, תיקייה `ut/` (לא למזג; אחרי אישור להעביר את `wy_break.py` ל-`scripts/` ולחבר ל-`new_highs.py` + `newhighs.js` + שלושת הטקסטים ב-`snapshot.js`). להשתמש רק בנרות סגורים. ההגדרות עוד לא הושוו לספר 1 (המחשב של משה לא היה מחובר).
- **הסינון עצמו לא משתנה בלי אישור.** ממצאי המחקר (§13 שורה 18, `docs/SCREEN-STUDY.md`): אף מבחן לא מעלה את הסיכוי באופן ברור; מצב השוק משפיע יותר מכולם.
- "המחברת שלי" (מאגר נפרד, `gagula22/hamachberet-sheli`): האצת הטעינה מוכנה בענף `perf/lazy-loading`, לא מוזגה. נקודת ההמשך: הרשומה העליונה ב-`UPDATES.md` בענף. התזכורת הייתה ל-28.12; המצב שם לא נבדק בעדכון של 1.1.27.
- רעיונות שמשה עוד לא החליט עליהם: §13, שורות 14–16. מספרי השורות שם אינם סדר עדיפויות.
- **`utxo` ו-`tx_volume_usd`: תוקן ב-22.12.** כש-blockchain.com לא מפרסם או נופל, הימים מושלמים מ-bitview.space (ול-`utxo` גם גיבוי מ-mempool.space). `real_to` ב-`meta.json` = היום האחרון שהגיע מ-blockchain.com. `utxo` מדויק; `tx_volume_usd` הוא הערכה (סטייה טיפוסית 18% ליום, 9% לממוצע של שבועיים), והאתר כותב את זה ליד הגרפים (`est_from`). הנתון המקורי מחליף את ההערכה לבד כשהוא חוזר.
- הקרן ARKB מוצגת באתר בשם "TBIT (21shares)" (אושר 22.12); המפתח בקבצים נשאר `arkb`.
- חסר קטן: אין טקסט "אודות" בדף הבועות למניות שנכנסו לרשימה אחרי 17.12.

**איך משה עובד:** רוצה לראות דוגמה (קובץ HTML) לפני שינוי גדול באתר החי, משווה בין גרסאות, ומאשר. תאריכים בפורמט `22.12.26`. שולח צילומי מסך עם סימונים; `github.io`, TradingView ו-Finviz חסומים לסוכן, ולכן הצילומים שלו הם הבדיקה היחידה של הטבלה החיה.

## 00-ישן (15–16.12.2026)

**🚀 שיאים חדשים ב-100 המטבעות (נוסף ב-16.12, משה אישר תוכנית + אפשרות א'):** `scripts/new_highs.py` בלולאת 15 הדקות → `data/newhighs.json`; פס בראש דף הבית + סעיף `alts.html#newhighs` (`assets/newhighs.js`); פעמון ב-`snapshot.js` (`checkNewHighs`, קופץ רק על 52 שבועות / כל הזמנים); שורה במייל 07:00 (`newhighs_md` ב-`alerts_run.py`). כל הקריטריונים שמטבע עומד בהם מוצגים. בדיקה: `python3 tools/new_highs_test.py`. פירוט: docs/HISTORY.md.

**🤖 בוט דמה (נוסף ב-15–16.12, משה ביקש ליישם לבד):** דף `paper.html` + כפתור בתפריט + כרטיס בדף הבית. סימולציה בלבד. **3 חשבונות של $100, סיכון 2% מהיתרה בעסקה, שלוש לשוניות:** (1) סווינג 4 שעות: נכנס רק כשהמנוע נותן GO ב-4 השעות (`h4_view`, תוכנית Wyckoff של המנוע: כניסה בפקודה מוגבלת, בתוקף 24 שעות; סטופ ויעד של המנוע; סגירה בזמן אחרי 10 ימים); רץ בשעה בשעה מ-`alerts_run.py` (`paper_bot.step`). (2) יומי 30 דקות ו-(3) יומי 15 דקות: אירוע וויקוף על הגרף הקצר (Spring/SOS/LPS לקנייה, UT/SOW/LPSY למכירה, פורט של `wyckoff()` מ-snapshot.js ב-`scripts/intraday_wy.py`) **שמסכים עם הכיוון של היומי, 4 השעות והשעתי (כולם יחד, 16.12)** בלבד (כיוון שעתי = מחיר מעל EMA50 ו-EMA20 מעל EMA50 בנרות שעתיים סגורים); רצים כל 15 דקות מלולאת `update-data.yml` (`scripts/paper_intraday.py`, הכיוון נקרא מ-`data/alerts/meta.json`). נתונים ב-`data/paper/{btc,btc-m30,btc-m15}.json`. חוקי ביצוע: נרות 15 דקות אמיתיים מ-Binance, סטופ קודם ליעד באותו נר, עמלה 0.05% לצד + החלקה 0.03% בביצוע בשוק, יומי: פקודה בתוקף 6/3 שעות, סגירה בזמן אחרי 24/12 שעות, סיכוי-סיכון לפחות 1.5, מינוף עד 10x, אירוע נלקח פעם אחת, הפקודה נשארת עד שפגה או שהכיוון הגבוה התהפך. חשבון יומי כותב קובץ רק באירוע או פעם בשעה. **פתוח:** הנתונים מתחילים להיווצר בהרצה הראשונה אחרי הפריסה (הדף מציג "הבוט יתחיל בהרצה הקרובה"); פחות מ-30 עסקאות = בעיקר מזל; לבדוק אחרי יום שהקבצים נוצרו ושהלולאה לא נתקעת. בדיקה: `python3 tools/paper_bot_test.py`. **(עדכון 16.12):** מערכת שיפור מתמשכת: "למה נכנסתי" בכל עסקה + ניתוח אחרי כל 10 עסקאות (`scripts/paper_review.py`, `data/paper/reviews.json`) + יומן החלטות `docs/BOT-IMPROVEMENT.md` (חובה לקרוא לפני שינוי בבוט). שני יעדים בכל עסקה (יעד 1 סוגר חצי + סטופ לכניסה, יעד 2 סוגר את השאר); לכל עסקה שני גרפי SVG מנרות בינאנס אמיתיים (`scripts/paper_chart.py`, נשמרים ב-`data/paper/charts/`, העיצוב דומה לבינאנס אך אינו צילום); שלושת החשבונות נסרקים כל 15 דקות מלולאת update-data (גיבוי שעתי מ-alerts_run); משגיח עצמאי `scripts/paper_watchdog.py` + `.github/workflows/paper-watchdog.yml` (כל 30 דקות) בודק תקיעות וחריגה מכללים, פותח issue עם @gagula22 ומפעיל מחדש את הלולאה.

**חדש ב-15.12 (משה אישר אחרי שקרא 4 פוסטים על שיטת העבודה של צוות Claude Code):**
1. **`CLAUDE.md` בשורש המאגר** — הכללים הקבועים של משה, סדר עבודה (קריאה → תוכנית → אישור → ביצוע עצמאי → בדיקה → תיעוד), **"שורת סיום"** (טבלת בדיקות חובה לפי סוג השינוי) ורשימת לקחים שמתעדכנת בכל טעות. נטען אוטומטית בכל סשן. **לשמור אותו קצר**; פרטים טכניים נשארים כאן.
2. **מעקב דיוק ותיקון עצמי של מנוע המסקנות** — `scripts/track_record.py`: בדיקה מול המחיר האמיתי בכל טווח (נרות שעתיים של Binance), אזור מת, השוואה לבסיס (יתרון), תוצאות תוכניות GO, ושכבה "חלשה" מורידה את הביטחון היומי בדרגה. דף: `alerts/accuracy.html` (כרטיס ירוק בארכיון), סיכום: `data/alerts/track.json`, בדיקה: `tools/track_record_test.py`. פירוט ב-ANALYST.md "בדיקת איכות ותיקון עצמי". `analyst.h4_view` מחזיר עכשיו גם `conf` ו-`plan`; `log_and_score` מקבל `extra`.
3. **לבדוק ב-16.12 07:00:** המייל היומי כולל את פסקת "📈 כמה המסקנות צדקו" החדשה (עם בסיס ויתרון וקישור לדף), `alerts/accuracy.html` עודכן ומקור המחירים בו הוא "נרות שעתיים של Binance", והרשומה החדשה ב-conclusions.json כוללת `cm`, `cs`, `v`, `dca`.
4. **רעיונות שאושרו לבחינה בהמשך** (מהפוסט על 15 המודלים הכמותיים): HMM לזיהוי מצב שוק (מתחבר לשלבי וויקוף), תנודתיות EWMA, מתאמים משתנים DCC-GARCH בעמוד האלטים, מסנן קלמן כקו מגמה. **כל מודל חדש נכנס קודם במשקל אפס ונבדק בדף הדיוק** לפני שהוא משפיע על המסקנה.

## 00-ישן-יותר. איפה עצרנו (10.12.2026, 22:05)

**המצב בשורה אחת:** האתר חי ומתעדכן לבד. ב-10.12 נבנו: מנוע מסקנות מכויל (בק-טסט), 6 אינדיקטורים בסגנון TradingView, שכבה שעתית ופוטפרינט 1H/4H/1D במייל, נתוני חוזים ממקור Gate.io במייל, **מפת חיסולים בסגנון Coinglass + לונג/שורט לפי חשבונות** (liq.html#map), ו**אופציות ופקיעות מ-Deribit** (liq.html#options). פירוט מלא לפי מספר ב-§14 (סעיפים 80–95).

**🧭 התוכנית שמשה אישר (10.12, 21:40–22:03) — לבצע לפי הסדר:**
1. ✅ אופציות ו-Max Pain מ-Deribit — בוצע (סעיף 95).
2. ✅ (סעיף 96) **לונג/שורט של הסוחרים הגדולים + מימון (Funding) בכל הבורסות.** — התכנון המקורי: קריפטו בלבד. רעיון: (א) Top Traders Long/Short לפי **פוזיציות** וגם לפי **חשבונות** מ-Binance (`/futures/data/topLongShortPositionRatio`, `topLongShortAccountRatio`) ו-Bybit, פאנל ליד "לונג/שורט לפי חשבונות" ב-liq.html, עם השוואה "הקהל מול הכסף הגדול"; (ב) מימון נוכחי + היסטוריה ב-Binance, Bybit, OKX, Deribit, Hyperliquid, Gate + ממוצע משוקלל לפי OI; טבלה + גרף; (ג) ציון במייל (Gate/Deribit/Hyperliquid עונים ל-Python ב-GitHub — נבדק ב-probe-futures.yml; Binance/Bybit/OKX לא); (ד) הסבר "📖 איך קוראים" וסיכום, עברית מימין לשמאל (ISO()/rtl() כמו ב-liqmap.js).
3. ✅ (סעיף 97) **Polymarket** (סיכויים מהשוק, קריאה בלבד). להפריד לקטגוריות עם תג: **קריפטו** (מחירי BTC/ETH, ETF) ליד האופציות; **מאקרו** (פד, CPI, מיתון — משפיע על קריפטו ומניות) ליד לוח האירועים; **מניות** (S&P, נאסד"ק, חברות) בלשונית המניות של מפת החום. לבדוק קודם CORS מהדפדפן ותשובה ל-Python מ-GitHub.
4. ⏭ **הבא (לשאול את משה על הסדר; הצעה: BOJ קודם כי ההחלטה ב-18.12):** מפת החיסולים במייל (מודל Python על Gate.io), BOJ/ECB/BoE בלוח האירועים (צריך סוגים חדשים ב-macro_calendar.json + NM/SR/EVN ב-snapshot.js ו-app.js, כמו שנעשה ל-optexp), Hyperliquid (פוזיציות אמיתיות של ארנקים גדולים + מחירי חיסול) וספר הפקודות.

**כללים שמשה ביקש ב-10.12:** כל ההסברים ("📖 איך קוראים", details.explain) **סגורים כברירת מחדל** — המשתמש פותח כשצריך (סעיף 98); הכול בעברית, כולל הערות ביניים קצרות; טקסט עברי באתר צריך להיקרא כעברית — מספרים עטופים בבידוד LTR (`ISO()`), תוויות SVG של Plotly בבידוד RTL (`rtl()`), ניסוח טבעי ("בין X ל-Y", "פי 25"); תיבות הסבר וחצים בגרפים לא עולים אחד על השני; מתחת לכל אינדיקטור "📖 איך קוראים — ועל מה לשים לב" + "מה זה אומר עכשיו", ובסוף סיכום שאומר במפורש על מה הוא מבוסס ולמה הוא לא מתייחס.

**✅ לבדוק בסשן הבא:** המייל של 11.12 07:00 כולל את פסקת "🎯 אופציות" ואת השכבה השעתית/פוטפרינט/חוזים; יום שני 14.12 07:00 — המייל השבועי הראשון + `alerts/weekly-2026-12-14.html`; 25.12 — לראות שהתזכורת לפקיעה עלתה בפעמון יום לפני.

**עמודים שנוספו מאז 1.12 (לא ברשימה של §2):**

| עמוד / קובץ | מה זה |
|---|---|
| `flow.html` + `assets/flow.js` (v10) + `assets/footprint.js` (v4) | "נפח וזרימה": גרף נרות של Binance עם פרופיל נפח (בדולרים), VWAP מעוגן (עוגנים ניתנים למחיקה), CVD. מעל הגרף "🧭 המסקנה הסופית" (רקע ורוד; בלי אינדיקטור מסומן מוצגת תיבה צהובה שמסבירה שהמסקנה רק לפי ממוצע 50 נרות). מתחת כרטיס לכל אינדיקטור, ואז פוטפרינט של הנרות האחרונים שנסגרו ב-1D/4H/1H מנתוני שנייה של Binance, עם תגיות פתיחה/סגירה, הסברים עם מחירים, "איך הגעתי למסקנה" וחלונית ריחוף לכל שורה ועמודה. |
| `liq.html` + `assets/liq.js` | פיד חיסולים חי (Binance futures WS, נתיב /market/ws) וטבלת מינוף ל-40 החוזים הגדולים (רק underlyingType COIN). |
| `heatmap.html` + `assets/heatmap.js` (v11) | מפת חום בסגנון TradingView: קריפטו / מניות (36 מדינות) / ETF, תפריט "מקור" לפי שוק, תצוגות מהירות; "מינוף פתוח" ו"חיסולים" עוברים ל-liq.html. |
| `alerts/index.html` | ארכיון: כרטיסי "הסיכום היומי האחרון" ו"הסיכום השבועי האחרון" למעלה, לשוניות יומי/שבועי, חודשים מתקפלים עם כפתורי תאריך. נבנה ע"י `alerts_index()` בכל הרצה. קישור בתפריט: "🔔 התראות וסיכום שבועי". |
| `alerts/<date>.html`, `alerts/weekly-<date>.html`, `weekly.html` | דף הסיכום היומי (כל בוקר 07:00) והשבועי (יום שני 07:00) — אותו תוכן כמו המייל. נשמרים 50 אחרונים מכל סוג. |
| `scripts/analyst.py` + `ANALYST.md` | **מנוע המסקנות** של המיילים והדפים: מחזור וערך (כהן) → יומי (וויקוף) → 4 שעות (GO/WAIT/NO-GO), וטו מלמעלה למטה, התראות לפי שכבה, אירועי מאקרו רק כהערה, ובדיקת איכות עצמית ב-`data/alerts/conclusions.json`. **קרא את ANALYST.md לפני כל שינוי במסקנות.** |

**המיילים (scripts/alerts_run.py, workflow alerts-daily):**
- יומי ב-07:00 שעון ישראל, כותרת "סיכום אחרון של קריפטו מאתר שלי". שבועי נפרד ביום שני 07:00, כותרת "סיכום קריפטו שבועי מאתר שלי".
- נשלחים כ-issue עם `@gagula22` בסוף (כך GitHub שולח את כל התוכן במייל). לא סוגרים את ה-issue (סגירה = מייל "Closed" ריק).
- גיבוי: cron 04:02/05:02 UTC + הרצה שעתית + `kick_alert_mail()` ב-check_health (כל 15 דק' אחרי 07:00 אם לא נשלח היום).
- `prune()` שומר 50 דפים ו-50 issues של מיילי התראות (המחיקה של issues מחכה לסוד, ראה למטה).

**✅ לבדוק בתחילת הסשן הבא:**
1. האם המייל היומי של 10.12 ב-07:00 נשלח (`gh issue list -L 3`) והאם המסקנה בו הגיונית (מנוע חדש, רץ לראשונה במייל אמיתי). הדף: `alerts/2026-12-10.html`.
2. `data/alerts/conclusions.json` קיבל רשומה ראשונה.
3. יום שני 14.12 07:00: המייל השבועי הראשון + `alerts/weekly-2026-12-14.html` + הלשונית "סיכומים שבועיים" בארכיון.

**⏳ משימות פתוחות (לפי עדיפות):**
1. **מחיקת מיילי התראות מעל 50 (משה ביקש לסגור את זה).** מחכה למשה: fine-grained token (רק btc-charts, Issues: Read and write) → סוד `ISSUES_ADMIN_TOKEN` → הוא אומר "הוספתי". אז לבדוק בלוג של alerts-daily "deleted issue" בלי errors; אם deleteIssue נכשל על הרשאה — להוסיף Administration. בלי הסוד: רק הדפים נמחקים, ה-issues מצטברים (לא שובר כלום).
2. ✅ **כיול ראשון בוצע ב-10.12** (סעיף 80, tools/backtest_engine.py). נשאר: לבדוק שוב אחרי 4–6 שבועות את הציון החי ב-conclusions.json, בעיקר ל-4 שעות ולוויקוף שלא ניתנים לבדיקה לאחור.
3. ✅ **נתוני חוזים במייל** — בוצע ב-10.12 דרך Gate.io (סעיף 88).
4. ✅ **אינדיקטורים נוספים מ-TradingView** — בוצע ב-10.12 (סעיף 81). אפשרות המשך: להכניס אותם גם לתמונת המצב ולמנוע המסקנות של המייל (לשאול את משה).
5. לא נבדק מקצה לקצה: הזרימה "לסכם סרטון אחר" (issue) בסיכומי הסרטונים.
6. שאר הפריטים בטבלה של §13 (BigQuery, טלגרם, ETF API, מצב כהה וכו').

**כללים שנוספו בסשן הזה:** תמיד להקפיץ `?v=` ב-HTML (פעם אחת flow.js נתקע בגרסה ישנה כי שכחו); לבדוק מקומית עם Playwright ב-`tools/flow-tests/` (מוקים ל-Binance, ראה README שם) לפני push; לחכות לפריסה עם `gh run list --workflow pages-build-deployment -L 1`; github.io חסום מהסביבה הזו — לבדוק דרך `gh api .../contents` או בדפדפן של משה.

---

## 0. Start-of-session checklist (do these in order)

1. `git pull` and `git log --oneline -15`: see what changed since this document.
2. **Is the data alive?** `gh run list --workflow update-data.yml -L 5`. One `workflow_dispatch` run should be `in_progress` (the self-renewing loop) and recent `Update data …` commits should exist. Or open `data/meta.json` and check `updated` (UTC) and `sources[*].ok`. The site's status line ("הנתונים עודכנו לפני N דק'") shows the same.
3. `node tools/snapshot-smoketest.js`: it must end with `OK — engine ran without errors`.
3b. Bubbles page: open `bubbles.html`, check bubbles appear, the newsroom shows Hebrew titles (`data/news.json` items have `th`), and `data/stocks.json` `updated` is recent. Run log lines start with `bubbles:` (`gh run view <id> --log | grep bubbles`).
3c. Stocks: `data/scanstate.json` says how the last scan ended (`ok`, `why`), and `partial` in `data/stockscan.json` means an incomplete report (§15.2א).
4. Read §12 (pitfalls) before touching code, and §13 (open tasks) to know what is pending.
5. Talk to Moshe **in Hebrew only**, in plain words, results first (see §1).

---

## 1. Who and what

- **Owner:** Moshe (GitHub `gagula22`), a crypto trader and trading educator (proprietary Wyckoff-based method). Hebrew speaker.
- **Communication rules (he insisted, more than once):**
  - Answer **only in Hebrew**, simple language, short, results first.
  - No English answers.
  - Deliver complete work, and act on your own after he approves.
  - No unsolicited rewrites.
  - Thorough handoffs.
  - His local working folder is `C:\Users\ACER\Documents\claude AI`.
- **What the site is:** his free, self-updating, bilingual (Hebrew default, English toggle) crypto charts site. It started as a replacement for charts.bitbo.io (his plan had a view limit) and grew into a decision tool: charts, a live dashboard, a BTC/ETH "snapshot" with a verdict per timeframe, and alerts.
- **Live:** https://gagula22.github.io/btc-charts/ (`index.html` Bitcoin, `snapshot.html` תמונת מצב, `alts.html` altcoins, `bubbles.html` בועות — crypto + stock market bubbles with Hebrew news).
- **Repo:** `gagula22/btc-charts` (public). GitHub Pages serves from `main`/root. In the Claude sandbox the clone is at `/home/claude/btc-charts` (re-clone with `add_repo` if missing).
- **Not investment advice**, and the site says so: fixed notes on the snapshot page, the calculator and the footer.

---

## 2. Current state (what exists now)

**Pages**

| Page | Content |
|---|---|
| `index.html` | Header with the top ticker, nav and alert bell. Market panels (`#mkt`). Dashboard (`#dash`). Sidebar index with search. Charts by hash route (`#` home, `#cat-<key>` category, `#c-<id>` chart). |
| `snapshot.html` | Snapshot for BTC/ETH on 4H, daily and weekly. Each timeframe has: verdict, confidence, written summary, candle chart with levels, a signals table (hover → chart popup, double-click → full chart), levels map, track record and trade calculator. |
| `bubbles.html` | Market bubbles (crypto + stocks), dark full-screen, tool bar on the left. See item 16 in §14. |
| `alts.html` | Market breadth, altseason, ETH/BTC, a chart per coin, correlations, a top-20 correlation matrix. |
| `stocks.html` | US stocks by sector against SPY, TradingView price table and charts (2026-12-22). §15.4. |
| `flow.html`, `liq.html`, `odds.html`, `heatmap.html`, `chart.html`, `paper.html`, `videos/`, `alerts/` | Added 2026-12-02 → 12-16: see the table in the older §00 and §14. |

**Charts:** 142 `add()` specs in app.js, plus generated "priced in BTC" and others, for about 162 items in the nav. 11 categories on the Bitcoin page:
- projection 9
- ma 21
- indicators 22
- onchain 23
- mining 15
- price 16
- halving 8
- pricedbtc
- macro 22
- etf 2
- calc 3

**Every chart has:**
- An explanation in Hebrew and English: what it is, how it is calculated, how to read it, limits.
- Source buttons: Bitbo, Look Into Bitcoin, CoinAnk or CryptoQuant where an exact page exists.
- Range menu, log/linear switch where relevant, Bitbo/LIB style switch in the toolbar, favorite, PNG, full screen, and CSV/XLSX/JSON download.

**Home dashboard (top to bottom):**

1. **Top ticker** (`ticker.js`, on all pages): USD/ILS, S&P 500, Dow Jones, NASDAQ, gold, silver, copper, platinum, palladium, then the top 30 coins (CoinGecko list, live Binance prices; delisted pairs are skipped).
2. **Header:** ביטקוין · אלטקוינים · English · **🔔 alert-log bell** (only shown when the log has alerts; red unread badge).
3. **`#mkt` market panels** (app.js):
   - מצב השוק: F&G, market cap, volume, altseason, dominance.
   - מטבעות חמים.
   - נגזרים: OI, funding, L/S, OI-change bars, futures volume, annualized funding.
   - סנטימנט ורוחב שוק: the 9-signal technical score. Hover lists the 9 signals ✓/✗. The name was kept at the user's request.
4. **`#snap-panel`** (collapsed by default; opened by "כל הפרטים ›" in the strip or `index.html#snap`; ✕ closes it):
   - BTC/ETH switch and snapshot pills.
   - Rows נגזרים · 4 שעות (trend, funding, OI, L/S·taker, liquidations) and a compact liquidation heatmap.
   - מומנטום ו-On-chain · יומי, and the altseason panel.
   - "פתח בחלון חדש ↗".
5. **`#snap-strip`** (always visible): BTC/ETH switch (`main-asset`), the snapshot verdict for 4H/1D/1W of the selected asset, "כל הפרטים ›", and the 🔔 alert settings.
6. **Main cards row `.cards-main`:**
   - Painted by snapshot.js: זרימה נטו לבורסות 7 ימים, מטבעות יציבים 30 יום, מינוף בשוק, Coinbase Premium.
   - Painted by liqheat.js: מפת חום חיסולים.
   - Painted by app.js: MVRV Z, NUPL, מחיר מול 200W, Mayer, RSI שבועי, מיקום במחזור. While ETH is selected, the first five of these show ETH values, painted by snapshot.js.
7. **מדדים נוספים** (BTC only): S2F model, S2F deflection, Thermocap, 200W heatmap, addresses with balance.
8. Category grids of thumbnails (home route).

**Removed by the user's decision:**
- Cards: MVRV, Pi Cycle, Puell, Power Law deviation, Hash Rate.
- The header "סגנון" button: the style switch is now inside each chart.
- The header "תמונת מצב" link on index (alts still links to snapshot.html).
- Lightning charts: no current free source.

---

## 3. Architecture

**Stack:** static HTML/CSS/vanilla JS, no build step. Plotly 2.35.2 through an LW-style adapter. Every page that uses it loads `assets/vendor/plotly-btc.min.js`: the official source built with only the five trace types the site draws (scatter, bar, candlestick, pie, heatmap; 368 KB gzipped instead of 1.3 MB). The full `plotly.min.js` stays in the folder as a fallback; no page loads it. SheetJS mini for XLSX, fetched on the first XLSX click. The altcoins page still uses Lightweight Charts v4.2.3 (`assets/vendor/…`, v4 API; do not swap in v5).

**Script order on index.html:**
1. `boot.js`: first thing in `<head>`; starts all data downloads. It also loads Plotly: at once on `#c-…` / `#cat-…`, after the data on the home page. Code that draws on index.html must wait for `window.needPlotly()` (resolves to true / false); `window.needXLSX()` works the same way.
2. Fonts and `styles.css`.
3. Then at the end of `<body>`: `plotly-adapter.js`, `i18n.js`, `texts-btc-1..4.js`, `liqheat.js`, `snapshot.js`, `app.js`, `ticker.js`, then the inline `Snap.renderDash()` + `LiqHeat.card(...)`.

**Global namespaces (modules talk only through these):**

| Global | File | Purpose |
|---|---|---|
| `window.BTC_BOOT` | boot.js | `KEYS` (list of data files the Bitcoin page loads), `bases()`, `getJSON` (`cache:'no-cache'`), `pre` (prefetch promises), `t0/t1` timing |
| `window.I18N` | i18n.js | `lang`, `set()`, `t(key)`, `pick([he,en])`, `apply()` (fills `data-t` / `data-th`), `UI`, `CATS` |
| `window.TX` | texts-btc-*.js | chart texts `TX[id] = {t:[he,en], d:[he,en], x:[he,en]}` (title, short description, long explanation) |
| `window.TXA` | texts-alts.js | altcoin page texts |
| `window.LW_PX` | plotly-adapter.js | `createChart` (LW-style API over Plotly), `createFigure` (native layouts), `chartStyle()`, `applyStyle`, `yFit` |
| `window.LiqHeat` | liqheat.js | `mount(box, lang, {sym, range, height, compact})`, `zones(sym, range)` → strongest clusters, `card(el, lang)` home card (`el.dataset.sym`) |
| `window.Snap` | snapshot.js | `analyze(A, force)`, `renderPage(root)`, `renderDash()`, `summary`, `plainSummary`, `popSpec`, `mountCbp`, `mountLev`, `levelMap`, `trackRecord`, `wyckoff` |
| `window.SiteAlerts` | snapshot.js | `cycle(values)`: app.js sends cycle-indicator values once a minute |
| `window.__cardAsset` | snapshot.js → app.js | `'ETH'` makes app.js `setCard` skip `ETH_OWNED` cards (mvrvz, nupl, wma, mayer, rsiw) |

**File map:**

| File | Responsibility | Key parts |
|---|---|---|
| `assets/app.js` (~2.7k lines) | Bitcoin page | `loadData` (uses `BTC_BOOT.pre`), `derive(raw)` (all derived series: SMAs, Z, RC, Puell, thermo, hr30/60…), `specs(d)` with `add(cat,id,build,opts)` and `ov(id, build)` overrides, factories `chart/vsBtc/inBtc/corrWith/etf/metric`, `buildNav` (search, fold `state.navFold`), `showChart` (toolbar, `LAGGED` late-data note, style seg `.cp-style`, log/linear seg), hover preview `PREV`, `setCard`/`updateCards` (cards + cycle-alert values), `updateSentiment` (9 signals, `state.sentList`), market panels, live price (`onLive`: WebSocket Binance), `SRC`/`LIB_SRC`/`EXT_SRC` source maps |
| `assets/snapshot.js` (~1.4k lines) | Snapshot engine, snapshot page, dashboard panels, live cards, alerts | §6 and §7 |
| `assets/liqheat.js` | Liquidation-zone model (Binance OI change per candle → leverage tiers 10/25/50/100x) | `model`, `cluster`, `zones`, `mount`, `card` |
| `assets/plotly-adapter.js` | LW API on Plotly; LIB style; y-fit to the visible window; box zoom | `applyStyle`, `yFit`, `hookZoom` |
| `assets/ticker.js` | Top ticker | `METALS` (indices + metals from data/*.json), CoinGecko list (`data/markets.json`), live Binance prices (skip pairs with `closeTime` older than 2 days) |
| `assets/alts.js` | Altcoin page | `loadTickers` (skips delisted pairs), `loadRanking` (CoinGecko order), correlations, matrix `t-heat` |
| `assets/i18n.js`, `assets/texts-btc-1..4.js`, `assets/texts-alts.js` | All text, Hebrew + English | New chart texts go in `texts-btc-4.js` |
| `assets/styles.css` | All styles; later blocks override earlier ones | Snapshot / dashboard / alerts / mobile blocks are at the end |
| `assets/boot.js` | KEYS + early prefetch | Add a key here when the Bitcoin page needs a new data file |
| `scripts/fetch_data.py` | Data pipeline (stdlib only) | §4 |
| `.github/workflows/update-data.yml` | Self-renewing data loop | §4 |
| `scripts/stock_scan.py`, `stock_sectors.py`, `stock_market.py`, `stock_mail.py`, `sheet_fetch.py`, `morning_mail.py`, `morning_kick.py` | Everything about stocks and the morning e-mail | §15 |
| `assets/morning.js`, `stockscan.js/.css`, `stocks.js/.css`, `stockmarket.js/.css` | The morning strip, the screened-stocks panel, the stocks page | §15 |
| `tools/` | Smoke test and live chart checker | [`tools/README.md`](tools/README.md) |

---

## 4. Data pipeline

**Bubbles data (`scripts/fetch_bubbles.py`, called at the end of `fetch_data.py` main(), every cycle; wrapped so a failure never stops the main update):**
- `data/stocks.json` — 999 US common stocks by market cap (until 17.12 from Nasdaq's screener; bonds/preferred/warrants/units skipped; one line per company). Top 200: Yahoo 1y daily + 5d 5-min → 1H/4H/1D/1W/1M/1Y. Ranks 201–1000: price + 1D from the screener, 1W/1M/1Y from `data/stocks-daily.json` (1y daily, ~110 refreshed per cycle, each ~daily). Also `idx` (NASDAQ, S&P 500, Dow) and `full` (=200). **Since 2026-12-22 the list comes from Yahoo's screener** (`stock_list()`: Yahoo → Nasdaq → previous list → fixed list); name, sector, industry and country come from `data/stocks-meta.json` (Nasdaq's values of 17.12, read only), new stocks get Yahoo's sector. Test: `python3 tools/bubbles_stocks_test.py`.
- `data/stocks-hist-0/1/2.json` — popup chart history split by rank (≤200 with intraday, 201–600, 601–1000).
- `data/stocks-profile.json` — Nasdaq company profile (description ≤700 chars, website, address), 25 per cycle, refreshed monthly.
- `data/news.json` — RSS headlines (crypto: CoinDesk, Cointelegraph, Decrypt, The Block, Bitcoin Magazine, CryptoSlate; stocks: CNBC ×2, MarketWatch, Nasdaq, Seeking Alpha, Investing.com), ≤80 per kind, title + link + source + time + image + ≤220-char snippet. **Hebrew:** `th`/`xh` written by Google Gemini (`GEMINI_API_KEY` env ← repo secret, saved by the user as `GEMINI_API_KE`; key in the `x-goog-api-key` header; 503 busy → retry, then gemini-flash-lite-latest / gemini-2.5-flash), batches of 15, ≤200 per cycle, cached by url+title in `data/news-he.json` (each headline translated once). GitHub Models was tried first and only answered "OK" — left as an unused fallback.
- `data/trending.json` — the "Trending" button: ~100 CoinGecko ids = CoinGecko trending searches (top 15) + the most active coins of the top 1,000 (percentile of volume/market cap + percentile of |24h move|; stables, wrapped and coins under $5M skipped), with `why` = search/active. Same set on every timeframe (as on banterbubbles, checked 2026-12-01). Stocks trending is computed in the browser the same way (traded value / cap + |1D|, top 100).
- The workflow env has `GITHUB_TOKEN`, `GEMINI_API_KEY` and `permissions: models: read`; push paths include `scripts/fetch_bubbles.py`.

**Workflow `update-data.yml`:**
- GitHub's cron never fired for this repo, so a `workflow_dispatch` run loops: 22 cycles 15 minutes apart (≈5.5 h), then `gh workflow run update-data.yml -f loops=22` starts the next run.
- A cron (`7 */2 * * *`) is a safety net.
- A push that changes `scripts/fetch_data.py` or the workflow runs a single cycle (separate concurrency group).
- Each cycle:
  1. `rebase --abort`, `fetch`, `reset --hard origin/main`.
  2. Run `fetch_data.py`.
  3. Commit `data/` if changed.
  4. Push, replaying on a race with `rebase -X theirs`.
- This fixed a 3-hour freeze on 2026-12-01.
- **If the data is stale:** check `gh run list`. Cancelling the stuck run also triggers "Start the next run" (`always()`). Or Actions → Update data → Run workflow.

**`build_bundle.py` (called at the end of `fetch_data.py`, also after a crash; a failure never stops the update):** packs the `KEYS` series of `boot.js` into `data/bundle/history-<id>.json` (before the 1st of last month, rewritten about monthly) and `data/bundle/recent.json` (every cycle). Read-only for the regular files, which stay the source and the fallback. It compares every value before publishing. Series in `SEPARATE` or in `recent.json` → `separate` are read from their own file. The format is in the script header. **The site does not read the bundle yet.** Test: `python3 tools/build_bundle_test.py`. Log line: `ok   bundle` / `FAIL bundle`.

**`fetch_data.py` (writes `data/<key>.json` = `{"series":[[unix_day, value], ...]}`, one point per line):**
- **Price and market cap:** CoinMetrics first (`CM_FIRST`: PriceUSD, CapMrktCurUSD), blockchain.com fallback.
- **blockchain.com:** mvrv, hash_rate, miners_revenue, supply, difficulty, fees, n_tx, addresses, tx volume, block size, cost per tx, utxo, nvt, nvts, trade volume.
- **Yahoo (`YAHOO` dict):**
  - dxy, spx, gold, mstr, ndx (^IXIC), dji, rut, silver, oil, copper, tnx, vix, eurusd, tlt.
  - Stocks, ETFs (+ `_vol`), usdils.
  - **platinum PL=F, palladium PA=F** (for the ticker).
- **FRED (`FRED` dict, `fetch_macro`, every 2 h):** us_m2, us_m1, fed_bs, fed_funds, cpi, mortgage30, FX (fx_usd_eur, fx_jpy_usd, fx_cny_usd, fx_usd_gbp).
- **CoinMetrics (`CM_CAPS`):** eth_cap, usdt_cap, usdc_cap, adr_bal (AdrBalCnt), ex_bal (SplyExNtv).
- **Others:** fng_hist (alternative.me), altseason history, CoinGecko snapshots (markets, treasuries, …), CMC (`cmc.json`, optional `CMC_API_KEY` secret), `dom_daily` (CMC snapshot appended each run), `retarget` (mempool.space).
- **Global M2:** `fetch_global_m2`. Seeds `data/m2_{ez,jp,cn,gb}_seed.json` came from the TradingView MCP (ECONOMICS:*M2, monthly, up to 2026-10); the euro area is extended live from the ECB API. **CN/JP/UK need a manual seed refresh every few months.**
- **`HISTORY_FROM` = 2005-01-01:** older rows are dropped (seeds excluded), which made the payload 25% smaller.
- **`meta.json`:** per-source `ok/updated/points/last/error`. Pruning keeps only the known keys.

**In the browser, not Actions:**
- GitHub runners are in the US, and **Binance futures (fapi) blocks US IPs**, so everything from Binance runs in the browser: futures, klines for the snapshot, liquidation model.
- Also from the browser:
  - Bybit v5 open interest.
  - OKX public open-interest (now only; its history endpoint blocks CORS).
  - Coinbase Exchange candles/ticker.
  - **CoinMetrics community API live** (CORS works; ~2 MB per asset since 2010, cached 30 min).
  - CoinGecko.
- `data-api.binance.vision` serves spot data everywhere.

**Secrets:**
- `CMC_API_KEY`: optional, present.
- **`GCP_SA_KEY` pending:** the user still has to create it; see §13.
- Never enter or paste keys for the user. He creates them and adds them to GitHub secrets himself.
- The proxy here cannot list secrets (HTTP 403).

---

## 5. Live update cadence (what refreshes by itself)

| What | How often |
|---|---|
| BTC price, cards, sentiment, chart last point | WebSocket, cards re-computed every 5 s (`LIVE_CHART_THROTTLE_MS`) |
| Data files (`refreshData`) | every 5 min (the files themselves change every 15 min) |
| Coinbase Premium, leverage cards | every 60 s (also in a background tab, for alerts) |
| Liquidation card | every 60 s; full heatmap chart every 60 s |
| Snapshot strip, netflow, stablecoins, ETH cards | every 5 min |
| snapshot.html | re-runs every 5 min (keeps open sections and scroll) |
| Ticker | prices every 60 s, list and metals every 15 min |
| Cycle alerts | values sent from `updateCards` at most once a minute |
| Google-sheet copy + morning e-mail | once a day, ~06:25 Israel (backup from the data loop, 06:15 on) |
| Screened stocks and sector lists | Tuesday–Saturday, ~05:05 Israel, started by the data loop (`morning_kick.py`); GitHub's own crons arrive hours late and skip when the morning's report is complete. From the last US close |
| Stock prices on `stocks.html` | live from TradingView, delayed |

---

## 6. Snapshot engine (assets/snapshot.js)

**Data (`gather(A)`, cached 60 s):**
- Binance spot klines: 4h×500, 1d×1000, 1w×1000.
- Futures: premiumIndex, fundingRate×100, OI hist 1h×30 and 4h×60, global L/S, taker ratio.
- ETHBTC 1d.
- `LiqHeat.zones(sym,'3d')`.
- CoinMetrics live (`cmSeries`).
- Site files: fng_hist, usdt/usdc caps, btc_dom_seed + dom_daily, dxy, M2 ×5 + FX.

**Signals (each `S({id, name, val, s∈[−2,2], w, txt:[he,en], spark, link, grp})`), weights in `analyze()`:**

| TF | Signals (weight) |
|---|---|
| 4H | EMA20/50/200 stack (2), RSI (1), MACD (1.5), volume vs 50 (1), funding now (1, contrarian), OI 24h vs price (1.5), taker 6h (1), accounts L/S (0.5, contrarian), liquidation magnet (0.75), netflow 1d (1), **Wyckoff (1.5)** |
| 1D | MA50/200 + golden/death cross (2), RSI (1), MACD (1.5), Bollinger %B (1), funding 7d (1), OI 7d (1), netflow 7d (1), exchange balance 30d (1.25), F&G (1, contrarian), stablecoins 30d (1), dominance (BTC 0.5) / ETH-BTC vs MA50 (ETH 1), **Wyckoff (1.5)** |
| 1W | Bull Market Support Band (2), 50W (1), 200W (1), weekly RSI (1), MVRV Z from CoinMetrics (1.5), NUPL (0.5), halving-cycle phase (0.75), global M2 3m (1), DXY 3m (1) |

**Scoring and levels:**
- Score S = Σw·s / Σ2w ∈ [−1, 1].
- Bias: ≥0.4 שורי, ≥0.15 נוטה לשורי, between −0.15 and 0.15 ניטרלי, and the mirror on the bearish side.
- Confidence: high if |S| ≥ 0.35 and ≥75% of the non-zero weight agrees; medium if |S| ≥ 0.15 and ≥60%.
- Levels (`levelsFor`): pivots and MAs (plus liquidation clusters on 4H), at least ½ ATR away, or a 2-ATR projection when there are none.
- Invalidation = support when bullish, resistance when bearish.

**Wyckoff (`wyckoff(c)`):**
- The range is the high/low of the 50 bars before the last 6.
- Context comes from the 50 bars before that: accumulation, distribution, re-accumulation or redistribution.
- Events in the last 6 bars:
  - Spring: wick under the range, close back inside.
  - Upthrust/UTAD.
  - SOS/SOW: close outside on volume >1.4× average.
  - LPS/LPSY: retest after the SOS/SOW.
- Otherwise the phase is B (inside the range) or E (outside).
- Rule-based; the page says it does not replace reading the chart.

**Levels map (`levelMap`):**
- Sources:
  - Pivots and the timeframe's MAs.
  - Liquidation zones (4H) and Bollinger bands (1D).
  - Previous day and week high/low.
  - Wyckoff range edges.
  - Round numbers.
- Levels within 0.4 ATR are merged. Strength = number of distinct sources (a round number counts 0.5).

**Track record (`trackRecord`):**
- Replays the technical part only (MA stack ×2, RSI ×1, MACD ×1.5) bar by bar.
- Horizon: 6 bars on 4H, 7 days on 1D, 4 weeks on 1W.
- Shows the hit rate of bullish and bearish calls against the baseline.
- **Finding on 2026-12-01 (BTC):**
  - 4H: bullish calls 18% (34 cases) against a 41% baseline, so worse than the baseline.
  - 1D: 53% / 52% against 50%.
  - 1W: 49% / 47% against 51%.
  - In short, **the technical part has no real edge**; the user was told.
- A live log of verdicts is kept in localStorage `snap-log-v1`.

**Calculator (`calcHTML` / `hookCalcs`):**
- Inputs: side, account, risk %, entry, stop (the invalidation level), two targets.
- Outputs: risk $, size, value, leverage, stop %, R:R and profit at target 1.
- Saves `snap-calc`.

**UI:**
- `pillHTML`, `miniChart`.
- Hover on the small chart (`td.sn-s`, 150 ms) opens `#sn-pop`, half the page wide, static Plotly from `popSpec`.
- Double-click on the name (`td.sn-n`) opens the site chart (`data-link`, via `chartLink`; ETH only for the `NEUTRAL` set), or else `#sn-big`, a full-screen view with a fixed-size `newPlot`.
- Phones (≤760px): table rows become cards; tapping the small chart opens `#sn-big`.

**Main cards (`paintMain`, `paintCbp`, `paintLev`, `paintEthCards`, `dashCard`):**

| Card | Source and logic |
|---|---|
| זרימה נטו | CoinMetrics flows. Shows 7d in $, bar vs normal (7d net / σ of 90 days), last day, 30d, in/out, outflow days, exchange balance |
| מטבעות יציבים | 30d in/out $, USDT and USDC separately, 7d ("flow paused"), 90d, **SSR** (market cap / stables, ranked against the last year), meaning |
| מינוף בשוק | `levData(A)`: leverage ratio = OI (Binance + Bybit `singleOpenInterest` + OKX) ÷ exchange balance; 90-day percentile (Bybit history exact, Binance 30d, the rest scaled from Bybit); OI per exchange; crowding needle = 0.4·funding + 0.3·accounts + 0.3·top traders (vs their 30-day mean, ±2σ) |
| Coinbase Premium | Coinbase A-USD vs Binance A-USDT: live ticker and 300 h of hourly candles; 24h/7d averages, positive hours, US session, meaning |

**Full charts:** `cbprem` (`mountCbp`: hourly 12 days or daily 300 days) and `leverage` (`mountLev`, 4 panels). Their source buttons go to CryptoQuant (`EXT_SRC`).

---

## 7. Alerts (snapshot.js)

**Storage:**
- `alerts-cfg-v1`: `{on, items{}, sound}`.
- `alerts-state-v1`: last value per condition.
- `alerts-log-v1`: the log; max 30 entries, older than 14 days dropped.

**Mechanism:**
- `alCheck(key, value, item, msg)` fires only when a condition changes; the first sight is stored silently.
- `notify()` always writes to the log (and the header bell).
- A toast, beep and system Notification appear only if "הקפץ התראות" is on and the item is enabled.

**Items:**
- bias change per timeframe, invalidation crossed
- funding >0.05% / <−0.03%
- leverage ≥95th percentile
- crowding |x| >50
- Coinbase Premium 24h ±0.1%
- MVRV Z <0 / >7 (ETH: <0 / >4)
- 200W heatmap: +7% / +14% a month, dropping below 14%, price within 2% of the 200W MA
- 2Y MA: price under it / above 5×
- Pi Cycle cross
- Puell <0.5 / >4
- NUPL zone changes
- F&G <20 / >80
- Hash Ribbons (30d vs 60d)
- Rainbow band changes (Bitbo power-law `Q` constants)

**Each log entry has** a title, body, "מה זה אומר" and "מיקום באתר" with a link.

**UI:**
- 🔔 in the strip and the snapshot toolbar opens the settings (`alertsPanel`).
- The header bell `.hdr-bell` opens the log (`bellPanel`): ✕ per entry, checkboxes, "מחק את המסומנות", "סמן הכל", "נקה הכל".

**Limits:**
- Alerts only run while a tab with the site is open (background tabs are fine).
- Telegram or e-mail when the computer is off needs the user's own bot token as a secret; not built.
- Look Into Bitcoin sells 27–39 e-mail alerts for $29 or $99 a month.

---

## 8. How to add or change things

**A new chart:**
1. `add('<cat>', '<id>', build, opts)` in `specs(d)` in app.js, or `add(cat, id, null)` + `ov(id, () => ({traces, layout}))` for a Plotly-native figure. Live or HTML charts: return `{html: true}` and mount into `box` (see `liqheat`, `cbprem`).
2. Texts: `E('<id>', [title he, en], [short he, en], [long he, en])` in `texts-btc-4.js`. The long text uses the sections "מה זה:" / "איך מחשבים:" / "איך לקרוא:" / "מגבלות:".
3. Sources: `SRC[id]` (Bitbo slug), `LIB_SRC[id]`, or `EXT_SRC[id]` (any URL); the label map is in `showChart`.
4. A new data file: add the key to `boot.js` `KEYS` **and** fetch it in `fetch_data.py` (pick the right dict; keep the meta pruning in mind).
5. Data that is published late: add an entry to `LAGGED`.
6. A Plotly trace type other than scatter, bar, candlestick, pie, heatmap needs a new build, or the chart stays empty (`tools/plotly_types_test.py` catches it): `npm pack plotly.js@2.35.2`, unpack, `npm install --ignore-scripts --legacy-peer-deps`, `node tasks/custom_bundle.js --traces scatter,bar,candlestick,pie,heatmap,<new> --transforms none --out btc`, copy `dist/plotly-btc.min.js*` to `assets/vendor/`.

**A new dashboard card:**
- Add the HTML in index.html (`data-sn="…"` for snapshot.js cards, `data-card="…"` for app.js cards).
- Then the painter: `dashCard(key, title, valHTML, zHTML, zone, sparkHTML, link, asset)`, where a link with `#c-<id>` also gives the hover explanation.
- Or app.js `setCard(key, {value, text, zone, gauge, bar, spark})`.

**A new snapshot signal:** write a `sig…()` builder that returns `S({...})` and add it to the timeframe's list in `analyze()` with a weight. Then add its chart in `popSpec` and run `node tools/snapshot-smoketest.js`.

**A new alert:** add an item to `AL_ITEMS` and call `alCheck` from the relevant painter or from `alertsCycle`. Always supply the title, body, explanation, place and link.

---

## 9. Deploy and verify (every change)

0. Run the `verify` skill: `bash .claude/skills/verify/check.sh` must end with `OK — all checks passed`; `.claude/skills/verify/SKILL.md` lists what else to run for each kind of change.
1. `node --check` every changed JS file, **chained with `&&` up to and including `git add`/`commit`** (see §12).
2. **Cache busting:** bump `?v=N` for every changed asset in **every** HTML file that loads it. The verify skill fails when one was missed. Versions change too often for a table here; see them with
   ```
   grep -ohE "assets/[A-Za-z0-9-]+\.(js|css)\?v=[0-9]+" *.html | sort | uniq -c
   ```

   Note: `sed 's/alts\.js/…/'` also matches `texts-alts.js`.
3. `git add` only the files you changed. Commit messages are in English and end with the attribution lines the session was given (`Co-Authored-By`, `Claude-Session`).
   Then `git pull --rebase && git push` (the data loop pushes often, so always pull first).
4. Wait about 85 s for Pages, then verify on the live site with Claude in Chrome. Use a new query string (`index.html?vNN`) and check `document.scripts` for the new versions. Run the checks in `tools/README.md`. Zero console errors.
5. Add a short line about the change to `docs/HISTORY.md` and update this file if anything structural changed.

---

## 10. localStorage keys (browser state)

| Key | Meaning |
|---|---|
| `btc-charts-lang` | he / en |
| `btc-charts-style` | bitbo / lib (chart look) |
| `btc-charts-favs` | favorite chart ids |
| `btc-charts-var-<id>` | chosen variant of a chart (e.g. rainbow Bitbo/CoinCodex) |
| `main-asset` | BTC / ETH for the home main view |
| `snap-asset` | BTC / ETH for the snapshot page and panel |
| `snap-calc` | calculator account + risk % |
| `snap-log-v1` | snapshot verdict log (track record "יומן") |
| `alerts-cfg-v1`, `alerts-state-v1`, `alerts-log-v1` | alerts (§7) |
| `liq-sym`, `liq-range` | full liquidation heatmap selections |
| `bub-snap-<mode>-r<range>` | bubbles: last items seen, drawn instantly on the next visit (≤6 h old) |
| `bub-settings-v1`, `bub-views-v1`, `bub-watch-v1`, `bub-state-v1` | bubbles page: settings (currency, ticker, Binance ring, logos, hidden tokens), custom views, watchlists, last mode/view |
| `alerts-sig-v1` | last score of every snapshot signal per asset+timeframe (used to say which signals flipped in a bias alert) |
| `btc-charts-efloor` | Electric Floor custom cost `{jth, kwh}` (extra dashed line on the chart) |

---

## 11. Decisions the user made (do not undo without asking)

- **Snapshot:** approved as a separate page plus a dashboard strip.
- **Dashboard:**
  - Three-row idea → final layout in §2.
  - NUPL kept.
  - Removed: MVRV, Pi Cycle, Puell, Power Law deviation, Hash Rate cards.
- **Header:**
  - No "סגנון" button: the style switch is in each chart's toolbar.
  - No "תמונת מצב" link on index.
  - The alert-log bell sits next to English.
- **The sentiment tile** keeps its name and its 9 signals; it only got the hover list.
- **Lightning:** deleted (no current source).
- **M2/CPI:** late-data note.
- **Mobile:** the whole site must work on phones.
- **Liquidation heatmap and altseason** belong on the dashboard (done).
- **Not wanted now:** economic calendar (item 6 of the improvement list).
- **No key yet:**
  - ETF flows: needs a SoSoValue key.
  - Telegram: needs a bot token.
  - BigQuery: needs `GCP_SA_KEY`.
- **Bubbles page (2026-12-01):** built to match banterbubbles.com feature by feature, but from public sources only — never their private API (`api/data.banterbubbles.com`) and no iframe (they block it). No accounts (lists/settings in the browser), no ads/Spotlight, trade = plain links (Binance/Bybit/OKX), no wallet swap. Stablecoins, tokenized gold and flat treasury tokens are hidden. Watchlists are per tab (crypto lists hold coins only, stock lists stocks only). Coins not on Binance use Bybit, and the popup chart names its source.
- **News in simple Hebrew** (not word-for-word): titles + snippets via Gemini; in Hebrew mode an article opens through Google Translate (`<host-with-dashes>.translate.goog/...?_x_tr_sl=en&_x_tr_tl=iw`), with a second link to the English original.
- **Bias alerts** must explain exactly what moved (see §7 / item 17); no fixed one-liners.
- **Electric Floor Cost** is computed by us with Bitbo's published method and calibrated to their chart — not scraped.
- **Stocks page (2026-12-22):** the version with TradingView's price table; no Yahoo prices stored or shown there. Dates in the stock reports as `22.12.26`. Red heading = sortable. The screened-stocks report is part of the existing morning e-mail, not a separate one.
- **Charts of other sites:** he first asked for automatic screenshots of Finviz / TradingView. TradingView and StockCharts do not allow automated capture, so we embed TradingView's own widgets.
- **On-chain from BigQuery:** the user chose "option 2". Every chart built this way must say "נבנה על ידינו משאיבת נתונים אונליין" and link to the original page.

---

## 12. Pitfalls learned the hard way

1. **`//` comments in one-line code.** app.js and snapshot.js have many long single-line statements; a `//` comment inserted mid-line swallows the rest (twice this session it pushed a syntax error to production). Use `/* … */` inside lines.
2. **`node --check` must gate the commit.** In a shell chain, put `git add … && git commit … && git push` *after* `node --check … &&`, never on a separate line.
3. **CSS class collisions.** styles.css is long, and generic names already exist (`.tr-grid` is the treasuries chart; a new `.tr-grid` broke it; the track record now uses `.trk-grid`). grep the class name before adding one. Late blocks override earlier ones; the 900px layout rule was overridden by a later desktop rule until a new media block was added at the end.
4. **Plotly `responsive:true` inside a hidden overlay** froze the tab. Use a fixed width and `newPlot` for overlays.
5. **Delisted Binance pairs** (e.g. XMR, Feb 2024) still answer with old candles and an old `closeTime`. Filter on `closeTime` being within 2 days.
6. **Bybit `openInterest` counts both sides** when `singleOpenInterest` is present. Use the single side to compare with Binance/OKX.
7. **GitHub cron does not fire** for this repo, hence the self-renewing loop. Never leave the loop in a state where a failed pull stops pushes.
8. **The Claude in Chrome window cannot be resized** (it stays 1920px). Test phone layouts with an iframe (tools/README.md). JS output containing `& = ? % ;` may be blocked by the tool's filter: `replace(/[&=?%;]/g,' ')` before returning.
9. **The sandbox shell cannot reach most APIs** (proxy 403: CoinMetrics, Binance, …). Test API behaviour from the live page through Claude in Chrome, and engine logic with `tools/snapshot-smoketest.js`.
10. **WebFetch to some sites needs approval.** Reading them through the user's open Chrome tab works.
11. **The data loop keeps the env and permissions it started with** (~5.5 h). A new secret / env var / permission reaches it only after it restarts; a push touching `scripts/fetch_bubbles.py`, `fetch_data.py` or the workflow runs one cycle with the new settings right away. Cancelling the loop from here was refused by the safety classifier — don't.
12. **Secret names:** the user typed `GEMINI_API_KE`; the workflow reads both names. Check the exact name in Settings → Secrets before assuming a key is missing.
13. **Python patch scripts with JS inside:** triple-quoted strings that end next to a `'` break; use raw `r'''…'''` strings in a file (`/tmp/x.py`) and assert every replacement.
14. **Regex from asset names:** strip non-Latin characters first and require a minimum length, or an empty pattern matches every headline (币安人生 bug).
15. **CoinGecko free API** allows only a few calls a minute: everything goes through `getJSON` (TTL cache, 45 s back-off on 429). Do not add per-bubble CoinGecko calls.
16. **A cron here is a hint, not a promise.** On 2026-12-22 GitHub skipped both morning crons. Anything with a fixed hour must also be started from the data loop (`morning_kick.py`, `check_health.py`).
17. **A trial branch runs workflows too.** `update-data.yml` has no branch filter on `push`, so pushing a side branch started a data run on it. Harmless on 2026-12-22 (the loop itself works on `main`). Agents may be refused when deleting a branch (HTTP 403): `scan-trial` is still there, holds only trial copies and can be deleted by Moshe. To try a scanner change without touching the live site: push a side branch whose `stock-scan.yml` has no commit step, then `gh workflow run stock-scan.yml --ref <branch>` and read the log.
18. **`gh run view --log` lines start with job/step/time columns** — strip them (`sed 's/^[^\t]*\t[^\t]*\t[^ ]* //'`) before grepping for our own prints.
19. **Clear TradingView sizes come from Moshe's screenshots** (his browser is at 110% zoom): divide by 1.1 before comparing with CSS pixels.
20. **`python3` in the repo rewrites tracked `scripts/__pycache__/*.pyc`**: `git checkout -- scripts/__pycache__` before `git pull --rebase`, or the pull is refused.

---

## 13. Open tasks / backlog

| # | Task | Status / what is needed |
|---|---|---|
| 1 | **On-chain from Google BigQuery**: Entity-Adjusted Dormancy Flow and Realized Cap HODL Waves (Glassnode-style) | **Waiting for the user:** a GCP project + service account with *BigQuery Job User*, JSON key → GitHub secret `GCP_SA_KEY`, then he says "הוספתי". Next: check that `bigquery-public-data.crypto_bitcoin` is still updated (the Solana dataset stopped in March 2025), compute both metrics incrementally in Actions, note "נבנה על ידינו משאיבת נתונים אונליין (Google BigQuery)" with a Glassnode link, and add them to the dashboard |
| 2 | Telegram alerts (computer off) | Needs the user's bot token + chat id as secrets. Binance fapi is blocked from Actions, so server-side alerts would use data-api.binance.vision (spot), CoinMetrics, and the site's data files |
| 3 | ETF daily flows | Needs a free SoSoValue (or similar) API key from the user |
| 4 | Dark mode | From the LIB plan; not started |
| 5 | M2 seeds CN/JP/UK | Refresh `data/m2_{cn,jp,gb}_seed.json` from TradingView ECONOMICS:CNM2/JPM2/GBM2 every few months (TradingView MCP `mcp-tv-get-economic-data`) |
| 6 | Snapshot track record | The technical part shows no edge. Possible next steps (ask first): re-weight toward signals that do have an edge, add Wyckoff and derivatives to the back-test when enough history is logged, show the edge next to each verdict |
| 7 | Bitbo charts without an exact page | 64 charts have no exact Bitbo page (decision pending since v2; low priority) |
| 8 | Economic calendar | The user declined it for now |
| 9 | Bubbles: on-device check on a phone | Built a fast path (instant snapshot, lighter drawing); not verified on a real phone yet — ask Moshe how it feels |
| 10 | Bubbles: stock 1H/4H for ranks 201–1000 | Only the top 200 have intraday data (Yahoo call budget). Extend if he asks |
| 12 | Risk model next phases | FRED macro (§14 item 23) and cycles (item 24) done. Next: on-chain extras (5) → tools (7) |
| 13 | **⚠ פתוח (משה ביקש לסגור): מחיקת מיילי התראות מעל 50 (issues)** | **מחכה למשה:** ליצור fine-grained token (רק btc-charts, Issues: Read and write) ולשמור כסוד `ISSUES_ADMIN_TOKEN`, ואז לומר "הוספתי". אחרי ההרצה הבאה של alerts-daily לבדוק בלוג "deleted issue" בלי errors; אם deleteIssue נכשל על הרשאה — להוסיף הרשאת Administration. עד אז: הדפים באתר נמחקים מעל 50, ה-issues מצטברים (לא שובר כלום) |
| 11 | Bubbles: Banter's "Research"/"Alpha" news tabs, wallet swap, Spotlight | Intentionally not built |
| 14 | Stocks: relative strength per industry, or a live sort during the session | Ideas only. The sort uses the last close; a live one needs a licensed feed |
| 15 | Stocks: send the screened report even when the Google sheet cannot be read | Today both parts wait for the sheet (§15.3). Small change in `morning-sheet.yml` / `sheet_fetch.report`; ask Moshe |
| 16 | `data/stocks.json` (bubbles page, since 2026-12-01) publishes stock prices from Nasdaq / Yahoo | Same licensing question as the one Moshe decided for `stocks.html`. Raise it with him; do not change alone |
| 17 | ✅ Fixed 2026-12-22: the bubbles page showed 149 stocks instead of ~1,000 (since 17.12) | The Nasdaq screener stopped answering GitHub. `fetch_bubbles.stock_list()` now asks Yahoo's screener first (yfinance, installed on first use), then Nasdaq, then the previous list, then the fixed list. `check_health.py` opens an issue when fewer than 800 stocks are shown. **Left open:** company descriptions also come from api.nasdaq.com, so stocks that joined the list after 17.12 have no "About" text; stocks not in `data/stocks-meta.json` have no industry / country |
| 18 | ✅ stocks.html additions, live 2026-12-22 (§15.5) | Approved on condition that nothing existing changes. **Finding (look-back 23.6–18.12.26, 126 sessions):** the watch list did not do better than stocks that failed the tests: 91 of 575 finished entries reached 3R before the stop (16%) against 416 of 2,121 (20%); only 7 stocks passed everything. Limits: today's market caps, delisted stocks missing, no old earnings dates, no trailing stop. **Next, only if he asks:** find which tests really help before changing the screen |

---

## 14. Session timeline (2026-11-30 → 2026-12-01)

1. Site built (v1 → v2 Plotly, Bitbo-style index).
2. Bitbo Group 1 (+26 charts) and a full Bitbo audit (formulas, fits, CoinMetrics prices).
3. Data loop instead of cron.
4. Look Into Bitcoin set: style switch, LIB links, new charts.
5. Glassnode set (exchange balance, thermocap) and dashboard cards; hover preview in the sidebar.
6. Research → **snapshot page and dashboard**.
7. Collapsible panel; style switch moved into charts; sidebar fold; load speed (boot.js prefetch, history trim).
8. Data-loop freeze fixed.
9. Main view: netflow, stablecoins, Coinbase Premium, leverage (all expanded with explanations); full charts for Coinbase Premium and leverage.
10. Snapshot hover popups and double-click full view.
11. Site audit: Lightning removed, M2 note, phone layout, ETH everywhere on the main view, Wyckoff, levels map, track record, calculator, alerts.
12. Ticker: indices and metals.
13. Header alert bell with log, delete and limits; cycle alerts.
14. XMR (delisted) fix; treasuries CSS clash fix; this handoff.
15. Electric Floor Cost (2026-12-01): chart `efloor` in mining (`#c-efloor`), dashboard card `data-card="efloor"` (main row), bell alert item `efloor` (price below / back above the power cost). Computed by us in app.js (`EF_ANCHORS`, `efEff`, `efSubsidy`, `efloor()`): 7-day avg difficulty × 2^32 × J/TH × 24 × $/kWh ÷ (86400·1e12·1000·subsidy); $0.05/kWh, bands $0.02/$0.15, fleet J/TH anchors calibrated to Bitbo's published series (latest day pinned 21.55 J/TH). Texts in texts-btc-4.js. We do NOT scrape Bitbo; only the method and calibration. Value matched Bitbo within ~1–2% on 2026-12-01.
16. Bubbles page (2026-12-01): `bubbles.html` + `assets/bubbles.js` + `assets/bubbles.css` (own files, no app.js). Built after studying banterbubbles.com; we do NOT use their servers (private API, embedding blocked) — same public sources instead.
    - Crypto: CoinGecko from the browser (markets with 1h/24h/7d/30d/1y, categories, trending, search, /coins/{id}, tickers, market_chart) + Binance (WebSocket `!miniTicker@arr` for live prices, `/ticker?windowSize=` for 1m/5m/15m/4h, klines for the popup chart). CG % are rebased on the live Binance price. Stablecoins, tokenized gold and flat treasury tokens are hidden (`flat()`).
    - Stocks + news: `scripts/fetch_bubbles.py`, called at the end of fetch_data.py main() every cycle → `data/stocks.json` (Nasdaq screener top 200 + Yahoo chart per stock, 1H/1D/1W/1M/1Y + NASDAQ/S&P/Dow), `data/stocks-hist.json` (5-min today + 1y daily, popup chart), `data/news.json` (RSS headlines: CoinDesk, Cointelegraph, Decrypt, The Block, Bitcoin Magazine, CryptoSlate, CNBC, MarketWatch, Yahoo Finance, Investing.com). Stock logos: financialmodelingprep image URL.
    - Features: crypto/stocks, views 1H–1Y + custom views (＋: 1m…1y × performance/price/market cap/volume), ranks 1–1200 (stocks 1–200), ecosystems/narratives (CG category ids in ECOS/NARR) + "compare all", sectors for stocks, watchlists (create/rename/delete/star), newsroom (crypto/stocks/all/mine with related-asset chips), news ticker, list view (sortable, 7-day sparkline, trade links), trending (CG trending + top movers), pop tool, refresh, settings (language, currency USD/EUR/ILS/GBP, ticker, Binance ring, logos, hidden tokens, reset), help. Popup: tiles 1H/4H/1D/1W/1M/1Y, stats, trade links, our-site links, tabs Chart (own SVG / TradingView widget) · News · Markets · Similar · About. URL `?coin=<cg id>` / `?stock=SYM` / `?mode=stocks`.
    - CoinGecko free limit: calls cached (`getJSON` TTL) and 429 backs off 45 s; do not add per-bubble CG calls.
17. Bias alerts rewritten (2026-12-01, user found "היה נוטה לשורי / מה זה אומר" unclear): title "עבר מ-X ל-Y", body with price/score/confidence, explanation (`biasExplain` in snapshot.js) = score vs thresholds, which signals flipped (from `alerts-sig-v1`), signal balance, support/resistance with distance, a practical meaning per kind of move. Bell label is now "הסבר:" and keeps line breaks.
18. Bubbles round 2 (2026-12-01 evening, user requests):
    - Layout: bubbles fill the whole area (area ≈ 80%, radius ∝ value^0.31, almost no centre pull, slow per-bubble drift) like banterbubbles.
    - Bybit = second source for coins without a Binance USDT pair (live price poll 10 s, minute windows from klines, popup chart); the chart tab shows "מקור הגרף" (Binance / Bybit / CoinGecko / Yahoo Finance / TradingView).
    - Stocks: ranks 1–1000 (`fetch_bubbles.py`: top 200 full with 5-day 5-min bars → 1H/4H/1D; 201–1000 price+1D from the Nasdaq screener, 1W/1M/1Y from `data/stocks-daily.json` refreshed ~daily, 110 per cycle), industries filter + compare, company profiles `data/stocks-profile.json` (Nasdaq, 25 per cycle, monthly), history split `stocks-hist-0/1/2.json` by rank. Bonds/preferred/warrants/units skipped.
    - Currency picker page (19 currencies, flagcdn flags, BTC/ETH/SOL), rates from CoinGecko USDC price.
    - Watchlists belong to a tab (`kind` 'c'/'s', a Favourites per tab); creating a list opens an asset picker (stocks: all 1000 largest first; crypto: top 250 + CoinGecko search).
    - Phones: last data per mode/range saved in localStorage `bub-snap-<mode>-r<range>` and drawn instantly; exchange lists load in the background; lighter shadows / 2 collision passes on touch screens.
    - News in Hebrew: `add_hebrew()` in fetch_bubbles.py, cache `data/news-he.json`, fields th/xh shown when the page is Hebrew. GitHub Models answered only "OK" (HTTP 200) for this account, so it does not work; WORKING via Google Gemini since 2026-12-01 22:20: the user saved the secret as `GEMINI_API_KE` (typo); the workflow reads `secrets.GEMINI_API_KEY || secrets.GEMINI_API_KE`, key sent in the `x-goog-api-key` header (new `AQ.` key format). Busy model (503) → retries, then gemini-flash-lite-latest / gemini-2.5-flash. Up to 200 headlines per cycle. The long data loop picks up new env/permissions only when it restarts (every ~5.5 h); a push to fetch_bubbles.py starts a one-cycle run with the new settings.
19. News links in Hebrew mode open the article through Google Translate (plus "המקור באנגלית"); related-coin chips no longer match non-Latin names (2026-12-01 22:45).
20. Trending rebuilt to match the original (2026-12-01 23:00): Banter's Trending is a fixed set of ~100 "attention" coins from every rank that stays the same when the timeframe changes; ours = `data/trending.json` (see §4). Tooltip says why a coin is trending.
21. Full comparison with banterbubbles.com (2026-12-01 23:15) and fixes:
    - Look: pure black background; bubble = black inside, neon ring (green rgb 57,255,106 / red rgb 255,64,64) with inner + outer glow, same brightness for every bubble; labels weight 500 ("Helvetica Neue"/Arial); logo 0.5r at −0.44r, symbol at +0.07r, value at +0.47r; hover = thick white ring, no tooltip (as the original). UI font Plus Jakarta Sans (their font), ticker Space Grotesk; header 60 px with larger controls.
    - Settings: language and hidden tokens are sub-pages like the original (flags; searchable list with ⊕/⊖); a "Disclaimer & sources" row opens help. Only Hebrew + English (the original has 14 languages).
    - News chips: name, symbol, price, change and a 7-day sparkline, like the original's token cards.
    - Intentionally different (no account / no ads / no brand copy): no Account, Spotlight, gift, BTCC/WEEX ads, wallet swap, "Report an issue", Research/Alpha news tabs, "banter bubbles" watermark; our nav links (Bitcoin / Snapshot / Altcoins) stay in the header.
22. Risk model (2026-12-02), inspired by Into The Cryptoverse (ITC). Our own formula; ITC's is not public and not copied. Every box is labelled "מודל שלנו בהשראת ITC".
    - **Files:** `scripts/risk_model.py` (called from fetch_data.py before bubbles, in try). Outputs `data/risk_price.json`, `risk_onchain.json`, `risk_sum.json`, `risk_stbr.json` (`{"series":[[t,v]]}`) and `data/risk_meta.json` (current, hist, fit, env, stats_sum/stats_price, components, bands, future, table, table_failed, last_price/last_t).
    - **Formula:** log regression log10(price) vs log10(days since 2009-01-03). Diminishing-returns envelopes = lines in log-time through each completed halving epoch's max and min residual. Price risk = 0.65·position between envelopes + 0.35·expanding percentile of ln(P/SMA200). On-chain risk = mean of envelope-normalised ln(MVRV) and ln(mcap/thermocap) (CoinMetrics). Summary = mean of the two. STBR = P/SMA140 (20 weeks). Other assets: 0.5·position in rolling 4-year log range + 0.5·percentile of ln(P/SMA200); confidence = min(9, int(years·0.6)+1), BTC = 9. History: crypto CoinMetrics → data-api.binance.vision; indices/metals/stocks from the existing data files.
    - **Charts (category 'risk', first in CAT_ORDER):** `risk` (summary), `riskprice`, `riskonchain`, `riskbands` (days per 0.1 band + median return after 30/90/365 d, share up, 10th percentile), `logreg` (fair / bands / 52-week projection), `stbr` (custom box: ratio, zone, meaning, what next), `risktable` (28 assets grouped crypto/index/metal/stock; pill, arrow, 1M/3M, sparkline, confidence, years). Each chart has a live "what it says now" box (`nowBox`) built from risk_meta + band meaning (`BAND_MEAN`).
    - **Dashboard card** `risk` (index.html, before efloor), state.riskNow. **Bell alert** `riskAlert` in snapshot.js: fires when the summary changes 0.1 band, with explanation + link `index.html#c-risk`.
    - **Texts:** texts-btc-4.js E() entries he/en for all 7 charts (what it is, how to read, what it says live, how to use, limits).
    - **Values at build (2026-12-02):** summary 0.11, price 0.07, on-chain 0.16, STBR 0.81; band 0.1–0.2 historically: +118% median after a year, up in 100% of cases.
    - **Also:** trending fetch retries per page (8/25/45 s); bubbles status moved from `meta.sources` to `meta.bubbles` so the site status line no longer shows bubbles_* failures.
    - **Next approved phases (in order):** item 6 macro from FRED → items 4 (cycles/ROI), 5 (on-chain extras), 7 (tools: DCA by risk, exit planner, portfolio tester). Each needs he/en explanations + live conclusion box.
    - **Live (2026-12-02 later):** risk values now follow the live BTC price. `risk_model.live_params` writes `risk_meta.live` (t_base, sum199/sum139 of the last complete daily closes, 201 quantiles of ln(P/SMA200), realised price from MVRV, thermocap factor, fit a/b, env/env_mv/env_mt). `app.js` riskCalc/`window.__riskLive(price)` (called from applyLiveToData) recomputes current values, the last point of risk_* series and the BTC table row; boxes repaint every ≥5 s through `.rk-wrap/.rk-host` elements' `__rk`. `live_calc` in Python is the mirror (printed as "live check" each run). Workflow push-paths now include risk_model.py.
23. Macro from FRED (2026-12-02), ITC-style macro page (approved phase "item 6").
    - **Data:** 19 series added to `FRED` in fetch_data.py as `data/mx_*.json`: UNRATE, SAHMREALTIME, PAYEMS, ICSA, CPILFESL, PCEPILFE, T10Y2Y, T10Y3M, RRPONTSYD, NFCI, BAMLH0A0HYM2 (FRED gives only ~3 years), DFII10, GFDEGDQ188S, GDPC1, UMCSENT, CSUSHPINSA, HOUST, TOTALSL, USREC (recession shading). Every 2 h; a missing file bypasses the 2-hour stamp. Keys in boot.js KEYS.
    - **Charts (category macro, board first):** `macroboard` + 18 `mx*` charts (`mxunrate, mxsahm, mxpayems, mxclaims, mxcorecpi, mxcorepce, mxt10y2y, mxt10y3m, mxreal10, mxrrp, mxnfci, mxhy, mxgdp, mxdebt, mxumich, mxhouse, mxhoust, mxcredit`). Config array `MX` in app.js (window.__MX): key, FRED id, freq, transform (yoy / mchg / scale), zones [upper, colour, label he/en, meaning he/en], `sig(v, c3, c12, s, avg3)` → [−1/0/+1, why he, why en], `next` (what to watch). Chart = indicator + BTC (log, right) + recession rects + zone lines. Box (`mBox`) = latest value + date, 3M/1Y change and trend, zone meaning, signal for bitcoin with reason, what to watch, source.
    - **Board:** score = supportive − weighing; ≥+3 tailwind, ≤−3 headwind, else mixed; rows grouped (jobs/inflation/rates/liquidity/growth/housing), click → chart. Dashboard card `macro` (cMacro) uses `window.__macroScore()`; card link → macroboard.
    - **Texts:** texts-btc-4.js `MXE()` entries (he/en: what, how to read, why it matters for bitcoin, limits + live-box note).
    - **Watch list + release calendar (2026-12-02):** each MX config has `rel` (agency, report name, rule: ff first Friday / lf last Friday / lt last Tuesday / d day N / bd business day / thu / wed / q30 / q85, lag) and optional `hot()` (= especially good). `nextRel`/`relTxt` estimate the next report date from the last observation (~ = estimate; "late" when past due). The board box lists every weighing (▼) or especially good (★) indicator with why, what to watch and the next report; the table has a "next update" column; each indicator box and row tooltip shows 🗓 next report.
    - **At build:** score +4 (8 supportive, 4 weighing): core PCE 3.26%, real yield 2.78%, HY spread widened 2.63→3.60%, sentiment 48 falling.
24. Cycles category (2026-12-02), approved phase "item 4". New category `cycles` (CAT_ORDER right after risk; i18n CATS.cycles). Block in app.js before `ov('halvingprog'`, helper `withBox(id, build, boxFn)` (box `.rk-wrap` repaints with the live price) and `cyBox`.
    - `roibottom`: multiple of each bear low (lowest close ±60 days of 2011-11-18, 2015-01-14, 2018-12-15, 2022-11-21) by days since the low; box = today's day / multiple / drawdown from this cycle's peak, past cycles' peak day + next-low day, conclusion vs those windows.
    - `cycleyears`: calendar-year returns coloured by 4-year type ((y-2012) mod 4: halving / peak / bear / recovery), Y cut at 400% with real value labels; box = this year's type, same-type history + median, next year's type and history.
    - `dayssince`: two panels: price with red background wherever price was ≥30% below its 365-day high, and below it the distance from the 365-day high (%) with the -30% line; the counter (days since a 30% fall) is a hidden trace. Box has a visual bar (0% → -30% mark → -80%), days inside the red zone, exit price.
    - `totalcap`: total crypto cap = BTC cap / dominance (domSeries, since 2015-08) vs log10(cap)~log10(days since genesis) fit with ±1/±2 SD bands; box = SD from trend, zone, trend in a year.
    - `corrtable`: Pearson correlation of daily log returns, BTC vs spx, ndx, gold, dxy, tnx, oil, vix, eth_cap over 30/90/365 days + 90-day value 3 months ago, and beta (BTC % move per 1% of the asset, 90 days). Wording always says "moves with / opposite to bitcoin". Box: the question it answers, groups (with / opposite / unrelated), recent changes, practical meaning. Horizontal bar chart (90d bars, 30d diamonds, 1y rings; margin must be top-level `margin` in the figure spec, the adapter ignores layout.margin). Table + legend + row tooltips.
    - Texts: texts-btc-4.js `CYE()` entries.
    - **Asset switch (BTC / ETH / SOL)** on roibottom, cycleyears, dayssince, corrtable (not totalcap: `{ noAsset: true }`). Data: `data/px_eth.json`, `data/px_sol.json` written by risk_model.py (daily, CoinMetrics → Binance; boot KEYS). In app.js the cycles block uses `PA` (set by `useA()` from `state.cyAsset` / localStorage `btc-charts-cy-asset`) instead of `P`; `BTCP` = bitcoin. `swapN()` replaces ביטקוין/bitcoin with the chosen coin in box HTML, trace names and corr-chart annotations; titleOf() adds the coin name. Bottoms per asset in `BOT_D` (ETH 2015-10-21 / 2018-12-15 / 2022-06-18, SOL 2022-12-29); ETH/SOL get `altRoiBox` (no halving logic). Corr table for ETH/SOL adds a BTC row (key 'btc'). BTC follows the live price; ETH/SOL are daily data. Chips: `.cy-assets .cy-chip`, one document click handler (window.__cyChipsBound).
    - **`cycscen` (Cycle return scenarios)**, BTC only (`noAsset`). `btcScen()` computes, from the live price and on-chain data: peak window = next halving (+1458 days from 2024) + past halving→peak days; low window = past peak→low days; four next-peak models: (1) diminishing peak multiples × lowest close since the peak, (2) price-risk level at past peaks extrapolated (`risk_meta.live` bands), (3) log-regression fair value in the window, (4) on-chain: realised price now (`risk_meta.live.real_price`) × realised-price growth low→peak × MVRV at peaks (both extrapolated); consensus = median of model lows / highs. Low scenarios: drawdown pattern and realised price × MVRV at past lows. Chart: price since 2018 + fair value extended to 2030 + realised price + boxes for each model's range and the low zone. `after`: top-20 coins table from `data/cycle_alts.json` (risk_model.cycle_alts: CoinGecko rank from markets.json minus SKIP list; 2022-05..2023-06 low, peak after it, BTC multiple over the same window, drawdown, 365-day beta/corr; every 6 h) with live Binance prices (`ticker/price`, once a minute) and implied prices = price × (BTC target / BTC now)^beta (beta clipped 0.3–3) for the low and the consensus range.
    - **dayssince summary** (`withBox(..., { after: sinceTable })`): stats cards (entries, average stay, average bear-market stay 120+ days, average depth, average streak, current status) and a table of every stay in the red zone (gaps < 30 days merged): entered, left, days, deepest, the low, streak after, gain in the streak; row tooltips.
25. Projections upgrade (2026-12-02, ITC-style items 1–3).
    - **Live box on all 9 projection charts** (block before `return L;` in specs, helper `wrapBox(id, boxFn, plain)` that wraps the existing `s.build` with a `.rk-wrap` box; `.pj-plain` for the table chart). Each box: today's reading, the same reading at past tops (2013/2017/2021/2025) and lows (2015/2018/2022), conclusion. S2F boxes say plainly the model broke (share of days below the model since 2022). Cycle Repeat boxes read the projected low/top from `cycleFig(k)()` annotations and warn about diminishing returns.
    - **`modelboard`** (first chart of Projections): models = Bitbo LTPL, our power law (d.plFit), Rainbow HPR, log regression (risk_meta.live), S2F 463, Realized Price (floor). Uniform 0–1 score = percentile of today's log10(price/model) among weekly values since 2012; typical miss = median |log10(price/model)| since 2012 and since 2022 (stars ★★★ ≤35%, ★★ ≤70%); S2F flagged broken; consensus = median of models without S2F and the floor; value in a year. Horizontal bar chart of scores, table, legend, tooltips; rows open the model chart. Insight: price is at its lowest-ever ratio to most models (score ≈ 0) → the models likely overstate fair value as returns diminish.
26. Risk page: ETH / SOL / BNB + success criteria (2026-12-02).
    - Data: risk_model writes `risk_eth/sol/bnb.json` (generic risk), `px_bnb.json`, and `risk_meta.alts[SYM] = {current, years, hist, stats}`; boot KEYS updated.
    - One asset switch for Risk and Cycles: `state.cyAsset` / localStorage `btc-charts-cy-asset`, chips from the cycles block (`window.__cyChips`, `__cyA`, `__cyPx`, `__swapN`), BNB added there too (bottoms 2018-12-15, 2022-06-18). In the risk block `withNow` now picks `altFigs[id]` / `altBoxes[id]` for `risk`, `riskprice`, `riskbands`, `stbr` when the asset is not BTC; `riskonchain` and `logreg` show a BTC-only note. titleOf() adds the coin name for these ids. "Since 2010" in the history line is replaced with the coin's first year.
    - texts-btc-4.js `ADD()` appends to risk, riskprice, riskonchain, riskbands, stbr: "what it says, simply" + success criteria with the real numbers (below 0.2 → up a year later 100%; above 0.8 → down 91–98%; scores at past tops/lows; the 2025 top only reached 0.57) and when to suspect the model stopped working.
27. Clarity pass (2026-12-02, after user feedback).
    - Model board: "fair value today" defined (where the model's trend line passes today; not a forecast, not a peak); consensus explained as the median of the 4 reliable models; columns renamed; a word under each %; worked example above the table. Power-law box explains its "position in band" number (can be negative) vs the board's 0–1 score.
    - Risk level picker (ITC-style): chips on risk / riskprice / riskonchain (`state.rkLvl`, `lvlSplit` greys days outside the level, `lvlBox` = exact what-happened-next after 30/90/365 days for that level, computed from the daily series). Price legend says which risk measure colours it.
    - Risk bands redesigned: chips for horizon (30/90/365, `state.rbH`) and measure (summary/price, `state.rbM`); bars = median return per band with "+X% / up in Y%" labels, today's band framed, grey line = time in band; table under the chart (`afterFns.riskbands`, all horizons + bad case). Works for ETH/SOL/BNB too.
    - **All indicators** (2026-12-02): texts-btc-4.js `PU` map (+ templates for the X/BTC charts, the ETFs and the macro charts) prepends "המטרה" / "מה רואים בגרף" to every remaining chart (173), and texts-alts.js `PA` does the same for the 10 altcoin-page explanations (TXA). A node check confirms no explanation is missing them.
    - texts-btc-4.js `PRE()` prepends "המטרה" (purpose) and "מה רואים בגרף" (what you see) to every Risk, Cycles and Projections explanation; the three risk measures also get "ההבדל בין 3 מדדי הסיכון".
28. Projections items 5–6 (2026-12-02).
    - Cycle repeat (`cycleFig`): an adjusted projection (purple dashed) shrinks each old-cycle move in log terms by f = ln(current halving→top multiple) / ln(reference cycle's multiple) (`cycleFig.damp[k]`); annotations [4],[5] = adjusted low/top; the box shows both projections.
    - Rainbow × risk: `rbRisk()` (cached) gives, per Rainbow band, % of time, the median summary-risk score on those days, the median price change a year later and share up; table in the Rainbow box + verdict whether the band and today's risk agree (|diff| < 0.2), preferring the risk model when they don't.
29. Risk bands + cycle repeat readability (2026-12-02, user feedback).
    - `riskbands` chart: rotated axis titles overlapped the tick labels (the plotly adapter's "lib" style forces margins), so the axes have no titles; instead `%` tick suffixes on both axes and two corner annotations ("left axis: median return…", "right axis: share of all days"). Bar labels read "סיכוי עלייה: N%" (the old "עלה ב-N%" broke under bidi in SVG).
    - `bandsTable`: every header has ⓘ with a hover/tap tooltip (`window.__rowTips` now binds `tr/th/.rk-info[data-tip]`; elements without `data-go` toggle on click); a yellow worked example of today's row above the table; sub-labels "סיכוי עלייה N%".
    - `histLine()` (risk boxes) rewritten as three plain bullets (90 days, a year, bad case) in `.rk-histbox`.
    - `cycleFig` annotations: white boxed labels with arrows, explicit names (actual top / original low+top / adjusted low+top), "today" marker, `$,.0f` axis.
    - Lesson: on this site don't rely on Plotly axis titles for important units; use tick suffixes + corner annotations.
30. On-chain item 5 (2026-12-02): `scripts/fetch_onchain.py`, called from `fetch_data.main` before the risk model.
    - Source: BGeometrics free API https://bitcoin-data.com/v1/ (no key; ~10 req/hour, 15/day; free history = last 4 years only). Endpoints used: `profit-loss` (ratio r = supply in profit / supply in loss → % in profit = r/(1+r)), `cdd`, `hodl-waves-supply`. `realized-cap-hodl-waves` is NOT used: on the free plan it returns the same shares as the supply waves (verified 1461/1461 days).
    - Budget: runs only when yesterday's day is missing; ≤3 tries a day, ≥3h apart; 3 requests per try with `?startday=<last stored day>`; state in `meta.sources.oc_bg`. File `data/oc_bg.json` is columnar (`t, sp, cdd, hw[13 bands], bands`) and keeps every day ever stored, so history grows past 4 years.
    - Charts (cycles-block scope, `withBox(..., {noAsset:true})`, category onchain, loaded lazily via `window.__ocBgP`): `supplyprofit`, `cddoc`, `rhodl` (our "hot money vs holders" = (<1d + 1d–1w supply share) / 1y–2y share, compared by percentile within the data range — inspired by RHODL, not the real realized-cap formula), `hodlwaves` (6 grouped bands, stacked). Texts in texts-btc-4.js (`OCE` + `PRE`) with success criteria checked against the data (supply in profit ~54% Dec 2022, >95% Mar 2024 / Dec 2024 / Jul 2025; holder share peak ~71% Dec 2023, low ~58% Nov 2025).
    - Removed "HODL Waves" from `UNAVAILABLE.onchain`. Next easy adds from the same free source: `sopr`, `sth-realized-price`, `lth-realized-price` (+2 requests/day keeps us under 15).
31. On-chain asset switch + chain activity + data health (2026-12-02..07).
    - Every on-chain chart has BTC/ETH/SOL/BNB chips (cycles-block scope, `L.filter(cat==='onchain')` wraps `s.build`). ETH versions (`OCA`) of realized, rcap, mvrv, mvrvz, nupl, mvrvbands, ntx, addresses, costtx from CoinMetrics community (`eth_mvrv/eth_aa/eth_tx/eth_fee/eth_sply` in `CM_CAPS`); realized price = price / MVRV. SOL/BNB: no free MVRV/address source (CoinMetrics community has none; its BNB stops in 2019) → a note with links to the charts available for that coin.
    - New charts for all four: `chaintvl`, `chainfees`, `chaindex`, `chainstables` from DefiLlama (`scripts/fetch_chains.py` → `data/oc_chains.json`, every 6 h). BTC has no stablecoins on its own chain → message instead of a chart.
    - **Bug + lesson (2026-12-07):** the wrapper first called `orig(box)` without the `(lg, d)` arguments, so every `chart()`/`metric()` on-chain chart (mvrvz, rcap, thermocap, nvts, addresses, txvol, avgtx, costtx, blocksize, metcalfe, tradevol, deltatop) showed "data not available yet" for days. Any wrapper of `s.build` must forward ALL arguments: `(box, ...rest) => orig(box, ...rest)`.
    - Data health: `scripts/check_health.py` runs after every fetch cycle → `data/health.json` (fetch age + newest-point age against each series' own rhythm) and, since 2026-12-22, one issue (= e-mail) at most once a week, only for a serious lasting problem (`serious()`: the loop or the price stuck 6 h, bubbles list 24 h, 20+ sources 24 h). `alert.since` = since when each source is stuck (unix). The chart page shows "✓ מתעדכן: …" / "⚠ באיחור" under the title (`freshText`, `FRESH_ID`, `FRESH_ETH`, `FRESH_CAT`) and a red line when the loop has not run for > 1 h.
    - Site check: `scripts/site_check.py` + `.github/workflows/site-check.yml` (on every push to assets/index.html and twice a day) render every chart for BTC/ETH/SOL/BNB in Playwright and open an issue when a chart shows no data, draws nothing or throws. Skips browser-side live exchange feeds and input-only calculators (`SKIP`).
32. SOPR (`sopr`: SOPR + STH-SOPR 7-day averages) and STH/LTH realized price (`sthrp`) from BGeometrics (`fetch_onchain.py` now fetches per-column with its own startday; new columns get full history at once). Removed from `UNAVAILABLE` (only Reserve Risk left).
33. Tools (ITC item 7) in the calc category: `riskdca` (buy multipliers per risk band, optional selling above 0.8, backtest vs plain DCA, "what to buy today"; honest look-ahead-bias note) and `exitplan` (sell ladder at risk 0.6–0.95; price per level found by bisection on the live `riskCalc`). Defined in the risk block (needs `riskCalc`).
34. **Live "what it says now" box on every chart (IN PROGRESS, 2026-12-07)** — Moshe's standing requirement: under/above EVERY indicator, a live box with: value now + change, zone and where it sits in history, what it means for a trader, what to watch, what to expect short / medium / long term.
    - Audit before this work: 208 charts, only 52 had a live box (risk, cycles, projections, macro board, new on-chain). 156 had only static texts.
    - Built: `assets/live.js` (`window.LiveBox.html(id, cat, info, box)`), loaded before app.js. app.js: `chart()` records `state.__liveInfo` (named non-price lines + levels); `showChart` inserts `.cp-live` above the chart frame and repaints at 0 / 1.5 / 4 / 8 s and every 15 s (skipped when the chart already has `.rk-now/.mx-box/.cy-box`). Plotly charts: the series is picked from `box.data` (`fromPlotly`, scoring by chart title words / `CFG.n` regex, skipping price-like traces). `window.__liveCtx()` exposes d, at, live price, TX.
    - Archetypes in live.js: `osc`/`val` (zones per indicator in `CFG`), `ma` (price / line), `act` (activity trend), `rel` (other market; `inv` flips tailwind/headwind; pricedbtc = asset priced in BTC → inv), `px` (price-based pages), `none` (calculators, liqheat). "What to expect" = what BTC did 30/90/365 days after readings in the same zone (median + % up), computed from the site's data on each visit.
    - Leverage page: own box from `Snap.levData` (exported in snapshot.js) cached 5 min.
    - Verified locally: 198/208 charts have a box (missing: funding/treasuries need live exchange data or are tables; calculators intentionally none). A dump showed wrong series on ma4y/mult90/roi1y/cbprem → fixed via `n` regex/val; re-check after deploy.
    - **NEXT (continue here):** (1) run /tmp-style dump again (open every #c-id, read `.cp-live .rk-v` + `LiveBox.last.series`) and fix any chart whose value is not the indicator (check: heat200, macdw value scale, bbw zones, any `rel` with odd numbers); (2) check ETH/SOL/BNB asset views on risk/cycles/onchain still show their own boxes; (3) run scripts/site_check.py; (4) push (bump live.js/app.js versions) and confirm on the live site; (5) tell Moshe in Hebrew with 2-3 examples.
35. **Video digests (2026-12-07):** `scripts/video_digest.py` + `.github/workflows/video-digest.yml`, every 2 h, channels Benjamin Cowen (UCRvqjQPSeaWn-uEx-w0XOIg) and Crypto Crew University (UC7ndkZ4vViKiM7kVEgdrlZQ). Gemini (secret GEMINI_API_KEY; model auto-picked from ListModels, flash first) watches the YouTube link; frames = YouTube's published maxres1-3 + cover from i.ytimg.com, cropped to the chart via Gemini `chart_boxes`; ~8 A4 pages (Moshe asked 8, not 4); Shorts skipped; output videos/<id>.html + videos/index.html; GitHub issue per video (email). YouTube blocks downloading from servers — do not try yt-dlp/transcript bypasses (refused as unauthorized). **Pending:** a dispatch for `oGzMA9J2Qr0 uz8l90xhVjc` (8 pages + cropped charts) was queued during a GitHub Actions stall at ~19:12 UTC; check it ran, open both pages, check the crops, and send Moshe the links/PDF.
36. **Moshe's task list for the next session (given 2026-12-07 21:49, "with the quota renewal") — do in this order:**
    a. Summarise the video https://www.youtube.com/watch?v=kK70xumyswk (dispatch video-digest with `kK70xumyswk`), with a picture for EVERY topic of the video. YouTube gives only 3 in-video frames, so: ask Gemini for timestamps per topic and check whether YouTube's storyboard/frames can be fetched legitimately; if not, say so and use the 3 cropped frames + cover.
    b. Summarise the last 20 long videos of Benjamin Cowen (RSS gives the last 15; for older ones use YouTube Data API? needs a key — otherwise list from the channel's RSS + ask Moshe). Run them through the digest workflow in batches (Gemini free-tier rate limits).
    c. From those videos, list every indicator Cowen uses; detailed report (Hebrew): which exist on the site and which don't; build the missing ones (free live data, no dependencies, same standards: texts, live box, asset switch where relevant).
    d. Using his indicators + the site's "תמונת מצב" (snapshot.html / dashboard snapshot row), produce an updated "תמונות מצב" on the site.
    e. Site UI: a visible button/link to the video summaries page (nav, next to בועות/אלטקוינים) and a notification in the site's bell (🔔, top bar) when a new summary appears (read videos/state.json `done`, newest first, unread count in localStorage). Moshe must not be involved in requesting summaries (already automatic every 2 h via RSS).
    f. Keep only the 30 newest summaries: when a new one is added, delete the oldest page + images and drop it from state.done/index.
    g. Alerts: after adding the indicators, review the alert engine (bell/alerts on the site, Snap alertsFromLev/alertsFromCbp etc.) and propose updated criteria + ideas (Moshe asked for proposals; a first list was given in chat on 2026-12-07).
    h. Still open from 34: finish the live-box check (all charts, ETH/SOL/BNB), confirm on the live site; and 35: confirm the 8-page + cropped-chart re-run of oGzMA9J2Qr0 and uz8l90xhVjc (run 47903065729) and send Moshe the links.
    **Progress 2026-12-08 (night run):** a done (12 topics, each with a cropped frame or a labelled screenshot of the matching chart on our site; duplicates shown once). e and f done (nav link `navVideos`, bell item `videos` via `checkVideos()` in snapshot.js, `prune()` keeps 30). b dispatched as `--latest 20 UCRvqjQPSeaWn-uEx-w0XOIg` (run 47960807243). c started: `fetch_onchain.py` now also stores `term` (terminal price), `inv` (investor price), `tmm` (True Market Mean) in oc_bg.json; new on-chain chart `floors` (app.js, withBox; texts in texts-btc-4.js) = BTC price vs balanced (= realized − terminal/21), realized, investor, True Market Mean, terminal, with a live box (zone + levels + conclusion). Later the same night: new cycles charts `quarters` (quarterly returns by cycle year, midterm view; table inside the box) and `capvol` (7-day exchange volume ÷ 1-year median from trade_volume, from 2019 because blockchain.com's series changes method before 2018). Report page `videos/cowen-indicators.html` (generated by a one-off script; edit the HTML directly) lists 27 indicators: 18 on the site, 3 built (floors, capvol, quarters), 2 partial (fees risk, ETF flows), 4 missing (social risk, whale activity, market breadth, realized loss — no free source except breadth, which waits for Moshe). d done: snapshot.js weekly verdict gained sigRiskSum (risk_sum.json), sigFloors (oc_bg + CoinMetrics realized), sigCapVol (trade_volume) — BTC only; snapshot.js v100. Video digest fixes: the screenshot server's port is now released after each video (the 01:14 run lost site charts for 10 videos), each Gemini result is cached in videos/data/ID.json (`--reshoot ID...` re-renders without a new Gemini call), find_recent retries Google-search listing on 429, re-runs don't email again. The 10 videos were re-dispatched (run 47967513697). Still to do: the 9 older Cowen videos (RSS only gives 11 long ones; dispatch `--latest 20 UCRvqjQPSeaWn-uEx-w0XOIg` again), kK70xumyswk still has title/channel 'kK70xumyswk'/'YouTube' in state.json (re-run it), g (alerts) waits for Moshe's choice.
    **2026-12-08 06:00–06:30 (Israel):** run 47967513697 was very slow (~1.5 h for 7 videos); cancelled it, its Publish step pushed 7 summaries WITH site charts (QJqi3K_V_Os, HqfuQ7TZhDM, No0vAtraNq0, 7Y5evXvChrM, RXdyoj1V_mA, BJFIUuAHshU, wts_fE_rfDU; JSON cached in videos/data/). Dispatched run 47984786406 for 2dQr6DTwdho 5q_YyGSPpf8 ZOhxuPP4Hk0 kK70xumyswk. NEXT: when it finishes, dispatch `--latest 20 UCRvqjQPSeaWn-uEx-w0XOIg` for the 9 older videos, then send Moshe the links.
    New (Moshe's request 06:14): a "לסכם סרטון אחר" field on /videos/ (render_index in video_digest.py). It opens github.com/.../issues/new with title "סכם סרטון" and the link as body; video-digest.yml has an `issues: opened` trigger, runs only when the author is the repo owner and the title starts with "סכם סרטון", extracts ids with `video_digest.py --ids-from-text` (env ISSUE_TEXT), summarises, comments the link(s) on the issue and closes it. Not yet tested end to end with a real issue.
    **07:04 Israel:** run 47984786406 failed: Gemini free daily quota exhausted (HTTP 429 on every model). The quota resets at midnight Pacific = 10:00 Israel. A send_later (trig_01FBKQpbSCuoTyk44c9BaDna) fires 10:20 Israel to dispatch "2dQr6DTwdho 5q_YyGSPpf8 ZOhxuPP4Hk0 kK70xumyswk", then `--latest 20 UCRvqjQPSeaWn-uEx-w0XOIg`. Note: kK70xumyswk is NOT a Cowen video — oEmbed says channel "CryptoHyper", title "How Low Will Bitcoin Go? 4 Models Agree". Budget: the free tier allows only ~10 video summaries a day, so the 9 older videos may need a second day.
37. **Moshe 2026-12-08 08:31 — build autonomously (no questions):** (3) Realized Loss — check BGeometrics free API, else document SOPR as the proxy; (4) Market Breadth — % of top ~50 coins above their 200-day MA; (5) Fees Risk — fees on a 0–1 risk scale; (6) ETF flows — only from a free, permitted source (no scraping against terms; if a key is needed, Moshe creates it). Social risk (1) and whale activity (2) wait: Moshe will check them from his home computer (YouTube key etc.). Each: chart + live box + Hebrew/English texts + freshness keys + site check + snapshot where it fits; update cowen-indicators.html statuses.
    - (5) DONE 08:50: `feesrisk` (category risk, withBox in the cycles block of app.js): log10 of 30-day fees USD vs a log-log time trend fit since 2012, scaled 2nd–98th percentile to 0–1; price coloured by it + risk line. Texts in texts-btc-4.js. Report page updated.
    - (4) DONE 09:05: `breadth` (category indicators): fetch_data.py fetch_altseason_history now also writes data/breadth.json = [t, % of ~65 coins above own 200-day SMA, % above 50-day, n] from the same per-coin series (no extra requests; refetches when breadth.json is missing). Front end loads it like oc_bg (window.__brP). Texts in texts-btc-4.js.
    - (3)+(6) DONE 09:40: BGeometrics' free plan has /realized-loss, /etf-flow-btc, /etf-btc-total → fetch_onchain.py columns rl, etff, etft (PER_RUN = 9 requests per try, new columns first, rest on the next try 3 h later; 13 endpoints/day < 15). Charts `rloss` (onchain, withBox; BGeometrics gives losses as NEGATIVE numbers → magnitude) and `etfflow` (etf, withBox; 'ETF Flows' removed from UNAVAILABLE). Real data verified 10:00 (rl ×9.3, ETF −123k BTC/month, breadth 3%, fees risk 0.01). Video run 47997629118 finished: all 13 summaries present (kK70xumyswk now titled by oEmbed). 10:00 dispatched `--latest 20 UCRvqjQPSeaWn-uEx-w0XOIg` for the older ones (quota ~10/day). Run 48005067865 (--latest 20) summarised nothing: Gemini Google-search grounding answers 429 on every model, so find_recent cannot list videos older than the RSS (15 newest). YouTube's /videos page is not readable by WebFetch. Options for the 9 older Cowen videos: Moshe pastes links into the /videos/ request field, or a YouTube Data API key (Moshe creates it, home computer). Breadth now also has per-coin list (breadth.json 'coins'). Moshe 09:25: research page `videos/cowen-key-indicators.html` (generated by a one-off script; edit the HTML directly) — Cowen's most important indicators by horizon (long: on-chain risk, summary risk, realized/balanced, 4-year/midterm Q4, liquidity/Fed; medium: whale activity, capitulation volume, DXY 105–106, ETF flows, stablecoins, BTC/Gold ~10, dominance; short: weekly-close levels, Fear & Greed, macro dates) with Cowen's thresholds, current values and 'met' flags (5 of 12 met on 8.12). DECISION 11:07: Moshe settled for the last 15 uploads instead of 20 — all 11 long ones of them are summarised; the other 4 are Shorts (K5maYvK9XKY, 71R8qEDFxgU, pYsCzyWm0qs, SFkr4lFrZuk), skipped by design. No older videos to do; the 19:30 reminder (trig_01Gaj9DsikEWXhcuZXAds9bi) is obsolete — ignore it when it fires. 12:23: re-research done (no new summaries; oGzMA9J2Qr0 added risk-level buy steps 0.3/0.25/0.20); cowen-key-indicators.html now ends with the 7 proposed alerts mapped to Cowen's indicators — waiting for Moshe to choose. The generators of both report pages are in scripts/oneoff/ (run from the repo root). Bell (Moshe 09:35): checkVideos uses localStorage key btc-charts-videos-seen-v2; on the first visit the summaries added in the last 7 days (max 15) go into the bell log quietly (no pop-ups), sorted by time; new ones later use notify() as before. snapshot.js v101. 38. **Moshe 13:55 — two big tasks, DONE 14:50:** (A) snapshot.html: after the 3 timeframe boxes, `cowenHTML(res)` in snapshot.js draws "⭐ המדדים החשובים ביותר של בנג'מין כהן" (cowenBoard(D): 5 long + 7 medium bottom conditions + 2 short info rows, live from risk_onchain, risk_sum, CoinMetrics realized, oc_bg term/rl/etff, trade_volume, M2, DXY, stablecoins, gold, breadth, dominance, kw 200W, F&G; whale = no free source, not counted) and "מסקנות והשלכות: 4 שעות, יומי ושבועי" (cowenConclusions: Cowen's order — long decides, medium confirms, macro decides bull, short = risk management — joined with each timeframe's bias/levels). gather() also loads risk_onchain, gold, breadth (BTC). Anchors #cowen / #cowen-concl scroll after render. videos/cowen-key-indicators.html is now a redirect to snapshot.html#cowen; its button was removed from the videos index. (B) Alerts: AL_ITEMS regrouped with '#' heading rows (⭐ most important / off-chain macro & flows / on-chain & cycle / short-term derivatives / other); new items cwconf, cwrisk, cwfloor, cwcap, cwetf, cwdxy, cwgold, cwstable, cw200w, cwbreadth implemented in alertsCowen(res), called from alertsFromSnapshot (runs on the home page and snapshot page). snapshot.js v103, styles v119. Home dashboard also got a `breadth` card (index.html data-card=breadth after efloor; app.js breadthCard() called from updateCards, uses window.__br, click → #c-breadth; i18n cBreadth; NOTE app.js uses I.lang, not lang()). Cowen table rows have `why` (WHY map in cowenBoard: why yes/not-yet + the exact flip criterion with the live distance), shown in #cw-tip on hover / tap (snapshot.js v104, styles v120). Not built: macro calendar alerts (FOMC/CPI dates need a source). 39. **Moshe 15:39 approved the full alert redesign ("הכל") — IN PROGRESS.** Spec (agreed in chat): L1 stage (Cowen 12-condition count 0–3/4–6/7–9/10–12), L2 riskstep (0.20/0.25/0.30/0.40/0.50/0.60 + on-chain 0.10), L3 valx (4+ of MVRV Z, NUPL, Puell, 2Y MA, Rainbow, Pi at an extreme), L4 floors (realized/balanced/85% of terminal), L5 bull (weekly close vs 200W + BMSB), L6 cycletime (Q4 midterm, 1 Jan, ~1 month before the 2028 halving); M1 capit (2 of 4: capvol, rloss 3×, Hash Ribbons capitulation, price < electric floor), M2 endcap (ribbons buy / back above power cost), M3 flows (2 of 3: ETF week, stablecoins 30d, Coinbase premium 24h), M4 macro (2 of 3: DXY turn/pinned, global M2 3m, BTC/gold ≤10.5), M5 breadth (20/40/80 + dominance >60 rising), M6 biasd (daily+weekly bias); S1 inv, S2 squeeze (2 of 3: funding, leverage 90d high, crowding), S3 fng, S4 macrocal (FOMC/CPI/jobs: reminder the day before + value after), S5 bias4h; videos; weekly. Tiers 1/2/3, option "pop up only critical". Settings panel: hover each item → explanation + links to the site chart AND the ORIGINAL data source page (ALMETA/SRC in snapshot.js; draft in scripts/oneoff/alert_items_draft.js). Email: ONCE A DAY at 20:00 Israel time (GitHub Actions headless run of the site logic, runs every 3 h to collect, emails at 20:00; Sunday's email includes the weekly summary + weekly.html page). Old per-indicator items are merged into the composites.
    Plan / progress: [x] 1 ALMETA + AL_ITEMS + panel hover + bell source links + tiers  [x] 2 engine (alertsV2 + alertsMix in snapshot.js; state keys L1-…, M1-…; cycV from SiteAlerts.cycle, Coinbase premium cached in localStorage btc-charts-cbp-last; S2 squeeze in alertsFromLev; old per-indicator alerts removed)  [x] 3 macro calendar data/macro_calendar.json (FOMC 2026–27, CPI + jobs to Dec 2027, UTC times; update yearly from the Fed/BLS pages)  [x] 4 Actions: alerts-daily.yml + scripts/alerts_run.py (headless run of index.html with the saved state injected; api.binance.com routed to data-api.binance.vision; state/log/meta in data/alerts/; e-mail = GitHub issue opened+closed at the first run ≥20:00 Israel not yet mailed today; Sundays also weekly.html + data/alerts/weekly.json → bell item 'weekly'; local test: ALERTS_MOCK=/path/mock.py with handle(route,url)). Baseline run 48102643001 OK 16:15 UTC. Also: snapshot signal rows now open their popup on hover anywhere on the row (and on click); snapshot page shows '📅 אירועי מאקרו קרובים' (macroCalHTML) under the Cowen conclusions.  [x] 5 tests + HANDOFF/memory + report (18:30). Follow-ups done: legend for L/M/S + tiers at the top of the alert settings (.al-legend); macro board explains its score (.mx-score: up − down, range ±n, +3 tailwind / −3 headwind, ideal +6) and shows the upcoming macro events (macroCalFill in app.js, slot .mx-cal-slot). TO CHECK: the first real e-mail at ~20:02 Israel (cron 18:02 UTC) — ask Moshe if it arrived. If quota runs out: resume from the first unchecked box. PITFALL: OCE() is defined in texts-btc-4.js AFTER the cycles section — OCE texts must go after it (next to floors), or the whole texts file throws.
    Moshe's standing asks (06:13–06:17): send him a Hebrew progress update every 15 minutes while working; after every finished task update HANDOFF.md + memory so a new session knows where to resume.

40. ✅ (8.12) הסבר מפורט לציון לוח המאקרו (macroboard ב-app.js): 📍 עכשיו (תומכים/מכבידים/ניטרליים), 📈 מגמה (ציון לפני חודש/3/6/12 חודשים — window.__macroScoreAt(days) מריץ את c.sig על סדרות חתוכות), 🔄 מה השתנה ב-3 חודשים, 🔮 מה צפוי (מרחק ל-+3/−3 + פרשנות לפי המגמה + הפניה ליומן האירועים). app.js v146, styles v126.
41. ✅ (8.12) מפת חום חיסולים (assets/liqheat.js v86): נוסף טווח 4h (נרות 1m, OI של 5 דקות מחולק לפי נפח); כל הטווחים: הנר הפתוח מחושב לפי ה-OI הנוכחי (/fapi/v1/openInterest) — זמן אמת. 3M/6M: נרות ישנים בלי OI מכוילים לפי יחס OI/נפח של הנרות החדשים (במקום 10% קבוע שניפח פי ~10). v86: החלפת טווח בזמן טעינה לא נבלעת יותר (seq — הבקשה האחרונה מנצחת). נבדק במוק לכל 9 הטווחים; בדיקה חיה מול Binance בדפדפן של משה.
42. ✅ (8.12) דשבורד הבית לפי המחקר (משה אישר סעיפים 6–13): נוספו כרטיסים cowen (תנאי התחתית של כהן X/12, ממולא ב-snapshot.js cowenCard מתוך paintMain), floors (מחיר מול ממומש + מאוזן/STH/ממוצע שוק/עלות כרייה), rloss (הפסד ממומש ×חציון שנתי), etfflow (זרימות 21 ימי מסחר) — ocCards ב-app.js דרך window.__ocFn. הוסרו מהדשבורד (הגרפים נשארים באתר): s2f, s2fdef, efloor, thermo, adrbal. heat200 נשאר ב"מדדים נוספים". app.js v149, snapshot.js v112, i18n v102.
43. ✅ (8.12) מדד Altseason נטען מיד (alts.js v96): מצויר קודם מ-data/altseason.json + CMC, והחישוב החי (50 מטבעות) רץ ברקע עם 100 נרות במקום 1000 ומתחיל מיד אחרי הטיקרים (לא אחרי גרף המטבע). הצעות מחקר האלטקוינים (סעיפים 1–19) ממתינות להחלטת משה.
44. ✅ (8.12) עמוד האלטקוינים לפי המחקר (משה אישר 1–11 ו-13–17), alts.js v97 / texts-alts v97 / styles v127:
   - קופסת "מה זה אומר עכשיו / מה צפוי" (nowBox, עיצוב rk-now) ברוחב, Altseason, ETH/BTC, מטבע/BTC, מגזרים, וכל הכרטיסים החדשים.
   - 1 רוחב 7/30 יום מול BTC (windowStats מסל ה-50 של Altseason, st.altMaps); 2 עולים/יורדים 24ש/7/30 + עמודת "מול BTC"; 3 התנודתיים אוחדו לכרטיס העולים; 5 ETH/BTC + MA50; 6 מימון/OI/לונג-שורט מ-fapi + קישור למפת החיסולים (liq-sym); 7 מיקום בטווח מול BTC; 8 עמודת "מול BTC" במגזרים; 10 5 המתואמים אוחדו למפת הקורלציה.
   - חדש: סקשן "רוטציה ומחזור" (לוח רוטציה 6 תנאים, ALT/BTC של כהן מ-2018 מ-capHist: btc_dom_seed+dom_daily+market_cap+eth/usdt/usdc_cap, TOTAL3+OTHERS.D+דומיננטיות יציבים) וסקשן "מינוף ונגזרים" (חלק האלטים ב-OI/נפח מ-30 החוזים הגדולים + מימון ממוצע משוקלל OI, Binance fapi מהדפדפן, רענון כל 5 דק').
   - fetch_data.py: dom_daily שומר עמודה 5 = CoinMarketCap Altcoin Season Index (קו מקווקו אדום בגרף Altseason, מצטבר מהיום).
45. (הוחלף ב-46) מפת חום של הקריפטו בדשבורד דף הבית (בחירת משה): ווידג'ט רשמי וחינמי של TradingView (embed-widget-crypto-coins-heatmap.js) מתחת לשורת תמונת המצב (#crypto-heatmap), גודל = שווי שוק, צבע = שינוי 24 שעות, נטען רק כשנגלל אליו ונטען מחדש בהחלפת שפה (he_IL/en). i18n v103 (cMapH, cMapNote), styles v128.
46. ✅ (8.12) מפת חום עברה לעמוד משלה heatmap.html (כפתור "מפת חום" בתפריט העליון של כל הדפים; הוסרה מדף הבית). assets/heatmap.js v1: ווידג'טים רשמיים של TradingView — קריפטו (embed-widget-crypto-coins-heatmap.js) ו-ETF (embed-widget-etf-heatmap.js, dataSource AllUSEtf).
   - הסיבה שהמפה הייתה ריקה בדף הבית: סקריפט הווידג'ט קובע לקונטיינר height:100% — הקונטיינר חייב להיות .tradingview-widget-container בתוך הורה עם גובה קבוע (.hm-frame), אחרת ה-iframe נדחף אל מחוץ לתצוגה.
   - כפתורים שלנו (נשמרים ב-localStorage 'hm-cfg-v1'): שוק (קריפטו/ETF), סינון (Crypto/CryptoWithoutBTC/CryptoWithoutStable/CryptoDeFi), גודל (market_cap_calc/market_cap_diluted_calc/24h_vol_cmc/isMonoSize), צבע (change|60, change|240, 24h_close_change|5, Perf.W/1M/3M/6M/YTD/Y, 24h_vol_change_cmc, Volatility.D, gap); ETF: grouping asset_class/no_group, צבע change/Perf.*, גודל אחיד. תצוגות מהירות, בהיר/כהה, גובה, מסך מלא, ברירת מחדל, הסבר מלא. כל המזהים נבדקו מול הווידג'ט החי.
47. ✅ (8.12) לחיצה על התראה פותחת את העמוד הרלוונטי (snapshot.js v113): toast → alGo(link) (אם אין קישור — חלון ההתראות), התראת מערכת (Notification.onclick) → מיקוד + מעבר, בחלון ההתראות קישור "פתח את העמוד ›" ליד כל כותרת; alHref בונה כתובת מלאה שעובדת מכל עמוד (גם /videos/); לחיצה על קישור סוגרת את החלון ומסמנת כנקרא.
48. (8.12, 20:45) המייל הראשון של 20:00 לא נשלח: GitHub לא הפעיל אף ריצה מתוזמנת של alerts-daily (גם Update data רץ בפועל רק כמה פעמים ביום — עומס/השהיה של GitHub). הופעלה ריצה ידנית (תשלח את המייל של היום כי עוד לא נשלח), ונוסף cron שעתי "17 * * * *" כגיבוי. המייל של היום נשלח בריצה הידנית (issue #19, 20:45). לבדוק מחר שהמייל יוצא סביב 20:00–21:00; אם GitHub עדיין מדלג — לשקול טריגר חיצוני.
49. ✅ (8.12) לחיצה על ריבוע במפת החום פותחת chart.html?tvwidgetsymbol=… — גרף נרות יפניים (TradingView Advanced Chart, style 1) עם כפתורי טווח נר (15ד׳/שעה/4ש׳/יום/שבוע/חודש, נשמר ב-chart-iv-v1), ערכת הצבעים של מפת החום, חזרה למפה. heatmap.js v2 (symbolUrl).
50. ✅ (8.12) מפת חום: נוספה לשונית "מניות" (embed-widget-stock-heatmap.js): S&P 500 / נאסד"ק 100 (SPX500 / NASDAQ100 נבדקו), קיבוץ לפי סקטור/בלי, שווי שוק/גודל אחיד, צבע change/Perf.*; תצוגות מהירות והסבר. מדדים נוספים (דאו, ראסל, מדינות אחרות) — דרך הסרגל של המפה (מזהים שניחשתי לא עבדו). heatmap.js v3.
51. ✅ (8.12) הסברים מורחבים להתראות (snapshot.js v114): alDeep(item) = 4 סעיפים — מה המדד ולמה חשוב (ALMETA.info), התמונה הרחבה עכשיו (lastCowen: מחיר מול ממומש/מאוזן, X/12, סיכון), מה לעקוב מעכשיו ומה עושים בפועל (ALNEXT לכל 19 הפריטים). נשמר בלוג (q.deep), מוצג בפעמון ("הסבר מורחב", גם להתראות ישנות — מחושב בזמן הצגה) ונכנס גם למייל היומי (alerts_run.py fmt_alert).
52. ✅ (8.12) מפת חום v4 (heatmap.js v4, styles v133): סרגל בסגנון TradingView — תפריט כותרת (מניות/ETF/קריפטו), ⛶ מסך מלא, ⚙ הגדרות (ערכה/גובה/איפוס), ↗ פתיחה ב-TradingView, "◎ פתח בסורק". תפריטים מלאים לפי ה-ids מקוד הווידג'ט של TradingView (bundle 70743…js): מניות — 36 מדינות/116 מקורות עם כותרות מדינה ותיבת חיפוש (ישראל וארה"ב ראשונות), גודל 8, צבע 14, קיבוץ 2; ETF — 23 מדינות, גודל 7 (נפח/מחזור 1D/1W/1M), צבע 19 (NAV, משקל 10/25, תנודתיות, בטא); קריפטו — 13 מקורות (כולל Layer1, AI, Meme, RWA, DePIN…), גודל 4, צבע 15 (כולל open_interest, liquidations_volume_24h). חלונית הסבר (.hm-tip) על כל כפתור ופריט. מפתח localStorage hm-cfg-v2 (הגירה מ-v1, ALIAS ל-ids ישנים 24h_vol_cmc→24h_vol|5). chart.html קורא hm-cfg-v2. נבדק חי: OI בקריפטו ות"א 125 מוצגים. מגבלה: כרטיס המידע המורחב של TradingView בריחוף לא זמין בווידג'ט המוטמע — רק פס נתונים מקוצר (מחיר/שווי/שינוי).
53. ✅ (8.12) תפריט עליון: הוסר "אלטקוינים" מכל העמודים (העמוד נגיש מהסרגל הצדי בעמוד הראשי, app.js), ו"ביטקוין" → "ראשי"/Home (i18n.js v105, bubbles.js v14).
54. ✅ (8.12) heatmap.js v5 / styles v134: תפריט "מקור" מאחד את שלוש המפות (כותרות #H: קריפטו / בורסה / ETF, ids בצורת market:id); בחירה משוק אחר מחליפה מפה. חיפוש דו-רמתי (שוק → מדינה). נבדק חי: ETF בריטניה + מחזור שבועי + בטא, DAX + נפח חודשי + ביצועי 3M, קריפטו AI + נפח 24h + חיסולים — כולם מוצגים. 
55. ✅ (8.12) heatmap.js v6 / styles v135 (משה אישר): כיתוב על כל כפתור ("מקור:", "גודל:", "צבע:", "קיבוץ:"), לשוניות קבועות לשלוש המפות ליד תפריט הכותרת, והסרגל הפנימי של הווידג'ט מוסתר (hasTopBar:false, isDataSetEnabled:false) כי היה כפול ומבלבל. נבדק חי.
56. ✅ (8.12) heatmap.js v7–v9: "מקור:" הוא תפריט הכותרת (בורסה/ETF/קריפטו), כפתור המדד בלי כיתוב; שורת התפריטים מעל "תצוגות מהירות" (heatmap.html: hm-groups לפני hm-presets); "איפה הכסף זז" → "📊 שינוי בפעילות המסחר"; תיבת "מה המספרים אומרים" (.hm-mean, מפת DEEP לכל צבע) מתחת לסרגל — משה לא הבין ש-‎-32%‎ = שינוי בנפח, לא כסף שיוצא.
57. ✅ (8.12) עמוד חדש liq.html + assets/liq.js (v3) "חיסולים ומינוף" (משה: אחרי לחיצה תתבצע הפניה לעמוד אחר) — נפתח מהתצוגות המהירות "מינוף פתוח" (#lev) ו"חיסולים" (#feed) במפת החום. (1) פיד חיסולים חי: WebSocket wss://fstream.binance.com/market/ws/!forceOrder@arr — ⚠ הנתיב הישן /ws/ מתחבר אבל לא שולח כלום (גם aggTrade); סיכום לכל מטבע (לונגים/שורטים $, מחיר ממוצע, ריכוז 0.25%), נשמר 24 ש' ב-localStorage 'liq-feed-v1'. (2) טבלת מינוף: 40 חוזי USDT הנסחרים ביותר, רק underlyingType=COIN (exchangeInfo; בלי מניות/סחורות), OI$, שינוי OI 24h, OI/שווי שוק (CoinGecko), OI/נפח, מימון, לונג/שורט חשבונות, רמת מינוף; מיון בלחיצה, חלוניות הסבר. טבלאות עם קווי רשת ועמודות ממורכזות (משה ביקש). לא בתפריט העליון.
58. ✅ (9.12) heatmap.js v10–v11: תפריט המדד/קבוצה מציג רק את רשימת המפה הנוכחית (קריפטו / בורסה / ETF), ותפריט הכותרת כתוב בו רק "מקור" (שם המפה מופיע בלשוניות).
59. ✅ (9.12) מייל ההתראות: ב-8.12 המייל יצא רק ב-20:45 (ריצה ידנית), ומשה לא קיבל אותו. הסיבות: (א) GitHub דילג על ה-cron של alerts-daily (ב-9.12 אף ריצה בין 04:09 ל-16:45 UTC); (ב) ה-issue נפתח ע"י github-actions בלי שיוך, ומייל נשלח רק אם משה "עוקב" אחרי הריפו. תיקון: כל issue של התראות/סרטונים/בריאות נתונים משויך ל-gagula22 (assignees) → GitHub שולח מייל למשויך; scripts/check_health.py (נקרא כל 15 דק' בלולאת הנתונים, נטען מחדש בכל מחזור) מפעיל את alerts-daily פעם אחת אחרי 20:00 שעון ישראל אם meta.mailed != היום (גם ב-update-data.yml יש גיבוי זהה, נכנס לתוקף בריצת הלולאה הבאה). נקבעה בדיקה ל-20:20 (send_later trig_015VNogCntenp6eipiQZ6E62). אם עדיין לא מגיע מייל: לבדוק אצל משה ב-github.com/settings/notifications שה-Email מסומן ל-Participating.
60. (9.12) בדיקת השלמה: הופעל video-digest עם `--latest 20 UCRvqjQPSeaWn-uEx-w0XOIg` (ריצה 48352090522). מגבלה: ה-RSS של יוטיוב נותן רק 15 סרטונים אחרונים, ולכן 12 סרטונים ארוכים של קואן סוכמו ולא 20. פתוח: בדיקת "תיבת מה זה אומר עכשיו" לכל 215 הגרפים (סעיף 34) — הבדיקה הופסקה ע"י משה באמצע; בדיקת שדה "לסכם סרטון אחר" (issue) לא נבדקה מקצה לקצה.
61. ✅ (9.12) בדיקת תיבות "מה זה אומר עכשיו" ב-215 גרפים (Playwright מקומי עם data/): לכל 215 יש תיבה, אין NaN. תוקנו (live.js v5): הערך "עכשיו" מתעלם מנקודות עתידיות (האינפלציה הראתה את 2040), אזורי מכפיל 4 שנים (מחיר/מחיר לפני 4 שנים: 1–4 = נמוך היסטורית), בלוקים ביום = ממוצע 30 יום (היום החלקי הראה 27), קושי קורא את הקושי (לא % שינוי), מתאם זהב קיבל אזור "בינוני". ndx = נאסד"ק בביטקוין זה נכון (כמו Bitbo).
62. (9.12) מיילים: נבדק בחשבון GitHub של משה (Chrome שלו): המייל gagula22@gmail.com, Email מסומן גם ל-Watching וגם ל-Participating — תקין. הסיבה האמיתית: משה לא עוקב (Watch) אחרי אף ריפו, וה-issues נפתחו בלי שיוך → לא נשלח מייל. מעכשיו כל issue משויך אליו (סעיף 59).
63. ✅ (9.12) עמוד חדש flow.html + assets/flow.js "נפח וזרימה" (בקישור בתפריט העליון בכל העמודים, i18n navFlow, i18n v106): גרף נרות Lightweight Charts בסגנון TradingView מנתוני Binance spot (klines כולל taker buy). (1) פרופיל נפח לטווח הנראה (VPVR): 24–150 שורות, מילוי מנרות נמוכים יותר (1h→5m, 4h→15m, 1d→1h, עד 20 בקשות), כחול=קנייה, צהוב=מכירה, אזור ערך 70% בשיטת TradingView, POC אדום, VAH/VAL מקווקווים — קנבס מעל הגרף (#fl-vp) שמצויר מחדש כל 400ms. (2) VWAP מעוגן: עיגון בלחיצה (כפתור 📍, Esc לביטול) + עוגנים מוכנים (hi/lo בטווח, שבוע/חודש/רבעון/שנה, ATH ו-cyl מנרות שבועיים + דיוק ליום, ETF 11.1.2024, הלווינג 20.4.2024), רצועות ±1/2/3σ (סטיית תקן משוקללת נפח), עוגן ישן מהנתונים = prefix מנרות יומיים (מסומן *). localStorage 'flow-anchors-v1' לכל זוג, 'flow-cfg-v1'. (3) CVD כנרות בחלונית מסונכרנת, איפוס auto(1h/15m=יום, 4h=שבוע, 1d=חודש)/D/W/M/N. "מה זה אומר עכשיו" + הסבר מורחב (במיוחד VWAP מעוגן, כולל וויקוף). URL: flow.html?s=BTCUSDT&tf=1d. עדכון חי כל 10 שניות.
64. ✅ (9.12) Hash Ribbons (app.js v150, ov('hash')): נוסף איתות "קנייה" המלא (כניעה של 14+ יום הסתיימה ואז ממוצע 10 ימים של המחיר מעל ממוצע 20) לצד "אות חצייה חוזרת". טקסט ב-texts-btc-4.js v102.
65. ✅ (9.12) שילוב בתמונת מצב (snapshot.js v115): klines כוללים tb (taker buy quote, x[10]); אותות חדשים sigCvd (30 נרות), sigVProfile (4h:180, 1d:120 נרות), sigAvwap (מהשפל ומהשיא של הטווח: 4h 180, 1d 365, 1w 208 שבועות); link 'flow:<tf>' → chartLink מפנה ל-flow.html?s=..&tf=... התראות חדשות: M7-avwap (פריט avwap, דרג 2: חצייה של VWAP משיא/שפל 4 השנים בשבועי) ו-S6-cvd (פריט cvdflow, דרג 3: סטייה דובית/ספיגה ב-CVD יומי 30 יום) עם ALMETA/ALNEXT/AL_ITEMS. ב-alerts_run (GitHub) אין tb → האותות האלה מדלגים שם.
66. ✅ (9.12) flow.js v4–v5: עוגנים ניתנים למחיקה בכל דרך (🗑 על כל עוגן, "הסר את כל העוגנים", לחיצה על קו VWAP בגרף = בחירה (hoveredSeries) + Delete/🗑 בתיבה צפה .fl-sel, Esc לביטול); אין קווים יתומים (כל series נרשם לפני setData, רק הציור האחרון מצייר, live() מתעלם מתשובה של זוג/טווח קודם); פרופיל נפח בדולרים (q/tq = x[7]/x[10]) כי בנפח מטבעות השנים הזולות "מנפחות" את הפרופיל (משה ראה עמודה צהובה דקה בשבועי). ⚠ באג שהיה: flow.html נשאר על flow.js?v=3 (ה-sed לא רץ) — לבדוק תמיד את מספר הגרסה ב-HTML אחרי שינוי.
67. ✅ (9.12) מיילים: מייל השיוך הראה רק "Assigned #23" + "Closed". עכשיו: issues לא משויכים ולא נסגרים; בסוף הגוף <sub>@gagula22</sub> → GitHub שולח את כל הטקסט (HTML) במייל. alerts_run.py כותב גם דף HTML מעוצב alerts/<date>.html (weekly_page(kind="daily")) וקישור אליו בראש המייל; alerts-daily.yml מוסיף את alerts/ לקומיט. דף של 9.12 נוצר ידנית. מיילי סרטונים מתחילים בקישור לסיכום ה-HTML.
68. ✅ (9.12) פוטפרינט (assets/footprint.js v2, section #footprint ב-flow.html): לנר היומי, 4 שעות ושעתי האחרונים שנסגרו (‹ קודם / האחרון / 🔴 נוכחי חי / הבא ›), מנרות 1s של Binance spot (1h=4 בקשות, 4h=15, 1d=87; 6 במקביל; cache לנרות סגורים). שורה = nice((H-L)/34). מכירה×קנייה, דלתא, POC (מסגרת צהובה), VA 70%, חוסר איזון אלכסוני 300% כמו TradingView, מוערם 3+, מכירה פומבית לא גמורה (שני הצדדים ≥25% זה מזה ושורה ≥30% מהחציון), עמודת גוף/פתיל. "מה הנר אומר" (read()): ניקוד מדלתא, מיקום סגירה, מיקום POC, מוערמים, לא גמורים, היפוך דלתא מהנר הקודם → שורי/נוטה/ניטרלי/דובי + "מה לצפות" (POC, VAL/VAH מבטלים). רענון כשנר חדש נסגר / כל 20 שניות במצב חי. עוקב אחרי המטבע של העמוד (window.__flowSym + אירוע flowsym). משה: יש לו מנוי TradingView אבל אי אפשר להטמיע את הפוטפרינט שלהם.
NEXT: אחרי שמשה מאשר את הפוטפרינט — שאר האינדיקטורים מ-TradingView (OBV/CMF, ADX, Squeeze, Supertrend, איצ'ימוקו שבועי, מבנה שוק BOS/CHoCH).
69. ✅ (9.12) flow.js v6: תיבת "🧭 מה זה אומר לך עכשיו" (verdict()) מעל הגרף ובראש "מה זה אומר עכשיו": ציון מפרופיל הנפח (מעל VAH/מתחת VAL/מעל-מתחת POC), מכל ה-VWAP-ים (מעל/מתחת, מתיחה ±2σ), CVD (סטייה/ספיגה/שליטה) ומגמה (ממוצע 50 נרות) → שורי/נוטה/ניטרלי/דובי, עם תמיכה והתנגדות קרובות (POC/VAH/VAL/VWAP) ומה מבטל. drawVP: ציור רק בתוך חלונית המחיר (clip, לא על ציר המחיר ולא על ציר הזמן), ניקוי עם transform זהות, רוחב לפי השורות שנראות (מנע "עמודה צהובה דקה" שמשה ראה), שקיפות גבוהה יותר, רוחב 25%. מקרא שמסביר פרופיל נפח (לפי מחיר) מול עמודות נפח (לפי נר).
70. ✅ (9.12) flow.js v7: תיבת הסיכום מציינת "מבוסס על הכלים שבחרת למעלה", שורה לכל כלי פעיל (מה הוא אומר עכשיו ▲/▼), "מה המשמעות של השילוב" (הסכמה/סתירה + הסבר לזוגות VWAP+CVD, פרופיל+VWAP, פרופיל+CVD), רמות גם משיא/שפל הטווח (במקום "—"). שורת עוגני VWAP עברה בין הגרף לחלונית ה-CVD, ומתחת ל-CVD הסבר חי (#fl-cvd-x, cvdNote()).
71. ✅ (9.12) flow.html מבנה חדש (flow.js v9): "🧭 המסקנה הסופית" מעל הגרף תמיד (רקע ורוד), מנומקת: מבוסס על אילו כלים, מה כל כלי אומר, משמעות השילוב, 3 תמיכות ו-3 התנגדויות עם מרחק, תרחיש עלייה ותרחיש ירידה. מתחת לגרף כרטיס לכל כלי פעיל לפי הסדר פרופיל נפח → VWAP מעוגן → CVD (חלונית ה-CVD בתוך הכרטיס שלו), כל כותרת מתחילה בשם האינדיקטור ("▤ פרופיל נפח בגרף 4 השעות של BTCUSDT: ↘ נוטה לדובי"), "מה הוא אומר עכשיו", הנתונים, והסבר מלא משלו (help() מפוצל לפי h3). אחר כך הפוטפרינט. הכרטיס "מה זה אומר עכשיו" וההסבר הכללי בתחתית הוסרו (היו כפולים).
72. ✅ (9.12 ערב) הסברים מורחבים (flow.js v10, footprint.js v3, styles v145): (א) בכרטיס פרופיל הנפח — buyShare(): "חלק הקונים האגרסיביים" עם קנייה $ מול מכירה $, פירוש לפי רמה (≥55 / ≥51.5 / 48.5–51.5 / >45 / פחות) ומה המספר בכלל (taker buy של Binance, מחושב מנרות הטווח הנמוך). (ב) פוטפרינט read(): כל סיבה עם מחירים אמיתיים — פתיחה/סגירה/שיא/שפל, מיקום הסגירה ב-% מהטווח ("השליש העליון" = סגירה מעל 67% מהטווח), POC במחיר וב-%, כמה נקנה/נמכר והדלתא, ספיגה, חוסרי איזון, מכירות לא גמורות, היפוך דלתא; פסקה "איך הגעתי למסקנה" (.fp-how) עם הניקוד והספים (±0.5 / ±1.5). (ג) ריחוף עכבר על הפוטפרינט (.fp-tip, מאזין mousemove על document, הנתונים ב-box._F): על שורה — טווח המחיר, נמכר/נקנה/דלתא במטבע, % מהנר, POC / אזור ערך / מחוץ, חוסר איזון עם היחס המדויק לשורה השכנה, שיא/שפל גמור או לא גמור, גוף או פתיל; על כותרת עמודה (ⓘ) — מה העמודה. (ד) המסקנה הסופית בלי אף אינדיקטור: מוצגת תיבה צהובה .fl-noind שמסבירה שהמסקנה מבוססת רק על המחיר מול ממוצע 50 הסגירות (עם המספרים), שהמגמה נותנת ±0.5 לכל היותר ו"נוטה" דורש 0.75 — לכן בלי כלים תמיד "ניטרלי", ומבקשת לסמן כלי. גם שורת המגמה תמיד מציגה מחיר, ממוצע והפרש.
73. ✅ (9.12) ארכיון התראות: alerts/index.html נבנה ע"י alerts_index() ב-scripts/alerts_run.py בכל הרצה יומית (רשימת כל alerts/<תאריך>.html מהחדש לישן + קישור לסיכום השבועי). קישור "🔔 התראות יומיות" (navAlerts, i18n v107) בתפריט העליון של כל הדפים, אחרי סיכומי סרטונים.
74. ✅ (9.12, בקשת משה) מייל ההתראות עבר ל-07:00 בבוקר (היה 20:00): alerts-daily cron 04:02/05:02 UTC + גיבוי שעתי, התנאי now.hour >= 7, ו-kick_alert_mail ב-check_health אחרי 07:00. כותרת המייל היומי: "סיכום אחרון של קריפטו מאתר שלי". הסיכום השבועי עבר מיום ראשון ליום שני 07:00, ונשלח כמייל נפרד בכותרת "סיכום קריפטו שבועי מאתר שלי" (התראות 7 הימים + מדדי כהן + קישור ל-weekly.html). המייל היומי כבר לא כולל את הסיכום השבועי.
75. ✅ (9.12) (א) המייל השבועי (ו-weekly.html) נפתח ב"🧭 המסקנה של השבוע" — weekly_conclusion(wk, summ) ב-alerts_run.py: על סמך מה (מספר התראות, כמה לעלייה/ירידה לפי היעד 'ל"X"' בכותרת), מה הן אומרות יחד, וכיוון לטווח קצר (bias h4), בינוני (d1) וארוך (w1 + תנאי כהן ≥60% + מדד סיכון ≤0.2 + מחיר מול ממומש/מאוזן), + השינויים העיקריים. concl_html() לדף. (ב) prune(): שומר רק 50 דפי alerts/<date>.html ו-50 issues של מיילי ההתראות (כותרות 🔔 / "סיכום אחרון של קריפטו" / "סיכום קריפטו שבועי"); מחיקת issue דורשת טוקן של אדמין (GraphQL deleteIssue) — הסוד ISSUES_ADMIN_TOKEN שמשה יוצר בעצמו (fine-grained, רק btc-charts, Issues: Read and write). בלי הסוד רק הדפים נמחקים. רץ אחרי שליחת המייל. (ג) פוטפרינט v4: תגיות "פתיחה X" (כחול) ו"סגירה X" (ירוק/אדום) על השורה המתאימה בסולם, שורת הכותרת בעברית (פתיחה/סגירה/שיא/שפל), ובחלונית הריחוף "כאן נפתח/נסגר הנר". styles v146.
76. ✅ (9.12) המסקנה השבועית הורחבה: לכל טווח (קצר/בינוני/ארוך) כותרת ### ושלוש פסקאות — מה נבדק (כולל כמה פעמים הטווח החליף כיוון השבוע, מהתראות bias4h/biasd לפי מילת הטווח בכותרת), מה זה אומר, על מה לשים לב; בטווח הארוך גם "מה כבר מתקיים / מה עוד חסר" מתנאי כהן; ו"🔗 התמונה המלאה" שמחברת את הטווחים. הסיכום השבועי נשמר גם כ-alerts/weekly-<date>.html ומוצג בארכיון alerts/ בסעיף "סיכומים שבועיים" מעל ההתראות היומיות (גם הם עד 50). שם הקישור בתפריט: "🔔 התראות וסיכום שבועי" (i18n v108).
77. ✅ (9.12) alerts/index.html בתצוגה קומפקטית (alerts_index): למעלה שני כרטיסים גדולים — ההתראות האחרונות והסיכום השבועי האחרון (בלי גלילה); מתחת שתי לשוניות (התראות יומיות / סיכומים שבועיים, עם מונה), בכל אחת בלוק מתקפל לכל חודש (רק החודש האחרון פתוח) ובתוכו כפתורי תאריך קטנים עם יום בשבוע.
78. ✅ (9.12, "אין כאן סיכום יומי") גם המייל היומי ודף alerts/<date>.html נפתחים ב"🧭 המסקנה של היום" — weekly_conclusion(..., daily=True) ("השבוע"→"היום", "7 הימים"→"מאז המייל הקודם"), concl_html(daily). כותרת הדף "📊 הסיכום היומי"; בארכיון: "📊 הסיכום היומי האחרון" ולשונית "סיכומים יומיים". הדף של 09.12 נבנה מחדש מהלוג.
79. ✅ (9.12) מנוע מסקנות חדש — scripts/analyst.py, מתועד ב-ANALYST.md (קרא לפני כל שינוי). שלוש שכבות עם וטו מלמעלה למטה: (1) מחזור וערך בשיטת כהן — מדרגות DCA לפי מדד הסיכון, משטר שבועי מ-bmsb+wma200, רצפות (ממומש/מאוזן), תנאי כהן פעם אחת בלי ETF, פחד קיצוני ומימון 7 ימים כהקשר; (2) יומי + וויקוף — כיוון לפי bias+conf, וטו של המשטר השבועי, שלב/אירוע/טווח, רמות ורמת ביטול, תרחישים; (3) 4 שעות לתזמון בלבד — GO/WAIT/NO-GO, רק כשמסכים עם היומי, תוכנית לדוגמה עם סטופ וסיכון 1%. התראות ממופות לשכבות (⭐ כפול, רק BTC, מסכים/סותר). CPI/ריבית/תעסוקה — רק מוזכרים (תנודתיות, לא כיוון). כל מסקנה יומית נרשמת ב-data/alerts/conclusions.json ונבדקת אחרי יום/7/30 ימים; הציון בכל מייל. snapshot.js v116 מייצא tfx (לכל טווח: bias, conf, score, lv, sigs, wy) ו-cw (hz של תנאי כהן) ב-SiteAlertsSummary. weekly_conclusion הישנה הוסרה; weekly_page(..., concl=lines). שים לב: בהרצה ב-GitHub אין נתוני חוזים של Binance (חסום), ולכן שורת "חוזים ומינוף" לא מופיעה שם. הדף של 09.12 נבנה מחדש עם המנוע.
80. ✅ (10.12) כיול מנוע המסקנות (משימה 2 ב-§00): tools/backtest_engine.py בודק לאחור על data/ (מחיר מ-2010, risk_sum, mvrv, fng_hist): מדרגות מדד הסיכון, משטר שבועי, מחיר ממומש, פחד/חמדנות, גרסאות DCA, והכיוון היומי הטכני עם/בלי וטו שבועי. דוח: tools/backtest_report.txt. שינויים ב-analyst.py: אזור אפור עד 0.7 ומימוש רק מעל 0.7; בוטל הוטו השבועי על היומי (המקרים שנחסמו צדקו יותר); טקסט המחיר הממומש לפי עומק (0–10% מתחת = חלש ל-1–3 חודשים, >10% = הטוב ביותר); פחד קיצוני = הקפצה ל-30 יום בלבד; ליד הכיוון היומי מוצג הציון ההיסטורי; אזהרת סתירה כשווויקוף נגד רוב הסימנים. ANALYST.md עודכן עם סעיף התוצאות. 4 שעות/וויקוף/חוזים לא נבדקו (אין היסטוריה) — נבדקים חי ב-conclusions.json.
81. ✅ (10.12) משימה 4 ב-§00 — שישה אינדיקטורים בסגנון TradingView בעמוד "נפח וזרימה": assets/flowind.js (v1) + שילוב ב-flow.js (v12). OBV + CMF(20) (פאנל), ADX/DMI(14) (פאנל, קווים ב-20/25), TTM Squeeze (LazyBear: BB 20/2 בתוך KC 20/1.5, מומנטום linreg; היסטוגרמה + נקודות סחיטה), Supertrend(10,3) על הגרף, איצ'ימוקו (9/26/52, ענן מוזז 26 קדימה, Chikou) על הגרף + קריאה שבועית (1w klines, כל 30 דק'), מבנה שוק (פיבוטים 5/5, BOS/CHoCH כסימונים על הנרות, שיא/שפל קובעים כרמות). כל אחד: כפתור בשורת הכלים (מצב ב-localStorage 'flow-ext-v1'; ברירת מחדל: הכול פועל חוץ מאיצ'ימוקו), כרטיס מתחת לכרטיס CVD (כותרת עם שם + כיוון, "מה הוא אומר עכשיו", מספרים, הסבר מורחב בעברית), וקול במסקנה הסופית (window.FlowExt.tools; רמות נכנסות לרמות התמיכה/התנגדות). flow.js חושף window.__flow (chart, candles, bars, S, עזרי עיצוב, kl, base, link לסנכרון פאנלים, applyMarkers, readouts) ומשגר אירוע 'flowdata' אחרי טעינה ובכל עדכון חי. סימוני העוגנים + BOS/CHoCH מאוחדים ב-applyMarkers(). ספי המסקנה גדלים עם מספר הכלים: T2 = max(2, 0.4·n), T1 = max(0.75, 0.15·n). styles v147 (.fl-ext-pane). נבדק מקומית במוקים (/tmp/t15.py) ובבדיקת node של הנוסחאות.
82. ✅ (10.12) כפתורי הכלים ב-flow.html: כפתור פעיל = כחול מלא עם ✓, כבוי = אפור (CSS .fl-bar2 .seg, styles v148). ברירת מחדל: רק "נפח" פעיל; כל השאר כבויים (flow.js S.vp/av/cvd=false, flowind.js הכול false). איפוס חד-פעמי של מצב שמור ישן לפי הדגל def2 (ב-flow-cfg-v1 וב-flow-ext-v1). flow.js v13, flowind.js v2.
83. ✅ (10.12) flow.html: הגרף (מקרא + גרף + רשימת עוגנים) עבר מעל "🧭 המסקנה הסופית" — #fl-verdict-top עכשיו אחרי .fl-charts בתוך הכרטיס הראשון (בקשת משה; לפני כן המסקנה הייתה מעל הגרף).
84. ✅ (10.12) ששת האינדיקטורים נכנסו גם לתמונת המצב ולמסקנות של המיילים: הנוסחאות עברו ל-assets/indcalc.js (window.IndCalc; נטען לפני snapshot.js ב-index/snapshot/alts ולפני flowind.js ב-flow). snapshot.js v117: sigInd() — ב-4 שעות obv/adx/sqz/st/ms, ביומי obv/adx/sqz/st/ichi/ms, בשבועי ichi (0.75) ו-adx; משקל 0.5 (נמוך) עד שהבדיקה לאחור תראה יתרון. analyst.py: שורת "אינדיקטורים טכניים נוספים" ביומי וב-4 שעות; ב-4 שעות טריגר GO נוסף = סחיטה שהשתחררה (val FIRED) או CHoCH טרי (s=±2) בכיוון היומי; ADX<20 בלי טריגר → WAIT (דשדוש); איצ'ימוקו שבועי בטקסט המשטר השבועי. בדיקה לאחור: tools/backtest_ind.py (פורט פייתון של indcalc, נרות Binance יומיים ו-4 שעות מ-2017, תחזית 7 ימים / 24 שעות) דרך workflow backtest.yml (ידני + ה-1 בכל חודש) → tools/backtest_ind_report.txt. tools/snapshot-smoketest.js טוען גם indcalc.js.
85. ✅ (10.12) בדיקת המייל הראשון (issue #24, 07:08, לפני הכיול) ותיקונים: (א) לא הוזכרו ה-FOMC של 9.12 וה-CPI של 10.12 — macro_view קרא רק התראות מהחלון; עכשיו קורא גם את data/macro_calendar.json (48 שעות קדימה + יום אחורה, שעון ישראל עם zoneinfo). (ב) כיוון התראת שינוי מצב לפי השינוי (מ"X" ל"Y" לפי RANK) ולא לפי היעד: "מדובי לנוטה לדובי" = ▲ שיפור; "מנוטה לשורי לניטרלי" = ▼. (ג) הטקסטים הישנים במייל (וטו שבועי, "לפזר בגלל מגמה דובית", הסתירה Spring מול יומי דובי) כבר תוקנו בכיול (80) ויופיעו מתוקנים במייל של מחר.
86. ✅ (10.12) תוצאות backtest_ind (ריצה ראשונה): ביומי יתרון קטן רק להצבעות למעלה (סחיטה/איצ'ימוקו/OBV 55%–56% מול 51.5%); אירועי ירידה (שחרור סחיטה, CHoCH, BOS למטה) הפוכים (40%–42%); ב-4 שעות אין יתרון לאף אחד. לכן הוסרו מ-analyst.py הטריגרים של סחיטה/CHoCH ל-GO ושל ADX<20 ל-WAIT (נשארו כהקשר בשורה עם הערת הבדיקה). פירוט ב-ANALYST.md.
87. ✅ (10.12) (א) הרצה שעתית אמינה של ההתראות: check_health.kick_alerts_hourly() (נקרא מלולאת הנתונים כל 15 דק') מפעיל את alerts-daily אם ההרצה האחרונה שלו ישנה מ-55 דק' ואין אחת בתור. (ב) המייל היומי קיבל שכבה שעתית ופוטפרינט: scripts/market_py.py — hourly() (נרות 1h של Binance: EMA20/50/200, RSI, MACD + קולות האינדיקטורים מ-tools/backtest_ind.votes, טווח 24 שעות, BOS/CHoCH) ו-footprint() (פורט פייתון של build/read מ-assets/footprint.js על נרות 1s של הנר האחרון שנסגר ב-1h/4h/1d; דלתא, סגירה בטווח, POC, חוסרי איזון מוערמים, מכירה לא גמורה, היפוך דלתא, ניקוד וכיוון, מה לצפות). analyst.conclusion(..., mk): סעיף "🕐 שעתי" עם יחס לטווחים הגדולים, פוטפרינט בכל טווח (1h/4h/1d), שורת "🧭 המסקנה ל-X" לכל טווח (שעתי, 4 שעות, יומי, ובשבועי גם מחזור), הסבר "מה זה פוטפרינט", ציון חי גם לשעתי (מפתח h, נבדק אחרי 6 שעות). alerts_run מחשב את mk לפני המסקנה; אם Binance לא עונה — המייל יוצא בלי זה ואומר. בדיקה: workflow ידני market-check.yml (מדפיס את המסקנה ללוג) — נבדק על נתונים אמיתיים ב-10.12 12:05 UTC.
88. ✅ (10.12) נתוני חוזים במייל (משימה 3 ב-§00): בדיקה מהשרתים של GitHub (workflow probe-futures.yml): Binance fapi = 451, Bybit = 403; OKX, Gate.io, Deribit, Kraken, Hyperliquid עונים. בהתחלה נבחר OKX, אבל הוא עונה 403 ללקוח של פייתון (ולא עוקפים חסימה). נבחר Gate.io שעונה ללקוח רגיל (מימון נוכחי + 100 אחרונים, contract_stats של 1h ו-4h: OI בדולרים, יחס לונג/שורט חשבונות lsr_account, יחס taker lsr_taker). Gate.io לא שולח CORS, ולכן: market_py.gate_futures() (פייתון) ממיר לשמות השדות של Binance ו-alerts_run כותב data/alerts/futures.json לפני הרצת האתר בדפדפן הסמוי; snapshot.js v118 — כש-Binance futures לא עונה (prem ו-fund חסרים) ל-BTC, טוען את הקובץ אם הוא בן פחות מ-3 שעות (D.futSrc='Gate.io'). בדפדפן של משה Binance עובד כרגיל.
89. ✅ (10.12) מפת חיסולים בסגנון Coinglass ("Bitcoin Exchange Liquidation Map", מפוסט של leshka_eth ש-משה שלח): assets/liqmap.js (v1) בראש liq.html (#map, קישור "🗺 מפת חיסולים" בניווט). ציר X = מחיר; עמודות = מינוף לחיסול משוער בכל מחיר (אדום = לונגים מתחת למחיר, ירוק = שורטים מעל); קווים = סכום מצטבר מהמחיר החוצה; תיבות "עד מחיר X יחוסלו $Y" (ב-25/50/75% מהסכום בטווח), "מה זה אומר עכשיו" (איפה יותר דלק → סחיטת שורטים או ניעור לונגים) ו-3 האשכולות הגדולים. בחירת מטבע, נתונים של יום/שבוע/חודש/3/6 חודשים, טווח מחירים ±5%–±40%; רענון כל 60 שניות. אותו מודל כמו מפת החום: liqheat.js v87 חושף LiqHeat.mapData(sym, range) (הרמות החיות). Binance בלבד (Coinglass מוסיפה OKX ו-Bybit, לכן הסכומים שלה גדולים יותר). נבדק באתר החי בדפדפן של משה: אשכול שורטים ב-$52K–$53K, תואם לפוסט. פתוח: להכניס את המפה גם למייל (דורש מודל בפייתון על נתוני Gate.io כי Binance futures חסום ב-GitHub); פריטים נוספים מהפוסט שאין לנו: פקיעת אופציות (Deribit), סיכויי Polymarket, החלטת הריבית ביפן.

90. ✅ (10.12) הקיצור "💥 חיסולים" במפת החום מוביל עכשיו ל-liq.html#map (מפת החיסולים) במקום #feed, שקפץ מעבר למפה. heatmap.js v12.
91. ✅ (10.12) liq.html ("💥 חיסולים ומינוף") נוסף לתפריט העליון בכל הדפים (navLiq, i18n v109) — עד עכשיו הגיעו אליו רק דרך מפת החום. בכרטיס "מפת חום חיסולים (3 ימים)" בעמוד הראשי נוסף קישור "🗺 מפת חיסולים מלאה" ל-liq.html#map (liqheat.js v88, styles v150).
92. ✅ (10.12) מפת החיסולים v2 (liqmap.js v3, liqheat.js v89, styles v151), אחרי ניתוח הסרטון פריים אחרי פריים (שני פאנלים של Coinglass עם הסימונים של המחבר): (א) עמודות מוערמות לפי בורסה — Binance ו-Bybit מה-OI ההיסטורי שלהן (liqheat.loadBybit; Bybit עונה לדפדפן עם CORS, OI ב-singleOpenInterest), OKX = רמות Binance כפול היחס בין ה-OI הנוכחי של OKX לזה של Binance (אין לה היסטוריית OI עם CORS); (ב) טווח "שנה" (1Y, נרות יומיים); (ג) סימונים אוטומטיים כמו בפוסט: "לונגים מתחת ל-X ~$Y", מסגרת צהובה "$N שורטים יחוסלו עד X", "שורטים מעל X: $Y"; (ד) חלונית ריחוף לכל מחיר: סכום בכל בורסה, המצטבר עד שם ו-% מהצד, תמהיל מינוף, מתי נפתחו (טווח תאריכים + ממוצע) ומחיר כניסה ממוצע, מתי המחיר נסחר שם לאחרונה (רמות שמורות עם ent/lev/t ב-model); (ה) פאנל שני "לונג/שורט לפי חשבונות" — Binance או Bybit, כל 4 שעות, 30 יום, % שורט + מחיר, סימוני שפל/שיא/עכשיו, חלונית ריחוף; (ו) מתחת לכל פאנל "📖 איך קוראים ועל מה לשים לב" בעברית מורחבת; (ז) "🧾 הסיכום": כמה יחוסל בכל צד עד קצה הטווח, היחס, הקהל, המשמעות. נבדק חי בדפדפן של משה.
93. ✅ (10.12) מפת החיסולים — הבהרות לפי שאלת משה (liqmap.js v5, styles v152): (א) המסגרת הצהובה מוסברת — לא קבועה; מהמחיר עכשיו עד המחיר שבו יחוסל הסכום העגול הגדול ביותר שהוא ≤45% מכל השורטים בטווח; תלויה במחיר, ב"נתוני", ב"טווח מחירים" ובמיקום האשכולות; מחושבת מחדש כל 60 שניות (M.box). (ב) הסיכום מקבל שורת "על מה הוא מבוסס" (התקופה, הבורסות, הטווח, נר 4H של לונג/שורט) ו"למה הוא לא מתייחס" (לא תחזית זמן — איפה, לא מתי); כל שורה מסומנת במקור: 📊 מפה, 🟨 מסגרת, 👥 קהל, 🧭 שניהם יחד.
94. ✅ (10.12) מפת החיסולים — עברית מימין לשמאל (liqmap.js v7): כל מספר עטוף בבידוד LTR (U+2066…U+2069, פונקציה ISO, וגם usd/px/pcs/dd), תוויות ה-SVG של Plotly (קריאות, מקרא, "מחיר עכשיו", סימוני הלונג/שורט) עטופות שורה-שורה בבידוד RTL (rtl()); ניסוח חלונית הריחוף ועזרה בעברית טבעית ("בין X ל-Y", "פי 25", "נקודות אחוז"); הסבר "איך לקרוא" למסגרת הצהובה (צרה = דלק קרוב, רחבה = מפוזר) גם בעזרה וגם בסיכום.
95. ✅ (10.12) קטע "🎯 אופציות ופקיעות" ב-liq.html#options (assets/options.js v3, חדש): Deribit ציבורי (CORS תקין מהדפדפן, וגם עונה ל-Python בהרצות של GitHub). BTC/ETH; גרף Call מול Put לפי מחיר מימוש לפקיעה שנבחרה או לכולן, קו מחיר, קו Max Pain + עקומת "כמה ישלמו מוכרי האופציות", שני הקירות הגדולים בכל צד בטווח המוצג (Max Pain תמיד בתוך הטווח); לוח פקיעות (לחיצה בוחרת); DVOL ל-30 יום עם תנועה יומית צפויה (DVOL/√365); ריחוף, "📖 איך קוראים" וסיכום לכל אחד; ברירת מחדל: הפקיעה הגדולה אם היא בתוך 45 יום. מייל: market_py.deribit_options() → mk["opt"] → analyst.options_view() (ציון בלבד, לא משנה מסקנה, לא בבק-טסט); market-check.yml מדפיס אותו (נבדק: 25.12 $9.69B, Max Pain $64K, Put $45K/$35K — תואם לפוסט). לוח האירועים: סוג optexp (פקיעות רבעוניות 25.12.26, 26.3, 25.6, 24.9, 31.12.27) ב-macro_calendar.json + שמות ב-snapshot.js/app.js + תזכורת S4. כרטיס בית data-sn="opt" (snapshot.js paintOpt, מטמון 5 דק'). הבא לפי משה: סעיף 2 (לונג/שורט של הסוחרים הגדולים + מימון בכל הבורסות), אחר כך Polymarket.
96. ✅ (10.12) liq.html#funding (assets/derivs.js v2, חדש): (א) "🐋 הסוחרים הגדולים מול הקהל" — Binance, 4h, 30 יום: % לונג של הגדולים לפי פוזיציות (כסף) ולפי חשבונות, מול כל החשבונות (הקהל), עם מחיר; פער הגדולים−הקהל ושינוי 6 ימים מול המחיר (צבירה/חלוקה). רק Binance מפרסמת את זה לדפדפן (rubik של OKX בלי CORS; Bybit רק כל החשבונות). (ב) "💰 מימון בכל הבורסות" — Binance, Bybit, OKX, Deribit (BTC/ETH), Hyperliquid, Gate.io: מימון עכשיו מתורגם ל-8 שעות לפי התדירות של כל בורסה, בשנה, תשלום הבא, OI ומשקל; ממוצע משוקלל לפי OI; גרף 30 יום של ממוצע יומי לכל בורסה + משוקלל (משקלות של היום). ריחוף, הסברים, סיכום. במייל: market_py.funding_py() (Gate/Deribit/Hyperliquid — היחידות שעונות ל-GitHub) → analyst.funding_view() — ציון בלבד; נבדק ב-market-check.yml. קישור בניווט העמוד "🐋 סוחרים גדולים ומימון".
97. ✅ (10.12) עמוד חדש odds.html "🎲 סיכויי השוק (Polymarket)" (assets/odds.js v2): Gamma API ציבורי (CORS תקין, וגם עונה ל-Python מ-GitHub), קריאה בלבד. שלוש לשוניות: 🪙 קריפטו (tag crypto-prices, סינון BTC/ETH/SOL/XRP), 🏛 מאקרו — משפיע על קריפטו ומניות (economic-policy/fed/inflation/economy, מסונן לבנקים מרכזיים/אינפלציה/תעסוקה; מכסים וכו' בחוץ), 📈 מניות (stocks/sp-500/equities). כרטיס לכל אירוע: כותרת עברית לפי תבניות (titleHe) + הכותרת המקורית כקישור ל-Polymarket, פסים לכל תוצאה (אמצע bid/ask), שינוי 24 שעות, "מה זה אומר" (סולם מחירים: רמות עם 50%+; "מעל ___": האמצע; אחר: התוצאה הסבירה). הסבר "📖" לכל לשונית. קישור "🎲 סיכויי השוק" בתפריט (navOdds ב-i18n.js v110). כרטיס בית data-sn="odds" (snapshot.js paintOdds: הפד הבא + טווח ביטקוין החודש). במייל: market_py.polymarket_py() → analyst.odds_view() — הפד הבא, בנקים מרכזיים בתוך 10 ימים (BOJ 18.12), סולם ביטקוין לחודש; ציון בלבד; נבדק ב-market-check.yml.
98. ✅ (10.12) כל ההסברים סגורים כברירת מחדל (משה): lm-help ב-liqmap/options/derivs, lq-explain ב-liq.html, hm-explain ב-heatmap.html, alts.js. כלל לעתיד: לא להוסיף open ל-details של הסברים.
99. ✅ (10.12) liq.html: התפריט העליון של האתר ותפריט העמוד (lq-jump) נשארים על המסך בגלילה (משה: "התפריט צריך להיות קבוע"). liq.js v9 מוסיף body.sticky-nav; CSS: .top sticky מתחת לשורת המחירים (top 30px), בגלילה מעל 120px הכותרת נעלמת (.scrolled) כדי לחסוך מקום; lq-jump sticky ב-top: var(--hdr); scroll-margin-top לסעיפים; הסעיף שעל המסך מודגש בכחול בתפריט העמוד.
100. ✅ (13.12) תקלה: blockchain.com הפסיק לפרסם נקודות חדשות מ-8.12 (ה-API ענה ok, אבל הנקודה האחרונה נשארה 8.12) → התראת נתונים #26 ב-11.12 וב-12.12. הדוחות היומיים נשלחו כרגיל (#27, #32, #34) — אצל משה הם נכנסים ללשונית "עדכונים" ב-Gmail, ולכן נראה כאילו קיבל התראה במקום דוח. תיקון (scripts/fetch_data.py): FRESH_FALLBACK + extend_fresh() — כשהנקודה האחרונה של blockchain.com ותיקה מיום, הימים השלמים החסרים (בלי היום החלקי) נלקחים מ-CoinMetrics community (HashRate, TxCnt, AdrActCnt, FeeTotNtv, SplyCur, BlkCnt, PriceUSD — שאר המדדים חסומים 403), mempool.space (קושי, גודל בלוק) או Binance (מחזור מסחר), ומוכפלים ביחס החציוני מול blockchain.com ב-30 הימים החופפים — בלי קפיצה; המקור מוצג "blockchain.com + X". ל-tx_volume_usd ול-utxo אין חלופה חינמית → NO_FALLBACK_DAYS=10 ב-check_health.py. probe-onchain.yml (ידני) בודק את המקורות. אומת: 0 מקורות תקועים מתוך 106, התראה #26 נסגרה אוטומטית.
101. ✅ (15.12) סיכומי סרטונים לפי בקשה: משה שלח שתי בקשות ב-14.12 (#43 jGup-k-j1d4, #44 GeBaa8IOTIs) בהפרש של 2 דקות. ההרצות רצו בתור (concurrency), אבל השנייה התחילה מגרסה של state.json שלא כללה את הראשונה, ו-"git pull --rebase -X theirs" דרס את state/index → הדף jGup-k-j1d4.html קיים אבל לא הופיע ברשימה. תיקון: (א) שוחזרה הרשומה; (ב) video-digest.yml › Publish מריץ לפני git add את `video_digest.py --merge-state` מול videos/state.json שב-origin/main (איחוד done/seen, רק לדפים שקיימים); (ג) מיון ומחיקה לפי when() = published או added — סרטונים מבקשה (בלי תאריך פרסום) לא נדחקים לתחתית ולא נמחקים ראשונים; (ד) 503 מפיד יוטיוב = אזהרה ולא כישלון (ההרצה הבאה אחרי שעתיים).
102. ✅ (15.12) ערוץ שלישי לסיכומים האוטומטיים: CryptoHyper (@CryptoHyperHQ, channel id UC1CIOHN73LdHsvA3-KftnEA) ב-CHANNELS של scripts/video_digest.py; בהרצה הראשונה 8 הסרטונים הקיימים סומנו כנראו בלבד (לא מסוכמים), כל סרטון חדש מעכשיו מסוכם. תיאור ההתראה בפעמון (snapshot.js v123) מזכיר אותו. רעיון שהוצע ולא נבנה (משה עוד לא החליט): פלייליסט "לסיכום" ביוטיוב שנבדק כל 30 דק' במקום לחיצה ב-GitHub; חלופה: כפתור דרך Cloudflare Worker עם מפתח מוגבל.



## 15. מניות: הפס, הסינון והדף (21–22.12.2026)

### 15.1 ✅ "בוקר טוב, מניות חמות" (נבנה 21.12.2026)
משה רק צופה בגיליון (לא הבעלים), לכן GitHub לא יכול לצלם אותו. הפתרון: סקריפט Google Apps Script בחשבון של משה (`tools/apps-script/morning-sheet.gs`, פרסום כ-Web app) שקורא את הלשונית (טקסט, צבעים, מיזוגים) ומחזיר JSON. כל בוקר (~06:30, `morning-sheet.yml`) `scripts/sheet_fetch.py` מביא אותו ל-`data/morning/sheet.json`, ו-`assets/morning.js` מצייר טבלה זהה בפס בראש דף הבית. קישור הגיליון מוסתר מאחורי כפתור. משה אישר להציג באתר הציבורי. לשונית ריקה = אין מניות חמות.
**מצב (21.12.2026): עובד.** הכתובת ב-`data/morning/config.json`, סטטוס `ok`, הגיליון האמיתי מוצג. הסקריפט רץ עם הרשאת `spreadsheets` המלאה (`readonly` לא מספיק ל-`openById`), והקוד רק קורא. אם משנים את הסקריפט: "ניהול פריסות" ← עיפרון ← גרסה חדשה (כך הכתובת נשארת). אם ההרשאה נופלת: להריץ ידנית את `authorize()` בעורך. הפס מציג רק עד השורה האחרונה עם תוכן (שורות תבנית עם תיבות סימון בלבד נחתכות).
**עדכון (21.12, מאוחר):** הפס מקופל כברירת מחדל (כפתור "הרחבה"), 3 שורות ריקות מתחת לטבלה, ההודעה מוצגת רחבה וממורכזת. "אין עדכון היום" = אותה הודעה, אותן מניות ואותם זמני הוספה כמו בדוח הבוקר הקודם (מחירים ותאריכים לא נחשבים). דוח הבוקר = הריצה המוצלחת הראשונה בין 06:00 ל-18:00; אז `scripts/morning_mail.py` שולח issue חדש עם `@gagula22` (תמונה + קישור). ניסיון: להריץ את ה-workflow עם `test_mail=true`. בדיקה: `python3 tools/sheet_test.py`.

### 15.2 "מניות אחרי סינון" (21–22.12.2026)
**הזרימה:** `stock-scan.yml` → `scripts/stock_scan.py` → `data/stockscan.json` → `assets/stockscan.js` (פאנל מקופל בפס) + `scripts/stock_mail.py` (מייל).

1. **סינון (gagula1 מ-Finviz):** מניות בארה"ב, שווי מעל 300 מיליון, +30% בשנה, מעל ממוצעי 50 ו-200, מחיר מעל 3 דולר, נפח ממוצע מעל 100 אלף, בלי חברות מעטפת ומניות בכורה. שנה וממוצעים מחושבים מסגירות רגילות (לא מתואמות לדיבידנד: התאמה הוסיפה 30 מניות שלא היו ב-Finviz). הושווה לרשימה האמיתית של משה: 362 מתוך 367. חסרות HAFN, IRDM, MDA, SLDE, TASK; עודפות BIP, TRVG.
2. **קדם-סינון:** עד 25% מהשיא השנתי ולפחות 30% מעל השפל. מניות שנראות כמו רכישה (קפיצה של 12%+ ואחריה נרות זעירים) יוצאות ונרשמות בשדה `deals`.
3. **15 מבחנים (`TESTS`)** לפי **הצ'קליסט המעודכן** של ספר 1 ("אלכימאים להשקעות"), ולא לפי הישן: סעודה אחרונה (ניסיון פריצה וירידה גדולה מהקודמות; **לא** חייבת לשבור שפל, שיעור 8.5), חזרה לגבוה, LPS ראשון, 2–5 ימי נסיגה, קטנה מהירידה הקודמת ומחצי העלייה, נרות צרים, בלי נר מוכרים גדול, ירידה דועכת, דשדוש של 20+ נרות וצר מהקודם, קרוב לדשדוש, עד 20% מהשיא, שבועי/חודשי בתחילת עלייה, אין דוח בשבוע הקרוב.
4. **ציון:** הכול עבר = `pass` (עם כניסה, סטופ, יעד פי 3 ומחיר גאפ לוויתור). חסרים 1–2 שאינם ב-`CORE` = `watch`. 7 נקודות איכות (`QUALITY`) רק מדרגות. מצב השוק אינו תנאי, רק משפיע על גודל הסיכון.
5. **למה מניה X לא בדוח:** `gh workflow run stock-scan.yml -f explain="MRK LYV"` ואז שורות `EXPLAIN` בלוג.

**קירובים שצריך לזכור:** "הדשדוש הקודם" = אותו מספר נרות לפני תחילת העלייה האחרונה; "תחילת תנועה עולה" = מעל ממוצע 30 שבועות ו-10 חודשים, ועד 6 שבועות או 3 חודשים של שפלים עולים. **לא נבדק אוטומטית:** דשדוש ראשון או שני במגמה, מיני-דשדוש, מהירות החזרה לגבוה. אם משנים מבחן, לקרוא קודם בספר (קובץ ה-Word אצל משה במחשב, בתיקיית "הכשרת אלכימאים"; רק בגישה שהוא מאשר) ולא להעתיק ממנו טקסט למאגר הציבורי.

### 15.2א כש-Yahoo נופל (1.1.2027, אושר על ידי משה עם ארבע הבהרות)
- **ניסיונות חוזרים:** כל בקשה עד 3 פעמים נוספות, עם המתנה שגדלה (10, 30, 90 שניות). נרות שלא הגיעו: מבקשים שוב רק אותם (20, 60, 180 שניות). כש-Yahoo חוסם מפסיקים לבקש, מחכים ומחדשים עוגייה. כל ההמתנות בריצה אחת: עד 8 דקות.
- **נתון משני לא עוצר דוח:** סקטור (וב-`stock_market.py` ענף) שלא הגיע נלקח מ-`data/stockcards.json` של היום הקודם.
- **דוח חלקי:** ליותר מ-5% מהמניות אין נרות ← `partial` = {none, of, why} ב-`stockscan.json`. הוא לא נחשב לדוח הבוקר, והסריקה הבאה רצה שוב **במלואה** (הנרות עצמם לא נשמרים). דוח חלקי לא מחליף דוח מלא יותר של אותו יום. ליותר מחצי אין נרות ← אין דוח, והקודם נשאר.
- **מניה שלא נבדקה** רשומה תמיד ב-`missing` ומוצגת בדוח.
- **`data/scanstate.json`** = {ts, ok, why}, נכתב גם אחרי כישלון. `why`: `silent` (לא ענה), `blocked` (חסם), `late` (הסגירה עוד לא פורסמה), `few` (רק חלק), `error` (תקלה אחרת). `notice()` ב-`stockscan.js` הופך את זה למשפט בראש הפס, שנראה גם כשהדוח מקופל.
- **סריקה אחת בבוקר:** "דוח מלא שנכתב מאז 04:00 שעון ישראל" (`fresh()`) החליף את "לפני פחות מ-5 שעות".
- הסינון ו-15 המבחנים לא השתנו. הסיבות שנמצאו בלוגים: `docs/HISTORY.md`, הסעיף של 1.1.27.

### 15.3 מייל הבוקר והתזמון
- מייל אחד ביום, גם אם אין עדכון בגיליון: `morning_mail.message()` = הגיליון (תמונה, או "אין עדכון היום") + `stock_mail.lines()` = טבלת הסינון עם קישור לגרף לכל מניה. בלי תמונות של גרפים (תנאי TradingView). אם אין דוח של הבוקר (בימי סריקה: לא נכתב מאז 04:00; בשאר הימים: ישן מ-30 שעות), נכתב "אין דוח חדש הבוקר". בדוח חלקי נכתב כמה מניות לא נבדקו.
- נשלח פעם ביום בין 06:00 ל-18:00, רק אם הגיליון נקרא בהצלחה. **אם הקריאה מהגיליון נכשלת, גם דוח הסינון לא נשלח** (נשאר באתר).
- **תזמון (ישראל, חורף):** סריקה 04:37 ו-05:37 (שלישי–שבת), מייל 05:25/06:25/06:55. בפועל ה-cron של GitHub מגיע באיחור של שעות (בין 23.12 ל-1.1 הסריקות שלו רצו בין 11:00 ל-14:00), ומי שמריץ את הבוקר הוא `morning_kick.py` בלולאת הנתונים: סריקה מ-05:00 עד 12:00 (גם כשהדוח חלקי), מייל מ-06:15 (מחכה לדוח מלא עד 07:00), וחישוב דף המניות כשהוא ישן מהסריקה. עד 5 ניסיונות ביום לכל אחד, במרווח של 25 דקות לפחות. הרצה כפולה לא מזיקה: `fresh()` בסורק ו-`mailed_day` במייל.
- לשלוח ידנית: `gh workflow run morning-sheet.yml` (לא ישלח פעמיים באותו יום). ניסיון: `-f test_mail=true`.
- שתי שורות המצב בפס נפרדות בכוונה: "הגיליון: נבדק / השתנה" ו"מניות אחרי סינון: עודכן / לפי הסגירה של". השורה הישנה בלבלה את משה.

### 15.4 דף "📈 מניות" — `stocks.html` (22.12.2026)
- **נתונים:** `scripts/stock_sectors.py` (רץ אחרי הסריקה, `continue-on-error`) → `data/stocksectors.json`: `spy` ו-`ch` לכל סקטור = שינוי ב-[יום, שבוע, חודש, 3 חודשים] לפי תעודת הסל (XLK וכו'), ולכל מניה `[סימול, בורסה, שם, מקום ביום, מקום בשנה, מקום מול השיא, אחוז מול השיא]`. כ-1,950 מניות מעל 2 מיליארד דולר, מסודרות לפי שווי שוק.
- **החלטה של משה (22.12):** מתוך שלוש גרסאות נבחרה זו עם המחירים של TradingView. **לא לשמור ולא להציג בדף הזה מחירים מ-Yahoo.** רק סימולים, שמות, מקומות למיון ואחוזים.
- **"מול השיא השנתי":** הסגירה האחרונה מול המחיר הגבוה בשנה **שלפני** יום המסחר האחרון, ולכן פריצה מקבלת פלוס. למניות שנגעו בשיא מורידים נרות (`new_highs`, `earlier_high`).
- **הטבלה היא iframe של TradingView** (`embed-widget-market-quotes.js`): אי אפשר להוסיף לה עמודה או לצבוע בה. לכן: העמודה "מול השיא" היא שלנו ועומדת לידה (`.sx-col`, 53+1 פיקסל לכותרת, 35+1 לשורה, `content-box` כדי להתאים בכל זום), והכותרות האדומות וההסברים הם כפתורים שקופים/אטומים מעליה (`.sx-spot`, עמודות של 75 פיקסלים מימין). **אם TradingView משנים מידות, לתקן את המספרים האלה.** מתחת ל-1000 פיקסלים הכפתורים והעמודה מוסתרים והאחוז נכנס לשם המניה.
- **מיון:** `ORDER` (6 אפשרויות) + `SORT` (כותרות אדומות; הלחיצה האחרונה חוזרת לברירת המחדל) + כפתור "↺ ברירת מחדל". הסדר לפי הסגירה האחרונה, לא חי.
- לחיצה בתוך הטבלה פותחת את `chart.html?tvwidgetsymbol=…`; לחיצה על סימול בשורה שמעליה פותחת גרף בתוך העמוד.
- **בדיקה מקומית:** TradingView חסום בסביבה. ב-Playwright להחליף את `**/s3.tradingview.com/**` בסקריפט דמה (`page.route`) שמצייר שורות של 36 פיקסלים.

### 15.5 תוספות לדף המניות (22.12.2026): מצב השוק, מעקב לפי סקטור, "האם הסינון שלנו באמת מוצא מניות טובות"
- **תוספת בלבד (תנאי של משה):** `assets/stockmarket.js/.css` מתחברים ל-`stocks.js` דרך `window.SX`. אם `data/stockmarket.json` חסר, הדף נראה כמו קודם. ברירת המחדל של סדר הסקטורים לא השתנתה.
- **ריצה נפרדת:** `stock-market.yml` מתחיל כש-`Stock scan (LPS)` מסתיים (כ-16 דקות), ולכן לא יכול לעכב את דוח הבוקר או את המייל. `scripts/stock_market.py` → `data/stockmarket.json` (מדדים, רוחב שוק ל-120 ימים, סקטורים, בדיקה לאחור של 126 ימי מסחר שמחושבת מחדש כל יום) ו-`data/stockabove.json` (כל מניה: אחוז מממוצע 50/150/200, ואם עברה שיא או שפל שנתי ביום האחרון), שנטען רק בלחיצה.
- **לחיצות (ביקש משה):** ממוצע 50/150/200 → המניות שמעליו. "הצגת הרשימה" ליד השיא/השפל השנתי → המניות שעברו אותו. שורה שלישית (`held`): עברו את השיא השנתי בשבועיים האחרונים ועדיין נסגרות מעליו, עם היום שבו עברו וכמה ימים עברו; השיא = המחיר הכי גבוה ב-252 ימי המסחר שלפני השבועיים. לחיצה על סימול → גרף.
- **עודכן ואושר (22.12, 13:00):** הגרף של אחוז המניות מעל הממוצעים ירד לבקשת משה (הנתונים של 120 ימים עדיין ב-`breadth`, ומהם מחושב "לפני חודש"). במקומו "אילו מניות עברו את השיא השנתי ונשארו מעליו?": שלושה פסים (`held` = [עדיין מעל, עברו בסך הכול, [0–2, 3–5, 6+ ימי מסחר]]), ובטבלה "כמה ימים נסגרה מעל השיא". מתחת לכל ממוצע: החציון של ימי המסחר ברצף מעליו (`days`), וברשימה עמודה לכל מניה. שורה ב-`stockabove.json`: [סימול, שם, סקטור, % מ-50/150/200, שיא/שפל, % ממנו, פרטי השבועיים או null, ימים ברצף מעל 50/150/200].
- **סעיפים 4–7, באתר מ-22.12 (אושר אחרי דוגמה):** `cards()` ב-`stock_market.py` → `data/stockcards.json` (כ-350KB, נטען בלחיצה הראשונה; מבנה השורה בהערה ב-`stockmarket.js`), ובתוך `stockmarket.json`: `dip` (הירידה העמוקה של SPY ב-60 ימי המסחר האחרונים, `last_dip`, וכמה מניות החזיקו) ו-`com` (12 סחורות, ראה בהמשך). בדף: "אילו מניות החזיקו כשהשוק ירד", "מה קורה בסחורות", כרטיס למניה מעל כל גרף (מבחנים, דוח הבא, מחשבון כמות), ו"הענפים בתוך…" בסקטור פתוח.
  - **המחשבון:** בלי מחירים מ-Yahoo. המשתמש מקליד מחיר קנייה, והסטופ מתמלא לפי אחוז (`r[12]`). גודל התיק נשמר רק בדפדפן שלו (`sx-account`).
  - **הגנה:** אם `cards()` נכשל, `dip`/`com` לא נכתבים והדף מוצג בלי החלקים האלה. הריצה היומית: כ-16 דקות.
  - **ממצאים (22.12):** הענפים של Yahoo אמינים (3,147 מתוך 3,148 מניות עם ענף, כולן תואמות לסקטור, זהב 15/15 מול Nasdaq). מניות במעקב שעלו כשהשוק ירד לא הצליחו יותר: 15% מול 16% (`dip.test`, מחושב כל יום ומוצג בדף).
- **בדיקת 15 המבחנים (22.12, לבקשת משה):** `docs/SCREEN-STUDY.md`. אף מבחן לא העלה את הסיכוי באופן מובהק; על פני 19 חודשים רשימת המעקב הצליחה ב-27 מתוך 100 (16 רק בחצי השנה האחרונה). הסינון לא שונה; לא לשנות בלי אישור.
- **ריבוע "סחורות" (22.12, באתר):** תמיד אחרון, לא סקטור רשמי. 12 סחורות ב-`COM` (`GLD SLV CPER CORN USO UNG WEAT PPLT SRUUF PALL SOYB CANE`); הסדר והשמות ב-`CM` ב-`stockmarket.js`. בריבוע 8 הראשונות, בטבלה כולן, בתיבה העליונה 4 וכפתור "הצגת כל הסחורות". קרן שהפסיקה להיסחר נעלמת לבד. משה שאל אם אלה כל הסחורות: לא נכנסו קפה, קקאו, כותנה, בעלי חיים, בנזין ומתכות תעשייה אחרות (אין מניות קשורות או אין קרן על המחיר עצמו).
- **מידע בלבד:** ממוצע 150 ומצב השוק לא מסננים מניות. אחוזים בלבד, בלי מחירים מ-Yahoo.
- **ניסוח (חשוב למשה):** כל משפט אומר מה השתנה, בכמה, ומאיזה תאריך עד איזה תאריך. בלי קיצורים כמו "4 ימים עולים" או "החזקים קודם".
- בדיקה: `python3 tools/stock_market_test.py` → `OK — stock market`, ואז §15.6 שלב 4.

### 15.6 איך עובדים על דף המניות (שיטה שנבדקה ב-22.12)
Yahoo, TradingView, Finviz ו-`github.io` חסומים בסביבת הסוכן, ולכן:
1. **ניסוי עם נתונים אמיתיים = ענף צד ב-GitHub.** ענף חדש, ובו `stock-scan.yml` מוחלף במשימת ניסוי (`permissions: contents: read`, בלי commit), ואז `gh workflow run stock-scan.yml --ref <branch>`. קובצי artifact חסומים להורדה, לכן מדפיסים את התוצאה ללוג כשורות base64 עם קידומת `BLOB` ומחלצים: `gh run view <id> --log | sed 's/^[^\t]*\t[^\t]*\t[^ ]* //'`.
2. **דוגמה למשה לפני האתר:** `python3 tools/stocks_example.py OUT.html [תיקיית נתונים מהניסוי]` → קובץ אחד עם פס צהוב "דוגמה בלבד". שולחים לו את הקובץ, ומחכים לאישור.
3. אחרי אישור: הקפצת `?v=` ב-`stocks.html`, והסקיל `verify` (`.claude/skills/verify/SKILL.md`).
4. **שלא נפגע כלום ממה שקיים:** `python3 tools/stocks_page_compare.py [ref]` משווה כל חלק בדף מול הגרסה החיה (מחשב ונייד), וגם בלי `stockmarket.json`. שינוי מכוון מופיע כ-`DIFF` ונבדק בעין.
5. push ל-`main`. שינוי ב-`stock_market.py` מפעיל חישוב מלא (כ-16 דקות).

**ענפי צד שקיימים ב-GitHub ולא ממזגים לעולם:** `bubbles-trial`, `cards-trial` (ובו `preview-v2/`), `com-trial`, `days-trial`, `held-trial`, `scan-trial`, `stocks-trial`, `stocks-trial2`, `source-trial`, `yahoo-trial`, `study-trial` (ובו `preview-v3/`), `claude/project-thread-m4it53` (ניסוי הסריקה מ-1.1.27, ה-workflows בו לקריאה בלבד). אפשר למחוק אותם; מהסביבה של הסוכן המחיקה נדחתה (403), אז רק משה יכול, בדף Branches.

**הבדיקה שהוצעה (עסקאות המרצה):** אין לזה סקריפט מוכן. `one()` ב-`tools/test_study.py` מראה איך: חותכים את הנרות של המניה ושל SPY ביום הכניסה (520 נרות אחורה) ומריצים `stock_scan.gagula1` ואז `evaluate`. צריך סקריפט קטן שמקבל רשימה של סימול + תאריך, ולהריץ אותו ב-GitHub. הרשימה בספר 1 (Word) בתיקייה במחשב של משה, `C:\Users\ACER\Documents\קריפטו\הכשרת אלכימאים`, לקריאה בלבד. **אסור להעתיק טקסט מהספר למאגר הציבורי.** בחלק מהשורות אין תאריך מדויק, ואז מזהים את היום לפי מחיר הכניסה או מדלגים ומדווחים.

