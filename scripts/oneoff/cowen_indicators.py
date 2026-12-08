rows = [
 # (indicator, what Cowen does with it, status, chart ids, note)
 ("מדד הסיכון (Risk Metric, Summary Risk)", "ציון 0–1 שמשקלל כמה מדדים; לפיו הוא קונה בהדרגה בסיכון נמוך ומוכר בהדרגה בסיכון גבוה.", "יש", ["risk","riskprice","risktable"], "מודל שלנו בהשראת ITC, לא הנוסחה שלו."),
 ("סיכון און-צ'יין (On-Chain Metrics Historical Risk)", "ממוצע של מדדי שרשרת (MVRV, NUPL ועוד) בסקלה 0–1. בסרטונים האחרונים: \"המדדים מתאפסים\".", "יש", ["riskonchain"], ""),
 ("סיכון חברתי (Social Risk)", "צפיות ביוטיוב, חיפושים בגוגל ועוקבים: מודד התלהבות ואדישות של הציבור.", "חסר", [], "אין מקור חינמי ויציב: ל-Google Trends אין API רשמי, וצפיות יוטיוב דורשות מפתח. אפשר להוסיף אם תיצור מפתח YouTube Data API בעצמך."),
 ("סיכון עמלות (Transaction Fees Risk)", "עמלות גבוהות = עומס והתלהבות; עמלות נמוכות = אדישות.", "חלקי", ["fees","feeshare"], "הגרפים קיימים; אין עדיין גרסה בסקלת סיכון 0–1."),
 ("רגרסיה לוגריתמית (Log Regression, Fair Value)", "\"השווי ההוגן\" ארוך הטווח ורצועות סביבו.", "יש", ["logreg"], ""),
 ("DCA דינמי (Dynamic / Risk-Adjusted DCA)", "קנייה בסכום משתנה לפי רמת הסיכון.", "יש", ["riskdca","exitplan"], ""),
 ("מחיר ממומש (Realized Price)", "רצפה היסטורית; בסרטון No0vAtraNq0 \"ביטקוין ירד מתחת למחיר הממומש\".", "יש", ["realized"], ""),
 ("מחיר מאוזן, מחיר העברה ומחיר טרמינלי (Balanced / Transferred / Terminal)", "האזור בין המאוזן לממומש = \"תהליך התחתית\"; הטרמינלי = תקרה.", "נבנה היום", ["floors"], "חדש: גרף \"רצפות ותקרות מחיר\" עם מחיר המשקיעים והממוצע האמיתי של השוק."),
 ("עלות מחזיקים קצרי/ארוכי טווח (STH / LTH Realized Price)", "קו המגמה של הקונים החדשים ורצפת הוותיקים.", "יש", ["sthrp"], ""),
 ("ימי-מטבע שנהרסו (Coin Days Destroyed)", "תנועה של מטבעות ישנים = מכירת ותיקים.", "יש", ["cddoc"], ""),
 ("מדד פעילות לווייתנים (Whale Activity Score, Exchange Whale Ratio)", "מתי הלווייתנים \"מתעוררים\" ושולחים לבורסות.", "חסר", [], "הנתונים של CryptoQuant/Glassnode בתשלום. קירוב חלקי קיים: יתרות בבורסות וימי-מטבע שנהרסו."),
 ("נפח כניעה (High-Volume Capitulation, Volume Crescendo)", "שבוע ירידה עם נפח חריג = כניעה שבסביבתה נוצרות תחתיות מקומיות.", "נבנה היום", ["capvol"], "חדש: נפח שבועי ביחס לחציון השנתי."),
 ("שנת האמצע ותחתית ברבעון הרביעי (Midterm Year, Q4 Low)", "ב-2014, 2018, 2022 התחתית נקבעה ב-Q4; Q1 שאחריו חיובי.", "נבנה היום", ["quarters","cycleyears"], "חדש: טבלת תשואות רבעוניות לפי שנת המחזור."),
 ("רצועת התמיכה של השוק השורי (Bull Market Support Band)", "מעל = שוק שורי; מתחת = התנגדות.", "יש", ["bmsb"], ""),
 ("RSI ו-Stoch RSI שבועי, דיברגנס (Divergence)", "דיברגנס חיובי בשבועי כאות לתחתית מקומית.", "יש", ["rsiw","stochrsi"], ""),
 ("דומיננטיות ביטקוין (BTC Dominance)", "עולה בשוק דובי; ירידה שלה = עונת אלטים.", "יש", ["dominance"], ""),
 ("דולר (DXY)", "דולר חזק = רוח נגדית לביטקוין.", "יש", ["dxy"], ""),
 ("זהב, כסף, נחושת/זהב (Gold, Silver, Copper/Gold)", "השוואה לסחורות; נחושת/זהב כמדד למחזור הכלכלי.", "יש", ["btcgold","assets","coppergold"], ""),
 ("נזילות גלובלית ו-M2 (Global M2, Net Liquidity)", "נזילות עולה תומכת בנכסי סיכון.", "יש", ["gliq","usm2","fedbs"], ""),
 ("ריבית הפד (Fed Funds Rate)", "מעבר מ\"שיא נציות\" ל\"שיא יוניות\".", "יש", ["fedfunds"], ""),
 ("פערי אשראי ותנאים פיננסיים (High Yield Spreads, NFCI)", "לחץ באשראי מקדים ירידות בנכסי סיכון.", "יש", ["macroboard"], "בתוך לוח המאקרו."),
 ("שווי סטייבלקוינים (Stablecoin Market Cap)", "כסף שמחכה בצד לקנייה.", "יש", ["tetheryoy","chainstables"], ""),
 ("קרנות ETF על ביטקוין (Spot ETFs, Outflows)", "יציאות כסף מהקרנות בזמן ירידות.", "חלקי", ["etfvolume","treasuries"], "יש נפח ואחזקות; אין גרף יציאות/כניסות יומיות (אין מקור חינמי יציב)."),
 ("נאסד\"ק ו-S&P 500 (תשואה מתחילת השנה)", "\"ניתוק\" בין ביטקוין למניות.", "יש", ["ndx","corrspx","assets"], ""),
 ("MSTR ו-COIN", "מניות קשורות לביטקוין כמדד לסנטימנט.", "יש", [], "בדף המניות שבאתר."),
 ("רוחב שוק (Market Breadth)", "כמה מניות/מטבעות משתתפים בעלייה.", "חסר", [], "אפשר לבנות מנתוני האלטים שכבר באתר; ממתין לאישורך."),
 ("הפסד ממומש (Realized Loss)", "גל של מכירות בהפסד = כניעה.", "חסר", [], "ל-BGeometrics החינמי אין סדרה כזו; יש קירוב: SOPR."),
]
import html
col = {"יש": "#16a34a", "נבנה היום": "#2563eb", "חלקי": "#ca8a04", "חסר": "#dc2626"}
tr = ""
for n, w, s, ids, note in rows:
    links = " ".join(f'<a href="../index.html#c-{i}">{i}</a>' for i in ids)
    tr += f'<tr><td><b>{html.escape(n)}</b></td><td>{html.escape(w)}</td><td><span class="st" style="background:{col[s]}">{s}</span></td><td>{links}<div class="nt">{html.escape(note)}</div></td></tr>'
cnt = {k: sum(1 for r in rows if r[2] == k) for k in col}
page = f"""<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>האינדיקטורים של בנג'מין כהן מול האתר</title><style>
body {{ font-family: "Rubik","Segoe UI",Arial,sans-serif; background:#f3f4f6; margin:0; color:#1f2937; line-height:1.6; }}
main {{ max-width: 1100px; margin: 24px auto; padding: 0 14px; }} h1 {{ margin: 0 0 6px; }} p.sub {{ color:#4b5563; }}
table {{ width:100%; border-collapse:collapse; background:#fff; border-radius:10px; overflow:hidden; box-shadow:0 1px 6px rgba(0,0,0,.06); font-size:14.5px; }}
th {{ background:#9a3412; color:#fff; text-align:right; padding:8px 10px; }} td {{ padding:8px 10px; border-top:1px solid #f1f5f9; vertical-align:top; }}
.st {{ color:#fff; border-radius:999px; padding:2px 10px; font-size:13px; white-space:nowrap; }} .nt {{ color:#6b7280; font-size:13px; margin-top:3px; }}
a {{ color:#c2410c; direction:ltr; unicode-bidi:isolate; margin-left:6px; }} .sum span {{ margin-left:14px; font-weight:600; }}
.top {{ display:flex; gap:10px; margin-bottom:10px; }} .top a {{ background:#fff; border:1px solid #e5e7eb; border-radius:8px; padding:5px 12px; text-decoration:none; font-size:14px; }}
</style></head><body><main><div class="top"><a href="index.html">← סיכומי סרטונים</a><a href="../index.html">גרפי ביטקוין</a></div>
<h1>האינדיקטורים של בנג'מין כהן מול האתר</h1>
<p class="sub">נבנה מתוך הסיכומים של הסרטונים האחרונים של כהן (נובמבר–דצמבר 2026). לכל אינדיקטור: למה כהן משתמש בו, האם הוא כבר באתר, וקישור לגרף. עודכן 8.12.2026.</p>
<p class="sum"><span style="color:#16a34a">יש באתר: {cnt['יש']}</span><span style="color:#2563eb">נבנו היום: {cnt['נבנה היום']}</span><span style="color:#ca8a04">חלקי: {cnt['חלקי']}</span><span style="color:#dc2626">חסר: {cnt['חסר']}</span></p>
<table><thead><tr><th>אינדיקטור</th><th>מה כהן עושה איתו</th><th>מצב באתר</th><th>גרף באתר / הערה</th></tr></thead><tbody>{tr}</tbody></table>
<p class="sub">המודלים באתר הם שלנו, בהשראת Into The Cryptoverse; הנוסחאות של כהן לא מועתקות. זה לא ייעוץ השקעות.</p></main></body></html>"""
open('videos/cowen-indicators.html', 'w', encoding='utf-8').write(page)
print(cnt)
