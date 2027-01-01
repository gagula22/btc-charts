---
name: verify
description: בדיקת שינוי באתר btc-charts לפני שמדווחים "בוצע" או מעלים. להפעיל אחרי כל שינוי בקוד, בסקריפטים או בדפים, וגם כשמשה מבקש לבדוק שהכול עובד.
---

# בדיקה עצמית — btc-charts

המטרה: להוכיח שהשינוי עובד ושלא נשבר משהו אחר. לא מדווחים "בוצע" עם בדיקה אדומה.

## 1. הבדיקה המהירה (כמה שניות, בלי רשת)
```bash
bash .claude/skills/verify/check.sh
```
בודקת תחביר של כל קובצי ה-JS, את כל בדיקות ה-Python, את מנוע תמונת המצב, ושקובץ ששונה קיבל `?v=` חדש. חייבת להסתיים ב-`OK — all checks passed`.

## 2. הגרפים בדפדפן (כ-5 דקות)
כשנגעת ב-`index.html`, ב-`assets/` או במבנה הנתונים:
```bash
bash .claude/skills/verify/check.sh --site
```
פותחת כל גרף של ביטקוין בדפדפן אמיתי. צריך `0 broken`. לא להפעיל במקביל לבדיקה אחרת.

## 3. מה לבדוק לפי סוג השינוי
להריץ את מה שרלוונטי לשינוי, בשרשרת `&&` עד ה-commit:
| שינוי ב- | בדיקה |
|---|---|
| כל קובץ JS | `node --check assets/<file>.js` |
| `assets/snapshot.js` / `liqheat.js` | `node tools/snapshot-smoketest.js` → חייב להסתיים ב-`OK — engine ran without errors` |
| `scripts/analyst.py` / `track_record.py` / `alerts_run.py` | `python3 tools/track_record_test.py` → `OK — track record`, ו-`python3 -m pyflakes scripts/*.py` |
| `scripts/paper_bot.py` / `paper_sos.py` / `papersos.js` / `intraday_wy.py` / `paper_intraday.py` / `paper_chart.py` / `paper_watchdog.py` / `paper.js` | `python3 tools/paper_bot_test.py` → `OK — paper bot`, ו-`python3 -m pyflakes scripts/*.py`; צילום מסך של `paper.html` (שרת מקומי + נתוני דמה בעותק זמני, לא לשמור נתוני דמה במאגר) |
| `stock_scan.py` / `stock_sectors.py` / `stockscan.js` / `stocks.js` | `python3 tools/stock_scan_test.py` → `OK — stock scan`, `pyflakes`, צילום מסך במחשב ובנייד (TradingView מוחלף בדמה, HANDOFF §15.4) |
| `stock_market.py` / `stockmarket.js` | `python3 tools/stock_market_test.py` → `OK — stock market`, `pyflakes`, צילום מסך, ו-`python3 tools/stocks_page_compare.py` (מה שהיה קיים לא השתנה, גם בלי `data/stockmarket.json`). שיטת העבודה: HANDOFF §15.6 |
| `fetch_bubbles.py` | `python3 tools/bubbles_stocks_test.py` → `OK — bubbles stocks`, `pyflakes` |
| `check_health.py` / `fetch_data.py` | `python3 tools/health_test.py` → `OK — health`, `pyflakes` |
| `morning_kick.py` | `python3 tools/morning_kick_test.py` → `OK — morning kick` |
| `sheet_fetch.py` / `morning_mail.py` / `stock_mail.py` / `morning.js` | `python3 tools/sheet_test.py` → `OK — sheet`, `pyflakes`, צילום מסך מקופל ופתוח |
| `flow.html` / `flow.js` / `footprint.js` | בדיקות Playwright ב-`tools/flow-tests/` (README שם) |
| גרפים או דפי האתר | `python3 scripts/site_check.py BTC` (או ה-workflow `site-check.yml`) |
| כל HTML/CSS/JS שנטען בדף | להקפיץ `?v=N` בכל קובצי ה-HTML שטוענים אותו |
| כל push | `git pull --rebase` לפני push; לחכות לפריסה (`gh run list --workflow pages-build-deployment -L 1`) ולבדוק בדף החי (דרך `gh api .../contents` או בכרום של משה) |
| דף חדש שנוצר מ-Python | צילום מסך ב-Playwright והסתכלות בעין: מספרים במקום, בלי חפיפות |

אם בדיקה נכשלת — מתקנים ומריצים שוב. לא מדווחים "בוצע" עם בדיקה אדומה, ולא מדלגים עליה בשקט.

## 4. לנסות לשבור
- דף ששונה: צילום מסך ברוחב 1366 וברוחב 390, והסתכלות בעין. מספרים במקום, בלי חפיפות, בלי גלילה לצדדים.
- עברית ואנגלית. BTC ו-ETH, אם הדף תומך בשניהם.
- מה קורה כשהמקור לא עונה, או כשקובץ הנתונים חסר או ריק.
- תוצאה של מבחן או סינון חדש: להשוות לכללים במקור לפני שמציגים למשה.

## 5. מה לדווח
מה הורץ, מה יצא, ומה **לא** נבדק ולמה. בסשן ענן האתרים של הבורסות, TradingView והאתר החי עשויים להיות חסומים. אומרים את זה ולא מנחשים.

נתוני דמה יוצרים רק בעותק זמני, ולא שומרים אותם במאגר.
