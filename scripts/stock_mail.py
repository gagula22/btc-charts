"""stock_mail.py — the "מניות אחרי סינון" part of the 06:30 morning e-mail (asked by Moshe 2026-12-22).

section(doc, now) -> Markdown lines for scripts/morning_mail.py, from data/stockscan.json (scripts/stock_scan.py). Tables only: TradingView's
terms do not allow automated chart pictures, so each symbol links to its live chart. Any problem with the report must never stop the mail.
"""
import datetime as dt
import json
import os
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOC = os.path.join(ROOT, "data", "stockscan.json")
SITE = "https://gagula22.github.io/btc-charts/"
# what is missing, short; same keys as TESTS in stock_scan.py
MISS = {
    "shake": "אין סעודה אחרונה", "buyers": "לא חזרה לגבוה", "first": "לא LPS ראשון", "bars": "אורך הנסיגה (צריך 2 עד 5 ימים)",
    "smaller": "הנסיגה לא קטנה מהקודמת", "half": "הנסיגה מעל חצי מהעלייה", "narrow": "נרות לא צרים", "seller": "נר מוכרים גדול",
    "decay": "הירידה לא דועכת", "month": "דשדוש קצר מחודש", "range": "הדשדוש לא צר מהקודם", "near": "רחוקה מהדשדוש",
    "high": "רחוקה מהגבוה השנתי", "big": "שבועי או חודשי חלש או מתוח", "earn": "דוח בשבוע הקרוב",
}
SECTOR = {
    "Basic Materials": "חומרי גלם", "Communication Services": "תקשורת", "Consumer Cyclical": "צריכה מחזורית", "Consumer Defensive": "צריכה בסיסית",
    "Energy": "אנרגיה", "Financial Services": "פיננסים", "Healthcare": "בריאות", "Industrials": "תעשייה", "Real Estate": "נדל\"ן",
    "Technology": "טכנולוגיה", "Utilities": "תשתיות",
}
VERSUS = {"strong": "חזקה", "weak": "חלשה", "mixed": "מעורב"}


def day(iso):
    return f"{iso[8:10]}.{iso[5:7]}.{iso[2:4]}"


def link(r):
    return f"[{r['sym']}](https://www.tradingview.com/chart/?symbol={r['tv'].replace(':', '%3A')}&interval=D)"


def base(r):
    return f"{link(r)} | {SECTOR.get(r.get('sector'), 'לא ידוע')} | {VERSUS.get((r.get('rs') or {}).get('say'), '')}"


def old(doc, now):
    """No report of this morning? On scan days (Tuesday to Saturday) yesterday's report is only 25 hours old, so its age alone does not show it."""
    il = now.astimezone(ZoneInfo("Asia/Jerusalem"))
    four = il.replace(hour=4, minute=0, second=0, microsecond=0).timestamp()
    return now.timestamp() - doc["ts"] / 1000 > 30 * 3600 or (il.weekday() in (1, 2, 3, 4, 5) and il.timestamp() >= four > doc["ts"] / 1000)


def section(doc, now):
    out = ["", "---", "", '<div dir="rtl">', "", f"## 🔎 מניות אחרי סינון · סגירה של {day(doc['date'])}", ""]
    part = doc.get("partial")
    if old(doc, now):
        out += ["אין דוח חדש הבוקר. זה הדוח האחרון.", ""]
    elif part:
        out += [f'הדוח הזה חלקי: <bdi dir="ltr">{part["none"]}</bdi> מתוך <bdi dir="ltr">{part["of"]}</bdi> מניות לא נבדקו.', ""]
    good, watch = doc["pass"], doc["watch"]
    if good:
        out += [f"### ✅ עומדות בכל המבחנים: {len(good)}", "", "| מניה | סקטור | מול SPY | כניסה | סטופ | יעד פי 3 | מוותרים אם נפתחה מעל |", "|---|---|---|---|---|---|---|"]
        for r in good:
            risk = r["entry"] - r["stop"]
            out.append(f"| {base(r)} | {r['entry']:.2f} | {r['stop']:.2f} | {r['entry'] + 3 * risk:.2f} | {r['entry'] + risk / 2:.2f} |")
        out.append("")
    else:
        out += ["**אין היום מניה שעומדת בכל המבחנים.**", ""]
    if watch:
        out += [f"### למעקב: {len(watch)}", "", "| מניה | סקטור | מול SPY | איכות | מה חסר |", "|---|---|---|---|---|"]
        out += [f"| {base(r)} | {r['score']} מתוך 7 | {', '.join(MISS[k] for k, ok in r['tests'].items() if ok is False)} |" for r in watch]
        out.append("")
    return out + [f"[לדוח המלא עם הגרפים, בכפתור \"מניות אחרי סינון\"]({SITE}#morning)", "", "</div>"]


def lines(now=None):
    try:
        with open(DOC, encoding="utf-8") as f:
            return section(json.load(f), now or dt.datetime.now(dt.timezone.utc))
    except Exception as e:  # noqa: BLE001 — the morning mail goes out with or without this part
        print("stock_mail:", repr(e))
        return ["", "---", "", "## 🔎 מניות אחרי סינון", "", "הדוח לא זמין הבוקר."]
